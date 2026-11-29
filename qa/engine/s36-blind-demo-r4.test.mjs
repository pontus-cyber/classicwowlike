// Demo blind round 4 R4-2 (docs/feedback/2026-11-29-blind-demo-r4-*.md; BACKLOG 'Demo blind round 4, R4-2'; docs/specs/demo.md
// 3.5, 4.3, draft): the demo's hero XP table (level 2 inside the guided zone 1), the new spell at hero 3 for every class and
// the level-up that teaches it, the first contract a Cull; and the lethal forecast's worst case (R.windupView `hi`, `crit`,
// the answers' `saves`; R.hitWorst). Each demo check also shows the full game unchanged with the demo switch off.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../../src/rules.js';
import { CONTENT } from '../../src/content/index.js';

const C = R.C;
const PET = (c) => (c === 'hunter' ? 'ridgewolf' : null);
const steps = (s, list) => { for (const a of list) s = R.step(s, a).state; return s; };
const ended = (s) => s.phase === 'SUMMARY' || s.phase === 'ENDED';
const later = (classId, H = 1, xp = 0, runs = 2) => R.debug.setHero({ ...R.newProfile(), runs, welcome: true, guide: 'done' }, classId, { level: H, xp });
const start = (classId, seed, profile, extra = {}) => steps(R.newRun({ classId, petId: PET(classId), seed, content: CONTENT, profile, ...extra }), [{ type: 'START_RUN' }]);
let saved = null;
const gates = (g) => { before(() => { saved = { ...C.GATES }; if (g === 'demo') R.applyDemo(); else R.setGates({ ...saved, ...g }); }); after(() => R.setGates(saved)); };
const FULL = { legacy: true, oruvathLegacy: true, economyV2: true, demo: false };

/** Autoplay a run until `stop(state, events)` or its end; returns { s, hit } (hit: the step's events where stop held). */
function autoUntil(s, stop, max = 20000) {
  for (let n = 0; n < max && !ended(s); n++) {
    const a = R.autoAction(s); if (!a) break;
    const r = R.step(s, a); s = r.state;
    if (stop(s, r.events)) return { s, hit: r.events };
  }
  return { s, hit: null };
}

describe('demo.md 3.5 (R4-2 item 4): the demo hero XP table', () => {
  gates('demo');
  test('level 2 at DEMO_HERO_XP_FIRST; the rest spread over levels 2-6; level 7 at the same total as the full game', () => {
    assert.equal(C.HERO_XP_DEMO[0], C.DEMO_HERO_XP_FIRST);
    assert.equal(C.DEMO_HERO_XP_FIRST, 900);
    const sum = (T, n) => T.slice(0, n).reduce((a, b) => a + b, 0);
    assert.equal(sum(C.HERO_XP_DEMO, C.HERO_MAX_DEMO - 1), sum(C.HERO_XP_ECON2, C.HERO_MAX_DEMO - 1), 'cumulative XP at hero 7 unchanged (DM1)');
    assert.deepEqual(C.HERO_XP_DEMO.slice(0, 6), [900, 2030, 2080, 2280, 2330, 2430]);
    assert.deepEqual(C.HERO_XP_DEMO.slice(6), C.HERO_XP_ECON2.slice(6));
    assert.equal(R.heroXpToNext(1), 900);
  });
  for (const cls of ['rogue', 'mage', 'hunter']) {
    test(`the guided ${cls} reaches level 2 inside zone 1 (autoplay, seeds 9-11)`, () => {
      for (const seed of [9, 10, 11]) {
        const s0 = start(cls, seed, null, { tutorial: true });
        let left = false;
        const { s, hit } = autoUntil(s0, (st, ev) => { if (ev.some((e) => e.t === 'travel')) left = true; return ev.some((e) => e.t === 'levelUp' && e.heroLevel === 2); });
        assert.ok(hit, `seed ${seed}: level 2 reached`);
        assert.equal(left, false, `seed ${seed}: before leaving zone 1`);
        assert.equal(s.zone.z, 1);
      }
    });
  }
});

describe('demo.md 3.5: the full game keeps HERO_XP_ECON2', () => {
  gates(FULL);
  test('1 800 to level 2', () => assert.equal(R.heroXpToNext(1), C.HERO_XP_ECON2[0]));
});

describe('demo.md 3.5 (R4-2 item 4): a new spell at hero 3, taught by the level-up', () => {
  gates('demo');
  const NEW = { rogue: ['shadowstep_strike', 'throat_jab'], mage: ['rime_burst'], hunter: ['mark_prey', 'mend_companion'] };
  test('every class has a spell at hero 3 that it lacks at hero 2 (learnLevel)', () => {
    const s = start('mage', 5, later('mage', 2));
    assert.equal(R.learnLevel(s, 'rime_burst'), 3);
    assert.equal(C.SPELL.rime_burst.lvl, C.DEMO_SPELL.rime_burst.lvl);
  });
  for (const cls of Object.keys(NEW)) {
    test(`${cls}: the level-up to 3 learns ${NEW[cls].join(', ')} free, on the bar`, () => {
      const s0 = start(cls, 31, later(cls, 2, C.HERO_XP_DEMO[1] - 1), { mapMode: 'expedition', prep: true });
      for (const id of NEW[cls]) assert.equal(s0.player.spells[id], undefined, `${id} not known at hero 2`);
      const { s, hit } = autoUntil(s0, (st, ev) => ev.some((e) => e.t === 'levelUp' && e.heroLevel === 3));
      assert.ok(hit, 'level 3 reached');
      const learns = hit.filter((e) => e.t === 'learn');
      assert.deepEqual(learns.map((e) => e.spell).sort(), [...NEW[cls]].sort());
      for (const e of learns) { assert.equal(e.free, true); assert.equal(e.by, 'level'); }
      assert.ok(hit.findIndex((e) => e.t === 'levelUp') < hit.findIndex((e) => e.t === 'learn'), 'after the levelUp event');
      for (const id of NEW[cls]) {
        assert.deepEqual(s.player.spells[id], { tl: s.player.level, rank: 3 });
        assert.ok(s.player.bar.includes(id), `${id} on the bar`);
      }
      assert.ok(!hit.some((e) => e.t === 'gold' && e.why === 'learn'), 'no gold spent');
    });
  }
});

describe('demo.md 3.5: the full game sends the hero to a trainer', () => {
  gates(FULL);
  test('a level-up teaches nothing; Rime Burst at hero 5', () => {
    const s0 = start('rogue', 31, later('rogue', 2, C.HERO_XP_ECON2[1] - 1), { mapMode: 'expedition', prep: true });
    const { s, hit } = autoUntil(s0, (st, ev) => ev.some((e) => e.t === 'levelUp' && e.heroLevel === 3));
    assert.ok(hit);
    assert.ok(!hit.some((e) => e.t === 'learn' && e.free), 'no free learn');
    assert.equal(s.player.spells.shadowstep_strike, undefined);
    assert.equal(R.learnLevel(s, 'rime_burst'), 5);
  });
});

describe('demo.md 4.3 (R4-2 item 5): the first contract offered is a Cull', () => {
  const board = (seed) => { const s = start('mage', seed, later('mage', 2, 0, 1), { mapMode: 'expedition', prep: true }); return s.prep.board; };
  describe('demo', () => {
    gates('demo');
    test('the second run\'s one offer is a zone 1 Cull on 200 seeds', () => {
      for (let seed = 1; seed <= 200; seed++) {
        const b = board(seed);
        assert.equal(b.length, 1, `seed ${seed}`);
        assert.equal(b[0].kind, C.DEMO_FIRST_CONTRACT, `seed ${seed}`);
        assert.equal(b[0].z, 1);
        assert.equal(b[0].template, null);
      }
    });
    test('later boards keep every kind (a Bounty among 200 seeds)', () => {
      let bounty = 0;
      for (let seed = 1; seed <= 200; seed++) {
        const s = start('mage', seed, later('mage', 2, 0, 2), { mapMode: 'expedition', prep: true });
        bounty += s.prep.board.filter((o) => o.kind === 'bounty').length;
      }
      assert.ok(bounty > 0);
    });
  });
  describe('full game', () => {
    gates(FULL);
    test('the one offer still draws its kind (a Bounty among 200 seeds)', () => {
      const kinds = new Set();
      for (let seed = 1; seed <= 200; seed++) kinds.add(board(seed)[0].kind);
      assert.ok(kinds.has('bounty') && kinds.has('delve') && kinds.has('cull'), [...kinds].join());
    });
  });
});
