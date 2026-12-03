// R6-6 (docs/handoffs/design-2026-12-03-r6.md 6, D201, draft; GATES.bagsDemo): the vendor's SELL_SPARE also sells old gear
// (never a worn piece, never a piece the upgrade arrow marks), with its list and total in spareView first; a chosen reward
// always reaches the bags with full bags (junk sold, else the lowest-scoring old piece, else taken as gold; with Equip now
// the replaced piece), never the loot window; R.rewardRoom names the trade before the pick. Off (the full game): unchanged.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../../src/rules.js';
import { CONTENT } from '../../src/content/index.js';
import { isOldGear, oldGear, itemScore, bagCapacity, sellValue } from '../../src/engine/items.js';
import { upgradeInfo } from '../../src/ui/engine-bridge.js';
import { nextFloat, STREAM } from '../../src/rng.js';

const C = R.C;
const PET = (c) => (c === 'hunter' ? 'ridgewolf' : null);
function withGates(demo) {
  let saved = null;
  before(() => { saved = { ...C.GATES }; if (demo) R.applyDemo(); });
  after(() => { R.setGates(saved); });
}
const later = (classId) => R.debug.setHero({ ...R.newProfile(), runs: 2, welcome: true, guide: 'done' }, classId, { level: 3, xp: 0 });
/** The first item-reward stage of an autoplay run (a later demo profile): the state just before CHOOSE_REWARD. */
function atReward(classId, seed) {
  let s = R.step(R.newRun({ classId, petId: PET(classId), seed, content: CONTENT, profile: later(classId) }), { type: 'START_RUN' }).state;
  for (let n = 0; n < 6000; n++) {
    if (s.node && s.node.stage === 'reward' && s.node.rewards.length && s.node.rewards[0].kind === 'items') return s;
    const a = R.autoAction(s); if (!a) return null;
    s = R.step(s, a).state;
    if (s.phase === 'SUMMARY' || s.phase === 'ENDED') return null;
  }
  return null;
}
/** A copy of a worn piece with other stats (a bag piece). */
const piece = (worn, uid, stats, slot = worn.slot) => ({ ...worn, uid, slot, name: `Test ${uid}`, stats: { AGI: 0, INT: 0, STA: 0, SPI: 0, ...stats }, power: 0, crit: 0, bonusArmor: 0 });
/** Keep only the consumables, then fill the bags to capacity with clones of the first consumable (one per slot, kept apart). */
function fill(s) { s.player.bag = s.player.bag.filter((x) => x.kind === 'cons'); const c = s.player.bag.find((x) => x.kind === 'cons') || { kind: 'cons', id: 'healing_draught', qty: 1, name: 'Healing Draught' }; let k = 0; while (s.player.bag.length < bagCapacity(s)) s.player.bag.push({ ...c, uid: `f${k++}`, qty: C.CONSUMABLE[c.id].stack }); return s; }

describe('R6-6 6.1: old gear at the vendor (demo)', () => {
  withGates(true);
  function atVendor(stats) {
    let s = R.debug.build({ content: CONTENT, classId: 'mage', zone: 1, level: 3, seed: 2 }).state;
    s.demo = s.demo || { on: true };
    const w = s.player.equipped.chest;
    s.player.bag.push({ uid: 'j1', kind: 'junk', name: 'Bent Nail', level: 3, qty: 2 }, ...stats.map(([uid, st]) => piece(w, uid, st)));
    return R.step(s, { type: 'SERVICE', service: 'vendor' }).state;
  }
  test('spareView lists junk, unusable and old gear with prices; SELL_SPARE sells exactly those for the total shown', () => {
    const s = atVendor([['agi', { AGI: 9 }], ['low', { INT: 1 }], ['up', { INT: 400, STA: 400 }]]);
    assert.ok(R.C.GATES.bagsDemo && s.demo, 'a demo run with the switch on');
    const v = R.spareView(s);
    assert.deepEqual(v.items, ['j1', 'agi', 'low']);
    assert.equal(v.old, 1); assert.equal(v.oldGear, true);
    assert.deepEqual(v.rows.map((r) => r.uid), v.items);
    assert.equal(v.rows.reduce((a, r) => a + r.value, 0), v.gold, 'the rows add up to the total');
    const r = R.step(s, { type: 'SELL_SPARE' });
    assert.equal(r.state.player.gold - s.player.gold, v.gold);
    const left = r.state.player.bag.map((x) => x.uid);
    assert.ok(left.includes('up'), 'an upgrade is never sold');
    assert.ok(!left.includes('low') && !left.includes('agi') && !left.includes('j1'));
    assert.equal(r.state.player.equipped.chest.uid, s.player.equipped.chest.uid, 'the worn piece stays worn');
  });
  test('200 seeded bags: the old-gear list never holds a worn piece or a piece the arrow marks as an upgrade', () => {
    const base = R.debug.build({ content: CONTENT, classId: 'hunter', zone: 1, level: 4, seed: 3 }).state;
    base.demo = base.demo || { on: true };
    const rng = STREAM.dev ? STREAM.dev(77) : null;
    let seen = 0;
    for (let k = 0; k < 200; k++) {
      const s = R.debug.build({ content: CONTENT, classId: ['hunter', 'mage', 'rogue'][k % 3], zone: 1 + (k % 2), level: 2 + (k % 5), seed: 100 + k }).state;
      s.demo = s.demo || { on: true };
      const slots = Object.keys(s.player.equipped).filter((x) => s.player.equipped[x]);
      for (let i = 0; i < 6; i++) {
        const sl = slots[(k + i) % slots.length]; const w = s.player.equipped[sl];
        const f = rng ? nextFloat(rng) : ((k * 7 + i * 13) % 17) / 17;
        const st = { ...w.stats }; for (const key of Object.keys(st)) st[key] = Math.round(st[key] * (0.4 + 1.3 * f));
        s.player.bag.push(piece(w, `b${k}_${i}`, st, sl));
      }
      if (k % 4 === 0) { const sl = slots[0]; s.player.bag.push({ ...s.player.equipped[sl] }); } // a twin of a worn piece (same uid)
      const primary = R.C.CLASS[s.player.classId].primary.toLowerCase();
      for (const it of oldGear(s)) {
        seen += 1;
        const worn = s.player.equipped[it.slot];
        assert.ok(worn && worn.uid !== it.uid, 'never a worn piece');
        const view = { ...it, stats: Object.fromEntries(Object.entries(it.stats).map(([a, b]) => [a.toLowerCase(), b])) };
        const up = upgradeInfo(view, worn, primary, (x) => (!x ? 0 : itemScore(x === view ? it : x, s.player.classId)));
        assert.equal(up.up, false, `${it.uid} is marked as an upgrade by the arrow`);
      }
      // and the other way: every bag piece the arrow does not mark, for a worn slot, is listed
      for (const it of s.player.bag.filter((x) => x.kind === 'gear')) {
        const worn = s.player.equipped[it.slot];
        const view = { ...it, stats: Object.fromEntries(Object.entries(it.stats).map(([a, b]) => [a.toLowerCase(), b])) };
        const up = upgradeInfo(view, worn, primary, (x) => (!x ? 0 : itemScore(x === view ? it : x, s.player.classId)));
        if (worn && worn.uid !== it.uid && !up.up && !up.off) assert.ok(isOldGear(s, it), `${it.uid} not listed`);
      }
    }
    assert.ok(seen > 100, `old pieces checked: ${seen}`);
  });
});

describe('R6-6 6.1: the full game keeps SELL_SPARE as it was', () => {
  withGates(false);
  test('no old gear in the list, oldGear false', () => {
    let s = R.debug.build({ content: CONTENT, classId: 'mage', zone: 1, level: 3, seed: 2 }).state;
    s.player.bag.push(piece(s.player.equipped.chest, 'low', { INT: 1 }), { uid: 'j1', kind: 'junk', name: 'Bent Nail', level: 3, qty: 1 });
    s = R.step(s, { type: 'SERVICE', service: 'vendor' }).state;
    const v = R.spareView(s);
    assert.deepEqual(v.items, ['j1']); assert.equal(v.oldGear, false);
  });
});

describe('R6-6 6.2: a chosen reward always reaches the bags (demo)', () => {
  withGates(true);
  let base = null;
  before(() => { base = atReward('mage', 5) || atReward('hunter', 6); });
  const pick = (s, index = 0, equip = false) => R.step(s, { type: 'CHOOSE_REWARD', index, ...(equip ? { equip: true } : {}) });
  const reward = (s, i = 0) => s.node.rewards[0].items[i];
  test('a reward stage was found in a demo run', () => { assert.ok(base && base.demo, 'reward stage'); });
  test('bags with room: no trade, the reward goes to the bags (rewardRoom null per choice)', () => {
    const rr = R.rewardRoom(base);
    assert.ok(Array.isArray(rr) && rr.every((x) => x.take === null));
    const r = pick(base); assert.ok(r.state.player.bag.some((x) => x.uid === reward(base).uid));
  });
  test('full bags with junk: the junk is sold first, the reward reaches the bags', () => {
    const s = fill(structuredClone(base));
    s.player.bag[s.player.bag.length - 1] = { uid: 'jj', kind: 'junk', name: 'Bent Nail', level: 3, qty: 2 };
    const plan = R.rewardRoom(s)[0].take;
    assert.equal(plan.kind, 'junk'); assert.deepEqual(plan.items, ['jj']);
    const r = pick(s);
    assert.ok(r.state.player.bag.some((x) => x.uid === reward(s).uid), 'in the bags');
    assert.ok(!(r.state.loot || []).some((x) => x.uid === reward(s).uid), 'not in the loot window');
    assert.ok(!r.state.player.bag.some((x) => x.kind === 'junk'));
    assert.equal(r.state.player.gold - s.player.gold, plan.value);
    assert.ok(r.events.some((e) => e.t === 'room' && e.how === 'junk'));
  });
  test('full bags, no junk, old gear: the lowest-scoring old piece is sold', () => {
    const s = fill(structuredClone(base));
    const w = s.player.equipped.chest;
    s.player.bag.splice(-2, 2, piece(w, 'old1', { INT: 2, AGI: 0 }), piece(w, 'old0', {}));
    const plan = R.rewardRoom(s)[0].take;
    assert.equal(plan.kind, 'old'); assert.equal(plan.item, 'old0', 'the lowest score first');
    const r = pick(s);
    const bag = r.state.player.bag.map((x) => x.uid);
    assert.ok(bag.includes(reward(s).uid) && !bag.includes('old0') && bag.includes('old1'));
    assert.equal(r.state.player.gold - s.player.gold, plan.value);
    assert.ok(!(r.state.loot || []).length);
  });
  test('full bags, nothing to sell: the reward is taken as its vendor price', () => {
    const s = fill(structuredClone(base));
    const plan = R.rewardRoom(s)[0].take;
    assert.equal(plan.kind, 'gold'); assert.equal(plan.value, sellValue(s, reward(s)));
    const r = pick(s);
    assert.ok(!r.state.player.bag.some((x) => x.uid === reward(s).uid));
    assert.ok(!(r.state.loot || []).some((x) => x.uid === reward(s).uid), 'never the loot window');
    assert.equal(r.state.player.gold - s.player.gold, plan.value);
    assert.ok(r.events.some((e) => e.t === 'loot' && e.to === 'gold'));
  });
  test('Equip now with full bags and nothing to sell: the reward is worn and the replaced piece sold', () => {
    const s = fill(structuredClone(base));
    const i = s.node.rewards[0].items.findIndex((x) => x.kind === 'gear' && s.player.equipped[x.slot]);
    assert.ok(i >= 0, 'a gear choice for a worn slot');
    const it = reward(s, i); const old = s.player.equipped[it.slot];
    const plan = R.rewardRoom(s)[i].equip;
    assert.equal(plan.kind, 'replaced'); assert.equal(plan.item, old.uid);
    const r = pick(s, i, true);
    assert.equal(r.state.player.equipped[it.slot].uid, it.uid);
    assert.ok(!r.state.player.bag.some((x) => x.uid === old.uid) && !(r.state.loot || []).length);
    assert.equal(r.state.player.gold - s.player.gold, plan.value);
  });
});

describe('R6-6 6.2: the full game keeps the loot window', () => {
  withGates(false);
  test('rewardRoom is null and a full-bag pick goes to the loot window', () => {
    let saved = { ...C.GATES }; R.applyDemo();
    const s0 = atReward('mage', 5) || atReward('hunter', 6);
    R.setGates(saved);
    const s = fill(structuredClone(s0));
    assert.equal(R.rewardRoom(s), null);
    const r = R.step(s, { type: 'CHOOSE_REWARD', index: 0 });
    assert.ok((r.state.loot || []).some((x) => x.uid === s.node.rewards[0].items[0].uid));
  });
});
