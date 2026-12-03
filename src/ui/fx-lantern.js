// fx-lantern.js - which Lantern effect each moment of the demo shows (art overhaul stage A5, docs/specs/art-overhaul.md 3;
// docs/art/style-guide.md 8, 9, 14; draft, D121, D184): the look of every demo class spell (projectile, contact, area,
// sigil, trap, smoke, ward, heal), of pet attacks and of enemy blows and casts by the enemy's figure, the Deathblow's
// release and break, the colours of the floating numbers and words, kills, loot drops with their rarity glint, gold and
// Legacy points flying to their counters, and the panels' entrances. director.js, app.js and screens.js call it only while
// the Lantern art style is on (lanternFx()); with the switch off nothing here runs and today's look is untouched.
// Not an art module: it reads the settings and the page (the gold line, the summary's lines) and drives scene.js, whose
// records art-fx-lantern.js draws. Motion rules (style guide 8.4): every duration is divided by the speed (2x, 4x); at
// Instant no effect plays, only the result; under reduced motion nothing flies or shakes and the records draw still.
import { settings } from './settings.js';
import { token, artStyle, RARITY } from './theme.js';

/** True while the Lantern art style is on screen (theme.js artStyle). */
export const lanternFx = () => artStyle() === 'lantern';
/** Effects play now: Lantern on and not at Instant speed (style guide 8.4: "none at Instant except the result"). */
export const fxLive = () => lanternFx() && !settings.instant;
const calm = () => settings.reduceMotion;

// ------------------------------------------------------------------ the look of each action
/**
 * Each demo class spell, basic attack and engage option (src/constants.js SPELL, CLASS basic, ENGAGE_OPTION): hit (the
 * contact style, scene.js impactL), n (blades), size, bolt (the projectile look, art-fx-lantern.js drawLBolt; none: no
 * projectile), self (a cast on the hero: ward, smoke, gather, shadow, trap, pet), area ('rime'), sigil (a mark on the
 * target), trap (thrown at the target's feet), heal (on the pet), smoke (a puff where a strike from stealth starts).
 */
export const SPELL_FX = {
  // Rogue: daggers, a cosh, smoke
  strike: { hit: 'cut', n: 1 }, gutting_jab: { hit: 'stab' }, severing_flourish: { hit: 'cut', n: 2, size: 1.1 },
  shadowstep_strike: { hit: 'stab', smoke: true, size: 1.15 }, throat_jab: { hit: 'stab', size: 0.8 }, open_vein: { hit: 'cut', n: 2 },
  temple_blow: { hit: 'pow', size: 1.2 }, smoke_veil: { self: 'smoke' }, ambush: { hit: 'stab', smoke: true, size: 1.25 }, sap: { hit: 'pow', size: 0.8 },
  premeditate: { self: 'shadow' },
  // Mage: fire, frost, arcane (periwinkle, never the Dimming's violet)
  spark: { bolt: 'needle', hit: 'glyph', size: 0.7 }, ember_bolt: { bolt: 'ember', hit: 'bloom' }, frost_lance: { bolt: 'lance', hit: 'icestar' },
  arcane_ward: { self: 'ward' }, rime_burst: { area: 'rime', hit: 'icestar', size: 0.75 }, living_flame: { bolt: 'wisp', hit: 'bloom', size: 0.75 },
  spellsnap: { bolt: 'needle', hit: 'glyph', size: 1.1 }, binding_glyph: { sigil: 'arcane', hit: 'glyph' }, gather_power: { self: 'gather' },
  // Hunter: arrows, a mark, a trap, the pet
  auto_shot: { bolt: 'arrow', hit: 'arrow' }, keen_shot: { bolt: 'keen', hit: 'arrow', size: 1.2 }, barbed_arrow: { bolt: 'barbed', hit: 'arrow' },
  mark_prey: { sigil: 'lantern' }, mend_companion: { heal: true }, muzzle_shot: { bolt: 'muzzle', hit: 'pow', size: 0.8 }, snare_trap: { trap: true },
  opening_shot: { bolt: 'keen', hit: 'arrow', size: 1.3 }, lay_trap: { self: 'trap' }, send_pet: { self: 'pet' },
};
/** The basic attack of each class (CLASS.basic.id): an attack event names no spell. */
const BASIC = { rogue: 'strike', mage: 'spark', hunter: 'auto_shot' };
/** A spell outside the table (talents, later levels): its school's projectile and contact. */
const BY_SCHOOL = { fire: { bolt: 'ember', hit: 'bloom' }, frost: { bolt: 'lance', hit: 'icestar' }, arcane: { bolt: 'needle', hit: 'glyph' },
  shadow: { bolt: 'shadow', hit: 'smoke' }, nature: { bolt: 'blight', hit: 'spore' } };
/** The look of the player's action e (a UI action event) for class cls. */
export function playerFx(e, cls) {
  const id = e.kind === 'attack' ? BASIC[cls] : e.kind === 'engage' && e.option !== 'precast' ? e.option : e.id;
  return SPELL_FX[id] || (cls === 'hunter' && e.school === 'phys' ? { bolt: 'arrow', hit: 'arrow' } : cls === 'rogue' ? { hit: 'cut' } : BY_SCHOOL[e.school] || { bolt: 'needle', hit: 'glyph' });
}
/** The pet's bite, gore, rake or talon by its figure (art-figures.js LANTERN_PETS). */
export function petHit(scene) {
  const a = scene.actors.get('pet'); const L = a && a.look;
  if (!L) return 'jaws';
  return L.rig === 'hawk' ? 'talon' : L.kind === 'boar' ? 'gore' : L.kind === 'cat' ? 'rake' : 'jaws';
}
/** An enemy's blow by its figure: its moves (art-figures.js) or its rig; a heavy blow is 'heavy'. */
export function enemyHit(scene, id, heavy) {
  if (heavy) return 'heavy';
  const L = (scene.actors.get(id) || {}).look || {};
  if (L.rig === 'quad') return L.kind === 'boar' ? 'gore' : L.kind === 'cat' ? 'rake' : 'jaws';
  if (L.rig === 'swarm' || L.rig === 'crab') return 'rake';
  if (L.rig === 'eel') return 'jaws';
  const near = L.near && L.near.kind;
  if (L.moves === 'blades' || near === 'dagger' || near === 'sword' || near === 'hook' || near === 'needle') return 'cut';
  if (L.moves === 'claws') return 'rake';
  if (L.moves === 'pole' || near === 'barb') return 'stab';
  return 'pow';
}
/** An enemy cast's projectile by its figure's zone (blight in Amberfold Downs, fen water in Greywater Fens) or school. */
export function enemyBolt(scene, id, school) {
  if (school === 'fire') return 'wisp';
  if (school === 'frost') return 'lance';
  if (school === 'nature') return 'blight';
  const key = ((scene.actors.get(id) || {}).look || {}).key || '';
  if (/candle/.test(key)) return 'wisp';
  if (key.startsWith('z1:')) return 'blight';
  if (key.startsWith('z2:')) return 'mire';
  return 'shadow';
}
/** The contact of an enemy cast by its projectile. */
export const BOLT_HIT = { blight: 'spore', mire: 'splash', wisp: 'bloom', shadow: 'smoke', lance: 'icestar', needle: 'glyph', ember: 'bloom', stone: 'pow' };
/** The school paint of an enemy cast's charge-up. */
export const BOLT_SCHOOL = { blight: 'poison', mire: 'frost', wisp: 'fire', shadow: 'shadow', lance: 'frost', needle: 'arcane', ember: 'fire', stone: 'earth' };

// ------------------------------------------------------------------ casts on the hero, areas, sigils, traps
/** A cast on the hero or the pet (style 'self') at its release: the ward forms, smoke rises, motes gather, the trap is set. */
export function selfCast(scene, e, spec, onPet) {
  const id = onPet ? 'pet' : 'player'; const an = scene.anchor(id); if (!an) return;
  const u = scene.u;
  switch (spec.self) {
    case 'ward': {
      const col = token('--lg-school-arcane');
      scene.addFx({ kind: 'ward', x: an.x, cy: an.cy - 8 * u, rx: an.w * 1.05, ry: (an.feet - an.top) * 0.6, col, life: 0.55 });
      scene.addFx({ kind: 'glyph', x: an.x, y: an.feet - 2 * u, size: 1.2, life: 0.6 });
      scene.spray(an.x, an.cy, 8, { colors: [token('--lg-school-arcane'), '#c2c8f2'], lk: 'ember', spread: 120, g: 0, size: 1.6 });
      return;
    }
    case 'smoke': case 'shadow':
      scene.addFx({ kind: 'ring', x: an.x, y: an.feet, r0: 8 * u, r1: 70 * u, w: 3 * u, col: token('--lg-school-shadow'), flat: true, life: 0.7 });
      scene.spray(an.x, an.feet - 20 * u, spec.self === 'smoke' ? 12 : 6, { colors: ['#7a7884', token('--lg-dusk')], lk: 'smoke', spread: 70, up: 30, g: -20, size: 9, life: 1.0, grow: 1.5 });
      return;
    case 'gather':
      scene.addFx({ kind: 'glyph', x: an.x, y: an.cy - 10 * u, size: 1.4, life: 0.7 });
      scene.aura(id, token('--lg-school-arcane'), 0.8);
      return;
    case 'trap': { // Lay Trap: the trap is set before the target (its TRAP status keeps it drawn there)
      const tid = e.target ? `enemy:${e.target.idx}` : null; const ta = tid ? scene.anchor(tid) : null;
      if (ta) { scene.addFx({ kind: 'trap', x: ta.x - ta.w * 0.9, gy: ta.feet + 4 * u, size: 0.9, life: 0.5 }); scene.spray(ta.x - ta.w * 0.9, ta.feet, 6, { colors: [token('--lg-umber'), '#9a968a'], spread: 90, up: 40, g: 400, size: 2 }); }
      return;
    }
    case 'pet': { const pa = scene.anchor('pet') || an; scene.addFx({ kind: 'ring', x: pa.x, y: pa.feet, r0: 10 * u, r1: 64 * u, w: 3.5 * u, col: token('--lg-lantern'), flat: true, edge: 0.8 * u, life: 0.7 }); return; }
    default: scene.aura(id, token('--lg-lantern'));
  }
}
/**
 * An action whose effect is not a projectile, at its release: Rime Burst's frost wave and the ice under every enemy; a
 * sigil on the target (Mark Prey in lantern, Binding Glyph in periwinkle); Snare Trap thrown to the target's feet, where it
 * snaps shut. Returns the ms to wait before the hits land (the wave's run), 0 for none.
 */
export function areaCast(scene, e, spec, travelMs) {
  const u = scene.u; const hero = scene.anchor('player');
  if (spec.area === 'rime') {
    const ids = [...scene.actors.keys()].filter((k) => k.startsWith('enemy:') && scene.actors.get(k).alive !== false && !scene.actors.get(k).deadT0 && scene.actors.get(k).visible !== false);
    const xs = ids.map((id) => scene.anchor(id)).filter(Boolean);
    if (hero && xs.length) scene.addFx({ kind: 'wave', x0: hero.x + 30 * u, x1: Math.max(...xs.map((a) => a.x)) + 30 * u, gy: scene.groundY + 4 * u, school: 'frost', life: Math.max(0.3, travelMs / 1000 + 0.25) });
    xs.forEach((a, i) => scene.addFx({ kind: 'rime', x: a.x, gy: a.feet + 2 * u, size: a.w / (44 * u), seed: 3 + i * 1.7, life: 1.1, delay: travelMs / 1000 * (0.6 + 0.12 * i) }));
    return travelMs;
  }
  const tid = e.target ? `enemy:${e.target.idx}` : e.dst && e.dst.side === 'enemy' ? `enemy:${e.dst.idx}` : null; const ta = tid ? scene.anchor(tid) : null;
  if (!ta) return 0;
  if (spec.sigil) { scene.addFx({ kind: 'sigil', x: ta.x, y: ta.cy - (ta.cy - ta.top) * 0.1, size: 1.15, col: spec.sigil === 'arcane' ? token('--lg-school-arcane') : token('--lg-lantern'), life: 0.8 }); return 0; }
  if (spec.trap) { scene.addFx({ kind: 'trap', x: ta.x, gy: ta.feet + 4 * u, size: 1.1, snap: 0.22, life: 1.2 }); scene.spray(ta.x, ta.feet, 8, { colors: ['#c9c4b4', token('--lg-paper')], spread: 160, up: 80, g: 520, size: 2, lk: 'shard', delay: 0.22 }); return 0; }
  return 0;
}
/**
 * A Deathblow winding up on its target (ms: the wind-up and the wave's run, already at the step's speed): the wedge of
 * its mark (the A1 glyph) appears over the target and falls as the blow comes, landing on the struck line at contact.
 */
export function slamWindup(scene, src, dst, ms, deathblow) {
  if (!deathblow || !(ms > 0)) return;
  const ta = scene.anchor(dst); if (!ta) return;
  scene.addFx({ kind: 'wedgefall', x: ta.x, top: ta.top, gy: ta.feet, size: 1.25, life: ms / 1000 / scene.fxK() });
}
/** A physical wind-up's wave along the ground from src to dst over ms: a Deathblow's madder with an ink edge, a heavy hit's burnt orange. */
export function slamWave(scene, src, dst, ms, deathblow) {
  const sa = scene.anchor(src); const ta = scene.anchor(dst); if (!sa || !ta || !(ms > 0)) return;
  scene.addFx({ kind: 'groundwave', x0: sa.x - Math.sign(sa.x - ta.x) * sa.w * 0.4, x1: ta.x, gy: ta.feet + 2 * scene.u, col: deathblow ? token('--lg-madder') : token('--tele-windup'), edge: !!deathblow, life: ms / 1000 / scene.fxK() });
}
// ------------------------------------------------------------------ Gulmar the Lampdrinker (the demo's finale, z2_gulmar)
/** Gulmar's figure (art-figures.js FOES gulmar): his abilities have their own effects. */
export const isGulmar = (scene, id) => /gulmar/.test(((scene.actors.get(id) || {}).look || {}).key || '');
/**
 * Drink the Lamps (his Deathblow), over its wind-up of ms: the lamp light of the place streams into his maw and the frame
 * dims as the light goes; his maw and gullet fill with it (scene.js a.drink); the blow then lands as every Deathblow does.
 */
export function drinkLamps(scene, src, ms) {
  const a = scene.actors.get(src); const an = scene.anchor(src); if (!a || !an || !(ms > 0)) return;
  a.drink = { t0: scene.time, dur: ms / 1000 };
  scene.addFx({ kind: 'drink', x: an.x - an.w * 0.35, y: an.top + (an.cy - an.top) * 0.42, W: scene.W, H: scene.H, lamps: scene.lampPoints(), life: ms / 1000 / scene.fxK() + 0.25 });
}
/** Black Undertow (his wind-up on the hero and the pet): black water rolls along the ground through both, foam on its crest. */
export function undertow(scene, src, ms) {
  const sa = scene.anchor(src); const hero = scene.anchor('player'); if (!sa || !hero || !(ms > 0)) return;
  scene.addFx({ kind: 'undertow', x0: sa.x - sa.w * 0.5, x1: hero.x - 150 * scene.u, gy: hero.feet + 4 * scene.u, life: ms / 1000 / scene.fxK() + 0.45 });
}
/** Call the Mudlings: each add rises out of the fen in a burst of mud (scene.js rise; the adds wear art-figures.js mudLook). */
export function mudlings(scene, ids) {
  const u = scene.u;
  for (const id of ids) {
    const an = scene.anchor(id); if (!an) continue;
    scene.rise(id, 0.8);
    scene.addFx({ kind: 'splash', x: an.x, y: an.feet - 8 * u, size: 1.5, col: '#5a4630', life: 0.8 });
    scene.spray(an.x, an.feet - 6 * u, 14, { colors: ['#5a4630', '#4a3b2a', '#7a6a4c'], lk: 'drip', spread: 170, up: 230, g: 720, size: 2.8 });
  }
}
/** A strike from stealth (Shadowstep Strike, Ambush): a puff of smoke where the Rogue stood and where it lands. */
export function stealthPuff(scene, id) {
  const an = scene.anchor(id); if (!an) return;
  scene.spray(an.x, an.feet - 24 * scene.u, 7, { colors: ['#7a7884', token('--lg-dusk')], lk: 'smoke', spread: 50, up: 20, g: -20, size: 8, life: 0.8, grow: 1.5 });
}

// ------------------------------------------------------------------ statuses as they come
/** The moment a status comes on (the status event, op 'add'): its onset; the lasting mark is scene.js drawStatusL. */
export function statusOnset(scene, dstId, id) {
  const an = scene.anchor(dstId); if (!an) return false;
  const u = scene.u;
  switch (id) {
    case 'WARD': scene.addFx({ kind: 'ward', x: an.x, cy: an.cy - 8 * u, rx: an.w * 1.05, ry: (an.feet - an.top) * 0.6, col: dstId.startsWith('enemy') ? token('--lg-ochre') : token('--lg-school-arcane'), life: 0.5 }); return true;
    case 'STEALTH': stealthPuff(scene, dstId); return true;
    case 'EVASION': scene.spray(an.x, an.feet - 16 * u, 6, { colors: ['#7a7884'], lk: 'smoke', spread: 60, g: -10, size: 9, life: 0.9, grow: 1.4 }); return true;
    case 'CHILLED': scene.spray(an.x, an.cy, 6, { colors: ['#d4ecea', token('--lg-school-frost')], lk: 'shard', spread: 90, g: 200, size: 2 }); return false;
    case 'FROZEN': scene.addFx({ kind: 'icestar', x: an.x, y: an.cy, size: 1.1, life: 0.5 }); return false;
    case 'BLEED': scene.spray(an.x, an.cy, 5, { colors: ['#6e4426'], lk: 'drip', spread: 80, g: 500, size: 2 }); return false;
    case 'BURN': scene.spray(an.x, an.cy, 6, { colors: ['#f2a64a', '#e0782e'], lk: 'ember', spread: 70, up: 50, g: -30, size: 1.8 }); return false;
    case 'STUN': scene.addFx({ kind: 'ring', x: an.x, y: an.top + 8 * u, r0: 6 * u, r1: 34 * u, w: 2.4 * u, col: token('--lg-lantern'), flat: true, edge: 0.6 * u, life: 0.5 }); return false;
    case 'SILENCED': scene.addFx({ kind: 'ring', x: an.x, y: an.top + 16 * u, r0: 6 * u, r1: 40 * u, w: 2.2 * u, col: token('--lg-school-arcane'), flat: false, life: 0.5 }); return false;
    case 'MARKED': scene.addFx({ kind: 'sigil', x: an.x, y: an.cy - (an.cy - an.top) * 0.1, size: 0.9, col: token('--lg-lantern'), life: 0.6 }); return false;
    default: return false;
  }
}
/** The Lantern status flags of a unit's statuses for scene.js drawStatusL (app.js applyStatusFx). */
export function statusFlags(sts) {
  const has = (id) => (sts || []).some((x) => x.id === id);
  return { fxChill: has('CHILLED'), fxBleed: has('BLEED'), fxMarked: has('MARKED'), fxSilenced: has('SILENCED'), fxEvasion: has('EVASION'), fxTrap: has('TRAP') };
}

// ------------------------------------------------------------------ floats
/** The paint of a float in Lantern (style guide 9, 14): numbers by school with an ink edge; taken in burnt orange; no red but danger. */
export const FLOAT = {
  dealt: (school) => ({ fire: '#f2a64a', frost: '#cfe9e8', arcane: '#c2c8f2', shadow: '#c9c4b4', nature: '#b5cf8a', poison: '#c9d27a' }[school] || token('--lg-paper')),
  tick: (school) => ({ fire: '#f2a64a', nature: '#b5cf8a', phys: '#c49a7a', shadow: '#b8b4c0' }[school] || '#d8cba8'),
  pet: () => '#e6d8b4',
  taken: () => token('--ink-bad'),
  heal: () => token('--lg-school-heal'),
  miss: () => token('--ink-dim'),
  xp: () => token('--xp-text'),
  word: () => token('--accent-pale'),
  warn: () => token('--tele-windup-hi'),
  answer: () => token('--tele-answer'),
  arcane: () => '#c2c8f2',
  ward: () => '#c2c8f2',
  rested: () => token('--rested-text'),
};

// ------------------------------------------------------------------ kills, loot, gold
/** An enemy's death in Lantern: a puff of dust and paper flecks at its feet and a light kill shake. */
export function death(scene, id, enemy) {
  const an = scene.anchor(id); if (!an) return;
  const u = scene.u;
  scene.spray(an.x, an.feet - 10 * u, 10, { colors: [token('--lg-umber'), '#9a968a', token('--lg-paper')], spread: 120, up: 60, g: 260, size: 2.6 });
  scene.spray(an.x, an.feet - 8 * u, 3, { colors: ['#7a7884'], lk: 'smoke', spread: 40, up: 10, g: -10, size: 10, life: 0.9, grow: 1.3 });
  if (enemy) scene.shake(3, 'kill');
}
/** Where a chest's loot and gold come from: the chest set piece (scene.js props), else right of centre on the ground. */
function chestPoint(scene) {
  const pr = scene.props.find((p) => p.kind === 'chest'); const u = scene.u;
  return { x: pr ? (pr.dx ?? scene.W * (pr.at || 0.49)) : scene.W * 0.62, cy: scene.groundY - 30 * u, feet: scene.groundY };
}
/** The rarity's colour for a glint (the item frames' tokens, --r-*); common and junk a paper twinkle. */
const glintCol = (r) => (r === 'uncommon' || r === 'rare' || r === 'epic' ? RARITY[r] : token('--lg-paper'));
/** Loot dropped by the last enemy killed (or the chest, at x): a tied bundle thrown out that lands with its rarity's glint. */
export function lootDrop(scene, fromId, rarity, i = 0) {
  const an = (fromId && scene.anchor(fromId)) || chestPoint(scene); const u = scene.u;
  const x0 = an.x; const y0 = an.cy;
  const x1 = x0 - (36 + i * 26) * u; const big = rarity === 'rare' || rarity === 'epic';
  scene.addFx({ kind: 'bundle', x0, y0, x1, gy: an.feet + 6 * u, col: glintCol(rarity), life: big ? 2.6 : 2.0, delay: i * 0.12 });
}
/** Gold from a kill or a chest: coins pop from (fromId or the chest) and fly to the HUD's gold line, which pulses. */
export function gold(scene, fromId, amount) {
  const an = (fromId && scene.anchor(fromId)) || chestPoint(scene);
  const x = an.x; const y = an.cy;
  const n = Math.max(3, Math.min(8, Math.round(Math.log2(Math.max(2, amount)))));
  scene.spray(x, y, n + 2, { color: '#e2b04a', lk: 'coin', spread: 160, up: 160, g: 700, size: 3.2, life: 0.7 });
  flyTo(scene, x, y, '#hud .goldline', 'lg-coin', n);
}
/**
 * Small icons flying from the scene point (x, y) (CSS px) to the element sel (its left part), one after another, and a
 * pulse on it as each lands (Web Animations; Lantern CSS draws the icon: lantern.css .lg-coin, .lg-lp). None under reduced
 * motion or at Instant; durations divided by the speed.
 */
function flyTo(scene, x, y, sel, cls, n, from = null) {
  if (!fxLive() || calm() || typeof document === 'undefined') return;
  const to = document.querySelector(sel); if (!to || to.closest('.hidden')) return;
  const r = to.getBoundingClientRect(); if (!r.width) return;
  const tx = r.left + Math.min(22, r.width * 0.3); const ty = r.top + r.height / 2; const K = scene ? scene.fxK() : 1 / Math.max(1, settings.speedNow || 1);
  for (let i = 0; i < n; i++) {
    const el = document.createElement('i'); el.className = cls; el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);
    const sx = (from ? from.x : x) + (Math.random() - 0.5) * 26; const sy = (from ? from.y : y) + (Math.random() - 0.5) * 18;
    const mx = (sx + tx) / 2 + (Math.random() - 0.5) * 90; const my = Math.min(sy, ty) - 70 - Math.random() * 70;
    const anim = el.animate([
      { transform: `translate(${sx}px, ${sy}px) scale(.5)`, opacity: 0 },
      { transform: `translate(${mx}px, ${my}px) scale(1.05)`, opacity: 1, offset: 0.42 },
      { transform: `translate(${tx}px, ${ty}px) scale(.75)`, opacity: 1 },
    ], { duration: (640 + i * 40) * K, delay: (180 + i * 70) * K, easing: 'cubic-bezier(.35,.1,.35,1)', fill: 'both' });
    anim.onfinish = () => { el.remove(); pulse(to); };
    anim.oncancel = () => el.remove();
  }
}
/** A short pulse on a counter (lantern.css .lg-gain). */
function pulse(el) { el.classList.remove('lg-gain'); void el.offsetWidth; el.classList.add('lg-gain'); }
/**
 * The run's end (Lantern): each Legacy line's points fly to the total, which pulses as they land (screens.js buildSummary);
 * the numbers on the card are final from the start, so nothing waits on the animation.
 */
export function legacyFly(win) {
  if (!fxLive() || calm() || !win || !win.isConnected) return;
  const total = win.querySelector('.echo.total'); if (!total) return;
  const lines = [...win.querySelectorAll('.echo')].filter((x) => x !== total && !x.classList.contains('after') && !x.classList.contains('devline') && x.querySelector('b'));
  const K = 1 / Math.max(1, settings.speedNow || 1);
  lines.slice(0, 8).forEach((line, i) => {
    const b = line.querySelector('b').getBoundingClientRect(); const t = total.getBoundingClientRect();
    setTimeout(() => {
      if (!win.isConnected) return;
      line.classList.add('lg-tick');
      const el = document.createElement('i'); el.className = 'lg-lp'; el.setAttribute('aria-hidden', 'true'); document.body.appendChild(el);
      const tx = t.right - 30; const ty = t.top + t.height / 2;
      const anim = el.animate([
        { transform: `translate(${b.left + b.width / 2}px, ${b.top + b.height / 2}px) scale(.6)`, opacity: 0 },
        { transform: `translate(${b.left + b.width / 2 + 30}px, ${(b.top + ty) / 2 - 10}px) scale(1.1)`, opacity: 1, offset: 0.4 },
        { transform: `translate(${tx}px, ${ty}px) scale(.8)`, opacity: 1 },
      ], { duration: 560 * K, easing: 'cubic-bezier(.35,.1,.35,1)', fill: 'both' });
      anim.onfinish = () => { el.remove(); pulse(total); };
      anim.oncancel = () => el.remove();
    }, (500 + i * 170) * K);
  });
}

// ------------------------------------------------------------------ the page: motion settings and entrances
/**
 * The page's Lantern motion state for the CSS (lantern.css): <html> gets .lg-still under reduced motion or at Instant
 * (entrances and stamps off) and --lg-k, the speed's divisor (shorter at 2x and 4x). Removed with the switch off.
 */
export function syncMotion() {
  if (typeof document === 'undefined') return;
  const root = document.documentElement; const on = lanternFx();
  root.classList.toggle('lg-still', on && (settings.reduceMotion || settings.instant));
  if (on) root.style.setProperty('--lg-k', String(1 / Math.max(1, settings.speedNow || 1))); else root.style.removeProperty('--lg-k');
}
/** The kind of a mounted screen (screens.js mount keys: 'map:...', 'loot:...'), so a panel enters only when the screen changes. */
export const screenKind = (key) => String(key || '').split(':')[0];
