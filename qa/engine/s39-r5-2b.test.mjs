// R5-2b (docs/handoffs/design-2026-12-02-r5.md parts B and C, section 12 for the shown names; D188, D193; draft), the engine's
// side, demo runs only and nothing of it in the full game:
// item 0 (D193): STAGGERED is held at STAGGER_CAP (-60 %) in a danger demo run (GATES.dangerDemo); the full game sums every stack.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../../src/rules.js';
import { CONTENT } from '../../src/content/index.js';
import { answerWindup, windupPct } from '../../src/engine/damage.js';

const C = R.C;
/** The demo's switches for the enclosing describe (`over`: switches set on top); every switch restored after it. */
function demoGates(over = {}) {
  let saved = null;
  before(() => { saved = { ...C.GATES }; R.applyDemo(); Object.assign(C.GATES, over); });
  after(() => { R.setGates(saved); });
}
/** A later profile (no lean first run, no welcome) with the class's hero at level H. */
const later = (classId, H) => R.debug.setHero({ ...R.newProfile(), runs: 2, welcome: true, guide: 'done' }, classId, { level: H, xp: 0 });
/** A debug run of the class's hero at level H in zone `zone`, then an encounter with template tid (its own variant). */
function fight(classId, H, tid, { level = null, seed = 9000, zone = 1, profile = null } = {}) {
  const s = R.debug.build({ content: CONTENT, classId, zone, level: R.powerOfLevel(H), seed, profile: profile || later(classId, H) }).state;
  return R.debug.encounter(s, { ids: [tid], level: level ?? R.powerOfLevel(H) }).state;
}
/** Three wind-ups of enemy 0 stopped (answerWindup as an interrupt does): its STAGGERED status after them. */
function stopThree(s) {
  const ev = [];
  for (let k = 0; k < 3; k++) answerWindup(s, ev, 0, { windup: true, id: 'test', name: 'Test', turn: 2 + 4 * k }, 'interrupt', 'test');
  return { st: s.fight.enemies[0].st.find((x) => x.id === 'STAGGERED'), ev };
}

describe('R5-2b item 0 (D193): STAGGERED is held at STAGGER_CAP in a danger demo run', () => {
  demoGates();
  test('three stopped wind-ups: three stacks, value STAGGER_CAP (not 3 × STAGGER_DMG), `cap` on the status, the damage cut at the cap', () => {
    assert.equal(C.STAGGER_CAP, 0.60);
    const s = fight('rogue', 3, 'z1_gorrak');
    assert.ok(s.fight.danger, 'a danger demo fight');
    const { st, ev } = stopThree(s);
    assert.equal(st.stacks, 3);
    assert.equal(st.value, C.STAGGER_CAP);
    assert.equal(st.cap, C.STAGGER_CAP);
    assert.ok(st.deathblowValue <= st.value);
    assert.equal(windupPct(s.fight.enemies[0].st), -C.STAGGER_CAP);
    assert.deepEqual(ev.filter((e) => e.t === 'stagger').map((e) => e.value), [C.STAGGER_DMG, 2 * C.STAGGER_DMG, C.STAGGER_CAP]);
  });
  test('two stops stay at their sum (2 × STAGGER_DMG = the cap): no `cap` mark', () => {
    const s = fight('mage', 3, 'z1_gorrak');
    const ev = [];
    for (let k = 0; k < 2; k++) answerWindup(s, ev, 0, { windup: true, id: 'test', name: 'Test', turn: 2 }, 'interrupt', 'test');
    const st = s.fight.enemies[0].st.find((x) => x.id === 'STAGGERED');
    assert.equal(st.value, 2 * C.STAGGER_DMG);
    assert.equal(st.cap, undefined);
  });
});

describe('R5-2b item 0: the full game and the demo without dangerDemo sum every stack (unchanged)', () => {
  test('full game (no demo): three stops are 3 × STAGGER_DMG, no `cap`', () => {
    const b = R.debug.build({ content: CONTENT, classId: 'rogue', zone: 1, level: 6, seed: 9000 }).state;
    const s = R.debug.encounter(b, { ids: ['z1_gorrak'], level: 6 }).state;
    assert.ok(!s.fight.danger);
    const { st } = stopThree(s);
    assert.ok(Math.abs(st.value - 3 * C.STAGGER_DMG) < 1e-9);
    assert.equal(st.cap, undefined);
  });
  describe('the demo with dangerDemo off', () => {
    demoGates({ dangerDemo: false });
    test('three stops are 3 × STAGGER_DMG', () => {
      const s = fight('hunter', 3, 'z1_gorrak');
      const { st } = stopThree(s);
      assert.ok(Math.abs(st.value - 3 * C.STAGGER_DMG) < 1e-9);
      assert.equal(st.cap, undefined);
    });
  });
});
