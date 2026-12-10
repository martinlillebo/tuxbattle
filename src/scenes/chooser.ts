/** The Chooser: before every Battle, the player picks the Responder to send out and then the Opponent (or RANDOM). */

import { drawBox, STATUS_BOX } from "../chrome";
import {
  CHOOSER_OPPONENTS,
  COMBATANTS,
  type CombatantId,
  type OpponentId,
  RESPONDER_IDS,
  type ResponderId,
} from "../content";
import { drawText, textWidth } from "../draw";
import { Field } from "../field";
import { type Framebuffer, HEIGHT, WIDTH } from "../framebuffer";
import type { Game, Scene } from "../game";
import { contains, type Input, type Pointer, type Rect } from "../input";
import {
  drawEntryList,
  drawInfoPanel,
  drawPill,
  ENTRY_LINE,
  type Entry,
  NUDGE_AT,
  NUDGE_PERIOD,
  PANEL_HEIGHT,
  PANEL_Y,
  padded,
} from "../menu";
import { Combatant } from "../model";
import { BLACK, PANEL_FILL, SILHOUETTE, TEXT } from "../palette";
import { pickIndex, pickRow, tapIcon } from "../picking";
import { sheetFor } from "../sprites";

export type Step = "responder" | "opponent";

const SILHOUETTE_SECONDS = 0.4;
const ROW = 12;
const LIST_W = 8 + 10 + textWidth("EXPIRED CERT") + 4;
const LIST_Y = 68;
const LIST_BOX: Rect = { x: WIDTH - LIST_W, y: LIST_Y, w: LIST_W, h: HEIGHT - LIST_Y };
const INFO_BOX: Rect = { x: 0, y: PANEL_Y, w: WIDTH - LIST_W, h: PANEL_HEIGHT };
/** Six rows; the last, where the boss sits, is tall enough for a name on two lines (UNPATCHED / SERVER). */
export const CHOOSER_ROWS: Rect[] = [0, 1, 2, 3, 4, 5].map((i) => ({
  x: LIST_BOX.x + 4,
  y: LIST_Y + 4 + i * ROW,
  w: LIST_W - 8,
  h: i === 5 ? ROW + ENTRY_LINE : ROW,
}));
const HEADERS: Record<Step, string> = { responder: "WHO'S ON CALL?", opponent: "WHAT BROKE?" };

const BUTTON_LABELS: Record<Step, string> = { responder: "NEXT", opponent: "FIGHT!" };

const label = (id: CombatantId) => COMBATANTS[id].name.toUpperCase();
const facts = (id: CombatantId) => `${COMBATANTS[id].level}, HP ${COMBATANTS[id].hp}`;

export class ChooserScene implements Scene {
  readonly field: Field;
  step: Step;
  clock = 0;
  private cursorAt = 0;
  private shownIds: Record<"RESPONDER" | "OPPONENT", CombatantId | null> = { RESPONDER: null, OPPONENT: null };

  constructor(private readonly game: Game) {
    this.field = new Field(
      game.sheets,
      Combatant.spawn(COMBATANTS[RESPONDER_IDS[0] as ResponderId]),
      Combatant.spawn(COMBATANTS[CHOOSER_OPPONENTS[0] as OpponentId]),
    );
    this.step = game.responder ? "opponent" : "responder";
    this.syncSettings();
    this.sync();
  }

  syncSettings(): void {
    this.game.applyArena(this.field);
  }

  get entries(): Entry[] {
    if (this.step === "responder") {
      return RESPONDER_IDS.map((id) => ({
        label: label(id),
        enabled: true,
        info: facts(id),
        flavor: `» ${COMBATANTS[id].blurb}`,
      }));
    }
    const random: Entry = {
      label: "RANDOM",
      enabled: true,
      info: `Any of ${CHOOSER_OPPONENTS.length} Opponents`,
      flavor: "» Let the pager decide.",
    };
    return [
      random,
      ...CHOOSER_OPPONENTS.map((id) => ({
        label: label(id),
        enabled: true,
        info: facts(id),
        flavor: `» ${COMBATANTS[id].blurb}`,
      })),
    ];
  }

  private get buttonRect(): Rect {
    const text = BUTTON_LABELS[this.step];
    return { x: 4 + textWidth(HEADERS[this.step]) + 10 + 4, y: 6, w: textWidth(text) + 12, h: 13 };
  }

  get cursor(): number {
    return this.game.picks[this.step];
  }

  private set cursor(index: number) {
    if (index === this.cursor) return;
    this.game.picks[this.step] = index;
    this.cursorAt = this.clock;
  }

  /** The Responder going into the Battle: the fixed one, or the one highlighted/chosen. */
  get responder(): ResponderId {
    return this.game.responder ?? (RESPONDER_IDS[this.game.picks.responder] as ResponderId);
  }

  private show(side: "RESPONDER" | "OPPONENT", id: CombatantId | null): void {
    const actor = this.field.actors[side];
    actor.visible = id !== null;
    if (id === null || this.shownIds[side] === id) return;
    this.shownIds[side] = id;
    actor.sheet = sheetFor(this.game.sheets, id);
    const c = Combatant.spawn(COMBATANTS[id]);
    this.field.shown[side] = c;
    this.field.boxes[side].hp = c.hp;
  }

  /** Put the Combatants on their platforms for the step and cursor. */
  private sync(): void {
    const f = this.field;
    if (this.step === "responder") {
      this.show("RESPONDER", RESPONDER_IDS[this.cursor] ?? null);
      this.show("OPPONENT", this.game.opponent ?? null);
      return;
    }
    this.show("RESPONDER", this.responder);
    const random = this.cursor === 0;
    const id = random
      ? CHOOSER_OPPONENTS[Math.floor(this.clock / SILHOUETTE_SECONDS) % CHOOSER_OPPONENTS.length]
      : CHOOSER_OPPONENTS[this.cursor - 1];
    this.show("OPPONENT", id ?? null);
    f.actors.OPPONENT.tint = random ? SILHOUETTE : undefined;
    f.actors.OPPONENT.tintAmount = random ? 1 : 0;
  }

  update(dt: number): void {
    const cue = this.field.advance(this.clock, dt);
    this.clock += dt;
    if (cue) this.game.audio.effect(cue);
    this.sync();
  }

  draw(fb: Framebuffer): void {
    this.field.draw(fb, this.clock, false);
    const entries = this.entries;
    const entry = entries[this.cursor];
    drawInfoPanel(fb, entry?.info ?? "", entry?.flavor ?? "", "", INFO_BOX);
    const nudged = (this.clock - this.cursorAt) % NUDGE_PERIOD >= NUDGE_AT;
    drawEntryList(fb, LIST_BOX, CHOOSER_ROWS, entries, this.cursor, nudged);
    const text = HEADERS[this.step];
    const w = textWidth(text) + 10;
    drawBox(fb, 4, 6, w, 13, { ...STATUS_BOX, fill: PANEL_FILL }, 1);
    drawText(fb, text, 9, 8, TEXT, BLACK);
    drawPill(fb, this.buttonRect, BUTTON_LABELS[this.step]);
  }

  input(input: Input): void {
    if ("pointer" in input) {
      this.pointer(input.pointer);
      return;
    }
    const count = this.entries.length;
    const c = input.command;
    if (c === "up") this.cursor = Math.max(0, this.cursor - 1);
    else if (c === "down") this.cursor = Math.min(count - 1, this.cursor + 1);
    else if (c === "confirm") this.choose(this.cursor);
    else if (c === "back") this.back();
    else {
      const pick = pickIndex(c);
      if (pick >= 0 && pick < count) this.choose(pick);
    }
    this.sync();
  }

  private pointer({ kind, x, y, touch }: Pointer): void {
    if (kind === "secondary") {
      this.back();
      return;
    }
    if (kind === "tap" && tapIcon(this.game, x, y)) return;
    if (kind === "tap" && contains(padded(this.buttonRect), x, y)) {
      this.choose(this.cursor);
      this.sync();
      return;
    }
    const row = CHOOSER_ROWS.slice(0, this.entries.length).findIndex((r) => contains(r, x, y));
    if (row >= 0) {
      const pick = pickRow({ kind, touch }, row !== this.cursor);
      this.cursor = row;
      if (pick === "choose") this.choose(row);
    } else if (kind === "tap" && !contains(LIST_BOX, x, y)) {
      this.back();
    }
    this.sync();
  }

  private choose(index: number): void {
    if (index >= this.entries.length) return;
    this.cursor = index;
    if (this.step === "responder" && this.game.overworld) {
      this.game.startOverworld(this.responder);
      return;
    }
    if (this.step === "responder" && !this.game.opponent) {
      this.game.click();
      this.step = "opponent";
      this.cursorAt = this.clock;
      return;
    }
    const opponent = this.step === "responder" ? this.game.opponent : CHOOSER_OPPONENTS[index - 1];
    this.game.startBattle(this.responder, opponent);
  }

  private back(): void {
    if (this.step === "opponent" && !this.game.responder) {
      this.game.click();
      this.step = "responder";
      this.cursorAt = this.clock;
    }
  }
}
