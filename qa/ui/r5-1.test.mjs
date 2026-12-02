// Blind demo round 5 fixes, R5-1 (BACKLOG 2026-12-02; docs/feedback/2026-12-02-blind-demo-r5-*; D186), the bridge's and the
// text tables' side in Node; lines draft. Item 1: a demo run's view has heatView `off`, no arrival carry-over line and no
// summary heat card data marked on; item 2: the loot window names the carry limit (fit `carry`) and Take all's log line says
// it; item 5: the vendor view's `spare` and one SELL_SPARE with one log line; items 6, 8, 12, 13: the new lines. The
// browser side (screenshots, the bags' place, the tooltip under a still pointer) is in docs/handoffs/engine-2026-12-02-r5-1.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
const R = await import('../../src/rules.js');
const { CONTENT } = await import('../../src/content/index.js');
const { createBridge } = await import('../../src/ui/engine-bridge.js');
const TXT = await import('../../src/ui/ui-text.js');
const { arrivalLine } = await import('../../src/ui/heat.js');
const { elitePeril, farText, DIMMED_LOST, DIMMED_ROAD } = await import('../../src/ui/screens.js');
const { lv } = await import('../../src/ui/util.js');
const C = R.C;

const loaded = (s) => { const b = createBridge({ seed: 2 }); b.testLoad(R.serialize(s)); return b; };

test('item 1 (D186): a demo run\'s view says the heat layer is off; no carry-over line', () => {
  const saved = { ...C.GATES };
  try {
    R.applyDemo();
    let s = R.debug.build({ content: CONTENT, classId: 'mage', zone: 2, level: 3, seed: 2 }).state;
    const b = loaded(s);
    assert.equal(b.view.heat.off, true);
    assert.equal(b.view.heat.state, 'clear');
    const hv = { ...b.view.heat, z: 2, carry: { cumulative: true, carried: -5, share: 20 } };
    assert.equal(arrivalLine(hv), '', 'no "tolls to spare" in the demo');
    assert.notEqual(arrivalLine({ ...hv, off: undefined }), '', 'the full game keeps it');
    s = R.step(s, { type: 'LEAVE_HUB' }).state;
    assert.equal(loaded(s).view.zone.exp.dim.fights, false);
  } finally { R.setGates(saved); }
  assert.equal(DIMMED_LOST, 'Dimmed: what it held is lost.');
  assert.equal(DIMMED_ROAD, 'Dimmed, but the Road can still be taken.');
});

test('item 2: an Ember of Return over the carry limit is named as such, not as full bags', () => {
  const s = R.debug.build({ content: CONTENT, classId: 'hunter', zone: 1, level: 3, seed: 2 }).state;
  s.player.bag.push({ uid: 'e1', kind: 'cons', id: 'ember_of_return', qty: 1 });
  s.loot.push({ uid: 'e2', kind: 'cons', id: 'ember_of_return', qty: 1 });
  const b = loaded(s);
  assert.deepEqual(b.view.loot.fit, { take: 0, left: 1, carry: ['Ember of Return'] });
  assert.equal(TXT.carryLine(['Ember of Return']), 'You can carry only one Ember of Return: this one stays behind.');
  const t = b.dispatch({ type: 'LOOT_TAKE_ALL' });
  assert.ok(t.ok);
  const lines = t.events.filter((e) => e.t === 'msg').map((e) => e.text);
  assert.deepEqual(lines, ['Left behind (you carry one already): Ember of Return.']);
  assert.ok(!lines.some((l) => /bags full|bags are full/i.test(l)));
});

test('item 5: the vendor view lists what one press sells, and the press sells it in one log line', () => {
  let s = R.debug.build({ content: CONTENT, classId: 'mage', zone: 1, level: 3, seed: 2 }).state;
  const g = s.player.equipped.chest;
  s.player.bag.push({ uid: 'j1', kind: 'junk', name: 'Bent Nail', level: 3, qty: 2 }, { ...g, uid: 'x1', name: 'Harvest Knife', stats: { AGI: 6, INT: 0, STA: 0, SPI: 0 } });
  s = R.step(s, { type: 'SERVICE', service: 'vendor' }).state;
  // the bridge sells junk itself when a vendor opens (2026-11-20); load the state with the vendor already open
  const b = loaded(s);
  const sp = b.view.node.spare;
  assert.ok(sp, 'the vendor view carries spare');
  assert.equal(sp.gear, 1);
  assert.ok(sp.names.includes('Harvest Knife'));
  assert.equal(TXT.spareLabel({ junk: 2, gear: 1, count: 3 }), 'Sell junk and unusable gear: 3 items');
  assert.equal(TXT.spareLabel({ junk: 0, gear: 1, count: 1 }), 'Sell unusable gear: 1 item');
  const gold0 = b.view.player.gold;
  const r = b.dispatch({ type: 'SELL_SPARE' });
  assert.ok(r.ok, r.error);
  assert.equal(r.events.filter((e) => e.t === 'sell').length, 1, 'one log line');
  assert.equal(b.view.player.gold - gold0, sp.gold);
  assert.ok(!b.view.player.bag.some((x) => x && x.uid === 'x1'));
  assert.equal(b.view.node.spare, null);
  assert.equal(b.dispatch({ type: 'SELL_SPARE' }).ok, false);
});

test('items 6, 8, 9, 13: the new lines', () => {
  assert.match(TXT.AUTO_MAP_LINE, /plays the fights/);
  assert.match(TXT.AUTO_MAP_LINE, /You pick the next place/);
  const W = TXT.EXIT_WORDS;
  assert.match(W.bellDiff, /any place/);
  assert.match(W.roadDiff, /^Same as clicking this rim exit/);
  assert.match(W.signDiff, /^A rim exit is a Road/);
  assert.match(W.sameDemo, /do the same: both end this run/);
  assert.match(TXT.GUIDE_OFF_LINE, /no first-time hints/);
  assert.equal(farText(2), '2 steps away: walk next to it first');
});

test('item 12: an elite well above the hero is a hard or deadly fight, with its line', () => {
  assert.equal(elitePeril(3, 1), null, 'two power levels up: not asked');
  assert.equal(elitePeril(4, 1).tier, 'hard');
  assert.equal(elitePeril(6, 1).tier, 'deadly');
  assert.equal(elitePeril(1, 1, { hard: true, lost: 3, tries: 3 }).tier, 'hard', 'the danger cue alone asks too');
  const pr = elitePeril(6, 1);
  assert.equal(pr.gap, lv(6) - lv(1), 'the gap on the shown scale (the hero scale in a Legacy view)');
  assert.equal(TXT.perilLine({ ...pr, gap: 2 }, 3, 1), 'Deadly for you: level 3, two levels above you (level 1). It can kill you in one fight.');
});
