# Demo build (MD, task D.1)

Owner: Lead Game Designer, 2026-11-25. Status: **draft for the owner**. Scope from D170 (itself draft until the owner agrees). Nothing here is built. Every number is a named constant in section 10. Every player-facing line in this spec is a draft for D.5 (the owner approves every line and name).
Audience: Lead, Core Gameplay Engineer, UI/UX Engineer, Simulation & Balance Engineer, Content Designer, QA.

Sources: the owner's goal [stated: docs/OWNER.md 2026-11-25 14:18, "we need to work towards getting a demo out"]; the scope [source: docs/DECISIONS.md D170; docs/MILESTONES.md MD]; the demo target "zones 1-2 playable by a stranger without help" [source: D151]; the guided first run [source: docs/specs/m3-onboarding.md 2-4]; Legacy and Economy v2 with hall v3d [source: docs/specs/legacy.md 1, 2.1, 4.1, 4.7; D159-D169]; the text rules [source: D150, docs/feedback/2026-11-14-blind-wording.md]; the blind panel findings [source: docs/feedback/2026-11-14-* to 2026-11-20-*]; the build tool [source: tools/build.mjs]; the URL switches and the Dev menu [source: src/ui/engine-bridge.js, src/ui/dev-menu.js, src/ui/settings.js].

---

## 0. The demo in six lines
1. A new player gets the guided first run, then plays zones 1-2 (Amberfold Downs, Greywater Fens) as often as he likes, on any of the three classes, with Legacy on.
2. Leaving zone 2 (a Road or the Bell) ends the run with the **demo-end screen**: what this run did, what is kept, one plain line that the full game goes on. Then the next run.
3. Heroes keep level, XP, spells, talents and Legacy unlocks across demo runs, as in the full game. The hero stops at level HERO_MAX_DEMO (7).
4. The Legacy hall sells seven entries, rank I only: the ones a player feels in zones 1-2.
5. One build switch makes the demo: no URL switches, no Dev menu, no seed field, nothing that links out or asks for an account.
6. A good player reaches level 7 in about 75-80 minutes over six runs; a slower player stops before it [inference, section 3.1; to be measured, DM1].

---

## 1. The cut line

### 1.1 What a player can reach
| Part | In the demo | Note |
|---|---|---|
| Hero select, three classes (Rogue, Mage, Hunter) | yes | every hero is a Legacy hero (legacy.md 1.1) |
| Start camp (lean first run, then the board) | yes | board limited to zones 1-2 (4.3) |
| Zone 1 (guided on the first run, TUTORIAL_SEED; random later) | yes | m3-onboarding.md 2 unchanged |
| Zone 1 dungeon (the Harrow Cellars), elites, rares, Gorrak | yes | |
| Zone 2 with its hub, dungeon, elites, rares, hub contract | yes | |
| Roads and the Homeward Bell out of zone 2 | yes, they end the run (1.2) | |
| Zones 3-6, the Camp, Oruvath | **no** | never generated in a demo run |
| Legacy hall | seven entries (3.2) | |
| Level-20 wing (second and third tree, the Armoury), sets, Oaths, Second Breath, Lost Techniques, Stormhawk | **no** | not listed (4.1) |
| Level-60 runs, classic map | **no** | the demo makes every run a Legacy run on the expedition map |

### 1.2 The zone 2 exit (engine)
- In a run with `C.GATES.demo` on, `leaveZone` (src/engine/nodes.js) from zone DEMO_LAST_ZONE (2) runs as today up to its `travel` event: zone 2's held contracts expire, `stats.zonesLeft` + 1 (so the zone line pays LEGACY_PER_ZONE_HERO for zone 2), the Road's name is in the event. Then, in place of `enterZone(s, ev, 3)`: event `demoEnd { zone: 2, by }` and `endRun(s, ev, 'demo')`.
- A Bell rung on a Dimmed node plays its fight first, as today. A death in it is a death (outcome `death`); the run ends at the exit only if the hero lives.
- Outcome `demo` is an ending like any other (engine-api.md 15.3): it pays the run's Legacy lines, writes the hero (`runs` + 1, `wins` unchanged), sets `profile.runs` + 1 (the next run is no longer a lean first run), sets `profile.guide` as today, records the run in the history. The summary carries `demo: { lastZone: 2 }`.
- Zone 3 is never generated, so no Camp, no Oruvath and no zone 3-6 content can show. Nothing else in zones 1-2 changes.

### 1.2a The demo end needs real play in zone 2 (R2-1, draft 2026-11-26)
[source: docs/feedback/2026-11-26-blind-demo-skipper-retest.md run 1 (the zone 2 Bell rung from the hub after two fights, "You made it through", 80 points against 57 for a real clear); docs/feedback/2026-11-26-blind-demo-returning.md (run 3 after six fights); BACKLOG 'Demo blind round 2' R2-1; measures in docs/reports/demo-carryover-2026-11-26.md section 2.]
- **Rule:** a demo run reaches the demo's end only when the hero has won at least DEMO_END_WINS (3) fights in zone DEMO_LAST_ZONE (`state.demoWins`, made at the first such win). Every kind counts: quest, Grind wave, elite, rare, dungeon fight, a contract's fight, a Dimmed encounter (the Bell's own fight in the dark included); a dev tool's fight does not.
- **Why this rule (not "the zone 2 elite beaten"):** fights won are on every map and every route, autoplay wins them, and the player can count them; an elite can be lost to the Dimming, sits on one node the route may not reach, and is the fight that killed autoplay players in both rounds. Three is about half of what a normal zone 2 run wins (median 5-7 for the planner, 3-4 for the sim's hurried player) and rules out the two-minute exit (0 wins). The planner meets it in 99 % of its zone 2 exits, the hurried bot in 84 %, autoplay in every campaign run [report section 2].
- **Leaving early** (a Road, the Bell, or `TRAVEL_ON`, with fewer wins): event `demoEnd { zone, by, wins, need, early: true }`, outcome **`left`** (an ending like any other: the hero is written, `runs` + 1, `profile.runs` + 1, the guide as before). It pays what the run earned: the lines of zone 1 and of the fights, quests and levels; **zone 2's zone line is not paid** (`stats.zonesLeft` does not count it), and **the first-run welcome is not paid**: it stays due (`profile.welcome` false) and is paid by the next run that is not left early. Why: the welcome is a gift to the player who played the first run, and paying 60 on a two-minute skip made the skip the best-paying run of the demo [source: skipper re-test run 1].
- A run that reaches the demo end has outcome `demo` as in 1.2; `demoEnd` carries `wins` and `need`; the summary's `demo` block adds `wins`. A run left early has the summary block `demoLeft { zone, wins, need, welcome }` (welcome: true when the welcome waits) and no `demo` block; with the finale on (1.2c) it adds `finale { boss, opensAt }` and its head reads "The demo ends when you win two fights in Greywater Fens, then beat Gulmar the Lampdrinker. This run won none there." (R5-2c, draft).
- **Map (UI, draft):** in zone 2 the map header shows the progress, "Demo end: 1 of 3 fights won here", then "Demo end reached: leave by a Road or the Bell". The zone 2 Bell's button reads "End the demo run" (a gold button, unlike zone 1's "Ring the Bell: next zone (1 left)"), or "End this run early" (muted red outline) before the three wins. Its question reads "End the demo run?" or "End this run early?". The leave line (1.3) before the three wins: "Leaving now ends this run early. Win two more fights in Greywater Fens to finish the demo; an early leave earns nothing for Greywater Fens."
- **Summary of a run left early (UI, draft):** a plain run end, no demo block: "The run has ended" · "Vex left Greywater Fens early" · "The demo ends after three fights won in Greywater Fens. This run won one there." · when the welcome waits: "Your first-run welcome waits for the next run." Then the summary's lines as on any run end. No "You made it through".
- The full game is unchanged: `state.demoWins` is made only in a demo run (sim/blindahash.mjs on the references 3d009eb and b7a629d: off 200/200, Legacy 180/180 run hashes identical).

### 1.2b The welcome in parts (R3-1, draft 2026-11-29)
[source: docs/feedback/2026-11-28-blind-demo-r3-returning.md ("Second run pays less than half of the first": 110 then 50); BACKLOG 'Demo blind round 3' R3-1; measures in docs/handoffs/design-2026-11-29.md.]
- **Rule:** in a demo run the first-run welcome (LEGACY_WELCOME, 60) is paid in DEMO_WELCOME_PARTS (30, 20, 10): one part by each of the profile's first three runs that are not left early, in order. A run left early (1.2a) pays no part; its part waits for the next run. Deaths and Abandon pay the next part, as they paid the whole welcome before (owner review: whether Abandon should pay it).
- **Why the welcome and not new depth lines:** the play pay of run 1 and of runs 2-4 is about the same (planner 53 against 61-70, greedy 45 against 47-51: about 20 a level, 20 for the two zones, a few for quests and elites); the gap is only the 60 welcome on run 1. Spreading it moves no total (DM6 and the hall-complete run stay where they are) and needs no new line on the summary. Depth lines (dungeon, contract, zone boss) were not needed for the bar and are left as a lever.
- **Profile:** `welcomeParts` (parts paid, 0 when missing); `welcome` turns true with the last part. A profile that already had the whole welcome pays no part. The full game pays LEGACY_WELCOME at once, as before (run hashes identical, handoff).
- **Summary (UI, draft):** the line reads "First-run welcome, part 1 of 3" (and "part 2 of 3", "part 3 of 3"); the full game keeps "First-run welcome". The early-leave line "Your first-run welcome waits for the next run." is unchanged.

### 1.2c The zone 2 finale (R5-2b C; docs/handoffs/design-2026-12-02-r5.md 4 and 12; D188, draft)
[source: the design's section 4 (Gulmoor), renamed clash-free in its section 12: Gulmar the Lampdrinker, Drink the Lamps, Black Undertow, Call the Mudlings; measured in docs/reports/demo-r5-2b-2026-12-03.md.]
- **Switch:** `GATES.finaleDemo` (in DEMO_GATES, off in the full game); a demo run reads it (legacy.js `finaleDemo`). The content names the finale: zone 2's `finale` is `z2_gulmar` (kind `finale`, SCHEMA.md 2.1, 2.3).
- **When (C1):** once the hero has won DEMO_FINALE_OPEN_WINS (2) fights in Greywater Fens (`state.demoWins`), every way out (a Road, the Bell) starts the finale fight first; it costs no toll and no Bell charge when it starts. Before two wins leaving ends the run early as in 1.2a; zone 2's chip reads "Demo end: win 2 fights here, then beat Gulmar the Lampdrinker (1 of 2 won)" and the leave line names both steps (R5-2c, D195 call 7, draft). Its win is a fight won in zone 2 too, so DEMO_END_WINS and the counter stay; the way out the player chose then completes (the Road's TIME_TRAVEL, or the Bell's charge and BELL_CHANNEL_TIME) and the run ends at once at the cut (outcome `demo`; `demoEnd` adds `finale: true`). A death in it is outcome `death`. Fleeing is allowed: the fight ends, the hero stands where he stood, and the next way out starts the fight again (`state.finale.tries`).
- **From hero 5 (R6-3, D201, draft; `finaleLevelDemo`):** a hero at FINALE_LEVEL_FROM_HERO (5) or more meets Gulmar at his power level and the Mudlings FINALE_ADD_LAG (1) below it; below hero 5 the rule of C2 (at most the hero's power level, at the dungeon's levels). FINALE_HP_FIRST, FINALE_HP_ROGUE and the Weir's stagger stay; FINALE_HP_MAGE_HIGH (0.85: × his HP for a Mage under this rule; D205, for the walking Mage's 13.2 % at hero 3-4).
- **Gulmar the Lampdrinker (C2):** the dungeon boss variant (DUNGEON_BOSS_HP_MULT, DUNGEON_BOSS_DMG_MULT, immune to control) at the level of zone 2's dungeon boss in this run (Mawgrim's: the band plus the dungeon offsets, so D180's lag holds), and at most the hero's power level, his adds too (R5-2c, D195 call 1), HP × FINALE_HP_ROGUE (0.65) more when the hero is a Rogue (R5-2c Rogue lever, draft), HP × FINALE_HP_MULT (0.80). His Deathblow is Drink the Lamps (heavy blow, pct 1.9; turn 2, and from hero 3 its return, 3.7 A2), his turn-4 wind-up Black Undertow (cleave all, pct 0.8: a Crushing hit), and at half health, once, Call the Mudlings: two adds from zone 2's add pool at the dungeon's trash level. The Rogue starts it without STEALTH and the engage round's price applies, as in a dungeon boss fight. Reward: an elite's kill XP (FINALE_XP_AS; R5-2c, D195 call 2: was a dungeon boss's) and a dungeon boss's drops, and the Legacy line `finale` (FINALE_LEGACY, 10: "Finale won").
- **The Sunken Weir (C3):** a run that cleared zone 2's dungeon starts him with FINALE_WEIR_STAGGER (1) STAGGERED stack (-30 %; event `preStagger`; the fight log says so). The dungeon's map view carries `weakens` in a finale run (tooltip: "Clearing it weakens the causeway's keeper.").
- **The epilogue (C4):** the demo-end screen of a won finale opens with "The causeway lamps burn again. Past them the road climbs to Highcairn Reach." (zone 3's name from content) and the hero's next step from the engine's summary (`demo.next`: the next hero level, the class spells it teaches, its talent points; "Level 7 brings Smoke Veil and two more talent points."), or at the cap the cap line of 1.4; the full game's line stays. At most DEMO_END_MAX_WORDS words.
- **UI (draft):** zone 2's header names him while he holds the way out ("Gulmar the Lampdrinker holds the causeway out. Beat him to finish the demo."); the Bell reads "Face Gulmar", the leave question "Face Gulmar the Lampdrinker?", the exit tooltips (R5-1 item 8) "both lead to Gulmar the Lampdrinker on the causeway out"; autoplay waits for the player for the whole fight, at 1x, as for a dungeon boss; the fight opens with a banner ("The last fight of the demo"). Until the art draws his figure the UI draws the Mire Brute's at the boss size (content `look`).
- **Lever (applied, R5-2b measure, docs/reports/demo-r5-2b-2026-12-03.md):** FINALE_HP_FIRST (0.80 × his HP in a profile's first run, its `runs` 0): the greedy bot's first-run win rate was 45 %, under FINALE_FIRST_WIN_MIN (85 %); with it 75 %. Not met yet; the next lever is the Lead's (the report's options).

### 1.2d The first ten minutes (R6-4; docs/handoffs/design-2026-12-03-r6.md 4; D201, draft)
- A fresh profile's first run has no start camp (`GATES.firstCampDemo`): the camp's defaults (the Ember of Return, then Field Draughts) are bought for the player and the run starts at zone 1's hub. Camp points and the board come from run 2. [assumption, open with the owner: D152's lean first run keeps no contract in run 1; Gorrak's bounty pays the Cull's reward, so the design's step 12 (the contract card) comes in run 2.]
- The demo counts time in hours (owner question 2, default yes; D203): every time word of the UI comes from one constant (ui-text.js `HEAT_WORDS`, set by `setTimeWords`); map labels read "2 h". The engine's word stays "toll".
- One new term per screen in the guided first run (FIRST_RUN_TERMS_PER_SCREEN 1): the visit and step times wait for fight 3 (or the first spread), the Dimming's panel and marks for its first spread, a map after the hours; no regions in run 1; the Road signs show when the Roads open; fight 1 has no opener panel (the first bar key or A plays the class's strike opener).
- At most FIRST_RUN_CARDS (5) "Got it" cards in run 1 (the Deathblow, the time card, the contract, the Roads, the Legacy hall); every other line is an inline prompt that clears itself, or is dropped (merged, or said by a panel, tooltip or sign).
- The opener panel reads one line per option, at most ENGAGE_LINE_WORDS (8) words, and its title "Round 1 is yours."
- QA: qa/browser/first-run.mjs.

### 1.3 Before the exit: one line
Zone 2's existing zone-leave confirmation (Road and Bell) gets one more line, only in the demo: "Leaving Greywater Fens ends this demo run. You keep your levels and Legacy points." (draft; the zone name from content). It replaces nothing and adds no second dialog.

### 1.4 The demo-end screen (UI)
The run summary of a run with outcome `demo`, with a demo block above the summary's existing lines. Visible text beyond the summary: at most DEMO_END_MAX_WORDS (80) words. Lines (draft):

| Part | Content |
|---|---|
| Heading | "End of the demo" |
| What you did | "You made it through Amberfold Downs and Greywater Fens." (zone names from content), then this run's summary lines as today: level "4 → 5" with the XP bar (legacy.md 4.7 E6.3), fights won, quests, dungeons cleared, elites; the Legacy lines and total |
| So far | "Runs: 4 · Vex, Rogue, level 5 · Maren, Hunter, level 3" (heroes with at least one run) · "Legacy hall: 3 of 7 unlocks" |
| Kept | the E6.3 lines as on every Legacy summary: "Kept: level 5 (was 4) · spells and ranks · talents · Legacy unlocks" and "Left behind: gear, gold, potions and camp points." |
| At the cap only | "Vex has reached level 7, the highest level in the demo." |
| The full game | "The full game goes on past Greywater Fens: four more zones, the Camp and Oruvath." |
| Buttons | "Next run" (primary, to hero select) · "Legacy hall" |

Not on it: links, URLs, store or wishlist words, sign-up, email, social, ratings, a "buy" or "coming soon" date, images loaded from outside the file, the seed, the play-time estimate, Oruvath's strength line. A run that ends by death or Abandon shows the normal summary, with no demo block.

---

## 2. The demo switch and the gates

### 2.1 One switch
- **Build:** `node tools/build.mjs --demo --out demo.html`. The builder sets `DEMO_BUILD = true` in a new one-line module src/build-flags.js (default `false`); nothing else differs between game.html and demo.html.
- **Start-up:** when `DEMO_BUILD` is true, the app calls `R.applyDemo()` once before the profile loads. It sets `C.GATES` to DEMO_GATES (2.2) and nothing can change them afterwards in that page.
- **Tests and the sim:** `R.applyDemo()` (or `setGates(DEMO_GATES)`) gives the same rules headless. The normal build may take `?demo=1` for the team's own checks; the demo build reads **no** URL parameter at all (`legacy`, `dev`, `debug`, `seed`, `classic`, `expedition`, `prep`, `dimming`, `guide`, `mock`, `speed`, `demo`).
- `?legacy=1` is not needed: the demo turns the Legacy switches on itself.

### 2.2 DEMO_GATES
Every switch at its main default, plus four on. One exported constant in src/constants.js; a test checks that `applyDemo()` sets exactly it.

| Switch | Demo | Why |
|---|---|---|
| `legacy` | on | heroes, levels 1-25 scale, Legacy points (D154) |
| `oruvathLegacy` | on | the Legacy class numbers (D157) are read only with it and `legacy` (D158); Oruvath himself is out of reach |
| `economyV2` | on | camp points pay nothing, zone 10, XP against the zone, zones 1-2 lag (D180: about 2 levels per 3 hero levels), hall v3d (D159, D167) |
| `demo` (new) | on | the cut (1.2), the cap (3.1), the hall (3.2), the board (4.3) |
| The Hunter package of D169 (switch named in D.2) | on | Legacy-only class numbers, as `oruvathLegacy` |
| `firstRunLean`, `gorrakBounty`, `guidedHold`, `steadyDim`, `rescueDim`, `gorrakLevel`, `bountyRoad`, `zone2InnerCap`, `z1Dmg`, `rewardPrimary`, `autoEmberFirst`, `boardAcrossRun`, `passStealth`, `sapHold`, `firstMeetWindup`, `rareHpMultZ1` | on (as main) | the guided and lean first run and the D150-D153 fixes |
| `swiftRoad`, `campReroll` | off (as main) | |
| `dangerDemo` (R5-2, D188, draft) | on | the danger and Deathblow naming rules of 3.7 (off in the full game) |
| `finaleDemo` (R5-2b C, D188, draft) | on | the zone 2 finale of 1.2c (off in the full game) |
| `hallDemo` (R5-2b B, D188, draft) | on | the demo hall that changes play of 3.2 and 3.8 (off: the hall before it, DEMO_HALL_R4; off in the full game) |
| `firstCampDemo` (R6-4, D201, draft) | on | a profile's lean first run has no start camp: the camp's defaults (the Ember of Return, then Field Draughts) are bought for the player and the run sets out to zone 1's hub; camp points and the board come from run 2 (off in the full game) |
| `bagsDemo` (R6-6, D201, draft) | on | the vendor's SELL_SPARE also sells old gear, and a chosen reward always reaches the bags (rules.md 4.3, 8.7; off in the full game) |
| `rotationDemo` (R6-2, D201, draft) | on | the rotation of 3.9: Ember Bolt and Keen Shot cool down, Thawfire for every Mage, autoplay's Mage rotation (off in the full game) |
| `finaleLevelDemo` (R6-3, D201, draft) | on | the finale at the hero's power level from hero 5 (1.2c; off in the full game) |
| `fightsDemo` (R7-4, D209, draft) | on | the next spells at hero 2 (3.5) and the lead enemy (3.10) (off in the full game; a level-up's spell placed in autoplay's bar order, design 2.4, is R7-2 Q1, D208, in every demo run) |
| `lootDemo` (R7-5, D209, draft) | on | reward choices at the hero's level, one slot each (4.5) (off in the full game) |
| `dimCostDemo` (R7-8, D209, draft) | on | a Dimmed step costs health, nothing heals there, the places the Dimming takes are named (3.11) (off in the full game) |

When D.2 turns Legacy on by default, DEMO_GATES equals the main defaults plus `demo`, `dangerDemo`, `finaleDemo`, `hallDemo`, `bagsDemo`, `rotationDemo`, `finaleLevelDemo`, `fightsDemo`, `lootDemo` and `dimCostDemo`.

### 2.3 Nothing for developers on screen
In the demo build: no Dev menu (not created; the backquote key does nothing; the Settings toggle for it is not shown), no "Classic map (old)" setting, no mode chip, no Seed field at class select and no Seed row in the summary, no `mock` engine, no debug overlay. Dev runs cannot happen, so every run pays as a real run.

### 2.4 Storage
- The demo stores everything under DEMO_STORAGE_PREFIX (`tbwcr.demo.`): profile, hints, history, settings. A team build opened on the same machine never mixes with it.
- If storage throws or is unavailable (private window, a blocked frame), hero select shows one line: "This browser window cannot save your progress." (draft) and the game plays on without saving.
- Settings gets **Start over** (confirmation: "Start over? Your heroes and Legacy unlocks are deleted.", draft): clears the demo's keys and returns to hero select with a new profile. It replaces the Dev menu's "Reset onboarding" for testers and for a shared computer.

---

## 3. Hero level cap and the hall

### 3.1 Cap: HERO_MAX_DEMO 7
- In a run with `demo` on, `heroCap = HERO_MAX_DEMO` in place of HERO_MAX_LEVEL. At the cap the hero's XP stays at 0 into the next level and further XP is not counted; `heroView` gives `atMax: true, cap: 'demo'`; XP events carry `capped: true` and the UI shows no XP number for them. The level-25 rule (every HERO_XP_AT_MAX XP pays Legacy) does not apply. Every other Legacy line still pays.
- Hero select and the HUD show the full XP bar with "Level 7: the demo's highest" (draft) for a capped hero. The level-up banner to level 7 adds that line once.
- Why 7: every class gets a new spell at level 7 (Smoke Veil, Spellsnap, Snare Trap; legacy.md 1.7) and the first talent points (1 at level 5, 4 at level 7; legacy.md 1.8), so the last level-up of the demo is a visible gain. Level 9 brings the Lost Techniques, which are full-game content.
- Pace behind the number [inference; source: legacy.md 4.7 E4-E5, report legacy-economy-2026-11-19 sections 3 and 6]: a full Legacy run pays about 6 100-6 900 hero XP at hero 1-5 in about 36 pace minutes; zones 1-2 are about a third of its nodes, so a demo run pays about DEMO_RUN_XP (2 000) in 11-13 pace minutes plus about 1-2 minutes at the camp and the hall. The guided first run pays more: hero 2 (1 800) inside zone 1, the bounty's road XP (about 280) and zone 2. Chained on HERO_XP_ECON2 (cumulative 1 800 / 3 650 / 5 550 / 7 650 / 9 800 / 12 050 for levels 2-7):

| Run | Hero at start → end | Pace minutes, cumulative | Legacy this run (draft estimate) | Cumulative Legacy | Demo hall entries owned after |
|---|---|---|---|---|---|
| 1 (guided, lean) | 1 → 2.7 | 20 | about 110 (welcome 60, 1 level, 2 zones, quests, Gorrak) | 110 | 2 (Packed Satchel, one more) |
| 2 | 2.7 → 3.8 | 33 | about 55 | 165 | 3 |
| 3 | 3.8 → 4.8 | 46 | about 55 | 220 | 3-4 |
| 4 | 4.8 → 5.7 | 59 | about 55 | 275 | 4 |
| 5 | 5.7 → 6.6 | 72 | about 55 | 330 | 5 |
| 6 | 6.6 → 7 (cap mid-run) | about 78 | about 50 | 380 | 5-6 |

- So the planner meets the cap at about 78 pace minutes in run 6 with one or two hall entries still to buy. A player at 70 % of the planner's rate (legacy.md 4.7 E5's reading) is at about hero 6 after 90 minutes. Lever after DM1: HERO_MAX_DEMO 6 or 8.

### 3.2 The demo hall: DEMO_HALL, rank I only
Prices and effects are hall v3d (legacy.md 4.7 E5; `META_HERO`), unchanged; the three new entries are `META_DEMO` (3.8).

R5-2b B0 (docs/handoffs/design-2026-12-02-r5.md 3 and 12; D188, draft): with `GATES.hallDemo` (in DEMO_GATES) the hall sells, in this order (the planner's buying order):

| Entry | Price | Why it is in |
|---|---|---|
| Packed Satchel | 50 | the first-run nudge (m3-onboarding.md 4); potions matter from fight 1 |
| **Stillchime** | 60 | a starting item that stops one wind-up a zone (3.8 B1) |
| **Finer Training** | 70 | one class's answer to a wind-up does more (3.8 B2) |
| **Style Token** | 80 | a Bearing (opening style) picked at every start camp (3.8 B3) |
| Quartermaster I | 70 | +2 camp points from the second camp on |
| Cartographer | 60 | Region Charts work in zones 1-2 |
| Quick Study I | 80 | levelling is the demo's progress (+5 % XP; D172: no change that slows a buyer's XP) |
| **Total** | **470** | four of the seven change play; all four fit a planner's first four runs; 1-2 entries are still to want at the cap |

Left out of the demo hall by R5-2b B (each stays in the full game, unchanged): Vigor of the Line I (+3 % max HP), Edge of the Line I (+2 % Power), Deeper Pockets (+8 bag slots; R5-1's sell-all and class gear filter took most of the bag pressure). With `hallDemo` off the hall is the one before it, DEMO_HALL_R4:

| Entry (DEMO_HALL_R4) | Price | Why it was in |
|---|---|---|
| Packed Satchel | 50 | the first-run nudge (m3-onboarding.md 4); potions matter from fight 1 |
| Vigor of the Line I | 70 | felt in every fight (+3 % max HP) |
| Edge of the Line I | 70 | felt in every fight (+2 % Power) |
| Quick Study I | 80 | levelling is the demo's progress (+5 % XP) |
| Deeper Pockets | 50 | bags fill in zone 2 [source: 2026-11-20 returning player] |
| Cartographer | 60 | Region Charts work in zones 1-2 |
| Quartermaster I | 70 | +2 camp points from the second camp on |
| **Total** | **450** | above the about 380 a planner earns to the cap, so the player leaves with something to want |

- `metaOffers` in a demo run lists exactly the demo hall (`R.demoHall()`: DEMO_HALL, or DEMO_HALL_R4 with `hallDemo` off) at ranks up to DEMO_HALL_MAX_RANK (1); a `BUY` of anything else is refused ("not in the demo"). Entries not listed are not shown (no locked rows, no teaser).
- Left out, and why: Vigor II, Edge II, Quick Study II, Quartermaster II (second ranks: the demo hall stays one row each); Old Hand and Swift Boots (a second vision entry and a Bell charge pay off over six zones); Second Breath and Oaths (need Oruvath); Lost Techniques (hero 9 and 17); Stormhawk (a Hunter-only purchase would give one class a bigger hall); the level-20 wing.
- "Next in the hall" (E6.3) names the cheapest affordable demo entry, or none; with all seven owned it reads "You own every unlock in the demo." (draft).
- The welcome (60) is paid once per demo profile, in three parts (1.2b).

### 3.3 Since last run (R3-2, draft 2026-11-29)
[source: docs/feedback/2026-11-28-blind-demo-r3-newcomer.md (run 2 "barely stronger"; top change 3: a "last run vs this run" line at camp); docs/feedback/2026-11-28-blind-demo-r3-returning.md (wording: the zone line "repeated and discouraging"); BACKLOG R3-2.]
- **Removed:** R2-6's zone line "The zone matches your level, so its levels change from run to run." from the hub header, the zone map header and the minimap's zone tooltip, in the demo and the full game (since D180 zones 1-2 trail the hero, so the line is no longer the whole truth, and testers read it as "levels do not help").
- **Added (demo only):** the start camp shows one line under its heading, from a hero's second run on: "Since last run: +1 level, +67 health, new spell Mark Prey" (draft). It compares the hero at this run's start with the hero at the last run's start: hero levels, maximum health (levels and hall effects), spells known now and not then (learned at a trainer last run, or given by the level now). Parts that did not change are left out; with nothing changed there is no line. The first run of a hero shows none.
- **Engine:** a demo run keeps the hero at its start (level, max health, spells) and writes it to the hero as `last`; the next run's heroView carries `since` (engine-api.md 16).

### 3.4 The Mage's third spell (R3-3, draft 2026-11-29)
[source: docs/feedback/2026-11-28-blind-demo-r3-newcomer.md (top change 1: "A third Mage button early"; Ember Bolt 97 % of damage; Arcane Ward "needs level 3 and a trainer visit, never reached"); BACKLOG R3-3.]
- **Rule:** in the demo Arcane Ward is learnable from power level 1 (DEMO_SPELL, in place of 4: hero 3), so the start camp gives a demo Mage Ember Bolt, Frost Lance and Arcane Ward at hero 1, all three on the bar. Its numbers are unchanged (a ward of 10 + 3 × rank + Power for 4 rounds, cooldown 5); at hero 1 it absorbs about 35 against 142 health. The full game keeps learn level 4 (hero 3).
- **Why Arcane Ward:** it is the Mage's next spell (hero 3), it is a defensive choice beside two attacks (a real decision, not a third nuke), and autoplay already casts it (as the opening pre-cast), so the guided run's fights use it before the first elite. Learnable at the first hub at level 1 was the other option; it needs gold and a trainer visit, which the newcomer never made.
- **Class balance:** DM4 deaths per class in zones 1-2, spread at most DEMO_CLASS_SPREAD (8 pp), measured in the handoff.

### 3.5 The first level-up and the first new spell (R4-2 item 4, draft 2026-11-29)
[source: docs/feedback/2026-11-29-blind-demo-r4-newcomer.md (top change 1: "A new spell or a real choice by level 2 or 3, and the first level-up inside zone 1 of the first run"; "level 1 for all of zone 1, first level-up on the road out"; "One-button combat: no new spell through level 4"); BACKLOG R4-2; measures in docs/handoffs/design-2026-11-29b.md.]
- **Level 2 inside zone 1:** the guided zone pays about 1 150-1 250 hero XP and Gorrak's bounty 336 more on arrival in zone 2, so at 1 800 to level 2 every bot (and the newcomer) levelled on the Road or in zone 2. In the demo, level 2 costs DEMO_HERO_XP_FIRST (900): the hero levels at about 60 % of zone 1's wins, at Gorrak's fight for both bots. The 900 is spread over levels 2-6 (+180 each: HERO_XP_DEMO 900, 2 030, 2 080, 2 280, 2 330, 2 430), so level 7 still needs 12 050 (DM1 unchanged) and levels 3-6 come 720 / 540 / 360 / 180 XP sooner.
- **A new spell by level 3 for every class:** the Rogue and the Hunter learn two spells at hero 3 (Shadowstep Strike and Throat Jab; Mark Prey and Mend Companion); the demo Mage, who has had Arcane Ward from hero 1 (3.4), learns Rime Burst at hero 3 (DEMO_SPELL, power 6 in place of 10, hero 5 in the full game): a second attack choice and a wind-up answer that stops it (freeze), on a hit roll.
- **Muzzle Shot at hero 3 (R5-2 A3, D188, draft; with `dangerDemo`):** the Hunter also learns Muzzle Shot at hero 3 (DEMO_SPELL, power 6 in place of 12, hero 6 in the full game), so every class has a mid-fight answer to the Deathblow's return (3.7) by hero 3: the Hunter then learns Mark Prey, Mend Companion and Muzzle Shot at hero 3.
- **The next spells at hero 2 (R7-4a, D209, draft; with `fightsDemo`):** Shadowstep Strike and Throat Jab (Rogue), Rime Burst (Mage), Mark Prey and Muzzle Shot (Hunter) are learned at hero 2 (DEMO_SPELL_FIGHTS, power 3); Mend Companion stays at hero 3. Level 2 comes at about 60 % of zone 1, so the new key plays the rest of run 1 (design-2026-12-12-r7.md 2.1).
- **Learned at the level-up:** in the demo a level-up teaches the spells it opens at once, free, on the bar (the start camp did that only at the next run; a trainer visit cost gold and a toll, and the newcomer made none). The banner line reads "New spell learned: Rime Burst." (draft) in place of "New spell: Rime Burst. Learn it at a trainer." Ranks still come from a trainer, as before.
- The full game is unchanged (HERO_XP_ECON2, Rime Burst at hero 5, the trainer).

### 3.6 Fights and autoplay (R4-2 items 1-3, draft 2026-11-29; demo and full game)
[source: docs/feedback/2026-11-29-blind-demo-r4-returning.md ("On INSTANT the dungeon boss fight with a Deathblow resolved unseen; potions 3 -> 0 with no notice"); docs/feedback/2026-11-29-blind-demo-r4-newcomer.md ("Final Receipt, about 179" and "Avoid" on Arcane Ward; the hit crit for 240 after 55 absorbed); docs/feedback/2026-11-29-blind-demo-r4-skipper.md (the Bell fight's switch-off "buried in the confirm text"); BACKLOG R4-2.]
- **Autoplay waits for the player** (UI; the engine's autoplay switch stays on): in a dungeon boss's fight (all of it) and at a Deathblow about to land (from the engage round, or the round before its round, until it has landed or been stopped). The game plays at 1× meanwhile (the Speed setting is kept). A banner in the fight says why: "Autoplay paused: Hobb Tollwright's Deathblow lands in round 3. Your move. Autoplay goes on once it is over." / "Autoplay paused for Warden Belk of Harrow, the dungeon boss: you play this fight at 1×. Autoplay goes on after it." (draft), with a button "Let autoplay play" that gives that boss fight or that Deathblow back. Turning Autoplay on by hand in a fight gives the rest of that fight to autoplay. The turn prompt is the player's while autoplay waits.
- **Potions:** an item autoplay uses in a fight is said in a toast and the log: "Autoplay used Healing Draught: +120 health" (draft).
- **The Bell's fight** (R2-4: autoplay off, 1×) shows the same banner while autoplay is off: "Autoplay is off for this fight in the Dimming, at 1×. Both come back once you win it." (draft), not only the confirm's line.
- **The lethal forecast includes the crit:** the estimate is the middle roll; a hit can roll 10 % higher, and an enemy crit (5 %) is × 1.5 (rules 7.2). Checked against the damage pipeline: 3 000 rolls of Gorrak's Deathblow through damage.js average the estimate within 1 %, top at `hi` and crits top at `crit` (qa/engine/s36). Where the crit would kill, the Deathblow line reads "Round 3: Final Receipt, about 179, up to 295 on a crit." and its tooltip and the Lethal line the same; a hit that kills only on a crit gets "LETHAL ON A CRIT" on the prompt and "CAN KILL" on the nameplate (draft).
- **Autoplay's two modes (R5-2c E1; design-2026-12-02-r5.md part E, D195; UI only, demo and full game; labels and lines draft):** "Autoplay: fights only" (as before; the default) and "Autoplay: fights and walking" (settings `autoWalk`, kept between runs; switched by the button on the map's autoplay line or in Settings; the HUD's Autoplay tooltip names the mode). Walking: out of a fight, with Autoplay on, the UI sends the AUTO_WALK helper (the engine's map, hub and reward policy with `R.walkAction`: R5-2d, D197 item 2, once the zone's goals are done, `R.zoneGoalsDone`: R6-1 item 1, its seen quests done, the power level at the top of the zone's band, its contracts done or lost, in zone 2 also the finale due, it heads for the way out; R5-2d's next-zone band was met at once in run 1) one step after WALK_STEP_MS / speed (at least WALK_MIN_MS), never enters an unbeaten dungeon or elite more than WALK_SPECIAL_GAP (1) levels above the hero (R6-1 item 2), and stops before: a MOVE into an unbeaten elite (a rare stays unnamed) or the dungeon (R6-1 item 2: when the danger cue marks it hard or it is more than two levels above, with the line "Autoplay stopped: you are under-levelled for the dungeon The Harrow Cellars (level 3; you are level 2). Autoplay lost 4 of 5 tries there. Your move: go elsewhere, or go in yourself."); a MOVE onto a Dimmed place; the hero's health under AUTO_ROUTE_HP (50 %; once after each fight); a reward choice with two or more upgrades; a way out that ends the demo run before the finale opens. No walking stop before the finale (R5-2d, D197 item 3): its fight's 1× hold stays. The prep screen stays the player's. A stop shows the autoplay banner at the top of the page with "Let autoplay play" (that stop goes on) and keeps the Speed setting; the player's own move ends it. Lines: "Autoplay stopped: the elite fight with Gorrak the Fieldbreaker is next. Your move; Autoplay goes on after it." / "... the next place is in the Dimming. Your move." / "... your health is under 50 %. Your move." / "... two of these rewards are upgrades. Your pick." / "... the next step ends this demo run. Your move." The fight holds above (dungeon boss, Deathblow, the finale) apply in both modes.
- **Contracts under walking (R6-1 item 8, draft):** walking goes for the open places of a contract held for the zone before anything else on the map; the tracker warns under the contract when the Dimming takes it within CONTRACT_WARN_TOLLS (3) tolls ("Lost to the Dimming in 2 tolls"). Measured: 180 runs at hero 3 and 5, 419 contracts taken: completed 145 -> 402, expired 260 -> 12.
- **Getting Autoplay going (R6-1 items 6-7, draft; R7-2 item 7):** Z (or a click on the switch) turns Autoplay off, and on again in its last mode (settings `autoWalk`, kept between runs); Shift+Z changes the mode (Autoplay stays off when it is off, and the toast says "Autoplay mode: fights only. It is off: Z turns it on."), and the switch's menu (its ▾) offers Off, Fights only, Fights and walking (a mode picked there turns it on). R6-1's cycle (off, fights only, fights and walking) is gone: in blind round 7 a Z meant to turn Autoplay off started walking and walked the hero across the map. The switch shows the mode beside its name ("fights", "fights + walking") and a toast names it. "Let autoplay play" sits in one fixed place, just above the Autoplay switch, for every hold (the banner keeps only its line); coach lines keep clear of it. Settings' "Autoplay picks rewards" (settings `autoPick`, off by default) lets walking take the best upgrade itself (the AUTO helper) instead of stopping for a choice of two upgrades. The guided run's "Skip guide" works at one click; a toast says "Guide skipped for this run. First-time hints stay on."
- **The first bar (R6-1 item 5; demo runs):** a hero without a bar of its own (its first run) starts with its spells in autoplay's bar order (ENGINE_ASSUMPTION.AUTO_BAR_ORDER: the Rogue's Severing Flourish on 1, Gutting Jab on 2), so turning Autoplay on never swaps them and the hub's keys are the fight's.
- **A bar never moves by itself (R7-2 item 9, draft; blind round 7 returning: the Hunter's bar reordered itself twice under walking, and the order was saved):** walking (`R.walkAction`) never sends SET_BAR or SET_ITEM_BAR; a spell learned later takes the first empty slot (and a new combat item a free item slot, the UI's own step). Autoplay in a fight still plays the bar in its order (rules 7.9 rule 5: bar order is the priority). D208 (Q1): a level-up's new spells go once into autoplay's bar order (AUTO_BAR_ORDER / ROTATION_BAR_ORDER, as the first bar of R6-1 item 5) on a bar the player has never edited (`player.barEdited`, set by SET_BAR in a demo run and kept on the hero record); an edited bar never moves, and the new spells take its first free slots. Measured with the walking bot (sim/lib/policy.mjs uiWalkAction): the Rogue's top spell 66.6 % (Gutting Jab) to 40.5 % (Shadowstep Strike).
- **The recap (R5-2c E2, draft):** after a fight autoplay played and won at RECAP_SPEED (4×) or Instant (no step with Autoplay off), one line in the loot or reward window, under its title, and in the log: "Won in 6 rounds · took 34 damage · Ember Bolt ×5, Frost Lance ×1 · 1 wind-up stopped" (the hero's spells and attacks, most used first; damage taken by the hero; wind-ups answered).
- **"Avoid" only when it saves you:** a defensive is tagged "Avoid" (and ringed as a Deathblow answer) only when casting it keeps the player alive through the crit (windupView `saves`); otherwise the prompt says "Arcane Ward [3] is not enough on a crit." and names a heal if one is ready.

### 3.7 Danger in special fights and Deathblow naming (R5-2 A1-A4, D1-D2; D188, draft)
[source: docs/handoffs/design-2026-12-02-r5.md 2 and 5; the rules: rules.md 7.12 "Demo danger"; measured in docs/reports/demo-danger-2026-12-02.md.]
- Behind `GATES.dangerDemo` (on in DEMO_GATES), demo runs only; the full game is unchanged (sim/blindahash.mjs).
- **A1:** a damaging Deathblow is scaled so that its plain estimate is at least DEATHBLOW_FLOOR (40 %) of its target's maximum health at the fight's start; the fight's stops and landings then make later ones smaller or larger.
- **A2:** from hero DEATHBLOW_REPEAT_HERO (3) an elite's, rare's and dungeon boss's Deathblow comes back every DEATHBLOW_REPEAT_TURNS (4) turns after turn 2 (turns 6, 10, ...); hero 1-2 keep one a fight. The design's 3 (turns 5, 8, ...) put the Mage over DM4's death ceiling in dungeon boss fights at hero 3-4; 4 is the design's lever.
- **The Staggered cap (R5-2b item 0, D193, draft):** a STAGGERED status takes at most STAGGER_CAP (60 %) off its enemy's damage, however many wind-ups were stopped (with the return, an enemy stopped four times was at -120 %). The status says so ("Deals 60 % less damage: 3 wind-ups stopped (60 % at most).").
- **A3:** Muzzle Shot at hero 3 (3.5).
- **Mage lever (R5-2d, D197 item 1, draft):** in a danger demo run zone 2's dungeon boss (Mawgrim of the Locks) has HP × MAWGRIM_HP_MAGE (0.95) when the hero is a Mage whose run started at hero MAWGRIM_MAGE_HEROES (3-4): the planner's Mage cell at hero 3-4 was 15.7 % deaths (DM4), most to him.
- **A4:** in a run whose hero starts at level 1-2, an Elite node of zone 1 fewer than DEMO_RARE_MIN_STEPS (3) steps from the hub is never a rare (its rare draw is made, then a template of the elite pool). On zone 1's map every node is at most 3 steps from the hub (a node's ring is its step count), so this keeps rares off ring 2 and leaves those on ring 3; DEMO_RARE_MIN_STEPS 4 would keep every rare out of zone 1 at hero 1-2. The guided zone keeps its overlay.
- **D1:** a Deathblow is only a damaging signature; other damaging wind-ups are "Crushing hit" and non-damaging ones are named by effect ("Curse", "Restore", "Barrier") on the badges; Old Marrow the Hexer gets Lament of Straw (dark cast, pct 2.0) as his Deathblow (content `demoAbilities`). Names as renamed clash-free by the content review (design section 12, "Renamed names"). **D2:** the Deathblow line reads "halves your healing if it lands" (pet: "... if it hits your pet"), the Maimed status "Your healing is halved for the rest of this fight.", and the first Deathblow a profile meets (any class) adds one line to the turn prompt: "A Deathblow that lands also halves your healing for the rest of the fight. Stop it, or drink before it lands." All lines draft (docs/review/demo-text-review.md).
- Not built: A5 (special enemies trail at most SPECIAL_LAG_MAX power levels; owner question 4 of the design).

---

### 3.8 The demo hall that changes play (R5-2b B1-B4; docs/handoffs/design-2026-12-02-r5.md 3 and 12; D188, draft)
[source: the design's section 3 (Hushbell, Second Lesson, Bearing Stone), renamed clash-free in its section 12: Stillchime, Finer Training (Cut Short, Thawfire, Pounce), Style Token (the Bearings of the Fleet Hand, Wile, Flare, Glaze, Leash and Pitfall); measured in docs/reports/demo-r5-2b-2026-12-03.md.] Played only in a demo run with `GATES.hallDemo` (legacy.js `hallDemo`); a run reads the three entries from the profile through `META_DEMO` (nodes.js `metaFromProfile`: `hushbell`, `lesson`, `bearing` in `state.meta`).

- **B1 Stillchime (60):** every run starts with Stillchime (`CONSUMABLE.hushbell`: `chime`, `keep`) in the bags and on item slot HUSHBELL_SLOT (key 9), with HUSHBELL_CHARGES (1) rings (`player.hush`), refilled on every zone arrival. In a fight, `USE_ITEM` on its slot rings it at `target` (an enemy; null: the wind-up that comes first): it costs the turn (never Packed Satchel's free action) and stops that enemy's next wind-up, a Deathblow or any other, on a control-immune enemy too (not Oruvath): a wind-up that is now is interrupted (`by` hushbell); a later one is marked (`hushed`, the track's cancel `HUSH`) and cancelled when its turn starts (answered, why `hush`). Legal only with a ring left and a wind-up to stop; never sold, discarded or used out of a fight; on the item bar only from the bags. Autoplay (rule S, before rule 1): rings it at a Deathblow that is now when no interrupt or stun on the bar can be cast at it, at any health (R5-2c, D195 call 4; R5-2b also asked that it would kill or health be under 60 %); autoplay's item bar keeps it on its slot. `windupView` lists it as an answer (`via` 'item').
- **B2 Finer Training (70):** each hero gets its class's lesson (event `lesson` { id, u }; a float and a log line; the spell's tooltip names it). Rogue, **Cut Short**: Throat Jab that interrupts a wind-up gives LESSON_ROGUE_CP (1; R5-2c, D195 call 3: was 2) combo points and its cooldown restarts LESSON_ROGUE_CD (2) rounds shorter. Mage, **Thawfire**: Ember Bolt on a Chilled or Frozen target deals LESSON_MAGE_THAW (+50 %) and, if it hits, ends the Chill and the freeze; autoplay casts no Ember Bolt on a target whose freeze holds back a wind-up (another target, else the next spell). Hunter, **Pounce**: when Muzzle Shot interrupts a wind-up or Lay Trap's trap (its Disrupt too) stops one, the companion gets POUNCE: its next attack deals LESSON_HUNTER_POUNCE (+100 %), hit or miss it is used up.
- **B3 Style Token (80):** the start camp shows the class's two Bearings (BEARINGS: attack-first, then control-first), one picked: the hero's last pick, else the control one; `SET_OUT` carries the pick (`bearing`; `state.bearing`, event `bearing`; the hero record keeps it). Fleet Hand (Rogue): Ambush × BEARING_KNIFE_MULT (1.5). Wile (Rogue): Sap holds BEARING_VEIL_SAP (1) more turn, and a SAPPED enemy that damage wakes is OFF_BALANCE (OFFBAL_DURATION: the player's next action; event `offBalance` why 'wile') (R5-2c, D195 call 6, draft; it replaces Premeditate +1 combo point, which PREMED_CP at CP_MAX made do nothing). Flare (Mage): Gathered Power holds BEARING_PYRE_SPELLS (1) more spell. Glaze (Mage): Binding Glyph (its Disrupt too) also Chills every living enemy for BEARING_RIME_CHILL (2) turns. Leash (Hunter): Send the Pet leads BEARING_PACK_TURNS (1) more turn and the companion deals BEARING_PACK_DMG (+10 %) for the fight (pet status LEASH). Pitfall (Hunter): Lay Trap stuns BEARING_SNARE_STUN (1) more turn. Autoplay sends `SET_OUT` with no pick (the last pick, else the control one); in the engage round, after rule E2, rule B opens with the run's Bearing's option on the default target when it is legal (R5-2c, D195 call 5); `engageOptions` names the Bearing on its option (`bearing`).
- **B4 Visible on return:** the start camp names a play-changing entry owned now and not at the hero's last start once ("New: Finer Training. Thawfire: Ember Bolt on a chilled or frozen target deals 50 % more and ends the chill or the freeze."; heroView `since.hall`), and the Bearing cards are on the camp screen.
- **Lines (draft, docs/review/demo-text-review.md R5-2b.B*):** the hall cards, Stillchime's item text and log ("Stillchime rung: Gorrak the Fieldbreaker's Threshing Blow stopped."), the lesson floats and log lines, the Bearing cards and the engage card's Bearing line.

### 3.9 Two or three keys in an ordinary fight (R6-2; docs/handoffs/design-2026-12-03-r6.md 2; D201, draft)
- Behind `GATES.rotationDemo` (DEMO_GATES), demo runs only; the full game is unchanged (sim/blindahash.mjs).
- **Ember Bolt rekindles:** cooldown EMBER_CD_DEMO (3) rounds (cast in round r, ready in round r + 3; DEMO_SPELL). **Keen Shot reloads:** KEEN_CD_DEMO (3). Owner question, default yes: setting either constant to 0 turns that cooldown off.
- **Thawfire for every demo Mage:** Ember Bolt on a Chilled or Frozen target deals THAW_BASE (+25 %) more and ends the Chill and the freeze (event `thaw`); with Finer Training owned LESSON_MAGE_THAW (+50 %), unchanged.
- **Autoplay plays the rotation:** the Mage's bar is ROTATION_BAR_ORDER (Ember Bolt before Frost Lance); Ember Bolt only on a Chilled or Frozen target that is not held by a freeze against a wind-up, Frost Lance when the target is not Chilled or Ember Bolt is not ready. The bots' bar template (sim/lib/policy.mjs) follows. The Rogue and the Hunter's autoplay are unchanged.
- **The freeze's forecast (R7-2 item 1, draft; blind round 7 newcomer: Binding Glyph read "frozen: stopped", the prompt then offered Ember Bolt for the off-balance window, its Thawfire ended the freeze and Gorrak's Deathblow landed):** a freeze the hero's own Thawfire can end is a stop only if not thawed (the track's cancel `thaw`): the chip reads "If not thawed", the line over the enemy "frozen: stopped if not thawed", its tooltip says Ember Bolt ends the freeze and the round the Deathblow then lands; Ember Bolt's key reads "Ends freeze" (no "+25 %" or window chip) and the turn prompt "Frozen: its Deathblow in round 3 stays stopped unless you thaw it. [2] Ember Bolt would thaw it; [3] Frost Lance keeps the freeze." A Deathblow that comes back later (A2, hero 3+) shows "returns R7" when stopped. Autoplay already never thaws such a freeze (3.8 B2), so the bots never met the case: Gorrak's numbers stay (R7-2 item 3: no bot loses his fight in run 1; the newcomer's line, the thaw, leaves 3 % health at hero 2).
- **Lines (draft, text review R6-2.1-7):** Ember Bolt "Rekindles in 3 rounds. +25 % on a Chilled or Frozen target (Thawfire).", Frost Lance "Chills for 2 rounds: it deals 20 % less, and your next Ember Bolt on it deals +25 %.", Keen Shot "Reloads in 3 rounds."; the Ember Bolt key's chip "+25 %" while the target is Chilled or Frozen; a DoT's tooltip gives its whole bleed; Finer Training (Mage) reads "... 50 % more instead of 25 % ...".
- **Measure:** DM13 per class (the top spell's share of the hero's own damage, all fights at hero 3-7) at most DM13_TOP (60 %) on planner, greedy and the new keyhuman bot (sim/bots/keyhuman.mjs), read with sim/demo-danger.mjs; numbers in docs/reports/demo-r5-2b-2026-12-03.md, R6-2/3.

### 3.10 The lead enemy (R7-4c; docs/handoffs/design-2026-12-12-r7.md 2.3; D209, draft; with `fightsDemo`)
- In an ordinary demo fight (quest or grind, every enemy normal, not the guided zone's overlay fights) one enemy is the lead (rules 7.12 "The lead"): the first by LEAD_ORDER, HP × LEAD_HP_DEMO (1.6), its turn-2 move a wind-up on its track in every fight. Its nameplate tag reads "Lead" (tooltip: "The one to watch: its big move is on its track. Stop it, or take it.", draft).
- Stopping that wind-up, or killing the lead before it, raises the fight's later drops one rarity step (LEAD_LOOT_STEP); the log and the recap say "Lead stopped: better loot." (draft). No XP changes (D172).
- LEAD_HP_DEMO 2.0 is the lever if blind round 8 still reads one-spell kills.

## 4. Hidden or trimmed in the demo
Rule: a system that pays off only after zone 2 is not shown; nothing is shown that the player cannot use in zones 1-2. The D150 rules hold for every line added here: one word per mechanic ("tolls", "the Dimming", "Oruvath", "Ember of Return", "camp points", "Legacy points"), no "Echoes", "Reserve", "par", "Ascendancy", "Pays", "Spoils", "the Star's line" or "ilvl" in player text, each instruction once on screen.

### 4.1 Hidden
| What | Where | Rule |
|---|---|---|
| Seed field, Seed summary row | class select, summary | not built in the demo (2.3) |
| Dev menu, Classic map, mode chip, Dev toggle | everywhere | 2.3 |
| Hall entries outside DEMO_HALL; the level-20 wing | Legacy hall | 3.2 |
| Oruvath's strength line ("Oruvath: no stronger") | summary | not shown in a demo run |
| Play-time estimate ("about N min by hand, M with autoplay") | summary | not shown [source: 2026-11-19 and 2026-11-20 returning player, read as unexplained] |
| Level-up banner lines for hero 20 and 25 | banner | cannot occur under the cap |
| Hints H35 (the Camp), H36 (end boss) | coach line | cannot fire (no Camp, no Oruvath); no code change |

### 4.1a The Furnace hidden (D186, R5-1 item 1, draft 2026-12-02)
[source: docs/DECISIONS.md D186; docs/feedback/2026-12-02-blind-demo-r5-*: five rounds of five name the Furnace, tolls and the Dimming as the least understood system.]
- **Rule:** a demo run has no heat layer. No heat bar, no heat states (every place is entered Calm: no HEAT_GAIN, no HEAT_RARITY_UP step, no heat-fight Legacy line, no Ascendancy), no "pays as" lines, and no Dimmed encounters ("Infernal ambushes"): a Dimmed place is lost and can be walked through for its toll, nothing more; a Bell rung on a Dimmed place completes at once. Tolls and the Dimming stay as the run's clock: every move shows its tolls, the Dimming panel and the places' clocks show how soon places are lost.
- **Engine:** one predicate, legacy.js `heatLayer(s)` (false in a demo run); `heatView.off`, `summary.heat.off`, `mapView.dim.fights` false. The full game is unchanged.
- **UI (draft lines):** no meter, no first-map note, no arrival carry-over line, no summary heat card, no "Entered Calm" line; G5, H16 and the meter's sentence read "Every move costs tolls, and each toll spreads the Dimming a little further."; H17 has no line; a Dimmed place's tooltip reads "Dimmed: what it held is lost."; a Dimmed Road's "Dimmed, but the Road can still be taken."
- Effect on pace: fewer XP (no Burning bonus) and no free Dimmed-encounter wins toward DEMO_END_WINS; measured in docs/handoffs/engine-2026-12-02-r5-1.md.

### 4.2 Kept as in the full game
The guided first run and its beats; first-time hints; the lean first run; the start camp and the talent window (one tree; "Your first point chooses your tree until level 20." stays: it is true of the game); respec at the camp; Retire hero; Abandon run; tolls and the Dimming (the Furnace and heat rewards are hidden since D186, 4.1a); the trainer; contracts; autoplay and fast mode; Settings (Hints, Reset hints, Play the guide again).

### 4.3 Trimmed
- **Contract board:** from the third run the board draws its three slots from CONTRACT_BOARD_BANDS_DEMO ([[1, 1], [1, 2], [2, 2]]) in place of CONTRACT_BOARD_BANDS, so no offer names a zone the player cannot reach [source: 2026-11-20 returning player: offers for zones 4 and 5, none for zone 1]. The first run's none is unchanged. Zone 2's hub contract is unchanged.
- **The first contract (R4-2 item 5, draft 2026-11-29):** the second run's one offer (CONTRACT_BOARD_FIRST_BANDS, zone 1) is a Cull (DEMO_FIRST_CONTRACT): quest and Grind places of one family. Before, it was a Bounty in a quarter of the seeds (a rare elite with a Deathblow: the newcomer's level 2 Mage died to it as his second fight) and a Delve in another quarter (the dungeon boss) [source: docs/feedback/2026-11-29-blind-demo-r4-newcomer.md s0289-s0337]. The kind draw is still made; later boards are unchanged.
- **Class gear (R5-1 item 4, draft):** every gear piece a demo run generates carries the class's main stat (DEMO_CLASS_BIAS 1; the draw is still made, so no later draw moves), and a piece with no main stat (Stamina only) is named from the class's own list, so a Mage is never offered a blade, bow, buckler or shield. [source: blind round 5 newcomer: "a Mage offered a cutlass and a shield"]
- **Map:** zone 2's Roads keep their names; their tooltip and the leave confirmation carry the line of 1.3 (once, not on the node chips).

### 4.3a Zone 1's goal and the zone story (R7-2 items 6, 8 and 11, draft)
[source: docs/feedback/2026-12-11-blind-demo-r7-newcomer.md ("zone 1 never states a goal", "where the rare reward for 3 of 3 zone quests went"); docs/feedback/2026-12-11-blind-demo-r7-returning.md ("the quest log always read 'No active quest'").]
- **The zone story pays in the demo:** the STORY_QUESTS (3)-th quest done in a zone pays the story of rules 2.1 (event `story`, a choice of STORY_REWARD_CHOICES rare items; the reward window "<zone>: the story is told"), on the expedition map with the start camp too (`R.storyChain`; the full game's expedition map keeps it retired, and its quest log and quest tooltips no longer promise it). Its experience share is STORY_XP_FRAC_DEMO (0): with STORY_XP_FRAC (0.90) the planner reached the cap 6.6 pace minutes sooner (DM1 55.5 to 48.9), and the promise the testers read was the rare reward.
- **Zone 1 states its goal** under its levels, as zone 2's chip does (`R.zoneGoalView`): "Zone goal: 3 quests here (1 of 3 done), then a Road to Greywater Fens." / "Zone goal done: take a Road to Greywater Fens."; in the guided zone while its Roads are closed (no "Road" before they open, 1.2d): "Zone goal: 3 quests here (1 of 3 done), and Gorrak the Fieldbreaker." / "Zone goal: Gorrak the Fieldbreaker opens the way on." The quests part is done at 3 quests, or when no quest place is left that the Dimming has not taken.
- **The quest log** (L) lists the zone's known quest places (open first, then done, then lost to the Dimming; title and level) and the zone story's line ("Zone story: 3 quests here give a rare reward. Done: 1 of 3." / "Zone story told: 3 quests done here, and its rare reward was yours."), under the contracts in a run that holds some.
- Measure (the hand-off): the story's experience moves DM1 (pace minutes to the cap) and DM4; numbers in docs/handoffs/engine-2026-12-11-r7-2.md.

### 4.4 Quests (draft; blind demo round 1, group A)
[source: docs/feedback/2026-11-26-blind-demo-skipper.md items 2-3: the same quest three times in one run; a level 3 quest in a "Levels 1-2" zone, accepted on reflex and lost.]
- **No quest twice:** a demo zone sets up each of its quests on one Quest node at most (each Quest node draws from the quests not yet set up). Content gives a zone 8-12 quests and a zone has more Quest nodes in about half the seeds; those extra Quest nodes become Grind nodes. Zone 1 of a guided run keeps its scripted quest roles.
- **No quest above the band:** a demo quest's level is at most the zone's band top (the outer ring's highest level; QUEST_LEVEL_OFFSETS' +1 is cut there). On the hero scale a "Levels 1-2" zone then shows quests of level 1-2 only.
- **Not the last run's quests first (R4-3, draft):** the quests a hero completed in its last demo run are set up only after every other quest of their zone (Quest nodes are set up from the hub outward, so the near ones get the others). The same one draw per Quest node; with fewer open quests than Quest nodes a quest of the last run can still come back. [source: docs/feedback/2026-11-29-blind-demo-r4-skipper.md "Stilts and Snares" in runs 2 and 3]
- The full game is unchanged (sim/blindahash.mjs: run hashes identical with the demo switch off).

---

### 4.5 Reward choices at the hero's level (R7-5a; docs/handoffs/design-2026-12-12-r7.md 3.1; D209, draft; with `lootDemo`)
- A quest, story, contract or bounty reward choice rolls its items at max(the node's level, the hero's power level), never below uncommon, each in a different slot, the first where it gains most over the worn piece (rules 8.4 "Demo reward choices"). Mob, elite and dungeon drops stay at the zone's level (D180): only the prize for a finished quest keeps up with the hero.
- **Walking takes the best upgrade itself (R7-5d, design 3.4):** autoplay's reward (autoAction and walkAction; rules 7.9) in a demo run with `lootDemo` is the piece with the biggest damage gain (R.upgradeDelta's `dmg`, to 0.1 %), then health, then item score over the worn piece. Walking never stops for a reward (R7-7); the log and a toast name what it took: "Took Fenreed Gloves: +3 % damage." (draft). The stop for a panel with a new trait comes with traits (R7-5b, phase 2).
- Measures DM16 (panels with no upgrade and no new trait at most 5 %) and the guards of design 3.5.

## 5. Done when (the demo build)

### 5.1 Automated checks (QA, D.6; engine checks run headless with `applyDemo()`)
| # | Check | Pass |
|---|---|---|
| A1 | Headless demo campaign per class from a fresh profile, QA policy with autoplay in fights: guided run, then runs until the cap | every run ends at the zone 2 exit, by death or by Abandon; outcome `demo` with the summary's `demo` block; hero level and Legacy carried into the next run |
| A2 | Cut fuzz: DEMO_FUZZ_RUNS random-legal-action runs per class | 0 states with `zone.z` > 2, a Camp or a boss fight |
| A3 | Cap | a hero set to level 6 (debug) gains to 7 and stops; `atMax`, `cap: 'demo'`; no level line past 7; no XP-past-max Legacy |
| A4 | Hall | `metaOffers` lists exactly DEMO_HALL at rank 1; `BUY` of any other id or rank is refused |
| A5 | Board | DEMO_BOARD_SEEDS seeds × runs 1-5: no contract outside zones 1-2 |
| A6 | Gates | `applyDemo()` sets exactly DEMO_GATES; demo.html with any URL parameter plays the same seed-for-seed as without |
| A7 | Nothing for developers | in demo.html no Dev menu element, backquote does nothing, no "Seed" text on any ui-regress screen, no `?`-switch read |
| A8 | Nothing outside | the page makes no network request after load; the built file holds no `http://` or `https://` URL outside comments; no `<a href>` and no `window.open` on any demo screen |
| A9 | Text | qa/ui/text-pass naming rule over every demo screen; the demo-end block at most DEMO_END_MAX_WORDS words; every new line in the D.5 page |
| A10 | Existing suites | `node --test qa/engine qa/rules qa/docs qa/sim qa/ui` and ui-regress pass on the normal build and with `applyDemo()` |

### 5.2 Browser matrix (QA, D.6)
- Chrome, Firefox and Edge, current stable, on Windows; window inner size 1366x768 and 1920x1080 at 100 % zoom; 1920x1080 at 125 % display scaling as a report-only row.
- Each cell opens demo.html two ways: from disk (file://) and served over https inside an iframe (as a hosting page shows an HTML game).
- Each cell: one demo run to the demo-end screen (any class, the three classes across the matrix), the ui-regress screens, no console error or warning from game code, storage works (or the 2.4 line shows and the game plays on).

### 5.3 Save and reload (QA, D.6)
Reload (F5) and close-and-reopen at: hero select, start camp, map, a fight's round 1 and a later round, the loot window, the level-up banner, a hub service, the demo-end screen, the Legacy hall right after a purchase, Settings. Pass:
- heroes, levels, XP at the last checkpoint (zone arrival or run end), Legacy points, hall purchases, hints seen, guide state and settings are as before;
- R7-3 (2026-12-11, draft; was "the run in progress is lost", Q3): the run in progress waits on the title ("Continue: hero, zone, level N") and Continue lands it where it was, with the same state and the same future (engine-api.md 17; qa/browser/resume.mjs, the reload step of demo-campaign); New run, asked once, ends it as Abandon run does (a death: its Legacy points paid, the hero kept); nothing is paid twice: a reload on the demo-end screen or in the hall pays and charges nothing again; the welcome stays paid once;
- a reload during the guided run offers it on the title as any run (R7-3; it was started again).

### 5.4 Long session and performance (QA, D.6)
- One tab, DEMO_LONG_SESSION_MIN (120) minutes of scripted play at normal speed (and a second pass at fast speed), at least 8 runs including the cap: no console errors; JS heap after a forced GC at the end at most DEMO_HEAP_GROWTH_MAX (1.5) × the heap after the first run; DOM node count at most 1.2 × after the first run; the bridge's per-run logs cleared at each run end.
- Load to hero select within DEMO_LOAD_S (3) seconds from disk; demo.html at most DEMO_FILE_MB_MAX (3) MB (game.html is 2.4 MB today).
- Frame time p95 at most DEMO_FRAME_P95_MS (20) on the map and in fights at 1920x1080, in headless Chrome with 4× CPU throttling as the stand-in for a mid laptop; the owner's own machine in D.8 is the real check.

### 5.5 Blind panel (D.7)
- Three fresh blind testers (Fable, high effort, no repo or docs), the demo build, a fresh profile each, DEMO_PANEL_ACTIONS (400) actions each, told only "This is a game demo. Play as you like."
- Personas and classes: Newcomer, guide on, Mage, 1366x768; Impatient skipper, skips the guide, Rogue, 1366x768; Returning roguelike player (plays for what carries over, at least four runs), Hunter, 1920x1080.
- **Pass bar** (all of): each reaches the demo-end screen at least once without help (stuck = DEMO_STUCK_ACTIONS (20) actions with no way on); each says yes to "would you play another run now"; "would play again tomorrow" at least DEMO_PLAY_AGAIN_MIN (6) for each and median at least DEMO_PLAY_AGAIN_MEDIAN (7); clarity at least DEMO_CLARITY_MIN (6) for each; each can say in own words what the demo kept and that the full game goes on; no bug or quit moment that the Lead rates a blocker remains open after the fixes.
- A miss: fixes, then a re-run with three new testers on the same personas; after two rounds the Lead reports to the owner with the scores.

### 5.6 Owner sign-off (D.5, D.8)
- D.5: the owner approves the one review page with every draft line, name and number a demo player can see.
- D.8: the owner plays demo.html on his own machine from Start over to the demo-end screen at least once and says it can go out. Recorded in docs/feedback and DECISIONS. Then D.9 (the private preview package); publishing is the owner's own action.

---

## 6. Targets (proposed; to be measured by the Sim in D.2/D.3)
Planner campaign from a fresh profile with `applyDemo()`: the guided first run, then runs at the kept level, buying in the order satchel, vigor, edge, quick_study, pockets, cartographer, quartermaster; 40 campaigns per class.

| Id | Metric | Target | Inference today (3.1) |
|---|---|---|---|
| DM1 | Pace minutes to the cap, median | DEMO_CAP_MIN_LO-HI (65-90) | about 78 |
| DM2 | Runs to the cap, median | DEMO_RUNS_LO-HI (5-7) | 6 |
| DM3 | Pace minutes of a demo run: the guided first run / later runs | <= DEMO_FIRST_RUN_MAX (28) / DEMO_RUN_LO-HI (10-17) | about 20 / 13 |
| DM4 | Runs dying in zones 1-2, per class, at hero 1, 3, 5 and 7 | <= DEMO_DEATH_MAX (12 %) each; class spread <= DEMO_CLASS_SPREAD (8 pp) | not measured (B21 measured 5.0 % on the unguided first run, legacy.md 5.1) |
| DM5 | Hall entries bought after each of runs 1-4 | >= 1 (EARLY_BUY_MIN) | 2, 1, 0-1, 1 |
| DM6 | Cumulative Legacy at the cap | DEMO_LEGACY_AT_CAP_LO-HI (300-450) | about 380 |
| DM7 | ONB1 and ONB2 on the guided zone at hero 1 with DEMO_GATES | as m3-onboarding.md 8 | not re-measured since Legacy (legacy.md 5.1) |

Oruvath's B6 does not gate the demo: no demo run meets him. DM4 is the demo's class check.

---

## 7. Risks
| # | Risk | Mitigation |
|---|---|---|
| R1 | The guided zone and zone 2 are not re-measured at Legacy levels (5.1 of legacy.md); the first 20 minutes decide the demo | DM3, DM4, DM7 in the first sim pass, before the blind panel |
| R2 | Art: the demo's look waits on the owner-led proof slice (D121, D.4); dungeon interiors still show the meadow [source: 2026-11-14 casual and competitive] | the demo needs only zones 1-2, two dungeons and the hub; D.4 scoped to those |
| R3 | Open zone 1-2 bugs from the blind rounds (dungeon fight count, portraits, label overlaps, Furnace label flips) | QA triage of qa/bugs.md and BACKLOG for zone 1-2 screens before D.7 |
| R4 | Storage blocked or partitioned in a hosting page's iframe: progress lost | 5.2 iframe cells; the 2.4 line |
| R5 | A closed tab loses the run in progress | R7-3 (2026-12-11, draft): the run is saved after every step and continued from the title (engine-api.md 17); the zone checkpoint stays |
| R6 | Five or six runs over the same two zones feel repetitive | the cap and the hall end progression at about the 90-minute mark; DM2 and the panel's "would play again" |
| R7 | New demo lines bring the D150 text load back | A9; every line on the D.5 page |
| R8 | The Furnace's cost (Oruvath stronger) cannot be felt in the demo, so overspending looks free | the Dimming still costs places; owner question Q1 |

---

## 8. Estimate per MD task (sessions of one agent slot)
| Task | Sessions | Work |
|---|---|---|
| D.1 | 0.5 | this spec (done) |
| D.2 | 2 | Hunter package in the engine (0.5); pace check on the D168 reading and B6 on fresh seeds (1); DM1-DM7 cells with `applyDemo()` (0.5) |
| D.3 | 3.5 | Engine 1 (`demo` gate: cut, `demoEnd`, cap, hall list, board bands, `applyDemo`, tests, engine-api rows); UI 2 (build flag, no URL switches, hide list, demo-end screen, zone 2 line, storage prefix and Start over, cap display); Lead 0.5 (build, review) |
| D.4 | 3-4 | owner-led proof slice, then the zone 1-2 pass (UI); depends on the owner |
| D.5 | 1.5 | Content 1 (the review page: every line, name and number on the demo's screens); Lead 0.5 |
| D.6 | 2.5 | QA 1.5 (5.1-5.4); fixes 1 |
| D.7 | 3 | panel 1; fixes 1.5; re-run 0.5 |
| D.8 | 0.5 | Lead support; the owner's own play |
| D.9 | 0.5 | package: demo.html and a short readme |
| **Total** | **about 17-18** | Order: D.2 and D.3 together; D.5 and D.6 once D.3 builds; D.7 after D.6; D.4 when the owner starts it; D.8, D.9 last |

---

## 9. Open questions for the owner (the team builds on the default)
| # | Question | Default |
|---|---|---|
| Q1 | The Furnace warns that overspending makes Oruvath stronger, and the demo has no Oruvath. Keep the Furnace exactly as in the full game, or soften it in the demo? | Keep it as in the full game: the demo teaches the real game, and the Dimming still makes tolls cost places; **Lead call 2026-11-26 (draft, the owner may reverse it): the demo shows the demo Furnace lines (`TUTORIAL.demo` G5, H16, H17 and `DEMO_TEXT.furnaceLine`) and no "Boss +N %" on the meter, since no demo run meets the boss** |
| Q2 | Should demo progress carry into the full game, and should the demo-end screen say so? | No promise: the demo saves under its own keys and the screen says only that the full game goes on; an import can be added later (about 0.5 session) |
| Q3 | A player who closes the tab mid-run loses that run (XP up to the last zone arrival is kept). Add run resume for the demo? | No resume (saves about 1.5 sessions); runs are about 13 minutes. **Superseded by R7-3 (2026-12-11, draft): blind round 7's returning player found the lost run the most serious problem; the run is saved and continued from the title, in the demo and the full game (engine-api.md 17)** |

---

## 10. Constant table
| Name | Value | Use |
|---|---|---|
| DEMO_LAST_ZONE | 2 | leaving this zone ends a demo run (1.2) |
| HERO_MAX_DEMO | 7 | hero level cap in the demo (3.1) [inference; DM1] |
| DEMO_HALL | satchel, hushbell, lesson, bearing, quartermaster, cartographer, quick_study | hall entries sold in the demo with `hallDemo` (3.2, R5-2b B0, draft) |
| DEMO_HALL_R4 | satchel, vigor, edge, quick_study, pockets, cartographer, quartermaster | the hall with `hallDemo` off (3.2) |
| META_DEMO | hushbell 60 (start kit), lesson 70 (skill), bearing 80 (skill) | the demo hall's play-changing entries (3.8, draft) |
| HUSHBELL_CHARGES | 1 | Stillchime's rings a zone, refilled on arrival (3.8 B1, draft) |
| HUSHBELL_SLOT | 1 | the item bar slot (key 9) Stillchime starts on (3.8 B1) |
| LESSON_ROGUE_CP / LESSON_ROGUE_CD | 1 / 2 (CP 2 before R5-2c) | Cut Short: combo points and cooldown rounds (3.8 B2, draft) |
| LESSON_MAGE_THAW | 0.50 | Thawfire: Ember Bolt's extra damage on a Chilled or Frozen target (3.8 B2, draft) |
| LESSON_HUNTER_POUNCE | 1.00 | Pounce: the companion's next attack's extra damage (3.8 B2, draft) |
| LESSON | rogue cut_short (throat_jab), mage thawfire (ember_bolt), hunter pounce (muzzle_shot, lay_trap) | the lessons' ids, names and spells (3.8 B2) |
| BEARING, BEARINGS | 3.8 B3 | the six Bearings (class, option, kind) and each class's pair, attack first |
| BEARING_KNIFE_MULT | 1.5 | Fleet Hand: × Ambush (3.8 B3, draft) |
| BEARING_VEIL_SAP | 1 | Wile: Sap turns; a woken sapped enemy is off balance (3.8 B3, R5-2c, draft) |
| BEARING_PYRE_SPELLS | 1 | Flare: Gathered Power's extra spells (3.8 B3, draft) |
| BEARING_RIME_CHILL | 2 | Glaze: turns of the Glyph's Chill on every enemy (3.8 B3, draft) |
| BEARING_PACK_TURNS / BEARING_PACK_DMG | 1 / 0.10 | Leash: Send the Pet's extra turns, the companion's extra damage (3.8 B3, draft) |
| BEARING_SNARE_STUN | 1 | Pitfall: the trap's extra stun turns (3.8 B3, draft) |
| HALL_POWER_PP | 3 pp | a new hall entry may move win and death rates at most this much (3.8, the design's 7.2; measure only) |
| DEMO_HALL_MAX_RANK | 1 | highest rank sold of each (3.2) |
| CONTRACT_BOARD_BANDS_DEMO | [[1, 1], [1, 2], [2, 2]] | board slot bands from the third run (4.3) |
| DEMO_GATES | 2.2 | the switches `applyDemo()` sets |
| DEMO_STORAGE_PREFIX | `tbwcr.demo.` | storage keys of the demo build (2.4) |
| DEMO_END_MAX_WORDS | 80 | words of the demo block on the demo-end screen (1.4) |
| DEMO_END_WINS | 3 | fights won in zone 2 that the demo end needs; fewer: the run ends early, outcome `left` (1.2a, draft) |
| DEMO_WELCOME_PARTS | 30, 20, 10 | the welcome's parts, one a run not left early, summing to LEGACY_WELCOME (1.2b, draft) |
| DEMO_SPELL | arcane_ward lvl 1, rime_burst lvl 6, muzzle_shot lvl 6 | the demo's spell learn levels (3.4, 3.5, draft); full game 4, 10 and 12; muzzle_shot only with `dangerDemo` (DEMO_SPELL_GATE, R5-2 A3) |
| DEMO_SPELL_FIGHTS | shadowstep_strike, throat_jab, rime_burst, mark_prey, muzzle_shot lvl 3 | the next spells at hero 2 with `fightsDemo` (3.5, R7-4a, draft); read over DEMO_SPELL |
| LEAD_ORDER, LEAD_HP_DEMO, LEAD_LOOT_STEP | caster, mender, skulker, brute, beast, guardian; 1.6; 1 | the lead enemy with `fightsDemo` (3.10, R7-4c, draft) |
| DEATHBLOW_FLOOR | 0.40 | a damaging Deathblow's plain estimate is at least this share of its target's maximum health at the fight's start (3.7 A1, draft) |
| DEATHBLOW_REPEAT_TURNS | 4 | a special enemy's Deathblow comes back every this many turns after SIGNATURE_TURN (3.7 A2, draft); the design's 3, raised to its lever 4 by the first sim pass (DM4, docs/reports/demo-danger-2026-12-02.md) |
| DEATHBLOW_REPEAT_HERO | 3 | hero level (at a fight's start) from which A2 applies (3.7, draft) |
| STAGGER_CAP | 0.60 | the most damage a STAGGERED status takes off its enemy in a danger demo run, however many wind-ups were stopped (3.7, R5-2b item 0, D193, draft) |
| DEMO_FINALE_OPEN_WINS | 2 | fights won in zone 2 after which every way out starts the finale first (1.2c, R5-2b C, draft) |
| FINALE_HP_MULT | 0.80 | × the finale boss's HP, the dungeon boss variant (1.2c, draft) |
| FINALE_HP_FIRST | 0.80 | × his HP in a profile's first run (1.2c, draft): the design's lever, applied after the R5-2b sim pass (DM12) |
| WALK_SPECIAL_GAP | 1 | walking never enters a dungeon or elite more than this many power levels above the hero (3.6, R6-1 item 2, draft) |
| MAWGRIM_HP_MAGE / MAWGRIM_MAGE_HEROES | 0.95 / [3, 4] | × zone 2's dungeon boss's HP for a Mage started at hero 3-4 (3.7, R5-2d Mage lever for DM4, draft) |
| FINALE_HP_ROGUE | 0.65 | × the finale boss's HP for a Rogue (1.2c, R5-2c Rogue lever for DM4, draft) |
| AUTO_ROUTE_HP / RECAP_SPEED / WALK_STEP_MS / WALK_MIN_MS (src/ui/app.js) | 0.50 / 4 / 400 ms / 60 ms | the walking mode's health stop, the recap's speed, the walking step's pause (3.6, R5-2c E, draft) |
| EMBER_CD_DEMO / KEEN_CD_DEMO | 3 / 3 | Ember Bolt's and Keen Shot's cooldowns with rotationDemo; 0 turns one off (3.9, R6-2, draft) |
| THAW_BASE | 0.25 | every demo Mage's Thawfire (3.9, R6-2, draft) |
| FINALE_LEVEL_FROM_HERO / FINALE_ADD_LAG / FINALE_HP_MAGE_HIGH | 5 / 1 / 0.85 | the finale at the hero's power level from hero 5, adds one below; the Mage lever (D205) (1.2c, R6-3, draft) |
| FINALE_XP_AS | elite | the kind whose kill XP the finale boss pays (1.2c, R5-2c, D195, draft) |
| FINALE_LEGACY | 10 | Legacy points of a won finale, the line "Finale won" (1.2c, draft) |
| FINALE_WEIR_STAGGER | 1 | STAGGERED stacks the finale boss starts with when zone 2's dungeon was cleared this run (1.2c, draft) |
| FINALE_FIRST_WIN_MIN | 85 % | DM12: the finale's first-run win rate, planner and greedy, at least (1.2c, draft) |
| STORY_XP_FRAC_DEMO | 0 | the zone story's experience share in a demo run, where the story pays on the expedition map too (4.3a, R7-2 item 6, draft; STORY_XP_FRAC 0.90 elsewhere) |
| DEMO_RARE_MIN_STEPS | 3 | a zone 1 Elite node fewer steps than this from the hub is no rare for a hero who started at level 1-2 (3.7 A4, draft) |
| DEMO_RARE_HERO_MAX | 2 | the highest hero level at the run's start for which DEMO_RARE_MIN_STEPS applies (3.7 A4, draft) |
| DEMO_HERO_XP_FIRST | 900 | hero XP to level 2 in the demo (3.5, draft); full game 1 800 |
| HERO_XP_DEMO | 900, 2 030, 2 080, 2 280, 2 330, 2 430, then HERO_XP_ECON2 | the demo's hero XP table (3.5, draft): DEMO_HERO_XP_FIRST, the rest of 1 800 spread over levels 2-6 |
| DEMO_CLASS_BIAS | 1 | chance a demo run's generated gear carries the class's main stat (4.3, R5-1, draft) |
| DEMO_FIRST_CONTRACT | cull | the kind of the second run's one offer in the demo (4.3, draft) |
| DEMO_RUN_XP | 2 000 | hero XP of a later demo run, planner (3.1) [inference] |
| DEMO_FUZZ_RUNS | 200 | random-action runs per class for A2 |
| DEMO_BOARD_SEEDS | 200 | seeds for A5 |
| DEMO_LONG_SESSION_MIN | 120 | minutes of the long-session check (5.4) |
| DEMO_HEAP_GROWTH_MAX | 1.5 | heap at the end over the heap after run 1, at most (5.4) |
| DEMO_LOAD_S | 3 | seconds from opening to hero select, at most (5.4) |
| DEMO_FILE_MB_MAX | 3 | size of demo.html, at most (5.4) |
| DEMO_FRAME_P95_MS | 20 | frame time p95, at most (5.4) |
| DEMO_PANEL_ACTIONS | 400 | actions per blind tester (5.5) |
| DEMO_STUCK_ACTIONS | 20 | actions with no way on that count as stuck (5.5) |
| DEMO_PLAY_AGAIN_MIN / MEDIAN | 6 / 7 | "would play again tomorrow", each / median (5.5) |
| DEMO_CLARITY_MIN | 6 | clarity score, each tester (5.5) |
| DEMO_CAP_MIN_LO-HI | 65-90 | DM1, pace minutes to the cap |
| DEMO_RUNS_LO-HI | 5-7 | DM2, runs to the cap |
| DEMO_FIRST_RUN_MAX | 28 | DM3, pace minutes of the guided first run to the demo end |
| DEMO_RUN_LO-HI | 10-17 | DM3, pace minutes of a later demo run |
| DEMO_DEATH_MAX | 12 % | DM4, runs dying in zones 1-2 per class and hero cell |
| DEMO_CLASS_SPREAD | 8 pp | DM4, largest class gap |
| DEMO_LEGACY_AT_CAP_LO-HI | 300-450 | DM6, cumulative Legacy points at the cap |
