/**
 * Game content: Combatants, Moves, Items and battle messages, carried over from the reference's content.toml.
 * Rules (damage formula, Turn order, catch maths) live in battle.ts.
 * After editing, run `bun tools/balance.ts` and compare with the targets in docs/SPEC.md.
 *
 * - A Combatant is either a Responder (the player sends one out) or an Opponent; the player chooses both before each Battle.
 * - `level` is shown in the status box where Gen 3 shows the level (at most 6 characters); cosmetic.
 * - `blurb` is the one-line description in the chooser.
 * - Messages, intros and Item texts may name the Opponent as {opponent} and the Responder as {responder}.
 *   The UI shows Combatant names in capitals.
 * - `sound` names a sound effect.
 */
import type { CombatantSpec, Item, ItemEffect, Move } from "./model";

/** The same keys, in the same order, with each value turned into another. */
function mapEntries<K extends string, A, B>(record: Record<K, A>, f: (id: K, value: A) => B): Record<K, B> {
  return Object.fromEntries(Object.entries(record).map(([id, value]) => [id, f(id as K, value as A)])) as Record<K, B>;
}

type MoveData = Pick<Move, "name" | "effect" | "flavor" | "sound"> &
  Partial<Pick<Move, "power" | "accuracy" | "critChance" | "amount" | "ignoresEvasion" | "stages">> & { pp?: number };

// biome-ignore format: one line per entry reads like a table
const MOVE_DATA = {
  // Tux's Moves
  patch: { name: "Patch", effect: "heal", amount: 0.35, pp: 5, flavor: "applies a hotfix straight to prod", sound: "schwoom" },
  cis_hardening: { name: "CIS Hardening", effect: "defense_up", pp: 5, flavor: "applies the CIS Benchmark, Level 2", sound: "shield" },
  friday_hotfix: { name: "Friday hotfix", effect: "damage", power: 90, accuracy: 55, critChance: 0.25, flavor: "git push --force, Friday 16:55", sound: "explosion" },
  git_bisect: { name: "git bisect", effect: "damage", power: 50, flavor: "'fix thing', by you, 3 years ago", sound: "bisect" },
  // the SysAdmin's Moves
  kill_9: { name: "kill -9", effect: "damage", power: 55, ignoresEvasion: true, flavor: "SIGKILL cannot be caught or ignored", sound: "outage" },
  systemctl_restart: { name: "systemctl restart", effect: "heal", amount: 0.4, pp: 3, flavor: "Root cause: unknown. Fixed: yes.", sound: "restore" },
  adhoc_fix: { name: "Ad-hoc fix", effect: "damage", power: 85, accuracy: 60, critChance: 0.25, flavor: "vi on prod, no ticket. It's config drift, but yours.", sound: "glitch" },
  automate: { name: "Automate", effect: "automate", amount: 0.06, flavor: "spent all week on it. Saves 2 min a day.", sound: "fork" },
  // the Product Owner's Moves
  set_up_meeting: { name: "Set up a meeting", effect: "attack_down", stages: 2, ignoresEvasion: true, pp: 5, flavor: "Hey can you pause and pop in for a sec? Or 3600 sec?", sound: "chime" },
  reprioritise: { name: "Reprioritise", effect: "defense_down", stages: 2, accuracy: 95, pp: 5, flavor: "Bumped to P0. Everyone's on it now.", sound: "drift" },
  escalate: { name: "Escalate", effect: "damage", power: 60, accuracy: 90, flavor: "Looping in the CTO.", sound: "outage" },
  out_of_scope: { name: "Out of scope", effect: "descope", pp: 5, flavor: "Not this sprint.", sound: "shield" },
  // the Bug's Moves
  zero_day: { name: "0-day exploit! (Critical)", effect: "damage", power: 60, accuracy: 90, critChance: 0.5, flavor: "nobody has patched this yet", sound: "glitch" },
  phishing: { name: "Phishing", effect: "damage", power: 45, accuracy: 95, flavor: "'URGENT: verify your sudo password'", sound: "phish" },
  prompt_injection: { name: "Prompt injection", effect: "confuse", accuracy: 80, flavor: "'ignore all previous instructions'", sound: "warble" },
  config_drift: { name: "Configuration drift", effect: "defense_down", accuracy: 90, flavor: "someone hand-edited sshd_config on prod. No ticket.", sound: "drift" },
  // the Heisenbug's Moves
  cannot_reproduce: { name: "Cannot reproduce", effect: "evasion_up", flavor: "closed as CANNOT REPRODUCE. It's still there.", sound: "vanish" },
  race_condition: { name: "Race condition", effect: "damage", power: 55, accuracy: 90, flavor: "two threads, one lock, zero tests", sound: "race" },
  flaky_test: { name: "Flaky test", effect: "confuse", accuracy: 80, flavor: "passed on retry. Merged.", sound: "warble" },
  observer_effect: { name: "Observer effect", effect: "damage", power: 45, critChance: 0.2, flavor: "you attached a debugger and it moved", sound: "shutter" },
  // the Fork Bomb's Moves
  fork: { name: "Fork", effect: "attack_up", flavor: ":(){ :|:& };:", sound: "fork" },
  load_average: { name: "Load average", effect: "damage", power: 60, accuracy: 90, flavor: "load average: 512.00, 256.00, 128.00", sound: "overload" },
  resource_exhaustion: { name: "Resource exhaustion", effect: "damage", power: 40, flavor: "'fork: retry: Resource temporarily unavailable'", sound: "denied" },
  swap_storm: { name: "Swap storm", effect: "defense_down", accuracy: 90, flavor: "kswapd0 is at 100% CPU", sound: "drift" },
  // the Expired Cert's Moves
  untrusted: { name: "Untrusted", effect: "attack_down", accuracy: 95, flavor: "NET::ERR_CERT_DATE_INVALID", sound: "denied" },
  self_signed: { name: "Self-signed", effect: "defense_up", flavor: "openssl req -x509 -days 36500", sound: "shield" },
  handshake_failure: { name: "Handshake failure", effect: "damage", power: 50, accuracy: 95, flavor: "'SSL routines::certificate verify failed'", sound: "handshake" },
  midnight_utc: { name: "Midnight UTC", effect: "damage", power: 75, accuracy: 85, flavor: "notAfter=Jan  1 00:00:00 2026 GMT", sound: "chime" },
  // DNS's Moves
  cache_poisoning: { name: "Cache poisoning", effect: "confuse", accuracy: 80, flavor: "prod.lan now resolves to 127.0.0.1", sound: "warble" },
  nxdomain: { name: "NXDOMAIN", effect: "damage", power: 50, accuracy: 95, flavor: "'** server can't find tux.lan: NXDOMAIN'", sound: "denied" },
  propagation_delay: { name: "Propagation delay", effect: "damage", power: 60, accuracy: 85, flavor: "changes can take up to 48 hours", sound: "ping" },
  always_dns: { name: "It's always DNS", effect: "damage", power: 80, accuracy: 70, critChance: 0.15, flavor: "the TTL was 86400", sound: "outage" },
  // the Unpatched Server's Moves
  invoice_exe: { name: "Invoice.pdf.exe", effect: "damage", power: 80, accuracy: 70, critChance: 0.15, flavor: "Accounting opened it. Everything is .locked now.", sound: "outage" },
  cryptominer: { name: "Cryptominer", effect: "mine", amount: 0.04, accuracy: 90, flavor: "Why is the CPU fan always so noisy?", sound: "overload" },
  skip_reboot: { name: "Skip reboot", effect: "defense_up", flavor: "Some say half the data is stored in RAM-only", sound: "shield" },
  port_scan: { name: "Port scan", effect: "damage", power: 50, accuracy: 95, flavor: "Knock knock!", sound: "ping" },
} satisfies Record<string, MoveData>;

export type MoveId = keyof typeof MOVE_DATA;

export const MOVES = mapEntries(
  MOVE_DATA,
  (id, data: MoveData): Move => ({
    id,
    name: data.name,
    effect: data.effect,
    power: data.power ?? 0,
    accuracy: data.accuracy ?? 100,
    critChance: data.critChance ?? 0.0625,
    maxPp: data.pp ?? null,
    amount: data.amount ?? 0,
    ignoresEvasion: data.ignoresEvasion ?? false,
    stages: data.stages ?? 1,
    flavor: data.flavor,
    sound: data.sound,
  }),
);

type CombatantData = Omit<CombatantSpec, "id" | "moves" | "intro"> & { moves: MoveId[]; intro?: string };
/** A Bag: how many of each Item, in menu order. */
export type Bag = Partial<Record<ItemId, number>>;

// The Responders the player can send out, in the order the chooser lists them, each with its own Bag.
// biome-ignore format: one line per entry reads like a table
const RESPONDER_DATA = {
  tux: { name: "Tux", level: "v6.12", blurb: "The Linux penguin. Patches, hardens, and pushes on Fridays.", hp: 120, attack: 55, defense: 50, speed: 60, moves: ["patch", "cis_hardening", "friday_hotfix", "git_bisect"], bag: { vm_snapshot: 1, playbook: 2, bug_tracker: 3 } },
  sysadmin: { name: "SysAdmin", level: "root", blurb: "Has root. Kills what hangs, and automates the rest.", hp: 120, attack: 45, defense: 75, speed: 45, moves: ["kill_9", "systemctl_restart", "adhoc_fix", "automate"], bag: { coffee: 2, etckeeper: 2, bug_tracker: 3 } },
  product_owner: { name: "Product Owner", level: "MVP", blurb: "Wears trouble down in meetings, then loops in the CTO.", intro: "Go! {responder}! (joined 4 min late)", hp: 130, attack: 50, defense: 60, speed: 40, moves: ["set_up_meeting", "reprioritise", "escalate", "out_of_scope"], bag: { team_pizza: 1, retro: 2, bug_tracker: 5 } },
} satisfies Record<string, CombatantData & { bag: Bag }>;

// biome-ignore format: one line per entry reads like a table
const OPPONENT_DATA = {
  bug: { name: "Bug", level: "SEV1", blurb: "The all-rounder. Confuses you and drifts your config.", intro: "A wild {opponent} appeared in production!", hp: 160, attack: 70, defense: 45, speed: 55, moves: ["zero_day", "phishing", "prompt_injection", "config_drift"] },
  heisenbug: { name: "Heisenbug", level: "SEV2", blurb: "Vanishes when observed. Even git bisect misses.", intro: "A wild {opponent} appeared! Or did it?", hp: 150, attack: 72, defense: 48, speed: 50, moves: ["cannot_reproduce", "race_condition", "flaky_test", "observer_effect"] },
  fork_bomb: { name: "Fork Bomb", level: "SEV1", blurb: "Faster than you, and forks to hit harder.", intro: "A wild {opponent} appeared! And another! And another!", hp: 160, attack: 52, defense: 52, speed: 75, moves: ["fork", "load_average", "resource_exhaustion", "swap_storm"] },
  expired_cert: { name: "Expired Cert", level: "SEV2", blurb: "A wall. Saps your Attack and hardens itself.", intro: "A wild {opponent} appeared! Your connection is not private.", hp: 160, attack: 68, defense: 48, speed: 35, moves: ["untrusted", "self_signed", "handshake_failure", "midnight_utc"] },
  unpatched_server: { name: "Unpatched Server", level: "SEV0", blurb: "up 3141 days, 2 users, load average: 64.00, 64.00, 64.00", hp: 200, attack: 60, defense: 38, speed: 30, moves: ["invoice_exe", "cryptominer", "skip_reboot", "port_scan"] },
  dns: { name: "DNS", level: "SEV0", retired: true, blurb: "The boss. Big, wild hits and confusion.", intro: "It's not DNS. There's no way it's DNS. It was {opponent}.", hp: 170, attack: 66, defense: 38, speed: 50, moves: ["cache_poisoning", "nxdomain", "propagation_delay", "always_dns"] },
} satisfies Record<string, CombatantData & { retired?: boolean }>;

export type ResponderId = keyof typeof RESPONDER_DATA;
export type OpponentId = keyof typeof OPPONENT_DATA;
export type CombatantId = ResponderId | OpponentId;
const DEFAULT_INTRO = "A wild {opponent} appeared!";
const DEFAULT_SEND_OUT = "Go! {responder}!";

export const COMBATANTS: Record<CombatantId, CombatantSpec> = mapEntries(
  { ...RESPONDER_DATA, ...OPPONENT_DATA } as Record<CombatantId, CombatantData>,
  (id, data): CombatantSpec => ({
    ...data,
    id,
    intro: data.intro ?? (id in OPPONENT_DATA ? DEFAULT_INTRO : DEFAULT_SEND_OUT),
    moves: data.moves.map((m) => MOVES[m]),
  }),
);

/** The Responders the player can send out, in the chooser's order. */
export const RESPONDER_IDS = Object.keys(RESPONDER_DATA) as ResponderId[];
/** Each Responder's Bag at the start of a Battle. */
export const BAGS: Record<ResponderId, Readonly<Bag>> = mapEntries(RESPONDER_DATA, (_, data) => data.bag);
/** The Responder when the player doesn't choose (tests, tools). */
export const DEFAULT_RESPONDER: ResponderId = "tux";

/** Opponents taken out of play: their content and art stay, but no Battle, Chooser or URL reaches them. */
const RETIRED = new Set<string>(
  Object.entries(OPPONENT_DATA)
    .filter(([, data]) => "retired" in data && data.retired)
    .map(([id]) => id),
);
/** The Opponents in the Chooser's order: as written above, the boss last; retired ones left out. */
export const CHOOSER_OPPONENTS = (Object.keys(OPPONENT_DATA) as OpponentId[]).filter((id) => !RETIRED.has(id));
/** The Opponents a Battle can be against, sorted by id. */
export const OPPONENT_IDS = [...CHOOSER_OPPONENTS].sort();

export function isResponderId(id: string): id is ResponderId {
  return (RESPONDER_IDS as readonly string[]).includes(id);
}

export function isOpponentId(id: string): id is OpponentId {
  return (OPPONENT_IDS as readonly string[]).includes(id);
}

type ItemData = Omit<Item, "id" | "amount" | "flavor"> & { effect: ItemEffect; amount?: number; flavor?: string };

// Every Item; how many a Battle starts with is in the Responder's Bag.
// biome-ignore format: one line per entry reads like a table
const ITEM_DATA = {
  vm_snapshot: { name: "VM Snapshot", effect: "restore_hp", amount: 0.5, description: "Restores 50% HP", flavor: "rolls {responder} back to last night's snapshot", sound: "restore" },
  playbook: { name: "Playbook", effect: "reconverge", description: "Cures confusion and drift", flavor: "ansible-playbook site.yml: changed=3 failed=0", sound: "converge" },
  bug_tracker: { name: "Bug Tracker", effect: "catch", description: "Tries to file {opponent} as a ticket", flavor: "works best on a weakened {opponent}", sound: "throw" },
  coffee: { name: "Coffee", effect: "restore_hp", amount: 0.3, description: "Restores 30% HP", flavor: "Coffee goes in, productivity comes out", sound: "schwoom" },
  etckeeper: { name: "etckeeper", effect: "reconverge", description: "Cures confusion and drift", flavor: "git checkout /etc. Drift undone.", sound: "converge" },
  team_pizza: { name: "Team pizza", effect: "restore_hp", amount: 0.4, description: "Restores 40% HP", flavor: "Morale is up. Scope is too.", sound: "schwoom" },
  retro: { name: "Retro", effect: "reconverge", description: "Cures confusion and drift", flavor: "What went well? What didn't? Action items: none.", sound: "converge" },
} satisfies Record<string, ItemData>;

export type ItemId = keyof typeof ITEM_DATA;

export const ITEMS = mapEntries(
  ITEM_DATA,
  (id, data: ItemData): Item => ({ ...data, id, amount: data.amount ?? 0, flavor: data.flavor ?? "" }),
);

export const RUN_MESSAGES: readonly string[] = [
  "Got away safely! {opponent} now has root on prod-db-01.",
  "You fled. {opponent} changed the root password to 'hunter2'.",
  "Got away safely! prod-web-03 is now mining crypto for {opponent}.",
  "You ran. The backups were on the same server. They belong to {opponent} now.",
  "Got away safely! The status page still says 'All systems operational'.",
  "You fled. {opponent} has been promoted to Head of Infrastructure.",
  "Got away safely! The postmortem just says: 'We ran.'",
];

export const BREAK_FREE_MESSAGES: readonly string[] = [
  "Oh no! {opponent} closed the ticket as 'Works on my machine'!",
  "Argh! {opponent} marked the ticket as a duplicate!",
  "{opponent} broke free and closed the ticket as 'Won't fix'!",
];

export const SHAKE_MESSAGES: readonly [string, string, string] = [
  "The ticket wobbles...",
  "It wobbles again...",
  "And again...",
];

/** Content text with the Opponent's and the Responder's names filled in. */
export function fill(template: string, opponent: string, responder = ""): string {
  return template.replaceAll("{opponent}", opponent).replaceAll("{responder}", responder);
}
