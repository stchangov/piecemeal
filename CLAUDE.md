# Project rules

Browser game in TypeScript, HTML canvas and Vite. No game engine and no image files.

* Read docs/SPEC.md before any feature. If something is marked (proposed) or missing, ask.
* Build only the current step of the Version 1 list. Put new ideas in docs/IDEAS.md.
* After each step, run the build, tell me how to try it, and wait.
* Keep game rules (health, damage, movement) separate from drawing, and test the rules.
* Define units, weapons, supports and maps as typed data files, grouped by setting (for example src/data/ww2/). Tunable numbers such as speed, damage, range, timing and colors live there.
* Shared game code must not mention D-Day, WW2 or a specific weapon by name. Adding a map or unit should mostly mean adding data.
* Do not build for later settings yet: no setting picker, no modern units, no plugin system. Just keep names and data out of the shared code.

## Animations
docs/animation-reference.html is an approved prototype. Open it in a browser to see each effect. Match its look and timing, but do not paste it in whole.

* It is one compact file with global state and one scene at a time. Port effects into small typed modules that support many soldiers at once.
* It draws a mirrored scene: inside its code, larger x means further left on screen. Remove that when porting and give every effect a direction instead.
* Soldiers there are about 147 pixels tall. Scale sizes, speeds and gravity together.
* It creates about 90 cubes per soldier. In the game use about 15 to 20 larger ones, reuse them from a pool, and cap the total.
* Useful parts: pose() for stances, shatter() for cubes, tear() for .50 cal slabs, wreck() for mortar, relic() for leftovers, blast() and quake() for explosions, and the W and E lists for each scene.
