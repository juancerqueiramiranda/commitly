<img src="pc/icon.svg" alt="" width="96">

# Commitly

Suas contribuições do GitHub no topo da tela do Windows e em um widget do iPhone.

**Veja como é: [getcommitly.vercel.app](https://getcommitly.vercel.app)**

Ainda não funciona no Mac.

Contribuições em repositórios privados só entram se a opção de mostrá-las estiver ligada no seu perfil do GitHub.

## 1. Windows
1. Baixe o [Commitly-Setup.exe](https://github.com/juancerqueiramiranda/commitly/releases/latest/download/Commitly-Setup.exe) e abra. Ele não tem assinatura digital, então o Windows pode avisar: **Mais informações > Executar assim mesmo**.
2. Passe o mouse na aba, no topo da tela, e clique em **Entrar com o GitHub**. O navegador abre: digite nele o código que aparece na aba. Se preferir, dá para usar uma chave.
3. No painel, os botões do canto abrem as configurações (tamanho da aba e do painel), trocam a conta e escondem a aba. O ícone perto do relógio traz ela de volta e tem: iniciar com o Windows, atualizar, trocar conta e sair.

**Anos:** o painel abre no ano atual, e as abas no alto mostram os anteriores. A sequência não zera na virada do ano.

**Rankings:** a chama mostra quem está com a maior sequência, e o pódio, quem fez mais commits no mês ou no ano. Nos commits também aparece quem venceu o mês ou o ano anterior; eles contam tudo o que o GitHub soma no quadro, como PRs e issues. Em **Amigos** aparece quem você segue no GitHub e te segue de volta. Em **Todos** só aparece quem escolheu participar, e dá para sair quando quiser. O servidor do Commitly guarda só o número da conta no GitHub e a data em que ela entrou; os números vêm direto do GitHub. Para confirmar quem é você, o app mostra seu acesso ao servidor ao entrar e ao sair, e ele não fica guardado.

Atualiza a cada 15 minutos e some quando há algo em tela cheia.

## 2. iPhone
1. Instale o **Scriptable** (App Store, grátis).
2. Copie todo o conteúdo de [`iphone/Commitly.js`](https://github.com/juancerqueiramiranda/commitly/blob/main/iphone/Commitly.js) (o GitHub tem um botão de copiar no topo do arquivo).
3. No Scriptable, toque no **+**, segure o dedo na tela em branco e toque em **Colar**. Toque no nome, no alto, e escreva `Commitly`.
4. Toque em ▶ e em **Copiar e abrir o GitHub**. Cole o código na página, confirme e volte para o Scriptable.
5. Na Tela de Início: segure o fundo > Editar > Adicionar Widget > Scriptable > tamanho **médio**.
6. Segure o widget > Editar Widget > em *Script* escolha `Commitly`.

**Ver um ano antigo:** toque nas setas, no próprio widget. Cada toque anda seis meses, e o quadro tem o mesmo tamanho em todos os anos. Elas precisam do Scriptable 1.8 ou mais novo. O widget pequeno mostra só o ano atual.

O iOS decide quando atualizar; o widget pede a cada 30 minutos. O acesso se renova sozinho. Se ele parar de valer, o widget mostra **Toque para entrar**.

## Desenvolver
- `npm install`, `npm test`
- `npm run dev` abre no PC; `npm run build:pc` gera o instalador (precisa de Rust).
- Para publicar uma versão, aumente o número em `pc/src-tauri/tauri.conf.json` e envie para a `main`. O GitHub monta, testa e publica em Releases ([receita](.github/workflows/windows.yml)).
- O instalador é montado pelo [Duck](https://github.com/juancerqueiramiranda/duck). O nome, as cores e o vídeo ficam em `pc/installer/duck`.
- `npm run build:iphone` regenera `iphone/Commitly.js` a partir de `widget.src.js`, `login.src.js`, `periods.src.js`, `core/stats.js`, `core/calendar.js`, `core/pixels.js` e das imagens em `iphone/icons/`. Para redesenhar as imagens: `node iphone/icons.mjs`.
- O servidor do ranking fica em `supabase/`: uma tabela e uma função.
- A página fica em `site/`: `cd site && npm install && npm run dev`. Cada envio para a `main` publica de novo na Vercel.
