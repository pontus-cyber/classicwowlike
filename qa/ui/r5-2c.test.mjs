// R5-2c E (docs/handoffs/design-2026-12-02-r5.md part E, D195; shown lines draft), the UI's side in Node: E1, Autoplay
// "fights and walking" (settings autoWalk): its stops (app.js walkStopOf) before an elite or dungeon fight, the finale, a
// Dimmed place, low health, a choice between two upgrades and the demo's end, and nothing else; E2, the one-line recap of a
// fight autoplay won at 4x or Instant (app.js noteRecap, ui-text.js recapLine). Also the mode's labels and settings default.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
const { App, AUTO_ROUTE_HP, RECAP_SPEED } = await import('../../src/ui/app.js');
const { settings } = await import('../../src/ui/settings.js');
const { AUTO_MODE, AUTO_WALK_LINE, AUTO_HOLD, autoHoldLine, recapLine } = await import('../../src/ui/ui-text.js');
const app = readFileSync(new URL('../../src/ui/app.js', import.meta.url), 'utf8');

const node = (id, extra = {}) => ({ id, type: 'quest', done: false, dimmed: false, ...extra });
function mapView(over = {}) {
  const nodes = [node(0, { type: 'hub' }), node(1, { type: 'elite', name: 'Gorrak the Fieldbreaker' }), node(2, { type: 'dungeon', name: 'The Sunken Weir' }), node(3, { dimmed: true }), node(4), node(5, { type: 'elite', rare: true, name: null })];
  return { phase: 'MAP', autoplay: true, time: 7, player: { hp: 100, maxHp: 100, level: 5 }, loot: null, combat: null, zone: { idx: 2, exp: { pos: 0, nodes, ...over } } };
}
const fake = (action, up = () => false, cue = null) => ({ fightSeq: 3, hardNow: App.prototype.hardNow, bridge: { upgrade: (it) => ({ up: up(it) }), hardFightNow: () => cue, walkAction: () => (action ? { type: 'ENGINE', action } : { type: 'PASS' }) } });
const stop = (v, action, up, cue) => App.prototype.walkStopOf.call(fake(action, up, cue), v);

test('R5-2c E1: the mode is off by default, its two labels and the map line (draft)', () => {
  assert.equal(settings.get('autoWalk'), false);
  assert.equal(AUTO_MODE.fights, 'Autoplay: fights only');
  assert.equal(AUTO_MODE.walk, 'Autoplay: fights and walking');
  assert.match(AUTO_WALK_LINE, /^Autoplay: fights and walking\. /);
  assert.equal(AUTO_ROUTE_HP, 0.5);
  for (const k of ['walkSpecial', 'walkDim', 'walkHp', 'walkReward', 'walkEnd']) assert.ok(AUTO_HOLD[k], k);
  assert.equal(autoHoldLine('walkHp', { pct: 50 }), 'Autoplay stopped: your health is under 50 %. Your move.');
});

test('R5-2c E1: walkStopOf stops before special fights, the Dimming, the finale and the demo end, and only in the walking mode', () => {
  settings.set('autoWalk', true);
  try {
    assert.equal(stop(mapView(), { type: 'MOVE', nodeId: 4 }), null, 'a quest: it walks on');
    const el = stop(mapView(), { type: 'MOVE', nodeId: 1 });
    assert.equal(el.kind, 'walkSpecial'); assert.equal(el.walk, true);
    assert.equal(autoHoldLine(el.kind, el.vars), 'Autoplay stopped: the elite fight with Gorrak the Fieldbreaker is next. Your move; Autoplay goes on after it.');
    assert.equal(stop(mapView(), { type: 'MOVE', nodeId: 5 }).vars.what, 'a rare elite fight', 'a rare keeps its name hidden');
    assert.equal(stop(mapView(), { type: 'PASS_THROUGH', nodeId: 1 }), null, 'passing an elite by is no fight');
    assert.equal(stop(mapView(), { type: 'MOVE', nodeId: 2 }).vars.what, 'the dungeon The Sunken Weir');
    assert.equal(stop(mapView(), { type: 'MOVE', nodeId: 3 }).kind, 'walkDim');
    // R6-1 item 2: a place the danger cue marks hard, or more than two levels above the hero, says the hero is under-levelled
    const hard = stop(mapView(), { type: 'MOVE', nodeId: 2 }, undefined, { hard: true, lost: 4, tries: 5 });
    assert.equal(hard.kind, 'walkHard');
    assert.match(autoHoldLine(hard.kind, hard.vars), /^Autoplay stopped: you are under-levelled for the dungeon The Sunken Weir\. Autoplay lost 4 of 5 tries there\. Your move: go elsewhere, or go in yourself\.$/);
    const high = mapView(); high.player.level = 2; high.zone.exp.nodes[1].level = 6;
    assert.equal(stop(high, { type: 'MOVE', nodeId: 1 }).kind, 'walkHard', 'four levels above');
    high.zone.exp.nodes[1].level = 3;
    assert.equal(stop(high, { type: 'MOVE', nodeId: 1 }).kind, 'walkSpecial', 'one level above and not marked hard');
    const v1 = mapView(); v1.zone.exp.nodes[1].done = true;
    assert.equal(stop(v1, { type: 'MOVE', nodeId: 1 }), null, 'an elite already beaten');
    assert.equal(stop(mapView({ demoExit: { wins: 2, need: 2, done: false, finale: { boss: 'Gulmar the Lampdrinker', open: true } } }), { type: 'TAKE_ROAD' }), null, 'R5-2d: no walking stop before the finale (its 1x hold stays)');
    assert.equal(stop(mapView({ demoExit: { wins: 1, need: 3, done: false, finale: { boss: 'Gulmar the Lampdrinker', open: false } } }), { type: 'TAKE_ROAD' }).kind, 'walkEnd', 'leaving before the finale opens ends the run early');
    assert.equal(stop(mapView({ demoExit: { wins: 3, need: 3, done: true } }), { type: 'RING_BELL' }).kind, 'walkEnd');
    assert.equal(stop(mapView(), { type: 'TAKE_ROAD' }), null, 'a road out of a zone that is not the demo\'s last');
    const low = mapView(); low.player.hp = 49;
    assert.deepEqual([stop(low, { type: 'MOVE', nodeId: 4 }).kind, stop(low, { type: 'MOVE', nodeId: 4 }).key], ['walkHp', 'walk:hp:3']);
    low.player.hp = 50; assert.equal(stop(low, { type: 'MOVE', nodeId: 4 }), null, 'at 50 % it walks on');
    const loot = { ...mapView(), phase: 'NODE', loot: { kind: 'reward', choices: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] } };
    assert.equal(stop(loot, null, (it) => it.id !== 'c').kind, 'walkReward');
    assert.equal(stop(loot, null, (it) => it.id === 'a'), null, 'one upgrade: the AUTO helper picks it');
    const off = mapView(); off.autoplay = false;
    assert.equal(stop(off, { type: 'MOVE', nodeId: 1 }), null, 'Autoplay off');
    assert.equal(stop({ ...mapView(), phase: 'PREP' }, { type: 'MOVE', nodeId: 1 }), null, 'the prep screen is the player\'s');
  } finally { settings.set('autoWalk', false); }
  assert.equal(stop(mapView(), { type: 'MOVE', nodeId: 1 }), null, 'fights only: no walking stops');
});

test('R5-2c E1: app.js wires the walking mode (out of a fight scheduleAuto walks; a walking stop keeps the speed)', () => {
  assert.match(app, /if \(!c \|\| c\.over \|\| v\.loot \|\| v\.phase === 'SUMMARY'\) return this\.walkStopOf\(v\);/);
  assert.match(app, /\(!v\.combat \|\| v\.combat\.over\)\) \{ this\.scheduleWalk\(v\); return; \}/);
  assert.match(app, /this\.act\(\{ type: vv\.mode === 'engine' \? 'AUTO_WALK' : 'AUTO' \}\)/, 'R5-2d: the walking step');
  assert.match(app, /settings\.holdSpeed\(!!\(\(hold && !hold\.walk\) \|\| this\.bellHold\)\)/);
  assert.match(app, /if \(k !== 'autoWalk'\) return;/, 'the mode switched: the stops and the walk follow at once');
});

test('R5-2c E2: recapLine and noteRecap (a won fight autoplay played at 4x or Instant; not at 1x, not one the player played)', () => {
  assert.equal(RECAP_SPEED, 4);
  assert.equal(recapLine({ rounds: 6, taken: 34, casts: [['Ember Bolt', 5], ['Frost Lance', 1]], stopped: 1 }), 'Won in 6 rounds · took 34 damage · Ember Bolt ×5, Frost Lance ×1 · 1 wind-up stopped');
  assert.equal(recapLine({ rounds: 1, taken: 0, casts: [], stopped: 2 }), 'Won in 1 round · took 0 damage · 2 wind-ups stopped');
  const run = (speed, manual = false) => {
    const logs = []; const self = { ui: {}, hud: { log: (t) => logs.push(t) } };
    const out = { autoplay: true, combat: null }; const fight = (r) => ({ autoplay: !manual, combat: { over: null, round: r } });
    const P = { side: 'player', idx: 0 }; const E0 = { side: 'enemy', idx: 0 };
    settings.set('speed', speed);
    try {
      App.prototype.noteRecap.call(self, out, fight(1), [{ t: 'action', src: P, kind: 'spell', name: 'Ember Bolt' }, { t: 'damage', src: P, dst: E0, amount: 30 }]);
      App.prototype.noteRecap.call(self, fight(1), fight(2), [{ t: 'damage', src: E0, dst: P, amount: 12 }, { t: 'damage', src: E0, dst: P, amount: 0, miss: true }, { t: 'windup', result: 'answered' }, { t: 'action', src: P, kind: 'spell', name: 'Ember Bolt' }]);
      App.prototype.noteRecap.call(self, fight(2), { autoplay: true, combat: { over: 'victory', round: 3 }, loot: {} }, [{ t: 'action', src: P, kind: 'attack', name: 'Staff' }, { t: 'victory' }]);
    } finally { settings.set('speed', 1); }
    return [self.ui.recap, logs];
  };
  const [line, logs] = run(4);
  assert.equal(line, 'Won in 3 rounds · took 12 damage · Ember Bolt ×2, Staff ×1 · 1 wind-up stopped');
  assert.deepEqual(logs, [line], 'logged once');
  assert.equal(run(0)[0], line, 'Instant');
  assert.equal(run(2)[0], null, '2x: no recap');
  assert.equal(run(4, true)[0], null, 'a fight the player played (autoplay off on a step)');
});

test('R5-2c: the early-leave head names the two wins, then the finale boss (summary demoLeft.finale; draft)', async () => {
  const { DEMO_TEXT, fill } = await import('../../src/ui/demo.js');
  assert.equal(fill('leftFinale', { open: 'two', last: 'Greywater Fens', boss: 'Gulmar the Lampdrinker', wins: 'none' }), 'The demo ends when you win two fights in Greywater Fens, then beat Gulmar the Lampdrinker. This run won none there.');
  assert.ok(DEMO_TEXT.leftLine, 'the line without the finale stays');
  const R = await import('../../src/rules.js'); const { CONTENT } = await import('../../src/content/index.js');
  const saved = { ...R.C.GATES }; R.applyDemo(); // restored below (rules.js applyDemo: tests restore the switches)
  try {
  let s = R.step(R.newRun({ classId: 'mage', seed: 5, content: CONTENT, profile: R.debug.setHero({ ...R.newProfile(), runs: 2, welcome: true, guide: 'done' }, 'mage', { level: 3, xp: 0 }) }), { type: 'START_RUN' }).state;
  for (let i = 0; i < 5000 && !(s.zone && s.zone.z === 2); i++) s = R.step(s, R.autoAction(s)).state;
  const x = JSON.parse(R.serialize(s)); x.outcome = 'left';
  assert.deepEqual(R.summary(R.deserialize(JSON.stringify(x), CONTENT)).demoLeft.finale, { boss: 'Gulmar the Lampdrinker', opensAt: 2 });
  } finally { R.setGates(saved); }
});
