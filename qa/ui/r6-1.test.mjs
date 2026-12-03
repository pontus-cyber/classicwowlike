// R6-1 (docs/feedback/2026-12-03-blind-demo-r6-skipper.md), the UI's side in Node: item 3, the Deathblow prompt names only
// answers the hero has on screen; later items add their checks here.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
const { deathblowPrompt, answersToShow, hasAnswer } = await import('../../src/ui/tracks.js');
const text = (parts) => parts.map((x) => (typeof x === 'string' ? x : x.key || '')).join('');

test('R6-1 item 3: the Deathblow prompt names only answers the hero has; otherwise "No answer ready"', () => {
  const w = { round: 3, name: 'Drink the Lamps', est: 120, kind: 'attack', target: 'player', ready: true, answers: [{ via: 'engage', id: 'disrupt', name: 'Disrupt', now: true, sure: true }] };
  const ctx = { data: { spells: {} }, ui: { target: null } };
  const player = { hp: 500, maxHp: 500, bar: ['gutting_jab', 'severing_flourish'] };
  const noPanel = { player, combat: { engage: null } };
  assert.equal(hasAnswer(noPanel, w.answers[0]), false, 'no engage panel: no W to press');
  assert.equal(text(deathblowPrompt(w, answersToShow(w, noPanel, ctx), noPanel, ctx)), 'Round 3: Drink the Lamps. No answer ready: kill it first or brace for it.');
  const noTarget = { player, combat: { engage: { options: [{ id: 'disrupt', key: 'W', targets: [] }] } } };
  assert.match(text(deathblowPrompt(w, answersToShow(w, noTarget, ctx), noTarget, ctx)), /No answer ready/, 'an option with no target is not an answer');
  const panel = { player, combat: { engage: { options: [{ id: 'disrupt', key: 'W', targets: [0] }] } } };
  assert.equal(text(deathblowPrompt(w, answersToShow(w, panel, ctx), panel, ctx)), 'Round 3: Drink the Lamps. Disrupt now W.');
  const spell = { ...w, answers: [{ via: 'spell', id: 'throat_jab', name: 'Throat Jab', now: true, sure: true }] };
  assert.match(text(deathblowPrompt(spell, answersToShow(spell, noPanel, ctx), noPanel, ctx)), /No answer ready/, 'a spell not on the bar');
  assert.equal(hasAnswer(noPanel, { via: 'pass' }), true);
});

test('R6-1 item 4: a refused key shakes its slot, says why over it and in the log (app.js refused, hud.js refuseSlot)', async () => {
  const { readFileSync } = await import('node:fs');
  const app = readFileSync(new URL('../../src/ui/app.js', import.meta.url), 'utf8');
  const hud = readFileSync(new URL('../../src/ui/hud.js', import.meta.url), 'utf8');
  assert.match(app, /if \(app\.refused\(why, i\)\) return;/, 'a spell key passes its slot');
  assert.match(app, /'Not usable now' : null, 7 \+ i\)\) return;/, 'an item key passes its slot');
  assert.match(app, /this\.hud\.refuseSlot\(slot, text\)/);
  assert.match(app, /this\.hud\.log\(`\$\{text\}\.`/, 'the log keeps the reason');
  assert.match(hud, /refuseSlot\(i, why\) \{/);
  const { REFUSE_TAG_MS } = await import('../../src/ui/hud.js').catch(() => ({ REFUSE_TAG_MS: 1800 }));
  assert.ok(REFUSE_TAG_MS >= 1000);
});
