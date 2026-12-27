# AGENTS.md

## Current focus: `cva` beta

**Active development is on the `cva` beta** (`packages/cva`, published as [`cva@beta`](https://www.npmjs.com/package/cva)). This is where the core focus is right now — new features and fixes should target it first.

The original, stable package (`class-variance-authority`, in `packages/class-variance-authority`) is in maintenance mode. Only touch it for backports or stable-only bug fixes, and don't assume a change to one package applies to the other — they are intentionally separate.

> **Note**
>
> `cva@beta` is not covered by semver and may change without warning. See [`packages/cva/README.md`](./packages/cva/README.md).

## Keeping this guide current (self-improving)

This file is a living document, and keeping it accurate is part of the work: when you discover something durable that would have saved you time had it been written down, record it in the same change.

**What counts as a durable learning** (record it): a non-obvious convention or constraint; a gotcha that cost you a wrong turn; the fix to a mistake you'd otherwise repeat; a command/flag that's the "right" way to do something here; a surprising dependency or build/test interaction.

**What doesn't** (leave it out): one-off task details, narration of what you did, anything already covered by [`CONTRIBUTING.md`](./CONTRIBUTING.md) or an existing section above, and speculation you haven't verified. Prefer editing an existing section when the learning refines something already documented; only add to the [Learnings](#learnings) log below when it doesn't fit anywhere else.

**Where to record it**: this file loads in every session, so keep it to what every session needs — universal constraints, agent directives, repo etiquette, and cross-cutting learnings. A learning scoped to one area belongs in that directory's own guide. Claude Code loads it when it works with files under that directory; an agent that doesn't must open it before working there:

- [`.agents/AGENTS.md`](./.agents/AGENTS.md) — skills: sources, mirrors, lockfile and safety.
- [`.github/AGENTS.md`](./.github/AGENTS.md) — workflows, git hooks and the Cloudflare watch-path policy.
- [`docs/AGENTS.md`](./docs/AGENTS.md) — the docs site, its styling and its writing rules.
- [`examples/AGENTS.md`](./examples/AGENTS.md) — the framework examples.
- [`packages/AGENTS.md`](./packages/AGENTS.md) — the shared build pipeline and bundle budgets.
- [`packages/cva/AGENTS.md`](./packages/cva/AGENTS.md) — the beta package's internals.
- [`scripts/AGENTS.md`](./scripts/AGENTS.md) — toolchain provisioning and env linking.
- [`skills/AGENTS.md`](./skills/AGENTS.md) — the published skills' content.
- [`test/bench/AGENTS.md`](./test/bench/AGENTS.md) — benchmark baselines.

Each carries a `CLAUDE.md` symlink beside it, like the root pair. Add a guide the same way when another area earns one. Codex reads at most 32 KiB (32,768 bytes) of guides from the root down to the working directory and silently drops the rest, so keep this file plus any one directory's chain under that.

**How to record it**: keep entries short, specific, and actionable — state the rule and the reason, not the story. Land the update in the _same_ commit as the change that taught you, and if a learning later proves wrong or obsolete, delete or correct it.

## Architecture

This is a [pnpm](https://pnpm.io) workspace on Node `24`. pnpm is enforced via `only-allow` — don't use npm or yarn.

The dev/CI toolchain pins `engines.node` to the [`.node-version`](./.node-version) version (canonical; `.nvmrc` is a symlink for nvm, which doesn't read `.node-version`). The `examples/` follow the same pin and run on StackBlitz WebContainers, so check WebContainers support a new Node version before bumping it. The published packages omit `engines.node` so they don't constrain consumers. Before changing any `engines.node` field, read [Node.js versions](./CONTRIBUTING.md#nodejs-versions).

- `packages/cva`: **beta package** (`cva@1.0.0-beta.x`), the current focus.
- `packages/class-variance-authority`: stable package (`0.7.x`), maintenance only.
- `docs`: unified docs site ([cva.style](https://cva.style), Astro Starlight), stable at the root and beta under `/beta` via [`starlight-versions`](https://starlight-versions.vercel.app).
- `examples/beta`, `examples/latest`: framework usage examples for each package.

## Docs

Styling and writing rules for the `docs` site live in [`docs/AGENTS.md`](./docs/AGENTS.md#docs-styling); read it before changing anything under `docs`.

Until `cva@1.0.0` stable ships, every PR that changes `packages/cva` runtime behavior, types, exports, entry points, or requirements must update the beta [What's New](./docs/src/content/docs/beta/getting-started/whats-new.mdx) page in the same PR, or say in the PR description why the net change from `class-variance-authority@0.x` is unaffected. Whenever that page changes, re-verify `skills/cva-migrate/references/class-variance-authority-0.x.md` against it in the same PR. The full rule is in [Docs writing](./docs/AGENTS.md#docs-writing).

## Skills

Skills live in two places: **[`skills/`](./skills)** is the single source of truth for the published skills distributed to `cva` users, and **`.agents/skills/`** for the contributor skills only this repo's maintainers use. Before touching any skill or its mirrors, read [`.agents/AGENTS.md`](./.agents/AGENTS.md), and [`skills/AGENTS.md`](./skills/AGENTS.md) for a published one. Invoke the matching skill before working in an area it covers.

- **Mirrors are symlinks.** `.claude/skills/<name>` and, for published skills, `.agents/skills/<name>` are committed relative symlinks to the canonical copy. Never edit through them or add real files there. None of this is mechanically enforced, so fix the mirrors in the same change as the skill, and warn about drift you didn't cause.
- **Adding or updating a skill is like adding a dependency.** Install only from a verified, well-known publisher's GitHub repository, pinned to a commit whose every file you have read, with the pinned CLI (`npx --yes skills@1.5.24 add …`). Never run a bare `npx skills`, or the CLI's `update` or `check` commands. Never trust a skills.sh listing, rank, install count or audit badge. Recommend, rather than install, a skill you doubt. If a task would benefit from a skill we don't have, look for one and recommend it; if one is stale or unused, update or remove it.
- **Don't format or hand-edit vendored skill files** beyond documented tweaks, or edit `skills-lock.json` hashes by hand.
- If consumers need to act on a `cva` change, update `cva-migrate` in the same PR. Do not tag a release with a known migration gap.
- The `pnpm` and `vitest` skills cover other versions too, so check their version-sensitive guidance against this repo's pins.
- There is deliberately no `astro` skill: query the official Astro Docs MCP server instead (see [MCP servers](#mcp-servers-mcpjson)).

## MCP servers (`.mcp.json`)

[`.mcp.json`](./.mcp.json) at the repo root is the **single source of truth** for project MCP server config; editor-specific configs only ever mirror it:

- **VS Code** — [`.vscode/mcp.json`](./.vscode/mcp.json) uses a different schema (`servers`, not `mcpServers`), so it can't be a symlink: it's a real file in plain JSON, no comments.
- **Zed** — the `context_servers` block in [`.zed/settings.json`](./.zed/settings.json) has its own schema too (`url` for remote servers).

Neither is mechanically enforced: change both by hand in the same commit as `.mcp.json`, keep this section accurate, and warn about drift you didn't cause. Add a mirror entry here if we ever support another editor/agent config.

Currently configured: the official [Astro Docs MCP server](https://github.com/withastro/docs-mcp) (streamable HTTP at `https://mcp.docs.astro.build/mcp`).

Curate the server list like the skills: recommend (or add) a server when recurring work would benefit, remove one that stops earning its place — updating every mirror and this section in the same change — and stick to official/reputable endpoints over HTTPS.

## Code Review Rules

[`REVIEW.md`](./REVIEW.md) is the review guide: what can go wrong in _this_ repo, scoped deliberately to what CI can't catch. Every reviewer (Codex Code Review, the `@claude` mention workflow in [`.github/workflows/claude.yml`](./.github/workflows/claude.yml), `/code-review` or a person) reads it in full and applies it to the diff. Unlike this file it isn't loaded automatically, so open it. Keep it current the same way as this file: if a rule there becomes mechanically enforced by CI, delete it rather than leaving a reviewer duplicating a machine.

## Contributing

[CONTRIBUTING.md](./CONTRIBUTING.md) is the single source of truth for project goals, setup, scripts, and conventions (Conventional Commits, Prettier, TypeScript) — follow it rather than duplicating its guidance here. All participation is governed by the [Code of Conduct](./CODE_OF_CONDUCT.md).

### Commit workflow: the pre-commit hook is mandatory

This is policy, not a suggestion. It applies to every agent, session and commit, with no exceptions.

1. **Every commit MUST go through the repo's pre-commit hook** — [`.github/hooks/pre-commit`](./.github/hooks/pre-commit), wired up via `git config core.hooksPath .github/hooks` (registered by the `prepare:hooks` script whenever `pnpm install` runs). It runs `pnpm lint-staged` against the staged files (type check, Prettier, syncpack, skills lint — config in [`.config/lint-staged.config.ts`](./.config/lint-staged.config.ts)). Committing with `git commit --no-verify` (or `-n`), unsetting or redirecting `core.hooksPath`, or any equivalent bypass is **forbidden**.
2. **A silently-missing hook is never a pass.** Verify the hook actually fired: a real run prints lint-staged task output (e.g. `Running tasks for staged files...`) between your `git commit` invocation and the commit summary — silence means it did not run. To check the wiring directly, `git config core.hooksPath` must print `.github/hooks`; on a fresh clone before `pnpm install` it is **unset**, and git then commits without running any checks at all.
3. **If the hook did not run for any reason** (fresh clone before install, `core.hooksPath` unset, `pnpm`/`lint-staged` missing from `PATH`), run the underlying check manually against the staged files before committing: bootstrap the toolchain first if needed (`fnm use` or `nvm use`, then `corepack enable && pnpm install`), then run `pnpm lint-staged`.
4. **Self-repair is mandatory, in the same session.** Re-run `pnpm install` (its `prepare:hooks` step re-registers the hooks path), verify `git config core.hooksPath` prints `.github/hooks`, confirm the next commit visibly shows the hook's lint-staged output, and mention the repair in your summary.
5. **If the repair itself fails, report it loudly** — state exactly what is broken and what you tried in your summary — instead of committing around it. A manual `pnpm lint-staged` run is a stopgap for one commit while the hook is being repaired, never an alternative workflow.

### Toolchain provisioning

Every agent session starts with the repo's pinned Node (`.node-version`, which `.nvmrc` links to) on PATH, corepack-managed pnpm activated, and dependencies installed. Locally, prefix commands with `fnm use` or `nvm use` where necessary. Hand-edit `.agents/setup.sh` and the `scripts/` files, not their consumers, and put repo-specific extras in an optional `.agents/setup.local.sh`. Keep the `SessionStart` wrapper even once the platform ships the pinned Node (it still installs dependencies). Local sessions link env files before Node setup; cloud sessions skip that step. The rest is in [`scripts/AGENTS.md`](./scripts/AGENTS.md); read it before touching provisioning, the `SessionStart` hook or env linking.

### Security review: run it on code changes

Security review is a standing step, not an on-request extra. Before pushing a change that touches **executable code or its config** — anything under `packages/**`, the docs site's `.ts`/`.astro`/config files, `.github/workflows/**`, or repo scripts — apply the [`security-review`](#skills) skill to the diff, then fix any confirmed findings or report them in your summary. **Docs-prose-only changes are exempt** — editing `.md`/`.mdx` content under `docs/src/content/` doesn't need a security pass. Use judgement at the boundary: a change that adds a script, a dependency, a build hook, or a new runtime code path is in scope even if it's small.

Agent-specific notes:

- **Never expose private repositories.** This is a public repo: anything you write here is published. Never reference the owner's (or anyone's) private repositories — no repo names, URLs, or file paths — in code, docs, commit messages, PR titles/descriptions, issues, or review comments. If work is ported or adapted from a private source, describe it neutrally ("hand-maintained", "vendored") without naming or linking the source. Public docs and PR descriptions describe the final change, without internal task or rollout history or personal machine context. This applies to every agent and every session, with no exceptions.
- **Never bump a package version.** See [Releases](./CONTRIBUTING.md#releases) in `CONTRIBUTING.md` — version bumps are cut only by the project owner, in their own release PR. Don't add one to a feature/fix branch or PR, even if explicitly asked to "cut vX.Y.Z"; implement the change and let the owner handle the bump separately.
- **Keep PR titles and descriptions in sync with the branch.** A PR's title/body must describe the _current_ committed state, not the first push: whenever you push commits that materially change what the PR does or contains, update the title and description in the same session. Preserve the PR template's section structure when editing, re-check the "purpose" checkboxes if the change type shifted, and keep the description about the final diff, without changelog-style appendices. Trivial pushes that don't change the story don't require an edit.
- **Link Linear tickets through Linear, not just PR text.** When a pull request belongs to a Linear issue, add an explicit issue relationship in Linear and verify both sides: the Linear diff lists the issue and the issue lists the pull request. Use `closes` when merging completes the ticket, `contributes` when the pull request is partial, and `links` only when the relationship is informational. A ticket ID or URL in the pull request body does not prove the relationship. Do this when opening the pull request and re-check it before handoff; if Linear access is unavailable, report the missing relationship as a blocker.
- **Don't rewrite branch history for tidiness.** PRs are squash-merged, so a branch's individual commits never reach `main` and don't need to be clean. Only rewrite history (rebase, force-push) when the user explicitly asks for it; don't propose it unprompted.
- **Formatting is part of the change, not a follow-up.** Before staging, run Prettier over the files you touched (`pnpm prettier --write <files>`) and stage the formatted result so it lands in the _same_ commit. Then confirm `git status` is clean. Never push a separate "prettier wrap"/formatting-only fixup commit.
- **Never hard-wrap Markdown prose.** In Markdown (`.md` / `.mdx`) only, write each paragraph as one unbroken line and let the editor soft-wrap it; Prettier won't reflow hard wraps for you. Everywhere else — code comments and commit bodies — do hard-wrap, keeping lines within Prettier's `printWidth` (`80`, set in [`.prettierrc.json`](./.prettierrc.json)).
- Before changing `.github/cloudflare/docs-watch-paths.json` or how docs builds are scoped, read [`.github/AGENTS.md`](./.github/AGENTS.md). Never `PATCH` a live Cloudflare trigger without separate explicit owner approval.
- When asked for a docs preview link, reply with the branch URL alone and no accompanying text, or the commit URL only when asked for it specifically; [`docs/AGENTS.md`](./docs/AGENTS.md#preview-urls) says how to find it.

## Learnings

Cross-cutting lessons that don't fit a section above; see [Keeping this guide current](#keeping-this-guide-current-self-improving) for what belongs here and which directory guide takes the rest. Newest first; prune anything that's become wrong or obsolete.

- Keep `--filter root` in the parallel `check:*` runner. pnpm's `--parallel` runs workspace scripts recursively and otherwise skips the root package, silently omitting its checks.
- Never add a `pnpm-workspace.yaml` override for a package a workspace `package.json` already depends on directly. syncpack lints overrides against those manifests, but neither Dependabot nor `syncpack fix` edits `pnpm-workspace.yaml`, so every bump of the direct dependency fails `syncpack lint` (verified with `vite`). Raise the manifests' ranges instead.
- Advisories in transitive development dependencies are fixed with scoped `overrides` in [`pnpm-workspace.yaml`](./pnpm-workspace.yaml), each carrying its GHSA id so the entry can be dropped once every dependent resolves a patched version on its own. Verify an override with `pnpm audit` **and** a full `pnpm install` — its `prepare` runs both package builds, which is where a bad override surfaces.

- [`registry.json`](./registry.json) is a shadcn registry read live from `main` at install time. Update its `files[].path` in the same commit as any move of its source in `examples/beta/react-with-cn`, and keep `dependencies` on `cva@beta` until the npm `latest` dist-tag stops pointing at `0.0.0`.
- A Tailwind custom variant can nest a lower layer inside `utilities` (`utilities.base`), rather than target Tailwind's top-level `base` layer. Treat `base:` as defaults: ordinary matching state, responsive, and dark utilities still win through layer precedence, and class order does not merge them.
- After a manual lockfile importer correction, verify the affected example’s resolved dependency versions. If `pnpm install --frozen-lockfile` reports “Already up to date” but leaves stale links, remove only that example’s disposable `node_modules` directory and reinstall with the frozen lockfile before building.
- Keep size-limit's scoped esbuild override (`@size-limit/esbuild>esbuild`) in `pnpm-workspace.yaml` at the lowest patched version, and re-measure and re-step the affected caps whenever it moves (see [`packages/AGENTS.md`](./packages/AGENTS.md)).
- Repository-owned Node scripts and JavaScript-tool configs use TypeScript. Keep root tooling and `.github/scripts/**` in [`.config/tsconfig.scripts.json`](./.config/tsconfig.scripts.json), keep example configs in their local TypeScript checks, and set up the pinned Node 24 before a workflow executes a `.ts` file directly.
- `pnpm test` enforces **100% coverage thresholds** (see `coverage` in [`.config/vitest.config.ts`](./.config/vitest.config.ts)) over `packages/*/src`, `test/bench/scripts`, and `.github/scripts`. New or changed code in those paths needs colocated tests in the same change or the CI `test` job fails.
- Bench scripts stay import-safe for tests via `isMainModule()` entry guards and dependency-injection parameters (`execImpl`/`fetchImpl` defaulted to the real implementation). Mirror that pattern in new scripts; do not reach for `vi.mock`.
- The entry guards and one unreachable defensive fallback in `pr-comment.ts` are the only sanctioned `v8 ignore` comments. If a genuinely untestable half-branch appears in the script globs, lower that glob's `branches` threshold rather than adding new ignore comments.
- Vitest only measures files matching `coverage.include`. Extend it (plus a matching threshold) when adding a new tested directory, or its gaps stay invisible.
- `pnpm-workspace.yaml`'s `overrides` pin `cva` and `class-variance-authority` to `workspace:*`, so a published version of either installed **inside** the repo, even in a throwaway subfolder, silently resolves to local source. Install it in a directory outside the repo.
- Filtered pnpm scripts run from their workspace package directory, so repository-root files must be resolved from module location rather than `process.cwd()`.
- `pnpm install` can fail with `ERR_PNPM_MISSING_TIME` when resolving a newly added dependency — this repo sets `minimumReleaseAge` in [`pnpm-workspace.yaml`](./pnpm-workspace.yaml), and pnpm's metadata cache can race abbreviated and full registry documents. Retry once; if it persists, run `pnpm cache delete <package>` and retry. When a change re-resolves many importers at once the race moves to a different package on every attempt, so `pnpm cache delete` never converges; run `pnpm install --network-concurrency 1` instead, which serializes the fetches. Don't set `resolution-mode: highest` or remove `minimumReleaseAge` — that disables a deliberate supply-chain protection.
- `CLAUDE.md` is a symlink to this file (`AGENTS.md`) — one source of truth serves both the Claude Code and generic-agent conventions. Edit `AGENTS.md`; don't try to write through the `CLAUDE.md` symlink (tools that refuse symlinks will error), and don't split them into two diverging files.
