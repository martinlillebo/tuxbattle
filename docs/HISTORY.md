# Tuxbattle: history

What earlier sessions did and settled. The live state is in [SPEC.md](SPEC.md) (Status, Next up); look here only for the why behind something already built.

## Sessions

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
- **Session 14 (2026-12-04):** a refactor for easier development and a faster site, no behaviour change: `dist/` cleared before every build; the music loop renders in 8 ms slices; the Battle scene split into `src/animations.ts`, `src/move-animations.ts` (a table by Move id) and `playFinale()` in `src/finales.ts`; content ids typed through the model, sprites and idles; a test that `src/sprites/` matches `art/`; list picking shared by the Battle and the Chooser (`src/picking.ts`); `src/palette.ts`; this file split off the SPEC.
- **Session 15 (2026-12-04):** the user accepted session 13's Patch and CIS Hardening animations; the old `git stash` was dropped. Built the SysAdmin, the second Responder: its Moves were redesigned with the user (kill -9 ignores Evasion; systemctl restart; Ad-hoc fix; Automate, which sets up an Automation, a new rule, reviewed by a fresh-context reviewer), Coffee and etckeeper, a back-view sprite (by a subagent, two rounds), the sip idle, a gear Status mark and `CRON` tag, strategies per Responder in `tools/balance.ts`, and matchup-based balance (the user's call). Lists widened to 17 characters because the user kept the name `systemctl restart`; the blurb is a placeholder at the user's request.
- **Session 16 (2026-12-04):** reviewed the task list with the user (suggested order: sprite, blurb, the Automation tick's animation, a playtest, then Hosting; the user didn't reorder it). Redrew the SysAdmin at the user's request (by a subagent, two rounds): turned three-quarters to his right, a black crew-neck sweater with the Debian swirl (now round) and brown hair instead of the hoodie, the mug in his right hand; then, also at the user's request, held by its handle, with the sip raising the forearm in front of the chest (done here). The user accepted four Move animation concepts for the SysAdmin, built by a subagent: a `kill -9` strip with a crosshair lock-on and signal bolt, a `PROD` service card stepping to active, a vi pane typing `:wq!`, and a crontab strip launching the gear.

- **Session 17 (2026-12-04):** dropped "LOPS" everywhere at the user's request: battle text says "you", the intro "Go! TUX!", docs "the player" (done here). Built the play-again question after the Outcome (a Gen 3 YES/NO box; YES opens the Chooser, NO the goodbye card, any key there the Title screen), by a subagent, reviewed by a fresh-context reviewer; `r` and NEW BATTLE skip it (the user's call). Brainstormed and settled a seated SysAdmin at a laptop (see the SPEC's *Responders*); not drawn yet.
- **Session 18 (2026-12-05):** drew the seated SysAdmin (by a subagent, four rounds): an office chair on casters, a desk, a laptop with a green terminal (red when worried), a steaming mug with a handle; the user asked for a padded chair back over his lower back (it may cover the bottom fifth of the swirl) and a hand on the keyboard. The idle no longer bobs: the steam cycles and he types in irregular bursts. His two attacks leap 45° forward with a tilt instead of hopping straight up (the user's call; restart and Automate still hop), using a new nearest-neighbour rotation. `tools/preview.ts` takes `--responder`.
- **Session 19 (2026-12-05):** finished the SysAdmin with the user's playtest. The blurb ("Has root. Kills what hangs, and automates the rest.", the user's pick of four). The Automation tick got its own animation (the user's pick of three concepts): the gear swells and spins up, then a cyan zap, with no hit-stop and a new `cron` sound (31 effects now); a fresh-context reviewer found no blockers and its test suggestions went in. The playtest accepted the seated sprite, the leap, the four Move animations and the tick, and kept Tux alone on the Title screen. At the user's request (art by a subagent, four rounds): legs and shoes below the chair, the forearm over the desk edge, the mug's handle toward him, and a Coffee he drinks by the handle (`sip1`, `sip2`, held through a new `ActorView.pose`) with coffee-coloured sparkles; the Coffee's line is now "Coffee goes in, productivity comes out" (the user's). The user waved off the remaining small points (faint steam, palette size, untested Confused marks over him, faint espresso sparkles).
- **Session 20 (2026-12-05):** Hosting: the repo went public as `martinlillebo/tuxbattle` (GPL-3.0-or-later) with a check-and-deploy workflow to GitHub Pages; the game is described as retro handheld-style, naming no franchise.
- **Session 21 (2026-12-06):** music on by default at quiet, and every level lowered (10/20/40%, were 25/50/100%): the user found the old quietest too loud. Item animations got a table like Moves (`src/item-animations.ts`). From Backlog item "Move animations", the user picked three of seven concepts: Phishing (an URGENT envelope on a fishing line), VM Snapshot (viewfinder, shutter, rewind strip, ghost frames via `ActorView.ghosts`), Playbook (a PLAY RECAP card) and etckeeper (HEAD steps back past drift; one pick with the Playbook); built by two parallel subagents in one fix round each, reviewed by a fresh-context reviewer (no blockers), accepted by the user from renders and deployed. Phishing's miss is covered by a test only; no seed tried produced one.
- **Session 22 (2026-12-07):** a light `cling` for presses that set off no other sound (the user's request; `Game.click()`).
- **Session 23 (2026-12-07):** a round the user left to the controller, without supervision: the terminal props' `$`, `*` and `~` moved into the tiny font (pixel-identical renders); link previews (description, Open Graph with a 5× screenshot, a favicon of Tux's face, `tools/link-preview.ts`; the smoke test fetches both images); Move animations for the other four Opponents' signatures from session 21's concepts (Fork, Observer effect, Midnight UTC, It's always DNS), by a subagent in one fix round, the last fixes (the Fork fan, the Heisenbug's blink direction) done here.
- **Session 24 (2026-12-07):** suggestions for an Unpatched Server Opponent, a Vibe Coder Responder and a Product Owner Responder (recorded in the Backlog). The user picked the Product Owner's Moves (Set up a meeting, with his own flavour line; Reprioritise; Escalate; Out of scope) and asked for a v1 while away. Built here: the rules (Out of scope, Moves that change two stages, a sent-out line per Responder), content, balance (one-stage Moves lost to spamming Escalate, so two), the `OOS` tag and sticky-note mark; the sprite and two Move animations by subagents. Rules reviewed by a fresh-context reviewer; its findings fixed (Set up a meeting ignores Evasion; more tests).
- **Session 25 (2026-12-07):** the user asked for better graphics on the Product Owner and animations for all four Moves. He kept the Kanban-board concept and the two existing animations, and picked Reprioritise's P3-to-P0 ticket with a siren and Escalate's MGR/VP/CTO org chart with a reply-all envelope (each from three concepts). A subagent hand-pixelled the sprite in two rounds; the controller redrew the head (ear, jaw, nose tip). Out of scope's ticket stayed right of the board: over the board, it covered his head. After playing it, the user couldn't tell what Escalate's red envelope was, so the lit CTO box itself now flies at the Opponent; he asked for Team pizza and Retro animations (built by a subagent in two rounds) and shortened Set up a meeting's line.

## Settled along the way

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

## Old Next up notes

**Session 12** ran the phone playtest and built its fixes (see the Status row); the user accepted them on the phone. The agreed order from here: **Hosting** (the user picks a host; the build is static), then the **SysAdmin** (see Session 11 below), then animations for Patch and CIS Hardening (done in session 13), then the rest of the Backlog.

**Session 11** added the Chooser and the Responder concept, and sketched the SysAdmin (nothing half-done in code). The user accepted the Chooser as built. Next: build the SysAdmin. Start by revisiting the Moves with the user (they asked to), then the rest of the sketch under *Responders* (Bag, stats, the back view) and its open points; then, in this order: content, art (`art/sysadmin.ts`, a subagent), idle, balance strategies and targets (per-Responder Bags were built in session 13). See *Adding a Responder* below.
