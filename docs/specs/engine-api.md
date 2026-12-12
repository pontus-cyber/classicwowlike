# Engine API (src/rules.js)

Owner: Core Gameplay Engineer. Audience: UI/UX Engineer, Simulation & Balance Engineer, QA.
Status: M1 1.1, 2026-11-09; updated 2026-11-09b (rule helpers on the API, `hpLost`, `regen`, level-up gains,
no heal events of 0, boss counters); 2026-11-10 (M2 v3: `resurrectCharges`, rounded Echo lines, Ricochet Bolt
bounce data in `spellInfo`, older meta ranks); 2026-11-10b (M2 v4: `bossPar`, `zoneDanger`, Wayfinder removed, owned ids
not in the catalogue ignored); 2026-11-10c (M2 v5: Starforged Arms removed, `state.meta` without `starforged`);
2026-11-10d (combat v2, rules 7.10-7.13: intent tracks, the engage round and `ENGAGE`, OFF_BALANCE, pack roles,
`STATE_VERSION` 2; marked "(combat v2)"); 2026-11-10e (expedition map, rules 1.9: `mapMode`, `MOVE`, `PASS_THROUGH`,
`TAKE_ROAD`, `RING_BELL`, the expedition `mapView`; section 10; marked "(expedition)"); 2026-11-10f (heat, rules
1.7.1-1.7.4 and 1.9.10: `heatView`, `heatPreview`, the node's entry state, `xp` and `gold` `heat`, the summary's
`heat` block; section 11; marked "(heat)"); 2026-11-10g (combat v2.1, rules 7.10 and 7.12: wind-ups on the signature
turns, the EMPOWERED and STAGGERED stacks with the `empower` and `stagger` events, Disrupt; marked "(combat v2.1)");
2026-11-11 (dev tools, owner feedback 2026-11-11 07:41: `debug`, section 12, a dev-only API; marked "(dev)"); 2026-11-11b (owner feedback 08:11 and 08:14: `pendingTicks`, the DoT preview, section 6.1; `talentInfo`, talent
totals; marked "(preview)"); 2026-11-11c (tuning pass M2b v6, docs/specs/changes-m2b-v6.md: new numbers in `C`, the end
boss's BOSS_DMG_MULT, the Packed Satchel free potion; marked "(M2b v6)"); 2026-11-11d (M2b v7, docs/specs/changes-m2b-v7.md
B-C, D68-D70: time in whole tolls; `state.time`, the `time` event, `heatView.time`, `heatPreview.time` / `timeAfter`,
`mapView` `zt`, `moves[].time` / `passTime`, `walkTime`, `travelTime`, `bell.channelTime`, `dim { grace, frontHops,
frontTime }`, the summary's `time`, `timeAtBoss`, `heat.timeByState` and `expedition.zones[].time`, `debug.setTime` and
`build({ time })`; the line rounded up per zone and the Dimming's front in integers; `STATE_VERSION` 3; marked "(M2b v7)");
2026-11-11e (tuning pass M2b v8, docs/specs/changes-m2b-v8.md rows 1-9: new numbers in `C`, `zoneDanger`'s early factor,
the free potion at FREE_POTION_MULT with the event's `mult`, `potionInfo`; marked "(M2b v8)"); 2026-11-11f (start camp and contracts,
docs/specs/expedition.md 2-3, task 2b.5, expedition runs only: phase PREP, `prepView`, `contractView`, the PREP actions,
`TAKE_HUB_CONTRACT`, `USE_SPYGLASS`, the `prep`, `contract` and `spyglass` events, `mapView` site marks and `spyglass`, the
summary's `expedition.contracts` and the Echo lines `contracts` and `reserve`; section 13; marked "(prep)"); 2026-11-11g
(tuning pass M2b v9, docs/specs/changes-m2b-v9.md rows 1-4: new numbers in `C`, `zoneDanger` with ZONE_DANGER_STEP 0.45;
marked "(M2b v9)"; tuning pass M2b v10, docs/specs/changes-m2b-v10.md rows A1-A3, B1-B4, C1: contract XP without the
level-difference modifier and `reward.xp` in `prepView` / `contractView`, new numbers in `C`, the Dungeon's
DUNGEON_DIM_HOLD in `dimAt`, `mapView` and `heatView`, the engine defaults of 13.4 confirmed; marked "(M2b v10)");
2026-11-11h (the flip package M2b v11, docs/specs/changes-m2b-v11.md rows 1-4 and 8: new numbers in `C` (EXPED_DROP_MULT,
EXPED_DUNGEON_BOSS_DROPS, TIME_DIM_FIGHT 2, the Delve's price 1, BEASTCALL_HORN_CD and its gated value); the meta catalogue
of expedition.md 8.2 in `C.META` (Cartographer, Old Hand, Quartermaster with `mapMode: 'expedition'`; Scout's Eye and
Swift Boots with an `expedition` effect) and its effects in runs with the start camp; marked "(M2b v11)");
2026-11-11i (M2b v12, docs/specs/changes-m2b-v12.md rows 1-2 and the gated row 5: EXPED_DROP_MULT 1.9, the Delve's price
2, DUNGEON_DIM_HOLD and BEASTCALL_HORN_CD_GATED removed from `C` (the Dungeon dims by its hops in `dimAt`, `mapView` and
`heatView`), the new TIME_DIM_ESCAPE in the settle step, `heatPreview`'s `dimFight` tolls and the autoplay map policy,
`exp.outward`, RICOCHET_BOUNCE_FRAC and its gated value; marked "(M2b v12)"; the row-5 gate passed, so RICOCHET_BOUNCE_FRAC is
0.30); 2026-11-11j (M2b v13, docs/specs/changes-m2b-v13.md rows 1-6: the Deathblow flag and estimate on track entries and
intents, summed EMPOWERED / STAGGERED values with their Deathblow share, the player status MAIMED and `potionInfo`'s cut amount,
the `empower` / `stagger` / `heal` event fields, autoplay rule E2, `state.met` and the gated switches `C.GATES`, and the views
`windupView`, `autoplayEngage` and the map's Deathblow fields (section 6.2); marked "(M2b v13)"); 2026-11-12 (M2b v14,
docs/specs/changes-m2b-v14.md rows 1, 2 and 4: autoplay rule H, the PASS that keeps STEALTH while every living enemy is SAPPED,
`C.GATES` on by default with the new `sapHold` and `passStealth`, a hidden elite's `deathblow: { type }`, `autoplayEngage`'s
`wait`, and in `windupView` the Sap answer's `wait` / `stealth` and the PASS answer; marked "(M2b v14)"); 2026-11-12b (D116,
the flip: `newRun`'s defaults are `mapMode: 'expedition'` and, on the expedition map, `prep: true`, so a new run starts at
the start camp; the rows map is an option (`mapMode: 'rows'`) for the simulator and the Dev menu; `debug.build` follows;
default since D116; docs/handoffs/engineer-2026-11-12b.md; marked "(D116)"); 2026-11-12c (M2b v15, docs/specs/changes-m2b-v15.md
rows 1, 2 and 4, D123-D125: the Swift passage of a Road (rules 1.9.7: the `swift` event and the `xp` event's `why: 'swift'`,
`mapView.swift`, `heatPreview`'s `swift`, `stats.exp.swift` and the summary's `swift` counts), `C.ROAD_SWIFT_TOLLS`,
`C.ROAD_SWIFT_XP_FRAC`, the switch `C.GATES.swiftRoad` (off since D126, report 2026-11-12c; the rule stays),
`debug.nextZone` without the Swift passage; marked "(M2b v15)"; D126: `C.GATES.mawgrimHp` and content `gated` removed,
Mawgrim's hpMult 0.95 is its content value); 2026-11-12e (D132: the start camp's board drawn across the run,
`C.CONTRACT_BOARD_BANDS` and the switch `C.GATES.boardAcrossRun`, on; section 13.1; marked "(D132)"); 2026-11-13 (D133:
autoplay's start camp buys the Ember of Return first, the switch `C.GATES.autoEmberFirst`, on; section 13.4; marked "(D133)");
2026-11-13b (M3 3.4, docs/specs/m3-onboarding.md 5 E1-E8, D135, D137, D138: `newRun`'s `tutorial` option, the guided first run on
TUTORIAL_SEED with the overlay of CONTENT.tutorial, the rescue, `SKIP_GUIDE`, the beats and `tutorialView`, the profile's `guide`
and `welcome` with `migrateProfile` and `setGuide`, the Echo line `welcome`, the summary's `tutorial` block, `debug.resetOnboarding`;
section 14; marked "(M3)"; runs without the option are unchanged, checked run for run in qa/engine/s18); 2026-11-13c (M3 3.7, D142
items 1 and 5: the guided zone's Roads closed until Gorrak's fight has ended, `TAKE_ROAD` refused on a closed Road, `mapView`
Road nodes `closed` and `onRoad` false there, `tutorialView.roads` and `elite.outcome`, G13's line `G13.closed`, the autoplay's
way to Gorrak, G10 on the map only, G12's return cap `C.ONB_LINE_RETURNS`; sections 14.1-14.4; marked "(D142)"); 2026-11-13d
(D143: Gorrak's gate after S3, 14.1; D144, the blind tester pilot's engine and content follow-ups: `trainerView`, `offBalance`'s
`shield` and `absorbs`, `spellInfo`'s `hit` and `hitAll`, `windupView` answers' `chance`, `mapView`'s grind `waves` and the
guided zone's `guided` marks, a guided Quest node's quest from its role, and the reward choices' class bias with the switch
`C.GATES.rewardPrimary`, on (rules 8.3); docs/handoffs/engine-2026-11-13d.md; marked "(D144)"); 2026-11-13e (D146: zone 2's
inner-ring quests keep zone 1's cap, `C.QUEST_CAP_Z2_RINGS` and the switch `C.GATES.zone2InnerCap`, on; rules 1.9.3, 2.1);
2026-11-14 (D147: a guided rescue starts no fight and `C.ONB_RESCUE_MAX` rescues end the guide, `guideSkipped` `why`,
`tutorialView.rescueMax`, 14.2-14.5; zone 1 enemy damage `C.Z1_DMG_MULT` up to `C.Z1_DMG_MAX_LEVEL` in `zoneDanger`, the
switch `C.GATES.z1Dmg`, on (rules 7.6); marked "(D147)"); 2026-11-14b (D149: the guided zone's marked wind-up on the enemy's
turn `C.ONB_WINDUP_TURN` (1), 14.1, marked "(D149)"; draft, docs/handoffs/engine-2026-11-14b.md: G8's joint line gives way
after the engage round (ui-2026-11-14 finding 1), 14.4; content `guide.rescueLeftLine` and `guide.skipLine` for the UI, 14.2); 2026-11-14c (draft, docs/handoffs/engine-2026-11-14c.md: from round 2 G8's own line only while `windupView` lists an answer, 14.4; content `guide.roadsOpenLine`, 14.2); 2026-11-14f (D152, docs/specs/changes-m3-v2.md, docs/handoffs/engine-2026-11-14f.md: the lean first run, `prepView.first` and `unspent`, `contractView` null, no hub offer, `mapView.bell.hidden`, summary `firstRun`, 13.1-13.4, 10.3-10.4; Gorrak's bounty and event `bounty`, every fight counts (`tutorial.fights`, `tutorialView.elite.fights` and `left`), the held corridor (`mapView` node `held`, `tutorialView.hold`), 14.1-14.4; the steady Dimming (`mapView.dim` `steady`, `maxPerToll`, `nextIn`, `nextCount`, `count`, `total`, `shift`, texts `dimming_pace`) and the rescue's pause and fall-back (event `dimBack`), section 5; switches `C.GATES.firstRunLean`, `gorrakBounty`, `guidedHold`, `steadyDim`, `rescueDim`, all on; marked "(M3 v2)"); 2026-11-18 (Legacy phase 1, engine side, D154-D155, docs/specs/legacy.md, draft: the switch `C.GATES.legacy`, **off**; with it on, a Legacy run (`state.legacy`) and the version 3 profile, `heroView`, `heroesView`, `shownLevel`, `powerOfLevel`, `heroXpToNext`, `ABANDON_RUN`, the events `heroMax` and `abandon`, `levelUp.heroLevel`, `zone.band`, `camp.level`, `debug.setHero`; section 15; marked "(Legacy)"; with it off every run, profile and view is as before, checked run for run in qa/engine/s23).
2026-12-11 (R7-3, draft, docs/handoffs/engine-2026-12-11-r7-3.md: saving the run in progress, section 17; no rule changed).
Units: every time value of the API is a whole number of tolls (1 toll = 1 former in-game hour, D69); there are no hours.
Rules authority:
docs/specs/rules.md (section numbers below refer to it).

The engine is pure and seeded (D5): no DOM, no clock, no `Math.random`, no globals. ES modules (D13); Node
runs `src/rules.js` directly and the browser loads the same files. Every number lives in `src/constants.js`
(exported as `C`). The front end never contains rules: it reads the state, offers `legalActions(state)`, sends
the chosen action to `step`, and animates the returned events.

## 1. Functions

```js
import { newRun, legalActions, step, autoAction, summary, serialize, deserialize } from './src/rules.js';
import { CONTENT } from './src/content/index.js';

let state = newRun({ classId: 'mage', seed: 12345, content: CONTENT }); // phase CREATE
({ state } = step(state, { type: 'START_RUN' }));                         // phase ZONE_HUB
const { state: next, events } = step(state, legalActions(state)[0]);
```

| Function | Returns | Notes |
|---|---|---|
| `newRun({classId, petId, name, seed, profile, content, mapMode, vision, dimming, prep, tutorial})` | state (phase CREATE) | All fields but `content` optional. `seed`: integer, normalised to uint32; the front end draws a random seed (the engine never does). `profile`: meta profile (`newProfile()` if omitted). `content` is validated (structural) and deep-frozen. (expedition) `mapMode`: `'expedition'` (rules 1.9, section 10; the default since D116) or `'rows'` (the classic map, rules 1.4; an option for the simulator and the Dev menu); `state.mapMode` keeps it. `vision`: expedition only, `{ guide, charts, pathfinder }` booleans (Local Guide, Region Charts, Pathfinder, rules 1.9.5); a test and measurement option beside the start camp and the catalogue, which give them too (M2b v11). `dimming` (D50): expedition only, `false` plays the run without the Dimming (rules 1.9.6; a measurement option for B44), default `true`. (prep) `prep`: expedition only, `true` starts the run at the start camp (phase PREP) and plays contracts (section 13); (D116) left out, it is `true` on the expedition map (the default since D116) and off on the rows map; `false` plays the expedition map exactly as before task 2b.5; `true` with `mapMode: 'rows'` throws. (M3) `tutorial`: `true` plays the guided first run (section 14; the expedition map with the start camp only, and CONTENT.tutorial is needed; else it throws), default `false`. (M3) The profile is read through `migrateProfile` (it gains `guide` and `welcome`). Throws on invalid content/class/pet/mapMode/vision/dimming/prep/tutorial. |
| `legalActions(state)` | action[] | Every concrete legal action. `SET_NAME` and `SET_SEED` take free values and are not listed (they are legal in CREATE). |
| `step(state, action)` | `{ state, events }` | Pure: the input is never changed. Throws `IllegalActionError` (`err.code === 'ILLEGAL_ACTION'`, message names the reason) on an illegal action. |
| `stepInPlace(state, action)` | events | Same, but changes `state` in place (no copy). For simulators that own their state. |
| `isLegal(state, action)`, `whyIllegal(state, action)` | bool / string or null | Validation without applying. |
| `autoAction(state)` | action or null | Deterministic. In combat: the autoplay policy of rules 7.9. Elsewhere: a simple default policy (talents, gear, bar, hub, map, rewards, camp) so a headless run goes from CREATE to SUMMARY. `null` only in ENDED. |
| `fightsDemo(state)` | boolean | R7-4 (D209, draft): the R7 fight rules apply (a demo run with GATES.fightsDemo): the next spells at hero 2 (`C.DEMO_SPELL_FIGHTS`), the lead enemy (rules 7.12 "The lead": enemy `lead`, `fight.lead`, `fight.leadAnswered` 'stop' or 'kill'; events `lead` { u, name, arch } and `leadStopped` { u, by, step }; the fight's later drops one rarity step). |
| `lootDemo(state)` | boolean | R7-5 (D209, draft): a demo run with GATES.lootDemo: reward choices (`node.rewards` items of quest, story, contract and bounty) roll at max(node level, hero power level), uncommon or better, one slot each (rules 8.4 "Demo reward choices"). |
| `dimCostDemo(state)` | boolean | R7-8 (D209, draft): a demo run with GATES.dimCostDemo (demo.md 3.11). |
| `rotationDemo(state)` | boolean | R6-2 (draft): the demo rotation applies (a demo run with GATES.rotationDemo): DEMO_SPELL's Ember Bolt and Keen Shot cooldowns, Thawfire THAW_BASE for every Mage (event `thaw` { u, pct }; with Finer Training the `lesson` event as before), autoplay's Mage rotation. |
| `walkAction(state)` | action or null | R5-2d (draft; the UI's Autoplay "fights and walking"): `autoAction`, except that once `zoneGoalsDone(state)` a map step (MOVE, PASS_THROUGH, TAKE_ROAD, RING_BELL) becomes the way out (the map policy's leaving branch: TAKE_ROAD on the Road, the Bell when the way out crosses the Dimming and a charge is left, else the next step of the cheapest way). `autoAction` is unchanged. R6-1 item 2 (draft): while it asks `autoAction`, places more than WALK_SPECIAL_GAP (1) power levels above the hero (an unbeaten dungeon's boss, an elite) do not score, so walking never enters them. R7-2 item 9 (draft; blind round 7 returning: the Hunter's bar reordered itself under walking): it never returns `SET_BAR` or `SET_ITEM_BAR`: the player's bars stay as the player set them (a spell learned at a trainer still takes the first empty slot). |
| `storyChain(state)` | boolean | R7-2 item 6 (draft): the zone story (rules 2.1: the STORY_QUESTS-th quest of a zone pays STORY_XP_FRAC and a rare item choice) pays in this run: the classic map, or a demo run (the full game's expedition map with the start camp keeps it retired, expedition.md 3.2). The UI promises it only then. |
| `zoneGoalView(state)` | object or null | R7-2 item 8 (draft): on an expedition zone map, the zone's goal for the map header: `{ quests: { done, need (STORY_QUESTS), left (quest places not done and not Dimmed) }, story (storyChain), gate (the guided zone's elite's name while its Roads are closed, else null), next (the next zone's name), done (the quests part: STORY_QUESTS done, or none left) }`; null elsewhere. |
| (R7-2 Q1, D208) | | A demo run's player has `barEdited` (true after a SET_BAR; on the hero record too): until then a level-up places its new spells once in autoplay's bar order (event `bar` { bar, by: 'level' }); after it they take the first free slots. |
| `thawSpell(state)` | spell id or null | R7-2 item 1 (draft): the hero's spell that ends a freeze now: 'ember_bolt' for a Mage with Ember Bolt on the bar and Thawfire (the demo rotation, R6-2, or Finer Training, R5-2b B2), else null. A `FROZEN` track cancel then carries `thaw`. |
| (R6-1 item 8) | | `walkAction` first steps to the nearest open site (not done, not Dimmed, enterable, at most WALK_SPECIAL_GAP above the hero) of a contract held for the zone (MOVE onto it at the end); `contractView` gives an active held contract `lostIn`: the tolls until the Dimming leaves it fewer open sites than it still needs (draft). |
| (R7-7) | | (draft; docs/handoffs/design-2026-12-12-r7.md 5.2, D209) In a demo run `walkAction` spends no talent point: `autoAction`'s SPEND_TALENT step is left out (as SET_BAR is since R7-2), so a free point waits for the player; the UI's walking mode stops for it. `autoAction` itself still spends them (the bots, the sims, the UI's AUTO). |
| `zoneGoalsDone(state)` | boolean | R5-2d, R6-1 item 1 (draft): on an expedition zone map with no loot, service, node or fight (not the guided zone while its Roads are closed): no seen Quest node left open (not done, not Dimmed, not barred), the power level at the top of the zone's band (`zoneTop` of its ring rule; outside Legacy the exit level), no contract held for this zone whose sites the Dimming has not all taken; in a demo run's last zone also the finale due or the demo's wins made. (R5-2d asked only the next zone's band, which run 1 met at once: zones 1 and 2 share the band 1-2.) |
| `summary(state)` | object or null | Run summary (rules 9) incl. Echoes breakdown (11.1): `echoes = { lines: [{ id, count, each, echoes }], base, oathMult, total }`; a line's `echoes` is `round(count × each)` (half away from zero, M2 v3; `each` can be fractional), `base` the sum of the lines, `total = round(base × oathMult)`. Show `echoes` per line. (heat) Line `heat`: fights won in heat ("Fights won in heat"); block `heat` (section 11.3). (M2b v7) The run's time is `time` and the time at the end boss `timeAtBoss` (whole tolls; null before the boss; were `hours`, `hoursAtBoss`). Available any time after START_RUN. |
| `serialize(state)` / `deserialize(str, content)` | string / state | The content tables are not saved; pass the same `CONTENT` (version is checked). |
| `mapView(state)` | object or null | What the player may see of the zone map (rules 1.4). Rare elites, traps and vendor Embers are `null` unless the profile owns Scout's Eye. Use this, not `state.zone.rows`, to draw the map. Fight nodes list one archetype per enemy: quest and elite `archetypes`, grind `archetypes` (first wave) and (D144) `waves` (GRIND_MAX_WAVES), treasure `archetypes` (the guard; `[]` unguarded, combat v2), dungeon `fights` (one archetype list per trash fight) and `bossArchetype` (combat v2). (M2b v13) Elite nodes add `deathblow` (M2b v14: `{ type }` only while the name is hidden: a rare without Scout's Eye) and dungeon nodes `bossDeathblow` (section 6.2). (expedition) In an expedition run: the zone graph as the player sees it (section 10.3). null outside a zone. |
| `validateContent(content, {strict})` | string[] | Content checks (src/content/SCHEMA.md). |
| `migrateProfile(profile)`, `setGuide(profile, value)` | profile | (M3, section 14.5) A stored profile with `guide` and `welcome` (a profile without them and `runs > 0` loads as `'done'` and `true`, else `'todo'` and `false`); `setGuide` sets `guide` (`'todo'`, `'done'`, `'skipped'`; class select and Settings), throws `IllegalActionError` on another value. Pure. Call `migrateProfile` when the profile is loaded |
| `tutorialView(state)` | object or null | (M3) The guided first run for the UI (section 14.3); null in any other run and before START_RUN. Pure and cheap |
| `trainerView(state, level?)` | object or null | (D144) What a trainer would teach the character now (rules 2.7), any phase after START_RUN (null before): `{ learn: [{ id, lvl, cost }]` (spells it offers up to the character's level, not known, by level), `train: [{ id, tl, cost }]` (known spells trained below the level, TRAIN_ALL's order), `next` (the level of the next spell to learn, or null), `useful` (a lesson or a rank the gold covers: worth the toll; the autoplay's own test, nodes.js `trainerUseful`) `}`. Prices as the trainer asks them now (the Ledger's free first lesson only while a hub's trainer is open). The hub's welcome line reads `useful`: content `guide.hubTrainerLine` when true, else `guide.hubLine` (blind tester report 2026-11-13: both testers paid a toll for "Visit the trainer" at level 1, `{ learn: [], train: [], next: 4, useful: false }`). (Newcomer check 2026-11-15) `level`: an integer from 1 to MAX_LEVEL (else RangeError; default the character's level): the same offer as at that level with the spells known now (`learn` lvl <= level, `train` tl < level, `next` the lowest lvl above it, `useful` with the gold held now). One step can give several levels (a fight's XP, Gorrak's bounty); each `levelUp` event's "New at the trainer" banner reads `trainerView(state after the step, event.level)`, the hub card's "Next spell at level N" `trainerView(state).next`, so a spell is announced at its own level (the tester's Mage, levels 8 to 11 in one step, was told of Rime Burst, level 10, at level 8) |
| `heroView(state)` | object or null | (Legacy) The run's hero for the HUD (section 15.4): `{ classId, level, xp, xpToNext, atMax, power, start, gained }`; null outside a Legacy run |
| `heroesView(profile)` | array | (Legacy) Hero select: one card per class in `C.CLASS_IDS` order, null for a class without a hero (section 15.4) |
| `shownLevel(state, level)` | number | (Legacy) The level to show for an engine level: in a Legacy run 1 + round((level - 1) × 24 / 59) (the hero scale; power 65 shows 27), outside one `level` itself. Every level on screen goes through it (section 15.4) |
| `learnLevel(state, spell)` | number or null | (Legacy, D158 follow-up) A spell's learn level as shown: `spell` a spell id (`C.SPELL[id].lvl`, D157 numbers included) or an engine learn level. In a Legacy run the first hero level whose power level reaches it (legacy.md 1.7: the hero level that has it trained; Shadowstep Strike power 4 is hero 3, where `shownLevel` gives 2), outside one the level itself; null for an unknown id (section 15.4) |
| `zoneTierDmg(state, z?)` | number | (Legacy) The zone tier's damage factor of zone z (default the run's zone; the Camp, 7, plays zone 6's): `C.ZONE_TIER_DMG[z - 1]` in a Legacy run, × every template enemy's damage on top of zone danger; 1 outside one. `mapView.tierDmg` carries it in a Legacy run (section 15.4) |
| `powerOfLevel(H)`, `heroXpToNext(H)` | number | (Legacy) The engine's level of hero level H (`C.POWER_OF_LEVEL`), and the hero XP from H to H + 1 (`C.HERO_XP`; at 25 `C.HERO_XP_AT_MAX`) |
| `newProfile()`, `metaOffers(profile)`, `buyMeta(profile, id)` | profile / offers / profile | Meta catalogue between runs (rules 11.2). (Legacy) On a version 3 profile the balance is `legacy` (Legacy points), section 15.1. `buyMeta` throws `IllegalActionError` when not allowed. (M2b v11) The expedition entries are offered and bought as any entry; read `C.META[id].mapMode` (`'expedition'`: no effect on the rows map) and `C.META[id].expedition` (Scout's Eye, Swift Boots: the effect in an expedition run) to label them. |
| `xpToNext(L)`, `talentPointsFree(state)`, `itemScore(item, classId)`, `spellCost(state, id)`, `spellCooldown(state, id)`, `fleeChance(state)` | number | Display helpers so the UI never re-implements a rule. |
| `bagCapacity(state)` | number | Bag slots: `BAG_SLOTS` + meta Deeper Pockets (rules 8.7, 11.2). In CREATE it reads the profile. |
| `travelLevel(state)` | number or null | Level from which `TRAVEL_ON` is legal in the current zone (rules 1.5): exit level - TRAVEL_EARLY_LEVELS, one lower with Swift Boots ("Travel on at level N"). After the last row TRAVEL_ON is legal at any level. null outside a zone (CREATE, Camp, run over) and in an expedition run (no level gate, rules 1.9.7). |
| `resurrectCharges(state)` | object or null | Resurrect charges (rules 9, M2 v3): `{ boon, secondBreath, ember, now, boss }`. `boon`, `secondBreath`, `ember` = charges held. `now` = the sources a death would use, in order (`'boon'`, `'second_breath'`, `'ember'`), in the current fight (out of combat: on the journey); `boss` = the same in the end-boss fight, where Second Breath is not used ("not in the final fight"). Both `[]` under the Oath of Frailty. null before START_RUN. |
| `bossPar(state)` | number | Boss time par in tolls (rules 1.7, 11.5): BOSS_TIME_PAR, OATH_HASTE_TIME less under the Oath of Haste. Ascendancy counts full ASC_STEP_TIME past it; the Echoes speed bonus needs a kill at or under it. After START_RUN from `state.oaths`, in CREATE from the Oaths chosen so far (M2 v4). |
| `zoneDanger(level, variant = 'normal')` | number | Zone danger (rules 7.6): the damage multiplier the engine gives an enemy built from a template at `level`. `zd = 1 + ZONE_DANGER_STEP × max(0, level - ZONE_DANGER_FROM) / 10` for `'normal'` (quest, grind, Camp waves, summoned adds), `'elite'`, `'rare'`; `1 + DUNGEON_DANGER_FRAC × (zd - 1)` for dungeon `'trash'` and `'dboss'` (M2 v4: level 60 ×1.5 against ×2.0). Show `zoneDanger(...) - 1` as the extra damage; for a dungeon node use the trash level with `'trash'` and `bossLevel` with `'dboss'`. Not the end boss or the Shards. (M2b v8) Both forms are × `early = EARLY_DMG_MULT` (0.80) at `level <= EARLY_DMG_MAX_LEVEL` (20), else 1, and ZONE_DANGER_STEP is 0.45 (M2b v9: was 0.375): level 20 and below 0.8 (so `zoneDanger - 1` is -0.2 there: those enemies deal less), 21 1.045, 30 1.45, 60 2.8 (dungeons 1.9). (D147, draft) While `C.GATES.z1Dmg` is on (the default), `early` is × `Z1_DMG_MULT` (1.25) at `level <= Z1_DMG_MAX_LEVEL` (10): levels 1-10 give 1.0 (`zoneDanger - 1` = 0), levels 11-20 stay 0.8. |
| `V(L)`, `xpCurve(L)`, `diffMod(d)` | number | Rule helpers for estimates (read-only): value scale V (rules 8.5; prices and gold are multiples of it), the levelling polynomial (rules 4.3, defined for every L: `xpCurve(60)` is the event-XP base at CL 60 while `xpToNext(60)` is 0), the XP level-difference modifier for `d = CL - L` (rules 4.4). |
| `spellInfo(state, id, target)` | object or null | Tooltip data: name, level, tags, resource, cost, cd, cdLeft, tl, rank, `amount` (`{kind: damage|dot|ward|heal, amount or perTick, hits, school}`, base value before level/target/crit/variance; Ricochet Bolt adds `bounces, bounceFrac, bounceAmount`: the target takes `amount`, up to `bounces` other enemies take `bounceAmount` = round(amount before rounding × bounceFrac), M2 v3 40 %; D169 (legacy.md 2.4.3, draft): so does Keen Shot while Lost Technique I's passive applies, with KEEN_RICOCHET's targets and frac), `usable` and `reason` in a fight, content flavour `text`, `window` (combat v2: the spell deals damage and `target`, or for an AoE spell some enemy, is in an OFF_BALANCE window; cost 0 under Gathered Power shows in `cost`). (D144) `hit`: in a fight, the chance that its direct hit lands on `target` now (rules 7.2 step 3: 1 - (min(MISS_CAP, MISS_BASE + MISS_PER_LEVEL × levels above) + the target's dodge for a physical hit); 1 for an interrupt-tagged spell), null outside a fight, for a spell without a direct hit or for an AoE spell; `hitAll`: for an AoE spell, `[{ u, chance }]` per living enemy (each has its own roll: Rime Burst and Deadfall Trap control only the enemies they hit), else null. (D150, the owner's wrong-text list: Severing Flourish said "about 24 per combo point" and hit for 17 at 2 points) `amount.cp` for a finisher that scales per combo point: the points `amount` counts (the fight's, at least 1; 1 outside a fight): `amount` is a total, not per point; `est`: in a fight, the average damage of its direct hit on `target` now after the level difference, crits as an average and the target's armour, before a shield (spells.js `spellHitEstimate`: a finisher at the fight's combo points, Final Reckoning's execute and Rupture Venom's poison bonus included, single-spell talent bonuses not; measured: Severing Flourish at level 5, 2 combo points, on a level 5 Hedge Ogre: `amount` 36, `est` 31, average of 901 hits 30.9), null outside a fight, without a living `target` or direct damage, or for an AoE spell. (R7-2 item 1, draft) `thaws`: in a fight, the wind-up of `target` this cast would free by ending the freeze that holds it back (Thawfire: Ember Bolt on a Frozen enemy ends the freeze; the track's cancel by FROZEN, not yet done): `{ u, turn, round, id, name, deathblow }`, else null. Mark the spell ("Ends freeze") and do not offer it as the off-balance window's spell. |
| `defaultTarget(state)` | number or null | Autoplay's default target (rules 7.9): living, not HEXED or SAPPED (combat v2), mender > caster > others, lowest HP, lowest index; an enemy that was sapped this fight (`wasSapped`) only when no other such enemy lives (D48); HEXED or SAPPED enemies only when no other is left. null outside a fight. |
| `isEngageRound(state)` | bool | (combat v2) The fight is in its engage round (rules 7.10): round 1 of every fight but the end boss. `ENGAGE` is legal only then. |
| `engageOptions(state)` | array or null | (combat v2) The engage panel (rules 7.10), null outside the engage round: one entry per class option in the order strike, control, setup: `{ id, kind ('strike'|'control'|'setup'), name, targets, spells, disrupt, reason }`. `targets`: the enemy indices it may be used on (`[null]` for no target); Pre-cast has `spells: [{ spellId, targets }]` instead (bar spells castable at 0 mana). `disrupt` (combat v2.1): the targets on which this control option is **Disrupt** (an enemy immune to control, a dungeon boss, that shows a wind-up in turns 1..INTENT_TRACK_LEN; rules 7.10): label the option "Disrupt" there; `[]` for every other option and target. `reason`: why it cannot be used at all (e.g. the only enemy is immune to control and shows no wind-up: grey it out with this text). Option data (name, turns, multipliers): `C.ENGAGE_OPTION[id]`. |
| `engagePreview(state, action)` | object or null | (combat v2) What an ENGAGE action does to the tracks, for the engage panel's hover preview (rules 7.10). No draw, so it shows nothing the player cannot see. null when the action is not legal, else `{ enemies: [{ u, cancelled, offBalance, window, pet, stagger, disrupt }] }` with turn numbers: entries it cancels (Sap, Binding Glyph, Lay Trap, Disrupt, a Pre-cast Hexbind or Rime Burst; Sap and Hexbind only while no damage breaks them, Rime Burst only if it hits), those among them that leave the enemy OFF_BALANCE (heavy or cast: "OFF_BALANCE on turn 2"), turns FROZEN (a window), turns whose single-target hits go to the pet (Send the Pet), (combat v2.1) `stagger`: the cancelled turns whose entry is a wind-up (answered: STAGGERED), `disrupt`: true when the option is a Disrupt on this enemy (its one cancelled turn is the first visible wind-up). `thaw` (R7-2 item 1, draft): on a freeze the hero's own Thawfire can end, that spell's id (the cancels hold while it does not hit that enemy). Send the Pet answers a heavy wind-up among its `pet` turns too while the pet lives (rules 7.13 (3)); the preview lists it under `pet` only. Damage options change no entry. (M2b v6) Sap's `cancelled` lists turns 1..SAP_TURNS (4), one more than the engage round's track shows; `offBalance` and `stagger` can name only turns that have an entry. |
| `offBalance(state, enemyIdx)` | object or null | (combat v2) The OFF_BALANCE window on an enemy (rules 7.13): `{ status ('OFF_BALANCE', or 'FROZEN', which counts as OFF_BALANCE while it lasts), taken, crit, rounds, shield, absorbs }`; (D144) `shield`: the enemy's shield (Bolster, Self Shield), taken before its health, 0 without; `absorbs`: `shield` >= the average hit of the class's main attack on it now (the window's bonus included; spells.js `mainHitEstimate`), so a hit goes whole into the shield: show the off-balance hint's shield line (content H05 `alt.shield`), not "spend your big hit now" (blind tester report 2026-11-13, casual s0193: a crit for 0, 88 absorbed); (D150) `bigHit`: a big hit can be cast on it now (spells.js `bigHitReady`: a bar spell castable now that is a damage or DoT finisher, which needs a combo point, a burst, a nuke or builder with a cooldown, or a pet attack with one; combat-v2.md 6's payoff spells): show H05's line only then (the blind tester got "Spend your big hit now" at 0 combo points); null when there is none. Highlight bar spells with `spellInfo(...).window`. |
| `pendingTicks(state, unit)` | array, object or null | (preview) The DoT preview (owner feedback 2026-11-11 08:11): what the ticks at the end of the current round (rules 7.1 step 5) will do if nothing else happens before them, one entry per unit they touch, in tick order (player, pet, enemies). With `unit` (`'player'`, `'pet'` or an enemy index): that unit's entry or null. null outside a fight. Fields and guarantees: section 6.1. |
| `freePotion(state)` | bool | (M2b v6) Packed Satchel's free potion (rules 7.5): true while the current fight's free potion is unused, so the next potion the player drinks (an item with `C.CONSUMABLE[id].potion`: Healing, Mana or Greater Healing Draught) costs no turn. false outside a fight, without the unlock, once used, and while the player's action is skipped. Mark the potions on the item bar "free" while it is true. (M2b v8) The free potion restores FREE_POTION_MULT (0.5) × its normal amount ("Free action, half strength"); `potionInfo` gives the amount. |
| `potionInfo(state, itemId)` | object or null | (M2b v8) What one use of a consumable restores now (rules 8.6, 7.5): `{ id, free, mult, heal, mana }`. `heal` (HP) and `mana` are the amounts before the cap at max HP and max mana, potion uniques included (rules 11.3), 0 when it restores none (Purifying Tonic, Spark Flask). `free`: in a fight, this use would be Packed Satchel's free potion (`freePotion(state)` and a potion); then `mult` is `C.FREE_POTION_MULT` and the amounts are that share of the normal ones, else `mult` 1. The engine's own numbers (the same function resolves the use): show them, never recompute them. The `heal` / `mana` events of the use show what was restored after the cap. (M2b v13) `maim`: the MAIMED share (rules 7.5; `C.MAIM_HEAL`, 0 when not MAIMED); while MAIMED `heal` is already the cut amount, × (1 - maim) rounded once, as the use heals. null for an id that is not a consumable, or before START_RUN. |
| `windupView(state)` | array or null | (M2b v13) Every wind-up on the enemies' tracks with its Deathblow flag, estimate, stakes and the player's answers now ("answers ready"); section 6.2. null outside a fight.. (M3 v3, D153, changes-m3-v3.md 4) A Deathblow item has `firstDeathblow`: true while the class has ended no fight with a Deathblow on this profile (`profile.deathblowMet`), so the prompt names the answer and its key; false from the next such fight ("Stop it.", no answer ring; UI). (R4-2, draft) Every item has `hi` and `crit`, its estimate at the top roll and as a crit at the top roll (`hitWorst`); every answer has `saves`: the player lives through that crit with it (a sure stop, IMMUNE, the pet; a ward whose WARD, the larger of the one held and the one it lays, leaves 1 HP; never a chance: a hit roll, Sap or Hexbind, a dodge, an image, STEALTH), true for every answer when the crit does not kill anyway (answers.js `savesFrom`). The UI shows "Avoid" on a defensive only when it `saves` |
| `hitWorst(est, hits = 1)` | `{ hi, crit }` | (R4-2, draft) The worst rolls of a hit whose estimate is `est` over `hits` hits (rules 7.2: the estimate is the middle roll; ±`DMG_VARIANCE`; an enemy crit × `CRIT_MULT`): `hi` every hit at the top roll, `crit` every hit a crit at the top roll. The lethal forecast's "about 179, up to 296 on a crit"; the bridge adds `crit` to every damaging track entry. (R7-2 item 1, draft) Taken from the per-hit estimate plus the half point its rounding can hide, so they are upper bounds: no roll exceeds them (a top roll of 104 had read "up to 103") |
| `autoplayEngage(state)` | object or null | (M2b v13) In the engage round, the ENGAGE autoplay plays by rule E2 on a special enemy's wind-up, for the hint "Autoplay will answer the Deathblow with <name>"; (M2b v14) `wait` when rule H will then wait a round ("..., then wait a round"); section 6.2. |
| `prepView(state)` | object or null | (prep) The start camp screen (expedition.md 2, 9.1), null outside phase PREP. Fields in section 13.2 |
| `contractView(state)` | object or null | (prep) The contract tracker (expedition.md 9.3) and the hub contract on offer, any phase of an expedition run after START_RUN; null in a rows run. Never names a site's node. Fields in section 13.3 |
| `talentInfo(state, talentId)` | object or null | (preview) Talent totals for the tooltip (owner feedback 2026-11-11 08:14; rules 6): `{ id, name, ranks, rank, per, now, next }`. `per`: the values one rank gives, `now`: their totals at the ranks taken (null at rank 0), `next`: at one more rank (null at the maximum). The keys are the talent's per-rank fields (`C.TALENT_PER_RANK`; the numbers stay in `C.TALENT`), e.g. Silent Footing at 3/3: `now { pct: 0.3 }`, `next` null. `base` (Toxic Coating, Trapper): the damage formula b + l × L (Trapper: the Snare Trap's training level) + p × Power, times the ranks, before modifiers, rounded to 0.1 (null without a character). Hemorrhage Mastery: `{ dotCrit, dotPct }` by rank. Any phase; null for an unknown id. |
| `damageView(state)` | object or null | The character sheet's damage block (owner feedback 2026-11-11 11:58; src/engine/damageview.js): `{ pct, main, pet, perPower, perWd }`. `pct`: the summed outgoing % modifiers that hold for every attack (boons, elixir, talents; in a fight also its buffs, e.g. Rapid Volley). `main`: the class's main attack, `C.CLASS[cls].startSpells[0]` (Gutting Jab, Ember Bolt, Keen Shot), at its training level: `{ spellId, name, school, tl, base, pct, lo, hi, critLo, critHi, crit, critMult, avg }`; `base` = b + l × tl + p × Power + w × WD (the spell tooltip's amount), `pct` every % on it (`pct` plus school and spell talents), `lo`-`hi` a hit, `critLo`-`critHi` a crit, `crit` the chance, `avg` per hit with crits included. `pet` (Hunter, else null): `{ id, name, base, pct, lo, hi, critLo, critHi, crit, critMult, avg }`. `perPower`, `perWd`: what one more point of Power or Weapon damage adds to `main.avg`. Target-free: a foe of the player's level with no armour or statuses, so the level step is 1 and mitigation 0; misses, procs (Twin Fangs, unique procs), off-balance windows and conditional bonuses (Riposte, poison stacks, an elite target) are not in it. From the damage pipeline (snapshot, critChance, critMult); qa/engine/s17 checks every real hit against the ranges. Show these numbers, never recompute them. null without a character (CREATE). |
| `upgradeDelta(state, item)` | object or null | (R7-5c, draft; docs/handoffs/design-2026-12-12-r7.md 3.3, D209) What gear item `item` (an engine item: `kind` 'gear', `slot`, `stats`) does for the hero if put on in place of the piece worn in its slot: `{ dmg, hp, dmgNow, dmgThen, hpNow, hpThen }`. The piece is put in its slot on a copy of the player (`refreshDerived` on the copy; the state is never changed) and both characters are read as `damageView` reads them: `dmg` is the change of the class's main attack's average hit, crits included (`main.avg`), as a share (0.04 = +4 %); `hp` the change of maximum health. The worn piece itself gives 0 and 0. Armour, Spirit and dodge are in neither number. null for a piece that is not gear or without a character (CREATE). The demo's upgrade line (reward cards, item tooltips) shows it in place of the item score; `itemScore` still ranks items for autoplay and the arrow. |
| `heatView(state)` | object or null | (heat) The heat meter (rules 1.7.1-1.7.2, 1.9.10), in any phase after START_RUN (null before): the line, the player's heat, the state, the Dimming's clock in an expedition zone, the projected boss Ascendancy and the previews of the legal hour-costing choices. Fields in section 11. Pure and cheap. |
| `heatPreview(state, action)` | object or null | (heat) The tolls an action costs and the heat after it ("3 tolls, ends Smouldering", rules 1.7.1, 1.9.10), and for an action that enters a node the state it pays at (`pays`); null when the action is not legal or costs no time. Fields in section 11. |
| `C` | module | All constants and data tables (CLASS, SPELL, TALENT, TALENT_PER_RANK (preview), PET, CONSUMABLE, BOON, META, BOSS_TEXT, OPENING_SCRIPT, SCRIPT_ACTION, ENGAGE_OPTION, ENGAGE_OPTIONS, ...). |
| `debug` | object | (dev) The dev tools, section 12: build a run at any zone and level, jumps, any encounter, the run's time, god mode, the profile, `validate`. Not game rules; a run they change is a dev run. |

State is plain JSON except `state.content`, a shared reference to the frozen content tables (never copied by
`step`, left out by `serialize`). Compare states with `serialize`. `STATE_VERSION` is 3 since M2b v7 (the run's time
is `state.time` in tolls; 2 since combat v2: enemies carry intent tracks): `deserialize` refuses a state saved by any
other version, and names the reason for a version 2 save ("saved before M2b v7: it counts time in hours, the engine
counts tolls; old saves cannot be loaded, start a new run"). There is no conversion: the UI saves only the profile,
never a run. (M2b v7)

## 2. Phases (rules 1.1)
`CREATE -> ZONE_HUB -> MAP <-> NODE -> ... -> CAMP -> BOSS -> SUMMARY -> ENDED`

| Phase | What is going on | Typical actions |
|---|---|---|
| CREATE | class, pet, name, seed, oaths | `SELECT_CLASS`, `SELECT_PET`, `SET_NAME`, `SET_SEED`, `SET_OATH`, `START_RUN` |
| PREP | (prep) the start camp of an expedition run created with `prep: true` (the default since D116), after START_RUN: no zone yet; `mapView` and `heatView` are null | `TAKE_CONTRACT`, `DROP_CONTRACT`, `BUY_PREP`, `SELL_PREP`, `REROLL_BOARD`, `SET_OUT`, `SET_AUTOPLAY` |
| ZONE_HUB | zone hub; `state.service` may be open | `SERVICE`, service actions, `LEAVE_HUB`, out-of-combat |
| MAP | choose the next node | `CHOOSE_NODE`, `TRAVEL_ON`, out-of-combat; (expedition) `MOVE`, `PASS_THROUGH`, `TAKE_ROAD`, `RING_BELL` (section 10) |
| NODE | inside a node; `state.node.stage` = `fight`, `between`, `grindSetup`, `reward` or `service` | per stage |
| CAMP | before the boss; `state.fight` set during a camp wave | `SERVICE`, `CAMP_GRIND`, `FIGHT_BOSS` |
| BOSS | the end boss fight | combat actions |
| SUMMARY | run over (`state.outcome` = `victory` or `death`) | `END_RUN` |
| ENDED | `state.result = { summary, echoes, profile }`; store `result.profile` | none |

Fighting is indicated by `state.fight !== null` (in NODE, CAMP or BOSS). The **loot window** is
`state.loot` (items that did not fit the bag): while it is not empty, only `LOOT_TAKE`, `LOOT_DROP`,
out-of-combat actions and `SET_AUTOPLAY` are legal.

## 3. Actions
Every action is `{ type, ...fields }`. Indices are 0-based. Enemy targets are indices into `state.fight.enemies`
(dead enemies stay in the array, so indices are stable; summons are appended).

| Type | Fields | Legal when |
|---|---|---|
| `SELECT_CLASS` | `classId`: `rogue` `mage` `hunter` | CREATE |
| `SELECT_PET` | `petId`: `ridgewolf` `thornback` `duskcat` (`stormhawk` with meta) | CREATE, Hunter |
| `SET_NAME` | `name` (1-24 chars) | CREATE |
| `SET_SEED` | `seed` (integer) | CREATE |
| `SET_OATH` | `oath`: `haste` `frailty` `thrift`, `on`: bool | CREATE, profile owns `oaths` |
| `START_RUN` | | CREATE, class (and pet for Hunter) chosen |
| `ABANDON_RUN` | | (Legacy; every run since the D207 follow-up, draft) any run from PREP to the boss fight, a fight and the loot window included; not listed by `legalActions` (a menu action). The run ends as a death where the hero stands (section 15.3) |
| `SET_AUTOPLAY` | `on`: bool | always (not ENDED); changes nothing else (rules 7.1) |
| `SERVICE` | `service`: `trainer` `vendor` `inn` | ZONE_HUB or CAMP, once per visit each |
| `LEAVE` | | a service is open (at a Vendor/Trainer node this completes the node) |
| `LEAVE_HUB` | | ZONE_HUB, no service open |
| `LEARN` | `spellId` | trainer; class or unlocked meta spell, `lvl <= L`, not known, gold |
| `TRAIN` | `spellId` | trainer; known non-talent spell with `tl < L`, gold |
| `TRAIN_ALL` | | trainer; trains in bar order, then learn order, while gold lasts; (D150) then learns every new spell the gold still covers, cheapest first (`nodes.js learnable`); legal while a rank or a lesson is affordable ('not enough gold', 'nothing to train or learn') |
| `RESPEC` | | trainer; points spent > 0 |
| `BUY` | `index` into `state.service.stock` | vendor; gold, bag space, Ember limit |
| `SELL` | `itemId` (bag uid) | vendor |
| `SELL_JUNK` | | vendor; junk in bag |
| `SELL_SPARE` | | vendor; junk or gear the class cannot use in the bag (R5-1, draft; `items.js offClassGear`). Sells them all; not listed by `legalActions` (the UI sends it). `spareView(state)`: { items, count, gold, junk, gear, old, oldGear, rows } or null, the total shown before the press (R6-6, draft: `old` the old gear in it, `oldGear` true when the list may hold old gear (`GATES.bagsDemo`, a demo run), `rows` [{ uid, name, kind, qty, value, rarity }] in bag order). `rewardRoom(state)` (R6-6): per choice of the reward on offer { take, equip }, each null or { kind: 'junk' \| 'replaced' \| 'old' \| 'gold', item or items, name, count, value } (nodes.js `roomPlan`), or null when no item reward is on offer or the switch is off |
| `CASH_JUNK` | | (demo blind round 2 R2-3, draft) out of a fight in ZONE_HUB, MAP, NODE or CAMP (the loot window open too); junk in the bags or the loot window. Sells all of it at its vendor price, no vendor needed (event `junkSold`, then `gold` why 'sell'). Not listed by `legalActions`: the client's junk auto-sale; bots and autoplay never send it |
| `CHOOSE_NODE` | `lane` 0-2 | MAP; `mapView(state).next` lists reachable lanes. Not in an expedition run |
| `TRAVEL_ON` | | MAP; level >= `travelLevel(state)` (exit level - TRAVEL_EARLY_LEVELS, Swift Boots one lower) or the last row (ZONE_CHOICE_ROWS) done (then it is the only move). Costs TIME_TRAVEL with every profile (M2 v4: Wayfinder removed). Not in an expedition run |
| `GRIND_SET_WAVES` | `n` 1-3 | Grind node, on entry (starts wave 1). (expedition) 1-EXPED_GRIND_MAX_WAVES; with one wave the Grind starts it on entry and this stage is skipped |
| `NEXT_FIGHT` | | between Grind waves or Dungeon fights |
| `GRIND_STOP` | | between Grind waves |
| `DUNGEON_LEAVE` | | between Dungeon fights |
| `CHOOSE_REWARD` | `index`, `equip?` | `state.node.rewards[0]` (quest items, story items or shrine boons). `equip: true` (gear only; Legacy bugs 2026-11-19): the chosen item is put on in the same step, as EQUIP (from the bags, or from the loot window when they are full), before what follows the node (a Dimmed encounter) |
| `LOOT_TAKE` / `LOOT_DROP` | `itemId` | loot window |
| `CAMP_GRIND` | | CAMP, no service open |
| `FIGHT_BOSS` | | CAMP, no service open |
| `END_RUN` | | SUMMARY |
| `EQUIP` | `itemId` (bag or loot window) | out of combat |
| `UNEQUIP` | `slot` | out of combat, bag space |
| `DISCARD` | `itemId` (bag) | out of combat |
| `USE_ITEM` (out of combat) | `itemId`: consumable id, e.g. `trail_rations` | out of combat |
| `SET_BAR` | `slot` 0-6, `spellId` or null (swaps if the spell is on another slot) | out of combat |
| `SET_ITEM_BAR` | `slot` 0-2, consumable id usable in combat or null | out of combat |
| `SPEND_TALENT` | `talentId` | out of combat; free point; tier gate (rules 6) |
| `CAST` | `spellId`, `target` (enemy index, or null for self/AoE spells) | fight; spell on the bar, off cooldown, resource, requirements |
| `ATTACK` | `target` | fight; free basic attack (Strike / Spark / Auto Shot) |
| `USE_ITEM` (in combat) | `slot` 0-2, `target` null | fight; item on the item bar, in the bag, potion cooldown. (M2b v6) With Packed Satchel the fight's first potion costs no turn (below) |
| `FLEE` | | fight, not vs dungeon boss or end boss |
| `PASS` | | fight (the only legal combat action while Glacial Tomb skips your turn, `state.fight.p.skip`) |
| `MOVE` | `nodeId` | (expedition) MAP; a node next to the player's (`mapView(state).moves`). Enters an unresolved, non-hub, non-Dimmed node (its content and tolls); else a walk of TIME_WALK; a walk onto the hub out of the Dimming starts a hub visit (rules 1.9.4). (R7-2 item 5, draft) Also the node the player stands on while it can be entered (passed through, unresolved; `mapView(state).enterHere`): entered where he stands, no step and no walk (event `move` with `from` = `to`, `via` 'enter'); not one of `moves` |
| `PASS_THROUGH` | `nodeId` | (expedition) MAP; a neighbour that MOVE would enter: walk through it for TIME_WALK, it stays unresolved |
| `TAKE_ROAD` | | (expedition) MAP, standing on a Road (`mapView(state).onRoad`): TIME_TRAVEL, next zone's hub (zone 6: the Camp); no level gate. (D142) Refused on a closed Road of a guided run's zone 1 (section 14.1) |
| `RING_BELL` | | (expedition) MAP (not in a node, the hub screen, the Camp or at the boss), a Bell charge left: BELL_CHANNEL_TIME, then (after a Dimmed encounter if the node is Dimmed then) the next zone's hub; no TIME_TRAVEL |
| `TAKE_CONTRACT` / `DROP_CONTRACT` | `index` (board slot, 0-based) | (prep) PREP. Take: not taken, its price within the points left, fewer than CONTRACT_SLOTS held. Drop: taken; refunds the price |
| `BUY_PREP` / `SELL_PREP` | `id` (`C.PREP_OPTION_IDS`) | (prep) PREP. Buy: not bought (each option once), not owned (meta or the `vision` option), the price within the points left, the Bell under BELL_MAX_CHARGES, no Ember carried. Sell: bought; refunds |
| `REROLL_BOARD` | | (prep) PREP; fewer than REROLL_MAX rerolls, REROLL_PRICE within the points left, an offer not taken |
| `SET_OUT` | | (prep) PREP: purchases take effect, the points left become Reserve, then zone 1's hub (phase ZONE_HUB) |
| `TAKE_HUB_CONTRACT` | `mode` (`reserve` or `swap`), `contractId` (swap: a held contract's id; ignored with `reserve`) | (prep) ZONE_HUB of zones 2-6, no service open, before the zone's first `LEAVE_HUB`, its offer not taken. reserve: its price from Reserve and a free slot; swap: abandons that contract (no refund, progress lost), free. (M2b v10: `TAKE_HUB_CONTRACT(mode, contractId)` confirmed, D90; expedition.md 1, 3.6) |
| `USE_SPYGLASS` | `nodeId` (any node of the zone) | (prep) MAP of an expedition zone, a Spyglass charge left: 0 tolls, the node and its neighbours are seen |
| `SKIP_GUIDE` | | (M3) a guided run (newRun `tutorial`) whose guide is neither skipped nor ended, in any phase (a fight and the loot window too): the guide stops (section 14.2) |
| `ENGAGE` | `option`, `target` (enemy index or null), `spellId` (Pre-cast only) | (combat v2) the engage round only (rules 7.10), so once per fight; `option` one of the class's `C.ENGAGE_OPTIONS[classId]`; target rules in `engageOptions(state)` (control options: on an enemy immune to control only as Disrupt, while its track shows a wind-up in turns 1..INTENT_TRACK_LEN, combat v2.1; Send the Pet: a live pet). Key order as listed: `{ type, option, target }`, Pre-cast `{ type, option, spellId, target }` |

One combat action resolves one full round (rules 7.1): player action, pet, enemies in index order, end of
round (then a Signal reinforcement joins), then the next round's intents are shown from the intent tracks. The
events list covers all of it. Round 1 of every fight but the end boss is the engage round (combat v2): enemies are
Unaware and do not act; `CAST`, `ATTACK`, `USE_ITEM`, `PASS`, `FLEE` and `ENGAGE` are legal.

(M2b v6) Packed Satchel's free potion (rules 7.5): with the unlock, the first `USE_ITEM` of a potion in each fight
(the end-boss fight included) resolves as the player's action (its effect, POTION_CD from this round, STEALTH removed,
Arcane Momentum reset) and the round stops there: no pet or enemy action, no end of round, no `round` or `intent`
events; `fight.round`, `stats.rounds` and `stats.bossRounds` stay. The player then chooses again in the same round
(`legalActions` as before, the potion on cooldown; in the engage round the engage options stay legal). Its `action`
event has `free: true`; `freePotion(state)` turns false. Later potions of the fight, Purifying Tonic and Spark Flask
always cost the turn. `stats.potionsUsed` counts the free potion. (M2b v8) The free potion restores FREE_POTION_MULT
(0.5) × its normal amount (rules 7.5: Healing Draught 0.175 of max HP, Mana Draught 0.175 of max mana, Greater Healing
Draught 0.1875 of max HP, a potion unique's bonus included, one rounding); its `action` event also carries `mult`
(FREE_POTION_MULT). Later potions restore the full amount. `potionInfo(state, itemId)` gives the amounts before the use.

## 4. State fields the front end reads
| Path | Meaning |
|---|---|
| `phase`, `time` (the run's tolls, a whole number; M2b v7: was `hours`), `autoplay`, `oaths`, `outcome` | run level |
| `player.{name, classId, level, xp, rested, hp, mana, gold}` | character; XP bar max: `xpToNext(level)` (0 at 60) |
| `player.d.{maxHp, maxMana, power, crit, critMult, dodge, armor, wd, STA, AGI, INT, SPI, regenPct, petMaxHp}` | derived values (rules 4.2), refreshed by the engine |
| `player.spells[id] = {tl, rank}`, `player.spellOrder`, `player.bar[7]`, `player.itemBar[3]` | spells and bars |
| `player.talents[id] = rank`, `player.talentSpent` | talents; unspent points: `talentPointsFree(state)` |
| `player.equipped[slot]`, `player.bag[]` | items (see below) |
| `player.buffs.{insight, fury, elixir} = {left, active}` | node-timed buffs; `active` while inside a node |
| `player.res.{boon, meta}`, Embers in the bag | resurrect charges (rules 9); `meta` = Second Breath, not used in the end-boss fight. Use `resurrectCharges(state)` for what a death would use |
| `player.pet = {id, hp, alive}` | Hunter pet |
| `zone` | current zone; draw it with `mapView(state)` |
| `hub.used.{trainer, vendor, inn}` | hub/camp services used this visit |
| `service = {kind, where, cl, stock}` | open trainer or vendor; vendor `stock[i] = {kind: 'cons'|'gear', id or item, price, sold, unlimited}` |
| `node = {type, r, l, cl, stage, k, rewards, quest, planned, wavesDone, heat}` | current node ((expedition) `id` instead of `r`, `l`; section 10.2). (heat) `heat`: the heat state the node was entered in, which it pays at (rules 1.7.3); a Dimmed encounter has none |
| `fight` | see section 6 |
| `loot[]` | loot window |
| `met` | (M2b v13) normal enemy template ids met in the run (rules 7.12 first meeting; not grind, trash, Camp, Dimmed or boss fights); recorded whatever `C.GATES.firstMeetWindup` is |
| `stats`, `death` | counters for the summary (combat v2: `stats.engages` = fights with an engage round; heat: `stats.heat` = the summary block's counters, read `summary(state).heat`); death location (rules 9) |

Items: gear `{uid, kind: 'gear', slot, rarity, ilvl, name, stats: {AGI, INT, STA, SPI}, power, crit, armor,
bonusArmor, wd, affix, unique, effect}`; consumable stack `{uid, kind: 'cons', id, qty}`; junk
`{uid, kind: 'junk', name, level, qty}`. Item score for the upgrade arrow: rules 8.3 (`ITEM_SCORE`).

## 5. Events
`step` returns `events`, in order. Units: `'player'`, `'pet'` or an enemy index (number).

| `t` | Fields | Meaning |
|---|---|---|
| `phase` | `phase` | phase changed |
| `runStart` | `classId, petId, seed, oaths` | |
| `zone`, `camp`, `travel` | `z, name` / `name` / `from` | zone hub entered / camp / TRAVEL_ON. (Legacy) `zone` adds `band` (the zone's band fixed now) and `camp` `level` (the Camp's level). (expedition) `travel` adds `by` (`road` or `bell`), `node` and `road` (D51: the Road's content name, null by the Bell or without names) |
| `time` | `add, total, why` | tolls spent (M2b v7: was the `hours` event) |
| `node`, `nodeDone`, `quest` | `type, r, l, cl, heat` / ... / `quest` | node entered / completed / quest template id. (expedition) `node`: `type, id, ring, cl, heat`; `nodeDone`: `type, id`. (heat) `heat`: the node's entry state (rules 1.7.3) |
| `move` | `from, to, via, seen` | (expedition) a step: `via` `enter`, `walk` or `pass`; `seen` = node ids newly in view. (M3) `via: 'rescue'`: a rescue's way back (section 14.2) |
| `rescue` | `tolls, node, to, hp, mana, kept` | (M3) a death in the guided zone is a rescue (section 14.2), sent at the killing blow instead of the player's `death`: the player goes from node `node` back to node `to` (the same node after a Dimmed encounter) with `hp` and `mana` (full; track HP with `= hp`), `tolls` (ONB_RESCUE_TOLLS) follow as a `time` event with `why: 'rescue'`. No `victory` or `fled` event. `kept` (R7-2 item 4, draft): the resurrect charges the rescue spared, in the order a death would use them (`resurrectOrder`: 'boon', 'second_breath', 'ember'); they stay (an Ember of Return stays in the bags): say so on the rescue's screen |
| `beat` | `id, what, line` | (M3) a beat of the guided run (section 14.4): `what` `open` (its trigger; `line` = the coach line id), `line` (its line changed, null = open, waiting for its moment; or a resting line came back, D141, at most ONB_LINE_RETURNS times per zone, D142), `done` (learned), `missed` (its moment passed), `skip` (G10 without a contract) |
| `guideSkipped`, `guideEnd` | `why`, `rescues` | (M3) SKIP_GUIDE; zone 1 of a guided run was left (the guide's end toast). (D147) `guideSkipped` with `why: 'rescues'` and `rescues` (ONB_RESCUE_MAX): that many rescues ended the guide (section 14.2; content `guide.rescueCapLine`); SKIP_GUIDE's event has no `why` |
| `dimming` | `front, dimmed` | (expedition) the Dimming's front advanced; `dimmed` = node ids it newly covers (M2b v12: the zone's Dungeon too, by its hops; M2b v10's DUNGEON_DIM_HOLD removed; no event then). (M3 v2, D152; `C.GATES.steadyDim` on, or a held corridor) `dimmed` = the nodes whose `dimAt` falls in the tolls just spent, `(zt - t, zt]` (at most DIM_MAX_PER_TOLL per toll; 3 at a corridor release); `front` the display front (`mapView.dim.front`); sent only when `dimmed` is not empty |
| `dimBack` | `tolls` | (M3 v2, D152; `C.GATES.rescueDim` on) after a guided rescue, the Dimming fell back `tolls` tolls so that at most floor(DIM_RESCUE_MAX_SHARE × nodes) are Dimmed (the nodes it leaves come back with their content; rules 1.9.6). Log line content `guide.dimBackLine` (draft). The rescue's own tolls never move the Dimming (`zone.dimShift`) |
| `bounty` | `xp, gold` | (M3 v2, D152; `C.GATES.gorrakBounty` on) Gorrak's victory on a first run paid the guided Cull's reward (section 14.1): its `xp` and `gold` events (`why: 'bounty'`) come first, the item choice is a reward set of his node (`bounty: true`). Line content `guide.bountyLine` (draft). (M3 v3, D153; `C.GATES.bountyRoad` on) the victory's event is `{ xp: 0, gold }` (gold and the item choice only), and the XP comes on arrival at zone 2's hub, once, on a guided lean first run whatever his outcome: its `xp` event (`why: 'bounty'`, no heat) then `bounty { xp, gold: 0, road: true }` after the `zone` event; line `guide.bountyRoadLine` (draft, `{xp}`) |
| `dim` | `id, depth, level, k` | (expedition) a Dimmed encounter starts at node `id` (its `fight` event follows, `kind: 'dim'`) |
| `finale` | `by, node, tries, weir?` | (R5-2b C, demo, draft) a Road (`by` 'road') or the Bell ('bell') started the zone 2 finale at node `node` (try `tries`; `weir` when he starts staggered); its `fight` event follows, `kind: 'finale'` (16) |
| `finaleWon` | `by` | (R5-2b C, demo, draft) the finale is won; the exit `by` completes next (`travel`, `demoEnd` with `finale: true`, `runEnd`) |
| `preStagger` | `u, stacks, value, why` | (R5-2b C, demo, draft) enemy `u` starts the fight with `stacks` STAGGERED stacks (`why` 'weir': the Sunken Weir was cleared), after `fight` and before the first round |
| `bell` | `charges, node` | (expedition) RING_BELL: the channel starts (`charges` left) |
| `swift` | `xp, zt, tolls, node` | (M2b v15) TAKE_ROAD with the Swift passage (rules 1.9.7): the Road was taken at zone time `zt` <= `tolls` (ROAD_SWIFT_TOLLS) from Road `node`; its `xp` event (`why: 'swift'`) and any `levelUp` follow, then the travel's `time`, `travel` and `zone`. Log "Swift passage: +N XP" |
| `prep` | `what` (`buy`, `sell`, `reroll`, `setOut`), `id`, `k`, `left`, `reserve`, `bought`, `contracts` | (prep) a start camp action; `left` = points left; `setOut`: `reserve`, the options `bought`, contracts held. (M3 v2, D152) `setOut` of a first run adds `first: true` (its `reserve` is the unspent points, section 13.2) |
| `contract` | `what` (`take`, `drop`, `site`, `complete`, `expire`, `abandon`), `id, z, kind, from, node, progress, need` | (prep) a contract changed: taken (`from` `board` or `hub`), dropped at PREP, a site won (`node`, `progress` of `need`), complete (its `xp` and `gold` events with `why: 'contract'` follow; the item choice is a reward set of the node), expired when the zone was left, abandoned by a swap |
| `spyglass` | `node, seen, charges` | (prep) USE_SPYGLASS: the node ids newly seen, charges left |
| `service`, `serviceClosed` | `service, where` | |
| `rest` | `hp, mana, rested` | Rest node or Inn |
| `fight` | `kind, k, engage, heat, enemies[{u, name, level, hp, kind, arch}]` | fight started (`kind`: quest grind elite trash dboss treasure camp boss, (expedition) dim; `engage`: it has an engage round, combat v2). A Dimmed encounter's enemies have `kind: 'shardspawn'`. (heat) `heat`: the node's entry state, null for Camp waves, the boss and Dimmed encounters |
| `round` | `n`, `engage` (true in the engage round, combat v2) | a new round starts (intents follow) |
| `intent` | `u, intent` | enemy intent for this round (section 6); the tracks are in the state |
| `action` | `kind` (`cast` `attack` `item` `pass` `flee` `skip` `engage`), `spell, target, cost, item, success, option, engage, free` | player action. Combat v2: `kind: 'engage'` with `option` and `target` for an ENGAGE; a Pre-cast is `kind: 'cast'` with `engage: 'precast'` and `cost` 0. Combat v2.1: a Disrupt adds `disrupt: true` (log "Disrupt: <boss> will miss <wind-up>"). (M2b v6) `kind: 'item'` with `free: true`: Packed Satchel's free potion, the round goes on (log "Free action (Packed Satchel)"; section 3); (M2b v8) with `mult` (FREE_POTION_MULT, 0.5): it restores that share of its normal amount (log "Free action, half strength (Packed Satchel)") |
| `cancel` | `u, id, name, by, turn, offBalance` | (combat v2) control (`by`: STUN FROZEN HEXED SAPPED) cancelled the enemy's entry `id` this turn; `offBalance`: a heavy or cast, so it is now OFF_BALANCE. Log: "Heavy Smash cancelled: stunned -> off-balance" |
| `replace` | `u, turn, from, fromName, to, toName, reason` | (combat v2) the now-entry could not be played and became the basic attack (rules 7.11) |
| `offBalance` | `u, why, id, name, dur` | (combat v2) the enemy is OFF_BALANCE (`why`: `interrupt`, `control`, `avoided` = a heavy that cost you 0 HP); the status event follows the rules of 7.4 |
| `stagger` | `u, id, name, turn, why, by, stacks, value` | (combat v2.1) a wind-up of enemy `u` (action `id`, `name`, its `turn`) was answered (rules 7.12): it gained a STAGGERED stack (its `status` event comes first); `stacks` = STAGGERED stacks now, `value` = stacks × STAGGER_DMG (its damage dealt less). `why`: `interrupt` (an interrupt, a stun-tagged spell or control stopped it during the round; `by` = the spell or engage option id), `control` (STUN, FROZEN, HEXED or SAPPED cancelled it at its turn's start; `by` = the status), `trap` (a laid trap sprang on it; `by` `STUN`), `disrupt` (Disrupt's trap; `by` `STUN`), `silenced` (replaced by the basic attack; `by` `SILENCED`), `avoided` (a heavy one that cost the player 0 HP; `by` null). Log: "Wind-up answered: staggered". (M2b v13) `deathblow: true` when it was a Deathblow ("Deathblow answered: staggered"); `value` = the sum of the stacks' values |
| `empower` | `u, id, name, turn, stacks, value, deathblow, maimed` | (combat v2.1) a wind-up of enemy `u` (its `turn`) landed (rules 7.12): its hit or rend cost the player or the pet HP, or a cleave, curse, self_heal or self_shield was played; it gained an EMPOWERED stack (its `status` event comes first); `value` = stacks × EMPOWER_DMG. Not sent when that hit ended the fight (the player died). Log: "Wind-up landed: empowered". (M2b v13) `value` = the sum of the stacks' values; a Deathblow: `deathblow: true`, its stack worth DEATHBLOW_EMPOWER, and `maimed: true` when it MAIMED the player (its player `status` MAIMED comes first; false when the player already was): "Deathblow landed: empowered, you are maimed" |
| `trapSprung` | `u, turn, disrupt` | (combat v2) Lay Trap springs (a STUN status and a `cancel` follow); (combat v2.1) `disrupt: true` for Disrupt's trap (then a `stagger` with `why: 'disrupt'`) |
| `signal` | `u, adds` | (combat v2) a skulker's Signal: `adds` enemies join at the end of the round (`summon` with `signal: true`) |
| `petAction` | `target` | |
| `enemyAction` | `u, id, name` | an enemy performs its intent |
| `damage` | `src, dst, amount, hpLost, absorbed, spell, crit, school, tick, immune, sidestep` | see "Damage amounts" below |
| `miss` | `src, dst, spell, dodge` | miss or dodge |
| `heal`, `mana` | `dst, amount, spell, maimed` / `amount, spell` | `amount` = HP (mana) restored. Sent only when something is restored (`amount > 0`): a potion, HOT tick or ration at full health, or Mana Siphon at full mana, sends none. (M2b v13) `maimed: true` on a heal of the player while MAIMED: `amount` is the cut heal (float "Healing halved") |
| `status` | `u, id, on, dur, stacks, src` | status applied (`on: true`) or removed |
| `interrupt`, `skip` | `u, by` | cast interrupted / Chrono Sigil |
| `channel` | `u, name, step` | boss Litany channel step |
| `summon`, `despawn`, `linked` | `u, name, hp, by, signal` / `u` / `on, n` | adds, Shards (`signal: true` for a Signal reinforcement, combat v2), Linked on/off. `linked` is sent when a Shards wave comes (`on: true`) and when the last Shard dies or Shards despawn (`on: false`); `n` = living Shards then. The boss takes `-min(LINK_DR, LINK_DR_PER_SHARD × n)` (rules 10.2); between events, count the living Shards in `state.fight.enemies` |
| `shield`, `enrage`, `image` | `u, amount, by, spell` / ... | enemy shield (`u` = the shielded enemy; Bolster: `by` the mender, `spell: 'bolster'`, combat v2), enemy enrage, Mirrorshade image |
| `phaseChange` | `phase` | boss phase 2 or 3 |
| `death` | `u, name` | enemy, pet or player died |
| `resurrect` | `source` (`boon` `second_breath` `ember`), `hp, mana` | `hp`, `mana`: the player's values after the resurrect (RES_HP_PCT, RES_MANA_PCT). Never `second_breath` in the end-boss fight (M2 v3) |
| `xp` | `amount, rested, why, heat` | (heat) `heat` (only when > 0): the part of `amount` that heat added (rules 1.7.3). (M2b v15) `why: 'swift'`: the Swift passage of a Road (after its `swift` event) |
| `levelUp` | `level, talentPoint, hpGain, manaGain, petHpGain, maxHp, maxMana, petMaxHp` | one per level gained (Legacy: one per hero level gained, with `heroLevel`, the level to show, and `talentPoints`, the points the step gave; `level` is the power level, 2 or 3 higher than before). Current HP, mana and pet HP (live pet) rise by the max gains (rules 4.3); `*Gain` = what was added, `max*` = the new maxima (`maxMana` 0 without mana, `petMaxHp` 0 without a pet) |
| `junkSold` | `count, value, items` | (demo blind round 2 R2-3) CASH_JUNK: the junk pieces sold, their value in copper and the uids; a `gold` event (why 'sell') follows when value > 0 |
| `gold` | `amount, why, heat` | negative when spent. (heat) `heat` (only when > 0): the part of `amount` that heat added |
| `loot` | `item, to` (`bag` or `window`) | |
| `victory`, `fled` | `kind, rounds` | fight over |
| `regen` | `pct, hpGain, manaGain, petHpGain` | post-fight regen (rules 4.2) after a won fight, right after `victory`: `pct` of each maximum, capped at the maximum; `*Gain` = what was restored. Not sent when nothing was restored (or after `fled`) |
| `petRevive` | `hp, spell` | |
| `questComplete`, `story`, `dungeonClear`, `dungeonLeft` | | |
| `boon`, `trap`, `buffEnd` | `id, name` / `amount` / `id` | |
| `learn`, `train`, `respec`, `talent`, `buy`, `sell`, `equip`, `unequip`, `discard`, `bar`, `itemBar`, `useItem`, `lootDropped`, `autoplay` | | bookkeeping |
| `bossStart` | `asc, time, level` | `time`: the run's tolls at the boss (M2b v7). (Legacy) `level`: Oruvath's level at the hero's level (show `shownLevel`) |
| `heroMax` | `over` | (Legacy) at hero level 25, another HERO_XP_AT_MAX of XP: one more line of LEGACY_PER_LEVEL at the run's end (`over`: so far this run) |
| `abandon` | | (Legacy) ABANDON_RUN; `runEnd` (death) follows |
| `runEnd`, `echoes` | `outcome` / `total` | |

**Damage amounts.** The pipeline rolls a hit (rules 7.2); absorbs come off it, in this order: IMMUNE (all),
WARD or an enemy's shield, Mindguard, the Shared Wounds share (sent as its own `damage` event on the pet,
`spell: 'shared_wounds'`).
- `amount`: damage after absorbs, **not** capped at the HP the target had: the number to float. On a killing
  blow it can exceed the HP left (overkill = `amount - hpLost`).
- `hpLost`: HP the target actually lost, `min(amount, HP before)`. Use it to track HP; run stats
  (`dmgDealt`, `spellDmg`) count it.
- `absorbed`: taken by WARD, a shield or Mindguard (not part of `amount`). IMMUNE: `amount` 0, `hpLost` 0,
  `immune: true`. Death's Sidestep: `amount` 0, `hpLost` 0, `absorbed` = the hit, `sidestep: true`.

**Tracking the player's HP from events.** Within a step, from the HP before it: `- hpLost` (`damage` on
`'player'`), `+ amount` (`heal` on `'player'`), `+ hpGain` (`levelUp`, `regen`), `= hp` (`resurrect`, `rest`),
`- amount` (`trap`). A test checks this for every combat step of full runs (qa/engine/api-events.test.mjs).
Out of combat, equipping, talents and Boon of Mending change HP without an HP field: read the state there.

## 6. Fight state and intents
`state.fight = { kind, round, enemies[], canFlee, boss, p, pet, engage, startCount, signalled, heat }` (combat v2: `engage`
= the fight has an engage round, `startCount` = enemies at fight start, `signalled` = a Signal was given; heat: `heat` =
the node's entry state, null outside a node that pays heat).
- `fight.p = { st[], cds{spellId: readyRound}, cp, energy, focus, potionReady, skip, freePotion, ... }`: the player's
  statuses, cooldowns (usable when `round >= cds[id]`), combo points, energy/focus. Mana is `player.mana`. (M2b v6)
  `freePotion`: Packed Satchel's free potion of this fight is unused; read it with `freePotion(state)`.
- `fight.pet.st[]`: pet statuses (TAUNT).
- Enemy: `{ idx, tid, name, kind, arch, level, hp, maxHp, armor, dodge, st[], intent, alive, elite, boss, shield }`;
  combat v2 adds `turn` (its current turn, 0 before turn 1), `turn0` (round of its turn 1), `track` (below), `acted`
  (turns it acted; a beast's Bloodlust is `min(BLOODLUST_MAX, BLOODLUST_STEP × acted)`), `ward` (a guardian's ward
  index or null; draw the link on both frames), `unscripted` (summons, Signal adds, Shards, end boss), `noReward`
  (Signal adds: no XP, coin or loot), `wasSapped` (Sap landed on it this fight; the default target keeps off it while
  another enemy lives, D48). `dmg` includes zone danger and ENGAGE_DMG_COMP (not in the Rogue's fights except its dungeon-boss fights, D48,
  D49).
- Status object: `{ id, dur (rounds left, null = no expiry), stacks, value, tick, amount, src }`: `tick` is the
  damage per tick of BLEED, BURN and POISON; `amount` is the heal per tick of HOT and what is left of a WARD.
  Combat v2 statuses: enemy `OFF_BALANCE` (`value` = extra damage taken; window, rules 7.13), `SAPPED`, `TRAP`
  (`turn` = the turn it springs on, `stun`); player `GATHER` (`stacks` = spells left, `value` = crit bonus); pet
  `PET_LEAD` (`value` = damage taken less). Combat v2.1: a Disrupt's `TRAP` has `disrupt: true` and `stun` 1 (rules 7.10). Combat v2.1 (rules 7.12): enemy `EMPOWERED` and `STAGGERED`, the lasting
  result of its wind-ups: `{ id, dur: null, stacks, value }`, one stack per wind-up landed or answered, no cap, no
  expiry (gone with the fight); `value` = stacks × EMPOWER_DMG (damage dealt more) or stacks × STAGGER_DMG (damage
  dealt less), both in its 7.2 step 2 sum, so its hits and every shown `est` include them. Badge them on the frame
  ("+15 % damage", "-30 % damage"). (M2b v13) `value` is the sum of the stacks' values: a landed Deathblow's EMPOWERED stack
  is DEATHBLOW_EMPOWER (1.00), so read `value`, never stacks × a constant; `deathblows` = the stacks from Deathblows and
  `deathblowValue` their share of `value` (show it apart: "+100 % (Deathblow)"). Player `MAIMED` (M2b v13, rules 7.4): `{ id,
  dur: null, value (MAIM_HEAL), by (the enemy index), src (the Deathblow's id), name }`, the rest of the fight; dispersal and
  a resurrect keep it. Badge it large and lasting ("Healing halved"); `potionInfo` shows the cut potion amounts.
  (M2b v13) Enemy `firstMeet: true` (only while `C.GATES.firstMeetWindup` is on, the default since M2b v14): a first meeting in a quest fight (rules
  7.12), its turn-2 scripted entry is a wind-up; tag the frame "New".

**Intent track (combat v2, rules 7.11).** `enemy.track` holds INTENT_TRACK_LEN entries, oldest first: the entry of
the current turn ("now") and the next turns; before turn 1 (engage round, an add that just appeared) turns
1..INTENT_TRACK_LEN. Entry: `{ turn, id, name, kind, cast, heavy, school, hits, pct, cd, scripted, aggro, target,
est, cancel, windup }`: `scripted` = from the opening script or a signature turn (rules 7.12), `aggro` = the drawn pet-aggro target
(fixed), `target` and `est` = what to show, recomputed from the current state every round (TAUNT and feign that
will still run on that turn show `'pet'`; Mend and Bolster show the lowest-HP ally now; Shield Ally the ward).
`windup` (combat v2.1; only on wind-ups): the entry is a wind-up (rules 7.12), the signature of an elite, rare or
dungeon boss on SIGNATURE_TURN and a dungeon boss's second on SIGNATURE_TURN_2, set when the entry enters the track,
so it shows from the engage round on. A wind-up always has `cast: true` (every interrupt, stun-tagged spell or
control stops it, also on a dungeon boss); `heavy` stays as the ability has it (a heavy one is also answered by a full
dodge, WARD, Mirrorshade or the pet by TAUNT). Badge: "Wind-up" with what answers it.
`deathblow` (M2b v13; only on Deathblows): the wind-up on SIGNATURE_TURN of an elite, rare or dungeon boss (rules 7.12); a
damaging one's `pct` and `est` include DEATHBLOW_MULT; landed it EMPOWERS by DEATHBLOW_EMPOWER and MAIMS. `firstMeet` (M2b v13,
gated): the first-meeting wind-up of a normal enemy (never a Deathblow). Badge the Deathblow apart from the wind-up badge,
with `est` and "MAIMS if it lands"; `windupView` (6.2) lists its answers.
`cancel` (D52) = what will cancel the entry when it becomes now, recomputed every round, or null: `{ by, offBalance,
stagger, breaks, done }`. `by`: `STUN`, `FROZEN`, `HEXED`, `SAPPED` (a control status still on at the start of that turn's
round) or `TRAP` (a laid trap's STUN covers that turn; the intent then says STUN); `done`: the now-entry, already
cancelled (`intent.cancelled`); `breaks`: HEXED and SAPPED end on any damage, so the prediction holds only while the
enemy takes none (draw it softer); `offBalance`: the entry is a heavy or a cast, so the cancel leaves the enemy
OFF_BALANCE; `stagger` (combat v2.1): the entry is a wind-up, so the cancel answers it (STAGGERED); `thaw` (R7-2 item 1,
draft; only on a `FROZEN` cancel): the hero's own spell that ends the freeze (`thawSpell`: 'ember_bolt', Thawfire), so the
prediction holds only while that spell does not hit the enemy before the turn starts (draw it softer: "If not thawed"; blind
round 7 newcomer: "frozen: stopped", then Ember Bolt thawed Gorrak and his Deathblow landed). Not predicted: what
the player has not done yet (an interrupt, new control). End boss entries: always null (immune to control). Read this
instead of inferring from statuses.
Entries never change once shown, except what they show; a new one is appended each round. `enemy.intent` is the
now-entry as it will be played (below). The engage round's intents are Unaware.

End boss track: entries `{ turn (= round), aggro, target, actions[], cast, heavy, est, brand, shards, ifPhase,
alt }`: `actions` as in the boss intent (the first entry is this round's intent), `brand` = a BRAND stack at the end
of that round, `shards` = a Shards wave at its start, `ifPhase` = the next phase for later rounds while phase < 3,
and `alt` = the actions if that phase starts this round (null when they are the same). (M2b v6) Every `est` of the
end-boss fight (Oruvath and the Shards) includes BOSS_DMG_MULT × (1 + asc), as their hits and the Brand's ticks do
(rules 10.1, `C.BOSS_DMG_MULT`; also at Ascendancy 0); `bossStart.asc` and `fight.boss.asc` stay the Ascendancy alone.

Normal intent: `{ id, name, kind, target ('player'|'pet'|'all'|'self'|ally index), est (estimated damage or
heal), cast (interruptible), heavy (telegraphed big hit), school, hits, turn, windup (combat v2.1: a wind-up) }`. Kinds: `hit`, `rend`, `cleave`,
`curse`, `brace`, `shieldAlly`, `heal`, `selfHeal`, `selfShield`, `summon`, combat v2 `bolster`, `signal`, and `none`
(`Stunned`, `Hexed`, `Sapped`, `Unaware`). After an interrupt the intent gets `interrupted: true`; after Chrono
Sigil `skipped: true`. Combat v2: `cancelled: { by, id, name, cast, heavy }` = control (`by`: STUN, FROZEN, HEXED,
SAPPED) cancelled this turn's action: set on the intent when control lands during the round, and on the `none`
intent ("Stunned", "Hexed", "Sapped") of an enemy that is controlled when its turn starts; an entry that could not be
played was replaced by the basic attack and the intent carries `replaced: { id, name, reason }` (show "Mend -> Strike:
no wounded ally"); a summon at its HP trigger carries `replaced` too. Combat v2.1: `cancelled.windup` and
`replaced.windup` are true when the action that did not happen was a wind-up (a cancelled one, or one replaced with
reason `silenced`, was answered: a `stagger` event says so; one replaced for any other reason is neither). M2b v13: the
intent, `cancelled` and `replaced` also carry `deathblow: true` for a Deathblow (the intent `firstMeet: true` for a first
meeting's wind-up).

Boss intent: `{ id: 'boss', kind: 'boss', actions: [...], cast, heavy, est, target, telegraph, turn }` where each
action is `{ id, name, kind, est, target, cast?, heavy?, step? }` (`umbral_strike`, `gravity_crush`,
`collapse_litany` with `step` 1 or 2, `starless_pulse`, `final_dark`), and `telegraph = { crushNextRound,
brandInRounds, litanyInRounds, shardsInRounds, pulseInRounds, enrageInRounds, phase }` (rules 10.3).

Telegraph counters are rounds from the current round; 0 = this round:

| Field | Meaning |
|---|---|
| `crushNextRound` | Gravity Crush is in next round's intent (phases 1-2) |
| `brandInRounds` | rounds until the round whose end adds a BRAND stack (0: this round's end) |
| `litanyInRounds` | rounds until a Collapse Litany channel starts (0: this round's intent has step 1) |
| `shardsInRounds` | phase 2 only: rounds until the round that starts with a Shards wave (1: next round). `null` outside phase 2 and while SHARD_MAX Shards are alive (that wave would summon none); killing a Shard brings the countdown back |
| `pulseInRounds` | phase 3 only: 0 when this round's intent has Starless Pulse, else rounds until the next Pulse |
| `enrageInRounds` | rounds until Final Dark (BOSS_ENRAGE_ROUND) |

### 6.1 DoT preview (preview; owner feedback 2026-11-11 08:11)
`pendingTicks(state)` answers "what will the ticks at the end of this round do?" so the HP bars can mark the HP that
pending DoTs will take, and whether that kills (Slay the Spire style). It plays the engine's own tick phase (rules 7.1
step 5, `tickPhase` in src/engine/combat.js) on a copy of the state, so the numbers are exact for that phase: BLEED, BURN
and POISON (tick × stacks; no miss, no armor, rules 7.2) and BRAND, after IMMUNE (and god mode), WARD or an enemy's shield,
Mindguard, the Shared Wounds share (it shows as damage on the pet's entry, `spell: 'shared_wounds'`) and Death's Sidestep;
HOT ticks (and Veiled Recovery) heal in the status order; a death ends the fight at once (no later tick), and an enemy
killed by a tick spreads Plague Heart before the later enemies tick. It draws nothing and reveals no draw: a tick that
can crit (Hemorrhage Mastery) is counted without the crit, and `crit` gives the same numbers with every such tick a crit.
Not counted: what happens earlier in the round (the player's action, the pet, the enemies' actions, new statuses). Shown
at the start of a round, the entry is what the ticks do when the round changes nothing that unit's ticks read.

Entry: `{ u, hp, amount, hpLost, absorbed, heal, hpAfter, lethal, resurrect, ticks, crit }`.
| Field | Meaning |
|---|---|
| `u` | `'player'`, `'pet'` or an enemy index |
| `hp` | HP now |
| `amount`, `hpLost`, `absorbed` | the sums of its `damage` events in the tick phase (section 5 "Damage amounts"): damage after absorbs, HP lost, absorbed |
| `heal` | HP healed in the tick phase (HOT, Veiled Recovery, a kill heal, Death's Sidestep) |
| `hpAfter` | HP after the tick phase (0 for a unit that died; the player after a resurrect: the resurrect HP). Mark `hp - hpAfter` on the bar when it is positive |
| `lethal` | the unit dies in the tick phase (the player: also when a resurrect would bring it back) |
| `resurrect` | the player: the resurrect source a lethal tick would use (`'boon'`, `'second_breath'`, `'ember'`), else null |
| `ticks` | `[{ spell, amount, absorbed, crit }]`, one per `damage` event, in order; `spell` as in the `damage` event (an enemy's DoT: `'<ability>@<enemy index>'`; POISON: `'poison'`); `immune: true` or `sidestep: true` when it applies |
| `crit` | null, or `{ amount, hpLost, hpAfter, lethal, resurrect }` when every tick that can crit crits and the numbers differ |

Tested over 1 500 combat steps of autoplay and built runs (qa/engine/s15-dot-preview.test.mjs): at the moment the ticks
start, every entry equals what the ticks then do; at the start of the round it does too whenever nothing the unit's ticks
read changed in the round.

### 6.1b `fightSignal(state)` (blind demo round 1 A, draft)
The reinforcement the fight under way still calls in: `{ count, round, by (enemy index), name }` while an enemy present at
the start can still play Signal (alive, its Signal turn not passed or cancelled this round), else null (played, a fight
that started with one enemy, no caller). At round 1 it equals the map view's `calls` for the node's fight (10.3). The node
panels read it ("calls 1 more in round 4").

### 6.2 Deathblow views (M2b v13; docs/specs/changes-m2b-v13.md "UI needs")
`windupView(state)`: one item per wind-up in the living enemies' tracks (enemy index order, then turn; the end boss has
none), null outside a fight:

| Field | Meaning |
|---|---|
| `u`, `enemy`, `turn`, `round`, `inRounds` | the enemy, the wind-up's turn, the fight round it is played in, rounds from now (0: this round) |
| `id`, `name`, `kind`, `heavy`, `target`, `est` | the action as the track shows it; `est` includes DEATHBLOW_MULT for a damaging Deathblow |
| `deathblow`, `firstMeet` | a Deathblow (badge it; rules 7.12), a gated first meeting's wind-up |
| `empower`, `maims`, `maimHeal`, `stagger` | if it lands: EMPOWERED value it adds (DEATHBLOW_EMPOWER or EMPOWER_DMG) and whether it would MAIM the player now (a Deathblow while not MAIMED; `maimHeal` = MAIM_HEAL); if answered: STAGGER_DMG |
| `cancel` | the track's prediction (D52) that it will be cancelled, or null |
| `answers` | `[{ via, id, name, target, spellId, how, sure, chance, now, breaks, wait, stealth }]`: `via` `engage` (engage round only: an ENGAGE whose preview cancels it, or sends a heavy single hit to the pet; `name` 'Disrupt' on a CC-immune enemy), `pass` (M2b v14: `id` 'pass', `how` 'wait', `sure`, `now`: while every living enemy is SAPPED and the track predicts its cancel by SAPPED, waiting answers it; `stealth`: the PASS keeps STEALTH, rules 7.4; show it on the Pass button) or `spell` (a bar spell that answers it in its round: interrupt-tagged, stun-tagged, Hexbind; for a heavy one Glacial Tomb, Feign Stillness, Beastcall Horn, Arcane Ward, Mirrorshade, Smoke Veil, Vanishing Step), listed when its cooldown is over by the wind-up's round; `how`: `disrupt`, `control`, `pet`, `interrupt`, `stun`, `immune`, `ward`, `image`, `dodge`, `stealth`; `sure` false for a chance, an amount or a hit roll (Rime Burst, Deadfall Trap); `chance` (D144; only on an answer that lands on a hit, Rime Burst or Deadfall Trap, bar or Pre-cast): that hit roll's chance on this enemy now (`spellInfo` `hit`; blind tester report 2026-11-13, tactician s0204: a missed Rime Burst left one wind-up unanswered with no visible reason); `now`: usable this round (engage options in the engage round; a spell only in the wind-up's own round, by `castError`); `breaks`: Sap or Hexbind, which any damage ends before the wind-up's turn; `wait` (M2b v14, Sap only): sure if the player then passes until its turn, because every other living enemy is SAPPED or none lives and the wind-up comes after the enemy's turn 1 ("Sure if you wait: press Pass next round"); `stealth` with it: those passes keep STEALTH ("you stay hidden") |
| `ready` | "answers ready": an answer, or a `cancel` that answers it and does not break; false: show "no answer ready" in red |
| `again` | R7-2 item 1 (draft; a Deathblow in a fight whose Deathblow comes back, A2): the round of its next return after this one. A stop answers this Deathblow only; the return comes on its turn whatever happens to this one |
| `word`, `firstEver`, `repeat` | R5-2 D1-D2 and A2 (draft; a danger demo run only, `R.dangerDemo`): the badge word (`R.windupWord`: `deathblow`, `crushing`, `curse`, `restore`, `barrier`); on a Deathblow, `firstEver` (no class on the profile has ended a fight with a Deathblow: the turn prompt adds the one first-Deathblow line) and `repeat` (a return of the Deathblow, A2) |

`autoplayEngage(state)`: in the engage round, when autoplay's rule E2 acts (rules 7.9): `{ action (the ENGAGE `autoAction`
returns), option, name ('Disrupt' or the option's name), target, enemy, windup: { turn, id, name, deathblow }, wait }`; else
null. `wait` (M2b v14; present only when true): the option is a Sap that leaves every living enemy SAPPED and cancels the
wind-up after the enemy's turn 1, so rule H will wait a round (`C.GATES.sapHold` on). The front end shows "Autoplay will
answer the Deathblow with <name>" (with `wait`: "..., then wait a round") while autoplay is on.

`windupWord(entry, danger)` (R5-2 D1, draft): the badge word of a wind-up track entry or intent: `deathblow` for a
Deathblow; with `danger` (`R.dangerDemo(state)`) `crushing` for any other damaging wind-up, else its effect (`curse` a
curse, `restore` a heal, `barrier` a shield); `windup` without `danger`; null for an entry that is no wind-up. The bridge puts it on its
track entries (`word`) for every wind-up.

Map tooltips (`mapView`): an elite node's `deathblow` and a dungeon node's `bossDeathblow` = `{ id, name, kind (the
ability's kind), heavy, cast (its own flags), type ('heavy': also a full dodge, WARD, an image or the pet answer it; else
'cast': interrupt or control it), damaging }`. An elite's is `{ type }` only while its name is hidden (a rare without Scout's
Eye; on the expedition map always, D50): no `id`, `name`, `kind` or `damaging` (M2b v14, D112; every zone's elite pool has a
heavy and a cast Deathblow, so the type never tells a rare; null if it has none); the dungeon boss's always shows in full.

## 7. Randomness and replays
Streams (rules 0): `map(z)`, `node(z,r,l)`, `fight(z,r,l,k)`, `loot(z,r,l)`, `boss` (`src/rng.js`, sfc32 seeded
by a 32-bit hash of the keys). Hub and camp use row 0; the camp is zone 7; camp wave `w` uses `node(7,w,0)`,
`fight(7,w,0,0)`, `loot(7,w,0)`; hub vendors `node(z,0,0)`. Same seed + same actions = same state (tested).
(expedition) Node ids replace (row, lane): `node(z,id)`, `fight(z,id,k)`, `loot(z,id)` (`STREAM.nodeId`, `fightId`,
`lootId`); the hub is id 0 (its vendor: `node(z,0)`); Dimmed encounter n at node id: `dim(z,id,n)` (make-up, then
its fight). Map draw order: rules 1.9.2; node setup: rules 1.9.3.
(dev) Dev encounter n of a run (section 12): `dev(n, 0)` its fight, `dev(n, 1)` its loot (`STREAM.dev`).
(prep) The board after k rerolls: `prep(k)` (`STREAM.prep`); the hub contract of zone z: `hubc(z)` (`STREAM.hubc`); contract
sites: the zone's `map(z)` stream continued after the node types (kept as `zone.siteRng`); draw orders in section 13.1.
Item names use a separate hash and never touch a stream. The sim's bots must use their own stream
(`STREAM.bot` in `src/rng.js`), never the game's.

Draw orders the engine guarantees (beyond rules 7.2 and 8.4):
- Map layout (`map` stream, rules 1.4): dungeon row and lane; rest guarantee row, then lane among the free cells;
  trainer guarantee row, then lane among the free cells (M2 v2); then the weighted fill row by row, lane 0..2.
- Node setup (`node` stream): Quest: template, size (in zone 1 the drawn size is capped at QUEST_MAX_SIZE_Z1, M2 v2),
  one mob per enemy of that size, composition repair, level offset. Elite: rare flag, template, add flag,
  add template, composition repair. Dungeon: per trash fight size, mobs, composition repair. Grind: 3 waves × (2 mobs,
  composition repair). Treasure: guard flag, guard. Camp wave: 2 mobs, composition repair. The composition repair
  (combat v2, rules 7.14) draws only when the drawn encounter breaks a rule: 1 draw for its last enemy.
  Vendor: 3 gear items (rarity, slot, stats), then Ember. Shrine: 2 boons by weight without replacement.
- Treasure: the trap is the first draw of `loot(z,r,l)` (so Scout's Eye can show it).
- Drops (rules 8.4): item chance, junk chance; when an item is rolled: rarity, the heat step (heat: always drawn),
  slot, stats (always the three draws split, primary, affix, each used only when the rarity needs it), then the unique
  draw whenever the profile owns Cache of the Wanderer (elite, rare, treasure drops) or Relics of the Deep (dungeon boss
  drops), whatever the rarity. So a drop's draws never depend on heat or on the rarity drawn (heat).
- Item stats of vendor stock and of starting gear (rules 8.3 order): split (1-2 stat items), primary, affix
  (rare/epic); no heat step, no unique draw.
- Combat extra draws: Mirrorshade (before the 3 damage draws; an image skips them), unique procs and Twin Fangs
  after a landed hit, Lucid Flow after each Mage spell, flee, DOT crit (1 draw, only when a tick can crit).
- Intent tracks (combat v2, rules 7.11): draws happen only when an entry enters a track. At fight start the
  entries for turns 1..INTENT_TRACK_LEN are made turn by turn, enemies in index order; at each later round start
  one entry per living enemy, in index order; an add draws its whole track when it appears (template summon: after
  its pool draw; Signal reinforcement at the end of the round: 1 pool draw, then its track; Shards when they come).
  An entry: 1 draw for a weighted pick (none for a scripted action; the boss makes none), then 1 pet-aggro draw
  whenever a live pet exists (TAUNT and feign apply when the entry becomes now). The engage round adds no draw.
  Round 1 -> 2 of a fight with an engage round draws no entry (the tracks already hold turns 1..3).

## 8. Autoplay
(expedition) On the expedition map `autoAction`'s map and hub decisions follow the default map policy of rules
1.9.9 (explore what leaves a clean way to a Road, then the cheapest way out; the Bell when that way crosses the
Dimming). It reads only what `mapView` shows.

M2b v13: first rule E2 (rules 7.9, D108): the class's control option on the first special enemy (elite, rare, dungeon boss)
whose track shows a wind-up in turns 1..INTENT_TRACK_LEN, if legal (Disrupt on a dungeon boss; a lone elite counts; the
Rogue may Sap here, which supersedes D49 for this case). M2b v14 (D111): rule H after rules 1-2, outside the engage round:
`PASS` while every living enemy is SAPPED and a SAPPED enemy's track shows a later wind-up whose cancel is predicted by
SAPPED; that PASS keeps STEALTH (rules 7.4). Switches `C.GATES.sapHold` (rule H) and `C.GATES.passStealth` (the STEALTH), on. Then, combat v2: in the engage round `autoAction` follows rule E (rules 7.9): the class's control option on the enemy
whose track shows the most damage on the player over turns 1..ENGAGE_AUTO_LOOK (with at least 2 enemies), else the
strike option (Mage: Pre-cast of the first bar spell whose autoplay condition holds). The Rogue never gets Sap from
`autoAction` (D49): its rule E is Ambush on the default target. Afterwards it reads only the
now-intents. Combat v2.1: a wind-up is a cast, so rule 3 interrupts it (or stuns it) when an interrupt or stun-tagged
spell is ready. (M2b v6) After Packed Satchel's free potion the round goes on: `autoAction` runs the policy again
in the same round (the potion is then on cooldown). `state.autoplay` only records the toggle. When it is on and `state.fight` is set, the front end calls
`step(state, autoAction(state))` at its own pace (PACE_AUTO_ROUND_S). The simulator calls `autoAction` for
every decision or replaces the out-of-combat part with its bots.

## 9. Meta profile
`profile = { v, echoes, earned, spent, unlocks: {id: rank}, reachedBoss, bossKills, firstKill: {rogue, mage,
hunter}, runs, guide, welcome, deathblowMet: {rogue, mage, hunter} }` ((M3) `guide` and `welcome`, section 14.5; (M3 v3, D153) `deathblowMet`: per class, a fight with a Deathblow has ended on the profile, any outcome; set in the run's `state.profile` at that fight's end (not in a dev run), so `result.profile` keeps it; `migrateProfile` fills it false; `newRun({ tutorial: true })` and `debug.resetOnboarding` clear every class: "Play the guide again" teaches the answers again). Unlocks apply at START_RUN (rules 11.4). `END_RUN` puts the updated profile in
`state.result.profile`; the front end stores it. Buy between runs with `buyMeta(profile, id)`.

Catalogue numbers (ranks, costs per rank, effect per rank such as `C.META.vigor.hpPct`) are in `C.META`; show
them from there or from `metaOffers(profile)` (`rank`, `ranks`, `nextCost`). M2 v3: Vigor and Edge +0.01 per rank,
Keen 2 ranks, Ancestral Insight 1 rank, new costs (catalogue total 7 690). A stored rank above an entry's ranks
(a profile saved under an older catalogue) counts as the maximum rank in a run and in `metaOffers`; Echoes are
not refunded.

M2 v4: Vigor and Edge 4 ranks (80/120/170/230; a stored rank 5 counts as 4), Keen +0.0075 crit, Quick Study +0.0375
XP, Prospector +0.06 gold per rank, Swift Boots without requirement, catalogue total 7 010. Wayfinder is removed
(D34). An owned id that is not in `C.META` (a profile that bought Wayfinder) is ignored, as D32 handles ranks: no
effect in a run (`state.meta` has no `wayfinder` flag), not listed by `metaOffers`, `buyMeta` throws "unknown meta
unlock", no Echoes refunded; the id stays in `profile.unlocks` and in the profile END_RUN returns.

M2b v6 (D66): Vigor and Edge +0.005 per rank (`C.META.vigor.hpPct`, `C.META.edge.powerPct`; ranks and costs
unchanged; a saved rank keeps its count at the new value). Packed Satchel also gives the free potion (section 3,
`freePotion`).

M2 v5: Starforged Arms is removed (D45), catalogue total 6 560. A stored `starforged` id is handled as Wayfinder
(D42): `state.meta` has no `starforged` flag, the Camp vendor's stock follows the same rule as every vendor (no class
weapon), it is not listed by `metaOffers`, `buyMeta` throws "unknown meta unlock", no Echoes are refunded, and the id
stays stored. The class weapons stay in `CONTENT.uniques` (kind `weapon`); no rule puts them in a run.

M2b v11 (expedition.md 8.2, rules 11.2): the catalogue holds the expedition entries `cartographer` (100), `old_hand` (150)
and `quartermaster` (2 ranks, 120 / 200), catalogue total 7 130. They carry `mapMode: 'expedition'`: on the rows map they
do nothing and `state.meta` has no flag for them (a rows run is unchanged, its state too). In an expedition run with the
start camp (`prep: true`, section 13) Cartographer owns Region Charts, Old Hand Tracker's Notes (`prepView` options
`owned`), and each Quartermaster rank adds PREP_POINTS_PER_QM points. `scout` and `swift_boots` keep their rows effect
(`state.meta.scout`, `state.meta.swiftBoots`) and carry `expedition`: with the start camp Scout's Eye is Pathfinder
(`mapView.vision.typeRadius` = PATHFINDER_RADIUS) and Swift Boots adds `expedition.bell` Homeward Bell charges at
START_RUN (`mapView.bell.charges`, at most BELL_MAX_CHARGES; the Second Clapper is then refused at the start camp when the
Bell is full). Without the start camp none of the expedition effects apply, as before. `C.META_EXPEDITION` stays: the
three expedition entries, the same objects as in `C.META`.

## 10. Expedition map (expedition; rules 1.9)
A run created with `newRun({ mapMode: 'expedition' })` plays the roamable zone graph (rules 1.9). (D116) It is the default
since D116 (with the start camp); `mapMode: 'rows'` plays the classic map, and nothing of a rows run changes. (prep) The start
camp, contracts, the hub contract and the Spyglass come with `newRun`'s `prep` (section 13; on by default on the expedition
map since D116), and so are the catalogue's expedition effects of
expedition.md 8.2 (section 9, M2b v11). Not yet: Ask the Locals. (M2b v11) An expedition run's kills drop more: a normal
or trash kill's item and junk chance × EXPED_DROP_MULT, a dungeon clear EXPED_DUNGEON_BOSS_DROPS rolls (rules 1.9.8, 8.4);
a Dimmed encounter costs TIME_DIM_FIGHT 2 tolls. (M2b v12) EXPED_DROP_MULT is 1.9; the Dungeon dims by its hops as every node
(DUNGEON_DIM_HOLD removed); a Dimmed encounter that the settle step after a MOVE walking farther from the Shardfall starts
costs TIME_DIM_ESCAPE 1 toll (rules 1.9.6), every other one TIME_DIM_FIGHT.

### 10.1 Flow
- START_RUN: phase ZONE_HUB on the hub (node 0) of zone 1 (with the start camp, the default since D116: phase PREP first,
  and SET_OUT enters zone 1's hub; section 13). `LEAVE_HUB` puts the player on the map, standing on the
  hub. `MOVE` back onto the hub (out of the Dimming) is a new hub visit: phase ZONE_HUB, services once each again; the
  hub vendor's stock is drawn once per zone and keeps what was sold.
- MAP: `MOVE(nodeId)`, `PASS_THROUGH(nodeId)`, `TAKE_ROAD`, `RING_BELL`, out-of-combat actions. `mapView(state).moves`
  lists the neighbours with `via` (`enter` or `walk`), `time` and `passTime` (tolls; PASS_THROUGH, null when not legal). (M2b v7)
- A node entered by MOVE plays as on today's map (phase NODE, `state.node = { type, id, cl, stage, k, ... }`). When it
  is done the player stands on it (phase MAP).
- Settle step: after every action, once the player is on the map or in the hub with nothing open (no node, fight,
  service or loot window), tolls spent since the last check make the engine check the Dimming: if the player's node is
  Dimmed, a Dimmed encounter starts (phase NODE, `state.node.type === 'dim'`, `state.fight.kind === 'dim'`). After it
  (won or fled) the player is back on the map on the same node. Then a ringing Bell completes (next zone).
- Leaving: `TAKE_ROAD` (on a Road) or the Bell; either goes to the next zone's hub, zone 6's to the Camp. (M2b v15) A Road
  taken at zone time <= ROAD_SWIFT_TOLLS first pays the Swift passage XP (`swift` event; `mapView.swift` shows the window).

### 10.2 State fields (expedition)
| Path | Meaning |
|---|---|
| `mapMode` | `'rows'` or `'expedition'` (every state; saves without it are rows) |
| `exp` | `{ vision: { radius, regions, typeRadius, tracker }, bell (charges), pending, bellPending, dimming, outward, contracts, nextContract, reserve, spyglass, mule }` (engine bookkeeping; `outward` (M2b v12): set by a MOVE that walks farther from the Shardfall, read and cleared by the settle step of the same action, so false between actions; read the Bell from `mapView`, contracts from `contractView`; `dimming` false: newRun option, D50) |
| `prep` | (prep) `{ points, board, rerolls, bought, done }`: the start camp; kept after SET_OUT (`done`). Read it with `prepView` |
| `zone` | `{ z, mode: 'expedition', nodes[], hub: 0, roads[], shardfall, shardDist[], pos, start (run tolls at arrival), seen[], typed[], dimN[], hubStock, path[], questsDone, storyDone, dimOff? }`: the full zone (hidden contents included; `dimOff` true in a run without the Dimming). Draw the map with `mapView`, never from here |
| `node` | `{ type, id, cl, stage, k, ... }`; a Dimmed encounter: `{ type: 'dim', id, cl (its level), stage, k, depth }` |
| `stats.exp` | `{ walks, passes, dimFights, bells, bellExits, roads, swift, maxRing, zones[] }` (the summary's `expedition` block; (M2b v15) `swift`: Roads taken with the Swift passage, a zone record's `swift`: the XP its Road paid) |
| `death` | adds `node`, `ring` and `depth` (Dimmed encounters); `row` and `lane` are null |

### 10.3 `mapView(state)` in an expedition run
```
{ mode: 'expedition', z, name, zt (zone time: tolls since arrival at the hub), pos (player's node), hub: 0, roads: [ids], shardfall: id,
  roadNames: [name per Road, in the order of roads] (D51; null without content names),
  texts: { shardfall, shardspawn, dimming, homeward_bell, dimming_pace } (D51: content texts.expedition; each null when missing;
    (M3 v2) dimming_pace, draft: the Dimming tooltip line with {maxPerToll} and {grace}),
  onRoad (TAKE_ROAD legal here; (D142) false on a closed Road, section 14.1), walkTime (TIME_WALK), travelTime (TIME_TRAVEL), bell: { charges, channelTime (BELL_CHANNEL_TIME),
    hidden ((M3 v2, D152) true in zone 1 of a first run: no Bell button, RING_BELL refused, charges 0; the charge is kept
    and shows from zone 2's hub; false otherwise) },
  spyglass (prep: Spyglass charges left),
  swift: (M2b v15, rules 1.9.7; null while C.GATES.swiftRoad is off) { tolls (ROAD_SWIFT_TOLLS), frac (ROAD_SWIFT_XP_FRAC),
    left (tolls left in the window: tolls - zt; 0 = a Road taken now still pays; null once passed), xp (what a Road taken
    now pays: round(frac × xpToNext(L)); 0 once passed or at MAX_LEVEL), eligible (xp > 0) }; shown on the hub too,
  vision: { radius (full, capped), regions (Region Charts), typeRadius (Pathfinder) },
  dim: { grace (DIM_GRACE), frontHops (DIM_FRONT_HOPS), frontTime (DIM_FRONT_TIME), front (-1 before the grace ends;
    then floor(frontHops × (zt - grace) / frontTime)), nextIn (tolls until the front moves: dimAt(front + 1) - zt, at
    least 1), off (D50: a run without the Dimming; then front -1 and nextIn, every node's dimsIn and dimAt are Infinity),
    (M3 v2, D152) steady (C.GATES.steadyDim: the schedule of rules 1.9.6), maxPerToll (DIM_MAX_PER_TOLL; null when steady
    is off; newcomer check 2026-11-15: the most nodes that can dim in one toll after now, expedition.js `paceBound`:
    DIM_MAX_PER_TOLL, more in the guided zone where the corridor's release comes on top of the schedule, its peak once
    released and the worst release clock still possible while held, so the tooltip's "at most {maxPerToll}" holds for the
    rest of the zone; the tester read "at most 2" and then "3 places" in one toll), cap ((2026-11-15) DIM_MAX_PER_TOLL, the
    schedule's own pace; null when steady is off), nextIn (steady: tolls until the next node dims, the smallest dimAt - zt above 0, Infinity when none), nextCount
    (nodes that dim then; 0 when none), count (nodes Dimmed now), total (the zone's nodes), shift (zone.dimShift: tolls the
    guided rescues paused or pushed back the Dimming; 0 elsewhere); front and frontTime (DIM_FRONT_TIME 4; DIM_FRONT_TIME_NOCAP
    5 with the switch off) are for display and the tooltip. The panel reads "Spreads in {nextIn} tolls: {nextCount} places" },
  regions: [{ id, name, kind, families }]  (the zone's regions in content order; name null and families [] without
    content regions; D51: families so contract text can name them),
  bands: [[min, max] per ring], edges: [[a, b]], moves: [{ nodeId, via, time, passTime, dimmed }],
  enterHere (R7-2 item 5, draft): { nodeId, time } when the node the player stands on can be entered where he stands (a node
  passed through, unresolved, not Dimmed, not barred: MOVE onto it), else null,
  nodes: [node] }
node (every node): { id, ring, angle (degrees), nb (neighbour ids), hops (from the player), hub, road, shardfall,
  dimmed, dimsIn (tolls from now; 0 = Dimmed), dimAt (zone toll it dims: grace + ceil(hops from the Shardfall ×
  frontTime / frontHops), the zone's Dungeon too (M2b v12: M2b v10's DUNGEON_DIM_HOLD removed, so every node shows the
  engine's value); (M3 v2) with the steady Dimming its place in the schedule plus zone.dimShift, rules 1.9.6),
  held ((M3 v2, D152; only when true) a node of the guided zone's corridor while it is held: never Dimmed, dimAt Infinity,
  dimsIn null, so no "dims in" chip; the UI shows the held mark, tooltip content `guide.holdLine`),
  know ('full' | 'type' | 'none'),
  region (content region index, or null when unknown) }
know 'full' (the hub, or seen) adds: type, cl, done, lost (Dimmed and unresolved), and the details of the rows view:
  quest { title (newcomer check 2026-11-15: null on an unresolved node marked `guided`, other than the node being played:
    its quest is fixed only when it is entered, 14.1), archetypes, calls }, grind { archetypes (wave 1), waves (D144: its waves in this map mode, EXPED_GRIND_MAX_WAVES), calls (wave 1) },
  elite { level, archetypes ([null, the add's archetype]: one
  entry per enemy, the elite's own hidden, D50), rare: null, name: null (D50: neither tells a rare), deathblow: { type }
  (M2b v14, D112: 'heavy' or 'cast' only; M2b v13 hid it with the name), calls }, dungeon { name, level, bossLevel, fights,
  fightCalls (one `calls` per trash fight), bossArchetype, bossDeathblow (M2b v13, 6.2) },
  calls (blind demo round 1 A, draft; also on the rows view): the reinforcement the fight calls in, { count (SIGNAL_ADDS),
    round (4: the engage round, then the caller's script turn 3) } or null: track.js `signalPlan`, rules 7.12 Signal (a
    fight of 2 or more enemies with a skulker; once per fight; it does not come when the caller dies or its turn is
    cancelled first). An elite's `calls` can follow from its own hidden archetype (a skulker rare): shown all the same, so the map's
    enemy count is the fight's real one (a D50 question for the Designer, hand-off engine-2026-11-26),
  treasure { guarded, trap: null, archetypes },
  vendor { ember: null }
know 'type' (Pathfinder within its radius; the dungeon with Region Charts or a held Delve contract of the zone, prep) adds: type
sites (prep; only when the player sees marks there): [ids of held contracts with a site on the node], on a 'full' node,
  and with Tracker's Notes on any node within TRACKER_RADIUS hops (hidden ones too)
barred (M3, D138; only when true): a guided run's closed node, MOVE and PASS_THROUGH refused (also on its `moves` entry);
fled (R7-2 item 5, draft; a demo run, only when true): the node was left by Flee, which resolves it (rules 1.9): say why it
  cannot be fought again;
  name (newcomer check 2026-11-15; Gorrak's node in a guided run's zone 1 only, at any `know`): his content name ("Gorrak the
  Fieldbreaker"), the node's title on the map (the tester met it as "Unknown" and "Elite"); never a rare (D137), so D50's
  hidden name tells nothing there; on a 'full' node it replaces the elite's `name: null`;
  closed (D142; only when true): a closed Road of a guided run's zone 1, TAKE_ROAD refused there (section 14.1);
  guided (D144; on a 'full' node only): 'script' or 'site', an unresolved Quest or Grind node of the guided zone that plays
  the overlay's fight (section 14.1): its `cl` is the script's (capped at ONB_SCRIPT_LEVEL_MAX), not its ring's band
```
Nothing else of a hidden node is read: qa/engine/s01b checks that a hidden node has only the skeleton keys and that
`mapView` (and `autoAction`) do not change when hidden contents are replaced.

### 10.4 Summary (expedition)
`summary(state)` adds `mapMode: 'expedition'` and `expedition = { walks, passes, dimFights, dimZones, bellsRung,
bellCharges (left), roads, swift, maxRing, zones: [{ z, time, nodes, walks, passes, dimFights, exit ('road' | 'bell' |
null), swift }], dimming (false in a run without the Dimming, D50), contracts (prep: { taken, completed, expired, abandoned, held, bought (option ids), reserve }) }` (`time`: the zone's tolls; the current zone's so far). (M2b v15) `swift`: Roads taken with the Swift passage; a zone's `swift`: the XP its Road paid (0 without). (prep) Echo lines `contracts` (completed × ECHO_PER_QUEST × ECHO_CONTRACT_MULT) and `reserve` (Reserve × PREP_ECHO_PER_POINT; (M3 v2, D152) on a first run the summary has `firstRun: true` and this line is the unspent camp points, labelled "Unspent camp points", content `prep.unspentLabel`, draft); `minutes` adds PACE_PREP_S once and PACE_HUB_CONTRACT_S per hub with an offer. `minutes` adds the walk and pass terms and the Bell
(rules 1.9.8). `death` as 10.2.

## 11. Heat (heat; rules 1.7.1-1.7.2, 1.9.10)
One meter for time pressure in both map modes (docs/specs/expedition.md section H; the UI rules are H.4; the player
sees it as the Furnace with the states Calm, Smouldering, Burning and Infernal, D68: the engine keeps the names below).
The engine computes everything the meter shows, so the UI never re-implements the line, the states or the Dimming's
clock. Every time value is a whole number of tolls (M2b v7): the line is rounded up per zone, `ceil(par × min(z, 6) /
6)` in integers (D70; Oath of Haste, par 100: 17, 34, 50, 67, 84, 100), so the heat is whole too.

### 11.1 `heatView(state)`
```
{ time, par (bossPar), z (state.zone.z; the Camp ZONE_COUNT + 1), line, heat (time - line; negative = in hand),
  inHand (max(0, -heat)), past (max(0, heat)), carry: { cumulative, carried, share }, stateRun, dimIn, stateDim, state,
  by ('run' | 'dim'), ascIfPar, gain, rarityUp, bar: { min, max, marker, beyond }, next: [{ action, ...heatPreview(action) }] }
```
- `off` (D186, R5-1 item 1, draft; demo.md 4.1a): true in a demo run, which has no heat layer: `state`, `stateRun` 'clear', `stateDim` null, `by` 'run', `ascIfPar` 0, `gain` and `rarityUp` 0, every preview's `pays` 'clear', `change` false and `dimFight` false (no Dimmed encounter). Tolls, `line`, `heat`, `parts` and `dims` as before. `summary(state).heat.off` and `mapView(state).dim.fights` (false) say the same. Absent in the full game.
- `carry` (newcomer check 2026-11-15: "budget reset to 20 in zone 2: does overspending carry over?", s0142): `cumulative`
  is always true: the line adds up zone by zone and FIGHT_BOSS counts the run's tolls against the par (rules 1.7), so
  tolls over or under a zone's share carry into the next zones and to Oruvath; `carried`: the heat when this zone was
  entered, against the line of the zone before (`state.stats.heat` zone record's entry - line(z - 1); positive = tolls over
  it, negative = in hand; the travel's tolls included); `share`: this zone's part of the line (line - line(z - 1); 0 at the
  Camp). So `heat = carried - share + the tolls spent since entering`: "17 to spare: this zone's 20, less 3 carried over".
  No rule change.
- `state`, `stateRun`, `stateDim`: one of `C.HEAT_STATES` (`'clear'`, `'warm'`, `'hot'`, `'scorched'`). `stateRun` from
  the heat (rules 1.7.2); `stateDim` from `dimIn` (rules 1.9.10), null without a Dimming clock (a rows run, the Camp,
  or `dimming: false`); `state` is the hotter of the two, and `by` names the clock that sets it (`'dim'` only when the
  Dimming state is hotter).
- `dimIn`: tolls until the player's node dims (0 or less: it is Dimmed), or null. Text: "Dimming: 3 tolls".
- `ascIfPar`: the boss Ascendancy if the player leaves the zone now and keeps the line from here ("Boss +2 %"; steps of
  ASC_PER_STEP 0.02 per ASC_STEP_TIME past the par, M2b v6). At the Camp it is the Ascendancy FIGHT_BOSS would give.
- `node`: inside a node, `{ state, gain, rarityUp }` of the state the node was entered in, which is what it pays (it
  can differ from `state` once the node's tolls are spent); null elsewhere (map, hub, Camp, boss, Dimmed encounter).
- `gain`, `rarityUp`: `C.HEAT_GAIN[state]` and `C.HEAT_RARITY_UP[state]`, the rewards of the state (rules 1.7.3):
  "+35 % XP and gold, 1 in 2 drops a rarity up" (Hot; Scorched "+50 % XP and gold, 7 in 10 drops a rarity up", M2b v6).
- `bar`: `min` = HEAT_BAR_MIN, `max` = HEAT_BAR_MAX, `marker` = heat clamped to the bar, `beyond` = -1 / 1 when the
  heat is off the bar (draw the arrow), else 0. The line is the mark at heat 0.
- `next`: the legal choices of the current phase that cost time, each with its preview: map moves (rows:
  `CHOOSE_NODE` per reachable lane and `TRAVEL_ON`; expedition: `MOVE` and `PASS_THROUGH` per neighbour, `TAKE_ROAD`,
  `RING_BELL`), hub and Camp services (`SERVICE`), `CAMP_GRIND`, and in a Grind `GRIND_SET_WAVES` and `NEXT_FIGHT`.
  Empty during a fight. Match an entry to a map node by `action.lane` or `action.nodeId`.

### 11.2 `heatPreview(state, action)`
```
{ time, timeAfter, line, heat, stateRun, dimIn, stateDim, state, by, ascIfPar,   (as heatView, after the action)
  change (state differs from now), dimFight, perWave, pays, swift, parts, dims }
```
- `dims` (D163, engine-2026-11-20b recommendation 3): the ids of the places the Dimming takes while the action's tolls are
  spent (a Dimmed encounter's tolls included): the nodes whose dimAt falls in (zone time, zone time + `time`], in the
  order they dim, then by id; the same nodes the step's `dimming` events list (unless a guided rescue or the corridor's
  release comes in between). A held corridor node is not counted. null when no Dimming clock runs (today's map, the
  Camp, a run without the Dimming) and for an action that leaves the zone. The node tooltip's "The Dimming takes N
  places while you are inside." Also in each `heatView.next` entry. Pure read.
- `parts` (newcomer check 2026-11-15: a Quest node cost 3 tolls and later 5, with no reason shown, s0033 / s0065): the
  tolls of `time` in spend order, `[{ why, tolls }]` summing to `time`. First the action's own: `why` is the node type a
  MOVE or CHOOSE_NODE enters (`'quest'`, `'grind'`, `'elite'`, ...), `'walk'` (a MOVE that does not enter), `'pass'`
  (PASS_THROUGH), `'travel'` (TRAVEL_ON, TAKE_ROAD), `'bell'` (RING_BELL's channel), `'trainer'` / `'vendor'` / `'inn'`
  (SERVICE), `'grind'` (CAMP_GRIND, GRIND_SET_WAVES, NEXT_FIGHT); then, with `dimFight`, `{ why: 'dimFight', tolls }`
  (TIME_DIM_FIGHT, or TIME_DIM_ESCAPE with `escape: true`): the node is Dimmed by the time the action's own tolls end, so
  the cost can say "3 for the quest, +2 for a fight in the Dimming". Also in each `heatView.next` entry.
- `swift` (M2b v15, rules 1.9.7): for `TAKE_ROAD`, the Swift passage XP the Road pays now (as `mapView.swift.xp`); null
  when it pays none and for every other action.
- `time`: the tolls the action costs (`timeAfter` = run time then), as the engine spends it: node tolls (rules 2.0, 1.9.8), a walk or a pass
  (TIME_WALK), TRAVEL_ON and TAKE_ROAD (TIME_TRAVEL), the Bell's channel (BELL_CHANNEL_TIME), a service, a Camp wave,
  n Grind waves. `dimFight`: the step, node, service or channel ends on a node that is Dimmed by then, so a Dimmed
  encounter follows (rules 1.9.6); its tolls are included (TIME_DIM_FIGHT; TIME_DIM_ESCAPE for a MOVE that walks
  farther from the Shardfall, M2b v12) and the state after is Scorched. `perWave`: a Grind
  whose waves are chosen inside (today's map): `time` is one wave. Text: "3 tolls, ends Smouldering".
- Leaving the zone (TRAVEL_ON, TAKE_ROAD, RING_BELL): the state after uses the next zone's line (the Camp: the par);
  `dimIn` is null there (the next zone's map is not drawn yet; its hub is at least 3 hops from the Shardfall, so it
  starts Clear).
- `pays`: for an action that enters a node (CHOOSE_NODE, MOVE into an unresolved node), the state the node is entered
  in: the state now, with the Dimming clock of the node entered (rules 1.7.3 fixes the node's rewards by it). null
  for every other action.

### 11.3 Rewards and the summary (rules 1.7.3, 1.7.4)
- Entry state: `state.node.heat`, the `node` event's `heat` and `state.fight.heat` (each fight of the node) are the
  state at the moment of entry, before the node's tolls (`heatPreview(...).pays` showed it).
- XP and gold of the node × (1 + `C.HEAT_GAIN[heat]`) after rested and meta: the `xp` and `gold` events carry the
  extra as `heat`.
- Every item rolled on a drop table in the node is one rarity step higher below `C.HEAT_RARITY_UP[heat]`; the item's
  `rarity` is the final one (no extra field).
- `summary(state).heat`:
```
{ trackPerZone: [{ z, line, entry, exit }],   (z: 1-6, the Camp ZONE_COUNT + 1; line: whole tolls; entry / exit:
                                                run tolls; the last zone's exit = the run's time so far)
  timeByState: [clear, warm, hot, scorched], nodesByState: [4], fightsByState: [4] (fights won in map nodes),
  echoHeat }                                   (the Echo line `heat`, before the Oath multiplier)
```
  The tolls-against-the-line chart: per record, heat `entry - line` at arrival and `exit - line` when left.

## 12. Dev tools (dev; dev only, not game rules)
Owner feedback 2026-11-11 07:41 [stated]: "in-game dev tools from a menu, so he can test any stage without playing
through". `R.debug` (src/engine/debug.js) builds or changes a run for testing; the UI's Dev menu (src/ui/dev-menu.js)
calls it through the bridge, and nothing else in the game or the simulator does. Pure and seeded like `step`: every run
helper returns `{ state, events }` with a new state (its input is never changed) that passes `debug.validate`, and the
same state with the same calls gives the same result. Errors are `IllegalActionError` (`code 'ILLEGAL_ACTION'`) naming
the helper and the reason.

**Dev runs.** Every run helper marks the run: `state.dev = { tools: [ids of the helpers used], god, godUsed, n (dev
encounters started), talentPoints (given) }`. A dev run's `summary` has `dev: { god (god mode was on at some point),
tools }` and earns no Echoes: `echoes = { lines: [], base: 0, oathMult, total: 0, withheld }` (`withheld` = what the run
would have earned); `END_RUN` returns the profile as it was (no Echoes, no run counted, no boss flags; meta.js
`applyRunToProfile`). A normal run has no `dev` key in its state or summary. `setProfile`, `grantEchoes` and
`fullCatalogue` change the profile, not the run, and do not mark it.

| Function | Returns | Notes |
|---|---|---|
| `build({ content, classId, petId, name, seed, profile, oaths, mapMode, vision, dimming, prep, zone, level, rarity, ilvl, talents, gold, potions, time })` | `{ state, events }` | A run at zone `zone` (1..ZONE_COUNT; ZONE_COUNT + 1 = the Camp), phase ZONE_HUB (CAMP). Defaults: classId `rogue`, a Hunter's first pet the profile has, seed 0, `oaths` [] (sworn in CREATE; the profile must own them), mapMode and prep as `newRun` (D116: `expedition` with the start camp, left with nothing bought, every point Reserve; `rows` the classic map), level the zone's first (the Camp MAX_LEVEL), rarity DEV.RARITY, ilvl level + the rarity's `ilvlBonus` (at most ILVL_MAX), talents `'auto'` (autoplay's default build, one SPEND_TALENT at a time) or `'unspent'`, gold DEV.GOLD_V × V(level) copper, potions DEV.POTIONS Healing Draughts (a Mage as many Mana Draughts too), time (whole tolls) the line of zone - 1 (on schedule; whole since M2b v7; the expedition zone's clock starts there); the old option `hours` throws. Every slot holds fixed-stat gear of that ilvl and rarity (as starting gear: the class's primary, STA, the power affix; generated names). Every spell the trainer teaches up to the level is learned and trained to it; the bars are autoplay's; full HP and mana. The heat records (summary `heat`) and the expedition zone records start at this zone; zones left = zone - 1 |
| `toCamp(state)` | `{ state, events }` | To the Camp (phase CAMP), leaving whatever is open (below); the run's time stays; zones left at least ZONE_COUNT |
| `toBoss(state, { phase })` | `{ state, events }` | The end-boss fight (phase BOSS, round 1), from anywhere (the Camp first). `phase` 2: the boss at floor(P2_AT × HP), 3: ceil(P3_AT × HP) - 1, each reached by the engine's own phase change (rules 10.2: Shards come with phase 2, go with phase 3); its intent and track are then shown for the new phase. Ascendancy from the run's time (rules 1.7) |
| `nextZone(state)` | `{ state, events }` | The next zone's hub as by TRAVEL_ON (a Road, TAKE_ROAD, on the expedition map): TIME_TRAVEL, no level gate; from zone ZONE_COUNT the Camp. Throws at the Camp. (M2b v15) Never the Swift passage: the level stays as built |
| `encounter(state, { ids, level })` | `{ state, events }` | A fight against one or more enemy templates by id, any kind, each as its template's `kind` (normal, elite, rare, trash, dboss) at `level` (default: the player's level). Fight kind: `dboss`, `elite` (elite or rare), `trash` or `grind`, by the strongest; an engage round as every fight; no flight from a dungeon boss; no heat. Played in phase NODE as node `{ type: 'dev', cl, stage, k, heat: null, from, enemies, id (expedition: the player's node) }` on the dev stream (`STREAM.dev(seed, n, 0)` the fight, `(seed, n, 1)` its loot). Won or fled, the player is back at `from` (`MAP`, `ZONE_HUB` or `CAMP`); kills pay their XP, coin and loot; no map node is resolved |
| `killTarget(state, target)` | `{ state, events }` | Kill a living enemy of the current fight (default: `defaultTarget`) through the damage pipeline (`damage` event `src: 'dev'`): kill rewards, a boss's phase changes. The last one ends the fight as a victory (a boss kill ends the run). Then the settle step (expedition) |
| `refill(state)` | `{ state, events }` | Full HP and mana, the pet alive at full HP; in a fight also full energy and focus, no cooldowns, potions ready |
| `setGod(state, on)` | `{ state, events }` | God mode: the player takes no damage. It works as a lasting IMMUNE that Final Dark does not pierce (`damage` event `amount: 0, hpLost: 0, immune: true, god: true`), so a heavy blow on the player counts as avoided (rules 7.13: OFF_BALANCE; 7.12: its wind-up answered). The pet takes damage as usual. Turning it off when it is off changes nothing |
| `give(state, { gold, potions, talentPoints })` | `{ state, events, given }` | Gold in copper; Healing Draughts while the bag takes them (a Mage as many Mana Draughts); unspent talent points on top of the level's (rules 6: `talentPointsFree` counts them, SPEND_TALENT spends them). `given`: what was added |
| `setTime(state, time)` | `{ state, events }` | (M2b v7: was `setHours`) The run's time in tolls (whole, >= 0): heat, the boss's Ascendancy. The zone's own clock stays: on the expedition map its arrival toll moves with the run's, so the Dimming stands where it was; the zone's open heat record moves the same way |
| `setHeat(state, heatState)` | `{ state, events }` | `setTime` to `line + x` (whole; no rounding needed since M2b v7), x the middle of the state's band (rules 1.7.2): Clear HEAT_WARM_AT - (HEAT_HOT_AT - HEAT_WARM_AT) / 2, Warm (HEAT_WARM_AT + HEAT_HOT_AT) / 2, Hot (HEAT_HOT_AT + HEAT_SCORCH_AT) / 2, Scorched HEAT_SCORCH_AT + (HEAT_SCORCH_AT - HEAT_HOT_AT) / 2. `heatView(...).stateRun` is then that state |
| `revealMap(state)` | `{ state, events }` | Expedition: every node of the zone seen (`know: 'full'`). Today's map hides only rare elites, traps and vendor Embers: Scout's Eye is on for the rest of the run (`state.meta.scout`). Throws at the Camp |
| `setMapMode(state, mode)` | `{ state, events }` | Play on with the other map: the current zone is drawn again in that mode and the player is at its hub (services again; its heat record stays); at the Camp only the mode changes. An expedition starts without vision unlocks, with the Dimming and BELL_START_CHARGES. The same mode changes nothing |
| `grantEchoes(profile, n)` | profile | n more Echoes to spend (not counted in `earned`) |
| `resetOnboarding(profile)` | profile | (M3, m3-onboarding.md E8) `guide` `'todo'`, `welcome` false; unlocks, Echoes and runs stay. The Dev menu's "Reset onboarding" also clears the UI's `tbwcr.hints.v2` |
| `fullCatalogue(profile)` | profile | Every `C.META` entry at its highest rank (no Echoes spent) |
| `setProfile(state, profile)` | `{ state, events }` | The state with another profile: in CREATE the one START_RUN reads (pets, Oaths, unlocks); in a run the one END_RUN updates (the run's `state.meta` stays as START_RUN made it). Not after ENDED |
| `enemies(content)` | `[{ id, name, kind, archetype, family, zone }]` | Every enemy template once, with its home zone (the first zone that lists it; null if none) |
| `validate(state, { steps = true })` | string[] | The state checks every helper's result passes (empty = valid): version and phase; plain JSON (`serialize`/`deserialize` round trip, no object shared); the character (level and XP, HP and mana in range, the pet, `player.d` current, talents with their ranks, tier gates and `talentSpent`, spells known and trained up to the level, the bars, gear in its slots, bag stacks and capacity, unique item uids below `nextUid`, gold); the zone and node for the phase (a `dev` node only during its fight); the fight (enemy indices, HP, intents, INTENT_TRACK_LEN track entries); `mapView`, `heatView` and `summary` do not throw; `legalActions` is not empty and `autoAction` is legal; with `steps`, every listed action steps without error. It passes every state of autoplay runs (qa/engine/s14-debug.test.mjs) |

**Leaving what is open** (`toCamp`, `toBoss`, `nextZone`, `encounter`, `setMapMode`), by the engine's own exits: the
loot window's items are dropped (`lootDropped`), a fight is left without its rewards, a service closes (a hub vendor's
stock is kept), a map node is resolved as after a flight (`completeNode`), a Dimmed encounter or a dev fight ends where
it would, and the end-boss fight is left for the Camp.

Constants (src/constants.js `DEV`, dev tools only):

| Name | Value | Use |
|---|---|---|
| DEV.GOLD_V | 30 | `build`: gold = DEV.GOLD_V × V(level) |
| DEV.POTIONS | 5 | `build`: Healing Draughts (and Mana Draughts for a Mage) |
| DEV.RARITY | uncommon | `build`: gear rarity when none is given |

## 13. Start camp and contracts (prep; docs/specs/expedition.md 2-3, task 2b.5)
An expedition run created with `newRun({ mapMode: 'expedition', prep: true })` goes `CREATE -> PREP -> ZONE_HUB -> ...`:
START_RUN builds the character and opens the start camp; SET_OUT applies the purchases and enters zone 1. (D116) This is
`newRun`'s default since D116: `newRun({})` is `{ mapMode: 'expedition', prep: true }`. With `prep: false` an expedition run
plays exactly as before 2b.5 (no PREP, contracts, hub offers or Spyglass; the story chain stays), and a rows run
(`mapMode: 'rows'`) never has any of it (both checked run for run against the engine before 2b.5).
`debug.build({ mapMode: 'expedition' })` (its default too) sets out with nothing bought. sim/lib/policy.mjs `makeBot`
answers phase PREP since 2b.5's sim slice. (M2b v10) The M2b v10 numbers that are not contract numbers (XP_WEIGHT_MULT 1.4, EXPED_TIME_DUNGEON 5;
DUNGEON_DIM_HOLD 3 until M2b v12 removed it) act on every expedition run, with or without `prep`; rows runs are untouched by v10.
(M2b v12) The same holds for EXPED_DROP_MULT 1.9 and TIME_DIM_ESCAPE; the Delve's price 2 acts with `prep`.

### 13.1 Rules as the engine plays them
- Points: `PREP_POINTS + PREP_POINTS_PER_QM × min(profile.unlocks.quartermaster, 2)`. Spent on contracts (their price),
  options (each bought once) and rerolls (REROLL_PRICE each, not refunded); DROP and SELL refund. Left at SET_OUT: Reserve.
- (D128, a lean start camp) CONTRACT_BOARD_SIZE 3: the board is zones 1, 2, 3 (was 8; CONTRACT_BOARD_EXTRA retired).
  REROLL_BOARD is refused ("no reroll at the start camp") while `C.GATES.campReroll` is off, its default; on, the rule
  below holds. BUY_PREP refuses an option not in `C.PREP_CAMP_OPTIONS` ("not offered at the start camp"): the camp sells
  Field Draughts, Ember of Return, Region Charts and Tracker's Notes; the other options keep their SET_OUT effects.
  `contracts.js drawBoard(s, k, kept, size)` draws a board of `size` slots (default `boardSize(s)`; tests draw 8).
- (D150, cut list item 15) A profile's first run (`contracts.js firstRun`: `profile.runs` 0; a dev run leaves `runs`
  unchanged) draws `C.CONTRACT_BOARD_FIRST_BANDS.length` (1) slot with the bands of `C.CONTRACT_BOARD_FIRST_BANDS`
  ([[1,1]]: zone 1, no zone draw), whatever `GATES.boardAcrossRun`; `boardBand(i, first)`, `boardSize(s)`; a reroll keeps
  it. prepView's `board` has that one entry; a later run is unchanged run for run. The sim's fixed profiles (P0, P10, PALL;
  sim/lib/profiles.mjs) have `runs` 0, so they play the first-run board. (M3 v2, D152) With `C.GATES.firstRunLean` on this
  is the **second** run's board (`profile.runs` 1; `contracts.js smallBoard`); the sim's PN (N >= 1) and PALL have `runs`
  2 (FIXED_PROFILE_RUNS), P0 `runs` 0.
- (M3 v2, D152; changes-m3-v2.md 1; `C.GATES.firstRunLean`, on) **A lean first run**: `expedition.js leanFirst(s)` = the
  switch on, a run with the start camp and `firstRun(s)` (`profile.runs` 0). Then: points PREP_POINTS_FIRST (5); no board
  (`boardSize` 0; TAKE_CONTRACT and DROP_CONTRACT refused, "no contract on the board"); BUY_PREP refuses an option whose
  kind is not `supply` ("not offered on a first run"); no hub offer in any zone (`zone.hubOffer` null, stream `hubc` not
  drawn); `contractView` null all run; the Homeward Bell not in hand in zone 1 (`expedition.js bellHidden`: RING_BELL
  refused, "the Homeward Bell is not in hand yet"; section 10.3 `bell.hidden`); the points left at SET_OUT are kept in
  `exp.reserve` and pay the Echo line `reserve`; summary `firstRun: true`. An expedition run without the camp, or the
  switch off, has none of this (the first run of D150 above).
- (D132, the board across the run) With `C.GATES.boardAcrossRun` on (the default), slot i draws its zone from
  `C.CONTRACT_BOARD_BANDS[i]` = [[1,2],[3,4],[5,6]]: the board is one offer each from zones 1-2, 3-4 and 5-6. Off: the
  D128 board (zones 1, 2, 3; the stream as D128 drew it). `contracts.js boardBand(i)` gives a slot's band [lo, hi] under
  the switch. prepView's `z`, `zoneName`, `band` and `reward` follow the drawn zone (no new fields).
- Board (`prep(k)`): slot i takes its zone from its band `boardBand(i)` (D132, switch on: CONTRACT_BOARD_BANDS[i]; off:
  zone i + 1 while i < ZONE_COUNT; past those: 1..ZONE_COUNT): 1 draw `lo + nextInt(hi - lo + 1)` when lo < hi, none for
  a band of one zone. Each offer: kind by weight CW_* (1
  draw); Cull and Bounty: region (1 draw, uniform over the zone's regions in content order), family (1 draw over the
  region's families; null without), Bounty: its elite (1 draw over the zone's rares of that family, else over all its
  rares); Delve: the zone's dungeon. REROLL_BOARD replaces every offer not taken by the same slot of `prep(k + 1)`; a
  taken slot still makes its draws and keeps its offer. No repeats (2026-11-11): a slot whose offer equals one already on
  the board (same zone, kind, region, family and elite; an earlier slot or a taken offer) takes instead one `weightedIndex`
  draw over the offers it can draw (its band's zones, each 1 / band size: a zone slot its zone, a band slot its band, an
  extra slot every zone) that are not on
  the board, each weighted by its chance in the normal draw (kind weight, then 1 / regions, 1 / families, 1 / the elite
  list), in the order zone, kind (CONTRACT_KINDS), region, family, elite; with none left the offer stays. A board without
  a repeat is drawn as before; the zone and band slots of `prep(0)` never change. `contracts.js sameOffer` is the comparison.
- Slots: at most CONTRACT_SLOTS contracts held at once (taken and not complete, expired or abandoned).
- SET_OUT: Field Draughts, Trail Pack and the Ember go into the bag (what does not fit: the loot window); Second Clapper
  +1 Bell charge (at most BELL_MAX_CHARGES); Pack Mule +PREP_MULE_SLOTS bag slots for the run (`bagCapacity`); Region
  Charts, Tracker's Notes (TRACKER_RADIUS), Local Guide (+GUIDE_RADIUS_BONUS radius) and the Spyglass (SPYGLASS_CHARGES)
  for the run. Owned (not for sale): Region Charts with `cartographer`, Tracker's Notes with `old_hand` (profile unlocks)
  or with the newRun `vision` option (`charts`, `guide`).
- Sites, when a zone is generated (held contracts of the zone, in the order taken) and when the hub contract is taken, on
  `map(z)` after the node types: Cull: one draw per Quest or Grind node (id order) below CULL_SITE_IN in the target region,
  else CULL_SITE_OUT; then while fewer than CULL_SITES + CULL_SITE_SPARE, one draw adds a Quest or Grind node of the region;
  then per site (id order) without a mob of the family: one draw picks a zone normal of the family, which replaces the last
  mob, else an earlier one, the first that keeps rules 7.14 (none: unchanged). Bounty: BOUNTY_PLACED times one draw over the
  region's ring 2-3 nodes that are not the Dungeon, a Rest, a Road, the Shardfall, the Trainer or a site; a non-Elite is set
  up again as an Elite on `node(z, id)`; its elite becomes the bounty's rare. Delve: the Dungeon (no draw).
- Progress: a site counts when its node is won: a Quest's encounter, a Grind's first wave, an Elite's fight, a Dungeon's
  boss. The last one completes the contract at once: XP `round(xpFrac × XP_WEIGHT_MULT × xpToNext(CL_c) × (1 + Quick
  Study + Insight))` with no level-difference modifier (M2b v10; was `eventXp`, diffMod at the player's level), not a kill
  (no rested XP), 0 at MAX_LEVEL, then the node's heat; CL_c = 10z - 2 (CONTRACT_CL_OFFSET 8, M2b v10); gold
  `goldV × V(CL_c)` (`why: 'contract'`; Prospector and the node's heat apply), and an item choice of
  `choices` items on table `contract` or `bounty` at level CL_c from the node's loot stream (heat's rarity step applies),
  offered after the node's own rewards (`CHOOSE_REWARD`). A completed Bounty's other site gets its own elite back.
- Expiry: leaving a zone (Road or Bell) expires its held contracts. Story chain: off on the expedition map.
- Hub contract (`hubc(z)`, zones 2-6, as one board offer): `TAKE_HUB_CONTRACT` before the zone's first LEAVE_HUB.

### 13.2 `prepView(state)`
```
{ points, spent, left, slots, held,
  board: [{ index, z, zoneName, band: [min, max], kind, region, regionName, family, template, name (Bounty: the elite's
    name), dungeon (Delve: its name), need, price, reward: { cl, xpFrac (levels-worth incl. XP_WEIGHT_MULT), xp (M2b v10:
    the XP it pays if completed now, before heat; 0 at MAX_LEVEL), gold (copper, before Prospector and heat), choices,
    table, rarity: { rare, epic } }, taken, canTake, canDrop }],
  options: [{ id, name, kind ('supply' | 'vision'), price, owned, bought, canBuy, canSell, why (why it cannot be bought),
    item, qty, bell, slots, charges }]   (D128: only the ids of C.PREP_CAMP_OPTIONS, in PREP_OPTION order),
  reroll: { open (D128: C.GATES.campReroll; the screen shows no reroll while false), used, max, price, can },
  reserve: { points, echoes },
  first ((M3 v2, D152) true on a lean first run, else false) }
```
(M3 v2, D152) On a lean first run (13.1) `board` is `[]`, `options` lists the two supplies only (Field Draughts, the Ember
of Return), `points` is PREP_POINTS_FIRST, and `unspent: { points, echoes }` (points left, × PREP_ECHO_PER_POINT) replaces
`reserve` (absent then): the camp's line content `prep.unspentFirst` (draft), "Points you do not spend: +{echoes} Echoes
at the end of the run."

### 13.3 `contractView(state)`
```
{ slots, held, reserve,
  contracts: [{ id, z, zoneName, band, kind, region, regionName, family, template, name, dungeon, need, price, reward,
    from ('board' | 'hub'), progress, status ('active' | 'later' | 'complete' | 'expired' | 'abandoned'),
    lost (true only on an 'active' one: the Dimming has made it impossible, R3-5, draft) }],
  hub: null or { ...the offer as above, reserve (TAKE_HUB_CONTRACT reserve legal), swap: [contract ids a swap may give up] } }
```
Site locations are never in it: the map shows the marks the player sees (`mapView` node `sites`). `lost` (demo blind round 3 R3-5, draft; view only, no state or event): set on a held contract of this zone whose sites won plus sites still open (not done, not Dimmed: `canEnter`) fall short of `need`; the contract stays held until the zone is left (the UI says "Lost to the Dimming"). (M3 v2, D152) `null` for
the whole of a lean first run (13.1): no tracker, no slots or Reserve line, no hub contract card.

### 13.4 Engine defaults (confirmed by the designer, M2b v10, D90)
Each option once per run (supplies do not stack); a Bounty's elite of another family when the zone has no rare of the
target family (a fallback: content adds the missing family rares before the flip); the Trainer is never a Bounty site and
a completed Bounty's other node gets its own elite back; a Cull site without a mob of the family takes a zone normal of
it, else stays as it is (it still counts); the hub contract only before the zone's first LEAVE_HUB; `swap` names the
contract it gives up: `TAKE_HUB_CONTRACT(mode, contractId)`, `contractId` for `swap` only (ignored with `reserve`); a
Delve shows its dungeon's type while held or complete; a Grind site counts at its first wave won; REROLL_BOARD replaces
slot by slot from `prep(k + 1)` (with `GATES.campReroll` on; off since D128); board draws: kind, region, family (always one draw), the Bounty's elite, extra slots
their zone first; Cartographer, Old Hand and Quartermaster are read from `profile.unlocks` (catalogue entries in `C.META`
since the M2b v11 build, section 9; `C.META_EXPEDITION` names the three); autoplay's start camp: (D133, `C.GATES.autoEmberFirst`
on) the Ember of Return when affordable (`BUY_PREP` legal: points, EMBER_MAX_CARRIED), then the board's
contract for each of zones 1-AUTO_PREP_ZONES whatever its kind (D132: on the board across the run that is the zone 1-2
offer, and the middle offer only when it is zone 3; unchanged by D132) (a Delve costs 2 again since M2b v12) while AUTO_PREP_RESERVE
points stay, then (D133) Field Draughts when AUTO_PREP_RESERVE points still stay after them; with the switch off, the order
before D133: Field Draughts first, then the contracts, no Ember; the hub contract from Reserve when it can; its map policy
does not seek sites. (M3 v2, D152, draft engine choice) On a lean first run it keeps no Reserve (AUTO_PREP_RESERVE is for a
hub contract): the Ember of Return, then Field Draughts, all PREP_POINTS_FIRST points; it never rings a hidden Bell.

## 14. The guided first run (M3; docs/specs/m3-onboarding.md 2, 4.2, 5 E1-E10; D135, D137, D138, D141, D142, D147, D149, D150)
`newRun({ tutorial: true })` (the expedition map with the start camp; `src/engine/tutorial.js`) plays the profile's guided first
run. Zones 2-6 and everything after the guide are the normal rules. A run without the option is unchanged run for run
(qa/engine/s18 golden check). The balance bots never set it. Numbers: `C.TUTORIAL_SEED` and `C.ONB_*` (m3-onboarding.md 12).

### 14.1 Seed and overlay (E1, E2)
- `state.tutorial = { on, skipped, ended, rescues, script, sites, elite, beats }` from START_RUN (`script`: scripted fights
  ended; `sites`: Cull site fights started; `elite` (D142): how Gorrak's fight in the guided zone ended, null, `'victory'`,
  `'fled'` or `'rescue'`; `beats`: engine bookkeeping, read `tutorialView`; (Lead 2026-11-14, draft) `top`, the last
  top line's beat, and `fl`, the beats counted by the fight's cap since its start: bookkeeping too). `create.tutorial` is true.
- Zone 1's streams `map(1)`, `node(1, id)`, `fight(1, id, k)`, `loot(1, id)`, `dim(1, id, n)` and the hub vendor take
  `C.TUTORIAL_SEED` (8736, D137) in place of the run seed (`expedition.js zoneSeed`), skipped or not, so every guided run
  gets the same zone 1 (Cull sites 1, 4, 7; Gorrak on node 18; Roads 23, 27, 19; Shardfall 25). Item names keep the run seed.
- Board slot `CONTENT.tutorial.board.slot` (1) is the content's contract (a Cull of `wild` in region `z1_wilds`, zone 1)
  after the board's own draws, so slots 2-3 are those of the run seed; a reroll keeps it. (M3 v2, D152) A first run has
  no board (13.1): no Cull, so its first three Quest or Grind fights are S1-S3; "Play the guide again" keeps the Cull.
- (M3 v2, D152; `C.GATES.gorrakBounty`, on) **Gorrak's bounty**: on a lean first run (13.1), his victory in the guided zone
  pays the guided Cull's reward on his node's reward stage (`contracts.js bountyReward`): XP CULL_XP_FRAC × XP_WEIGHT_MULT
  × xpToNext(CL_c) of zone 1 (CL_c 8; no level-difference modifier; heat applies; `xp` `why: 'bounty'`), gold CULL_GOLD_V ×
  V(CL_c) (`gold` `why: 'bounty'`), then event `bounty { xp, gold }`, and a choice of CONTRACT_REWARD_CHOICES items on table
  "Contract" (a reward set `{ kind: 'items', items, bounty: true }` before the node's own rewards). Not on a flight or a
  rescue, not on a later run.
- Gorrak: the Elite node nearest the hub (ties: lowest id) holds `elite.enemy`, alone unless `elite.add`, never the rare
  unless `elite.rare`, at `clamp(L, ONB_ELITE_LEVEL_MIN, ONB_ELITE_LEVEL_MAX)` (the map's elite `level` follows L).
- Gate (D138): while the guide runs, his node is barred until script `elite.gate.afterScript` (`s3` since D143, was `s4`)
  has ended (won, fled or rescued): `MOVE` and `PASS_THROUGH` onto it are illegal, `mapView` marks the node and its move
  `barred: true`, the autoplay map policy treats it as closed. SKIP_GUIDE (and leaving zone 1) opens it. (M3 v2, D152;
  `C.GATES.guidedHold`, on) The gate is **every fight**: `state.tutorial.fights` (0 at START_RUN; only with the switch on)
  counts each fight that ends in the guided zone (won, fled or rescued; any kind but the end boss and the Camp, a dev fight
  not), Gorrak's own excepted; his node opens when `fights >= C.ONB_ELITE_FIGHTS` (3) or when no unresolved, undimmed Quest
  or Grind node is left (`tutorial.js fightNodes`), and stays open (`zone.tut.open`). `elite.gate.afterScript` is retired
  (no longer validated); with the switch off the gate is after `C.ONB_GATE_SCRIPTS` (3) scripts, as D143.
- (M3 v2, D152; `C.GATES.guidedHold`) **The corridor**: `setupGuidedZone` holds the hub, Gorrak's node, one shortest path
  between them, the Road nearest him and one shortest path to it (`tutorial.js corridorOf`, `shortestPath`: the neighbour one
  hop nearer with the lowest id; TUTORIAL_SEED: 0, 1, 7, 18, 19) while the guide is on: `zone.hold = { ids, release: null,
  at }`, and the Dimming's schedule is drawn without them (`dimSchedule(zone, held)`; their `zone.dimBase` entries are null).
  A held node never dims (`dimAt` Infinity; `mapView` node `held`). `refreshOverlay` releases it when his fight has ended or
  the guide has ended (SKIP_GUIDE, ONB_RESCUE_MAX rescues, a skip at the camp: then no corridor is held at all):
  `hold.release` = the zone toll, and corridor node i in order of hops from the Shardfall (ties: lowest id) gets `hold.at[id]
  = max(dimAtHops(hops), c + ONB_HOLD_RELEASE + i)` on the Dimming's clock c (zone toll minus `zone.dimShift`).
- Roads (D142): while the guide runs, the zone's Roads are closed until Gorrak's fight has ended (won, fled or rescued;
  his fight carries `fight.tut = { kind: 'elite', i: 0, id }` and its end sets `state.tutorial.elite`): `TAKE_ROAD` is
  illegal ("the Roads are closed for now ..."), `mapView` marks every Road `closed: true` and `onRoad` is false on one, so
  `legalActions` and `heatView.next` leave it out. They open as well when he can no longer be fought: his node resolved or
  Dimmed, or still barred with no unresolved, undimmed Quest or Grind node outside a held contract's sites left to play the
  scripts (so zone 1 never locks); never while his fight is on (his own tolls may dim his node during it). Engine choice
  (draft): `RING_BELL` stays legal, the emergency exit. SKIP_GUIDE (and leaving zone 1) opens them; `tutorial.js
  roadsClosed` is the rule, written on the Road nodes after every action (`refreshOverlay`), which `TAKE_ROAD` and `mapView`
  read. The autoplay map policy, while they are closed: once his node is open it walks to him first (the cheapest way:
  fewest Dimmed steps, then tolls; MOVE onto his node), before exploring further; while his node is barred, where it would
  leave it goes to the nearest node that plays the next script. Seed 8736, every class, 20 run seeds each, with the gate
  after S3 (D143): he is entered at zone toll 13 right after S3 and won, G9 learned, zone 1 left by Road 19 at toll 19 with
  0 Dimmed encounters, the Bell kept, 0 rescues; S4 is not played on that route (D147: the same route with S3 the wind-up
  fight, G8 open before G9 [source: docs/handoffs/engine-2026-11-14.md]; D149: the same route with the Hexer's wind-up on
  its turn 1, G8 learned on autoplay by the Mage and the Hunter, and by every class that follows the joint line [source:
  docs/handoffs/engine-2026-11-14b.md]) [source: docs/handoffs/engine-2026-11-13d.md 1]. With the gate after S4 (D142 as first built) he was fought at zone toll 17-20 and zone 1 left by the Bell at toll 26
  after 2 Dimmed encounters [source: docs/handoffs/engine-2026-11-13c.md 4].
- Scripts and sites: every unresolved Quest and Grind node of zone 1 plays its role, laid on its encounter after every
  action (so `mapView` shows it): a node with a held contract's site plays `siteFights[min(sites, last)]` at the node's level;
  any other plays the next script `scripts[script]` (S1-S4, ONB_SCRIPTED_FIGHTS) at `min(its level, ONB_SCRIPT_LEVEL_MAX)`
  (its `cl` too); once the scripts are used up, its own encounter. A Grind plays it as its only wave. `fight.tut = { kind
  ('script' | 'site'), i, id }`. A scripted fight's end (any outcome) advances `script`. (D144) A Quest node shows the
  quest of its role (content `quest` of the script or site fight, a quest whose enemies are that fight's; the node's own
  quest once the role is lifted), so the node's `quest`, the `quest` event and `mapView`'s `title` match the enemies; `mapView`
  marks such nodes `guided` (10.3). (Newcomer check 2026-11-15, draft) A role goes to whichever such node is entered first, so
  no unresolved guided node holds a quest: its `title` is null (every such node would play the same next script, and two
  nodes showed "The Hedge Breaker"). The node being played keeps the role, `quest` and enemies its fight started with until it
  is resolved or left (`refreshOverlay` skips `state.node`): before, its reward stage re-laid the next script on it, so the
  finished node showed the next quest. Its fight, events and rewards never read the re-laid fields: runs are unchanged.
- Wind-ups (D138): in an overlay fight only enemies with `windup: true` play a scripted action as a wind-up (the
  first-meeting mechanism, any fight kind); every other quest fight of the guided zone has no first-meeting wind-up. (D149,
  draft) It is the action of their turn `C.ONB_WINDUP_TURN` (1, round 2 after the engage round; startFight sets the enemy's
  `windupTurn`), not SIGNATURE_TURN (2) as other first meetings: S3's Scarecrow Hexer winds up Bolt (Hex Bolt on turn 2 is a
  normal cast), so a control from the engage round (Sap, Binding Glyph, Lay Trap) answers it at round 2's start, in the step of
  the ENGAGE (m3-onboarding.md 2.8 item 6). Elite, rare and dungeon-boss wind-ups and Deathblows are unchanged.
- S1's loot (`scripts[0].loot`), on a win, replaces its drops: one item of rarity `loot.upgrade` for the class's weakest slot
  by `itemScore` (fixed stats as starting gear, ilvl = the node's level + the rarity's bonus; an upgrade), and
  ONB_LOOT_POTIONS of `loot.consumable`.
- `validateContent` checks the table (content.js `validateTutorial`): seed = C.TUTORIAL_SEED, board kind / zone / region id /
  family, site fights and exactly ONB_SCRIPTED_FIGHTS scripts of the zone's normals, `windup` booleans, the loot's rarity and
  consumable, the elite among the zone's elites with its Deathblow among its abilities, `gate.afterScript` a script id ((M3
  v2, D152) retired: only a `gate` object is required), the beats of `C.ONB_BEATS` (17 since the D150 follow-up: G1-G17)
  and 37 hints H01-H37 in order.

### 14.2 Rescue and SKIP_GUIDE (E3, E4)
- The guided zone: zone 1 while the guide is neither skipped nor ended. A death there (not the Camp or the end boss, which
  zone 1 never has) is a rescue, before any resurrect source: event `rescue`, the fight ends (no `victory` or `fled`), the
  player goes back to the node it came from (`zone.path`; after a Dimmed encounter or a dev fight: the same node) with full
  HP and mana and a living pet at full HP, the node stays unresolved, ONB_RESCUE_TOLLS tolls (`time` `why: 'rescue'`; the
  Dimming moves), `tutorial.rescues` + 1. Back on the hub out of the Dimming it is a hub visit (phase ZONE_HUB). (M3 v2,
  D152; `C.GATES.rescueDim`, on) The rescue's tolls do not move the Dimming (`zone.dimShift` += them), then it falls back
  one toll at a time while more than floor(DIM_RESCUE_MAX_SHARE × nodes) are Dimmed (event `dimBack`), rules 1.9.6.
- (D147) A rescue starts no fight: the settle step does not count the rescue's tolls (or the fight's) for a Dimmed
  encounter, so the player stands in phase MAP (ZONE_HUB on the hub, a dev fight's own phase) with no node or fight open,
  also on a Dimmed node (before D147 the settle step started a Dimmed encounter there at once, and a rescue from it led to
  the next one for ever). The next action's tolls are checked as usual (a walk onto a Dimmed node starts its encounter); a
  Homeward Bell that was ringing completes in the same step.
- (D147) The `C.ONB_RESCUE_MAX`-th (3) rescue ends the guide as SKIP_GUIDE does, after the rescue: `tutorial.skipped`,
  event `guideSkipped` with `why: 'rescues'` and `rescues`, so the next death is a normal one (resurrect sources, else the
  run ends) and END_RUN sets `profile.guide` `'skipped'`. The summary tells it apart from SKIP_GUIDE by `skipped` with
  `rescues` = ONB_RESCUE_MAX (SKIP_GUIDE is refused once skipped).
- (draft, engine-2026-11-14b) Content lines for the UI: `guide.rescueLeftLine` with a rescue that leaves the guide on,
  `{rescuesLeft}` = `tutorialView` `rescueMax` - `rescues` after it (the ONB_RESCUE_MAX-th rescue shows `guide.rescueCapLine`
  instead); `guide.skipLine` on `guideSkipped` without `why` (SKIP_GUIDE). (draft, engine-2026-11-14c) `guide.roadsOpenLine`
  when the guided zone's Roads open: `tutorialView.roads.closed` true, then false in the same zone (after Gorrak's fight,
  SKIP_GUIDE, the ONB_RESCUE_MAX-th rescue or the fallback of spec 2.3); (D150, draft) the fact only, "The Roads are open.":
  G12's line `G12.road` ("Take a Road to leave.") gives the instruction at that moment.
- `SKIP_GUIDE`: `tutorial.skipped`; open beats close as missed; event `guideSkipped`; no rescue from then on; Gorrak's node
  and (D142) the Roads open; the zone, its streams and its overlay stay. Refused after the guide has ended (an engine choice;
  spec E4 says "while not skipped").
- Leaving zone 1 (a Road or the Bell; after a dev jump, at the next action) ends the guide: `tutorial.ended`, event `guideEnd`.

### 14.3 `tutorialView(state)` (E5)
```
{ on, skipped, ended, guidedZone, script, scripts (ONB_SCRIPTED_FIGHTS), next (the next script id or null), sites,
  eliteNodeId, elite: { node, enemy, level, barred, fights ((M3 v2, D152) state.tutorial.fights; 0 with
    C.GATES.guidedHold off), left (fights until the node opens: max(0, ONB_ELITE_FIGHTS - fights), the barred line's {n};
    switch off: scripted fights until it opens), outcome ((D142) how his fight in the guided zone ended: null, 'victory',
    'fled' or 'rescue') } (null outside zone 1; (M3 v2) `afterScript` removed),
  hold: ((M3 v2, D152) the corridor, 14.1) { ids, released (false while held), release (the zone toll of the release, else
    null) } or null,
  roads: (D142) { closed (TAKE_ROAD refused on every Road of zone 1 now, as mapView's `closed`), why ('elite' while closed,
    else null), node (the node whose fight opens them: Gorrak's, else null), line ('G13.closed', the content line that
    says so, else null) },
  rescues, rescueTolls (ONB_RESCUE_TOLLS), rescueMax ((D147) ONB_RESCUE_MAX: the rescue that ends the guide),
  beat, line (the open beat with a line that is not resting, by C.ONB_BEAT_PRIORITY; null when none or the guide is off),
  open: [{ id, line, rest }] (by priority; rest: the beat has yielded its line, 14.4), done: [ids closed], learned: [ids learned], skippedBeats: [ids] }
```

### 14.4 Beats (spec 2.4; content `beats`)
The engine opens and closes G1-G17 from the action, its events and the state, while the guide runs; the UI shows `line`
(content: `<id>` = the beat's `line`, `<id>.<key>` = `alt[key]`; D150: `byClass` went with G9's class lines) and adds its own
queue, pace and "Got it". D150 (owner text pass; the moments are draft engine choices): the rows marked (D150).
| Beat | Opens (line) | Closes |
|---|---|---|
| G1 | START_RUN (`G1`); (D150) after each PREP step its line is null while a contract is held, `G1` while none is | SET_OUT: learned with a contract held; else missed and G10 `skip` (the "press again" line `G1.noContract` is the UI's). (M3 v2, D152) On a lean first run (no board) G1 and G10 are closed `skip` at START_RUN (`beat` what `skip`; no line) |
| G2 | first MAP at zone 1's hub | learned on MOVE or PASS_THROUGH |
| G3 | the first fight's round 1; (D150) line null always (fight 1 shows G7's line) | learned on a won fight; a rescue or flight leaves it open |
| G4 | (D150) the first `loot` of a gear upgrade (`itemScore` above the equipped item's in its slot: the UI's green arrow) in a step that is not CHOOSE_REWARD, LOOT_TAKE, LOOT_TAKE_ALL, LOOT_EQUIP, BUY or SET_OUT (a fight's or a chest's spoils, never a reward screen) | learned on EQUIP; missed when the next fight ends |
| G5 | (D150) the first hub screen of zone 1 (phase ZONE_HUB after SET_OUT) | learned on the next map action (MOVE, PASS_THROUGH, TAKE_ROAD, RING_BELL, USE_SPYGLASS) |
| G6 | the first fight with a heavy or cast entry on a track | at its end: learned if a heavy cost 0 HP (`offBalance` `avoided`), else missed (hovering is the UI's) |
| G7 | (D150) the first fight with an engage round (fight 1; was the first with 2 or more enemies); (D147) opening in the same engage round as G8: line null, G8 carries the joint line (not on the guided route since D150) | learned on ENGAGE; shown again at the next engage fight (ONB_ENGAGE_SHOWS), then missed |
| G8 | the first fight with a non-Deathblow wind-up; (D147) `G8.withEngage` when G7 opens in the same engage round (content `alt.withEngage`, spec 2.8); (draft, ui-2026-11-14 finding 1) from round 2 of the fight, `G8.withEngage` and `G8` become `G8` while a non-Deathblow wind-up can still come (on a living enemy's track after its current turn, or its intent this turn), else null (the winding-up enemy dead, or its wind-up's turn played); (draft, engine-2026-11-14c, spec 2.8 item 8) and only while `windupView` lists at least one answer to that wind-up (its `answers`: bar answers off cooldown by its round, or the PASS answer), else null; a null line becomes `G8` again in a later step when an answer does; `G8.landed` stays until the fight ends | learned on its `stagger` ((D149) S3's: in the step of an engage-round control on the Hexer); landed: `G8.landed`, open for ONB_BEAT_RETRIES more, then missed; the enemy dead before its wind-up: open (line null), missed at the guide's end |
| G9 | the first fight with a Deathblow; (D150) line null (the UI's prompt bar gives the answer) | learned on a Deathblow's `stagger`; landed: `G9.landed` until the fight ends |
| G10 | (D150, draft) the first fight on a held contract's site (`fight.tut.kind` 'site'), line null; from round 2 of a site fight to its end `G10`, once: a site fight in which it was the top line ends it (null for good; one it never topped leaves the next site fight its turn) | the contract complete (`contract` what 'complete', zone 1) and its reward set the current one (`node.rewards[0].contract`): `G10.done`; learned at the CHOOSE_REWARD that takes its reward |
| G11 | in a fight, HP < ONB_POTION_HP of max with a healing potion on the item bar | learned on USE_ITEM of it; missed when the fight ends |
| G12 | the first node dims, or the front within ONB_DIM_NEAR_HOPS of the player (`G12`); (D150, draft) once that line rests and the zone's Roads are open (`roadsShut` false): `G12.road` | (D150) no line at a Dimmed encounter (`G12.caught` went); at the guide's end learned if zone 1 had none |
| G13 | on the map: on a Road (`G13.onRoad`), or ONB_BELL_HOPS+ hops from every Road with the node dimming within ONB_BELL_DIM tolls (`G13`); (D142) while the Roads are closed: at either moment or once Gorrak's node is open, `G13.closed` | learned on TAKE_ROAD or RING_BELL; (D142) when the Roads open (any phase: the fight that opens them ends in a node) `G13.closed` becomes null, then the moments above set their line (the far line only while the line is null). (M3 v2, D152) While the Bell is not in hand (`expedition.js bellHidden`: zone 1 of a lean first run) the far moment does not open it, and on a Road the line is `G13.onRoadFirst` (content `alt.onRoadFirst`, draft) |
| G14 | (D150 follow-up, draft) from round 2 of a fight (not over), the first step a bar finisher can be cast on a living enemy (`castError` null; combo points held) (`G14`) | learned on a CAST of a finisher; else, as G15-G17, closed learned once it has been the top line and its moment is over or it has rested (`moment`) |
| G15 | (draft) from round 2 of a fight, the first step a bar spell is refused only for lack of resource (`castError` 'not enough resource for <id>', and none with `{ free: true }`) (`G15.<class>`, content `byClass`) | as G14's second rule |
| G16 | (draft) from round 2 of a fight, the first step a living, visible beast has acted (`acted` > 0: its Bloodlust shows) (`G16`) | as G14's second rule |
| G17 | (draft) from round 2 of a fight, the first step two or more living, visible enemies stand (`G17`) | learned on a CAST or ATTACK on another living enemy than the last one acted on since it opened; else as G14's second rule |
Beats still open when the guide ends close (G12, G13 as above; the rest missed); SKIP_GUIDE closes them as missed.

Coach lines yield (spec 2.5, D141). A step is one action of the guided run while the guide runs. After each step the top
line (the open beat with a line, not resting, by C.ONB_BEAT_PRIORITY) counts one step shown; a top line that has already
been shown C.ONB_LINE_STEPS (2) steps, unlearned, rests when another open beat has a line, and the next one is `line`
(so G13 becomes the line after G12 has shown for 2 steps; seed 8736, qa/engine/s18). With no other open beat line it stays.
A resting beat stays open and can still be learned or closed; its line comes back (count from 0) when the beat's line
changes (`beat` what `line`), or when its trigger fires again: G12 when the front comes within ONB_DIM_NEAR_HOPS of the
player after a step on which it was not (`beat` what `line` with the same line). (D142) A trigger brings a resting line
back at most C.ONB_LINE_RETURNS times per zone (D150: 0, was 1); after that it does nothing (no event, the count is not
reset). (D150, draft, the Dimming line once) G12's steps as the top line count only on a map step (phase MAP, no node,
fight or loot window), and after C.ONB_LINE_STEPS of them it rests also when no other open beat has a line; `G12.road`
brings it back once, by the same rule. (D150 follow-up, draft) G14-G17 rest by the same rule (any step, not only map
steps); each has its line only while its moment lasts (null between moments). (Lead 2026-11-14, draft) In a fight at
most C.ONB_LINES_PER_FIGHT (2) beats' lines become the top line (`state.tutorial.fl`, reset at each `fight` event; G7, G9
and the map lines G2, G12, G13 neither count nor wait): a further beat is held, no candidate for the top line, shown in
`tutorialView.open` as `{ id, line: null, rest, held: true }`, still open, and its line comes at its moment in a later
fight; and a fight's top line that a higher one displaces after showing rests (`state.tutorial.top`), so no line comes
back within a fight. The UI shows `line` and needs no step rule of its own. G13 is last by priority,
so it never rests: `G13.closed` is the line whenever no other open beat has a line that is not resting.

### 14.5 Profile, welcome and summary (E6, E7)
- `profile.guide`: `'todo'` (new profiles), `'done'` or `'skipped'`: END_RUN of a guided run sets `'done'`, or `'skipped'`
  after SKIP_GUIDE (and (D147) after ONB_RESCUE_MAX rescues ended the guide). `profile.welcome`: false in `newProfile()`;
  END_RUN of every non-dev run sets it.
- The Bellwrights' welcome: while the profile's welcome is due, the summary has the Echo line `welcome` (count 1, each
  ONB_WELCOME_ECHOES = Packed Satchel's price, so the Satchel is affordable after the first run). A dev run pays nothing and
  leaves the profile as it was. A profile saved before M3 with `runs > 0` loads with the welcome had (`migrateProfile`).
- The summary of a guided run has `tutorial: { rescues, skipped, learned }`.
- Not in the engine (spec 3.1, U2): the first-time hints' seen ids and Hints On / Off (`tbwcr.hints.v2`, the UI's).

## 15. Legacy, phase 1 (Legacy; docs/specs/legacy.md 1, 2, 4.1, 4.6, 5.1; D154-D155, draft)

Behind the switch `C.GATES.legacy`, **off** until the phase 1 measures pass (legacy.md 7.1). Off, nothing of this section
exists: profiles stay version 1, runs and views are as before (qa/engine/s23 golden check). On, `newRun` makes a Legacy run:
`state.legacy` is true and every rule below reads it (not the switch), so a run keeps its rules to its end. Not built yet
(later phases): the Legacy hall (the 13 entries; the old catalogue still sells, for Legacy points), the first-point tree and
the camp respec, trees from level 20, the Armoury, the Camp waves' cap and double XP (CAMP_WAVE_MAX, CAMP_WAVE_XP_MULT),
Retire hero. The Legacy rules act on the expedition map (the game's); a rows run under the switch plays the hero on the
rows map's bands (simulator and Dev menu only).

### 15.1 Profile version 3 (legacy.md 1.1, 4.6)
- `newProfile()` under the switch: `{ v: 3, legacy: 0, earned, spent, unlocks, reachedBoss, bossKills, firstKill, runs, guide,
  welcome, deathblowMet, heroes: {} }`: `legacy` (Legacy points) replaces `echoes`; `heroes[classId]` holds the class's hero
  (one per class, `C.HEROES_PER_CLASS`).
- `migrateProfile(profile)` under the switch turns a version 1 profile into version 3: `legacy = echoes + spent` (every Echo
  spent comes back), the catalogue's ranks cleared except Packed Satchel (kept: the first-run nudge does not repeat; its price
  stays spent, `spent` = 60), `earned`, the boss flags, `runs`, `guide`, `welcome`, `deathblowMet` kept, no hero. A version 3
  profile is kept as it is, switch on or off (no downgrade). Call it when the profile is loaded, as today.
- `metaOffers`, `buyMeta`, `applyRunToProfile`, `debug.grantEchoes` use `legacy` on a version 3 profile.
- A hero: `{ classId, name, level (1-25), xp (hero XP into the level; at 25 toward the next Legacy level line), talents,
  spells, spellOrder, bar (null until a run has set them), runs, wins }`.
- Profile flags besides the table above: `hallV2` (engine, 15.5: the D160 refund has been paid, once) and `secondCampSeen`
  (UI, set by the bridge, not the engine; qa-2026-11-19b). `secondCampSeen: true` is written by START_RUN in the bridge
  (`src/ui/engine-bridge.js`, `local.secondCamp`) the first time a profile with `runs` 1 meets the second camp's explaining
  line (Economy v2, legacy.md 4.7 E6.2), so a reload in that camp or a later run does not show it again. It is stored at once
  and in the run's copy of the profile (zone checkpoints and END_RUN keep it); the engine never reads it, and
  `migrateProfile` keeps it as it keeps any key. Absent means false.

### 15.2 The run (legacy.md 1.2-1.7, 2.1-2.4)
- **Levels.** `state.player.heroLevel` (1-25) is the hero's level; `state.player.level` is the power level
  `C.POWER_OF_LEVEL[heroLevel - 1]` (1-60), the engine's level for every formula; `state.player.xp` is hero XP into the
  hero level. A level costs `C.HERO_XP[H - 1]`; a level-up raises the power level by 2 or 3 at once (`levelUp` with
  `heroLevel`, `talentPoints`). At 25 XP keeps counting: every `C.HERO_XP_AT_MAX` is a `heroMax` event and one more line of
  `C.LEGACY_PER_LEVEL` at the run's end.
- **XP.** Every award in hero XP: `round(C.HERO_XP_UNIT × frac × xpCurve(CL) / xpCurve(L) × diffMod(CL - L) × (1 + xpPct))`
  (contracts and Gorrak's bounty without `diffMod`); the rested pool in hero XP (a rest adds REST_RESTED_FRAC × HERO_XP_UNIT,
  capped at RESTED_CAP_FRAC × HERO_XP_UNIT). `xpToNext(L)` is not the hero's: use `heroView`.
- **Start** (START_RUN): the class's hero from the profile (a new one at level 1 when none; its name is the run's), its level,
  XP and talents; its known spells (class spells, talent spells of its talents, meta spells the profile owns) and every spell
  the trainer teaches up to the power level, learned and trained to it free (rank = the hero level; `trainerView(state).useful`
  is false at the start); its bar (a hero without one: the class's start bar, new spells placed while a slot is free); the
  Wayfarer's kit, a `C.KIT_RARITY` item of the power level in each of the ten slots (weapon and chest keep the class's start
  names; Heirloom Blade makes the weapon uncommon; R4-3, draft: `C.KIT_MAIN_SHARE` of a kit item's stat points in the main
  stat, the rest Stamina); gold `C.START_GOLD_V × V(power level)`. `state.hero` is the run's record:
  `{ start: { level, xp }, bands: { z: band }, camp, gained, over }`.
- **Zones.** Each zone's band is fixed when it is generated (the hero's arrival): `clamp(P + C.ZONE_TIER[z - 1], 1, C.CL_MAX)`;
  rings `C.RING_CL_BASE_HERO` with spread `C.RING_CL_SPREAD_HERO`, quests ±1, elites +1, dungeon trash at the band +
  `C.DUNGEON_LEVEL_OFFSET_HERO` and its boss DUNGEON_BOSS_LEVEL_OFFSET more, the hub's vendor at the band, contracts at the
  band + `C.CONTRACT_CL_OFFSET_HERO` (before the zone is reached, the board shows the estimate at the hero's level now:
  `prepView` offers' `band` and `reward.cl` / `reward.xp`); content up to `C.CL_MAX` (66), items up to `C.ILVL_MAX_HERO`
  (69). Every template enemy deals × `C.ZONE_TIER_DMG[z - 1]` (the Camp: zone 6's). `mapView.bands` follow the band.
  Generated item names take their zone band words from the zone they drop in (the Camp: zone 6).
- **The Camp** at `P + C.CAMP_TIER` (its vendor and waves; `camp` event `level`). The waves' cap and XP are a later phase.
  Autoplay goes on to Oruvath without the grind to 60.
- **Oruvath** (legacy.js `oruvathScale`, one function over one constants block: the Designer's rework replaces it): his level
  `LB = P + C.BOSS_TIER` (at most CL_MAX); his and the Shards' HP × hpScale(LB) × min(1, `C.BOSS_HP_LEVEL_BASE` +
  `C.BOSS_HP_LEVEL_STEP` × H); every damage of the fight × dmgScale(LB) (bossDmgFactor); armour × LB / `C.BOSS_REF_LEVEL`;
  Shards at LB - 2. `state.fight.boss.scale` holds `{ level, hp, dmg, armor, shardLevel }`.
- **Oruvath on the 1-25 scale** (D156, legacy.md 2.4.1, draft; `C.GATES.oruvathLegacy`, off by default; with GATES.legacy):
  in a Legacy run oruvathScale returns the 2.4.1 numbers: HP × hpScale(LB) × `C.BOSS_HP_LEVEL[H - 1]`; damage ×
  dmgScale0(LB) (no early factors) × bossDmgLevel(H) (`C.BOSS_DMG_LEVEL_*`); and two more fields, `shardHp` (× the
  Shards' HP, legacy.js `shardHpLevel`) and `finalDark` (Final Dark's round, legacy.js `finalDarkRound`: 76 up to H11, 57
  at H25). boss.js reads Final Dark's round from the fight (`enrageRound(fight)`), so the intent's `final_dark` action and
  `telegraph.enrageInRounds` show it; the UI needs nothing new. In every run under the switch: autoplay casts Living Flame
  and Barbed Arrow on a boss (`kind` 'boss' or 'dboss') at any HP and never on a Dimming Shard, and the SPELL fields of
  `C.ORUVATH_SPELL` (Frost Lance l/p, Pyre Comet lvl 21, Barbed Arrow dot l/p, Field Dressing healPct) read the switch at
  each use (getters; off: rules.md's values). H is the hero's level at FIGHT_BOSS.
- **Class numbers on the 1-25 scale** (D157, legacy.md 2.4.2, draft; same switch): `C.ORUVATH_SPELL` also holds Cinder
  Storm lvl 21, Glacial Tomb lvl 43, Feign Stillness lvl 23, Heartseeker Shot lvl 43 and b / l / p / w -5 %, Barbed Arrow
  dot l 0.52 / p 0.21 (2.4.1's 0.495 / 0.20 replaced) and Open Vein dot l 0.52 / p 0.115; `C.ORUVATH_TALENT` makes
  `TALENT.h_a2.petDmgPct` (Ferocity) 0.10 a rank under the switch, the same getters. `C.BOSS_HP_LEVEL` reads 1.08 at H9 and
  0.93 / 0.92 / 0.92 at H23-25 (read only under the switch). Learn levels reach the trainer, `spellInfo` and the free
  training of a Legacy hero through `SPELL[id].lvl`, so the UI needs nothing new (shown as hero 9, 18, 10, 18).
- **Legacy runs only** (D158): everything of the two items above applies only while `C.GATES.legacy` and
  `C.GATES.oruvathLegacy` are both on; a level-60 run never sees it. The `ORUVATH_SPELL` / `ORUVATH_TALENT` getters read
  both switches (with `GATES.legacy` on every new run is a Legacy run); the boss rules (oruvathScale's 2.4.1 numbers,
  autoplay's boss DoT rule) read the run's mark as well (legacy.js `oruvathRules(state)`: `state.legacy` and both
  switches). With `GATES.legacy` off, `oruvathLegacy` changes nothing (level-60 cells: on equals off run for run). The
  simulator's Hunter Camp pet step and its Camp bar valuation follow the same rule (sim/lib/policy.mjs `legacyRules`).
- **Guided first run** (legacy.md 5.1): zone 1 at band 1 (power levels 1-4), Gorrak at clamp(P + 1,
  `C.ONB_ELITE_LEVEL_MIN_HERO` 2, ONB_ELITE_LEVEL_MAX 8), the bounty's road XP is hero XP at zone 1's contract level.
- **Checkpoint.** At every zone arrival and at the Camp the hero (level, XP, talents, spells, bar) is written into
  `state.profile.heroes[classId]` (not in a dev run): store `state.profile` then, so a closed browser loses at most the
  zone in progress (legacy.md 1.5).

### 15.3 The run's end (legacy.md 1.5, 4.1)
- Every ending keeps the hero: END_RUN's `result.profile.heroes[classId]` is the hero as the run ended (`summary.hero.record`),
  with `runs` + 1 and `wins` + 1 on a victory, whatever the outcome; the Legacy points go to `legacy` (`result.legacy`, the
  `echoes` event with `legacy: true`).
- The lines are the Echo lines (constants `LEGACY_*`, the `ECHO_*` names aliases) but `levels`: `C.LEGACY_PER_LEVEL` (20) a
  hero level gained in the run, each `heroMax` one more. The summary has `legacy` (the same object as `echoes`) and `hero`
  (`heroView` with `record`).
- `ABANDON_RUN`: the run ends as a death where the hero stands (`state.death.killer.name` 'abandon', event `abandon`, then
  `runEnd`); it pays its lines and keeps the hero. A dev run leaves the profile as it was.

### 15.4 Views
- `heroView(state)`: `{ classId, level, xp, xpToNext, atMax, power, start: { level, xp }, gained }` (null outside a Legacy run):
  the HUD's level and XP bar.
- `heroesView(profile)`: hero select, `[rogue, mage, hunter]`, each null (no hero: "New hero") or `{ classId, className, name,
  level, xp, xpToNext, power, runs, wins, talents (points per tree), tree (the tree with the most points, null without) }`.
- `shownLevel(state, level)`: every level on screen (enemies, nodes, `mapView.bands`, items, spells' `lvl` and trainer
  levels, Oruvath, Gorrak) on the hero scale: 1 + round((level - 1) × 24 / 59); content shows 1-27, items up to 29 (item level
  69). A level's colour stays computed on the engine's levels. Outside a Legacy run it returns `level`.
- `learnLevel(state, spell)`: a spell's learn level on screen (the trainer, spell tooltips): in a Legacy run the first hero
  level whose power level is at least the spell's `lvl` (legacy.md 1.7), which is never below the level that trains it
  (`shownLevel` rounds to the nearest hero level and shows 14 spells one too low); outside one `lvl` itself.
- `mapView(state).tierDmg` (Legacy run only; absent outside one): the zone's `C.ZONE_TIER_DMG` factor; an enemy of the zone
  deals × `zoneDanger(level, variant)` × `tierDmg`, so the zone danger line's extra damage is `zoneDanger × tierDmg - 1`.
  `zoneTierDmg(state, z)` gives the same for any zone and for the Camp (where `mapView` is null). Oruvath and his Shards do
  not take it (their numbers are oruvathScale's).
- `debug.setHero(profile, classId, { level, xp })` (dev): the profile (version 3) with that class's hero at a level (talents,
  spells and bar as a new hero's); the simulator's hero cells and the Dev menu. `debug.build` in a Legacy run snaps its level
  to the hero scale.

### 15.5 Economy v2 (legacy.md 4.7, D159, draft; `C.GATES.economyV2`, off; Legacy runs only)
Read at each use, as `oruvathLegacy` (legacy.js `econV2(state)`: `state.legacy` and the switch). A level-60 run never reads it
(D158). The UI turns it on with `legacy` and `oruvathLegacy` (the `?legacy=1` set); the engine's default stays off.
- Legacy lines (E1): no line `reserve` (camp points kept pay nothing, a lean first run's included); `zones` pays
  `C.LEGACY_PER_ZONE_HERO` (10). `prepView(state)`'s `reserve.echoes` / `unspent.echoes` is 0. Abandoning at once pays 0 (the
  welcome excepted, once per profile).
- XP (E2): every award `round(HERO_XP_UNIT × frac × (1 + XP_ZONE_STEP × max(0, CL - Z)) × (1 + xpPctMods))`, Z = `xpRef(state)`
  (legacy.js): the Camp's level at the Camp and in Oruvath's fight, zone z's band (fixed at arrival) in zone z, else the power
  level. Contracts and Gorrak's bounty: CL - Z = `CONTRACT_CL_OFFSET_HERO`, so the board's `reward.xp` is exact. Rested, heat
  and the % mods as before; the `xp` event is unchanged.
- Camp waves (E7, D161): a Camp wave's awards (its kills and its wave bonus; at the Camp outside Oruvath's fight) are the E2
  award × `min(1, R.diffMod(Z - L))`, Z the Camp's level (`state.hero.camp`), L `player.level` when paid: in full up to the
  Camp's level, then the rules 4.4 falloff to 0.10 from 6 power levels past it. No field or event changes; the `xp` event's
  `amount` is what is paid.
- Zones (E3): `bandNow` subtracts `round(ZONE_LAG[z - 1] × (P - 1))` (zones 1-2: 0.48 and 0.33 since D180, draft; was zone 1 only); `mapView.bands` and the board's estimate
  follow.
- Hero XP (E4): `heroXpToNext(H)` reads `C.HERO_XP_ECON2` while the switch is on (1800 / 1850 / 1900 for levels 1-3); `heroView`,
  `heroesView` follow.
- The hall (E5): `metaOffers(profile)` on a version 3 profile lists exactly `C.META_HERO` (the 13 entries of 4.2, the
  techniques per class as six ids: 18 offers) at the E5 prices, with the effects of 4.2 (Quick Study +5 % a rank, two ranks);
  hall v3d (D167, draft): Vigor `hpPct` and Edge `powerPct` are lists, the value of each rank (`C.HALL_VIGOR_PCT` [0.03, 0.01],
  `C.HALL_EDGE_PCT` [0.02, 0.01]; `metaFromProfile` sums the ranks owned, so `state.meta.hpPct` stays a number), Deeper Pockets
  one rank of `C.HALL_POCKETS_SLOTS` (8) for 50, Stormhawk 90; `buyMeta` sells only those. A META field is still a number
  per rank. A profile that bought under the v2 prices keeps its ranks; no refund (legacy.md 4.7 E5 refund rule). A Legacy run reads its effects from `META_HERO`; a
  rank the profile holds of a retired entry (Keen Lineage, ...) has no effect, and a rank above META_HERO's counts as its top
  rank. The level-20 wing (`C.TREE_OPEN_COST` 250 / 300, `C.ARMOURY_COST` 150, from `C.TREE_OPEN_LEVEL`) is not
  sold until phases 4-5 build what it opens. A UI card's text reads `C.META_HERO[id]` (ranks, costs, hpPct, ...) for a
  version 3 profile (a list field: ui-text.js `metaEffect` writes each rank's value). `R.bagCapacity` in CREATE reads the same
  hall as the run will (META_HERO under the switch in a Legacy run).
- The refund (D160): the first time `migrateProfile` (or `newRun`, `newProfile`, which read it) sees a version 3 profile with
  the switch on, every Legacy point it spent under the old catalogue comes back (`legacy` += `spent`, `spent` 0) and its
  purchases are cleared (`unlocks` {}, Packed Satchel included); the profile gets `hallV2: true`, so it happens once. A profile
  made, or migrated from version 1 (4.6), with the switch on is marked at once (every Echo spent back, nothing kept). With the
  switch off no profile changes. The UI shows what came back once (the class select's refund note).
- Clarity (E6): content `texts.economy` (ids `C.ECONOMY_TEXT_IDS`, placeholders `C.ECONOMY_TEXT_NEEDS`, SCHEMA.md 2.10) and,
  under the switch, `tutorial.prep.unspentFirst` reads "Camp points you do not spend are lost." The `levelUp` event already
  carries `heroLevel`, `talentPoints`, `maxHp`, `hpGain`, `maxMana`, `manaGain` for the banner.

## 16. The demo (docs/specs/demo.md 1-4, 10; D170-D171, draft; `C.GATES.demo`, off)
`C.GATES.demo` is off in the full game; nothing below is read then. The demo build turns it on with the Legacy set.
- `R.applyDemo({ lock = false })`: `C.GATES` becomes exactly `C.DEMO_GATES` (every switch at its main default plus `legacy`,
  `oruvathLegacy`, `economyV2`, `demo`; the D169 Hunter package reads `legacy` and `oruvathLegacy`). `lock: true` freezes
  `C.GATES` (the demo page). `R.setGates(values)` sets the switches to exactly `values` (tests and the sim restore with it).
- A run made while the switch is on is a demo run: `state.demo` true (with `state.legacy`), kept to its end.
- The cut (demo.md 1.2): in a demo run, leaving zone `C.DEMO_LAST_ZONE` (2) by a Road, the Bell (or `TRAVEL_ON` on a rows
  map) plays as before up to its `travel` event (zone 2's held contracts expire, `stats.zonesLeft` + 1), then event `demoEnd`
  { zone: 2, by: 'road' | 'bell' | 'travel' }, `runEnd` { outcome: 'demo' } and phase SUMMARY. Zone 3 is never made. A Bell
  rung on a Dimmed node plays its fight first; a death there is outcome `death`.
- Outcome `demo` is an ending like any other (15.3): END_RUN pays the lines, writes the hero (`runs` + 1, `wins` unchanged),
  `profile.runs` + 1, the welcome and the guide as before. `summary(state)` carries `demoRun: true` in every demo run and
  `demo: { lastZone: 2 }` when the outcome is `demo`.
- The demo end's gate (demo.md 1.2a, R2-1, draft): a fight won in zone `C.DEMO_LAST_ZONE` of a demo run adds 1 to
  `state.demoWins` (made at the first such win; every fight kind but the boss, the Camp and a dev tool's fight). Leaving the
  zone with `demoWins` >= `C.DEMO_END_WINS` (3) is the demo's end as above (`demoEnd` adds `wins`, `need`; summary `demo`
  { lastZone, wins }). With fewer it ends early: `demoEnd` { zone, by, wins, need, early: true }, `runEnd` { outcome:
  'left' }, zone 2 not counted in `stats.zonesLeft` (no zone line for it), the welcome line not paid and END_RUN leaving
  `profile.welcome` false; summary `demoLeft` { zone, wins, need, welcome (the welcome waits), finale? { boss, opensAt } (R5-2c, draft: with GATES.finaleDemo on) }. `R.demoExit(state)` and the
  map view's `demoExit` in the demo's last zone: { wins (at most need), need, done }; null / absent elsewhere and in the
  full game.
- The cap (demo.md 3.1): in a demo run the hero stops at `C.HERO_MAX_DEMO` (7). The `levelUp` event to it carries
  `cap: 'demo'`; then the hero XP is 0 and stays 0: every later award is an `xp` event `{ amount: 0, rested: 0, why,
  capped: true }` (no rested XP spent, `stats.xpGained` unchanged); no `heroMax` and no level line past 7. `heroView` gives
  `atMax: true, cap: 'demo'`; `heroesView(profile)` under the switch adds `atMax` (and `cap: 'demo'` at 7 or above).
- The hall (demo.md 3.2): under the switch `metaOffers(profile)` lists exactly `C.DEMO_HALL` in its order, each with
  `ranks` `C.DEMO_HALL_MAX_RANK` (1) at the v3d price; `buyMeta` refuses any other entry ("not in the demo") and a second
  rank (not available).
- The board (demo.md 4.3): from the third run a demo run's board draws slot i from `C.CONTRACT_BOARD_BANDS_DEMO[i]`
  ([1, 1], [1, 2], [2, 2]); the first run's none and the second run's one zone 1 offer as before.
- Quests (demo.md 4.4, draft; blind demo round 1 A): in a demo run a zone's Quest nodes are set up with distinct quests
  (each Quest node draws from the zone's quests not yet set up, one draw as before; once every quest is out, a Quest node
  is set up as a Grind node), and a quest's level is at most the zone's band top (the outer ring's highest level, the
  view's `bands`). Zone 1 of a guided run keeps its draws (its scripted roles, 14.1). expedition.js `demoQuests`, `zoneTop`.
- The welcome in parts (demo.md 1.2b, R3-1, draft): in a demo run the welcome line pays `C.DEMO_WELCOME_PARTS[k]` (30, 20,
  10), k = the profile's `welcomeParts` (parts paid; missing = 0), and the summary carries `welcomePart` { part (k + 1), of
  (3), amount }; END_RUN sets `profile.welcomeParts` = part and `profile.welcome` true only with the last part. A run left
  early pays no part (it waits, as 1.2a). `R.welcomePartOf(profile)` is not exported; meta.js `welcomePartOf`. The full game
  pays `C.LEGACY_WELCOME` once and never writes `welcomeParts`. `debug.resetOnboarding` deletes `welcomeParts`.
- Since last run (demo.md 3.3, R3-2, draft): at START_RUN a demo run keeps `state.hero.snap` { level, maxHp, spells (ids in
  spellbook order) } (after the hall's effects, before the camp); the hero record (zone checkpoints and the run's end) gains
  `last` = that snap. When the profile's hero has a `last`, `state.hero.since` = { levels, maxHp (this start minus the last),
  spells (ids known now, not then) } and `heroView(state)` adds `since`. The full game writes neither.
- Quests of the last run (demo.md 4.4, R4-3, draft): a demo run keeps `state.hero.lastQuests` (the profile hero's `quests`, read
  at START_RUN) and `state.hero.quests` (quest ids completed this run, in order); the hero record gains `quests`. A demo zone's
  Quest node draws from its open quests that are not in `lastQuests`, and from the other open ones only when none is left
  (the same one draw). The full game writes neither.
- Arcane Ward (demo.md 3.4, R3-3, draft): under `C.GATES.demo`, `C.SPELL.arcane_ward.lvl` reads `C.DEMO_SPELL.arcane_ward.lvl`
  (1; a getter, as `ORUVATH_SPELL`), so a demo Mage learns it at the start camp from hero 1 and `learnLevel(state,
  'arcane_ward')` is 1; off, 4 (hero 3).
- The early game (demo.md 3.5, R4-2 item 4, draft): under `C.GATES.demo` (with `economyV2`) the hero XP table is
  `C.HERO_XP_DEMO` (level 2 at `C.DEMO_HERO_XP_FIRST` 900; the 900 spread over levels 2-6, so level 7 is at 12 050 as
  before; legacy.js `heroXpTable`, `heroXpToNext`); `C.SPELL.rime_burst.lvl` reads `C.DEMO_SPELL.rime_burst.lvl` (6: hero 3).
  A hero level-up in a demo run teaches every class spell its new power level allows and the hero does not know, free, at
  rank = the hero level, on the first free bar slot: event `learn` { spell, tl, free: true, by: 'level' } after the
  `levelUp` event (progress.js `levelLearns`; no gold, `stats.trainerTx` unchanged). The full game sends the hero to a trainer.
  R7-4a (design-2026-12-12-r7.md 2.1, D209, draft; `C.GATES.fightsDemo`, in `C.DEMO_GATES`): Shadowstep Strike, Throat Jab,
  Rime Burst, Mark Prey and Muzzle Shot read `C.DEMO_SPELL_FIGHTS` (lvl 3: hero 2) over `C.DEMO_SPELL`; Mend Companion stays at 6.
- No heat layer (D186, demo.md 4.1a, R5-1 item 1, draft; `legacy.js heatLayer`): a demo run enters every place Clear (no `HEAT_GAIN`, no `HEAT_RARITY_UP` step, no `heat` Legacy line, no Ascendancy) and has no Dimmed encounters: the settle step starts none, so a Bell rung on a Dimmed node completes at once and a walk onto a Dimmed node costs only its toll. `heatView.off`, `summary.heat.off`, `mapView.dim.fights` false. The engine's autoplay escape route charges no Dimmed step.
- Class gear (demo.md 4.3, R5-1 item 4, draft): every gear piece a demo run generates (drops, chests, rewards, vendor stock) carries the class's main stat (`C.DEMO_CLASS_BIAS` 1; the primary draw is still made), and a piece with no main stat takes its name from the class's list.
- Danger and Deathblow naming (R5-2 A1-A4 and D1, docs/handoffs/design-2026-12-02-r5.md 2 and 5, D188, draft; `C.GATES.dangerDemo`,
  in `C.DEMO_GATES`; `R.dangerDemo(state)`: a demo run with the switch on). A fight of such a run carries `fight.danger` {
  hp, petHp (maximum health at its start), repeat (hero at `C.DEATHBLOW_REPEAT_HERO` or above) }. A Deathblow is only a
  damaging signature (D1: a curse, heal or shield signature stays a wind-up, `deathblowOf` / `deathblowType` with `danger`
  return null for it); a damaging Deathblow's track entry is scaled when it enters the track (`dbScale`, A1: its plain
  estimate, before the enemy's own damage modifiers, is at least `C.DEATHBLOW_FLOOR` of its target's maximum health at the
  fight's start); with `repeat` the signature comes back as a Deathblow every `C.DEATHBLOW_REPEAT_TURNS` turns after
  `C.SIGNATURE_TURN` (entries and intents with `repeat`; the ability's cooldown does not replace it) (A2); Muzzle Shot is
  learned at power level 6 (`C.DEMO_SPELL.muzzle_shot`, with `C.DEMO_SPELL_GATE`; hero 3) (A3); in a run whose hero
  started at level `C.DEMO_RARE_HERO_MAX` (2) or below, an Elite node of zone 1 fewer than `C.DEMO_RARE_MIN_STEPS` steps
  from the hub is never a rare (its rare draw is made, then the elite pool's pick) (A4); a template's `demoAbilities` join
  its abilities (Old Marrow's Lament of Straw). `windupView` items add `word`, and on a Deathblow `firstEver` and `repeat`
  (6.2); `R.windupWord` names a wind-up. R5-2b item 0 (D193, draft): a STAGGERED status's `value` is at most
  `C.STAGGER_CAP` (0.60); once a stop would take it past, the status (and the bridge's view of it) carries `cap` and the
  `stagger` event's `value` is the capped one. The full game is unchanged (`sim/blindahash.mjs`).
- The zone 2 finale (demo.md 1.2c, R5-2b C, D188, draft; `C.GATES.finaleDemo`, in `C.DEMO_GATES`; legacy.js `finaleDemo`): a
  finale demo run keeps `state.finale` { won, tries, weir } (made at START_RUN). Once `state.demoWins` >= `C.DEMO_FINALE_OPEN_WINS`
  in the demo's last zone (whose content names a `finale`), TAKE_ROAD and RING_BELL (legal as before) start the finale
  (nodes.js `finaleDue`, `startFinale`): event `finale` { by: 'road' | 'bell', node, tries, weir? }, no toll and no Bell charge,
  phase NODE with node type `finale` (no map node is resolved by it), a fight of kind `finale` (`canFlee` true) on the stream
  `finale(z, n, k)` (rng.js; n the try, k 0 fight, 1 loot) against the template as variant `dboss` at the level of the zone's
  dungeon boss at most the hero's power level (R5-2c), HP × `C.FINALE_HP_MULT` (× `C.FINALE_HP_FIRST` more in a profile's first run, `profile.runs` 0; × `C.FINALE_HP_ROGUE` for a Rogue), its kill XP as `C.FINALE_XP_AS`'s (enemy `xpAs`), adds (`addPool`) at the dungeon's trash level; with `state.finale.weir` (the zone's
  dungeon cleared this run: finishFight sets it) the boss starts with `C.FINALE_WEIR_STAGGER` STAGGERED stacks (event
  `preStagger` { u, stacks, value, why: 'weir' } after `fight`). Won: `state.finale.won`, event `finaleWon` { by }, then the
  chosen exit completes (TIME_TRAVEL or the Bell's charge and BELL_CHANNEL_TIME) and the cut ends the run (`demoEnd` adds
  `finale: true`; outcome `demo`). Fled: phase MAP, the hero on his node, the run goes on. The map view's `demoExit` adds
  `finale` { boss (name), open, opensAt, weir, tries }; zone 2's dungeon node (known) carries `weakens: true`. The summary's
  Legacy lines add `finale` (`C.FINALE_LEGACY`) and its `demo` block `finale: true` and `next` ({ level, spells, talentPoints,
  first } of the next hero level, or { cap: true, level } at the cap). A dev encounter fights a `finale` template as `dboss`.
- The demo hall that changes play (demo.md 3.2 and 3.8, R5-2b B, D188, draft; `C.GATES.hallDemo`, in `C.DEMO_GATES`;
  `R.hallDemo(state)`): the demo hall is `R.demoHall()` (`C.DEMO_HALL`; with the switch off `C.DEMO_HALL_R4`), its three new
  entries `C.META_DEMO` (sold and read only with the switch: meta.js `hallTable`; `state.meta.hushbell`, `.lesson`,
  `.bearing`). **Stillchime** (`C.CONSUMABLE.hushbell`, `chime`, `keep`): in the bags and on item slot `C.HUSHBELL_SLOT` from
  START_RUN, `state.player.hush` = `C.HUSHBELL_CHARGES` (refilled on zone arrival). `USE_ITEM` { slot, target } on it (target:
  an enemy index, or null for the wind-up that comes first; `R.chimeTarget(state, target)` names it: { u, now, turn, round,
  name } or null) costs the turn: event `action` { kind: 'item', item, target }, then `chime` { u, turn, round, name, now,
  left }; a wind-up that is now is interrupted (`interrupt` { by: 'hushbell' }, `stagger` why 'interrupt'), a later one's
  entry gets `hushed` and the track's cancel `{ by: 'HUSH' }`, and at its turn's start it is cancelled (`cancel` by 'HUSH',
  intent id 'stilled', `stagger` why 'hush', by 'hushbell'). Refused with no ring left ("has rung in this zone"), no wind-up
  to stop, or out of a fight; DISCARD and SELL refuse it ("stays with you all run"); SET_ITEM_BAR takes it only from the bags.
  legalActions lists USE_ITEM on its slot with target null and once per enemy with a wind-up to stop. `windupView` answers
  add { via: 'item', id, name, target, slot, how: 'interrupt', sure, now }. Autoplay rule S (autoplay.js `chimeRule`).
  **Finer Training**: event `lesson` { id: 'cut_short' | 'thawfire' | 'pounce', u, cp?, cd? } (`C.LESSON`); Pounce is the pet
  status POUNCE { value } (used up by the pet's next attack). **Style Token**: `R.bearingView(state)` at the camp ({ options:
  [{ id, name, kind, option }], pick }, null without it); SET_OUT { bearing } (one of `C.BEARINGS[class]`; refused without
  Style Token or for another class's), `state.bearing`, event `bearing` { id }; the hero record's `bearing` (the next pick);
  `engageOptions` items add `bearing` (the run's, on the option it changes); the Leash's pet status LEASH { value }.
  heroView's `since` adds `hall` (the play-changing entries owned now and not at the last start). The full game is
  unchanged (`sim/blindahash.mjs`).
- The first contract (demo.md 4.3, R4-2 item 5, draft): the one offer of a demo profile's small board (its second run) is a
  Cull (`C.DEMO_FIRST_CONTRACT`): `drawOffer(content, rng, z, only)` makes the kind draw as always, then takes `only`.

## 17. Saving the run in progress (R7-3, draft; blind round 7 returning, problem 1)
No rule changes: the engine already saves and loads with `serialize` / `deserialize`; this section is the contract the client
builds on, and the client's behaviour (src/ui/run-save.js, src/ui/engine-bridge.js). Draft until the owner approves it.
- **The state is the save.** `serialize(state)` is JSON of every field but `content`. The random streams are in it (rules 0;
  `src/rng.js`: every stream in use is an array of four uint32 numbers inside the state, such as the zone's `siteRng`, the
  node's `lootRng` and a fight's `rng`; a new one is made from the run's seed and its keys when it is first needed), so `deserialize(serialize(s), CONTENT)` plays the same future:
  the same `legalActions`, `autoAction`, events and states for the same actions (qa/engine/s43: every step of autoplay runs in
  the full game, Legacy and the demo, and of runs drawn from `legalActions`). A state holds `undefined` fields (track entries'
  `reduce`, `below`, `tickPct`, `rounds`, `pct`); JSON drops them and the engine reads them as absent, so nothing changes.
- **What cannot be loaded.** `deserialize` refuses another `STATE_VERSION` (and content of another `CONTENT.version`). A rule
  change that a saved state of the old rules cannot play must bump `STATE_VERSION` (the client then clears the old save and
  says so). Content that renames or removes an id a run may hold must bump `CONTENT.version` likewise: `CONTENT.idHash` records
  the hash of those ids (enemies, abilities, quests, uniques, the zone count; qa/engine/content-ids.mjs) and qa/engine/s44 fails
  until a changed id set comes with a new version and its hash (D207 follow-up).
- **When the client saves.** After every UI step that succeeds in a run in progress (any phase from START_RUN until the run
  ends: the start camp, a hub, the map, a node, every fight round, a loot or reward window, the Camp, Oruvath), and after a dev
  op. It is cleared when the run ends (phase SUMMARY): the run end is then stored in the profile (D175), so a reload on the
  summary shows class select. One record per profile kind, beside the profile: `tbwcr.run.v1` (the full game) and
  `tbwcr.run.v3` (Legacy); in the demo `tbwcr.demo.run.v3` (src/ui/store.js). The record (src/ui/run-save.js):
  `{ v: 1, engine: STATE_VERSION, content, build, at, local, state }`; `local` is the bridge's presentation state (intros read,
  the map's entry heat, items heat raised, contracts said lost, the spoils, chest, rest and reward windows, the fight's XP so
  far). A write the storage refuses removes the older record (a reload never brings back an earlier moment) and says once
  that the run cannot be saved. Simulators and the engine never save.
- **Reading.** On load the record is checked (its `v`, `engine`, `content`; JSON; `deserialize`; a run in progress; the rule
  set of the page: `state.demo` and `state.legacy` as `C.GATES`; `legalActions`, `summary`, `mapView` and the client's view
  must work). A record that fails is removed and the title says why once (`view.meta.savedNote`: `old` or `bad`).
- **The title.** A saved run is the title's first choice: `view.meta.saved` = { classId, petId, className, name (null: the
  class's name), zone (null at the start camp), zoneIdx, level (the hero level in a Legacy run), fight, legacy, demo, abandon,
  stored }. UI actions: `RESUME_RUN` (the run and its windows land where they were; the engine log starts with
  `{ type: 'LOAD', state }`; event `welcome`), `NEW_RUN` (asked once on the title) and, in a run, `SAVE_QUIT` (the menu's "Save
  and quit to title": saved, back to the title). `START_RUN` and `META_BUY` are refused while a saved run waits (the saved
  run's own copy of the profile would write over a purchase). The title pre-selects the last hero played (the run log's
  `last`).
- **One rule for the profile.** Closing or reloading changes nothing: the run waits on the title and goes on where it was.
  A run ends only by its own end (death, victory, the demo's end) or by Abandon run; `NEW_RUN` over a saved run is Abandon
  run (`ABANDON_RUN` then `END_RUN`: a death where the hero stands; its Legacy points, or Echoes in a run without Legacy, are
  paid, a Legacy hero keeps its level and XP, `profile.runs` + 1, the run is logged). D207 follow-up (draft): `ABANDON_RUN`
  is legal in every run (still not listed by `legalActions`, so the simulators are unchanged). The zone
  checkpoints of 15.2 stay (a save that is lost or cleared keeps at most the zone in progress).
- **The welcome.** `RESUME_RUN` always, and the first `START_RUN` of a page opened `RETURN_GAP_MS` (15 minutes) or more after
  the last play on the profile (the saved run's last step or the run log's `played`), add the event `welcome` { how: 'resume'
  | 'new', card (as `meta.saved`), since (heroView's `since` with spell names, or null) }: the client shows "Welcome back", where
  the hero is and the "Since last run" recap. A continued run starts with autoplay off (the client's own SET_AUTOPLAY).

