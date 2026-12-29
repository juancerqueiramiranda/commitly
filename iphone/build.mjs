// Embute core/stats.js e as imagens de icons/ no widget, porque o Scriptable só recebe um arquivo.
import { readFileSync, writeFileSync } from "node:fs";
const at = (p) => new URL(p, import.meta.url);
const stats = readFileSync(at("../core/stats.js"), "utf8").replace(/^if \(typeof module.*\n?/m, "").trim();
const icon = (_, name) => readFileSync(at(`icons/${name}.png`)).toString("base64");
const widget = readFileSync(at("widget.src.js"), "utf8").replace("/*__STATS__*/", () => stats).replace(/__ICON_([a-z-]+)__/g, icon);
writeFileSync(at("Commitly.js"), widget);
