# The Battle emits Events with snapshots, and the UI replays them

Carried over from the terminal version of Tuxbattle. The rules resolve a whole Turn at once and return a list of Events. Each Event carries a copy of both Combatants as they were right after it happened. The battlefield, dialog box and sound then replay that list at their own pace. This keeps the rules synchronous, free of UI and easy to test, and the UI never reads live Battle state mid-animation. The cost: every visible step must exist as an Event, and an HP bar must show the Event's snapshot, not the live Combatant.

## Considered Options

- **Rules as an async function that awaits the UI between steps.** Rejected: the rules would depend on the UI, and tests would need to drive animations.
