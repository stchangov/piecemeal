> The Game Designer's report and proposal for step 1 of the order in NEXT.md, from 2026-12-27. **Approved by the user the same day, all three rules and all four questions, and built on the branch `battles-and-orders`.** How it works now is in SPEC.md. The text below is the proposal as it was. Measured with the first rule for filling gaps, where at least 3 men went on.

# Battles and orders: what is wrong, and one proposal

**In short.** Today the battle is over after about 40 seconds, and orders do nothing. None of your four ideas fixes that alone. My proposal: an equal enemy that gathers and attacks together, squads that leave the map when they get through, and **an order needed to attack a wall the enemy holds**. With it, spamming a lane loses, never giving orders never gets through, and good orders often do. Not reached: you can still do without the machine gun.

## A. Why it is decided after a minute, and why orders don't matter

Measured on the rules with filling gaps, 20 battles of 5 minutes per player.

A player who never gives an order:

| After minute | My men | Enemy men | My walls | Enemy walls | My men past his last wall |
|---|---|---|---|---|---|
| 1 | 37 | 8 | 4.6 | 0.5 | 3 |
| 2 | 76 | 3 | 6 | 0 | 25 |
| 3 | 120 | 2 | 6 | 0 | 38 |
| 5 | 210 | 2 | 6 | 0 | 42 |

After about 40 seconds the enemy never again holds more than one wall. Why:

1. **You get nearly twice as many squads.** Your three cards bring 11 squads a minute, the enemy gets 6. He only sends riflemen, and one gun at the start.
2. **Whoever is ahead stays ahead.** Your men gather at his edge, about 40 of them. His squads come in one at a time and are shot one at a time. With equal squads the battle still tips after about 1 to 2 minutes, only now either side can win it.
3. **Squads do everything by themselves.** They climb past friends, attack and go to the far edge. All an order can do is take men off a wall. Never, random and good orders all lose 26 to 41 men and kill 149 or 150.
4. **What the enemy never does:** attack with several squads at once, bring assault troops or more guns, or send squads where he lost a wall.
5. **Grenades:** 1 or 2 per battle, because there is nobody left to throw at.

What an attack really needs, from 12 test fights per case in the top and middle lane, against a rifle squad on its wall with another one waiting behind it:

| I send | From behind | Men lost | Killed | I get the wall |
|---|---|---|---|---|
| One rifle squad | my gun | 6 to 7 | 1 to 2 | 0% |
| Rifles and assault together | my gun | 5 to 7 | 7 to 9 | 58 to 83% |
| Rifles and assault together | my rifles | 2 to 3 | 8 | 100% |

So the good decision is there: wait, gather the right squads, go together. Today the squads take it out of your hands.

## Goals and how I measured them

There is no win or lose yet, so I used a **trial morale**. It is only a measuring stick, not a proposal for the last step.
* Both sides start at 100. Every man lost costs 0.1. Every man who reaches the other side's edge costs that side 3, so 15 for a full squad. Each man of a gun team counts 2.5 times.
* A battle ends at 0 or after 5 minutes. **A clear win is a lead of 25 or more.** Nobody got that from kills alone. I first used 10, but kills alone can give that. Read the average lead too, which needs no line.

| Your wish | Goal |
|---|---|
| Exciting for 5 minutes | Walls change hands at least 5 times after minute 1. Neither side is down to one wall or none for good before about 3 minutes |
| Spamming one lane loses | At most 1 clear win in 10, in every lane |
| Good orders clearly beat none | A clear win at least twice as often, and a clearly better lead |
| All three classes needed | Without any one of them the lead is clearly worse |

All players see the same screen, have the same cards, do one thing a second at most, and it happens half a second later. The good player sends cards where he is weakest. He attacks when at least 10 men wait, usually with assault troops among them, and he is about 1.3 times as strong. He sends squads through once the way looks good, and does not strip a wall if nobody follows. He counts a gun as weak while it reloads. "Same cards, no orders" is the good player without his orders.

## B. All options compared

12 battles each, so these are rough (up to about 25 points off). Numbers are the average lead, from -100 to 100. "Decided" is when one side was down to one wall or none for good, for the player who never gives orders.

| Option | Good orders | Same cards, no orders | Never orders | Spam middle | Decided | Verdict |
|---|---|---|---|---|---|---|
| Today | 95 | 88 | 83 | 42 | 34 s | Everything wins |
| More guns: one in every lane and in every second squad | 62 | 60 | 60 | -76 | 64 s | Middle spam loses, top lane spam does not. Orders add nothing |
| Stronger enemy: as many squads as you | 25 | 76 | 71 | 19 | 92 s | Orders make it worse |
| Stronger and changing: as many squads, every fourth group is 3 at once | 76 | 91 | 77 | 54 | 66 s | Orders add nothing |
| Enemy takes his walls back | 88 | 82 | 87 | 42 | 38 s | No change |
| Nobody stays at the far edge | 98 | 98 | 98 | 98 | 34 s | No crowd, but over in 2 minutes |
| **Your ideas together, with mixed enemy squads, squads climb on as today** | 80 | **93** | **94** | -1 | 74 s | No orders is still best |
| The same, enemy gathers instead, order needed only at the last wall | 11 | 3 | -27 | -40 | 104 s | Orders hardly help |
| **Order needed to attack a held wall (the proposal)** | **73** | **-2** | **-25** | **-82** | 213 s | Reaches most goals |

The proposal with one part changed. In most of these rows all my men past the middle also left after a breakthrough. With and without that, the proposal itself came out the same.

| Change | Good orders | Same cards, no orders | Never | Spam middle | What goes wrong |
|---|---|---|---|---|---|
| Enemy squads every 10 seconds | 97 | 10 | 7 | 5 | Over in 2 minutes with good orders, spam no longer loses |
| Enemy brings only riflemen | 32 | -48 | -43 | -65 | A bit worse, no enemy grenades |
| No main attack lane | -5 | -9 | -37 | -71 | The enemy is as strong everywhere, orders stop paying |
| Enemy squads attack one by one | 57 | 10 | -28 | -51 | Less difference |
| Squads stay at the far edge | 66 | 0 | -30 | -83 | About 14 of my men stand there again |
| Enemy starts with a gun in every lane | 1 | -12 | -25 | -86 | Too hard. A good "hard" setting for later |

I also tried: enemy attacks of 2, 4 or 5 squads, attacks only when he outnumbers you, all your men in the lane leaving after a breakthrough (adds nothing), waiting guns that fire over their friends (no clear gain), and a 20 second gun card (no clear gain once the enemy gets as many squads).

## C. The recommendation

Three rule changes. They need no new button and no hidden bonus. Heavy fire still stops nobody and there is no lane limit.

### Rule 1. Attacking a wall the enemy holds takes an order
**This changes the climbing past you like, so it is your decision.** Squads still climb past friends by themselves to every free wall. They only stop behind friends if the enemy holds the next wall.

For a squad with no order and no wall, on both sides:
1. Look at the walls ahead, nearest first, and skip those friends hold.
2. The first other wall is free: it goes there by itself, as today.
3. An enemy holds it, or two squads fight over it: it waits behind the last friendly wall before it.
4. No friend holds a wall before that one: it goes on and attacks by itself. So lost ground near your own edge is fought for without an order.
5. Friends hold every wall ahead: it waits behind the last one. Going for the enemy's edge takes an order too.

Details:
* It waits in the place of the old waiting rule (`waitingSpot`), 14 behind the line, and further back behind a gun. The next squads queue 14 behind each other.
* Waiting men hold their fire until an enemy is within 150, have no cover and look as already in the spec.
* **Every waiting squad that stands takes an order, not only the front one.** So 3 clicks send 3 squads.
* If the enemy's wall becomes free, the waiting squads go by themselves. If the friends' wall becomes free, the first one takes it.
* A squad more than 4 past its waiting place, because friends got the wall first, goes on instead of turning back.
* Filling gaps: only the front one of the squads coming up gives men, so nobody jogs through waiting friends.
* Data: `waitsFor: 'attack'` in `src/data/rules.ts`. `'nothing'` is today's rule.

### Rule 2. Whoever gets through leaves the map
* When the front man of a squad reaches the far end of the lane (860 for you, 100 for the enemy), the squad has broken through. It is out of the battle, can't shoot and can't be shot. This is for both sides.
* The rules send one new event, `left`. The drawing lets the men jog on until they are off the picture. The trial has no drawing for this, they just vanish.
* An ordered squad runs on past enemies as today, so running through can cost it dearly.
* Later this is what should cost the enemy morale. It would replace "holding a zone" in the spec.
* Data: `breaksThrough: true` in `src/data/rules.ts`.

### Rule 3. The enemy gets as many squads as you, gathers, and attacks together
All numbers go in `waves` of the map data.
1. **How many:** one squad every 5.45 seconds, give or take 0.5 (`interval`, `intervalSpread`). That is 11 a minute, like your three cards. The first still comes at 6 seconds.
2. **Which:** a pile of 11: 6 rifle squads, 3 assault squads and 2 guns (`pile`). He draws at random and starts a new pile when it is empty. The gun in the middle at the start stays.
3. **Guns:** a gun goes to a lane where he has none, at random if there are several. If every lane has one, he draws until it is no gun and puts the gun back.
4. **Main attack lane:** every second squad goes to one lane, the first at random (`focus: 2`). The others are spread over the lanes as today. Guns follow point 3 instead.
5. **The attack** (`push: [3]`): when at least 3 squads that are not guns wait behind a wall of his, with one that has grenades among them (`pushNeeds`), all of them get the order at the same moment. With 5 waiting they go without grenades too (`pushMost: 5`). Whoever has no room yet goes as soon as he has.
6. If a gun waits there too, the squad on the wall joins the attack and the gun takes the wall.
7. After an attack out of the main lane, one of the other two becomes the main lane, at random.
8. If you hold no wall in a lane, his squads there go on one by one after 2 seconds, as today. His guns never get an order.

The enemy's assault troops use your squad's numbers, in gray (`enemyAssaultTrooper` in `units.ts`), so **they throw grenades at you**.

### What you will see
* Your squads collect behind your front wall and wait for your click. You decide when they go, how many, and with whom.
* You see the enemy collect behind his wall. Two squads there with a third coming means: an attack is near, in this lane. Strengthen it, or hit a lane he left thin.
* Squads that get through jog off the map. Nobody camps at his edge.

### How much code
The trial is about 230 changed lines of game code, including the options that lost. I expect about 120 lines of rules, about 50 for the drawing (jogging off, the arrow on waiting squads, and the deploy marks, which must follow rule 1 in `routeOf` and `willStop`), and about 200 lines of tests.

**Fix this while building.** In 20 battles of 10 minutes with random orders, 7 had a fault:
* 3 times men of one squad stood in the same spot, always behind a friendly gun that had just been sent off that wall. Today's rules have trouble at the same place: 1 of 7 battles.
* Three times a waiting squad stood too close behind friends who were taking or holding a wall. Once two waiting squads really stood inside each other.
* The queue should keep its order: each squad stops 14 behind the last man of the one before it, and nobody passes a waiting squad except to climb.
* Repeat them with `node sims/orders/checks.ts best+m5 4-4`, seeds 4, 6, 8, 12, 13, 14 and 15.

## D. Before and after

Seeds I never tuned on: 20 battles per player before, 40 after. The range is where the true value lies with 95% certainty.

| Player | Before: clear wins | Before: lead | After: clear wins | After: clear losses | After: lead |
|---|---|---|---|---|---|
| Good orders | 100% | 88 ± 3 | **53% (37-67)** | 5% | **40 ± 14** |
| Same cards, no orders | 100% | 86 ± 4 | **0% (0-9)** | 10% | **-3 ± 9** |
| Never orders, random lanes | 100% | 85 ± 5 | **0% (0-9)** | 15% | -6 ± 10 |
| Good orders, random lanes | not run | | 53% (37-67) | 28% | 20 ± 22 |
| The enemy's old simple orders | 100% | 82 ± 5 | 40% (26-55) | 53% | -16 ± 25 |
| Random orders | 100% | 84 ± 6 | 8% (3-20) | 90% | -74 ± 14 |
| Spam middle | 100% | 39 ± 3 | 0% (0-9) | 90% | -74 ± 10 |
| Spam top | 35% (18-57) | 22 ± 2 | 0% (0-9) | 100% | -86 ± 5 |
| Spam bottom | not run | | 0% (0-9) | 100% | -85 ± 6 |
| Good, without rifles | 25% (11-47) | -26 ± 21 | 0% (0-9) | 100% | -98 |
| Good, without assault | 95% (76-99) | 73 ± 10 | 0% (0-9) | 98% | -91 ± 5 |
| Good, without guns | 100% | 85 ± 5 | 40% (26-55) | 28% | 8 ± 21 |
| Good, only one class | not run | | 0% (0-9) for each | 100% | -97 to -100 |

| Good player | Before | After |
|---|---|---|
| Walls that change hands after minute 1 | 0.7 | 8.6 |
| One side down to one wall or none for good after | 27 s | 209 s |
| My men past his last wall, on average | 37 | 1.3 |
| My grenades / his | 1 / 0 | 8 / 9 |
| Men lost / killed | 32 / 149 | 151 / 192 |

* **Repeated:** 40 other battles per player, before two small fixes, gave nearly the same: good orders 53%, lead 36 ± 16. Same cards without orders 0%, lead 3 ± 7. Without guns 48%, lead 26 ± 20.
* **Fights at walls are unchanged.** The same single fights, against a wall and with grenades in the open, gave exactly the same results on the old and new code.
* **All unit tests pass** in my copy, with the new rules switched off as they are by default. There are no tests for the new rules yet.

### What is NOT reached
1. **The machine gun is not really needed.** Without it the good player does worse (lead 8 instead of 40, in the repeat 26 instead of 36), but he still wins often. If the gun card brings a rifle squad instead, with the same 30 second wait, he wins 98%. So a gun team is worth less than a rifle squad. That needs a change to the gun, which I left alone.
2. **Rifles and assault are needed, but part of that is just having more squads.** With a rifle squad on the assault card, clear wins drop from 53 to 28%.
3. **Good orders win about half the time, not always.** In 17 of 40 battles neither side was clearly ahead after 5 minutes.
4. **Never giving orders mostly ends in a standoff, not a loss.** He holds his walls and never gets through. The last step has to make sure holding out is not a win.
5. **Not every battle stays open.** In 40% both sides were still in it at the end. 15 of 40 ended early with a win, after 2 to 5 minutes.
6. **Your men pile up if you never give orders:** about 85 to 100 on the map after 5 minutes, most of them waiting.
7. **The good player is a program.** Whether it feels good, and whether you notice the enemy gathering in time, only playing can show.

## E. Questions for you
1. **May squads wait for your order when the enemy holds the next wall?** They still climb past friends to free walls. My answer: yes. Without it, no orders stayed the best way to play in everything I tried.
2. **Shall squads that reach the far edge leave the map, and count against the enemy's morale later?** My answer: yes. It replaces holding a zone.
3. **May the enemy bring assault troops with grenades?** My answer: yes, with the same numbers as yours.
4. **The gun is too weak for its card. Look at it together with the Thompson and the Garand in the next step?** My answer: yes, and leave it as it is now.

## For the main session: how to run it again
In `/private/tmp/claude-501/s/177016694712/scratchpad/designer`:
* All final battles: `JOBS=5 sims/orders/final.sh`, about 25 minutes. **It adds nothing to old files, it empties `final-new2.jsonl` and `final-now.jsonl` first**, so copy those before. `NEWONLY=1` skips today's rules, `FIRST=3001` plays other seeds.
* The tables: `node sims/orders/table.ts sims/orders/final-new2.jsonl sims/orders/final-now.jsonl`. `win`, `draw` and `lose` use the 25 line, `BIG=10` another one. `lead +-` is the average and its 95% range.
* One player: `HZ=60 node sims/orders/run.ts best+m5 good 2001-2005`. `VIEW=5` in front prints the battle as text every 5 seconds. `best` is the recommendation, `m5` the trial morale, `now+m5` is today.
* The comparison in B: `q1.jsonl` and `q2.jsonl`, seeds 101 to 112, at 30 steps a second and before the two small fixes. The final battles ran at 60.
* On the newest filling rule, check first: good against `noorders`, `never`, `spam1`, `good-G`, and `checks.ts`.

**Changed game files** (the originals are in `src-orig/`, so `diff -r src-orig src` shows everything):
* `src/data/rules.ts`: `waitsFor`, `breaksThrough`. Leave out `allFollow` and `waitingGunsFire`, they lost.
* `src/data/types.ts`: the new fields in `WaveDef`. Leave out `groups`, `target`, `takesBack` and `pushOdds`.
* `src/data/ww2/units.ts`: `enemyAssaultTrooper`.
* `src/game/walls.ts`: `waitsBehind`, and its use in `goalOf`, `isWaiting`, `isRushing` and `settle`. This is the heart of rule 1.
* `src/game/battle.ts`: the pile, the main lane and `push`. This is rule 3.
* `src/game/world.ts`: `breakThrough` and the event `left`. This is rule 2.
* `src/game/gaps.ts`: one line, only the front squad gives men. **This one will clash with the newest filling rule.**
* `src/game/targets.ts`, `marching.ts`, `spacing.ts` and `indexOf` in `world.ts`: only for speed, not needed. The `waitingGunsFire` line in `targets.ts` isn't either.
* `src/game/testMap.ts`: the new rules, off. `src/game/longBattle.ts`: clearer messages, and men still jogging into a gap no longer count as inside another squad.
* The map data is not changed. The values are in `best` in `sims/orders/options.ts`.

New scripts are in `sims/orders/`: `run.ts`, `players.ts` (the good player), `options.ts`, `table.ts`, `checks.ts`, `attack.ts` (the single attacks in A) and `final.sh`. The folder `orig/` is a second copy of the old code for comparing. Leave it out.

## Checked by the main session on the newest rule for filling gaps
2026-12-27, with the wall filled completely. 40 battles for each player on fresh seeds (5001 to 5040), 60 steps a second. "Before" is the Game Designer's own table above.

| Player | Clear wins before | Now | Clear losses now | Lead before | Now |
|---|---|---|---|---|---|
| Good orders | 53% | 48% (33-63) | 5% | 40 ± 14 | 32 ± 14 |
| Same cards, no orders | 0% | 0% (0-9) | 0% | -3 ± 9 | 10 ± 2 |
| Never orders, random lanes | 0% | 0% (0-9) | 35% | -6 ± 10 | -19 ± 13 |
| Spam middle | 0% | 0% (0-9) | 95% | -74 ± 10 | -84 ± 7 |
| Spam top | 0% | 0% (0-9) | 98% | -86 ± 5 | -86 ± 5 |
| Good, without guns | 40% | 48% (33-63) | 13% | 8 ± 21 | 32 ± 18 |
| Good, without assault | 0% | 0% (0-9) | 98% | -91 ± 5 | -93 ± 5 |
| Good, without rifles | 0% | 0% (0-9) | 100% | -98 | -97 |

* Good orders: 8.4 walls change hands after minute 1, 8 grenades thrown by the player and 9 by the enemy, one side down to one wall or none for good after 225 seconds, in 45% of the battles never.
* Without his change, on the newest rule, 20 battles each: good orders and no orders both win 100%, with a lead of 85 and 86. Spamming the middle wins 100%, the top lane 15%.
* So the recommendation holds, and nothing got much worse. The gun card makes no difference at all now.
* **More faults than he found:** `sims/orders/checks.ts best+m5`, seeds 1 to 20, fails in 12 instead of 7 (3, 5, 6, 7, 8, 11, 12, 13, 14, 15, 16, 20). In four of them a whole squad stands in one spot behind a gun team that was just sent off that wall. The others are waiting squads that queue too close.
* His code on the newest version was in the scratchpad folder `check`. The line in `gaps.ts` had to change: only the front squad that still has men behind the wall gives any.
