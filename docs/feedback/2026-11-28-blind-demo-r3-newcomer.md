# Blind tester: Newcomer on the demo (MD D.7, round 3)

Date: 2026-11-28. Tester: fresh agent, Fable, high effort, no repo or docs access. Build demo.html 862f791, 1366x768. Persona: 27-year-old indie player, new to the game, reads hints, skips long text; Mage "Nim". About 330 real inputs; run 2 was cut off mid-fight when the harness hit its 30-minute limit, and the restart opened a blank profile. Screenshots were in the tester's folder outside the repo.

Status: feedback. Lead triage in BACKLOG 2026-11-28.

## Runs

| Run | Level | Fights | Ended |
|---|---|---|---|
| 1 (guided) | 1 -> 2 | 16 won, 1 fled, no deaths | demo end: zone 1 cleared (5 quests, Gorrak), Road, fled a Dimming fight at 30/219, Take the Road (s0353-s0361) |
| 2 | 2 -> 3 | 9 won, no deaths | cut off in round 3 of the Bell exit fight against a level 5 Stonewall Sentinel and Furrow Boar (s0535) |

Reached the demo end without help, carried by three hints: "Face Gorrak first: the Roads open once his fight is over", "On a Road: take it to the next zone", "Demo end reached: leave by a Road or the Bell". End screen: 110 Legacy (60 first-run welcome); Ember Bolt 1 704 of 1 761 damage; the Furnace chart "meant nothing to me".

## First 10 minutes

- Clear: camp supplies and "Camp points you do not spend are lost"; hub costs; lit next places and "Costs N tolls"; the opener panel and enemy intents ("the best part"); loot with Upgrade and Equip now; a bow plainly "Not an upgrade: Intellect is the Mage's main stat"; Low health and LETHAL prompts.
- Confusing: the top bar ("CALM · 20 tolls to spare · Set by your tolls", two markers, no legend; first hint cut off "...but the Dimming spreads ..."); BURNING after two quests with tolls to spare (s0079); an ambush into two level 2 enemies under "INFERNAL · You stand in the Dimming" with no dialog, at level 1 and 75/142 health (s0106); 30 of 31 places Dimmed on leaving zone 1, read as having played badly (s0226); too many terms (tolls, Furnace, Dimming, Bellwrights, Homeward Bell, camp points, Legacy points, rested, contracts); fights were pressing 1 until things died.

## Carried over and run 2

Kept level, spell ranks (Rank 2), Packed Satchel and Cartographer. Start health 142 -> 209; potions 2 -> 3 with the free first potion; camp 5 -> 10 points and a contract board; regions and dungeon shown. In fights "barely stronger": the first boar died to the same two Ember Bolts (level 1 44 hp vs level 2 56 hp). Faster pace: level 3 on the fifth fight of run 2. Still two spells: Arcane Ward needs level 3 and a trainer visit, never reached.

## Wrong, broken or confusing

1. Title screen "from run to.run" (s0372) (reported in three rounds).
2. End-screen Furnace text cut off (s0361).
3. Legacy hall hint bubble covers the Edge Buy button and the Deeper Pockets row; its text is cut (s0363).
4. "SPACE OR CLICK: SKIP THIS HIT" overlaps the Autoplay and Speed controls (s0177, s0456).
5. Map: "2 foes" tag hidden under a flag; region names behind nodes (s0394).
6. Trainer list cut mid-row (s0234).
7. Contract lost without notice: its place was already Dimmed; tracker stayed at 0 / 1; only the Bell dialog said it "will expire" (s0463, s0527).
8. "INFERNAL · You stand in the Dimming" with "Entered while Burning: this place still counts as Burning" (s0450, s0484).
9. Two exits side by side, three names: "Take the Road", "End the demo run" (the Homeward Bell), and zone 1's "Ring the Bell: next zone (1 left)" (s0313, s0335).
10. Inn tooltip "+2 for a fight in the Dimming" (s0441).
11. Bell exit fight steep: two level 5 enemies at hero 3 rated only "Threat: High"; in run 1 the same at hero 2 was "Deadly" (s0527, s0529, s0335).
12. One-button combat: Ember Bolt 97 % of damage (s0361).
13. "Legacy points buy lasting unlocks" hint after all points were spent (s0369).

## Wording

- Repeated: "The zone matches your level, so its levels change from run to run." on the hub and every map; the quest description on every quest; the Dimmed line on every dark node; the demo leave line twice on one screen and on the node; the toll split in tooltip and dialog side by side.
- Unclear or machine-sounding: "Tag colour: after this the Furnace turns Infernal."; "Set by your tolls", "This place counts as Calm"; "Unknown: not seen yet. Its ring ..."; "Remembered: seen before, out of sight now."; "Per zone: above 0 overspent, below 0 to spare"; debug-like log lines ("Bramble Herbalist: Mend -> Strike (no wounded ally).", "Furrow Boar: Frenzy stopped (frozen)."); generated item names; a quest tooltip stacking five rules.

## Scores

Clarity 6/10. Another run now: yes, weak (contract board, more camp points, one trainer visit from a new spell; enemies level with the hero). Again tomorrow: 5/10, probably not unless a third spell comes sooner. What the demo kept: yes.

## Top 3 changes (tester)

1. A third Mage button early (Arcane Ward in zone 1 of run 1, or a trainer reachable without Dimmed ground).
2. Make the Furnace and the Dimming readable: one bar with a legend, the Dimming further away on the guided run, a warning before any Dimming ambush as the Bell has, a notice when a contract target is swallowed.
3. Run 2 stronger in the first fight: the first ring a level below, or a "last run vs this run" line at camp; fix the overlaps and the "to.run" typo.

Operational: start the harness with a longer background timeout (the 30-minute default cut the session).
