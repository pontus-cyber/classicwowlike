// Player combat actions (rules 5, 6, 7.1 step 2, 7.3, 7.5, 7.7, 7.8) and the pet action (5.5). Combat v2: an
// interrupt or control that stops a cast or heavy now-entry leaves the enemy OFF_BALANCE (7.13); Gathered Power
// (7.10); ENGAGE actions are resolved in engage.js. Combat v2.1: an interrupted wind-up is answered (STAGGERED, 7.12).
// M2b v8 (rules 7.5): itemAmount, what a consumable restores; Packed Satchel's free potion at FREE_POTION_MULT.
// M2b v14 (rules 7.4, D111): a PASS keeps STEALTH while every living enemy is SAPPED (GATES.passStealth).
// D150 (owner text pass, wrong texts): spellHitEstimate (a spell's average direct hit on a target, spellInfo `est`;
// spellAmount `cp`: a finisher's amount is a total at that many combo points) and bigHitReady (offBalance `bigHit`).
// D169 (legacy.md 2.4.3, draft): Lost Technique I's Keen Shot passive in a Legacy run (keenRicochet, KEEN_RICOCHET).
// R5-2b B (design-2026-12-02-r5.md 3, D188, draft; the demo hall, GATES.hallDemo): Stillchime (chimeTarget, chimeError, its
// ring as a USE_ITEM with a target) and Finer Training's Thawfire on Ember Bolt (LESSON_MAGE_THAW).
import {
  SPELL, CLASS, TALENT, PET, CP_MAX, ENGINE_ASSUMPTION as EA, CHILL_PCT, CONSUMABLE, POTION_CD,
  UNIQUE_PROC_CHANCE, UNIQUE_PROC_BASE, UNIQUE_PROC_PER_LEVEL, UNIQUE_POTION_PCT, FLEE_BASE,
  FLEE_PER_EXTRA_ENEMY, MIN_HIT_DAMAGE, OFFBAL_DURATION, FREE_POTION_MULT, GATES, KEEN_RICOCHET, LESSON_MAGE_THAW, THAW_BASE,
} from '../constants.js';
import { nextFloat } from '../rng.js';
import { rnd } from './util.js';
import { tr, hasEffect } from './stats.js';
import {
  damage, snapshot, addStatus, removeStatus, findSt, hasSt, petAlive, healUnit, dispersal, gainStealth,
  gainResource, livingEnemies, gainOffBalance, answerWindup, hitChance, critChance, mitigation,
} from './damage.js';
import { interruptBoss } from './boss.js';
import { defaultTarget, allSapped } from './combat.js';
import { countConsumable, takeConsumable } from './items.js';
import { engageAction, keepsStealth } from './engage.js';
import { rotationDemo } from './legacy.js';
import { turnOf } from './track.js';

// ---------------- Spell facts ----------------
export function knowsSpell(s, id) {
  return !!s.player.spells[id];
}

/**
 * D169 (legacy.md 2.4.3 item 2, draft): Lost Technique I's Keen Shot passive applies now: the run marked it at its start
 * (nodes.js startRun: a Legacy run with the D157 numbers, the Hunter owns the technique) and the hero has reached power
 * KEEN_RICOCHET.lvl.
 */
export function keenRicochet(s) {
  return !!(s.meta && s.meta.keenRicochet) && s.player.level >= KEEN_RICOCHET.lvl;
}

/** Trained level: talent spells always use tl = L (rules 5.2). */
export function spellTl(s, id) {
  if (SPELL[id].source === 'talent') return s.player.level;
  return s.player.spells[id].tl;
}

/** Resource cost after talents and free-cast effects (rules 7.3). Mage: round(cost% × base mana). */
export function spellCost(s, id) {
  const sp = SPELL[id];
  const f = s.fight;
  if (s.player.classId === 'mage') {
    if (f && f.p.lucid) return 0;
    if (f && sp.school === 'fire' && hasSt(f.p.st, 'CONFLAGRANT')) return 0;
    if (f && isDamaging(id) && hasSt(f.p.st, 'GATHER')) return 0; // Gathered Power (rules 7.10, combat v2)
    let frac = sp.cost;
    if (id === 'ember_bolt') frac -= tr(s, 'm_a4') * TALENT.m_a4.cost;
    return rnd(Math.max(0, frac) * s.player.d.baseMana);
  }
  let c = sp.cost;
  if (id === 'gutting_jab') c -= tr(s, 'r_a2') * TALENT.r_a2.cost;
  if (id === 'temple_blow') c -= tr(s, 'r_b5') * TALENT.r_b5.cost;
  if (id === 'keen_shot' || id === 'heartseeker_shot') c -= tr(s, 'h_b3') * TALENT.h_b3.cost;
  return Math.max(0, c);
}

/** Cooldown in rounds after talents. */
export function spellCd(s, id) {
  let cd = SPELL[id].cd;
  if (id === 'temple_blow') cd -= tr(s, 'r_b5') * TALENT.r_b5.cd;
  if (id === 'vanishing_step') cd -= tr(s, 'r_b7') * TALENT.r_b7.cd;
  if (id === 'rime_burst') cd -= tr(s, 'm_b5') * TALENT.m_b5.cd;
  if (id === 'spellsnap') cd -= tr(s, 'm_c5') * TALENT.m_c5.cd;
  if (id === 'pyre_comet') cd -= tr(s, 'm_a6') * TALENT.m_a6.cd;
  if (id === 'glacial_tomb') cd -= tr(s, 'm_b8') * TALENT.m_b8.cd;
  if (id === 'savage_order') cd -= tr(s, 'h_a7') * TALENT.h_a7.cd;
  if (id === 'rapid_volley') cd -= tr(s, 'h_b7') * TALENT.h_b7.cd;
  if (id === 'snare_trap') cd -= tr(s, 'h_c3') * TALENT.h_c3.cd;
  return Math.max(0, cd);
}

function resourceOf(s) {
  const f = s.fight;
  const cls = CLASS[s.player.classId].resource;
  if (cls === 'energy') return f.p.energy;
  if (cls === 'focus') return f.p.focus;
  return s.player.mana;
}

function pay(s, n) {
  const f = s.fight;
  const cls = CLASS[s.player.classId].resource;
  if (cls === 'energy') f.p.energy -= n;
  else if (cls === 'focus') f.p.focus -= n;
  else s.player.mana -= n;
}

export const isFinisher = (id) => SPELL[id].tags.includes('finisher');
export const isOpener = (id) => SPELL[id].tags.includes('opener');
export const isDamaging = (id) => !!SPELL[id].school || !!SPELL[id].dot;

/**
 * Why a spell cannot be cast now (null = castable). Bar membership is checked by the caller. opts.free: cast at no
 * cost (Pre-cast, rules 7.10), so the resource is not checked.
 */
export function castError(s, id, tgt, opts = {}) {
  const sp = SPELL[id];
  const f = s.fight;
  if (!sp || sp.cls !== s.player.classId) return `unknown spell ${id}`;
  if (!knowsSpell(s, id)) return `${id} is not known`;
  if ((f.p.cds[id] || 0) > f.round) return `${id} is on cooldown`;
  if (!opts.free && resourceOf(s) < spellCost(s, id)) return `not enough resource for ${id}`;
  if (isOpener(id) && !hasSt(f.p.st, 'STEALTH')) return `${id} requires STEALTH`;
  if (isFinisher(id) && f.p.cp < 1) return `${id} needs a combo point`;
  if ((id === 'savage_order' || id === 'wild_communion') && !petAlive(s)) return `${id} needs a live pet`;
  if ((id === 'mend_companion' || id === 'beastcall_horn') && !s.player.pet) return `${id} needs a pet`;
  if (sp.target === 'enemy') {
    if (typeof tgt !== 'number' || !f.enemies[tgt] || !f.enemies[tgt].alive) return `${id} needs a living enemy target`;
  }
  return null;
}

// ---------------- Helpers ----------------
export function base(s, sp, tl, cp = 1) {
  const d = s.player.d;
  let x = (sp.b || 0) + (sp.l || 0) * tl + (sp.p || 0) * d.power;
  if (sp.perCp) x *= cp;
  return x + (sp.w || 0) * d.wd + (sp.wFlat || 0) * d.wd;
}

function gjAmount(s) {
  return base(s, SPELL.gutting_jab, s.player.spells.gutting_jab ? s.player.spells.gutting_jab.tl : s.player.level);
}

const poisonStacks = (e) => {
  const p = findSt(e.st, 'POISON');
  return p ? p.stacks : 0;
};

/** Interrupt-tagged spells (Throat Jab, Spellsnap, Muzzle Shot) never miss and cannot be dodged (rules 7.2 step 3, M2 v2). */
const alwaysHits = (id) => !!(SPELL[id] && SPELL[id].tags.includes('interrupt'));

/**
 * The chance that the player's spell `id` hits enemy `tgt` now (rules 7.2 step 3; read-only, no draw): 1 for a spell that
 * never misses (interrupt-tagged), else damage.js hitChance with the spell's school (a physical one can be dodged). A
 * control that lands only on a hit (Rime Burst, Deadfall Trap: per enemy) lands with this chance (blind tester report
 * 2026-11-13, tactician s0204: the roll was hidden).
 */
export function spellHitChance(s, id, tgt) {
  const sp = SPELL[id];
  return hitChance(s, 'player', tgt, { school: sp.school || 'magic', noMiss: alwaysHits(id) });
}

/**
 * The average damage of one direct hit of the player's spell `id` on enemy `tgt` now, before any shield (rules 7.2 steps
 * 1-7 without the draws: the snapshot with the target's statuses, so an OFF_BALANCE window counts; the crit chance and
 * multiplier as an average; a physical hit's armour), rounded; a finisher at the fight's combo points (at least 1), Final
 * Reckoning's execute and Rupture Venom's poison bonus included, single-spell talent bonuses not. null without a fight,
 * that enemy, or direct damage (spellAmount kind 'damage'). Read-only. D150 (wrong-text list): Severing Flourish's
 * tooltip said "about 24 per combo point" and it hit for 17 at 2 points: the 24 was its total before armour. The API's
 * spellInfo `est`.
 */
export function spellHitEstimate(s, id, tgt) {
  const p = s.player;
  const sp = SPELL[id];
  const e = s.fight && typeof tgt === 'number' ? s.fight.enemies[tgt] : null;
  const a = sp && e ? spellAmount(s, id) : null;
  if (!a || a.kind !== 'damage') return null;
  const o = { school: a.school, spell: id, isSpell: a.school !== 'phys', pct: sp.perPoison ? sp.perPoison * poisonStacks(e) : 0 };
  const b = sp.gjFrac ? sp.gjFrac * gjAmount(s) : base(s, sp, p.spells[id] ? spellTl(s, id) : p.level, Math.max(1, s.fight.p.cp));
  const exec = sp.executeBelow && hpFrac(e) < sp.executeBelow ? sp.executeMult : 1;
  const x = b * snapshot(s, 'player', tgt, 1, o) * exec;
  const c = Math.min(1, Math.max(0, critChance(s, 'player', tgt, o)));
  const mit = a.school === 'phys' ? 1 - mitigation(e.armor, p.level) : 1;
  return Math.max(MIN_HIT_DAMAGE, rnd(x * (1 + c * (p.d.critMult - 1)) * mit));
}

/**
 * The average damage of one hit of the class's main attack (CLASS.startSpells[0]: Gutting Jab, Ember Bolt, Keen Shot) on
 * enemy `tgt` now (spellHitEstimate; none of them is a finisher). Read-only. The API's offBalance compares an enemy shield
 * with it (`absorbs`, D144).
 */
export function mainHitEstimate(s, tgt) {
  return spellHitEstimate(s, CLASS[s.player.classId].startSpells[0], tgt);
}

/**
 * A big hit for an OFF_BALANCE window (rules 7.13; combat-v2.md 6: "a held finisher, Pyre Comet, Starlance Barrage,
 * Heartseeker Shot, Savage Order or a cooldown burst"): a spell on the bar that can be cast now (on enemy `tgt` when it
 * takes one) and is a damage or DoT finisher (so combo points are held), a burst, a nuke or builder with a cooldown, or a
 * pet attack with one. D150 (wrong-text list): the hint "Spend your big hit now" showed at 0 combo points. Read-only.
 */
export function bigHitReady(s, tgt) {
  if (!s.fight || !s.player) return false;
  return s.player.bar.some((id) => {
    const sp = id && SPELL[id];
    if (!sp) return false;
    const tags = sp.tags || [];
    const a = spellAmount(s, id);
    const strong = (tags.includes('finisher') && !!a && (a.kind === 'damage' || a.kind === 'dot')) || tags.includes('burst')
      || (sp.cd > 0 && (tags.includes('nuke') || tags.includes('builder'))) || (sp.cd > 0 && tags.includes('pet') && sp.target === 'enemy');
    return strong && !castError(s, id, sp.target === 'enemy' ? tgt : null);
  });
}

/**
 * One direct player hit plus on-hit effects (Toxic Coating, unique procs). A spell cast under Gathered Power adds
 * f.p.gatherCrit to its crit chance (rules 7.10).
 */
export function pHit(s, ev, tgt, b, o) {
  const f = s.fight;
  if (tgt === null || !f.enemies[tgt] || !f.enemies[tgt].alive) return null;
  const pct = (o.pct || 0) + f.p.niBonus + (o.isSpell ? f.p.momBonus : 0);
  // The miss draw r1 is still made (damage() always draws r1-r3), so stream positions do not change.
  const noMiss = o.noMiss || alwaysHits(o.spell);
  const critBonus = (o.critBonus || 0) + (f.p.gatherCrit || 0);
  const res = damage(s, ev, 'player', tgt, { ...o, base: b, pct, noMiss, critBonus });
  if (res.hit && TALENT.r_c1.spells.includes(o.spell) && tr(s, 'r_c1') && f.enemies[tgt].alive) applyPoison(s, ev, tgt);
  const procs = hasEffect(s, 'proc');
  for (let i = 0; i < procs; i++) {
    const r = nextFloat(f.rng);
    if (res.hit && r < UNIQUE_PROC_CHANCE && f.enemies[tgt].alive && !f.over) {
      damage(s, ev, 'player', tgt, { base: UNIQUE_PROC_BASE + UNIQUE_PROC_PER_LEVEL * s.player.level, school: 'magic', spell: 'unique_proc' });
    }
  }
  return res;
}

function dotPct(s) {
  return tr(s, 'r_c5') >= 2 ? TALENT.r_c5.rank2DotPct : 0;
}

function applyPoison(s, ev, tgt) {
  const rank = tr(s, 'r_c1');
  const T = TALENT.r_c1;
  const L = s.player.level;
  const tick = Math.max(MIN_HIT_DAMAGE, rnd(snapshot(s, 'player', tgt, (T.b + T.l * L + T.p * s.player.d.power) * rank, { pct: dotPct(s) + s.fight.p.niBonus })));
  addStatus(s, ev, tgt, { id: 'POISON', dur: T.rounds, full: T.rounds, tick, max: T.maxStacks + tr(s, 'r_c3') * TALENT.r_c3.stacks, canCrit: tr(s, 'r_c5') >= 1 });
}

function applyDot(s, ev, tgt, status, src, rounds, b, pct, extra = {}) {
  const f = s.fight;
  if (!f.enemies[tgt] || !f.enemies[tgt].alive) return;
  const tick = Math.max(MIN_HIT_DAMAGE, rnd(snapshot(s, 'player', tgt, b, { pct: pct + f.p.niBonus + f.p.momBonus, school: status === 'BURN' ? 'fire' : 'phys', isSpell: true })));
  addStatus(s, ev, tgt, { id: status, src, dur: rounds, full: rounds, tick, ...extra });
}

/**
 * Interrupt an enemy's cast this round (rules 7.7). Returns true if a cast was stopped; the enemy is then
 * OFF_BALANCE (rules 7.13, combat v2), and a stopped wind-up is answered: STAGGERED (rules 7.12, combat v2.1). A
 * stun-tagged spell or control on a CC-immune enemy comes here too (control), so it stops a dungeon boss's wind-up.
 */
function interrupt(s, ev, tgt, by) {
  const f = s.fight;
  const e = f.enemies[tgt];
  if (!e || !e.alive) return false;
  if (e.kind === 'boss') return interruptBoss(s, ev, by);
  const it = e.intent;
  if (it && it.cast && !it.interrupted && !it.cancelled) {
    it.interrupted = true;
    if (it.cd) e.cds[it.id] = f.round + it.cd;
    ev.push({ t: 'interrupt', u: tgt, by });
    gainOffBalance(s, ev, tgt, OFFBAL_DURATION, 'interrupt', it);
    answerWindup(s, ev, tgt, it, 'interrupt', by);
    return true;
  }
  return false;
}

/**
 * Control cancels this turn's now-entry (rules 7.11, combat v2): a heavy action leaves the enemy OFF_BALANCE (7.13).
 * (A cast is interrupted instead, rules 7.7.)
 */
function cancelNow(s, ev, e, by) {
  const it = e.intent;
  if (!it || it.kind === 'none' || it.interrupted || it.skipped || it.cancelled) return;
  it.cancelled = { by, id: it.id, name: it.name, cast: !!it.cast, heavy: !!it.heavy };
  ev.push({ t: 'cancel', u: e.idx, id: it.id, name: it.name, by, turn: e.turn, offBalance: !!it.heavy });
  if (it.heavy) gainOffBalance(s, ev, e.idx, OFFBAL_DURATION, 'control', it);
}

/**
 * STUN / FROZEN / HEXED: CC-immune bosses are interrupted instead (rules 7.4, 7.7). The control cancels the enemy's
 * action this round: a cast is interrupted, any other action is cancelled (rules 7.11, combat v2).
 */
export function control(s, ev, tgt, id, dur, by) {
  const e = s.fight.enemies[tgt];
  if (!e || !e.alive) return;
  if (e.ccImmune) { interrupt(s, ev, tgt, by); return; }
  addStatus(s, ev, tgt, { id, dur });
  if (!interrupt(s, ev, tgt, by)) cancelNow(s, ev, e, id);
}

export function addCp(s, n) {
  s.fight.p.cp = Math.min(CP_MAX, s.fight.p.cp + n);
}

/** Consume all CP for a finisher; returns { cp, pct } with Serrated Finish and Ambusher's Patience. */
function finisher(s, ev) {
  const f = s.fight;
  const cp = f.p.cp;
  f.p.cp = 0;
  let pct = tr(s, 'r_a3') * TALENT.r_a3.pct;
  if (!f.p.firstFinisher) {
    pct += tr(s, 'r_b6') * TALENT.r_b6.pct;
    f.p.firstFinisher = true;
  }
  const rm = tr(s, 'r_a6');
  if (rm) gainResource(s, ev, rm * TALENT.r_a6.energyPerCp * cp);
  return { cp, pct };
}

/** CHILLED's value from the player (Frost Lance; R5-2b B3: the Bearing of the Glaze's chill): CHILL_PCT and Ice Bite. */
export function chillValue(s) {
  return CHILL_PCT + tr(s, 'm_b3') * TALENT.m_b3.chill;
}

function hpFrac(e) {
  return e.hp / e.maxHp;
}

// ---------------- Cast ----------------
/**
 * Cast a bar spell. opts.free: no cost (Pre-cast, rules 7.10), with opts.engage on the action event. A damaging
 * Mage spell under Gathered Power uses one charge: no cost, +GATHER_CRIT crit chance on its hits (rules 7.10).
 */
export function cast(s, ev, id, tgt, opts = {}) {
  const f = s.fight;
  const p = s.player;
  const sp = SPELL[id];
  const d = p.d;
  const gather = p.classId === 'mage' && isDamaging(id) ? findSt(f.p.st, 'GATHER') : null;
  const cost = opts.free ? 0 : spellCost(s, id);
  const wasLucid = f.p.lucid;
  pay(s, cost);
  if (p.classId === 'mage' && wasLucid && !opts.free) f.p.lucid = false;
  const cd = spellCd(s, id);
  if (cd > 0) f.p.cds[id] = f.round + cd;
  const tl = spellTl(s, id);
  if (sp.target === 'enemy') f.p.target = tgt;
  const act = { t: 'action', kind: 'cast', spell: id, target: sp.target === 'enemy' ? tgt : null, cost };
  if (opts.engage) act.engage = opts.engage;
  ev.push(act);
  f.p.gatherCrit = gather ? gather.value : 0;
  const e = typeof tgt === 'number' ? f.enemies[tgt] : null;
  const phys = { school: 'phys', spell: id, isSpell: true };
  switch (id) {
    // ---- Rogue ----
    case 'gutting_jab': {
      let pct = 0;
      if (f.p.riposte) { pct += tr(s, 'r_a4') * TALENT.r_a4.pct; f.p.riposte = false; }
      pct += tr(s, 'r_c6') * TALENT.r_c6.pct * poisonStacks(e);
      const res = pHit(s, ev, tgt, base(s, sp, tl), { ...phys, pct });
      if (res && res.hit) addCp(s, sp.cp);
      twinFangs(s, ev, tgt, res, base(s, sp, tl), { ...phys, pct });
      break;
    }
    case 'severing_flourish': {
      const fin = finisher(s, ev);
      pHit(s, ev, tgt, base(s, sp, tl, fin.cp), { ...phys, pct: fin.pct });
      break;
    }
    case 'shadowstep_strike': {
      const res = pHit(s, ev, tgt, base(s, sp, tl), { ...phys, pct: tr(s, 'r_b1') * TALENT.r_b1.pct });
      if (res && res.hit) addCp(s, sp.cp + tr(s, 'r_b3') * TALENT.r_b3.cp);
      break;
    }
    case 'throat_jab': {
      const res = pHit(s, ev, tgt, base(s, sp, tl), phys);
      if (res && res.hit && f.enemies[tgt].alive) {
        interrupt(s, ev, tgt, id);
        addStatus(s, ev, tgt, { id: 'SILENCED', dur: sp.silence });
      }
      break;
    }
    case 'open_vein': {
      const fin = finisher(s, ev);
      const b = (sp.dot.b + sp.dot.l * tl + sp.dot.p * d.power) * fin.cp;
      applyDot(s, ev, tgt, 'BLEED', 'open_vein', sp.dot.rounds, b, fin.pct + tr(s, 'r_c2') * TALENT.r_c2.pct + dotPct(s), { canCrit: tr(s, 'r_c5') >= 1 });
      break;
    }
    case 'temple_blow': {
      const fin = finisher(s, ev);
      control(s, ev, tgt, 'STUN', Math.min(sp.stunMax, sp.stunBase + Math.floor(fin.cp / 2)), id);
      break;
    }
    case 'smoke_veil':
      addStatus(s, ev, 'player', { id: 'EVASION', dur: sp.rounds, value: sp.dodge });
      break;
    case 'whirling_edges': {
      let any = false;
      const pct = tr(s, 'r_a8') * TALENT.r_a8.pct;
      for (const x of livingEnemies(s)) {
        if (f.over) break;
        const res = pHit(s, ev, x.idx, base(s, sp, tl), { ...phys, pct });
        if (res && res.hit) any = true;
      }
      if (any) addCp(s, sp.cp + tr(s, 'r_a8') * TALENT.r_a8.cp);
      break;
    }
    case 'expose_weakness': {
      const fin = finisher(s, ev);
      addStatus(s, ev, tgt, { id: 'EXPOSED', dur: sp.rounds, value: sp.exposedPerCp * fin.cp });
      break;
    }
    case 'adrenal_surge':
      gainResource(s, ev, sp.energy);
      addStatus(s, ev, 'player', { id: 'ADRENAL', dur: sp.rounds, value: sp.regenMult });
      break;
    case 'vanishing_step':
      dispersal(s, ev, 'player');
      gainStealth(s, ev, true);
      if (tr(s, 'r_b7')) healUnit(s, ev, 'player', rnd(tr(s, 'r_b7') * TALENT.r_b7.healPct * d.maxHp), id);
      break;
    case 'final_reckoning': {
      const exec = hpFrac(e) < sp.executeBelow ? sp.executeMult : 1;
      const fin = finisher(s, ev);
      pHit(s, ev, tgt, base(s, sp, tl, fin.cp), { ...phys, pct: fin.pct, multi: exec });
      break;
    }
    case 'thousand_cuts':
    case 'ghostblade_rush': {
      let any = false;
      for (let i = 0; i < sp.hits; i++) {
        const t = f.enemies[tgt].alive ? tgt : defaultTarget(s);
        if (t === null || f.over) break;
        const res = pHit(s, ev, t, sp.gjFrac * gjAmount(s), phys);
        if (res && res.hit) any = true;
      }
      if (any) addCp(s, sp.cp);
      break;
    }
    case 'rupture_venom': {
      const pct = sp.perPoison * poisonStacks(e);
      const fin = finisher(s, ev);
      pHit(s, ev, tgt, base(s, sp, tl, fin.cp), { ...phys, pct: fin.pct + pct });
      break;
    }
    case 'bloodprice_gambit': {
      const loss = Math.min(p.hp - 1, rnd(sp.hpCost * p.hp));
      if (loss > 0) { p.hp -= loss; ev.push({ t: 'damage', src: 'player', dst: 'player', amount: loss, hpLost: loss, absorbed: 0, spell: id }); }
      addCp(s, sp.cpGain);
      gainResource(s, ev, sp.energy);
      break;
    }
    // ---- Mage ----
    case 'ember_bolt':
    case 'pyre_comet': {
      const critBonus = id === 'pyre_comet' && hasSt(e.st, 'BURN') ? sp.critVsBurn : 0;
      // R5-2b B2 Thawfire (draft; Finer Training, s.meta.lesson): Ember Bolt on a Chilled or Frozen target deals
      // LESSON_MAGE_THAW more and, if it hits, ends the Chill and the freeze (event `lesson` thawfire)
      // R6-2 (D201, draft): with the rotation every demo Mage has Thawfire at THAW_BASE (event `thaw`); Finer Training's is LESSON_MAGE_THAW
      const lesson = !!(s.meta && s.meta.lesson);
      const thaw = id === 'ember_bolt' && (lesson || rotationDemo(s)) && (hasSt(e.st, 'CHILLED') || hasSt(e.st, 'FROZEN'));
      const thawPct = lesson ? LESSON_MAGE_THAW : THAW_BASE;
      const res = pHit(s, ev, tgt, base(s, sp, tl), { school: 'fire', spell: id, isSpell: true, critBonus, ...(thaw ? { multi: 1 + thawPct } : {}) });
      if (thaw && res && res.hit && f.enemies[tgt].alive) {
        removeStatus(s, ev, tgt, 'CHILLED');
        removeStatus(s, ev, tgt, 'FROZEN');
        ev.push(lesson ? { t: 'lesson', id: 'thawfire', u: tgt } : { t: 'thaw', u: tgt, pct: thawPct });
      }
      break;
    }
    case 'frost_lance': {
      const res = pHit(s, ev, tgt, base(s, sp, tl), { school: 'frost', spell: id, isSpell: true, pct: tr(s, 'm_b1') * TALENT.m_b1.pct });
      if (res && res.hit && f.enemies[tgt].alive) addStatus(s, ev, tgt, { id: 'CHILLED', dur: sp.chill, value: chillValue(s) });
      break;
    }
    case 'arcane_ward': {
      const amt = wardAmount(s, id, tl);
      addStatus(s, ev, 'player', { id: 'WARD', dur: sp.rounds, amount: amt, lattice: tr(s, 'm_b7') > 0, src: id });
      break;
    }
    case 'rime_burst':
      for (const x of livingEnemies(s)) {
        if (f.over) break;
        const res = pHit(s, ev, x.idx, base(s, sp, tl), { school: 'frost', spell: id, isSpell: true });
        if (res && res.hit && x.alive) control(s, ev, x.idx, 'FROZEN', sp.freeze, id);
      }
      break;
    case 'living_flame':
      applyDot(s, ev, tgt, 'BURN', 'living_flame', sp.dot.rounds + tr(s, 'm_a3') * TALENT.m_a3.rounds, base(s, sp.dot, tl), tr(s, 'm_a3') * TALENT.m_a3.pct);
      break;
    case 'spellsnap': {
      const res = pHit(s, ev, tgt, base(s, sp, tl), { school: 'arcane', spell: id, isSpell: true });
      if (res && res.hit && f.enemies[tgt].alive) {
        const ok = interrupt(s, ev, tgt, id);
        addStatus(s, ev, tgt, { id: 'SILENCED', dur: sp.silence });
        if (ok && tr(s, 'm_c5')) p.mana = Math.min(d.maxMana, p.mana + rnd(tr(s, 'm_c5') * TALENT.m_c5.manaPct * d.maxMana));
      }
      break;
    }
    case 'hexbind':
      control(s, ev, tgt, 'HEXED', sp.hex, id);
      break;
    case 'cinder_storm': {
      const wf = tr(s, 'm_a7');
      for (const x of livingEnemies(s)) {
        if (f.over) break;
        const res = pHit(s, ev, x.idx, base(s, sp, tl), { school: 'fire', spell: id, isSpell: true });
        if (wf && res && res.hit && x.alive && knowsSpell(s, 'living_flame')) {
          const lf = SPELL.living_flame;
          applyDot(s, ev, x.idx, 'BURN', 'living_flame', lf.dot.rounds + tr(s, 'm_a3') * TALENT.m_a3.rounds,
            base(s, lf.dot, spellTl(s, 'living_flame')) * wf * TALENT.m_a7.strength, tr(s, 'm_a3') * TALENT.m_a3.pct);
        }
      }
      break;
    }
    case 'mana_siphon':
    case 'hourglass_reversal': {
      if (id === 'hourglass_reversal') {
        for (const k of Object.keys(f.p.cds)) if (k !== id) delete f.p.cds[k];
      }
      const gain = Math.min(d.maxMana - p.mana, rnd(sp.manaPct * d.maxMana));
      p.mana += gain;
      if (gain > 0) ev.push({ t: 'mana', amount: gain, spell: id }); // like heal: no event of 0
      break;
    }
    case 'glacial_tomb':
      addStatus(s, ev, 'player', { id: 'IMMUNE', dur: sp.rounds });
      f.p.skip = true;
      dispersal(s, ev, 'player');
      healUnit(s, ev, 'player', rnd((tr(s, 'm_b8') ? TALENT.m_b8.healPct : sp.healPct) * d.maxHp), id);
      break;
    case 'starlance_barrage':
      for (let i = 0; i < sp.hits; i++) {
        const t = f.enemies[tgt].alive ? tgt : defaultTarget(s);
        if (t === null || f.over) break;
        pHit(s, ev, t, base(s, sp, tl), { school: 'arcane', spell: id, isSpell: true, pct: tr(s, 'm_c6') * TALENT.m_c6.pct });
      }
      break;
    case 'conflagrant_core':
      addStatus(s, ev, 'player', { id: 'CONFLAGRANT', dur: sp.rounds, value: sp.critBonus });
      break;
    case 'glacier_spike': {
      const multi = hasSt(e.st, 'CHILLED') || hasSt(e.st, 'FROZEN') ? sp.vsChillMult : 1;
      pHit(s, ev, tgt, base(s, sp, tl), { school: 'frost', spell: id, isSpell: true, multi });
      break;
    }
    case 'chrono_sigil':
      if (e.intent) {
        e.intent.skipped = true;
        ev.push({ t: 'skip', u: tgt, by: id });
      }
      break;
    case 'mirrorshade':
      addStatus(s, ev, 'player', { id: 'MIRROR', dur: sp.rounds, value: sp.chance });
      break;
    // ---- Hunter ----
    case 'keen_shot':
    case 'heartseeker_shot': {
      const pct = id === 'keen_shot' ? tr(s, 'h_b1') * TALENT.h_b1.pct : 0;
      const critBonus = id === 'heartseeker_shot' && hpFrac(e) < sp.critBelow ? sp.critBonus : 0;
      pHit(s, ev, tgt, base(s, sp, tl), { ...phys, pct, critBonus });
      // D169 (draft): Lost Technique I's passive, up to KEEN_RICOCHET.targets other living enemies for KEEN_RICOCHET.frac
      if (id === KEEN_RICOCHET.spell && keenRicochet(s)) {
        let n = 0;
        for (const x of livingEnemies(s)) {
          if (n >= KEEN_RICOCHET.targets || f.over) break;
          if (x.idx === tgt) continue;
          pHit(s, ev, x.idx, base(s, sp, tl), { ...phys, pct, multi: KEEN_RICOCHET.frac });
          n++;
        }
      }
      break;
    }
    case 'barbed_arrow':
      applyDot(s, ev, tgt, 'BLEED', 'barbed_arrow', sp.dot.rounds, base(s, sp.dot, tl), tr(s, 'h_c2') * TALENT.h_c2.pct,
        tr(s, 'h_c6') ? { maxStacks: 1 + tr(s, 'h_c6') * TALENT.h_c6.stacks } : {});
      break;
    case 'mark_prey':
      addStatus(s, ev, tgt, { id: 'MARKED', dur: sp.rounds, value: sp.marked + tr(s, 'h_b5') * TALENT.h_b5.marked });
      break;
    case 'mend_companion': {
      const pet = p.pet;
      let amt;
      if (!pet.alive) {
        pet.alive = true;
        pet.hp = Math.max(1, rnd(sp.revivePct * d.petMaxHp));
        amt = pet.hp;
        ev.push({ t: 'petRevive', hp: pet.hp, spell: id });
      } else {
        amt = rnd(base(s, sp.heal, tl));
        healUnit(s, ev, 'pet', amt, id);
      }
      if (tr(s, 'h_a3')) healUnit(s, ev, 'player', rnd(tr(s, 'h_a3') * TALENT.h_a3.share * amt), id);
      break;
    }
    case 'muzzle_shot': {
      const res = pHit(s, ev, tgt, base(s, sp, tl), phys);
      if (res && res.hit && f.enemies[tgt].alive) {
        interrupt(s, ev, tgt, id);
        addStatus(s, ev, tgt, { id: 'SILENCED', dur: sp.silence });
        if (tr(s, 'h_b8') && !f.enemies[tgt].ccImmune) control(s, ev, tgt, 'STUN', TALENT.h_b8.stun, id);
      }
      break;
    }
    case 'snare_trap': {
      const trap = tr(s, 'h_c3');
      if (trap) {
        const T = TALENT.h_c3;
        pHit(s, ev, tgt, (T.b + T.l * tl + T.p * d.power) * trap, phys);
      }
      if (!f.over && f.enemies[tgt].alive) control(s, ev, tgt, 'STUN', sp.stun, id);
      if (tr(s, 'h_c7')) {
        const T = TALENT.h_c7;
        for (const x of livingEnemies(s)) applyDot(s, ev, x.idx, 'BURN', 'fire_snare', T.rounds, T.b + T.l * tl + T.p * d.power, 0);
      }
      break;
    }
    case 'field_dressing': {
      const m = 1 + tr(s, 'h_c4') * TALENT.h_c4.pct;
      healUnit(s, ev, 'player', rnd(sp.healPct * d.maxHp * m), id);
      addStatus(s, ev, 'player', { id: 'HOT', dur: sp.rounds, amount: rnd(sp.hotPct * d.maxHp * m), src: id });
      break;
    }
    case 'volley_rain':
      for (const x of livingEnemies(s)) {
        if (f.over) break;
        pHit(s, ev, x.idx, base(s, sp, tl), { ...phys, pct: tr(s, 'h_b6') * TALENT.h_b6.pct });
      }
      break;
    case 'feign_stillness':
      dispersal(s, ev, 'player');
      if (petAlive(s)) addStatus(s, ev, 'player', { id: 'FEIGN', dur: sp.rounds });
      else gainStealth(s, ev, true);
      break;
    case 'savage_order':
      damage(s, ev, 'pet', tgt, { base: base(s, sp, tl), school: 'phys', spell: id, pct: tr(s, 'h_a7') * TALENT.h_a7.pct });
      break;
    case 'rapid_volley':
      addStatus(s, ev, 'player', { id: 'RAPID', dur: sp.rounds, value: sp.dmgPct + tr(s, 'h_b7') * TALENT.h_b7.pct, focus: sp.focusRegenPct });
      break;
    case 'wild_communion':
      addStatus(s, ev, 'player', { id: 'COMMUNION', dur: sp.rounds, value: sp.petDmgPct });
      addStatus(s, ev, 'pet', { id: 'TAUNT', dur: sp.rounds });
      break;
    case 'starfall_arrow': {
      const res = pHit(s, ev, tgt, base(s, sp, tl), phys);
      if (res && res.killed) gainResource(s, ev, sp.refundOnKill);
      break;
    }
    case 'deadfall_trap':
      for (const x of livingEnemies(s)) {
        if (f.over) break;
        const res = pHit(s, ev, x.idx, base(s, sp, tl), phys);
        if (res && res.hit && x.alive) control(s, ev, x.idx, 'STUN', sp.stun, id);
      }
      break;
    case 'ricochet_bolt': {
      pHit(s, ev, tgt, base(s, sp, tl), phys);
      let n = 0;
      for (const x of livingEnemies(s)) {
        if (n >= sp.bounces || f.over) break;
        if (x.idx === tgt) continue;
        pHit(s, ev, x.idx, base(s, sp, tl), { ...phys, multi: sp.bounceFrac });
        n++;
      }
      break;
    }
    case 'beastcall_horn': {
      const pet = p.pet;
      if (!pet.alive) { pet.alive = true; ev.push({ t: 'petRevive', hp: d.petMaxHp, spell: id }); }
      pet.hp = d.petMaxHp;
      addStatus(s, ev, 'pet', { id: 'TAUNT', dur: sp.taunt });
      break;
    }
    default:
      throw new Error(`no handler for spell ${id}`);
  }
  f.p.gatherCrit = 0;
  if (gather) {
    gather.stacks -= 1;
    if (gather.stacks <= 0) removeStatus(s, ev, 'player', 'GATHER');
  }
  if (p.classId === 'mage' && tr(s, 'm_c3')) f.p.lucid = nextFloat(f.rng) < tr(s, 'm_c3') * TALENT.m_c3.chance;
}

/** Twin Fangs (r_a7): Strike and Gutting Jab may hit again for 50 % (one draw after a landed hit). */
export function twinFangs(s, ev, tgt, res, b, o) {
  const rank = tr(s, 'r_a7');
  const f = s.fight;
  if (!rank || !res || !res.hit || f.over) return;
  if (nextFloat(f.rng) < rank * TALENT.r_a7.chance && f.enemies[tgt].alive) pHit(s, ev, tgt, b * TALENT.r_a7.frac, o);
}

/**
 * The WARD a ward spell lays now (rules 7.6 Arcane Ward): its base at trained level tl × (1 + Warding Lattice and the other
 * ward talents' pct). The cast and every preview read this one number (R4-2: the tooltip and the lethal forecast's `saves`).
 */
export function wardAmount(s, id, tl = s.player.spells[id] ? spellTl(s, id) : s.player.level) {
  return rnd(base(s, SPELL[id].ward, tl) * (1 + tr(s, 'm_b7') * TALENT.m_b7.pct + tr(s, 'm_c4') * TALENT.m_c4.pct));
}

/** Base amount of a spell for tooltips (before level, target, crit and variance modifiers). */
export function spellAmount(s, id) {
  const sp = SPELL[id];
  const tl = s.player.spells[id] ? spellTl(s, id) : s.player.level;
  const cp = s.fight ? Math.max(1, s.fight.p.cp) : 1;
  if (sp.dot) return { kind: 'dot', perTick: rnd(base(s, sp.dot, tl, cp)), rounds: sp.dot.rounds, school: sp.dot.status === 'BURN' ? 'fire' : 'phys' };
  if (sp.ward) return { kind: 'ward', amount: wardAmount(s, id, tl), rounds: sp.rounds }; // R4-2: the talents' pct as the cast
  if (sp.heal) return { kind: 'heal', amount: rnd(base(s, sp.heal, tl)) };
  if (sp.healPct) return { kind: 'heal', amount: rnd(sp.healPct * s.player.d.maxHp) };
  if (sp.gjFrac) return { kind: 'damage', amount: rnd(sp.gjFrac * gjAmount(s)), hits: sp.hits, school: 'phys' };
  if (sp.school && (sp.b || sp.p || sp.w)) {
    const a = { kind: 'damage', amount: rnd(base(s, sp, tl, cp)), hits: sp.hits || 1, school: sp.school, perCp: !!sp.perCp };
    // D150 (wrong-text list): a finisher's amount is its total at `cp` combo points (the fight's, at least 1), not per point
    if (sp.perCp) a.cp = cp;
    // Ricochet Bolt: the target takes `amount`, then up to `bounces` other enemies take bounceFrac of it.
    if (sp.bounces) Object.assign(a, { bounces: sp.bounces, bounceFrac: sp.bounceFrac, bounceAmount: rnd(base(s, sp, tl, cp) * sp.bounceFrac) });
    // D169 (draft): Keen Shot with Lost Technique I's passive carries the same fields (KEEN_RICOCHET)
    else if (id === KEEN_RICOCHET.spell && keenRicochet(s)) Object.assign(a, { bounces: KEEN_RICOCHET.targets, bounceFrac: KEEN_RICOCHET.frac, bounceAmount: rnd(base(s, sp, tl, cp) * KEEN_RICOCHET.frac) });
    return a;
  }
  return null;
}

/** FLEE success chance now (rules 7.8). */
export function fleeChance(s) {
  const f = s.fight;
  if (!f || !f.canFlee) return 0;
  if (hasSt(f.p.st, 'STEALTH')) return 1;
  return Math.max(0, FLEE_BASE - FLEE_PER_EXTRA_ENEMY * (livingEnemies(s).length - 1));
}

// ---------------- Items ----------------
/**
 * What one use of consumable `id` restores now (rules 8.6), before the cap at max HP and max mana: heal =
 * round(heal × max HP × (1 + UNIQUE_POTION_PCT × potion uniques) × mult), mana = round(mana × max mana × mult); 0 when it
 * restores none. mult: FREE_POTION_MULT for Packed Satchel's free potion (rules 7.5, M2b v8, D77), else 1 (then the
 * numbers are exactly the normal ones). useItem and the API's potionInfo (rules.js) read it.
 */
export function itemAmount(s, id, free = false) {
  const c = CONSUMABLE[id];
  const p = s.player;
  const mult = free ? FREE_POTION_MULT : 1;
  return {
    mult,
    heal: c.heal ? rnd(c.heal * p.d.maxHp * (1 + UNIQUE_POTION_PCT * hasEffect(s, 'potion')) * mult) : 0,
    mana: c.mana && p.d.maxMana ? rnd(c.mana * p.d.maxMana * mult) : 0,
  };
}

function useItem(s, ev, id, free, tgt = null) {
  const f = s.fight;
  const p = s.player;
  const c = CONSUMABLE[id];
  // R5-2b B1 (draft): Stillchime is rung, not used up (ringChime)
  if (c.chime) { ev.push({ t: 'action', kind: 'item', item: id, target: tgt }); ringChime(s, ev, tgt); return; }
  takeConsumable(s, id, 1);
  const amt = itemAmount(s, id, free);
  // free: Packed Satchel's free potion (rules 7.5, M2b v6): the event says so, the round goes on (combat.js); M2b v8: it
  // restores FREE_POTION_MULT × its normal amount, and the event carries that `mult`
  ev.push(free ? { t: 'action', kind: 'item', item: id, free: true, mult: amt.mult } : { t: 'action', kind: 'item', item: id });
  if (c.potion) {
    f.p.potionReady = f.round + POTION_CD;
    s.stats.potionsUsed += 1;
  }
  if (c.heal) healUnit(s, ev, 'player', amt.heal, id);
  if (c.mana && p.d.maxMana) {
    const gain = Math.min(p.d.maxMana - p.mana, amt.mana);
    p.mana += gain;
    if (gain > 0) ev.push({ t: 'mana', amount: gain, spell: id });
  }
  if (c.dispersal) dispersal(s, ev, 'player');
  if (c.sparkBase !== undefined) {
    for (const x of livingEnemies(s)) {
      if (f.over) break;
      damage(s, ev, 'player', x.idx, { base: c.sparkBase + c.sparkPerLevel * p.level, school: 'magic', spell: id });
    }
  }
}

export function itemUsableInCombat(s, id) {
  const c = CONSUMABLE[id];
  if (!c || !(c.use === 'any' || c.use === 'combat')) return false;
  if (c.chime) return countConsumable(s, id) > 0 && !chimeError(s, null); // R5-2b B1: a charge and a wind-up to stop
  if (countConsumable(s, id) < 1) return false;
  if (c.potion && s.fight.p.potionReady > s.fight.round) return false;
  if (c.mana && !s.player.d.maxMana) return false;
  return true;
}

// ---------------- Stillchime (R5-2b B1, design-2026-12-02-r5.md 3, D188, draft; the demo hall, GATES.hallDemo) ----------------
/**
 * The wind-up Stillchime would stop on enemy e now: its now-entry this round when that is a wind-up not yet played or
 * stopped ({ u, now: true, turn, round, name }), else the first wind-up of its track after it that nothing is predicted to
 * stop (no `hushed`, no sure cancel) ({ now: false, ... }); null for none, a dead enemy or the end boss.
 */
function chimeWindup(s, e) {
  const f = s.fight;
  if (!e || !e.alive || e.kind === 'boss' || !e.track) return null;
  const T = turnOf(f, e);
  const it = e.intent;
  if (it && it.windup && it.turn === T && !it.interrupted && !it.cancelled && !it.skipped) return { u: e.idx, now: true, turn: T, round: f.round, name: it.name };
  const x = e.track.find((y) => y.windup && y.turn > T && !y.hushed && !(y.cancel && y.cancel.stagger && !y.cancel.breaks));
  return x ? { u: e.idx, now: false, turn: x.turn, round: e.turn0 + x.turn - 1, name: x.name } : null;
}
/**
 * The wind-up a ring of Stillchime at `tgt` stops (chimeWindup of that enemy), or with tgt null the one that comes first
 * (ties: the current target, then the lowest index); null when none.
 */
export function chimeTarget(s, tgt = null) {
  const f = s.fight;
  if (!f) return null;
  if (tgt !== null && tgt !== undefined) return chimeWindup(s, f.enemies[tgt]);
  let best = null;
  for (const e of f.enemies) {
    const w = chimeWindup(s, e);
    if (w && (!best || w.round < best.round || (w.round === best.round && w.u === f.p.target && best.u !== f.p.target))) best = w;
  }
  return best;
}
/** Why Stillchime cannot be rung at `tgt` now (no charge left this zone, not a living enemy, no wind-up to stop), or null. */
export function chimeError(s, tgt = null) {
  if (!(s.player.hush > 0)) return 'Stillchime has rung in this zone; it rings again in the next';
  if (tgt !== null && tgt !== undefined && !(Number.isInteger(tgt) && s.fight.enemies[tgt] && s.fight.enemies[tgt].alive)) return 'target must be a living enemy';
  return chimeTarget(s, tgt) ? null : 'no wind-up to stop';
}
/**
 * Ring Stillchime (USE_ITEM on its slot, validated by the caller): one charge (state player.hush), event `chime` { u, turn,
 * round, name, now, left }; the wind-up is stopped as an interrupt that works on any enemy: now (interrupt, `by` hushbell:
 * OFF_BALANCE and STAGGERED as any), or later: its track entry is `hushed` and its cancel predicted, so it is cancelled at
 * its turn's start (track.js nowIntent: answered, why 'hush').
 */
function ringChime(s, ev, tgt) {
  const f = s.fight;
  const p = s.player;
  const w = chimeTarget(s, tgt);
  p.hush -= 1;
  ev.push({ t: 'chime', u: w.u, turn: w.turn, round: w.round, name: w.name, now: w.now, left: p.hush });
  if (w.now) { interrupt(s, ev, w.u, 'hushbell'); return; }
  const x = f.enemies[w.u].track.find((y) => y.turn === w.turn);
  x.hushed = true;
  x.cancel = { by: 'HUSH', offBalance: !!(x.cast || x.heavy), stagger: true, breaks: false, done: false };
}

// ---------------- Player action dispatcher ----------------
/**
 * Does a PASS now keep STEALTH (rules 7.4, M2b v14 row 1 (b), D111)? Yes while every living enemy is SAPPED and the
 * switch GATES.passStealth is on: the Rogue waits for Sap to cancel a wind-up and still opens from STEALTH.
 */
export const passKeepsStealth = (s) => GATES.passStealth && !!s.fight && allSapped(s);

/**
 * Resolve the player's action for the round (validated by the caller). free: the action is Packed Satchel's free potion
 * (rules 7.5, M2b v6; combat.js resolveRound): resolved exactly the same, its item event carries `free: true`.
 */
export function playerAction(s, ev, a, free = false) {
  const f = s.fight;
  const p = s.player;
  if (f.p.skip) {
    f.p.skip = false;
    f.p.momentum = 0;
    ev.push({ t: 'action', kind: 'skip' });
    return;
  }
  const wasStealthed = hasSt(f.p.st, 'STEALTH');
  const opener = a.type === 'CAST' && isOpener(a.spellId);
  // Openers keep STEALTH (rules 7.4); so do Sap and Premeditate (rules 7.10), and (M2b v14, D111) a PASS while every
  // living enemy is SAPPED. Any other action removes it.
  const keep = (opener && !EA.OPENER_BREAKS_STEALTH) || (a.type === 'ENGAGE' && keepsStealth(a.option))
    || (a.type === 'PASS' && passKeepsStealth(s));
  if (wasStealthed && !keep) removeStatus(s, ev, 'player', 'STEALTH');
  f.p.niBonus = (wasStealthed || f.p.stealthPrev) ? tr(s, 'r_b8') * TALENT.r_b8.pct : 0;
  f.p.stealthPrev = wasStealthed;
  // A Pre-cast is a cast for Arcane Momentum (rules 6.2).
  const castId = a.type === 'CAST' ? a.spellId : a.type === 'ENGAGE' && a.option === 'precast' ? a.spellId : null;
  const damagingSpell = castId !== null && isDamaging(castId);
  f.p.momBonus = damagingSpell ? f.p.momentum * tr(s, 'm_c8') * TALENT.m_c8.pct : 0;
  f.p.momentum = damagingSpell ? Math.min(TALENT.m_c8.maxStacks, f.p.momentum + 1) : 0;
  if (a.type === 'ATTACK') {
    const bas = CLASS[p.classId].basic;
    const d = p.d;
    f.p.target = a.target;
    ev.push({ t: 'action', kind: 'attack', spell: bas.id, target: a.target });
    const b = bas.b + bas.l * p.level + bas.p * d.power + bas.w * d.wd;
    const res = pHit(s, ev, a.target, b, { school: bas.school, spell: bas.id, isSpell: false });
    if (p.classId === 'rogue') twinFangs(s, ev, a.target, res, b, { school: bas.school, spell: bas.id, isSpell: false });
  } else if (a.type === 'CAST') {
    cast(s, ev, a.spellId, a.target);
  } else if (a.type === 'ENGAGE') {
    engageAction(s, ev, a);
  } else if (a.type === 'USE_ITEM') {
    useItem(s, ev, p.itemBar[a.slot], free, a.target === undefined ? null : a.target);
  } else if (a.type === 'PASS') {
    ev.push({ t: 'action', kind: 'pass' });
  } else if (a.type === 'FLEE') {
    const living = livingEnemies(s).length;
    const chance = wasStealthed ? 1 : FLEE_BASE - FLEE_PER_EXTRA_ENEMY * (living - 1);
    const r = nextFloat(f.rng);
    const ok = r < chance;
    ev.push({ t: 'action', kind: 'flee', success: ok });
    if (ok) f.over = 'fled';
  }
}

/** Pet acts after the hunter (rules 5.5): basic attack on the hunter's current target. */
export function petAction(s, ev) {
  const f = s.fight;
  const p = s.player;
  if (!p.pet || !p.pet.alive) return;
  const pet = PET[p.pet.id];
  let tgt = f.p.target;
  if (tgt === null || !f.enemies[tgt] || !f.enemies[tgt].alive) tgt = defaultTarget(s);
  if (tgt === null) return;
  f.pet.actions += 1;
  ev.push({ t: 'petAction', target: tgt });
  damage(s, ev, 'pet', tgt, { base: p.d.petDmg, school: 'phys', spell: 'pet' });
  if (pet.doubleEvery && f.pet.actions % pet.doubleEvery === 0 && !f.over) {
    const t2 = f.enemies[tgt].alive ? tgt : defaultTarget(s);
    if (t2 !== null) damage(s, ev, 'pet', t2, { base: p.d.petDmg, school: 'phys', spell: 'pet' });
  }
  if (pet.cleave && !f.over) {
    const other = f.enemies.find((e) => e.alive && e.idx !== tgt);
    if (other) damage(s, ev, 'pet', other.idx, { base: p.d.petDmg, school: 'phys', spell: 'pet' });
  }
}
