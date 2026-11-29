# Blind tester: Skipper on the demo (MD D.7, round 4)

Date: 2026-11-29. Tester: fresh agent, Fable, medium effort, no repo or docs access. Build demo.html 236e2b1 (round 3 fixes), 1366x768. Persona: 22-year-old who skips text, clicks fast, autoplay and Speedrun at once; Rogue, guided run off. About 355 actions, 3 runs. Run 1 and early run 2 (s0001-s0128) from the tester's notes. Screenshots were in the tester's folder outside the repo.

Status: feedback. Lead triage in BACKLOG 2026-11-29.

## Runs

| Run | Level | Ended |
|---|---|---|
| 1 | 1 -> 1 | died to the first elite of zone 1 on autoplay at level 1 (s0045-s0051) |
| 2 | 1 -> 2 | demo end: Bell rung in the Dimming, won the Deadly fight at 50/210, 3 fights in zone 2, Road (s0130-s0212) |
| 3 | 2 -> 3 | demo end: 2 elites, 2 contracts, 3 quests, never in danger (s0219-s0354) |

Reached the demo end without help twice; the header guided well ("Demo end: 1 of 3 fights won here", "leave by the nearest Road, marked on the map (two steps away)").

## Slowed down / skipping hurt

- Hint popup on first set-out (s0017, s0018).
- Two confirmations per stop: a second Set out at every hub; Accept/Engage, then Loot, then the reward: 3 Space presses per quest (s0180, s0182).
- The Bell fight in the Dimming turns autoplay off and speed to 1x; the warning is buried in the confirm text (s0130-s0135).
- Run 1: walked into an elite at level 1 on autoplay and died; "Threat: High" in a panel skipped through.
- Wandered into the Dimming in zone 1; INFERNAL; arrived in zone 2 with 3 overspent (s0141).
- "Equip now" shown on items that are not upgrades; replaced level 3 trousers with level 2 Waders (s0308, s0313).
- A rest node rests automatically for 4 tolls at 410/445 HP (s0338).
- Bags 16/16: the Space button disappears from the reward panel and items are left behind with no warning before (s0328, s0331, s0336).
- Backtracking through cleared nodes one click at a time, each costing tolls (s0093-s0102).

## Kept

Clear: level, spell ranks, Legacy unlocks; gear, gold, potions lost (end-screen box; class select "up to level 7 in the demo", "Level 1 -> 2"; camp "Since last run: +1 level, +70 health"). Bought Packed Satchel. "Talents" never seen.

## Wrong, broken or confusing

- End screen "Fights won while Burning or Infernal: 0" after a fight won under "INFERNAL · You stand in the Dimming" (s0354, s0348).
- The top bar's vocabularies (tolls to spare, Calm-Infernal, the Furnace, the Dimming, counts as, Set by your tolls, Raised by the Dimming nearby) never related; Calm with 10 to spare to BURNING after one fight (s0341-s0346).
- Contract reward with full bags: the choose-1-of-3 screen never appeared; one item landed in Items waiting (s0328-s0331; normal case s0254).
- Contract offered "Take for 2 camp points (you have 0)" with no way to get camp points mid-run (s0141, s0285).
- "Waiting: 2 ranks" on the trainer row (s0141).
- Speed label "1x" with autoplay on right after pressing V twice in the Bell fight (s0135).
- "Not enough gold" toast easy to miss above the vendor (s0161).
- A trainer node with nothing to learn still cost the visit (s0201).
- The same pendant from a chest and then as a quest reward in one zone (s0299, s0319).

## Wording

- Repeated: quest "Stilts and Snares" and "The racks hold fish again." identical in runs 2 and 3; "N junk item(s) sold" on nearly every loot panel.
- Unclear: "Zone 2 gives you 20 tolls, less the 3 you overspent: 17 to spare."; "This place counts as Calm"; "Set by your tolls"; "Per zone: above 0 overspent, below 0 to spare"; "First-run welcome, part 2 of 3"; "Expires when you leave this zone" with no subject; "Later: 1 contract (zone 2) · L".
- Machine-written: the end-screen heat paragraph; "Score adds up the item's stats, weighted for your class. Higher is better."; "Stilt Haven has work on the board: Beat the reedfolk at 2 marked places, most of them in Rotplank Causeway."; stacked-affix item names ("Hedge Dagger of Hard Roads", "Potent Reedsoles").

## Scores

Clarity 5/10. Another run now: no (same two zones and quest, autoplay won everything, nothing new to aim for but percentages). Again tomorrow: 4/10, maybe once for another class.

## Top 3 changes (tester)

1. One name, one number and one sentence for the time pressure; the end-screen Furnace graph cut to one line.
2. Protect fast players: elites above your level red on the map; ask before a 4-toll rest at near-full health; Equip now only on upgrades; warn before bags fill; the Bell fight does not switch autoplay off (or says so in a large banner).
3. Fewer confirmations and more variety: one panel for loot and reward, no second Set out, one-click travel to a cleared node, no identical quest and text in back-to-back runs.
