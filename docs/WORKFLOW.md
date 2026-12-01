# Workflow: controller, implementers, reviewer

How a session splits work between models, for the most quality per token: Opus spends tokens on judgement, Sonnet on volume.

## Roles

- **Controller:** the main session, Claude Opus 5.5. Talks to the user, plans steps, writes briefs, reviews, and owns git, `docs/` and `GLOSSARY.md`. Does architecture, cross-cutting refactors and any change under about 50 lines itself: below that, a brief and a review cost more than the work.
- **Implementer:** a `general` subagent on `github-copilot/claude-sonnet-5.5`. Builds one brief.
- **Reviewer:** a `general` subagent on `github-copilot/claude-opus-5.5` with a fresh context, for risky steps only (see Review).

## A step

1. Pick a step: one Status row or part of one, about 50–400 changed lines, with a checkable done.
2. Write the brief and dispatch the implementer.
3. Review the result: `git diff --stat`, then the diffs that matter. Look at renders at `--zoom 2`, the size they're judged at; zoom in only to locate a fault.
4. Send fixes to the **same** implementer session (`sessionID`): one round, every finding in it. Fix what's left after that yourself.
5. Add the reviewer if the step qualifies.
6. Update the SPEC and its Status table, then commit.

Parallel: at most two implementers, on disjoint files (two art files; an Arena and a sound). They share one working tree, so each runs `bun run typecheck` and its own tests, and reports failures in the other's files instead of fixing them. The controller runs `bun run check` once both are done.

## The brief

A subagent starts knowing nothing of the conversation. The brief carries:

- **Goal:** the behaviour, the SPEC headings to read, and the reference files to look things up in.
- **Files:** which to change; everything else stays as it is.
- **Done:** the checks that prove it: `bun run check` green, plus for visual work the exact render command and what the PNG must show.
- **Decisions** already made, so the implementer doesn't remake them.
- The line "Follow *Implementers* in `docs/WORKFLOW.md`."

## Implementers

- The brief replaces `AGENTS.md`'s session start and end: read only the SPEC sections and files it names.
- Git, `docs/` and `GLOSSARY.md` belong to the controller; put suggested changes to them in the report.
- Work inside the brief's files. When the work needs a file outside them, stop and report why.
- Done means the brief's checks pass. For visual work, look at your own render and fix what's off before reporting.
- Report in under 150 words: files changed, anything not done or different from the brief, PNG paths, open questions. The controller reads the diff from git.

## Review

The controller reads every diff. A fresh-context reviewer is added when a step changes the rules (`src/battle.ts`, `src/model.ts`), the Turn replay or scene flow, input, or the audio output, or runs past about 300 lines: places where a bug passes both the tests and a screenshot. Art and content-only steps get no reviewer.

The reviewer's brief: the diff command (`git diff`, or `git diff <sha>..HEAD`), the step's goal and its SPEC headings. It reports blockers and should-fixes only (behaviour that contradicts the SPEC, bugs, rules without a test), each with `file:line` and a one-line fix, in under 300 words. Biome and `tsc` already cover style and types. The controller decides which findings go back to the implementer.
