// Lantern Gouache figures (art overhaul stage A2, docs/specs/art-overhaul.md 3; docs/art/style-guide.md 2-8, draft; D120,
// D184, D187). Every actor of the demo is drawn here as a figure, not a segment rig: a cut-out puppet of shaped parts (a
// head with a face, neck, torso, upper arm, forearm, hand, thigh, shin and foot; a beast's body, legs, head and tail), posed
// every frame from the clock and the action's progress (idle breathing and weight shift, walk, attack with anticipation,
// strike and follow-through, cast with gather and release, hit, death) with cloth, hair and tails that trail the body, and
// painted as it is drawn by the A0 paint kit (three values per shape from the scene's key light, a glaze and grain on the
// masses). No sprites, no image files, no canvas filters. Imports only util.js and theme.js (rule U6); looks.js chooses
// between these figures and today's rigs (art-actors.js) by the art style on screen.
//
//   drawFigure(ctx, x, y, s, look, anim)   one actor, feet at (x, y), s px per unit (scene.js); anim: { t, walk, phase,
//                                          act: { kind, p }, dead, flip, light, flatPaint, calm (reduced motion) }
//   drawFigurePortrait(ctx, size, look)    head and shoulders, three-quarter view, for the unit frames (hud.js)
//   lanternHeroLook, lanternPetLook, lanternFoeLook, lanternBeastLook, lanternNpcLook   the looks (data the figures read)
//   warmPaint(light), paintTones(col, light, heavy), DEFAULT_KEY   the paint kit's glaze textures and values (A0)
import { shade, rgba, mix, clamp, ease, glowBall, prng } from './util.js';

const TAU = Math.PI * 2;

// ================================================================== the paint kit (A0; style guide 3, 4)
// Each shape is filled once with a band gradient along the key light (bands(): from the side away from the light to the
// side toward it): a darker edge value of its own hue, the base, a warm lit value, with soft inner edges, inside the shape
// (nothing grows, nothing reads as an outline). A mass (torso, robe, cloak, a beast's body) then gets one fill of the glaze
// pattern (glazeCanvas): the glaze toward the shadow side of the figure, contact shade at the feet, a faint lit tint and
// gouache grain, anchored to the actor. Smaller parts take the glaze mixed into their colour where they stand (glazed()).
/** Band widths in actor units, the soft inner edge, the light's rise (style guide 15, the constants). */
const LP = { edge: 2, edgeHeavy: 3, lit: 1.3, litBack: 2.4, soft: 0.7, rise: -0.32 };
/** Parts narrower than this along the light (units) are painted flat (R9; pShape). */
const BAND_MIN = 6;
/** The key light of a portrait, or of an actor drawn without one: from the right, farmland's colours (art-world.js key). */
export const DEFAULT_KEY = Object.freeze({ dir: 1, lit: '#f6d48a', shade: '#3a2638' });
const turn = ([x, y], a) => { const c = Math.cos(a); const s = Math.sin(a); return [x * c - y * s, x * s + y * c]; };

/**
 * The paint kit of one actor this frame. anim.light: { dir (+1: the key light is to the right of the actor on screen, -1:
 * to the left), lit, shade (the light's warm and shadow colours), heavy (the heavier edge of an elite, rare or dungeon
 * boss) }; anim.flatPaint: one flat fill per shape. rot: the rotation already set on ctx in the actor's frame (a fall), so
 * the light keeps its direction on screen. gw: the glaze's half-width factor (a wide brute, a long beast).
 */
function paintKit(ctx, anim, kind, gw = 1, rot = 0) {
  const Lt = anim.light || DEFAULT_KEY;
  const lx = (Lt.dir < 0 ? -1 : 1) * (anim.flip ? -1 : 1);
  const n = Math.hypot(1, LP.rise);
  const m = ctx.getTransform ? ctx.getTransform() : null; const px = m ? Math.hypot(m.a, m.b) : 2;
  // a key light behind the figure (lx < 0: it faces away from the light) gives a wider rim, so a figure lit from behind
  // still separates from its backdrop (R6; the zone 2 heroes)
  const K = { ctx, kind, lx, bx: gw, Lt, heavy: !!Lt.heavy, d: Lt.heavy ? LP.edgeHeavy : LP.edge, e: lx < 0 ? LP.litBack : LP.lit,
    flat: !!anim.flatPaint, L: turn([lx / n, LP.rise / n], -rot), at: null, glaze: null, px };
  if (!K.flat) K.glaze = glazeFill(ctx, K);
  return K;
}
/** The kit inside a nested frame turned by the canvas angle rot (a weapon, a head): the light turned back; glaze read at `at`. */
const within = (K, rot, at) => ({ ...K, L: turn(K.L, -rot), at });

// the glaze and grain of a mass, by rig: the box it covers (actor units, feet at y 0), the half width the glaze spans, the
// height of the contact shade over the feet, texture px per unit, grain strokes
const GLAZE = {
  humanoid: { x0: -60, x1: 60, y0: -170, y1: 10, span: 26, contact: 31, res: 2.5, grain: 300 },
  beast: { x0: -80, x1: 80, y0: -90, y1: 10, span: 46, contact: 30, res: 2.5, grain: 220 },
  hawk: { x0: -45, x1: 45, y0: -40, y1: 30, span: 30, contact: 0, res: 2.5, grain: 70 },
};
const glazeTex = new Map(); const glazePat = new WeakMap();
/** The glaze texture of a rig under a light (built once per rig, side and colours). */
function glazeCanvas(kind, lx, lit, sh) {
  const key = `${kind}|${lx}|${lit}|${sh}`;
  let cv = glazeTex.get(key); if (cv) return cv;
  const G = GLAZE[kind];
  cv = document.createElement('canvas'); cv.width = Math.ceil((G.x1 - G.x0) * G.res); cv.height = Math.ceil((G.y1 - G.y0) * G.res);
  const g = cv.getContext('2d'); g.setTransform(G.res, 0, 0, G.res, -G.x0 * G.res, -G.y0 * G.res);
  const gx = g.createLinearGradient(-lx * G.span * 1.2, 0, lx * G.span * 1.2, 0);
  gx.addColorStop(0, rgba(sh, 0.42)); gx.addColorStop(0.5, rgba(sh, 0.1)); gx.addColorStop(0.72, rgba(sh, 0)); gx.addColorStop(1, rgba(lit, 0.1));
  g.fillStyle = gx; g.fillRect(G.x0, G.y0, G.x1 - G.x0, G.y1 - G.y0);
  if (G.contact) {
    const gv = g.createLinearGradient(0, 0, 0, -G.contact); gv.addColorStop(0, rgba(sh, 0.38)); gv.addColorStop(1, rgba(sh, 0));
    g.fillStyle = gv; g.fillRect(G.x0, -G.contact, G.x1 - G.x0, G.contact + G.y1);
  }
  const rnd = prng(9); g.lineCap = 'round';
  for (let i = 0; i < G.grain; i++) {
    const x = G.x0 + rnd() * (G.x1 - G.x0); const y = G.y0 + rnd() * (G.y1 - G.y0); const a = (rnd() - 0.5) * 0.5; const l = 2.6 + rnd() * 4.6;
    g.strokeStyle = i % 2 ? 'rgba(255,240,210,0.06)' : 'rgba(30,20,14,0.065)'; g.lineWidth = 0.7 + rnd() * 1.05;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  glazeTex.set(key, cv);
  return cv;
}
/** Build the glaze textures of a light now (scene.js, when a Lantern backdrop is built), so no fight pays for one. */
export function warmPaint(light = DEFAULT_KEY) {
  if (typeof document === 'undefined') return;
  for (const kind of Object.keys(GLAZE)) for (const lx of [-1, 1]) glazeCanvas(kind, lx, light.lit || DEFAULT_KEY.lit, light.shade || DEFAULT_KEY.shade);
}
/** The glaze pattern for this kit on ctx (one per context and texture), set to the actor's frame and width. */
function glazeFill(ctx, K) {
  if (typeof document === 'undefined' || typeof DOMMatrix === 'undefined' || !ctx.createPattern) return null;
  const cv = glazeCanvas(K.kind, K.lx, K.Lt.lit, K.Lt.shade);
  let m = glazePat.get(ctx); if (!m) { m = new Map(); glazePat.set(ctx, m); }
  let p = m.get(cv); if (!p) { p = ctx.createPattern(cv, 'no-repeat'); m.set(cv, p); }
  if (!p || !p.setTransform) return null;
  const G = GLAZE[K.kind];
  p.setTransform(new DOMMatrix([K.bx / G.res, 0, 0, 1 / G.res, G.x0 * K.bx, G.y0]));
  return p;
}
/** The glaze the texture lays at (x, y) in the actor's frame: [share of the shadow colour, share of the lit colour]. */
function glazeAt(K, x, y) {
  const G = GLAZE[K.kind]; const f = clamp((K.lx * x / (G.span * K.bx * 1.2) + 1) / 2, 0, 1);
  let s = f < 0.5 ? 0.42 - 0.64 * f : f < 0.72 ? 0.1 * (0.72 - f) / 0.22 : 0;
  const l = f > 0.72 ? 0.1 * (f - 0.72) / 0.28 : 0;
  if (G.contact) s = 1 - (1 - s) * (1 - 0.38 * clamp(1 + y / G.contact, 0, 1));
  return [s, l];
}
const glazedCache = new Map(); const toneCache = new Map();
/** A colour with the glaze of its place mixed in (in 32 steps, so a moving limb does not flicker). */
function glazed(K, col, x, y) {
  if (typeof col !== 'string' || col[0] !== '#') return col;
  const [s, l] = glazeAt(K, x, y); const qs = Math.round(s * 32); const ql = Math.round(l * 32);
  if (!qs && !ql) return col;
  const key = `${col}|${qs}|${ql}|${K.Lt.lit}|${K.Lt.shade}`;
  let v = glazedCache.get(key);
  if (!v) { v = mix(mix(col, K.Lt.lit, ql / 32), K.Lt.shade, qs / 32); if (glazedCache.size > 40000) glazedCache.clear(); glazedCache.set(key, v); }
  return v;
}
/** A colour's values under the kit's light (style guide 2.2): the darker edge, the lit edge, the deep of a far part. */
function tones(K, col) {
  const key = `${col}|${K.Lt.lit}|${K.Lt.shade}|${K.heavy ? 1 : 0}`;
  let t = toneCache.get(key);
  if (!t) {
    t = typeof col !== 'string' || col[0] !== '#' ? { edge: col, lit: col, deep: col } : {
      edge: K.heavy ? mix(shade(col, -0.46), K.Lt.shade, 0.4) : mix(shade(col, -0.3), K.Lt.shade, 0.3),
      lit: mix(shade(col, 0.16), K.Lt.lit, 0.45),
      deep: mix(shade(col, -0.2), K.Lt.shade, 0.18),
    };
    if (toneCache.size > 40000) toneCache.clear();
    toneCache.set(key, t);
  }
  return t;
}
/**
 * The three values of a paint under a key light (style guide 2.2), for code outside the figures (the icons, the style
 * sheet): { base, edge, lit, deep }. light: { lit, shade } (DEFAULT_KEY: zone 1's sun); heavy: an elite's edge.
 */
export function paintTones(col, light = DEFAULT_KEY, heavy = false) { return { base: col, ...tones({ Lt: light, heavy: !!heavy }, col) }; }
/**
 * The band gradient of a shape whose extent along the kit's light runs from p0 to p1: the edge band K.d wide on the far
 * side, the lit band K.e wide on the near side (a far part: its deep value instead of base and lit), soft inner edges.
 */
function bands(K, base, x0, y0, x1, y1, len, mode) {
  const T = tones(K, base); const g = K.ctx.createLinearGradient(x0, y0, x1, y1);
  const d = Math.min(0.42, K.d / len); const s = Math.min(0.12, LP.soft / len);
  g.addColorStop(0, T.edge); g.addColorStop(d, T.edge);
  if (mode === 'far') { g.addColorStop(Math.min(1, d + s), T.deep); return g; }
  const e = Math.min(0.3, K.e / len); const top = Math.max(d + s, 1 - e - s);
  g.addColorStop(Math.min(1, d + s), base); g.addColorStop(top, base); g.addColorStop(Math.min(1, Math.max(top, 1 - e)), T.lit); g.addColorStop(1, T.lit);
  return g;
}

class Shape {
  constructor(K, F) { this.p = new Path2D(); this.lx = K.L[0]; this.ly = K.L[1]; this.F = F; this.a = Infinity; this.b = -Infinity; this.n = 0; this.sx = 0; this.sy = 0; this.px = 0; this.py = 0; }
  add(x, y, h = 0) { const q = x * this.lx + y * this.ly; if (q - h < this.a) this.a = q - h; if (q + h > this.b) this.b = q + h; this.sx += x; this.sy += y; this.n++; }
  m(x, y) { if (this.F) [x, y] = this.F.p(x, y); this.p.moveTo(x, y); this.add(x, y); this.px = x; this.py = y; return this; }
  l(x, y) { if (this.F) [x, y] = this.F.p(x, y); this.p.lineTo(x, y); this.add(x, y); this.px = x; this.py = y; return this; }
  q(qx, qy, x, y) {
    if (this.F) { [qx, qy] = this.F.p(qx, qy); [x, y] = this.F.p(x, y); }
    this.p.quadraticCurveTo(qx, qy, x, y); this.add((this.px + 2 * qx + x) / 4, (this.py + 2 * qy + y) / 4); this.add(x, y); this.px = x; this.py = y; return this;
  }
  rect(x, y, w, h) { this.m(x, y).l(x + w, y).l(x + w, y + h).l(x, y + h); return this.z(); }
  ell(x, y, rx, ry, rot = 0) {
    if (this.F) { [x, y] = this.F.p(x, y); rot += this.F.r; }
    this.p.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot)); this.p.ellipse(x, y, rx, ry, rot, 0, TAU);
    const c = Math.cos(rot); const s = Math.sin(rot);
    this.add(x, y, Math.hypot(rx * (this.lx * c + this.ly * s), ry * (this.ly * c - this.lx * s))); return this;
  }
  z() { this.p.closePath(); return this; }
  mid() { return this.n ? [this.sx / this.n, this.sy / this.n] : [0, 0]; }
  get p0() { return this.a; }
  get p1() { return this.b; }
}
/**
 * A Path2D with its middle and its extent along the kit's light (p0..p1), for pShape and pStroke. F (optional): a frame
 * (frame()) whose points are mapped into the actor's frame as the path is built, so a part of a turned frame is still one
 * path in the actor's frame (its bands and glaze stay true to the light).
 */
function shape(K, F = null) { return new Shape(K, F); }

/**
 * Paint a filled shape. mode: 'mass' (the bands, then the glaze pattern), 'part' (the bands on a base with the glaze of
 * its middle mixed in), 'far' (edge band and a deep value: a part on the far side, in shade), 'flat' (one plain fill of the
 * glazed colour). over(): drawn on the shape before the glaze.
 */
function pShape(K, S, col, mode = 'part', over = null) {
  const c = K.ctx; const [cx, cy] = S.mid();
  const base = mode === 'mass' && !K.flat ? col : glazed(K, col, ...(K.at || [cx, cy]));
  // R9 (frame time): a gradient fill costs about five flat fills, so a part on the far side takes its deep value flat and
  // a part under BAND_MIN units across the light (a finger, a buckle, an ear) takes its base flat: their bands would be a
  // pixel or two at fight size. The masses and the larger near parts keep the bands.
  const ext = S.p1 - S.p0;
  if (K.flat || mode === 'flat' || !(ext > 0)) c.fillStyle = base;
  else if (mode === 'far') c.fillStyle = tones(K, base).deep;
  else if (ext < BAND_MIN && mode !== 'mass') c.fillStyle = base;
  else { const [lx, ly] = K.L; c.fillStyle = bands(K, base, lx * S.p0, ly * S.p0, lx * S.p1, ly * S.p1, ext, mode); }
  c.fill(S.p);
  if (over) over();
  if (mode === 'mass' && K.glaze && !K.flat) { c.fillStyle = K.glaze; c.fill(S.p); }
}
/** Paint a curved stroke (a strap, a string, a tail): its bands along the light across the curve's own extent. */
function pStroke(K, S, w, col, mode = 'part') {
  const c = K.ctx; const [cx, cy] = S.mid(); const base = glazed(K, col, ...(K.at || [cx, cy]));
  c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = Math.max(0.3, w);
  if (K.flat || mode === 'flat' || (S.p1 - S.p0 + w) < BAND_MIN) c.strokeStyle = base;
  else if (mode === 'far') c.strokeStyle = tones(K, base).deep;
  else {
    const [lx, ly] = K.L; const p0 = S.p0 - w / 2; const p1 = S.p1 + w / 2;
    c.strokeStyle = bands(K, base, lx * p0, ly * p0, lx * p1, ly * p1, Math.max(w, p1 - p0), mode);
  }
  c.stroke(S.p);
}
/** A flat mark (a seam, a stitch, an eye, a buckle's pin): one fill or stroke of the glazed colour, no bands. */
function mark(K, S, col, w = 0) {
  // level of detail (R9): a line under MARK_MIN_PX px wide, or a dot under twice that across, is not drawn at the size it is
  // drawn at (a seam, a stitch, a lace dot at fight size); close-ups and portraits keep them
  const px = K.px || 2;
  if (w ? w * px < MARK_MIN_PX : (S.p1 - S.p0) * px < MARK_MIN_PX * 2) return;
  const c = K.ctx; const [cx, cy] = S.mid(); const v = glazed(K, col, ...(K.at || [cx, cy]));
  if (w) { c.lineCap = w * px < 2 ? 'butt' : 'round'; c.lineJoin = 'round'; c.lineWidth = w; c.strokeStyle = v; c.stroke(S.p); } else { c.fillStyle = v; c.fill(S.p); }
}
/** Marks (mark()) thinner than this many device px are left out (R9). */
const MARK_MIN_PX = 1.0;

// ================================================================== geometry
/** A point len along the angle a from o (0: straight down, positive: forward, toward +x). */
const along = (o, len, a) => [o[0] + Math.sin(a) * len, o[1] + Math.cos(a) * len];
/** The angle (0 down, positive forward) from a to b. */
const angTo = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const lerp2 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
/** A frame: origin o, turned by the canvas angle r (ctx.rotate's sense); p(x, y) maps a point of the frame to its parent. */
function frame(o, r) { const c = Math.cos(r); const s = Math.sin(r); return { o, r, p: (x, y) => [o[0] + x * c - y * s, o[1] + x * s + y * c] }; }
/** The frame of a limb from joint a along the angle ang (0 down, positive forward): local +y runs down the limb. */
const limbFrame = (a, ang) => frame(a, -ang);
/**
 * Two-bone IK: [joint, end] of a limb from root a toward target t with bones l1 and l2; bend +1 puts the joint on the
 * left of a->t on screen (an elbow behind and below), -1 on the right (a knee in front). Out of reach: straight toward t.
 */
function ik(a, t, l1, l2, bend) {
  let dx = t[0] - a[0]; let dy = t[1] - a[1]; let d = Math.hypot(dx, dy) || 1e-6;
  const max = (l1 + l2) * 0.999; const min = Math.abs(l1 - l2) + 0.01;
  if (d > max) { dx *= max / d; dy *= max / d; d = max; } else if (d < min) { dx *= min / d; dy *= min / d; d = min; }
  const A = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const g = Math.atan2(dy, dx) + bend * A;
  return [[a[0] + Math.cos(g) * l1, a[1] + Math.sin(g) * l1], [a[0] + dx, a[1] + dy]];
}
/** Blend two poses (flat objects of numbers and [x, y] pairs; anything else switches at the middle). */
function blend(A, B, k) {
  if (k <= 0) return A; if (k >= 1) return { ...A, ...B };
  const o = {};
  for (const key in A) {
    const a = A[key]; const b = B[key] === undefined ? a : B[key];
    if (typeof a === 'number' && typeof b === 'number') o[key] = a + (b - a) * k;
    else if (Array.isArray(a) && Array.isArray(b)) o[key] = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    else o[key] = k < 0.5 ? a : b;
  }
  return o;
}
/** The pose of an action at progress p from keys [[p, pose, easing into it], ...] in order of p. */
function keyed(keys, p) {
  let i = 0; while (i < keys.length - 2 && p >= keys[i + 1][0]) i++;
  const [p0, A] = keys[i]; const [p1, B, ez] = keys[i + 1];
  const k = p1 > p0 ? clamp((p - p0) / (p1 - p0), 0, 1) : 1;
  return blend(A, B, (ez || ease.inOut)(k));
}
const smooth = (k) => k * k * (3 - 2 * k);
/** A quadratic's control point that makes it pass through m at its middle (from a to b). */
const thru = (a, m, b) => [2 * m[0] - (a[0] + b[0]) / 2, 2 * m[1] - (a[1] + b[1]) / 2];

// ================================================================== the humanoid puppet: pose
// Units: actor units, feet at y 0, up is -y, facing right (+x). A hero is about 100 units tall (style guide 6). Angles of
// limbs: 0 straight down, positive forward. Hand and weapon angles in a pose are absolute, in the same sense (pi/2 points
// forward, pi straight up). A pose (q) holds the pelvis offset (x, y: + is lower), the lean of the lower and upper torso
// and the head, the hand targets n and f (from the pelvis), the feet fn and ff (on the ground), the weapons' angles, the
// face (mouth, squint), the bow's draw and the cloth signals (lift, stream).
const HUM = { thigh: 23.5, shin: 21.5, ankle: 3.2, lo: 13, hi: 17.5, neck: 4.4, upper: 16.2, fore: 14.4 };

/** The idle pose of a look: its stance, breathing (a 3 s loop), a slow shift of weight and the head looking about. */
function idlePose(L, t, amp = 1) {
  const st = L.stance; const pr = L.prop; const sd = L.seed || 0;
  const br = Math.sin(t * 2.1 + sd) * amp; const sh = Math.sin(t * 0.83 + sd * 1.7) * amp;
  const lk = Math.sin(t * 0.57 + sd * 2.3) * amp; const an = Math.sin(t * 1.7 + sd) * amp; const af = Math.sin(t * 1.7 + sd + 1) * amp;
  return {
    x: sh * 0.75, y: br * 0.25, lean: pr.lean + sh * 0.014, chest: pr.stoop + br * 0.012, head: (pr.headTilt || 0) + lk * 0.035,
    n: [st.n[0] + sh * 0.4 + an * 0.5, st.n[1] - br * 0.45], na: st.na, nw: st.nw + an * 0.02,
    f: [st.f[0] + sh * 0.4 + af * 0.4, st.f[1] - br * 0.35], fa: st.fa, fw: st.fw + af * 0.015,
    fn: [st.fn, 0], ff: [st.ff, 0], tn: 0, tf: 0, mouth: 0, squint: 0, draw: 0, lift: 0, stream: 0, swing: 0, br,
  };
}
/** The walk: feet on a gait cycle (stance on the ground, swing in an arc), the pelvis low at contact, arms in counter-swing. */
function walkPose(q, L, ph) {
  const S = 8.5 * (L.prop.leg || 1);
  const foot = (phi) => {
    const u = ((phi / TAU) % 1 + 1) % 1;
    if (u < 0.5) return [S * (1 - 4 * u), 0, u > 0.38 ? -(u - 0.38) * 3 : 0];
    const k = (u - 0.5) * 2; return [-S + 2 * S * ease.inOut(k), -Math.sin(k * Math.PI) * 5.2, 0.35 * Math.sin(k * Math.PI) * (k < 0.5 ? -1 : 0.6)];
  };
  const a = foot(ph); const b = foot(ph + Math.PI); const u = ((ph / TAU) % 1 + 1) % 1;
  const sw = Math.cos(ph) * (L.swing ?? 1);
  return { ...q, fn: [a[0] + L.stance.fn * 0.25, a[1]], ff: [b[0] + L.stance.ff * 0.25, b[1]], tn: a[2], tf: b[2], y: q.y + 1.4 * Math.cos(4 * Math.PI * u) - 0.6,
    lean: q.lean + 0.07, n: [q.n[0] - sw * 6 * (L.swingN ?? 1), q.n[1] - Math.abs(sw) * 1.2], f: [q.f[0] + sw * 6 * (L.swingF ?? 1), q.f[1] - Math.abs(sw) * 1.2],
    nw: q.nw - sw * 0.12 * (L.swingN ?? 1), stream: 1, swing: sw };
}

/** The humanoid's pose this frame (joints in the actor's frame), from its look and anim. */
function humanPose(L, anim) {
  const pr = L.prop; const h = pr.h; const w = pr.w; const t = anim.t || 0; const calm = !!anim.calm;
  const thigh = HUM.thigh * h * pr.leg; const shin = HUM.shin * h * pr.leg; const ank = HUM.ankle * h;
  const up = HUM.upper * h * pr.arm; const fore = HUM.fore * h * pr.arm; const lo = HUM.lo * h * pr.torso; const hi = HUM.hi * h * pr.torso;
  const still = 1 - clamp(anim.dead || 0, 0, 1); // the dead do not breathe: a body that has fallen is still
  const q0 = idlePose(L, t, still);
  let q = anim.walk ? walkPose(q0, L, anim.phase || 0) : q0;
  const act = anim.act; const p = act ? clamp(act.p, 0, 1) : 0;
  let actK = null;
  if (act) {
    const M = MOVES[L.moves] || MOVES.claws; const fn = M[act.kind] || MOVES.common[act.kind];
    if (fn) {
      const keys = fn(q, L); actK = act.kind;
      let qa = keyed(keys, p);
      if (calm && act.kind === 'hit') qa = blend(q, qa, 0.3);
      q = qa;
    }
  }
  // death (style guide 8.1): the knees go, the body folds, then it falls back onto the ground (the fall about the back heel)
  const dead = clamp(anim.dead || 0, 0, 1); let fall = 0; let pivot = [0, 0];
  if (dead > 0) {
    const c = ease.out(clamp(dead / 0.34, 0, 1));
    // limp: the weapons go slack in the hands and hang toward the ground (L.drop: their angle then)
    const dropN = L.dropN ?? 0.35; const dropF = L.dropF ?? 0.3;
    q = blend(q, { ...q, y: 10, lean: q.lean + 0.32, chest: q.chest + 0.22, head: 0.45, n: [5, 4], f: [9, 5], nw: dropN, fw: dropF, na: 0.2, fa: 0.2, squint: 1, mouth: 0.25, lift: 0, draw: 0, stream: 0, open: 0 }, c);
    const f = clamp((dead - 0.2) / 0.62, 0, 1); const fe = ease.in(f);
    fall = -1.47 * fe; if (!calm && dead > 0.82) fall += 0.075 * Math.sin(((dead - 0.82) / 0.18) * Math.PI);
    // falling back the legs straighten, so the body lies flat; the arms fall open beside it
    q = blend(q, { ...q, y: 0.5, lean: -0.04, chest: 0.04, head: -0.2, n: [-6, -24], f: [4, -26], nw: dropN - 0.5, fw: dropF - 0.6, fn: [q.fn[0] + 3, 0], ff: [q.ff[0] + 1, 0] }, smooth(f));
    pivot = [Math.min(q.fn[0], q.ff[0]) * h - 3, 0];
  }
  // solve: the torso in two frames (lower, upper), the head on the neck, legs and arms by IK
  const pel = [q.x * h, -(thigh + shin + ank) * (1 - pr.crouch) + q.y * h];
  const fLo = frame(pel, q.lean); const mid = fLo.p(0, -lo); const fHi = frame(mid, q.lean + q.chest);
  const neck = fHi.p(0.6 * w, -hi - (q.br || 0) * 0.22);
  const shN = fHi.p(-3.0 * w, -hi + 3.4); const shF = fHi.p(3.8 * w, -hi + 2.4);
  const nr = q.lean + q.chest + (pr.neck || 0);
  const fN = frame(neck, nr);
  const head = fN.p(1.2 * pr.head + (pr.neckOut || 0), -HUM.neck * h - 8.0 * pr.head);
  const headRot = q.lean * 0.45 + q.chest * 0.45 + q.head + (pr.neck || 0) * 0.35;
  const hipN = fLo.p(-1.9 * w, 1.6); const hipF = fLo.p(2.3 * w, 1.0);
  const aN = [q.fn[0] * h, q.fn[1] * h - ank]; const aF = [q.ff[0] * h, q.ff[1] * h - ank];
  const [knN, ankN] = ik(hipN, aN, thigh, shin, -1); const [knF, ankF] = ik(hipF, aF, thigh, shin, -1);
  const hN = [pel[0] + q.n[0] * h, pel[1] + q.n[1] * h]; const hF = [pel[0] + q.f[0] * h, pel[1] + q.f[1] * h];
  const [elN, wrN] = ik(shN, hN, up, fore, L.elbowN ?? 1); const [elF, wrF] = ik(shF, hF, up, fore, L.elbowF ?? 1);
  // secondary motion (cloth, hair, tails): a sway of its own, streaming back while walking or lunging, blown by a cast
  const sd = L.seed || 0; const amp = calm ? 0.4 : 1;
  let sway = Math.sin(t * 1.3 + sd) * 0.04 * still + q.stream * (0.3 + 0.07 * Math.sin((anim.phase || 0) * 2));
  if (actK === 'melee' || actK === 'smash') sway += 0.38 * Math.max(-0.4, Math.cos(Math.PI * clamp(p - 0.1, 0, 1))) * (L.lunge ?? 1);
  if (actK === 'hit') sway -= 0.42 * Math.sin(Math.PI * p);
  sway += q.lift * 0.3;
  if (dead > 0) sway = sway * (1 - dead) - 0.25 * dead;
  return {
    q, h, w, pr, pel, fLo, fHi, mid, neck, head, headRot, shN, shF, elN, elF, wrN, wrF, hipN, hipF, knN, knF, ankN, ankF,
    thigh, shin, up, fore, lo, hi, fall, pivot, dead, act: actK, p, t,
    sway: sway * amp, flap: (Math.sin(t * 2.3 + sd * 3) * amp + (q.stream ? Math.sin((anim.phase || 0) * 2) * 1.5 : 0)) * still,
    blink: !dead && (((t + sd * 5) % 4.3) < 0.13),
  };
}

// ------------------------------------------------------------------ movesets: the key poses of each action
// Each returns keys for keyed() from the pose q the action starts from. Contact (the hit landing, the cast or arrow
// released) is at p 0.5 for melee and smash and 0.6 for cast and shoot (scene.js POSE_KEY); the wind-up before it is
// anticipation (eased out into a held, coiled pose), the strike eases in (fast), the follow-through eases out past the
// target, the recovery returns to the stance.
const MOVES = {
  common: {
    // a heavy figure (L.hitK > 1: brutes, stone) staggers: a bigger rock back, a step back with the far foot, a slower recovery
    hit: (q, L) => { const k = L.hitK || 1; return [[0, q], [0.2, { ...q, x: q.x - 3.5 * k, y: q.y + 2.2 * k, lean: q.lean - 0.24 * k, chest: q.chest - 0.08 * k, head: q.head - 0.3, n: [q.n[0] - 3 * k, q.n[1] - 5], f: [q.f[0] + 2, q.f[1] - 6], ff: [q.ff[0] - 4 * (k - 1), 0], nw: q.nw + 0.25 * (k - 1), squint: 1, mouth: 0.6 }, ease.out], [k > 1 ? 0.45 : 0.2, { ...q, x: q.x - 3 * k, y: q.y + 2.5 * k, lean: q.lean - 0.16 * k, ff: [q.ff[0] - 4 * (k - 1), 0], squint: 1, mouth: 0.4 }, ease.inOut], [1, q, ease.inOut]]; },
    cheer: (q, L) => [[0, q], [0.35, { ...q, y: q.y - 2.5, head: q.head - 0.18, lean: q.lean - 0.06, n: [6, -60], nw: Math.PI * 0.92, f: [14, -56], fw: Math.PI * 0.85, mouth: 0.7 }, ease.out], [0.7, { ...q, y: q.y - 1, head: q.head - 0.12, n: [5, -58], nw: Math.PI * 0.95, f: [13, -55], fw: Math.PI * 0.9, mouth: 0.5 }], [1, q, ease.inOut]],
    item: (q) => [[0, q], [0.45, { ...q, head: q.head - 0.32, lean: q.lean - 0.05, n: [10, -36], na: Math.PI * 0.85, nw: q.nw - 0.4, potion: 1 }, ease.out], [0.7, { ...q, head: q.head - 0.38, n: [9, -38], na: Math.PI * 0.9, potion: 1 }], [1, q, ease.inOut]],
    cast: (q) => [[0, q], [0.45, { ...q, y: q.y + 1.5, lean: q.lean - 0.06, n: [7, -22], na: Math.PI * 0.7, f: [10, -24], fa: Math.PI * 0.75, lift: 0.8, open: 1 }, ease.out], [0.6, { ...q, lean: q.lean + 0.12, n: [16, -26], na: Math.PI * 0.55, f: [20, -30], fa: Math.PI * 0.6, lift: 1, open: 1, mouth: 0.3 }, ease.in], [1, q, ease.inOut]],
    melee: (q) => [[0, q], [0.33, { ...q, x: q.x - 2, lean: q.lean - 0.1, n: [-4, -30], nw: 2.8 }, ease.out], [0.5, { ...q, x: q.x + 4, lean: q.lean + 0.3, n: [26, -18], nw: 1.5, mouth: 0.4 }, ease.in], [0.7, { ...q, x: q.x + 3, lean: q.lean + 0.24, n: [18, -8], nw: 1.0 }, ease.out], [1, q, ease.inOut]],
  },
  // the Rogue and every knife-fighter: a coiled crouch, a stab with the near blade, the far blade slashing after it
  blades: {
    melee: (q) => [
      [0, q],
      [0.3, { ...q, x: q.x - 3, y: q.y + 2.5, lean: q.lean - 0.12, chest: q.chest - 0.05, head: q.head - 0.04, n: [-7, -30], nw: 2.7, f: [13, -18], fw: 2.2, fn: [q.fn[0] + 1, 0] }, ease.out],
      [0.5, { ...q, x: q.x + 7, y: q.y + 4.5, lean: q.lean + 0.4, chest: q.chest + 0.1, head: q.head + 0.12, n: [31, -20], nw: 1.62, f: [3, -9], fw: 2.5, fn: [q.fn[0] + 10, 0], ff: [q.ff[0] - 5, 0], mouth: 0.45 }, ease.in],
      [0.68, { ...q, x: q.x + 6, y: q.y + 4, lean: q.lean + 0.34, chest: q.chest + 0.06, n: [15, -13], nw: 1.25, f: [28, -21], fw: 1.55, fn: [q.fn[0] + 10, 0], ff: [q.ff[0] - 5, 0], mouth: 0.3 }, ease.out],
      [1, q, ease.inOut],
    ],
    smash: (q) => MOVES.blades.melee(q),
  },
  // the Hunter: the bow comes up, the near hand draws the string to the cheek, release (the hand flies back open), settle
  bow: {
    shoot: (q) => [
      [0, q],
      [0.24, { ...q, lean: q.lean - 0.02, chest: q.chest - 0.04, f: [17, -27], fw: Math.PI * 0.97, fa: 1.45, n: [13, -27], na: 1.7, draw: 0.1, head: q.head + 0.02 }, ease.out],
      [0.6, { ...q, x: q.x - 1.2, lean: q.lean - 0.06, chest: q.chest - 0.1, f: [23, -29], fw: Math.PI * 0.985, fa: 1.5, n: [-2, -33], na: 1.6, draw: 1, head: q.head + 0.06, squint: 0.4 }, ease.out],
      [0.67, { ...q, x: q.x - 1.6, lean: q.lean - 0.08, chest: q.chest - 0.1, f: [24, -28], fw: Math.PI * 0.95, fa: 1.5, n: [-9, -31], na: 1.2, open: 1, draw: 0, head: q.head + 0.04 }, ease.out],
      [0.82, { ...q, lean: q.lean - 0.04, f: [21, -24], fw: Math.PI * 0.95, fa: 1.4, n: [-4, -22], na: 0.8, open: 1 }, ease.inOut],
      [1, q, ease.inOut],
    ],
    melee: (q) => [[0, q], [0.3, { ...q, lean: q.lean - 0.1, f: [-2, -30], fw: Math.PI * 0.7, n: [-6, -18] }, ease.out], [0.5, { ...q, x: q.x + 4, lean: q.lean + 0.28, f: [26, -20], fw: Math.PI * 0.45, n: [8, -14], mouth: 0.4 }, ease.in], [1, q, ease.inOut]],
  },
  // the Mage and staff-casters: the staff rises and draws back while the free hand gathers at the chest, then both thrust
  staff: {
    cast: (q) => [
      [0, q],
      [0.42, { ...q, y: q.y + 2, lean: q.lean - 0.08, chest: q.chest - 0.04, head: q.head - 0.06, n: [5, -28], nw: Math.PI * 0.93, f: [7, -21], fa: Math.PI * 0.62, open: 1, lift: 0.9 }, ease.out],
      [0.6, { ...q, y: q.y + 0.5, x: q.x + 2, lean: q.lean + 0.16, chest: q.chest + 0.06, head: q.head + 0.06, n: [19, -25], nw: Math.PI * 0.72, f: [24, -24], fa: Math.PI * 0.52, open: 1, lift: 1, mouth: 0.35 }, ease.in],
      [0.75, { ...q, x: q.x + 1.5, lean: q.lean + 0.12, n: [17, -23], nw: Math.PI * 0.76, f: [21, -22], fa: Math.PI * 0.55, open: 1, lift: 0.6 }, ease.out],
      [1, q, ease.inOut],
    ],
    melee: (q) => [[0, q], [0.32, { ...q, lean: q.lean - 0.1, n: [0, -24], nw: Math.PI * 0.82 }, ease.out], [0.5, { ...q, x: q.x + 4, lean: q.lean + 0.28, n: [22, -20], nw: Math.PI * 0.55, mouth: 0.4 }, ease.in], [0.7, { ...q, x: q.x + 3, lean: q.lean + 0.2, n: [19, -16], nw: Math.PI * 0.58 }, ease.out], [1, q, ease.inOut]],
    smash: (q) => [[0, q], [0.3, { ...q, y: q.y - 1, lean: q.lean - 0.16, n: [0, -46], nw: Math.PI * 0.98, f: [4, -44] }, ease.out], [0.5, { ...q, y: q.y + 4, lean: q.lean + 0.38, n: [22, -12], nw: Math.PI * 0.45, f: [18, -12], mouth: 0.5 }, ease.in], [0.72, { ...q, y: q.y + 3.5, lean: q.lean + 0.32, n: [21, -10], nw: Math.PI * 0.42, f: [17, -10] }, ease.out], [1, q, ease.inOut]],
  },
};

// enemy movesets: a two-handed weapon (a post, a strongbox, a crank), a one-handed weapon with a shield, bare hands that claw
// and cast, a long pole; every enemy also has the common hit, cast and the rest
Object.assign(MOVES, {
  heavy: {
    melee: (q) => [[0, q], [0.33, { ...q, x: q.x - 3, y: q.y + 1.5, lean: q.lean - 0.18, chest: q.chest - 0.1, n: [-12, -34], nw: Math.PI * 0.78, f: [-6, -32], mouth: 0.3 }, ease.out],
      [0.5, { ...q, x: q.x + 6, y: q.y + 4, lean: q.lean + 0.42, chest: q.chest + 0.12, head: q.head + 0.1, n: [28, -14], nw: Math.PI * 0.42, f: [22, -12], fn: [q.fn[0] + 8, 0], mouth: 0.8 }, ease.in],
      [0.7, { ...q, x: q.x + 5, y: q.y + 4.5, lean: q.lean + 0.48, chest: q.chest + 0.1, n: [24, -2], nw: Math.PI * 0.2, f: [18, -1], fn: [q.fn[0] + 8, 0], mouth: 0.4 }, ease.out], [1, q, ease.inOut]],
    smash: (q) => [[0, q], [0.3, { ...q, y: q.y - 1.5, lean: q.lean - 0.22, chest: q.chest - 0.18, head: q.head - 0.15, n: [-4, -60], nw: Math.PI * 1.05, f: [2, -58], mouth: 0.6 }, ease.out],
      [0.5, { ...q, x: q.x + 5, y: q.y + 6, lean: q.lean + 0.55, chest: q.chest + 0.2, head: q.head + 0.2, n: [26, -6], nw: Math.PI * 0.32, f: [20, -5], fn: [q.fn[0] + 7, 0], mouth: 0.9 }, ease.in],
      [0.75, { ...q, x: q.x + 4, y: q.y + 6.5, lean: q.lean + 0.52, chest: q.chest + 0.18, n: [27, -2], nw: Math.PI * 0.28, f: [21, -1], fn: [q.fn[0] + 7, 0] }, ease.out], [1, q, ease.inOut]],
  },
  onehand: {
    melee: (q) => [[0, q], [0.33, { ...q, x: q.x - 2, lean: q.lean - 0.14, n: [-6, -36], nw: Math.PI * 0.95, f: [q.f[0] + 4, q.f[1] - 4] }, ease.out],
      [0.5, { ...q, x: q.x + 5, y: q.y + 3, lean: q.lean + 0.34, n: [27, -14], nw: Math.PI * 0.42, f: [q.f[0] + 6, q.f[1]], fn: [q.fn[0] + 7, 0], mouth: 0.5 }, ease.in],
      [0.7, { ...q, x: q.x + 4, y: q.y + 3, lean: q.lean + 0.3, n: [20, -4], nw: Math.PI * 0.25, fn: [q.fn[0] + 7, 0] }, ease.out], [1, q, ease.inOut]],
    smash: (q) => MOVES.heavy.smash(q),
  },
  claws: {
    melee: (q) => [[0, q], [0.33, { ...q, x: q.x - 2, lean: q.lean - 0.12, n: [-2, -38], na: Math.PI * 0.85, open: 1 }, ease.out],
      [0.5, { ...q, x: q.x + 5, y: q.y + 2, lean: q.lean + 0.36, n: [26, -14], na: Math.PI * 0.4, f: [16, -20], open: 1, mouth: 0.7 }, ease.in], [1, q, ease.inOut]],
    cast: (q) => [[0, q], [0.42, { ...q, y: q.y + 2, lean: q.lean - 0.1, head: q.head - 0.08, n: [4, -28], na: Math.PI * 0.75, f: [9, -27], fa: Math.PI * 0.7, open: 1, lift: 0.9 }, ease.out],
      [0.6, { ...q, x: q.x + 3, lean: q.lean + 0.2, n: [24, -26], na: Math.PI * 0.52, f: [27, -29], fa: Math.PI * 0.55, open: 1, lift: 1, mouth: 0.6 }, ease.in],
      [0.78, { ...q, x: q.x + 2, lean: q.lean + 0.14, n: [21, -24], na: Math.PI * 0.55, f: [23, -26], fa: Math.PI * 0.58, open: 1, lift: 0.5 }, ease.out], [1, q, ease.inOut]],
    smash: (q) => MOVES.claws.melee(q),
  },
  pole: {
    melee: (q) => [[0, q], [0.33, { ...q, x: q.x - 4, lean: q.lean - 0.12, n: [-8, -24], nw: Math.PI * 0.62, f: [4, -28], fw: Math.PI * 0.62 }, ease.out],
      [0.5, { ...q, x: q.x + 7, y: q.y + 3, lean: q.lean + 0.32, n: [20, -22], nw: Math.PI * 0.52, f: [32, -26], fw: Math.PI * 0.52, fn: [q.fn[0] + 8, 0], mouth: 0.5 }, ease.in],
      [0.7, { ...q, x: q.x + 5, y: q.y + 3, lean: q.lean + 0.26, n: [16, -18], nw: Math.PI * 0.5, f: [28, -22], fw: Math.PI * 0.5, fn: [q.fn[0] + 8, 0] }, ease.out], [1, q, ease.inOut]],
    smash: (q) => MOVES.heavy.smash(q),
  },
});
MOVES.staffM = { melee: MOVES.staff.melee, smash: MOVES.staff.smash, cast: MOVES.staff.cast };

// ================================================================== the humanoid puppet: parts
/**
 * A limb part from joint a to joint b: a tapered capsule (radius r0 at a, r1 at b) with a bulge on its front (+x of the
 * limb hanging down) and back, the bulge's height tb along it; painted in mode (part, far, flat, mass).
 */
function limb(K, a, b, r0, r1, col, mode = 'part', bf = 0, bb = 0, tb = 0.45) {
  const len = dist(a, b); const F = limbFrame(a, angTo(a, b));
  const S = shape(K, F)
    .m(-r0, 0).q(-(r0 + r1) / 2 - 2 * bb, len * tb, -r1, len).q(0, len + r1 * 1.3, r1, len)
    .q((r0 + r1) / 2 + 2 * bf, len * tb, r0, 0).q(0, -r0 * 1.3, -r0, 0).z();
  pShape(K, S, col, mode);
  return F;
}
/** A band round a limb from t0 to t1 of its length (a cuff, a bracer, a boot top): its own slightly wider capsule piece. */
function sleeveBand(K, a, b, t0, t1, r0, r1, col, mode = 'part') {
  const A = lerp2(a, b, t0); const B = lerp2(a, b, t1); const len = dist(A, B); const F = limbFrame(A, angTo(a, b));
  const S = shape(K, F).m(-r0, -0.2).q(-(r0 + r1) / 2 - 0.4, len * 0.5, -r1, len).q(0, len + r1 * 0.35, r1, len).q((r0 + r1) / 2 + 0.4, len * 0.5, r0, -0.2).q(0, -r0 * 0.4, -r0, -0.2).z();
  pShape(K, S, col, mode);
  return { F, len };
}

/** A hand at the wrist w pointing along ang: 'fist' (gripping), 'open' (a cast, a release), 'relaxed', 'claw'. */
function hand(K, wr, ang, col, kind, mode = 'part', z = 1) {
  const F = limbFrame(wr, ang); const S = shape(K, F);
  if (kind === 'open') {
    S.m(-2.1 * z, 0).q(-2.9 * z, 2.6 * z, -2.3 * z, 4.6 * z).l(-2.2 * z, 7.2 * z).q(-1.5 * z, 8.0 * z, -0.9 * z, 7.0 * z).l(-0.5 * z, 5.6 * z)
      .l(0.1 * z, 8.0 * z).q(0.9 * z, 8.6 * z, 1.4 * z, 7.4 * z).l(1.3 * z, 5.2 * z).q(2.8 * z, 4.4 * z, 3.6 * z, 2.2 * z)
      .q(4.4 * z, 0.8 * z, 3.0 * z, 0.4 * z).q(2.2 * z, -0.6 * z, -2.1 * z, 0).z();
  } else if (kind === 'claw') {
    S.m(-2.3 * z, 0).q(-3.2 * z, 3 * z, -2.8 * z, 5 * z).l(-3.6 * z, 8.6 * z).l(-1.9 * z, 5.8 * z).l(-0.8 * z, 9.2 * z).l(0.2 * z, 5.9 * z)
      .l(1.8 * z, 8.8 * z).l(1.9 * z, 5 * z).q(3.4 * z, 3.4 * z, 2.5 * z, 0).q(0, -0.8 * z, -2.3 * z, 0).z();
  } else if (kind === 'relaxed') {
    S.m(-2.2 * z, 0).q(-3.0 * z, 3.2 * z, -2.1 * z, 6.2 * z).q(-1.0 * z, 8.4 * z, 1.0 * z, 7.4 * z).q(2.6 * z, 6.2 * z, 2.7 * z, 3.6 * z)
      .q(3.9 * z, 2.6 * z, 3.4 * z, 1.0 * z).q(2.6 * z, -0.4 * z, -2.2 * z, 0).z();
  } else { // fist: palm and folded fingers, the thumb wrapped over the front
    S.m(-2.4 * z, -0.2).q(-3.4 * z, 3.2 * z, -2.6 * z, 5.6 * z).q(-0.4 * z, 7.6 * z, 2.3 * z, 6.0 * z).q(3.5 * z, 3.4 * z, 2.6 * z, 0.2 * z).q(0, -1.4 * z, -2.4 * z, -0.2).z();
  }
  pShape(K, S, col, mode);
  if (kind === 'fist') mark(K, shape(K, F).m(1.0 * z, 1.6 * z).q(3.6 * z, 2.4 * z, 2.2 * z, 4.6 * z), shade(col, -0.32), 0.7 * z);
  return F;
}

// ------------------------------------------------------------------ legs and feet
/** A boot or shoe at the ankle, pitched by tilt (radians, + toes down): heel, sole and toe in the ankle's frame (+x forward). */
function bootL(K, an, tilt, col, mode, z = 1, kind = 'boot') {
  const F = frame(an, tilt); const S = shape(K, F);
  if (kind === 'bare') S.m(-2.6 * z, -2.4 * z).q(-4.0 * z, 1.4 * z, -2.8 * z, 3.2 * z).l(7.6 * z, 3.2 * z).q(9.8 * z, 3.0 * z, 9.0 * z, 1.2 * z).q(6.0 * z, -0.6 * z, 2.6 * z, -1.8 * z).q(2.2 * z, -2.6 * z, 2.2 * z, -3.4 * z).z();
  else if (kind === 'hoof') S.m(-2.8 * z, -3 * z).q(-3.8 * z, 1 * z, -3.2 * z, 3.2 * z).l(4.8 * z, 3.2 * z).q(5.6 * z, 0, 3.2 * z, -2.6 * z).z();
  else S.m(-3.2 * z, -3.4 * z).q(-4.6 * z, 1.2 * z, -3.7 * z, 3.2 * z).l(8.2 * z, 3.2 * z).q(10.4 * z, 3.0 * z, 9.8 * z, 0.8 * z).q(8.6 * z, -1.2 * z, 4.8 * z, -1.8 * z).q(2.6 * z, -2.6 * z, 2.6 * z, -3.8 * z).z();
  pShape(K, S, col, mode);
  if (kind === 'boot' && mode !== 'far') mark(K, shape(K, F).m(-3.6 * z, 2.9 * z).l(8.4 * z, 2.9 * z), shade(col, -0.35), 0.8);
  return F;
}
/** One leg (side 'n' near, 'f' far, in shade): thigh, shin, the boot's shaft and foot, by the look's legs. */
function legL(K, P, L, side) {
  const G = L.legs; const far = side === 'f'; const mode = far ? 'far' : 'part'; const w = P.w;
  const hip = far ? P.hipF : P.hipN; const kn = far ? P.knF : P.knN; const an = far ? P.ankF : P.ankN; const tilt = far ? P.q.tf : P.q.tn;
  const z = G.foot || 1;
  if (G.kind === 'robe') { bootL(K, an, tilt, G.boot, mode, z, G.shoe || 'boot'); return; }
  limb(K, hip, kn, 5.5 * w * (G.thick || 1), 4.0 * w * (G.thick || 1), G.col, mode, 0.7, 0.2, 0.45);
  limb(K, kn, an, 3.9 * w * (G.thick || 1), 2.4 * w * (G.thick || 1), G.col, mode, 0.1, 0.9, 0.32);
  if (G.wrap) for (const k of [0.45, 0.6, 0.75]) mark(K, shape(K, limbFrame(lerp2(kn, an, k), angTo(kn, an))).m(-3.2 * w, -1).l(3.2 * w, 1.2), G.wrap, 1.1);
  if (G.boot && G.shaft !== 0) {
    const t0 = G.shaft ?? 0.42;
    sleeveBand(K, kn, an, t0, 1.02, 3.6 * w * (G.thick || 1), 3.0 * w * (G.thick || 1), G.boot, mode);
    if (G.cuff) sleeveBand(K, kn, an, t0 - 0.06, t0 + 0.06, 4.0 * w * (G.thick || 1), 3.9 * w * (G.thick || 1), G.cuff, mode);
  }
  bootL(K, an, tilt, G.boot || G.col, mode, z, G.shoe || 'boot');
}

// ------------------------------------------------------------------ torso
/** The torso's outline in the actor's frame (the lower and upper torso frames of the pose), inset by `ins` units. */
function torsoPath(K, P, ins = 0, top = 1, belly = 0) {
  const w = P.w; const lo = P.lo; const hi = P.hi; const A = P.fLo; const B = P.fHi; const br = (P.q.br || 0) * 0.3;
  const S = shape(K);
  S.m(...A.p(-8.6 * w + ins, 3)).q(...A.p(-9.4 * w + ins, -lo * 0.5), ...A.p(-7.6 * w + ins, -lo));
  S.q(...B.p(-9.8 * w + ins, -hi * 0.42), ...B.p(-7.6 * w + ins, -hi * 0.86 * top));
  S.q(...B.p(-6.0 * w, -hi * 1.02 * top), ...B.p(-2.6 * w, -hi * top));
  S.l(...B.p(3.2 * w, -hi * top - 0.2));
  S.q(...B.p(6.4 * w - ins, -hi * 0.98 * top), ...B.p(7.4 * w - ins, -hi * 0.8 * top));
  S.q(...B.p(10.2 * w - ins + br, -hi * 0.42), ...B.p(7.0 * w - ins, 0));
  S.q(...A.p((8.6 + belly * 7) * w - ins, -lo * 0.4 + belly * 2), ...A.p((7.8 + belly * 2) * w - ins, 3.2));
  S.q(...A.p(0, 4.4), ...A.p(-8.6 * w + ins, 3));
  return S.z();
}
/** A point on the torso's front (fx = 1) or back (fx = -1) at height y (0 at the pelvis, -lo - hi at the neck). */
function torsoAt(P, x, y) { return y > -P.lo ? P.fLo.p(x * P.w, y) : P.fHi.p(x * P.w, y + P.lo); }

/** A belt round the waist with a buckle at the front and, on some looks, a pouch. */
function beltL(K, P, B) {
  const w = P.w; const y0 = (B.y ?? -1) - 2.4; const y1 = y0 + 4.2;
  const S = shape(K).m(...torsoAt(P, -9.0, y0)).l(...torsoAt(P, 8.4, y0 - 0.4)).l(...torsoAt(P, 8.6, y1 - 0.3)).l(...torsoAt(P, -9.2, y1)).z();
  pShape(K, S, B.col, 'part');
  if (B.buckle) { const c = torsoAt(P, 5.2, (y0 + y1) / 2); pShape(K, shape(K).rect(c[0] - 1.6 * w, c[1] - 2.3, 3.2 * w, 4.6), B.buckle, 'part'); mark(K, shape(K).rect(c[0] - 0.5 * w, c[1] - 1.2, 1.0 * w, 2.4), shade(B.col, -0.2)); }
  if (B.pouch) { const c = torsoAt(P, -3.0, y1 + 1.2); pShape(K, shape(K).m(c[0] - 3.2, c[1] - 2.4).l(c[0] + 3.0, c[1] - 2.4).q(c[0] + 3.8, c[1] + 4.6, c[0] - 0.2, c[1] + 5.0).q(c[0] - 4.0, c[1] + 4.4, c[0] - 3.2, c[1] - 2.4).z(), B.pouch, 'part'); mark(K, shape(K).m(c[0] - 3.2, c[1] - 0.4).l(c[0] + 3.0, c[1] - 0.4), shade(B.pouch, -0.3), 0.8); }
}
/** A skirt below the belt (a tunic's tails, a coat's skirt): it hangs to `len`, its hem following the thighs. */
function skirtL(K, P, C) {
  const w = P.w; const len = C.len * P.h; const top = -1.5;
  const kN = P.knN; const kF = P.knF;
  const b0 = torsoAt(P, -9.0, top); const f0 = torsoAt(P, 8.2, top);
  const hemB = [Math.min(kN[0], kF[0]) - 8.5 * w - P.sway * 6, P.pel[1] + len * 0.95];
  const hemF = [Math.max(kN[0], kF[0]) + 4.5 * w, P.pel[1] + len * 0.82];
  const mid = [(hemB[0] + hemF[0]) / 2, Math.max(hemB[1], hemF[1]) + 2];
  const S = shape(K).m(...b0).q(b0[0] - 2.2 * w, (b0[1] + hemB[1]) / 2, ...hemB).q(mid[0] - 4, mid[1] + 1, ...mid).q(mid[0] + 4, mid[1], ...hemF).q(f0[0] + 2.0 * w, (f0[1] + hemF[1]) / 2, ...f0).z();
  pShape(K, S, C.col, 'part'); // R9 (D189): the glaze mixed into the colour, no second pattern fill
  if (C.split) mark(K, shape(K).m(mid[0] + 0.5, mid[1] - 0.5).l(mid[0] + 1.2, mid[1] - len * 0.45), shade(C.col, -0.35), 0.9);
  if (C.mail) for (let r = 1; r <= 3; r++) mark(K, shape(K).m(hemB[0] + 2, b0[1] + (hemB[1] - b0[1]) * r / 4).l(hemF[0] - 2, f0[1] + (hemF[1] - f0[1]) * r / 4), shade(C.col, -0.3), 1.1);
  if (C.trim) pStroke(K, shape(K).m(...hemB).q(mid[0] - 4, mid[1] + 1, ...mid).q(mid[0] + 4, mid[1], ...hemF), 1.6, C.trim);
}

// ------------------------------------------------------------------ arms
/** One arm (side 'n' or 'f'): upper arm and forearm in the sleeve, a bracer or cuff, the hand; returns the hand's frame. */
function armL(K, P, L, side) {
  const A = L.arms; const far = side === 'f'; const mode = far ? 'far' : 'part'; const w = P.w * (A.thick || 1);
  const sh = far ? P.shF : P.shN; const el = far ? P.elF : P.elN; const wr = far ? P.wrF : P.wrN;
  limb(K, sh, el, 4.2 * w, 3.3 * w, A.sleeve, mode, 0.5, 0.3, 0.4);
  limb(K, el, wr, 3.3 * w, 2.3 * w, A.fore || A.sleeve, mode, 0.7, 0.2, 0.3);
  if (A.bell) bellSleeve(K, el, wr, A.bell, A.cuff, mode, w);
  else if (A.bracer) { sleeveBand(K, el, wr, 0.36, 0.98, 3.4 * w, 2.7 * w, A.bracer, mode); if (!far && A.lace) for (const k of [0.5, 0.66, 0.82]) { const c = lerp2(el, wr, k); mark(K, shape(K).ell(c[0], c[1], 0.55, 0.55), A.lace); } }
  else if (A.cuff) sleeveBand(K, el, wr, 0.84, 1.0, 2.9 * w, 2.6 * w, A.cuff, mode);
  if (A.wrap && !far) for (const k of [0.45, 0.62, 0.79]) mark(K, shape(K, limbFrame(lerp2(el, wr, k), angTo(el, wr))).m(-2.9 * w, -0.8).l(2.9 * w, 0.9), A.wrap, 1.0);
  const q = P.q; const ang = far ? q.fa : q.na; const grip = far ? L.gripF : L.gripN;
  const kind = q.open ? 'open' : grip || 'relaxed';
  return hand(K, wr, ang, A.glove || L.skin, kind, mode, A.handZ || 1);
}
/** A wide sleeve that hangs from the forearm: its mouth falls toward the ground whatever the arm does. */
function bellSleeve(K, el, wr, col, cuff, mode, w) {
  const a = angTo(el, wr); const len = dist(el, wr);
  const m0 = lerp2(el, wr, 0.25); const m1 = lerp2(el, wr, 1.04);
  const dn = [m1[0] + Math.sin(a) * 1.5 - 1.5, m1[1] + 8.5 + Math.abs(Math.cos(a)) * 1.5];
  const n = [Math.cos(a), -Math.sin(a)]; // across the forearm
  const S = shape(K).m(m0[0] - n[0] * 3.6 * w, m0[1] - n[1] * 3.6 * w).l(m0[0] + n[0] * 3.6 * w, m0[1] + n[1] * 3.6 * w)
    .q(m1[0] + n[0] * 5.0 * w, m1[1] + n[1] * 5.0 * w, m1[0] + n[0] * 4.6 * w + 1, m1[1] + n[1] * 4.6 * w + 2.5)
    .q(dn[0] + 2, dn[1] + 1, dn[0], dn[1]).q(m1[0] - n[0] * 4.0 * w, m1[1] - n[1] * 3.0 * w + 3, m0[0] - n[0] * 3.6 * w, m0[1] - n[1] * 3.6 * w).z();
  pShape(K, S, col, mode);
  if (cuff) pStroke(K, shape(K).m(m1[0] + n[0] * 4.6 * w + 1, m1[1] + n[1] * 4.6 * w + 2.5).q(dn[0] + 2, dn[1] + 1, dn[0], dn[1]), 1.4, cuff, mode);
  void len;
}

// ------------------------------------------------------------------ the head
/** The neck from the torso to under the head: skin, darker under the jaw. */
function neckL(K, P, L) {
  const a = P.neck; const b = frame(P.head, P.headRot).p(-1.2, 6.2);
  limb(K, a, b, 3.4 * P.w, 3.0 * P.w, L.skin, 'part', 0, 0, 0.5);
}
/** The head and face: skull, ear, brow, eyes, nose, mouth, by the look's face kind, then hair and headwear. */
function headL(K, P, L, anim) {
  const ctx = K.ctx; const z = P.pr.head; const H = L.hat || {};
  const F = frame(P.head, P.headRot);
  const Kh = { ...K, at: P.head };
  const sp = (x, y) => F.p(x * z, y * z);
  // a shape in head units; k scales it about (cx, cy) (a hat larger than the head it sits on)
  const S = (k = 1, cx = 0, cy = 0) => shape(Kh, { p: (x, y) => sp(cx + (x - cx) * k, cy + (y - cy) * k), r: P.headRot });
  if (H.kind === 'hood') hoodBack(Kh, S, H, P);
  if (L.hairBack) hairBack(Kh, S, L, P);
  if (H.kind === 'wizard') hatBrimBack(Kh, S, H);
  if (L.face === 'sack') sackHead(Kh, S, L, P);
  else if (L.face === 'stone') stoneHead(Kh, S, L);
  else if (L.face === 'maw') mawHead(Kh, S, L, P);
  else { faceL(Kh, S, L, P, anim); faceExtra(Kh, S, L, P); }
  if (H.kind === 'hood') hoodFront(Kh, S, H, P, L);
  if (H.kind && !['hood', 'wizard'].includes(H.kind)) hatL(Kh, S, H, P, L);
  if (L.mask) maskL(Kh, S, L.mask, P);
  if (L.beard === 'long') beardL(Kh, S, L, P);
  if (H.kind === 'wizard') wizardHat(Kh, S, H, P);
  void ctx;
}
/** A three-quarter face looking right: skull and jaw, ear, brows, the eyes (small, never lit), nose, mouth; by kind. */
function faceL(K, S, L, P, anim) {
  const skin = L.skin; const kind = L.face || 'man';
  // the skull and face, one shape: crown, forehead, brow, nose, lips, chin, jaw
  const head = S().m(-8.0, -1.0).q(-8.7, -10.0, -0.6, -10.7).q(6.6, -11.0, 7.7, -4.6).q(8.2, -2.6, 7.7, -1.5)
    .q(7.7, -0.4, 8.8, 1.5).l(10.1, 3.2).q(9.7, 4.1, 8.4, 4.0).q(8.6, 4.7, 8.4, 5.3).q(8.1, 5.9, 8.3, 6.4)
    .q(8.5, 8.4, 6.7, 9.3).q(3.6, 10.7, 0.5, 8.7).q(-3.0, 6.9, -5.6, 5.1).q(-8.2, 3.2, -8.0, -1.0).z();
  pShape(K, head, skin, 'part');
  const dark = mix(skin, '#3d2c20', 0.5); const deep = L.eye || '#2b2118';
  // the ear
  pShape(K, S().m(-2.0, -1.4).q(-4.6, -2.4, -4.4, 1.2).q(-4.2, 3.8, -1.8, 3.4).q(-1.2, 1.0, -2.0, -1.4).z(), skin, 'part');
  mark(K, S().m(-2.6, -0.6).q(-3.8, 0.8, -2.4, 2.4), dark, 0.6);
  if (L.stubble) pShape(K, S().m(1.6, 3.8).q(5.0, 4.6, 7.4, 4.6).q(8.0, 7.0, 6.6, 9.2).q(3.6, 10.6, 0.6, 8.6).q(-0.8, 6.2, 1.6, 3.8).z(), mix(skin, L.hair || '#3d2c20', 0.32), 'flat');
  // brows
  const browC = L.brow || L.hair || '#3d2c20';
  mark(K, S().m(0.9, -3.5).q(2.8, -4.5, 5.0, -3.6), browC, 1.15 * (L.browW || 1));
  mark(K, S().m(6.1, -3.6).q(7.0, -3.8, 7.8, -2.9), browC, 0.95 * (L.browW || 1));
  // eyes: a warm white, the iris toward the front, an upper lid; closed or squinting on a hit or in death
  const sq = Math.max(P.q.squint || 0, P.blink ? 1 : 0);
  const white = mix(skin, '#f1e3c0', 0.62);
  if (sq < 0.85) {
    const hgt = 1.55 * (1 - sq * 0.7);
    mark(K, S().m(1.6, -1.2).q(3.1, -1.2 - hgt * 1.15, 4.7, -1.4).q(3.2, -1.2 + hgt * 0.8, 1.6, -1.2).z(), white);
    mark(K, S().ell(3.85, -1.3, 0.85, Math.min(0.85, hgt * 0.62)), deep);
    mark(K, S().m(6.25, -1.4).q(7.0, -1.4 - hgt, 7.6, -1.5).q(7.0, -1.3 + hgt * 0.6, 6.25, -1.4).z(), white);
    mark(K, S().ell(7.15, -1.45, 0.48, Math.min(0.62, hgt * 0.5)), deep);
  }
  mark(K, S().m(1.4, -1.3).q(3.1, -2.9 + sq * 1.3, 4.9, -1.5), shade(dark, -0.15), 0.75);
  mark(K, S().m(6.1, -1.5).q(7.0, -2.6 + sq * 1.0, 7.7, -1.6), shade(dark, -0.15), 0.6);
  // nose: the nostril and the shade under it; mouth
  mark(K, S().m(8.0, 3.7).q(8.9, 3.9, 9.4, 3.4), dark, 0.6);
  const mo = clamp(P.q.mouth || 0, 0, 1);
  if (!L.mask && L.beard !== 'long') {
    if (mo > 0.15) mark(K, S().m(6.2, 6.0).q(7.4, 5.6 - mo * 0.4, 8.1, 5.9).q(7.6, 6.4 + mo * 1.6, 6.2, 6.0).z(), mix(dark, '#2b2118', 0.4));
    else mark(K, S().m(6.0, 6.2).q(7.2, 5.9, 8.1, 6.0), dark, 0.6);
  }
  void kind; void anim;
}
/** The back of a hood: it wraps the skull, stands off it a little and, on a long hood, trails a peak down the back. */
function hoodBack(K, S, H, P) {
  const peak = H.peak === 'long' ? 1 : H.peak === 'point' ? 0.4 : 0; const tall = H.peak === 'tall' ? 1 : 0;
  const sw = P.sway * 4;
  const s = S().m(6.9, -6.4).q(5.8 - tall * 2, -13.2 - tall * 9, -3.2 - tall * 3, -13.6 - tall * 12).q(-9.6, -13.6 - peak * 2.5, -12.4 - peak * 2 - sw * 0.3, -6.0)
    .q(-14.0 - peak * 3 - sw, 0.8, -12.8 - peak * 5.2 - sw * 1.4, 6.6 + peak * 1.6).q(-11.0 - peak * 1.2, 11.4, -6.0, 13.6)
    .q(-1.0, 15.2, 3.2, 12.6).q(1.8, 9.0, 1.4, 4.0).q(0.6, -2.6, 6.9, -6.4).z();
  pShape(K, s, H.col, 'part');
}
/** The hood's front: its rim framing the face, and the shade the hood casts on the forehead and cheek. */
function hoodFront(K, S, H, P, L) {
  pShape(K, S().m(7.4, -5.8).q(5.6, -12.4, -0.6, -12.8).q(3.0, -11.6, 5.6, -8.2).q(6.6, -7.0, 7.4, -5.8).z(), H.col, 'part');
  mark(K, S().m(7.6, -5.4).q(2.4, -6.0, 0.9, -1.6).q(0.4, 3.8, 2.0, 9.2).q(-1.0, 3.6, -0.6, -1.4).q(0.6, -7.6, 7.6, -5.4).z(), rgba(shade(L.skin, -0.55), 0.35));
  pStroke(K, S().m(7.8, -5.8).q(1.6, -6.6, 0.8, -1.4).q(0.2, 4.4, 3.2, 12.8), 1.9, H.rim || shade(H.col, 0.12));
}
/** A mask of cloth over the lower face (the Rogue's scarf), pulled up to the bridge of the nose. */
function maskL(K, S, M, P) {
  pShape(K, S().m(10.4, 2.6).q(11.4, 7.6, 7.6, 10.4).q(3.0, 12.6, -2.8, 11.4).q(-3.6, 8.0, -2.2, 5.4).q(2.4, 3.4, 6.6, 2.4).q(8.6, 1.8, 10.4, 2.6).z(), M.col, 'part');
  mark(K, S().m(-1.8, 6.6).q(3.4, 5.2, 9.8, 4.6), shade(M.col, -0.28), 0.8);
  mark(K, S().m(-1.6, 9.0).q(3.6, 8.4, 8.6, 7.4), shade(M.col, -0.28), 0.7);
  void P;
}
/** Long hair behind the head and shoulders (it sways a little). */
function hairBack(K, S, L, P) {
  const sw = P.sway * 3;
  pShape(K, S().m(-1.0, -10.4).q(-9.6, -9.4, -10.0, -1.0).q(-10.6 - sw, 8.0, -9.0 - sw * 1.4, 15.4).q(-5.0 - sw, 15.0, -2.6, 11.6).q(-3.8, 3.4, -1.0, -10.4).z(), L.hair, 'part');
}
/** A long beard from the jaw to the chest, its point swaying; with a moustache. */
function beardL(K, S, L, P) {
  const sw = P.sway * 2.4; const c = L.hair;
  pShape(K, S().m(0.6, 4.2).q(4.0, 6.4, 8.6, 5.0).q(10.4, 9.0, 8.4, 13.4).q(6.0 - sw, 19.0, 2.8 - sw * 1.4, 22.6).q(0.6 - sw, 17.6, -1.2, 12.4).q(-2.2, 7.8, 0.6, 4.2).z(), c, 'part');
  mark(K, S().m(3.6, 9.0).q(4.4, 14.0, 3.0 - sw, 19.0), shade(c, -0.2), 0.7);
  mark(K, S().m(6.4, 9.6).q(6.6, 13.6, 5.2 - sw, 16.6), shade(c, -0.16), 0.6);
  pShape(K, S().m(5.0, 4.6).q(7.4, 3.6, 9.6, 4.4).q(10.2, 5.8, 9.0, 6.6).q(7.2, 5.6, 5.0, 4.6).z(), shade(c, 0.05), 'part');
}
/** The far half of a wide brim (behind the head). */
function hatBrimBack(K, S, H) {
  const tilt = H.tilt ?? -0.1; const k = H.scale || 1;
  pShape(K, S(k, -1.4, -8.2).ell(-1.4, -8.2, (H.brim || 15.5) * 0.98, 3.0, tilt), shade(H.col, -0.12), 'far');
}
/** The Mage's hat: a wide soft brim, a tall crown whose tip bends back and nods with the head, an ochre band, a paper tag. */
function wizardHat(K, S0, H, P) {
  const k = H.scale || 1; const S = () => S0(k, -1.4, -8.2);
  const tilt = H.tilt ?? -0.1; const sw = P.sway * 3 + (P.q.lift || 0) * 2.5; const B = H.brim || 15.5;
  const brim = S().m(-B - 1.4, -8.2 + Math.sin(tilt) * -B).q(-1.4, -5.0, B - 1.4, -8.2 + Math.sin(tilt) * B).q(-1.4, -11.2, -B - 1.4, -8.2 + Math.sin(tilt) * -B).z();
  pShape(K, brim, H.col, 'part');
  const crown = S().m(-8.6, -9.4).q(-7.0, -18.0, -3.6, -23.2).q(-2.4 - sw * 0.5, -27.0, -6.4 - sw, -30.2).q(-9.6 - sw * 1.4, -31.6, -11.8 - sw * 1.8, -29.0)
    .q(-8.2 - sw, -28.0, -1.0 - sw * 0.3, -25.2).q(3.2, -18.4, 6.6, -9.8).q(-1.0, -7.2, -8.6, -9.4).z();
  pShape(K, crown, H.col, 'part');
  pShape(K, S().m(-8.4, -10.6).q(-1.0, -8.4, 6.4, -11.0).l(5.8, -13.4).q(-1.0, -11.0, -7.8, -13.0).z(), H.band, 'part');
  mark(K, S().m(-11.8 - sw * 1.8, -29.0).q(-12.6 - sw * 2, -27.6, -12.0 - sw * 1.9, -26.6), shade(H.col, -0.3), 1.2);
  if (H.tag) { pShape(K, S().m(4.6, -11.6).l(7.2, -8.6).l(6.0, -5.4).l(3.6, -8.0).z(), H.tag, 'part'); }
}

// ------------------------------------------------------------------ back items and cloth
/** A cloak hung from the shoulders, behind the body: the hem sways, streams back on the move and lifts in a cast. */
function cloakL(K, P, C) {
  const h = P.h; const w = P.w; const len = C.len * 100 * h;
  const top = torsoAt(P, -3.0, -P.lo - P.hi + 2.5); const shB = torsoAt(P, -8.0, -P.lo - P.hi + 6);
  const a = (C.rest ?? 0.1) + P.sway * (C.give ?? 1);
  const hemB = [top[0] - Math.sin(a) * len - (C.flare ?? 7) * w, top[1] + Math.cos(a) * len];
  const hemF = [top[0] - Math.sin(a * 0.55) * len * 0.9 + 3 * w, top[1] + Math.cos(a * 0.55) * len * 0.92];
  const fl = P.flap * 1.2;
  const S = shape(K).m(top[0] + 3 * w, top[1] - 1).q(shB[0] - 6 * w, shB[1] - 2, shB[0] - 4 * w, shB[1] + 6)
    .q(hemB[0] + 3 - fl, (shB[1] + hemB[1]) / 2, hemB[0], hemB[1]);
  const n = C.rag || 4;
  for (let i = 1; i <= n; i++) { const k = i / n; const m = lerp2(hemB, hemF, k); S.l(m[0] - (i % 2 ? 1.2 : 0), m[1] + (i % 2 ? -2.4 : 0.8) + fl * 0.3); }
  S.q(hemF[0] + 6 * w, (top[1] + hemF[1]) / 2, top[0] + 3 * w, top[1] - 1).z();
  pShape(K, S, C.col, 'part'); // R9 (D189): the glaze mixed into the colour, no second pattern fill
  if (C.fold) { const m = lerp2(top, hemB, 0.55); pStroke(K, shape(K).m(top[0] - 2, top[1] + 8).q(m[0] + 4, m[1], hemB[0] + 8, hemB[1] - 3), 1.3, shade(C.col, -0.2)); }
}
/** The Hunter's quiver on the back: a leather tube at a slant, a band, the fletchings of five arrows over the shoulder. */
function quiverL(K, P, Q) {
  const base = torsoAt(P, -7.2, -P.lo + 2); const top = torsoAt(P, -1.0, -P.lo - P.hi + 1);
  const ang = angTo(base, top) + Math.PI; const F = limbFrame(top, ang + Math.PI);
  // the arrows: shafts out of the mouth, fletchings fanned
  for (let i = 0; i < 5; i++) {
    const dx = -2.4 + i * 1.2; const len = 7 + (i % 3) * 1.6; const lean = (i - 2) * 0.09;
    const a0 = F.p(dx, -1); const a1 = F.p(dx + Math.sin(lean) * len, -1 - len);
    mark(K, shape(K).m(...a0).l(...a1), '#8a6a44', 0.9);
    const fF = limbFrame(a1, angTo(a0, a1));
    pShape(K, shape(K, fF).m(0, 0).q(-1.9, -2.0, -1.4, -4.6).l(0, -3.2).l(1.4, -4.6).q(1.9, -2.0, 0, 0).z(), i % 2 ? Q.fletch : Q.fletch2 || Q.fletch, 'part');
  }
  const S = shape(K, F).m(-3.4, -1.6).q(0, -3.2, 3.4, -1.6).l(2.9, 25).q(0, 27, -2.9, 25).z();
  pShape(K, S, Q.col, 'part');
  pShape(K, shape(K, F).m(-3.5, 2.6).l(3.5, 2.6).l(3.4, 5.4).l(-3.4, 5.4).z(), Q.band, 'part');
  pShape(K, shape(K, F).m(-3.3, 19).l(3.1, 19).l(3.0, 21.4).l(-3.1, 21.4).z(), Q.band, 'part');
}
/** A short shoulder cape or mantle over the upper arms (its hem in tongues), drawn over the torso. */
function mantleL(K, P, M) {
  const w = P.w; const y0 = -P.lo - P.hi;
  const nb = torsoAt(P, -2.4, y0 + 0.5); const nf = torsoAt(P, 3.6, y0 + 0.4);
  const b = torsoAt(P, -10.2, y0 + (M.len || 13)); const f = torsoAt(P, 9.2, y0 + (M.len || 13) - 2);
  const sh = P.sway * 2;
  const S = shape(K).m(...nb).q(...torsoAt(P, -9.6, y0 + 2), b[0] - sh, b[1]);
  const n = 5; for (let i = 1; i <= n; i++) { const m = lerp2([b[0] - sh, b[1]], f, i / n); S.l(m[0], m[1] + (i % 2 ? 2.4 : -0.6)); }
  S.q(...torsoAt(P, 9.4, y0 + 2.5), ...nf).z();
  pShape(K, S, M.col, 'part');
  if (M.rim) pStroke(K, shape(K).m(...nb).q(...torsoAt(P, 0.6, y0 + 3.2), ...nf), 1.4, M.rim);
  void w;
}
/**
 * A ribbon along a centre line (a scarf's tail, a strand, a tail, a strap that hangs): its width runs from w0 to w1, the
 * edges smoothed through the points; fork (optional): the end cut in two tongues.
 */
function ribbon(K, pts, w0, w1, fork = 0) {
  const n = pts.length; const Lf = []; const Rt = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)]; const b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0]; let dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const w = (w0 + (w1 - w0) * (i / (n - 1))) / 2;
    Lf.push([pts[i][0] - dy * w, pts[i][1] + dx * w]); Rt.push([pts[i][0] + dy * w, pts[i][1] - dx * w]);
  }
  const S = shape(K).m(...Lf[0]);
  for (let i = 1; i < n - 1; i++) S.q(...Lf[i], ...lerp2(Lf[i], Lf[i + 1], 0.5));
  S.l(...Lf[n - 1]);
  if (fork) { const e = pts[n - 1]; const pv = pts[n - 2]; const d = dist(e, pv) || 1; S.l(e[0] - (e[0] - pv[0]) / d * fork, e[1] - (e[1] - pv[1]) / d * fork); }
  S.l(...Rt[n - 1]);
  for (let i = n - 2; i > 0; i--) S.q(...Rt[i], ...lerp2(Rt[i], Rt[i - 1], 0.5));
  return S.l(...Rt[0]).z();
}
/** A scarf's tail streaming from the back of the neck: a cloth ribbon whose end trails the body's motion and flutters. */
function scarfTail(K, P, C) {
  const root = torsoAt(P, -3.6, -P.lo - P.hi + 1.6); const sw = P.sway; const fl = P.flap;
  const len = C.len || 26; const a = 0.62 + sw * 1.4;
  const pts = [root];
  for (let i = 1; i <= 4; i++) { const k = i / 4; const aa = a + k * 0.5 + Math.sin(P.t * 3.1 + i * 1.3) * 0.08 * (1 + Math.abs(sw)); const pv = pts[i - 1]; pts.push([pv[0] - Math.sin(aa) * len / 4, pv[1] + Math.cos(aa) * len / 4 + fl * 0.35 * k]); }
  pShape(K, ribbon(K, pts, 4.4, 3.2, 2.2), C.col, 'part');
  const e = pts[4]; const m = pts[2];
  mark(K, shape(K).m(...lerp2(root, m, 0.3)).q(m[0], m[1] + 0.6, e[0] + 1.2, e[1] + 0.2), shade(C.col, -0.28), 0.7);
}

// ------------------------------------------------------------------ weapons
/** A knife or dagger in a fist at wrist wr, its blade along ang (0 down, pi up): grip, guard, a leaf blade with a lit edge. */
function daggerL(K, wr, ang, W, mode, z = 1) {
  const F = limbFrame(wr, ang); const Kd = { ...K, at: wr };
  // the grip runs through the fist (about 3 units from the wrist), the blade beyond it
  const g = (x, y) => [x, y];
  const S = (fn) => fn(shape(Kd, F));
  void g;
  S((s) => s.m(-1.1 * z, 0.6).l(1.1 * z, 0.6).l(1.0 * z, 5.6).l(-1.0 * z, 5.6).z()); // grip (under the fist)
  pShape(Kd, shape(Kd, F).m(-3.4 * z, 5.6).l(3.4 * z, 5.6).q(3.8 * z, 6.7, 3.0 * z, 7.2).l(-3.0 * z, 7.2).q(-3.8 * z, 6.7, -3.4 * z, 5.6).z(), W.guard, mode);
  const L0 = (W.len || 15) * z;
  pShape(Kd, shape(Kd, F).m(-1.3 * z, 7.0).q(-1.9 * z, 7.0 + L0 * 0.45, -0.25 * z, 7.0 + L0).l(0.25 * z, 7.0 + L0).q(1.9 * z, 7.0 + L0 * 0.45, 1.3 * z, 7.0).z(), W.steel, mode);
  if (mode !== 'far') mark(Kd, shape(Kd, F).m(0, 7.6).l(0, 6.6 + L0 * 0.8), mix(W.steel, '#ffffff', 0.35), 0.45 * z);
  pShape(Kd, shape(Kd, F).m(-1.2 * z, 0.2).l(1.2 * z, 0.2).l(1.2 * z, 5.6).l(-1.2 * z, 5.6).z(), W.grip, mode);
  pShape(Kd, shape(Kd, F).ell(0, -0.4, 1.5 * z, 1.3 * z), W.guard, mode);
}
/** The Hunter's recurve bow in the far hand: limbs that flex with the draw, the string to the nock or the drawing hand, the arrow. */
function bowL(K, P, W, mode) {
  const grip = P.wrF; const ang = P.q.fw; const dr = clamp(P.q.draw || 0, 0, 1);
  const F = limbFrame(grip, ang); const Kb = { ...K, at: grip };
  const H = (W.len || 34); const bend = 6.5 + dr * 6; // limb half-length, belly bend toward the archer
  // limbs: from the grip (2 units along the hand) up and down; the bow's back faces the target (local +x away from the archer)
  const g0 = 2.6; const up = (y) => g0 - y; const dn = (y) => g0 + y;
  const tipU = [-bend + 3.2, up(H)]; const tipD = [-bend + 3.2, dn(H)];
  const limbS = (sgn) => {
    const yy = sgn < 0 ? up : dn; const s = shape(Kb, F);
    s.m(1.4, yy(2.4)).q(2.9 - bend * 0.25, yy(H * 0.5), -bend + 0.6, yy(H * 0.92)).q(-bend + 5.2, yy(H * 1.02), -bend + 3.9, yy(H * 0.9))
      .q(2.0 - bend * 0.15, yy(H * 0.48), -1.0, yy(2.4)).z();
    return s;
  };
  pShape(Kb, limbS(-1), W.wood, mode); pShape(Kb, limbS(1), W.wood, mode);
  pShape(Kb, shape(Kb, F).m(-1.6, up(4.2)).l(1.8, up(4.2)).l(1.8, dn(4.0)).l(-1.6, dn(4.0)).z(), W.grip, mode);
  // the string: straight at rest, to the near hand when drawn
  const tu = F.p(...tipU); const td = F.p(...tipD);
  const nock = dr > 0.02 ? P.wrN : null;
  const c = K.ctx; c.lineWidth = 0.55; c.lineCap = 'round'; c.strokeStyle = glazed(K, W.string, ...grip);
  c.beginPath(); c.moveTo(...tu); if (nock) c.lineTo(nock[0] + 0.4, nock[1] + 1.6); c.lineTo(...td); c.stroke();
  // the arrow on the string while drawing: shaft from the nock past the bow's back, head and fletching
  if (nock && dr > 0.05) {
    const tip = F.p(9 + 3 * (1 - dr), g0 + 0.6); const a = angTo([nock[0], nock[1] + 1.6], tip);
    const T = limbFrame([nock[0], nock[1] + 1.6], a); const L2 = dist([nock[0], nock[1] + 1.6], tip);
    mark(K, shape(K, T).m(0, 0).l(0, L2), '#8a6a44', 0.9);
    pShape(K, shape(K, T).m(-1.3, L2).l(0, L2 + 4.2).l(1.3, L2).z(), W.head || '#a9a596', 'part');
    pShape(K, shape(K, T).m(0, 0.5).q(-2.0, 2.2, -1.6, 5.0).l(0, 3.6).l(1.6, 5.0).q(2.0, 2.2, 0, 0.5).z(), W.fletch || '#e8dcc0', 'part');
  }
}
/** A staff through the hand at wr along ang: a gnarled shaft, a crook at the head holding a lantern cage and its orb. */
function staffL(K, P, W, anim, mode) {
  const wr = P.wrN; const ang = P.q.nw; const F = limbFrame(wr, ang); const Ks = { ...K, at: wr };
  const up = W.up ?? 58; const dn = W.down ?? 44; // units above and below the hand
  const sh = shape(Ks, F).m(-1.6, -dn).q(-2.3, -dn * 0.4, -1.5, 0).q(-1.1, up * 0.4, -1.9, up * 0.72).q(-2.0, up * 0.86, -1.4, up)
    .l(1.4, up).q(1.6, up * 0.86, 1.5, up * 0.72).q(0.9, up * 0.4, 1.5, 0).q(2.1, -dn * 0.4, 1.3, -dn).z();
  pShape(Ks, sh, W.wood, mode);
  for (const k of [0.3, 0.62]) mark(Ks, shape(Ks, F).ell(0.4, up * k, 1.9, 1.1), shade(W.wood, -0.25));
  if (!W.orb) return;
  // the crook: the shaft curls over and hangs a small iron cage; the orb inside glows (the one glow an actor carries)
  const crook = shape(Ks, F).m(-1.2, up - 0.5).q(-1.6, up + 10.5, 5.8, up + 10.4).q(11.2, up + 9.6, 9.4, up + 3.4);
  pStroke(Ks, crook, 2.8, W.wood, mode);
  const cage = F.p(9.2, up - 3.4);
  const pulse = 1 + Math.sin((anim.t || 0) * 3) * 0.08 + (P.q.lift || 0) * 0.35;
  const c = K.ctx; c.save();
  glowBall(c, cage[0], cage[1], (W.orbR || 3.4) * pulse, W.orb);
  c.restore();
  const Fc = limbFrame(cage, ang); const r = (W.orbR || 3.4) * 1.25;
  mark(Ks, shape(Ks, Fc).m(-r, r * 0.7).q(-r * 1.3, -r * 0.45, -r * 0.2, -r * 1.35).m(r, r * 0.7).q(r * 1.3, -r * 0.45, r * 0.2, -r * 1.35).m(-r * 0.95, r * 0.75).l(r * 0.95, r * 0.75), W.iron || '#3d2c20', 0.9);
  mark(Ks, shape(Ks, Fc).m(0, -r * 1.35).l(0, -r * 1.35 - 2.2), W.iron || '#3d2c20', 1.0);
}

// ================================================================== enemy parts: faces, headwear, weapons, gear
/** Extra features of a face kind, drawn over the skull: a brute's jaw and tusks, a crone's hooked nose and chin. */
function faceExtra(K, S, L, P) {
  const skin = L.skin; const kind = L.face;
  if (kind === 'brute') {
    pShape(K, S().m(1.0, 3.0).q(6.0, 3.6, 10.6, 5.2).q(11.6, 8.4, 9.4, 11.0).q(4.0, 13.4, -1.4, 10.6).q(-2.0, 6.0, 1.0, 3.0).z(), skin, 'part');
    mark(K, S().m(3.4, 7.6).q(7.0, 8.0, 10.2, 7.0), mix(skin, '#2b2118', 0.5), 0.7);
    for (const [x0, hh] of [[5.2, 3.6], [8.6, 3.0]]) pShape(K, S().m(x0 - 0.8, 7.8).l(x0, 7.8 - hh).l(x0 + 0.8, 7.6).z(), L.tusk || '#ece2c8', 'part');
    pShape(K, S().m(0.4, -4.6).q(5.0, -6.6, 9.0, -3.2).l(8.6, -1.8).q(4.6, -3.8, 0.6, -2.8).z(), shade(skin, -0.12), 'part');
  } else if (kind === 'crone') {
    pShape(K, S().m(8.2, -0.6).q(10.4, 0.6, 12.6, 4.6).q(11.6, 5.4, 9.2, 4.2).z(), skin, 'part');
    pShape(K, S().m(5.8, 7.4).q(9.4, 7.6, 9.6, 10.6).q(7.0, 11.0, 5.6, 9.6).z(), skin, 'part');
    for (const y of [-6.4, -5.2]) mark(K, S().m(2.2, y).q(4.6, y - 0.6, 6.8, y), shade(skin, -0.22), 0.45);
  } else if (kind === 'gaunt') {
    mark(K, S().m(2.4, 2.4).q(4.0, 5.6, 6.6, 4.6), rgba(shade(skin, -0.5), 0.5), 1.4);
  }
}
/**
 * A fenbeast's head (art overhaul A5: Gulmar the Lampdrinker, the demo's finale): a broad flat skull with a heavy brow, small
 * sunk eyes, a snout with two nostrils and a wide lower jaw that hangs open on a throat lit by the lamp light he has drunk
 * (lantern, flat, brighter while he drinks: P.glow), peg teeth, weed hanging from the jaw.
 */
function mawHead(K, S, L, P) {
  const skin = L.skin; const M = L.maw || {}; const dark = mix(skin, '#2b2118', 0.55); const g = clamp(P.glow || 0, 0, 1);
  const open = 2.2 + 1.6 * clamp(P.q.mouth || 0, 0, 1) + 2.4 * g;
  // the lower jaw first (behind the skull's lip), hanging open
  pShape(K, S().m(-5.6, 3.4).q(3.0, 3.6 + open, 12.6, 3.2 + open).q(14.8, 6.8 + open, 11.4, 10.4 + open).q(2.6, 12.6 + open, -6.4, 8.4).z(), M.jaw || skin, 'part');
  // the throat: ink, and the swallowed light in it
  mark(K, S().m(-1.6, 3.2).q(5.6, 3.0, 12.2, 2.8).q(10.6, 3.6 + open * 0.9, 4.4, 3.8 + open * 0.95).q(-0.4, 4.4 + open * 0.6, -1.6, 3.2).z(), '#2b2118');
  const lamp = M.glow || '#f2c56b';
  mark(K, S().ell(4.6, 3.6 + open * 0.42, 3.4 + g * 1.4, 0.9 + open * 0.28), rgba(lamp, 0.55 + 0.4 * g));
  mark(K, S().ell(4.2, 3.5 + open * 0.4, 1.4 + g * 0.8, 0.45 + open * 0.14), rgba('#f1e3c0', 0.6 + 0.35 * g));
  // peg teeth on the jaw's lip
  for (const x0 of [3.2, 6.2, 9.2, 11.4]) pShape(K, S().m(x0 - 0.7, 3.4 + open * 0.96).l(x0, 1.9 + open * 0.96).l(x0 + 0.7, 3.4 + open * 0.96).z(), L.tusk || '#d8cfba', 'flat');
  // the skull: broad and flat, the snout forward, the upper lip over the throat
  pShape(K, S().m(-9.6, 1.6).q(-10.4, -8.4, -2.2, -9.6).q(5.8, -10.6, 10.4, -6.2).q(13.6, -3.4, 13.8, 0.6).q(13.6, 3.0, 11.6, 3.2).q(4.6, 3.6, -1.6, 3.2).q(-6.2, 4.6, -9.6, 1.6).z(), skin, 'part');
  // the heavy brow and the sunk eyes (small, never lit)
  pShape(K, S().m(-1.0, -5.6).q(4.6, -8.6, 10.8, -4.8).l(10.2, -3.4).q(4.8, -5.8, -0.6, -4.0).z(), shade(skin, -0.16), 'part');
  mark(K, S().ell(4.4, -3.4, 1.15, 0.7), mix(skin, '#f1e3c0', 0.45)); mark(K, S().ell(4.7, -3.4, 0.55, 0.55), '#2b2118');
  mark(K, S().ell(9.0, -3.0, 0.85, 0.55), mix(skin, '#f1e3c0', 0.4)); mark(K, S().ell(9.2, -3.0, 0.42, 0.42), '#2b2118');
  // nostrils and the warts of the hide
  mark(K, S().ell(12.4, -1.2, 0.6, 0.4), dark); mark(K, S().ell(10.8, -0.9, 0.5, 0.35), dark);
  for (const [x, y, r] of [[-4.6, -5.2, 0.9], [-6.8, -1.6, 0.7], [1.4, -7.6, 0.6], [-2.4, 0.6, 0.6]]) mark(K, S().ell(x, y, r, r), shade(skin, 0.12));
  // weed hanging from the jaw
  for (let i = 0; i < 3; i++) { const x0 = 1 + i * 4.2; mark(K, S().m(x0, 10 + open * 0.9 - i).q(x0 - 1 + P.sway * 2, 14 + open, x0 + P.sway * 3, 18 + open - i), M.weed || '#5d7a5a', 0.9); }
}
/** A sack for a head (the scarecrows): stitched mouth, two dark buttons, a drawstring at the neck, straw out from under it. */
function sackHead(K, S, L, P) {
  const c = L.sack;
  for (let i = 0; i < 6; i++) { const a = -0.4 + i * 0.25; pStroke(K, S().m(-1 + i * 1.6, 8.5).l(-2 + i * 2.2 + Math.sin(a) * 3, 13.5 + (i % 2) * 2), 1.1, L.straw); }
  pShape(K, S().m(-8.4, 0).q(-9.0, -10.6, 0, -10.8).q(8.4, -10.6, 9.0, -1.0).q(9.6, 6.6, 5.6, 8.8).q(0, 10.4, -6.0, 8.4).q(-9.4, 6.0, -8.4, 0).z(), c, 'part');
  mark(K, S().m(-4.4, 8.6).q(0, 10.6, 5.6, 8.6), shade(c, -0.4), 1.1);
  mark(K, S().m(1.6, 4.6).q(5.0, 5.6, 8.2, 3.8), '#2b2118', 0.8);
  for (let i = 0; i < 5; i++) { const x = 2.2 + i * 1.5; mark(K, S().m(x, 3.8 + i * 0.1).l(x + 0.3, 5.8), '#2b2118', 0.55); }
  mark(K, S().ell(2.6, -1.6, 1.4, 1.4), '#1e1812'); mark(K, S().ell(6.8, -1.8, 1.1, 1.2), '#1e1812');
  mark(K, S().m(-6.0, -6.0).q(-3.0, -2.0, -6.6, 3.0), shade(c, -0.25), 0.7);
  void P;
}
/** A stone face (a warding stone given legs): a slab with a carved brow slit and a groove for a mouth; moss on top. */
function stoneHead(K, S, L) {
  pShape(K, S().m(-8.6, -8.0).l(-6.0, -11.0).l(6.8, -10.6).l(9.4, -6.6).l(9.0, 7.4).l(6.4, 9.6).l(-6.8, 9.4).l(-9.0, 6.8).z(), L.skin, 'part');
  mark(K, S().m(1.4, -2.4).l(8.6, -2.8).l(8.4, -1.2).l(1.6, -0.8).z(), '#2b2118');
  mark(K, S().m(3.0, 4.0).l(8.4, 3.6), shade(L.skin, -0.4), 1.0);
  if (L.moss) pShape(K, S().m(-8.0, -7.6).q(-4.0, -12.4, 4.0, -11.4).q(8.6, -10.6, 9.4, -6.6).q(4.0, -8.4, 1.0, -6.8).q(-4.0, -8.8, -8.0, -7.6).z(), L.moss, 'part');
  if (L.rot) for (const [x, y, r] of [[-4, 2, 2.4], [5, 6, 1.8], [-6, -4, 1.5]]) pShape(K, S().ell(x, y, r, r * 0.8), L.rot, 'part');
}
/** Headwear of the enemies and NPCs: a straw hat, an iron helm, a rusted crown, a cap, a reeve's tall hat, a bonnet, a veil. */
function hatL(K, S, H, P, L) {
  const c = H.col;
  if (H.kind === 'straw') {
    pShape(K, S().m(-15.4, -6.6).q(-1.4, -3.2, 13.6, -8.0).q(14.8, -9.6, 12.4, -10.0).q(-1.0, -7.6, -14.6, -8.8).q(-17.0, -8.0, -15.4, -6.6).z(), c, 'part');
    pShape(K, S().m(-8.4, -8.2).q(-8.0, -16.0, -1.0, -16.8).q(6.0, -16.6, 7.4, -9.4).q(-1.0, -7.4, -8.4, -8.2).z(), shade(c, 0.05), 'part');
    if (H.band) pShape(K, S().m(-8.4, -8.6).q(-0.6, -6.8, 7.4, -9.6).l(7.2, -11.2).q(-0.6, -8.8, -8.2, -10.6).z(), H.band, 'part');
    for (let i = 0; i < 6; i++) mark(K, S().m(-14 + i * 5.2, -7.6 + Math.abs(i - 2.5) * 0.3).l(-15 + i * 5.2, -5.4), shade(c, -0.35), 0.6);
  } else if (H.kind === 'oilskin') { // R7-1 item 7: the fen guide's rain hat: a round crown, the brim up at the front and long over the neck
    pShape(K, S().m(-16.4, -3.4).q(-17.2, 3.0, -13.6, 5.6).q(-10.6, 2.4, -7.8, -4.6).q(2.0, -6.0, 11.8, -9.4).q(14.6, -11.4, 11.2, -11.8).q(0.4, -10.2, -11.8, -8.8).q(-16.0, -8.0, -16.8, -3.0).z(), c, 'part');
    pShape(K, S().m(-8.8, -8.4).q(-9.0, -17.2, -0.8, -17.8).q(7.0, -17.4, 7.8, -9.8).q(-0.6, -7.6, -8.8, -8.4).z(), shade(c, 0.07), 'part');
    if (H.band) pShape(K, S().m(-8.8, -8.8).q(-0.6, -7.0, 7.8, -10.0).l(7.6, -11.8).q(-0.6, -9.4, -8.6, -10.8).z(), H.band, 'part');
    mark(K, S().m(-0.6, -17.4).q(-1.6, -13.0, -1.0, -9.2), shade(c, -0.3), 0.7); // the crown's seam
    for (const [x0, y0, x1, y1] of [[-15.6, 1.0, -12.6, 6.4], [-13.0, -6.0, -10.8, -1.0], [3.6, -8.0, 6.6, -9.6]]) mark(K, S().m(x0, y0).l(x1, y1), shade(c, -0.28), 0.6);
  } else if (H.kind === 'helm') {
    pShape(K, S().m(-9.2, 0.4).q(-10.4, -11.4, -0.4, -11.8).q(9.0, -11.6, 9.4, -2.8).l(9.6, -1.0).l(1.6, -1.0).l(0.6, 3.4).l(-6.0, 4.2).z(), c, 'part');
    pShape(K, S().m(7.6, -3.0).l(9.4, -3.0).l(9.0, 4.6).l(7.8, 4.6).z(), shade(c, -0.1), 'part');
    mark(K, S().m(-9.0, -3.0).q(0, -5.2, 9.2, -3.4), shade(c, -0.35), 1.1);
    if (H.crest) pShape(K, S().m(-4, -11.2).q(-1, -16.4, 4.6, -15.6).q(1.6, -14, 1.4, -11.6).z(), H.crest, 'part');
    if (H.rust) for (const [x, y] of [[-5, -6], [3, -8], [-7, -1]]) mark(K, S().ell(x, y, 1.6, 1.0), H.rust);
  } else if (H.kind === 'crown') {
    const S0 = S().m(-8.6, -6.6).l(-8.8, -11.6);
    for (let i = 0; i <= 5; i++) { const x = -8.8 + i * 3.5; S0.l(x, -11.6 - (i % 2 ? 2 : 6) - (i === 3 ? 2.5 : 0)); if (i < 5) S0.l(x + 1.75, -11.4); }
    S0.l(8.6, -6.4).q(0, -8.2, -8.6, -6.6).z();
    pShape(K, S0, c, 'part');
    mark(K, S().m(-8.4, -8.4).q(0, -10.0, 8.4, -8.2), H.band || '#d9a441', 1.2);
    if (H.verdigris) for (const [x, y] of [[-5.6, -9.4], [0.8, -10.2], [5.4, -9.0], [2.8, -13.4]]) mark(K, S().ell(x, y, 1.4, 0.9), H.verdigris);
  } else if (H.kind === 'cap') {
    pShape(K, S().m(-8.8, -3.6).q(-9.6, -11.4, -0.6, -11.6).q(7.6, -11.4, 8.4, -5.0).q(12.4, -4.6, 13.0, -3.0).q(4.0, -3.2, -8.8, -3.6).z(), c, 'part');
    if (H.badge) mark(K, S().ell(3.4, -7.0, 1.4, 1.4), H.badge);
    if (H.feather) pStroke(K, S().m(-5, -9).q(-11, -15, -15, -12), 1.6, H.feather);
  } else if (H.kind === 'tall') {
    pShape(K, S().m(-12.6, -6.4).q(0, -3.6, 12.0, -6.6).q(0, -9.0, -12.6, -6.4).z(), c, 'part');
    pShape(K, S().m(-7.2, -7.0).l(-6.2, -21.0).q(0, -22.2, 6.2, -21.2).l(6.8, -7.0).q(0, -8.6, -7.2, -7.0).z(), c, 'part');
    pShape(K, S().m(-7.0, -8.6).q(0, -10.2, 6.8, -8.6).l(6.7, -10.8).q(0, -12.4, -6.9, -10.8).z(), H.band || '#6b5236', 'part');
    if (H.buckle) pShape(K, S().rect(-1.6, -11.0, 3.2, 2.6), H.buckle, 'part');
  } else if (H.kind === 'bonnet') { // a hood of leaves and a great thistle head on it
    pShape(K, S().m(7.4, -6.0).q(5.0, -13.4, -2.0, -13.4).q(-11.4, -12.6, -12.0, -2.4).q(-12.0, 6.4, -6.0, 11.4).q(-1, 13, 2.4, 11.0).q(1.4, 4, 1.6, -1.6).q(2.6, -5.0, 7.4, -6.0).z(), c, 'part');
    const tx = -3; const ty = -17;
    pShape(K, S().m(tx - 4, ty + 5).q(tx, ty + 9, tx + 4, ty + 5).l(tx + 3, ty + 2).l(tx - 3, ty + 2).z(), H.bulb || '#6f8a4e', 'part');
    for (let i = 0; i < 9; i++) { const a = Math.PI * (1.05 + i * 0.11); pStroke(K, S().m(tx, ty + 2).l(tx + Math.cos(a) * 7, ty + 2 + Math.sin(a) * 7), 1.1, H.flower || '#c9c4d8'); }
  } else if (H.kind === 'veil') {
    pShape(K, S().m(7.0, -6.6).q(5.0, -13.6, -2.6, -13.2).q(-11.0, -12.0, -11.6, -1.0).q(-12.6, 10.0, -9.6, 18.0).l(-2.0, 17.0).q(1.4, 8.0, 1.6, 1.0).q(2.0, -4.6, 7.0, -6.6).z(), c, 'part');
    if (H.shells) for (let i = 0; i < 5; i++) { const x = 6 - i * 3.6; pShape(K, S().ell(x, -9.6 + Math.abs(i - 1.5) * 0.9, 1.5, 1.1), H.shells, 'part'); }
    if (H.circlet) mark(K, S().m(6.8, -7.6).q(-2, -10.6, -10.6, -5.6), H.circlet, 1.1);
  }
  void P; void L;
}
/** A held weapon or tool through the hand at wr along ang (0 down, pi up): a shaft (up above the hand, butt below) and a head
 * by kind: post (a squared fence post with nails), club, mace, sword, hook (a toll hook), barb (a barbed pole), needle,
 * effigy (a straw doll on a stick), thistle, bottle (a lantern bottle on a pole), box (a strongbox on a chain), crank, candle, torch-staff. */
function heldL(K, wr, ang, W, mode, t = 0) {
  const F = limbFrame(wr, ang); const Kw = { ...K, at: wr }; const up = W.up ?? 30; const dn = W.down ?? 4; const r = W.r ?? 1.6;
  const S = () => shape(Kw, F);
  const kind = W.kind;
  if (kind === 'sword') {
    pShape(Kw, S().m(-1, -dn).l(1, -dn).l(1, 3).l(-1, 3).z(), W.grip || '#3d2c20', mode);
    pShape(Kw, S().m(-4.4, 3).l(4.4, 3).l(4.0, 4.8).l(-4.0, 4.8).z(), W.guard || '#8a6a44', mode);
    pShape(Kw, S().m(-1.8, 4.8).l(-1.6, up - 4).l(0, up).l(1.6, up - 4).l(1.8, 4.8).z(), W.steel || '#a9a596', mode);
    if (W.rust) for (const k of [0.4, 0.7]) mark(Kw, S().ell(0.6, up * k, 1.0, 1.6), W.rust);
    return;
  }
  if (kind === 'scroll') { // a rolled letter with a seal (the quest giver's)
    pShape(Kw, S().m(-2.4, -6).l(2.4, -6).l(2.4, 8).l(-2.4, 8).z(), W.paper || '#e8dcc0', mode);
    for (const y of [-6, 8]) pShape(Kw, S().ell(0, y, 2.6, 1.1), shade(W.paper || '#e8dcc0', -0.12), mode);
    mark(Kw, S().ell(1.6, 2, 1.3, 1.3), W.seal || '#9a6a2e');
    return;
  }
  if (kind === 'handlamp') { // R7-1 item 7: a small lantern hung from the fist on a ring: it swings a little, its light warm
    const sw = Math.sin(t * 1.4) * 0.08; const C = limbFrame(wr, sw); void ang; // it hangs straight down from the fist, whatever the hand's angle
    const at = (x, y) => C.p(x, y); const Kl = { ...K, at: at(0, 9) }; const L2 = () => shape(Kl, C);
    mark(Kl, L2().ell(0, 1.6, 1.6, 2.2), W.iron || '#56504a', 0.8); // the ring in the fist
    const g = at(0, 10.6); glowBall(K.ctx, g[0], g[1], 4.6 * (1 + Math.sin(t * 3.1) * 0.06), W.glow || '#f2c56b');
    pShape(Kl, L2().m(-3.6, 4.6).l(3.6, 4.6).l(4.2, 15.0).l(-4.2, 15.0).z(), rgba(W.glass || '#f6dc9a', 0.6), 'flat');
    for (const x of [-3.9, 0, 3.9]) mark(Kl, L2().m(x * 0.93, 4.6).l(x, 15.0), W.iron || '#56504a', 0.7);
    pShape(Kl, L2().m(-4.4, 4.8).l(0, 1.8).l(4.4, 4.8).z(), W.iron || '#56504a', mode);
    pShape(Kl, L2().rect(-4.8, 14.6, 9.6, 1.8), W.iron || '#56504a', mode);
    return;
  }
  if (kind === 'box') { // a strongbox swung on a short chain
    const sw = Math.sin(t * 2) * 0.1; const end = F.p(0, up * 0.55);
    pShape(Kw, S().m(-1.1, -dn).l(1.1, -dn).l(1.1, 6).l(-1.1, 6).z(), W.wood, mode);
    const C = limbFrame(F.p(0, 6), ang + sw); for (let i = 0; i < 4; i++) mark(Kw, shape(Kw, C).ell(0, 2 + i * 2.8, 1.0, 1.5), W.iron || '#56504a', 0.8);
    const B = frame(limbFrame(F.p(0, 6), ang + sw).p(0, 16), -(ang + sw) + Math.PI); void end;
    pShape(Kw, shape(Kw, B).rect(-8, -6, 16, 12), W.col, mode);
    pShape(Kw, shape(Kw, B).rect(-8, -2, 16, 3), W.iron || '#56504a', mode);
    pShape(Kw, shape(Kw, B).rect(-2, -4, 4, 5), W.lock || '#d9a441', mode);
    for (const [x, y] of [[-6, 4], [6, 4], [-6, -4.5], [6, -4.5]]) mark(Kw, shape(Kw, B).ell(x, y, 0.8, 0.8), W.lock || '#d9a441');
    return;
  }
  // the shaft
  pShape(Kw, S().m(-r, -dn).q(-r * 1.2, up * 0.5, -r * 0.9, up).l(r * 0.9, up).q(r * 1.2, up * 0.5, r, -dn).z(), W.wood || '#5a3f28', mode);
  if (kind === 'post') {
    const w = W.w || 4.2; const y0 = up * 0.35;
    pShape(Kw, S().m(-w, y0).l(-w * 1.1, up + 2).l(w * 0.9, up + 3.2).l(w, y0).z(), W.wood, mode);
    mark(Kw, S().m(-w * 0.3, y0 + 2).l(-w * 0.2, up), shade(W.wood, -0.25), 0.8);
    for (const k of [0.6, 0.85]) mark(Kw, S().m(w, y0 + (up - y0) * k).l(w + 3, y0 + (up - y0) * k - 1), '#8a8478', 0.8);
    if (W.stub) pShape(Kw, S().m(w, up * 0.75).l(w + 8, up * 0.72).l(w + 8, up * 0.82).l(w, up * 0.86).z(), shade(W.wood, 0.08), mode);
    if (W.rope) for (let i = 0; i < 3; i++) mark(Kw, S().m(-w, up * (0.55 + i * 0.06)).l(w, up * (0.58 + i * 0.06)), W.rope, 1.3);
    if (W.band) pShape(Kw, S().m(-w * 1.05, up * 0.8).l(w * 0.95, up * 0.8).l(w * 0.95, up * 0.86).l(-w * 1.05, up * 0.86).z(), W.band, mode);
  } else if (kind === 'club' || kind === 'mace') {
    pShape(Kw, S().m(-2.2, up * 0.5).q(-5.5, up * 0.9, -2, up + 3).q(2, up + 4.4, 5.2, up * 0.9).q(4.6, up * 0.6, 2.2, up * 0.5).z(), kind === 'mace' ? (W.steel || '#7a7468') : W.wood, mode);
    if (kind === 'mace' || W.studs) for (const [x, y] of [[-4, 0.82], [4.2, 0.86], [0, 1.0]]) mark(Kw, S().m(x, up * y).l(x * 1.5, up * y + 1.5).l(x, up * y + 2.6).z(), W.studs || '#c8c0b0');
  } else if (kind === 'hook') {
    pStroke(Kw, S().m(0, up - 2).q(7, up + 6, 3, up + 10).q(-1, up + 11, -1.4, up + 7.4), 1.8, W.steel || '#8a8478', mode);
    pShape(Kw, S().m(-1.2, up - 3).l(1.2, up - 3).l(0.4, up + 4).z(), W.steel || '#8a8478', mode);
  } else if (kind === 'barb') {
    pShape(Kw, S().m(-1.4, up - 1).l(0, up + 9).l(1.4, up - 1).z(), W.steel || '#b8b29e', mode);
    for (const k of [0.5, 0.72]) pShape(Kw, S().m(1.0, up * k).l(4.6, up * k - 3.4).l(1.0, up * k + 1.6).z(), W.bone || '#d8cfba', mode);
  } else if (kind === 'needle') {
    pShape(Kw, S().m(-0.9, 0).l(0, up + 10).l(0.9, 0).z(), W.steel || '#c9c4b4', mode);
    mark(Kw, S().ell(0, 3, 0.6, 1.6), '#2b2118');
    pStroke(Kw, S().m(0, 2).q(-6, -8, -2, -16).q(2, -22, -4, -26), 0.7, W.thread || '#d8d4c4', mode);
  } else if (kind === 'effigy') {
    const y = up; pShape(Kw, S().m(-4, y - 8).q(-6, y - 1, -3, y + 2).l(3, y + 2).q(6, y - 1, 4, y - 8).z(), W.straw || '#d9b45a', mode);
    pShape(Kw, S().ell(0, y + 6, 3.6, 3.8), W.sack || '#cdb98e', mode); mark(Kw, S().ell(-1, y + 6, 0.7, 0.7), '#1e1812'); mark(Kw, S().ell(1.4, y + 6.2, 0.7, 0.7), '#1e1812');
    pShape(Kw, S().m(-7, y - 4).l(7, y - 5).l(7, y - 3.4).l(-7, y - 2.4).z(), W.straw || '#d9b45a', mode);
    for (let i = 0; i < 5; i++) mark(Kw, S().m(-3 + i * 1.5, y - 8).l(-4 + i * 2, y - 12), W.straw || '#d9b45a', 0.8);
  } else if (kind === 'thistle') {
    pShape(Kw, S().ell(0, up + 2, 4.2, 4.6), W.bulb || '#6f8a4e', mode);
    for (let i = 0; i < 11; i++) { const a = Math.PI * (-0.95 + i * 0.09) - Math.PI / 2; pStroke(Kw, S().m(0, up + 5).l(Math.cos(a) * 9, up + 5 - Math.sin(a) * 9 * -1), 1.2, W.flower || '#c9c4d8', mode); }
    for (const k of [0.4, 0.65]) pShape(Kw, S().m(r, up * k).q(6, up * k - 2, 9, up * k + 2).q(5, up * k + 2, r, up * k + 1).z(), W.leaf || '#5d7a5a', mode);
  } else if (kind === 'bottle' || kind === 'lamp') {
    pStroke(Kw, S().m(0, up).q(6, up + 4, 8, up - 2), 1.6, W.wood, mode);
    const at = F.p(8, up - 6); glowBall(K.ctx, at[0], at[1], 3.2, W.glow || '#c9c46a');
    pShape(Kw, S().m(5.4, up - 3).q(4.6, up - 9, 8, up - 10.4).q(11.4, up - 9, 10.6, up - 3).z(), rgba(W.glass || '#9fc7b4', 0.55), 'flat');
  } else if (kind === 'crank') { // the sluice key: an iron windlass handle with a square socket
    pShape(Kw, S().m(-5.5, up - 2).l(5.5, up - 2).l(5.5, up + 4).l(-5.5, up + 4).z(), W.iron || '#56504a', mode);
    pShape(Kw, S().m(3.5, up + 4).l(5.5, up + 4).l(5.5, up + 16).l(3.5, up + 16).z(), W.iron || '#56504a', mode);
    pShape(Kw, S().m(-9, up + 14).l(9, up + 14).l(9, up + 18).l(-9, up + 18).z(), W.iron || '#56504a', mode);
    for (const x of [-7, 7]) mark(Kw, S().ell(x, up + 16, 1.2, 1.2), W.verdigris || '#4f8a8b');
  } else if (kind === 'candle') {
    pShape(Kw, S().m(-2.2, up - 2).l(2.2, up - 2).l(2.0, up + 6).l(-2.0, up + 6).z(), W.wax || '#e8dcc0', mode);
    const at = F.p(0, up + 8.5); glowBall(K.ctx, at[0], at[1], 1.8 + Math.sin(t * 9) * 0.25, '#f2c56b');
    mark(Kw, S().m(-2.2, up).q(-3, up + 3, -2.4, up + 4), shade(W.wax || '#e8dcc0', -0.15), 0.8);
  } else if (kind === 'spear') { // R7-1: a warden's spear: a leaf blade on a socket, a cloth tassel under it
    pShape(Kw, S().m(-1.6, up - 1).l(-2.6, up + 5).l(0, up + 13).l(2.6, up + 5).l(1.6, up - 1).z(), W.steel || '#a9a596', mode);
    mark(Kw, S().m(0, up + 1).l(0, up + 10), shade(W.steel || '#a9a596', -0.25), 0.6);
    pShape(Kw, S().rect(-1.8, up - 3.4, 3.6, 2.6), W.socket || '#56504a', mode);
    pStroke(Kw, S().m(0.8, up - 3).q(4.6, up - 7, 3.6, up - 11), 1.6, W.tassel || '#d9a441', mode);
  } else if (kind === 'staff' && W.orb) {
    const at = F.p(0, up + 3.4); glowBall(K.ctx, at[0], at[1], 2.6 * (1 + Math.sin(t * 3) * 0.08), W.orb);
    mark(Kw, S().m(-2.6, up + 5.2).q(-4.2, up, 0, up - 1).q(4.2, up, 2.6, up + 5.2), W.wood, 1.0);
  }
}
/** A round shield on the far arm: boards, a rim and a boss (rusted, barnacled or stone by the look). */
function shieldL(K, P, W) {
  const c = lerp2(P.elF, P.wrF, 0.7); const R = W.r || 10;
  pShape(K, shape(K).ell(c[0] + 2, c[1] - 1, R * 0.74, R, 0.05), W.col, 'part');
  if (W.boards) for (const k of [-0.35, 0.05, 0.42]) mark(K, shape(K).m(c[0] + 2 + R * 0.7 * k, c[1] - 1 - R * 0.95).l(c[0] + 2 + R * 0.7 * k, c[1] - 1 + R * 0.95), shade(W.col, -0.25), 0.7);
  pStroke(K, shape(K).ell(c[0] + 2, c[1] - 1, R * 0.74, R, 0.05), 1.6, W.rim || '#56504a');
  pShape(K, shape(K).ell(c[0] + 3, c[1] - 1, 2.4, 2.8), W.boss || '#8a8478', 'part');
  if (W.spots) for (const [dx, dy] of [[-3, -5], [2, 5], [-4, 3]]) mark(K, shape(K).ell(c[0] + 2 + dx, c[1] + dy, 1.3, 1.0), W.spots);
}
/** Gear on the body by the look: a cauldron on the back, a pedlar's pack, bottles on a bandolier, a key ring, shackles, chains, weeds. */
function gearL(K, P, L, layer) {
  for (const G of L.gear || []) {
    if ((G.layer || 'front') !== layer) continue;
    if (G.kind === 'cauldron') { const c = torsoAt(P, -11, -P.lo - 6); pShape(K, shape(K).m(c[0] - 8, c[1] - 6).l(c[0] + 6, c[1] - 6).q(c[0] + 8, c[1] + 8, c[0] - 1, c[1] + 9).q(c[0] - 10, c[1] + 8, c[0] - 8, c[1] - 6).z(), G.col || '#3d3a36', 'part'); mark(K, shape(K).m(c[0] - 8.4, c[1] - 6).l(c[0] + 6.4, c[1] - 6), '#56504a', 1.6); const m = [c[0] - 1, c[1] - 9]; mark(K, shape(K).ell(m[0], m[1], 3.4, 2.0), rgba(G.mist || '#9fc7b4', 0.45)); }
    else if (G.kind === 'pack') { const c = torsoAt(P, -11, -P.lo - 4); pShape(K, shape(K).m(c[0] - 9, c[1] - 14).q(c[0] + 2, c[1] - 18, c[0] + 4, c[1] - 12).l(c[0] + 5, c[1] + 12).q(c[0] - 3, c[1] + 15, c[0] - 10, c[1] + 11).z(), G.col, 'part'); pShape(K, shape(K).m(c[0] - 8, c[1] - 16).l(c[0] + 1, c[1] - 26).l(c[0] + 5, c[1] - 23).l(c[0] - 4, c[1] - 13).z(), G.roll || '#8a6a44', 'part'); mark(K, shape(K).m(c[0] - 10, c[1]).l(c[0] + 5, c[1] - 1), G.strap || '#3d2c20', 1.3); pShape(K, shape(K).ell(c[0] - 9, c[1] + 6, 3.5, 4), G.pot || '#56504a', 'part'); }
    else if (G.kind === 'creel') { // R7-1 item 7: a wicker eel creel on the back, its lid tied down, a strap over the chest
      const c = torsoAt(P, -11.5, -P.lo - 3); const col = G.col || '#8a6a44';
      pShape(K, shape(K).m(c[0] - 8, c[1] - 13).q(c[0] - 1, c[1] - 16, c[0] + 4, c[1] - 13).q(c[0] + 6, c[1] + 2, c[0] + 3, c[1] + 13).q(c[0] - 3, c[1] + 15, c[0] - 9, c[1] + 12).q(c[0] - 11, c[1] - 1, c[0] - 8, c[1] - 13).z(), col, 'part');
      for (let i = 1; i <= 4; i++) mark(K, shape(K).m(c[0] - 9.6, c[1] - 13 + i * 5.2).q(c[0] - 3, c[1] - 11 + i * 5.2, c[0] + 4.6, c[1] - 13 + i * 5.2), shade(col, -0.3), 0.7);
      pShape(K, shape(K).m(c[0] - 9, c[1] - 14).q(c[0] - 2, c[1] - 19, c[0] + 5, c[1] - 14).q(c[0] - 2, c[1] - 12, c[0] - 9, c[1] - 14).z(), shade(col, -0.15), 'part');
      mark(K, shape(K).m(c[0] - 2, c[1] - 16.6).l(c[0] - 1.6, c[1] - 12.4), G.tie || '#3d3226', 1.0);
    }
    else if (G.kind === 'bottles') for (let i = 0; i < 4; i++) { const c = torsoAt(P, -5 + i * 3.4, -P.lo - P.hi + 10 + i * 2.6); pShape(K, shape(K).m(c[0] - 1.4, c[1] - 1.5).l(c[0] + 1.4, c[1] - 1.5).l(c[0] + 1.8, c[1] + 3).l(c[0] - 1.8, c[1] + 3).z(), G.cols[i % G.cols.length], 'part'); }
    else if (G.kind === 'keys') { const c = torsoAt(P, 1.0, 2.4); pStroke(K, shape(K).ell(c[0], c[1] + 3, 2.6, 2.6), 0.9, G.col || '#8a6a44'); for (let i = 0; i < 3; i++) mark(K, shape(K).m(c[0] - 1 + i, c[1] + 5).l(c[0] - 2 + i * 1.6, c[1] + 10), G.col || '#8a6a44', 0.9); }
    else if (G.kind === 'shackle') for (const wr of [P.wrN, P.wrF]) { const c = lerp2(wr === P.wrN ? P.elN : P.elF, wr, 0.88); pShape(K, shape(K).ell(c[0], c[1], 3.3, 3.3), G.col || '#7a5a3c', 'part'); for (let i = 1; i <= 3; i++) mark(K, shape(K).ell(c[0] - i * 0.6, c[1] + i * 2.6, 0.9, 1.3), G.col || '#7a5a3c'); }
    else if (G.kind === 'weed') for (let i = 0; i < 4; i++) { const a = torsoAt(P, -8 + i * 5, -P.lo - P.hi + 2 + (i % 2) * 2); pStroke(K, shape(K).m(a[0], a[1]).q(a[0] - 2 + P.sway * 3, a[1] + 8, a[0] - 1 + P.sway * 5, a[1] + 14 + (i % 2) * 5), 1.4, G.col); }
    else if (G.kind === 'mortar') { pShape(K, shape(K).m(...torsoAt(P, -9.6, -P.lo - P.hi + 3)).l(...torsoAt(P, -1, -P.lo - P.hi - 3)).l(...torsoAt(P, 3, -P.lo - P.hi + 4)).l(...torsoAt(P, -10, -P.lo + 2)).z(), G.col, 'part'); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const a = torsoAt(P, -8 + j * 4 + (i % 2) * 2, -P.lo - P.hi + 4 + i * 3.4); mark(K, shape(K).rect(a[0], a[1], 3.4, 2.6), G.brick || '#8a5f3c'); } }
    else if (G.kind === 'chain') { const a = torsoAt(P, -4, -P.lo - P.hi + 2); const b = torsoAt(P, 6, -P.lo - P.hi + 3); const m = [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) + 7]; for (let i = 0; i <= 6; i++) { const k = i / 6; const pnt = [(1 - k) * (1 - k) * a[0] + 2 * k * (1 - k) * m[0] + k * k * b[0], (1 - k) * (1 - k) * a[1] + 2 * k * (1 - k) * m[1] + k * k * b[1]]; mark(K, shape(K).ell(pnt[0], pnt[1], 1.1, 0.8), G.col || '#d9a441'); } if (G.medal) pShape(K, shape(K).ell(m[0], m[1] + 1.4, 2.2, 2.2), G.medal, 'part'); }
    else if (G.kind === 'drip') for (let i = 0; i < 3; i++) { const k = ((P.t * 0.7 + i * 0.37) % 1); const a = torsoAt(P, -6 + i * 6, 6 + k * 14); mark(K, shape(K).ell(a[0], a[1], 0.8, 1.4), rgba(G.col || '#4f8a8b', 0.8 * (1 - k))); }
    else if (G.kind === 'gullet') { // A5 (Gulmar): the lamp light he has drunk shows through the hide of his belly, brighter while he drinks
      const g = clamp(P.glow || 0, 0, 1); const c = torsoAt(P, 3, -P.lo * 0.55); const pulse = 0.85 + 0.15 * Math.sin(P.t * 1.7);
      mark(K, shape(K).ell(c[0], c[1], 10 + 4 * g, 8 + 3 * g), rgba(G.col || '#f2c56b', (0.36 + 0.3 * g) * pulse));
      mark(K, shape(K).ell(c[0] + 1, c[1] - 1, 5.6 + 2 * g, 4.4 + 1.6 * g), rgba(G.col || '#f2c56b', (0.55 + 0.35 * g) * pulse));
      mark(K, shape(K).ell(c[0] + 1.6, c[1] - 1.6, 2.4 + g, 1.8 + g * 0.8), rgba('#f1e3c0', (0.4 + 0.4 * g) * pulse));
      // A5b: the lamps he swallowed, their cages dark against the light inside him
      for (const [dx, dy, r] of [[-3.4, 1.2, 1], [5.2, 2.6, 0.8]]) {
        const x = c[0] + dx; const y = c[1] + dy; const col = rgba('#2b2118', 0.55);
        mark(K, shape(K).m(x - 2.2 * r, y - 2.6 * r).l(x + 2.2 * r, y - 2.6 * r).l(x + 2.6 * r, y + 2.8 * r).l(x - 2.6 * r, y + 2.8 * r).z(), col, 0.7);
        mark(K, shape(K).m(x, y - 2.6 * r).l(x, y + 2.8 * r), col, 0.5); mark(K, shape(K).m(x - 2.6 * r, y - 2.6 * r).l(x, y - 4.6 * r).l(x + 2.6 * r, y - 2.6 * r), col, 0.6);
      }
    }
    else if (G.kind === 'hump') { // A5b (Gulmar): a great hump of hide over his shoulders, drowned lamp cages sunk into it, weed hanging off
      const c = torsoAt(P, -8, -P.lo - P.hi + 2); const sk = L.skin;
      pShape(K, shape(K).m(c[0] - 18, c[1] + 14).q(c[0] - 24, c[1] - 18, c[0] - 4, c[1] - 25).q(c[0] + 14, c[1] - 27, c[0] + 19, c[1] - 6).q(c[0] + 18, c[1] + 10, c[0] + 6, c[1] + 14).z(), sk, 'part');
      pShape(K, shape(K).m(c[0] - 14, c[1] - 10).q(c[0] - 4, c[1] - 24, c[0] + 13, c[1] - 14).q(c[0] + 2, c[1] - 18, c[0] - 14, c[1] - 10).z(), shade(sk, 0.1), 'flat');
      for (const [dx, dy] of [[-13, -15], [-3, -24], [9, -20]]) {
        const x = c[0] + dx; const y = c[1] + dy;
        pShape(K, shape(K).m(x - 2.6, y - 2.2).l(x + 2.6, y - 2.2).l(x + 2.9, y + 3.6).l(x - 2.9, y + 3.6).z(), G.glass || '#33403a', 'flat');
        for (const ex of [-2.7, 0, 2.7]) mark(K, shape(K).m(x + ex, y - 2.4).l(x + ex * 1.07, y + 3.8), G.col || '#56504a', 0.6);
        pShape(K, shape(K).m(x - 3.1, y - 2.2).l(x, y - 4.6).l(x + 3.1, y - 2.2).z(), G.col || '#56504a', 'flat');
      }
      for (let i = 0; i < 4; i++) { const a = [c[0] - 12 + i * 7, c[1] + 4 - (i % 2) * 6]; pStroke(K, shape(K).m(a[0], a[1]).q(a[0] - 1 + P.sway * 3, a[1] + 7, a[0] + P.sway * 5, a[1] + 12 + (i % 2) * 4), 1.3, G.weed || '#5d7a5a'); }
    }
    else if (G.kind === 'lure' && layer === 'back') { // A5b (Gulmar): a drowned lamp-post grown into his hump, arching over his head
      const a = torsoAt(P, -10, -P.lo - P.hi - 18); const tip = [P.head[0] + 18, P.head[1] - 24]; const m = [a[0] + 4, tip[1] - 18];
      pStroke(K, shape(K).m(a[0], a[1]).q(m[0], m[1], tip[0], tip[1]), 4.4, G.col || '#3d3226');
      pStroke(K, shape(K).m(tip[0] - 3, tip[1] + 0.6).l(tip[0] + 3, tip[1] - 0.6), 2.2, G.col || '#3d3226');
    }
    else if (G.kind === 'lure') { // its last lamp hangs before his maw, lit: the lure he draws the lamplit to (brighter as he drinks)
      const g = clamp(P.glow || 0, 0, 1); const tip = [P.head[0] + 18, P.head[1] - 24]; const sw = Math.sin(P.t * 1.3) * 1.4 + P.sway * 2;
      const x = tip[0] + 1.5 + sw; const y = tip[1] + 10; const lamp = G.glow || '#f2c56b'; const pulse = 0.85 + 0.15 * Math.sin(P.t * 2.1);
      mark(K, shape(K).m(tip[0] + 1.5, tip[1]).l(x, y - 4.6), G.chain || '#56504a', 0.7);
      mark(K, shape(K).ell(x, y, 13 + 5 * g, 13 + 5 * g), rgba(lamp, (0.16 + 0.22 * g) * pulse));
      mark(K, shape(K).ell(x, y, 7 + 2 * g, 7 + 2 * g), rgba(lamp, (0.28 + 0.3 * g) * pulse));
      pShape(K, shape(K).m(x - 3, y - 3.6).l(x + 3, y - 3.6).l(x + 3.4, y + 4).l(x - 3.4, y + 4).z(), G.cage || '#3d3226', 'flat');
      mark(K, shape(K).m(x - 2.1, y - 2.6).l(x + 2.1, y - 2.6).l(x + 2.4, y + 3).l(x - 2.4, y + 3).z(), lamp);
      mark(K, shape(K).ell(x, y + 0.4, 1.1, 1.6), rgba('#f1e3c0', 0.9));
      for (const dx of [-3.2, 0, 3.2]) mark(K, shape(K).m(x + dx, y - 3.8).l(x + dx * 1.06, y + 4.2), G.cage || '#3d3226', 0.6);
      pShape(K, shape(K).m(x - 3.6, y - 3.6).l(x, y - 6.2).l(x + 3.6, y - 3.6).z(), G.cage || '#3d3226', 'flat');
    }
    else if (G.kind === 'lamps') { // A5 (Gulmar): drowned lamp cages on a chain across the chest, their glass dark: he drank their light
      const a = torsoAt(P, -9, -P.lo - P.hi + 4); const b = torsoAt(P, 9, -P.lo + 4); const m = [(a[0] + b[0]) / 2 + 2, Math.max(a[1], b[1]) + 4];
      const at = (k) => [(1 - k) * (1 - k) * a[0] + 2 * k * (1 - k) * m[0] + k * k * b[0], (1 - k) * (1 - k) * a[1] + 2 * k * (1 - k) * m[1] + k * k * b[1]];
      for (let i = 0; i < 9; i++) { const q = at(i / 8); mark(K, shape(K).ell(q[0], q[1], 1.1, 0.8), G.col || '#56504a'); }
      for (const k of [0.2, 0.5, 0.8]) {
        const q = at(k); const sw = Math.sin(P.t * 1.6 + k * 5) * 1.2 + P.sway * 2; const x = q[0] + sw; const y = q[1] + 6;
        mark(K, shape(K).m(q[0], q[1]).l(x, y - 3.4), G.col || '#56504a', 0.7);
        pShape(K, shape(K).m(x - 2.6, y - 3.2).l(x + 2.6, y - 3.2).l(x + 3, y + 3.4).l(x - 3, y + 3.4).z(), G.glass || '#3d4a44', 'flat');
        for (const dx of [-2.8, 0, 2.8]) mark(K, shape(K).m(x + dx, y - 3.4).l(x + dx * 1.07, y + 3.6), G.col || '#56504a', 0.6);
        pShape(K, shape(K).m(x - 3.2, y - 3.2).l(x, y - 5.6).l(x + 3.2, y - 3.2).z(), G.col || '#56504a', 'flat');
      }
    }
    else if (G.kind === 'pauldron') { for (const [sh, el, far] of [[P.shF, P.elF, true], [P.shN, P.elN, false]]) { if (far && layer === 'top') continue; const a = angTo(sh, el); const F = limbFrame(sh, a); pShape(K, shape(K, F).m(-5.6, -3).q(0, -6.4, 5.8, -2.6).q(6.6, 4, 4.6, 7).q(0, 8.4, -4.6, 6.6).q(-6.8, 3, -5.6, -3).z(), G.col, far ? 'far' : 'part'); if (!far) mark(K, shape(K, F).m(-4.6, 3).q(0, 5, 5, 3), shade(G.col, -0.3), 0.9); } }
    else if (G.kind === 'spores') for (let i = 0; i < 5; i++) { const k = ((P.t * 0.25 + i * 0.21) % 1); const a = torsoAt(P, -10 + i * 5 + Math.sin(P.t + i) * 2, -P.lo - P.hi - k * 16); mark(K, shape(K).ell(a[0], a[1], 0.9, 0.9), rgba(G.col || '#c9c4b4', 0.7 * (1 - k))); }
  }
}

// ================================================================== the humanoid: drawing order
/**
 * A humanoid in Lantern Gouache: the puppet posed (humanPose) and drawn back to front: cloak and back gear, the far arm
 * and what it holds, the legs, torso and garment, the head, the near arm and its weapon. anim: see drawFigure.
 */
function drawHuman(ctx, x, y, s, L, anim) {
  const P = humanPose(L, anim); const z = L.size || 1;
  P.glow = anim.glow || 0; // A5: the light Gulmar drinks (his maw and gullet)
  ctx.save(); ctx.translate(x, y); ctx.scale((anim.flip ? -1 : 1) * s * z, s * z);
  if (P.fall) { ctx.translate(P.pivot[0], P.pivot[1]); ctx.rotate(P.fall); ctx.translate(-P.pivot[0], -P.pivot[1]); }
  const K = paintKit(ctx, anim, 'humanoid', L.prop.w, P.fall);
  ctx.lineJoin = 'round';
  // back
  if (L.cloak) cloakL(K, P, L.cloak);
  if (L.scarf) scarfTail(K, P, L.scarf);
  if (L.quiver) quiverL(K, P, L.quiver);
  gearL(K, P, L, 'back');
  // the far arm and its hand's weapon
  const farW = L.far; const nearW = L.near;
  if (farW && farW.kind === 'bow') { armL(K, P, L, 'f'); bowL(K, P, farW, 'part'); } else {
    if (farW && farW.kind !== 'dagger' && farW.kind !== 'shield') heldL(K, P.wrF, P.q.fw, farW, 'far', P.t);
    armL(K, P, L, 'f');
    if (farW && farW.kind === 'dagger') daggerL(K, P.wrF, P.q.fw, farW, 'far', farW.z || 0.92);
    if (farW && farW.kind === 'shield') shieldL(K, P, farW);
  }
  // legs (a robe covers them: only the feet), torso, garment
  legL(K, P, L, 'f'); legL(K, P, L, 'n');
  torsoL(K, P, L);
  neckL(K, P, L);
  headL(K, P, L, anim);
  if (L.mantle) mantleL(K, P, L.mantle);
  // the near arm and its weapon (a staff is gripped: drawn before the hand closes over it)
  gearL(K, P, L, 'front');
  if (nearW && nearW.kind === 'staff' && !nearW.plain) staffL(K, P, nearW, anim, 'part');
  else if (nearW && nearW.kind !== 'dagger') heldL(K, P.wrN, P.q.nw, nearW, 'part', P.t);
  armL(K, P, L, 'n');
  gearL(K, P, L, 'top');
  if (nearW && nearW.kind === 'dagger') daggerL(K, P.wrN, P.q.nw, nearW, 'part', nearW.z || 1);
  if (P.q.potion > 0.5) potionL(K, P);
  if (anim.flash > 0) { ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = rgba('#ffffff', anim.flash * 0.75); ctx.fillRect(-80, -190, 180, 210); }
  ctx.restore();
}
/** The torso and its garment by the look's torso kind, with the belt, straps and skirt. */
function torsoL(K, P, L) {
  const T = L.torso;
  if (T.kind === 'robe') { robeL(K, P, L, T); return; }
  if (T.skirt) skirtL(K, P, T.skirt);
  pShape(K, torsoPath(K, P, 0, 1, T.belly || 0), T.col, 'mass', () => {
    if (T.vest) vestL(K, P, T.vest);
    if (T.strap) strapL(K, P, T.strap);
    if (T.straps) for (const s of T.straps) strapL(K, P, s);
    if (T.collar) collarL(K, P, T.collar);
  });
  if (T.belt) beltL(K, P, T.belt);
}
/** A leather jerkin over the chest: the front panel with lacing, open at the neck. */
function vestL(K, P, V) {
  const y0 = -P.lo - P.hi;
  const S = shape(K).m(...torsoAt(P, -7.0, -2)).q(...torsoAt(P, -8.4, -P.lo - 6), ...torsoAt(P, -6.4, y0 + 4.0)).l(...torsoAt(P, -1.6, y0 + 1.6))
    .q(...torsoAt(P, 1.6, y0 + 8.0), ...torsoAt(P, 4.4, y0 + 9.0)).l(...torsoAt(P, 6.6, y0 + 3.2)).q(...torsoAt(P, 9.6, -P.lo - 6), ...torsoAt(P, 7.4, -2)).z();
  pShape(K, S, V.col, 'part');
  if (V.lace) for (let i = 0; i < 3; i++) { const a = torsoAt(P, 3.4, y0 + 11 + i * 3.6); const b = torsoAt(P, 5.4, y0 + 12.4 + i * 3.6); mark(K, shape(K).m(...a).l(...b), V.lace, 0.7); }
}
/** A strap across the chest (a baldric, a crossbelt) from shoulder to hip, with a buckle. */
function strapL(K, P, St) {
  const a = torsoAt(P, St.from ?? -4.0, -P.lo - P.hi + 1.5); const b = torsoAt(P, St.to ?? 7.0, -2.0); const m = lerp2(a, b, 0.5);
  pStroke(K, shape(K).m(...a).q(m[0] + 2.4, m[1] - 1.5, ...b), St.w || 2.4, St.col);
  if (St.buckle) { const c = lerp2(a, b, St.at ?? 0.38); pShape(K, shape(K).ell(c[0], c[1], 1.4, 1.6), St.buckle, 'part'); }
}
/** A high collar round the neck. */
function collarL(K, P, C) {
  const y0 = -P.lo - P.hi;
  pShape(K, shape(K).m(...torsoAt(P, -4.4, y0 + 2.6)).q(...torsoAt(P, -3.6, y0 - 4.0), ...torsoAt(P, 0.6, y0 - 4.2)).q(...torsoAt(P, 4.4, y0 - 3.4), ...torsoAt(P, 4.8, y0 + 1.6)).q(...torsoAt(P, 0.4, y0 + 3.4), ...torsoAt(P, -4.4, y0 + 2.6)).z(), C.col, 'part');
}
/** A robe from the shoulders to the feet: the hem flares and follows the feet; an open over-robe with a trimmed edge, a sash. */
function robeL(K, P, L, T) {
  const w = P.w; const y0 = -P.lo - P.hi; const fN = P.ankN; const fF = P.ankF;
  const sw = P.sway * 5; const lift = (P.q.lift || 0) * 3;
  const hemY = Math.max(fN[1], fF[1]) + 2.4 - lift * 0.4;
  const fl = T.flare || 1;
  const back = Math.min(fN[0], fF[0]) - 9.0 * w * fl - sw - lift; const front = Math.max(fN[0], fF[0]) + 8.5 * w * fl + lift * 0.6;
  const S = shape(K).m(...torsoAt(P, -2.4, y0 + 0.2)).q(...torsoAt(P, -9.2, y0 + 1.5), ...torsoAt(P, -9.4, -P.lo - 4))
    .q(...torsoAt(P, -9.6, -1), back + 2, hemY - 12).q(back - 1.5, hemY - 4, back - 0.5, hemY)
    .q((back + front) / 2, hemY + 2.6, front, hemY - 0.6).q(front + 0.6, hemY - 8, ...torsoAt(P, 9.0, -2))
    .q(...torsoAt(P, 10.4, -P.lo - 6), ...torsoAt(P, 7.4, y0 + 3.6)).q(...torsoAt(P, 6.0, y0), ...torsoAt(P, 3.2, y0 + 0.2)).z();
  pShape(K, S, T.col, 'mass', () => {
    if (T.over) { // the over-robe: a long open panel down the front, trimmed
      const O = shape(K).m(...torsoAt(P, 1.0, y0 + 1.0)).q(...torsoAt(P, 2.6, -P.lo), ...torsoAt(P, 2.0, -1)).q(front - 6.5, hemY - 16, front - 6.0, hemY + 0.4)
        .l(front + 0.6, hemY - 0.6).q(front + 0.8, hemY - 8, ...torsoAt(P, 9.0, -2)).q(...torsoAt(P, 10.4, -P.lo - 6), ...torsoAt(P, 7.4, y0 + 3.6)).q(...torsoAt(P, 5.2, y0 + 0.4), ...torsoAt(P, 1.0, y0 + 1.0)).z();
      pShape(K, O, T.over, 'part');
      if (T.trim) pStroke(K, shape(K).m(...torsoAt(P, 1.0, y0 + 1.0)).q(...torsoAt(P, 2.6, -P.lo), ...torsoAt(P, 2.0, -1)).q(front - 6.5, hemY - 16, front - 6.0, hemY + 0.4), 1.5, T.trim);
    }
    if (T.hem) pStroke(K, shape(K).m(back - 0.5, hemY - 0.6).q((back + front) / 2, hemY + 2.0, front, hemY - 1.2), 1.7, T.hem);
  });
  if (T.belt) beltL(K, P, T.belt);
  if (T.book) bookL(K, P, T.book);
}
/** A small book on a cord at the hip (the Mage's). */
function bookL(K, P, B) {
  const c = torsoAt(P, -5.6, 3.5); const sw = P.sway * 2;
  const F = frame([c[0] - sw, c[1]], 0.12 + P.sway * 0.4);
  pShape(K, shape(K, F).m(-3.4, 0).l(3.4, 0).l(3.6, 8.4).l(-3.2, 8.6).z(), B.col, 'part');
  mark(K, shape(K, F).m(-3.0, 1.0).l(-3.0, 7.8), B.edge || '#e8dcc0', 0.9);
  pShape(K, shape(K, F).m(2.2, 3.2).l(4.4, 3.2).l(4.4, 5.2).l(2.2, 5.2).z(), B.clasp, 'part');
}
/** A small corked flask in the near hand while drinking (the item pose). */
function potionL(K, P) {
  const F = limbFrame(P.wrN, P.q.na); const S = shape(K, F).m(-1.8, 4.0).q(-3.4, 8.0, 0, 10.6).q(3.4, 8.0, 1.8, 4.0).l(1.2, 2.2).l(-1.2, 2.2).z();
  pShape(K, S, '#4f8a8b', 'part'); pShape(K, shape(K, F).rect(-1.0, 0.8, 2.0, 1.6), '#8a6a44', 'part');
}

// ================================================================== the looks
/** Defaults of a humanoid look's proportions (a hero of build 1): height, width, head, legs, arms, torso, crouch, lean... */
const PROP = { h: 1, w: 1, head: 1, leg: 1, arm: 1, torso: 1, crouch: 0.03, lean: 0.02, stoop: 0, neck: 0, headTilt: 0 };
/** A humanoid look from its parts (the defaults filled in); size: the rank's scale, top: the anchor's top in units. */
function human(o) {
  const L = { lantern: true, rig: 'human', size: 1, build: 1, seed: 0, moves: 'common', gripN: 'relaxed', gripF: 'relaxed', ...o };
  L.prop = { ...PROP, ...(o.prop || {}) };
  L.stance = { n: [2, 4], na: 0.12, nw: 0, f: [6, 2], fa: 0.08, fw: 0, fn: 5, ff: -4.5, ...(o.stance || {}) };
  L.top = (o.top || 112) * L.size;
  return L;
}

const SKIN_HERO = '#d2a47c';
/** The heroes (style guide 2.4, 6): each one readable by silhouette alone. */
export const LANTERN_HEROES = {
  // the Hunter: a long hood with its peak down the back, a fen-green mantle and cloak, leather jerkin over a moss tunic,
  // a quiver on the back, a recurve bow in the far hand
  hunter: human({ key: 'hero:hunter', build: 1.02, seed: 0.7, top: 112,
    prop: { w: 1.02, crouch: 0.035, lean: 0.03 }, skin: '#c99a74', hair: '#5a4130', eye: '#2e2219', stubble: true,
    hat: { kind: 'hood', col: '#4c6a4a', rim: '#5d7a5a', peak: 'long' },
    mantle: { col: '#4c6a4a', len: 12, rim: '#5d7a5a' },
    torso: { col: '#7d8a4f', vest: { col: '#6b4a2e', lace: '#d9a441' }, strap: { col: '#4a3524', from: -5.5, to: 8.0, buckle: '#d9a441', w: 2.2 },
      belt: { col: '#3d2c20', buckle: '#d9a441', pouch: '#5a3f28' }, skirt: { col: '#7d8a4f', len: 15, split: true } },
    arms: { sleeve: '#7d8a4f', bracer: '#6b4a2e', lace: '#d9a441', glove: '#5a3f28' },
    legs: { col: '#54432e', boot: '#3d2c20', cuff: '#5a4632', shaft: 0.4 },
    cloak: { col: '#3f5a40', len: 0.52, rest: 0.1, fold: true, flare: 5 },
    quiver: { col: '#6b4a2e', band: '#d9a441', fletch: '#e8dcc0', fletch2: '#d9a441' },
    far: { kind: 'bow', wood: '#6b4a2e', grip: '#3d2c20', string: '#e8e2d0', len: 33, fletch: '#e8dcc0' },
    moves: 'bow', gripF: 'fist', gripN: 'relaxed',
    stance: { n: [0, 3], na: 0.18, f: [9, -1], fa: 0.5, fw: Math.PI * 0.96, fn: 5.5, ff: -5 },
    swingF: 0.4 }),
  // the Rogue: a tight hood and a scarf mask, the scarf's tail flying, a fitted dusk jerkin with crossbelts, a dagger in
  // each hand, a coiled crouch
  rogue: human({ key: 'hero:rogue', build: 0.98, seed: 2.1, top: 108,
    prop: { w: 0.96, crouch: 0.12, lean: 0.14, stoop: 0.04, headTilt: -0.06 }, skin: SKIN_HERO, hair: '#2b2420', eye: '#2a1f18',
    hat: { kind: 'hood', col: '#2b3640', rim: '#3a4752', peak: 'point' }, mask: { col: '#6b5440' },
    torso: { col: '#33404c', collar: { col: '#2b3640' }, straps: [{ col: '#4a3a2c', from: -5, to: 7.4, buckle: '#d9a441', w: 1.8 }, { col: '#4a3a2c', from: 4.2, to: -7.0, w: 1.6, at: 0.6, buckle: '#d9a441' }],
      belt: { col: '#241e1c', buckle: '#d9a441' }, skirt: { col: '#2b3640', len: 13, split: true } },
    arms: { sleeve: '#33404c', wrap: '#5a5048', glove: '#241e1c' },
    legs: { col: '#2b3039', boot: '#211c1c', wrap: '#4a4038', shaft: 0.62 },
    scarf: { col: '#6b5440', len: 26 },
    near: { kind: 'dagger', steel: '#d9d6c6', guard: '#d9a441', grip: '#3d2c20', len: 17 },
    far: { kind: 'dagger', steel: '#c9c4b4', guard: '#b08a3a', grip: '#3d2c20', len: 15 },
    moves: 'blades', gripN: 'fist', gripF: 'fist',
    stance: { n: [14, -15], na: 1.2, nw: 2.15, f: [5, -6], fa: 0.6, fw: 0.35, fn: 8.5, ff: -8 },
    swingN: 0.5, swingF: 0.6 }),
  // the Mage: a wide hat whose tip bends back, white hair and a long beard, a robe to the feet with a water-blue
  // over-robe and bell sleeves, a gnarled staff with a lantern cage
  mage: human({ key: 'hero:mage', build: 0.95, seed: 4.3, top: 122,
    prop: { w: 0.94, crouch: 0.02, lean: 0.0, stoop: 0.07, head: 1.02, headTilt: 0.03 }, skin: '#d6ab88', hair: '#ece2cc', brow: '#e2d6bd', browW: 1.35, eye: '#2a2a30', hairBack: true, beard: 'long',
    hat: { kind: 'wizard', col: '#2f4f63', band: '#d9a441', tag: '#f1e3c0', brim: 15.5, tilt: -0.08, scale: 1.32 },
    torso: { kind: 'robe', col: '#2f4f63', over: '#4f8a8b', trim: '#d9a441', hem: '#d9a441', belt: { col: '#8a6a44', buckle: '#d9a441', y: -2 }, book: { col: '#5a3f28', clasp: '#d9a441' } },
    arms: { sleeve: '#4f8a8b', bell: '#4f8a8b', cuff: '#d9a441' },
    legs: { kind: 'robe', boot: '#2b2118' },
    near: { kind: 'staff', wood: '#5e4128', orb: '#f2c56b', iron: '#3d2c20', up: 60, down: 42 },
    moves: 'staff', gripN: 'fist', gripF: 'relaxed',
    stance: { n: [12, -15], na: 1.0, nw: Math.PI * 0.985, f: [1, 3], fa: 0.1, fn: 5, ff: -4 },
    swingN: 0.3, swingF: 0.5 }),
};

/** The look of a hero class under Lantern. */
export function lanternHeroLook(classId) { return LANTERN_HEROES[classId] || LANTERN_HEROES.rogue; }

// ================================================================== beasts: the quadruped puppet and the hawk
// A beast faces right, paws at y 0: a body from the hip to the shoulder (chest deeper than the loin), a neck to a head of
// its kind (a long muzzle and pointed ears, a boar's snout and tusks, a cat's round head and short muzzle) whose jaw opens to
// bite, a tail of four links that trails the body, and four legs set by IK on planted paws (front: shoulder, elbow, paw;
// hind: hip, hock, paw). Gait: a trot (diagonal pairs). Attack: it crouches back, springs and snaps, recovers. Hit: it
// flinches back, head down. Death: the legs give, it slumps and rolls onto its side.
const QUAD = {
  wolf: { len: 34, hipY: 30, shY: 31, chest: 15, loin: 10, neck: [8, -10], head: 1.3, leg: 1, tail: 'brush', tailLen: 24 },
  boar: { len: 32, hipY: 25, shY: 27, chest: 18, loin: 15, neck: [6, -3], head: 1.45, leg: 0.8, tail: 'thin', tailLen: 10 },
  rat: { len: 20, hipY: 10, shY: 9, chest: 9, loin: 8, neck: [5, -2], head: 0.85, leg: 0.42, tail: 'thin', tailLen: 22 },
  toad: { len: 30, hipY: 15, shY: 24, chest: 12, loin: 12, neck: [9, -6], head: 1.6, leg: 0.95, tail: 'none', tailLen: 0 },
  cat: { len: 36, hipY: 25, shY: 24, chest: 13, loin: 10, neck: [7, -9], head: 1.2, leg: 0.9, tail: 'long', tailLen: 34 },
};
function quadPose(L, anim) {
  const B = QUAD[L.kind] || QUAD.wolf; const t = anim.t || 0; const sd = L.seed || 0; const calm = !!anim.calm;
  const dead = clamp(anim.dead || 0, 0, 1); const still = 1 - dead;
  const br = Math.sin(t * 2.4 + sd) * still;
  let q = { x: 0, y: br * 0.35, tilt: 0, head: Math.sin(t * 0.6 + sd) * 0.06 * still, jaw: 0, crouch: 0, tail: Math.sin(t * 2.2 + sd) * 0.25 * still, ear: 0,
    pf: [B.len / 2 + 3, 0], pb: [-B.len / 2 - 2, 0], pf2: [B.len / 2 - 3, 0], pb2: [-B.len / 2 + 3, 0] };
  if (anim.walk) {
    const ph = anim.phase || 0; const S = 7;
    const foot = (phi) => { const u = ((phi / TAU) % 1 + 1) % 1; if (u < 0.5) return [S * (1 - 4 * u), 0]; const k = (u - 0.5) * 2; return [-S + 2 * S * ease.inOut(k), -Math.sin(k * Math.PI) * 5]; };
    const a = foot(ph); const b = foot(ph + Math.PI);
    q.pf = [q.pf[0] + a[0], a[1]]; q.pb2 = [q.pb2[0] + a[0], a[1]]; q.pf2 = [q.pf2[0] + b[0], b[1]]; q.pb = [q.pb[0] + b[0], b[1]];
    q.y += Math.abs(Math.sin(ph)) * -1.5; q.tail += 0.35; q.head += 0.05 * Math.sin(ph * 2);
  }
  const act = anim.act; const p = act ? clamp(act.p, 0, 1) : 0;
  if (act) {
    const k = act.kind === 'hit' ? null : 1;
    if (k) { // crouch back, spring, snap (contact at 0.5), recover
      const keys = [[0, q], [0.32, { ...q, x: -4, y: 4, tilt: 0.12, head: 0.15, crouch: 1, ear: -1, tail: q.tail - 0.4 }, ease.out],
        [0.5, { ...q, x: 7, y: -3, tilt: -0.16, head: -0.25, jaw: 1, pf: [q.pf[0] + 9, -4], pf2: [q.pf2[0] + 7, -2], tail: q.tail + 0.6 }, ease.in],
        [0.66, { ...q, x: 5, y: 0, tilt: -0.05, head: 0.05, jaw: 0.3, pf: [q.pf[0] + 6, 0], pf2: [q.pf2[0] + 5, 0] }, ease.out], [1, q, ease.inOut]];
      q = keyed(keys, p);
    } else {
      const h = blend(q, { ...q, x: -4, y: 2, tilt: 0.14, head: 0.35, ear: -1, jaw: 0.4, tail: q.tail - 0.6 }, Math.sin(Math.PI * p) * (calm ? 0.3 : 1));
      q = h;
    }
  }
  if (dead) q = blend(q, { ...q, y: 9 + B.hipY * 0.35, tilt: 0.05, head: 0.55, jaw: 0.2, tail: -0.3, ear: -1, crouch: 1 }, ease.out(clamp(dead / 0.5, 0, 1)));
  return { B, q, dead, t, roll: dead > 0.35 ? ease.inOut(clamp((dead - 0.35) / 0.55, 0, 1)) : 0 };
}
/** One beast leg: hip or shoulder to the paw by IK, a paw at the end. */
function quadLeg(K, top, paw, l1, l2, r0, r1, col, mode, hind, pz = 1) {
  const an = [paw[0], paw[1] - 2.2 * pz];
  const [j, e] = ik(top, an, l1, l2, hind ? 1 : -1);
  limb(K, top, j, r0, r0 * 0.72, col, mode, hind ? 1.2 : 0.4, hind ? 0.3 : 0.8, 0.4);
  limb(K, j, e, r0 * 0.62, r1, col, mode, 0.2, 0.3, 0.4);
  pShape(K, shape(K).m(e[0] - 2.2 * pz, e[1] - 0.6).q(e[0] - 2.6 * pz, e[1] + 2.4 * pz, e[0], e[1] + 2.3 * pz).l(e[0] + 3.6 * pz, e[1] + 2.3 * pz).q(e[0] + 3.8 * pz, e[1], e[0] + 1.6 * pz, e[1] - 1.4).z(), L_DARK(col), mode);
}
const L_DARK = (c) => shade(c, -0.18);
function drawQuad(ctx, x, y, s, L, anim) {
  const P = quadPose(L, anim); const B = P.B; const q = P.q; const z = L.size || 1;
  ctx.save(); ctx.translate(x, y); ctx.scale((anim.flip ? -1 : 1) * s * z, s * z);
  let rot = 0;
  if (P.roll) { ctx.translate(0, -2); ctx.rotate(P.roll * 0.18); ctx.scale(1, 1 - P.roll * 0.35); rot = P.roll * 0.18; }
  const K = paintKit(ctx, anim, 'beast', 1, rot);
  const fur = L.fur; const lg = B.leg * 22 * (L.legZ || 1);
  const hip = [-B.len / 2 + q.x, -B.hipY + q.y + q.crouch * 4 - Math.sin(q.tilt) * -B.len / 2];
  const sh = [B.len / 2 + q.x, -B.shY + q.y + q.crouch * 3 + Math.sin(q.tilt) * -B.len / 2 * -1];
  // tail
  const tl = B.tailLen; const cat = L.kind === 'cat'; let ta = (cat ? -0.5 : 0.75) - q.tail * 0.8 + P.dead * 0.6; const pts = [[hip[0] - 3, hip[1] - 1]];
  for (let i = 1; i <= 4; i++) { ta += (cat ? -0.32 : 0.12) + Math.sin(P.t * 2.6 + i) * 0.05 * (1 - P.dead); const pv = pts[i - 1]; pts.push([pv[0] - Math.cos(ta) * tl / 4, pv[1] + Math.sin(ta) * tl / 4]); }
  if (B.tail === 'brush') pShape(K, ribbon(K, pts, 6.5, 4.5), fur, 'part');
  else if (B.tail === 'long') pShape(K, ribbon(K, pts, 3.6, 2.6), fur, 'part');
  else if (B.tail === 'thin') pStroke(K, shape(K).m(...pts[0]).q(...pts[2], ...pts[4]), L.kind === 'rat' ? 1.4 : 1.6, L.tailCol || fur);
  // far legs
  quadLeg(K, [hip[0] + 2, hip[1] + 4], [q.pb2[0] + q.x * 0.3, q.pb2[1]], lg * 0.55, lg * 0.6, 4.6, 2.2, fur, 'far', true);
  quadLeg(K, [sh[0] - 1, sh[1] + 5], [q.pf2[0] + q.x * 0.3, q.pf2[1]], lg * 0.5, lg * 0.62, 4.2, 2.0, fur, 'far', false);
  // body: chest deep, loin tucked; belly lighter
  const c = B.chest; const lo = B.loin;
  const body = shape(K).m(hip[0] - 4, hip[1] - 2).q((hip[0] + sh[0]) / 2, Math.min(hip[1], sh[1]) - 5, sh[0] + 3, sh[1] - 4)
    .q(sh[0] + 9, sh[1] + c * 0.5, sh[0] + 2, sh[1] + c).q((hip[0] + sh[0]) / 2 + 2, sh[1] + c * 0.95 - (c - lo) * 0.6, hip[0] + 3, hip[1] + lo)
    .q(hip[0] - 8, hip[1] + lo * 0.6, hip[0] - 4, hip[1] - 2).z();
  pShape(K, body, fur, 'mass', () => {
    if (L.belly) mark(K, shape(K).m(sh[0] + 1, sh[1] + c * 0.75).q((hip[0] + sh[0]) / 2, sh[1] + c * 0.9, hip[0] + 4, hip[1] + lo * 0.8).q((hip[0] + sh[0]) / 2, sh[1] + c * 0.98, sh[0] + 1, sh[1] + c * 0.75).z(), rgba(L.belly, 0.7));
    if (L.stripes) for (let i = 0; i < 4; i++) { const xx = hip[0] + 6 + i * 6; mark(K, shape(K).m(xx, sh[1] - 3).q(xx + 2, sh[1] + 2, xx - 1, sh[1] + 5), L.stripes, 1.2); }
  });
  if (L.bristle || L.kind === 'boar') { const S = shape(K).m(hip[0] - 3, hip[1] - 1); for (let i = 0; i <= 8; i++) { const k = i / 8; const px = hip[0] - 2 + (sh[0] + 4 - hip[0]) * k; const py = (hip[1] - 2) + (sh[1] - 5 - hip[1]) * k - 3 - Math.sin(k * Math.PI) * 3; S.l(px, py - (i % 2 ? (L.spikes ? 6 : 3) : 0)); } S.l(sh[0] + 4, sh[1] - 2).q((hip[0] + sh[0]) / 2, sh[1] - 2, hip[0] - 3, hip[1] - 1).z(); pShape(K, S, L.mane || shade(fur, -0.25), 'part'); }
  // near legs
  quadLeg(K, [hip[0] + 1, hip[1] + 5], [q.pb[0] + q.x * 0.3, q.pb[1]], lg * 0.55, lg * 0.6, 5.2, 2.4, fur, 'part', true);
  // neck and head (its own frame)
  const nk = [sh[0] + B.neck[0] * 0.4, sh[1] + B.neck[1] * 0.4];
  const hd = [sh[0] + B.neck[0], sh[1] + B.neck[1] + q.crouch * 3];
  if (L.ruff) { const S = shape(K).m(sh[0] - 6, sh[1] - 3); for (let i = 0; i <= 6; i++) { const k = i / 6; S.l(sh[0] - 6 + 15 * k + (i % 2) * 1.5, sh[1] - 4 - Math.sin(k * Math.PI) * 6 + (i % 2 ? 3 : -1)); } S.l(sh[0] + 8, sh[1] + c * 0.75).q(sh[0], sh[1] + c * 0.9, sh[0] - 6, sh[1] + 5).z(); pShape(K, S, L.ruff, 'part'); }
  pShape(K, shape(K).m(sh[0] - 4, sh[1] - 3).q(nk[0], nk[1] - 6, hd[0] + 1, hd[1] - 5).l(hd[0] + 3, hd[1] + 5).q(nk[0] + 4, sh[1] + c * 0.5, sh[0] + 4, sh[1] + c * 0.6).z(), fur, 'part');
  quadLeg(K, [sh[0] + 1, sh[1] + 6], [q.pf[0] + q.x * 0.3, q.pf[1]], lg * 0.5, lg * 0.62, 4.8, 2.2, fur, 'part', false);
  quadHead(K, hd, q.head + q.tilt * 0.5, L, q);
  if (anim.flash > 0) { ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = rgba('#ffffff', anim.flash * 0.75); ctx.fillRect(-90, -100, 180, 120); }
  ctx.restore();
}
/** A beast's head in its frame at hd turned by a (+: nose down): skull, muzzle and the jaw (opens with q.jaw), ears, eye, nose. */
function quadHead(K, hd, a, L, q) {
  const z = (QUAD[L.kind] || QUAD.wolf).head; const F = frame(hd, a); const S = () => shape({ ...K, at: hd }, { p: (x, y) => F.p(x * z, y * z), r: a });
  const Kh = { ...K, at: hd }; const fur = L.fur; const jw = q.jaw || 0; const ear = q.ear || 0;
  if (L.kind === 'boar') {
    pShape(Kh, S().m(-6, -6).q(4, -9, 13, -3).l(16, 1).q(16.5, 5, 13, 6).q(4, 9, -5, 6).q(-9, 0, -6, -6).z(), fur, 'part');
    pShape(Kh, S().ell(15.8, 2.2, 1.8, 3.2), shade(fur, 0.12), 'part');
    pShape(Kh, S().m(8, 5 + jw * 2).q(13, 7 + jw * 3, 15, 6 + jw * 2).q(12, 9 + jw * 3, 7, 8 + jw * 2).z(), shade(fur, -0.15), 'part');
    pShape(Kh, S().m(10.5, 5).q(15, 3.5, 14.5, -1.5).q(13, 3, 9.5, 6.5).z(), '#ece2c8', 'part');
    pShape(Kh, S().m(-4, -5).l(-2, -11 + ear * 2).l(2, -6).z(), shade(fur, -0.1), 'part');
    mark(Kh, S().ell(4.5, -2.5, 1.0, 0.9), '#1e1812'); mark(Kh, S().ell(4.8, -2.8, 0.3, 0.3), L.eye);
    return;
  }
  if (L.kind === 'toad') { // a flat wide head, a gaping jaw, eyes on top
    pShape(Kh, S().m(-6, 1).q(2, 6 + jw * 10, 16, 5 + jw * 13).l(15, 8 + jw * 13).q(2, 12 + jw * 6, -7, 7).z(), L.belly, 'part');
    pShape(Kh, S().m(-8, -2).q(-4, -8, 6, -7).q(15, -5, 17, 1).q(16, 4, 12, 4).q(2, 3, -7, 4).z(), fur, 'part');
    mark(Kh, S().m(-2, 3.6).q(6, 4.6, 15, 3.2), shade(fur, -0.35), 0.9);
    pShape(Kh, S().ell(3, -7.4, 3.0, 2.6), fur, 'part'); mark(Kh, S().ell(3.8, -7.8, 1.4, 1.2), L.eye); mark(Kh, S().ell(4.2, -7.8, 0.4, 1.0), '#1e1812');
    return;
  }
  const cat = L.kind === 'cat'; const mz = cat ? 6 : L.kind === 'rat' ? 9 : 13; // muzzle length
  // far ear
  pShape(Kh, S().m(-5, -5).l(-4 + ear * 2, cat ? -13 : -15).l(0, -6).z(), fur, 'far');
  // lower jaw (behind the skull), then the skull and upper muzzle
  const jo = jw * 0.5;
  pShape(Kh, S().m(-2, 3).q(4 + mz * 0.4, 5 + jo * 6, mz + 3, 3 + jo * 9).l(mz + 1, 5 + jo * 10).q(4, 9 + jo * 4, -3, 6).z(), shade(fur, -0.08), 'part');
  if (jw > 0.2) { mark(Kh, S().m(4, 3.2).q(mz * 0.7, 3.5 + jo * 3, mz + 1.5, 3 + jo * 7).q(mz * 0.6, 5 + jo * 6, 4, 4.5).z(), '#5a3a34'); mark(Kh, S().m(mz - 1, 2.6).l(mz - 0.3, 4.3).l(mz + 0.5, 2.6).z(), '#ece2c8'); }
  pShape(Kh, S().m(-7, -1).q(-6, -8, 1, -7.5).q(5, -7, 8, -4).q(mz * 0.7, -3.2, mz + 3.5, 0.2).q(mz + 4, 2.6, mz + 2, 3.2).q(mz * 0.5, 3.4 - jo, 2, 4.5).q(-5, 6, -7, -1).z(), fur, 'part');
  if (L.muzzle) pShape(Kh, S().m(4, 2).q(mz * 0.6, 0.5, mz + 2.4, 2.6).q(mz * 0.5, 4.2, 4, 3.8).z(), L.muzzle, 'part');
  mark(Kh, S().ell(mz + 2.6, 0.6, 1.4, 1.1), '#1e1812');
  // near ear, eye (amber, small, never lit)
  pShape(Kh, S().m(-1.5, -6).l(1 + ear * 2, cat ? -14 : -16).l(4, -5.5).z(), fur, 'part');
  mark(Kh, S().m(0.2, -7).l(1.2 + ear * 2, -12.5).l(2.6, -6.5).z(), shade(fur, -0.3));
  if (cat) mark(Kh, S().m(1 + ear * 2, cat ? -14 : -16).l(1.4 + ear * 2, -17.5), shade(fur, -0.35), 0.8);
  const ey = cat ? -2.6 : -3;
  if (q.blinkShut) return;
  mark(Kh, S().m(3.2, ey).q(4.6, ey - 1.5, 6.2, ey - 0.2).q(4.6, ey + 0.9, 3.2, ey).z(), L.eye || '#f2c56b');
  mark(Kh, S().ell(5.0, ey - 0.3, cat ? 0.35 : 0.55, 0.65), '#1e1812');
}

// ------------------------------------------------------------------ the hawk
function drawHawkF(ctx, x, y, s, L, anim) {
  const t = anim.t || 0; const z = L.size || 1; const dead = clamp(anim.dead || 0, 0, 1);
  const act = anim.act; const p = act ? clamp(act.p, 0, 1) : 0;
  let fx = 0; let fy = 0; let pitch = 0;
  if (act && act.kind !== 'hit') { const k = Math.sin(p * Math.PI); fx = k * 30; fy = k * 26; pitch = k * 0.5; }
  if (act && act.kind === 'hit') { fx = -Math.sin(p * Math.PI) * 8; pitch = -Math.sin(p * Math.PI) * 0.4; }
  const hover = anim.portrait ? 0 : -70 + Math.sin(t * 2) * 4;
  const fallY = dead ? ease.in(dead) * 68 : 0;
  const flapRate = anim.walk ? 11 : 7; const fl = dead ? -0.6 : Math.sin(t * flapRate + (L.seed || 0));
  ctx.save(); ctx.translate(x, y + (hover + fallY) * s); ctx.scale((anim.flip ? -1 : 1) * s * z, s * z);
  ctx.translate(fx, fy); ctx.rotate(pitch + dead * 0.4);
  const K = paintKit(ctx, anim, 'hawk', 1, pitch + dead * 0.4); const c = L.fur;
  const wing = (far) => {
    const up = fl * (far ? 0.85 : 1); const tip = [-30, -4 - up * 22]; const mid = [-10, -4 - up * 13];
    const S = shape(K).m(2, -3).q(mid[0], mid[1] - 4, tip[0], tip[1]);
    for (let i = 0; i < 5; i++) { const k = i / 4; S.l(tip[0] + 6 + k * 16 + (i % 2) * 1.5, tip[1] + 6 + k * (up * 14) + 4 + k * 5 + (i % 2 ? 3 : 0)); }
    S.q(-6, 4, 2, 2).z();
    pShape(K, S, far ? shade(c, -0.12) : c, far ? 'far' : 'part');
    if (!far) for (let i = 0; i < 3; i++) mark(K, shape(K).m(-6 - i * 6, -1 - up * (6 + i * 4)).l(-4 - i * 6, 3 + i), shade(c, -0.25), 0.8);
  };
  wing(true);
  pShape(K, shape(K).m(-18, -2).l(-28, -5).l(-29, 2).l(-27, 5).l(-17, 3).z(), shade(c, -0.1), 'part');
  pShape(K, shape(K).m(-17, -1).q(-6, -8, 9, -6).q(15, -4, 14, 2).q(6, 7, -6, 5).q(-16, 4, -17, -1).z(), c, 'mass', () => {
    mark(K, shape(K).m(-4, 3).q(5, 6, 12, 1).q(6, 3, -4, 3).z(), L.belly);
    for (let i = 0; i < 3; i++) mark(K, shape(K).m(-2 + i * 4, 3.4).l(0 + i * 4, 4.4), shade(L.belly, -0.3), 0.7);
  });
  pShape(K, shape(K).ell(14, -6, 5.5, 5.0), c, 'part');
  pShape(K, shape(K).m(18, -7.5).q(23, -7.5, 23, -3).q(21, -4.5, 18.5, -3.6).z(), '#d9a441', 'part');
  mark(K, shape(K).m(9.5, -5).q(13, -2.8, 17, -4.2), shade(L.belly, 0), 1.4);
  mark(K, shape(K).ell(15.5, -7.2, 1.2, 1.1), L.eye); mark(K, shape(K).ell(15.8, -7.3, 0.55, 0.6), '#1e1812');
  if (!anim.portrait) { const tal = shape(K).m(3, 4).l(4, 9).l(6.5, 10).m(6, 4).l(7, 9).l(9.5, 10); mark(K, tal, '#b8905a', 1.2); }
  wing(false);
  ctx.restore();
}

/** A swarm of rats: four small rats heaped and jostling, each a quadruped of its own (Cellar Rat Swarm). */
function drawSwarm(ctx, x, y, s, L, anim) {
  const R = { ...L, rig: 'quad', kind: 'rat', size: (L.size || 1) * 0.85 };
  const spots = [[-28, 0, 0.9], [22, -2, 0.85], [-4, 1, 1.0], [9, 3, 0.95], [-17, 4, 0.8]];
  spots.forEach(([dx, dy, k], i) => {
    const a = { ...anim, t: (anim.t || 0) + i * 1.7, phase: (anim.phase || 0) + i * 1.3, walk: anim.walk || (anim.act ? 0 : Math.sin((anim.t || 0) * 1.3 + i) > 0.6 && !anim.dead ? 1 : 0) };
    if (anim.act) a.act = { ...anim.act, p: clamp(anim.act.p - i * 0.06, 0, 1) };
    const jit = anim.dead ? 0 : Math.sin((anim.t || 0) * 3 + i * 2) * 1.5;
    drawQuad(ctx, x + (dx + jit) * s * (L.size || 1), y + dy * s, s, { ...R, size: R.size * k, seed: i }, a);
  });
}
/** The Gloam Eel: a long body rising from a pool in an S, fins along its back, a gaping head with teeth. */
function drawEel(ctx, x, y, s, L, anim) {
  const t = anim.t || 0; const z = L.size || 1; const dead = clamp(anim.dead || 0, 0, 1); const act = anim.act; const p = act ? clamp(act.p, 0, 1) : 0;
  ctx.save(); ctx.translate(x, y); ctx.scale((anim.flip ? -1 : 1) * s * z, s * z);
  const K = paintKit(ctx, anim, 'beast', 1, 0);
  // the pool it rises from
  ctx.fillStyle = rgba('#3d5a5a', 0.55); ctx.beginPath(); ctx.ellipse(-4, 1, 40, 6, 0, 0, TAU); ctx.fill();
  let strike = 0; let rec = 0;
  if (act && act.kind !== 'hit') strike = p < 0.5 ? -ease.out(p / 0.5) * 0.4 + (p > 0.32 ? ease.in((p - 0.32) / 0.18) * 1.4 : 0) : 1 - ease.inOut((p - 0.5) / 0.5);
  if (act && act.kind === 'hit') rec = Math.sin(p * Math.PI);
  const sink = ease.inOut(dead) * 60;
  const pts = []; const n = 7;
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1);
    const sway = Math.sin(t * 1.8 - k * 3) * 6 * (1 - dead) * (0.3 + k);
    pts.push([-30 + k * 38 + strike * k * k * 22 - rec * k * 10 + sway, -k * 78 * (1 - 0.15 * strike) + sink * k + Math.sin(k * 5 + t) * 2 + rec * k * 6]);
  }
  pts[0] = [-34, 4];
  // fins along the back, then the body
  for (let i = 2; i < n - 1; i++) { const a = pts[i]; pShape(K, shape(K).m(a[0] - 3, a[1]).l(a[0] - 9, a[1] - 5 + Math.sin(t * 4 + i) * 1.5).l(a[0] - 2, a[1] - 7).z(), L.fin, 'far'); }
  pShape(K, ribbon(K, pts, 18, 12), L.fur, 'mass', () => {
    const b = pts.map(([px, py]) => [px + 4, py + 2]); mark(K, ribbon(K, b, 6, 4), rgba(L.belly, 0.7));
    for (let i = 1; i < n; i++) { const a = pts[i]; mark(K, shape(K).ell(a[0] - 2, a[1], 1.6, 1.2), L.spot); }
  });
  // head: a heavy skull with a jaw that gapes on the strike
  const h = pts[n - 1];
  const F = frame(h, 0.3 + strike * 0.35 - rec * 0.3); // the head looks forward and a little down, lower as it strikes
  const jw = act && act.kind !== 'hit' ? Math.sin(p * Math.PI) : 0.15;
  const Kh = { ...K, at: h }; const S = () => shape(Kh, F);
  pShape(Kh, S().m(-6, 2).q(4, 5 + jw * 9, 16, 4 + jw * 12).l(15, 7 + jw * 12).q(2, 11 + jw * 6, -7, 7).z(), shade(L.fur, -0.1), 'part');
  if (jw > 0.25) for (let i = 0; i < 4; i++) mark(Kh, S().m(4 + i * 3, 4 + jw * 5 + i * jw * 1.6).l(5 + i * 3, 1.5 + jw * 5 + i * jw * 1.6).l(6 + i * 3, 4 + jw * 5 + i * jw * 1.6).z(), '#ece2c8');
  pShape(Kh, S().m(-8, -2).q(-4, -9, 6, -8).q(15, -6, 18, 0).q(18, 3, 15, 3.4).q(5, 3.4, -7, 5).z(), L.fur, 'part');
  mark(Kh, S().m(3.2, -4.2).q(5, -6, 7, -4.4).q(5, -2.8, 3.2, -4.2).z(), L.eye); mark(Kh, S().ell(5.4, -4.3, 0.6, 0.8), '#1e1812');
  for (const dx of [-4, -1]) mark(Kh, S().m(dx, -2).q(dx + 0.6, 1, dx, 3), shade(L.fur, -0.3), 0.8);
  ctx.restore();
}
/** The Weir Crawler: a pale crab with a broad shell, walking legs and two claws that rise and snap. */
function drawCrab(ctx, x, y, s, L, anim) {
  const t = anim.t || 0; const z = L.size || 1; const dead = clamp(anim.dead || 0, 0, 1); const act = anim.act; const p = act ? clamp(act.p, 0, 1) : 0;
  ctx.save(); ctx.translate(x, y); ctx.scale((anim.flip ? -1 : 1) * s * z, s * z);
  const flat = ease.out(dead) * 8; const K = paintKit(ctx, anim, 'beast', 1, 0);
  const lunge = act && act.kind !== 'hit' ? Math.sin(p * Math.PI) * 8 : act ? -Math.sin(p * Math.PI) * 5 : 0;
  const by = -18 + flat + Math.sin(t * 2) * 0.6 * (1 - dead); const bx = lunge;
  for (let side = 0; side < 2; side++) for (let i = 0; i < 4; i++) { // legs: far then near
    const far = side === 0; const lx = bx - 14 + i * 9 + (far ? 3 : 0); const ph = (anim.walk ? (anim.phase || 0) * 1.4 : 0) + i * 1.6 + side * Math.PI;
    const knee = [lx + (far ? 4 : -2) + Math.sin(ph) * 2, by - 6 - (dead ? 0 : Math.abs(Math.sin(ph)) * 2)]; const foot = [lx + (far ? 6 : -4) + Math.sin(ph) * 3, -dead * 2];
    limb(K, [lx, by + 2], knee, 2.2, 1.6, L.fur, far ? 'far' : 'part'); limb(K, knee, foot, 1.6, 0.8, L.fur, far ? 'far' : 'part');
  }
  pShape(K, shape(K).m(bx - 22, by + 4).q(bx - 22, by - 14, bx, by - 15).q(bx + 22, by - 14, bx + 22, by + 4).q(bx, by + 9, bx - 22, by + 4).z(), L.fur, 'mass', () => {
    for (const [dx, dy] of [[-10, -6], [2, -9], [12, -4], [-2, -1]]) mark(K, shape(K).ell(bx + dx, by + dy, 2.4, 1.4), rgba(L.spot, 0.6));
  });
  // eyes on stalks, claws
  for (const dx of [12, 16]) { mark(K, shape(K).m(bx + dx, by - 12).l(bx + dx + 1, by - 18), shade(L.fur, -0.2), 1.2); mark(K, shape(K).ell(bx + dx + 1, by - 19, 1.4, 1.4), '#1e1812'); }
  const raise = act && act.kind !== 'hit' ? (p < 0.5 ? ease.out(p / 0.5) : 1 - ease.inOut((p - 0.5) / 0.5)) : 0; const snap = act && act.kind !== 'hit' && p > 0.4 && p < 0.6 ? 1 : 0;
  for (const near of [false, true]) {
    const root = [bx + (near ? 18 : 22), by - 2]; const tip = [root[0] + 14 + raise * 6, root[1] - 8 - raise * 14 + flat];
    const el = [root[0] + 6, root[1] - 10 - raise * 6];
    limb(K, root, el, 3, 2.6, L.fur, near ? 'part' : 'far'); limb(K, el, tip, 2.8, 4.2, L.fur, near ? 'part' : 'far');
    const F = limbFrame(tip, angTo(el, tip)); const o = snap ? 0.1 : 0.45;
    pShape(K, shape(K, F).m(-4.6, 0).q(-6, 8, -1, 12).q(-1, 6, 0, 2).z(), L.claw || L.fur, near ? 'part' : 'far');
    pShape(K, shape(K, F).m(3.6, 0).q(6 + o * 8, 6, 2 + o * 6, 10).q(1.4, 5, 0.5, 1).z(), L.claw || L.fur, near ? 'part' : 'far');
  }
  ctx.restore();
}

// ------------------------------------------------------------------ pet looks
/** The pets (style guide 2.4): a wolf with a lit ruff, a boar with a spiked ridge, a dark lean cat, a hawk in flight. */
export const LANTERN_PETS = {
  ridgewolf: { lantern: true, rig: 'quad', kind: 'wolf', key: 'pet:ridgewolf', fur: '#8a8c8e', belly: '#d8cfba', ruff: '#b9b4a6', muzzle: '#c9c2b0', eye: '#f2c56b', size: 0.86, build: 0.82, seed: 1.1, top: 66, half: 40 },
  thornback: { lantern: true, rig: 'quad', kind: 'boar', key: 'pet:thornback', fur: '#6b4a2e', belly: '#9a7a56', mane: '#3d2c20', spikes: true, eye: '#f2c56b', size: 0.9, build: 0.86, seed: 2.2, top: 56, half: 40 },
  duskcat: { lantern: true, rig: 'quad', kind: 'cat', key: 'pet:duskcat', fur: '#33384a', belly: '#4f566a', stripes: '#262a38', muzzle: '#4f566a', eye: '#d9c48a', size: 0.88, build: 0.84, seed: 3.3, top: 56, half: 42 },
  stormhawk: { lantern: true, rig: 'hawk', key: 'pet:stormhawk', fur: '#5b6f7c', belly: '#d8d4c4', eye: '#f2c56b', size: 0.95, build: 0.9, seed: 4.4, top: 105, half: 36 },
};
export function lanternPetLook(petId) { return LANTERN_PETS[petId]; }

// ------------------------------------------------------------------ enemy looks (zones 1-2; style guide 2.4, 6)
// Families are drawn apart: zone 1 outlaws (umber leather, patched cloth, posts and knives), blight (straw, sackcloth,
// warding stone and grey rot), wild (hermits and beasts in warm fur); zone 2 reedfolk (fen green, reed straw, drowned
// timber), witchkin (water and dusk, veils and bottles), fenbeasts (murk, peat, pale hounds). An elite or rare is 1.3x with
// one oversized feature and the heavier edge; a dungeon boss 1.45x. Every name and shape is original.
const Z1 = { cloth: '#6b5236', cloth2: '#8a6a44', skin: '#b8916a', wood: '#5a3f28', fur: '#8a7258', straw: '#d9b45a', sack: '#cdb98e', stone: '#8e8a7c', moss: '#6f8a4e' };
const Z2 = { cloth: '#3f5a4c', cloth2: '#5d7a5a', skin: '#8a9a7a', wood: '#3d3226', fur: '#4f5a46', reed: '#b8a46a', water: '#4f8a8b', dusk: '#2f4a52' };
const BRUTE = { hitK: 1.7, prop: { w: 1.32, h: 1.08, head: 0.92, arm: 1.18, leg: 0.92, crouch: 0.06, lean: 0.14, stoop: 0.22, neck: 0.3, neckOut: 1.5 }, face: 'brute', moves: 'heavy', gripN: 'fist', gripF: 'fist', elbowF: 1,
  stance: { n: [12, -2], na: 0.6, nw: Math.PI * 0.62, f: [6, 1], fa: 0.3, fn: 7, ff: -7 }, half: 50 };
const SKULK = { prop: { w: 0.94, crouch: 0.14, lean: 0.2, stoop: 0.06 }, moves: 'blades', gripN: 'fist', gripF: 'fist', stance: { n: [13, -12], na: 1.1, nw: 2.1, f: [5, -5], fa: 0.6, fw: 0.4, fn: 8, ff: -8 } };
const CASTER = { prop: { w: 0.96, crouch: 0.03, lean: 0.06, stoop: 0.1 }, moves: 'claws', gripN: 'claw', gripF: 'claw', stance: { n: [10, -8], na: 0.9, f: [6, -6], fa: 0.8, fn: 5, ff: -4 } };
const GUARD = { hitK: 1.3, prop: { w: 1.1, h: 1.02, crouch: 0.05, lean: 0.06 }, moves: 'onehand', gripN: 'fist', gripF: 'fist', stance: { n: [6, -6], na: 0.4, nw: Math.PI * 0.82, f: [12, -12], fa: 1.2, fn: 6, ff: -6 } };
const MENDER = { prop: { w: 0.96, crouch: 0.03, lean: 0.06, stoop: 0.12 }, moves: 'staffM', gripN: 'fist', gripF: 'relaxed', stance: { n: [11, -14], na: 1.0, nw: Math.PI * 0.97, f: [2, 2], fa: 0.1, fn: 5, ff: -4 } };
const robeLegs = (boot) => ({ kind: 'robe', boot, shoe: 'boot' });
const RANK = { elite: 1.3, rare: 1.3, dboss: 1.45 };
/** A foe's look from an archetype template and its own parts, scaled by its rank. */
function foe(tpl, o, rank = 'normal') {
  const k = o.big || RANK[rank] || 1;
  return human({ ...tpl, ...o, prop: { ...(tpl.prop || {}), ...(o.prop || {}) }, stance: { ...(tpl.stance || {}), ...(o.stance || {}) }, size: k, build: (o.build || tpl.build || 1), top: o.top || tpl.top || 112 });
}
/** The named zone 1-2 humanoids, by a word of their name. */
const FOES = {
  // ---- zone 1, outlaws
  'hedge ogre': (r) => foe(BRUTE, { key: 'z1:hedge-ogre', skin: '#b8916a', hair: '#4a3626', tusk: '#ece2c8', seed: 1.3, top: 124,
    prop: { w: 1.5, h: 1.14, arm: 1.32, stoop: 0.34, lean: 0.18, head: 0.86, crouch: 0.1 },
    torso: { col: '#b8916a', belly: 1, strap: { col: '#5a3f28', from: -6, to: 8, w: 3 }, belt: { col: '#3d2c20' }, skirt: { col: '#6b5236', len: 16 } },
    arms: { sleeve: '#b8916a', fore: '#b8916a', bracer: '#5a3f28', handZ: 1.3 }, legs: { col: '#6b5236', boot: '#3d2c20', shaft: 0.7, thick: 1.15, foot: 1.2 },
    near: { kind: 'post', wood: '#6b4a2e', up: 40, down: 6, w: 4.2, stub: true }, build: 1.25 }, r),
  'gorrak': (r) => foe(BRUTE, { key: 'z1:gorrak', skin: '#a88460', hair: '#3d2c20', tusk: '#ece2c8', seed: 2.4, top: 120, moves: 'heavy',
    prop: { w: 1.45, arm: 1.28 }, hat: { kind: 'cap', col: '#8a6a44' },
    torso: { col: '#a88460', strap: { col: '#3d2c20', from: -6, to: 8, w: 3.4, buckle: '#d9a441' }, belt: { col: '#3d2c20', buckle: '#9a6a2e' }, skirt: { col: '#8a6a44', len: 17 } },
    arms: { sleeve: '#a88460', fore: '#a88460', bracer: '#56504a', handZ: 1.9 }, legs: { col: '#6b5236', boot: '#3d2c20', shaft: 0.7, thick: 1.2, foot: 1.25 },
    gear: [{ kind: 'chain', col: '#d9b45a', medal: '#9a6a2e' }], near: null, stance: { n: [14, -6], f: [8, -2] }, build: 1.35 }, r),
  'cutpurse': (r) => foe(SKULK, { key: 'z1:cutpurse', skin: '#c99a74', hair: '#3d2c20', stubble: true, seed: 3.1, top: 100,
    prop: { crouch: 0.24, lean: 0.36, stoop: 0.14, w: 0.9, neck: 0.15 }, stance: { n: [16, -4], f: [10, 0], fn: 10, ff: -10 },
    hat: { kind: 'hood', col: '#5d6a3a', rim: '#6f7a46', peak: 'point' },
    torso: { col: '#6b5236', vest: { col: '#8a6a44' }, belt: { col: '#3d2c20', buckle: '#a9a596', pouch: '#8a6a44' }, skirt: { col: '#6b5236', len: 12, split: true } },
    arms: { sleeve: '#6b5236', glove: '#3d2c20' }, legs: { col: '#54432e', boot: '#3d2c20', wrap: '#8a7258', shaft: 0.6 },
    cloak: { col: '#5d6a3a', len: 0.44, rag: 6 }, near: { kind: 'dagger', steel: '#b8b29e', guard: '#5a3f28', grip: '#3d2c20', len: 14 }, far: null, gripF: 'relaxed' }, r),
  'hobb': (r) => foe(SKULK, { key: 'z1:hobb', skin: '#c99a74', hair: '#8a8478', beard: null, stubble: true, seed: 0.8, moves: 'pole',
    prop: { crouch: 0.08, lean: 0.1 }, hat: { kind: 'cap', col: '#3d4a3a', badge: '#d9a441', feather: '#d8d4c4' },
    torso: { col: '#4c5a3c', vest: { col: '#6b5236', lace: '#d9a441' }, belt: { col: '#3d2c20', buckle: '#d9a441', pouch: '#e8dcc0' }, skirt: { col: '#4c5a3c', len: 16, split: true, trim: '#d9a441' } },
    arms: { sleeve: '#4c5a3c', cuff: '#d9a441', glove: '#5a3f28' }, legs: { col: '#54432e', boot: '#3d2c20', cuff: '#6b5236', shaft: 0.45 },
    gear: [{ kind: 'chain', col: '#a9a596' }], near: { kind: 'hook', wood: '#5a3f28', up: 62, down: 26, r: 1.3 }, far: null, gripF: 'fist',
    stance: { n: [8, -10], nw: Math.PI * 0.9, f: [14, -18], fa: 1.2, fn: 6, ff: -5 } }, r),
  'deserter': (r) => foe(SKULK, { key: 'z1:deserter', skin: '#c49670', hair: '#4a3626', stubble: true, seed: 4.6,
    prop: { crouch: 0.06, lean: 0.06, stoop: 0, w: 1.16, h: 1.04 }, stance: { n: [10, -10], f: [8, -6], fn: 6, ff: -7 },
    hat: { kind: 'helm', col: '#7a7468', rust: '#8a5f3c' },
    torso: { col: '#7a7468', vest: { col: '#d9b45a' }, belt: { col: '#3d2c20', buckle: '#a9a596' }, skirt: { col: '#8a8478', len: 16, mail: true } },
    gear: [{ kind: 'pauldron', layer: 'top', col: '#8a8478' }],
    arms: { sleeve: '#8a7a5a', glove: '#3d2c20' }, legs: { col: '#54432e', boot: '#3d2c20', shaft: 0.5 },
    near: { kind: 'dagger', steel: '#a9a596', guard: '#56504a', grip: '#3d2c20', len: 15 }, far: { kind: 'dagger', steel: '#a9a596', guard: '#56504a', grip: '#3d2c20', len: 13 } }, r),
  // ---- zone 1, blight
  'scarecrow': (r) => foe(CASTER, { key: 'z1:scarecrow', face: 'sack', sack: '#cdb98e', straw: '#d9b45a', skin: '#cdb98e', seed: 2.2, top: 116,
    prop: { w: 0.9, lean: 0.04, stoop: 0.05, h: 1.04 }, hat: { kind: 'straw', col: '#c9a85a', band: '#6b4a2e' },
    torso: { kind: 'robe', col: '#5e4a34', over: '#7a6446', belt: { col: '#d9b45a' } }, arms: { sleeve: '#5e4a34', glove: '#d9b45a' }, legs: robeLegs('#5a3f28'),
    gear: [{ kind: 'spores', col: '#c9c46a' }], glow: '#c9c46a' }, r),
  'marrow': (r) => foe(CASTER, { key: 'z1:marrow', face: 'gaunt', skin: '#b89c80', hair: '#c9c4b4', brow: '#8a8478', beard: null, seed: 3.8, top: 126, moves: 'staffM',
    prop: { h: 1.08, w: 0.86, stoop: 0.24, lean: 0.08, neck: 0.25, head: 0.95 }, hat: { kind: 'straw', col: '#b89a52', band: '#3d2c20' },
    torso: { kind: 'robe', col: '#4a3c2c', over: '#8a7a5a', trim: '#cdb98e', belt: { col: '#d9b45a' } }, arms: { sleeve: '#4a3c2c', glove: '#b89c80' }, legs: robeLegs('#2b2118'),
    near: { kind: 'effigy', wood: '#5a3f28', up: 64, down: 30, straw: '#d9b45a', sack: '#cdb98e' }, gripF: 'claw', stance: { n: [10, -16], nw: Math.PI * 0.97, f: [10, -8], fa: 0.9 } }, r),
  'stonewall': (r) => foe(GUARD, { key: 'z1:sentinel', face: 'stone', skin: '#8e8a7c', moss: '#6f8a4e', seed: 1.9, moves: 'onehand',
    prop: { w: 1.3, head: 1.05, crouch: 0.04, lean: 0.02, arm: 1.05 }, torso: { col: '#8e8a7c', belt: { col: '#6f8a4e' } },
    arms: { sleeve: '#7f7b6e', glove: '#8e8a7c', handZ: 1.4 }, legs: { col: '#7f7b6e', boot: '#6e6a5e', shaft: 0.8, thick: 1.3, foot: 1.2 },
    near: { kind: 'club', wood: '#7f7b6e', up: 22, down: 2 }, far: { kind: 'shield', col: '#8e8a7c', rim: '#6e6a5e', boss: '#6f8a4e', r: 11 } }, r),
  'mildew': (r) => foe(GUARD, { key: 'z1:mildew', face: 'stone', skin: '#8a8a80', moss: '#9a9a8a', rot: '#b8b8a8', seed: 2.7, moves: 'heavy',
    prop: { w: 1.45, head: 1.0, crouch: 0.05, lean: 0.08, arm: 1.12 }, torso: { col: '#7f7f74', belt: { col: '#9a9a8a' } },
    arms: { sleeve: '#76766c', glove: '#8a8a80', handZ: 2.0 }, legs: { col: '#76766c', boot: '#66665c', shaft: 0.8, thick: 1.35, foot: 1.3 },
    gear: [{ kind: 'spores', col: '#c9c4b4' }, { kind: 'mortar', col: '#9a9a8a', brick: '#8e8a7c' }], near: null, stance: { n: [14, -6], f: [8, -2] } }, r),
  'rust-shackled': (r) => foe(GUARD, { key: 'z1:rust-guard', face: 'gaunt', skin: '#9a9a86', hair: '#56504a', seed: 0.4,
    prop: { w: 0.84, h: 1.06, lean: -0.06, stoop: 0.12, neck: 0.3, headTilt: 0.2, crouch: 0.02 },
    hat: { kind: 'helm', col: '#7a6a56', rust: '#8a5f3c' }, torso: { col: '#5a5246', vest: { col: '#7a6a56' }, belt: { col: '#3d2c20', buckle: '#8a5f3c' }, skirt: { col: '#4a4238', len: 14 } },
    arms: { sleeve: '#5a5246', glove: '#9a9a86' }, legs: { col: '#4a4238', boot: '#3d2c20', shaft: 0.5 },
    gear: [{ kind: 'keys', col: '#9a6a2e' }, { kind: 'shackle', col: '#7a5a3c' }], near: { kind: 'mace', wood: '#5a3f28', steel: '#7a6a56', up: 24 }, far: { kind: 'shield', col: '#6b5236', rim: '#7a5a3c', boss: '#8a5f3c', boards: true, spots: '#8a5f3c' } }, r),
  'candle': (r) => foe(CASTER, { key: 'z1:candle', skin: '#c9a888', hair: '#3d2c20', seed: 1.6, moves: 'claws', top: 126,
    prop: { h: 1.04, stoop: 0.18, lean: 0.1, w: 0.9 }, stance: { n: [12, -20], na: 1.3, f: [10, -16], fa: 1.2 },
    hat: { kind: 'hood', col: '#8a7a5a', rim: '#a8946a', peak: 'tall' }, torso: { kind: 'robe', flare: 1.7, col: '#7a6a4c', over: '#9a8a64', belt: { col: '#3d2c20' } },
    arms: { sleeve: '#7a6a4c', bell: '#7a6a4c' }, legs: robeLegs('#2b2118'), near: { kind: 'candle', wood: '#5a3f28', up: 6, down: 2, r: 1.0, wax: '#e8dcc0' }, gripN: 'fist' }, r),
  'belk': (r) => foe(BRUTE, { key: 'z1:belk', face: 'gaunt', skin: '#a8a08a', hair: '#56504a', beard: null, seed: 5.5, top: 128,
    prop: { w: 1.4, h: 1.1, head: 0.98, stoop: 0.18, lean: 0.1, neck: 0.2 }, hat: { kind: 'tall', col: '#2f2a26', band: '#6b5236', buckle: '#d9a441' },
    torso: { col: '#4a3a30', belly: 0.8, vest: { col: '#6b4a2e', lace: '#d9a441' }, belt: { col: '#2b2118', buckle: '#d9a441', pouch: '#5a3f28' }, skirt: { col: '#4a3a30', len: 24, split: true, trim: '#9a6a2e' } },
    arms: { sleeve: '#4a3a30', cuff: '#9a6a2e', glove: '#a8a08a', handZ: 1.3 }, legs: { col: '#3d3226', boot: '#2b2118', shaft: 0.55, thick: 1.15, foot: 1.2 },
    gear: [{ kind: 'chain', col: '#d9a441', medal: '#d9a441' }, { kind: 'mortar', col: '#a8a090', brick: '#8a5f3c', layer: 'front' }],
    near: { kind: 'box', wood: '#5a3f28', col: '#5a3f28', iron: '#56504a', lock: '#d9a441', up: 40, down: 4 } }, r),
  // ---- zone 1, wild
  'herbalist': (r) => foe(MENDER, { key: 'z1:herbalist', skin: '#c99a74', hair: '#6b5a48', seed: 2.9, face: 'crone',
    prop: { stoop: 0.26, lean: 0.1, h: 0.94, w: 1.02 },
    hat: { kind: 'hood', col: '#5d6a3a', rim: '#8a9a5b', peak: null }, torso: { kind: 'robe', col: '#6b5236', over: '#8a9a5b', belt: { col: '#3d2c20', pouch: '#8a6a44' } },
    arms: { sleeve: '#6b5236', bell: '#6b5236' }, legs: robeLegs('#3d2c20'), mantle: { col: '#5d6a3a', len: 20 },
    near: { kind: 'staff', plain: true, wood: '#5a3f28', up: 52, down: 42, orb: '#c9c46a' } }, r),
  'thistlewick': (r) => foe(MENDER, { key: 'z1:thistlewick', face: 'crone', skin: '#c4a284', hair: '#c9c4b4', seed: 4.1, top: 124,
    prop: { stoop: 0.3, lean: 0.12, neck: 0.25, h: 0.96 }, hat: { kind: 'bonnet', col: '#4a5a36', bulb: '#6f8a4e', flower: '#c9c4d8' },
    torso: { kind: 'robe', col: '#3f4a30', over: '#5d6a3a', trim: '#c9c4d8', belt: { col: '#6b5236' } }, arms: { sleeve: '#3f4a30', bell: '#3f4a30' }, legs: robeLegs('#2b2118'),
    near: { kind: 'thistle', wood: '#4a5a36', up: 58, down: 36, r: 1.8, flower: '#c9c4d8', leaf: '#5d7a5a' } }, r),
  // ---- zone 2, reedfolk
  'reed stalker': (r) => foe(SKULK, { key: 'z2:reed-stalker', skin: '#8a9a7a', hair: '#3d4a36', seed: 1.4, prop: { h: 1.12, w: 0.8, leg: 1.12, crouch: 0.26, lean: 0.4, stoop: 0.1 },
    hat: { kind: 'hood', col: '#b8a46a', rim: '#d0bc80', peak: 'long' }, torso: { col: '#3f5a4c', straps: [{ col: '#b8a46a', from: -5, to: 8, w: 1.6 }], belt: { col: '#3d3226' }, skirt: { col: '#b8a46a', len: 16, split: true } },
    arms: { sleeve: '#3f5a4c', wrap: '#b8a46a', glove: '#8a9a7a' }, legs: { col: '#3f5a4c', boot: '#3d3226', wrap: '#b8a46a', shaft: 0.6 }, cloak: { col: '#a8945a', len: 0.5, rag: 9 },
    near: { kind: 'dagger', steel: '#d8cfba', guard: '#3d3226', grip: '#3d3226', len: 16 }, far: null, gripF: 'claw' }, r),
  'skerrow': (r) => foe(SKULK, { key: 'z2:skerrow', skin: '#8a9a7a', hair: '#3d4a36', seed: 2.6, top: 150, moves: 'pole',
    prop: { h: 1.0, w: 0.82, leg: 1.5, crouch: 0.04, lean: 0.06 }, hat: { kind: 'hood', col: '#b8a46a', rim: '#d0bc80', peak: 'point' }, mask: { col: '#5d7a5a' },
    torso: { col: '#3f5a4c', belt: { col: '#3d3226' }, skirt: { col: '#b8a46a', len: 14, split: true } }, arms: { sleeve: '#3f5a4c', wrap: '#b8a46a', glove: '#8a9a7a' },
    legs: { col: '#5a4a32', boot: '#3d3226', wrap: '#b8a46a', shaft: 0.85, thick: 0.75, shoe: 'hoof' }, cloak: { col: '#a8945a', len: 0.45, rag: 9 },
    near: { kind: 'barb', wood: '#5a4a32', up: 66, down: 30, r: 1.3 }, gripF: 'fist', stance: { n: [6, -14], nw: Math.PI * 0.88, f: [14, -20], fa: 1.2, fn: 7, ff: -7 } }, r),
  'peat sentinel': (r) => foe(GUARD, { key: 'z2:peat', face: 'stone', skin: '#4a3a2c', moss: '#5d7a5a', seed: 3.3,
    prop: { w: 1.35, head: 1.05, arm: 1.05 }, torso: { col: '#4a3a2c', belt: { col: '#5d7a5a' } }, arms: { sleeve: '#3d3226', glove: '#4a3a2c', handZ: 1.4 },
    legs: { col: '#3d3226', boot: '#2f261e', shaft: 0.8, thick: 1.3, foot: 1.2 }, gear: [{ kind: 'weed', col: '#5d7a5a' }, { kind: 'drip' }],
    near: { kind: 'post', wood: '#3d3226', up: 34, down: 4, w: 3.4 }, far: { kind: 'shield', col: '#5a4a32', rim: '#3d3226', boss: '#56504a', boards: true, r: 12 } }, r),
  'bargh': (r) => foe(BRUTE, { key: 'z2:bargh', skin: '#7f8f70', hair: '#3d4a36', tusk: '#d8cfba', seed: 1.0, top: 126,
    hat: { kind: 'crown', col: '#9a6a2e', band: '#d9a441', verdigris: '#4f8a8b' },
    torso: { col: '#7f8f70', strap: { col: '#3d3226', from: -6, to: 8, w: 3.2 }, belt: { col: '#3d3226', buckle: '#9a6a2e' }, skirt: { col: '#2f4a4c', len: 18, split: true } },
    arms: { sleeve: '#7f8f70', fore: '#7f8f70', bracer: '#3d3226', handZ: 1.35 }, legs: { col: '#2f4a4c', boot: '#2f261e', shaft: 0.7, thick: 1.15, foot: 1.2 },
    cloak: { col: '#2f4a4c', len: 0.78, rest: 0.2, rag: 7, fold: true, flare: 13 }, gear: [{ kind: 'weed', col: '#5d7a5a' }, { kind: 'drip' }],
    near: { kind: 'post', wood: '#4a3a2c', up: 50, down: 6, w: 4.8, rope: '#a8945c', band: '#56504a' }, build: 1.3 }, r),
  // ---- zone 2, witchkin
  'bog witch': (r) => foe(CASTER, { key: 'z2:bog-witch', face: 'crone', skin: '#9aa88a', hair: '#3d4a36', seed: 2.0,
    prop: { stoop: 0.28, lean: 0.12, neck: 0.25 }, hat: { kind: 'hood', col: '#2f4a52', rim: '#4f6a7a', peak: 'point' },
    torso: { kind: 'robe', col: '#2f4a52', over: '#4f6a7a', belt: { col: '#3d3226', pouch: '#5a4a32' } }, arms: { sleeve: '#2f4a52', bell: '#2f4a52' }, legs: robeLegs('#2b2118'),
    gear: [{ kind: 'cauldron', layer: 'back', col: '#3d3a36', mist: '#9fc7b4' }] }, r),
  'fenmother': (r) => foe(MENDER, { key: 'z2:acolyte', skin: '#c4b49a', hair: '#3d4a36', seed: 3.5, top: 130, prop: { stoop: 0, lean: -0.02, h: 1.18, w: 0.86, leg: 1.08 },
    hat: { kind: 'veil', col: '#4f8a8b', shells: '#e8dcc0', circlet: '#d9a441' }, torso: { kind: 'robe', flare: 1.45, col: '#2f4a52', over: '#4f8a8b', trim: '#e8dcc0', belt: { col: '#b8a46a' } },
    arms: { sleeve: '#4f8a8b', bell: '#4f8a8b', cuff: '#e8dcc0' }, legs: robeLegs('#2b2118'),
    near: { kind: 'lamp', wood: '#3d3226', up: 54, down: 40, r: 1.5, glow: '#9fc7b4', glass: '#9fc7b4' } }, r),
  'sisel': (r) => foe(CASTER, { key: 'z2:sisel', skin: '#c8c0ae', hair: '#d8d4c4', hairBack: true, seed: 4.2, top: 122, moves: 'claws',
    prop: { h: 1.06, w: 0.88, stoop: 0.04 }, hat: { kind: 'veil', col: '#8a9a94', circlet: '#4f8a8b' },
    torso: { kind: 'robe', col: '#27313b', over: '#8a9a94', trim: '#d8d4c4', belt: { col: '#4f8a8b' } }, arms: { sleeve: '#8a9a94', bell: '#8a9a94' }, legs: robeLegs('#27313b'),
    cloak: { col: '#a8b4ae', len: 0.92, rest: 0.18, rag: 11, flare: 16, fold: true },
    near: { kind: 'needle', wood: '#c9c4b4', up: 16, down: 1, r: 0.6, thread: '#d8d4c4' }, gripN: 'fist' }, r),
  'wrenna': (r) => foe(MENDER, { key: 'z2:wrenna', face: 'crone', skin: '#b8a88e', hair: '#d8d4c4', seed: 1.7, top: 124,
    prop: { stoop: 0.32, lean: 0.12, neck: 0.25, h: 0.96 }, hat: { kind: 'hood', col: '#3f5a4c', rim: '#5d7a5a', peak: 'long' },
    torso: { kind: 'robe', col: '#2f3a36', over: '#3f5a4c', belt: { col: '#5a4a32' } }, arms: { sleeve: '#2f3a36', bell: '#2f3a36' }, legs: robeLegs('#2b2118'),
    gear: [{ kind: 'bottles', cols: ['#9fc7b4', '#d9b45a', '#c9c46a', '#4f8a8b'] }],
    near: { kind: 'bottle', wood: '#3d3226', up: 62, down: 36, r: 1.7, glow: '#d9b45a', glass: '#d9b45a' } }, r),
  'tidecaller': (r) => foe(CASTER, { key: 'z2:tidecaller', skin: '#a8b49a', hair: '#2f3a36', seed: 2.3, top: 120,
    prop: { h: 1.04, lean: -0.04, stoop: 0 }, stance: { n: [8, -40], na: Math.PI * 0.85, f: [14, -38], fa: Math.PI * 0.8 },
    hat: { kind: 'veil', col: '#2f4a52', shells: '#d8cfba' }, torso: { kind: 'robe', flare: 1.3, col: '#27313b', over: '#2f4a52', trim: '#4f8a8b', belt: { col: '#4f8a8b' } },
    arms: { sleeve: '#2f4a52', bell: '#2f4a52' }, legs: robeLegs('#27313b'), gear: [{ kind: 'drip' }] }, r),
  // ---- zone 2, fenbeast brute; the locks
  'mire brute': (r) => foe(BRUTE, { key: 'z2:mire-brute', skin: '#5d6a4a', hair: '#3d4a36', tusk: '#c8c0a0', seed: 3.0, top: 118,
    prop: { w: 1.6, h: 1.05, arm: 1.42, stoop: 0.4, lean: 0.22, head: 0.82, neck: 0.5, neckOut: 3, leg: 0.86 },
    torso: { col: '#5d6a4a', belly: 0.6, strap: { col: '#3d3226', from: -6, to: 8, w: 3 }, belt: { col: '#3d3226' }, skirt: { col: '#4a3a2c', len: 14 } },
    arms: { sleeve: '#5d6a4a', fore: '#4a3a2c', handZ: 1.8 }, legs: { col: '#4a3a2c', boot: '#3d3226', shaft: 0.75, thick: 1.2, foot: 1.3 },
    gear: [{ kind: 'weed', col: '#5d7a5a', layer: 'back' }, { kind: 'drip' }], near: null, stance: { n: [14, -6], f: [8, -2] }, build: 1.3 }, r),
  'drowned sentry': (r) => foe(GUARD, { key: 'z2:sentry', face: 'gaunt', skin: '#8a9a8a', hair: '#3d4a36', seed: 4.4,
    prop: { stoop: 0.3, lean: 0.12, neck: 0.35, headTilt: 0.35, w: 1.12, arm: 1.08 }, gear: [{ kind: 'pauldron', layer: 'top', col: '#56605a' }, { kind: 'weed', col: '#5d7a5a' }, { kind: 'drip' }],
    hat: { kind: 'helm', col: '#56605a', rust: '#4f8a8b', crest: '#5d7a5a' }, torso: { col: '#3f5a4c', vest: { col: '#56605a' }, belt: { col: '#3d3226' }, skirt: { col: '#3f5a4c', len: 14 } },
    arms: { sleeve: '#3f5a4c', glove: '#8a9a8a' }, legs: { col: '#3d3226', boot: '#2f261e', shaft: 0.5 },
    near: { kind: 'sword', steel: '#8a9a94', guard: '#56504a', up: 28, rust: '#4f8a8b' }, far: { kind: 'shield', col: '#56605a', rim: '#3d4a44', boss: '#4f8a8b', spots: '#d8cfba' } }, r),
  'sluice': (r) => foe(SKULK, { key: 'z2:sluice', skin: '#a8a088', hair: '#2f3a36', stubble: true, seed: 0.9,
    prop: { crouch: 0.2, lean: 0.22, w: 1.06 }, stance: { n: [15, -8], f: [9, -2], fn: 12, ff: -11 },
    hat: { kind: 'cap', col: '#3d4a44' }, torso: { col: '#56605a', vest: { col: '#4a3a2c' }, belt: { col: '#2f261e', buckle: '#a9a596' }, skirt: { col: '#3d4a44', len: 26, split: true } },
    arms: { sleeve: '#56605a', glove: '#2f261e' }, legs: { col: '#3d4a44', boot: '#2f261e', shaft: 0.7 }, gear: [{ kind: 'drip' }],
    near: { kind: 'hook', wood: '#3d3226', up: 10, down: 3, r: 1.1, steel: '#a9a596' }, far: { kind: 'dagger', steel: '#a9a596', guard: '#3d3226', grip: '#2f261e', len: 12 } }, r),
  // A5 (draft for the owner): Gulmar the Lampdrinker, the demo's finale (content z2_gulmar): a fenbeast the size of a barge,
  // hunched low on short legs with long dragging arms, a broad flat head with a lamp-lit maw, the drowned lamps he drank on a
  // chain across his chest, their light in his gullet; weed and fen water on his hide. A5b: 1.75x, a hump with drowned lamps sunk in it, a lamp-post lure lit before his maw; his own silhouette
  'gulmar': (r) => foe(BRUTE, { key: 'z2:gulmar', face: 'maw', skin: '#4f5d45', hair: '#2f3a2c', tusk: '#d8cfba', seed: 6.1, top: 150, big: 1.75, moves: 'heavy',
    maw: { jaw: '#5d6b4f', glow: '#f2c56b', weed: '#5d7a5a' },
    prop: { w: 1.85, h: 1.0, head: 1.2, arm: 1.55, leg: 0.76, stoop: 0.5, lean: 0.28, neck: 0.6, neckOut: 3.6, crouch: 0.14 },
    torso: { col: '#4f5d45', belly: 1.7, strap: { col: '#3d3226', from: -7, to: 9, w: 3.4 }, belt: { col: '#2f261e' }, skirt: { col: '#2f3a32', len: 12, split: true } },
    arms: { sleeve: '#4f5d45', fore: '#4f5d45', bracer: '#2f3a2c', handZ: 2.2 }, legs: { col: '#3a4634', boot: '#2a3226', shaft: 0.8, thick: 1.45, foot: 1.5 },
    gear: [{ kind: 'lure', layer: 'back', col: '#3d3226' }, { kind: 'hump', layer: 'back', col: '#56504a', glass: '#33403a', weed: '#5d7a5a' }, { kind: 'weed', col: '#5d7a5a', layer: 'back' },
      { kind: 'gullet', col: '#f2c56b' }, { kind: 'lamps', col: '#56504a', glass: '#33403a' }, { kind: 'drip' }, { kind: 'lure', layer: 'top', glow: '#f2c56b', cage: '#3d3226', chain: '#56504a' }],
    near: null, stance: { n: [17, -4], f: [10, 0] }, build: 1.55 }, r),
  'mawgrim': (r) => foe(BRUTE, { key: 'z2:mawgrim', skin: '#7a8670', hair: '#2f3a36', tusk: '#d8cfba', seed: 2.2, top: 124,
    prop: { w: 1.6, h: 1.05, head: 0.95, stoop: 0.2 }, hat: { kind: 'cap', col: '#3d4a44', badge: '#4f8a8b' },
    torso: { col: '#7a8670', belly: 1.3, strap: { col: '#56504a', from: -7, to: 9, w: 3.6, buckle: '#4f8a8b' }, belt: { col: '#3d3226', buckle: '#56504a' }, skirt: { col: '#3d4a44', len: 18, split: true } },
    arms: { sleeve: '#7a8670', fore: '#7a8670', bracer: '#56504a', handZ: 1.4 }, legs: { col: '#3d4a44', boot: '#2f261e', shaft: 0.7, thick: 1.25, foot: 1.3 },
    gear: [{ kind: 'keys', col: '#56504a' }, { kind: 'chain', col: '#56504a' }, { kind: 'drip' }],
    near: { kind: 'crank', wood: '#56504a', iron: '#56504a', up: 30, down: 6, r: 1.8, verdigris: '#4f8a8b' }, build: 1.45 }, r),
};
/** A foe's look under Lantern: a named zone 1-2 figure, else its archetype in its zone's paint (zones 3-6 are stage A8). */
export function lanternFoeLook(arch, theme, rank = 'normal', name = '') {
  const n = name.toLowerCase(); const r = rank === 'boss' ? 'dboss' : rank;
  for (const [k, fn] of Object.entries(FOES)) if (n.includes(k)) return fn(r);
  const P = { farmland: Z1, wetlands: Z2 }[theme] || { cloth: '#5a6a7a', cloth2: '#7a8a96', skin: '#a58a78', wood: '#4a3a2c' };
  const tpl = { brute: BRUTE, skulker: SKULK, caster: CASTER, guardian: GUARD, mender: MENDER }[arch] || GUARD;
  return foe(tpl, { key: `arch:${arch}:${theme}`, skin: P.skin, hair: '#3d2c20',
    hat: arch === 'guardian' ? { kind: 'helm', col: '#7a7468' } : arch === 'brute' ? null : { kind: 'hood', col: P.cloth, rim: P.cloth2, peak: 'point' },
    torso: arch === 'caster' || arch === 'mender' ? { kind: 'robe', col: P.cloth, over: P.cloth2, belt: { col: '#3d2c20' } } : { col: arch === 'brute' ? P.skin : P.cloth, vest: arch === 'brute' ? null : { col: P.cloth2 }, belt: { col: '#3d2c20' }, skirt: { col: P.cloth, len: 14 } },
    arms: arch === 'caster' || arch === 'mender' ? { sleeve: P.cloth, bell: P.cloth } : { sleeve: arch === 'brute' ? P.skin : P.cloth, glove: '#3d2c20', handZ: arch === 'brute' ? 1.3 : 1 },
    legs: arch === 'caster' || arch === 'mender' ? robeLegs('#2b2118') : { col: '#4a3a2c', boot: '#2b2118', shaft: 0.5 },
    near: arch === 'brute' ? { kind: 'club', wood: P.wood || '#4a3a2c', up: 30 } : arch === 'skulker' ? { kind: 'dagger', steel: '#a9a596', guard: '#56504a', grip: '#3d2c20', len: 14 } : arch === 'guardian' ? { kind: 'sword', up: 28 } : arch === 'mender' ? { kind: 'staff', plain: true, wood: '#5a3f28', up: 50, down: 40, orb: '#f2c56b' } : null,
    far: arch === 'guardian' ? { kind: 'shield', col: P.cloth2, boards: true } : null }, r);
}
/** The beasts of zones 1-2 under Lantern, by a word of their name; others by kind in their zone's fur. */
export function lanternBeastLook(theme, name = '', rank = 'normal') {
  const n = name.toLowerCase(); const k = RANK[rank] || 1;
  const q = (o) => ({ lantern: true, rig: 'quad', eye: '#f2c56b', seed: n.length * 0.37, ...o, size: (o.size || 1) * k, build: (o.build || 1) * k, top: (o.top || 64) * k * (o.size || 1), half: 44 });
  // A4 (A3 issue: the swarm sank into the cellar floor, both near grey 48 of 255): dusty grey-brown rats lighter than the
  // floor, a size larger, pale ears and tails, so the heap reads as rats in greyscale (R6)
  if (/rat|swarm/.test(n)) return { lantern: true, rig: 'swarm', key: 'z1:rats', kind: 'rat', fur: '#857464', belly: '#ab9880', tailCol: '#c4a08e', eye: '#d9a441', size: k * 1.18, build: 1.4 * k, top: 46 * k, half: 58 };
  if (/eel/.test(n)) return { lantern: true, rig: 'eel', key: 'z2:eel', fur: '#3d4a3e', belly: '#8a9a7a', fin: '#2f3a32', spot: '#5d7a5a', eye: '#d9c48a', size: 1.0 * k, build: 1.2 * k, top: 108 * k, half: 60 };
  if (/crab|crawler/.test(n)) return { lantern: true, rig: 'crab', key: 'z2:crab', fur: '#c9c0a8', claw: '#d8cfba', spot: '#8a8478', size: 1.0 * k, build: 1.2 * k, top: 52 * k, half: 50 };
  if (/lurker|toad|frog/.test(n)) return q({ kind: 'toad', key: 'z2:lurker', fur: '#4f5a46', belly: '#a8a888', stripes: '#3d4a36', eye: '#d9c48a', size: 1.05, top: 46 });
  if (/hound|mist/.test(n)) return q({ kind: 'wolf', key: 'z2:hound', fur: '#b8b8ae', belly: '#d8d4c4', muzzle: '#d8d4c4', ruff: '#c9c4b4', legZ: 1.15, size: 0.95, top: 70 });
  if (/boar|hog/.test(n)) return q({ kind: 'boar', key: 'z1:boar', fur: '#6b4a2e', belly: '#9a7a56', mane: '#3d2c20', size: 1.0, top: 58 });
  if (/wolf/.test(n)) return q({ kind: 'wolf', key: 'z1:wolf', fur: '#8a857a', belly: '#d8cfba', ruff: '#b9b2a2', muzzle: '#c9c0aa', size: 0.92 });
  const fur = { farmland: Z1.fur, wetlands: Z2.fur }[theme] || '#6a6a6a';
  if (/cat|lynx|stalker|panther|prowler|mane/.test(n)) return q({ kind: 'cat', fur, belly: mix(fur, '#f1e3c0', 0.3), size: 0.95 });
  if (/bear|ursine/.test(n)) return q({ kind: 'boar', fur, belly: mix(fur, '#f1e3c0', 0.3), size: 1.3, top: 70 });
  return q({ kind: 'wolf', fur, belly: mix(fur, '#f1e3c0', 0.3), ruff: mix(fur, '#f1e3c0', 0.25), size: 0.92 });
}
/**
 * A5: the Mudlings (the adds Gulmar the Lampdrinker calls out of the fen, drawn from the zone's add pool): the same figure
 * coated in fen mud: every paint mixed toward mud, the eyes kept, mud dripping. Cached per look.
 */
const mudCache = new WeakMap();
export function mudLook(look) {
  if (!look) return look;
  let m = mudCache.get(look); if (m) return m;
  const MUD = '#4a3b2a';
  const walk = (o, k) => {
    if (typeof o === 'string') return /^#[0-9a-f]{6}$/i.test(o) && k !== 'eye' ? mix(o, MUD, 0.5) : o;
    if (Array.isArray(o)) return o.map((x) => walk(x, k));
    if (o && typeof o === 'object') { const r = {}; for (const [kk, v] of Object.entries(o)) r[kk] = walk(v, kk); return r; }
    return o;
  };
  m = walk(look, '');
  m.key = `${look.key || 'look'}:mud`;
  if (m.rig === 'human') m.gear = [...(m.gear || []), { kind: 'drip', col: '#5a4630' }, { kind: 'weed', col: '#4f5a46' }];
  mudCache.set(look, m);
  return m;
}
/** The demo's enemies by name and archetype (for the sweep and the line-up). */
const DEMO_FOES = [
  ['brute', 'farmland', 'normal', 'Hedge Ogre'], ['skulker', 'farmland', 'normal', 'Hedgerow Cutpurse'], ['caster', 'farmland', 'normal', 'Scarecrow Hexer'],
  ['guardian', 'farmland', 'normal', 'Stonewall Sentinel'], ['mender', 'farmland', 'normal', 'Bramble Herbalist'], ['beast', 'farmland', 'normal', 'Furrow Boar'], ['beast', 'farmland', 'normal', 'Barn Wolf'],
  ['brute', 'farmland', 'elite', 'Gorrak the Fieldbreaker'], ['caster', 'farmland', 'elite', 'Old Marrow the Hexer'], ['mender', 'farmland', 'rare', 'Mother Thistlewick'],
  ['skulker', 'farmland', 'rare', 'Hobb Tollwright'], ['guardian', 'farmland', 'rare', 'The Mildew Warden'],
  ['beast', 'farmland', 'trash', 'Cellar Rat Swarm'], ['skulker', 'farmland', 'trash', 'Harrow Deserter'], ['guardian', 'farmland', 'trash', 'Rust-Shackled Guard'], ['caster', 'farmland', 'trash', 'Candle Cultist'], ['brute', 'farmland', 'dboss', 'Warden Belk of Harrow'],
  ['brute', 'wetlands', 'normal', 'Mire Brute'], ['skulker', 'wetlands', 'normal', 'Reed Stalker'], ['caster', 'wetlands', 'normal', 'Bog Witch'], ['beast', 'wetlands', 'normal', 'Marsh Lurker'],
  ['guardian', 'wetlands', 'normal', 'Peat Sentinel'], ['mender', 'wetlands', 'normal', 'Fenmother Acolyte'], ['beast', 'wetlands', 'normal', 'Mistfang Hound'],
  ['brute', 'wetlands', 'elite', 'Bargh the Drowned King'], ['caster', 'wetlands', 'elite', 'Sisel Mistweaver'], ['beast', 'wetlands', 'rare', 'The Gloam Eel'],
  ['skulker', 'wetlands', 'rare', 'Skerrow Stiltwalker'], ['mender', 'wetlands', 'rare', 'Old Wrenna Marshlight'],
  ['beast', 'wetlands', 'trash', 'Weir Crawler'], ['guardian', 'wetlands', 'trash', 'Drowned Sentry'], ['skulker', 'wetlands', 'trash', 'Sluice Cutthroat'], ['caster', 'wetlands', 'trash', 'Tidecaller Adept'], ['brute', 'wetlands', 'dboss', 'Mawgrim of the Locks'],
  ['brute', 'wetlands', 'dboss', 'Gulmar the Lampdrinker'],
];

/**
 * The NPCs of the nodes: a farmer who gives the quest (in the fens an old fen guide), a pedlar with his pack (the vendor), an
 * old drillmaster (the trainer); R7-1: quest givers of the cloth (role 'cleric') and of the watch (role 'warden', looks.js giverRole).
 */
export function lanternNpcLook(theme, role) {
  const wet = theme === 'wetlands';
  if (role === 'merchant') return human({ key: 'npc:vendor', seed: 1.9, skin: '#c99a74', hair: '#6b5a48', stubble: true, build: 1.08, prop: { w: 1.08, stoop: 0.1, lean: 0.06 },
    hat: { kind: 'cap', col: wet ? '#3f5a4c' : '#6b5236', feather: '#d9a441' }, torso: { col: '#8a6a44', vest: { col: '#4c6a4a' }, belt: { col: '#3d2c20', buckle: '#d9a441', pouch: '#d9a441' }, skirt: { col: '#d8cfba', len: 18 } },
    arms: { sleeve: '#8a6a44', cuff: '#d8cfba' }, legs: { col: '#54432e', boot: '#3d2c20', shaft: 0.45 }, gear: [{ kind: 'pack', layer: 'back', col: '#6b4a2e', roll: '#4f8a8b', pot: '#56504a' }],
    stance: { n: [8, -12], na: 1.2, f: [2, 2], fn: 5, ff: -5 } });
  if (role === 'trainer') return human({ key: 'npc:trainer', seed: 3.4, skin: '#c4a084', hair: '#c9c4b4', brow: '#b8b2a2', beard: 'long', build: 1.0, top: 112,
    prop: { h: 1.03, lean: 0.0 }, torso: { kind: 'robe', col: '#27313b', over: '#3d4a56', trim: '#d9a441', hem: '#d9a441', belt: { col: '#d9a441' }, book: { col: '#6b4a2e', clasp: '#d9a441' } },
    arms: { sleeve: '#3d4a56', cuff: '#d9a441' }, legs: { kind: 'robe', boot: '#2b2118' }, mantle: { col: '#6b5236', len: 9, rim: '#d9a441' },
    near: { kind: 'staff', plain: true, wood: '#5e4128', up: 50, down: 44, orb: null }, moves: 'staffM', gripN: 'fist', stance: { n: [11, -14], na: 1.0, nw: Math.PI * 0.98, f: [2, 2], fn: 5, ff: -4 } });
  // R7-1 (blind round 7 returning player: every quest giver was the same straw-hat farmer, also the priestess and the harbour
  // warden; draft): a giver of the cloth (a priestess, a brother, an elder, a healer) is a cleric in a cream robe with a water-blue
  // stole and a book; a giver of the watch (a wardkeeper, a reeve, a captain, a harbour warden) is a warden in a steel cap with
  // an ochre crest, a padded coat and a spear. The fens' wardens wear water blue, the farmland's moss
  if (role === 'cleric') return human({ key: `npc:cleric${wet ? ':fens' : ''}`, seed: 4.6, skin: '#c99a74', hair: wet ? '#3d2c20' : '#8a6a44', hairBack: true, build: 0.96, top: 112,
    prop: { w: 0.94, lean: 0.0, stoop: 0.02, headTilt: 0.04 }, hat: { kind: 'veil', col: wet ? '#d8cfba' : '#e8dcc0', circlet: '#d9a441' },
    torso: { kind: 'robe', flare: 1.25, col: '#d8cfba', over: wet ? '#4f8a8b' : '#5d7a8a', trim: '#d9a441', belt: { col: '#6b5236' }, book: { col: '#6b4a2e', clasp: '#d9a441' } },
    arms: { sleeve: '#d8cfba', cuff: '#d9a441' }, legs: { kind: 'robe', boot: '#3d2c20' }, mantle: { col: wet ? '#4f8a8b' : '#5d7a8a', len: 10, rim: '#d9a441' },
    gripN: 'relaxed', stance: { n: [9, -12], na: 1.1, nw: 0.4, f: [3, 2], fn: 5, ff: -4 } });
  if (role === 'warden') return human({ key: `npc:warden${wet ? ':fens' : ''}`, seed: 5.2, skin: '#c4a084', hair: '#5a4130', stubble: true, build: 1.04,
    prop: { w: 1.04, lean: -0.01, stoop: 0, h: 1.02 }, hat: { kind: 'helm', col: '#8a8478', crest: '#d9a441' },
    torso: { col: wet ? '#2f4f63' : '#5f6e3e', vest: { col: wet ? '#4f8a8b' : '#8a9a5b' }, strap: { col: '#3d2c20', from: -5.5, to: 8.0, buckle: '#d9a441', w: 2.0 }, belt: { col: '#3d2c20', buckle: '#d9a441' }, skirt: { col: wet ? '#2f4f63' : '#5f6e3e', len: 16, split: true } },
    arms: { sleeve: wet ? '#2f4f63' : '#5f6e3e', bracer: '#6b4a2e' }, legs: { col: '#4a3d2c', boot: '#3d2c20', shaft: 0.6 },
    near: { kind: 'spear', wood: '#6b4a2e', up: 64, down: 30, r: 1.4, steel: '#b8b29e', tassel: wet ? '#4f8a8b' : '#d9a441' }, gripN: 'fist', moves: 'staffM',
    stance: { n: [10, -10], na: 0.9, nw: Math.PI * 0.97, f: [3, 2], fn: 5, ff: -4 } });
  // R7-1 item 7 (blind round 7 skipper: the Greywater Fens quest giver looked the same as Amberfold's; draft): the fens' own
  // giver, an old fen guide: an oilskin rain hat, grey hair to the shoulders, a long water-green coat, an oilskin cape,
  // tall wading boots, a wicker creel on the back and a small lit lantern in the hand. Friendly paints only (no red, no violet)
  if (role === 'giver' && wet) return human({ key: 'npc:giver:fens', seed: 2.3, skin: '#c4a084', hair: '#b8b2a2', brow: '#a8a292', hairBack: true, build: 0.98,
    prop: { w: 0.98, stoop: 0.12, lean: 0.05, h: 0.98 },
    hat: { kind: 'oilskin', col: '#8f7d45', band: '#3d3226' },
    mantle: { col: '#8a7642', len: 8, rim: '#a8945a' },
    torso: { col: '#40696a', belt: { col: '#3d2c20', buckle: '#a9a596', pouch: '#6b4a2e' }, skirt: { col: '#3a5f60', len: 27, split: true } },
    arms: { sleeve: '#40696a', cuff: '#d8cfba' }, legs: { col: '#4a3d2c', boot: '#2f261e', shaft: 0.95 },
    gear: [{ kind: 'creel', layer: 'back', col: '#8a6a44', tie: '#3d3226' }],
    near: { kind: 'handlamp', iron: '#56504a', glow: '#f2c56b', glass: '#f6dc9a' }, gripN: 'fist', stance: { n: [8, -6], na: 0.5, nw: 0.15, f: [3, 2], fn: 5, ff: -5 } });
  return human({ key: 'npc:giver', seed: 0.6, skin: '#c99a74', hair: '#8a6a44', stubble: true, build: 1.0, prop: { w: 1.02, lean: 0.02 },
    hat: { kind: 'straw', col: '#d9b45a', band: wet ? '#3f5a4c' : '#6b4a2e' }, torso: { col: wet ? '#5d7a5a' : '#8a9a5b', vest: { col: '#6b5236' }, belt: { col: '#3d2c20', buckle: '#a9a596' }, skirt: { col: '#d8cfba', len: 12 } },
    arms: { sleeve: '#d8cfba', cuff: wet ? '#5d7a5a' : '#8a9a5b' }, legs: { col: '#54432e', boot: '#3d2c20', shaft: 0.5 },
    near: { kind: 'scroll', paper: '#e8dcc0', seal: '#9a6a2e' }, gripN: 'fist', stance: { n: [10, -14], na: 1.4, nw: Math.PI * 0.55, f: [3, 2], fn: 5, ff: -5 } });
}

// ================================================================== entry points
/**
 * Draw one Lantern actor, feet at (x, y), s px per actor unit. anim: { t (s), walk (0/1), phase (gait), act: { kind:
 * melee, smash, cast, shoot, hit, cheer, item; p: 0..1 }, dead (0..1 of the fall), flip (faces left), light (scene.js
 * keyLight), flatPaint (one fill per shape), calm (reduced motion: cloth and recoil at 30-40 %) }.
 */
export function drawFigure(ctx, x, y, s, look, anim) {
  if (!look) return;
  if (look.rig === 'human') drawHuman(ctx, x, y, s, look, anim);
  else if (look.rig === 'quad') drawQuad(ctx, x, y, s, look, anim);
  else if (look.rig === 'hawk') drawHawkF(ctx, x, y, s, look, anim);
  else if (look.rig === 'swarm') drawSwarm(ctx, x, y, s, look, anim);
  else if (look.rig === 'eel') drawEel(ctx, x, y, s, look, anim);
  else if (look.rig === 'crab') drawCrab(ctx, x, y, s, look, anim);
}

/**
 * A portrait for the unit frames: the figure's head and shoulders in its three-quarter view, framed on the face (not the
 * whole rig cropped), lit from the right on a warm dusk ground (style guide 6). look.portrait: { y (the head's height in
 * the frame, 0..1), k (the head's size) } to frame a hat or a big jaw.
 */
export function drawFigurePortrait(ctx, size, look, extra = {}) {
  const bg = ctx.createRadialGradient(size * 0.62, size * 0.3, size * 0.05, size * 0.5, size * 0.5, size * 0.8);
  bg.addColorStop(0, '#6e5a3e'); bg.addColorStop(0.55, '#3d2c20'); bg.addColorStop(1, '#1c1510');
  ctx.save(); ctx.fillStyle = bg; ctx.fillRect(0, 0, size, size);
  const fr = look.portrait || {};
  const anim = { t: 1.3, light: DEFAULT_KEY };
  if (look.rig === 'human') {
    const P = humanPose(look, anim); const z = look.size || 1;
    const s = (size * (fr.k || 0.205)) / (9.2 * look.prop.head) / z; // the head's radius is about a fifth of the frame
    const x = size * (fr.x || 0.47) - P.head[0] * s * z; const y = size * (fr.y || 0.44) - P.head[1] * s * z;
    drawHuman(ctx, x, y, s, look, anim);
  } else if (look.rig === 'quad') { // the head and forequarters: the head near the middle of the frame
    const B = QUAD[look.kind] || QUAD.wolf; const s = size / 30 / (look.size || 1) / B.head;
    const hx = B.len / 2 + B.neck[0] + 4; const hy = -B.shY + B.neck[1];
    drawQuad(ctx, size * 0.5 - hx * s * (look.size || 1), size * 0.5 - hy * s * (look.size || 1), s, look, anim);
  } else if (look.rig === 'hawk') drawHawkF(ctx, size * 0.36, size * 0.62, size / 34, look, { ...anim, portrait: true });
  else if (look.rig === 'eel') drawFigure(ctx, size * 0.2, size * 1.55, size / 62 / (look.size || 1), look, anim); // its head and neck
  else drawFigure(ctx, size * 0.45, size * 0.82, size / 42 / (look.size || 1), look, anim); // the crab, the swarm: the whole beast
  ctx.restore();
  void extra;
}

/**
 * Every figure look of the demo, for the checks and the line-up sheet (qa/browser/lantern-sweep.mjs,
 * docs/art/overhaul/a2/lineup.mjs): [{ group, name, look, kind ('humanoid', 'beast', 'hawk') }].
 */
export function figureLooks() {
  const out = [];
  for (const [id, look] of Object.entries(LANTERN_HEROES)) out.push({ group: 'heroes', name: id, look, kind: 'humanoid' });
  for (const [id, look] of Object.entries(LANTERN_PETS)) out.push({ group: 'pets', name: id, look, kind: look.rig === 'hawk' ? 'hawk' : 'beast' });
  for (const [arch, theme, rank, name] of DEMO_FOES) {
    const look = arch === 'beast' ? lanternBeastLook(theme, name, rank) : lanternFoeLook(arch, theme, rank, name);
    out.push({ group: theme === 'farmland' ? 'zone 1' : 'zone 2', name, rank, look, kind: arch === 'beast' ? 'beast' : 'humanoid' });
  }
  for (const [role, name] of [['giver', 'Quest giver'], ['merchant', 'Vendor'], ['trainer', 'Trainer']]) out.push({ group: 'NPCs', name, look: lanternNpcLook('farmland', role), kind: 'humanoid' });
  out.push({ group: 'NPCs', name: 'Quest giver (fens)', look: lanternNpcLook('wetlands', 'giver'), kind: 'humanoid' }); // R7-1 item 7
  for (const [theme, z] of [['farmland', ''], ['wetlands', ' (fens)']]) for (const [role, name] of [['cleric', 'Cleric'], ['warden', 'Warden']]) out.push({ group: 'NPCs', name: `${name}${z}`, look: lanternNpcLook(theme, role), kind: 'humanoid' }); // R7-1
  return out;
}

/** The figure's box for the scene (anchor and the hit flash's scratch canvas): top and half-width in units, size included. */
export function figureBox(look) { return { top: look.top || 112 * (look.size || 1), half: (look.half || 40) * (look.size || 1) }; }
