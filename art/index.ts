/** Every sprite sheet's art, by sheet name: `bun tools/sprites.ts` writes them all, and a test checks they match. */
import type { SheetName } from "../src/sprites";
import { bug } from "./bug";
import { dns } from "./dns";
import { expiredCert } from "./expired_cert";
import { forkBomb } from "./fork_bomb";
import type { Art } from "./grid";
import { heisenbug } from "./heisenbug";
import { productOwner } from "./product_owner";
import { sysadmin } from "./sysadmin";
import { tracker } from "./tracker";
import { tux } from "./tux";
import { unpatchedServer } from "./unpatched_server";

export const ART: Record<SheetName, Art> = {
  tux,
  sysadmin,
  product_owner: productOwner,
  bug,
  heisenbug,
  fork_bomb: forkBomb,
  expired_cert: expiredCert,
  dns,
  tracker,
  unpatched_server: unpatchedServer,
};
