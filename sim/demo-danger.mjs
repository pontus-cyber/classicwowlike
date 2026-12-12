#!/usr/bin/env node
// Demo danger (docs/handoffs/design-2026-12-02-r5.md 7.1, D188, draft; report docs/reports/demo-danger-2026-12-02.md): demo
// campaigns as sim/demo-carry.mjs (C.DEMO_GATES, a fresh profile, the guided first run, then runs at the kept hero level, the
// demo hall bought in its order whenever affordable), read-only on the engine, per arm and bot. Arms:
//   base   the demo before R5-2: C.DEMO_GATES with dangerDemo, finaleDemo and hallDemo off
//   a14    R5-2 A1-A4 and D1 (R5-2a as built): dangerDemo on, finaleDemo and hallDemo off
//   r5     R5-2b as built: C.DEMO_GATES (dangerDemo, finaleDemo and hallDemo on: A1-A4, the zone 2 finale, the demo hall
//          that changes play, bought in R.demoHall()'s order)
// Bots: planner, greedy (both autoplay in fights) and onebutton (one key in fights, the planner's map). Per fight it records
// the hero level at its start, whether a special enemy (elite, rare, dungeon boss) is in it, how far that enemy's turns
// went, rounds, the outcome, the lowest health share, Deathblows seen on the tracks / stopped (by how) / landed, healing
// items drunk and the hero's damage by spell; per run the outcome, hero levels, the lowest health share and potions. The
// report reads the design's measures:
//   DM4   deaths in zones 1-2 per class and hero cell (<= 12 %; greedy at hero 3-7 at least DM4_FLOOR 3 %)
//   DM8   healing items drunk in a demo run, median, hero 3-7 (>= 1, planner and greedy)
//   DM9   special fights at hero 3-7 whose special enemy reaches its turn 5 (>= 50 %; else A5 goes to the owner)
//   DM10  runs at hero 3-7 whose health falls under half at least once (50-80 %)
//   DM11  one-button bot: special fights lost (died or fled) at hero 3-7 (>= 25 %)
//   DM13  R6-2: per class, the top spell's share of the hero's own damage over all fights at hero 3-7 (<= DM13_TOP 60 %;
//         planner, greedy, keyhuman; keyhuman --dot: a DoT counted by its whole ticks). R5's Mage-in-specials column stays.
//   DM10_HIGH  R6-3: runs from hero 5 where the finale or a dungeon boss takes the hero under half (30-70 %)
//   DM12  (R5-2b C) the finale won on its first try: run 1 >= FINALE_FIRST_WIN_MIN (85 %) planner and greedy; runs 2+ greedy
//         60-85 %, planner >= 80 %; one-button <= 50 %
//   DM1   pace minutes to the cap (HERO_MAX_DEMO), 60-90 (DEMO_CAP_MIN_LO-HI 65-90)
//   DM5, DM6  hall entries owned after each of runs 1-4 (one more after each), Legacy points earned by the cap (300-450): the
//         campaign buys strictly in the hall's order, so the entries owned after run k are the longest prefix of the arm's hall
//         (r5: DEMO_HALL; base, a14: DEMO_HALL_R4) whose prices the Legacy earned so far covers
// R5-2b B (the design's 7.2): --single <none|hushbell|lesson|bearing_a|bearing_b> --hero H plays one run per seed from a later
// profile with the class's hero at H owning only that entry (bearing_a: the attack Bearing picked, bearing_b: the control
// one; arm r5); the report compares each with none: win and death rates (within HALL_POWER_PP) and its play metric
// (Stillchime: Deathblows landed; Finer Training: the Mage's Frost Lance share of casts, the Rogue's Throat Jab casts that
// stop a wind-up, the Hunter's pet damage share; a Bearing: its option chosen in the engage round, Deathblows stopped).
//
//   node sim/demo-danger.mjs --arm base|a14|r5|rot|r6 --bot planner|greedy|onebutton|walk (R6-1: R.walkAction, autoplay clock) [--campaigns 40] [--runs 7] [--seed 9000]
//        [--classes rogue,mage,hunter] --out file.json
//   node sim/demo-danger.mjs --single none|hushbell|lesson|bearing_a|bearing_b --hero 3|5 [--campaigns 40] [--bot planner]
//        [--seed 9200] [--chime eager] --out file.json
// --chime eager (a sim-only reading, not the engine's autoplay): Stillchime is rung at any Deathblow that is now and that no
// interrupt or stun on the bar can be cast at, whatever the hero's health (autoplay's rule S also asks that it would kill or
// that health is low; since R5-2c rule S rings at any health, so the reading equals autoplay); the arm is named `single-hushbell_eager-H<H>`.
//   node sim/demo-danger.mjs --report a.json b.json ... [--md]
// Campaign c of a class plays its run k on seed --seed + 100 × c + k (the demo-carry scheme).
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HERO_MAX_DEMO, BEARING, BEARINGS, FINALE_FIRST_WIN_MIN, DEMO_HALL, DEMO_HALL_R4, META_HERO, META_DEMO } from '../src/constants.js';
/** R5-2b B (the design's 7.2): the most a new hall entry may move win and death rates (percentage points). */
const HALL_POWER_PP = 3;

const HERE = dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true]);
  return acc;
}, []));

if (args.report) { report(process.argv.slice(process.argv.indexOf('--report') + 1).filter((x) => !x.startsWith('--'))); process.exit(0); }

const { C, R, newRunFor } = await import('./lib/engine.mjs');
const { createBot } = await import('./bots/index.mjs');
const { setGates, followsGuide, cellPet } = await import('./lib/runner.mjs');
const { buildTable } = await import('./lib/risk.mjs');
const { uiWalkAction } = await import('./lib/policy.mjs');

const ARM = args.single ? 'r5' : args.arm || 'r5';
if (!['base', 'a14', 'r5', 'rot', 'r6', 'r7'].includes(ARM)) throw new Error(`--arm base|a14|r5|rot|r6|r7, not ${ARM}`); // R6-2/3: rot (the rotation alone), r6 (as built: rotation and the finale from hero 5)
const SINGLE = args.single || null;
if (SINGLE && !['none', 'hushbell', 'lesson', 'bearing_a', 'bearing_b'].includes(SINGLE)) throw new Error(`--single none|hushbell|lesson|bearing_a|bearing_b, not ${SINGLE}`);
const HERO = Number(args.hero || 3);
const EAGER = args.chime === 'eager';
/** --chime eager: Stillchime at a Deathblow that is now when no bar interrupt or stun can be cast at it (any health), or null. */
function eagerChime(s) {
  const f = s.fight; const p = s.player;
  if (!f || f.over || !(p.hush > 0)) return null;
  const slot = p.itemBar.findIndex((id) => id && C.CONSUMABLE[id] && C.CONSUMABLE[id].chime);
  if (slot < 0) return null;
  for (const e of f.enemies) {
    const it = e.intent;
    if (!e.alive || !it || !it.deathblow || it.interrupted || it.cancelled || it.skipped || R.isEngageRound(s)) continue;
    if (!R.chimeTarget(s, e.idx) || !R.chimeTarget(s, e.idx).now) continue;
    const bar = p.bar.some((id) => id && (C.SPELL[id].tags.includes('interrupt') || C.SPELL[id].tags.includes('stun')) && R.isLegal(s, { type: 'CAST', spellId: id, target: C.SPELL[id].target === 'enemy' ? e.idx : null }));
    if (bar) continue;
    const a = { type: 'USE_ITEM', slot, target: e.idx };
    if (R.isLegal(s, a)) return a;
  }
  return null;
}
/** The arm's switches: the R5 demo switches each arm plays (base none, a14 dangerDemo, r5 all three). */
/** R7 phase 1 (design-2026-12-12-r7.md 9.1): the R7 switches, off in every arm before r7. */
const R7_OFF = { fightsDemo: false, lootDemo: false, dimCostDemo: false };
const ARM_GATES0 = { base: { dangerDemo: false, finaleDemo: false, hallDemo: false }, a14: { dangerDemo: true, finaleDemo: false, hallDemo: false }, r5: { dangerDemo: true, finaleDemo: true, hallDemo: true, rotationDemo: false, finaleLevelDemo: false }, rot: { dangerDemo: true, finaleDemo: true, hallDemo: true, rotationDemo: true, finaleLevelDemo: false }, r6: { dangerDemo: true, finaleDemo: true, hallDemo: true, rotationDemo: true, finaleLevelDemo: true } }; // R6-2/3: r5 as built before, rot the rotation alone, r6 both
const ARM_GATES = { ...Object.fromEntries(Object.entries(ARM_GATES0).map(([k, g]) => [k, { ...g, ...R7_OFF }])), r7: { dangerDemo: true, finaleDemo: true, hallDemo: true, rotationDemo: true, finaleLevelDemo: true, fightsDemo: true, lootDemo: true, dimCostDemo: true } }; // R7: r6 plus the R7 switches

const BOT = args.bot || 'planner';
const CAMPAIGNS = Number(args.campaigns || 40);
const RUNS = Number(args.runs || 7);
const SEED0 = Number(args.seed || 9000);
const CLASSES = (args.classes || 'rogue,mage,hunter').split(',');
const TREES = { rogue: 2, mage: 1, hunter: 2 };
const SPECIAL = ['elite', 'rare', 'dboss'];

// risk tables of the Legacy hero bands (sim/tables/legacy-hx), per class (as demo-carry)
const RISK = {};
const risk = (cls, H) => {
  const k = `${cls}${H <= 5 ? 'a' : 'b'}`;
  if (!RISK[k]) {
    const obs = JSON.parse(readFileSync(join(HERE, 'tables', 'legacy-hx', H <= 5 ? 'risk-H01-05.json' : 'risk-H06-10.json'), 'utf8'));
    RISK[k] = buildTable(obs[cls] || { full: {}, td: {}, t: {}, runs: 0 });
  }
  return RISK[k];
};
const healing = (id) => !!(id && C.CONSUMABLE[id] && C.CONSUMABLE[id].heal);

/** One run with the bot, observed step by step; returns { rec, profile }. */
function playRun(cls, seed, profile, guided) {
  const H = profile.heroes && profile.heroes[cls] ? profile.heroes[cls].level : 1;
  const cell = { bot: BOT, cls, tree: TREES[cls], guided };
  // R6-1: --bot walk plays the UI's Autoplay "fights and walking" (R.walkAction; its pace on the autoplay clock)
  // R7-2 item 9: walking never moves the bars; the bot also does what the UI does on its own (policy.mjs uiWalkAction)
  const bot = BOT === 'walk' ? { choose: (st) => uiWalkAction(st) } : createBot(BOT, { classId: cls, seed, risk: risk(cls, H), tree: TREES[cls], dot: !!args.dot });
  const s = newRunFor({ classId: cls, petId: cellPet(cell), seed, profile, mapMode: 'expedition', prep: true, tutorial: guided });
  const fights = [];
  let cur = null; let n = 0; let err = null; let minHp = 1; let potions = 0; let potionsFight = 0;
  const fin = { met: 0, won: 0, fled: 0, died: 0, firstTry: null }; // R5-2b C: the finale's tries in this run
  const close = (out) => { if (cur) { cur.out = out; fights.push(cur); cur = null; } };
  while (s.phase !== 'ENDED' && n < 20000) {
    let a;
    try { a = (EAGER && eagerChime(s)) || bot.choose(s); } catch (e) { err = `bot: ${e.message}`; break; }
    if (guided && s.tutorial && s.phase === 'MAP' && followsGuide(s)) a = R.autoAction(s);
    else if (guided && s.tutorial && !R.isLegal(s, a)) a = R.autoAction(s);
    let events;
    try { events = R.stepInPlace(s, a); } catch (e) { err = `engine: ${e.message}`; break; }
    n++;
    for (const e of events) {
      if (e.t === 'fight') {
        close('open');
        cur = {
          h: s.player.heroLevel, z: s.zone ? s.zone.z : null, kind: e.kind, sp: e.enemies.some((x) => SPECIAL.includes(x.kind)),
          spk: (e.enemies.find((x) => SPECIAL.includes(x.kind)) || {}).kind || null, turns: 0, rounds: 0, min: 1,
          db: 0, stop: {}, land: 0, pot: 0, dmg: {}, seen: {},
          // R5-2b B: Stillchime rung, lessons fired, the engage option chosen, casts by spell, Throat Jab's stops, pet damage
          chime: 0, lesson: {}, eng: null, casts: {}, tjStop: 0, pet: 0,
        };
      }
      if (e.t === 'finale') { fin.met++; if (fin.firstTry === null) fin.firstTry = 'open'; if (fin.h == null) { fin.h = s.player.heroLevel; fin.p = s.player.level; } } // R6-1: hero and power level at the first finale
      if (e.t === 'finaleWon') { fin.won++; if (fin.firstTry === 'open') fin.firstTry = fin.met === 1 ? 'won' : 'later'; }
      if (!cur) {
        if (e.t === 'useItem' && healing(e.item)) potions++;
        continue;
      }
      if (e.t === 'action' && e.kind === 'item' && healing(e.item)) { cur.pot++; potions++; potionsFight++; }
      if (e.t === 'chime') cur.chime++;
      if (e.t === 'lesson') cur.lesson[e.id] = (cur.lesson[e.id] || 0) + 1;
      if (e.t === 'action' && e.kind === 'engage') cur.eng = e.option;
      if (e.t === 'action' && e.kind === 'cast' && e.spell) cur.casts[e.spell] = (cur.casts[e.spell] || 0) + 1;
      if (e.t === 'stagger' && e.why === 'interrupt' && e.by === 'throat_jab') cur.tjStop++;
      if (e.t === 'damage' && e.src === 'pet' && e.amount > 0) cur.pet += e.amount;
      if (e.t === 'stagger' && e.deathblow) cur.stop[e.why] = (cur.stop[e.why] || 0) + 1;
      if (e.t === 'empower' && e.deathblow) cur.land++;
      if (e.t === 'damage' && e.src === 'player' && e.amount > 0) { const k = e.spell || 'attack'; cur.dmg[k] = (cur.dmg[k] || 0) + e.amount; }
      if (e.t === 'resurrect') cur.res = (cur.res || 0) + 1;
      if (e.t === 'victory') close('won');
      else if (e.t === 'fled') { if (cur.kind === 'finale') fin.fled++; close('fled'); }
      else if (e.t === 'rescue') close('rescued');
      else if (e.t === 'runEnd' && e.outcome === 'death') { if (cur.kind === 'finale') fin.died++; close('died'); }
    }
    if (s.player && s.player.d) {
      const hp = s.player.hp / s.player.d.maxHp;
      if (hp < minHp && s.phase !== 'ENDED' && s.phase !== 'SUMMARY') minHp = hp;
      if (cur) cur.min = Math.min(cur.min, Math.max(0, hp));
    }
    if (cur && s.fight) {
      const f = s.fight;
      cur.rounds = Math.max(cur.rounds, f.round);
      for (const e of f.enemies) {
        if (!e.alive || !SPECIAL.includes(e.kind)) continue;
        cur.turns = Math.max(cur.turns, e.turn || 0);
        for (const x of e.track || []) if (x.deathblow && !cur.seen[`${e.idx}:${x.turn}`]) { cur.seen[`${e.idx}:${x.turn}`] = 1; cur.db++; }
      }
    }
  }
  close('open');
  if (n >= 20000) err = 'stuck';
  for (const f of fights) delete f.seen;
  const sum = s.result ? s.result.summary : R.summary(s);
  const hero = sum.hero || {};
  if (fin.firstTry === 'open') fin.firstTry = fin.died ? 'died' : 'lost'; // met, never won in this run
  const rec = {
    out: sum.outcome, h0: hero.start ? hero.start.level : null, h1: hero.level, zone: sum.reached.zone, min: Math.round(minHp * 1000) / 1000,
    potions, potionsFight, pace: BOT === 'walk' ? sum.minutes.autoplay : sum.minutes.manual, legacy: sum.echoes.total, err, fights, fin, bearing: s.bearing || null,
  };
  return { rec, profile: s.result ? s.result.profile : profile };
}

function buyAll(profile) {
  let p = profile;
  for (const id of R.demoHall()) { // R5-2b B: the hall the arm plays (DEMO_HALL, or DEMO_HALL_R4 with hallDemo off)
    const o = R.metaOffers(p).find((x) => x.id === id);
    if (!o || o.rank >= 1) continue;
    if (!o.available || (p.legacy ?? p.echoes) < o.nextCost) break; // demo.md 6: strictly in order
    p = R.buyMeta(p, id);
  }
  return p;
}

const out = [];
if (SINGLE) {
  // R5-2b B (the design's 7.2): one run per seed from a later profile at hero HERO owning only the entry
  setGates({ ...C.DEMO_GATES, ...ARM_GATES.r5 });
  for (const cls of CLASSES) for (let c = 0; c < CAMPAIGNS; c++) {
    let prof = R.debug.setHero({ ...R.migrateProfile(R.newProfile()), runs: 2, welcome: true, guide: 'done' }, cls, { level: HERO, xp: 0 });
    const entry = SINGLE.startsWith('bearing') ? 'bearing' : SINGLE;
    if (entry !== 'none') prof = { ...prof, unlocks: { ...prof.unlocks, [entry]: 1 } };
    if (SINGLE === 'bearing_a' || SINGLE === 'bearing_b') prof.heroes[cls] = { ...prof.heroes[cls], bearing: C.BEARINGS[cls][SINGLE === 'bearing_a' ? 0 : 1] };
    const { rec } = playRun(cls, SEED0 + c, prof, false);
    out.push({ arm: `single-${SINGLE}${EAGER ? '_eager' : ''}-H${HERO}`, bot: BOT, cls, c, runs: [rec] });
  }
} else for (const cls of CLASSES) for (let c = 0; c < CAMPAIGNS; c++) {
  setGates({ ...C.DEMO_GATES, ...ARM_GATES[ARM] });
  let profile = R.migrateProfile(R.newProfile());
  const runs = [];
  for (let k = 0; k < RUNS; k++) {
    const { rec, profile: p2 } = playRun(cls, SEED0 + c * 100 + k, profile, k === 0);
    profile = buyAll(p2);
    runs.push(rec);
  }
  out.push({ arm: ARM, bot: BOT, cls, c, runs });
}
setGates(null);
if (args.out) writeFileSync(args.out, JSON.stringify(out));
else for (const line of out) console.log(JSON.stringify(line));

// ---------------------------------------------------------------- report
function report(files) {
  const all = files.map((f) => JSON.parse(readFileSync(f, 'utf8')));
  const singles = all.filter((c) => String(c[0].arm).startsWith('single-'));
  files = files.filter((f, i) => !String(all[i][0].arm).startsWith('single-'));
  const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(1)} %` : '-');
  const med = (xs) => { const a = xs.slice().sort((x, y) => x - y); return a.length ? a[Math.floor((a.length - 1) / 2)] : null; };
  const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const md = !!args.md;
  const row = (cells) => (md ? `| ${cells.join(' | ')} |` : cells.join('  '));
  const lines = [];
  const hi = (h) => h >= 3;
  lines.push(row(['arm', 'bot', 'runs', 'DM4 deaths h1-2', 'DM4 deaths h3-7', 'DM8 potions/run h3-7 (median, mean)', 'DM9 specials to turn 5 h3-7', 'DM10 runs under 1/2 h3-7', 'DM11 specials lost h3-7', 'DM13 Mage top share (specials)', 'DB landed / seen h3-7', 'special rounds h3-7 (median)']));
  if (md) lines.push(row(Array(12).fill('---')));
  const detail = [];
  for (const f of files) {
    const camps = JSON.parse(readFileSync(f, 'utf8'));
    const { arm, bot } = camps[0];
    const runs = camps.flatMap((cp) => cp.runs.map((r) => ({ ...r, cls: cp.cls })));
    const lo = runs.filter((r) => (r.h0 || 1) <= 2); const up = runs.filter((r) => (r.h0 || 1) >= 3);
    const dead = (rs) => rs.filter((r) => r.out === 'death').length;
    const fights = runs.flatMap((r) => r.fights.map((x) => ({ ...x, cls: r.cls })));
    const sp = fights.filter((x) => x.sp && hi(x.h));
    const to5 = sp.filter((x) => x.turns >= 5).length;
    const lost = sp.filter((x) => x.out === 'died' || x.out === 'fled').length;
    const mageSp = fights.filter((x) => x.sp && x.cls === 'mage' && hi(x.h));
    const mageDmg = {}; for (const x of mageSp) for (const [k, v] of Object.entries(x.dmg)) mageDmg[k] = (mageDmg[k] || 0) + v;
    const tot = Object.values(mageDmg).reduce((a, b) => a + b, 0);
    const top = Object.entries(mageDmg).sort((a, b) => b[1] - a[1])[0];
    const seen = sp.reduce((a, x) => a + x.db, 0); const land = sp.reduce((a, x) => a + x.land, 0);
    lines.push(row([arm, bot, String(runs.length), pct(dead(lo), lo.length), pct(dead(up), up.length),
      `${med(up.map((r) => r.potions))}, ${(mean(up.map((r) => r.potions)) || 0).toFixed(2)}`, pct(to5, sp.length),
      pct(up.filter((r) => r.min < 0.5).length, up.length), pct(lost, sp.length), top ? `${top[0]} ${pct(top[1], tot)}` : '-',
      `${land} / ${seen}`, String(med(sp.map((x) => x.rounds)))]));
    // per class and hero cell: deaths (DM4), runs under half, potions
    for (const cls of ['rogue', 'mage', 'hunter']) {
      const cells = [];
      for (const [name, test] of [['h1-2', (h) => h <= 2], ['h3-4', (h) => h >= 3 && h <= 4], ['h5-7', (h) => h >= 5]]) {
        const rr = runs.filter((r) => r.cls === cls && test(r.h0 || 1));
        cells.push(`${name}: deaths ${pct(dead(rr), rr.length)} (${rr.length}), under 1/2 ${pct(rr.filter((r) => r.min < 0.5).length, rr.length)}, potions ${(mean(rr.map((r) => r.potions)) || 0).toFixed(2)}`);
      }
      const spc = sp.filter((x) => x.cls === cls);
      const stops = {}; for (const x of spc) for (const [k, v] of Object.entries(x.stop)) stops[k] = (stops[k] || 0) + v;
      detail.push(`${arm} ${bot} ${cls}: ${cells.join(' · ')} · specials h3-7 ${spc.length}, to turn 5 ${pct(spc.filter((x) => x.turns >= 5).length, spc.length)}, lost ${pct(spc.filter((x) => x.out === 'died' || x.out === 'fled').length, spc.length)}, DB seen ${spc.reduce((a, x) => a + x.db, 0)} stopped ${JSON.stringify(stops)} landed ${spc.reduce((a, x) => a + x.land, 0)}`);
    }
    // R6-2 (design-2026-12-03-r6.md 7.1, D201): DM13 per class, the top spell's share of the hero's own damage (pet apart) over
    // all fights at hero 3-7, pooled, and by cell; R6-3 (design 3.4): DM10_HIGH, runs from hero 5 where the finale or a
    // dungeon boss takes the hero under half
    const dm13 = (fs) => { const d = {}; for (const x of fs) for (const [k, v] of Object.entries(x.dmg)) d[k] = (d[k] || 0) + v; const tt = Object.values(d).reduce((a, b) => a + b, 0); const tp = Object.entries(d).sort((a, b) => b[1] - a[1])[0]; return tp ? `${tp[0]} ${pct(tp[1], tt)}` : '-'; };
    for (const cls of ['rogue', 'mage', 'hunter']) {
      const cf = fights.filter((x) => x.cls === cls);
      detail.push(`${arm} ${bot} DM13 ${cls}: h3-7 ${dm13(cf.filter((x) => hi(x.h)))} · h3-4 ${dm13(cf.filter((x) => x.h >= 3 && x.h <= 4))} · h5-7 ${dm13(cf.filter((x) => x.h >= 5))}`);
    }
    const r5 = runs.filter((r) => (r.h0 || 1) >= 5);
    const hard = r5.filter((r) => r.fights.some((x) => (x.kind === 'finale' || x.kind === 'dboss') && x.min < 0.5));
    detail.push(`${arm} ${bot} DM10_HIGH (runs from hero 5 where the finale or a dungeon boss takes the hero under half): ${pct(hard.length, r5.length)} (${r5.length} runs); DM8 mean h3-7 ${(mean(up.map((r) => r.potions)) || 0).toFixed(2)}`);
    const deathsByKind = {}; for (const x of fights.filter((y) => y.out === 'died')) { const k = `${x.spk || x.kind} z${x.z} h${x.h}`; deathsByKind[k] = (deathsByKind[k] || 0) + 1; }
    detail.push(`${arm} ${bot} deaths by fight: ${JSON.stringify(deathsByKind)}; pace minutes a run (mean) ${(mean(runs.map((r) => r.pace)) || 0).toFixed(1)}; errors ${runs.filter((r) => r.err).length}`);
  }
  console.log(lines.join('\n'));
  console.log('');
  console.log(detail.join('\n'));
  // ---- R5-2b C: DM12, the finale's first try; DM1, pace minutes to the cap
  const fl = [row(['arm', 'bot', 'runs that met the finale', 'DM12 run 1 won on the first try', 'DM12 runs 2+ won on the first try', 'finale deaths', 'finale flees', 'DM1 minutes to the cap (median, range)', 'runs to the cap (median)', 'campaigns at the cap', 'DM5 entries owned after runs 1-4 (median)', 'DM6 Legacy by the cap (median)'])];
  if (md) fl.push(row(Array(12).fill('---')));
  const PRICE = { ...META_HERO, ...META_DEMO };
  for (const f of files) {
    const camps = JSON.parse(readFileSync(f, 'utf8'));
    const { arm, bot } = camps[0];
    const runs = camps.flatMap((cp) => cp.runs.map((r, k) => ({ ...r, k, cls: cp.cls })));
    const met = runs.filter((r) => r.fin && r.fin.met > 0);
    const first = (rs) => `${pct(rs.filter((r) => r.fin.firstTry === 'won').length, rs.length)} (${rs.length})`;
    const caps = camps.map((cp) => { let m = 0; for (const [k, r] of cp.runs.entries()) { m += r.pace || 0; if ((r.h1 || 0) >= HERO_MAX_DEMO) return { min: m, runs: k + 1 }; } return null; }).filter(Boolean);
    const mins = caps.map((x) => x.min).sort((a, b) => a - b);
    // DM5 and DM6: the hall prefix the Legacy earned so far covers after each run; the Legacy earned by the cap
    const hall = ['r5', 'rot', 'r6', 'r7'].includes(arm) ? DEMO_HALL : DEMO_HALL_R4; // R7: every arm with hallDemo
    const owned = (L) => { let n = 0; let spent = 0; for (const id of hall) { spent += PRICE[id].costs[0]; if (spent > L) break; n++; } return n; };
    const after = [0, 1, 2, 3].map((k) => med(camps.map((cp) => owned(cp.runs.slice(0, k + 1).reduce((a, r) => a + (r.legacy || 0), 0)))));
    const atCap = camps.map((cp) => { let L = 0; for (const r of cp.runs) { L += r.legacy || 0; if ((r.h1 || 0) >= HERO_MAX_DEMO) return L; } return null; }).filter((x) => x !== null);
    fl.push(row([arm, bot, String(met.length), first(met.filter((r) => r.k === 0)), first(met.filter((r) => r.k > 0)),
      String(met.reduce((a, r) => a + r.fin.died, 0)), String(met.reduce((a, r) => a + r.fin.fled, 0)),
      mins.length ? `${med(mins).toFixed(1)} (${mins[0].toFixed(1)}-${mins[mins.length - 1].toFixed(1)})` : '-', caps.length ? String(med(caps.map((x) => x.runs))) : '-', `${caps.length} / ${camps.length}`,
      after.join(', '), atCap.length ? String(med(atCap)) : '-']));
    for (const cls of ['rogue', 'mage', 'hunter']) {
      const m = met.filter((r) => r.cls === cls);
      if (m.length && !md) fl.push(`  ${cls}: run 1 ${first(m.filter((r) => r.k === 0))}, runs 2+ ${first(m.filter((r) => r.k > 0))}`);
    }
  }
  console.log('');
  console.log(`DM12 target: run 1 at least ${Math.round(FINALE_FIRST_WIN_MIN * 100)} % (planner, greedy); runs 2+ greedy 60-85 %, planner at least 80 %; one-button at most 50 %. DM1: 60-90 minutes.`);
  console.log(fl.join('\n'));
  if (singles.length) reportSingles(singles, { pct, md, row });
}

/**
 * R5-2b B (the design's 7.2): each new hall entry against none at the same hero level, per class: win and death rates (they
 * may move at most HALL_POWER_PP) and the entry's play metric.
 */
function reportSingles(sets, { pct, md, row }) {
  const by = {};
  for (const camps of sets) for (const cp of camps) {
    const m = /^single-([a-z_]+)-H(\d+)$/.exec(cp.arm);
    const key = `${m[2]}|${cp.cls}|${m[1]}`;
    (by[key] ||= []).push(...cp.runs);
  }
  const stat = (runs, cls, entry) => {
    const fights = runs.flatMap((r) => r.fights);
    const sp = fights.filter((x) => x.sp);
    const seen = sp.reduce((a, x) => a + x.db, 0); const land = sp.reduce((a, x) => a + x.land, 0);
    const stopped = sp.reduce((a, x) => a + Object.values(x.stop).reduce((p, q) => p + q, 0), 0);
    const casts = {}; for (const x of fights) for (const [k, v] of Object.entries(x.casts || {})) casts[k] = (casts[k] || 0) + v;
    const allCasts = Object.values(casts).reduce((a, b) => a + b, 0);
    const dmgP = fights.reduce((a, x) => a + Object.values(x.dmg).reduce((p, q) => p + q, 0), 0); const dmgPet = fights.reduce((a, x) => a + (x.pet || 0), 0);
    const tj = casts.throat_jab || 0; const tjStop = fights.reduce((a, x) => a + (x.tjStop || 0), 0);
    const engaged = fights.filter((x) => x.eng);
    const opt = entry.startsWith('bearing') ? BEARING[BEARINGS[cls][entry === 'bearing_a' ? 0 : 1]].option : null;
    return {
      n: runs.length, win: runs.filter((r) => r.out === 'demo').length / runs.length, death: runs.filter((r) => r.out === 'death').length / runs.length,
      landPerSp: sp.length ? land / sp.length : 0, seen, land, stopped, chime: fights.reduce((a, x) => a + (x.chime || 0), 0) / runs.length,
      frost: allCasts ? (casts.frost_lance || 0) / allCasts : 0, tj: tj ? tjStop / tj : 0, tjN: tj, pet: dmgP + dmgPet ? dmgPet / (dmgP + dmgPet) : 0,
      opt: opt && engaged.length ? engaged.filter((x) => x.eng === opt).length / engaged.length : null,
      lessons: fights.reduce((a, x) => a + Object.values(x.lesson || {}).reduce((p, q) => p + q, 0), 0) / runs.length,
    };
  };
  const p1 = (x) => `${(100 * x).toFixed(1)} %`;
  const pp = (a, b) => `${(100 * (a - b)) >= 0 ? '+' : ''}${(100 * (a - b)).toFixed(1)} pp`;
  const lines = [row(['hero', 'class', 'entry', 'runs', 'win (vs none)', 'death (vs none)', 'within 3 pp', 'Deathblows landed per special fight (vs none)', 'stopped / seen', 'play metric'])];
  if (md) lines.push(row(Array(10).fill('---')));
  for (const H of [...new Set(Object.keys(by).map((k) => k.split('|')[0]))].sort()) for (const cls of ['rogue', 'mage', 'hunter']) {
    const none = by[`${H}|${cls}|none`]; if (!none) continue;
    const s0 = stat(none, cls, 'none');
    for (const entry of ['none', 'hushbell', 'hushbell_eager', 'lesson', 'bearing_a', 'bearing_b']) {
      const rs = by[`${H}|${cls}|${entry}`]; if (!rs) continue;
      const s = stat(rs, cls, entry);
      const within = Math.abs(s.win - s0.win) * 100 <= HALL_POWER_PP && Math.abs(s.death - s0.death) * 100 <= HALL_POWER_PP;
      let metric = '';
      if (entry === 'none') metric = `Frost Lance ${p1(s.frost)} of casts · Throat Jab stops ${p1(s.tj)} of ${s.tjN} · pet ${p1(s.pet)} of damage`;
      if (entry.startsWith('hushbell')) metric = `rung ${s.chime.toFixed(2)} a run; landed ${s0.landPerSp ? pp(s.landPerSp / s0.landPerSp, 1).replace('pp', '%') : '-'} vs none (target -25 % or more)`;
      if (entry === 'lesson') metric = cls === 'mage' ? `Frost Lance ${p1(s.frost)} of casts (none ${p1(s0.frost)}; target >= 25 %); lessons ${s.lessons.toFixed(2)} a run` : cls === 'rogue' ? `Throat Jab casts that stop a wind-up ${p1(s.tj)} of ${s.tjN} (none ${p1(s0.tj)}; target >= 70 %); lessons ${s.lessons.toFixed(2)} a run` : `pet damage ${p1(s.pet)} (none ${p1(s0.pet)}, ${pp(s.pet, s0.pet)}; target +5 pp); lessons ${s.lessons.toFixed(2)} a run`;
      if (entry.startsWith('bearing')) metric = `its option chosen in ${s.opt === null ? '-' : p1(s.opt)} of engage rounds (none ${stat(none, cls, entry).opt === null ? '-' : p1(stat(none, cls, entry).opt)}); Deathblows stopped ${pct(s.stopped, s.seen)} (none ${pct(s0.stopped, s0.seen)})`;
      lines.push(row([`H${H}`, cls, entry, String(s.n), `${p1(s.win)} (${entry === 'none' ? '-' : pp(s.win, s0.win)})`, `${p1(s.death)} (${entry === 'none' ? '-' : pp(s.death, s0.death)})`, entry === 'none' ? '-' : within ? 'yes' : 'NO',
        `${s.landPerSp.toFixed(2)} (${entry === 'none' ? '-' : s0.landPerSp.toFixed(2)})`, `${s.stopped} / ${s.seen}`, metric]));
    }
  }
  console.log('');
  console.log(`R5-2b B singles (HALL_POWER_PP ${HALL_POWER_PP} pp):`);
  console.log(lines.join('\n'));
}
