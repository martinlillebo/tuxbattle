# Tuxbattle

A Pokémon-style battle in the browser. The player sends out Tux to deal with trouble in production: a Bug, a Heisenbug, a Fork Bomb, an Expired Cert, or DNS (it's always DNS).

Work in progress: a rebuild of a terminal game. See [`docs/SPEC.md`](docs/SPEC.md) for what it will be and how far it has got.

## Development

Needs [Bun](https://bun.sh) (`curl -fsSL https://bun.sh/install | bash`).

```sh
bun install
bun run dev            # dev server
bun run check          # lint, format, types, tests, build (also runs on every commit)
bun run build          # static site in dist/, works from any sub-path and in an iframe
bun run smoke out.png  # open the build in Chromium, fail on page errors, save screenshots
bun tools/preview.ts out.png --keys "1 4 wait"   # render a frame headless, without a browser
bun tools/balance.ts   # win rates per Opponent and strategy
bun tools/sprites.ts   # regenerate the sprite sheets from art/
```

See [`AGENTS.md`](AGENTS.md) for how to work on the project.
