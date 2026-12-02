#!/usr/bin/env node
// Blind demo round 1, group A (demo.md 4.4, draft; hand-off engine-2026-11-26): run-hash identity of the sim on two engines
// (REF: the engine before group A, NEW: this one) where the change must not act, the demo switch off:
//   off   every C.GATES switch at its default (level-60 runs), classic and expedition (start camp), profiles 'all' and
//         'fresh', planner for every class, greedy and speedrunner for the Rogue
//   leg   the Legacy set on (legacy, oruvathLegacy, economyV2; demo off): planner for every class, hero 1, 7 and 20, the v3d
//         hall and nothing bought
//   demoOff  (when NEW adds switches) C.DEMO_GATES with those switches off, planner for every class, hero 1, 3 and 7: the
//         demo as REF plays it (R5-2: dangerDemo off is the demo before R5-2)
// and reports (not required) the share of demo runs (C.DEMO_GATES, hero 1 and 7) that end in the same hash. A switch NEW adds
// must be off by default (R5-2: dangerDemo); REF's cells then play without it.
//
//   node sim/blindahash.mjs <REF root (src/ and sim/)> <NEW root> [--seeds 1000-1009]
const argv = process.argv.slice(2);
const [REF, NEW] = argv;
if (!REF || !NEW) throw new Error('usage: node sim/blindahash.mjs <ref root> <new root> [--seeds a-b]');
const si = argv.indexOf('--seeds');
const [s0, s1] = (si >= 0 ? argv[si + 1] : '1000-1009').split('-').map(Number);
const SEEDS = Array.from({ length: s1 - s0 + 1 }, (_, i) => s0 + i);
const TREES = { rogue: 2, mage: 1, hunter: 2 };

async function sim(root) {
  const { runWithBot } = await import(`${root}/sim/lib/runner.mjs`);
  const { C } = await import(`${root}/sim/lib/engine.mjs`);
  return { runWithBot, gates: { ...C.GATES }, demo: { ...C.DEMO_GATES } };
}
const ref = await sim(REF);
const now = await sim(NEW);
// A switch NEW adds must be off by default (the full game as REF had it); any other difference in the keys is an error.
// R5-2 (D188): dangerDemo, off by default, on in DEMO_GATES.
const added = Object.keys(now.gates).filter((k) => !(k in ref.gates));
const lost = Object.keys(ref.gates).filter((k) => !(k in now.gates));
if (lost.length || added.some((k) => now.gates[k])) throw new Error(`C.GATES keys differ (removed: ${lost.join(', ') || 'none'}; added and on: ${added.filter((k) => now.gates[k]).join(', ') || 'none'})`);
if (added.length) console.log(`new switches, off by default: ${added.join(', ')}`);
const on = Object.fromEntries(Object.keys(now.gates).filter((k) => now.gates[k]).map((k) => [k, true]));
// a cell's switches as the engine knows them (REF has no switch NEW added)
const known = (s, cell) => (cell.gates ? { ...cell, gates: Object.fromEntries(Object.entries(cell.gates).filter(([k]) => k in s.gates)) } : cell);
const hash = (s, cell, seed) => { const r = s.runWithBot(known(s, cell), seed, null, { hash: true }).record; return r.err ? `ERR ${r.err}` : r.hash; };

const sets = { off: [], leg: [], demo: [] };
// R5-2: with switches NEW adds, the demo with those switches off must play as REF's demo (set demoOff, required)
if (added.length) sets.demoOff = [];
for (const map of ['classic', 'expedition']) for (const prof of ['all', 'fresh']) {
  const m = map === 'expedition' ? { map: 'expedition', prep: true } : {};
  for (const cls of ['rogue', 'mage', 'hunter']) sets.off.push({ bot: 'planner', cls, prof, tree: TREES[cls], ...m });
  for (const bot of ['greedy', 'speedrunner']) sets.off.push({ bot, cls: 'rogue', prof, tree: TREES.rogue, ...m });
}
const exp = { map: 'expedition', prep: true, prof: 'later', bot: 'planner' };
for (const hero of [1, 7, 20]) for (const hall of ['v3d', null]) for (const cls of ['rogue', 'mage', 'hunter']) {
  sets.leg.push({ ...exp, cls, tree: TREES[cls], hero, ...(hall ? { hall } : {}), gates: { ...on, legacy: true, oruvathLegacy: true, economyV2: true } });
}
for (const hero of [1, 7]) for (const cls of ['rogue', 'mage', 'hunter']) sets.demo.push({ ...exp, cls, tree: TREES[cls], hero, gates: { ...now.demo } });
if (sets.demoOff) {
  const offNew = Object.fromEntries(added.map((k) => [k, false]));
  for (const hero of [1, 3, 7]) for (const cls of ['rogue', 'mage', 'hunter']) sets.demoOff.push({ ...exp, cls, tree: TREES[cls], hero, gates: { ...now.demo, ...offNew } });
}
let bad = 0;
for (const [name, cells] of Object.entries(sets)) {
  let same = 0; let n = 0; let err = 0;
  for (const cell of cells) for (const seed of SEEDS) {
    const a = hash(ref, cell, seed); const b = hash(now, cell, seed);
    n++;
    if (String(a).startsWith('ERR') || String(b).startsWith('ERR')) { err++; console.log(`error: ${name} ${JSON.stringify(cell)} seed ${seed}: ${a} / ${b}`); continue; }
    if (a === b) same++;
    else if (name !== 'demo') console.log(`differs: ${name} ${JSON.stringify(cell)} seed ${seed}: ${a} / ${b}`);
  }
  if (name !== 'demo' && same !== n) bad++;
  if (name === 'demo' && err) bad++;
  console.log(`${name}: ${same}/${n} run hashes identical (${cells.length} cells x ${SEEDS.length} seeds)${name === 'demo' ? ' (reported: the demo is meant to change)' : ''}`);
}
console.log(bad ? 'group A hash identity: FAIL' : 'group A hash identity: pass');
process.exitCode = bad ? 1 : 0;
