// R5-2b (docs/handoffs/design-2026-12-02-r5.md parts B and C, section 12 for the shown names; D188, D193; draft), the engine's
// side, demo runs only and nothing of it in the full game:
// item 0 (D193): STAGGERED is held at STAGGER_CAP (-60 %) in a danger demo run (GATES.dangerDemo); the full game sums every stack.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../../src/rules.js';
import { CONTENT } from '../../src/content/index.js';
import { answerWindup, windupPct } from '../../src/engine/damage.js';

const C = R.C;
/** The demo's switches for the enclosing describe (`over`: switches set on top); every switch restored after it. */
function demoGates(over = {}) {
  let saved = null;
  before(() => { saved = { ...C.GATES }; R.applyDemo(); Object.assign(C.GATES, over); });
  after(() => { R.setGates(saved); });
}
/** A later profile (no lean first run, no welcome) with the class's hero at level H. */
const later = (classId, H) => R.debug.setHero({ ...R.newProfile(), runs: 2, welcome: true, guide: 'done' }, classId, { level: H, xp: 0 });
/** A debug run of the class's hero at level H in zone `zone`, then an encounter with template tid (its own variant). */
function fight(classId, H, tid, { level = null, seed = 9000, zone = 1, profile = null } = {}) {
  const s = R.debug.build({ content: CONTENT, classId, zone, level: R.powerOfLevel(H), seed, profile: profile || later(classId, H) }).state;
  return R.debug.encounter(s, { ids: [tid], level: level ?? R.powerOfLevel(H) }).state;
}
/** Three wind-ups of enemy 0 stopped (answerWindup as an interrupt does): its STAGGERED status after them. */
function stopThree(s) {
  const ev = [];
  for (let k = 0; k < 3; k++) answerWindup(s, ev, 0, { windup: true, id: 'test', name: 'Test', turn: 2 + 4 * k }, 'interrupt', 'test');
  return { st: s.fight.enemies[0].st.find((x) => x.id === 'STAGGERED'), ev };
}

describe('R5-2b item 0 (D193): STAGGERED is held at STAGGER_CAP in a danger demo run', () => {
  demoGates();
  test('three stopped wind-ups: three stacks, value STAGGER_CAP (not 3 × STAGGER_DMG), `cap` on the status, the damage cut at the cap', () => {
    assert.equal(C.STAGGER_CAP, 0.60);
    const s = fight('rogue', 3, 'z1_gorrak');
    assert.ok(s.fight.danger, 'a danger demo fight');
    const { st, ev } = stopThree(s);
    assert.equal(st.stacks, 3);
    assert.equal(st.value, C.STAGGER_CAP);
    assert.equal(st.cap, C.STAGGER_CAP);
    assert.ok(st.deathblowValue <= st.value);
    assert.equal(windupPct(s.fight.enemies[0].st), -C.STAGGER_CAP);
    assert.deepEqual(ev.filter((e) => e.t === 'stagger').map((e) => e.value), [C.STAGGER_DMG, 2 * C.STAGGER_DMG, C.STAGGER_CAP]);
  });
  test('two stops stay at their sum (2 × STAGGER_DMG = the cap): no `cap` mark', () => {
    const s = fight('mage', 3, 'z1_gorrak');
    const ev = [];
    for (let k = 0; k < 2; k++) answerWindup(s, ev, 0, { windup: true, id: 'test', name: 'Test', turn: 2 }, 'interrupt', 'test');
    const st = s.fight.enemies[0].st.find((x) => x.id === 'STAGGERED');
    assert.equal(st.value, 2 * C.STAGGER_DMG);
    assert.equal(st.cap, undefined);
  });
});

describe('R5-2b item 0: the full game and the demo without dangerDemo sum every stack (unchanged)', () => {
  test('full game (no demo): three stops are 3 × STAGGER_DMG, no `cap`', () => {
    const b = R.debug.build({ content: CONTENT, classId: 'rogue', zone: 1, level: 6, seed: 9000 }).state;
    const s = R.debug.encounter(b, { ids: ['z1_gorrak'], level: 6 }).state;
    assert.ok(!s.fight.danger);
    const { st } = stopThree(s);
    assert.ok(Math.abs(st.value - 3 * C.STAGGER_DMG) < 1e-9);
    assert.equal(st.cap, undefined);
  });
  describe('the demo with dangerDemo off', () => {
    demoGates({ dangerDemo: false });
    test('three stops are 3 × STAGGER_DMG', () => {
      const s = fight('hunter', 3, 'z1_gorrak');
      const { st } = stopThree(s);
      assert.ok(Math.abs(st.value - 3 * C.STAGGER_DMG) < 1e-9);
      assert.equal(st.cap, undefined);
    });
  });
});

// ---------------------------------------------------------------- C: the zone 2 finale
const ended = (s) => s.phase === 'SUMMARY' || s.phase === 'ENDED';
const PET = (c) => (c === 'hunter' ? 'ridgewolf' : null);
/**
 * A demo run of the class's hero at level H played by autoplay until the action that starts the finale: { pre (the state
 * before it), action, state (after it), events } or null (the run ended first). `until` may stop earlier on a state.
 */
function toFinale(classId, H, seed, { until = null } = {}) {
  let s = R.step(R.newRun({ classId, petId: PET(classId), seed, content: CONTENT, profile: later(classId, H) }), { type: 'START_RUN' }).state;
  for (let n = 0; n < 20000 && !ended(s); n++) {
    if (until && until(s)) return { pre: s };
    const a = R.autoAction(s);
    const r = R.step(s, a);
    if (r.events.some((e) => e.t === 'finale')) return { pre: s, action: a, state: r.state, events: r.events };
    s = r.state;
  }
  return null;
}
/** Autoplay to the end of the run from s: { state, events (all) }. */
function playOut(s0) {
  let s = s0; const events = [];
  for (let n = 0; n < 20000 && !ended(s); n++) { const r = R.step(s, R.autoAction(s)); events.push(...r.events); s = r.state; }
  return { state: s, events };
}

describe('R5-2b C: the zone 2 finale (GATES.finaleDemo, in DEMO_GATES)', () => {
  demoGates();
  test('constants and content: DEMO_FINALE_OPEN_WINS 2, FINALE_HP_MULT 0.8, FINALE_LEGACY 10, FINALE_WEIR_STAGGER 1; zone 2 names its finale z2_gulmar (kind finale, three abilities, a damaging signature), content valid (strict)', () => {
    assert.equal(C.DEMO_FINALE_OPEN_WINS, 2);
    assert.equal(C.FINALE_HP_MULT, 0.8);
    assert.equal(C.FINALE_LEGACY, 10);
    assert.equal(C.FINALE_WEIR_STAGGER, 1);
    assert.ok(C.DEMO_GATES.finaleDemo && !C.GATES.finaleDemo === false);
    assert.equal(CONTENT.zones[C.DEMO_LAST_ZONE - 1].finale, 'z2_gulmar');
    const t = CONTENT.enemies.z2_gulmar;
    assert.equal(t.name, 'Gulmar the Lampdrinker');
    assert.equal(t.kind, 'finale');
    assert.deepEqual(t.abilities.map((id) => CONTENT.abilities[id].name), ['Drink the Lamps', 'Black Undertow', 'Call the Mudlings']);
    assert.deepEqual(t.abilities.map((id) => CONTENT.abilities[id].template), ['heavy_blow', 'cleave_all', 'summon']);
    assert.ok(CONTENT.enemies.z2_mire_brute.name === t.look, 'his stand-in figure is a template of the zone');
    assert.deepEqual(R.validateContent(CONTENT, { strict: true }), []);
  });
  test('fewer than two wins in Greywater Fens: a Road or the Bell ends the run early (outcome left), no finale', () => {
    let early = null;
    for (let seed = 9000; seed < 9040 && !early; seed++) {
      const x = toFinale('rogue', 3, seed, { until: (s) => s.phase === 'MAP' && s.zone && s.zone.z === 2 && (s.demoWins || 0) < C.DEMO_FINALE_OPEN_WINS && s.exp.bell > 0 });
      if (x && x.pre && !x.action) early = x.pre;
    }
    assert.ok(early, 'a run on zone 2\'s map before two wins with a Bell charge');
    const de = R.demoExit(early);
    assert.equal(de.finale.open, false);
    assert.equal(de.finale.boss, 'Gulmar the Lampdrinker');
    assert.equal(de.finale.opensAt, C.DEMO_FINALE_OPEN_WINS);
    const r = R.step(early, { type: 'RING_BELL' });
    assert.ok(!r.events.some((e) => e.t === 'finale' || e.t === 'fight'));
    assert.equal(r.state.outcome, 'left');
  });
  test('two wins: the Road starts the finale on the causeway (no toll, phase NODE, node type finale), the boss at the dungeon boss\'s level, HP × FINALE_HP_MULT, his Deathblow on turn 2', () => {
    const x = toFinale('mage', 3, 9001);
    assert.ok(x, 'the finale started');
    assert.ok((x.pre.demoWins || 0) >= C.DEMO_FINALE_OPEN_WINS);
    assert.equal(R.demoExit(x.pre).finale.open, true);
    const ev = x.events.find((e) => e.t === 'finale');
    assert.equal(ev.by, x.action.type === 'TAKE_ROAD' ? 'road' : 'bell');
    assert.ok(!x.events.some((e) => e.t === 'time'), 'no toll when it starts');
    const s = x.state;
    assert.equal(s.phase, 'NODE');
    assert.equal(s.node.type, 'finale');
    assert.equal(s.fight.kind, 'finale');
    assert.equal(s.fight.canFlee, true);
    const e = s.fight.enemies[0];
    assert.equal(e.tid, 'z2_gulmar');
    assert.equal(e.kind, 'dboss');
    assert.ok(e.ccImmune);
    const dun = x.pre.zone.nodes.find((n) => n.type === 'dungeon');
    assert.equal(e.level, dun.bossLevel, 'the level of Mawgrim, the Weir\'s boss');
    const plain = R.debug.encounter(R.debug.build({ content: CONTENT, classId: 'mage', zone: 2, level: s.player.level, seed: 9001, profile: later('mage', 3) }).state, { ids: ['z2_gulmar'], level: e.level }).state.fight.enemies[0];
    assert.equal(e.maxHp, Math.max(1, Math.round(plain.maxHp * C.FINALE_HP_MULT)));
    const db = e.track.find((y) => y.deathblow);
    assert.equal(db.turn, C.SIGNATURE_TURN);
    assert.equal(db.name, 'Drink the Lamps');
    // his turn-4 wind-up (Black Undertow, a Crushing hit) once it is on the track
    let g = R.debug.setGod(s, true).state;
    let t4 = null;
    for (let n = 0; n < 6 && g.fight && !t4; n++) { g = R.step(g, { type: 'PASS' }).state; t4 = g.fight && g.fight.enemies[0].track.find((y) => y.turn === C.SIGNATURE_TURN_2); }
    assert.equal(t4.name, 'Black Undertow');
    assert.ok(t4.windup && !t4.deathblow);
    assert.equal(R.windupWord(t4, true), 'crushing');
  });
  test('the finale won: outcome demo at once, the exit the player chose named in demoEnd, the Legacy line `finale` (FINALE_LEGACY), the summary\'s epilogue data', () => {
    let done = 0;
    for (const [cls, seed] of [['hunter', 9002], ['rogue', 9003]]) {
      const x = toFinale(cls, 5, seed);
      const { state, events } = playOut(x.state);
      if (state.outcome !== 'demo') continue;
      done += 1;
      const won = events.find((e) => e.t === 'finaleWon');
      assert.ok(won);
      const end = events.find((e) => e.t === 'demoEnd');
      assert.equal(end.by, won.by);
      assert.equal(end.finale, true);
      assert.ok(!end.early);
      // nothing happens between the win and the run's end but the exit itself
      const i = events.findIndex((e) => e.t === 'finaleWon');
      assert.ok(events.slice(i).every((e) => ['finaleWon', 'time', 'travel', 'bell', 'demoEnd', 'runEnd', 'phase', 'dimming', 'contract', 'swift'].includes(e.t)), JSON.stringify(events.slice(i).map((e) => e.t)));
      const sum = R.summary(state);
      const line = sum.echoes.lines.find((l) => l.id === 'finale');
      assert.equal(line.echoes, C.FINALE_LEGACY);
      assert.equal(sum.demo.finale, true);
      assert.ok(sum.demo.next && (sum.demo.next.cap || sum.demo.next.level === sum.hero.level + 1));
    }
    assert.ok(done >= 1, 'a finale won');
  });
  test('the Bell leads to the finale too; its charge and toll are spent only when he is beaten', () => {
    let x = null;
    for (let seed = 9000; seed < 9030 && !x; seed++) {
      const y = toFinale('rogue', 7, seed, { until: (s) => s.phase === 'MAP' && s.zone && s.zone.z === 2 && R.demoExit(s).finale.open && s.exp.bell > 0 });
      if (y && y.pre && !y.action) x = y.pre;
    }
    assert.ok(x, 'zone 2\'s map with the finale open and a Bell charge');
    const r = R.step(x, { type: 'RING_BELL' });
    const ev = r.events.find((e) => e.t === 'finale');
    assert.equal(ev.by, 'bell');
    assert.equal(r.state.exp.bell, x.exp.bell, 'no charge spent yet');
    assert.equal(r.state.time, x.time, 'no toll yet');
    const { state, events } = playOut(r.state);
    if (state.outcome === 'demo') {
      assert.equal(events.find((e) => e.t === 'demoEnd').by, 'bell');
      assert.ok(events.some((e) => e.t === 'bell'), 'the Bell rang after the win');
    }
  });
  test('fleeing the finale: back on the map on the same node, the run goes on, the next way out starts it again (try 2)', () => {
    const x = toFinale('hunter', 3, 9004);
    let s = R.debug.setGod(x.state, true).state;
    const pos = s.zone.pos;
    for (let n = 0; n < 40 && s.fight; n++) s = R.step(s, { type: 'FLEE' }).state;
    assert.ok(!s.fight, 'fled');
    assert.equal(s.phase, 'MAP');
    assert.equal(s.node, null);
    assert.equal(s.zone.pos, pos);
    assert.ok(!ended(s));
    assert.equal(R.demoExit(s).finale.open, true);
    assert.equal(R.demoExit(s).finale.tries, 1);
    assert.ok(!s.zone.nodes[pos].done || x.pre.zone.nodes[pos].done, 'no node resolved by it');
    const r = R.step(s, x.action);
    assert.equal(r.events.find((e) => e.t === 'finale').tries, 2);
    assert.equal(r.state.fight.kind, 'finale');
  });
  test('the Sunken Weir cleared in this run: Gulmar starts with FINALE_WEIR_STAGGER STAGGERED stacks (event preStagger, estimates with it); the dungeon\'s view says it weakens him', () => {
    const x = toFinale('mage', 5, 9005);
    const pre = JSON.parse(R.serialize(x.pre));
    pre.finale.weir = true;
    const s0 = R.deserialize(JSON.stringify(pre), CONTENT);
    const r = R.step(s0, x.action);
    assert.equal(r.events.find((e) => e.t === 'finale').weir, true);
    const ps = r.events.find((e) => e.t === 'preStagger');
    assert.deepEqual([ps.u, ps.stacks, ps.why], [0, C.FINALE_WEIR_STAGGER, 'weir']);
    const st = r.state.fight.enemies[0].st.find((y) => y.id === 'STAGGERED');
    assert.equal(st.stacks, C.FINALE_WEIR_STAGGER);
    const without = x.state.fight.enemies[0].track.find((y) => y.deathblow);
    const withIt = r.state.fight.enemies[0].track.find((y) => y.deathblow);
    assert.ok(withIt.est < without.est, `Drink the Lamps ${withIt.est} < ${without.est}`);
    // the view: zone 2's dungeon, when known, carries `weakens`
    const dun = R.mapView(x.pre).nodes.find((n) => n.type === 'dungeon');
    if (dun) assert.equal(dun.weakens, true);
  });
  test('a run that clears the Sunken Weir marks it (state.finale.weir) and meets a staggered Gulmar', () => {
    let seen = 0;
    for (let seed = 9000; seed < 9020 && !seen; seed++) {
      const x = toFinale('hunter', 7, seed);
      if (!x || !x.pre.finale.weir) continue;
      seen += 1;
      assert.ok(x.pre.stats.dungeons >= 1);
      assert.ok(x.events.some((e) => e.t === 'preStagger'));
    }
    assert.ok(seen, 'a run that cleared the Weir before the finale');
  });
  test('at half health he calls two adds from the zone\'s add pool (Call the Mudlings), once', () => {
    const x = toFinale('rogue', 5, 9006);
    let s = R.debug.setGod(x.state, true).state;
    const e = s.fight.enemies[0];
    const sums = [];
    for (let n = 0; n < 200 && s.fight && !sums.length; n++) {
      const r = R.step(s, R.autoAction(s));
      for (const y of r.events) if (y.t === 'summon' && y.by === 0) sums.push(y);
      s = r.state;
    }
    assert.ok(sums.length >= 1, 'the summon');
    assert.ok(sums.length <= 2);
    for (const y of sums) assert.ok(CONTENT.zones[1].addPool.some((id) => CONTENT.enemies[id].name === y.name), y.name);
    assert.ok(e.maxHp > 0);
  });
  test('from hero DEATHBLOW_REPEAT_HERO his Deathblow comes back (turn 2 + DEATHBLOW_REPEAT_TURNS); at hero 2 only once', () => {
    // hero 3: the finale itself; hero 2: the template as the Dev menu fights it (the same dungeon boss variant and A2 rule)
    const turnsAt = (H) => {
      const x = H >= C.DEATHBLOW_REPEAT_HERO ? toFinale('mage', H, 9007) : null;
      const s0 = x ? x.state : R.debug.encounter(R.debug.build({ content: CONTENT, classId: 'mage', zone: 2, level: R.powerOfLevel(H), seed: 9007, profile: later('mage', H) }).state, { ids: ['z2_gulmar'] }).state;
      assert.equal(s0.fight.enemies[0].tid, 'z2_gulmar');
      let s = R.debug.setGod(s0, true).state;
      s.fight.enemies[0].hp = s.fight.enemies[0].maxHp = 1e7;
      const turns = new Set();
      for (let n = 0; n < 2 * C.DEATHBLOW_REPEAT_TURNS + 4 && s.fight; n++) {
        for (const y of s.fight.enemies[0].track) if (y.deathblow) turns.add(y.turn);
        s = R.step(s, { type: 'PASS' }).state;
      }
      return [...turns].sort((a, b) => a - b);
    };
    const hi = turnsAt(C.DEATHBLOW_REPEAT_HERO);
    assert.deepEqual(hi.slice(0, 2), [C.SIGNATURE_TURN, C.SIGNATURE_TURN + C.DEATHBLOW_REPEAT_TURNS]);
    assert.deepEqual(turnsAt(2), [C.SIGNATURE_TURN]);
  });
});

describe('R5-2b C: nothing of the finale without its switch', () => {
  demoGates({ finaleDemo: false });
  test('the demo with finaleDemo off: two wins and more, the Road ends the demo as before (no finale, no state.finale, no view field)', () => {
    const x = toFinale('rogue', 3, 9001, { until: (s) => s.phase === 'MAP' && s.zone && s.zone.z === 2 && (s.demoWins || 0) >= C.DEMO_END_WINS });
    assert.ok(x && x.pre && !x.action);
    assert.equal(x.pre.finale, undefined);
    assert.equal(R.demoExit(x.pre).finale, undefined);
    assert.ok(!R.mapView(x.pre).nodes.some((n) => n.weakens));
    const { state, events } = playOut(x.pre);
    assert.ok(!events.some((e) => e.t === 'finale'));
    assert.ok(!(state.result && state.result.summary && state.result.summary.echoes.lines.some((l) => l.id === 'finale')));
  });
});
