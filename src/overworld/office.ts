import type { OpponentId } from "../content";
import type { Random } from "../rng";

/** The office the overworld experiment walks around in: the floor plan, the furniture, and what everything says. */

/**
 * The floor plan, a tile per character: `#` the dark border, `W` wall face, `.` carpet, `:` meeting-room carpet,
 * `,` kitchen floor, `g` glass partition. Furniture stands on it (OBJECTS).
 */
// biome-ignore format: the plan reads as a grid
export const PLAN: readonly string[] = [
  "##########################",
  "#WWWWWWWWWWWWWWWWWWWWWWWW#",
  "#WWWWWWWWWWWWWWWWWWWWWWWW#",
  "#................g:::::::#",
  "#................g:::::::#",
  "#................g:::::::#",
  "#................g:::::::#",
  "#................g:::::::#",
  "#................ggg:gggg#",
  "#........................#",
  "#........................#",
  "#.................,,,,,,,#",
  "#.................,,,,,,,#",
  "#.................,,,,,,,#",
  "#.................,,,,,,,#",
  "#.................,,,,,,,#",
  "#.................,,,,,,,#",
  "##########################",
];

export const MAP_W = PLAN[0]?.length ?? 0;
export const MAP_H = PLAN.length;

/** Tiles nobody walks on. */
const SOLID_TILES = new Set(["#", "W", "g"]);

export type ObjectKind =
  | "desk"
  | "plant"
  | "rack"
  | "printer"
  | "table"
  | "counter"
  | "fridge"
  | "cooler"
  | "sofa"
  | "pingpong"
  | "beanbag"
  | "window"
  | "kanban"
  | "clock"
  | "poster"
  | "door"
  | "whiteboard"
  | "npc"
  | "opponent";

/** Each kind's footprint in tiles. Wall kinds (window and on) hang on the wall face. */
export const FOOTPRINT: Record<ObjectKind, readonly [w: number, h: number]> = {
  desk: [2, 1],
  plant: [1, 1],
  rack: [1, 1],
  printer: [1, 1],
  table: [3, 2],
  counter: [1, 1],
  fridge: [1, 1],
  cooler: [1, 1],
  sofa: [2, 1],
  pingpong: [3, 2],
  beanbag: [1, 1],
  window: [2, 2],
  kanban: [2, 2],
  clock: [1, 1],
  poster: [1, 1],
  door: [1, 2],
  whiteboard: [3, 2],
  npc: [1, 1],
  opponent: [1, 1],
};

export interface OfficeObject {
  kind: ObjectKind;
  /** Top-left tile of the footprint. */
  x: number;
  y: number;
  /** Which look: a desk's screen, a counter's appliance, an NPC's frame. */
  variant?: string;
  /** An Opponent loose in the office: reading it starts a Battle against it. */
  foe?: OpponentId;
  /** Mirror it (an NPC facing right). */
  flip?: boolean;
  /** What pressing confirm while facing it says: one entry per page. */
  says?: readonly string[];
}

export const OBJECTS: readonly OfficeObject[] = [
  // the wall
  { kind: "window", x: 2, y: 1, says: ["Sunny outside. The cloud is just someone else's computer."] },
  { kind: "kanban", x: 5, y: 1, says: ["A kanban board. IN PROGRESS: 48 tickets.", "The WIP limit says 3."] },
  { kind: "clock", x: 8, y: 1, says: ["16:55 on a Friday. Somewhere, someone is pushing to prod."] },
  { kind: "poster", x: 10, y: 1, says: ["A poster: THERE'S NO PLACE LIKE 127.0.0.1"] },
  { kind: "window", x: 12, y: 1, says: ["A pigeon on the ledge. Its uptime beats the VPN's."] },
  {
    kind: "door",
    x: 15,
    y: 1,
    says: ["SERVER ROOM. Authorised staff only.", "The PIN is on a sticky note under the keypad."],
  },
  { kind: "whiteboard", x: 19, y: 1, says: ["An architecture diagram. Every arrow ends in a box labelled DNS."] },

  // the open-plan desks
  { kind: "plant", x: 1, y: 3, says: ["A plant. Its watering is a cron job nobody owns."] },
  {
    kind: "desk",
    x: 2,
    y: 5,
    variant: "term",
    says: ["tail -f /var/log/syslog", "It scrolls faster than anyone can read."],
  },
  { kind: "desk", x: 5, y: 5, variant: "term", says: ["Forty browser tabs. Thirty-nine are Stack Overflow."] },
  { kind: "npc", x: 5, y: 6, variant: "dev", says: ["It works on my machine.", "(They don't look up.)"] },
  {
    kind: "desk",
    x: 9,
    y: 5,
    variant: "alert",
    says: ["DISK FULL: /var at 100%.", "The alert about it couldn't be logged."],
  },
  {
    kind: "desk",
    x: 12,
    y: 5,
    variant: "locked",
    says: ["A locked screen. Good.", "The password is on a sticky note on the bezel."],
  },
  {
    kind: "npc",
    x: 14,
    y: 3,
    variant: "sec",
    says: ["I sent a phishing test this morning.", "You clicked it. Twice."],
  },
  { kind: "plant", x: 16, y: 3, says: ["A ficus. It has been here longer than the monolith."] },
  {
    kind: "desk",
    x: 2,
    y: 9,
    variant: "term",
    says: ["A rubber duck by the keyboard. It has fixed more bugs than anyone."],
  },
  {
    kind: "desk",
    x: 5,
    y: 9,
    variant: "off",
    says: ["A sticky note: TODO: rotate the AWS keys.", "It's dated 2019."],
  },
  { kind: "desk", x: 9, y: 9, variant: "term", says: ["Two screens of YAML. The indentation is mixed."] },
  {
    kind: "desk",
    x: 12,
    y: 9,
    variant: "off",
    says: ["A clean desk. Its owner deployed on a Friday", "and hasn't been seen since."],
  },
  {
    kind: "printer",
    x: 1,
    y: 12,
    says: ["A printer. Its web panel is on port 80.", "Username admin, password admin."],
  },
  { kind: "rack", x: 1, y: 14, says: ["A humming rack in the corner. Its label says TEMPORARY, 2016."] },
  { kind: "pingpong", x: 6, y: 13, says: ["A ping-pong table.", "Most of the sprint's velocity happened here."] },
  { kind: "beanbag", x: 12, y: 13, says: ["A beanbag. Getting out of it takes two people."] },
  { kind: "beanbag", x: 13, y: 15, says: ["A beanbag shaped like the last person who sat in it."] },
  { kind: "plant", x: 1, y: 16, says: ["A plastic plant. Still better looked after than staging."] },

  // the meeting room
  { kind: "table", x: 19, y: 4, says: ["Booked all day for a 'quick sync'.", "Nobody's here."] },
  { kind: "plant", x: 24, y: 3, says: ["A bonsai. Someone's OKR is to keep it alive."] },

  // the kitchen
  { kind: "counter", x: 19, y: 11, variant: "sink", says: ["Mugs in the sink. Each has a note: NOT MINE."] },
  {
    kind: "counter",
    x: 20,
    y: 11,
    variant: "coffee",
    says: ["The coffee machine is on the guest Wi-Fi.", "It has a CVE."],
  },
  { kind: "counter", x: 21, y: 11, variant: "microwave", says: ["The microwave shows 12:00.", "It never got NTP."] },
  { kind: "fridge", x: 22, y: 11, says: ["Someone's yoghurt. It expired the same day as the cert."] },
  { kind: "cooler", x: 24, y: 11, says: ["The water cooler, where the real incidents get solved."] },
  {
    kind: "npc",
    x: 21,
    y: 13,
    variant: "intern",
    says: ["First week! I ran rm -rf in the wrong tab.", "We have backups... right?"],
  },
  { kind: "sofa", x: 19, y: 15, says: ["Someone on call slept here.", "The pager is still warm."] },
  { kind: "plant", x: 24, y: 16, says: ["A cactus. Low maintenance. Unlike the cluster."] },

  // more green
  { kind: "plant", x: 4, y: 3, variant: "tall", says: ["A snake plant. It survived the last reorg."] },
  { kind: "plant", x: 7, y: 3, variant: "fern", says: ["A fern. Its SLO is 99.9% green."] },
  { kind: "plant", x: 11, y: 3, says: ["A monstera. More holes in its leaves than in the firewall."] },
  {
    kind: "plant",
    x: 1,
    y: 7,
    variant: "fern",
    says: ["A spider plant. It has spawned more children than the fork bomb."],
  },
  { kind: "plant", x: 7, y: 5, variant: "tall", says: ["A yucca. Nobody planted it. Nobody dares remove it."] },
  { kind: "plant", x: 8, y: 9, says: ["A rubber plant. Not to be confused with the rubber duck."] },
  { kind: "plant", x: 1, y: 10, variant: "tall", says: ["A bamboo. It grows faster than the backlog."] },
  { kind: "plant", x: 5, y: 16, variant: "fern", says: ["A peace lily. The only peace on this floor."] },
  { kind: "plant", x: 10, y: 16, says: ["A fiddle-leaf fig. It dropped three leaves after the last migration."] },
  { kind: "plant", x: 16, y: 16, variant: "tall", says: ["A succulent. Watered once a quarter, like the DR test."] },
  {
    kind: "plant",
    x: 18,
    y: 3,
    variant: "fern",
    says: ["A fern in the meeting room. It has sat through every standup."],
  },
  { kind: "plant", x: 18, y: 7, variant: "tall", says: ["A palm. The meeting room's only fan of the 'quick sync'."] },
];

/** The Opponents loose in the office; each visit puts them somewhere new (`placeFoes`). */
export const FOES: readonly Omit<OfficeObject, "x" | "y">[] = [
  { kind: "opponent", foe: "bug", says: ["Something skitters between your feet.", "It's a BUG!"] },
  { kind: "opponent", foe: "heisenbug", says: ["Something was here a second ago.", "Look again: a HEISENBUG!"] },
  { kind: "opponent", foe: "fork_bomb", says: ["One of them. No, two. No, four...", "A FORK BOMB!"] },
  {
    kind: "opponent",
    foe: "expired_cert",
    says: ["Something waves a yellowed certificate.", "notAfter: yesterday. An EXPIRED CERT!"],
  },
  {
    kind: "opponent",
    foe: "unpatched_server",
    says: ["A beige tower hums in your way.", "up 3141 days. It hasn't been patched once."],
  },
];

/** Where the player starts, and facing which way. */
export const START = { x: 8, y: 7 } as const;

/** Opponents keep at least this many steps from the start. */
const START_GAP = 3;

/**
 * Every object the player can read from somewhere reachable, and how many tiles are reachable: walking from the
 * start, facing each way.
 */
export function reach(objects: readonly OfficeObject[]): { tiles: number; readable: Set<OfficeObject> } {
  const seen = new Set<number>([START.y * MAP_W + START.x]);
  const queue: [number, number][] = [[START.x, START.y]];
  const readable = new Set<OfficeObject>();
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i] as [number, number];
    for (const [dx, dy] of [
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
    ] as const) {
      const nx = x + dx;
      const ny = y + dy;
      if (solid(nx, ny, objects)) {
        const thing = lookAt(nx, ny, objects);
        if (thing) readable.add(thing);
      } else if (!seen.has(ny * MAP_W + nx)) {
        seen.add(ny * MAP_W + nx);
        queue.push([nx, ny]);
      }
    }
  }
  return { tiles: seen.size, readable };
}

/** The office with the Opponents put on random free floor, so that nothing gets walled off: every thing stays readable. */
export function placeFoes(rng: Random, base: readonly OfficeObject[] = OBJECTS): OfficeObject[] {
  const placed = [...base];
  const floor: [number, number][] = [];
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      if (!solid(x, y, base) && Math.abs(x - START.x) + Math.abs(y - START.y) >= START_GAP) floor.push([x, y]);
    }
  }
  for (const foe of FOES) {
    const before = reach(placed);
    const spots = floor.filter(([x, y]) => !solid(x, y, placed));
    while (spots.length) {
      const [x, y] = spots.splice(rng.int(0, spots.length - 1), 1)[0] as [number, number];
      const candidate = [...placed, { ...foe, x, y }];
      const after = reach(candidate);
      const keepsAll = [...before.readable].every((thing) => after.readable.has(thing));
      if (after.tiles === before.tiles - 1 && keepsAll && after.readable.size === before.readable.size + 1) {
        placed.push({ ...foe, x, y });
        break;
      }
    }
  }
  return placed;
}

export function tileAt(x: number, y: number): string {
  return PLAN[y]?.[x] ?? "#";
}

export function covers(o: OfficeObject, x: number, y: number): boolean {
  const [w, h] = FOOTPRINT[o.kind];
  return x >= o.x && x < o.x + w && y >= o.y && y < o.y + h;
}

/** The object on a tile, people first (an NPC may sit on furniture). */
export function objectAt(x: number, y: number, objects: readonly OfficeObject[] = OBJECTS): OfficeObject | undefined {
  return objects.find((o) => o.kind === "npc" && covers(o, x, y)) ?? objects.find((o) => covers(o, x, y));
}

export function solid(x: number, y: number, objects: readonly OfficeObject[] = OBJECTS): boolean {
  return SOLID_TILES.has(tileAt(x, y)) || objectAt(x, y, objects) !== undefined;
}

/**
 * What facing (x, y) shows: the object there, or, facing a wall, whatever hangs on it in that column (a clock or
 * a poster hangs above the row the player can reach).
 */
export function lookAt(x: number, y: number, objects: readonly OfficeObject[] = OBJECTS): OfficeObject | undefined {
  const here = objectAt(x, y, objects);
  if (here || tileAt(x, y) !== "W") return here;
  return objects.find((o) => tileAt(o.x, o.y) === "W" && x >= o.x && x < o.x + FOOTPRINT[o.kind][0]);
}
