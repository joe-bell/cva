# AGENTS.md

## Package build learnings

Applies when working under `packages` — both published packages share this build pipeline.

Keep it current as the [root guide](../AGENTS.md#keeping-this-guide-current-self-improving) describes.

- Both published packages (`packages/cva`, `packages/class-variance-authority`) build with [`tsdown`](https://tsdown.dev) — the full pipeline (publish transform, config feature reference, what each build-time gate checks) is documented in [CONTRIBUTING.md's Build & publish section](../CONTRIBUTING.md#build--publish-packages); read it before touching either build. The agent-critical gotchas: each `package.json`'s `exports`/`publishConfig.exports` blocks are **regenerated on every build** — never hand-edit them, change that package's `tsdown.config.mts` (or the shared `.config/tsdown.base.mts`) instead (exception: the hand-maintained `publishConfig.typesVersions` blocks — `class-variance-authority`'s `./types` and `cva`'s `./config` and `./tools` node10 fallbacks — which tsdown preserves but doesn't generate); a red build from the attw/publint/unused gates means the _publish shape_ broke, not the source (tsdown's pack step applies `publishConfig` — verified by breaking `dts` and watching the gates fail); and always `pnpm pack`, never `npm pack`, since only pnpm applies the `publishConfig` exports rewrite.

- Package `build` scripts run only `tsdown`, so root `build` and `prepare:packages` create `dist` without measuring. Package `bundlesize` builds, then runs Size Limit.

- For a package-owned CSS asset, use tsdown's `copy` plus `exports.customExports` with `isPublish` so workspace consumers resolve `src/` and packed consumers resolve `dist/`; use a CSS `sideEffects` glob to preserve stylesheet imports without disabling JavaScript tree shaking. Keep the strict attw checks for JavaScript entries and exclude only the CSS entry, then verify a normal import from the packed package instead of adding a fake TypeScript declaration.

- Keep size-limit's scoped esbuild override in `pnpm-workspace.yaml`; docs tooling can upgrade independently. The `@size-limit/esbuild>esbuild` pin is a measurement input, not a bundle input: moving it changes the measured sizes while `dist/` stays byte-identical, so pin the lowest patched version. Re-measure and re-step the affected caps whenever that pin moves. Past measurements: [bundle-size decisions](./cva/DECISIONS.md#bundle-size).

- A Tailwind custom variant can nest a lower layer inside `utilities` (`utilities.base`), rather than target Tailwind's top-level `base` layer. Treat `base:` as defaults: ordinary matching state, responsive, and dark utilities still win through layer precedence, and class order does not merge them.
