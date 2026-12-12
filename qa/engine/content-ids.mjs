// The content ids a saved run can hold (D207 follow-up, engine-api.md 17): enemy templates, abilities, quests and uniques
// by id, and the zones by their place. A run in storage refers to them; renaming or removing one breaks an old save, so
// CONTENT.version must change with them (old saves are then cleared). contentIdHash: a hash of the sorted id lists
// (hash32 of src/rng.js), recorded beside the version as CONTENT.idHash; qa/engine/s44 compares them.
import { hash32 } from '../../src/rng.js';

export const ID_TABLES = ['enemies', 'abilities', 'quests', 'uniques'];
export function contentIdHash(content) {
  const parts = ID_TABLES.map((t) => `${t}:${Object.keys(content[t] || {}).sort().join(',')}`);
  parts.push(`zones:${(content.zones || []).length}`);
  return hash32(parts.join('|')).toString(16).padStart(8, '0');
}
