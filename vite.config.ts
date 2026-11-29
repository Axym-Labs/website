import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import fs from "fs";
import path from "path";
import fm from "front-matter";
import { componentTagger } from "lovable-tagger";
import { linksFromContent } from "./src/data/resource-links";

const WORK_SOURCES = [
  { dir: path.resolve(__dirname, "src/content/work"), extension: ".md" },
  { dir: path.resolve(__dirname, "src/generated/work"), extension: ".html" },
];
const INDEX_ID = "virtual:work-index";

/**
 * `virtual:work-index`: every work item's front matter plus the links line of its rendered page, without the page
 * content. Lists (homepage, /work/) import it and render on the first paint instead of fetching every page.
 */
function workIndex(): Plugin {
  const files = () =>
    WORK_SOURCES.flatMap(({ dir, extension }) =>
      fs.existsSync(dir) ? fs.readdirSync(dir).filter((name) => name.endsWith(extension)).sort().map((name) => path.join(dir, name)) : [],
    );
  return {
    name: "work-index",
    resolveId: (id) => (id === INDEX_ID ? `\0${INDEX_ID}` : undefined),
    load(id) {
      if (id !== `\0${INDEX_ID}`) return undefined;
      const items = files().map((file) => {
        this.addWatchFile(file);
        const { attributes, body } = fm<Record<string, unknown>>(fs.readFileSync(file, "utf8"));
        const date = attributes.date instanceof Date ? attributes.date.toISOString().slice(0, 10) : attributes.date;
        const links = [...linksFromContent(body), ...((attributes.links as { kind?: string; label: string; url: string }[]) ?? [])];
        return { ...attributes, date, links, content: "", content_format: attributes.content_format ?? "markdown" };
      });
      return `export default ${JSON.stringify(items)};`;
    },
    configureServer(server) {
      const reload = (file: string) => {
        if (!WORK_SOURCES.some(({ dir }) => file.startsWith(dir))) return;
        const module = server.moduleGraph.getModuleById(`\0${INDEX_ID}`);
        if (module) server.reloadModule(module);
      };
      for (const { dir } of WORK_SOURCES) server.watcher.add(dir);
      server.watcher.on("add", reload);
      server.watcher.on("unlink", reload);
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [workIndex(), react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
