// Demo blind round 3, R3-5 Exits (BACKLOG 2026-11-28; feedback 2026-11-28-blind-demo-r3-newcomer items 7, 9, 11, returning
// items 1, 2, 14, 16; lines draft): a contract the Dimming has made impossible (engine contractView `lost`, the bridge's
// notice, the tracker and quest log words), the nearest Road after the demo end with no Bell charge, and the Bell fight's
// threat word as one rule. The browser side (the muted Road, the gate mark, Same hero through the hall) is ui-regress part AH.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
const R = await import('../../src/rules.js');
const { CONTENT } = await import('../../src/content/index.js');
const { createBridge } = await import('../../src/ui/engine-bridge.js');
const { progressText } = await import('../../src/ui/prep.js');
const { nearestGate, bellLeft, DEMO_TEXT } = await import('../../src/ui/demo.js');
const { expiringHere } = await import('../../src/ui/screens.js');
const { LOST_TO_DIMMING, bellFightInfo } = await import('../../src/ui/ui-text.js');

/** A run in zone 1 holding the zone 1 contract of the board (profile with two runs: the board has one). */
function holding(seed = 1) {
  const profile = { ...R.newProfile(), runs: 2, welcome: true };
  let s = R.newRun({ classId: 'mage', seed, content: CONTENT, profile, mapMode: 'expedition', prep: true });
  s = R.step(s, { type: 'START_RUN' }).state;
  const i = s.prep.board.findIndex((o) => o.z === 1);
  assert.ok(i >= 0, 'the board has a zone 1 contract');
  s = R.step(s, { type: 'TAKE_CONTRACT', index: i }).state;
  s = R.step(s, { type: 'SET_OUT' }).state;
  return s;
}
const held = (s) => R.contractView(s).contracts.find((c) => c.status === 'active');

test('contractView: a held contract has no `lost` while its sites are open, and lost when the Dimming took the places it needs', () => {
  const s = holding();
  const c0 = held(s);
  assert.ok(c0, 'a held contract of this zone');
  assert.equal(c0.lost, undefined);
  // the Dimming takes the whole zone (the clock far on): every site is Dimmed, nothing won
  const late = R.deserialize(R.serialize(s), CONTENT);
  late.zone.start -= 10000;
  const c1 = held(late);
  assert.equal(c1.lost, true);
  assert.equal(c1.status, 'active', 'the engine keeps it held until the zone is left');
  assert.equal(c1.progress, 0);
});

test('the tracker, the leave ask and the notice: Lost to the Dimming, once', () => {
  const s = holding();
  const late = R.deserialize(R.serialize(s), CONTENT);
  late.zone.start -= 10000;
  const b = createBridge({ seed: 1 });
  b.testLoad(R.serialize(late));
  const v = b.view;
  const c = v.contracts.contracts.find((x) => x.status === 'active');
  assert.equal(c.lost, true);
  assert.equal(progressText(c), LOST_TO_DIMMING);
  assert.deepEqual(expiringHere(v), [], 'nothing left to lose: leaving asks nothing for it');
  // the first step after it says so, once (the bridge's notice: a 'contract' event 'lost', as a toast and a log line)
  const first = b.dispatch({ type: 'ENGINE', action: { type: 'LEAVE_HUB' } });
  const said = (r) => (r.events || []).filter((e) => e.t === 'msg' && e.text.startsWith(LOST_TO_DIMMING));
  assert.equal(first.ok, true);
  assert.equal(said(first).length, 1, 'said at once');
  assert.match(said(first)[0].text, /^Lost to the Dimming: /);
  assert.equal(said(first)[0].kind, 'warn');
  const second = b.dispatch({ type: 'ENGINE', action: { type: 'LEAVE_HUB' } });
  assert.equal(said(second).length, 0, 'not said twice');
});

test('nearestGate and the chip: no Bell charge left after the demo end', () => {
  const nodes = [{ id: 0, closed: false }, { id: 1 }, { id: 2 }, { id: 3, closed: false }, { id: 4, closed: false }];
  const edges = [[0, 1], [1, 2], [2, 3], [0, 4]];
  const v = (pos, charges, closedFar = false) => ({ zone: { exp: { pos, nodes: nodes.map((n) => (n.id === 4 && closedFar ? { ...n, closed: true } : n)), edges, roads: [3, 4], bell: { charges, hidden: false } } } });
  // R4-4: `path` lists the places from the hero's to the Road's (the map draws it)
  assert.deepEqual(nearestGate(v(0, 0)), { id: 4, hops: 1, path: [0, 4] });
  assert.deepEqual(nearestGate(v(2, 0)), { id: 3, hops: 1, path: [2, 3] });
  assert.deepEqual(nearestGate(v(3, 0)), { id: 3, hops: 0, path: [3] });
  assert.deepEqual(nearestGate(v(0, 0, true)), { id: 3, hops: 3, path: [0, 1, 2, 3] }, 'a closed Road is not a way out');
  assert.equal(nearestGate({ zone: { exp: { pos: 0, nodes, edges, roads: [] } } }), null);
  assert.equal(bellLeft(v(0, 0)), false);
  assert.equal(bellLeft(v(0, 1)), true);
  assert.equal(bellLeft({ zone: { exp: { bell: { charges: 1, hidden: true } } } }), false);
  assert.match(DEMO_TEXT.progressDoneRoad, /nearest Road/);
  assert.match(DEMO_TEXT.progressDoneRoad, /gold path/); // R4-4: the route is drawn
});

test('bellFightInfo: the same fight reads the same word at hero level 2 and 3 (R3-5)', () => {
  const two = [{ name: 'Stonewall Sentinel' }, { name: 'Furrow Boar' }];
  const w = (hero) => bellFightInfo({ level: 5, hero, enemies: two }).word;
  assert.equal(w(2), 'Deadly');
  assert.equal(w(3), 'Deadly');
  assert.equal(w(4), 'High');
});
