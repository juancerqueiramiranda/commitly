# Commitly: plano de implementação

**Spec:** `design.md`
**Stack:** JS puro, Tauri 2 (Rust), Scriptable. Testes: `node --test`, `cargo test`, Playwright.

## Review Focus
1. Hoje sem contribuição ainda: a sequência não zera.
2. Conta sem nenhuma contribuição: tudo em 0, sem erro.
3. Chave recusada (401): volta para a tela de chave.
4. Sem internet: últimos dados salvos continuam visíveis.
5. Escala do Windows em 125/150%: posição e área do mouse corretas.

- [x] **1. Núcleo** `core/stats.js`: `QUERY`, `parse(json) -> {login,name,avatar,total,weeks,current,longest}`, `streaks(days)`, `months(weeks)`. Teste: `tests/stats.test.mjs`.
- [x] **2. Tela do PC** `pc/ui/`: aba, quadro, tela de chave, erros. Verificar no Playwright com Tauri simulado.
- [x] **3. App Windows** `pc/src-tauri/`: janela, detecção do mouse (`geometry.rs`, testado), chave, busca, bandeja, início automático. Compilar para `x86_64-pc-windows-gnu`.
- [x] **4. iPhone** `iphone/widget.src.js` + `build.mjs` (embute o núcleo) -> `iphone/Commitly.js`. Teste com a API do Scriptable simulada.
- [x] **5. README** com instalação e criação da chave.
