# Commitly: contribuições do GitHub no PC e no iPhone

**Por quê:** ver num relance o ritmo de contribuições, com o visual de aba no topo da tela (referência: foto enviada).

**Objetivos**
- Windows: aba no topo central que se abre com o mouse. Quadro do ano, total, sequência atual, recorde. Inicia com o Windows.
- iPhone: widget médio no Scriptable, últimos ~5 meses, mesmo visual. Tocar abre o perfil.
- Dados direto da API GraphQL do GitHub; chave só de leitura guardada em cada aparelho (Gerenciador de Credenciais / Keychain).

**Fora do escopo:** música, relógio, servidor, App Store.
**Não pode acontecer:** a área transparente bloquear cliques; a chave ficar em arquivo de texto; a aba cobrir jogos em tela cheia.

**Abordagens**
- *Tauri + Scriptable* (escolhida): leve e grátis; dois visuais para manter, com os cálculos compartilhados.
- *Electron + Scriptable*: igual, porém bem mais pesado.
- *Tauri + WidgetKit*: widget nativo, mas exige Mac e conta Apple para não reinstalar toda semana.

**Regras**
- Sequência atual conta para trás a partir de hoje; se hoje ainda está zerado, a partir de ontem.
- Recorde é a maior sequência dentro do período devolvido (último ano).
- Sem internet: mostra os últimos dados salvos e avisa. Chave recusada: pede outra.
