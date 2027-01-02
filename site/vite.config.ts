import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@stats": `${root}core/stats.js`,
      "@calendar": `${root}core/calendar.js`,
      "@pixels": `${root}core/pixels.js`,
      "@flame": `${root}core/flame.js`,
      "@badges": `${root}core/badges.css`,
      "@ranking": `${root}pc/ui/ranking.css`,
    },
  },
  server: { fs: { allow: [root] } },
  plugins: [
    {
      // O núcleo é um script comum, usado também pelo app e pelo widget.
      // Aqui a exportação no formato do Node dá lugar à que o site entende.
      name: "export-core",
      transform: (code, id) => {
        const names: Record<string, string> = { stats: "Stats", calendar: "Calendar", pixels: "Pixels", flame: "Flame" };
        const name = names[/\/core\/(\w+)\.js$/.exec(id)?.[1] ?? ""];
        return name ? { code: code.replace(/^if \(typeof module.*$/m, `export default ${name};`), map: null } : null;
      },
    },
  ],
});
