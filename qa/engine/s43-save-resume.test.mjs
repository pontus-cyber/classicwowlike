// R7-3 (draft; docs/handoffs/engine-2026-12-11-r7-3.md, engine-api.md 17): the run in progress can be saved and loaded. The
// engine's state is plain JSON with its random streams inside (src/rng.js: each stream is an array of four uint32 numbers in
// the state), so R.deserialize(R.serialize(s)) is the same state and plays the same future: the same legal actions, the same
// autoplay choice, and the same states and events for the same actions after it. Checked at every step of autoplay runs in
// the full game, a Legacy run and the demo (start camp, hub, map, every fight kind mid-fight: quest, grind, elite, treasure,
// dungeon trash and boss, the demo's finale, the Camp and Oruvath), with a K-step look-ahead at each point kind's first
// meeting and every LOOK_EVERY steps, and in runs whose actions are drawn from legalActions (vendors, trainers, rewards,
// chests). The reload-and-continue of the client (storage, the title, the windows) is qa/ui/r7-3-save.test.mjs.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../../src/rules.js';
import { CONTENT } from '../../src/content/index.js';
import { makeRng, nextInt, streamSeed } from '../../src/rng.js';

const C = R.C;
const PET = (c) => (c === 'hunter' ? 'ridgewolf' : null);
const LOOK = 4; // steps played on both copies at a look-ahead point
const LOOK_EVERY = 20;
const MODES = {
  full: () => {},
  legacy: () => Object.assign(C.GATES, { legacy: true, oruvathLegacy: true, economyV2: true }),
  demo: () => R.applyDemo(),
};
function withMode(mode) {
  let saved = null;
  before(() => { saved = { ...C.GATES }; MODES[mode](); });
  after(() => { R.setGates(saved); });
}
/** A later profile (the start camp with a board; a Legacy hero at `level`). */
function profileFor(mode, classId, level) {
  const p = { ...R.newProfile(), runs: 2, welcome: true, guide: 'done' };
  return mode === 'full' ? p : R.debug.setHero(p, classId, { level, xp: 0 });
}
const roundTrip = (s) => R.deserialize(R.serialize(s), CONTENT);
/** The point kinds of a state: where a saved run can land. */
function kinds(s) {
  const out = [s.phase];
  if (s.fight && !s.fight.over) out.push(`fight:${s.fight.kind}:${s.fight.round >= 2 ? 'mid' : 'start'}`);
  if (s.node && s.node.type === 'dungeon') out.push('dungeon');
  if ((s.loot || []).length) out.push('loot');
  if (s.node && s.node.stage === 'reward') out.push('reward');
  if (s.service) out.push(`service:${s.service.kind}`);
  return out;
}
/** Both copies play the same actions (choose: the action for a state) for n steps: equal states and events after each. */
function sameFuture(a, b, n, choose, where) {
  for (let k = 0; k < n; k++) {
    if (a.phase === 'SUMMARY' || a.phase === 'ENDED') break;
    const act = choose(a, k);
    assert.deepEqual(R.autoAction(b), R.autoAction(a), `${where}: autoplay's choice after ${k} steps`);
    if (!act) break;
    const ra = R.step(a, act); const rb = R.step(b, act);
    assert.equal(JSON.stringify(rb.events), JSON.stringify(ra.events), `${where}: the events of step ${k + 1} (${act.type})`);
    assert.equal(R.serialize(rb.state), R.serialize(ra.state), `${where}: the state after step ${k + 1} (${act.type})`);
    a = ra.state; b = rb.state;
  }
}
/** One run from START_RUN to its end, checked at every step; returns the point kinds met. */
function checkRun(mode, classId, seed, choose) {
  let s = R.step(R.newRun({ classId, petId: PET(classId), seed, content: CONTENT, profile: profileFor(mode, classId, mode === 'demo' ? 5 : 3) }), { type: 'START_RUN' }).state;
  const met = new Set();
  for (let i = 0; i < 20000 && s.phase !== 'SUMMARY' && s.phase !== 'ENDED'; i++) {
    const where = `${mode} ${classId} seed ${seed} step ${i} (${kinds(s).join(', ')})`;
    const t = roundTrip(s);
    assert.equal(R.serialize(t), R.serialize(s), `${where}: the state read back`);
    assert.deepEqual(R.legalActions(t), R.legalActions(s), `${where}: legal actions`);
    const fresh = kinds(s).filter((k) => !met.has(k));
    fresh.forEach((k) => met.add(k));
    if (fresh.length || i % LOOK_EVERY === 0) sameFuture(s, t, LOOK, choose, where);
    const a = choose(s, 0); if (!a) break;
    s = R.step(s, a).state;
  }
  return met;
}
const auto = (s) => R.autoAction(s);
/** Actions drawn from legalActions on the bot's own stream (a seeded player who opens every window), autoplay one step in three. */
function drawn(seed) {
  const rng = makeRng(streamSeed(seed, 'r73-bot'));
  return (s, k) => {
    const legal = R.legalActions(s);
    if (!legal.length) return null;
    if (k === 0 && nextInt(rng, 3) === 0) return R.autoAction(s);
    // the look-ahead (k > 0) plays autoplay's choices: both copies must agree on them
    if (k > 0) return R.autoAction(s);
    // no flight and no early end: the run goes on through the zones
    const ok = legal.filter((a) => !['FLEE', 'ABANDON_RUN', 'RING_BELL', 'SKIP_GUIDE'].includes(a.type));
    return (ok.length ? ok : legal)[nextInt(rng, ok.length || legal.length)];
  };
}

describe('R7-3: a run saved and read back is the same run with the same future (full game)', () => {
  withMode('full');
  test('every step of autoplay runs (rogue, mage, hunter): the same state, legal actions, autoplay choice, states and events after', () => {
    const met = new Set();
    for (const [classId, seed] of [['rogue', 2], ['mage', 1], ['hunter', 2]]) for (const k of checkRun('full', classId, seed, auto)) met.add(k);
    for (const k of ['PREP', 'ZONE_HUB', 'MAP', 'NODE', 'CAMP', 'fight:quest:mid', 'fight:grind:mid', 'fight:elite:mid', 'fight:trash:mid', 'fight:dboss:mid', 'fight:boss:mid', 'dungeon', 'loot', 'reward'])
      assert.ok(met.has(k), `the runs met ${k} (met: ${[...met].join(', ')})`);
  });
});

describe('R7-3: the same in a Legacy run (the hero, the zone bands, the Camp and Oruvath)', () => {
  withMode('legacy');
  test('every step of autoplay runs; the hero record and the profile copy read back too', () => {
    const met = new Set();
    for (const [classId, seed] of [['rogue', 1], ['hunter', 3]]) for (const k of checkRun('legacy', classId, seed, auto)) met.add(k);
    for (const k of ['PREP', 'ZONE_HUB', 'MAP', 'fight:elite:mid', 'fight:trash:mid', 'fight:dboss:mid', 'fight:boss:mid', 'CAMP', 'dungeon'])
      assert.ok(met.has(k), `the runs met ${k} (met: ${[...met].join(', ')})`);
  });
});

describe('R7-3: the same in the demo (the zone 2 finale, the demo hall, the hero cap)', () => {
  withMode('demo');
  test('every step of autoplay runs to the demo end: the finale mid-fight included', () => {
    const met = new Set();
    for (const [classId, seed] of [['rogue', 2], ['mage', 1], ['hunter', 1]]) for (const k of checkRun('demo', classId, seed, auto)) met.add(k);
    for (const k of ['PREP', 'ZONE_HUB', 'MAP', 'fight:quest:mid', 'fight:elite:mid', 'fight:trash:mid', 'fight:dboss:mid', 'fight:finale:mid', 'fight:finale:start', 'dungeon', 'loot', 'reward'])
      assert.ok(met.has(k), `the runs met ${k} (met: ${[...met].join(', ')})`);
  });
  test('runs whose actions are drawn from legalActions (vendors, trainers, rewards, chests): read back at every step', () => {
    const met = new Set();
    // R7-5a (lootDemo) moved the drawn walks: the Hunter's seed 13 met no guarded chest any more, seed 20 does
    for (const [classId, seed] of [['rogue', 11], ['mage', 12], ['hunter', 20]]) for (const k of checkRun('demo', classId, seed, drawn(seed))) met.add(k);
    for (const k of ['service:vendor', 'service:trainer', 'reward', 'fight:treasure:start']) assert.ok(met.has(k), `the drawn runs met ${k} (met: ${[...met].join(', ')})`);
  });
  test('the random streams are in the state: a fight read back draws the same numbers (its rng array, then the round played)', () => {
    let s = R.step(R.newRun({ classId: 'hunter', petId: 'ridgewolf', seed: 1, content: CONTENT, profile: profileFor('demo', 'hunter', 5) }), { type: 'START_RUN' }).state;
    while (!(s.fight && !s.fight.over && s.fight.round >= 2)) s = R.step(s, R.autoAction(s)).state;
    const t = roundTrip(s);
    assert.ok(Array.isArray(s.fight.rng) && s.fight.rng.length === 4, 'the fight carries its stream (four uint32)');
    assert.deepEqual(t.fight.rng, s.fight.rng);
    const a = R.autoAction(s);
    assert.deepEqual(R.step(t, a).state.fight.rng, R.step(s, a).state.fight.rng, 'the same draws in the next round');
  });
});

describe('R7-3: what cannot be read back is refused', () => {
  test('a state of another STATE_VERSION, or saved with other content, throws (the client clears it and says so)', () => {
    const s = R.step(R.newRun({ classId: 'rogue', seed: 3, content: CONTENT }), { type: 'START_RUN' }).state;
    const o = JSON.parse(R.serialize(s));
    assert.throws(() => R.deserialize(JSON.stringify({ ...o, v: R.STATE_VERSION - 1 }), CONTENT), /state version/);
    assert.throws(() => R.deserialize(JSON.stringify({ ...o, contentVersion: 'another-content' }), CONTENT), /saved with content/);
    assert.throws(() => R.deserialize('{"v":3,', CONTENT));
  });
});
