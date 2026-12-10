# Tuxbattle: spec and status

A retro handheld-style battle in the browser. The player sends out a Responder (Tux, the Linux penguin; the SysAdmin; or the Product Owner) against trouble in production: a Bug, a Heisenbug, a Fork Bomb, an Expired Cert or an Unpatched Server. A hobby project, shared with friends as a link (later on a homepage).

Tuxbattle is a rebuild of a terminal game, **the reference**: `~/repos/pokemon`, frozen at commit `95582d5`. The rebuild carries over the *idea* of the game, not its code. Domain terms are defined in [`GLOSSARY.md`](../GLOSSARY.md); decisions that would surprise a newcomer are in [`docs/adr/`](adr/).

## Scope

- **In scope:** one Battle scene, from the Title screen through the Chooser and the intro to an Outcome and its Finale, then a new Battle or a goodbye. A Responder against an Opponent the player chooses (or a random one), turn-based. Pixel-art battlefield, Gen 3-style menus, chiptune music and sound effects. Keyboard, mouse and touch. Settings remembered between visits. A static web build.
- **Out of scope for now:** an overworld (beyond the hidden experiment in *Overworld (experiment)*), several Battles or progression, switching Combatants (the Party holds only the chosen Responder), saving games, desktop builds.

## The rebuild and the reference

- **Kept exactly:** the rules and formulas, the content (names, text, stats, Levels, intro lines, messages; except git bisect's flavour line, changed by the user in session 9, and "LOPS", the player's name, which the user dropped in session 17: battle text says "you" and the intro "Go! TUX!"; the kernel panic reads `6.12.0-tux` and `Tuxbattle Server Room`), the balance targets, each Opponent's signature, the music note data and the chip sound (pulse, wave and noise voices), and the *concept* of every Arena, Weather, Move animation, Finale, Status mark, Mood and effect.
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

1. **Title screen**, at the start of a visit and after the goodbye card: Tux, the TUXBATTLE logo and a blinking PRESS START. Any key, click or tap starts audio (browsers allow sound only after one) and opens the Chooser.
2. **Chooser**, before every Battle, in two steps over the current Arena:
   - "WHO'S ON CALL?": the Responder: TUX, SYSADMIN or PRODUCT OWNER; more roles, such as a Tech Lead, will join the list.
   - "WHAT BROKE?": the Opponent: RANDOM, then the five Opponents, the boss last (retired ones are left out). The chosen Responder stands on its platform; the highlighted Opponent idles on its own (RANDOM: a black silhouette cycling through them).
   - A lavender list box on the right; its last row, the boss's, is a line taller, so UNPATCHED SERVER wraps onto two lines in monogram (the user found the 3×5 font too small there, session 26). A name too wide for any other row would shrink to the 3×5 font; PRODUCT OWNER just fits. the teal info box shows the highlighted entry's Level and HP, and its blurb. Back from the second step returns to the first. The picks are remembered for the visit (first time, the cursor rests on RANDOM).
   - A pill button right of the step's header confirms the highlighted entry: NEXT on the first step, FIGHT! on the second. It works for every pointer.
   - Picking on touch takes two taps (session 12, after the user's phone playtest), so the player can read an entry first: a tap highlights an entry, and a tap on the highlighted entry or on the button chooses it. A mouse click on an entry chooses at once (hovering already highlights), as do Enter and `1`–`4`.
   - `?responder=ID` and `?opponent=ID` fix a pick and skip its step.
3. **Intro**, Gen 3 style: black blinds open on the Arena, and both platforms slide in from opposite sides, the Opponent riding its own as a black silhouette. The Opponent fills in with colour with its own line (the Bug's: "A wild BUG appeared in production!") and its status box slides in. Then the Responder pops out in a white flash with its own line ("Go! TUX!"; the Product Owner's "Go! PRODUCT OWNER! (joined 4 min late)", the `intro` of each Responder in `src/content.ts`) and its box slides in.
4. Each Turn, the opening menu asks "What will TUX do?" (the Responder's name) with four Actions:
   - **FIGHT**: choose one of the Responder's Moves (Tux has four).
   - **BAG**: choose an Item. An Item that would have no effect is refused, and no Turn passes.
   - **PARTY**: shows the Party (the Responder). Choosing it says "TUX is already in battle!"
   - **RUN**: ends the Battle as Fled, with a random joke about losing the infrastructure.
5. The Opponent answers with a Move. The Turn plays out as a series of messages and animations.
6. The Battle ends with an Outcome: Won, Caught, Lost or Fled. A banner shows it and its Finale plays. `r` or the Menu's NEW BATTLE goes straight back to the Chooser for a new Battle.
7. **Play again?** (session 17) Enter or a tap after the Outcome types "Do you wish to play again?" and, once it has typed, a white Gen 3 YES/NO box pops up above the panel's right end (it may cover the Responder's status box). Up/down move, Enter chooses, `1` is YES, `2` is NO, and back (Esc, Backspace, `x`, right-click) is NO, like Gen 3's B button. Hover highlights and a click chooses; on touch, a tap highlights and a tap on the highlighted row chooses. Taps elsewhere do nothing; the Menu, Help and the shortcut keys work as before.
   - YES: the Chooser, as for `r`.
   - NO: the **goodbye card**: the Arena darkened, the Responder just played idling on its platform, "Thanks for playing!" in gold and "The pager is quiet. Go to sleep." The music stops (the Setting doesn't change). Any key, click or tap goes to the Title screen, and on from there as on a first visit. (A browser tab can't close itself, so this is as far as NO goes.)

Battle text types out letter by letter, at the text-speed Setting (slow 45, mid 90, fast 180 characters a second). Once a message has finished typing, a red ▼ blinks after it and the Battle waits until the player presses Enter (or Space, `z`), clicks or taps. Pressing during typing shows the rest of the line at once. Holding Enter, Space or `z`, or a finger or mouse button, fast-forwards (session 30): text types 4× faster, and a page that waits for the player goes on by itself 0.3 s after it has typed (`HOLD_FACTOR`, `HOLD_PAUSE` in `src/settings.ts`). Only the messages of the intro and of a Turn go on by themselves, never the Outcome's line or the play-again question.

### Rules

- Turn order: Items go first. Otherwise the faster Combatant acts first (Tux is faster than every Opponent but the Fork Bomb).
- Damage = `power × effective_attack / effective_defense × 0.5 × random(0.85–1.0)`, ×1.5 on a critical hit.
- Stages: Attack, Defense and Evasion each have one, from -6 to +6, at ±25% each. Negative stages divide the stat. Moves can raise Attack, Defense or Evasion (the user's own) and lower Attack or Defense (the target's), by one stage or by two ("harshly fell", "sharply rose"; `stages` on a Move: the Product Owner's Set up a meeting and Reprioritise).
- Out of scope (the Product Owner's): the next Move the other side aims at him (damage, confusion or lowering his stages) is turned down after its "used" line, before its accuracy roll ("PRODUCT OWNER declared it out of scope!"), and the status is used up. The other side's Moves on itself, and hitting himself while confused, don't use it up. Using it while it's set says "It's already out of scope!" and spends the Turn and PP.
- Accuracy: a Move aimed at a target hits with `accuracy / evasion factor`, so a raised Evasion makes every Move miss more often, git bisect included.
- Confused: 2–4 Turns; each Turn there's a 1/3 chance of hitting itself (power 30).
- Cryptominer (the Unpatched Server's): aimed at the Responder (it can miss, and Out of scope turns it down). From the next Turn on, at the end of every Turn (after any Automation), it costs the Responder 2% of its max HP, ignoring stages, and the Unpatched Server gains as much (up to its max HP), until a reconverging Item (Playbook, etckeeper, Retro) removes it; that Item counts as having an effect while it runs. Text: "A cryptominer now runs on TUX's CPU!", then "The cryptominer runs! TUX lost 2 HP." and, below it, "UNPATCHED SERVER gained 2 HP." each Turn (the second line left out at full HP); "It's already mining!" if planted again. It can make the Responder faint (Lost).
- Catch chance: `0.08 + 0.85 × (1 − hp/max_hp)`, rolled as three wobbles.
- Opponent AI (weighted since session 30): a random choice among its Moves, each with weight 1, except a signature Move whose condition holds (`SIGNATURE_WEIGHTS` in `src/battle.ts`): the Heisenbug's Cannot reproduce ×2 at or below half its HP, the Expired Cert's Untrusted ×3 while the Responder's Attack stage is 0 or above, the Fork Bomb's Fork ×3 on its first two Moves (counted as `opponentMovesUsed`, including ones it hit itself instead of), the Unpatched Server's Invoice.pdf.exe ×2 at or below 40% of the Responder's HP. The Bug picks evenly. Before weighting, it skips confusing Tux while he's confused, planting a second Cryptominer, and any Move that would push a stage beyond ±2 (raising its own Attack at +2, lowering Tux's Defense at -2, and so on). The weights started at 3; at 3, Cannot reproduce and Invoice.pdf.exe pushed Tux's Friday hotfix against the Heisenbug and the Product Owner's spam against the server out of their ranges.
- Each Battle is against the Opponent the player chose; RANDOM picks one, all equally likely, with the Battle's random number generator. The URL parameter `?opponent=ID` (a content id: `bug`, `heisenbug`, `fork_bomb`, `expired_cert`, `unpatched_server`) picks one for every Battle, and `?responder=ID` (`tux`, `sysadmin`, `product_owner`) the Responder.
- All randomness goes through one seedable random number generator that tests can replace (the reference's tests use `FixedRandom` and `AlwaysLow`).

Details not listed here (PP, ticket numbers, message choice, the exact Event sequence) follow the reference's `battle.py`.

### Opponents

| Opponent | Level | Signature | Moves |
|---|---|---|---|
| Bug | SEV1 | The all-rounder: confuses Tux and lowers his Defense | 0-day exploit (likely critical), Phishing, Prompt injection (confuse), Configuration drift (Defense down) |
| Heisenbug | SEV2 | Raises its Evasion, so even git bisect misses | Cannot reproduce (Evasion up), Race condition, Flaky test (confuse), Observer effect |
| Fork Bomb | SEV1 | Faster than Tux, and forks to raise its Attack: rushing it works about as well as hardening | Fork (Attack up), Load average, Resource exhaustion, Swap storm (Defense down) |
| Expired Cert | SEV2 | A wall: lowers Tux's Attack and raises its Defense; git bisect barely scratches it, so it takes Friday hotfix or a Playbook | Untrusted (Attack down), Self-signed (Defense up), Handshake failure, Midnight UTC |
| Unpatched Server | SEV0 | The boss, drawn bigger: slow and tanky; one big, inaccurate hit and a Cryptominer that drains the Responder every Turn | Invoice.pdf.exe (power 80, accuracy 70), Cryptominer (drain), Skip reboot (Defense up), Port scan (power 50) |

**DNS** (SEV0, the boss until session 26) is **retired**: `retired: true` in `src/content.ts` keeps its content, sheet, idle and It's always DNS animation, but it's left out of the Chooser, RANDOM and `?opponent=`. Its Moves were Cache poisoning (confuse), NXDOMAIN, Propagation delay and It's always DNS; its blurb "The boss. Big, wild hits and confusion."; its intro "It's not DNS. There's no way it's DNS. It was DNS." To bring it back, drop the flag (the Chooser has six rows: RANDOM and five Opponents, so another would have to go, or the list scroll).

The **Unpatched Server** (session 26, designed with the user): HP 200, Attack 62, Defense 38, Speed 30 (slower than everyone). Session 27: the Cryptominer started feeding the server what it mines (the user's idea), which roughly doubled its effect (Tux careful fell from 85% to 42%), so the drain went from 4% to 2% and Attack from 60 to 62. Blurb (the user's, in `w`'s format): "up 3141 days, 2 users, load average: 64.00, 64.00, 64.00" (two users: you and someone else; every core pegged by the miner). Intro: the default "A wild UNPATCHED SERVER appeared!". Moves, all aimed at the Responder but one, with the user's lines where noted:

| Move | Effect | Flavour line | Sound |
|---|---|---|---|
| Invoice.pdf.exe | damage, power 80, accuracy 70, critical 15% (ransomware in an email attachment) | Everything is .locked now. (shortened by the user: "Accounting opened it." made it wrap onto a second page) | `outage` |
| Cryptominer | plants a Cryptominer (2% a Turn, which the server gains), accuracy 90 | Why is the CPU fan always so noisy? (the user's) | `overload` |
| Skip reboot | Defense up | Some say half the data is stored in RAM-only (the user's) | `shield` |
| Port scan | damage, power 50, accuracy 95 | Knock knock! (the user's) | `knock` (its own, session 26: two hard raps, a noise crack over a buzzing low thud; `ping` was too soft for the line, the user said) |

Port scan was meant to lower Defense; with only one damaging Move no stat or drain tuning let careful play beat spamming (the drain punishes long fights and the hits are rare but huge), so it deals damage (the user's call, session 26).

### Responders

The player picks one in the Chooser. Each Responder has its own Moves and its own Bag (settled in session 11, built in session 13: `bag` in `RESPONDER_DATA`, copied fresh into each Battle).

**Tux** (`v6.12`): Moves Patch (heals, PP), CIS Hardening (Defense up, PP), Friday hotfix (the gamble) and git bisect (never misses unless the target's Evasion is raised). Bag: VM Snapshot, Playbook, Bug Tracker.

**SysAdmin** (sketched in session 11; Moves and Bag settled with the user in session 15). The one who actually runs prod: where Tux hardens himself, it sets up an Automation that wears the Opponent down; a small heal only; slower than Tux, a little sturdier.

- Level `root`. Blurb (the user's pick, session 19): "Has root. Kills what hangs, and automates the rest." The sketched "Runs prod by hand. Automates the rest. Owns a lot of hoodies." overflowed the Chooser's info box (session 15).
- Stats (tuned in session 15, see *Balance targets*): HP 120, Attack 45, Defense 75, Speed 45 (slower than every Opponent but the Expired Cert, so it usually takes the first hit). The Defense makes it the sturdy one; the low Attack keeps spamming in check.
- Moves:

| Move | Effect | Flavour line |
|---|---|---|
| kill -9 | damage, power 55; ignores the target's Evasion stage, so it's the one hit that doesn't miss the Heisenbug | SIGKILL cannot be caught or ignored |
| systemctl restart | heals 40%, PP 3 | Root cause: unknown. Fixed: yes. |
| Ad-hoc fix | damage, power 85, accuracy 60, likelier critical (its gamble) | vi on prod, no ticket. It's config drift, but yours. |
| Automate | sets up an **Automation** on the Opponent: from the next Turn on, at the end of every Turn, it loses 6% of its max HP (ignoring stages), for the rest of the Battle. Never misses. Used again: "It's already automated!", and the Turn is spent | spent all week on it. Saves 2 min a day. |

- The Automation: Automate pulses the Opponent cyan with sparkles. Each tick has its own animation (session 19, the user's pick of three concepts): the gear mark swells to double size and spins up for 0.3 s, a jagged cyan zap arcs from it into the Opponent for 0.12 s, and the Opponent flashes cyan and jolts with cyan sparks as its HP drains. There's no hit-stop or white flash, since nobody attacked, and the `cron` sound plays (a ratchet speeding up, then a zap) instead of the hit sound (`automationTick()` in `src/animations.ts`, `drawZap()` in `src/props.ts`). A gear mark and a `CRON` tag show while the Automation runs. Its text: "A cron job now runs against BUG!" when set up; "The automation runs! BUG lost 10 HP." each Turn after. A tick can end the Battle (Won).
- Bag: **Coffee** ×2 (restores 30% HP; "Coffee goes in, productivity comes out", the user's line from session 19; he drinks it, the user's idea in session 19: the mug comes off the desk by its handle to his shoulder (`sip1`, 0.2 s), up beside his cheek (`sip2`, 0.7 s) and back down; then the heal sparkles in coffee brown and espresso instead of green and white, and he pulses brown; `sip()` in `src/animations.ts`, held through `ActorView.pose`), **etckeeper** ×2 (reconverges, as the Playbook: "git checkout /etc. Drift undone."), **Bug Tracker** ×3 (catch, shared with Tux, so it keeps its sprite and animation).
- Look (settled in session 17, drawn in session 18): drawn from behind, over his right shoulder (the Gen 3 player-side convention, which Tux doesn't follow), turned three-quarters toward the Opponent, sitting on an office chair on casters at a small desk, the padded chair back covering his lower back and the bottom of the swirl: the back of his head with short brown hair, his right ear and cheek edge, no eyes; a black crew-neck sweater with a red Debian swirl on the back (a few pixels in Debian red; the Debian Open Use Logo's licence allows that). A laptop on the desk faces him, so its screen faces us: a tiny green-on-black terminal. A white mug with a handle stands beside it, steaming in two thin grey wisps. His body hides his left hand; the right one rests on the laptop's keyboard. The chair's casters make the lunges read as rolling forward. Below the chair back his legs show (session 19, after the user's playtest found him legless): two jeans-blue shins, the far one darker, and dark shoes pointing toward the Opponent, in the gap left of the desk; they hide the chair base's right arm. No `gloat-` frames, as for every Responder. The sheet is 60×54, anchored at the middle of the chair base; the head is its top, so the Status marks find it.
- Idle (no bob: life comes from the steam and the typing): the steam rises in three phases, 0.4 s each, all the time; at irregular gaps of 4–7 s (a fixed repeating list, `TYPING_GAPS` in `src/field.ts`) he types a 1 s burst, the right elbow, shoulder and hand alternating every 0.12 s and the screen's last line changing. Worried: the screen turns red (alerts), shoulders raised, head lower and forward toward it, only a row of neck showing above the collar (session 27; the full neck read as a box), a sweat drop; steam and typing go on. Frames (`art/sysadmin.ts`): `rest`, `steam1`, `steam2`, `type1`, `type2` and their combinations (`type2-steam1`), and `sip1`, `sip2` (Coffee), each also `worried-`. Earlier looks (sessions 15–16): standing with a coffee mug he sipped from.
- Sounds (reused): kill -9 `outage`, systemctl restart `restore`, Ad-hoc fix `glitch`, Automate `fork`, Coffee `schwoom`, etckeeper `converge`. Move animations for all four (session 16, accepted by the user in session 19), see *Animation and effects*. The Title screen keeps showing only Tux (the user's call, session 19).

**Product Owner** (session 24; designed with the user in the same session, built as a v1 while he was away, so not yet seen or played by him). He never fixes anything himself: he books meetings, reprioritises and pushes back, and wins by wearing the Opponent's numbers down, then escalating. Slow and fairly sturdy.

- Level `MVP` (minimum viable product). Blurb (the user's pick of five, session 25): "Wears trouble down in meetings, then loops in the CTO." (was "Never touches prod. Books a meeting about it.") Sent out with "Go! PRODUCT OWNER! (joined 4 min late)".
- Stats (session 24, see *The Product Owner's balance*): HP 130, Attack 50, Defense 60, Speed 40 (slower than every Opponent but the Expired Cert).
- Moves (the user's four, session 24):

| Move | Effect | Flavour line |
|---|---|---|
| Set up a meeting | the Opponent's Attack −2 (harshly), never misses (ignores Evasion), PP 5 | Hey can you pause and pop in for a sec? Or 3600 sec? |
| Reprioritise | the Opponent's Defense −2 (harshly), accuracy 95, PP 5 | Bumped to P0. Everyone's on it now. |
| Escalate | damage, power 60, accuracy 90: his only hit | Looping in the CTO. |
| Out of scope | sets **Out of scope** on himself (see *Rules*), PP 5 | Not this sprint. |

- The user asked for Set up a meeting to lower the Opponent's Attack, and Reprioritise had been suggested with the same effect; so Reprioritise lowers Defense instead (a ticket bumped to P0 gets everyone on it). Both change two stages because one-stage versions lost to spamming Escalate (see the balance section).
- Bag: **Team pizza** ×1 (restores 40% HP; "Morale is up. Scope is too."), **Retro** ×2 (reconverges; "What went well? What didn't? Action items: none."), **Bug Tracker** ×5 (he lives in the ticket system).
- Look (`art/product_owner.ts`; procedural in session 24, hand-pixelled in session 25 at the user's request): from behind, turned three-quarters toward the Opponent (his right ear, jaw and nose tip show, no eyes), standing at a Kanban board on wheels whose face we see. Side-parted brown hair, a navy blazer with a centre vent over a grey hoodie whose hood lies on the collar, a red lanyard running forward on his right, charcoal trousers. The board has an aluminium frame, three columns with grey, blue and green headers, yellow, green and cyan stickies, a marker tray and caster legs. 22 colours; the sheet is 55×54 after trimming, anchored at his feet, his hair its top. Idle: every 13.5 s cycle he moves a pink sticky note one column on, twice (`rest`, `move1`, `rest2`, `move2`, `rest3`; his arm reaches to the board), and a new one appears in the first column; a 1 px bob. Worried: the stickies turn red, one falls off, shoulders up, head lower, a sweat drop.
- Sounds (reused): Set up a meeting `chime`, Reprioritise `drift`, Escalate `outage`, Out of scope `shield`, Team pizza `schwoom`, Retro `converge`; a Move turned down `denied`.
- Move animations: one for each of the four, see *Animation and effects*.

### Content

All Combatants, Moves, Items and battle messages live in `src/content.ts`, a typed module the compiler checks, carried over from the reference's `content.toml`. Every Combatant is either a **Responder** (one the player can send out: Tux, the SysAdmin or the Product Owner) or an Opponent, each with a one-line blurb for the Chooser. Text names the Opponent as `{opponent}` and the Responder as `{responder}`; hard-coded battle text uses the Responder's name, never "Tux". The UI shows Combatant names in capitals. Rules live in code; each Combatant's looks live in its sprite sheet.

### Balance targets

Measured with `bun tools/balance.ts` (3,000 seeded Battles per Opponent and strategy). Re-run it after any change to content or rules. The strategies:

- **Spam:** the same attack every Turn (git bisect, or Friday hotfix).
- **Careful:** CIS Hardening ×2, Patch when below 40% HP, otherwise git bisect.
- **Careful + Items:** the same, plus a Playbook on any lowered stage or confusion, a VM Snapshot when low and out of Patch, and a Bug Tracker when the Opponent is below 25% HP.

Every Opponent must be a fight (spamming one attack wins about half the time at most) and beatable with good play (careful + Items wins at least 85%). These ranges are the acceptance test. They are Tux's; a new Responder gets its own strategies and targets in the same spirit before it ships (`tools/balance.ts` has strategies per Responder). If a rate lands outside, tune the stats (and record why).

| Opponent | Spam git bisect | Spam Friday hotfix | Careful | Careful + Items |
|---|---|---|---|---|
| Bug | 35–45% | 35–45% | 80–88% | 88–95% |
| Heisenbug | 35–45% | 35–45% | 80–88% | 88–95% |
| Fork Bomb | 35–50% | 40–55% | 65–80% | 85–95% |
| Expired Cert | 5–25% | 30–45% | 55–70% | 88–95% |
| Unpatched Server | 30–45% | 40–52% | 80–90% | 88–95% |

The Unpatched Server took over DNS's targets (session 26). The reference measured (bisect / hotfix / careful / + Items): Bug 39 / 45 / 84 / 92, Heisenbug 37 / 44 / 84 / 93, Fork Bomb 40 / 51 / 76 / 89, Expired Cert 14 / 40 / 61 / 92, DNS 35 / 49 / 87 / 94. A different random number generator moves these by up to about ±2 points, so Bug's Friday hotfix (45%) may land just outside its range.

Session 30, with the weighted AI (seeds 0–2999): Bug 39.1 / 46.5 / 82.6 / 91.9 (unchanged), Heisenbug 38.1 / 45.3 / 80.2 / 93.0, Fork Bomb 37.0 / 50.1 / 71.1 / 85.4, Expired Cert 14.3 / 41.1 / 56.6 / 90.5, Unpatched Server 34.0 / 49.1 / 83.1 / 94.2. Favouring Cannot reproduce when hurt made the Heisenbug waste hits, so spamming Friday hotfix won 46.3% over 30,000 Battles; its Attack went 72 → 74, which brings that to 45.2% (30,000 Battles, the noise-level overshoot it had before) and careful to 80.3%, the bottom of its range. The figures below are from before the weighted AI.

Measured in the rebuild (seeds 0–2999, sfc32): Bug 39.1 / 46.5 / 82.6 / 91.9, Heisenbug 36.2 / 45.4 / 81.7 / 93.8, Fork Bomb 40.6 / 50.6 / 76.4 / 88.3, Expired Cert 15.0 / 40.3 / 61.3 / 92.7, DNS 34.4 / 50.4 / 86.5 / 93.9. Bug's and the Heisenbug's Friday hotfix land just above 45%: that's sampling noise around the true rates (30,000 Battles give 45.9% and 44.7%), not a rules difference, so the content stays as it is. The Unpatched Server (session 27): 35.4 / 51.0 / 86.4 / 94.4 (session 26, before the miner fed it: 36.1 / 51.2 / 85.4 / 94.6); the retired DNS's numbers stay above for the record.

### The SysAdmin's balance

Strategies: **spam** kill -9 or Ad-hoc fix; **careful:** systemctl restart below 40% HP, Automate once, otherwise kill -9; **careful + Items:** the same, plus etckeeper on a lowered stage or confusion, Coffee when low and out of restarts, and a Bug Tracker below 25%.

The SysAdmin has **matchups** (the user's call, session 15): stat tuning can't put it inside Tux's ranges everywhere, because careful play adds little over spamming (no Defense up, one small heal), and its Moves counter three Opponents: kill -9 ignores the Heisenbug's Evasion, the Automation ignores the Expired Cert's Defense wall and Attack drop, and its Defense shrugs off the Fork Bomb. So the Bug and DNS were tuned to be a fight and winnable with good play, and the other three are easy for it, by design. The Unpatched Server (session 26) is tuned for Tux; the SysAdmin's Defense blunts its hits, so it's an easy matchup for him too.

| Opponent | Spam kill -9 | Spam Ad-hoc fix | Careful | Careful + Items |
|---|---|---|---|---|
| Bug | 35–50% | 40–52% | 65–80% | 85–95% |
| Unpatched Server | 50–65% | 48–62% | 95–100% | 95–100% |
| Expired Cert | 25–45% | 35–52% | 95–100% | 95–100% |
| Fork Bomb | 65–85% | 55–75% | 92–100% | 95–100% |
| Heisenbug | 60–80% | 35–50% | 90–100% | 95–100% |

Session 30, with the weighted AI: Bug unchanged, Unpatched Server 58.6 / 56.3 / 99.8 / 98.7, Expired Cert 28.8 / 43.5 / 100 / 99.5, Fork Bomb 69.3 / 60.8 / 97.7 / 99.4, Heisenbug 71.2 / 42.8 / 96.1 / 98.0. Before it, measured (seeds 0–2999): Bug 39.3 / 45.7 / 71.7 / 89.5, Unpatched Server 60.7 / 58.1 / 99.8 / 99.0 (the retired DNS: 47.9 / 48.2 / 80.5 / 86.0), Expired Cert 34.3 / 46.1 / 100 / 99.0, Fork Bomb 74.3 / 64.2 / 97.9 / 99.8, Heisenbug 69.3 / 42.7 / 95.4 / 97.9. More PP or Coffee changes nothing: Battles last about 6–8 Turns.

### The Product Owner's balance

Strategies: **spam Escalate**; **careful:** Set up a meeting until the Opponent's Attack is −2 or lower, Out of scope when below 50% HP and not already set, Reprioritise until its Defense is −2 or lower, otherwise Escalate; **careful + Items:** the same, plus a Bug Tracker below 25%, a Retro on a lowered stage or confusion, and Team pizza below 40% HP.

Like the SysAdmin he has matchups: his Moves undo the Expired Cert's Defense wall (Reprioritise) and the Fork Bomb's Attack climb (Set up a meeting), so those two are easy for him. With one-stage meetings and P0s (the first try), careful play lost to spamming Escalate everywhere (Bug 19% careful against 29% spam), so they change two stages. Five Bug Trackers make catching his usual way to win with Items.

| Opponent | Spam Escalate | Careful | Careful + Items |
|---|---|---|---|
| Bug | 30–45% | 60–75% | 85–95% |
| Unpatched Server | 55–70% | 85–95% | 95–100% |
| Heisenbug | 30–45% | 58–72% | 85–95% |
| Expired Cert | 35–50% | 92–100% | 95–100% |
| Fork Bomb | 62–80% | 95–100% | 95–100% |

Session 30, with the weighted AI: Bug unchanged, Unpatched Server 55.0 / 92.8 / 99.3 (the bottom of its spam range), Heisenbug 34.5 / 63.1 / 87.3, Expired Cert 37.8 / 97.5 / 99.8, Fork Bomb 66.8 / 99.7 / 100. Before it, measured (seeds 0–2999): Bug 35.8 / 66.3 / 90.9, Unpatched Server 57.0 / 93.8 / 99.5 (an easy matchup, like the SysAdmin's: tuned for Tux; the retired DNS: 42.3 / 65.4 / 91.9), Heisenbug 35.0 / 65.1 / 89.1, Expired Cert 40.7 / 97.6 / 99.6, Fork Bomb 71.2 / 99.3 / 100.

## Presentation

### Screen

- A 240×160 framebuffer (the GBA's resolution) drawn by our own code, shown on a canvas scaled up by the largest whole number of device pixels that fits, centred on black ([ADR 0002](adr/0002-browser-game-with-software-framebuffer.md)). Text, boxes and art share that one pixel grid.
- Works in a page of its own and inside an iframe, from any sub-path.
- Phones: landscape. In portrait the game shows a "rotate your phone" hint.
- 60 frames a second. Every animation is timed in seconds, not frames. Tests and tools can run the game in instant mode (no waiting) or step its clock by hand.

### Layout

Gen 3's battle layout: the battlefield on top (240×112) and a 48-pixel panel at the bottom. The Opponent's status box top left and the Opponent on its platform top right; Tux on his platform bottom left, facing the Opponent; Tux's status box bottom right, above the panel. The ♪, speaker and MENU icons sit in the top right; the Opponent must never cover them.

The bottom panel (confirmed by the user in session 3):

- **Battle text:** one full-width teal box, three lines of 36 characters. A Move's or Item's headline and flavour line type out together; longer text goes in pages of three lines, each waiting for the player.
- **Actions:** "What will / TUX do?" in a white box on the left, the four pill buttons in a 2×2 grid on the right.
- **Lists** (Moves, Bag, Party), as in the reference: the entries in a lavender box in the panel's right part, where the Action buttons were, one per row, 17 characters wide (`systemctl restart`, a name the user kept in session 15; a test holds every Responder's Move and Item names to it); the highlighted entry's info (yellow: "PP 5/5" over "Restores 35% HP", one part per line) in a teal box on the left. Lists show no flavour lines: the user dropped them in session 9, since the panel has no room for them (they still type out when the Move or Item is used).
- **Picking from a list on touch** works as in the Chooser: a tap highlights, a tap on the highlighted entry or on the list's pill button chooses. The button sits in the info box's bottom-right corner, clear of its text: USE for Moves and Items, SHIFT for the Party (Gen 3's label; it gives the "already in battle" line). The Action buttons and the Menu still act on one tap.

### Text

- All text uses **monogram** (CC0, by datagoblin; monospaced, 5 pixels wide) with a Gen 3-style drop shadow. Floating numbers and tiny labels (FRI 16:55, 03:14, the SLA %, the MENU icon, Help's line for phones) use our own 3×5 pixel font (capitals only).
- Combatant names are capitalised (TUX, BUG). Messages wrap to the dialog box.

### Sprites

Tux, the Opponents and the Bug Tracker are palette-indexed PNG sprite sheets: one frame per pose and Mood, all frames in a sheet the same size and anchored alike ([ADR 0004](adr/0004-combatant-sprites-are-image-files.md)). Frames are about 60×55, no taller (the Opponent's top comes within 2 pixels of the ♪ icon); the Heisenbug is 72 wide to fit its copy, and DNS, the retired boss, is 56×64, as tall as the screen allows above its platform (accepted as big enough in session 6). The Unpatched Server, the boss, is 56×51: a boxy top that tall would cover the ♪ and speaker icons, so it is wider and squatter instead. Arenas, Weather, effects, Status marks and UI chrome are drawn by code.

**Art direction** (chosen in session 3, [ADR 0005](adr/0005-sprites-are-pixelled-as-text-grids.md)): every sheet is pixelled by hand as character grids with a palette legend, in `art/<id>.ts` (exporting the camel-cased id, e.g. `forkBomb`); `bun tools/sprites.ts` writes them to `src/sprites/`. Gen 3 front-sprite style: a 1-pixel dark outline, shading lit from the top left, a cool rim light on the unlit right edge where a sprite is dark (so it stands out against dark Arenas), at most about 16 colours per sheet.

### Battlefield

- **Status boxes** (Gen 3 style): rounded corners and a pointed tail towards the box's Combatant. Each shows the name (words 4 pixels apart, tighter than monogram's space, so EXPIRED CERT clears its Level), the Level (`v6.12` for Tux, a severity such as `SEV1` for an Opponent), a bevelled HP bar that drains smoothly, the HP numbers, and stage, Confused, Automation and Out of scope tags (`ATK+1 DEF-2 CONF CRON MINE OOS`, or `A+1 D-2 ? * $ X` where that doesn't fit). A name too wide beside its Level (UNPATCHED SERVER) is drawn in the 3×5 font, the user's call in session 26 (`drawName()` in `src/draw.ts`). Tux's box has a decorative UPTIME bar (always 90% full).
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
  - Unpatched Server (the boss, session 26): an old yellowed beige tower turned three-quarters toward the Responder, its front panel a face: drive bays as glaring amber LED eyes under angry brows, a vent grille as a jagged grin, a floppy slot, a yellow sticky note (a DO NOT REBOOT, suggested by marks), a cobweb in a corner, a fan grille on its side and a tangle of cables behind. Worried: brows up, a wobbly grille, a sweat drop; gloating: the grille gapes.
  - DNS (retired): a dark wireframe globe with glaring eyes and a jagged grin, wearing the gold crown of the root zone, drawn bigger than the others.
- **Idle animation:** Tux bobs, blinks now and then, and gives a quick double flap of his near flipper every few seconds. Every Opponent bobs and blinks and moves in its own way: the Bug wiggles its legs, the Heisenbug's copy drifts out and back, the Fork Bomb's spark flickers (and it bobs faster), the Expired Cert's ribbons flutter (and it drifts slowly), the Unpatched Server's HDD light flickers in uneven bursts as its side fan turns (DNS spun).
- **Moods:** a Combatant whose HP bar is red (20% or less) looks worried: frown, raised brows and a sweat drop (Tux stops flapping). While Tux's bar is red, the Opponent gloats with a wide-open grin.
- **Low-HP alarm:** while Tux's bar is red, the Arena pulses red twice a second, the way Gen 3 beeps at low HP; in the Server room every rack LED flashes red with it, in the red of the SysAdmin's worried screen (`#d70751`). The pulse stops when the Outcome banner goes up; the LEDs keep flashing as long as the Responder's bar is red. (Until session 27 the LEDs went dark instead of red, out of phase with the pulse.)
- **Status marks** last as long as the status does:
  - Confused: two `?` circle the top of the head, the far one dimmer and behind it.
  - Attack raised: two stacked orange chevrons rise beside its back every 2.5 s, half a period after the glint.
  - Attack lowered: its colours fade towards grey, further down to -3.
  - Defense raised: a blue-white glint twinkles on the shoulder every 2.5 s.
  - Defense lowered: the lower half's edges sag below the sprite in grey-purple, deeper down to -3.
  - Evasion raised: every 1.6 s it shimmers for 0.3 s, drawn as a checkerboard with the Arena showing through.
  - Automation: a small outlined cyan gear low beside it, on the side facing the other Combatant, ticking round every 0.5 s.
  - Out of scope: a small outlined yellow sticky note with a red ✕, at mid-height beside it on the side facing the other Combatant, lifting a pixel for 0.25 s every 2.2 s (`scopeNote()` in `src/marks.ts`).
  - Cryptominer: a small outlined gold coin beside it on the side facing the other Combatant, between the Out of scope note's height and the gear's, spinning (its width steps full, narrow, edge, narrow); `coin()` in `src/marks.ts`, placed by `Field.minerSpot()`.

### Animation and effects

- **Event animations:** every Event has one: lunge, hit flash and shake, dodge, coloured pulses, drift, wobble, throw and catch, faint (sinking), flee. Stages: Attack up pulses orange with rising sparks, Attack down greys and sags, Defense up pulses blue with a shield ring, Defense down drifts, Evasion up blinks in and out beside itself. Out of scope set: yellow sparkles, a yellow pulse and a hop. A Move turned down: `WONTFIX` floats up in yellow, the Product Owner pulses yellow and wobbles, and the `denied` sound plays (a projectile waiting for the hit flies past, as on a miss).
- **Bug Tracker** (as in the reference): thrown from Tux's head in a high arc to the Opponent's middle, in front of everything on the field; the Opponent whitens and vanishes into it; the ticket drops to the platform and bounces twice. Each wobble rocks it left, then right, then pauses. On a catch it bursts into stars; if the Opponent breaks free, it pops out in white.
- **Hit-stop:** every hit lands with the target flashing white and the whole scene freezing for 100 ms (150 ms on big hits, 200 ms on critical hits, which also flash the screen white first) before the sparks fly.
- **Effects:** HP changes float beside the target ("-27", "+42", critical hits "-41!" in yellow); misses float "MISS". Hits throw sparks; big hits (critical, or power ≥ 80) shake the screen. Healing, hardening and reconverging sparkle, and raising Defense adds a shield ring. A catch bursts into stars; fainting or fleeing raises dust. 0-day exploit glitches the Bug's sprite before it lunges. Effects draw their randomness from a generator of their own, so they never change a Battle's rolls.
- **Move animations**, landing on the hit-stop:
  - git bisect: a small `git log` row of eight commits appears on a dark strip beside Tux's head, clear of his status box. Three yellow probes halve it (good commits turn green, bad ones dark red) until the first bad commit glows red, in time with the sound's chime. It waits for the hit, then flies into the Opponent trailing two ghosts as the hit-stop starts (past it on a miss). Props never outlive the Turn.
  - Friday hotfix: a tear-off desk calendar page drops in beside Tux: a red FRI header over 16:55, its colon ticking. On the hit (or miss) the page drops away and `git push --force` goes off: a ring and sparks at Tux, the explosion sound, and a flaming arrow that flies into the Opponent, or over its head on a miss.
  - Patch: a diff hunk on a dark pane beside Tux (a blue `@@` row, two red `-` rows, two green `+` rows, the code drawn as bars) appears row by row while he hops; the red rows are struck out, then the pane slides into him and folds away before the heal sparkles.
  - CIS Hardening: a pale `CIS L2` checklist card beside Tux (`1.1.1`, `5.2.4`, `6.1.10`) ticks its boxes green one by one while he hops, then drops away before the shield ring.
  - The SysAdmin's four (concepts accepted by the user in session 16). His two attacks start with a **leap** instead of the straight-up hop (session 18, the user's call): 6 pixels up and 6 towards the Opponent and back in 0.4 s, the whole sprite tilting up to 0.2 radians forward about its anchor (a nearest-neighbour rotation, like the GBA's affine sprites: `rotated()` in `src/draw.ts`, `leap()` in `src/animations.ts`); his restart and Automate still hop. Props sit beside the SysAdmin (x ≈ 87–139, y ≈ 42–60), clear of both status boxes and the menu, in the tiny font, which is upper-case only and got `$`, `*` and `~` for these:
    - kill -9: a dark terminal strip types `$ kill -9 42` (a green prompt, a blinking cursor) while he leaps; a red crosshair shrinks onto the Opponent's middle (SIGKILL can't be caught or dodged, hence the lock-on: the Move ignores Evasion). On the hit the strip is gone and a red signal bolt flies into the Opponent trailing two ghosts, past it on a miss. Not PID 1: the kernel doesn't deliver SIGKILL to init from inside its namespace.
    - systemctl restart: a dark status card, a dot and `PROD` (`prod.service` doesn't fit), steps from red `FAILED` to yellow `ACTIVATING` to green `ACTIVE` while he hops, then drops away before the heal sparkle.
    - Ad-hoc fix: a small vi pane fills with blue `~` rows and types `:wq!` on its bottom line while he leaps, glitches and vanishes; then he lunges.
    - Automate: a strip types the crontab schedule `*/5 * * * *`; a gear (the Automation mark's `gear()`) pops out of it and arcs over to where that mark sits beside the Opponent, and the real mark takes over.
  - The Product Owner's two (session 24, built from a brief, judged from renders only; `setUpMeeting()` and `outOfScope()` in `src/move-animations.ts`, props in `src/props.ts`):
    - Set up a meeting: he hops; a white calendar invite card (a blue `SYNC` header, `14:00-15:00`, an `ACCEPT` row) pops up left of the Opponent, below its status box; ACCEPT turns green with a ✔, a small clock in the card's corner spins its hand once round (an hour passing), and the card drops away, about 1.2 s. The Attack-down Event that follows greys the Opponent.
    - Out of scope: a cream ticket card (`P2` and grey bars) appears right of him; he hops and a red `WONTFIX` rubber stamp slams onto it in two shrinking frames (scale 2, then 1; at scale 2 it overhangs the card for a moment), then the card drops away, about 0.9 s.
  - The Product Owner's other two (session 25, the user's picks of three concepts each; `reprioritise()` and `escalate()` in `src/move-animations.ts`, props in `src/props.ts`):
    - Reprioritise: he hops; a cream ticket card pops up left of the Opponent, just below its status box, its priority badge (drawn at scale 2) ticking every 0.15 s from grey `P3` through yellow `P2` and orange `P1` to a red `P0`. On P0 a red siren on the card's top-right corner flashes for 0.4 s (bright and dark every 0.08 s, rays on the bright beats); then the card slams into the Opponent's middle, shrinking, with a white impact flash, about 1.3 s. The Defense-down Event that follows sags it.
    - Escalate: an org chart climbs in a rising diagonal toward the Opponent while he hops: navy `MGR`, `VP` and `CTO` boxes joined by lines, appearing 0.15 s apart, a red marker climbing them; the `CTO` box lights gold with a small crown. It waits for the hit: the chart is gone and the lit `CTO` box, now at double size with its crown, flies from where it stood into the Opponent with two trailing ghosts as the hit-stop starts, or past it on a miss (`drawCtoBadge()`). Until session 25's playtest it was a red reply-all envelope dropping from the top; the user couldn't tell what it was.
  - Phishing (the Bug's; session 21): the Bug hops and casts a fishing line from its front; a cream envelope marked `URGENT` in red drops, then swings over, landing in front of the Responder at face height (clear of both status boxes) in time with the `phish` sound's plip, and bobs there. It waits for the hit: the envelope swings into the Responder's face and the line jerks up and away; on a miss it swings past, behind the Responder, and dangles for a beat.
  - The other Opponents' signatures (session 23, built from the concepts sketched in session 21; not yet seen by the user; props in `src/opponent-props.ts`, placed from the status boxes' layout):
    - Fork: while the Fork Bomb hops, mini Fork Bombs (a cool rim, angry eyes, a flickering fuse) burst out of it in three beats, 2, then 4, then 8, fanning out on two arcs on its side facing the Responder, clear of both status boxes; then they all zip back into it before the Attack-up pulse.
    - Observer effect: a magnifying glass with translucent glass slides in from the Responder's side and closes on the Heisenbug; it vanishes for 0.12 s and reappears 24 pixels towards the Responder, so the lens shows empty floor; the lens wobbles, searching, and drops away; the Heisenbug lunges from its new spot and slides back.
    - Midnight UTC: a clock strip beside the Expired Cert ticks green `23:59:58`, `23:59:59`, then `00:00:00` blinking red; a gold padlock next to it snaps open with gold sparks; both drop away, then it lunges.
    - The Fork Bomb's other three (session 26, from the controller's concepts, judged from renders only; props in `src/opponent-props.ts`):
      - Load average: a dark strip left of it, under the Opponent's status box, counts three numbers up from `0.50 0.40 0.30` to `512 256 128`, green to yellow to red, a bar filling beside each; the Fork Bomb shakes and reddens, the strip drops away and it lunges.
      - Resource exhaustion: a 2×4 process table right of it fills with fuseless mini Fork Bombs; a ninth bounces off and a red `EAGAIN` stamp pops on with the `denied` sound (cued by the animation); the table drops away and it lunges.
      - Swap storm: a grey `SWAP` cloud with a flickering disk LED gathers over the Responder's head (there's no room between it and the Opponent's status box, so it covers the head) and rains 4×4 pages onto it, some flying back up, for about a second, before the Defense-down sag.
    - The Unpatched Server's four (session 26; props in `src/opponent-props.ts`, built from the controller's concepts, judged from renders only):
      - Invoice.pdf.exe: it hops; a white document with a paperclip and a red `PDF` label pops up left of it, under the Opponent's status box; the label glitches and turns `EXE`. It waits for the hit: the card flies into the Responder with two ghosts as the hit-stop starts and a gold padlock flashes over the Responder (files locked); on a miss it flies past.
      - Cryptominer: a dark strip types `$ ./XMRIG` in green and a CPU bar under it fills from green to red while the server shudders; a gold coin then waits as the strike and, on the `mining` Event, arcs to where the Cryptominer mark appears (falling short and bouncing away on a miss). Planted: an amber sparkle and pulse.
      - A Cryptominer tick: the coin spins up, small gold coins hop from the Responder over to the server, and the Responder flashes amber and shudders as its HP drains; as the first coin lands the server pulses amber, floats a green "+2" and its HP fills (`cashIn()` in `src/animations.ts`; skipped at full HP). No hit-stop. Sound `overload`.
      - Skip reboot: a `REBOOT REQUIRED` card with `NOW` and `LATER` buttons; a cursor moves onto LATER and presses it, and the card drops away before the shield ring. It overlaps the Responder's sprite a little.
      - Port scan: a dark card beside the Responder lists ports `22`, `80`, `443`, `3389`; a `>` probe steps down them, each turning grey `CLOSED` but 443, green `OPEN`; the card drops away and the server lunges.
    - The rest of the Bug's, the Heisenbug's and the Expired Cert's Moves (session 28, the controller's concepts picked by the user, judged from renders only; props in `src/opponent-props.ts`). Cards beside the Responder sit level with its status box, 1 pixel clear of the box's tail, over the Responder's body:
      - Prompt injection: a dark `SYSTEM:` card with two grey rule bars; a green line slides in between them from the Bug's side and types `IGNORE PREVIOUS`; the rules garble into red noise and the card glitches out before the confusion.
      - Configuration drift: a cream `SSHD_CONFIG` card (the tiny font got `_`) lists `PERMITROOTLOGIN` and `X11FORWARDING`, each over its value `NO`; a blinking cursor edits each to a red `YES`, then the card shears sideways (drifts) and drops away before the sag. `PASSWORDAUTHENTICATION` didn't fit.
      - Cannot reproduce ("works on my machine", the user's pick): a small laptop pops up left of the Heisenbug, under the Opponent's status box; a red bug on its screen flickers out and the screen turns green with a ✔; it drops away before the Evasion-up blink.
      - Race condition: two thread lanes, `T1` cyan and `T2` magenta, run at one padlock, slipping out of step, reach it together and crack it with gold sparks; then a dithered copy of the Heisenbug (an `ActorView` ghost) lunges 0.1 s ahead of it, so the copy hits first.
      - Flaky test: a dark CI strip flips four test dots and a `PASS`/`FAIL` badge at random, shows `RETRY X3`, settles on a green `PASSED` and a purple `MERGED`, and drops away before the confusion.
      - Untrusted: a browser warning card (a red ⚠, `NOT PRIVATE`, a blue `BACK TO SAFETY` button); a pointer presses the button and the card drops away before the Attack-down grey.
      - Self-signed: a cream card left of the Expired Cert reads `ISSUER: CERT` / `SUBJECT: CERT`; its wax seal (a red disc with two ribbon tails) flies off the Cert and lands on the card, and a small hooked arrow points from the card back to the Cert; the card drops away before the shield ring.
      - Handshake failure (simplified at the user's request): two hands, a white glove from the Responder's side and a hand in a cream cuff from the Cert's, reach for each other between the Combatants and miss twice; a red ✕ pops between them, they withdraw, and the Cert lunges.
    - It's always DNS (DNS is retired, but the animation stays): the haiku types out on a dark card, `IT'S NOT DNS` / `THERE'S NO WAY IT'S DNS` / `IT WAS DNS` (the last line red), placed left of the Responder's status box at its top, over the Responder's body: the only place it fits without covering either face. It holds, drops away, then DNS lunges. The tiny font got `'` for it.
  - Item animations (session 21; a table by Item id in `src/item-animations.ts`, props in `src/item-props.ts`; props stay clear of the Opponent and both status boxes; Items without an entry hop):
    - VM Snapshot: four white viewfinder brackets close in on the Responder and the shutter fires (a white flash, the brackets blink); a dark `◀◀ 03:00` rewind strip appears beside it while the Responder flickers between cyan and magenta ghost frames (`ActorView.ghosts`), then the strip drops away before the heal sparkle.
    - Playbook: a dark `PLAY RECAP` card prints `OK=12` (green), `CHANGED=3` (yellow) and `FAILED=0` (grey) one by one while the Responder hops, then drops away before the reconverge sparkle.
    - etckeeper: a five-commit row, the newest two drifted (yellow, red); a gold `HEAD` marker steps back to the last green commit, the drift fades out, and the row drops away.
    - Team pizza (session 25): a 38×22 pizza box beside the Product Owner: closed (`PIZZA` in red on the lid), half open, then open, the lid standing behind the base. The pizza in it (crust, sauce, cheese, pepperoni) steams while whole, then seven of its eight slices vanish one by one, 0.08 s apart, leaving crumbs on the cardboard (there's always one slice left); the box drops away, about 1.4 s.
    - Retro (session 25): a dark-framed card beside the Product Owner with `WELL` (green), `BAD` (red) and `TODO` (blue) headers; green and pink notes pop in under WELL and BAD by turns while he hops, TODO stays empty and a grey `NONE` blinks there twice; the card drops away, about 1.4 s. It overlaps the top of his Kanban board, as the Playbook's card does.
- **Finales** (after the Outcome banner):
  - Won: confetti drifts down over the field.
  - Caught: a red FILED rubber stamp slams onto a cream ticket (`BUG-1337`) in the Opponent's empty spot above the Bug Tracker, in three shrinking frames with a small shake. The resting ticket keeps clear of the banner, the status boxes and the icons.
  - Lost: the field fades to black and a Linux text console prints a kernel panic: Tux runs as PID 1 and dies of a segfault (`Attempted to kill init! exitcode=0x0000000b`). Lines wrap hard at about 40 columns and scroll like a real console. A keyboard LED strip blinks Caps Lock and Scroll Lock together, as Linux does on panic. The prompt reads "Press R to reboot".
  - Fled: the Arena is tinted dark red, and in the Server room every rack LED flashes red in unison.

### Menus

- The opening menu follows Gen 3's "What will TUX do?": a white prompt box and four pill buttons. The Move, Bag and Party lists use the Gen 3 style (teal info box with a gold frame, lavender list box with a ▶ cursor), both in the bottom panel so they never cover Tux.
- The ▶ cursor rests for 0.55 s, then nudges one pixel column towards its entry and back.
- A chosen Action button shows pushed in (flipped bevel, darker face) for 0.12 s before the game acts on it.
- Text types at the text-speed Setting (90 characters a second at mid, the default); ▼ blinks 0.5 s on, 0.3 s off.
- **Menu** (called the START menu until session 12; the user renamed it), opened with `Esc` at the Actions or at the Outcome before the play-again question (where there is nothing to go back to), or with the MENU icon at any time (the icon lights up while it's open). Styled after Gen 3's overworld START menu: a lavender list box on the right of the field with the entries ARENA, WEATHER, MUSIC, SOUND, TEXT SPEED (session 30; slow, mid, fast; no shortcut key), NEW BATTLE, HELP and EXIT, in 11-pixel rows so the eight fit above the panel. The bottom panel shows the highlighted entry's current value (yellow, "Now: NOC") and a flavour line naming its key (light blue). The cursor stays where it was between openings within a Battle. ARENA, WEATHER, MUSIC, SOUND and TEXT SPEED change the Setting and keep the Menu open; NEW BATTLE starts one; EXIT, `Esc`/`Backspace`/`x`, right-click, a tap outside the box or the MENU icon close it. The shortcut keys keep working while it's open. Toasts are held back while it's open, since the panel already shows the value.
- **Pausing:** while the Menu or Help is open, the Battle pauses: battle text stops typing and the Turn stops playing out. The field keeps moving (idle animations, Weather), so Arena and Weather changes show at once.
- **Help** (HELP in the Menu, or `?` at any time in a Battle): a box over the whole screen listing the keys from Controls, then two lines for pointers: "Left/right click: Choose/Go back" and, in the 3×5 font because monogram is too wide for it, "MOBILE USERS: JUST HIT STUFF WITH YOUR THUMB" (both the user's wording, session 12). Any other key, a click or a tap closes it (the shortcut keys act as usual), back to the Menu if it was opened from there.
- **Icons**, top right: ♪ (music level, with a level bar), speaker (effects on or off), MENU.

### Sound

Synthesised in the browser and played through Web Audio; no audio files ([ADR 0003](adr/0003-sound-synthesised-in-the-browser.md)). Each effect renders the first time it plays (milliseconds). The Track renders when the music is first switched on: the intro at once, the loop (about 0.3 s of work) in slices of at most about 8 ms with a timer between them, starting just after the intro starts, so the game never freezes. The synthesiser, effects and Track live in `src/audio/` and are pure, so tests render them without a browser; `src/audio/webaudio.ts` plays them.

- **Music:** two Tracks. **Open Plan** (session 30), the office's: F major, 96 BPM, a 60 s loop of three 8-bar sections (A, B, A with an echoing lead) and no intro, with a hollow lead, soft arpeggios, a bouncing bass and a hi-hat-and-rimshot `lounge` groove; composed from a brief and not yet heard by anyone. `AudioOutput.track()` picks the Track; switching while music plays starts the new one from its beginning, and each renders like the other (intro at once, loop in slices). **Battle in Production** (A minor, 152 BPM), every Battle's: a 6.3 s intro played once as the Battle opens, then a 1:54 loop of sections (A, the original 16-bar theme; B; A with an echoing second voice; an 8-bar breakdown; B again), each backed differently, with crashes and drum fills between sections. On by default, at quiet. The ♪ icon or `m` cycles off → quiet (10%) → medium (20%) → loud (40%) → off; changing level keeps the music's place. (Until session 21 the levels were 25/50/100% and the default off; the user found the quietest too loud.)
- **Effects:** one per Move and Item (named in the content; some Opponents' Moves share one), plus hit, critical and miss sounds, a ratchet and zap when an Automation ticks (`cron`, the rebuild's own), a light `cling` for a press that sets off no other sound (the rebuild's own, session 22), Port scan's `knock` (session 26), the overworld's `bump` (session 29) and `spotted` (session 30, a quick rising blip; so there are 35), a fanfare on a catch, "doom, dooom, doooooom" when somebody faints or the player runs, and thunder with lightning. On by default; toggled with the speaker icon or `s`. They play at 80% (`EFFECTS_VOLUME` in `src/audio/webaudio.ts`; the user found them a bit loud in session 27).
- **The cling** (session 22, the user's request): a press that does something clings: an Action button, choosing a Move or Item (or one refused), PARTY's SHIFT, back from a list, letting a message go or finishing its typing, the Chooser's picks and back, YES/NO, the Menu and Help opening and closing, the Settings (keys, icons, the Menu) and leaving the Title screen or the goodbye card. It stays silent if the press sets off another sound by the end of the next frame (`Game.click()` compares `AudioOutput.effectCount`), so choosing git bisect plays only `bisect`, and letting "A wild BUG appeared" go plays only the `pop`. Cursor moves, hovering and a touch's first tap (which only highlights) don't cling, nor does a press on a greyed-out entry.
- Most sounds start with their Event. A few are cued at the exact frame: hit and critical sounds on impact (the hit-stop), Friday hotfix's explosion when the push goes off (also on a miss), the miss sound after a git bisect commit or a push has flown past, and thunder when a bolt strikes.
- Nothing plays before the Title screen is dismissed. Leaving it creates the audio; a touch counts as a user gesture only when it ends, so audio a tap couldn't start resumes when the finger lifts (`pointerup`, `touchend`).

## Controls

| Key | Touch / mouse | Action |
|---|---|---|
| `↑↓←→` / `hjkl` | hover (mouse) | Move the selection |
| `Enter` / `Space` / `z` | click an entry; tap the highlighted entry (a tap on another one highlights it) or the list's button; tap or click the dialog box | Choose; continue past battle text; held: fast-forward it |
| `Esc` / `Backspace` / `x` | right-click; tap outside the open list | Back to the Actions; at the Actions, `Esc` opens the Menu |
| `1`–`4` | | Choose an entry directly |
| `Esc` (at the Actions, or at the Outcome before the play-again question) | MENU icon | Menu (`Esc` or the icon again closes it) |
| `m` / `s` | ♪ / speaker icon | Music level / sound effects on and off |
| `b` / `w` | Menu | Next Arena / Weather on and off |
| `r` | Menu | New Battle |
| `?` | Menu → HELP | List the keys (Help) |

At the play-again question, back answers NO (see *Flow*); on the goodbye card any key, click or tap goes to the Title screen. In the Chooser, the arrows, Enter, `1`–`4`, back, hover and taps work as in the lists; `m`, `s`, `b` and `w` work as everywhere; there is no Menu or Help.

The browser's context menu is suppressed on the game. URL parameters: `?opponent=ID`, `?responder=ID`, `?overworld` (see below).

## Overworld (experiment)

Session 29, the user's idea: walk around an open office the way Gen 3's overworld does. A throwaway-friendly experiment, hidden behind `?overworld` and reached by nobody else; it may be dropped or grown into the "on-call shift" campaign. Since session 29 the Opponents are loose in it, and meeting one starts its Battle.

- **Flow:** with `?overworld`, the Title screen leads to the Chooser's first step; choosing the Responder (NEXT) walks into the office instead of the Opponent step (`?overworld&responder=ID` skips the Chooser). The office plays its own Track, Open Plan (session 30). The chosen Responder walks. There is no way back but reloading.
- **The office** (`src/overworld/office.ts`): 26×18 tiles of 16×16, a floor plan as a character grid (wall, carpet, a meeting room behind glass, a kitchen with a lino floor) and furniture placed on it, each with a footprint and its lines: desks with screens (terminal, alert, locked, off), a developer, a security engineer and an intern, five potted plants, each with its own line (the user removed twelve more the same session: they blocked the way; their upright-blade and arching-frond looks stay in `furniture.ts` as plant variants `tall` and `fern`), a rack, a printer, a ping-pong table, beanbags, a kitchen (sink, coffee machine, microwave, fridge, water cooler, sofa), and on the wall windows, a kanban board, a clock at 4:55, a 127.0.0.1 poster, the server room door and a whiteboard. Drawn by code (`src/overworld/tiles.ts`, `furniture.ts`); the Responders' walking sprites (`art/tux_walk.ts`, `art/sysadmin_walk.ts`, `art/product_owner_walk.ts`, sheets named `<responder>_walk`: about 16×20, down, up and left, each standing and two steps; right mirrors left; the SysAdmin in his black sweater with the red swirl on his back, the Product Owner in his navy blazer and red lanyard) and the coworkers (`art/coworkers.ts`, each with a two-frame idle) are sprite sheets.
- **Wind:** every plant's leaves sway, bending more the higher they are while the pot stays put, in whole-pixel steps like Gen 3's moving grass and flowers; the sway is a wave rolling across the room from left to right in gusts (`windAt()` in `src/overworld/furniture.ts`), so neighbouring plants move a little out of step.
- **Walking** (`src/scenes/overworld.ts`): a tile per step, 0.25 s (0.125 s running, with back held, like Gen 3's B). A press of a new direction turns on the spot for 0.1 s first and walks on if still held; changing direction mid-walk doesn't stop. Walking into something steps on the spot with a `bump` thud. The camera keeps Tux at the screen's 8th column and 5th row, stopped by the map's edges. Things are drawn back to front by the row they stand on.
- **Reading:** Enter (or Space, `z`) reads what Tux faces; facing the wall reads what hangs on it in that column. A white Gen 3 box types two lines a page with the ▼, at the text-speed Setting; Enter or back shows the rest or goes on; holding fast-forwards as in a Battle, closing the last page too; walking waits until it closes.
- **Opponents in the office** (session 29, the user's idea): the five in play stand on their own tiles as small overworld sprites with a two-frame idle (`art/office_foes.ts`). Each visit (page load) puts them on random free floor (`placeFoes()`, from a random number generator of its own, `officeRng`), at least 3 steps from the start, never where they'd wall anything off: every tile stays reachable and everything readable (`reach()`). Reading one (which turns it to face the player) types its two lines ("Something skitters between your feet." / "It's a BUG!"); when they close the screen flashes white twice and fades to black (0.7 s, Gen 3's wild encounter), and the usual Battle starts against it, with the Responder chosen and Battle in Production from its intro; its intro skips the blinds, since the fade already went to black (session 30). Its Outcome banner says "Back to the office." (Lost keeps "Press R to reboot."), and Enter, `r` or the Menu's NEW BATTLE go back to the office instead of the play-again question (`r` or NEW BATTLE mid-Battle too, as if nothing happened). Back in the office, Open Plan starts again from its beginning, the office fades in from black (0.4 s, session 30) and a line says how it went: Won ("BUG is fixed. Ticket closed.") or Caught ("BUG is filed. It's in the backlog now.") take the Opponent out of the office for the visit; Lost ("Kernel panic. Rebooted at the start.") puts Tux back on the start tile; Fled ("You walked away. BUG is still out there.") leaves both where they were. Every Battle starts fresh.
- **The on-call shift** (session 30): the Responder's HP carries from one office Battle to the next (`responderHp` in `BattleOptions`; stages, statuses, PP and the Bag start fresh), shown in a small status box at the top left (name, HP bar in the battle colours, `HP 87/120`). Lost reboots at the start with full HP; a Battle abandoned with `r` or NEW BATTLE keeps the HP it started with. The coffee machine heals fully: after its two lines a third page, "SYSADMIN is fully caffeinated.", heals with the `restore` sound as it shows (the SysAdmin adds "Coffee goes in, productivity comes out."); at full HP it says "already fully caffeinated." and nothing plays. Since it heals any time, carrying HP over leaves the balance targets alone. When the last Opponent has been Won or Caught and its aftermath line closes, the office fades to black (0.6 s) and the **shift card** shows (`src/scenes/shift-end.ts`): INCIDENT RESOLVED in gold, the shift's time (in the office and in its Battles), each Opponent in the order cleared ("BUG fixed", "HEISENBUG filed") and "Reboots: N  Walked away: N", in silence. Any key, click or tap goes to the Title screen, and on to a fresh office.
- **Spotting** (session 30, like Gen 3's trainers): each Opponent faces a way (random in `placeFoes()`) and sees 4 tiles straight ahead (`SIGHT`), stopped by anything solid. When the player ends a step in that line, or an Opponent's step or turn puts a standing player in it, the player stops, a white "!" bubble pops over the Opponent for 0.5 s with the `spotted` sound, the Opponent walks up to the tile next to the player, the player turns to it, and its lines type, as if read. Not during a dialog, the encounter or the fade in. After a Battle it survives (Lost or Fled) it is calm: it spots the player again only once they have been out of its sight. The office sprites face down, up and left (right mirrors left), with a walking frame (`art/office_foes.ts`).
- **Wandering** (session 30; `WANDER` in `src/scenes/overworld.ts`, from the office's random number generator): the Bug steps or turns every 1–2.5 s; the Heisenbug turns (now and then steps) every 3–6 s and, when the player comes within 3 tiles, blinks away (a dithered fade out, then in, 0.3 s each) to a tile at least 5 from the player, at most once every 8 s; the Fork Bomb steps every 2–4 s, leaving a dithered copy on the tile it left for 2 s (not solid, not readable); the Expired Cert steps every 6–10 s, slowly (0.5 s a tile); the Unpatched Server never moves. A step is legal only onto free floor that isn't the player's tile, the tile the player is stepping into or the start, and that keeps every tile reachable and everything readable (`reach()`); the Opponent holds its new tile from the step's start. Nothing wanders during a dialog, a spotting or the encounter.
- **Coworkers turn to the player** (session 30) while their lines show: the security engineer and the intern (`sec-up`, `sec-left`, `intern-up`, `intern-down` in `art/coworkers.ts`; the intern's own frames face left); the developer never looks up.
- **Touch controls** (session 30; `src/overworld/touchpad.ts`): on touch devices (`(pointer: coarse)` at start, or any touch or pen press) the office shows a translucent D-pad at the bottom left and red A and B buttons at the bottom right, in the framebuffer. A finger on them holds the Command in `Game.held` like a key (sent once on the press): an arm walks, sliding onto another arm turns, A confirms, B goes back and, held, runs; lifting, `pointercancel` or leaving the window lets go, and two fingers work together (the pad and B). `Game.pointerDown`, `pointerMove` and `pointerUp` let the office claim a press on the pad; anything else, a mouse click included, goes on as an ordinary pointer. A Battle or the shift card taking over lets go of any finger still on the pad. Hidden, and claiming nothing, while a dialog shows, during the encounter and while the office fades out to the shift card. `bun tools/preview.ts --overworld --touch [--press right|a|b]` renders it.
- **Pointers:** a tap or click on a tile walks there (the longer axis first, the other when blocked, stopping when stuck); on a solid tile next to Tux it faces and reads it. A tap anywhere goes on in a dialog.
- **Input:** the browser keeps the set of held keys (`Game.held`, from `keydown`/`keyup`, cleared on blur); the other scenes ignore it. `m` and `s`, and the ♪ and speaker icons (top right, on a dark backing), work in the office (session 30); `b`, `w`, `r`, the Menu and Help don't.

## Settings

Sound effects, music level, text speed, Arena (RANDOM or one of the five) and Weather are saved in the browser (`localStorage`, on every change) and restored on the next visit. Anything missing or unreadable falls back to the defaults (effects on, music quiet, text speed mid, a RANDOM Arena, no Weather); if the browser blocks storage, Settings last for the visit only. A visit before session 12 saved the Server room as its Arena (every change saves every Setting), so cycling on with `b` past The Cloud brings RANDOM back.

## Architecture

```
content.ts ─▶ battle.ts ──Events──▶ scenes (title, chooser, battle) ─┬─▶ field            Arena, platforms, sprites, boxes, compositing
 (data)        (rules)                  ▲                   │     ├─ animations      what each Event looks like
model.ts: domain types · rng.ts         │                   │     ├─ move-animations Move animations, a table by Move id
                                  input.ts, picking.ts      │     ├─ finales         what each Outcome's Finale looks like
                                   (keys, pointer, lists)   │     ├─ effects         particles, floating text, shake
                                                            │     ├─ marks           Status marks
                                                            │     ├─ props           what Move animations draw
                                                            │     └─ arenas          backdrops, Weather
                                                            ├─▶ menu       dialog box, Action buttons, lists; game-menu: the Menu
                                                            └─▶ audio      synth ─▶ sfx, music ─▶ Web Audio output
framebuffer.ts · draw.ts (shapes, blits, fonts) · palette.ts · sprites.ts (sheets) ─▶ main.ts (game loop, canvas, scaling)
```

- `battle.ts`: the rules. Synchronous and free of UI. Resolves a whole Turn and returns Events with snapshots ([ADR 0001](adr/0001-battle-emits-event-snapshots.md)). Events name the side (`RESPONDER` or `OPPONENT`), never a Combatant's name.
- The Battle scene replays a Turn's Events as scripts (`src/script.ts`). The animations get an `AnimationContext` (the Field, audio, idle clock, hit-stop, and the pending strike of a Move whose projectile waits for the next Event), not the scene.
- Content ids are typed (`CombatantId`, `MoveId`, `ItemId`) through the model, so a Combatant without a sprite sheet, art or idle, or a misspelt Move id, fails to compile.
- The game loop runs on `requestAnimationFrame` and passes elapsed seconds to the current scene. Scenes can also be stepped by a test or tool with a fake clock, without a browser.
- Audio sits behind a small output interface; tests and tools use a silent one.
- Input maps keys, mouse and touch to game actions in 240×160 coordinates; `picking.ts` holds the list-picking rules both the Battle and the Chooser use.

## Hosting

- The repo is public on GitHub, `martinlillebo/tuxbattle`, under GPL-3.0-or-later (session 20, the user's pick). Third-party parts keep their own terms: monogram (CC0) and the Debian swirl (Debian Open Use Logo licence).
- GitHub Pages serves the build at https://martinlillebo.github.io/tuxbattle/, a project site beside the user's blog (`martinlillebo/blogg`, at `/blogg/`). The blog links to the game or embeds it in an iframe; it never carries a copy of the build.
- `.github/workflows/pages.yml` runs on every push to `main`: Bun (pinned to the local version), `bun install --frozen-lockfile`, `bun run check`, then deploys `dist/`. A red check deploys nothing, so the live site stays on the last green push.
- The Pages source in the repo's settings is "GitHub Actions".
- **Link previews** (session 23): `index.html` carries a description, Open Graph tags and `twitter:card` (`summary_large_image`), and a favicon: Tux's face, 32×32 pixels of his `rest` frame at 2× (`public/favicon.png`, bundled with a hashed name). The preview image is a Battle screenshot at 5× (1200×800: Tux against the Unpatched Server after git bisect, `public/og.png`; until session 26 against DNS), copied unhashed into `dist/` by the build, since Open Graph wants an absolute URL: `og:url` and `og:image` name `https://martinlillebo.github.io/tuxbattle/`, so a move to another domain must change them (the rest of the build stays relative). `bun tools/link-preview.ts` regenerates both images.

## Quality

- `bun run check` is the single check: Biome (lint and format), `tsc` (strict), `bun test`, and the build (into a cleared `dist/`). A git pre-commit hook (`.githooks/`, via `core.hooksPath`) runs it on every commit, and GitHub Actions runs it again on every push to `main` before deploying (see *Hosting*).
- `bun run smoke [OUT.png]`: serves `dist/` under a sub-path, opens it in the installed Chromium, fails on any page error or failed request (the favicon and `og.png` are fetched explicitly), and saves screenshots of the Title screen and (as `OUT-battle.png`) of the screen after Enter. Run `bun run build` first.
- `bun tools/balance.ts [battles] [responder-id or opponent-id …]`: win rates per Responder, Opponent and strategy, for the balance targets.
- `bun tools/sprites.ts`: regenerates every sprite sheet in `src/sprites/` and `sheets.json` from the grids in `art/` (listed in `art/index.ts`). A test fails if they're out of date.
- `bun tools/frames.ts NAME OUT.png [--zoom N] [--only a,b]`: renders a sheet's frames from `art/` side by side on a dark and a light background, for judging art.
- `bun tools/preview.ts OUT.png [--keys "1 4 wait @0.5"] [--opponent ID] [--responder ID] [--seed N] [--zoom N] [--title] [--chooser] [--sheet NAME=PATH]`: renders the framebuffer to a PNG headless, without a browser. `--chooser` starts at the Chooser (keys then pick in it); `--overworld` starts in the office (`--seed` also places its Opponents), where `+right` holds a key and `-right` lets it go, and `--map` renders the whole office; otherwise the Battle is `--responder` (Tux by default) against `--opponent` and its intro plays first; `wait` plays on until the player has to choose, `@0.5` plays on for half a second. `--sheet tux=art/tux-hand` swaps in a candidate sheet (`PATH.png` plus its layout in `PATH.json`), for comparing art. Byte-comparing renders before and after (`cmp`) is how refactors prove they changed no pixel.
- Tests to carry over as behaviour: the reference's `test_battle.py` (rules), `test_content.py`, the pure parts of `test_sound.py` and `test_graphics.py`, and the flows in `test_app.py`.

## Status

Updated with every change. Last updated 2026-12-10, in session 30. What earlier sessions did and settled is in [HISTORY.md](HISTORY.md).

| Area | Status |
|---|---|
| Decisions for the rebuild, glossary, ADRs 0001–0005, spec | Done |
| Toolchain: Bun, `tsc`, Biome, `bun test`, build, pre-commit hook, browser smoke test; a 240×160 framebuffer on a scaled canvas | Done |
| The slice (session 2): rules, content, balance tool, drawing and fonts, preview tool, game loop, Title screen, intro, menus, typed text, Turn replay, Outcome, input, icons, synthesiser and music | Done |
| Art: every sheet hand-pixelled (ADR 0005), each Combatant with its own idle | Done (sessions 3–6) |
| Parity: every Arena and Weather, Moods, low-HP alarm, Status marks, every Event animation and effect, git bisect and Friday hotfix animations, Finales, Menu, Help, saved Settings, all 30 sound effects | Done (sessions 7–10): `src/arenas/`, `src/marks.ts`, `src/effects.ts`, `src/animations.ts`, `src/move-animations.ts`, `src/finales.ts`, `src/game-menu.ts`, `src/settings.ts` |
| Chooser: the Responder and the Opponent (or RANDOM) before every Battle; the Responder as a concept in content, rules and UI | Done (session 11): `src/scenes/chooser.ts` |
| Phone playtest and its fixes: two-tap picking on touch with NEXT/FIGHT!/USE/SHIFT buttons, the Menu, a RANDOM Arena by default, a Help line for phones | Done (session 12), accepted on the phone (Firefox on Android). Chrome and Safari stay untested: the user is fine with that |
| Move animations for Patch (a diff hunk) and CIS Hardening (a checklist card); per-Responder Bags; audio resumes on `pointerup`/`touchend` | Done (session 13); the animations accepted by the user in session 15; the audio resume untested on Chrome for Android and Safari on iOS |
| Refactor: Battle scene split, typed content ids, sprite-sync test, shared picking, palette, music loop in slices, `dist/` cleared before builds | Done (session 14), no behaviour or pixel change |
| SysAdmin, the second Responder: Moves, its own Bag, a back-view sprite seated at a laptop in a black sweater with a Debian swirl, Move animations | Done (sessions 15–19): rules (kill -9 ignores Evasion, Automation), content, in the Chooser, balanced with matchups; the four Move animations (session 16); the sprite seated at a laptop with a steaming mug, a padded chair back and typing bursts, and attacks that leap forward with a tilt (session 18); the blurb, the Automation tick's own animation, legs, and a Coffee he drinks (session 19). Accepted by the user after a playtest in session 19 |
| Play-again question (YES/NO after the Outcome) and the goodbye card; "LOPS" dropped from text and docs | Done (session 17): `src/scenes/goodbye.ts`, `drawYesNo` in `src/menu.ts` |
| Hosting | Done (session 20): public repo `martinlillebo/tuxbattle` (GPL-3.0-or-later), deployed by `.github/workflows/pages.yml` to https://martinlillebo.github.io/tuxbattle/, checked live in Chromium. Not yet linked from the blog |
| Music on by default, at a quieter quiet (levels 10/20/40%, were 25/50/100%) | Done (session 21) |
| Sound effects 20% quieter | Done (session 27), not yet heard by the user |
| The SysAdmin's worried neck shortened; the Server room's LEDs flash Debian red at low HP, also after the Outcome banner | Done (session 27), judged from renders |
| The Cryptominer feeds the Unpatched Server what it mines; drain 4% → 2%, server Attack 60 → 62 to keep the balance targets | Done (session 27), not yet seen in play |
| Move animation for Phishing; Item animations for VM Snapshot, Playbook and etckeeper | Done (session 21), accepted by the user from renders and deployed; not yet seen in play: `src/move-animations.ts`, `src/item-animations.ts`, `src/item-props.ts` |
| A light `cling` for presses that set off no other sound | Done (session 22), not yet heard by the user: `cling` in `src/audio/sfx.ts`, `Game.click()` in `src/game.ts`, called from the scenes |
| Link previews: description, Open Graph tags with a screenshot, a favicon of Tux's face | Done (session 23), checked by the smoke test; not yet seen in a real chat preview: `index.html`, `public/`, `tools/link-preview.ts` |
| Move animations for Fork, Observer effect, Midnight UTC and It's always DNS; `$`, `*`, `~` and `'` in the tiny font | Done (session 23), judged from renders only; not yet seen by the user: `src/move-animations.ts`, `src/opponent-props.ts` |
| Move animations for the Fork Bomb's Load average, Resource exhaustion and Swap storm | Done (session 26), judged from renders only: `src/move-animations.ts`, `src/opponent-props.ts` |
| Move animations for the last eight Opponent Moves without one: Prompt injection, Configuration drift, Cannot reproduce, Race condition, Flaky test, Untrusted, Self-signed, Handshake failure; `_` in the tiny font. Every Move in play now has its own animation (the retired DNS's other three don't) | Done (session 28), judged from renders only; not yet seen in play: `src/move-animations.ts`, `src/opponent-props.ts`, `src/draw.ts` |
| The Unpatched Server, the new boss, and DNS retired (kept in the code, out of play): content, the Cryptominer rule (`MINE` tag, a coin mark), a beige-tower sprite with an HDD/fan idle, animations for all four Moves and the tick, long names in the 3×5 font, balance (Tux in DNS's old targets; easy for the SysAdmin and the Product Owner) | Done (session 26), designed with the user; the sprite and animations judged from renders only, not yet seen in play: `src/content.ts`, `src/battle.ts`, `src/model.ts`, `art/unpatched_server.ts`, `src/move-animations.ts`, `src/opponent-props.ts`, `src/marks.ts`, `src/animations.ts`, `src/draw.ts` (`drawName`) |
| Overworld experiment behind `?overworld`: an open office to walk around and read, walking sprites for all three Responders, three coworkers, a `bump` sound, held keys; the five Opponents loose in it at random spots, each starting its Battle and coming back to the office after; plants swaying in the wind | Done (session 29) as an experiment, judged from renders and tests only; not yet played by the user: `src/overworld/`, `src/scenes/overworld.ts`, `src/game.ts` (`startOfficeBattle`, `backToOffice`), `art/*_walk.ts`, `art/coworkers.ts`, `art/office_foes.ts`, `tests/overworld.test.ts` |
| Faster battle text: a text-speed Setting (slow, mid, fast) in the Menu; holding confirm or a pointer types 4× faster and goes on after 0.3 s | Done (session 30), for everyone; not yet playtested: `src/settings.ts`, `src/game-menu.ts`, `src/game.ts`, `src/menu.ts`, `src/main.ts`, `src/scenes/battle.ts`, `src/scenes/overworld.ts`, `tests/text-speed.test.ts` |
| Overworld: the office fades in after a Battle, and an office Battle's intro skips the blinds; sprites of the office Opponents facing up and left (with walking frames) and of the security engineer and the intern facing up, left and down | Done (session 30), judged from renders and tests: `src/scenes/overworld.ts`, `src/scenes/battle.ts`, `art/office_foes.ts`, `art/coworkers.ts` |
| Weighted Opponent AI: each Opponent but the Bug favours its signature Move when it fits; the Heisenbug's Attack 72 → 74 | Done (session 30), balance from the tool; not yet playtested: `src/battle.ts` (`SIGNATURE_WEIGHTS`), `src/rng.ts` (`weighted`), `src/content.ts` |
| Overworld: Opponents spot the player like trainers and walk up, wander in character (the Heisenbug blinks away, the Fork Bomb leaves copies), and two coworkers turn to the player while talking; a `spotted` sound | Done (session 30), judged from renders and tests; not yet played: `src/scenes/overworld.ts`, `src/overworld/office.ts`, `src/audio/sfx.ts`, `tests/office-foes.test.ts` |
| Office music: Open Plan, a second Track, switched by `AudioOutput.track()`; `m`, `s` and the ♪ and speaker icons in the office | Done (session 30); the Track is not yet heard by anyone: `src/audio/music.ts` (`OPEN_PLAN`), `src/audio/output.ts`, `src/audio/webaudio.ts`, `src/game.ts`, `src/scenes/overworld.ts` |
| The on-call shift in the office: HP carried between office Battles, a status box, the coffee machine heals, the INCIDENT RESOLVED shift card after the fifth Opponent | Done (session 30), judged from renders and tests; not yet played: `src/scenes/overworld.ts`, `src/scenes/shift-end.ts`, `src/game.ts`, `src/battle.ts` (`responderHp`) |
| Office touch controls: a D-pad and A/B buttons on touch devices, multi-touch, held like keys | Done (session 30), judged from renders and tests; not yet tried on a phone: `src/overworld/touchpad.ts`, `src/game.ts`, `src/main.ts`, `src/scenes/overworld.ts` |
| Product Owner, the third Responder (v1): content, Out of scope and two-stage Moves, sent-out lines per Responder, the `OOS` tag and sticky-note mark, balance, a sprite at a Kanban board, animations for Set up a meeting and Out of scope | Done as a v1 (session 24), built while the user was away: judged from renders and the balance tool only, not yet played or seen by the user. `src/content.ts`, `src/battle.ts`, `src/model.ts`, `art/product_owner.ts`, `src/move-animations.ts`, `src/props.ts`, `tools/balance.ts` |
| The Product Owner's sprite hand-pixelled (a three-quarter back view, the board redrawn); Move animations for Reprioritise (a ticket ticking to P0) and Escalate (an org chart whose CTO box flies at the Opponent); Item animations for Team pizza and Retro; a shorter Set up a meeting line | Done (session 25). The user saw the sprite and the Move animations in play (Escalate's envelope became the CTO box after that); the Item animations are judged from renders only: `art/product_owner.ts`, `src/move-animations.ts`, `src/props.ts`, `src/item-animations.ts`, `src/item-props.ts` |

### Next up

Run `bun run dev` and open the printed URL, or `bun run build` and serve `dist/`. Nothing is half-done in code.

1. **After Hosting** (see *Hosting*):
   - Link the game from the blog: a Play button (a Hugo shortcode, since Markdown blocks raw HTML) and maybe an iframe, sized in multiples of 240×160. That work belongs in a session in `~/repos/blogg`, whose owner commits himself. A root-relative `/tuxbattle/` link works there today, since both sites share `martinlillebo.github.io`.
   - The planned domain `martinlillebo.no`: if it goes on a user site (`blogg` renamed to `martinlillebo.github.io`), this game appears at `martinlillebo.no/tuxbattle/`; only the link-preview tags' absolute URLs in `index.html` change (see *Hosting*). A subdomain would need a `CNAME` in `dist/` too.
   - Check the link preview once deployed: paste the URL into a chat (Signal, Slack, Discord) or an Open Graph debugger.
   - Playtest the live site on iOS Safari and Chrome for Android (audio resume is untested there; music is on by default since session 21, so it matters more).
2. Play session 21's and session 23's animations in a real Battle (Phishing against the Bug, and each other Opponent's signature: Fork, Observer effect, Midnight UTC, It's always DNS; the VM Snapshot and Playbook as Tux; etckeeper as the SysAdmin) and note anything off. Open points from session 23's renders: the eight Fork copies crowd each other a little; the DNS haiku card covers the Responder's body (not checked over the SysAdmin). Listen to session 22's `cling` too: its loudness and pitch are untested by ear (it peaks at 0.25, about a third of `hit`).
3. The **Backlog** (below).

**Next up 0: the overworld TODO list** (session 29; the user picked these from the controller's gameplay-feel suggestions; all built in session 30, none played by the user yet). Items 8 and 10 apply to every Battle and are live; the rest lives behind `?overworld` until the user decides to ship it. **Next: the user plays it all**: hold Enter through battle text and try TEXT SPEED; fight each Opponent and see whether the weighted AI feels smarter; walk the office (`?overworld`) into Opponents' sight lines, watch them wander, finish a shift, listen to Open Plan (composed from a brief, heard by nobody), and try the touch pad on a phone. Suggested order: 8, 4, 1, 2, 3, 5, 6, 7, 10. Files are the overworld's (`src/scenes/overworld.ts`, `src/overworld/office.ts`, `src/overworld/furniture.ts`, `src/game.ts`, `tests/overworld.test.ts`) unless named.

1. ~~**Opponents spot you, like trainers.**~~ Done in session 30 (see *Overworld*).
2. ~~**Opponents wander.**~~ Done in session 30 (see *Overworld*).
3. ~~**An on-call shift to finish.**~~ Done in session 30 (see *Overworld*).
4. ~~**Smoother hand-offs.**~~ Done in session 30 (see *Opponents in the office*).
5. ~~**Office music.**~~ Done in session 30 (see *Sound*); the user should listen to Open Plan and judge it.
6. ~~**Coworkers face you when you talk to them.**~~ Done in session 30 (see *Overworld*).
7. ~~**Touch controls.**~~ Done in session 30 (see *Overworld*); untested on a real phone.
8. ~~**Faster battle text.**~~ Done in session 30 (see *Flow*), live for everyone; not yet playtested.
10. ~~**Smarter Opponents.**~~ Done in session 30 (see *Rules* and *Balance targets*), for every Battle; not yet playtested.

Other open questions for the overworld: keep it at all, and when to ship it without the flag. Rough edges from the renders: the security engineer's crossed arms and blink are subtle, and his left-facing profile (session 30) is cramped; the touch pad is not yet rendered over the map's dark border; the `spotted` sound and Open Plan are unheard; the left-facing Tux's second step mirrors 1 px wider, the glass corner at (17, 8) is blocky, the Product Owner's side-view collar reads a bit like a scarf, and an Opponent standing just above a desk looks as if it stood on it.

**Next up 0a: the user plays the Unpatched Server** (session 26): its sprite in play, the four Move animations, the coin mark and the tick, the tiny-font name in the status box and the Chooser, and whether it feels like a boss (balance is from the tool only). Also the Fork Bomb's three new animations (Swap storm's cloud covers the Responder's head), and session 28's eight (the Bug's, the Heisenbug's and the Expired Cert's other Moves; the cards beside the Responder cover most of its body, and the Race condition copy's lunge is only judged from stills).

**Next up 0b: the user reviews the Product Owner v1** (session 24, built while he was away). Play him against each Opponent (`?responder=product_owner`). Things for him to judge:
- **Reprioritise** lowers Defense, not Attack (it had the same effect as Set up a meeting).
- Both stage Moves change **two stages**, and Set up a meeting ignores Evasion.
- The **sprite** (hand-pixelled in session 25; 22 colours; worried frames seen only on the frames sheet).
- The four **Move animations** (Reprioritise and Escalate added in session 25) and the `WONTFIX` float.
- Five Bug Trackers make catching his usual win.
- **Not built:** the Outlook-reminder Lost Finale ("Postmortem, 09:00. Organiser: you."), offered in session 24. The other session 24 suggestions (Assign to team, Not a bug, Pivot, Stakeholder sync, Per my last email) were dropped by the user's pick of four Moves.

Accepted as they are (the user's call, session 19; don't raise them again): the SysAdmin's faint steam on light skies, his palette of about 21 colours (over the art direction's 16), Confused marks over him unchecked in a render, and a Coffee's espresso sparkles that barely show on dark Arenas.

**Known rough edges:** Move animations assume the side that uses them today: the Responder's on the Opponent side, or Phishing and the session 23 Opponent animations on the Responder side, would misplace their props: a missed bolt (kill -9, git bisect) would stop short instead of flying past, and the terminal props' fixed tops aren't checked against the boxes. Tests: `headlessGame()` seeds the office's random number generator (session 30, after a flaky run: wandering Opponents made unseeded tests differ); the Game's own `rng` and `arenaRng` stay unseeded there unless a test passes them. Balance was tuned by changing `COMBATANTS.sysadmin`, `MOVES` and `BAGS` in memory from a scratch script around `simulate()` in `tools/balance.ts` (not kept); re-tune the same way. Not done in session 14, on purpose: inlining the sprites into the bundle (Bun 1.4.5's `dataurl` and `base64` loaders emit empty strings, and it would save only one parallel round trip) and packing monogram (it saves under 0.5 KB after compression).

Where things live for the Arenas: one file per Arena in `src/arenas/`, the shared interface and helpers in `src/arenas/common.ts`, the cycle order in `src/arenas/index.ts`. An Arena draws its backdrop and moving details (`draw`), its platforms (`platform`, per side), optional Weather in front of the Combatants (`front`), and can cue a sound (`cue`, The Cloud's thunder), which the scenes play. To preview one, cycle with `b` and toggle Weather with `w`, then wait out the Toast: `bun tools/preview.ts OUT.png --keys "b b b w @2.1"`.

Adding art (more Combatants, Move props): write `art/<id>.ts` like `art/bug.ts` (one BASE grid, palette legend, non-overlapping patches per pose and Mood; frame names `rest`, `blink`, the idle pose, each also with `worried-` and `gloat-`), look at it with `bun tools/frames.ts <id> OUT.png --zoom 8` and `--zoom 2`, list it in `art/index.ts`, add its PNG to `URLS` in `src/sprites.ts`, give it an idle in `IDLES` (`src/field.ts`), and run `bun tools/sprites.ts`. For a new Combatant, `tsc` points at every place that is still missing. Subagents draw one art file each ([`WORKFLOW.md`](WORKFLOW.md)); the controller wires the sheet in.

Adding a Move animation: an entry in `MOVE_ANIMATIONS` (`src/move-animations.ts`), keyed by Move id; props it draws go in `src/props.ts`. Moves without an entry lunge (if aimed at the target) or hop. Item animations work the same way: `ITEM_ANIMATIONS` in `src/item-animations.ts`, props in `src/item-props.ts`.

Adding a Responder (SysAdmin, Tech Lead, …): an entry in `RESPONDER_DATA` (`src/content.ts`; name, Level up to 6 characters, blurb, stats, four Moves, its Bag as Item counts in menu order; new Moves in `MOVE_DATA` and new Items in `ITEM_DATA`, with sounds); art facing the Opponent's side (Tux from the front, the SysAdmin from behind; frames `rest`, `blink`, its idle pose, `worried-` variants; no `gloat-`), wired in as above; balance strategies for it in `tools/balance.ts` (today's strategies name Tux's Moves and Items) and its own target table here. Rules, the Bag, the Chooser and the battle text already take any Responder. The SysAdmin's sketch is under *Responders*.

Settled with the user in session 1, so don't ask again:

- **Why:** share the game with friends as a link (later on the user's homepage) and get better graphics. Leaving the terminal fixes both; leaving Python was the user's choice.
- **Medium:** a browser game in TypeScript drawing into a 240×160 software framebuffer, no engine ([ADR 0002](adr/0002-browser-game-with-software-framebuffer.md)). Real pixels with any colour, a real pixel font, integer scaling. Fewer pixels than the zoomed-out terminal, on purpose.
- **Port the idea, not the code:** rebuild from this spec, not by translating the reference.
- **Sprites** are image files; everything else is drawn by code ([ADR 0004](adr/0004-combatant-sprites-are-image-files.md)). Slice sprites are placeholders; the art direction comes after the slice.
- **Sound:** our synthesiser, in the browser ([ADR 0003](adr/0003-sound-synthesised-in-the-browser.md)). Only Battle in Production as it is now; the user found the other two Tracks bad. (Session 30 added Open Plan for the overworld, from its TODO list.)
- **Font:** monogram (CC0, confirmed on its itch.io page) with a Gen 3 drop shadow, plus our own 3×5 font.
- **Timing:** 60 fps, animations in seconds, an instant mode for tests.
- **Content:** a typed `content.ts`, carried over unchanged, including the session 4–5 calls the user never explicitly signed off (Move names, Levels, per-Opponent targets, short status tags).
- **Title screen** (it also unlocks audio). Effects on and music off by default (changed in session 21: music on, at quiet).
- **Phones:** playable by touch, landscape, with a rotate hint in portrait. No other phone-specific layout.
- **Branding:** the game is Tuxbattle; the menu label is PARTY, and neither the game, its code nor its docs name the franchise it's styled after (session 20); "retro handheld-style" or "Gen 3-style" describe it.
- **Terminal features:** `--low-res` dropped; `?opponent=ID` replaces `--opponent`; the footer becomes Help; `q` dropped; right-click goes back; toasts and the kernel panic stay; Settings are saved.
- **START menu** for Arena, Weather, Music, Sound, New Battle and Help; the ♪ and speaker icons stay; the keys stay as shortcuts.
- **Balance:** seeded random numbers, the target ranges as the acceptance test, tuning if needed, `tools/balance.ts`.
- **Hosting:** none yet. The build is static and works from any sub-path and in an iframe.
- **Toolchain:** Bun (installed in `~/.bun`), `tsc`, Biome, Playwright with the system Chromium.
- **Vertical slice first** (the Status table's slice rows), then the user plays it and picks the art direction, then parity.

Monogram is in `src/fonts/` (the bitmap JSON from <https://gitlab.com/datagoblin/monogram>, with its CC0 note).

### Backlog

- More Responders (the user's plan): roles such as SysAdmin and Tech Lead. Suggested in session 24 (not chosen yet): a **Vibe Coder** (Level `10x`; fast and fragile; Ask the agent, a random outcome: a big hit, a heal, confusing himself or nothing; Accept all, `git commit -n` (Attack up, Defense down), `git reset --hard` (heal); Bag: Fresh chat, Touch grass, Bug Tracker; from behind on a beanbag with headphones). The Chooser has six rows and doesn't scroll: four Responders fit, but `1`–`4` reach only the first four. Earlier ideas: Ferris (Rust), Go Gopher, Puffy (OpenBSD), Beastie (BSD), Moby Dock (Docker), Phippy (Kubernetes).
- A Tux back sprite (Gen 3 convention; the user's call, since Tux's face is his charm). (Every Item has its own animation since session 21.)
- More Opponents: Race Condition, Zombie Process, Technical Debt, each with a signature Move animation (every Opponent has one since session 23).
- Types and effectiveness; a meaningful Speed stat. (A weighted Opponent AI came in session 30.)
- An "on-call shift" campaign of several Battles: a first version is in the overworld since session 30.
- Desktop builds (Tauri), if a link isn't enough.
