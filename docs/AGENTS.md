# AGENTS.md

## Docs site learnings

Applies when working under `docs`. See also [Docs styling](#docs-styling) and [Docs writing](#docs-writing) below.

Keep it current as the [root guide](../AGENTS.md#keeping-this-guide-current-self-improving) describes.

- Content images must be imported from `docs/src/assets/` (`import wallpaper from "../../assets/img/wallpaper-4k.png"`), never passed to `<Image>`/`<Picture>` as a `/public` path: a string `src` skips optimisation, so every `srcset` entry serves the original file. `public/` copies stay only where a stable URL is linked, such as the wallpaper download. After touching images or bumping `astro`/`@astrojs/cloudflare`, check the build log's `before:`/`after:` sizes: with `astro` 7.4.7 or later, `@astrojs/cloudflare` below 14.4 wrote untransformed originals under `.avif`/`.webp` names while the build still passed.

- Inside `.sl-markdown-content`, Starlight's sibling selector adds top margin to block children after non-inline siblings. Components using grid/flex `gap-*` must zero affected child margins so the margin does not stack with the gap; see [`docs/src/components/stackblitz.astro`](./src/components/stackblitz.astro).

- `starlight-llms-txt` turns titled iframes into links in `llms-full.txt`, `llms-small.txt`, and custom-set outputs. Keep `customSelectors.all` in [`docs/astro.config.ts`](./astro.config.ts) paired with iframe removal in [`docs/src/lib/html-to-markdown.ts`](./src/lib/html-to-markdown.ts) so these outputs and Markdown mirrors omit embeds.

- The Worker is configured in [`docs/cloudflare.config.ts`](./cloudflare.config.ts) (`cf/config`), and the build writes Cloudflare's Build Output to `docs/.cloudflare/output/v1/`. `@astrojs/cloudflare` 15 deploys a fully static build as assets only and drops `worker.entrypoint` ([withastro/astro#18208](https://github.com/withastro/astro/issues/18208), closed as not planned), so the [`workerEntrypoint`](./src/integrations/worker-entrypoint.ts) `astro:build:done` hook bundles `src/worker.ts` into that output and adds its `manifest`. The hook fails the build once the adapter emits a Worker itself; remove it then. Dropping the adapter instead loses its generated `_redirects`, which `orderRedirects` and `versionRedirects` depend on. Switching to `output: "server"` pulls Starlight's `satteri` into the Worker bundle, which fails to resolve. Keep `session: false` so the adapter does not inject a `SESSION` KV binding. `pnpm --filter docs preview` (`astro preview`) serves the Build Output through the Worker, so it shows production request handling; check bindings with `pnpm --filter docs exec cf deploy --prebuilt --mode production --dry-run`.

- Keep `satteri@0.11.7` as a direct docs development dependency and externalize it only in Astro's Node prerender environment. Its native binding must resolve beside that package while rendering; it must not enter the deployed Worker bundle. Preserve existing `resolve.external` values when configuring it, and update the pin when `@astrojs/markdown-satteri` changes its supported range.

- `docs/src/integrations/**` is exercised by `pnpm --filter docs build`, not the unit-test coverage set. Static HTML is the integration contract because it supplies the page metadata and rendered content used for Markdown mirrors.

- [Cloudflare cache variation](https://developers.cloudflare.com/cache/concepts/vary/) requires configured `Accept` variants for HTML Cache Rules. If such a rule is added, configure and normalize `Vary: Accept`, or the negotiated Markdown variant can reach an HTML client.

- The stable home page publishes JSON-LD (`WebSite`, `SoftwareSourceCode` and the maintainer's `Person`) through [`docs/src/lib/structured-data.ts`](./src/lib/structured-data.ts), so search engines and AI agents can tell what the site is and who maintains it. It reads every name, URL and author from Astro's `site`, Starlight's title and the two package manifests, and links the license to the repository's own `LICENSE` file; change those sources rather than hard-coding values in the graph. Keep the `<` escape, which stops frontmatter text from closing the script element. Images that only decorate a link already named in text, such as the tutorial thumbnails, carry `alt=""`; every other content image needs descriptive alt text.

- `/api/stats` (`docs/src/worker/stats.ts`) rejects any count below half of its value in `docs/src/content/project-stats.json`, so a real drop past that point needs the file updated. The homepage script finds its numbers by `data-stat` attributes. The downloads card passes one as HTML in Starlight's `Card` `title`, which Starlight renders but does not document, so check both homepages after a Starlight upgrade.

- Docs `prebuild` runs [`docs/src/scripts/generate-bundle-sizes.ts`](./src/scripts/generate-bundle-sizes.ts) before `build`. Docs `dev` and `start` call it too. Docs `preview` runs `build`, which runs `prebuild`.

- The generator removes stale `docs/.generated/bundle-sizes.json` and runs each package's Size Limit CLI from that package directory. It validates `class-variance-authority/dist/index.js` and `cva/dist/index.cjs`, then atomically writes both results by package name. Root install/prepare provides `dist`. Run a package or root build after source edits before docs measurement.

- Type assertions in `*.test.ts` still pass through each package's `tsc` gate, but Vitest needs them inside a runtime `test()` to discover the file; after changing docs test TypeScript, run `pnpm --dir docs exec cf workers types` and `pnpm --dir docs exec astro check` as well as the focused Vitest suite.

- The custom watch-path gate is a compatibility layer (see [`.github/AGENTS.md`](../.github/AGENTS.md)). When Workers Builds can read `path_includes` and `path_excludes` from the checked-in `cloudflare.config.ts`, move the source of truth there and remove the JSON and sync instructions, but keep the gate until skipped builds also produce a stable required check. Update [`REVIEW.md`](../REVIEW.md) and the deployment docs in the same change.

## Docs styling

The `docs` site uses Tailwind CSS v4 through Starlight's official integration (`@astrojs/starlight-tailwind` + `@tailwindcss/vite`, currently `^4.2.4`; configured in [`docs/astro.config.ts`](./astro.config.ts) and [`docs/src/styles/main.css`](./src/styles/main.css)). Use Tailwind v4 utility syntax from the public [Tailwind CSS documentation](https://tailwindcss.com/docs/styling-with-utility-classes) and Starlight's [CSS & Tailwind guide](https://starlight.astro.build/guides/css-and-tailwind/#tailwind-css). Keep `docs/src/styles/main.css` for Tailwind/Starlight imports and `@theme` tokens, and use Starlight component overrides in `docs/src/components/` for component-level structure. For new or changed markup, use complete utility class names, `gap-*` for flex/grid child spacing, text size line-height modifiers such as `text-sm/6` instead of separate `leading-*` classes, and avoid new `@apply`, inline `style="…"`/`style={{ … }}` attributes, or per-component `<style>` blocks. Starlight's sidebar switches its own text sizes at `50rem`, not Tailwind's `md` (`48rem`), and exposes no token for it, so `main.css` names that breakpoint once as `--breakpoint-sl-sidebar`; sidebar overrides should use Starlight's `--sl-text-*` tokens under the `sl-sidebar:` variant (or `@variant sl-sidebar` in custom CSS) rather than `md:` utilities or a hard-coded media query. Use the `tailwind-css-v4` skill alongside these rules whenever touching styles, and `web-design-guidelines` when reviewing or building UI.

## Docs writing

Docs prose (`docs/src/content/docs/**`) follows the `writing-guidelines` skill (see [Skills](../.agents/AGENTS.md#skills)) — apply it whenever writing or editing docs content, not only when explicitly asked for a review pass. It layers this repo's house style (US English, no em/en-dash punctuation, verified `// =>` output comments, the beta/stable split, preserved author voice in FAQs/What's New) on top of the fetched upstream Vercel ruleset. Every page requires a `description` in its frontmatter — `docs/src/content.config.ts` enforces this via the Starlight schema, so a missing one fails the docs build.

When documenting equivalent beta integrations, present them neutrally in alphabetical order and give each independent example matching coverage. Use Starlight-generated heading IDs and update links when headings change instead of adding manual alias anchors.

When a page's usage recommendations change, condense them into the published `cva-best-practices` skill in the same PR.

The Tools page uses Vite `?raw` imports for source-backed example snippets. When moving a source file, update its import and the corresponding docs watch-path note, then inspect the generated Markdown after `pnpm --filter docs build` to confirm the snippet is still present.

The beta [What's New](./src/content/docs/beta/getting-started/whats-new.mdx) page is aimed at readers upgrading from `class-variance-authority@0.x` to `cva@1.0`. Beta-to-beta migration instructions belong in `cva-migrate`'s curated guides; the beta Skills page may point to the current guide without duplicating its steps. Do not add deprecated beta import-path notices to the API reference or Tools page either; show the current imports. Keep the `compose` → `composes` deprecation and faster type-checking enhancement, which are explicitly intended content. Until `cva@1.0.0` stable ships, every PR that changes `packages/cva` runtime behavior, types, exports, entry points, or requirements must update that page in the same PR so it still describes the net change from `class-variance-authority@0.x`, or say in the PR description why the net change is unaffected (beta-only churn, such as moving a beta entry point, belongs in `cva-migrate` alone). Whenever that page changes, re-verify `skills/cva-migrate/references/class-variance-authority-0.x.md` against it in the same PR, so the migration guide and the announcement never disagree. Do not let the announcement drift behind the code.

## Preview URLs

**Docs preview URLs come from the Cloudflare Workers Builds check run.** Every push gets a `Workers Builds: cva` check whose summary contains two URLs: a branch alias (`https://<branch-slug>-cva.joebell.workers.dev`, updated on every push) and a commit-pinned URL (`https://<hash>-cva.joebell.workers.dev`). Cloudflare also edits a single PR comment with the same links, but only for the latest commit, so read the check run for the exact commit instead. When asked for a preview link, reply with the branch URL alone and no accompanying text; give the commit URL only when asked for it specifically. Retrieve both with:

```sh
gh api repos/joe-bell/cva/commits/$(git rev-parse HEAD)/check-runs \
  --jq '.check_runs[] | select(.name | test("Workers")) | .output.summary' \
  | grep -oE 'https://[a-z0-9-]+\.joebell\.workers\.dev' | sort -u
```
