# Piecemeal: spec

An original browser lane strategy game, inspired by the style of play of Warfare 1944. It uses its own name, art and levels.

The game will grow to cover many maps and settings, eventually up to modern warfare. WW2 is the first setting and D-Day is its first map. Only that map is being built now. The game is called Piecemeal.

Items marked (proposed) are starting points that have not been playtested or confirmed. Ask before treating them as final.

## Core play
* Side view with three lanes. The player deploys on the left and pushes right. Enemies come from the right.
* A bar at the bottom shows the units. The player picks a unit, then a lane.
* Units advance on their own, stop to fight, and use cover.
* A soldier stops when an enemy is in range, fights, then moves on when it is clear. Rifle range is about 300 pixels. (proposed)
* A rifleman walks at 24.5 pixels per second. (proposed)
* Enemies walk left by default. Later, map data can mark some as defenders who hold a position.
* One card deploys a squad. Stronger units come in smaller numbers (proposed): rifleman 5, assault 4, machine gunner 1, sniper 1, mortar 1, tank 1. The bazooka is a two man team. Sizes live in unit data.
* A unit can fire at enemies in its own lane and in a neighboring lane. Top and middle can hit each other, and bottom and middle can hit each other. Top and bottom cannot. This applies to both sides.
* Units pick targets in their own lane first. (proposed)
* Shots into a neighboring lane are a little less accurate. (proposed)
* Deploy points refill over time. Each unit has a cooldown. (proposed)
* Each side has morale. A side loses when its morale reaches zero. See Winning and losing.
* The camera is distant and there is no zoom. Soldiers are 36 pixels tall. (proposed)
* The game never pauses or slows down for an effect.

## Winning and losing
Decided: zones plus losses. All numbers are (proposed).
* Each side starts with 100 morale. It never recovers.
* There is a zone near each end of every lane. Holding a zone at the enemy's end, with no enemies inside, drains enemy morale. The enemy can do the same at the player's end.
* Holding more lanes drains faster: one zone 0.5 per second, two 1.25, three 2.5.
* If both sides are in a zone, that zone drains nothing.
* Losing soldiers also costs morale, priced per squad and split between its men. A rifle squad costs 2, so 0.4 per man. A machine gunner, sniper or mortar costs 2, and a tank 6.
* After 8 minutes all morale loss doubles, so a match cannot stall.
* A match should last 6 to 8 minutes, with about 10 as the limit.

## Settings and maps
* A setting (such as WW2 or modern) decides which units, weapons and supports exist and how they look.
* A map belongs to a setting and decides the background, cover, enemy waves and goal.
* The lane rules, damage rules and block breaking effects are shared by every setting.
* Effects belong to a kind of damage, not to a named weapon. A later modern rifle can reuse the small arms effect, and a later jet can reuse the strafing effect.

## Screen and test map
* The game is drawn at a fixed size of 960 by 540 and scaled to fit the window.
* The first map is one fixed screen. Map width lives in the map data and everything is drawn through a camera offset, so a wider scrolling map can come later.
* Test map (proposed numbers): 960 wide, three flat lanes with ground lines at 290, 360 and 430. Units enter at 40 and the lane ends at 920. The sky is above 250 and the unit bar goes below 470.
* Soldiers are the same size in every lane. Lower lanes are drawn in front.
* Cover is shared. Either side can use any piece.
* Test map cover, added in step 4 (proposed): two low sandbag walls per lane, 40 wide and 14 tall. Top at 320 and 640, middle at 380 and 580, bottom at 290 and 670.

## Look and feel
* Everything is drawn in code from simple colored shapes. No image files.
* Soldiers are built from parts: helmet, head, torso, vest, arm, legs, boots, weapon.
* Damage is shown by blocks breaking off. No blood.
* Arcade and satisfying, not grim. No numbers or words pop up when soldiers are hit.
* Tanks and strongpoints are the exception: short plain text fades out above them when a part is knocked out, such as Tracks disabled, Main gun disabled, Hull machine gun grazed, Tank destroyed. Bazooka crew messages are also allowed, such as Loader down.
* Each unit type needs its own silhouette and weapon.
* The first enemy has the rifleman's body and rifle in the gray the animation page uses for the pillbox crew.
* Soldiers use the plain block style in docs/animation-reference.html: one rectangle per leg and one arm, with no knees, elbows or hands. They stand upright.
* Every soldier has one arm block, a little darker than his torso, and it is always visible. It rests on the weapon and leaves it only to do something, such as covering his helmet, holding his chest, flailing or loading. It can break off when he is hit.
* If a detail can't be seen at game size, leave it out. Put the detail into how things break.
* The weapon is lowered slightly while moving. When they stop to aim it comes up level at the shoulder, with the arm supporting it from below.
* Each shot rocks the whole upper body back from the hips. The barrel jumps, the helmet hops, and the feet stay planted. Rifles kick hardest per shot. Automatic weapons shake in smaller, faster kicks.
* The walk is plain and grounded, not cartoony.

## Damage
* Small arms take several hits to kill.
* A hit that does not kill chips off one or two blocks and causes a short flinch. Lost blocks stay gone, so they act as the health bar. Health itself is a number in the rules. The lost blocks are only drawing, picked near the hit, and are separate from the 15 to 20 cubes of a death that bursts him apart. A rifle death loses a few cubes and he falls in one piece.
* A death animation plays only on the killing hit.
* Bodies and broken blocks stay on the ground for about 6 seconds, then fade. (proposed)
* Cover makes shots miss more often. It does not add health. (proposed)
* A rifleman has 100 health. (proposed)
* Rifle (proposed): 28 to 38 damage per hit, so 3 to 4 hits to kill. One shot about every 1.2 seconds, varied by up to 0.2 so soldiers do not fire in sync. 55 percent chance to hit at every distance for now. Look at accuracy up close again in step 4 with cover. About half a second to raise the gun before the first shot.
* Headshots: about 5 percent of rifle hits kill right away, whatever health is left. Both sides can get them. Each weapon has its own chance in its data. Keep it rare on rifles so the sniper feels special. (proposed)
* Hits to kill a basic rifleman in the open (proposed): rifle 3 to 4, machine gun 6 to 8 rounds, sniper 1 to head or chest and 2 to a limb, .50 cal and explosives 1 near the center.

## How each weapon breaks a soldier
| Weapon | Result |
|---|---|
| Rifle | A few cubes chip off, he falls in one piece |
| Rifle headshot | His helmet pops off high, a few blocks chip off his head, and he drops straight down. His head stays on. The head coming off is saved for the sniper |
| Machine gun | Fires in bursts. Each burst takes more blocks and slows him. He ends as a heap |
| Sniper | One big hit to a random spot that blows a hole or removes a part. Random extra blocks and loose parts break off, so no two look the same |
| Gun run (.50 cal) | Torn into large slabs, thrown down the lane |
| Tank shell | A different death for each man, based on distance from the hit |
| Bazooka on a tank | Three hits. The part hit is random. The last one destroys it, with the turret thrown up and breaking apart when it lands |
| Bazooka on a strongpoint | Three hits on random parts. Anything left without support falls. The last one brings it all down |
| Mortar | Bursts into chunky cubes. Helmet, boots and an arm are left |
| Artillery | Thrown very high, rains back down in pieces. He does not have to leave the screen |
| Flamethrower | Burn spreads across him, then he pours into ash |

Rules for all of them:
* Taking things apart is the core pleasure of the game. Tanks and strongpoints are grids of blocks. A hit punches a hole, a shock wave ripples through the rest, then the damage spreads outward with small secondary bursts and blocks pop loose one after another. Never hide it behind fire and smoke.
* Heavy weapons fire slowly, with a visible reload, so each hit has time to play out.
* Bazooka rocket flight: a fast, flat, direct streak with a bright tail and a smoke line that lingers. The hit slams the target back and flashes the whole thing before blocks start popping. Only long shots drop. A later RPG would hang for a moment, then speed up.
* The loader wears a canvas bag with the spare rockets sticking out. One disappears with each reload, so the bag shows the ammo left.
* The bazooka reload is slow and tense on purpose. The player should be hoping they get the shot off. The team is exposed while the target hunts for them: a tank lowers its gun in steps, machine gun fire walks closer.
* Bullets from rifles and machine guns are not drawn, only their effect. Slow heavy things are drawn: mortar rounds and shells.
* Use short versions when many soldiers die at once. Save the long ones for a lone soldier. (proposed)
* Never give neighbors in a squad the same variation.
* Machine gunners really do pause between bursts, so a hurt soldier can sometimes reach cover. (proposed)

## Reactions
Only soldiers who are not firing react.
* Mortar: look up.
* Gun run: almost no warning. One looks up, one dives flat, one kneels and fires back.
* Artillery: hit the dirt.
* Tank: react only once the gun is pointing at them, just before it fires.

## Strongpoints and tanks
* A strongpoint is a fixed enemy position that shelters its crew and blocks a lane. Each map picks its look: a concrete bunker on D-Day, a sandbagged nest or fortified house elsewhere.
* Small arms and the gun run do almost nothing to strongpoints and tanks.
* The bazooka team is the main answer to both. Two men, slow to reload, few shots, weak against infantry, so it needs an escort. (proposed numbers)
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
WW2 setting, D-Day map only. Three lanes, rifleman, machine gunner, mortar team, one enemy type, and the gun run.

Build in this order and stop after each step so it can be played:
1. One rifleman walks down one lane and stops at the end.
2. One enemy, walking left. Single soldiers, no squads yet. They stop, shoot, chip and die. Build these in from the start:
   * Fighting is its own state, separate from reaching the end of the lane, so a soldier moves on when it is clear. The gun only comes up when there is an enemy to shoot. At the end of the lane with no enemy it stays lowered.
   * When it is clear he lowers his gun first, then walks, so his feet do not slide.
   * Shots that land in the same moment both count. Neither side wins ties, and two soldiers can kill each other.
   * The rules report each shot, hit and death as an event, so the drawing never misses one and a dead soldier stays on screen for his death animation.
   * A soldier can be drawn with blocks missing.
3. Three lanes, the unit bar, and firing into neighboring lanes.
   * Squad members start at different points in their walk, so they never march in time.
   * Use the Game Designer agent before starting this step. It should settle the combat numbers and these two points:
     * Squad members need spacing when they stop to fight and at the end of the lane, so they do not stand inside each other.
     * A squad should not all shoot the same man.
4. Machine gunner and cover.
5. Mortar team.
6. Gun run with section select and delay.
7. Win and lose.

## Later
More WW2 maps, then other settings up to modern warfare. Do not build these or menus for them yet.
First: the bazooka team together with the strongpoint, then the tank. Never add a tank or strongpoint without the bazooka team.
Then: sniper, artillery, assault unit, smoke, medic, cover that breaks.
Lanes, once the basic fights work:
* Lanes on a map differ in cover and openness.
* Lanes are split into sections that can be taken and held.
* Destruction can open or block paths between lanes, such as a broken wall making a way through or a wrecked tank blocking a lane and acting as cover.

Flamethrower: bunker and trench levels only. Very short range, slow, one or two targets, needs about a second of flame to ignite, ignores cover.

## Left out on purpose
* Bombing run by heavy bombers. It does not fit support during an assault. The animation page still has it. Do not port it.
* Craters as cover. The ground stays flat. Craters are only drawn on it.
