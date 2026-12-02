# Art overhaul: Lantern Gouache, full pass before the demo (MD D.4)

Status: approved direction (owner 2026-12-02 13:13, D184); this plan is the Lead's, draft until the owner comments.

Owner words: "how do we do a complete graphics overhaul later? preferrably make it as good as we possibly can with animations and special designed icons etc", "to maximize the effects of the demo", "yes. lets do this and dig in so we can complete it" [stated, 2026-12-02].

## 1. Goal

Every screen a demo player sees (guided first run, camp, zones 1-2, their dungeons and hub, the demo end) is drawn in the Lantern Gouache direction (D120, docs/art/README.md, proof slice docs/art/proof-slice-2026-11-25.md), with designed icons, animated actors and strong hit and loot feedback. Zones 3-6 follow after the demo ships (stage A8).

## 2. Fixed rules

- Direction A, Lantern Gouache; dark HUD panels kept (D129); red only for danger (D120); readability rules R1-R9 in docs/art/README.md 6 are the acceptance bar for every stage.
- Proof-slice defaults taken as the owner's answers: smooth motion (shading in the vector drawing, no stepped sprites), lit edge and grain as shown, hatched paper map with a compass rose, no B or C slice.
- Everything is drawn in code (canvas, SVG, CSS) inside the single game.html. No image files from outside, no fonts downloaded, no paid tools or services. Every shape and name is original.
- The old look stays behind `?art=current` until A7 signs off; then Lantern becomes the default and the demo build uses it.
- Gameplay, rules, sim and content are not touched. Only src/ui, tokens.css and docs/art.
- Each stage ends with side-by-side screenshots in docs/art/overhaul/ and a hand-off; the Lead sends the owner a picture set at the end of each stage, and the owner can steer at any point (D121).

## 3. Stages

Sessions are UI engineer slots [inference from the proof slice, section 7].

| # | Stage | Done when | Sessions |
|---|---|---|---|
| A0 | Style guide and paint performance | docs/art/style-guide.md (palette tokens, light rule, outline and edge rule, icon grid and line weight, motion timings and easing, VFX colour per school, do and do not sheet) approved by the Lead; actor shading moved into the vector drawing; R9 passes while a round plays (median +2 ms or less, no first-paint spikes over 16 ms) | 1 |
| A1 | Icons | One designed icon set on a shared grid for every ability, item slot and quality, consumable, buff, debuff and status, currency, quest and contract type, map node, and HUD button used in the demo; a contact sheet in docs/art/overhaul/icons.png; readable at 24 px and 48 px; R1 and R3 pass | 1.5 |
| A2 | Actors and animation | Every zone 1-2 hero, pet, normal, elite, rare, dungeon trash, both dungeon bosses and the NPCs drawn in Lantern; each has idle, move, attack, cast, hit, death; portraits drawn as portraits; R6 passes in greyscale | 2 |
| A3 | Scenes | Zone 1-2 backdrops polished, both dungeon interiors, the hub, the camp re-laid so the hero is not covered, the demo-end screen, the class select and title screens | 1 |
| A4 | UI frames and map | Panels, windows, tooltips, bars, reward panel, Furnace strip off red, character sheet figure, map node states by line and colour (R7), the Engage panel no longer covering the hero | 1 |
| A5 | Motion and feedback | Spell effects per school, hit flash and knockback, damage and heal numbers with crit treatment, Deathblow wind-up, loot drop and rarity glints, level-up, quest complete, screen transitions, light screen shake on crits and kills; all off with the existing reduced-motion setting | 1.5 |
| A6 | QA | R1-R9 checks, browser matrix at 1366x768 and 1920x1080, frame time, demo-campaign and ui-regress pass with Lantern as default, no console errors | 0.5 |
| A7 | Owner review and default switch | Owner sees the full picture set and plays; Lantern becomes the default in game.html and demo.html | owner |
| A8 | Whole game (after the demo) | Zones 3-6, the Sunken Observatory, end boss and shards in the same style | 3-4 |

Total before the demo: about 8.5 sessions of one UI slot. A1 and A3 can run beside A2 in a second slot once A0 is done, which brings it to about 5 session slots of calendar time [inference].

## 4. Order and slots

A0 first, alone (everything depends on the style guide and the drawing method). Then two slots in parallel: slot 1 runs A2 then A5; slot 2 runs A1, A3, A4. A6 when both finish. Blind round 5 fixes share these slots; the Lead weighs them each session (D53).
