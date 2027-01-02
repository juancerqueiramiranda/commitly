//! Chave guardada no sistema e consulta ao GitHub. A chave nunca volta para a tela.
//! Os erros são códigos que pc/ui/app.js traduz em mensagens.

use crate::login;
use serde_json::{json, Value};
use tauri::State;

const QUERY: &str = "query { viewer { login name avatarUrl(size: 96) contributionsCollection { contributionYears contributionCalendar { totalContributions weeks { contributionDays { date weekday contributionCount contributionLevel } } } } } }";

/// Mesmo formato da busca principal, com datas de início e fim.
const YEAR_QUERY: &str = "query($from: DateTime!, $to: DateTime!) { viewer { login name avatarUrl(size: 96) contributionsCollection(from: $from, to: $to) { contributionCalendar { totalContributions weeks { contributionDays { date weekday contributionCount contributionLevel } } } } } }";

/// O GitHub desistiu da busca no meio, em geral porque ela é grande demais.
pub const TOO_HEAVY: &str = "too_heavy";

fn entry() -> Result<keyring::Entry, String> {
    keyring::Entry::new("CommitlyMedicao", "github").map_err(|_| "storage".into())
}

pub fn client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(20))
        .user_agent("commitly-widget")
        .build()
        .map_err(|_| "other".into())
}

async fn post(token: &str, body: &Value) -> Result<Value, String> {
    let res = client()?
        .post("https://api.github.com/graphql")
        .bearer_auth(token)
        .json(body)
        .send()
        .await
        .map_err(|e| if e.is_builder() { "unauthorized" } else { "offline" })?;
    match res.status().as_u16() {
        200 => res.json().await.map_err(|_| "other".into()),
        401 => Err("unauthorized".into()),
        502 | 504 => Err(TOO_HEAVY.into()),
        _ => Err("other".into()),
    }
}

/// O que fica guardado no sistema. Uma chave colada não tem renovação.
#[derive(Debug, Clone, PartialEq)]
pub struct Access {
    pub token: String,
    pub refresh: Option<String>,
}

impl Access {
    fn to_secret(&self) -> String {
        match &self.refresh {
            None => self.token.clone(),
            Some(refresh) => json!({ "token": self.token, "refresh": refresh }).to_string(),
        }
    }

    fn from_secret(secret: &str) -> Self {
        let saved: Value = serde_json::from_str(secret).unwrap_or_default();
        match saved["token"].as_str() {
            Some(token) => Self { token: token.into(), refresh: saved["refresh"].as_str().map(Into::into) },
            None => Self { token: secret.into(), refresh: None },
        }
    }

    fn save(&self) -> Result<(), String> {
        entry()?.set_password(&self.to_secret()).map_err(|_| "storage".into())
    }
}

/// Cada renovação só vale uma vez, então duas buscas não podem renovar juntas.
#[derive(Default)]
pub struct Fetching(tokio::sync::Mutex<()>);

fn saved_access() -> Result<Access, String> {
    match entry()?.get_password() {
        Ok(secret) => Ok(Access::from_secret(&secret)),
        Err(keyring::Error::NoEntry) => Err("no_token".into()),
        Err(_) => Err("storage".into()),
    }
}

/// Pergunta ao GitHub com o acesso guardado, renovando se ele venceu.
/// Devolve junto o acesso que funcionou.
pub async fn ask(fetching: &Fetching, body: Value) -> Result<(Value, Access), String> {
    let _one_at_a_time = fetching.0.lock().await;
    let access = saved_access()?;
    match (post(&access.token, &body).await, &access.refresh) {
        (Err(e), Some(refresh)) if e == "unauthorized" => {
            // Guarda antes de usar: a renovação antiga já deixou de valer.
            let renewed = login::renew(refresh).await?;
            renewed.save()?;
            Ok((post(&renewed.token, &body).await?, renewed))
        }
        (answer, _) => Ok((answer?, access)),
    }
}

#[tauri::command]
pub async fn fetch_contributions(fetching: State<'_, Fetching>) -> Result<Value, String> {
    Ok(ask(&fetching, json!({ "query": QUERY })).await?.0)
}

/// O primeiro e o último instante do ano, como o GitHub pede.
pub fn year_range(year: u16) -> (String, String) {
    (format!("{year:04}-01-01T00:00:00Z"), format!("{year:04}-12-31T23:59:59Z"))
}

fn year_body(year: u16) -> Value {
    let (from, to) = year_range(year);
    json!({
        "query": YEAR_QUERY,
        "variables": { "from": from, "to": to },
    })
}

/// Um ano inteiro do calendário, para as abas de ano.
#[tauri::command]
pub async fn fetch_year(year: u16, fetching: State<'_, Fetching>) -> Result<Value, String> {
    Ok(ask(&fetching, year_body(year)).await?.0)
}

/// Só guarda o acesso depois que o GitHub o aceita.
pub async fn save_and_fetch(access: Access) -> Result<Value, String> {
    let data = post(&access.token, &json!({ "query": QUERY })).await?;
    access.save()?;
    Ok(data)
}

#[tauri::command]
pub async fn connect(token: String) -> Result<Value, String> {
    save_and_fetch(Access { token, refresh: None }).await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn secret_survives_the_round_trip() {
        for refresh in [None, Some("ghr_y".to_string())] {
            let access = Access { token: "gho_x".into(), refresh };
            assert_eq!(Access::from_secret(&access.to_secret()), access);
        }
    }

    #[test]
    fn year_goes_from_january_to_december() {
        let body = year_body(2025);
        assert_eq!(body["variables"]["from"], "2025-01-01T00:00:00Z");
        assert_eq!(body["variables"]["to"], "2025-12-31T23:59:59Z");
    }

    #[test]
    fn reads_keys_saved_by_older_versions() {
        let access = Access::from_secret("github_pat_abc");
        assert_eq!(access, Access { token: "github_pat_abc".into(), refresh: None });
    }
}
