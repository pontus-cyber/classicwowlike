// R7 phase 1 engine items (docs/handoffs/design-2026-12-12-r7.md, D209, draft), the engine engineer's UI lines in Node: R7-4d, the toast of
// a level-up that put its new spells where autoplay plays them; R7-4c, the lead's tag, log line and recap part. Later items
// add their checks here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
const T = await import('../../src/ui/ui-text.js');

test('R7-4d: the bar toast names each new spell\'s key; the bridge sends it for the level-up\'s `bar` event only', () => {
  assert.equal(T.barMovedLine([{ name: 'Rime Burst', key: 2 }]), 'Rime Burst is on key 2. Your other keys moved one place.');
  assert.equal(T.barMovedLine([{ name: 'Shadowstep Strike', key: 1 }, { name: 'Throat Jab', key: 4 }]), 'Shadowstep Strike is on key 1 and Throat Jab on key 4. Your other keys moved along.');
  assert.equal(T.barMovedLine([]), '');
  const src = readFileSync(new URL('../../src/ui/engine-bridge.js', import.meta.url), 'utf8');
  assert.match(src, /case 'bar': if \(e\.by === 'level'\) \{ const text = TXT\.barMovedLine\(/);
});

test('R7-4c: the lead\'s tag and tooltip, its log line, the recap\'s part; the bridge and the hud read the engine\'s `lead`', () => {
  assert.deepEqual(T.TAG_TIPS.lead, { name: 'Lead', text: 'The one to watch: its big move is on its track. Stop it, or take it.' });
  assert.equal(T.LEAD_STOPPED, 'Lead stopped: better loot.');
  assert.equal(T.recapLine({ rounds: 3, taken: 12, stopped: 1, lead: true, casts: [] }), 'Won in 3 rounds · took 12 damage · 1 wind-up stopped · Lead stopped: better loot.');
  assert.equal(T.recapLine({ rounds: 3, taken: 12, stopped: 0, casts: [] }), 'Won in 3 rounds · took 12 damage');
  const bridge = readFileSync(new URL('../../src/ui/engine-bridge.js', import.meta.url), 'utf8');
  assert.match(bridge, /firstMeet: !!e\.firstMeet, lead: !!e\.lead,/);
  assert.match(bridge, /case 'leadStopped': out\.push\(\{ t: 'msg', text: TXT\.LEAD_STOPPED/);
  const hud = readFileSync(new URL('../../src/ui/hud.js', import.meta.url), 'utf8');
  assert.match(hud, /tagTip\(el\.dataset\.lead === '1' \? 'lead' : 'newMeet'\)/);
  const app = readFileSync(new URL('../../src/ui/app.js', import.meta.url), 'utf8');
  assert.match(app, /if \(e\.t === 'leadStopped'\) t\.lead = true;/);
});

test('R7-5d: the reward autoplay took is named with what it does; the bridge adds it to a demo AUTO_WALK step', () => {
  assert.equal(T.tookLine('Fenreed Gloves', T.deltaWords({ dmg: 0.031, hp: 0 })), 'Took Fenreed Gloves: +3 % damage.');
  assert.equal(T.tookLine('Fenreed Gloves', ''), 'Took Fenreed Gloves.');
  const bridge = readFileSync(new URL('../../src/ui/engine-bridge.js', import.meta.url), 'utf8');
  assert.match(bridge, /took = TXT\.tookLine\(it\.name, TXT\.deltaWords\(d\)\)/);
});
