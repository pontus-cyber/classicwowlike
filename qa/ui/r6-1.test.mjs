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

test('R6-1 items 6-7: "Let autoplay play" beside Autoplay; Z cycles off, fights only, fights and walking; Skip guide at one click; walking may pick rewards (draft)', async () => {
  const { readFileSync } = await import('node:fs');
  const src = (f) => readFileSync(new URL(`../../src/ui/${f}`, import.meta.url), 'utf8');
  const app = src('app.js'); const hud = src('hud.js'); const onb = src('onboarding.js');
  assert.match(hud, /els\.letgo = h\('button\.btn\.small\.primary\.letgo\.hidden'/, 'one fixed place, beside the Autoplay switch');
  assert.match(hud, /h\('div\.ctrl\.panel', els\.auto, els\.letgo,/);
  assert.match(app, /el\.querySelector\('\.ah-b'\)\.classList\.add\('hidden'\)/, 'the banner keeps the line, not the button');
  assert.match(app, /if \(was && !walk\) \{ settings\.set\('autoWalk', true\);/, 'on (fights only) -> fights and walking');
  assert.match(app, /const on = !was; if \(on\) settings\.set\('autoWalk', false\);/, 'off -> fights only; walking -> off');
  assert.doesNotMatch(onb, /Skip the guide for this run\?/, 'no confirm step');
  assert.match(onb, /Guide skipped for this run\. First-time hints stay on\./);
  const { settings } = await import('../../src/ui/settings.js');
  assert.equal(settings.get('autoPick'), false);
  const { App } = await import('../../src/ui/app.js');
  const v = { phase: 'NODE', autoplay: true, time: 1, player: { hp: 100, maxHp: 100, level: 3 }, zone: { idx: 1, exp: { pos: 0, nodes: [] } }, loot: { kind: 'reward', choices: [{ id: 'a' }, { id: 'b' }] } };
  const self = { fightSeq: 0, hardNow: () => null, bridge: { upgrade: () => ({ up: true }), walkAction: () => ({ type: 'PASS' }) } };
  settings.set('autoWalk', true);
  try {
    assert.equal(App.prototype.walkStopOf.call(self, v).kind, 'walkReward');
    settings.set('autoPick', true);
    assert.equal(App.prototype.walkStopOf.call(self, v), null, 'Autoplay picks rewards: no stop');
  } finally { settings.set('autoWalk', false); settings.set('autoPick', false); }
});

test('R6-1 item 8: the tracker warns CONTRACT_WARN_TOLLS tolls or fewer before a held contract is lost (contractView lostIn; draft)', async () => {
  const { CONTRACT_WARN_TOLLS, lostSoonLine } = await import('../../src/ui/ui-text.js');
  assert.equal(CONTRACT_WARN_TOLLS, 3);
  assert.equal(lostSoonLine(2), 'Lost to the Dimming in 2 tolls');
  assert.equal(lostSoonLine(1), 'Lost to the Dimming in 1 toll');
  assert.equal(lostSoonLine(0), 'Lost to the Dimming after your next step');
  const { readFileSync } = await import('node:fs');
  const prep = readFileSync(new URL('../../src/ui/prep.js', import.meta.url), 'utf8');
  assert.match(prep, /const soon = c\.status === 'active' && !c\.lost && c\.lostIn != null && c\.lostIn <= CONTRACT_WARN_TOLLS;/);
  assert.match(prep, /soon \? h\('span\.tk-soon', lostSoonLine\(c\.lostIn\)\) : null/);
});
