// Demo blind round 4, R4-3 (BACKLOG 2026-11-29; feedback 2026-11-29-blind-demo-r4-skipper and -newcomer; lines draft), the
// bridge's and the screens' logic in Node: a reward choice shows in one panel with the fight's loot and any item still
// waiting (loot.found), so "Items waiting" never stands before a contract's choice; choosing takes that loot as far as the
// bags allow; one press from the camp to the map when zone 1's hub needs no choice (hubNoChoice); the one-click walk over
// cleared places (travelPlan) pays what its MOVEs pay. The browser side is ui-regress part AJ.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
const R = await import('../../src/rules.js');
const { CONTENT } = await import('../../src/content/index.js');
const { createBridge } = await import('../../src/ui/engine-bridge.js');
const { hubNoChoice } = await import('../../src/ui/prep.js');
const { travelLine } = await import('../../src/ui/screens.js');
/** The demo's rules for one test, then the switches as they were (qa/ui/index.js runs every file in one process). */
const withDemo = (fn) => () => { const old = { ...R.C.GATES }; R.applyDemo(); try { return fn(); } finally { R.setGates(old); } };
/** R6-6: the demo's rules with GATES.bagsDemo off, the reward path R4-3 was written for (with it on: qa/ui/r6-5-6.test.mjs). */
const withDemoNoBags = (fn) => () => { const old = { ...R.C.GATES }; R.applyDemo(); R.C.GATES.bagsDemo = false; try { return fn(); } finally { R.setGates(old); } };

const PROFILE = () => ({ ...R.newProfile(), runs: 2, welcome: true, guide: 'done' });
/** A run on autoplay (every board contract taken), the bags filled with gear copies before each move; returns the first state `want` accepts. */
function find(seed, want) {
  let s = R.newRun({ classId: 'rogue', seed, content: CONTENT, profile: PROFILE(), mapMode: 'expedition', prep: true });
  s = R.step(s, { type: 'START_RUN' }).state;
  for (let i = 0; i < s.prep.board.length; i++) { const r = R.step(s, { type: 'TAKE_CONTRACT', index: i }); if (!r.error) s = r.state; }
  s = R.step(s, { type: 'SET_OUT' }).state;
  for (let i = 0; i < 4000 && s.phase !== 'ENDED'; i++) {
    const a = R.autoAction(s);
    if (a && a.type === 'MOVE' && s.phase === 'MAP' && s.player.bag.length < R.bagCapacity(s)) {
      const g = s.player.equipped.chest; let k = 0;
      while (s.player.bag.length < R.bagCapacity(s)) s.player.bag.push({ ...g, uid: `fill${i}-${k++}` });
      continue;
    }
    if (want(s)) return s;
    s = R.step(s, a).state;
  }
  return null;
}
const engineState = (b) => R.deserialize(b.backend.serialized(), CONTENT);

test('a quest and a contract with full bags: one panel each, the contract\'s choice comes next with the quest\'s item in it (bagsDemo off)', withDemoNoBags(() => {
  // the fight is won and the node waits at its rewards: the quest's, then the contract's
  // the first of seeds 8-30 whose run (every board contract taken) reaches a quest that completes a contract
  let s = null; let seed = 8;
  for (; seed <= 30 && !s; seed++) s = find(seed, (x) => x.node && x.node.stage === 'reward' && x.node.rewards.length > 1 && x.node.rewards.some((r) => r.contract) && !x.loot.length);
  assert.ok(s, 'a quest node that completes a contract');
  // worn gear far above: no reward is an upgrade, so the quest's item has no room
  for (const it of Object.values(s.player.equipped)) if (it) { for (const k of Object.keys(it.stats)) it.stats[k] += 40; }
  const b = createBridge({ seed });
  b.testLoad(R.serialize(s));
  assert.equal(b.view.loot.kind, 'reward');
  const r1 = b.dispatch({ type: 'CHOOSE_REWARD', i: 0 });
  assert.ok(r1.ok, r1.error);
  const L = b.view.loot;
  assert.equal(L.kind, 'contract', 'the contract\'s choice, not "Items waiting"');
  assert.equal(L.choices.length, 3);
  assert.equal(L.found.items.length, 1, 'the quest\'s item waits in the same panel');
  assert.ok(L.found.items[0].pending);
  assert.deepEqual(L.found.fit, { take: 0, left: 1 });
  // choosing the contract's reward leaves the waiting item behind (no room), with one log line
  const r2 = b.dispatch({ type: 'CHOOSE_REWARD', i: 0 });
  assert.ok(r2.ok, r2.error);
  assert.ok(r2.events.some((e) => e.t === 'msg' && e.quiet && /^Left behind \(bags full\): /.test(e.text)), JSON.stringify(r2.events.filter((e) => e.t === 'msg')));
  const st = engineState(b);
  assert.ok(!(st.node && st.node.stage === 'reward'), 'both rewards chosen');
  assert.ok(!st.loot.some((x) => x.uid === L.found.items[0].uid), 'the quest\'s item was left');
}));

test('the fight\'s spoils show in the reward\'s panel and are taken with the choice, a slot kept for the reward (bagsDemo off)', withDemoNoBags(() => {
  const s = find(8, (x) => x.node && x.node.stage === 'reward' && x.node.rewards.length && !x.loot.length);
  assert.ok(s);
  // room for two: two spoils wait in the loot window
  s.player.bag.splice(0, 2);
  const g = s.player.equipped.chest;
  s.loot.push({ ...g, uid: 'sp1', name: 'First Vest' }, { ...g, uid: 'sp2', name: 'Second Vest' });
  const b = createBridge({ seed: 8 });
  b.testLoad(R.serialize(s));
  const L = b.view.loot;
  assert.notEqual(L.kind, 'loot', 'no Loot window before the choice');
  assert.deepEqual(L.found.items.map((x) => x.uid).sort(), ['sp1', 'sp2']);
  const pick = L.choices[0].uid;
  const r = b.dispatch({ type: 'CHOOSE_REWARD', i: 0 });
  assert.ok(r.ok, r.error);
  const st = engineState(b);
  const bag = st.player.bag.map((x) => x.uid);
  assert.ok(bag.includes('sp1'), 'one spoil taken');
  assert.ok(!bag.includes('sp2') && !st.loot.some((x) => x.uid === 'sp2'), 'the other left behind: the last slot was kept for the reward');
  assert.ok(bag.includes(pick), 'the reward is in the bags');
  assert.ok(r.events.some((e) => e.t === 'msg' && e.text === 'Left behind (bags full): Second Vest.'), JSON.stringify(r.events.filter((e) => e.t === 'msg')));
  // Equip now (equip: true) needs no slot: both spoils taken when two slots are free
  const b2 = createBridge({ seed: 8 });
  b2.testLoad(R.serialize(s));
  const r3 = b2.dispatch({ type: 'CHOOSE_REWARD', i: 0, equip: true });
  assert.ok(r3.ok, r3.error);
  const st2 = engineState(b2);
  assert.ok(['sp1', 'sp2'].every((u) => st2.player.bag.some((x) => x.uid === u)));
}));

test('hubNoChoice: only with no offer, no lesson, no talent point, nearly full and a Healing Draught; never in the guided run', () => {
  const base = { phase: 'ZONE_HUB', zone: { idx: 0 }, tutorial: null, loot: null, contracts: { hub: null }, trainer: { useful: false },
    player: { hp: 100, maxHp: 100, talentPoints: 0, res: { kind: 'mana', cur: 95, max: 100 }, bag: [{ id: 'healing_draught' }] } };
  assert.equal(hubNoChoice(base), true);
  const w = (patch) => hubNoChoice({ ...base, ...patch });
  assert.equal(w({ contracts: { hub: { id: 'x' } } }), false, 'an offer');
  assert.equal(w({ trainer: { useful: true } }), false, 'a lesson');
  assert.equal(w({ player: { ...base.player, talentPoints: 1 } }), false, 'a talent point');
  assert.equal(w({ player: { ...base.player, hp: 80 } }), false, 'hurt');
  assert.equal(w({ player: { ...base.player, res: { kind: 'mana', cur: 50, max: 100 } } }), false, 'low mana');
  assert.equal(w({ player: { ...base.player, bag: [] } }), false, 'no potion: the Vendor');
  assert.equal(w({ tutorial: { on: true } }), false, 'the guided run');
  assert.equal(w({ phase: 'MAP' }), false);
});

test('travelPlan: a cleared place over cleared places, the walk\'s tolls as its MOVEs pay them; null next door', withDemo(() => {
  let found = null;
  for (const seed of [3, 4, 5]) {
    let s = R.newRun({ classId: 'rogue', seed, content: CONTENT, profile: PROFILE(), mapMode: 'expedition', prep: true });
    s = R.step(R.step(s, { type: 'START_RUN' }).state, { type: 'SET_OUT' }).state;
    const b = createBridge({ seed });
    for (let i = 0; i < 3000 && s.phase !== 'ENDED' && !found; i++) {
      if (s.phase === 'MAP' && !s.fight && !s.node && !s.loot.length) {
        b.testLoad(R.serialize(s));
        for (const n of R.mapView(s).nodes) { const pl = (n.done || n.hub) && n.id !== s.zone.pos ? b.travelPlan(n.id) : null; if (pl && pl.path.length >= 2) { found = { s, b, id: n.id, plan: pl }; break; } }
      }
      s = R.step(s, R.autoAction(s)).state;
    }
    if (found) break;
  }
  assert.ok(found, 'a walk of two or more steps');
  const { s, b, id, plan } = found;
  assert.equal(plan.path[plan.path.length - 1], id);
  assert.ok(s.zone.nodes[s.zone.pos].nb.includes(plan.path[0]));
  const mv = R.mapView(s);
  for (const x of plan.path.slice(0, -1)) assert.ok(mv.nodes[x].done && !mv.nodes[x].hub && !mv.nodes[x].dimmed, `step ${x} is a cleared place`);
  const t0 = s.time;
  for (const x of plan.path) assert.ok(b.dispatch({ type: 'MOVE', nodeId: x }).ok);
  assert.equal(Math.round((engineState(b).time - t0) * 1000) / 1000, plan.time, 'the same tolls as the MOVEs');
  assert.match(travelLine(plan), /^Click to walk here over cleared places: \d+ steps, \d+ tolls?\.$/);
  const b2 = createBridge({ seed: 1 }); b2.testLoad(R.serialize(s));
  for (const n of s.zone.nodes[s.zone.pos].nb) assert.equal(b2.travelPlan(n), null, `neighbour ${n}: no plan`);
}));
