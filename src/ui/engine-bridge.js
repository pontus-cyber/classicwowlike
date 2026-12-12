// engine-bridge.js - the ONLY module of the visual client that talks to the rules engine.
//
// Backends: the real engine src/rules.js (default; API in docs/specs/engine-api.md) and the mock
// src/ui/mock-engine.js (?mock=1). The UI reads one plain "view" and sends UI actions; this file
// converts engine state to that view, UI actions to engine actions, and engine events to the
// animation events the director plays. It decides no rules: legality, costs, cooldowns, item scores
// and autoplay all come from the engine (legalActions, whyIllegal, spellCost, spellCooldown,
// itemScore, autoAction). The only state kept here is presentation: which intro dialogs the
// player has read and which result windows (spoils, rest, chest) are still on screen.
// D150 (owner 2026-11-14, text pass): a spell's tooltip has one damage line (no "Before level difference" note).
// D159-D160 (legacy.md 4.7, Economy v2, draft): ?legacy=1 turns economyV2 on too; the v2 hall (C.META_HERO, the level-20
// wing's prices), the refund note of the old hall once, the level-up's banner fields, the next hall entry, "camp points".
//
// View shape consumed by the UI:
//   phase: 'CREATE' | 'ZONE_HUB' | 'MAP' | 'NODE' | 'CAMP' | 'BOSS' | 'SUMMARY'      (rules.md 1.1)
//   time (the run's tolls, whole; R state.time, M2b v7), autoplay, seed, mode ('engine' | 'mock')
//   create:  { classId, petId, name, seed }
//   player:  { name, classId, className, petId, level, xp, xpToNext, rested, hp, maxHp,
//              res: { kind: 'energy'|'mana'|'focus', cur, max }, cp, cpMax, gold (copper),
//              stats: { sta, agi, int, spi, power, crit, critMult, dodge, armor, wd },
//              equip: { [slot]: item|null }, bag: (item|null)[], spells: [{ id, tl, rank }],
//              bar: (spellId|null)[7], itemBar: (consumableId|null)[3], talents: { id: rank },
//              talentPoints, talentSpent: { tree: n }, statuses: [{ id, rounds, stacks, value }],
//              boons: [{ id, name, nodesLeft }], resurrect: [source], resurrectHeld: { boon, meta, ember }, resurrectBoss: [source],
//              pet: { id, name, hp, maxHp, alive, statuses, dot } | null, dot }
//              dot (player, pet, each combat enemy): the DoT preview, R.pendingTicks (engine-api.md 6.1; dotOf below), or null
//              resurrect: what a death would use now, in order ('boon' | 'meta' (Second Breath) | 'ember'; R.resurrectCharges);
//              resurrectBoss: the same in the end-boss fight; resurrectHeld (engine only): the charges held
//   zone:    { idx, id, camp, name, hubName, hubText, theme, band, exitLevel, travelLevel, blurb, rows: node[rows][lanes], pos: { row, lane }, path,
//              questsDone, storyDone, travelTime }   rows and lanes: as many as the engine's map has (mapView); travelLevel: the level
//              from which TRAVEL_ON is legal before the last row (rules 1.5, R.travelLevel); travelTime: the tolls TRAVEL_ON
//              costs now (a dry step; null while it is not legal)
//   hub:     { used: { trainer, vendor, inn } }
//   trainer: R.trainerView ({ learn, train, next, useful }; D144: the hub's welcome line and Trainer card), or null
//   node:    { type, step, cl, row, lane, ... }  step: intro|combat|reward|story|between|chest|rest|vendor|trainer|shrine
//            calls (in a fight: R.fightSignal { count, round, name } or null), fights and fightCalls (a dungeon: its mapView entry)
//   combat:  { round, enemies: [{ idx, uid, name, level, rank, arch, hp, maxHp, statuses, alive, intent, track, role, offBalance,
//              ccImmune }], target, cooldowns: { spellId: roundsLeft }, potionCd, kind, isBoss, boss: { phase, asc, telegraph },
//              over, title, fightNo, fights, engage }
//              combat v2 (docs/specs/combat-v2.md 10, engine-api.md 6): track = the enemy's intent track (convTrack), role =
//              its archetype and pack role (convRole), offBalance = R.offBalance (D144: with `shield` and `absorbs`, the
//              enemy shield takes the main attack's whole hit; D150: `bigHit`, a big hit can be cast on it now; the mock:
//              true), engage = the engage round's options
//              (R.isEngageRound, R.engageOptions) or null; bridge.engagePreview(option, target, spellId) = R.engagePreview
//              combat v2.1 (combat-v2.md 16, engine-api.md 5, 6): track entries and intents carry `windup` (cancel.stagger:
//              the predicted cancel answers it), statuses hold EMPOWERED and STAGGERED ({ stacks, value }), engage options
//              `disrupt` (targets where the control option is Disrupt) and `why` (the engine's reason per target it may not
//              take); events `windup` { result: 'answered' | 'landed', why, by, stacks, value } from `stagger` and `empower`
//   data.rules: rule numbers that screens show in text, read from the engine's constants (rulesTable below)
//   loot:    { kind: 'loot'|'reward'|'story', title, text?, gold, xp, items?, choices? }
//   summary: run summary (rules.md 9)
//   par:     the run's boss par in tolls (R.bossPar: BOSS_TIME_PAR, shorter under the Oath of Haste); mock: its own
//   camp:    { par, asc } at the camp (asc: the engine's Ascendancy if the boss were faced now), else null
//   zone.danger, node.danger { lo, hi }: zone danger (rules 7.6) from R.zoneDanger; the zone's at its highest level;
//   in a Legacy run × zone.tierDmg (mapView.tierDmg, R.zoneTierDmg at the Camp; legacy.md 2.2)
//   legal:   { lanes, travelOn, mustTravel, outOfCombat, spells: { id: { ok, reason, cd, window, thaws } }, items: [{ ok, reason, count, cd, free }],
//              attack, flee, fleeChance?, services, talents, trainer, trainAll }   window (combat v2): the enemies on which the spell
//              (trainAll, D150 item 21: TRAIN_ALL is legal, a rank or a lesson the gold covers; trainAllCost: the gold it spends)
//              lands in an OFF_BALANCE window (R.spellInfo(...).window per enemy; 'all' for an area spell), else null;
//              items[].free (M2b v6): a potion that Packed Satchel's free potion would make a free action now (R.freePotion);
//              the `action` event of that potion carries free: true. M2b v8: items[].mult (FREE_POTION_MULT when free, else
//              1), items[].heal and items[].mana: what one use restores now, the engine's numbers (R.potionInfo; null on an
//              engine without it); the free potion's `action` event carries `mult`
//   oaths:   Oaths of the run (rules 11.5); create.oaths in CREATE
//   meta:    engine mode, CREATE and SUMMARY only (rules 11): the profile between runs, see metaView() below.
//   data.meta: the catalogue (R.C.META), Oaths (R.C.OATH) and the names and numbers its texts use.
//   heat:    the heat meter (docs/specs/expedition.md H, engine-api.md 11): R.heatView in every phase of a run but SUMMARY
//            (null in CREATE, SUMMARY and the mock), with `next` keyed by heatKey(action) (src/ui/heat.js) and `list` (the
//            engine's array); heatPreview(action) = R.heatPreview for any other UI action. data.rules.heat: the HEAT_*
//            constants the texts name. summary.heat: the summary's heat block (engine-api.md 11.3).
//   Items carry heatUp ('hot' | 'scorched') when heat raised them one rarity (heatSteps below); map nodes carry heat
//   (the state a visited node was entered in, from the `node` event); node.heat: the entry state of the node shown.
//   mapMode: 'rows' or 'expedition'. Since D116 new runs are expedition runs with the start camp (rules 1.9): zone.exp is
//   then R.mapView (engine-api.md 10.3) and zone.rows is empty. ?classic=1 or the Dev menu's "Classic map (old)" (App:
//   createBridge({ classic }), setRunMode) starts classic runs (mapMode 'rows'); ?expedition=1 expedition runs without the
//   start camp (a test switch; ?prep=1 keeps the camp).
//   Start camp and contracts (docs/specs/expedition.md 2, 3, 9.1, 9.3; engine-api.md 13): runs start with newRun({ mapMode:
//   'expedition', prep: true }), the default. phase 'PREP' (after START_RUN, no zone): prep = R.prepView; zone, node, combat and heat
//   are null. contracts: R.contractView in every phase of such a run (null otherwise): the tracker and the hub offer. The
//   reward window of a completed contract is loot.kind 'contract' (its contract, XP and gold). Contract, prep and Spyglass
//   events become log lines and toasts (msg).
// UI action META_BUY { id } (CREATE only): R.buyMeta on the stored profile; the run being created picks up the new profile.
//   dev:     the dev tools' marker of the run (engine-api.md 12: { god, tools }), null for a normal run; data.dev: what the Dev
//            menu lists (the enemy templates from R.debug.enemies, rarities, limits, heat states, zones' first levels).
// Dev tools (engine-api.md 12; src/ui/dev-menu.js): bridge.dev(op, args) runs R.debug on the run or the profile and replaces
//   the run with the result; every op goes into the engine log as { type: 'DEV', fn, args } so a Node twin replays it. A dev
//   run is left out of the run log (tbwcr.history.v1); its summary carries `dev` { god, tools, withheld }.
// Events: { t: 'damage'|'heal'|'action'|'status'|'death'|'interrupt'|'skip'|'xp'|'levelUp'|'victory'|'flee'|'resurrect'|'bossPhase'|'summon'|... }
// Names (owner screenshot 2026-11-11 08:31): actionName gives every damage source and enemy action by its display name (a
// content ability by its content name), never an id; the summary's Killed by and the combat log use it.
// bridge.talentInfo(id) = R.talentInfo (talent totals, owner feedback 2026-11-11 08:14); mock: null.
// bridge.damageView() = R.damageView (the character sheet's damage block, owner feedback 2026-11-11 11:58); mock: null.
// R7-3 (draft; blind round 7 returning, problem 1; engine-api.md 17): the run in progress is saved after every step that
//   succeeds (src/ui/run-save.js: R.serialize with its random streams, plus the presentation state above), next to the profile
//   (tbwcr.run.v1 / .v3; the demo's tbwcr.demo.*), and cleared when the run ends (the summary; D175 stored the profile then).
//   On load a saved run waits on the title: view.meta.saved (the card: name, class, zone, level; abandon: starting over ends it
//   as Abandon run does) and the UI actions RESUME_RUN (the run lands where it was: map, hub, camp, the fight round, a window),
//   NEW_RUN (ABANDON_RUN and END_RUN, the profile and the run log stored, as a death; every run since D207's follow-up) and SAVE_QUIT (the Esc menu: saved, back to the title). A save that cannot be read (an older version, damaged) is
//   removed and view.meta.savedNote says so once. The first run started or continued on a page after earlier play gets a
//   `welcome` event (where the hero is, the "Since last run" recap). The title pre-selects the last hero played
//   (tbwcr.history `last`). createBridge({ save }) turns saving on or off (default: on in a page, off in Node tests).

import * as R from '../rules.js';
import { CONTENT } from '../content/index.js';
import * as mock from './mock-engine.js';
import * as TXT from './ui-text.js';
import { heatKey } from './heat.js';
import { createDangerCue } from './danger-cue.js';
import { setDisplay } from './util.js';
import { store } from './store.js';
import { packRun, unpackRun, runKeyFor, inRun } from './run-save.js';
import { DEMO_BUILD } from '../build-flags.js';

/** A line of the guided run's `guide` table (content, draft), or null. */
const guideLine = (k) => (CONTENT.tutorial && CONTENT.tutorial.guide && CONTENT.tutorial.guide[k]) || null;
const BOUNTY_TITLE = "Gorrak's bounty"; // D152: the bounty's reward window and the loot window's "Next" (draft)
/**
 * The page's URL switches. The demo build (demo.md 2.1, 2.3; src/build-flags.js DEMO_BUILD) reads none: every switch is at
 * its default (no ?legacy, ?dev, ?debug, ?seed, ?classic, ?expedition, ?prep, ?dimming, ?guide, ?mock, ?speed, ?demo).
 */
const params = (() => {
  if (DEMO_BUILD) return new URLSearchParams('');
  try { return new URLSearchParams(globalThis.location ? globalThis.location.search : ''); } catch { return new URLSearchParams(''); }
})();
// demo.md 2.1: the demo build sets the demo's switches once, before any profile loads, and locks them for the page
if (DEMO_BUILD) R.applyDemo({ lock: true });

/**
 * Rule numbers the screens put into text, read from the engine's constants (`C` of src/rules.js) so that UI
 * code never copies a number from the rules. Rows and lanes are not here: the screens count them on the map.
 */
function rulesTable(K) {
  // Linked (rules 10.2, M2 v2): -LINK_DR_PER_SHARD per living Shard, at most -LINK_DR. An engine without the
  // per-Shard constant has the older rule: -LINK_DR while any Shard lives.
  const per = K.LINK_DR_PER_SHARD;
  const linkDr = Array.from({ length: (K.SHARD_MAX || 4) + 1 }, (_, n) => (n === 0 ? 0 : per != null ? Math.min(K.LINK_DR, per * n) : K.LINK_DR));
  return {
    zoneCount: K.ZONE_COUNT, maxLevel: K.MAX_LEVEL, heroMaxLevel: K.HERO_MAX_LEVEL ?? null, // heroMaxLevel: Legacy (legacy.md 1.2)
    // Economy v2 (legacy.md 4.1, 4.3, 4.7 E6.4): the level-up banner's numbers (Legacy points a hero level, the XP a level
    // past 25 pays them for, the level the other talent trees open at)
    legacyPerLevel: K.LEGACY_PER_LEVEL ?? null, heroXpAtMax: K.HERO_XP_AT_MAX ?? null, treeOpenLevel: K.TREE_OPEN_LEVEL ?? null,
    storyQuests: K.STORY_QUESTS, dungeonTrashFights: K.DUNGEON_TRASH_FIGHTS,
    // the expedition map's own counts (rules 1.9.8; blind round 2: "3 groups" and "Fight 1 of 4" for a dungeon of 2 + the boss)
    expDungeonTrashFights: K.EXPED_DUNGEON_TRASH_FIGHTS ?? K.DUNGEON_TRASH_FIGHTS, expGrindMaxWaves: K.EXPED_GRIND_MAX_WAVES ?? K.GRIND_MAX_WAVES,
    grindMaxWaves: K.GRIND_MAX_WAVES, grindWaveSize: K.GRIND_WAVE_SIZE, eliteLevelOffset: K.ELITE_LEVEL_OFFSET,
    campGrindLevel: K.CAMP_GRIND_LEVEL, ascStepTime: K.ASC_STEP_TIME, cpMax: K.CP_MAX, potionCd: K.POTION_CD,
    time: { trainer: K.TIME_TRAINER, vendor: K.TIME_VENDOR, inn: K.TIME_REST, travel: K.TIME_TRAVEL, grindWave: K.TIME_GRIND_WAVE },
    // engine-2026-11-15 UI need 6: the talent window's rule line ({first}, {step} of content texts.progress)
    talentFirst: K.TALENT_FIRST_LEVEL ?? 10, talentStep: K.TALENT_LEVEL_STEP ?? 2,
    linkPerShard: per ?? null, linkCap: K.LINK_DR, linkDr, shardAoeTaken: K.SHARD_AOE_TAKEN ?? null,
    // Round time budget at the default animation speed (rules 3, M2 v2); null on an engine without it.
    roundAnimMs: K.PACE_ROUND_ANIM_S != null ? K.PACE_ROUND_ANIM_S * 1000 : null,
    // Status numbers that live in the rules, not on the status object (rules 7.4): status tooltips state them.
    status: { cursePct: K.CURSE_PCT ?? null, brandDmg: K.BRAND_DMG ?? null, brandMax: K.BRAND_MAX ?? null, stealthMiss: K.STEALTH_MISS_BONUS ?? null, dodgeCap: K.DODGE_CAP ?? null,
      offbalCrit: K.OFFBAL_CRIT ?? null },
    // Zone danger (rules 7.6, M2 v3; dungeons M2 v4): enemies above dangerFrom hit harder. dangerStep and
    // dangerStepDungeon: the extra damage TXT.DANGER_LEVELS levels above dangerFrom, in the open world and in a dungeon
    // (trash), from the engine's zoneDanger; null without zone danger.
    dangerFrom: K.ZONE_DANGER_FROM ?? null,
    dangerStep: K.ZONE_DANGER_FROM != null ? R.zoneDanger(K.ZONE_DANGER_FROM + TXT.DANGER_LEVELS, 'normal') - 1 : null,
    dangerStepDungeon: K.ZONE_DANGER_FROM != null ? R.zoneDanger(K.ZONE_DANGER_FROM + TXT.DANGER_LEVELS, 'trash') - 1 : null,
    // Heat (rules 1.7.1-1.7.4, 1.9.10; expedition.md H): the thresholds, rewards and bar range the meter's texts and its
    // segments use; null on an engine without heat. The meter's state, line, heat and previews come from R.heatView.
    heat: K.HEAT_STATES ? {
      states: [...K.HEAT_STATES], warmAt: K.HEAT_WARM_AT, hotAt: K.HEAT_HOT_AT, scorchAt: K.HEAT_SCORCH_AT,
      dimWarm: K.HEAT_DIM_WARM, dimHot: K.HEAT_DIM_HOT, gain: { ...K.HEAT_GAIN }, rarityUp: { ...K.HEAT_RARITY_UP },
      barMin: K.HEAT_BAR_MIN, barMax: K.HEAT_BAR_MAX, echoPerFight: K.ECHO_PER_HEAT_FIGHT ?? null,
      ascPerStep: K.ASC_PER_STEP, ascStepTime: K.ASC_STEP_TIME, ascCap: K.ASC_CAP, parBase: K.BOSS_TIME_PAR,
    } : null,
    // Start camp and contracts (expedition.md 2.4, 3.3, 5.1; prep): the radii and counts the prep screen's and the
    // tracker's texts name; every price, point and reward comes from R.prepView / R.contractView. null without them.
    prep: K.PREP_OPTION ? {
      vision: K.VISION_RADIUS, visionMax: K.VISION_RADIUS_MAX, guide: K.GUIDE_RADIUS_BONUS, tracker: K.TRACKER_RADIUS,
      bountyPlaced: K.BOUNTY_PLACED, bellMax: K.BELL_MAX_CHARGES, emberMax: K.EMBER_MAX_CARRIED,
    } : null,
  };
}

/**
 * Meta progression data for the Echoes screen and the Oaths (rules 11): the catalogue as the engine has it (R.C.META:
 * kind, ranks, costs and the effect per rank), the Oaths (R.C.OATH), and the names and numbers their texts use. Rank,
 * next cost and state of an unlock always come from R.metaOffers, never from these tables.
 */
function metaData(K) {
  // Economy v2 (D159, legacy.md 4.7 E5; engine-2026-11-19c UI need 2): a version 3 profile's hall is C.META_HERO (ranks, costs
  // and effects of 4.2); the page's profile is version 3 exactly while GATES.legacy is on. The level-20 wing (priced, not
  // sold until phases 4-5): its prices, for the hall's "not yet open" cards
  // the demo (demo.md 3.2): DEMO_HALL at rank I only (one rank, its first price, a rank list field's first value); no
  // other entry and no level-20 wing. R5-2b B (draft): with GATES.hallDemo the demo hall's own entries (META_DEMO:
  // Stillchime, Finer Training, Style Token) in DEMO_HALL's order; off, the hall before it (DEMO_HALL_R4)
  const demo = !!(K.GATES && K.GATES.demo);
  const hallB = !!(demo && K.GATES.hallDemo && K.META_DEMO);
  const hall0 = K.GATES && K.GATES.legacy && K.GATES.economyV2 && K.META_HERO ? { ...K.META, ...K.META_HERO, ...(hallB ? K.META_DEMO : {}) } : K.META;
  const order = hallB || !K.DEMO_HALL_R4 ? K.DEMO_HALL : K.DEMO_HALL_R4;
  const rank1 = (m) => Object.fromEntries(Object.entries(m).map(([k, x]) => [k, k === 'costs' ? x.slice(0, K.DEMO_HALL_MAX_RANK) : k === 'ranks' ? Math.min(x, K.DEMO_HALL_MAX_RANK) : Array.isArray(x) && x.length === m.ranks && typeof x[0] === 'number' ? x.slice(0, K.DEMO_HALL_MAX_RANK) : x]));
  const hall = demo ? Object.fromEntries(order.filter((id) => hall0[id]).map((id) => [id, rank1(hall0[id])])) : hall0;
  // D169 (legacy.md 2.4.3 item 2, draft): with the D157 numbers on (legacy and oruvathLegacy) Lost Technique I (Hunter) is
  // Keen Shot's passive (K.KEEN_RICOCHET), not Ricochet Bolt: its entry carries `passive` (ui-text.js metaEffect)
  const keen = K.KEEN_RICOCHET && K.GATES && K.GATES.legacy && K.GATES.oruvathLegacy ? K.KEEN_RICOCHET : null;
  const uniq = Object.values(CONTENT.uniques || {});
  const zones = CONTENT.zones || [];
  const byZone = (kind) => uniq.filter((u) => u.kind === kind).sort((a, b) => (a.zone || 0) - (b.zone || 0))
    .map((u) => ({ name: u.name, zone: u.zone, slot: u.slot, text: u.text, zoneName: zones[u.zone - 1] ? zones[u.zone - 1].name : '', dungeon: zones[u.zone - 1] && zones[u.zone - 1].dungeon ? zones[u.zone - 1].dungeon.name : '' }));
  return {
    kinds: [...new Set(Object.values(K.META).map((m) => m.kind))], // catalogue order (rules 11.2)
    entries: Object.fromEntries(Object.values(hall).map((m) => [m.id, { ...m, costs: [...m.costs], req: [...m.req], ...(keen && m.id === keen.meta ? { passive: { ...keen } } : {}) }])),
    wing: !demo && hall !== K.META && K.TREE_OPEN_COST ? { level: K.TREE_OPEN_LEVEL, trees: [...K.TREE_OPEN_COST], armoury: K.ARMOURY_COST } : null,
    oathIds: [...(K.OATH_IDS || [])],
    oaths: Object.fromEntries(Object.values(K.OATH || {}).map((o) => [o.id, { ...o }])),
    // expedition.md 8.2 (M2b v11): the numbers and names of the expedition entries' texts (bellMax, trackerRadius, prepPoints, charts, tracker)
    num: { maxLevel: K.MAX_LEVEL, zoneCount: K.ZONE_COUNT, firstKill: K.ECHO_FIRST_KILL_CLASS, oathEcho: K.OATH_ECHO_BONUS, oathHaste: K.OATH_HASTE_TIME, oathThrift: K.OATH_THRIFT_MULT,
      bellMax: K.BELL_MAX_CHARGES ?? null, trackerRadius: K.TRACKER_RADIUS ?? null, prepPoints: K.PREP_POINTS ?? null },
    names: { boon: K.BOON.return.name, ember: K.CONSUMABLE.ember_of_return.name, potion: K.CONSUMABLE.healing_draught.name, greater: K.CONSUMABLE.greater_healing_draught.name, boss: K.BOSS_TEXT.name.split(',')[0], camp: (CONTENT.camp && CONTENT.camp.name) || 'the camp',
      charts: K.PREP_OPTION ? K.PREP_OPTION.prep_charts.name : 'Region Charts', tracker: K.PREP_OPTION ? K.PREP_OPTION.prep_tracker.name : "Tracker's Notes" },
    greaterHeal: K.CONSUMABLE.greater_healing_draught.heal,
    freePotionMult: K.FREE_POTION_MULT ?? null, // M2b v8 (rules 7.5): the free potion's share of its normal amount
    uniques: { rare: byZone('rare'), epic: byZone('epic'), weapon: Object.fromEntries(uniq.filter((u) => u.kind === 'weapon').map((u) => [u.classId, { name: u.name, text: u.text }])) },
    zones: zones.map((z) => z.name),
    hallDemo: hallB ? hallDemoData(K) : null, // R5-2b B (draft): the play-changing entries' names and numbers (ui-text.js hallDemoEffect)
  };
}

/** The item bar's keys, slot by slot (hud.js shows the same three). */
const ITEM_BAR_KEYS = ['8', '9', '0'];
/**
 * R5-2b B (docs/handoffs/design-2026-12-02-r5.md 3, D188, draft; the demo hall, GATES.hallDemo): the names and numbers the
 * lines of Stillchime, Finer Training and Style Token read (ui-text.js chimeText, lessonLine, bearingLine, hallDemoEffect),
 * all from the engine's constants.
 */
function hallDemoData(K) {
  const opt = (id) => ((K.ENGAGE_OPTION || {})[id] || {}).name || TXT.humanize(id);
  const sp = (id) => (K.SPELL[id] || {}).name || TXT.humanize(id);
  const item = K.META_DEMO.hushbell.item;
  return {
    names: Object.fromEntries(Object.values(K.META_DEMO).map((m) => [m.id, m.name])),
    hush: { item, name: K.CONSUMABLE[item].name, charges: K.HUSHBELL_CHARGES, slot: K.HUSHBELL_SLOT, key: ITEM_BAR_KEYS[K.HUSHBELL_SLOT] },
    lessons: Object.fromEntries(Object.entries(K.LESSON).map(([cls, l]) => [cls, { ...l, spellName: sp(l.spell), optionName: l.option ? opt(l.option) : null }])),
    // R6-2 (draft): thawBase, every demo Mage's Thawfire with the rotation (null without it), read at each use
    lesson: { cp: K.LESSON_ROGUE_CP, cd: K.LESSON_ROGUE_CD, thaw: K.LESSON_MAGE_THAW, pounce: K.LESSON_HUNTER_POUNCE, get thawBase() { return K.GATES.rotationDemo ? K.THAW_BASE : null; } },
    bearings: Object.fromEntries(Object.values(K.BEARING).map((b) => [b.id, { ...b, optionName: opt(b.option) }])),
    byClass: Object.fromEntries(Object.entries(K.BEARINGS).map(([c, l]) => [c, [...l]])),
    bearing: { knife: K.BEARING_KNIFE_MULT, veilSap: K.BEARING_VEIL_SAP,
      pyre: K.BEARING_PYRE_SPELLS, rime: K.BEARING_RIME_CHILL, packTurns: K.BEARING_PACK_TURNS, packDmg: K.BEARING_PACK_DMG, snare: K.BEARING_SNARE_STUN, premeditate: opt('premeditate') },
  };
}

/**
 * What the Dev menu offers (engine-api.md 12; src/ui/dev-menu.js): every enemy template with its home zone and kind
 * (R.debug.enemies), the gear rarities, the limits of the level and item level, the heat states, each zone's first level
 * (rules 1.3: the level debug.build gives a zone when none is chosen), and the build defaults (C.DEV).
 */
function devData(K) {
  return {
    enemies: R.debug.enemies(CONTENT), rarities: [...K.RARITY_ORDER], maxLevel: K.MAX_LEVEL, ilvlMax: K.ILVL_MAX, heatStates: [...K.HEAT_STATES],
    zoneCount: K.ZONE_COUNT, firstLevel: Array.from({ length: K.ZONE_COUNT + 1 }, (_, i) => (i < K.ZONE_COUNT ? K.ZONE_LEVELS * i + 1 : K.MAX_LEVEL)),
    defaults: { ...K.DEV }, kinds: ['normal', 'elite', 'rare', 'trash', 'dboss'],
  };
}

/**
 * Combat v2 data for the engage panel, role badges and the intent track (docs/specs/combat-v2.md 10): the engage options
 * (R.C.ENGAGE_OPTION and the class order of ENGAGE_OPTIONS), each archetype's opening script (OPENING_SCRIPT) and actions
 * (ARCHETYPE, SCRIPT_ACTION), and the numbers the texts of ui-text.js name. null on an engine before combat v2.
 */
function v2Data(K) {
  if (!K.ENGAGE_OPTION || !K.OPENING_SCRIPT) return null;
  const act = (x) => ({ id: x.id, name: x.name, kind: x.kind, heavy: !!x.heavy, cast: !!x.cast });
  return {
    options: Object.fromEntries(Object.values(K.ENGAGE_OPTION).map((o) => [o.id, { ...o }])),
    classOptions: Object.fromEntries(Object.entries(K.ENGAGE_OPTIONS).map(([c, l]) => [c, [...l]])),
    scripts: Object.fromEntries(Object.entries(K.OPENING_SCRIPT).map(([a, l]) => [a, [...l]])),
    actions: Object.fromEntries(Object.values(K.ARCHETYPE).map((a) => [a.id, a.actions.map(act)])),
    scriptActions: Object.fromEntries(Object.values(K.SCRIPT_ACTION || {}).map((x) => [x.id, act(x)])),
    num: {
      trackLen: K.INTENT_TRACK_LEN, openingTurns: K.OPENING_TURNS, signatureTurn: K.SIGNATURE_TURN, offbalTaken: K.OFFBAL_TAKEN,
      offbalBossTaken: K.OFFBAL_BOSS_TAKEN, offbalCrit: K.OFFBAL_CRIT, bolsterPct: K.BOLSTER_PCT, bloodlustStep: K.BLOODLUST_STEP,
      bloodlustMax: K.BLOODLUST_MAX, signalAdds: K.SIGNAL_ADDS, markValue: K.SPELL.mark_prey ? K.SPELL.mark_prey.marked : null,
      shadowstep: K.SPELL.shadowstep_strike ? K.SPELL.shadowstep_strike.name : 'Shadowstep Strike',
      jab: K.SPELL.gutting_jab ? K.SPELL.gutting_jab.name : 'Gutting Jab', keen: K.SPELL.keen_shot ? K.SPELL.keen_shot.name : 'Keen Shot',
      // combat v2.1 (rules 7.12): a wind-up answered gives a STAGGERED stack (-STAGGER_DMG damage dealt), landed an
      // EMPOWERED stack (+EMPOWER_DMG); null on an engine before combat v2.1
      empowerDmg: K.EMPOWER_DMG ?? null, staggerDmg: K.STAGGER_DMG ?? null, signatureTurn2: K.SIGNATURE_TURN_2 ?? null,
      // M2b v13 (rules 7.12, 7.4): a Deathblow's damage multiplier, its EMPOWERED value and MAIMED's healing cut; null before v13
      deathblowMult: K.DEATHBLOW_MULT ?? null, deathblowEmpower: K.DEATHBLOW_EMPOWER ?? null, maimHeal: K.MAIM_HEAL ?? null,
    },
  };
}

// ====================================================================================== mock
function mockBackend(seed) {
  let state = mock.createState({ seed });
  const MC = mock.data.constants; // the mock's own simplified numbers
  // Screen texts use the rules table; the mock's own par and Ascendancy step replace the engine's (the mock computes
  // Ascendancy itself), and the mock has no zone danger.
  const data = { ...mock.data, rules: { ...rulesTable(R.C), ascStepTime: MC.ASC_STEP, dangerFrom: null, dangerStep: null, dangerStepDungeon: null } };
  return {
    mode: 'mock', data, canDebug: true,
    view() {
      const camp = state.phase === 'CAMP' ? { par: MC.BOSS_TIME_PAR, asc: Math.min(MC.ASC_CAP, MC.ASC_PER * Math.floor(Math.max(0, state.time - MC.BOSS_TIME_PAR) / MC.ASC_STEP)) } : null; // mock rule
      return { ...state, par: MC.BOSS_TIME_PAR, camp, legal: state.player ? mock.legalInfo(state) : { lanes: [], services: {}, items: [], spells: {} }, mode: 'mock' };
    },
    step(action) {
      const r = mock.step(state, action);
      if (r.ok) state = r.state;
      return { ok: r.ok, error: r.error, events: r.events || [] };
    },
    autoAction() { return mock.autoAction(state); },
    walkAction() { return mock.autoAction(state); }, // R5-2d: the mock has no walking policy of its own
    describeSpell(id) { return mock.describeSpell(state, id); },
    itemScore(item) { return mock.itemScore(item, state.player ? state.player.classId : 'rogue'); },
  };
}

// ====================================================================================== engine
const THEMES = ['farmland', 'wetlands', 'highlands', 'ruins', 'haunted', 'scorched'];
const PROFILE_KEY_V1 = 'tbwcr.profile.v1';
/**
 * Legacy (D154 phase 1, GATES.legacy; docs/specs/legacy.md 4.6, draft): a version 3 profile lives under its own key, so the
 * game with the switch off never reads it; the first Legacy load migrates a copy of the version 1 profile (the version 1
 * key stays as it was) and keeps what the migration gave back (LEGACY_REFUND_KEY) for one note on screen.
 */
const PROFILE_KEY_V3 = 'tbwcr.profile.v3';
const LEGACY_REFUND_KEY = 'tbwcr.legacy.refund.v1';
const legacyGate = () => !!(R.C.GATES && R.C.GATES.legacy);
const profileKey = () => (legacyGate() ? PROFILE_KEY_V3 : PROFILE_KEY_V1);
/** Economy v2 (D159, legacy.md 4.7): its rules and words apply to run s (R.econV2: a Legacy run, GATES.economyV2 on). */
const econOn = (s) => !!(R.econV2 && R.econV2(s));
/** A profile's balance: Legacy points on a version 3 profile, else Echoes. */
const balanceOf = (p) => (p ? (p.v >= 3 ? p.legacy || 0 : p.echoes || 0) : 0);
const RES_LETTER = { energy: 'E', mana: 'M', focus: 'F' };
/** Keys of the engage options in the engage panel (strike, control, setup; combat-v2.md 10.3). */
export const ENGAGE_KEYS = ['Q', 'W', 'E'];
/**
 * How an engage option's action plays (combat-v2.md 6.2; presentation only): at the target (strikes, Sap, Binding Glyph),
 * on the hero (setups; Lay Trap shows on the target through its TRAP status), on the pet (Send the Pet), and its school.
 */
const ENGAGE_FX = {
  ambush: { at: 'target', school: 'phys' }, sap: { at: 'target', school: 'phys' }, premeditate: { at: 'self', school: 'shadow', tags: ['resource'] },
  binding_glyph: { at: 'target', school: 'frost' }, gather_power: { at: 'self', school: 'arcane', tags: ['resource'] },
  opening_shot: { at: 'target', school: 'phys' }, lay_trap: { at: 'self', school: 'nature', tags: ['resource'] }, send_pet: { at: 'pet', school: 'nature', tags: ['defensive'] },
};
const RES_KEY = { boon: 'boon', second_breath: 'meta', ember: 'ember' }; // engine resurrect source -> view source
const USE_MAP = { any: 'both', both: 'both', out: 'out', combat: 'combat', passive: 'passive' };
const hash = (str) => { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
// a reason names spells by name (QA playtest 2026-11-13, finding 5): the engine's may carry a spell id ("severing_flourish
// needs a combo point" reads "Severing Flourish needs a combo point")
const SPELL_IDS = new RegExp(`\\b(${Object.keys(R.C.SPELL).sort((a, b) => b.length - a.length).join('|')})\\b`, 'g');
// blind Legacy v2 (2026-11-20): the engine's "bag is full (DISCARD or LOOT_DROP)" reads as the one full-bags sentence
const reasonOf = (err) => { const m = String((err && err.message) || err || ''); const i = m.lastIndexOf(': '); const r = i >= 0 ? m.slice(i + 2) : m; return /^bag is full\b/.test(r) ? TXT.BAGS_FULL : cap(r.replace(SPELL_IDS, (id) => R.C.SPELL[id].name)); };
/**
 * A cast refused for its cost, in the player's words (blind panel 2026-11-13: "Not enough resource for X" read as nothing):
 * "Not enough energy for Gutting Jab: it costs 40, you have 30" (the engine's cost, R.spellCost, and the fight's resource).
 * Any other reason: reasonOf's.
 */
const castReason = (s, err) => {
  const m = /not enough resource for (\w+)/.exec(String((err && err.message) || err || ''));
  if (!m || !R.C.SPELL[m[1]] || !s || !s.player) return reasonOf(err);
  const kind = R.C.CLASS[s.player.classId].resource;
  const have = kind === 'mana' ? s.player.mana : s.fight && s.fight.p ? s.fight.p[kind] : null;
  let cost = null; try { cost = R.spellCost(s, m[1]); } catch { cost = null; }
  const name = R.C.SPELL[m[1]].name;
  return cost == null || have == null ? `Not enough ${kind} for ${name}` : `Not enough ${kind} for ${name}: it costs ${Math.round(cost)}, you have ${Math.floor(have)}`;
};

/** The stored meta profile, completed with the fields of R.newProfile() a stored copy may lack; null without one. */
function loadProfile() {
  try {
    let raw = store.get(profileKey());
    if (!raw && legacyGate()) {
      // the first Legacy load (legacy.md 4.6): the version 1 profile migrated (Echoes in, Legacy points out), stored under
      // the version 3 key; what came back (spent Echoes, Packed Satchel's kept) is noted once on class select
      const old = store.get(PROFILE_KEY_V1);
      if (old) {
        const p1 = JSON.parse(old);
        if (p1 && typeof p1 === 'object') {
          const base = R.newProfile();
          const p3 = R.migrateProfile({ ...p1, v: p1.v || 1, guide: p1.guide, welcome: p1.welcome, unlocks: { ...(p1.unlocks || {}) }, firstKill: { ...base.firstKill, ...(p1.firstKill || {}) } });
          const back = Math.max(0, (p1.spent || 0) - (p3.spent || 0));
          if (back > 0) store.set(LEGACY_REFUND_KEY, JSON.stringify({ back, echoes: p1.echoes || 0, legacy: p3.legacy || 0, shown: false }));
          saveProfile(p3);
          raw = JSON.stringify(p3);
        }
      }
    }
    if (raw) {
      const p = JSON.parse(raw); const base = R.newProfile();
      // M3 (m3-onboarding.md E6): a profile saved before the guide keys gets them (runs > 0: guide done, welcome had)
      if (p && typeof p === 'object') {
        // hallV2: the stored profile's own mark (a fresh base profile carries it under Economy v2)
        const out = R.migrateProfile({ ...base, ...p, guide: p.guide, welcome: p.welcome, hallV2: p.hallV2, unlocks: { ...(p.unlocks || {}) }, firstKill: { ...base.firstKill, ...(p.firstKill || {}) } });
        // D160 (engine-api.md 15.5): a version 3 profile read for the first time under Economy v2 has its old hall refunded;
        // stored at once (so it happens once) and noted once on class select, as the Echoes refund
        if (p.v >= 3 && out.hallV2 && p.hallV2 !== true) {
          const back = Math.max(0, (out.legacy || 0) - (p.legacy || 0));
          if (back > 0) store.set(LEGACY_REFUND_KEY, JSON.stringify({ back, legacy: out.legacy, hall: true, shown: false }));
          saveProfile(out);
        }
        return out;
      }
    }
  } catch { /* storage blocked or bad JSON */ }
  return null;
}
function saveProfile(p) { try { store.set(profileKey(), JSON.stringify(p)); } catch { /* storage blocked: the profile lives until the page closes */ } }

/**
 * Run log (presentation only; the engine's profile keeps counts, not records): per class the runs, Oruvath kills, best
 * level and the furthest point reached, in localStorage next to the profile. Written at END_RUN from the engine's summary.
 * stage: 1..ZONE_COUNT a zone, then the camp, the boss reached, the boss defeated.
 */
const HISTORY_KEY_V1 = 'tbwcr.history.v1';
/**
 * R7-3 (draft): a page opened this long after the last play on the profile (a saved run's last step, or the run log's `played`,
 * written at a run's start, continue and end) is a return: the first new run it starts gets the welcome. A continued run always
 * gets it. Presentation only (15 minutes).
 */
export const RETURN_GAP_MS = 15 * 60 * 1000;
// Legacy (D154): its run log apart, best levels on the hero scale
const historyKey = () => (legacyGate() ? 'tbwcr.history.v3' : HISTORY_KEY_V1);
const newHistory = () => ({ v: 1, logged: 0, classes: {} });
function loadHistory() {
  try {
    const raw = store.get(historyKey());
    const h = raw ? JSON.parse(raw) : null;
    if (h && typeof h === 'object' && h.classes && typeof h.classes === 'object') return { ...newHistory(), ...h };
  } catch { /* storage blocked or bad JSON */ }
  return newHistory();
}
function saveHistory(h) { try { store.set(historyKey(), JSON.stringify(h)); } catch { /* storage blocked */ } }
const randomSeed = () => Math.floor(Math.random() * 0xffffffff) >>> 0;

/**
 * Display name of a damage source or an enemy action by its engine id (engine-api.md 5: a `damage` event's `spell`, the
 * death record's `ability`, a status's `src`): a spell or a basic attack, the pet, a consumable, a talent or its proc, an enemy's DoT
 * ('<ability>@<enemy index>'), a content ability (its content name), an archetype action, the end boss's actions, Brand
 * and the Shards' strike, a status tick without a source ('poison'), the dev tools. Never an id: null when the id is
 * unknown, and the caller words the line without it (owner screenshot 2026-11-11 08:31: "Killed by" showed
 * "Ab Z3 King Aldrec Heavy Blow", the humanized id of Crown-Breaker).
 */
export function actionName(id) {
  if (typeof id !== 'string' || !id) return null;
  const C = R.C;
  if (id.includes('@')) return actionName(id.slice(0, id.indexOf('@')));
  if (C.SPELL[id]) return C.SPELL[id].name;
  for (const c of Object.values(C.CLASS)) if (c.basic && c.basic.id === id) return c.basic.name; // Strike, Spark, Auto Shot
  if (id === 'pet') return 'Pet';
  if (C.CONSUMABLE[id]) return C.CONSUMABLE[id].name;
  if (C.TALENT[id]) return C.TALENT[id].name;
  if (SRC_TALENT[id] && C.TALENT[SRC_TALENT[id]]) return C.TALENT[SRC_TALENT[id]].name;
  if (CONTENT.abilities && CONTENT.abilities[id]) return CONTENT.abilities[id].name || null;
  for (const a of Object.values(C.ARCHETYPE || {})) for (const x of a.actions || []) if (x.id === id) return x.name || null;
  const boss = { umbral_strike: 'strike', gravity_crush: 'crush', collapse_litany: 'litany', starless_pulse: 'pulse', final_dark: 'finalDark', brand: 'brand' }[id];
  if (boss) return C.BOSS_TEXT[boss];
  if (id === 'shard_hit') return `${C.BOSS_TEXT.shard} Strike`;
  const st = TXT.STATUS_INFO[id.toUpperCase()];
  if (st && st.name) return st.name;
  return SRC_OTHER[id] || null;
}
// Engine source ids that name a talent (status sources, heals and shares; rules 6) or something else of the player's.
const SRC_TALENT = { ignite: 'm_a5', heat_haze: 'm_a8', shared_wounds: 'h_a8', deaths_sidestep: 'r_b9', fire_snare: 'h_c7' };
const SRC_OTHER = { unique_proc: 'Unique item', unique: 'Unique item', dev_kill: 'Dev tools' };

function engineBackend(seedOpt, runOpts = {}, saveOpts = {}) {
  const C = R.C;
  let profile = loadProfile();
  // newRun's map options for this session, always explicit ({ mapMode: 'rows' } or { mapMode: 'expedition', prep, dimming? };
  // D116: the expedition with the start camp unless ?classic=1, ?expedition=1, the setting); the Dev menu can switch it
  let runMode = { ...runOpts };
  let history = loadHistory();
  // R7-3 (draft): the run in progress in storage. saving: this page saves and loads it (createBridge's `save`). pending: the
  // saved run waiting on the title ({ state, local, card, stored (storage holds it) }); savedNote: why a saved run could not be
  // loaded (the title says it once); welcomeDue: the first run started or continued on this page gets the welcome
  const saving = !!saveOpts.save;
  const runKey = () => runKeyFor(legacyGate());
  const canStore = store.ok();
  let pending = null; let savedNote = null;
  const read0 = saving ? readSaved() : null;
  if (read0 && read0.ok) pending = { state: read0.state, local: read0.local, card: null, stored: true };
  // a return: the last play on this profile (the saved run's last step, else the run log's `played`) RETURN_GAP_MS ago or more
  const lastAt = Math.max((read0 && read0.ok && read0.at) || 0, history.played || 0);
  let welcomeDue = !!(profile && profile.runs > 0) && lastAt > 0 && Date.now() - lastAt >= RETURN_GAP_MS;
  // M3 guided first run (m3-onboarding.md 2.1, 2.2; E1, E6): the run being created is guided while the profile's guide is
  // 'todo', the class select toggle is on (guideOn; ?guide=0 starts it off, a test switch) and the run is an expedition with
  // the start camp. START_RUN with the toggle off sets the profile's guide to 'skipped' (a normal run).
  let guideOn = params.get('guide') !== '0';
  const guideTodo = () => (profile ? R.migrateProfile(profile).guide : 'todo') === 'todo';
  const guided = () => !!CONTENT.tutorial && guideOn && guideTodo() && runMode.mapMode === 'expedition' && runMode.prep !== false;
  const modeNow = () => ({ ...runMode, ...(guided() ? { tutorial: true } : {}) });
  /** A run in CREATE. keep: { classId, petId } of the run before (the next run starts on the same class). runOpts: mapMode. */
  const mkRun = (seed, keep = {}) => {
    const classId = keep.classId || 'rogue'; const petId = classId === 'hunter' ? keep.petId || 'ridgewolf' : null;
    try { return R.newRun({ classId, petId, seed, content: CONTENT, profile: profile || undefined, ...modeNow() }); } catch (e) {
      try { return R.newRun({ classId, petId: classId === 'hunter' ? 'ridgewolf' : null, seed, content: CONTENT, profile: profile || undefined, ...modeNow() }); } catch (e2) {
        profile = null; return R.newRun({ classId: 'rogue', seed, content: CONTENT, ...runMode });
      }
    }
  };
  // R7-3 (blind round 7 returning: "the title pre-selects Rogue, not the last hero"): the class of the saved run, else the
  // last one played on this profile (history `last`, written at START_RUN and RESUME_RUN)
  const last0 = pending && pending.state.player ? { classId: pending.state.player.classId, petId: pending.state.player.pet ? pending.state.player.pet.id : null } : (saving && history.last) || {};
  let st = mkRun(seedOpt ?? randomSeed(), C.CLASS[last0.classId] ? last0 : {});
  // Legacy (legacy.md 4.6): what the migration gave back, shown on this page's class select until the first run starts,
  // then never again (stored as shown at once)
  let refund = null;
  if (legacyGate()) {
    try {
      const r0 = JSON.parse((store.get(LEGACY_REFUND_KEY)) || 'null');
      if (r0 && !r0.shown && r0.back > 0) { refund = { back: r0.back, legacy: r0.legacy, hall: !!r0.hall }; store.set(LEGACY_REFUND_KEY, JSON.stringify({ ...r0, shown: true })); }
    } catch { refund = null; }
  }
  // engineLog: the engine actions applied to this run, in order (a test hook: a Node twin replays them, qa/browser)
  // heatUp: uid -> the heat state that raised the item one rarity (heatSteps); nodeHeat: node key -> its entry state
  // R7-6b (draft): tally, what the run did that the hall's suggestion reads (noteTally); suggest, the last run's suggestion for the hall
  const local = { introSeen: new Set(), spoils: null, hold: null, reward: null, fightNo: 0, lastRun: null, runNo: 0, engineLog: [], heatUp: new Map(), nodeHeat: new Map(), lostSeen: new Set(), tally: null, suggest: null };
  const dangerCue = createDangerCue(R); // map nodes autoplay is unlikely to win (ui-2026-11-28, draft)
  const deltaMemo = { of: null, m: new Map() }; // R7-5c: upgradeDelta per state and item uid
  /** A new run on screen: the presentation state and the engine log start afresh. */
  const resetLocal = () => { local.ended = null; local.secondCamp = false; local.introSeen.clear(); local.spoils = null; local.hold = null; local.reward = null; local.engineLog = []; local.heatUp.clear(); local.nodeHeat.clear(); local.lostSeen.clear(); local.bounty = null; local.fightXp = 0; local.tally = null; };

  // ---------------------------------------------------------------- R7-3: the run in progress in storage (draft)
  /**
   * The presentation state a saved run keeps, as plain JSON: the intros read, the map's entry heat, items heat raised, the
   * contracts said lost, the windows on screen (spoils, an unopened chest or the rest screen, a reward's numbers, Gorrak's
   * bounty) and the fight's XP so far. Not kept: the second camp's line (once per profile: it does not show again after a
   * reload), the run end (never saved) and the engine log (a loaded run starts its log with a LOAD entry).
   */
  const snapLocal = () => JSON.parse(JSON.stringify({ introSeen: [...local.introSeen], nodeHeat: [...local.nodeHeat], heatUp: [...local.heatUp], lostSeen: [...local.lostSeen],
    spoils: local.spoils || null, hold: local.hold || null, reward: local.reward || null, bounty: local.bounty || null, fightNo: local.fightNo || 0, fightXp: local.fightXp || 0, tally: local.tally || null }));
  const restoreLocal = (x) => {
    resetLocal();
    if (!x) return;
    const list = (v) => (Array.isArray(v) ? v : []);
    for (const k of list(x.introSeen)) local.introSeen.add(k);
    for (const [k, v] of list(x.nodeHeat)) local.nodeHeat.set(k, v);
    for (const [k, v] of list(x.heatUp)) local.heatUp.set(k, v);
    for (const k of list(x.lostSeen)) local.lostSeen.add(k);
    local.spoils = x.spoils || null; local.hold = x.hold || null; local.reward = x.reward || null; local.bounty = x.bounty || null;
    local.fightNo = x.fightNo || 0; local.fightXp = x.fightXp || 0;
    local.tally = x.tally && typeof x.tally === 'object' ? { stopped: x.tally.stopped || 0, db: x.tally.db || 0, low: typeof x.tally.low === 'number' ? x.tally.low : 1 } : null;
  };
  /**
   * What the title and the welcome say of a run: { classId, petId, className, name (null: the class name, no name of its
   * own), zone (the zone's or the Camp's name; null at the start camp), zoneIdx, level (as shown: the hero level in a Legacy
   * run), fight (a fight is on), legacy, demo }.
   */
  function cardOf(s) {
    const p = s.player; const cls = C.CLASS[p.classId]; const z = s.zone;
    const camp = !!(z && (z.camp || z.z > C.ZONE_COUNT));
    const zone = !z || s.phase === 'PREP' ? null : camp ? (CONTENT.camp && CONTENT.camp.name) || 'the camp' : (zoneContent(z.z) || {}).name || `Zone ${z.z}`;
    const named = p.name && p.name.toLowerCase() !== cls.name.toLowerCase() ? p.name : null;
    return { classId: p.classId, petId: p.pet ? p.pet.id : null, className: cls.name, name: named, zone, zoneIdx: z ? (camp ? C.ZONE_COUNT + 1 : z.z) : 0,
      level: s.legacy && p.heroLevel != null ? p.heroLevel : p.level, fight: !!(s.fight && !s.fight.over), legacy: !!s.legacy, demo: !!s.demo };
  }
  /** The saved record read back (run-save.js unpackRun); one that cannot be loaded is removed and noted for the title. */
  function readSaved() {
    const raw = store.get(runKey());
    if (!raw) return null;
    const r = unpackRun(raw, { R, content: CONTENT });
    // a run of another rule set (a demo run in a page without the demo, a Legacy run without Legacy) is not this page's
    if (r.ok && (!!r.state.demo !== !!C.GATES.demo || !!r.state.legacy !== !!C.GATES.legacy)) Object.assign(r, { ok: false, why: 'old', detail: 'another rule set' });
    if (!r.ok) { store.remove(runKey()); savedNote = { why: r.why, text: r.why === 'old' ? TXT.RESUME_TEXT.old : TXT.RESUME_TEXT.bad, detail: r.detail }; console.info(`[save] saved run cleared: ${r.detail}`); }
    return r;
  }
  /**
   * Save the run in progress after a step (a run's every phase from START_RUN to its end), clear it once the run has ended
   * (the summary: the run end's profile is stored, D175), and leave a run that waits on the title alone. A write the storage
   * refuses (full, blocked) removes the older record, so a reload never brings back an earlier moment of the run.
   */
  function saveRun() {
    if (!saving) return;
    if (st.phase === 'CREATE') return;
    if (!inRun(st)) { store.remove(runKey()); return; }
    let ok = false;
    try { ok = store.set(runKey(), packRun({ R, state: st, local: snapLocal(), content: CONTENT, build: globalThis.__BUILD__ || null, at: Date.now() })); } catch { ok = false; }
    if (!ok) { store.remove(runKey()); if (canStore && !local.saveFailed) local.saveFailed = 'new'; }
  }
  /** The welcome of a run started or continued after earlier play (the `welcome` event; once a page). */
  function welcomeOf(s, how) {
    welcomeDue = false;
    const hv = s.legacy && R.heroView ? R.heroView(s) : null;
    const since = hv && hv.since ? { levels: hv.since.levels, maxHp: hv.since.maxHp, spells: hv.since.spells.map((id) => actionName(id)).filter(Boolean) } : null;
    return { t: 'welcome', how, card: cardOf(s), since };
  }
  /** The last hero played (the title pre-selects it) and when (a later page's return), in the run log. */
  const noteLast = (s) => { if (!saving || !s.player) return; history.last = { classId: s.player.classId, petId: s.player.pet ? s.player.pet.id : null }; history.played = Date.now(); saveHistory(history); };

  // ---------------------------------------------------------------- static data for the UI
  const treeId = (cls, i) => C.CLASS[cls].trees[i].toLowerCase().replace(/\W+/g, '');
  const data = {
    classes: Object.fromEntries(Object.keys(C.CLASS).map((id) => {
      const c = C.CLASS[id]; const ui = TXT.CLASS_UI[id] || {};
      return [id, { id, name: c.name, resource: c.resource, primary: c.primary.toLowerCase(), color: ui.color, role: ui.role,
        blurb: (CONTENT.classes && CONTENT.classes[id] && CONTENT.classes[id].text) || ui.blurb,
        basic: { name: c.basic.name, school: c.basic.school }, trees: c.trees.map((n, i) => [treeId(id, i), n]) }];
    })),
    spells: Object.fromEntries(Object.values(C.SPELL).map((s) => [s.id, {
      id: s.id, cls: s.cls, name: s.name, lvl: s.lvl, cd: s.cd || 0, tags: s.tags || [], school: s.school, target: s.target, raw: s,
      cost: s.cost ? [RES_LETTER[C.CLASS[s.cls].resource], s.cost] : null, text: TXT.spellText(s.id, CONTENT, s),
      fx: { meta: s.source === 'meta', talent: s.source === 'talent' },
    }])),
    talents: Object.fromEntries(Object.values(C.TALENT).map((t) => [t.id, { id: t.id, tree: treeId(t.cls, t.tree), tier: t.tier, name: t.name, ranks: t.ranks, spell: t.spell || null, text: TXT.talentText(t.id, CONTENT) }])),
    // the demo (demo.md 4.1): a companion that needs an unlock the demo hall does not sell (Stormhawk) is not listed
    pets: Object.fromEntries(Object.values(C.PET).filter((p) => !(C.GATES.demo && p.meta && !C.DEMO_HALL.includes(p.meta))).map((p) => [p.id, { id: p.id, name: p.name, text: TXT.petText(p.id, CONTENT), meta: p.meta || null, locked: !!p.meta && !(profile && profile.unlocks && profile.unlocks[p.meta]) }])),
    // heal: it restores health (the low-health potion hint, hud.js)
    // R5-2b B1 (draft): Stillchime's text from the hall's numbers (chime: rung, not used up; keep: never sold or dropped)
    consumables: Object.fromEntries(Object.values(C.CONSUMABLE).map((c) => [c.id, { id: c.id, name: c.name, use: USE_MAP[c.use] || 'both', stack: c.stack, mana: !!c.mana, heal: !!c.heal,
      text: c.chime ? TXT.chimeText(hallDemoData(C)) : TXT.consumableText(c.id, CONTENT, c), ...(c.chime ? { chime: true, keep: !!c.keep } : {}) }])),
    // names and texts from the UI table; buff or debuff from the engine's DEBUFFS list (rules 7.4). The combat v2 enemy
    // statuses OFF_BALANCE, SAPPED and TRAP never land on the player, so DEBUFFS (what dispersal removes) leaves them out;
    // on an enemy they work against it and show as debuffs (STATUS_INFO.v2).
    statuses: Object.fromEntries(Object.entries(TXT.STATUS_INFO).map(([id, x]) => [id, { ...x, debuff: C.DEBUFFS ? C.DEBUFFS.includes(id) || !!x.v2Debuff : x.debuff }])),
    boons: Object.fromEntries(Object.values(C.BOON).map((b) => [b.id, { id: b.id, name: b.name, text: TXT.boonText(b.id, CONTENT) }])),
    slots: C.SLOT_IDS, zones: CONTENT.zones, camp: CONTENT.camp,
    content: { texts: CONTENT.texts || {}, quests: Object.fromEntries(Object.entries(CONTENT.quests || {}).map(([id, q]) => [id, { title: q.title, objective: q.objective }])) }, // art A4: each quest's objective (its icon, Lantern)
    zone1Name: (CONTENT.zones && CONTENT.zones[0] && CONTENT.zones[0].name) || null, // the start camp's heading (D152: a first run has no board to name it) // texts.families, .prep, .contracts: the contract and start-camp words (ui-text.js)
    nodeTime: Object.fromEntries(Object.values(C.NODE_TYPE).map((t) => [t.id, t.time])),
    boss: { name: C.BOSS_TEXT.name, intro: (CONTENT.camp && CONTENT.camp.bossText) || '' },
    rules: rulesTable(C),
    // M3 onboarding (m3-onboarding.md 2.4-4.3; onboarding.js): the content's lines (src/content/tutorial.js) and the numbers
    // their placeholders and the hint rules name, from C (never typed into a line)
    tutorial: CONTENT.tutorial ? {
      table: CONTENT.tutorial,
      num: { deathblowTurn: C.SIGNATURE_TURN, bellTolls: C.BELL_CHANNEL_TIME, offbalPct: Math.round((C.OFFBAL_TAKEN || 0) * 100), rescueTolls: C.ONB_RESCUE_TOLLS,
        satchelPotions: C.META.satchel ? C.META.satchel.potions : null, satchelPrice: C.META.satchel ? C.META.satchel.cost || null : null },
      rules: { hintMinMs: C.ONB_HINT_MIN_MS, hintShows: C.ONB_HINT_SHOWS, hintsPerFight: C.ONB_HINTS_PER_FIGHT, queueMax: C.ONB_QUEUE_MAX, potionHp: C.ONB_POTION_HP, fleeHp: C.ONB_FLEE_HP,
        autoplayAfter: C.ONB_AUTOPLAY_AFTER, maxChars: C.ONB_HINT_MAX_CHARS, talentFirst: C.TALENT_FIRST_LEVEL || 10, priority: C.ONB_BEAT_PRIORITY },
    } : null,
    meta: metaData(C),
    v2: v2Data(C),
    dev: devData(C),
    // the demo (demo.md 1-4; engine-api.md 16): null in the full game. build: the demo build (DEMO_BUILD; ?demo=1 gives a
    // team build the rules only); lastZone, heroMax (HERO_MAX_DEMO), hallSize; zones: the names of zones 1 to lastZone and
    // of every zone (the full-game line); canSave: storage works in this page (demo.md 2.4)
    demo: C.GATES.demo ? {
      build: DEMO_BUILD, lastZone: C.DEMO_LAST_ZONE, heroMax: C.HERO_MAX_DEMO, hallSize: (R.demoHall ? R.demoHall() : C.DEMO_HALL).length, maxWords: C.DEMO_END_MAX_WORDS,
      zones: CONTENT.zones.slice(0, C.DEMO_LAST_ZONE).map((z) => z.name), moreZones: C.ZONE_COUNT - C.DEMO_LAST_ZONE,
      // R5-2b C4 (draft): the zone past the demo's last, named by the finale's epilogue
      nextZone: CONTENT.zones[C.DEMO_LAST_ZONE] ? CONTENT.zones[C.DEMO_LAST_ZONE].name : null,
      camp: (CONTENT.camp && CONTENT.camp.name) || null, boss: C.BOSS_TEXT.name, canSave: store.ok(),
      // R7-7 (draft): what a step onto a Dimmed place costs (a share of maximum health) while R7-8's rule is on (GATES.dimCostDemo,
      // DIM_STEP_HP), else null: the walking stop before a Dimmed place names it
      get dimStep() { return C.GATES.dimCostDemo && typeof C.DIM_STEP_HP === 'number' ? C.DIM_STEP_HP : null; },
    } : null,
  };
  /** A pet that needs a meta unlock (Stormhawk) is locked until the profile owns it; refreshed after every purchase. */
  const refreshPets = () => { for (const pd of Object.values(data.pets)) pd.locked = !!pd.meta && !(profile && (profile.unlocks[pd.meta] || 0) > 0); };
  const consName = (id) => (C.CONSUMABLE[id] ? C.CONSUMABLE[id].name : null);
  // a damage or heal source: a spell, the pet, or a consumable (potions, Spark Flask)
  // (an enemy's DoT carries 'ability@enemyIdx'; talent procs their engine id; both read as names)
  // an enemy's template ability (a wind-up's hit carries its content id) reads as its content name
  const spellName = (id) => actionName(id) || 'an attack';

  // ---------------------------------------------------------------- conversions
  const gearKind = (slot, cls) => (slot === 'weapon' ? { rogue: 'dagger', mage: 'staff', hunter: 'bow' }[cls] : slot === 'offhand' ? { rogue: 'dagger', mage: 'tome', hunter: 'quiver' }[cls] : slot);
  function item(it, cls, extra = {}) {
    if (!it) return null;
    if (it.kind === 'gear') {
      const s = it.stats || {};
      return { uid: it.uid, kind: 'gear', slot: it.slot, gearKind: gearKind(it.slot, cls), name: it.name, rarity: it.rarity, ilvl: it.ilvl,
        stats: { sta: s.STA || 0, agi: s.AGI || 0, int: s.INT || 0, spi: s.SPI || 0, power: it.power || 0, crit: it.crit || 0, armor: (it.armor || 0) + (it.bonusArmor || 0), wd: it.wd || 0 },
        effectText: it.effect ? TXT.UNIQUE_EFFECT_TEXT[it.effect] || null : null, unique: !!it.unique, heatUp: local.heatUp.get(it.uid) || null, _raw: it, ...extra };
    }
    if (it.kind === 'cons') { const c = C.CONSUMABLE[it.id] || { name: it.id, stack: 5 }; return { uid: it.uid, kind: 'consumable', id: it.id, name: c.name, rarity: it.id === 'ember_of_return' ? 'rare' : 'common', count: it.qty, stack: c.stack, use: USE_MAP[c.use] || 'both', _raw: it, ...extra }; }
    return { uid: it.uid, kind: 'junk', id: 'junk', name: it.name, rarity: 'junk', count: it.qty || 1, stack: 10, _raw: it, ...extra };
  }
  /**
   * Junk loot rows (2026-11-20 junk task, s0426): the same junk that came in separate pieces shows as one row with a count.
   * Pending (waiting in the loot window) and already-taken rows stay apart. `uids` lists the engine items behind the row;
   * LOOT_TAKE and LOOT_DROP act on each of them. The engine's loot window is not changed.
   */
  function stackJunk(list) {
    const out = []; const at = new Map();
    for (const it of list) {
      if (it.kind !== 'junk') { out.push(it); continue; }
      const k = [it.name, it._raw && it._raw.level, !!it.pending, !!it.inBag].join('|');
      if (!at.has(k)) { at.set(k, out.length); out.push({ ...it, uids: [it.uid] }); continue; }
      const m = out[at.get(k)]; m.count += it.count; m.uids.push(it.uid);
    }
    return out;
  }
  /**
   * Statuses for the view, from the engine's status objects (engine-api.md 6: { id, dur, stacks, value, tick, amount, src }).
   * value: the status's number (a WARD's absorb left: its `amount`); tick: damage per tick (per stack for POISON);
   * amount: heal per tick of HOT; full: the duration it was applied with (DoTs); max: stack cap; srcName: what applied it.
   * An enemy's shield is a WARD; an enraged enemy (template ability, rules 12.4) gets ENRAGED with its damage bonus.
   */
  const statuses = (list, f, shield = 0, enraged = 0) => {
    const out = (list || []).map((x) => ({ id: x.id, rounds: x.dur == null ? 99 : x.dur, full: x.full || null, stacks: x.stacks || 1,
      value: x.id === 'WARD' ? x.amount || 0 : x.value || 0, tick: x.tick || 0, amount: x.amount || 0, max: x.max || x.maxStacks || null,
      canCrit: !!x.canCrit, focus: x.focus || 0, srcName: statusSource(x, f),
      // combat v2: a laid trap's spring turn and stun (TRAP), engine-api.md 6
      ...(x.id === 'TRAP' ? { turn: x.turn ?? null, stun: x.stun ?? null } : {}),
      // M2b v13 (engine-api.md 6): EMPOWERED's stacks and value from Deathblows (shown apart: "+100 % (Deathblow)"); MAIMED's
      // Deathblow by name (srcName is the enemy that landed it)
      ...(x.id === 'EMPOWERED' ? { deathblows: x.deathblows || 0, deathblowValue: x.deathblowValue || 0 } : {}),
      // R5-2b item 0 (D193, draft): a STAGGERED held at the engine's STAGGER_CAP says so ("at most -60 %")
      ...(x.id === 'STAGGERED' && x.cap ? { cap: x.cap } : {}),
      // R7-7 (draft): STAGGERED's stacks from stopped Deathblows (the finale's first Deathblow is the player's until one is stopped or lands)
      ...(x.id === 'STAGGERED' && x.deathblows ? { deathblows: x.deathblows } : {}),
      // R5-2 D2 (draft): in a danger demo fight (the engine fight's `danger`) MAIMED is said plainly ("your healing is halved")
      ...(x.id === 'MAIMED' ? { ability: x.name || null, ...(f && f.danger ? { plain: true } : {}) } : {}) }));
    if (shield > 0 && !out.some((x) => x.id === 'WARD')) out.push({ id: 'WARD', rounds: 99, stacks: 1, value: shield, amount: shield, srcName: null });
    if (enraged > 0) out.push({ id: 'ENRAGED', rounds: 99, stacks: 1, value: enraged, srcName: null });
    return out;
  };
  /** Name of an enemy action (archetype action or template ability) from its id; never the id (actionName). */
  const abilityName = (id) => actionName(id) || 'an attack';
  /** What applied a status: a spell, a talent, equipment, or an enemy's action ('ability@enemyIdx'); null when unknown. */
  function statusSource(x, f) {
    const src = x.src; const foe = (i) => (f && f.enemies[i]) || null;
    if (typeof src === 'string' && src.includes('@')) { const [id, idx] = src.split('@'); const e = foe(Number(idx)); return `${abilityName(id)}${e ? ` (${e.name})` : ''}`; }
    if (src && C.SPELL[src]) return C.SPELL[src].name;
    if (src && SRC_TALENT[src] && C.TALENT[SRC_TALENT[src]]) return C.TALENT[SRC_TALENT[src]].name;
    if (src === 'unique') return 'your equipment';
    if (typeof x.by === 'number' && foe(x.by)) return foe(x.by).name;
    return null;
  }

  // ---------------------------------------------------------------- DoT preview (engine-api.md 6.1; owner 2026-11-11 08:11)
  /** R.pendingTicks of a state, computed once per state (the view asks for each unit). */
  const ticks = { of: null, list: null };
  function ticksOf(s) {
    if (ticks.of !== s) {
      ticks.of = s; ticks.list = null;
      if (s.fight && !s.fight.over && R.pendingTicks) { try { ticks.list = R.pendingTicks(s); } catch { ticks.list = null; } }
    }
    return ticks.list;
  }
  /**
   * A tick's source for the tooltip: the spell or ability by name with its stacks ("Poison ×3"), an enemy's DoT with the
   * enemy ("Rend (Cutpurse)"). st: the unit's statuses.
   */
  function tickName(spell, f, st) {
    const nm = spell === 'poison' ? 'Poison' : actionName(spell) || 'A wound';
    const at = typeof spell === 'string' ? spell.indexOf('@') : -1;
    const e = at >= 0 && f ? f.enemies[Number(spell.slice(at + 1))] : null;
    const x = (st || []).find((y) => (spell === 'poison' ? y.id === 'POISON' : y.src === spell) && (y.stacks || 1) > 1);
    return `${nm}${x ? ` ×${x.stacks}` : ''}${e ? ` (${e.name})` : ''}`;
  }
  /**
   * What the ticks at the end of this round do to a unit if nothing else happens first (R.pendingTicks), or null when they
   * take no HP and absorb nothing: { amount (damage after absorbs), loss (the HP it ends lower: hp - hpAfter, all of it when
   * lethal), hpAfter, heal, absorbed, lethal, resurrect (the engine's source a lethal tick would use), ticks: [{ name, amount,
   * absorbed, immune, sidestep, crit }], crit: { amount, loss, lethal } (every tick that can crit crits) | null }. The HUD
   * marks `loss` as the hatched end of the HP bar, a skull when lethal.
   */
  function dotOf(s, u) {
    const list = ticksOf(s); const x = list && list.find((t) => t.u === u);
    if (!x || (!x.amount && !x.absorbed && !x.lethal)) return null;
    const lossOf = (y) => Math.max(0, x.hp - (y.lethal ? 0 : y.hpAfter));
    return { amount: x.amount, loss: lossOf(x), hpAfter: x.hpAfter, heal: x.heal, absorbed: x.absorbed, lethal: x.lethal, resurrect: x.resurrect || null,
      ticks: x.ticks.map((t) => ({ name: tickName(t.spell, s.fight, u === 'player' ? s.fight.p.st : u === 'pet' ? s.fight.pet.st : s.fight.enemies[u].st), amount: t.amount, absorbed: t.absorbed, immune: !!t.immune, sidestep: !!t.sidestep })),
      crit: x.crit ? { amount: x.crit.amount, loss: lossOf(x.crit), lethal: x.crit.lethal } : null };
  }

  function convPlayer(s) {
    const p = s.player; const d = p.d; const f = s.fight; const cls = C.CLASS[p.classId];
    const kind = cls.resource;
    const res = kind === 'mana' ? { kind, cur: p.mana, max: d.maxMana } : { kind, cur: f ? f.p[kind] : 100, max: f ? f.p[`${kind}Max`] : 100 };
    const spent = {};
    for (const [id, r] of Object.entries(p.talents || {})) { const t = C.TALENT[id]; if (t) { const k = treeId(t.cls, t.tree); spent[k] = (spent[k] || 0) + r; } }
    const bag = (p.bag || []).map((it) => item(it, p.classId));
    while (bag.length < R.bagCapacity(s)) bag.push(null);
    const boons = Object.entries(p.buffs || {}).filter(([, b]) => b && b.left > 0).map(([id, b]) => ({ id, name: id === 'elixir' ? 'Elixir of Ferocity' : (C.BOON[id] || {}).name || id, nodesLeft: b.left }));
    // Resurrect charges (rules 9, M2 v3) from the engine: `resurrect` = what a death would use now, in order (in the
    // end-boss fight without Second Breath); `resurrectHeld` = the charges held; `resurrectBoss` = what works at the boss.
    const rc = R.resurrectCharges(s);
    const resurrect = rc.now.map((x) => RES_KEY[x] || x);
    const resurrectHeld = { boon: rc.boon, meta: rc.secondBreath, ember: rc.ember };
    const resurrectBoss = rc.boss.map((x) => RES_KEY[x] || x);
    const hv = s.legacy && R.heroView ? R.heroView(s) : null; // Legacy run: the HUD's level and XP bar (UI need 2)
    return {
      name: p.name, classId: p.classId, className: cls.name, petId: p.pet ? p.pet.id : null,
      level: p.level, xp: p.xp, xpToNext: hv ? hv.xpToNext : R.xpToNext(p.level), rested: p.rested || 0, hp: p.hp, maxHp: d.maxHp,
      // Legacy (engine-api.md 15.4): the hero's level 1-25 (level stays the engine's, for the colours); null outside one
      heroLevel: hv ? hv.level : null, heroMax: hv ? !!hv.atMax : false, heroCap: hv && hv.cap ? hv.cap : null, // demo.md 3.1: 'demo' at the demo's cap
      res, cp: f ? f.p.cp || 0 : 0, cpMax: C.CP_MAX,
      stats: { sta: d.STA, agi: d.AGI, int: d.INT, spi: d.SPI, power: Math.round(d.power), crit: d.crit, critMult: d.critMult, dodge: d.dodge, armor: Math.round(d.armor), wd: d.wd },
      gold: p.gold, equip: Object.fromEntries(Object.entries(p.equipped).map(([k, it]) => [k, item(it, p.classId)])), bag,
      spells: (p.spellOrder || Object.keys(p.spells)).map((id) => ({ id, tl: p.spells[id].tl, rank: p.spells[id].rank })),
      bar: [...p.bar], itemBar: [...p.itemBar], talents: { ...p.talents }, talentPoints: R.talentPointsFree(s), talentSpent: spent,
      ...(p.hush !== undefined ? { hush: p.hush } : {}), // R5-2b B1 (draft): Stillchime's rings left in this zone (the demo hall)
      ...(s.bearing ? { bearing: s.bearing } : {}), // R5-2b B3 (draft): the run's Bearing (Style Token)
      statuses: f ? statuses(f.p.st, f) : [], boons, resurrect, resurrectHeld, resurrectBoss, dot: f ? dotOf(s, 'player') : null,
      pet: p.pet ? { id: p.pet.id, name: C.PET[p.pet.id].name, hp: p.pet.hp, maxHp: d.petMaxHp, alive: p.pet.alive, statuses: f && f.pet ? statuses(f.pet.st, f) : [], dot: f && p.pet.alive ? dotOf(s, 'pet') : null } : null,
    };
  }

  function zoneContent(z) { return z >= 1 && z <= C.ZONE_COUNT ? CONTENT.zones[z - 1] : null; }
  /** Trash fights of a dungeon in this run's map (rules 2.4; the expedition map's EXPED_DUNGEON_TRASH_FIGHTS, 1.9.8). */
  function trashOf(s) { return s.mapMode === 'expedition' ? (C.EXPED_DUNGEON_TRASH_FIGHTS ?? C.DUNGEON_TRASH_FIGHTS) : C.DUNGEON_TRASH_FIGHTS; }
  /**
   * Zone danger (rules 7.6): the extra damage of an enemy of this level and variant, from the engine's zoneDanger. In a
   * Legacy run (legacy.md 2.2; engine-2026-11-19 UI need 2) × the zone tier's factor td (mapView.tierDmg, R.zoneTierDmg at
   * the Camp): zoneDanger × tierDmg - 1, which can be 0 or less at the early levels (EARLY_DMG_MULT). Oruvath and his
   * Shards take neither, so no line here is about them.
   */
  const dangerOf = (level, variant, td = 1) => R.zoneDanger(level, variant) * td - 1;
  /**
   * Zone danger of a fight node's enemies, { lo, hi }, or null: the engine's zoneDanger at the levels and variants it
   * builds the fight with (src/engine/nodes.js): quest and grind at cl; the elite at its level, its escort at cl;
   * dungeon trash at its level and the dungeon boss at its own (M2 v4: DUNGEON_DANGER_FRAC of the bonus).
   */
  function nodeDanger(n, td = 1) {
    const foes = n.type === 'quest' || n.type === 'grind' ? [[n.cl, 'normal']]
      : n.type === 'elite' ? [[n.level, 'elite'], ...(n.archetypes && n.archetypes.length > 1 ? [[n.cl, 'normal']] : [])]
        : n.type === 'dungeon' ? [[n.level, 'trash'], [n.bossLevel, 'dboss']] : null;
    if (!foes) return null;
    const d = foes.map(([lv, va]) => dangerOf(lv, va, td));
    return { lo: Math.min(...d), hi: Math.max(...d) };
  }
  function convZone(s) {
    // R7-3: a run that ended at the start camp (Abandon run there, or New run over a run saved there) has no zone: none shown
    // (the summary's view threw here before)
    if (!s.zone) return null;
    const z = s.zone.z;
    if (z > C.ZONE_COUNT || (s.zone && s.zone.camp)) {
      const camp = CONTENT.camp || {};
      // Legacy (legacy.md 2.4): the Camp's level is fixed at the hero's arrival (state.hero.camp); else MAX_LEVEL
      const cl = s.legacy && s.hero && s.hero.camp ? s.hero.camp : C.MAX_LEVEL;
      return { idx: C.ZONE_COUNT + 1, id: 'camp', camp: true, name: camp.name || 'Observatory Steps', hubName: camp.name || 'Observatory Steps', hubText: camp.text, blurb: camp.text, theme: 'observatory',
        band: [cl, cl], exitLevel: cl, travelLevel: null, rows: [], pos: { row: 0, lane: null }, path: [], questsDone: 0, storyDone: false,
        danger: dangerOf(cl, 'normal', R.zoneTierDmg(s)), ...(s.legacy ? { campLevel: cl, tierDmg: R.zoneTierDmg(s) } : {}) };
    }
    const zc = zoneContent(z);
    const mv = R.mapView(s);
    if (mv && mv.mode === 'expedition') return convExpZone(s, z, zc, mv);
    const td = mv && mv.tierDmg != null ? mv.tierDmg : 1; // Legacy (legacy.md 2.2): the zone tier's damage factor
    const rows = mv ? mv.rows.map((row) => row.map((n) => {
      const out = { row: n.r, lane: n.l, type: n.type, cl: n.cl, visited: !!n.done, title: n.title, level: n.level, danger: nodeDanger(n, td),
        heat: n.done ? local.nodeHeat.get(`${z}:${n.r}:${n.l}`) || null : null }; // the state the node was entered in (`node` event)
      if (n.archetypes) { out.archetypes = [...n.archetypes]; out.enemyNames = n.archetypes.map(TXT.humanize); } // one entry per enemy (grind: the first wave)
      // combat v2 (rules 7.14): a dungeon's trash fights and boss, a treasure's guard (archetypes [] when unguarded)
      if (n.fights) out.fights = n.fights.map((x) => [...x]);
      if (n.bossArchetype) out.bossArchetype = n.bossArchetype;
      if (n.type === 'treasure') out.guarded = !!n.guarded;
      if (n.type === 'elite') { out.eliteName = n.name || null; out.rare = n.rare; out.deathblow = n.deathblow ? { ...n.deathblow } : null; } // M2b v13: shown with its name
      if (n.type === 'dungeon') { out.dungeon = n.name; out.bossLevel = n.bossLevel; out.bossDeathblow = n.bossDeathblow ? { ...n.bossDeathblow } : null; out.bossName = zc && CONTENT.enemies[zc.dungeon.boss] ? CONTENT.enemies[zc.dungeon.boss].name : ''; }
      if (n.type === 'quest' && n.title) { const q = Object.values(CONTENT.quests).find((x) => x.title === n.title); if (q) out.giver = q.giver; }
      return out;
    })) : [];
    const path = (s.zone.path || []).map((lane, i) => ({ row: i + 1, lane }));
    const exitLevel = C.ZONE_LEVELS * z; // rules 1.3: a zone's band ends at its exit level
    return { idx: z, id: `z${z}`, camp: false, name: zc ? zc.name : `Zone ${z}`, hubName: zc ? zc.hubName : 'Hub', hubText: zc ? zc.hubText : '', blurb: zc ? zc.theme : '',
      theme: THEMES[z - 1] || 'farmland', band: [exitLevel - C.ZONE_LEVELS + 1, exitLevel], exitLevel, travelLevel: R.travelLevel(s) ?? exitLevel, rows,
      pos: { row: s.zone.pos.r, lane: s.zone.pos.l }, path, questsDone: s.zone.questsDone || 0, storyDone: !!s.zone.storyDone || (s.zone.questsDone || 0) >= C.STORY_QUESTS, story: true, next: mv ? mv.next : [],
      travelTime: travelTime(s), danger: dangerOf(exitLevel, 'normal', td), ...(mv && mv.tierDmg != null ? { tierDmg: mv.tierDmg } : {}) };
  }
  /**
   * An expedition zone (rules 1.9; the default map since D116): the rows view is empty and `exp` is the
   * engine's mapView (engine-api.md 10.3) with each node's entry heat state when it was visited (`node` event).
   */
  function convExpZone(s, z, zc, mv) {
    // Legacy (legacy.md 2.1; engine-api.md 15.2): the zone's levels are its rings' bands (mapView.bands, fixed at arrival)
    const lb = s.legacy && mv.bands && mv.bands.length ? [Math.min(...mv.bands.map((b) => b[0])), Math.max(...mv.bands.map((b) => b[1]))] : null;
    const exitLevel = lb ? lb[1] : C.ZONE_LEVELS * z;
    const nodes = mv.nodes.map((n) => ({ ...n, heat: n.done ? local.nodeHeat.get(`${z}:#${n.id}`) || null : null }));
    // R7-2 items 6, 8 and 11 (draft): whether the zone story pays in this run (R.storyChain), and the zone's goal (R.zoneGoalView)
    const story = R.storyChain ? R.storyChain(s) : false;
    return { idx: z, id: `z${z}`, camp: false, name: zc ? zc.name : mv.name || `Zone ${z}`, hubName: zc ? zc.hubName : 'Hub', hubText: zc ? zc.hubText : '', blurb: zc ? zc.theme : '',
      theme: THEMES[z - 1] || 'farmland', band: lb || [exitLevel - C.ZONE_LEVELS + 1, exitLevel], exitLevel, travelLevel: null, rows: [], pos: { row: 0, lane: null }, path: [],
      questsDone: s.zone.questsDone || 0, storyDone: !!s.zone.storyDone || (story && (s.zone.questsDone || 0) >= C.STORY_QUESTS), story, goal: R.zoneGoalView ? R.zoneGoalView(s) : null, next: [], travelTime: null,
      // Legacy (legacy.md 2.2): zone danger × the zone tier's factor (mapView.tierDmg; absent outside a Legacy run)
      danger: dangerOf(exitLevel, 'normal', mv.tierDmg != null ? mv.tierDmg : 1), ...(mv.tierDmg != null ? { tierDmg: mv.tierDmg } : {}),
      exp: { ...mv, nodes } };
  }
  /** Tolls TRAVEL_ON spends now, from a dry step; null while it is not legal. */
  function travelTime(s) {
    if (s.phase !== 'MAP' || !R.isLegal(s, { type: 'TRAVEL_ON' })) return null;
    try { return R.step(s, { type: 'TRAVEL_ON' }).state.time - s.time; } catch { return null; }
  }

  // The end boss is kind 'boss'; a dungeon boss is kind 'dboss' (both carry boss: true, engine-api.md 6), so the rank
  // reads the kind: a dungeon boss is drawn and framed as itself, not as the end boss.
  const rankOf = (e) => (e.kind === 'boss' ? 'boss' : e.kind === 'shard' ? 'shard' : e.kind || 'normal');
  const NAMED_KIND = new Set(['elite', 'rare', 'boss', 'dboss']); // a named enemy: "Gorrak", not "the Gorrak" (spell tooltips)
  // blind round 2 (tactician s0143, casual s0254, explorer s0167: a target frame kept the last fight's portrait): an
  // expedition node has an id, no row or lane, so every fight of a zone had the same key; the node's id and type now count
  function fightKey(s) { const n = s.node; return `${s.zone ? s.zone.z : 0}:${n ? `${n.id != null ? `n${n.id}:${n.type}` : `${n.r}:${n.l}`}` : `t${s.time}`}:${s.fight ? s.fight.k : 0}:${s.fight ? s.fight.kind : ''}`; }
  const INTENT_LABEL = { curse: 'Curse: you deal less damage', brace: 'Braces: takes less damage', shieldAlly: 'Shields an ally', heal: 'Heals an ally', selfHeal: 'Heals itself',
    selfShield: 'Shields itself', summon: 'Calls for help', cleave: 'Hits you and your pet', rend: 'Hit and bleed', bolster: 'Shields its weakest ally', signal: 'Calls a reinforcement' };
  const SUPPORT = ['selfHeal', 'heal', 'selfShield', 'shieldAlly', 'brace', 'summon', 'bolster', 'signal'];
  /** View target of an intent or track entry: 'player', 'pet', 'both' (all), 'self', 'ally' (an ally's index in allyIdx). */
  const viewTarget = (t) => (t === 'all' ? 'both' : typeof t === 'number' ? 'ally' : t || 'player');
  function convIntent(it, e) {
    if (!it) return null;
    if (it.kind === 'boss') {
      const acts = it.actions || [];
      const lit = acts.find((a) => a.id === 'collapse_litany');
      const tg = it.telegraph || {};
      return { id: 'boss', name: acts.map((a) => a.name).join(' + ') || it.name, target: it.target || 'player', est: it.est || 0, cast: !!it.cast, heavy: !!it.heavy,
        channel: lit && lit.step ? [lit.step, 2] : null, label: lit && lit.step === 2 ? 'Resolves this round' : null,
        next: tg.crushNextRound ? 'Gravity Crush next round' : null, school: 'shadow', telegraph: tg, interrupted: !!it.interrupted, turn: it.turn ?? null };
    }
    const tgt = viewTarget(it.target);
    const none = it.kind === 'none';
    return { id: none ? (it.name === 'Unaware' ? 'unaware' : 'none') : it.id, name: it.name, kind: it.kind, target: none ? 'none' : tgt, allyIdx: typeof it.target === 'number' ? it.target : null,
      est: none ? 0 : it.est || 0, cast: !!it.cast, heavy: !!it.heavy, school: it.school || 'phys', hits: it.hits || 1, label: INTENT_LABEL[it.kind] || null,
      interrupted: !!(it.interrupted || it.skipped), turn: it.turn ?? null, scripted: !!it.scripted,
      selfHeal: it.kind === 'selfHeal', mend: it.kind === 'heal', shield: it.kind === 'selfShield', brace: it.kind === 'brace', curse: it.kind === 'curse',
      bolster: it.kind === 'bolster', signal: it.kind === 'signal', summon: it.kind === 'summon', shieldAlly: it.kind === 'shieldAlly',
      support: SUPPORT.includes(it.kind),
      // combat v2.1 (rules 7.12): this round's action is a wind-up; M2b v13: a Deathblow, a first meeting's wind-up
      windup: !!it.windup, deathblow: !!it.deathblow, firstMeet: !!it.firstMeet,
      // combat v2 (engine-api.md 6): control cancelled this turn's action, or the entry could not be played; combat v2.1:
      // `windup` on either when the action that did not happen was a wind-up
      cancelled: it.cancelled ? { by: it.cancelled.by, id: it.cancelled.id, name: it.cancelled.name, cast: !!it.cancelled.cast, heavy: !!it.cancelled.heavy, windup: !!it.cancelled.windup } : null,
      replaced: it.replaced ? { id: it.replaced.id, name: it.replaced.name, reason: it.replaced.reason, windup: !!it.replaced.windup } : null };
  }

  // ---------------------------------------------------------------- combat v2: intent track, roles (docs/specs/combat-v2.md 3, 4, 10)
  /** Control statuses that cancel an enemy's now-entry (engine-api.md 6: intent.cancelled.by); HEXED and SAPPED break on damage. */
  const CONTROL = ['STUN', 'FROZEN', 'HEXED', 'SAPPED'];
  /** Track kinds that cost the target HP (track.js DAMAGING): their estimate has a worst roll (R4-2). */
  const DMG_KINDS = new Set(['hit', 'rend', 'cleave']);
  const BREAKS = new Set(['HEXED', 'SAPPED']);
  /**
   * An enemy's intent track for the view (rules 7.11), oldest first, or null (no track: dead, an older engine, the mock).
   * Entry: { turn, round, id, name, kind, cast, heavy, scripted, signature, school, hits, target, allyIdx, est, support,
   * now, cancel, replaced, boss }. round: the fight round the entry plays in (its turn0 + turn - 1). now: the entry it plays
   * this round (its current turn; none in the engage round or before an add's turn 1); it shows the intent as it will be
   * played (a replaced entry shows the basic attack and why). signature: a template ability on a scripted turn (rules 7.12).
   * cancel { by, offBalance, breaks, done }: the engine's prediction on the entry (D52, engine-api.md 6: the now-entry
   * that control cancelled, a later entry a control status still covers, the turns a laid trap's STUN covers). Without it
   * (the mock engine) it is inferred: the now-entry from intent.cancelled, later entries from the control status's rounds
   * left (rules 7.4: a status with n rounds left is on at the start of the next n - 1 rounds), the trap from TRAP.turn.
   * breaks: SAPPED and HEXED end on any damage. offBalance: the cancelled entry is a heavy or a cast (rules 7.13). thaw (R7-2
   * item 1, draft): a FROZEN cancel the hero's own Thawfire can end (the spell's id, 'ember_bolt').
   * The end boss's entries (rules 10.3) carry boss { actions, brand, shards, ifPhase, alt }.
   * Combat v2.1 (rules 7.12): windup = the entry is a wind-up (the engine's flag, set from the round it enters the track;
   * a replaced now-entry keeps it: the wind-up that did not happen); heavy and cast are the ability's own flags (a wind-up
   * always has cast). cancel.stagger: the predicted cancel answers the wind-up (D52: the engine's `stagger`).
   */
  function convTrack(e, f, danger = false) {
    if (!e.alive || !Array.isArray(e.track) || !e.track.length) return null;
    const T = e.turn || 0; // 0 before its turn 1: every entry is still to come
    const ctl = CONTROL.map((id) => (e.st || []).find((x) => x.id === id)).find(Boolean);
    const trap = (e.st || []).find((x) => x.id === 'TRAP');
    const it = e.intent || {};
    return e.track.map((x) => {
      const round = (e.turn0 || 1) + x.turn - 1;
      const now = T >= 1 && x.turn === T;
      if (e.kind === 'boss' || x.actions) {
        const acts = x.actions || [];
        const anyAll = acts.some((a) => a.target === 'all');
        return { turn: x.turn, round, id: 'boss', name: acts.map((a) => a.name).join(' + ') || e.name, kind: 'boss', cast: !!x.cast, heavy: !!x.heavy, scripted: false,
          signature: false, school: 'shadow', hits: 1, target: anyAll ? 'both' : viewTarget(x.target), allyIdx: null, est: x.est || 0, support: false, now,
          cancel: null, replaced: null, boss: { actions: acts.map((a) => ({ id: a.id, name: a.name, est: a.est || 0, cast: !!a.cast, heavy: !!a.heavy, target: viewTarget(a.target) })),
            brand: !!x.brand, shards: !!x.shards, ifPhase: x.ifPhase ?? null, alt: x.alt ? x.alt.map((a) => a.name) : null } };
      }
      let src = x;
      let replaced = null;
      if (now && it.replaced && !it.cancelled) { src = it; replaced = { from: it.replaced.name, reason: it.replaced.reason }; }
      let cancel = null;
      const wu = !!x.windup;
      if ('cancel' in x) { // D52: the engine predicts it
        // R7-2 item 1 (draft): `thaw`, a freeze the hero's own Thawfire can end (the spell's id)
        if (x.cancel) cancel = { by: x.cancel.by, offBalance: !!x.cancel.offBalance, breaks: !!x.cancel.breaks, stagger: !!x.cancel.stagger, ...(x.cancel.done ? { done: true } : {}), ...(x.cancel.thaw ? { thaw: x.cancel.thaw } : {}) };
      } else if (now && it.cancelled) cancel = { by: it.cancelled.by, offBalance: !!(it.cancelled.cast || it.cancelled.heavy), breaks: false, stagger: wu, done: true };
      else if (trap && trap.turn === x.turn && x.turn >= T) cancel = { by: 'TRAP', offBalance: !!(x.cast || x.heavy), breaks: false, stagger: wu };
      else if (ctl && ctl.dur != null && x.turn >= Math.max(1, T) && x.turn - Math.max(1, T) < ctl.dur - (T >= 1 ? 0 : 1)) cancel = { by: ctl.id, offBalance: !!(x.cast || x.heavy), breaks: BREAKS.has(ctl.id), stagger: wu };
      const sig = !!(x.scripted && CONTENT.abilities && CONTENT.abilities[x.id]);
      // what it shows: the intent as it will be played for the now-entry (target and estimate of this round), the entry
      // itself otherwise and for a cancelled now-entry (the action that will not happen, struck through)
      const live = now && !cancel;
      let tg = live && it.target != null ? it.target : x.target;
      if (tg === e.idx) tg = 'self'; // Mend or Bolster on the weakest ally when that is itself
      return { turn: x.turn, round, id: src.id, name: src.name, kind: src.kind, cast: !!src.cast, heavy: !!src.heavy, scripted: !!x.scripted, signature: sig,
        school: src.school || 'phys', hits: src.hits || 1, target: viewTarget(tg), allyIdx: typeof tg === 'number' ? tg : null,
        est: (live ? it.est : x.est) || 0, support: SUPPORT.includes(src.kind), now, cancel, replaced, boss: null,
        // R4-2 (draft): the estimate's worst rolls (R.hitWorst): `crit` for the lethal forecast's "up to N on a crit"
        ...(R.hitWorst && DMG_KINDS.has(src.kind) && ((live ? it.est : x.est) || 0) > 0 ? { crit: R.hitWorst((live ? it.est : x.est) || 0, src.hits || 1).crit } : {}),
        // combat v2.1: the wind-up flag, and the wind-up's own name and heavy flag when the shown action replaced it
        windup: wu, ...(wu && src !== x ? { windupOf: { id: x.id, name: x.name, heavy: !!x.heavy } } : {}),
        // M2b v13 (rules 7.12): the entry is a Deathblow (its est includes DEATHBLOW_MULT), or a first meeting's wind-up
        deathblow: !!x.deathblow, firstMeet: !!x.firstMeet,
        // R5-2 D1 (draft): a wind-up's badge word (R.windupWord: 'deathblow', 'heavy', 'hex', 'heal', 'shield'; 'windup' in the
        // full game), and a returning Deathblow (A2)
        ...(wu && R.windupWord ? { word: R.windupWord(x, danger) } : {}), ...(x.repeat ? { repeat: true } : {}) };
    });
  }
  /**
   * An enemy's role (combat v2, rules 7.12) for the badge: { id: archetype, ward (a guardian: its ward's index), guardedBy
   * (the guardians whose ward it is), bloodlust (a beast: min(BLOODLUST_MAX, BLOODLUST_STEP × turns acted), engine-api.md 6),
   * lookout (a skulker whose track holds Signal: the round it signals) }; null for the end boss and Shards.
   */
  function convRole(e, f, track) {
    if (!e.arch || !C.ARCHETYPE || !C.ARCHETYPE[e.arch]) return null;
    const r = { id: e.arch, ward: null, guardedBy: [], bloodlust: null, lookout: null };
    const live = (i) => i != null && f.enemies[i] && f.enemies[i].alive;
    if (e.arch === 'guardian' && live(e.ward)) r.ward = e.ward;
    r.guardedBy = f.enemies.filter((g) => g.alive && g.arch === 'guardian' && g.ward === e.idx && g.idx !== e.idx).map((g) => g.idx);
    if (e.arch === 'beast' && C.BLOODLUST_STEP != null) r.bloodlust = Math.min(C.BLOODLUST_MAX, C.BLOODLUST_STEP * (e.acted || 0));
    const sig = (track || []).find((x) => x.kind === 'signal' && !x.cancel);
    if (sig) r.lookout = sig.round;
    return r;
  }
  /** Living Dimming Shards and the Linked damage reduction they give the boss now (rules 10.2), or null. */
  function linkedOf(f) {
    if (!f.boss) return null;
    const n = f.enemies.filter((e) => e.alive && e.kind === 'shard').length;
    return { shards: n, dr: data.rules.linkDr[Math.min(n, data.rules.linkDr.length - 1)] };
  }
  function convFight(s) {
    const f = s.fight; if (!f) return null;
    const key = fightKey(s);
    // R5-2 A and D (draft): a danger demo run (R.dangerDemo): the wind-ups' words and the plain Maimed lines
    const danger = !!(R.dangerDemo && R.dangerDemo(s));
    const enemies = f.enemies.map((e) => {
      const track = convTrack(e, f, danger);
      let ob = null;
      if (e.alive && R.offBalance) { try { ob = R.offBalance(s, e.idx); } catch { ob = null; } }
      return { idx: e.idx, uid: `${key}:${e.idx}`, tplId: e.tid, name: e.name, level: e.level, rank: rankOf(e), arch: e.arch || (e.kind === 'boss' ? 'boss' : 'shard'),
        hp: e.hp, maxHp: e.maxHp, alive: e.alive, statuses: statuses(e.st, f, e.shield, e.enraged), intent: e.alive ? convIntent(e.intent, e) : null,
        track, role: e.alive ? convRole(e, f, track) : null, offBalance: ob ? { status: ob.status, taken: ob.taken, crit: ob.crit, rounds: ob.rounds, shield: ob.shield || 0, absorbs: !!ob.absorbs, bigHit: ob.bigHit !== false } : null,
        ccImmune: !!e.ccImmune, firstMeet: !!e.firstMeet, lead: !!e.lead, turn: e.turn || 0, added: !!(e.summoned || e.noReward || (e.unscripted && e.kind !== 'boss' && e.kind !== 'shard')),
        // R5-2b C (draft): the content template's `look`, the template whose figure stands in for it (looks.js foeLook)
        ...(e.tid && CONTENT.enemies[e.tid] && CONTENT.enemies[e.tid].look ? { look: CONTENT.enemies[e.tid].look } : {}),
        dot: e.alive ? dotOf(s, e.idx) : null }; // the DoT preview (engine-api.md 6.1)
    });
    const cds = {};
    for (const [id, ready] of Object.entries(f.p.cds || {})) { const left = ready - f.round; if (left > 0) cds[id] = left; }
    const firstAlive = enemies.find((e) => e.alive);
    const bossE = f.enemies.find((e) => e.kind === 'boss');
    const n = s.node;
    let title = ''; let fights = 1;
    if (n && n.type === 'dungeon') { fights = trashOf(s) + 1; title = (zoneContent(s.zone.z) || { dungeon: { name: 'Dungeon' } }).dungeon.name; }
    if (n && n.type === 'grind') { fights = n.planned || 1; title = `Wave ${(n.wavesDone || 0) + 1} of ${n.planned}`; }
    if (n && n.type === 'finale' && f.enemies[0]) title = f.enemies[0].name; // R5-2b C (draft): the demo's finale, by its boss
    return { round: f.round, enemies, target: f.p.target != null && enemies[f.p.target] && enemies[f.p.target].alive ? f.p.target : firstAlive ? firstAlive.idx : 0,
      thaw: R.rotationDemo(s) || (s.meta && s.meta.lesson && s.player.classId === 'mage') ? (s.meta && s.meta.lesson ? C.LESSON_MAGE_THAW : C.THAW_BASE) : null, // R6-2 (draft): Ember Bolt's Thawfire share for the bar's chip
      cooldowns: cds, potionCd: Math.max(0, (f.p.potionReady || 0) - f.round), kind: f.kind === 'trash' ? 'dungeon' : f.kind, isBoss: f.kind === 'boss',
      boss: f.boss ? { phase: f.boss.phase, asc: f.boss.asc || 0, telegraph: bossE && bossE.intent ? bossE.intent.telegraph : null, linked: linkedOf(f) } : null,
      over: f.over, canFlee: f.canFlee, title, fightNo: (f.k || 0) + 1, fights, engage: engageView(s), hasEngage: !!f.engage,
      windups: windupsOf(s), autoEngage: autoEngageOf(s), ...(danger ? { danger: true } : {}) };
  }
  /**
   * M2b v13 (engine-api.md 6.2): every wind-up on the living enemies' tracks with its Deathblow flag, estimate, stakes and
   * answers (R.windupView), a copy; [] on an engine before v13. The badges, the bar and the engage cards read it; never
   * computed here.
   */
  function windupsOf(s) {
    if (!R.windupView || s.fight.over) return [];
    try { return JSON.parse(JSON.stringify(R.windupView(s) || [])); } catch { return []; }
  }
  /**
   * Autoplay's engage answer (R.autoplayEngage, rule E2): { option, name, target, enemy, windup, wait } or null; the hint reads
   * it. M2b v14: `wait` when autoplay will then wait a round (rule H: Sap cancels the Deathblow).
   */
  function autoEngageOf(s) {
    if (!R.autoplayEngage || s.fight.over) return null;
    try { const a = R.autoplayEngage(s); return a ? { option: a.option, name: a.name, target: a.target, enemy: a.enemy, windup: { ...a.windup }, wait: !!a.wait } : null; } catch { return null; }
  }
  /**
   * The engage round (rules 7.10, combat v2) for the engage panel, or null outside it: R.engageOptions in the class order
   * strike, control, setup, each with its key (Q, W, E). Hover previews come from bridge.engagePreview (R.engagePreview).
   * Combat v2.1: disrupt = the targets on which a control option is Disrupt (R.engageOptions `disrupt`); why = for each
   * living enemy the option may not take, the engine's reason (R.whyIllegal of that ENGAGE: e.g. a dungeon boss that
   * shows no wind-up), so the panel greys the option out with it while that enemy is the target.
   */
  function engageView(s) {
    if (!R.isEngageRound || !R.isEngageRound(s)) return null;
    let opts = null;
    try { opts = R.engageOptions(s); } catch { opts = null; }
    if (!opts) return null;
    const live = s.fight.enemies.filter((e) => e.alive).map((e) => e.idx);
    const whyNot = (o) => {
      const eo = C.ENGAGE_OPTION[o.id] || {};
      if (o.spells || !(eo.target === 'enemy' || eo.target === 'control')) return {};
      const out = {};
      for (const t of live) {
        if ((o.targets || []).includes(t)) continue;
        let r = null;
        try { r = R.whyIllegal(s, { type: 'ENGAGE', option: o.id, target: t }); } catch { r = null; }
        if (r) out[t] = cap(r);
      }
      return out;
    };
    return { options: opts.map((o, i) => ({ id: o.id, kind: o.kind, name: o.name, key: ENGAGE_KEYS[i] || null, targets: [...(o.targets || [])],
      spells: o.spells ? o.spells.map((x) => ({ spellId: x.spellId, targets: [...x.targets] })) : null, reason: o.reason ? cap(o.reason) : null,
      disrupt: [...(o.disrupt || [])], why: whyNot(o), ...(o.bearing && C.BEARING[o.bearing] ? { bearing: { id: o.bearing, name: C.BEARING[o.bearing].name } } : {}) })) }; // R5-2b B3: the run's Bearing
  }

  // a node of today's map by row and lane; an expedition node (rules 1.9) by its id
  function nodeKey(s) { return s.node ? `${s.zone.z}:${s.node.id != null ? `#${s.node.id}` : `${s.node.r}:${s.node.l}`}` : ''; }
  const NEEDS_INTRO = new Set(['quest', 'elite', 'dungeon', 'treasure']);
  function convStock(s) {
    const cls = s.player.classId;
    return (s.service.stock || []).map((x, i) => {
      if (x.kind === 'cons') { const c = C.CONSUMABLE[x.id]; return { uid: `stock${i}`, kind: 'consumable', id: x.id, name: c.name, rarity: x.id === 'ember_of_return' ? 'rare' : 'common', count: 1, price: x.price, sold: !!x.sold }; }
      return { ...item(x.item, cls), price: x.price, sold: !!x.sold };
    });
  }
  function lineFor(list, s) { return list && list.length ? list[hash(nodeKey(s)) % list.length] : ''; }
  /**
   * R5-1 item 5 (draft): what the vendor's one button sells now (R.spareView: junk and gear the class cannot use) with the
   * items' names for its tooltip: { count, gold, junk, gear, names }; null with nothing to sell (or no vendor).
   */
  function spareOf(s) {
    const sv = R.spareView ? R.spareView(s) : null;
    if (!sv) return null;
    const names = sv.items.map((uid) => { const it = s.player.bag.find((x) => x.uid === uid); return it ? `${it.name || 'an item'}${it.qty > 1 ? ` ×${it.qty}` : ''}` : 'an item'; });
    // R6-6 (draft): old gear in the list (`old`), whether it may hold old gear (`oldGear`: the demo's list-first button), and
    // the rows shown before the press ({ uid, name, qty, value, rarity })
    return { count: sv.count, gold: sv.gold, junk: sv.junk, gear: sv.gear, names, old: sv.old || 0, oldGear: !!sv.oldGear, rows: sv.rows || [] };
  }
  function convNode(s) {
    if (s.service && (s.phase === 'ZONE_HUB' || s.phase === 'CAMP')) return { type: s.service.kind, origin: 'hub', step: s.service.kind, cl: s.service.cl, stock: s.service.kind === 'vendor' ? convStock(s) : null, spare: spareOf(s) };
    if (s.phase === 'CAMP' && s.fight) return { type: 'camp_grind', step: 'combat', cl: s.legacy && s.hero && s.hero.camp ? s.hero.camp : C.CAMP_GRIND_LEVEL, origin: 'camp', fightNo: 1 };
    const n = s.node; if (!n) return null;
    const zc = zoneContent(s.zone.z);
    // heat: the state the node was entered in, which fixes what it pays (rules 1.7.3); id: an expedition node (rules 1.9)
    const v = { type: n.type, row: n.r, lane: n.l, id: n.id ?? null, cl: n.cl, fightNo: (n.k || 0) + 1, waves: n.wavesDone || 0, wavesChosen: n.planned || 0, heat: n.heat || null };
    if (n.type === 'dungeon') v.trash = trashOf(s); // the dungeon's trash fights before its boss (expedition: EXPED_DUNGEON_TRASH_FIGHTS)
    const f = s.fight;
    if (n.stage === 'fight') v.step = NEEDS_INTRO.has(n.type) && (n.k || 0) === 0 && !local.introSeen.has(nodeKey(s)) ? 'intro' : 'combat';
    else if (n.stage === 'grindSetup') v.step = 'intro';
    else if (n.stage === 'between') v.step = 'between';
    else if (n.stage === 'service') { v.step = s.service.kind; v.stock = s.service.kind === 'vendor' ? convStock(s) : null; v.spare = spareOf(s); }
    else if (n.stage === 'reward') { const r0 = n.rewards[0]; v.step = r0.kind === 'boons' ? 'shrine' : r0.story ? 'story' : 'reward'; if (r0.kind === 'boons') v.boons = r0.boons.map((id) => ({ id, name: C.BOON[id].name, text: TXT.boonText(id, CONTENT) })); }
    if (n.type === 'quest') { const q = CONTENT.quests[n.quest] || {}; Object.assign(v, { questId: n.quest, title: q.title, giver: q.giver, text: q.text, turnIn: q.turnIn }); }
    if (f) v.mobs = f.enemies.filter((e) => !e.summoned).map((e) => ({ name: e.name, level: e.level }));
    // blind demo round 1 (A): the reinforcement the fight still calls in (R.fightSignal: { count, round, name }), for the panels
    if (f && R.fightSignal) { const sg = R.fightSignal(s); v.calls = sg ? { count: sg.count, round: sg.round, name: sg.name } : null; }
    // a dungeon's intro lists its fights from the map view (counts, archetypes and each fight's `calls`, engine-api.md 10.3)
    if (n.type === 'grind' && !f && n.id != null) { const mn = R.mapView(s); const x = mn && mn.nodes ? mn.nodes[n.id] : null; v.calls = x && x.calls ? { ...x.calls } : null; }
    if (n.type === 'dungeon' && n.id != null) { const mn = R.mapView(s); const x = mn && mn.nodes ? mn.nodes[n.id] : null; if (x && x.fights) { v.fights = x.fights.map((a) => a.length); v.fightCalls = x.fightCalls || []; } }
    if (n.type === 'grind' && !f) { const mn = convZone(s).rows[n.r - 1]; v.mobs = ((mn && mn[n.l] && mn[n.l].enemyNames) || []).map((nm) => ({ name: nm })); }
    if (n.type === 'elite' && f) { const e0 = f.enemies[0]; v.eliteName = e0.name; v.rare = e0.kind === 'rare'; v.elite = { text: (CONTENT.enemies[e0.tid] || {}).text || '' }; const add = f.enemies[1]; v.add = add ? { name: add.name } : null; }
    if (n.type === 'dungeon' && zc) { v.dungeon = zc.dungeon.name; v.dungeonText = zc.dungeon.text; v.bossName = (CONTENT.enemies[zc.dungeon.boss] || {}).name || 'the boss'; }
    if (n.type === 'treasure') { v.text = lineFor(zc && zc.treasureLines, s); if (f) v.guard = { name: f.enemies[0].name }; }
    if (n.type === 'shrine') v.text = lineFor(zc && zc.shrineLines, s);
    return v;
  }

  function convLegal(s) {
    const acts = s.phase === 'ENDED' ? [] : R.legalActions(s);
    const has = (t, pred) => acts.some((a) => a.type === t && (!pred || pred(a)));
    const L = { lanes: [], travelOn: has('TRAVEL_ON'), mustTravel: false, outOfCombat: !s.fight, spells: {}, items: [], attack: has('ATTACK'), flee: has('FLEE'), services: {}, talents: {}, trainer: null };
    if (s.fight) { try { L.fleeChance = R.fleeChance(s); } catch { /* older engine */ } }
    const p = s.player; if (!p) return L;
    // today's map: the reachable lanes; an expedition map (rules 1.9) has its moves in zone.exp (mapView)
    if (s.phase === 'MAP') { const mv = R.mapView(s); L.lanes = mv && mv.next ? [...mv.next] : []; L.mustTravel = L.travelOn && !L.lanes.length; }
    for (const svc of ['trainer', 'vendor', 'inn']) L.services[svc] = has('SERVICE', (a) => a.service === svc);
    const f = s.fight;
    const tgt = f ? (f.enemies.find((e) => e.alive) || { idx: 0 }).idx : 0;
    // OFF_BALANCE windows (combat v2, rules 7.13): which enemies a bar spell would hit inside a window (R.spellInfo window)
    const open = f && R.offBalance ? f.enemies.filter((e) => e.alive && (() => { try { return !!R.offBalance(s, e.idx); } catch { return false; } })()).map((e) => e.idx) : [];
    const windowOf = (id) => {
      if (!open.length || !p.bar.includes(id)) return null;
      try {
        if (C.SPELL[id] && C.SPELL[id].target === 'all') return R.spellInfo(s, id, null).window ? 'all' : null;
        const w = open.filter((i) => { const info = R.spellInfo(s, id, i); return !!(info && info.window); });
        return w.length ? w : null;
      } catch { return null; }
    };
    // R7-2 item 1 (draft): the enemies whose held-back wind-up a cast of the spell would free (R.spellInfo thaws: Thawfire ends
    // the freeze), [{ u, round, name, deathblow }] or null
    const thawsOf = (id) => {
      if (!f || !p.bar.includes(id) || !(R.thawSpell && R.thawSpell(s) === id)) return null;
      try { const t = f.enemies.filter((e) => e.alive).map((e) => R.spellInfo(s, id, e.idx)).filter((i) => i && i.thaws).map((i) => ({ u: i.thaws.u, round: i.thaws.round, name: i.thaws.name, deathblow: i.thaws.deathblow })); return t.length ? t : null; } catch { return null; }
    };
    for (const id of Object.keys(p.spells)) {
      if (!f) { L.spells[id] = { ok: false, reason: 'Only in combat' }; continue; }
      const ok = has('CAST', (a) => a.spellId === id);
      const cd = f.p.cds && f.p.cds[id] ? Math.max(0, f.p.cds[id] - f.round) : 0;
      if (ok) L.spells[id] = { ok: true, cd, window: windowOf(id), thaws: thawsOf(id) };
      else {
        const target = C.SPELL[id] && C.SPELL[id].target === 'enemy' ? tgt : null;
        L.spells[id] = { ok: false, cd, window: null, reason: p.bar.includes(id) ? castReason(s, R.whyIllegal(s, { type: 'CAST', spellId: id, target }) || 'Not usable now') : 'Not on the action bar' };
      }
    }
    L.items = p.itemBar.map((id, slot) => {
      if (!id) return { ok: false, reason: 'Empty', count: 0 };
      const count = p.bag.reduce((a, it) => a + (it.kind === 'cons' && it.id === id ? it.qty : 0), 0);
      const cd = f ? Math.max(0, (f.p.potionReady || 0) - f.round) : 0;
      const ok = f ? has('USE_ITEM', (a) => a.slot === slot) : has('USE_ITEM', (a) => a.itemId === id);
      const reason = ok ? null : count ? reasonOf(R.whyIllegal(s, f ? { type: 'USE_ITEM', slot, target: null } : { type: 'USE_ITEM', itemId: id }) || 'Not usable now') : 'None left';
      // free (M2b v6, rules 7.5): Packed Satchel's free potion of this fight is unused (R.freePotion) and this is a potion
      const potion = !!(C.CONSUMABLE[id] && C.CONSUMABLE[id].potion);
      const free = !!(f && potion && R.freePotion && (() => { try { return R.freePotion(s); } catch { return false; } })());
      // M2b v8 (rules 7.5): what one use restores now, from the engine (the free potion at FREE_POTION_MULT); never computed here
      const info = R.potionInfo ? (() => { try { return R.potionInfo(s, id); } catch { return null; } })() : null;
      // M2b v13 (rules 7.5): maim = the MAIMED share while the player is MAIMED (heal is then the cut amount), else 0
      // R5-2b B1 (draft): Stillchime: the enemies a ring can be aimed at now (each with a wind-up to stop), and its rings left
      const chime = C.CONSUMABLE[id] && C.CONSUMABLE[id].chime ? { targets: f ? acts.filter((a) => a.type === 'USE_ITEM' && a.slot === slot && a.target != null).map((a) => a.target) : [], left: p.hush || 0 } : null;
      return { ok, reason, count, cd: potion ? cd : 0, free, mult: info ? info.mult : null, heal: info ? info.heal : null, mana: info ? info.mana : null, maim: info ? info.maim || 0 : 0, ...(chime ? { chime } : {}) };
    });
    const cls = p.classId;
    for (const t of Object.values(C.TALENT)) {
      if (t.cls !== cls) continue;
      const rank = p.talents[t.id] || 0;
      const tree = treeId(cls, t.tree);
      const spentTree = Object.entries(p.talents).filter(([k]) => C.TALENT[k] && C.TALENT[k].tree === t.tree && C.TALENT[k].cls === cls).reduce((a, [, r]) => a + r, 0);
      const need = 4 * (t.tier - 1);
      const canSpend = has('SPEND_TALENT', (a) => a.talentId === t.id);
      L.talents[t.id] = { canSpend, rank, need, spentTree, tree, locked: spentTree < need, reason: canSpend ? null : rank >= t.ranks ? 'Maxed' : spentTree < need ? `Requires ${need} points in this tree` : reasonOf(R.whyIllegal(s, { type: 'SPEND_TALENT', talentId: t.id })) };
    }
    if (s.service && s.service.kind === 'trainer') {
      // D150 item 21: Train all trains the ranks, then learns the lessons the gold still covers; its cost is the engine's (a dry step)
      L.trainer = trainerList(s, has); L.trainAll = has('TRAIN_ALL'); L.trainAllCost = L.trainAll ? dryCost(s, { type: 'TRAIN_ALL' }) : null;
    }
    return L;
  }

  function dryCost(s, action) {
    try { const r = R.step(s, action); return s.player.gold - r.state.player.gold; } catch { return null; }
  }
  /**
   * The heat meter's data (engine-api.md 11.1): R.heatView with the previews keyed by heatKey(action) (`next`) and in the
   * engine's order (`list`); null before START_RUN, after the run, or on an engine without heat.
   */
  function heatOf(s) {
    if (!R.heatView || !s.player) return null;
    let hv = null;
    try { hv = R.heatView(s); } catch { hv = null; }
    if (!hv) return null;
    const list = (hv.next || []).map((x) => ({ ...x, key: heatKey(x.action) }));
    return { ...hv, bar: { ...hv.bar }, node: hv.node ? { ...hv.node } : null, list, next: Object.fromEntries(list.map((x) => [x.key, x])) };
  }
  /** The start camp screen's data (R.prepView, engine-api.md 13.2), a copy; null outside PREP or on an engine without it. */
  function prepOf(s) {
    if (!R.prepView) return null;
    try {
      const pv = R.prepView(s); if (!pv) return null;
      const out = JSON.parse(JSON.stringify(pv));
      // Economy v2 (legacy.md 4.7 E6.2; engine-2026-11-19c UI need 4): the first camp after the lean first run (the profile's
      // one run so far) explains itself, once per profile: START_RUN decides it (local.secondCamp) and marks the profile
      // (`secondCampSeen`), so a reload in that camp does not show it again (qa-2026-11-19b; ui-2026-11-19b open item 4)
      // (the key only under Economy v2: otherwise the view is R.prepView's copy, as ui-regress part M compares)
      if (econOn(s)) out.secondCamp = !pv.first && !!local.secondCamp;
      // demo.md 3.3 (R3-2, draft): in a demo run, this run's start against the last run's (heroView `since`, spells by name)
      const hv = s.demo && R.heroView ? R.heroView(s) : null;
      if (hv && hv.since) out.since = { levels: hv.since.levels, maxHp: hv.since.maxHp, spells: hv.since.spells.map((id) => actionName(id)).filter(Boolean) };
      // R5-2b B (draft): the play-changing hall entries new since the last start (named once: "New: Finer Training. ..."), and
      // with Style Token the run's two Bearings and the one picked (R.bearingView)
      if (hv && hv.since && hv.since.hall && hv.since.hall.length) out.since.hall = hv.since.hall.slice();
      const bv = R.bearingView ? R.bearingView(s) : null;
      if (bv) out.bearing = JSON.parse(JSON.stringify(bv));
      return out;
    } catch { return null; }
  }
  /**
   * The contract tracker (R.contractView, engine-api.md 13.3), a copy: every contract of the run with its status and the
   * hub offer with its legal modes. null in a run without the start camp. Never names a site's node.
   */
  function contractsOf(s) {
    if (!R.contractView || !s.player) return null;
    try { const cv = R.contractView(s); return cv ? JSON.parse(JSON.stringify(cv)) : null; } catch { return null; }
  }
  /** The boss's Ascendancy if the player faced it now: read from a dry FIGHT_BOSS step, not recomputed here. */
  function dryBossAsc(s) {
    try { const f = R.step(s, { type: 'FIGHT_BOSS' }).state.fight; return f && f.boss ? f.boss.asc : null; } catch { return null; }
  }
  function trainerList(s, has) {
    const p = s.player;
    const list = Object.values(C.SPELL).filter((sp) => sp.cls === p.classId && (sp.source === 'class' || has('LEARN', (a) => a.spellId === sp.id)) && sp.source !== 'talent').sort((a, b) => a.lvl - b.lvl);
    return list.map((sp) => {
      const k = p.spells[sp.id];
      if (k) {
        if (k.tl >= p.level) return { id: sp.id, name: sp.name, lvl: sp.lvl, state: 'current', rank: k.rank, tl: k.tl };
        const ok = has('TRAIN', (a) => a.spellId === sp.id);
        return { id: sp.id, name: sp.name, lvl: sp.lvl, state: 'trainable', rank: k.rank, tl: k.tl, cost: ok ? dryCost(s, { type: 'TRAIN', spellId: sp.id }) : null, affordable: ok };
      }
      if (sp.lvl > p.level) return { id: sp.id, name: sp.name, lvl: sp.lvl, state: 'locked' };
      const ok = has('LEARN', (a) => a.spellId === sp.id);
      return { id: sp.id, name: sp.name, lvl: sp.lvl, state: 'learnable', cost: ok ? dryCost(s, { type: 'LEARN', spellId: sp.id }) : null, affordable: ok };
    });
  }

  function convSummary(s) {
    const sm = s.result ? s.result.summary : R.summary(s);
    if (!sm) return null;
    const z = sm.reached || {};
    const zc = zoneContent(z.zone || 1);
    // the killing blow's name (actionName: a content ability by its content name, never its id; null: unnamed)
    const death = sm.death ? { killer: sm.death.killer ? sm.death.killer.name : 'unknown', ability: actionName(sm.death.killer ? sm.death.killer.ability : null), node: sm.death.nodeType || '', round: sm.death.round,
      abandoned: !!(sm.death.killer && sm.death.killer.name === 'abandon') } : null; // Legacy: ABANDON_RUN's death (killer 'abandon')
    return {
      outcome: sm.outcome, name: sm.name, classId: sm.classId, className: sm.className, petId: sm.petId, level: sm.level, xp: sm.xp,
      talentRanks: Object.values((sm.talents && sm.talents.ranks) || {}).reduce((a, b) => a + b, 0), // R4-4 (draft): the end screen lists talents as kept only for a hero that has some
      zone: z.camp ? ((CONTENT.camp && CONTENT.camp.name) || 'the camp') : zc ? zc.name : '', zoneIdx: z.camp ? 7 : z.zone, row: z.camp ? 0 : z.row,
      time: sm.time, asc: sm.ascendancy || 0, seed: sm.seed, death, kills: sm.kills, quests: sm.quests, story: sm.stories, dungeons: sm.dungeons,
      fights: sm.fights, rounds: sm.rounds, goldEarned: sm.gold.earned, goldSpent: sm.gold.spent, potions: sm.potionsUsed, resurrects: sm.resurrectsUsed,
      dealt: sm.damage.dealt, taken: sm.damage.taken, topSpells: (sm.topSpells || []).map((t) => [spellName(t.id), t.dmg]),
      equipped: (sm.equipped || []).map((e) => ({ uid: `sum-${e.slot}`, kind: 'gear', slot: e.slot, name: e.name, rarity: e.rarity, ilvl: e.ilvl, stats: {} })),
      estMinutes: { manual: Math.round(sm.minutes.manual), auto: Math.round(sm.minutes.autoplay) }, bossPhase: sm.bossPhase,
      // the welcome (M3, m3-onboarding.md 4.2): its label from content (nudge.welcomeLabel); [label, Echoes, line id];
      // demo.md 1.2b (R3-1): in the demo, with its part ("First-run welcome, part 2 of 3")
      echoes: ((sm.echoes && sm.echoes.lines) || []).map((l) => [`${l.id === 'welcome' && CONTENT.tutorial ? TXT.welcomeLabel(CONTENT.tutorial.nudge.welcomeLabel, sm.welcomePart) : l.id === 'reserve' && sm.firstRun && CONTENT.tutorial && CONTENT.tutorial.prep ? CONTENT.tutorial.prep.unspentLabel : (l.id === 'levels' && sm.hero ? TXT.heroLevelsLine(l.count) : TXT.ECHO_LINE[l.id]) || TXT.humanize(l.id)}${l.count > 1 && !(l.id === 'levels' && sm.hero) ? ` (${l.count})` : ''}`, l.echoes, l.id]),
      // heat (rules 1.7.4, engine-api.md 11.3): the zone track, tolls / nodes / fights won by state, the Echo line's
      // Echoes; par: the run's boss par (R.bossPar) for "tolls over par"
      heat: sm.heat ? { trackPerZone: sm.heat.trackPerZone.map((r) => ({ ...r })), timeByState: [...sm.heat.timeByState], nodesByState: [...sm.heat.nodesByState],
        fightsByState: [...sm.heat.fightsByState], echoHeat: sm.heat.echoHeat || 0,
        // Legacy bugs 2026-11-19 (s0059): the Dimmed encounters (expedition.dimFights), where the meter read Infernal
        dimFights: (sm.expedition && sm.expedition.dimFights) || 0, ...(sm.heat.off ? { off: true } : {}) } : null, // D186: no heat layer (a demo run)
      par: R.bossPar(s), reachedCamp: !!z.camp, reachedBoss: !!sm.reachedBoss,
      echoTotal: sm.echoes ? sm.echoes.total : 0,
      // Oaths (rules 11.5): the engine's multiplier on the sum of the lines
      echoMult: sm.echoes ? sm.echoes.oathMult : 1, oaths: (sm.oaths || []).map((o) => (C.OATH[o] ? C.OATH[o].name : TXT.humanize(o))),
      // a dev run (engine-api.md 12): no Echoes; withheld = what it would have earned
      dev: sm.dev ? { god: !!sm.dev.god, tools: [...sm.dev.tools], withheld: (sm.echoes && sm.echoes.withheld) || 0 } : null,
      // Legacy (legacy.md 1.5, 4.1; engine-api.md 15.3): the hero's level before and after the run, levels gained and the hero
      // XP the run gained (stats.xpGained); null outside a Legacy run
      hero: sm.hero ? { level: sm.hero.level, from: sm.hero.start ? sm.hero.start.level : sm.hero.level, gained: sm.hero.gained || 0, xpGained: (s.stats && s.stats.xpGained) || 0, atMax: !!sm.hero.atMax, xp: sm.hero.xp || 0, xpToNext: sm.hero.xpToNext || 0 } : null,
      // contracts (expedition.md 8.1; prep): taken, completed, expired, abandoned, held, bought, reserve; null without
      contracts: sm.expedition && sm.expedition.contracts ? JSON.parse(JSON.stringify(sm.expedition.contracts)) : null,
      // D152 (changes-m3-v2.md 1.3): a lean first run: no contracts or Reserve named; its Echo line `reserve` is
      // "Unspent camp points" (content prep.unspentLabel)
      firstRun: !!sm.firstRun,
      // the demo (demo.md 1.2, 1.4, 4.1; engine-api.md 16): demoRun in every demo run (no Oruvath line, no play-time
      // estimate); demo { lastZone, zones (the names of zones 1 to lastZone) } when the run ended at the cut
      demoRun: !!sm.demoRun,
      // R5-2b C4 (draft): a demo end by the won finale carries `finale` and the hero's next step (`next`) for the epilogue
      demo: sm.demo ? { lastZone: sm.demo.lastZone, zones: CONTENT.zones.slice(0, sm.demo.lastZone).map((zz) => zz.name), ...(sm.demo.finale ? { finale: true, next: sm.demo.next ? { ...sm.demo.next, spells: [...(sm.demo.next.spells || [])] } : null } : {}) } : null,
      // demo.md 1.2a (R2-1, draft): a demo run that left its last zone early (outcome 'left'): { zone, wins, need, welcome }
      demoLeft: sm.demoLeft ? { ...sm.demoLeft, ...(sm.demoLeft.finale ? { finale: { ...sm.demoLeft.finale } } : {}) } : null,
      cap: sm.hero && sm.hero.cap ? sm.hero.cap : null,
    };
  }

  // ---------------------------------------------------------------- meta progression (rules 11)
  // Dry steps answer "what would the engine do": START_RUN for the run about to start, END_RUN for the profile a run
  // will leave. Each result is kept for the state it was computed from (step() returns a new state every time).
  const dry = { nextOf: null, next: null, afterOf: null, after: null };
  /** The next run, from a dry START_RUN of the CREATE state: the engine's run modifiers (state.meta) for this class. */
  function nextRun(s) {
    if (dry.nextOf === s) return dry.next;
    let out = null;
    try {
      const r = R.step(s, { type: 'START_RUN' }).state;
      const sm = R.summary(r);
      const count = (id) => (r.player.bag || []).reduce((a, it) => a + (it.kind === 'cons' && it.id === id ? it.qty : 0), 0);
      out = {
        classId: r.player.classId, className: C.CLASS[r.player.classId].name, meta: JSON.parse(JSON.stringify(r.meta)), oaths: r.oaths.slice(),
        oathMult: sm && sm.echoes ? sm.echoes.oathMult : 1, bagSlots: R.bagCapacity(r), potions: count('healing_draught'),
        weapon: item(r.player.equipped.weapon, r.player.classId), resurrect: ((R.resurrectCharges(r) || {}).now || []).map((x) => RES_KEY[x] || x),
        // expedition.md 8.2 (M2b v11): a run on the expedition map with the start camp: what the catalogue gives it
        exp: r.exp && r.exp.prep ? {
          typeRadius: r.exp.vision.typeRadius, bell: r.exp.bell, points: r.prep ? r.prep.points : null,
          unlocks: Object.fromEntries(['cartographer', 'old_hand', 'quartermaster'].map((id) => [id, C.META[id] ? Math.min((r.profile && r.profile.unlocks && r.profile.unlocks[id]) || 0, C.META[id].ranks) : 0])),
        } : null,
      };
    } catch { out = null; }
    dry.nextOf = s; dry.next = out;
    return out;
  }
  /**
   * The demo's "So far" of a profile (demo.md 1.4): { runs, heroes: [{ classId, name (null: the class name), className, level,
   * atMax }] (heroes with at least one run, CLASS_IDS order), owned (demo hall entries bought), total (C.DEMO_HALL) }.
   */
  function demoSoFar(p) {
    const heroes = (R.heroesView(p) || []).filter((x) => x && x.runs > 0).map((x) => ({ classId: x.classId, name: x.name && x.name.toLowerCase() !== x.className.toLowerCase() ? x.name : null, className: x.className, level: x.level, atMax: !!x.atMax }));
    const offers = R.metaOffers(p);
    return { runs: p.runs || 0, heroes, owned: offers.filter((o) => o.rank > 0).length, total: offers.length };
  }
  /** The profile END_RUN will store (SUMMARY), from a dry END_RUN: its balance and how many unlocks it can buy. */
  function afterRun(s) {
    if (dry.afterOf === s) return dry.after;
    let out = null;
    try {
      const r = R.step(s, { type: 'END_RUN' }).state;
      const p = r.result.profile;
      out = { echoes: balanceOf(p), gained: r.result.echoes, affordable: TXT.reachCount(R.metaOffers(p), balanceOf(p)), nextHall: econOn(s) ? nextHall(p, s.player && s.player.classId, hallFit(s)) : null,
        // the demo-end screen's "So far" (demo.md 1.4): runs, the heroes with a run, the demo hall's entries owned
        demo: s.demo ? demoSoFar(p) : null };
    } catch { out = null; }
    dry.afterOf = s; dry.after = out;
    return out;
  }
  /**
   * Economy v2 (legacy.md 4.7 E5, E6.3; engine-2026-11-19c UI need 5): the next entry in the hall, with its rank ("Vigor
   * of the Line II"), price and `short` (the points still missing, 0 when it can be bought). Blind Legacy v2 (2026-11-20,
   * s0382, s0561, s0596): the first entry the balance buys, in the campaign's buying order (5.8 item 7 v2), else any other
   * the balance buys (so "N unlocks within reach", the hall's enabled Buy buttons, always names one of them); when the
   * balance buys none, the cheapest available entry (buying order breaks a tie); null when every one is bought.
   */
  function nextHall(p, classId, fit = []) {
    const c = { rogue: 'r', mage: 'm', hunter: 'h' }[classId] || 'r';
    const order = ['satchel', 'vigor', 'edge', 'quick_study', `sp_${c}1`, 'pockets', 'cartographer', 'vigor', 'edge', 'old_hand', 'quartermaster', 'quick_study', `sp_${c}2`, 'swift_boots', 'quartermaster', 'second_breath', ...(classId === 'hunter' ? ['stormhawk'] : [])];
    const offers = R.metaOffers(p); const bal = balanceOf(p);
    // R7-6b (docs/handoffs/design-2026-12-12-r7.md 4.2, draft): in a demo run the first entry that fits the run (hallFit) and the
    // balance buys, with why (`why`: { id, n }); none of them: the entry below, as before
    for (const f of fit) {
      const o = offers.find((x) => x.id === f.id);
      if (o && o.available && o.affordable && o.rank < o.ranks) return { id: o.id, name: o.name, cost: o.nextCost, short: 0, why: { id: f.why, ...(f.n ? { n: f.n } : {}) } };
    }
    const pos = (o) => { const i = order.indexOf(o.id); return i < 0 ? order.length : i; };
    const open = offers.filter((o) => o.available).sort((a, b) => pos(a) - pos(b));
    const o = open.find((x) => x.affordable && x.nextCost > 0) || open.find((x) => x.affordable)
      || open.filter((x) => x.nextCost > 0).reduce((best, x) => (!best || x.nextCost < best.nextCost ? x : best), null);
    if (!o) return null;
    return { id: o.id, name: o.ranks > 1 ? `${o.name} ${['I', 'II', 'III', 'IV'][o.rank] || o.rank + 1}` : o.name, cost: o.nextCost, short: Math.max(0, o.nextCost - bal) };
  }
  /** Furthest point of a run as the run log stores it: 1..ZONE_COUNT a zone, then the camp, the boss, the boss defeated. */
  const stageOf = (sum) => (sum.outcome === 'victory' ? C.ZONE_COUNT + 3 : sum.reachedBoss ? C.ZONE_COUNT + 2 : sum.reached && sum.reached.camp ? C.ZONE_COUNT + 1 : (sum.reached && sum.reached.zone) || 1);
  function stageText(stage, phase) {
    const Z = C.ZONE_COUNT; const boss = data.meta.names.boss;
    if (!stage) return null;
    if (stage <= Z) return (zoneContent(stage) || {}).name || `Zone ${stage}`;
    if (stage === Z + 1) return data.meta.names.camp;
    if (stage === Z + 2) return `${boss}, phase ${Math.max(1, phase || 1)}`;
    return `${boss} defeated`;
  }
  /** END_RUN: one more run in the log of its class (presentation; see loadHistory). */
  function recordRun(sum) {
    const c = history.classes[sum.classId] || (history.classes[sum.classId] = { runs: 0, kills: 0, bestLevel: 0, bestStage: 0, bestPhase: 0 });
    const stage = stageOf(sum); const phase = sum.bossPhase || 0;
    c.runs = (c.runs || 0) + 1;
    if (sum.outcome === 'victory') c.kills = (c.kills || 0) + 1;
    c.bestLevel = Math.max(c.bestLevel || 0, (sum.hero ? sum.hero.level : sum.level) || 0); // Legacy: the hero level
    if (stage > (c.bestStage || 0) || (stage === c.bestStage && phase > (c.bestPhase || 0))) { c.bestStage = stage; c.bestPhase = phase; }
    history.logged = (history.logged || 0) + 1;
    if (saving) history.played = Date.now(); // R7-3: the last play on the profile (a later page's welcome)
    saveHistory(history);
  }
  /** After a purchase: the run being created takes the new profile; class, pet, name, seed and Oaths stay. */
  function rebuildCreate() {
    const c = st.create;
    let s = R.newRun({ classId: c.classId, petId: c.classId === 'hunter' ? c.petId : null, name: c.name || '', seed: c.seed, profile, content: CONTENT, ...modeNow() });
    for (const o of c.oaths || []) { const a = { type: 'SET_OATH', oath: o, on: true }; if (R.isLegal(s, a)) s = R.step(s, a).state; }
    st = s;
  }
  /**
   * The profile between runs (CREATE and SUMMARY): balance and counts, the engine's offers (R.metaOffers: rank, ranks,
   * nextCost, req, available, affordable), the run log per class, the last run's Echoes (after END_RUN), the next run
   * (CREATE: dry START_RUN) and what this run leaves (SUMMARY: dry END_RUN).
   */
  function metaView(s) {
    const p = profile || R.newProfile();
    const create = s.phase === 'CREATE';
    return {
      echoes: balanceOf(p), earned: p.earned, spent: p.spent, runs: p.runs,
      // Legacy (legacy.md 1.1, 4.6; engine-api.md 15.4): hero select's cards (R.heroesView: null = a new hero) and what the
      // migration gave back, for one note on this page's class select (null after the first run starts)
      legacy: p.v >= 3, heroes: p.v >= 3 && R.heroesView ? R.heroesView(p) : null, refund: create && p.v >= 3 ? refund : null, bossKills: p.bossKills, reachedBoss: !!p.reachedBoss,
      firstKill: { ...p.firstKill }, unlocks: { ...p.unlocks }, offers: R.metaOffers(p),
      // M3 (m3-onboarding.md 2.2): the profile's guide; guided: the run being created is the guided run (class select toggle)
      guide: R.migrateProfile(p).guide, guided: create ? !!(s.create && s.create.tutorial) : null, guideOffer: create ? guideTodo() && runMode.mapMode === 'expedition' && runMode.prep !== false && !!CONTENT.tutorial : null,
      oathsOwned: create ? R.isLegal(s, { type: 'SET_OATH', oath: C.OATH_IDS[0], on: true }) : (p.unlocks.oaths || 0) > 0,
      history: { logged: history.logged || 0, classes: Object.fromEntries(C.CLASS_IDS.map((id) => { const c = history.classes[id] || {}; return [id, { runs: c.runs || 0, kills: c.kills || 0, bestLevel: c.bestLevel || 0, best: stageText(c.bestStage, c.bestPhase), firstKill: !!p.firstKill[id] }]; })) },
      lastRun: local.lastRun,
      // R7-6b (draft): the hall entry the last run suggested ({ id, name, why }), until it is bought or the next run starts
      suggest: create && local.suggest && !((p.unlocks || {})[local.suggest.id] > 0) ? { ...local.suggest, why: { ...local.suggest.why } } : null,
      next: create ? nextRun(s) : null,
      after: s.phase === 'SUMMARY' ? afterRun(s) : null,
      // R7-3 (draft): the saved run waiting on the title (cardOf, with abandon: New run ends it as Abandon run does, a Legacy
      // run; stored: the storage holds it, so closing the game keeps it), and why a saved run could not be loaded (once)
      saved: create && pending ? { ...(pending.card || (pending.card = cardOf(pending.state))), abandon: R.isLegal(pending.state, { type: 'ABANDON_RUN' }), stored: !!pending.stored } : null,
      savedNote: create && savedNote ? { why: savedNote.why, text: savedNote.text } : null,
    };
  }

  function view() {
    const s = st;
    // Legacy (D154 phase 1): the hero scale and the Legacy words on screen (src/ui/util.js setDisplay); off: identities.
    // Learn levels from the engine (R.learnLevel, engine-2026-11-19 UI need 1: the hero level that has the spell trained)
    // Economy v2 (D159, legacy.md 4.7 E6): `econ` while a Legacy run or profile is shown with C.GATES.economyV2 on
    const econ = !!(R.C.GATES && R.C.GATES.economyV2) && (s.legacy || !!(profile && profile.v >= 3));
    setDisplay(s.legacy ? { level: (n) => R.shownLevel(s, n), learn: (M) => R.learnLevel(s, M), words: true, econ } : { words: !!(profile && profile.v >= 3), econ });
    const v = { time: s.time || 0, autoplay: !!s.autoplay, seed: s.create ? s.create.seed : s.seed, mode: 'engine' };
    if (s.phase === 'CREATE') {
      return { ...v, phase: 'CREATE', create: { classId: s.create.classId || 'rogue', petId: s.create.petId || 'ridgewolf', name: s.create.name || '', seed: s.create.seed, oaths: (s.create.oaths || []).slice() }, oaths: (s.create.oaths || []).slice(), meta: metaView(s), player: null, zone: null, node: null, combat: null, loot: null, summary: null, dev: null, mapMode: s.mapMode || 'rows', legal: { lanes: [], services: {}, items: [], spells: {} } };
    }
    v.oaths = (s.oaths || []).slice();
    v.phase = s.phase === 'ENDED' ? 'SUMMARY' : s.phase;
    v.tutorial = R.tutorialView ? R.tutorialView(s) : null; // M3 guided run (engine-api.md 14.3); null in any other run
    v.player = convPlayer(s);
    // D144 (engine-2026-11-13d UI need 1): what a trainer would teach now ({ learn, train, next, useful }), for the hub's
    // welcome line and its Trainer card
    v.trainer = (() => { try { return R.trainerView ? R.trainerView(s) : null; } catch { return null; } })();
    v.mapMode = s.mapMode || 'rows';
    // the start camp (prep; expedition.md 2, 9.1): no zone yet; the screen reads R.prepView, the tracker R.contractView
    v.contracts = contractsOf(s);
    if (s.phase === 'PREP') {
      return { ...v, prep: prepOf(s), zone: null, hub: { used: {} }, node: null, combat: null, loot: null, summary: null, meta: null, par: R.bossPar(s),
        dev: s.dev ? { god: !!s.dev.god, tools: [...s.dev.tools] } : null, heat: null, camp: null, legal: convLegal(s) };
    }
    v.prep = null;
    v.zone = convZone(s);
    // gearLeft: unsold gear in the zone's hub stock (expedition, rules 1.9.2), null before the stock is drawn (the Vendor card)
    const hubStock = s.zone && s.zone.hubStock;
    v.hub = { ...(s.hub || { used: {} }), gearLeft: hubStock ? hubStock.filter((x) => x.kind === 'gear' && !x.sold).length : null };
    v.node = convNode(s);
    v.combat = convFight(s);
    v.loot = null;
    v.summary = v.phase === 'SUMMARY' ? convSummary(s) : null;
    v.meta = v.phase === 'SUMMARY' ? metaView(s) : null;
    v.par = R.bossPar(s); // the run's par (rules 1.7), the Oath of Haste included
    v.dev = s.dev ? { god: !!s.dev.god, tools: [...s.dev.tools] } : null; // dev tools (engine-api.md 12)
    v.heat = v.phase === 'SUMMARY' ? null : heatOf(s);
    // the camp panel reads the meter's numbers (heatView: at the Camp the line is the par and ascIfPar is the Ascendancy
    // FIGHT_BOSS gives), so the panel, the tracker, the minimap and the meter agree; a dry FIGHT_BOSS without heat
    v.camp = s.phase === 'CAMP' && !s.fight && !s.service ? (v.heat ? { par: v.heat.par, asc: v.heat.ascIfPar } : { par: v.par, asc: dryBossAsc(s) }) : null;
    if (v.phase === 'CAMP' && s.fight) v.phase = 'NODE';
    if (v.node && v.node.step === 'intro' && s.fight) v.combat = null; // the intro dialog is read before the fight is shown
    const win = (s.loot || []).map((it) => item(it, s.player.classId, { pending: true }));
    // the reward windows still to come after the one on screen, in order (QA playtest 2026-11-11 finding 8: the spoils,
    // then a quest's or a contract's choice, say what follows): { kind: 'quest' | 'story' | 'contract', title }
    const pend = s.node && s.node.stage === 'reward' ? s.node.rewards.filter((r) => r.kind === 'items') : [];
    const nextOf = (list) => list.map((r) => {
      if (r.contract) { const c = v.contracts ? v.contracts.contracts.find((x) => x.id === r.contract) : null; return { kind: 'contract', title: c ? TXT.contractTitle(c, CONTENT) : 'a contract' }; }
      if (r.story) return { kind: 'story', title: v.zone ? `${v.zone.name}: zone story` : 'zone story' };
      if (r.bounty) return { kind: 'bounty', title: BOUNTY_TITLE };
      return { kind: 'quest', title: (CONTENT.quests[s.node.quest] || {}).title || 'the quest' };
    });
    if (local.hold) {
      v.phase = 'NODE'; v.node = local.hold.node; v.combat = null;
      // blind round 2 (ui-2026-11-14e 2.3): a closed chest's gold and needle trap are not in the purse and the health bar
      // yet; they come with "Open the chest" (OPEN_CHEST), as its log lines do. The engine's state is not changed.
      if (local.hold.node.step === 'chest' && v.player) v.player = { ...v.player, gold: v.player.gold - (local.hold.gold || 0), hp: Math.min(v.player.maxHp, v.player.hp + (local.hold.trap || 0)) };
    }
    // demo blind round 4 R4-3 (skipper s0180, s0328-s0331; draft): a reward choice waiting at the node shows in one panel with
    // the fight's spoils and any item still in the loot window (loot.found), so neither a Loot window nor "Items waiting"
    // stands before the choice (with full bags a quest's item waited there and the contract's choice seemed skipped)
    const choice = !!(s.node && s.node.stage === 'reward' && s.node.rewards[0] && s.node.rewards[0].kind === 'items' && !(local.hold && local.hold.node.step === 'chest'));
    if (local.spoils && !choice) {
      const sp = local.spoils;
      v.phase = sp.phase || 'NODE'; v.node = sp.node; v.combat = sp.combat;
      v.loot = { kind: 'loot', title: sp.title, gold: sp.gold, xp: sp.xp, trap: sp.trap, junk: sp.junk || null, items: stackJunk([...win, ...sp.items.filter((it) => it.inBag)]), next: nextOf(pend), fit: fitOf(s) };
    } else if (local.hold && local.hold.node.step === 'chest') {
      // Demo blind round 2 R2-3 (returning player item 2, skipper s0239; bug): with full bags the closed chest's item waits in
      // the engine's loot window. It showed as "Items waiting" before the chest was opened; leaving that window kept the chest
      // closed, so it was opened (and its gold shown) a second time. The chest's own window (OPEN_CHEST) lists the item.
    } else if (win.length && !choice) {
      v.loot = { kind: 'loot', title: 'Items waiting', gold: 0, xp: 0, items: stackJunk(win), windowOnly: true, fit: fitOf(s) };
    } else if (choice) {
      const r0 = s.node.rewards[0]; const q = CONTENT.quests[s.node.quest] || {};
      const rw = local.reward || {};
      // a completed contract's item choice (prep, expedition.md 3.1, 9.3): after the node's own rewards, as the story's
      const kc = r0.contract && v.contracts ? v.contracts.contracts.find((c) => c.id === r0.contract) || null : null;
      const paid = (rw.contracts || {})[r0.contract] || {};
      if (r0.bounty) {
        // D152 (changes-m3-v2.md 1.4): Gorrak's bounty on a first run: its line (content guide.bountyLine) and what it paid
        const b = local.bounty || {};
        v.loot = { kind: 'bounty', title: BOUNTY_TITLE, text: guideLine('bountyLine') || '', xp: b.xp || 0, gold: b.gold || 0, choices: r0.items.map((it) => item(it, s.player.classId)) };
      } else if (r0.contract) v.loot = { kind: 'contract', title: 'Contract complete', contract: kc, hubName: v.zone.hubName, xp: paid.xp || 0, gold: paid.gold || 0, choices: r0.items.map((it) => item(it, s.player.classId)) };
      else v.loot = r0.story
        ? { kind: 'story', title: `${v.zone.name}: the story is told`, text: 'Three tasks done; the people of this land will remember your name.', xp: rw.storyXp || 0, gold: 0, choices: r0.items.map((it) => item(it, s.player.classId)) }
        : { kind: 'reward', title: q.title || 'Quest', giver: q.giver, text: q.turnIn || '', xp: rw.xp || 0, gold: rw.gold || 0, choices: r0.items.map((it) => item(it, s.player.classId)) };
      // R6-6 (draft): how each choice reaches full bags (R.rewardRoom), for its card's line before the pick
      const rooms = R.rewardRoom ? R.rewardRoom(s) : null;
      if (rooms) v.loot.choices.forEach((c, i) => { if (rooms[i]) { c.room = rooms[i].take; c.roomEquip = rooms[i].equip; } });
      v.loot.next = nextOf(pend.slice(1));
      const sp = local.spoils;
      const found = stackJunk([...win, ...(sp ? sp.items.filter((it) => it.inBag) : [])]);
      if (sp || found.length) v.loot.found = { title: sp ? sp.title : 'Items waiting', gold: sp ? sp.gold : 0, xp: sp ? sp.xp : 0, trap: sp ? sp.trap : false, junk: (sp && sp.junk) || null, items: found, fit: fitOf(s) };
    }
    v.legal = convLegal(s);
    if (local.hold || local.spoils) { v.legal = { ...v.legal, lanes: [], travelOn: false, attack: false, flee: false }; }
    return v;
  }

  // ---------------------------------------------------------------- events
  function convEvents(prevView, events, s) {
    const out = [];
    const roomSold = new Set(events.filter((e) => e.t === 'room').flatMap((e) => e.items || [])); // R6-6: said by the room line
    const hp = new Map(); const max = new Map();
    const key = (u) => (u === 'player' ? 'player' : u === 'pet' ? 'pet' : `e${u}`);
    if (prevView && prevView.player) { hp.set('player', prevView.player.hp); max.set('player', prevView.player.maxHp); if (prevView.player.pet) { hp.set('pet', prevView.player.pet.hp); max.set('pet', prevView.player.pet.maxHp); } }
    if (prevView && prevView.combat) for (const e of prevView.combat.enemies) { hp.set(`e${e.idx}`, e.hp); max.set(`e${e.idx}`, e.maxHp); }
    const nf = s.fight;
    const setFromNext = () => {
      if (nf) for (const e of nf.enemies) { if (!hp.has(`e${e.idx}`)) hp.set(`e${e.idx}`, e.maxHp); max.set(`e${e.idx}`, e.maxHp); }
    };
    setFromNext();
    const ref = (u) => (u === 'player' ? { side: 'player', idx: 0 } : u === 'pet' ? { side: 'pet', idx: 0 } : typeof u === 'number' ? { side: 'enemy', idx: u } : { side: 'env', idx: 0 });
    const enemyName = (u) => { const e = (nf && nf.enemies[u]) || (prevView && prevView.combat && prevView.combat.enemies.find((x) => x.idx === u)); return e ? e.name : 'Enemy'; };
    const prevIntent = (u) => { const e = prevView && prevView.combat && prevView.combat.enemies.find((x) => x.idx === u); return e ? e.intent : null; };
    // Item events carry a consumable id or an item uid: find the name after the step (bags, equipment,
    // loot window) or before it (an item just sold).
    const itemName = (idOrUid) => {
      if (consName(idOrUid)) return consName(idOrUid);
      const p = s.player;
      const now = p ? [...(p.bag || []), ...Object.values(p.equipped || {}), ...(s.loot || [])].find((x) => x && x.uid === idOrUid) : null;
      if (now) return now.name || consName(now.id) || 'an item';
      const before = prevView && prevView.player ? prevView.player.bag.find((x) => x && x.uid === idOrUid) : null;
      return before ? before.name : 'an item';
    };
    let lastUsed = null; // name of the last item used in this step (out-of-combat heals carry no source)
    let res = prevView && prevView.player ? prevView.player.res.cur : 0;
    for (const e of events) {
      switch (e.t) {
        case 'fight': local.fightNo++; out.push({ t: 'fightStart', kind: e.kind, enemies: e.enemies.map((x) => x.name) }); for (const x of e.enemies) { hp.set(`e${x.u}`, x.hp); max.set(`e${x.u}`, x.hp); } break;
        case 'round': out.push({ t: 'round', round: e.n }); break;
        case 'action': {
          // a flight that works also gives `fled` (below): the action says only a failed one (D144 UI need 7: logged twice)
          if (e.kind === 'flee') { if (!e.success) out.push({ t: 'flee', ok: false }); break; }
          if (e.kind === 'skip') { out.push({ t: 'skip', src: ref('player'), reason: 'Frozen in time' }); break; }
          if (e.kind === 'engage') {
            // an engage option (rules 7.10): strike and control options play at the target, setup options on the hero (the pet
            // for Send the Pet), Lay Trap without a projectile; ENGAGE_FX holds the presentation. Combat v2.1: a Disrupt
            // (`disrupt`) names the wind-up its trap will stop: the entry on the TRAP's turn (the first visible wind-up)
            const o = (C.ENGAGE_OPTION || {})[e.option] || {}; const fx = ENGAGE_FX[e.option] || {};
            let disrupt = null;
            if (e.disrupt && nf && nf.enemies[e.target]) {
              const en = nf.enemies[e.target]; const trap = (en.st || []).find((x) => x.id === 'TRAP');
              const x = trap ? en.track.find((y) => y.turn === trap.turn) : null;
              disrupt = { name: x ? x.name : null, round: x ? (en.turn0 || 1) + x.turn - 1 : null };
            }
            out.push({ t: 'action', src: ref('player'), kind: 'engage', option: e.option, id: e.option, name: o.name || TXT.humanize(e.option), school: fx.school || 'phys',
              dst: fx.at === 'target' && e.target != null ? ref(e.target) : fx.at === 'pet' ? ref('pet') : null, target: e.target != null ? ref(e.target) : null,
              aoe: false, tags: fx.tags || [], disrupt });
            break;
          }
          if (e.cost) res = Math.max(0, res - e.cost);
          const sp = e.spell ? C.SPELL[e.spell] : null;
          const kind = e.kind === 'cast' ? 'spell' : e.kind;
          out.push({ t: 'action', src: ref('player'), kind, id: e.spell || e.item, name: sp ? sp.name : e.item ? (C.CONSUMABLE[e.item] || {}).name || e.item : C.CLASS[s.player.classId].basic.name,
            school: sp ? sp.school || 'arcane' : C.CLASS[s.player.classId].basic.school, dst: e.target != null ? ref(e.target) : null, aoe: !!(sp && sp.tags && sp.tags.includes('aoe')), tags: sp ? sp.tags : [], resAfter: kind === 'spell' ? res : undefined,
            engage: e.engage || null, free: !!e.free, mult: e.free ? e.mult ?? null : null }); // free (M2b v6): Packed Satchel's free potion, the round goes on; mult (M2b v8): its strength
          break;
        }
        case 'petAction': out.push({ t: 'action', src: ref('pet'), kind: 'attack', name: 'Pet attack', dst: ref(e.target) }); break;
        case 'enemyAction': {
          const it = prevIntent(e.u) || {};
          // support: an action that heals, shields or braces an enemy (no projectile toward the player's side)
          out.push({ t: 'action', src: ref(e.u), kind: it.cast ? 'cast' : 'attack', id: e.id, name: e.name, dst: it.target === 'pet' ? ref('pet') : ref('player'), heavy: !!it.heavy, school: it.school || 'phys', boss: it.id === 'boss',
            support: !!it.support });
          break;
        }
        case 'damage': {
          const k = key(e.dst); const after = Math.max(0, (hp.get(k) ?? 0) - (e.amount || 0)); hp.set(k, after);
          out.push({ t: 'damage', src: ref(e.src), dst: ref(e.dst), amount: e.amount || 0, absorbed: e.absorbed || 0, crit: !!e.crit, tick: !!e.tick, immune: !!e.immune, school: e.school || 'phys',
            name: e.spell === 'pet' ? (s.player.pet ? C.PET[s.player.pet.id].name : 'Pet') : e.spell === 'brand' ? 'Brand of the Hollow' : spellName(e.spell), hpAfter: after, maxHp: max.get(k) });
          if (e.sidestep) out.push({ t: 'msg', text: "Death's Sidestep! You slip away.", kind: 'good' });
          break;
        }
        case 'miss': out.push({ t: 'damage', src: ref(e.src), dst: ref(e.dst), amount: 0, miss: true, dodge: !!e.dodge, name: e.spell === 'pet' ? 'Pet' : spellName(e.spell), school: 'phys', hpAfter: hp.get(key(e.dst)), maxHp: max.get(key(e.dst)) }); break;
        case 'heal': { const k = key(e.dst); const m = max.get(k) ?? Infinity; const after = Math.min(m, (hp.get(k) ?? 0) + (e.amount || 0)); hp.set(k, after); out.push({ t: 'heal', dst: ref(e.dst), amount: e.amount || 0, name: e.spell ? spellName(e.spell) : lastUsed || 'Healing', hpAfter: after, maxHp: max.get(k), maimed: !!e.maimed }); break; }
        case 'petRevive': hp.set('pet', e.hp); out.push({ t: 'heal', dst: ref('pet'), amount: e.hp, name: 'Revive', hpAfter: e.hp, maxHp: max.get('pet') }); break;
        case 'mana': res = Math.max(0, res + (e.amount || 0)); out.push({ t: 'resource', amount: e.amount, after: res }); break;
        case 'status': out.push({ t: 'status', dst: ref(e.u), id: e.id, op: e.on ? 'add' : 'remove', stacks: e.stacks }); break;
        case 'interrupt': out.push({ t: 'interrupt', dst: ref(e.u), name: (prevIntent(e.u) || {}).name || 'cast' }); break;
        case 'skip': out.push({ t: 'skip', src: ref(e.u), reason: 'Time stopped' }); break;
        case 'channel': out.push({ t: 'channel', src: ref(e.u), name: e.name, step: e.step }); break;
        // R5-2b C (draft): the demo's finale boss calls his adds (`finale`, `by` his name: the Mudlings line)
        case 'summon': hp.set(`e${e.u}`, e.hp); max.set(`e${e.u}`, e.hp); out.push({ t: 'summon', idxs: [e.u], names: [e.name], signal: !!e.signal, ...(s.fight && s.fight.kind === 'finale' && e.by === 0 ? { finale: true, by: enemyName(0) } : {}) }); break;
        // R5-2b C3 (draft): STAGGERED stacks an enemy starts with (the finale boss after the Sunken Weir was cleared)
        case 'preStagger': out.push({ t: 'weir', dst: ref(e.u), who: enemyName(e.u), stacks: e.stacks, why: e.why || null }); break;
        case 'despawn': out.push({ t: 'death', dst: ref(e.u), name: enemyName(e.u), despawn: true }); break;
        case 'linked': out.push({ t: 'linked', on: !!e.on, n: e.n ?? null }); break;
        case 'shield':
          // Bolster (combat v2): the mender's shield on its weakest ally
          if (e.spell === 'bolster') out.push({ t: 'bolster', src: ref(e.by), dst: ref(e.u), amount: e.amount || 0, by: enemyName(e.by), name: enemyName(e.u) });
          out.push({ t: 'status', dst: ref(e.u), id: 'WARD', op: 'add' }); break;
        // combat v2 (engine-api.md 5): control cancelled an entry, an entry was replaced, a window opened, a trap sprang, a Signal
        case 'cancel': out.push({ t: 'cancel', dst: ref(e.u), who: enemyName(e.u), name: e.name, by: e.by, offBalance: !!e.offBalance, turn: e.turn }); break;
        case 'replace': out.push({ t: 'replace', dst: ref(e.u), who: enemyName(e.u), fromName: e.fromName, toName: e.toName, reason: e.reason }); break;
        case 'offBalance': out.push({ t: 'offBalance', dst: ref(e.u), who: enemyName(e.u), why: e.why, name: e.name || null }); break;
        case 'trapSprung': out.push({ t: 'trapSprung', dst: ref(e.u), who: enemyName(e.u), disrupt: !!e.disrupt }); break;
        // combat v2.1 (rules 7.12, engine-api.md 5): a wind-up answered (a STAGGERED stack) or landed (an EMPOWERED stack);
        // the stack's status event comes first. why/by: what answered it (interrupt, control, trap, disrupt, silenced, avoided)
        // R5-2b B1 (draft): an item that answered (Stillchime, `by` its id) is named as a spell is
        case 'stagger': case 'empower':
          out.push({ t: 'windup', result: e.t === 'stagger' ? 'answered' : 'landed', dst: ref(e.u), who: enemyName(e.u), id: e.id, name: e.name, turn: e.turn,
            why: e.why || null, by: e.by ?? null, byName: e.by && (C.SPELL[e.by] || (C.ENGAGE_OPTION || {})[e.by] || C.CONSUMABLE[e.by]) ? (C.SPELL[e.by] || (C.ENGAGE_OPTION || {})[e.by] || C.CONSUMABLE[e.by]).name : null,
            stacks: e.stacks || 1, value: e.value || 0, deathblow: !!e.deathblow, maimed: !!e.maimed });
          break;
        case 'signal': out.push({ t: 'signal', src: ref(e.u), who: enemyName(e.u), adds: e.adds || 1 }); break;
        // R5-2b B (draft; the demo hall): Stillchime rung (`now`: the wind-up of this turn; else a later one, stopped when its
        // turn comes), a Finer Training lesson that fired (Cut Short, Thawfire, Pounce), the run's Bearing at Set out
        case 'chime': out.push({ t: 'chime', dst: ref(e.u), who: enemyName(e.u), name: e.name, now: !!e.now, round: e.round, left: e.left, item: (C.CONSUMABLE.hushbell || {}).name || 'Stillchime' }); break;
        // R6-2 (draft): Thawfire without Finer Training (every demo Mage with the rotation): shown as the lesson's float and log
        case 'thaw': out.push({ t: 'lesson', id: 'thawfire', name: 'Thawfire', dst: ref(e.u), who: e.u != null ? enemyName(e.u) : null, pct: e.pct, base: true }); break;
        case 'lesson': { const l = Object.values(C.LESSON || {}).find((x) => x.id === e.id) || { name: e.id };
          out.push({ t: 'lesson', id: e.id, name: l.name, dst: ref(e.u), who: e.u != null ? enemyName(e.u) : null, cp: e.cp ?? null, cd: e.cd ?? null }); break; }
        case 'bearing': out.push({ t: 'msg', text: TXT.bearingSetOut((C.BEARING[e.id] || {}).name || e.id), kind: 'info', quiet: true }); break;
        case 'enrage': out.push({ t: 'status', dst: ref(e.u), id: 'ENRAGED', op: 'add' }); break;
        case 'image': out.push({ t: 'damage', src: ref(e.src), dst: ref('player'), amount: 0, miss: true, name: 'Mirror image', school: 'arcane', hpAfter: hp.get('player'), maxHp: max.get('player') }); break;
        case 'phaseChange': out.push({ t: 'bossPhase', phase: e.phase, name: e.phase === 2 ? 'The Dimming' : 'Eclipse', text: e.phase === 2 ? TXT.linkedText(data.rules, 'banner') : 'The light dies. Oruvath grows stronger every round.' }); break;
        case 'death':
          if (e.u === 'player') { out.push({ t: 'death', dst: ref('player'), name: s.player.name }); if (s.phase === 'SUMMARY' || s.phase === 'ENDED') out.push({ t: 'defeat' }); }
          else { hp.set(key(e.u), 0); out.push({ t: 'death', dst: ref(e.u), name: e.name || enemyName(e.u) }); }
          break;
        case 'resurrect': hp.set('player', s.player.hp); out.push({ t: 'resurrect', source: { boon: 'Ember of Return', second_breath: 'Second Breath', ember: 'Ember of Return' }[e.source] || 'A resurrection', hpAfter: s.player.hp, maxHp: s.player.d.maxHp }); break;
        // heat (rules 1.7.3): the extra XP and gold of a node entered Hot or Scorched, carried by the events as `heat`
        case 'xp': if (e.amount > 0) out.push({ t: 'xp', amount: e.amount, rested: e.rested || 0, why: e.why, heat: e.heat || 0 }); break;
        // engine-2026-11-15 UI need 2: the trainer's offer as at this level (R.trainerView(state, level)), for its banner
        // Legacy (engine-api.md 15.2, UI need 4): heroLevel (the banner's), talentPoints (2+ at once), the hero's xpToNext
        // Economy v2 (engine-2026-11-19c UI need 6): the banner's lines: health and mana before and after (maxHp - hpGain), the
        // class spells whose hero learn level (R.learnLevel) is this level (heroSpells) and the known spells a trainer can
        // rank up at it (ranks: trainerView's `train`)
        case 'levelUp': out.push({ t: 'levelUp', level: e.level, ...(e.heroLevel != null ? { heroLevel: e.heroLevel, talentPoints: e.talentPoints || 0, xpToNext: R.heroXpToNext(e.heroLevel),
          hpGain: e.hpGain || 0, maxMana: e.maxMana || 0, manaGain: e.manaGain || 0,
          heroSpells: Object.values(C.SPELL).filter((sp) => sp.cls === s.player.classId && sp.source === 'class' && R.learnLevel(s, sp.id) === e.heroLevel).map((sp) => sp.name),
          ranks: (() => { try { return R.trainerView(s, e.level).train.length; } catch { return 0; } })(), ...(e.cap ? { cap: e.cap } : {}) } : {}), talentPoint: !!e.talentPoint, trainer: (() => { try { return R.trainerView(s, e.level); } catch { return null; } })(), newSpells: Object.values(C.SPELL).filter((sp) => sp.cls === s.player.classId && sp.source === 'class' && sp.lvl === e.level).map((sp) => sp.name), hp: s.player.hp, maxHp: s.player.d.maxHp }); break;
        // Legacy (legacy.md 1.3; UI need 4): XP past level 25 pays one more level line at the run's end (draft line)
        case 'heroMax': out.push({ t: 'msg', text: `Past level ${C.HERO_MAX_LEVEL}: +${C.LEGACY_PER_LEVEL} Legacy points at the end of the run.`, kind: 'good' }); break;
        case 'gold': if (e.amount > 0 && e.why !== 'sell') out.push({ t: 'gold', amount: e.amount, why: e.why, heat: e.heat || 0 }); break; // a sale says its price itself
        // R6-6 (draft): the room made for a chosen reward, one log line (its sale's own `sell` line is left out)
        case 'room': { const text = TXT.roomLog(e); if (text) out.push({ t: 'msg', text, kind: 'info', quiet: true }); break; }
        case 'loot': if (e.to === 'gold') break; out.push({ t: 'gotItem', uid: e.item.uid, name: e.item.name || (C.CONSUMABLE[e.item.id] || {}).name || 'item', rarity: e.item.rarity || 'common', to: e.to, heatUp: local.heatUp.get(e.item.uid) || null }); break;
        case 'victory': out.push({ t: 'victory' }); break;
        // Legacy (draft line); bugs 2026-11-19 (s0236, s0247): a log line only, no toast over the summary
        case 'abandon': out.push({ t: 'msg', text: 'You abandon the run.', kind: 'info', quiet: true }); break;
        case 'fled': out.push({ t: 'flee', ok: true }); break;
        case 'questComplete': out.push({ t: 'msg', text: 'Quest complete!', kind: 'good' }); break;
        case 'story': out.push({ t: 'msg', text: 'Zone story complete: a rare reward awaits.', kind: 'good' }); break;
        case 'dungeonClear': out.push({ t: 'msg', text: 'Dungeon cleared!', kind: 'good' }); break;
        case 'boon': out.push({ t: 'boon', id: e.id, name: e.name || (C.BOON[e.id] || {}).name }); break;
        case 'trap': out.push({ t: 'damage', src: ref(null), dst: ref('player'), amount: e.amount, name: 'Needle trap', school: 'phys', hpAfter: s.player.hp, maxHp: s.player.d.maxHp }); break;
        case 'rest': out.push({ t: 'rest', rested: e.rested }); break;
        case 'learn': out.push({ t: 'learn', id: e.spellId || e.spell, name: spellName(e.spellId || e.spell), ...(e.free ? { free: true } : {}) }); break;
        // R7-4d (design-2026-12-12-r7.md 2.4, D208/D209, draft): a level-up's spells placed in autoplay's order: one toast
        case 'bar': if (e.by === 'level') { const text = TXT.barMovedLine(events.filter((x) => x.t === 'learn' && x.by === 'level').map((x) => ({ name: spellName(x.spellId || x.spell), key: e.bar.indexOf(x.spellId || x.spell) + 1 })).filter((x) => x.key > 0)); if (text) out.push({ t: 'msg', text, kind: 'info' }); } break;
        // R7-4c (draft): the lead's wind-up answered (the fight's later drops one rarity step up): the log line; the recap reads the event
        case 'leadStopped': out.push({ t: 'msg', text: TXT.LEAD_STOPPED, kind: 'good', quiet: true }); out.push({ t: 'leadStopped', u: e.u, by: e.by }); break;
        case 'train': out.push({ t: 'train', id: e.spellId || e.spell, name: spellName(e.spellId || e.spell), rank: e.rank || '' }); break;
        case 'buy': out.push({ t: 'buy', name: itemName(e.item), price: e.price || 0 }); break;
        case 'sell': if (roomSold.has(e.item)) break; out.push({ t: 'sell', name: itemName(e.item), gold: e.value || 0 }); break;
        case 'equip': out.push({ t: 'equip', name: itemName(e.item) }); break;
        case 'talent': out.push({ t: 'talent', name: (C.TALENT[e.talentId || e.id] || {}).name || 'talent', rank: e.rank || '' }); break;
        case 'useItem': lastUsed = consName(e.item) || 'An item'; out.push({ t: 'used', name: lastUsed }); break;
        case 'zone': out.push({ t: 'zone' }); break;
        // start camp and contracts (prep, engine-api.md 5): the screens show PREP's own steps; these say what changed
        case 'contract': { const m = contractMsg(e, s); if (m) out.push(m); break; }
        case 'prep':
          // D152: a lean first run's Set out names no contracts or Reserve (it has neither)
          // Economy v2 (legacy.md 4.7 E6.1): one name, "camp points" (content texts.economy.set_out)
          if (e.what === 'setOut') out.push({ t: 'msg', text: e.first ? 'You set out.' : econOn(s) ? TXT.econLine(CONTENT.texts, 'set_out', { contracts: e.contracts, points: e.reserve }) : `You set out with ${e.contracts} ${TXT.plural(e.contracts, 'contract')} and ${e.reserve} ${TXT.plural(e.reserve, 'point')} of Reserve.`, kind: 'good' });
          break;
        // M3 guided run (engine-api.md 14): the beats (onboarding.js reads them), the rescue, the skip and the guide's end
        case 'beat': out.push({ t: 'beat', id: e.id, what: e.what, line: e.line ?? null }); break;
        case 'rescue': out.push({ t: 'rescue', tolls: e.tolls, to: e.to, node: e.node, kept: e.kept || [] }); break; // R7-2 item 4: the charges it spared
        // D147 (engine-2026-11-14, UI need 1): why 'rescues' when ONB_RESCUE_MAX rescues ended the guide, with the count
        case 'guideSkipped': out.push({ t: 'guideSkipped', why: e.why || null, rescues: e.rescues ?? null }); break;
        case 'guideEnd': out.push({ t: 'guideEnd' }); break;
        // D152 (changes-m3-v2.md 3.4, 1.4; engine-2026-11-14f UI needs 6, 10): the Dimming's fall-back after a rescue, and
        // Gorrak's bounty on a first run (content guide.dimBackLine, guide.bountyLine; draft)
        case 'dimBack': out.push({ t: 'msg', text: guideLine('dimBackLine') || 'The dark falls back.', kind: 'good' }); break;
        // D153 (engine-2026-11-17 UI need 2): the road's share (road: true, at zone 2's hub) has its own line, guide.bountyRoadLine
        case 'bounty': out.push(e.road ? { t: 'msg', text: (guideLine('bountyRoadLine') || 'The Bellwrights pay Gorrak\'s bounty: +{xp} XP.').replace('{xp}', String(e.xp || 0)), kind: 'good', bountyRoad: true }
          : { t: 'msg', text: guideLine('bountyLine') || "Gorrak's bounty.", kind: 'good' }); break; // the XP and gold lines follow their own events
        case 'spyglass': out.push({ t: 'msg', text: `Spyglass: ${e.seen.length ? `${e.seen.length} more ${TXT.plural(e.seen.length, 'place')} in view` : 'nothing new in view'} · ${e.charges} ${TXT.plural(e.charges, 'look')} left`, kind: 'good' }); break;
        default: break;
      }
    }
    return out;
  }
  /**
   * Demo blind round 3 R3-5 (draft): a held contract the Dimming has just made impossible (contractView `lost`) is said at once,
   * once, as a contract event 'lost' (the engine's step has no event for it: the Dimming spreads with the tolls).
   */
  function noteLostContracts(events) {
    if (!st.exp || !st.exp.contracts || !st.exp.contracts.length) return;
    const cv = contractsOf(st); if (!cv) return;
    for (const c of cv.contracts) {
      if (!c.lost) continue;
      const key = `${st.seed}:${c.id}`;
      if (local.lostSeen.has(key)) continue;
      local.lostSeen.add(key);
      events.push({ t: 'contract', what: 'lost', id: c.id, z: c.z, kind: c.kind });
    }
  }
  /** A contract event (prep) as a toast and log line, named as the tracker names it; take and drop at PREP say nothing. */
  function contractMsg(e, s) {
    if (s.phase === 'PREP' && (e.what === 'take' || e.what === 'drop')) return null;
    const cv = contractsOf(s);
    const c = cv ? cv.contracts.find((x) => x.id === e.id) : null;
    const name = c ? TXT.contractTitle(c, CONTENT) : TXT.CONTRACT_KIND[e.kind] || 'A contract';
    switch (e.what) {
      case 'take': return { t: 'msg', text: `Contract taken: ${name}`, kind: 'good' };
      case 'site': return { t: 'msg', text: `${name}: ${e.progress} of ${e.need} ${e.need === 1 ? 'place' : 'places'} won`, kind: 'good' };
      case 'complete': return { t: 'msg', text: `Contract complete: ${name}`, kind: 'good' };
      case 'expire': return { t: 'msg', text: `Contract expired: ${name}`, kind: 'info' };
      case 'lost': return { t: 'msg', text: `${TXT.LOST_TO_DIMMING}: ${name}`, kind: 'warn' }; // R3-5 (draft): toast and log
      case 'abandon': return { t: 'msg', text: `Contract given up: ${name}`, kind: 'info' };
      default: return null;
    }
  }

  // ---------------------------------------------------------------- actions
  function apply(action, events) {
    const before = st;
    const r = R.step(st, action);
    st = r.state;
    local.engineLog.push(JSON.parse(JSON.stringify(action)));
    if (action.type === 'CHOOSE_REWARD') local.spoils = null; // R4-3: the spoils were shown in the reward's panel
    events.push(...r.events);
    for (const e of r.events) if (e.t === 'node' && e.heat && st.zone) local.nodeHeat.set(e.id != null ? `${st.zone.z}:#${e.id}` : `${st.zone.z}:${e.r}:${e.l}`, e.heat);
    // Legacy (legacy.md 1.5; UI need 5): the hero checkpoint at every zone and Camp arrival is stored at once, so a closed
    // browser loses at most the zone in progress (not a dev run: its profile stays as it was)
    if (st.legacy && !st.dev && st.profile && st.profile.v >= 3 && r.events.some((e) => e.t === 'zone' || e.t === 'camp')) saveProfile(st.profile);
    noteTally(before, r.events);
    storeRunEnd();
    heatSteps(before, action, r);
    noteLostContracts(events);
    return r;
  }

  /**
   * R7-6b (docs/handoffs/design-2026-12-12-r7.md 4.2, D209, draft): what a demo run did that the hall's suggestion reads, from
   * the engine's events and state after each step (kept with the saved run): wind-ups stopped (`stagger`), Deathblows that
   * landed (`empower` with `deathblow`) and the lowest health share in a fight (a death or the guide's rescue: 0). Presentation:
   * nothing is sent to the engine.
   */
  function noteTally(before, evs) {
    if (!st.demo || !st.player) return;
    const t = local.tally || (local.tally = { stopped: 0, db: 0, low: 1 });
    for (const e of evs) {
      if (e.t === 'stagger') t.stopped += 1;
      else if (e.t === 'empower' && e.deathblow) t.db += 1;
      else if ((e.t === 'death' && e.u === 'player') || e.t === 'rescue') t.low = 0;
    }
    const p = st.player;
    if (((before && before.fight) || st.fight) && p.d && p.d.maxHp > 0) t.low = Math.min(t.low, Math.max(0, p.hp) / p.d.maxHp);
  }
  /**
   * R7-6b (design 4.2, draft): the demo hall's entries that fit the run just played, in the design's order, each with why:
   * a Deathblow landed or health under half (Stillchime), two or more wind-ups stopped (Finer Training), a potion drunk, a
   * rescue or a death (Packed Satchel), else Style Token. [] outside a demo run.
   */
  function hallFit(s) {
    if (!s.demo || !s.player) return [];
    const t = local.tally || { stopped: 0, db: 0, low: 1 }; const x = s.stats || {};
    const out = [];
    if (t.db > 0) out.push({ id: 'hushbell', why: 'deathblow', n: t.db });
    else if (t.low <= 0) out.push({ id: 'hushbell', why: 'fell' }); // a death or the guide's rescue: health under half, said plainly
    else if (t.low < HALL_FIT_LOW_HP) out.push({ id: 'hushbell', why: 'lowHp' });
    if (t.stopped >= HALL_FIT_STOPPED) out.push({ id: 'lesson', why: 'stopped', n: t.stopped });
    if ((x.potionsUsed || 0) > 0) out.push({ id: 'satchel', why: 'potion', n: x.potionsUsed });
    else if ((x.resUsed || 0) > 0 || (s.tutorial && s.tutorial.rescues > 0)) out.push({ id: 'satchel', why: 'rescue' });
    else if (s.outcome === 'death') out.push({ id: 'satchel', why: 'death' });
    out.push({ id: 'bearing', why: 'style' });
    return out;
  }

  /**
   * D175 (BUG-QA-12; demo.md 5.3: the run end is a checkpoint): the step that ends the run (a death, Abandon, the demo's
   * end, a victory) stores at once what END_RUN will store, before the summary shows: the profile of a dry END_RUN (hero
   * levels and XP, Legacy points, the welcome, the guide) and the run in the run log. F5 or a closed tab on the summary
   * keeps it; the summary's button (END_RUN) then stores the same profile again and does not log the run twice. Stored again
   * if the run's state changes on the summary (the same profile; local.ended.of is the state it was computed from).
   */
  function storeRunEnd() {
    if (st.phase !== 'SUMMARY' || (local.ended && local.ended.of === st)) return;
    let r = null;
    try { r = R.step(st, { type: 'END_RUN' }).state; } catch { return; }
    if (!r.result || !r.result.profile) return;
    const was = local.ended;
    local.ended = { of: st, profile: r.result.profile, logged: !!(was && was.logged), guide: was ? was.guide : null };
    saveProfile(local.ended.guide ? R.setGuide(r.result.profile, local.ended.guide) : r.result.profile);
    if (!local.ended.logged && !r.result.summary.dev) { recordRun(r.result.summary); local.ended.logged = true; } // a dev run stays out of the log
  }

  /**
   * Items that heat raised one rarity in this engine step (rules 8.4, expedition.md H.3), recorded in local.heatUp for the
   * loot window, the reward cards and item tooltips. The engine does not mark the step on the item (engine-api.md 11.3:
   * the rarity is the final one), so the bridge asks the engine the same step with the node entered in Clear: the heat
   * draw is made in every state and the loot stream does not depend on heat (rules 8.4), so the same items roll and an
   * item whose rarity differs is one that heat raised. Only in a node entered Hot or Scorched (the only states with a
   * HEAT_RARITY_UP above 0), and only when the step rolled items. Interim until the engine marks the step itself
   * (hand-off ui-2026-11-10f); any failure marks nothing.
   */
  function heatSteps(before, action, r) {
    // reward choices of the node (quest items, then the story's), and the items that existed before the step (taking,
    // choosing or equipping an item rolls nothing)
    const rw = (x) => (x && x.node && x.node.rewards ? x.node.rewards.filter((set) => set.kind === 'items').flatMap((set) => set.items) : []);
    const p0 = before.player;
    const known = new Set([...(p0 ? [...(p0.bag || []), ...Object.values(p0.equipped || {})] : []), ...(before.loot || []), ...rw(before)].filter(Boolean).map((it) => it.uid));
    const drops = r.events.filter((e) => e.t === 'loot' && e.item && e.item.kind === 'gear' && !known.has(e.item.uid));
    const choices = rw(r.state).filter((it) => it.kind === 'gear' && !known.has(it.uid));
    if (!drops.length && !choices.length) return;
    const entered = r.events.find((e) => e.t === 'node');
    const paid = before.node ? before.node.heat : entered ? entered.heat : null;
    const rate = paid && C.HEAT_RARITY_UP ? C.HEAT_RARITY_UP[paid] || 0 : 0;
    if (!(rate > 0)) return;
    try {
      const alt = R.deserialize(R.serialize(before), before.content);
      if (alt.node) { alt.node.heat = 'clear'; if (alt.fight) alt.fight.heat = 'clear'; } else alt.time = Math.min(0, alt.zone && alt.zone.start != null ? alt.zone.start : 0); // a node entered now enters Clear
      const ar = R.step(alt, action);
      const altDrops = ar.events.filter((e) => e.t === 'loot' && e.item && e.item.kind === 'gear' && !known.has(e.item.uid));
      if (altDrops.length === drops.length) drops.forEach((e, i) => { if (e.item.rarity !== altDrops[i].item.rarity) local.heatUp.set(e.item.uid, paid); });
      const altChoices = rw(ar.state).filter((it) => it.kind === 'gear' && !known.has(it.uid));
      if (altChoices.length === choices.length) choices.forEach((it, i) => { if (it.rarity !== altChoices[i].rarity) local.heatUp.set(it.uid, paid); });
    } catch { /* the interim lookup failed: no item is marked */ }
  }
  function translate(a) {
    const p = st.player;
    switch (a.type) {
      case 'HUB_SERVICE': return { type: 'SERVICE', service: a.service };
      case 'CONTINUE': return { type: 'NEXT_FIGHT' };
      case 'CHOOSE_REWARD': return a.equip ? { type: 'CHOOSE_REWARD', index: a.i, equip: true } : { type: 'CHOOSE_REWARD', index: a.i }; // equip: Legacy bugs 2026-11-19
      case 'BUY': return { type: 'BUY', index: a.i };
      case 'SELL': return { type: 'SELL', itemId: a.uid };
      case 'EQUIP': return { type: 'EQUIP', itemId: a.uid };
      case 'DISCARD': return { type: 'DISCARD', itemId: a.uid };
      case 'USE_ITEM':
        if (st.fight) return { type: 'USE_ITEM', slot: a.slot, target: null };
        { const it = p && p.bag.find((x) => x.uid === a.uid); return { type: 'USE_ITEM', itemId: it ? it.id : a.itemId }; }
      case 'CAST': { const sp = C.SPELL[a.spellId]; return { type: 'CAST', spellId: a.spellId, target: sp && sp.target === 'enemy' ? (a.target ?? 0) : null }; }
      case 'ATTACK': return { type: 'ATTACK', target: a.target ?? 0 };
      case 'ENGAGE': {
        // engine-api.md 3: { type, option, target }, Pre-cast { type, option, spellId, target }; options without a target take null
        const o = (C.ENGAGE_OPTION || {})[a.option] || {};
        if (o.target === 'spell') return { type: 'ENGAGE', option: a.option, spellId: a.spellId, target: C.SPELL[a.spellId] && C.SPELL[a.spellId].target === 'enemy' ? (a.target ?? null) : null };
        return { type: 'ENGAGE', option: a.option, target: o.target === 'none' ? null : (a.target ?? null) };
      }
      case 'SET_NAME': return a.name ? { type: 'SET_NAME', name: String(a.name).slice(0, 24) } : null;
      case 'SET_SEED': return a.seed === null || a.seed === undefined || a.seed === '' ? null : { type: 'SET_SEED', seed: Number(a.seed) >>> 0 };
      default: return { ...a };
    }
  }

  /**
   * What Take all (LOOT_TAKE_ALL) does with the loot window now (demo blind round 2 R2-3): { take, left } pieces, by a dry
   * run of its LOOT_TAKE steps on a copy (stacks and free slots as the engine counts them). R5-1 item 2 (blind round 5
   * returning: "Your bags are full" with 6 of 16 slots used): `carry`, the names of the items a carry limit keeps out (one
   * Ember of Return; the engine's refusal says so), present only when there are any, so the window names the true reason.
   */
  function fitOf(s) {
    const list = s.loot || []; if (!list.length) return { take: 0, left: 0 };
    let c = s; let take = 0; let left = 0; const carry = [];
    for (const it of list) {
      const a = { type: 'LOOT_TAKE', itemId: it.uid };
      if (R.isLegal(c, a)) { c = R.step(c, a).state; take += it.qty || 1; } else {
        left += it.qty || 1;
        if (/^you can carry at most\b/.test(R.whyIllegal(c, a) || '')) carry.push(it.name || (C.CONSUMABLE[it.id] || {}).name || 'an item');
      }
    }
    return carry.length ? { take, left, carry } : { take, left };
  }

  /**
   * The log lines for loot left behind (before it is dropped): "Left behind (bags full): ..." and, R5-1 item 2 (draft), for
   * what a carry limit kept out, "Left behind (you carry one already): Ember of Return." (the engine's refusal says which).
   */
  function leftLines(left) {
    const nm = (x) => x.name || (C.CONSUMABLE[x.id] || {}).name || 'an item';
    const carried = left.filter((it) => /^you can carry at most\b/.test(R.whyIllegal(st, { type: 'LOOT_TAKE', itemId: it.uid }) || ''));
    const full = left.filter((it) => !carried.includes(it));
    return [...(full.length ? [TXT.leftBehindLine(full.map(nm))] : []), ...(carried.length ? [TXT.leftCarriedLine(carried.map(nm))] : [])];
  }

  /**
   * A UI action (step0), then the run saved (R7-3: after every step that succeeds; saveRun). The first write the storage
   * refuses adds one warning line (a toast and the log), once a page.
   */
  function step(action) {
    const r = step0(action);
    if (r && r.ok) {
      saveRun();
      if (local.saveFailed === 'new') { local.saveFailed = true; r.events = [...(r.events || []), { t: 'msg', text: TXT.RESUME_TEXT.cannotSave, kind: 'warn' }]; }
    }
    return r;
  }
  function step0(action) {
    const prev = view();
    const events = [];
    const tail = []; // UI events said after the step's own (convEvents)
    try {
      switch (action.type) {
        case 'ENGINE': apply(action.action, events); break;
        case 'CHOOSE_REWARD': {
          // demo blind round 4 R4-3 (draft): the loot shown in the reward's panel (loot.found: the items in the loot window) is
          // taken first, as Take all takes it (the engine chooses only with the window empty): what fits while a bag slot stays
          // free for the reward (none needed when it is put on), the rest left behind with one log line
          // R6-6 (draft): with the room rule on (R.rewardRoom) a slot is kept for the reward either way, as its card's line assumed
          const keep = action.equip && !(R.rewardRoom && R.rewardRoom(st)) ? 0 : 1;
          const left = [];
          for (const it of [...(st.loot || [])]) {
            const a = { type: 'LOOT_TAKE', itemId: it.uid };
            const fits = R.isLegal(st, a) && R.bagCapacity(R.step(st, a).state) - R.step(st, a).state.player.bag.length >= keep;
            if (fits) apply(a, events); else left.push(it);
          }
          const lines = leftLines(left);
          for (const it of left) apply({ type: 'LOOT_DROP', itemId: it.uid }, events);
          for (const text of lines) tail.push({ t: 'msg', text, kind: 'info', quiet: true });
          apply(translate(action), events);
          // blind Legacy v2 (2026-11-20, s0318, s0518, s0546): Equip now on a reward with full bags put the worn piece in
          // the loot window, a second "Items waiting" window after every reward. Equip now is offered only for an upgrade
          // (or an empty slot), so the piece it replaces is left behind at once, and one line says so (draft wording)
          const eq = action.equip ? events.find((e) => e.t === 'equip' && e.old) : null;
          const old = eq && (st.loot || []).find((x) => x.uid === eq.old);
          if (old && R.isLegal(st, { type: 'LOOT_DROP', itemId: old.uid })) {
            apply({ type: 'LOOT_DROP', itemId: old.uid }, events);
            tail.push({ t: 'msg', text: `Your old ${old.name || 'item'} is left behind (no room in your bags).`, kind: 'info', replaced: old.uid });
          }
          break;
        }
        case 'AUTO':
        case 'AUTO_WALK': { // R5-2d: AUTO_WALK as AUTO, with the walking mode's step (R.walkAction) at the end
          // test / bot helper: first close presentation windows, then let the engine pick
          if (local.hold && local.hold.node.step === 'chest') return step({ type: 'OPEN_CHEST' });
          if (local.hold) { local.hold = null; return { ok: true, events: [] }; }
          if (local.spoils && !(st.loot && st.loot.length)) { local.spoils = null; return { ok: true, events: [] }; }
          if (st.node && st.fight && !local.introSeen.has(nodeKey(st)) && NEEDS_INTRO.has(st.node.type) && (st.node.k || 0) === 0) { local.introSeen.add(nodeKey(st)); return { ok: true, events: [] }; }
          const a = action.type === 'AUTO_WALK' ? R.walkAction(st) : R.autoAction(st); if (!a) return { ok: false, error: 'Nothing to do' };
          // R7-5d (design-2026-12-12-r7.md 3.4, draft): a demo reward autoplay takes is named with what it does ("Took Fenreed
          // Gloves: +3 % damage.")
          let took = null;
          if (a.type === 'CHOOSE_REWARD' && R.lootDemo && R.lootDemo(st) && st.node && st.node.rewards && st.node.rewards[0] && st.node.rewards[0].kind === 'items') {
            const it = st.node.rewards[0].items[a.index];
            if (it && it.kind === 'gear') { let d = null; try { d = R.upgradeDelta(st, it); } catch { d = null; } took = TXT.tookLine(it.name, TXT.deltaWords(d)); }
          }
          const r = step({ type: 'ENGINE', action: a });
          if (took && r && r.ok) r.events = [...(r.events || []), { t: 'msg', text: took, kind: 'good' }];
          return r;
        }
        case 'ACCEPT':
          if (!st.node || !st.fight || local.introSeen.has(nodeKey(st))) return { ok: false, error: 'Nothing to accept' };
          local.introSeen.add(nodeKey(st));
          return { ok: true, events: [] };
        case 'OPEN_CHEST': {
          if (!local.hold || local.hold.node.step !== 'chest') return { ok: false, error: 'No chest here' };
          const h = local.hold; local.hold = null;
          local.spoils = { title: 'Treasure chest', node: { ...h.node, step: 'opened' }, combat: null, gold: h.gold, xp: 0, trap: h.trap > 0, items: h.items, junk: h.junk || null };
          const evs = [{ t: 'chest', gold: h.gold }];
          if (h.trap > 0) evs.push({ t: 'damage', src: { side: 'env', idx: 0 }, dst: { side: 'player', idx: 0 }, amount: h.trap, name: 'Needle trap', school: 'phys', hpAfter: st.player.hp, maxHp: st.player.d.maxHp });
          // the chest's gold and loot as the log says them, now that it is open (held back on entry, above)
          evs.push(...convEvents(view(), (h.held || []).filter((e) => e.t !== 'trap'), st));
          if (h.sellLine) evs.push(h.sellLine);
          return { ok: true, events: evs };
        }
        case 'LEAVE':
          if (local.hold && local.hold.node.type === 'rest') { local.hold = null; return { ok: true, events: [] }; }
          apply({ type: 'LEAVE' }, events); break;
        case 'LOOT_TAKE': {
          const v = view(); const it = lootItems(v)[action.i];
          if (!it || !it.pending) return { ok: false, error: 'Already in your bags' };
          if (it.uids && it.uids.length > 1) {
            // a stack of junk pieces: take each piece the bags can hold; a refusal on the first names the reason
            const ok = it.uids.filter((u) => R.isLegal(st, { type: 'LOOT_TAKE', itemId: u }));
            if (!ok.length) { apply({ type: 'LOOT_TAKE', itemId: it.uid }, events); break; }
            for (const u of ok) apply({ type: 'LOOT_TAKE', itemId: u }, events);
            break;
          }
          apply({ type: 'LOOT_TAKE', itemId: it.uid }, events); break;
        }
        case 'LOOT_EQUIP': { const v = view(); const it = lootItems(v)[action.i]; if (!it) return { ok: false, error: 'No such item' }; apply({ type: 'EQUIP', itemId: it.uid }, events); break; }
        case 'LOOT_DROP': { const v = view(); const it = lootItems(v)[action.i]; if (!it || !it.pending) return { ok: false, error: 'No such item' }; for (const u of it.uids || [it.uid]) apply({ type: 'LOOT_DROP', itemId: u }, events); break; }
        case 'SELL_SPARE': {
          // R5-1 item 5 (draft): one press, one log line with the total (as the junk sale when a vendor opens)
          const sv = R.spareView(st);
          if (!sv) return { ok: false, error: 'Nothing to sell: no junk and no gear your class cannot use.' };
          const sold = [];
          apply({ type: 'SELL_SPARE' }, sold);
          events.push(...sold.filter((e) => e.t !== 'sell'));
          tail.push({ t: 'sell', name: TXT.spareSoldName(sv.count), gold: sold.filter((e) => e.t === 'sell').reduce((a, e) => a + (e.value || 0), 0) });
          break;
        }
        case 'LOOT_TAKE_ALL': {
          // Demo blind round 2 R2-3 (skipper re-test: "Space stops working with full bags"; draft): Space always moves on. It
          // takes what fits and leaves the rest (the window's foot said so before the press); one log line names what stayed
          const left = [];
          for (const it of [...(st.loot || [])]) { if (R.isLegal(st, { type: 'LOOT_TAKE', itemId: it.uid })) apply({ type: 'LOOT_TAKE', itemId: it.uid }, events); else left.push(it); }
          const lines = leftLines(left);
          for (const it of left) apply({ type: 'LOOT_DROP', itemId: it.uid }, events);
          for (const text of lines) tail.push({ t: 'msg', text, kind: 'info', quiet: true });
          local.spoils = null;
          break;
        }
        case 'LOOT_CLOSE':
          for (const it of [...(st.loot || [])]) apply({ type: 'LOOT_DROP', itemId: it.uid }, events);
          local.spoils = null;
          break;
        case 'END_RUN': {
          const before = st.profile ? balanceOf(st.profile) : 0;
          // R7-6b (draft): the run's suggestion for the hall ("Suggested" on its card until the next run starts)
          const nh = st.phase === 'SUMMARY' ? ((afterRun(st) || {}).nextHall || null) : null;
          if (st.phase === 'SUMMARY') local.suggest = nh && nh.why ? { id: nh.id, name: nh.name, why: { ...nh.why } } : null;
          if (st.phase === 'SUMMARY') apply({ type: 'END_RUN' }, events);
          const keep = st.create ? { classId: st.create.classId, petId: st.create.petId } : {};
          if (st.result && st.result.profile) {
            const sum = st.result.summary;
            // D175: the run end was stored when the run ended (storeRunEnd): the same profile again (with "Play the guide
            // again" if it was chosen on the summary), and the run is not logged twice
            const ended = local.ended;
            profile = ended && ended.guide ? R.setGuide(st.result.profile, ended.guide) : st.result.profile; saveProfile(profile); refreshPets();
            if (!sum.dev && !(ended && ended.logged)) recordRun(sum); // a dev run (engine-api.md 12) stays out of the run log
            // from: the hero's level at the run's start (Legacy; hero select's "Level 4 → 7", legacy.md 4.7 E6.4)
            local.lastRun = { n: ++local.runNo, name: sum.name, classId: sum.classId, className: sum.className, outcome: sum.outcome, level: sum.hero ? sum.hero.level : sum.level, from: sum.hero && sum.hero.start ? sum.hero.start.level : null,
              gained: st.result.echoes, before, after: balanceOf(profile), firstKill: ((sum.echoes && sum.echoes.lines) || []).some((l) => l.id === 'firstKill'), dev: !!sum.dev };
          }
          st = mkRun(randomSeed(), keep); // the next run starts on the same class
          resetLocal();
          return { ok: true, events: [] };
        }
        case 'META_BUY': {
          // a meta unlock (rules 11.2), between runs only; the engine's offers say what can be bought
          if (st.phase !== 'CREATE') return { ok: false, error: 'Unlocks are bought between runs' };
          // R7-3: the saved run carries its own copy of the profile, and its end would write over a purchase made now
          if (pending) return { ok: false, error: 'Unlocks are bought between runs: continue your saved run, or choose New run first.' };
          const p0 = profile || R.newProfile();
          const was = R.metaOffers(p0);
          const o0 = was.find((o) => o.id === action.id);
          if (!o0) return { ok: false, error: 'No such unlock' };
          if (!o0.available) return { ok: false, error: o0.rank >= o0.ranks ? `${o0.name} is at its highest rank` : `${o0.name} is still locked` };
          if (!o0.affordable) return { ok: false, error: 'Not enough Echoes' };
          profile = R.buyMeta(p0, action.id);
          saveProfile(profile); refreshPets(); rebuildCreate();
          const now = R.metaOffers(profile); const o1 = now.find((o) => o.id === action.id);
          const opened = now.filter((o) => o.available && o.rank === 0 && !was.find((x) => x.id === o.id).available).map((o) => o.id);
          return { ok: true, events: [{ t: 'metaBuy', id: o1.id, name: o1.name, rank: o1.rank, ranks: o1.ranks, cost: o0.nextCost, echoes: balanceOf(profile), opened }] };
        }
        case 'SET_GUIDE': {
          // class select's "Guided first run" toggle (m3-onboarding.md 2.2): the run being created, rebuilt (class, pet, name,
          // seed and Oaths kept); the profile's guide changes only when the run starts (START_RUN below)
          if (st.phase !== 'CREATE') return { ok: false, error: 'The guide is chosen at class select' };
          guideOn = !!action.on; rebuildCreate();
          return { ok: true, events: [] };
        }
        case 'START_OVER': {
          // the demo's Settings, "Start over" (demo.md 2.4): every demo key cleared (profile, hints, history, settings) and
          // hero select with a new profile; the guided first run is offered again. Demo only (C.GATES.demo).
          if (!C.GATES.demo) return { ok: false, error: 'Start over is a demo setting' };
          store.clearDemo(); // R7-3: the saved run too (tbwcr.demo.run.*)
          profile = null; history = newHistory(); refund = null; guideOn = true; local.lastRun = null; local.runNo = 0;
          pending = null; savedNote = null; welcomeDue = false;
          refreshPets();
          st = mkRun(randomSeed()); resetLocal();
          return { ok: true, events: [] };
        }
        case 'GUIDE_AGAIN': {
          // Settings, "Play the guide again" (2.2): the profile's guide back to 'todo'; the next run (at class select: this
          // one) is guided. The welcome is not paid again (the profile keeps welcome: true).
          profile = R.setGuide(profile || R.newProfile(), 'todo'); guideOn = true;
          // D175: on the summary the stored profile is already the run end's (storeRunEnd): the guide goes back on that one,
          // and END_RUN keeps it
          if (local.ended) { local.ended.guide = 'todo'; saveProfile(R.setGuide(local.ended.profile, 'todo')); } else saveProfile(profile);
          if (st.phase === 'CREATE') rebuildCreate();
          return { ok: true, events: [], now: st.phase === 'CREATE' };
        }
        // R7-3 (draft): the saved run on the title. RESUME_RUN: the run lands where it was saved (its presentation state too), its
        // engine log starts with { type: 'LOAD', state } (a Node twin starts there), and the welcome says where the hero is
        case 'RESUME_RUN': {
          if (!pending || st.phase !== 'CREATE') return { ok: false, error: 'No saved run to continue' };
          const p0 = pending; pending = null; savedNote = null;
          st = p0.state; restoreLocal(p0.local);
          local.engineLog = [{ type: 'LOAD', state: R.serialize(st) }];
          noteLast(st);
          return { ok: true, events: [welcomeOf(st, 'resume')] };
        }
        // NEW_RUN: the title's "New run" (asked once there): a Legacy run ends as ABANDON_RUN ends it, as a death where the hero
        // stands (its Legacy points or Echoes paid, a Legacy hero kept, the run logged); every run (D207 follow-up)
        case 'NEW_RUN': {
          if (!pending || st.phase !== 'CREATE') return { ok: false, error: 'No saved run' };
          const s0 = pending.state; pending = null; savedNote = null;
          let ended = false;
          if (R.isLegal(s0, { type: 'ABANDON_RUN' })) {
            const before = s0.profile ? balanceOf(s0.profile) : 0;
            const s2 = R.step(R.step(s0, { type: 'ABANDON_RUN' }).state, { type: 'END_RUN' }).state;
            const sum = s2.result.summary;
            profile = s2.result.profile; saveProfile(profile); refreshPets();
            if (!sum.dev) recordRun(sum);
            local.lastRun = { n: ++local.runNo, name: sum.name, classId: sum.classId, className: sum.className, outcome: sum.outcome, level: sum.hero ? sum.hero.level : sum.level, from: sum.hero && sum.hero.start ? sum.hero.start.level : null,
              gained: s2.result.echoes, before, after: balanceOf(profile), firstKill: false, dev: !!sum.dev, abandoned: true };
            ended = true;
          }
          store.remove(runKey());
          st = mkRun(randomSeed(), { classId: s0.player.classId, petId: s0.player.pet ? s0.player.pet.id : null }); resetLocal();
          return { ok: true, events: [{ t: 'msg', text: !ended ? TXT.RESUME_TEXT.endedEchoes : s0.legacy ? TXT.RESUME_TEXT.ended : TXT.RESUME_TEXT.endedEchoes, kind: 'info' }] };
        }
        // SAVE_QUIT: the Esc menu's "Save and quit to title": the run saved as it stands and kept for the title's Continue (also
        // when the storage refused it: then until the page closes); the title shows class select's run underneath
        case 'SAVE_QUIT': {
          if (!inRun(st)) return { ok: false, error: 'No run in progress' };
          saveRun();
          const kept = saving ? !!store.get(runKey()) : false;
          pending = { state: st, local: snapLocal(), card: null, stored: kept };
          st = mkRun(randomSeed(), { classId: st.player.classId, petId: st.player.pet ? st.player.pet.id : null }); resetLocal();
          return { ok: true, events: [] };
        }
        case 'START_RUN': {
          // R7-3: a saved run waits on the title: it is continued or ended there first (RESUME_RUN, NEW_RUN), never lost here
          if (pending) return { ok: false, error: 'A saved run is waiting: continue it, or choose New run.' };
          // the toggle off at the start of a new profile's first run: a normal run, and the guide is 'skipped' (2.2)
          if (st.phase === 'CREATE' && !guideOn && guideTodo() && runMode.mapMode === 'expedition' && runMode.prep !== false) {
            profile = R.setGuide(profile || R.newProfile(), 'skipped'); saveProfile(profile); rebuildCreate();
          }
          apply({ type: 'START_RUN' }, events); refund = null; savedNote = null; local.suggest = null; // R7-6b: the hall's mark is the last run's
          noteLast(st);
          if (welcomeDue && st.player) tail.push(welcomeOf(st, 'new'));
          // the second camp's line (legacy.md 4.7 E6.2), once per profile: shown in this camp, the profile marked at once
          // (the run's copy too, so the zone checkpoints and END_RUN keep the mark)
          local.secondCamp = false;
          if (econOn(st) && st.phase === 'PREP' && st.profile && !st.dev && st.profile.runs === 1 && !st.profile.secondCampSeen && profile) {
            let pv = null; try { pv = R.prepView(st); } catch { pv = null; }
            if (pv && !pv.first) { local.secondCamp = true; st.profile.secondCampSeen = true; profile = { ...profile, secondCampSeen: true }; saveProfile(profile); }
          }
          break;
        }
        case 'SELECT_CLASS': {
          apply({ type: 'SELECT_CLASS', classId: action.classId }, events);
          if (action.classId === 'hunter' && !st.create.petId) apply({ type: 'SELECT_PET', petId: 'ridgewolf' }, events);
          break;
        }
        case 'SET_TARGET': return { ok: true, events: [] };
        // Legacy (legacy.md 1.5; engine-2026-11-18 UI need 7): the menu's "Abandon run" (asked once): the run ends as a death
        // where the hero stands; the summary's END_RUN pays its Legacy points. Whatever the screen held is let go
        case 'ABANDON_RUN': local.hold = null; local.spoils = null; apply({ type: 'ABANDON_RUN' }, events); break;
        case 'DEBUG_JUMP': return { ok: false, error: 'Debug jumps need the mock engine (?mock=1)' };
        default: {
          const a = translate(action);
          if (!a) return { ok: true, events: [] };
          apply(a, events);
        }
      }
    } catch (err) {
      if (err && err.code === 'ILLEGAL_ACTION') return { ok: false, error: castReason(st, err) };
      throw err;
    }
    // 2026-11-20 junk task (s0426): junk is sold when a vendor opens, in one step and one log line with the total
    if (st.service && st.service.kind === 'vendor' && st.player.bag.some((x) => x.kind === 'junk') && R.isLegal(st, { type: 'SELL_JUNK' })) {
      const n = st.player.bag.filter((x) => x.kind === 'junk').reduce((a, x) => a + (x.qty || 1), 0);
      const sold = [];
      apply({ type: 'SELL_JUNK' }, sold);
      const gold = sold.filter((e) => e.t === 'sell').reduce((a, e) => a + (e.value || 0), 0);
      tail.push({ t: 'sell', name: TXT.junkSoldName(n), gold });
    }
    const hold0 = local.hold;
    afterStep(prev, events);
    // Demo blind round 2 R2-3 (returning player item 5, skipper item 23; draft): junk never stays in the bags. Out of a fight,
    // the step's junk (bags and loot window) is sold at once at its vendor price (the engine's CASH_JUNK), in one log line;
    // its "You receive loot" lines are not said and its rows leave the spoils, which show one "junk sold" row instead
    const cash = cashJunk();
    let evs = events;
    if (cash) {
      // every junk piece of the step is sold (CASH_JUNK sells all of it; a piece that stacked onto another has its own uid)
      const sold = new Set([...cash.uids, ...events.filter((e) => e.t === 'loot' && e.item && e.item.kind === 'junk').map((e) => e.item.uid)]);
      evs = events.filter((e) => !(e.t === 'loot' && e.item && sold.has(e.item.uid)));
      const strip = (o) => { if (o && o.items) { o.items = o.items.filter((it) => !sold.has(it.uid) && it.kind !== 'junk'); o.junk = { count: ((o.junk && o.junk.count) || 0) + cash.count, gold: ((o.junk && o.junk.gold) || 0) + cash.gold }; } };
      if (local.hold && local.hold.node.step === 'chest') strip(local.hold); else if (local.spoils) strip(local.spoils);
    }
    const sellLine = cash ? { t: 'sell', name: TXT.junkSoldName(cash.count), gold: cash.gold } : null;
    // D144 (engine-2026-11-13d UI need 6): an unguarded chest is opened by the engine on entry, but the screen holds it
    // until "Open the chest": its gold, loot and trap wait for OPEN_CHEST (they were in the log before it was opened)
    if (local.hold && local.hold !== hold0 && local.hold.node.step === 'chest') {
      const inChest = (e) => e.t === 'loot' || e.t === 'trap' || (e.t === 'gold' && e.why === 'treasure');
      local.hold.held = evs.filter(inChest);
      if (sellLine) local.hold.sellLine = sellLine; // said when the chest is opened
      return { ok: true, events: [...convEvents(prev, evs.filter((e) => !inChest(e)), st), ...tail] };
    }
    return { ok: true, events: [...convEvents(prev, evs, st), ...tail, ...(sellLine ? [sellLine] : [])] };
  }

  /**
   * The junk auto-sale (demo blind round 2 R2-3): CASH_JUNK when the bags or the loot window hold junk and the engine allows
   * it (out of a fight). Returns { count, gold, uids } or null. Its events are not the step's: the sale is one log line.
   */
  function cashJunk() {
    if (!st.player || !st.player.bag || !(st.player.bag.some((x) => x.kind === 'junk') || (st.loot || []).some((x) => x.kind === 'junk'))) return null;
    if (!R.isLegal(st, { type: 'CASH_JUNK' })) return null;
    const out = [];
    apply({ type: 'CASH_JUNK' }, out);
    const e = out.find((x) => x.t === 'junkSold');
    return e ? { count: e.count, gold: e.value, uids: e.items } : null;
  }

  /** Presentation holds after a step: spoils window, rest screen, unopened chest. */
  function afterStep(prev, events) {
    const has = (t) => events.some((e) => e.t === t);
    const sum = (t, pred) => events.filter((e) => e.t === t && (!pred || pred(e))).reduce((a, e) => a + (e.amount || 0), 0);
    const items = events.filter((e) => e.t === 'loot').map((e) => item(e.item, st.player ? st.player.classId : 'rogue', { inBag: e.to === 'bag', pending: e.to === 'window' }));
    // D150 section 7 (engine-2026-11-14d UI need 17): the spoils' XP is the whole fight's (each kill's XP comes in the step of
    // the kill), the same sum the fight floated; a quest's, story's or contract's XP shows on its own window
    // D152 (engine-2026-11-14f UI need 10): Gorrak's bounty (why 'bounty') shows on its own window, not with the fight's
    const fightXp = (e) => e.why !== 'quest' && e.why !== 'story' && e.why !== 'contract' && e.why !== 'bounty';
    if (has('fight')) local.fightXp = 0;
    local.fightXp = (local.fightXp || 0) + sum('xp', fightXp);
    if (events.some((e) => e.t === 'questComplete')) local.reward = { xp: sum('xp', (e) => e.why === 'quest'), gold: sum('gold', (e) => e.why === 'quest' && e.amount > 0), storyXp: sum('xp', (e) => e.why === 'story') };
    // D152: Gorrak's bounty (event `bounty { xp, gold }`): its window shows what it paid
    const bty = events.find((e) => e.t === 'bounty' && !e.road); // D153: the road's share is not the victory's window
    if (bty) local.bounty = { xp: bty.xp || 0, gold: bty.gold || 0 };
    // contracts completed in this step (prep): each one's XP and gold (the events after its `contract` complete event,
    // why 'contract'), shown on its reward window
    const done = events.map((e, i) => [e, i]).filter(([e]) => e.t === 'contract' && e.what === 'complete');
    if (done.length) {
      const r = local.reward && events.some((e) => e.t === 'questComplete') ? local.reward : (local.reward = {});
      r.contracts = r.contracts || {};
      done.forEach(([e, i], k) => {
        const end = k + 1 < done.length ? done[k + 1][1] : events.length;
        const mine = events.slice(i + 1, end).filter((x) => x.why === 'contract');
        r.contracts[e.id] = { xp: mine.filter((x) => x.t === 'xp').reduce((a, x) => a + (x.amount || 0), 0), gold: mine.filter((x) => x.t === 'gold' && x.amount > 0).reduce((a, x) => a + x.amount, 0) };
      });
    }
    const entered = events.find((e) => e.t === 'node');
    if (entered && entered.type === 'rest' && has('rest')) {
      local.hold = { node: { type: 'rest', step: 'rest', row: entered.r, lane: entered.l, id: entered.id ?? null, cl: entered.cl, heat: entered.heat || null } };
      return;
    }
    if (entered && entered.type === 'treasure' && !st.fight && has('nodeDone')) {
      local.hold = { node: { type: 'treasure', step: 'chest', row: entered.r, lane: entered.l, id: entered.id ?? null, cl: entered.cl, heat: entered.heat || null, text: lineFor(zoneContent(st.zone.z) && zoneContent(st.zone.z).treasureLines, { node: { r: entered.r, l: entered.l, id: entered.id }, zone: st.zone }) },
        gold: sum('gold', (e) => e.why === 'treasure'), trap: sum('trap'), items };
      return;
    }
    if (has('victory') && st.phase !== 'SUMMARY' && st.phase !== 'ENDED') {
      const pc = prev.combat ? { ...prev.combat, over: 'victory', enemies: prev.combat.enemies.map((e) => ({ ...e, alive: false, hp: 0, intent: null })) } : null;
      const kind = prev.combat ? prev.combat.kind : '';
      local.spoils = {
        title: kind === 'dboss' ? `${(prev.node && prev.node.dungeon) || 'Dungeon'} cleared` : prev.node && prev.node.type === 'treasure' ? 'Treasure chest' : 'Loot',
        phase: 'NODE', node: prev.node ? { ...prev.node, step: 'combat' } : { type: 'camp_grind', step: 'combat', cl: C.CAMP_GRIND_LEVEL },
        // a contract's XP and gold show on its own reward window (prep), not with the fight's spoils
        combat: pc, gold: sum('gold', (e) => e.amount > 0 && e.why !== 'quest' && e.why !== 'contract' && e.why !== 'bounty'), xp: local.fightXp, trap: sum('trap') > 0, items,
      };
      local.fightXp = 0;
    }
  }

  /**
   * Dev tools (engine-api.md 12; the Dev menu): op on the run or the profile through R.debug, then the run on screen is the
   * result. Ops: build (Start at), camp, boss { phase }, nextZone, fight { ids, level }, kill { target }, refill, god { on },
   * give { gold, potions, talentPoints }, time { time } (whole tolls), heat { state }, reveal, mapMode { mode }, echoes { n }, catalogue,
   * seed { seed } (a new run in CREATE on that seed, class and pet kept). Each op on the run goes into the engine log as
   * { type: 'DEV', fn, args } (R.debug.fn(state, ...args); build: R.debug.build({ ...args[0], content })). Jumps start the
   * presentation afresh (no spoils, intros or holds); a kill that ends a fight shows its spoils as a victory would. The
   * result is checked with R.debug.validate (no steps): a failure is logged as a console error. Returns { ok, error, note }.
   */
  function dev(op, args = {}) {
    const D = R.debug;
    const before = st; const logLen = local.engineLog.length;
    const prev = view();
    const events = [];
    let note = null; let fresh = false;
    const copy = (x) => JSON.parse(JSON.stringify(x));
    const run = (fn, ...a) => { const r = D[fn](st, ...a); st = r.state; events.push(...r.events); local.engineLog.push({ type: 'DEV', fn, args: copy(a) }); return r; };
    // the map new runs get, explicit (D116: newRun's default is the expedition with the start camp)
    const modeOf = (mode, prep = true) => (mode === 'expedition' ? { mapMode: 'expedition', prep: !!prep } : { mapMode: 'rows' });
    try {
      switch (op) {
        case 'build': {
          // a build that names no map gets the map new runs get (D116: the expedition with the start camp; the setting)
          const map = args.mapMode ? {} : { mapMode: runMode.mapMode || 'expedition', ...(runMode.mapMode === 'rows' ? {} : { prep: runMode.prep !== false, ...(runMode.dimming === false ? { dimming: false } : {}) }) };
          const o = { ...map, ...args, seed: args.seed ?? (st.create ? st.create.seed : st.seed), profile: profile || null };
          const r = D.build({ ...o, content: CONTENT });
          st = r.state; resetLocal(); fresh = true;
          pending = null; // R7-3: the dev run takes the saved run's place (it is saved over it below)
          local.engineLog = [{ type: 'DEV', fn: 'build', args: [copy(o)] }];
          runMode = modeOf(st.mapMode, !!(st.exp && st.exp.prep)); // the next runs keep the map mode (and the start camp)
          break;
        }
        case 'camp': run('toCamp'); fresh = true; break;
        case 'boss': run('toBoss', { phase: args.phase || 1 }); fresh = true; break;
        case 'nextZone': run('nextZone'); fresh = true; break;
        case 'fight': run('encounter', { ids: args.ids, level: args.level ?? null }); fresh = true; break;
        case 'kill': run('killTarget', args.target ?? null); break;
        case 'refill': run('refill'); break;
        case 'god': run('setGod', !!args.on); break;
        case 'give': note = run('give', { gold: args.gold || 0, potions: args.potions || 0, talentPoints: args.talentPoints || 0 }).given; break;
        case 'time': run('setTime', args.time); break;
        case 'heat': run('setHeat', args.state); break;
        case 'reveal': run('revealMap'); break;
        case 'mapMode':
          runMode = modeOf(args.mode); // the next runs: that map (the expedition with its start camp)
          if (st.phase === 'CREATE') { rebuildCreate(); local.engineLog = []; } else { run('setMapMode', args.mode); fresh = true; }
          break;
        case 'echoes': case 'catalogue':
          profile = op === 'echoes' ? D.grantEchoes(profile || R.newProfile(), args.n) : D.fullCatalogue(profile || R.newProfile());
          saveProfile(profile); refreshPets();
          if (st.phase === 'CREATE') rebuildCreate();
          else if (st.phase !== 'ENDED') run('setProfile', profile);
          break;
        case 'hero': {
          // Legacy (engine-2026-11-18 UI need 9; R.debug.setHero): a class's hero at a level (XP 0) in the saved profile, at
          // class select only (a run carries its own hero and stores it at every checkpoint)
          const p0 = profile || (C.GATES.legacy ? R.newProfile() : null); // no profile stored yet: a new one (version 3 under the switch)
          if (!(st.phase === 'CREATE' && st.create && p0 && p0.v >= 3)) return { ok: false, error: 'The hero level is set at class select, in a Legacy profile' };
          profile = D.setHero(p0, args.classId, { level: args.level, xp: 0 }); saveProfile(profile); refreshPets(); rebuildCreate();
          break;
        }
        case 'resetOnboarding':
          // M3 (m3-onboarding.md E8, 7.2 setup): the profile's guide back to 'todo' and the welcome unpaid (R.debug); the class
          // select toggle on again. In a run the run takes the profile (a dev run, so its END_RUN keeps both) and the next run
          // is the guided one. The Dev menu clears the hint store (tbwcr.hints.v2) itself
          profile = D.resetOnboarding(profile || R.newProfile()); saveProfile(profile); refreshPets(); guideOn = true;
          if (st.phase === 'CREATE') rebuildCreate();
          else if (st.phase !== 'ENDED') run('setProfile', profile);
          break;
        case 'seed': {
          const keep = st.create ? { classId: st.create.classId, petId: st.create.petId } : { classId: st.player.classId, petId: st.player.pet ? st.player.pet.id : null };
          st = mkRun(Number(args.seed) >>> 0, keep); resetLocal(); fresh = true;
          break;
        }
        default: return { ok: false, error: `Unknown dev tool ${op}` };
      }
    } catch (err) {
      st = before; local.engineLog.length = Math.min(local.engineLog.length, logLen);
      if (err && err.code === 'ILLEGAL_ACTION') return { ok: false, error: reasonOf(err) };
      console.error(err); // not a refusal: a fault of the dev tools, shown and logged
      return { ok: false, error: `Dev tools: ${(err && err.message) || err}` };
    }
    if (fresh) { local.spoils = null; local.hold = null; local.reward = null; } else afterStep(prev, events);
    storeRunEnd(); // D175: a dev op that ends the run (or changes it on the summary) stores the run end as a step does
    saveRun(); // R7-3: a dev run is saved as any run
    const bad = R.debug.validate(st, { steps: false });
    if (bad.length) console.error(`[dev] ${op}: the state fails the engine's checks: ${bad.join('; ')}`);
    return { ok: true, note };
  }

  // R7-3: a saved run must also give a view (every part the screens read); one that throws is cleared as a damaged save
  if (pending) {
    const st0 = st;
    try { st = pending.state; restoreLocal(pending.local); view(); pending.card = cardOf(pending.state); } catch (e) {
      pending = null; store.remove(runKey()); savedNote = { why: 'bad', text: TXT.RESUME_TEXT.bad, detail: e.message }; console.info(`[save] saved run cleared: the view failed (${e.message})`);
    }
    st = st0; resetLocal();
  }

  return {
    mode: 'engine', data, canDebug: false,
    view,
    step,
    autoAction() { const a = st.phase === 'ENDED' ? null : R.autoAction(st); return a ? { type: 'ENGINE', action: a } : { type: 'PASS' }; },
    // R5-2d (draft): the walking mode's next step (R.walkAction: the way out once the zone's goals are done)
    walkAction() { const a = st.phase === 'ENDED' ? null : R.walkAction(st); return a ? { type: 'ENGINE', action: a } : { type: 'PASS' }; },
    describeSpell(id, target = null) {
      const s = st; const sp = C.SPELL[id]; if (!sp || !s.player) return null;
      // "the Hedge Ogre"; a named enemy (an elite, a boss) by its name alone
      const enemyName0 = (fi, u) => { const e = fi.enemies[u]; if (!e) return 'the target'; return NAMED_KIND.has(e.kind) ? e.name : `the ${e.name}`; };
      const f = s.fight;
      // the UI's target when it is alive (the hit chance is the target's), else the first living enemy
      const tgt = f ? (target != null && f.enemies[target] && f.enemies[target].alive ? target : (f.enemies.find((e) => e.alive) || { idx: 0 }).idx) : null;
      let info = null;
      try { info = R.spellInfo(s, id, tgt); } catch { info = null; }
      const resName = { energy: 'energy', mana: 'mana', focus: 'focus' }[C.CLASS[sp.cls].resource];
      const lines = [];
      const school = (x) => ({ phys: 'physical' }[x] || x || '');
      const a = info && info.amount;
      // Ricochet Bolt (M2 v3): the target takes `amount`, up to `bounces` other enemies `bounceAmount` (spellInfo)
      if (a && a.kind === 'damage' && a.bounces) lines.push(`Deals about ${a.amount} ${school(a.school)} damage to the target, then about ${a.bounceAmount} to up to ${TXT.numWord(a.bounces)} other ${TXT.plural(a.bounces, 'enemy', 'enemies')}.`);
      // section 7 and item 17 (D150; engine-2026-11-14d UI need 11): one damage line. In a fight on a living target it is the
      // engine's average hit on it now (spellInfo `est`: level difference, crits and armour in), "Deals about 31 physical
      // damage to the Hedge Ogre with 2 combo points."; a finisher's amount is a total at `amount.cp` points (at least 1)
      const cpNow = f && f.p ? f.p.cp || 0 : 0;
      const cpWord = (n) => `${n} combo ${n === 1 ? 'point' : 'points'}`;
      const perCp = a && a.perCp ? (cpNow >= 1 ? ` with ${cpWord(a.cp || cpNow)}` : ' per combo point') : '';
      const est = info && typeof info.est === 'number' && f && tgt != null ? info.est : null;
      if (a && a.kind === 'damage' && !a.bounces) {
        lines.push(est != null && sp.target !== 'all'
          ? `Deals about ${est} ${school(a.school)} damage to ${enemyName0(f, tgt)}${perCp}${a.hits > 1 ? `, ${a.hits} times` : ''}.`
          : `${sp.target === 'all' ? 'Hits every enemy for' : 'Deals'} about ${a.amount} ${school(a.school)} damage${perCp}${a.hits > 1 ? `, ${a.hits} times` : ''}.`);
      }
      if (a && a.kind === 'dot') lines.push(`About ${a.perTick} ${school(a.school)} damage per round for ${a.rounds} rounds (${a.perTick * a.rounds} in all).`); // R6-2 (design 2.3): the whole bleed beside the per-round number
      if (a && a.kind === 'ward') lines.push(`Absorbs about ${a.amount} damage for ${a.rounds} rounds.`);
      if (a && a.kind === 'heal') lines.push(`Heals about ${a.amount}.`);
      // D150 item 17: no "Before level difference, crits and the target's defences." (a developer's disclaimer)
      // D144 (engine-2026-11-13d UI need 11; tactician: "hit/miss chance shown nowhere"): the hit roll's chance now
      const pc = (x) => `${Math.round(x * 100)} %`;
      const enemyName = (u) => (f && f.enemies[u] ? f.enemies[u].name : 'it');
      if (info && typeof info.hit === 'number') lines.push(`Hit chance on ${f ? enemyName0(f, tgt) : 'it'}: ${pc(info.hit)}`);
      else if (info && Array.isArray(info.hitAll) && info.hitAll.length) lines.push(`Hit chance: ${info.hitAll.map((x) => `${enemyName(x.u)} ${pc(x.chance)}`).join(', ')}`);
      // R5-2b B2 (draft): Finer Training owned: the class's lesson on its spell's tooltip ("Finer Training: Thawfire: ...")
      const ls = s.meta && s.meta.lesson && C.LESSON ? C.LESSON[s.player.classId] : null;
      if (ls && ls.spell === id) lines.push(`${(C.META_DEMO.lesson || {}).name || 'Finer Training'}: ${TXT.lessonLine(s.player.classId, hallDemoData(C))}`);
      // R6-2 (design-2026-12-03-r6.md 2.6, draft): the rotation's lines on Ember Bolt, Frost Lance and Keen Shot
      if (R.rotationDemo(s)) { const rl = TXT.rotationLine(id, { cd: (C.SPELL[id] && C.SPELL[id].cd) || 0, thaw: s.meta && s.meta.lesson ? C.LESSON_MAGE_THAW : C.THAW_BASE, chill: C.SPELL.frost_lance.chill, chillPct: C.CHILL_PCT }); if (rl) lines.push(rl); }
      const k = s.player.spells[id];
      return {
        cost: info && info.cost ? `${info.cost} ${resName}` : 'No cost', cd: info && info.cd ? `${info.cd} round cooldown` : null, lines,
        rank: k ? `Rank ${k.rank}` : null, flavour: info && info.text,
        // Legacy (legacy.md 1.7): a rank is the hero level it was trained at, so the next is the hero's level now
        trained: k && k.tl < s.player.level && !(sp.source === 'talent') ? `Rank ${k.rank}. A trainer can raise it to rank ${s.legacy ? s.player.heroLevel : k.rank + 1}.` : null,
      };
    },
    itemScore(it) { if (!it || it.kind !== 'gear' || !st.player) return 0; try { return R.itemScore(it._raw || it, st.player.classId); } catch { return 0; } },
    /**
     * R7-5c (docs/handoffs/design-2026-12-12-r7.md 3.3, D209, draft): what a gear item does for the hero (R.upgradeDelta: the main
     * attack's average hit and maximum health with it in its slot) in a demo run, unless the R7-5 switch (GATES.lootDemo) is
     * off; null elsewhere, so the full game keeps its score line. Worked out once per state and item.
     */
    upgradeDelta(it) {
      if (!it || it.kind !== 'gear' || !st.player || !st.demo || !R.upgradeDelta || C.GATES.lootDemo === false) return null;
      if (deltaMemo.of !== st) { deltaMemo.of = st; deltaMemo.m = new Map(); }
      if (!deltaMemo.m.has(it.uid)) { let d = null; try { d = R.upgradeDelta(st, it._raw || it); } catch { d = null; } deltaMemo.m.set(it.uid, d); }
      return deltaMemo.m.get(it.uid);
    },
    /**
     * Danger cue on map nodes (ui-2026-11-28, draft; src/ui/danger-cue.js): the estimate of a fight node now, read only
     * (autoplay plays the node on copies of the run), or undefined while it is not worked out or the node gets none.
     * { hard, lost, tries }: hard when autoplay lost `lost` of `tries` tries (3 of up to 5). hardWarm(cb) works the map's
     * nodes out in small slices after the map is drawn and calls cb after each; the run, its streams and the log are untouched.
     */
    hardFight(id) { return dangerCue.read(st, id); },
    /** Test hook (R7-6b, draft): what the run did that the hall's suggestion reads ({ stopped, db, low }), or null. */
    tally() { return local.tally ? { ...local.tally } : null; },
    // R6-1 item 2: the cue now (worked out at once when not cached yet; the walking mode's stop before a fight)
    hardFightNow(id) { const r = dangerCue.read(st, id); return r !== undefined ? r : dangerCue.evaluate(st, id); },
    hardWarm(cb) { return dangerCue.warm(st, cb); },
    /**
     * Demo blind round 4 R4-3 (skipper s0093-s0102: backtracking one click at a time; draft): the walk to node id over places
     * already cleared, for one click: { path: [node ids, the first a neighbour], time (tolls, as the steps pay them) } or
     * null. The goal is a cleared place (or the hub) two or more steps away; every step between is a cleared place, not the
     * hub, not Dimmed, not barred. The engine's own MOVEs on a copy (R.step is pure; the run is not changed) must each stay
     * on the map with no fight; any other result gives null.
     */
    travelPlan(id) {
      try {
        const z = st.zone; if (!st.exp || !z || st.phase !== 'MAP' || st.fight || st.node || (st.loot || []).length) return null;
        const mv = R.mapView(st); const goal = mv.nodes[id];
        const clear = (n) => !!n && !n.dimmed && !n.barred && !n.lost && n.know !== 'none';
        if (!clear(goal) || !(goal.done || goal.hub) || id === z.pos || z.nodes[z.pos].nb.includes(id)) return null;
        const prev = new Map([[z.pos, null]]); const q = [z.pos];
        while (q.length && !prev.has(id)) {
          const a = q.shift();
          for (const b of z.nodes[a].nb) {
            if (prev.has(b)) continue;
            const n = mv.nodes[b];
            if (b === id ? false : !(clear(n) && n.done && !n.hub)) continue;
            prev.set(b, a); q.push(b);
          }
        }
        if (!prev.has(id)) return null;
        const path = []; for (let x = id; x !== z.pos; x = prev.get(x)) path.unshift(x);
        let c = st;
        for (const [i, nodeId] of path.entries()) {
          const a = { type: 'MOVE', nodeId };
          if (!R.isLegal(c, a)) return null;
          c = R.step(c, a).state;
          const last = i === path.length - 1;
          if (c.fight || c.node || !(c.phase === 'MAP' || (last && goal.hub && c.phase === 'ZONE_HUB'))) return null;
        }
        return { path, time: Math.round((c.time - st.time) * 1000) / 1000 };
      } catch { return null; }
    },
    /**
     * R6-5 (design-2026-12-03-r6.md 5.2, draft): the path to a place more than one step away, for the map's far click or a
     * hover: the shortest path over known places (seen or seen from afar; not Dimmed, not barred; the hub only as the goal),
     * breadth first on mapView's own nodes and edges. Every step but the last is walked (a cleared place) or passed through
     * (PASS_THROUGH, which costs the walk); the last is the MOVE that enters the goal or walks onto it, its tolls the engine's
     * own preview (R.heatPreview on a copy that has walked the steps before it; R.step is pure). Returns { path (node ids,
     * the goal last), steps, time (tolls), fights [{ id, type, level, title }] (unresolved fight places on the way, the goal
     * not counted), dimFirst (the first place on the path the Dimming reaches before the hero would, by its dimsIn, or null),
     * walk (every step but the last is cleared: the walk can be sent), enter (the last step enters the goal) } or null.
     */
    pathPlan(id) {
      try {
        const z = st.zone; if (!st.exp || !z || st.phase !== 'MAP' || st.fight || st.node || (st.loot || []).length) return null;
        const mv = R.mapView(st); const goal = mv.nodes[id];
        if (!goal || goal.dimmed || goal.barred || id === z.pos || mv.nodes[z.pos].nb.includes(id)) return null;
        const open = (n) => !!n && n.know !== 'none' && !n.dimmed && !n.barred && !n.hub;
        const prev = new Map([[z.pos, null]]); const q = [z.pos];
        while (q.length && !prev.has(id)) {
          const a = q.shift();
          for (const b of mv.nodes[a].nb) { if (prev.has(b) || (b !== id && !open(mv.nodes[b]))) continue; prev.set(b, a); q.push(b); }
        }
        if (!prev.has(id)) return null;
        const path = []; for (let x = id; x !== z.pos; x = prev.get(x)) path.unshift(x);
        const enterable = (n) => n.know === 'full' && !n.done && !n.hub && !n.dimmed && !n.lost;
        const FIGHT = new Set(['quest', 'grind', 'elite', 'dungeon']);
        let c = st; let time = 0; let dimFirst = null; const fights = []; let walk = true;
        for (const [i, nodeId] of path.entries()) {
          const n = mv.nodes[nodeId]; const last = i === path.length - 1;
          let cost = mv.walkTime;
          if (last) {
            const a = { type: 'MOVE', nodeId };
            const hp = c && R.isLegal(c, a) && R.heatPreview ? R.heatPreview(c, a) : null;
            cost = hp && Number.isFinite(hp.time) ? hp.time : enterable(n) ? cost : mv.walkTime;
          } else {
            if (enterable(n)) { walk = false; if (FIGHT.has(n.type) || (n.type === 'treasure' && n.guarded)) fights.push({ id: nodeId, type: n.type, level: n.type === 'elite' && n.level ? n.level : n.cl, title: n.title || n.name || null }); }
            const a = enterable(n) ? { type: 'PASS_THROUGH', nodeId } : { type: 'MOVE', nodeId };
            if (c && R.isLegal(c, a)) { const nx = R.step(c, a).state; c = nx.phase === 'MAP' && !nx.fight && !nx.node ? nx : null; } else c = null;
          }
          time += cost;
          if (dimFirst === null && Number.isFinite(n.dimsIn) && n.dimsIn <= time) dimFirst = nodeId;
        }
        return { path, steps: path.length, time: Math.round(time * 1000) / 1000, fights, dimFirst, walk, enter: enterable(goal) };
      } catch { return null; }
    },
    /**
     * The fight a RING_BELL starts first (demo blind round 2 R2-4, returning player item 1: the Bell in the Dimming killed
     * the run with nothing shown): the engine's own step on a copy (R.step is pure; the run is not changed), read back.
     * { level, enemies: [{ name, level, kind }], hero (the hero's level) } or null when the Bell starts no fight.
     */
    bellFight() {
      try {
        if (!st.exp || !R.isLegal(st, { type: 'RING_BELL' })) return null;
        if (local.bellFight && local.bellFight.of === st) return local.bellFight.v;
        const n = R.step(st, { type: 'RING_BELL' }).state; const f = n.fight;
        const v = f && n.node && n.node.type === 'dim' ? { level: n.node.cl, hero: st.player.level, enemies: f.enemies.filter((e) => e.alive).map((e) => ({ name: e.name, level: e.level, kind: e.kind })) } : null;
        local.bellFight = { of: st, v };
        return v;
      } catch { return null; }
    },
    /**
     * What an engage option would do to the tracks (R.engagePreview, rules 7.10; no draw): { enemies: [{ u, cancelled,
     * offBalance, window, pet }] } with turn numbers, or null when the action is not legal.
     */
    /** Test hook: the engine actions applied to this run so far (copies), for a Node twin to replay. */
    engineLog() { return local.engineLog.map((a) => ({ ...a })); },
    /**
     * Test hook (qa/browser/ui-regress.mjs part J): replace the run with a state saved by R.serialize, so a check can show a
     * state the real content never reaches (a dungeon boss without a visible wind-up: Disrupt greyed out with the engine's
     * reason). The presentation state starts afresh and the engine log is cleared (a twin cannot replay a loaded run).
     */
    testLoad(serialized) {
      st = R.deserialize(serialized, CONTENT);
      pending = null; // R7-3: the loaded run takes the place of a run waiting on the title (its next step saves over it)
      resetLocal();
      if (st.node && st.fight) local.introSeen.add(nodeKey(st));
      return true;
    },
    /** Test hook (qa/browser/ui-regress.mjs part K): the run as R.serialize has it. */
    serialized() { return R.serialize(st); },
    dev,
    /**
     * The map mode of new runs (the Dev menu's "Classic map (old)"; ?classic=1, ?expedition=1): { mapMode: 'rows' } or
     * { mapMode: 'expedition', prep } (prep: the start camp, on unless false; D116). At class select the run being created
     * takes it at once (class, pet, name, seed and Oaths kept); in a run it applies from the next one. Returns { ok, now }
     * (now: the run on screen changed).
     */
    setRunMode(m = {}) {
      const next = m.mapMode === 'rows' ? { mapMode: 'rows' } : { mapMode: 'expedition', prep: m.prep !== false, ...(runMode.dimming === false ? { dimming: false } : {}) };
      if (JSON.stringify(next) === JSON.stringify(runMode)) return { ok: true, now: false };
      runMode = next;
      if (st.phase === 'CREATE') { rebuildCreate(); local.engineLog = []; return { ok: true, now: true }; }
      return { ok: true, now: false };
    },
    runMode() { return { ...runMode }; },
    /** Why an engine action is not legal now (R.whyIllegal, capitalised), or null when it is (the prep screen's tooltips). */
    why(a) { try { const r = R.whyIllegal(st, a); return r ? reasonOf(r) : null; } catch { return null; } },
    /** Heat after a UI action (R.heatPreview, engine-api.md 11.2; no step), or null when it costs no time or is not legal. */
    heatPreview(action) {
      if (!R.heatPreview || !st.player) return null;
      const a = action && action.type === 'ENGINE' ? action.action : translate(action);
      if (!a) return null;
      try { return R.heatPreview(st, a); } catch { return null; }
    },
    engagePreview(option, target, spellId) {
      if (!R.engagePreview || !st.fight) return null;
      const o = (C.ENGAGE_OPTION || {})[option]; if (!o) return null;
      const a = o.target === 'spell' ? { type: 'ENGAGE', option, spellId, target: target ?? null } : { type: 'ENGAGE', option, target: target ?? null };
      try { return R.engagePreview(st, a); } catch { return null; }
    },
    /** Talent totals (R.talentInfo, engine-api.md 1; owner feedback 2026-11-11 08:14) for the talent tooltip. */
    talentInfo(id) {
      if (!R.talentInfo) return null;
      try { return R.talentInfo(st, id); } catch { return null; }
    },
    /** The character sheet's damage block (R.damageView, engine-api.md 1; owner feedback 2026-11-11 11:58). */
    damageView() {
      if (!R.damageView) return null;
      try { return R.damageView(st); } catch { return null; }
    },
  };
}

/** The item rows a loot action's index refers to: the loot window's, or (R4-3) the loot shown in a reward's panel. */
const lootItems = (v) => (v && v.loot ? (v.loot.found ? v.loot.found.items : v.loot.items) || [] : []);

/**
 * The upgrade arrow of a gear item (loot rows, reward cards, bag slots, the item tooltip): { up, diff, empty, off }. diff:
 * its item score (R.itemScore) above the piece worn in its slot; empty: nothing is worn there. Blind Legacy v2 (2026-11-20,
 * s0502): `off`, it carries a main stat (Agility, Intellect) that is not the class's and none of the class's own (a
 * Hunter's Intellect codex): never an upgrade. up: not worn, not off, and a higher score or an empty slot. Pure.
 * it, eq: view items (or null); primary: the class's main stat as the view names it ('agi', 'int'); score: item -> number.
 */
export function upgradeInfo(it, eq, primary, score) {
  if (!it || it.kind !== 'gear') return { up: false, diff: 0, empty: false, off: false };
  const st = it.stats || {};
  const off = !!primary && !(st[primary] > 0) && MAIN_STATS.some((k) => k !== primary && st[k] > 0);
  const worn = !!eq && eq.uid === it.uid;
  const diff = score(it) - score(eq);
  // R3-6 (draft; returning s0207: "Upgrade (+0 score)"): the score is shown to one decimal, so a gain that shows as +0 is no upgrade
  return { up: !worn && !off && (Math.round(diff * 10) / 10 > 0 || !eq), diff, empty: !eq, off };
}
/** The main stats a class can have (C.CLASS primary, as the view names them). */
const MAIN_STATS = ['agi', 'int'];
/** R7-6b (docs/handoffs/design-2026-12-12-r7.md 4.2, draft): the hall suggests Stillchime after a fight under this health share ... */
export const HALL_FIT_LOW_HP = 0.5;
/** ... and Finer Training after this many wind-ups stopped in the run. */
export const HALL_FIT_STOPPED = 2;

// ====================================================================================== bridge
export class Bridge {
  constructor(backend) {
    this.backend = backend;
    this.mode = backend.mode;
    this.data = backend.data;
    this.listeners = new Set();
    this.history = [];
    this._view = backend.view();
  }
  /** Current view (read-only by convention). */
  get view() { return this._view; }
  /** Send an action. Returns { ok, error, events, view }. */
  dispatch(action) {
    const r = this.backend.step(action);
    if (r.ok) {
      this.history.push(action);
      if (this.history.length > 5000) this.history.shift();
      this._view = this.backend.view();
      for (const fn of this.listeners) fn(this._view, r.events || [], action);
    }
    return { ok: r.ok, error: r.error, events: r.events || [], view: this._view };
  }
  /** The action the engine's autoplay policy (rules.md 7.9) picks for the current state. */
  autoAction() { return this.backend.autoAction(); }
  /** R5-2d: the walking mode's next step (engine mode: R.walkAction; the mock: its autoplay). */
  walkAction() { return this.backend.walkAction(); }
  describeSpell(id, target = null) { return this.backend.describeSpell(id, target); }
  itemScore(item) { return this.backend.itemScore(item); }
  /** The fight ringing the Bell starts first, or null (engine mode; R2-4). */
  bellFight() { return this.backend.bellFight ? this.backend.bellFight() : null; }
  /** Danger cue (ui-2026-11-28, draft): { hard, lost, tries } of a map node, or undefined (engine mode only). */
  hardFight(id) { return this.backend.hardFight ? this.backend.hardFight(id) : undefined; }
  /** R6-1 item 2: the danger cue of node id now ({ hard, lost, tries } or null), worked out at once if need be. */
  hardFightNow(id) { return this.backend.hardFightNow ? this.backend.hardFightNow(id) : null; }
  /** Works the map's estimates out in slices; cb runs after each; returns the nodes still to do. */
  hardWarm(cb) { return this.backend.hardWarm ? this.backend.hardWarm(cb) : 0; }
  /** R4-3 (draft): the one-click walk to a cleared place, { path, time }, or null (engine mode only). */
  travelPlan(id) { return this.backend.travelPlan ? this.backend.travelPlan(id) : null; }
  /** R6-5 (draft): the path to a far place with its steps, tolls, fights on the way and the Dimming's warning (engine mode only). */
  pathPlan(id) { return this.backend.pathPlan ? this.backend.pathPlan(id) : null; }
  /**
   * R7-5c (draft): what a gear item does for the hero, { dmg, hp, ... } (R.upgradeDelta), in a demo run; null in the full game
   * and the mock (the upgrade line then says the item score). The arrow itself stays upgrade()'s (the item score ranks).
   */
  upgradeDelta(item) { return this.backend.upgradeDelta ? this.backend.upgradeDelta(item) : null; }
  /** The upgrade arrow of a gear item against the piece worn in its slot now (upgradeInfo). */
  upgrade(item) {
    const p = this._view && this._view.player;
    if (!p || !item) return { up: false, diff: 0, empty: false, off: false };
    const cls = this.data && this.data.classes && this.data.classes[p.classId];
    return upgradeInfo(item, p.equip[item.slot] || null, cls ? cls.primary : null, (x) => this.itemScore(x));
  }
  /** Test hook: the engine actions applied to the run (engine mode), or [] (mock). */
  engineLog() { return this.backend.engineLog ? this.backend.engineLog() : []; }
  /** Test hook (R7-6b): the demo run's tally for the hall's suggestion ({ stopped, db, low }), or null. */
  tally() { return this.backend.tally ? this.backend.tally() : null; }
  /** Test hook: replace the run with a serialized engine state (engine mode; false in mock mode). Listeners see the new view. */
  testLoad(serialized) {
    if (!this.backend.testLoad) return false;
    this.backend.testLoad(serialized);
    this._view = this.backend.view();
    for (const fn of this.listeners) fn(this._view, [], { type: 'TEST_LOAD' });
    return true;
  }
  /**
   * Dev tools (engine-api.md 12; src/ui/dev-menu.js): run a dev op (engine backend dev(): R.debug on the run or the
   * profile). Listeners see the new view. Returns { ok, error, note, view }; mock mode: not available.
   */
  dev(op, args = {}) {
    if (!this.backend.dev) return { ok: false, error: 'The dev tools need the engine (not ?mock=1)', view: this._view };
    if (DEMO_BUILD) return { ok: false, error: 'No dev tools in the demo', view: this._view }; // demo.md 2.3: no dev runs
    const r = this.backend.dev(op, args);
    if (r.ok) {
      this._view = this.backend.view();
      for (const fn of this.listeners) fn(this._view, [], { type: 'DEV', op });
    }
    return { ...r, view: this._view };
  }
  /** Test hook: the run as R.serialize has it (engine mode), or null. */
  serialized() { return this.backend.serialized ? this.backend.serialized() : null; }
  /**
   * The map mode of new runs ({ mapMode, prep }; engine mode). At class select the run on screen changes at once and
   * listeners see it; returns { ok, now, view }. The mock has none.
   */
  setRunMode(m) {
    if (!this.backend.setRunMode) return { ok: false, now: false, view: this._view };
    const r = this.backend.setRunMode(m);
    if (r.now) { this._view = this.backend.view(); for (const fn of this.listeners) fn(this._view, [], { type: 'RUN_MODE' }); }
    return { ...r, view: this._view };
  }
  /** The map mode new runs get ({ mapMode: 'rows' } or { mapMode: 'expedition', prep }), {} for the mock. */
  runMode() { return this.backend.runMode ? this.backend.runMode() : {}; }
  /** Why an engine action is not legal now (the engine's reason), or null; null in mock mode. */
  why(a) { return this.backend.why ? this.backend.why(a) : null; }
  /** Engage panel hover preview (combat v2, R.engagePreview); null in mock mode or when the option is not legal. */
  engagePreview(option, target, spellId) { return this.backend.engagePreview ? this.backend.engagePreview(option, target, spellId) : null; }
  /** Heat after a UI action (R.heatPreview); null in mock mode, for an action without time or an illegal one. */
  heatPreview(action) { return this.backend.heatPreview ? this.backend.heatPreview(action) : null; }
  /** Talent totals (R.talentInfo: per rank, now, next); null in mock mode. */
  talentInfo(id) { return this.backend.talentInfo ? this.backend.talentInfo(id) : null; }
  /** The character sheet's damage block (R.damageView: main attack, pet, bonus, value per point); null in mock mode. */
  damageView() { return this.backend.damageView ? this.backend.damageView() : null; }
  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  get canDebug() { return !!this.backend.canDebug; }
}

/**
 * Create the bridge. Flags: ?mock=1 uses the mock engine, ?seed=N fixes the run seed. New runs (D116): the expedition map
 * with the start camp (newRun mapMode 'expedition', prep; rules 1.9, expedition.md 2); ?classic=1 (or opts.classic: the Dev
 * menu's "Classic map (old)") the classic map (mapMode 'rows'); ?expedition=1 (opts.expedition) the expedition without the
 * start camp (a test switch; ?prep=1 or opts.prep keeps it); with ?dimming=0 an expedition run without the Dimming (D50).
 */
export function createBridge(opts = {}) {
  const seedParam = params.get('seed');
  const seed = opts.seed ?? (seedParam !== null && seedParam !== '' ? Number(seedParam) >>> 0 : undefined);
  // the demo build (demo.md 2.3): the engine, the expedition map with the start camp, always (no mock, no classic map)
  const useMock = !DEMO_BUILD && (opts.mock ?? params.get('mock') === '1');
  const classic = !DEMO_BUILD && !!(opts.classic ?? params.get('classic') === '1');
  const prep = DEMO_BUILD || !!(opts.prep ?? params.get('prep') === '1') || !(opts.expedition ?? params.get('expedition') === '1');
  const runOpts = classic ? { mapMode: 'rows' } : { mapMode: 'expedition', prep, ...(params.get('dimming') === '0' ? { dimming: false } : {}) };
  // Legacy (D154 phase 1): ?legacy=1 turns C.GATES.legacy on for this page (a test switch; the game follows the switch)
  // D159 (engine-2026-11-19c UI need 1): Economy v2 (legacy.md 4.7) is part of the same set
  if (!DEMO_BUILD && !useMock && (opts.legacy ?? params.get('legacy') === '1')) { R.C.GATES.legacy = true; R.C.GATES.oruvathLegacy = true; R.C.GATES.economyV2 = true; R.C.GATES.eliteSpread = true; } // D158: Legacy number; R2-6: no elite twice in a zones need both
  // demo.md 2.1: ?demo=1 (or opts.demo) gives a team build the demo's rules for the team's own checks (the demo build has them already)
  if (!DEMO_BUILD && !useMock && (opts.demo ?? params.get('demo') === '1')) R.applyDemo();
  // R7-3 (draft): the run in progress is saved and offered on the title in a page; opts.save turns it on or off (Node tests
  // turn it on where they test it: a test file's storage is shared with the others in one process)
  const save = opts.save ?? !!globalThis.document;
  return new Bridge(useMock ? mockBackend(seed) : engineBackend(seed, runOpts, { save }));
}

export const flags = {
  mock: params.get('mock') === '1',
  // the Dev menu (engine-api.md 12): on unless ?dev=0 (the settings can hide it too); never in the demo build (demo.md 2.3)
  dev: !DEMO_BUILD && params.get('dev') !== '0',
  // the demo build (demo.md 2.3): no Dev menu, Seed field or row, Classic map setting or mode chip
  demoBuild: DEMO_BUILD,
  debug: params.get('debug') === '1',
  speed: params.get('speed'),
  expedition: params.get('expedition') === '1',
  // the start camp on the expedition map (prep): the default since D116; ?prep=1 keeps it with ?expedition=1
  prep: params.get('prep') === '1',
  // the classic map (old) for this page: ?classic=1; the Dev menu's setting keeps it between visits
  classic: params.get('classic') === '1',
};
