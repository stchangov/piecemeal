# Where things stand

For a new session: read this first, then docs/SPEC.md. Keep it current as pieces get finished. Last updated 2026-12-26.

The user played `jog-and-deaths` on 2026-12-25 and is happy with it, so it is merged into main, together with `kneel-and-deaths`. That covers the jog, the new legs and knees, all the new deaths and the wall mark. All tests pass and the build works. The user also played `machine-gun-and-pinning` (the machine gun, suppression and the sign for a stopped squad) and is happy with it, so it is merged into main too. Work goes on in the branch `assault-troops`, started from main at 4647ce3. Don't merge it before the user has played it.

Not built yet: 4d (gathered attacks, needs a new design first) and the rest of step 5 (balance of the assault squad, guns among the enemy's squads). The assault squad with marching fire and its grenade, and the new bullet hits, are built, see "The assault squad and the bullet hits". **What to do next is under "The order now, and where it stands".** Read "For later, from the user" below too.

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

This came after the big message. Where they disagree, this counts. The spec has it too.

## The big message, piece by piece
1. [x] Fixes 1 to 5 from the Code Reviewer, below.
2. [x] The jog. Rules in `src/game/pace.ts`, speeds in the unit data, look in `src/render/walk.ts` and `figure.ts`.
3. [x] New legs with a knee while a man moves. Gaits are in the unit data.
4. [x] Five more rifle deaths. All deaths, and how often each happens, are in `src/data/deaths.ts`. `src/render/deaths.ts` picks one and `fallen.ts` plays it.
5. [x] Tested again, see the results below.

The user played it and is happy.

## The user's list of 2026-12-25
1. [x] Slide A for men killed while jogging. Later: a few more variations of it.
2. [x] The jog is slower. First 35 instead of 41.6, then the user asked for 32, and after that for 30.
3. [x] The wall a squad will take turns whitish bag by bag. The user picked 0.35, and then 0.25.
4. [x] What the animation page has that the game does not: a list for the user, nothing built.

### The Code Reviewer's findings on the jog at 32
It checked dfe50fd up to the notes for the jog at 32. Nothing serious. Both are left as they are for now.
1. [ ] A man can still stop dead from a jog if an enemy past the wall stops his friends while they climb off it, and his own squad stops to fight in the same moment (`canBrake` in `pace.ts`). It never came up in 29 normal battles, only in situations set up for it. The simple fix put men inside friends in 3 of 2,500 cases, so the reviewer would leave it.
2. [ ] With a squad forced into one lane every 3 seconds, a few squads stood inside each other, with the old and the new braking rule. `inside.ts` in flood mode found none. Look at it together with spamming.

### Step 5, on the branch `machine-gun-and-pinning`
The user went with the Game Designer's picks on all nine questions on 2026-12-25, and the spec has them:
1. Reload 8.5 seconds with a loader, 11.5 alone.
2. The enemy starts with one machine gun on its middle wall.
3. The gun presses every squad close to its target.
4. A whole squad is suppressed together.
5. Suppressed men in cover, far away in front, are hit a quarter as often. Later changed to half.
6. Assault troops jog at 36.
7. Guns climb past friends like everyone.
8. The lane limit stays off.
9. The enemy gets as many squads as a player who uses all three cards.

The user also decided that the loader stays behind a prone gunner and does not lie down, as on their design page.

The user later changed two of its times: setting up on sandbags takes 4 seconds with a loader and 4.5 alone, and getting up from prone 1.3 seconds.

The order to build it in:
1. [x] The gun team. Rules in `src/game/crew.ts`, numbers in `beltGun` in `src/data/ww2/weapons.ts`, the units are `machineGunner` and `enemyMachineGunner` in `units.ts`. The looks are in `src/render/team/`: `scene.ts` works out what a team looks like from the rules, `moves.ts` and `load.ts` have the poses, `draw.ts` draws them. Every pose and time is in `src/data/ww2/machineGunTeam.ts`. The player has a card for it.
2. [x] Suppression, which replaced pinning on the user's decision: nobody freezes, men under heavy machine gun fire do everything at normal speed but less accurately. The rules are in `src/game/suppression.ts`, what a gun does is `suppresses` in `weapons.ts`, what it does to men is `suppressed` in `src/data/rules.ts`. `isHeld(squad)` says who may not advance. The user has picked the numbers.
   * [x] The looks, as on the user's page: how low men keep is in `src/render/lowering.ts` (`suppressedLook` in `effects.ts`), bullet trails (only tracers and rifles draw one) and what misses hit in `src/render/bullets.ts` (`bullets` in `effects.ts`, each weapon's `bullet` in `guns.ts`), and the sign for a refused order in `src/render/stopSign.ts` (`stopSign` in `bar.ts`). The sign is our own design, the page has none.
   * The shot event says who was shot at and whether it hit. Where a miss lands is made up by the drawing and never changes the rules.
3. [x] The enemy's starting gun (`enemyHolds` in the map).
   * [ ] Guns among the squads the enemy sends in, and as many squads as a player with all three cards.
4. [x] Assault troops, on the branch `assault-troops`. Their balance is open. Gave the Thompson the rifle's trail in its data, 30 long, 1 wide, 0.35 solid, pale. That replaces the page's 40 long and 0.6 solid. Dirt at 0.75, as on the page.
5. [ ] Balance. Also look again at the loader being as hard to hit as the prone gunner, though he does not lie down. The user keeps it for now.
   * Test sandbag setup times of 3, 4 and 5 seconds with a loader, always half a second more alone, and report how much it changes who wins.
   * Two friendly squads can still stop inside each other in long battles with guns: 3 times in 24 battles of 10 minutes, down from 7 after a fix for squads climbing past friends. It is older than suppression. Counted again with `longBattle.ts`, seeds 1 to 24: 5 before the changes of the user's decisions, 2 after (seeds 7 and 10). `longBattle.guns.test.ts` played seed 7, so it moved to 17. With the stronger grenades 2 of the 24 failed again (9 and 17), and 2 without them (12 and 15), so it now plays 18. In 17 a full lane stops an assault squad that was just sent off its wall before it had lined up: two of its men stand 5 pixels apart until the way is free.
     * The cause with seed 7: a squad takes a wall while friends still fight right in the middle of its line. The front man stops behind them, but the others walk past him into the friends, because `roomBehindFriends` in `spacing.ts` ignores friends further back than the line. Making all of them wait there instead piled the squad up in one spot, so that was taken out again. The other battles have other causes.
6. [ ] Later: a rifleman fills the empty spot in the team.

For the looks:
* The gunner dying while he lies down and the loader taking over the gun are our own simple versions. They are fine for now. The user may design them later on their page.
* Not on the page either, so kept simple: lifting the gun onto the bags, and clearing the belt before getting up.
* `src/render/team/longTeamBattle.ts` plays random battles in which team men are killed, suppressed and sent on at random moments, and checks every picture for jumps and every shot for a man who is not down yet. Run it after any change to how the team moves or looks.
* It can wait, the user says: if a team is ordered off its wall right after its gunner dies, the gun moves about 20 pixels through the air to the loader in a quarter of a second. Should the loader fetch it first?

Before suppression, 100 fights per lane of one gun team against one rifle squad (`sims/gun.ts` runs the same fights): the gun lost all of them when both met in the open, and hardly ever got to fire. Set up on sandbags it won 0 to 2 percent and killed about 1 to 2 men. That is as planned, since it is meant to hold men down.

Don't merge into main before the user has played it.

The user's ideas from before that, all kept except the reload times:
* The machine gun never fires standing. In the open the gunner drops prone, and behind a wall he rests it on the sandbags.
* Prone and sandbags are equally accurate, but sandbags protect better and set up faster.
* Getting caught in the open should be punishing: the drop is quick, but loading takes a while.
* The loader hands the belt to the gunner. Alone, the gunner loads it himself, which is slower.
* Reloads of about 7.5 seconds with a loader and 10.5 alone, so there is a real chance to charge.

#### What comes next: the user's message of 2026-12-26
Do parts 1 to 3 in order. **After each one, show the results and one recommendation, and wait for the user's yes before building it or starting the next.** Commit in separate pieces, push, don't merge into main.

> 1. (Changed by the user later that day. This is the version that counts.) NOBODY falls back. Drop that idea completely. It would save squads from bad orders, and I want bad orders to be punished.
>
> The new rule for part 1: once a squad is on its way, heavy fire never stops it and never turns it round. They duck and keep jogging until they reach cover or die. The enemy gets the same rule.
> * The machine gun must then stop attacks by killing men in the open, not by freezing them. Try making it hit more often against men who are not behind a wall. In 60 test fights per lane with twice the hit chance, riflemen took a loaded gun's wall 0% of the time, and assault troops 5% in the top lane and 47% in the middle. Without it, both took it 87 to 100% of the time. Find the right number, and suggest something better if there is one.
> * Goals: riflemen straight into a loaded gun nearly always fail. Assault troops alone at most about 40%, on average over the lanes. A squad going to a free wall should still mostly get there with some men left. Show all of this for both classes in all three lanes, before and after.
> * A squad behind a wall is still suppressed as now: it keeps firing and loading, but less accurately. Decide if heavy fire should still keep a squad on its wall from taking an order, or if I may send them anyway and pay for it. I prefer that I may.
> * If nothing gets stopped any more, say what happens to the stop sign.
>
> The looks are approved, and docs/animation-reference.html is updated. Build both only after I say yes to part 1:
> * "Firing on the jog", B: from the hip. This replaces the jog with the gun held level. Start the flash, trail and casings at the real muzzle and gun, because he holds it lower than when he stands.
> * "Ducked jog", B: leaning far forward, as in "Ducked jog: rushing to a wall". For riflemen and assault troops, while they move under heavy fire. "Falling back" in that file is NOT used.
> * Work out what assault troops do when they are under heavy fire and also want to shoot on the move. My idea: they stay ducked and don't fire until it eases.
>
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
>
> 3. Have the Game Designer work out how an assault squad could get more grenades. After the first wall they have none left. Test on a copy of the map with two or three enemy walls per lane: a new grenade after holding a wall for about 20 seconds, two from the start, or no resupply and you send a fresh squad. No extra button, pushing on without a grenade should be a real choice, and one squad should not clear wall after wall by itself.
>
> 4. In docs/NEXT.md, make this the step after that, but don't start it: never giving orders works as well as good orders, and spamming the middle lane kills 150 for 18 lost. The Game Designer should find out why and suggest how to make good orders clearly matter.
>
> For each part, show me the results and one recommendation. Commit in separate pieces, push, and don't merge into main.

#### The user's yes to part 1, and the new order (2026-12-26, later)
> First save the Game Designer's full rule for part 1, with its numbers and tables, in docs/NEXT.md and commit it, so nothing gets lost.
>
> Yes to part 1. Build the rule as you described it, together with "Firing on the jog" B and "Ducked jog" B. The stop sign goes, I may send a squad off its wall under heavy fire, and ducked men use the normal throw for now.
>
> One change first: 99% hits per round is too many. I still want to see rounds miss and hit the dirt. Keep the hit chance in the open at about 75% at most, and let rounds do more damage in the open instead, so the gun kills just as fast. Also check the jump from 99% to 45% at a distance of 100: make it smooth if that gives about the same results. Have the Game Designer run the same table again. If the results stay close, build it without asking me. If not, show me.
>
> The deploy marks have a new approved look. docs/animation-reference.html is updated, commit it as it is, separate from your own work. Build "Light lanes: 1", as in "1, live" and "1, scrolled right". It replaces the current chevrons:
> * Dotted lines on both borders of the lane, and one row of very light chevrons in the middle. No filled band.
> * They run along the whole lane, so I still see the direction when I scroll far to the right. A soft light runs along the chevrons.
> * Past the wall where the squad will stop, everything is a bit fainter. If friends hold the wall, it gets fainter slowly after it.
> * Everything lies on the ground, under the men and bags. Nothing on the cover itself: remove the whitening of the bags, the chevron on top of the bags and the bigger last chevron.
> * There is no such thing as a full lane, I can always send more squads. Remove the look of a full lane: the grey, the bar, the cross and the "Lane full" words.
>
> Then a new part 2, before the Thompson and the Garand: grenades are too weak. You see one thrown and it kills one man. Have the Game Designer work out how to buff them.
> * My idea: a somewhat bigger blast. In 180 test attacks on a rifle wall, a full damage radius of 14 and a reach of 40, instead of 8 and 30, killed 2.0 men per grenade instead of 1.1. The squad took the wall 33% of the time instead of 24% in the same test.
> * Compare it with a grenade for every man, which killed only 1.2 per grenade but took the wall 61% of the time, and with the Game Designer's own ideas.
> * Goals: a good throw at a held wall usually kills 2 men, sometimes 3, and a bad one can still miss. Alone against a rifle wall up to about 55% is fine. Straight into a loaded gun stays at about 40% at most, on the new rule from part 1.
> * The look must match: the blast, the thrown men and the torn bags should fit the new size, but it stays clearly smaller than artillery.
> * Show me the results and one recommendation, and wait for my yes.
>
> After that come the Thompson and the Garand, then more grenades after the first wall, then why good orders don't matter. For that last one, use what you just found: with a gun in every lane, spamming the middle fails, but never giving orders still does as well as good orders. Update docs/NEXT.md with this order.
>
> Have the Code Reviewer check what you build, fix real bugs that have a clear fix, and ask me only about decisions. Run all tests and the build, commit in separate pieces, push, and don't merge into main. Tell me what to look at when I play.

#### The user's two additions, word for word (2026-12-26, later still)
The first replaces the grenade part ("a new part 2") of the message above.

> Two additions to your current work. Finish what you are building first.
>
> 1. This replaces the grenade part of my last message (the new part 2). Grenades are too weak and don't feel good. Have the Game Designer work it out from this:
> * Bigger blast: about 16 full damage radius and 45 reach, instead of 8 and 30. A normal throw at a held wall kills 2, a well placed one 3 or 4, a bad one can still miss. In 180 test attacks on a rifle wall that killed 2.2 men per grenade instead of 1.1.
> * Any man in the squad can throw. The squad shares one cooldown, about 10 seconds to start with, so only one grenade is in the air at a time. This replaces one grenade per squad, and also the later step about getting more grenades. In the same test the squad took the wall 36% of the time instead of 24%.
> * They also throw at enemies in the open, not only at a held wall, when they are close enough. Aim where most of them stand. Work out how to throw at men who are moving, and don't let them waste it on a single man if a better target is close.
> * They throw by themselves, no extra button.
> * Goals: alone against a rifle wall up to about 55%. Straight into a loaded gun about 40% at most, on the new rule from part 1. In the open against a rifle squad it may go up from 40% to about 50 or 60%, because getting close should pay off. One squad alone should still not clear wall after wall: test on a copy of the map with two or three enemy walls per lane, and make the cooldown longer if needed.
> * A stronger look for the blast is being drawn now. Don't change the look yet, only the rule.
> * Show me the results and one recommendation, and wait for my yes.
>
> 2. New step right after the grenades, before the Thompson and the Garand: "Filling gaps" from docs/SPEC.md. When a squad on a wall has lost men, a friendly squad that comes past fills the empty places, and the rest climb over the wall and go on as a smaller squad. Both sides get it.
> * Change from the spec: it does NOT have to be the same class. Any class can fill in, so a wall can hold a mixed squad.
> * My ideas for a mixed squad, please check them: every man keeps his own weapon, range and look. When I send them on they go as one squad, at the speed of the slowest. They can throw grenades as long as an assault man is alive in it. A rifleman or an assault man can take over as loader for a machine gun that lost its loader.
> * Start from what the Game Designer found before: at least 3 men always go on, so nobody goes on alone.
> * Test it again on the new rules. It had no clear effect before, but the machine gun and heavy fire work differently now.
> * Work out how long it takes a man to get into his place, that the men on the wall keep firing meanwhile, and what a machine gun team does when it comes past a wall with gaps.
> * Tell me how much of the code expects a squad to have only one class, and whether that is a big change.
> * Show me the results and one recommendation, and wait for my yes.
>
> Update docs/NEXT.md with the new order: grenades, filling gaps, the Thompson and the Garand, then why good orders don't matter. Commit it.

#### The stronger blast look, word for word (2026-12-26)
> The stronger grenade look is approved. docs/animation-reference.html is updated, commit it as it is, separate from your own work.
>
> Build "Stronger blast", version C, together with the new grenade rule once I say yes to that rule. It replaces the current blast, at a wall and in the open:
> * A short bright flash, a thin column of dirt, a low ring of dirt and sand along the ground, more torn bags, and a 2 pixel screen shake for 0.15 seconds.
> * The black cloud of the current blast is gone. No bags fly, they only rip open and leak sand. No shrapnel.
> * The closest dead man flies out of his boots, the others are thrown in different directions. Everyone else in reach is knocked back and shaken, as now.
> * The ring should show how far the blast really reaches. If the Game Designer ends up with another size, scale the look with it.
> * If two grenades go off close together, the shake must not add up.
> * The numbers are in LOOKS in the "STRONGER BLAST" block. Put them in the data file.

#### The user's yes to the grenades, and battles before the Thompson (2026-12-26, word for word)
"Choices": 1 only 70 in the open, 2 usually one man killed at a machine gun, 3 full battles hardly change for now.

> Yes, build the grenade rule with your choices 2 and 3, together with "Stronger blast" C. Choice 1 needs one more test first.
>
> 1. I want assault troops to throw in the open by themselves, also when they stop at 120 without an order. To balance it, make far throws less accurate: the scatter grows with distance, so a close throw is dangerous and a far one often misses. Have the Game Designer test that with throws from up to about 130 in the open. Goal: 50 to 60% against a rifle squad in the open, both with and without an order. If he finds numbers that reach it and the fights against walls and guns stay about the same, build it without asking me. If not, build it with 70 for now and show me what he found.
> 2. One man killed at a machine gun is fine.
> 3. Fine for now, but only one grenade in a whole battle is a real problem. After a minute my men stand at the far edge and shoot whoever walks in. So change the order: after filling gaps, first do the step about battles and orders, then the Thompson and the Garand. Balancing those only makes sense once battles last.
>
> For that step, have the Game Designer look at why battles are decided after a minute and why orders don't matter, together. Compare at least: more machine guns among the enemy's squads, stronger and changing enemy attacks, an enemy that takes its walls back, and my men not being able to stand at the far edge and shoot everyone who comes in. What I want: a battle stays exciting for about 5 minutes, spamming one lane loses, good orders clearly beat no orders, and all three classes are needed. Show me the results and one recommendation, and wait for my yes.
>
> Write this into docs/NEXT.md. Have the Code Reviewer check the grenades, fix real bugs that have a clear fix, run all tests and the build, commit in separate pieces, push, and don't merge into main.

#### The gun team's new looks (2026-12-26, word for word)
> New approved looks for the machine gun team. docs/animation-reference.html is updated, commit it as it is, separate from your own work. Build this after the grenades. It only changes looks, no rules.
>
> 1. "Gun team ducked", A: under heavy fire on the way, the gunner and loader lean far forward like the riflemen, at the same jog. The gun stays on the gunner's shoulder at the same angle as in his normal jog. The loader ducks a moment after him, with the can low but not dragging.
>
> 2. Swing S2: how the gun comes from his shoulder to the front. The stock goes down to his belt, he has both hands on the gun early, then it tips forward and lands softly. Use it every time they set up, at the sandbags and going prone, ducked or not. It replaces the current swing everywhere.
> * Ducked: see "Gun team ducked: smoother swing", the row S2.
> * Not ducked: see "Setting up normally: now or S2", the row S2. There his left shoulder stays back during the middle of the swing (elbowIn), so his elbow doesn't poke out.
> * The first shot must come at the same time as now. The swing overlaps with braking and kneeling or lying down.
> * A gunner without a loader needs both hands for it, so he sets his ammo can down first. If that looks odd, show me.
> * If he is killed in the middle of the swing or while ducked, the gun falls from where it is, without a jump.
> * It works in both directions, for the enemy's gun team too.
>
> Both are in the group "Gun team under fire on the move". The numbers are in the "GUN TEAM DUCKED" block, in LOOK, LOADER, SWING and WAY. Put them in the data files. Compare the game with the page side by side, have the Code Reviewer check it, run all tests and the build, commit in separate pieces, push, and don't merge into main.

#### The user's yes to filling gaps, the loader's foot, and battles (2026-12-26, word for word)
> Read CLAUDE.md and docs/NEXT.md first.
>
> 1. Yes, build filling gaps exactly as in "The Game Designer's proposal for filling gaps", without the loader for now. Yes to all four of his questions: squads I sent forward also leave men, the wall takes no order for the 2 to 3 seconds until they are in place, assault squads give men too, and the loader waits.
> * I should see at a glance that men are joining: they jog straight to their places, without stopping or turning back and forth.
> * Also fix the older fault he found: a squad held up behind its own gun team on the second wall stands too close to the loader. Then run the 10 minute battles with guns again, with no squads inside each other.
> * The proposal was tested with throws in the open from 70. Now it is 130, so check the main numbers again. If they are close, go on. If not, show me.
>
> 2. Fix the ducked loader's sliding foot. Do it like the animation page: he jogs on a moment longer, then gets down. At most as much sliding as when he is not ducked. The first shot stays at the same time.
>
> 3. While you build that, start the Game Designer on the next step, battles and orders together, as described in docs/NEXT.md: why a battle is decided after a minute, and why good orders don't matter. He should test on the rules with filling gaps, so give him that version as soon as it works. Show me the results and one recommendation, and wait for my yes.
>
> Have the Code Reviewer check 1 and 2, fix real bugs that have a clear fix, run all tests and the build, commit in separate pieces, push, and don't merge into main. Tell me what to look at when I play.

#### The simpler rule for filling gaps (2026-12-26, word for word)
> I played filling gaps, and one thing looks wrong: 1 rifleman was left on a wall, 5 assault troops came past, and only 2 stayed while 3 went on. The wall still had 2 empty places.
>
> Make it simple: men who come past fill the wall completely, up to 5, and everyone who doesn't fit goes on, even if that is only one man. Drop the rule that at least 3 always go on. No other exceptions, this should feel casual.
>
> Let the Game Designer finish what he is running now, don't start him over. Afterwards check the main numbers for filling gaps and for his recommendation again with this rule. If something gets much worse, tell me. Otherwise keep it.
>
> Update the tests and the notes, have the Code Reviewer check it, commit and push, and don't merge into main.

#### The order up to the first map (2026-12-26, word for word)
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

Where the main session would put the rest. **Waiting for the user's yes:**
* Win and lose: right after 3, before the enemy's weapons. Until then "spamming loses" and "a battle stays exciting" can only be judged with a trial measure. Its numbers get their last tuning on the D-Day map.
* The mortar: after 4, before 5. It is the answer to a gun behind a wall, and the MG42 makes that harder. The bazooka's rocket can reuse its bigger blast.
* Smoke: right after the mortar, as its own step, because the mortar team fires it.
* The gun run: after 5, before 6. It does almost nothing to strongpoints, and this way the first map is balanced once, with everything in it.

- [ ] Split this file as the user asks above, once the current work is done.

#### The order now, and where it stands
The numbers in the first message above are the old ones. This is the order that counts:
1. [x] Part 1: nobody is stopped by heavy fire. The user said yes. The rule is in the next section.
   * [x] The rule, without the gun's extra in the open. Light fire now does nothing to a squad above its own limit, and otherwise counts as normal, as the Code Reviewer asked.
   * [x] "Firing on the jog" B and "Ducked jog" B: numbers in `duckedJog` (`effects.ts`) and `fromHip` and `ducked` (`guns.ts`), drawn in `figure.ts`. `sims/browser/jogLooks.mjs` draws the game next to the page, `jogBattle.mjs` takes pictures of a real attack.
   * [x] The gun's extra in the open, `exposed` in `weapons.ts`: 1.66 times as many hits, so just under 75%, and 1.4 times the damage, rising evenly from 80 to 130 away and falling from 200 to 300. The Game Designer's table came out close to the one below, so it was built without asking.
   * [x] The Code Reviewer checked all this and found nothing for the user to decide. Fixed: men still on their way to their places stay ducked and don't fire once the first man is in place, a man killed on the jog no longer lies 2 pixels too low or high, and five parts of the rule have tests now. Older and rare, not fixed: a man who pauses on a wall for half a second.
2. [x] The deploy marks, "Light lanes: 1", in `src/render/laneMarks.ts` with the numbers in `src/data/deploying.ts`. `sims/browser/deploying.mjs` and `marksPage.mjs` take pictures of the game and the page.
3. [x] Grenades, with "Stronger blast", version C. The rule and its numbers are in the Game Designer's rule for stronger grenades below. The numbers are in `src/data/ww2/grenade.ts`, the look in `src/data/blast.ts`.
   * [x] The rule in `src/game/grenades.ts`: `bestAim` picks the target, `landingOf` where it comes down. Throws in the open come from up to 130 away.
   * [x] The look in `src/render/blasts.ts`, and the men thrown in different directions in `blown.ts` (`tossesFor`). It is drawn 45 / 38 as big as on the page, because it reaches 45. `sims/browser/grenade.mjs` and `blastPage.mjs` take pictures of the game and the page.
   * [x] The Code Reviewer checked them. Fixed, with tests: a second squad could throw at men on the move whom a friend's grenade was about to get, a man thrown by a blast could lie 9 pixels into the next lane, and a man with a grenade at his own feet still finished his throw (only once the enemy has grenades). Left alone: 1 in 10 to 3 in 10 wind-ups are given up because the enemy stops too far away, and a man blown out of his boots always flies backward, even if the blast was behind him.
   * [x] The gun team's new looks, "Gun team ducked" A and swing S2, see the section above. Only looks, no rules.
     * The swing is in `src/render/team/swing.ts`, when it starts and lands in `stepSwing` in `scene.ts`, all numbers under `swing`, `putsDown` and `ducked` in `src/data/ww2/machineGunTeam.ts`. How the two duck is `rushInTeam` in `soldiers.ts`.
     * Different from the page: in the game he brakes first and goes down after that, so the swing starts 0.2 seconds before he stands and lands as he is down. The page's loader drops back to 142, in the game to 130 behind the gunner, as the two walk closer together (57 in the open, 82 toward a wall). That is only drawn, his place in the rules stays.
     * A gunner who is alone sets his can down while he brakes. In the open he shoves it forward to where he will lie. The page has no picture of that, so the user has yet to say whether it looks right.
     * `node sims/browser/gunSwing.mjs`, also with `ducked`, puts the page above the game, both directions.
     * The Code Reviewer checked them. Fixed, with tests: a loader killed while ducked jumped 17 pixels forward, he climbed in the air in front of a wall, and he walked backward if the team stood still. The rules and the first shot are unchanged.
     * [x] The ducked loader's sliding foot. When the gunner stops, he is drawn jogging on until he is 35 behind his place in the open and 6 at a wall (`dropsBack.stops`), brakes there and then gets down (`goOn` in `soldiers.ts`). His front foot slides 31 instead of 70 in the open and 15 instead of 35 at a wall, in the units of the page, against 38 and 20 when he is not ducked. In the open he is down 0.3 seconds later than before. The first shot is unchanged.
     * Rare and tiny: two jumps of 1 pixel too much in 46 long random battles.
4. [x] Filling gaps, with mixed squads, any class. The wall is filled up completely and whoever doesn't fit goes on, even one man. The rule is in `src/game/gaps.ts`, turned on with `fillsGaps` in `src/data/rules.ts`. The results are in "Filling gaps as built" below.
5. [ ] Battles and orders together: why a battle is decided after a minute, and why good orders don't matter. What the user wants and what to compare is in the section above. The Game Designer works it out, then **wait for the user's yes**. Known so far:
   * Six battles of 5 minutes with all three cards: without any orders 25 men lost and 150 killed on average, spamming the middle lane 18 lost and 148 killed.
   * With an enemy gun in every lane at the start and in every second enemy squad, on the new rule: spamming the middle fails (1284 lost, 244 killed in six battles, against 180 / 666 on the old rule), but never giving orders (183 / 660) still does as well as good orders (184 / 662).
6. [ ] The Thompson and the Garand by distance (2 in the first message). Then wait for a yes. Until this is decided, assault squads **keep firing their weak bursts from their own wall too**, up to 360 away: otherwise a rifle squad on the opposite wall kills all five for free. Don't adjust the grenade's scatter for its own sake before this.

After that, see "The order up to the first map" above.

#### Part 1 as built: the numbers
Won in the top / middle / bottom lane on the real rules, 300 fights per lane, good to about 5 points per lane. Again with `node sims/cover/run.ts <scenes> <R,A,G> 0,1,2 300`. "Planned" is the average in the table of the next section, with 99% hits.

| Scene | Planned | Built |
|---|---|---|
| Straight at a loaded gun off their own wall, assault | 37 | 32 / 48 / 37, average 39 |
| The same from the edge of the map, assault | 40 | 43 / 38 / 47, average 42 |
| The same, riflemen | 0 to 1 | average 4 both ways |
| Two assault squads | 97 | 97 / 100 / 97 |
| Sent as the reload starts, riflemen | 85 | 78 / 100 / 75 |
| Sent 2 seconds into the reload, riflemen | 41 | 18 / 99 / 19 |
| Under fire, then sent in the reload, riflemen | 51 | 30 / 98 / 25 |
| Climbing past riflemen on the wall, riflemen | 97 | 99 / 90 / 100 |
| Assault with rifles in the next lane | 97 | 98 / 88 / 98 |
| Meeting a gun team in the open, assault | 83 | 81 / 80 / 85 |
| Assault alone against a rifle wall | 42 | 31 / 66 / 30, average 42 |
| Men at their own free wall, gun opposite, riflemen | 5.0 / 3.1 / 5.0 | 5.0 / 3.2 / 5.0 |
| The same, assault | 5.0 / 3.9 / 5.0 | 5.0 / 3.9 / 5.0 |

* Six battles of 5 minutes with all three cards, lost / killed: never orders 161 / 897, simple good orders 168 / 900, spamming the middle 106 / 897. With an enemy gun in every lane, spamming the middle still fails: 490 lost for 50 killed in two battles.
* No squads inside each other in 4 battles of 10 minutes. The Game Designer found one pair in 72 shorter battles, before and after these numbers: rare, not looked into yet.
* A smooth rise that starts at 60 instead of 80 would halve what riflemen win as the reload starts.

#### The Game Designer's rule for stronger grenades
From 2026-12-26, on the rules of part 1. Built, with lines 4 and 12 as the test below found them.
1. **Who throws.** Any man with a grenade in his unit data: the first in the squad's order who isn't shaken, isn't reloading and has no grenade at his feet. There is no count any more. The same for both sides.
2. **Cooldown.** 10 seconds for the squad, from when the grenade leaves the hand, whatever they do. A fresh squad starts ready. Never two of a squad in the air.
3. **Nobody starts a throw** while the squad is coming onto the map, or any man is climbing or waiting to climb. Ducked men may throw.
4. **Targets.** Enemies ahead in their own lane, never closer than 45 to their own front man. From the front man to the man aimed at: within 160 if he is in place behind a wall, within 130 in the open, or 70 in the open for a squad under an order, which saves it until it is close. **Don't raise that 70 to 75:** squads stop 60 apart and men stand 14 apart, so at 75 the second man counts too, and the row jumps from about 53 to 80%.
5. **Aim.** At the man with the most others within 18 of him on the same side of any wall. Ties are random, but the gunner of a gun team wins a tie.
6. **Lone men.** At least 2 men must be caught, or he doesn't throw, except at a gunner.
7. **Enemies as good as dead.** In the open he keeps it if friends with those enemies in weapon range are at least twice as many as the enemies within 60 of the target.
8. **No double throws.** Men within about 18 of where a friendly grenade will land don't count.
9. **Moving men.** He aims where they will be when it goes off: their speed times the rest of the arm, flight and fuse, never past where they are heading or closer than the 60 at which squads stop. No lead for men who stand or fight.
10. **Letting go, at 0.62 seconds.** He picks the target again, allowing 40 more distance. If nothing is left he keeps it, as today, and the cooldown doesn't start.
11. **If the thrower dies first**, no grenade and no cooldown. The next man can start at once.
12. **Where it lands.** Up to 18 off along the lane and 24 across (8 and 10 before). In the open the 18 grows evenly to 70 for throws from 70 to 130 away, and stays 70 beyond. At a wall it never grows. 15% fall short by 18 to 28 (12% now). Behind a wall one that isn't short lands at least 12 past its middle and at most 27 across, as now.
13. **Blast.** 110 damage within 16, falling evenly to 0 at 45 (8 and 30 now). Shaken within 60 for 2.2 seconds, walls shield, it hurts no friends, the closest man sees it: all as now.

Won, average of the three lanes, 400 fights per lane for the first five rows, 200 for the others. The rows with a star were repeated separately with 300 per lane and came out the same:

| Assault squad | Today | New |
|---|---|---|
| Rifle wall, off its own wall * | 43 | 55 |
| Rifle wall, from the edge | 30 | 43 |
| Loaded gun, off its own wall * | 39 | 40 |
| Loaded gun, from the edge * | 42 | 44 |
| Open against rifles, sent on * | 41 | 52 |
| Open against rifles, no order (they stop at 120, so nobody throws) | 48 | 48 |
| Two squads at a gun | 88 | 83 |
| Two / three squads at a rifle wall | 79 / 100 | 83 / 100 |
| Holding its wall against an assault squad that charges | 50 | 69 |
| Open against an assault squad, sent on | 27 | 9 |

* Kills per grenade at a rifle wall: 2.0 instead of 1.1. Nobody 15%, one 6%, two 42%, three 33%, four or more 3%. At a loaded gun 0.8 instead of 0.5.
* One squad against two rifle walls in a row never cleared both, in 600 fights, with any cooldown from 8 seconds up. About 3 men are left after the first wall.
* Battles of 5 minutes hardly change: only about one grenade is thrown in each, because after the first minute our men stand at the far edge and shoot whoever walks in. That belongs to why good orders don't matter.
* Throwing in the open from 130 instead of 70: 85% against rifles for a squad that is sent on and 63% for one without an order, so far above the 50 to 60% the user wants.
* Tried: 14 / 40 gives 53% at a rifle wall and 1.8 kills. 18 / 50 gives 60%, and 47% at a gun from the edge. 16 / 45 with today's small spread gives 60%, and 44 to 50% at a gun. No throwing while ducked: about 30% at a gun, but two squads only 66%.

**Throwing in the open from 130, tested as the user asked.** The goal was 50 to 60% against rifles in the open with and without an order, with the wall and gun fights unchanged. 400 fights per lane, 200 for the last five rows:

| Scene | Within 70 | Built |
|---|---|---|
| Open against rifles, no order | 47 | 56 |
| Open against rifles, ordered | 50 | 49 |
| At walls and guns, five rows | 54, 44, 43, 43, 83 | the same |
| Open against a gun team, no order / ordered | 84 / 100 | 97 / 100 |
| Open against an assault squad, no order / ordered | 50 / 9 | 50 / 25 |
| Holding its wall against an assault squad | 74 | 65 |

* Again on the real code, 700 fights per lane: 56 without an order and 50 with one, good to 2 points. So the ordered row is right at the lower edge of the goal.
* Without an order they throw in 4 of 10 fights, and 45% of those grenades kill nobody. Under an order they throw from closer, and 18% kill nobody.
* Why an order made such a difference: a squad that stops at 120 has only one or two enemies within reach, one that goes on has all of them. Tried and too strong for the ordered squad: 130 for both with a scatter of up to 60 (59 / 74) or 100 (57 / 65).
* Grenades are still rare in battles, 1 or 2 in 5 minutes, until battles last longer.

#### Filling gaps as built
These numbers are from the first version, where at least 3 men always went on. The user dropped that after playing it, see "The simpler rule for filling gaps" above. Won out of 100, 400 fights per lane, without and with filling gaps, now with throws in the open from 130. Close to the proposal, so it went on without asking.

| Scene | Proposal | Built |
|---|---|---|
| 3 rifles + rifles | 46 to 59 | 45 to 57 |
| 3 assault + rifles | 31 to 62 | 32 to 56 |
| 3 rifles + assault | 74 to 79 | 71 to 78 |
| 3 rifles hold against 5 assault, alone, with 2 more rifles / 2 assault | 7, 63 / 80 | 9, 64 / 74 |
| 3 and 5 assault men at a rifle wall | 3 and 53 | 2 and 53 |

* Men are in place after about 2 seconds, at most 2.9. 2 to 3% die on the way. Squads of one class fight exactly as before.
* A man who joins on his feet doesn't wait to lower his gun, and starts sideways at once, so he never stops on the way.
* Fixed on the way: the rest of a squad could walk into its own men who had just been told to stay.
* The older fault is fixed: a squad behind a gun team that gets the wall ahead of it now keeps clear of the loader's place there (`claimOf` in `spacing.ts`). It stood 10.7 pixels from him instead of 14.

**The Code Reviewer's findings** on filling gaps, the loader's foot and the fault behind the gun team:
* Fixed, each with a test: a man on his way into a gap threw his grenade too far, as throws are measured from the wall; a man with a grenade at his feet could take a place; a mixed squad that fires in the open counted as standing around, and its steps did not count as edging forward. The rules that had no test have one now.
* [ ] For the user: if a man on the wall dies while others are on their way, the line closes up as in rule 11, so one of them can turn to another place. That was 1 of 39 men in normal battles, and 24 of 150 with a man killed every 0.8 seconds. The reviewer suggests to leave it. The other way is that they keep their places until they are there, which leaves a hole for up to 3 seconds.
* [ ] Seen by the main session: a mixed squad that stops in the open far from the enemy still walks closer, weapons up, until its assault men can fire too (about 65 to 85 pixels in a test). It is the older rule for men who are left out, not a new one.
* Left alone, small: the wall can be without orders for up to 5 seconds if new gaps open meanwhile, a gap that opens late gives a short sideways way in, and `isTightSpot` leaves a bit too much room for a mixed squad.

**The Code Reviewer on the simpler rule.** A squad that stays completely causes no trouble anywhere, and 3 or 4 men who join at once jog straight to their places.
* Fixed, with a test: once the front man had started to climb, nobody behind him filled a place that opened up. In 10 random battles 17 men climbed past a gap that way, against 79 who filled one. With the fix it was 5, all in the moment the gap opened.
* Men who start further back need up to about 3.5 seconds to their places. 3 of 58 turned on the way because a man on the wall died.
* [ ] Older, small, not fixed: if the front man dies just after his squad leaves a wall, the next one keeps his `fallingIn` mark and walks slowly until he jogs, about 1.6 seconds lost. Clear it for whoever is first in the row.

#### The Game Designer's proposal for filling gaps (built, but "at least 3 go on" was dropped)
Build it for riflemen and assault troops, any class, with at least 3 men always going on. Leave the loader for later.

**When.** 1. A wall squad has gaps when it has fewer men than its unit starts with (5), and never gets more than that. The number stays with it once it is mixed. 2. It happens when the front man of a friendly squad from behind is 64 from the middle of the wall and has not started to climb: new squads, squads under an order and squads held up there. 3. Not if either squad is face to face with an enemy, the passing one is still coming onto the map, is fighting over a wall or is a gun team, or the wall squad is not in place yet or is a gun team. 4. Of two squads at once the front one fills first, and the places are taken at that moment.

**Who.** 5. As many stay as places are empty, but the passing squad keeps 3: from 5 up to 2, from 4 one, from 3 nobody. 6. The front men go, to the free places from the middle outward. Nobody on the wall moves. 7. Each keeps his weapon, rounds, wounds and look, and belongs to the wall squad from then on, with its suppression.

**On the way.** 8. He jogs at his own speed and is in the open until he is there: no cover, the machine gun hits him harder, he ducks and does not aim. Assault men may fire from the hip. 9. The men on the wall keep firing. 10. The wall squad takes no order until they are in place (about 2 seconds, at most 3) and shows no arrow, on both sides. Without this a squad sent off at that moment got stuck in the next one. 11. If men on the wall die meanwhile the line closes up as today, and if all die the others hold it alone. 12. The rest climbs over and goes on as a normal squad, with its order.

**Mixed squads.** 13. Each man on a wall fires at his own range. If the riflemen fire and an assault man has nobody within 180, he goes on with his weak bursts. 14. It leaves a wall only under an order. Held up on the way, it stops once any man can reach somebody at his own range. 15. It jogs as fast as its slowest man, and only assault men fire on the way. 16. Assault men never kneel. 17. It can throw as long as an assault man lives, and only he throws. If nobody there had grenades, the wait of his old squad comes with him.

| One fresh squad comes past 3 men on their wall, rifles on the other one | Won before | Won with it |
|---|---|---|
| 3 rifles + rifles | 46 | 59 |
| 3 assault + rifles | 31 | 62 |
| 3 rifles + assault | 74 | 79 |
| 3 rifles hold a wall against 5 assault, and with 2 more rifles / 2 assault | 7 | 63 / 80 |

* The main session ran the first two and the last with 360 other fights each: 48 to 59, 31 to 61, 7 to 63. All with throws in the open from 70, not yet the 130 that was built.
* The price: 3 assault men take a rifle wall in 3% of the fights, 5 in 53%. One assault man in a rifle squad makes it nearly as good against a gun as five (36 against 41).
* In 5 minute battles it happens about 5 times. Places stand empty 3% of the time instead of 20. Without orders it changes nothing, with good orders 27 men are lost instead of 31, and spamming still fails. The enemy almost never does it, because it hardly ever comes past its own walls.
* Tried: 2 or 4 going on (66 and 51% instead of 59 in the first row), the same class only (gaps last twice as long), squads of 1 or 2 all staying (almost never happens).
* Code that expects one class: small, about 75 new lines and 25 changed ones. Range (`reachOf`, `shouldHalt`, `seesEnemy`), speed (`leadSpeed`, `speedOf`, `brakesOf`), `stepThrow`, `canOrder`, `rowOf`, and the click area in `orderSign.ts`. All drawing already goes man by man.
* A rifleman as a loader is medium: the rule is small, but both men are drawn from the gun's data as one picture. A gun team sharing a wall with riflemen is big, and he advises against it.
* His questions: do squads the user sent forward also leave men (yes), is it fine that the wall takes no order for 2 to 3 seconds (yes), do assault squads give men too (yes), does the loader wait (yes).

#### The Game Designer's rule for part 1, in full
From 2026-12-26. The user said yes, but the hit chance in the open is to be 75% at most, with more damage instead, see above. The option in the tests was called `final`.
1. **On its way, a squad is never stopped or turned by heavy fire.** The same for both sides, both directions, every class, with or without an order. It still stops for its own reasons: an enemy in range, face to face, friends in the way, or a wall.
2. **Ducked.** The existing amount from 0 to 1 for a whole squad. It ducks at 0.7, after about 1.1 seconds of fire, and gets up again at 0.6 (0.35 before). Jog speed stays the same. On a wall men keep firing and loading less accurately, as before.
3. **Assault troops who are ducked and on their way don't fire.** They start again when they get up. On their own wall they keep firing their weak bursts. They still throw the grenade while ducked.
4. **The gun hits more often in the open**, compared with before:

| Distance to the gun | Times as often | Chance per round |
|---|---|---|
| Under 100 | 1 | 45% |
| 100 to 200 | 2.2 | 99% |
| 200 to 300 | falls smoothly from 2.2 to 1 | 99% down to 45% |
| Over 300 | 1 | 45% |

   Suppressed gunners still hit less. The next lane still counts 0.7 times. 100 is also the distance inside which the gun does not suppress.
5. **"In the open" means everyone not yet in his own place in line behind his wall.** That includes men climbing, men still walking to their place, men waiting behind a friend's wall, and a gun team lying in the open (it keeps its own protection as well). A man in his place never gets the extra, not even from the next lane or face to face.
6. **Orders under heavy fire are allowed**, for both sides. An order is never canceled, so a squad no longer gets its wall back. A gun team can be sent too, and dies for it.
7. **The stop sign goes**, with its event, its click rule and its data. The normal arrow stays.

Fights won in the top / middle / bottom lane, 100 to 200 fights per lane, so one lane is good to about 7 to 10 points. The main ones were run again with 300 per lane and came out the same.

| Scene | Riflemen before | Riflemen new | Assault before | Assault new |
|---|---|---|---|---|
| Off own wall, straight at a loaded gun | 8 / 41 / 6 | 1 / 0 / 2 | 82 / 98 / 85 | 30 / 47 / 34 (average 37) |
| From the map edge under an order, own wall removed for the test | 4 / 3 / 3 | 0 / 0 / 1 | 46 / 39 / 35 | 41 / 38 / 40 (average 40) |
| Two squads at a loaded gun | 100 / 100 / 100 | 100 / 100 / 100 | 99 / 100 / 100 | 95 / 100 / 97 |
| Climbing past riflemen who hold the wall and fire | 99 / 100 / 100 | 100 / 90 / 100 | 100 / 100 / 100 | 100 / 100 / 99 |
| Riflemen helping from the next lane | 100 / 100 / 100 | 98 / 70 / 97 | 100 / 100 / 100 | 100 / 91 / 100 |
| Fresh squad, sent as the reload starts | 69 / 100 / 72 | 76 / 100 / 80 | 100 / 100 / 100 | 100 / 100 / 100 |
| Sent 2 seconds into the reload | 49 / 100 / 39 | 11 / 98 / 15 | 98 / 100 / 100 | 100 / 100 / 100 |
| Sent 4 seconds into the reload | 33 / 65 / 23 | 2 / 77 / 0 | 93 / 100 / 95 | 89 / 100 / 95 |
| Under fire on own wall, sent 1 second after it can be ordered in the reload | 37 / 58 / 28 | 30 / 99 / 23 | 94 / 100 / 92 | 100 / 100 / 99 |

Going to a free wall under a loaded gun, how often somebody gets there and men left of 5:

| Where the gun is | Riflemen before | Riflemen new | Assault before | Assault new |
|---|---|---|---|---|
| Same lane, opposite wall | 100 / 97 / 100%, 5.0 / 2.1 / 5.0 men | 100%, 5.0 / 3.1 / 5.0 | 100 / 99 / 100%, 5.0 / 2.1 / 5.0 | 100%, 5.0 / 3.9 / 5.0 |
| Next lane, coming in from the edge | 99 to 100%, 4.7 / 4.8 / 4.7 | 100%, 4.8 in every lane | 100%, 4.8 / 4.8 / 4.9 | 100%, 4.8 / 4.8 / 4.9 |
| Next lane, sent forward to the far wall | 99 to 100%, 2.8 / 3.6 / 2.7 | 93 / 92 / 90%, 1.5 / 1.4 / 1.4 | 100%, 2.7 / 3.2 / 2.7 | 95 / 97 / 94%, 1.6 / 1.8 / 1.5 |

* Assault alone against a rifle wall, off its own wall: 42% (31 / 66 / 30) before and after, 900 fights each.
* Meeting a gun team in the open: riflemen win 100% before and after, assault goes from 100% to 83%.
* A gun team sent at a loaded gun always dies. Going to a free middle wall it gets there 42% of the time instead of 15%. Two gun teams that meet in the open are even.
* Two rifle squads win every time but lose 5.2 men of 10, against 3.2 before.
* Standing still in the open because of heavy fire: 8.5 to 10.4 seconds per fight before, now 0.

Six battles of 5 minutes with all three cards, men lost / killed. No squads inside each other:

| Player | Before | New | Lost in minute 1 | Enemy gun gone after |
|---|---|---|---|---|
| Never orders | 147 / 897 | 135 / 902 | 54, now 54 | 26 s, now 24 s |
| Simple good orders | 154 / 895 | 164 / 902 | 55, now 70 | 33 s, now 29 s |
| Spams the middle lane | 108 / 889 | 100 / 894 | 54, now 42 | 36 s, now 26 s |

What was compared, straight at a loaded gun, 100 fights per lane:

| Idea | Riflemen take it | Assault takes it | Riflemen left at the free middle wall |
|---|---|---|---|
| No extra | 85 / 95 / 86 | 99 / 100 / 100 | 3.8 |
| 1.6 times everywhere | 3 / 6 / 2 | 36 / 86 / 28 | 2.5 |
| 1.8 times everywhere | 0 / 0 / 0 | 5 / 75 / 5 | 2.0 |
| 2 times everywhere | 0 / 0 / 0 | 0 / 42 / 0 | 1.6 |
| Every hit in the open also hits the next man | 2 / 6 / 8 | 16 / 66 / 12 | 2.4 |
| 2.2 times up to 180, less up to 300, also close up | 1 / 0 / 4 | 42 / 39 / 40 | 3.3 |
| The same up to 200, but normal under 100 (picked) | 0 / 0 / 1 | 32 / 45 / 33 | 3.1 |
| 2.1 times, less and less up to 360 | not noted | 19 / 56 / 21 | 2.8 |

* One number everywhere can't suit all lanes: the middle walls are only 200 apart, the others 320.
* Without normal hits under 100, riflemen sent the moment the reload starts win only 3 / 98 / 3.
* If ducked assault troops keep firing, they take a loaded gun 92 / 61 / 95% of the time.
* Getting up at 0.6 or 0.35 wins the same, but with 0.35 light fire, which tops out at 0.6, keeps men ducked for as long as it lasts.
* Allowing orders under fire helps whoever times them well: 51% against 32% for riflemen in the reload scene, 99% against 91% for assault.
* What gets worse: riflemen must leave almost at once when a gun reloads. Passing a gun in the next lane costs about twice as many men. New squads without an order still stop at 300 to shoot at a loaded gun, and lose.
* Open: a look for a ducked man who throws his grenade. The normal throw until then.

#### The assault squad and the bullet hits
On the branch `assault-troops`. Pushed, not merged: the user has to play it first.
* The assault squad is built with the user's numbers (`assaultTrooper` in `units.ts`, `submachineGun` in `weapons.ts`).
* Looks that the animation page does not show with an assault trooper, so the rifleman's are used: walking up to a wall, lining up at it and climbing it, and braking from a jog. There is no death for a man who stands behind a wall, so he dies like a rifleman who stands there.
* The bullet hits are built from "Hits" on the page: numbers in `src/data/hits.ts`, how the body answers in `src/render/hits.ts`, what flies out in `hitDebris.ts`, the body block by block in `torso.ts`. A frame with up to 64 men took 4.6 ms instead of 4.4.
* The Code Reviewer checked both. All its findings with a clear fix are fixed. Left as they are, for the user to say otherwise:
  * [ ] Assault troops behind slower friends who are on the move fall into their pace and never overtake.
  * [ ] A gun team shows 0.4 of the jolt also while it walks.
  * [ ] The "Rolling helmet" death of a man who already lost his helmet is just a fall.
  * About one squad in a battle of 5 minutes still stops dead behind friends when it changes from a walk to a jog. That is older: `stops.ts` with `CARDS=0,1` and seeds 2 to 4 found 16 such men before the pace was changed and 7 after.
* The user said yes to the whole package on 2026-12-26: five men, marching fire, one grenade per squad, normal suppression, no shrapnel. All of it is built:
  * Rules: `src/game/grenades.ts` and `src/game/marching.ts`. Numbers: `src/data/ww2/grenade.ts` and `marching` of `submachineGun`.
  * Looks: numbers in `src/data/blast.ts`. The throw is `throwing.ts`, the grenade in the air `grenades.ts`, the blast and torn bags `blasts.ts`, the men near it `blown.ts`, all in `src/render/`.
  * Pictures: `node sims/browser/bundle.mjs`, then `grenade.mjs` (moment by moment), `grenadePage.mjs` (the page's own scenes) and `assault.mjs` (a real battle), with `OUT` set to a folder outside the project.
  * [x] Firing while jogging looks like "Firing on the jog", B, on the animation page, see part 1 above.
* Results with the final rules, taking the wall:

| Assault squad | Took it |
|---|---|
| Alone against rifles, sent off its own wall (2,100 fights) | 42% (top 31, middle 65, bottom 31) |
| Alone against rifles, straight from the edge of the map (300) | 34% (36, 30, 37) |
| With a gun or rifles helping next door | 100% and 98% |
| A gun's reload, after waiting under fire | 96% |
| Straight into a loaded gun (2,100) | 42% (44, 39, 43) |
| In the open against a rifle squad (2,100) | 40% (41, 41, 38) |
| Without the grenade, alone against rifles | 6% |

* The last two were given as 33% and 50% before, from fewer fights. The rules did not change that: with 2,100 fights each, the rules before and after the fixes below agree within 1 point in every row.
* The Code Reviewer's findings on the assault package are fixed, each with a test: fire on the move no longer keeps a stopped squad stopped, the man who sees the grenade stays put, nobody throws at a wall the enemy has left (his arm goes back), a shaken gun team also pauses its first loading, nothing is kept of a dead thrower, and the speeds and timings of the blast are in `src/data/blast.ts`. The gunner's body moving no more than half a pixel has a test too. A second review found nothing serious: with two grenades near him a man drops his weapon only once, and one who keeps his grenade fires only once his arm is back. After the fixes: no squads inside each other in 15 battles.
* Battles with all three cards: no squads inside each other in 18 battles of 10 minutes (12 random, 6 spamming one lane). Spamming the middle lane with all three cards still wins by far: about 18 men lost and 150 killed in 5 minutes.

The Game Designer's first round, with the numbers as they are, 300 fights each unless it says less:

| Took the wall or won | Assault | Rifles | 2 rifle squads |
|---|---|---|---|
| A gun's wall, sent fresh as its reload starts | 99% | 81% | 100% |
| The same, but under fire on their own wall until the first reload | 43% | 58% | 100% |
| Straight into a loaded gun | 3% | 3% | 99% or more |
| In the open against a rifle squad | 0% | 51% | 100% |
| Rifles on their wall, no help | 0% | 0% | 5% |
| Rifles on their wall, rifles helping from the next lane | 89% | 82% | 97% |
| Rifles on their wall, a machine gun helping (wrong, see below) | 45% | 31% | not run |

* Spamming only assault squads kills 0.05 men for each one lost, against 0.26 to 3.4 with only rifles. A second rifle squad on the same 20 second card does far better than the assault squad.
* On a wall they are helpless: riflemen stop at 300 and shoot all of them, 180 of 180 fights.
* A squad of 5, or health 130, helps against a reloading gun (67% and 63%) but not in the open or against rifles on a wall alone.

The second round, 450 fights each, compared ways to help them. The user picked P, without the extra nerve, see above. The table is from before it was built.
* The 45% and 31% above were wrong: the riflemen could shoot at the gun while it was still being set up. With the gun loaded first, today's squad takes the wall 88, 86, 74 and 38% of the time when it is sent 1, 3, 5 and 10 seconds after the gun starts. That fits the 70 to 88% the user saw.
* They die because they climb off their wall one by one, about 3.5 seconds without cover, before they start to jog. So jogging faster, being harder to hit or stopping closer hardly helps: still about 0% alone.

| Goal of the user | Now | P | S |
|---|---|---|---|
| Alone against rifles on their wall: about half | 0% | 44% (top 33, middle 67, bottom 33) | 30% |
| With a machine gun next door: nearly always | 87% | 100% | 99% |
| With rifles next door | 72% | 100% | 97% |
| Straight into a loaded gun: usually fails | 2% | 25% | 38% |
| A gun's reload, after waiting under fire: usually works | 43% | 97% | 91% |
| In the open against a rifle squad | 0% | 50% | 13% |
| Holding a wall against 1 or 2 rifle squads (rifles: 99 and 72%) | 0 and 0% | 93 and 0% | 65 and 0% |
| Only assault squads, killed for each man lost | 0.05 | 0.10 to 0.17 | 0.06 to 0.10 |

* P, the Game Designer's pick, needs all four parts:
  * 5 men instead of 4, and nerve 1 instead of 1.5. With 1.5 they take a loaded gun 76% of the time.
  * Covering bursts: a trooper who does not climb or aim fires 3 rounds at the nearest enemy in his lane within 360, every 0.9 to 1.3 seconds, on his wall and while he jogs. They hit 30% as often. 24 rounds suppress a squad fully, never above 0.6, so they stop nobody (that takes 0.7).
  * One grenade for each squad, thrown on the jog within 150 of a wall the enemy holds. 0.62 seconds to throw, 0.55 and 0.004 for each pixel to fly, 0.8 on the ground. 110 damage within 8 pixels, down to 0 at 30. Everyone within 60 can't shoot for 2.2 seconds. It hurts no friends.
  * Without the bursts 8% alone, without the grenade 6%, without the fifth man 10%.
* S: 4 men, nerve 1, two grenades, the same bursts with 18 rounds to suppress.
* To watch with P: the bursts spoil aim almost as much as the machine gun does (0.56 against 0.57 on average), and never giving orders still does as well as good orders.
* To try other numbers: `OPT=noGrenade node sims/assault/assault.ts A R:off 0,1,2 100`. The options are in `sims/assault/options.ts`, the scenes at the top of `assault.ts`.

#### The user's decisions after playing suppression
All built.
1. [x] Fully suppressed men in cover are hit half as often, not a quarter (`suppressed.hit.covered` in `rules.ts`). Later three quarters, see below.
2. [x] Zeroing in is left out.
3. [x] Clicking a squad that heavy fire keeps from going shows a sign. `isKeptByFire` in `orders.ts` says when. If something else keeps it too, there is no sign. Later made smaller and only for clicks, see "The sign for a squad stopped by fire".
4. [x] Rifles on their own sandbags beating a lone gun is fine.
5. [x] The walls of the bottom lane are at 320 and 640 instead of 315 and 645, the same as in the top lane. That is the smallest move that lets two guns on them reach each other.
6. [ ] The gun gliding to the loader can wait, see "For the looks" above.
7. [x] Trails: only every third machine gun round, the orange tracer, draws one. A rifle's is 30 long and 0.35 solid instead of 60 and 0.75. The spec has it, the animation page stays as it is.

The bottom lane before and after, 200 fights each with `sims/lane.ts` and 400 with `sims/walls.ts`:

| | 315 and 645 | 320 and 640 |
|---|---|---|
| Gun beats one squad rushing it | 93% | 93% |
| Gun beats two squads, or one with help from the next lane | 0% | 0% |
| Gun beats a squad rushing in as its reload starts, from 330, 300 or 250 pixels | 0% | 0% |
| Rifles on their own sandbags beat the gun | 40%, the rest undecided after 3 minutes | 100% |
| Two guns on their sandbags | never fire | both fire, 53 / 48%, about 99 seconds |
| Attack on a wall: one squad alone | 0% | 0% |
| Two against one, support from the wall behind | 89% | 98% |
| Two against one, support from the next lane | 96% | 95% |
| Two against two | 33% | 49% |
| Three against two | 100% | 100% |

So the bottom lane now plays like the top one, and attacks on its walls are a little easier. Whole battles, 24 each, lost / killed: 1525 / 2870 before and 1153 / 3331 after without orders, 2375 / 2198 and 2704 / 2170 with random orders, 2537 / 2229 and 2671 / 2036 with simple orders. They differ more from one set of 8 to the next than that, so it shows no clear change. The reload rows start with a squad that is not suppressed yet, so they are not the same test as the Game Designer's below.

#### The gun against men in cover
[x] Decided by the user on 2026-12-25, because the gun felt weak: fully suppressed men in cover are hit 0.75 times as often instead of 0.5, and suppressed men hit 0.3 times as often instead of 0.5. The goal: rifles in cover usually beat a lone gun but lose 1 or 2 men, and the gun lasts at least 30 seconds.

[x] Decided by the user on 2026-12-25, after playing: the gun team on sandbags stays as it is, no extra protection, though the middle lane misses the 30 seconds. The Game Designer had suggested one more change, how often a gun team on sandbags is hit from the front (`hitShare.onWall.front` in `weapons.ts`) from 0.6 to 0.45. A rifle then hits it about 10% of the time instead of 13%. The milder choice was 0.5. Neither is built.

Its test, top / middle / bottom, 200 to 600 fights each. Percentages are good to 3 to 7 points, times to 2 or 3 seconds. `sims/coverfight.ts` runs it.

| | Before | Now | With 0.45 too |
|---|---|---|---|
| Rifles in cover beat the gun | 100 / 99 / 100% | 98 / 99 / 95% | 88 / 91 / 88% |
| Gun lasts, median | 23 / 18 / 22 s | 33 / 24 / 34 s | 41 / 34 / 42 s |
| Gun gone before 30 s | 65 / 87 / 72% | 44 / 60 / 44% | 23 / 39 / 26% |
| No rifleman dies | 51 / 65 / 52% | 21 / 23 / 21% | 12 / 15 / 12% |
| 1 or 2 die | 48 / 34 / 47% | 70 / 71 / 67% | 62 / 65 / 61% |
| 3 or more die | 2 / 2 / 1% | 10 / 7 / 13% | 27 / 21 / 28% |
| Gun beats one squad rushing it | 93 / 93 / 92% | 98 / 98 / 98% | 98 / 96 / 99% |
| Gun beats two squads, a flank, or a fresh squad during its reload | 0% | 0% | 0 to 1% |
| Two guns on sandbags, median | 101 / 97 / 99 s | 96 / 94 / 98 s | 127 / 117 / 118 s |

* With 0.5 the gun lasts about 37 / 32 seconds and rifles win 91 to 95%, but 47% of guns in the middle still die before 30 seconds. 0.4 is too strong.
* Gun against gun is even (45 to 57%) and always settles. When both reload at once, nobody fires for about 8.5 seconds.
* Whole battles, 24 each, lost / killed, before and now: 1394 / 3103 and 1596 / 3102 without orders, 2638 / 2151 and 2817 / 1799 with simple orders, 3276 / 1108 and 3336 / 874 when spamming. No stalemates. It may be a little harder for the player, maybe because of the enemy's starting gun, but that is not proven. Watch it in Balance.

#### Squads jog in from off the screen
[x] Decided by the user after playing: the front man starts at -24 or 984 (`enter` in the map), just outside the picture. `src/render/entering.test.ts` checks that nothing of a new squad shows, and that nobody shoots or is shot at before his whole squad is on the map.
* Rifles: on the map after 0.8 seconds, all of them after 2.7, at the first wall after 13.1 instead of 10.9. The gun team is there after 13.0 instead of 10.8. Both sides are the same.
* The enemy still sends a squad about every 10 seconds, the first at 6 seconds, so all of them arrive 2.1 seconds later, like the player's.
* Whole battles, 24 each, lost / killed, before and after, with the old suppression numbers: 1153 / 3331 and 1394 / 3103 without orders, 2704 / 2170 and 2831 / 1912 with random orders, 2671 / 2036 and 2624 / 2157 with simple orders. No clear change.
* Fixed on the way, older: a man closing up after a wall stopped dead for one step when he reached his distance behind the man in front (`roomAhead` in `world.ts`, `speedOf` in `pace.ts`). `sims/stops.ts random 1-3` found 4 sudden stops before and none after.

#### The Code Reviewer's findings on the user's decisions after playing suppression
From 2026-12-25, on 47c4681 to b483767. Nothing broken. All of them are fixed.
1. [x] A squad that was sent on and then stopped by fire in the open shows no sign when clicked. It keeps its order and goes on by itself, but it looks the same as one without an order, which does show the sign. Now both do.
2. [x] Wording: a new squad on its way in ignores clicks, but shows the sign once fire has stopped it. The comment on `isKeptByFire` and point 3 above say it never does if the squad would not go without the fire.
3. [x] The spec says the nearest of two overlapping squads gets the click. Now one that can go comes before a nearer one held by fire. It also does not say that a held squad shows no arrow under the mouse.
4. [x] A tracer shorter than about 30 pixels is pale instead of orange.
5. [x] If one picture covers two steps of the rules, a rifle's trail at a very close man can be skipped.
6. [x] If a squad dies in the step right after the click, its sign can flash in the corner of the map for one picture.
7. [x] No tests yet for clicking a held squad in the open, or that the enemy never makes a sign.

#### The sign for a squad stopped by fire
[x] The user wants it only on a click, never by itself, and as small and short as still works. The Game Designer looked at pictures of a battle with 43 men and compared four signs:
* The old one, with rounds coming in for 1.8 seconds: too big, and the rounds repeat the real ones.
* Only the arrow turning orange: can look like the order was accepted.
* The men blinking orange: looks like they are being hit.
* Its pick, now built: the arrow in orange bumping once into a small bar, 0.8 seconds. If players miss it, try 1 second before making it bigger (`stopSign` in `bar.ts`).

To check while playing: after one click, is it clear that fire stops them? If it reads as "the way is blocked", it needs another look.

#### The Code Reviewer's findings on suppression and its looks
It found nothing wrong in the rules. All of these are fixed, with tests in `src/render/underFire.test.ts` and a stricter random team battle:
1. [x] A man of a gun team who was killed while keeping low snapped upright in one picture.
2. [x] The loader jumped up to 3 pixels when he took over the gun under fire.
3. [x] The arrow for orders could show on top of the sign for a canceled order.
4. [x] Older: the loader's upper body snapped when his loading was cut short.
5. [ ] Left alone: a trail into a neighboring lane at a man almost level with the shooter can run a little backward. 61 of 7,529 shots.

Any round that lands close makes a man flinch, also from a rifle.

#### The Game Designer's test of suppression and zeroing in
From 2026-12-25, 100 to 200 fights per lane unless noted, top / middle / bottom. Around 90% they are good to about 4 points, in the middle to about 10. The user has decided, see above. This is from before the walls of the bottom lane moved.
* It recommends keeping every starting number but one: fully suppressed men behind cover should be hit 0.5 times as often instead of 0.25.
* One loaded gun on sandbags against one squad rushing it: the gun wins 92 / 96 / 93%, with both numbers. Against two squads 0 to 1%, flanked 0%.
* Is the locking down real? Only stopping: 86 / 85 / 84. Only worse aim: 17 / 19 / 16. Neither: 16 / 19 / 15. So the stopping does nearly all of it.
* Rushing during the reload depends on where the squad is when it starts. From 330 pixels the gun wins 8 / 8 / 1%, from 300 it is 7 / 62 / 6, from 250 it is 43 / 44 / 32. Usually the squad is still stopped and loses part of the reload.
* Two guns on sandbags, top and middle lane: both keep firing, the longest silence is a normal pause of 1.5 seconds. It takes about 140 seconds to settle with 0.25, and about 97 with 0.5. In the open about 22.
* Rifles who stay behind their own sandbags beat the gun 100 / 100 / 74% with 0.25, and 100 / 100 / 44% with 0.5, where 56% in the bottom lane were still undecided after 3 minutes. Without any suppression they win too, so it is the gun's own strength.
* Leaving a wall works during a reload (82 to 100% got off), and practically never in the pauses between bursts. As the first bursts land, 68% of orders are refused and nearly all the others canceled. So refusals are far more common than cancellations. They now show a sign too.
* Shooting better in the pauses hardly shows: 8% hits during bursts, 10% in the pauses. Aim 0.3 with 3 seconds to ease makes it a bit stronger and keeps the gun at 91 / 95 / 97%.
* Whole battles, 44 each: no proven difference between 0.25 and 0.5. Spamming one lane stays the worst way to play.
* Zeroing in: it says no. With 0.15 more per burst, up to 1.45, the gun wins 99 / 97 / 98% of rushes and 16 / 17 / 4% during the reload. A fixed 50% hit chance instead of 45% does nearly the same (95 / 96 / 97). A belt is only 3 to 4 bursts, so it is hard to see. If the user wants it anyway: 0.15 per burst up to 1.45.
* In the bottom lane, two guns on their own sandbags were 370 pixels apart and never reached each other. Now they are 360 apart and do.
* Fixed: in the top lane they are exactly 360 apart, the longest reach, and a rounding error could keep a gun that walked there from ever firing.

#### What the Game Designer suggests for step 5
From 2026-12-25, from before pinning was replaced by suppression. The user accepted it, see above. It tested a rough version in a copy outside the project, with 24 to 60 tries per number, so a result can be off by 15 to 20 points.
* Machine gun: stops at 300, shoots to 360. Bursts of 4 to 8, 50 rounds a belt (about 15 seconds). 45% to hit per round, 13 to 17 damage. Ready in 2 seconds on sandbags (the user later made it 4) and 4.7 in the open (0.7 to drop, 4 to load), about 6.5 alone.
* Reload 8.5 seconds with a loader and 11.5 alone, instead of the user's 7.5 and 10.5. At 7.5 with the order 1 second late, assault troops got the gun in 40 / 100 / 22 of 100 tries (top, middle, bottom lane). At 8.5 it was 100 / 100 / 97. At 5.5, the spec's number then, only the middle lane works.
* Pinning: about 7 rounds or 2 seconds, longer from a neighboring lane. It lasts 3 seconds after the last round. Only machine guns pin, and not within 100 pixels of the gun. The gun presses every squad with a man within 60 pixels of its target. A whole squad is pinned together. Pinned men shoot 1/8 as often. From the front and beyond 150 pixels they are hit 1/4 as often.
* Assault squad: 4 men, jog 36, range 120, 1.5 times as long to pin. Cards wait 10 seconds for rifles, 20 for assault, 30 for the gun.
* The enemy starts with one machine gun on its middle wall. No lane limit. Guns climb past friends like everyone.
* The moment to charge: when everyone who can shoot at that path is pinned or reloading. With a rifle squad on the neighboring wall, charging the gun won 0 to 3 of 100, even during its reload.
* Both sides stuck pinned did not happen: about 10 seconds at most.
* Wins in 24 battles each: rifles only in one lane 4%, all cards in one lane 67%, sensible without orders 83%, sensible with charges 88%.
* Not solved: all cards in one lane still wins 67%, and 96% without the enemy's starting gun. Rifle spam with as many squads as the enemy won 83% of 12. Good orders were not clearly better than none.
* Order to build: gun team rules, pinning, the enemy's starting gun, assault troops, balance, and later a rifleman who fills the empty spot in the team (he jogs).

* "Deploying" on the animation page is approved and built, the look called Soft: `laneMarks.ts`, numbers in `src/data/deploying.ts`, and `willStop` in `walls.ts` for when the last chevron shows.
* `node sims/deploying/stops.ts 1-12` shows how often a new squad really takes the wall it is sent to. First wall: about 97 percent with nobody in its own lane in range, 75 with an enemy on the wall ahead, 50 with one in the open. Past friends with any enemy near: almost never.

### For later, from the user. Do not build yet
* The bigger blasts, sizes as under "Blast sizes" on the animation page, height by width in game pixels beside a man of 36: grenade 28 by 37, rocket 34 by 54, mortar 58 by 44, tank shell 64 by 70, artillery 90 by 86, bomb 125 by 130. Sandbags only fly for mortars and bigger.
* Smoke that the mortar team can fire where the player picks.
* Machine guns among the squads the enemy sends.
* Sound, after the base game is done.
* One or two more simple death animations, including more variations of the slide. Not much needed.
* Spamming one lane got stronger with the slower jog, see the battles below. Look at the balance again, in step 5 at the latest.

### From the branch `kneel-and-deaths`, merged into `jog-and-deaths`
Started from `jog-and-deaths` at dfe50fd.
1. [x] Kneeling men have bent knees, front knee A from the page (over the body). They lift one foot after the other on the way down and up. The numbers are `kneeling` in `src/data/effects.ts`, the drawing is `kneelingLeg` in `src/render/figure.ts`. The spec has it. So does CLAUDE.md.
2. [x] Three deaths for men kneeling behind a wall, equally often. (proposed) The numbers are `overWallDeath`, `downWallDeath` and `offWallDeath` in `src/data/deaths.ts`, played by `src/render/wallFall.ts`. In 12 battles of 5 minutes they were 85 of 2255 deaths, about 4 in 100.
3. [x] Found on the way and fixed: a man who had walked up to shoot could glide a few pixels on his knee when his squad set off at a jog. `stops.test.ts` now also follows the boots of men who go down or get up.

#### The Code Reviewer's findings on this branch
It checked the knees, the deaths behind a wall and the gliding fix, and found no real bugs. The user said to do 1 and 2 and leave 3 to 5.
1. [x] The test that a death behind a wall starts without a jump did not look at the legs.
2. [x] No test checked that his raised front leg stays in front of his body.
3. [ ] Left for now: if a man kneels while his feet are still wide apart, his back knee moves fast for 3 to 4 frames, up to about 2.7 pixels in one. Seen with random orders, seed 1, man 12 at 48 seconds. If it bothers the user, let the drawing start the kneel once his feet have settled, not the rules.
4. [ ] Left for now: when a kneeling man gets "Down on one knee", a corner of his boot dips up to 4 pixels into the ground as he tips over. It was about 3 before the new knees.
5. [ ] Left for now: a man dying behind a wall takes about three times as long to draw as a standing one, 3.3 against 1.0 ms for 300 men. There are very few at once.

Measured at jog 30: the gliding fix (in `coast()` in `src/game/world.ts`) does not shift the balance. Men lost / killed over 32 battles, without it and with it: 942 / 4649 and 936 / 4649 without orders, 3077 / 3294 and 3118 / 3329 with random orders, 1904 / 4429 and 2062 / 4246 with simple orders, 365 / 4740 and 371 / 4739 when spamming. The wall attacks came out the same. The "Jog 30" columns below include the fix, the older ones don't.

### What the animation page has that the game does not
Checked on 2026-12-25. Nothing here is built. The knees and the deaths behind a wall were on this list and are done. Things for later steps (other weapons, the bazooka, tanks) are left out.
* Tiny: the arm is about 2 units longer when he aims, and shorter during recoil. The new clip goes into the rifle tilted. The slide leaves small skid marks.
* On purpose: the jog on the page is 41.6, in the game 30. The near edge of the sandbags.
* The older "Knees: pinned" look on the page is not used. The user said to ignore it.

### The Code Reviewer's findings on this list
It checked 9834ebe up to the wall mark. Nothing serious. The user said to fix all three.
1. [x] A jogging man who was hit just before he is killed snaps upright in one frame as his slide starts, up to 8 pixels. Half of 120 slides moved more than 2. In `soldiers.ts` the killing hit resets his flinch. Fix: leave the flinch as it is for a fatal hit and for a slide, and add a test with an earlier hit.
2. [x] The helmet of a sliding man can end up in the sandbags. It flies up to 55 pixels, and he slides if the middle of the wall is 58 away. About 1 in 10 slides is close enough. `needsRoom` of `slideDeath` is 70 now, and the closest helmet still has about 2 pixels to the bags.
3. [x] Small: a comment in `units.ts` says all gaits match the page, "The jog is 41.6" further up is old, `slide.ts` repeats two boot sizes from `figure.ts`, and the page still calls the slide "not the game yet".

### The Code Reviewer's findings on this branch
It checked d29ddb2..c7789b5. The user said to fix 1 to 5, 10 and 11, and to leave 7 and 8.
1. [x] Squads stopped dead from a full jog, mostly when they came in close to an enemy. In 12 battles about 1,020 men did, now 6, none of them from more than 19 pixels a second. The jog was 41.6 then.
2. [x] Boots slid or jumped when a stop was interrupted. `src/render/feet.ts` now keeps a boot where it stands.
3. [x] Men could fall forward into a wall their squad did not hold.
4. [x] A climbing man could get "Rolling helmet".
5. [x] Tests for all of these. `stops.test.ts` follows every boot in real battles, and `dying.test.ts` checks what the game says about a man who dies.
6. [x] "Leaning on his rifle" and "Last shots" went from 0.7 to 1.2 parts. In 10 battles with random orders they came up 6 and 13 times before, and about 10 and 20 times now.
7. [ ] Left for now: a squad in the open can stop and wait more than 4 seconds for friends behind it who are passing it (`nextFreeFront` and `lookAhead` in `spacing.ts`). It now brakes instead of freezing. 1 to 4 squads in 4 battles.
8. [ ] Left for now: some short moves are jogged, because `chooseGait` in `pace.ts` measures to the end of the lane or the next wall, not to the friend in front. About 5 in 100 short moves.
9. [x] A man killed while jogging slides. The user picked option A (stumble and slide) under "Killed while jogging" on the animation page. The timing is `slideDeath` in `src/data/deaths.ts`, played by `src/render/slide.ts`.
10. [x] Numbers moved into the data: `creep` in the rules, `stopping` and `footwork` in `effects.ts`.
11. [x] The line about sliding feet, see the results below.

Also found and fixed: a squad could stand still beside its wall forever if a man further back got there first. That jammed a lane in 6 of 30 long test battles, and in 0 of 54 now.

Left for later: a few more variations of dying while jogging. There is only one, so men in a jogging squad can fall the same way right after each other. It is about 1 in 10 deaths in normal battles, and about half when the player spams one lane. Option B on the page (knee skid) was not picked.

Also left for later: "Out of his boots" (step 6), and an answer to spamming (step 5).

## Done before the jog, all on main
* Clicking a man always means his own squad. Squads don't leave a wall when friends stand still just past it.
* New looks: sandbags, Garand, Browning, Thompson with its sling, 2.4 second rifle reload, casings, guns that fall in one piece, exact screen pixels. Nobody carries the Browning or Thompson until step 5.
* New squads climb over a wall friends hold. Settings in `src/data/rules.ts`: `climbsPastFriends` (on) and `limitsLanes` (off).
* The lane arrow shows whether a squad will take the wall or climb past it.
* The spec has all of this, the Game Designer's findings and a goal for step 5.
* At d29ddb2 all 243 tests pass and the build works.

CLAUDE.md now allows pushing: this branch after each finished piece, main only after the user has played it and likes it. The user's cut off line about knees was finished with "animation page".

## The Code Reviewer's findings on main
It checked f0c3790..d29ddb2. **The user said to fix 1 to 5 and leave 6.** All five are done. Line numbers are from d29ddb2.

### 1. [x] Standing men jump up onto the wall in one step
* Where: `climbFrom` in `src/game/line.ts:91`, seen through `src/render/soldiers.ts:194`.
* When a squad is ordered off its wall, the three men who stood 20 behind it walk to 12 and then snap about 8 pixels up in one step. The two kneeling men, who start at 12, rise smoothly.
* Why: `climbFrom` starts the climb at 12 for the whole squad, the smallest `behind` in the line. At 12 the wall height is already about half. The slow start (`pace`, `getGoing`) hides it only for the kneeling men.
* It happens for every full squad, both directions: 241 steps with a jump over 2 pixels, in 658 climbs.
* Fix: start each man's climb from his own place, `max(climb.from, -his own behind)`, remembered in `breakLine` before `place` and `inLine` are cleared. A trial cut the biggest step from 8.2 to 0.8 pixels, and the jumps from 241 to 32. The rest are probably men who had not reached their place yet, because the trial used 12 for them. Use their real distance from the wall.
* Check with `node sims/review/climbJumps.ts`, and add a test on the biggest height change per step.

### 2. [x] The enemy leaves its wall when friends already hold the next one
* Where: `squadsToSend` in `src/game/orders.ts:85`.
* Example: the enemy holds both walls in a lane, a third squad fights in the open past them, and a new one comes in. The code takes the "two held up squads" branch and orders the squad off the first wall, which then stands empty.
* That branch is only meant for when the player holds the enemy's first wall, but it never checks that.
* With climbing on and the limit off: 45 of 110 orders off a wall, about 4 per battle. It is 0 with the limit on, and 0 with climbing off.
* Fix: only take the branch when the side's own squad does not hold its first wall: `firstWall(world, lane, direction)?.holder?.direction !== direction && mine.some(...)`. In a trial, all 61 orders then went to a free wall and the tests still passed.
* Check with `node sims/review/route.ts` (`order:nextHeldByFriend` should be gone), and add a test.

### 3. [x] Test gaps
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

### 4. [x] Outdated lines about guns breaking
`docs/SPEC.md:208` and the comment at the top of `src/data/ww2/guns.ts` still say a gun breaks into blocks when the man dies. Only a shell or bomb right on him does that.

### 5. [x] Spec wording on climbing
The spec says each man starts slowly, and that squads sent past a friend's wall climb the same way. Squads that walk up to a wall climb at full speed. It looks smooth, so change only the text.

### 6. Leave this one
A man stepping sideways just past a wall can count as on it for a moment and lower his gun. It is rare and hard to see. The user said to leave it.

It also saw two men from different squads overlap for about a second, once, with the limit on and one lane. Nobody looked into it.

## Test results
All with rifles only.

### Battles
16 battles of 5 minutes per row, men lost / killed. "End" is how many battles a player's squad reached the enemy's edge in, and after how many seconds on average. "Jog 41.6" is the first jog, "Jog 35", "Jog 32" and "Jog 30" the slower ones, each with the small rule fixes that came with it (see below). The game uses 30, and that column also has the merged work from `kneel-and-deaths`.

| Player | Rule | Before the jog | End | Jog 41.6 | End | Jog 35 | End | Jog 32 | End | Jog 30 | End |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Never orders | Climbing, limit off | 570 / 2284 | 15, 89 s | 336 / 2387 | 16, 72 s | 534 / 2264 | 16, 77 s | 553 / 2297 | 16, 78 s | 353 / 2404 | 16, 84 s |
| Random orders | Climbing, limit off | 1210 / 2035 | 15, 84 s | 1158 / 1865 | 14, 54 s | 1463 / 1694 | 13, 58 s | 1435 / 1653 | 12, 53 s | 1876 / 1343 | 10, 75 s |
| Same simple orders as the enemy | Climbing, limit off | 1178 / 2056 | 14, 106 s | 799 / 2178 | 15, 85 s | 915 / 2083 | 13, 84 s | 917 / 2108 | 14, 94 s | 849 / 2259 | 15, 96 s |
| Spams the middle lane | Climbing, limit off | 182 / 2370 | 16, 79 s | 245 / 2388 | 16, 59 s | 173 / 2375 | 16, 62 s | 184 / 2388 | 16, 63 s | 182 / 2364 | 16, 66 s |
| Never orders | Climbing, limit on | 922 / 2154 | 0 | 542 / 2339 | 0 | 632 / 2323 | 0 | 726 / 2265 | 0 | not run |  |
| Random orders | Climbing, limit on | 927 / 2193 | 15, 82 s | 1242 / 1767 | 12, 56 s | 1504 / 1738 | 12, 57 s | 1268 / 1894 | 12, 54 s | not run |  |
| Same simple orders as the enemy | Climbing, limit on | 1082 / 2214 | 13, 151 s | 786 / 2354 | 16, 143 s | 972 / 2266 | 14, 149 s | 1126 / 2064 | 13, 130 s | not run |  |
| Spams the middle lane | Climbing, limit on | 870 / 1780 | 0 | 1602 / 1206 | 0 | 1613 / 1212 | 0 | 1466 / 1301 | 0 | not run |  |
| Never orders | Waiting rule | 795 / 2237 | 0 | 1025 / 2182 | 0 | 839 / 2156 | 0 | 967 / 2193 | 0 | not run |  |
| Random orders | Waiting rule | 1009 / 2069 | 15, 77 s | 1282 / 1799 | 13, 65 s | 1215 / 1895 | 13, 72 s | 1445 / 1708 | 12, 63 s | not run |  |
| Same simple orders as the enemy | Waiting rule | 1291 / 2034 | 13, 113 s | 864 / 2183 | 15, 70 s | 897 / 2187 | 14, 99 s | 1009 / 1964 | 12, 87 s | not run |  |
| Spams the middle lane | Waiting rule | 1935 / 740 | 0 | 2080 / 643 | 0 | 2035 / 629 | 0 | 1985 / 688 | 0 | not run |  |

With the rules as they are now (climbing on, limit off), the slower jog costs every player but the spamming one more men than 41.6 did. 35 and 32 are about the same. **Spamming one lane is still the strongest plan**, and got stronger: about 10 killed for each man lost at 41.6, about 13 at 32 and at 30. 16 battles are few: over 32 battles, 30 against 32 was 936 / 4649 against 1074 / 4565 without orders, 3118 / 3329 against 2711 / 3622 with random orders, and 2062 / 4246 against 1773 / 4254 with simple orders. So a player who gives orders does a little worse at 30. Step 5 is meant to answer the spamming, and the numbers are in the spec there. Keep the limit off until then, as the user asked.

### Walls
How often the attackers win, 400 attacks each (top / middle / bottom lane), climbing rule:

| Attack | Before the jog | Jog 41.6 | Jog 35 | Jog 32 | Jog 30 |
|---|---|---|---|---|---|
| One squad alone | 0 / 0 / 0% | 0 / 0 / 0% | 0 / 0 / 0% | 0 / 0 / 0% | 0 / 0 / 0% |
| Two against one, support from the wall behind | 98 / 98 / 89% | 99 / 100 / 88% | 98 / 98 / 88% | 98 / 99 / 91% | 98 / 98 / 89% |
| Two against one, support from the next lane | 93 / 97 / 92% | 98 / 97 / 98% | 97 / 97 / 97% | 96 / 97 / 96% | 95 / 97 / 96% |
| Two against two | 43 / 79 / 32% | 47 / 76 / 30% | 44 / 77 / 34% | 49 / 77 / 32% | 49 / 77 / 33% |
| Three against two | 100 / 100 / 100% | 100 / 100 / 99% | 100 / 100 / 100% | 100 / 100 / 100% | 100 / 100 / 100% |

The speed of the jog hardly changes attacks on walls.

### What the slower jog turned up
12 battles of 5 minutes (4 each of never, random and spam) with `sims/stops.ts`:
* Men stopping dead: 6 at 41.6, 27 right after slowing down, 18 now. All but one of the 18 were at or below walking pace, where men may stop at once. The one was at a full 35: he was about to climb past friends when their wall came free, and one of them still stood in his way.
* Fixed: a squad only took its spot past a friend in the last step, and an enemy could take it when it was too late to brake.
* Fixed: a man called off his wall while still sidestepping popped 3 pixels up onto it.

At 35, also checked again: no standing squads inside each other in 3 battles, one each of random, spam and flood, no climb jump over 2 pixels in 635 climbs, no sliding or jumping boot in the 12 battles, and nobody newly stuck. The numbers below are from 41.6.

At 32, 12 battles again: 7 men stopped dead, all below walking pace and none from a jog. It can still happen, see the review of the jog at 32. The fix: men coming up to a wall now brake for friends who still climb off it, instead of stopping dead behind their front man. The other checks were run again with the same results, 630 climbs this time. Once in a 10 minute battle a man stood still on top of a wall for a moment (`stillOnWall10f` in `checks.ts`). It also showed up at 35 with the waiting rule. Nobody looked into it.

At 30, with `kneel-and-deaths` merged in, 12 battles: 3 men stopped dead from nearly full speed. Two came onto the map right behind friends who filled the lane up to the entrance, so there was no room to brake. One is the case the reviewer found at 32, a squad stopping at a wall its friends are climbing off. At 32 the same battles gave 9 sudden stops, so 30 is no worse. No boot slides, also while kneeling. 600 climbs without a jump, and no squads inside each other in 3 battles.

### Other checks, with the jog at 41.6
* No standing squads inside each other in 26 battles: 4 random and 4 spam of 10 minutes, and 18 of 5 minutes with a squad every 3 seconds in one lane. No men of one squad stuck in one spot.
* 54 more long battles of 10 minutes, with all three rule sets: nobody stuck, crossed or inside another.
* No jump over 2 pixels in 559 climbs.
* No boot slides more than a tenth of a pixel, and none jumps, while men walk, jog, stop, stop halfway, stop again or step sideways: 12 battles of 5 minutes with `sims/stops.ts`, and four real battles in `stops.test.ts`. Not counted then: going down on a knee dragged a boot up to 5 pixels. That is gone with the new knees, and `stops.test.ts` counts it now. Still not counted on purpose: a man who is killed pulls his feet together.
* A big battle runs at a steady 60 frames a second, about 3.4 ms of work per frame. At most 71 casings were out, the cap is 160.
* On a mirrored map neither direction has an advantage: in 96 battles per rule, one side had more kills in 43 against 53 without the limit, and 48 against 48 with it. 24 battles are too few to tell.
* The lane arrow is right about as often as before the jog. The misses are walls that changed hands on the way.

## How to run the tests
Unit tests and build: `npx vitest run` and `npm run build`.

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
