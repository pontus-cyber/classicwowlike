// R7 phase 1, the UI's items (docs/handoffs/design-2026-12-12-r7.md 3.3, 4.2, 5; D209; lines draft), in Node: R7-5c the upgrade
// line in damage and health (ui-text.js deltaWords, upgradeCardLine; the bridge's upgradeDelta), R7-7 the demo's walking stops
// (app.js walkStopOf: no stop for two upgrades or a non-hard elite, a talent point is the player's, the Dimming once a zone with
// its cost), the finale's first Deathblow (app.js autoHoldOf, finaleFirstDb), the demo end's heading (demo.js), and R7-6b the
// hall's suggestion (the bridge's nextHall `why`, its tally; demo.js hallWhyLine). The browser side: ui-regress part R7P.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
const R = await import('../../src/rules.js');
const { CONTENT } = await import('../../src/content/index.js');
const { createBridge, HALL_FIT_LOW_HP, HALL_FIT_STOPPED } = await import('../../src/ui/engine-bridge.js');
const T = await import('../../src/ui/ui-text.js');
const D = await import('../../src/ui/demo.js');
const { App, finaleFirstDb } = await import('../../src/ui/app.js');
const { settings } = await import('../../src/ui/settings.js');
const withDemo = (fn) => () => { const old = { ...R.C.GATES }; R.applyDemo(); try { return fn(); } finally { R.setGates(old); } };
const PROFILE = () => ({ ...R.newProfile(), runs: 2, welcome: true, guide: 'done' });
const src = (f) => readFileSync(new URL(`../../src/ui/${f}`, import.meta.url), 'utf8');

/** The first item-reward stage of a demo autoplay run (no loot waiting). */
function atReward(seed) {
  let s = R.newRun({ classId: 'rogue', seed, content: CONTENT, profile: PROFILE(), mapMode: 'expedition', prep: true });
  s = R.step(s, { type: 'START_RUN' }).state;
  s = R.step(s, { type: 'SET_OUT' }).state;
  for (let i = 0; i < 4000 && s.phase !== 'ENDED'; i++) {
    if (s.node && s.node.stage === 'reward' && s.node.rewards.length && s.node.rewards[0].kind === 'items' && !s.loot.length) return s;
    const a = R.autoAction(s); if (!a) return null;
    s = R.step(s, a).state;
  }
  return null;
}

test('R7-5c: the upgrade line in damage and health (draft): whole per cent, health in points, nothing that rounds to zero', () => {
  assert.equal(T.deltaWords({ dmg: 0.0412, hp: 12 }), '+4 % damage, +12 health');
  assert.equal(T.deltaWords({ dmg: -0.021, hp: 0 }), '-2 % damage');
  assert.equal(T.deltaWords({ dmg: 0.004, hp: 0 }), '+0.4 % damage', 'under 1 %: one decimal');
  assert.equal(T.deltaWords({ dmg: 0.0003, hp: 0 }), '', 'nothing that rounds to zero');
  assert.equal(T.deltaWords({ dmg: 0, hp: -5 }), '-5 health');
  assert.equal(T.deltaWords(null), '');
  assert.deepEqual(T.upgradeCardLine({ up: true, empty: false }, { dmg: 0.04, hp: 12 }), { cls: 'good', text: '▲ +4 % damage, +12 health' });
  assert.deepEqual(T.upgradeCardLine({ up: true, empty: true }, { dmg: 0.04, hp: 0 }), { cls: 'good', text: '▲ Empty slot: +4 % damage' });
  assert.deepEqual(T.upgradeCardLine({ up: false }, { dmg: -0.021, hp: -5 }), { cls: 'bad', text: '▼ -2 % damage, -5 health' }, 'no "Not an upgrade" when the numbers say it');
  assert.deepEqual(T.upgradeCardLine({ up: true }, { dmg: 0, hp: 0 }, { stats: { armor: 20 } }, { stats: { armor: 8 } }), { cls: 'good', text: '▲ +12 Armor' }, 'a gain in neither: the stat that changed');
  assert.deepEqual(T.upgradeCardLine({ up: false }, { dmg: 0, hp: 0 }, { stats: { armor: 15 } }, { stats: { armor: 18 } }), { cls: 'bad', text: '▼ -3 Armor' }, 'a loss in neither: the stat that changed');
  assert.deepEqual(T.upgradeCardLine({ up: false }, { dmg: 0, hp: 0 }), { cls: 'muted', text: 'Not an upgrade' }, 'nothing changes');
  assert.equal(T.upgradeCardLine({ up: false, off: true }, { dmg: 0.1, hp: 3 }), null, 'another class\'s main stat keeps its own line');
  assert.equal(T.upgradeCardLine({ up: true }, null), null, 'no delta (the full game): the score line');
  // "score" leaves the demo's lines: the reward card and the tooltip read the delta first
  assert.match(src('screens.js'), /const dl = upgradeCardLine\(U, ctx\.bridge\.upgradeDelta \? ctx\.bridge\.upgradeDelta\(it\) : null/);
  assert.match(src('tooltip.js'), /if \(!dl && !U\.off && diff !== 0 && told\(ctx, 'score', item\.uid\)\)/);
});

test('R7-5c: the bridge\'s upgradeDelta in a demo run is R.upgradeDelta of the engine item; the full game and a switch that is off give null', withDemo(() => {
  const s = atReward(8) || atReward(9);
  assert.ok(s, 'a reward stage');
  const b = createBridge({ seed: 8 }); b.testLoad(R.serialize(s));
  const choices = b.view.loot.choices.filter((c) => c.kind === 'gear');
  assert.ok(choices.length >= 1);
  const eng = R.deserialize(b.serialized(), CONTENT);
  for (const c of choices) {
    const d = b.upgradeDelta(c); const want = R.upgradeDelta(eng, c._raw);
    assert.deepEqual(d, want, c.name);
    assert.equal(T.upgradeCardLine(b.upgrade(c), d, c, b.view.player.equip[c.slot] || null) !== null, !b.upgrade(c).off);
  }
  const was = R.C.GATES.lootDemo;
  R.C.GATES.lootDemo = false;
  try { const b2 = createBridge({ seed: 8 }); b2.testLoad(R.serialize(s)); assert.equal(b2.upgradeDelta(b2.view.loot.choices[0]), null, 'GATES.lootDemo off: the score line'); } finally { R.C.GATES.lootDemo = was; }
  R.setGates({ ...R.C.GATES, demo: false });
  const full = structuredClone(s); full.demo = false;
  const b3 = createBridge({ seed: 8 }); b3.testLoad(R.serialize(full));
  assert.equal(b3.upgradeDelta(b3.view.loot.choices[0]), null, 'not a demo run: the score line');
}));

// ---- R7-7: the walking stops
const node = (id, extra = {}) => ({ id, type: 'quest', done: false, dimmed: false, ...extra });
function mapView(over = {}, player = {}) {
  const nodes = [node(0, { type: 'hub' }), node(1, { type: 'elite', name: 'Gorrak the Fieldbreaker', level: 3 }), node(2, { type: 'dungeon', name: 'The Sunken Weir', level: 3 }), node(3, { dimmed: true }), node(4), node(5, { dimmed: true })];
  return { phase: 'MAP', autoplay: true, time: 7, seed: 11, player: { hp: 100, maxHp: 100, level: 3, talentPoints: 0, ...player }, loot: null, combat: null, zone: { idx: 1, exp: { pos: 0, nodes, ...over } } };
}
const fake = (action, opts = {}) => ({ fightSeq: 3, hardNow: App.prototype.hardNow, data: opts.demo === false ? {} : { demo: { dimStep: opts.dimStep ?? null } },
  bridge: { upgrade: (it) => ({ up: !!it.up }), hardFightNow: () => opts.cue || null, walkAction: () => (action ? { type: 'ENGINE', action } : { type: 'PASS' }) } });
const stopOf = (self, v) => App.prototype.walkStopOf.call(self, v);

test('R7-7: the demo\'s walking stops: none for two upgrades or a non-hard elite or dungeon; a talent point, a hard place and the end are the player\'s', () => {
  settings.set('autoWalk', true);
  try {
    const loot = { ...mapView(), phase: 'NODE', loot: { kind: 'reward', choices: [{ id: 'a', up: true }, { id: 'b', up: true }] } };
    assert.equal(stopOf(fake(null), loot), null, 'two upgrades: walking takes one itself');
    assert.equal(stopOf(fake(null, { demo: false }), loot).kind, 'walkReward', 'the full game keeps its reward stop');
    assert.equal(stopOf(fake({ type: 'MOVE', nodeId: 1 }), mapView()), null, 'an elite not marked hard: walking fights it');
    assert.equal(stopOf(fake({ type: 'MOVE', nodeId: 2 }), mapView()), null, 'a dungeon not marked hard: walking goes in');
    assert.equal(stopOf(fake({ type: 'MOVE', nodeId: 1 }, { demo: false }), mapView()).kind, 'walkSpecial', 'the full game keeps it');
    const hard = stopOf(fake({ type: 'MOVE', nodeId: 2 }, { cue: { hard: true, lost: 4, tries: 5 } }), mapView());
    assert.equal(hard.kind, 'walkHard'); assert.equal(hard.decision, true);
    const tp = stopOf(fake({ type: 'MOVE', nodeId: 4 }), mapView({}, { talentPoints: 1, level: 9 }));
    assert.deepEqual([tp.kind, tp.key, tp.decision], ['walkTalent', 'walk:talent:9:1', true]);
    assert.equal(T.autoHoldLine(tp.kind, tp.vars), 'Autoplay stopped: you have a talent point. Your pick.');
    assert.deepEqual(T.holdKeyLine('walkTalent'), { keys: ['Space', 'Enter'], text: 'lets autoplay play; the point waits. N opens your talents.' });
    assert.equal(stopOf(fake({ type: 'MOVE', nodeId: 4 }, { demo: false }), mapView({}, { talentPoints: 1 })), null, 'the full game: walking spends it');
    const end = stopOf(fake({ type: 'TAKE_ROAD' }), mapView({ demoExit: { wins: 1, need: 3, done: false, finale: { boss: 'Gulmar the Lampdrinker', open: false } } }));
    assert.deepEqual([end.kind, end.decision], ['walkEnd', true]);
  } finally { settings.set('autoWalk', false); }
});

test('R7-7: the Dimming stops walking once a zone in the demo, and with R7-8\'s rule on its line names the cost', () => {
  settings.set('autoWalk', true);
  try {
    const self = fake({ type: 'MOVE', nodeId: 3 }, { dimStep: 0.1 });
    const a = stopOf(self, mapView());
    assert.equal(a.kind, 'walkDimCost');
    assert.equal(T.autoHoldLine(a.kind, a.vars), 'Autoplay stopped: the next place is in the Dimming (-10 % health). Your move.');
    assert.deepEqual(stopOf(self, mapView()), a, 'the same stop while it is up');
    self.dimStopAt = { zone: a.zone, key: a.key }; // shown (noteAutoHold), then let go
    const later = mapView(); later.time = 9; later.zone.exp.pos = 3;
    assert.equal(stopOf(fake({ type: 'MOVE', nodeId: 5 }, { dimStep: 0.1 }), later).kind, 'walkDimCost', 'a fresh page (no stop seen) stops');
    assert.equal(stopOf(Object.assign(fake({ type: 'MOVE', nodeId: 5 }, { dimStep: 0.1 }), { dimStopAt: self.dimStopAt }), later), null, 'the second Dimmed step of the zone: no stop');
    const z2 = mapView(); z2.zone.idx = 2;
    assert.equal(stopOf(Object.assign(fake({ type: 'MOVE', nodeId: 3 }, { dimStep: 0.1 }), { dimStopAt: self.dimStopAt }), z2).kind, 'walkDimCost', 'the next zone stops once more');
    assert.equal(stopOf(fake({ type: 'MOVE', nodeId: 3 }), mapView()).kind, 'walkDim', 'R7-8\'s rule off: the line names no cost');
    const full = Object.assign(fake({ type: 'MOVE', nodeId: 3 }, { demo: false }), { dimStopAt: self.dimStopAt });
    assert.equal(stopOf(full, mapView()).kind, 'walkDim', 'the full game stops every time');
  } finally { settings.set('autoWalk', false); }
});

// ---- R7-7: the finale's first Deathblow is the player's
const boss = (statuses = []) => ({ idx: 0, name: 'Gulmar the Lampdrinker', rank: 'dboss', alive: true, statuses });
const finale = (statuses, extra = {}) => ({ phase: 'NODE', autoplay: true, loot: null, node: null, combat: { kind: 'finale', over: false, round: 2, enemies: [boss(statuses)], windups: [], ...extra } });
const holdOf = (self, v) => App.prototype.autoHoldOf.call(self, v);
const fightSelf = (demo = true) => ({ fightSeq: 4, freeFight: -1, bellHold: null, data: demo ? { demo: {} } : {}, walkStopOf: () => null });

test('R7-7: the finale holds without a button until Gulmar\'s first Deathblow is stopped or lands; then the finale\'s hold as before', () => {
  assert.equal(finaleFirstDb(finale([]).combat), true);
  assert.equal(finaleFirstDb(finale([{ id: 'STAGGERED', stacks: 1, deathblows: 0 }]).combat), true, 'the Weir\'s head start is no Deathblow');
  assert.equal(finaleFirstDb(finale([{ id: 'STAGGERED', stacks: 1, deathblows: 1 }]).combat), false, 'stopped');
  assert.equal(finaleFirstDb(finale([{ id: 'EMPOWERED', stacks: 1, deathblows: 1 }]).combat), false, 'landed');
  const self = fightSelf();
  const h0 = holdOf(self, finale([]));
  assert.deepEqual([h0.kind, h0.mine, h0.key, h0.vars.short], ['finaleDb', true, 'finaleDb:4', 'Gulmar']);
  assert.equal(T.autoHoldLine(h0.kind, h0.vars), "Autoplay paused: Gulmar's Deathblow is yours.");
  // the player's own switch turned on in the fight does not hand it over while it is still to come
  self.freeFight = 4;
  assert.equal(holdOf(self, finale([])).kind, 'finaleDb');
  assert.equal(holdOf(self, finale([{ id: 'EMPOWERED', stacks: 1, deathblows: 1 }])), null, 'after it the switch the player turned on gives the fight to autoplay');
  self.freeFight = -1;
  const h1 = holdOf(self, finale([{ id: 'STAGGERED', stacks: 1, deathblows: 1 }]));
  assert.deepEqual([h1.kind, h1.mine, h1.key], ['finale', undefined, 'boss:4'], 'after it: the finale\'s hold with its button');
  assert.equal(holdOf(fightSelf(false), finale([])).kind, 'finale', 'outside the demo: as before');
  // "Let autoplay play" does nothing to the player's Deathblow; the button is hidden for it
  const rel = { autoHeld: h0, holdFree: new Set(), noteAutoHold() { throw new Error('released'); } };
  App.prototype.releaseHold.call(rel);
  assert.equal(rel.holdFree.size, 0);
  assert.match(src('app.js'), /this\.hud\.els\.letgo\.classList\.toggle\('hidden', hold\.kind === 'bell' \|\| !!hold\.mine\)/);
});

test('R7-7: the demo end below the cap reads "<zone> cleared" and that the demo goes on; "End of the demo" at the cap (draft)', () => {
  assert.equal(D.fill('cleared', { last: 'Greywater Fens' }), 'Greywater Fens cleared');
  assert.equal(D.fill('goesOn', { level: 4, what: 'Smoke Veil and your first talent points' }), 'The demo goes on. Next: level 4 brings Smoke Veil and your first talent points.');
  assert.equal(D.DEMO_TEXT.heading, 'End of the demo');
  assert.match(src('demo.js'), /const head = atCap \? DEMO_TEXT\.heading : fill\('cleared', \{ last: d\.zones\[d\.lastZone - 1\] \}\);/);
});

// ---- R7-6b: the hall suggests what fits the run just played
test('R7-6b: the why lines name the entry and what the run did (draft)', () => {
  const ctx = { data: { meta: { entries: { satchel: { potions: 3 } } } } };
  assert.equal(D.hallWhyLine({ id: 'deathblow', n: 1 }, 'Stillchime', ctx), 'A Deathblow hit you this run. Stillchime stops one in every zone.');
  assert.equal(D.hallWhyLine({ id: 'lowHp' }, 'Stillchime', ctx), 'Your health fell under half in a fight. Stillchime stops one Deathblow in every zone.');
  assert.equal(D.hallWhyLine({ id: 'fell' }, 'Stillchime', ctx), 'Your hero fell this run. Stillchime stops one Deathblow in every zone.');
  assert.equal(D.hallWhyLine({ id: 'stopped', n: 3 }, 'Finer Training', ctx), 'You stopped 3 wind-ups. Finer Training makes your answer hit harder.');
  assert.equal(D.hallWhyLine({ id: 'potion', n: 1 }, 'Packed Satchel', ctx), 'You drank 1 potion this run. Packed Satchel starts every run with 3.');
  assert.equal(D.hallWhyLine({ id: 'death' }, 'Packed Satchel', ctx), 'Your hero fell this run. Packed Satchel starts every run with 3 potions.');
  assert.match(D.hallWhyLine({ id: 'style' }, 'Style Token', ctx), /^A new way to open your fights: Style Token lets you pick a Bearing/);
  assert.equal(D.hallWhyLine(null, 'x', ctx), '');
  assert.deepEqual([HALL_FIT_LOW_HP, HALL_FIT_STOPPED], [0.5, 2]);
});

test('R7-6b: a demo run\'s end names the entry that fits it (the design\'s order), the hall marks it until it is bought or the next run starts', withDemo(() => {
  const seen = [];
  for (const [cls, seed] of [['rogue', 21], ['mage', 22]]) {
    const b = createBridge({ seed, demo: true });
    b.dispatch({ type: 'SELECT_CLASS', classId: cls });
    for (let i = 0; i < 9000 && b.view.phase !== 'SUMMARY'; i++) { const r = b.dispatch({ type: 'AUTO' }); if (!r.ok) break; }
    assert.equal(b.view.phase, 'SUMMARY', `${cls}: the run ends`);
    const t = b.tally(); const nh = b.view.meta.after.nextHall; const sm = R.summary(R.deserialize(b.serialized(), CONTENT));
    assert.ok(t && nh, `${cls}: a tally and a suggestion`);
    // the first fitting entry the balance buys, in the design's order
    const offers = b.view.meta.offers; const buys = (id) => { const o = offers.find((x) => x.id === id); return !!o && o.available && o.rank < o.ranks && o.nextCost <= b.view.meta.after.echoes; };
    const fit = [...(t.db > 0 || t.low < 0.5 ? ['hushbell'] : []), ...(t.stopped >= 2 ? ['lesson'] : []), ...(sm.potionsUsed > 0 || sm.resurrectsUsed > 0 || (sm.tutorial && sm.tutorial.rescues > 0) || sm.outcome === 'death' ? ['satchel'] : []), 'bearing'];
    const want = fit.find(buys);
    if (want) { assert.equal(nh.id, want, `${cls}: ${JSON.stringify({ t, fit, nh })}`); assert.ok(nh.why && D.hallWhyLine(nh.why, nh.name, { data: b.data }), 'with its why'); } else assert.ok(!nh.why, 'none fits the balance: the entry before R7-6b, no why');
    seen.push(nh.id);
    b.dispatch({ type: 'END_RUN' });
    const sg = b.view.meta.suggest;
    if (nh.why) assert.deepEqual([sg.id, sg.name], [nh.id, nh.name], 'the hall marks it'); else assert.equal(sg, null);
    if (nh.why) { b.dispatch({ type: 'META_BUY', id: nh.id }); assert.equal(b.view.meta.suggest, null, 'bought: no mark'); }
  }
  assert.ok(seen.length === 2);
}));
