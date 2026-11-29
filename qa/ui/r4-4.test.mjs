// Demo blind round 4, R4-4 "Exits and smaller" (docs/feedback/2026-11-29-blind-demo-r4-*.md; docs/handoffs/ui-2026-11-29d.md; draft): the
// pure parts in Node. The Kept line, the route to the nearest Road, the open-contract line, no gear name twice in one demo zone
// (and no draw moved by it). The browser checks are ui-regress part AX.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
const R = await import('../../src/rules.js');
const { CONTENT } = await import('../../src/content/index.js');
const { keptLine, welcomeLabel } = await import('../../src/ui/ui-text.js');
const { nearestGate, openContractsHere, DEMO_TEXT, fill } = await import('../../src/ui/demo.js');
const { rollDrop } = await import('../../src/engine/items.js');
const { makeRng } = await import('../../src/rng.js');

const MAIN = { ...R.C.GATES };

test('Kept: "(no change)" when the level did not move, "(was N)" when it did, "talents" only for a hero that has some', () => {
  const T = CONTENT.texts;
  assert.equal(keptLine(T, { level: 2, from: 2 }, 0), 'Kept: level 2 (no change) · spells and ranks · Legacy unlocks');
  assert.equal(keptLine(T, { level: 4, from: 2 }, 0), 'Kept: level 4 (was 2) · spells and ranks · Legacy unlocks');
  assert.equal(keptLine(T, { level: 12, from: 12 }, 3), 'Kept: level 12 (no change) · spells and ranks · talents · Legacy unlocks');
  assert.ok(!/\{|undefined/.test(keptLine(T, { level: 1, from: 1 })));
});

test('the welcome bonus names its part, not "First-run welcome", on a later run', () => {
  assert.equal(welcomeLabel('First-run welcome', { part: 2, of: 3, amount: 20 }), 'Welcome bonus, part 2 of 3');
  assert.equal(welcomeLabel('First-run welcome', null), 'First-run welcome');
});

test('the route to the nearest Road: shortest by steps, the quieter of two shortest, a closed Road skipped', () => {
  // 0 - 1 - 4 (Road)  and  0 - 2 - 4: the same length; place 1 is Dimmed, so the route goes by 2
  const nodes = [{ id: 0 }, { id: 1, dimmed: true }, { id: 2 }, { id: 3, closed: true }, { id: 4, closed: false }];
  const edges = [[0, 1], [1, 4], [0, 2], [2, 4], [0, 3]];
  const v = (pos) => ({ zone: { exp: { pos, nodes, edges, roads: [3, 4], bell: { charges: 0 } } } });
  assert.deepEqual(nearestGate(v(0)), { id: 4, hops: 2, path: [0, 2, 4] });
  assert.deepEqual(nearestGate(v(2)).path, [2, 4]);
  assert.deepEqual(nearestGate(v(4)).path, [4], 'on the Road: a route of one place');
  const walled = { zone: { exp: { pos: 0, nodes: [{ id: 0 }, { id: 1, closed: true }], edges: [[0, 1]], roads: [1] } } };
  assert.equal(nearestGate(walled), null, 'only a closed Road: no way out to draw');
});

test('a contract still open at the demo end: the chip line names it, leaves out a lost one and a done one', () => {
  const v = { contracts: { contracts: [
    { id: 'a', status: 'active', progress: 1, need: 2 }, { id: 'b', status: 'active', lost: true, progress: 0, need: 1 },
    { id: 'c', status: 'complete', progress: 2, need: 2 }, { id: 'd', status: 'later' }] } };
  assert.deepEqual(openContractsHere(v).map((c) => c.id), ['a']);
  assert.equal(fill('openContracts', { list: 'Cull fen beasts (1 / 2 places)', them: 'it' }), 'Still open: Cull fen beasts (1 / 2 places). Leaving earns nothing for it.');
  assert.deepEqual(openContractsHere({}), []);
});

/** Gear of one zone: `n` quest-table rolls on a zone 2 state of a demo (or an ordinary) run, from one stream. */
function zoneItems(demo, n = 25) {
  R.applyDemo();
  try {
    const st = R.debug.build({ content: CONTENT, classId: 'rogue', zone: 2, level: 5, seed: 11 }).state;
    st.demo = demo;
    const g = makeRng(5);
    const out = [];
    for (let i = 0; i < n; i++) out.push(...rollDrop(st, g, 'quest', 5, 2).filter((x) => x.kind === 'gear'));
    return out;
  } finally { R.setGates(MAIN); }
}
test('R4-4: no gear name twice in one zone of a demo run; an ordinary run keeps every name; no stat or draw moves', () => {
  const a = zoneItems(true); const b = zoneItems(false);
  assert.ok(a.length >= 12 && a.length === b.length, `${a.length} gear items`);
  // slot, rarity, item level and stats are the draws: the same with and without the rule
  assert.deepEqual(a.map((x) => [x.slot, x.rarity, x.ilvl, JSON.stringify(x.stats)]), b.map((x) => [x.slot, x.rarity, x.ilvl, JSON.stringify(x.stats)]));
  const dup = (xs) => xs.length - new Set(xs.map((x) => x.name)).size;
  assert.ok(dup(b) > 0, 'without the rule the same name comes twice');
  assert.equal(dup(a), 0, a.map((x) => x.name).join(' | '));
  // an item whose name was free keeps the name it always had
  assert.ok(a.filter((x, i) => x.name === b[i].name).length > a.length / 2);
});
