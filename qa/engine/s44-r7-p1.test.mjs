// R7 phase 1 (docs/handoffs/design-2026-12-12-r7.md, D209; draft), the engine's side, every case in a demo run (C.DEMO_GATES)
// unless it says otherwise:
// R7-4a  the next spells at hero 2 (GATES.fightsDemo, DEMO_SPELL_FIGHTS): learned at the level-up to hero 2, free, on the bar;
//        Mend Companion stays at hero 3; the full game and fightsDemo off keep the old levels.
// Later items add their checks below.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../../src/rules.js';
import { CONTENT } from '../../src/content/index.js';

const C = R.C;
const PET = (c) => (c === 'hunter' ? 'ridgewolf' : null);
const ended = (s) => s.phase === 'SUMMARY' || s.phase === 'ENDED';
/** The demo's switches for the enclosing describe (and `extra` on top); every switch restored after it. */
function demoGates(extra = {}) {
  let saved = null;
  before(() => { saved = { ...C.GATES }; R.applyDemo(); Object.assign(C.GATES, extra); });
  after(() => { R.setGates(saved); });
}
const later = (classId, H = 1, xp = 0) => R.debug.setHero({ ...R.newProfile(), runs: 2, welcome: true, guide: 'done' }, classId, { level: H, xp });
const start = (classId, seed, profile) => R.step(R.newRun({ classId, petId: PET(classId), seed, content: CONTENT, profile, mapMode: 'expedition', prep: true }), { type: 'START_RUN' }).state;
/** Autoplay a run until `stop(state, events)` or its end; returns { s, hit } (hit: the step's events where stop held). */
function autoUntil(s, stop, max = 20000) {
  for (let n = 0; n < max && !ended(s); n++) {
    const a = R.autoAction(s); if (!a) break;
    const r = R.step(s, a); s = r.state;
    if (stop(s, r.events)) return { s, hit: r.events };
  }
  return { s, hit: null };
}

describe('R7-4a: the next spells at hero 2 (fightsDemo)', () => {
  demoGates();
  const NEW = { rogue: ['shadowstep_strike', 'throat_jab'], mage: ['rime_burst'], hunter: ['mark_prey', 'muzzle_shot'] };
  test('learn levels: power 3 (hero 2) for the five; Mend Companion stays at hero 3', () => {
    assert.equal(R.powerOfLevel(2), 3);
    for (const id of Object.values(NEW).flat()) assert.equal(C.SPELL[id].lvl, 3, id);
    assert.equal(C.SPELL.mend_companion.lvl, 6);
  });
  for (const cls of Object.keys(NEW)) {
    test(`${cls}: the level-up to hero 2 learns ${NEW[cls].join(', ')} free, on the bar`, () => {
      const s0 = start(cls, 31, later(cls, 1, C.HERO_XP_DEMO[0] - 1));
      for (const id of NEW[cls]) assert.equal(s0.player.spells[id], undefined, `${id} not known at hero 1`);
      const { s, hit } = autoUntil(s0, (st, ev) => ev.some((e) => e.t === 'levelUp' && e.heroLevel === 2));
      assert.ok(hit, 'level 2 reached');
      const learns = hit.filter((e) => e.t === 'learn');
      assert.deepEqual(learns.map((e) => e.spell).sort(), [...NEW[cls]].sort());
      for (const e of learns) { assert.equal(e.free, true); assert.equal(e.by, 'level'); }
      for (const id of NEW[cls]) assert.ok(s.player.bar.includes(id), `${id} on the bar`);
    });
  }
  test('a hero 2 starts the run with them (the start camp teaches what the level allows)', () => {
    for (const cls of Object.keys(NEW)) {
      const s = start(cls, 5, later(cls, 2));
      for (const id of NEW[cls]) assert.ok(s.player.spells[id], `${cls} ${id}`);
      if (cls === 'hunter') assert.ok(!s.player.spells.mend_companion);
    }
  });
});

describe('R7-4a: fightsDemo off and the full game keep the old learn levels', () => {
  test('demo without fightsDemo: hero 3 (power 4 or 6); full game: 4, 6, 10, 4, 12', () => {
    const saved = { ...C.GATES };
    try {
      R.applyDemo(); C.GATES.fightsDemo = false;
      assert.deepEqual(['shadowstep_strike', 'throat_jab', 'rime_burst', 'mark_prey', 'muzzle_shot'].map((id) => C.SPELL[id].lvl), [4, 6, 6, 4, 6]);
      R.setGates(saved);
      assert.deepEqual(['shadowstep_strike', 'throat_jab', 'rime_burst', 'mark_prey', 'muzzle_shot'].map((id) => C.SPELL[id].lvl), [4, 6, 10, 4, 12]);
      C.GATES.fightsDemo = true; // the switch alone (no demo) changes nothing
      assert.equal(C.SPELL.rime_burst.lvl, 10);
    } finally { R.setGates(saved); }
  });
});
