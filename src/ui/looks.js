// looks.js - the look of each actor for the art style on screen (theme.js artStyle) and the draw calls that go with it.
// Today's look: the rigs and looks of art-actors.js. Lantern Gouache (docs/art/style-guide.md, draft; art overhaul A2,
// docs/specs/art-overhaul.md): the figures of art-figures.js. Art modules may import only util.js and theme.js (rule U6,
// qa/docs/ui-rules.test.mjs), so the choice between the two art modules is made here, outside them; scene.js, hud.js and
// screens.js take their looks and portraits from this file. With the art switch off every function gives exactly what
// art-actors.js gave before.
import { artStyle } from './theme.js';
import { HERO_LOOKS, PET_LOOKS, enemyLook, beastLook, drawPortrait as drawPortraitToday } from './art-actors.js';
import { lanternHeroLook, lanternPetLook, lanternFoeLook, lanternBeastLook, lanternNpcLook, drawFigurePortrait } from './art-figures.js';

/** True while the Lantern art style is on screen. */
export const lanternOn = () => artStyle() === 'lantern';
/** The hero's look: a Lantern figure, or today's. */
export function heroLook(classId) { return lanternOn() ? lanternHeroLook(classId) : (HERO_LOOKS[classId] || HERO_LOOKS.rogue); }
/** The pet's look (undefined for an unknown pet). */
export function petLook(petId) { return lanternOn() ? lanternPetLook(petId) : PET_LOOKS[petId]; }
/** A humanoid enemy's look. */
export function foeLook(arch, theme, rank, name = '') { return lanternOn() ? lanternFoeLook(arch, theme, rank, name) : enemyLook(arch, theme, rank, name); }
/** A beast enemy's look. */
export function foeBeastLook(theme, name = '', rank = 'normal') { return lanternOn() ? lanternBeastLook(theme, name, rank) : beastLook(theme, name, rank); }
/** A node NPC's Lantern figure by role ('giver', 'merchant', 'trainer'), cached per theme and role. */
const npcCache = new Map();
export function npcLookFor(theme, role) { const k = `${theme}|${role}`; if (!npcCache.has(k)) npcCache.set(k, lanternNpcLook(theme, role)); return npcCache.get(k); }
/** A figure look (art-figures.js) rather than a rig look (art-actors.js, today's or A0's). */
export const isFigure = (look) => !!(look && look.rig);
/** A head-and-shoulders portrait of a look into a square canvas (hud.js unit frames, screens.js companions). */
export function drawPortrait(ctx, size, look, kind = 'humanoid', extra = {}) {
  if (isFigure(look)) drawFigurePortrait(ctx, size, look, extra);
  else drawPortraitToday(ctx, size, look, kind, extra);
}
