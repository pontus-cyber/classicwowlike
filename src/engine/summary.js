// Run summary (rules 9) and the real-time estimate (rules 3; combat v2: PACE_ENGAGE_S per fight with an engage round;
// expedition, rules 1.9.8: walks and passes, the Homeward Bell, and the `expedition` block of the summary; heat, rules
// 1.7.4: the `heat` block and the Echo line of fights won in heat; M2b v7: time in whole tolls, `time`, `timeAtBoss`,
// `heat.timeByState`). Dev tools (engine-api.md 12): a dev run's summary has a `dev` block and no Echoes. Start camp and
// contracts (prep, expedition.md 8.1, 9.4): the `expedition.contracts` lines, the prep screen and hub decisions in the
// estimate, the Echo lines of contracts completed and Reserve left. M2b v15 (D124): Swift passage counts in `expedition`.
// M3 (m3-onboarding.md 4.2, E7): the Echo line `welcome` (once per profile) and a guided run's `tutorial` block. D152
// (changes-m3-v2.md 1.3; GATES.firstRunLean): `firstRun` on a lean first run, whose Echo line `reserve` is the camp points
// left unspent (the UI's label "Unspent camp points"; no Reserve is named on a first run). Legacy (D154, legacy.md 1.3-1.5,
// 4.1; a Legacy run): the lines pay Legacy points (`legacy`, the same object as `echoes`), the level line per hero level
// gained, and the `hero` block (level, XP, levels gained; `record`: the hero applyRunToProfile writes back). Economy v2
// (D159, legacy.md 4.7 E1; legacy.js econV2): the facts carry `econV2` (meta.js echoes: no reserve line, zones at 10).
// R5-2b C (design 4, D188, draft): a finale demo run's won finale (facts `finale`, the Legacy line; the `demo` block's `finale`
// and the hero's next step `next` for the epilogue).
import {
  PACE_CREATE_S, PACE_DECIDE_S, PACE_TRAVEL_NODE_S, PACE_ZONE_TRAVEL_S, PACE_QUEST_TEXT_S, PACE_FIGHT_OVERHEAD_S,
  PACE_MANUAL_ROUND_S, PACE_AUTO_ROUND_S, PACE_LOOT_S, PACE_LEVELUP_S, PACE_TALENT_S, PACE_REST_S, PACE_SHRINE_S,
  PACE_TREASURE_S, PACE_VENDOR_S, PACE_VENDOR_TX_S, PACE_TRAINER_S, PACE_TRAINER_TX_S, PACE_BOSS_INTRO_S,
  PACE_ENGAGE_S, PACE_BELL_S, PACE_PREP_S, PACE_HUB_CONTRACT_S, SLOT_IDS, TALENT, CLASS, ONB_BEATS, DEMO_LAST_ZONE, DEMO_END_WINS, DEMO_FINALE_OPEN_WINS, SPELL,
} from '../constants.js';
import { contractSummary } from './contracts.js';
import { leanFirst } from './expedition.js';
import { echoes, profileHash, welcomeDue, welcomePartOf } from './meta.js';
import { deepClone } from './util.js';
import { heatSummary } from './heat.js';
import { isLegacy, heroView, heroRecord, econV2, heroCap, powerOf, finaleDemo } from './legacy.js';
import { zoneContent } from './content.js';
import { talentPointsEarned } from './progress.js';

/** R5-2c (demo.md 1.2c, draft): the zone 2 finale for a demo run's early-leave summary ({ finale: { boss, opensAt } }), or {}. */
function leftFinale(s) {
  const id = finaleDemo(s) && s.finale ? zoneContent(s.content, DEMO_LAST_ZONE).finale : null;
  return id && s.content.enemies[id] ? { finale: { boss: s.content.enemies[id].name, opensAt: DEMO_FINALE_OPEN_WINS } } : {};
}

/**
 * estSeconds (rules 3): sum of pace terms; rounds at the manual or autoplay rate. The manual profile also reads the
 * tracks and picks the engage: PACE_ENGAGE_S per fight with an engage round (combat v2). Expedition (rules 1.9.8): a
 * walk or a pass costs PACE_DECIDE_S + PACE_TRAVEL_NODE_S; a Bell costs PACE_BELL_S, and a zone it leaves no
 * PACE_ZONE_TRAVEL_S.
 */
export function estSeconds(st, profile = 'manual') {
  const round = profile === 'auto' ? PACE_AUTO_ROUND_S : PACE_MANUAL_ROUND_S;
  return PACE_CREATE_S
    + (profile === 'auto' ? 0 : (st.engages || 0) * PACE_ENGAGE_S)
    + st.nodesTotal * (PACE_DECIDE_S + PACE_TRAVEL_NODE_S)
    + st.zonesLeft * PACE_ZONE_TRAVEL_S
    + st.quests * PACE_QUEST_TEXT_S
    + st.fights * PACE_FIGHT_OVERHEAD_S
    + st.rounds * round
    + st.equipDrops * PACE_LOOT_S
    + st.levelUps * PACE_LEVELUP_S
    + st.talentPoints * PACE_TALENT_S
    + st.rests * PACE_REST_S + st.shrines * PACE_SHRINE_S + st.treasures * PACE_TREASURE_S
    + st.vendorVisits * PACE_VENDOR_S + st.vendorTx * PACE_VENDOR_TX_S
    + st.trainerVisits * PACE_TRAINER_S + st.trainerTx * PACE_TRAINER_TX_S
    + (st.reachedBoss ? PACE_BOSS_INTRO_S : 0)
    + (st.exp ? (st.exp.walks + st.exp.passes) * (PACE_DECIDE_S + PACE_TRAVEL_NODE_S) + st.exp.bells * PACE_BELL_S - st.exp.bellExits * PACE_ZONE_TRAVEL_S : 0)
    // prep (expedition.md 9.4): the prep screen once, a hub contract decision per hub that offers one
    + (st.exp ? (st.exp.preps || 0) * PACE_PREP_S + (st.exp.hubOffers || 0) * PACE_HUB_CONTRACT_S : 0);
}

/** Run summary (rules 9). Works in any phase after START_RUN; final in SUMMARY. */
export function summary(s) {
  if (!s.player) return null;
  const st = s.stats;
  const p = s.player;
  const trees = [0, 0, 0];
  for (const [id, r] of Object.entries(p.talents)) trees[TALENT[id].tree] += r;
  const top = Object.entries(st.spellDmg).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 3).map(([id, dmg]) => ({ id, dmg }));
  const heat = heatSummary(s);
  const facts = {
    classId: p.classId, level: p.level, zonesLeft: st.zonesLeft, dungeons: st.dungeons, kills: st.kills,
    quests: st.quests, reachedBoss: st.reachedBoss, bossPhase: st.bossPhase, outcome: s.outcome,
    timeAtBoss: st.timeAtBoss, oaths: s.oaths, heatFights: heat.heatFights,
    // prep (expedition.md 2.6, 8.1, 11.1): contracts completed and Reserve left
    ...(s.exp && s.exp.prep ? { contracts: contractSummary(s).completed, reserve: s.exp.reserve || 0 } : {}),
    // M3 (m3-onboarding.md 4.2): the welcome line until the profile has had it
    // demo.md 1.2a (R2-1, draft): a demo run left early (outcome 'left') does not pay it; it waits for the next run
    ...(welcomeDue(s.profile) && s.outcome !== 'left' ? { welcome: true } : {}),
    // demo.md 1.2b (R3-1, draft): in a demo run the welcome is paid in parts (DEMO_WELCOME_PARTS), one a run
    ...(s.demo && welcomeDue(s.profile) && s.outcome !== 'left' ? { welcomePart: welcomePartOf(s.profile) } : {}),
    // Legacy (legacy.md 4.1): hero levels gained in the run, each HERO_XP_AT_MAX at level 25 one more
    ...(isLegacy(s) ? { heroLevels: (s.hero.gained || 0) + (s.hero.over || 0) } : {}),
    // Economy v2 (legacy.md 4.7 E1): no reserve line, the zone line at LEGACY_PER_ZONE_HERO
    ...(econV2(s) ? { econV2: true } : {}),
    // R5-2b C (draft): the demo's finale won (the Legacy line `finale`)
    ...(s.finale && s.finale.won ? { finale: 1 } : {}),
  };
  // Dev tools (engine-api.md 12): a dev run earns no Echoes; `withheld` is what the run would have earned.
  const dev = s.dev ? { god: !!s.dev.godUsed, tools: s.dev.tools.slice() } : null;
  let ech = echoes(facts, s.profile);
  if (dev) ech = { lines: [], base: 0, oathMult: ech.oathMult, total: 0, withheld: ech.total };
  const heatLine = ech.lines.find((l) => l.id === 'heat');
  return deepClone({
    name: p.name, classId: p.classId, className: CLASS[p.classId].name, petId: p.pet ? p.pet.id : null,
    talents: { perTree: trees, trees: CLASS[p.classId].trees, ranks: { ...p.talents } },
    seed: s.seed, profileHash: profileHash(s.profile), contentVersion: s.contentVersion, oaths: s.oaths.slice(),
    outcome: s.outcome, death: s.death, level: p.level, xp: p.xp,
    reached: { zone: st.maxZone, row: st.maxRow, camp: !!(s.zone && s.zone.camp) || st.reachedBoss },
    time: s.time, ascendancy: st.asc, timeAtBoss: st.timeAtBoss,
    minutes: { manual: estSeconds(st, 'manual') / 60, autoplay: estSeconds(st, 'auto') / 60 },
    nodes: { ...st.nodes, total: st.nodesTotal }, campWaves: st.campWaves, fights: st.fights, rounds: st.rounds,
    bossRounds: st.bossRounds, kills: { ...st.kills }, quests: st.quests, stories: st.stories, dungeons: st.dungeons,
    gold: { earned: st.goldEarned, spent: st.goldSpent, now: p.gold }, potionsUsed: st.potionsUsed,
    resurrectsUsed: st.resUsed, damage: { dealt: st.dmgDealt, taken: st.dmgTaken }, topSpells: top,
    equipped: SLOT_IDS.filter((k) => p.equipped[k]).map((k) => ({ slot: k, name: p.equipped[k].name, ilvl: p.equipped[k].ilvl, rarity: p.equipped[k].rarity })),
    reachedBoss: st.reachedBoss, bossPhase: st.bossPhase, bossHpPct: st.bossHpPct,
    echoes: ech,
    heat: {
      trackPerZone: heat.trackPerZone, timeByState: heat.timeByState, nodesByState: heat.nodesByState,
      fightsByState: heat.fightsByState, echoHeat: heatLine ? heatLine.echoes : 0, ...(heat.off ? { off: true } : {}), // D186: a demo run
    },
    ...(st.exp ? { mapMode: 'expedition', expedition: expeditionSummary(s) } : {}),
    ...(dev ? { dev } : {}),
    // M3 guided run (m3-onboarding.md E7): rescues, SKIP_GUIDE, the beats the player learned
    ...(s.tutorial ? { tutorial: { rescues: s.tutorial.rescues, skipped: s.tutorial.skipped, learned: ONB_BEATS.filter((id) => s.tutorial.beats[id] && s.tutorial.beats[id].st === 'done') } } : {}),
    // D152 (changes-m3-v2.md 1.3): a lean first run (no contracts, no Reserve: its `reserve` Echo line is the unspent points)
    ...(leanFirst(s) ? { firstRun: true } : {}),
    // Legacy (legacy.md 1.5, 4.1): the lines in Legacy points and the hero (heroView; `record`: written back at END_RUN)
    ...(isLegacy(s) ? { legacy: ech, hero: { ...heroView(s), record: heroRecord(s) } } : {}),
    // the demo (demo.md 1.2, 1.4; engine-api.md 16): `demoRun` in every demo run; `demo` on a run that ended at the cut
    ...(s.demo ? { demoRun: true } : {}),
    // demo.md 1.2b (R3-1, draft): the welcome part this run pays ({ part, of, amount }); applyRunToProfile counts it
    ...(facts.welcomePart && !dev ? { welcomePart: { ...facts.welcomePart } } : {}),
    // R5-2b C4 (draft): a demo end by the won finale adds `finale` and the hero's next step (`next`, demoNextStep) for the epilogue
    ...(s.demo && s.outcome === 'demo' ? { demo: { lastZone: DEMO_LAST_ZONE, wins: s.demoWins || 0, ...(s.finale && s.finale.won ? { finale: true, next: demoNextStep(s) } : {}) } } : {}),
    // demo.md 1.2a (R2-1, draft): a demo run that left its last zone before DEMO_END_WINS fights won there
    // R5-2c (draft): with the finale on, `finale` { boss, opensAt } (the early-leave head names the two wins, then the boss)
    ...(s.demo && s.outcome === 'left' ? { demoLeft: { zone: DEMO_LAST_ZONE, wins: s.demoWins || 0, need: DEMO_END_WINS, welcome: welcomeDue(s.profile), ...leftFinale(s) } } : {}),
  });
}

/**
 * R5-2b C4 (draft): the hero's next step for the demo-end epilogue, from the engine's own tables: { level (the next hero level),
 * spells (class spells it teaches in the demo: their learn level within the next level's power level and above this one's),
 * talentPoints (the points it gives), first (no talent point earned yet) }, or { cap: true } at the demo's highest level.
 */
function demoNextStep(s) {
  const p = s.player;
  const H = p.heroLevel || 1;
  if (H >= heroCap(s)) return { cap: true, level: H };
  const now = p.level; const next = powerOf(H + 1);
  const spells = Object.values(SPELL).filter((sp) => sp.cls === p.classId && sp.source === 'class' && sp.lvl > now && sp.lvl <= next).map((sp) => sp.id);
  const had = talentPointsEarned(s, now);
  return { level: H + 1, spells, talentPoints: talentPointsEarned(s, next) - had, first: had === 0 };
}

/**
 * Expedition lines of the summary (rules 1.9, 9): walks (steps to resolved nodes, the hub or Dimmed nodes), passes
 * (PASS_THROUGH), Dimmed encounters and the zones that had one, Bell charges rung and left, Roads taken, the furthest
 * ring, and per zone { z, time (zone tolls; the current zone so far), nodes, walks, passes, dimFights, exit, swift }.
 * M2b v15 (D124): `swift` = Roads taken with the Swift passage; a zone's `swift` = the XP its Road paid (0 without).
 */
function expeditionSummary(s) {
  const x = s.stats.exp;
  const zones = x.zones.map((r, i) => ({ ...r, time: r.exit === null && i === x.zones.length - 1 && s.zone && !s.zone.camp ? s.time - s.zone.start : r.time }));
  return {
    walks: x.walks, passes: x.passes, dimFights: x.dimFights, dimZones: zones.filter((r) => r.dimFights > 0).length,
    bellsRung: x.bells, bellCharges: s.exp.bell, roads: x.roads, swift: x.swift || 0, maxRing: x.maxRing, zones, dimming: s.exp.dimming !== false,
    ...(s.exp.prep ? { contracts: contractSummary(s) } : {}),
  };
}
