// Embute core/stats.js no widget, porque o Scriptable só recebe um arquivo.
import { readFileSync, writeFileSync } from "node:fs";
const at = (p) => new URL(p, import.meta.url);
const stats = readFileSync(at("../core/stats.js"), "utf8").replace(/^if \(typeof module.*\n?/m, "").trim();
writeFileSync(at("Commitly.js"), readFileSync(at("widget.src.js"), "utf8").replace("/*__STATS__*/", () => stats));
