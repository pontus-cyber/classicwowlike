// R7-2 (blind round 7, draft), the UI's side in Node: item 1, a freeze the hero's own Thawfire can end is a soft stop on the
// tracks ("If not thawed") and the prompt names the safe spell; item 4, the rescue's "kept for later" line; item 7, Z turns
// Autoplay off and on in its last mode, Shift+Z or the switch's menu changes the mode. Later items add their checks here.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
const { windupState, softPending, SOFT_TAG, SOFT_WORDS, thawLine } = await import('../../src/ui/tracks.js');
const T = await import('../../src/ui/ui-text.js');

test('R7-2 item 1: a FROZEN cancel with `thaw` is a soft answer ("If not thawed"), never a plain stop; without it, as before', () => {
  const x = { windup: true, deathblow: true, turn: 2, round: 3, now: false };
  const soft = windupState({ ccImmune: false }, x, { by: 'FROZEN', stagger: true, breaks: false, thaw: 'ember_bolt' }, null);
  assert.deepEqual({ kind: soft.kind, soft: soft.soft, thaw: soft.thaw }, { kind: 'answered', soft: true, thaw: 'ember_bolt' });
  const v = { combat: { windups: [{ u: 0, turn: 2, answers: [] }] } };
  assert.equal(softPending(v, { idx: 0 }, x, soft), 'thaw');
  assert.equal(SOFT_TAG.thaw, 'If not thawed');
  assert.equal(SOFT_WORDS.thaw, 'stopped if not thawed');
  assert.equal(thawLine('Ember Bolt', 'Deathblow', 3), 'Frozen: stopped if not thawed. Ember Bolt on it ends the freeze (Thawfire), and then the Deathblow lands in round 3.');
  const hard = windupState({ ccImmune: false }, x, { by: 'FROZEN', stagger: true, breaks: false }, null);
  assert.equal(hard.soft, false);
  assert.equal(softPending(v, { idx: 0 }, x, hard), null, 'a freeze nothing can undo is a stop');
  assert.equal(softPending(v, { idx: 0 }, { ...x, now: true }, soft), null, 'cancelled now: no longer pending');
});

test('R7-2 item 1: the bar marks a thawing spell and the prompt names the safe one (hud.js reads the engine\'s `thaws`)', async () => {
  assert.equal(T.THAW_TAG, 'Ends freeze');
  assert.equal(T.thawWarn({ deathblow: true, round: 3 }), 'It ends the freeze: the Deathblow in round 3 would land.');
  assert.equal(T.thawPrompt({ what: 'Deathblow', round: 3, key: '[2]', spell: 'Ember Bolt', other: ['[3]', ' Frost Lance'] }).join(''),
    'Frozen: its Deathblow in round 3 stays stopped unless you thaw it. [2] Ember Bolt would thaw it; [3] Frost Lance keeps the freeze.');
  const { readFileSync } = await import('node:fs');
  const hud = readFileSync(new URL('../../src/ui/hud.js', import.meta.url), 'utf8');
  assert.match(hud, /const thawW = fight && ok && s && s\.thaws \? s\.thaws\.find\(\(q\) => q\.u === tgtNow\) \|\| null : null;/);
  assert.match(hud, /const w = fight && ok && s && !thawW \? s\.window : null;/, 'no window chip or window prompt on a thawing spell');
  assert.match(hud, /else if \(thw\) \{ k = 'Frozen';/);
});

test('R7-2 item 4: the rescue banner says which charges were kept for later', () => {
  assert.equal(T.rescueKeptLine(['ember']), 'Your Ember of Return is kept for later: the guide rescued you first.');
  assert.equal(T.rescueKeptLine([]), '');
  assert.match(T.rescueKeptLine(['ember', 'ember']), /^Your 2 Embers of Return are kept for later/);
});

test('R7-2 item 7: Z turns Autoplay off and on in its last mode; Shift+Z changes the mode (keeps it off when off); the menu sets off, fights only or fights and walking', async () => {
  const { settings } = await import('../../src/ui/settings.js');
  const { readFileSync } = await import('node:fs');
  const app = readFileSync(new URL('../../src/ui/app.js', import.meta.url), 'utf8');
  assert.match(app, /KeyZ: \(\) => \(e\.shiftKey \? this\.ui\.setAutoMode\('next'\) : this\.ui\.toggleAuto\(\)\)/);
  // the ui object's two actions, run against a fake app: act(fn) runs fn now and returns its action
  const toasts = []; let view = { autoplay: false };
  const fake = { bridge: { get view() { return view; } }, toast: (t) => toasts.push(t), act: (f) => f() };
  // the ui object is built in App's constructor: its two functions are read from the source and run against the fake app
  const body = (name) => { const m = app.match(new RegExp(`${name}: \\(([a-z]*)\\) => app\\.act\\(\\(\\) => \\{([\\s\\S]*?)\\n      \\}\\),`)); assert.ok(m, name); return new Function('app', 'settings', 'AUTO_MODE', 'AUTO_OFF', 'autoModeOffToast', m[1] || 'unused', m[2]); };
  const toggle = (...a) => body('toggleAuto')(fake, settings, T.AUTO_MODE, T.AUTO_OFF, T.autoModeOffToast, ...a);
  const mode = (m) => body('setAutoMode')(fake, settings, T.AUTO_MODE, T.AUTO_OFF, T.autoModeOffToast, m);
  settings.set('autoWalk', true);
  let a = toggle();
  assert.deepEqual(a, { type: 'SET_AUTOPLAY', on: true }); assert.equal(toasts.pop(), 'Autoplay: fights and walking', 'on again in its last mode');
  view = { autoplay: true };
  a = toggle();
  assert.deepEqual(a, { type: 'SET_AUTOPLAY', on: false }); assert.equal(toasts.pop(), 'Autoplay off'); assert.equal(settings.get('autoWalk'), true, 'off keeps the mode');
  view = { autoplay: false };
  assert.equal(mode('next'), null, 'Shift+Z while off: the mode changes, Autoplay stays off');
  assert.equal(settings.get('autoWalk'), false); assert.match(toasts.pop(), /Autoplay mode: fights only\. It is off: Z turns it on\./);
  assert.deepEqual(mode('walk'), { type: 'SET_AUTOPLAY', on: true }, 'a mode picked in the menu turns it on'); assert.equal(toasts.pop(), 'Autoplay: fights and walking');
  view = { autoplay: true };
  assert.equal(mode('next'), null); assert.equal(settings.get('autoWalk'), false); assert.equal(toasts.pop(), 'Autoplay: fights only');
  assert.deepEqual(mode('off'), { type: 'SET_AUTOPLAY', on: false });
  settings.set('autoWalk', false);
  const hud = readFileSync(new URL('../../src/ui/hud.js', import.meta.url), 'utf8');
  assert.match(hud, /h\('span\.amenu'/, 'the switch\'s ▾');
  assert.match(hud, /\['off', 'fights', 'walk'\]\.map/, 'the menu\'s three items');
  assert.deepEqual([T.AUTO_MENU.off, T.AUTO_MENU.fights, T.AUTO_MENU.walk], ['Off', 'Fights only', 'Fights and walking']);
});

test('R7-2 items 6, 8, 11: zone 1\'s goal lines, the quest log\'s lines, and the story sentence only where the story pays', async () => {
  const D = await import('../../src/ui/demo.js');
  assert.equal(D.fill('goalQuests', { need: 3, done: 1, next: 'Greywater Fens' }), 'Zone goal: 3 quests here (1 of 3 done), then a Road to Greywater Fens.');
  assert.equal(D.fill('goalDone', { next: 'Greywater Fens' }), 'Zone goal done: take a Road to Greywater Fens.');
  assert.equal(D.fill('goalQuestsGate', { need: 3, done: 0, elite: 'Gorrak the Fieldbreaker' }), 'Zone goal: 3 quests here (0 of 3 done), and Gorrak the Fieldbreaker.');
  assert.doesNotMatch(D.fill('goalQuestsGate', { need: 3, done: 0, elite: 'Gorrak' }), /\bRoads?\b/, 'no Road before the Roads open (R6-4)');
  assert.doesNotMatch(D.DEMO_TEXT.goalGate, /\bRoads?\b/);
  assert.equal(T.QUEST_LOG.storyLine(1, 3, false), 'Zone story: 3 quests here give a rare reward. Done: 1 of 3.');
  assert.equal(T.QUEST_LOG.storyLine(3, 3, true), 'Zone story told: 3 quests done here, and its rare reward was yours.');
  const { readFileSync } = await import('node:fs');
  const scr = readFileSync(new URL('../../src/ui/screens.js', import.meta.url), 'utf8');
  assert.match(scr, /\$\{r\.story === false \? '' : /, 'the quest tooltip drops the story sentence where it does not pay');
  assert.match(scr, /demoProgress\(v, ctx\) \|\| zoneGoalChip\(v, ctx\)/, 'the map header: zone 2\'s chip, else the zone goal');
  const win = readFileSync(new URL('../../src/ui/windows.js', import.meta.url), 'utf8');
  assert.match(win, /if \(z\.story\) box\.appendChild/, 'the quest log promises the story only where it pays');
  assert.doesNotMatch(win, /'\.cl-row'/, 'the quest rows are not contract rows (ui-regress M-track counts .cl-row)');
});

test('R7-2 item 2: the Disrupt card says why it is no freeze, in one line of at most 8 words (ENGAGE_LINE_WORDS)', () => {
  assert.equal(T.ENGAGE_DEMO.disrupt, 'Immune to control: a trap stops its wind-up.');
  assert.ok((T.ENGAGE_DEMO.disrupt.match(/[A-Za-z0-9+][\w'%+-]*/g) || []).length <= 8);
});

test('R7-2 item 10: "Walk there" stays reachable: the hover timer never redraws a pinned path, the way into the tag keeps it, the button pins it', async () => {
  const { readFileSync } = await import('node:fs');
  const scr = readFileSync(new URL('../../src/ui/screens.js', import.meta.url), 'utf8');
  assert.match(scr, /if \(el\.isConnected && !pathShown\.pinned\) showPath\(n\.id, false\);/, 'no unpinned redraw over a pinned path');
  assert.match(scr, /e\.relatedTarget\.closest\('\.xpathtag'\)/, 'moving into the tag keeps the path');
  assert.match(scr, /walkBtn\.addEventListener\('pointerenter', \(\) => \{ if \(pathShown\.id === id\) pathShown\.pinned = true; \}\);/);
});

test('R7-2 item 12: Unaware, New and the rank tags have tooltips; Ward, Guards and Signal tags show the role\'s tooltip', async () => {
  for (const k of ['unaware', 'newMeet', 'elite', 'rare', 'boss']) assert.ok(T.TAG_TIPS[k] && T.TAG_TIPS[k].name && T.TAG_TIPS[k].text, k);
  const { readFileSync } = await import('node:fs');
  const hud = readFileSync(new URL('../../src/ui/hud.js', import.meta.url), 'utf8');
  const trk = readFileSync(new URL('../../src/ui/tracks.js', import.meta.url), 'utf8');
  assert.match(hud, /tip\(el\.querySelector\('\.zz'\), \(\) => tagTip\('unaware'\)\);/);
  assert.match(hud, /tip\(el\.querySelector\('\.newtag'\), \(\) => tagTip\(el\.dataset\.lead === '1' \? 'lead' : 'newMeet'\)\);/); // R7-4c: the lead's tag
  assert.match(hud, /tip\(h\('span\.rank-tag\.rare', 'Rare'\), \(\) => tagTip\('rare'\)\)/);
  assert.match(trk, /roleTipOf\(h\('span\.rtag\.ward', 'Ward'\)\)/);
  assert.match(trk, /roleTipOf\(h\('span\.rtag\.ward', `Guards /);
});
