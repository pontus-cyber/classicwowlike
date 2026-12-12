// R7-3 (draft; blind round 7 returning, problem 1; docs/handoffs/engine-2026-12-11-r7-3.md, engine-api.md 17): the run in
// progress is saved in browser storage after every step, and a reload (here: a second bridge on the same storage) offers it
// on the title; Continue lands it where it was with the same state, the same view (windows included) and the same future.
// Checked at the start camp, a hub, the map, mid-fight, in a dungeon, in the demo's finale and on a loot window, in the demo,
// the full game and a Legacy run. Also: a damaged or old save is cleared with a line; New run ends a saved Legacy run as
// Abandon run does (a death: Legacy points paid, the hero kept) and drops a run without Legacy; Save and quit; the save is
// cleared when the run ends; a full storage; the last hero is pre-selected; the welcome and its recap.
// Each test has its own storage (globalThis.localStorage swapped and put back) and restores C.GATES (`test` below).
import { test as nodeTest } from 'node:test';
import assert from 'node:assert/strict';

const R = await import('../../src/rules.js');
const C = R.C;
const { CONTENT } = await import('../../src/content/index.js');
const { createBridge, RETURN_GAP_MS } = await import('../../src/ui/engine-bridge.js');
const { RUN_SAVE_V, packRun, unpackRun } = await import('../../src/ui/run-save.js');
const { RESUME_TEXT, continueLabel, sinceLastLine } = await import('../../src/ui/ui-text.js');

let prevStorage; let gates0; let mem;
/** A storage of this test's own (a Map); refuse(k): a key whose writes throw (a full storage). */
function storage(refuse = null) {
  mem = new Map();
  return { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { if (refuse && refuse(k)) throw new Error('QuotaExceededError'); mem.set(k, String(v)); },
    removeItem: (k) => { mem.delete(k); }, key: (i) => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
}
/**
 * A test with its own storage and switches, both put back after it (not top-level hooks: qa/ui/index.js imports every file
 * into one process, where a file's top-level hooks would run around the other files' tests too).
 */
function test(name, fn) {
  nodeTest(name, () => {
    prevStorage = globalThis.localStorage; gates0 = { ...C.GATES }; globalThis.localStorage = storage();
    try { return fn(); } finally { globalThis.localStorage = prevStorage; R.setGates(gates0); }
  });
}

const norm = (v) => JSON.stringify(v);
/** A demo profile (version 3, made under the demo's switches) after two runs, with a hero of classId at level. */
function later(classId, level) {
  const g = { ...C.GATES }; R.applyDemo();
  try { return R.debug.setHero({ ...R.newProfile(), runs: 2, welcome: true, guide: 'done' }, classId, { level, xp: 0 }); } finally { R.setGates(g); }
}
/** A page of the demo (or opts): saving on, a profile with a hero stored first when given. */
function page(opts = {}, prof = null) {
  if (prof) { const p = prof(); localStorage.setItem(opts.demo ? 'tbwcr.demo.profile.v3' : opts.legacy ? 'tbwcr.profile.v3' : 'tbwcr.profile.v1', JSON.stringify(p)); }
  return createBridge({ seed: 7, save: true, ...opts });
}
const reload = (opts) => createBridge({ seed: 99, save: true, ...opts });
/** AUTO until pred(view) (the run's own policy, windows closed as a player closes them); false when the run ended first. */
function until(b, pred, max = 3000) {
  for (let i = 0; i < max; i++) {
    if (pred(b.view)) return true;
    if (b.view.phase === 'SUMMARY') return false;
    const r = b.dispatch({ type: 'AUTO' });
    if (!r.ok) throw new Error(`AUTO refused at ${b.view.phase}: ${r.error}`);
  }
  return false;
}
const midFight = (v) => !!(v.combat && !v.combat.over && v.combat.round >= 2);
/** Reload now and continue: the title's card, START_RUN refused, RESUME_RUN; the same state and view. Returns the new page. */
function reloadAndContinue(b, opts, where) {
  const s0 = b.serialized(); const v0 = norm(b.view); const p0 = b.view.player;
  const b2 = reload(opts);
  const t = b2.view;
  assert.equal(t.phase, 'CREATE', `${where}: the reloaded page opens on the title`);
  assert.ok(t.meta.saved, `${where}: the title offers the saved run`);
  assert.equal(t.meta.saved.classId, p0.classId, `${where}: its class`);
  assert.equal(t.meta.saved.level, p0.heroLevel ?? p0.level, `${where}: its level as shown`);
  assert.equal(t.create.classId, p0.classId, `${where}: class select under it is the saved run's class`);
  assert.equal(b2.dispatch({ type: 'START_RUN' }).ok, false, `${where}: a new run does not start over it unasked`);
  const r = b2.dispatch({ type: 'RESUME_RUN' });
  assert.ok(r.ok, `${where}: Continue`);
  const w = r.events.find((e) => e.t === 'welcome');
  assert.ok(w && w.how === 'resume' && w.card.classId === p0.classId, `${where}: the welcome (${norm(r.events)})`);
  assert.equal(b2.serialized(), s0, `${where}: the same engine state`);
  assert.equal(norm(b2.view), v0, `${where}: the same view (phase ${b.view.phase}, windows and all)`);
  return b2;
}
/** Both pages play the same n steps (AUTO): the same state and view after each. */
function sameFuture(a, b, n, where) {
  for (let k = 0; k < n && a.view.phase !== 'SUMMARY'; k++) {
    const ra = a.dispatch({ type: 'AUTO' }); const rb = b.dispatch({ type: 'AUTO' });
    assert.equal(rb.ok, ra.ok, `${where}: step ${k + 1} accepted alike`);
    assert.equal(b.serialized(), a.serialized(), `${where}: the state after step ${k + 1}`);
    assert.equal(norm(b.view), norm(a.view), `${where}: the view after step ${k + 1}`);
  }
}

test('demo: reload and Continue give the same state, view and future at the start camp, hub, map, mid-fight, a loot window, a dungeon and the finale', () => {
  const opts = { demo: true };
  let b = page({ ...opts, seed: 1 }, () => later('hunter', 5));
  b.dispatch({ type: 'SELECT_CLASS', classId: 'hunter' });
  assert.ok(b.dispatch({ type: 'START_RUN' }).ok);
  assert.ok(localStorage.getItem('tbwcr.demo.run.v3'), 'saved under the demo key');
  const points = {
    'the start camp': (v) => v.phase === 'PREP',
    'a hub': (v) => v.phase === 'ZONE_HUB',
    'the map': (v) => v.phase === 'MAP' && !v.loot,
    'mid-fight': midFight,
    'a loot window': (v) => !!(v.loot && v.loot.kind === 'loot'),
    'a dungeon fight': (v) => midFight(v) && v.node && v.node.type === 'dungeon',
    'the finale, mid-fight': (v) => midFight(v) && v.combat.kind === 'finale',
  };
  const left = new Set(Object.keys(points));
  // one run, reloaded at the first moment of each kind; it plays on in the reloaded page, as a player's does
  for (let i = 0; i < 3000 && left.size && b.view.phase !== 'SUMMARY'; i++) {
    const hit = [...left].find((k) => points[k](b.view));
    if (hit) {
      left.delete(hit);
      const b2 = reloadAndContinue(b, opts, hit);
      sameFuture(b, b2, 4, hit);
      b = b2;
      continue;
    }
    assert.ok(b.dispatch({ type: 'AUTO' }).ok);
  }
  assert.deepEqual([...left], [], 'every kind of moment was met');
  assert.ok(b.engineLog()[0].type === 'LOAD', 'a continued run starts its engine log with the state it loaded');
});

test('the engine log of a continued run replays in Node from its LOAD entry to the same state (a twin)', () => {
  const opts = { demo: true };
  const b = page(opts, () => later('mage', 3));
  b.dispatch({ type: 'SELECT_CLASS', classId: 'mage' }); b.dispatch({ type: 'START_RUN' });
  assert.ok(until(b, midFight));
  const b2 = reload(opts); b2.dispatch({ type: 'RESUME_RUN' });
  for (let i = 0; i < 25; i++) b2.dispatch({ type: 'AUTO' });
  const [load, ...rest] = b2.engineLog();
  let s = R.deserialize(load.state, CONTENT);
  for (const a of rest) s = R.step(s, a).state;
  assert.equal(R.serialize(s), b2.serialized());
});

test('full game (tbwcr.run.v1) and Legacy (tbwcr.run.v3): reload mid-fight continues the same run', () => {
  for (const opts of [{}, { legacy: true }]) {
    globalThis.localStorage = storage(); R.setGates(gates0);
    const key = opts.legacy ? 'tbwcr.run.v3' : 'tbwcr.run.v1';
    const b = page(opts, () => ({ ...R.newProfile(), runs: 2, welcome: true, guide: 'done' }));
    b.dispatch({ type: 'SELECT_CLASS', classId: 'rogue' }); b.dispatch({ type: 'START_RUN' });
    assert.ok(until(b, midFight), `${key}: a fight`);
    assert.ok(localStorage.getItem(key) && !localStorage.getItem(opts.legacy ? 'tbwcr.run.v1' : 'tbwcr.run.v3'), `saved under ${key} only`);
    const b2 = reloadAndContinue(b, opts, key);
    assert.equal(b2.view.meta, null);
    sameFuture(b, b2, 5, key);
  }
});

test('the save is written after every step and cleared when the run ends; a reload on the summary shows class select', () => {
  const opts = { demo: true };
  const b = page(opts, () => later('rogue', 2));
  b.dispatch({ type: 'SELECT_CLASS', classId: 'rogue' }); b.dispatch({ type: 'START_RUN' });
  let n = 0;
  while (b.view.phase !== 'SUMMARY' && n < 3000) {
    b.dispatch({ type: 'AUTO' }); n++;
    if (b.view.phase !== 'SUMMARY') {
      const rec = unpackRun(localStorage.getItem('tbwcr.demo.run.v3'), { R, content: CONTENT });
      assert.ok(rec.ok && R.serialize(rec.state) === b.serialized(), `step ${n}: the record holds the state on screen`);
    }
  }
  assert.equal(b.view.phase, 'SUMMARY');
  assert.equal(localStorage.getItem('tbwcr.demo.run.v3'), null, 'cleared at the run end');
  const p = JSON.parse(localStorage.getItem('tbwcr.demo.profile.v3'));
  assert.equal(p.runs, 3, 'the run end is stored at once (D175)');
  const b2 = reload(opts);
  assert.equal(b2.view.phase, 'CREATE'); assert.equal(b2.view.meta.saved, null);
});

test('a damaged or old save is cleared with one line, and a new run starts as before', () => {
  const s = R.step(R.newRun({ classId: 'mage', seed: 3, content: CONTENT, profile: { ...R.newProfile(), runs: 2, welcome: true, guide: 'done' } }), { type: 'START_RUN' }).state;
  const good = packRun({ R, state: s, local: null, content: CONTENT, at: 1 });
  const o = JSON.parse(good);
  const cases = [
    ['bad', 'not JSON', '{"v":1,"engine":3,"state":{'],
    ['bad', 'not a record', '[1,2,3]'],
    ['old', 'another record version', JSON.stringify({ ...o, v: RUN_SAVE_V + 1 })],
    ['old', 'another engine state version', JSON.stringify({ ...o, engine: R.STATE_VERSION - 1 })],
    ['old', 'a state of an older engine', JSON.stringify({ ...o, state: { ...o.state, v: 2 } })],
    ['old', 'other content', JSON.stringify({ ...o, content: 'another-content' })],
    ['bad', 'a run that has ended', JSON.stringify({ ...o, state: { ...o.state, phase: 'SUMMARY' } })],
    ['bad', 'a state without its hero', JSON.stringify({ ...o, state: { ...o.state, player: null } })],
    ['bad', 'a state the engine cannot read', JSON.stringify({ ...o, state: { ...o.state, zone: { z: 1 }, phase: 'MAP' } })],
  ];
  for (const [why, what, raw] of cases) {
    globalThis.localStorage = storage();
    localStorage.setItem('tbwcr.profile.v1', JSON.stringify({ ...R.newProfile(), runs: 2, welcome: true, guide: 'done' }));
    localStorage.setItem('tbwcr.run.v1', raw);
    const b = createBridge({ seed: 5, save: true });
    assert.equal(b.view.phase, 'CREATE', what);
    assert.equal(b.view.meta.saved, null, `${what}: no Continue`);
    assert.deepEqual(b.view.meta.savedNote, { why, text: why === 'old' ? RESUME_TEXT.old : RESUME_TEXT.bad }, `${what}: the line`);
    assert.equal(localStorage.getItem('tbwcr.run.v1'), null, `${what}: the record is removed`);
    assert.ok(b.dispatch({ type: 'START_RUN' }).ok, `${what}: a new run starts`);
    assert.equal(b.view.meta, null);
  }
  // the good record loads; a record of another rule set (a demo run in a page without the demo) is an old one
  globalThis.localStorage = storage();
  localStorage.setItem('tbwcr.run.v1', good);
  assert.ok(createBridge({ seed: 5, save: true }).view.meta.saved, 'the untouched record offers Continue');
  const demoState = (() => { R.applyDemo(); try { return R.step(R.newRun({ classId: 'mage', seed: 3, content: CONTENT }), { type: 'START_RUN' }).state; } finally { R.setGates(gates0); } })();
  globalThis.localStorage = storage();
  localStorage.setItem('tbwcr.run.v1', packRun({ R, state: demoState, content: CONTENT }));
  assert.equal(createBridge({ seed: 5, save: true }).view.meta.savedNote.why, 'old', 'a demo run is not read by the full game');
});

test('New run over a saved Legacy run ends it as Abandon run does: a death where the hero stands, Legacy points paid, the hero kept', () => {
  const opts = { demo: true };
  const b = page(opts, () => later('hunter', 2));
  b.dispatch({ type: 'SELECT_CLASS', classId: 'hunter' }); b.dispatch({ type: 'START_RUN' });
  assert.ok(until(b, (v) => v.player && v.player.xp > 0 && v.phase === 'MAP'), 'some XP gained');
  const saved = R.deserialize(b.serialized(), CONTENT);
  const want = R.step(R.step(saved, { type: 'ABANDON_RUN' }).state, { type: 'END_RUN' }).state.result.profile;
  const b2 = reload(opts);
  assert.equal(b2.view.meta.saved.abandon, true, 'the title says New run abandons it');
  assert.equal(b2.dispatch({ type: 'META_BUY', id: 'satchel' }).ok, false, 'no purchase while the saved run waits');
  const r = b2.dispatch({ type: 'NEW_RUN' });
  assert.ok(r.ok);
  assert.deepEqual(r.events, [{ t: 'msg', text: RESUME_TEXT.ended, kind: 'info' }]);
  const p = JSON.parse(localStorage.getItem('tbwcr.demo.profile.v3'));
  assert.deepEqual(p, want, 'the profile is the one Abandon run and END_RUN give');
  assert.equal(p.runs, 3); assert.ok(p.legacy >= 0);
  assert.equal(p.heroes.hunter.xp, saved.player.xp, 'the hero keeps the XP the run gained');
  assert.equal(p.heroes.hunter.level, saved.player.heroLevel);
  assert.equal(localStorage.getItem('tbwcr.demo.run.v3'), null, 'the save is gone');
  assert.equal(JSON.parse(localStorage.getItem('tbwcr.demo.history.v3')).classes.hunter.runs, 1, 'the run is logged');
  assert.equal(b2.view.phase, 'CREATE'); assert.equal(b2.view.meta.saved, null); assert.equal(b2.view.create.classId, 'hunter');
  assert.equal(b2.view.meta.lastRun.abandoned, true);
  assert.ok(b2.dispatch({ type: 'START_RUN' }).ok, 'class select starts the next run');
});

test('New run over a saved run without Legacy (the full game) ends it as a death too (D207 follow-up): its Echoes paid', () => {
  const b = page({}, () => ({ ...R.newProfile(), runs: 2, welcome: true, guide: 'done', echoes: 50 }));
  b.dispatch({ type: 'SELECT_CLASS', classId: 'mage' }); b.dispatch({ type: 'START_RUN' });
  assert.ok(until(b, midFight));
  const saved = R.deserialize(b.serialized(), CONTENT);
  const want = R.step(R.step(saved, { type: 'ABANDON_RUN' }).state, { type: 'END_RUN' }).state.result.profile;
  const b2 = reload({});
  assert.equal(b2.view.meta.saved.abandon, true);
  assert.equal(b2.view.meta.saved.legacy, false);
  assert.deepEqual(b2.dispatch({ type: 'NEW_RUN' }).events, [{ t: 'msg', text: RESUME_TEXT.endedEchoes, kind: 'info' }]);
  const p = JSON.parse(localStorage.getItem('tbwcr.profile.v1'));
  assert.deepEqual(p, want, 'the profile Abandon run and END_RUN give');
  assert.equal(p.runs, 3, 'the run is counted');
  assert.ok(p.echoes >= 50, 'its Echoes paid');
  assert.equal(localStorage.getItem('tbwcr.run.v1'), null);
  assert.equal(b2.view.create.classId, 'mage');
});

test('Save and quit: the run saved and offered on the title, Continue returns to it; refused outside a run', () => {
  const opts = { demo: true };
  const b = page(opts, () => later('rogue', 3));
  assert.equal(b.dispatch({ type: 'SAVE_QUIT' }).ok, false, 'no run at class select');
  b.dispatch({ type: 'START_RUN' });
  assert.ok(until(b, midFight));
  const s0 = b.serialized(); const v0 = norm(b.view);
  assert.ok(b.dispatch({ type: 'SAVE_QUIT' }).ok);
  assert.equal(b.view.phase, 'CREATE');
  assert.equal(b.view.meta.saved.stored, true);
  assert.equal(continueLabel(b.view.meta.saved), `Continue: your Rogue, ${CONTENT.zones[b.view.meta.saved.zoneIdx - 1].name}, level 3`);
  assert.equal(b.dispatch({ type: 'START_RUN' }).ok, false);
  const b2 = reload(opts);
  assert.ok(b2.view.meta.saved, 'closing the game after Save and quit keeps it');
  assert.ok(b.dispatch({ type: 'RESUME_RUN' }).ok);
  assert.equal(b.serialized(), s0); assert.equal(norm(b.view), v0);
});

test('a storage that refuses the write: no error, one warning line, and no earlier record left to come back', () => {
  const opts = { demo: true };
  localStorage.setItem('tbwcr.demo.profile.v3', JSON.stringify(later('mage', 2)));
  const s = (() => { R.applyDemo(); try { return R.step(R.newRun({ classId: 'mage', seed: 1, content: CONTENT, profile: later('mage', 2) }), { type: 'START_RUN' }).state; } finally { R.setGates(gates0); } })();
  const old = packRun({ R, state: s, content: CONTENT });
  const keep = mem; globalThis.localStorage = storage((k) => k.includes('.run.')); for (const [k, v] of keep) mem.set(k, v);
  mem.set('tbwcr.demo.run.v3', old);
  const b = createBridge({ seed: 4, save: true, ...opts });
  assert.ok(b.view.meta.saved, 'the earlier record is offered');
  assert.ok(b.dispatch({ type: 'NEW_RUN' }).ok);
  b.dispatch({ type: 'SELECT_CLASS', classId: 'mage' });
  const r = b.dispatch({ type: 'START_RUN' });
  assert.ok(r.ok, 'the run starts');
  assert.deepEqual(r.events.filter((e) => e.text === RESUME_TEXT.cannotSave).length, 1, 'said once');
  for (let i = 0; i < 10; i++) assert.ok(!b.dispatch({ type: 'AUTO' }).events.some((e) => e.text === RESUME_TEXT.cannotSave), 'not again');
  assert.equal(mem.get('tbwcr.demo.run.v3'), undefined, 'no record');
  assert.ok(b.dispatch({ type: 'SAVE_QUIT' }).ok); assert.equal(b.view.meta.saved.stored, false, 'Save and quit keeps it for this page only');
});

test('saving off (createBridge save: false, the Node default): nothing is written or read', () => {
  const b = createBridge({ seed: 7, demo: true });
  b.dispatch({ type: 'START_RUN' });
  for (let i = 0; i < 20; i++) b.dispatch({ type: 'AUTO' });
  assert.equal([...mem.keys()].filter((k) => k.includes('.run.')).length, 0);
  assert.equal(createBridge({ seed: 7, demo: true }).view.meta.saved, null);
});

test('the title pre-selects the last hero played (no saved run)', () => {
  const opts = { demo: true };
  const b = page(opts, () => later('mage', 2));
  assert.equal(b.view.create.classId, 'rogue', 'nothing played yet: the first card');
  b.dispatch({ type: 'SELECT_CLASS', classId: 'mage' }); b.dispatch({ type: 'START_RUN' });
  b.dispatch({ type: 'ABANDON_RUN' }); b.dispatch({ type: 'END_RUN' });
  assert.equal(reload(opts).view.create.classId, 'mage');
  b.dispatch({ type: 'SELECT_CLASS', classId: 'hunter' }); b.dispatch({ type: 'START_RUN' });
  b.dispatch({ type: 'ABANDON_RUN' }); b.dispatch({ type: 'END_RUN' });
  const v = reload(opts).view;
  assert.equal(v.create.classId, 'hunter'); assert.equal(v.create.petId, 'ridgewolf');
});

test('the welcome: Continue gives where the hero is and the "Since last run" recap; a new run gets it only after a gap', () => {
  const opts = { demo: true };
  const b = page(opts, () => later('rogue', 2));
  b.dispatch({ type: 'START_RUN' });
  assert.ok(!b.dispatch({ type: 'AUTO' }).events.some((e) => e.t === 'welcome'));
  // a first run of the hero on this profile: then a second one that starts higher, so it has a recap
  until(b, (v) => v.player && v.player.heroLevel >= 3);
  b.dispatch({ type: 'ABANDON_RUN' }); b.dispatch({ type: 'END_RUN' });
  b.dispatch({ type: 'START_RUN' });
  assert.ok(until(b, midFight));
  const hv = R.heroView(R.deserialize(b.serialized(), CONTENT));
  assert.ok(hv.since && hv.since.levels > 0, `the second run has a recap (${norm(hv.since)})`);
  const b2 = reload(opts);
  const w = b2.dispatch({ type: 'RESUME_RUN' }).events.find((e) => e.t === 'welcome');
  assert.deepEqual(w.since, { levels: hv.since.levels, maxHp: hv.since.maxHp, spells: hv.since.spells.map((id) => C.SPELL[id].name) });
  assert.match(sinceLastLine(w.since), /^Since last run: \+\d+ levels?/);
  assert.equal(w.card.zone, b.view.zone.name);
  // a new run: no welcome right after play; one when the page opens RETURN_GAP_MS after the last play
  b2.dispatch({ type: 'ABANDON_RUN' }); b2.dispatch({ type: 'END_RUN' });
  assert.ok(!reload(opts).dispatch({ type: 'START_RUN' }).events.some((e) => e.t === 'welcome'), 'no gap: no welcome');
  const h = JSON.parse(localStorage.getItem('tbwcr.demo.history.v3'));
  localStorage.removeItem('tbwcr.demo.run.v3');
  localStorage.setItem('tbwcr.demo.history.v3', JSON.stringify({ ...h, played: Date.now() - RETURN_GAP_MS - 1000 }));
  const b3 = reload(opts);
  const w3 = b3.dispatch({ type: 'START_RUN' }).events.find((e) => e.t === 'welcome');
  assert.ok(w3 && w3.how === 'new' && w3.card.classId === 'rogue', 'after a gap: the welcome');
  assert.ok(!b3.dispatch({ type: 'AUTO' }).events.some((e) => e.t === 'welcome'), 'once');
});
