// R7-7 (docs/handoffs/design-2026-12-12-r7.md 5.2, D209, draft): in a demo run walking (R.walkAction) leaves a free talent point
// to the player; autoAction still spends it, and outside the demo walking spends it as before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { R, C, started, atLevel, tweak } from './helpers.mjs';

test('R7-7 walkAction: no SPEND_TALENT in a demo run, autoAction and the full game unchanged', () => {
  // a hero out of a fight with a free talent point (level 10: points from level 10, rules 6)
  const s = atLevel(started('rogue', { seed: 2 }), 10);
  assert.ok(R.talentPointsFree(s) > 0, 'a free point');
  assert.equal(R.autoAction(s).type, 'SPEND_TALENT', 'autoAction spends it');
  assert.equal(R.walkAction(s).type, 'SPEND_TALENT', 'the full game: walking spends it as before');
  const demo = tweak(s, (x) => { x.demo = true; });
  assert.equal(R.autoAction(demo).type, 'SPEND_TALENT', 'a demo run: autoAction still spends it');
  const w = R.walkAction(demo);
  assert.ok(!w || w.type !== 'SPEND_TALENT', `a demo run: walking leaves it to the player (${JSON.stringify(w)})`);
  assert.equal(R.walkAction(demo) && R.walkAction(demo).type, w && w.type, 'deterministic');
  assert.equal(R.autoAction(demo).type, 'SPEND_TALENT', 'the switch does not stay set after walkAction');
});
