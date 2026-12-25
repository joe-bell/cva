# AGENTS.md

## Docs site learnings

Applies when working under `docs`. See also [Docs styling](../AGENTS.md#docs-styling) and [Docs writing](../AGENTS.md#docs-writing) in the root guide.

These are the same durable learnings the root [`AGENTS.md`](../AGENTS.md) records, scoped here so they load only when relevant. Keep them current the same way — see [Keeping this guide current](../AGENTS.md#keeping-this-guide-current-self-improving).

- Content images must be imported from `docs/src/assets/` (`import wallpaper from "../../assets/img/wallpaper-4k.png"`), never passed to `<Image>`/`<Picture>` as a `/public` path: a string `src` skips optimisation, so every `srcset` entry serves the original file. `public/` copies stay only where a stable URL is linked, such as the wallpaper download. After touching images or bumping `astro`/`@astrojs/cloudflare`, check the build log's `before:`/`after:` sizes: with `astro` 7.4.7 or later, `@astrojs/cloudflare` below 14.4 wrote untransformed originals under `.avif`/`.webp` names while the build still passed.

- Inside `.sl-markdown-content`, Starlight's sibling selector adds top margin to block children after non-inline siblings. Components using grid/flex `gap-*` must zero affected child margins so the margin does not stack with the gap; see [`docs/src/components/stackblitz.astro`](../docs/src/components/stackblitz.astro).

- `starlight-llms-txt` turns titled iframes into links in `llms-full.txt`, `llms-small.txt`, and custom-set outputs. Keep `customSelectors.all` in [`docs/astro.config.ts`](../docs/astro.config.ts) paired with iframe removal in [`docs/src/lib/html-to-markdown.ts`](../docs/src/lib/html-to-markdown.ts) so these outputs and Markdown mirrors omit embeds.

- The Worker is configured in [`docs/cloudflare.config.ts`](../docs/cloudflare.config.ts) (`cf/config`), and the build writes Cloudflare's Build Output to `docs/.cloudflare/output/v1/`. `@astrojs/cloudflare` 15 deploys a fully static build as assets only and drops `worker.entrypoint` ([withastro/astro#18208](https://github.com/withastro/astro/issues/18208), closed as not planned), so the [`workerEntrypoint`](../docs/src/integrations/worker-entrypoint.ts) `astro:build:done` hook bundles `src/worker.ts` into that output and adds its `manifest`. The hook fails the build once the adapter emits a Worker itself; remove it then. Dropping the adapter instead loses its generated `_redirects`, which `orderRedirects` and `versionRedirects` depend on. Switching to `output: "server"` pulls Starlight's `satteri` into the Worker bundle, which fails to resolve. Keep `session: false` so the adapter does not inject a `SESSION` KV binding. `pnpm --filter docs preview` (`astro preview`) serves the Build Output through the Worker, so it shows production request handling; check bindings with `pnpm --filter docs exec cf deploy --prebuilt --mode production --dry-run`.

- Keep `satteri@0.11.7` as a direct docs development dependency and externalize it only in Astro's Node prerender environment. Its native binding must resolve beside that package while rendering; it must not enter the deployed Worker bundle. Preserve existing `resolve.external` values when configuring it, and update the pin when `@astrojs/markdown-satteri` changes its supported range.

- `docs/src/integrations/**` is exercised by `pnpm --filter docs build`, not the unit-test coverage set. Static HTML is the integration contract because it supplies the page metadata and rendered content used for Markdown mirrors.

- [Cloudflare cache variation](https://developers.cloudflare.com/cache/concepts/vary/) requires configured `Accept` variants for HTML Cache Rules. If such a rule is added, configure and normalize `Vary: Accept`, or the negotiated Markdown variant can reach an HTML client.

- The stable home page publishes JSON-LD (`WebSite`, `SoftwareSourceCode` and the maintainer's `Person`) through [`docs/src/lib/structured-data.ts`](../docs/src/lib/structured-data.ts), so search engines and AI agents can tell what the site is and who maintains it. It reads every name, URL and author from Astro's `site`, Starlight's title and the two package manifests, and links the license to the repository's own `LICENSE` file; change those sources rather than hard-coding values in the graph. Keep the `<` escape, which stops frontmatter text from closing the script element. Images that only decorate a link already named in text, such as the tutorial thumbnails, carry `alt=""`; every other content image needs descriptive alt text.
