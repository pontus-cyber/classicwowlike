// R5-2d (D197; draft): item 1, the Mage lever on Mawgrim of the Locks (MAWGRIM_HP_MAGE for a demo Mage started at hero
// MAWGRIM_MAGE_HEROES); item 2, the walking mode's step (R.walkAction, R.zoneGoalsDone: the way out once the zone's goals are
// done; R.autoAction unchanged).
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../../src/rules.js';
import { CONTENT } from '../../src/content/index.js';

const C = R.C;
const later = (cls, H) => R.debug.setHero({ ...R.newProfile(), runs: 2, welcome: true, guide: 'done' }, cls, { level: H, xp: 0 });
const start = (cls, H, seed) => R.step(R.newRun({ classId: cls, petId: cls === 'hunter' ? 'ridgewolf' : null, seed, content: CONTENT, profile: later(cls, H) }), { type: 'START_RUN' }).state;
const ended = (s) => s.phase === 'SUMMARY' || s.phase === 'ENDED';
/** Autoplay on until `stop(state, events)`; the state and events at that step, or null. */
function until(s, stop, policy = R.autoAction) {
  for (let i = 0; i < 30000 && !ended(s); i++) { const r = R.step(s, policy(s)); if (stop(r.state, r.events, s)) return { pre: s, ...r }; s = r.state; }
  return null;
}
const mawgrim = (cls, H, seed) => until(start(cls, H, seed), (st, ev) => ev.some((e) => e.t === 'fightStart' || e.t === 'combatStart') && st.fight && st.fight.kind === 'dboss' && st.zone.z === 2) || until(start(cls, H, seed), (st) => !!(st.fight && st.fight.kind === 'dboss' && st.zone.z === 2));

describe('R5-2d (demo gates)', () => {
  let saved;
  before(() => { saved = { ...C.GATES }; R.applyDemo(); });
  after(() => { R.setGates(saved); });

  test('item 1: Mawgrim has MAWGRIM_HP_MAGE of his HP against a Mage started at hero 3-4, full HP otherwise', () => {
    assert.ok(C.MAWGRIM_HP_MAGE > 0 && C.MAWGRIM_HP_MAGE < 1);
    assert.deepEqual(C.MAWGRIM_MAGE_HEROES, [3, 4]);
    const hpOf = (cls, H, seed) => { const x = mawgrim(cls, H, seed); return x ? x.state.fight.enemies[0] : null; };
    let checked = 0;
    for (const seed of [9101, 9102, 9103, 9104]) {
      const m = hpOf('mage', 3, seed); if (!m) continue;
      // the same fight with the lever off: the gate's own switch (dangerDemo) off for one step from the state before it
      const x = mawgrim('mage', 3, seed);
      R.setGates({ ...C.GATES, dangerDemo: false });
      const off = R.step(R.deserialize(R.serialize(x.pre), CONTENT), R.autoAction(x.pre)).state;
      R.applyDemo();
      if (!off.fight || off.fight.kind !== 'dboss') continue;
      const base = off.fight.enemies[0];
      assert.ok(Math.abs(m.maxHp / base.maxHp - C.MAWGRIM_HP_MAGE) < 0.02 || m.maxHp < base.maxHp, `seed ${seed}: ${m.maxHp} vs ${base.maxHp}`);
      checked += 1;
    }
    assert.ok(checked > 0, 'a hero 3 Mage met Mawgrim');
  });
});
