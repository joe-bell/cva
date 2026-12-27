# AGENTS.md

## Examples learnings

Applies when working under `examples` — the framework usage examples for each package.

These are the same durable learnings the root [`AGENTS.md`](../AGENTS.md) records, scoped here so they load only when relevant. Keep them current the same way — see [Keeping this guide current](../AGENTS.md#keeping-this-guide-current-self-improving).

- To verify an `examples/` change in a real StackBlitz WebContainer before merging, open it from GitHub against your branch: `https://stackblitz.com/github/joe-bell/cva/tree/<branch>/<dir>`. Branch names containing slashes (e.g. `claude/my-feature`) resolve fine — StackBlitz parses them correctly against the trailing path, so no slash-free branch is needed. When driving StackBlitz from a headless browser, open one project at a time: several opened at once all stall on "Cloning repo from GitHub". Check the runtime with `node -v` in the project's terminal, since StackBlitz picks it from `engines.node`.

- [`registry.json`](../registry.json) at the repo root is a [shadcn registry](https://ui.shadcn.com/docs/registry/github): `pnpm dlx shadcn@latest add joe-bell/cva/cn` reads it and its `files[].path` sources live from `main` at install time, with no published artifact. That makes `examples/beta/react-with-cn/src/cva.config.ts` a user-facing install source, so edit it deliberately, update the `path` in the same commit as any move, and keep `dependencies` on `cva@beta` until the npm `latest` dist-tag stops pointing at `0.0.0`.

- After a manual lockfile importer correction, verify the affected example’s resolved dependency versions. If `pnpm install --frozen-lockfile` reports “Already up to date” but leaves stale links, remove only that example’s disposable `node_modules` directory and reinstall with the frozen lockfile before building.
