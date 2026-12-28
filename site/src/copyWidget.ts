import source from "../../iphone/Commitly.js?raw";
import { byId } from "./demo/render";

/** Copia o script do Scriptable direto da página, sem passar pelo GitHub. */
export function setupCopy(): void {
  const status = byId("copy-status");
  byId("copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(source);
      status.textContent = "Código copiado. Agora cole no Scriptable.";
    } catch {
      status.textContent = "O navegador não deixou copiar. Abra o arquivo no GitHub e copie de lá.";
    }
  });
}
