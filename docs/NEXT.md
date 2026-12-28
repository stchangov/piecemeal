# Where things stand

For a new session: read this first, then docs/SPEC.md. Keep it current and short: once something is finished, move it to docs/HISTORY.md word for word. Read HISTORY.md only when something old is needed. Last updated 2026-12-27.

Work goes on in the branch `battles-and-orders`, started from `assault-troops`, which started from main at 4647ce3. **Don't merge either before the user has played it and likes it.** Main has the jog, the knees, the deaths, the machine gun and suppression.

Built on `assault-troops`, details in HISTORY.md and docs/SPEC.md: the assault squad with marching fire, bullet hits, heavy fire that never stops a squad, the light lane marks, stronger grenades and their blast, the gun team's ducked jog and swing, and filling gaps with mixed squads.

## Running or unfinished right now
Battles and orders is built, as approved in docs/battles-and-orders.md. The rules are in SPEC.md under "Waiting for an order", "The enemy's attacks" and "Squads" (breaking through). The user has played it. **What is left are the crowds behind a wall, below. Don't start on the Thompson and the Garand yet.**
#### Crowds behind a wall: A or B
**Comparison complete, awaiting the user's decision.** Research branch `wall-comparison` off `battles-and-orders`. No gameplay changes. The earlier partial report is in HISTORY.md. See [reproduction notes and data](../sims/orders/ab/results/finish/README.md) and `results/DEFINITIONS.txt` under `sims/orders/ab`. The game still uses the test map and has no win condition.

The same card policy (k25) with and without orders, five minutes unless marked. Clear means a 25 point lead with trial morale. Standoff also requires at most one wall change in the last two minutes. Extras are sharing, no waiting hip fire, and stationary side bursts with zero side suppression. B below corrects the original trial where grouped attackers could stop at a vacant home wall. The saved B trials also gave 39–40 passive wins in 40. The scratch patch leaves the original simulations intact.

| Measure | Today | A | A + extras | B | B + extras |
|---|---:|---:|---:|---:|---:|
| Good orders, wins / losses | 19/4 of 40 | 85/2 of 100 | 73/13 of 100 | 20/0 of 20 | 20/0 of 20 |
| No orders, wins / standoffs | 0/27 of 40 | 0/6 of 40 | 0/19 of 40 | 20/0 of 20 | 19/0 of 20 |
| Spam wins %, top / middle / bottom | 0/0/0 | 0/0/0 | 0/0/0 | 45/100/85 | 80/85/55 |
| Ten minutes, wins with / without orders out of 20 | 15/10 | 20/20 | 17/16 | 20/20 | 20/19 |
| Average idle uncovered / enemy men per attack, good orders | 14.0/5.5 | 3.5/3.4 | 2.8/3.2 | 3.0/6.3 | 2.8/5.7 |
| First lane refused / all lanes full by time %, good orders | 0/0 | 48/46 | 46/43 | 0/0 | 0/0 |
| Sustained overlap in 20 random ten-minute runs | 1 | 0 | 10 | 0 | 14 |
| Wins %, no gun / rifles on its 30 s card | 45/93 | 93/100 | 61/87 | 100/100 | 85/100 |

**Recommendation, not approved.** Choose A as the basis. B rewards ignoring orders and spamming, with about 26 idle men under spam. No tested simple B fix preserved the intended freedom and gave meaningful orders. A checks capacity at deployment, counting gun plus guests as one wall position. Destinations can change and exceed two later (1.2% of lane-side samples with good orders). Enemy attacks are smaller. At ten minutes all 20 passive wins in A came without a breakthrough. Revisit that at win and lose. Do not treat the five-minute result as proof passive defense fails.

* Timing and lanes matter in A, but neither adaptive player reliably beat every fixed plan. Switching lanes, immediate / two / opportunity / adaptive won 4/10/2/8 of 20 in A, 10/13/14/15 with extras, 19/18/20/19 in B and 20/20/20/20 with extras. In A against rifle-heavy waves adaptive won 10/15, immediate 1/15. None of those four switching plans won against three starting guns. In A against an incoming attack, waiting for two took the wall 59% versus 2% chasing an opening.
* Two rifles / two assault / rifles + assault / gun + assault won 29/28/52/38 of 60 fixed-lane A battles and 7/4/17/13 of 20 switching. With extras 35/45/52/44 and 9/13/13/14. Double assault tripped the fixed-lane warning (11/20 top, 14/20 bottom in A), but these plans also order other troops. With orders restricted to the planned pair and its follow-through, just 9/120 versus mixed 10/120. No case for weakening assault alone. The designer suggests testing a redeployment toward repeat attacks if needed.
* Don't accept sharing as simulated. Incoming men can stand exactly on departing ones (A+new random seed 3, middle at 56 s). Long assertions failed 14/20 A+new and 13/20 B+new. Plain B had a stuck squad seed 7. See checks.txt for exact messages. No sustained overlaps in the three spam seeds per version. Keep slots occupied until clear if sharing is approved.
* Sharing alone improved the gun's average lead over omitting it by 21 points but replacing it with rifles still gained 29. A gun + three rifles lost 0% to lone assault loaded, 68% at fresh reload (7% without grenades), 34% waiting under fire, 83% to double assault, 79% to gun + assault, 32% to assault first with rifles following and 63% in reverse. With one gunner + three rifles, fresh reload lost 86%. A gun + three assault lost 49% at reload and 66% to double assault.
* The designer favors side bursts without side suppression. In 60 s a lone gun averaged 34.3 hits with side bursts off, 26.3 on, 15.7 at 70% suppression weight. The latter fails the halving test despite never reaching 0.7. With a frontal assault, a side assault squad took the wall 80% versus rifles 95%. Waiting hip fire off alone gave 31/40 good wins and side bursts alone 39/40 versus 37/40 base A. No new rules are approved.

- [ ] **Wait for the user’s choice. Do not build anything before approval.** Then build the approved version on `battles-and-orders`, have it reviewed, and update SPEC.md and this file. This replaces the user's earlier version of the full lane, which is in the git history of this file. The user's words from 2026-12-27:
> I played battles and orders. The problem that's left: you can still stack a lane. Squads pile up behind a wall, and it looks like a crowd. I have two ideas and want to know which one is better. Don't build anything yet.
>
> A. At most two squads at a wall: one on it and one waiting behind it. Then the lane is full.
> * Squads still on their way to that wall count too.
> * A full lane takes no more cards. The card stays unspent and ready, and the lane clearly shows it is full. No new buttons.
> * As soon as a squad goes forward or dies, there is room again. Squads that have gone past the wall don't count.
> * The enemy follows the same rule: he attacks with both squads together and sends the rest to other lanes. Nobody waits in a line off the map.
>
> B. Nobody waits. Arriving men fill the empty places on the wall, and whoever doesn't fit climbs over and goes on, also when the other side holds the next wall. The enemy's group attacks come in together from the edge of the map and don't stop on the way. There is no limit on cards.
>
> In both, arriving squads fill empty places on the wall first.
>
> Compare:
> * how much good orders matter: good orders, no orders, and spamming one lane
> * how often it ends in a standoff
> * how dangerous the enemy is
> * how many men stand around without cover, and whether anyone stands inside each other
> * how often I can't play a card in the lane I want
>
> If good orders don't matter enough in B, he may suggest one simple change that fixes it, with no new buttons and no waiting. If neither is good, say that too.

Also in the same test, from the user on 2026-12-27: are two assault squads sent together from one wall too strong? Compared with rifles + assault and with a machine gun + assault, in one lane and in changing lanes. It should be a strong attack, but mixing has to be at least as good. If it is too strong, one simple fix.

And for A and for B, from the user the same day:
> Does it give me real choices? Compare a few simple plans in the same battles:
> * always send a squad on as soon as it can go
> * always wait until two squads are together, then attack
> * wait for a good moment, for example while the gun reloads or after a grenade
> * put two squads in one lane, or spread them over all three
> * different pairs: two rifle squads, two assault squads, rifles and assault, a machine gun and assault
>
> Show which plan wins in which situation. Good is when no single plan is always the best and the right one depends on what the enemy does. Bad is when one plan always wins, or when it doesn't matter what I do. Say in simple words which of the two ideas gives me more real choices.

And a new rule, tested with A and with B, each with and without it. **Not approved for building yet, the user chooses after seeing the table:**
> Something I saw while playing, please include it in the test of A and B: a gun team, even with only one man left, takes the whole wall. An assault squad then stood behind him without cover and fired from the hip. I want them to join him at the wall.
>
> New rule for both sides:
> * A gun team takes two of the five places at a wall. Other men fill the free ones, as in "Filling gaps". It also works the other way round: a gun team that arrives can take two free places next to a squad.
> * If only one gunner is left, he still keeps his two places.
> * When I click that wall, the other men go and the gun stays and covers them. If only the gun is there, the click sends the gun, like now.
> * Whoever doesn't fit follows the rule of A or B.
> * Men who still wait behind a wall stay down and don't fire from the hip.
>
> The gun should be worth its card, but a gun with men beside it must not be unbeatable: grenades, an attack while it reloads, and attacking together must still work against it. Put it in the same table and wait for my choice before you build it.

And a second new rule, in the same table and also waiting for the user's choice:
> Assault troops at a wall in the top lane can't shoot at a machine gun on the enemy's wall in the middle lane, but it can shoot at them. The reason: marchTarget only looks in their own lane, and the Thompson's normal range is 120. New rule for both sides: assault troops who stand or hold a wall may fire their weak bursts into a neighboring lane too, within the same 360, with the usual lower chance to hit there. An enemy in their own lane comes first. On the move they still only fire in their own lane. Check with the Game Designer that this doesn't suppress a machine gun too easily. It should fit the coming step about the Thompson and the Garand by distance.

If the user chooses the shared wall, it replaces "a gun team takes no part" in filling gaps, under "Decisions that still matter" and in SPEC.md.

#### Today's version, to compare with
* Checked on the final code: all 850 tests, the build, and 40 of 40 long battles (`sims/orders/all.sh 1 40`) with nobody inside each other. The Code Reviewer's findings are fixed, except the two under "Open points".
* 40 battles of 5 minutes per player with the trial morale, `run.ts now+m5`, seeds 3001 to 3040:

| Player | Clear wins | Clear losses | Lead |
|---|---|---|---|
| Good orders | 50% | 15% | 31 ± 19 |
| Same cards, no orders | 0% | 3% | 7 ± 5 |
| Never orders, random lanes | 0% | 35% | -20 ± 13 |
| Spam middle | 0% | 98% | -86 ± 5 |
| Good, without guns | 43% | 18% | 21 ± 18 |


## The order
Decided by the user on 2026-12-26. This is the order that counts:
1. [x] Battles and orders together. Built, the user plays it next.
2. [ ] The Thompson and the Garand by distance, **and a stronger machine gun**, see below. Then wait for a yes.
3. [ ] The user plays it, then `assault-troops` and `battles-and-orders` are merged into main.
   * [ ] Before win and lose, once A or B is chosen: the Game Designer's job "How do I get new men?", see below. Nothing gets built before the user's yes.
4. [ ] Win and lose. Squads that break through cost morale, in place of the zones. **Playing without orders must not be a safe way to hold out forever**, the user says: today it mostly ends in a standoff. Its numbers get their last tuning on the D-Day map.
5. [ ] The enemy's own weapons.
6. [ ] The bazooka team with the strongpoint.
7. [ ] New looks for the US troops, designed on the animation page first.
8. [ ] The first playable version of the D-Day map, with its pillbox at the end.
   * Once the user has played it, ask about "Pick your cards before a map" in docs/IDEAS.md. Don't build it before.
9. [ ] The mortar, then smoke, then the gun run.
   * From the user on 2026-12-27: many men close together at a wall should be a good target for the mortar and artillery, for both sides. That is the price for bunching up. Shells need a clear warning, so there is a moment to send the men forward, and one shell should not wipe out both squads. **Put this in the Game Designer's brief** when he works on the mortar.

For steps 5 to 7, from the user on 2026-12-26:
> 1. The MG42 on the first D-Day map: besides suppression, assault troops and grenades, the bazooka team is there too, because it comes before the map. A rocket at a gun behind a wall should be a real answer to it. Tell the Game Designer to include that when he works out the enemy's weapons and the bazooka.
>
> 2. Add a step to docs/NEXT.md and docs/SPEC.md, after the bazooka with the strongpoint and before the D-Day map: "New looks for the US troops." The current ones are prototypes. They get more detail, like the new enemy troops: helmet shape, straps, pouches and gear that fit June 1944, and refined guns. The classes stay easy to tell apart by color. Only the figures change: movements, timings, hand positions and rules stay as they are. The looks are designed on the animation page first.
> Keep this in mind when you build the enemy's figures and the bazooka team: figures with more parts have to work with all poses, deaths and hits, and the drawing speed must stay fine with many men on screen.

**Put point 1 in the Game Designer's brief** for step 5 and for step 6. He has not been told yet.

The user's words from 2026-12-26. The numbers in it are older than the list above:
> Notes only, don't build any of this yet, and don't interrupt your tests or the Game Designer. Put this order in docs/NEXT.md and docs/SPEC.md:
>
> 1. Battles and orders, when the Game Designer is done.
> 2. The Thompson and the Garand by distance.
> 3. I play it, then assault-troops gets merged into main.
> 4. The enemy gets its own weapons, designed on the animation page first: Kar98k for riflemen, MP40 for a new enemy assault squad, MG42 for the gun team, and a stick grenade.
> * They should feel different, but be about equally strong: squad against squad about 50%, in the open and behind walls. The Game Designer works out the numbers and shows me before you build it.
> * Kar98k: bolt action, slower, 5 rounds, hits harder. MP40: a bit slower and softer than the Thompson, 32 rounds, steadier. MG42: fires much faster, empties its belt sooner, reloads more often. The stick grenade works like mine.
> * The Gewehr 43 comes on a later map, for tougher enemy riflemen.
> 5. The bazooka team together with the strongpoint, before the first map. The M1A1 on D-Day, the M9A1 on later maps. The rest of its animations are being drawn now.
> 6. The D-Day map, with its pillbox at the end.
>
> If the enemy assault squad is needed earlier, for the step about battles, it can use the Thompson until its own weapon is ready. Tell me where mortar, smoke, the gun run and win and lose fit best in this order.
>
> When your current work is done: docs/NEXT.md has grown to about 100 KB, and you read it after every /clear. Move everything that is finished into docs/HISTORY.md, word for word, and keep in NEXT.md only what is open, the current order, decisions that still matter, and how to run the tests. Aim for under 25 KB. Add a line to CLAUDE.md that HISTORY.md is only read when something old is needed. Nothing gets deleted. Commit it.

And later that day, on where the rest fits:
> Order: yes to win and lose right after the merge. But mortar, smoke and the gun run come after the first playable version of the D-Day map, not before it. I want one real map to play as soon as possible.
>
> So: battles and orders, the Thompson and the Garand, I play it, merge, win and lose, the enemy's weapons, the bazooka with the strongpoint, D-Day, then mortar, smoke and the gun run. Update the notes and the spec, and don't interrupt what is running.

### How do I get new men? A job for the Game Designer
After A or B is chosen and before win and lose. **For the main session: he has to come up with his own ideas before he sees the list in point 2.** So send him point 1 and "What matters" first, and tell him not to read this section or the git history of this file. Send point 2 only once his ideas are in.

The user's words from 2026-12-27:
> How do I get new men? Today it's only cooldowns, and that feels a bit plain. A card is ready, so I play it, and I almost never have to give anything up.
>
> 1. First, the Game Designer comes up with at least three ideas of his own, before he looks at the list below. They should be really different from each other, and at least one should be bold and unusual. He may look at how other games do it, but nothing is copied just because it's common.
> 2. Then he adds these to the comparison:
>    * Boats: a transport arrives about every 20 seconds with two places, and I choose which squads are on it. Stronger units may take both places. Trucks on other maps.
>    * Supply: the more walls I hold, the faster my cards come back.
>    * Limited men: each side has a fixed number of men for the whole battle.
>
>    Mixing ideas is allowed.
> 3. He throws out the weak ones with one sentence each on why, and tests the best two or three in battles against today's cooldowns.
>
> What matters: every choice costs me something, it's casual and readable at a glance, few clicks, no money and no big numbers on the screen. It has to work on D-Day and on later maps, and fit "at most one squad waiting behind a wall" if we choose that. Whoever is ahead must not win automatically. The enemy follows the same rule. The spec says no points and no transports today, that is open again.
>
> Show me for each good idea: how it works in two sentences, what I have to decide, and what is bad about it. Then his recommendation. Nothing gets built before my yes.

### 2. The Thompson and the Garand by distance, and the machine gun
The user on 2026-12-27: the machine gun gets stronger in this step, together with the Thompson and the Garand. **It has to be worth its card.** In the Game Designer's battles the good player did as well without it, and a rifle squad on the gun card, with the same 30 second wait, won 98%. Put that in his brief, and docs/battles-and-orders.md.

The user's words:
> 2. Have the Game Designer work out how the Thompson and the Garand should differ by distance. What I want: the Garand is better far away, the Thompson clearly better up close, and the Thompson can always shoot back far away, just badly. Compare at least:
> a. Accuracy that drops smoothly with distance, for each weapon, replacing the two separate modes (normal within 120, weak bursts up to 360).
> b. The same, but with less damage far away as well or instead.
> c. What we have now.
> d. The Game Designer's own ideas.
> Also look at where an assault squad should stop to fight, so that more range doesn't make them stop far away instead of closing in.
> Check each one with:
> * A squad behind a wall against an equal squad in the open: the wall should nearly always win, whatever the class.
> * Wall against wall at long range: rifles should win, but the assault squad should not be helpless. Today it wins about 5% in the top and bottom lanes and 37% in the middle.
> * In the open, close and far.
> * An assault squad alone against a rifle wall, sent off its own wall: still 40 to 50%. The grenade's scatter may be adjusted for this, but not until almost every throw is perfect.
> Prefer the simplest rule that works and that a player can see.

Until this is decided, assault squads **keep firing their weak bursts from their own wall too**, up to 360 away: otherwise a rifle squad on the opposite wall kills all five for free. Don't adjust the grenade's scatter for its own sake before this.

## Small jobs another tool can do by itself
The user may use Codex when usage runs out. It reads the same rules, as AGENTS.md is a link to CLAUDE.md. Do one job at a time, run the tests and the build, and commit it by itself. Leave alone: rules, movement, balance numbers, looks nobody approved, and everything under "Running or unfinished right now".
- [ ] A test in `src/render/team/swing.test.ts`: a loader who is killed while he still jogs on after his gunner stopped (`goOn` in `soldiers.ts`) falls where he is drawn, without a jump, in both directions. If it fails, write down what happens instead of changing the drawing.
- [ ] More long battles: `GUNS=1 node sims/gaps/checks.ts 25-25` up to `48-48`, at most 6 at once. Write each failure down here exactly as printed. Fix nothing.
- [ ] Time the drawing: `node sims/review/view.ts`, three times with nothing else running. Write the numbers down here, to compare with when figures get more parts.
- [ ] Read docs/SPEC.md against the code and list here every line that no longer fits. Change nothing in the spec.
- [ ] List here the tunable numbers that still stand in `src/game` and `src/render` instead of `src/data`, with file and line. Move nothing.

## Decisions that still matter
* Men who jog off the map run through enemies who are just coming in, and neither can shoot the other. The user leaves it like that.
* Nobody falls back, nobody runs. Heavy fire never stops or turns a squad, and bad orders are punished. A squad may be sent off its wall under heavy fire.
* `climbsPastFriends` is on and `limitsLanes` is off: the user can always send more squads. Advance is the only order, there are no extra buttons, and both sides follow the same rules.
* Filling gaps: men who come past fill the wall completely, up to 5, and whoever doesn't fit goes on, even one man. No other exceptions, it should feel casual. A gun team takes no part. A rifleman or an assault man as its new loader comes later.
* At most about 75% hits per round in the open, so that rounds are still seen to miss.
* Grenades: goals are up to about 55% alone against a rifle wall, about 40% straight into a loaded gun, 50 to 60% in the open against rifles. **Don't raise the 70 for throws under an order to 75**, see the rule in HISTORY.md.
* "Out of his boots" is only for explosions, never for bullets.
* The gun team on sandbags gets no extra protection, though in the middle lane it lasts less than 30 seconds.
* The loader stays behind the prone gunner, does not lie down, and is as hard to hit as the gunner. The user keeps that for now. Look at it again when balancing.

Main numbers to compare with after a rule change, fights won out of 100:

| Scene | Won |
|---|---|
| Assault, off its own wall, at a rifle wall / at a loaded gun | 54 / 43 |
| Riflemen straight at a loaded gun | 4 |
| Assault in the open against rifles, no order / ordered | 56 / 50 |
| 3 rifles + rifles, 3 assault + rifles, 3 rifles + assault come past, rifles opposite | 71, 73, 71 |
| 1 rifle + rifles / + assault | 28 / 7 |

## Open points
For the user to decide:
- [ ] Does it look right how a gunner who is alone sets his can down, and in the open shoves it forward to where he will lie? The page has no picture of it.
- [ ] If a man on a wall dies while others are on their way to it, one of them can turn to another place (3 of 58). The suggestion is to leave it.
- [ ] A mixed squad that stops in the open far from the enemy walks closer, weapons up, until its assault men can fire too (65 to 85 pixels in a test). The suggestion is to leave it.
- [ ] If a gun team is ordered off its wall right after its gunner dies, the gun moves about 20 pixels through the air to the loader. Should he fetch it first? It can wait, the user says.
- [ ] Assault troops behind slower friends on the move fall into their pace and never overtake.

Faults, rare or small:
- [ ] Two men of one squad inside each other, seed 12 with guns, middle lane at 378 to 385 seconds. A squad is sent off its wall into a lane that is full to the far edge, stops right past the wall before it is a row, and two of its men drift to about 4 pixels apart until the way is free. Older than filling gaps, seen before with seed 17. It has to do with how `chooseShift` in `line.ts` picks a spot to the side.
- [ ] Squads inside each other when one lane is spammed: in 4 battles of 10 minutes (`CARDS=0,1,2 node sims/inside.ts '{}' 2-5 spam v`) the examples looked at were men who jog to their place on the wall past squads that wait. Not every one was looked at. The older cause is in HISTORY.md, under "Battles and orders".
- [ ] If a waiting squad is ordered and the squad on the wall within about 0.1 seconds after it, the first one takes the freed wall and its order ends. Too quick to do by hand.
- [ ] Not checked again: enemy squads that wait between two walls could take no order for up to 30 seconds while others passed them. The fixes for the queue may have solved it.
- [ ] If the front man dies just after his squad leaves a wall, the next one keeps his `fallingIn` mark and walks slowly, about 1.6 seconds lost. Clear it for whoever is first in the row.
- [ ] A man can stop dead from a jog if an enemy stops his friends while they climb off a wall ahead (`canBrake` in `pace.ts`), and about one squad in 5 minutes stops dead behind friends as it changes from a walk to a jog.
- [ ] A squad in the open can wait more than 4 seconds for friends who are passing it (`nextFreeFront` and `lookAhead` in `spacing.ts`). Some short moves are jogged (`chooseGait`).
- [ ] Filling gaps: a wall can be without orders for up to 5 seconds if new gaps keep opening, and `isTightSpot` leaves a bit too much room for a mixed squad.
- [ ] 1 to 3 in 10 grenade wind-ups are given up because the enemy stops too far away. A man blown out of his boots always flies backward.
- [ ] Looks: a gun team shows 0.4 of the jolt also while it walks; "Rolling helmet" of a man without a helmet is just a fall; a man who kneels with his feet wide apart moves his back knee fast; a kneeling man's boot dips up to 4 pixels into the ground in "Down on one knee"; a trail at a man almost level in the next lane can run a little backward; there is no look yet for a ducked man who throws.

When balancing: test sandbag setup times of 3, 4 and 5 seconds with a loader, always half a second more alone.

### For later, from the user. Do not build yet
* The bigger blasts, sizes as under "Blast sizes" on the animation page, height by width in game pixels beside a man of 36: grenade 28 by 37, rocket 34 by 54, mortar 58 by 44, tank shell 64 by 70, artillery 90 by 86, bomb 125 by 130. Sandbags only fly for mortars and bigger.
* Smoke that the mortar team can fire where the player picks.
* Sound, after the base game is done.
* One or two more simple death animations, including more variations of the slide. Not much needed.
* Spamming one lane got stronger with the slower jog, see the battles below. Look at the balance again, in step 5 at the latest.

## How to run the tests
Unit tests and build: `npx vitest run` and `npm run build`. The long battles take most of the time. In two halves at once: `npx vitest run --maxWorkers=6 --exclude '**/long*'` and `npx vitest run --maxWorkers=5 src/game/long src/render/team/long`.

The battle scripts are in `sims/`, run from the project folder. They are quick test tools, not game code, and are not type checked. Run at most 6 at once, split over seeds or lanes. The rules are JSON put on top of `src/data/rules.ts`: `'{}'` is climbing with no limit, `'{"limitsLanes":true}'` adds the limit, `'{"climbsPastFriends":false}'` is the waiting rule.

| Command | What it does |
|---|---|
| `node sims/battle.ts '{}' never 1-8` | The battles table. Modes: `never`, `random`, `logic`, `spam`. Run 1-8 and 9-16 and add them up. `mine` is men lost, `theirs` killed, `past` enemy squads past the player's first wall, `cards` cards used, `ends` battles where the end was reached, `first` the average second. |
| `node sims/gun.ts 100 0,1,2` | One gun team against one rifle squad: fights each, lanes. |
| `node sims/lane.ts 320,640 2 200 all` | A gun on its sandbags in one lane, with its walls where you say: rushed, flanked, rushed during a reload, against rifles or a gun on their own sandbags. |
| `node sims/coverfight.ts '{"now":{"aim":0.3,"covered":0.75}}' 0,1,2 100 rifles` | The gun against rifles in cover: how long it lasts and how many riflemen die. The scenes are in the file. |
| `node sims/walls.ts '{}' 0 400 0` | The walls table for one lane (0 top, 1 middle, 2 bottom). Add other walls for the bottom lane at the end, such as `315,645`. Average men lost in the wins is in brackets. |
| `BANDS=1 node sims/grenades/run.ts openR,openRGo 0,1,2 400` | What assault squads and their grenades do, one fight at a time. The scenes are in the file. `BANDS=1` adds how good throws are by distance, `SEED=9000` plays other fights, `MIRROR=1` goes the other way. |
| `GUNS=1 node sims/gaps/checks.ts 2-2` | 10 minute random battles, seeds from-to, with the checks of the long battle tests: nobody stuck, and no squads inside or past each other. `OFF=1` plays without filling gaps, `GUNS=1` puts a gun team in every enemy lane. About a minute each. |
| `node sims/gaps/scenes.ts past:R3:R 0,1,2 400` | Single fights with filling gaps. The scenes are in the file, `:off` plays without it. |
| `sims/orders/all.sh 1 20` | 20 long battles on the real map, 10 minutes each, 6 at once, about 2 minutes in all: nobody stuck, crossed or inside another. **All 20 have to pass after any change to rules or movement.** `node sims/orders/trace.ts <seed> <lane> <from> <to>` prints what a lane does in one of them. |
| `node sims/orders/run.ts now+m5 good 1-8` | Whole battles with a trial morale. Players and options are at the top of the file, `table.ts` turns the output into a table. |
| `node sims/inside.ts '{}' 1-2 spam v` | Squads standing inside each other, 10 minute battles. Modes: `random`, `spam`, `flood`. |
| `node sims/crowd.ts '{}' 1-2` | Men of one squad stuck in the same spot. |
| `node sims/casings.ts` | How many casings are out at once. |
| `node sims/duel.ts '{"name":"test","minutes":5,"a":{"in":"card","orders":"never"},"b":{"in":"wave","orders":"logic"}}' 1-4` | The Game Designer's battles, with a trial version of morale and winning. `orders`: `never`, `random`, `logic`, `smart`. `"in":"gather"` on b is the gathered attack. Its passing and filling counts stay 0 here, because they needed the designer's trial rules. |
| `node sims/review/climbJumps.ts` | Finding 1. |
| `node sims/review/route.ts 0 1-6 quiet` | One rule set and some seeds, without orders from the player. Without `quiet` there are random orders, without anything it runs all, which is slow. Finding 2, and where new squads end up compared with the marks on the lane. Random orders change where squads go, so many differences are normal then. |
| `node sims/review/checks.ts 1 600 0` | Stuck, overlapping and too close squads (battles, seconds, setup 0 to 7). Without the setup it runs all eight one after another, which is slow. |
| `node sims/review/fair.ts 0 1-16` | Whether one direction has an advantage: rule set and seeds. Use about 100 seeds, in parts. |
| `node sims/stops.ts random 1-2 3` | Men who stop dead from a jog, and boots that slide or jump. Modes `never`, `random`, `spam`. The last number shows that many examples of each. |
| `node sims/deathCount.ts random 1-3` | How often each death comes up, and whether anyone falls into a wall. |
| `node sims/jogTrace.ts in` | Where a squad's men are, how fast they go and who jogs. Also `sent`, `past`, `fight`. |
| `node sims/review/view.ts` | Time per rules step and per drawing with up to 640 men. |

Pictures: the scripts in `sims/browser/` use Chrome without a window, and save to a `piecemeal-sims` folder in the system's temporary folder (or to `OUT`).
* `smooth.mjs` (frame times and pictures of a big battle), `deploying.mjs`, `bags.mjs` and `sharp.mjs` need `npm run build` and then `npx vite preview --port 4391`. Stop that server afterward.
* `deaths.mjs` puts each new rifle death above the same one on the animation page. `cmp.mjs` also takes men on the move, see the top of the file.
* `gunSwing.mjs` puts a gun team that sets up below the animation page, both directions, and a gunner who is alone. `gunSwing.mjs ducked` does the same under heavy fire. It needs `bundle.mjs` first.
* `waiting.mjs` saves squads that wait for an order, and men who jog off the map. It needs `bundle.mjs` first.
* `hits.mjs` puts bullet hits above the animation page, one row for each place a round lands, a burst, and three rounds until he falls. It also needs `bundle.mjs`.
* `slide.mjs` puts a man killed while jogging below the animation page, hit at four points in his step.
* `wallDeaths.mjs` puts the three deaths behind a wall below the animation page, for both kneeling men and both directions.
* `death.mjs`, `deaths.mjs`, `slide.mjs`, `wallDeaths.mjs` and `cmp.mjs` need `node sims/browser/bundle.mjs` first. `cmp.mjs guns '[{},{"kneel":1}]' rifle` compares a figure with the animation page.

## Good to know
* The user's own dev server is on http://localhost:5173. Leave it running. Vite allows only one per project, so use the preview server above for checks.
* The user edits docs/animation-reference.html while work goes on. Don't undo that. Check `git status` before adding files in docs.
* The sandbags' near edge is 33.5 instead of the page's 38, so they stay out of the lane below. That is on purpose.
* The gun comparison was made before the machine gunner had his own unit.
* `landingOf` in `src/game` keeps the ground past a wall free before anyone climbs, and `claimOf` in `spacing.ts` keeps a wall squad's whole line. Making either smaller puts squads inside each other. If jog speeds change, run `inside.ts` and the long battle tests again.
* The jog needs room to stop. `brakeRoom` in `pace.ts` is the distance, and a squad checks its landing spot with it in `spacing.ts`. A wall's `reach` is 64 because of it.
* A gait's `reach / planted` is the step length, which keeps feet from sliding. The drawing brakes with the same distance as the rules.
* Things tied to walking speed: `getGoing`, `setOffGap`, `regroupTime`, `spreadTime` and `fallInSpeed` in the rules.
* The Game Designer also found: two squads in a row into one lane beat one every 30 seconds (80% against 57% in the top lane), and sending the front squad off first is usually worse than letting the new one climb past. Decide in step 5 whether machine gun teams climb past friends too.
* Use at most 6 processes for simulations, and keep scripts to about a minute.
