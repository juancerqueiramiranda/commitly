// Gera as imagens da chama e da coroa do widget, com o mesmo desenho do app: node iphone/icons.mjs
// O widget não tem animação, então cada imagem é um instante. Usa o Playwright, que não é dependência do projeto.
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const at = (p) => new URL(p, import.meta.url);

// Um instante sem gotas soltas e com o corpo cheio, para não parecer espremida em tamanho pequeno.
const MOMENT = 8.05;
const crown = /<svg class="crown"[\s\S]*?<\/svg>/.exec(readFileSync(at("../pc/ui/index.html"), "utf8"))[0];

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(`<body>${crown.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="210"')}</body>`);
await page.addScriptTag({ content: readFileSync(at("../core/flame.js"), "utf8") + ";window.Flame = Flame;" });
const images = await page.evaluate(async (moment) => {
  // Tira a folga transparente e deixa na altura pedida, em pixels de tela 3x.
  const trim = (source, height) => {
    const { data, width: w, height: h } = source.getContext("2d").getImageData(0, 0, source.width, source.height);
    let [left, top, right, bottom] = [w, h, 0, 0];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] < 128) continue;
      [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x + 1), Math.max(bottom, y + 1)];
    }
    const out = document.createElement("canvas");
    out.height = height;
    out.width = Math.round(height * (right - left) / (bottom - top));
    const context = out.getContext("2d");
    context.imageSmoothingQuality = "high";
    context.drawImage(source, left, top, right - left, bottom - top, 0, 0, out.width, out.height);
    return out.toDataURL("image/png").split(",")[1];
  };
  const flame = (lit) => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 280, height: 320 });
    window.Flame.paint(canvas, moment, lit);
    return trim(canvas, 54);
  };
  const drawing = new Image();
  drawing.src = "data:image/svg+xml;utf8," + encodeURIComponent(new XMLSerializer().serializeToString(document.querySelector("svg")));
  await drawing.decode();
  const canvas = Object.assign(document.createElement("canvas"), { width: 240, height: 210 });
  canvas.getContext("2d").drawImage(drawing, 0, 0);
  return { "chama-acesa": flame(true), "chama-apagada": flame(false), coroa: trim(canvas, 45) };
}, MOMENT);
await browser.close();
for (const [name, data] of Object.entries(images)) writeFileSync(at(`icons/${name}.png`), Buffer.from(data, "base64"));
