# Where things stand

For a new session: read this first, then docs/SPEC.md. Keep it current as pieces get finished. Last updated 2026-12-24.

Branch: `jog-and-deaths`, started from main at d29ddb2. The game code on it is still the same as main.

## The user's big message, word for word
Pasted by the user on 2026-12-24.

> Read CLAUDE.md, docs/NEXT.md and docs/SPEC.md. Below is the big message that docs/NEXT.md says is missing. Copy it into docs/NEXT.md word for word, commit that, then do everything in order with small commits, pushing as you go. Stay on the jog-and-deaths branch.
>
> 1. Fix the Code Reviewer's findings 1 to 5 and leave 6. Then run the never orders and spam tests.
>
> 2. Moving faster (both sides)
> - Men jog across open ground: when they first come in, and when they're sent on. The jog is 170 figure units a second, about 41.6 pixels a second for a rifleman. Each unit has its own jog speed in its data, all the same for now. Nobody runs.
> - They brake to a stop at a wall or to shoot, as in "Jog to a stop". Start braking early enough that they stop on the right spot and their feet never slide.
> - Keep the walk for short moves, like stepping into place in the line. Climbing speed stays as it is.
> - Copy the look from "Jogging", including how each gun is carried and the hand staying on the gun.
>
> 3. New legs
> - While a man walks or jogs, his legs are thigh and shin with a knee (GAITS on the page). Standing legs stay one block.
> - Change the spec line that says no knees.
>
> 4. More rifle deaths, from the page
> - Often: the normal fall, "Down on one knee", "Spun around".
> - Rare, only when few men are dying at once: "Last shots", "Leaning on his rifle", "Rolling helmet". The shots in "Last shots" are only for looks and hit nobody.
> - The headshot stays as it is. Save "Out of his boots" for a bigger gun later.
> - Men near each other never get the same death right after one another.
> - Put how often each one happens in the data, and add all this to the spec. Special deaths for men behind a wall come later.
>
> 5. Test again
> - Run the same tests again after the jog, and the check for squads standing inside each other, so I can see what the jog changed.
> - Keep climbsPastFriends on and limitsLanes off. Don't try to fix spamming now. Add to the step 5 goal in the spec that spamming one lane is the strongest plan today, with the numbers.
>
> Run the Code Reviewer once at the end, on everything, and show me what it finds. Don't merge into main. Then stop so I can play it, and keep the report short and simple.

## Changed after the big message: "Out of his boots" is for explosions only
The user, 2026-12-24. This replaces the line in the message about saving it for a bigger gun.
* It is never for bullets, whatever their size.
* Use it when a blast lands close to a man but not right on him: he is thrown and his boots stay standing. His gun stays in one piece.
* Not now. It belongs to the mortar step (step 6). The spec has it too.

## Decided: everyone jogs, nobody runs
The user dropped the run completely:
* Every unit only jogs, assault troops too.
* Each unit gets its own jog speed number in its data, all the same for now, so assault troops can be made a bit faster in step 5.
* Ignore "Running" on the animation page, and `RUN` and `GAITS.run` in its code. Don't port them.

This came after the big message. Where they disagree, this counts. The spec has it too, marked as not built.

## What is left
1. [ ] Fixes 1 to 5 from the Code Reviewer, below. None are started.
2. [ ] Moving faster: the jog, see above. Other details are in the message.
3. [ ] New legs. Details are in the message.
4. [ ] More rifle deaths. Details are in the message.
5. [ ] Test again: at least the never orders and spam battles, because fix 2 makes the enemy stronger and faster men change the numbers.

What the animation page already has for 2 to 4. This is what was found there, not what the user asked for:
* New scenes: Jogging, Running, Jog to a stop, Speeds side by side.
* `WALK`, `JOG` and `RUN` hold the speeds, in figure units a second: 100, 170 and 235. At game size (36 pixels for 147 units) that is 24.5, 41.6 and 57.6 pixels a second. The game walks at 24.5.
* `GAITS`, `runFoot`, `runFeet`, `SHANK` and `drawWalker` draw the bending legs. A leg is one straight block while he stands. The walk changed too, not only the jog. `BRAKE` is the 0.4 second stop. `CARRY` is how each gun is held at a jog.
* Bullet deaths: Rolling helmet, Last shots, Down on one knee, Spun around, Leaning on his rifle, Out of his boots. They share `rifleHit`. The game only has `fallDeath` and `headshotDeath`, in `src/data/effects.ts`, played by `src/render/fallen.ts`.
* The spec still says soldiers have no knees (the line about the plain block style). Update it when the new legs are built, and take "not built yet" off the jog line when that is.

## Done, all on main
* Clicking a man always means his own squad. Squads don't leave a wall when friends stand still just past it.
* New looks: sandbags, Garand, Browning, Thompson with its sling, 2.4 second rifle reload, casings, guns that fall in one piece, exact screen pixels. Nobody carries the Browning or Thompson until step 5.
* New squads climb over a wall friends hold. Settings in `src/data/rules.ts`: `climbsPastFriends` (on) and `limitsLanes` (off).
* The lane arrow shows whether a squad will take the wall or climb past it.
* The spec has all of this, the Game Designer's findings and a goal for step 5.
* At d29ddb2 all 243 tests pass and the build works.

On this branch so far: the animation page with jogging and bending legs, the test scripts in `sims/`, this file, and new rules in CLAUDE.md.

CLAUDE.md now allows pushing: this branch after each finished piece, main only after the user has played it and likes it. The user's cut off line about knees was finished with "animation page".

The user has not yet said whether they like the climbing rule or the new looks after playing them.

## The Code Reviewer's findings
It checked f0c3790..d29ddb2. **The user said to fix 1 to 5 and leave 6.** None are done yet. Line numbers are from d29ddb2.

### 1. [ ] Standing men jump up onto the wall in one step
* Where: `climbFrom` in `src/game/line.ts:91`, seen through `src/render/soldiers.ts:194`.
* When a squad is ordered off its wall, the three men who stood 20 behind it walk to 12 and then snap about 8 pixels up in one step. The two kneeling men, who start at 12, rise smoothly.
* Why: `climbFrom` starts the climb at 12 for the whole squad, the smallest `behind` in the line. At 12 the wall height is already about half. The slow start (`pace`, `getGoing`) hides it only for the kneeling men.
* It happens for every full squad, both directions: 241 steps with a jump over 2 pixels, in 658 climbs.
* Fix: start each man's climb from his own place, `max(climb.from, -his own behind)`, remembered in `breakLine` before `place` and `inLine` are cleared. A trial cut the biggest step from 8.2 to 0.8 pixels, and the jumps from 241 to 32. The rest are probably men who had not reached their place yet, because the trial used 12 for them. Use their real distance from the wall.
* Check with `node sims/review/climbJumps.ts`, and add a test on the biggest height change per step.

### 2. [ ] The enemy leaves its wall when friends already hold the next one
* Where: `squadsToSend` in `src/game/orders.ts:85`.
* Example: the enemy holds both walls in a lane, a third squad fights in the open past them, and a new one comes in. The code takes the "two held up squads" branch and orders the squad off the first wall, which then stands empty.
* That branch is only meant for when the player holds the enemy's first wall, but it never checks that.
* With climbing on and the limit off: 45 of 110 orders off a wall, about 4 per battle. It is 0 with the limit on, and 0 with climbing off.
* Fix: only take the branch when the side's own squad does not hold its first wall: `firstWall(world, lane, direction)?.holder?.direction !== direction && mine.some(...)`. In a trial, all 61 orders then went to a free wall and the tests still passed.
* Check with `node sims/review/route.ts` (`order:nextHeldByFriend` should be gone), and add a test.

### 3. [ ] Test gaps
Each of these was broken on purpose and all 237 tests outside the long battles still passed.

Rules:
* "Never stops behind a friend's wall to shoot" (`isRushing` in `src/game/walls.ts`). The test at `src/game/climbPast.test.ts:46` passes for the wrong reason: the enemy is over 300 away, so the squad would not stop anyway. Put the enemy 200 to 280 away, with room to land.
* What the enemy sends with climbing on (`squadsToSend`): the "front one of two" rule and the whole open fight check.
* `landsBeyond` in `src/game/spacing.ts`.
* `routeOf`: the check for a wall both sides touched, and a first wall held by the enemy when climbing is off.

Drawing:
* The slow start of the climb (`src/render/soldiers.ts:194`).
* The casing direction for squads walking left.
* The position of the lane arrow's tip.
* The exact pixel size in `fitCanvas`.
* A fallen gun really being drawn above the cubes in `soldiers.ts`. Only the helper is tested.
* Every block of a dropped gun falling. Dropping just one block passes.

### 4. [ ] Outdated lines about guns breaking
`docs/SPEC.md:208` and the comment at the top of `src/data/ww2/guns.ts` still say a gun breaks into blocks when the man dies. Only a shell or bomb right on him does that.

### 5. [ ] Spec wording on climbing
The spec says each man starts slowly, and that squads sent past a friend's wall climb the same way. Squads that walk up to a wall climb at full speed. It looks smooth, so change only the text.

### 6. Leave this one
A man stepping sideways just past a wall can count as on it for a moment and lower his gun. It is rare and hard to see. The user said to leave it.

It also saw two men from different squads overlap for about a second, once, with the limit on and one lane. Nobody looked into it.

## Test results so far
All with rifles only, at d29ddb2, before any of the fixes.

### Battles
16 battles of 5 minutes per row. "Reached the end" means a player's squad got to the enemy's edge.

| Player | Rule | Men lost / killed | Reached the end |
|---|---|---|---|
| Never orders | Waiting rule | 795 / 2237 | 0 |
| Never orders | Climbing, limit off | 570 / 2280 | 15, after about 89 s |
| Never orders | Climbing, limit on | 922 / 2154 | 0 |
| Random orders | Waiting rule | 1009 / 2069 | 15, after about 77 s |
| Random orders | Climbing, limit off | 952 / 2131 | 15, after about 76 s |
| Random orders | Climbing, limit on | 927 / 2193 | 15, after about 82 s |
| Same simple orders as the enemy | Waiting rule | 1291 / 2034 | 13, after about 113 s |
| Same simple orders as the enemy | Climbing, limit off | 929 / 2171 | 14, after about 114 s |
| Same simple orders as the enemy | Climbing, limit on | 1082 / 2214 | 13, after about 151 s |
| Spams the middle lane | Waiting rule | 1935 / 740 | 0 |
| Spams the middle lane | Climbing, limit off | 182 / 2370 | 16, after about 79 s |
| Spams the middle lane | Climbing, limit on | 870 / 1780 | 0 |

**With the limit off, spamming one lane is the strongest plan.** Squads don't die in the open, because friends on the walls cover them. Step 5 is meant to answer that. Keep the limit off until then, as the user asked.

### Walls
How often the attackers win, 400 attacks each (top / middle / bottom lane):

| Attack | Waiting rule | Climbing rule |
|---|---|---|
| One squad alone | 0 / 0 / 0% | 0 / 0 / 0% |
| Two against one, support from the wall behind | 93 / 99 / 68% | 98 / 98 / 89% |
| Two against one, support from the next lane | 93 / 97 / 92% | 93 / 97 / 92% |
| Two against two | 22 / 39 / 2% | 43 / 79 / 32% |
| Three against two | 100 / 100 / 99% | 100 / 100 / 100% |

The limit does not matter here, because it only blocks new cards. The 2.4 second reload and the slower climb changed nothing by more than 3 points.

### Other checks
* No standing squads inside each other in 34 random and spam battles of 10 minutes, or in 6 battles with a squad every 3 seconds in one lane.
* A big battle runs at a steady 60 frames a second, about 3 ms of work per frame. At most 63 casings were out in that check, the cap is 160.
* On a mirrored map neither direction has an advantage.
* The lane arrow was right for 423 of 432 squads, in battles without player orders. The rest were walls that changed hands on the way.

## How to run the tests
Unit tests and build: `npx vitest run` and `npm run build`.

The battle scripts are in `sims/`, run from the project folder. They are quick test tools, not game code, and are not type checked. Run at most 6 at once, split over seeds or lanes. The rules are JSON put on top of `src/data/rules.ts`: `'{}'` is climbing with no limit, `'{"limitsLanes":true}'` adds the limit, `'{"climbsPastFriends":false}'` is the waiting rule.

| Command | What it does |
|---|---|
| `node sims/battle.ts '{}' never 1-8` | The battles table. Modes: `never`, `random`, `logic`, `spam`. Run 1-8 and 9-16 and add them up. `mine` is men lost, `theirs` killed, `past` enemy squads past the player's first wall, `cards` cards used, `ends` battles where the end was reached, `first` the average second. |
| `node sims/walls.ts '{}' 0 400 0` | The walls table for one lane (0 top, 1 middle, 2 bottom). Average men lost in the wins is in brackets. |
| `node sims/inside.ts '{}' 1-2 spam v` | Squads standing inside each other, 10 minute battles. Modes: `random`, `spam`, `flood`. |
| `node sims/crowd.ts '{}' 1-2` | Men of one squad stuck in the same spot. |
| `node sims/casings.ts` | How many casings are out at once. |
| `node sims/duel.ts '{"name":"test","minutes":5,"a":{"in":"card","orders":"never"},"b":{"in":"wave","orders":"logic"}}' 1-4` | The Game Designer's battles, with a trial version of morale and winning. `orders`: `never`, `random`, `logic`, `smart`. `"in":"gather"` on b is the gathered attack. Its passing and filling counts stay 0 here, because they needed the designer's trial rules. |
| `node sims/review/climbJumps.ts` | Finding 1. |
| `node sims/review/route.ts` | Finding 2, and where new squads end up compared with the lane arrow. It gives random orders, which change where squads go, so many differences are normal. The 423 of 432 above was measured without orders. |
| `node sims/review/checks.ts 6 600` | Stuck, overlapping and too close squads (battles, seconds). |
| `node sims/review/fair.ts` | Whether one direction has an advantage. |
| `node sims/review/view.ts` | Time per rules step and per drawing with up to 640 men. |

Pictures: the scripts in `sims/browser/` use Chrome without a window, and save to a `piecemeal-sims` folder in the system's temporary folder (or to `OUT`).
* `smooth.mjs` (frame times and pictures of a big battle), `arrow.mjs`, `bags.mjs` and `sharp.mjs` need `npm run build` and then `npx vite preview --port 4391`. Stop that server afterward.
* `death.mjs` and `cmp.mjs` need `node sims/browser/bundle.mjs` first. `cmp.mjs guns '[{},{"kneel":1}]' rifle` compares a figure with the animation page.

## Good to know
* The user's own dev server is on http://localhost:5173. Leave it running. Vite allows only one per project, so use the preview server above for checks.
* The user edits docs/animation-reference.html while work goes on. Don't undo that. Check `git status` before adding files in docs.
* The sandbags' near edge is 33.5 instead of the page's 38, so they stay out of the lane below. That is on purpose.
* The gun comparison differs a little for the Browning and Thompson. Only the uniform color and the recoil differ, because their units don't exist yet.
* `landingOf` in `src/game` keeps the ground past a wall free before anyone climbs, and `claimOf` in `spacing.ts` keeps a wall squad's whole line. Making either smaller puts squads inside each other. If men get faster, run `inside.ts` and the long battle tests again.
* Things tied to walking speed: `getGoing`, `setOffGap`, `regroupTime`, `spreadTime` and `fallInSpeed` in the rules, and `cycleLength` in `src/render/walk.ts`, which keeps feet from sliding.
* The Game Designer also found: two squads in a row into one lane beat one every 30 seconds (80% against 57% in the top lane), and sending the front squad off first is usually worse than letting the new one climb past. Decide in step 5 whether machine gun teams climb past friends too.
* Use at most 6 processes for simulations, and keep scripts to about a minute.
