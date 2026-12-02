#!/usr/bin/env node
// Demo danger (docs/handoffs/design-2026-12-02-r5.md 7.1, D188, draft; report docs/reports/demo-danger-2026-12-02.md): demo
// campaigns as sim/demo-carry.mjs (C.DEMO_GATES, a fresh profile, the guided first run, then runs at the kept hero level, the
// demo hall bought in its order whenever affordable), read-only on the engine, per arm and bot. Arms:
//   base   the demo before R5-2: C.DEMO_GATES with dangerDemo off
//   a14    R5-2 A1-A4 and D1: C.DEMO_GATES as built (dangerDemo on)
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
//   DM13  the Mage's top spell's share of his damage in special fights (<= 75 %; Second Lesson not built yet)
// DM12 (the finale) waits for part C.
//
//   node sim/demo-danger.mjs --arm base|a14 --bot planner|greedy|onebutton [--campaigns 40] [--runs 7] [--seed 9000]
//        [--classes rogue,mage,hunter] --out file.json
//   node sim/demo-danger.mjs --report a.json b.json ... [--md]
// Campaign c of a class plays its run k on seed --seed + 100 × c + k (the demo-carry scheme).
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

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

const ARM = args.arm || 'a14';
if (!['base', 'a14'].includes(ARM)) throw new Error(`--arm base|a14, not ${ARM}`);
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
  const bot = createBot(BOT, { classId: cls, seed, risk: risk(cls, H), tree: TREES[cls] });
  const s = newRunFor({ classId: cls, petId: cellPet(cell), seed, profile, mapMode: 'expedition', prep: true, tutorial: guided });
  const fights = [];
  let cur = null; let n = 0; let err = null; let minHp = 1; let potions = 0; let potionsFight = 0;
  const close = (out) => { if (cur) { cur.out = out; fights.push(cur); cur = null; } };
  while (s.phase !== 'ENDED' && n < 20000) {
    let a;
    try { a = bot.choose(s); } catch (e) { err = `bot: ${e.message}`; break; }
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
        };
      }
      if (!cur) {
        if (e.t === 'useItem' && healing(e.item)) potions++;
        continue;
      }
      if (e.t === 'action' && e.kind === 'item' && healing(e.item)) { cur.pot++; potions++; potionsFight++; }
      if (e.t === 'stagger' && e.deathblow) cur.stop[e.why] = (cur.stop[e.why] || 0) + 1;
      if (e.t === 'empower' && e.deathblow) cur.land++;
      if (e.t === 'damage' && e.src === 'player' && e.amount > 0) { const k = e.spell || 'attack'; cur.dmg[k] = (cur.dmg[k] || 0) + e.amount; }
      if (e.t === 'resurrect') cur.res = (cur.res || 0) + 1;
      if (e.t === 'victory') close('won');
      else if (e.t === 'fled') close('fled');
      else if (e.t === 'rescue') close('rescued');
      else if (e.t === 'runEnd' && e.outcome === 'death') close('died');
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
  const rec = {
    out: sum.outcome, h0: hero.start ? hero.start.level : null, h1: hero.level, zone: sum.reached.zone, min: Math.round(minHp * 1000) / 1000,
    potions, potionsFight, pace: sum.minutes.manual, legacy: sum.echoes.total, err, fights,
  };
  return { rec, profile: s.result ? s.result.profile : profile };
}

function buyAll(profile) {
  let p = profile;
  for (const id of C.DEMO_HALL) {
    const o = R.metaOffers(p).find((x) => x.id === id);
    if (!o || o.rank >= 1) continue;
    if (!o.available || (p.legacy ?? p.echoes) < o.nextCost) break; // demo.md 6: strictly in order
    p = R.buyMeta(p, id);
  }
  return p;
}

const out = [];
for (const cls of CLASSES) for (let c = 0; c < CAMPAIGNS; c++) {
  setGates({ ...C.DEMO_GATES, dangerDemo: ARM !== 'base' });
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
    const deathsByKind = {}; for (const x of fights.filter((y) => y.out === 'died')) { const k = `${x.spk || x.kind} z${x.z} h${x.h}`; deathsByKind[k] = (deathsByKind[k] || 0) + 1; }
    detail.push(`${arm} ${bot} deaths by fight: ${JSON.stringify(deathsByKind)}; pace minutes a run (mean) ${(mean(runs.map((r) => r.pace)) || 0).toFixed(1)}; errors ${runs.filter((r) => r.err).length}`);
  }
  console.log(lines.join('\n'));
  console.log('');
  console.log(detail.join('\n'));
}
