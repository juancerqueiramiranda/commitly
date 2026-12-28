//! Chave guardada no sistema e consulta ao GitHub. A chave nunca volta para a tela.
//! Os erros são códigos que pc/ui/app.js traduz em mensagens.

use serde_json::Value;

const QUERY: &str = "query { viewer { login name avatarUrl(size: 96) contributionsCollection { contributionCalendar { totalContributions weeks { contributionDays { date weekday contributionCount contributionLevel } } } } } }";

fn entry() -> Result<keyring::Entry, String> {
    keyring::Entry::new("Commitly", "github").map_err(|_| "storage".into())
}

pub fn client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(20))
        .user_agent("commitly-widget")
        .build()
        .map_err(|_| "other".into())
}

async fn query(token: &str) -> Result<Value, String> {
    let res = client()?
        .post("https://api.github.com/graphql")
        .bearer_auth(token)
        .json(&serde_json::json!({ "query": QUERY }))
        .send()
        .await
        .map_err(|e| if e.is_builder() { "unauthorized" } else { "offline" })?;
    match res.status().as_u16() {
        200 => res.json().await.map_err(|_| "other".into()),
        401 => Err("unauthorized".into()),
        _ => Err("other".into()),
    }
}

#[tauri::command]
pub async fn fetch_contributions() -> Result<Value, String> {
    let token = match entry()?.get_password() {
        Ok(t) => t,
        Err(keyring::Error::NoEntry) => return Err("no_token".into()),
        Err(_) => return Err("storage".into()),
    };
    query(&token).await
}

/// Só guarda a chave depois que o GitHub a aceita.
pub async fn save_and_fetch(token: &str) -> Result<Value, String> {
    let data = query(token).await?;
    entry()?.set_password(token).map_err(|_| "storage")?;
    Ok(data)
}

#[tauri::command]
pub async fn connect(token: String) -> Result<Value, String> {
    save_and_fetch(&token).await
}
