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
      const order = C.ENGINE_ASSUMPTION.AUTO_BAR_ORDER[cls].filter((id) => bar.includes(id));
      assert.deepEqual(bar, order, cls);
      for (let i = 0; i < 200 && !s.fight; i++) { const a = R.autoAction(s); assert.notEqual(a.type, 'SET_BAR', `${cls}: ${JSON.stringify(a)}`); s = R.step(s, a).state; }
    }
  });
});
