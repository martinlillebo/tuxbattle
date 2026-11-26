# A browser game in TypeScript that draws into a 240×160 software framebuffer

The first Tuxbattle was a Python/Textual terminal game drawn with block-octant characters: only two colours per 2×4-pixel cell, the terminal's own font, and friends needed a truecolor terminal with octant support to play it. To share it as a link and get real pixels, it was rebuilt for the browser. Our own code draws every frame into a 240×160 RGBA buffer (the GBA's resolution), which is put on a canvas scaled up by the largest whole number that fits. Text, boxes and art share that one pixel grid, as in Gen 3. There is no game engine: the terminal version was already a software renderer, and a framebuffer keeps rules, drawing and tests plain TypeScript that runs headless.

## Considered Options

- **Godot 4.** Has an editor and exports desktop builds, but its scene and sprite-node model would mean a different architecture, it is harder to test and drive headless, and the web build is about 10 MB.
- **Phaser or PixiJS.** Built around sprite objects, not a framebuffer.
- **Rust or Go compiled to WASM.** Better for native binaries; the web is the target here.
- **Staying in Python** (pygame-ce with a PyInstaller build per OS, or pygbag for the web). One build per OS with no cross-compiling, and a fragile web story.

## Consequences

- The layout is fixed at 240×160. There are no sub-pixels: anything smaller than a pixel snaps to the grid.
- Window scaling, letterboxing and input coordinates are ours to handle.
