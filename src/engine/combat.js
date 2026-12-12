// Fight lifecycle and enemy actions (rules 7.1, 7.4, 7.6, 7.10, 7.12, 7.13). The intent track is in track.js, player
// actions in spells.js and engage.js, the end boss in boss.js. Combat v2.1 (rules 7.12): a played wind-up lands
// (EMPOWERED) or, a heavy one that cost the player 0 HP, is answered (STAGGERED).
// DoT preview (owner feedback 2026-11-11 08:11; engine-api.md 6.1): pendingTicks plays the end-of-round tick phase
// (tickPhase) on a copy of the state, without draws, so the UI can mark the HP that the ticks will take.
// Packed Satchel's free potion (rules 7.5, M2b v6): resolveRound plays it as the player's action and stops the round
// (M2b v8: at FREE_POTION_MULT strength, spells.js). Zone danger (rules 7.6) with the early factor EARLY_DMG_MULT (M2b v8)
// and, D147 (changes-m3-v1.md row 1, draft), zone 1's Z1_DMG_MULT up to Z1_DMG_MAX_LEVEL while GATES.z1Dmg is on.
// M2b v13 (D109; on by default since M2b v14, D113): a zone-1 rare's HP with RARE_HP_MULT_Z1 (GATES.rareHpMultZ1, rules
// 2.3); first meetings (s.met, GATES.firstMeetWindup, rules 7.12) are marked when a fight starts. M2b v14 (D111):
// allSapped, read by autoplay rule H and the PASS that keeps STEALTH. M3 guided run (m3-onboarding.md 2.3, D138;
// tutorial.js): a node fight of zone 1 carries its overlay role (`tut`) and its own wind-up marks (`windups`; D149: a
// marked enemy winds up on its turn ONB_WINDUP_TURN, `windupTurn`); a rescue ends the fight like a death (no flight or
// victory events; nodes.js moves the player back). Legacy (D154, legacy.md 2.2; a Legacy run): every template enemy deals
// × ZONE_TIER_DMG of its fight's zone (the Camp: zone 6's), on top of zone danger by its (power) level; the Brand at
// Oruvath's own level. R5-2 A and D (design-2026-12-02-r5.md 2 and 5, D188, draft; a demo run with GATES.dangerDemo):
// the fight's `danger` (the hero's and the pet's maximum health at its start for DEATHBLOW_FLOOR, and whether the
// Deathblow comes back, DEATHBLOW_REPEAT_HERO; track.js), the templates' `demoAbilities` (makeEnemy), and the profile's
// Deathblow mark only after a fight with a Deathblow (endFight; D1: a damaging signature).
// R5-2b C (design 4, D188, draft): the demo's finale fight (kind 'finale'): an enemy's `hpMult` and its starting STAGGERED stacks.
import {
  ARCHETYPE, VARIANT, ENEMY_HP_BASE, ENEMY_HP_PER_LEVEL, ENEMY_DMG_BASE, ENEMY_DMG_PER_LEVEL,
  ENEMY_ARMOR_PER_LEVEL, ENEMY_DODGE, PET, ENERGY_MAX, ENERGY_REGEN, FOCUS_MAX, FOCUS_REGEN,
  MANA_REGEN_ROUND_PCT, PET_REVIVE_PCT, TALENT, UNIQUE_WARD_PCT, BRAND_DMG, MIN_HIT_DAMAGE,
  ZONE_DANGER_FROM, ZONE_DANGER_STEP, DUNGEON_DANGER_FRAC, ENGAGE_DMG_COMP, OFFBAL_DURATION, CONSUMABLE,
  EARLY_DMG_MULT, EARLY_DMG_MAX_LEVEL, Z1_DMG_MULT, Z1_DMG_MAX_LEVEL, RARE_HP_MULT_Z1, GATES, ONB_WINDUP_TURN,
  DEATHBLOW_REPEAT_HERO, ABILITY_TEMPLATE, LEAD_ORDER, LEAD_HP_DEMO,
} from '../constants.js';
import { nextFloat, nextInt } from '../rng.js';
import { rnd, deepClone, cloneState } from './util.js';
import { tr, hasEffect } from './stats.js';
import {
  damage, snapshot, addStatus, findSt, hasSt, petAlive, healUnit, applyDamage, levelMod, gainStealth, gainOffBalance,
  answerWindup, landWindup, bossDmgFactor, presetStagger,
} from './damage.js';
import { bossIntent, bossAct, bossStartRound, bossEndOfRound, mirrorImage, bossTrackView } from './boss.js';
import { playerAction, petAction } from './spells.js';
import { zoneTierDmg, dangerDemo, fightsDemo } from './legacy.js';
import { templateAbilities } from './content.js';
import {
  isEngageRound, updateTracks, fillTrack, nowIntent, refreshTrack, controlOf, lowestHpAlly, wardOf, assignWard,
  isSingle, signatures,
} from './track.js';

// ---------------- Enemies ----------------
/**
 * Zone danger (rules 7.6): damage multiplier of an enemy made from an enemy template, by its level M and variant.
 * zd(M) = early(M) × (1 + ZONE_DANGER_STEP × max(0, M - ZONE_DANGER_FROM) / 10) (M2b v8: level 30 ×1.375, 60 ×2.5).
 * Dungeon trash and dungeon bosses ('trash', 'dboss') take DUNGEON_DANGER_FRAC of the bonus, early(M) × (1 +
 * DUNGEON_DANGER_FRAC × bonus) (M2 v4; M2b v8: level 60 ×1.75). early(M) = EARLY_DMG_MULT at M <= EARLY_DMG_MAX_LEVEL,
 * else 1 (M2b v8, D72: level 20 ×0.80); D147 (changes-m3-v1.md row 1, draft): × Z1_DMG_MULT at M <= Z1_DMG_MAX_LEVEL
 * while GATES.z1Dmg is on (zone 1's levels 1-10: 0.80 × 1.25 = 1). Every other variant (normal, elite, rare, shardspawn;
 * Camp waves and summoned adds are built as normal) takes zd(M). The end boss and the Dimming Shards (boss.js) are not
 * made here and keep their own constants.
 */
export function zoneDanger(level, variant = 'normal') {
  const bonus = (ZONE_DANGER_STEP * Math.max(0, level - ZONE_DANGER_FROM)) / 10;
  const z1 = GATES.z1Dmg && level <= Z1_DMG_MAX_LEVEL ? Z1_DMG_MULT : 1; // D147: zone 1's levels
  const early = level <= EARLY_DMG_MAX_LEVEL ? EARLY_DMG_MULT * z1 : 1;
  return early * (1 + (variant === 'trash' || variant === 'dboss' ? DUNGEON_DANGER_FRAC * bonus : bonus));
}

/**
 * The price of the engage round on template enemies (rules 7.10, combat v2): ENGAGE_DMG_COMP, except in the Rogue's
 * fights, whose enemies were already Unaware in round 1 before combat v2 (D48); its dungeon-boss fights pay it,
 * because it starts those without STEALTH (rules 5.3; D49). The fight kind is that of s.fight (set before enemies are
 * made). R5-2b C (draft): the demo's finale (kind 'finale', a dungeon boss variant fought without STEALTH) pays it as well.
 */
const engageComp = (s) => (s.player.classId === 'rogue' && !(s.fight && (s.fight.kind === 'dboss' || s.fight.kind === 'finale')) ? 1 : ENGAGE_DMG_COMP);

/**
 * Enemy from a template (rules 7.6): every quest, grind, elite, rare, dungeon, Camp, summoned and Signal enemy. No
 * draws. Damage includes zone danger and the engage-round price (engageComp; combat v2, D48). Combat v2
 * fields: turn0 (round of its turn 1; set by the caller), turn (current turn), track, acted (turns it has acted;
 * Bloodlust), ward (guardian), unscripted (summons and Signal adds play no opening script), noReward (Signal adds),
 * wasSapped (Sap landed on it this fight; autoplay's default target, D48).
 */
export function makeEnemy(s, idx, tid, level, variant) {
  const t = s.content.enemies[tid];
  const a = ARCHETYPE[t.archetype];
  const v = VARIANT[variant] || VARIANT.normal;
  // M2b v13 row 5 (D109, gated): a rare of zone 1 (both maps) with RARE_HP_MULT_Z1 while GATES.rareHpMultZ1 is on.
  const vHp = variant === 'rare' && GATES.rareHpMultZ1 && s.fight && s.fight.z === 1 ? RARE_HP_MULT_Z1 : v.hp;
  const hp = Math.max(1, rnd((ENEMY_HP_BASE + ENEMY_HP_PER_LEVEL * level) * a.hp * vHp * t.hpMult));
  return {
    idx, tid, name: t.name, kind: variant, arch: t.archetype, level, hp, maxHp: hp,
    dmg: (ENEMY_DMG_BASE + ENEMY_DMG_PER_LEVEL * level) * a.dmg * v.dmg * t.dmgMult * zoneDanger(level, variant) * engageComp(s)
      * (s.legacy && s.fight ? zoneTierDmg(s, s.fight.z) : 1),
    armor: ENEMY_ARMOR_PER_LEVEL * level * a.armor, dodge: ENEMY_DODGE + a.dodge,
    abilities: templateAbilities(t, dangerDemo(s)).slice(), cds: {}, st: [], intent: null, alive: true,
    elite: variant === 'elite' || variant === 'rare', boss: variant === 'dboss', ccImmune: variant === 'dboss',
    enraged: 0, summoned: false, shield: 0, asc: 0,
    turn0: 1, turn: 0, track: [], acted: 0, ward: null, unscripted: false, noReward: false, wasSapped: false,
  };
}

/**
 * An enemy joins mid-fight (template summon, Signal; rules 7.11): no opening script, its turn 1 is the next round,
 * its whole track is drawn at once; a guardian takes its ward now.
 */
function addEnemy(s, ev, tid, level, by, extra = {}) {
  const f = s.fight;
  const add = makeEnemy(s, f.enemies.length, tid, level, 'normal');
  Object.assign(add, { unscripted: true, turn0: f.round + 1 }, extra);
  f.enemies.push(add);
  if (add.arch === 'guardian') assignWard(f, add);
  ev.push({ t: 'summon', u: add.idx, name: add.name, hp: add.hp, by, ...(extra.noReward ? { signal: true } : {}) });
  fillTrack(s, add);
  return add;
}

function summonAdds(s, ev, e, count) {
  const f = s.fight;
  const pool = f.addPool;
  for (let i = 0; i < count; i++) addEnemy(s, ev, pool[nextInt(f.rng, pool.length)], f.addLevel, e.idx);
}

/**
 * Signal (rules 7.12, combat v2): at the end of the round SIGNAL_ADDS normal enemies join, each drawn from the
 * encounter's add pool (1 draw), at the skulker's level, with no XP or loot.
 */
function resolveSignal(s, ev) {
  const f = s.fight;
  const sig = f.signalPending;
  f.signalPending = null;
  if (!sig || f.over || !f.addPool.length) return;
  for (let i = 0; i < sig.adds; i++) addEnemy(s, ev, f.addPool[nextInt(f.rng, f.addPool.length)], sig.level, sig.by, { noReward: true });
}

function retarget(s, tgt, single) {
  const f = s.fight;
  if (single && petAlive(s) && (hasSt(f.pet.st, 'TAUNT') || hasSt(f.p.st, 'FEIGN'))) return 'pet';
  if (tgt === 'pet' && !petAlive(s)) return 'player';
  return tgt;
}

/**
 * Perform a normal enemy's intent (rules 7.1 step 4). Returns true if it acted. A wind-up (rules 7.12, combat v2.1)
 * lands when the player or the pet lost HP to its hit or rend, and whenever a cleave, curse, self_heal or self_shield
 * is played; a heavy one that cost the player 0 HP (7.13 (3)) is answered instead; any other outcome is neither.
 */
function enemyAct(s, ev, e) {
  const f = s.fight;
  const it = e.intent;
  if (!it || it.kind === 'none') return false;
  if (controlOf(e.st)) return false;
  if (it.interrupted || it.skipped || it.cancelled) return false;
  if (it.cd) e.cds[it.id] = f.round + it.cd;
  const single = isSingle(it.kind);
  ev.push({ t: 'enemyAction', u: e.idx, id: it.id, name: it.name });
  if (it.kind === 'hit' || it.kind === 'rend') {
    // A heavy action that costs the player 0 HP leaves the enemy OFF_BALANCE (rules 7.13): every hit missed, was
    // dodged or absorbed (WARD, IMMUNE, image, Death's Sidestep), or went to the pet because of TAUNT or feign.
    let avoided = true;
    let lost = false; // the player or the pet lost HP to it (a wind-up lands, rules 7.12)
    for (let h = 0; h < it.hits; h++) {
      if (f.over || !e.alive) return true;
      const redirect = single && petAlive(s) && (hasSt(f.pet.st, 'TAUNT') || hasSt(f.p.st, 'FEIGN'));
      const tgt = retarget(s, it.target, single);
      if (tgt === 'player' && mirrorImage(s, ev)) continue;
      const res = damage(s, ev, e.idx, tgt, { base: it.pct * e.dmg, school: it.school, spell: it.id });
      if (tgt === 'player' ? res.hpLost > 0 : !redirect) avoided = false;
      if (res.hpLost > 0) lost = true;
      if (it.kind === 'rend' && res.hit && !f.over && (tgt === 'player' || petAlive(s))) {
        const tick = Math.max(MIN_HIT_DAMAGE, rnd(snapshot(s, e.idx, tgt, it.tickPct * e.dmg, {})));
        addStatus(s, ev, tgt, { id: 'BLEED', src: `${it.id}@${e.idx}`, by: e.idx, dur: it.rounds, full: it.rounds, tick, canCrit: false });
      }
    }
    if (it.heavy && avoided && e.alive && !f.over) gainOffBalance(s, ev, e.idx, OFFBAL_DURATION, 'avoided', it);
    if (it.heavy && avoided) answerWindup(s, ev, e.idx, it, 'avoided', null);
    else if (lost) landWindup(s, ev, e.idx, it);
  } else if (it.kind === 'cleave') {
    if (!mirrorImage(s, ev)) damage(s, ev, e.idx, 'player', { base: it.pct * e.dmg, school: it.school, spell: it.id });
    if (!f.over && petAlive(s)) damage(s, ev, e.idx, 'pet', { base: it.pct * e.dmg, school: it.school, spell: it.id });
    landWindup(s, ev, e.idx, it);
  } else if (it.kind === 'curse') {
    addStatus(s, ev, 'player', { id: 'CURSED', dur: it.rounds, by: e.idx });
    landWindup(s, ev, e.idx, it);
  } else if (it.kind === 'brace') {
    addStatus(s, ev, e.idx, { id: 'BRACE', dur: it.rounds, value: it.reduce });
  } else if (it.kind === 'shieldAlly') {
    // The guardian's ward (rules 7.12, combat v2).
    const w = wardOf(s, e);
    if (w !== null) addStatus(s, ev, w, { id: 'SHIELDED', dur: it.rounds, value: it.reduce });
  } else if (it.kind === 'heal') {
    const o = f.enemies[it.target] && f.enemies[it.target].alive ? f.enemies[it.target] : lowestHpAlly(s, e, true);
    if (o) healUnit(s, ev, o.idx, rnd(it.pct * o.maxHp), it.id);
  } else if (it.kind === 'bolster') {
    // Bolster (rules 7.12, combat v2): the lowest-HP ally (self included) gains an enemy shield.
    const o = f.enemies[it.target] && f.enemies[it.target].alive ? f.enemies[it.target] : lowestHpAlly(s, e, true);
    if (o) {
      o.shield = Math.max(o.shield, rnd(it.pct * o.maxHp));
      ev.push({ t: 'shield', u: o.idx, amount: o.shield, by: e.idx, spell: it.id });
    }
  } else if (it.kind === 'signal') {
    // Signal (rules 7.12, combat v2): the reinforcement joins at the end of the round; once per fight.
    if (!f.signalled) {
      f.signalled = true;
      f.signalPending = { by: e.idx, level: e.level, adds: it.adds };
      ev.push({ t: 'signal', u: e.idx, adds: it.adds });
    }
  } else if (it.kind === 'selfHeal') {
    healUnit(s, ev, e.idx, rnd(it.pct * e.maxHp), it.id);
    landWindup(s, ev, e.idx, it);
  } else if (it.kind === 'selfShield') {
    e.shield = Math.max(e.shield, rnd(it.pct * e.maxHp));
    ev.push({ t: 'shield', u: e.idx, amount: e.shield });
    landWindup(s, ev, e.idx, it);
  } else if (it.kind === 'summon') {
    e.summoned = true;
    summonAdds(s, ev, e, it.count);
  }
  return true;
}

function enemiesAct(s, ev) {
  const f = s.fight;
  for (let i = 0; i < f.enemies.length; i++) {
    if (f.over) return;
    const e = f.enemies[i];
    if (!e.alive || !e.intent) continue;
    // `acted` counts the turns an enemy acted (Bloodlust, rules 7.12).
    if (e.kind === 'boss') bossAct(s, ev, e);
    else {
      // R7-4c (draft): the lead's wind-up is played (landed, missed or stopped): killing the lead later no longer answers it
      const leadUp = e.lead && e.intent.windup && e.intent.firstMeet;
      if (enemyAct(s, ev, e)) e.acted += 1;
      if (leadUp) f.leadDone = true;
    }
  }
}

// ---------------- Targets ----------------
const PRIORITY = { mender: 0, caster: 1 };
/** HEXED or SAPPED: damage would break the control (rules 7.9 skips them as default targets, combat v2). */
export const breaksOnHit = (e) => hasSt(e.st, 'HEXED') || hasSt(e.st, 'SAPPED');
/**
 * Every living enemy is SAPPED (M2b v14, D111): autoplay rule H (rules 7.9) and the PASS that keeps STEALTH (rules 7.4)
 * read it. False when no enemy lives.
 */
export function allSapped(s) {
  const live = s.fight.enemies.filter((e) => e.alive);
  return live.length > 0 && live.every((e) => hasSt(e.st, 'SAPPED'));
}
/**
 * Default target (rules 7.9): living, non-HEXED, non-SAPPED, mender > caster > others, lowest HP, lowest index. An
 * enemy that was sapped this fight only when no other such enemy lives (D48: autoplay never switches back to it while
 * it fights another); HEXED or SAPPED enemies only when no other is left.
 */
const TARGET_TIERS = [(e) => !breaksOnHit(e) && !e.wasSapped, (e) => !breaksOnHit(e), () => true];
export function defaultTarget(s) {
  const f = s.fight;
  const rank = (e) => (e.arch in PRIORITY ? PRIORITY[e.arch] : 2);
  for (const ok of TARGET_TIERS) {
    let best = null;
    for (const e of f.enemies) {
      if (!e.alive || !ok(e)) continue;
      if (!best || rank(e) < rank(best) || (rank(e) === rank(best) && e.hp < best.hp)) best = e;
    }
    if (best) return best.idx;
  }
  return null;
}

// ---------------- Rounds ----------------
/**
 * Start of a round (rules 7.1 step 1, 7.11): pet TAUNT schedule, boss round start (Shards), then the intent tracks
 * (one entry per enemy, enemies in index order), then each living enemy's now-intent and what its track shows.
 */
export function beginRound(s, ev) {
  const f = s.fight;
  ev.push(isEngageRound(f) ? { t: 'round', n: f.round, engage: true } : { t: 'round', n: f.round });
  const pet = s.player.pet;
  if (pet && pet.alive && PET[pet.id].tauntEvery && (f.round - 1) % PET[pet.id].tauntEvery === 0) {
    addStatus(s, ev, 'pet', { id: 'TAUNT', dur: PET[pet.id].tauntRounds });
  }
  if (f.boss) bossStartRound(s, ev);
  updateTracks(s);
  for (const e of f.enemies) {
    if (!e.alive) { e.intent = null; continue; }
    if (e.kind === 'boss') {
      e.intent = bossIntent(s, e);
      bossTrackView(s, e);
    } else {
      nowIntent(s, ev, e);
      refreshTrack(s, e);
    }
    ev.push({ t: 'intent', u: e.idx, intent: deepClone(e.intent) });
  }
}

/**
 * One unit's DOT/HOT ticks (rules 7.1 step 5, 7.4). crits: undefined in play (a tick that can crit draws 1 number, rules
 * 7.2); 'never' or 'always' only for pendingTicks, which draws nothing and plays the ticks on a copy of the state.
 */
function tickUnit(s, ev, u, crits) {
  const f = s.fight;
  const st = u === 'player' ? f.p.st : u === 'pet' ? f.pet.st : f.enemies[u].st;
  for (const x of st.slice()) {
    if (f.over) return;
    if (u !== 'player' && u !== 'pet' && !f.enemies[u].alive) return;
    if (u === 'pet' && !petAlive(s)) return;
    if (x.id === 'BLEED' || x.id === 'BURN' || x.id === 'POISON') {
      let amt = x.tick * (x.stacks || 1);
      let crit = false;
      if (x.canCrit) {
        crit = crits === undefined ? nextFloat(f.rng) < s.player.d.crit : crits === 'always';
        if (crit) amt *= s.player.d.critMult;
      }
      const src = x.by !== undefined ? x.by : 'player';
      applyDamage(s, ev, src, u, Math.max(MIN_HIT_DAMAGE, rnd(amt)), { tick: true, crit, spell: x.src || x.id.toLowerCase(), school: x.id === 'BURN' ? 'fire' : 'phys' });
    } else if (x.id === 'BRAND' && u === 'player') {
      // rules 10.2: BRAND_DMG × stacks × BOSS_DMG_MULT × (1 + asc) × levelMod in the end-boss fight (M2b v6, D64)
      const asc = f.boss ? f.boss.asc : 0;
      const amt = rnd(BRAND_DMG * x.stacks * bossDmgFactor(s, asc) * levelMod(f.enemies[0].level, s.player.level)); // his level: BOSS_LEVEL, or Legacy's
      applyDamage(s, ev, 0, 'player', Math.max(MIN_HIT_DAMAGE, amt), { tick: true, spell: 'brand', school: 'magic' });
    } else if (x.id === 'HOT') {
      healUnit(s, ev, u, x.amount, x.src);
    } else if (x.id === 'EVASION' && u === 'player' && tr(s, 'r_b4')) {
      healUnit(s, ev, 'player', rnd(tr(s, 'r_b4') * TALENT.r_b4.healPct * s.player.d.maxHp), 'r_b4');
    }
  }
}

function decay(s, ev, u) {
  const st = u === 'player' ? s.fight.p.st : u === 'pet' ? s.fight.pet.st : s.fight.enemies[u].st;
  for (let i = st.length - 1; i >= 0; i--) {
    const x = st[i];
    if (x.dur === null || x.dur === undefined) continue;
    x.dur -= 1;
    if (x.dur <= 0) {
      st.splice(i, 1);
      ev.push({ t: 'status', u, id: x.id, on: false, src: x.src });
    }
  }
}

/**
 * The ticks of the end of a round (rules 7.1 step 5): the player first, then the pet, then the enemies in index order.
 * A death ends the fight at once (no later tick), and an enemy killed by a tick spreads Plague Heart before the later
 * enemies tick. crits: see tickUnit (undefined in play).
 */
export function tickPhase(s, ev, crits) {
  const f = s.fight;
  tickUnit(s, ev, 'player', crits);
  if (!f.over && s.player.pet) tickUnit(s, ev, 'pet', crits);
  for (let i = 0; i < f.enemies.length && !f.over; i++) if (f.enemies[i].alive) tickUnit(s, ev, i, crits);
}

/** End of round (rules 7.1 step 5): ticks (player side first, then enemies), durations, regen, boss, Signal. */
function endOfRound(s, ev) {
  const f = s.fight;
  const adrenal = findSt(f.p.st, 'ADRENAL');
  const rapid = findSt(f.p.st, 'RAPID');
  tickPhase(s, ev);
  if (f.over) return;
  decay(s, ev, 'player');
  if (s.player.pet) decay(s, ev, 'pet');
  for (let i = 0; i < f.enemies.length; i++) if (f.enemies[i].alive) decay(s, ev, i);
  const p = s.player;
  if (p.classId === 'rogue') f.p.energy = Math.min(ENERGY_MAX, f.p.energy + ENERGY_REGEN * (adrenal ? adrenal.value : 1));
  else if (p.classId === 'hunter') f.p.focus = Math.min(FOCUS_MAX, f.p.focus + rnd(FOCUS_REGEN * (1 + (rapid ? rapid.focus : 0))));
  else p.mana = Math.min(p.d.maxMana, p.mana + rnd(MANA_REGEN_ROUND_PCT * p.d.maxMana));
  if (f.boss) bossEndOfRound(s, ev);
  resolveSignal(s, ev);
}

/**
 * A round up to its end (rules 7.1 steps 2-4): the player's action, the pet, the enemies. resolveRound plays the rest;
 * the tests use it to stop a round right before its ticks (qa/engine/s15-dot-preview.test.mjs).
 */
export function roundActions(s, ev, action) {
  const f = s.fight;
  s.stats.rounds += 1;
  if (f.kind === 'boss') s.stats.bossRounds += 1;
  playerAction(s, ev, action);
  if (!f.over) petAction(s, ev);
  if (!f.over) enemiesAct(s, ev);
}

/**
 * Is this (legal) action Packed Satchel's free potion (rules 7.5, M2b v6, D66)? With the unlock, the fight's first
 * USE_ITEM of an item with the potion flag (Healing, Mana and Greater Healing Draught) while the player can act. Every
 * later potion of the fight, Purifying Tonic and Spark Flask cost the turn.
 */
export function isFreePotion(s, a) {
  const f = s.fight;
  if (!f || !f.p.freePotion || f.p.skip || !a || a.type !== 'USE_ITEM') return false;
  const id = s.player.itemBar[a.slot];
  return !!(id && CONSUMABLE[id] && CONSUMABLE[id].potion);
}

/**
 * Resolve one full round from the player's action (rules 7.1). Packed Satchel's free potion (rules 7.5, M2b v6) is
 * resolved as the player's action of the round (its effect, POTION_CD from this round, STEALTH removed, Arcane
 * Momentum reset) and the round stops there: no pet or enemy action, no end of round, the round and its counters stay;
 * the player acts again in the same round (the engage options stay legal in the engage round).
 */
export function resolveRound(s, ev, action) {
  const f = s.fight;
  if (isFreePotion(s, action)) {
    f.p.freePotion = false;
    playerAction(s, ev, action, true);
    return;
  }
  roundActions(s, ev, action);
  if (!f.over) endOfRound(s, ev);
  if (!f.over) {
    f.round += 1;
    beginRound(s, ev);
  }
}

// ---------------- DoT preview (owner feedback 2026-11-11 08:11; engine-api.md 6.1) ----------------
/** The tick phase played on a copy: per unit what it took, healed and whether it died. Draws nothing. */
function simulateTicks(s, crits) {
  const c = cloneState(s);
  const ev = [];
  tickPhase(c, ev, crits);
  const out = new Map();
  const rec = (u) => {
    if (!out.has(u)) out.set(u, { u, amount: 0, hpLost: 0, absorbed: 0, heal: 0, lethal: false, resurrect: null, ticks: [] });
    return out.get(u);
  };
  for (const e of ev) {
    if (e.t === 'damage') {
      const r = rec(e.dst);
      r.amount += e.amount; r.hpLost += e.hpLost; r.absorbed += e.absorbed || 0;
      r.ticks.push({ spell: e.spell, amount: e.amount, absorbed: e.absorbed || 0, crit: !!e.crit, ...(e.immune ? { immune: true } : {}), ...(e.sidestep ? { sidestep: true } : {}) });
    } else if (e.t === 'heal') rec(e.dst).heal += e.amount;
    else if (e.t === 'death') rec(e.u).lethal = true;
    else if (e.t === 'resurrect') Object.assign(rec('player'), { lethal: true, resurrect: e.source });
    else if (e.t === 'rescue') rec('player').lethal = true; // M3: a death the guided zone's rescue covers
  }
  const hpOf = (u) => (u === 'player' ? c.player.hp : u === 'pet' ? (c.player.pet && c.player.pet.alive ? c.player.pet.hp : 0) : c.fight.enemies[u].alive ? c.fight.enemies[u].hp : 0);
  for (const r of out.values()) r.hpAfter = hpOf(r.u);
  return out;
}

/** Does a DOT on a living unit tick with a possible crit (Hemorrhage Mastery, rules 6.1 r_c5)? */
function critTicks(s) {
  const f = s.fight;
  const lists = [f.p.st, f.pet.st, ...f.enemies.filter((e) => e.alive).map((e) => e.st)];
  return lists.some((st) => st.some((x) => x.canCrit && (x.id === 'BLEED' || x.id === 'BURN' || x.id === 'POISON')));
}

/**
 * What the ticks at the end of the current round (rules 7.1 step 5) will do if nothing else happens before them: the
 * damage each unit's active DOTs deal it (BLEED, BURN, POISON with their stacks, BRAND; no armor, rules 7.2), after
 * IMMUNE, WARD or a shield, Mindguard, the Shared Wounds share and Death's Sidestep, the HOT heals among them, and whether
 * the unit dies. Exact: the engine's own tick phase played on a copy of the state, in its order (a death ends the fight,
 * Plague Heart spreads before the later enemies tick). A tick that can crit is counted without the crit; `crit` gives the
 * same numbers with every such tick a crit. Draws nothing and reveals no draw. Not counted: what happens earlier in the
 * round (the player's action, the pet, the enemies' actions). null outside a fight.
 * Returns [{ u, hp, amount, hpLost, absorbed, heal, hpAfter, lethal, resurrect, ticks: [{ spell, amount, absorbed, crit }],
 * crit: null | { amount, hpLost, hpAfter, lethal, resurrect } }]: one entry per unit the phase touches, in tick order.
 */
export function pendingTicks(s) {
  const f = s.fight;
  if (!f || f.over) return null;
  const base = simulateTicks(s, 'never');
  const hi = critTicks(s) ? simulateTicks(s, 'always') : null;
  const hpNow = (u) => (u === 'player' ? s.player.hp : u === 'pet' ? s.player.pet.hp : f.enemies[u].hp);
  const order = (u) => (u === 'player' ? -2 : u === 'pet' ? -1 : u);
  const keys = [...new Set([...base.keys(), ...(hi ? hi.keys() : [])])].sort((a, b) => order(a) - order(b));
  const none = (u) => ({ u, amount: 0, hpLost: 0, absorbed: 0, heal: 0, lethal: false, resurrect: null, ticks: [], hpAfter: hpNow(u) });
  return keys.map((u) => {
    const b = base.get(u) || none(u);
    const x = hi ? hi.get(u) || none(u) : null;
    const differs = x && (x.amount !== b.amount || x.lethal !== b.lethal || x.hpAfter !== b.hpAfter);
    return { ...b, hp: hpNow(u), crit: differs ? { amount: x.amount, hpLost: x.hpLost, hpAfter: x.hpAfter, lethal: x.lethal, resurrect: x.resurrect } : null };
  });
}

// ---------------- Fight start and end ----------------
/**
 * Start a fight. spec: { kind, k, enemies: [{tid, level, variant}], addLevel, addPool, dropMult, noStealth?, canFlee,
 * rng (fight stream state), boss?, bossEnemy?, engage?, heat? (the node's entry heat state, rules 1.7.3; null for the
 * Camp, the boss and Dimmed encounters) }. Every fight but the end boss ('boss') has an engage round
 * (rules 7.10): enemies are Unaware in round 1 and their turn 1 is round 2 (`engage` overrides this; tests use it).
 * Guardians take their wards (7.12); the tracks are filled for turns 1..INTENT_TRACK_LEN (7.11).
 */
export function startFight(s, ev, spec) {
  const p = s.player;
  const f = {
    kind: spec.kind, k: spec.k, z: spec.z, round: 1, rng: spec.rng, enemies: [], over: null,
    canFlee: spec.canFlee, addLevel: spec.addLevel, addPool: spec.addPool || [], dropMult: spec.dropMult || 1,
    drops: [], boss: spec.boss || null, engage: spec.engage !== undefined ? !!spec.engage : spec.kind !== 'boss',
    heat: spec.heat || null, startCount: 0, signalled: false,
    signalPending: null,
    ...(spec.tut ? { tut: spec.tut } : {}), // M3: a scripted or site fight of the guided run (tutorial.js)
    // R5-2 A1-A2 (draft): a danger demo run's fight keeps the maximum health at its start (DEATHBLOW_FLOOR's reference) and
    // whether its Deathblows come back (hero at DEATHBLOW_REPEAT_HERO or above); track.js reads it
    ...(dangerDemo(s) ? { danger: { hp: p.d.maxHp, petHp: p.d.petMaxHp || 0, repeat: (p.heroLevel || 1) >= DEATHBLOW_REPEAT_HERO } } : {}),
    p: {
      st: [], cds: {}, cp: 0, energy: ENERGY_MAX, energyMax: ENERGY_MAX, focus: FOCUS_MAX, focusMax: FOCUS_MAX,
      potionReady: 0, skip: false, target: null, stealthPrev: false, niBonus: 0, momentum: 0, momBonus: 0,
      lucid: false, sidestepUsed: false, riposte: false, firstFinisher: false, gatherCrit: 0,
      freePotion: !!(s.meta && s.meta.satchel), // Packed Satchel (rules 7.5, M2b v6): this fight's free potion is unused
    },
    pet: { st: [], actions: 0 },
  };
  s.fight = f;
  if (spec.bossEnemy) f.enemies.push(spec.bossEnemy);
  for (const en of spec.enemies || []) {
    const e = makeEnemy(s, f.enemies.length, en.tid, en.level, en.variant);
    // R5-2b C (draft): an enemy of the spec with `hpMult` (the demo's finale boss, FINALE_HP_MULT) has its HP × it
    if (en.hpMult) { e.hp = Math.max(1, rnd(e.hp * en.hpMult)); e.maxHp = e.hp; }
    if (en.xpAs) e.xpAs = en.xpAs; // R5-2c (draft): the finale boss's kill XP as another kind's (FINALE_XP_AS)
    f.enemies.push(e);
  }
  f.startCount = f.enemies.length;
  for (const e of f.enemies) e.turn0 = f.engage ? 2 : 1;
  for (const e of f.enemies) if (e.arch === 'guardian') assignWard(f, e);
  meetEnemies(s, f);
  // M3 (D138): in zone 1 of a guided run only the enemies the overlay marks get the first-meeting wind-up; D149 (spec
  // 2.8 item 6): on their turn ONB_WINDUP_TURN (1), not SIGNATURE_TURN (track.js makeEntry), so a control from the
  // engage round answers it at round 2's start.
  if (spec.windups) {
    for (const e of f.enemies) {
      if (spec.windups[e.idx]) { e.firstMeet = true; e.windupTurn = ONB_WINDUP_TURN; }
      else { delete e.firstMeet; delete e.windupTurn; }
    }
  }
  if (!spec.windups && !spec.tut) pickLead(s, ev, f);
  s.stats.fights += 1;
  if (f.engage) s.stats.engages = (s.stats.engages || 0) + 1;
  ev.push({ t: 'fight', kind: f.kind, k: f.k, engage: f.engage, heat: f.heat, enemies: f.enemies.map((e) => ({ u: e.idx, name: e.name, level: e.level, hp: e.hp, kind: e.kind, arch: e.arch })) });
  // R5-2b C3 (draft): STAGGERED stacks an enemy starts with (the demo's finale boss after the zone's dungeon was cleared),
  // before the first round's tracks, so their estimates hold them; event `preStagger` { u, stacks, value, why }
  for (const x of spec.stagger || []) presetStagger(s, ev, x.u, x.stacks, x.why);
  if (p.classId === 'rogue' && !spec.noStealth) gainStealth(s, ev, false);
  const wards = hasEffect(s, 'ward');
  if (wards) addStatus(s, ev, 'player', { id: 'WARD', dur: null, amount: rnd(UNIQUE_WARD_PCT * wards * p.d.maxHp), src: 'unique' });
  beginRound(s, ev);
}

/**
 * Did enemy e of fight f have a Deathblow (rules 7.12): a signature ability (an elite, rare or dungeon boss), and in a
 * danger demo fight (R5-2 D1, draft) one that deals damage. The profile's `deathblowMet` mark reads it (endFight).
 */
function hadDeathblow(s, f, e) {
  const [sig] = signatures(s, e);
  if (!sig) return false;
  return !f.danger || ['hit', 'rend', 'cleave'].includes(ABILITY_TEMPLATE[s.content.abilities[sig].template].kind);
}

/**
 * R7-4c (design-2026-12-12-r7.md 2.3, D209, draft; fightsDemo): the lead of a demo quest or grind fight whose enemies are all
 * normal: the first by archetype in LEAD_ORDER, then the lowest index. Its HP × LEAD_HP_DEMO; it plays the first-meeting
 * wind-up on its turn 2 (`firstMeet`, track.js) in every fight; `lead: true` on the enemy and `f.lead` its index. Event
 * `lead` { u, name, arch }. The guided zone's overlay fights (spec.windups or spec.tut) have none (startFight).
 */
function pickLead(s, ev, f) {
  if (!fightsDemo(s) || (f.kind !== 'quest' && f.kind !== 'grind') || !f.enemies.length || f.enemies.some((e) => e.kind !== 'normal')) return;
  const rank = (e) => { const i = LEAD_ORDER.indexOf(e.arch); return i < 0 ? LEAD_ORDER.length : i; };
  let best = null;
  for (const e of f.enemies) if (e.alive && (!best || rank(e) < rank(best))) best = e;
  if (!best) return;
  best.hp = Math.max(1, rnd(best.hp * LEAD_HP_DEMO)); best.maxHp = best.hp;
  best.lead = true; best.firstMeet = true; delete best.windupTurn;
  f.lead = best.idx;
  ev.push({ t: 'lead', u: best.idx, name: best.name, arch: best.arch });
}

/** Fight kinds that never add to s.met and never play a first meeting (rules 7.12, M2b v13 row 6). */
const NO_MEET = ['grind', 'trash', 'camp', 'dim', 'boss'];

/**
 * First meetings (rules 7.12, M2b v13 row 6, D109): s.met holds the normal enemy templates met in the run, added when a
 * fight starts (enemies present at the start; not grind waves, dungeon trash, Camp waves, Dimmed encounters or the end
 * boss). With GATES.firstMeetWindup on, in a quest fight every normal enemy whose template was not in s.met at the fight's
 * start is a first meeting (`firstMeet: true`): its turn-2 scripted action is a wind-up (track.js makeEntry).
 */
function meetEnemies(s, f) {
  if (NO_MEET.includes(f.kind)) return;
  if (!s.met) s.met = [];
  const met = s.met;
  if (f.kind === 'quest' && GATES.firstMeetWindup) for (const e of f.enemies) if (e.kind === 'normal' && !met.includes(e.tid)) e.firstMeet = true;
  for (const e of f.enemies) if (e.kind === 'normal' && !met.includes(e.tid)) met.push(e.tid);
}

/** Clean up after a fight (rules 7.1 "Fight end", 4.2 post-fight regen, 5.5 pet revive). Returns the outcome. */
export function endFight(s, ev) {
  const f = s.fight;
  const p = s.player;
  const outcome = f.over;
  // M3 v3 (D153, changes-m3-v3.md 4): a fight with a Deathblow has ended (any outcome), so the class has met one on this
  // profile: its later Deathblow fights are not its first (windupView `firstDeathblow`). A dev run leaves the profile as it was
  if (!s.dev && s.profile && f.enemies.some((e) => hadDeathblow(s, f, e))) {
    // a new profile object: a replay's copy (sim fightClone) may share the live run's profile
    if (!(s.profile.deathblowMet && s.profile.deathblowMet[p.classId])) s.profile = { ...s.profile, deathblowMet: { ...(s.profile.deathblowMet || {}), [p.classId]: true } };
  }
  s.fight = null;
  if (outcome === 'death' || outcome === 'rescue') return { outcome, drops: f.drops };
  if (p.pet && !p.pet.alive) {
    p.pet.alive = true;
    p.pet.hp = Math.max(1, rnd((PET_REVIVE_PCT + tr(s, 'h_a5') * TALENT.h_a5.revive) * p.d.petMaxHp));
    ev.push({ t: 'petRevive', hp: p.pet.hp });
  }
  if (outcome === 'victory') {
    const pct = p.d.regenPct;
    const hp0 = p.hp;
    const mana0 = p.mana;
    const pet0 = p.pet ? p.pet.hp : 0;
    p.hp = Math.min(p.d.maxHp, p.hp + rnd(pct * p.d.maxHp));
    if (p.d.maxMana) p.mana = Math.min(p.d.maxMana, p.mana + rnd(pct * p.d.maxMana));
    if (p.pet) p.pet.hp = Math.min(p.d.petMaxHp, p.pet.hp + rnd(pct * p.d.petMaxHp));
    ev.push({ t: 'victory', kind: f.kind, rounds: f.round });
    // Post-fight regen (rules 4.2), after the victory event; sent only when something was restored.
    const gain = { hpGain: p.hp - hp0, manaGain: p.mana - mana0, petHpGain: p.pet ? p.pet.hp - pet0 : 0 };
    if (gain.hpGain > 0 || gain.manaGain > 0 || gain.petHpGain > 0) ev.push({ t: 'regen', pct, ...gain });
  } else {
    ev.push({ t: 'fled', kind: f.kind });
  }
  return { outcome, drops: f.drops };
}
