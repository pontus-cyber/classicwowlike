// D207 follow-up (engine-api.md 17, draft): a saved run refers to content by id. When an id a run can hold is renamed or
// removed (qa/engine/content-ids.mjs: enemies, abilities, quests, uniques, the zone count), CONTENT.version must change, so
// R.deserialize refuses the old saves and the client clears them with a line. CONTENT.idHash records the ids the current
// version was written with: this test fails until a change of ids comes with a new version and the new hash.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../../src/content/index.js';
import { contentIdHash } from './content-ids.mjs';

const VERSION_OF_HASH = { '7835beda': 'm1-content-1' }; // each recorded hash and the version it belongs to (append, never edit)

test('content ids a run can hold: their hash is CONTENT.idHash, recorded with this CONTENT.version', () => {
  const now = contentIdHash(CONTENT);
  assert.equal(now, CONTENT.idHash, `the content ids changed (hash ${now}, recorded ${CONTENT.idHash}): bump CONTENT.version (src/content/index.js), set idHash to '${now}' and add it to VERSION_OF_HASH here`);
  assert.equal(VERSION_OF_HASH[now], CONTENT.version, `idHash ${now} belongs to version ${VERSION_OF_HASH[now] || '(none recorded)'}, CONTENT.version is ${CONTENT.version}: a new id set needs a new version`);
  const versions = Object.values(VERSION_OF_HASH);
  assert.equal(new Set(versions).size, versions.length, 'one version per id set');
});

test('the hash moves when an id is renamed or removed, or a zone is added, and not for text', () => {
  const base = contentIdHash(CONTENT);
  const without = (t) => { const o = { ...CONTENT[t] }; delete o[Object.keys(o)[0]]; return { ...CONTENT, [t]: o }; };
  for (const t of ['enemies', 'abilities', 'quests', 'uniques']) assert.notEqual(contentIdHash(without(t)), base, t);
  const k = Object.keys(CONTENT.enemies)[0];
  const renamed = { ...CONTENT.enemies }; renamed[`${k}_x`] = renamed[k]; delete renamed[k];
  assert.notEqual(contentIdHash({ ...CONTENT, enemies: renamed }), base);
  assert.notEqual(contentIdHash({ ...CONTENT, zones: [...CONTENT.zones, CONTENT.zones[0]] }), base);
  assert.equal(contentIdHash({ ...CONTENT, enemies: { ...CONTENT.enemies, [k]: { ...CONTENT.enemies[k], name: 'Another name' } } }), base);
});
