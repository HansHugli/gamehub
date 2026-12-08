import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";

const here = (file: string): string => fileURLToPath(new URL(file, import.meta.url));
const version = (JSON.parse(readFileSync(here("./package.json"), "utf8")) as { version: string }).version;

/**
 * After a build, writes sw.js: the list of every file the build made, for the browser to keep so
 * that the games open with no network. A page is listed as its folder, the way it is asked for.
 */
function offline(): Plugin {
  let out = "";
  return {
    name: "gamehub-offline",
    apply: "build",
    configResolved(config) {
      out = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      if (!existsSync(join(out, "index.html"))) return;
      const hash = createHash("sha256");
      const files = readdirSync(out, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => join(entry.parentPath, entry.name).slice(out.length + 1).replaceAll("\\", "/"))
        .filter((file) => file !== "sw.js")
        .sort();
      for (const file of files) hash.update(file).update(readFileSync(join(out, file)));
      const listed = files.map((file) => (file === "index.html" ? "./" : file.replace(/\/index\.html$/, "/")));
      const text = readFileSync(here("./scripts/sw.template.js"), "utf8").replace("__BUILD__", hash.digest("hex").slice(0, 12)).replace("__FILES__", JSON.stringify(listed));
      writeFileSync(join(out, "sw.js"), text);
    },
  };
}

// One page per game plus the hub. Relative paths, so the site works under any address
// (GitHub Pages serves it from /gamehub/).
export default defineConfig({
  base: "./",
  define: { __VERSION__: JSON.stringify(version) },
  plugins: [offline()],
  build: {
    target: ["es2020", "safari15"],
    // Cube Paint carries three.js, which is about 540 kB before it is zipped
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      input: { hub: here("./index.html"), twofold: here("./twofold/index.html"), ladder: here("./ladder/index.html"), balance: here("./balance/index.html"), decant: here("./decant/index.html"), solitaire: here("./solitaire/index.html"), cube: here("./cube/index.html"), sudoku: here("./sudoku/index.html"), thread: here("./thread/index.html"), glimmer: here("./glimmer/index.html"), farm: here("./farm/index.html"), etch: here("./etch/index.html"), plumb: here("./plumb/index.html"), dusk: here("./dusk/index.html"), twins: here("./twins/index.html") },
    },
  },
});
