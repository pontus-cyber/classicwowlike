// Lantern Gouache icons (art overhaul stage A1, docs/specs/art-overhaul.md; docs/art/style-guide.md section 7; draft
// for the Lead and the owner, D184): one designed set on the 64-unit grid for everything the demo shows: class spells and
// the basic attacks, talents, pet abilities, item slots and gear kinds, quality frames, consumables and camp supplies,
// buffs, debuffs and statuses, enemy intents, roles, engage options, currencies and points, quest, contract and map node
// types, Hall entries, boons and the HUD buttons.
//
// Each icon is painted in code: a ground in its school or type colour (light at the upper right, deep at the lower left,
// a dark vignette and at most 6 % grain), one object painted in three values of its own material with the key light at
// the upper right (style guide 2.2, 7.3), a cast shadow down and to the left, then a buff or debuff ring, the tile edge
// and, on items, the quality frame (line and corner notches, 7.4). Below LI.simpleBelow px a glyph draws its simple form
// (fine marks left out, bands and shadow a little wider; 7.2). Madder is drawn only by the danger keys (D120), violet
// only by the Dimming's.
//
// An art module (rule U6): it imports only util.js and theme.js and reads no game state. The choice between today's
// icons (art-icons.js) and these is made in icons.js. Nothing runs at import: Node can import the tables (the A1 check,
// qa/ui/icons-lantern.test.mjs).
//
//   lanternIcon(key, opts)            a data URL, cached per key, size class, bitmap size and frame; '' for an unknown key
//   drawLanternIcon(ctx, key, px, o)  paints one icon into ctx at (0, 0), px across (the contact sheets)
//   lanternSpec(key)                  { g, ground, ring, shape } of a key, or null
//   LANTERN_ICONS                     every key the set draws, with its spec (frozen)
//   LANTERN_GLYPHS                    every glyph name
//   gearKindOf(item)                  the Lantern gear kind of an item from its slot and name words
//   LI                                the constants of style guide 7 and 13
import { mix, shade, rgba, prng } from './util.js';
import { token, onTheme } from './theme.js';

/** Style guide 7.1, 7.2, 13 (A1). Units are of the 64-unit master. */
export const LI = Object.freeze({
  master: 64, radius: 6, frameBand: 4, live: [4, 60], keyline: { square: 40, round: 44, tall: [32, 48], wide: [48, 32] },
  stroke: 4, detail: 3, gap: 3, simpleBelow: 32,
  light: [0.5, -0.866], // toward the key light: upper right, 60 degrees up (one lit edge on a diagonal blade)
  edgeBand: 5, litBand: 3.2, soft: 2.4, // the three values of a shape (simple form: x 1.2)
  shadow: [-1.6, 2.7], shadowAlpha: 0.5, // the cast shadow, away from the light
  grain: 0.06, // grain on the ground only, at most 6 % (style guide 5.4)
  bitmap: { lg: 64, sm: 32 }, // bitmap px per icon at 1x; times the page's quality factor (device pixels per CSS px x the HUD scale)
  ring: 2.6, // buff and debuff rings
  frame: { junk: [1, 0], common: [1.5, 0], uncommon: [2, 1], rare: [2, 2], epic: [2.5, 4] }, // width, notches (7.4)
  notch: 11,
});

const [LX, LY] = LI.light;
/** The icon key light's colours (the zone 1 sun of style guide 2.3, warm toward lantern). */
const KEY = { lit: '#f6d48a', shade: '#2e2234' };

// ------------------------------------------------------------------ paints
/** Materials of the icons (style guide 7.3: a glyph is paper, metal or its own material). */
const M = {
  steel: '#c9c4b4', steelD: '#8f8b80', iron: '#7c7f85', ironD: '#55575c', bronze: '#a8783c', brass: '#d9a441', gold: '#e2b04a',
  wood: '#8a6a44', woodD: '#5a3f28', woodL: '#b28c5c', leather: '#7a5434', leatherD: '#4e3420', strap: '#5e4128',
  cloth: '#cdb98e', linen: '#e6d8b4', paper: '#f1e3c0', parch: '#e2cc98', ink: '#2b2118', bone: '#e3d6b8', horn: '#c9b48a',
  glass: '#c6ddd8', cork: '#b08a5a', wax: '#9a6a2e', lantern: '#f2c56b', ochre: '#d9a441', umber: '#3d2c20', dusk: '#27313b',
  ember: '#e0782e', emberD: '#9a5424', blood: '#6e4426', flame: '#f2a64a', frost: '#9fd0cf', ice: '#d4ecea', water: '#4f8a8b', waterL: '#7fb4b2',
  arcane: '#8f98d8', arcaneL: '#c2c8f2', smoke: '#7a7884', smokeL: '#a5a2ab', leaf: '#8fb46a', leafD: '#5d7a5a', moss: '#8a9a5b',
  heal: '#cfe3a0', healD: '#93b46a', poison: '#aab84a', poisonD: '#6e7a2a', clay: '#b8905a', fur: '#8a7258', furL: '#b9a486',
  feather: '#e8dcc0', rust: '#b07a4a', slate: '#59636b', stone: '#9a968a', stoneD: '#6e6a60', rope: '#c2a46e', bread: '#c99a5a',
  madder: '#b8432f', violet: '#6b4fa0', white: '#fbf3dc',
};

const toneCache = new Map();
/** The three values of a paint under the icon key (style guide 2.2): edge, lit and far (deep). */
function tones(col, heavy = false) {
  const k = `${col}|${heavy ? 1 : 0}`;
  let t = toneCache.get(k);
  if (!t) {
    t = typeof col !== 'string' || col[0] !== '#' ? { base: col, edge: col, lit: col, deep: col, mid: col } : {
      base: col,
      edge: heavy ? mix(shade(col, -0.46), KEY.shade, 0.4) : mix(shade(col, -0.3), KEY.shade, 0.3),
      lit: mix(shade(col, 0.16), KEY.lit, 0.45),
      deep: mix(shade(col, -0.2), KEY.shade, 0.18),
      mid: mix(col, mix(shade(col, -0.3), KEY.shade, 0.3), 0.28),
    };
    toneCache.set(k, t);
  }
  return t;
}

// ------------------------------------------------------------------ grounds
/**
 * Grounds by school or type (style guide 7.5, 9): [light token, deep token]; the deep end of paper and umber is mixed
 * from the paper and ink tokens. rust is the Lantern value of --icon-blood (style guide 2.5: damage and potion grounds).
 */
const GROUND = {
  phys: ['--lg-school-phys', '--lg-school-phys-deep'], fire: ['--lg-school-fire', '--lg-school-fire-deep'],
  frost: ['--lg-school-frost', '--lg-school-frost-deep'], arcane: ['--lg-school-arcane', '--lg-school-arcane-deep'],
  shadow: ['--lg-school-shadow', '--lg-school-shadow-deep'], nature: ['--lg-school-nature', '--lg-school-nature-deep'],
  heal: ['--lg-school-heal', '--lg-school-heal-deep'], poison: ['--lg-school-poison', '--lg-school-poison-deep'],
  earth: ['--lg-school-earth', '--lg-school-earth-deep'], gold: ['--lg-school-gold', '--lg-school-gold-deep'],
  danger: ['--lg-school-danger', '--lg-school-danger-deep'], dimming: ['--lg-school-dimming', '--lg-school-dimming-deep'],
  rust: ['--icon-blood', '--icon-blood-deep'], water: ['--lg-water', '--lg-dusk'], dusk: ['--lg-dusk', '--lg-ink'],
  umber: ['--lg-umber', '--lg-ink'], paper: ['--lg-paper', null], slot: ['--lg-umber', '--lg-ink'],
};
/** The grounds a glyph may not borrow a red or violet from (D120): only these keys' grounds are danger or the Dimming. */
export const RESERVED_GROUNDS = Object.freeze({ danger: 'danger', dimming: 'dimming' });
/** How far each ground's upper right is taken toward its deep end (a light ground would swallow a steel glyph). */
const GROUND_LIFT = { phys: 0.3, paper: 0.02, frost: 0.2, heal: 0.22, gold: 0.14 };
const FALLBACK = { '--lg-paper': '#f1e3c0', '--lg-umber': '#3d2c20', '--lg-ink': '#2b2118', '--lg-dusk': '#27313b', '--lg-water': '#4f8a8b' };
const tok = (n) => token(n) || FALLBACK[n] || '#5a5048';
function groundCols(g) {
  const [a, b] = GROUND[g] || GROUND.phys;
  const light = tok(a);
  const deep = b ? tok(b) : mix(light, tok('--lg-umber'), 0.42);
  return { light, deep };
}

// ------------------------------------------------------------------ the paint kit
/** A path that remembers its points, so a fill knows its extent along the light. */
class Path {
  constructor() { this.p = new Path2D(); this.pts = []; }
  m(x, y) { this.p.moveTo(x, y); this.pts.push(x, y); return this; }
  l(x, y) { this.p.lineTo(x, y); this.pts.push(x, y); return this; }
  q(cx, cy, x, y) { this.p.quadraticCurveTo(cx, cy, x, y); this.pts.push((x + cx) / 2, (y + cy) / 2, x, y); return this; }
  c(ax, ay, bx, by, x, y) { this.p.bezierCurveTo(ax, ay, bx, by, x, y); this.pts.push((ax + bx) / 2, (ay + by) / 2, x, y); return this; }
  a(cx, cy, r, a0, a1, ccw = false) {
    this.p.arc(cx, cy, r, a0, a1, ccw);
    const n = 12; let span = a1 - a0; if (ccw && span > 0) span -= Math.PI * 2; if (!ccw && span < 0) span += Math.PI * 2;
    for (let i = 0; i <= n; i++) { const t = a0 + (span * i) / n; this.pts.push(cx + Math.cos(t) * r, cy + Math.sin(t) * r); }
    return this;
  }
  e(cx, cy, rx, ry, rot = 0, a0 = 0, a1 = Math.PI * 2, ccw = false) {
    this.p.ellipse(cx, cy, rx, ry, rot, a0, a1, ccw);
    const n = 16; let span = a1 - a0; if (ccw && span > 0) span -= Math.PI * 2;
    const cr = Math.cos(rot); const sr = Math.sin(rot);
    for (let i = 0; i <= n; i++) { const t = a0 + (span * i) / n; const x = Math.cos(t) * rx; const y = Math.sin(t) * ry; this.pts.push(cx + x * cr - y * sr, cy + x * sr + y * cr); }
    return this;
  }
  r(x, y, w, h) { this.p.rect(x, y, w, h); this.pts.push(x, y, x + w, y, x + w, y + h, x, y + h); return this; }
  rr(x, y, w, h, r) { this.p.roundRect(x, y, w, h, r); this.pts.push(x, y, x + w, y, x + w, y + h, x, y + h); return this; }
  poly(xy) { for (let i = 0; i < xy.length; i += 2) (i ? this.l(xy[i], xy[i + 1]) : this.m(xy[i], xy[i + 1])); return this.z(); }
  z() { this.p.closePath(); return this; }
}

/**
 * The kit a glyph paints with. Coordinates are the 64-unit master in the current frame (`at` turns, moves and scales
 * it). Fills take a paint (a hex) and lay its three values along the light: the darker band on the side away from it,
 * the lit band toward it. `across` lays them across an elongated part instead (a blade, a shaft, a limb: one lit edge).
 */
class Kit {
  constructor(c, small) {
    this.c = c; this.small = small; this.D = !small;
    this.M = [1, 0, 0, 1]; // the current frame's linear part (master units)
    this.bandK = small ? 1.2 : 1;
  }
  /** Draw fn in a frame moved to (x, y), turned by rot, scaled by k (mirror: flipped left-right). */
  at(x, y, rot, k, fn, mirror = false) {
    const c = this.c; const was = this.M;
    c.save(); c.translate(x, y); if (rot) c.rotate(rot); c.scale(mirror ? -k : k, k);
    const cr = Math.cos(rot || 0); const sr = Math.sin(rot || 0); const sx = mirror ? -k : k;
    const [a, b, cc, d] = was; // was * R * S
    const r0 = a * cr + cc * sr; const r1 = b * cr + d * sr; const r2 = -a * sr + cc * cr; const r3 = -b * sr + d * cr;
    this.M = [r0 * sx, r1 * sx, r2 * k, r3 * k];
    try { fn(); } finally { c.restore(); this.M = was; }
  }
  /** The light's direction in the current frame, scaled so w . p is the world projection in master units. */
  w() { const [a, b, c, d] = this.M; return [a * LX + b * LY, c * LX + d * LY]; }
  /** Draw a whole glyph (fn paints in its own 64-unit box) scaled by k about (x, y), turned by rot. */
  inset(x, y, k, fn, rot = 0) { this.at(x, y, rot, k, () => this.at(-32, -32, 0, 1, () => fn(this))); }
  path() { return new Path(); }
  /** Band gradient between projections lo and hi along local direction (dx, dy) (|d| = world units per local unit). */
  grad(T, dx, dy, lo, hi, mode, k = 1) {
    const n2 = dx * dx + dy * dy || 1; const len = Math.max(0.01, hi - lo);
    const g = this.c.createLinearGradient(dx * lo / n2, dy * lo / n2, dx * hi / n2, dy * hi / n2);
    const E = LI.edgeBand * this.bandK * k; const Li = LI.litBand * this.bandK * k; const S = LI.soft * this.bandK;
    const d = Math.min(0.4, E / len); const s = Math.min(0.14, S / len); const e = Math.min(0.32, Li / len);
    if (mode === 'far') { g.addColorStop(0, T.edge); g.addColorStop(Math.min(1, d + s), T.deep); g.addColorStop(1, T.deep); return g; }
    const top = Math.max(d + s, 1 - e - s);
    g.addColorStop(0, T.edge); g.addColorStop(d, T.edge); g.addColorStop(Math.min(1, d + s), T.mid);
    g.addColorStop(Math.min(1, Math.max(d + s, (d + s + top) / 2)), T.base); g.addColorStop(top, T.base);
    g.addColorStop(Math.min(1, Math.max(top, 1 - e)), T.lit); g.addColorStop(1, T.lit);
    return g;
  }
  /** Fill a path with a paint in three values along the light (mode 'flat': one value; 'far': edge and deep). */
  fill(col, path, o = {}) {
    const c = this.c; const T = tones(col, o.heavy);
    if (o.mode === 'flat') c.fillStyle = o.tone ? T[o.tone] : col;
    else {
      let dx; let dy;
      if (o.axis) { // across an elongated part: bands on its normal, lit toward the light
        const [ax, ay] = o.axis; const nl = Math.hypot(ax, ay) || 1; let nx = -ay / nl; let ny = ax / nl;
        const [wx, wy] = this.w(); if (nx * wx + ny * wy < 0) { nx = -nx; ny = -ny; }
        const [a, b, cc, d] = this.M; const scale = Math.hypot(a * nx + cc * ny, b * nx + d * ny) || 1; // world length of a local unit on n
        dx = nx * scale; dy = ny * scale;
      } else [dx, dy] = this.w();
      let lo = Infinity; let hi = -Infinity; const P = path.pts;
      for (let i = 0; i < P.length; i += 2) { const t = P[i] * dx + P[i + 1] * dy; if (t < lo) lo = t; if (t > hi) hi = t; }
      c.fillStyle = this.grad(T, dx, dy, lo, hi, o.mode, o.k || 1);
    }
    if (o.alpha != null) c.globalAlpha = o.alpha;
    c.fill(path.p, o.rule || 'nonzero');
    if (o.alpha != null) c.globalAlpha = 1;
    return path;
  }
  /** fill() along the part's own axis (ax, ay): one lit edge. */
  part(col, path, ax, ay, o = {}) { return this.fill(col, path, { ...o, axis: [ax, ay] }); }
  /** A tapered segment from (x0, y0) w0 wide to (x1, y1) w1 wide, painted across its width. */
  seg(col, x0, y0, x1, y1, w0, w1 = w0, o = {}) {
    const dx = x1 - x0; const dy = y1 - y0; const L = Math.hypot(dx, dy) || 1; const nx = -dy / L; const ny = dx / L;
    const p = this.path();
    if (o.round) {
      const a = Math.atan2(dy, dx);
      p.m(x0 + nx * w0 / 2, y0 + ny * w0 / 2).l(x1 + nx * w1 / 2, y1 + ny * w1 / 2).a(x1, y1, w1 / 2, a + Math.PI / 2, a - Math.PI / 2, true)
        .l(x0 - nx * w0 / 2, y0 - ny * w0 / 2).a(x0, y0, w0 / 2, a - Math.PI / 2, a + Math.PI / 2, true).z();
    } else p.poly([x0 + nx * w0 / 2, y0 + ny * w0 / 2, x1 + nx * w1 / 2, y1 + ny * w1 / 2, x1 - nx * w1 / 2, y1 - ny * w1 / 2, x0 - nx * w0 / 2, y0 - ny * w0 / 2]);
    return this.part(col, p, dx, dy, o);
  }
  /** A stroke in one value (strings, cords, cracks); lw in units, at least 1.6 in the simple form. */
  line(col, lw, path, o = {}) {
    const c = this.c; c.lineCap = o.cap || 'round'; c.lineJoin = 'round';
    c.strokeStyle = col; c.lineWidth = this.small ? Math.max(lw, o.min || 1.6) : lw;
    if (o.alpha != null) c.globalAlpha = o.alpha;
    if (o.dash) c.setLineDash(o.dash);
    c.stroke(path.p || path);
    if (o.dash) c.setLineDash([]);
    if (o.alpha != null) c.globalAlpha = 1;
  }
  /** A stroke painted as a round rod: edge value under, base, then a lit line toward the light. */
  rod(col, lw, path) {
    const T = tones(col); const c = this.c; c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = T.edge; c.lineWidth = lw; c.stroke(path.p);
    const [wx, wy] = this.w(); const n = Math.hypot(wx, wy) || 1; const ox = (wx / n) * lw * 0.16; const oy = (wy / n) * lw * 0.16;
    c.save(); c.translate(ox, oy); c.strokeStyle = col; c.lineWidth = lw * 0.62; c.stroke(path.p);
    c.translate(ox * 1.4, oy * 1.4); c.strokeStyle = T.lit; c.lineWidth = lw * 0.24; c.stroke(path.p); c.restore();
  }
  /** A detail mark (seams, grain, rivets): left out in the simple form, as are marks under the smallest detail. */
  mark(col, lw, path, alpha = 0.45) {
    if (!this.D) return;
    this.line(col, lw, path, { alpha });
  }
  /** A spot of light on metal, glass or a gem. */
  glint(x, y, r, a = 0.9) {
    const c = this.c; const rr = this.small ? r * 1.25 : r;
    const g = c.createRadialGradient(x, y, 0, x, y, rr);
    g.addColorStop(0, rgba(M.white, a)); g.addColorStop(0.55, rgba(M.white, a * 0.45)); g.addColorStop(1, rgba(M.white, 0));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, rr, 0, Math.PI * 2); c.fill();
  }
  /** A soft glow (a spell's light, an ember): the only place an icon glows (style guide 10). */
  glow(x, y, r, col, a = 0.7) {
    const c = this.c; const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(col, a)); g.addColorStop(0.45, rgba(col, a * 0.4)); g.addColorStop(1, rgba(col, 0));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }
  /** A flat shape in one colour (ink on paper, a paper core). */
  flat(col, path, alpha) { return this.fill(col, path, { mode: 'flat', alpha }); }
}

// ------------------------------------------------------------------ shared parts
const TAU = Math.PI * 2;
const D45 = Math.PI / 4;
/** A mass a little wider in the simple form (style guide 7.2: below 32 px details go and thin parts grow). */
const wd = (K, w) => (K.small ? w * 1.22 : w);
/** A star or spark: n points, outer r, inner ratio. */
function starPath(K, x, y, r, n, inner = 0.42, rot = -Math.PI / 2) {
  const p = K.path();
  for (let i = 0; i < n * 2; i++) { const a = rot + (i * Math.PI) / n; const rr = i % 2 ? r * inner : r; (i ? p.l(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : p.m(x + Math.cos(a) * rr, y + Math.sin(a) * rr)); }
  return p.z();
}
/** A four-point twinkle of light. */
function twinkle(K, x, y, r, col = M.lantern) { K.fill(col, starPath(K, x, y, r, 4, 0.3)); }
/** Short motion lines in paper. */
function streaks(K, list, a = 0.8, lw = 2.4) { for (const [x0, y0, x1, y1] of list) K.line(rgba(M.paper, a), lw, K.path().m(x0, y0).l(x1, y1)); }
/** A flame from base (x, y), w wide and h tall, its tip leaning right by lean, a side tongue on the left. */
function flamePath(K, x, y, w, h, lean = 0) {
  return K.path().m(x - w * 0.46, y - h * 0.2)
    .c(x - w * 0.56, y + h * 0.06, x + w * 0.5, y + h * 0.1, x + w * 0.5, y - h * 0.2)
    .c(x + w * 0.5, y - h * 0.48, x + w * 0.16 + lean * 0.4, y - h * 0.62, x + lean, y - h)
    .c(x - w * 0.02 + lean * 0.3, y - h * 0.74, x - w * 0.08, y - h * 0.6, x - w * 0.12, y - h * 0.5)
    .c(x - w * 0.2, y - h * 0.58, x - w * 0.3, y - h * 0.64, x - w * 0.4, y - h * 0.74)
    .c(x - w * 0.36, y - h * 0.52, x - w * 0.62, y - h * 0.4, x - w * 0.46, y - h * 0.2).z();
}
/** A painted flame: ember body, a flame tongue inside, a lantern core (a paper heart in the full form). */
function flame(K, x, y, w, h, lean = 0) {
  K.fill(M.ember, flamePath(K, x, y, w, h, lean));
  K.fill(M.flame, flamePath(K, x + w * 0.04, y - h * 0.02, w * 0.66, h * 0.72, lean * 0.6), { k: 0.7 });
  K.fill(M.lantern, flamePath(K, x + w * 0.06, y - h * 0.03, w * 0.36, h * 0.42, lean * 0.3), { mode: 'flat' });
  if (K.D) K.flat(M.paper, K.path().e(x + w * 0.06, y - h * 0.12, w * 0.1, h * 0.12, 0), 0.85);
}
/** A drop of liquid, point up, round end r at (x, y). */
function dropPath(K, x, y, r) {
  return K.path().m(x, y - r * 2.2).c(x + r * 0.45, y - r * 1.3, x + r, y - r * 0.7, x + r, y).a(x, y, r, 0, Math.PI).c(x - r, y - r * 0.7, x - r * 0.45, y - r * 1.3, x, y - r * 2.2).z();
}
function drop(K, x, y, r, col) { K.fill(col, dropPath(K, x, y, r)); K.glint(x + r * 0.35, y - r * 0.5, r * 0.45, 0.75); }
/** A puff of smoke: overlapping rounds. */
function puff(K, list, col = M.smoke) { const p = K.path(); for (const [x, y, r] of list) p.m(x + r, y).a(x, y, r, 0, TAU); K.fill(col, p); }
/** A knife pointing to the frame's -y: blade from y = -len to y = 0, guard, grip, pommel (the 45-degree turn is the caller's). */
function knife(K, len, w, o = {}) {
  const bl = o.blade || M.steel; w = wd(K, w);
  const p = K.path().m(0, -len).c(w * 0.44, -len * 0.8, w * 0.56, -len * 0.38, w * 0.5, 0).l(-w * 0.5, 0).c(-w * 0.54, -len * 0.42, -w * 0.3, -len * 0.82, 0, -len).z();
  K.part(bl, p, 0, 1);
  if (K.D) K.mark(tones(bl).edge, 1.2, K.path().m(0, -len * 0.8).l(0, -2.5), 0.45);
  const gw = o.guardW || w * 1.1;
  K.seg(o.guard || M.brass, -gw, 1.8, gw, 1.8, wd(K, 3.8), wd(K, 3.8), { round: true });
  const gl = o.grip0 || 11;
  K.seg(o.grip || M.leather, 0, 3.4, 0, 3.4 + gl, wd(K, 4.6), wd(K, 4.2));
  if (K.D) for (let i = 0; i < Math.floor(gl / 3.4); i++) K.mark(M.leatherD, 1.1, K.path().m(-2.2, 5 + i * 3.3).l(2.2, 6.4 + i * 3.3), 0.6);
  K.fill(o.guard || M.brass, K.path().a(0, 3.4 + gl + 2, wd(K, 3.1), 0, TAU));
  K.glint(-w * 0.14, -len * 0.62, 2.4, 0.8);
}
/** An arrow along the frame's -y: head at y = -len, nock at y = 0. */
function arrow(K, len, o = {}) {
  K.seg(o.shaft || M.woodL, 0, -len + 8, 0, 0, wd(K, 3.4), wd(K, 3.4));
  const hw = wd(K, o.hw || 5.4);
  const hp = o.barbed
    ? K.path().m(0, -len - 1).l(hw, -len + 9).l(hw * 0.35, -len + 7).l(hw * 1.05, -len + 13).l(0, -len + 9).l(-hw * 1.05, -len + 13).l(-hw * 0.35, -len + 7).l(-hw, -len + 9).z()
    : K.path().m(0, -len - 1).l(hw, -len + 10).l(hw * 0.3, -len + 8).l(-hw * 0.3, -len + 8).l(-hw, -len + 10).z();
  K.part(o.head || M.iron, hp, 0, 1);
  const f = o.fletch || M.feather;
  for (const s of [-1, 1]) K.part(f, K.path().m(s * 1.2, -11).q(s * 7.5, -8, s * 6.4, 2).l(s * 1.2, -1).z(), 0, 1);
  if (K.D) K.mark(tones(f).edge, 1, K.path().m(0, -10).l(0, 1), 0.5);
}
/** A recurve bow standing at x, limbs from y0 to y1, drawn to the left (string on the left). */
function bow(K, x, y0, y1, o = {}) {
  const mid = (y0 + y1) / 2; const h = y1 - y0; const bend = o.bend ?? h * 0.34;
  const limb = K.path().m(x - 3, y0 - 1).q(x + 3, y0 + 3, x + bend * 0.62, y0 + h * 0.2).q(x + bend, mid - h * 0.12, x + bend, mid)
    .q(x + bend, mid + h * 0.12, x + bend * 0.62, y1 - h * 0.2).q(x + 3, y1 - 3, x - 3, y1 + 1);
  K.rod(o.wood || M.woodL, wd(K, o.lw || 5), limb);
  K.seg(o.grip || M.leather, x + bend - 0.5, mid - 5, x + bend - 0.5, mid + 5, wd(K, 6.4), wd(K, 6.4));
  const sx = o.draw != null ? o.draw : x - 2;
  K.line(rgba(M.linen, 0.95), wd(K, 1.4), K.path().m(x - 2.6, y0 + 0.4).l(sx, mid).l(x - 2.6, y1 - 0.4));
}
/** A round shield face at (x, y), radius r, boss and rim. */
function roundShield(K, x, y, r, col = M.wood, rim = M.iron) {
  K.fill(rim, K.path().a(x, y, r, 0, TAU));
  K.fill(col, K.path().a(x, y, r * 0.84, 0, TAU), { k: 0.8 });
  if (K.D) for (const a of [-0.9, 0.1, 1.1]) K.mark(tones(col).edge, 1.2, K.path().m(x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82).l(x - Math.cos(a) * r * 0.82, y - Math.sin(a) * r * 0.82), 0.35);
  K.fill(rim, K.path().a(x, y, r * 0.3, 0, TAU));
  K.glint(x + r * 0.12, y - r * 0.12, r * 0.14, 0.8);
}
/** A kite shield, point down, centre x, top y0, bottom y1. */
function kiteShield(K, x, y0, y1, w, col = M.slate, trim = M.brass) {
  const p = K.path().m(x - w / 2, y0 + 3).q(x, y0 - 3, x + w / 2, y0 + 3).c(x + w / 2, y0 + (y1 - y0) * 0.5, x + w * 0.3, y1 - 6, x, y1).c(x - w * 0.3, y1 - 6, x - w / 2, y0 + (y1 - y0) * 0.5, x - w / 2, y0 + 3).z();
  K.fill(trim, p);
  const q = K.path().m(x - w / 2 + 3, y0 + 4.5).q(x, y0, x + w / 2 - 3, y0 + 4.5).c(x + w / 2 - 3, y0 + (y1 - y0) * 0.5, x + w * 0.26, y1 - 8.5, x, y1 - 4).c(x - w * 0.26, y1 - 8.5, x - w / 2 + 3, y0 + (y1 - y0) * 0.5, x - w / 2 + 3, y0 + 4.5).z();
  K.fill(col, q, { k: 0.8 });
}
/** A book in three-quarter view: cover, page block on the right, clasp. */
function book(K, x, y, w, h, col, o = {}) {
  K.fill(M.paper, K.path().m(x + w - 2, y + 3).l(x + w + 4, y + 6).l(x + w + 4, y + h + 2).l(x + w - 2, y + h - 1).z(), { mode: 'flat', tone: 'base' });
  if (K.D) for (let i = 1; i < 4; i++) K.mark(tones(M.paper).edge, 0.8, K.path().m(x + w - 1, y + 3 + i * h / 4.5).l(x + w + 3.5, y + 6 + i * h / 4.5), 0.5);
  K.fill(col, K.path().rr(x, y, w, h, 2.4));
  K.fill(tones(col).edge, K.path().r(x, y, wd(K, 4.2), h), { mode: 'flat' });
  if (o.clasp !== false) { K.fill(M.brass, K.path().rr(x + w - 4, y + h / 2 - 4, 7, 8, 1.6)); }
  if (o.emblem) o.emblem(x + w / 2 + 1, y + h / 2);
  else if (K.D) K.fill(M.brass, K.path().rr(x + w / 2 - 5, y + h / 2 - 7, 11, 14, 2), { mode: 'flat', alpha: 0.55 });
}
/** A glass flask: shape 'round', 'tall', 'flat' or 'squat'; liquid colour; cork. */
function flask(K, shape, liq, o = {}) {
  let body; let fillTo; let neck;
  if (shape === 'tall') { body = K.path().m(27, 15).l(37, 15).l(37, 23).q(43, 26, 43, 33).l(43, 53).q(43, 58, 37, 58).l(27, 58).q(21, 58, 21, 53).l(21, 33).q(21, 26, 27, 23).z(); fillTo = 34; neck = [27, 8, 10, 9]; }
  else if (shape === 'flat') { body = K.path().m(27, 15).l(37, 15).l(37, 21).q(52, 24, 52, 39).q(52, 56, 32, 57).q(12, 56, 12, 39).q(12, 24, 27, 21).z(); fillTo = 36; neck = [26.5, 8, 11, 9]; }
  else if (shape === 'squat') { body = K.path().m(25, 20).l(39, 20).l(39, 26).q(53, 30, 53, 42).q(53, 57, 32, 57).q(11, 57, 11, 42).q(11, 30, 25, 26).z(); fillTo = 38; neck = [25.5, 12, 13, 10]; }
  else { body = K.path().m(27, 14).l(37, 14).l(37, 22).c(49, 25, 53, 34, 51, 44).c(49, 54, 40, 58, 32, 58).c(24, 58, 15, 54, 13, 44).c(11, 34, 15, 25, 27, 22).z(); fillTo = 38; neck = [26.5, 7, 11, 9]; }
  K.fill(M.glass, body, { alpha: 0.62 });
  K.c.save(); K.c.clip(body.p); K.fill(liq, K.path().m(0, fillTo).q(16, fillTo - 3, 32, fillTo).q(48, fillTo + 3, 64, fillTo).l(64, 64).l(0, 64).z()); K.c.restore();
  if (K.D) K.flat(rgba(M.white, 0.5), K.path().m(0, fillTo).q(16, fillTo - 3, 32, fillTo).q(48, fillTo + 3, 64, fillTo).l(64, fillTo + 1.4).q(48, fillTo + 4.4, 32, fillTo + 1.4).q(16, fillTo - 1.6, 0, fillTo + 1.4).z(), 0.45);
  K.fill(o.cork || M.cork, K.path().rr(...neck, 2));
  if (o.cord !== false) K.seg(o.cordCol || M.rope, neck[0] - 1.5, neck[1] + neck[3] + 3.5, neck[0] + neck[2] + 1.5, neck[1] + neck[3] + 3.5, wd(K, 2.8), wd(K, 2.8), { round: true });
  K.glint(shape === 'tall' ? 38 : 42, fillTo - 8, 3.4, 0.95);
  if (K.D) K.line(rgba(M.white, 0.45), 1.6, K.path().m(shape === 'tall' ? 24 : 18, fillTo - 2).q(shape === 'tall' ? 24 : 19, fillTo - 8, shape === 'tall' ? 27 : 24, fillTo - 12));
}
/** A wolf's head in profile facing right (pets, beast roles, the Hall's hawk is apart). */
function wolfHead(K, x, y, s = 1, col = M.fur, o = {}) {
  K.at(x, y, 0, s, () => {
    const head = K.path().m(-16, 10).c(-18, 0, -14, -10, -6, -13).l(-4, -24).l(2, -13).c(6, -13, 9, -11, 12, -8).l(21, -4).c(24, -3, 24, 2, 21, 3).l(12, 5)
      .c(o.open ? 16 : 10, o.open ? 10 : 8, o.open ? 12 : 6, o.open ? 14 : 10, 2, 12).c(-4, 16, -12, 16, -16, 10).z();
    K.fill(col, head);
    K.fill(tones(col).edge, K.path().m(-4, -22).l(1, -14).l(-4, -14).z(), { mode: 'flat' });
    K.fill(M.ink, K.path().e(21.5, -1, 2, 1.8, 0), { mode: 'flat' });
    K.fill(M.lantern, K.path().e(6, -6.5, 2.2, 1.5, -0.2), { mode: 'flat' });
    if (K.D) K.fill(M.ink, K.path().a(6.4, -6.5, 0.9, 0, TAU), { mode: 'flat' });
    if (o.open) { K.fill(M.ink, K.path().m(12, 5).l(19, 4).c(16, 9, 13, 11, 9, 12).z(), { mode: 'flat', alpha: 0.85 }); K.fill(M.bone, K.path().m(14, 5).l(15.5, 8).l(17, 4.6).z(), { mode: 'flat' }); }
    if (o.ruff !== false) K.fill(o.ruffCol || M.furL, K.path().m(-16, 10).c(-22, 4, -20, -6, -12, -8).c(-14, -2, -10, 6, -4, 12).c(-8, 15, -13, 14, -16, 10).z(), { k: 0.8 });
  });
}
/** An eye facing the viewer, almond shaped (open), or closed (a lid line). */
function eye(K, x, y, w, h, o = {}) {
  const p = K.path().m(x - w / 2, y).q(x, y - h, x + w / 2, y).q(x, y + h, x - w / 2, y).z();
  if (o.closed) { K.fill(o.skin || M.cloth, p); K.line(M.ink, wd(K, 2.4), K.path().m(x - w / 2 + 2, y + 0.5).q(x, y + h * 0.55, x + w / 2 - 2, y + 0.5)); return; }
  K.fill(M.paper, p);
  K.c.save(); K.c.clip(p.p);
  K.fill(o.iris || M.water, K.path().a(x + 1, y, h * 0.62, 0, TAU));
  K.fill(M.ink, K.path().a(x + 1, y, h * 0.3, 0, TAU), { mode: 'flat' });
  K.c.restore();
  K.line(rgba(M.ink, 0.85), wd(K, 1.8), K.path().m(x - w / 2, y).q(x, y - h, x + w / 2, y));
  K.glint(x + 3, y - 2.5, 1.8, 0.9);
}
/** A rune ring: a circle with tick marks and an inner sign drawn by fn. */
function runeRing(K, x, y, r, col, lw = 3.4) {
  K.rod(col, wd(K, lw), K.path().a(x, y, r, 0, TAU));
  if (K.D) for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8 + 0.2; K.line(rgba(M.paper, 0.75), 1.4, K.path().m(x + Math.cos(a) * (r - 4), y + Math.sin(a) * (r - 4)).l(x + Math.cos(a) * (r - 7), y + Math.sin(a) * (r - 7))); }
}
/** Sound or voice arcs at (x, y) opening right; broken (cut) when cut is true. */
function arcs(K, x, y, n = 3, o = {}) {
  for (let i = 0; i < n; i++) {
    const r = 7 + i * 6;
    if (o.cut) { K.rod(o.col || M.paper, wd(K, 3), K.path().a(x, y, r, -0.9, -0.18)); K.rod(o.col || M.paper, wd(K, 3), K.path().a(x, y, r, 0.18, 0.9)); }
    else K.rod(o.col || M.paper, wd(K, 3), K.path().a(x, y, r, -0.85, 0.85));
  }
}
/** A spiral of n turns from r0 outward. */
function spiralPath(K, x, y, r0, k, turns, a0 = 0) {
  const p = K.path();
  for (let a = 0; a <= turns * TAU; a += 0.14) { const r = r0 + a * k; const px = x + Math.cos(a + a0) * r; const py = y + Math.sin(a + a0) * r; (a ? p.l(px, py) : p.m(px, py)); }
  return p;
}
/** An ice crystal: six arms with side twigs. */
function crystal(K, x, y, r, col = M.ice) {
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 - Math.PI / 2; const cx = Math.cos(a); const cy = Math.sin(a);
    K.seg(col, x, y, x + cx * r, y + cy * r, wd(K, 4.6), wd(K, 2.4));
    if (K.D || r > 14) for (const s of [-1, 1]) { const b = a + s * 0.75; const m = r * 0.55; K.seg(col, x + cx * m, y + cy * m, x + cx * m + Math.cos(b) * r * 0.32, y + cy * m + Math.sin(b) * r * 0.32, wd(K, 2.8), wd(K, 1.8)); }
  }
  K.fill(M.white, K.path().a(x, y, wd(K, 3.2), 0, TAU), { mode: 'flat' });
}
/** A jaw trap: laid open (a ring of inward teeth round its plate, chained to a stake) or sprung shut (two jaws meeting). */
function jaws(K, x, y, w, open = true, col = M.iron) {
  const rx = w / 2; const ry = w * 0.3;
  if (open) {
    K.rod(M.ironD, wd(K, 2.6), K.path().m(x + rx - 2, y + 2).q(x + rx + 6, y + 10, x + rx + 3, y + 16));
    K.fill(M.ironD, K.path().e(x, y, rx * 0.36, ry * 0.36, 0));
    const n = K.small ? 9 : 14;
    for (let i = 0; i < n; i++) { const a = (i * TAU) / n; const ox = Math.cos(a) * (rx - 1.5); const oy = Math.sin(a) * (ry - 1); const ix = Math.cos(a) * rx * 0.55; const iy = Math.sin(a) * ry * 0.55; const tx = -Math.sin(a) * 2.2; const ty = Math.cos(a) * 1.4; K.fill(M.steel, K.path().m(ox + tx + x, oy + ty + y).l(ix + x, iy + y).l(ox - tx + x, oy - ty + y).z()); }
    K.rod(col, wd(K, 5), K.path().e(x, y, rx, ry, 0, 0, TAU));
  } else {
    const top = K.path().m(x - rx, y).q(x, y - w * 0.5, x + rx, y);
    const bot = K.path().m(x - rx, y).q(x, y + w * 0.36, x + rx, y);
    K.fill(M.ironD, K.path().m(x - rx, y).q(x, y - w * 0.5, x + rx, y).q(x, y + w * 0.36, x - rx, y).z(), { mode: 'flat', alpha: 0.7 });
    const n = K.small ? 5 : 8; const zz = K.path().m(x - rx + 3, y);
    for (let i = 1; i <= n * 2; i++) { const tx = x - rx + 3 + (i * (w - 6)) / (n * 2); zz.l(tx, y + (i % 2 ? -4.4 : 4.4)); }
    K.line(M.steel, wd(K, 2.6), zz);
    K.rod(col, wd(K, 5.4), top); K.rod(col, wd(K, 5.4), bot);
    K.fill(M.ironD, K.path().a(x - rx, y, wd(K, 4), 0, TAU)); K.fill(M.ironD, K.path().a(x + rx, y, wd(K, 4), 0, TAU));
  }
}
/** A coil of rope or a snare loop at (x, y). */
function noose(K, x, y, r, col = M.rope) {
  K.rod(col, wd(K, 4), K.path().e(x, y, r, r * 0.8, 0.2, 0, TAU));
  K.rod(col, wd(K, 4), K.path().m(x + r * 0.7, y - r * 0.6).q(x + r * 1.4, y - r * 1.6, x + r * 0.8, y - r * 2.4));
  K.fill(M.rope, K.path().e(x + r * 0.72, y - r * 0.62, wd(K, 3.4), wd(K, 2.6), 0.6));
}
/** A tied scroll (contracts, quests) or an open sheet. */
function scroll(K, x, y, w, h, o = {}) {
  K.fill(M.parch, K.path().rr(x, y, w, h, 2));
  K.fill(M.paper, K.path().rr(x + 1.5, y + 1.5, w - 3, h - 3, 1.5), { k: 0.7 });
  for (const yy of [y, y + h]) K.fill(M.parch, K.path().e(x + w / 2, yy, w / 2 + 2.6, wd(K, 3.6), 0));
  if (o.lines !== false && K.D) for (let i = 0; i < 4; i++) K.mark(M.ink, 1.3, K.path().m(x + 5, y + 7 + i * (h - 12) / 3.5).l(x + w - 5 - (i % 2) * 4, y + 7 + i * (h - 12) / 3.5), 0.5);
}
/** A wax seal disc with a pressed mark. */
function seal(K, x, y, r, col = M.wax) {
  const p = K.path(); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; const rr = r * (i % 2 ? 0.9 : 1); (i ? p.l(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : p.m(x + Math.cos(a) * rr, y + Math.sin(a) * rr)); }
  K.fill(col, p.z());
  K.fill(tones(col).edge, K.path().a(x, y, r * 0.56, 0, TAU), { mode: 'flat', alpha: 0.55 });
  K.fill(tones(col).lit, starPath(K, x, y, r * 0.42, 4, 0.4), { mode: 'flat', alpha: 0.8 });
}
/** A gem cut in facets, centre (x, y), width w. */
function gem(K, x, y, w, col) {
  const h = w * 0.86;
  const p = K.path().m(x - w * 0.3, y - h * 0.5).l(x + w * 0.3, y - h * 0.5).l(x + w * 0.5, y - h * 0.18).l(x, y + h * 0.5).l(x - w * 0.5, y - h * 0.18).z();
  K.fill(col, p);
  K.flat(tones(col).lit, K.path().m(x - w * 0.3, y - h * 0.5).l(x + w * 0.3, y - h * 0.5).l(x + w * 0.5, y - h * 0.18).l(x - w * 0.5, y - h * 0.18).z(), 0.55);
  K.flat(tones(col).edge, K.path().m(x - w * 0.5, y - h * 0.18).l(x - w * 0.12, y - h * 0.18).l(x, y + h * 0.5).z(), 0.6);
  if (K.D) K.line(rgba(M.white, 0.5), 1, K.path().m(x - w * 0.12, y - h * 0.18).l(x, y - h * 0.5).l(x + w * 0.12, y - h * 0.18).l(x, y + h * 0.5));
  K.glint(x + w * 0.16, y - h * 0.32, w * 0.1, 0.95);
}
/** Coins in a small stack: n coins from (x, y) upward. */
function coinStack(K, x, y, n, w = 16, col = M.gold) {
  for (let i = 0; i < n; i++) { const yy = y - i * 4.4; K.fill(tones(col).edge, K.path().e(x, yy + 1.6, w / 2, 3.4, 0)); K.fill(col, K.path().e(x, yy, w / 2, 3.2, 0)); }
  K.glint(x + w * 0.2, y - (n - 1) * 4.4 - 0.8, 1.6, 0.9);
}
/** A cord knot in a loop around (x, y). */
function knot(K, x, y, r, col = M.rope) {
  K.rod(col, wd(K, 4.2), K.path().m(x - r, y + r * 0.6).c(x - r, y - r * 1.2, x + r, y - r * 1.2, x + r * 0.2, y + r * 0.2).c(x - r * 0.4, y + r * 0.9, x + r * 0.9, y + r * 1.1, x + r * 1.2, y + r * 0.2));
}

// ------------------------------------------------------------------ glyphs
// Each glyph paints one object in the 64-unit box (K: the kit). Keylines (style guide 7.1): square 12-52, round 44
// across, tall 32 x 48, wide 48 x 32; nothing that matters outside 6-58. Weapons lie on the 45-degree diagonal,
// point to the upper right; objects face right.
const G = {};

// ---- Rogue (style guide 6: hood, scarf, two daggers; bladework, shadowcraft, venomcraft)
G.strike = (K) => { // Strike: two knives crossed
  K.at(21, 45, D45, 0.98, () => knife(K, 27, 10, { grip0: 8, guard: M.bronze }));
  K.at(43, 45, -D45, 0.98, () => knife(K, 27, 10, { grip0: 8 }), true);
};
G.jab = (K) => { // Gutting Jab: a long knife thrusting to the upper right, speed lines behind its grip
  K.at(36, 29, D45, 1.2, () => knife(K, 28, 11, { grip0: 9 }));
  streaks(K, [[7, 51, 14, 44], [12, 57, 19, 50], [6, 42, 11, 37]]);
};
G.flourish = (K) => { // Severing Flourish: a curved blade at the end of a wide paper sweep
  K.flat(rgba(M.paper, 0.88), K.path().m(9, 47).q(15, 17, 50, 11).q(25, 24, 15, 51).z());
  K.at(40, 30, D45 + 0.45, 1, () => {
    const p = K.path().m(0, -25).c(wd(K, 10), -17, wd(K, 10), -4, 4.5, 2.5).l(-4, 2.5).c(-1, -6, 0.5, -16, 0, -25).z();
    K.part(M.steel, p, 0, 1);
    K.seg(M.brass, -6.5, 3.4, 6.5, 3.4, wd(K, 3.6), wd(K, 3.6), { round: true });
    K.seg(M.leather, 0, 4.6, 0, 14, wd(K, 4.4), wd(K, 4));
    K.glint(3, -13, 2.2, 0.8);
  });
};
G.shadowstep = (K) => { // Shadowstep Strike: a knife thrust out of a cloud of shadow
  puff(K, [[20, 44, 11], [12, 38, 7], [28, 50, 8], [14, 50, 7]], M.smoke);
  K.flat(rgba(M.ink, 0.35), K.path().a(20, 45, 7, 0, TAU));
  K.at(37, 29, D45, 1.15, () => knife(K, 25, 11, { grip0: 8, blade: M.steel }));
};
G.throat_jab = (K) => { // Throat Jab: a knuckled fist striking, the voice arcs ahead cut off
  arcs(K, 39, 33, 3, { cut: true });
  K.at(24, 33, 0, 1, () => {
    const fist = K.path().m(-12, -9).q(-6, -13, 4, -12).q(11, -12, 12, -6).l(12, 7).q(11, 12, 4, 12).l(-6, 12).q(-12, 12, -12, 6).z();
    K.fill(M.leather, fist);
    K.fill(M.iron, K.path().rr(10, -11, wd(K, 4.6), 22, 2));
    if (K.D) for (const y of [-5, 0, 5]) K.mark(M.leatherD, 1.2, K.path().m(4, y).l(10, y), 0.6);
    K.seg(M.leatherD, -20, -2, -11, -2, wd(K, 9), wd(K, 10));
  });
};
G.open_vein = (K) => { // Open Vein: a hooked knife and three dark drops (rust, never red: D120)
  K.at(38, 28, D45 + 0.15, 0.95, () => {
    const p = K.path().m(0, -24).c(9, -24, 12, -14, 7, -8).c(4, -5, 4, -1, 4.6, 2.4).l(-4.6, 2.4).c(-4, -8, -6, -20, 0, -24).z();
    K.part(M.steel, p, 0, 1);
    K.fill(tones(M.steel).edge, K.path().m(0, -20).c(5, -20, 7, -15, 4, -11).c(1, -13, 0, -16, 0, -20).z(), { mode: 'flat' });
    K.seg(M.brass, -6, 3.4, 6, 3.4, wd(K, 3.4), wd(K, 3.4), { round: true });
    K.seg(M.leather, 0, 4.6, 0, 14, wd(K, 4.4), wd(K, 4));
  });
  for (const [x, y, r] of [[15, 44, 4.2], [24, 53, 3.4], [12, 56, 2.6]]) drop(K, x, y, wd(K, r), M.blood);
};
G.temple_blow = (K) => { // Temple Blow: a knife turned pommel first, struck, with three twinkles of a stun
  K.at(38, 38, D45 + Math.PI, 0.92, () => knife(K, 22, 9, { grip0: 10, guard: M.iron }));
  K.flat(rgba(M.paper, 0.85), starPath(K, 22, 22, wd(K, 9), 8, 0.45));
  for (const [x, y, r] of [[12, 12, 4.4], [29, 9, 3.6], [8, 27, 3.4]]) twinkle(K, x, y, wd(K, r));
};
G.smoke_veil = (K) => { // Smoke Veil: a hanging veil of cloth breaking into smoke at its hem
  const v = K.path().m(14, 12).q(32, 6, 50, 12).l(50, 30).c(46, 36, 42, 30, 38, 36).c(34, 42, 30, 34, 26, 40).c(22, 44, 18, 36, 14, 40).z();
  K.fill(M.slate, v);
  if (K.D) for (const x of [22, 31, 41]) K.mark(tones(M.slate).lit, 1.3, K.path().m(x, 12).q(x + 2, 24, x - 1, 34), 0.5);
  K.seg(M.brass, 12, 12, 52, 12, wd(K, 3.4), wd(K, 3.4), { round: true });
  puff(K, [[18, 46, 6.5], [29, 49, 8], [41, 45, 7], [24, 56, 5], [37, 56, 5.5], [48, 53, 4.5]], M.smokeL);
};
G.whirl = (K) => { // Whirling Edges: a knife across a ring of motion, the ring's two arrows turning round
  for (const [a0, a1] of [[-2.75, -0.55], [0.4, 2.6]]) {
    K.rod(M.paper, wd(K, 4), K.path().a(32, 32, 21, a0, a1));
    const ax = 32 + Math.cos(a1) * 21; const ay = 32 + Math.sin(a1) * 21; const t = a1 + Math.PI / 2;
    K.fill(M.paper, K.path().m(ax + Math.cos(t) * 6, ay + Math.sin(t) * 6).l(ax + Math.cos(a1) * 5.5, ay + Math.sin(a1) * 5.5).l(ax - Math.cos(a1) * 5.5, ay - Math.sin(a1) * 5.5).z());
  }
  K.at(33, 31, D45, 1.02, () => knife(K, 24, 10, { grip0: 8 }));
};
G.expose = (K) => { // Expose Weakness: a breastplate split by a crack
  const plate = K.path().m(14, 14).q(32, 8, 50, 14).l(50, 34).c(50, 46, 40, 54, 32, 57).c(24, 54, 14, 46, 14, 34).z();
  K.fill(M.iron, plate, { heavy: true });
  K.fill(M.ink, K.path().m(31, 9).l(35, 22).l(29, 30).l(36, 41).l(31, 57).l(28, 57).l(32, 41).l(25, 30).l(31, 22).l(28, 9).z(), { mode: 'flat', alpha: 0.85 });
  if (K.D) { K.mark(tones(M.iron).lit, 1.4, K.path().m(18, 18).q(24, 15, 27, 15), 0.7); K.mark(tones(M.iron).edge, 1.4, K.path().m(17, 34).q(22, 46, 30, 52), 0.6); }
  K.glow(33, 33, 9, M.lantern, 0.35);
};
G.adrenal = (K) => { // Adrenal Surge: twin chevrons surging up out of a burst
  K.flat(rgba(M.paper, 0.4), starPath(K, 32, 40, wd(K, 18), 10, 0.55));
  for (const y of [38, 24]) K.fill(M.lantern, K.path().m(14, y + 10).l(32, y - 6).l(50, y + 10).l(50, y + 17).l(32, y + 2).l(14, y + 17).z());
};
G.vanish = (K) => { // Vanishing Step: a soft boot stepping off, its heel already gone to smoke
  K.at(36, 33, -0.25, 1, () => {
    const b = K.path().m(-8, -20).l(6, -20).l(6, 2).c(12, 3, 20, 6, 20, 12).l(20, 15).l(-6, 15).l(-8, 2).z();
    K.fill(M.leather, b);
    K.fill(M.leatherD, K.path().r(-8, 11, 28, 4), { mode: 'flat' });
    if (K.D) K.mark(M.leatherD, 1.3, K.path().m(-7, -12).l(5, -12), 0.6);
  });
  puff(K, [[18, 44, 9], [11, 36, 6], [14, 53, 6.5], [24, 52, 5.5], [9, 47, 5]], M.smokeL);
};
G.reckoning = (K) => { // Final Reckoning: a knife driven down through a seal, breaking it in two
  K.at(23, 46, -0.35, 1, () => { K.fill(M.wax, K.path().m(0, -10).a(0, 0, 10, -Math.PI / 2, Math.PI / 2, true).l(2, 6).l(-1, 2).l(2, -3).z()); });
  K.at(41, 46, 0.35, 1, () => { K.fill(M.wax, K.path().m(0, -10).a(0, 0, 10, -Math.PI / 2, Math.PI / 2).l(-2, 6).l(1, 2).l(-2, -3).z()); });
  K.at(32, 26, Math.PI, 1.1, () => knife(K, 24, 11, { grip0: 9 }));
};
G.thousand_cuts = (K) => { // Thousand Cuts: four slashes fanned across, a small knife leading them
  for (let i = 0; i < 4; i++) K.flat(rgba(M.paper, 0.9 - i * 0.1), K.path().m(10 + i * 7, 54 - i * 2).q(18 + i * 8, 30 - i * 3, 36 + i * 6, 12 + i * 2).q(21 + i * 8, 32 - i * 2, 13 + i * 7, 55 - i * 2).z());
  K.at(48, 16, D45, 0.6, () => knife(K, 20, 9, { grip0: 8 }));
};
G.rupture_venom = (K) => { // Rupture Venom: a cracked vial bursting green venom
  K.at(30, 36, -0.35, 1, () => {
    const v = K.path().m(-6, -18).l(6, -18).l(6, -10).q(12, -6, 12, 2).l(12, 14).q(12, 20, 6, 20).l(-6, 20).q(-12, 20, -12, 14).l(-12, 2).q(-12, -6, -6, -10).z();
    K.fill(M.glass, v, { alpha: 0.6 });
    K.c.save(); K.c.clip(v.p); K.fill(M.poison, K.path().r(-14, 0, 28, 22)); K.c.restore();
    K.fill(M.cork, K.path().rr(-5.5, -24, 11, 7, 1.6));
    K.line(M.ink, wd(K, 1.8), K.path().m(8, -6).l(3, 2).l(9, 8).l(4, 16));
  });
  for (const [x, y, r] of [[49, 22, 4.6], [53, 36, 3.2], [43, 12, 3]]) drop(K, x, y, wd(K, r), M.poison);
  K.flat(rgba(M.poison, 0.6), starPath(K, 43, 30, wd(K, 8), 7, 0.4));
};
G.ghostblade = (K) => { // Ghostblade Rush: a knife and its pale echo behind it
  K.at(27, 39, D45, 1.08, () => knife(K, 24, 11, { blade: M.arcaneL, guard: M.smokeL, grip: M.smoke }));
  K.at(38, 28, D45, 1.08, () => knife(K, 24, 11, { grip0: 9 }));
};
G.bloodprice = (K) => { // Bloodprice Gambit: a struck coin, a dark drop paid onto it
  K.fill(M.gold, K.path().e(27, 39, 16, 17, 0));
  K.fill(M.brass, K.path().e(27, 39, 11.5, 12.5, 0), { mode: 'far' });
  K.fill(M.gold, K.path().e(27.6, 38.4, 10.4, 11.4, 0), { k: 0.8 });
  K.glint(34, 30, 2.8, 0.9);
  drop(K, 44, 30, wd(K, 7.4), M.blood);
};

// ---- Mage (style guide 6: hat, beard, staff with a lantern orb; pyromancy, rimecraft, arcanism; arcane is periwinkle)
G.spark = (K) => { // Spark: a small arcane spark with motes
  K.glow(32, 32, 20, M.arcaneL, 0.55);
  K.fill(M.arcaneL, starPath(K, 32, 32, wd(K, 17), 4, 0.28));
  K.fill(M.white, starPath(K, 32, 32, wd(K, 8), 4, 0.35), { mode: 'flat' });
  for (const [x, y, r] of [[48, 16, 2.6], [15, 47, 2.2], [50, 46, 1.8]]) K.fill(M.arcaneL, K.path().a(x, y, wd(K, r), 0, TAU));
};
G.ember_bolt = (K) => { // Ember Bolt: a ball of fire flying to the upper right, its flame streaming behind
  K.at(29, 37, D45 + 0.05, 1, () => {
    const p = K.path().m(0, 24).c(-8, 14, -12, 2, -8, -8).c(-5, -15, 5, -15, 8, -8).c(12, 2, 8, 14, 0, 24).z();
    K.part(M.ember, p, 0, 1);
    K.fill(M.flame, K.path().m(0, 15).c(-5, 8, -6, -1, -4, -6).c(-2, -10, 2, -10, 4, -6).c(6, -1, 5, 8, 0, 15).z(), { mode: 'flat' });
  });
  K.glow(41, 24, 15, M.lantern, 0.55);
  K.fill(M.flame, K.path().a(41, 24, wd(K, 9.5), 0, TAU));
  K.fill(M.lantern, K.path().a(42.2, 22.8, wd(K, 5.8), 0, TAU), { mode: 'flat' });
  if (K.D) K.flat(M.paper, K.path().a(43, 22, 2.6, 0, TAU), 0.9);
};
G.frost_lance = (K) => { // Frost Lance: a faceted lance of ice on the diagonal
  K.at(32, 32, D45, 1, () => {
    const w = wd(K, 6.2);
    K.part(M.ice, K.path().m(0, -28).l(w, -10).l(w * 0.7, 25).l(-w * 0.7, 25).l(-w, -10).z(), 0, 1);
    K.flat(rgba(M.white, 0.55), K.path().m(0, -28).l(-w, -10).l(-w * 0.7, 25).l(-1, 25).l(-1.2, -10).z());
    if (K.D) K.mark(tones(M.frost).edge, 1, K.path().m(0.5, -24).l(1, 22), 0.5);
    for (const [y, s] of [[10, 1], [17, -1]]) K.part(M.frost, K.path().m(s * 3.5, y).l(s * 11, y + 3).l(s * 3.6, y + 7).z(), 0, 1);
  });
  K.glint(42, 21, 2.6, 0.9);
};
G.arcane_ward = (K) => { // Arcane Ward: a ring of warding light around a periwinkle shield of air
  K.glow(32, 33, 24, M.arcaneL, 0.4);
  K.fill(M.arcane, K.path().a(32, 33, 18, 0, TAU), { alpha: 0.9 });
  K.fill(M.arcaneL, K.path().a(33, 32, 12, 0, TAU), { k: 0.7 });
  runeRing(K, 32, 33, 21, M.arcaneL, 3.4);
  K.fill(M.white, starPath(K, 33, 32, wd(K, 7), 4, 0.35), { mode: 'flat', alpha: 0.9 });
};
G.rime_burst = (K) => { // Rime Burst: a frost crystal bursting, shards flying out
  for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8 + 0.4; K.at(32 + Math.cos(a) * 22, 32 + Math.sin(a) * 22, a + Math.PI / 2, 1, () => K.part(M.frost, K.path().m(0, -4.5).l(2.4, 1).l(0, 4).l(-2.4, 1).z(), 0, 1)); }
  crystal(K, 32, 32, 16, M.ice);
};
G.living_flame = (K) => { // Living Flame: a tall flame curling up from a coal
  K.fill(M.emberD, K.path().e(32, 52, 12, 4.5, 0));
  flame(K, 32, 52, 28, 42, 5);
};
G.spellsnap = (K) => { // Spellsnap: a wand snapped in two, a spark at the break
  K.at(22, 40, D45, 1, () => { K.seg(M.woodL, 0, 14, 0, -6, wd(K, 5), wd(K, 4.6)); K.fill(M.woodL, K.path().m(-2.3, -6).l(-1, -9).l(0.6, -6.5).l(2.3, -8.5).l(2.3, -6).z()); });
  K.at(42, 22, D45 + 0.35, 1, () => { K.seg(M.woodL, 0, 4, 0, -12, wd(K, 4.6), wd(K, 4)); K.fill(M.arcaneL, K.path().a(0, -14, wd(K, 4.2), 0, TAU)); });
  K.glow(33, 31, 11, M.arcaneL, 0.6);
  K.fill(M.white, starPath(K, 33, 31, wd(K, 8), 5, 0.38), { mode: 'flat' });
};
G.hexbind = (K) => { // Hexbind: a hex sign bound round with cord
  K.fill(M.arcane, starPath(K, 32, 32, wd(K, 18), 6, 0.6, 0));
  K.fill(M.arcaneL, K.path().a(32, 32, wd(K, 8), 0, TAU), { k: 0.6 });
  K.rod(M.rope, wd(K, 3.6), K.path().m(10, 22).c(26, 30, 40, 16, 54, 26));
  K.rod(M.rope, wd(K, 3.6), K.path().m(10, 44).c(26, 34, 40, 50, 54, 40));
  K.fill(M.rope, K.path().e(32, 33, wd(K, 4), wd(K, 5), 0.3));
};
G.cinder_storm = (K) => { // Cinder Storm: a dark cloud raining cinders
  for (const [x, y] of [[17, 46], [31, 52], [45, 44]]) K.at(x, y, Math.PI - 0.35, 1, () => { K.fill(M.ember, dropPath(K, 0, 0, wd(K, 4.2))); K.fill(M.lantern, K.path().a(0, -1, wd(K, 2), 0, TAU), { mode: 'flat' }); });
  puff(K, [[22, 24, 10], [36, 20, 12], [47, 27, 8], [14, 30, 6.5]], M.smoke);
  if (K.D) K.flat(rgba(M.ember, 0.45), K.path().e(32, 31, 16, 3.4, 0));
};
G.mana_siphon = (K) => { // Mana Siphon: a whirl of water-blue drawn into a cupped hand of light
  K.rod(M.waterL, wd(K, 4), spiralPath(K, 33, 28, 2, 1.5, 2.1, 0));
  for (const [x, y, r] of [[52, 14, 2.6], [12, 18, 2.2], [53, 34, 2]]) K.fill(M.waterL, K.path().a(x, y, wd(K, r), 0, TAU));
  K.fill(M.arcaneL, K.path().m(14, 46).q(32, 60, 50, 46).q(48, 54, 32, 57).q(16, 54, 14, 46).z());
};
G.glacial_tomb = (K) => { // Glacial Tomb: a block of ice, a small figure held still inside
  const p = K.path().m(16, 18).l(40, 12).l(50, 20).l(50, 50).l(26, 56).l(16, 48).z();
  K.fill(M.frost, p);
  K.flat(rgba(M.white, 0.4), K.path().m(16, 18).l(40, 12).l(50, 20).l(26, 26).z());
  K.flat(rgba(M.water, 0.5), K.path().m(26, 26).l(50, 20).l(50, 50).l(26, 56).z());
  K.fill(M.dusk, K.path().e(34, 31, 3.4, 3.6, 0).m(30, 36).l(38, 36).l(39, 48).l(29, 48).z(), { mode: 'flat', alpha: 0.5 });
  K.glint(44, 18, 2.4, 0.9);
};
G.pyre_comet = (K) => { // Pyre Comet: a burning stone falling from the upper right, its fire streaming back
  const tail = K.path().m(17, 34).c(26, 22, 40, 10, 56, 6).c(48, 16, 44, 24, 42, 28).c(48, 26, 52, 24, 56, 22).c(46, 34, 38, 44, 31, 48).z();
  K.fill(M.ember, tail);
  K.fill(M.flame, K.path().m(22, 37).c(30, 26, 42, 16, 52, 12).c(42, 22, 38, 30, 30, 43).z(), { mode: 'flat' });
  K.fill(M.stoneD, K.path().a(23, 42, wd(K, 11.5), 0, TAU), { heavy: true });
  K.fill(M.ember, K.path().m(25, 31).q(33, 32, 34, 41).q(30, 39, 25, 31).z(), { mode: 'flat' });
  K.fill(M.lantern, K.path().a(28, 37, wd(K, 3.6), 0, TAU), { mode: 'flat' });
  if (K.D) K.mark(M.ink, 1.3, K.path().m(16, 44).l(20, 46).l(19, 50), 0.5);
};
G.starlance = (K) => { // Starlance Barrage: three lances of light in a fan
  for (const [x, y, s] of [[24, 42, 0.85], [32, 34, 1], [40, 44, 0.8]]) K.at(x, y, D45, s, () => {
    K.part(M.arcaneL, K.path().m(0, -24).l(wd(K, 3.6), -4).l(0, 18).l(-wd(K, 3.6), -4).z(), 0, 1);
    K.fill(M.white, K.path().m(0, -20).l(1.4, -4).l(0, 8).l(-1.4, -4).z(), { mode: 'flat', alpha: 0.85 });
  });
  twinkle(K, 50, 14, wd(K, 5), M.white);
};
G.conflagrant = (K) => { // Conflagrant Core: a sphere of fire inside a corona of flame tongues
  K.glow(32, 33, 26, M.flame, 0.5);
  K.fill(M.ember, starPath(K, 32, 33, wd(K, 23), 9, 0.62, -0.3));
  K.fill(M.flame, starPath(K, 32, 33, wd(K, 18), 9, 0.7, 0.05), { k: 0.6 });
  K.fill(M.ember, K.path().a(32, 33, wd(K, 12), 0, TAU));
  K.fill(M.lantern, K.path().a(33.4, 31.6, wd(K, 7), 0, TAU), { mode: 'flat' });
  K.fill(M.paper, K.path().a(34, 31, wd(K, 3.2), 0, TAU), { mode: 'flat' });
};
G.glacier_spike = (K) => { // Glacier Spike: a great spike of ice breaking up out of the ground
  K.fill(M.frost, K.path().m(10, 54).l(18, 46).l(26, 50).l(38, 44).l(54, 54).z());
  K.part(M.ice, K.path().m(31, 7).l(41, 30).l(38, 52).l(24, 52).l(22, 30).z(), 0, 1);
  K.flat(rgba(M.white, 0.5), K.path().m(31, 7).l(22, 30).l(24, 52).l(30, 52).l(30, 28).z());
  K.part(M.frost, K.path().m(17, 30).l(23, 40).l(21, 52).l(14, 52).z(), 0, 1);
  K.part(M.frost, K.path().m(47, 34).l(49, 52).l(40, 52).l(42, 42).z(), 0, 1);
  K.glint(36, 20, 2.4, 0.9);
};
G.hourglass_rev = (K) => { // Hourglass Reversal: a tilted hourglass, its sand running back up
  K.at(32, 32, 0.45, 1, () => {
    K.fill(M.wood, K.path().rr(-15, -24, 30, 5, 2)); K.fill(M.wood, K.path().rr(-15, 19, 30, 5, 2));
    const gl = K.path().m(-11, -19).l(11, -19).q(11, -8, 2, 0).q(11, 8, 11, 19).l(-11, 19).q(-11, 8, -2, 0).q(-11, -8, -11, -19).z();
    K.fill(M.glass, gl, { alpha: 0.6 });
    K.fill(M.ochre, K.path().m(-9, -17).l(9, -17).q(8, -10, 0, -4).q(-8, -10, -9, -17).z());
    K.fill(M.ochre, K.path().m(0, 16).l(-5, 19).l(5, 19).z(), { mode: 'flat' });
    for (const s of [-1, 1]) K.seg(M.woodD, s * 13, -19, s * 13, 19, wd(K, 2.6), wd(K, 2.6));
  });
  K.rod(M.paper, wd(K, 2.6), K.path().a(32, 32, 26, 2.2, 3.4));
  K.fill(M.paper, K.path().m(5, 24).l(10, 16).l(14, 25).z(), { mode: 'flat' });
};
G.chrono_sigil = (K) => { // Chrono Sigil: a dial of light with one hand held still
  K.fill(M.arcane, K.path().a(32, 32, 19, 0, TAU));
  K.fill(M.arcaneL, K.path().a(32.5, 31.5, 14, 0, TAU), { k: 0.7 });
  for (let i = 0; i < 12; i++) { const a = (i * TAU) / 12; if (K.D || i % 3 === 0) K.line(M.ink, i % 3 ? 1.4 : 2.4, K.path().m(32 + Math.cos(a) * 11, 32 + Math.sin(a) * 11).l(32 + Math.cos(a) * 14, 32 + Math.sin(a) * 14)); }
  K.seg(M.ink, 32, 32, 41, 23, wd(K, 3), wd(K, 1.8), { mode: 'flat' });
  K.fill(M.brass, K.path().a(32, 32, wd(K, 2.8), 0, TAU));
  runeRing(K, 32, 32, 23, M.arcaneL, 2.6);
};
G.mirrorshade = (K) => { // Mirrorshade: a hand mirror with a pale second image beside it
  K.at(24, 34, -0.3, 0.86, () => { K.fill(M.arcaneL, K.path().e(0, -6, 11, 14, 0), { alpha: 0.45 }); K.seg(M.arcaneL, 0, 8, 0, 22, 5, 4, { alpha: 0.45 }); });
  K.at(38, 32, 0.15, 1, () => {
    K.seg(M.woodD, 0, 9, 0, 24, wd(K, 5), wd(K, 4.4), { round: true });
    K.fill(M.brass, K.path().e(0, -6, 12.5, 15.5, 0));
    K.fill(M.arcaneL, K.path().e(0.5, -6.5, 9, 12, 0), { k: 0.7 });
    K.flat(rgba(M.white, 0.55), K.path().m(-5, -14).l(-1, -18).l(4, -2).l(0, 2).z());
  });
};

// ---- Hunter (style guide 6: hood, cloak, quiver, bow; beastbond, marksmanship, wildcraft)
G.auto_shot = (K) => { // Auto Shot: a bow with an arrow on the string
  bow(K, 24, 10, 54, { bend: 16 });
  K.at(32, 32, Math.PI / 2, 1, () => arrow(K, 26, { hw: 4.6 }));
};
G.keen_shot = (K) => { // Keen Shot: an arrow in flight, sight marks ahead of its point
  K.at(29, 35, D45, 1.25, () => arrow(K, 34, { hw: 6 }));
  if (K.D) for (let i = 0; i < 3; i++) K.line(rgba(M.paper, 0.75), 2.2, K.path().m(50 + i * 3.4, 14 - i * 3.4).l(51.6 + i * 3.4, 12.4 - i * 3.4));
};
G.barbed_arrow = (K) => { // Barbed Arrow: a barbed head and dark drops below it
  K.at(32, 32, D45, 1.08, () => arrow(K, 32, { barbed: true, hw: 5.4 }));
  for (const [x, y, r] of [[44, 34, 3.6], [52, 42, 2.8]]) drop(K, x, y, wd(K, r), M.blood);
};
G.mark_prey = (K) => { // Mark Prey: a hunter's mark painted on, a ring with four notches and a dot
  K.rod(M.paper, wd(K, 5), K.path().a(32, 32, 16, 0, TAU));
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + D45; K.seg(M.paper, 32 + Math.cos(a) * 12, 32 + Math.sin(a) * 12, 32 + Math.cos(a) * 25, 32 + Math.sin(a) * 25, wd(K, 4.6), wd(K, 2.4)); }
  K.fill(M.ochre, K.path().a(32, 32, wd(K, 5), 0, TAU));
};
G.mend_companion = (K) => { // Mend Companion: a paw wrapped in a bandage, a leaf on it
  K.fill(M.fur, K.path().e(32, 41, 14, 12, 0));
  for (const [x, y] of [[17, 25], [26, 18], [38, 18], [47, 25]]) K.fill(M.fur, K.path().e(x, y, wd(K, 5.4), wd(K, 6.6), (x - 32) * 0.02));
  K.fill(M.linen, K.path().m(17, 38).q(32, 33, 47, 38).l(47, 45).q(32, 40, 17, 45).z());
  if (K.D) K.mark(tones(M.linen).edge, 1.1, K.path().m(22, 40).l(25, 44).m(30, 38.5).l(33, 42.5).m(38, 39).l(41, 43), 0.6);
  K.at(46, 46, -0.6, 0.8, () => K.part(M.leaf, K.path().m(0, -10).q(7, -3, 0, 8).q(-7, -3, 0, -10).z(), 0, 1));
};
G.muzzle_shot = (K) => { // Muzzle Shot: a blunt shot striking, the voice arcs ahead cut off
  arcs(K, 40, 33, 3, { cut: true });
  K.at(26, 33, Math.PI / 2, 1, () => {
    K.seg(M.woodL, 0, -8, 0, 18, wd(K, 3.4), wd(K, 3.4));
    K.fill(M.iron, K.path().rr(-5.6, -18, 11.2, 11, 4));
    for (const s of [-1, 1]) K.part(M.feather, K.path().m(s * 1.2, 8).q(s * 7.5, 11, s * 6.4, 21).l(s * 1.2, 18).z(), 0, 1);
  });
};
G.snare_trap = (K) => { // Snare Trap: a running loop of rope laid on the ground, tied to a bent stick
  K.seg(M.wood, 14, 52, 22, 16, wd(K, 4.6), wd(K, 3.4));
  K.rod(M.rope, wd(K, 3.4), K.path().m(21, 19).q(34, 16, 40, 30));
  K.rod(M.rope, wd(K, 4.4), K.path().e(38, 44, 15, 8, -0.1, 0, TAU));
  K.fill(M.rope, K.path().e(40, 33, wd(K, 4), wd(K, 3.2), 0.4));
  if (K.D) K.mark(tones(M.rope).edge, 1.2, K.path().m(38, 31).l(42, 35), 0.7);
};
G.field_dressing = (K) => { // Field Dressing: a rolled bandage with a leaf pinned on it
  K.fill(M.linen, K.path().rr(12, 22, 34, 23, 9));
  K.fill(M.cloth, K.path().e(45, 33.5, 8, 11.5, 0));
  K.fill(M.linen, K.path().e(45, 33.5, 4.6, 7.6, 0), { mode: 'flat', tone: 'edge' });
  if (K.D) for (const x of [19, 26, 33]) K.mark(tones(M.linen).edge, 1.2, K.path().m(x, 23).q(x + 3, 33, x, 44), 0.5);
  K.at(25, 32, -0.5, 1, () => { K.part(M.leaf, K.path().m(0, -12).q(8, -4, 0, 9).q(-8, -4, 0, -12).z(), 0, 1); if (K.D) K.mark(M.leafD, 1.1, K.path().m(0, -9).l(0, 7), 0.7); });
};
G.volley_rain = (K) => { // Volley Rain: three arrows falling at a slant
  for (const [x, y] of [[19, 26], [33, 34], [47, 25]]) K.at(x, y, Math.PI - 0.4, 0.95, () => arrow(K, 28, { hw: 5.6 }));
  if (K.D) K.flat(rgba(M.paper, 0.25), K.path().e(33, 56, 20, 2.6, 0));
};
G.feign = (K) => { // Feign Stillness: a shut eye with its lashes down, a leaf fallen on the brow
  K.fill(M.paper, K.path().m(8, 36).q(32, 14, 56, 36).q(32, 50, 8, 36).z());
  K.fill(M.clay, K.path().m(8, 36).q(32, 14, 56, 36).q(32, 31, 8, 36).z(), { k: 0.7 });
  K.line(M.ink, wd(K, 3.4), K.path().m(9, 36).q(32, 47, 55, 36));
  for (const [x, y] of [[17, 40], [25, 43], [33, 44.5], [41, 43], [48, 40]]) K.line(M.ink, wd(K, 2.4), K.path().m(x, y).l(x - 1.2, y + 6));
  K.at(40, 18, 0.9, 1, () => { K.part(M.leaf, K.path().m(0, -11).q(8, -3, 0, 9).q(-8, -3, 0, -11).z(), 0, 1); if (K.D) K.mark(M.leafD, 1.1, K.path().m(0, -8).l(0, 7), 0.7); });
};
G.savage_order = (K) => { // Savage Order: a wolf's head snarling, jaws open
  wolfHead(K, 30, 34, 1.15, M.fur, { open: true });
};
G.rapid_volley = (K) => { // Rapid Volley: three arrows fanned, flying fast
  for (const [a, s, y] of [[D45 - 0.34, 0.95, 39], [D45, 1.05, 34], [D45 + 0.34, 0.95, 29]]) K.at(28, y, a, s, () => arrow(K, 30, { hw: 5.4 }));
  streaks(K, [[6, 54, 12, 48], [10, 58, 15, 53]]);
};
G.heartseeker = (K) => { // Heartseeker Shot: a long arrow straight through a small ring
  K.rod(M.ochre, wd(K, 4), K.path().a(40, 24, 8, 0, TAU));
  K.at(32, 32, D45, 1.12, () => arrow(K, 36, { hw: 4.6, head: M.steel }));
  K.glint(46, 18, 2.4, 0.9);
};
G.wild_communion = (K) => { // Wild Communion: a wolf's head crowned with leaves, a spiral of the wild about it
  K.rod(M.leaf, wd(K, 3), spiralPath(K, 32, 34, 18, 0.7, 0.9, 2.2));
  wolfHead(K, 30, 36, 0.95, M.fur);
  for (const [x, y, a] of [[18, 16, -0.7], [27, 11, -0.2], [37, 12, 0.4]]) K.at(x, y, a, 0.62, () => K.part(M.leaf, K.path().m(0, -10).q(7, -3, 0, 8).q(-7, -3, 0, -10).z(), 0, 1));
};
G.starfall = (K) => { // Starfall Arrow: a heavy arrow falling with a star at its head
  K.at(30, 34, D45, 1.08, () => arrow(K, 32, { hw: 6.4, head: M.lantern }));
  K.glow(48, 16, 12, M.lantern, 0.6);
  twinkle(K, 48, 16, wd(K, 9), M.white);
  if (K.D) for (const [x, y] of [[44, 26], [52, 24], [40, 18]]) K.fill(M.lantern, K.path().a(x, y, 1.4, 0, TAU));
};
G.deadfall = (K) => { // Deadfall Trap: a heavy log on a propped stick, ready to drop
  K.seg(M.woodD, 22, 54, 30, 32, wd(K, 4), wd(K, 3.4));
  K.at(36, 26, -0.18, 1, () => {
    K.fill(M.wood, K.path().rr(-22, -8, 44, 16, 7));
    K.fill(M.woodL, K.path().e(22, 0, 5, 8, 0));
    if (K.D) { K.mark(M.woodD, 1.2, K.path().e(22, 0, 2.6, 4.4, 0), 0.6); K.mark(M.woodD, 1.2, K.path().m(-16, -3).l(10, -3).m(-12, 3).l(14, 3), 0.45); }
  });
  K.fill(M.stoneD, K.path().e(32, 56, 18, 3.6, 0), { mode: 'flat', alpha: 0.55 });
};
G.ricochet = (K) => { // Ricochet Bolt: a bolt's path breaking off two marks
  K.line(rgba(M.paper, 0.85), wd(K, 3), K.path().m(8, 50).l(26, 26).l(36, 44).l(52, 18), { dash: K.small ? null : [6, 4] });
  for (const [x, y] of [[26, 26], [36, 44]]) K.fill(M.lantern, starPath(K, x, y, wd(K, 5.4), 5, 0.42));
  K.at(52, 18, Math.atan2(-26, 16) + Math.PI / 2, 1, () => K.part(M.iron, K.path().m(0, -6).l(5, 6).l(0, 3).l(-5, 6).z(), 0, 1));
};
G.beastcall_horn = (K) => { // Beastcall Horn: a curved hunting horn sounding
  const p = K.path().m(10, 40).c(12, 52, 34, 50, 44, 30).l(50, 22).l(55, 28).l(50, 32).c(40, 56, 14, 58, 8, 44).z();
  K.fill(M.horn, p);
  K.fill(M.brass, K.path().m(43, 31).l(49, 22).l(56, 29).l(50, 33).z());
  K.fill(M.brass, K.path().e(10, 42, wd(K, 2.8), wd(K, 4.4), 0.4));
  if (K.D) for (const t of [0.3, 0.55]) K.mark(tones(M.horn).edge, 1.6, K.path().m(14 + t * 30, 50 - t * 14).l(18 + t * 30, 44 - t * 16), 0.7);
  arcs(K, 50, 16, 2, { col: M.paper });
};

// ---- statuses, marks and the enemy's side (style guide 7.5: buffs a lantern ring, debuffs a dusk ring)
G.stun = (K) => { // Stunned: three twinkles circling on a tilted ring
  K.rod(M.ochre, wd(K, 3), K.path().e(32, 34, 21, 9, -0.15, 0.25, Math.PI + 0.1));
  for (const [x, y, r] of [[13, 36, 7], [33, 21, 9], [50, 30, 7]]) twinkle(K, x, y, wd(K, r), M.lantern);
  K.rod(M.ochre, wd(K, 3), K.path().e(32, 34, 21, 9, -0.15, Math.PI + 0.45, TAU - 0.2));
};
G.frozen = (K) => { // Frozen: a crust of ice with icicles hanging from it
  K.fill(M.frost, K.path().m(10, 22).l(22, 12).l(36, 16).l(46, 10).l(55, 20).l(52, 34).l(12, 36).z());
  K.flat(rgba(M.white, 0.45), K.path().m(10, 22).l(22, 12).l(36, 16).l(46, 10).l(55, 20).l(36, 24).z());
  for (const [x, l, w] of [[16, 18, 5], [25, 26, 6.4], [35, 16, 5], [44, 22, 6], [51, 12, 4.4]]) K.part(M.ice, K.path().m(x - w / 2, 34).l(x + w / 2, 34).l(x + 0.4, 34 + l).z(), 0, 1);
  K.glint(44, 16, 2.4, 0.9);
};
G.hush = (K) => { // Silenced, an interrupt: a voice's arcs cut through
  arcs(K, 15, 32, 3, { cut: true, col: M.paper });
  K.fill(M.paper, K.path().a(15, 32, wd(K, 4.4), 0, TAU));
};
G.bleed = (K) => { // Bleeding: three dark drops
  for (const [x, y, r] of [[24, 30, 8], [42, 38, 6.4], [28, 52, 4.6]]) drop(K, x, y, wd(K, r), M.blood);
};
G.poison = (K) => { // Poisoned: a venom drop with bubbles
  drop(K, 30, 40, wd(K, 12), M.poison);
  for (const [x, y, r] of [[48, 20, 4], [52, 32, 2.8], [44, 12, 2.4]]) { K.fill(M.poison, K.path().a(x, y, wd(K, r), 0, TAU), { alpha: 0.9 }); K.glint(x + r * 0.3, y - r * 0.3, r * 0.4, 0.8); }
};
G.chill = (K) => { crystal(K, 32, 32, 21, M.ice); }; // Chilled: a frost crystal
G.curse = (K) => { // Cursed: a dark cloud weeping down, a dull eye in it
  puff(K, [[32, 30, 14], [19, 32, 9], [45, 31, 9], [26, 20, 8], [40, 20, 8]], '#4f4b57');
  for (const x of [20, 28, 36, 44]) K.rod('#4f4b57', wd(K, 3.4), K.path().m(x, 38).q(x - 2, 46, x + 1, 54 - (x % 3) * 2));
  K.fill(M.paper, K.path().m(22, 30).q(32, 21, 42, 30).q(32, 37, 22, 30).z(), { mode: 'flat', alpha: 0.9 });
  K.fill(M.ochre, K.path().a(32.5, 30, wd(K, 3.6), 0, TAU), { mode: 'flat' });
};
G.brand = (K) => { // Brand of the Hollow: a hollow eye burned in, glowing at its edge
  K.glow(32, 34, 24, M.ember, 0.4);
  const e = K.path().m(8, 34).q(32, 10, 56, 34).q(32, 58, 8, 34).z();
  K.line(M.emberD, wd(K, 7), e); K.line(M.flame, wd(K, 3.4), e); K.line(rgba(M.lantern, 0.9), wd(K, 1.4), e);
  K.line(M.flame, wd(K, 3.4), K.path().a(32, 34, 7, 0, TAU));
};
G.stealth = (K) => { // Stealth: a hood with its face lost in shadow, two small eyes
  const h = K.path().m(12, 54).c(10, 30, 18, 12, 33, 11).c(48, 11, 54, 28, 52, 54).z();
  K.fill(M.slate, h);
  K.fill(M.ink, K.path().m(21, 54).c(20, 38, 26, 27, 33, 27).c(41, 27, 46, 38, 45, 54).z(), { mode: 'flat', alpha: 0.92 });
  for (const x of [28.5, 38.5]) K.fill(M.lantern, K.path().e(x, 39, wd(K, 2.6), wd(K, 1.5), 0), { mode: 'flat' });
};
G.brace = (K) => { // Braced, Shielded: a round shield raised, a rim of iron
  roundShield(K, 32, 33, 21, M.wood, M.iron);
};
G.taunt = (K) => { // Taunting: a beast roaring, its call going out
  wolfHead(K, 26, 36, 1, M.furL, { open: true, ruff: false });
  arcs(K, 46, 31, 2, { col: M.paper });
};
G.enraged = (K) => { // Enraged: a clenched fist, flames rising off it
  for (const [x, l] of [[20, 2], [32, -2], [44, 3]]) flame(K, x, 30, 14, 24, l);
  const f = K.path().m(14, 30).q(20, 26, 30, 27).q(44, 26, 50, 30).l(50, 46).q(48, 56, 38, 56).l(24, 56).q(14, 56, 14, 46).z();
  K.fill(M.clay, f);
  if (K.D) for (const x of [24, 32, 40]) K.mark(tones(M.clay).edge, 1.6, K.path().m(x, 28).l(x, 38), 0.7);
};
G.linked = (K) => { // Linked (a Shard's ward): three chain links, cold and violet (the Dimming)
  for (const [x, y, a] of [[20, 44, 0.8], [32, 32, -0.8], [44, 20, 0.8]]) K.at(x, y, a, 1, () => K.rod('#b9a6dc', wd(K, 4.4), K.path().e(0, 0, 10, 5.6, 0, 0, TAU)));
};
G.off_balance = (K) => { // Off-balance: a stack of three stones tipping over, a wobble arc beside it
  K.at(30, 52, 0.32, 1, () => {
    K.fill(M.stone, K.path().rr(-13, -9, 26, 9, 3.4));
    K.fill(M.stone, K.path().rr(-10, -19, 20, 10, 3.4));
    K.fill(M.stone, K.path().rr(-7, -28, 14, 9, 3.2));
  });
  K.rod(M.paper, wd(K, 3), K.path().a(32, 46, 26, -1.6, -0.75));
  K.fill(M.paper, K.path().m(49, 22).l(56, 27).l(48, 30).z());
};
G.sapped = (K) => { // Sapped: a crescent moon and two small stars, sleep
  K.fill(M.paper, K.path().a(30, 34, 17, 0, TAU).m(38, 30).a(38, 28, 14, 0, TAU, true), { rule: 'evenodd' });
  twinkle(K, 46, 44, wd(K, 5.4), M.lantern); twinkle(K, 51, 31, wd(K, 3.6), M.lantern);
};
G.trap = (K) => { jaws(K, 30, 36, 42, true); }; // a trap laid: iron jaws open
G.trap_shut = (K) => { jaws(K, 32, 36, 42, false); }; // a trap sprung: the jaws shut
G.gather = (K) => { // Gathered Power: motes spiralling into an orb held in a cupped hand of light
  K.rod(M.arcaneL, wd(K, 3), spiralPath(K, 32, 30, 10, 1.4, 1.2, 2));
  K.glow(32, 30, 13, M.arcaneL, 0.6);
  K.fill(M.arcaneL, K.path().a(32, 30, wd(K, 7.4), 0, TAU));
  K.fill(M.white, K.path().a(33.4, 28.6, wd(K, 3), 0, TAU), { mode: 'flat' });
  K.fill(M.clay, K.path().m(12, 44).q(32, 58, 52, 44).q(50, 53, 32, 56).q(14, 53, 12, 44).z());
};
G.pet_lead = (K) => { // Leading the Charge: a wolf's head going first, chevrons ahead of it
  wolfHead(K, 24, 36, 0.95, M.fur);
  for (const x of [42, 50]) K.fill(M.lantern, K.path().m(x, 24).l(x + 7, 32).l(x, 40).l(x - 3.4, 40).l(x + 3.4, 32).l(x - 3.4, 24).z());
};
G.empowered = (K) => { // Empowered: a broad arrow rising, light splitting it
  K.fill(M.lantern, K.path().m(32, 8).l(52, 30).l(41, 30).l(41, 56).l(23, 56).l(23, 30).l(12, 30).z());
  K.fill(M.ember, K.path().m(32, 16).l(35, 28).l(31, 40).l(34, 52).l(29, 52).l(26, 40).l(30, 28).z(), { mode: 'flat', alpha: 0.7 });
};
G.staggered = (K) => { // Staggered: a broad arrow pressed down and cracked
  K.fill(M.ice, K.path().m(32, 56).l(52, 34).l(41, 34).l(41, 8).l(23, 8).l(23, 34).l(12, 34).z());
  K.fill(M.water, K.path().m(31, 12).l(28, 24).l(33, 32).l(29, 44).l(34, 44).l(37, 32).l(32, 24).l(35, 12).z(), { mode: 'flat', alpha: 0.75 });
};
G.wind_coil = (K) => { // the wind-up: a coiled spring drawn back, a spark at its free end
  K.rod(M.iron, wd(K, 5), spiralPath(K, 30, 35, 3, 1.45, 2.1, 0));
  K.glow(50, 14, 11, M.lantern, 0.6);
  K.fill(M.lantern, starPath(K, 50, 14, wd(K, 8.4), 4, 0.36));
};
G.deathblow = (K) => { // the Deathblow: a heavy wedge falling on a struck line (flat paper on madder, ink edge: no glow)
  const lw = K.small ? 2.2 : 1.8;
  const w = K.path().m(18, 8).l(46, 8).l(42, 17).l(32, 44).l(22, 17).z();
  K.flat(M.paper, w); K.line(rgba(M.ink, 0.85), lw, w);
  const b = K.path().rr(11, 48, 42, 7, 1.5); K.flat(M.paper, b); K.line(rgba(M.ink, 0.85), lw, b);
  for (const [x0, y0, x1, y1] of [[21, 45, 14, 39], [43, 45, 50, 39]]) K.line(M.paper, K.small ? 4 : 3.4, K.path().m(x0, y0).l(x1, y1));
};
G.maimed = (K) => { // MAIMED (danger, flat with an ink edge, no glow): a mending cross cut through
  const lw = K.small ? 2.2 : 1.8;
  const a = K.path().m(24, 10).l(40, 10).l(40, 24).l(54, 24).l(54, 30).l(28, 46).l(24, 46).l(24, 40).l(10, 40).l(10, 24).l(24, 24).z();
  const b = K.path().m(54, 36).l(54, 40).l(40, 40).l(40, 54).l(24, 54).l(24, 52).z();
  for (const p of [a, b]) { K.flat(M.paper, p); K.line(rgba(M.ink, 0.85), lw, p); }
};
G.lethal = (K) => { // a lethal mark on a health bar: the Deathblow's wedge, bare
  const w = K.path().m(14, 8).l(50, 8).l(45, 20).l(32, 56).l(19, 20).z();
  K.flat(M.madder, w); K.line(rgba(M.paper, 0.95), K.small ? 3 : 2.4, w);
};
// enemy intents (the action on an enemy's track)
G.i_strike = (K) => { // a blow: a cudgel swung, an arc behind it
  K.flat(rgba(M.paper, 0.75), K.path().m(10, 46).q(14, 18, 44, 12).q(20, 24, 16, 50).z());
  K.at(36, 32, D45 + 0.3, 1, () => { K.seg(M.wood, 0, 20, 0, -18, wd(K, 5.6), wd(K, 10), { round: true }); if (K.D) K.mark(M.woodD, 1.3, K.path().m(-2, -12).l(2, -6).m(-2, 0).l(2, 6), 0.6); });
};
G.i_bite = (K) => { // a bite: jaws wide, two fangs
  const top = K.path().m(10, 30).q(20, 10, 46, 14).q(56, 18, 54, 28).l(42, 26).l(39, 33).l(35, 26).l(24, 27).l(21, 34).l(17, 28).z();
  const bot = K.path().m(14, 40).q(28, 56, 50, 48).q(56, 44, 54, 38).l(43, 40).l(40, 33).l(37, 40).l(27, 40).l(24, 34).l(21, 40).z();
  K.fill(M.furL, top); K.fill(M.fur, bot);
  K.fill(M.bone, K.path().m(37, 26).l(39, 33).l(41.4, 26).z(), { mode: 'flat' }); K.fill(M.bone, K.path().m(19.5, 28).l(21, 34).l(23, 27.6).z(), { mode: 'flat' });
};
G.i_frenzy = (K) => { // a frenzy: two sets of claw marks
  for (const [ox, oy] of [[-7, 3], [7, -3]]) for (let i = 0; i < 3; i++) K.flat(rgba(M.paper, 0.9), K.path().m(14 + ox + i * 8, 50 + oy).q(20 + ox + i * 8, 32 + oy, 30 + ox + i * 8, 14 + oy).q(23 + ox + i * 8, 33 + oy, 17 + ox + i * 8, 51 + oy).z());
};
G.i_heavy = (K) => { // a heavy blow: a great iron-bound club coming down, the ground struck
  K.at(30, 34, -0.75, 1, () => {
    K.seg(M.wood, 0, 26, 0, -2, wd(K, 5.4), wd(K, 7));
    K.fill(M.wood, K.path().rr(-10, -24, 20, 24, 6));
    K.fill(M.iron, K.path().rr(-10.6, -20, 21.2, wd(K, 4.6), 1.4)); K.fill(M.iron, K.path().rr(-10.6, -9, 21.2, wd(K, 4.6), 1.4));
  });
  for (const [x0, y0, x1, y1] of [[44, 50, 52, 46], [40, 55, 46, 58], [48, 42, 55, 37]]) K.line(M.paper, wd(K, 3), K.path().m(x0, y0).l(x1, y1));
};
G.i_rend = (K) => { // a rending claw: three torn lines and a drop
  for (let i = 0; i < 3; i++) K.flat(rgba(M.paper, 0.92), K.path().m(12 + i * 9, 50).q(18 + i * 9, 30, 30 + i * 9, 12).q(22 + i * 9, 31, 16 + i * 9, 51).z());
  drop(K, 48, 46, wd(K, 5.6), M.blood);
};
G.i_cleave = (K) => { // a cleave: one wide sweep across everything in front
  K.flat(rgba(M.paper, 0.9), K.path().m(8, 40).q(30, 6, 58, 26).q(31, 18, 10, 46).z());
  K.at(48, 26, 1.3, 0.9, () => { K.part(M.steel, K.path().m(-10, -8).q(6, -10, 10, 4).l(-4, 4).q(-4, -2, -10, -8).z(), 1, 0); K.seg(M.wood, -4, 4, -6, 18, wd(K, 4), wd(K, 4)); });
};
G.i_cast = (K) => { // a cast: an open palm held up, a sign of power burning above it
  K.glow(32, 17, 15, M.paper, 0.45);
  runeRing(K, 32, 17, 10, M.paper, 2.8);
  K.fill(M.white, starPath(K, 32, 17, wd(K, 5), 4, 0.35), { mode: 'flat', alpha: 0.9 });
  K.fill(M.clay, K.path().m(20, 60).l(19, 46).q(15, 41, 18, 38).l(22, 41).l(22, 33).q(24, 30, 27, 33).l(27.5, 40).l(29, 31).q(32, 28, 35, 31).l(34.5, 40).l(37, 33).q(40, 31, 42, 34).l(41, 44).l(45, 39).q(48, 39, 48, 42).l(42, 54).q(38, 60, 32, 60).z());
};
G.i_bolt = (K) => { // a bolt flying at you: a ball of light with its trail
  K.flat(rgba(M.paper, 0.5), K.path().m(10, 54).q(20, 34, 32, 24).l(46, 36).q(28, 40, 10, 54).z());
  K.flat(rgba(M.paper, 0.35), K.path().m(14, 42).q(22, 30, 32, 24).l(36, 30).q(24, 32, 14, 42).z());
  K.glow(40, 24, 15, M.paper, 0.55);
  K.fill(M.paper, K.path().a(40, 24, wd(K, 9), 0, TAU), { k: 0.8 });
  K.fill(M.white, K.path().a(41.4, 22.6, wd(K, 4), 0, TAU), { mode: 'flat' });
};
G.i_mend = (K) => { // a mend: a bowl of poultice, a leaf and its steam
  K.fill(M.wood, K.path().m(12, 38).l(52, 38).q(50, 56, 32, 56).q(14, 56, 12, 38).z());
  K.fill(M.healD, K.path().e(32, 38, 20, 4.6, 0));
  for (const x of [24, 34, 42]) K.rod(rgba(M.paper, 0.85), wd(K, 2.6), K.path().m(x, 32).q(x - 4, 26, x, 20).q(x + 4, 15, x, 10));
  K.at(20, 34, -0.8, 0.8, () => K.part(M.leaf, K.path().m(0, -10).q(7, -3, 0, 8).q(-7, -3, 0, -10).z(), 0, 1));
};
G.i_bolster = (K) => { // bolster: a shield handed up to an ally, a rising chevron on it
  kiteShield(K, 32, 10, 56, 34, M.slate, M.brass);
  K.fill(M.lantern, K.path().m(32, 20).l(43, 33).l(37, 33).l(37, 44).l(27, 44).l(27, 33).l(21, 33).z());
};
G.i_signal = (K) => { // a signal for help: a small horn raised, its call going out
  K.at(24, 38, -0.6, 1, () => { K.fill(M.horn, K.path().m(-12, 4).l(10, -6).q(16, -9, 16, -2).l(16, 8).q(16, 14, 10, 12).l(-12, 8).z()); K.fill(M.brass, K.path().rr(-14, 2.4, 4, 8, 1.2)); });
  arcs(K, 40, 26, 3, { col: M.paper });
};
G.i_summon = (K) => { // a call to arms: a banner waved, more coming
  K.seg(M.woodD, 18, 58, 22, 8, wd(K, 4), wd(K, 3.4));
  K.fill(M.slate, K.path().m(22, 10).c(32, 6, 40, 16, 52, 12).l(50, 32).c(40, 36, 32, 26, 22.5, 30).z());
  for (const x of [36, 48]) K.fill(M.paper, K.path().m(x, 40).l(x + 7, 48).l(x, 56).l(x - 3, 56).l(x + 4, 48).l(x - 3, 40).z());
};
G.unaware = (K) => { // unaware: an eye shut, its lashes down, a small moon over it
  K.fill(M.paper, K.path().m(8, 38).q(32, 16, 56, 38).q(32, 52, 8, 38).z());
  K.fill(M.smokeL, K.path().m(8, 38).q(32, 16, 56, 38).q(32, 33, 8, 38).z(), { k: 0.7 });
  K.line(M.ink, wd(K, 3.4), K.path().m(9, 38).q(32, 49, 55, 38));
  for (const [x, y] of [[17, 42], [25, 45], [33, 46.5], [41, 45], [48, 42]]) K.line(M.ink, wd(K, 2.4), K.path().m(x, y).l(x - 1.2, y + 6));
  K.fill(M.lantern, K.path().a(47, 13, 7, 0, TAU).m(51, 11).a(50.5, 10.5, 6, 0, TAU, true), { rule: 'evenodd' });
};
// roles of an enemy pack (combat v2, rules 7.6)
G.r_brute = (K) => { // brute: a great knotted club with an iron band
  K.at(30, 35, D45, 1, () => {
    K.seg(M.wood, 0, 24, 0, -2, wd(K, 6.4), wd(K, 9));
    K.fill(M.wood, K.path().m(-8, 0).c(-15, -10, -14, -27, 0, -28).c(14, -27, 15, -10, 8, 0).z());
    K.fill(M.iron, K.path().rr(-9, -4, 18, wd(K, 5), 1.6));
    for (const [x, y] of [[-12, -14], [12, -16], [0, -27], [-6, -24], [7, -23]]) K.fill(M.steel, K.path().m(x - 2.2, y + 1.6).l(x + (x > 0 ? 4.4 : x < 0 ? -4.4 : 0), y - (x === 0 ? 5 : 1.4)).l(x + 2.2, y + 1.6).z());
  });
};
G.r_caster = (K) => { // caster: a crooked staff with a stone in its crook
  K.seg(M.woodD, 18, 56, 34, 18, wd(K, 4.6), wd(K, 4.2));
  K.rod(M.woodD, wd(K, 4.2), K.path().m(34, 18).q(40, 6, 48, 14).q(50, 22, 42, 22));
  K.glow(41, 15, 10, M.paper, 0.5);
  K.fill(M.paper, K.path().a(41, 15, wd(K, 4.6), 0, TAU));
};
G.r_skulker = (K) => { // skulker: a hood, a knife held low beside it
  const h = K.path().m(10, 52).c(8, 30, 14, 14, 27, 13).c(40, 13, 44, 28, 43, 52).z();
  K.fill(M.slate, h);
  K.fill(M.ink, K.path().m(18, 52).c(17, 38, 21, 28, 27, 28).c(34, 28, 37, 38, 36, 52).z(), { mode: 'flat', alpha: 0.9 });
  K.at(48, 44, D45 - 0.2, 0.68, () => knife(K, 22, 9, { grip0: 7 }));
};
G.r_beast = (K) => { wolfHead(K, 30, 36, 1.1, M.fur); }; // beast: a wolf's head
G.r_guardian = (K) => { kiteShield(K, 32, 9, 57, 36, M.slate, M.iron); K.fill(M.iron, K.path().rr(18, 24, 28, wd(K, 5), 1.5)); K.fill(M.iron, K.path().a(32, 26.5, wd(K, 4.4), 0, TAU)); }; // guardian: a tall shield with a band and boss
G.r_mender = (K) => { // mender: a mortar and pestle, a sprig in it
  K.seg(M.wood, 30, 34, 46, 12, wd(K, 5), wd(K, 6), { round: true });
  K.at(23, 32, -0.4, 0.7, () => K.part(M.leaf, K.path().m(0, -10).q(7, -3, 0, 8).q(-7, -3, 0, -10).z(), 0, 1));
  K.fill(M.stone, K.path().m(12, 34).l(52, 34).q(52, 54, 32, 56).q(12, 54, 12, 34).z());
  K.fill(M.stoneD, K.path().e(32, 34, 20, 4, 0), { mode: 'flat' });
};
G.r_unknown = (K) => { // an unknown kind: a dark shape standing in fog
  K.fill(M.ink, K.path().m(18, 58).c(18, 44, 22, 34, 32, 33).c(42, 34, 46, 44, 46, 58).z(), { mode: 'flat', alpha: 0.75 });
  K.fill(M.ink, K.path().a(32, 22, 8.5, 0, TAU), { mode: 'flat', alpha: 0.75 });
  puff(K, [[14, 52, 7], [26, 54, 6], [40, 53, 7], [52, 50, 6]], M.smokeL);
};
// engage options (combat v2, rules 7.10)
G.ambush = (K) => { // Ambush: a knife thrust out of a dark hood's opening
  const h = K.path().m(8, 56).c(6, 34, 12, 16, 25, 15).c(36, 15, 41, 30, 40, 56).z();
  K.fill(M.slate, h);
  K.fill(M.ink, K.path().m(15, 56).c(14, 40, 18, 30, 25, 30).c(32, 30, 34, 40, 34, 56).z(), { mode: 'flat', alpha: 0.9 });
  K.at(40, 32, D45, 1, () => knife(K, 22, 10, { grip0: 7 }));
};
G.sap = (K) => { // Sap: a leather cosh, a crescent of sleep above it
  K.at(30, 38, D45 + 0.2, 1, () => { K.seg(M.leatherD, 0, 18, 0, 2, wd(K, 4), wd(K, 4.4)); K.fill(M.leather, K.path().e(0, -8, wd(K, 7), 12, 0)); if (K.D) K.mark(M.leatherD, 1.2, K.path().m(-5, -6).q(0, -4, 5, -6), 0.6); });
  K.fill(M.paper, K.path().a(46, 18, 9, 0, TAU).m(51, 16).a(50, 14, 7.6, 0, TAU, true), { rule: 'evenodd' });
};
G.premeditate = (K) => { // Premeditate: a cord with five knots tied ahead of time
  K.rod(M.rope, wd(K, 3), K.path().m(8, 44).c(18, 30, 30, 50, 40, 34).c(46, 24, 52, 30, 56, 20));
  for (const [x, y] of [[13, 37.5], [22, 37], [31, 41], [40, 34], [49, 26]]) { K.fill(M.ochre, K.path().a(x, y, wd(K, 4.6), 0, TAU)); K.glint(x + 1.4, y - 1.4, 1.4, 0.8); }
};
G.precast = (K) => { // Pre-cast: a hand open, a spell already burning on its palm
  K.fill(M.clay, K.path().m(12, 58).l(14, 40).q(12, 34, 17, 32).l(22, 38).l(22, 22).q(24, 19, 27, 22).l(28, 33).l(30, 18).q(33, 15, 35, 19).l(34, 33).l(38, 22).q(41, 20, 42, 24).l(40, 36).l(46, 30).q(49, 30, 49, 33).l(40, 48).q(34, 56, 26, 58).z());
  K.glow(36, 14, 12, M.lantern, 0.65);
  K.fill(M.lantern, starPath(K, 36, 14, wd(K, 8), 4, 0.34));
};
G.binding_glyph = (K) => { // Binding Glyph: a ring of frost written on the ground
  K.at(32, 40, 0, 1, () => { K.c.save(); K.c.scale(1, 0.5);
    K.rod(M.ice, wd(K, 4), K.path().a(0, 0, 22, 0, TAU)); K.rod(M.frost, wd(K, 2.6), K.path().a(0, 0, 13, 0, TAU));
    for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6; K.line(M.ice, wd(K, 2.6), K.path().m(Math.cos(a) * 13, Math.sin(a) * 13).l(Math.cos(a) * 22, Math.sin(a) * 22)); }
    K.c.restore(); });
  crystal(K, 32, 22, 9, M.ice);
};
G.opening_shot = (K) => { // Opening Shot: an arrow loosed first, a spark at its point
  K.at(28, 36, D45, 1.12, () => arrow(K, 30, { hw: 5.6 }));
  twinkle(K, 49, 15, wd(K, 8), M.lantern);
};
G.send_pet = (K) => { // Send the Pet: a wolf leaping ahead, chevrons before it
  G.pet_lead(K);
};

// ---- gear: armour by slot, weapons and off-hands by kind (empty slots draw the same object dim, 7.5)
G.g_head = (K) => { // a leather cap with a brim and a stitched band, facing right
  K.fill(M.leather, K.path().m(12, 40).c(12, 22, 22, 12, 34, 12).c(46, 12, 54, 22, 52, 38).z());
  K.fill(M.leatherD, K.path().m(10, 38).q(32, 33, 56, 38).q(58, 44, 52, 46).q(32, 40, 12, 46).q(6, 44, 10, 38).z());
  K.fill(M.strap, K.path().m(13, 33).q(32, 27, 52, 32).l(52, 37).q(32, 32, 13, 38).z(), { k: 0.6 });
  if (K.D) { K.mark(M.paper, 1, K.path().m(16, 35).q(32, 30, 50, 34), 0.35); K.mark(M.leatherD, 1.4, K.path().m(32, 13).q(30, 22, 32, 31), 0.6); }
  K.fill(M.brass, K.path().a(46, 33.5, wd(K, 2.6), 0, TAU));
};
G.g_neck = (K) => { // a cord necklace with an amber charm
  K.rod(M.rope, wd(K, 3), K.path().m(14, 12).q(16, 36, 32, 42).q(48, 36, 50, 12));
  for (const [x, y] of [[17, 26], [22, 34], [42, 34], [47, 26]]) K.fill(M.bone, K.path().a(x, y, wd(K, 2.6), 0, TAU));
  K.fill(M.brass, K.path().rr(29, 40, 6, 5, 1.5));
  K.fill(M.ochre, K.path().m(32, 44).q(42, 46, 40, 54).q(36, 60, 32, 60).q(28, 60, 24, 54).q(22, 46, 32, 44).z());
  K.glint(36, 49, 2.2, 0.95);
};
G.g_chest = (K) => { // a jerkin laid flat: collar, laces and a belt
  K.fill(M.cloth, K.path().m(18, 12).l(26, 10).q(32, 16, 38, 10).l(46, 12).l(54, 22).l(48, 28).l(46, 26).l(47, 54).l(17, 54).l(18, 26).l(16, 28).l(10, 22).z());
  K.fill(M.leather, K.path().m(17, 40).l(47, 40).l(47, 46).l(17, 46).z(), { k: 0.6 });
  K.fill(M.brass, K.path().rr(29, 39, 6, 8, 1.4));
  if (K.D) { K.mark(M.leatherD, 1.4, K.path().m(29, 16).l(35, 22).m(35, 16).l(29, 22).m(29, 22).l(35, 28).m(35, 22).l(29, 28), 0.7); K.mark(tones(M.cloth).edge, 1.2, K.path().m(22, 30).l(21, 50).m(42, 30).l(43, 50), 0.4); }
};
G.g_hands = (K) => { // a leather glove, fingers up, a cuff at the wrist
  const g = K.path().m(19, 54).l(19, 36).q(14, 30, 16, 26).q(19, 24, 22, 28).l(22, 16).q(25, 12, 28, 16).l(28, 26).l(29, 12).q(32, 8, 35, 12).l(35, 26).l(37, 14).q(40, 11, 43, 15).l(42, 30).l(45, 24).q(48, 22, 50, 25).l(46, 40).l(45, 54).z();
  K.fill(M.leather, g);
  K.fill(M.leatherD, K.path().rr(17, 46, 30, 10, 2.4), { k: 0.7 });
  if (K.D) for (const x of [28, 35]) K.mark(M.leatherD, 1.1, K.path().m(x, 28).l(x, 38), 0.55);
};
G.g_legs = (K) => { // breeches seen from the front
  K.fill(M.cloth, K.path().m(17, 12).l(47, 12).l(50, 54).l(36, 54).l(32, 26).l(28, 54).l(14, 54).z());
  K.fill(M.leather, K.path().rr(16, 11, 32, 6, 1.4), { k: 0.6 });
  K.fill(M.brass, K.path().rr(30, 10.5, 5, 7, 1));
  if (K.D) { K.mark(tones(M.cloth).edge, 1.2, K.path().m(22, 22).l(20, 50).m(42, 22).l(44, 50), 0.4); K.mark(M.leatherD, 1.4, K.path().m(14, 48).l(28, 48).m(36, 48).l(50, 48), 0.5); }
};
G.g_feet = (K) => { // a boot, toe to the right
  const b = K.path().m(16, 10).l(34, 10).l(34, 36).c(44, 37, 54, 41, 54, 48).l(54, 54).l(13, 54).l(15, 36).z();
  K.fill(M.leather, b);
  K.fill(M.leatherD, K.path().r(13, 50, 41, 5), { mode: 'flat' });
  K.fill(M.leatherD, K.path().m(15, 10).l(35, 10).l(35, 15).l(15, 15).z(), { k: 0.6 });
  if (K.D) { K.mark(M.leatherD, 1.3, K.path().m(19, 22).l(31, 24).m(19, 28).l(31, 30), 0.6); K.mark(M.paper, 1, K.path().m(36, 42).q(46, 42, 50, 47), 0.3); }
};
G.g_ring = (K) => { // a band with a set stone, three-quarter view
  K.rod(M.gold, wd(K, 6.4), K.path().e(30, 40, 15, 11, -0.2, 0, TAU));
  K.fill(M.brass, K.path().rr(34, 19, 14, 9, 3));
  gem(K, 41, 20, wd(K, 12), M.water);
};
G.g_trinket = (K) => { // a carved token on a loop of cord
  K.rod(M.rope, wd(K, 2.6), K.path().m(32, 10).q(20, 10, 24, 22).m(32, 10).q(44, 10, 40, 22));
  K.fill(M.woodL, K.path().a(32, 37, wd(K, 15), 0, TAU));
  K.fill(M.wood, K.path().a(32, 37, wd(K, 9.6), 0, TAU), { mode: 'far' });
  K.fill(M.ochre, K.path().m(32, 29).q(36, 34, 32, 45).q(28, 34, 32, 29).z(), { k: 0.6 });
  K.fill(M.woodD, K.path().a(32, 22.5, wd(K, 2.6), 0, TAU), { mode: 'flat' });
};
G.w_dagger = (K) => { K.at(35, 30, D45, 1.2, () => knife(K, 27, 11, { grip0: 9 })); }; // a knife or dagger
G.w_offdagger = (K) => { K.at(35, 30, D45, 1.12, () => knife(K, 24, 10, { grip0: 9, guard: M.iron, guardW: 13 })); }; // a parrying knife: long quillons
G.w_sickle = (K) => { // a sickle blade
  K.at(26, 44, D45 - 0.2, 1, () => {
    K.seg(M.wood, 0, 14, 0, -2, wd(K, 4.8), wd(K, 4.6), { round: true });
    K.fill(M.steel, K.path().m(-2.4, -2).c(-4, -22, 20, -30, 26, -14).c(18, -22, 2, -18, 2.4, -2).z());
    K.glint(14, -21, 2, 0.8);
  });
};
G.w_cutlass = (K) => { // a cutlass: a broad curved blade with a knuckle guard
  K.at(30, 36, D45, 1.08, () => {
    K.part(M.steel, K.path().m(-5, 0).c(-5, -14, 0, -26, 6, -32).c(8, -22, 6, -10, 5, 0).z(), 0, 1);
    K.rod(M.brass, wd(K, 2.8), K.path().m(-7, 1).q(-10, 9, -3, 15));
    K.seg(M.brass, -7, 1.5, 7, 1.5, wd(K, 3.6), wd(K, 3.6), { round: true });
    K.seg(M.leather, 0, 3, 0, 14, wd(K, 4.6), wd(K, 4.2));
    K.glint(1, -18, 2.2, 0.8);
  });
};
G.w_hook = (K) => { // a gutting hook: a hooked blade on a short haft
  K.at(28, 38, D45 - 0.1, 1.05, () => {
    K.seg(M.wood, 0, 18, 0, -6, wd(K, 5.2), wd(K, 4.8), { round: true });
    K.fill(M.iron, K.path().rr(-3.4, -9, 6.8, 5, 1.4));
    K.rod(M.steel, wd(K, 5), K.path().m(0, -8).l(0, -20).q(0, -30, 9, -29).q(16, -27, 14, -19));
    K.fill(M.steel, K.path().m(13, -21).l(17, -14).l(11, -17).z());
  });
};
G.w_axe = (K) => { // a hatchet
  K.at(30, 36, D45 - 0.1, 1.05, () => {
    K.seg(M.woodL, 0, 22, 0, -22, wd(K, 4.8), wd(K, 4.4), { round: true });
    K.part(M.steel, K.path().m(-2, -22).l(4, -24).c(14, -24, 16, -14, 16, -6).c(10, -8, 6, -12, 3, -12).l(-2, -12).z(), 0, 1);
    K.glint(10, -17, 2, 0.8);
  });
};
G.w_bow = (K) => { bow(K, 22, 8, 56, { bend: 22, lw: 5.6, draw: 20 }); }; // a bow, unstrung arrow-less
G.w_staff = (K) => { // a staff with a lantern cage at its head
  K.seg(M.woodD, 16, 58, 38, 18, wd(K, 5), wd(K, 4.4), { round: true });
  K.rod(M.iron, wd(K, 2.6), K.path().m(36, 20).q(36, 8, 46, 8).q(54, 10, 52, 20).q(50, 28, 42, 24));
  K.glow(45, 16, 11, M.lantern, 0.6);
  K.fill(M.lantern, K.path().a(45, 16, wd(K, 5), 0, TAU));
  K.fill(M.white, K.path().a(46, 15, wd(K, 2), 0, TAU), { mode: 'flat' });
};
G.w_wand = (K) => { // a wand or rod: a short turned rod with a stone at its tip
  K.at(30, 36, D45, 1, () => {
    K.seg(M.woodL, 0, 20, 0, -16, wd(K, 4.6), wd(K, 3.8), { round: true });
    K.fill(M.brass, K.path().rr(-3.4, 8, 6.8, 4, 1.2)); K.fill(M.brass, K.path().rr(-3, -17, 6, 4, 1.2));
    gem(K, 0, -21, wd(K, 9), M.arcane);
  });
};
G.o_shield = (K) => { roundShield(K, 32, 33, 22, M.wood, M.iron); }; // a buckler
G.o_orb = (K) => { // an orb of glass on a small carved stand
  K.fill(M.wood, K.path().m(20, 52).l(44, 52).l(40, 44).l(24, 44).z());
  K.fill(M.woodD, K.path().rr(18, 51, 28, 5, 1.5));
  K.glow(32, 28, 20, M.lantern, 0.4);
  K.fill(M.glass, K.path().a(32, 28, wd(K, 15), 0, TAU), { alpha: 0.85 });
  K.fill(M.lantern, K.path().a(33, 27, wd(K, 7), 0, TAU), { k: 0.7 });
  K.glint(38, 21, 3.4, 0.95);
};
G.o_tome = (K) => { book(K, 13, 14, 32, 40, M.water); }; // a bound tome
G.o_quiver = (K) => { // a quiver of arrows
  K.at(32, 34, 0.35, 1, () => {
    for (const [x, h] of [[-6, 30], [0, 33], [6, 29]]) { K.seg(M.woodL, x, -10, x, -h, 2, 2); for (const s of [-1, 1]) K.fill(M.feather, K.path().m(x, -h + 1).q(x + s * 4, -h + 3, x + s * 3.4, -h + 9).l(x, -h + 7).z()); }
    K.fill(M.leather, K.path().rr(-10, -12, 20, 34, 4));
    K.fill(M.leatherD, K.path().rr(-10.6, -14, 21.2, 6, 2));
    K.seg(M.strap, -9, 6, 9, 6, wd(K, 3), wd(K, 3));
  });
};
// ---- consumables and camp supplies
G.c_heal = (K) => { flask(K, 'round', M.heal); }; // Healing Draught
G.c_heal2 = (K) => { flask(K, 'squat', M.heal, { cordCol: M.brass }); seal(K, 44, 46, wd(K, 6), M.wax); }; // Greater Healing Draught: a sealed bottle
G.c_mana = (K) => { flask(K, 'round', M.waterL); }; // Mana Draught
G.c_tonic = (K) => { flask(K, 'tall', '#e4ecc8'); K.at(44, 24, 0.5, 0.7, () => K.part(M.leaf, K.path().m(0, -10).q(7, -3, 0, 8).q(-7, -3, 0, -10).z(), 0, 1)); }; // Purifying Tonic
G.c_spark = (K) => { flask(K, 'flat', M.arcaneL); twinkle(K, 32, 46, wd(K, 6), M.white); }; // Spark Flask
G.c_ferocity = (K) => { flask(K, 'squat', M.ember, { cork: M.woodD }); }; // Elixir of Ferocity
G.c_rations = (K) => { // Trail Rations: a loaf and a wedge of cheese on a cloth
  K.fill(M.linen, K.path().m(8, 46).l(56, 42).l(54, 56).l(10, 58).z());
  K.fill(M.bread, K.path().e(28, 36, 17, 11, -0.15));
  if (K.D) for (const x of [20, 27, 34]) K.mark(tones(M.bread).edge, 1.6, K.path().m(x - 3, 30).q(x, 33, x + 1, 39), 0.7);
  K.fill('#e8c66a', K.path().m(38, 50).l(54, 40).l(54, 50).l(40, 54).z());
};
G.c_ember = (K) => { // Ember of Return: a live ember in an iron cradle on a loop
  K.rod(M.iron, wd(K, 2.6), K.path().m(32, 8).q(26, 8, 26, 14).m(32, 8).q(38, 8, 38, 14));
  K.glow(32, 38, 20, M.flame, 0.55);
  K.fill(M.ember, K.path().m(32, 22).c(42, 26, 44, 42, 32, 50).c(20, 42, 22, 26, 32, 22).z());
  K.fill(M.lantern, K.path().m(32, 30).c(37, 33, 38, 42, 32, 45).c(26, 42, 27, 33, 32, 30).z(), { mode: 'flat' });
  for (const s of [-1, 1]) K.rod(M.iron, wd(K, 3), K.path().m(32 + s * 6, 14).q(32 + s * 16, 30, 32 + s * 4, 52));
  K.rod(M.iron, wd(K, 3), K.path().m(24, 15).l(40, 15));
};
G.junk = (K) => { // junk: a cracked pot with a chipped lip
  const p = K.path().m(20, 18).l(44, 18).l(42, 24).q(52, 32, 48, 46).q(44, 56, 32, 56).q(20, 56, 16, 46).q(12, 32, 22, 24).z();
  K.fill(M.clay, p);
  K.fill(tones(M.clay).edge, K.path().e(32, 19, 12, 3, 0), { mode: 'flat' });
  K.line(M.ink, wd(K, 2), K.path().m(36, 24).l(31, 33).l(37, 39).l(33, 48));
  K.fill(tones(M.clay).deep, K.path().m(38, 18).l(44, 18).l(42, 23).z(), { mode: 'flat' });
};
G.bell = (K) => { // the Second Clapper's bell: a hand bell on its handle
  K.seg(M.woodD, 32, 6, 32, 16, wd(K, 5), wd(K, 5), { round: true });
  K.fill(M.bronze, K.path().m(32, 14).q(46, 15, 46, 32).l(51, 46).l(13, 46).l(18, 32).q(18, 15, 32, 14).z());
  K.fill(tones(M.bronze).edge, K.path().e(32, 46, 19, 3.4, 0), { mode: 'flat' });
  K.fill(M.iron, K.path().a(32, 51, wd(K, 4.6), 0, TAU));
  K.glint(38, 24, 3, 0.85);
};
G.stillchime = (K) => { // Stillchime (R5-2b, the demo hall; draft): a hand bell, its clapper bound in linen, a still water ring under it
  K.rod(M.waterL, wd(K, 2.6), K.path().e(32, 54, 20, 4.4, 0));
  K.seg(M.woodD, 32, 5, 32, 15, wd(K, 5), wd(K, 5), { round: true });
  K.fill(M.bronze, K.path().m(32, 13).q(45, 14, 45, 30).l(50, 44).l(14, 44).l(19, 30).q(19, 14, 32, 13).z());
  K.fill(tones(M.bronze).edge, K.path().e(32, 44, 18, 3.2, 0), { mode: 'flat' });
  K.fill(M.linen, K.path().m(18.6, 31).l(45.4, 31).l(46.6, 36).l(17.4, 36).z());
  K.fill(M.linen, K.path().rr(27, 44, 10, 8, 3));
  if (K.D) K.mark(M.ink, 1.4, K.path().m(29, 47).l(35, 49), 0.5);
  K.glint(38, 22, 3, 0.85);
};
G.lesson = (K) => { // Finer Training (R5-2b, the demo hall; draft): an open drill book, a quill laid across it, a lantern mark
  K.fill(M.leather, K.path().m(8, 44).l(32, 48).l(56, 44).l(56, 50).l(32, 54).l(8, 50).z());
  K.fill(M.paper, K.path().m(10, 26).q(22, 22, 32, 30).l(32, 48).q(22, 40, 10, 44).z());
  K.fill(M.paper, K.path().m(54, 26).q(42, 22, 32, 30).l(32, 48).q(42, 40, 54, 44).z(), { k: 0.8 });
  if (K.D) for (let i = 0; i < 3; i++) { K.mark(M.ink, 1.3, K.path().m(14, 31 + i * 5).l(28, 34 + i * 5), 0.55); K.mark(M.ink, 1.3, K.path().m(36, 34 + i * 5).l(50, 31 + i * 5), 0.55); }
  K.part(M.feather, K.path().m(48, 8).q(56, 12, 40, 30).l(36, 34).q(38, 20, 48, 8).z(), 0, 1);
  K.rod(M.ink, wd(K, 1.6), K.path().m(36, 34).l(32, 40));
  K.fill(M.lantern, K.path().m(20, 44).l(24, 44).l(24, 56).l(22, 53).l(20, 56).z(), { mode: 'flat' });
};
G.bearing = (K) => { // a Bearing (Style Token, R5-2b, the demo hall; draft): a brass token with a compass needle and four ticks
  K.fill(M.brass, K.path().a(32, 33, 21, 0, TAU));
  K.fill(tones(M.brass).edge, K.path().a(32, 33, 16, 0, TAU), { mode: 'far' });
  K.fill(M.parch, K.path().a(32.5, 32.5, 14.4, 0, TAU), { k: 0.8 });
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; K.rod(M.ink, wd(K, 2), K.path().m(32 + Math.cos(a) * 11, 33 + Math.sin(a) * 11).l(32 + Math.cos(a) * 14, 33 + Math.sin(a) * 14)); }
  K.fill(M.rust, K.path().m(38, 22).l(34.5, 34.5).l(30, 31).z(), { mode: 'flat' });
  K.fill(M.ink, K.path().m(26, 44).l(29.5, 31.5).l(34, 35).z(), { mode: 'flat' });
  K.fill(M.paper, K.path().a(32, 33, wd(K, 2), 0, TAU), { mode: 'flat' });
  K.glint(41, 23, 3, 0.85);
};
G.mule = (K) => { // a pack saddle hung with two bags
  K.fill(M.woodL, K.path().m(14, 22).q(32, 8, 50, 22).l(46, 26).q(32, 16, 18, 26).z());
  for (const x of [20, 44]) { K.fill(M.leather, K.path().rr(x - 9, 24, 18, 26, 5)); K.fill(M.leatherD, K.path().rr(x - 9, 24, 18, 9, 3), { k: 0.6 }); K.fill(M.brass, K.path().rr(x - 2.6, 30, 5.2, 5.2, 1)); }
  K.seg(M.strap, 30, 18, 34, 18, wd(K, 3), wd(K, 3));
};
G.charts = (K) => { // Region Charts: two rolled charts and one open, a route on it
  K.fill(M.parch, K.path().m(10, 22).l(28, 16).l(46, 22).l(56, 18).l(56, 50).l(46, 54).l(28, 48).l(10, 54).z());
  K.fill(M.paper, K.path().m(28, 16).l(46, 22).l(46, 54).l(28, 48).z(), { mode: 'flat', alpha: 0.6 });
  K.line(M.ink, wd(K, 2), K.path().m(15, 44).q(26, 30, 36, 36).q(44, 40, 51, 26), { dash: K.small ? null : [3, 3] });
  K.fill(M.ink, starPath(K, 51, 26, wd(K, 4), 4, 0.35), { mode: 'flat' });
};
G.tracker = (K) => { // a Tracker: paw prints along a trail, a reading stick beside them
  for (const [x, y, a] of [[18, 50, 0.3], [30, 40, 0.1], [42, 30, 0.35]]) K.at(x, y, a, 0.62, () => { K.fill(M.paper, K.path().e(0, 4, 6, 5, 0)); for (const [px, py] of [[-6, -4], [-2, -8], [3, -8], [7, -4]]) K.fill(M.paper, K.path().e(px, py, 2.4, 3, 0)); });
  K.seg(M.wood, 48, 54, 54, 14, wd(K, 3.4), wd(K, 2.6), { round: true });
};
G.guide = (K) => { // a Guide: a lantern carried on a staff
  K.seg(M.woodD, 22, 58, 26, 10, wd(K, 4), wd(K, 3.4), { round: true });
  K.rod(M.woodD, wd(K, 3), K.path().m(26, 12).q(36, 8, 40, 16));
  K.rod(M.iron, wd(K, 2.2), K.path().m(40, 16).l(40, 20));
  K.glow(40, 32, 16, M.lantern, 0.55);
  K.fill(M.iron, K.path().m(33, 22).l(47, 22).l(45, 42).l(35, 42).z());
  K.fill(M.lantern, K.path().m(35.5, 24.5).l(44.5, 24.5).l(43, 39.5).l(37, 39.5).z(), { k: 0.6 });
  K.fill(M.paper, K.path().a(40, 32, wd(K, 2.4), 0, TAU), { mode: 'flat' });
};
G.spyglass = (K) => { // the Spyglass: a brass spyglass drawn out, on the diagonal
  K.at(32, 32, D45 + Math.PI / 2, 1, () => {
    K.seg(M.brass, -24, 0, -10, 0, wd(K, 8), wd(K, 8));
    K.seg(M.leather, -10, 0, 4, 0, wd(K, 10), wd(K, 10));
    K.seg(M.brass, 4, 0, 24, 0, wd(K, 12.5), wd(K, 13));
    K.fill(M.glass, K.path().e(24, 0, 2.4, 6, 0));
    for (const x of [-10, 4]) K.fill(M.bronze, K.path().rr(x - 1.4, -6.6, 2.8, 13.2, 1));
  });
  K.glint(41, 18, 2.6, 0.9);
};
// ---- currencies and points
G.coin = (K, spec) => { // a coin, a little turned, a lantern struck on its face (gold, silver, copper)
  const col = spec && spec.metal === 'silver' ? '#c8ccd0' : spec && spec.metal === 'copper' ? '#b87a44' : M.gold;
  K.fill(col, K.path().e(32, 33, 20, 21, 0));
  K.fill(tones(col).edge, K.path().e(32, 33, 14.5, 15.5, 0), { mode: 'far' });
  K.fill(col, K.path().e(32.6, 32.4, 13, 14, 0), { k: 0.8 });
  K.fill(tones(col).edge, K.path().m(28, 27).l(36, 27).l(37, 39).l(27, 39).z().m(29.5, 26).q(32, 20, 34.5, 26).z(), { mode: 'flat', alpha: 0.7 });
  K.glint(40, 23, 3.2, 0.9);
};
G.coin_big = (K, spec) => { K.inset(32, 32, 1.42, (k) => G.coin(k, spec)); }; // a coin filling its box (a price's coins, 10 px)
G.legacy_big = (K) => { K.inset(32, 33, 1.22, G.legacy); }; // the Legacy point filling its box
G.legacy = (K) => { // a Legacy point: an amber keepstone with a light held inside
  K.glow(32, 34, 22, M.lantern, 0.45);
  const p = K.path().m(32, 8).l(48, 24).l(42, 50).l(32, 57).l(22, 50).l(16, 24).z();
  K.fill(M.ochre, p);
  K.flat(tones(M.ochre).lit, K.path().m(32, 8).l(48, 24).l(36, 28).z(), 0.7);
  K.flat(tones(M.ochre).edge, K.path().m(16, 24).l(28, 30).l(32, 57).l(22, 50).z(), 0.6);
  K.fill(M.lantern, K.path().e(32, 34, wd(K, 5), wd(K, 7), 0), { mode: 'flat' });
  K.fill(M.paper, K.path().e(32.4, 33, wd(K, 2), wd(K, 3), 0), { mode: 'flat' });
};
G.camp_pt = (K) => { // a camp point: a brass token stamped with a tent
  K.fill(M.brass, K.path().a(32, 33, 20, 0, TAU));
  K.fill(tones(M.brass).edge, K.path().a(32, 33, 15, 0, TAU), { mode: 'far' });
  K.fill(M.brass, K.path().a(32.5, 32.5, 13.6, 0, TAU), { k: 0.8 });
  K.fill(tones(M.brass).edge, K.path().m(22, 40).l(32, 23).l(42, 40).z().m(30, 40).l(32, 34).l(34, 40).z(), { mode: 'flat', rule: 'evenodd', alpha: 0.85 });
  K.glint(40, 24, 3, 0.85);
};
G.sapling = (K) => { // a talent point, the Talents window: a young tree with three branches
  K.fill(M.clay, K.path().e(32, 54, 16, 4, 0));
  K.seg(M.wood, 32, 54, 32, 22, wd(K, 5), wd(K, 3.4));
  K.rod(M.wood, wd(K, 3), K.path().m(32, 38).q(24, 34, 20, 26)); K.rod(M.wood, wd(K, 3), K.path().m(32, 32).q(40, 28, 44, 20));
  for (const [x, y, a, s] of [[19, 22, -0.6, 1], [45, 16, 0.6, 1], [32, 14, 0, 1.15]]) K.at(x, y, a, s, () => { K.part(M.leaf, K.path().m(0, -10).q(8, -3, 0, 9).q(-8, -3, 0, -10).z(), 0, 1); if (K.D) K.mark(M.leafD, 1, K.path().m(0, -7).l(0, 6), 0.6); });
};
G.toll = (K) => { // a toll: a small bell struck once, the stroke ringing out
  K.at(26, 34, -0.25, 0.86, () => { K.fill(M.bronze, K.path().m(0, -20).q(14, -19, 14, -2).l(19, 12).l(-19, 12).l(-14, -2).q(-14, -19, 0, -20).z()); K.fill(M.iron, K.path().a(0, 17, wd(K, 4.4), 0, TAU)); K.glint(6, -10, 2.6, 0.85); });
  arcs(K, 40, 26, 2, { col: M.paper });
};
G.xp = (K) => { // experience: an open book with light rising off its pages
  K.glow(32, 26, 18, M.lantern, 0.5);
  K.fill(M.leather, K.path().m(8, 46).l(32, 50).l(56, 46).l(56, 52).l(32, 56).l(8, 52).z());
  K.fill(M.paper, K.path().m(10, 30).q(22, 26, 32, 34).l(32, 50).q(22, 42, 10, 46).z());
  K.fill(M.paper, K.path().m(54, 30).q(42, 26, 32, 34).l(32, 50).q(42, 42, 54, 46).z(), { k: 0.8 });
  for (const [x, y, r] of [[26, 18, 4.6], [36, 12, 6], [44, 22, 3.6]]) twinkle(K, x, y, wd(K, r), M.lantern);
};
// ---- places on the map (round medallions on the paper chart, A4 sets their states), contracts and quests (paper, ink)
G.n_notice = (K) => { // a quest: a notice nailed to a post, a seal on it
  K.seg(M.wood, 32, 58, 32, 40, wd(K, 5), wd(K, 5));
  K.fill(M.paper, K.path().m(16, 12).l(48, 14).l(47, 44).l(17, 42).z());
  if (K.D) for (let i = 0; i < 3; i++) K.mark(M.ink, 1.6, K.path().m(21, 20 + i * 6).l(42 - (i % 2) * 5, 21 + i * 6), 0.65);
  seal(K, 40, 37, wd(K, 5.6), M.wax);
  K.fill(M.iron, K.path().a(32, 15, wd(K, 1.8), 0, TAU), { mode: 'flat' });
};
G.n_crossed = (K) => { // a fight: two blades crossed
  K.at(21, 45, D45, 1.02, () => knife(K, 27, 9, { grip0: 7, guard: M.iron }));
  K.at(43, 45, -D45, 1.02, () => knife(K, 27, 9, { grip0: 7, guard: M.iron }), true);
};
G.n_elite = (K) => { // an elite: a horned helm
  for (const s of [-1, 1]) K.fill(M.bone, K.path().m(32 + s * 13, 28).q(32 + s * 24, 24, 32 + s * 22, 8).q(32 + s * 18, 20, 32 + s * 9, 22).z());
  K.fill(M.iron, K.path().m(16, 44).c(16, 26, 22, 18, 32, 18).c(42, 18, 48, 26, 48, 44).l(40, 50).l(40, 38).l(24, 38).l(24, 50).z(), { heavy: true });
  K.fill(M.ink, K.path().r(24, 32, 16, 4.4), { mode: 'flat', alpha: 0.85 });
  K.fill(M.brass, K.path().rr(30, 18, 4, 14, 1.4));
};
G.n_gate = (K) => { // a dungeon: an arched gate, its portcullis down
  K.fill(M.stone, K.path().m(10, 58).l(10, 28).q(10, 8, 32, 8).q(54, 8, 54, 28).l(54, 58).z());
  K.fill(M.ink, K.path().m(19, 58).l(19, 30).q(19, 16, 32, 16).q(45, 16, 45, 30).l(45, 58).z(), { mode: 'flat' });
  for (const x of [24, 30, 36, 42]) K.seg(M.iron, x - 1, 18, x - 1, 58, wd(K, 2.6), wd(K, 2.6));
  for (const y of [30, 42]) K.seg(M.iron, 19, y, 45, y, wd(K, 2.4), wd(K, 2.4));
  if (K.D) K.mark(M.stoneD, 1.3, K.path().m(12, 36).l(18, 36).m(46, 40).l(52, 40).m(14, 48).l(18, 48), 0.6);
};
G.n_fire = (K) => { // a rest: a campfire, logs crossed under it
  K.seg(M.woodD, 14, 54, 48, 44, wd(K, 5.4), wd(K, 5));
  K.seg(M.wood, 16, 44, 50, 54, wd(K, 5.4), wd(K, 5));
  flame(K, 32, 48, 26, 38, 3);
};
G.n_vendor = (K) => { // a vendor: a merchant's sack, a coin on its knot
  K.fill(M.cloth, K.path().m(22, 18).q(14, 30, 14, 42).q(14, 56, 32, 56).q(50, 56, 50, 42).q(50, 30, 42, 18).z());
  K.fill(M.cloth, K.path().m(22, 18).l(16, 10).l(26, 13).l(32, 8).l(38, 13).l(48, 10).l(42, 18).z(), { k: 0.7 });
  K.seg(M.rope, 20, 19, 44, 19, wd(K, 3.4), wd(K, 3.4), { round: true });
  coinStack(K, 32, 42, 2, wd(K, 14));
};
G.n_trainer = (K) => { // a trainer: an open book and a quill
  K.fill(M.leather, K.path().m(8, 44).l(32, 48).l(56, 44).l(56, 50).l(32, 54).l(8, 50).z());
  K.fill(M.paper, K.path().m(10, 26).q(22, 22, 32, 30).l(32, 48).q(22, 40, 10, 44).z());
  K.fill(M.paper, K.path().m(54, 26).q(42, 22, 32, 30).l(32, 48).q(42, 40, 54, 44).z(), { k: 0.8 });
  if (K.D) for (let i = 0; i < 3; i++) K.mark(M.ink, 1.2, K.path().m(14, 31 + i * 4).q(22, 29 + i * 4, 29, 35 + i * 4), 0.55);
  K.at(44, 22, 0.5, 1, () => { K.part(M.feather, K.path().m(0, -16).q(7, -8, 1, 10).l(-1, 10).q(-5, -6, 0, -16).z(), 0, 1); K.seg(M.ink, 0, 10, 0, 16, 1.6, 1); });
};
G.n_chest = (K) => { // treasure: an iron-bound chest
  K.fill(M.wood, K.path().m(10, 30).q(10, 16, 32, 16).q(54, 16, 54, 30).z());
  K.fill(M.wood, K.path().r(10, 30, 44, 24), { k: 0.9 });
  for (const x of [16, 46]) K.fill(M.iron, K.path().r(x - 2, 17, 5, 37));
  K.fill(M.iron, K.path().r(10, 29, 44, 3.6));
  K.fill(M.brass, K.path().rr(28, 30, 8, 10, 1.5));
  K.fill(M.ink, K.path().r(31, 34, 2, 3.4), { mode: 'flat' });
};
G.n_stone = (K) => { // a shrine: a standing stone, a rune glowing on it
  K.fill(M.clay, K.path().e(32, 55, 20, 4.5, 0));
  K.fill(M.stone, K.path().m(20, 56).l(22, 20).q(26, 8, 34, 8).q(44, 10, 44, 22).l(46, 56).z());
  K.glow(33, 32, 11, M.heal, 0.6);
  K.line(M.heal, wd(K, 3), K.path().m(33, 22).l(33, 42).m(27, 28).l(33, 32).l(39, 28));
};
G.n_hub = (K) => { // the hub: a house with a lit window under a steep roof
  K.fill(M.clay, K.path().r(14, 30, 36, 26));
  K.fill(M.woodD, K.path().m(8, 32).l(32, 10).l(56, 32).l(50, 34).l(32, 18).l(14, 34).z());
  K.fill(M.wood, K.path().m(14, 32).l(32, 16).l(50, 32).z(), { k: 0.7 });
  K.fill(M.woodD, K.path().rr(18, 40, 9, 16, 1.5));
  K.glow(38, 43, 9, M.lantern, 0.6);
  K.fill(M.lantern, K.path().r(33, 38, 10, 9), { mode: 'flat' });
  K.line(M.woodD, 1.6, K.path().m(38, 38).l(38, 47).m(33, 42.5).l(43, 42.5));
};
G.n_tent = (K) => { // the camp: a tent, a pennant on its pole
  K.seg(M.woodD, 32, 8, 32, 18, 2.4, 2.4);
  K.fill(M.ochre, K.path().m(32, 8).l(42, 11).l(32, 14).z());
  K.fill(M.cloth, K.path().m(6, 54).l(32, 16).l(58, 54).z());
  K.fill(M.umber, K.path().m(26, 54).l(32, 30).l(38, 54).z(), { mode: 'flat' });
  if (K.D) K.mark(tones(M.cloth).edge, 1.3, K.path().m(14, 50).l(30, 22).m(50, 50).l(34, 22), 0.4);
};
G.n_crown = (K) => { // a boss: a dark crown
  K.fill(M.iron, K.path().m(10, 48).l(12, 20).l(22, 32).l(32, 14).l(42, 32).l(52, 20).l(54, 48).z(), { heavy: true });
  K.fill(M.ironD, K.path().r(10, 44, 44, 8), { k: 0.6 });
  for (const [x, y] of [[12, 20], [32, 14], [52, 20]]) K.fill(M.ochre, K.path().a(x, y, wd(K, 3.2), 0, TAU));
  K.fill(M.ochre, K.path().rr(28, 45, 8, 5, 1.2), { mode: 'flat' });
};
G.k_cull = (K) => { // a Cull contract: a tally of five strokes and two blades
  for (let i = 0; i < 4; i++) K.line(M.ink, wd(K, 3.4), K.path().m(14 + i * 7, 22).l(14 + i * 7, 50));
  K.line(M.ink, wd(K, 3.4), K.path().m(10, 44).l(42, 26));
  K.at(48, 40, D45 - 0.2, 0.62, () => knife(K, 24, 10, { grip0: 8, guard: M.iron }));
};
G.k_bounty = (K) => { // a Bounty: a wanted notice with a horned helm drawn on it
  K.fill(M.paper, K.path().m(12, 8).l(52, 10).l(50, 58).l(14, 56).z());
  K.inset(32, 31, 0.62, G.n_elite);
  if (K.D) K.mark(M.ink, 1.6, K.path().m(20, 48).l(44, 49), 0.7);
  seal(K, 44, 50, wd(K, 4.6), M.wax);
};
G.k_delve = (K) => { // a Delve: a gate with a lantern hung beside it
  K.inset(27, 35, 0.8, G.n_gate);
  K.glow(50, 24, 10, M.lantern, 0.55);
  K.rod(M.iron, wd(K, 2), K.path().m(50, 10).l(50, 16));
  K.fill(M.iron, K.path().m(45, 16).l(55, 16).l(53, 30).l(47, 30).z());
  K.fill(M.lantern, K.path().m(47, 18).l(53, 18).l(52, 28).l(48, 28).z(), { mode: 'flat' });
};
G.q_slay = (K) => { G.n_crossed(K); }; // slay
G.q_rescue = (K) => { // rescue: a shepherd's crook, to bring the lost ones home
  K.seg(M.wood, 22, 58, 30, 22, wd(K, 4.6), wd(K, 4.2), { round: true });
  K.rod(M.wood, wd(K, 4.4), K.path().m(30, 22).q(32, 8, 42, 8).q(52, 9, 50, 20).q(48, 26, 42, 24));
  K.fill(M.paper, K.path().e(44, 46, 9, 7, 0)); K.fill(M.ink, K.path().e(52, 44, 3.4, 2.6, 0), { mode: 'flat' });
  for (const x of [39, 47]) K.seg(M.ink, x, 51, x, 56, 1.8, 1.8, { mode: 'flat' });
};
G.q_scout = (K) => { eye(K, 32, 32, 42, 22, { iris: M.water }); }; // scout: an open eye
G.q_gather = (K) => { // gather: a basket of sheaves
  for (const [x, a] of [[24, -0.3], [32, 0], [40, 0.3]]) K.at(x, 34, a, 1, () => { K.seg('#d9b45a', 0, 6, 0, -20, wd(K, 3), wd(K, 3)); K.fill('#d9b45a', K.path().e(0, -22, wd(K, 3.6), 6, 0)); });
  K.fill(M.woodL, K.path().m(12, 34).l(52, 34).l(47, 56).l(17, 56).z());
  if (K.D) for (const y of [40, 46, 52]) K.mark(M.woodD, 1.4, K.path().m(14, y).l(50, y), 0.5);
};
G.q_deliver = (K) => { // deliver: a parcel tied with string, a tag on it
  K.fill(M.parch, K.path().m(12, 26).l(36, 18).l(54, 26).l(54, 48).l(30, 56).l(12, 48).z());
  K.flat(tones(M.parch).edge, K.path().m(30, 34).l(54, 26).l(54, 48).l(30, 56).z(), 0.35);
  K.line(M.rope, wd(K, 2.6), K.path().m(12, 37).l(30, 45).l(54, 37).m(23, 22).l(42, 30).l(42, 52));
  K.fill(M.paper, K.path().rr(44, 10, 12, 8, 1.5));
};
// ---- the HUD's buttons (umber ground: a traveller's kit, D129 dark panels)
G.h_char = (K) => { // Character: a hooded traveller, head and shoulders
  K.fill(M.leather, K.path().m(10, 58).c(10, 46, 18, 40, 32, 40).c(46, 40, 54, 46, 54, 58).z());
  K.fill(M.moss, K.path().m(18, 44).c(16, 26, 20, 10, 33, 10).c(46, 10, 50, 26, 47, 44).z());
  K.fill(M.clay, K.path().e(34, 30, 8, 9.6, 0));
  K.fill(M.ink, K.path().m(24, 28).c(24, 18, 30, 16, 36, 17).c(42, 18, 44, 22, 44, 26).c(38, 22, 30, 22, 24, 28).z(), { mode: 'flat', alpha: 0.55 });
};
G.h_spellbook = (K) => { book(K, 12, 12, 34, 42, M.water, { emblem: (x, y) => twinkle(K, x, y, wd(K, 9), M.lantern) }); };
G.h_questlog = (K) => { // Quest log: a journal with a ribbon and a seal
  book(K, 12, 12, 34, 42, M.leather, { clasp: false, emblem: (x, y) => seal(K, x, y + 4, wd(K, 6.4), M.wax) });
  K.seg(M.ochre, 36, 54, 38, 61, wd(K, 3), wd(K, 3));
};
G.h_map = (K) => { // Zone map: a folded chart under a compass rose
  K.fill(M.parch, K.path().m(8, 20).l(24, 14).l(40, 20).l(56, 14).l(56, 50).l(40, 56).l(24, 50).l(8, 56).z());
  K.flat(tones(M.parch).edge, K.path().m(24, 14).l(40, 20).l(40, 56).l(24, 50).z(), 0.3);
  K.fill(M.ink, starPath(K, 32, 34, wd(K, 15), 4, 0.24), { mode: 'flat', alpha: 0.85 });
  K.fill(M.ochre, starPath(K, 32, 34, wd(K, 9), 4, 0.24, -Math.PI / 4), { mode: 'flat' });
};
G.h_settings = (K) => { // Menu and settings: a brass cog
  const p = K.path(); const n = 8;
  for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n; const r = i % 2 ? 15 : 21; const a0 = a - 0.18; const a1 = a + 0.18; (i ? p.l(32 + Math.cos(a0) * r, 32 + Math.sin(a0) * r) : p.m(32 + Math.cos(a0) * r, 32 + Math.sin(a0) * r)); p.l(32 + Math.cos(a1) * r, 32 + Math.sin(a1) * r); }
  p.z().m(39, 32).a(32, 32, 7, 0, TAU, true);
  K.fill(M.brass, p, { rule: 'evenodd' });
};
G.h_autoplay = (K) => { // Autoplay: a clockwork winding key, its two lobes up
  K.seg(M.brass, 32, 58, 32, 30, wd(K, 5), wd(K, 5));
  for (const x of [32]) K.fill(M.brass, K.path().rr(x - 7, 50, 7, 5, 1).rr(x - 7, 42, 5, 4, 1));
  for (const s of [-1, 1]) K.fill(M.brass, K.path().e(32 + s * 11, 18, 10, 12, s * 0.35));
  K.fill(tones(M.brass).edge, K.path().a(32, 26, 4.4, 0, TAU));
  for (const s of [-1, 1]) K.fill(tones(M.brass).deep, K.path().e(32 + s * 11, 18, 4, 5.6, s * 0.35), { mode: 'flat' });
};
G.h_speed = (K) => { // Animation speed: two arrowheads running forward
  for (const x of [14, 32]) K.fill(M.lantern, K.path().m(x, 16).l(x + 18, 32).l(x, 48).z());
  streaks(K, [[6, 26, 11, 26], [4, 38, 10, 38]]);
};
G.h_pass = (K) => { // Pass: an open hand held up, palm out
  K.fill(M.clay, K.path().m(20, 58).l(18, 34).q(14, 28, 18, 26).l(22, 30).l(22, 14).q(25, 10, 28, 14).l(28, 26).l(30, 10).q(33, 6, 36, 10).l(36, 26).l(38, 12).q(41, 9, 44, 13).l(43, 28).l(45, 18).q(48, 15, 50, 19).l(48, 38).q(46, 50, 40, 58).z());
};
G.h_flee = (K) => { // Flee: a boot running off, the dust behind it
  K.inset(36, 30, 0.86, G.g_feet, -0.3);
  puff(K, [[12, 50, 6], [8, 42, 4.6], [18, 56, 4]], M.smokeL);
};
// ---- Hall entries, boons, pets
G.vigor = (K) => { // Vigor: a heart of amber glass, a lantern light inside
  K.glow(32, 34, 20, M.lantern, 0.4);
  K.fill(M.ochre, K.path().m(32, 54).c(10, 40, 8, 18, 22, 14).c(28, 12, 32, 18, 32, 22).c(32, 18, 36, 12, 42, 14).c(56, 18, 54, 40, 32, 54).z());
  K.fill(M.lantern, K.path().e(30, 28, 6, 6.6, 0), { mode: 'flat', alpha: 0.85 });
  K.glint(42, 22, 3, 0.9);
};
G.whetstone = (K) => { // Edge: a whetstone with a blade drawn across it
  K.fill(M.stone, K.path().m(10, 44).l(42, 34).l(54, 40).l(22, 52).z());
  K.fill(M.stoneD, K.path().m(10, 44).l(22, 52).l(22, 56).l(10, 48).z(), { mode: 'flat' });
  K.at(38, 26, D45, 0.95, () => knife(K, 24, 10, { grip0: 8 }));
  for (const [x, y] of [[26, 40], [30, 36], [24, 36]]) twinkle(K, x, y, wd(K, 3), M.lantern);
};
G.lens = (K) => { // Keen: a reading lens over a mark
  K.fill(M.ink, starPath(K, 26, 38, 6, 4, 0.3), { mode: 'flat', alpha: 0.6 });
  K.seg(M.woodD, 40, 44, 54, 58, wd(K, 5.4), wd(K, 5), { round: true });
  K.rod(M.brass, wd(K, 4.4), K.path().a(28, 30, 15, 0, TAU));
  K.fill(M.glass, K.path().a(28, 30, 13, 0, TAU), { alpha: 0.5 });
  K.glint(33, 25, 3.4, 0.9);
};
G.book_open = (K) => { G.n_trainer(K); };
G.pick = (K) => { // Prospector: a pick and a nugget
  K.at(30, 34, -0.5, 1, () => { K.seg(M.woodL, 0, 24, 0, -14, wd(K, 4.6), wd(K, 4.2), { round: true }); K.rod(M.iron, wd(K, 5), K.path().m(-20, -6).q(-6, -20, 0, -18).q(6, -20, 20, -6)); });
  K.fill(M.gold, K.path().m(42, 48).l(50, 42).l(57, 47).l(54, 56).l(44, 56).z());
  K.glint(51, 46, 2, 0.9);
};
G.satchel = (K) => { // a satchel (Bags, Packed Satchel): leather, buckled flap
  K.fill(M.leather, K.path().m(12, 26).q(12, 20, 18, 20).l(46, 20).q(52, 20, 52, 26).l(53, 50).q(53, 56, 47, 56).l(17, 56).q(11, 56, 11, 50).z());
  K.seg(M.strap, 20, 21, 24, 8, wd(K, 3.4), wd(K, 3.4)); K.seg(M.strap, 44, 21, 40, 8, wd(K, 3.4), wd(K, 3.4)); K.seg(M.strap, 24, 8, 40, 8, wd(K, 3.4), wd(K, 3.4), { round: true });
  K.fill(M.leatherD, K.path().m(11, 25).q(11, 19, 18, 19).l(46, 19).q(53, 19, 53, 25).l(53, 33).q(32, 42, 11, 33).z(), { k: 0.8 });
  K.fill(M.brass, K.path().rr(28, 32, 8, 8, 1.5));
  K.fill(M.leatherD, K.path().r(30.5, 34.5, 3, 3), { mode: 'flat', tone: 'edge' });
};
G.satchel_flask = (K) => { K.inset(28, 36, 0.82, G.satchel); K.inset(46, 26, 0.5, (k) => flask(k, 'round', M.heal), 0.2); };
G.heirloom = (K) => { K.at(35, 30, D45, 1.18, () => knife(K, 27, 11, { grip0: 9, guard: M.gold, grip: M.wood })); gem(K, 22, 44, 7, M.water); };
G.pouch = (K) => { // Pockets: a drawstring pouch
  K.fill(M.leather, K.path().m(22, 22).q(10, 34, 14, 48).q(18, 58, 32, 58).q(46, 58, 50, 48).q(54, 34, 42, 22).z());
  K.fill(M.leather, K.path().m(22, 22).l(18, 12).l(28, 16).l(32, 10).l(36, 16).l(46, 12).l(42, 22).z(), { k: 0.7 });
  K.seg(M.rope, 20, 23, 44, 23, wd(K, 3.4), wd(K, 3.4), { round: true });
  K.rod(M.rope, wd(K, 2.4), K.path().m(44, 23).q(52, 28, 50, 36));
};
G.ledger = (K) => { book(K, 12, 12, 34, 42, M.leatherD, { emblem: (x, y) => coinStack(K, x, y + 6, 3, wd(K, 12)) }); };
G.winged_boot = (K) => { for (let i = 0; i < 3; i++) K.part(M.feather, K.path().m(22, 22 + i * 6).q(10 - i * 2, 14 + i * 6, 4, 24 + i * 7).q(12, 27 + i * 6, 22, 27 + i * 6).z(), 1, 0); K.inset(36, 34, 0.8, G.g_feet); };
G.compass = (K) => { // Old Hand: a brass compass, its needle pointing
  K.fill(M.brass, K.path().a(32, 33, 21, 0, TAU));
  K.fill(M.paper, K.path().a(32, 33, 16, 0, TAU), { k: 0.6 });
  K.fill(M.ochre, K.path().m(32, 18).l(36, 33).l(32, 48).l(28, 33).z(), { mode: 'flat' });
  K.fill(M.ink, K.path().m(32, 33).l(36, 33).l(32, 48).l(28, 33).z(), { mode: 'flat', alpha: 0.75 });
  K.fill(M.iron, K.path().a(32, 33, wd(K, 2.4), 0, TAU));
  K.fill(M.brass, K.path().rr(29, 8, 6, 6, 2));
};
G.crate = (K) => { // Quartermaster: a supply crate
  K.fill(M.woodL, K.path().m(10, 24).l(34, 16).l(54, 22).l(54, 48).l(30, 56).l(10, 48).z());
  K.flat(tones(M.woodL).edge, K.path().m(30, 30).l(54, 22).l(54, 48).l(30, 56).z(), 0.4);
  K.line(M.woodD, wd(K, 2.4), K.path().m(10, 24).l(30, 30).l(54, 22).m(30, 30).l(30, 56).m(12, 30).l(28, 50).m(32, 50).l(52, 28));
};
G.alembic = (K) => { // Alchemist: an alembic over a small flame
  flame(K, 32, 58, 12, 12, 1);
  K.fill(M.glass, K.path().a(32, 36, 15, 0, TAU), { alpha: 0.65 });
  K.c.save(); K.c.clip(K.path().a(32, 36, 15, 0, TAU).p); K.fill(M.heal, K.path().r(14, 38, 36, 16)); K.c.restore();
  K.rod(M.glass, wd(K, 4), K.path().m(32, 21).q(32, 10, 44, 12).l(56, 18));
  K.fill(M.cork, K.path().rr(28, 18, 8, 5, 1.2));
  K.glint(38, 29, 3, 0.9);
};
G.relic = (K) => { gem(K, 32, 32, wd(K, 36), M.water); }; // Relics: a cut stone
G.oath = (K) => { scroll(K, 16, 14, 32, 36); seal(K, 40, 46, wd(K, 7), M.wax); }; // Oaths: a sealed oath
G.hawk = (K) => { // Stormhawk: a hawk's head, hooked beak to the right
  K.fill('#5b6f7c', K.path().m(14, 52).c(12, 34, 18, 18, 32, 16).c(42, 15, 48, 20, 50, 26).l(56, 30).q(56, 38, 49, 37).l(46, 36).c(44, 44, 36, 50, 30, 56).z());
  K.fill(M.ochre, K.path().m(46, 24).q(56, 24, 57, 32).q(54, 38, 49, 37).l(47, 31).z());
  K.fill(M.lantern, K.path().e(38, 25, 3, 2.4, 0), { mode: 'flat' });
  if (K.D) K.fill(M.ink, K.path().a(38.6, 25, 1.2, 0, TAU), { mode: 'flat' });
  K.fill(M.feather, K.path().m(20, 50).q(26, 38, 40, 36).q(32, 44, 30, 56).z(), { k: 0.6 });
};
G.boar = (K) => { // Thornback: a boar's head with tusks and a spiny ridge
  for (let i = 0; i < 5; i++) K.fill(M.bone, K.path().m(14 + i * 6, 22 - i * 1.4).l(17 + i * 6, 10 - i * 1.4).l(20 + i * 6, 22 - i * 1.4).z());
  K.fill('#6b4a2e', K.path().m(10, 44).c(8, 28, 20, 18, 34, 18).c(44, 18, 50, 24, 54, 34).l(58, 38).q(58, 46, 52, 46).l(40, 48).c(34, 54, 20, 56, 10, 44).z());
  K.fill(M.bone, K.path().m(46, 46).q(52, 50, 50, 38).q(48, 44, 44, 45).z());
  K.fill(M.lantern, K.path().e(38, 30, 2.4, 2, 0), { mode: 'flat' });
  K.fill(M.ink, K.path().e(56, 40, 1.4, 1.8, 0), { mode: 'flat' });
};
G.cat = (K) => { // Duskcat: a cat's head, ears up, eyes lit
  K.fill('#33384a', K.path().m(12, 30).l(14, 10).l(24, 20).q(32, 17, 40, 20).l(50, 10).l(52, 30).q(54, 48, 32, 54).q(10, 48, 12, 30).z());
  for (const x of [24, 40]) K.fill(M.lantern, K.path().e(x, 33, wd(K, 4.6), wd(K, 3), x < 32 ? 0.2 : -0.2), { mode: 'flat' });
  if (K.D) for (const x of [24, 40]) K.fill(M.ink, K.path().e(x, 33, 1, 2.6, 0), { mode: 'flat' });
  K.fill(M.ink, K.path().m(29, 41).l(35, 41).l(32, 44).z(), { mode: 'flat' });
  if (K.D) for (const s of [-1, 1]) K.line(rgba(M.paper, 0.6), 1, K.path().m(32 + s * 6, 44).l(32 + s * 18, 42).m(32 + s * 6, 46).l(32 + s * 17, 47));
};
G.pet_double = (K) => { wolfHead(K, 26, 38, 0.92, M.fur, { open: true }); for (const y of [16, 26]) K.flat(rgba(M.paper, 0.9), K.path().m(40, y + 12).q(46, y, 56, y - 4).q(48, y + 4, 42, y + 14).z()); }; // Ridgewolf: strikes twice
G.pet_taunt = (K) => { G.boar(K); arcs(K, 6, 30, 1, { col: M.paper }); }; // Thornback: draws the enemies on itself
G.pet_crit = (K) => { G.cat(K); twinkle(K, 50, 12, wd(K, 7), M.lantern); }; // Duskcat: hits hard
G.pet_cleave = (K) => { G.hawk(K); K.flat(rgba(M.paper, 0.85), K.path().m(6, 30).q(10, 10, 30, 6).q(16, 14, 10, 32).z()); }; // Stormhawk: strikes a second enemy
G.seal_big = (K) => { seal(K, 32, 32, wd(K, 24), M.wax); };
G.clarity = (K) => { // Clarity: a clear prism splitting a beam of light
  K.flat(rgba(M.paper, 0.7), K.path().m(4, 36).l(20, 32).l(20, 36).z());
  K.fill(M.glass, K.path().m(32, 12).l(48, 48).l(16, 48).z(), { alpha: 0.8 });
  K.flat(rgba(M.white, 0.5), K.path().m(32, 12).l(24, 48).l(16, 48).z());
  for (const [c, y] of [[M.lantern, 30], [M.heal, 36], [M.waterL, 42]]) K.flat(rgba(c, 0.9), K.path().m(40, y - 4).l(60, y - 2).l(60, y + 1).l(40, y - 1).z());
};
G.fury = (K) => { G.enraged(K); };
G.plenty = (K) => { G.pouch(K); coinStack(K, 46, 52, 2, wd(K, 12)); };
G.ember_boon = (K) => { G.c_ember(K); };

// ---- talents (rules 6): a talent that changes a spell shows that spell's object; the others their own, on the tree's ground
const leafAt = (K, x, y, a, s = 1, col = M.leaf) => K.at(x, y, a, s, () => { K.part(col, K.path().m(0, -10).q(7.5, -3, 0, 9).q(-7.5, -3, 0, -10).z(), 0, 1); if (K.D) K.mark(tones(col).edge, 1, K.path().m(0, -7).l(0, 7), 0.6); });
G.t_swift = (K) => { // Swift Hands: an open hand in motion
  streaks(K, [[6, 30, 14, 30], [8, 38, 16, 38], [6, 46, 13, 46]]);
  K.inset(36, 32, 0.92, G.h_pass, 0.35);
};
G.t_serrated = (K) => { // Serrated Finish: a blade with a saw-toothed edge
  K.at(34, 31, D45, 1.12, () => {
    const p = K.path().m(0, -28).l(5.6, -18);
    for (let y = -18; y < 0; y += 4) p.l(7.4, y + 1.6).l(5.6, y + 4);
    p.l(-5.6, 0).c(-6, -12, -3, -22, 0, -28).z();
    K.part(M.steel, p, 0, 1);
    K.seg(M.brass, -7, 2, 7, 2, wd(K, 3.6), wd(K, 3.6), { round: true });
    K.seg(M.leather, 0, 3.6, 0, 13, wd(K, 4.6), wd(K, 4.2));
  });
};
G.t_riposte = (K) => { // Riposte Stance: two blades meeting edge on edge, a spark between
  K.at(20, 46, D45 + 0.15, 0.9, () => knife(K, 27, 9, { grip0: 8 }));
  K.at(46, 46, -D45 - 0.15, 0.9, () => knife(K, 27, 9, { grip0: 8, guard: M.iron }), true);
  K.fill(M.lantern, starPath(K, 32, 24, wd(K, 7), 6, 0.35));
};
G.t_keen_point = (K) => { K.at(30, 36, D45, 1.12, () => knife(K, 26, 10, { grip0: 8 })); K.glow(48, 16, 11, M.white, 0.6); twinkle(K, 48, 16, wd(K, 9), M.white); }; // Keen Calculus
G.t_momentum = (K) => { // Ruthless Momentum: a turning arrow round a spark of energy
  K.rod(M.paper, wd(K, 4), K.path().a(32, 33, 18, -2.4, 1.9));
  K.fill(M.paper, K.path().m(16, 12).l(24, 20).l(13, 22).z());
  K.fill(M.lantern, K.path().m(35, 18).l(26, 35).l(32, 35).l(28, 48).l(39, 30).l(33, 30).z());
};
G.t_twin_fangs = (K) => { // Twin Fangs: two curved fangs
  for (const [x, a] of [[24, -0.2], [40, 0.2]]) K.at(x, 32, a, 1, () => K.part(M.bone, K.path().m(-6, -20).q(8, -20, 6, -4).q(4, 10, -2, 20).q(-2, 4, -6, -8).z(), 0, 1));
};
G.t_soft_step = (K) => { // Silent Footing: a felt boot on its toe, a hush about it
  K.inset(34, 34, 0.88, G.g_feet, -0.45);
  for (const [x, y] of [[12, 52], [18, 57], [8, 44]]) K.fill(M.paper, K.path().a(x, y, wd(K, 2), 0, TAU), { alpha: 0.85 });
};
G.t_slippery = (K) => { // Slippery: an eel slipping through
  const p = K.path().m(8, 46).c(16, 30, 26, 56, 36, 38).c(42, 26, 50, 24, 56, 18).l(58, 22).c(52, 30, 46, 32, 40, 42).c(30, 62, 18, 40, 12, 50).z();
  K.fill(M.slate, p);
  K.fill(M.lantern, K.path().a(53, 21, wd(K, 1.6), 0, TAU), { mode: 'flat' });
  if (K.D) K.mark(tones(M.slate).lit, 1.2, K.path().m(14, 44).c(20, 36, 28, 50, 36, 36), 0.6);
};
G.t_shade_wisp = (K) => { // Lingering Shade: a wisp of shadow curling and staying
  K.fill('#4f4b57', K.path().m(14, 56).c(8, 40, 22, 34, 26, 22).c(28, 12, 40, 8, 46, 16).c(50, 24, 40, 30, 36, 24).c(40, 22, 42, 18, 38, 16).c(32, 16, 32, 26, 30, 32).c(26, 42, 34, 50, 24, 58).z());
  for (const [x, y] of [[46, 38], [52, 30]]) K.fill(M.lantern, K.path().a(x, y, wd(K, 2), 0, TAU), { mode: 'flat' });
};
G.t_veil_leaf = (K) => { puff(K, [[22, 38, 11], [36, 36, 12], [46, 44, 8], [16, 48, 6]], M.smokeL); leafAt(K, 40, 22, 0.6, 1.2); }; // Veiled Recovery
G.t_patience = (K) => { // Ambusher's Patience: an hourglass and a knife held ready
  K.inset(26, 32, 0.78, G.hourglass_rev, -0.45);
  K.at(44, 40, D45, 0.7, () => knife(K, 24, 10, { grip0: 8 }));
};
G.t_night_eye = (K) => { // Night Instinct: a crescent moon with an eye open in its hollow
  K.fill(M.paper, K.path().a(32, 32, 21, 0, TAU).m(44, 26).a(42, 26, 17, 0, TAU, true), { rule: 'evenodd' });
  eye(K, 36, 36, 18, 10, { iris: M.ochre });
};
G.t_sidestep = (K) => { // Death's Sidestep: a falling blade missing, a step aside curving away
  K.fill(M.stone, K.path().m(16, 8).l(32, 8).l(29, 15).l(24, 34).l(19, 15).z());
  K.rod(M.paper, wd(K, 4), K.path().m(26, 50).q(40, 52, 46, 36));
  K.fill(M.paper, K.path().m(41, 34).l(50, 30).l(50, 40).z());
  K.inset(22, 50, 0.32, G.g_feet);
};
G.t_coated = (K) => { K.at(34, 30, D45, 1.12, () => knife(K, 26, 10, { grip0: 8, blade: '#c8d08a' })); for (const [x, y, r] of [[42, 34, 3.6], [47, 44, 2.8]]) drop(K, x, y, wd(K, r), M.poison); }; // Toxic Coating
G.t_mixture = (K) => { // Lethal Mixture: two vials poured into one
  K.inset(22, 30, 0.6, (k) => flask(k, 'tall', M.poison), -0.7);
  K.inset(44, 40, 0.66, (k) => flask(k, 'round', M.poisonD), 0);
  K.rod(M.poison, wd(K, 2.6), K.path().m(30, 24).q(40, 22, 43, 30));
};
G.t_crippling = (K) => { // Crippling Toxin: a blade bent and weak under a venom drop
  K.at(28, 42, D45 + 0.9, 0.9, () => knife(K, 22, 9, { grip0: 8, blade: M.steelD }));
  drop(K, 42, 26, wd(K, 9), M.poison);
};
G.t_hemorrhage = (K) => { G.bleed(K); twinkle(K, 48, 16, wd(K, 8), M.lantern); }; // Hemorrhage Mastery: bleeding that can crit
G.t_septic = (K) => { // Septic Edge: a jagged hooked knife, bubbles rising off it
  K.inset(30, 34, 0.95, G.w_hook);
  for (const [x, y, r] of [[48, 22, 3.6], [52, 32, 2.6], [44, 14, 2.4]]) { K.fill(M.poison, K.path().a(x, y, wd(K, r), 0, TAU)); K.glint(x + 1, y - 1, r * 0.4, 0.8); }
};
G.t_fester = (K) => { // Fester: a pool bubbling up
  K.fill(M.poisonD, K.path().e(32, 46, 22, 9, 0));
  K.fill(M.poison, K.path().e(32, 44, 17, 6, 0), { k: 0.6 });
  for (const [x, y, r] of [[24, 34, 5], [36, 28, 6.4], [44, 38, 4], [30, 18, 3.4]]) { K.fill(M.poison, K.path().a(x, y, wd(K, r), 0, TAU)); K.glint(x + r * 0.3, y - r * 0.35, r * 0.4, 0.8); }
};
G.t_plague = (K) => { // Plague Heart: a seed pod splitting, its spores drifting off
  K.fill(M.poisonD, K.path().m(32, 12).c(46, 18, 46, 44, 32, 54).c(18, 44, 18, 18, 32, 12).z());
  K.fill(M.poison, K.path().m(32, 18).c(38, 26, 38, 40, 32, 48).c(28, 40, 28, 26, 32, 18).z(), { mode: 'flat' });
  for (const [x, y, r] of [[50, 16, 2.6], [54, 28, 2], [12, 20, 2.4], [10, 34, 1.8], [50, 42, 2.2]]) K.fill(M.poison, K.path().a(x, y, wd(K, r), 0, TAU));
};
G.t_kindling = (K) => { // Kindling: a bundle of sticks tied, a small flame catching
  for (const [x0, y0, x1, y1] of [[14, 54, 46, 26], [18, 56, 50, 32], [12, 48, 44, 22]]) K.seg(M.woodL, x0, y0, x1, y1, wd(K, 4.4), wd(K, 3.6), { round: true });
  K.seg(M.rope, 24, 34, 34, 46, wd(K, 3.4), wd(K, 3.4));
  flame(K, 46, 26, 14, 20, 2);
};
G.t_searing = (K) => { // Searing Focus: a lens bending light down to a flame
  K.flat(rgba(M.lantern, 0.4), K.path().m(14, 6).l(42, 6).l(30, 40).z());
  K.rod(M.brass, wd(K, 4), K.path().e(28, 18, 14, 5, 0, 0, TAU));
  K.fill(M.glass, K.path().e(28, 18, 12, 3.6, 0), { alpha: 0.7 });
  flame(K, 30, 56, 16, 18, 1);
};
G.t_combust = (K) => { K.fill(M.ember, starPath(K, 32, 33, wd(K, 24), 10, 0.5)); K.fill(M.flame, starPath(K, 32, 33, wd(K, 16), 10, 0.55, -0.2), { k: 0.6 }); K.fill(M.lantern, K.path().a(32, 33, wd(K, 6.4), 0, TAU), { mode: 'flat' }); }; // Combustive Crits
G.t_wildfire = (K) => { // Wildfire: flames running through grass
  for (const [x, h, l] of [[16, 26, 2], [30, 36, 4], [46, 24, 3]]) flame(K, x, 50, 16, h, l);
  for (let i = 0; i < 9; i++) K.seg(M.moss, 8 + i * 6, 58, 10 + i * 6 + (i % 2 ? 2 : -2), 48, wd(K, 2.4), wd(K, 1.2));
};
G.t_heat_haze = (K) => { // Heat Haze: wavering air over a flame, a ward ring round it
  runeRing(K, 32, 34, 22, M.arcaneL, 2.4);
  flame(K, 32, 50, 18, 24, 2);
  for (const y of [16, 22]) K.rod(rgba(M.paper, 0.85), wd(K, 2.4), K.path().m(20, y).q(26, y - 4, 32, y).q(38, y + 4, 44, y));
};
G.t_hoarfrost = (K) => { K.inset(32, 32, 0.92, G.brace); for (const [x, y, r] of [[18, 18, 7], [46, 46, 6]]) crystal(K, x, y, r, M.ice); }; // Hoarfrost Skin
G.t_deep_chill = (K) => { crystal(K, 26, 26, 16, M.ice); K.fill(M.water, K.path().m(46, 56).l(56, 44).l(50, 44).l(50, 32).l(42, 32).l(42, 44).l(36, 44).z()); }; // Deep Chill
G.t_brittle = (K) => { // Brittle: an ice block cracked across
  G.frozen(K);
  K.line(M.ink, wd(K, 2), K.path().m(20, 16).l(28, 26).l(24, 32).l(32, 40));
};
G.t_shatter = (K) => { // Shatter: ice bursting into shards
  for (let i = 0; i < 7; i++) { const a = (i * TAU) / 7 - 0.3; const d = 10 + (i % 3) * 5; K.at(32 + Math.cos(a) * d, 33 + Math.sin(a) * d, a + Math.PI / 2, 1, () => K.part(M.ice, K.path().m(0, -8).l(4, 2).l(0, 7).l(-4, 2).z(), 0, 1)); }
  K.fill(M.white, starPath(K, 32, 33, wd(K, 8), 6, 0.4), { mode: 'flat' });
};
G.t_lattice = (K) => { // Lattice Ward: a ward ring with a frost lattice in it
  K.fill(M.arcane, K.path().a(32, 33, 19, 0, TAU), { alpha: 0.85 });
  K.c.save(); K.c.clip(K.path().a(32, 33, 18, 0, TAU).p);
  for (let i = -3; i <= 3; i++) { K.line(M.ice, wd(K, 2.2), K.path().m(14 + i * 7, 14).l(50 + i * 7, 52)); K.line(M.ice, wd(K, 2.2), K.path().m(50 + i * 7, 14).l(14 + i * 7, 52)); }
  K.c.restore();
  runeRing(K, 32, 33, 21, M.arcaneL, 3.4);
};
G.t_reserves = (K) => { // Deep Reserves: a deep jar brimming with mana
  K.fill(M.clay, K.path().m(20, 16).l(44, 16).l(42, 22).q(52, 30, 50, 44).q(48, 56, 32, 56).q(16, 56, 14, 44).q(12, 30, 22, 22).z());
  K.fill(M.waterL, K.path().e(32, 17, 12, 3.6, 0));
  K.glow(32, 12, 12, M.waterL, 0.6);
  if (K.D) K.mark(tones(M.clay).edge, 1.4, K.path().m(18, 34).q(32, 38, 46, 34), 0.5);
};
G.t_acuity = (K) => { runeRing(K, 32, 32, 22, M.arcaneL, 3.4); eye(K, 32, 32, 30, 16, { iris: M.arcane }); }; // Arcane Acuity
G.t_lucid = (K) => { // Lucid Flow: a ribbon of light flowing on
  K.fill(M.arcaneL, K.path().m(8, 44).c(20, 20, 34, 56, 48, 26).l(56, 16).l(54, 30).c(38, 62, 24, 30, 12, 52).z());
  for (const [x, y, r] of [[54, 12, 3], [46, 8, 2], [10, 36, 2]]) K.fill(M.white, K.path().a(x, y, wd(K, r), 0, TAU), { mode: 'flat' });
};
G.t_mindguard = (K) => { // Mindguard: a head in profile, a ward curving before it
  K.fill(M.smokeL, K.path().m(16, 56).l(18, 40).c(12, 34, 12, 18, 26, 12).c(40, 8, 46, 20, 44, 28).l(48, 34).l(44, 36).l(44, 42).q(40, 46, 34, 44).l(34, 56).z());
  K.rod(M.arcaneL, wd(K, 4), K.path().a(30, 30, 24, -0.9, 0.9));
  twinkle(K, 30, 24, wd(K, 6), M.arcaneL);
};
G.t_arc_momentum = (K) => { for (let i = 0; i < 4; i++) { const y = 50 - i * 11; K.fill(i === 3 ? M.white : M.arcaneL, K.path().m(14, y + 6).l(32, y - 6).l(50, y + 6).l(50, y + 11).l(32, y - 1).l(14, y + 11).z(), { alpha: 0.55 + i * 0.15 }); } }; // Arcane Momentum: stacks rising
G.t_hide = (K) => { // Thick Hide: a pelt stretched on a frame
  for (const [x0, y0, x1, y1] of [[10, 10, 54, 10], [10, 54, 54, 54], [12, 8, 12, 56], [52, 8, 52, 56]]) K.seg(M.woodD, x0, y0, x1, y1, wd(K, 3.4), wd(K, 3.4));
  K.fill(M.fur, K.path().m(20, 16).q(32, 12, 44, 16).l(46, 24).q(48, 34, 46, 44).l(44, 48).q(32, 52, 20, 48).l(18, 44).q(16, 34, 18, 24).z());
  if (K.D) for (const [x0, y0, x1, y1] of [[12, 10, 20, 16], [52, 10, 44, 16], [12, 54, 20, 48], [52, 54, 44, 48]]) K.line(M.rope, 1.4, K.path().m(x0, y0).l(x1, y1));
};
G.t_ferocity = (K) => { // Ferocity: a paw with its claws out
  K.fill(M.fur, K.path().e(32, 42, 13, 11, 0));
  for (const [x, y] of [[18, 26], [27, 19], [37, 19], [46, 26]]) { K.fill(M.fur, K.path().e(x, y, wd(K, 5), wd(K, 6), 0)); K.fill(M.bone, K.path().m(x - 2, y - 4).l(x + 0.6, y - 13).l(x + 2, y - 4).z()); }
};
G.t_frenzy = (K) => { wolfHead(K, 28, 36, 1, M.fur, { open: true }); for (const [x, y, r] of [[50, 14, 6], [54, 30, 4]]) twinkle(K, x, y, wd(K, r), M.lantern); }; // Frenzy Link
G.t_bond = (K) => { // Unbreakable Bond: a braided cord tied in an endless knot
  K.rod(M.rope, wd(K, 4.4), K.path().m(14, 32).c(14, 14, 32, 14, 32, 32).c(32, 50, 50, 50, 50, 32).c(50, 14, 32, 14, 32, 32).c(32, 50, 14, 50, 14, 32).z());
};
G.t_pack = (K) => { wolfHead(K, 22, 30, 0.78, M.furL, { ruff: false }); wolfHead(K, 32, 42, 0.92, M.fur); }; // Pack Leader: two heads together
G.t_shared = (K) => { // Shared Wounds: two drops tied by one cord
  drop(K, 20, 42, wd(K, 9), M.blood); drop(K, 44, 42, wd(K, 9), M.fur);
  K.rod(M.rope, wd(K, 2.6), K.path().m(20, 26).q(32, 16, 44, 26));
};
G.t_lethal_shots = (K) => { K.at(30, 38, D45, 1.3, () => K.part(M.iron, K.path().m(0, -14).l(7, 2).l(2, 0).l(0, 12).l(-2, 0).l(-7, 2).z(), 0, 1)); twinkle(K, 46, 18, wd(K, 9), M.lantern); }; // Lethal Shots
G.t_efficiency = (K) => { // Efficiency: one fletching feather, light and sure
  K.at(32, 32, D45, 1, () => { K.part(M.feather, K.path().m(0, -26).q(12, -10, 2, 24).l(-2, 24).q(-10, -8, 0, -26).z(), 0, 1); K.seg(M.woodD, 0, -24, 0, 26, wd(K, 1.8), wd(K, 1.8)); if (K.D) for (let i = 0; i < 5; i++) K.mark(tones(M.feather).edge, 1, K.path().m(0, -14 + i * 7).l(7 - i, -18 + i * 7), 0.6); });
};
G.t_broadhead = (K) => { K.at(32, 34, D45, 1.2, () => { K.seg(M.woodL, 0, 2, 0, 24, wd(K, 3.4), wd(K, 3.4)); K.part(M.iron, K.path().m(0, -22).l(11, 0).l(4, -2).l(0, 4).l(-4, -2).l(-11, 0).z(), 0, 1); }); }; // Mortal Shots: a broad head
G.t_hardy = (K) => { // Hardy: an oak leaf and an acorn
  K.at(28, 30, -0.5, 1, () => { K.part(M.leaf, K.path().m(0, -22).q(6, -18, 4, -12).q(10, -10, 7, -4).q(13, 0, 8, 6).q(11, 12, 0, 20).q(-11, 12, -8, 6).q(-13, 0, -7, -4).q(-10, -10, -4, -12).q(-6, -18, 0, -22).z(), 0, 1); if (K.D) K.mark(M.leafD, 1.3, K.path().m(0, -18).l(0, 18), 0.7); });
  K.fill(M.woodL, K.path().e(46, 46, 6.4, 7.6, 0)); K.fill(M.woodD, K.path().m(39, 42).q(46, 34, 53, 42).z());
};
G.t_survivalist = (K) => { K.inset(32, 34, 1, G.stealth); for (const [x, y, a] of [[18, 22, -0.7], [32, 14, 0], [46, 22, 0.7]]) leafAt(K, x, y, a, 0.8); }; // Survivalist: a hood under leaves
G.t_venom_barbs = (K) => { K.at(30, 34, D45, 1.1, () => arrow(K, 30, { barbed: true, hw: 6, head: '#9aa060' })); drop(K, 46, 34, wd(K, 4.4), M.poison); }; // Venom Barbs
G.t_fire_snare = (K) => { K.inset(30, 36, 0.9, G.snare_trap); flame(K, 46, 30, 14, 20, 2); }; // Fire Snare
G.t_cornered = (K) => { K.inset(32, 32, 1, G.boar); }; // Cornered Beast

// ------------------------------------------------------------------ specs: every key and how it is drawn
const S = (g, ground, more = {}) => ({ g, ground, ...more });
const SPEC = {
  // class spells and the basic attacks (grounds by school, style guide 7.5, 9)
  'spell:strike': S('strike', 'phys'), 'spell:gutting_jab': S('jab', 'phys'), 'spell:severing_flourish': S('flourish', 'rust'),
  'spell:shadowstep_strike': S('shadowstep', 'shadow'), 'spell:throat_jab': S('throat_jab', 'phys'), 'spell:open_vein': S('open_vein', 'rust'),
  'spell:temple_blow': S('temple_blow', 'gold'), 'spell:smoke_veil': S('smoke_veil', 'shadow'), 'spell:whirling_edges': S('whirl', 'phys'),
  'spell:expose_weakness': S('expose', 'rust'), 'spell:adrenal_surge': S('adrenal', 'gold'), 'spell:vanishing_step': S('vanish', 'shadow'),
  'spell:final_reckoning': S('reckoning', 'rust'), 'spell:thousand_cuts': S('thousand_cuts', 'phys'), 'spell:rupture_venom': S('rupture_venom', 'poison'),
  'spell:ghostblade_rush': S('ghostblade', 'shadow'), 'spell:bloodprice_gambit': S('bloodprice', 'gold'),
  'spell:spark': S('spark', 'arcane'), 'spell:ember_bolt': S('ember_bolt', 'fire'), 'spell:frost_lance': S('frost_lance', 'frost'),
  'spell:arcane_ward': S('arcane_ward', 'arcane'), 'spell:rime_burst': S('rime_burst', 'frost'), 'spell:living_flame': S('living_flame', 'fire'),
  'spell:spellsnap': S('spellsnap', 'arcane'), 'spell:hexbind': S('hexbind', 'arcane'), 'spell:cinder_storm': S('cinder_storm', 'fire'),
  'spell:mana_siphon': S('mana_siphon', 'water'), 'spell:glacial_tomb': S('glacial_tomb', 'frost'), 'spell:pyre_comet': S('pyre_comet', 'fire'),
  'spell:starlance_barrage': S('starlance', 'arcane'), 'spell:conflagrant_core': S('conflagrant', 'fire'), 'spell:glacier_spike': S('glacier_spike', 'frost'),
  'spell:hourglass_reversal': S('hourglass_rev', 'gold'), 'spell:chrono_sigil': S('chrono_sigil', 'arcane'), 'spell:mirrorshade': S('mirrorshade', 'arcane'),
  'spell:auto_shot': S('auto_shot', 'phys'), 'spell:keen_shot': S('keen_shot', 'nature'), 'spell:barbed_arrow': S('barbed_arrow', 'rust'),
  'spell:mark_prey': S('mark_prey', 'earth'), 'spell:mend_companion': S('mend_companion', 'heal'), 'spell:muzzle_shot': S('muzzle_shot', 'nature'),
  'spell:snare_trap': S('snare_trap', 'earth'), 'spell:field_dressing': S('field_dressing', 'heal'), 'spell:volley_rain': S('volley_rain', 'nature'),
  'spell:feign_stillness': S('feign', 'nature'), 'spell:savage_order': S('savage_order', 'rust'), 'spell:rapid_volley': S('rapid_volley', 'gold'),
  'spell:heartseeker_shot': S('heartseeker', 'rust'), 'spell:wild_communion': S('wild_communion', 'nature'), 'spell:starfall_arrow': S('starfall', 'nature'),
  'spell:deadfall_trap': S('deadfall', 'earth'), 'spell:ricochet_bolt': S('ricochet', 'nature'), 'spell:beastcall_horn': S('beastcall_horn', 'gold'),
  // statuses (rules 7, combat v2, v2.1, M2b v13): buffs a lantern ring, debuffs a dusk ring
  'status:STUN': S('stun', 'gold', { ring: 'debuff' }), 'status:FROZEN': S('frozen', 'frost', { ring: 'debuff' }), 'status:HEXED': S('hexbind', 'arcane', { ring: 'debuff' }),
  'status:SILENCED': S('hush', 'arcane', { ring: 'debuff' }), 'status:BLEED': S('bleed', 'rust', { ring: 'debuff' }), 'status:BURN': S('living_flame', 'fire', { ring: 'debuff' }),
  'status:POISON': S('poison', 'poison', { ring: 'debuff' }), 'status:CHILLED': S('chill', 'frost', { ring: 'debuff' }), 'status:CURSED': S('curse', 'shadow', { ring: 'debuff' }),
  'status:EXPOSED': S('expose', 'rust', { ring: 'debuff' }), 'status:MARKED': S('mark_prey', 'earth', { ring: 'debuff' }), 'status:BRAND': S('brand', 'shadow', { ring: 'debuff' }),
  'status:WARD': S('arcane_ward', 'arcane', { ring: 'buff' }), 'status:EVASION': S('smoke_veil', 'shadow', { ring: 'buff' }), 'status:STEALTH': S('stealth', 'shadow', { ring: 'buff' }),
  'status:IMMUNE': S('glacial_tomb', 'frost', { ring: 'buff' }), 'status:HOT': S('field_dressing', 'heal', { ring: 'buff' }), 'status:TAUNT': S('taunt', 'gold', { ring: 'buff' }),
  'status:RAPID': S('rapid_volley', 'gold', { ring: 'buff' }), 'status:SHIELDED': S('brace', 'phys', { ring: 'buff' }), 'status:ENRAGED': S('enraged', 'fire', { ring: 'buff' }),
  'status:LINKED': S('linked', 'dimming', { ring: 'buff' }), 'status:BRACE': S('brace', 'phys', { ring: 'buff' }), 'status:ADRENAL': S('adrenal', 'gold', { ring: 'buff' }),
  'status:CONFLAGRANT': S('conflagrant', 'fire', { ring: 'buff' }), 'status:MIRROR': S('mirrorshade', 'arcane', { ring: 'buff' }), 'status:FEIGN': S('feign', 'nature', { ring: 'buff' }),
  'status:COMMUNION': S('wild_communion', 'nature', { ring: 'buff' }), 'status:OFF_BALANCE': S('off_balance', 'gold', { ring: 'debuff' }), 'status:SAPPED': S('sapped', 'shadow', { ring: 'debuff' }),
  'status:TRAP': S('trap', 'phys', { ring: 'debuff' }), 'status:GATHER': S('gather', 'arcane', { ring: 'buff' }), 'status:PET_LEAD': S('pet_lead', 'gold', { ring: 'buff' }),
  'status:EMPOWERED': S('empowered', 'fire', { ring: 'buff' }), 'status:STAGGERED': S('staggered', 'water', { ring: 'debuff' }), 'status:MAIMED': S('maimed', 'danger', { ring: 'debuff' }),
  // R5-2b B (draft; the demo hall): the companion's Pounce and the Bearing of the Leash, on existing glyphs until they have their own
  'status:POUNCE': S('pet_lead', 'fire', { ring: 'buff' }), 'status:LEASH': S('wild_communion', 'nature', { ring: 'buff' }),
  // the wind-up and the Deathblow (rules 7.12; R1: madder only on the Deathblow, LETHAL and MAIMED)
  'mark:windup': S('wind_coil', 'fire'), 'mark:deathblow': S('deathblow', 'danger'), 'mark:lethal': S('lethal', 'danger', { bare: true }),
  // enemy intents (track entries, intent rows)
  'intent:strike': S('i_strike', 'phys'), 'intent:bite': S('i_bite', 'phys'), 'intent:frenzy': S('i_frenzy', 'phys'), 'intent:heavy': S('i_heavy', 'earth'),
  'intent:rend': S('i_rend', 'rust'), 'intent:cleave': S('i_cleave', 'phys'), 'intent:curse': S('curse', 'shadow'), 'intent:guard': S('brace', 'phys'),
  'intent:mend': S('i_mend', 'heal'), 'intent:bolster': S('i_bolster', 'heal'), 'intent:signal': S('i_signal', 'gold'), 'intent:summon': S('i_summon', 'rust'),
  'intent:unaware': S('unaware', 'dusk'),
  'intent:cast-arcane': S('i_cast', 'arcane'), 'intent:cast-fire': S('i_cast', 'fire'), 'intent:cast-frost': S('i_cast', 'frost'), 'intent:cast-shadow': S('i_cast', 'shadow'),
  'intent:cast-nature': S('i_cast', 'nature'), 'intent:cast-phys': S('i_cast', 'phys'),
  'intent:bolt-arcane': S('i_bolt', 'arcane'), 'intent:bolt-fire': S('i_bolt', 'fire'), 'intent:bolt-frost': S('i_bolt', 'frost'), 'intent:bolt-shadow': S('i_bolt', 'shadow'),
  'intent:bolt-nature': S('i_bolt', 'nature'),
  // roles of a pack (role badges)
  'role:brute': S('r_brute', 'earth'), 'role:caster': S('r_caster', 'arcane'), 'role:skulker': S('r_skulker', 'shadow'), 'role:beast': S('r_beast', 'nature'),
  'role:guardian': S('r_guardian', 'phys'), 'role:mender': S('r_mender', 'heal'), 'role:unknown': S('r_unknown', 'dusk'),
  // engage options of the first round, and the marks over a cancelled track entry
  'engage:ambush': S('ambush', 'shadow'), 'engage:sap': S('sap', 'shadow'), 'engage:premeditate': S('premeditate', 'rust'),
  'engage:precast': S('precast', 'arcane'), 'engage:binding_glyph': S('binding_glyph', 'frost'), 'engage:gather_power': S('gather', 'arcane'),
  'engage:opening_shot': S('opening_shot', 'rust'), 'engage:lay_trap': S('trap', 'phys'), 'engage:send_pet': S('send_pet', 'nature'),
  'control:TRAP': S('trap_shut', 'phys'), 'control:INTERRUPT': S('hush', 'arcane'),
  // gear by kind (the item's frame is its rarity, 7.4) and the character sheet's empty slots (the same object, dim)
  'gear:head': S('g_head', 'phys'), 'gear:neck': S('g_neck', 'phys'), 'gear:chest': S('g_chest', 'phys'), 'gear:hands': S('g_hands', 'phys'),
  'gear:legs': S('g_legs', 'phys'), 'gear:feet': S('g_feet', 'phys'), 'gear:ring': S('g_ring', 'phys'), 'gear:trinket': S('g_trinket', 'phys'),
  'gear:dagger': S('w_dagger', 'phys'), 'gear:offdagger': S('w_offdagger', 'phys'), 'gear:sickle': S('w_sickle', 'phys'), 'gear:cutlass': S('w_cutlass', 'phys'),
  'gear:hook': S('w_hook', 'phys'), 'gear:axe': S('w_axe', 'phys'), 'gear:bow': S('w_bow', 'phys'), 'gear:staff': S('w_staff', 'phys'),
  'gear:wand': S('w_wand', 'phys'), 'gear:shield': S('o_shield', 'phys'), 'gear:orb': S('o_orb', 'phys'), 'gear:tome': S('o_tome', 'phys'),
  'gear:quiver': S('o_quiver', 'phys'),
  'slot:head': S('g_head', 'slot', { dim: true }), 'slot:neck': S('g_neck', 'slot', { dim: true }), 'slot:chest': S('g_chest', 'slot', { dim: true }),
  'slot:hands': S('g_hands', 'slot', { dim: true }), 'slot:legs': S('g_legs', 'slot', { dim: true }), 'slot:feet': S('g_feet', 'slot', { dim: true }),
  'slot:ring': S('g_ring', 'slot', { dim: true }), 'slot:trinket': S('g_trinket', 'slot', { dim: true }), 'slot:weapon': S('w_dagger', 'slot', { dim: true }),
  'slot:offhand': S('o_shield', 'slot', { dim: true }),
  // consumables (style guide 2.5: potion grounds rust umber) and junk
  'cons:healing_draught': S('c_heal', 'rust'), 'cons:greater_healing_draught': S('c_heal2', 'rust'), 'cons:mana_draught': S('c_mana', 'rust'),
  'cons:purifying_tonic': S('c_tonic', 'heal'), 'cons:spark_flask': S('c_spark', 'arcane'), 'cons:elixir_ferocity': S('c_ferocity', 'fire'),
  'cons:trail_rations': S('c_rations', 'earth'), 'cons:ember_of_return': S('c_ember', 'gold'), 'item:junk': S('junk', 'umber'),
  'cons:hushbell': S('stillchime', 'water'), // R5-2b B1 (draft): Stillchime, the demo hall's item (A5: its own glyph)
  // the start camp's supplies (expedition.md 2; prep.js)
  'supply:prep_draughts': S('c_heal', 'rust'), 'supply:prep_rations': S('c_rations', 'earth'), 'supply:prep_ember': S('c_ember', 'gold'),
  'supply:prep_bell': S('bell', 'gold'), 'supply:prep_mule': S('mule', 'earth'), 'supply:prep_charts': S('charts', 'paper'),
  'supply:prep_tracker': S('tracker', 'nature'), 'supply:prep_guide': S('guide', 'dusk'), 'supply:prep_spyglass': S('spyglass', 'phys'),
  'misc:seal': S('seal_big', 'paper', { bare: true }), 'misc:spark': S('spark', 'gold'),
  // currencies and points (loot rows, the purse, the Hall; CSS icons through icons.js)
  'cur:gold': S('coin', 'gold'), 'cur:silver': S('coin', 'phys', { metal: 'silver' }), 'cur:copper': S('coin', 'earth', { metal: 'copper' }),
  'cur:legacy': S('legacy', 'gold'), 'cur:camp': S('camp_pt', 'earth'), 'cur:talent': S('sapling', 'nature'), 'cur:toll': S('toll', 'dusk'), 'cur:xp': S('xp', 'gold'),
  'coin:gold': S('coin_big', 'gold', { bare: true }), 'coin:silver': S('coin_big', 'phys', { metal: 'silver', bare: true }), 'coin:copper': S('coin_big', 'earth', { metal: 'copper', bare: true }),
  'coin:legacy': S('legacy_big', 'gold', { bare: true }),
  'loot:trap': S('trap_shut', 'rust'), 'loot:junk': S('junk', 'earth'),
  // places on the map (round, on paper; A4 draws their states), contracts and quests (paper, an ink glyph)
  'node:quest': S('n_notice', 'paper', { shape: 'round' }), 'node:grind': S('n_crossed', 'paper', { shape: 'round' }), 'node:camp_grind': S('n_crossed', 'paper', { shape: 'round' }),
  'node:elite': S('n_elite', 'paper', { shape: 'round' }), 'node:dungeon': S('n_gate', 'paper', { shape: 'round' }), 'node:rest': S('n_fire', 'paper', { shape: 'round' }),
  'node:vendor': S('n_vendor', 'paper', { shape: 'round' }), 'node:trainer': S('n_trainer', 'paper', { shape: 'round' }), 'node:treasure': S('n_chest', 'paper', { shape: 'round' }),
  'node:shrine': S('n_stone', 'paper', { shape: 'round' }), 'node:hub': S('n_hub', 'paper', { shape: 'round' }), 'node:camp': S('n_tent', 'paper', { shape: 'round' }),
  'node:boss': S('n_crown', 'paper', { shape: 'round' }),
  'contract:cull': S('k_cull', 'paper'), 'contract:bounty': S('k_bounty', 'paper'), 'contract:delve': S('k_delve', 'paper'), 'contract:other': S('n_notice', 'paper'),
  'quest:slay': S('q_slay', 'paper'), 'quest:rescue': S('q_rescue', 'paper'), 'quest:scout': S('q_scout', 'paper'), 'quest:gather': S('q_gather', 'paper'), 'quest:deliver': S('q_deliver', 'paper'),
  // services at the hub (svc cards)
  'svc:rest': S('n_fire', 'fire'), 'svc:trainer': S('n_trainer', 'arcane'), 'svc:vendor': S('n_vendor', 'earth'), 'svc:camp_wave': S('n_crossed', 'phys'),
  // the HUD's buttons (umber: a traveller's kit on the dark panels, D129)
  'hud:character': S('h_char', 'umber'), 'hud:bags': S('satchel', 'umber'), 'hud:spellbook': S('h_spellbook', 'umber'), 'hud:talents': S('sapling', 'umber'),
  'hud:questlog': S('h_questlog', 'umber'), 'hud:map': S('h_map', 'umber'), 'hud:settings': S('h_settings', 'umber'),
  'hud:autoplay': S('h_autoplay', 'umber', { bare: true }), 'hud:speed': S('h_speed', 'umber', { bare: true }), 'hud:pass': S('h_pass', 'umber', { bare: true }), 'hud:flee': S('h_flee', 'umber', { bare: true }),
  // the Legacy hall's entries (meta.js META_ICON ids) and its wings
  'hall:vigor': S('vigor', 'rust'), 'hall:edge': S('whetstone', 'phys'), 'hall:keen': S('lens', 'gold'), 'hall:quick_study': S('book_open', 'arcane'),
  'hall:prospector': S('pick', 'gold'), 'hall:talent_pt': S('sapling', 'nature'), 'hall:satchel': S('satchel_flask', 'rust'), 'hall:heirloom_blade': S('heirloom', 'phys'),
  'hall:pockets': S('pouch', 'earth'), 'hall:ledger': S('ledger', 'paper'), 'hall:scout': S('q_scout', 'nature'), 'hall:swift_boots': S('winged_boot', 'frost'),
  'hall:cartographer': S('charts', 'paper'), 'hall:old_hand': S('compass', 'paper'), 'hall:quartermaster': S('crate', 'earth'), 'hall:alchemist': S('alembic', 'heal'),
  'hall:cache': S('n_chest', 'gold'), 'hall:relics': S('relic', 'gold'), 'hall:stormhawk': S('hawk', 'frost'), 'hall:second_breath': S('c_ember', 'heal'),
  'hall:hushbell': S('stillchime', 'water'), 'hall:lesson': S('lesson', 'paper'), 'hall:bearing': S('bearing', 'earth'), // R5-2b demo hall (A5; draft)
  'hall:oaths': S('oath', 'paper'), 'hall:wing_armoury': S('relic', 'paper'), 'hall:wing': S('xp', 'paper'),
  // shrine boons
  'boon:return': S('c_ember', 'heal'), 'boon:insight': S('xp', 'heal'), 'boon:fury': S('fury', 'fire'), 'boon:plenty': S('plenty', 'gold'),
  'boon:mending': S('field_dressing', 'heal'), 'boon:clarity': S('clarity', 'heal'),
  // pet abilities (rules 5.5: each pet's special)
  'pet:ridgewolf': S('pet_double', 'nature'), 'pet:thornback': S('pet_taunt', 'earth'), 'pet:duskcat': S('pet_crit', 'shadow'), 'pet:stormhawk': S('pet_cleave', 'frost'),
  // talents (rules 6): grounds by tree (Bladework phys, Shadowcraft shadow, Venomcraft poison, Pyromancy fire, Rimecraft frost,
  // Arcanism arcane, Beastbond nature, Marksmanship earth, Wildcraft heal); a talent that changes a spell shows its spell's object
  'talent:r_a1': S('whetstone', 'phys'), 'talent:r_a2': S('t_swift', 'phys'), 'talent:r_a3': S('t_serrated', 'phys'), 'talent:r_a4': S('t_riposte', 'phys'),
  'talent:r_a5': S('t_keen_point', 'phys'), 'talent:r_a6': S('t_momentum', 'phys'), 'talent:r_a7': S('t_twin_fangs', 'phys'), 'talent:r_a8': S('whirl', 'phys'),
  'talent:r_a9': S('thousand_cuts', 'phys'), 'talent:r_b1': S('t_soft_step', 'shadow'), 'talent:r_b2': S('t_slippery', 'shadow'), 'talent:r_b3': S('t_shade_wisp', 'shadow'),
  'talent:r_b4': S('t_veil_leaf', 'shadow'), 'talent:r_b5': S('temple_blow', 'shadow'), 'talent:r_b6': S('t_patience', 'shadow'), 'talent:r_b7': S('vanish', 'shadow'),
  'talent:r_b8': S('t_night_eye', 'shadow'), 'talent:r_b9': S('t_sidestep', 'shadow'), 'talent:r_c1': S('t_coated', 'poison'), 'talent:r_c2': S('open_vein', 'poison'),
  'talent:r_c3': S('t_mixture', 'poison'), 'talent:r_c4': S('t_crippling', 'poison'), 'talent:r_c5': S('t_hemorrhage', 'poison'), 'talent:r_c6': S('t_septic', 'poison'),
  'talent:r_c7': S('rupture_venom', 'poison'), 'talent:r_c8': S('t_fester', 'poison'), 'talent:r_c9': S('t_plague', 'poison'), 'talent:m_a1': S('t_kindling', 'fire'),
  'talent:m_a2': S('t_searing', 'fire'), 'talent:m_a3': S('living_flame', 'fire'), 'talent:m_a4': S('ember_bolt', 'fire'), 'talent:m_a5': S('t_combust', 'fire'),
  'talent:m_a6': S('pyre_comet', 'fire'), 'talent:m_a7': S('t_wildfire', 'fire'), 'talent:m_a8': S('t_heat_haze', 'fire'), 'talent:m_a9': S('conflagrant', 'fire'),
  'talent:m_b1': S('frost_lance', 'frost'), 'talent:m_b2': S('t_hoarfrost', 'frost'), 'talent:m_b3': S('t_deep_chill', 'frost'), 'talent:m_b4': S('t_brittle', 'frost'),
  'talent:m_b5': S('rime_burst', 'frost'), 'talent:m_b6': S('t_shatter', 'frost'), 'talent:m_b7': S('t_lattice', 'frost'), 'talent:m_b8': S('glacial_tomb', 'frost'),
  'talent:m_b9': S('glacier_spike', 'frost'), 'talent:m_c1': S('t_reserves', 'arcane'), 'talent:m_c2': S('t_acuity', 'arcane'), 'talent:m_c3': S('t_lucid', 'arcane'),
  'talent:m_c4': S('arcane_ward', 'arcane'), 'talent:m_c5': S('spellsnap', 'arcane'), 'talent:m_c6': S('starlance', 'arcane'), 'talent:m_c7': S('t_mindguard', 'arcane'),
  'talent:m_c8': S('t_arc_momentum', 'arcane'), 'talent:m_c9': S('hourglass_rev', 'arcane'), 'talent:h_a1': S('t_hide', 'nature'), 'talent:h_a2': S('t_ferocity', 'nature'),
  'talent:h_a3': S('mend_companion', 'nature'), 'talent:h_a4': S('t_frenzy', 'nature'), 'talent:h_a5': S('t_bond', 'nature'), 'talent:h_a6': S('t_pack', 'nature'),
  'talent:h_a7': S('savage_order', 'nature'), 'talent:h_a8': S('t_shared', 'nature'), 'talent:h_a9': S('wild_communion', 'nature'), 'talent:h_b1': S('keen_shot', 'earth'),
  'talent:h_b2': S('t_lethal_shots', 'earth'), 'talent:h_b3': S('t_efficiency', 'earth'), 'talent:h_b4': S('t_broadhead', 'earth'), 'talent:h_b5': S('mark_prey', 'earth'),
  'talent:h_b6': S('volley_rain', 'earth'), 'talent:h_b7': S('rapid_volley', 'earth'), 'talent:h_b8': S('muzzle_shot', 'earth'), 'talent:h_b9': S('starfall', 'earth'),
  'talent:h_c1': S('t_hardy', 'heal'), 'talent:h_c2': S('barbed_arrow', 'heal'), 'talent:h_c3': S('snare_trap', 'heal'), 'talent:h_c4': S('field_dressing', 'heal'),
  'talent:h_c5': S('t_survivalist', 'heal'), 'talent:h_c6': S('t_venom_barbs', 'heal'), 'talent:h_c7': S('t_fire_snare', 'heal'), 'talent:h_c8': S('t_cornered', 'heal'),
  'talent:h_c9': S('deadfall', 'heal'),
};
export const LANTERN_ICONS = SPEC;

// ------------------------------------------------------------------ what each thing of the game draws (pure; the A1 check reads these)
/** The Lantern gear kind of an item, from its slot and the last words of its name (as art-icons.js weaponKindOf). */
export function gearKindOf(item) {
  if (!item) return null;
  const n = String(item.name || '').toLowerCase();
  if (item.slot === 'weapon') {
    if (/bow\b|\brecurve\b|\bsling\b/.test(n)) return 'bow';
    if (/\b(staff|stave)\b/.test(n)) return 'staff';
    if (/\b(wand|rod|switch)\b/.test(n)) return 'wand';
    if (/\b(hatchet|axe|cleaver)\b/.test(n)) return 'axe';
    if (/\bhook\b/.test(n)) return 'hook';
    if (/\bsickle\b/.test(n)) return 'sickle';
    if (/\b(cutlass|scimitar|khopesh|sabre|saber)\b/.test(n)) return 'cutlass';
    if (/\b(knife|dagger|dirk|stiletto|shiv|blade)\b/.test(n)) return 'dagger';
    return { staff: 'staff', bow: 'bow' }[item.gearKind] || 'dagger';
  }
  if (item.slot === 'offhand') {
    if (/quiver/.test(n)) return 'quiver';
    if (/\borb\b/.test(n)) return 'orb';
    if (/\b(tome|codex|grimoire|psalter|hymnal|tablets|almanac)\b/.test(n)) return 'tome';
    if (/\b(buckler|shield|targe|bulwark)\b/.test(n)) return 'shield';
    if (/\bsickle\b/.test(n)) return 'sickle';
    if (/\b(knife|dagger|dirk|shiv|shortsword|blade)\b/.test(n)) return 'offdagger';
    return { tome: 'tome', quiver: 'quiver', dagger: 'offdagger' }[item.gearKind] || 'shield';
  }
  return SPEC[`gear:${item.slot}`] ? item.slot : null;
}
/** The key of an item (gear by kind, a consumable by id, junk) and its frame (the rarity), or null. */
export function itemKey(item) {
  if (!item) return null;
  if (item.kind === 'consumable') return `cons:${item.id}`;
  if (item.kind === 'junk') return 'item:junk';
  const k = gearKindOf(item);
  return k ? `gear:${k}` : null;
}
/** The class's basic attack. */
export const basicKey = (classId) => `spell:${{ mage: 'spark', hunter: 'auto_shot' }[classId] || 'strike'}`;
/** An enemy action (an intent or a track entry, as the bridge gives it; art-icons.js abilityIcon reads the same fields). */
export function intentKey(intent) {
  if (!intent) return 'intent:unaware';
  const k = intent.kind;
  const sc = { magic: 'arcane', phys: 'phys' }[intent.school] || intent.school;
  if (intent.signal || k === 'signal') return 'intent:signal';
  if (intent.summon || k === 'summon') return 'intent:summon';
  if (intent.bolster || k === 'bolster') return 'intent:bolster';
  if (intent.selfHeal || intent.mend || k === 'heal' || k === 'selfHeal') return 'intent:mend';
  if (intent.brace || intent.shieldAlly || intent.shield || k === 'brace' || k === 'shieldAlly' || k === 'selfShield') return 'intent:guard';
  if (intent.curse || k === 'curse') return 'intent:curse';
  if (intent.heavy) return 'intent:heavy';
  if (intent.cast) return SPEC[`intent:cast-${sc}`] ? `intent:cast-${sc}` : 'intent:cast-arcane';
  if (intent.id === 'unaware' || intent.id === 'none') return 'intent:unaware';
  if (k === 'rend') return 'intent:rend';
  if (k === 'cleave') return 'intent:cleave';
  if (intent.id === 'bite') return 'intent:bite';
  if (intent.id === 'frenzy' || (intent.hits || 0) > 1) return 'intent:frenzy';
  if (!sc || sc === 'phys') return 'intent:strike';
  return SPEC[`intent:bolt-${sc}`] ? `intent:bolt-${sc}` : 'intent:bolt-arcane';
}
/** A control status over a cancelled track entry. */
export const controlKey = (by) => (by === 'TRAP' ? 'control:TRAP' : by === 'INTERRUPT' ? 'control:INTERRUPT' : `status:${by === 'PREVIEW' ? 'STUN' : by}`);
/**
 * Today's raw icon(glyph, background) calls (the micro menu, hub services, loot rows, boons, the camp, the Hall) as Lantern
 * keys. A call whose glyph means more than one thing names its key itself (icons.js named()); this table is the rest.
 */
export const RAW = Object.freeze({
  'stars3|gold': 'hud:talents', 'junk|earth': 'loot:junk', 'helm|steel': 'hud:character', 'tome|arcane': 'svc:trainer', 'quest|parchment': 'hud:questlog',
  'target|earth': 'hud:map', 'sun|dark': 'hud:settings', 'ember|heal': 'cons:ember_of_return', 'rest|fire': 'svc:rest', 'vendor|earth': 'svc:vendor',
  'grind|steel': 'svc:camp_wave', 'coin|gold': 'cur:gold', 'stars3|epic': 'cur:xp', 'trap|blood': 'loot:trap', 'bell|gold': 'supply:prep_bell',
  'chart|parchment': 'supply:prep_charts', 'step|nature': 'supply:prep_tracker', 'eye|frost': 'supply:prep_guide', 'spyglass|steel': 'supply:prep_spyglass',
  'seal|blood': 'misc:seal', 'gem|parchment': 'hall:wing_armoury', 'stars3|parchment': 'hall:wing',
  'ember|heal|boon': 'boon:return', 'stars3|heal': 'boon:insight', 'flame|heal': 'boon:fury', 'coin|heal': 'boon:plenty', 'cross|heal': 'boon:mending', 'tome|heal': 'boon:clarity',
  'skull|null': 'mark:lethal', 'spark|gold': 'misc:spark', 'spark|arcane': 'spell:spark',
});
export function rawKey(glyph, bg) { return RAW[`${glyph}|${bg}`] || null; }

export const LANTERN_GLYPHS = Object.freeze(Object.keys(G));
export function lanternSpec(key) { return SPEC[key] || null; }

// ------------------------------------------------------------------ painting one icon
let grainCv = null;
/** The ground's grain: short strokes of paper and ink, built once (style guide 5.1, 5.4). */
function grain() {
  if (grainCv) return grainCv;
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128; const c = cv.getContext('2d');
  const r = prng(0x51a1);
  for (let i = 0; i < 520; i++) {
    const x = r() * 128; const y = r() * 128; const l = 3 + r() * 9; const a = (r() - 0.5) * 0.5;
    c.strokeStyle = i % 2 ? 'rgba(255,240,210,1)' : 'rgba(30,20,14,1)'; c.lineWidth = 1 + r() * 1.6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
  }
  grainCv = cv;
  return cv;
}
function tilePath(c, inset = 0, round = false) {
  c.beginPath();
  if (round) c.arc(32, 32, 32 - inset, 0, TAU); else c.roundRect(inset, inset, 64 - inset * 2, 64 - inset * 2, Math.max(1, LI.radius - inset * 0.6));
}
function paintGround(c, spec, small) {
  const { light, deep } = groundCols(spec.ground);
  const round = spec.shape === 'round';
  tilePath(c, 0, round); c.save(); c.clip();
  const g = c.createLinearGradient(32 + LX * 44, 32 + LY * 44, 32 - LX * 44, 32 - LY * 44);
  const lift = GROUND_LIFT[spec.ground] ?? 0.12;
  const top = spec.dim ? mix(light, deep, 0.55) : mix(light, deep, lift);
  g.addColorStop(0, top); g.addColorStop(0.55, mix(light, deep, spec.dim ? 0.8 : Math.min(0.75, lift + 0.43))); g.addColorStop(1, deep);
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  const v = c.createRadialGradient(36, 26, 14, 32, 34, 48);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(12,8,6,${spec.ground === 'paper' ? 0.28 : 0.5})`);
  c.fillStyle = v; c.fillRect(0, 0, 64, 64);
  if (!small) { c.globalAlpha = LI.grain; c.drawImage(grain(), 0, 0, 64, 64); c.globalAlpha = 1; }
  c.restore();
}
function paintEdge(c, spec, small) {
  const round = spec.shape === 'round';
  // the tile's edge: a dark line, and a thin lit line on the sides toward the light
  c.lineWidth = small ? 2 : 1.6; c.strokeStyle = 'rgba(14,10,7,0.85)'; tilePath(c, c.lineWidth / 2, round); c.stroke();
  c.save(); tilePath(c, 0, round); c.clip();
  const lg = c.createLinearGradient(32 + LX * 32, 32 + LY * 32, 32, 32);
  lg.addColorStop(0, rgba(KEY.lit, 0.45)); lg.addColorStop(1, rgba(KEY.lit, 0));
  c.strokeStyle = lg; c.lineWidth = 1; tilePath(c, (small ? 2 : 1.6) + 0.5, round); c.stroke();
  c.restore();
}
function paintRing(c, spec, small) {
  if (!spec.ring) return;
  const w = LI.ring * (small ? 1.25 : 1); const inset = (small ? 2 : 1.6) + w / 2 + 0.4;
  const round = spec.shape === 'round';
  if (spec.ring === 'buff') {
    c.strokeStyle = tok('--lg-lantern'); c.lineWidth = w; tilePath(c, inset, round); c.stroke();
    c.strokeStyle = 'rgba(43,33,24,0.55)'; c.lineWidth = 0.8; tilePath(c, inset + w / 2 + 0.3, round); c.stroke();
  } else {
    // a dusk band between two paper lines, and a dusk notch in the upper right corner (the debuff's mark, as the HUD's)
    c.strokeStyle = rgba(M.paper, 0.7); c.lineWidth = w + 2; tilePath(c, inset, round); c.stroke();
    c.strokeStyle = tok('--lg-dusk'); c.lineWidth = w; tilePath(c, inset, round); c.stroke();
    if (!round) {
      const n = 13 * (small ? 1.15 : 1);
      c.save(); tilePath(c, 0, false); c.clip();
      c.fillStyle = rgba(M.paper, 0.7); c.beginPath(); c.moveTo(64, 0); c.lineTo(64 - n - 1.6, 0); c.lineTo(64, n + 1.6); c.closePath(); c.fill();
      c.fillStyle = tok('--lg-dusk'); c.beginPath(); c.moveTo(64, 0); c.lineTo(64 - n, 0); c.lineTo(64, n); c.closePath(); c.fill();
      c.restore();
    }
  }
}
function paintFrame(c, rarity, small) {
  const f = LI.frame[rarity]; if (!f) return;
  const col = token(`--r-${rarity}`) || '#f2f2f2';
  const w = f[0] * (small ? 1.35 : 1);
  c.strokeStyle = col; c.lineWidth = w; tilePath(c, w / 2, false); c.stroke();
  // corner notches in the frame colour: upper right, lower left, upper left, lower right (7.4)
  const n = LI.notch * (small ? 1.15 : 1);
  const C = [[64, 0, -1, 1], [0, 64, 1, -1], [0, 0, 1, 1], [64, 64, -1, -1]];
  c.save(); tilePath(c, 0, false); c.clip();
  for (let i = 0; i < f[1]; i++) {
    const [x, y, sx, sy] = C[i];
    c.fillStyle = col; c.beginPath(); c.moveTo(x, y); c.lineTo(x + sx * n, y); c.lineTo(x, y + sy * n); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(14,10,7,0.7)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(x + sx * n, y); c.lineTo(x, y + sy * n); c.stroke();
  }
  c.restore();
}

const scratchBy = new Map();
/** Two scratch canvases of a size (the glyph's layer and its shadow): made once, reused (each new canvas costs a frame time). */
function scratch(px) {
  let sc = scratchBy.get(px);
  if (!sc) { const mk = () => { const cv = document.createElement('canvas'); cv.width = px; cv.height = px; return cv; }; sc = { L: mk(), Sh: mk(), out: mk() }; scratchBy.set(px, sc); }
  return sc;
}
/**
 * Paint the icon `key` into ctx at (0, 0), px across. opts: small (the simple form; default px < LI.simpleBelow),
 * frame (an item's rarity: its quality frame). Returns false for an unknown key.
 */
export function drawLanternIcon(ctx, key, px, opts = {}) {
  const spec = SPEC[key]; if (!spec) return false;
  const small = opts.small ?? px < LI.simpleBelow;
  const s = px / 64;
  ctx.save(); ctx.scale(s, s);
  if (!spec.bare) paintGround(ctx, spec, small);
  // the glyph on its own layer, so its cast shadow is its own silhouette (scratch canvases, reused per size)
  const { L, Sh } = scratch(Math.ceil(px));
  const lc = L.getContext('2d'); lc.setTransform(1, 0, 0, 1, 0, 0); lc.clearRect(0, 0, L.width, L.height); lc.scale(s, s);
  const K = new Kit(lc, small);
  lc.save(); if (!spec.bare) { tilePath(lc, 1, spec.shape === 'round'); lc.clip(); }
  (G[spec.g] || G.spark)(K, spec);
  lc.restore();
  const sc = Sh.getContext('2d'); sc.globalCompositeOperation = 'copy'; sc.drawImage(L, 0, 0); sc.globalCompositeOperation = 'source-in'; sc.fillStyle = 'rgb(14,9,6)'; sc.fillRect(0, 0, Sh.width, Sh.height); sc.globalCompositeOperation = 'source-over';
  ctx.save(); if (!spec.bare) { tilePath(ctx, 0, spec.shape === 'round'); ctx.clip(); }
  const [ox, oy] = LI.shadow; const k = small ? 0.85 : 1;
  ctx.globalAlpha = LI.shadowAlpha * 0.6; ctx.drawImage(Sh, ox * k * 1.6, oy * k * 1.6, 64, 64);
  ctx.globalAlpha = LI.shadowAlpha; ctx.drawImage(Sh, ox * k, oy * k, 64, 64);
  ctx.globalAlpha = spec.dim ? 0.42 : 1; ctx.drawImage(L, 0, 0, 64, 64); ctx.globalAlpha = 1;
  ctx.restore();
  if (!spec.bare) { paintRing(ctx, spec, small); paintEdge(ctx, spec, small); }
  if (opts.frame) paintFrame(ctx, opts.frame, small);
  ctx.restore();
  return true;
}

// ------------------------------------------------------------------ the cache
const cache = new Map();
onTheme(() => cache.clear());
let quality = 0;
let qualityFor = null;
/**
 * Device pixels per CSS px times the HUD scale (1rem = 10 px at 1366x768; app.js applyScale writes the root's font size),
 * in steps of 0.5 from 1 to 3: an icon's bitmap is about as many device pixels as it is shown at. Read again when the
 * scale or the device ratio changes (a window resized from 1366x768 to 1920x1080 gets sharper bitmaps from then on).
 */
function qualityNow() {
  let fs = '10px'; let dpr = 1;
  try { fs = document.documentElement.style.fontSize || '10px'; dpr = globalThis.devicePixelRatio || 1; } catch { /* no page */ }
  const at = `${fs}|${dpr}`;
  if (quality && qualityFor === at) return quality;
  const rem = parseFloat(fs) || 10;
  quality = Math.min(3, Math.max(1, Math.ceil(dpr * (rem / 10) * 2 - 0.15) / 2));
  qualityFor = at;
  return quality;
}
/**
 * The data URL of a Lantern icon. opts: px (the size it is shown at on a 1366x768 screen, in CSS px; below
 * LI.simpleBelow the simple form), frame (an item's rarity). '' for an unknown key or without a page.
 */
export function lanternIcon(key, opts = {}) {
  if (!SPEC[key]) return '';
  const small = (opts.px ?? 48) < LI.simpleBelow;
  const q = qualityNow();
  const px = Math.round((small ? LI.bitmap.sm : LI.bitmap.lg) * q);
  const k = `${key}|${small ? 's' : 'l'}|${px}|${opts.frame || ''}`;
  let url = cache.get(k);
  if (url === undefined) {
    try {
      const cv = scratch(px).out; const c = cv.getContext('2d');
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, px, px);
      drawLanternIcon(c, key, px, { small, frame: opts.frame || null });
      url = cv.toDataURL('image/png');
    } catch { url = ''; }
    cache.set(k, url);
  }
  return url;
}
/** Every key in the cache now (the warm-up skips them). */
export const lanternCached = (key, opts = {}) => cache.has(`${key}|${(opts.px ?? 48) < LI.simpleBelow ? 's' : 'l'}|${Math.round(((opts.px ?? 48) < LI.simpleBelow ? LI.bitmap.sm : LI.bitmap.lg) * qualityNow())}|${opts.frame || ''}`);
