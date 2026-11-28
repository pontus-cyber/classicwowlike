# Blind tester: Returning player on the demo (MD D.7, round 3)

Date: 2026-11-28. Tester: fresh agent, Fable, high effort, no repo or docs access. Build demo.html 862f791 (zone lag D180, danger cue, round 2 fixes), 1366x768. Persona: 32-year-old roguelike player who plays for what carries over; Hunter "Wren" with Ridgewolf. About 400 actions, two full runs and the start camp of a third. Run 1 zone 1 findings are from the tester's notes (screenshot numbers approximate); from s0205 on they were checked against the image. Screenshots were in the tester's folder outside the repo and have been deleted for disk space.

Status: feedback. Lead triage in BACKLOG 2026-11-28.

## Runs

| Run | Level | Ended | Earned |
|---|---|---|---|
| 1 | 1 -> 2 | demo end: zone 1 cleared with the boss, Road, 3 fights won in zone 2, left by the Bell; 12 fights, 7 quests, 45 tolls, 1 potion | 110 Legacy (level 20, zones 20, elite 3, quests 7, welcome 60) |
| 2 | 2 -> 3 | demo end: skipped the zone 1 boss, Bell to zone 2, 3 fights (one elite), Road; 8 fights, 4 quests, 32 tolls, 0 potions | 50 Legacy (level 20, zones 20, elites 6, quests 4) |
| 3 | 3 -> | stopped at the start camp; 3 contracts offered | |

No deaths; never below about 75 % health. Reached the demo end both times without help: the map counts down ("Demo end: 2 of 3 fights won here", then "Demo end reached: leave by a Road or the Bell") and gates read "End of the demo". The Kept / Left behind box is "the best thing on the screen for my persona".

## Between runs

- Bought Packed Satchel and Cartographer (110). Cartographer visibly worth it (all regions and the dungeon shown from the first step; freed camp points). Packed Satchel not felt (ended run 2 with 5 potions, 0 used). Stat entries (+2 %, +3 %) would not be noticed. Deeper Pockets solves a problem no longer there (junk auto-sells).
- Run 2 felt stronger mostly from level: start health 205 at level 2; damage taken 155 vs 266; a zone 2 elite with a Deathblow went down on autoplay at 325/328. But zones still match the level ("The zone matches your level"), and run 2 paid 50 against 110 because the 60 welcome was gone: "Second run pays less than half of the first. That is the wrong direction for a returning player."

## Wrong, broken or confusing

1. "Take the Road" shows as a red primary button on a gate before 3 wins; it would end the run early (s0378, s0380).
2. "Demo end reached: leave by a Road or the Bell" with no button when the Bell charge is spent; run 1 showed an "End the demo run" button in the same state (s0390, s0220).
3. One step (1 toll, 11 to spare, Calm) flipped the Furnace to "BURNING · Raised by the Dimming nearby" and the tolls figure vanished; the end chart still counted "8 tolls to spare" (s0393, s0308, s0313).
4. The Bell confirm says "Costs 2 tolls" with "3 tolls overspent" on the bar; no visible consequence of overspending in two runs (s0222).
5. Hunter weapon upgrades are knives and a cutlass while the hero shoots a bow; the Worn Shortbow is sold; a Runed Hazel Rod drops as a Hunter weapon (s0343, s0289, s0264).
6. "Upgrade (+0 score)" recommended; "As good overall as what you wear" (s0207, s0340).
7. "Weaker than Boarhide Quiver" on an item also called Boarhide Quiver (s0334).
8. "Not enough gold" one copper short with no unaffordable mark before the click (s0347).
9. Loot panel XP and log XP differ (fight and quest XP never summed) (s0366, s0205).
10. Level 3 "New spell: learn it at a trainer"; the visited trainer node said Done and did nothing (s0315, s0317, s0300).
11. Clicking a seen but non-adjacent node does nothing, with no message (s0295).
12. The danger cue on dungeons ("Autoplay lost 3 of 5 tries here") scared the tester off both dungeons: "Dungeons cleared 0" (s0256).
13. Second end screen: the Furnace chart runs into the button row (s0397).
14. A contract expired with its second place already Dimmed (s0325).
15. "Learned Mend Companion" toast overlaps the Trainer panel title (s0330).
16. Same hero skips the Legacy hall although an unlock was ready; run 3 started with 50 unspent (s0399).

## Wording

- "The zone matches your level, so its levels change from run to run." on every hub and map; repeated and discouraging.
- Meter phrasings: "Set by your tolls", "tolls to spare", "tolls overspent", "Entered while Calm: ...", "This place counts as Smouldering", "Raised by the Dimming nearby": none says what a state does.
- Spec-like: "Per zone: above 0 overspent, below 0 to spare"; "Unknown: not seen yet. Its ring (how far it is from the hub) gives its level range."; "Seen from afar: its type only."
- Repeated: "Score adds up the item's stats, weighted for your class. Higher is better." on every item; "2 junk items sold · at the vendor's price" on nearly every loot panel; three lines for one Legacy message on the end screen; the Legacy hint after two purchases.
- "Has a Deathblow: one huge hit you must stop." while autoplay handled it every time.
- Quest sign-offs flat and interchangeable.

## Scores

Clarity 6/10. Another run now: yes (level 3, two new spells, 50 points, three contracts). Again tomorrow: 5/10 (runs never threatened, run 2 paid half, remaining unlocks +2-3 %; the pull is the cap and the dungeons). What the demo kept, in one sentence: yes.

## Top 3 changes (tester)

1. Make the hall worth returning for: stat entries felt in the first fight, more ranks, and run 2 must not pay less than half of run 1 (spread the welcome, or pay for depth: boss, dungeon, contracts).
2. Give the Furnace and the Dimming a visible consequence or cut their UI back; one line on what Smouldering/Burning does; no jump from 11 to spare to Burning unexplained.
3. Fix the demo exits: no primary "Take the Road" before 3 wins; with no Bell charge, mark the nearest gate or keep "End the demo run"; Same hero goes through the hall when an unlock is affordable.
