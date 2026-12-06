/** Item animations: a table from Item id to the script that plays when the Item is used. */

import { type AnimationContext, hop, sip, throwTracker } from "./animations";
import type { ItemId } from "./content";
import type { Item, Side } from "./model";
import type { Script } from "./script";

export type ItemAnimation = (ctx: AnimationContext, user: Side) => Script;

export const ITEM_ANIMATIONS: Partial<Record<ItemId, ItemAnimation>> = {
  coffee: sip,
};

/** A catch throws the Bug Tracker; Items without an entry hop. */
export function* playItem(ctx: AnimationContext, user: Side, item: Item | undefined): Script {
  if (item?.effect === "catch") {
    yield* throwTracker(ctx);
    return;
  }
  const entry = item && (ITEM_ANIMATIONS as Partial<Record<string, ItemAnimation>>)[item.id];
  if (entry) yield* entry(ctx, user);
  else yield* hop(ctx.field.actors[user]);
}
