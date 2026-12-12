// R7-2 (docs/feedback/2026-12-11-blind-demo-r7-newcomer.md, 2026-12-04 skipper, 2026-12-11 returning; draft), the engine's
// side, every case in a demo run (C.DEMO_GATES):
// item 1  the newcomer's case reproduced: a guided run-1 Mage opens Gorrak's fight with Binding Glyph (his Deathblow on turn 2
//         is frozen), then casts Ember Bolt, whose Thawfire ends the freeze, and the Deathblow lands. The predicted cancel of
//         a freeze the hero can thaw says `thaw`; spellInfo's `thaws` names what a cast would free; windupView's `again` the
//         round a Deathblow comes back (A2); without Thawfire nothing changes.
// Later items add their checks below.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../../src/rules.js';
import { CONTENT } from '../../src/content/index.js';

const C = R.C;
/** The demo's switches for the enclosing describe (and `extra` on top); every switch restored after it. */
function demoGates(extra = {}) {
  let saved = null;
  before(() => { saved = { ...C.GATES }; R.applyDemo(); Object.assign(C.GATES, extra); });
  after(() => { R.setGates(saved); });
}
/** A fresh profile's guided first run (the demo's run 1) of a Mage, played by autoplay up to the start of Gorrak's fight. */
function toGorrak(seed = 1) {
  let s = R.step(R.newRun({ classId: 'mage', seed, content: CONTENT, profile: R.newProfile(), mapMode: 'expedition', prep: true, tutorial: true }), { type: 'START_RUN' }).state;
  for (let n = 0; n < 5000; n++) {
    if (s.fight && s.fight.tut && s.fight.tut.kind === 'elite') return s;
    assert.ok(s.phase !== 'SUMMARY' && s.phase !== 'ENDED', 'the guided run reaches Gorrak');
    s = R.step(s, R.autoAction(s)).state;
  }
  throw new Error('no Gorrak fight');
}
const play = (s, a) => { const r = R.step(s, a); return { s: r.state, ev: r.events }; };
const dbEntry = (s) => s.fight.enemies[0].track.find((x) => x.deathblow) || null;

describe('R7-2 item 1: a freeze the hero can thaw is no sure stop (blind round 7 newcomer, Gorrak)', () => {
  demoGates();
  test('the newcomer\'s case: Binding Glyph, then Ember Bolt: the forecast said the freeze could be undone, and the Deathblow lands', () => {
    let s = toGorrak();
    assert.equal(s.fight.enemies[0].name, 'Gorrak the Fieldbreaker');
    assert.ok(s.player.bar.includes('ember_bolt') && s.player.bar.includes('frost_lance'));
    const db0 = dbEntry(s);
    assert.ok(db0 && db0.turn === C.SIGNATURE_TURN, 'his Deathblow on turn 2 (round 3)');
    ({ s } = play(s, { type: 'ENGAGE', option: 'binding_glyph', target: 0 }));
    const db = dbEntry(s);
    // the freeze covers it, but the hero's own Ember Bolt (Thawfire, R6-2) can end the freeze: the cancel says so
    assert.deepEqual({ by: db.cancel.by, stagger: db.cancel.stagger, breaks: db.cancel.breaks, done: db.cancel.done, thaw: db.cancel.thaw }, { by: 'FROZEN', stagger: true, breaks: false, done: false, thaw: 'ember_bolt' });
    assert.equal(R.thawSpell(s), 'ember_bolt');
    const w = R.windupView(s).find((y) => y.deathblow);
    assert.equal(w.cancel.thaw, 'ember_bolt', 'windupView passes the conditional cancel on');
    const t = R.spellInfo(s, 'ember_bolt', 0).thaws;
    assert.deepEqual({ round: t.round, deathblow: t.deathblow, u: t.u }, { round: 3, deathblow: true, u: 0 }, 'Ember Bolt would free the round-3 Deathblow');
    assert.equal(R.spellInfo(s, 'frost_lance', 0).thaws, null, 'Frost Lance thaws nothing');
    // the thaw: the freeze ends, the cancel is gone, and the Deathblow lands in round 3 (MAIMED, EMPOWERED)
    let ev;
    ({ s, ev } = play(s, { type: 'CAST', spellId: 'ember_bolt', target: 0 }));
    assert.ok(ev.some((e) => e.t === 'thaw' && e.u === 0), 'Thawfire');
    assert.ok(!s.fight.enemies[0].st.some((x) => x.id === 'FROZEN'), 'the freeze ended');
    assert.equal(dbEntry(s).cancel, null, 'no cancel any more: the forecast is open');
    assert.equal(s.fight.round, 3);
    ({ s, ev } = play(s, { type: 'CAST', spellId: 'frost_lance', target: 0 }));
    assert.ok(ev.some((e) => e.t === 'empower' && e.deathblow), 'the Deathblow lands');
    assert.ok(s.fight.p.st.some((x) => x.id === 'MAIMED'));
  });
  test('without the thaw the freeze holds: Frost Lance keeps it, the Deathblow is stopped (STAGGERED), nothing maims', () => {
    let s = toGorrak();
    let ev;
    ({ s } = play(s, { type: 'ENGAGE', option: 'binding_glyph', target: 0 }));
    // round 2 is the one action that could thaw it; Frost Lance keeps the freeze, and round 3 opens with the Deathblow cancelled
    ({ s, ev } = play(s, { type: 'CAST', spellId: 'frost_lance', target: 0 }));
    assert.ok(ev.some((e) => e.t === 'cancel' && e.by === 'FROZEN' && e.turn === C.SIGNATURE_TURN), 'cancelled at its turn');
    assert.ok(ev.some((e) => e.t === 'stagger' && e.deathblow), 'stopped: staggered');
    const done = dbEntry(s).cancel;
    assert.ok(done.done && done.thaw === undefined, 'cancelled now: a sure stop, nothing can undo it');
    assert.equal(R.spellInfo(s, 'ember_bolt', 0).thaws, null, 'a thaw now frees nothing');
    ({ s, ev } = play(s, { type: 'CAST', spellId: 'ember_bolt', target: 0 }));
    assert.ok(!ev.some((e) => e.t === 'empower' && e.deathblow));
    assert.ok(!s.fight.p.st.some((x) => x.id === 'MAIMED'));
  });
  test('autoplay never thaws a freeze that holds a wind-up back (R5-2b B2, R6-2), so the bots never met this case', () => {
    let s = toGorrak();
    ({ s } = play(s, { type: 'ENGAGE', option: 'binding_glyph', target: 0 }));
    const a = R.autoAction(s);
    assert.ok(!(a.type === 'CAST' && a.spellId === 'ember_bolt' && a.target === 0), JSON.stringify(a));
  });
  test('the Glyph\'s preview says the freeze can be thawed; Frost Lance and a hero without Thawfire carry no `thaw`', () => {
    const s = toGorrak();
    const pv = R.engagePreview(s, { type: 'ENGAGE', option: 'binding_glyph', target: 0 });
    assert.equal(pv.enemies[0].thaw, 'ember_bolt');
    assert.ok(pv.enemies[0].stagger.includes(C.SIGNATURE_TURN));
    // Ember Bolt off the bar: no thaw (the player cannot cast it)
    const off = { ...s, player: { ...s.player, bar: s.player.bar.map((id) => (id === 'ember_bolt' ? null : id)) } };
    assert.equal(R.thawSpell(off), null);
    const t = R.step(off, { type: 'ENGAGE', option: 'binding_glyph', target: 0 }).state;
    assert.equal(dbEntry(t).cancel.thaw, undefined, 'a sure stop');
  });
});

describe('R7-2 item 1: without Thawfire (rotationDemo off, no Finer Training) a freeze is a sure stop, as before', () => {
  demoGates({ rotationDemo: false });
  test('no `thaw` on the cancel, no `thaws` on Ember Bolt', () => {
    let s = toGorrak();
    assert.equal(R.thawSpell(s), null);
    s = R.step(s, { type: 'ENGAGE', option: 'binding_glyph', target: 0 }).state;
    assert.equal(dbEntry(s).cancel.thaw, undefined);
    assert.equal(R.spellInfo(s, 'ember_bolt', 0).thaws, null);
  });
});

describe('R7-2 item 1: a Deathblow that comes back (A2, from hero DEATHBLOW_REPEAT_HERO) says when (windupView `again`)', () => {
  demoGates();
  test('hero 3: the turn-2 Deathblow returns on turn 2 + DEATHBLOW_REPEAT_TURNS; hero 1-2: no return', () => {
    const later = (H) => R.debug.setHero({ ...R.newProfile(), runs: 2, welcome: true, guide: 'done' }, 'mage', { level: H, xp: 0 });
    const fightAt = (H) => {
      const s = R.debug.build({ content: CONTENT, classId: 'mage', zone: 1, level: R.powerOfLevel(H), seed: 9000, profile: later(H) }).state;
      return R.debug.encounter(s, { ids: ['z1_gorrak'], level: R.powerOfLevel(H) }).state;
    };
    const s3 = fightAt(C.DEATHBLOW_REPEAT_HERO);
    const w3 = R.windupView(s3).find((y) => y.deathblow);
    const e = s3.fight.enemies[0];
    assert.equal(w3.again, e.turn0 + C.SIGNATURE_TURN + C.DEATHBLOW_REPEAT_TURNS - 1);
    const s2 = fightAt(2);
    assert.equal(R.windupView(s2).find((y) => y.deathblow).again, undefined);
  });
});

describe('R7-2 item 9: walking never moves the player\'s bars (blind round 7 returning: the Hunter\'s bar reordered itself)', () => {
  demoGates();
  const later = (cls, H, bar) => {
    const p = R.debug.setHero({ ...R.newProfile(), runs: 2, welcome: true, guide: 'done' }, cls, { level: H, xp: 0 });
    return bar ? { ...p, heroes: { ...p.heroes, [cls]: { ...p.heroes[cls], bar } } } : p;
  };
  test('a Hunter whose bar is not in autoplay\'s order: autoAction would reorder it, walkAction never sends SET_BAR or SET_ITEM_BAR, and no spell changes its slot over a whole run', () => {
    const bar = ['keen_shot', 'barbed_arrow', 'mark_prey', 'mend_companion', 'muzzle_shot', null, null];
    let checked = 0;
    for (const seed of [9401, 9402, 9403]) {
      let s = R.step(R.newRun({ classId: 'hunter', petId: 'ridgewolf', seed, content: CONTENT, profile: later('hunter', 3, bar), mapMode: 'expedition', prep: true }), { type: 'START_RUN' }).state;
      const slot = new Map();
      for (let n = 0; n < 6000 && s.phase !== 'SUMMARY' && s.phase !== 'ENDED'; n++) {
        if (s.player && s.player.bar) s.player.bar.forEach((id, i) => { if (!id) return; if (slot.has(id)) assert.equal(i, slot.get(id), `${id} moved from slot ${slot.get(id) + 1} to ${i + 1} (seed ${seed}, step ${n})`); else slot.set(id, i); });
        const a = R.walkAction(s);
        assert.ok(!a || (a.type !== 'SET_BAR' && a.type !== 'SET_ITEM_BAR'), `walking sent ${a && a.type}`);
        if (s.phase === 'MAP' && !s.fight && R.autoAction(s).type === 'SET_BAR') checked += 1;
        s = R.step(s, a).state;
      }
      assert.deepEqual(s.player.bar.slice(0, 5), bar.slice(0, 5), 'the bar as the player set it');
    }
    assert.ok(checked > 0, 'autoAction would have moved it');
  });
});

describe('R7-2 item 4: the guided rescue comes before the Ember of Return, which is kept and said (rescue event `kept`)', () => {
  demoGates();
  test('run 1: a death in Gorrak\'s fight is a rescue; the Ember of Return stays in the bags and the event names it', () => {
    let s = toGorrak();
    const embers = (st) => st.player.bag.reduce((n, it) => n + (it && it.id === 'ember_of_return' ? it.qty || 1 : 0), 0);
    const before = embers(s);
    assert.ok(before >= 1, 'run 1 carries the camp default Ember of Return (firstCampDemo)');
    s = R.deserialize(R.serialize(s), CONTENT);
    s.player.hp = 1;
    let rescue = null;
    for (let n = 0; n < 20 && !rescue && s.fight; n++) {
      const r = R.step(s, { type: 'PASS' });
      rescue = r.events.find((e) => e.t === 'rescue') || null;
      assert.ok(!r.events.some((e) => e.t === 'resurrect'), 'no Ember used');
      s = r.state;
    }
    assert.ok(rescue, 'rescued');
    assert.deepEqual(rescue.kept, Array(before).fill('ember'));
    assert.equal(embers(s), before, 'Ember count unchanged');
  });
});

describe('R7-2 item 5: a place passed through can be fought where the hero stands; a place left by Flee says it is closed', () => {
  demoGates();
  const later = (cls, H) => R.debug.setHero({ ...R.newProfile(), runs: 2, welcome: true, guide: 'done' }, cls, { level: H, xp: 0 });
  /** A demo run of a hero 3 Rogue on zone 1's map, standing at the hub's map with an unresolved fight place next to it. */
  function onMap(seed) {
    let s = R.step(R.newRun({ classId: 'rogue', seed, content: CONTENT, profile: later('rogue', 3), mapMode: 'expedition', prep: true }), { type: 'START_RUN' }).state;
    for (let n = 0; n < 400 && !(s.phase === 'MAP' && s.zone && s.zone.z === 1); n++) s = R.step(s, R.autoAction(s)).state;
    return s;
  }
  test('PASS_THROUGH an unresolved place, then MOVE onto the same place enters it (no step, no walk); legalActions lists it; mapView says so', () => {
    const s0 = onMap(9501);
    assert.equal(s0.phase, 'MAP');
    const id = s0.zone.nodes[s0.zone.pos].nb.find((x) => R.isLegal(s0, { type: 'PASS_THROUGH', nodeId: x }) && ['quest', 'grind', 'elite'].includes(s0.zone.nodes[x].type));
    assert.ok(id != null, 'a fight place next to the hub');
    const before = s0.zone.path.length;
    let s = R.step(s0, { type: 'PASS_THROUGH', nodeId: id }).state;
    assert.equal(s.zone.pos, id);
    assert.ok(!s.zone.nodes[id].done, 'passed: still unresolved');
    assert.deepEqual(R.mapView(s).enterHere, { nodeId: id, time: R.mapView(s0).moves.find((m) => m.nodeId === id).time });
    assert.ok(R.legalActions(s).some((a) => a.type === 'MOVE' && a.nodeId === id), 'MOVE onto the place the hero stands on');
    assert.ok(!R.mapView(s).moves.some((m) => m.nodeId === id), 'not one of the steps (bots read those)');
    const t0 = s.time;
    const r = R.step(s, { type: 'MOVE', nodeId: id });
    s = r.state;
    assert.equal(s.phase, 'NODE');
    assert.equal(s.node.id, id, 'its content starts');
    assert.equal(s.zone.path.length, before + 1, 'no second entry in the path: a rescue still goes back to the place before');
    assert.ok(!r.events.some((e) => e.t === 'time' && e.why === 'walk'), 'no walk');
    assert.ok(s.time >= t0);
  });
  test('the hub, a resolved place or a place not passed: MOVE onto the place the hero stands on is refused', () => {
    const s = onMap(9502);
    assert.ok(R.whyIllegal(s, { type: 'MOVE', nodeId: s.zone.pos }), 'the hub');
    assert.equal(R.mapView(s).enterHere, null);
  });
  test('Flee from a fight place: resolved and marked `fled` (a demo run), the map view says so; the full game keeps no mark', () => {
    for (const [demo, want] of [[true, true], [false, undefined]]) {
      const was = { ...C.GATES };
      try {
        if (!demo) R.setGates({ ...was, demo: false });
        let s = onMap(9503);
        const id = s.zone.nodes[s.zone.pos].nb.find((x) => R.isLegal(s, { type: 'MOVE', nodeId: x }) && ['quest', 'grind'].includes(s.zone.nodes[x].type) && !s.zone.nodes[x].done);
        assert.ok(id != null, 'a quest or grind place next to the hub');
        s = R.step(s, { type: 'MOVE', nodeId: id }).state;
        let fled = false;
        for (let n = 0; n < 40 && s.fight && !fled; n++) {
          const a = R.isLegal(s, { type: 'FLEE' }) ? { type: 'FLEE' } : R.autoAction(s);
          const r = R.step(s, a); s = r.state;
          fled = r.events.some((e) => e.t === 'fled');
        }
        assert.ok(fled && s.zone.nodes[id].done, `fled and resolved (demo ${demo})`);
        assert.equal(s.zone.nodes[id].fled, want, demo ? 'demo: marked' : 'full game: unchanged state');
        if (demo) assert.equal(R.mapView(s).nodes[id].fled, true);
      } finally { R.setGates(was); R.applyDemo(); }
    }
  });
});

describe('R7-2 items 6 and 8: the zone story pays in a demo run (its rare reward); the zone\'s goal view', () => {
  demoGates();
  test('item 6: a demo run (the guided run 1) gives the zone story at STORY_QUESTS quests in a zone: event story and a rare item choice (no XP: STORY_XP_FRAC_DEMO 0)', () => {
    let s = R.step(R.newRun({ classId: 'mage', seed: 1, content: CONTENT, profile: R.newProfile(), mapMode: 'expedition', prep: true, tutorial: true }), { type: 'START_RUN' }).state;
    assert.equal(R.storyChain(s), true);
    let story = null; let set = null;
    for (let n = 0; n < 6000 && s.phase !== 'SUMMARY' && !set; n++) {
      const r = R.step(s, R.autoAction(s)); s = r.state;
      const e = r.events.find((x) => x.t === 'story');
      if (e) { story = { e, xp: r.events.find((x) => x.t === 'xp' && x.why === 'story') }; set = s.node && s.node.rewards ? s.node.rewards.find((x) => x.story) : null; }
    }
    assert.ok(story, 'the story event');
    assert.equal(s.zone.questsDone, C.STORY_QUESTS);
    assert.equal(C.STORY_XP_FRAC_DEMO, 0);
    assert.ok(!story.xp, 'no story experience in the demo (DM1)');
    assert.ok(set && set.kind === 'items' && set.items.length === C.STORY_REWARD_CHOICES, 'the story\'s item choice');
    assert.ok(set.items.every((it) => it.rarity === 'rare' || it.rarity === 2 || /rare/i.test(String(it.rarity))), JSON.stringify(set.items.map((it) => it.rarity)));
  });
  test('item 6: the full game\'s expedition map with the start camp keeps the story retired (storyChain false; no story event)', () => {
    const was = { ...C.GATES };
    try {
      R.setGates({ ...was, demo: false });
      let s = R.step(R.newRun({ classId: 'rogue', seed: 3, content: CONTENT, mapMode: 'expedition', prep: true }), { type: 'START_RUN' }).state;
      assert.equal(R.storyChain(s), false);
      for (let n = 0; n < 4000 && s.phase !== 'SUMMARY'; n++) { const r = R.step(s, R.autoAction(s)); assert.ok(!r.events.some((e) => e.t === 'story')); s = r.state; }
    } finally { R.setGates(was); R.applyDemo(); }
  });
  test('item 8: zoneGoalView on zone 1 of the guided run: quests and the elite while the Roads are closed, then the Road to the next zone', () => {
    let s = R.step(R.newRun({ classId: 'mage', seed: 1, content: CONTENT, profile: R.newProfile(), mapMode: 'expedition', prep: true, tutorial: true }), { type: 'START_RUN' }).state;
    const g0 = R.zoneGoalView(s);
    assert.equal(g0.quests.need, C.STORY_QUESTS);
    assert.equal(g0.next, CONTENT.zones[1].name);
    assert.equal(g0.gate, 'Gorrak the Fieldbreaker', 'the Roads are closed until his fight');
    assert.equal(g0.done, false);
    let opened = null; let done = null;
    for (let n = 0; n < 6000 && s.phase !== 'SUMMARY' && s.zone.z === 1; n++) {
      s = R.step(s, R.autoAction(s)).state;
      const g = s.zone.z === 1 ? R.zoneGoalView(s) : null;
      if (g && !g.gate && !opened) opened = g;
      if (g && g.done && !done) done = g;
    }
    assert.ok(opened, 'the gate goes once Gorrak\'s fight has ended');
    assert.ok(done && done.quests.done >= Math.min(C.STORY_QUESTS, done.quests.done + done.quests.left), 'the quests part is done');
  });
});

describe('R7-2 Q1 (D208): a level-up places its new spells once in autoplay\'s order on a bar the player never edited; an edited bar never moves', () => {
  demoGates({ fightsDemo: false }); // the Rogue's level-up to hero 3 (R7-4a moves it to hero 2: s44)
  const later = (cls, H) => R.debug.setHero({ ...R.newProfile(), runs: 2, welcome: true, guide: 'done' }, cls, { level: H, xp: 0 });
  /** A demo run of a hero 2 Rogue walked (R.walkAction never edits the bar) until its level-up to hero 3; `edit`: a SET_BAR first. */
  function toLevel3(edit) {
    let s = R.step(R.newRun({ classId: 'rogue', seed: 9601, content: CONTENT, profile: later('rogue', 2), mapMode: 'expedition', prep: true }), { type: 'START_RUN' }).state;
    for (let n = 0; n < 400 && !(s.phase === 'ZONE_HUB' || s.phase === 'MAP'); n++) s = R.step(s, R.walkAction(s)).state;
    if (edit) { const b = s.player.bar; s = R.step(s, { type: 'SET_BAR', slot: 0, spellId: b[1] }).state; }
    const bar0 = s.player.bar.slice();
    let ev = null;
    for (let n = 0; n < 6000 && s.phase !== 'SUMMARY' && !ev; n++) { const r = R.step(s, R.walkAction(s)); s = r.state; if (r.events.some((e) => e.t === 'learn' && e.by === 'level')) ev = r.events; }
    assert.ok(ev, 'a level-up that teaches spells');
    return { s, bar0, ev };
  }
  test('never edited: the new spells take autoplay\'s order (Shadowstep Strike before Gutting Jab); a bar event says so', () => {
    const { s, ev } = toLevel3(false);
    assert.ok(!s.player.barEdited);
    const ord = R.C.ENGINE_ASSUMPTION.AUTO_BAR_ORDER.rogue.filter((id) => s.player.bar.includes(id));
    assert.deepEqual(s.player.bar.filter(Boolean), ord);
    assert.ok(s.player.bar.indexOf('shadowstep_strike') < s.player.bar.indexOf('gutting_jab'));
    assert.ok(ev.some((e) => e.t === 'bar' && e.by === 'level'));
  });
  test('edited (one SET_BAR): the new spells take the first free slots, nothing moves; the hero record keeps the mark', () => {
    const { s, bar0, ev } = toLevel3(true);
    assert.equal(s.player.barEdited, true);
    bar0.forEach((id, i) => { if (id) assert.equal(s.player.bar[i], id, `${id} stays on slot ${i + 1}`); });
    assert.ok(!ev.some((e) => e.t === 'bar' && e.by === 'level'));
  });
  test('the full game keeps no mark', () => {
    const was = { ...C.GATES };
    try {
      R.setGates({ ...was, demo: false });
      let s = R.step(R.newRun({ classId: 'rogue', seed: 3, content: CONTENT, mapMode: 'expedition', prep: true }), { type: 'START_RUN' }).state;
      for (let n = 0; n < 200 && !(s.phase === 'ZONE_HUB' || s.phase === 'MAP'); n++) s = R.step(s, R.autoAction(s)).state;
      s = R.step(s, { type: 'SET_BAR', slot: 0, spellId: s.player.bar[1] }).state;
      assert.equal(s.player.barEdited, undefined);
    } finally { R.setGates(was); R.applyDemo(); }
  });
});
