# Glossary

Tuxbattle: a retro handheld-style battle played in the browser, Tux against trouble in production.

**Player**: The human at the keyboard or screen. Commands the Responder during a Battle. In-game text addresses the player as "you" ("You used a Coffee!").

**Responder**: The Combatant the player sends out: the one on call for the incident. The player chooses one before each Battle: Tux, the SysAdmin or the Product Owner; more roles, such as a Tech Lead, are planned.

**Tux**: The Linux penguin, the first Responder, and the face of Tuxbattle (the Title screen shows him whichever Responder the player picks).

**Product Owner**: The third Responder: he doesn't fix things, he books meetings, reprioritises, escalates and declares things out of scope.

**Opponent**: The Combatant the Responder faces in a Battle: trouble in production. The player chooses one (or RANDOM) before each Battle. Always computer-controlled. Every Combatant is either a Responder or an Opponent.

**Bug**: One of the Opponents, a living green software bug. The others: **Heisenbug** (evasive), **Fork Bomb** (fast, grows stronger), **Expired Cert** (a wall that weakens the Responder) and **Unpatched Server** (the boss, drawn bigger: a beige tower that plants a Cryptominer). **DNS**, the boss until session 26, is retired.

**Retired**: An Opponent taken out of play: its content, art and animations stay in the code, but no Battle, Chooser or URL reaches it (`retired` in `src/content.ts`). DNS is the only one.

**Combatant**: Either side in a Battle (the Responder or the Opponent). Has HP, Attack, Defense and Speed.

**Party**: The Combatants the player has in a Battle. For now it holds only the chosen Responder, so there is no switching.

**Battle**: A one-on-one, turn-based fight between the Responder and an Opponent. It ends with an Outcome.

**Title screen**: The PRESS START screen shown before the first Battle of a visit, and again after the goodbye card.

**Goodbye card**: The screen shown when the player answers NO to "Do you wish to play again?" after a Battle: a thank-you over the darkened Arena. Any key leads back to the Title screen.

**Chooser**: The screens before each Battle where the player picks the Responder, then the Opponent.

**Action**: What the player chooses each Turn: Fight (use a Move), Bag (use an Item), Party (look at the Party) or Run. Only Fight and Bag take a Turn; Run ends the Battle.

**Turn**: The player picks an Action and the Opponent picks a Move. Items are used before Moves. Otherwise the faster Combatant acts first.

**Move**: An action a Combatant chooses on its Turn. Moves can deal damage, heal, change a stage, or confuse.

**PP**: The number of uses left for a limited Move. Only Patch and CIS Hardening have PP.

**Item**: A consumable in the player's Bag. Tux's: VM Snapshot (restores HP), Playbook (reconverges the Responder: cures Confused, removes a Cryptominer and undoes any lowered stage) and Bug Tracker (tries to Catch the Opponent). The SysAdmin's: Coffee (restores HP), etckeeper (reconverges) and Bug Tracker. The Product Owner's: Team pizza (restores HP), Retro (reconverges) and Bug Tracker. An Item that would have no effect is refused, and no Turn passes.

**Bag**: The Responder's Items and how many of each are left. Each Responder has its own; every Battle starts with a fresh copy.

**Catch**: Filing the Opponent as a ticket with a Bug Tracker. The weaker the Opponent, the likelier it sticks. A caught Opponent is out of the Battle.

**Run**: The player abandons the Battle. The Opponent keeps the infrastructure.

**Outcome**: How a Battle ended: Won (the Opponent fainted), Caught, Lost (the Responder fainted) or Fled (the player ran).

**Finale**: What plays after the Outcome banner: confetti (Won), the FILED stamp on the ticket (Caught), the kernel-panic console (Lost), the red alarm (Fled).

**Mood**: A Combatant's face, set by the HP bars. A Combatant whose bar is red is worried; the Opponent gloats while the Responder's bar is red. Purely cosmetic.

**Alarm**: The Arena turning red (tint plus red rack LEDs in the Server room). It pulses while the Responder's bar is red (the low-HP alarm) and holds once the player has run. Purely cosmetic.

**Status mark**: A lasting sign of a Combatant's status on the field: circling `?` while Confused, rising chevrons or greyed colours for a raised or lowered Attack, a glint or a sag for Defense, a shimmer for a raised Evasion. Drawn from the latest snapshot, like the Mood.

**Arena**: The backdrop a Battle takes place in (Server room, NOC, 3 AM, Route 404, The Cloud). A Setting: one of the five, or RANDOM (the default), which picks one for each Battle. Purely cosmetic: it never affects the rules.

**Track**: A piece of music: an intro (possibly empty), then a loop of sections. There are two: Battle in Production, which every Battle plays, and Open Plan, which the overworld's office plays.

**Weather**: Conditions the player switches on and off, shown in the Arenas that have any: packet-loss rain on Route 404, outage storms in The Cloud. A Setting. Purely cosmetic.

**Settings**: Sound effects on or off, music level, text speed, Arena and Weather. The player changes them at any time; they outlast the Battle and are remembered on the next visit.

**Toast**: A short note on the field for two seconds naming a Setting the player just changed ("Arena: NOC", "Weather: packet loss"). Purely cosmetic.

**Menu**: The menu the player can open at any time from the MENU icon or `Esc`, styled after a handheld's START menu: Arena, Weather, music, sound effects, text speed, a new Battle and Help. In code, `GameMenu` (`Menu` is the bottom panel).

**Overworld**: The experimental office the player walks around in, Gen 3 style, reached with `?overworld` after choosing the Responder, who walks around and reads desks, signs and coworkers; the Opponents stand and wander in it and spot the player like trainers, and meeting one starts its Battle, after which the player is back in the office. A visit there is a Shift.

**Shift**: A visit to the overworld's office as the on-call Responder: the HP carries from Battle to Battle, and fixing or filing all five Opponents ends it with the shift card (INCIDENT RESOLVED).

**Help**: The screen listing the keys and pointer controls, opened from the Menu or with `?`. While it or the Menu is open, the Battle pauses.

**Prop**: Something a Move or Item animation draws on the field for a moment: git bisect's row of commits, Friday hotfix's calendar page and its flaming arrow, Patch's diff hunk, CIS Hardening's checklist card, Phishing's envelope on a line, the Playbook's recap card. Purely cosmetic; gone by the end of the Turn.

**Stage**: A modifier from -6 to +6 on Attack, Defense or Evasion, at 25% a step (an Attack stage, a Defense stage, an Evasion stage). CIS Hardening raises Tux's Defense stage; Configuration drift lowers it. Most Moves change a stage by one; a few by two ("harshly fell"), such as the Product Owner's Set up a meeting.

**Evasion**: How hard a Combatant is to hit. Only its stage exists: each stage up shrinks the accuracy of Moves aimed at it.

**Confused**: A status effect from Prompt injection. A confused Combatant may hit itself instead of using its Move.

**Automation**: A lasting effect the SysAdmin's Automate sets up on the Opponent: at the end of every later Turn it costs the Opponent a share of its max HP, until the Battle ends. A Combatant has at most one.

**Cryptominer**: A lasting effect the Unpatched Server's Move of the same name plants on the Responder: the Automation turned around. At the end of every later Turn it costs the Responder a share of its max HP, which the Combatant that planted it gains, until a reconverging Item removes it. A Combatant has at most one. Shown as a `MINE` tag and a spinning gold coin.

**Out of scope**: A status the Product Owner sets on himself with the Move of the same name: the next Move the other side aims at him is turned down, and the status is used up. Shown as an `OOS` tag and a sticky-note Status mark.

**Critical hit**: A hit that deals 1.5× damage. 0-day exploit is much more likely to land one.

**Level**: The tag in a status box where Gen 3 shows the level: a Responder's version (Tux's kernel, `v6.12`) and an Opponent's severity (such as `SEV1`). Purely cosmetic; the rules have no levels.

**UPTIME bar**: The thin bar in the Responder's status box where Gen 3 shows EXP. Purely decorative: it never moves.

_Avoid_: "stage" for backdrops (use Arena; a stage modifies a stat), the franchise's word for its creatures (use Combatant; the menu label is PARTY), "player" or "hero" for the Combatant the player sends out (use Responder; the player is the human), "attack" for non-damaging actions (use Move), "Ability" (no passive traits exist), "Potion" and other game item names (use the Item's own name), "Expired Certificate" (the Opponent is the Expired Cert; the full name doesn't fit a status box), "tuxbattle" in lower case (the game is Tuxbattle), "START menu" (the Menu's old name; PRESS START on the Title screen stays), "LOPS" (the player's old name, dropped in session 17), "Product Manager" (the Responder is the Product Owner, a Scrum role; PRODUCT MANAGER wouldn't fit beside its Level).
