# Decisions

Background for the rules in [`AGENTS.md`](./AGENTS.md): what was measured, and what was tried and dropped. Rules belong there; only their background belongs here.

## Bundle size

`size-limit`'s esbuild pass does not mangle property names, so internal object shapes affect the measured bundle. One bundle-size experiment built 260 unique combinations: four prepared-data shapes crossed with six binary config/build choices, plus four `getSchema`/minification combinations. The retained shape returns typed positional tuples from `prepareVariants` and `prepareCompounds`, then reads them by index into descriptive locals. It reduced `index.cjs` from 1,666 B to 1,624 B and `config.cjs` from 1,451 B to 1,412 B, and passed 16 targeted parity probes. Two balanced A-B-B-A benchmark runs measured component creation at +2.8% and the design-system render pass at -0.3%; no row was more than 5% slower in both runs.

Do not destructure the prepared tuples: array destructuring goes through the iterator protocol and previously made component creation 5.6% and 7.7% slower across two runs, despite reducing `index.cjs` and `config.cjs` to 1,607 B and 1,388 B. The exhaustive pass also rejected single-letter object and compound fields as too obscure; their extra savings were 4 B for `index.cjs` and 14 B for `config.cjs`. Growable retained arrays traded memory for size, and package-local `minify: true` made the published `dist/` unreadable. Rewriting `getSchema`'s `reduce` as a loop remained larger: 340 B instead of 333 B for `tools.cjs`. Measure both size and every benchmark row before keeping another compaction.

The `@size-limit/esbuild>esbuild` pin is a measurement input, not a bundle input: moving it from `0.28.0` to `0.28.1` left every `dist/` artifact byte-identical but grew the measured brotli sizes by 15-19 B per entry (`index.cjs` 1624 → 1639, `config.cjs` 1412 → 1431, `tools.cjs` 333 → 350, `class-variance-authority`'s `index.js` 580 → 596). `0.28.2` measures identically to `0.28.1`, so pin the lowest patched version.
