// Demo blind round 4 R4-2 (docs/feedback/2026-11-29-blind-demo-r4-*.md; BACKLOG 'Demo blind round 4, R4-2'; docs/specs/demo.md
// 3.5, 4.3, draft): the demo's hero XP table (level 2 inside the guided zone 1), the new spell at hero 3 for every class and
// the level-up that teaches it, the first contract a Cull; and the lethal forecast's worst case (R.windupView `hi`, `crit`,
// the answers' `saves`; R.hitWorst). Each demo check also shows the full game unchanged with the demo switch off.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../../src/rules.js';
import { CONTENT } from '../../src/content/index.js';
import { damage } from '../../src/engine/damage.js';
import { cast as castSpell } from '../../src/engine/spells.js';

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
  gates({ ...C.DEMO_GATES, fightsDemo: false }); // R7-4a (fightsDemo) moves them to hero 2: qa/engine/s44-r7-p1
  // R5-2 A3 (D188, draft; GATES.dangerDemo, in DEMO_GATES): the Hunter also learns Muzzle Shot at hero 3
  const NEW = { rogue: ['shadowstep_strike', 'throat_jab'], mage: ['rime_burst'], hunter: ['mark_prey', 'mend_companion', 'muzzle_shot'] };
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

describe('R4-2 item 2: the lethal forecast\'s worst case and the answers that save you', () => {
  gates('demo');
  /** The guided Mage run (seed 9) at its first decision with a Deathblow that Arcane Ward answers (Gorrak's Threshing Blow). */
  function atWardDeathblow() {
    let s = start('mage', 9, null, { tutorial: true });
    for (let n = 0; n < 20000 && !ended(s); n++) {
      const w = s.fight ? R.windupView(s) : null;
      const db = w && w.find((x) => x.deathblow && x.answers.some((a) => a.how === 'ward'));
      if (db) return { s, db };
      s = R.step(s, R.autoAction(s)).state;
    }
    throw new Error('no Deathblow with a ward answer');
  }
  test('hitWorst: the top roll and the top crit roll of the estimate (rules 7.2: ±DMG_VARIANCE, × CRIT_MULT)', () => {
    // R7-2 item 1: from the estimate's per-hit value plus the half point its rounding can hide (an upper bound)
    assert.deepEqual(R.hitWorst(179), { hi: Math.round(179.5 * (1 + C.DMG_VARIANCE)), crit: Math.round(179.5 * C.CRIT_MULT * (1 + C.DMG_VARIANCE)) });
    assert.deepEqual(R.hitWorst(100, 2), { hi: 2 * Math.round(50.5 * (1 + C.DMG_VARIANCE)), crit: 2 * Math.round(50.5 * C.CRIT_MULT * (1 + C.DMG_VARIANCE)) });
    assert.deepEqual(R.hitWorst(0), { hi: 0, crit: 0 });
  });
  test('windupView items carry hi and crit of their estimate', () => {
    const { db } = atWardDeathblow();
    assert.deepEqual({ hi: db.hi, crit: db.crit }, R.hitWorst(db.est, 1));
    assert.ok(db.crit > db.est);
  });
  test('the forecast is the damage rules: 3 000 hits of the Deathblow through damage.js stay within [est - 10 %, hi], crits within crit', () => {
    const { s, db } = atWardDeathblow();
    const t = R.deserialize(R.serialize(s), CONTENT);
    const e = t.fight.enemies[db.u];
    const x = e.track.find((y) => y.turn === db.turn);
    t.fight.p.st = t.fight.p.st.filter((q) => q.id !== 'WARD');
    const norm = []; const crits = [];
    for (let i = 0; i < 3000; i++) {
      t.player.hp = 1e7;
      const r = damage(t, [], e.idx, 'player', { base: x.pct * e.dmg, school: x.school, spell: x.id, noMiss: true });
      (r.crit ? crits : norm).push(r.raw);
    }
    const mean = norm.reduce((a, b) => a + b, 0) / norm.length;
    assert.ok(Math.abs(mean - db.est) <= db.est * 0.01 + 1, `mean ${mean.toFixed(1)} vs est ${db.est}`);
    assert.ok(Math.max(...norm) <= db.hi && Math.max(...norm) >= db.hi - 2, `top ${Math.max(...norm)} vs hi ${db.hi}`);
    assert.ok(Math.min(...norm) >= Math.floor(db.est * (1 - C.DMG_VARIANCE)) - 1);
    assert.ok(crits.length > 60 && crits.length < 240, `crits ${crits.length} of 3 000 (ENEMY_CRIT ${C.ENEMY_CRIT})`);
    assert.ok(Math.max(...crits) <= db.crit && Math.max(...crits) >= db.crit - 4, `top crit ${Math.max(...crits)} vs crit ${db.crit}`);
  });
  test('Arcane Ward saves only when health + its ward outlast the crit; a sure control always does', () => {
    const { s, db } = atWardDeathblow();
    const ward = R.spellInfo(s, 'arcane_ward').amount.amount;
    assert.ok(ward > 0);
    const at = (hp) => { const t = R.deserialize(R.serialize(s), CONTENT); t.player.hp = hp; return R.windupView(t).find((w) => w.u === db.u && w.turn === db.turn); };
    // the newcomer's case: the estimate is survivable with the ward, the crit is not
    const hpMid = Math.max(1, db.crit - ward); // hp + ward = crit: dead on the crit
    const mid = at(hpMid);
    assert.equal(mid.answers.find((a) => a.how === 'ward').saves, false, `hp ${hpMid}, ward ${ward}, crit ${db.crit}`);
    const sure = mid.answers.find((a) => a.how === 'control' && a.sure);
    if (sure) assert.equal(sure.saves, true);
    const ok = at(db.crit - ward + 1);
    assert.equal(ok.answers.find((a) => a.how === 'ward').saves, true);
    const safe = at(db.crit + 1); // not lethal even on a crit: every answer "saves"
    assert.ok(safe.answers.every((a) => a.saves === true));
  });
  test('the ward the tooltip names is the ward the cast lays (spellInfo = the WARD status after CAST)', () => {
    const { s } = atWardDeathblow();
    const t = R.deserialize(R.serialize(s), CONTENT);
    t.fight.p.st = t.fight.p.st.filter((q) => q.id !== 'WARD');
    t.fight.p.cds.arcane_ward = 0;
    const named = R.spellInfo(t, 'arcane_ward').amount.amount;
    const ev = [];
    castSpell(t, ev, 'arcane_ward', null);
    assert.equal(t.fight.p.st.find((q) => q.id === 'WARD').amount, named);
  });
});
