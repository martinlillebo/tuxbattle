# Tuxbattle: spec and status

A Pokémon-style battle in the browser. LOPS (the player) sends out a Responder (for now Tux, the Linux penguin) against trouble in production: a Bug, a Heisenbug, a Fork Bomb, an Expired Cert or DNS. A hobby project, shared with friends as a link (later on a homepage).

Tuxbattle is a rebuild of a terminal game, **the reference**: `~/repos/pokemon`, frozen at commit `95582d5`. The rebuild carries over the *idea* of the game, not its code. Domain terms are defined in [`GLOSSARY.md`](../GLOSSARY.md); decisions that would surprise a newcomer are in [`docs/adr/`](adr/).

## Scope

- **In scope:** one Battle scene, from the Title screen through the Chooser and the intro to an Outcome and its Finale, then a new Battle. A Responder against an Opponent LOPS chooses (or a random one), turn-based. Pixel-art battlefield, Gen 3-style menus, chiptune music and sound effects. Keyboard, mouse and touch. Settings remembered between visits. A static web build.
- **Out of scope for now:** overworld, several Battles or progression, switching Combatants (the Party holds only the chosen Responder), saving games, desktop builds, choosing a host.

## The rebuild and the reference

- **Kept exactly:** the rules and formulas, the content (names, text, stats, Levels, intro lines, messages; except git bisect's flavour line, changed by the user in session 9), the balance targets, each Opponent's signature, the music note data and the chip sound (pulse, wave and noise voices), and the *concept* of every Arena, Weather, Move animation, Finale, Status mark, Mood and effect.
- **Free to redesign:** art, layout, animation timing and implementation, code structure. Nothing is translated line by line; the reference is where to look up numbers and see how something looked.
- **Dropped:** octant and half-block rendering and `--low-res`, the two-colours-per-cell rule, external audio players, the Tracks Five Nines and Major Incident (with the random Track and the toast naming it), the footer, `q`, and the planned `miniaudio` and single-file work.

Where to look things up in the reference (`src/tuxbattle/` unless noted):

| Topic | Reference |
|---|---|
| Rules, Events, AI, hard-coded battle text | `battle.py`, `model.py`, `text.py` |
| Content: Combatants, Moves, Items, messages, sound names | `content.toml` |
| Synthesiser voices and mixing | `synth.py` |
| Sound effect recipes (30) | `sfx.py` |
| Music: Battle in Production only | `music.py` |
| Opponent looks and idle animations; Tux, Bug Tracker | `opponents.py`, `art.py`, `actors.py` |
| Arenas and Weather | `arenas.py` |
| Event and Finale animations, effects, Status marks, Move props | `animation.py`, `effects.py`, `marks.py`, `props.py` |
| Status boxes, HP bars, buttons, icons; menus | `chrome.py`, `field.py`, `menu.py` |
| Balance strategies | `tools/balance.py` |
| Behaviour as tests | `tests/test_battle.py` (rules), `tests/test_app.py` (flows) |

To see the reference, run it in a terminal (`uv run tuxbattle`) or screenshot it: `uv run tools/preview.py OUT.png --size 120x40 [--keys "1 1 wait"] [--opponent dns]`. A 120×40 terminal is exactly 240×160 octant pixels, the same size as this game's screen.

## Gameplay

### Flow

1. **Title screen**, once per visit: Tux, the TUXBATTLE logo and a blinking PRESS START. Any key, click or tap starts audio (browsers allow sound only after one) and opens the Chooser.
2. **Chooser**, before every Battle, in two steps over the current Arena:
   - "WHO'S ON CALL?": the Responder. Only TUX for now, but the step shows anyway (the user's call): roles such as SysAdmin and Tech Lead will join the list.
   - "WHAT BROKE?": the Opponent: RANDOM, then the five Opponents, the boss last. The chosen Responder stands on its platform; the highlighted Opponent idles on its own (RANDOM: a black silhouette cycling through them).
   - A lavender list box on the right; the teal info box shows the highlighted entry's Level and HP, and its blurb. Back from the second step returns to the first. The picks are remembered for the visit (first time, the cursor rests on RANDOM).
   - A pill button right of the step's header confirms the highlighted entry: NEXT on the first step, FIGHT! on the second. It works for every pointer.
   - Picking on touch takes two taps (session 12, after the user's phone playtest), so LOPS can read an entry first: a tap highlights an entry, and a tap on the highlighted entry or on the button chooses it. A mouse click on an entry chooses at once (hovering already highlights), as do Enter and `1`–`4`.
   - `?responder=ID` and `?opponent=ID` fix a pick and skip its step.
3. **Intro**, Gen 3 style: black blinds open on the Arena, and both platforms slide in from opposite sides, the Opponent riding its own as a black silhouette. The Opponent fills in with colour with its own line (the Bug's: "A wild BUG appeared in production!") and its status box slides in. Then the Responder pops out in a white flash ("LOPS sent out TUX!") and its box slides in.
4. Each Turn, the opening menu asks "What will TUX do?" (the Responder's name) with four Actions:
   - **FIGHT**: choose one of the Responder's Moves (Tux has four).
   - **BAG**: choose an Item. An Item that would have no effect is refused, and no Turn passes.
   - **PARTY**: shows the Party (the Responder). Choosing it says "TUX is already in battle!"
   - **RUN**: ends the Battle as Fled, with a random joke about losing the infrastructure.
5. The Opponent answers with a Move. The Turn plays out as a series of messages and animations.
6. The Battle ends with an Outcome: Won, Caught, Lost or Fled. A banner shows it, its Finale plays, and Enter, a tap, `r` or the Menu goes back to the Chooser for a new Battle.

Battle text types out letter by letter. Once a message has finished typing, a red ▼ blinks after it and the Battle waits until LOPS presses Enter (or Space, `z`), clicks or taps. Pressing during typing shows the rest of the line at once.

### Rules

- Turn order: Items go first. Otherwise the faster Combatant acts first (Tux is faster than every Opponent but the Fork Bomb).
- Damage = `power × effective_attack / effective_defense × 0.5 × random(0.85–1.0)`, ×1.5 on a critical hit.
- Stages: Attack, Defense and Evasion each have one, from -6 to +6, at ±25% each. Negative stages divide the stat. Moves can raise Attack, Defense or Evasion (the user's own) and lower Attack or Defense (the target's).
- Accuracy: a Move aimed at a target hits with `accuracy / evasion factor`, so a raised Evasion makes every Move miss more often, git bisect included.
- Confused: 2–4 Turns; each Turn there's a 1/3 chance of hitting itself (power 30).
- Catch chance: `0.08 + 0.85 × (1 − hp/max_hp)`, rolled as three wobbles.
- Opponent AI: random choice among its Moves. It skips confusing Tux while he's confused, and any Move that would push a stage beyond ±2 (raising its own Attack at +2, lowering Tux's Defense at -2, and so on).
- Each Battle is against the Opponent LOPS chose; RANDOM picks one, all equally likely, with the Battle's random number generator. The URL parameter `?opponent=ID` (a content id: `bug`, `heisenbug`, `fork_bomb`, `expired_cert`, `dns`) picks one for every Battle, and `?responder=ID` (`tux`) the Responder.
- All randomness goes through one seedable random number generator that tests can replace (the reference's tests use `FixedRandom` and `AlwaysLow`).

Details not listed here (PP, ticket numbers, message choice, the exact Event sequence) follow the reference's `battle.py`.

### Opponents

| Opponent | Level | Signature | Moves |
|---|---|---|---|
| Bug | SEV1 | The all-rounder: confuses Tux and lowers his Defense | 0-day exploit (likely critical), Phishing, Prompt injection (confuse), Configuration drift (Defense down) |
| Heisenbug | SEV2 | Raises its Evasion, so even git bisect misses | Cannot reproduce (Evasion up), Race condition, Flaky test (confuse), Observer effect |
| Fork Bomb | SEV1 | Faster than Tux, and forks to raise its Attack: rushing it works about as well as hardening | Fork (Attack up), Load average, Resource exhaustion, Swap storm (Defense down) |
| Expired Cert | SEV2 | A wall: lowers Tux's Attack and raises its Defense; git bisect barely scratches it, so it takes Friday hotfix or a Playbook | Untrusted (Attack down), Self-signed (Defense up), Handshake failure, Midnight UTC |
| DNS | SEV0 | The boss, drawn bigger: big, inaccurate hits and confusion | Cache poisoning (confuse), NXDOMAIN, Propagation delay, It's always DNS |

### Responders

LOPS picks one in the Chooser. Each Responder has its own Moves and its own Bag (settled in session 11, built in session 13: `bag` in `RESPONDER_DATA`, copied fresh into each Battle).

**Tux** (`v6.12`): Moves Patch (heals, PP), CIS Hardening (Defense up, PP), Friday hotfix (the gamble) and git bisect (never misses unless the target's Evasion is raised). Bag: VM Snapshot, Playbook, Bug Tracker.

**SysAdmin** (planned; sketched in session 11. The user called it a good start but wants to revisit the Moves; the rest is unreviewed). The one who actually runs prod: no healing Move, so it leans on its Bag; slower than Tux, a little sturdier.

- Level `root`. Blurb: "Runs prod by hand. Automates the rest. Owns a lot of hoodies."
- Starting stats, to tune with the balance tool: HP 125, Attack 52, Defense 52, Speed 45 (slower than every Opponent but the Expired Cert, so it usually takes the first hit).
- Moves (the user asked for automation, low-level Linux, ad hoc, and one of ours):

| Move | Kind | Effect | Flavour line |
|---|---|---|---|
| Cron job | automation | Attack up (set up once, pays off every Turn) | `*/5 * * * * /root/fix-everything.sh` |
| kill -9 | low-level | damage, power 55, never misses (its git bisect) | SIGKILL cannot be caught or ignored |
| Ad-hoc fix | ad hoc | damage, power 85, accuracy 60, likelier critical (its gamble) | vi on prod, no ticket. It's config drift, but yours. |
| chattr +i | ours | Defense up, PP 5 | now nobody can change it. Including you. |

- Bag: **Coffee** ×2 (restores 30% HP; "the third pot of the night"), **etckeeper** ×2 (reconverges, as the Playbook: "git checkout /etc. Drift undone."), **Bug Tracker** ×3 (catch, shared with Tux, so it keeps its sprite and animation).
- Look: drawn from behind, over the shoulder (the Gen 3 player-side convention, which Tux doesn't follow), so the back of the hoodie shows. A charcoal hoodie with the hood up, a red Debian swirl on the back (a few pixels in Debian red; the Debian Open Use Logo's licence allows that), white earbud cables, and a coffee mug in the near hand. Idle: shoulders bob; every few seconds it lifts the mug for a sip. Worried: hunched shoulders and a sweat drop at the hood (no face to show). No `gloat-` frames, as for every Responder. About Tux's size.
- Open for the session that builds it: new sound names for its Moves and Items (or reuse: `fork`, `denied`, `explosion`, `shield`); Move animations (none at first); balance targets (start from Tux's table); whether the Title screen keeps showing only Tux.

### Content

All Combatants, Moves, Items and battle messages live in `src/content.ts`, a typed module the compiler checks, carried over from the reference's `content.toml`. Every Combatant is either a **Responder** (one LOPS can send out; for now only Tux) or an Opponent, each with a one-line blurb for the Chooser. Text names the Opponent as `{opponent}` and the Responder as `{responder}`; hard-coded battle text uses the Responder's name, never "Tux". The UI shows Combatant names in capitals. Rules live in code; each Combatant's looks live in its sprite sheet.

### Balance targets

Measured with `bun tools/balance.ts` (3,000 seeded Battles per Opponent and strategy). Re-run it after any change to content or rules. The strategies:

- **Spam:** the same attack every Turn (git bisect, or Friday hotfix).
- **Careful:** CIS Hardening ×2, Patch when below 40% HP, otherwise git bisect.
- **Careful + Items:** the same, plus a Playbook on any lowered stage or confusion, a VM Snapshot when low and out of Patch, and a Bug Tracker when the Opponent is below 25% HP.

Every Opponent must be a fight (spamming one attack wins about half the time at most) and beatable with good play (careful + Items wins at least 85%). These ranges are the acceptance test. They are Tux's; a new Responder gets its own strategies and targets in the same spirit before it ships. If a rate lands outside, tune the stats (and record why).

| Opponent | Spam git bisect | Spam Friday hotfix | Careful | Careful + Items |
|---|---|---|---|---|
| Bug | 35–45% | 35–45% | 80–88% | 88–95% |
| Heisenbug | 35–45% | 35–45% | 80–88% | 88–95% |
| Fork Bomb | 35–50% | 40–55% | 65–80% | 85–95% |
| Expired Cert | 5–25% | 30–45% | 55–70% | 88–95% |
| DNS | 30–45% | 40–52% | 80–90% | 88–95% |

The reference measured (bisect / hotfix / careful / + Items): Bug 39 / 45 / 84 / 92, Heisenbug 37 / 44 / 84 / 93, Fork Bomb 40 / 51 / 76 / 89, Expired Cert 14 / 40 / 61 / 92, DNS 35 / 49 / 87 / 94. A different random number generator moves these by up to about ±2 points, so Bug's Friday hotfix (45%) may land just outside its range.

Measured in the rebuild (seeds 0–2999, sfc32): Bug 39.1 / 46.5 / 82.6 / 91.9, Heisenbug 36.2 / 45.4 / 81.7 / 93.8, Fork Bomb 40.6 / 50.6 / 76.4 / 88.3, Expired Cert 15.0 / 40.3 / 61.3 / 92.7, DNS 34.4 / 50.4 / 86.5 / 93.9. Bug's and the Heisenbug's Friday hotfix land just above 45%: that's sampling noise around the true rates (30,000 Battles give 45.9% and 44.7%), not a rules difference, so the content stays as it is.

## Presentation

### Screen

- A 240×160 framebuffer (the GBA's resolution) drawn by our own code, shown on a canvas scaled up by the largest whole number of device pixels that fits, centred on black ([ADR 0002](adr/0002-browser-game-with-software-framebuffer.md)). Text, boxes and art share that one pixel grid.
- Works in a page of its own and inside an iframe, from any sub-path.
- Phones: landscape. In portrait the game shows a "rotate your phone" hint.
- 60 frames a second. Every animation is timed in seconds, not frames. Tests and tools can run the game in instant mode (no waiting) or step its clock by hand.

### Layout

Gen 3's battle layout: the battlefield on top (240×112) and a 48-pixel panel at the bottom. The Opponent's status box top left and the Opponent on its platform top right; Tux on his platform bottom left, facing the Opponent; Tux's status box bottom right, above the panel. The ♪, speaker and MENU icons sit in the top right; the Opponent must never cover them.

The bottom panel (confirmed by the user in session 3):

- **Battle text:** one full-width teal box, three lines of 36 characters. A Move's or Item's headline and flavour line type out together; longer text goes in pages of three lines, each waiting for LOPS.
- **Actions:** "What will / TUX do?" in a white box on the left, the four pill buttons in a 2×2 grid on the right.
- **Lists** (Moves, Bag, Party), as in the reference: the entries in a lavender box in the panel's right part, where the Action buttons were, one per row; the highlighted entry's info (yellow: "PP 5/5" over "Restores 35% HP", one part per line) in a teal box on the left. Lists show no flavour lines: the user dropped them in session 9, since the panel has no room for them (they still type out when the Move or Item is used).
- **Picking from a list on touch** works as in the Chooser: a tap highlights, a tap on the highlighted entry or on the list's pill button chooses. The button sits in the info box's bottom-right corner, clear of its text: USE for Moves and Items, SHIFT for the Party (Gen 3's label; it gives the "already in battle" line). The Action buttons and the Menu still act on one tap.

### Text

- All text uses **monogram** (CC0, by datagoblin; monospaced, 5 pixels wide) with a Gen 3-style drop shadow. Floating numbers and tiny labels (FRI 16:55, 03:14, the SLA %, the MENU icon, Help's line for phones) use our own 3×5 pixel font (capitals only).
- Combatant names are capitalised (TUX, BUG). Messages wrap to the dialog box.

### Sprites

Tux, the Opponents and the Bug Tracker are palette-indexed PNG sprite sheets: one frame per pose and Mood, all frames in a sheet the same size and anchored alike ([ADR 0004](adr/0004-combatant-sprites-are-image-files.md)). Frames are about 60×55, no taller (the Opponent's top comes within 2 pixels of the ♪ icon); the Heisenbug is 72 wide to fit its copy, and DNS, the boss, is 56×64, as tall as the screen allows above its platform (accepted as big enough in session 6). Arenas, Weather, effects, Status marks and UI chrome are drawn by code.

**Art direction** (chosen in session 3, [ADR 0005](adr/0005-sprites-are-pixelled-as-text-grids.md)): every sheet is pixelled by hand as character grids with a palette legend, in `art/<id>.ts` (exporting the camel-cased id, e.g. `forkBomb`); `bun tools/sprites.ts` writes them to `src/sprites/`. Gen 3 front-sprite style: a 1-pixel dark outline, shading lit from the top left, a cool rim light on the unlit right edge where a sprite is dark (so it stands out against dark Arenas), at most about 16 colours per sheet.

### Battlefield

- **Status boxes** (Gen 3 style): rounded corners and a pointed tail towards the box's Combatant. Each shows the name (words 4 pixels apart, tighter than monogram's space, so EXPIRED CERT clears its Level), the Level (`v6.12` for Tux, a severity such as `SEV1` for an Opponent), a bevelled HP bar that drains smoothly, the HP numbers, and stage and Confused tags (`ATK+1 DEF-2 CONF`, or `A+1 D-2 ?` where that doesn't fit). Tux's box has a decorative UPTIME bar (always 90% full).
- **Arenas** (cycled from the Menu or `b`: RANDOM, Server room, NOC, 3 AM, Route 404, The Cloud, then RANDOM again; a Toast names the new one, with its Weather if that's on). RANDOM, the default since session 12, picks one of the five for each Battle when the Chooser opens (or when the Battle starts, if the URL skips the Chooser), all equally likely; the Battle keeps the Arena the Chooser showed. Switching to RANDOM picks a new one at once, different from the one showing. Its Toast reads "Random Arena: NOC" (the longest, "Random Arena: The Cloud · outage storms", just fits), and the Menu shows "Now: random (NOC)". The pick uses a random number generator of its own, so it never changes a Battle's rolls.
  - Server room: racks with blinking LEDs.
  - NOC: a wall of monitors graphing prod; every hit spikes the graphs red and drops the SLA panel from 99.9% to 97.3% for a moment.
  - 3 AM: the on-call engineer's dark bedroom: a moonlit window, a laptop on the floor scrolling a terminal and lighting the floor, a bed; every 6 s the phone on the windowsill buzzes with a page showing 03:14. Tux stands on a rug, the Opponent on a duvet it dragged off the bed.
  - Route 404: a grass route with swaying tufts.
  - The Cloud: a sea of clouds, cloud platforms, a passing airliner.
- **Weather** (a Setting, from the Menu or `w`; a Toast names it, or says the Arena has none; it stays on across Arenas):
  - Route 404: packet-loss rain falling slightly left over everything but the status boxes and icons, under an overcast sky; one drop in four is lost mid-fall.
  - The Cloud: outage storms under a dark sky. Every 7–15 s a forked bolt strikes in open sky, with a 0.2 s flash of the whole backdrop and thunder; then "the cloud is down" for about 1.4 s (backdrop dark, the airliner's beacon off). Never more than one flash per strike.
- **Opponents' looks**, all facing Tux, each with a worried and a gloating face:
  - Bug: a shiny green beetle with a fang.
  - Heisenbug: a violet beetle with a wave function across its shell and a dithered copy of itself beside it.
  - Fork Bomb: a round black bomb with a lit fuse, angry eyes and a toothy grin, with two smaller forks crowding in behind it.
  - Expired Cert: a yellowed certificate with a dog-eared corner, a red notAfter line, a wax seal with ribbons and a bored stare.
  - DNS: a dark wireframe globe with glaring eyes and a jagged grin, wearing the gold crown of the root zone, drawn bigger than the others.
- **Idle animation:** Tux bobs, blinks now and then, and gives a quick double flap of his near flipper every few seconds. Every Opponent bobs and blinks and moves in its own way: the Bug wiggles its legs, the Heisenbug's copy drifts out and back, the Fork Bomb's spark flickers (and it bobs faster), the Expired Cert's ribbons flutter (and it drifts slowly), DNS spins.
- **Moods:** a Combatant whose HP bar is red (20% or less) looks worried: frown, raised brows and a sweat drop (Tux stops flapping). While Tux's bar is red, the Opponent gloats with a wide-open grin.
- **Low-HP alarm:** while Tux's bar is red, the Arena pulses red twice a second, the way Gen 3 beeps at low HP; in the Server room every rack LED flashes red with it. It stops when the Outcome banner goes up.
- **Status marks** last as long as the status does:
  - Confused: two `?` circle the top of the head, the far one dimmer and behind it.
  - Attack raised: two stacked orange chevrons rise beside its back every 2.5 s, half a period after the glint.
  - Attack lowered: its colours fade towards grey, further down to -3.
  - Defense raised: a blue-white glint twinkles on the shoulder every 2.5 s.
  - Defense lowered: the lower half's edges sag below the sprite in grey-purple, deeper down to -3.
  - Evasion raised: every 1.6 s it shimmers for 0.3 s, drawn as a checkerboard with the Arena showing through.

### Animation and effects

- **Event animations:** every Event has one: lunge, hit flash and shake, dodge, coloured pulses, drift, wobble, throw and catch, faint (sinking), flee. Stages: Attack up pulses orange with rising sparks, Attack down greys and sags, Defense up pulses blue with a shield ring, Defense down drifts, Evasion up blinks in and out beside itself.
- **Bug Tracker** (as in the reference): thrown from Tux's head in a high arc to the Opponent's middle, in front of everything on the field; the Opponent whitens and vanishes into it; the ticket drops to the platform and bounces twice. Each wobble rocks it left, then right, then pauses. On a catch it bursts into stars; if the Opponent breaks free, it pops out in white.
- **Hit-stop:** every hit lands with the target flashing white and the whole scene freezing for 100 ms (150 ms on big hits, 200 ms on critical hits, which also flash the screen white first) before the sparks fly.
- **Effects:** HP changes float beside the target ("-27", "+42", critical hits "-41!" in yellow); misses float "MISS". Hits throw sparks; big hits (critical, or power ≥ 80) shake the screen. Healing, hardening and reconverging sparkle, and raising Defense adds a shield ring. A catch bursts into stars; fainting or fleeing raises dust. 0-day exploit glitches the Bug's sprite before it lunges. Effects draw their randomness from a generator of their own, so they never change a Battle's rolls.
- **Move animations**, landing on the hit-stop:
  - git bisect: a small `git log` row of eight commits appears on a dark strip beside Tux's head, clear of his status box. Three yellow probes halve it (good commits turn green, bad ones dark red) until the first bad commit glows red, in time with the sound's chime. It waits for the hit, then flies into the Opponent trailing two ghosts as the hit-stop starts (past it on a miss). Props never outlive the Turn.
  - Friday hotfix: a tear-off desk calendar page drops in beside Tux: a red FRI header over 16:55, its colon ticking. On the hit (or miss) the page drops away and `git push --force` goes off: a ring and sparks at Tux, the explosion sound, and a flaming arrow that flies into the Opponent, or over its head on a miss.
  - Patch: a diff hunk on a dark pane beside Tux (a blue `@@` row, two red `-` rows, two green `+` rows, the code drawn as bars) appears row by row while he hops; the red rows are struck out, then the pane slides into him and folds away before the heal sparkles.
  - CIS Hardening: a pale `CIS L2` checklist card beside Tux (`1.1.1`, `5.2.4`, `6.1.10`) ticks its boxes green one by one while he hops, then drops away before the shield ring.
- **Finales** (after the Outcome banner):
  - Won: confetti drifts down over the field.
  - Caught: a red FILED rubber stamp slams onto a cream ticket (`BUG-1337`) in the Opponent's empty spot above the Bug Tracker, in three shrinking frames with a small shake. The resting ticket keeps clear of the banner, the status boxes and the icons.
  - Lost: the field fades to black and a Linux text console prints a kernel panic: Tux runs as PID 1 and dies of a segfault (`Attempted to kill init! exitcode=0x0000000b`). Lines wrap hard at about 40 columns and scroll like a real console. A keyboard LED strip blinks Caps Lock and Scroll Lock together, as Linux does on panic. The prompt reads "Press R to reboot".
  - Fled: the Arena is tinted dark red, and in the Server room every rack LED flashes red in unison.

### Menus

- The opening menu follows Gen 3's "What will TUX do?": a white prompt box and four pill buttons. The Move, Bag and Party lists use the Gen 3 style (teal info box with a gold frame, lavender list box with a ▶ cursor), both in the bottom panel so they never cover Tux.
- The ▶ cursor rests for 0.55 s, then nudges one pixel column towards its entry and back.
- A chosen Action button shows pushed in (flipped bevel, darker face) for 0.12 s before the game acts on it.
- Text types at about 90 characters a second; ▼ blinks 0.5 s on, 0.3 s off.
- **Menu** (called the START menu until session 12; the user renamed it), opened with `Esc` at the Actions or after the Outcome (where there is nothing to go back to), or with the MENU icon at any time (the icon lights up while it's open). Styled after Gen 3's overworld START menu: a lavender list box on the right of the field with the entries ARENA, WEATHER, MUSIC, SOUND, NEW BATTLE, HELP and EXIT. The bottom panel shows the highlighted entry's current value (yellow, "Now: NOC") and a flavour line naming its key (light blue). The cursor stays where it was between openings within a Battle. ARENA, WEATHER, MUSIC and SOUND change the Setting and keep the Menu open; NEW BATTLE starts one; EXIT, `Esc`/`Backspace`/`x`, right-click, a tap outside the box or the MENU icon close it. The shortcut keys keep working while it's open. Toasts are held back while it's open, since the panel already shows the value.
- **Pausing:** while the Menu or Help is open, the Battle pauses: battle text stops typing and the Turn stops playing out. The field keeps moving (idle animations, Weather), so Arena and Weather changes show at once.
- **Help** (HELP in the Menu, or `?` at any time in a Battle): a box over the whole screen listing the keys from Controls, then two lines for pointers: "Left/right click: Choose/Go back" and, in the 3×5 font because monogram is too wide for it, "MOBILE USERS: JUST HIT STUFF WITH YOUR THUMB" (both the user's wording, session 12). Any other key, a click or a tap closes it (the shortcut keys act as usual), back to the Menu if it was opened from there.
- **Icons**, top right: ♪ (music level, with a level bar), speaker (effects on or off), MENU.

### Sound

Synthesised in the browser and played through Web Audio; no audio files ([ADR 0003](adr/0003-sound-synthesised-in-the-browser.md)). Each effect renders the first time it plays (milliseconds). The Track renders when the music is first switched on: the intro at once, the loop (about 0.3 s of work) in slices of at most about 8 ms with a timer between them, starting just after the intro starts, so the game never freezes. The synthesiser, effects and Track live in `src/audio/` and are pure, so tests render them without a browser; `src/audio/webaudio.ts` plays them.

- **Music:** one Track, Battle in Production (A minor, 152 BPM): a 6.3 s intro played once as the Battle opens, then a 1:54 loop of sections (A, the original 16-bar theme; B; A with an echoing second voice; an 8-bar breakdown; B again), each backed differently, with crashes and drum fills between sections. Off by default. The ♪ icon or `m` cycles off → quiet (25%) → medium (50%) → loud (100%) → off; changing level keeps the music's place.
- **Effects:** one per Move and Item (named in the content; some Opponents' Moves share one), plus hit, critical and miss sounds, a fanfare on a catch, "doom, dooom, doooooom" when somebody faints or LOPS runs, and thunder with lightning. On by default; toggled with the speaker icon or `s`.
- Most sounds start with their Event. A few are cued at the exact frame: hit and critical sounds on impact (the hit-stop), Friday hotfix's explosion when the push goes off (also on a miss), the miss sound after a git bisect commit or a push has flown past, and thunder when a bolt strikes.
- Nothing plays before the Title screen is dismissed. Leaving it creates the audio; a touch counts as a user gesture only when it ends, so audio a tap couldn't start resumes when the finger lifts (`pointerup`, `touchend`).

## Controls

| Key | Touch / mouse | Action |
|---|---|---|
| `↑↓←→` / `hjkl` | hover (mouse) | Move the selection |
| `Enter` / `Space` / `z` | click an entry; tap the highlighted entry (a tap on another one highlights it) or the list's button; tap or click the dialog box | Choose; continue past battle text |
| `Esc` / `Backspace` / `x` | right-click; tap outside the open list | Back to the Actions; at the Actions, `Esc` opens the Menu |
| `1`–`4` | | Choose an entry directly |
| `Esc` (at the Actions or after the Outcome) | MENU icon | Menu (`Esc` or the icon again closes it) |
| `m` / `s` | ♪ / speaker icon | Music level / sound effects on and off |
| `b` / `w` | Menu | Next Arena / Weather on and off |
| `r` | Menu | New Battle |
| `?` | Menu → HELP | List the keys (Help) |

In the Chooser, the arrows, Enter, `1`–`4`, back, hover and taps work as in the lists; `m`, `s`, `b` and `w` work as everywhere; there is no Menu or Help.

The browser's context menu is suppressed on the game. URL parameters: `?opponent=ID`, `?responder=ID`.

## Settings

Sound effects, music level, Arena (RANDOM or one of the five) and Weather are saved in the browser (`localStorage`, on every change) and restored on the next visit. Anything missing or unreadable falls back to the defaults (effects on, music off, a RANDOM Arena, no Weather); if the browser blocks storage, Settings last for the visit only. A visit before session 12 saved the Server room as its Arena (every change saves every Setting), so cycling on with `b` past The Cloud brings RANDOM back.

## Architecture

```
content.ts ─▶ battle.ts ──Events──▶ scenes (title, chooser, battle) ─┬─▶ field      Arena, platforms, sprites, boxes, compositing
 (data)        (rules)                  ▲                   │     ├─ animation   what each Event and Finale looks like
model.ts: domain types · rng.ts         │                   │     ├─ effects     particles, floating text, shake
                                     input.ts               │     ├─ marks       Status marks
                                  (keys, pointer)           │     ├─ props       Move animations (git log, calendar, arrow)
                                                            │     └─ arenas      backdrops, Weather
                                                            ├─▶ menu       dialog box, Action buttons, lists, Menu
                                                            └─▶ audio      synth ─▶ sfx, music ─▶ Web Audio output
framebuffer.ts · draw.ts (shapes, blits, fonts) · sprites.ts (sheets) ─▶ main.ts (game loop, canvas, scaling)
```

- `battle.ts`: the rules. Synchronous and free of UI. Resolves a whole Turn and returns Events with snapshots ([ADR 0001](adr/0001-battle-emits-event-snapshots.md)). Events name the side (`RESPONDER` or `OPPONENT`), never a Combatant's name.
- The game loop runs on `requestAnimationFrame` and passes elapsed seconds to the current scene. Scenes can also be stepped by a test or tool with a fake clock, without a browser.
- Audio sits behind a small output interface; tests and tools use a silent one.
- Input maps keys, mouse and touch to game actions in 240×160 coordinates.

## Quality

- `bun run check` is the single check: Biome (lint and format), `tsc` (strict), `bun test`, and the build. A git pre-commit hook (`.githooks/`, via `core.hooksPath`) runs it on every commit, standing in for CI because there's no remote.
- `bun run smoke [OUT.png]`: serves `dist/` under a sub-path, opens it in the installed Chromium, fails on any page error, and saves screenshots of the Title screen and (as `OUT-battle.png`) of the Battle after Enter. Run `bun run build` first.
- `bun tools/balance.ts [battles] [opponent-id …]`: win rates per Opponent and strategy, for the balance targets.
- `bun tools/sprites.ts`: regenerates every sprite sheet in `src/sprites/` and `sheets.json` from the grids in `art/`.
- `bun tools/frames.ts NAME OUT.png [--zoom N] [--only a,b]`: renders a sheet's frames from `art/` side by side on a dark and a light background, for judging art.
- `bun tools/preview.ts OUT.png [--keys "1 4 wait @0.5"] [--opponent ID] [--seed N] [--zoom N] [--title] [--chooser] [--sheet NAME=PATH]`: renders the framebuffer to a PNG headless, without a browser. `--chooser` starts at the Chooser (keys then pick in it); otherwise the Battle is Tux against `--opponent` and its intro plays first; `wait` plays on until LOPS has to choose, `@0.5` plays on for half a second. `--sheet tux=art/tux-hand` swaps in a candidate sheet (`PATH.png` plus its layout in `PATH.json`), for comparing art.
- Tests to carry over as behaviour: the reference's `test_battle.py` (rules), `test_content.py`, the pure parts of `test_sound.py` and `test_graphics.py`, and the flows in `test_app.py`.

## Status

Updated with every change. Last updated 2026-12-04, at the end of session 13.

| Area | Status |
|---|---|
| Decisions for the rebuild (Next up), glossary, ADRs 0001–0004, spec | Done |
| Toolchain: Bun, `tsc`, Biome, `bun test`, build, pre-commit hook, browser smoke test; a 240×160 framebuffer on a scaled canvas | Done |
| **Slice:** rules and content for all Combatants, seeded random numbers, balance tool | Done |
| **Slice:** drawing primitives, monogram and the 3×5 font, PNG decode/encode | Done |
| **Slice:** headless preview tool | Done |
| **Slice:** game loop, Title screen, intro, menus, typed text with ▼, Turn replay, Outcome banner, `r` | Done |
| **Slice:** keyboard, mouse and touch input; ♪ and speaker icons | Done |
| **Slice:** sprite sheets for Tux and the Bug; the Server room | Done |
| **Slice:** status boxes and HP bars; lunge, hit flash, faint, hit-stop | Done, plus simple stand-ins for the other Events (pulses, dodge, wobble, throw) |
| **Slice:** synthesiser, effects for Tux's and the Bug's Moves, hit, miss and doom; Battle in Production; levels | Done |
| Art direction: try the three approaches on Tux, then redo all sheets | Done: hand-pixelling (ADR 0005); every sheet redrawn |
| Parity: the other four Opponents (looks, idle animations, sounds) | Done (session 5) |
| Parity: NOC, 3 AM, Route 404, The Cloud; Weather | Done (session 7), with Toasts for `b` and `w` |
| Parity: Moods, low-HP alarm, Status marks, every Event animation and effect | Done (session 8): `src/marks.ts`, `src/effects.ts`, `animate()` in `src/scenes/battle.ts`; the Bug Tracker throw and rock follow the reference since session 10 |
| Parity: git bisect and Friday hotfix animations | Done (session 8): `src/props.ts`, held as a pending strike in `src/scenes/battle.ts` |
| Parity: Finales (confetti, FILED stamp, kernel panic, red alarm) | Done (session 8): `src/finales.ts`, `playFinale()` in `src/scenes/battle.ts` |
| Parity: Menu, Help, saved Settings, `?opponent=` | Done (session 8): `src/game-menu.ts`, `src/settings.ts` |
| Parity: all 30 sound effects | Done (ported with the slice; thunder cued by The Cloud's strikes in session 7) |
| Chooser: the Responder (only Tux for now) and the Opponent (or RANDOM) before every Battle; the Responder as a concept in content, rules and UI | Done (session 11): `src/scenes/chooser.ts`; adding a Responder is content, art and balance work (see Next up) |
| SysAdmin, the second Responder: Moves, its own Bag, a back-view sprite in a hoodie with a Debian swirl | Planned (sketched in session 11, under *Responders*); per-Responder Bags are in place (session 13) |
| Move animations for Patch (a diff hunk) and CIS Hardening (a checklist card) | Done (session 13): `src/props.ts`, `patch()` and `hardening()` in `src/scenes/battle.ts`; not yet seen by the user |
| Audio on touch: resume on `pointerup` and `touchend` for browsers that don't count `pointerdown` as a gesture | Done (session 13), untested on Chrome for Android and Safari on iOS |
| Phone playtest (session 12) and its fixes: two-tap picking on touch with NEXT/FIGHT!/USE/SHIFT buttons, the Menu (was the START menu), a RANDOM Arena by default, a Help line for phones | Done (session 12); the user accepted all of it on the phone (Firefox on Android). Chrome and Safari stay untested: the user is fine with that |
| Hosting | Next: likely GitHub Pages, where the user's blog is (session 13); needs a remote, which AGENTS.md forbids today |

### Next up

**The slice is done** (session 2) and the user has settled its open calls (session 3). Run `bun run dev` and open the printed URL, or `bun run build` and serve `dist/`.

**Parity is done** (session 8): every Status row but Hosting. Every sheet is hand-pixelled (ADR 0005); the art trial's candidates are in git if ever needed (`93c8c07`).

**Session 13** did the work that needed no input from the user, who had no time to help: the Patch and CIS Hardening animations, per-Responder Bags (no behaviour change; balance output identical) and the audio resume on touch. Nothing is half-done. Next session: show the user the two new animations (`bun run dev`, use Patch and CIS Hardening) and adjust if asked; then **Hosting** (the user's blog is on GitHub Pages, so that's the likely host; it needs a remote and pushing, which AGENTS.md forbids today, so settle that rule with the user first), then the **SysAdmin**. Also ask the user about an old `git stash` entry (`stash@{0}`, made on `77eabb0` in session 11): left alone, not ours to drop.

**Session 12** ran the phone playtest and built its fixes (see the Status row); the user accepted them on the phone. The agreed order from here: **Hosting** (the user picks a host; the build is static), then the **SysAdmin** (see Session 11 below), then animations for Patch and CIS Hardening (done in session 13), then the rest of the Backlog.

**Session 11** added the Chooser and the Responder concept, and sketched the SysAdmin (nothing half-done in code). The user accepted the Chooser as built. Next: build the SysAdmin. Start by revisiting the Moves with the user (they asked to), then the rest of the sketch under *Responders* (Bag, stats, the back view) and its open points; then, in this order: content, art (`art/sysadmin.ts`, a subagent), idle, balance strategies and targets (per-Responder Bags were built in session 13). See *Adding a Responder* below.

**TODO** (from session 10, ordered in session 12):

- [x] **Playtest on phones** (session 12, Firefox on Android 16, the build served on the LAN): rotate hint, scaling, sound, taps and gestures all fine. The user's findings became session 12's changes: two-tap picking on touch, the Menu rename, a RANDOM Arena, a Help line for phones. Not yet tried: Chrome on Android and Safari on iOS (they may be stricter about starting audio; since session 13 audio also resumes on `pointerup` and `touchend`, which count as user gestures for touch where `pointerdown` doesn't, but that is untested on those browsers). To repeat: `bun run build`, then serve `dist/` on `0.0.0.0` (the `dev` script has no `--host`).
- [ ] **Hosting:** next (session 12's order). The build is static and works from any sub-path and in an iframe, so any static host will do. The user's blog is on GitHub Pages (session 13), so that's the likely pick; it takes a GitHub remote and pushing (or a Pages deploy from a workflow), so first agree with the user how AGENTS.md's "no remote, never push" rule changes. Postponed in session 13 because the user had no time to help.
- [ ] **SysAdmin**, then the **Backlog** (below): more Opponents, a smarter AI, a Tux back sprite, the on-call campaign. (The Patch and CIS Hardening animations were done in session 13.)

Where things live for the Arenas: one file per Arena in `src/arenas/`, the shared interface and helpers in `src/arenas/common.ts`, the cycle order in `src/arenas/index.ts`. An Arena draws its backdrop and moving details (`draw`), its platforms (`platform`, per side), optional Weather in front of the Combatants (`front`), and can cue a sound (`cue`, The Cloud's thunder), which the Battle scene plays. To preview one, cycle with `b` and toggle Weather with `w`, then wait out the Toast: `bun tools/preview.ts OUT.png --keys "b b b w @2.1"`.

Adding art later (more Opponents, Move props): write `art/<id>.ts` like `art/bug.ts` (one BASE grid, palette legend, non-overlapping patches per pose and Mood; frame names `rest`, `blink`, the idle pose, each also with `worried-` and `gloat-`), look at it with `bun tools/frames.ts <id> OUT.png --zoom 8` and `--zoom 2`, add it to `tools/sprites.ts` and `URLS` in `src/sprites.ts`, give it an idle in `IDLES` (`src/field.ts`), and run `bun tools/sprites.ts`. Subagents draw one art file each ([`WORKFLOW.md`](WORKFLOW.md)); the controller wires the sheet in.

Adding a Responder (SysAdmin, Tech Lead, …): an entry in `RESPONDER_DATA` (`src/content.ts`; name, Level up to 6 characters, blurb, stats, four Moves, its Bag as Item counts in menu order; new Moves in `MOVE_DATA` and new Items in `ITEM_DATA`, with sounds); art facing the Opponent's side (Tux from the front, the SysAdmin from behind; frames `rest`, `blink`, its idle pose, `worried-` variants; no `gloat-`), wired in as above with an idle in `IDLES`; balance strategies for it in `tools/balance.ts` (today's strategies name Tux's Moves and Items) and its own target table here. Rules, the Bag, the Chooser and the battle text already take any Responder. The SysAdmin's sketch is under *Responders*.

Settled in session 8: the user accepted the START menu and Help as built.

Settled in session 9 (small fixes from the user's playtest; nothing half-done):

- The Move, Bag and Party lists moved from over Tux into the bottom panel (as in the reference), without flavour lines. The user called it "much better".
- The git bisect row got smaller and moved beside Tux's head; its flavour line became "'fix thing', by you, 3 years ago" (the user's pick).

Settled in session 10:

- The user accepted session 8's work as built: Status marks, effects and Event animations, the git bisect and Friday hotfix animations, the Finales, and pausing.
- Both known rough edges are fixed: names in status boxes use a narrower space between words (the user's pick over a smaller Level font or wider boxes), and the Bug Tracker throw, drop, bounce and rock follow the reference.

Settled in session 7:

- The four new Arenas, their Weather and the Toasts are accepted as built, including the layout changes from the reference (the NOC's SLA panel and the 3 AM window in the gap between the Opponent's status box and the Opponent, partly hidden monitors and bed, bolts in that gap or right of the Opponent).
- Nothing is half-done. The next batch, proposed to the user: the START menu with Help and saved Settings.

Settled in session 6:

- The four new Opponents' art is accepted as drawn; DNS (56×64) is big enough.

Settled in session 4:

- The Bug stays as drawn: a script-drafted base, finished by hand, is fine under ADR 0005 (recorded there).
- Sprites with dark sides get a cool rim light on the unlit right edge.

Settled in session 3:

- The bottom-panel layout stays as built (the lists popped up over Tux then; session 9 moved them into the panel).
- After the Outcome, Enter or a tap starts a new Battle too, also once the START menu exists.
- `Esc` at the Actions opens the START menu (`Tab` is dropped: browsers use it to move focus, which also leaves an iframe). Until the START menu exists, the START icon starts a new Battle.
- Tapping outside an open list goes back; the Title screen shows once per visit.
- The music loop's one-off 0.3 s render during the intro stays.

**Known rough edges:** none recorded.

Settled with the user in session 1, so don't ask again:

- **Why:** share the game with friends as a link (later on the user's homepage) and get better graphics. Leaving the terminal fixes both; leaving Python was the user's choice.
- **Medium:** a browser game in TypeScript drawing into a 240×160 software framebuffer, no engine ([ADR 0002](adr/0002-browser-game-with-software-framebuffer.md)). Real pixels with any colour, a real pixel font, integer scaling. Fewer pixels than the zoomed-out terminal, on purpose.
- **Port the idea, not the code:** rebuild from this spec, not by translating the reference.
- **Sprites** are image files; everything else is drawn by code ([ADR 0004](adr/0004-combatant-sprites-are-image-files.md)). Slice sprites are placeholders; the art direction comes after the slice.
- **Sound:** our synthesiser, in the browser ([ADR 0003](adr/0003-sound-synthesised-in-the-browser.md)). Only Battle in Production as it is now; the user found the other two Tracks bad.
- **Font:** monogram (CC0, confirmed on its itch.io page) with a Gen 3 drop shadow, plus our own 3×5 font.
- **Timing:** 60 fps, animations in seconds, an instant mode for tests.
- **Content:** a typed `content.ts`, carried over unchanged, including the session 4–5 calls the user never explicitly signed off (Move names, Levels, per-Opponent targets, short status tags).
- **Title screen** (it also unlocks audio). Effects on and music off by default.
- **Phones:** playable by touch, landscape, with a rotate hint in portrait. No other phone-specific layout.
- **Branding:** the game is Tuxbattle; the menu label is PARTY, never POKéMON; "Pokémon-style" only as a description.
- **Terminal features:** `--low-res` dropped; `?opponent=ID` replaces `--opponent`; the footer becomes Help; `q` dropped; right-click goes back; toasts and the kernel panic stay; Settings are saved.
- **START menu** for Arena, Weather, Music, Sound, New Battle and Help; the ♪ and speaker icons stay; the keys stay as shortcuts.
- **Balance:** seeded random numbers, the target ranges as the acceptance test, tuning if needed, `tools/balance.ts`.
- **Hosting:** none yet. The build is static and works from any sub-path and in an iframe.
- **Toolchain:** Bun (installed in `~/.bun`), `tsc`, Biome, Playwright with the system Chromium.
- **Vertical slice first** (the Status table's slice rows), then the user plays it and picks the art direction, then parity.

Monogram is in `src/fonts/` (the bitmap JSON from <https://gitlab.com/datagoblin/monogram>, with its CC0 note).

### Backlog

- More Responders (the user's plan): roles such as SysAdmin and Tech Lead. Earlier ideas: Ferris (Rust), Go Gopher, Puffy (OpenBSD), Beastie (BSD), Moby Dock (Docker), Phippy (Kubernetes).
- A Tux back sprite (Gen 3 convention; the user's call, since Tux's face is his charm); Move animations for the Items.
- More Opponents: Race Condition, Zombie Process, Technical Debt. Move animations for the Opponents' signature Moves.
- A smarter Opponent AI; types and effectiveness; a meaningful Speed stat.
- An "on-call shift" campaign of several Battles.
- Desktop builds (Tauri), if a link isn't enough.


## History

- **Session 1 (2026-11-26):** grilled the rebuild (the decisions under Next up), finished and committed the reference's press-to-continue change and froze it at `95582d5`, scaffolded the toolchain and a scaled 240×160 canvas, and wrote this spec, the glossary, ADRs 0001–0004, `AGENTS.md` and `README.md`.
- **Session 2 (2026-11-26):** built the vertical slice: rules, content and the balance tool; drawing, fonts and PNG handling; placeholder sprite sheets; the Title screen, intro, menus, typed text, Turn replay with hit-stop, faint and Outcome banner; keyboard, mouse and touch; the headless preview tool and flow tests; the synthesiser with all 30 effects and Battle in Production.
- **Session 3 (2026-11-30):** the user settled the slice's open calls (`Esc` at the Actions replaces `Tab`); `--sheet` for the preview tool and `tools/sheet.ts`; the art trial (hand-pixelled vs. script; AI dropped) chose hand-pixelling (ADR 0005); started moving the hand-pixelled Tux into the game.
- **Session 4 (2026-12-01):** the hand-pixelled Tux went into the game with a rounder beak, a rim light, a bolder worried face and a thicker raised flipper; the Bug and the Bug Tracker were redrawn by hand (by subagents, reviewed and wired in here); `tools/sprites.ts` lost its placeholder drawing code; `tools/frames.ts` added. The user accepted a script-drafted base for the Bug (ADR 0005 note).
- **Session 5 (2026-12-01):** hand-pixelled the Heisenbug, Fork Bomb, Expired Cert and DNS (by subagents, reviewed here) and gave each its own idle animation (`IDLES` in `src/field.ts`); `tools/frames.ts` takes snake-case ids. Interrupted before committing or updating this spec.
- **Session 6 (2026-12-01):** committed session 5's work, one commit per Opponent, after the user accepted the art; brought this spec up to date.
- **Session 7 (2026-12-01):** the Arenas and Weather: split `src/arenas/` into one file per Arena; the NOC, 3 AM, Route 404 and The Cloud (by subagents, reviewed here); `b` and `w` with Toasts; hits spike the Arena; thunder cued by lightning strikes. In our layout the NOC's SLA panel and the 3 AM window sit in the gap between the Opponent's status box and the Opponent, and bolts strike in that gap or right of the Opponent.
- **Session 8 (2026-12-02):** saved Settings in `localStorage`; the START menu (Gen 3 style, pausing the Turn) and Help; Status marks; effects (sparks, sparkles, rings, stars, dust, glitch) and the proper Event animations; the git bisect and Friday hotfix animations; the Finales. Built by subagents, reviewed here.
- **Session 9 (2026-12-02):** the lists moved into the bottom panel beside their info, without flavour lines; git bisect's commit row shrunk and moved beside Tux; its flavour line is now "'fix thing', by you, 3 years ago".
- **Session 10 (2026-12-02):** the user accepted session 8's work; status-box names got a narrower word space (EXPIRED CERT clears SEV2); the Bug Tracker's throw, drop, bounce and rock follow the reference; a TODO for the next session.
- **Session 11 (2026-12-02):** the Responder: Tux became the first of several planned Responders (roles such as SysAdmin and Tech Lead), in content, rules, battle text and sprites; the Chooser before every Battle (Responder, then Opponent or RANDOM), with `?responder=`; the user accepted it. Sketched the SysAdmin; settled that each Responder has its own Bag.
- **Session 12 (2026-12-02):** ordered the TODOs (phone playtest, Hosting, SysAdmin, then the Backlog); the phone playtest (Firefox on Android) passed, and the user's findings became two-tap picking on touch with pill buttons, the START menu renamed the Menu, a RANDOM Arena as the default, and a Help line for phones; the user accepted them on the phone and reworded Help's pointer lines.
- **Session 13 (2026-12-04):** Hosting postponed (the user's blog is on GitHub Pages; no time to set it up today). Built what needed no input: Move animations for Patch (a diff hunk) and CIS Hardening (a CIS L2 checklist), by a subagent and reviewed here; per-Responder Bags (`bag` in `RESPONDER_DATA`); audio resumes on `pointerup`/`touchend`.
