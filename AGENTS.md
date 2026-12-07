# AGENTS.md

Tuxbattle: a retro handheld-style battle in the browser, Tux against trouble in production. A rebuild of a terminal game (the reference, `~/repos/pokemon`, frozen at `95582d5`). A hobby project in a public GitHub repo (`martinlillebo/tuxbattle`, GPL-3.0-or-later), live at https://martinlillebo.github.io/tuxbattle/.

## Start of a session

Subagents: your brief replaces this section and **End of a session**; follow *Implementers* in [`docs/WORKFLOW.md`](docs/WORKFLOW.md).

1. Read [`docs/SPEC.md`](docs/SPEC.md). It is both the spec and the live status: the **Status** table and **Next up** say where the last session stopped, and which decisions are settled.
2. Run `git log --oneline -15` to see recent work.
3. Use the vocabulary in [`GLOSSARY.md`](GLOSSARY.md) for code, docs and in-game text.

## Working rules

- **Spec first.** When behaviour changes, update the relevant SPEC section and the Status table in the same commit. The SPEC must always describe the game as it is (or, for Planned rows, as it will be).
- **Port the idea, not the code.** Look numbers, text and looks up in the reference; don't translate its Python line by line. Never change the reference.
- **Version control is yours.** Commit each self-contained step yourself, with an imperative subject line, and push `main` to `origin` after committing. Every push to `main` runs the check on GitHub Actions and redeploys the live site, so only push a green, playable state. Never force-push or rewrite history.
- **The repo is public:** never commit secrets, credentials or anything personal beyond what's already there.
- **One session at a time.** If `git status` shows changes you didn't make, or files keep changing, leave them alone and ask the user before committing.
- **Single check:** `bun run check` (Biome, `tsc`, `bun test`, build). It also runs as a git hook, so a red check blocks the commit. Fix the cause; don't bypass it. `bun run fix` applies Biome's formatting.
- **Content** (Combatants, Moves, Items, messages, sound names) lives in `src/content.ts`. After changing content or rules, run `bun tools/balance.ts` and keep the win rates inside the SPEC's balance targets.
- **Glossary and ADRs:** new or changed domain terms go into `GLOSSARY.md`. A decision that is hard to reverse, surprising, and the result of a real trade-off gets an ADR in `docs/adr/`.
- **Delegating:** before dispatching subagents, read [`docs/WORKFLOW.md`](docs/WORKFLOW.md) (Opus controls and reviews, Sonnet implements).
- **Visuals:** tests can't judge looks. After any visual change, render a PNG (`bun tools/preview.ts OUT.png`, or `bun tools/frames.ts` for a sheet) and look at it. Compare with the reference's `uv run tools/preview.py OUT.png --size 120x40` when porting a look.
- **Sound:** automated runs must stay silent; tests and tools use a silent audio output.

## Gotchas

- Bun lives in `~/.bun/bin`, which non-interactive shells may not have on `PATH`. Use `export PATH="$HOME/.bun/bin:$PATH"` first; the pre-commit hook does this itself.
- `tsc` is TypeScript 7. Typed arrays are generic: a buffer handed to `ImageData` must be `Uint32Array<ArrayBuffer>`, not plain `Uint32Array`.
- Colours are packed as `0xAABBGGRR` (`rgb()` in `framebuffer.ts`), so a `Uint32Array` over the `ImageData` bytes reads them directly on little-endian machines.
- The smoke test uses `/usr/bin/chromium-browser` (Fedora's Chromium); set `CHROMIUM` to use another. Any failed request fails it, so every file `index.html` names must exist in `dist/` (the favicon is bundled; `og.png` is copied by the build script).
- The build must keep relative asset paths (`./index-….js`), so it works from any sub-path (the live site is served under `/tuxbattle/`).
- The deploy workflow (`.github/workflows/pages.yml`) pins Bun's version; bump it there when upgrading Bun locally.

## The user

- Runs Fedora with a VTE terminal inside the `herdr` multiplexer; Chromium and Firefox are installed.
- Likes Linux-infrastructure and security humour that is technically correct, and Gen 3 handheld-style UI (GBA era).
- Wants short, plain answers.

## End of a session

Update the SPEC's Status table. Under **Next up**, record anything half-done in enough detail to resume cold: what is done, what remains, and which files are involved. Then commit and push.
