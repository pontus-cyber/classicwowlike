// R6-4 (docs/handoffs/design-2026-12-03-r6.md 4, D201; lines draft): the first ten minutes of a demo profile, in Node.
// The opener lines (at most ENGAGE_LINE_WORDS words, all nine), the demo's time word (hours, one constant), the first-run
// card policy (at most FIRST_RUN_CARDS cards), the first fight without an opener panel, and the terms that wait for their
// screen. The browser side is qa/browser/first-run.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
const R = await import('../../src/rules.js');
const { createBridge } = await import('../../src/ui/engine-bridge.js');
const T = await import('../../src/ui/ui-text.js');
const { RUN1_CARDS, RUN1_DROP, FIRST_RUN_CARDS, run1Demo, shows } = await import('../../src/ui/onboarding.js');
const { noOpenerPanel } = await import('../../src/ui/tracks.js');
const words = (s) => (String(s).match(/[A-Za-z0-9+][\w'%+-]*/g) || []).length;

test('R6-4 4.3: every opener of the three classes in one line of at most 8 words, numbers from the engine', () => {
  const old = { ...R.C.GATES }; R.applyDemo();
  try {
    const b = createBridge({ seed: 3 });
    const opts = b.data.v2.options;
    const ids = ['ambush', 'sap', 'premeditate', 'precast', 'binding_glyph', 'gather_power', 'opening_shot', 'lay_trap', 'send_pet'];
    for (const id of ids) {
      const line = T.engageLine(opts[id], b.data.v2.num);
      assert.ok(line && words(line) <= T.ENGAGE_LINE_WORDS, `${id}: "${line}" (${words(line)} words)`);
      assert.ok(!/undefined|NaN/.test(line), `${id}: ${line}`);
    }
    assert.equal(T.engageLine(opts.sap, b.data.v2.num), `One enemy sleeps ${opts.sap.turns} turns. Damage wakes it.`);
  } finally { R.setGates(old); }
});

test('R6-4: the demo counts hours (one constant); the full game tolls', () => {
  try {
    T.setTimeWords(true);
    assert.equal(T.tolls(2), '2 hours'); assert.equal(T.tolls(1), '1 hour'); assert.equal(T.tollsShort(2), '2 h'); assert.equal(T.dimsTag(2), 'Dims in 2 h');
    T.setTimeWords(false);
    assert.equal(T.tolls(2), '2 tolls'); assert.equal(T.tollsShort(2), '2 tolls'); assert.equal(T.dimsTag(2), 'Dims in 2 tolls');
  } finally { T.setTimeWords(false); }
});

test('R6-4 4.4: the first run\'s cards are the five rules not on screen; no line is both a card and dropped', () => {
  assert.equal(FIRST_RUN_CARDS, 5);
  for (const id of RUN1_CARDS) assert.ok(!RUN1_DROP.has(id), id);
  // the five kinds: the Deathblow (G9), time (G12), the contract (G10/H20/H21), the Roads (G12.road, G13, H19), the Legacy hall (H37)
  const kinds = new Set([...RUN1_CARDS].map((id) => (/^G9/.test(id) ? 'deathblow' : id === 'G12' ? 'time' : /^(G10|H20|H21)/.test(id) ? 'contract' : /^(G12\.road|G13|H19)/.test(id) ? 'roads' : id === 'H37' ? 'legacy' : id)));
  assert.deepEqual([...kinds].sort(), ['contract', 'deathblow', 'legacy', 'roads', 'time']);
  for (const id of ['G5', 'H16', 'H15', 'H18', 'G7', 'H01']) assert.ok(RUN1_DROP.has(id), `${id} merged or said on screen`);
});

test('R6-4 4.2: a fresh demo profile: run 1 starts at the hub; fight 1 has no opener panel; hours, the Dimming, regions and Roads wait', () => {
  const old = { ...R.C.GATES }; R.applyDemo();
  try {
    const b = createBridge({ seed: 3 });
    const data = b.data;
    b.dispatch({ type: 'SELECT_CLASS', classId: 'mage' });
    b.dispatch({ type: 'START_RUN' });
    let v = b.view;
    assert.equal(v.phase, 'ZONE_HUB', 'no start camp in run 1');
    assert.ok(run1Demo(v, data));
    assert.equal(shows.hours(v, data), false); assert.equal(shows.regions(v, data), false); assert.equal(shows.roads(v, data), false);
    let fight1 = null;
    for (let i = 0; i < 200 && !fight1; i++) {
      b.dispatch({ type: 'AUTO' }); v = b.view;
      if (v.combat && !v.combat.over && v.combat.engage) fight1 = v;
    }
    assert.ok(fight1, 'fight 1 reached');
    assert.equal(noOpenerPanel(fight1, data), true, 'no opener panel in fight 1');
    assert.equal(noOpenerPanel(fight1, { ...data, demo: null }), false, 'the full game keeps it');
  } finally { R.setGates(old); }
});
