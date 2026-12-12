// Run flow outside combat (rules 1, 2, 9): run start, zones and hubs, map moves, node types, rewards,
// loot window, vendor and trainer services, camp, boss start, fight outcomes and run end. Expedition map (rules 1.9):
// MOVE, PASS_THROUGH, hub revisits, Dimmed encounters, Roads, the Homeward Bell and the settle step after an action.
// Heat (rules 1.7.3, 1.7.4): a node's heat state is fixed on entry (state.node.heat, the fight's `heat`), and the
// summary's heat counters follow tolls, zones, nodes and fights won (heat.js).
// Dev tools (engine-api.md 12): a fight a dev tool starts (node type `dev`) ends back where it was started.
// Start camp and contracts (prep, expedition.md 2-3; contracts.js): an expedition run starts in PREP, SET_OUT enters zone 1,
// a zone's generation places the hub contract and the sites, won sites count, leaving a zone expires its contracts, and
// the story chain is retired on the expedition map. M2b v15 (D124): a Road taken within ROAD_SWIFT_TOLLS of the zone's hub
// grants the Swift passage XP (takeRoad). M3 guided run (docs/specs/m3-onboarding.md 2.3, 2.6; tutorial.js): zone 1's
// streams on TUTORIAL_SEED (zoneSeed), the overlay set up when zone 1 is generated, the overlay's fights and S1's loot,
// and the rescue (a death in the guided zone: back to the last node, full health, ONB_RESCUE_TOLLS; D147: no fight
// started where it lands, and the ONB_RESCUE_MAX-th rescue ends the guide). D152 (docs/specs/changes-m3-v2.md, D151): the
// `dimming` event from the node's dimAt (the steady Dimming and the held corridor, 3.2, 2.2), the rescue's pause and
// fall-back of the Dimming (3.4, GATES.rescueDim: event `dimBack`), the depth of a Dimmed encounter by its time in the dark
// (3.3), every fight of the guided zone counted for Gorrak's return (2.1, GATES.guidedHold) and Gorrak's bounty on a lean
// first run (1.4, GATES.gorrakBounty: event `bounty`). Legacy (D154, docs/specs/legacy.md 1.5-1.7, 2.1, 2.4; a run made
// under GATES.legacy; legacy.js): the run starts with the class's hero (level, hero XP, talents, spells trained free to
// its level, its bar), the Wayfarer's kit and START_GOLD_V × V gold; each zone arrival and the Camp fix their levels and
// write the hero to the run's profile; the Camp's vendor and waves at its level; Oruvath at the hero's level
// (legacy.js oruvathScale); a spell's rank is the hero level it was trained at; ABANDON_RUN ends the run as a death.
// The demo (D171, demo.md 1.2; a run made under GATES.demo, state.demo): leaving zone DEMO_LAST_ZONE ends the run (demoCut).
// R5-2b C (design-2026-12-02-r5.md 4, D188, draft; GATES.finaleDemo): after DEMO_FINALE_OPEN_WINS fights won there, every way out
// of the demo's last zone starts its finale fight first (startFinale; state.finale); its win completes the exit and ends the demo.
import {
  CLASS, PET, SPELL, TALENT, META, SLOT_IDS, START_GOLD, START_RATIONS, SPELL_BAR_SLOTS, ITEM_BAR_SLOTS, ZONE_COUNT,
  ZONE_LEVELS, ZONE_CHOICE_ROWS, TIME_REST, TIME_VENDOR, TIME_TRAINER, TIME_TRAVEL, QUEST_TURNIN_XP_FRAC, QUEST_GOLD_V,
  QUEST_REWARD_CHOICES, STORY_QUESTS, STORY_XP_FRAC, STORY_XP_FRAC_DEMO, STORY_REWARD_CHOICES, GRIND_WAVE_XP_FRAC, GRIND_DROP_MULT,
  GRIND_WAVE_SIZE, DUNGEON_CLEAR_XP_FRAC, DUNGEON_GOLD_V, TREASURE_GOLD_V,
  TREASURE_TRAP_CHANCE, TREASURE_TRAP_PCT, REST_RESTED_FRAC, BOON, BOON_GOLD_V, BOON_NODES, CAMP_GRIND_LEVEL,
  MAX_LEVEL, TRAIN_NEW_V, TRAIN_RANK_V, TRAVEL_EARLY_LEVELS,
  RESPEC_V, CONSUMABLE, ELIXIR_NODES, RES_META_CHARGES, BOSS_LEVEL, UNIQUE_POTION_PCT, TIME_WALK, DIM_PACK_SIZE,
  DIM_LEVEL_PER_DEPTH, BELL_START_CHARGES, BELL_MAX_CHARGES, BELL_CHANNEL_TIME, TRACKER_RADIUS, ROAD_SWIFT_TOLLS,
  ONB_RESCUE_TOLLS, GATES, DIM_FRONT_HOPS, DIM_RESCUE_MAX_SHARE, START_GOLD_V, KIT_RARITY, KIT_MAIN_SHARE, META_HERO, KEEN_RICOCHET,
  DEMO_LAST_ZONE, DEMO_END_WINS, DEMO_FINALE_OPEN_WINS, FINALE_HP_MULT, FINALE_HP_FIRST, FINALE_HP_ROGUE, FINALE_XP_AS, FINALE_LEVEL_FROM_HERO, FINALE_ADD_LAG, FINALE_HP_MAGE_HIGH, MAWGRIM_HP_MAGE, MAWGRIM_MAGE_HEROES, FINALE_WEIR_STAGGER, META_DEMO, HUSHBELL_CHARGES,
  HUSHBELL_SLOT, BEARING, BEARINGS,
} from '../constants.js';
import { autoBarOrder } from './autoplay.js'; // R6-1 item 5, R6-2: a demo hero's first bar order
import { STREAM, nextFloat, nextInt } from '../rng.js';
import { rnd, frac6, deepClone } from './util.js';
import { refreshDerived, hasEffect } from './stats.js';
import { eventXp, gainXp, gainGold, addRested, spendGold, addGoldRaw } from './progress.js';
import {
  V, rollDrop, makeFixedGear, makeConsumable, addToBag, bagIndex, sellValue, takeConsumable, spareItems, canAdd, oldGear, bagCapacity, rewardChoices,
} from './items.js';
import { generateZone, contentLevel, vendorStock, composeEncounter, pickFrom } from './map.js';
import { zoneContent, campEnemies, CAMP_Z } from './content.js';
import { startFight, endFight, zoneDanger } from './combat.js';
import {
  isLegacy, bagsDemo, firstCampDemo, heroOf, newHero, powerOf, checkpointHero, campLevelNow, clMax, oruvathScale, zoneBand, econV2, oruvathRules,
  startSnap, sinceLast, isDemo, heatLayer, finaleDemo, hallDemo, dangerDemo, lootDemo, dimCostDemo,
} from './legacy.js';
import { parTime } from './meta.js';
import { makeBoss } from './boss.js';
import { ascOver, newHeatStats, heatTime, heatZoneEntered, heatNodeEntered, heatFightWon } from './heat.js';
import {
  isExpedition, grindMaxWaves, xpWeight, nodeTime, generateExpZone, refreshVision, zoneTime, frontAt, dimmedNow,
  visionKit, canEnter, roadNameOf, outwardStep, dimFightTime, swiftXp, zoneSeed, dimAt, dimmedAt, dimClock, frontTime,
  leanFirst,
} from './expedition.js';
import { newPrep, applySetOut, buyPrep, buyPrepError, contractsAtZone, siteWon, expireContracts, ownedPerks, bountyReward, bountyRoadXp } from './contracts.js';
import { newTutorial, setupGuidedZone, fightOverlay, overlayFightEnd, rescueTarget, rescueCap, guidedZone } from './tutorial.js';

// ---------------- Meta at run start (rules 11.4) ----------------
/**
 * Run modifiers from the profile's unlocks. A rank above the catalogue's ranks (a profile saved under an older
 * catalogue, e.g. Keen 3 or Ancestral Insight 2 before M2 v3, Vigor 5 before M2 v4) counts as the maximum rank, so a
 * profile never exceeds the meta power budget (rules 11.2, D32). An owned id that is not in the catalogue (Wayfinder,
 * removed in M2 v4; Starforged Arms, removed in M2 v5) is ignored: no effect and no refund; the profile keeps it
 * stored (D42, D45).
 */
export function metaFromProfile(profile, classId, cat = META) {
  const u = (profile && profile.unlocks) || {};
  // Economy v2 (legacy.md 4.7 E5; cat META_HERO): an id outside the hall is retired (4.6) and counts as rank 0
  const r = (id) => (cat[id] ? Math.min(u[id] || 0, cat[id].ranks) : 0);
  // a number field is the value per rank (rank x value); a list field (hall v3d, D167: META_HERO Vigor / Edge) the value of
  // each rank, summed over the ranks owned
  const per = (id, k) => {
    if (!cat[id]) return 0;
    const v = cat[id][k];
    return Array.isArray(v) ? v.slice(0, r(id)).reduce((a, b) => a + b, 0) : r(id) * v;
  };
  return {
    hpPct: per('vigor', 'hpPct'),
    powerPct: per('edge', 'powerPct'),
    crit: per('keen', 'crit'),
    xpPct: per('quick_study', 'xpPct'),
    goldPct: per('prospector', 'goldPct'),
    bagSlots: per('pockets', 'slots'),
    satchel: r('satchel') > 0,
    heirloom: r('heirloom_blade') > 0,
    ledger: r('ledger') > 0,
    scout: r('scout') > 0,
    swiftBoots: r('swift_boots') > 0,
    alchemist: r('alchemist') > 0,
    cache: r('cache') > 0,
    relics: r('relics') > 0,
    spells: Object.values(cat).filter((m) => m.spell && r(m.id) > 0 && SPELL[m.spell].cls === classId).map((m) => m.spell),
    stormhawk: r('stormhawk') > 0,
    talentPoints: per('talent_pt', 'points'),
    resCharges: r('second_breath') > 0 ? RES_META_CHARGES : 0,
    oaths: r('oaths') > 0,
    // R5-2b B (draft): the demo hall's play-changing entries, read only from a catalogue that holds them (META_DEMO, hallDemo)
    ...(cat.hushbell ? { hushbell: r('hushbell') > 0, lesson: r('lesson') > 0, bearing: r('bearing') > 0 } : {}),
  };
}

export function newStats() {
  return {
    nodes: { quest: 0, grind: 0, elite: 0, dungeon: 0, rest: 0, vendor: 0, trainer: 0, treasure: 0, shrine: 0 },
    nodesTotal: 0, fights: 0, engages: 0, rounds: 0, bossRounds: 0, kills: { normal: 0, elite: 0, rare: 0, boss: 0 },
    quests: 0, stories: 0, dungeons: 0, goldEarned: 0, goldSpent: 0, potionsUsed: 0, resUsed: 0, dmgDealt: 0,
    dmgTaken: 0, spellDmg: {}, zonesLeft: 0, levelUps: 0, talentPoints: 0, equipDrops: 0, rests: 0, shrines: 0,
    treasures: 0, vendorVisits: 0, vendorTx: 0, trainerVisits: 0, trainerTx: 0, xpGained: 0, campWaves: 0,
    reachedBoss: false, bossPhase: 0, bossHpPct: null, timeAtBoss: null, asc: null, maxZone: 1, maxRow: 0,
    heat: newHeatStats(),
  };
}

/** Pets the profile can pick (rules 5.5; Stormhawk is a meta unlock). */
export function availablePets(profile) {
  const u = (profile && profile.unlocks) || {};
  return Object.values(PET).filter((p) => !p.meta || (u[p.meta] || 0) > 0).map((p) => p.id);
}

// ---------------- Run start (rules 1.2) ----------------
export function startRun(s, ev) {
  const c = s.create;
  const cls = CLASS[c.classId];
  s.seed = c.seed;
  // Economy v2 (legacy.md 4.7 E5): a Legacy run reads the hall's effects (META_HERO), a level-60 run META; R5-2b B (draft):
  // a demo run with hallDemo reads the demo hall's new entries as well (META_DEMO)
  s.meta = metaFromProfile(s.profile, c.classId, econV2(s) ? (hallDemo(s) ? { ...META_HERO, ...META_DEMO } : META_HERO) : META);
  // D169 (legacy.md 2.4.3 item 2, draft): in a Legacy run with the D157 numbers (oruvathRules) Lost Technique I (Hunter)
  // teaches no Ricochet Bolt; s.meta.keenRicochet marks its Keen Shot passive (spells.js keenRicochet). The field exists only
  // then, so every other run's state is as before.
  if (oruvathRules(s) && s.meta.spells.includes(KEEN_RICOCHET.replaces)) {
    s.meta.spells = s.meta.spells.filter((id) => id !== KEEN_RICOCHET.replaces);
    s.meta.keenRicochet = true;
  }
  s.oaths = c.oaths.slice();
  s.nextUid = 1;
  s.time = 0;
  s.met = []; // normal enemy templates met in the run (rules 7.12, M2b v13 row 6; combat.js startFight)
  if (finaleDemo(s)) s.finale = { won: false, tries: 0, weir: false }; // R5-2b C (draft): the demo's zone 2 finale
  if (c.tutorial) s.tutorial = newTutorial(); // M3 guided run (m3-onboarding.md 2, E1): only with newRun's tutorial option
  s.player = {
    name: c.name || cls.name, classId: c.classId, level: 1, xp: 0, rested: 0, hp: 0, mana: 0, gold: START_GOLD,
    spells: {}, spellOrder: [], bar: new Array(SPELL_BAR_SLOTS).fill(null), itemBar: new Array(ITEM_BAR_SLOTS).fill(null),
    talents: {}, talentSpent: 0, equipped: {}, bag: [], buffs: {}, res: { boon: 0, meta: s.meta.resCharges },
    pet: c.classId === 'hunter' ? { id: c.petId, hp: 0, alive: true } : null, uniquesFound: [], freeRespec: false, d: null,
  };
  const p = s.player;
  for (const slot of SLOT_IDS) p.equipped[slot] = null;
  cls.startSpells.forEach((id, i) => { p.spells[id] = { tl: 1, rank: 1 }; p.spellOrder.push(id); p.bar[i] = id; });
  const txt = s.content.classes[c.classId];
  s.stats = newStats();
  if (isLegacy(s)) startHero(s, txt);
  else {
    p.equipped.weapon = s.meta.heirloom
      ? makeFixedGear(s, 'weapon', META.heirloom_blade.rarity, META.heirloom_blade.ilvl, txt.heirloomWeapon)
      : makeFixedGear(s, 'weapon', 'common', 1, txt.startWeapon);
    p.equipped.chest = makeFixedGear(s, 'chest', 'common', 1, txt.startChest);
  }
  refreshDerived(s);
  // demo.md 3.3 (R3-2, draft): a demo run keeps the hero's start (written as the hero's `last`) and the change since the last run
  if (isDemo(s) && s.hero) {
    s.hero.snap = startSnap(s);
    const was = heroOf(s.profile, c.classId);
    if (was && was.last) s.hero.since = sinceLast(was.last, s.hero.snap);
    // R4-3 (demo blind round 4 skipper: "Stilts and Snares" and its text in back-to-back runs; draft): the quests this hero
    // completed in its last demo run (the hero's `quests`), offered after every other quest of their zone (expedition.js)
    s.hero.lastQuests = was && Array.isArray(was.quests) ? was.quests.slice() : [];
    s.hero.quests = [];
  }
  addToBag(s, makeConsumable(s, 'trail_rations', START_RATIONS));
  if (s.meta.satchel) addToBag(s, makeConsumable(s, 'healing_draught', META.satchel.potions));
  // R5-2b B1 (draft): Stillchime in the bags and on item slot HUSHBELL_SLOT (key 9), HUSHBELL_CHARGES rings this zone
  if (s.meta.hushbell) {
    addToBag(s, makeConsumable(s, META_DEMO.hushbell.item, 1));
    p.itemBar[HUSHBELL_SLOT] = META_DEMO.hushbell.item;
    p.hush = HUSHBELL_CHARGES;
  }
  p.hp = p.d.maxHp;
  p.mana = p.d.maxMana;
  if (p.pet) p.pet.hp = p.d.petMaxHp;
  s.loot = [];
  s.node = null;
  s.fight = null;
  s.service = null;
  s.lootRng = null;
  s.death = null;
  s.outcome = null;
  s.result = null;
  ev.push({ t: 'runStart', classId: c.classId, petId: c.petId, seed: s.seed, oaths: s.oaths });
  if (isExpedition(s)) startExpedition(s);
  if (isExpedition(s) && s.exp.prep) {
    // Expedition with the start camp (expedition.md 1, 2; prep): PREP comes first; SET_OUT enters zone 1.
    newPrep(s);
    setPhase(s, ev, 'PREP');
    // R6-4 (design-2026-12-03-r6.md 4.2 step 2, GATES.firstCampDemo, draft): a demo profile's lean first run has no start
    // camp to read: the camp's defaults are bought for the player (the Ember of Return, then Field Draughts, as the
    // engine's default camp, autoplay.js prepPolicy) and the run sets out at once, to zone 1's hub
    if (firstCampDemo(s) && leanFirst(s)) {
      for (const id of ['prep_ember', 'prep_draughts']) if (!buyPrepError(s, id)) buyPrep(s, ev, id);
      setOut(s, ev);
    }
    return;
  }
  enterZone(s, ev, 1);
}

/**
 * The run's start in a Legacy run (legacy.md 1.6-1.7): the class's hero from the profile (a new one at level 1 when the
 * class has none: the name is the run's), its level (the power level POWER_OF_LEVEL[H]), hero XP and talents; its known
 * spells (those of this run: class spells, talent spells of its talents, meta spells the profile owns) and then every
 * spell the trainer teaches up to the power level, learned and trained to it, free, rank = the hero level; the hero's
 * action bar (new spells go to the spellbook; a hero without a bar of its own gets the class's start bar, the new spells
 * placed while a slot is free); the Wayfarer's kit: a KIT_RARITY item of the power level in each of the ten slots (weapon
 * and chest keep the class's start names; Heirloom Blade makes the weapon uncommon); START_GOLD_V × V(P) gold.
 * state.hero: the run's record (start, bands fixed at each zone's arrival, the Camp's level, levels gained).
 */
function startHero(s, txt) {
  const c = s.create;
  const p = s.player;
  const hero = heroOf(s.profile, c.classId) || newHero(c.classId, c.name);
  p.name = c.name || hero.name || p.name;
  p.heroLevel = hero.level;
  p.level = powerOf(hero.level);
  p.xp = hero.xp;
  s.hero = { start: { level: hero.level, xp: hero.xp }, bands: {}, camp: null, gained: 0, over: 0 };
  // talents (kept on the hero; legacy.md 1.6, 1.8) and the spells they give
  for (const [id, r] of Object.entries(hero.talents || {})) {
    const t = TALENT[id];
    if (!t || t.cls !== c.classId || !(r > 0)) continue;
    p.talents[id] = Math.min(r, t.ranks);
    p.talentSpent += p.talents[id];
  }
  const teach = trainerSpells(s);
  const valid = (id) => !!SPELL[id] && SPELL[id].cls === c.classId && (SPELL[id].source === 'talent'
    ? Object.keys(p.talents).some((tid) => TALENT[tid].spell === id) : teach.includes(id) && SPELL[id].lvl <= p.level);
  const own = !!hero.bar;
  const know = (id) => {
    if (p.spells[id] || !valid(id)) return;
    p.spells[id] = { tl: p.level, rank: hero.level };
    p.spellOrder.push(id);
    if (!own) placeOnBar(s, id);
  };
  for (const id of hero.spellOrder || []) know(id);
  for (const id of Object.keys(p.talents)) if (TALENT[id].spell) know(TALENT[id].spell);
  teach.filter((id) => SPELL[id].lvl <= p.level).sort((a, b) => SPELL[a].lvl - SPELL[b].lvl || (a < b ? -1 : 1)).forEach(know);
  for (const id of Object.keys(p.spells)) if (SPELL[id].source !== 'talent') p.spells[id] = { tl: p.level, rank: hero.level };
  if (isDemo(s) && hero.barEdited) p.barEdited = true; // R7-2 Q1 (D208, draft): an edited bar stays the player's
  if (own) p.bar = hero.bar.slice(0, SPELL_BAR_SLOTS).map((id) => (id && p.spells[id] ? id : null)).concat(new Array(SPELL_BAR_SLOTS).fill(null)).slice(0, SPELL_BAR_SLOTS);
  // R6-1 item 5 (blind round 6: the hub's 1 and 2 were the fight's 2 and 1): a demo hero without a bar of its own starts
  // with its spells in autoplay's bar order (ENGINE_ASSUMPTION.AUTO_BAR_ORDER), so Autoplay never swaps them at the hub
  else if (isDemo(s)) {
    const order = autoBarOrder(s).filter((id) => p.bar.includes(id)); // R6-2: the rotation's order with rotationDemo
    const rest = p.bar.filter((id) => id && !order.includes(id));
    p.bar = [...order, ...rest, ...new Array(SPELL_BAR_SLOTS).fill(null)].slice(0, SPELL_BAR_SLOTS);
  }
  // the Wayfarer's kit (legacy.md 1.6): weapon and chest first (their uids as before), then the other slots in SLOT_IDS order
  const P = p.level;
  // R4-3 (draft): the kit's main stat is KIT_MAIN_SHARE of its points (the rest Stamina), below found gear of its level
  p.equipped.weapon = s.meta.heirloom ? makeFixedGear(s, 'weapon', META.heirloom_blade.rarity, P, txt.heirloomWeapon) : makeFixedGear(s, 'weapon', KIT_RARITY, P, txt.startWeapon, KIT_MAIN_SHARE);
  p.equipped.chest = makeFixedGear(s, 'chest', KIT_RARITY, P, txt.startChest, KIT_MAIN_SHARE);
  for (const slot of SLOT_IDS) if (!p.equipped[slot]) p.equipped[slot] = makeFixedGear(s, slot, KIT_RARITY, P, null, KIT_MAIN_SHARE);
  p.gold = rnd(START_GOLD_V * V(P));
}

/**
 * SET_OUT (expedition.md 2; prep): the purchases take effect, unspent points become Reserve, then zone 1's hub. R5-2b B3
 * (draft): with Style Token owned the run's Bearing is `bearing` (one of BEARINGS[class]), else the hero's last pick, else
 * the class's control Bearing (state.bearing; event `bearing` { id }).
 */
export function setOut(s, ev, { enter = true, bearing = null } = {}) {
  applySetOut(s, ev);
  if (s.meta && s.meta.bearing) {
    s.bearing = bearingOf(s, bearing);
    ev.push({ t: 'bearing', id: s.bearing });
  }
  if (enter) enterZone(s, ev, 1);
}
/**
 * R5-2b B3 (draft): the Bearing a SET_OUT gives the run: `want` when it is one of the class's, else the hero's last pick
 * (its record's `bearing`), else the class's control Bearing (BEARINGS[class][1]). Also the start camp's preselection.
 */
export function bearingOf(s, want = null) {
  const list = BEARINGS[s.player.classId] || [];
  if (want && list.includes(want)) return want;
  const hero = heroOf(s.profile, s.player.classId);
  if (hero && list.includes(hero.bearing)) return hero.bearing;
  return list[1] || list[0] || null;
}
/** R5-2b B3 (draft): the start camp's Bearing view: { options: [{ id, name, kind, option }], pick } with Style Token owned, else null. */
export function bearingView(s) {
  if (!s.meta || !s.meta.bearing || !s.player) return null;
  return { options: (BEARINGS[s.player.classId] || []).map((id) => ({ id, name: BEARING[id].name, kind: BEARING[id].kind, option: BEARING[id].option })), pick: s.bearing || bearingOf(s) };
}

/**
 * Expedition map (rules 1.9) at run start (also debug.setMapMode, engine-api.md 12): the vision kit and the Dimming option
 * of state.create, Homeward Bell charges, the settle flags (pending: tolls were spent since the last Dimming check;
 * bellPending: the Bell is ringing), and the per-run and per-zone counters.
 */
export function startExpedition(s) {
  const c = s.create;
  s.exp = {
    vision: visionKit(c.vision), bell: Math.min(BELL_MAX_CHARGES, BELL_START_CHARGES), pending: false, bellPending: false, dimming: c.dimming !== false,
    // M2b v12 (D101): the last MOVE walked farther from the Shardfall; set by that MOVE, read and cleared by its settle step.
    outward: false,
    // Start camp and contracts (prep, expedition.md 2-3; newRun option prep): contracts taken, Reserve, Spyglass charges,
    // the Pack Mule. Without the option none of it is used.
    prep: !!c.prep, contracts: [], nextContract: 1, reserve: 0, spyglass: 0, mule: false,
  };
  // Vision perks owned from meta (expedition.md 2.4, 8.2: Cartographer, Old Hand) last every run with the start camp.
  const owned = s.exp.prep ? ownedPerks(s) : [];
  if (owned.includes('prep_charts')) s.exp.vision.regions = true;
  if (owned.includes('prep_tracker')) s.exp.vision.tracker = TRACKER_RADIUS;
  // The catalogue's expedition effects (expedition.md 8.2, M2b v11 build), with the start camp as the entries above:
  // Scout's Eye is Pathfinder (node types within PATHFINDER_RADIUS hops), Swift Boots +1 Bell charge (at most BELL_MAX_CHARGES).
  if (s.exp.prep && s.meta.scout) s.exp.vision.typeRadius = Math.max(s.exp.vision.typeRadius, META.scout.expedition.typeRadius);
  if (s.exp.prep && s.meta.swiftBoots) s.exp.bell = Math.min(BELL_MAX_CHARGES, s.exp.bell + META.swift_boots.expedition.bell);
  s.stats.exp = { walks: 0, passes: 0, dimFights: 0, bells: 0, bellExits: 0, roads: 0, swift: 0, maxRing: 0, zones: [], preps: 0, hubOffers: 0 };
}

// ---------------- Zones, hub, camp ----------------
/**
 * Spend `t` tolls (M2b v7: state.time in whole tolls; the `time` event). `from`: a walk's or a pass's node of departure,
 * whose Dimming clock the meter showed when the toll started (heat.js heatTime; blind Legacy v2 2026-11-20).
 */
export function addTime(s, ev, t, why, from = null) {
  if (t <= 0) return;
  heatTime(s, t, why, from); // rules 1.7.4: each toll counted in the heat state it starts in
  s.time += t;
  ev.push({ t: 'time', add: t, total: s.time, why });
  if (s.exp && s.zone && !s.zone.camp) dimmingAfterTime(s, ev, t, why);
}

/**
 * Expedition (rules 1.9.6): tolls in a zone move the Dimming. A `dimming` event lists the nodes the front newly covers
 * (every node by its hops, the Dungeon too since M2b v12). Tolls other than a Dimmed encounter's own mark the step for
 * the settle check (settleExpedition). D152 (changes-m3-v2.md): with a schedule or a held corridor (zone.dimBase,
 * zone.hold; 3.2, 2.2) the event lists the nodes whose dimAt falls in (zt - t, zt], when there are any. A guided rescue's
 * tolls (why 'rescue', GATES.rescueDim; 3.4) do not move the Dimming: zone.dimShift grows by them, then by one toll at a
 * time while more than DIM_RESCUE_MAX_SHARE of the zone's nodes are Dimmed (event `dimBack` { tolls } when it fell back).
 */
function dimmingAfterTime(s, ev, t, why) {
  if (why === 'travel') return; // on the Road: the zone is left
  const zone = s.zone;
  const zt = zoneTime(s);
  if (why !== 'dim') s.exp.pending = true;
  if (zone.dimOff) return; // a run without the Dimming (newRun option dimming: false, D50)
  if (why === 'rescue' && GATES.rescueDim) {
    zone.dimShift = (zone.dimShift || 0) + t;
    const cap = Math.floor(DIM_RESCUE_MAX_SHARE * zone.nodes.length);
    let back = 0;
    while (zone.nodes.filter((n) => dimmedAt(zone, n.id, zt)).length > cap) { zone.dimShift += 1; back += 1; }
    if (back) ev.push({ t: 'dimBack', tolls: back });
    return;
  }
  if (zone.dimBase || zone.hold) {
    const dimmed = zone.nodes.filter((n) => { const at = dimAt(zone, n.id); return at > zt - t && at <= zt; }).map((n) => n.id);
    if (dimmed.length) ev.push({ t: 'dimming', front: frontAt(dimClock(zone, zt)), dimmed });
    return;
  }
  const c = dimClock(zone, zt);
  const before = frontAt(c - t);
  const now = frontAt(c);
  if (now > before) {
    const dimmed = zone.nodes.filter((n) => zone.shardDist[n.id] > before && zone.shardDist[n.id] <= now).map((n) => n.id);
    ev.push({ t: 'dimming', front: now, dimmed });
  }
}

function setPhase(s, ev, phase) {
  if (s.phase !== phase) ev.push({ t: 'phase', phase });
  s.phase = phase;
}

/**
 * Enter zone z's hub (the Camp after zone ZONE_COUNT). again: a dev tool draws the same zone again (debug.setMapMode,
 * engine-api.md 12): the zone's heat record stays as it is.
 */
export function enterZone(s, ev, z, { again = false } = {}) {
  if (z > ZONE_COUNT) { enterCamp(s, ev); return; }
  if (s.player && s.player.hush !== undefined) s.player.hush = HUSHBELL_CHARGES; // R5-2b B1 (draft): Stillchime rings again
  if (isExpedition(s)) {
    // Expedition map (rules 1.9): the zone graph; the player starts on the hub, its neighbours in view.
    s.zone = generateExpZone(s, z);
    s.exp.pending = false;
    s.exp.bellPending = false;
    if (s.exp.prep) contractsAtZone(s); // prep (expedition.md 3.3, 3.6): the hub contract on offer, the sites of held contracts
    if (s.tutorial && z === 1) setupGuidedZone(s); // M3 (m3-onboarding.md 2.3): Gorrak, the scripts and site fights
    refreshVision(s);
    s.stats.exp.zones.push({ z, time: 0, nodes: 0, walks: 0, passes: 0, dimFights: 0, exit: null, swift: 0 });
  } else {
    s.zone = generateZone(s, z);
  }
  s.hub = { used: { trainer: false, vendor: false, inn: false }, ledgerFree: s.meta.ledger };
  s.service = null;
  s.stats.maxZone = Math.max(s.stats.maxZone, z);
  if (!again) heatZoneEntered(s); // rules 1.7.1: the line moves one share ahead
  // Legacy (legacy.md 1.5, 2.1): the zone's band was fixed by its generation; the hero goes to the run's profile
  if (isLegacy(s)) checkpointHero(s);
  ev.push(isLegacy(s) ? { t: 'zone', z, name: zoneContent(s.content, z).name, band: zoneBand(s, z) } : { t: 'zone', z, name: zoneContent(s.content, z).name });
  // M3 v3 (D153, changes-m3-v3.md 3; GATES.bountyRoad): Gorrak's bounty XP on arrival at zone 2's hub, once, on a guided
  // lean first run, whatever his fight's outcome (won, fled, rescued, never fought; after a skip too)
  if (z === 2 && GATES.bountyRoad && GATES.gorrakBounty && s.tutorial && leanFirst(s) && !s.tutorial.roadPaid) {
    s.tutorial.roadPaid = true;
    bountyRoadXp(s, ev);
  }
  setPhase(s, ev, 'ZONE_HUB');
}

function enterCamp(s, ev) {
  s.zone = { z: CAMP_Z, camp: true };
  heatZoneEntered(s); // rules 1.7.1: at the Camp the line is the par
  s.hub = { used: { trainer: false, vendor: false, inn: false }, ledgerFree: s.meta.ledger };
  s.camp = { waves: 0 };
  s.service = null;
  // Legacy (legacy.md 2.4): the Camp's level is the hero's power level at arrival + CAMP_TIER; the hero to the profile
  if (isLegacy(s)) { s.hero.camp = campLevelNow(s); checkpointHero(s); }
  ev.push(isLegacy(s) ? { t: 'camp', name: s.content.camp.name, level: s.hero.camp } : { t: 'camp', name: s.content.camp.name });
  setPhase(s, ev, 'CAMP');
}

/** The Camp's level: CAMP_GRIND_LEVEL, in a Legacy run the level fixed at arrival (legacy.md 2.4). */
const campLevel = (s) => (isLegacy(s) && s.hero && s.hero.camp ? s.hero.camp : CAMP_GRIND_LEVEL);

/** Zone exit level ZONE_LEVELS × z (rules 1.5; autoplay's and the rows map's). A Legacy run has none (legacy.md 5.8 item 1). */
export const exitLevel = (z) => ZONE_LEVELS * z;

/** Level from which TRAVEL_ON is legal in zone z (rules 1.5, M2 v2): exit level - TRAVEL_EARLY_LEVELS, Swift Boots one lower. */
export function travelLevel(s, z = s.zone.z) {
  return exitLevel(z) - TRAVEL_EARLY_LEVELS - (s.meta.swiftBoots ? META.swift_boots.levels : 0);
}

/** TRAVEL_ON allowed (rules 1.5): at travelLevel or after the last row (then forced). */
export function canTravel(s) {
  if (s.phase !== 'MAP' || s.node || !s.zone || s.zone.camp) return false;
  return s.player.level >= travelLevel(s) || s.zone.pos.r >= ZONE_CHOICE_ROWS;
}

export function travelOn(s, ev) {
  addTime(s, ev, TIME_TRAVEL, 'travel'); // every profile (M2 v4: Wayfinder removed)
  if (!demoEarly(s, s.zone.z)) s.stats.zonesLeft += 1; // demo.md 1.2a
  ev.push({ t: 'travel', from: s.zone.z });
  if (demoCut(s, ev, s.zone.z, 'travel')) return;
  enterZone(s, ev, s.zone.z + 1);
}

/** Rest effect (rules 2.5): full HP, mana and pet HP, dead pet revived, rested pool. */
export function restEffect(s, ev) {
  const p = s.player;
  p.hp = p.d.maxHp;
  p.mana = p.d.maxMana;
  if (p.pet) { p.pet.alive = true; p.pet.hp = p.d.petMaxHp; }
  addRested(s, REST_RESTED_FRAC);
  s.stats.rests += 1;
  ev.push({ t: 'rest', hp: p.hp, mana: p.mana, rested: p.rested });
}

export function openService(s, ev, kind) {
  const camp = s.phase === 'CAMP';
  s.hub.used[kind] = true;
  if (kind === 'inn') {
    addTime(s, ev, TIME_REST, 'inn');
    restEffect(s, ev);
    return;
  }
  if (kind === 'trainer') {
    addTime(s, ev, TIME_TRAINER, 'trainer');
    s.service = { kind: 'trainer', where: camp ? 'camp' : 'hub' };
    s.stats.trainerVisits += 1;
  } else {
    addTime(s, ev, TIME_VENDOR, 'vendor');
    const z = camp ? CAMP_Z : s.zone.z;
    // Legacy (legacy.md 2.4, 2.5): the hub's vendor at the zone's band, the Camp's at the Camp's level
    const cl = camp ? (isLegacy(s) ? campLevel(s) : MAX_LEVEL) : isLegacy(s) && isExpedition(s) ? zoneBand(s, z) : contentLevel(z, 0);
    let stock;
    if (!camp && isExpedition(s)) {
      // Expedition (rules 1.9.2): the hub vendor's stock is drawn once per zone (nodeId(z, 0)) and keeps what was sold.
      if (!s.zone.hubStock) s.zone.hubStock = vendorStock(s, STREAM.nodeId(zoneSeed(s, z), z, 0), cl);
      stock = deepClone(s.zone.hubStock);
    } else stock = vendorStock(s, STREAM.node(s.seed, z, 0, 0), cl);
    s.service = { kind: 'vendor', where: camp ? 'camp' : 'hub', cl, stock };
    s.stats.vendorVisits += 1;
  }
  ev.push({ t: 'service', service: kind, where: s.service.where });
}

export function leaveService(s, ev) {
  const where = s.service.where;
  if (where === 'hub' && s.service.kind === 'vendor' && s.zone && s.zone.hubStock) s.zone.hubStock = s.service.stock;
  s.service = null;
  ev.push({ t: 'serviceClosed' });
  if (where === 'node') completeNode(s, ev);
}

// ---------------- Timed buffs (boons, elixir) ----------------
/** Called when a node is entered (map node, camp wave, boss): BOON_NODES / ELIXIR_NODES count entered nodes. */
function advanceBuffs(s, ev) {
  const b = s.player.buffs;
  for (const k of Object.keys(b)) {
    if (b[k].left > 0) { b[k].active = true; b[k].left -= 1; }
    else { delete b[k]; ev.push({ t: 'buffEnd', id: k }); }
  }
}

// ---------------- Map and nodes ----------------
/** Fight stream of the current node: fight(z,r,l,k), or fightId(z,id,k) on the expedition map (rules 1.9.2). */
function fightRng(s, k) {
  const n = s.node;
  return n.id !== undefined ? STREAM.fightId(zoneSeed(s, s.zone.z), s.zone.z, n.id, k) : STREAM.fight(s.seed, s.zone.z, n.r, n.l, k);
}

/** The map definition of the current node. */
function nodeDef(s) {
  const n = s.node;
  return n.id !== undefined ? s.zone.nodes[n.id] : s.zone.rows[n.r - 1][n.l];
}

/** Add pool of a zone's fights (rules 7.12, combat v2): summons and Signal reinforcements; zone `addPool` or normals. */
export const zoneAddPool = (zn) => (Array.isArray(zn.addPool) && zn.addPool.length ? zn.addPool : zn.normals);

function nodeFight(s, ev, kind, k, enemies, extra = {}) {
  const n = s.node;
  const zn = zoneContent(s.content, s.zone.z);
  const ov = s.tutorial ? fightOverlay(s, kind) : null; // M3 guided run: the overlay's role and wind-ups (D138)
  startFight(s, ev, {
    kind, k, z: s.zone.z, rng: fightRng(s, k), enemies, addLevel: extra.addLevel || n.cl, addPool: zoneAddPool(zn),
    dropMult: extra.dropMult || 1, canFlee: kind !== 'dboss', noStealth: kind === 'dboss', heat: n.heat || null,
    ...(ov || {}),
  });
}

/** CHOOSE_NODE (rules 1.4): enter lane `lane` of the next row. */
export function chooseNode(s, ev, lane) {
  const zone = s.zone;
  const r = zone.pos.r + 1;
  const def = zone.rows[r - 1][lane];
  zone.pos = { r, l: lane };
  zone.path.push(lane);
  s.stats.maxRow = Math.max(s.stats.maxRow, r);
  beginNode(s, ev, def, r, lane);
}

/**
 * Enter a node and start its content (rules 2): on today's map at (r, l), on the expedition map at node id def.id
 * (r undefined). Tolls by type (nodeTime: rules 2.0, 1.9.8). Heat (rules 1.7.3): the node's heat state is fixed first,
 * before its tolls (on the expedition map with the Dimming's clock of this node), and pays everything the node pays.
 */
function beginNode(s, ev, def, r, lane) {
  const zone = s.zone;
  const exp = r === undefined;
  const heat = heatNodeEntered(s);
  advanceBuffs(s, ev);
  s.stats.nodes[def.type] += 1;
  s.stats.nodesTotal += 1;
  if (exp) zoneRecord(s).nodes += 1;
  s.lootRng = exp ? STREAM.lootId(zoneSeed(s, zone.z), zone.z, def.id) : STREAM.loot(s.seed, zone.z, r, lane);
  s.node = exp ? { type: def.type, id: def.id, cl: def.cl, stage: 'fight', k: 0, heat } : { type: def.type, r, l: lane, cl: def.cl, stage: 'fight', k: 0, heat };
  const n = s.node;
  setPhase(s, ev, 'NODE');
  ev.push(exp ? { t: 'node', type: def.type, id: def.id, ring: def.ring, cl: def.cl, heat } : { t: 'node', type: def.type, r, l: lane, cl: def.cl, heat });
  switch (def.type) {
    case 'quest':
      addTime(s, ev, nodeTime(s, 'quest'), 'quest');
      n.quest = def.quest;
      ev.push({ t: 'quest', quest: def.quest });
      nodeFight(s, ev, 'quest', 0, def.mobs.map((tid) => ({ tid, level: def.cl, variant: 'normal' })));
      break;
    case 'grind':
      n.stage = 'grindSetup';
      n.planned = 0;
      n.wavesDone = 0;
      // A Grind that allows one wave starts it on entry (rules 1.9.8: no choice to make).
      if (grindMaxWaves(s) === 1) startGrind(s, ev, 1);
      break;
    case 'elite': {
      addTime(s, ev, nodeTime(s, 'elite'), 'elite');
      const en = [{ tid: def.elite, level: def.eliteLevel, variant: def.rare ? 'rare' : 'elite' }];
      if (def.add) en.push({ tid: def.add, level: def.cl, variant: 'normal' });
      nodeFight(s, ev, 'elite', 0, en);
      break;
    }
    case 'dungeon':
      addTime(s, ev, nodeTime(s, 'dungeon'), 'dungeon');
      n.bossLevel = def.bossLevel;
      startDungeonFight(s, ev, 0);
      break;
    case 'rest':
      addTime(s, ev, nodeTime(s, 'rest'), 'rest');
      restEffect(s, ev);
      completeNode(s, ev);
      break;
    case 'vendor':
      addTime(s, ev, nodeTime(s, 'vendor'), 'vendor');
      n.stage = 'service';
      s.service = { kind: 'vendor', where: 'node', cl: def.cl, stock: deepClone(def.stock) };
      s.stats.vendorVisits += 1;
      ev.push({ t: 'service', service: 'vendor', where: 'node' });
      break;
    case 'trainer':
      addTime(s, ev, nodeTime(s, 'trainer'), 'trainer');
      n.stage = 'service';
      s.service = { kind: 'trainer', where: 'node' };
      s.stats.trainerVisits += 1;
      ev.push({ t: 'service', service: 'trainer', where: 'node' });
      break;
    case 'treasure':
      addTime(s, ev, nodeTime(s, 'treasure'), 'treasure');
      s.stats.treasures += 1;
      n.trap = nextFloat(s.lootRng) < TREASURE_TRAP_CHANCE; // first draw of loot(z,r,l) / loot(z,id)
      if (def.guard) nodeFight(s, ev, 'treasure', 0, [{ tid: def.guard, level: def.cl, variant: 'normal' }]);
      else { openChest(s, ev); completeNode(s, ev); }
      break;
    case 'shrine':
      addTime(s, ev, nodeTime(s, 'shrine'), 'shrine');
      s.stats.shrines += 1;
      n.stage = 'reward';
      n.rewards = [{ kind: 'boons', boons: def.boons.slice() }];
      break;
    default:
      throw new Error(`unknown node type ${def.type}`);
  }
}

function startDungeonFight(s, ev, k) {
  const n = s.node;
  const def = nodeDef(s);
  n.k = k;
  n.stage = 'fight';
  // def.trash.length = DUNGEON_TRASH_FIGHTS (rules 2.4), EXPED_DUNGEON_TRASH_FIGHTS on the expedition map (1.9.8).
  if (k < def.trash.length) nodeFight(s, ev, 'trash', k, def.trash[k].map((tid) => ({ tid, level: def.trashLevel, variant: 'trash' })), { addLevel: def.trashLevel });
  else nodeFight(s, ev, 'dboss', k, [{ tid: def.boss, level: def.bossLevel, variant: 'dboss', ...(mawgrimMage(s) ? { hpMult: MAWGRIM_HP_MAGE } : {}) }], { addLevel: def.trashLevel });
}
/** R5-2d Mage lever (draft): a danger demo run's Mage, started at hero MAWGRIM_MAGE_HEROES, meets zone 2's dungeon boss with less HP. */
function mawgrimMage(s) {
  const h0 = s.hero && s.hero.start ? s.hero.start.level : 0;
  return dangerDemo(s) && s.zone.z === DEMO_LAST_ZONE && s.player.classId === 'mage' && h0 >= MAWGRIM_MAGE_HEROES[0] && h0 <= MAWGRIM_MAGE_HEROES[1];
}

export function startGrind(s, ev, waves) {
  const n = s.node;
  n.planned = waves;
  startGrindWave(s, ev);
}

function startGrindWave(s, ev) {
  const n = s.node;
  const def = nodeDef(s);
  addTime(s, ev, nodeTime(s, 'grind'), 'grind');
  n.k = n.wavesDone;
  n.stage = 'fight';
  nodeFight(s, ev, 'grind', n.k, def.waves[n.k].map((tid) => ({ tid, level: def.cl, variant: 'normal' })), { dropMult: GRIND_DROP_MULT });
}

export function nextFight(s, ev) {
  const n = s.node;
  if (n.type === 'grind') startGrindWave(s, ev);
  else startDungeonFight(s, ev, n.k + 1);
}

export function completeNode(s, ev) {
  const n = s.node;
  if (n) {
    if (n.id !== undefined) {
      s.zone.nodes[n.id].done = true;
      ev.push({ t: 'nodeDone', type: n.type, id: n.id });
    } else {
      s.zone.rows[n.r - 1][n.l].done = true;
      ev.push({ t: 'nodeDone', type: n.type, r: n.r, l: n.l });
    }
  }
  s.node = null;
  s.lootRng = null;
  s.service = null;
  setPhase(s, ev, 'MAP');
}

// ---------------- Expedition map (rules 1.9) ----------------
/** The per-zone counters of the current expedition zone (summary `expedition.zones`). */
const zoneRecord = (s) => s.stats.exp.zones[s.stats.exp.zones.length - 1];

/** Can MOVE enter node id's content (rules 1.9.4)? Defined in expedition.js (heat.js previews use it too). */
export { canEnter };

function stepTo(s, ev, id, via) {
  const zone = s.zone;
  const from = zone.pos;
  zone.pos = id;
  zone.path.push(id);
  s.stats.exp.maxRing = Math.max(s.stats.exp.maxRing, zone.nodes[id].ring);
  ev.push({ t: 'move', from, to: id, via, seen: refreshVision(s) });
}

/**
 * MOVE (rules 1.9.4): to an adjacent node. Unresolved, not the hub and not Dimmed: enter it (its content and tolls).
 * Otherwise a walk of TIME_WALK; walking onto the hub when it is not Dimmed starts a new hub visit (services again).
 * A walk records whether it went farther from the Shardfall (M2b v12, D101: a Dimmed encounter its settle step starts
 * costs TIME_DIM_ESCAPE); an entry does not (an encounter after a node's content costs TIME_DIM_FIGHT).
 */
export function moveTo(s, ev, id) {
  // R7-2 item 5 (draft): the node the player stands on (passed through, still unresolved) is entered where he stands: no step,
  // no walk; the path keeps the node he came from (a guided rescue goes back there)
  if (id === s.zone.pos && canEnter(s, id)) {
    ev.push({ t: 'move', from: id, to: id, via: 'enter', seen: [] });
    beginNode(s, ev, s.zone.nodes[id]);
    return;
  }
  if (canEnter(s, id)) {
    stepTo(s, ev, id, 'enter');
    beginNode(s, ev, s.zone.nodes[id]);
    return;
  }
  const from = s.zone.pos;
  stepTo(s, ev, id, 'walk');
  s.exp.outward = outwardStep(s.zone, from, id);
  s.stats.exp.walks += 1;
  zoneRecord(s).walks += 1;
  addTime(s, ev, TIME_WALK, 'walk', from);
  if (s.zone.nodes[id].ring === 0 && !dimmedNow(s, id)) {
    s.hub.used = { trainer: false, vendor: false, inn: false };
    setPhase(s, ev, 'ZONE_HUB');
  }
}

/** PASS_THROUGH (rules 1.9.4): walk through an adjacent unresolved node for TIME_WALK; it stays unresolved. */
export function passThrough(s, ev, id) {
  const from = s.zone.pos;
  stepTo(s, ev, id, 'pass');
  s.stats.exp.passes += 1;
  zoneRecord(s).passes += 1;
  addTime(s, ev, TIME_WALK, 'pass', from);
}

/**
 * Depth of a Dimmed encounter at node id now (rules 1.9.6). D152 (changes-m3-v2.md 3.3; GATES.steadyDim, and a corridor
 * node of the guided zone in any arm): the time since the node dimmed, max(0, floor(DIM_FRONT_HOPS × (zt - dimAt) /
 * DIM_FRONT_TIME)): 0 at the edge, +1 every 2 tolls (with the cap a node can dim later than its hops say). Otherwise the
 * front less the hops from the Shardfall, on the Dimming's clock (dimClock).
 */
export function dimDepth(s, id) {
  const zone = s.zone;
  const zt = zoneTime(s);
  if (GATES.steadyDim || (zone.hold && zone.hold.ids.includes(id))) return Math.max(0, Math.floor((DIM_FRONT_HOPS * (zt - dimAt(zone, id))) / frontTime()));
  return frontAt(dimClock(zone, zt)) - zone.shardDist[id];
}

/**
 * Dimmed encounter (rules 1.9.6) at node id: DIM_PACK_SIZE of the zone's normal templates (stream dim(z, id, n), n =
 * Dimmed encounters at this node so far; composition repair 7.14), variant shardspawn, level min(MAX_LEVEL, max(CL, L)
 * + DIM_LEVEL_PER_DEPTH × depth), depth by dimDepth (D152: by the node's time in the dark; before, front - hops from the
 * Shardfall). TIME_DIM_FIGHT, or TIME_DIM_ESCAPE when `escape` (the settle step after a MOVE that walked farther from the
 * Shardfall, M2b v12, D101); fought in phase NODE as node type `dim`; the node is not resolved by it.
 */
export function startDimEncounter(s, ev, id, escape = false) {
  const zone = s.zone;
  const z = zone.z;
  const def = zone.nodes[id];
  const depth = dimDepth(s, id);
  const level = Math.min(clMax(s), Math.max(def.cl, s.player.level) + DIM_LEVEL_PER_DEPTH * depth);
  const k = zone.dimN[id];
  zone.dimN[id] = k + 1;
  const zn = zoneContent(s.content, z);
  const rng = STREAM.dim(zoneSeed(s, z), z, id, k);
  let tids = [];
  for (let i = 0; i < DIM_PACK_SIZE; i++) tids.push(pickFrom(rng, zn.normals));
  tids = composeEncounter(s.content, rng, tids, zn.normals);
  s.stats.exp.dimFights += 1;
  zoneRecord(s).dimFights += 1;
  s.lootRng = null;
  s.node = { type: 'dim', id, cl: level, stage: 'fight', k, depth };
  setPhase(s, ev, 'NODE');
  ev.push({ t: 'dim', id, depth, level, k });
  addTime(s, ev, dimFightTime(escape), 'dim');
  startFight(s, ev, {
    kind: 'dim', k, z, rng, enemies: tids.map((tid) => ({ tid, level, variant: 'shardspawn' })), addLevel: level,
    addPool: zoneAddPool(zn), canFlee: true,
  });
}

/** After a Dimmed encounter won or fled ("passing through"): back on the map, on the same node. */
function endDimEncounter(s, ev) {
  s.node = null;
  s.lootRng = null;
  s.service = null;
  setPhase(s, ev, 'MAP');
}

/**
 * After a fight a dev tool started (node type `dev`, debug.encounter, engine-api.md 12), won or fled: back where it was
 * started (`node.from`: the map, the hub or the Camp); no map node is resolved by it.
 */
export function endDevEncounter(s, ev) {
  const from = s.node.from;
  s.node = null;
  s.lootRng = null;
  s.service = null;
  setPhase(s, ev, from);
}

/**
 * Leave the zone (Road or Bell, rules 1.9.7): record its time, count it, enter the next zone (zone 6: the Camp). The
 * travel event names the Road taken (content zones[i].roads, D51; null by the Bell or without names).
 */
function leaveZone(s, ev, by) {
  const from = s.zone.z;
  const node = s.zone.pos;
  if (s.exp.prep) expireContracts(s, ev, from); // prep (expedition.md 3.1): this zone's held contracts expire
  if (!demoEarly(s, from)) s.stats.zonesLeft += 1; // demo.md 1.2a: a demo zone 2 left early is not counted (no zone line)
  ev.push({ t: 'travel', from, by, node, road: by === 'road' ? roadNameOf(s, node) : null });
  if (demoCut(s, ev, from, by)) return;
  enterZone(s, ev, from + 1);
}

/**
 * The demo's cut (demo.md 1.2; engine-api.md 16): in a demo run (state.demo) leaving zone DEMO_LAST_ZONE, after its
 * `travel` event, ends the run: event `demoEnd` { zone, by } and outcome 'demo' (the next zone is never made, so no Camp
 * and no Oruvath). true when it ended the run.
 */
function demoCut(s, ev, from, by) {
  if (!s.demo || from < DEMO_LAST_ZONE) return false;
  // demo.md 1.2a (R2-1, draft): with fewer than DEMO_END_WINS fights won in the zone the run ends early, outcome 'left'
  const early = demoEarly(s, from);
  ev.push({ t: 'demoEnd', zone: from, by, wins: s.demoWins || 0, need: DEMO_END_WINS, ...(early ? { early: true } : {}), ...(s.finale && s.finale.won ? { finale: true } : {}) });
  endRun(s, ev, early ? 'left' : 'demo');
  return true;
}

/**
 * demo.md 1.2a: leaving zone `from` now would end a demo run early (its last zone, fewer than DEMO_END_WINS fights won there);
 * R5-2b C: never once the finale is won (its win ends the demo).
 */
const demoEarly = (s, from) => !!s.demo && from >= DEMO_LAST_ZONE && (s.demoWins || 0) < DEMO_END_WINS && !(s.finale && s.finale.won);

/**
 * demo.md 1.2a: a fight won in a demo run's last zone counts towards its demo end (state.demoWins, made at the first such
 * win; never in the full game). Every kind counts (quest, grind wave, elite, rare, dungeon, a Dimmed encounter, a
 * contract's fight); a dev tool's fight does not.
 */
function demoWin(s, kind) {
  if (!s.demo || !s.zone || s.zone.camp || s.zone.z < DEMO_LAST_ZONE || kind === 'boss' || kind === 'camp') return;
  if (s.node && s.node.type === 'dev') return;
  s.demoWins = (s.demoWins || 0) + 1;
}

/**
 * demo.md 1.2a: the view of the demo's end from the demo's last zone ({ wins, need, done }), null elsewhere and in the full game.
 * R5-2b C (draft): in a finale demo run it adds `finale` { boss (the finale boss's name), open (finaleDue: every way out
 * starts his fight now), opensAt (DEMO_FINALE_OPEN_WINS), weir (the zone's dungeon was cleared this run: he starts
 * staggered), tries (his fights started) }.
 */
/**
 * R7-2 item 6 (draft; blind round 7: the quest log promised a rare reward for 3 of 3 zone quests that never came): the zone story
 * (rules 2.1: STORY_QUESTS quests in a zone pay STORY_XP_FRAC and a rare item choice) pays in run s: on the classic map, and in a
 * demo run on the expedition map too; the full game's expedition map with the start camp keeps it retired (contracts replace it).
 */
export const storyChain = (s) => !(isExpedition(s) && s.exp && s.exp.prep) || isDemo(s);

/**
 * R7-2 item 8 (draft; blind round 7 newcomer: "zone 1 never states a goal"): the zone's goal as the map header states it, read
 * only, on an expedition zone map: { quests: { done, need: STORY_QUESTS, left: quest places not done and not Dimmed },
 * story (storyChain), gate: the guided zone's elite's name while its Roads are closed (they open after his fight), else null,
 * next: the next zone's name, done: the quests part is done (STORY_QUESTS done, or no quest place left to do) }; null elsewhere.
 */
export function zoneGoalView(s) {
  if (!isExpedition(s) || !s.zone || s.zone.camp || !s.zone.nodes) return null;
  const zone = s.zone;
  const zt = zoneTime(s);
  const done = zone.questsDone || 0;
  const left = zone.nodes.filter((n) => n.type === 'quest' && !n.done && !dimmedAt(zone, n.id, zt)).length;
  const shut = !!(zone.tut && zone.roads.some((r) => zone.nodes[r].closed));
  const el = shut && zone.tut.elite != null ? zone.nodes[zone.tut.elite] : null;
  const next = zoneContent(s.content, zone.z + 1);
  return {
    quests: { done, need: STORY_QUESTS, left }, story: storyChain(s), gate: el && el.elite ? s.content.enemies[el.elite].name : null,
    next: next ? next.name : null, done: done >= STORY_QUESTS || left === 0,
  };
}

export function demoExitView(s) {
  if (!s.demo || !s.zone || s.zone.camp || s.zone.z < DEMO_LAST_ZONE) return null;
  const wins = s.demoWins || 0;
  const v = { wins: Math.min(wins, DEMO_END_WINS), need: DEMO_END_WINS, done: wins >= DEMO_END_WINS };
  const boss = finaleDemo(s) && s.finale ? finaleBoss(s, s.zone.z) : null;
  if (boss) v.finale = { boss: s.content.enemies[boss].name, open: finaleDue(s), opensAt: DEMO_FINALE_OPEN_WINS, weir: !!s.finale.weir, tries: s.finale.tries };
  return v;
}

// ---------------- The zone 2 finale (R5-2b C; design-2026-12-02-r5.md 4, D188, draft) ----------------
/** The template id of zone z's finale boss (content zones[z - 1].finale), or null. */
const finaleBoss = (s, z) => zoneContent(s.content, z).finale || null;
/**
 * R5-2b C1: the finale is due in run s now: a finale demo run (legacy.js finaleDemo) in its last zone (DEMO_LAST_ZONE, whose
 * content names a `finale`), DEMO_FINALE_OPEN_WINS or more fights won there (state.demoWins), the finale not won yet. Every
 * way out (TAKE_ROAD, RING_BELL) then starts the finale fight instead (actions.js).
 */
export function finaleDue(s) {
  return finaleDemo(s) && !!s.finale && !s.finale.won && !!s.zone && !s.zone.camp && s.zone.z >= DEMO_LAST_ZONE
    && !!finaleBoss(s, s.zone.z) && (s.demoWins || 0) >= DEMO_FINALE_OPEN_WINS;
}
/**
 * The finale's levels (C2): the boss at the level of the zone's dungeon boss (Mawgrim's, its node's bossLevel: the band plus
 * the dungeon offsets, so D180's zone lag holds), the adds he calls at the dungeon's trash level; the hero's power level when
 * the zone has no dungeon node.
 */
function finaleLevels(s) {
  const d = s.zone.nodes ? s.zone.nodes.find((n) => n.type === 'dungeon' && n.bossLevel) : null;
  // R5-2c (D195 call 1, draft): never above the hero's power level
  const P = s.player.level;
  // R6-3 (D201, draft): from hero FINALE_LEVEL_FROM_HERO the boss at the hero's power level, the adds FINALE_ADD_LAG below
  if (finaleHigh(s)) return { boss: P, adds: Math.max(1, P - FINALE_ADD_LAG), high: true };
  return d ? { boss: Math.min(d.bossLevel, P), adds: Math.min(d.trashLevel, P) } : { boss: P, adds: P };
}
/** R6-3 (draft): the finale's rule from hero FINALE_LEVEL_FROM_HERO applies in run s now (GATES.finaleLevelDemo). */
const finaleHigh = (s) => finaleDemo(s) && !!GATES.finaleLevelDemo && (s.player.heroLevel || 0) >= FINALE_LEVEL_FROM_HERO;
/**
 * R5-2b C1-C3: TAKE_ROAD or RING_BELL while the finale is due (`by` 'road' or 'bell'): no toll and no Bell charge now (the exit
 * is paid when the finale is won, finaleOver); event `finale` { by, node (where the hero stands), tries (this one counted),
 * weir }; the zone's content `finale` as the dungeon boss variant (DUNGEON_BOSS_HP_MULT, DUNGEON_BOSS_DMG_MULT, immune to
 * control) at the level of the zone's dungeon boss, HP × FINALE_HP_MULT (× FINALE_HP_FIRST more in a profile's first run, its
 * `runs` 0: the design's lever, applied after the sim pass of docs/reports/demo-r5-2b-2026-12-03.md), his adds from the zone's add pool at its dungeon's
 * trash level, FINALE_WEIR_STAGGER STAGGERED stacks when the zone's dungeon was cleared this run (state.finale.weir). Played
 * in phase NODE as node type `finale` (no node of the map is resolved by it) on the stream finale(z, n) (n: the try, 0
 * first; k 0 its fight, 1 its loot). Fleeing is allowed: the hero stays on his node and the next way out starts it again.
 */
export function startFinale(s, ev, by) {
  const zone = s.zone;
  const z = zone.z;
  const n = s.finale.tries;
  s.finale.tries += 1;
  const lv = finaleLevels(s);
  const zn = zoneContent(s.content, z);
  const seed = zoneSeed(s, z);
  s.lootRng = STREAM.finale(seed, z, n, 1);
  s.node = { type: 'finale', id: zone.pos, cl: lv.boss, stage: 'fight', k: n, heat: null, by };
  setPhase(s, ev, 'NODE');
  ev.push({ t: 'finale', by, node: zone.pos, tries: s.finale.tries, ...(s.finale.weir ? { weir: true } : {}) });
  const first = !!(s.profile && (s.profile.runs || 0) === 0); // R5-2b C2 lever (DM12): a profile's first run
  startFight(s, ev, {
    kind: 'finale', k: n, z, rng: STREAM.finale(seed, z, n, 0), enemies: [{ tid: zn.finale, level: lv.boss, variant: 'dboss', hpMult: FINALE_HP_MULT * (first ? FINALE_HP_FIRST : 1) * (s.player.classId === 'rogue' ? FINALE_HP_ROGUE : 1) * (lv.high && s.player.classId === 'mage' ? FINALE_HP_MAGE_HIGH : 1), xpAs: FINALE_XP_AS }],
    addLevel: lv.adds, addPool: zoneAddPool(zn), canFlee: true, noStealth: true, heat: null,
    ...(s.finale.weir ? { stagger: [{ u: 0, stacks: FINALE_WEIR_STAGGER, why: 'weir' }] } : {}),
  });
}
/**
 * The finale fight ended (finishFight), won or fled: back on the map, the hero on the node he stood on. Won: state.finale.won,
 * event `finaleWon` { by }, then the way out he chose completes as it does without a finale (a Road's TIME_TRAVEL; the Bell's
 * charge and BELL_CHANNEL_TIME, then at once the exit): the zone is left and the demo ends (demoCut; outcome 'demo').
 */
function finaleOver(s, ev, outcome) {
  const by = s.node.by;
  s.node = null;
  s.lootRng = null;
  s.service = null;
  if (outcome !== 'victory') { setPhase(s, ev, 'MAP'); return; }
  s.finale.won = true;
  ev.push({ t: 'finaleWon', by });
  if (by === 'road') takeRoad(s, ev);
  else { ringBell(s, ev); completeBell(s, ev); }
}

/**
 * TAKE_ROAD (rules 1.9.7): on a Road node, TIME_TRAVEL, then the next zone's hub. Swift passage (M2b v15 row 2, D124;
 * GATES.swiftRoad): taken at zone time <= ROAD_SWIFT_TOLLS, checked before TIME_TRAVEL is paid, the Road first grants
 * swiftXp (event `swift`, then its `xp` and any `levelUp` events, why 'swift'). Once per zone (the Road leaves it); zone
 * 6's Road to the Camp too; never the Bell. `swift: false`: a dev jump (debug.nextZone) takes the Road without it.
 */
export function takeRoad(s, ev, { swift = true } = {}) {
  const rec = zoneRecord(s);
  rec.time = zoneTime(s);
  rec.exit = 'road';
  s.stats.exp.roads += 1;
  const xp = swift ? swiftXp(s) : 0;
  if (xp > 0) {
    rec.swift = xp;
    s.stats.exp.swift = (s.stats.exp.swift || 0) + 1;
    ev.push({ t: 'swift', xp, zt: rec.time, tolls: ROAD_SWIFT_TOLLS, node: s.zone.pos });
    gainXp(s, ev, xp, 'swift');
  }
  addTime(s, ev, TIME_TRAVEL, 'travel');
  leaveZone(s, ev, 'road');
}

/**
 * RING_BELL (rules 1.9.7): one charge, BELL_CHANNEL_TIME tolls. The settle step then runs a Dimmed encounter first if the
 * player's node is Dimmed, and completes the Bell (completeBell): the next zone's hub, no TIME_TRAVEL.
 */
export function ringBell(s, ev) {
  s.exp.bell -= 1;
  s.exp.bellPending = true;
  s.stats.exp.bells += 1;
  ev.push({ t: 'bell', charges: s.exp.bell, node: s.zone.pos });
  addTime(s, ev, BELL_CHANNEL_TIME, 'bell');
}

function completeBell(s, ev) {
  s.exp.bellPending = false;
  const rec = zoneRecord(s);
  rec.time = zoneTime(s);
  rec.exit = 'bell';
  s.stats.exp.bellExits += 1;
  leaveZone(s, ev, 'bell');
}

/**
 * Settle step of an expedition run (rules 1.9.6, 1.9.7), after every action: when the player is back on the map or in
 * the hub with nothing open (no node, fight, service or loot window) and tolls were spent since the last check, a
 * Dimmed encounter starts if the player's node is Dimmed (once per such action; its own tolls do not count; after a
 * MOVE that walked farther from the Shardfall it costs TIME_DIM_ESCAPE, M2b v12); never in a demo run (D186). Then a
 * ringing Bell completes. The walk's flag is cleared here, after every action: it counts only for the settle step right
 * after its MOVE.
 */
export function settleExpedition(s, ev) {
  const x = s.exp;
  if (!x) return;
  const escape = x.outward === true;
  x.outward = false;
  if (!s.zone || s.zone.camp || (s.phase !== 'MAP' && s.phase !== 'ZONE_HUB')) return;
  if (s.node || s.fight || s.service || (s.loot && s.loot.length)) return;
  if (x.pending) {
    x.pending = false;
    // D186 (demo.md 4.1a, draft): a demo run has no Dimmed encounters: a Dimmed place is lost, nothing more
    if (dimmedNow(s) && heatLayer(s)) {
      startDimEncounter(s, ev, s.zone.pos, escape);
      return;
    }
  }
  if (x.bellPending) completeBell(s, ev);
}


function openChest(s, ev) {
  const n = s.node;
  const p = s.player;
  gainGold(s, ev, TREASURE_GOLD_V * V(n.cl), 'treasure');
  if (n.trap) {
    const loss = Math.min(p.hp - 1, rnd(TREASURE_TRAP_PCT * p.d.maxHp));
    p.hp -= Math.max(0, loss);
    ev.push({ t: 'trap', amount: Math.max(0, loss) });
  }
  receiveItems(s, ev, rollDrop(s, s.lootRng, 'treasure', n.cl, s.zone.z));
}

// ---------------- Items received ----------------
/** Items into the bag; what does not fit goes to the loot window (rules 8.7). */
export function receiveItems(s, ev, items) {
  for (const it of items) {
    if (it.kind === 'gear') s.stats.equipDrops += 1;
    if (addToBag(s, it)) ev.push({ t: 'loot', item: deepClone(it), to: 'bag' });
    else { s.loot.push(it); ev.push({ t: 'loot', item: deepClone(it), to: 'window' }); }
  }
}

// ---------------- Fight outcomes ----------------
/** Called after the fight's round resolution when s.fight.over is set. */
export function finishFight(s, ev) {
  const f = s.fight;
  const kind = f.kind;
  if (kind === 'boss') {
    s.stats.bossHpPct = frac6(f.enemies[0].hp / f.enemies[0].maxHp);
  }
  const { outcome, drops: lost } = endFight(s, ev);
  // D152 (changes-m3-v2.md 2.1; GATES.guidedHold): every fight that ends in the guided zone (won, fled or rescued), Gorrak's
  // own excepted, counts towards his return (tutorial.js eliteBarred); a dev tool's fight does not
  if (GATES.guidedHold && s.tutorial && outcome !== 'death' && kind !== 'boss' && kind !== 'camp' && guidedZone(s)
    && !(f.tut && f.tut.kind === 'elite') && !(s.node && s.node.type === 'dev')) s.tutorial.fights = (s.tutorial.fights || 0) + 1;
  if (outcome === 'death') { endRun(s, ev, 'death'); return; }
  if (outcome === 'rescue') { rescueEnd(s, ev, f); return; }
  const drops = f.tut ? overlayFightEnd(s, f, outcome, lost) : lost; // M3: a script ended; S1's fixed loot
  if (outcome === 'victory') heatFightWon(s, f.heat); // rules 1.7.4, 11.1: fights won by the node's entry state
  if (outcome === 'victory') demoWin(s, kind);
  receiveItems(s, ev, drops);
  if (kind === 'boss') { endRun(s, ev, 'victory'); return; }
  if (kind === 'finale') { finaleOver(s, ev, outcome); return; } // R5-2b C (draft)
  if (kind === 'camp') {
    if (outcome === 'victory') gainXp(s, ev, eventXp(s, GRIND_WAVE_XP_FRAC * xpWeight(s), campLevel(s)), 'wave');
    s.lootRng = null;
    return;
  }
  // A Dimmed encounter (rules 1.9.6), won or fled: back on the map; the node is not resolved by it.
  if (kind === 'dim') { endDimEncounter(s, ev); return; }
  // A dev tool's fight (engine-api.md 12): back where it was started.
  if (s.node && s.node.type === 'dev') { endDevEncounter(s, ev); return; }
  const n = s.node;
  // R7-2 item 5 (draft; a demo run): a place left by Flee is marked `fled` (rules 1.9: a fled fight resolves its node), so the map
  // can say why it cannot be fought again
  if (outcome === 'fled') { if (isDemo(s) && n && n.id !== undefined && s.zone.nodes[n.id]) s.zone.nodes[n.id].fled = true; completeNode(s, ev); return; }
  // Contracts (prep, expedition.md 3.3): a won site counts; a contract it completes pays now, its item choice comes after
  // the node's own (reward stage). Only on the expedition map.
  const sites = () => (s.exp && s.exp.prep && n.id !== undefined ? siteWon(s, ev) : []);
  const done = (sets) => {
    if (sets.length) { n.rewards = [...(n.rewards || []), ...sets]; n.stage = 'reward'; } else completeNode(s, ev);
  };
  if (kind === 'quest') {
    s.stats.quests += 1;
    s.zone.questsDone += 1;
    ev.push({ t: 'questComplete', quest: n.quest });
    if (isDemo(s) && s.hero && s.hero.quests) s.hero.quests.push(n.quest); // R4-3: written to the hero (legacy.js heroRecord)
    gainXp(s, ev, eventXp(s, QUEST_TURNIN_XP_FRAC * xpWeight(s), n.cl), 'quest');
    gainGold(s, ev, QUEST_GOLD_V * V(n.cl), 'quest');
    n.rewards = [{ kind: 'items', items: genChoices(s, 'quest', QUEST_REWARD_CHOICES, n.cl) }];
    // The story chain (rules 2.1) is retired on the expedition map: contracts replace it (expedition.md 3.2; prep). R7-2 item 6
    // (draft): a demo run keeps it (storyChain), so the quest log's promise holds
    if (storyChain(s) && s.zone.questsDone === STORY_QUESTS) {
      s.stats.stories += 1;
      ev.push({ t: 'story', z: s.zone.z });
      const storyXp = isDemo(s) ? STORY_XP_FRAC_DEMO : STORY_XP_FRAC; // R7-2 item 6 (draft): the demo's story pays its rare item only
      if (storyXp > 0) gainXp(s, ev, eventXp(s, storyXp, n.cl), 'story');
      n.rewards.push({ kind: 'items', items: genChoices(s, 'story', STORY_REWARD_CHOICES, n.cl), story: true });
    }
    n.rewards.push(...sites());
    n.stage = 'reward';
  } else if (kind === 'grind') {
    gainXp(s, ev, eventXp(s, GRIND_WAVE_XP_FRAC * xpWeight(s), n.cl), 'wave');
    n.wavesDone += 1;
    const sets = n.wavesDone === 1 ? sites() : [];
    if (!sets.length && n.wavesDone < n.planned) n.stage = 'between';
    else done(sets);
  } else if (kind === 'elite') {
    // D152 (changes-m3-v2.md 1.4; GATES.gorrakBounty): Gorrak's victory in the guided zone of a lean first run pays the
    // reward the guided Cull paid (contracts.js bountyReward: XP, gold, the item choice first in the reward stage)
    const bounty = GATES.gorrakBounty && leanFirst(s) && f.tut && f.tut.kind === 'elite' && guidedZone(s) ? [bountyReward(s, ev)] : [];
    done([...bounty, ...sites()]);
  } else if (kind === 'trash') {
    n.stage = 'between';
  } else if (kind === 'dboss') {
    s.stats.dungeons += 1;
    ev.push({ t: 'dungeonClear', z: s.zone.z });
    // R5-2b C3 (draft): the finale zone's dungeon cleared in this run weakens its finale boss (FINALE_WEIR_STAGGER)
    if (s.finale && finaleDemo(s) && finaleBoss(s, s.zone.z)) s.finale.weir = true;
    gainXp(s, ev, eventXp(s, DUNGEON_CLEAR_XP_FRAC * xpWeight(s), n.bossLevel), 'dungeon');
    gainGold(s, ev, DUNGEON_GOLD_V * V(n.bossLevel), 'dungeon');
    done(sites());
  } else if (kind === 'treasure') {
    openChest(s, ev);
    completeNode(s, ev);
  }
}

/**
 * The rescue (M3 guided run, docs/specs/m3-onboarding.md 2.6, E3; damage.js playerDeath sent the `rescue` event): the
 * fight ends as a flight to the node the player came from (tutorial.js rescueTarget; the same node after a Dimmed
 * encounter), full HP and mana, a living pet at full HP; the node stays unresolved; ONB_RESCUE_TOLLS tolls (the Dimming
 * moves); state.tutorial.rescues + 1. Back on the hub out of the Dimming it is a hub visit, as a walk there; a dev tool's
 * fight goes back where it was started. A script ends (D138). D147: a rescue never starts a fight: the settle step does
 * not count its tolls (or the fight's) for a Dimmed encounter, so the player stands on the map (or the hub screen) with no
 * fight, even on a Dimmed node, and the next action's tolls are checked as usual (a Bell that was ringing completes);
 * the ONB_RESCUE_MAX-th rescue ends the guide (tutorial.js rescueCap), so a later death is a normal one.
 */
function rescueEnd(s, ev, f) {
  // D152 (changes-m3-v2.md 3.4; GATES.rescueDim): the rescue's tolls below do not move the Dimming and it may fall back
  // (dimmingAfterTime, why 'rescue')
  const p = s.player;
  const zone = s.zone;
  const { to } = rescueTarget(s);
  const devFrom = s.node && s.node.type === 'dev' ? s.node.from : null;
  overlayFightEnd(s, f, 'rescue', []);
  p.hp = p.d.maxHp;
  p.mana = p.d.maxMana;
  if (p.pet) { p.pet.alive = true; p.pet.hp = p.d.petMaxHp; }
  s.tutorial.rescues += 1;
  s.node = null;
  s.lootRng = null;
  s.service = null;
  if (to !== zone.pos) {
    const from = zone.pos;
    zone.pos = to;
    zone.path.push(to);
    ev.push({ t: 'move', from, to, via: 'rescue', seen: refreshVision(s) });
  }
  addTime(s, ev, ONB_RESCUE_TOLLS, 'rescue');
  s.exp.pending = false; // D147: no Dimmed encounter where the rescue lands (it looped on a Dimmed node before)
  if (devFrom) setPhase(s, ev, devFrom);
  else if (zone.nodes[zone.pos].ring === 0 && !dimmedNow(s, zone.pos)) {
    s.hub.used = { trainer: false, vendor: false, inn: false };
    setPhase(s, ev, 'ZONE_HUB');
  } else setPhase(s, ev, 'MAP');
  rescueCap(s, ev);
}

function genChoices(s, table, count, cl) {
  if (lootDemo(s)) return rewardChoices(s, s.lootRng, table, count, cl, s.zone.z); // R7-5a (draft)
  const out = [];
  for (let i = 0; i < count; i++) out.push(...rollDrop(s, s.lootRng, table, cl, s.zone.z));
  return out;
}

/**
 * R6-6 (design-2026-12-03-r6.md 6.2, GATES.bagsDemo, draft): how a chosen reward `it` reaches the bags when they are full,
 * or null (the rule is off, or it fits). The piece that needs a bag slot is the reward, or with `equip` the piece it replaces
 * (none for an empty slot). In this order: { kind 'junk', items, count, value } every junk entry in the bags is sold; else,
 * with `equip`, { kind 'replaced', item, name, value } the replaced piece is sold; else { kind 'old', ... } the lowest-scoring
 * old piece (items.js oldGear) is sold; else { kind 'gold', ... } the reward itself is taken as its vendor price (sellValue).
 * A carry limit (a second Ember of Return) with room in the bags is 'gold' too. Pure; no draw.
 */
export function roomPlan(s, it, equip = false) {
  if (!bagsDemo(s) || !it) return null;
  const need = equip && it.kind === 'gear' ? s.player.equipped[it.slot] || null : it;
  if (!need || canAdd(s, need)) return null;
  const sale = (kind, x) => ({ kind, item: x.uid, name: x.name, value: sellValue(s, x) });
  if (s.player.bag.length < bagCapacity(s)) return sale('gold', it); // a carry limit, not a full bag
  const junk = s.player.bag.filter((x) => x.kind === 'junk');
  if (junk.length) return { kind: 'junk', items: junk.map((x) => x.uid), count: junk.reduce((a, x) => a + (x.qty || 1), 0), value: junk.reduce((a, x) => a + sellValue(s, x), 0) };
  if (equip) return sale('replaced', need);
  const old = oldGear(s)[0];
  return old ? sale('old', old) : sale('gold', it);
}
/** R6-6: carry out a roomPlan (no vendor needed): the gold (why 'sell'), one `room` event { how, items, names, value } and, for a sold bag piece, a `sell` event. */
function makeRoom(s, ev, plan) {
  const p = s.player;
  const sold = p.bag.filter((x) => x.kind === 'junk');
  if (plan.kind === 'junk') { p.bag = p.bag.filter((x) => x.kind !== 'junk'); ev.push({ t: 'junkSold', count: plan.count, value: plan.value, items: plan.items.slice() }); } else if (plan.kind === 'old') { p.bag.splice(bagIndex(s, plan.item), 1); ev.push({ t: 'sell', item: plan.item, value: plan.value }); } else if (plan.kind === 'replaced') {
    const slot = Object.keys(p.equipped).find((k) => p.equipped[k] && p.equipped[k].uid === plan.item);
    p.equipped[slot] = null; refreshDerived(s); ev.push({ t: 'sell', item: plan.item, value: plan.value });
  }
  const names = plan.kind === 'junk' ? plan.items.map((u) => (sold.find((x) => x.uid === u) || {}).name || null) : [plan.name || null];
  ev.push({ t: 'room', how: plan.kind, items: plan.items ? plan.items.slice() : [plan.item], names, value: plan.value });
  if (plan.value > 0) addGoldRaw(s, ev, plan.value, 'sell');
}

/** CHOOSE_REWARD (quest items, story items, shrine boons). R6-6 (GATES.bagsDemo): roomPlan first; the reward never waits in the loot window. */
export function chooseReward(s, ev, index, then = null) {
  const n = s.node;
  const set = n.rewards.shift();
  if (set.kind === 'items') {
    const it = set.items[index];
    s.stats.equipDrops += 1;
    const plan = roomPlan(s, it, !!then);
    if (plan) makeRoom(s, ev, plan);
    if (plan && plan.kind === 'gold') ev.push({ t: 'loot', item: deepClone(it), to: 'gold', value: plan.value });
    else if (addToBag(s, it)) ev.push({ t: 'loot', item: deepClone(it), to: 'bag' });
    else { s.loot.push(it); ev.push({ t: 'loot', item: deepClone(it), to: 'window' }); }
    if (then && !(plan && plan.kind === 'gold')) then(it); // CHOOSE_REWARD `equip`: put on now, from the bags or (bags full) the loot window
  } else {
    applyBoon(s, ev, set.boons[index]);
  }
  if (!n.rewards.length) completeNode(s, ev);
}

function applyBoon(s, ev, id) {
  const p = s.player;
  ev.push({ t: 'boon', id, name: BOON[id].name });
  if (id === 'return') p.res.boon += 1;
  else if (id === 'insight' || id === 'fury') p.buffs[id] = { left: BOON_NODES, active: false };
  else if (id === 'plenty') gainGold(s, ev, BOON_GOLD_V * V(s.node.cl), 'boon');
  else if (id === 'mending') {
    p.hp = p.d.maxHp;
    p.mana = p.d.maxMana;
    addRested(s, BOON.mending.restedFrac);
  } else if (id === 'clarity') {
    p.freeRespec = true;
    for (const sid of Object.keys(p.spells)) {
      if (SPELL[sid].source !== 'talent' && p.spells[sid].tl < p.level) { p.spells[sid].tl = p.level; p.spells[sid].rank = isLegacy(s) ? p.heroLevel : p.spells[sid].rank + 1; }
    }
  }
}

// ---------------- Camp and boss (rules 1.6, 1.7, 10) ----------------
export function campGrind(s, ev) {
  s.camp.waves += 1;
  s.stats.campWaves += 1;
  const w = s.camp.waves;
  advanceBuffs(s, ev);
  addTime(s, ev, nodeTime(s, 'grind'), 'camp');
  s.lootRng = STREAM.loot(s.seed, CAMP_Z, w, 0);
  const pool = campEnemies(s.content);
  const setup = STREAM.node(s.seed, CAMP_Z, w, 0);
  let tids = [];
  for (let i = 0; i < GRIND_WAVE_SIZE; i++) tids.push(pool[nextInt(setup, pool.length)]);
  tids = composeEncounter(s.content, setup, tids, pool); // rules 7.14 (combat v2)
  const lvl = campLevel(s); // Legacy (legacy.md 2.4): the Camp's level
  const en = tids.map((tid) => ({ tid, level: lvl, variant: 'normal' }));
  startFight(s, ev, {
    kind: 'camp', k: 0, z: CAMP_Z, rng: STREAM.fight(s.seed, CAMP_Z, w, 0, 0), enemies: en,
    addLevel: lvl, addPool: pool, dropMult: GRIND_DROP_MULT, canFlee: true,
  });
}

/** Boss Ascendancy from the run's time (rules 1.7): the tolls past the par (heat at the Camp, rules 1.7.1). */
export function ascendancy(s) {
  return ascOver(s.time - parTime(s.oaths));
}

export function fightBoss(s, ev) {
  advanceBuffs(s, ev);
  const asc = ascendancy(s);
  s.stats.reachedBoss = true;
  s.stats.bossPhase = 1;
  s.stats.timeAtBoss = s.time;
  s.stats.asc = asc;
  s.lootRng = null;
  setPhase(s, ev, 'BOSS');
  // Legacy (legacy.md 2.4): Oruvath at the hero's level + BOSS_TIER, his HP, damage and armour scaled (legacy.js)
  const scale = oruvathScale(s, zoneDanger);
  const level = scale ? scale.level : BOSS_LEVEL;
  ev.push({ t: 'bossStart', asc, time: s.time, level });
  startFight(s, ev, {
    kind: 'boss', k: 0, z: CAMP_Z, rng: STREAM.boss(s.seed), enemies: [], bossEnemy: makeBoss(asc, scale),
    addLevel: level, addPool: [], canFlee: false, noStealth: true,
    boss: { asc, phase: 1, resume: null, nextShard: null, nextPulse: null, eclipse: 0, ...(scale ? { scale } : {}) },
  });
}

// ---------------- Run end (rules 9) ----------------
/**
 * ABANDON_RUN (legacy.md 1.5; every run since D207's follow-up): the run ends as a death where the hero stands (state.death: zone, node,
 * killer 'abandon'), so it pays its lines and keeps the hero's level, XP, talents and spells. Whatever is open is left.
 */
export function abandonRun(s, ev) {
  const f = s.fight;
  const z = s.zone && !s.zone.camp ? s.zone : null;
  const id = z && isExpedition(s) ? (s.node && s.node.id !== undefined ? s.node.id : z.pos) : null;
  const fightType = f && (f.kind === 'boss' || f.kind === 'camp') ? f.kind : null;
  s.death = {
    zone: s.zone ? s.zone.z : null, row: null, lane: null, nodeType: fightType || (s.node ? s.node.type : null),
    fightIdx: f ? f.k : null, enemies: f ? f.enemies.map((x) => x.tid) : [], round: f ? f.round : null,
    killer: { idx: null, name: 'abandon', ability: null },
    // expedition (rules 1.9.6, 9): the node and ring where the hero stands; a Dimmed encounter's depth
    ...(id !== null ? { node: id, ring: z.nodes[id].ring, depth: s.node && s.node.type === 'dim' ? s.node.depth : null } : {}),
  };
  ev.push({ t: 'abandon' });
  endRun(s, ev, 'death');
}

export function endRun(s, ev, outcome) {
  s.outcome = outcome;
  s.loot = [];
  s.node = null;
  s.service = null;
  s.fight = null;
  ev.push({ t: 'runEnd', outcome });
  setPhase(s, ev, 'SUMMARY');
}

// ---------------- Trainer (rules 2.7) ----------------
/** Spells the trainer offers this class: class spells plus unlocked meta spells (rules 11.4). */
export function trainerSpells(s) {
  const cls = s.player.classId;
  return Object.values(SPELL).filter((sp) => sp.cls === cls && (sp.source === 'class' || (sp.source === 'meta' && s.meta.spells.includes(sp.id)))).map((sp) => sp.id);
}

const ledgerActive = (s) => s.service && s.service.where !== 'node' && s.hub && s.hub.ledgerFree;

export function learnCost(s, id) {
  return ledgerActive(s) ? 0 : rnd(TRAIN_NEW_V * V(SPELL[id].lvl));
}

export function trainCost(s) {
  return ledgerActive(s) ? 0 : rnd(TRAIN_RANK_V * V(s.player.level));
}

export function respecCost(s) {
  return s.player.freeRespec ? 0 : rnd(RESPEC_V * V(s.player.level));
}

function useLedger(s) {
  if (ledgerActive(s)) s.hub.ledgerFree = false;
}

function placeOnBar(s, id) {
  const bar = s.player.bar;
  if (bar.includes(id)) return;
  const i = bar.indexOf(null);
  if (i >= 0) bar[i] = id;
}

export function learnSpell(s, ev, id) {
  const p = s.player;
  const cost = learnCost(s, id);
  useLedger(s);
  if (cost) spendGold(s, ev, cost, 'learn');
  p.spells[id] = { tl: p.level, rank: isLegacy(s) ? p.heroLevel : 1 }; // Legacy (legacy.md 1.7): rank = the hero level
  p.spellOrder.push(id);
  placeOnBar(s, id);
  s.stats.trainerTx += 1;
  ev.push({ t: 'learn', spell: id, tl: p.level });
}

export function trainSpell(s, ev, id) {
  const p = s.player;
  const cost = trainCost(s);
  useLedger(s);
  if (cost) spendGold(s, ev, cost, 'train');
  p.spells[id].tl = p.level;
  p.spells[id].rank = isLegacy(s) ? p.heroLevel : p.spells[id].rank + 1; // Legacy (legacy.md 1.7): the hero level
  s.stats.trainerTx += 1;
  ev.push({ t: 'train', spell: id, tl: p.level, rank: p.spells[id].rank });
}

/**
 * Known trainable spells in bar order, then learn order (rules 2.7 TRAIN_ALL): trained below level L (default the
 * character's; trainerOffer reads another level).
 */
export function trainable(s, L = s.player.level) {
  const p = s.player;
  const order = [...p.bar.filter((x) => x), ...p.spellOrder.filter((x) => !p.bar.includes(x))];
  return order.filter((id) => SPELL[id].source !== 'talent' && p.spells[id] && p.spells[id].tl < L);
}

/** A trainer is worth a visit now (rules 2.7): a spell to learn or a rank to train that the gold covers (autoplay's test). */
export function trainerUseful(s) {
  const p = s.player;
  const learnable = trainerSpells(s).some((id) => !p.spells[id] && SPELL[id].lvl <= p.level && p.gold >= learnCost(s, id));
  return learnable || (trainable(s).length > 0 && p.gold >= trainCost(s));
}

/**
 * What a trainer would teach now (rules 2.7; D144, blind tester pilot: the hub's "visit the trainer" advice cost a level 1
 * character a toll with nothing to learn): { learn: [{ id, lvl, cost }] (spells the trainer offers up to the character's
 * level that it does not know, by level), train: [{ id, tl, cost }] (known spells trained below its level, TRAIN_ALL's
 * order), next (the level of the next spell to learn above it, or null), useful (trainerUseful: a lesson or a rank the gold
 * covers) }. Prices as the trainer asks them now (the Ledger's free first lesson counts only while a hub's trainer is open).
 * Newcomer check 2026-11-15 (s0049, s0101: one step gave levels 8 to 11 and the level 8 banner, read from the view after
 * the step, named Rime Burst, learned at level 10): `level` gives the same offer as at that level (default the character's),
 * with the spells it knows now, so the hub card's "Next spell at level N" and each level-up's "New at the trainer" follow
 * one rule: a spell is in `learn` from its own level on; `useful` then with the gold held now. Read-only.
 */
export function trainerOffer(s, level = s.player.level) {
  const p = s.player;
  const spells = trainerSpells(s).filter((id) => !p.spells[id]);
  const learn = spells.filter((id) => SPELL[id].lvl <= level).sort((a, b) => SPELL[a].lvl - SPELL[b].lvl || (a < b ? -1 : 1))
    .map((id) => ({ id, lvl: SPELL[id].lvl, cost: learnCost(s, id) }));
  const train = trainable(s, level).map((id) => ({ id, tl: p.spells[id].tl, cost: trainCost(s) }));
  const later = spells.map((id) => SPELL[id].lvl).filter((l) => l > level);
  return {
    learn, train, next: later.length ? Math.min(...later) : null,
    // at the character's level: trainerUseful (autoplay's test) by the same definitions
    useful: learn.some((x) => p.gold >= x.cost) || (train.length > 0 && p.gold >= trainCost(s)),
  };
}

/**
 * New spells the trainer offers at the character's level or below that the gold covers now, cheapest first (ties by id):
 * autoplay's order (D150, cut list item 21).
 */
export function learnable(s) {
  const p = s.player;
  return trainerSpells(s).filter((id) => !p.spells[id] && SPELL[id].lvl <= p.level && p.gold >= learnCost(s, id))
    .sort((a, b) => learnCost(s, a) - learnCost(s, b) || (a < b ? -1 : 1));
}

/**
 * TRAIN_ALL (rules 2.7): every known spell below the character's level in trainable order while the gold covers a rank;
 * then (D150, cut list item 21: "Train all" left a new spell on "Learn" with the coin for it) every new spell the gold
 * still covers, cheapest first. Ranks first keep a press that cannot pay for everything as it was.
 */
export function trainAll(s, ev) {
  for (const id of trainable(s)) {
    if (s.player.gold >= trainCost(s)) trainSpell(s, ev, id);
  }
  for (let next = learnable(s); next.length; next = learnable(s)) learnSpell(s, ev, next[0]);
}

export function respec(s, ev) {
  const p = s.player;
  const cost = respecCost(s);
  if (cost) spendGold(s, ev, cost, 'respec');
  p.freeRespec = false;
  for (const id of Object.keys(p.spells)) {
    if (SPELL[id].source === 'talent') {
      delete p.spells[id];
      p.spellOrder = p.spellOrder.filter((x) => x !== id);
      p.bar = p.bar.map((x) => (x === id ? null : x));
    }
  }
  p.talents = {};
  p.talentSpent = 0;
  refreshDerived(s);
  clampAfterStatChange(s);
  ev.push({ t: 'respec' });
}

/** After gear/talent changes: current HP, mana and pet HP stay, clamped to the new maxima. */
export function clampAfterStatChange(s) {
  const p = s.player;
  p.hp = Math.min(p.hp, p.d.maxHp);
  p.mana = Math.min(p.mana, p.d.maxMana);
  if (p.pet) p.pet.hp = Math.min(p.pet.hp, p.d.petMaxHp);
}

// ---------------- Vendor (rules 2.6) ----------------
export function buy(s, ev, i) {
  const e = s.service.stock[i];
  spendGold(s, ev, e.price, 'buy');
  s.stats.vendorTx += 1;
  if (e.kind === 'cons') {
    if (!e.unlimited) e.sold = true;
    addToBag(s, makeConsumable(s, e.id));
    ev.push({ t: 'buy', item: e.id, price: e.price });
  } else {
    e.sold = true;
    addToBag(s, deepClone(e.item));
    ev.push({ t: 'buy', item: e.item.uid, price: e.price });
  }
}

export function sell(s, ev, uid) {
  const i = bagIndex(s, uid);
  const it = s.player.bag[i];
  const v = sellValue(s, it);
  s.player.bag.splice(i, 1);
  addGoldRaw(s, ev, v, 'sell');
  s.stats.vendorTx += 1;
  ev.push({ t: 'sell', item: uid, value: v });
}

export function sellJunk(s, ev) {
  for (const it of s.player.bag.filter((x) => x.kind === 'junk')) sell(s, ev, it.uid);
}

/**
 * SELL_SPARE (R5-1 item 5, draft; blind round 5 newcomer: "about eight items sold one click at a time"): at an open vendor,
 * every junk entry and every piece of gear the class cannot use (items.js spareItems) is sold as SELL sells it, in bag
 * order: one `sell` event and one vendor transaction each. The total is the vendor's spareView, shown before the press.
 */
export function sellSpare(s, ev) {
  for (const it of spareItems(s)) sell(s, ev, it.uid);
}

/**
 * CASH_JUNK (demo blind round 2 R2-3, draft): every junk item in the bags and the loot window sold at its vendor price
 * (sellValue), out of a fight, with no vendor. One event `junkSold` { count (pieces), value, items (uids) }, then the gold
 * (why 'sell'). No vendor transaction is counted; no draw.
 */
export function cashJunk(s, ev) {
  const p = s.player;
  const list = [...p.bag.filter((x) => x.kind === 'junk'), ...(s.loot || []).filter((x) => x.kind === 'junk')];
  const value = list.reduce((a, it) => a + sellValue(s, it), 0);
  const count = list.reduce((a, it) => a + (it.qty || 1), 0);
  p.bag = p.bag.filter((x) => x.kind !== 'junk');
  if (s.loot) s.loot = s.loot.filter((x) => x.kind !== 'junk');
  ev.push({ t: 'junkSold', count, value, items: list.map((it) => it.uid) });
  if (value > 0) addGoldRaw(s, ev, value, 'sell');
}

// ---------------- Out-of-combat item use (rules 8.6) ----------------
export function useItemOutOfCombat(s, ev, id) {
  const p = s.player;
  const c = CONSUMABLE[id];
  takeConsumable(s, id, 1);
  ev.push({ t: 'useItem', item: id });
  if (c.potion) s.stats.potionsUsed += 1;
  if (c.heal) healUnitOoc(s, ev, rnd(c.heal * p.d.maxHp * (1 + potionBonus(s))));
  if (c.mana) p.mana = Math.min(p.d.maxMana, p.mana + rnd(c.mana * p.d.maxMana));
  if (c.restore) {
    healUnitOoc(s, ev, rnd(c.restore * p.d.maxHp));
    p.mana = Math.min(p.d.maxMana, p.mana + rnd(c.restore * p.d.maxMana));
    if (p.pet && p.pet.alive) p.pet.hp = Math.min(p.d.petMaxHp, p.pet.hp + rnd(c.restore * p.d.petMaxHp));
  }
  if (c.dmgPct) p.buffs.elixir = { left: ELIXIR_NODES, active: false };
}

function potionBonus(s) {
  return UNIQUE_POTION_PCT * hasEffect(s, 'potion');
}

/** Out-of-combat heal; like healUnit, no heal event when nothing is restored. */
function healUnitOoc(s, ev, amount) {
  const p = s.player;
  const n = Math.max(0, Math.min(amount, p.d.maxHp - p.hp));
  p.hp += n;
  if (n > 0) ev.push({ t: 'heal', dst: 'player', amount: n });
}

