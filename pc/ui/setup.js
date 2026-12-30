// Tela de entrada: pelo navegador, com código, ou colando uma chave.
const { invoke } = window.__TAURI__.core;
const { listen } = window.__TAURI__.event;
const $ = (id) => document.getElementById(id);

const Setup = (() => {
  const PEEK_MS = 8000;
  const DONE_MS = 3000;
  const canLogin = invoke("login_available").catch(() => false);
  let peeking;
  let code = "";

  const pin = (pinned) => invoke("set_pinned", { pinned });

  // Mostra o painel por alguns segundos e solta. Preso, ele cobriria a tela sem ter como sair.
  function peek(ms = PEEK_MS) {
    clearTimeout(peeking);
    pin(true);
    peeking = setTimeout(() => pin(document.activeElement === $("token") && document.hasFocus()), ms);
  }

  function release() {
    clearTimeout(peeking);
    pin(false);
  }

  function step(name, error = "") {
    $("setup").dataset.step = name;
    $("setup-error").textContent = error;
    $("cancel").hidden = !data || name === "code";
  }

  async function show(error = "") {
    $("board").hidden = true;
    $("settings").hidden = true;
    $("ranking").hidden = true;
    $("setup").hidden = false;
    Size.apply();
    if (code) return;
    $("mini").replaceChildren();
    $("tab-text").textContent = "Conectar GitHub";
    const login = await canLogin;
    $("use-login").hidden = !login;
    step(login ? "login" : "key", error);
  }

  function done(json) {
    accept(json);
    $("token").value = "";
    $("token").blur();
    showBoard();
    peek(DONE_MS);
  }

  async function login() {
    $("login").disabled = true;
    step("login");
    try {
      code = await invoke("start_login");
      const mine = code;
      $("code").textContent = code;
      $("tab-text").textContent = `Código ${code}`;
      step("code");
      $("login").disabled = false;
      await navigator.clipboard.writeText(code).catch(() => {});
      release();
      invoke("open_login_page");
      const json = await invoke("finish_login");
      if (code !== mine) return;
      code = "";
      done(json);
    } catch (e) {
      // Ao cancelar, a tela já voltou ao começo.
      if (e === "login_cancelled") return;
      code = "";
      show(MESSAGES[e] || MESSAGES.other);
      $("login").disabled = false;
    }
  }

  async function connect(ev) {
    ev.preventDefault();
    $("connect").disabled = true;
    $("connect").textContent = "Conectando…";
    $("setup-error").textContent = "";
    try {
      done(await invoke("connect", { token: $("token").value.trim() }));
    } catch (e) {
      $("setup-error").textContent = e === "unauthorized" ? "O GitHub recusou essa chave. Confira ou crie outra." : MESSAGES[e] || MESSAGES.other;
    }
    $("connect").disabled = false;
    $("connect").textContent = "Conectar";
  }

  // Digitando a chave, o painel espera mesmo com o mouse fora dele.
  $("token").addEventListener("focus", () => { clearTimeout(peeking); pin(true); });
  $("token").addEventListener("blur", release);
  $("key-form").addEventListener("submit", connect);
  $("login").addEventListener("click", login);
  $("copy-code").addEventListener("click", () => navigator.clipboard.writeText(code).catch(() => {}));
  $("reopen").addEventListener("click", () => invoke("open_login_page"));
  $("cancel-login").addEventListener("click", () => { code = ""; invoke("cancel_login"); show(); });
  $("use-key").addEventListener("click", () => step("key"));
  $("use-login").addEventListener("click", () => step("login"));
  $("create-token").addEventListener("click", () => { release(); invoke("open_token_page"); });
  $("cancel").addEventListener("click", () => { release(); render(); showBoard(); });
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { $("token").blur(); release(); } });

  // Só a primeira abertura se apresenta sozinha; depois, a aba fechada já diz o que falta.
  function welcome() {
    if (localStorage.getItem("commitly-apresentado") || data) return;
    localStorage.setItem("commitly-apresentado", "1");
    peek();
  }

  return { show, peek, welcome };
})();
