#!/usr/bin/env node
// Demo early game (docs/specs/demo.md 3.5-3.6, R4-2 items 4-5; BACKLOG 'Demo blind round 4, R4-2'): the first runs of a demo
// campaign (C.DEMO_GATES, fresh profile, the guided first run, then runs at the kept level, the demo hall bought in the
// planner's order as sim/demoreport.mjs does), replayed step by step to read what the summary does not hold: where the hero
// reaches level 2 in run 1 (inside zone 1, on the Road out, or in zone 2), how far through zone 1's fights that is, when
// each class first has a spell beyond its hero-1 kit on the bar, and the kind of the first contract offered (the second
// run's one-offer board).
//   node sim/demo-early.mjs --bot planner --class mage --seeds 9000-9039 [--runs 3]   one JSON line per campaign
//   node sim/demo-early.mjs report <file.jsonl>...                                     the tables (Markdown)
// Read-only on the engine: every run is played by sim/lib/runner.mjs runWithBot and then replayed from its action log.
import { readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { R, C, newRunFor } from './lib/engine.mjs';
import { runWithBot, setGates, cellPet } from './lib/runner.mjs';
import { buildTable } from './lib/risk.mjs';
import { defaultTrees } from './lib/trees.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HALL_ORDER = ['satchel', 'vigor', 'edge', 'quick_study', 'pockets', 'cartographer', 'quartermaster'];

function buyHall(profile) {
  let p = profile;
  for (const id of HALL_ORDER) {
    const o = R.metaOffers(p).find((x) => x.id === id);
    if (!o || (p.unlocks[id] || 0) >= 1) continue;
    if ((p.legacy ?? 0) < o.nextCost) break;
    p = R.buyMeta(p, id);
  }
  return p;
}

/** Replay one run from its log and read the early-game facts. */
function replay(cell, seed, profile, log, guided) {
  setGates({ ...C.DEMO_GATES });
  const s = newRunFor({ classId: cell.cls, petId: cellPet(cell), seed, profile, mapMode: 'expedition', prep: true, tutorial: guided });
  const out = { xpLeave1: null, lv2: null, z1Wins: 0, winsAtLv2: null, kit0: null, newSpell: null, offer: null, levels: [] };
  let z = 1; let left1 = false; let wins = 0;
  for (const a of log) {
    if (s.phase === 'PREP' && out.offer === null && s.prep) out.offer = (s.prep.board || []).map((o) => ({ kind: o.kind, z: o.z, template: o.template }));
    const events = R.stepInPlace(s, a);
    if (out.kit0 === null && s.player && s.phase !== 'PREP' && s.phase !== 'CREATE') out.kit0 = s.player.bar.filter(Boolean);
    for (const e of events) {
      if (e.t === 'travel' && z === 1 && !left1) { left1 = true; out.xpLeave1 = s.player.heroLevel > 1 ? null : s.player.xp; }
      if (e.t === 'zone') z = e.z;
      if (e.t === 'victory') { wins += 1; if (z === 1 && !left1) out.z1Wins += 1; }
      if (e.t === 'levelUp' && e.heroLevel != null) {
        out.levels.push({ h: e.heroLevel, z, road: left1 && z === 1, wins });
        // on the Road: the zone 1 leave step, or zone 2 before its first win (the bounty's road XP on arrival, D153)
        if (out.lv2 === null) { out.lv2 = z === 1 && !left1 ? 'z1' : (z === 1 || (z === 2 && wins === out.z1Wins)) ? 'road' : `z${z}`; out.winsAtLv2 = z === 1 && !left1 ? out.z1Wins : null; }
      }
      if (e.t === 'learn' && out.newSpell === null) out.newSpell = { spell: e.spell, how: 'trainer' };
    }
  }
  return out;
}

function campaign({ bot, cls, seedBase, maxRuns, tables, tree }) {
  R.applyDemo();
  setGates({ ...C.DEMO_GATES });
  let profile = R.newProfile();
  const rows = [];
  let kitBase = null;
  for (let k = 1; k <= maxRuns; k++) {
    const h0 = profile.heroes[cls] ? profile.heroes[cls].level : 1;
    const table = buildTable(tables[h0 <= 5 ? 'H01-05' : 'H06-10'][cls]);
    const guided = profile.runs === 0;
    const seed = seedBase * 1000 + k;
    const cell = { bot, cls, prof: 'demo', tree, map: 'expedition', prep: true, guided, gates: { ...C.DEMO_GATES } };
    const p0 = profile;
    const { record, state } = runWithBot(cell, seed, table, { profile, trainCheck: false, log: true });
    if (!state.result) { rows.push({ k, err: record.err || 'no result' }); break; }
    const r = replay(cell, seed, p0, record.log, guided);
    if (kitBase === null) kitBase = r.kit0 || [];
    const kitNew = (r.kit0 || []).filter((id) => !kitBase.includes(id));
    profile = buyHall(state.result.profile);
    const sum = state.result.summary;
    rows.push({ k, h0, h1: profile.heroes[cls].level, out: sum.outcome, min: record.min[0], lv2: k === 1 ? r.lv2 : undefined, z1Wins: r.z1Wins, winsAtLv2: k === 1 ? r.winsAtLv2 : undefined, xpLeave1: k === 1 ? r.xpLeave1 : undefined,
      levels: r.levels, kitNew, learned: r.newSpell, offer: r.offer });
  }
  return { bot, cls, seedBase, rows };
}

function parse(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) { if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[++i]; else o._.push(argv[i]); }
  return o;
}

// ---------------------------------------------------------------------------------------------------------------------
const med = (xs) => { const v = xs.filter((x) => x != null).sort((p, q) => p - q); if (!v.length) return null; const m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
const pc = (n, d) => (d ? `${Math.round((100 * n) / d)} %` : '-');
const f2 = (x) => (x == null ? '-' : x.toFixed(2));

export function report(files) {
  const camps = files.flatMap((f) => readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)));
  const L = ['| Bot | Class | Campaigns | Run 1: level 2 inside zone 1 / on the Road / zone 2 / not reached | Zone 1 wins at level 2 / zone 1 wins (median share) | New spell on the bar by the start of run 2 / run 3 (hero-1 kit + spells) | Hero at start of run 2 / 3 (median) | First contract offered: bounty / cull / delve | Run 1 hero XP on leaving zone 1, still level 1 (median) |', '|---|---|---|---|---|---|---|---|---|'];
  const by = {};
  for (const c of camps) ((by[c.bot] ??= {})[c.cls] ??= []).push(c);
  for (const bot of Object.keys(by)) {
    for (const cls of ['rogue', 'mage', 'hunter']) {
      const cs = by[bot][cls] || [];
      if (!cs.length) continue;
      const r1 = cs.map((c) => c.rows[0]).filter((r) => r && !r.err);
      const n = (w) => r1.filter((r) => (w === 'none' ? r.lv2 == null : r.lv2 === w)).length;
      const share = med(r1.filter((r) => r.lv2 === 'z1' && r.z1Wins).map((r) => r.winsAtLv2 / r.z1Wins));
      const kitBy = (k) => cs.filter((c) => c.rows.slice(0, k - 1).some((r) => r.learned) || (c.rows[k - 1] && c.rows[k - 1].kitNew && c.rows[k - 1].kitNew.length)).length;
      const hAt = (k) => med(cs.map((c) => c.rows[k - 1] && c.rows[k - 1].h0));
      const offers = cs.map((c) => c.rows[1] && c.rows[1].offer && c.rows[1].offer[0]).filter(Boolean);
      const ok = (kind) => offers.filter((o) => o.kind === kind).length;
      L.push(`| ${bot} | ${cls} | ${cs.length} | ${pc(n('z1'), r1.length)} / ${pc(n('road'), r1.length)} / ${pc(n('z2'), r1.length)} / ${pc(n('none'), r1.length)} | ${f2(share)} | ${pc(kitBy(2), cs.length)} / ${pc(kitBy(3), cs.length)} | ${hAt(2) ?? '-'} / ${hAt(3) ?? '-'} | ${ok('bounty')} / ${ok('cull')} / ${ok('delve')} | ${med(r1.map((r) => r.xpLeave1)) ?? '-'} |`);
    }
  }
  return L.join('\n');
}

const a = parse(process.argv.slice(2));
if (a._[0] === 'report') console.log(report(a._.slice(1)));
else if (a.bot) {
  const [lo, hi] = a.seeds.split('-').map(Number);
  const tdir = resolve(ROOT, a.tables || 'sim/tables/legacy-hx');
  const tables = { 'H01-05': JSON.parse(readFileSync(join(tdir, 'risk-H01-05.json'), 'utf8')), 'H06-10': JSON.parse(readFileSync(join(tdir, 'risk-H06-10.json'), 'utf8')) };
  const trees = defaultTrees('P0');
  for (let s = lo; s <= hi; s++) process.stdout.write(JSON.stringify(campaign({ bot: a.bot, cls: a.class, seedBase: s, maxRuns: Number(a.runs || 3), tables, tree: trees[a.class] })) + '\n');
}
