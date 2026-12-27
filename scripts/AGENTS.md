# AGENTS.md

## Toolchain provisioning

Applies when working under `scripts`, or on `.agents/setup.sh` or `.claude/hooks`.

These are the same durable learnings the root [`AGENTS.md`](../AGENTS.md) records, scoped here so they load only when relevant. Keep them current the same way — see [Keeping this guide current](../AGENTS.md#keeping-this-guide-current-self-improving).

Every agent session — Claude Code local and Claude Code on the web — starts with the repo's pinned Node (`.node-version`, which `.nvmrc` links to) on PATH, corepack-managed pnpm activated, and dependencies installed. Before local Claude sessions start Node setup, [`scripts/setup-worktree.sh`](./setup-worktree.sh) links `.env` and `.env.local` files from the primary checkout into workspace packages using roots from `pnpm-workspace.yaml`; cloud sessions skip this step. Local sessions get the pinned Node from fnm or nvm (see the fnm/nvm bullet below); cloud/remote containers lack the pin, so Claude Code on the web provisions it via [`.agents/setup.sh`](../.agents/setup.sh) behind a thin wrapper: [`.claude/hooks/session-start.sh`](../.claude/hooks/session-start.sh) (Claude Code's `SessionStart` hook, registered in [`.claude/settings.json`](../.claude/settings.json)). The wrapper ensures the pinned Node and installs dependencies automatically, so sessions start ready to build. [`scripts/setup-node.sh`](./setup-node.sh) is a sourceable PATH shim for non-interactive shells (git hooks — see [`.github/hooks/pre-commit`](../.github/hooks/pre-commit)) where Node is provisioned but not on PATH. Hand-edit `.agents/setup.sh` and the `scripts/` files, not their consumers; `.agents/setup.sh` is generic and kept unmodified, so repo-specific extras go in an optional `.agents/setup.local.sh`, which it sources. Keep the wrapper even once the platform ships the pinned Node (it still installs dependencies).

- Local env-linking scripts run before Node setup, so use POSIX utilities and resolve directories with `cd -P && pwd` rather than relying on a Homebrew `realpath` binary being on PATH.

- Local Node comes from a version manager reading `.node-version`: fnm reads it directly and nvm reads it through the `.nvmrc` symlink, so prefix commands with `fnm use` or `nvm use` where necessary ([`scripts/setup-node.sh`](./setup-node.sh) tries fnm first, then nvm). If you're Zed's agent you likely **won't** need to. See above for how cloud/remote sessions get the pinned Node instead.
