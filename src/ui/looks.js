// looks.js - the look of each actor for the art style on screen (theme.js artStyle) and the draw calls that go with it.
// Today's look: the rigs and looks of art-actors.js. Lantern Gouache (docs/art/style-guide.md, draft; art overhaul A2,
// docs/specs/art-overhaul.md): the figures of art-figures.js. Art modules may import only util.js and theme.js (rule U6,
// qa/docs/ui-rules.test.mjs), so the choice between the two art modules is made here, outside them; scene.js, hud.js and
// screens.js take their looks and portraits from this file. With the art switch off every function gives exactly what
// art-actors.js gave before.
import { artStyle } from './theme.js';
import { HERO_LOOKS, PET_LOOKS, enemyLook, beastLook, drawHumanoid, drawPortrait as drawPortraitToday } from './art-actors.js';
import { lanternHeroLook, lanternPetLook, lanternFoeLook, lanternBeastLook, lanternNpcLook, drawFigurePortrait, drawFigure, figureBox, DEFAULT_KEY } from './art-figures.js';

/** True while the Lantern art style is on screen. */
export const lanternOn = () => artStyle() === 'lantern';
/** The hero's look: a Lantern figure, or today's. */
export function heroLook(classId) { return lanternOn() ? lanternHeroLook(classId) : (HERO_LOOKS[classId] || HERO_LOOKS.rogue); }
/** The pet's look (undefined for an unknown pet). */
export function petLook(petId) { return lanternOn() ? lanternPetLook(petId) : PET_LOOKS[petId]; }
/**
 * A humanoid enemy's look. R5-2b C (draft): `alt`, the content template's `look` (the name of another template, the bridge's
 * enemy view): under Lantern a template that has no figure of its own (its archetype's, key arch:...) borrows that template's
 * figure (the demo's finale boss until the art draws his); today's look is by archetype and rank, so `alt` changes nothing.
 */
export function foeLook(arch, theme, rank, name = '', alt = null) {
  if (!lanternOn()) return enemyLook(arch, theme, rank, name);
  const l = lanternFoeLook(arch, theme, rank, name);
  return alt && l && String(l.key || '').startsWith('arch:') ? lanternFoeLook(arch, theme, rank, alt) : l;
}
/** A beast enemy's look. */
export function foeBeastLook(theme, name = '', rank = 'normal') { return lanternOn() ? lanternBeastLook(theme, name, rank) : beastLook(theme, name, rank); }
/**
 * R7-1 (blind round 7 returning player: every quest giver was the same farmer; draft): the figure a quest giver is drawn as, by
 * the title in its name: 'cleric' (a priestess, a brother, an elder, a healer, ...), 'warden' (a wardkeeper, a reeve, a captain,
 * a harbour warden, ...), else 'giver' (the farmer; in the fens the fen guide). Presentation only: the content names the giver.
 */
const CLERIC = /^(Priestess|Priest|Brother|Sister|Elder|Healer|Hearth-Mother|Lorekeeper|Scholar|Gravekeeper)\b/;
const WARDEN = /^(Wardkeeper|Harbourwarden|Warden|Captain|Reeve|Marshal|Thane|Hayward|Quartermaster|Scout)\b/;
export function giverRole(name) { const n = String(name || ''); return CLERIC.test(n) ? 'cleric' : WARDEN.test(n) ? 'warden' : 'giver'; }
/** A node NPC's Lantern figure by role ('giver', 'cleric', 'warden', 'merchant', 'trainer'), cached per theme and role. */
const npcCache = new Map();
export function npcLookFor(theme, role) { const k = `${theme}|${role}`; if (!npcCache.has(k)) npcCache.set(k, lanternNpcLook(theme, role)); return npcCache.get(k); }
/** A figure look (art-figures.js) rather than a rig look (art-actors.js, today's or A0's). */
export const isFigure = (look) => !!(look && look.rig);
/** A head-and-shoulders portrait of a look into a square canvas (hud.js unit frames, screens.js companions). */
export function drawPortrait(ctx, size, look, kind = 'humanoid', extra = {}) {
  if (isFigure(look)) drawFigurePortrait(ctx, size, look, extra);
  else drawPortraitToday(ctx, size, look, kind, extra);
}
/**
 * The hero standing whole, feet at (x, y), s px per actor unit (windows.js, the character sheet's figure; art overhaul A4): the
 * Lantern figure at idle, lit from the upper right as the portraits are, or today's rig as before. anim: { t } (the pose's clock).
 */
export function drawHero(ctx, x, y, s, classId, anim = {}) {
  const look = heroLook(classId);
  // a figure fits its height into the canvas above its feet (the Mage's hat and staff stand taller), with 12 % to spare
  if (isFigure(look)) drawFigure(ctx, x, y, Math.min(s, (y - 16) / (figureBox(look).top * 1.12)), look, { t: anim.t ?? 1.2, light: DEFAULT_KEY });
  else drawHumanoid(ctx, x, y, s, look, { t: anim.t ?? 1.2 });
}
