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

// ---------------------------------------------------------------- R6-5 (design 5, draft)
const { demoSignLines } = await import('../../src/ui/demo.js');
const { dimsLine } = await import('../../src/ui/heat.js');

test('R6-5: the map words take the unit from HEAT_WORDS (one constant), and the path line reads steps, time and fights', () => {
  assert.equal(T.dimsTag(2), `Dims in 2 ${T.HEAT_WORDS.units}`);
  assert.equal(T.dimsTag(1, true), `Dims in 1 ${T.HEAT_WORDS.unit}!`);
  assert.equal(T.pathLine(3, 5, [{ name: 'Quest', level: 3 }]), '3 steps · 5 tolls · 1 fight on the way (Quest, level 3)');
  assert.equal(T.pathLine(2, 2, []), '2 steps · 2 tolls · no fight on the way');
  assert.match(T.pathLine(4, 6, [{ name: 'A', level: 1 }, { name: 'B', level: 2 }, { name: 'C', level: null }]), /3 fights on the way \(A, level 1; B, level 2; and 1 more\)$/);
  assert.equal(T.roadToLine('Greywater Fens'), '→ Greywater Fens');
  assert.equal(T.roadClosedLine('Gorrak'), "Closed until Gorrak's fight is over");
  assert.equal(T.hubDimLine('Millbrook Rest', 3), 'The Dimming will take Millbrook Rest in 3 tolls');
  assert.equal(dimsLine({ pays: true, dims: [4, 0, 7] }, 'Millbrook Rest'), 'The Dimming takes 3 places while you are inside, Millbrook Rest among them.');
  assert.equal(dimsLine({ pays: true, dims: [4] }, 'Millbrook Rest'), 'The Dimming takes 1 place while you are inside.');
});

test('R6-5: zone 2 signs: win N fights first, then the causeway to the finale or the way round to it', () => {
  const ctx = { data: { demo: { lastZone: 2 } } };
  const v = (de) => ({ zone: { idx: 2, exp: { demoExit: de } } });
  const fin = (open, wins) => ({ wins, need: 2, done: wins >= 2, finale: { boss: 'Gulmar the Lampdrinker', open, opensAt: 2 } });
  assert.deepEqual(demoSignLines(v(fin(false, 0)), ctx, true), ['Ends this run early.', 'Win 2 fights here to open the causeway.']);
  assert.deepEqual(demoSignLines(v(fin(false, 1)), ctx, false), ['Ends this run early.', 'Win 1 fight here to open the causeway.']);
  assert.deepEqual(demoSignLines(v(fin(true, 2)), ctx, true), ['→ Gulmar the Lampdrinker, the last fight']);
  assert.deepEqual(demoSignLines(v(fin(true, 2)), ctx, false), ['→ round to the causeway: Gulmar, the last fight']);
  assert.equal(demoSignLines({ zone: { idx: 1, exp: {} } }, ctx, false), null, 'zone 1: the sign says where it leads');
});

test('R6-5: the bridge\'s pathPlan: a shortest path over known places, its steps and tolls, the Dimming first', withDemo(() => {
  let s = R.newRun({ classId: 'mage', seed: 8, content: CONTENT, profile: PROFILE(), mapMode: 'expedition', prep: true });
  s = R.step(s, { type: 'START_RUN' }).state; s = R.step(s, { type: 'SET_OUT' }).state;
  let moves = 0;
  for (let i = 0; i < 3000; i++) { if (s.phase === 'MAP' && !s.loot.length && ++moves >= 5) break; s = R.step(s, R.autoAction(s)).state; }
  const b = createBridge({ seed: 8 }); b.testLoad(R.serialize(s));
  const mv = R.mapView(s);
  let seen = 0;
  for (const n of mv.nodes.filter((x) => x.hops >= 2)) {
    const p = b.pathPlan(n.id);
    if (!p) continue;
    seen += 1;
    assert.equal(p.steps, p.path.length); assert.equal(p.path[p.path.length - 1], n.id);
    assert.ok(p.steps >= n.hops);
    let prev = mv.pos; for (const x of p.path) { assert.ok(mv.nodes[prev].nb.includes(x), 'each step to a neighbour'); prev = x; }
    for (const x of p.path.slice(0, -1)) { const k = mv.nodes[x]; assert.ok(k.know !== 'none' && !k.dimmed && !k.hub, 'over known places only'); }
    assert.ok(p.time >= p.steps * mv.walkTime - 1e-9);
    if (p.dimFirst != null) assert.ok(p.path.includes(p.dimFirst));
  }
  assert.ok(seen >= 3, `paths found: ${seen}`);
  assert.equal(b.pathPlan(mv.moves[0].nodeId), null, 'a place next to the hero has no path (it is a move)');
}));
