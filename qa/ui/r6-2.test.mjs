// R6-2 (docs/handoffs/design-2026-12-03-r6.md 2.6, D201; lines draft), the UI's side in Node: the rotation's tooltip lines,
// the Thawfire chip, Finer Training's Mage line with the base Thawfire, and a DoT's whole bleed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { rotationLine, thawChip, lessonLine } = await import('../../src/ui/ui-text.js');

test('R6-2: the rotation\'s tooltip lines and the chip (draft)', () => {
  const r = { cd: 3, thaw: 0.25, chill: 2, chillPct: 0.2 };
  assert.equal(rotationLine('ember_bolt', r), 'Rekindles in 3 rounds. +25 % on a Chilled or Frozen target (Thawfire).');
  assert.equal(rotationLine('frost_lance', r), 'Chills for 2 rounds: it deals 20 % less, and your next Ember Bolt on it deals +25 %.');
  assert.equal(rotationLine('keen_shot', r), 'Reloads in 3 rounds.');
  assert.equal(rotationLine('keen_shot', { ...r, cd: 0 }), null, 'a cooldown turned off says nothing');
  assert.equal(rotationLine('ember_bolt', { ...r, cd: 0 }), '+25 % on a Chilled or Frozen target (Thawfire).');
  assert.equal(rotationLine('gutting_jab', r), null);
  assert.equal(thawChip(0.25), '+25 %');
  const H = { lessons: { mage: { name: 'Thawfire', spellName: 'Ember Bolt' } }, lesson: { thaw: 0.5, thawBase: 0.25 } };
  assert.equal(lessonLine('mage', H), 'Thawfire: Ember Bolt on a chilled or frozen target deals 50 % more instead of 25 % and ends the chill or the freeze.');
  assert.equal(lessonLine('mage', { ...H, lesson: { thaw: 0.5, thawBase: null } }), 'Thawfire: Ember Bolt on a chilled or frozen target deals 50 % more and ends the chill or the freeze.');
});

test('R6-2: the bridge draws the lines and the chip only with the rotation; a DoT says its whole bleed', () => {
  const b = readFileSync(new URL('../../src/ui/engine-bridge.js', import.meta.url), 'utf8');
  const hud = readFileSync(new URL('../../src/ui/hud.js', import.meta.url), 'utf8');
  assert.match(b, /if \(R\.rotationDemo\(s\)\) \{ const rl = TXT\.rotationLine\(id,/);
  assert.match(b, /damage per round for \$\{a\.rounds\} rounds \(\$\{a\.perTick \* a\.rounds\} in all\)\./);
  assert.match(b, /thaw: R\.rotationDemo\(s\) \|\|/);
  assert.match(hud, /id === 'ember_bolt'/);
  assert.match(hud, /x\.id === 'CHILLED' \|\| x\.id === 'FROZEN'/);
});
