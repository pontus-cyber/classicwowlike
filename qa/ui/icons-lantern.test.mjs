// Art overhaul A1 (docs/specs/art-overhaul.md; docs/art/style-guide.md 7; D184, draft): every icon the demo can show has a
// Lantern Gouache design. The check walks the content and the UI: every class spell and basic attack, talent, status,
// enemy action (archetype actions, script actions, ability templates), role, engage option, control mark, consumable,
// camp supply, item slot, gear kind of every item name and unique, quest objective, contract kind, node type, Hall entry,
// boon, pet, the HUD's buttons, and every literal icon call in src/ui; each must resolve to a key of
// art-icons-lantern.js whose glyph exists. It also holds the R1 rule in the set's data (madder only on the danger keys,
// violet only on the Dimming's) and that icons.js reaches every icon function the UI imports. The drawing itself runs in
// the browser (docs/art/overhaul/a1/sheet.mjs draws every key at 48 and 24 px and fails on any error).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
const C = await import('../../src/constants.js');
const { CONTENT } = await import('../../src/content/index.js');
const L = await import('../../src/ui/art-icons-lantern.js');
const I = await import('../../src/ui/icons.js');
const A = await import('../../src/ui/art-icons.js');
const T = await import('../../src/ui/ui-text.js');

const UI = fileURLToPath(new URL('../../src/ui/', import.meta.url));
const src = (f) => readFileSync(UI + f, 'utf8');
const KEYS = L.LANTERN_ICONS;
/** Keys that do not resolve to a designed icon: no spec, or a spec whose glyph is not drawn. */
const missing = (keys) => keys.filter((k) => !k || !KEYS[k] || !L.LANTERN_GLYPHS.includes(KEYS[k].g));

test('A1: every key of the set draws an existing glyph on a known ground', () => {
  const grounds = new Set(['phys', 'fire', 'frost', 'arcane', 'shadow', 'nature', 'heal', 'poison', 'earth', 'gold', 'danger', 'dimming', 'rust', 'water', 'dusk', 'umber', 'paper', 'slot']);
  const bad = Object.entries(KEYS).filter(([, s]) => !L.LANTERN_GLYPHS.includes(s.g) || !grounds.has(s.ground)).map(([k]) => k);
  assert.deepEqual(bad, []);
  assert.ok(Object.keys(KEYS).length > 300, 'the whole set is there');
});

test('A1: every class spell and basic attack of the three classes has its own icon', () => {
  const ids = Object.keys(C.SPELL);
  assert.deepEqual(missing(ids.map((id) => `spell:${id}`)), []);
  assert.deepEqual(missing(C.CLASS_IDS.map((c) => L.basicKey(c))), []);
  assert.deepEqual(C.CLASS_IDS.map((c) => L.basicKey(c).slice(6)), C.CLASS_IDS.map((c) => C.CLASS[c].basic.id), 'the basic attack ids');
  // "special designed icons" (D184): no two spells share a glyph
  const byGlyph = new Map();
  for (const id of ids) { const g = KEYS[`spell:${id}`].g; byGlyph.set(g, [...(byGlyph.get(g) || []), id]); }
  assert.deepEqual([...byGlyph.values()].filter((l) => l.length > 1), [], 'each spell its own design');
});

test('A1: every talent of the three classes has an icon; a talent that teaches a spell shows that spell', () => {
  assert.deepEqual(missing(Object.keys(C.TALENT).map((id) => `talent:${id}`)), []);
  for (const t of Object.values(C.TALENT)) if (t.spell) assert.equal(KEYS[`talent:${t.id}`].g, KEYS[`spell:${t.spell}`].g, t.id);
  // within one tree no two talents look alike
  const trees = new Map();
  for (const t of Object.values(C.TALENT)) { const k = `${t.cls}${t.tree}`; trees.set(k, [...(trees.get(k) || []), KEYS[`talent:${t.id}`].g]); }
  for (const [tree, gs] of trees) assert.equal(new Set(gs).size, gs.length, `tree ${tree}: ${gs.join(', ')}`);
});

test('A1: every status, buff and debuff the UI knows has an icon; buffs ring in lantern, debuffs in dusk', () => {
  const ids = new Set([...Object.keys(T.STATUS_INFO), ...C.DEBUFFS]);
  for (const m of src('art-icons.js').matchAll(/\b([A-Z][A-Z_]{2,}): \['/g)) ids.add(m[1]); // today's STATUS_ICON table
  assert.deepEqual(missing([...ids].map((id) => `status:${id}`)), []);
  for (const id of ids) {
    const info = T.STATUS_INFO[id]; if (!info) continue;
    const bad = info.debuff || info.v2Debuff;
    assert.equal(KEYS[`status:${id}`].ring, bad ? 'debuff' : 'buff', `${id}: ring`);
  }
});

test('A1: every enemy action resolves to a designed intent icon (archetypes, script actions, ability templates, every school)', () => {
  const acts = [];
  for (const a of Object.values(C.ARCHETYPE)) for (const x of a.actions) acts.push(x);
  for (const x of Object.values(C.SCRIPT_ACTION)) acts.push(x);
  for (const x of Object.values(C.ABILITY_TEMPLATE)) acts.push(x);
  for (const ab of Object.values(CONTENT.abilities)) acts.push({ ...C.ABILITY_TEMPLATE[ab.template], id: ab.id });
  for (const school of ['phys', 'magic', 'fire', 'frost', 'arcane', 'shadow', 'nature']) { acts.push({ kind: 'hit', school }); acts.push({ kind: 'hit', school, cast: true }); }
  acts.push({ id: 'unaware' }, { id: 'none' }, null);
  const keys = acts.map((x) => L.intentKey(x));
  assert.deepEqual(missing(keys), []);
  assert.equal(L.intentKey({ kind: 'hit', school: 'phys', heavy: true }), 'intent:heavy');
  assert.equal(L.intentKey({ kind: 'hit', school: 'magic', cast: true }), 'intent:cast-arcane');
  assert.equal(L.intentKey({ id: 'bite', kind: 'hit', school: 'phys' }), 'intent:bite');
});

test('A1: roles, engage options and control marks', () => {
  assert.deepEqual(missing(Object.keys(C.ARCHETYPE).map((a) => `role:${a}`)), []);
  assert.deepEqual(missing(['role:unknown']), []);
  assert.deepEqual(missing(Object.keys(C.ENGAGE_OPTION).map((id) => `engage:${id}`)), []);
  assert.deepEqual(missing(['TRAP', 'INTERRUPT', 'PREVIEW', 'STUN', 'FROZEN', 'HEXED', 'SAPPED'].map(L.controlKey)), []);
  assert.deepEqual(missing(['mark:windup', 'mark:deathblow', 'mark:lethal']), []);
});

test('A1: items: every slot, the gear kind of every item name and unique, quality frames, consumables, junk', () => {
  assert.deepEqual(missing(C.SLOT_IDS.map((s) => `slot:${s}`)), []);
  const items = [];
  for (const band of CONTENT.itemNames) for (const [slot, v] of Object.entries(band)) for (const name of Array.isArray(v) ? v : Object.values(v).flat()) items.push({ kind: 'gear', slot, name });
  for (const u of Object.values(CONTENT.uniques)) items.push({ kind: 'gear', slot: u.slot, name: u.name });
  for (const cls of C.CLASS_IDS) for (const slot of ['weapon', 'offhand']) items.push({ kind: 'gear', slot, name: 'Plain', gearKind: { weapon: { rogue: 'dagger', mage: 'staff', hunter: 'bow' }, offhand: { rogue: 'dagger', mage: 'tome', hunter: 'quiver' } }[slot][cls] });
  const bad = items.filter((it) => missing([L.itemKey(it)]).length).map((it) => `${it.slot}: ${it.name}`);
  assert.deepEqual(bad, []);
  assert.deepEqual(missing(Object.keys(C.CONSUMABLE).map((id) => L.itemKey({ kind: 'consumable', id }))), []);
  assert.deepEqual(missing([L.itemKey({ kind: 'junk' })]), []);
  assert.deepEqual(Object.keys(L.LI.frame), ['junk', 'common', 'uncommon', 'rare', 'epic'], 'a frame per rarity');
  assert.deepEqual(Object.values(L.LI.frame).map((f) => f[1]), [0, 0, 1, 2, 4], 'corner notches (style guide 7.4)');
  // a few kinds by name (the Lantern set tells an orb from a tome and a wand from a staff)
  const k = (slot, name) => L.gearKindOf({ kind: 'gear', slot, name });
  assert.deepEqual([k('weapon', 'Hazel Wand'), k('weapon', 'Willow Staff'), k('weapon', 'Fen Cutlass'), k('weapon', 'Skinning Blade'), k('offhand', 'Lantern Orb'), k('offhand', 'Millbrook Tome'), k('offhand', 'Sickle Blade'), k('offhand', "Thresher's Dirk")],
    ['wand', 'staff', 'cutlass', 'dagger', 'orb', 'tome', 'sickle', 'offdagger']);
});

test('A1: camp supplies, currencies and points, quests, contracts, map places, boons, pets, Hall entries', () => {
  assert.deepEqual(missing(C.PREP_OPTION_IDS.map((id) => `supply:${id}`)), []);
  assert.deepEqual(missing(['cur:gold', 'cur:silver', 'cur:copper', 'cur:legacy', 'cur:camp', 'cur:talent', 'cur:toll', 'cur:xp']), []);
  assert.deepEqual(missing(I.CSS_ICONS.map(([, key]) => key)), [], 'the icons drawn through CSS');
  const objectives = new Set(Object.values(CONTENT.quests).map((q) => q.objective || 'slay'));
  assert.deepEqual(missing([...objectives].map((o) => `quest:${o}`)), []);
  assert.deepEqual(missing([...C.CONTRACT_KINDS, 'other'].map((k) => `contract:${k}`)), []);
  assert.deepEqual(missing([...Object.keys(C.NODE_TYPE), ...Object.keys(A.NODE_COLORS), 'camp_grind'].map((t) => `node:${t}`)), []);
  assert.deepEqual(missing(C.BOON_IDS.map((b) => `boon:${b}`)), []);
  assert.deepEqual(missing(Object.keys(C.PET).map((p) => `pet:${p}`)), []);
  // a Hall entry shows its spell (Lost Techniques) or its own icon
  const hall = Object.values(C.META).filter((m) => !m.spell && !m.passive).map((m) => `hall:${m.id}`);
  assert.deepEqual(missing(hall), []);
  assert.deepEqual(missing(Object.values(C.META).filter((m) => m.spell).map((m) => `spell:${m.spell}`)), []);
});

test('A1: the UI walk: every icon call in src/ui reaches a Lantern design', () => {
  const files = readdirSync(UI).filter((f) => f.endsWith('.js') && !/^art-|^mock-|^icons\.js$/.test(f));
  const bad = [];
  for (const f of files) {
    const code = src(f);
    assert.ok(!/from '\.\/art-icons\.js'/.test(code), `${f} takes its icons from icons.js, not art-icons.js`);
    for (const m of code.matchAll(/\b(?:icon|svcCard)\(\s*'(\w+)',\s*(?:'(\w+)'|(null))/g)) if (!L.rawKey(m[1], m[2] || 'null') || missing([L.rawKey(m[1], m[2] || 'null')]).length) bad.push(`${f}: ${m[0]}`);
    for (const m of code.matchAll(/\bnamed\(\s*'([\w:]+)'/g)) if (missing([m[1]]).length) bad.push(`${f}: ${m[0]}`);
    for (const m of code.matchAll(/\b(nodeIcon|statusIcon|consumableIcon|engageIcon|roleIcon)\(\s*'(\w+)'/g)) {
      const key = { nodeIcon: 'node', statusIcon: 'status', consumableIcon: 'cons', engageIcon: 'engage', roleIcon: 'role' }[m[1]] + ':' + m[2];
      if (missing([key]).length) bad.push(`${f}: ${m[0]}`);
    }
  }
  // the HUD's micro menu: named(`hud:${win}`) for each window it opens
  for (const m of src('hud.js').matchAll(/\bmm\('[^']*', '[^']*', '\w+', '\w+', '(\w+)'\)/g)) if (missing([`hud:${m[1]}`]).length) bad.push(`hud.js: micro menu ${m[1]}`);
  // the raw table itself and the CSS icons
  for (const [raw, key] of Object.entries(L.RAW)) if (missing([key]).length) bad.push(`RAW ${raw}`);
  assert.deepEqual(bad, []);
  // icons.js offers every function the UI imported from art-icons.js before A1
  for (const fn of ['icon', 'spellIcon', 'basicIcon', 'talentIcon', 'itemIcon', 'consumableIcon', 'slotIcon', 'nodeIcon', 'statusIcon', 'abilityIcon', 'roleIcon', 'engageIcon', 'controlIcon', 'windupIcon', 'deathblowIcon', 'named']) assert.equal(typeof I[fn], 'function', fn);
});

test('A1, R1 in the data: madder only on the danger keys, violet only on the Dimming\'s (D120)', () => {
  const danger = Object.entries(KEYS).filter(([, s]) => s.ground === 'danger').map(([k]) => k).sort();
  assert.deepEqual(danger, ['mark:deathblow', 'mark:lethal', 'status:MAIMED']);
  const dim = Object.entries(KEYS).filter(([, s]) => s.ground === 'dimming').map(([k]) => k);
  assert.deepEqual(dim, ['status:LINKED'], 'LINKED: a Shard\'s ward, the Dimming');
  // in the glyph code, the madder paint is named only by the danger glyphs
  const code = src('art-icons-lantern.js');
  const users = [...code.matchAll(/^G\.(\w+) = [\s\S]*?^};/gm)].filter((m) => /M\.madder/.test(m[0])).map((m) => m[1]);
  assert.deepEqual(users.sort(), ['lethal']);
  for (const k of danger) assert.ok(['deathblow', 'maimed', 'lethal'].includes(KEYS[k].g), k);
});

test('A1: with the art switch off icons.js gives what art-icons.js gives (Node: no page, today\'s look)', () => {
  assert.equal(I.lanternOn(), false);
  for (const [a, b] of [[I.spellIcon('gutting_jab', C.SPELL.gutting_jab), A.spellIcon('gutting_jab', C.SPELL.gutting_jab)], [I.statusIcon('STUN'), A.statusIcon('STUN')], [I.nodeIcon('quest'), A.nodeIcon('quest')]]) assert.equal(a, b);
});
