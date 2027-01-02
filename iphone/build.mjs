// Embute os cálculos de core/ e as imagens de icons/ no widget, porque o Scriptable só recebe um arquivo.
import { readFileSync, writeFileSync } from "node:fs";
const at = (p) => new URL(p, import.meta.url);
const core = (name) => readFileSync(at(`../core/${name}.js`), "utf8").replace(/^if \(typeof module.*\n?/m, "").trim();
const icon = (_, name) => readFileSync(at(`icons/${name}.png`)).toString("base64");
const part = (name) => readFileSync(at(`${name}.src.js`), "utf8").trim();
const widget = readFileSync(at("widget.src.js"), "utf8").replace("/*__LOGIN__*/", () => part("login")).replace("/*__PERIODS__*/", () => part("periods")).replace("/*__CORE__*/", () => `${core("stats")}\n\n${core("calendar")}\n\n${core("pixels")}`).replace(/__ICON_([a-z-]+)__/g, icon);
writeFileSync(at("Commitly.js"), widget);
