<img src="pc/icon.svg" alt="" width="96">

# Commitly

Suas contribuições do GitHub no topo da tela do Windows e em um widget do iPhone.

**Veja como é: [getcommitly.vercel.app](https://getcommitly.vercel.app)**

Ainda não funciona no Mac.

## 1. Criar a chave
1. Abra https://github.com/settings/personal-access-tokens/new
2. Dê um nome, escolha a validade e **não marque nenhuma permissão**.
3. Gere e copie a chave (`github_pat_…`). Quando ela vencer, o widget pede outra.

Contribuições em repositórios privados só entram se a opção de mostrá-las estiver ligada no seu perfil do GitHub.

## 2. Windows
1. Baixe o [Commitly-Setup.exe](https://getcommitly.vercel.app/Commitly-Setup.exe) e abra. Ele não tem assinatura digital, então o Windows pode avisar: **Mais informações > Executar assim mesmo**.
2. Cole a chave no painel que se abre.
3. Passe o mouse na aba para abrir. O ícone perto do relógio tem: mostrar/esconder, iniciar com o Windows, atualizar, trocar chave e sair.

Atualiza a cada 15 minutos e some quando há algo em tela cheia.

## 3. iPhone
1. Instale o **Scriptable** (App Store, grátis).
2. Crie um script novo, chame de `Commitly` e cole todo o conteúdo de [`iphone/Commitly.js`](https://github.com/juancerqueiramiranda/commitly/blob/main/iphone/Commitly.js) (o GitHub tem um botão de copiar no topo do arquivo).
3. Toque em ▶ e cole a chave.
4. Na Tela de Início: segure o fundo > Editar > Adicionar Widget > Scriptable > tamanho **médio**.
5. Segure o widget > Editar Widget > em *Script* escolha `Commitly`.

O iOS decide quando atualizar; o widget pede a cada 30 minutos.

## Desenvolver
- `npm install`, `npm test`
- `npm run dev` abre no PC; `npm run build:pc` gera o instalador (precisa de Rust). Para publicar, copie-o para `site/public/Commitly-Setup.exe`.
- `npm run build:iphone` regenera `iphone/Commitly.js` a partir de `widget.src.js` e `core/stats.js`.
- A página fica em `site/`: `cd site && npm install && npm run dev`. Cada envio para a `main` publica de novo na Vercel.
