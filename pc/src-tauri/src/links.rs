//! Endereços do GitHub que o app abre no navegador. O que vem da página é conferido antes.

pub fn profile(login: &str) -> Option<String> {
    let valid = !login.is_empty() && login.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_');
    valid.then(|| format!("https://github.com/{login}"))
}

/// O perfil com a atividade de um dia só, como no clique em um dia do próprio GitHub.
/// A âncora desce até o quadro: sem ela a página abre no topo, longe do dia.
pub fn day(login: &str, date: &str) -> Option<String> {
    let valid = date.len() == 10
        && date.bytes().enumerate().all(|(i, b)| if i == 4 || i == 7 { b == b'-' } else { b.is_ascii_digit() });
    let profile = profile(login)?;
    valid.then(|| format!("{profile}?tab=overview&from={date}&to={date}#js-contribution-activity-description"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn day_opens_only_that_date() {
        assert_eq!(
            day("octo-cat", "2026-12-30").as_deref(),
            Some("https://github.com/octo-cat?tab=overview&from=2026-12-30&to=2026-12-30#js-contribution-activity-description")
        );
    }

    #[test]
    fn refuses_anything_that_is_not_login_and_date() {
        for (login, date) in [("", "2026-12-30"), ("a/b", "2026-12-30"), ("a", ""), ("a", "2026-12-3&"), ("a", "2026/12/30"), ("a", "2026-12-300")] {
            assert_eq!(day(login, date), None, "{login} {date}");
        }
    }
}
