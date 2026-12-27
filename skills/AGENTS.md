# AGENTS.md

## Published skills

Applies when working under `skills` — the reusable skills distributed to `cva` users. Contributor skills, the mirrors every skill needs, the `skill-check` rules and the safety rules for third-party skills live in [`.agents/AGENTS.md`](../.agents/AGENTS.md); read it before adding, removing or renaming a skill.

Keep it current as the [root guide](../AGENTS.md#keeping-this-guide-current-self-improving) describes.

[`skills/`](./) is the single source of truth for published skills. Each one is mirrored by a relative symlink at `.agents/skills/<name>` and `.claude/skills/<name>`; edit the file here, never a mirror. Run `pnpm lint:skills` after every change.

- `cva-best-practices` — hand-maintained at `skills/cva-best-practices/SKILL.md`, with version detection to keep beta APIs out of stable projects; intentionally absent from `skills-lock.json`. Keep tips in the relevant docs pages and condense their guidance into this skill.
- `cva-migrate` — also the skill to update when guidance for an upcoming release needs writing. [`skills/cva-migrate/SKILL.md`](./cva-migrate/SKILL.md) is a thin **router**: it detects the installed version and package manager, then loads at most one curated guide from [`skills/cva-migrate/references/`](./cva-migrate/references): per-release guides for beta-to-beta routes, plus the guide from the stable `class-variance-authority` package, whose destination row moves forward with each `cva` release it is re-verified against. A route matches on both its source range and its destination, and the router researches the release history when nothing matches. That progressive loading is the design — never inline a release guide back into the router, and never have it read more than the one reference a route needs. Curated from the real GitHub releases and npm tarballs; hand-maintained and intentionally absent from `skills-lock.json`. It has to stand alone when copied out of this repo, because from `cva@1.0.0-beta.11` onward each beta release embeds its tagged `SKILL.md` and references in the GitHub release body (see [Releases](../CONTRIBUTING.md#releases)); earlier releases predate the skill and carry no copy.

If a `cva` change needs consumers to act, update the matching guide and router row in the same PR and run the skill checks; if it does not, leave `cva-migrate` unchanged rather than adding an empty guide. The full check to run before every beta version bump is in [`packages/cva/AGENTS.md`](../packages/cva/AGENTS.md).
