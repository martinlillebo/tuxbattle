import { expect, test } from "bun:test";
import { MOVES } from "../src/content";
import { ICONS } from "../src/field";
import { Framebuffer } from "../src/framebuffer";
import type { BattleEvent } from "../src/model";
import { moveAnimation } from "../src/move-animations";
import {
  BOLT_SIZE,
  CARD_HEIGHT,
  CARD_SIZE,
  CLOCK_FACE,
  COMMIT,
  CRON_LINE,
  CRON_SIZE,
  CTO_SIZE,
  commitRow,
  DOT,
  drawCalendarPage,
  drawChecklist,
  drawClockFace,
  drawCommit,
  drawCommits,
  drawCronStrip,
  drawCrosshair,
  drawCtoBadge,
  drawDiffHunk,
  drawEnvelope,
  drawFishingLine,
  drawInviteCard,
  drawKillStrip,
  drawOrgChart,
  drawPriorityCard,
  drawPushArrow,
  drawServiceCard,
  drawSignalBolt,
  drawTicketCard,
  drawViPane,
  drawWontfixStamp,
  ENVELOPE_SIZE,
  HUNK_HEIGHT,
  HUNK_SIZE,
  INVITE_HEIGHT,
  INVITE_SIZE,
  KILL_CHARS,
  KILL_SIZE,
  ORG_SIZE,
  PAGE_HEIGHT,
  PAGE_SIZE,
  PRIORITY_SIZE,
  SERVICE_SIZE,
  stampSize,
  TICK,
  TICKET_CARD,
  VI_HEIGHT,
  VI_SIZE,
} from "../src/props";
import { SeededRandom } from "../src/rng";
import { type BattleScene, soundFor } from "../src/scenes/battle";
import { Task } from "../src/script";
import { advance, FRAME, headlessGame, settle } from "../tools/headless";

const painted = (fb: Framebuffer) => fb.pixels.filter((p) => p !== 0).length;

test("a commit row spreads evenly inside its room, and draws only there", () => {
  const xs = commitRow(90, 150, 8);
  expect(xs).toHaveLength(8);
  expect(xs[0]).toBeGreaterThanOrEqual(90);
  expect((xs[7] ?? 0) + DOT).toBeLessThanOrEqual(150);
  const gaps = xs.slice(1).map((x, i) => x - (xs[i] ?? 0));
  expect(new Set(gaps).size).toBe(1);
  expect(Math.min(...gaps)).toBeGreaterThan(DOT);

  const fb = new Framebuffer();
  drawCommits(
    fb,
    xs,
    50,
    xs.map(() => COMMIT),
  );
  expect(painted(fb)).toBeGreaterThan(0);
  for (let y = 0; y < fb.height; y++) {
    for (let x = 0; x < fb.width; x++) {
      if (fb.get(x, y) !== 0) expect(x >= 85 && x < 155 && y >= 49 && y <= 56).toBe(true);
    }
  }
});

test("a commit is a rounded square", () => {
  const fb = new Framebuffer();
  drawCommit(fb, 10, 10, COMMIT);
  expect(painted(fb)).toBe(DOT * DOT - 4);
});

test("the calendar page is about 20×24 and its colon ticks", () => {
  expect(PAGE_SIZE.width).toBeGreaterThanOrEqual(20);
  expect(PAGE_SIZE.width).toBeLessThanOrEqual(22);
  expect(PAGE_HEIGHT).toBe(24);
  const [on, off] = [true, false].map((colon) => {
    const fb = new Framebuffer();
    drawCalendarPage(fb, 20, 20, colon);
    return fb;
  });
  expect(on?.pixels).not.toEqual(off?.pixels);
  expect(painted(on as Framebuffer)).toBe(PAGE_SIZE.width * PAGE_HEIGHT);
});

test("the push arrow draws, and its ghost has other colours", () => {
  const [a, b] = [false, true].map((ghost) => {
    const fb = new Framebuffer();
    drawPushArrow(fb, 100, 60, -0.4, ghost);
    return fb;
  });
  expect(painted(a as Framebuffer)).toBeGreaterThan(40);
  expect(painted(a as Framebuffer)).toBe(painted(b as Framebuffer));
  expect(a?.pixels).not.toEqual(b?.pixels);
});

test("Friday hotfix's explosion is cued by the animation, not by its Event", () => {
  const event = (id: keyof typeof MOVES) => ({ kind: "move_used", move: MOVES[id] }) as unknown as BattleEvent;
  expect(soundFor(event("friday_hotfix"))).toBeUndefined();
  expect(soundFor(event("git_bisect"))).toBe("bisect");
});

test("the diff hunk grows row by row, wipes its red rows and folds away", () => {
  const draw = (shown: number, wiped = 0, fold = 0) => {
    const fb = new Framebuffer();
    drawDiffHunk(fb, 20, 20, shown, wiped, fold);
    return fb;
  };
  const [one, five, wiped, folded] = [draw(1), draw(5), draw(5, 1), draw(5, 0, 1)];
  expect(painted(five)).toBe(HUNK_SIZE.width * HUNK_HEIGHT);
  expect(five.pixels).not.toEqual(one.pixels);
  expect(wiped.pixels).not.toEqual(five.pixels);
  expect(painted(folded)).toBe(0);
  for (let y = 0; y < 160; y++) {
    for (let x = 0; x < 240; x++) {
      if (five.get(x, y) !== 0)
        expect(x >= 20 && x < 20 + HUNK_SIZE.width && y >= 20 && y < 20 + HUNK_HEIGHT).toBe(true);
    }
  }
});

test("the checklist ticks its boxes one by one", () => {
  const draw = (ticks: number) => {
    const fb = new Framebuffer();
    drawChecklist(fb, 20, 20, ticks);
    return fb;
  };
  const ticked = (fb: Framebuffer) => fb.pixels.filter((p) => p === TICK).length;
  expect(ticked(draw(0))).toBe(0);
  expect(ticked(draw(2))).toBe(2 * ticked(draw(1)));
  expect(painted(draw(3))).toBe(CARD_SIZE.width * CARD_HEIGHT);
});

test("the terminal props type out, stay inside their box, and the card changes with its state", () => {
  const draw = (f: (fb: Framebuffer) => void) => {
    const fb = new Framebuffer();
    f(fb);
    return fb;
  };
  const inside = (fb: Framebuffer, w: number, h: number) => {
    for (let y = 0; y < 160; y++) {
      for (let x = 0; x < 240; x++) {
        if (fb.get(x, y) !== 0) expect(x >= 20 && x < 20 + w && y >= 20 && y < 20 + h).toBe(true);
      }
    }
  };
  const kill = [0, KILL_CHARS].map((n) => draw((fb) => drawKillStrip(fb, 20, 20, n, false)));
  expect(kill[0]?.pixels).not.toEqual(kill[1]?.pixels);
  inside(kill[1] as Framebuffer, KILL_SIZE.width, KILL_SIZE.height);
  const states = ([0, 1, 2] as const).map((s) => draw((fb) => drawServiceCard(fb, 20, 20, s)));
  expect(new Set(states.map((f) => f.pixels.join())).size).toBe(3);
  inside(states[1] as Framebuffer, SERVICE_SIZE.width, SERVICE_SIZE.height);
  const [vi0, vi3] = [0, 3].map((n) => draw((fb) => drawViPane(fb, 20, 20, n, n)));
  expect(vi0?.pixels).not.toEqual(vi3?.pixels);
  inside(vi3 as Framebuffer, VI_SIZE.width, VI_HEIGHT);
  const cron = [0, CRON_LINE.length].map((n) => draw((fb) => drawCronStrip(fb, 20, 20, n)));
  expect(cron[0]?.pixels).not.toEqual(cron[1]?.pixels);
  inside(cron[1] as Framebuffer, CRON_SIZE.width, CRON_SIZE.height);
});

test("the crosshair and the signal bolt draw", () => {
  const fb = new Framebuffer();
  drawCrosshair(fb, 100, 60, 10);
  expect(painted(fb)).toBeGreaterThan(30);
  const [a, b] = [false, true].map((ghost) => {
    const f = new Framebuffer();
    drawSignalBolt(f, 50, 50, ghost);
    return f;
  });
  expect(painted(a as Framebuffer)).toBeGreaterThan(BOLT_SIZE.width);
  expect(a?.pixels).not.toEqual(b?.pixels);
});

async function turn(seed: number, key: "pick3" | "pick4") {
  const game = await headlessGame({ rng: new SeededRandom(seed), opponent: "bug" });
  settle(game);
  const s = game.scene as BattleScene;
  for (const command of ["pick1", key] as const) {
    game.input({ command });
    advance(game, FRAME);
    while (s.menu.pressed !== null) advance(game, FRAME);
  }
  const log = { propsAtMove: 0, firstSound: [] as string[], propsAtHit: -1, maxProps: 0, soundsAtMove: [] as string[] };
  for (let i = 0; i < 3000 && s.screen === "busy"; i++) {
    advance(game, FRAME);
    if (s.menu.waiting && !s.menu.typing) game.input({ command: "confirm" });
    log.maxProps = Math.max(log.maxProps, s.field.props.length);
    if (i === 20) {
      log.propsAtMove = s.field.props.length;
      log.soundsAtMove = [...game.audio.played];
    }
    if (log.propsAtHit < 0 && game.audio.played.some((n) => n === "hit" || n === "critical")) {
      log.propsAtHit = s.field.props.length;
    }
  }
  return { game, s, log };
}

test("git bisect's commits appear with the Move, are gone before the hit-stop, and never outlive the Turn", async () => {
  const { s, log, game } = await turn(1, "pick4");
  expect(log.propsAtMove).toBeGreaterThan(0);
  expect(game.audio.played).toContain("bisect");
  expect(log.propsAtHit).toBe(0);
  expect(s.screen).toBe("actions");
  expect(s.field.props).toHaveLength(0);
});

test("Friday hotfix: the page waits, the explosion goes off at the push, before the hit", async () => {
  let hit = 0;
  let miss = 0;
  for (let seed = 1; seed < 40 && (!hit || !miss); seed++) {
    const { game, s, log } = await turn(seed, "pick3");
    const played = game.audio.played;
    expect(log.propsAtMove).toBeGreaterThan(0);
    expect(log.soundsAtMove).not.toContain("explosion");
    expect(played).toContain("explosion");
    const missed = played.includes("whiff");
    if (missed) {
      miss++;
      expect(played.indexOf("explosion")).toBeLessThan(played.indexOf("whiff"));
    } else {
      hit++;
      const impact = played.findIndex((n) => n === "hit" || n === "critical");
      expect(played.indexOf("explosion")).toBeLessThan(impact);
      expect(log.propsAtHit).toBe(0);
    }
    expect(s.field.props).toHaveLength(0);
  }
  expect(hit).toBeGreaterThan(0);
  expect(miss).toBeGreaterThan(0);
});

test("instant mode finishes a git bisect, Patch or CIS Hardening Turn at once, leaving no prop", async () => {
  for (const key of ["pick4", "pick1", "pick2"] as const) {
    const game = await headlessGame({ rng: new SeededRandom(3), opponent: "bug", instant: true });
    settle(game);
    const s = game.scene as BattleScene;
    for (const command of ["pick1", key] as const) game.input({ command });
    expect(s.screen).toBe("actions");
    expect(s.field.props).toHaveLength(0);
  }
});

for (const [id, key] of [
  ["Patch", "pick1"],
  ["CIS Hardening", "pick2"],
  ["kill -9", "pick1"],
  ["systemctl restart", "pick2"],
  ["Ad-hoc fix", "pick3"],
  ["Automate", "pick4"],
] as const) {
  test(`${id} shows a prop with the Move and leaves none behind`, async () => {
    const game = await headlessGame({ rng: new SeededRandom(1), opponent: "bug" });
    settle(game);
    const s = game.scene as BattleScene;
    for (const command of ["pick1", key] as const) {
      game.input({ command });
      advance(game, FRAME);
      while (s.menu.pressed !== null) advance(game, FRAME);
    }
    let max = 0;
    for (let i = 0; i < 3000 && s.screen === "busy"; i++) {
      advance(game, FRAME);
      if (s.menu.waiting && !s.menu.typing) game.input({ command: "confirm" });
      max = Math.max(max, s.field.props.length);
    }
    expect(max).toBeGreaterThan(0);
    expect(s.field.props).toHaveLength(0);
  });
}

test("the Phishing envelope and line draw inside their boxes", () => {
  const draw = (f: (fb: Framebuffer) => void) => {
    const fb = new Framebuffer();
    f(fb);
    return fb;
  };
  const bounds = (fb: Framebuffer) => {
    const xs: number[] = [];
    const ys: number[] = [];
    for (let y = 0; y < 160; y++)
      for (let x = 0; x < 240; x++)
        if (fb.get(x, y) !== 0) {
          xs.push(x);
          ys.push(y);
        }
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  };
  const envelope = bounds(draw((fb) => drawEnvelope(fb, 20, 20)));
  expect(envelope).toEqual({ x0: 20, x1: 20 + ENVELOPE_SIZE.width - 1, y0: 20, y1: 20 + ENVELOPE_SIZE.height - 1 });
  const line = bounds(draw((fb) => drawFishingLine(fb, 10, 10, 90, 30, 8)));
  expect(line.x0).toBe(10);
  expect(line.x1).toBe(90);
  expect(line.y0).toBeGreaterThanOrEqual(10);
  expect(line.y1).toBeLessThanOrEqual(30 + 8);
  const taut = draw((fb) => drawFishingLine(fb, 10, 10, 90, 10, 0));
  expect(bounds(taut).y1).toBe(10);
});

test("a Phishing Turn shows its props during the Move and has none left when it ends", async () => {
  let seen = 0;
  for (let seed = 1; seed < 40 && !seen; seed++) {
    const game = await headlessGame({ rng: new SeededRandom(seed), opponent: "bug" });
    settle(game);
    const s = game.scene as BattleScene;
    for (const command of ["pick1", "pick1"] as const) {
      game.input({ command });
      advance(game, FRAME);
      while (s.menu.pressed !== null) advance(game, FRAME);
    }
    let max = 0;
    for (let i = 0; i < 3000 && s.screen === "busy"; i++) {
      advance(game, FRAME);
      if (s.menu.waiting && !s.menu.typing) game.input({ command: "confirm" });
      max = Math.max(max, s.field.props.length);
    }
    if (!game.audio.played.includes("phish")) continue;
    seen++;
    expect(max).toBeGreaterThan(0);
    expect(s.field.props).toHaveLength(0);
  }
  expect(seen).toBe(1);
});

test("instant mode finishes a Phishing Turn at once, leaving no prop", async () => {
  for (let seed = 1; seed < 40; seed++) {
    const game = await headlessGame({ rng: new SeededRandom(seed), opponent: "bug", instant: true });
    settle(game);
    const s = game.scene as BattleScene;
    for (const command of ["pick1", "pick1"] as const) game.input({ command });
    expect(s.screen).toBe("actions");
    expect(s.field.props).toHaveLength(0);
  }
});

test("Phishing's strike plays on a hit and on a miss, and leaves no prop either way", async () => {
  for (const hits of [true, false]) {
    const game = await headlessGame({ rng: new SeededRandom(1), opponent: "bug" });
    settle(game);
    const s = game.scene as BattleScene;
    const ctx = (s as unknown as { ctx: Parameters<NonNullable<ReturnType<typeof moveAnimation>>["play"]>[0] }).ctx;
    const move = MOVES.phishing;
    const task = new Task(moveAnimation("phishing")?.play(ctx, "OPPONENT", { ...move, id: "phishing" }) as never);
    for (let i = 0; i < 600 && !task.done; i++) task.step(FRAME);
    expect(task.done).toBe(true);
    expect(s.field.props.length).toBeGreaterThan(0);
    expect(ctx.strike).toBeDefined();
    const strike = new Task(ctx.strike?.(hits) as never);
    let max = 0;
    for (let i = 0; i < 600 && !strike.done; i++) {
      strike.step(FRAME);
      max = Math.max(max, s.field.props.length);
    }
    expect(strike.done).toBe(true);
    expect(max).toBeGreaterThan(0);
    expect(s.field.props).toHaveLength(0);
  }
});

test("the Product Owner's props stay in their boxes", () => {
  const draw = (f: (fb: Framebuffer) => void) => {
    const fb = new Framebuffer();
    f(fb);
    return fb;
  };
  const inside = (fb: Framebuffer, w: number, h: number) => {
    for (let y = 0; y < 160; y++) {
      for (let x = 0; x < 240; x++) {
        if (fb.get(x, y) !== 0) expect(x >= 20 && x < 20 + w && y >= 20 && y < 20 + h).toBe(true);
      }
    }
  };
  const a = draw((fb) => drawInviteCard(fb, 20, 20, false));
  const b = draw((fb) => drawInviteCard(fb, 20, 20, true));
  expect(a.pixels).not.toEqual(b.pixels);
  inside(b, INVITE_SIZE.width, INVITE_HEIGHT);
  inside(
    draw((fb) => drawClockFace(fb, 20, 20, 0.3)),
    CLOCK_FACE,
    CLOCK_FACE,
  );
  inside(
    draw((fb) => drawTicketCard(fb, 20, 20)),
    TICKET_CARD.width,
    TICKET_CARD.height,
  );
  for (const scale of [1, 2]) {
    const { width, height } = stampSize(scale);
    const fb = draw((f) => drawWontfixStamp(f, 60, 40, scale));
    const x0 = Math.round(60 - width / 2);
    const y0 = Math.round(40 - height / 2);
    for (let y = 0; y < 160; y++) {
      for (let x = 0; x < 240; x++) {
        if (fb.get(x, y) !== 0) expect(x >= x0 && x < x0 + width && y >= y0 && y < y0 + height).toBe(true);
      }
    }
  }
});

test("the Reprioritise and Escalate props stay in their boxes", () => {
  const check = (f: (fb: Framebuffer) => void, w: number, h: number, margin = 0) => {
    const fb = new Framebuffer();
    f(fb);
    expect(painted(fb)).toBeGreaterThan(0);
    for (let y = 0; y < 160; y++)
      for (let x = 0; x < 240; x++)
        if (fb.get(x, y) !== 0)
          expect(x >= 20 - margin && x < 20 - margin + w && y >= 20 - margin && y < 20 - margin + h).toBe(true);
  };
  for (const level of [0, 1, 2, 3])
    for (const beacon of [null, 0, 0.2, 0.6])
      check((fb) => drawPriorityCard(fb, 20, 20, level, beacon), PRIORITY_SIZE.width, PRIORITY_SIZE.height);
  for (const shown of [1, 2, 3])
    for (const marker of [null, 0, 1.5, 2])
      for (const lit of [false, true])
        check((fb) => drawOrgChart(fb, 20, 20, shown, marker, lit), ORG_SIZE.width + 8, ORG_SIZE.height + 8, 5);
  for (const ghost of [false, true])
    check((fb) => drawCtoBadge(fb, 20, 24, ghost), CTO_SIZE.width, CTO_SIZE.height + 4);
});

test("Reprioritise and Escalate show a prop during the Move and leave none after", async () => {
  for (const id of ["reprioritise", "escalate"] as const) {
    const game = await headlessGame({ rng: new SeededRandom(1), opponent: "bug" });
    settle(game);
    const s = game.scene as BattleScene;
    const ctx = (s as unknown as { ctx: Parameters<NonNullable<ReturnType<typeof moveAnimation>>["play"]>[0] }).ctx;
    const task = new Task(moveAnimation(id)?.play(ctx, "RESPONDER", { ...MOVES[id], id }) as never);
    let max = 0;
    for (let i = 0; i < 600 && !task.done; i++) {
      task.step(FRAME);
      max = Math.max(max, s.field.props.length);
    }
    expect(task.done).toBe(true);
    expect(max).toBeGreaterThan(0);
    if (id === "reprioritise") expect(s.field.props).toHaveLength(0);
  }
});

test("Escalate's strike plays on a hit and on a miss, and leaves no prop either way", async () => {
  for (const hits of [true, false]) {
    const game = await headlessGame({ rng: new SeededRandom(1), opponent: "bug" });
    settle(game);
    const s = game.scene as BattleScene;
    const ctx = (s as unknown as { ctx: Parameters<NonNullable<ReturnType<typeof moveAnimation>>["play"]>[0] }).ctx;
    const task = new Task(
      moveAnimation("escalate")?.play(ctx, "RESPONDER", { ...MOVES.escalate, id: "escalate" }) as never,
    );
    for (let i = 0; i < 600 && !task.done; i++) task.step(FRAME);
    expect(s.field.props.length).toBeGreaterThan(0);
    expect(ctx.strike).toBeDefined();
    const strike = new Task(ctx.strike?.(hits) as never);
    let max = 0;
    for (let i = 0; i < 600 && !strike.done; i++) {
      strike.step(FRAME);
      max = Math.max(max, s.field.props.length);
      const fb = new Framebuffer();
      for (const prop of s.field.props) prop(fb);
      for (const r of Object.values(ICONS))
        for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) expect(fb.get(x, y)).toBe(0);
    }
    expect(strike.done).toBe(true);
    expect(max).toBeGreaterThan(0);
    expect(s.field.props).toHaveLength(0);
  }
});
