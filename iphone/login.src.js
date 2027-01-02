// Entrada com o GitHub por código. Entra no widget pelo build.mjs.

function readPending() {
  if (!Keychain.contains(PENDING)) return null;
  const pending = JSON.parse(Keychain.get(PENDING));
  return pending.expires > Date.now() ? pending : null;
}

const savePending = (pending) => Keychain.set(PENDING, JSON.stringify(pending));
async function newCode() {
  const { json } = await post(CODE_URL, { client_id: CLIENT_ID, scope: "read:user" });
  if (!json.user_code) throw new Error("Resposta inesperada do GitHub");
  const pending = { device: json.device_code, code: json.user_code, interval: json.interval || 5, expires: Date.now() + json.expires_in * 1000 };
  savePending(pending);
  return pending;
}

// Pergunta algumas vezes se a pessoa já confirmou. Devolve "done", "waiting" ou "failed".
async function checkLogin(pending, tries) {
  for (let i = 0; i < tries; i++) {
    await sleep(pending.interval * 1000);
    let json;
    try {
      ({ json } = await post(TOKEN_URL, { client_id: CLIENT_ID, device_code: pending.device, grant_type: "urn:ietf:params:oauth:grant-type:device_code" }));
    } catch (e) {
      continue; // A conexão cai quando o iPhone troca de app.
    }
    if (json.access_token) {
      saveAccess(json);
      Keychain.remove(PENDING);
      return "done";
    }
    if (json.error === "slow_down") {
      pending.interval = json.interval || pending.interval + 5;
      savePending(pending);
    } else if (json.error !== "authorization_pending") {
      Keychain.remove(PENDING);
      return "failed";
    }
  }
  return "waiting";
}

async function showCode(code, note) {
  const a = new Alert();
  a.title = code;
  a.message = note;
  a.addAction("Copiar e abrir o GitHub");
  a.addAction("Já confirmei");
  a.addCancelAction("Cancelar");
  return a.presentAlert();
}

// O código fica guardado: se o iPhone fechar o Scriptable no meio, a próxima abertura continua dali.
async function signIn(why = "") {
  let note = why + "Cole este código no GitHub e confirme. Depois volte para o Scriptable.";
  let pending = readPending();
  let state = pending ? await checkLogin(pending, 1) : "waiting";
  while (state !== "done") {
    if (state === "failed") note = "A entrada foi recusada ou o código venceu. Use este novo.";
    if (state === "failed" || !pending || pending.expires <= Date.now()) pending = await newCode();
    const choice = await showCode(pending.code, note);
    if (choice === -1) return false;
    if (choice === 0) {
      Pasteboard.copy(pending.code);
      Safari.open("https://github.com/login/device");
    }
    state = await checkLogin(pending, choice === 0 ? 3 : 1);
    note = "O GitHub ainda não confirmou. Cole este código lá e depois volte para o Scriptable.";
  }
  return true;
}

async function tell(message) {
  const a = new Alert();
  Object.assign(a, { title: "Não deu para entrar", message });
  a.addCancelAction("Fechar");
  await a.presentAlert();
}
