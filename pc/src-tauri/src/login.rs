//! Entrada pelo navegador: o app mostra um código e a pessoa confirma no GitHub.
//! Documentação: https://docs.github.com/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps

use crate::github::{self, Access};
use serde_json::{json, Value};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::State;

/// Client ID do OAuth App do Commitly. É público, não é segredo.
/// Vazio: o app oferece só a entrada com chave.
const CLIENT_ID: &str = "Ov23lirm5jcga1gehtlG";
/// Só leitura dos dados do perfil.
const SCOPE: &str = "read:user";
const LOGIN_PAGE: &str = "https://github.com/login/device";
const CODE_URL: &str = "https://github.com/login/device/code";
const TOKEN_URL: &str = "https://github.com/login/oauth/access_token";

#[derive(Clone)]
struct Pending {
    device_code: String,
    interval: u64,
    expires: Instant,
}

/// A tentativa em andamento. Cancelar ou começar outra encerra a anterior.
#[derive(Default)]
pub struct Login(Mutex<Option<Pending>>);

#[derive(Debug, PartialEq)]
enum Poll {
    Done(Access),
    Wait(u64),
    Failed(&'static str),
}

fn read_access(body: &Value) -> Option<Access> {
    Some(Access {
        token: body["access_token"].as_str()?.into(),
        refresh: body["refresh_token"].as_str().map(Into::into),
    })
}

fn read_poll(body: &Value, interval: u64) -> Poll {
    if let Some(access) = read_access(body) {
        return Poll::Done(access);
    }
    match body["error"].as_str() {
        Some("authorization_pending") => Poll::Wait(interval),
        Some("slow_down") => Poll::Wait(body["interval"].as_u64().unwrap_or(interval + 5)),
        Some("expired_token") => Poll::Failed("login_expired"),
        Some("access_denied") => Poll::Failed("login_denied"),
        _ => Poll::Failed("other"),
    }
}

async fn post(url: &str, form: Value) -> Result<Value, String> {
    let res = github::client()?
        .post(url)
        .header("Accept", "application/json")
        .json(&form)
        .send()
        .await
        .map_err(|_| "offline")?;
    res.json().await.map_err(|_| "other".into())
}

/// O acesso dura 8 horas. Quem entrou pelo código renova sem segredo do app.
pub async fn renew(refresh: &str) -> Result<Access, String> {
    let body = post(
        TOKEN_URL,
        json!({ "client_id": CLIENT_ID, "grant_type": "refresh_token", "refresh_token": refresh }),
    )
    .await?;
    read_access(&body).ok_or_else(|| "unauthorized".into())
}

#[tauri::command]
pub fn login_available() -> bool {
    !CLIENT_ID.is_empty()
}

/// Pede um código ao GitHub e o devolve para a tela mostrar.
#[tauri::command]
pub async fn start_login(login: State<'_, Login>) -> Result<String, String> {
    let body = post(
        CODE_URL,
        json!({ "client_id": CLIENT_ID, "scope": SCOPE }),
    )
    .await?;
    let (Some(device_code), Some(user_code)) = (body["device_code"].as_str(), body["user_code"].as_str()) else {
        return Err("other".into());
    };
    *login.0.lock().unwrap() = Some(Pending {
        device_code: device_code.into(),
        interval: body["interval"].as_u64().unwrap_or(5),
        expires: Instant::now() + Duration::from_secs(body["expires_in"].as_u64().unwrap_or(900)),
    });
    Ok(user_code.into())
}

#[tauri::command]
pub fn open_login_page() {
    let _ = opener::open(LOGIN_PAGE);
}

#[tauri::command]
pub fn cancel_login(login: State<Login>) {
    *login.0.lock().unwrap() = None;
}

/// Espera a confirmação no navegador, guarda o acesso e devolve as contribuições.
#[tauri::command]
pub async fn finish_login(login: State<'_, Login>) -> Result<Value, String> {
    let pending = login.0.lock().unwrap().clone().ok_or("login_cancelled")?;
    let mut interval = pending.interval;
    loop {
        tokio::time::sleep(Duration::from_secs(interval)).await;
        let current = login.0.lock().unwrap().as_ref().map(|p| p.device_code.clone());
        if current.as_deref() != Some(&pending.device_code) {
            return Err("login_cancelled".into());
        }
        if Instant::now() > pending.expires {
            return Err("login_expired".into());
        }
        let answer = post(
            TOKEN_URL,
            json!({
                "client_id": CLIENT_ID,
                "device_code": pending.device_code,
                "grant_type": "urn:ietf:params:oauth:grant-type:device_code",
            }),
        )
        .await;
        // Uma queda de internet no meio não derruba a tentativa.
        let Ok(body) = answer else { continue };
        match read_poll(&body, interval) {
            Poll::Wait(next) => interval = next,
            Poll::Failed(code) => return Err(code.into()),
            Poll::Done(access) => return github::save_and_fetch(access).await,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_every_answer() {
        let access = |refresh: Option<&str>| Poll::Done(Access { token: "gho_x".into(), refresh: refresh.map(Into::into) });
        assert_eq!(read_poll(&json!({ "access_token": "gho_x" }), 5), access(None));
        assert_eq!(read_poll(&json!({ "access_token": "gho_x", "refresh_token": "ghr_y" }), 5), access(Some("ghr_y")));
        assert_eq!(read_poll(&json!({ "error": "authorization_pending" }), 5), Poll::Wait(5));
        assert_eq!(read_poll(&json!({ "error": "slow_down", "interval": 12 }), 5), Poll::Wait(12));
        assert_eq!(read_poll(&json!({ "error": "slow_down" }), 5), Poll::Wait(10));
        assert_eq!(read_poll(&json!({ "error": "expired_token" }), 5), Poll::Failed("login_expired"));
        assert_eq!(read_poll(&json!({ "error": "access_denied" }), 5), Poll::Failed("login_denied"));
        assert_eq!(read_poll(&json!({ "error": "device_flow_disabled" }), 5), Poll::Failed("other"));
    }

    /// Fala com o GitHub de verdade, por isso só roda na montagem do instalador.
    #[test]
    #[ignore]
    fn github_accepts_our_client_id() {
        let request = post(CODE_URL, json!({ "client_id": CLIENT_ID, "scope": SCOPE }));
        let body = tauri::async_runtime::block_on(request).unwrap();
        assert!(body["user_code"].is_string(), "resposta: {}", body["error"]);
    }
}
