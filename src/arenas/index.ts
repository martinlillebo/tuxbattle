/** Arenas: the backdrop behind the Battle, with platforms, moving details and Weather. Purely cosmetic. */
import { Bedroom } from "./bedroom";
import { Cloud } from "./cloud";
import type { Arena } from "./common";
import { Noc } from "./noc";
import { Route } from "./route";
import { ServerRoom } from "./server-room";

export * from "./common";

/** In the order `b` cycles through them. */
export const ARENAS: readonly Arena[] = [new ServerRoom(), new Noc(), new Bedroom(), new Route(), new Cloud()];
