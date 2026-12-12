// R5-2b (docs/handoffs/design-2026-12-02-r5.md parts B and C, section 12 for the shown names; D188; lines draft), the UI's side
// in Node: C, the zone 2 finale: the map header's chip, the Bell's label, the leave lines and the exit tooltips (R5-1 item 8)
// name the finale's boss while it holds the way out; the demo-end epilogue (the next zone, the hero's next level) within
// DEMO_END_MAX_WORDS; the Legacy line "Finale won"; autoplay's hold line; the stand-in figure (content `look`); the bridge's
// views of a finale fight, map and summary on engine states. Item 0: the Staggered cap in the status line.
import { test } from 'node:test';
import assert from 'node:assert/strict';

class N { constructor() { this.children = []; } appendChild(c) { this.children.push(c); return c; } append(...cs) { for (const c of cs) this.children.push(typeof c === 'string' ? new T(c) : c); } removeChild(c) { this.children = this.children.filter((x) => x !== c); return c; } get firstChild() { return this.children[0] || null; } }
class T extends N { constructor(t) { super(); this.t = t; } get text() { return this.t; } }
class E extends N {
  constructor(tag) { super(); this.tag = tag; this.classes = new Set(); this.dataset = {}; this.style = new Proxy({ setProperty() {} }, { set: (o, k, v) => { o[k] = v; return true; } }); this.attrs = {}; }
  get classList() { return { add: (c) => this.classes.add(c), remove: (c) => this.classes.delete(c), toggle: (c, on) => { if (on === undefined ? !this.classes.has(c) : on) this.classes.add(c); else this.classes.delete(c); }, contains: (c) => this.classes.has(c) }; }
  set className(v) { this.classes = new Set(String(v).split(/\s+/).filter(Boolean)); }
  get className() { return [...this.classes].join(' '); }
  setAttribute(k, v) { this.attrs[k] = v; } addEventListener() {} set textContent(v) { this.children = [new T(String(v))]; }
  get text() { return this.children.map((c) => c.text).join(''); }
  get innerText() { return this.children.map((c) => (c instanceof E ? `${c.innerText}\n` : c.text)).join(''); }
  querySelector() { return null; }
}
function withDom(fn, art = null) {
  const keys = ['Node', 'document']; const saved = keys.map((k) => Object.getOwnPropertyDescriptor(globalThis, k));
  globalThis.Node = N;
  globalThis.document = { createElement: (t) => new E(t), createTextNode: (t) => new T(t), addEventListener() {}, querySelectorAll: () => [], documentElement: { dataset: art ? { art } : {} } };
  try { return fn(); } finally { keys.forEach((k, i) => { if (saved[i]) Object.defineProperty(globalThis, k, saved[i]); else delete globalThis[k]; }); }
}
const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
const R = await import('../../src/rules.js');
const { CONTENT } = await import('../../src/content/index.js');
const { createBridge } = await import('../../src/ui/engine-bridge.js');
const TXT = await import('../../src/ui/ui-text.js');
const D = await import('../../src/ui/demo.js');
const C = R.C;
const BOSS = 'Gulmar the Lampdrinker';

/** A demo context: data.demo as the bridge makes it (demo build), the class spells' names. */
const ctx = { data: { demo: { lastZone: 2, heroMax: 7, zones: ['Amberfold Downs', 'Greywater Fens'], moreZones: 4, nextZone: 'Highcairn Reach', boss: 'Oruvath', maxWords: 80 }, spells: { smoke_veil: { name: 'Smoke Veil' }, open_vein: { name: 'Open Vein' } } } };
/** A map view of the demo's last zone with demoExit (wins, need, done) and the finale (open, weir). */
const view = (wins, open, weir = false) => ({ zone: { idx: 2, exp: { demoExit: { wins, need: 3, done: wins >= 3, finale: { boss: BOSS, open, opensAt: 2, weir, tries: 0 } }, bell: { charges: 1 }, roads: [], nodes: [], edges: [] } } });
const textOf = (el) => withDom(() => (el ? el.text : ''));

test('C: the finale\'s lines are drafts with their boss, place and zone filled; the Legacy line and autoplay\'s hold line exist', () => {
  assert.equal(D.fill('finaleOpen', { boss: BOSS }), 'Gulmar the Lampdrinker holds the causeway out. Beat him to finish the demo.');
  assert.equal(D.fill('weirLine', { short: D.shortName(BOSS) }), "The Weir's sluices are open: the water under the causeway runs low. Gulmar is weakened.");
  assert.equal(D.DEMO_TEXT.weirTip, "Clearing it weakens the causeway's keeper.");
  assert.equal(D.fill('mudlings', { short: 'Gulmar' }), 'Gulmar calls the Mudlings out of the reeds.');
  assert.equal(D.fill('epilogue', { next: 'Highcairn Reach' }), 'The causeway lamps burn again. Past them the road climbs to Highcairn Reach.');
  assert.equal(D.shortName(BOSS), 'Gulmar');
  assert.equal(TXT.ECHO_LINE.finale, 'Finale won');
  assert.match(TXT.autoHoldLine('finale', { boss: BOSS }), /^Autoplay paused for Gulmar the Lampdrinker, the last fight of the demo: you play it at 1×/);
  assert.match(TXT.EXIT_WORDS.sameFinale.replace('{boss}', BOSS), /both lead to Gulmar the Lampdrinker on the causeway out\. Beat him to finish the demo\./);
});

test('C: before two wins the zone 2 exits read as before (early); with the finale open the chip, the Bell and the leave line name its boss, and nothing says "early"', () => {
  const v1 = view(1, false);
  assert.equal(D.finaleOpen(v1, ctx), false);
  assert.equal(D.demoEarly(v1, ctx), true);
  assert.equal(D.bellLabelDemo(v1, ctx), 'End this run early');
  // R5-2c (D195 call 7, draft): two wins, then the finale
  assert.match(textOf(withDom(() => D.demoProgress(v1, ctx))), /^Demo end: win 2 fights here, then beat Gulmar the Lampdrinker \(1 of 2 won\)/);
  assert.match(D.leaveLine(ctx, v1), /^Leaving now ends this run early\. Win one more fight in .+, then beat Gulmar the Lampdrinker, to finish the demo/);
  const v2 = view(2, true);
  assert.equal(D.finaleOpen(v2, ctx), true);
  assert.equal(D.demoEarly(v2, ctx), false, 'leaving now is not an early end: it leads to the finale');
  assert.equal(D.bellLabelDemo(v2, ctx), 'Face Gulmar');
  assert.equal(D.leaveLine(ctx, v2), 'He holds the causeway out of Greywater Fens. Beat him to finish the demo. You can flee and try again.');
  const chip = withDom(() => D.demoProgress(v2, ctx));
  assert.equal(chip.dataset.finale, 'open');
  assert.equal(textOf(chip), 'Gulmar the Lampdrinker holds the causeway out. Beat him to finish the demo.');
  assert.match(textOf(withDom(() => D.demoProgress(view(4, true, true), ctx))), /The Weir is cleared: he is weakened\.$/);
});

test('C4: the demo-end epilogue: the next zone, the hero\'s next level (or the cap line), the full game\'s line; within DEMO_END_MAX_WORDS', () => {
  const after = { demo: { runs: 4, heroes: [{ name: 'Vex', className: 'Rogue', level: 6 }, { name: '', className: 'Hunter', level: 3 }, { name: '', className: 'Mage', level: 2 }], owned: 3, total: 7 } };
  const base = { name: 'Vex', className: 'Rogue', demo: { lastZone: 2, zones: ctx.data.demo.zones, finale: true, next: { level: 7, spells: ['smoke_veil'], talentPoints: 2, first: false } } };
  const block = withDom(() => D.buildDemoBlock(base, after, ctx));
  const text = withDom(() => block.innerText);
  assert.match(text, /The causeway lamps burn again\. Past them the road climbs to Highcairn Reach\./);
  // R7-7 (design-2026-12-12-r7.md 5.4, draft): below the cap the heading names the zone cleared and the demo goes on
  assert.match(text, /^Greywater Fens cleared\n/);
  assert.match(text, /The demo goes on\. Next: level 7 brings Smoke Veil and two more talent points\./);
  assert.doesNotMatch(text, /You made it through/);
  assert.match(text, /The full game goes on past Greywater Fens/);
  assert.ok(D.wordCount(text) <= C.DEMO_END_MAX_WORDS, `${D.wordCount(text)} words`);
  // at the cap: no next level, the cap line
  const capped = withDom(() => D.buildDemoBlock({ ...base, cap: 'demo', demo: { ...base.demo, next: { cap: true, level: 7 } } }, after, ctx).innerText);
  assert.doesNotMatch(capped, /brings/);
  assert.match(capped, /^End of the demo\n/, 'R7-7: "End of the demo" at the cap');
  assert.match(capped, /Vex has reached level 7, the demo's highest\./);
  // a run that ended at the demo end without the finale keeps "You made it through"
  const plain = withDom(() => D.buildDemoBlock({ ...base, demo: { lastZone: 2, zones: ctx.data.demo.zones } }, after, ctx).innerText);
  assert.match(plain, /You made it through Amberfold Downs and Greywater Fens\./);
  // what a level brings, in words
  assert.equal(D.nextWhat({ spells: ['smoke_veil'], talentPoints: 4, first: true }, ctx), 'Smoke Veil and your first talent points');
  assert.equal(D.nextWhat({ spells: [], talentPoints: 1, first: true }, ctx), 'your first talent point');
  assert.equal(D.nextWhat({ spells: ['open_vein', 'smoke_veil'], talentPoints: 0 }, ctx), 'Open Vein and Smoke Veil');
});

test('C: the finale boss\'s own figure under Lantern (A5; the content look was his stand-in); today\'s look by archetype and rank', async () => {
  const L = await import('../../src/ui/looks.js');
  withDom(() => {
    const own = L.foeLook('brute', 'wetlands', 'dboss', BOSS);
    assert.equal(own.key, 'z2:gulmar', 'Gulmar the Lampdrinker has his own figure (art overhaul A5)');
    const stand = L.foeLook('brute', 'wetlands', 'dboss', BOSS, CONTENT.enemies.z2_gulmar.look);
    assert.equal(stand.key, 'z2:gulmar', 'his own figure wins over the content stand-in look');
    assert.ok(stand.size > 1, 'at the dungeon boss size');
    // a template with a figure of its own keeps it
    assert.equal(L.foeLook('brute', 'wetlands', 'dboss', 'Mawgrim of the Locks', 'Mire Brute').key, 'z2:mawgrim');
  }, 'lantern');
  withDom(() => { const t = L.foeLook('brute', 'wetlands', 'dboss', BOSS, 'Mire Brute'); assert.ok(!t.rig, 'today\'s rig look'); });
});

test('item 0: the Staggered status line says the cap ("60 % at most") when the engine holds it there', () => {
  assert.equal(TXT.statusEffect({ id: 'STAGGERED', stacks: 3, value: 0.6, cap: 0.6 }, {}).effect, 'Deals 60 % less damage: 3 wind-ups stopped (60 % at most).');
  assert.equal(TXT.statusEffect({ id: 'STAGGERED', stacks: 2, value: 0.6 }, {}).effect, 'Deals 60 % less damage: 2 wind-ups stopped.');
});

// ---------------------------------------------------------------- the bridge on engine states
const later = (classId, H) => R.debug.setHero({ ...R.newProfile(), runs: 2, welcome: true, guide: 'done' }, classId, { level: H, xp: 0 });
function toFinale(classId, H, seed) {
  let s = R.step(R.newRun({ classId, petId: classId === 'hunter' ? 'ridgewolf' : null, seed, content: CONTENT, profile: later(classId, H) }), { type: 'START_RUN' }).state;
  for (let n = 0; n < 20000 && s.phase !== 'SUMMARY'; n++) {
    const a = R.autoAction(s); const r = R.step(s, a);
    if (r.events.some((e) => e.t === 'finale')) return { pre: s, action: a, state: r.state };
    s = r.state;
  }
  return null;
}

test('C: the bridge\'s views of the finale: the map\'s demoExit.finale, the fight (kind finale, its boss as title, his stand-in look), the summary\'s epilogue data', () => {
  const saved = { ...C.GATES };
  R.applyDemo();
  try {
    const x = toFinale('mage', 5, 9001);
    assert.ok(x, 'a run reached the finale');
    const mapV = R.mapView(x.pre);
    assert.equal(mapV.demoExit.finale.open, true);
    assert.equal(mapV.demoExit.finale.boss, BOSS);
    const b = createBridge({ seed: 9001 });
    b.testLoad(R.serialize(x.state));
    const v = b.view;
    assert.equal(v.combat.kind, 'finale');
    assert.equal(v.combat.title, BOSS);
    assert.equal(v.combat.enemies[0].look, 'Mire Brute');
    assert.equal(v.combat.enemies[0].rank, 'dboss');
    assert.equal(v.combat.canFlee, true);
    const m = createBridge({ seed: 9001 });
    m.testLoad(R.serialize(x.pre));
    assert.equal(m.view.zone.exp.demoExit.finale.open, true);
    // the run to its end: the summary's demo block with the epilogue's data
    let s = x.state;
    for (let n = 0; n < 5000 && s.phase !== 'SUMMARY' && s.phase !== 'ENDED'; n++) s = R.step(s, R.autoAction(s)).state;
    const sum = R.summary(s);
    if (sum.outcome === 'demo') {
      assert.equal(sum.demo.finale, true);
      assert.ok(sum.demo.next);
      assert.equal(sum.echoes.lines.find((l) => l.id === 'finale').echoes, C.FINALE_LEGACY);
    }
  } finally { R.setGates(saved); }
});
