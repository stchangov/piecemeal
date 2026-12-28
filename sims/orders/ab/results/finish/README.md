# Wall comparison

All trials use the simulation copy at 6fcf5a0, never the playable source. From sims/orders/ab, the original runs here are the last two cells on the first line of sims/orders/main3.sh, then its second line plus B/good/k25 B+new/good/k25 B+new/noorders B/never B+new/never. Both commands wrote to results/finish. The files ending 6041-6100 are five minutes, those ending 6001-6020 are ten. The original results/main and results/more supply the remaining baseline.

For the audited trials, make a fresh scratch copy of src, sims and results/players.json with their relative paths intact. Copy resume.py and trial.patch there. In that scratch directory run:

```
patch -p1 < trial.patch
node sims/orders/verify.ts
python3 resume.py
```

The runner skips finished jobs and runs at most six Node processes. It writes battles.ndjson (per seed), fights.ndjson (per situation), and checks.txt (including failures verbatim) under results. Copy those three to results/finish to analyze. From sims/orders/ab run `python3 results/finish/analyze.py`. It labels original B with -old, untuned card choices with -default, and reports wins, losses, undecided and standoffs as counts. Standoffs are a subset of undecided. Lead intervals are approximate 95% intervals based on seed variation. For differences use the paired common seeds. See results/DEFINITIONS.txt for the original criteria.

## What changed in the scratch trials

* B attack groups bypass vacant home walls even when first to arrive. They can still fill existing gaps, fight and capture the far wall. When timing an attack the player releases the holder as the second squad crosses, without waiting for an impossible order to the moving squad. B cannot literally hold a second squad. A counts the gun and guests as one wall position and checks capacity on deployment. A change of destination can put more than two squads in its count later.
* The six grid situations use the lane limit on reinforcements and stagger A's enemy orders until the first squad has crossed the line. The timing player can use an opening before reinforcements arrive. Net is kills minus losses plus five for taking the far wall and minus five for losing home after 60 seconds. Each cell covers 40 seeds in each lane. The B reserve in rifles+1 starts behind the defenders and auto-advances.
* Pair fights send all five assault men when a gun shares their wall. A win needs at least one survivor among attackers sent when the defenders die. A trailing @ on the defender means a fresh attack at reload start. On the attacker it means waiting under fire. The grenade control delays attacking throws beyond the fight. Each cell uses 40 seeds × three lanes × two directions. Mirrors and lanes reuse seeds, so small differences are uncertain.
* Side tests use 120 seeds in both directions. Off disables sideways bursts, on uses the existing zero suppression from the side, half actually uses 70% of frontal suppression. Gun hits are total hits during 60 seconds, including the effect of the gun dying early. Taken means the attacker holds the middle enemy wall at 60 seconds.
* Long checks stop at the first rule failure. The inside runs include a separate position check every third of a second, including soldiers at the same wall. Nine consecutive samples with the same two visible men less than five pixels apart along and across the lane count as sustained overlap. The older one-dimensional warnings include passing men. Random seeds 2–4 repeated by both checks count only once. Spam cycles focus lane every 200 seconds.
* Plans target pairs using normal cooldowns. Other cards can defend elsewhere. Attrition, gap filling and automatic climbs can change what actually attacks. The ** plans seek any two infantry squads. Lane c switches to the weaker other lane after an attack, s spreads cards, 0/1/2 focus one lane. Pick uses the existing situation rules. Changing one plan also changes subsequent random draws, even with the same starting seed.
* The strict A follow-up allows orders only for the planned pair and its follow-through in the selected lane. Other cards still defend elsewhere. No extra squad gets a clearing order. It uses 40 seeds per lane. The regular fixed-lane plans allow secondary orders, so some wins occurred without launching a pair.
* On a case-insensitive filesystem the lone-gunner scenario must have a distinct filename. Its job uses solo3R and the combat code uses g3R. The final runner checks job names for collisions. Original and corrected B rows are separate. No preliminary fight results were pooled.

The full random-position count uses each seed 1–20 once. For today and A use the monitor in check (all ran to time). For B and both +new versions use inside random (runs to time after warnings). A count of 9 is about 3 seconds. The monitor checks positions in the rules, not rendered silhouettes. The 20 checks on today's rules pass their original assertions even though the added monitor detected one sustained close pair.
