// R7 phase 1 (docs/handoffs/design-2026-12-12-r7.md, D209; draft), the engine's side, every case in a demo run (C.DEMO_GATES)
// unless it says otherwise:
// R7-4a  the next spells at hero 2 (GATES.fightsDemo, DEMO_SPELL_FIGHTS): learned at the level-up to hero 2, free, on the bar;
//        Mend Companion stays at hero 3; the full game and fightsDemo off keep the old levels.
// R7-4c  the lead enemy (fightsDemo): LEAD_ORDER, HP x LEAD_HP_DEMO, its turn-2 wind-up in every fight; none in special fights
//        or the guided zone's overlay fights; answered (stopped or killed first): `leadStopped` and the drops one rarity up.
// R7-5a  reward choices (lootDemo): at max(node level, hero power level), never below uncommon, every gear piece in its own slot,
//        the first in the slot where it gains most; lootDemo off and the full game roll as before.
// R7-5d  autoplay (and walking) takes the reward with the biggest damage gain (lootDemo), then health, then item score.
// Later items add their checks below.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../../src/rules.js';
import { CONTENT } from '../../src/content/index.js';

const C = R.C;
const PET = (c) => (c === 'hunter' ? 'ridgewolf' : null);
const ended = (s) => s.phase === 'SUMMARY' || s.phase === 'ENDED';
/** The demo's switches for the enclosing describe (and `extra` on top); every switch restored after it. */
function demoGates(extra = {}) {
  let saved = null;
  before(() => { saved = { ...C.GATES }; R.applyDemo(); Object.assign(C.GATES, extra); });
  after(() => { R.setGates(saved); });
}
const later = (classId, H = 1, xp = 0) => R.debug.setHero({ ...R.newProfile(), runs: 2, welcome: true, guide: 'done' }, classId, { level: H, xp });
const start = (classId, seed, profile) => R.step(R.newRun({ classId, petId: PET(classId), seed, content: CONTENT, profile, mapMode: 'expedition', prep: true }), { type: 'START_RUN' }).state;
/** Autoplay a run until `stop(state, events)` or its end; returns { s, hit } (hit: the step's events where stop held). */
function autoUntil(s, stop, max = 20000) {
  for (let n = 0; n < max && !ended(s); n++) {
    const a = R.autoAction(s); if (!a) break;
    const r = R.step(s, a); s = r.state;
    if (stop(s, r.events)) return { s, hit: r.events };
  }
  return { s, hit: null };
}

describe('R7-4a: the next spells at hero 2 (fightsDemo)', () => {
  demoGates();
  const NEW = { rogue: ['shadowstep_strike', 'throat_jab'], mage: ['rime_burst'], hunter: ['mark_prey', 'muzzle_shot'] };
  test('learn levels: power 3 (hero 2) for the five; Mend Companion stays at hero 3', () => {
    assert.equal(R.powerOfLevel(2), 3);
    for (const id of Object.values(NEW).flat()) assert.equal(C.SPELL[id].lvl, 3, id);
    assert.equal(C.SPELL.mend_companion.lvl, 6);
  });
  for (const cls of Object.keys(NEW)) {
    test(`${cls}: the level-up to hero 2 learns ${NEW[cls].join(', ')} free, on the bar`, () => {
      const s0 = start(cls, 31, later(cls, 1, C.HERO_XP_DEMO[0] - 1));
      for (const id of NEW[cls]) assert.equal(s0.player.spells[id], undefined, `${id} not known at hero 1`);
      const { s, hit } = autoUntil(s0, (st, ev) => ev.some((e) => e.t === 'levelUp' && e.heroLevel === 2));
      assert.ok(hit, 'level 2 reached');
      const learns = hit.filter((e) => e.t === 'learn');
      assert.deepEqual(learns.map((e) => e.spell).sort(), [...NEW[cls]].sort());
      for (const e of learns) { assert.equal(e.free, true); assert.equal(e.by, 'level'); }
      for (const id of NEW[cls]) assert.ok(s.player.bar.includes(id), `${id} on the bar`);
    });
  }
  test('a hero 2 starts the run with them (the start camp teaches what the level allows)', () => {
    for (const cls of Object.keys(NEW)) {
      const s = start(cls, 5, later(cls, 2));
      for (const id of NEW[cls]) assert.ok(s.player.spells[id], `${cls} ${id}`);
      if (cls === 'hunter') assert.ok(!s.player.spells.mend_companion);
    }
  });
});

describe('R7-4a: fightsDemo off and the full game keep the old learn levels', () => {
  test('demo without fightsDemo: hero 3 (power 4 or 6); full game: 4, 6, 10, 4, 12', () => {
    const saved = { ...C.GATES };
    try {
      R.applyDemo(); C.GATES.fightsDemo = false;
      assert.deepEqual(['shadowstep_strike', 'throat_jab', 'rime_burst', 'mark_prey', 'muzzle_shot'].map((id) => C.SPELL[id].lvl), [4, 6, 6, 4, 6]);
      R.setGates(saved);
      assert.deepEqual(['shadowstep_strike', 'throat_jab', 'rime_burst', 'mark_prey', 'muzzle_shot'].map((id) => C.SPELL[id].lvl), [4, 6, 10, 4, 12]);
      C.GATES.fightsDemo = true; // the switch alone (no demo) changes nothing
      assert.equal(C.SPELL.rime_burst.lvl, 10);
    } finally { R.setGates(saved); }
  });
});

describe('R7-4c: the lead enemy (fightsDemo)', () => {
  demoGates();
  /** A dev encounter (kind grind for normal enemies) of a hero 3 of the class against templates `ids`. */
  function meet(ids, { classId = 'rogue', seed = 9100, gates = null } = {}) {
    const was = { ...C.GATES };
    try {
      if (gates) Object.assign(C.GATES, gates);
      const s = R.debug.build({ content: CONTENT, classId, zone: 1, level: R.powerOfLevel(3), seed, profile: later(classId, 3) }).state;
      return R.debug.encounter(s, { ids, level: R.powerOfLevel(3) });
    } finally { R.setGates(was); }
  }
  test('the first by LEAD_ORDER is the lead (caster before mender before skulker before brute before beast before guardian); HP x 1.6', () => {
    assert.deepEqual(C.LEAD_ORDER, ['caster', 'mender', 'skulker', 'brute', 'beast', 'guardian']);
    assert.equal(C.LEAD_HP_DEMO, 1.6);
    const cases = [[['z1_hedge_ogre', 'z1_scarecrow_hexer'], 1], [['z1_furrow_boar', 'z1_hedgerow_cutpurse'], 1], [['z1_bramble_herbalist', 'z1_scarecrow_hexer'], 1],
      [['z1_stonewall_sentinel', 'z1_barn_wolf'], 1], [['z1_furrow_boar', 'z1_barn_wolf'], 0], [['z1_hedge_ogre'], 0]];
    for (const [ids, want] of cases) {
      const { state: s, events } = meet(ids);
      const plain = meet(ids, { gates: { fightsDemo: false } }).state;
      assert.equal(s.fight.lead, want, ids.join(' + '));
      const e = s.fight.enemies[want];
      assert.equal(e.lead, true);
      assert.equal(e.firstMeet, true);
      assert.equal(e.maxHp, Math.max(1, Math.round(plain.fight.enemies[want].maxHp * C.LEAD_HP_DEMO)), 'HP x LEAD_HP_DEMO');
      assert.equal(s.fight.enemies.filter((x) => x.lead).length, 1);
      assert.ok(events.some((x) => x.t === 'lead' && x.u === want));
      assert.equal(plain.fight.lead, undefined, 'fightsDemo off: no lead');
    }
  });
  test('its turn-2 action is a wind-up on its track in every fight (a grind fight too, and a template met before)', () => {
    const { state: s } = meet(['z1_furrow_boar', 'z1_scarecrow_hexer']);
    const lead = s.fight.enemies[s.fight.lead];
    const w = lead.track.find((x) => x.turn === C.SIGNATURE_TURN);
    assert.ok(w && w.windup && w.firstMeet, 'the wind-up on turn 2');
    assert.ok(!s.fight.enemies[0].track.some((x) => x.windup), 'the other enemy has none');
  });
  test('no lead with an elite, rare or boss in the fight, nor in the guided zone\'s overlay fights', () => {
    const elite = Object.keys(CONTENT.enemies).find((id) => CONTENT.enemies[id].kind === 'elite' && /^z1_/.test(id));
    assert.equal(meet(['z1_scarecrow_hexer', elite]).state.fight.lead, undefined);
    let s = R.step(R.newRun({ classId: 'mage', seed: 1, content: CONTENT, profile: R.newProfile(), mapMode: 'expedition', prep: true, tutorial: true }), { type: 'START_RUN' }).state;
    let overlay = 0;
    for (let n = 0; n < 3000 && !ended(s) && s.zone && s.zone.z === 1; n++) {
      const r = R.step(s, R.autoAction(s)); s = r.state;
      if (r.events.some((e) => e.t === 'fight') && s.fight && s.fight.tut) { overlay += 1; assert.equal(s.fight.lead, undefined, 'an overlay fight has no lead'); }
    }
    assert.ok(overlay >= 1);
  });
  test('answered: stopping its wind-up (or killing it first) says `leadStopped` once and raises the fight\'s later drops one rarity step', () => {
    let stops = 0; let kills = 0; let answeredWith = 0;
    for (const seed of [9100, 9101, 9102, 9103, 9104, 9105]) {
      let { state: s } = meet(['z1_furrow_boar', 'z1_scarecrow_hexer'], { classId: 'mage', seed });
      const evs = [];
      for (let n = 0; n < 300 && s.fight && !s.fight.over; n++) { const r = R.step(s, R.autoAction(s)); evs.push(...r.events); s = r.state; }
      const ls = evs.filter((e) => e.t === 'leadStopped');
      assert.ok(ls.length <= 1, 'once a fight');
      for (const e of ls) { if (e.by === 'stop') stops += 1; else kills += 1; }
      if (ls.length) answeredWith += 1;
    }
    assert.ok(stops + kills >= 1, 'autoplay\'s Mage answers some leads');
    assert.ok(answeredWith >= 1);
    // killed before its wind-up: answered 'kill'; after its wind-up was played a kill no longer answers it
    const { state: s } = meet(['z1_furrow_boar', 'z1_scarecrow_hexer']);
    const k = R.debug.killTarget(s, s.fight.lead);
    assert.equal(k.state.fight.leadAnswered, 'kill');
    assert.ok(k.events.some((e) => e.t === 'leadStopped' && e.by === 'kill'));
    const late = R.debug.killTarget({ ...s, fight: { ...s.fight, leadDone: true } }, s.fight.lead);
    assert.ok(!late.state.fight.leadAnswered && !late.events.some((e) => e.t === 'leadStopped'));
  });
  test('the drop step: rarityUpChance reads fight.leadAnswered (1), else the heat state as before', async () => {
    const { rarityUpChance } = await import('../../src/engine/items.js');
    assert.equal(rarityUpChance({ fight: { leadAnswered: 'stop' }, node: null }), 1);
    assert.equal(rarityUpChance({ fight: {}, node: null }), 0);
  });
});

describe('R7-5a: reward choices at the hero\'s level, one slot each (lootDemo)', () => {
  demoGates();
  const build = (cls, H, seed = 9200) => R.debug.build({ content: CONTENT, classId: cls, zone: 1, level: R.powerOfLevel(H), seed, profile: later(cls, H) }).state;
  test('quest, story, contract and bounty tables: level max(node, hero), uncommon or better, all slots different, the first where it gains most', async () => {
    const { rewardChoices, itemScore } = await import('../../src/engine/items.js');
    let cases = 0; let ups = 0;
    for (const cls of ['rogue', 'mage', 'hunter']) for (const table of ['quest', 'story', 'contract', 'bounty']) for (const seed of [1, 2, 3, 4, 5]) {
      const s = build(cls, 5, seed);
      const rng = [seed * 7 + 1, 99, 1234, 1];
      const L = s.player.level;
      const items = rewardChoices(s, rng, table, 3, 2, 1).filter((it) => it.kind === 'gear');
      assert.equal(items.length, 3);
      assert.equal(new Set(items.map((it) => it.slot)).size, 3, `${cls} ${table} ${seed}: three slots`);
      for (const it of items) {
        assert.ok(['uncommon', 'rare', 'epic'].includes(it.rarity), it.rarity);
        if (!it.unique) assert.ok(it.ilvl >= L, `ilvl ${it.ilvl} at least the hero's level ${L} (node 2)`);
      }
      const first = items[0];
      cases += 1;
      if (first.unique || itemScore(first, cls) - itemScore(s.player.equipped[first.slot], cls) > 0) ups += 1;
    }
    assert.ok(ups / cases >= 0.7, `the first piece is an upgrade where it goes in most panels (${ups} of ${cases})`);
  });
  test('a demo run\'s quest rewards: three slots, none below the hero\'s level; lootDemo off: the old roll (a node-level piece)', () => {
    const run = (gates) => {
      const was = { ...C.GATES };
      try {
        Object.assign(C.GATES, gates);
        let s = start('rogue', 13, later('rogue', 5));
        const panels = [];
        for (let n = 0; n < 6000 && !ended(s) && panels.length < 4; n++) {
          if (s.node && s.node.stage === 'reward' && s.node.rewards && s.node.rewards[0] && s.node.rewards[0].kind === 'items' && !panels.some((p) => p.node === s.node.id && p.k === s.stats.quests)) {
            panels.push({ node: s.node.id, k: s.stats.quests, items: s.node.rewards[0].items.filter((it) => it.kind === 'gear'), L: s.player.level });
          }
          s = R.step(s, R.autoAction(s)).state;
        }
        return panels;
      } finally { R.setGates(was); }
    };
    const on = run({});
    assert.ok(on.length >= 2);
    for (const p of on) {
      assert.equal(new Set(p.items.map((it) => it.slot)).size, p.items.length, 'one slot each');
      for (const it of p.items) if (!it.unique) assert.ok(it.ilvl >= p.L, `ilvl ${it.ilvl} >= hero ${p.L}`);
    }
    const off = run({ lootDemo: false });
    assert.ok(off.some((p) => p.items.some((it) => it.ilvl < p.L)), 'off: zone-level rewards trail the hero (D180)');
  });
});

describe('R7-5d: autoplay takes the reward with the biggest damage gain (lootDemo)', () => {
  demoGates();
  test('every reward panel of demo runs: autoAction and walkAction choose the best (damage, then health, then score gain)', () => {
    let panels = 0;
    for (const cls of ['rogue', 'mage', 'hunter']) {
      let s = start(cls, 21, later(cls, 4));
      for (let n = 0; n < 6000 && !ended(s); n++) {
        if (s.phase === 'NODE' && s.node && s.node.stage === 'reward' && !(s.loot && s.loot.length) && s.node.rewards[0].kind === 'items') {
          const items = s.node.rewards[0].items;
          const a = R.autoAction(s);
          if (a && a.type === 'CHOOSE_REWARD') {
            panels += 1;
            const d = items.map((it) => (it.kind === 'gear' ? R.upgradeDelta(s, it) : null));
            const best = Math.max(...d.map((x) => (x ? Math.round(x.dmg * 1000) : -Infinity)));
            assert.equal(Math.round(d[a.index].dmg * 1000), best, `${cls}: the biggest damage gain`);
            assert.deepEqual(R.walkAction(s), a);
          }
        }
        s = R.step(s, R.autoAction(s)).state;
      }
    }
    assert.ok(panels >= 6, `${panels} panels`);
  });
});
