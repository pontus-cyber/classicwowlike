// Lantern Gouache scenes (art overhaul stage A3, docs/specs/art-overhaul.md 3; docs/art/style-guide.md 2.3, 3, 5, 8, 12,
// draft; D120, D184). Every place a demo player sees, painted in code under ?art=lantern: zone 1 and zone 2 outdoors
// (Amberfold Downs, Greywater Fens), their dungeon interiors and boss rooms (the Harrow Cellars, the Sunken Weir), the zone
// hubs (Millbrook Rest, Stilt Haven), the Bellwrights' muster yard (title, class select, start camp) and the road's end
// (the demo-end screen). A place is built once per size into the layer shape art-world.js uses (a still sky, strips that
// scroll at their own speed), with the place's key light (style guide 2.3) and its ambient motion (grass and reeds in the
// wind, water glints, drifting haze, birds, smoke, flicker, motes), which reduced motion holds still.
//
// An art module (rule U6): it imports only util.js and theme.js, reads no game state, keeps no state but its caches.
//   SCENES                                   the places: key light, paint, mote kind (scene.js reads the key)
//   buildScene(place, W, H, opts)            the backdrop of a place, or null for a place it does not paint
//   drawSceneBack(ctx, bd, scroll, t, alpha) the sky, the still layers and the clouds; when the scroll has not moved since
//                                            the last paint, the still layers are one cached picture (R9; A0 known issue 1)
//   drawSceneFront(ctx, bd, scroll, t, alpha, calm)    the foreground, its clumps swaying in the wind
//   drawSceneAmbient(ctx, bd, scroll, t, front, calm)  haze, glints, birds, sway, motes (front: the motes before the actors)
//   drawPiece(ctx, kind, x, gy, u, t, o)     a Lantern set piece standing on the ground line (PIECE_KINDS); cached sprites
//   releaseScene(bd)                         drop a backdrop's cached picture (it is off screen)
// Paint: the style guide's tokens (--lg-*) through theme.js token(); scene paints that are not palette roles are written
// here as the actor paints are in art-figures.js. Red is danger's alone: no madder here; no Dimming violet.
import { prng, mix, shade, rgba, clamp } from './util.js';
import { token } from './theme.js';

const TAU = Math.PI * 2;
/** The feet line in viewport heights (art-world.js GROUND_Y; scene.js passes its own as opts.groundY). */
const GROUND = 0.785;

/** The style guide's paints (2.1), read from tokens.css when a scene is built; the hex is the token's value as a fallback. */
function LG() {
  const t = (n, d) => token(n) || d;
  return {
    dusk: t('--lg-dusk', '#27313b'), fen: t('--lg-fen', '#5d7a5a'), moss: t('--lg-moss', '#8a9a5b'), ochre: t('--lg-ochre', '#d9a441'),
    lantern: t('--lg-lantern', '#f2c56b'), paper: t('--lg-paper', '#f1e3c0'), umber: t('--lg-umber', '#3d2c20'), ink: t('--lg-ink', '#2b2118'), water: t('--lg-water', '#4f8a8b'),
  };
}

// ================================================================== places
// key: the place's one key light (style guide 2.3, 3.1): x in viewport widths (scene.js keyLight: the side of an actor
// that faces it is lit), lit and shadow colours for the figures; y (viewport heights) where a lamp hangs indoors.
// motes: the ambient particles (drawn here, not by scene.js). fixed: the place does not scroll (its layers are screen-fixed).
export const SCENES = {
  farmland: { name: 'Amberfold Downs', key: { x: 0.86, lit: '#f6d48a', shade: '#3a2638' }, motes: 'fluff' },
  wetlands: { name: 'Greywater Fens', key: { x: 0.12, lit: '#efdca6', shade: '#2e2a3c' }, motes: 'midges' },
  select: { name: 'The muster yard (class select)', key: { x: 0.6, lit: '#f6c47a', shade: '#241a2c', fire: true }, motes: 'embers', fixed: true },
  camp: { name: 'The muster yard (start camp)', key: { x: 0.245, lit: '#f6c47a', shade: '#241a2c', fire: true }, motes: 'embers', fixed: true },
  'hub-farmland': { name: 'Millbrook Rest', key: { x: 0.86, lit: '#f6d48a', shade: '#3a2638' }, motes: 'fluff' },
  'hub-wetlands': { name: 'Stilt Haven', key: { x: 0.12, lit: '#efdca6', shade: '#2e2a3c' }, motes: 'fireflies' },
  cellars: { name: 'The Harrow Cellars', key: { x: 0.45, y: 0.3, lit: '#f4c77c', shade: '#2a1c26' }, motes: 'dust', fixed: true, interior: true },
  'cellars-boss': { name: 'The Harrow Cellars, the strongroom', key: { x: 0.6, y: 0.52, lit: '#f6be72', shade: '#2a1a22' }, motes: 'embers', fixed: true, interior: true },
  weir: { name: 'The Sunken Weir', key: { x: 0.45, y: 0.3, lit: '#f0d08c', shade: '#1c2830' }, motes: 'drips', fixed: true, interior: true },
  'weir-boss': { name: 'The Sunken Weir, the lock chamber', key: { x: 0.52, y: 0.34, lit: '#f0cc84', shade: '#1a2630' }, motes: 'drips', fixed: true, interior: true },
  roadsend: { name: 'The road beyond the fens (demo end)', key: { x: 0.8, lit: '#f6cf8e', shade: '#2e2238' }, motes: 'fluff', fixed: true },
};

// ================================================================== helpers
const vgrad = (ctx, y0, y1, stops) => { const g = ctx.createLinearGradient(0, y0, 0, y1); stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c)); return g; };
const hgrad = (ctx, x0, x1, stops) => { const g = ctx.createLinearGradient(x0, 0, x1, 0); stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c)); return g; };
const canvas = (w, h) => { const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.ceil(w)); cv.height = Math.max(1, Math.ceil(h)); return cv; };
/** Draw at x and at x +- W so that strips tile seamlessly. */
const wrap = (W, x, r, fn) => { fn(x); if (x - r < 0) fn(x + W); if (x + r > W) fn(x - W); };

/** A random periodic function on [0, 1): n sines of integer frequency (a ridge that tiles). */
function periodic(rnd, n, k0 = 1) {
  const terms = [];
  for (let i = 0; i < n; i++) terms.push({ k: k0 + Math.floor(rnd() * (3 + i * 3)), a: (1 / (i + 1)) * (0.5 + rnd()), p: rnd() * TAU });
  const norm = terms.reduce((a, t) => a + t.a, 0);
  return (x) => terms.reduce((a, t) => a + t.a * Math.sin(t.k * TAU * x + t.p), 0) / norm;
}
/** Points of a ridge over a strip: y = base - amp * (0.5 + 0.5 f(x / SW)), every step px, a little hand wobble. */
function ridge(SW, base, amp, f, rnd, step = 8, wob = 1.2) {
  const pts = []; for (let x = 0; x <= SW + step; x += step) pts.push([Math.min(x, SW), base - amp * (0.5 + 0.5 * f(Math.min(x, SW) / SW)) + (rnd() - 0.5) * wob]);
  pts[pts.length - 1][1] = pts[0][1]; // the strip tiles
  return pts;
}
function ridgePath(ctx, pts, bottom) { ctx.beginPath(); ctx.moveTo(pts[0][0], bottom); for (const [x, y] of pts) ctx.lineTo(x, y); ctx.lineTo(pts[pts.length - 1][0], bottom); ctx.closePath(); }
const ridgeAt = (pts, x) => { const step = pts[1][0] - pts[0][0]; const i = clamp(Math.floor(x / step), 0, pts.length - 2); const k = (x - pts[i][0]) / step; return pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k; };

/** A hand-cut closed outline round (x, y): an ellipse whose radius wobbles (the gouache edge; no ink line). */
function cutBlob(ctx, x, y, rx, ry, rnd, jit = 0.12, n = 11, rot = 0) {
  const r0 = []; for (let i = 0; i < n; i++) r0.push(1 + (rnd() - 0.5) * 2 * jit);
  const c = Math.cos(rot); const s = Math.sin(rot);
  const P = (a, k) => { const px = Math.cos(a) * rx * k; const py = Math.sin(a) * ry * k; return [x + px * c - py * s, y + px * s + py * c]; };
  let [mx, my] = P(0, r0[0]); ctx.moveTo(mx, my);
  for (let i = 1; i <= n; i++) {
    const a0 = ((i - 0.5) / n) * TAU; const a1 = (i / n) * TAU; const k = r0[i % n]; const km = ((r0[i - 1] + k) / 2) * 1.04;
    const [cx, cy] = P(a0, km); [mx, my] = P(a1, k); ctx.quadraticCurveTo(cx, cy, mx, my);
  }
  ctx.closePath();
}
/** A hand-cut polygon: the corners wobble by jit px (a stone, a plank, a wall). */
function cutPoly(ctx, pts, rnd, jit = 1) { ctx.beginPath(); pts.forEach(([x, y], i) => { const X = x + (rnd() - 0.5) * jit; const Y = y + (rnd() - 0.5) * jit; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }); ctx.closePath(); }
/** Short opaque brush strokes along a ridge (pts), on its lit side: the dry-brush edge of a painted hill. */
function dryRidge(ctx, pts, color, rnd, w, alpha, every = 2, dy0 = 1.5) {
  ctx.save(); ctx.lineCap = 'round';
  for (let i = 0; i < pts.length - 1; i += every) {
    const [x, y] = pts[i]; const [x2, y2] = pts[Math.min(pts.length - 1, i + every)];
    ctx.strokeStyle = rgba(color, alpha * (0.55 + rnd() * 0.6)); ctx.lineWidth = w * (0.5 + rnd());
    const dy = dy0 + rnd() * w * 0.8;
    ctx.beginPath(); ctx.moveTo(x, y + dy); ctx.lineTo(x2 + (rnd() - 0.5) * 4, y2 + dy + (rnd() - 0.5) * 2); ctx.stroke();
  }
  ctx.restore();
}
/** Gouache strokes inside the current clip: long, fairly opaque, few. */
function strokes(ctx, rnd, x0, y0, w, hgt, colors, count, len, alpha, width, tilt = 0.25, a0 = 0) {
  ctx.save(); ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const x = x0 + rnd() * w; const y = y0 + rnd() * hgt; const a = a0 + (rnd() - 0.5) * tilt; const l = len * (0.5 + rnd());
    ctx.strokeStyle = rgba(colors[Math.floor(rnd() * colors.length)], alpha * (0.5 + rnd() * 0.8)); ctx.lineWidth = width * (0.6 + rnd() * 0.8);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5 + (rnd() - 0.5) * width, x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
  }
  ctx.restore();
}
/** A soft band of colour from y0 (clear) down to y1 (alpha a). */
function band(ctx, x0, w, y0, y1, color, a, mid = 0.7) {
  const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, rgba(color, 0)); g.addColorStop(mid, rgba(color, a * 0.8)); g.addColorStop(1, rgba(color, a));
  ctx.fillStyle = g; ctx.fillRect(x0, y0, w, y1 - y0);
}
/** A soft radial glow (a light's halo, a pool of light; ry: a flattened pool on a floor). */
function glow(ctx, x, y, r, color, a, ry = r, mid = 0.35) {
  ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / r);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, rgba(color, a)); g.addColorStop(mid, rgba(color, a * 0.45)); g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.restore();
}
/** Gouache grain over a box: short strokes of paper and ink at a few per cent (style guide 5.2). */
function grain(ctx, rnd, x0, y0, w, h, n, a = 0.05, len = 6) {
  ctx.save(); ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = x0 + rnd() * w; const y = y0 + rnd() * h; const an = (rnd() - 0.5) * 0.5; const l = len * (0.4 + rnd());
    ctx.strokeStyle = i % 2 ? `rgba(255,240,210,${a})` : `rgba(30,20,14,${a * 1.1})`; ctx.lineWidth = 0.8 + rnd() * 1.4;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(an) * l, y + Math.sin(an) * l); ctx.stroke();
  }
  ctx.restore();
}
/** A shape (built by path()) in three values toward a light at side (+1 right, -1 left): base, a lit band and an edge band. */
function lit3(ctx, path, x0, x1, base, light, sh, side, litW = 0.32, edgeW = 0.3) {
  const g = ctx.createLinearGradient(side > 0 ? x0 : x1, 0, side > 0 ? x1 : x0, 0);
  const edge = mix(shade(base, -0.28), sh, 0.3); const lit = mix(shade(base, 0.14), light, 0.42);
  g.addColorStop(0, edge); g.addColorStop(edgeW, base); g.addColorStop(1 - litW, base); g.addColorStop(Math.min(1, 1 - litW + 0.12), lit); g.addColorStop(1, lit);
  path(); ctx.fillStyle = g; ctx.fill();
}

// ------------------------------------------------------------------ trees, plants, small pieces (painted into layers)
/** A painted broadleaf: canopy of hand-cut blobs in the shade value, a lit mass toward the light, a few lit dabs. */
function oakL(ctx, x, y, s, c, rnd, side) {
  ctx.fillStyle = c.trunk;
  ctx.beginPath(); ctx.moveTo(x - 5 * s, y); ctx.quadraticCurveTo(x - 2 * s, y - 28 * s, x - 3 * s, y - 50 * s); ctx.lineTo(x + 4 * s, y - 50 * s); ctx.quadraticCurveTo(x + 2 * s, y - 26 * s, x + 6 * s, y); ctx.fill();
  const blobs = []; const n = 5 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rnd() * 0.6; blobs.push([x + Math.cos(a) * 20 * s, y - 72 * s + Math.sin(a) * 13 * s, (20 + rnd() * 10) * s]); }
  blobs.push([x, y - 78 * s, 26 * s]);
  ctx.beginPath(); for (const [bx, by, r] of blobs) cutBlob(ctx, bx, by, r, r * 0.86, rnd, 0.1, 9);
  ctx.fillStyle = shade(c.leaf, -0.22); ctx.fill();
  ctx.save(); ctx.clip();
  ctx.beginPath(); for (const [bx, by, r] of blobs) cutBlob(ctx, bx + side * r * 0.32, by - r * 0.28, r * 0.78, r * 0.66, rnd, 0.14, 9);
  ctx.fillStyle = c.leaf; ctx.fill();
  for (let i = 0; i < 4; i++) { const [bx, by, r] = blobs[Math.floor(rnd() * blobs.length)]; ctx.beginPath(); cutBlob(ctx, bx + side * r * (0.35 + rnd() * 0.3), by - r * (0.35 + rnd() * 0.3), r * 0.34, r * 0.14, rnd, 0.25, 7, -side * 0.35); ctx.fillStyle = rgba(mix(c.leaf, c.light, 0.4), 0.65); ctx.fill(); }
  ctx.restore();
}
/** A tall poplar or alder: a narrow hand-cut flame of leaves, lit down its key side. */
function poplarL(ctx, x, y, s, c, rnd, side) {
  ctx.fillStyle = c.trunk; ctx.fillRect(x - 2 * s, y - 16 * s, 4 * s, 16 * s);
  const h = (70 + rnd() * 30) * s; const w = (12 + rnd() * 5) * s;
  ctx.beginPath(); cutBlob(ctx, x, y - 14 * s - h * 0.5, w, h * 0.5, rnd, 0.08, 12);
  ctx.fillStyle = shade(c.leaf, -0.2); ctx.fill();
  ctx.save(); ctx.clip(); ctx.beginPath(); cutBlob(ctx, x + side * w * 0.45, y - 14 * s - h * 0.55, w * 0.7, h * 0.44, rnd, 0.1, 10); ctx.fillStyle = mix(c.leaf, c.light, 0.22); ctx.fill(); ctx.restore();
}
/** A hedgerow: a line of small leaf dabs along a curve from (x0, y0) to (x1, y1), with a lit top. */
function hedge(ctx, x0, y0, x1, y1, s, c, rnd, side) {
  const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / (6 * s)));
  ctx.beginPath();
  for (let i = 0; i <= n; i++) { const k = i / n; cutBlob(ctx, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k - 2 * s, (3.2 + rnd() * 2.5) * s, (2.6 + rnd() * 1.6) * s, rnd, 0.2, 7); }
  ctx.fillStyle = shade(c.leaf, -0.28); ctx.fill();
  ctx.beginPath();
  for (let i = 0; i <= n; i += 2) { const k = i / n; cutBlob(ctx, x0 + (x1 - x0) * k + side * 1.4 * s, y0 + (y1 - y0) * k - 4 * s, (2 + rnd()) * s, 1.3 * s, rnd, 0.25, 6); }
  ctx.fillStyle = rgba(mix(c.leaf, c.light, 0.35), 0.8); ctx.fill();
}
/** A fen willow: a low dome with long hanging strands, lit on the key side. */
function willowL(ctx, x, y, s, c, rnd, side) {
  ctx.fillStyle = c.trunk;
  ctx.beginPath(); ctx.moveTo(x - 6 * s, y); ctx.quadraticCurveTo(x - 1 * s, y - 34 * s, x - 7 * s, y - 62 * s); ctx.lineTo(x + 5 * s, y - 62 * s); ctx.quadraticCurveTo(x + 3 * s, y - 30 * s, x + 8 * s, y); ctx.fill();
  const w = (38 + rnd() * 14) * s; const top = y - (92 + rnd() * 16) * s; const hem = y - (14 + rnd() * 10) * s;
  ctx.beginPath(); cutBlob(ctx, x, top + 22 * s, w, 26 * s, rnd, 0.08, 10);
  ctx.fillStyle = shade(c.leaf, -0.18); ctx.fill();
  ctx.lineCap = 'round';
  for (let i = 0; i < 22; i++) {
    const sx = x - w + (i + 0.5) * (2 * w / 22); const len = (hem - top) * (0.55 + rnd() * 0.45) * (1 - Math.abs(sx - x) / (w * 1.6));
    const lit = (sx - x) * side > w * 0.15;
    ctx.strokeStyle = lit ? mix(c.leaf, c.light, 0.2) : i % 2 ? shade(c.leaf, -0.2) : shade(c.leaf, -0.32);
    ctx.lineWidth = (4 + rnd() * 3) * s;
    ctx.beginPath(); ctx.moveTo(sx, top + 26 * s); ctx.quadraticCurveTo(sx + (rnd() - 0.5) * 4 * s, top + 26 * s + len * 0.6, sx + (rnd() - 0.5) * 6 * s, top + 26 * s + len); ctx.stroke();
  }
  ctx.beginPath(); cutBlob(ctx, x + side * w * 0.3, top + 14 * s, w * 0.55, 13 * s, rnd, 0.12, 9);
  ctx.fillStyle = rgba(mix(c.leaf, c.light, 0.35), 0.8); ctx.fill();
}
/** A dead fen tree: a bent trunk and a few bare limbs in one dark value, a lit edge on the key side. */
function snagL(ctx, x, y, s, col, lightCol, rnd, side) {
  ctx.strokeStyle = col; ctx.lineCap = 'round';
  const limb = (bx, by, a, len, w, d) => {
    const ex = bx + Math.cos(a) * len; const ey = by + Math.sin(a) * len;
    ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + Math.cos(a + 0.35) * len * 0.5, by + Math.sin(a + 0.35) * len * 0.5, ex, ey); ctx.stroke();
    if (d > 0) for (let i = 0; i < 2; i++) limb(ex, ey, a + (rnd() - 0.5) * 1.4, len * (0.55 + rnd() * 0.2), w * 0.6, d - 1);
  };
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - 7 * s, y); ctx.quadraticCurveTo(x - 3 * s, y - 24 * s, x - 2 * s, y - 46 * s); ctx.lineTo(x + 3 * s, y - 46 * s); ctx.quadraticCurveTo(x + 4 * s, y - 20 * s, x + 8 * s, y); ctx.fill();
  limb(x, y - 44 * s, -Math.PI / 2 + (rnd() - 0.5) * 0.5, 26 * s, 5 * s, 3);
  ctx.strokeStyle = rgba(lightCol, 0.35); ctx.lineWidth = 1.6 * s; ctx.beginPath(); ctx.moveTo(x + side * 3 * s, y - 2 * s); ctx.quadraticCurveTo(x + side * 2 * s, y - 24 * s, x + side * 1.2 * s, y - 44 * s); ctx.stroke();
}
/** Reeds and bulrushes in two values with a few seed heads. */
function reedsL(ctx, x, y, s, c, rnd, n = 11, hmax = 74) {
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const bx = x + (rnd() - 0.5) * 30 * s; const hgt = (30 + rnd() * (hmax - 30)) * s; const lean = (rnd() - 0.4) * 12 * s;
    ctx.strokeStyle = i % 3 ? shade(c.reed || c.near, 0.12) : mix(c.reed || c.near, c.light, 0.32); ctx.lineWidth = 2.4 * s;
    ctx.beginPath(); ctx.moveTo(bx, y); ctx.quadraticCurveTo(bx + lean * 0.3, y - hgt * 0.6, bx + lean, y - hgt); ctx.stroke();
    if (rnd() < 0.35) { ctx.fillStyle = c.trunk; ctx.beginPath(); ctx.ellipse(bx + lean * 0.92, y - hgt * 0.9, 2.6 * s, 7.5 * s, lean / hgt, 0, TAU); ctx.fill(); }
  }
}
/** A boundary stone, leaning a little, with a ribbon tied round it (the Downs' farmers do, docs/lore/world.md 4). */
function boundaryStone(ctx, x, y, s, c, rnd, side, ribbon = true) {
  const lean = (rnd() - 0.5) * 0.12; const h = (26 + rnd() * 10) * s; const w = (9 + rnd() * 3) * s;
  ctx.save(); ctx.translate(x, y); ctx.rotate(lean);
  const path = () => { ctx.beginPath(); ctx.moveTo(-w, 2 * s); ctx.lineTo(-w * 0.9, -h * 0.7); ctx.quadraticCurveTo(-w * 0.6, -h, 0, -h * 1.02); ctx.quadraticCurveTo(w * 0.7, -h, w * 0.92, -h * 0.66); ctx.lineTo(w, 2 * s); ctx.closePath(); };
  lit3(ctx, path, -w, w, c.stone, c.light, c.shade, side, 0.34, 0.32);
  ctx.fillStyle = rgba(mix(c.leaf, '#2b2118', 0.4), 0.55); ctx.beginPath(); cutBlob(ctx, -w * 0.3, -2 * s, w * 0.8, 4 * s, rnd, 0.3, 8); ctx.fill(); // moss at the foot
  if (ribbon) { ctx.strokeStyle = c.ribbon; ctx.lineWidth = 2.2 * s; ctx.beginPath(); ctx.moveTo(-w * 0.95, -h * 0.55); ctx.quadraticCurveTo(0, -h * 0.48, w * 0.95, -h * 0.58); ctx.stroke(); ctx.beginPath(); ctx.moveTo(w * 0.9, -h * 0.58); ctx.quadraticCurveTo(w * 1.5, -h * 0.45, w * 1.3, -h * 0.25); ctx.stroke(); }
  ctx.restore();
}
/** A field fence in umber: posts and two rails with a lit top edge. */
function fenceL(ctx, x, y, s, c, len) {
  ctx.fillStyle = c.trunk; ctx.strokeStyle = c.trunk; ctx.lineWidth = 3.4 * s; ctx.lineCap = 'round';
  for (let i = 0; i <= len; i++) ctx.fillRect(x + i * 26 * s - 2 * s, y - 24 * s, 4.5 * s, 24 * s);
  ctx.beginPath(); ctx.moveTo(x, y - 18 * s); ctx.lineTo(x + len * 26 * s, y - 16 * s); ctx.moveTo(x, y - 9 * s); ctx.lineTo(x + len * 26 * s, y - 10 * s); ctx.stroke();
  ctx.strokeStyle = rgba(c.light, 0.35); ctx.lineWidth = 1.1 * s;
  ctx.beginPath(); ctx.moveTo(x, y - 19.5 * s); ctx.lineTo(x + len * 26 * s, y - 17.5 * s); ctx.stroke();
}
/** A stook or a round haystack of two values with straw strokes. */
function hayL(ctx, x, y, s, c, rnd, side) {
  ctx.beginPath(); ctx.moveTo(x - 22 * s, y); ctx.quadraticCurveTo(x - 21 * s, y - 32 * s, x, y - 35 * s); ctx.quadraticCurveTo(x + 21 * s, y - 32 * s, x + 22 * s, y); ctx.closePath();
  ctx.fillStyle = shade(c.straw, -0.22); ctx.fill();
  ctx.save(); ctx.clip(); ctx.beginPath(); cutBlob(ctx, x + side * 9 * s, y - 22 * s, 18 * s, 22 * s, rnd, 0.1, 9); ctx.fillStyle = mix(c.straw, c.light, 0.3); ctx.fill();
  strokes(ctx, rnd, x - 20 * s, y - 34 * s, 40 * s, 34 * s, [shade(c.straw, -0.4), shade(c.straw, 0.3)], 16, 10 * s, 0.4, 1.2 * s, 2.6, -1.2); ctx.restore();
}
/** A small far building: walls in two values toward the light, a pitched roof, a lit window. */
function farmhouse(ctx, x, y, s, c, rnd, side, win = true) {
  const w = (16 + rnd() * 8) * s; const h = (9 + rnd() * 4) * s;
  ctx.fillStyle = shade(c.wall, -0.18); ctx.fillRect(x - w / 2, y - h, w, h);
  ctx.fillStyle = mix(c.wall, c.light, 0.25); ctx.fillRect(side > 0 ? x : x - w / 2, y - h, w / 2, h);
  ctx.fillStyle = c.roof; ctx.beginPath(); ctx.moveTo(x - w / 2 - 2 * s, y - h); ctx.lineTo(x - w * 0.1, y - h - 9 * s); ctx.lineTo(x + w / 2 + 2 * s, y - h); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba(c.light, 0.35); ctx.beginPath(); ctx.moveTo(x - w * 0.1, y - h - 9 * s); ctx.lineTo(side > 0 ? x + w / 2 + 2 * s : x - w / 2 - 2 * s, y - h); ctx.lineTo(x - w * 0.1, y - h); ctx.closePath(); ctx.fill();
  if (win) { ctx.fillStyle = '#f2c56b'; ctx.fillRect(x + side * w * 0.18 - 1.5 * s, y - h * 0.65, 3 * s, 3 * s); }
}
/** A windmill (far): tower, cap and four sails (sails turn in the ambient pass when sails is false). */
function windmillFar(ctx, x, y, s, c, sails = true) {
  ctx.fillStyle = c.col; ctx.beginPath(); ctx.moveTo(x - 6 * s, y); ctx.lineTo(x - 3.4 * s, y - 26 * s); ctx.lineTo(x + 3.4 * s, y - 26 * s); ctx.lineTo(x + 6 * s, y); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 4.5 * s, y - 26 * s); ctx.lineTo(x, y - 31 * s); ctx.lineTo(x + 4.5 * s, y - 26 * s); ctx.fill();
  if (sails) { ctx.strokeStyle = c.col; ctx.lineWidth = 1.4 * s; ctx.beginPath(); for (let i = 0; i < 4; i++) { const a = 0.5 + i * Math.PI / 2; ctx.moveTo(x, y - 27 * s); ctx.lineTo(x + Math.cos(a) * 15 * s, y - 27 * s + Math.sin(a) * 15 * s); } ctx.stroke(); }
}

// ================================================================== sprites (built once, drawn every frame)
/** A cached picture: draw(ctx) paints into a w x h canvas in px units with the origin at (ox, oy). Keyed by name. */
const sprites = new Map();
function sprite(key, w, h, ox, oy, draw) {
  let sp = sprites.get(key);
  if (!sp) { const cv = canvas(w, h); const c = cv.getContext('2d'); c.translate(ox, oy); draw(c); sp = { cv, w: cv.width, h: cv.height, ox, oy }; sprites.set(key, sp); if (sprites.size > 400) sprites.delete(sprites.keys().next().value); }
  return sp;
}
/** A tapered, curved blade from a base (x, y) of width w to its tip (tx, ty), bending through (cx, cy): one filled shape. */
function blade(c, x, y, cx, cy, tx, ty, w) {
  c.beginPath(); c.moveTo(x - w / 2, y); c.quadraticCurveTo(cx - w * 0.3, cy, tx, ty); c.quadraticCurveTo(cx + w * 0.3, cy, x + w / 2, y); c.closePath(); c.fill();
}
/**
 * A grass, sedge or reed clump sprite (a sway clump): tapered blades fanning from a base at the bottom centre, the back
 * blades darker, a lit blade or two in front (cols: dark to light), seed heads on a share of the tall ones (seeds).
 */
function clumpSprite(key, s, cols, rnd, n, hmin, hmax, wide, seeds = 0, head = null) {
  const w = Math.ceil(wide * 2.4 * s + hmax * 0.9 * s); const h = Math.ceil(hmax * s + 14 * s);
  return sprite(key, w, h, w / 2, h - 2, (c) => {
    const blades = [];
    for (let k = 0; k < n; k++) {
      const bx = (rnd() - 0.5) * wide * 2 * s; const hh = (hmin + rnd() * rnd() * (hmax - hmin) * 1.3) * s; const lean = ((bx / (wide * s)) * 0.45 + (rnd() - 0.5) * 0.5) * hh;
      blades.push({ bx, hh: Math.min(hh, hmax * s), lean, w: (3 + rnd() * 3.2) * s, tone: rnd() });
    }
    blades.sort((a, b) => a.tone - b.tone); // dark (behind) first, light (in front) last
    for (const b of blades) {
      c.fillStyle = cols[Math.min(cols.length - 1, Math.floor(b.tone * cols.length))];
      blade(c, b.bx, 2, b.bx + b.lean * 0.2, -b.hh * 0.55, b.bx + b.lean, -b.hh, b.w);
      if (seeds && b.hh > hmax * s * 0.6 && rnd() < seeds) { c.fillStyle = head || cols[cols.length - 1]; c.beginPath(); c.ellipse(b.bx + b.lean, -b.hh - 3 * s, 2.4 * s, 6.5 * s, Math.atan2(b.lean, b.hh), 0, TAU); c.fill(); }
    }
  });
}

// ================================================================== building a place
/**
 * The backdrop of a place for a W x H viewport (CSS px): { place, themeId, theme (the paint scene.js and art-props.js read:
 * near, light, accent, ui.tint, grade, key), sky, layers, W, H, SW, lantern: true, amb (the ambient motion) }, or null when
 * this module does not paint the place. opts: { seed, groundY }.
 */
export function buildScene(place, W, H, opts = {}) {
  const def = SCENES[place]; const fn = BUILD[place];
  if (!def || !fn) return null;
  const u = H / 768; const gy = H * (opts.groundY || GROUND);
  const SW = def.fixed ? Math.ceil(W) : Math.max(1600, Math.ceil((W * 1.25) / 64) * 64);
  const B = { place, def, W, H, u, gy, SW, seed: opts.seed || 1234, lg: LG(), layers: [], lamps: [], amb: { sway: [], fore: [], glints: [], haze: [], birds: null, spin: [], smoke: [], flicker: [], falls: [], fires: [], motes: def.motes } };
  const pal = fn(B);
  const theme = { ...pal, key: def.key, ui: pal.ui || { tint: pal.accent } };
  const whole = !B.layers.some((L) => !L.drift && !L.foreground);
  return { place, themeId: place, theme, sky: B.sky, skyY: B.skyY || 0, layers: B.layers, W, H, SW, lantern: true, fixed: !!def.fixed, whole, amb: B.amb, lamps: B.lamps, drain: 0, cache: null, cacheScroll: null, lastScroll: null };
}
/** A strip layer of the backdrop: a canvas SW wide from y0 to y1 (viewport px), drawn at x = -(scroll * factor) mod SW. */
function layer(B, y0, y1, factor, paint, extra = {}) {
  const cv = canvas(B.SW, y1 - y0); const ctx = cv.getContext('2d');
  paint(ctx, y0, y1 - y0);
  B.layers.push({ canvas: cv, y: y0, factor: B.def.fixed ? 0 : factor, ...extra });
}
function sky(B, paint) { const cv = canvas(B.W, B.H); paint(cv.getContext('2d')); B.sky = cv; }

// ================================================================== drawing a place every frame
function drawLayer(ctx, L, bd, scroll, time) {
  const off = (((scroll * L.factor + (L.drift ? time * L.drift : 0)) % bd.SW) + bd.SW) % bd.SW;
  ctx.drawImage(L.canvas, -off, L.y);
  if (-off + bd.SW < bd.W) ctx.drawImage(L.canvas, -off + bd.SW, L.y);
}
/** The still layers (sky, ranges, ground) at one scroll as one picture (R9: one image in a fight instead of six). */
function buildCache(bd, scroll) {
  if (!bd.cache) bd.cache = canvas(bd.W, bd.H);
  const c = bd.cache.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, bd.cache.width, bd.cache.height);
  c.drawImage(bd.sky, 0, bd.skyY);
  for (const L of bd.layers) if (!L.drift && !L.foreground) drawLayer(c, L, bd, scroll, 0);
  bd.cacheScroll = scroll;
}
/**
 * The back of a place: sky and still layers, then the drifting clouds (always above the ranges, so drawing them last gives
 * the same picture). While the scroll has not moved since the last paint the still layers are drawn from the cache.
 */
export function drawSceneBack(ctx, bd, scroll, time, alpha = 1, cam = 0) {
  ctx.save(); ctx.globalAlpha = alpha;
  const still = bd.lastScroll === scroll && !cam; bd.lastScroll = scroll;
  if (bd.whole) ctx.drawImage(bd.sky, 0, 0, bd.W, bd.H); // an interior: one picture already
  else if (still) {
    if (!bd.cache || bd.cacheScroll !== scroll) buildCache(bd, scroll);
    ctx.drawImage(bd.cache, 0, 0, bd.W, bd.H);
  } else {
    ctx.drawImage(bd.sky, 0, bd.skyY);
    for (const L of bd.layers) if (!L.drift && !L.foreground) drawLayer(ctx, L, bd, scroll, time);
  }
  for (const L of bd.layers) if (L.drift) drawLayer(ctx, L, bd, scroll, time);
  ctx.restore();
}
/** Drop a backdrop's cached picture (it went off screen). */
export function releaseScene(bd) { if (bd) { bd.cache = null; bd.cacheScroll = null; bd.lastScroll = null; } }

/** The transform of a sprite skewed by k about its base at (x, y): one setTransform from the base matrix m. */
function skewAt(ctx, m, x, y, k) { ctx.setTransform(m.a, m.b, m.a * k + m.c, m.b * k + m.d, m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f); }
/** Wind: a slow gust that runs along the strip (the same for every clump at a place, so they lean together). */
const wind = (t, x, sp = 1) => 0.55 * Math.sin(t * 1.3 * sp - x * 0.004) + 0.3 * Math.sin(t * 2.7 * sp - x * 0.011 + 1.3) + 0.15 * Math.sin(t * 0.37 + 2);

/** The foreground (clumps that pass fast, factor 1.6), each clump swaying in the wind (calm: still). */
export function drawSceneFront(ctx, bd, scroll, time, alpha = 1, calm = false) {
  const F = bd.amb.fore; const FL = bd.layers.filter((L) => L.foreground);
  if (!F.length && !FL.length) return;
  ctx.save(); ctx.globalAlpha *= alpha;
  for (const L of FL) drawLayer(ctx, L, bd, scroll, time);
  const m = ctx.getTransform();
  for (const f of F) {
    const x0 = ((((f.x - scroll * f.factor) % bd.SW) + bd.SW) % bd.SW);
    for (const x of [x0, x0 - bd.SW]) {
      if (x + f.sp.w < 0 || x - f.sp.w > bd.W) continue;
      const k = calm ? 0 : f.amp * wind(time, x + f.ph * 40, f.speed);
      skewAt(ctx, m, x, f.y, k); ctx.drawImage(f.sp.cv, -f.sp.ox, -f.sp.oy);
    }
  }
  ctx.setTransform(m); ctx.restore();
}

// ------------------------------------------------------------------ ambient motion
const BIRD_PATH = (ctx, x, y, s, flap) => { const w = 7 * s; const up = (flap * 0.8 + 0.2) * 4 * s; ctx.moveTo(x - w, y - up); ctx.quadraticCurveTo(x - w * 0.4, y - up * 0.2 - 1.5 * s, x, y); ctx.quadraticCurveTo(x + w * 0.4, y - up * 0.2 - 1.5 * s, x + w, y - up); };
/**
 * The ambient motion of a place (back: behind the props and actors; front: the motes before them). calm (reduced motion):
 * everything at rest, nothing moves (style guide 8.4). Deterministic from the clock, so a paint after a pause shows the
 * same moment a paint every frame would have.
 */
export function drawSceneAmbient(ctx, bd, scroll, t, front, calm = false, alpha = 1, lite = false) {
  const A = bd.amb; if (!A || alpha <= 0.01) return;
  const u = bd.H / 768; const T = calm ? 0 : t; const al = alpha;
  if (front) { drawMotes(ctx, bd, scroll, T, u, calm, al, lite); return; }
  ctx.save();
  // drifting haze: soft strips moving slowly sideways (fen haze, a field mist), drawn twice to tile
  for (const hz of A.haze) {
    const off = ((((scroll * hz.factor + T * hz.drift) % hz.cv.width) + hz.cv.width) % hz.cv.width);
    ctx.globalAlpha = al * hz.a * (calm ? 1 : 0.85 + 0.15 * Math.sin(T * 0.21 + hz.ph));
    ctx.drawImage(hz.cv, -off, hz.y); if (-off + hz.cv.width < bd.W) ctx.drawImage(hz.cv, -off + hz.cv.width, hz.y);
  }
  ctx.globalAlpha = al;
  // water glints: short strokes of paper that brighten and fade in turn
  if (A.glints.length) {
    ctx.fillStyle = A.glintCol || '#f1e3c0';
    for (let gi = 0; gi < A.glints.length; gi += lite ? 2 : 1) {
      const g = A.glints[gi]; const x = ((((g.x - scroll * g.factor) % bd.SW) + bd.SW) % bd.SW); if (x > bd.W + 30) continue;
      const k = calm ? 0.5 : 0.5 + 0.5 * Math.sin(T * g.sp + g.ph);
      ctx.globalAlpha = al * g.a * k * k; ctx.fillRect(x - g.w / 2 + (calm ? 0 : Math.sin(T * 0.6 + g.ph) * 2 * u), g.y, g.w, g.h);
    }
    ctx.globalAlpha = al;
  }
  // falling water: streaks running down a fall's box (the weir), drawn from a tiling sprite
  for (const f of A.falls) {
    const off = calm ? 0 : (T * f.speed) % f.sp.h;
    ctx.save(); ctx.beginPath(); ctx.rect(f.x, f.y, f.w, f.h); ctx.clip(); ctx.globalAlpha = al * f.a;
    for (let y = f.y - f.sp.h + off; y < f.y + f.h; y += f.sp.h) ctx.drawImage(f.sp.cv, f.x, y, f.w, f.sp.h);
    ctx.restore();
  }
  // things that turn: a far windmill's sails, a mill wheel (sprites about their hub)
  for (const s of A.spin) {
    const x = ((((s.x - scroll * s.factor) % bd.SW) + bd.SW) % bd.SW); if (x > bd.W + s.sp.w) continue;
    ctx.save(); ctx.translate(x, s.y); ctx.rotate(s.a0 + T * s.rate); ctx.drawImage(s.sp.cv, -s.sp.ox, -s.sp.oy); ctx.restore();
  }
  // flicker: a light's halo breathing (a lamp, a hearth, a candle niche)
  const drain = clamp(bd.drain || 0, 0, 1); // A5b: the lamp light Gulmar drinks (scene.js sets bd.drain while he drinks)
  for (const f of A.flicker) {
    const k = calm ? 1 : 0.86 + 0.08 * Math.sin(T * f.rate + f.ph) + 0.06 * Math.sin(T * f.rate * 2.3 + f.ph * 3);
    const x = f.factor ? ((((f.x - scroll * f.factor) % bd.SW) + bd.SW) % bd.SW) : f.x; if (f.factor && x > bd.W + f.img.ox) continue;
    ctx.globalAlpha = al * f.a * k * (1 - drain); ctx.drawImage(f.img.cv, x - f.img.ox, f.y - f.img.oy);
  }
  ctx.globalAlpha = al;
  if (drain > 0.01 && bd.lamps) for (const L of bd.lamps) { // a drained lamp: its pane goes dark
    const x = ((((L.x - scroll * L.factor) % bd.SW) + bd.SW) % bd.SW); if (x > bd.W + 20 * u) continue;
    ctx.globalAlpha = al * 0.85 * drain; ctx.fillStyle = '#2b2118'; ctx.fillRect(x - L.w / 2, L.y - L.h / 2, L.w, L.h);
  }
  ctx.globalAlpha = al;
  // fires: a hearth's or a brazier's flames (the place's key light), tongues that lick and lean
  for (const f of A.fires) { const x = f.factor ? ((((f.x - scroll * f.factor) % bd.SW) + bd.SW) % bd.SW) : f.x; if (x < bd.W + 40 * u) fireAt(ctx, x, f.y, f.s * u, T, f.ph, calm); }
  // smoke: soft puffs rising from a chimney, a brazier or the fire, each on its own clock
  for (const s of A.smoke) {
    const x0 = ((((s.x - scroll * s.factor) % bd.SW) + bd.SW) % bd.SW); if (x0 > bd.W + 60 * u) continue;
    for (let i = 0; i < s.n; i++) {
      const k = calm ? (i + 0.5) / s.n : ((T / s.life + i / s.n) % 1);
      ctx.globalAlpha = al * s.a * Math.sin(k * Math.PI) * (1 - k * 0.4);
      const r = s.r * (0.5 + k * 1.4); const x = x0 + s.drift * k * 60 * u + Math.sin(k * 5 + i) * 3 * u; const y = s.y - k * s.rise;
      ctx.drawImage(s.sp.cv, x - r, y - r, r * 2, r * 2);
    }
  }
  ctx.globalAlpha = al;
  // swaying tufts on the ground (behind the actors)
  if (A.sway.length && !lite) { // lite (a fight): the tufts stand under the action bar; left out (R9)
    const m = ctx.getTransform();
    for (const f of A.sway) {
      const x = ((((f.x - scroll * f.factor) % bd.SW) + bd.SW) % bd.SW); if (x - f.sp.w > bd.W) continue;
      skewAt(ctx, m, x, f.y, calm ? 0 : f.amp * wind(T, x, f.speed)); ctx.drawImage(f.sp.cv, -f.sp.ox, -f.sp.oy);
    }
    ctx.setTransform(m);
  }
  // birds crossing the sky on long loops (none under reduced motion)
  if (A.birds && !calm) {
    const B = A.birds; ctx.strokeStyle = B.col; ctx.lineWidth = 1.6 * u; ctx.lineCap = 'round'; ctx.beginPath();
    for (const b of B.list) {
      const k = ((T + b.t0) / b.period) % 1; if (k > b.span) continue;
      const q = k / b.span; const x = b.dir > 0 ? -40 * u + q * (bd.W + 80 * u) : bd.W + 40 * u - q * (bd.W + 80 * u);
      const y = b.y + Math.sin(q * 6 + b.ph) * 10 * u;
      for (let j = 0; j < b.n; j++) BIRD_PATH(ctx, x - b.dir * j * 16 * u, y + ((j % 2) * 2 - 1) * j * 5 * u, b.s * u, 0.5 + 0.5 * Math.sin(T * b.flap + j * 1.7));
    }
    ctx.stroke();
  }
  ctx.restore();
}
/** Flames in three values (ember, lantern, paper core) on a base at (x, y), s px per unit; sparks rising (none when calm). */
function fireAt(ctx, x, y, s, t, ph, calm) {
  const tongue = (dx, w, hgt, col, p) => {
    const k = calm ? 1 : 1 + Math.sin(t * (7.3 + p) + p * 3 + ph) * 0.14 + Math.sin(t * 13.1 + p) * 0.05; const lean = calm ? 0 : Math.sin(t * 4.7 + p + ph) * 3.5 * s;
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x + dx - w * s, y);
    ctx.quadraticCurveTo(x + dx - w * 0.9 * s, y - hgt * 0.55 * s * k, x + dx + lean, y - hgt * s * k);
    ctx.quadraticCurveTo(x + dx + w * 0.45 * s + lean * 0.3, y - hgt * 0.62 * s * k, x + dx + w * 0.6 * s, y - hgt * 0.45 * s * k);
    ctx.quadraticCurveTo(x + dx + w * 1.05 * s, y - hgt * 0.3 * s, x + dx + w * s, y); ctx.closePath(); ctx.fill();
  };
  tongue(-6, 11, 34, '#d9783a', 0.4); tongue(7, 10, 28, '#d9783a', 2.1); tongue(0, 15, 46, '#e8954a', 0);
  tongue(-2, 10, 34, '#f2c56b', 1.3); tongue(3, 6, 22, '#f8ecd0', 2.6);
  if (!calm) { ctx.fillStyle = 'rgba(248,236,208,0.85)'; for (let i = 0; i < 3; i++) { const k = (t * 0.7 + i * 0.33 + ph) % 1; ctx.beginPath(); ctx.arc(x + Math.sin(t * 2 + i * 2) * 10 * s, y - (40 + k * 60) * s, (1.4 - k) * 1.2 * s, 0, TAU); ctx.fill(); } }
}
/** The place's motes, deterministic from the clock: seed fluff, midges, fireflies, dust in a light, embers, drips. */
function drawMotes(ctx, bd, scroll, T, u, calm, al = 1, lite = false) {
  const A = bd.amb; const kind = A.motes; if (!kind) return;
  if (!A.moteList) {
    const rnd = prng(77 + bd.W); const n = { fluff: 26, midges: 30, fireflies: 22, dust: 34, embers: 18, drips: 16 }[kind] || 20;
    A.moteList = Array.from({ length: n }, () => ({ x: rnd(), y: rnd(), s: 0.6 + rnd() * 0.8, p: rnd() * 100, v: 0.5 + rnd() }));
  }
  const W = bd.W; const H = bd.H; ctx.save();
  const box = A.moteBox || [0, 0, 1, 1];
  for (let mi = 0; mi < A.moteList.length; mi += lite ? 2 : 1) {
    const m = A.moteList[mi]; let x; let y; let a; let r; let col;
    if (kind === 'fluff') { x = (m.x * W - T * 9 * u * m.v - scroll * 0.4) % W; y = H * (0.25 + m.y * 0.55) + Math.sin(T * 0.8 + m.p) * 8 * u; a = 0.35 + 0.3 * Math.sin(T * 1.7 + m.p); r = 1.4 * u * m.s; col = '#fbf0d4'; }
    else if (kind === 'midges') { const cx = W * (0.15 + 0.7 * ((m.p * 0.13) % 1)); x = cx + Math.sin(T * 3.1 * m.v + m.p) * 22 * u + Math.sin(T * 7 + m.p * 2) * 4 * u - scroll * 0.3; y = H * (0.5 + m.y * 0.22) + Math.cos(T * 2.3 * m.v + m.p) * 12 * u; a = 0.5; r = 0.9 * u; col = '#2b2a24'; }
    else if (kind === 'fireflies') { x = m.x * W + Math.sin(T * 0.4 * m.v + m.p) * 30 * u - scroll * 0.3; y = H * (0.45 + m.y * 0.35) + Math.cos(T * 0.5 * m.v + m.p) * 14 * u; a = Math.max(0, Math.sin(T * 1.1 * m.v + m.p)) * 0.85; r = 1.7 * u; col = '#f4d78a'; }
    else if (kind === 'dust') { x = W * (box[0] + (box[2] - box[0]) * ((m.x + T * 0.006 * m.v) % 1)); y = H * (box[1] + (box[3] - box[1]) * ((m.y + T * 0.01 * m.v) % 1)) + Math.sin(T * 0.9 + m.p) * 5 * u; a = 0.25 + 0.25 * Math.sin(T * 1.3 + m.p); r = 1.2 * u * m.s; col = '#f3e6c4'; }
    else if (kind === 'embers') { const k = ((T * 0.18 * m.v + m.y) % 1); x = W * (box[0] + (box[2] - box[0]) * m.x) + Math.sin(T * 2 + m.p) * 10 * u * k; y = H * box[3] - k * H * (box[3] - box[1]); a = (1 - k) * 0.85; r = 1.4 * u * m.s; col = k < 0.5 ? '#f6c47a' : '#e0782e'; }
    else { const k = ((T * 0.55 * m.v + m.y) % 1); x = W * (box[0] + (box[2] - box[0]) * m.x); y = H * box[1] + k * H * (box[3] - box[1]); a = 0.45 * (1 - k * 0.6); r = 1.1 * u; col = '#cfe3e0'; }
    if (calm && kind !== 'dust' && kind !== 'fluff') a *= 0.8;
    x = ((x % W) + W) % W; if (a <= 0.02) continue;
    ctx.globalAlpha = al * clamp(a, 0, 1); ctx.fillStyle = col;
    if (kind === 'fireflies' || kind === 'embers') { ctx.globalAlpha = al * clamp(a * 0.35, 0, 1); ctx.beginPath(); ctx.arc(x, y, r * 3, 0, TAU); ctx.fill(); ctx.globalAlpha = al * clamp(a, 0, 1); }
    if (kind === 'drips') ctx.fillRect(x - r * 0.5, y - r * 3, r, r * 4); else { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  }
  ctx.restore();
}

// ================================================================== the places
const BUILD = {};

// ------------------------------------------------------------------ shared pieces of the outdoor places
/** A flat-bottomed gouache cloud: body, a lit crown toward the key light, a flat shade underside. */
function cloudL(ctx, x, y, s, c, rnd, side) {
  const n = 5 + Math.floor(rnd() * 4); const span = (150 + rnd() * 120) * s; const parts = [];
  for (let i = 0; i < n; i++) { const f = i / (n - 1); parts.push([x + (f - 0.5) * span, y - Math.sin(f * Math.PI) * (16 + rnd() * 18) * s, (16 + Math.sin(f * Math.PI) * (20 + rnd() * 18)) * s]); }
  ctx.save();
  ctx.beginPath(); ctx.rect(x - span * 2, y - 240 * s, span * 4, 248 * s); ctx.clip(); // the flat underside
  ctx.beginPath(); for (const [bx, by, r] of parts) cutBlob(ctx, bx, by, r, r * 0.8, rnd, 0.1, 9);
  cutBlob(ctx, x, y + 2 * s, span * 0.58, 12 * s, rnd, 0.08, 11);
  ctx.fillStyle = c.cloud; ctx.fill();
  ctx.clip();
  ctx.beginPath(); for (const [bx, by, r] of parts) cutBlob(ctx, bx + side * r * 0.25, by - r * 0.35, r * 0.75, r * 0.5, rnd, 0.14, 9); ctx.fillStyle = c.cloudLit; ctx.fill();
  const g = ctx.createLinearGradient(0, y - 22 * s, 0, y + 8 * s); g.addColorStop(0, rgba(c.cloudShade, 0)); g.addColorStop(0.55, rgba(c.cloudShade, 0.55)); g.addColorStop(1, rgba(c.cloudShade, 0.85));
  ctx.fillStyle = g; ctx.fillRect(x - span, y - 22 * s, span * 2, 30 * s);
  ctx.restore();
}
/** The low sun: halos as flat painted discs, the disc, long thin rays (god rays) fanning away from it. */
function lowSun(ctx, sx, sy, sr, c, rnd, H, rays = 7, disc = true, haloA = 1) {
  for (let i = 0; i < rays; i++) {
    const a = -Math.PI / 2 + (rnd() - 0.5) * 2.2; const L = H * (0.4 + rnd() * 0.4); const w = 0.012 + rnd() * 0.022;
    const g = ctx.createLinearGradient(sx, sy, sx + Math.cos(a) * L, sy + Math.sin(a) * L); g.addColorStop(0, rgba(c.sunGlow, 0.07)); g.addColorStop(0.6, rgba(c.sunGlow, 0.025)); g.addColorStop(1, rgba(c.sunGlow, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a - w) * L, sy + Math.sin(a - w) * L); ctx.lineTo(sx + Math.cos(a + w) * L, sy + Math.sin(a + w) * L); ctx.closePath(); ctx.fill();
  }
  glow(ctx, sx, sy, sr * 7, c.sunGlow, 0.22 * haloA, sr * 7, 0.25);
  for (const [k, a] of [[5.2, 0.05], [3.2, 0.08], [2.1, 0.12], [1.45, 0.2]]) { ctx.beginPath(); cutBlob(ctx, sx, sy, sr * k, sr * k * 0.94, rnd, 0.04, 14); ctx.fillStyle = rgba(c.sunGlow, a * haloA); ctx.fill(); }
  if (disc) { ctx.beginPath(); cutBlob(ctx, sx, sy, sr, sr, rnd, 0.03, 14); ctx.fillStyle = c.sun; ctx.fill(); }
}
/** Long flat cloud streaks lit from below by the low sun. */
function streaks(ctx, W, H, u, c, rnd, side, n = 7, y0 = 0.12, y1 = 0.42, litA = 0.5) {
  for (let i = 0; i < n; i++) {
    const y = H * (y0 + rnd() * (y1 - y0)); const x = rnd() * W; const w = (160 + rnd() * 260) * u;
    ctx.beginPath(); cutBlob(ctx, x, y, w, (4 + rnd() * 5) * u, rnd, 0.25, 9); ctx.fillStyle = rgba(mix(c.cloud, c.sky[1], 0.35), 0.55); ctx.fill();
    ctx.beginPath(); cutBlob(ctx, x + side * w * 0.12, y + 2.5 * u, w * 0.7, 2.2 * u, rnd, 0.25, 9); ctx.fillStyle = rgba(c.cloudLit, litA); ctx.fill();
  }
}
/** A strip of soft mist blobs (built once; the ambient pass drifts it sideways). */
function hazeStrip(B, h, color, n, seed, rx = 90, ry = 0.32) {
  const cv = canvas(B.SW, h); const ctx = cv.getContext('2d'); const rnd = prng(seed);
  for (let i = 0; i < n; i++) {
    const x = rnd() * B.SW; const r = (rx * (0.6 + rnd() * 0.9)) * B.u;
    wrap(B.SW, x, r, (xx) => glow(ctx, xx, h * (0.45 + (rnd() - 0.5) * 0.3), r, color, 0.55 + rnd() * 0.35, r * ry, 0.45));
  }
  return cv;
}
/** Grass along the road's edges and wildflowers: strokes in two values, a few flower dabs. */
function verge(ctx, SW, y, spread, c, rnd, u, n, flowers = []) {
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = rnd() * SW; const yy = y + (rnd() - 0.5) * spread; const lit = rnd() < 0.4;
    ctx.strokeStyle = lit ? mix(c.ground, c.light, 0.35) : shade(c.groundDark, -0.1); ctx.lineWidth = 1.8 * u;
    for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(x + k * 2.4 * u, yy); ctx.lineTo(x + k * 2.4 * u + (rnd() - 0.5) * 6 * u, yy - (5 + rnd() * 8) * u); ctx.stroke(); }
    if (flowers.length && rnd() < 0.07) { ctx.fillStyle = flowers[Math.floor(rnd() * flowers.length)]; ctx.beginPath(); ctx.arc(x, yy - 8 * u, 2 * u, 0, TAU); ctx.fill(); }
  }
}
/** Birds for a place: k loops across the sky band [y0, y1] (viewport heights). */
function birds(B, k, y0, y1, col, s = 1, flock = 2) {
  const rnd = prng(B.seed + 90);
  B.amb.birds = { col, list: Array.from({ length: k }, (_, i) => ({ t0: rnd() * 60, period: 34 + rnd() * 30, span: 0.42 + rnd() * 0.12, dir: i % 2 ? -1 : 1, y: B.H * (y0 + rnd() * (y1 - y0)), ph: rnd() * 6, flap: 9 + rnd() * 4, s: s * (0.8 + rnd() * 0.4), n: 1 + Math.floor(rnd() * flock) })) };
}
/** Sway clumps of a strip: n clumps from makers [(rnd) => sprite], at y (viewport px), factor, into list (amb.fore or amb.sway). */
function clumps(B, list, n, y, dy, factor, make, amp, seed) {
  const rnd = prng(seed);
  for (let i = 0; i < n; i++) list.push({ sp: make(i, rnd), x: (i + 0.15 + rnd() * 0.7) * (B.SW / n), y: y + (rnd() - 0.5) * dy, factor, amp: amp * (0.7 + rnd() * 0.6), speed: 0.8 + rnd() * 0.5, ph: rnd() * 10 });
}
/** The road: flat earth, a worn track with ragged edges and wheel ruts, stones lit on the key side. */
function road(ctx, SW, ry, rh, c, rnd, u, side) {
  ctx.beginPath(); ctx.moveTo(0, ry);
  for (let x = 0; x <= SW; x += 14 * u) ctx.lineTo(x, ry + (rnd() - 0.5) * 5 * u);
  for (let x = SW; x >= 0; x -= 14 * u) ctx.lineTo(x, ry + rh + (rnd() - 0.5) * 6 * u);
  ctx.closePath(); ctx.fillStyle = vgrad(ctx, ry, ry + rh, [c.path, mix(c.path, c.pathDark, 0.6)]); ctx.fill();
  strokes(ctx, rnd, 0, ry, SW, rh, [shade(c.path, 0.18), c.pathDark, mix(c.path, c.light, 0.3)], Math.round(SW / 2), 30 * u, 0.24, 2.4 * u, 0.06);
  for (const k of [0.34, 0.7]) { ctx.strokeStyle = rgba(c.pathDark, 0.55); ctx.lineWidth = 3 * u; ctx.beginPath(); for (let x = 0; x <= SW; x += 20 * u) { const y = ry + rh * k + Math.sin(x * 0.01 + k * 9) * 1.5 * u; if (x) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke(); }
  for (let i = 0; i < SW / (20 * u); i++) { const x = rnd() * SW; const y = ry + rnd() * rh; ctx.beginPath(); cutBlob(ctx, x, y, (2 + rnd() * 4) * u, (1.2 + rnd() * 1.8) * u, rnd, 0.2, 7); ctx.fillStyle = rgba(c.pathDark, 0.7); ctx.fill(); ctx.beginPath(); cutBlob(ctx, x + side * 1.2 * u, y - 0.8 * u, (1 + rnd() * 2) * u, 0.8 * u, rnd, 0.2, 7); ctx.fillStyle = rgba(c.light, 0.45); ctx.fill(); }
}

// ------------------------------------------------------------------ zone 1: Amberfold Downs (farmland, low sun right)
BUILD.farmland = (B) => {
  const { W, H, u, SW, gy, lg } = B; const seed = B.seed; const side = 1;
  const c = {
    sky: ['#4e6478', '#93a8a6', '#efd6a2'], sun: '#fbe8b8', sunGlow: lg.lantern, cloud: '#e6d8bc', cloudLit: '#fbecd0', cloudShade: '#9d9e94',
    far: '#8a9ca3', midFar: '#869f7c', mid: lg.moss, midDark: lg.fen, near: '#4a6446', ground: '#7f8c4c', groundDark: '#5c6a38', path: '#bf9a62', pathDark: '#8c6a3e',
    leaf: '#6f8a4e', trunk: lg.umber, straw: lg.ochre, light: lg.lantern, mist: '#efe0bc', wall: '#cdb98e', roof: '#7a5a3a', stone: '#9a968a', shade: '#3a2638', ribbon: '#c9b6d8',
  };
  sky(B, (ctx) => {
    const rnd = prng(seed + 11);
    ctx.fillStyle = vgrad(ctx, 0, H * 0.66, c.sky); ctx.fillRect(0, 0, W, H);
    glow(ctx, W * 0.86, H * 0.56, W * 0.6, lg.lantern, 0.3, H * 0.5, 0.3);
    strokes(ctx, rnd, -60, 0, W + 120, H * 0.6, [shade(c.sky[0], 0.06), c.sky[1]], 90, 220 * u, 0.06, 16 * u, 0.04);
    lowSun(ctx, W * 0.86, H * 0.55, H * 0.07, c, rnd, H, 8);
    streaks(ctx, W, H, u, c, rnd, side, 8);
    band(ctx, 0, W, H * 0.4, H * 0.72, c.sky[2], 0.72, 1);
  });
  layer(B, 0, H * 0.46, 0.04, (ctx) => { const rnd = prng(seed + 12); for (let i = 0; i < 6; i++) { const x = rnd() * SW; const y = (0.09 + rnd() * 0.22) * H; const s = (0.5 + rnd() * 0.55) * u; wrap(SW, x, 200 * s, (xx) => cloudL(ctx, xx, y, s, c, prng(seed + 40 + i), side)); } }, { drift: 5 * u });
  // far downs: cool, low contrast, tiny landmarks on the crest, a lit dry-brush ridge, mist at the foot
  layer(B, H * 0.36, H * 0.66, 0.05, (ctx, y0, h) => {
    const rnd = prng(seed + 13); const f = periodic(rnd, 5); const col = mix(c.far, c.sky[2], 0.28);
    const pts = ridge(SW, H * 0.585 - y0, H * 0.1, f, rnd); ridgePath(ctx, pts, h);
    ctx.fillStyle = vgrad(ctx, H * 0.47 - y0, h, [col, mix(col, c.sky[2], 0.4)]); ctx.fill();
    ctx.save(); ctx.clip(); strokes(ctx, rnd, 0, H * 0.47 - y0, SW, h, [shade(col, 0.08), shade(col, -0.06)], 240, 40 * u, 0.14, 6 * u, 0.2); ctx.restore();
    dryRidge(ctx, pts, mix(c.light, c.sky[2], 0.4), rnd, 2.2 * u, 0.35);
    const lm = { col: shade(col, -0.12), wall: mix(col, c.wall, 0.35), roof: shade(col, -0.18), light: c.light };
    for (let i = 0; i < 12; i++) { const x = rnd() * SW; const y = ridgeAt(pts, x) + 2 * u; const s = (0.32 + rnd() * 0.2) * u; wrap(SW, x, 30 * u, (xx) => { if (i % 3 === 0) farmhouse(ctx, xx, y + 3 * u, s * 1.6, lm, prng(seed + 300 + i), side, false); else poplarL(ctx, xx, y + 4 * u, s * 0.6, { trunk: lm.col, leaf: mix(col, c.leaf, 0.3), light: c.sky[2] }, prng(seed + 320 + i), side); }); }
    // the far windmill (its sails turn in the ambient pass)
    const wx = SW * 0.31; const wy = ridgeAt(pts, wx) + 4 * u; windmillFar(ctx, wx, wy, 0.9 * u, lm, false);
    B.amb.spin.push({ x: wx, y: y0 + wy - 27 * 0.9 * u, factor: 0.05, rate: 0.35, a0: 0.4, sp: sprite(`sails|${u}`, 34 * u, 34 * u, 17 * u, 17 * u, (g) => { g.strokeStyle = lm.col; g.lineWidth = 1.4 * u; g.beginPath(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.moveTo(0, 0); g.lineTo(Math.cos(a) * 14 * u, Math.sin(a) * 14 * u); } g.stroke(); g.fillStyle = rgba(lm.col, 0.55); for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * Math.PI / 2); g.fillRect(4 * u, 0, 10 * u, 3 * u); g.restore(); } }) });
    band(ctx, 0, SW, H * 0.54 - y0, h, c.mist, 0.42);
  });
  // rolling downs: a patchwork of fields, hedgerows along them, copses and a farmstead lit by the sun
  layer(B, H * 0.42, H * 0.72, 0.12, (ctx, y0, h) => {
    const rnd = prng(seed + 14); const f = periodic(rnd, 4); const col = mix(c.midFar, c.sky[2], 0.22);
    const pts = ridge(SW, H * 0.63 - y0, H * 0.075, f, rnd); ridgePath(ctx, pts, h);
    ctx.save(); ctx.clip();
    ctx.fillStyle = vgrad(ctx, H * 0.55 - y0, h, [shade(col, 0.06), col, shade(col, -0.06)]); ctx.fillRect(0, 0, SW, h);
    const fields = [c.straw, mix(c.mid, c.light, 0.3), shade(c.midFar, -0.08), '#b9a55a', mix(c.straw, c.mid, 0.5)];
    for (let i = 0; i < 46; i++) { const x = rnd() * SW; const y = H * 0.58 - y0 + rnd() * H * 0.1; const w = (40 + rnd() * 90) * u; ctx.beginPath(); cutBlob(ctx, x, y, w, (4 + rnd() * 6) * u, rnd, 0.1, 10, (rnd() - 0.5) * 0.06); ctx.fillStyle = rgba(mix(fields[i % fields.length], c.sky[2], 0.25), 0.5); ctx.fill(); }
    const hc = { leaf: mix(c.midDark, c.sky[2], 0.2), light: c.light };
    for (let i = 0; i < 16; i++) { const x = rnd() * SW; const y = H * 0.59 - y0 + rnd() * H * 0.08; const L = (60 + rnd() * 120) * u; hedge(ctx, x, y, x + L, y + (rnd() - 0.5) * 8 * u, 0.55 * u, hc, rnd, side); }
    strokes(ctx, rnd, 0, H * 0.55 - y0, SW, h, [shade(col, 0.12), shade(col, -0.12)], 300, 18 * u, 0.12, 2.4 * u, 0.2);
    ctx.restore();
    dryRidge(ctx, pts, mix(c.light, c.sky[2], 0.25), rnd, 2.2 * u, 0.38);
    const tc = { trunk: mix(c.trunk, c.sky[2], 0.3), leaf: mix(c.midDark, c.sky[2], 0.22), light: c.light };
    for (let i = 0; i < 18; i++) { const x = rnd() * SW; const y = ridgeAt(pts, x) + (4 + rnd() * 16) * u; const s = (0.22 + rnd() * 0.14) * u; const r2 = prng(seed + 400 + i); wrap(SW, x, 30 * u, (xx) => (i % 6 === 0 ? farmhouse(ctx, xx, y, s * 2.4, { wall: mix(c.wall, c.sky[2], 0.2), roof: mix(c.roof, c.sky[2], 0.25), light: c.light }, r2, side) : oakL(ctx, xx, y, s, tc, r2, side))); }
    band(ctx, 0, SW, H * 0.6 - y0, h, c.mist, 0.36);
  });
  // nearer hills: big fields with crop rows, hedges, oaks and an old boundary stone, haze at their foot
  layer(B, H * 0.46, H * 0.77, 0.26, (ctx, y0, h) => {
    const rnd = prng(seed + 15); const f = periodic(rnd, 4); const col = mix(c.mid, c.sky[2], 0.12);
    const pts = ridge(SW, H * 0.69 - y0, H * 0.09, f, rnd); ridgePath(ctx, pts, h);
    ctx.save(); ctx.clip();
    ctx.fillStyle = vgrad(ctx, H * 0.6 - y0, h, [shade(col, 0.06), col, shade(col, -0.1)]); ctx.fillRect(0, 0, SW, h);
    for (let i = 0; i < 18; i++) {
      const x = rnd() * SW; const y = H * 0.65 - y0 + rnd() * H * 0.06; const w = (90 + rnd() * 160) * u; const hh = (7 + rnd() * 8) * u; const tone = [c.straw, mix(c.mid, c.light, 0.25), shade(c.mid, -0.1), '#b9a55a'][i % 4];
      ctx.save(); ctx.beginPath(); cutBlob(ctx, x, y, w, hh, rnd, 0.08, 12, (rnd() - 0.5) * 0.05); ctx.fillStyle = rgba(tone, 0.6); ctx.fill(); ctx.clip();
      strokes(ctx, rnd, x - w, y - hh, w * 2, hh * 2, [shade(tone, -0.18), mix(tone, c.light, 0.3)], 26, w * 0.5, 0.35, 1.4 * u, 0.04); ctx.restore();
    }
    strokes(ctx, rnd, 0, H * 0.6 - y0, SW, h, [shade(col, 0.14), shade(col, -0.16), c.midDark], 420, 22 * u, 0.15, 3 * u, 0.25);
    const hc = { leaf: mix(c.midDark, c.sky[2], 0.1), light: c.light };
    for (let i = 0; i < 10; i++) { const x = rnd() * SW; const y = H * 0.66 - y0 + rnd() * H * 0.05; const L = (100 + rnd() * 160) * u; hedge(ctx, x, y, x + L, y + (rnd() - 0.5) * 10 * u, 0.85 * u, hc, rnd, side); }
    ctx.restore();
    dryRidge(ctx, pts, c.light, rnd, 2.4 * u, 0.42);
    const tc = { trunk: mix(c.trunk, c.sky[2], 0.18), leaf: mix(c.midDark, c.sky[2], 0.1), light: c.light };
    for (let i = 0; i < 16; i++) { const x = rnd() * SW; const y = ridgeAt(pts, x) + (5 + rnd() * 12) * u; const s = (0.32 + rnd() * 0.22) * u; const r2 = prng(seed + 500 + i); wrap(SW, x, 60 * u, (xx) => oakL(ctx, xx, y, s, tc, r2, side)); }
    const sc = { stone: mix(c.stone, c.sky[2], 0.18), light: c.light, shade: c.shade, leaf: c.leaf, ribbon: c.ribbon };
    for (let i = 0; i < 3; i++) { const x = rnd() * SW; const y = ridgeAt(pts, x) + 16 * u; wrap(SW, x, 20 * u, (xx) => boundaryStone(ctx, xx, y, 0.6 * u, sc, prng(seed + 520 + i), side, false)); }
    band(ctx, 0, SW, H * 0.66 - y0, h, c.mist, 0.3);
  });
  // the bank behind the road: oaks, stooks, fences, boundary stones with ribbons, a roadside lantern post
  layer(B, H * 0.16, H * 0.8, 0.55, (ctx, y0, h) => {
    const rnd = prng(seed + 16); const by = H * 0.735 - y0; const f = periodic(rnd, 3);
    const pts = ridge(SW, by + 4 * u, 16 * u, f, rnd); ridgePath(ctx, pts, h);
    ctx.fillStyle = vgrad(ctx, by - 20 * u, h, [shade(c.near, 0.1), c.near]); ctx.fill();
    ctx.save(); ctx.clip(); strokes(ctx, rnd, 0, by - 16 * u, SW, h, [shade(c.near, 0.14), shade(c.near, -0.12)], 260, 20 * u, 0.2, 3 * u, 0.2); ctx.restore();
    dryRidge(ctx, pts, mix(c.near, c.light, 0.4), rnd, 2.6 * u, 0.5);
    const nc = { trunk: c.trunk, leaf: shade(c.leaf, -0.04), light: c.light, straw: c.straw };
    const sc = { stone: c.stone, light: c.light, shade: c.shade, leaf: c.leaf, ribbon: c.ribbon };
    const props = Math.round(SW / (190 * u));
    for (let i = 0; i < props; i++) {
      const x = (i + 0.2 + rnd() * 0.6) * (SW / props); const s = (0.85 + rnd() * 0.45) * u; const y = ridgeAt(pts, x) + (6 + rnd() * 6) * u; const kind = rnd(); const r2 = prng(seed + 600 + i);
      wrap(SW, x, 150 * s, (xx) => { if (kind < 0.42) oakL(ctx, xx, y, s * 1.2, nc, r2, side); else if (kind < 0.62) { hayL(ctx, xx, y, s, nc, r2, side); hayL(ctx, xx + 34 * s, y + 3 * s, s * 0.8, nc, r2, side); } else if (kind < 0.82) fenceL(ctx, xx - 40 * s, y, s, nc, 3); else boundaryStone(ctx, xx, y + 2 * s, s * 1.1, sc, r2, side); });
    }
    // a lantern post at the roadside every so often (unlit by day; its glass catches the sun)
    for (let i = 0; i < 2; i++) { const x = SW * (0.2 + i * 0.5) + rnd() * 80 * u; const y = ridgeAt(pts, x) + 14 * u; wrap(SW, x, 20 * u, (xx) => { ctx.fillStyle = c.trunk; ctx.fillRect(xx - 2.2 * u, y - 70 * u, 4.4 * u, 70 * u); ctx.fillRect(xx - 2.2 * u, y - 70 * u, 15 * u, 3 * u); ctx.fillRect(xx + 7 * u, y - 66 * u, 8 * u, 11 * u); ctx.fillStyle = mix(c.light, c.sky[2], 0.3); ctx.fillRect(xx + 8.5 * u, y - 64.5 * u, 5 * u, 7 * u); }); }
  });
  // the ground: earth, the road with ruts and stones, verges with wildflowers
  layer(B, H * 0.7, H, 1, (ctx, y0, h) => {
    const rnd = prng(seed + 17); const top = 0.04 * H; const fe = periodic(rnd, 3);
    ctx.beginPath(); ctx.moveTo(0, h); for (let x = 0; x <= SW; x += 8) ctx.lineTo(x, top + fe(x / SW) * 5 * u + (rnd() - 0.5) * 2 * u); ctx.lineTo(SW, h); ctx.closePath();
    ctx.fillStyle = vgrad(ctx, top - 6 * u, h, [mix(c.near, c.ground, 0.55), c.ground, c.groundDark]); ctx.fill(); ctx.save(); ctx.clip();
    strokes(ctx, rnd, 0, 0, SW, h, [shade(c.ground, 0.18), c.groundDark, mix(c.ground, c.light, 0.2)], Math.round(SW * 0.6), 26 * u, 0.2, 3 * u, 0.12);
    ctx.restore();
    const ry = gy - y0 - 14 * u; const rh = 40 * u;
    road(ctx, SW, ry, rh, c, rnd, u, side);
    verge(ctx, SW, ry - 2 * u, 10 * u, c, rnd, u, SW / (14 * u), ['#f1e3c0', '#d9a441', '#c9b6d8']);
    verge(ctx, SW, ry + rh + (h - ry - rh) * 0.45, (h - ry - rh) * 0.9, c, rnd, u, SW / (9 * u), ['#f1e3c0', '#d9a441', '#c9b6d8']);
  });
  // the foreground: tall grass and seed heads passing fast, each clump in the wind
  const fg = mix(lg.ink, c.near, 0.35); const fgLit = mix(fg, c.light, 0.22);
  clumps(B, B.amb.fore, 9, H * 1.01, 8 * u, 1.6, (i, rnd) => clumpSprite(`f1|${i}|${u}`, u * (1 + rnd() * 0.5), [shade(fg, -0.25), fg, mix(fg, c.groundDark, 0.4), fgLit], prng(seed + 700 + i), 26, 30, 112, 38, 0.35, mix(fg, c.straw, 0.35)), 0.14, seed + 71);
  clumps(B, B.amb.sway, 14, H * 0.875, 30 * u, 1, (i, rnd) => clumpSprite(`v1|${i % 5}|${u}`, u * 0.75, [shade(c.groundDark, -0.12), c.groundDark, mix(c.ground, c.light, 0.15), mix(c.ground, c.light, 0.35)], prng(seed + 740 + i), 12, 10, 30, 12, 0.25, c.straw), 0.12, seed + 72);
  B.amb.haze.push({ cv: hazeStrip(B, 70 * u, c.mist, 22, seed + 80), y: H * 0.55, factor: 0.08, drift: 3 * u, a: 0.35, ph: 1 });
  birds(B, 4, 0.12, 0.32, mix(lg.dusk, lg.ink, 0.4), 1, 3);
  B.amb.moteBox = [0, 0.2, 1, 0.8];
  return { near: c.near, leaf: c.leaf, light: c.light, accent: c.straw, ui: { tint: lg.ochre }, grade: 'rgba(242,197,107,0.06)', stone: c.stone };
};

// ------------------------------------------------------------------ zone 2: Greywater Fens (wetlands, low sun left, mist)
BUILD.wetlands = (B) => {
  const { W, H, u, SW, gy, lg } = B; const seed = B.seed; const side = -1;
  const c = {
    sky: ['#4a5c66', '#879b96', '#d6d2b4'], sun: '#f3e7c2', sunGlow: '#e2cf96', cloud: '#c7c9ba', cloudLit: '#e8e4cc', cloudShade: '#7f8c88',
    far: '#71878a', midFar: '#6c8576', mid: lg.fen, midDark: '#435e4c', near: '#33493d', ground: '#536a49', groundDark: '#3b4d35', path: '#76684c', pathDark: '#4f4532',
    leaf: '#5f7d58', trunk: '#2f2a22', water: lg.water, reed: '#a59a6a', light: '#efd9a0', mist: '#dfe1cf', wall: '#8a7d5c', roof: '#a59a6a', stone: '#7e8478', shade: '#2e2a3c',
  };
  sky(B, (ctx) => {
    const rnd = prng(seed + 21);
    ctx.fillStyle = vgrad(ctx, 0, H * 0.68, c.sky); ctx.fillRect(0, 0, W, H);
    glow(ctx, W * 0.12, H * 0.56, W * 0.5, c.sunGlow, 0.24, H * 0.42, 0.3);
    strokes(ctx, rnd, -60, 0, W + 120, H * 0.62, [shade(c.sky[0], 0.05), c.sky[1], c.sky[2]], 110, 260 * u, 0.06, 18 * u, 0.03);
    lowSun(ctx, W * 0.12, H * 0.555, H * 0.075, c, rnd, H, 4, true, 0.6);
    // flat banks of stratus, lit along their undersides toward the sun
    for (let i = 0; i < 9; i++) { const y = H * (0.1 + rnd() * 0.34); const x = rnd() * W; const w = (220 + rnd() * 320) * u; ctx.beginPath(); cutBlob(ctx, x, y, w, (7 + rnd() * 9) * u, rnd, 0.2, 10); ctx.fillStyle = rgba(mix(c.cloud, c.sky[1], 0.25), 0.5); ctx.fill(); ctx.beginPath(); cutBlob(ctx, x + side * w * 0.15, y + 4 * u, w * 0.6, 2.6 * u, rnd, 0.25, 9); ctx.fillStyle = rgba(c.cloudLit, 0.45); ctx.fill(); }
    band(ctx, 0, W, H * 0.4, H * 0.72, c.sky[2], 0.78, 1);
  });
  layer(B, 0, H * 0.46, 0.04, (ctx) => { const rnd = prng(seed + 22); for (let i = 0; i < 5; i++) { const x = rnd() * SW; const y = (0.1 + rnd() * 0.18) * H; const s = (0.55 + rnd() * 0.5) * u; wrap(SW, x, 200 * s, (xx) => cloudL(ctx, xx, y, s * 1.1, c, prng(seed + 50 + i), side)); } }, { drift: 4 * u });
  // the far fen: a flat horizon of alder and willow in cool grey, almost lost in the mist
  layer(B, H * 0.4, H * 0.66, 0.05, (ctx, y0, h) => {
    const rnd = prng(seed + 23); const f = periodic(rnd, 6, 2); const col = mix(c.far, c.sky[2], 0.32);
    const pts = ridge(SW, H * 0.6 - y0, H * 0.035, f, rnd, 6, 1.6); ridgePath(ctx, pts, h);
    ctx.fillStyle = vgrad(ctx, H * 0.55 - y0, h, [col, mix(col, c.sky[2], 0.4)]); ctx.fill();
    for (let x = 0; x < SW; x += 6 * u) { const y = ridgeAt(pts, x) + 2; const hh = (5 + rnd() * 14) * u; ctx.beginPath(); cutBlob(ctx, x, y - hh * 0.45, (3 + rnd() * 3) * u, hh * 0.55, rnd, 0.2, 7); ctx.fillStyle = shade(col, -0.03 - rnd() * 0.04); ctx.fill(); }
    for (let i = 0; i < 9; i++) { const x = rnd() * SW; const y = ridgeAt(pts, x) + 6 * u; wrap(SW, x, 20 * u, (xx) => snagL(ctx, xx, y, (0.3 + rnd() * 0.2) * u, shade(col, -0.12), c.light, prng(seed + 230 + i), side)); }
    dryRidge(ctx, pts, mix(c.light, c.sky[2], 0.5), rnd, 1.8 * u, 0.3);
    band(ctx, 0, SW, H * 0.56 - y0, h, c.mist, 0.55);
  });
  // reedbeds and channels: gold-grey reeds, ribbons of water taking the sky, far stilt huts with a warm window
  layer(B, H * 0.5, H * 0.72, 0.12, (ctx, y0, h) => {
    const rnd = prng(seed + 24); const col = mix(c.midFar, c.sky[2], 0.25); const top = H * 0.615 - y0;
    ctx.fillStyle = vgrad(ctx, top, h, [col, shade(col, -0.05)]); ctx.fillRect(0, top, SW, h - top);
    for (let i = 0; i < 34; i++) { const x = rnd() * SW; const y = top + rnd() * (h - top) * 0.7; const w = (40 + rnd() * 120) * u; ctx.beginPath(); cutBlob(ctx, x, y, w, (2 + rnd() * 3) * u, rnd, 0.15, 10); ctx.fillStyle = rgba(mix(c.water, c.sky[2], 0.55), 0.85); ctx.fill(); ctx.fillStyle = rgba(c.sky[2], 0.55); ctx.fillRect(x - w * 0.5, y - 0.6 * u, w * 0.6, 1 * u); }
    ctx.save(); ctx.beginPath(); ctx.rect(0, top - 30 * u, SW, h); ctx.clip();
    for (let x = 0; x < SW; x += 3.2 * u) { if (rnd() < 0.35) continue; const hh = (6 + rnd() * 16) * u; ctx.strokeStyle = rgba(rnd() < 0.3 ? mix(c.reed, c.light, 0.3) : mix(c.reed, c.sky[2], 0.3), 0.8); ctx.lineWidth = 1.4 * u; ctx.beginPath(); ctx.moveTo(x, top + 4 * u); ctx.lineTo(x + (rnd() - 0.5) * 3 * u, top + 4 * u - hh); ctx.stroke(); }
    ctx.restore();
    const hc = { trunk: mix(c.trunk, c.sky[2], 0.35), path: mix(c.path, c.sky[2], 0.3), accent: mix(c.reed, c.sky[2], 0.3), water: c.water };
    for (let i = 0; i < 5; i++) { const x = rnd() * SW; wrap(SW, x, 30 * u, (xx) => stiltHut(ctx, xx, top + 6 * u, 0.5 * u, hc, prng(seed + 250 + i))); }
    band(ctx, 0, SW, top - 4 * u, h, c.mist, 0.42, 0.6);
  });
  // willows and pools: domes of fen green, reed clumps, pools that hold the pale sky, a plank causeway
  layer(B, H * 0.38, H * 0.77, 0.26, (ctx, y0, h) => {
    const rnd = prng(seed + 25); const top = H * 0.68 - y0; const col = mix(c.mid, c.sky[2], 0.12);
    ctx.fillStyle = vgrad(ctx, top - 8 * u, h, [shade(col, 0.04), shade(col, -0.08)]); ctx.beginPath(); ctx.moveTo(0, h); for (let x = 0; x <= SW; x += 10 * u) ctx.lineTo(x, top + Math.sin(x * 0.006) * 3 * u + (rnd() - 0.5) * 2 * u); ctx.lineTo(SW, h); ctx.closePath(); ctx.fill();
    for (let i = 0; i < 10; i++) { const x = rnd() * SW; const w = (70 + rnd() * 150) * u; const y = top + (8 + rnd() * 18) * u; wrap(SW, x, w, (xx) => { ctx.beginPath(); cutBlob(ctx, xx, y, w, 6 * u, rnd, 0.1, 10); ctx.fillStyle = mix(c.water, c.sky[1], 0.4); ctx.fill(); ctx.strokeStyle = rgba('#f1e3c0', 0.55); ctx.lineWidth = 1.4 * u; ctx.beginPath(); ctx.moveTo(xx - w * 0.45, y - 1.5 * u); ctx.lineTo(xx + w * 0.2, y - 1.5 * u); ctx.stroke(); }); }
    const tc = { trunk: mix(c.trunk, c.sky[2], 0.22), leaf: mix(c.midDark, c.sky[2], 0.14), light: c.light, reed: mix(c.reed, c.sky[2], 0.2), near: c.near };
    for (let i = 0; i < 20; i++) { const x = rnd() * SW; const y = top + (2 + rnd() * 10) * u; const s = (0.36 + rnd() * 0.24) * u; const r2 = prng(seed + 260 + i); wrap(SW, x, 70 * s, (xx) => { if (i % 5 === 4) snagL(ctx, xx, y, s * 1.5, mix(c.trunk, c.sky[2], 0.3), c.light, r2, side); else if (i % 3 === 2) reedsL(ctx, xx, y, s * 1.3, tc, r2, 9, 60); else willowL(ctx, xx, y, s, tc, r2, side); }); }
    // a causeway of planks on posts running off across a channel
    for (let k = 0; k < 2; k++) { const x0 = rnd() * SW; const y = top + 12 * u; ctx.fillStyle = mix(c.trunk, c.sky[2], 0.3); for (let j = 0; j < 9; j++) { const px = x0 + j * 14 * u; wrap(SW, px, 10 * u, (xx) => { ctx.fillRect(xx, y - 6 * u, 2.4 * u, 12 * u); ctx.fillRect(xx - 6 * u, y - 7 * u, 16 * u, 2.4 * u); }); } }
    band(ctx, 0, SW, top - 30 * u, h, c.mist, 0.5, 0.55);
  });
  // the near bank: reeds, a willow, a snag, a lantern post on the causeway with a warm pane
  layer(B, H * 0.16, H * 0.8, 0.55, (ctx, y0, h) => {
    const rnd = prng(seed + 26); const by = H * 0.735 - y0; const f = periodic(rnd, 3);
    const pts = ridge(SW, by + 6 * u, 12 * u, f, rnd); ridgePath(ctx, pts, h);
    ctx.fillStyle = vgrad(ctx, by - 20 * u, h, [shade(c.near, 0.1), c.near]); ctx.fill();
    dryRidge(ctx, pts, mix(c.near, c.light, 0.35), rnd, 2.6 * u, 0.45);
    const nc = { trunk: c.trunk, leaf: shade(c.leaf, -0.04), light: c.light, reed: c.reed, near: c.near, path: c.path, accent: c.reed, water: c.water };
    const props = Math.round(SW / (210 * u));
    for (let i = 0; i < props; i++) {
      const x = (i + 0.2 + rnd() * 0.6) * (SW / props); const s = (0.85 + rnd() * 0.45) * u; const y = ridgeAt(pts, x) + (6 + rnd() * 6) * u; const kind = rnd(); const r2 = prng(seed + 620 + i);
      wrap(SW, x, 150 * s, (xx) => { if (kind < 0.4) willowL(ctx, xx, y, s * 1.25, nc, r2, side); else if (kind < 0.55) stiltHut(ctx, xx, y, s * 1.2, nc, r2); else if (kind < 0.7) snagL(ctx, xx, y, s * 1.2, c.trunk, c.light, r2, side); else reedsL(ctx, xx, y, s * 1.4, nc, r2); });
    }
    for (let i = 0; i < 2; i++) { const x = SW * (0.12 + i * 0.5) + rnd() * 80 * u; const y = ridgeAt(pts, x) + 12 * u; wrap(SW, x, 30 * u, (xx) => { ctx.fillStyle = c.trunk; ctx.fillRect(xx - 2.4 * u, y - 78 * u, 4.8 * u, 78 * u); ctx.fillRect(xx - 2.4 * u, y - 78 * u, 16 * u, 3.4 * u); glow(ctx, xx + 11 * u, y - 66 * u, 26 * u, '#f2c56b', 0.4); ctx.fillRect(xx + 6 * u, y - 74 * u, 10 * u, 14 * u); ctx.fillStyle = '#f2c56b'; ctx.fillRect(xx + 7.5 * u, y - 72 * u, 7 * u, 10 * u); });
      // A5b: the lamp's pane and its breathing halo, for the light Gulmar drinks (bd.lamps; drawSceneAmbient dims them by bd.drain)
      B.lamps.push({ x: x + 11 * u, y: y0 + y - 67 * u, factor: 0.55, w: 7 * u, h: 10 * u });
      B.amb.flicker.push({ img: haloSprite(`h|fenlamp|${u}`, 60 * u, '#f2c56b', 0.5), x: x + 11 * u, y: y0 + y - 67 * u, a: 0.55, rate: 5.5, ph: i * 2, factor: 0.55 }); }
  });
  // the causeway: wet earth, a muddy track, puddles that hold the sky, sedge on the verges
  layer(B, H * 0.7, H, 1, (ctx, y0, h) => {
    const rnd = prng(seed + 27); const top = 0.04 * H; const fe = periodic(rnd, 3);
    ctx.beginPath(); ctx.moveTo(0, h); for (let x = 0; x <= SW; x += 8) ctx.lineTo(x, top + fe(x / SW) * 5 * u + (rnd() - 0.5) * 2 * u); ctx.lineTo(SW, h); ctx.closePath();
    ctx.fillStyle = vgrad(ctx, top - 6 * u, h, [mix(c.near, c.ground, 0.55), c.ground, c.groundDark]); ctx.fill(); ctx.save(); ctx.clip();
    strokes(ctx, rnd, 0, 0, SW, h, [shade(c.ground, 0.16), c.groundDark, mix(c.ground, c.light, 0.18)], Math.round(SW * 0.6), 26 * u, 0.2, 3 * u, 0.12);
    ctx.restore();
    const ry = gy - y0 - 14 * u; const rh = 40 * u;
    road(ctx, SW, ry, rh, c, rnd, u, side);
    for (let i = 0; i < 18; i++) { const x = rnd() * SW; const y = ry + rh * (0.15 + rnd() * 0.8); const w = (16 + rnd() * 34) * u; ctx.beginPath(); cutBlob(ctx, x, y, w, 3.2 * u, rnd, 0.15, 9); ctx.fillStyle = mix(c.water, c.sky[1], 0.35); ctx.fill(); ctx.fillStyle = rgba('#f1e3c0', 0.5); ctx.fillRect(x - w * 0.4, y - 1 * u, w * 0.45, 1.1 * u); }
    for (let i = 0; i < 8; i++) { const x = rnd() * SW; const y = ry + rh + (h - ry - rh) * (0.3 + rnd() * 0.5); const w = (40 + rnd() * 70) * u; ctx.beginPath(); cutBlob(ctx, x, y, w, 5 * u, rnd, 0.12, 10); ctx.fillStyle = mix(c.water, c.groundDark, 0.35); ctx.fill(); ctx.fillStyle = rgba(c.sky[2], 0.4); ctx.fillRect(x - w * 0.5, y - 1.5 * u, w * 0.5, 1.2 * u); }
    verge(ctx, SW, ry - 2 * u, 10 * u, c, rnd, u, SW / (13 * u));
    verge(ctx, SW, ry + rh + (h - ry - rh) * 0.45, (h - ry - rh) * 0.9, c, rnd, u, SW / (10 * u));
  });
  const fg = mix(lg.ink, c.near, 0.4); const fgLit = mix(fg, c.light, 0.2);
  clumps(B, B.amb.fore, 9, H * 1.01, 8 * u, 1.6, (i, rnd) => clumpSprite(`f2|${i}|${u}`, u * (1 + rnd() * 0.5), [shade(fg, -0.25), fg, mix(fg, c.groundDark, 0.5), fgLit], prng(seed + 760 + i), 24, 40, 124, 30, 0.45, c.trunk), 0.12, seed + 73);
  clumps(B, B.amb.sway, 12, H * 0.88, 30 * u, 1, (i, rnd) => clumpSprite(`v2|${i % 5}|${u}`, u * 0.8, [shade(c.groundDark, -0.12), c.groundDark, mix(c.reed, c.groundDark, 0.4), mix(c.reed, c.light, 0.15)], prng(seed + 780 + i), 12, 14, 44, 12, 0.35, c.trunk), 0.1, seed + 74);
  // fen haze: two low strips drifting over the water at different speeds; glints on the pools and channels
  B.amb.haze.push({ cv: hazeStrip(B, 90 * u, c.mist, 26, seed + 81), y: H * 0.58, factor: 0.1, drift: 5 * u, a: 0.45, ph: 0 });
  B.amb.haze.push({ cv: hazeStrip(B, 70 * u, c.mist, 18, seed + 82, 120), y: H * 0.66, factor: 0.22, drift: -3 * u, a: 0.35, ph: 2 });
  { const rnd = prng(seed + 83); for (let i = 0; i < 26; i++) B.amb.glints.push({ x: rnd() * SW, y: H * (0.64 + rnd() * 0.08), w: (6 + rnd() * 16) * u, h: 1.2 * u, factor: i % 2 ? 0.12 : 0.26, a: 0.7, sp: 1.2 + rnd() * 1.6, ph: rnd() * 10 }); }
  birds(B, 3, 0.14, 0.34, mix(lg.dusk, lg.ink, 0.3), 1.25, 1);
  return { near: c.near, leaf: c.leaf, light: c.light, accent: '#a9c49a', ui: { tint: '#7fae96' }, grade: 'rgba(120,150,140,0.06)', stone: c.stone };
};

/** A reed-thatched hut on stilts over the fen, with one warm window. */
function stiltHut(ctx, x, y, s, c, rnd) {
  ctx.strokeStyle = c.trunk; ctx.lineWidth = 3 * s; ctx.lineCap = 'round';
  for (const dx of [-16, -5, 6, 17]) { ctx.beginPath(); ctx.moveTo(x + dx * s, y + 4 * s); ctx.lineTo(x + dx * s * 0.9, y - 26 * s); ctx.stroke(); }
  ctx.fillStyle = shade(c.path, -0.25); ctx.fillRect(x - 24 * s, y - 30 * s, 48 * s, 5 * s);
  ctx.fillStyle = mix(c.path, '#8a7550', 0.4); ctx.fillRect(x - 18 * s, y - 52 * s, 36 * s, 22 * s);
  ctx.fillStyle = '#f2c56b'; ctx.fillRect(x + 2 * s, y - 46 * s, 7 * s, 8 * s);
  ctx.fillStyle = mix(c.accent, '#b8a46a', 0.5);
  ctx.beginPath(); ctx.moveTo(x - 27 * s, y - 50 * s); ctx.quadraticCurveTo(x - 6 * s, y - 80 * s, x + 2 * s, y - 84 * s); ctx.quadraticCurveTo(x + 10 * s, y - 78 * s, x + 28 * s, y - 50 * s); ctx.closePath(); ctx.fill();
  strokes(ctx, rnd, x - 22 * s, y - 78 * s, 44 * s, 26 * s, [shade(c.accent, -0.35)], 10, 10 * s, 0.35, 1.4 * s, 1.4);
  ctx.fillStyle = rgba(c.water || '#4f8a8b', 0.6); ctx.fillRect(x - 30 * s, y + 3 * s, 60 * s, 2.5 * s);
}

// ================================================================== interiors (style guide 2.3: a lamp or hearth is the key)
// An interior is painted twice with the same geometry (the same seeds): once in its shadow paint, once in its lit paint;
// the lit picture is laid over the shadow one through a soft falloff round the key light, so walls, pillars and floor take
// the lamp's warmth near it and sink into umber-violet away from it. Shapes are lit on the side that faces the lamp.
/** A paint set of an interior: each named paint in its lit or its shadow value (the shadow mixes toward the key's shade). */
function paints(base, key, lit) {
  const out = {};
  for (const [k, v] of Object.entries(base)) out[k] = lit ? mix(shade(v, 0.08), key.lit, 0.22) : mix(shade(v, -0.5), key.shade, 0.42);
  out.lit = lit; out.glowA = lit ? 1 : 0.25; return out;
}
/** The shadow and the lit picture of a room composed through a falloff ellipse round the light (Lx, Ly, Rx, Ry). */
function litRoom(B, paintRoom, base, Lx, Ly, Rx, Ry, seed) {
  const { W, H } = B; const key = B.def.key;
  const dark = canvas(W, H); paintRoom(dark.getContext('2d'), paints(base, key, false), prng(seed));
  const lit = canvas(W, H); const lc = lit.getContext('2d'); paintRoom(lc, paints(base, key, true), prng(seed));
  lc.globalCompositeOperation = 'destination-in';
  lc.save(); lc.translate(Lx, Ly); lc.scale(1, Ry / Rx);
  const g = lc.createRadialGradient(0, 0, 0, 0, 0, Rx); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.35, 'rgba(0,0,0,0.82)'); g.addColorStop(0.7, 'rgba(0,0,0,0.3)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  lc.fillStyle = g; lc.fillRect(-Rx, -Rx, Rx * 2, Rx * 2); lc.restore();
  const dc = dark.getContext('2d'); dc.drawImage(lit, 0, 0);
  return dark;
}
/** Brick courses over a box: rows of hand-cut bricks in two or three tones, mortar showing between, a lit top edge per row. */
function bricks(ctx, x0, y0, w, h, bw, bh, cols, mortar, litCol, rnd, curve = 0) {
  ctx.fillStyle = mortar; ctx.fillRect(x0, y0, w, h);
  for (let r = 0, y = y0; y < y0 + h; r++, y += bh) {
    const off = (r % 2) * bw * 0.5;
    for (let x = x0 - off; x < x0 + w; x += bw) {
      const k = rnd(); ctx.fillStyle = cols[Math.floor(k * cols.length)];
      const yy = y + (curve ? Math.sin(((x - x0) / w) * Math.PI) * -curve : 0);
      ctx.beginPath(); ctx.rect(x + 1.2, yy + 1.2, bw - 2.4 - rnd() * 1.2, bh - 2.4); ctx.fill();
      if (rnd() < 0.5) { ctx.fillStyle = rgba(litCol, 0.18); ctx.fillRect(x + 1.2, yy + 1.2, bw - 3, 1.4); }
    }
  }
}
/** Ashlar: big hand-cut stone blocks in rows, each in its own tone, the joints dark, a lit edge on the side toward the light. */
function ashlar(ctx, x0, y0, w, h, bw, bh, cols, joint, litCol, rnd, side) {
  ctx.fillStyle = joint; ctx.fillRect(x0, y0, w, h);
  for (let r = 0, y = y0; y < y0 + h; r++, y += bh) {
    const off = (r % 2) * bw * (0.35 + rnd() * 0.3);
    for (let x = x0 - off; x < x0 + w; x += bw * (0.75 + rnd() * 0.5)) {
      const bwi = bw * (0.7 + rnd() * 0.5); ctx.fillStyle = cols[Math.floor(rnd() * cols.length)];
      cutPoly(ctx, [[x + 2, y + 2], [x + bwi - 2, y + 2], [x + bwi - 2, y + bh - 2], [x + 2, y + bh - 2]], rnd, 2.2); ctx.fill();
      ctx.fillStyle = rgba(litCol, 0.16); ctx.fillRect(side > 0 ? x + bwi - 6 : x + 2, y + 3, 4, bh - 6);
      ctx.fillStyle = rgba(litCol, 0.1); ctx.fillRect(x + 3, y + 2, bwi - 6, 2.5);
    }
  }
}
/** A vault's arch (a rib or a recess mouth) from x0 to x1 on springing line y, rising to crown; thickness t. */
function archPath(ctx, x0, x1, y, crown, t) {
  const cx = (x0 + x1) / 2;
  ctx.beginPath(); ctx.moveTo(x0, y); ctx.quadraticCurveTo(x0, crown, cx, crown); ctx.quadraticCurveTo(x1, crown, x1, y);
  ctx.lineTo(x1 - t, y); ctx.quadraticCurveTo(x1 - t, crown + t, cx, crown + t); ctx.quadraticCurveTo(x0 + t, crown + t, x0 + t, y); ctx.closePath();
}
/** A recess under an arch: the dark mouth from x0 to x1, from its crown down to the floor at y1. */
function recessPath(ctx, x0, x1, y, crown, y1) { const cx = (x0 + x1) / 2; ctx.beginPath(); ctx.moveTo(x0, y1); ctx.lineTo(x0, y); ctx.quadraticCurveTo(x0, crown, cx, crown); ctx.quadraticCurveTo(x1, crown, x1, y); ctx.lineTo(x1, y1); ctx.closePath(); }
/** A square pillar with a plinth and a capital, lit on the side toward the light (side). */
function pillar(ctx, x, y0, y1, w, P, rnd, side) {
  lit3(ctx, () => { ctx.beginPath(); ctx.rect(x - w / 2, y0, w, y1 - y0); }, x - w / 2, x + w / 2, P.stone, P.light, P.shadow, side, 0.3, 0.34);
  ctx.fillStyle = shade(P.stone, -0.12); ctx.fillRect(x - w * 0.62, y1 - 14, w * 1.24, 14); ctx.fillRect(x - w * 0.62, y0, w * 1.24, 10);
  ctx.fillStyle = rgba(P.light, 0.22); ctx.fillRect(x - w * 0.62, y0, w * 1.24, 2); ctx.fillRect(x - w * 0.62, y1 - 14, w * 1.24, 2);
  ctx.strokeStyle = rgba(P.ink, 0.25); ctx.lineWidth = 1; for (let y = y0 + 28; y < y1 - 18; y += 26 + rnd() * 8) { ctx.beginPath(); ctx.moveTo(x - w / 2 + 2, y); ctx.lineTo(x + w / 2 - 2, y + (rnd() - 0.5) * 2); ctx.stroke(); }
}
/** A barrel on its end: staves in three values toward the light, iron hoops, a lit rim. */
function barrel(ctx, x, y, s, P, side, rnd) {
  const w = 24 * s; const h = 40 * s;
  const path = () => { ctx.beginPath(); ctx.moveTo(x - w * 0.86, y); ctx.quadraticCurveTo(x - w * 1.08, y - h / 2, x - w * 0.86, y - h); ctx.lineTo(x + w * 0.86, y - h); ctx.quadraticCurveTo(x + w * 1.08, y - h / 2, x + w * 0.86, y); ctx.closePath(); };
  lit3(ctx, path, x - w, x + w, P.wood, P.light, P.shadow, side, 0.3, 0.34);
  ctx.strokeStyle = rgba(P.ink, 0.35); ctx.lineWidth = 1 * s; for (const k of [-0.5, -0.15, 0.2, 0.55]) { ctx.beginPath(); ctx.moveTo(x + k * w, y - 1); ctx.quadraticCurveTo(x + k * w * 1.18, y - h / 2, x + k * w, y - h + 1); ctx.stroke(); }
  ctx.strokeStyle = P.iron; ctx.lineWidth = 3 * s; for (const k of [0.18, 0.82]) { ctx.beginPath(); ctx.moveTo(x - w * 0.97, y - h * k); ctx.quadraticCurveTo(x, y - h * k + 2 * s, x + w * 0.97, y - h * k); ctx.stroke(); }
  ctx.fillStyle = shade(P.wood, -0.2); ctx.beginPath(); ctx.ellipse(x, y - h, w * 0.86, 5 * s, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba(P.light, 0.28); ctx.beginPath(); ctx.ellipse(x + side * w * 0.2, y - h - 0.5 * s, w * 0.5, 2.2 * s, 0, 0, TAU); ctx.fill();
}
/** A plank crate with battens, lit on its light side. */
function crate(ctx, x, y, w, h, P, side) {
  lit3(ctx, () => { ctx.beginPath(); ctx.rect(x - w / 2, y - h, w, h); }, x - w / 2, x + w / 2, P.wood2, P.light, P.shadow, side, 0.28, 0.3);
  ctx.fillStyle = rgba(P.ink, 0.3); for (let k = 1; k < 4; k++) ctx.fillRect(x - w / 2, y - h + (h * k) / 4, w, 1.2);
  ctx.fillStyle = shade(P.wood2, -0.25); ctx.fillRect(x - w / 2, y - h, w, 3); ctx.fillRect(x - w / 2, y - 3, w, 3);
  ctx.save(); ctx.beginPath(); ctx.rect(x - w / 2, y - h, w, h); ctx.clip(); ctx.strokeStyle = shade(P.wood2, -0.25); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - w / 2, y - 2); ctx.lineTo(x + w / 2, y - h + 2); ctx.stroke(); ctx.restore();
}
/** A grain sack slumped against a wall. */
function sack(ctx, x, y, s, P, side, rnd) {
  const path = () => { ctx.beginPath(); cutBlob(ctx, x, y - 13 * s, 14 * s, 14 * s, rnd, 0.12, 9); ctx.moveTo(x - 6 * s, y - 25 * s); ctx.lineTo(x, y - 33 * s); ctx.lineTo(x + 6 * s, y - 25 * s); };
  lit3(ctx, path, x - 14 * s, x + 14 * s, P.cloth, P.light, P.shadow, side, 0.3, 0.32);
  ctx.strokeStyle = rgba(P.ink, 0.4); ctx.lineWidth = 1.4 * s; ctx.beginPath(); ctx.moveTo(x - 5 * s, y - 26 * s); ctx.lineTo(x + 5 * s, y - 26 * s); ctx.stroke();
}
/** Shelves across a recess with jars and bottles in a few earth colours. */
function shelves(ctx, x0, x1, y0, n, gap, P, rnd, side) {
  for (let i = 0; i < n; i++) {
    const y = y0 + i * gap;
    ctx.fillStyle = P.wood; ctx.fillRect(x0, y, x1 - x0, 5); ctx.fillStyle = rgba(P.light, 0.25); ctx.fillRect(x0, y, x1 - x0, 1.4);
    for (let x = x0 + 6; x < x1 - 10; x += 9 + rnd() * 10) {
      if (rnd() < 0.25) continue;
      const jh = 10 + rnd() * 14; const jw = 6 + rnd() * 5; const col = [P.jar1, P.jar2, P.jar3][Math.floor(rnd() * 3)];
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - jw / 2, y); ctx.quadraticCurveTo(x - jw * 0.62, y - jh * 0.6, x - jw * 0.25, y - jh); ctx.lineTo(x + jw * 0.25, y - jh); ctx.quadraticCurveTo(x + jw * 0.62, y - jh * 0.6, x + jw / 2, y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = rgba(P.light, 0.35); ctx.fillRect(x + side * jw * 0.18 - 1, y - jh * 0.8, 2, jh * 0.5);
    }
  }
}
/** Flagstones in perspective from the wall's foot (y0) to the bottom (y1), the joints converging on vx. */
function flagstones(ctx, W, y0, y1, vx, P, rnd) {
  ctx.fillStyle = vgrad(ctx, y0, y1, [P.floorFar, P.floor, P.floorNear]); ctx.fillRect(0, y0, W, y1 - y0);
  ctx.strokeStyle = rgba(P.ink, 0.42); ctx.lineWidth = 1.6;
  for (let k = 0, y = y0 + 6; y < y1; k++) { ctx.beginPath(); ctx.moveTo(0, y + (rnd() - 0.5) * 2); ctx.lineTo(W, y + (rnd() - 0.5) * 2); ctx.stroke(); y += 8 + k * k * 2.2; }
  for (let i = -14; i <= 14; i++) { const xb = vx + i * W * 0.09; ctx.beginPath(); ctx.moveTo(vx + (xb - vx) * 0.32, y0); ctx.lineTo(xb + (rnd() - 0.5) * 8, y1); ctx.stroke(); }
  strokes(ctx, rnd, 0, y0, W, y1 - y0, [shade(P.floor, 0.14), shade(P.floor, -0.16)], 260, 26, 0.18, 3, 0.15);
}
/** A hanging iron chain from (x, y0) down to y1 with a slight sag, links in two values. */
function chainL(ctx, x, y0, y1, s, P, sway = 0) {
  for (let y = y0, i = 0; y < y1; y += 7 * s, i++) { const xx = x + Math.sin((y - y0) / (y1 - y0) * Math.PI) * sway; ctx.strokeStyle = i % 2 ? P.iron : shade(P.iron, 0.2); ctx.lineWidth = 2.2 * s; ctx.beginPath(); if (i % 2) ctx.ellipse(xx, y + 3.5 * s, 1.4 * s, 4 * s, 0, 0, TAU); else ctx.ellipse(xx, y + 3.5 * s, 3.4 * s, 4 * s, 0, 0, TAU); ctx.stroke(); }
}
/** Roots hanging through a crack: thin tapering strands in umber. */
function roots(ctx, x, y, s, P, rnd, n = 6) {
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) { const len = (30 + rnd() * 70) * s; const dx = (rnd() - 0.5) * 30 * s; ctx.strokeStyle = i % 2 ? P.root : shade(P.root, 0.15); ctx.lineWidth = (1.2 + rnd() * 2.2) * s; ctx.beginPath(); ctx.moveTo(x + dx, y); ctx.quadraticCurveTo(x + dx + (rnd() - 0.5) * 20 * s, y + len * 0.5, x + dx + (rnd() - 0.5) * 14 * s, y + len); ctx.stroke(); }
}
/** A hanging iron lantern sprite (glass lit from within) and its halo sprite, for the ambient flicker. */
function lanternSprites(u, glass = '#f6d48a') {
  const lamp = sprite(`lamp|${u}|${glass}`, 34 * u, 52 * u, 17 * u, 6 * u, (c) => {
    c.fillStyle = '#2b2118'; c.fillRect(-1.2 * u, -6 * u, 2.4 * u, 8 * u);
    c.beginPath(); c.moveTo(-9 * u, 4 * u); c.lineTo(9 * u, 4 * u); c.lineTo(6 * u, -1 * u); c.lineTo(-6 * u, -1 * u); c.closePath(); c.fill();
    c.fillStyle = glass; c.fillRect(-7 * u, 4 * u, 14 * u, 22 * u);
    c.fillStyle = '#fff4d6'; c.fillRect(-2.5 * u, 10 * u, 5 * u, 10 * u);
    c.fillStyle = '#2b2118'; for (const x of [-8, -1, 6]) c.fillRect(x * u, 4 * u, 2 * u, 22 * u);
    c.fillRect(-9 * u, 25 * u, 18 * u, 3.5 * u); c.fillRect(-4 * u, 28.5 * u, 8 * u, 3 * u);
  });
  return lamp;
}
const haloSprite = (key, r, col, a = 1) => sprite(key, r * 2, r * 2, r, r, (c) => glow(c, 0, 0, r, col, a, r, 0.3));

// ------------------------------------------------------------------ the Harrow Cellars: sunken storerooms under a burned manor
const CELLAR = {
  brick: '#6e4c34', brick2: '#5e4230', brick3: '#7c5a3c', mortar: '#3a2a20', stone: '#7c6c58', wood: '#6b4a2e', wood2: '#7d5a38', iron: '#3a3634',
  cloth: '#b8a27a', jar1: '#8a6a44', jar2: '#5d7a5a', jar3: '#a8946a', floor: '#6a5a48', floorFar: '#4a3e34', floorNear: '#58493a', recess: '#2a1e18',
  root: '#4a3424', ink: '#1c1612', light: '#f4c77c', shadow: '#2a1c26', soot: '#241a16',
};
BUILD.cellars = (B) => {
  const { W, H, u, gy } = B; const key = B.def.key; const Lx = W * key.x; const Ly = H * key.y; const seed = B.seed;
  const wallBase = H * 0.71; const crown = H * 0.07;
  const bays = [0.0, 0.2, 0.41, 0.62, 0.82, 1.03];
  const paintRoom = (ctx, P, rnd) => {
    // the vault: brick courses bending over, sooted toward the crown (the manor burned above)
    bricks(ctx, 0, 0, W, wallBase, 34 * u, 15 * u, [P.brick, P.brick2, P.brick3], P.mortar, P.light, rnd);
    ctx.fillStyle = vgrad(ctx, 0, H * 0.3, [rgba(P.soot, 0.85), rgba(P.soot, 0)]); ctx.fillRect(0, 0, W, H * 0.3);
    // bays: recesses under arches between pillars, each holding the cellar's stores
    for (let i = 0; i < bays.length - 1; i++) {
      const x0 = W * bays[i] + 26 * u; const x1 = W * bays[i + 1] - 26 * u; const spring = H * 0.3; const top = crown + H * 0.08;
      recessPath(ctx, x0, x1, spring, top, wallBase); ctx.fillStyle = P.recess; ctx.fill();
      ctx.save(); recessPath(ctx, x0, x1, spring, top, wallBase); ctx.clip();
      bricks(ctx, x0, top, x1 - x0, wallBase - top, 26 * u, 12 * u, [shade(P.brick, -0.35), shade(P.brick2, -0.35)], shade(P.mortar, -0.3), P.light, rnd);
      ctx.fillStyle = vgrad(ctx, top, wallBase, [rgba(P.recess, 0.75), rgba(P.recess, 0.35), rgba(P.recess, 0.55)]); ctx.fillRect(x0, top, x1 - x0, wallBase - top);
      const side = Lx > (x0 + x1) / 2 ? 1 : -1;
      if (i === 0) { // the broken stair down from the manor, a hole in the vault over it
        for (let k = 0; k < 9; k++) { const sx = x0 + k * 16 * u; const sy = H * 0.36 + k * 18 * u; ctx.fillStyle = k % 2 ? P.stone : shade(P.stone, -0.1); ctx.fillRect(sx, sy, x1 - sx, 18 * u); ctx.fillStyle = rgba(P.light, 0.2); ctx.fillRect(sx, sy, x1 - sx, 2 * u); }
      } else if (i === 1) { shelves(ctx, x0 + 8 * u, x1 - 8 * u, H * 0.36, 3, 52 * u, P, rnd, side); for (let k = 0; k < 3; k++) sack(ctx, x0 + (26 + k * 34) * u, wallBase, u * (0.9 + rnd() * 0.3), P, side, rnd); }
      else if (i === 2) { // a bricked-up door with an iron-banded leaf, half open onto dark
        const dx = (x0 + x1) / 2; const dw = 62 * u; const dt = H * 0.4;
        ctx.fillStyle = shade(P.recess, -0.4); ctx.beginPath(); ctx.moveTo(dx - dw / 2, wallBase); ctx.lineTo(dx - dw / 2, dt + 20 * u); ctx.quadraticCurveTo(dx, dt - 8 * u, dx + dw / 2, dt + 20 * u); ctx.lineTo(dx + dw / 2, wallBase); ctx.closePath(); ctx.fill();
        lit3(ctx, () => { ctx.beginPath(); ctx.moveTo(dx - dw / 2, wallBase); ctx.lineTo(dx - dw / 2, dt + 20 * u); ctx.lineTo(dx - dw * 0.05, dt + 4 * u); ctx.lineTo(dx - dw * 0.05, wallBase); ctx.closePath(); }, dx - dw / 2, dx, P.wood, P.light, P.shadow, side);
        ctx.fillStyle = P.iron; for (const k of [0.25, 0.6, 0.85]) ctx.fillRect(dx - dw / 2, dt + (wallBase - dt) * k, dw * 0.45, 4 * u);
      } else if (i === 3) { // barrels and crates stacked to the arch
        barrel(ctx, x0 + 40 * u, wallBase, u, P, side, rnd); barrel(ctx, x0 + 92 * u, wallBase, u * 1.05, P, side, rnd); barrel(ctx, x0 + 66 * u, wallBase - 42 * u, u * 0.95, P, side, rnd);
        crate(ctx, x1 - 44 * u, wallBase, 58 * u, 46 * u, P, side); crate(ctx, x1 - 52 * u, wallBase - 46 * u, 46 * u, 38 * u, P, side);
      } else { // a ledge of candles (the cultists keep them lit) and a passage on into the dark
        ctx.fillStyle = shade(P.recess, -0.55); recessPath(ctx, x0 + (x1 - x0) * 0.36, x1 - (x1 - x0) * 0.12, H * 0.44, H * 0.36, wallBase); ctx.fill();
        roots(ctx, (x0 + x1) / 2, top + 4 * u, u, P, rnd, 7);
        const ly = wallBase - 58 * u; ctx.fillStyle = P.stone; ctx.fillRect(x0, ly, (x1 - x0) * 0.32, 7 * u); ctx.fillStyle = rgba(P.light, 0.3); ctx.fillRect(x0, ly, (x1 - x0) * 0.32, 1.6 * u);
        B.candles = x0 + (x1 - x0) * 0.16;
        for (let k = 0; k < 5; k++) { const cx = x0 + (10 + k * 13) * u; const ch = (10 + rnd() * 14) * u; ctx.fillStyle = mix(P.cloth, '#f1e3c0', 0.4); ctx.fillRect(cx - 2.6 * u, ly - ch, 5.2 * u, ch); ctx.fillStyle = rgba('#e8d6a8', 0.8); ctx.fillRect(cx - 3.4 * u, ly - 2 * u, 6.8 * u, 2 * u); if (P.lit) { ctx.fillStyle = '#f6c47a'; ctx.beginPath(); ctx.ellipse(cx, ly - ch - 4 * u, 2 * u, 4.4 * u, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff4d6'; ctx.beginPath(); ctx.ellipse(cx, ly - ch - 3 * u, 1 * u, 2 * u, 0, 0, TAU); ctx.fill(); } }
      }
      ctx.restore();
      ctx.fillStyle = P.stone; archPath(ctx, x0 - 6 * u, x1 + 6 * u, spring, top - 10 * u, 16 * u); ctx.fill();
      ctx.fillStyle = rgba(P.light, 0.22); archPath(ctx, x0 - 6 * u, x1 + 6 * u, spring, top - 10 * u, 3 * u); ctx.fill();
    }
    for (let i = 1; i < bays.length - 1; i++) { const x = W * bays[i]; pillar(ctx, x, H * 0.08, wallBase + 6 * u, 46 * u, P, rnd, Lx > x ? 1 : -1); }
    // the floor: flagstones toward the viewer, straw, a drain grate and a puddle under the lamp
    flagstones(ctx, W, wallBase, H, Lx, { ...P, floor: P.floor, floorFar: P.floorFar, floorNear: P.floorNear }, rnd);
    ctx.fillStyle = vgrad(ctx, wallBase - 2 * u, wallBase + 26 * u, [rgba(P.ink, 0.55), rgba(P.ink, 0)]); ctx.fillRect(0, wallBase - 2 * u, W, 28 * u);
    for (let i = 0; i < 90; i++) { const x = rnd() * W; const y = wallBase + rnd() * (H - wallBase); ctx.strokeStyle = rgba(P.cloth, 0.5); ctx.lineWidth = 1.2 * u; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rnd() - 0.5) * 12 * u, y + (rnd() - 0.5) * 3 * u); ctx.stroke(); }
    ctx.fillStyle = rgba(shade(P.floor, -0.3), 0.6); ctx.beginPath(); cutBlob(ctx, Lx + 10 * u, H * 0.86, 70 * u, 8 * u, rnd, 0.15, 11); ctx.fill();
    ctx.fillStyle = rgba(P.light, P.lit ? 0.55 : 0.12); ctx.beginPath(); cutBlob(ctx, Lx + 4 * u, H * 0.856, 34 * u, 2.6 * u, rnd, 0.2, 9); ctx.fill();
  };
  const room = litRoom(B, paintRoom, CELLAR, Lx, H * 0.52, W * 0.68, H * 0.66, seed + 1);
  const lamp = lanternSprites(u); const lampY = Ly - 8 * u;
  sky(B, (ctx) => {
    ctx.drawImage(room, 0, 0);
    const rnd = prng(seed + 2);
    // the cold shaft from the broken vault over the stair: daylight through dust, landing on the floor by the stair's foot
    const sx0 = W * 0.04; const sx1 = W * 0.13; const fx0 = W * 0.13; const fx1 = W * 0.3;
    const g = ctx.createLinearGradient(0, 0, W * 0.12, H * 0.8); g.addColorStop(0, 'rgba(198,221,216,0.34)'); g.addColorStop(0.7, 'rgba(198,221,216,0.12)'); g.addColorStop(1, 'rgba(198,221,216,0.05)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(sx0, 0); ctx.lineTo(sx1, 0); ctx.lineTo(fx1, gy); ctx.lineTo(fx0, gy); ctx.closePath(); ctx.fill();
    glow(ctx, (fx0 + fx1) / 2, gy + 4 * u, (fx1 - fx0) * 0.75, '#c6ddd8', 0.32, 14 * u);
    ctx.fillStyle = '#c6ddd8'; ctx.beginPath(); cutBlob(ctx, (sx0 + sx1) / 2, 4 * u, (sx1 - sx0) * 0.6, 16 * u, rnd, 0.3, 9); ctx.fill(); // the hole
    roots(ctx, (sx0 + sx1) / 2, 8 * u, u, { root: '#2e2018' }, rnd, 8);
    // the lamp's warm pool on the floor and on the wall behind the fight
    glow(ctx, Lx, gy + 6 * u, W * 0.3, key.lit, 0.26, 40 * u, 0.4);
    glow(ctx, Lx, H * 0.44, W * 0.24, key.lit, 0.12, H * 0.26, 0.3);
    glow(ctx, B.candles, gy - 10 * u, 90 * u, '#f6c47a', 0.14, 24 * u, 0.4);
    // the lamp on its chain (its halo breathes in the ambient pass), the pillars' edges at the screen sides framing the room
    chainL(ctx, Lx, 0, lampY - 2 * u, u * 1.2, { iron: '#2e2a28' });
    ctx.save(); ctx.translate(Lx, lampY); ctx.scale(1.45, 1.45); ctx.drawImage(lamp.cv, -lamp.ox, -lamp.oy); ctx.restore();
    const P = paints(CELLAR, key, false);
    for (const x of [-12 * u, W + 12 * u]) { ctx.fillStyle = shade(P.stone, -0.2); ctx.fillRect(x - 34 * u, 0, 68 * u, H); ctx.fillStyle = rgba(key.lit, 0.08); ctx.fillRect(x < W / 2 ? x + 30 * u : x - 34 * u, 0, 4 * u, H); }
    roots(ctx, W * 0.72, 0, u * 0.9, { root: '#2a1c14' }, rnd, 5);
    grain(ctx, rnd, 0, 0, W, H, 1400, 0.035, 7 * u);
  });
  B.amb.flicker.push({ img: haloSprite(`h|cel|${u}`, 160 * u, key.lit, 0.55), x: Lx, y: lampY + 22 * u, a: 0.55, rate: 7, ph: 1 });
  B.amb.flicker.push({ img: haloSprite(`h|candle|${u}`, 46 * u, '#f6c47a', 0.75), x: B.candles, y: wallBase - 66 * u, a: 0.8, rate: 9, ph: 3 });
  B.amb.moteBox = [0.05, 0.05, 0.3, 0.78];
  return { near: '#3a2a20', leaf: '#5d6a44', light: key.lit, accent: '#d9a441', ui: { tint: '#d9a441' }, grade: 'rgba(242,190,110,0.05)', stone: CELLAR.stone };
};

// ------------------------------------------------------------------ the Harrow Cellars' strongroom: Warden Belk's
// The manor's undercroft, where the rents were counted: a great hearth in the back wall is the key light (the boss stands
// before it, rimmed by the fire); the ledger desk, iron-bound strongboxes, a spilled coin sack, shackles on the wall,
// the manor's scorched hangings, the raised portcullis the hero came in by.
BUILD['cellars-boss'] = (B) => {
  const { W, H, u, gy } = B; const key = B.def.key; const Lx = W * key.x; const seed = B.seed;
  const wallBase = H * 0.69; const hx = Lx; const hw = W * 0.2; const hTop = H * 0.44;
  const base = { ...CELLAR, brick: '#6a4a34', brick2: '#5a402e', stone: '#857258', cloth: '#a88a52', gold: '#d9a441' };
  const paintRoom = (ctx, P, rnd) => {
    bricks(ctx, 0, 0, W, wallBase, 38 * u, 16 * u, [P.brick, P.brick2, P.brick3], P.mortar, P.light, rnd);
    ctx.fillStyle = vgrad(ctx, 0, H * 0.34, [rgba(P.soot, 0.9), rgba(P.soot, 0)]); ctx.fillRect(0, 0, W, H * 0.34);
    // the ribs of the vault, two wide arches springing from massive pillars
    for (const [x0, x1] of [[W * 0.0, W * 0.44], [W * 0.76, W * 1.04]]) { ctx.fillStyle = P.stone; archPath(ctx, x0, x1, H * 0.42, H * 0.02, 22 * u); ctx.fill(); ctx.fillStyle = rgba(P.light, 0.2); archPath(ctx, x0, x1, H * 0.42, H * 0.02, 4 * u); ctx.fill(); }
    // the hearth: a stone chimney breast, a mantel, the dark firebox the fire stands in
    lit3(ctx, () => { ctx.beginPath(); ctx.moveTo(hx - hw * 0.62, wallBase); ctx.lineTo(hx - hw * 0.62, hTop - 30 * u); ctx.lineTo(hx - hw * 0.42, 0); ctx.lineTo(hx + hw * 0.42, 0); ctx.lineTo(hx + hw * 0.62, hTop - 30 * u); ctx.lineTo(hx + hw * 0.62, wallBase); ctx.closePath(); }, hx - hw * 0.62, hx + hw * 0.62, P.stone, P.light, P.shadow, 1, 0.2, 0.2);
    ctx.save(); ctx.beginPath(); ctx.moveTo(hx - hw * 0.62, wallBase); ctx.lineTo(hx - hw * 0.62, hTop - 30 * u); ctx.lineTo(hx - hw * 0.42, 0); ctx.lineTo(hx + hw * 0.42, 0); ctx.lineTo(hx + hw * 0.62, hTop - 30 * u); ctx.lineTo(hx + hw * 0.62, wallBase); ctx.closePath(); ctx.clip();
    ashlar(ctx, hx - hw * 0.66, 0, hw * 1.32, wallBase, 44 * u, 24 * u, [P.stone, shade(P.stone, -0.1), shade(P.stone, 0.05), shade(P.stone, -0.04)], shade(P.stone, -0.42), P.light, rnd, 1);
    ctx.fillStyle = vgrad(ctx, 0, hTop, [rgba(P.soot, 0.85), rgba(P.soot, 0.35), rgba(P.soot, 0.1)]); ctx.fillRect(hx - hw, 0, hw * 2, hTop);
    ctx.fillStyle = hgrad(ctx, hx - hw * 0.62, hx + hw * 0.62, [rgba(P.soot, 0.35), rgba(P.soot, 0), rgba(P.soot, 0), rgba(P.soot, 0.25)]); ctx.fillRect(hx - hw, 0, hw * 2, wallBase);
    ctx.restore();
    ctx.fillStyle = shade(P.stone, 0.1); ctx.fillRect(hx - hw * 0.68, hTop - 34 * u, hw * 1.36, 14 * u); ctx.fillStyle = rgba(P.light, 0.35); ctx.fillRect(hx - hw * 0.68, hTop - 34 * u, hw * 1.36, 2.5 * u);
    ctx.fillStyle = P.recess; ctx.beginPath(); ctx.moveTo(hx - hw * 0.42, wallBase); ctx.lineTo(hx - hw * 0.42, hTop + 24 * u); ctx.quadraticCurveTo(hx, hTop - 2 * u, hx + hw * 0.42, hTop + 24 * u); ctx.lineTo(hx + hw * 0.42, wallBase); ctx.closePath(); ctx.fill();
    if (P.lit) { glow(ctx, hx, wallBase - 20 * u, hw * 0.5, '#f2c56b', 0.85, 60 * u, 0.4); ctx.fillStyle = 'rgba(248,236,208,0.5)'; ctx.fillRect(hx - hw * 0.3, wallBase - 6 * u, hw * 0.6, 4 * u); }
    for (const [dx, r] of [[-20, 0.18], [18, -0.2], [0, 0.04]]) { ctx.save(); ctx.translate(hx + dx * u, wallBase - 8 * u); ctx.rotate(r); ctx.fillStyle = P.wood; ctx.fillRect(-36 * u, -6 * u, 72 * u, 12 * u); ctx.fillStyle = P.lit ? '#e0782e' : P.wood; ctx.fillRect(-6 * u, -6 * u, 12 * u, 4 * u); ctx.restore(); }
    // the manor's hangings, scorched along their hems: ochre cloth with a barley sheaf
    for (const x of [W * 0.25, W * 0.86]) {
      const w = 64 * u; const y0 = H * 0.12; const y1 = H * 0.46; const side = Lx > x ? 1 : -1;
      ctx.fillStyle = P.wood; ctx.fillRect(x - w * 0.62, y0 - 6 * u, w * 1.24, 6 * u);
      lit3(ctx, () => { ctx.beginPath(); ctx.moveTo(x - w / 2, y0); ctx.lineTo(x + w / 2, y0); ctx.lineTo(x + w / 2, y1 - 10 * u); for (let k = 0; k <= 8; k++) ctx.lineTo(x + w / 2 - (k / 8) * w, y1 + (k % 2 ? -14 : 4) * u * (0.5 + rnd())); ctx.closePath(); }, x - w / 2, x + w / 2, P.cloth, P.light, P.shadow, side, 0.28, 0.3);
      ctx.strokeStyle = rgba(P.ink, 0.6); ctx.lineWidth = 3 * u; ctx.beginPath(); ctx.moveTo(x, y0 + 30 * u); ctx.lineTo(x, y0 + 110 * u); for (const a of [-0.5, -0.25, 0.25, 0.5]) { ctx.moveTo(x, y0 + 74 * u); ctx.lineTo(x + Math.sin(a) * 30 * u, y0 + 74 * u - Math.cos(a) * 36 * u); } ctx.stroke();
      ctx.fillStyle = rgba(P.soot, 0.7); ctx.fillRect(x - w / 2, y1 - 26 * u, w, 22 * u);
    }
    // the portcullis the hero came in by, raised, the dark of the passage behind it
    { const x0 = W * 0.035; const x1 = W * 0.16; ctx.fillStyle = shade(P.recess, -0.4); recessPath(ctx, x0, x1, H * 0.46, H * 0.3, wallBase); ctx.fill(); ctx.strokeStyle = P.iron; ctx.lineWidth = 5 * u; for (let x = x0 + 12 * u; x < x1; x += 18 * u) { ctx.beginPath(); ctx.moveTo(x, H * 0.33); ctx.lineTo(x, H * 0.5); ctx.stroke(); } for (const y of [H * 0.38, H * 0.47]) { ctx.beginPath(); ctx.moveTo(x0 + 6 * u, y); ctx.lineTo(x1 - 6 * u, y); ctx.stroke(); } ctx.fillStyle = P.stone; archPath(ctx, x0 - 8 * u, x1 + 8 * u, H * 0.46, H * 0.26, 16 * u); ctx.fill(); }
    // the ledger desk with its books, a candle and the quill; rent rolls on the floor
    { const x = W * 0.36; const y = wallBase + 4 * u; const side = 1; ctx.save(); ctx.translate(x, y); ctx.scale(1.35, 1.35); ctx.translate(-x, -y);
      lit3(ctx, () => { ctx.beginPath(); ctx.moveTo(x - 60 * u, y - 70 * u); ctx.lineTo(x + 60 * u, y - 84 * u); ctx.lineTo(x + 60 * u, y - 74 * u); ctx.lineTo(x - 60 * u, y - 60 * u); ctx.closePath(); }, x - 60 * u, x + 60 * u, P.wood2, P.light, P.shadow, side);
      ctx.fillStyle = P.wood; for (const dx of [-54, 50]) ctx.fillRect(x + dx * u, y - 70 * u, 6 * u, 70 * u);
      for (let k = 0; k < 4; k++) { ctx.fillStyle = [P.cloth, '#5d7a5a', P.wood2, '#4f6a7a'][k]; ctx.fillRect(x - 40 * u + k * 15 * u, y - 96 * u + k * 2 * u, 12 * u, 22 * u); }
      ctx.fillStyle = '#e6d8b4'; ctx.save(); ctx.translate(x + 20 * u, y - 80 * u); ctx.rotate(-0.12); ctx.fillRect(-14 * u, -3 * u, 30 * u, 5 * u); ctx.restore();
      ctx.fillStyle = mix(P.cloth, '#f1e3c0', 0.5); ctx.fillRect(x + 40 * u, y - 100 * u, 5 * u, 16 * u); if (P.lit) { ctx.fillStyle = '#f6c47a'; ctx.beginPath(); ctx.ellipse(x + 42.5 * u, y - 105 * u, 2.2 * u, 4.6 * u, 0, 0, TAU); ctx.fill(); }
      for (let k = 0; k < 3; k++) { ctx.fillStyle = mix('#e6d8b4', P.shadow, P.lit ? 0.1 : 0.5); ctx.beginPath(); ctx.ellipse(x - 30 * u + k * 26 * u, y + 2 * u, 12 * u, 4 * u, 0.2, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
    // strongboxes, iron-bound, stacked on the right; a coin sack spilled before the hearth
    for (const [dx, dy, w, h] of [[0.83, 0, 92, 50], [0.9, 0, 80, 46], [0.86, -50, 76, 42]]) {
      const x = W * dx; const y = wallBase + dy * u + 6 * u; const side = Lx > x ? 1 : -1;
      lit3(ctx, () => { ctx.beginPath(); ctx.moveTo(x - w * u / 2, y); ctx.lineTo(x - w * u / 2, y - h * u * 0.75); ctx.quadraticCurveTo(x, y - h * u * 1.05, x + w * u / 2, y - h * u * 0.75); ctx.lineTo(x + w * u / 2, y); ctx.closePath(); }, x - w * u / 2, x + w * u / 2, P.wood, P.light, P.shadow, side);
      ctx.fillStyle = P.iron; for (const k of [-0.36, 0, 0.36]) ctx.fillRect(x + k * w * u - 3 * u, y - h * u * 0.95, 6 * u, h * u * 0.95); ctx.fillRect(x - 6 * u, y - h * u * 0.6, 12 * u, 10 * u);
    }
    { const x = W * 0.72; const y = wallBase + 10 * u; sack(ctx, x, y, u * 1.2, P, -1, rnd); ctx.fillStyle = P.gold; for (let k = 0; k < 16; k++) { ctx.beginPath(); ctx.ellipse(x + (12 + rnd() * 50) * u, y + (rnd() - 0.3) * 8 * u, 3.4 * u, 1.6 * u, 0, 0, TAU); ctx.fill(); } }
    // shackles and chains on the wall
    for (const x of [W * 0.66 + hw * 0.5, W * 0.965]) { chainL(ctx, x, H * 0.3, H * 0.47, u, P, 10 * u); ctx.strokeStyle = P.iron; ctx.lineWidth = 3 * u; ctx.beginPath(); ctx.ellipse(x + 4 * u, H * 0.48, 7 * u, 5 * u, 0, 0, TAU); ctx.stroke(); }
    for (const x of [W * 0.0, W * 0.44, W * 0.76, W * 1.0]) pillar(ctx, x, H * 0.36, wallBase + 8 * u, 64 * u, P, rnd, Lx > x ? 1 : -1);
    flagstones(ctx, W, wallBase, H, Lx, P, rnd);
    ctx.fillStyle = vgrad(ctx, wallBase - 2 * u, wallBase + 30 * u, [rgba(P.ink, 0.5), rgba(P.ink, 0)]); ctx.fillRect(0, wallBase - 2 * u, W, 32 * u);
  };
  const room = litRoom(B, paintRoom, base, Lx, H * 0.6, W * 0.5, H * 0.66, seed + 5);
  sky(B, (ctx) => {
    ctx.drawImage(room, 0, 0);
    const rnd = prng(seed + 6);
    glow(ctx, Lx, gy + 4 * u, W * 0.36, key.lit, 0.3, 46 * u, 0.4);
    glow(ctx, Lx, H * 0.55, W * 0.3, key.lit, 0.16, H * 0.3, 0.3);
    grain(ctx, rnd, 0, 0, W, H, 1500, 0.035, 7 * u);
  });
  B.amb.fires.push({ x: hx - 14 * u, y: wallBase - 10 * u, s: 1.7, ph: 0.3 }, { x: hx + 22 * u, y: wallBase - 8 * u, s: 1.2, ph: 2.1 });
  B.amb.flicker.push({ img: haloSprite(`h|hearth|${u}`, 220 * u, key.lit, 0.42), x: hx, y: wallBase - 40 * u, a: 0.5, rate: 6, ph: 0 });
  B.amb.smoke.push({ sp: haloSprite(`smoke|${u}`, 24 * u, '#3a3036', 0.9), x: hx, y: hTop - 40 * u, factor: 0, n: 5, life: 5, r: 16 * u, rise: 120 * u, drift: 0.2, a: 0.35 });
  B.amb.moteBox = [0.5, 0.25, 0.7, 0.7];
  return { near: '#3a2a20', leaf: '#5d6a44', light: key.lit, accent: '#d9a441', ui: { tint: '#d9a441' }, grade: 'rgba(242,170,90,0.06)', stone: base.stone };
};

// ------------------------------------------------------------------ the Sunken Weir: a flooded dam-keep, the water a step higher each day
const WEIR = {
  stone: '#6f7a70', stone2: '#5e6a62', stone3: '#7c8678', joint: '#253030', moss: '#5d7a5a', algae: '#7c8a4a', water: '#4f8a8b', deep: '#22393c', foam: '#cfe3e0',
  iron: '#3a4042', rope: '#a8945c', wood: '#5a4a36', wood2: '#6a5640', recess: '#162022', floor: '#5c6660', floorFar: '#3e4844', floorNear: '#4a5450', cloth: '#a8945c',
  jar1: '#6a5640', jar2: '#5d7a5a', jar3: '#8a8a6a', ink: '#141a1a', light: '#f0d08c', shadow: '#1c2830', soot: '#1a2224', root: '#3a3a2a',
};
/** Tide marks: the water's old levels as dark bands with a crust of algae (the water rises one step each day). */
function tideMarks(ctx, x0, w, ys, P, rnd, u) {
  for (const y of ys) { ctx.fillStyle = rgba(P.deep, 0.45); ctx.fillRect(x0, y, w, 7 * u); ctx.fillStyle = rgba(P.algae, 0.55); for (let x = x0; x < x0 + w; x += 6 * u) { const h = (2 + rnd() * 7) * u; ctx.fillRect(x, y + 6 * u, 4 * u, h); } }
}
/** Moss and water streaks running down a wall. */
function streaksDown(ctx, x0, w, y0, y1, P, rnd, u, n) {
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) { const x = x0 + rnd() * w; const len = (y1 - y0) * (0.2 + rnd() * 0.6); ctx.strokeStyle = rgba(rnd() < 0.5 ? P.moss : P.deep, 0.35 + rnd() * 0.25); ctx.lineWidth = (2 + rnd() * 5) * u; ctx.beginPath(); ctx.moveTo(x, y0 + rnd() * 30 * u); ctx.quadraticCurveTo(x + (rnd() - 0.5) * 6 * u, y0 + len * 0.5, x + (rnd() - 0.5) * 4 * u, y0 + len); ctx.stroke(); }
}
/** An iron valve wheel on a hub, spokes and rim lit on the light's side. */
function valveWheel(ctx, x, y, r, P, side) {
  ctx.strokeStyle = P.iron; ctx.lineWidth = r * 0.14; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
  ctx.lineWidth = r * 0.09; ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.stroke();
  ctx.fillStyle = shade(P.iron, 0.15); ctx.beginPath(); ctx.arc(x, y, r * 0.22, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba(P.light, 0.35); ctx.lineWidth = r * 0.05; ctx.beginPath(); ctx.arc(x, y, r * 1.02, side > 0 ? -1.2 : 1.9, side > 0 ? 0.6 : 3.8); ctx.stroke();
}
/** A sheet of falling water's streak texture (tiles vertically; the ambient pass runs it down). */
const fallSprite = (u, w, col) => sprite(`fall|${u}|${w}|${col}`, w, 160 * u, 0, 0, (c) => {
  const rnd = prng(31); c.lineCap = 'round';
  for (let i = 0; i < Math.round(w / (3 * u)); i++) { const x = rnd() * w; const y = rnd() * 160 * u; const l = (20 + rnd() * 50) * u; c.strokeStyle = rgba(i % 3 ? col : '#f1f6f2', 0.35 + rnd() * 0.45); c.lineWidth = (1 + rnd() * 2.4) * u; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rnd() - 0.5) * 2 * u, y + l); c.stroke(); c.beginPath(); c.moveTo(x, y - 160 * u); c.lineTo(x, y - 160 * u + l); c.stroke(); }
});
/** The water in front of the walkway: deep teal with the room's light on it and a pale line where it meets the stone. */
function frontWater(ctx, W, y0, y1, P, rnd, u, Lx) {
  ctx.fillStyle = vgrad(ctx, y0, y1, [P.water, P.deep]); ctx.fillRect(0, y0, W, y1 - y0);
  strokes(ctx, rnd, 0, y0 + 4 * u, W, y1 - y0, [shade(P.water, 0.2), P.deep, shade(P.water, -0.2)], 160, 60 * u, 0.25, 2 * u, 0.04);
  ctx.fillStyle = rgba(P.foam, 0.5); ctx.fillRect(0, y0, W, 2 * u);
  if (P.lit) { ctx.fillStyle = rgba(P.light, 0.5); for (let i = 0; i < 9; i++) ctx.fillRect(Lx - 30 * u + (rnd() - 0.5) * 40 * u, y0 + (8 + i * 7) * u, (20 + rnd() * 30) * u, 1.6 * u); }
}

BUILD.weir = (B) => {
  const { W, H, u, gy } = B; const key = B.def.key; const Lx = W * key.x; const Ly = H * key.y; const seed = B.seed;
  const wallBase = H * 0.7; const walkEnd = H * 0.87; const cx0 = W * 0.62; const cx1 = W * 0.86; const cTop = H * 0.3; const cWater = H * 0.52;
  const paintRoom = (ctx, P, rnd) => {
    ashlar(ctx, 0, 0, W, wallBase, 70 * u, 34 * u, [P.stone, P.stone2, P.stone3, shade(P.stone, -0.06)], P.joint, P.light, rnd, 1);
    ctx.fillStyle = vgrad(ctx, 0, H * 0.28, [rgba(P.soot, 0.9), rgba(P.soot, 0)]); ctx.fillRect(0, 0, W, H * 0.28); // the vault's shadow
    streaksDown(ctx, 0, W, H * 0.05, wallBase, P, rnd, u, 70);
    tideMarks(ctx, 0, W, [H * 0.49, H * 0.56, H * 0.63], P, rnd, u);
    // the culvert: the sluice's outflow, a sheet of water from its mouth down into the channel at the wall's foot
    ctx.fillStyle = P.recess; recessPath(ctx, cx0, cx1, H * 0.42, cTop, wallBase); ctx.fill();
    ctx.fillStyle = vgrad(ctx, cWater, wallBase, [P.water, mix(P.water, P.foam, 0.4)]); ctx.fillRect(cx0 + 6 * u, cWater, cx1 - cx0 - 12 * u, wallBase - cWater);
    ctx.fillStyle = P.stone3; archPath(ctx, cx0 - 14 * u, cx1 + 14 * u, H * 0.42, cTop - 16 * u, 22 * u); ctx.fill(); ctx.fillStyle = rgba(P.light, 0.25); archPath(ctx, cx0 - 14 * u, cx1 + 14 * u, H * 0.42, cTop - 16 * u, 4 * u); ctx.fill();
    ctx.strokeStyle = P.iron; ctx.lineWidth = 5 * u; for (let x = cx0 + 14 * u; x < cx1 - 6 * u; x += 22 * u) { ctx.beginPath(); ctx.moveTo(x, cTop + 22 * u); ctx.lineTo(x, cWater - 26 * u); ctx.stroke(); } // the raised grate
    ctx.beginPath(); ctx.moveTo(cx0 + 8 * u, cWater - 30 * u); ctx.lineTo(cx1 - 8 * u, cWater - 30 * u); ctx.stroke();
    // the high grate on the left: cold daylight; steps up to the landing under it
    { const gx = W * 0.09; const gy0 = H * 0.12; ctx.fillStyle = P.lit ? '#bcd8d4' : shade('#bcd8d4', -0.4); ctx.beginPath(); ctx.rect(gx - 34 * u, gy0, 68 * u, 46 * u); ctx.fill(); ctx.strokeStyle = P.iron; ctx.lineWidth = 4 * u; for (let k = 1; k < 5; k++) { ctx.beginPath(); ctx.moveTo(gx - 34 * u + k * 13.6 * u, gy0); ctx.lineTo(gx - 34 * u + k * 13.6 * u, gy0 + 46 * u); ctx.stroke(); } ctx.strokeRect(gx - 34 * u, gy0, 68 * u, 46 * u); }
    for (let k = 0; k < 6; k++) { const sx = W * 0.0; const sy = H * 0.46 + k * 15 * u; const sw = W * 0.19 - k * 14 * u; ctx.fillStyle = k % 2 ? P.stone2 : P.stone3; ctx.fillRect(sx, sy, sw, 15 * u); ctx.fillStyle = rgba(P.light, 0.18); ctx.fillRect(sx, sy, sw, 2 * u); ctx.fillStyle = rgba(P.algae, 0.5); ctx.fillRect(sx, sy + 13 * u, sw, 2 * u); }
    // the valve wheel of the sluice, chains up into the vault, a coil of rope, a mooring ring
    valveWheel(ctx, W * 0.3, H * 0.4, 34 * u, P, Lx > W * 0.3 ? 1 : -1);
    chainL(ctx, W * 0.3 + 30 * u, 0, H * 0.4, u, P, 6 * u); chainL(ctx, W * 0.56, 0, H * 0.33, u, P, -8 * u);
    ctx.strokeStyle = P.rope; ctx.lineWidth = 4 * u; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(W * 0.53, wallBase - 8 * u - k * 4 * u, 22 * u - k * 2 * u, 6 * u, 0, 0, TAU); ctx.stroke(); }
    ctx.strokeStyle = P.iron; ctx.lineWidth = 3.5 * u; ctx.beginPath(); ctx.arc(W * 0.21, H * 0.62, 9 * u, 0, TAU); ctx.stroke();
    // pillars carry the vault; the lamp's bracket on the middle one
    for (const x of [W * 0.2, W * 0.45, W * 0.95]) pillar(ctx, x, H * 0.04, wallBase + 4 * u, 52 * u, { ...P, stone: P.stone2 }, rnd, Lx > x ? 1 : -1);
    ctx.fillStyle = P.iron; ctx.fillRect(Lx, Ly - 26 * u, 34 * u, 4 * u); ctx.fillRect(Lx + 30 * u, Ly - 26 * u, 4 * u, 18 * u);
    // the channel at the wall's foot (the outflow runs along it) and the walkway of wet stone the fight stands on
    ctx.fillStyle = vgrad(ctx, wallBase, wallBase + 14 * u, [P.deep, P.water]); ctx.fillRect(0, wallBase, W, 14 * u);
    ctx.fillStyle = rgba(P.foam, 0.45); ctx.fillRect(cx0 - 10 * u, wallBase + 2 * u, cx1 - cx0 + 20 * u, 4 * u);
    flagstones(ctx, W, wallBase + 14 * u, walkEnd, Lx, P, rnd);
    ctx.fillStyle = rgba(P.stone3, 0.9); ctx.fillRect(0, walkEnd - 8 * u, W, 8 * u); ctx.fillStyle = rgba(P.light, 0.2); ctx.fillRect(0, walkEnd - 8 * u, W, 1.6 * u);
    for (let i = 0; i < 12; i++) { const x = rnd() * W; const y = wallBase + 20 * u + rnd() * (walkEnd - wallBase - 30 * u); const w = (20 + rnd() * 40) * u; ctx.fillStyle = rgba(P.water, 0.6); ctx.beginPath(); cutBlob(ctx, x, y, w, 3 * u, rnd, 0.15, 9); ctx.fill(); ctx.fillStyle = rgba(P.foam, 0.4); ctx.fillRect(x - w * 0.4, y - 1 * u, w * 0.4, 1 * u); }
    frontWater(ctx, W, walkEnd, H, P, rnd, u, Lx);
  };
  const room = litRoom(B, paintRoom, WEIR, Lx, H * 0.5, W * 0.56, H * 0.64, seed + 7);
  const lamp = lanternSprites(u, '#f0d08c');
  sky(B, (ctx) => {
    ctx.drawImage(room, 0, 0);
    const rnd = prng(seed + 8);
    // cold daylight from the high grate, falling across to the walkway by the hero
    const g = ctx.createLinearGradient(W * 0.09, H * 0.15, W * 0.3, gy); g.addColorStop(0, 'rgba(188,216,212,0.3)'); g.addColorStop(1, 'rgba(188,216,212,0.04)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(W * 0.06, H * 0.18); ctx.lineTo(W * 0.12, H * 0.18); ctx.lineTo(W * 0.36, gy); ctx.lineTo(W * 0.2, gy); ctx.closePath(); ctx.fill();
    glow(ctx, W * 0.28, gy + 4 * u, W * 0.1, '#bcd8d4', 0.25, 12 * u);
    ctx.save(); ctx.translate(Lx + 32 * u, Ly - 22 * u); ctx.scale(1.35, 1.35); ctx.drawImage(lamp.cv, -lamp.ox, -lamp.oy); ctx.restore();
    glow(ctx, Lx + 32 * u, gy + 6 * u, W * 0.26, key.lit, 0.22, 36 * u, 0.4);
    glow(ctx, (cx0 + cx1) / 2, wallBase - 20 * u, (cx1 - cx0) * 0.8, '#cfe3e0', 0.14, 60 * u); // spray off the falls
    grain(ctx, rnd, 0, 0, W, H, 1400, 0.035, 7 * u);
  });
  B.amb.falls.push({ sp: fallSprite(u, Math.round(cx1 - cx0 - 12 * u), '#cfe3e0'), x: cx0 + 6 * u, y: cWater, w: cx1 - cx0 - 12 * u, h: wallBase - cWater, speed: 180 * u, a: 0.7 });
  B.amb.flicker.push({ img: haloSprite(`h|weir|${u}`, 150 * u, key.lit, 0.5), x: Lx + 32 * u, y: Ly + 4 * u, a: 0.5, rate: 6.5, ph: 0.5 });
  B.amb.haze.push({ cv: hazeStrip(B, 60 * u, '#cfe3e0', 14, seed + 9, 70), y: wallBase - 40 * u, factor: 0, drift: 6 * u, a: 0.3, ph: 0 });
  { const rnd = prng(seed + 10); for (let i = 0; i < 22; i++) B.amb.glints.push({ x: rnd() * W, y: walkEnd + (6 + rnd() * (H - walkEnd - 10 * u)), w: (10 + rnd() * 26) * u, h: 1.4 * u, factor: 0, a: 0.6, sp: 1 + rnd() * 1.6, ph: rnd() * 10 }); B.amb.glintCol = '#e6f0ec'; }
  B.amb.moteBox = [0.02, 0.0, 0.98, 0.8];
  return { near: '#2a3430', leaf: '#5d7a5a', light: key.lit, accent: '#9fd0cf', ui: { tint: '#7fae96' }, grade: 'rgba(120,170,160,0.06)', stone: WEIR.stone };
};

// ------------------------------------------------------------------ the Sunken Weir's lock chamber: Mawgrim of the Locks
// The great lock: two mitred gate leaves across the back, water jetting through their seams; the sluice crank's toothed
// wheel on its pier to the right with chains into the dark; lanterns on the gate posts are the key light.
BUILD['weir-boss'] = (B) => {
  const { W, H, u, gy } = B; const key = B.def.key; const Lx = W * key.x; const Ly = H * key.y; const seed = B.seed;
  const wallBase = H * 0.7; const walkEnd = H * 0.87; const g0 = W * 0.24; const g1 = W * 0.7; const gTop = H * 0.1; const gm = (g0 + g1) / 2;
  const paintRoom = (ctx, P, rnd) => {
    ashlar(ctx, 0, 0, W, wallBase, 80 * u, 38 * u, [P.stone, P.stone2, P.stone3], P.joint, P.light, rnd, 1);
    ctx.fillStyle = vgrad(ctx, 0, H * 0.3, [rgba(P.soot, 0.92), rgba(P.soot, 0)]); ctx.fillRect(0, 0, W, H * 0.3);
    streaksDown(ctx, 0, W, H * 0.05, wallBase, P, rnd, u, 60);
    tideMarks(ctx, 0, W, [H * 0.5, H * 0.57, H * 0.64], P, rnd, u);
    // the gate leaves: planks in two values meeting in a shallow V, iron bands, algae at the waterline
    for (const [x0, x1, side] of [[g0, gm, 1], [gm, g1, -1]]) {
      lit3(ctx, () => { ctx.beginPath(); ctx.moveTo(x0, wallBase); ctx.lineTo(x0, gTop); ctx.lineTo(x1, gTop + (side > 0 ? 14 : 0) * u); ctx.lineTo(x1, wallBase); ctx.closePath(); }, x0, x1, P.wood, P.light, P.shadow, Lx > (x0 + x1) / 2 ? 1 : -1, 0.25, 0.3);
      ctx.strokeStyle = rgba(P.ink, 0.35); ctx.lineWidth = 1.4 * u; for (let x = x0 + 18 * u; x < x1; x += 18 * u) { ctx.beginPath(); ctx.moveTo(x, gTop + 4 * u); ctx.lineTo(x, wallBase); ctx.stroke(); }
      ctx.fillStyle = P.iron; for (const k of [0.12, 0.38, 0.64, 0.88]) ctx.fillRect(x0, gTop + (wallBase - gTop) * k, x1 - x0, 8 * u);
      ctx.fillStyle = rgba(P.algae, 0.6); ctx.fillRect(x0, H * 0.6, x1 - x0, wallBase - H * 0.6);
    }
    ctx.fillStyle = P.stone3; for (const x of [g0, g1]) { ctx.fillRect(x - 26 * u, gTop - 30 * u, 52 * u, wallBase - gTop + 30 * u); ctx.fillStyle = rgba(P.light, 0.2); ctx.fillRect(x + (Lx > x ? 20 : -26) * u, gTop - 30 * u, 6 * u, wallBase - gTop + 30 * u); ctx.fillStyle = P.stone3; }
    // the walkway over the gate with its rail
    ctx.fillStyle = P.wood2; ctx.fillRect(g0 - 30 * u, gTop - 10 * u, g1 - g0 + 60 * u, 10 * u); ctx.strokeStyle = P.iron; ctx.lineWidth = 3 * u; ctx.beginPath(); ctx.moveTo(g0 - 30 * u, gTop - 40 * u); ctx.lineTo(g1 + 30 * u, gTop - 40 * u); for (let x = g0 - 20 * u; x < g1 + 30 * u; x += 40 * u) { ctx.moveTo(x, gTop - 40 * u); ctx.lineTo(x, gTop - 10 * u); } ctx.stroke();
    // the crank: a toothed wheel on a stone pier, chains up into the vault, the crank's handle
    { const cx = W * 0.86; const cy = H * 0.36; const r = H * 0.14; const side = Lx > cx ? 1 : -1;
      lit3(ctx, () => { ctx.beginPath(); ctx.rect(cx - 50 * u, cy, 100 * u, wallBase - cy); }, cx - 50 * u, cx + 50 * u, P.stone2, P.light, P.shadow, side);
      ctx.fillStyle = P.iron; ctx.beginPath(); for (let i = 0; i < 24; i++) { const a0 = (i / 24) * TAU; const a1 = ((i + 0.5) / 24) * TAU; ctx.lineTo(cx + Math.cos(a0) * r * 1.1, cy + Math.sin(a0) * r * 1.1); ctx.lineTo(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r); } ctx.closePath(); ctx.fill();
      ctx.fillStyle = P.recess; ctx.beginPath(); ctx.arc(cx, cy, r * 0.72, 0, TAU); ctx.fill();
      ctx.strokeStyle = P.iron; ctx.lineWidth = 9 * u; ctx.beginPath(); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.4; ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r * 0.74, cy + Math.sin(a) * r * 0.74); } ctx.stroke();
      ctx.strokeStyle = rgba(P.light, 0.3); ctx.lineWidth = 3 * u; ctx.beginPath(); ctx.arc(cx, cy, r * 1.04, side > 0 ? -0.9 : 2.2, side > 0 ? 0.9 : 4); ctx.stroke();
      ctx.fillStyle = shade(P.iron, 0.2); ctx.beginPath(); ctx.arc(cx, cy, r * 0.16, 0, TAU); ctx.fill();
      chainL(ctx, cx - r * 0.9, 0, cy, u * 1.3, P, 0); chainL(ctx, cx + r * 0.6, 0, cy - r * 0.6, u * 1.3, P, 0);
    }
    // the stair the hero came down by, on the left
    for (let k = 0; k < 7; k++) { const sy = H * 0.4 + k * 18 * u; const sw = W * 0.17 - k * 12 * u; ctx.fillStyle = k % 2 ? P.stone2 : P.stone3; ctx.fillRect(0, sy, sw, 18 * u); ctx.fillStyle = rgba(P.light, 0.18); ctx.fillRect(0, sy, sw, 2 * u); }
    ctx.fillStyle = vgrad(ctx, wallBase, wallBase + 14 * u, [P.deep, P.water]); ctx.fillRect(0, wallBase, W, 14 * u);
    flagstones(ctx, W, wallBase + 14 * u, walkEnd, Lx, P, rnd);
    ctx.fillStyle = rgba(P.stone3, 0.9); ctx.fillRect(0, walkEnd - 8 * u, W, 8 * u);
    for (let i = 0; i < 12; i++) { const x = rnd() * W; const y = wallBase + 20 * u + rnd() * (walkEnd - wallBase - 30 * u); const w = (20 + rnd() * 40) * u; ctx.fillStyle = rgba(P.water, 0.6); ctx.beginPath(); cutBlob(ctx, x, y, w, 3 * u, rnd, 0.15, 9); ctx.fill(); }
    frontWater(ctx, W, walkEnd, H, P, rnd, u, Lx);
  };
  const room = litRoom(B, paintRoom, { ...WEIR, wood: '#4e4232', wood2: '#5e4e3a' }, Lx, H * 0.48, W * 0.54, H * 0.66, seed + 11);
  const lamp = lanternSprites(u, '#f0d08c');
  sky(B, (ctx) => {
    ctx.drawImage(room, 0, 0);
    const rnd = prng(seed + 12);
    for (const x of [g0, g1]) { ctx.save(); ctx.translate(x, Ly - 30 * u); ctx.scale(1.3, 1.3); ctx.drawImage(lamp.cv, -lamp.ox, -lamp.oy); ctx.restore(); glow(ctx, x, Ly, 90 * u, key.lit, 0.3); }
    glow(ctx, gm, gy + 6 * u, W * 0.3, key.lit, 0.22, 36 * u, 0.4);
    grain(ctx, rnd, 0, 0, W, H, 1500, 0.035, 7 * u);
  });
  // water jetting through the gate's seams and over its foot
  for (const [x, y, w, h] of [[gm - 5 * u, gTop + 30 * u, 10 * u, wallBase - gTop - 30 * u], [g0 + 40 * u, H * 0.47, 7 * u, wallBase - H * 0.47], [g1 - 70 * u, H * 0.42, 8 * u, wallBase - H * 0.42], [g0 + 6 * u, wallBase - 14 * u, g1 - g0 - 12 * u, 16 * u]]) B.amb.falls.push({ sp: fallSprite(u, Math.max(8, Math.round(w)), '#cfe3e0'), x, y, w, h, speed: 220 * u, a: 0.75 });
  for (const x of [g0, g1]) B.amb.flicker.push({ img: haloSprite(`h|lock|${u}`, 120 * u, key.lit, 0.45), x, y: Ly - 4 * u, a: 0.45, rate: 6 + x * 0.001, ph: x });
  B.amb.haze.push({ cv: hazeStrip(B, 70 * u, '#cfe3e0', 16, seed + 13, 80), y: wallBase - 50 * u, factor: 0, drift: 5 * u, a: 0.32, ph: 1 });
  { const rnd = prng(seed + 14); for (let i = 0; i < 22; i++) B.amb.glints.push({ x: rnd() * W, y: walkEnd + (6 + rnd() * (H - walkEnd - 10 * u)), w: (10 + rnd() * 26) * u, h: 1.4 * u, factor: 0, a: 0.6, sp: 1 + rnd() * 1.6, ph: rnd() * 10 }); B.amb.glintCol = '#e6f0ec'; }
  B.amb.moteBox = [0.02, 0.0, 0.98, 0.8];
  return { near: '#2a3430', leaf: '#5d7a5a', light: key.lit, accent: '#9fd0cf', ui: { tint: '#7fae96' }, grade: 'rgba(120,170,160,0.06)', stone: WEIR.stone };
};

// ================================================================== the Bellwrights' muster yard at dusk (title, class select, start camp)
// The head of the road (docs/lore/world.md 6, draft): tents lit from within, the bell frame, the supply wagon, crates,
// lamp posts and a palisade, the Downs' farm lights going on in the hills where the road winds off. The campfire (a prop,
// art-props.js) is the key light. Class select keeps its fire right of centre between the class cards and the details;
// the start camp moves it left of the panels so the hero stands clear of them (A3: the supplies row covered the hero).
// The class select's sky is built taller (skyY): the title beat looks up into it and tilts down to the fire.
/** A canvas tent lit from inside (its door a warm slot), the fire side lit, guy ropes. */
function tentYard(ctx, x, y, s, P, side, glowIn = true) {
  const cloth = P.canvas; const dk = mix(shade(cloth, -0.45), P.shadow, 0.35);
  ctx.strokeStyle = rgba(P.ink, 0.6); ctx.lineWidth = 1.2 * s; ctx.beginPath(); ctx.moveTo(x - 2 * s, y - 70 * s); ctx.lineTo(x - 80 * s, y + 2 * s); ctx.moveTo(x + 2 * s, y - 70 * s); ctx.lineTo(x + 80 * s, y + 2 * s); ctx.stroke();
  const body = () => { ctx.beginPath(); ctx.moveTo(x - 58 * s, y); ctx.quadraticCurveTo(x - 24 * s, y - 36 * s, x, y - 72 * s); ctx.quadraticCurveTo(x + 26 * s, y - 34 * s, x + 60 * s, y); ctx.closePath(); };
  lit3(ctx, body, x - 58 * s, x + 60 * s, dk, P.fire, P.shadow, side, 0.32, 0.3);
  if (glowIn) { ctx.save(); body(); ctx.clip(); glow(ctx, x, y - 24 * s, 60 * s, P.fire, 0.4, 40 * s, 0.4); ctx.restore(); }
  ctx.fillStyle = glowIn ? P.fire : P.ink; ctx.beginPath(); ctx.moveTo(x - 6 * s, y); ctx.quadraticCurveTo(x - 1 * s, y - 26 * s, x, y - 44 * s); ctx.quadraticCurveTo(x + 4 * s, y - 24 * s, x + 12 * s, y); ctx.closePath(); ctx.fill();
  if (glowIn) { ctx.fillStyle = '#fff0cc'; ctx.beginPath(); ctx.moveTo(x - 1 * s, y); ctx.quadraticCurveTo(x + 1 * s, y - 16 * s, x + 2 * s, y - 28 * s); ctx.quadraticCurveTo(x + 4 * s, y - 14 * s, x + 6 * s, y); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = P.wood; ctx.fillRect(x - 1.4 * s, y - 80 * s, 2.8 * s, 10 * s);
}
/** The bell frame: a timber A-frame, crossbeam, the bronze bell lit on the fire's side, a pull rope. */
function bellFrameYard(ctx, x, y, s, P, side) {
  ctx.strokeStyle = P.wood; ctx.lineCap = 'round'; ctx.lineWidth = 6 * s;
  for (const dx of [-38, 38]) { ctx.beginPath(); ctx.moveTo(x + dx * s, y); ctx.lineTo(x + dx * 0.55 * s, y - 112 * s); ctx.stroke(); }
  ctx.lineWidth = 7 * s; ctx.beginPath(); ctx.moveTo(x - 34 * s, y - 108 * s); ctx.lineTo(x + 34 * s, y - 108 * s); ctx.stroke();
  ctx.strokeStyle = rgba(P.fire, 0.45); ctx.lineWidth = 1.6 * s; ctx.beginPath(); ctx.moveTo(x - 30 * s, y - 111 * s); ctx.lineTo(x + 30 * s, y - 111 * s); ctx.stroke();
  const bell = () => { ctx.beginPath(); ctx.moveTo(x - 6 * s, y - 104 * s); ctx.quadraticCurveTo(x - 20 * s, y - 92 * s, x - 22 * s, y - 64 * s); ctx.lineTo(x + 22 * s, y - 64 * s); ctx.quadraticCurveTo(x + 20 * s, y - 92 * s, x + 6 * s, y - 104 * s); ctx.closePath(); };
  lit3(ctx, bell, x - 22 * s, x + 22 * s, P.bronze, P.fire, P.shadow, side, 0.34, 0.3);
  ctx.fillStyle = shade(P.bronze, -0.35); ctx.fillRect(x - 24 * s, y - 66 * s, 48 * s, 4 * s);
  ctx.strokeStyle = P.rope; ctx.lineWidth = 1.6 * s; ctx.beginPath(); ctx.moveTo(x, y - 62 * s); ctx.quadraticCurveTo(x + 4 * s, y - 40 * s, x + 2 * s, y - 22 * s); ctx.stroke();
}
/** A supply wagon with a canvas tilt and a lantern on its rail. */
function wagonYard(ctx, x, y, s, P, side) {
  ctx.fillStyle = P.wood; ctx.fillRect(x - 64 * s, y - 36 * s, 128 * s, 16 * s);
  lit3(ctx, () => { ctx.beginPath(); ctx.moveTo(x - 60 * s, y - 36 * s); ctx.quadraticCurveTo(x - 58 * s, y - 92 * s, x, y - 96 * s); ctx.quadraticCurveTo(x + 58 * s, y - 92 * s, x + 60 * s, y - 36 * s); ctx.closePath(); }, x - 60 * s, x + 60 * s, mix(P.canvas, P.shadow, 0.62), P.fire, P.shadow, side, 0.3, 0.3);
  ctx.strokeStyle = rgba(P.ink, 0.35); ctx.lineWidth = 1.4 * s; for (const k of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.moveTo(x + k * 120 * s, y - 36 * s); ctx.quadraticCurveTo(x + k * 118 * s, y - 80 * s, x + k * 60 * s, y - 94 * s); ctx.stroke(); }
  for (const dx of [-40, 40]) { ctx.strokeStyle = P.wood; ctx.lineWidth = 4 * s; ctx.beginPath(); ctx.arc(x + dx * s, y - 14 * s, 14 * s, 0, TAU); ctx.stroke(); ctx.lineWidth = 2 * s; ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; ctx.moveTo(x + dx * s, y - 14 * s); ctx.lineTo(x + dx * s + Math.cos(a) * 13 * s, y - 14 * s + Math.sin(a) * 13 * s); } ctx.stroke(); }
}
/** A post with a hanging lantern (its halo breathes in the ambient pass). */
function lampPostYard(ctx, x, y, s, P) { ctx.fillStyle = P.wood; ctx.fillRect(x - 2.5 * s, y - 86 * s, 5 * s, 86 * s); ctx.fillRect(x - 2.5 * s, y - 86 * s, 18 * s, 3.5 * s); ctx.fillRect(x + 9 * s, y - 79 * s, 10 * s, 15 * s); ctx.fillStyle = P.fire; ctx.fillRect(x + 10.5 * s, y - 77 * s, 7 * s, 11 * s); }
/** A palisade of sharpened stakes along the yard's back, its tips lit by the afterglow. */
function palisade(ctx, x0, x1, y, s, P, rnd) {
  for (let x = x0; x < x1; x += 11 * s) { const h = (58 + rnd() * 14) * s; ctx.fillStyle = rnd() < 0.5 ? P.wood : shade(P.wood, -0.12); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.lineTo(x + 5 * s, y - h - 8 * s); ctx.lineTo(x + 10 * s, y - h); ctx.lineTo(x + 10 * s, y); ctx.closePath(); ctx.fill(); ctx.fillStyle = rgba(P.glowSky, 0.25); ctx.fillRect(x + 6 * s, y - h, 2 * s, h * 0.5); }
  ctx.fillStyle = shade(P.wood, -0.2); ctx.fillRect(x0, y - 40 * s, x1 - x0, 5 * s); ctx.fillRect(x0, y - 16 * s, x1 - x0, 5 * s);
}

function musterYard(B, which) {
  const { W, H, u, gy, lg } = B; const seed = B.seed; const fx = W * B.def.key.x;
  const P = { sky: ['#11161f', '#1d2531', '#2e3244', '#4a4258', '#8a5c58', '#d58f54'], far: '#4a4a5e', mid: '#343a32', near: '#262c22', ground: '#3d3a26', groundDark: '#2a281b',
    wood: '#3a2a1e', canvas: '#cdb68a', bronze: '#9a6a2e', rope: '#a8945c', fire: '#f6c47a', shadow: '#241a2c', ink: '#1c1612', glowSky: '#e0985a', path: '#6e5236', pathDark: '#4a3622', light: '#f2c56b', leaf: '#3c4a32', trunk: '#1f1812', stone: '#6e6a60' };
  const tall = which === 'select'; const skyH = tall ? H * 1.62 : H; const skyY = tall ? -H * 0.62 : 0;
  // the sky: night at the top, the afterglow along the hills, stars, long clouds lit rose and amber from below
  { const cv = canvas(W, skyH); const ctx = cv.getContext('2d'); const rnd = prng(seed + 31); const hz = skyH - (H - H * 0.62);
    const g = ctx.createLinearGradient(0, 0, 0, hz); const st = P.sky; st.forEach((c, i) => g.addColorStop(Math.pow(i / (st.length - 1), 1.25), c)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, skyH);
    glow(ctx, fx, hz, W * 0.7, P.glowSky, 0.3, H * 0.4, 0.3);
    if (tall) { // the title beat's sky: a faint band of far stars across the top, where the camera first looks
      ctx.save(); ctx.translate(W * 0.5, H * 0.32); ctx.rotate(-0.32);
      for (let i = 0; i < 9; i++) glow(ctx, (rnd() - 0.5) * W * 1.1, (rnd() - 0.5) * H * 0.08, W * (0.12 + rnd() * 0.12), '#8a86a8', 0.09, H * 0.07, 0.5);
      for (let i = 0; i < 420; i++) { const x = (rnd() - 0.5) * W * 1.3; const y = (rnd() + rnd() + rnd() - 1.5) * H * 0.09; ctx.fillStyle = rgba('#f1e3c0', 0.15 + rnd() * 0.45); ctx.fillRect(x, y, (0.6 + rnd() * 0.8) * u, (0.6 + rnd() * 0.8) * u); }
      ctx.restore();
    }
    for (let i = 0; i < (tall ? 220 : 70); i++) { const y = rnd() * (hz - H * 0.15); const k = 1 - y / hz; ctx.fillStyle = rgba('#f1e3c0', 0.2 + rnd() * 0.6 * k); ctx.beginPath(); ctx.arc(rnd() * W, y, (0.5 + rnd() * 1.1 * k) * u, 0, TAU); ctx.fill(); }
    strokes(ctx, rnd, -40, 0, W + 80, hz, [shade(P.sky[1], 0.05), P.sky[2]], 70, 260 * u, 0.06, 20 * u, 0.04);
    // long wisps of cloud catching the last light on their undersides
    for (let i = 0; i < 9; i++) {
      const y = hz - H * (0.06 + rnd() * 0.32); const x = rnd() * W; const w = (200 + rnd() * 320) * u; const k = 1 - (hz - y) / (H * 0.4);
      for (let j = 0; j < 3; j++) { ctx.beginPath(); cutBlob(ctx, x + (rnd() - 0.5) * w * 0.5, y + (rnd() - 0.5) * 4 * u, w * (0.4 + rnd() * 0.5), (1.6 + rnd() * 2.6) * u, rnd, 0.35, 9); ctx.fillStyle = rgba(mix('#3a3446', P.sky[3], 0.4), 0.35 + rnd() * 0.2); ctx.fill(); }
      ctx.beginPath(); cutBlob(ctx, x + w * 0.08, y + 2.6 * u, w * 0.55, 1.3 * u, rnd, 0.35, 9); ctx.fillStyle = rgba(i % 2 ? '#c98a64' : '#e0a86c', 0.25 + 0.35 * clamp(k, 0, 1)); ctx.fill();
    }
    B.sky = cv; B.skyY = skyY;
    // a few stars that twinkle (ambient glints)
    for (let i = 0; i < 26; i++) B.amb.glints.push({ x: rnd() * W, y: skyY + rnd() * (hz - H * 0.2), w: 2.2 * u, h: 2.2 * u, factor: 0, a: 0.9, sp: 0.8 + rnd() * 1.6, ph: rnd() * 10 });
    B.amb.glintCol = '#f6ecd2';
  }
  const side = (x) => (fx > x ? 1 : -1);
  // the far hills of the Downs with farm lights coming on, and the beacon on a far hilltop where the road climbs
  layer(B, H * 0.38, H * 0.68, 0, (ctx, y0, h) => {
    const rnd = prng(seed + 32); const f = periodic(rnd, 5); const pts = ridge(B.SW, H * 0.6 - y0, H * 0.09, f, rnd);
    ridgePath(ctx, pts, h); ctx.fillStyle = vgrad(ctx, H * 0.5 - y0, h, [P.far, mix(P.far, P.sky[4], 0.35)]); ctx.fill();
    dryRidge(ctx, pts, P.glowSky, rnd, 2 * u, 0.35);
    for (let i = 0; i < 18; i++) { const x = rnd() * B.SW; const y = ridgeAt(pts, x) + (6 + rnd() * 30) * u; ctx.fillStyle = rgba('#f6c47a', 0.75); ctx.fillRect(x, y, 2.2 * u, 1.8 * u); }
    const bx = W * (which === 'select' ? 0.43 : 0.62); const by = ridgeAt(pts, bx); ctx.fillStyle = shade(P.far, -0.25); ctx.fillRect(bx - 3 * u, by - 20 * u, 6 * u, 22 * u); glow(ctx, bx, by - 24 * u, 16 * u, '#f6c47a', 0.8);
    band(ctx, 0, B.SW, H * 0.56 - y0, h, '#6e5a66', 0.35);
  });
  // the near hills and the road winding off into them
  layer(B, H * 0.48, H * 0.74, 0, (ctx, y0, h) => {
    const rnd = prng(seed + 33); const f = periodic(rnd, 4); const pts = ridge(B.SW, H * 0.67 - y0, H * 0.07, f, rnd);
    ridgePath(ctx, pts, h); ctx.fillStyle = vgrad(ctx, H * 0.6 - y0, h, [mix(P.mid, P.sky[4], 0.12), P.mid]); ctx.fill();
    dryRidge(ctx, pts, mix(P.glowSky, P.mid, 0.3), rnd, 2.2 * u, 0.3);
    ctx.strokeStyle = rgba('#8a7454', 0.55); ctx.lineCap = 'round'; ctx.lineWidth = 3 * u; ctx.beginPath(); const rx = W * (which === 'select' ? 0.48 : 0.7); ctx.moveTo(rx, h); ctx.quadraticCurveTo(rx + 60 * u, h - 30 * u, rx + 30 * u, ridgeAt(pts, rx + 30 * u) + 18 * u); ctx.quadraticCurveTo(rx + 10 * u, ridgeAt(pts, rx) + 8 * u, rx + 80 * u, ridgeAt(pts, rx + 80 * u) + 4 * u); ctx.stroke();
    const tc = { trunk: P.trunk, leaf: mix(P.leaf, P.sky[3], 0.2), light: P.glowSky };
    for (let i = 0; i < 12; i++) { const x = rnd() * B.SW; oakL(ctx, x, ridgeAt(pts, x) + 10 * u, (0.3 + rnd() * 0.2) * u, tc, prng(seed + 340 + i), side(x)); }
    band(ctx, 0, B.SW, H * 0.64 - y0, h, '#5a4a52', 0.32);
  });
  // the yard: palisade, tents, the bell frame, the wagon, crates, lamp posts; the trampled ground and its straw
  const Y = { canvas: P.canvas, wood: P.wood, bronze: P.bronze, rope: P.rope, fire: P.fire, shadow: P.shadow, ink: P.ink, glowSky: P.glowSky, wood2: '#5a4030', iron: '#2e2a28', light: P.fire, cloth: '#a8946a' };
  const pieces = which === 'select'
    ? { bell: 0.135, wagon: 0.265, tents: [[0.79, 1.05], [0.94, 0.9]], crates: 0.71, lamps: [0.33, 0.885], pal: [0, 1] }
    : { bell: 0.055, wagon: 0.4, tents: [[0.6, 1.0], [0.8, 0.95]], crates: 0.94, lamps: [0.17, 0.52], pal: [0, 1] };
  layer(B, 0, H, 0, (ctx) => {
    const rnd = prng(seed + 34); const by = H * 0.735;
    ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, by); for (let x = 0; x <= W; x += 12 * u) ctx.lineTo(x, by + Math.sin(x * 0.01) * 3 * u + (rnd() - 0.5) * 2 * u); ctx.lineTo(W, H); ctx.closePath();
    ctx.fillStyle = vgrad(ctx, by, H, [mix(P.near, P.ground, 0.4), P.ground, P.groundDark]); ctx.fill();
    palisade(ctx, W * pieces.pal[0], W * pieces.pal[1], by + 2 * u, u * 0.8, P, rnd);
    for (const [x, sc] of pieces.tents) tentYard(ctx, W * x, by + 8 * u, u * sc, Y, side(W * x));
    bellFrameYard(ctx, W * pieces.bell, by + 10 * u, u * 1.05, Y, side(W * pieces.bell));
    wagonYard(ctx, W * pieces.wagon, by + 8 * u, u * 0.9, Y, side(W * pieces.wagon));
    { const x = W * pieces.crates; crate(ctx, x, by + 10 * u, 46 * u, 36 * u, Y, side(x)); crate(ctx, x + 40 * u, by + 10 * u, 38 * u, 30 * u, Y, side(x)); barrel(ctx, x - 40 * u, by + 10 * u, u * 0.9, Y, side(x), rnd); }
    for (const x of pieces.lamps) lampPostYard(ctx, W * x, by + 10 * u, u, Y);
    // the ground: trampled earth, a worn track out of the yard, straw and stones lit by the fire
    const ry = gy - 14 * u; const rh = 40 * u; const c = { path: P.path, pathDark: P.pathDark, light: P.fire };
    road(ctx, W, ry, rh, c, rnd, u, 1);
    strokes(ctx, rnd, 0, by, W, H - by, [shade(P.ground, 0.12), P.groundDark, mix(P.ground, P.fire, 0.12)], 600, 22 * u, 0.2, 3 * u, 0.12);
    for (let i = 0; i < 120; i++) { const x = rnd() * W; const y = by + rnd() * (H - by); ctx.strokeStyle = rgba('#b8a06a', 0.4); ctx.lineWidth = 1.2 * u; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rnd() - 0.5) * 12 * u, y + (rnd() - 0.5) * 3 * u); ctx.stroke(); }
    verge(ctx, W, ry + rh + (H - ry - rh) * 0.45, (H - ry - rh) * 0.9, { ground: P.ground, groundDark: P.groundDark, light: P.fire }, rnd, u, W / (12 * u));
    // the fire's warmth on everything near it, the cool night far from it
    glow(ctx, fx, by - 30 * u, W * 0.42, P.fire, 0.16, H * 0.3, 0.35);
    ctx.fillStyle = hgrad(ctx, 0, W, [rgba(P.shadow, fx > W / 2 ? 0.35 : 0), rgba(P.shadow, 0), rgba(P.shadow, fx > W / 2 ? 0 : 0.35)]); ctx.fillRect(0, by - 150 * u, W, H);
  });
  const fg = mix(P.ink, P.near, 0.3);
  clumps(B, B.amb.fore, 6, H * 1.01, 6 * u, 0, (i, rnd) => clumpSprite(`fy|${i}|${u}`, u * (0.9 + rnd() * 0.4), [shade(fg, -0.25), fg, mix(fg, P.fire, 0.12)], prng(seed + 860 + i), 20, 26, 90, 30, 0.2, mix(fg, P.fire, 0.3)), 0.1, seed + 75);
  for (const x of pieces.lamps) B.amb.flicker.push({ img: haloSprite(`h|yard|${u}`, 54 * u, P.fire, 0.6), x: W * x + 14 * u, y: H * 0.735 + 10 * u - 70 * u, a: 0.6, rate: 8, ph: x * 10 });
  for (const [x, sc] of pieces.tents) B.amb.flicker.push({ img: haloSprite(`h|tent|${u}`, 70 * u, P.fire, 0.35), x: W * x, y: H * 0.735 - 18 * u * sc, a: 0.4, rate: 3, ph: x * 7 });
  B.amb.smoke.push({ sp: haloSprite(`smokeY|${u}`, 24 * u, '#4a4450', 0.8), x: fx, y: gy - 70 * u, factor: 0, n: 6, life: 6, r: 14 * u, rise: 200 * u, drift: 0.4, a: 0.28 });
  B.amb.moteBox = [B.def.key.x - 0.035, 0.38, B.def.key.x + 0.035, 0.76];
  return { near: P.near, leaf: P.leaf, light: P.fire, accent: lg.ochre, ui: { tint: lg.ochre }, grade: 'rgba(217,142,79,0.05)', stone: P.stone };
}
BUILD.select = (B) => musterYard(B, 'select');
BUILD.camp = (B) => musterYard(B, 'camp');

// ================================================================== the hubs: the zone's own scene with a village on the bank
// Millbrook Rest ("a mill, a well and a militia that has not slept in days"): cottages lit within, the water mill whose
// wheel turns, the well, the militia's watch post with its brazier; chimneys smoke. Stilt Haven ("rope bridges and lamplit
// stilts above black water"): stilt houses joined by rope bridges over black water that holds their lamps. The village
// replaces the zone's bank strip (factor 0.55), so it slides past on arrival as the bank does.
/** A cottage: limewashed wall in two values, thatch lit on the key side, warm windows, a chimney. */
function cottageL(ctx, x, y, s, c, rnd, side) {
  const w = (62 + rnd() * 26) * s; const hh = (40 + rnd() * 14) * s; const wall = c.wall;
  ctx.fillStyle = shade(wall, -0.14); ctx.fillRect(x - w / 2, y - hh, w, hh);
  ctx.fillStyle = mix(wall, c.light, 0.2); ctx.fillRect(side > 0 ? x : x - w / 2, y - hh, w / 2, hh);
  ctx.fillStyle = c.trunk; ctx.fillRect(x - w / 2, y - hh, w, 3 * s); ctx.fillRect(x - w / 2, y - 3 * s, w, 3 * s);
  for (const fx of [-0.5, 0, 0.5]) ctx.fillRect(x + fx * w - 1.5 * s - (fx > 0 ? 1.5 * s : 0), y - hh, 3 * s, hh);
  ctx.fillStyle = shade(wall, -0.3); ctx.fillRect(x - side * w * 0.3 - 4 * s, y - hh - 44 * s, 9 * s, 30 * s);
  ctx.fillStyle = shade(c.straw, -0.32);
  ctx.beginPath(); ctx.moveTo(x - w / 2 - 9 * s, y - hh + 2 * s); ctx.quadraticCurveTo(x - w * 0.2, y - hh - 30 * s, x, y - hh - 38 * s); ctx.quadraticCurveTo(x + w * 0.2, y - hh - 30 * s, x + w / 2 + 9 * s, y - hh + 2 * s); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.clip(); ctx.beginPath(); cutBlob(ctx, x + side * w * 0.28, y - hh - 16 * s, w * 0.42, 22 * s, rnd, 0.1, 9); ctx.fillStyle = mix(c.straw, c.light, 0.25); ctx.fill();
  strokes(ctx, rnd, x - w / 2 - 9 * s, y - hh - 38 * s, w + 18 * s, 40 * s, [shade(c.straw, -0.45)], 18, 12 * s, 0.35, 1.3 * s, 2.2, -1.2); ctx.restore();
  for (const wx of [-w / 4, w / 4]) { glow(ctx, x + wx, y - hh * 0.62, 14 * s, '#f2c56b', 0.35); ctx.fillStyle = '#f2c56b'; ctx.fillRect(x + wx - 5 * s, y - hh * 0.72, 10 * s, 10 * s); ctx.fillStyle = c.trunk; ctx.fillRect(x + wx - 0.8 * s, y - hh * 0.72, 1.6 * s, 10 * s); }
  ctx.fillStyle = c.trunk; ctx.fillRect(x - 6 * s, y - 19 * s, 12 * s, 19 * s);
  return { cx: x - side * w * 0.3, cy: y - hh - 46 * s };
}
/** The water mill: a tall stone-and-timber house by the brook; its wheel is a sprite turned in the ambient pass. */
function millL(ctx, x, y, s, c, rnd, side) {
  const w = 96 * s; const hh = 92 * s;
  lit3(ctx, () => { ctx.beginPath(); ctx.rect(x - w / 2, y - hh, w, hh); }, x - w / 2, x + w / 2, c.stone, c.light, c.shade, side, 0.32, 0.3);
  ctx.fillStyle = c.trunk; for (let k = 0; k < 3; k++) ctx.fillRect(x - w / 2, y - hh + k * 30 * s, w, 3 * s);
  ctx.fillStyle = shade(c.roof, -0.1); ctx.beginPath(); ctx.moveTo(x - w / 2 - 10 * s, y - hh); ctx.lineTo(x, y - hh - 50 * s); ctx.lineTo(x + w / 2 + 10 * s, y - hh); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba(c.light, 0.3); ctx.beginPath(); ctx.moveTo(x, y - hh - 50 * s); ctx.lineTo(x + side * (w / 2 + 10 * s), y - hh); ctx.lineTo(x, y - hh); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2c56b'; ctx.fillRect(x - 10 * s, y - hh + 40 * s, 12 * s, 14 * s);
  ctx.fillStyle = mix(c.water, '#f1e3c0', 0.2); ctx.fillRect(x - w * 0.9, y - 6 * s, w * 1.6, 8 * s); // the brook at its foot
}
const wheelSprite = (u, c) => sprite(`wheel|${u}`, 96 * u, 96 * u, 48 * u, 48 * u, (g) => {
  g.strokeStyle = c.trunk; g.lineWidth = 5 * u; g.beginPath(); g.arc(0, 0, 40 * u, 0, TAU); g.stroke(); g.lineWidth = 3 * u; g.beginPath(); g.arc(0, 0, 14 * u, 0, TAU); g.stroke();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; g.beginPath(); g.moveTo(Math.cos(a) * 14 * u, Math.sin(a) * 14 * u); g.lineTo(Math.cos(a) * 44 * u, Math.sin(a) * 44 * u); g.stroke(); g.fillStyle = shade(c.trunk, 0.15); g.save(); g.rotate(a); g.fillRect(36 * u, -5 * u, 10 * u, 10 * u); g.restore(); }
});
/** The well: a stone ring, a little roof on two posts, the bucket on its rope. */
function wellL(ctx, x, y, s, c, side) {
  lit3(ctx, () => { ctx.beginPath(); ctx.rect(x - 24 * s, y - 26 * s, 48 * s, 26 * s); }, x - 24 * s, x + 24 * s, c.stone, c.light, c.shade, side);
  ctx.fillStyle = c.trunk; ctx.fillRect(x - 22 * s, y - 70 * s, 4 * s, 46 * s); ctx.fillRect(x + 18 * s, y - 70 * s, 4 * s, 46 * s); ctx.fillRect(x - 22 * s, y - 56 * s, 44 * s, 3 * s);
  ctx.fillStyle = shade(c.straw, -0.3); ctx.beginPath(); ctx.moveTo(x - 32 * s, y - 66 * s); ctx.lineTo(x, y - 86 * s); ctx.lineTo(x + 32 * s, y - 66 * s); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = c.rope; ctx.lineWidth = 1.4 * s; ctx.beginPath(); ctx.moveTo(x, y - 55 * s); ctx.lineTo(x, y - 36 * s); ctx.stroke(); ctx.fillStyle = c.trunk; ctx.fillRect(x - 5 * s, y - 38 * s, 10 * s, 9 * s);
}
/** The militia's watch post: a raised platform on legs, a spear rack, a brazier on top (its fire in the ambient pass). */
function watchPostL(ctx, x, y, s, c, side) {
  ctx.strokeStyle = c.trunk; ctx.lineWidth = 5 * s; ctx.lineCap = 'round';
  for (const dx of [-26, 26]) { ctx.beginPath(); ctx.moveTo(x + dx * s, y); ctx.lineTo(x + dx * 0.7 * s, y - 120 * s); ctx.stroke(); }
  ctx.lineWidth = 2.6 * s; ctx.beginPath(); ctx.moveTo(x - 24 * s, y - 20 * s); ctx.lineTo(x + 20 * s, y - 100 * s); ctx.moveTo(x + 24 * s, y - 20 * s); ctx.lineTo(x - 20 * s, y - 100 * s); ctx.stroke();
  ctx.fillStyle = c.trunk; ctx.fillRect(x - 32 * s, y - 124 * s, 64 * s, 8 * s); ctx.fillRect(x - 32 * s, y - 146 * s, 4 * s, 22 * s); ctx.fillRect(x + 28 * s, y - 146 * s, 4 * s, 22 * s); ctx.fillRect(x - 32 * s, y - 146 * s, 64 * s, 3 * s);
  ctx.fillStyle = c.iron || '#2e2a28'; ctx.beginPath(); ctx.moveTo(x - 12 * s, y - 136 * s); ctx.lineTo(x + 12 * s, y - 136 * s); ctx.lineTo(x + 6 * s, y - 126 * s); ctx.lineTo(x - 6 * s, y - 126 * s); ctx.closePath(); ctx.fill();
  for (const dx of [40, 48, 56]) { ctx.strokeStyle = c.trunk; ctx.lineWidth = 2.2 * s; ctx.beginPath(); ctx.moveTo(x + dx * s, y); ctx.lineTo(x + (dx + 3) * s, y - 80 * s); ctx.stroke(); ctx.fillStyle = '#a9a596'; ctx.beginPath(); ctx.moveTo(x + (dx + 1.5) * s, y - 78 * s); ctx.lineTo(x + (dx + 4) * s, y - 92 * s); ctx.lineTo(x + (dx + 6) * s, y - 78 * s); ctx.fill(); }
}
/** A stilt house over black water: posts, a deck, plank walls, a reed roof, a lamp at the door. */
function stiltHouseL(ctx, x, y, s, c, rnd, side) {
  const deck = y - 46 * s;
  ctx.strokeStyle = c.trunk; ctx.lineWidth = 4 * s; for (const dx of [-30, -10, 10, 30]) { ctx.beginPath(); ctx.moveTo(x + dx * s, y + 10 * s); ctx.lineTo(x + dx * s, deck); ctx.stroke(); }
  ctx.fillStyle = shade(c.wood, -0.2); ctx.fillRect(x - 42 * s, deck - 5 * s, 84 * s, 7 * s);
  lit3(ctx, () => { ctx.beginPath(); ctx.rect(x - 30 * s, deck - 40 * s, 60 * s, 36 * s); }, x - 30 * s, x + 30 * s, c.wood, c.light, c.shade, side, 0.3, 0.3);
  ctx.strokeStyle = rgba(c.ink, 0.35); ctx.lineWidth = 1 * s; for (let k = 1; k < 6; k++) { ctx.beginPath(); ctx.moveTo(x - 30 * s, deck - 40 * s + k * 6 * s); ctx.lineTo(x + 30 * s, deck - 40 * s + k * 6 * s); ctx.stroke(); }
  ctx.fillStyle = '#f2c56b'; ctx.fillRect(x - side * 14 * s - 5 * s, deck - 30 * s, 10 * s, 10 * s);
  ctx.fillStyle = mix(c.reed, c.shade, 0.25); ctx.beginPath(); ctx.moveTo(x - 40 * s, deck - 38 * s); ctx.quadraticCurveTo(x - 8 * s, deck - 72 * s, x, deck - 76 * s); ctx.quadraticCurveTo(x + 10 * s, deck - 70 * s, x + 40 * s, deck - 38 * s); ctx.closePath(); ctx.fill();
  strokes(ctx, rnd, x - 34 * s, deck - 70 * s, 68 * s, 30 * s, [shade(c.reed, -0.35)], 12, 10 * s, 0.35, 1.3 * s, 1.4, -1.2);
  const lx = x + side * 38 * s; ctx.fillStyle = c.trunk; ctx.fillRect(lx - 1.5 * s, deck - 34 * s, 3 * s, 30 * s); glow(ctx, lx, deck - 34 * s, 30 * s, '#f2c56b', 0.55); ctx.fillStyle = '#f6d48a'; ctx.fillRect(lx - 3 * s, deck - 40 * s, 6 * s, 8 * s);
  glow(ctx, lx, y + 16 * s, 26 * s, '#f2c56b', 0.3, 5 * s); // the lamp on the black water
  return deck;
}
/** A rope bridge sagging between two decks. */
function ropeBridge(ctx, x0, y0, x1, y1, s, c) {
  const sag = 18 * s; ctx.strokeStyle = c.rope; ctx.lineWidth = 1.6 * s;
  for (const dy of [0, -16 * s]) { ctx.beginPath(); ctx.moveTo(x0, y0 + dy); ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag * 2 + dy, x1, y1 + dy); ctx.stroke(); }
  ctx.fillStyle = c.wood; for (let k = 1; k < 14; k++) { const t = k / 14; const x = x0 + (x1 - x0) * t; const y = (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * ((y0 + y1) / 2 + sag * 2) + t * t * y1; ctx.fillRect(x - 3 * s, y - 1 * s, 6 * s, 3 * s); }
}
function hubVillage(B, zoneBuild, which) {
  const pal = zoneBuild(B); const { H, u, SW, seed } = B;
  const i = B.layers.findIndex((L) => L.factor === 0.55); const side = which === 'farmland' ? 1 : -1;
  const c = which === 'farmland'
    ? { wall: '#d8c8a0', straw: '#d9a441', trunk: '#3d2c20', light: '#f2c56b', stone: '#9a968a', roof: '#7a5a3a', water: '#4f8a8b', shade: '#3a2638', rope: '#a8945c', near: '#4a6446', leaf: '#6f8a4e', iron: '#2e2a28' }
    : { wood: '#6a5640', reed: '#a59a6a', trunk: '#2f2a22', light: '#efd9a0', shade: '#2e2a3c', ink: '#1c1612', rope: '#a8945c', near: '#33493d', water: '#1d2a2a' };
  const cv = canvas(SW, H * 0.64); const ctx = cv.getContext('2d'); const y0 = H * 0.16; const rnd = prng(seed + 900); const by = H * 0.735 - y0;
  if (which === 'farmland') {
    const f = periodic(rnd, 3); const pts = ridge(SW, by + 4 * u, 14 * u, f, rnd); ridgePath(ctx, pts, H * 0.64);
    ctx.fillStyle = vgrad(ctx, by - 20 * u, H * 0.64, [shade(c.near, 0.1), c.near]); ctx.fill(); dryRidge(ctx, pts, mix(c.near, c.light, 0.4), rnd, 2.6 * u, 0.5);
    const n = Math.round(SW / (230 * u));
    for (let k = 0; k < n; k++) {
      const x = (k + 0.5) * (SW / n); const y = ridgeAt(pts, x) + 8 * u; const r2 = prng(seed + 910 + k); const kind = k % 5;
      wrap(SW, x, 120 * u, (xx) => {
        if (kind === 1) { millL(ctx, xx, y, u, c, r2, side); if (xx === x) B.amb.spin.push({ x: x - 56 * u, y: y0 + y - 30 * u, factor: 0.55, rate: 0.5, a0: 0, sp: wheelSprite(u, c) }); }
        else if (kind === 3) { wellL(ctx, xx - 50 * u, y + 4 * u, u, c, side); watchPostL(ctx, xx + 40 * u, y + 4 * u, u, c, side); if (xx === x) B.amb.fires.push({ x: x + 40 * u, y: y0 + y - 132 * u, s: 0.45, ph: k, factor: 0.55 }); }
        else { const ch = cottageL(ctx, xx, y, u * (0.95 + r2() * 0.2), c, r2, side); if (xx === x) B.amb.smoke.push({ sp: haloSprite(`smokeH|${u}`, 20 * u, '#8a8478', 0.8), x: ch.cx, y: y0 + ch.cy, factor: 0.55, n: 5, life: 6, r: 10 * u, rise: 110 * u, drift: 0.5, a: 0.35 }); }
      });
    }
  } else {
    ctx.fillStyle = vgrad(ctx, by - 10 * u, H * 0.64, [mix(c.water, '#4a5c58', 0.3), c.water]); ctx.fillRect(0, by - 6 * u, SW, H * 0.64);
    const n = Math.round(SW / (210 * u)); const decks = [];
    for (let k = 0; k < n; k++) { const x = (k + 0.5) * (SW / n); const y = by - (k % 2 ? 10 : 0) * u; const r2 = prng(seed + 930 + k); let d = 0; wrap(SW, x, 120 * u, (xx) => { const dd = stiltHouseL(ctx, xx, y, u * (0.95 + r2() * 0.2), c, r2, side); if (xx === x) d = dd; }); decks.push([x, d]); }
    for (let k = 0; k < decks.length; k++) { const [x0, d0] = decks[k]; const [x1, d1] = k + 1 < decks.length ? decks[k + 1] : [decks[0][0] + SW, decks[0][1]]; wrap(SW, x0, SW / n, () => {}); ropeBridge(ctx, x0 + 42 * u, d0 - 2 * u, x1 - 42 * u, d1 - 2 * u, u, c); if (x1 > SW) ropeBridge(ctx, x0 + 42 * u - SW, d0 - 2 * u, x1 - 42 * u - SW, d1 - 2 * u, u, c); }
    for (let k = 0; k < 40; k++) { ctx.fillStyle = rgba('#efd9a0', 0.25); ctx.fillRect(rnd() * SW, by + rnd() * 40 * u, (10 + rnd() * 30) * u, 1.2 * u); }
  }
  B.layers[i] = { canvas: cv, y: y0, factor: 0.55 };
  return pal;
}
BUILD['hub-farmland'] = (B) => hubVillage(B, BUILD.farmland, 'farmland');
BUILD['hub-wetlands'] = (B) => hubVillage(B, BUILD.wetlands, 'wetlands');

// ================================================================== the road's end (behind the demo-end screen)
// The edge of the fens at sundown, looking on along the road: the moors of the Reach with their standing stones, a warm
// haze where the Wastes lie, a dark band of forest and, on the far horizon, a mountain with a thread of smoke: the four
// zones and the end the full game goes on to (docs/lore/world.md 2, the order of src/content/zones.js). The hero stands at
// the left by the last signpost of the demo's road, looking out.
BUILD.roadsend = (B) => {
  const { W, H, u, gy, lg } = B; const seed = B.seed; const side = 1;
  const c = { sky: ['#2a2f42', '#5a4a5e', '#c9825a', '#f0c27e'], sun: '#fbe2a8', sunGlow: '#f2c56b', cloud: '#7a5e6a', cloudLit: '#f0b27a', cloudShade: '#3a3046' };
  sky(B, (ctx) => {
    const rnd = prng(seed + 51);
    ctx.fillStyle = vgrad(ctx, 0, H * 0.6, c.sky); ctx.fillRect(0, 0, W, H);
    glow(ctx, W * 0.8, H * 0.5, W * 0.6, '#f2c56b', 0.35, H * 0.35, 0.3);
    lowSun(ctx, W * 0.8, H * 0.47, H * 0.055, c, rnd, H, 6, true, 0.9);
    for (let i = 0; i < 40; i++) { ctx.fillStyle = rgba('#f1e3c0', 0.2 + rnd() * 0.4); ctx.beginPath(); ctx.arc(rnd() * W * 0.6, rnd() * H * 0.2, (0.5 + rnd() * 0.8) * u, 0, TAU); ctx.fill(); }
    streaks(ctx, W, H, u, c, rnd, side, 9, 0.12, 0.4, 0.55);
    // the far lands, back to front, each a step warmer and darker (atmospheric distance)
    const bandAt = (base, amp, k, col, litA, n = 4) => { const f = periodic(rnd, n); const pts = ridge(W, H * base, H * amp, f, rnd, 6, 1); ridgePath(ctx, pts, H); ctx.fillStyle = col; ctx.fill(); dryRidge(ctx, pts, '#f6cf8e', rnd, 1.6 * u, litA); return pts; };
    // the mountain with its smoke, far right of centre
    { const mx = W * 0.62; const top = H * 0.3; ctx.fillStyle = mix('#5e5068', c.sky[2], 0.35); ctx.beginPath(); ctx.moveTo(mx - W * 0.2, H * 0.56); ctx.lineTo(mx - 24 * u, top + 6 * u); ctx.lineTo(mx - 8 * u, top); ctx.lineTo(mx + 10 * u, top + 2 * u); ctx.lineTo(mx + 26 * u, top + 10 * u); ctx.lineTo(mx + W * 0.22, H * 0.56); ctx.closePath(); ctx.fill();
      ctx.fillStyle = rgba('#f6cf8e', 0.25); ctx.beginPath(); ctx.moveTo(mx + 10 * u, top + 2 * u); ctx.lineTo(mx + W * 0.22, H * 0.56); ctx.lineTo(mx + W * 0.08, H * 0.56); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = rgba('#5a4a52', 0.5); ctx.lineCap = 'round'; ctx.lineWidth = 7 * u; ctx.beginPath(); ctx.moveTo(mx, top); ctx.bezierCurveTo(mx - 10 * u, top - 50 * u, mx + 40 * u, top - 80 * u, mx + 20 * u, top - 140 * u); ctx.stroke(); glow(ctx, mx, top + 2 * u, 12 * u, '#e0782e', 0.6); }
    bandAt(0.56, 0.05, 0, mix('#3e3c50', c.sky[2], 0.45), 0.25, 6); // the dark forest
    { const pts = bandAt(0.6, 0.035, 0, mix('#8a6a58', c.sky[3], 0.45), 0.4, 3); for (const x of [W * 0.48, W * 0.72]) { const y = ridgeAt(pts, x); ctx.fillStyle = mix('#7a5a4c', c.sky[3], 0.35); ctx.beginPath(); ctx.moveTo(x - 50 * u, y + 4 * u); ctx.lineTo(x - 36 * u, y - 22 * u); ctx.lineTo(x + 34 * u, y - 24 * u); ctx.lineTo(x + 48 * u, y + 4 * u); ctx.fill(); } ctx.fillStyle = mix('#6a5048', c.sky[3], 0.3); ctx.fillRect(W * 0.58, ridgeAt(pts, W * 0.58) - 30 * u, 4 * u, 32 * u); } // the Wastes' mesas and an obelisk
    { const pts = bandAt(0.66, 0.06, 0, mix('#5a6458', c.sky[2], 0.3), 0.45, 4); for (let i = 0; i < 7; i++) { const x = W * (0.3 + rnd() * 0.6); const y = ridgeAt(pts, x); ctx.fillStyle = shade('#5a6458', -0.25); ctx.fillRect(x, y - 10 * u, 3.4 * u, 12 * u); } } // the moors and their standing stones
    band(ctx, 0, W, H * 0.55, H * 0.7, '#e8b880', 0.3);
    // the fen's edge: dark reeds, a last pool holding the sky, the road climbing out of the reeds to the right
    { const pts = bandAt(0.73, 0.03, 0, '#2c3a30', 0.4, 3); ctx.fillStyle = vgrad(ctx, H * 0.72, H, ['#3a4434', '#2a3024']); ctx.fillRect(0, H * 0.76, W, H);
      ctx.fillStyle = mix(lg.water, '#f0c27e', 0.45); ctx.beginPath(); cutBlob(ctx, W * 0.45, H * 0.775, W * 0.16, 6 * u, rnd, 0.1, 11); ctx.fill();
      ctx.strokeStyle = rgba('#a88a5c', 0.8); ctx.lineWidth = 16 * u; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-20 * u, gy + 10 * u); ctx.quadraticCurveTo(W * 0.5, gy + 18 * u, W * 0.72, H * 0.7); ctx.quadraticCurveTo(W * 0.8, H * 0.66, W * 0.9, H * 0.64); ctx.stroke();
      ctx.strokeStyle = rgba('#f6cf8e', 0.35); ctx.lineWidth = 3 * u; ctx.stroke();
      for (let i = 0; i < 26; i++) reedsL(ctx, rnd() * W, H * (0.76 + rnd() * 0.05), u * (0.8 + rnd() * 0.5), { reed: '#5a5a3a', near: '#2c3a30', light: '#f6cf8e', trunk: '#2a2218' }, rnd, 8, 70);
      // the last signpost of the demo's road: two blank boards pointing on
      const sx = W * 0.155; ctx.fillStyle = '#3d2c20'; ctx.fillRect(sx - 3 * u, gy - 120 * u, 6 * u, 124 * u);
      for (const [dy, dir] of [[-112, 1], [-86, -1]]) { ctx.fillStyle = '#7a5a3a'; ctx.beginPath(); ctx.moveTo(sx, gy + dy * u); ctx.lineTo(sx + dir * 54 * u, gy + dy * u); ctx.lineTo(sx + dir * 64 * u, gy + (dy + 8) * u); ctx.lineTo(sx + dir * 54 * u, gy + (dy + 16) * u); ctx.lineTo(sx, gy + (dy + 16) * u); ctx.closePath(); ctx.fill(); ctx.fillStyle = rgba('#f6cf8e', 0.35); ctx.fillRect(sx + (dir > 0 ? 0 : -54 * u), gy + dy * u, 54 * u, 2 * u); } }
    grain(ctx, rnd, 0, 0, W, H, 1200, 0.03, 7 * u);
  });
  const fg = '#1e2418';
  clumps(B, B.amb.fore, 6, H * 1.01, 6 * u, 0, (i, rnd) => clumpSprite(`fe|${i}|${u}`, u * (1 + rnd() * 0.4), [shade(fg, -0.2), fg, mix(fg, '#f6cf8e', 0.15)], prng(seed + 880 + i), 22, 40, 110, 30, 0.4, '#2a2218'), 0.12, seed + 76);
  birds(B, 4, 0.18, 0.38, '#2a2230', 1.1, 3);
  B.amb.smoke.push({ sp: haloSprite(`smokeV|${u}`, 20 * u, '#5a4a52', 0.7), x: W * 0.62 + 20 * u, y: H * 0.3 - 120 * u, factor: 0, n: 4, life: 9, r: 16 * u, rise: 60 * u, drift: 0.8, a: 0.3 });
  return { near: '#2c3a30', leaf: '#4a5a3a', light: '#f6cf8e', accent: lg.ochre, ui: { tint: lg.ochre }, grade: 'rgba(242,170,100,0.06)', stone: '#7a7468' };
};
