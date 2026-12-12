// R7 phase 1 engine items (docs/handoffs/design-2026-12-12-r7.md, D209, draft), the engine engineer's UI lines in Node: R7-4d, the toast of
// a level-up that put its new spells where autoplay plays them. Later items add their checks here.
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
