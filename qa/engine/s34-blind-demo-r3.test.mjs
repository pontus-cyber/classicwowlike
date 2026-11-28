// Demo blind round 3 (docs/feedback/2026-11-28-blind-demo-r3-*.md; BACKLOG 'Demo blind round 3' R3-2, R3-3; docs/specs/demo.md
// 3.3-3.4, draft): the hero's start written as `last` and the start camp's "since last run" numbers (heroView `since`), and
// the demo Mage's Arcane Ward from hero 1 (C.DEMO_SPELL). R3-1 (the welcome in parts, demo.md 1.2b) is in s32-demo. Each
// check also shows the full game unchanged with the demo switch off.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../../src/rules.js';
import { CONTENT } from '../../src/content/index.js';

const C = R.C;
const PET = (c) => (c === 'hunter' ? 'ridgewolf' : null);
const steps = (s, list) => { for (const a of list) s = R.step(s, a).state; return s; };
const ended = (s) => s.phase === 'SUMMARY' || s.phase === 'ENDED';
const later = (classId, H = 1) => R.debug.setHero({ ...R.newProfile(), runs: 2, welcome: true, guide: 'done' }, classId, { level: H, xp: 0 });
function autoRun(s, max = 20000) {
  for (let n = 0; n < max && !ended(s); n++) { const a = R.autoAction(s); if (!a) break; s = R.step(s, a).state; }
  return s;
}
const start = (classId, seed, profile, extra = {}) => steps(R.newRun({ classId, petId: PET(classId), seed, content: CONTENT, profile, ...extra }), [{ type: 'START_RUN' }]);
let saved = null;
const gates = (g) => { before(() => { saved = { ...C.GATES }; if (g === 'demo') R.applyDemo(); else R.setGates({ ...saved, ...g }); }); after(() => R.setGates(saved)); };

describe('demo.md 3.3 (R3-2): since last run', () => {
  gates('demo');
  test('a demo run writes the hero at its start as `last`; the next run\'s heroView carries `since`', () => {
    const s1 = start('mage', 21, later('mage', 2));
    assert.equal(R.heroView(s1).since, undefined, 'no last run: no line');
    assert.deepEqual(s1.hero.snap, { level: 2, maxHp: s1.player.d.maxHp, spells: s1.player.spellOrder });
    const end = autoRun(s1);
    const p = R.step(end, { type: 'END_RUN' }).state.result.profile;
    assert.deepEqual(p.heroes.mage.last, s1.hero.snap, 'the start of the run just played');
    const s2 = start('mage', 22, p);
    const since = R.heroView(s2).since;
    assert.equal(since.levels, s2.player.heroLevel - 2);
    assert.equal(since.maxHp, s2.player.d.maxHp - s1.hero.snap.maxHp);
    assert.deepEqual(since.spells, s2.player.spellOrder.filter((id) => !s1.hero.snap.spells.includes(id)));
  });
  test('levels and spells from a stored `last`: +1 level, the health difference, a new spell', () => {
    const p = later('hunter', 3);
    p.heroes.hunter.last = { level: 2, maxHp: 200, spells: ['keen_shot', 'barbed_arrow'] };
    const s = start('hunter', 23, p);
    const since = R.heroView(s).since;
    assert.equal(since.levels, 1);
    assert.equal(since.maxHp, s.player.d.maxHp - 200);
    assert.ok(since.spells.includes('mark_prey'), JSON.stringify(since.spells));
  });
});

describe('demo.md 3.3: the full game writes no `last` and shows no `since`', () => {
  gates({ legacy: true, oruvathLegacy: true, economyV2: true, demo: false });
  test('Legacy run, demo off', () => {
    const p0 = later('mage', 2);
    p0.heroes.mage.last = { level: 1, maxHp: 100, spells: [] };
    const s = start('mage', 21, p0, { mapMode: 'expedition', prep: true });
    assert.equal(R.heroView(s).since, undefined);
    assert.equal(s.hero.snap, undefined);
    const end = R.step(s, { type: 'ABANDON_RUN' }).state;
    assert.equal(R.summary(end).hero.record.last, undefined);
  });
});
