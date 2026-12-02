# Demo danger: the first sim pass of R5-2 A (draft)

Owner: Core Gameplay Engineer, 2026-12-02. Status: **draft** for the Lead. Design: docs/handoffs/design-2026-12-02-r5.md 2 and 7.1 (D188). Hand-off: docs/handoffs/engine-2026-12-02-r5-2a.md.

## Summary
- Built, demo only behind `GATES.dangerDemo`: A1 the Deathblow floor (40 % of the target's maximum health), A2 the Deathblow's return from hero 3, A3 Muzzle Shot at hero 3, A4 no rare elite near zone 1's hub at hero 1-2, and D's naming. A5 is not built.
- **One constant changed:** `DEATHBLOW_REPEAT_TURNS` 3 -> 4, the design's own lever. At 3 the Mage died in 24.3 % of the planner's runs started at hero 3-4 (greedy 16.9 %), nearly all in dungeon boss fights, over DM4's ceiling of 12 % [source: this pass]. At 4 the worst cell is 9.1 %.
- **Met:** DM4's ceiling (every class and hero cell 12 % or less), DM9 (64-70 % of special fights reach the special enemy's turn 5), DM13 (the Mage's top spell 58-59 % of his damage in special fights; it was already met by the bots).
- **Missed:** DM8 (potions: median 0 a run at hero 3-7), DM10 (runs under half health: 6-8 % against 50-80 %), DM11 (one-button special fights lost: 14 % against 25 % or more) and DM4's floor (greedy deaths at hero 3-7: 1.7 % against 3 % or more). The bots land only 6-7 % of the Deathblows their tracks show, and at hero 5-7 special fights are short and never threaten them. By the design's own rule (2 A2, A5) this is the case for owner question 4 (A5: special enemies trail the hero by at most 2 power levels), default "no"; numbers below.
- The guided first run is unchanged within noise (planner deaths 5 -> 6 of 120 first runs; greedy identical) and pace minutes a run did not move (planner 15.2, greedy 9.5).

## Method
- `node sim/demo-danger.mjs --arm base|a14 --bot planner|greedy|onebutton --campaigns 40 --out f.json`, then `--report`. Each campaign: `C.DEMO_GATES`, a fresh profile, the guided first run, then 6 runs at the kept hero level, the demo hall bought in its order whenever affordable (as sim/demo-carry.mjs). 40 campaigns per class and bot: 840 runs per arm and bot. Campaign c plays run k on seed 9000 + 100 c + k.
- Arms: **base** = `DEMO_GATES` with `dangerDemo` off, which is the demo before R5-2 (sim/blindahash.mjs set demoOff: 90 of 90 run hashes equal to the reference engine 02c6e4d); **a14 at 3** = A1-A4 and D as designed; **a14 at 4** = as built (`DEATHBLOW_REPEAT_TURNS` 4).
- Bots: planner and greedy play fights with the engine's autoplay (opener rule E2, interrupts on casts, a potion under AUTO_POTION_HP); onebutton presses one key (balance.md; it never reads the track).
- Run cells by the hero level at the run's start (h1-2, h3-7); fight measures by the hero level at the fight's start. A special fight has an elite, rare or dungeon boss. "Reaches turn 5": that enemy, alive, started its turn 5. "Lost": the hero died or fled. Potions: healing items drunk in and out of fights. "Under half": the hero's health fell below half at least once in the run.

## Results

| Arm | Bot | DM4 deaths h1-2 | DM4 deaths h3-7 | DM8 potions a run h3-7 (median, mean) | DM9 specials to turn 5 h3-7 | DM10 runs under half h3-7 | DM11 specials lost h3-7 | DM13 Mage top spell (specials) | Deathblows landed / seen h3-7 | Special rounds h3-7 (median) |
|---|---|---|---|---|---|---|---|---|---|---|
| base | planner | 3.8 % | 0.1 % | 0, 0.04 | 69.6 % | 4.4 % | 0.0 % | Frost Lance 57.6 % | 0 / 2061 | 8 |
| a14 at 3 | planner | 9.2 % | 2.7 % | 0, 0.10 | 68.9 % | 11.0 % | 1.3 % | Frost Lance 55.2 % | 383 / 5968 | 8 |
| **a14 at 4 (built)** | planner | 4.6 % | 0.8 % | 0, 0.05 | 70.0 % | 7.9 % | 0.3 % | Frost Lance 57.6 % | 296 / 4744 | 8 |
| base | greedy | 0.8 % | 0.2 % | 0, 0.02 | 64.5 % | 3.5 % | 0.1 % | Frost Lance 58.2 % | 0 / 828 | 7 |
| a14 at 3 | greedy | 7.9 % | 4.5 % | 0, 0.07 | 64.8 % | 10.1 % | 5.3 % | Frost Lance 58.7 % | 218 / 2387 | 7 |
| **a14 at 4 (built)** | greedy | 4.6 % | 1.7 % | 0, 0.02 | 64.3 % | 5.7 % | 2.3 % | Frost Lance 59.1 % | 142 / 1958 | 7 |
| base | onebutton | 35.8 % | 10.8 % | 1, 0.81 | 54.1 % | 65.9 % | 5.5 % | Ember Bolt 100 % | 1243 / 1896 | 6 |
| a14 at 3 | onebutton | 39.9 % | 43.9 % | 1, 0.92 | 53.4 % | 83.2 % | 19.6 % | Ember Bolt 100 % | 1767 / 3811 | 6 |
| **a14 at 4 (built)** | onebutton | 39.3 % | 32.3 % | 1, 0.96 | 53.2 % | 81.5 % | 14.3 % | Ember Bolt 100 % | 1645 / 3358 | 6 |
| Target | | <= 12 % each class cell | <= 12 % each cell; greedy >= 3 % | >= 1 (planner, greedy) | >= 50 % | 50-80 % | >= 25 % | <= 75 % | | |

DM4 per class and hero cell (runs dying in zones 1-2; the ceiling is 12 % in each cell, DEMO_CLASS_SPREAD 8 pp):

| Arm, bot | Rogue h1-2 | Rogue h3-4 | Rogue h5-7 | Mage h1-2 | Mage h3-4 | Mage h5-7 | Hunter h1-2 | Hunter h3-4 | Hunter h5-7 |
|---|---|---|---|---|---|---|---|---|---|
| base, planner | 2.4 % | 0.0 % | 0.0 % | 2.3 % | 0.0 % | 0.0 % | 6.5 % | 1.4 % | 0.0 % |
| a14 at 3, planner | 2.4 % | 1.5 % | 0.0 % | 18.6 % | **24.3 %** | 0.0 % | 6.5 % | 0.0 % | 0.0 % |
| **a14 at 4, planner** | 4.8 % | 0.0 % | 0.0 % | 2.3 % | 9.1 % | 0.0 % | 6.5 % | 0.0 % | 0.0 % |
| base, greedy | 0.0 % | 1.3 % | 0.0 % | 0.0 % | 0.0 % | 0.0 % | 2.5 % | 0.0 % | 0.0 % |
| a14 at 3, greedy | 7.5 % | 7.2 % | 0.0 % | 11.3 % | **16.9 %** | 4.3 % | 5.1 % | 1.3 % | 0.8 % |
| **a14 at 4, greedy** | 2.5 % | 2.6 % | 0.0 % | 6.3 % | 9.1 % | 0.0 % | 5.1 % | 1.3 % | 0.0 % |

The class spread at hero 3-4 is 9.1 pp for the planner (Mage 9.1 %, the others 0 %) and 7.8 pp for greedy, against DEMO_CLASS_SPREAD 8 pp.

## Readings
1. **The bots answer the Deathblow.** In the base arm the planner and greedy land none of 2 889 Deathblows (the opener stops the one Deathblow a fight has). With A2 they land 6.2 % (planner) and 7.3 % (greedy): the opener stops the first, an interrupt (Throat Jab, Rime Burst, Muzzle Shot) the second, and the third lands only in long fights. Danger reaches them only through a landed Deathblow.
2. **Danger sits in long fights, at hero 3-4.** Most deaths are dungeon bosses at hero 3-4 (planner at 4: 7 of 12 deaths; at 3: 24 of 31). At hero 5-7 special fights last a median 7-9 rounds, the hero's lowest health in them has a median of 95-97 %, and almost no run falls under half (0-3 %). That is the zone lag of D180 at work: the floor makes a landed Deathblow cost 40 %, but at hero 5-7 the fight ends before the answers run out.
3. **The Mage is the weak class in a long special fight.** At 3, the Mage's dungeon boss fights at hero 3-4 killed him in 23 of 50 (planner): a median 14 rounds, five Deathblows, two of them landed (40 % each, then EMPOWERED and MAIMED), one mid-fight answer (Rime Burst, cooldown 6, on a hit roll). The Rogue lost 1 of 26 such fights and the Hunter none of 27. At 4 the Mage has a fourth fewer Deathblows to stop in the same fight.
4. **DM13 is a human pattern the bots do not show.** The bots' Mage already spreads his damage (Frost Lance 57-59 %, Ember Bolt second) in both arms; the testers' 92-97 % Ember Bolt share comes from pressing one key, which the one-button bot does by construction (100 %). B2's Thawfire is the design's lever for the human pattern; the sim cannot show it with these bots.
5. **The floor's reading.** The floor is set on the Deathblow's plain estimate, before the enemy's own damage modifiers, so a stopped Deathblow (STAGGERED -30 %) makes the next one smaller and a landed one (EMPOWERED +100 %) makes it larger. The other reading, the floor on the estimate with the modifiers, keeps every Deathblow at 40 % whatever was stopped before; measured as a scratch arm it was deadlier for the Mage (planner at 3: 32.9 % against 24.3 % at hero 3-4; greedy at 4: 11.7 % against 9.1 %) and gives a stop no lasting reward. Built: the plain reading (open question 1 of the hand-off).

## What I changed
| Constant | Design | Built | Why |
|---|---|---|---|
| DEATHBLOW_REPEAT_TURNS | 3 | **4** | DM4: the Mage at hero 3-4 died in 24.3 % (planner) and 16.9 % (greedy) of runs at 3, over the 12 % ceiling; 4 is the design's named lever (section 9) and brings the worst cell to 9.1 %. The return turns are 6, 10, 14 instead of 5, 8, 11. |

No other constant was changed. DEATHBLOW_FLOOR, DEATHBLOW_REPEAT_HERO and DEMO_RARE_MIN_STEPS have no range in the design, so they stay at their values.

## What the design does next
- DM8, DM10, DM11 and DM4's floor are missed with A1-A4 alone. The design's rule (2 A2 and A5): when A1-A2 miss DM8-DM10, A5 (special enemies at least at power level P - SPECIAL_LAG_MAX) is the lever, and it is the owner's call (question 4; default no). A5 is not built, so there is no A5 arm here; a sim-only A5 arm is about 0.25 session.
- The Mage cell sits at 9.1 % with a 9.1 pp class spread for the planner: if A5 or a later part adds danger, the Mage's dungeon boss fights at hero 3-4 are the first to watch. B2's Thawfire and B1's Hushbell add answers there.
- DM12 (the finale) is measured when part C is built; DM1 (minutes to the cap) in the full pass after B and C.

## A4 and the first run
- Zone 1 at hero 1-2, 200 seeds: rares on ring 2 (2 steps from the hub) 63 -> 0; rares on ring 3 stay (56; 51 of 200 runs still have one). At hero 3 nothing changes. Every zone 1 node is at most 3 steps from the hub (a node's ring is its step count), so "within 3 steps" read as "3 or fewer" would take every rare out of zone 1 at hero 1-2; built as "fewer than DEMO_RARE_MIN_STEPS (3)", which keeps the design's "further out, rares stay" (open question 2 of the hand-off).
- The guided first run: outcomes and lowest health unchanged within noise for planner and greedy (deaths 5 and 2 of 120 base, 6 and 2 after); one-button 36 -> 38 deaths of 120.

## Limits
- One seed set (40 campaigns per class and bot). Cell sizes: 42-80 runs at hero 1-2, 61-97 at hero 3-4, 117-176 at hero 5-7 per class; a 9.1 % cell is 6-7 deaths.
- Bots are not players: the planner and greedy never forget an answer, and the one-button bot never answers. Blind round 6 is the human check.
