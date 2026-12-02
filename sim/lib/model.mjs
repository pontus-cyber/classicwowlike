// Node value model of the greedy, planner, speedrunner and tactician bots (balance.md 1.1):
//   value(node) = XP_in_levels × VAL_XP + expected item-score gain × VAL_GEAR + gold / V(L) × VAL_GOLD
//                 - hours × VAL_TIME × hourMult - P(death) × VAL_DEATH
//                 - (projected Ascendancy after the node - before) × VAL_ASC                       (heat: boss term)
// hourMult (M2 v3): 1 for the greedy, PLANNER_TIME_MULT for the bots with lookahead, × STYLE_SPEED_TIME_MULT for the
// speed route style (makeCtx opts.hourMult).
// Heat (expedition.md H.3, H.6; rules 1.7.1-1.7.3; makeCtx opts.heat, the planner family only): the XP and gold of a
// node × (1 + HEAT_GAIN) and its drop-table items with the HEAT_RARITY_UP rarity step, both of the state the node is
// entered in (the first node of a choice: R.heatPreview's `pays`; later nodes of a path: the model's hours), and the
// boss term: the node's change of the projected boss Ascendancy (ascIfPar, rules 1.7.1) × SIM.VAL_ASC. Hours in hand
// cost no Ascendancy, hours past the line do. The greedy and the speedrunner keep balance.md 1.1 as it is (H.6).
// The model only estimates; the engine decides. It reads what the player may see (mapView, heatView) plus the
// character, and it predicts the character after the node (level, XP, rested pool, HP, rations, hours) so the
// planners can chain nodes along a path. P(death) and the HP change come from the risk table (risk.mjs).
// Expedition map (expedition.md 9.5, 10; rules 1.9): in an expedition run makeCtx sets ctx.exp, and evalNode uses the
// expedition node tolls (EXPED_TIME_*), one Grind wave (EXPED_GRIND_MAX_WAVES), EXPED_DUNGEON_TRASH_FIGHTS and the XP
// weight XP_WEIGHT_MULT on kills, quest turn-ins, Grind waves and dungeon clears (not on the story XP), as the engine
// does. Without ctx.exp (rows runs) every term is the rows value.
// Start camp and contracts (expedition.md 3, 10.3; MILESTONES 2b.5; runs with newRun prep): no story chain (ctx.story),
// contractValue (a contract's reward in value units; its XP without the level-difference modifier, M2b v10 row A1, unless
// SIM.CONTRACT_XP_DIFFMOD), siteValueOf / siteTerm (the site value of 10.3, with the sites a
// search branch has already counted in m.cp). Swift passage (M2b v15 row 2, D124): swiftModel, the XP a Road taken in the
// window pays (the view's `swift` block), for planFog and speedFog.
// Legacy runs (legacy.md 1.3-1.4, 5.8 item 3; a state made under C.GATES.legacy, s.legacy): the model counts hero XP as
// the engine pays it (HERO_XP_UNIT per level-equivalent at the hero's power level, no 1-60 cap), levels the hero by HERO_XP
// (the power level follows POWER_OF_LEVEL) and banks the rested pool in hero XP. Its state then carries the hero level
// (m.H), and the XP term of the value is xpWorth(m): the power position × VAL_XP (the in-run levels, as before) plus the
// hero XP banked / HERO_XP_UNIT × SIM.VAL_HERO_XP (the winner's VAL_HERO_XP_WIN; at level 25 the same rate, the XP that
// converts to the Legacy level line). Before this the model read p.xp (hero XP) against xpToNext(P) and valued only in-run
// levels, which stop at power 60 (report legacy-native-2026-11-18).
// Economy v2 (D159, legacy.md 4.7 E2 and E4, draft; ctx.econ: R.econV2 of the decision state, a Legacy run under
// C.GATES.economyV2): an award is HERO_XP_UNIT × frac × (1 + XP_ZONE_STEP × max(0, CL - Z)) × (1 + xpPct), Z = R.xpRef of the
// decision state (the zone's band fixed at arrival, the Camp's level), no xpCurve ratio and no diffMod; a contract's at
// CL - Z = CONTRACT_CL_OFFSET_HERO; the hero levels by C.HERO_XP_ECON2 (heroTable). Off, every term is as before.
import { C, R, V, xpCurve, diffMod } from './engine.mjs';
import { BAL, SIM, EXP } from './params.mjs';
import { riskP, riskDh, riskType } from './risk.mjs';

// ---------------- Lookup tables (engine helpers, cached) ----------------
const MAXL = 70;
const VT = [];
const XC = [];
const XN = [];
for (let L = 0; L <= MAXL; L++) { VT[L] = V(Math.max(1, L)); XC[L] = xpCurve(L); XN[L] = R.xpToNext(Math.max(1, L)); }
const DM_OFF = 80;
const DM = [];
for (let d = -DM_OFF; d <= DM_OFF; d++) DM[d + DM_OFF] = diffMod(d);
export const vAt = (L) => VT[Math.max(1, Math.min(MAXL, L))];
const dmod = (d) => DM[Math.max(-DM_OFF, Math.min(DM_OFF, d)) + DM_OFF];
const xpNext = (L) => (L >= C.MAX_LEVEL ? 0 : XN[L]);

// ---------------- Hero XP (Legacy runs, legacy.md 1.3-1.4) ----------------
const HMAX = C.HERO_MAX_LEVEL || 25;
/**
 * The hero XP table as legacy.js heroXpTable: C.HERO_XP_ECON2 while C.GATES.economyV2 is on (legacy.md 4.7 E4), else C.HERO_XP;
 * with C.GATES.demo on as well, C.HERO_XP_DEMO (demo.md 3.5, R4-2).
 */
const heroTable = () => (C.GATES && C.GATES.economyV2 && C.HERO_XP_ECON2 ? (C.GATES.demo && C.HERO_XP_DEMO ? C.HERO_XP_DEMO : C.HERO_XP_ECON2) : C.HERO_XP);
/** Hero XP from hero level H to H + 1 (HERO_XP_AT_MAX at the top), as legacy.js heroXpToNext. */
const hxNext = (H) => (H < HMAX ? heroTable()[H - 1] : C.HERO_XP_AT_MAX);
/** Hero XP from level 1 to the start of hero level H (cumulative), per table (HERO_XP and HERO_XP_ECON2). */
const cumul = (T) => { const c = [0, 0]; for (let H = 2; H <= HMAX; H++) c[H] = c[H - 1] + (T ? T[H - 2] : 0); return c; };
const HXC_OLD = cumul(C.HERO_XP);
const HXC_ECON2 = C.HERO_XP_ECON2 ? cumul(C.HERO_XP_ECON2) : HXC_OLD;
const HXC_DEMO = C.HERO_XP_DEMO ? cumul(C.HERO_XP_DEMO) : HXC_ECON2;
const hxc = (H) => { const T = heroTable(); return (T === C.HERO_XP ? HXC_OLD : T === C.HERO_XP_DEMO ? HXC_DEMO : HXC_ECON2)[H]; };
const powerOfH = (H) => C.POWER_OF_LEVEL[Math.max(1, Math.min(HMAX, H)) - 1];
/** XP per level-equivalent of a Legacy award at power level L, over xpCurve(L) (progress.js eventXp under isLegacy). */
const heroUnit = (L) => (C.HERO_XP_UNIT || 100) / XC[Math.max(1, Math.min(MAXL, L))];
/** True when model state m counts hero XP (a Legacy run). */
const isHero = (m) => m.H !== undefined;

// ---------------- Expected item scores (bot estimate of unseen items) ----------------
// Mean item score of a generated item of a rarity at an ilvl in a slot, for the class (rules 8.3 budget split,
// DROP_CLASS_BIAS for the primary, the three affix kinds uniform). Used only to value unseen drops.
const RAR = C.RARITY;
function statScorePerPoint(rarity) {
  const pv = C.DROP_CLASS_BIAS * C.ITEM_SCORE.primary; // wrong primary scores 0
  const second = C.STAT2_STA_CHANCE * C.ITEM_SCORE.STA + (1 - C.STAT2_STA_CHANCE) * C.ITEM_SCORE.SPI;
  if (RAR[rarity].stats === 1) return C.STAT1_PRIMARY_CHANCE * pv + (1 - C.STAT1_PRIMARY_CHANCE) * C.ITEM_SCORE.STA;
  if (RAR[rarity].stats === 2) return C.SPLIT2_MAIN * pv + (1 - C.SPLIT2_MAIN) * second;
  return C.SPLIT3_MAIN * pv + C.SPLIT3_SECOND * C.ITEM_SCORE.STA + (1 - C.SPLIT3_MAIN - C.SPLIT3_SECOND) * C.ITEM_SCORE.SPI;
}
const SPP = Object.fromEntries(C.RARITY_ORDER.map((r) => [r, statScorePerPoint(r)]));

export function expItemScore(cls, slot, ilvl, rarity) {
  const R_ = RAR[rarity];
  const sw = C.SLOT[slot].slotW;
  const B = Math.round(ilvl * C.BUDGET_PER_ILVL * sw * R_.mult);
  const A = R_.affix ? Math.round(C.AFFIX_SHARE * B) : 0;
  let score = (B - A) * SPP[rarity];
  if (R_.affix) {
    const crit = (C.AFFIX_CRIT_PCT * sw * (rarity === 'epic' ? C.AFFIX_EPIC_MULT : 1) / C.ITEM_SCORE_CRIT_UNIT) * C.ITEM_SCORE.crit;
    const power = C.AFFIX_POWER_PER_PT * A * C.ITEM_SCORE.power;
    const armor = C.AFFIX_ARMOR_PER_PT * A * C.ITEM_SCORE.armor;
    score += (crit + power + armor) / 3;
  }
  if (slot === 'weapon' && cls !== 'mage') score += Math.round((C.WEAPON_DMG_BASE + C.WEAPON_DMG_PER_ILVL * ilvl) * R_.mult) * C.ITEM_SCORE.wd;
  if (C.SLOT[slot].armor) score += Math.round(C.ARMOR_PER_ILVL * ilvl * sw * R_.mult) * C.ITEM_SCORE.armor;
  return score;
}

/**
 * Context of one decision: the character as the model sees it. opts: { style (route style, default 'balanced'),
 * hourMult (bot hour weight, balance.md 1.1: 1 greedy, PLANNER_TIME_MULT planner/tactician/speedrunner; default 1),
 * heat (expedition.md H.6; null = balance.md 1.1 without heat): { rewards (value HEAT_GAIN and HEAT_RARITY_UP of the
 * entry state; default true), ascW (boss term: value units per 1.0 projected Ascendancy; default SIM.VAL_ASC) } }.
 */
export function makeCtx(s, risk, opts = {}) {
  const p = s.player;
  const eq = {};
  for (const slot of C.SLOT_IDS) eq[slot] = R.itemScore(p.equipped[slot], p.classId);
  let rations = 0;
  let potions = 0;
  for (const it of p.bag) {
    if (it.kind !== 'cons') continue;
    if (it.id === 'trail_rations') rations += it.qty;
    if (it.id === 'healing_draught' || it.id === 'greater_healing_draught') potions += it.qty;
  }
  // Resurrects usable at the end boss (balance.md 1.1, M2 v3; engine resurrectCharges): Second Breath does not count.
  const res = R.resurrectCharges(s).boss.length;
  // Training (no term in balance.md 1.1; SIM.TRAIN_*): a damage spell's gain per trained level, l, is valued like
  // the Power that gives the same gain (l / p Power, ITEM_SCORE.power each), averaged over the bar's damage spells.
  const train = [];
  for (const id of p.bar) {
    if (!id) continue;
    const sp = C.SPELL[id];
    if (sp.source === 'talent') continue;
    const src = sp.dot || sp;
    if (!src.l || !p.spells[id]) continue;
    train.push({ coef: (src.l / Math.max(SIM.TRAIN_MIN_P, src.p || 0)) * C.ITEM_SCORE.power, tl: p.spells[id].tl });
  }
  for (const t of train) t.coef /= train.length;
  const metaSpells = (s.meta && s.meta.spells) || [];
  const unknown = Object.values(C.SPELL).filter((sp) => sp.cls === p.classId && !p.spells[sp.id]
    && (sp.source === 'class' || (sp.source === 'meta' && metaSpells.includes(sp.id)))).map((sp) => sp.lvl);
  const hero = !!s.legacy;
  // Economy v2 (legacy.md 4.7 E2): the decision state's XP reference Z (R.xpRef), constant inside a zone
  const econ = hero && !!(R.econV2 && R.econV2(s));
  return {
    hero, econ, zref: econ ? R.xpRef(s) : null, cls: p.classId, risk, eq, gainCache: new Map(), xpPct: s.meta.xpPct, goldPct: s.meta.goldPct,
    swift: !!s.meta.swiftBoots, res, potions, train, unknown,
    style: opts.style || 'balanced', hourMult: (opts.hourMult ?? 1) * (opts.style === 'speed' ? SIM.STYLE_SPEED_TIME_MULT : 1),
    heat: opts.heat ? heatCtx(s, opts.heat) : null,
    exp: s.mapMode === 'expedition' ? EXP_CTX : null,
    // The story chain is retired in a run with the start camp (expedition.md 3.2; prep): contracts replace it.
    story: !(s.mapMode === 'expedition' && s.exp && s.exp.prep),
    m: { L: p.level, xp: p.xp, rested: p.rested, hp: p.hp / p.d.maxHp, q: s.zone && !s.zone.camp ? s.zone.questsDone : 0, rations, tAt: 0, dh: 0, ...(hero ? { H: p.heroLevel } : {}) },
  };
}

/** Expedition terms of the value model (rules 1.9; expedition.md 9.5). */
const EXP_CTX = Object.freeze({
  xpw: C.XP_WEIGHT_MULT, grindMax: C.EXPED_GRIND_MAX_WAVES, trash: C.EXPED_DUNGEON_TRASH_FIGHTS,
  // M2b v11 rows 1-2 (D91, D92): kill loot × EXPED_DROP_MULT (normal and dungeon-trash kills, chance capped at 1) and
  // EXPED_DUNGEON_BOSS_DROPS rolls at a dungeon clear; an engine without them keeps the classic values.
  dropMult: C.EXPED_DROP_MULT ?? 1, bossDrops: C.EXPED_DUNGEON_BOSS_DROPS ?? C.DUNGEON_BOSS_DROPS,
  time: { quest: C.EXPED_TIME_QUEST, grind: C.EXPED_TIME_GRIND_WAVE, elite: C.EXPED_TIME_ELITE, dungeon: C.EXPED_TIME_DUNGEON },
});
const ROWS_TIME = Object.freeze({ quest: C.TIME_QUEST, grind: C.TIME_GRIND_WAVE, elite: C.TIME_ELITE, dungeon: C.TIME_DUNGEON });

/** Value of visiting a trainer at model state m (and mark the model as trained at m.L). */
function trainerGain(ctx, m) {
  let v = 0;
  for (const t of ctx.train) v += t.coef * Math.max(0, m.L - Math.max(t.tl, m.tAt));
  for (const lvl of ctx.unknown) if (lvl <= m.L && lvl > m.tAt) v += SIM.LEARN_VALUE;
  m.tAt = m.L;
  return v * SIM.TRAIN_VALUE_MULT;
}

/** Mean gain over the slots of an item of rarity index ri at a level (ilvl from the final rarity, rules 8.4). */
function rarityGain(ctx, ri, level) {
  const rar = C.RARITY_ORDER[ri];
  const il = Math.min(C.ILVL_MAX, Math.max(1, level) + C.RARITY_ILVL_BONUS[rar]);
  let sum = 0;
  for (const slot of C.SLOT_IDS) sum += Math.max(0, expItemScore(ctx.cls, slot, il, rar) - ctx.eq[slot]);
  return sum / C.SLOT_IDS.length;
}

/**
 * Expected item-score gain of one roll on a drop table (8.4) at a level, against what is equipped now. up (heat, rules
 * 8.4): the chance that the rarity is one step higher (common -> uncommon -> rare -> epic; epic stays).
 */
export function expGain(ctx, table, level, up = 0) {
  const key = `${table}|${level}|${up}`;
  let g = ctx.gainCache.get(key);
  if (g !== undefined) return g;
  const w = C.DROP_TABLE[table].weights;
  const tot = w.reduce((a, b) => a + b, 0);
  const top = C.RARITY_ORDER.length - 1;
  g = 0;
  for (let i = 0; i < C.RARITY_ORDER.length; i++) {
    if (!w[i]) continue;
    const base = rarityGain(ctx, i, level);
    const stepped = up > 0 ? rarityGain(ctx, Math.min(top, i + 1), level) : base;
    g += (w[i] / tot) * ((1 - up) * base + up * stepped);
  }
  ctx.gainCache.set(key, g);
  return g;
}

// ---------------- Heat (expedition.md H.1-H.3; rules 1.7.1-1.7.3) ----------------
/** Run heat state of a heat value (rules 1.7.2; a rows run has no Dimming clock). */
export function heatStateOf(heat) {
  if (heat < C.HEAT_WARM_AT) return 'clear';
  if (heat < C.HEAT_HOT_AT) return 'warm';
  if (heat < C.HEAT_SCORCH_AT) return 'hot';
  return 'scorched';
}

/**
 * Projected boss Ascendancy of a heat value (rules 1.7.1 ascIfPar: the boss Ascendancy if every later zone keeps its
 * line share). SIM.HEAT_ASC_FLOOR 1: the meter's stepped formula; 0 (the bots' default): the same without the floor,
 * ASC_PER_STEP per ASC_STEP_TIME hours past the line [assumption: the expected step count when the hours of the
 * later zones are not known; the stepped form makes a path's value jump at the step boundaries].
 */
export function ascProjected(heat) {
  const steps = Math.max(0, heat) / C.ASC_STEP_TIME;
  return Math.min(C.ASC_CAP, C.ASC_PER_STEP * (SIM.HEAT_ASC_FLOOR ? Math.floor(steps + 1e-9) : steps));
}

/**
 * Heat of the decision state (rows runs: the line is fixed within a zone, so a path's heat is heat0 + hours). D186 (R5-1
 * item 1): a run whose heatView says `off` (a demo run) has no heat rewards and no boss term.
 */
function heatCtx(s, opts) {
  const v = R.heatView(s);
  if (v && v.off) return { h0: v.heat, rewards: false, ascW: 0 };
  return { h0: v ? v.heat : 0, rewards: opts.rewards !== false, ascW: opts.ascW ?? SIM.VAL_ASC };
}

/** Heat reward of a state (rules 1.7.3) as the model values it: { gain, up }; none when rewards are not valued. */
function heatReward(ctx, state) {
  if (!ctx.heat || !ctx.heat.rewards || !state) return { gain: 0, up: 0 };
  return { gain: C.HEAT_GAIN[state] || 0, up: C.HEAT_RARITY_UP[state] || 0 };
}

/** Boss term (value units) of `hours` spent from model hours dh: the change of projected Ascendancy × ascW. */
function bossCost(ctx, dh, hours) {
  if (!ctx.heat || !ctx.heat.ascW || !(hours > 0)) return 0;
  const h = ctx.heat.h0 + dh;
  return (ascProjected(h + hours) - ascProjected(h)) * ctx.heat.ascW;
}

// ---------------- Character progression in the model ----------------
// Legacy (ctx.hero): in hero XP, × HERO_XP_UNIT / xpCurve(L), and paid at every level (no 1-60 cap).
// Economy v2 (ctx.econ): HERO_XP_UNIT × frac × (1 + XP_ZONE_STEP × max(0, CL - ctx.zref)) × (1 + xpPct), as progress.js eventXp.
const econXp = (ctx, frac, cl) => C.HERO_XP_UNIT * frac * (1 + C.XP_ZONE_STEP * Math.max(0, cl - ctx.zref)) * (1 + ctx.xpPct);
export const killXp = (ctx, M, mult, L) => (ctx.econ ? econXp(ctx, C.MOB_XP_FRAC * mult * (ctx.exp ? ctx.exp.xpw : 1), M) : !ctx.hero && L >= C.MAX_LEVEL ? 0 : C.MOB_XP_FRAC * mult * (ctx.exp ? ctx.exp.xpw : 1) * XC[Math.min(MAXL, M)] * dmod(M - L) * (1 + ctx.xpPct) * (ctx.hero ? heroUnit(L) : 1));
export const evXp = (ctx, frac, cl, L) => (ctx.econ ? econXp(ctx, frac, cl) : !ctx.hero && L >= C.MAX_LEVEL ? 0 : frac * XC[Math.min(MAXL, cl)] * dmod(cl - L) * (1 + ctx.xpPct) * (ctx.hero ? heroUnit(L) : 1));

/**
 * Apply XP to model state m (in place): kills use the rested pool (rules 2.5), then heat × (1 + hg) (rules 1.7.3, after
 * every other modifier). Returns the rested extra.
 */
function giveXp(m, amount, kill, hg = 0) {
  if (isHero(m)) return giveHeroXp(m, amount, kill, hg);
  if (m.L >= C.MAX_LEVEL || amount <= 0) return 0;
  let extra = 0;
  if (kill && m.rested > 0) {
    extra = Math.min(m.rested, amount * (C.RESTED_MULT - 1));
    m.rested -= extra;
  }
  m.xp += (amount + extra) * (1 + hg);
  while (m.L < C.MAX_LEVEL && m.xp >= XN[m.L]) { m.xp -= XN[m.L]; m.L += 1; }
  if (m.L >= C.MAX_LEVEL) { m.xp = 0; m.rested = 0; }
  return extra;
}

/** giveXp in a Legacy run: hero XP, hero levels by HERO_XP (power level POWER_OF_LEVEL[H]); XP keeps counting at 25. */
function giveHeroXp(m, amount, kill, hg) {
  if (amount <= 0) return 0;
  let extra = 0;
  if (kill && m.rested > 0) {
    extra = Math.min(m.rested, amount * (C.RESTED_MULT - 1));
    m.rested -= extra;
  }
  m.xp += (amount + extra) * (1 + hg);
  while (m.H < HMAX && m.xp >= hxNext(m.H)) { m.xp -= hxNext(m.H); m.H += 1; m.L = powerOfH(m.H); }
  return extra;
}

/**
 * Swift passage XP in the model (M2b v15 row 2, D124; rules 1.9.7): a Road taken at zone time ztTake pays
 * round(swift.frac × xpToNext(L)) XP when ztTake <= swift.tolls (swift: the view's block, R.mapView `swift`, player-visible;
 * null while GATES.swiftRoad is off). Plain XP (no rested, level-difference modifier or heat), applied to m in place.
 * Returns the XP paid (0 outside the window).
 */
export function swiftModel(m, swift, ztTake) {
  if (!swift || !(ztTake <= swift.tolls) || (!isHero(m) && m.L >= C.MAX_LEVEL)) return 0;
  const xp = Math.round(swift.frac * (isHero(m) ? C.HERO_XP_UNIT : xpNext(m.L)) + 1e-9); // Legacy: a level-equivalent in hero XP
  giveXp(m, xp, false);
  return xp;
}

function afterFightHp(ctx, m, type, dl) {
  m.hp = Math.max(0.02, Math.min(1, m.hp + riskDh(ctx.risk, type, dl, m.hp)));
}

/** Rations between nodes (the bots eat below SIM.FOOD_HP). */
export function eatModel(m) {
  while (m.hp < SIM.FOOD_HP && m.rations > 0) { m.hp = Math.min(1, m.hp + C.RATION_PCT); m.rations -= 1; }
}

const STYLE_TYPES = { quest: ['quest'], grind: ['grind'], elite: ['elite', 'dungeon'] };
function styleMult(ctx, type) {
  const t = STYLE_TYPES[ctx.style];
  return t && t.includes(type) ? SIM.STYLE_WEIGHT : 1;
}

const BOON_MEAN = (() => {
  let w = 0;
  let v = 0;
  for (const b of Object.values(C.BOON)) { w += b.weight; v += b.weight * SIM.BOON_VALUE[b.id]; }
  return v / w;
})();

/**
 * Value of entering map node v (a mapView cell) from model state m. Mutates m into the predicted state after
 * the node (m.dh: model hours since the decision). Returns { value, hours, pDeath, waves, state }. opts.grindWaves
 * fixes the wave count (else the model picks waves while the marginal value is positive); opts.pays (heat) is the
 * state the node is entered in when the engine has said it (R.heatPreview `pays`, or state.node.heat inside a node);
 * else the model's heat at entry decides.
 */
export function evalNode(ctx, m, v, opts = {}) {
  const L0 = m.L;
  const Vl = vAt(L0);
  const pos0 = xpMark(m);
  const dh0 = m.dh || 0;
  let gear = 0;
  let gold = 0;
  let hours = 0;
  let pDeath = 0;
  let waves = 0;
  const type = v.type;
  // Heat (rules 1.7.3): the state is fixed at entry, before the node's hours, and pays everything the node pays.
  const state = ctx.heat ? (opts.pays || heatStateOf(ctx.heat.h0 + dh0)) : null;
  const { gain: hg, up } = heatReward(ctx, state);
  const kill = (M, mult, n = 1) => {
    for (let i = 0; i < n; i++) giveXp(m, killXp(ctx, M, mult, m.L), true, hg);
  };
  const event = (frac, cl) => giveXp(m, evXp(ctx, frac, cl, m.L), false, hg);
  const g = (copper) => { gold += copper * (1 + ctx.goldPct) * (1 + hg); };
  const eg = (table, level) => expGain(ctx, table, level, up);
  const NT = ctx.exp ? ctx.exp.time : ROWS_TIME; // node tolls (the dungeon case has its own T)
  const xw = ctx.exp ? ctx.exp.xpw : 1;
  // Item chance of a normal or dungeon-trash kill (rules 8.4; M2b v11 row 1 in expedition runs), capped at 1.
  const dmult = ctx.exp ? ctx.exp.dropMult : 1;
  const mobP = Math.min(1, C.MOB_ITEM_CHANCE * dmult);
  switch (type) {
    case 'quest': {
      const n = v.archetypes ? v.archetypes.length : 2;
      const dl = v.cl - m.L;
      const rt = riskType(v);
      pDeath = riskP(ctx.risk, rt, dl, m.hp);
      kill(v.cl, 1, n);
      event(C.QUEST_TURNIN_XP_FRAC * xw, v.cl);
      g(n * C.MOB_COIN_V * vAt(v.cl) + C.QUEST_GOLD_V * vAt(v.cl));
      gear += n * mobP * eg('mob', v.cl) + 1.5 * eg('quest', v.cl);
      if (ctx.story && m.q + 1 === C.STORY_QUESTS) {
        event(C.STORY_XP_FRAC, v.cl);
        gear += 1.8 * eg('story', v.cl);
      }
      m.q += 1;
      hours = NT.quest;
      afterFightHp(ctx, m, rt, dl);
      break;
    }
    case 'grind': {
      const maxW = opts.grindWaves || (ctx.exp ? ctx.exp.grindMax : C.GRIND_MAX_WAVES);
      let value = 0;
      for (let w = 0; w < maxW; w++) {
        const dl = v.cl - m.L;
        const p = riskP(ctx.risk, 'grind', dl, m.hp);
        const save = { L: m.L, xp: m.xp, rested: m.rested, hp: m.hp, rations: m.rations, dh: m.dh, ...(isHero(m) ? { H: m.H } : {}) };
        const p0 = xpMark(m);
        const gd0 = gold;
        const ge0 = gear;
        kill(v.cl, 1, C.GRIND_WAVE_SIZE);
        event(C.GRIND_WAVE_XP_FRAC * xw, v.cl);
        g(C.GRIND_WAVE_SIZE * C.MOB_COIN_V * vAt(v.cl));
        gear += C.GRIND_WAVE_SIZE * Math.min(1, C.MOB_ITEM_CHANCE * C.GRIND_DROP_MULT * dmult) * eg('mob', v.cl);
        const sm = styleMult(ctx, 'grind');
        const marginal = (xpGainSince(m, p0) + (gear - ge0) * BAL.VAL_GEAR + ((gold - gd0) / Vl) * BAL.VAL_GOLD) * sm
          - NT.grind * BAL.VAL_TIME * ctx.hourMult - p * BAL.VAL_DEATH - bossCost(ctx, m.dh, NT.grind);
        if (!opts.grindWaves && w > 0 && marginal <= 0) {
          gold = gd0; gear = ge0; Object.assign(m, save);
          break;
        }
        value += marginal;
        waves += 1;
        hours += NT.grind;
        m.dh += NT.grind;
        pDeath = 1 - (1 - pDeath) * (1 - p);
        afterFightHp(ctx, m, 'grind', dl);
        eatModel(m);
      }
      return { value, hours, pDeath, waves, state };
    }
    case 'elite': {
      const M = v.level;
      const dl = M - m.L;
      const rt = riskType(v);
      pDeath = riskP(ctx.risk, rt, dl, m.hp);
      const rareP = v.rare === true ? 1 : v.rare === false ? 0 : C.RARE_CHANCE;
      const mult = (1 - rareP) * C.ELITE_XP_MULT + rareP * C.RARE_XP_MULT;
      kill(M, mult, 1);
      g(C.ELITE_GOLD_V * vAt(M));
      gear += (1 - rareP) * eg('elite', M) + rareP * eg('rare', M);
      if (v.archetypes && v.archetypes.length > 1) {
        kill(v.cl, 1, 1);
        g(C.MOB_COIN_V * vAt(v.cl));
        gear += mobP * eg('mob', v.cl);
      }
      hours = NT.elite;
      afterFightHp(ctx, m, rt, dl);
      break;
    }
    case 'dungeon': {
      const T = v.level;
      const B = v.bossLevel;
      const dl = T - m.L;
      pDeath = riskP(ctx.risk, 'dungeon', dl, m.hp);
      const meanSize = (2 * C.DUNGEON_SIZE_W2 + 3 * C.DUNGEON_SIZE_W3) / (C.DUNGEON_SIZE_W2 + C.DUNGEON_SIZE_W3);
      const nTrash = Math.round((ctx.exp ? ctx.exp.trash : C.DUNGEON_TRASH_FIGHTS) * meanSize);
      kill(T, C.DUNGEON_MOB_XP_MULT, nTrash);
      kill(B, C.DUNGEON_BOSS_XP_MULT, 1);
      event(C.DUNGEON_CLEAR_XP_FRAC * xw, B);
      g(nTrash * C.MOB_COIN_V * vAt(T) + C.MOB_COIN_V * vAt(B) + C.DUNGEON_GOLD_V * vAt(B));
      gear += nTrash * Math.min(1, C.DUNGEON_ITEM_CHANCE * dmult) * eg('trash', T) + (ctx.exp ? ctx.exp.bossDrops : C.DUNGEON_BOSS_DROPS) * eg('dboss', B);
      hours = NT.dungeon;
      afterFightHp(ctx, m, 'dungeon', dl);
      break;
    }
    case 'rest': {
      const xn = isHero(m) ? C.HERO_XP_UNIT : xpNext(m.L); // Legacy: the pool in hero XP (progress.js addRested)
      if (xn) m.rested = Math.min(C.RESTED_CAP_FRAC * xn, m.rested + C.REST_RESTED_FRAC * xn);
      m.hp = 1;
      hours = C.TIME_REST;
      break;
    }
    case 'treasure': {
      const dl = v.cl - m.L;
      if (v.guarded) {
        pDeath = riskP(ctx.risk, 'treasure', dl, m.hp);
        kill(v.cl, 1, 1);
        g(C.MOB_COIN_V * vAt(v.cl));
        gear += mobP * eg('mob', v.cl);
        afterFightHp(ctx, m, 'treasure', dl);
      }
      const trapP = v.trap === true ? 1 : v.trap === false ? 0 : C.TREASURE_TRAP_CHANCE;
      m.hp = Math.max(0.02, m.hp - trapP * C.TREASURE_TRAP_PCT);
      g(C.TREASURE_GOLD_V * vAt(v.cl));
      gear += eg('treasure', v.cl);
      hours = C.TIME_TREASURE;
      break;
    }
    case 'shrine': {
      hours = C.TIME_SHRINE;
      const value = BOON_MEAN - hours * BAL.VAL_TIME * ctx.hourMult - bossCost(ctx, dh0, hours);
      m.dh = dh0 + hours;
      return { value, hours, pDeath: 0, waves: 0, state };
    }
    case 'vendor': {
      hours = C.TIME_VENDOR;
      // Vendor stock is not a drop table: no heat step (rules 1.7.3).
      gear += 1.5 * expGain(ctx, 'vendor', v.cl);
      break;
    }
    case 'trainer':
      hours = C.TIME_TRAINER;
      gear += trainerGain(ctx, m);
      break;
    default:
      hours = 1;
  }
  eatModel(m);
  const sm = styleMult(ctx, type);
  const value = (xpGainSince(m, pos0) + gear * BAL.VAL_GEAR + (gold / Vl) * BAL.VAL_GOLD) * sm
    - hours * BAL.VAL_TIME * ctx.hourMult - pDeath * BAL.VAL_DEATH - bossCost(ctx, dh0, hours);
  m.dh = dh0 + hours;
  return { value, hours, pDeath, waves, state };
}

/** Value of the hub Inn from model state m (mutates m like a Rest node). */
export function innValue(ctx, m) {
  return evalNode(ctx, m, { type: 'rest' }).value;
}

export const copyM = (m) => ({ L: m.L, xp: m.xp, rested: m.rested, hp: m.hp, q: m.q, rations: m.rations, tAt: m.tAt, dh: m.dh || 0, cp: m.cp, ...(isHero(m) ? { H: m.H } : {}) });

// ---------------- Contracts (expedition.md 3.1, 10.3; prep) ----------------
/**
 * Mean gain over the slots of one roll on `table` at level cl against an uncommon item of level cl (the start camp's
 * valuation: what the character will wear when the contract pays is not known yet) [assumption].
 */
function refGain(ctx, table, cl) {
  const key = `ref|${table}|${cl}`;
  let g = ctx.gainCache.get(key);
  if (g !== undefined) return g;
  const w = C.DROP_TABLE[table].weights;
  const tot = w.reduce((a, b) => a + b, 0);
  const lvl = Math.max(1, Math.min(C.ILVL_MAX, cl));
  g = 0;
  for (let i = 0; i < C.RARITY_ORDER.length; i++) {
    if (!w[i]) continue;
    const rar = C.RARITY_ORDER[i];
    const il = Math.min(C.ILVL_MAX, lvl + C.RARITY_ILVL_BONUS[rar]);
    let sum = 0;
    for (const slot of C.SLOT_IDS) sum += Math.max(0, expItemScore(ctx.cls, slot, il, rar) - expItemScore(ctx.cls, slot, lvl, 'uncommon'));
    g += (w[i] / tot) * (sum / C.SLOT_IDS.length);
  }
  ctx.gainCache.set(key, g);
  return g;
}

/**
 * Reward value of a contract (expedition.md 10.3): XP levels of the reward × VAL_XP + item-score gain of the best of its
 * item choices × VAL_GEAR + gold / V × VAL_GOLD. rw: the `reward` of R.prepView / R.contractView (cl, xpFrac: levels-worth
 * with XP_WEIGHT_MULT, gold, choices, table). opts.L: the level it is valued at (default: the model's); opts.ref: items
 * against an uncommon of the contract's level (refGain) instead of what is equipped; opts.xpOnly (M2b v12 row 4, the
 * speedrunner): the XP term only. The best of n choices is
 * SIM.CONTRACT_CHOICE_GEAR[n] × one roll's expected gain [assumption].
 */
export function contractValue(ctx, rw, opts = {}) {
  if (ctx.hero) return heroContractValue(ctx, rw, opts);
  const L = Math.max(1, Math.min(C.MAX_LEVEL, opts.L ?? ctx.m.L));
  // Contract XP (expedition.md 3.1): M2b v10 row A1 pays it without the level-difference modifier; SIM.CONTRACT_XP_DIFFMOD
  // 1 keeps the modifier of the engine before A1.
  const xpRaw = SIM.CONTRACT_XP_DIFFMOD ? evXp(ctx, rw.xpFrac, rw.cl, L) : rw.xpFrac * XC[Math.min(MAXL, rw.cl)] * (1 + ctx.xpPct);
  const xpLv = L >= C.MAX_LEVEL ? 0 : xpRaw / XN[L];
  if (opts.xpOnly) return xpLv * BAL.VAL_XP; // M2b v12 row 4: the speedrunner counts a contract's XP only
  const one = opts.ref ? refGain(ctx, rw.table, rw.cl) : expGain(ctx, rw.table, rw.cl);
  const gear = (SIM.CONTRACT_CHOICE_GEAR[rw.choices] ?? SIM.CONTRACT_CHOICE_GEAR[SIM.CONTRACT_CHOICE_GEAR.length - 1]) * one;
  const gold = (rw.gold * (1 + ctx.goldPct)) / vAt(L);
  return xpLv * BAL.VAL_XP + gear * BAL.VAL_GEAR + gold * BAL.VAL_GOLD;
}

/**
 * contractValue in a Legacy run: the reward's hero XP (flatXp: HERO_XP_UNIT × xpFrac × xpCurve(cl) / xpCurve(L), no
 * level-difference modifier; Economy v2: HERO_XP_UNIT × xpFrac × (1 + XP_ZONE_STEP × CONTRACT_CL_OFFSET_HERO) × (1 + xpPct)) valued by xpWorth from the hero's state now; gear and gold as contractValue. opts.L: the power
 * level it is valued at (the start camp: the contract's own level, one level-equivalent per xpFrac).
 */
function heroContractValue(ctx, rw, opts) {
  const L = Math.max(1, opts.L ?? ctx.m.L);
  // Economy v2 (legacy.md 4.7 E2): CL - Z = CONTRACT_CL_OFFSET_HERO, as progress.js flatXp
  const xp = ctx.econ
    ? C.HERO_XP_UNIT * rw.xpFrac * (1 + C.XP_ZONE_STEP * C.CONTRACT_CL_OFFSET_HERO) * (1 + ctx.xpPct)
    : rw.xpFrac * XC[Math.min(MAXL, rw.cl)] * (1 + ctx.xpPct) * heroUnit(L);
  const m = copyM(ctx.m);
  const w0 = xpWorth(m);
  giveHeroXp(m, xp, false, 0);
  const xv = xpWorth(m) - w0;
  if (opts.xpOnly) return xv;
  const one = opts.ref ? refGain(ctx, rw.table, rw.cl) : expGain(ctx, rw.table, rw.cl);
  const gear = (SIM.CONTRACT_CHOICE_GEAR[rw.choices] ?? SIM.CONTRACT_CHOICE_GEAR[SIM.CONTRACT_CHOICE_GEAR.length - 1]) * one;
  const gold = (rw.gold * (1 + ctx.goldPct)) / vAt(Math.min(C.MAX_LEVEL, L));
  return xv + gear * BAL.VAL_GEAR + gold * BAL.VAL_GOLD;
}

/**
 * Site value (expedition.md 10.3) of one site of contract k ({ need, progress, value }) after `extra` sites already
 * counted in the branch: the contract's value when this site completes it, else value / need × SITE_PARTIAL_MULT.
 */
export function siteValueOf(k, extra = 0) {
  return k.progress + extra + 1 >= k.need ? k.value : (k.value / k.need) * EXP.SITE_PARTIAL_MULT;
}

/**
 * Site term of entering view node `id` from model state m (expedition.md 10.3): Σ over the active contracts of P(site) ×
 * siteValueOf; a sure site (P = 1) is counted in the branch (m.cp, so a second site of the same Cull completes it). sk:
 * view.mjs siteKnowledge with each contract's `value` set (contractValue). Mutates m.cp; returns value units.
 */
export function siteTerm(sk, m, id) {
  if (!sk) return 0;
  const list = sk.perNode.get(id);
  if (!list) return 0;
  let v = 0;
  for (const [i, p] of list) {
    const k = sk.act[i];
    const extra = (m.cp && m.cp[k.id]) || 0;
    if (k.progress + extra >= k.need) continue;
    v += p * siteValueOf(k, extra);
    if (p >= 1) m.cp = { ...(m.cp || {}), [k.id]: extra + 1 };
  }
  return v;
}

/**
 * XP_in_levels of the value function: the fractional level the model would have with its rested pool added
 * (rested XP is banked when a Rest grants it, so a kill's rested extra is not valued twice).
 */
export function bankedPos(m) {
  if (isHero(m)) return heroPos(m, m.xp + m.rested);
  let L = m.L;
  let x = m.xp + m.rested;
  while (L < C.MAX_LEVEL && x >= XN[L]) { x -= XN[L]; L += 1; }
  return L >= C.MAX_LEVEL ? C.MAX_LEVEL : L + x / XN[L];
}

/** Fractional level of a model state (for level deficits). */
export function levelPos(m) {
  if (isHero(m)) return heroPos(m, m.xp);
  const xn = xpNext(m.L);
  return m.L + (xn ? m.xp / xn : 0);
}

/**
 * Legacy: the power position of hero state m with x hero XP in hand: the power level, plus the share of the next hero
 * level's power step that x covers (carried over levels; POWER_OF_LEVEL[25] at the top).
 */
function heroPos(m, x) {
  let H = m.H;
  while (H < HMAX && x >= hxNext(H)) { x -= hxNext(H); H += 1; }
  return H >= HMAX ? powerOfH(HMAX) : powerOfH(H) + ((powerOfH(H + 1) - powerOfH(H)) * x) / hxNext(H);
}

/**
 * The XP term of the value, in value units, of model state m (differences only are used): bankedPos × VAL_XP; in a Legacy
 * run also the hero XP banked (rested included, as bankedPos) / HERO_XP_UNIT × SIM.VAL_HERO_XP (legacy.md 5.8 item 3).
 */
export function xpWorth(m) {
  const w = bankedPos(m) * BAL.VAL_XP;
  if (!isHero(m)) return w;
  return w + ((hxc(m.H) + m.xp + m.rested) / C.HERO_XP_UNIT) * SIM.VAL_HERO_XP;
}

/**
 * The XP term's mark of state m and the gain since it, in value units: (bankedPos - mark) × VAL_XP outside a Legacy run
 * (the expression as before, so those runs are unchanged to the bit), xpWorth's difference in one.
 */
export const xpMark = (m) => (isHero(m) ? xpWorth(m) : bankedPos(m));
export const xpGainSince = (m, mark) => (isHero(m) ? xpWorth(m) - mark : (bankedPos(m) - mark) * BAL.VAL_XP);
