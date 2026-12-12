// R7-1 (docs/feedback/2026-12-04-blind-demo-r7-skipper.md and 2026-12-11-blind-demo-r7-returning.md; docs/handoffs/ui-2026-12-11-r7-1.md),
// the UI's side in Node: the autoplay stop's key line (item 1), the quest givers' figures by role (item 7 and the returning
// player's "every giver is the same farmer"), and the wiring of the layout fixes (items 2-6, the map signs, the hub offer),
// which the browser checks (qa/browser/ui-regress.mjs part R7) measure on screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
const TXT = await import('../../src/ui/ui-text.js');
const F = await import('../../src/ui/art-figures.js');
const { CONTENT } = await import('../../src/content/index.js');
const src = (f) => readFileSync(new URL(`../../src/ui/${f}`, import.meta.url), 'utf8');

test('item 1: a walking stop names Space and Enter (the reward stop takes the biggest upgrade); an in-fight hold says to play it or press the button; the lines themselves are unchanged', () => {
  for (const k of ['walkSpecial', 'walkDim', 'walkHard', 'walkHp', 'walkEnd']) assert.deepEqual(TXT.holdKeyLine(k), { keys: ['Space', 'Enter'], text: 'lets autoplay play' }, k);
  assert.deepEqual(TXT.holdKeyLine('walkReward'), { keys: ['Space', 'Enter'], text: 'takes the biggest upgrade' });
  // Lead (R7-1 review): a Deathblow, a dungeon boss and the finale are the player's moments: no key gives them back
  for (const k of ['deathblow', 'boss', 'finale']) assert.deepEqual(TXT.holdKeyLine(k), { keys: [], text: 'Play it yourself, or press "Let autoplay play".' }, k);
  assert.equal(TXT.holdKeyLine('bell'), null, 'autoplay is off in the Bell\'s fight: no key gives it back');
  assert.equal(TXT.autoHoldLine('walkDim'), 'Autoplay stopped: the next place is in the Dimming. Your move.');
  const app = src('app.js');
  assert.match(app, /const hold = this\.autoHeld && this\.autoHeld\.walk \? this\.autoHeld : null;/, 'only a walking stop is released by a key');
  assert.match(app, /if \(hold && hold\.kind !== 'walkReward'\) \{ if \(!e\.repeat\) this\.resumeByKey\(\); return; \}/, 'Space goes on at a walking stop (after a hit skip and the loot window)');
  assert.match(app, /\(code === 'Enter' \|\| code === 'NumpadEnter'\) && hold/, 'Enter too');
  assert.match(app, /resumeByKey\(\) \{ quietTips\(\); this\.releaseHold\(\); \}/);
  assert.match(app, /h\('span\.ah-k\.hidden'\)/, 'the banner has its key line');
});

test('item 2: the class-select pose steps a fixed reach, not the last fight\'s strike (scene.js)', () => {
  assert.match(src('scene.js'), /\(posed \? SELECT_LUNGE : \(a\.lungeDist \|\| SELECT_LUNGE\)\)/);
});

test('items 3-6: the banner and toasts, the hold banner, the turn prompt, the control tips and the coach lines keep clear (wiring)', () => {
  const app = src('app.js'); const hud = src('hud.js'); const onb = src('onboarding.js'); const tt = src('tooltip.js');
  assert.match(app, /const bn = this\.bannerShown\(\) \?/, 'item 3: the toasts stay under a banner that fades out');
  assert.match(app, /document\.addEventListener\('animationend'/, 'item 3: the banner is placed again when a screen\'s panel settles');
  assert.match(app, /#nameplates \.np \.under > :not\(\.hidden\)/, 'item 4: the plate\'s row under its bar counts for the hold banner');
  assert.match(hud, /function fitTurn\(\)/, 'item 4: the turn prompt is no wider than the room right of the control row');
  assert.match(hud, /quietTips\(\); if \(ctx\.ui\.releaseHold\)/, 'item 5: "Let autoplay play" quiets the tips');
  assert.match(hud, /tip\(els\.auto, [\s\S]*?CTRL_TIP\);/, 'item 5: the Autoplay tip keeps clear of the action slots');
  assert.match(tt, /if \(realAt < quietAt\) \{ parked = \{ \.\.\.o, build, quiet: true \}; return; \}/);
  assert.match(onb, /'#prep \.pp-opt', '#prep \.pp-card'/, 'item 6: the camp\'s rows stay clear of a line');
  assert.match(onb, /'#meta \.mcard'/, 'item 6: the hall\'s cards stay clear of a line');
});

test('item 7 and the returning player: quest givers are drawn by role; zone 2 has its own; every role a distinct figure', () => {
  const looks = ['farmland', 'wetlands'].flatMap((t) => ['giver', 'cleric', 'warden'].map((r) => F.lanternNpcLook(t, r)));
  const keys = looks.map((l) => l.key);
  assert.equal(new Set(keys).size, keys.length, `distinct figures: ${keys.join(', ')}`);
  assert.notEqual(F.lanternNpcLook('wetlands', 'giver').hat.kind, F.lanternNpcLook('farmland', 'giver').hat.kind, 'the fens\' giver has its own hat');
  for (const l of looks) assert.ok(!JSON.stringify(l).toLowerCase().includes('#b8432f'), `${l.key}: no danger red`);
  assert.ok(F.figureLooks().filter((f) => f.group === 'NPCs').length >= 8, 'the line-up shows every giver');
});

test('the returning player: the giver\'s title picks its figure (looks.js giverRole), and the demo\'s priestess and harbour warden are not farmers', async () => {
  const { giverRole } = await import('../../src/ui/looks.js'); // pure: reads no document
  assert.equal(giverRole('Priestess Lorn'), 'cleric');
  assert.equal(giverRole('Harbourwarden Pell'), 'warden');
  assert.equal(giverRole('Wardkeeper Ilsa'), 'warden');
  assert.equal(giverRole('Brother Alden'), 'cleric');
  assert.equal(giverRole('Farmer Osric Dunne'), 'giver');
  assert.equal(giverRole(undefined), 'giver');
  const z12 = Object.values(CONTENT.quests).filter((q) => /^q_z[12]_/.test(q.id));
  const roles = new Set(z12.map((q) => giverRole(q.giver)));
  assert.deepEqual([...roles].sort(), ['cleric', 'giver', 'warden'], 'zones 1 and 2 use all three');
  assert.match(src('app.js'), /role: giverRole\(n\.giver\)/);
});

test('the returning player: the map\'s signs keep clear of the side panels; the hub offer\'s reward takes one row and its Swap list opens beside the panel', () => {
  assert.match(src('screens.js'), /querySelectorAll\('\.xside \.xpanel'\)/);
  assert.match(readFileSync(new URL('../../src/ui/style.css', import.meta.url), 'utf8'), /\.hubc \.hc-row \{ flex-wrap: wrap;/);
  assert.match(src('prep.js'), /h\('div\.hubc\.hc-pop'/, 'the Swap list opens beside the panel');
});
