// R6-1 (docs/feedback/2026-12-03-blind-demo-r6-skipper.md): item 5, a demo hero's first bar is in autoplay's order, so
// the hub's 1 and 2 are the fight's 1 and 2 (Autoplay used to swap them at the hub with SET_BAR).
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../../src/rules.js';
import { CONTENT } from '../../src/content/index.js';

const C = R.C;
const start = (cls, profile) => R.step(R.newRun({ classId: cls, petId: cls === 'hunter' ? 'ridgewolf' : null, seed: 5, content: CONTENT, profile }), { type: 'START_RUN' }).state;

describe('R6-1 item 5 (demo gates)', () => {
  let saved;
  before(() => { saved = { ...C.GATES }; R.applyDemo(); });
  after(() => { R.setGates(saved); });
  test('run 1, every class: the first bar is autoplay\'s order, and autoplay sends no SET_BAR before its first fight', () => {
    for (const cls of ['rogue', 'mage', 'hunter']) {
      let s = start(cls, { ...R.newProfile(), guide: 'skipped' });
      const bar = s.player.bar.filter(Boolean);
      const order = ((C.GATES.rotationDemo && C.ROTATION_BAR_ORDER[cls]) || C.ENGINE_ASSUMPTION.AUTO_BAR_ORDER[cls]).filter((id) => bar.includes(id)); // R6-2: the rotation's order
      assert.deepEqual(bar, order, cls);
      for (let i = 0; i < 200 && !s.fight; i++) { const a = R.autoAction(s); assert.notEqual(a.type, 'SET_BAR', `${cls}: ${JSON.stringify(a)}`); s = R.step(s, a).state; }
    }
  });

  test('item 8: walking goes for the held contract\'s places (most taken contracts complete, few expire); contractView says lostIn', () => {
    const tot = { taken: 0, completed: 0, expired: 0 }; let seenLostIn = false;
    for (const cls of ['rogue', 'mage']) for (let k = 0; k < 4; k++) {
      const profile = R.debug.setHero({ ...R.newProfile(), runs: 2, welcome: true, guide: 'done' }, cls, { level: 3, xp: 0 });
      let s = R.step(R.newRun({ classId: cls, seed: 9800 + k, content: CONTENT, profile, mapMode: 'expedition', prep: true }), { type: 'START_RUN' }).state;
      for (let n = 0; n < 30000 && s.phase !== 'ENDED' && s.phase !== 'SUMMARY'; n++) {
        if (!seenLostIn && s.phase === 'MAP') { const cv = R.contractView(s); if (cv && cv.contracts.some((c) => c.status === 'active' && typeof c.lostIn === 'number' && c.lostIn >= 0)) seenLostIn = true; }
        s = R.step(s, R.walkAction(s)).state;
      }
      const c = R.summary(s).expedition.contracts;
      tot.taken += c.taken; tot.completed += c.completed; tot.expired += c.expired;
    }
    assert.ok(tot.taken > 0 && tot.completed >= 0.8 * tot.taken && tot.expired <= 0.15 * tot.taken, JSON.stringify(tot));
    assert.ok(seenLostIn, 'an active contract shows the tolls until it is lost');
  });
});
