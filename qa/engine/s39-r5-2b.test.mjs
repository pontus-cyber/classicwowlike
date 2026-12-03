// R5-2b (docs/handoffs/design-2026-12-02-r5.md parts B and C, section 12 for the shown names; D188, D193; draft), the engine's
// side, demo runs only and nothing of it in the full game:
// item 0 (D193): STAGGERED is held at STAGGER_CAP (-60 %) in a danger demo run (GATES.dangerDemo); the full game sums every stack.
// C: the zone 2 finale (GATES.finaleDemo). B: the demo hall that changes play (GATES.hallDemo): Stillchime (B1), Finer
// Training (B2: Cut Short, Thawfire, Pounce), Style Token's Bearings (B3), the "New:" entries at the camp (B4).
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
    assert.equal(e.xpAs, C.FINALE_XP_AS); // R5-2c (D195 call 2): his kill pays an elite's XP
    assert.equal(C.FINALE_XP_AS, 'elite');
    // R5-2c Rogue lever: a Rogue's finale boss has FINALE_HP_ROGUE of the HP
    const xr = toFinale('rogue', 3, 9001);
    const er = xr.state.fight.enemies[0];
    const pr = R.debug.encounter(R.debug.build({ content: CONTENT, classId: 'rogue', zone: 2, level: xr.state.player.level, seed: 9001, profile: later('rogue', 3) }).state, { ids: ['z2_gulmar'], level: er.level }).state.fight.enemies[0];
    assert.equal(er.maxHp, Math.max(1, Math.round(pr.maxHp * C.FINALE_HP_MULT * C.FINALE_HP_ROGUE)));
    const dun = x.pre.zone.nodes.find((n) => n.type === 'dungeon');
    assert.equal(e.level, Math.min(dun.bossLevel, x.pre.player.level), 'the level of Mawgrim, the Weir\'s boss, at most the hero\'s power level (R5-2c, D195 call 1)');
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
  test('a profile\'s first run (runs 0): his HP × FINALE_HP_FIRST more (the design\'s lever, applied after the sim pass)', () => {
    assert.equal(C.FINALE_HP_FIRST, 0.80);
    const x = toFinale('mage', 3, 9001);
    const pre = JSON.parse(R.serialize(x.pre));
    pre.profile.runs = 0;
    const r = R.step(R.deserialize(JSON.stringify(pre), CONTENT), x.action);
    const eLater = x.state.fight.enemies[0];
    const eFirst = r.state.fight.enemies[0];
    assert.equal(eFirst.level, eLater.level);
    const plain = R.debug.encounter(R.debug.build({ content: CONTENT, classId: 'mage', zone: 2, level: x.state.player.level, seed: 9001, profile: later('mage', 3) }).state, { ids: ['z2_gulmar'], level: eLater.level }).state.fight.enemies[0];
    assert.equal(eFirst.maxHp, Math.max(1, Math.round(plain.maxHp * C.FINALE_HP_MULT * C.FINALE_HP_FIRST)));
    assert.equal(eLater.maxHp, Math.max(1, Math.round(plain.maxHp * C.FINALE_HP_MULT)));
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

// ---------------------------------------------------------------- B: the demo hall that changes play
const HALL3 = { hushbell: 1, lesson: 1, bearing: 1 };
/** A later profile of the class's hero at level H owning `unlocks` (and `bearing`: the hero's last pick). */
function owner(classId, H, unlocks = HALL3, bearing = null) {
  const p = later(classId, H);
  p.unlocks = { ...unlocks };
  if (bearing) p.heroes[classId].bearing = bearing;
  return p;
}
/** A demo run of the class at its start camp (PREP) with `unlocks` owned. */
const camp = (classId, H, unlocks = HALL3, seed = 9100, bearing = null) => R.step(R.newRun({ classId, petId: PET(classId), seed, content: CONTENT, profile: owner(classId, H, unlocks, bearing) }), { type: 'START_RUN' }).state;
/** A fight of the class (hero H, the hall owned) with template tid, at its engage round. */
const hallFight = (classId, H, tid, opts = {}) => fight(classId, H, tid, { ...opts, profile: opts.profile || owner(classId, H, opts.unlocks || HALL3, opts.bearing || null) });
/** Step actions from s; returns { state, events }. */
function play(s0, actions) {
  let s = s0; const events = [];
  for (const a of actions) { const r = R.step(s, typeof a === 'function' ? a(s) : a); events.push(...r.events); s = r.state; }
  return { state: s, events };
}

describe('R5-2b B0-B1: the demo hall and Stillchime (GATES.hallDemo, in DEMO_GATES)', () => {
  demoGates();
  test('the hall: R.demoHall() is DEMO_HALL (470 in all); a run reads hushbell, lesson and bearing from the profile', () => {
    assert.deepEqual(R.demoHall(), [...C.DEMO_HALL]);
    const s = camp('rogue', 3);
    assert.deepEqual([s.meta.hushbell, s.meta.lesson, s.meta.bearing], [true, true, true]);
    const none = camp('rogue', 3, {});
    assert.deepEqual([none.meta.hushbell, none.meta.lesson, none.meta.bearing], [false, false, false]);
    assert.ok(!none.player.bag.some((x) => x.id === 'hushbell'));
    assert.equal(none.player.hush, undefined);
  });
  test('B1: Stillchime starts in the bags and on item slot HUSHBELL_SLOT (key 9) with HUSHBELL_CHARGES rings; it is not sold, dropped or used out of a fight; autoplay keeps its slot', () => {
    const s0 = camp('hunter', 3);
    assert.equal(s0.player.itemBar[C.HUSHBELL_SLOT], 'hushbell');
    assert.equal(s0.player.hush, C.HUSHBELL_CHARGES);
    const it = s0.player.bag.find((x) => x.id === 'hushbell');
    assert.ok(it && it.qty === 1);
    let s = s0;
    for (let n = 0; n < 50 && (s.phase === 'PREP' || s.phase === 'ZONE_HUB'); n++) s = R.step(s, R.autoAction(s)).state;
    assert.equal(s.player.itemBar[C.HUSHBELL_SLOT], 'hushbell', 'autoplay\'s item bar keeps it');
    assert.match(R.whyIllegal(s, { type: 'DISCARD', itemId: it.uid }) || '', /stays with you all run/);
    assert.match(R.whyIllegal(s, { type: 'USE_ITEM', itemId: 'hushbell' }) || '', /cannot be used out of combat/);
    assert.ok(!R.legalActions(s).some((a) => (a.type === 'DISCARD' || a.type === 'SELL') && a.itemId === it.uid));
  });
  test('B1: rung in the engage round at an elite, it marks its Deathblow (turn 2): cancelled when that turn comes (answered: STAGGERED, why hush); one ring a zone', () => {
    const s0 = hallFight('rogue', 3, 'z1_gorrak');
    const ct = R.chimeTarget(s0, 0);
    assert.deepEqual([ct.u, ct.now, ct.turn], [0, false, C.SIGNATURE_TURN]);
    assert.ok(R.legalActions(s0).some((a) => a.type === 'USE_ITEM' && a.slot === C.HUSHBELL_SLOT && a.target === 0));
    let s = R.debug.setGod(s0, true).state;
    const r = R.step(s, { type: 'USE_ITEM', slot: C.HUSHBELL_SLOT, target: 0 });
    const ch = r.events.find((e) => e.t === 'chime');
    assert.deepEqual([ch.u, ch.now, ch.turn, ch.left], [0, false, C.SIGNATURE_TURN, C.HUSHBELL_CHARGES - 1]);
    s = r.state;
    assert.equal(s.player.hush, C.HUSHBELL_CHARGES - 1);
    const x = s.fight.enemies[0].track.find((y) => y.turn === C.SIGNATURE_TURN);
    assert.ok(x.hushed && x.cancel && x.cancel.by === 'HUSH' && x.cancel.stagger);
    assert.match(R.whyIllegal(s, { type: 'USE_ITEM', slot: C.HUSHBELL_SLOT, target: null }) || '', /has rung in this zone/);
    const events = [];
    for (let n = 0; n < 6 && s.fight && !events.some((e) => e.t === 'cancel' && e.by === 'HUSH'); n++) { const q = R.step(s, { type: 'PASS' }); events.push(...q.events); s = q.state; }
    const cancel = events.find((e) => e.t === 'cancel' && e.by === 'HUSH');
    assert.ok(cancel, 'the Deathblow is cancelled at its turn');
    const st = events.find((e) => e.t === 'stagger');
    assert.deepEqual([st.why, st.by, !!st.deathblow], ['hush', 'hushbell', true]);
    assert.ok(!events.some((e) => e.t === 'empower'));
  });
  test('B1: rung while the Deathblow is now, it interrupts it (by hushbell), on a control-immune dungeon boss too', () => {
    for (const tid of ['z1_gorrak', 'z1_belk']) {
      let s = R.debug.setGod(hallFight('mage', 4, tid), true).state;
      for (let n = 0; n < 8 && s.fight; n++) {
        const e = s.fight.enemies[0];
        if (e.intent && e.intent.deathblow && !R.isEngageRound(s)) break;
        s = R.step(s, { type: 'PASS' }).state;
      }
      assert.ok(s.fight && s.fight.enemies[0].intent.deathblow, `${tid}: its Deathblow is now`);
      assert.equal(R.chimeTarget(s, 0).now, true);
      const r = R.step(s, { type: 'USE_ITEM', slot: C.HUSHBELL_SLOT, target: 0 });
      assert.ok(r.events.some((e) => e.t === 'interrupt' && e.by === 'hushbell'), tid);
      const st = r.events.find((e) => e.t === 'stagger');
      assert.deepEqual([st.why, st.by], ['interrupt', 'hushbell'], tid);
      assert.ok(!r.events.some((e) => e.t === 'empower'), tid);
    }
  });
  test('B1: windupView lists Stillchime as an answer (via item, its slot); without a wind-up to stop it is refused', () => {
    const s = hallFight('hunter', 3, 'z1_gorrak');
    const w = R.windupView(s).find((y) => y.deathblow);
    const a = w.answers.find((y) => y.via === 'item');
    assert.deepEqual([a.id, a.slot, a.target, a.sure], ['hushbell', C.HUSHBELL_SLOT, 0, true]);
    const plain = hallFight('hunter', 3, 'z1_hedge_ogre');
    if (!R.chimeTarget(plain, null)) assert.match(R.whyIllegal(plain, { type: 'USE_ITEM', slot: C.HUSHBELL_SLOT, target: null }) || '', /no wind-up to stop/);
  });
  test('B1 (R5-2c, D195 call 4): autoplay rule S rings it at a Deathblow now when no bar answer is ready, at any health; with a bar answer ready it does not', () => {
    let s = R.debug.setGod(hallFight('mage', 4, 'z1_gorrak'), true).state;
    for (let n = 0; n < 8 && s.fight; n++) { if (s.fight.enemies[0].intent && s.fight.enemies[0].intent.deathblow && !R.isEngageRound(s)) break; s = R.step(s, { type: 'PASS' }).state; }
    const q = JSON.parse(R.serialize(s));
    q.player.hp = q.player.d.maxHp; // full health
    q.fight.p.cds = Object.fromEntries(q.player.bar.filter(Boolean).map((id) => [id, q.fight.round + 5])); // no bar answer ready
    assert.deepEqual(R.autoAction(R.deserialize(JSON.stringify(q), CONTENT)), { type: 'USE_ITEM', slot: C.HUSHBELL_SLOT, target: 0 });
    const ready = JSON.parse(R.serialize(s)); ready.fight.p.cds = {}; ready.player.mana = ready.player.d.maxMana;
    const sr = R.deserialize(JSON.stringify(ready), CONTENT);
    const answer = ready.player.bar.some((id) => id && (C.SPELL[id].tags.includes('interrupt') || C.SPELL[id].tags.includes('stun')) && R.isLegal(sr, { type: 'CAST', spellId: id, target: C.SPELL[id].target === 'enemy' ? 0 : null }));
    if (answer) assert.notEqual(R.autoAction(sr).type, 'USE_ITEM');
  });
  test('R5-2c (D195 calls 5-6): autoplay opens with the run\'s Bearing (rule B); the Wile: a sapped enemy woken by damage is off balance', () => {
    const fl = R.debug.setGod(hallFight('mage', 4, 'z1_hedge_ogre', { bearing: 'pyre' }), true).state;
    assert.equal(R.autoAction(fl).option, 'gather_power');
    const le = R.debug.setGod(hallFight('hunter', 4, 'z1_hedge_ogre', { bearing: 'pack' }), true).state;
    assert.equal(R.autoAction(le).option, 'send_pet');
    let w = R.debug.setGod(hallFight('rogue', 4, 'z1_hedge_ogre', { bearing: 'veil' }), true).state;
    w = R.step(w, { type: 'ENGAGE', option: 'sap', target: 0 }).state;
    const r = R.step(w, { type: 'ATTACK', target: 0 });
    assert.ok(r.events.some((e) => e.t === 'offBalance' && e.why === 'wile'));
    let k = R.debug.setGod(hallFight('rogue', 4, 'z1_hedge_ogre', { bearing: 'knife' }), true).state;
    k = R.step(k, { type: 'ENGAGE', option: 'sap', target: 0 }).state;
    assert.ok(!R.step(k, { type: 'ATTACK', target: 0 }).events.some((e) => e.t === 'offBalance' && e.why === 'wile'));
  });
  test('B1: a new zone rings again (HUSHBELL_CHARGES on arrival)', () => {
    let s = camp('rogue', 3);
    let seen = false;
    for (let n = 0; n < 20000 && !ended(s) && !seen; n++) {
      const z = s.zone && s.zone.z;
      if (s.player && s.player.hush === 0 && s.fight == null) { const q = JSON.parse(R.serialize(s)); q.player.hush = 0; s = R.deserialize(JSON.stringify(q), CONTENT); }
      const r = R.step(s, R.autoAction(s));
      if (r.state.zone && z && r.state.zone.z === z + 1) { seen = true; assert.equal(r.state.player.hush, C.HUSHBELL_CHARGES); }
      s = r.state;
    }
    assert.ok(seen, 'the run reached zone 2');
  });
});

describe('R5-2b B2: Finer Training (Cut Short, Thawfire, Pounce)', () => {
  demoGates();
  test('Cut Short: Throat Jab that interrupts a wind-up gives LESSON_ROGUE_CP combo points and its cooldown restarts LESSON_ROGUE_CD rounds shorter; not without the entry', () => {
    const run = (unlocks) => {
      let s = R.debug.setGod(hallFight('rogue', 5, 'z1_gorrak', { unlocks }), true).state;
      for (let n = 0; n < 8 && s.fight; n++) { if (s.fight.enemies[0].intent && s.fight.enemies[0].intent.windup && !R.isEngageRound(s)) break; s = R.step(s, { type: 'PASS' }).state; }
      if (!s.player.spells.throat_jab) return null;
      const q = JSON.parse(R.serialize(s)); q.fight.p.cp = 0; q.fight.p.cds = {}; q.fight.p.energy = 100;
      s = R.deserialize(JSON.stringify(q), CONTENT);
      const r = R.step(s, { type: 'CAST', spellId: 'throat_jab', target: 0 });
      return { r, cp: r.state.fight ? r.state.fight.p.cp : null, cd: r.state.fight ? r.state.fight.p.cds.throat_jab : null, round: s.fight.round };
    };
    const a = run(HALL3); const b = run({});
    assert.ok(a && b, 'the rogue knows Throat Jab at hero 5');
    const ev = a.r.events.find((e) => e.t === 'lesson');
    assert.deepEqual([ev.id, ev.cp, ev.cd], ['cut_short', C.LESSON_ROGUE_CP, C.LESSON_ROGUE_CD]);
    assert.ok(!b.r.events.some((e) => e.t === 'lesson'));
    assert.equal(a.cp - b.cp, C.LESSON_ROGUE_CP);
    assert.equal(b.cd - a.cd, C.LESSON_ROGUE_CD);
  });
  test('Thawfire: Ember Bolt on a Chilled target deals LESSON_MAGE_THAW more and ends the Chill (event lesson thawfire); not without the entry', () => {
    const hit = (unlocks) => {
      const s0 = R.debug.setGod(hallFight('mage', 4, 'z1_hedge_ogre', { unlocks }), true).state;
      const q = JSON.parse(R.serialize(s0));
      q.fight.enemies[0].st.push({ id: 'CHILLED', dur: 3, value: C.CHILL_PCT });
      q.fight.enemies[0].hp = q.fight.enemies[0].maxHp = 1e6;
      q.fight.engage = null; q.fight.round = Math.max(q.fight.round, 2);
      const s = R.deserialize(JSON.stringify(q), CONTENT);
      return R.step(s, { type: 'CAST', spellId: 'ember_bolt', target: 0 });
    };
    // the same seed: the same rolls; with the lesson the hit is × (1 + LESSON_MAGE_THAW) before rounding
    const a = hit(HALL3); const b = hit({});
    const da = a.events.find((e) => e.t === 'damage' && e.spell === 'ember_bolt'); const db = b.events.find((e) => e.t === 'damage' && e.spell === 'ember_bolt');
    // R6-2 (D201): without the entry every demo Mage has Thawfire at THAW_BASE (rotationDemo); the entry raises it to LESSON_MAGE_THAW
    if (da && db && !da.crit && !db.crit) assert.ok(Math.abs(da.amount / db.amount - (1 + C.LESSON_MAGE_THAW) / (1 + C.THAW_BASE)) < 0.05, `${da.amount} / ${db.amount}`);
    if (da) {
      assert.ok(a.events.some((e) => e.t === 'lesson' && e.id === 'thawfire'));
      assert.ok(!a.state.fight.enemies[0].st.some((x) => x.id === 'CHILLED'));
    }
    assert.ok(!b.events.some((e) => e.t === 'lesson'));
  });
  test('Thawfire: autoplay casts no Ember Bolt on a target whose freeze holds back a wind-up', () => {
    const s0 = R.debug.setGod(hallFight('mage', 4, 'z1_gorrak'), true).state;
    const r = R.step(s0, { type: 'ENGAGE', option: 'binding_glyph', target: 0 });
    let s = r.state;
    const held = s.fight.enemies[0].track.some((x) => x.windup && x.cancel && x.cancel.by === 'FROZEN');
    if (held) {
      const a = R.autoAction(s);
      assert.ok(!(a.type === 'CAST' && a.spellId === 'ember_bolt' && a.target === 0), JSON.stringify(a));
    }
  });
  test('Pounce: Lay Trap that stops a wind-up puts POUNCE on the companion; its next attack uses it up', () => {
    let s = R.debug.setGod(hallFight('hunter', 4, 'z1_gorrak'), true).state;
    s = R.step(s, { type: 'ENGAGE', option: 'lay_trap', target: 0 }).state;
    const events = [];
    for (let n = 0; n < 6 && s.fight && !events.some((e) => e.t === 'lesson'); n++) { const q = R.step(s, { type: 'PASS' }); events.push(...q.events); s = q.state; }
    const ev = events.find((e) => e.t === 'lesson');
    assert.ok(ev && ev.id === 'pounce', 'Pounce when the trap stops the Deathblow');
    const pet = (x) => (x.fight && x.fight.pet ? x.fight.pet.st : []);
    if (s.fight && pet(s).some((x) => x.id === 'POUNCE')) {
      for (let n = 0; n < 4 && s.fight && pet(s).some((x) => x.id === 'POUNCE'); n++) s = R.step(s, { type: 'PASS' }).state;
      assert.ok(!s.fight || !pet(s).some((x) => x.id === 'POUNCE'), 'used up by the pet\'s next attack');
    }
  });
});

describe('R5-2b B3: Style Token (the six Bearings)', () => {
  demoGates();
  test('the camp shows the class\'s two Bearings, the control one picked first; SET_OUT carries the pick (event bearing), the hero keeps it for the next camp', () => {
    const s = camp('mage', 3);
    const bv = R.bearingView(s);
    assert.deepEqual(bv.options.map((o) => o.id), C.BEARINGS.mage);
    assert.equal(bv.pick, C.BEARINGS.mage[1]);
    assert.match(R.whyIllegal(s, { type: 'SET_OUT', bearing: 'knife' }) || '', /not a Bearing of the mage/);
    assert.ok(R.legalActions(s).some((a) => a.type === 'SET_OUT' && a.bearing === 'pyre'));
    const r = R.step(s, { type: 'SET_OUT', bearing: 'pyre' });
    assert.equal(r.state.bearing, 'pyre');
    assert.ok(r.events.some((e) => e.t === 'bearing' && e.id === 'pyre'));
    assert.equal(R.bearingView(camp('mage', 3, HALL3, 9101, 'pyre')).pick, 'pyre', 'the last pick preselected');
    const no = camp('mage', 3, { hushbell: 1 });
    assert.equal(R.bearingView(no), null);
    assert.match(R.whyIllegal(no, { type: 'SET_OUT', bearing: 'pyre' }) || '', /no Style Token/);
    assert.equal(R.step(no, { type: 'SET_OUT' }).state.bearing, undefined);
  });
  test('engageOptions names the run\'s Bearing on the option it changes', () => {
    const s = hallFight('rogue', 3, 'z1_hedge_ogre', { bearing: 'knife' });
    assert.equal(s.bearing, 'knife');
    const o = R.engageOptions(s);
    assert.equal(o.find((x) => x.id === 'ambush').bearing, 'knife');
    assert.ok(!o.find((x) => x.id === 'sap').bearing);
  });
  const opener = (cls, bearing, option, tid = 'z1_hedge_ogre', unlocks = HALL3) => {
    const s = R.debug.setGod(hallFight(cls, 4, tid, { bearing, unlocks }), true).state;
    return R.step(s, { type: 'ENGAGE', option, target: ['gather_power'].includes(option) ? null : 0 });
  };
  const st = (r, u, id) => (u === 'player' ? r.state.fight.p.st : u === 'pet' ? r.state.fight.pet.st : r.state.fight.enemies[u].st).find((x) => x.id === id);
  test('the Wile: Sap holds BEARING_VEIL_SAP more; the Pitfall: the trap stuns BEARING_SNARE_STUN more; the Leash: the pet leads BEARING_PACK_TURNS more and LEASH (+BEARING_PACK_DMG)', () => {
    const sap = (b) => st(opener('rogue', b, 'sap'), 0, 'SAPPED');
    assert.equal(sap('veil').dur - sap('knife').dur, C.BEARING_VEIL_SAP);
    const trap = (b) => st(opener('hunter', b, 'lay_trap', 'z1_gorrak'), 0, 'TRAP');
    assert.equal(trap('snare').stun - trap('pack').stun, C.BEARING_SNARE_STUN);
    const lead = (b) => opener('hunter', b, 'send_pet');
    assert.equal(st(lead('pack'), 'pet', 'TAUNT').dur - st(lead('snare'), 'pet', 'TAUNT').dur, C.BEARING_PACK_TURNS);
    assert.equal(st(lead('pack'), 'pet', 'LEASH').value, C.BEARING_PACK_DMG);
    assert.equal(st(lead('snare'), 'pet', 'LEASH'), undefined);
  });
  test('the Flare: Gathered Power holds BEARING_PYRE_SPELLS more spells; the Glaze: Binding Glyph also Chills every enemy', () => {
    const g = (b) => st(opener('mage', b, 'gather_power'), 'player', 'GATHER').stacks;
    assert.equal(g('pyre') - g('rime'), C.BEARING_PYRE_SPELLS);
    const glyph = (b) => opener('mage', b, 'binding_glyph');
    assert.ok(st(glyph('rime'), 0, 'CHILLED'));
    assert.equal(st(glyph('pyre'), 0, 'CHILLED'), undefined);
  });
  test('the Fleet Hand: Ambush × BEARING_KNIFE_MULT (the same rolls)', () => {
    const dmg = (b) => opener('rogue', b, 'ambush').events.find((e) => e.t === 'damage' && e.dst === 0);
    const a = dmg('knife'); const b = dmg('veil');
    if (a && b && !a.crit && !b.crit) assert.ok(Math.abs(a.amount / b.amount - C.BEARING_KNIFE_MULT) < 0.05, `${a.amount} / ${b.amount}`);
    assert.ok(a, 'Ambush hit');
  });
  test('the hero record keeps the run\'s Bearing (preselected next time)', () => {
    const s = R.step(camp('hunter', 3), { type: 'SET_OUT', bearing: 'pack' }).state;
    const out = R.step(s, { type: 'ABANDON_RUN' }).state;
    const p = R.step(out, { type: 'END_RUN' }).state.result.profile;
    assert.equal(p.heroes.hunter.bearing, 'pack');
  });
});

describe('R5-2b B4: the start camp names a play-changing entry new since the last run, once', () => {
  demoGates();
  test('since.hall: the entries owned now and not at the last start', () => {
    let p = owner('mage', 3, { hushbell: 1 });
    let s = R.step(R.newRun({ classId: 'mage', seed: 9120, content: CONTENT, profile: p }), { type: 'START_RUN' }).state;
    s = R.step(s, { type: 'SET_OUT' }).state;
    p = R.step(R.step(s, { type: 'ABANDON_RUN' }).state, { type: 'END_RUN' }).state.result.profile;
    p.unlocks = { ...p.unlocks, lesson: 1 };
    const s2 = R.step(R.newRun({ classId: 'mage', seed: 9121, content: CONTENT, profile: p }), { type: 'START_RUN' }).state;
    assert.deepEqual(R.heroView(s2).since.hall, ['lesson']);
    const p3 = R.step(R.step(R.step(s2, { type: 'SET_OUT' }).state, { type: 'ABANDON_RUN' }).state, { type: 'END_RUN' }).state.result.profile;
    const s3 = R.step(R.newRun({ classId: 'mage', seed: 9122, content: CONTENT, profile: p3 }), { type: 'START_RUN' }).state;
    assert.deepEqual(R.heroView(s3).since.hall, [], 'named once');
  });
});

describe('R5-2b B: nothing of the new hall without its switch, and nothing in the full game', () => {
  describe('the demo with hallDemo off', () => {
    demoGates({ hallDemo: false });
    test('a profile that owns the three entries gets nothing of them (no Stillchime, no Bearing, no lesson keys)', () => {
      const s = camp('rogue', 3);
      assert.equal(s.meta.hushbell, undefined);
      assert.ok(!s.player.bag.some((x) => x.id === 'hushbell'));
      assert.equal(R.bearingView(s), null);
      assert.equal(R.step(s, { type: 'SET_OUT' }).state.bearing, undefined);
    });
  });
  test('the full game: no Stillchime in any legal action list, no SET_OUT with a Bearing', () => {
    const s = R.step(R.newRun({ classId: 'hunter', petId: 'ridgewolf', seed: 9130, content: CONTENT }), { type: 'START_RUN' }).state;
    assert.ok(!R.legalActions(s).some((a) => a.bearing || a.itemId === 'hushbell'));
    assert.equal(R.bearingView(s), null);
  });
});
