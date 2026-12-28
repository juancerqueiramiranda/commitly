// Desenha as imagens do instalador a partir da logo: node pc/installer/build-art.mjs
// Precisa do rsvg-convert e do ImageMagick. O NSIS só aceita BMP de 24 bits.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../..");
const tmp = mkdtempSync(join(tmpdir(), "commitly-"));
const embed = (file) => "data:image/svg+xml;base64," + readFileSync(join(root, file)).toString("base64");
const icon = embed("pc/icon.svg");
const LEVELS = ["#1f2522", "#0e4d2b", "#0b7a3b", "#22b14c", "#3be467"];

// Quadradinhos que ficam mais verdes para baixo, como um ritmo que cresce.
function squares() {
  const out = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 9; x++) {
    const level = Math.max(0, Math.min(4, Math.round(y / 2 + ((x * 7 + y * 5) % 5) / 2 - 0.8)));
    out.push(`<rect x="${15 + x * 15}" y="${182 + y * 15}" width="12" height="12" rx="3" fill="${LEVELS[level]}"/>`);
  }
  return out.join("");
}

const art = {
  sidebar: [164, 314, `<rect width="164" height="314" fill="#0b0d0c"/>
    <image href="${icon}" x="50" y="34" width="64" height="64"/>
    <image href="${embed("site/public/wordmark-light.svg")}" x="32" y="112" width="100" height="23"/>${squares()}`],
  header: [150, 57, `<rect width="150" height="57" fill="#ffffff"/><image href="${icon}" x="101" y="8" width="41" height="41"/>`],
};

for (const [name, [w, h, body]] of Object.entries(art)) {
  const svg = join(tmp, name + ".svg");
  const png = join(tmp, name + ".png");
  writeFileSync(svg, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${body}</svg>`);
  execFileSync("rsvg-convert", ["--unlimited", "-w", w, "-h", h, svg, "-o", png].map(String));
  execFileSync("convert", [png, "-alpha", "off", "-type", "TrueColor", `BMP3:${join(here, name + ".bmp")}`]);
}
