// Tela de configurações. Os tamanhos em si ficam em size.js.
const Settings = (() => {
  function open() {
    $("account").textContent = `Conectado como ${data ? data.login : "ninguém"}`;
    $("board").hidden = true;
    $("settings").hidden = false;
    Size.apply();
  }

  // Quem abre a aba de novo espera ver o quadro, não as configurações.
  function close() {
    if ($("settings").hidden) return;
    showBoard();
  }

  $("open-settings").addEventListener("click", open);
  $("close-settings").addEventListener("click", close);
  for (const b of document.querySelectorAll(".switch-account")) b.addEventListener("click", () => Setup.show());

  return { close };
})();
