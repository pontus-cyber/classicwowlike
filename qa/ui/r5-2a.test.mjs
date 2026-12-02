// R5-2 part D (docs/handoffs/design-2026-12-02-r5.md 5 and 7.3; D188; lines draft), the UI's side in Node: one word per
// mechanic on the wind-up badges in a danger demo run (D1: "Deathblow" only on entries with the flag, "Crushing hit" for other
// damaging wind-ups, the effect's name for the others: Curse, Restore, Barrier, as renamed by the content review in the
// design's section 12; the full game keeps "Wind-up"), "halves your healing if it lands" in
// place of "MAIMS if it lands" (no "MAIMS" alone in the demo), Maimed said plainly on its status, and the one first-Deathblow
// line in the turn prompt (D2). Runs tracks.js on a minimal stand-in for the DOM, and the bridge on engine states.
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
  querySelector() { return null; }
  getContext() { return new Proxy(function () {}, { get: () => () => new Proxy(function () {}, { get: () => () => {} }) }); }
  toDataURL() { return 'data:'; }
}
function withDom(fn) {
  const keys = ['Node', 'document']; const saved = keys.map((k) => Object.getOwnPropertyDescriptor(globalThis, k));
  globalThis.Node = N;
  globalThis.document = { createElement: (t) => new E(t), createTextNode: (t) => new T(t), addEventListener() {}, querySelectorAll: () => [] };
  try { return fn(); } finally { keys.forEach((k, i) => { if (saved[i]) Object.defineProperty(globalThis, k, saved[i]); else delete globalThis[k]; }); }
}
const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
const R = await import('../../src/rules.js');
const { CONTENT } = await import('../../src/content/index.js');
const { createBridge } = await import('../../src/ui/engine-bridge.js');
const TXT = await import('../../src/ui/ui-text.js');
const T0 = await import('../../src/ui/tracks.js');
const C = R.C;

/** The banner over enemy e for view v (tracks.js windupBanner), as text, on the stand-in. */
function bannerText(v, e) {
  return withDom(() => {
    const box = new E('div');
    T0.windupBanner(box, e, { view: v, ui: { preview: null, setWindupHover() {} }, data: { spells: {}, v2: { num: {} } } });
    return box.text;
  });
}
const loaded = (s) => { const b = createBridge({ seed: 2 }); b.testLoad(R.serialize(s)); return b; };
const later = (classId, H) => R.debug.setHero({ ...R.newProfile(), runs: 2, welcome: true, guide: 'done' }, classId, { level: H, xp: 0 });
/** A demo (danger on or off) fight against tid for a hero 3 of the class: the bridge loaded on it. */
function demoFight(classId, tid, danger = true, patch = null) {
  const saved = { ...C.GATES };
  try {
    R.applyDemo();
    C.GATES.dangerDemo = danger;
    let s = R.debug.build({ content: CONTENT, classId, zone: 1, level: R.powerOfLevel(3), seed: 9001, profile: { ...later(classId, 3), ...(patch || {}) } }).state;
    s = R.debug.encounter(s, { ids: [tid], level: 3 }).state;
    return { s, b: loaded(s) };
  } finally { R.setGates(saved); }
}

test('D1: the badge words are exactly Deathblow, Crushing hit and the effect names (Curse, Restore, Barrier); Wind-up only without a word', () => {
  assert.deepEqual({ ...TXT.WINDUP_WORD }, { deathblow: 'Deathblow', crushing: 'Crushing hit', curse: 'Curse', restore: 'Restore', barrier: 'Barrier', windup: 'Wind-up' });
  assert.equal(T0.windupLabel({ windup: true, deathblow: true, word: 'deathblow' }), 'Deathblow');
  assert.equal(T0.windupLabel({ windup: true, word: 'crushing' }), 'Crushing hit');
  assert.equal(T0.windupLabel({ windup: true, word: 'curse' }), 'Curse');
  assert.equal(T0.windupLabel({ windup: true, word: 'restore' }), 'Restore');
  assert.equal(T0.windupLabel({ windup: true, word: 'barrier' }), 'Barrier');
  assert.equal(T0.windupLabel({ windup: true }), 'Wind-up', 'the full game (no word)');
  assert.equal(T0.windupLabel({ windup: true, word: 'windup' }), 'Wind-up');
  assert.equal(T0.stoppedText({ offBalance: true }, { windup: true, word: 'crushing' }), 'Crushing hit stopped. It is weakened: hit it now.');
});

test('D2: "halves your healing if it lands" in a danger demo run; the full game keeps "MAIMS"', () => {
  assert.equal(T0.maimsText('player', true), 'halves your healing if it lands');
  assert.equal(T0.maimsText('pet', true), 'halves your healing if it hits your pet');
  assert.equal(T0.maimsText('player'), 'MAIMS if it lands');
  assert.equal(T0.maimsText('pet'), 'MAIMS you if it hits your pet');
  const fx = TXT.statusEffect({ id: 'MAIMED', value: 0.5, plain: true }, {}, {});
  assert.equal(fx.effect, 'Your healing is halved for the rest of this fight.');
  assert.deepEqual(fx.lines, ['Potions too. Cleansing does not remove it.']);
  assert.match(TXT.statusEffect({ id: 'MAIMED', value: 0.5 }, {}, {}).effect, /^Healing you receive is 50 % lower/);
});

test('D1-D2 on the bridge: a danger demo Deathblow\'s banner reads "Deathblow R3 · halves your healing if it lands"; no MAIMS; words on the entries', () => {
  const { b } = demoFight('rogue', 'z1_gorrak');
  const v = b.view;
  assert.equal(v.combat.danger, true);
  const e = v.combat.enemies[0];
  const db = e.track.find((x) => x.deathblow);
  assert.equal(db.word, 'deathblow');
  const t = bannerText(v, e);
  assert.match(t, /^Deathblow R3/);
  assert.ok(t.includes('halves your healing if it lands'), t);
  assert.ok(!/MAIMS/.test(t), t);
  // the full game's (danger off) banner keeps its words
  const off = demoFight('rogue', 'z1_gorrak', false).b.view;
  assert.equal(off.combat.danger, undefined);
  const t2 = bannerText(off, off.combat.enemies[0]);
  assert.ok(t2.includes('MAIMS if it lands'), t2);
});

test('D1 on the bridge: a dungeon boss\'s turn-4 wind-up is a Crushing hit (Warden Belk) or a Restore (Mawgrim); "Deathblow" only where the flag is', () => {
  for (const [tid, word] of [['z1_belk', 'crushing'], ['z2_mawgrim', 'restore']]) {
    const saved = { ...C.GATES };
    let s;
    try {
      R.applyDemo();
      s = R.debug.build({ content: CONTENT, classId: 'mage', zone: 1, level: R.powerOfLevel(3), seed: 9001, profile: later('mage', 3) }).state;
      s = R.debug.setGod(s, true).state;
      s = R.debug.encounter(s, { ids: [tid], level: 3 }).state;
      s.fight.enemies[0].hp = s.fight.enemies[0].maxHp = 1e6;
      const back = C.SIGNATURE_TURN + C.DEATHBLOW_REPEAT_TURNS; // the Deathblow's first return (A2)
      const seen = {};
      for (let n = 0; n < back + 2 && s.fight; n++) {
        for (const x of loaded(s).view.combat.enemies[0].track || []) seen[x.turn] = x;
        s = R.step(s, { type: 'PASS' }).state;
      }
      const t4 = seen[C.SIGNATURE_TURN_2];
      assert.equal(t4.windup, true);
      assert.equal(t4.deathblow, false);
      assert.equal(t4.word, word, tid);
      for (const x of Object.values(seen)) assert.equal(x.word === 'deathblow', !!x.deathblow, `${tid} turn ${x.turn}`);
      assert.equal(seen[back].word, 'deathblow', `the Deathblow comes back on turn ${back} (A2)`);
      assert.equal(seen[back].repeat, true);
    } finally { R.setGates(saved); }
  }
});

test('D2: the first Deathblow a profile meets adds one line to the turn prompt; not once a class has met one', () => {
  const first = demoFight('hunter', 'z1_gorrak').b.view;
  const w = first.combat.windups.find((x) => x.deathblow);
  assert.equal(w.firstEver, true);
  const parts = T0.deathblowPrompt(w, T0.answersToShow(w, first, { data: { spells: {} } }), first, { data: { spells: {} } });
  assert.deepEqual(parts[parts.length - 1], { line: TXT.DEATHBLOW_FIRST_LINE });
  assert.equal(TXT.DEATHBLOW_FIRST_LINE, 'A Deathblow that lands also halves your healing for the rest of the fight. Stop it, or drink before it lands.');
  const again = demoFight('hunter', 'z1_gorrak', true, { deathblowMet: { rogue: true, mage: false, hunter: false } }).b.view;
  const w2 = again.combat.windups.find((x) => x.deathblow);
  assert.equal(w2.firstEver, false);
  const p2 = T0.deathblowPrompt(w2, T0.answersToShow(w2, again, { data: { spells: {} } }), again, { data: { spells: {} } });
  assert.ok(!p2.some((x) => x && x.line));
});

test('A3: a demo Hunter at hero 3 has Muzzle Shot on the bar the bridge shows', () => {
  const { b } = demoFight('hunter', 'z1_hobb_tollwright');
  assert.ok(b.view.player.bar.includes('muzzle_shot'));
});
