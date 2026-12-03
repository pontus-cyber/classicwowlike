// Lantern Gouache effects (art overhaul stage A5, docs/specs/art-overhaul.md 3; docs/art/style-guide.md 8, 9, 14; draft,
// D121, D184): every combat and reward effect of the demo drawn in the Lantern palette on the scene canvas, under the art
// switch only (scene.js calls these while data-art="lantern"; today's look keeps art-fx.js untouched). Spell effects by
// school (style guide 9): a paper core, a body in the school's colour, sparks that mix the two. Projectiles with ribbon
// trails, impacts by weapon and school, area bursts, charge-ups and sigils, traps, smoke, ward bubbles, heals, pet bites,
// enemy blows and casts; the Deathblow as a flat madder shape with an ink edge and no glow (style guide 4.6, 13.4) that
// builds over its turns, lands with a slam and breaks when it is stopped; hit numbers with the crit treatment; the
// level-up's column, rings and title; loot glints; screen transitions.
//
// An art module (rule U6): it imports only util.js and theme.js, reads no game state, keeps no state but a few cached
// sprites, and queries no DOM. scene.js keeps the records, their lifetimes and the particle motion; every function here
// draws one thing from what it is given:
//   c          canvas 2D context in CSS px (scene.js has set the device-pixel transform)
//   an         an actor's body box from scene.js anchor(): { x, cy (body centre), top (head), feet, w }
//   u          CSS px per art unit (canvas height / 768); t: the scene clock in s; k: an effect's progress 0..1
//   r          an effect record (scene.js lfx): { kind, x, y, t0, life, ... } with the fields named per kind below
// Cost (R9, style guide 10): no shadowBlur, no canvas filters, no getImageData; soft light comes from glow and puff
// sprites built once per colour and drawn with drawImage; most shapes are one flat fill. A function that throws sparks
// returns particle records ({ x, y, vx, vy, life, t0, size, color, g, lk }) for scene.js to move; lk names the dab kind
// drawLParticle paints. Calm (reduced motion): the callers pass `calm`, and a calm effect is drawn still (no flicker,
// no sway, no thrown sparks).
import { clamp, lerp, ease, rgba, mix, prng } from './util.js';
import { token } from './theme.js';

const TAU = Math.PI * 2;

// ------------------------------------------------------------------ paints
/**
 * Materials (style guide 7.7: glyph paints that are not palette roles, the same values the icons use) for the objects an
 * effect shows: an arrow's shaft and head, embers, ice, smoke, leaves, old blood (bleeds are never red), coins.
 */
export const MAT = Object.freeze({
  steel: '#c9c4b4', iron: '#7c7f85', wood: '#8a6a44', lightWood: '#b28c5c', ember: '#e0782e', flame: '#f2a64a', ice: '#d4ecea',
  frost: '#9fd0cf', arcaneLight: '#c2c8f2', smoke: '#7a7884', leaf: '#8fb46a', venom: '#aab84a', oldBlood: '#6e4426', stone: '#9a968a',
  linen: '#e6d8b4', coin: '#e2b04a', glass: '#c6ddd8', fur: '#8a7258', bone: '#e3d6b8',
});
const SCHOOL = { phys: 'phys', fire: 'fire', frost: 'frost', arcane: 'arcane', shadow: 'shadow', nature: 'nature', heal: 'heal', poison: 'poison',
  earth: 'earth', gold: 'gold', danger: 'danger', dimming: 'dimming', magic: 'arcane', water: 'frost', holy: 'heal' };
/** A school's paints (tokens.css --lg-school-*): body and deep; the light end mixes the body with paper (style guide 9). */
export function schoolPaint(school) {
  const k = SCHOOL[school] || 'phys';
  const body = token(`--lg-school-${k}`) || '#c9c4b4'; const deep = token(`--lg-school-${k}-deep`) || '#4a463e';
  return { body, deep, light: mix(body, paper(), 0.45) };
}
const paper = () => token('--lg-paper') || '#f1e3c0';
const ink = () => token('--lg-ink') || '#2b2118';
const madder = () => token('--lg-madder') || '#b8432f';
const lantern = () => token('--lg-lantern') || '#f2c56b';
const umber = () => token('--lg-umber') || '#3d2c20';
const windupCol = () => token('--tele-windup') || '#cf6a26';
const answerCol = () => token('--tele-answer') || '#8fd0cb';

// ------------------------------------------------------------------ sprites (built once per colour)
const sprites = new Map();
/** A soft round light of colour col, 64 px, built once (drawn with drawImage, so a glow costs no gradient per frame). */
function glowSprite(col, soft = false) {
  const key = `${soft ? 's' : 'g'}|${col}`;
  let cv = sprites.get(key); if (cv) return cv;
  cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
  const g = cv.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  if (soft) { gr.addColorStop(0, rgba(col, 0.55)); gr.addColorStop(0.55, rgba(col, 0.32)); gr.addColorStop(1, rgba(col, 0)); }
  else { gr.addColorStop(0, rgba(col, 0.95)); gr.addColorStop(0.3, rgba(col, 0.5)); gr.addColorStop(1, rgba(col, 0)); }
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  sprites.set(key, cv); return cv;
}
/** A glow of radius r at (x, y), at opacity a (soft: a puff of smoke or mist rather than a light). */
function glow(c, x, y, r, col, a = 1, soft = false) {
  if (r <= 0.5 || a <= 0.01) return;
  const ga = c.globalAlpha; c.globalAlpha = ga * clamp(a, 0, 1);
  c.drawImage(glowSprite(col, soft), x - r, y - r, r * 2, r * 2);
  c.globalAlpha = ga;
}
/** A light added to what is under it (spells, embers, lanterns only: style guide 10). */
function light(c, x, y, r, col, a = 1) { const op = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter'; glow(c, x, y, r, col, a); c.globalCompositeOperation = op; }

// ------------------------------------------------------------------ shapes
/** A tapered crescent along a circle of radius R (centre cx, cy) from angle a0 to a1, th thick at its middle. */
function crescent(c, cx, cy, R, a0, a1, th, col, a) {
  if (a <= 0.01 || Math.abs(a1 - a0) < 0.01) return;
  const N = 12; c.beginPath();
  for (let i = 0; i <= N; i++) { const s = i / N; const ang = lerp(a0, a1, s); c.lineTo(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R); }
  for (let i = N; i >= 0; i--) { const s = i / N; const ang = lerp(a0, a1, s); const r = R - th * Math.sin(Math.PI * s); c.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r); }
  c.closePath(); c.fillStyle = rgba(col, a); c.fill();
}
/** A star of n points, radii r1 (points) and r0 (between), turned by rot. */
function star(c, x, y, n, r1, r0, rot) {
  c.beginPath();
  for (let i = 0; i < n * 2; i++) { const r = i % 2 ? r0 : r1; const a = rot + (i / (n * 2)) * TAU; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  c.closePath();
}
/** A thin diamond from (x, y) along angle a, len long and wid wide (ice spikes, needles, rays). */
function spike(c, x, y, a, len, wid, back = 0.18) {
  const ca = Math.cos(a); const sa = Math.sin(a);
  c.beginPath(); c.moveTo(x - ca * len * back, y - sa * len * back);
  c.lineTo(x - sa * wid, y + ca * wid); c.lineTo(x + ca * len, y + sa * len); c.lineTo(x + sa * wid, y - ca * wid); c.closePath();
}
/**
 * A ribbon trail along a flight path: at(q) gives the point at progress q; from k0 (the tail, w0 wide) to k1 (the head,
 * w1 wide), n samples, one flat fill.
 */
function ribbon(c, at, k0, k1, n, w0, w1, col, a, wave = 0, t = 0) {
  if (a <= 0.01) return;
  const P = []; for (let i = 0; i <= n; i++) P.push(at(lerp(k0, k1, i / n)));
  const L = []; const R = [];
  for (let i = 0; i <= n; i++) {
    const o = P[Math.max(0, i - 1)]; const q = P[Math.min(n, i + 1)];
    let dx = q[0] - o[0]; let dy = q[1] - o[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const w = lerp(w0, w1, i / n) / 2; const off = wave ? Math.sin(t * 18 + i * 1.3) * wave * (1 - i / n) : 0;
    L.push([P[i][0] - dy * (w + off), P[i][1] + dx * (w + off)]); R.push([P[i][0] + dy * (w - off), P[i][1] - dx * (w - off)]);
  }
  c.beginPath(); c.moveTo(L[0][0], L[0][1]);
  for (let i = 1; i < L.length; i++) c.lineTo(L[i][0], L[i][1]);
  for (let i = R.length - 1; i >= 0; i--) c.lineTo(R[i][0], R[i][1]);
  c.closePath(); c.fillStyle = rgba(col, a); c.fill();
}
/** A flat ring on the ground (an ellipse 0.24 as tall as wide) or upright (flat false), stroked w wide; ink edge optional. */
function ringAt(c, x, y, R, w, col, a, flat = true, edge = 0) {
  if (a <= 0.01 || R <= 0.5) return;
  c.beginPath(); if (flat) c.ellipse(x, y, R, R * 0.24, 0, 0, TAU); else c.arc(x, y, R, 0, TAU);
  if (edge) { c.strokeStyle = rgba(ink(), a * 0.75); c.lineWidth = w + edge * 2; c.stroke(); }
  c.strokeStyle = rgba(col, a); c.lineWidth = w; c.stroke();
}
/** The Deathblow's mark (the A1 glyph, style guide 7.5): a heavy wedge falling on a struck line, flat madder, ink edge. */
function wedge(c, x, y, s, a, half = 0, split = 0) {
  // the wedge: a point at the bottom (x, y), shoulders above; half -1 / +1 draws one half (a broken mark), moved by split
  const pts = [[0, 0], [-0.62, -1.05], [-0.36, -1.05], [-0.36, -1.62], [0.36, -1.62], [0.36, -1.05], [0.62, -1.05]];
  const draw = (sgn) => {
    c.save(); c.translate(x + sgn * split * s * 0.55, y - split * s * 0.2); c.rotate(sgn * split * 0.5);
    c.beginPath();
    const side = pts.filter(([px]) => (sgn < 0 ? px <= 0.001 : px >= -0.001));
    c.moveTo(0, 0); for (const [px, py] of (sgn < 0 ? side : side.reverse())) c.lineTo(px * s, py * s);
    if (half) { c.lineTo(0, -1.62 * s); c.lineTo(sgn * 0.12 * s, -1.2 * s); c.lineTo(-sgn * 0.05 * s, -0.7 * s); }
    c.closePath();
    c.fillStyle = rgba(madder(), a); c.fill(); c.strokeStyle = rgba(ink(), a * 0.9); c.lineWidth = Math.max(1, s * 0.09); c.lineJoin = 'round'; c.stroke();
    c.restore();
  };
  if (half) { draw(-1); draw(1); return; }
  c.beginPath(); c.moveTo(0 + x, y); for (const [px, py] of pts.slice(1)) c.lineTo(x + px * s, y + py * s); c.closePath();
  c.fillStyle = rgba(madder(), a); c.fill(); c.strokeStyle = rgba(ink(), a * 0.9); c.lineWidth = Math.max(1, s * 0.09); c.lineJoin = 'round'; c.stroke();
  // the struck line under the point
  c.fillStyle = rgba(ink(), a * 0.85); c.fillRect(x - s * 0.8, y + s * 0.08, s * 1.6, Math.max(1, s * 0.12));
}

// ------------------------------------------------------------------ projectiles
/**
 * A Lantern projectile in flight at progress k with its trail. look: 'arrow', 'keen' (a heavy arrow with a lantern glint),
 * 'barbed', 'muzzle' (a blunt, wrapped head), 'ember', 'lance', 'needle' (arcane), 'wisp' (a living flame), 'shadow',
 * 'blight' (a spore pod), 'mire' (fen water), 'stone'; at(q): the point of the flight path at progress q (scene.js); w: the
 * shot's weight 0..1. Returns the sparks it throws (an array, maybe empty; none when calm).
 */
export function drawLBolt(c, look, w, k, at, u, t, calm = false) {
  const out = [];
  const [x, y] = at(k); const ah = at(Math.min(1, k + 0.03)); const ang = Math.atan2(ah[1] - y, (ah[0] - x) || 0.001);
  c.save();
  switch (look) {
    case 'arrow': case 'keen': case 'barbed': case 'muzzle': {
      const heavy = look === 'keen';
      ribbon(c, at, k - (heavy ? 0.3 : 0.2), k, 7, 0.5 * u, (heavy ? 5 : 3) * u, paper(), heavy ? 0.5 : 0.38);
      if (look === 'barbed') ribbon(c, at, k - 0.16, k, 6, 0.4 * u, 2.4 * u, MAT.oldBlood, 0.55);
      if (heavy) light(c, x, y, 22 * u, lantern(), 0.6);
      c.translate(x, y); c.rotate(ang); const s = (heavy ? 1.7 : 1.4) * u;
      c.fillStyle = MAT.lightWood; c.fillRect(-26 * s, -1 * s, 26 * s, 2 * s);
      c.fillStyle = mix(MAT.lightWood, ink(), 0.35); c.fillRect(-26 * s, 0.2 * s, 26 * s, 0.8 * s); // the shaft's shade side
      // fletching: paper and ochre
      c.fillStyle = paper(); c.beginPath(); c.moveTo(-22 * s, -0.6 * s); c.lineTo(-30 * s, -4.6 * s); c.lineTo(-28 * s, -0.6 * s); c.closePath(); c.fill();
      c.fillStyle = token('--lg-ochre') || '#d9a441'; c.beginPath(); c.moveTo(-22 * s, 0.6 * s); c.lineTo(-30 * s, 4.6 * s); c.lineTo(-28 * s, 0.6 * s); c.closePath(); c.fill();
      if (look === 'muzzle') { // a wrapped, blunt head: linen and cord
        c.fillStyle = MAT.linen; c.beginPath(); c.ellipse(1.5 * s, 0, 4.2 * s, 3.2 * s, 0, 0, TAU); c.fill();
        c.fillStyle = mix(MAT.linen, ink(), 0.4); c.fillRect(-0.6 * s, -3 * s, 1.2 * s, 6 * s);
      } else {
        c.fillStyle = MAT.steel; c.beginPath(); c.moveTo(9 * s, 0); c.lineTo(0, -3.4 * s); c.lineTo(1.5 * s, 0); c.lineTo(0, 3.4 * s); c.closePath(); c.fill();
        c.fillStyle = paper(); c.beginPath(); c.moveTo(9 * s, 0); c.lineTo(0, -3.4 * s); c.lineTo(1.5 * s, 0); c.closePath(); c.fill(); // lit upper edge
        if (look === 'barbed') { c.fillStyle = MAT.iron; for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(1 * s, sg * 2.4 * s); c.lineTo(-3.6 * s, sg * 5.2 * s); c.lineTo(-1.4 * s, sg * 2 * s); c.closePath(); c.fill(); } }
      }
      if (!calm && look === 'barbed' && Math.random() < 0.35) out.push({ x, y, vx: (Math.random() - 0.5) * 30 * u, vy: 20 * u, life: 0.45, t0: t, size: 1.6 * u, color: MAT.oldBlood, g: 420, lk: 'drip' });
      if (!calm && heavy && Math.random() < 0.5) out.push({ x, y, vx: (Math.random() - 0.5) * 40 * u, vy: (Math.random() - 0.5) * 40 * u, life: 0.35, t0: t, size: 1.8 * u, color: lantern(), g: 0, lk: 'ember' });
      break;
    }
    case 'ember': case 'wisp': {
      const P = schoolPaint('fire'); const r = (look === 'wisp' ? 6.5 : 8 + 5 * w) * u;
      ribbon(c, at, k - 0.2 - 0.1 * w, k, 7, 0.5 * u, r * 1.5, P.deep, 0.32, calm ? 0 : 1.2 * u, t);
      ribbon(c, at, k - 0.12, k, 6, 0.3 * u, r * 0.9, MAT.ember, 0.5, calm ? 0 : 0.8 * u, t);
      light(c, x, y, r * 3.4, MAT.ember, 0.55);
      c.translate(x, y); c.rotate(ang);
      const f = calm ? 0 : Math.sin(t * 31) * 0.18; const f2 = calm ? 0 : Math.sin(t * 23 + 1) * 0.22;
      // three flame layers: deep, ember, flame; a paper core at the front
      for (const [col, s] of [[P.deep, 1.25], [MAT.ember, 1.0], [MAT.flame, 0.68]]) {
        const R = r * s; c.fillStyle = col; c.beginPath(); c.moveTo(R, 0);
        c.quadraticCurveTo(R, -R, -R * 0.2, -R * (0.95 + f)); c.quadraticCurveTo(-R * 1.4, -R * 0.5, -R * (2.6 + f2), R * f);
        c.quadraticCurveTo(-R * 1.4, R * 0.55, -R * 0.2, R * (0.95 - f)); c.quadraticCurveTo(R, R, R, 0); c.fill();
      }
      c.fillStyle = paper(); c.beginPath(); c.arc(r * 0.3, 0, r * 0.32, 0, TAU); c.fill();
      if (!calm && Math.random() < 0.7) out.push({ x, y, vx: (Math.random() - 0.5) * 50 * u, vy: (-20 - Math.random() * 40) * u, life: 0.4 + Math.random() * 0.25, t0: t, size: (1.4 + Math.random()) * u, color: Math.random() < 0.5 ? MAT.flame : MAT.ember, g: -40, lk: 'ember' });
      if (!calm && Math.random() < 0.3) out.push({ x, y, vx: (Math.random() - 0.5) * 16 * u, vy: -18 * u, life: 0.7, t0: t, size: 5 * u, color: MAT.smoke, g: -10, lk: 'smoke', grow: 1.6 });
      break;
    }
    case 'lance': {
      const P = schoolPaint('frost'); const L = (34 + 14 * w) * u; const W = (4.4 + 1.4 * w) * u;
      ribbon(c, at, k - 0.26, k, 7, 0.5 * u, W * 2.2, P.deep, 0.28); ribbon(c, at, k - 0.2, k, 6, 0.4 * u, W * 1.3, MAT.ice, 0.55);
      light(c, x, y, L * 0.9, P.body, 0.38);
      c.translate(x, y); c.rotate(ang);
      c.fillStyle = P.deep; spike(c, -L * 0.55, 0, 0, L * 1.1, W, 0.32); c.fill();
      c.fillStyle = P.body; spike(c, -L * 0.5, -W * 0.15, 0, L * 1.02, W * 0.7, 0.3); c.fill();
      c.fillStyle = MAT.ice; c.beginPath(); c.moveTo(L * 0.55, 0); c.lineTo(-L * 0.4, -W * 0.85); c.lineTo(-L * 0.2, -W * 0.15); c.closePath(); c.fill(); // the lit facet
      if (!calm && Math.random() < 0.55) out.push({ x, y, vx: (Math.random() - 0.5) * 40 * u, vy: (Math.random() * 30) * u, life: 0.5, t0: t, size: (1.6 + Math.random() * 1.4) * u, color: Math.random() < 0.5 ? MAT.ice : P.body, g: 120, lk: 'shard', rot: Math.random() * TAU, vr: 8 });
      break;
    }
    case 'needle': {
      const P = schoolPaint('arcane'); const L = (22 + 8 * w) * u;
      ribbon(c, at, k - 0.2, k, 6, 0.4 * u, 4 * u, P.body, 0.5, calm ? 0 : 1 * u, t);
      light(c, x, y, 24 * u, P.body, 0.65);
      for (let i = 0; i < 3; i++) { const a = (calm ? 0 : t * 9) + (i * TAU) / 3; c.fillStyle = MAT.arcaneLight; c.beginPath(); c.arc(x + Math.cos(a) * 10 * u, y + Math.sin(a) * 5 * u, 2 * u, 0, TAU); c.fill(); }
      c.translate(x, y); c.rotate(ang);
      c.fillStyle = P.deep; spike(c, -L * 0.6, 0, 0, L * 1.1, 4 * u, 0.25); c.fill();
      c.fillStyle = MAT.arcaneLight; spike(c, -L * 0.45, -0.5 * u, 0, L * 0.95, 2.2 * u, 0.25); c.fill();
      if (!calm && Math.random() < 0.4) out.push({ x, y, vx: (Math.random() - 0.5) * 30 * u, vy: (Math.random() - 0.5) * 30 * u, life: 0.4, t0: t, size: 1.6 * u, color: MAT.arcaneLight, g: 0, lk: 'ember' });
      break;
    }
    case 'shadow': case 'blight': case 'mire': case 'stone': {
      const col = look === 'blight' ? MAT.venom : look === 'mire' ? (token('--lg-water') || '#4f8a8b') : look === 'stone' ? MAT.stone : MAT.smoke;
      const deep = look === 'blight' ? schoolPaint('poison').deep : look === 'mire' ? (token('--lg-dusk') || '#27313b') : look === 'stone' ? umber() : schoolPaint('shadow').deep;
      const r = (7.5 + 4 * w) * u;
      ribbon(c, at, k - 0.22, k, 6, 0.5 * u, r * 1.6, col, 0.36, calm ? 0 : 1.2 * u, t);
      glow(c, x, y, r * 2.4, col, 0.45, true);
      c.fillStyle = deep; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
      c.fillStyle = col; c.beginPath(); c.arc(x + r * 0.15, y - r * 0.2, r * 0.72, 0, TAU); c.fill();
      c.fillStyle = paper(); c.beginPath(); c.arc(x + r * 0.32, y - r * 0.38, r * 0.22, 0, TAU); c.fill(); // the paper core
      if (look === 'blight') { c.fillStyle = deep; for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4; c.beginPath(); c.arc(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, r * 0.14, 0, TAU); c.fill(); } }
      if (!calm && Math.random() < 0.5) {
        const kind = look === 'mire' ? 'drip' : look === 'blight' ? 'dab' : 'smoke';
        out.push({ x, y, vx: (Math.random() - 0.5) * 20 * u, vy: (kind === 'drip' ? 10 : -12) * u, life: kind === 'smoke' ? 0.7 : 0.5, t0: t, size: (kind === 'smoke' ? 4 : 1.6) * u, color: col, g: kind === 'drip' ? 380 : -10, lk: kind, grow: 1.4, rot: Math.random() * TAU });
      }
      break;
    }
    default: break;
  }
  c.restore();
  return out;
}

// ------------------------------------------------------------------ particles
/**
 * One Lantern particle at opacity a, age s seconds: lk 'dab' (a flat fleck of paint), 'ember' (a small light), 'shard'
 * (an ice splinter), 'leaf', 'smoke' (a puff that grows), 'plus' (a heal mark), 'flake' (a flat madder or paper flake),
 * 'drip' (a drop), 'coin', 'feather'. q: { x, y, vx, vy, size, color, rot, vr, grow }.
 */
export function drawLParticle(c, q, a, s, u) {
  const sz = q.size;
  switch (q.lk) {
    case 'ember': light(c, q.x, q.y, sz * 3.2, q.color, a * 0.9); c.fillStyle = rgba(paper(), a * 0.8); c.fillRect(q.x - sz * 0.35, q.y - sz * 0.35, sz * 0.7, sz * 0.7); return;
    case 'smoke': glow(c, q.x, q.y, sz * (1 + (q.grow || 1) * s * 1.6), q.color, a * 0.55, true); return;
    case 'plus': { c.fillStyle = rgba(q.color, a); const w = sz * 0.42; c.fillRect(q.x - sz * 1.3, q.y - w / 2, sz * 2.6, w); c.fillRect(q.x - w / 2, q.y - sz * 1.3, w, sz * 2.6); return; }
    case 'drip': c.fillStyle = rgba(q.color, a); c.beginPath(); c.ellipse(q.x, q.y, sz * 0.7, sz * 1.5, 0, 0, TAU); c.fill(); return;
    default: break;
  }
  const rot = (q.rot || 0) + (q.vr || 0) * s;
  c.save(); c.translate(q.x, q.y); c.rotate(rot); c.fillStyle = rgba(q.color, a);
  switch (q.lk) {
    case 'shard': c.beginPath(); c.moveTo(sz * 1.8, 0); c.lineTo(0, -sz * 0.45); c.lineTo(-sz * 0.9, 0); c.lineTo(0, sz * 0.45); c.closePath(); c.fill(); break;
    case 'leaf': c.beginPath(); c.moveTo(-sz * 1.4, 0); c.quadraticCurveTo(0, -sz * 1.1, sz * 1.4, 0); c.quadraticCurveTo(0, sz * 1.1, -sz * 1.4, 0); c.fill(); break;
    case 'flake': c.beginPath(); c.moveTo(-sz, -sz * 0.5); c.lineTo(sz * 0.9, -sz * 0.8); c.lineTo(sz * 0.6, sz * 0.7); c.lineTo(-sz * 0.8, sz * 0.4); c.closePath(); c.fill(); if (q.edge) { c.strokeStyle = rgba(ink(), a * 0.8); c.lineWidth = Math.max(0.6, sz * 0.18); c.stroke(); } break;
    case 'coin': { const sx = Math.max(0.15, Math.abs(Math.cos(rot * 2))); c.rotate(-rot); c.scale(sx, 1); c.beginPath(); c.arc(0, 0, sz, 0, TAU); c.fill(); c.fillStyle = rgba(mix(q.color, '#5a3e12', 0.45), a); c.beginPath(); c.arc(0, 0, sz * 0.62, 0, TAU); c.fill(); c.fillStyle = rgba(paper(), a * 0.9); c.fillRect(-sz * 0.5, -sz * 0.75, sz * 0.4, sz * 0.4); break; }
    case 'feather': c.beginPath(); c.ellipse(0, 0, sz * 1.8, sz * 0.5, 0, 0, TAU); c.fill(); break;
    default: c.beginPath(); c.ellipse(0, 0, sz, sz * 0.58, 0, 0, TAU); c.fill(); break; // 'dab'
  }
  c.restore();
}

// ------------------------------------------------------------------ effect records
/**
 * One effect record r at progress k (0..1 of r.life). Kinds and their fields:
 *   cut      a blade's crescent (n: 1 or 2 crossing): x, y, dir, size, col
 *   stab     a thrust spike: x, y, dir, size, col
 *   pow      a blunt blow's flat star: x, y, size, seed
 *   bloom    fire petals: x, y, size; icestar: frost spikes; glyph: an arcane ring of marks; spore: a moss puff
 *   rake     claw strokes (n 3): x, y, dir, size; jaws: a bite closing; gore: a horn's upward hook
 *   star     a crit's flat starburst: x, y, size, col
 *   ring     a widening ring: x, y, r0, r1, w, col, flat, edge
 *   slam     the Deathblow landing: x (target), gy (its feet), size; the wedge falls on the struck line, cracks, a madder ring
 *   break    the Deathblow stopped: x, y (above the enemy), gy, size; the wedge snaps, a water ring
 *   rime     Rime Burst under one enemy: x, gy, size, seed (ice spikes from the ground)
 *   wave     a ground wave from x0 to x1 at gy: col
 *   sigil    a flat sigil on a target (Mark Prey, Binding Glyph): x, y, size, col
 *   trap     an iron trap at x, gy: snap (time the jaws shut, s after t0) or none; size
 *   ward     a bubble forming: x, cy, rx, ry, col
 *   column   a soft column of light: x, feet, size, col
 *   title    a short title over the hero: x, y, text, size
 *   glint    a loot glint: x, y, col, size
 *   bundle   a loot bundle thrown from (x0, y0) to (x1, gy): col (rarity)
 *   bloomL   a lantern bloom (a light, fading): x, y, size, col
 */
export function drawLRec(c, r, k, u, t, calm = false) {
  const fade = 1 - ease.in(k);
  switch (r.kind) {
    case 'cut': {
      const sweep = calm ? 1 : ease.out(Math.min(1, k * 3.2)); const R = 30 * u * r.size; const d = r.dir || 1;
      const base = d > 0 ? -2.25 : -0.9; const span = 1.9;
      for (let i = 0; i < (r.n || 1); i++) {
        const off = i ? 0.55 : 0; const cy = r.y + (i ? 8 : -4) * u * r.size;
        const a0 = d > 0 ? base + off : base - off; const a1 = a0 + span * sweep * (d > 0 ? 1 : -1) * (i ? -1 : 1);
        const cx = r.x - d * R * 0.5;
        crescent(c, cx, cy, R, Math.min(a0, a1), Math.max(a0, a1), (r.crit ? 7 : 5) * u * r.size, r.col || paper(), 0.92 * fade);
      }
      return;
    }
    case 'stab': {
      const d = r.dir || 1; const L = 50 * u * r.size * (calm ? 1 : ease.out(Math.min(1, k * 4)));
      c.fillStyle = rgba(ink(), 0.35 * fade); spike(c, r.x - d * 24 * u * r.size, r.y + 1.5 * u, d > 0 ? 0.05 : Math.PI - 0.05, L, 5.4 * u * r.size, 0.05); c.fill();
      c.fillStyle = rgba(r.col || paper(), 0.95 * fade); spike(c, r.x - d * 24 * u * r.size, r.y, d > 0 ? 0 : Math.PI, L, 4.4 * u * r.size, 0.05); c.fill();
      c.fillStyle = rgba(r.col || paper(), 0.7 * fade); spike(c, r.x - d * 14 * u * r.size, r.y - 9 * u * r.size, d > 0 ? -0.12 : Math.PI + 0.12, L * 0.6, 2.4 * u * r.size, 0.05); c.fill();
      ringAt(c, r.x, r.y, (6 + 16 * ease.out(k)) * u * r.size, 2 * u, r.col || paper(), 0.7 * fade, false);
      return;
    }
    case 'pow': {
      const s = (calm ? 1 : 0.55 + 0.6 * ease.out(Math.min(1, k * 2.5))) * 26 * u * r.size; const rnd = prng(r.seed || 7);
      c.beginPath();
      for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU + 0.2; const rr = i % 2 ? s * (0.42 + rnd() * 0.12) : s * (0.85 + rnd() * 0.3); c.lineTo(r.x + Math.cos(a) * rr, r.y + Math.sin(a) * rr * 0.86); }
      c.closePath(); c.fillStyle = rgba(r.col || paper(), 0.85 * fade); c.fill(); c.strokeStyle = rgba(ink(), 0.7 * fade); c.lineWidth = 1.6 * u; c.stroke();
      return;
    }
    case 'bloom': {
      const P = schoolPaint('fire'); const g = calm ? 1 : ease.out(Math.min(1, k * 2.2)); const R = 30 * u * r.size * (0.45 + 0.7 * g);
      light(c, r.x, r.y, R * 1.8, MAT.ember, 0.7 * fade);
      for (const [col, s, al] of [[P.deep, 1, 0.8], [MAT.ember, 0.78, 0.9], [MAT.flame, 0.5, 0.95]]) {
        c.fillStyle = rgba(col, al * fade);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU + (r.seed || 0) + (calm ? 0 : k * 0.6); const L = R * s * (i % 2 ? 0.8 : 1);
          c.beginPath(); c.moveTo(r.x, r.y); c.quadraticCurveTo(r.x + Math.cos(a - 0.5) * L * 0.6, r.y + Math.sin(a - 0.5) * L * 0.6, r.x + Math.cos(a) * L, r.y + Math.sin(a) * L);
          c.quadraticCurveTo(r.x + Math.cos(a + 0.5) * L * 0.6, r.y + Math.sin(a + 0.5) * L * 0.6, r.x, r.y); c.fill();
        }
      }
      c.fillStyle = rgba(paper(), 0.9 * fade); c.beginPath(); c.arc(r.x, r.y, R * 0.18, 0, TAU); c.fill();
      return;
    }
    case 'icestar': {
      const P = schoolPaint('frost'); const g = calm ? 1 : ease.back(Math.min(1, k * 2.6)); const R = 34 * u * r.size * g;
      light(c, r.x, r.y, R * 1.2, P.body, 0.45 * fade);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + (r.seed || 0.3); const L = R * (i % 2 ? 0.66 : 1);
        c.fillStyle = rgba(P.deep, 0.85 * fade); spike(c, r.x, r.y, a, L, 3.4 * u * r.size, 0.2); c.fill();
        c.fillStyle = rgba(MAT.ice, 0.95 * fade); spike(c, r.x, r.y, a - 0.05, L * 0.9, 1.6 * u * r.size, 0.15); c.fill();
      }
      c.fillStyle = rgba(paper(), fade); c.beginPath(); c.arc(r.x, r.y, 4 * u * r.size, 0, TAU); c.fill();
      return;
    }
    case 'glyph': {
      const P = schoolPaint('arcane'); const g = calm ? 1 : ease.out(Math.min(1, k * 2)); const R = (10 + 26 * g) * u * r.size;
      light(c, r.x, r.y, 26 * u * r.size, P.body, 0.75 * fade);
      ringAt(c, r.x, r.y, R, 2 * u, P.body, 0.85 * fade, false);
      c.fillStyle = rgba(MAT.arcaneLight, 0.95 * fade);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + (calm ? 0 : k * 2.4); spike(c, r.x + Math.cos(a) * R, r.y + Math.sin(a) * R, a, 7 * u * r.size, 2 * u, 0.5); c.fill(); }
      return;
    }
    case 'spore': {
      const col = r.col || MAT.venom; const g = calm ? 1 : ease.out(Math.min(1, k * 2)); const rnd = prng(r.seed || 3);
      for (let i = 0; i < 7; i++) { const a = rnd() * TAU; const d = (8 + rnd() * 22) * u * r.size * g; glow(c, r.x + Math.cos(a) * d, r.y + Math.sin(a) * d - 8 * u * k, (6 + rnd() * 6) * u * r.size, col, 0.6 * fade, true); }
      return;
    }
    case 'splash': {
      const col = r.col || (token('--lg-water') || '#4f8a8b'); const g = calm ? 1 : ease.out(Math.min(1, k * 2.4));
      ringAt(c, r.x, r.y, (8 + 30 * g) * u * r.size, 3 * u, col, 0.8 * fade, false);
      ringAt(c, r.x, r.y, (4 + 18 * g) * u * r.size, 1.6 * u, MAT.glass, 0.7 * fade, false);
      return;
    }
    case 'rake': {
      const d = r.dir || 1; const L = 44 * u * r.size; const col = r.col || paper();
      for (let i = 0; i < 3; i++) {
        const ki = calm ? 1 : clamp((k - i * 0.08) * 4, 0, 1); if (ki <= 0) continue;
        const ox = (i - 1) * 9 * u * r.size; const x0 = r.x - d * L * 0.4 + ox; const y0 = r.y - L * 0.5; const x1 = x0 + d * L * 0.55 * ki; const y1 = y0 + L * ki;
        c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(x0 + d * L * 0.4 * ki, y0 + L * 0.35 * ki, x1, y1);
        c.strokeStyle = rgba(col, 0.9 * fade); c.lineWidth = (3.2 - Math.abs(i - 1) * 0.8) * u * r.size; c.lineCap = 'round'; c.stroke();
      }
      return;
    }
    case 'jaws': {
      const R = 22 * u * r.size; const close = calm ? 1 : ease.out(Math.min(1, k * 3.5)); const gap = (1 - close) * R * 0.9 + R * 0.08; const col = r.col || paper();
      crescent(c, r.x, r.y - gap + R * 0.55, R, Math.PI * 1.1, Math.PI * 1.9, 5 * u * r.size, col, 0.9 * fade);
      crescent(c, r.x, r.y + gap - R * 0.55, R, Math.PI * 0.1, Math.PI * 0.9, 5 * u * r.size, col, 0.9 * fade);
      if (close >= 1) for (let i = 0; i < 4; i++) { c.fillStyle = rgba(col, 0.8 * fade); spike(c, r.x - R * 0.6 + i * R * 0.4, r.y - R * 0.12, Math.PI / 2, R * 0.3, 1.6 * u, 0.1); c.fill(); }
      return;
    }
    case 'gore': {
      const d = r.dir || 1; const R = 36 * u * r.size; const sweep = calm ? 1 : ease.out(Math.min(1, k * 3));
      const a0 = d > 0 ? Math.PI * 0.75 : Math.PI * 0.25; const a1 = a0 + (d > 0 ? 1 : -1) * 1.5 * sweep;
      crescent(c, r.x - d * R * 0.2, r.y - R * 0.3, R, Math.min(a0, a1), Math.max(a0, a1), 7 * u * r.size, r.col || paper(), 0.9 * fade);
      return;
    }
    case 'star': {
      const g = calm ? 1 : ease.out(Math.min(1, k * 3)); const R = 44 * u * r.size * (0.4 + 0.75 * g);
      star(c, r.x, r.y, 8, R, R * 0.38, r.rot || 0); c.fillStyle = rgba(ink(), 0.55 * fade); c.fill();
      star(c, r.x, r.y, 8, R * 0.82, R * 0.3, r.rot || 0); c.fillStyle = rgba(r.col || lantern(), 0.92 * fade); c.fill();
      star(c, r.x, r.y, 4, R * 0.5, R * 0.14, (r.rot || 0) + 0.39); c.fillStyle = rgba(paper(), 0.95 * fade); c.fill();
      return;
    }
    case 'ring': {
      const g = calm ? 1 : ease.out(k); ringAt(c, r.x, r.y, lerp(r.r0, r.r1, g), r.w * (1 - k * 0.5), r.col, (r.a ?? 1) * fade, r.flat !== false, r.edge || 0);
      return;
    }
    case 'slam': {
      // the Deathblow lands (style guide 13.4: flat madder, ink edge, no glow): its wedge stands planted on the struck line at
      // the target's feet (wedgefall brought it down), cracks run out along the ground, a madder ring and an ink ring spread
      const s = 30 * u * r.size; const after = calm ? 0.5 : clamp(k / 0.85, 0, 1);
      if (k < 0.5) wedge(c, r.x, r.gy, s, k < 0.2 ? 1 : 1 - (k - 0.2) / 0.3);
      const rnd = prng(r.seed || 11); c.strokeStyle = rgba(ink(), 0.85 * (1 - after)); c.lineWidth = 2.6 * u; c.lineJoin = 'round';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + rnd() * 0.4; const L = (60 + rnd() * 60) * u * r.size * Math.min(1, after * 4);
        c.beginPath(); c.moveTo(r.x, r.gy);
        for (let j = 1; j <= 3; j++) c.lineTo(r.x + Math.cos(a) * L * (j / 3) + (rnd() - 0.5) * 10 * u, r.gy + Math.sin(a) * L * (j / 3) * 0.22 + (rnd() - 0.5) * 3 * u);
        c.stroke();
      }
      ringAt(c, r.x, r.gy, lerp(24, 170, ease.out(after)) * u * r.size, 9 * u * (1 - after * 0.6), madder(), 0.95 * (1 - after), true, 1.4 * u);
      ringAt(c, r.x, r.gy, lerp(10, 110, ease.out(after)) * u * r.size, 3 * u, ink(), 0.6 * (1 - after), true);
      return;
    }
    case 'wedgefall': {
      // a Deathblow coming: its wedge appears over the target, hangs, then falls to the struck line at the feet at contact
      const s = 30 * u * r.size; const appear = Math.min(1, k / 0.18); const fall = calm ? 0 : k < 0.72 ? 0 : ease.in((k - 0.72) / 0.28);
      const hover = r.top - 46 * u + (calm ? 0 : Math.sin(t * 5) * 2.5 * u);
      wedge(c, r.x, lerp(hover, r.gy, fall), s * (0.55 + 0.45 * ease.out(appear)), appear);
      return;
    }
    case 'groundwave': {
      // a heavy wind-up's wave along the ground to its target: a crest that curls toward it, a band of churned ground behind
      const g = calm ? 1 : ease.in(k); const x = lerp(r.x0, r.x1, g); const dir = Math.sign(r.x1 - r.x0) || -1;
      const tail = Math.min(Math.abs(x - r.x0), 170 * u); const H = 30 * u;
      c.fillStyle = rgba(r.col, 0.3); c.beginPath(); c.ellipse(x - dir * tail / 2, r.gy, tail / 2 + 1, 6 * u, 0, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(x - dir * 18 * u, r.gy + 3 * u); c.quadraticCurveTo(x - dir * 10 * u, r.gy - H, x + dir * 12 * u, r.gy - H * 0.78);
      c.quadraticCurveTo(x + dir * 4 * u, r.gy - H * 0.55, x + dir * 10 * u, r.gy + 3 * u); c.closePath();
      c.fillStyle = rgba(r.col, 0.95); c.fill();
      if (r.edge) { c.strokeStyle = rgba(ink(), 0.9); c.lineWidth = 1.6 * u; c.lineJoin = 'round'; c.stroke(); }
      const rnd = prng(7); c.fillStyle = rgba(r.edge ? ink() : umber(), 0.7);
      for (let i = 0; i < 6; i++) { const f = (k * 3 + i / 6) % 1; c.fillRect(x - dir * (rnd() * 40 * u) - 2 * u, r.gy - f * 34 * u * rnd() - 2 * u, 3 * u, 3 * u); }
      return;
    }
    case 'break': {
      // the Deathblow stopped: the three segments of its ring burst outward along the ground and fade to paper, its wedge
      // stands on the struck line before the enemy and snaps in two, the answer's water ring spreads
      const g = calm ? 0.55 : ease.out(k); const w = r.w || 80 * u; const h = w * 0.26; const out = 1 + 0.55 * g;
      c.save(); c.lineCap = 'butt';
      for (let i = 0; i < 3; i++) {
        const mid = Math.PI / 2 + ((i + 0.5) / 3) * TAU; const dx = Math.cos(mid) * w * 0.35 * g; const dy = Math.sin(mid) * h * 0.35 * g;
        const a0 = Math.PI / 2 + (i / 3) * TAU + 0.1 + g * 0.3; const a1 = Math.PI / 2 + ((i + 1) / 3) * TAU - 0.1 - g * 0.3;
        if (a1 <= a0) continue;
        c.beginPath(); c.ellipse(r.x + dx, r.gy + dy, w * out, h * out, 0, a0, a1);
        c.strokeStyle = rgba(ink(), 0.85 * fade); c.lineWidth = 11 * u * (1 - g * 0.5); c.stroke();
        c.strokeStyle = rgba(mix(madder(), paper(), g * 0.8), fade); c.lineWidth = 8 * u * (1 - g * 0.5); c.stroke();
      }
      c.restore();
      const s = 30 * u * r.size; wedge(c, r.x, r.gy - 4 * u, s, k < 0.15 ? k / 0.15 : fade, 1, k < 0.15 ? 0 : (g - 0.15) * 1.9);
      ringAt(c, r.x, r.gy, lerp(20, 140, g) * u * r.size, 5 * u * (1 - k * 0.6), answerCol(), 0.9 * fade, true, 1 * u);
      return;
    }
    case 'rime': {
      const P = schoolPaint('frost'); const rise = calm ? 1 : ease.back(Math.min(1, k * 3.2)); const rnd = prng(r.seed || 5);
      ringAt(c, r.x, r.gy, (30 + 30 * ease.out(Math.min(1, k * 2))) * u * r.size, 6 * u, P.body, 0.55 * fade, true);
      for (let i = 0; i < 7; i++) {
        const dx = (rnd() - 0.5) * 70 * u * r.size; const H = (18 + rnd() * 34) * u * r.size * rise * (1 - Math.abs(dx) / (60 * u * r.size)); const W = (5 + rnd() * 4) * u * r.size;
        const lean = (rnd() - 0.5) * 0.5; const bx = r.x + dx; const by = r.gy + (rnd() - 0.5) * 6 * u;
        c.beginPath(); c.moveTo(bx - W, by); c.lineTo(bx + Math.sin(lean) * H, by - H); c.lineTo(bx + W, by); c.closePath(); c.fillStyle = rgba(P.deep, 0.9 * fade); c.fill();
        c.beginPath(); c.moveTo(bx - W * 0.2, by); c.lineTo(bx + Math.sin(lean) * H, by - H); c.lineTo(bx + W, by); c.closePath(); c.fillStyle = rgba(MAT.ice, 0.95 * fade); c.fill();
      }
      return;
    }
    case 'wave': {
      const P = schoolPaint(r.school || 'frost'); const g = calm ? 1 : ease.out(Math.min(1, k * 1.6)); const x = lerp(r.x0, r.x1, g);
      c.fillStyle = rgba(P.body, 0.5 * fade); c.beginPath(); c.ellipse((r.x0 + x) / 2, r.gy, Math.abs(x - r.x0) / 2 + 1, 7 * u, 0, 0, TAU); c.fill();
      c.fillStyle = rgba(MAT.ice, 0.75 * fade); c.beginPath(); c.ellipse(x, r.gy, 18 * u, 6 * u, 0, 0, TAU); c.fill();
      return;
    }
    case 'sigil': {
      const col = r.col || lantern(); const g = calm ? 1 : ease.back(Math.min(1, k * 3)); const R = 18 * u * r.size * g;
      c.save(); c.translate(r.x, r.y); c.rotate(calm ? 0 : k * 1.2);
      c.strokeStyle = rgba(ink(), 0.7 * fade); c.lineWidth = 4 * u; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke();
      c.strokeStyle = rgba(col, 0.95 * fade); c.lineWidth = 2.2 * u; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke();
      c.fillStyle = rgba(col, 0.95 * fade); for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); spike(c, 0, -R * 0.15, -Math.PI / 2, R * 1.25, 1.8 * u, -0.6); c.fill(); }
      c.restore();
      return;
    }
    case 'trap': { drawTrap(c, r.x, r.gy, u * r.size, r.snap != null && t - r.t0 >= r.snap ? clamp((t - r.t0 - r.snap) / 0.12, 0, 1) : 0, fade); return; }
    case 'ward': {
      const g = calm ? 1 : ease.back(Math.min(1, k * 3)); const col = r.col || schoolPaint('arcane').body;
      bubble(c, r.x, r.cy, r.rx * g, r.ry * g, col, fade, t, calm);
      return;
    }
    case 'column': {
      const env = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85; const W = 46 * u * r.size; const H = Math.max(40 * u, r.feet);
      const ga = c.globalAlpha; const op = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter'; c.globalAlpha = ga * 0.5 * env;
      c.drawImage(glowSprite(r.col || lantern()), r.x - W, r.feet - H * 1.1, W * 2, H * 1.3); c.globalAlpha = ga; c.globalCompositeOperation = op;
      return;
    }
    case 'title': {
      const env = k < 0.1 ? k / 0.1 : k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1; const y = r.y - (calm ? 0 : 14 * u * ease.out(Math.min(1, k * 2)));
      c.save(); c.globalAlpha *= env; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `600 ${Math.round(26 * u * (r.size || 1))}px "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif`;
      c.lineWidth = 5 * u; c.lineJoin = 'round'; c.strokeStyle = rgba(ink(), 0.9); c.strokeText(r.text, r.x, y);
      c.fillStyle = paper(); c.fillText(r.text, r.x, y);
      const w = c.measureText(r.text).width; c.fillStyle = rgba(lantern(), 0.95); c.fillRect(r.x - w * 0.42, y + 17 * u, w * 0.84 * (calm ? 1 : ease.out(Math.min(1, k * 3))), 2.4 * u);
      c.restore();
      return;
    }
    case 'glint': { drawGlint(c, r.x, r.y, r.col, r.size * u, t - r.t0, fade, calm); return; }
    case 'bundle': {
      const g = Math.min(1, k * 2.6); const x = lerp(r.x0, r.x1, g); const hop = calm ? 0 : Math.sin(g * Math.PI) * 60 * u; const y = lerp(r.y0, r.gy - 6 * u, g) - hop;
      drawBundle(c, x, y, u * 1.6, r.col, calm ? 0 : (1 - g) * 4);
      if (g >= 1) drawGlint(c, x + 10 * u, y - 16 * u, r.col, 26 * u, t - r.t0 - r.life * 0.38, fade, calm);
      return;
    }
    case 'drink': {
      // Gulmar drinks the lamps: the frame dims as the light goes, and lantern motes stream along curves into his maw
      const env = k < 0.8 ? ease.in(k / 0.8) : 1 - (k - 0.8) / 0.2;
      c.fillStyle = rgba(ink(), 0.3 * env); c.fillRect(0, 0, r.W, r.H);
      // A5b: the place's own lamps (scene.js lampPoints) pour their light into him first, each in a stream of motes along a
      // curve with a thin lantern ribbon; a few loose motes come from the dusk around
      const lamps = r.lamps || []; const rnd = prng(23);
      for (let j = 0; j < lamps.length; j++) {
        const [lx, ly] = lamps[j]; const mx = (lx + r.x) / 2 + (rnd() - 0.5) * 120 * u; const my = Math.min(ly, r.y) - (50 + rnd() * 50) * u;
        const ribbon = Math.sin(Math.PI * clamp(k * 1.3, 0, 1)) * 0.5;
        if (ribbon > 0.02) { c.save(); c.globalAlpha *= ribbon; c.strokeStyle = lantern(); c.lineWidth = 2.2 * u; c.lineCap = 'round'; c.beginPath(); c.moveTo(lx, ly); c.quadraticCurveTo(mx, my, r.x, r.y); c.stroke(); c.restore(); }
        light(c, lx, ly, 22 * u, lantern(), 0.55 * clamp(1 - k * 1.4, 0, 1));
        for (let i = 0; i < 7; i++) {
          const d = k * 1.4 - i * 0.07; if (d <= 0 || d >= 1) continue; const e = ease.in(d);
          const px = (1 - e) * (1 - e) * lx + 2 * e * (1 - e) * mx + e * e * r.x; const py = (1 - e) * (1 - e) * ly + 2 * e * (1 - e) * my + e * e * r.y;
          light(c, px, py, (8 - 3 * e) * u, lantern(), 0.95 * Math.sin(d * Math.PI));
          c.fillStyle = rgba(paper(), 0.9 * Math.sin(d * Math.PI)); c.fillRect(px - 1.2 * u, py - 1.2 * u, 2.4 * u, 2.4 * u);
        }
      }
      const n = lamps.length ? 8 : 18;
      for (let i = 0; i < n; i++) {
        const sx = rnd() * r.W; const sy = rnd() * r.H * 0.75; const d = (k * 1.25 - (i / n) * 0.5); if (d <= 0 || d >= 1) continue;
        const e = ease.in(d); const mx = (sx + r.x) / 2 + (rnd() - 0.5) * 200 * u; const my = Math.min(sy, r.y) - 60 * u;
        const px = (1 - e) * (1 - e) * sx + 2 * e * (1 - e) * mx + e * e * r.x; const py = (1 - e) * (1 - e) * sy + 2 * e * (1 - e) * my + e * e * r.y;
        light(c, px, py, (7 - 3 * e) * u, lantern(), 0.9 * Math.sin(d * Math.PI));
        c.fillStyle = rgba(paper(), 0.9 * Math.sin(d * Math.PI)); c.fillRect(px - 1 * u, py - 1 * u, 2 * u, 2 * u);
      }
      return;
    }
    case 'undertow': {
      // Black Undertow: a wave of black fen water rolling along the ground toward the hero, foam on its curling crest
      const g = calm ? 1 : ease.inOut(Math.min(1, k * 1.15)); const x = lerp(r.x0, r.x1, g); const dir = Math.sign(r.x1 - r.x0) || -1;
      const H = 104 * u * (0.6 + 0.4 * Math.sin(Math.PI * Math.min(1, g * 1.2))); const fadeW = k > 0.85 ? 1 - (k - 0.85) / 0.15 : 1;
      const dusk = token('--lg-dusk') || '#27313b'; const tail = Math.min(Math.abs(x - r.x0), 260 * u);
      c.save(); c.globalAlpha *= fadeW;
      c.fillStyle = rgba(dusk, 0.55); c.beginPath(); c.ellipse(x - dir * tail / 2, r.gy, tail / 2 + 1, 10 * u, 0, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(x - dir * 70 * u, r.gy + 6 * u); c.quadraticCurveTo(x - dir * 40 * u, r.gy - H * 0.9, x + dir * 6 * u, r.gy - H);
      c.quadraticCurveTo(x + dir * 30 * u, r.gy - H * 0.92, x + dir * 22 * u, r.gy - H * 0.62); c.quadraticCurveTo(x + dir * 8 * u, r.gy - H * 0.7, x + dir * 4 * u, r.gy - H * 0.45);
      c.quadraticCurveTo(x + dir * 18 * u, r.gy - H * 0.2, x + dir * 26 * u, r.gy + 6 * u); c.closePath();
      c.fillStyle = rgba(ink(), 0.92); c.fill(); c.fillStyle = rgba(dusk, 0.85);
      c.beginPath(); c.moveTo(x - dir * 50 * u, r.gy + 6 * u); c.quadraticCurveTo(x - dir * 26 * u, r.gy - H * 0.6, x + dir * 4 * u, r.gy - H * 0.7); c.quadraticCurveTo(x + dir * 2 * u, r.gy - H * 0.3, x + dir * 14 * u, r.gy + 6 * u); c.closePath(); c.fill();
      const rnd = prng(31); c.fillStyle = rgba(paper(), 0.85);
      for (let i = 0; i < 9; i++) { const f = i / 8; const fx = x + dir * lerp(-20, 26, f) * u + (rnd() - 0.5) * 6 * u; const fy = r.gy - H * (0.95 - 0.5 * f * f) + (rnd() - 0.5) * 5 * u; c.beginPath(); c.ellipse(fx, fy, (3 + rnd() * 3) * u, (2 + rnd() * 1.6) * u, rnd(), 0, TAU); c.fill(); }
      c.restore();
      return;
    }
    case 'bloomL': { light(c, r.x, r.y, (r.size || 1) * 120 * u * (calm ? 1 : 0.6 + 0.4 * ease.out(k)), r.col || lantern(), 0.6 * (1 - k)); return; }
    default: break;
  }
}
/** A loot glint: a four-point sparkle in the rarity colour with a paper core and thin rays, flaring twice (under 3 a second). */
function drawGlint(c, x, y, col, R, age, fade, calm) {
  if (age < 0) return;
  const pulse = calm ? 0.8 : 0.55 + 0.45 * Math.max(0, Math.sin(age * 5.2)); // about 0.8 flares a second (style guide 8.4)
  light(c, x, y, R * 2.2, col, 0.6 * fade * pulse);
  c.fillStyle = rgba(col, 0.95 * fade); star(c, x, y, 4, R * (0.7 + 0.5 * pulse), R * 0.16, calm ? 0 : age * 0.8); c.fill();
  c.fillStyle = rgba(paper(), fade); star(c, x, y, 4, R * 0.42 * (0.7 + 0.5 * pulse), R * 0.1, calm ? 0 : age * 0.8); c.fill();
}
/** A small leather bundle tied with cord, its rarity colour on the cord (the loot an enemy drops). */
function drawBundle(c, x, y, u, col, spin) {
  c.save(); c.translate(x, y); c.rotate(spin);
  c.fillStyle = '#7a5434'; c.beginPath(); c.ellipse(0, 0, 9 * u, 7 * u, 0, 0, TAU); c.fill();
  c.fillStyle = mix('#7a5434', ink(), 0.4); c.beginPath(); c.ellipse(-2 * u, 2 * u, 7 * u, 4.6 * u, 0, 0, Math.PI); c.fill();
  c.fillStyle = mix('#7a5434', paper(), 0.35); c.beginPath(); c.ellipse(2.5 * u, -2.5 * u, 3.4 * u, 2.2 * u, -0.5, 0, TAU); c.fill();
  c.fillStyle = col; c.fillRect(-1.2 * u, -8.5 * u, 2.4 * u, 6 * u); c.beginPath(); c.arc(0, -8.5 * u, 2.6 * u, 0, TAU); c.fill();
  c.restore();
}
/** An iron jaw trap on the ground at (x, gy), s px per unit; shut 0..1 (open, set, to snapped shut). */
function drawTrap(c, x, gy, s, shut, a) {
  const R = 15 * s; const open = 1 - shut;
  c.save(); c.globalAlpha *= a;
  c.fillStyle = rgba(umber(), 0.45); c.beginPath(); c.ellipse(x, gy + 1 * s, R * 1.3, R * 0.32, 0, 0, TAU); c.fill(); // its shadow
  c.fillStyle = MAT.iron; c.fillRect(x - R * 1.15, gy - 1.2 * s, R * 2.3, 2.4 * s); // the spring bar
  c.fillStyle = mix(MAT.iron, paper(), 0.3); c.beginPath(); c.ellipse(x, gy - 1 * s, 4 * s, 1.8 * s, 0, 0, TAU); c.fill(); // the plate
  for (const sg of [-1, 1]) { // two jaws: lying flat when set, swung up and meeting when sprung
    const lift = shut * R * 0.95;
    c.strokeStyle = MAT.iron; c.lineWidth = 2.4 * s; c.beginPath(); c.ellipse(x, gy - lift * 0.5, R, R * (0.26 + 0.6 * shut) * 0.5, 0, sg < 0 ? Math.PI : 0, sg < 0 ? TAU : Math.PI); c.stroke();
    c.fillStyle = MAT.steel;
    for (let i = 1; i < 6; i++) { const ang = (sg < 0 ? Math.PI : 0) + (i / 6) * Math.PI; const px = x + Math.cos(ang) * R; const py = gy - lift * 0.5 + Math.sin(ang) * R * (0.26 + 0.6 * shut) * 0.5; spike(c, px, py, sg < 0 ? Math.PI / 2 : -Math.PI / 2, 4 * s * (0.4 + 0.6 * open + shut * 0.4), 1.1 * s, 0); c.fill(); }
  }
  c.restore();
}
/** A ward bubble: a thin rim in its colour with a paper lit arc at the upper right, a faint lattice and fill (no glow). */
function bubble(c, x, cy, rx, ry, col, a, t, calm) {
  if (rx < 1 || a <= 0.01) return;
  c.fillStyle = rgba(col, 0.1 * a); c.beginPath(); c.ellipse(x, cy, rx, ry, 0, 0, TAU); c.fill();
  c.strokeStyle = rgba(col, 0.32 * a); c.lineWidth = Math.max(1, rx * 0.018);
  for (let i = 1; i <= 2; i++) { c.beginPath(); c.ellipse(x, cy, rx * (i / 3), ry, 0, 0, TAU); c.stroke(); } // the lattice
  c.beginPath(); c.ellipse(x, cy, rx, ry * 0.34, 0, 0, TAU); c.stroke();
  c.strokeStyle = rgba(col, 0.8 * a); c.lineWidth = Math.max(1.5, rx * 0.035); c.beginPath(); c.ellipse(x, cy, rx, ry, 0, 0, TAU); c.stroke();
  const sh = calm ? 0 : Math.sin(t * 1.3) * 0.25; // a slow shimmer of the lit arc
  c.strokeStyle = rgba(paper(), 0.75 * a); c.lineWidth = Math.max(1.5, rx * 0.05); c.lineCap = 'round';
  c.beginPath(); c.ellipse(x, cy, rx * 0.86, ry * 0.86, 0, -1.25 + sh, -0.45 + sh); c.stroke();
}

// ------------------------------------------------------------------ charge-ups and telegraphs
/**
 * A Lantern charge-up at progress k (a spell gathering at the caster's hands; toward: +1 facing right): motes of the
 * school pulled in, an orb growing from its paper core, and for a heavy one (w > 0.55) a sigil ring turning slowly at the
 * feet. look: 'bow' draws a lantern glint at the arrow's tip instead of an orb. Returns a spark or null.
 */
export function drawLCharge(c, an, toward, k, w, school, u, t, look = null, calm = false) {
  const P = schoolPaint(school); const hx = an.x + toward * (look === 'bow' ? 30 : 24) * u; const hy = an.cy - (look === 'bow' ? 22 : 26) * u;
  const g = ease.out(k);
  if (look === 'bow') { light(c, hx, hy, (6 + 12 * g) * u, lantern(), 0.5 + 0.4 * g); c.fillStyle = rgba(paper(), 0.9); star(c, hx, hy, 4, (3 + 5 * g) * u, 1 * u, 0); c.fill(); }
  else {
    const r = (2.5 + (4 + 7 * w) * g) * u;
    light(c, hx, hy, r * 3.2, P.body, 0.75);
    c.fillStyle = rgba(P.body, 0.95); c.beginPath(); c.arc(hx, hy, r, 0, TAU); c.fill();
    c.fillStyle = rgba(paper(), 0.95); c.beginPath(); c.arc(hx - r * 0.2, hy - r * 0.25, r * 0.45, 0, TAU); c.fill();
  }
  if (w > 0.55) {
    const R = (34 + 26 * g) * u; c.save(); c.translate(an.x, an.feet + 2 * u); c.scale(1, 0.26);
    c.strokeStyle = rgba(P.body, 0.25 + 0.6 * g); c.lineWidth = 3 * u; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke();
    c.fillStyle = rgba(P.body, 0.3 + 0.6 * g);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + (calm ? 0 : t * 0.8); spike(c, Math.cos(a) * R, Math.sin(a) * R, a, 9 * u, 2.4 * u, 0.5); c.fill(); }
    c.restore();
  }
  if (calm || Math.random() > 0.55 + w * 0.3) return null;
  const a = Math.random() * TAU; const d = (26 + 34 * w) * u;
  return { x: hx + Math.cos(a) * d, y: hy + Math.sin(a) * d, vx: -Math.cos(a) * d * 2.6, vy: -Math.sin(a) * d * 2.6, life: 0.36, t0: t, size: (1.3 + w) * u, color: look === 'bow' ? lantern() : P.light, g: 0, lk: 'ember' };
}

/**
 * The telegraph under an enemy in Lantern (style guide 9, 13.4): a heavy blow a burnt-orange ring (a warning, not yet
 * danger); a cast a periwinkle rune ring turning slowly (casts read as arcane on the HUD, A4); a wind-up a thick burnt-orange
 * ring and a dashed one round it; a Deathblow a flat madder ring with an ink edge and the dashed madder stroke along the
 * ground to its target (tx: the target's x, tgy: its feet), no glow, no pulse. tele: { kind, deathblow }. Returns a spark
 * or null (none when calm).
 */
export function drawLTelegraph(c, an, gy, kind, scale, tele, u, t, tx = null, tgy = null, calm = false) {
  const w = (kind === 'boss' ? 150 : kind === 'beast' ? 60 : 44) * scale / (kind === 'boss' ? 1 : 1.4);
  let spark = null;
  if (tele.deathblow) {
    if (!tele.built) ringAt(c, an.x, gy + 2 * u, w * 1.18, 7 * u, madder(), 0.95, true, 1.4 * u); // its build-up ring stands in when shown
    if (tx != null) groundStroke(c, an.x, gy + 2 * u, tx, (tgy ?? gy) + 2 * u, u);
    return null;
  }
  if (tele.kind === 'windup') {
    const col = windupCol();
    ringAt(c, an.x, gy + 2 * u, w * 1.12, 5 * u, col, 0.9, true, 1 * u);
    c.save(); c.setLineDash([9 * u, 6 * u]); c.lineDashOffset = calm ? 0 : -t * 30 * u; ringAt(c, an.x, gy + 2 * u, w * 1.55, 2 * u, col, 0.7, true); c.restore();
    if (!calm && Math.random() < 0.3) spark = { x: an.x + (Math.random() - 0.5) * w * 2, y: gy, vx: (Math.random() - 0.5) * 12 * u, vy: -(50 + Math.random() * 50) * u, life: 0.8, t0: t, size: 2.2 * u, color: col, g: 0, lk: 'flake', rot: Math.random() * TAU, vr: 3 };
  } else if (tele.kind === 'heavy') {
    ringAt(c, an.x, gy + 2 * u, w * 1.08, 3.4 * u, windupCol(), 0.8, true, 0.8 * u);
  } else {
    const P = schoolPaint('arcane');
    c.save(); c.setLineDash([7 * u, 5 * u]); c.lineDashOffset = calm ? 0 : -t * 24 * u; ringAt(c, an.x, gy + 2 * u, w * 1.15, 2.4 * u, P.body, 0.85, true); c.restore();
    if (!calm && Math.random() < 0.35) { const a = Math.random() * TAU; const r = (30 + Math.random() * 18) * u; spark = { x: an.x + Math.cos(a) * r, y: an.cy - 10 * u + Math.sin(a) * r, vx: -Math.cos(a) * r * 1.8, vy: -Math.sin(a) * r * 1.8, life: 0.5, t0: t, size: 1.6 * u, color: P.light, g: 0, lk: 'ember' }; }
  }
  return spark;
}
/** The Deathblow's dashed madder brush stroke along the ground from (x0, y0) to the target at (x1, y1), and a ring at its feet. */
function groundStroke(c, x0, y0, x1, y1, u) {
  const n = Math.max(3, Math.round(Math.abs(x1 - x0) / (26 * u)));
  c.fillStyle = madder();
  for (let i = 0; i < n; i++) {
    const a = (i + 0.15) / n; const b = (i + 0.7) / n; const xa = lerp(x0, x1, a); const xb = lerp(x0, x1, b); const ya = lerp(y0, y1, a); const yb = lerp(y0, y1, b);
    const th = 2.6 * u * (0.7 + 0.6 * Math.sin(Math.PI * a));
    c.beginPath(); c.moveTo(xa, ya - th * 0.4); c.lineTo(xb, yb - th); c.lineTo(xb, yb + th * 0.4); c.lineTo(xa, ya + th); c.closePath(); c.fill();
  }
  ringAt(c, x1, y1, 34 * u, 4 * u, madder(), 0.95, true, 1.2 * u);
}

/**
 * A Deathblow building over its turns (A5): under its owner a flat ring of three segments, one filled for each turn that
 * has passed since it showed (level 1/3, 2/3, 1), madder with an ink edge, the empty ones an ink outline; madder flakes
 * rise round the owner, more as it nears (drawn from the clock, so an idle fight shows them at its slow repaint and
 * nothing here keeps the canvas busy). level: 0..1; kind, scale: the owner's rig and size.
 */
export function drawDeathblowBuild(c, an, gy, kind, scale, level, u, t, calm = false) {
  if (!(level > 0)) return;
  const w = buildRadius(kind, scale); const y = gy + 2 * u; const h = w * 0.26;
  c.save(); c.lineCap = 'butt';
  const segs = 3; const gap = 0.2;
  for (let i = 0; i < segs; i++) {
    const filled = level >= (i + 1) / segs - 0.01;
    // the turns run clockwise from the front: the first third fills first
    const a0 = Math.PI / 2 + (i / segs) * TAU + gap / 2; const a1 = Math.PI / 2 + ((i + 1) / segs) * TAU - gap / 2;
    c.beginPath(); c.ellipse(an.x, y, w, h, 0, a0, a1);
    // A6b (R1 in greyscale): a wide, solid ink edge and a paper hairline inside it, so the ring is the darkest, sharpest mark in
    // the world whatever its colour reads as in grey; the madder band stays the danger colour
    if (filled) { c.strokeStyle = ink(); c.lineWidth = 16 * u; c.stroke(); c.strokeStyle = madder(); c.lineWidth = 8 * u; c.stroke(); c.strokeStyle = rgba(paper(), 0.85); c.lineWidth = 1.4 * u; c.stroke(); }
    else { c.save(); c.setLineDash([5 * u, 4 * u]); c.strokeStyle = rgba(ink(), 0.7); c.lineWidth = 2.4 * u; c.stroke(); c.restore(); }
  }
  // flakes rising, from the clock: n by the level, each on its own loop
  const n = Math.round(2 + 6 * level); const H = (an.feet - an.top) * 0.95;
  for (let i = 0; i < n; i++) {
    const ph = calm ? (i + 0.5) / n : ((t * (0.32 + 0.1 * level) + i / n + i * 0.137) % 1);
    const fx = an.x + Math.sin(i * 2.4 + 0.7) * w * 0.7 + (calm ? 0 : Math.sin(t * 1.3 + i) * 3 * u); const fy = y - ph * H;
    const al = Math.sin(ph * Math.PI) * (0.55 + 0.45 * level); const sz = (2.4 + level * 1.6) * u; const rot = i * 1.1 + (calm ? 0 : t * 1.5);
    c.save(); c.translate(fx, fy); c.rotate(rot); c.beginPath(); c.moveTo(-sz, -sz * 0.5); c.lineTo(sz * 0.9, -sz * 0.8); c.lineTo(sz * 0.6, sz * 0.7); c.lineTo(-sz * 0.8, sz * 0.4); c.closePath();
    c.fillStyle = rgba(madder(), al); c.fill(); c.strokeStyle = rgba(ink(), al * 0.8); c.lineWidth = 0.9 * u; c.stroke(); c.restore();
  }
  c.restore();
}
/** The radius of a Deathblow's build-up ring: outside the target ring (art-fx.js drawTargetRing), so both read. */
export function buildRadius(kind, scale) { return (kind === 'boss' ? 170 : kind === 'beast' ? 78 : 58) * scale; }

// ------------------------------------------------------------------ statuses
/**
 * An actor's Lantern status marks (drawn after its figure). s: { ward (a colour or null), stun, frozen, chill, burn, bleed,
 * marked, silenced, sapped, hexed, evasion, offBal, trap }; an: its box; gy: its ground line. Returns sparks (an array)
 * for scene.js; animated from the clock only, so they move at an idle fight's slow repaint and keep nothing busy.
 */
export function drawStatusL(c, an, gy, s, u, t, kind, scale, calm = false) {
  const out = [];
  const H = an.feet - an.top; const T = calm ? 0 : t;
  if (s.evasion) { // Smoke Veil: puffs of smoke turning round the legs
    for (let i = 0; i < 6; i++) { const a = T * 0.9 + (i / 6) * TAU; glow(c, an.x + Math.cos(a) * an.w * 0.55, gy - 14 * u - H * 0.12 + Math.sin(a) * 5 * u, (12 + (i % 3) * 3) * u, MAT.smoke, 0.5, true); }
  }
  if (s.ward) bubble(c, an.x, an.cy - 8 * u, an.w * 1.05, H * 0.6, s.ward, 0.9, t, calm);
  if (s.frozen) { // ice grown up the legs to the waist in crystals, a lit facet toward the light, spikes at the feet
    const P = schoolPaint('frost'); const W = an.w * 0.62; const top = gy - H * 0.5;
    const pts = [[-1, 0], [-1.05, -0.35], [-0.78, -0.55], [-0.9, -0.8], [-0.52, -0.72], [-0.38, -1.02], [-0.1, -0.8], [0.12, -0.98], [0.34, -0.7], [0.62, -0.88], [0.7, -0.5], [0.98, -0.62], [1.02, -0.2], [1, 0]];
    c.beginPath(); for (const [px, py] of pts) c.lineTo(an.x + px * W, gy + py * (gy - top)); c.closePath();
    c.fillStyle = rgba(P.body, 0.36); c.fill(); c.strokeStyle = rgba(MAT.ice, 0.9); c.lineWidth = 1.4 * u; c.lineJoin = 'round'; c.stroke();
    c.fillStyle = rgba(MAT.ice, 0.32); c.beginPath(); c.moveTo(an.x + 0.12 * W, gy - 0.98 * (gy - top)); c.lineTo(an.x + 0.62 * W, gy - 0.88 * (gy - top)); c.lineTo(an.x + 0.5 * W, gy - 0.1 * (gy - top)); c.lineTo(an.x + 0.05 * W, gy - 0.3 * (gy - top)); c.closePath(); c.fill(); // the lit facet
    c.strokeStyle = rgba(P.deep, 0.45); c.lineWidth = 1 * u; c.beginPath(); c.moveTo(an.x - 0.38 * W, gy - (gy - top)); c.lineTo(an.x - 0.2 * W, gy); c.moveTo(an.x + 0.34 * W, gy - 0.7 * (gy - top)); c.lineTo(an.x + 0.1 * W, gy); c.stroke(); // facet lines
    for (let i = 0; i < 5; i++) { const x = an.x + (i - 2) * an.w * 0.3; c.fillStyle = rgba(i % 2 ? P.deep : MAT.ice, 0.92); spike(c, x, gy + 1 * u, -Math.PI / 2 + (i - 2) * 0.2, (12 + (i % 2) * 9) * u, 3.2 * u, 0); c.fill(); }
  }
  if (s.chill && !s.frozen) { // rime on the body's edge and slow flakes
    c.fillStyle = rgba(MAT.ice, 0.7);
    for (let i = 0; i < 5; i++) { const a = i * 1.9 + 0.5; spike(c, an.x + Math.cos(a) * an.w * 0.45, an.cy + Math.sin(a) * H * 0.3, a, 6 * u, 1.6 * u, 0.3); c.fill(); }
    for (let i = 0; i < 4; i++) { const ph = calm ? (i + 0.5) / 4 : (T * 0.35 + i / 4) % 1; const x = an.x + Math.sin(i * 2.7 + T * 0.6) * an.w * 0.6; const y = an.top + ph * H; c.fillStyle = rgba(MAT.ice, Math.sin(ph * Math.PI) * 0.85); c.beginPath(); c.arc(x, y, 1.6 * u, 0, TAU); c.fill(); }
  }
  if (s.burn) { // small flames licking up the body, embers now and then
    for (let i = 0; i < 3; i++) {
      const x = an.x + (i - 1) * an.w * 0.3; const y = an.cy + H * (0.12 - i * 0.08) * (i === 1 ? -1 : 1);
      const k = calm ? 1 : 1 + Math.sin(T * (8 + i) + i * 2) * 0.2; const R = 6 * u * k;
      for (const [col, sc] of [[schoolPaint('fire').deep, 1.2], [MAT.ember, 0.9], [MAT.flame, 0.55]]) {
        c.fillStyle = rgba(col, 0.85); c.beginPath(); c.moveTo(x - R * sc, y); c.quadraticCurveTo(x - R * sc * 0.6, y - R * sc * 1.6, x + (calm ? 0 : Math.sin(T * 6 + i) * 2 * u), y - R * sc * 2.8); c.quadraticCurveTo(x + R * sc * 0.6, y - R * sc * 1.6, x + R * sc, y); c.closePath(); c.fill();
      }
    }
    if (!calm) for (let i = 0; i < 2; i++) { const ph = (T * 0.9 + i * 0.5) % 1; light(c, an.x + Math.sin(i * 3 + T) * an.w * 0.3, an.cy - ph * H * 0.6, 4 * u, MAT.flame, Math.sin(ph * Math.PI) * 0.8); } // embers from the clock (no records: nothing busy)
  }
  if (s.bleed) { // drops of old blood falling from the body (never red: style guide 7.7)
    for (let i = 0; i < 3; i++) { const ph = calm ? 0.4 : (T * 0.7 + i / 3) % 1; const x = an.x + (i - 1) * an.w * 0.22 + 4 * u; const y = an.cy + ph * H * 0.45; c.fillStyle = rgba(MAT.oldBlood, (1 - ph) * 0.95); c.beginPath(); c.ellipse(x, y, 1.6 * u, 2.6 * u, 0, 0, TAU); c.fill(); }
  }
  if (s.marked) { // the hunter's mark on the chest: a small lantern reticle with an ink edge
    const x = an.x; const y = an.cy - H * 0.12; const R = 9 * u; const rot = calm ? 0 : T * 0.6;
    c.save(); c.translate(x, y); c.rotate(rot);
    c.strokeStyle = rgba(ink(), 0.75); c.lineWidth = 3.4 * u; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke();
    c.strokeStyle = lantern(); c.lineWidth = 1.8 * u; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke();
    c.fillStyle = lantern(); for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.fillRect(-0.9 * u, -R - 5 * u, 1.8 * u, 6 * u); }
    c.restore();
  }
  if (s.silenced) { // a hush: a paper disc by the head with an ink stroke through it, a thin periwinkle ring
    const x = an.x + an.w * 0.55; const y = an.top + 12 * u; const R = 6 * u;
    c.fillStyle = rgba(paper(), 0.92); c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill(); c.strokeStyle = rgba(ink(), 0.9); c.lineWidth = 1.4 * u; c.stroke();
    c.beginPath(); c.moveTo(x - R * 0.7, y + R * 0.7); c.lineTo(x + R * 0.7, y - R * 0.7); c.lineWidth = 2 * u; c.stroke();
    ringAt(c, an.x, an.top + 16 * u, an.w * 0.5, 1.4 * u, schoolPaint('arcane').body, 0.6, false);
  }
  if (s.stun) { // three small lantern stars circling the head, an ink edge each
    for (let i = 0; i < 3; i++) { const a = T * 3.2 + i * 2.1; const x = an.x + Math.cos(a) * 16 * u; const y = an.top - 2 * u + Math.sin(a) * 4 * u; star(c, x, y, 4, 4.4 * u, 1.6 * u, a); c.fillStyle = lantern(); c.fill(); c.strokeStyle = rgba(ink(), 0.8); c.lineWidth = 0.9 * u; c.stroke(); }
  }
  if (s.sapped) { // Z letters in paper with an ink edge, drifting up
    c.save(); c.textAlign = 'center'; c.lineJoin = 'round';
    for (let i = 0; i < 3; i++) { const k = calm ? (i + 0.5) / 3 : (T * 0.5 + i / 3) % 1; c.globalAlpha = Math.sin(k * Math.PI) * 0.95; c.font = `700 ${(11 + 7 * k) * u}px Georgia, serif`; const x = an.x + (10 + 16 * k) * u; const y = an.top + 6 * u - 34 * k * u; c.strokeStyle = rgba(ink(), 0.9); c.lineWidth = 3 * u; c.strokeText('Z', x, y); c.fillStyle = paper(); c.fillText('Z', x, y); }
    c.restore();
  }
  if (s.hexed) { // a periwinkle chain turning at the feet (the Mage's arcane; violet is the Dimming's)
    const P = schoolPaint('arcane'); c.save(); c.setLineDash([5 * u, 4 * u]); c.lineDashOffset = calm ? 0 : -T * 16 * u; ringAt(c, an.x, gy, an.w * 0.95, 2.6 * u, P.body, 0.85, true); c.restore();
  }
  if (s.offBal) { // the off-balance window (style guide 2.5: lantern): a broken lantern ring turning, flat
    const w = (kind === 'boss' ? 150 : kind === 'beast' ? 62 : 46) * scale / (kind === 'boss' ? 1 : 1.25) * 1.25;
    const col = token('--tele-window') || '#eeb244'; const rot = calm ? 0 : T * 0.8;
    c.save(); c.lineCap = 'round';
    for (let i = 0; i < 8; i++) { const a0 = rot + (i / 8) * TAU; c.beginPath(); c.ellipse(an.x, gy + 2 * u, w, 15 * u, 0, a0, a0 + (TAU / 8) * 0.6); c.strokeStyle = rgba(ink(), 0.6); c.lineWidth = 6 * u; c.stroke(); c.strokeStyle = col; c.lineWidth = 3.6 * u; c.stroke(); }
    c.restore();
  }
  if (s.trap) drawTrap(c, an.x - an.w * 0.9, gy + 4 * u, u * 0.9, 0, 0.95);
  return out;
}

// ------------------------------------------------------------------ floats
/** The canvas font of a Lantern float (scene.js measures with the same). */
export const lfloatFont = (f) => `${f.small ? 700 : 800} ${f.size}px "Trebuchet MS", "Segoe UI", system-ui, "Liberation Sans", sans-serif`;
/**
 * A Lantern float: a number or word in its paint with an ink edge (no black, no glow); a crit sits on a flat starburst
 * (ink, then lantern) that slams in with it; a miss or dodge carries a short swoosh. f: { text, size, color, crit, small,
 * word, miss, danger }; (x, y) its centre, sc its scale, a its opacity, age its seconds.
 */
export function drawLFloat(c, f, x, y, sc, a, u, age = 1) {
  c.save(); c.globalAlpha = a; c.translate(x, y); c.scale(sc, sc);
  c.font = lfloatFont(f); c.textAlign = 'center'; c.textBaseline = 'middle';
  if (f.crit && !f.word) {
    const w = c.measureText(f.text).width; const R = Math.max(w * 0.5, f.size * 0.78); const rot = (f.rot || 0) + Math.min(age, 0.3) * 0.6;
    star(c, 0, 0, 10, R, R * 0.66, rot); c.fillStyle = rgba(ink(), 0.88); c.fill();
    star(c, 0, 0, 10, R * 0.86, R * 0.58, rot); c.fillStyle = rgba(f.burst || lantern(), 0.9); c.fill();
  }
  if (f.miss) { c.strokeStyle = rgba(f.color, 0.7); c.lineWidth = 2 * u; c.lineCap = 'round'; c.beginPath(); c.arc(-f.size * 0.2, f.size * 0.9, f.size * 1.6, -Math.PI * 0.78, -Math.PI * 0.42); c.stroke(); }
  c.lineWidth = Math.max(2, f.size * (f.crit ? 0.24 : 0.18)); c.lineJoin = 'round'; c.strokeStyle = rgba(ink(), f.crit && !f.word ? 1 : 0.92); // an ink edge, never black
  c.strokeText(f.text, 0, 0); c.fillStyle = f.crit && !f.word && !f.danger ? (f.critCol || paper()) : f.color; c.fillText(f.text, 0, 0);
  c.restore();
}

// ------------------------------------------------------------------ screen transitions
/**
 * A transition over the whole frame at progress k (A5): 'iris' an ink vignette closing on (x, y) and opening again; 'wash'
 * an umber wash sweeping across; 'dark' the frame going to ink and a lamp bloom opening it at (x, y); 'bloom' a lantern
 * bloom at (x, y) fading; 'fade' (reduced motion) a short dim and back. W, H: the frame.
 */
export function drawLTransition(c, tr, k, W, H, u) {
  const inkC = ink(); const D = Math.hypot(W, H);
  const env = k < 0.5 ? ease.inOut(k * 2) : 1 - ease.inOut((k - 0.5) * 2);
  if (tr.kind === 'fade') { c.fillStyle = rgba(inkC, 0.55 * env); c.fillRect(0, 0, W, H); return; }
  if (tr.kind === 'pulse') { // the frame's edge dims for a moment (a Deathblow lands): an ink vignette in and out
    const p = k < 0.25 ? ease.out(k / 0.25) : 1 - ease.inOut((k - 0.25) / 0.75);
    const g = c.createRadialGradient(tr.x, tr.y, D * 0.18, tr.x, tr.y, D * 0.62);
    g.addColorStop(0, rgba(inkC, 0)); g.addColorStop(1, rgba(inkC, 0.62 * p)); c.fillStyle = g; c.fillRect(0, 0, W, H); return;
  }
  if (tr.kind === 'bloom') { light(c, tr.x, tr.y, D * 0.42 * (0.6 + 0.4 * k), lantern(), 0.5 * (1 - k)); return; }
  if (tr.kind === 'wash') {
    // a soft-edged band of umber ink moving left to right; behind it the new screen is already there
    const x = lerp(-W * 0.6, W * 1.6, ease.inOut(k)); const g = c.createLinearGradient(x - W * 0.55, 0, x + W * 0.2, 0);
    g.addColorStop(0, rgba(inkC, 0)); g.addColorStop(0.55, rgba(inkC, 0.92)); g.addColorStop(0.8, rgba(umber(), 0.92)); g.addColorStop(1, rgba(inkC, 0));
    c.fillStyle = g; c.fillRect(0, 0, W, H); return;
  }
  // iris and dark: a hole of radius R round (x, y) in an ink field
  const dark = tr.kind === 'dark';
  const R = dark ? (k < 0.45 ? lerp(D, 0, ease.in(k / 0.45)) : lerp(0, D, ease.out((k - 0.45) / 0.55))) : lerp(D * 0.9, D * 0.08, env);
  const g = c.createRadialGradient(tr.x, tr.y, Math.max(0, R * 0.55), tr.x, tr.y, Math.max(1, R));
  g.addColorStop(0, rgba(inkC, 0)); g.addColorStop(1, rgba(inkC, 0.96));
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (R < 2) { c.fillStyle = rgba(inkC, 0.96); c.fillRect(0, 0, W, H); }
  if (dark && k > 0.45) light(c, tr.x, tr.y, D * 0.3 * ease.out((k - 0.45) / 0.55), lantern(), 0.4 * (1 - (k - 0.45) / 0.55));
}
/** The travel streaks (A5): dust lines along the road while the world scrolls, from the clock and the scroll (no records). */
export function drawTravelStreaks(c, W, gy, scroll, speed, u, t) {
  const k = clamp(Math.abs(speed) / (260 * u), 0, 1); if (k < 0.05) return;
  const rnd = prng(17); c.save(); c.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const y = gy + (rnd() * 70 - 6) * u; const sp = 0.6 + rnd() * 0.9; const L = (30 + rnd() * 70) * u * k;
    const x = (((rnd() * W * 1.4 - scroll * sp * 1.1) % (W * 1.4)) + W * 1.4) % (W * 1.4) - W * 0.2;
    c.strokeStyle = rgba(paper(), 0.16 * k * (0.5 + rnd() * 0.5)); c.lineWidth = (1 + rnd() * 1.6) * u;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + L, y + 0.5 * u); c.stroke();
  }
  c.restore();
}
