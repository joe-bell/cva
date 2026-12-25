import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import { build } from "vite";

const mainModule = "entry.mjs";

async function addWorker(assetsDir: URL, entrypoint: URL) {
  const workerDir = new URL("../", assetsDir);
  const configUrl = new URL("./worker.config.json", workerDir);
  const workerConfig = JSON.parse(await readFile(configUrl, "utf-8"));

  if (workerConfig.manifest) {
    throw new Error(
      "The adapter now emits a Worker bundle for this static build. Remove the worker-entrypoint integration.",
    );
  }
  if (!workerConfig.assets?.runWorkerFirst || !workerConfig.env?.ASSETS) {
    throw new Error(
      "The Build Output is missing runWorkerFirst or the ASSETS binding from cloudflare.config.ts.",
    );
  }

  await build({
    configFile: false,
    logLevel: "warn",
    publicDir: false,
    resolve: { conditions: ["workerd", "worker", "browser"] },
    ssr: { target: "webworker", noExternal: true },
    build: {
      ssr: fileURLToPath(entrypoint),
      outDir: fileURLToPath(new URL("./bundle/", workerDir)),
      emptyOutDir: true,
      target: "esnext",
      minify: false,
      rolldownOptions: { output: { entryFileNames: mainModule } },
    },
  });

  workerConfig.manifest = { type: "partial", mainModule, modules: {} };
  await writeFile(configUrl, `${JSON.stringify(workerConfig, null, 2)}\n`);
}

/**
 * Adds the custom Worker from `cloudflare.config.ts` to the Build Output.
 * `@astrojs/cloudflare` 15 deploys a fully static site as assets only and
 * drops `worker.entrypoint` (withastro/astro#18208).
 */
export function workerEntrypoint(path: string): AstroIntegration {
  let entrypoint: URL;

  return {
    name: "worker-entrypoint",
    hooks: {
      "astro:config:setup": ({ config }) => {
        entrypoint = new URL(path, config.root);
      },
      "astro:build:done": async ({ dir }) => {
        await addWorker(dir, entrypoint);
      },
    },
  };
}
