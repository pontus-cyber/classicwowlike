// Blind demo round 5 fixes, R5-1 (BACKLOG 2026-12-02; docs/feedback/2026-12-02-blind-demo-r5-*; D186), the engine's side:
// item 1 (D186, demo.md 4.1a, draft): a demo run has no heat layer (every state Clear, no heat reward, no Ascendancy, no
// Dimmed encounter; heatView, the summary's heat and mapView's dim say so) while the full game keeps it; item 2: the loot
// window's refusal names the one-Ember-of-Return carry limit, not full bags; item 3: a fled fight's place is done (rules
// 1.9.1, 7.8) and the flee hint says so; item 4 (demo.md 4.3, draft): a demo run's gear always carries the class's main
// stat, a piece with none takes the class's names; item 5: SELL_SPARE and spareView (junk and gear the class cannot use).
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../../src/rules.js';
import { CONTENT } from '../../src/content/index.js';
import { offClassGear } from '../../src/engine/items.js';
import { dimmedNow } from '../../src/engine/expedition.js';

const C = R.C;
const PET = (c) => (c === 'hunter' ? 'ridgewolf' : null);
const ended = (s) => s.phase === 'SUMMARY' || s.phase === 'ENDED';
/** The demo switches for the enclosing describe, every switch restored after it. */
function demoGates() {
  let saved = null;
  before(() => { saved = { ...C.GATES }; R.applyDemo(); });
  after(() => { R.setGates(saved); });
}
/** A later profile (no lean first run, no welcome) with the class's hero at level H (a Legacy profile under the demo). */
const later = (classId, H = 3) => R.debug.setHero({ ...R.newProfile(), runs: 2, welcome: true, guide: 'done' }, classId, { level: H, xp: 0 });
/** A run with the engine's autoplay to its end; `each(state, events)` after every step. */
function autoRun(classId, seed, profile, each = () => {}) {
  let s = R.step(R.newRun({ classId, petId: PET(classId), seed, content: CONTENT, profile }), { type: 'START_RUN' }).state;
  for (let n = 0; n < 6000 && !ended(s); n++) {
    const a = R.autoAction(s);
    if (!a) break;
    const r = R.step(s, a);
    s = r.state;
    each(s, r.events);
  }
  return s;
}
/** Zone `z`'s map of a debug run, the hero standing on a ring 1 node that the Dimming took (the zone's clock moved on). */
function onDimmed(classId, z, seed) {
  let s = R.debug.build({ content: CONTENT, classId, zone: z, level: 3, seed }).state;
  s = R.step(s, { type: 'LEAVE_HUB' }).state;
  const n = s.zone.nodes.find((x) => x.ring === 1);
  s.zone.pos = n.id;
  s.zone.start -= 500;
  return s;
}

describe('R5-1 item 1 (D186, demo.md 4.1a): no heat layer in a demo run', () => {
  demoGates();
  test('autoplay campaigns: every view Clear and `off`, no Dimmed encounter, no heat pay, no heat line; mapView says no fights', () => {
    let views = 0; let steps = 0; let dimEvents = 0; let heatPay = 0; let runs = 0;
    for (const classId of ['rogue', 'mage', 'hunter']) {
      for (const seed of [11, 12]) {
        const s = autoRun(classId, seed, later(classId), (st, events) => {
          steps += 1;
          for (const e of events) {
            if (e.t === 'dim') dimEvents += 1;
            if ((e.t === 'xp' || e.t === 'gold') && e.heat > 0) heatPay += 1;
          }
          const hv = R.heatView(st);
          if (!hv) return;
          views += 1;
          assert.equal(hv.off, true);
          assert.equal(hv.state, 'clear');
          assert.equal(hv.stateRun, 'clear');
          assert.equal(hv.stateDim, null);
          assert.equal(hv.by, 'run');
          assert.equal(hv.ascIfPar, 0);
          assert.equal(hv.gain, 0);
          assert.equal(hv.rarityUp, 0);
          for (const p of hv.next) {
            assert.equal(p.dimFight, false, 'no preview names a Dimmed encounter');
            assert.ok(!p.parts.some((x) => x.why === 'dimFight'));
            assert.ok(p.pays === null || p.pays === 'clear');
            assert.equal(p.change, false);
          }
          const mv = st.zone && !st.zone.camp ? R.mapView(st) : null;
          if (mv && mv.mode === 'expedition') assert.equal(mv.dim.fights, false);
        });
        runs += 1;
        const sm = R.summary(s);
        assert.equal(sm.heat.off, true);
        assert.deepEqual(sm.heat.fightsByState.slice(2), [0, 0], 'no fight won Burning or Infernal');
        assert.equal(sm.heat.echoHeat, 0);
        assert.deepEqual(sm.heat.timeByState.slice(1), [0, 0, 0], 'every toll counted Clear');
        assert.ok(!sm.echoes.lines.some((l) => l.id === 'heat'), 'no heat-fight Legacy line');
        assert.equal(sm.expedition.dimFights, 0);
      }
    }
    assert.ok(runs === 6 && views > 500 && steps > 500, `${runs} runs, ${views} views`);
    assert.equal(dimEvents, 0, 'no Dimmed encounter in a demo run');
    assert.equal(heatPay, 0, 'no XP or gold paid for heat');
  });

  test('standing in the Dimming: a walk onto a Dimmed place costs its toll and starts no fight', () => {
    const s = onDimmed('mage', 2, 2);
    assert.equal(s.demo, true);
    const here = s.zone.pos;
    const to = s.zone.nodes[here].nb.find((id) => s.zone.nodes[id].ring >= 1);
    const a = { type: 'MOVE', nodeId: to };
    const p = R.heatPreview(s, a);
    assert.equal(p.dimFight, false);
    assert.equal(p.time, C.TIME_WALK);
    const r = R.step(s, a);
    assert.ok(dimmedNow(r.state), 'the place walked to is Dimmed');
    assert.equal(r.state.fight, null);
    assert.equal(r.state.phase, 'MAP');
    assert.ok(!r.events.some((e) => e.t === 'dim'));
    assert.equal(r.state.time - s.time, C.TIME_WALK);
  });
});

describe('R5-1 item 1 (D186): the full game keeps the heat layer', () => {
  test('no `off` anywhere; the hero in the Dimming meets its encounter and the meter reads it', () => {
    assert.equal(C.GATES.demo, false);
    const s = onDimmed('mage', 2, 2);
    assert.ok(!s.demo);
    const hv = R.heatView(s);
    assert.equal(hv.off, undefined);
    assert.equal(hv.state, 'scorched', 'standing in the Dimming reads Infernal');
    assert.equal(R.mapView(s).dim.fights, undefined);
    const to = s.zone.nodes[s.zone.pos].nb.find((id) => s.zone.nodes[id].ring >= 1);
    assert.equal(R.heatPreview(s, { type: 'MOVE', nodeId: to }).dimFight, true);
    const r = R.step(s, { type: 'MOVE', nodeId: to });
    assert.ok(r.events.some((e) => e.t === 'dim'), 'a Dimmed encounter starts');
    assert.equal(r.state.fight.kind, 'dim');
    assert.equal(R.summary(r.state).heat.off, undefined);
  });
});

describe('R5-1 item 2: the loot window says when the carry limit, not the bags, keeps an item out', () => {
  test('a second Ember of Return with free slots: LOOT_TAKE names the one-Ember limit; full bags still say so', () => {
    let s = R.debug.build({ content: CONTENT, classId: 'hunter', zone: 1, level: 3, seed: 2 }).state;
    s.player.bag.push({ uid: 'e1', kind: 'cons', id: 'ember_of_return', qty: 1 });
    s.loot.push({ uid: 'e2', kind: 'cons', id: 'ember_of_return', qty: 1 });
    assert.ok(s.player.bag.length < R.bagCapacity(s), 'bags not full');
    const why = R.whyIllegal(s, { type: 'LOOT_TAKE', itemId: 'e2' });
    assert.equal(why, `you can carry at most ${C.EMBER_MAX_CARRIED} Ember of Return`);
    assert.doesNotMatch(why, /bag is full/);
    // a piece of gear with the bags full: the bags' line
    const g = s.player.equipped.chest;
    let k = 0;
    while (s.player.bag.length < R.bagCapacity(s)) s.player.bag.push({ ...g, uid: `fill${k++}` });
    s.loot.push({ ...g, uid: 'w1' });
    assert.match(R.whyIllegal(s, { type: 'LOOT_TAKE', itemId: 'w1' }), /^bag is full/);
  });
});

describe('R5-1 item 3: a fled fight\'s place is done, and the flee hint says so', () => {
  test('rules 1.9.1, 7.8: after a successful FLEE the place is done (no re-entry, a walk); H32 promises no second try', () => {
    let fled = 0;
    for (let seed = 1; seed <= 30 && fled < 2; seed++) {
      let s = R.debug.build({ content: CONTENT, classId: 'mage', zone: 1, level: 3, seed }).state;
      s = R.step(s, { type: 'LEAVE_HUB' }).state;
      const z = s.zone;
      const id = z.nodes[z.pos].nb.find((i) => ['quest', 'grind', 'elite'].includes(z.nodes[i].type));
      if (id === undefined) continue;
      s = R.step(s, { type: 'MOVE', nodeId: id }).state;
      if (s.node && s.node.stage === 'grindSetup') s = R.step(s, { type: 'GRIND_SET_WAVES', n: 1 }).state;
      if (!s.fight || !R.isLegal(s, { type: 'FLEE' })) continue;
      const r = R.step(s, { type: 'FLEE' });
      if (r.state.fight || !r.events.some((e) => e.t === 'fled')) continue; // the flee failed this time
      fled += 1;
      assert.equal(r.state.zone.nodes[id].done, true, 'the place is done');
      assert.equal(r.state.node, null);
      const back = r.state.zone.nodes[r.state.zone.pos].nb.includes(id) ? id : null;
      if (back !== null) assert.equal(R.mapView(r.state).moves.find((m) => m.nodeId === id).via, 'walk', 'no second try: a walk, not an entry');
    }
    assert.ok(fled >= 1, 'a flee succeeded');
    const h32 = CONTENT.tutorial.hints.find((x) => x.id === 'H32').line;
    assert.doesNotMatch(h32, /stays open/);
    assert.match(h32, /done/);
    assert.match(h32, /no second try/);
  });
});

describe('R5-1 item 4 (demo.md 4.3): a demo run offers no gear the class cannot use', () => {
  const gearSeen = (classId, seeds, profile) => {
    const out = [];
    for (const seed of seeds) {
      autoRun(classId, seed, profile(), (st, events) => {
        for (const e of events) if (e.t === 'loot' && e.item.kind === 'gear') out.push(e.item);
        for (const set of (st.node && st.node.rewards) || []) if (set.kind === 'items') for (const it of set.items) if (it.kind === 'gear') out.push(it);
        if (st.service && st.service.kind === 'vendor') for (const e of st.service.stock) if (e.kind === 'gear') out.push(e.item);
      });
    }
    return out;
  };
  describe('demo', () => {
    demoGates();
    test('drops, rewards and vendor gear all carry the class\'s main stat; a piece with none takes the class\'s names', () => {
      for (const classId of ['rogue', 'mage', 'hunter']) {
        const items = gearSeen(classId, [3, 4, 5], () => later(classId));
        assert.ok(items.length > 30, `${classId}: ${items.length} pieces`);
        const off = items.filter((it) => offClassGear(it, classId));
        assert.deepEqual(off.map((it) => it.name), [], `${classId}: no piece with another class's main stat`);
        if (classId === 'mage') {
          // a Stamina-only piece is named from the Intellect list: never a blade, bow, buckler or shield
          const plain = items.filter((it) => !(it.stats.AGI > 0) && !(it.stats.INT > 0) && (it.slot === 'weapon' || it.slot === 'offhand'));
          for (const it of plain) assert.doesNotMatch(it.name, /Knife|Blade|Dagger|Bow|Buckler|Shield|Cutlass|Quiver/, it.name);
        }
      }
    });
  });
  test('the full game keeps its class bias: another class\'s main stat still drops', () => {
    assert.equal(C.GATES.demo, false);
    const items = gearSeen('mage', [3, 4, 5], () => R.newProfile());
    assert.ok(items.some((it) => offClassGear(it, 'mage')), 'off-class drops remain in the full game');
  });
});

describe('R5-1 item 5: SELL_SPARE sells all junk and the gear the class cannot use, its total shown first', () => {
  /** A Mage at zone 1's vendor with junk, an Agility piece (unusable), an Intellect piece and a Stamina-only piece. */
  function atVendor() {
    let s = R.debug.build({ content: CONTENT, classId: 'mage', zone: 1, level: 3, seed: 2 }).state;
    const g = s.player.equipped.chest;
    const piece = (uid, stats) => ({ ...g, uid, stats: { AGI: 0, INT: 0, STA: 0, SPI: 0, ...stats } });
    s.player.bag.push(
      { uid: 'j1', kind: 'junk', name: 'Bent Nail', level: 3, qty: 3 },
      piece('agi', { AGI: 6, STA: 2 }), piece('int', { INT: 6 }), piece('sta', { STA: 5 }),
    );
    s = R.step(s, { type: 'SERVICE', service: 'vendor' }).state;
    return s;
  }
  test('spareView lists the junk and the Agility piece with the sale\'s total; SELL_SPARE sells exactly those', () => {
    const s = atVendor();
    const v = R.spareView(s);
    assert.deepEqual(v.items, ['j1', 'agi']);
    assert.equal(v.junk, 3);
    assert.equal(v.gear, 1);
    assert.equal(v.count, 4);
    assert.ok(v.gold > 0);
    assert.ok(!R.legalActions(s).some((a) => a.type === 'SELL_SPARE'), 'not offered to bots (the UI sends it)');
    const r = R.step(s, { type: 'SELL_SPARE' });
    assert.equal(r.state.player.gold - s.player.gold, v.gold, 'the total shown is the total paid');
    const left = r.state.player.bag.map((x) => x.uid);
    for (const uid of ['int', 'sta']) assert.ok(left.includes(uid), `${uid} kept`);
    for (const uid of ['j1', 'agi']) assert.ok(!left.includes(uid), `${uid} sold`);
    assert.ok(r.state.player.bag.some((x) => x.kind === 'cons'), 'consumables kept');
    assert.equal(r.events.filter((e) => e.t === 'sell').length, 2);
    assert.equal(R.spareView(r.state), null, 'nothing left to sell');
    assert.match(R.whyIllegal(r.state, { type: 'SELL_SPARE' }), /^nothing to sell/);
  });
  test('only at a vendor', () => {
    const s = atVendor();
    const shut = R.step(s, { type: 'LEAVE' }).state;
    assert.equal(R.spareView(shut), null);
    assert.match(R.whyIllegal(shut, { type: 'SELL_SPARE' }), /no vendor is open/);
  });
  test('offClassGear: another class\'s main stat and none of the class\'s own', () => {
    const it = (stats) => ({ kind: 'gear', stats: { AGI: 0, INT: 0, STA: 0, SPI: 0, ...stats } });
    assert.equal(offClassGear(it({ AGI: 4 }), 'mage'), true);
    assert.equal(offClassGear(it({ AGI: 4, INT: 1 }), 'mage'), false, 'some of its own');
    assert.equal(offClassGear(it({ STA: 4 }), 'mage'), false, 'no main stat: usable');
    assert.equal(offClassGear(it({ INT: 4 }), 'rogue'), true);
    assert.equal(offClassGear(it({ AGI: 4 }), 'hunter'), false);
    assert.equal(offClassGear({ kind: 'junk' }, 'mage'), false);
  });
});
