// Demo blind round 3 (BACKLOG 'Demo blind round 3' R3-1, R3-2; docs/specs/demo.md 1.2b, 3.3, draft): the pure text parts in
// Node. The start camp's "Since last run" line (ui-text sinceLastLine), the summary's welcome label with its part
// (welcomeLabel), and the retired zone line ("The zone matches your level, ...") gone from every UI source.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
const T = await import('../../src/ui/ui-text.js');
const UI = join(dirname(fileURLToPath(import.meta.url)), '../../src/ui');

test('R3-2: "Since last run" names the levels, the health and the new spells; nothing changed or no last run: no line', () => {
  assert.equal(T.sinceLastLine({ levels: 1, maxHp: 67, spells: ['Mark Prey'] }), 'Since last run: +1 level, +67 health, new spell Mark Prey');
  assert.equal(T.sinceLastLine({ levels: 2, maxHp: 120, spells: ['Mark Prey', 'Mend Companion'] }), 'Since last run: +2 levels, +120 health, new spells Mark Prey and Mend Companion');
  assert.equal(T.sinceLastLine({ levels: 0, maxHp: 8, spells: [] }), 'Since last run: +8 health');
  assert.equal(T.sinceLastLine({ levels: 0, maxHp: 0, spells: [] }), null);
  assert.equal(T.sinceLastLine(null), null);
  assert.equal(T.sinceLastLine(undefined), null);
});

test('R3-1: the welcome label carries its part in the demo, and stays as content has it otherwise', () => {
  assert.equal(T.welcomeLabel('First-run welcome', { part: 2, of: 3, amount: 20 }), 'Welcome bonus, part 2 of 3'); // R4-4: not "First-run welcome" on a later run
  assert.equal(T.welcomeLabel('First-run welcome', null), 'First-run welcome');
  assert.equal(T.welcomeLabel('First-run welcome', { part: 1, of: 1, amount: 60 }), 'First-run welcome');
});

test('R3-2: the zone line is gone from the hub, the map header and the zone tooltip', () => {
  assert.equal(T.ZONE_MATCH_LINE, undefined);
  for (const f of readdirSync(UI).filter((x) => x.endsWith('.js'))) {
    const src = readFileSync(join(UI, f), 'utf8');
    assert.ok(!src.includes('ZONE_MATCH_LINE'), `${f} still reads ZONE_MATCH_LINE`);
    assert.ok(!/The zone matches your level/.test(src), `${f} still has the zone line`);
  }
});
