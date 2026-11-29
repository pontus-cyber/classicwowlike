# Blind tester: Returning player on the demo (MD D.7, round 4)

Date: 2026-11-29. Tester: fresh agent, Fable, high effort, no repo or docs access. Build demo.html 236e2b1, 1366x768. Persona: 32-year-old roguelike player who plays for what carries over; Hunter "Mira". About 400 actions, two full runs and the start of a third. Run 1 zone 1 details (before s0200) from the tester's memory. Autoplay at 4x from late run 1, INSTANT in run 2. Screenshots were in the tester's folder outside the repo.

Status: feedback. Lead triage in BACKLOG 2026-11-29.

## Runs

| Run | Level | Ended | Earned |
|---|---|---|---|
| 1 | 1 -> 2 | demo end by the Bell in zone 2 after a forced Dimming fight against two level 3 enemies; 14 fights, 46 tolls, 5 potions, no deaths | 81 (welcome part 1 of 3: 30); bought Packed Satchel |
| 2 | 2 -> 3 | demo end by a Road in zone 2; 8 fights, 27 tolls, a dungeon and boss cleared, 1 of 2 contracts, no deaths | 75 (welcome part 2: 20); bought Quartermaster; 36 left |
| 3 | 3 -> | stopped at the first hub | |

Reached the demo end both times without help. The end screen is "a good end screen for my persona": Kept / Left behind, itemised Legacy, next unlock and price, three buttons.

## Between runs

- Packed Satchel worth it (3 potions, drunk on the dungeon boss); Quartermaster worth it (12 camp points: all three contracts plus supplies); stat entries weak for the price next to a level-up's +55-83 health.
- Next run clearly stronger: run 2 start level 2, 205 health, 3 potions, 10 camp points and a board, "Since last run: +1 level, +55 health"; run 3 start level 3, 288 health, 4 spells on the bar, 5 potions, 3 contracts; run 2 cleared a dungeon and boss on full autoplay; 8 fights against 14 for similar XP. Caution: zones still scale (zone 2 "1-2" then "2-3"), so the felt strength is mostly hero level; Legacy unlocks are "a thin layer on top".

## Wrong, broken or confusing

- With 24 tolls to spare, the dungeon tooltip said "Costs 5 tolls" and "after this the Furnace turns Burning"; on entry BURNING · Raised by the Dimming nearby, and the tolls figure vanished (s0347, s0349).
- One step later Burning dropped to Smouldering after another toll was spent; heat falling as you spend reads as a bug (s0373).
- Header BURNING then INFERNAL with "Entered while Calm: this place still counts as Calm"; the end screen said "Fights won while Burning or Infernal: 0" and "13 tolls to spare in the last zone" (s0349, s0380, s0384).
- The exit Road node is also a Rest node; the tooltip mixes rest, the demo leave line, Click to enter and Pass through; neither ends the run until "Take the Road" (s0375, s0380).
- "Demo end reached: leave by the nearest Road, marked on the map (two steps away)" but no route drawn; the Road says "Not next to you" (s0367, s0369).
- "Pass through" still triggered a fight because the place had dimmed (s0377).
- On INSTANT the dungeon boss fight with a Deathblow resolved unseen; potions 3 -> 0 with no notice; the Dimming Bell fight pauses autoplay but the boss does not (s0362, s0244).
- Trainer listed at 1 toll; tolls did not change on training; the toll was taken earlier on taking the hub contract, which showed only a camp-point cost (s0333).
- A contract pin on an Unknown, Not next to you place; clicking a nearby quest node did nothing, no message (s0295, s0297).
- The same gloves dropped right after being taken as a quest reward (s0355).
- Both quest rewards "Not an upgrade", several times (s0291).
- "Press on" moves and becomes "Face the boss" on the second break; a click at the old place hits nothing (s0360).
- The first-unlock hint covers the Deeper Pockets row (s0263).
- A zone 2 contract needing 2 places is easy to strand when the demo end triggers at 3 wins (s0384).

## Wording

- Unclear: "Raised by the Dimming nearby"; "Tag colour: after this the Furnace turns Burning"; the counts-as lines under the bar on every screen; "Unknown: not seen yet. Its ring ..."; "Per zone: above 0 overspent, below 0 to spare"; "The Dimming caught you once (Infernal where it stands). Hover a point for its tolls."; "First-run welcome, part 2 of 3" on a second run; "It is your only charge this run".
- Repeated: the demo leave line in the Road tooltip, Bell tooltip and confirm box; near-identical quest thanks lines; stacked-prefix item names.
- Reads well: "Since last run: +1 level, +83 health, new spells Mark Prey and Mend Companion"; the Kept / Left behind box.

## Scores

Clarity 6/10. Another run now: yes (36 points, next unlock 14-34 away, three contracts, welcome part 3 waiting). Again tomorrow: 6/10 (cap 7 and 7 unlocks: the bottom of the meta in three or four runs; INSTANT runs play themselves). What it kept, in one sentence: yes.

## Top 3 changes (tester)

1. Make the Furnace, tolls and Dimming readable: one line saying the state and why, the same state in the header and the scoring, the arithmetic in a tooltip; fix or explain Burning -> Smouldering.
2. Make the demo exit obvious: draw the route to the nearest Road, keep one clear "End the demo run" button, separate Rest from Road, do not strand marked contracts at the demo end.
3. More pull in the hall and safer autoplay: stronger or more unlocks; pause autoplay and INSTANT for dungeon bosses and Deathblows; show potion use.
