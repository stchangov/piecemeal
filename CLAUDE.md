# Project rules

Browser game in TypeScript, HTML canvas and Vite. No game engine and no image files.

* Read docs/NEXT.md at the start of a session, and keep it current as pieces get finished.
* docs/HISTORY.md holds everything finished, word for word. Read it only when something old is needed.
* Read docs/SPEC.md before any feature. If something is marked (proposed) or missing, ask.
* Build only the current step of the Version 1 list. Put new ideas in docs/IDEAS.md.
* After each step, run the build, tell me how to try it, and wait.
* Keep game rules (health, damage, movement) separate from drawing, and test the rules.
* Define units, weapons, supports and maps as typed data files, grouped by setting (for example src/data/ww2/). Tunable numbers such as speed, damage, range, timing and colors live there.
* Shared game code must not mention D-Day, WW2 or a specific weapon by name. Adding a map or unit should mostly mean adding data.
* Do not build for later settings yet: no setting picker, no modern units, no plugin system. Just keep names and data out of the shared code.

## Commits
* Never add a Co-Authored-By line or mention Claude anywhere in commits, branch names or pull requests.
* Do each batch of work on its own branch with a short plain name. Never commit straight to main. Merge into main only when I say I've played it and like it.
* Commit small and often: one commit per finished piece (a bug fix, a rule, a new look), as soon as it works and the tests and build pass. Do not save up a whole step for one big commit, and do not mix unrelated changes. You don't need to ask or wait for me to play it first.
* Say what changed in plain words in each commit message.
* Commit docs changes separately from code when they are not about the same thing.
* Push the current branch after each finished piece, once the tests and build pass.
* Push main only after I've said I like it and you've merged the branch into it.
* Never force push, and never rewrite or delete commits that are already pushed.
* If I don't like something after playing it, undo it with a new commit. Never rewrite or delete old commits.

## Deleting files
* Never delete files using a variable in the path. Write the full path, or save to a new empty folder and leave the old files.
* Never delete anything outside this project or your own temporary folder.

## Agents
* After finishing each build step, and after any change to the rules or movement, use the Code Reviewer agent to check the work against this file and docs/SPEC.md. Show me its findings before changing anything.
* Before settling any game design question (win conditions, unit balance, map layout, costs), use the Game Designer agent and show me its suggestions.
* Do small fixes and visual tweaks yourself, without an agent.
* When running simulations, use at most 6 processes at once.
* Use Haiku or Sonnet subagents for searching files and running tests or simulations, and have them report failures exactly as printed. Apart from the simple work below, anything that writes code or tests, reviews code or judges results uses the main model, whether in the main session or a subagent.
* Give simple, clearly described work to a Sonnet subagent: number changes, docs, and tests whose cases are already decided. The brief names the files, the exact change and how to check it. The main model checks the diff before committing.
* The main model writes game rules, movement, pinning and anything that touches several systems.
* Never run two agents that edit the same files at once.
* A tool without the Code Reviewer and Game Designer agents reviews its own work against docs/SPEC.md. It never decides balance questions: it writes them down in docs/NEXT.md for me.
* When a step is done, update docs/NEXT.md so a fresh session can continue from it, then tell me it's a good time to /clear.

## Animations
docs/animation-reference.html is an approved prototype. Open it in a browser to see each effect. Match its look and timing, but do not paste it in whole.

* It is one compact file with global state and one scene at a time. Port effects into small typed modules that support many soldiers at once.
* It draws a mirrored scene: inside its code, larger x means further left on screen. Remove that when porting and give every effect a direction instead.
* Soldiers there are about 147 pixels tall. Scale sizes, speeds and gravity together.
* It creates about 90 cubes per soldier. In the game use about 15 to 20 larger ones, reuse them from a pool, and cap the total.
* That page is the final word on how things look. Match its shapes, proportions and colors. Do not add joints, hands or extra detail to make things more realistic. Two exceptions, both as on the animation page: legs bend at the knee while a man walks, jogs or kneels, and arms have elbows and simple square hands that hold the weapon. If something can't work in that style, show me options before changing it.
* Useful parts: pose() for stances, drawWalker() for walking, shatter() for cubes, tear() for .50 cal slabs, wreck() for mortar, relic() for leftovers, blast() and quake() for explosions, and the W and E lists for each scene.
