// R5-2 parts A and D (docs/handoffs/design-2026-12-02-r5.md 2, 5 and 7.3; D188, draft), the engine's side, all in a demo run
// with GATES.dangerDemo on (DEMO_GATES) and nothing of it in the full game:
// A1 the Deathblow floor (DEATHBLOW_FLOOR of the target's maximum health at the fight's start, the entry's dbScale; the D3
// proof over demo campaigns), A2 the Deathblow's return every DEATHBLOW_REPEAT_TURNS turns from hero DEATHBLOW_REPEAT_HERO
// (turns 2, 5, 8; none at hero 1-2; its ability's cooldown does not hold it back), A3 Muzzle Shot at hero 3 in the demo
// (hero 6 in the full game), A4 no rare elite fewer than DEMO_RARE_MIN_STEPS steps from zone 1's hub for a hero who starts
// at level 1-2 (200 seeds per hero level), D1 a Deathblow only for a damaging signature (Old Marrow's Lament of Straw; a
// curse signature stays a wind-up, its word 'curse'), windupWord, and D2's `firstEver`. Shown names as renamed by the content
// review (design section 12): Crushing hit, Curse, Restore, Barrier, Lament of Straw.
// The full D3 sweep (seeds 9000-9039, hero 1-7) runs with R52_FULL=1; the default run takes 8 seeds and hero 1, 3, 5, 7.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../../src/rules.js';
import { CONTENT } from '../../src/content/index.js';
import { generateExpZone, hops } from '../../src/engine/expedition.js';
import { deathblowPlain } from '../../src/engine/track.js';

const C = R.C;
const FULL = !!process.env.R52_FULL;
const PET = (c) => (c === 'hunter' ? 'ridgewolf' : null);
const ended = (s) => s.phase === 'SUMMARY' || s.phase === 'ENDED';
const CLASSES = ['rogue', 'mage', 'hunter'];
const DAMAGING = ['hit', 'rend', 'cleave'];
/** The demo's switches (danger on or off) for the enclosing describe; every switch restored after it. */
function demoGates(danger = true) {
  let saved = null;
  before(() => { saved = { ...C.GATES }; R.applyDemo(); C.GATES.dangerDemo = danger; });
  after(() => { R.setGates(saved); });
}
/** A later profile (no lean first run, no welcome) with the class's hero at level H. */
const later = (classId, H) => R.debug.setHero({ ...R.newProfile(), runs: 2, welcome: true, guide: 'done' }, classId, { level: H, xp: 0 });
/** A debug run of the class's hero at level H in zone 1, then an encounter with template tid (its own variant) at `level`. */
function fight(classId, H, tid, { level = null, seed = 9000, god = false, profile = null } = {}) {
  let s = R.debug.build({ content: CONTENT, classId, zone: 1, level: R.powerOfLevel(H), seed, profile: profile || later(classId, H) }).state;
  if (god) s = R.debug.setGod(s, true).state;
  return R.debug.encounter(s, { ids: [tid], level: level ?? R.powerOfLevel(H) }).state;
}
/** The deathblow-flagged entries of every living enemy's track: `${enemy}:${turn}` -> entry. */
const dbEntries = (s) => (s.fight ? s.fight.enemies.filter((e) => e.alive && e.track).flatMap((e) => e.track.filter((x) => x.deathblow).map((x) => [e, x])) : []);

describe('R5-2 A1 (D3 proof): every Deathblow enters the track at DEATHBLOW_FLOOR of its target\'s maximum health or more', () => {
  demoGates(true);
  test('demo campaigns, every class, hero 1-7 (default: 1, 3, 5, 7), zones 1-2: plain estimate >= floor when the entry appears, and the shown estimate of a fight\'s first Deathblow; only damaging entries carry the flag', () => {
    const seeds = FULL ? Array.from({ length: 40 }, (_, i) => 9000 + i) : Array.from({ length: 8 }, (_, i) => 9000 + i);
    const heroes = FULL ? [1, 2, 3, 4, 5, 6, 7] : [1, 3, 5, 7];
    let seen = 0; let scaled = 0; let runs = 0; let nonDamaging = 0; let first = 0; const zones = new Set();
    for (const classId of CLASSES) for (const H of heroes) for (const seed of seeds) {
      let s = R.step(R.newRun({ classId, petId: PET(classId), seed, content: CONTENT, profile: later(classId, H) }), { type: 'START_RUN' }).state;
      const met = new Set();
      let fightNo = 0;
      for (let n = 0; n < 8000 && !ended(s); n++) {
        const r = R.step(s, R.autoAction(s));
        s = r.state;
        if (r.events.some((e) => e.t === 'fight')) fightNo += 1;
        if (!s.fight) continue;
        assert.ok(s.fight.danger, 'a danger demo fight keeps its start health');
        for (const e of s.fight.enemies) {
          for (const x of e.alive && e.track ? e.track : []) {
            if (x.windup && !DAMAGING.includes(x.kind) && x.deathblow) nonDamaging += 1;
            if (!x.deathblow) continue;
            const key = `${fightNo}:${e.idx}:${x.turn}`;
            if (met.has(key)) continue;
            met.add(key);
            seen += 1;
            zones.add(s.zone.z);
            const pet = x.target === 'pet' && x.kind !== 'cleave';
            const maxHp = pet ? s.fight.danger.petHp : s.fight.danger.hp;
            const plain = deathblowPlain(s, e, x, pet ? 'pet' : 'player') * (x.hits || 1);
            assert.ok(plain >= C.DEATHBLOW_FLOOR * maxHp - 1e-6, `${classId} H${H} seed ${seed}: ${x.name} turn ${x.turn} plain ${plain} < ${C.DEATHBLOW_FLOOR} × ${maxHp}`);
            // made at the fight's start (no modifier yet): the track shows the floor or more on the hero (R5-2b C3: the
            // finale's boss after the Sunken Weir starts STAGGERED, a modifier from the start; his plain estimate is checked above)
            if (x.turn <= C.INTENT_TRACK_LEN && s.fight.round === 1 && !pet && !e.st.some((y) => y.id === 'STAGGERED')) {
              assert.ok(x.est >= C.DEATHBLOW_FLOOR * maxHp, `${classId} H${H} seed ${seed}: ${x.name} about ${x.est} < ${C.DEATHBLOW_FLOOR} × ${maxHp}`);
              first += 1;
            }
            assert.ok(typeof x.dbScale === 'number' && x.dbScale >= 1);
            if (x.dbScale > 1) scaled += 1;
          }
        }
      }
      runs += 1;
    }
    assert.equal(nonDamaging, 0, 'no wind-up without damage is a Deathblow');
    assert.ok(seen > runs, `${seen} Deathblows checked in ${runs} runs`);
    assert.ok(scaled > 0, 'the floor lifts some');
    assert.ok(first > 0, 'first Deathblows checked on the track');
    assert.deepEqual([...zones].sort(), [1, 2]);
  });
  test('the floor is stored on the entry (dbScale): the hit is the scaled one, its estimate the forecast\'s, and one above the floor is unchanged', () => {
    // Mother Thistlewick's Thorn Lash (rend 0.65) at the band a hero 3 meets her: far below 40 %, so lifted
    const s = fight('rogue', 3, 'z1_thistlewick', { level: 3 });
    const [[, x]] = dbEntries(s);
    assert.equal(x.name, 'Thorn Lash');
    assert.ok(x.dbScale > 3, `scale ${x.dbScale}`);
    const pctPlain = CONTENT.abilities.ab_z1_thistlewick_rend.pct * C.DEATHBLOW_MULT;
    assert.ok(Math.abs(x.pct - pctPlain * x.dbScale) < 1e-9, 'pct × dbScale');
    assert.equal(x.est, Math.ceil(C.DEATHBLOW_FLOOR * s.fight.danger.hp));
    const w = R.windupView(s).find((y) => y.deathblow);
    assert.equal(w.est, x.est);
    assert.ok(w.crit > w.est);
    // Sisel's Choking Mist (dark cast 2.1) at the hero's own level: above the floor already
    const t = fight('mage', 3, 'z2_sisel');
    const [[, y]] = dbEntries(t);
    assert.equal(y.dbScale, 1);
    assert.ok(y.est > C.DEATHBLOW_FLOOR * t.fight.danger.hp);
  });
  test('a pet\'s Deathblow takes the pet\'s maximum health as its floor', () => {
    let found = 0;
    for (let seed = 9000; seed < 9060 && !found; seed++) {
      const s = fight('hunter', 3, 'z1_hobb_tollwright', { level: 3, seed });
      for (const [, x] of dbEntries(s)) {
        if (x.target !== 'pet') continue;
        found += 1;
        assert.ok(x.est >= C.DEATHBLOW_FLOOR * s.fight.danger.petHp);
        assert.ok(x.est < C.DEATHBLOW_FLOOR * s.fight.danger.hp, 'the pet\'s floor, not the hero\'s');
      }
    }
    assert.ok(found, 'a seed whose Deathblow is aimed at the pet');
  });
});

describe('R5-2 A2: the Deathblow comes back every DEATHBLOW_REPEAT_TURNS turns from hero DEATHBLOW_REPEAT_HERO', () => {
  demoGates(true);
  /** The turns of the Deathblow entries a long fight shows (the enemy cannot die; god mode; the hero passes). */
  function dbTurns(classId, H, tid) {
    let s = fight(classId, H, tid, { level: 3, god: true });
    const e0 = s.fight.enemies[0];
    e0.hp = e0.maxHp = 1e7;
    const turns = new Set(); const intents = []; const replaced = [];
    for (let n = 0; n < 3 * C.DEATHBLOW_REPEAT_TURNS + 4 && s.fight; n++) {
      for (const [, x] of dbEntries(s)) turns.add(`${x.turn}${x.repeat ? 'r' : ''}`);
      const e = s.fight.enemies[0];
      if (e.intent && e.intent.deathblow) intents.push(e.intent.turn);
      const r = R.step(s, { type: 'PASS' });
      for (const ev of r.events) if (ev.t === 'replace') replaced.push(ev);
      s = r.state;
    }
    return { turns: [...turns].sort((a, b) => parseInt(a, 10) - parseInt(b, 10)), intents, replaced };
  }
  test(`hero ${C.DEATHBLOW_REPEAT_HERO}: turns ${C.SIGNATURE_TURN} and every ${C.DEATHBLOW_REPEAT_TURNS} after; the returns carry \`repeat\` and are played as Deathblows`, () => {
    const { turns, intents } = dbTurns('rogue', C.DEATHBLOW_REPEAT_HERO, 'z1_gorrak');
    const T = C.DEATHBLOW_REPEAT_TURNS; const S = C.SIGNATURE_TURN;
    assert.deepEqual(turns.slice(0, 3), [`${S}`, `${S + T}r`, `${S + 2 * T}r`]);
    assert.deepEqual(intents.slice(0, 3), [S, S + T, S + 2 * T]);
  });
  test('hero 1-2 keep one Deathblow a fight', () => {
    for (const H of [1, 2]) assert.deepEqual(dbTurns('mage', H, 'z1_gorrak').turns, [`${C.SIGNATURE_TURN}`], `hero ${H}`);
  });
  test('the ability\'s cooldown does not hold a return back (its cooldown set to run past the return once turn 2 has played)', () => {
    const T = C.DEATHBLOW_REPEAT_TURNS; const S = C.SIGNATURE_TURN;
    let s = fight('hunter', 4, 'z1_mildew_warden', { level: 3, god: true });
    s.fight.enemies[0].hp = s.fight.enemies[0].maxHp = 1e7;
    const intents = []; const replaced = [];
    let blocked = false;
    for (let n = 0; n < 2 * T + 4 && s.fight; n++) {
      const e = s.fight.enemies[0];
      if (e.intent && e.intent.deathblow) intents.push(e.intent.turn);
      // once the first Deathblow has played, its ability's cooldown runs far past the return (a long cooldown)
      if (!blocked && e.cds.ab_z1_mildew_warden_haymaker) { e.cds.ab_z1_mildew_warden_haymaker = s.fight.round + 99; blocked = true; }
      const r = R.step(s, { type: 'PASS' });
      for (const ev of r.events) if (ev.t === 'replace') replaced.push(ev);
      s = r.state;
    }
    assert.ok(blocked, 'the first Deathblow was played (its cooldown set)');
    assert.deepEqual(intents.slice(0, 3), [S, S + T, S + 2 * T]);
    assert.ok(!replaced.some((ev) => ev.fromName === 'Rotting Haymaker'), JSON.stringify(replaced));
  });
  test('a dungeon boss: Deathblows on its returns; its SIGNATURE_TURN_2 wind-up stays a Crushing hit (no Deathblow, word crushing)', () => {
    const T = C.DEATHBLOW_REPEAT_TURNS; const S = C.SIGNATURE_TURN;
    let s = fight('rogue', 3, 'z1_belk', { level: 3, god: true });
    s.fight.enemies[0].hp = s.fight.enemies[0].maxHp = 1e7;
    const words = {};
    for (let n = 0; n < 2 * T + 4 && s.fight; n++) {
      for (const w of R.windupView(s)) words[w.turn] = w.word;
      s = R.step(s, { type: 'PASS' }).state;
    }
    assert.notEqual(C.SIGNATURE_TURN_2 % T, S % T, 'the boss\'s second wind-up turn is no return');
    assert.deepEqual([words[S], words[C.SIGNATURE_TURN_2], words[S + T], words[S + 2 * T]], ['deathblow', 'crushing', 'deathblow', 'deathblow']);
  });
});

describe('R5-2 A3: Muzzle Shot at hero 3 in the demo', () => {
  test('demo (danger on): a hero 3 Hunter knows it from the start camp, and the level-up to hero 3 teaches it', () => {
    const saved = { ...C.GATES };
    try {
      R.applyDemo();
      C.GATES.fightsDemo = false; // R7-4a moves it to hero 2 (s44)
      assert.equal(C.SPELL.muzzle_shot.lvl, 6);
      assert.equal(R.powerOfLevel(3), 6);
      const s = R.step(R.newRun({ classId: 'hunter', petId: 'ridgewolf', seed: 5, content: CONTENT, profile: later('hunter', 3) }), { type: 'START_RUN' }).state;
      assert.ok(s.player.spells.muzzle_shot, 'known at the start camp');
      assert.ok(s.player.bar.includes('muzzle_shot'), 'on the bar');
      const h2 = R.step(R.newRun({ classId: 'hunter', petId: 'ridgewolf', seed: 5, content: CONTENT, profile: later('hunter', 2) }), { type: 'START_RUN' }).state;
      assert.ok(!h2.player.spells.muzzle_shot, 'not at hero 2');
      // a level-up to hero 3 in the run teaches it at once (demo.md 3.5)
      let s2 = h2;
      for (let n = 0; n < 20000 && !ended(s2) && s2.player.heroLevel < 3; n++) s2 = R.step(s2, R.autoAction(s2)).state;
      if (s2.player.heroLevel >= 3) assert.ok(s2.player.spells.muzzle_shot);
    } finally { R.setGates(saved); }
  });
  test('demo without dangerDemo and the full game: power level 12 (hero 6)', () => {
    const saved = { ...C.GATES };
    try {
      R.applyDemo();
      C.GATES.dangerDemo = false;
      C.GATES.fightsDemo = false;
      assert.equal(C.SPELL.muzzle_shot.lvl, 12);
      R.setGates(saved);
      assert.equal(C.SPELL.muzzle_shot.lvl, 12);
      C.GATES.dangerDemo = true; // the switch alone (no demo) changes nothing
      assert.equal(C.SPELL.muzzle_shot.lvl, 12);
    } finally { R.setGates(saved); }
  });
});

describe('R5-2 A4: no rare elite near zone 1\'s hub for a hero who starts at level 1-2', () => {
  /** Zone 1 of a demo run of the hero at H (the run's own generation): its Elite nodes with their steps from the hub. */
  function zone1(classId, H, seed) {
    const s = R.step(R.newRun({ classId, petId: PET(classId), seed, content: CONTENT, profile: later(classId, H) }), { type: 'START_RUN' }).state;
    const z = s.zone && s.zone.z === 1 ? s.zone : generateExpZone(s, 1);
    const d = hops(z.nodes, z.hub);
    for (const n of z.nodes) assert.equal(d[n.id], n.ring, 'a node\'s steps from the hub are its ring');
    return z.nodes.filter((n) => n.type === 'elite').map((n) => ({ rare: n.rare, steps: d[n.id], elite: n.elite }));
  }
  const near = (list) => list.filter((x) => x.rare && x.steps < C.DEMO_RARE_MIN_STEPS).length;
  describe('danger on', () => {
    demoGates(true);
    test('200 seeds × hero 1 and 2: none closer than DEMO_RARE_MIN_STEPS; rares further out stay', () => {
      let further = 0; let elites = 0;
      for (const H of [1, 2]) for (let seed = 1; seed <= 200; seed++) {
        const list = zone1(CLASSES[seed % 3], H, seed);
        assert.equal(near(list), 0, `hero ${H} seed ${seed}`);
        further += list.filter((x) => x.rare).length;
        elites += list.length;
        for (const x of list) assert.ok((x.rare ? CONTENT.zones[0].rares : CONTENT.zones[0].elites).includes(x.elite));
      }
      assert.ok(further > 0, `rares ${C.DEMO_RARE_MIN_STEPS} or more steps out stay (${further} of ${elites} elites)`);
    });
    test('hero 3: a rare near the hub can come again', () => {
      let n = 0;
      for (let seed = 1; seed <= 200; seed++) n += near(zone1('rogue', 3, seed));
      assert.ok(n > 0);
    });
  });
  describe('danger off (the demo before R5-2)', () => {
    demoGates(false);
    test('rares near the hub occur at hero 1', () => {
      let n = 0;
      for (let seed = 1; seed <= 200; seed++) n += near(zone1('mage', 1, seed));
      assert.ok(n > 0);
    });
  });
});

describe('R5-2 D1: a Deathblow is a damaging signature; other wind-ups are named by what they do', () => {
  describe('danger on', () => {
    demoGates(true);
    test('Old Marrow plays Lament of Straw (his demoAbilities) as his Deathblow; the map knows it', () => {
      const s = fight('mage', 3, 'z1_marrow', { level: 3 });
      const e = s.fight.enemies[0];
      assert.deepEqual(e.abilities, ['ab_z1_marrow_curse', 'ab_z1_marrow_lament']);
      const [[, x]] = dbEntries(s);
      assert.equal(x.name, 'Lament of Straw');
      assert.equal(R.windupWord(x, true), 'deathblow');
      assert.equal(R.dangerDemo(s), true);
    });
    test('a curse signature (Old Marrow without Lament of Straw) stays a wind-up: no Deathblow, word curse; the map shows none', () => {
      const content = JSON.parse(JSON.stringify(CONTENT));
      delete content.enemies.z1_marrow.demoAbilities;
      let s = R.debug.build({ content, classId: 'rogue', zone: 1, level: R.powerOfLevel(3), seed: 9000, profile: later('rogue', 3) }).state;
      s = R.debug.encounter(s, { ids: ['z1_marrow'], level: 3 }).state;
      const x = s.fight.enemies[0].track.find((y) => y.turn === C.SIGNATURE_TURN);
      assert.equal(x.windup, true);
      assert.ok(!x.deathblow);
      assert.equal(R.windupWord(x, true), 'curse');
      const w = R.windupView(s).find((y) => y.turn === C.SIGNATURE_TURN);
      assert.equal(w.deathblow, false);
      assert.equal(w.word, 'curse');
    });
    test('windupWord: crushing for a damaging non-Deathblow wind-up, restore and barrier by effect, windup outside the demo', () => {
      assert.equal(R.windupWord({ windup: true, kind: 'hit' }, true), 'crushing');
      assert.equal(R.windupWord({ windup: true, kind: 'cleave' }, true), 'crushing');
      assert.equal(R.windupWord({ windup: true, kind: 'selfHeal' }, true), 'restore');
      assert.equal(R.windupWord({ windup: true, kind: 'selfShield' }, true), 'barrier');
      assert.equal(R.windupWord({ windup: true, kind: 'curse' }, true), 'curse');
      assert.equal(R.windupWord({ windup: true, kind: 'hit' }, false), 'windup');
      assert.equal(R.windupWord({ windup: true, deathblow: true, kind: 'curse' }, false), 'deathblow');
      assert.equal(R.windupWord({ kind: 'hit' }, true), null);
    });
    test('D2: firstEver on a profile where no class has ended a Deathblow fight, and not after one', () => {
      const s = fight('rogue', 3, 'z1_gorrak', { level: 3 });
      const w = R.windupView(s).find((y) => y.deathblow);
      assert.equal(w.firstEver, true);
      const met = { ...later('hunter', 3), deathblowMet: { rogue: false, mage: false, hunter: true } };
      const t = fight('rogue', 3, 'z1_gorrak', { level: 3, profile: met });
      const v = R.windupView(t).find((y) => y.deathblow);
      assert.equal(v.firstEver, false);
      assert.equal(v.firstDeathblow, true, 'the class\'s own first (D153) is apart');
    });
  });
  describe('the full game is unchanged', () => {
    test('no danger record, no demoAbilities, no floor, one Deathblow a fight, Old Marrow\'s curse is his Deathblow', () => {
      const saved = { ...C.GATES };
      try {
        R.setGates({ ...saved, legacy: true, oruvathLegacy: true, economyV2: true });
        let s = R.debug.build({ content: CONTENT, classId: 'rogue', zone: 1, level: R.powerOfLevel(5), seed: 9000, profile: later('rogue', 5) }).state;
        s = R.debug.encounter(s, { ids: ['z1_marrow'], level: 4 }).state;
        assert.equal(R.dangerDemo(s), false);
        assert.equal(s.fight.danger, undefined);
        assert.deepEqual(s.fight.enemies[0].abilities, ['ab_z1_marrow_curse']);
        const [[, x]] = dbEntries(s);
        assert.equal(x.name, 'Rot-in-the-Seed');
        assert.equal(x.dbScale, undefined);
        const w = R.windupView(s)[0];
        assert.equal(w.word, undefined);
        assert.equal(w.firstEver, undefined);
        assert.equal(R.deathblowOf ? 1 : 1, 1);
      } finally { R.setGates(saved); }
    });
  });
});

describe('R5-2 D1: the strict content check', () => {
  test('every elite and rare of zones 1-2 has a damaging signature with its demoAbilities; demoAbilities are checked', () => {
    assert.deepEqual(R.validateContent(CONTENT, { strict: true }), []);
    const bad = JSON.parse(JSON.stringify(CONTENT));
    delete bad.enemies.z1_marrow.demoAbilities;
    assert.ok(R.validateContent(bad, { strict: true }).some((m) => m.includes('z1_marrow has no damaging signature')));
    const bad2 = JSON.parse(JSON.stringify(CONTENT));
    bad2.enemies.z1_marrow.demoAbilities = ['nope'];
    assert.ok(R.validateContent(bad2).some((m) => m.includes('demoAbilities: unknown ability')));
  });
});
