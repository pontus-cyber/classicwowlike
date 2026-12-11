// Demo blind round 4 R4-2 (BACKLOG 'Demo blind round 4, R4-2'; docs/feedback/2026-11-29-blind-demo-r4-*.md; draft): the pure
// parts in Node. Item 2: the lethal forecast's crit worst case ("about 179, up to 295 on a crit"), the Deathblow prompt that
// does not offer an answer that leaves you dead on a crit, answers that save you first (src/ui/tracks.js critLethal, critText,
// deathblowPrompt, answersToShow). Items 1 and 3: the autoplay hold's lines (ui-text AUTO_HOLD) and the wiring in app.js and
// hud.js (autoplay waits while held; the turn prompt is the player's; the Bell's fight shows the banner; an item autoplay
// used is said). Item 4: the demo level-up line for a spell the level teaches (demo.js levelNewSpell).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

class N { constructor() { this.children = []; } appendChild(c) { this.children.push(c); return c; } removeChild(c) { this.children = this.children.filter((x) => x !== c); return c; } get firstChild() { return this.children[0] || null; } }
class T0 extends N { constructor(t) { super(); this.t = t; } get text() { return this.t; } }
class E extends N {
  constructor(tag) { super(); this.tag = tag; this.classes = new Set(); this.dataset = {}; this.style = new Proxy({ setProperty() {} }, { set: (o, k, v) => { o[k] = v; return true; } }); this.attrs = {}; }
  get classList() { return { add: (c) => this.classes.add(c), remove: (c) => this.classes.delete(c), toggle: () => {}, contains: (c) => this.classes.has(c) }; }
  set className(v) { for (const c of String(v).split(/\s+/).filter(Boolean)) this.classes.add(c); }
  get className() { return [...this.classes].join(' '); }
  setAttribute(k, v) { this.attrs[k] = v; } addEventListener() {} set textContent(v) { this.children = [new T0(String(v))]; }
  get text() { return this.children.map((c) => c.text).join(''); }
  getContext() { return new Proxy(function () {}, { get: () => () => new Proxy(function () {}, { get: () => () => {} }) }); }
  toDataURL() { return 'data:'; }
}
function withDom(fn) {
  const keys = ['Node', 'document']; const saved = keys.map((k) => Object.getOwnPropertyDescriptor(globalThis, k));
  globalThis.Node = N;
  globalThis.document = { createElement: (t) => new E(t), createTextNode: (t) => new T0(t), addEventListener() {}, querySelectorAll: () => [] };
  try { return fn(); } finally { keys.forEach((k, i) => { if (saved[i]) Object.defineProperty(globalThis, k, saved[i]); else delete globalThis[k]; }); }
}
const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
const TR = await import('../../src/ui/tracks.js');
const TXT = await import('../../src/ui/ui-text.js');
const D = await import('../../src/ui/demo.js');
const R = await import('../../src/rules.js');
const UI = join(dirname(fileURLToPath(import.meta.url)), '../../src/ui');
const src = (f) => readFileSync(join(UI, f), 'utf8');

// the newcomer's case (s0331-s0337): Final Receipt about 179 at 151 health, Arcane Ward's 55 the only answer
const crit = R.hitWorst(179).crit;
const ward = { via: 'spell', id: 'arcane_ward', name: 'Arcane Ward', how: 'ward', sure: false, now: true, saves: false };
const W = { u: 0, enemy: 'Hobb Tollwright', turn: 3, round: 3, inRounds: 0, name: 'Final Receipt', kind: 'hit', deathblow: true, target: 'player', est: 179, crit, answers: [ward], ready: true, firstDeathblow: true };
const view = (hp, w = W, statuses = []) => ({ player: { hp, bar: ['ember_bolt', 'frost_lance', 'arcane_ward'], statuses }, legal: { spells: {} }, combat: { round: 3, windups: [w], enemies: [] } });
const ctx = (v) => ({ view: v, data: { spells: { arcane_ward: { name: 'Arcane Ward' } }, v2: { num: {} } } });
const flat = (parts) => (parts || []).map((x) => (typeof x === 'string' ? x : `[${x.key}]`)).join('');

test('R4-2 item 2: the worst case reads "up to N on a crit" (the engine\'s R.hitWorst)', () => {
  assert.equal(crit, Math.round(179.5 * 1.5 * 1.1)); // R7-2 item 1: from the estimate plus the half point its rounding can hide
  assert.equal(TR.critText(crit), `, up to ${crit} on a crit`);
  assert.equal(TR.critText(0), '');
});

test('R4-2 item 2: critLethal: the crit kills though the estimate does not; a ward held counts; a hit on the pet does not', () => {
  const x = { kind: 'hit', target: 'player' };
  assert.equal(TR.critLethal(view(200), x, crit), true, '200 < 295');
  assert.equal(TR.isLethal(view(200), { ...x, est: 179 }, 179), false);
  assert.equal(TR.critLethal(view(crit + 1), x, crit), false);
  assert.equal(TR.critLethal(view(200, W, [{ id: 'WARD', value: crit }]), x, crit), false, 'a ward that covers it');
  assert.equal(TR.critLethal(view(10), { kind: 'hit', target: 'pet' }, crit), false);
  assert.equal(TR.critLethal(view(10), { kind: 'heal', target: 'player' }, crit), false);
});

test('R4-2 item 2: the Deathblow prompt gives the worst case and does not offer a ward that leaves you dead on a crit', () => {
  const v = view(151);
  const list = TR.answersToShow(W, v, ctx(v));
  const p = flat(TR.deathblowPrompt(W, list, v, ctx(v), 0));
  assert.match(p, new RegExp(`^Round 3: Final Receipt, about 179, up to ${crit} on a crit\\. `));
  assert.match(p, /Arcane Ward \[3\] is not enough on a crit\.$/);
  // the same Deathblow when the ward does save (the engine's saves true): the answer as before
  const W2 = { ...W, answers: [{ ...ward, saves: true }] };
  const p2 = flat(TR.deathblowPrompt(W2, TR.answersToShow(W2, v, ctx(v)), v, ctx(v), 0));
  assert.match(p2, /Arcane Ward now \[3\] \(a chance\)\.$/);
  // not lethal even on a crit: no worst case in the line
  const vHi = view(crit + 50);
  assert.match(flat(TR.deathblowPrompt(W, TR.answersToShow(W, vHi, ctx(vHi)), vHi, ctx(vHi), 0)), /^Round 3: Final Receipt, about 179\. /);
});

test('R4-2 item 2: answers that save you come first, then sure ones', () => {
  const a = (id, saves, sure) => ({ via: 'spell', id, name: id, how: 'x', sure, now: true, saves });
  const w = { ...W, answers: [a('a', false, true), a('b', true, false), a('c', true, true)] };
  const v = view(151);
  assert.deepEqual(TR.answersToShow(w, v, ctx(v)).list.map((q) => q.a.id), ['c', 'b', 'a']);
});

test('R4-2 item 2: the HUD reads `saves` for the Avoid badge and the answer ring, and the crit for the Lethal line', () => {
  const hud = src('hud.js');
  assert.match(hud, /z\.k !== 'avoid' \|\| saves\(z\.w\)/, 'Avoid only when the engine says the spell saves you');
  assert.match(hud, /a\.via === 'spell' && a\.saves !== false/, 'no Deathblow answer ring on an answer that does not save');
  assert.match(hud, /LETHAL ON A CRIT/);
  assert.match(hud, /critText\(lethalHit\.crit\)/);
});

test('R4-2 items 1 and 3: the hold lines (draft)', () => {
  assert.equal(TXT.autoHoldLine('deathblow', { enemy: 'Hobb Tollwright', round: 3 }), "Autoplay paused: Hobb Tollwright's Deathblow lands in round 3. Your move. Autoplay goes on once it is over.");
  assert.equal(TXT.autoHoldLine('boss', { boss: 'Warden Belk of Harrow' }), 'Autoplay paused for Warden Belk of Harrow, the dungeon boss: you play this fight at 1×. Autoplay goes on after it.');
  assert.match(TXT.AUTO_HOLD.bell, /Autoplay is off for this fight in the Dimming/);
  assert.equal(TXT.autoHoldLine('potion', { item: 'Healing Draught', n: 120 }), 'Autoplay used Healing Draught: +120 health');
  for (const t of Object.values(TXT.AUTO_HOLD)) assert.ok(!/\b(ilvl|Echoes|Reserve|par)\b/.test(t), t);
});

test('R4-2 items 1 and 3: app.js holds autoplay for a dungeon boss, a Deathblow and the Bell\'s fight, at 1x, with a banner', () => {
  const app = src('app.js');
  assert.match(app, /c\.kind === 'dboss'/, 'a dungeon boss fight');
  assert.match(app, /q\.deathblow && .*\(c\.engage \|\| q\.inRounds <= 1\)/, 'a Deathblow from the engage round or the round before it');
  assert.match(app, /if \(this\.bellHold\) return v\.autoplay \? null : \{ kind: 'bell'/, 'the Bell\'s fight shows the banner while autoplay is off');
  assert.match(app, /settings\.holdSpeed\(!!\(\(hold && !hold\.walk\) \|\| this\.bellHold\)\)/, '1x while held (R5-2c: not for a walking stop)');
  assert.match(app, /if \(this\.autoHeld && this\.autoHeld\.kind !== 'bell'\) return;/, 'scheduleAuto waits');
  assert.match(app, /!this\.ownActions\.includes\(action\) && inFight\(next\)\) this\.freeFight = this\.fightSeq/, 'the player\'s own Autoplay switch in a fight gives it that fight');
  assert.match(app, /div#autohold/);
  assert.match(app, /this\.noteAutoItem\(sent, res\)/, 'an item autoplay used is said');
  assert.match(src('hud.js'), /turnPrompt\(v, fight && \(!v\.autoplay \|\| held\)/, 'the prompt is the player\'s while held');
  assert.match(src('style.css'), /#autohold \{/);
});

test('R4-2 item 4: the demo level-up line for a spell the level teaches', () => {
  assert.equal(D.fill('levelNewSpell', { spell: 'Rime Burst' }), 'New spell learned: Rime Burst.');
  assert.match(src('director.js'), /ctx\.data\.demo \? fill\('levelNewSpell'/);
  assert.match(src('director.js'), /if \(!e\.free\) ctx\.ui\.toast\(`Learned/);
});

test('R4-2 item 2: windupLines names the worst case in the estimate line', () => {
  const v = view(151);
  const lines = withDom(() => TR.windupLines({ idx: 0, name: 'Hobb Tollwright' }, { ...W, windup: true, now: true, deathblow: true }, ctx(v), { kind: 'open' }));
  const t = lines.filter(Boolean).map((l) => l.text).join(' | ');
  assert.match(t, new RegExp(`about 179, up to ${crit} on a crit`));
  assert.match(t, /LETHAL: about 179/);
});
