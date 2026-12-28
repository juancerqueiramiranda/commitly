import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@stats": `${root}core/stats.js`,
      "@badges": `${root}core/badges.css`,
    },
  },
  server: { fs: { allow: [root] } },
  plugins: [
    {
      // O núcleo é um script comum, usado também pelo app e pelo widget.
      // Aqui a exportação no formato do Node dá lugar à que o site entende.
      name: "export-stats",
      transform: (code, id) =>
        id.endsWith("/core/stats.js") ? { code: code.replace(/^if \(typeof module.*$/m, "export default Stats;"), map: null } : null,
    },
  ],
});
