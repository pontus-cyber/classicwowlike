// Demo blind round 3, R3-6 "Smaller" (docs/feedback/2026-11-28-blind-demo-r3-*.md; docs/handoffs/ui-2026-11-29b.md; draft): the pure
// parts in Node. The "+0" upgrade, the once-per-screen sentence, the log sentences of the two enemy lines, the Hunter's weapon
// names (bows, gated to Legacy runs and the demo so the full game's run hashes keep their names). The browser checks are
// ui-regress part AI.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
const { upgradeInfo } = await import('../../src/ui/engine-bridge.js');
const T = await import('../../src/ui/ui-text.js');
const { ITEM_NAMES } = await import('../../src/content/item-names.js');
const { weaponKindOf } = await import('../../src/ui/art-icons.js');

const gear = (uid, over = {}) => ({ uid, kind: 'gear', slot: 'chest', stats: { sta: 2 }, ...over });

test('an item whose score gain shows as +0 is not an upgrade; a real gain and an empty slot are', () => {
  const score = (x) => (x ? x.score : 0);
  assert.equal(upgradeInfo(gear('a', { score: 10.04 }), gear('b', { score: 10 }), 'agi', score).up, false);
  assert.equal(upgradeInfo(gear('a', { score: 10.06 }), gear('b', { score: 10 }), 'agi', score).up, true);
  assert.equal(upgradeInfo(gear('a', { score: 3 }), null, 'agi', score).up, true, 'an empty slot is an upgrade');
  assert.equal(upgradeInfo(gear('a', { score: 9 }), gear('b', { score: 10 }), 'agi', score).up, false);
});

test('the two enemy log lines are sentences with the reason in words, not "A -> B (why)"', () => {
  const l1 = T.replaceLine('The Cultist', 'Mend', 'Strike', 'no wounded ally');
  assert.equal(l1, 'The Cultist has no wounded ally, so it uses Strike instead of Mend.');
  assert.ok(!/->|\(/.test(l1));
  assert.match(T.replaceLine('The Cultist', 'Mend', 'Strike', 'something new'), /^The Cultist cannot use Mend now, so it uses Strike\.$/);
  const l2 = T.stoppedLine('The Brute', 'Frenzy', 'FROZEN', false);
  assert.equal(l2, 'The Brute is frozen: its Frenzy is stopped.');
  assert.ok(!/\(/.test(l2));
  assert.match(T.stoppedLine('The Brute', 'Frenzy', 'STUN', true), /It is off balance!$/);
});

test('the Hunter\'s weapon names are bows, and every one has the bow icon', () => {
  for (const band of ITEM_NAMES) {
    const list = band.weapon && band.weapon.hunter;
    assert.ok(Array.isArray(list) && list.length >= 3, 'three or more Hunter weapon names per band');
    for (const n of list) assert.equal(weaponKindOf(n), 'bow', `${n} is a bow`);
  }
});

test('the junk row text counts what was sold', () => {
  assert.equal(T.junkRowText(1), '1 junk item sold');
  assert.equal(T.junkRowText(2), '2 junk items sold');
});

test('told(): the first owner of a sentence on a screen has it, also when its tip is built again; the others do not; a new screen starts over', async () => {
  const { told } = await import('../../src/ui/tooltip.js');
  const ctx = (phase, node = null) => ({ view: { phase, zone: { idx: 2 }, node, loot: null } });
  assert.equal(told(ctx('MAP'), 'dimmed', 7), true);
  assert.equal(told(ctx('MAP'), 'dimmed', 7), true, 'the same tip again');
  assert.equal(told(ctx('MAP'), 'dimmed', 9), false, 'another node on the same screen');
  assert.equal(told(ctx('MAP'), 'quest', 9), true, 'another sentence is its own');
  assert.equal(told(ctx('NODE', { id: 7 }), 'dimmed', 9), true, 'a new screen starts over');
});
