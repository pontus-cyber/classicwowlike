// R7-5c (docs/handoffs/design-2026-12-12-r7.md 3.3, D209, draft): R.upgradeDelta, what a gear piece does for the hero in its
// own numbers (the main attack's average hit, crits included, and maximum health) in place of the item score. Checked against a
// real EQUIP of the same piece: the change damageView and the derived maximum health show after it. Pure: the state never changes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { R, C, started, atLevel, tweak } from './helpers.mjs';

const gear = (uid, slot, stats, extra = {}) => ({ uid, kind: 'gear', slot, rarity: 'uncommon', ilvl: 8, name: uid, stats: { AGI: 0, INT: 0, STA: 0, SPI: 0, ...stats }, power: 0, crit: 0, armor: 0, bonusArmor: 0, wd: 0, affix: null, unique: null, effect: null, ...extra });
/** The run with `it` in the bags (first slot), at level 8, out of a fight. */
const withBag = (cls, it) => tweak(atLevel(started(cls, { seed: 3 }), 8), (x) => { x.player.bag = [it, ...x.player.bag.slice(1)]; });

for (const cls of ['rogue', 'mage', 'hunter']) {
  test(`R7-5c upgradeDelta (${cls}): the numbers a real EQUIP gives, and the state is not changed`, () => {
    const prim = C.CLASS[cls].primary;
    for (const [what, it] of [['main stat', gear('g1', 'hands', { [prim]: 12 })], ['Stamina', gear('g2', 'feet', { STA: 9 })], ['crit', gear('g3', 'ring', {}, { crit: 0.03 })], ['weapon', gear('g4', 'weapon', { [prim]: 4 }, { wd: 30 })]]) {
      const s = withBag(cls, it);
      const before = R.serialize(s);
      const d = R.upgradeDelta(s, it);
      assert.equal(R.serialize(s), before, `${what}: the state is not changed`);
      const after = R.step(s, { type: 'EQUIP', itemId: it.uid }).state;
      const a = R.damageView(s).main.avg; const b = R.damageView(after).main.avg;
      assert.ok(Math.abs(d.dmg - (b / a - 1)) < 1e-3, `${what}: dmg ${d.dmg} against a real EQUIP ${b / a - 1}`);
      assert.equal(d.hp, after.player.d.maxHp - s.player.d.maxHp, `${what}: health`);
      assert.deepEqual([d.dmgNow, d.hpNow], [a, s.player.d.maxHp]);
      if (what === 'Stamina') assert.ok(d.hp > 0 && d.dmg === 0, `${what}: more health, the same damage (${JSON.stringify(d)})`);
      else assert.ok(d.dmg > 0, `${what}: more damage (${JSON.stringify(d)})`);
    }
  });
}

test('R7-5c upgradeDelta: the worn piece itself gives 0 and 0; a weaker piece a loss; not gear or no character: null', () => {
  const s = withBag('rogue', gear('w1', 'chest', { AGI: 1 }));
  const worn = s.player.equipped.weapon;
  assert.ok(worn && worn.wd > 0, 'the started hero wears a weapon');
  assert.deepEqual([R.upgradeDelta(s, worn).dmg, R.upgradeDelta(s, worn).hp], [0, 0]);
  const weak = gear('w2', worn.slot, {});
  const d = R.upgradeDelta(s, weak);
  assert.ok(d.dmg < 0 && d.hp === 0, `a bare weapon in place of ${worn.name}: ${JSON.stringify(d)}`);
  // armour alone is in neither number (the chest of the fixture carries only armour)
  const bare = R.upgradeDelta(s, gear('w3', 'chest', {}));
  assert.deepEqual([bare.dmg, bare.hp], [0, 0], 'a bare chest in place of an armour-only one');
  assert.equal(R.upgradeDelta(s, { uid: 'c', kind: 'cons', id: 'healing_draught', qty: 1 }), null);
  assert.equal(R.upgradeDelta(R.newRun({ classId: 'rogue', seed: 1, content: s.content }), weak), null, 'CREATE: no character');
});
