# Combatant and Item sprites are image files; everything else is drawn by code

The terminal version drew every sprite with code (ellipses and outlines) so it could fit any terminal size. At a fixed 240×160 that reason is gone, and hand-placed pixels look better than shapes built from ellipses. So Tux, the Opponents and the Bug Tracker are palette-indexed PNG sprite sheets with one frame per pose and Mood, editable in any pixel editor. Arenas, Weather, effects, Status marks and UI chrome stay code-drawn, because they animate continuously or depend on numbers (HP, Stages, time).

## Consequences

- A Combatant's poses and Moods are a finite set of frames, not parameters.
- All frames in a sheet share one size and anchor, so the body never jumps between frames.
