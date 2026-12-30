import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@stats": `${root}core/stats.js`,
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
        const name = id.endsWith("/core/stats.js") ? "Stats" : id.endsWith("/core/flame.js") ? "Flame" : null;
        return name ? { code: code.replace(/^if \(typeof module.*$/m, `export default ${name};`), map: null } : null;
      },
    },
  ],
});
