// R6-5 and R6-6 (docs/handoffs/design-2026-12-03-r6.md 5 and 6, D201; lines draft): the bridge's and the screens' logic in
// Node. R6-6: the vendor's list-first sale of old gear and junk (spareView rows through the bridge, the label), and a chosen
// reward with full bags: its card names the trade before the pick (loot.choices[i].room), the pick puts it in the bags or
// takes it as gold, never "Items waiting", one log line. The browser side is ui-regress part R6.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
const R = await import('../../src/rules.js');
const { CONTENT } = await import('../../src/content/index.js');
const { createBridge } = await import('../../src/ui/engine-bridge.js');
const T = await import('../../src/ui/ui-text.js');
const withDemo = (fn) => () => { const old = { ...R.C.GATES }; R.applyDemo(); try { return fn(); } finally { R.setGates(old); } };
const PROFILE = () => ({ ...R.newProfile(), runs: 2, welcome: true, guide: 'done' });
/** The first item-reward stage of a demo autoplay run (no loot waiting). */
function atReward(seed) {
  let s = R.newRun({ classId: 'rogue', seed, content: CONTENT, profile: PROFILE(), mapMode: 'expedition', prep: true });
  s = R.step(s, { type: 'START_RUN' }).state;
  s = R.step(s, { type: 'SET_OUT' }).state;
  for (let i = 0; i < 4000 && s.phase !== 'ENDED'; i++) {
    if (s.node && s.node.stage === 'reward' && s.node.rewards.length && s.node.rewards[0].kind === 'items' && !s.loot.length) return s;
    const a = R.autoAction(s); if (!a) return null;
    s = R.step(s, a).state;
  }
  return null;
}
/** Bags full of potions (one per slot), nothing else. */
function fillPotions(s) { s.player.bag = []; let k = 0; while (s.player.bag.length < R.bagCapacity(s)) s.player.bag.push({ uid: `p${k++}`, kind: 'cons', id: 'healing_draught', qty: 1 }); return s; }
const engineState = (b) => R.deserialize(b.serialized(), { content: CONTENT });

test('R6-6: the card lines (draft)', () => {
  assert.equal(T.roomLine({ kind: 'old', name: 'Frayed Cord Belt', value: 14 }), 'Take: sells your Frayed Cord Belt (14\u00a0c) to make room');
  assert.equal(T.roomLine({ kind: 'gold', value: 104 }), 'Bags full: take it as 1\u00a0s\u00a04\u00a0c');
  assert.match(T.roomLine({ kind: 'junk', count: 3, value: 30 }), /^Take: sells your junk \(3 items, 30\u00a0c\) to make room$/);
  assert.equal(T.roomLine(null), '');
  assert.equal(T.spareOldLabel({ count: 9 }), 'Sell old gear and junk: 9 items');
});

test('R6-6: full bags, nothing to sell: the card says "take it as" gold, the pick pays it, no Items waiting', withDemo(() => {
  const s0 = atReward(8) || atReward(9);
  assert.ok(s0, 'a reward stage');
  const s = fillPotions(structuredClone(s0));
  const b = createBridge({ seed: 8 });
  b.testLoad(R.serialize(s));
  const c = b.view.loot.choices[0];
  assert.equal(c.room.kind, 'gold');
  const gold = b.view.player.gold;
  const r = b.dispatch({ type: 'CHOOSE_REWARD', i: 0 });
  assert.ok(r.ok, r.error);
  assert.equal(b.view.player.gold - gold, c.room.value);
  assert.ok(!(b.view.loot && b.view.loot.kind === 'loot'), 'no Items waiting window');
  assert.ok(!engineState(b).loot.length);
  assert.ok(r.events.some((e) => e.t === 'msg' && /^Bags full: .* is taken as /.test(e.text)), JSON.stringify(r.events.filter((e) => e.t === 'msg')));
}));

test('R6-6: full bags with an old piece: the card names it, the pick sells it and the reward is in the bags', withDemo(() => {
  const s = fillPotions(structuredClone(atReward(8) || atReward(9)));
  const w = s.player.equipped.chest;
  s.player.bag[3] = { ...w, uid: 'oldvest', name: 'Old Vest', stats: { AGI: 0, INT: 0, STA: 0, SPI: 0 }, power: 0, crit: 0, bonusArmor: 0 };
  const b = createBridge({ seed: 8 });
  b.testLoad(R.serialize(s));
  const c = b.view.loot.choices[0];
  assert.equal(c.room.kind, 'old'); assert.equal(c.room.name, 'Old Vest');
  const r = b.dispatch({ type: 'CHOOSE_REWARD', i: 0 });
  assert.ok(r.ok, r.error);
  const st = engineState(b);
  assert.ok(st.player.bag.some((x) => x.uid === c.uid) && !st.player.bag.some((x) => x.uid === 'oldvest'));
  assert.ok(r.events.some((e) => e.t === 'msg' && e.text.startsWith('Your Old Vest is sold to make room')));
  assert.ok(!r.events.some((e) => e.t === 'sell'), 'one line, not a second sale line');
}));

test('R6-6: the vendor view carries the list rows and the old-gear flag (demo); the full game keeps its button', () => {
  const run = () => {
    let s = R.debug.build({ content: CONTENT, classId: 'mage', zone: 1, level: 3, seed: 2 }).state;
    const w = s.player.equipped.chest;
    s.player.bag.push({ ...w, uid: 'low', name: 'Low Robe', stats: { AGI: 0, INT: 1, STA: 0, SPI: 0 } });
    s = R.step(s, { type: 'SERVICE', service: 'vendor' }).state;
    const b = createBridge({ seed: 2 }); b.testLoad(R.serialize(s)); return b.view.node.spare;
  };
  const off = run();
  assert.equal(off, null, 'full game: the old piece is not spare');
  const old = { ...R.C.GATES }; R.applyDemo();
  try {
    const sp = run();
    assert.ok(sp && sp.oldGear && sp.old === 1);
    assert.deepEqual(sp.rows.map((r) => r.uid), ['low']);
    assert.equal(sp.rows[0].value, sp.gold);
  } finally { R.setGates(old); }
});
