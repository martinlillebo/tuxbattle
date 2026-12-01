# Sprites are pixelled by hand as character grids in TypeScript

The art trial (session 3) compared Tux pixelled by hand with Tux drawn by an improved script; an AI-generated candidate was dropped. The user chose hand-pixelling. Each sheet's source is a TypeScript file in `art/`: frames as strings, one character per pixel, with a palette legend. A script turns them into the palette-indexed PNGs the game loads (ADR 0004). Text grids can be read, diffed and edited by an agent or in any text editor, and every pixel is placed on purpose.

## Considered Options

- **A drawing script per Combatant** (shapes, rims, outlines, cleanup). Rejected by the user: cheaper per frame, but pixels can only be fixed by changing code, and the results look mechanical.
- **PNGs edited in a pixel editor as the source.** Not chosen: no one here uses a pixel editor, and binary files can't be reviewed in a diff.

## Consequences

- Every pose and Mood is drawn, not computed. Variants (blink, flap, worried) are small hand-drawn patches over a base grid, so the body never moves between frames.
- The PNGs in `src/sprites/` are generated; edit the grids, never the PNGs.
- A scratch script may lay down a first draft of the base shapes (session 4, the Bug; accepted by the user), as long as the committed source is the text grid and the face, details and Mood patches are finished by hand. The script is not kept.
