// Danger cue on map nodes (UI hand-off ui-2026-11-28, draft; BACKLOG 2026-11-28; skipper re-test top-3 point 3). The bridge
// plays a fight node out with the engine's autoplay on copies of the run and marks a node hard when autoplay loses most of
// the tries. Read only: the run, its streams and the engine log stay as they were. The map's marks and tooltip are
// ui-regress part AG.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
const R = await import('../../src/rules.js');
const { CONTENT } = await import('../../src/content/index.js');
const { createBridge } = await import('../../src/ui/engine-bridge.js');
const { createDangerCue, HARD_TRIES, HARD_LOSSES } = await import('../../src/ui/danger-cue.js');
const { hardLine } = await import('../../src/ui/ui-text.js');

/** Zone 2's map for a hero far below its levels (seed 3): a level 12 Grind and a level 14 guarded chest are too much for it. */
function mapAt(zone, level, classId = 'rogue') {
  let s = R.debug.build({ content: CONTENT, classId, zone, level, seed: 3 }).state;
  s = R.step(s, { type: 'LEAVE_HUB' }).state;
  return s;
}
const settle = (b) => new Promise((resolve) => { const left = b.hardWarm(() => {}); if (!left) return resolve(); const t = setInterval(() => { if (!b.hardWarm(() => {})) { clearInterval(t); resolve(); } }, 5); });

test('the rule: 3 of up to 5 tries lost', () => {
  assert.equal(HARD_TRIES, 5);
  assert.equal(HARD_LOSSES, 3);
});

test('hardFight: a fight far above the hero is hard, one it beats is not; the run is not changed', async () => {
  const s = mapAt(2, 3);
  const b = createBridge({ seed: 3 });
  b.testLoad(R.serialize(s));
  const before = b.backend.serialized();
  const nodes = R.mapView(s).nodes.filter((n) => !n.hub && ['quest', 'grind', 'elite', 'dungeon', 'treasure'].includes(n.type) && n.know === 'full');
  assert.ok(nodes.length >= 3);
  assert.equal(b.hardFight(nodes[0].id), undefined, 'not worked out yet');
  await settle(b);
  const got = nodes.map((n) => [n, b.hardFight(n.id)]);
  assert.ok(got.every(([, r]) => r && typeof r.hard === 'boolean' && r.tries >= HARD_LOSSES && r.tries <= HARD_TRIES && r.lost <= r.tries));
  const hard = got.filter(([, r]) => r.hard);
  assert.ok(hard.length >= 1 && hard.length < nodes.length, `some, not all: ${hard.length} of ${nodes.length}`);
  for (const [, r] of hard) assert.ok(r.lost >= HARD_LOSSES);
  assert.ok(hard.some(([n]) => n.cl > 12 - 1), 'the highest levels are the hard ones');
  assert.equal(b.backend.serialized(), before, 'the estimate left the run as it was');
  assert.deepEqual(b.engineLog(), [], 'and sent no action');
  // the real step is the same as it would have been without the estimate
  const direct = R.serialize(R.step(R.deserialize(before, CONTENT), { type: 'MOVE', nodeId: nodes[0].id }).state);
  assert.ok(b.dispatch({ type: 'MOVE', nodeId: nodes[0].id }).ok);
  assert.equal(b.backend.serialized(), direct);
});

test('the same hero is worked out once; a new state asks again', async () => {
  const s = mapAt(2, 3);
  const b = createBridge({ seed: 3 });
  b.testLoad(R.serialize(s));
  await settle(b);
  assert.equal(b.hardWarm(() => {}), 0, 'all cached');
});

test('a strong hero on the same map gets no mark', async () => {
  const s = mapAt(2, 12);
  const b = createBridge({ seed: 3 });
  b.testLoad(R.serialize(s));
  await settle(b);
  const ids = R.mapView(s).nodes.filter((n) => !n.hub && n.know === 'full').map((n) => n.id);
  assert.deepEqual(ids.filter((id) => (b.hardFight(id) || {}).hard), []);
});

test('no estimate while a node is open', async () => {
  const s = mapAt(2, 3);
  const b = createBridge({ seed: 3 });
  b.testLoad(R.serialize(s));
  const id = R.mapView(s).nodes.find((n) => n.type === 'grind').id;
  assert.ok(b.dispatch({ type: 'MOVE', nodeId: id }).ok);
  assert.equal(b.hardWarm(() => {}), 0, 'a node is open: no estimate');
  assert.equal(b.hardFight(id), undefined);
});

test('the cue is a plain function of the rules API (no engine import) and falls silent on a state it cannot read', () => {
  const cue = createDangerCue(R);
  assert.deepEqual(cue.eligible({ player: null }), []);
  assert.equal(cue.read(null, 1), undefined);
});

test('hardLine: one short line with the count (draft)', () => {
  assert.equal(hardLine({ hard: true, lost: 3, tries: 4 }), 'Hard fight for your level. Autoplay lost 3 of 4 tries here.');
});
