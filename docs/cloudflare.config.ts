import { bindings, defineConfig } from "cf/config";

// The custom entrypoint serves Markdown for `Accept: text/markdown` and reads
// pages through ASSETS, so both stay declared here.
export default defineConfig({
  worker: {
    name: "cva",
    compatibilityDate: "2026-06-27",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "./src/worker.ts",
    workersDev: true,
    previewUrls: true,
    observability: { enabled: true },
    assets: {
      notFoundHandling: "404-page",
      runWorkerFirst: ["/*", "!/_astro/*", "!/assets/*", "!/pagefind/*"],
    },
    domains: ["cva.style"],
    env: {
      ASSETS: bindings.assets(),
    },
  },
});
