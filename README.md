# Tuxbattle

A retro handheld-style battle in the browser. The player sends out Tux to deal with trouble in production: a Bug, a Heisenbug, a Fork Bomb, an Expired Cert, or DNS (it's always DNS).

**Play it:** https://martinlillebo.github.io/tuxbattle/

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

Every push to `main` runs the check on GitHub Actions and deploys `dist/` to GitHub Pages.

## Licence

GPL-3.0-or-later, see [`LICENSE`](LICENSE). Third-party parts keep their own terms:

- [monogram](https://datagoblin.itch.io/monogram) by datagoblin, CC0.
- The Debian swirl on the SysAdmin's sweater, under the [Debian Open Use Logo licence](https://www.debian.org/logos/); it doesn't mean the Debian project endorses this game.
- Tux was originally drawn by Larry Ewing with The GIMP; the sprite here is pixelled anew.
