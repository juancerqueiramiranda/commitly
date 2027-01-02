//! Rankings de sequência e de commits. "Amigos" são as pessoas que se seguem dos dois lados; "Todos", quem aceitou participar.
//! Os números vêm sempre do GitHub. O servidor do Commitly só guarda quem participa.

use crate::github::{self, Access, Fetching};
use reqwest::Method;
use serde_json::{json, Value};
use tauri::State;

const SERVER: &str = "https://omnmdhzhxurjajyojzan.supabase.co/functions/v1/ranking";
/// O GitHub corta buscas pesadas, então as pessoas vão em grupos pequenos.
const GROUP: usize = 20;
/// Mais do que isso deixaria a busca lenta demais.
const MAX_PEOPLE: usize = 300;
/// Páginas de 100 pessoas seguidas.
const MAX_PAGES: usize = 10;

const FOLLOWING: &str = "query($after: String) { viewer { id following(first: 100, after: $after) { pageInfo { hasNextPage endCursor } nodes { id isFollowingViewer } } } }";
const PEOPLE: &str = "query($ids: [ID!]!) { nodes(ids: $ids) { ... on User { id login name avatarUrl(size: 96) contributionsCollection { contributionCalendar { weeks { contributionDays { date contributionCount } } } } } } }";
/// Só a soma de um ano fechado, para saber quem venceu.
const PEOPLE_YEAR: &str = "query($ids: [ID!]!, $from: DateTime!, $to: DateTime!) { nodes(ids: $ids) { ... on User { id login name avatarUrl(size: 96) contributionsCollection(from: $from, to: $to) { contributionCalendar { totalContributions } } } } }";

/// Quem segue de volta nesta página.
fn mutuals(following: &Value) -> Vec<String> {
    following["nodes"].as_array().into_iter().flatten()
        .filter(|p| p["isFollowingViewer"] == true)
        .filter_map(|p| p["id"].as_str().map(Into::into))
        .collect()
}

fn viewer_id(answer: &Value) -> Result<String, String> {
    answer["data"]["viewer"]["id"].as_str().map(Into::into).ok_or_else(|| "other".into())
}

/// A própria pessoa vem primeiro, para nunca ficar de fora do próprio ranking.
async fn friends(fetching: &Fetching) -> Result<(String, Vec<String>), String> {
    let mut after = Value::Null;
    let mut ids = Vec::new();
    for _ in 0..MAX_PAGES {
        let (answer, _) = github::ask(fetching, json!({ "query": FOLLOWING, "variables": { "after": after } })).await?;
        if ids.is_empty() {
            ids.push(viewer_id(&answer)?);
        }
        let following = &answer["data"]["viewer"]["following"];
        ids.extend(mutuals(following));
        if following["pageInfo"]["hasNextPage"] != true {
            break;
        }
        after = following["pageInfo"]["endCursor"].clone();
    }
    Ok((ids[0].clone(), ids))
}

async fn server(method: Method, token: Option<&str>) -> Result<Value, String> {
    let mut request = github::client()?.request(method, SERVER);
    if let Some(token) = token {
        request = request.header("x-github-token", token);
    }
    let res = request.send().await.map_err(|_| "ranking_offline")?;
    if !res.status().is_success() {
        return Err("ranking_offline".into());
    }
    res.json().await.map_err(|_| "ranking_offline".into())
}

fn member_ids(answer: &Value) -> Vec<String> {
    answer["members"].as_array().into_iter().flatten().filter_map(|id| id.as_str().map(Into::into)).collect()
}

async fn viewer(fetching: &Fetching) -> Result<(String, Access), String> {
    let (answer, access) = github::ask(fetching, json!({ "query": "query { viewer { id } }" })).await?;
    Ok((viewer_id(&answer)?, access))
}

/// O GitHub respondeu só uma parte? Conta apagada não conta como falha: ela só volta vazia.
fn is_partial(answer: &Value) -> bool {
    answer["errors"].as_array().into_iter().flatten().any(|e| e["type"] != "NOT_FOUND")
}

fn people_body(ids: &[String], year: Option<u16>) -> Value {
    let Some(year) = year else {
        return json!({ "query": PEOPLE, "variables": { "ids": ids } });
    };
    let (from, to) = github::year_range(year);
    json!({ "query": PEOPLE_YEAR, "variables": { "ids": ids, "from": from, "to": to } })
}

/// Se um grupo é pesado demais, tenta de novo pela metade, para ninguém sumir da lista em silêncio.
async fn people(fetching: &Fetching, ids: &[String], year: Option<u16>) -> Result<Vec<Value>, String> {
    let mut found = Vec::new();
    let mut waiting: Vec<&[String]> = ids.chunks(GROUP).collect();
    while let Some(group) = waiting.pop() {
        let answer = match github::ask(fetching, people_body(group, year)).await {
            Ok((answer, _)) => answer,
            Err(e) if e == github::TOO_HEAVY && group.len() > 1 => {
                let (left, right) = group.split_at(group.len() / 2);
                waiting.extend([left, right]);
                continue;
            }
            Err(e) => return Err(e),
        };
        if is_partial(&answer) {
            if group.len() == 1 {
                return Err("other".into());
            }
            let (left, right) = group.split_at(group.len() / 2);
            waiting.extend([left, right]);
            continue;
        }
        let nodes = answer["data"]["nodes"].as_array().ok_or("other")?;
        found.extend(nodes.iter().filter(|p| p["login"].is_string()).cloned());
    }
    Ok(found)
}

/// Sem `year`, traz os dias dos últimos 12 meses.
#[tauri::command]
pub async fn fetch_ranking(group: String, year: Option<u16>, fetching: State<'_, Fetching>) -> Result<Value, String> {
    let (me, mut ids) = if group == "everyone" {
        let (me, _) = viewer(&fetching).await?;
        (me, member_ids(&server(Method::GET, None).await?))
    } else {
        friends(&fetching).await?
    };
    ids.truncate(MAX_PEOPLE);
    let joined = ids.contains(&me);
    Ok(json!({ "me": me, "joined": joined, "people": people(&fetching, &ids, year).await? }))
}

/// O acesso vai ao servidor só para provar quem é a pessoa. Uma chave colada pode ter
/// poderes demais, então ela nunca sai do PC.
async fn change(method: Method, fetching: &Fetching) -> Result<(), String> {
    let (_, access) = viewer(fetching).await?;
    if !access.token.starts_with("gho_") {
        return Err("ranking_login".into());
    }
    server(method, Some(&access.token)).await.map(|_| ())
}

#[tauri::command]
pub async fn join_ranking(fetching: State<'_, Fetching>) -> Result<(), String> {
    change(Method::POST, &fetching).await
}

#[tauri::command]
pub async fn leave_ranking(fetching: State<'_, Fetching>) -> Result<(), String> {
    change(Method::DELETE, &fetching).await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_only_people_who_follow_back() {
        let page = json!({ "nodes": [
            { "id": "a", "isFollowingViewer": true },
            { "id": "b", "isFollowingViewer": false },
            null,
        ] });
        assert_eq!(mutuals(&page), ["a"]);
    }

    #[test]
    fn deleted_accounts_are_not_a_failure() {
        assert!(!is_partial(&json!({ "data": {} })));
        assert!(!is_partial(&json!({ "errors": [{ "type": "NOT_FOUND" }] })));
        assert!(is_partial(&json!({ "errors": [{ "type": "RESOURCE_LIMITS_EXCEEDED" }] })));
    }

    #[test]
    fn closed_year_asks_only_for_the_sum() {
        let ids = ["a".to_string()];
        let body = people_body(&ids, Some(2026));
        assert_eq!(body["variables"], json!({ "ids": ["a"], "from": "2026-01-01T00:00:00Z", "to": "2026-12-31T23:59:59Z" }));
        assert!(body["query"].as_str().unwrap().contains("totalContributions"));
        assert_eq!(people_body(&ids, None)["variables"], json!({ "ids": ["a"] }));
    }

    #[test]
    fn reads_members() {
        assert_eq!(member_ids(&json!({ "members": ["a", "b"] })), ["a", "b"]);
        assert!(member_ids(&json!({})).is_empty());
    }

    /// Fala com o servidor de verdade, por isso só roda na montagem do instalador.
    #[test]
    #[ignore]
    fn server_answers() {
        let answer = tauri::async_runtime::block_on(server(Method::GET, None)).unwrap();
        assert!(answer["members"].is_array());
    }
}
