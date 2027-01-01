# Piecemeal: spec

An original browser lane strategy game, inspired by the style of play of Warfare 1944. It uses its own name, art and levels.

The game will grow to cover many maps and settings, eventually up to modern warfare. WW2 is the first setting and D-Day is its first map. Only that map is being built now. The game is called Piecemeal.

Items marked (proposed) are starting points that have not been playtested or confirmed. Ask before treating them as final.

## Core idea: suppress and close
Suppress them, then finish them up close or from a neighboring lane.
* Heavy fire makes men keep low and shoot less accurately. It never stops a squad or turns it round, and nobody ever freezes: men on their way duck and keep going until they reach cover or die. See Suppressed.
* Suppressed men behind cover are hard to hit from far away in front, but not up close or from the side.
* It eases as soon as the fire pauses.
* Both sides follow the same rules.
* The enemy hits back quickly when it loses ground.

## Core play
* Side view with three lanes. The player deploys on the left and pushes right. Enemies come from the right.
* A bar at the bottom shows the units. The player clicks a ready card, then a lane.
* Units advance on their own, stop to fight, and use cover. The player never controls single soldiers.
* Every unit jogs across open ground, assault troops too: when it comes in and when it is sent on. Nobody runs.
  * Each unit has its own jog speed number in its data. Assault troops jog at 36, everyone else at 30.
  * The jog is 30 pixels per second and the walk 24.5. The animation page jogs at about 41.6, which was too fast for men with heavy gear. The game keeps the rhythm of its legs and makes the step shorter.
  * They brake to a stop in 0.4 seconds, over about 6 pixels, or 7 for assault troops, and start early enough to stop on the right spot: at the wall, at the end of the lane, or at their weapon's range from an enemy (300 pixels, 120 for assault troops). Nobody shoots before he stands, except assault troops, see Assault squad.
  * Nobody stops dead from a full jog. A squad that comes in close to an enemy brakes so that it stands as soon as its last man is on the map. If something gets in the way too late, men still brake as fast as they can, even if that takes them a little past their place, and step back.
  * A faster squad behind friends who are still on the move falls into their pace. It only passes them once they have stopped. (proposed)
  * A jogging squad that will pass a friend takes its free spot while it can still brake, so nobody can take it at the last moment. (proposed)
  * A boot on the ground stays where it is, also when a man changes his mind halfway through a stop. If it ends up in the wrong place, he takes a quick step to put it right.
  * They walk for short moves, less than 30 pixels, such as closing up in the line. (proposed)
  * Climbing over a wall is still done at walking speed. The whole squad walks while any of its men is going over a wall, so the row stays together, and then they jog on. The front man holds back a little, at 85 percent, until the others have closed up. (proposed)
  * Ignore the scene called Running on the animation page, and the run in Speeds side by side.
* Enemies walk left by default. Later, map data can mark some as defenders who hold a position.
* One card deploys a squad. Stronger units come in smaller numbers (proposed, but the assault squad's is decided): rifleman 5, assault 5, sniper 1, mortar 1, tank 1. The machine gun and the bazooka are two man teams. Sizes live in unit data.
* Each side has morale. A side loses when its morale reaches zero. See Winning and losing.
* The camera is distant and there is no zoom. Soldiers are 36 pixels tall. (proposed)
* The game never pauses or slows down for an effect.

## Squads
* Squad members walk in already spread out, 14 pixels apart. Each is drawn at a slightly different height within his lane, up to about 10 pixels up or down, so they don't look lined up on rails. This is only drawing, and it must stay easy to tell which lane a man is in. (proposed)
* A squad stops together when its front man has an enemy within 300 pixels. Once stopped, every man can shoot up to 360, the front man too. (proposed) The 14 and the 360 go together: change one, change both.
* When men in a stopped squad have nobody in reach, but would if they were closer, the whole squad steps forward until they do, if there is room. They keep their guns up and hold their fire while stepping. (proposed)
* Every squad of both sides jogs in from just off the screen. The front man starts outside the picture too, weapon and all.
* A squad comes fully onto the map before it fights. Nobody can shoot it until it is fully on and, if there is an enemy in range, has its guns up. Same for both sides. (proposed)
* Men already there stop and raise their guns once a new squad's front man is on the map, but cannot fire until it can be shot. Each then waits a fresh random moment, up to 0.2 seconds, so they do not all fire at once. A squad still waiting off the map stops nobody. (proposed)
* A squad keeps 60 pixels from an enemy ahead in its lane, or 14 while it is still entering or already walking past a friend. Enemy squads can never walk through each other. (proposed)
* When it is clear, the squad moves on.
* In the open, a second squad walks past a squad that is fighting and stops on the first free spot ahead, at least 14 pixels clear of it. If there is no free spot before the enemy or the end of the lane, it waits behind. At walls, see Cover and orders. (proposed)
* A squad whose front man gets to the end of the lane has broken through. It leaves the battle at once and jogs on until it is off the picture: nobody can shoot it, it shoots nobody, and it holds up nobody who comes in. Approved by the user, for both sides. It costs the other side morale once there is win and lose. It is one on/off setting, `breaksThrough` in the rules data. When it is off, squads stop at the end and queue there.
* Each side stops 100 pixels short of the other's edge of the map, so nobody comes in inside an enemy. (proposed)

## Targets
* A unit can fire at enemies in its own lane and in a neighboring lane. Top and middle can hit each other, and bottom and middle can hit each other. Top and bottom cannot. This applies to both sides.
* At most two men of a squad shoot at the same enemy. Each man shoots the closest enemy he can reach, in any lane, with fewer than two squadmates on him. On an exact tie he picks his own lane. If all are taken, he picks the one with the fewest. (proposed)
* He keeps his target until it dies or leaves reach, then picks again with his gun still up. (proposed)
* When he fires into a neighboring lane, his gun tilts a few degrees toward it. (proposed)
* Shots into a neighboring lane hit 70 percent as often, so a rifle's 55 percent becomes about 39. (proposed)
* Soldiers stop for an enemy ahead of them in a neighboring lane. They do not turn around for one who has passed them. (proposed)

## Cover and orders
Built in steps 4a, 4c and 4e. All of it is (proposed).
* A wall runs across the lane, from the top of it to the bottom, and leans a little: the top end is further right. See Behind a wall on the animation page.
* A squad stops when it reaches a free wall and waits for an order.
* The squad walks up in a row, then spreads out into a line behind the wall. The first man takes the middle, the next two go beside him and kneel close to the wall, and the last two take the ends and stand just behind.
* When men die, the rest close up toward the middle. They hold their fire while they move.
* A new squad keeps walking to its first wall if that wall is free, even with an enemy in range, so it is not stopped just short of it in the open.
* A squad on a wall fights whenever any man has an enemy within 360. It never steps forward off the wall to reach someone.
* A squad waiting behind a wall stays down and does not fire from the hip. It can still take aimed shots at an enemy within 150 of one of its men. This is for both sides. It is one on/off setting, `waitingHoldsFire` in the rules data. When it is off, waiting squads fight like the one on the wall.
* Waiting men crouch low with their guns pointing at the ground, and now and then one looks up over his friends. It must look different from kneeling to fire (gun level) and from being suppressed (lower than usual, but still fighting).
* One infantry squad can hold a wall. A machine gun team can share it with up to three infantry from one squad. The team keeps the middle and its existing cover. The infantry take the side positions and are the ones who advance when ordered. A depleted infantry squad can make room for an arriving team. If either group is wiped out, the other keeps the wall. There is one wall size, about 32 thick at the bottom, 54 long and 16 tall, and two walls per lane. Each is a pile of straight blocks, three bags high and piled differently from its own fixed number, so a wall looks the same every time.
* When the squad on the wall is sent on, its men climb over one after another, middle man first: one hand on top of the bags, gun held up in the other, legs tucked over. Each man starts slowly from his place, so he climbs up onto the bags first and then across. Then they go back to a row. A squad that comes up to a friend's wall from behind climbs over in the same pose, but doesn't stop first: it goes over at its climbing speed.
* A man climbing over is not in cover and can't shoot. Nobody stops on top of a wall: a man only starts to climb if there is room on the far side. If the squad is stopped right after the wall, men who come down too close to each other stand side by side.
* A squad takes no order to go over a wall when an enemy or a friend leaves no room to land on the far side. Its arrow goes away. This is for both sides.
* Men, bodies, wall pieces and debris are drawn in order from the top of the screen to the bottom.
* Advance is the only order. It means go without stopping, past any wall a friend holds, until they reach the next free wall or get within 60 pixels of an enemy, where they fight.
* When a friend already has the first wall, a new squad climbs over by itself. It goes on to the next free wall, or until it meets the enemy. The player can't stop it. To give a new squad the wall, the player sends the front squad forward first. This is for both sides.
  * **It does this only on its way to a free wall.** If the enemy holds or fights for the next wall, or there is no other wall, it waits behind its friends for an order. See Waiting for an order.
  * If there is no room to land, it stops behind the wall and fights from there until there is.
  * It is one on/off setting, `climbsPastFriends` in the rules data, and it is on. When it is off, the waiting rule below counts instead.
* Waiting for an order, approved by the user on 2026-12-27, for both sides. It is one on/off setting, `attackNeedsOrder` in the rules data.
  * A squad without an order waits behind the last wall its friends hold before the enemy's. If no friends hold a wall before the enemy's, it attacks by itself, and once the enemy has lost the wall it goes on by itself.
  * Waiting squads queue 14 pixels behind each other, crouched, in the order they came, never inside each other and never across a wall. When one goes, the others move up. One that comes in too fast walks back to its place.
  * The player can send any of them, not only the front one. It walks past the others. Several can be sent one right after another, in any order: a squad keeps its arrow and takes orders while it moves up in the queue.
  * They fill empty places on the wall in front of them right away, the front squad first, also past a gun team that waits before them. See Filling gaps.
  * If the wall itself is freed, whoever already waits there takes it, before anyone who only passes through under an order.
  * When friends are sent off a wall, their positions stay reserved until the last living soldier clears the wall. This also applies to the side positions next to a machine gun.
* Squads never stand inside each other, however many are in a lane. A squad that passes friends first needs a free spot on the far side, past the wall if they hold one. If there is no room in the lane at all, a squad waits off the map.
* Lane limit (Option A, approved 2026-12-28). A side can send a new squad if its destination wall has fewer than two squads holding it, waiting behind it, or coming to it. A shared wall counts as one position. An ordered squad stops counting when sent forward and counts again once it takes a wall. The check happens on deployment. If a destination changes on the way, squads still follow the usual movement and wait for orders. The limit is `squadsPerWall` in the rules data.
* The old waiting rule, only when `climbsPastFriends` is off. When a friend already has the wall, a new squad waits behind it. The player can order it past while the front squad stays. If the wall frees up, the waiting squad takes it by itself: it fires about 2 seconds after the squad in front has died, or about 3.5 seconds after that squad is sent on, because its men have to climb out first. A squad that was ordered forward never waits behind another friend's wall.
* Filling gaps: when a squad on a wall has lost men, a friendly squad that comes past fills the empty places. This is for both sides, and it can be turned off with `fillsGaps` in the rules data. The user said yes to it.
  * It starts when the front man of the passing squad is 64 from the wall. If a place opens later, whoever is still far enough behind the wall to stop there takes it, even if the men in front of him are already climbing over. New squads do it, squads the player sent forward, and squads that are held up there.
  * As many stay as it takes to fill the wall, up to 5. Whoever doesn't fit climbs over and goes on, with the order if they had one, even if that is a single man. If all of them fit, all stay.
  * The front men stay, unless one is already too close to stop at his place without turning back. They take the free places closest to the middle. The men on the wall stay where they are and keep firing.
  * They jog straight to their places, which takes about 2 seconds and at most about 3.5. Until then they are in the open: no cover, they don't aim, and they duck under heavy fire. Assault men may fire from the hip, but start no throw. Whoever was firing lowers his gun on the way.
  * The wall takes no order until they are in place, and shows no arrow.
  * A squad never gets more men than it came in with. That number stays with it.
  * Any class can fill in, so a squad can be mixed. Gun teams neither give men nor get any, and it doesn't happen while either squad is face to face with an enemy.
* Mixed squads: every man keeps his own weapon, range, wounds and look.
  * On a wall, assault men fire their weak bursts at enemies too far away for them while the riflemen fire as usual.
  * Sent on, the squad jogs as fast as its slowest man, and only assault men fire on the way. If it is held up, it stops once any man can reach somebody.
  * It throws grenades as long as an assault man lives, and only he throws. If nobody on the wall had grenades, the wait of his old squad comes with him.
  * Later: a rifleman or an assault man takes over as loader for a gun that lost its loader.
* A waiting squad gets no protection from the wall in front of it.
* With the waiting rule, only one squad can wait in a lane, behind its side's first wall. The lane is full when two of its side's squads are at or short of that wall, standing or still on their way. This limit is also what stops a huge reserve.
* When the player points a selected card at a full lane, a small “Lane full” label replaces the route marks. Clicking keeps the card picked and ready to use in another lane.
* Giving the order: the player clicks the squad itself. Its click area is its whole patch of lane, at least 44 wide and the full lane height. On a wall it includes the wall. Clicking on a man always means his squad, even where his head reaches into the lane above. If two overlap, the nearest one that can go wins.
* An arrow above the squad is only a sign. It is small and dim above a squad on a wall. Above a squad that waits for an order it is solid, and nudges forward every 1.6 seconds, so it shows at a glance. Under the mouse it is bright and a quarter bigger. Squads fighting in the open show it only under the mouse. Moving squads show nothing and ignore clicks, except those that move up in the queue. Heavy fire changes nothing about this: a squad under it can be sent off its wall like any other.
* While a card is picked, a click on a lane always deploys. Otherwise a click on a squad is an order.
* The enemy uses the same order and the same rules. It advances when the next wall is empty and no friend is on the way there. How it attacks a wall the player holds is under The enemy's attacks. With the old waiting rule, when a second squad is waiting, it sends that one past while the squad on the wall keeps firing. If a lane is full, a new enemy squad picks another lane, or waits off the map if all are full, never more than one.
* A free wall goes to whoever reaches it first. On an exact tie, neither enters until one side is dead.
* Cover does nothing once the nearest men of two enemy squads are within 60 pixels of each other. For a squad on a wall this is measured from the front of its line, even if the men there are dead. This counts for both whole squads, not man by man.
* Cover protects a lot from the front and a little from a neighboring lane.
* Chance to hit with a rifle (proposed):

| Target | From the front | From a neighboring lane |
|---|---|---|
| In the open | 55 percent | 39 percent |
| Behind cover | about 22 percent | about 29 percent |
| Behind cover, fully suppressed | about 17 percent | about 29 percent |

Suppressed men are only this hard to hit from more than 150 pixels away. See Suppressed.

These are for standing men. Kneeling men hit about 9 percent more often, so 55 becomes about 60, 39 about 42, 22 about 24 and 29 about 31.

* Two enemy squads count as within 60 pixels once their nearest men are 62 apart, because squads stop just before 60. From then on cover stays off between those two squads until one is dead. Shots from any other squad still meet cover.
* "Within 60 pixels of an enemy" means an enemy in the same lane.
* A squad has reached a wall when its front man is 64 pixels from it. That is far enough that an enemy squad coming second from the other side can still brake before it is face to face. From there each man jogs straight to his own place. Every man of the squad is covered once he is in his place in the line, the ones at the ends and in the second row too.
* A waiting squad stops 14 pixels behind the line of the squad on the wall.
* A new squad on its way to its first wall can be shot once it is fully on the map, even though its guns are down.
* An order lasts until the squad has a wall. If it meets an enemy it fights, and when that enemy is dead it carries on.
* An ordered squad stuck behind friends shoots from there while it waits. If the friend is only standing there, it waits half a second first. It follows a friend who moves up with guns up for 30 pixels at most, then lowers them and walks.
* A squad stopped by an enemy a little short of its waiting spot counts as waiting there.
* Squads face to face with an enemy, or fighting over a wall both touched at once, take no orders.
* The enemy waits 2 seconds before each order. When the player holds the enemy's first wall and two enemy squads are held up in front of it, the front one is sent and the other stays and fires. Nobody else in that lane is sent until the first one has the wall or is dead. After that it takes two held up squads again. If the front one can't take an order, nobody is sent.
* To test: squads at walls may get free fire at attackers walking up. Walls should be strong but not unbeatable.
* Flanking from a wall is the better way to break suppressed men in cover.
* Either side can use a wall, but not while the other side is in it.

### The enemy's side
From the Game Designer, tested with an early version of the climbing rule. All of it is (proposed).
* Never giving an order no longer beats the enemy, but it mostly ends in a standoff. **Playing without orders must not be a safe way to hold out forever.** The user wants that kept in mind for win and lose.
* Holding walls alone kills enough men to win on morale. Kills should be worth less at the win and lose step, so a player has to take ground.

## The enemy's attacks
Built, approved by the user on 2026-12-27. The numbers are in the map's data and are (proposed).
* The enemy gets as many squads as a player who uses all three cards as soon as they are ready, one about every 5.5 seconds.
* It draws them from a shuffled pile of 11: 6 rifle squads, 3 assault squads and 2 gun teams. Once the pile is empty it is shuffled again. A gun team goes to a lane where the enemy has none, or back on the pile.
* Its assault squads have the same numbers and grenades as the player's, and the Thompson until the MP40 is ready.
* Every second squad goes to one lane, the next one to be attacked. The others spread over all lanes.
* Where the player holds a wall, the enemy gathers a wall group and a waiting squad for an attack. The waiting infantry goes first and the infantry on the wall follows as soon as the way is clear. Gun teams stay or take the spot the attack frees. Further deployments go to lanes with room. If all lanes are full, the next deployment is held until a lane opens.
* The gathering is the warning. No arrow, text or glow.

## Gathered attacks, the older design
Replaced by The enemy's attacks above. It was step 4d, was never built, and is kept for its ideas. All of it is (proposed) and comes from the Game Designer, whose tests used the old walls.
* The design below does nothing against squads that climb over by themselves. While the enemy saves up, its lanes are empty and the player walks in. Never giving an order still won almost every battle.
* The new design should keep the enemy's walls manned while it gathers, and let the big attack ignore the lane limit. Not tested yet.

The design so far:
* The enemy saves up squads at its edge of the map, in plain sight, then they step off together. It is a timer, a list and a random lane. It reads nothing about the player, and the enemy gets no more squads than the player.
* The enemy still gets one squad about every 10 seconds. New squads walk to a gathering spot, front man at 780, and stand there with guns down. A second squad in a lane queues 14 behind. The limit of two squads per lane stays.
* The attack sizes are a list in the map data: 1, 1, 1, 4, 1, 1, 1, 5, 1, 1, 1, 6, then every fourth attack is 6.
* A big attack picks one random lane. Two squads go there and the next two to the lanes beside it, or both to the middle if that lane is top or bottom. The rest fill what is left. If a lane is full they use any open one.
* Once the last squad is in place they wait 3 seconds, then all step off. From there the usual order rules apply.
* If the player comes within range while they gather, they fight from where they stand.
* The gathering is the warning. It builds up over 30 to 40 seconds, and the lane with two squads is the target. No arrow, text or glow.
* To check: a new player who sees the game paused 5 seconds before a big attack should name the right lane at least 8 times in 10.
* How often the player should win (proposed, judged with morale at the win and lose step): at most 1 in 4 without orders, 1 in 3 to 1 in 2 with random orders, at least 3 in 4 with sensible ones.

## Kneeling
Built in step 4b. All of it is (proposed).
* When a squad stops to shoot, the front men kneel and the men behind stand and fire over them. In the open the front two men kneel, and when one of them dies, the next man takes a knee. Behind a wall it is the two men beside the middle one.
* A kneeling man stands up before he steps forward or walks on.
* Kneeling raises the chance to hit from 55 to about 60 percent.
* It takes about half a second to kneel or stand up.
* On one knee both legs are bent, as in the Knees scenes on the animation page: the front knee is up and drawn over his body, the back knee is on the ground. On the way down and up he lifts one foot after the other, so no boot slides.
* Assault troops never kneel.

## Firing and reloading
* Machine gunner: bursts of 10 to 18 rounds with random pauses of 0.7 to 1.5 seconds. He reloads after 50 rounds. See The machine gun team. (proposed)
* The machine gunner stops firing down his own lane when friends are within 80 pixels of the target. He can keep firing from the next lane. (proposed)
* Riflemen reload after 8 shots, for about 2.4 seconds, each on his own timing. The bolt stays open while the rifle is empty, and at the end he winds up and slaps it shut. (proposed)
  * The barrel tips up, the empty clip hops out and a new one goes in the top. See Reloads on the animation page.
  * So a squad does not reload all at once, each man starts with 3 to 8 shots in his first clip, at random. (proposed)
  * If his squad moves, he finishes the reload while walking.
  * He never reloads early. A half used clip stays as it is.
* The assault reload takes 2.3 seconds: the magazine drops to the ground, where it soon fades, and a new one goes in from below. See Reloads on the animation page.
* Long reloads must be easy to see on both sides.

## The machine gun team
Part of step 5. Built, rules and looks. The user picked the reload times, the time to set up on sandbags and to get up, and that guns climb past friends. The other numbers are (proposed), from the Game Designer.
* The machine gunner is a team of two, a gunner and a loader. Only the gunner fires.
* The gun holds men down more than it kills. One gun alone should lose to a rifle squad.
* It never fires standing. In the open the gunner drops prone, and behind a wall he rests it on the sandbags. Both are equally accurate.
* The loader stays behind the gunner, also when the gunner is prone and on sandbags, with the ammo can in front of him, and holds the belt while the gun fires. He does not lie down. He carries two spare cans on his back. In the open he kneels 14 pixels back, and at a wall 23. He goes to a wall in the gunner's track, right behind him.
* Before it can fire, the team has to set up:

| | With a loader | Alone |
|---|---|---|
| On sandbags | 4 seconds | 4.5 seconds |
| In the open | 4.7 seconds: 0.7 to drop, 4 to load | 6.5 seconds |
| Reload | 8.5 seconds | 11.5 seconds |

* Every time they set up they start with a fresh belt. On a wall they set up as soon as they are in place, even with no enemy near.
* Once they move, they have to set up again. The gunner first gets up, which takes 1.3 seconds, from the sandbags too. The gun is carried on the shoulder while they move. The loader carries the ammo can, or the gunner if he is alone. Setting up starts in the gunner's last step: the stock goes down to his belt, he has both hands on the gun early, then it tips forward and lands softly as he gets down. Alone, he sets his can down first. If he is killed on the way, the gun falls from where it is.
* When the belt runs out, the loader tosses the empty can, takes a new one from his back, and hands over the belt. Alone, the gunner does it all himself. A gunner alone on sandbags keeps his ammo can on the ground beside him. The empty can never lands in quite the same spot.
* While it fires, the feet of the gun hop a little and the belt runs in, one round for each shot.
* The gun shakes, the gunner does not. His weight is on it, so a shot moves his body only 1 unit back and 0.4 up, and his head a hair more. Nobody slides back during a burst.
* The looks match these buttons on the animation page: Gun on the move (B), Loader belt (B), Going prone, Sandbags first load, Prone and sandbags, and Getting up. Bringing the gun round to the front is swing S2, "Setting up normally: now or S2" and "Gun team ducked: smoother swing", at the sandbags and in the open. The belt just goes away before he gets up, until the user draws them.
* It stops at 300 and shoots to 360, like rifles. It fires 10 to 18 rounds at a time, with 0.7 to 1.5 seconds in between. Each round hits 45 percent of the time for 13 to 17 damage, so 6 to 8 hits to kill. That is for men in their places behind a wall, before their cover counts. Rounds are 0.133 seconds apart. 1 percent of hits are headshots.
* It is worse for men in the open: between 130 and 200 pixels away 75 percent of its rounds hit, for 18 to 24 damage, so about 5 hits to kill. This rises evenly from the usual numbers at 80, and falls evenly back to them at 300. In the open is everybody who is not in his own place behind his squad's wall: also men who climb, who are still walking to their place, or who wait behind a friend's wall.
* The gunner picks the closest enemy again before each burst. The team never steps forward to reach someone.
* How often the team is hit, compared with men in the open. It counts for both men, and not from a squad they are face to face with:

| | From the front | From a neighboring lane |
|---|---|---|
| Gunner prone in the open | 0.6 times, so a rifle hits 33 percent | 0.85 times, 33 percent |
| On sandbags | 0.24 times, 13 percent | 0.56 times, 22 percent |

* If the gunner dies, the loader takes over the gun after 1.5 seconds and works alone. On sandbags the loader steps up to the gunner's place, and fires only once he is down on his knee. The gun stays standing until the loader has got to it. If the loader dies, the gunner goes on alone. With nobody left, the gun stays where it stood and fades with the bodies, or falls if he was carrying it. Setting up or reloading carries on from where it was, at the slower speed. Only if the gunner dies on a wall before the loader is in his place, the loader starts setting up again.
* If the team is sent off its wall but there is no room on the far side yet, it stands behind the wall and cannot fire until there is.
* Guns climb past friends like every other squad, and stay on their wall until ordered. The enemy never sends its guns on by itself.
* A team does not move into its places behind a wall while friends who were sent off it are still held up behind it.
* Later: whichever man dies, a nearby rifleman jogs over and takes the empty spot, the same way as in the bazooka team. See When a bazooka team member dies.

## Suppressed
Part of step 5. It replaces being pinned. The user decided how it works. The user has played it and is happy with it.
* Nobody freezes. Men under heavy machine gun fire keep loading, reloading, taking over the gun and firing, all at normal speed, but less accurately. This goes for every class, in the open and behind cover.
* It is a smooth amount from 0 to 1, for a squad as a whole. Only machine guns suppress, never rifles.
* It builds up round by round, 12 rounds from 0 to 1. Every round counts, also those that miss. A round from a neighboring lane counts 0.7 times.
* The gun suppresses every squad in the target's lane with a man within 60 pixels of the target, but not one with a man within 100 pixels of the gun.
* It starts to ease 0.2 seconds after the last round, so in every pause between bursts, and takes 4 seconds from 1 to 0. Accuracy comes back with it, so a man shoots better in the enemy's pauses.
* At 1 men hit 30 percent as often, and in between in proportion.
* Heavy fire never stops a squad on its way and never turns it round. That goes for both sides and every class. It still stops for its own reasons: an enemy in range, face to face, friends in the way, or its wall.
* Men on their way duck at 0.7 and get up again once it has eased to 0.6. They jog just as fast. Behind a wall each man stays ducked until he is in his own place.
* A squad under heavy fire takes orders like any other, also to leave its wall. Fire never cancels an order, and a squad that was sent off doesn't get its wall back.
* From the front and more than 150 pixels away, men behind cover are hit three quarters as often at 1, and in between in proportion. In the open it gives no protection. From closer or from a neighboring lane they are hit as often as usual.
* The goal: one loaded gun on sandbags usually stops one rifle squad rushing it in the open, in every lane, but loses to two squads, to flanking, or to a rush by a fresh squad during its reload. Two guns firing at each other both keep fighting. Rifles on their own sandbags usually beat a lone gun, but lose 1 or 2 men, and the gun lasts at least 30 seconds.

## Assault squad
The user has picked all these numbers, unless it says (proposed).
* 5 men with the Thompson, in blue. They jog at 36, so they are the squad that charges a gun during its reload. They stop at 120, and heavy fire suppresses them like anyone else. While they are ducked on their way they don't fire, but they still throw grenades. Behind their wall they keep firing. The card takes 20 seconds.
* About 3 shots a second, in bursts of 3 that are 0.11 seconds apart inside, as on the animation page. 50 percent to hit, 15 to 21 damage, 20 rounds.
* 2 percent of their hits are headshots, against 5 with a rifle. Each man starts with 11 to 20 rounds, and waits up to 0.6 seconds before his first burst, so they don't fire all together. (proposed)
* They never kneel. Behind a wall they all stand in one line, as far back as the riflemen who stand there, and bend their knees under heavy fire.
* Marching fire: on the move they fire short bursts of 3 at the nearest enemy ahead in their own lane within 360, every 0.9 to 1.3 seconds, without slowing down. That includes waiting for their turn to climb off a wall, but not climbing, coming onto the map or throwing. These rounds hit 30 percent as often. They spoil the enemy's aim (24 rounds suppress a squad as far as they can), but only up to 0.6, so they alone never make anybody duck, and they don't keep men ducked that a machine gun made duck. After a halt the gun goes down before they set off, as for everybody. The look is "Firing on the jog", B, on the animation page: the gun held level at his hip, stock under his arm, leaning in. It comes up in half a second, and goes to the usual firing pose as he stops. Flash, trail and casings start at the gun where he holds it.
* Stationary assault troops can also use their weak bursts in either neighboring lane, with enemies in their own lane taking priority for weak bursts. Sideways bursts deal damage and add no suppression or extra time before existing suppression eases.
* Grenades: any man can throw, but only one per squad every 10 seconds. It is the first man who isn't shaken or reloading and has no grenade at his feet. If he dies first, the next one can start at once. Nobody starts while the squad comes onto the map or climbs a wall. Ducked men may throw. It leaves his hand after 0.62 seconds, flies 0.55 seconds and 0.004 more for every pixel, and lies there for 0.8 seconds.
  * Whom at: enemies ahead in his own lane, at least 45 away from the front man. Behind a wall up to 160 away. In the open up to 130, but a squad under an order saves it until they are within 70.
  * He aims at the man with the most others within 18 of him, and needs at least 2 men, except for a gunner. He leads men on the move. In the open he leaves them to his friends if at least twice as many of those can already shoot there. Nobody throws where a friend's grenade is about to land.
  * He looks again as he lets go, up to 40 further. If nobody is left who is worth it, he takes his arm back and keeps it. He can't fire until his arm is back, a quarter of a second at most.
  * It lands up to 18 pixels off along the lane and 24 across. In the open that grows with the distance, from 18 at 70 to 70 at 130, so a far throw often misses. About one in seven falls short by 18 to 28 pixels, and at a wall that protects everyone behind it.
  * 110 damage within 16 pixels, less and less down to 0 at 45. Every enemy within 60 is shaken: for 2.2 seconds he can't shoot, and a reload or the setting up of a gun stands still. It hurts no friends. The wall and its cover stay as they are.
  * The enemy it lands next to sees it, if it is going to kill him: he stops firing, drops his weapon and throws himself back, and doesn't leave the spot.
  * The look is "Grenade: the throw" on the animation page, the grenade of design C, and "Stronger blast", version C: a short bright flash, a thin column of dirt, a low ring along the ground and a 2 pixel shake for 0.15 seconds, which never adds up. It is as much bigger than on the page as it reaches further (45 instead of 38), so the ring shows how far it hurts. Within 30 pixels of the middle of a wall the bags closest to it are ripped, sand runs out and some puffs out on the other side. The ring stops at the bags. In the open there is only dirt. No shrapnel, and no bag flies. The marks and rips fade after 45 seconds, and are only a look.
  * The closest dead man flies out of his boots. The next one, if he stood at the wall, hangs over the bags. The others are thrown away from the blast, each a different way, and never through the wall. A shaken man who stands is knocked back, holds his head and lets his barrel sink; one who kneels or moves, and a gun team, keeps low.
* The goal, with what 450 to 2,100 test fights gave: alone against rifles in the open 50 to 60 percent (56 without an order, 50 with one), against rifles on their wall 40 to 55 (52 when sent off their own wall, 46 when they come straight from the edge of the map), straight into a loaded gun usually not (43 either way), with two squads usually (80 to 85). One man killed at a gun is fine.

## Deploying
* Lanes are invisible during play, so the ground looks like one open battlefield. When the player has picked a ready card, marks lie on the ground of the lane under the mouse, and only there: dotted lines on both borders of the lane, and one row of very light chevrons in the middle, with a soft light that runs along them from left to right. No filled band. They match "Light lanes: 1" on the animation page and come and go in 0.2 seconds. The whole lane area is clickable.
* The marks run along the whole lane, wherever the view is scrolled to, so the direction always shows.
* Past the wall where the squad will stop, everything is at 0.6 of its strength. That only counts when the squad can count on stopping there:
  * At a free first wall, unless an enemy in the open in that lane is within his range of it. An enemy on the wall ahead does not stop a new squad on its way to its first wall.
  * At a free wall past friends, only if no enemy at all is within his range of it, in that lane or the next. In test battles squads almost never got there otherwise.
* If not, the marks get fainter slowly, over about 100 pixels after the last wall friends hold. With no friends to climb over, they are at their faintest by the first wall. (the last one is our own choice, the page does not show it)
* Friends already on their way count as getting to a wall first. The squad decides again when it arrives, so this can change.
* Nothing is marked on the walls themselves. The marks lie under men, bags and dirt. After a click everything is gone within 0.8 seconds.
* The deployment marks show whether a lane is full for the selected card. See Lane limit in Cover and orders.
* There are no points and no transports. Each unit card has its own cooldown, 20 for the assault squad, picked by the user, 10 seconds for the rifle squad and 30 for the machine gun. (the last two proposed)
* Enemy squads arrive about every 5.5 seconds, the first at 6 seconds. See The enemy's attacks.
* The enemy starts the map with one machine gun on its middle wall.

## Winning and losing
Not built yet. Decided earlier: zones plus losses. All numbers are (proposed).
* **Changed on 2026-12-27:** squads that break through leave the map and cost the other side morale. That takes the place of holding zones, so the lines about zones below are out of date. The numbers get worked out at the win and lose step.
* Playing without orders must not be a safe way to hold out forever. Today it mostly ends in a standoff.
* Each side starts with 100 morale. It never recovers.
* There is a zone near each end of every lane. Holding a zone at the enemy's end, with no enemies inside, drains enemy morale. The enemy can do the same at the player's end.
* Holding more lanes drains faster: one zone 0.5 per second, two 1.25, three 2.5.
* If both sides are in a zone, that zone drains nothing.
* Losing soldiers also costs morale, priced per squad and split between its men. A rifle squad costs 2, so 0.4 per man. A machine gunner, sniper or mortar costs 2, and a tank 6.
* After 8 minutes all morale loss doubles, so a match cannot stall.
* A match lasts at least 10 minutes. The morale numbers above were set for shorter matches and get retuned at the win and lose step.

## Settings and maps
* A setting (such as WW2 or modern) decides which units, weapons and supports exist and how they look.
* A map belongs to a setting and decides the background, cover, enemy waves and goal.
* The lane rules, damage rules and block breaking effects are shared by every setting.
* Effects belong to a kind of damage, not to a named weapon. A later modern rifle can reuse the small arms effect, and a later jet can reuse the strafing effect.

## Screen and test map
* The game is drawn at a fixed size of 960 by 540 and scaled to fit the window.
* The first map is one fixed screen. Map width lives in the map data and everything is drawn through a camera offset, so a wider scrolling map can come later.
* Test map (proposed numbers): 960 wide, three flat lanes with ground lines at 290, 360 and 430. The player enters at -24 and stops at 860. The enemy enters at 984 and stops at 100. Both start off the map, so a squad shows after 0.8 seconds and is at its first wall about 2 seconds later than when they entered at 40 and 920. The sky is above 250 and the unit bar goes below 470.
* Soldiers are the same size in every lane. Lower lanes are drawn in front.
* Cover is shared. Either side can use any piece.
* Test map cover, added in step 4a and turned in step 4c (proposed): two low sandbag walls across each lane. Top at 320 and 640, middle at 380 and 580, bottom at 320 and 640. The bottom ones were at 315 and 645, too far apart for two guns on them to reach each other.

## Look and feel
* Everything is drawn in code from simple colored shapes. No image files.
* Soldiers are built from parts: helmet, head, torso, vest, arm, legs, boots, weapon.
* Damage is shown by blocks breaking off. No blood.
* Arcade and satisfying, not grim. No numbers or words pop up when soldiers are hit.
* Tanks and strongpoints are the exception: short plain text fades out above them when a part is knocked out, such as Tracks disabled, Main gun disabled, Hull machine gun grazed, Tank destroyed. Bazooka crew messages are also allowed, such as Loader down.
* Each unit type needs its own silhouette and weapon.
* The first enemy has the rifleman's body and rifle in the gray the animation page uses for the pillbox crew.
* Soldiers use the plain block style in docs/animation-reference.html: one rectangle per leg, and two arms that bend at the elbow, with a small block for the front hand. While a man walks, jogs, climbs or kneels, each leg is a thigh and a shin that bend at the knee, and a standing leg is one block. They stand upright, except when kneeling or under heavy fire.
* Every soldier holds his weapon with two hands. A rifleman has his near hand on the narrow of the stock and his far hand well forward under the wood, option 1 under Two hands: rifleman on the animation page. The near arm is darker than his torso and leaves the weapon only to do something, such as covering his helmet, holding his chest, flailing, climbing or loading. The far arm is darker still, behind his body, and holds on until he drops the weapon or climbs over a wall.
* Guns are built from chunky blocks too, in the shapes on the animation page. They only break into those blocks when a shell or bomb lands right on the man. In every other death they fall in one piece.
* If a detail can't be seen at game size, leave it out. Put the detail into how things break.
* The weapon is lowered slightly while moving. When they stop to aim it comes up level at the shoulder, with the far arm supporting it from below.
* Each shot rocks the whole upper body back from the hips. The barrel jumps, the helmet hops, and the feet stay planted. Rifles kick hardest per shot. Automatic weapons shake in smaller, faster kicks.
* The walk is plain and grounded, not cartoony.
* Under heavy machine gun fire men move as always and just as fast, only lower and with their heads down. The gunner does it slightly (A on the animation page), in the open and on sandbags, and his gun stays where it is. Everyone else does it more clearly (B), also the loader until he takes over the gun. It rises and eases with the suppression in the rules. A man flinches a little when a round lands close, at most once every half second.
* Riflemen and assault troops who duck on their way lean far forward with their heads down and their guns low, as in "Ducked jog", B, on the animation page. It takes about a quarter of a second, each man a moment after the other. They get up to throw a grenade: there is no ducked throw yet. A gun team on its way ducks too, as in "Gun team ducked", A: the gun stays on the gunner's shoulder at the same angle, and the loader ducks a moment later, with the can low. He drops back a little, so the barrel stays clear of his face.
* Every bullet trail is one real shot. It ends on the man if it hit. A miss kicks up dirt or sandbag dust near him, and the first misses of a machine gun burst walk in toward him. Where a miss lands is only for looks. Trails are drawn on top of everything.
  * Machine gun: every third round is a tracer, in the air and on the belt. Only the orange tracers draw a trail. The rounds in between draw none, but keep their muzzle flash and the dirt or sandbag dust where they land.
  * Rifle: a short, faint, pale trail, 30 pixels long and 0.35 solid. The Thompson gets the same.
  * This replaces the trails under Bullets on the animation page, where every round draws one and they are longer and stronger. The page stays as it is. The dirt and dust still match it.
* At a jog a man leans forward and carries his gun up across his chest, with his hand on it. A heavy gun hangs low instead. When he brakes, his feet come down where he will stand and never slide. See Jogging and Jog to a stop on the animation page.

## Damage
* Small arms take several hits to kill.
* Bullet hits look like "Hits" on the animation page, the look called final, with the calmer ground. They are only a look and never change the rules, and a man's real position stays.
  * A round goes in with a small burst, pushes the row of blocks it hits back through him, and pieces, crumbs and dust fly out of his back. The blocks around it flash, not the whole man.
  * He answers by where it lands: shoulder, chest, belly, front leg or helmet. A rifle round also makes him take a half step back and return. Rounds from machine guns and submachine guns each move him about a third as much and add up.
  * Lost blocks stay gone, so they act as the health bar. A hit leg stays thinner, a hit helmet stays turned, and a second round takes it off. Health itself is a number in the rules.
  * The killing round is stronger and comes on top of every rifle death.
  * Men on their knees or behind a wall are not hit in the legs, and one who lies down only in the shoulder or helmet. They take no half step, and neither do men on the move. Men working a machine gun show less than half of the jolt, so their hands stay on the gun. (proposed)
  * Pieces fade after 5 seconds, small ones after 1.5 on the ground.
* A death animation plays only on the killing hit.
* A gun only breaks into blocks when a shell or bomb lands right on the man holding it. In every other death (all bullets, a plane's guns, fire, or being near a blast) it falls in one piece: it tumbles, bounces once and settles lying down. Fallen guns are drawn on top of the cubes so they don't get buried.
* Bodies and broken blocks stay on the ground for about 6 seconds, then fade. (proposed)
* Cover makes shots miss more often. It does not add health. See Cover and orders. (proposed)
* A rifleman has 100 health. (proposed)
* Rifle (proposed): 28 to 38 damage per hit, so 3 to 4 hits to kill. One shot about every 1.2 seconds, varied by up to 0.2 so soldiers do not fire in sync. 55 percent chance to hit at every distance for now. Look at accuracy up close again in step 4a with cover. About half a second to raise the gun before the first shot.
* Headshots: about 5 percent of rifle hits kill right away, whatever health is left. Both sides can get them. Each weapon has its own chance in its data. Keep it rare on rifles so the sniper feels special. (proposed)
* Hits to kill a basic rifleman in the open (proposed): rifle 3 to 4, machine gun 6 to 8 rounds, sniper 1 to head or chest and 2 to a limb, .50 cal and explosives 1 near the center.

## How each weapon breaks a soldier
| Weapon | Result |
|---|---|
| Rifle | A few cubes chip off, he falls in one piece. There are six ways to fall, one more for a man who is jogging and three for a man kneeling behind a wall, see Rifle deaths |
| Rifle headshot | His helmet pops off high, a few blocks chip off his head, and he drops straight down. His head stays on. The head coming off is saved for the sniper |
| Machine gun | Fires in bursts. Each burst takes more blocks and slows him. He ends as a heap |
| Sniper | One big hit to a random spot that blows a hole or removes a part. Random extra blocks and loose parts break off, so no two look the same |
| Gun run (.50 cal) | Torn into large slabs, thrown down the lane |
| Tank shell | A different death for each man, based on distance from the hit |
| Bazooka on a tank | Three hits. The part hit is random. The last one destroys it, with the turret thrown up and breaking apart when it lands |
| Bazooka on a strongpoint | Three hits on random parts. Anything left without support falls. The last one brings it all down |
| Mortar | Bursts into chunky cubes. Helmet, boots and an arm are left |
| Blast close to him, but not right on him | Thrown clean out of his boots, which stay standing. His gun stays in one piece. See Out of his boots on the animation page. Only for explosions, never for bullets of any size. Built in the mortar step |
| Artillery | Thrown very high, rains back down in pieces. He does not have to leave the screen |
| Flamethrower | Burn spreads across him, then he pours into ash |

Rules for all of them:
* Taking things apart is the core pleasure of the game. Tanks and strongpoints are grids of blocks. A hit punches a hole, a shock wave ripples through the rest, then the damage spreads outward with small secondary bursts and blocks pop loose one after another. Never hide it behind fire and smoke.
* Heavy weapons fire slowly, with a visible reload, so each hit has time to play out.
* Bazooka rocket flight: a fast, flat, direct streak with a bright tail and a smoke line that lingers. The hit slams the target back and flashes the whole thing before blocks start popping. Only long shots drop. A later RPG would hang for a moment, then speed up.
* The loader wears a canvas bag with the spare rockets sticking out. One disappears with each reload, so the bag shows the ammo left.
* The bazooka reload is slow and tense on purpose. The player should be hoping they get the shot off. The team is exposed while the target hunts for them: a tank lowers its gun in steps, machine gun fire walks closer.
* Bullets from rifles and machine guns are only drawn as trails, see Look and feel. Slow heavy things are drawn: mortar rounds and shells.
* Use short versions when many soldiers die at once. Save the long ones for a lone soldier. (proposed)
* Never give neighbors in a squad the same variation.
* Machine gunners really do pause between bursts, so a hurt soldier can sometimes reach cover. (proposed)

### Rifle deaths
All of them are on the animation page under the same names. How often each one happens is in `src/data/deaths.ts`.
* Often: the normal fall (4 parts), Down on one knee (3 parts) and Spun around (3 parts).
* Rare, only when at most one other man was hit in the last 2.5 seconds: Last shots (1.2 parts), Leaning on his rifle (1.2 parts) and Rolling helmet (0.7 parts). (proposed) The first two were 0.7 parts and hardly ever came up, because most men die kneeling and those two need a standing man. In a whole battle all rare ones together are about 3 to 4 deaths in 100.
* A man killed while jogging is carried on by his run: a stumbling step, then he pitches onto his face and slides, about 10 pixels in all. It is option A under Killed while jogging on the animation page. His gun flies ahead in one piece.
  * This replaces the other deaths for him, so for now men jogging next to each other can fall the same way. More variations come later.
  * He needs 70 pixels to the middle of the next wall, so his helmet stays out of the sandbags. With less he falls back or is spun around like anyone else. A headshot still drops him on the spot. (proposed)
* The shots in Last shots are only for looks. They hit nobody and use no ammo from the rules.
* A man never gets the same death as the last man who died near him (within 90 pixels). Headshots and men who jog don't follow this, because they have only one death.
* Some deaths don't suit every man. Nobody tips forward into a wall within 45 pixels ahead of him, whoever holds it, a man climbing a wall only falls normally or spins, a kneeling man does not lean on his rifle or fire last shots, and last shots need a loaded gun. (proposed)
* A man killed on one knee in his place behind a wall gets one of three deaths of his own, all equally often. (proposed) They are under Behind a wall deaths on the animation page:
  * Over the bags: he comes up off his knee and folds forward over the wall. His rifle and helmet land on the far side.
  * Slides down: his legs give out and he slumps against the bags. His rifle stays lying on top and he keeps his helmet.
  * Knocked back: he is thrown on his back off the wall, and his rifle flies back over him.
  * They replace the other deaths for him, but a headshot still drops him on the spot. Men who stand behind the wall, or are still getting down or up, die like anyone else.

## Reactions
Only soldiers who are not firing react.
* Mortar: look up.
* Gun run: almost no warning. One looks up, one dives flat, one kneels and fires back.
* Artillery: hit the dirt.
* Tank: react only once the gun is pointing at them, just before it fires.

## Strongpoints and tanks
* A strongpoint is a fixed enemy position that shelters its crew and blocks a lane. Each map picks its look: a concrete bunker on D-Day, a sandbagged nest or fortified house elsewhere.
* Small arms and the gun run do almost nothing to strongpoints and tanks.
* The bazooka team is the main answer to both. Two men, slow to reload, few shots, weak against infantry, so it needs an escort. A rocket is also a real answer to a machine gun behind a wall. (proposed numbers)
* Strongpoints and tanks lose blocks as they take damage, like soldiers do.
* The German tank is a Panzer IV: boxy, small wheels, long gun with a muzzle brake, plates around the turret, dark yellow with green and brown camo, a machine gun in the hull and one on top. No real insignia.
* A tank is a big power swing, since maps are not large. The whole screen should feel it: a low rumble while it rolls, a slight screen shake and shove on every shot, the hull rocking back, and a heavier shake where the shell lands with the ground erupting and a ring of dust.
* Screen shake is saved for explosions and heavy weapons. The bigger the blast, the bigger the shake. Rifles and machine guns never shake the screen. If several blasts happen at once the shake has a limit and does not keep adding up.
* Keep each shake short and offer a key that turns screen shake down. No settings menu for now.
* The tank stands about one and a half times as tall as a soldier. It must loom over them at the normal camera distance. The tank in the animation reference is a little shorter than this, so scale it up.
* Where a rocket lands is random and depends on the lane. From the same lane it hits the front: tracks and hull machine gun, or turret and main gun. From a neighboring lane it can also hit the side or rear.
* What each hit does (proposed). Front: tracks disabled, hull machine gun grazed or disabled. Turret: main gun disabled. Side: armor breached, turret jammed. Rear: engine disabled, it burns and cannot move. A grazed part still works, and the tank keeps fighting with whatever is left. All its working guns take turns firing.
* Fire and smoke burn on real blocks. If the block is gone, so is its fire.
* What you see is what works. A gun only fires while it is still attached. Any chunk of blocks cut off from the main body or the ground falls, and a gun on it stops working and shows its text.
* The D-Day pillbox has thick sloped concrete, a stepped firing slot, a roof slab with turf, a second gun on the roof, and a room with a crew inside that shows as walls break. Hits: front gun disabled, wall breached, roof caved in, or from a neighboring lane, side wall breached and crew exposed.

## When a bazooka team member dies
* If one man dies, the other carries on alone. The gunner loads for himself, or the loader picks up the bazooka. Either loss costs the same.
* Working alone, a reload takes about twice as long (proposed). He lowers the tube, loads it, then gets back on target, so the player can see why it is slow.
* A nearby rifleman runs over and takes the empty spot, and the reload goes back to normal. The player loses a rifleman but saves the team.
* The rifleman picks up the dead man's gear on arrival: the rocket bag, or the bazooka. He then looks like the role he took.
* He can be shot on the way. If so, the next nearby rifleman can try.
* If both men die, the bazooka and any rockets left drop to the ground, and a nearby rifleman can pick them up and use them alone. (proposed)
* Rockets are never lost with a man, and a reload in progress continues from where it was. (proposed)
* Short text shows what happened: Loader down, Gunner down, Loader replaced. (proposed)
* This is automatic. The nearest rifleman in the same lane goes on his own. The player never controls single soldiers.
* Nearby means a short run in the same lane. Tune the distance when playtesting. (proposed)

## Supports
* The player selects a section of one lane. A support never covers the whole lane.
* There is a delay between the call and the arrival.
* A support hits most of a grouped squad and can leave survivors.
* Center of the blast always kills. The edge may only cost a part. Cover improves the odds. (proposed)
* Gun run: cheap and quick, long thin strip. A P 51 with five exits: victory roll, steep climb, low pass with wing waggle, peel into the distance, break toward the camera (rare). Pick at random, never the same twice in a row.
* Artillery: wide area, scattered shells.

## Version 1 (proposed scope)
WW2 setting, D-Day map only. Three lanes, rifleman, machine gunner, assault squad, mortar team, bazooka team and the gun run. The enemy follows the same rules as the player.

Build in this order and stop after each step so it can be played:
1. One rifleman walks down one lane and stops at the end.
2. One enemy, walking left. Single soldiers, no squads yet. They stop, shoot, chip and die. Build these in from the start:
   * Fighting is its own state, separate from reaching the end of the lane, so a soldier moves on when it is clear. The gun only comes up when there is an enemy to shoot. At the end of the lane with no enemy it stays lowered.
   * When it is clear he lowers his gun first, then walks, so his feet do not slide.
   * Shots that land in the same moment both count. Neither side wins ties, and two soldiers can kill each other.
   * The rules report each shot, hit and death as an event, so the drawing never misses one and a dead soldier stays on screen for his death animation.
   * A soldier can be drawn with blocks missing.
3. Three lanes, squads and the unit bar, with firing into neighboring lanes. Riflemen only, no cover or suppression yet.
   * Squad members start at different points in their walk, so they never march in time.
   * R restarts.
   * There is no win or lose yet. Men who reached the end stood there and fought until a restart. Since 2026-12-27 they leave the map.
4. Built in parts:
   * 4a: walls, waiting, the advance order and full lanes. Soldiers behind a wall stand for now. See Cover and orders.
   * 4b: kneeling and rifle reloads. See Kneeling, and Firing and reloading.
   * 4c: walls across the lane, climbing over, and waiting squads that hold their fire. See Cover and orders. (proposed)
   * 4d: gathered attacks. Built later with a new design, see The enemy's attacks.
   * 4e: squads climb over a wall friends hold instead of waiting behind it. See Cover and orders. (proposed)
5. Machine gunner, assault squad and suppression.
   * Goal: a player who only spams squads should lose to machine guns and suppression, and orders should clearly matter. If they don't, we look at the lane limit again.
   * Today, with rifles only, putting every squad in one lane is the strongest plan. In 16 battles of 5 minutes the spamming player lost 182 men, killed 2364 and reached the enemy's edge in all 16, after about 66 seconds. That is about 13 killed for each man lost. Over 32 battles, any lane without orders gives about 5, the enemy's own simple orders about 2, and random orders about 1. Step 5 has to change that.
   * Build it in this order: the gun team's rules, suppression, the enemy's starting gun and guns among its squads, assault troops, then balance. Later, a rifleman who fills the empty spot in the gun team.
   * The right moment to charge is when everyone who can shoot at that path is suppressed or reloading. The reload is the opening, and the time suppression needs to build up covers the last few meters.
   * The lane limit stays off. Look at it again once step 5 has been played.
   * Not solved yet, look at it when balancing: in the designer's tests all cards in one lane still won 67 percent, and good orders were not clearly better than none.
   * Compare piling into one lane with suppress and close. If piling wins about as often, change or drop the idea.
   * Signs it is not working:
     * Players send the same two units in the same order every time.
     * They never use the neighboring lane to help.
     * Two rifle squads in one lane still win as easily as a proper attack under covering fire.
     * Players can't tell at a glance who is suppressed, or blame the soldiers for being stupid.
     * Fights drag on with everyone ducking.
6. Mortar team. See the order below for what it is for.
   * Men close to a blast but not right under it get "Out of his boots". See How each weapon breaks a soldier.
7. Gun run with section select and delay.
8. Win and lose.

### The order from here on
Decided by the user on 2026-12-26. It replaces the order of steps 6 to 8 above. The goal is one real map to play as soon as possible, and designing and building the first playable version of the D-Day map (step 8) has been brought forward as the current next step before steps 2 to 7.
1. Battles and orders: a battle stays exciting for about 5 minutes, and good orders matter. Built, not merged yet.
2. The Thompson and the Garand by distance. The machine gun gets stronger in the same step: it has to be worth its card.
3. The user plays it, then it is merged into main.
4. Win and lose. Its numbers get their last tuning on the D-Day map.
5. The enemy's own weapons, see below.
6. The bazooka team together with the strongpoint. The M1A1 on D-Day, the M9A1 on later maps.
7. New looks for the US troops, see below.
8. The first playable version of the D-Day map, with its pillbox at the end.
9. The mortar team, then smoke, then the gun run.
   * Many men close together at a wall are a good target for the mortar and artillery, for both sides. That is the price for bunching up.
   * Shells give a clear warning, so there is a moment to send the men forward. One shell does not wipe out both squads.

### The enemy's weapons
Decided, not built. They are designed on the animation page first. The Game Designer works out the numbers, and the user sees them before anything is built.
* They feel different but are about equally strong: squad against squad about 50%, in the open and behind walls.
* Riflemen, Kar98k: bolt action, slower, 5 rounds, hits harder.
* A new enemy assault squad, MP40: a bit slower and softer than the Thompson, 32 rounds, steadier. If the squad is needed earlier, it uses the Thompson until then.
* The gun team, MG42: fires much faster, empties its belt sooner, reloads more often.
* A stick grenade that works like the player's.
* On a later map: the Gewehr 43, for tougher enemy riflemen.
* On the first D-Day map the answers to an MG42 behind a wall are suppression, assault troops, grenades and the bazooka team. A rocket at a gun behind a wall should be a real answer to it.

### New looks for the US troops
Decided, not built. The current figures are prototypes. The new ones are designed on the animation page first.
* More detail, like the new enemy troops: helmet shape, straps, pouches and gear that fit June 1944, and refined guns.
* The classes stay easy to tell apart by color.
* Only the figures change. Movements, timings, hand positions and rules stay as they are.
* This also counts for the enemy's figures and the bazooka team, which are built before it: figures with more parts have to work with all poses, deaths and hits, and the drawing speed must stay fine with many men on screen.

## Later
More WW2 maps, then other settings up to modern warfare. Do not build these or menus for them yet.
The bazooka team and the strongpoint now come before the first map, see the order above. After the gun run: the tank. Never add a tank or strongpoint without the bazooka team.
Then: sniper, artillery, medic, cover that breaks.
Lanes, once the basic fights work:
* Lanes on a map differ in cover and openness.
* Lanes are split into sections that can be taken and held.
* Destruction can open or block paths between lanes, such as a broken wall making a way through or a wrecked tank blocking a lane and acting as cover.

Rifle reloads, to add later. Do not build these yet:
* Three different looks for the empty Garand reload, so a squad does not repeat the same one. Each man picks one at random. The one with the slap is the first. They all take the same time, so the look never changes a fight.
* Topping up: when a soldier has had nothing to shoot at for a while, about 4 seconds, he reloads if some of his rounds are gone. This is for every class and both sides. It replaces the rule that nobody reloads a half used clip.
  * It looks different from an empty reload. For the Garand: he pulls the bolt back himself, takes the half used clip out, puts a full one in and lets the bolt go. The clip does not fly out.
  * Find the waiting time with simulations. Too short, and squads get caught reloading. Too long, and it never happens.
  * Each man starts at his own random moment, so a squad never tops up all at once.
  * Watch out: once everyone is topped up, the whole squad has 8 shots and may run empty together in the next fight. Settle how to keep them apart.
  * Settle what a man does if an enemy shows up while he is topping up.

Bullet casings: every shot throws one out, the way the animation page shows. For now they lie there for about 2 seconds and fade.
* Ask the Game Designer later how long they should stay. One idea: a man's casings stay until he reloads, so the pile grows while he fires and is gone when he starts fresh. Check that it does not get too busy or slow in a big battle.

Different guns on different maps, to add later: the assault troops carry a Thompson on D-Day and an M3 on some later maps. The M3 is already drawn in the code of docs/animation-reference.html.

Ideas I like. Not decided, so do not build them:
* What Falls Stays: wrecks and rubble from tanks, walls and strongpoints stay for the whole match. Low piles are cover, high ones block tanks. Soldiers' blocks still fade.
* The Big Reserve: the enemy keeps a large force waiting in plain sight that marches toward the loudest lane and is slow to switch. Maybe for one map.
* Combat engineers: a small, cheap squad that barely fights and can clear a pile or stack it into cover.
* Ready stance: a waiting squad leans forward when the enemy ahead is suppressed, so the player can spot the moment.
* Covering volley: when a squad is sent past, riflemen on the wall fire fast for about 3 seconds, then must reload.

Flamethrower: bunker and trench levels only. Very short range, slow, one or two targets, needs about a second of flame to ignite, ignores cover.

## Left out on purpose
* Bombing run by heavy bombers. It does not fit support during an assault. The animation page still has it. Do not port it.
* Craters as cover. The ground stays flat. Craters are only drawn on it.
