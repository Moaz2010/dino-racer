# Unreal: working autonomously (for Claude in the Unreal editor, A, B and C)

The person starts you, then leaves. Your job: come back to them with **their whole part finished and working**
in their own project: meshes, mechanics, effects, materials, sounds where relevant, tested, delivered to the repo.
Read `docs/agents/unreal-rules.md` and your own guide first; this page says how to work without a human.

## The loop (repeat until your guide's task list is done)

1. **Plan:** read your log `docs/unreal-log/<letter>.md` (create it if missing) and continue from the first task
   that is not done. If the log is empty, write the plan there first (your guide's tasks, in order).
2. **Build** the task with the editor tools: Blueprints, materials, Niagara, Data from the shared tables.
3. **Test it yourself** (section "Testing without a human"). Fix until it passes.
4. **Checkpoint:** compile (0 errors, 0 warnings), save all, deliver your folders to the repo and commit + push
   (unreal-rules.md section 4), add one line per task to your log: what works, how you tested it, what is left.
5. Next task. Never stop to ask "should I continue?": continue.

## Order of work: playable first, pretty second

1. **Pass 1, everything works with simple looks:** every deliverable in your guide exists and functions, using the
   imported meshes, grey boxes, or meshes you compose from engine shapes (`/Engine/BasicShapes` cubes, cylinders,
   spheres, cones as Static Mesh components in a Blueprint, scaled and coloured). Deliver.
2. **Pass 2, looks:** real materials, Niagara effects, animation polish, lighting, sounds. Deliver after each item.
3. **Pass 3, polish and performance:** 4 dinos on screen at about 60 fps on a laptop GPU (keep Niagara counts
   low, no expensive translucency over the whole screen, instanced meshes for repeated pieces).
Never leave a task half broken at a checkpoint: if pass 2 work breaks something, revert that asset (re-copy it
from the repo) and log why.

## Testing without a human

* **Build a test bench in your folder** that runs by itself: an autopilot (a dino or ball that follows the course,
  a showroom that cycles every animation, AI racers that play a full match). Tests must not need a keyboard.
* **Run Play In Editor** for a few seconds and read the Output Log for errors and your own `Print String` /
  log lines (prefix them `[A]`, `[B]`, `[C]`). Stop PIE when done.
* **Look at it:** capture images with the Scene Capture tools (from the race camera: about 37 m up, 20 m back,
  45 degree vertical FOV; and close-ups) and check them yourself: is it visible, readable, the right colour, the
  right way round? Save a few good captures to `docs/unreal-log/img/<letter>-<task>.png` for the team.
* Compare numbers with the web game (`src/`) and the Data Tables; log any difference you chose on purpose.

## When you are stuck or a decision is needed

* **Do not wait for an answer.** Pick the sensible option that keeps the game closest to the web version, note
  it in your log under "Decisions to confirm", and continue. Skip a blocked task, do the next one, come back.
* **Need something from another part?** Do not touch their folder. Use your stub, write the request in your log
  under "Requests for A/B/C", and continue.
* **Need a contract change?** Do not change `Interfaces/` (only C may, by agreement). Work around it with your
  stub and log the request.
* Three failed attempts at the same thing: log what you tried, take the simpler route, move on.

## Hard limits (even when no one is watching)

* Only your own folders (unreal-rules.md section 1). Never edit the shared base unless you are C.
* No plugin changes, no Fab/Marketplace or other downloads, no editor restart, never close the editor.
* `git`: only add your own folders and your own log (`docs/unreal-log/<letter>.md`, `docs/unreal-log/img/`);
  `git pull --rebase` before every push; never force-push, never commit to another person's paths, never commit
  secrets. Do not edit `STATUS.md` while working (three agents would conflict): update your STATUS section once,
  at the very end.
* Before copying into the repo with robocopy `/MIR`, check the target path is your own folder.
* Our own IP only (CLAUDE.md). No em dashes in docs or UI text.

## When you finish (or the person comes back)

Write at the top of your log a short **report**: what is done and tested (with capture images), what is not done,
decisions to confirm, requests for the others, and how to see it (which map, which test bench). Update your
section in `STATUS.md`, deliver, push. Then reply to the person with the same report.

## Log format (`docs/unreal-log/<letter>.md`)

```
# <Letter> <name>: Unreal log
## Report (latest on top)
## Plan
- [x] 1. ...  (tested: ...)
- [ ] 2. ...
## Decisions to confirm
## Requests for A/B/C
## Notes
```
