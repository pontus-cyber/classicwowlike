// R6-1 item 1 (docs/feedback/2026-12-03-blind-demo-r6-skipper.md, problem 1): Autoplay "fights and walking" (R.walkAction)
// left zone 1 at once in run 1 and met the finale at hero level 1. A walking run 1 must meet the finale at the planner's hero
// level, plus or minus one, on the same seeds (demo gates, a fresh profile with the guide skipped, every class).
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { R, C, newRunFor } from '../../sim/lib/engine.mjs';
import { createBot } from '../../sim/bots/index.mjs';

const SEEDS = [9701, 9702, 9703, 9704];
const CLASSES = ['rogue', 'mage', 'hunter'];
const run1 = (cls, seed) => newRunFor({ classId: cls, petId: cls === 'hunter' ? 'ridgewolf' : null, seed, profile: { ...R.newProfile(), guide: 'skipped' }, mapMode: 'expedition', prep: true, tutorial: false });
/** The hero and power level when the finale first starts (null: it never did), playing `choose` from run 1's start. */
function finaleLevel(cls, seed, choose) {
  const s = run1(cls, seed);
  for (let n = 0; n < 20000 && s.phase !== 'ENDED' && s.phase !== 'SUMMARY'; n++) {
    const ev = R.stepInPlace(s, choose(s));
    if (ev.some((e) => e.t === 'finale')) return { hero: s.player.heroLevel, power: s.player.level };
  }
  return null;
}

describe('R6-1 item 1: walking meets the finale at the planner\'s hero level (demo gates, run 1)', () => {
  let saved;
  before(() => { saved = { ...C.GATES }; R.applyDemo(); });
  after(() => { R.setGates(saved); });
  test('run 1, every class, four seeds: |walking - planner| <= 1 hero level, and walking never meets him at hero 1 when the planner does not', () => {
    const rows = [];
    for (const cls of CLASSES) for (const seed of SEEDS) {
      const bot = createBot('planner', { classId: cls, seed, tree: cls === 'mage' ? 1 : 2 });
      const p = finaleLevel(cls, seed, (s) => bot.choose(s));
      const w = finaleLevel(cls, seed, (s) => R.walkAction(s));
      rows.push(`${cls} ${seed}: planner ${p ? p.hero : '-'} walking ${w ? w.hero : '-'}`);
      if (!p || !w) continue;
      assert.ok(Math.abs(w.hero - p.hero) <= 1, rows.join('; '));
      if (p.hero > 1) assert.ok(w.hero > 1, rows.join('; '));
    }
    assert.ok(rows.filter((r) => !/-/.test(r.split(':')[1])).length >= 3, `runs that meet the finale both ways: ${rows.join('; ')}`);
  });
});
