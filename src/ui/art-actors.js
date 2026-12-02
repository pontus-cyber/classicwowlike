// Characters drawn in code: a small 2D rig for humanoids (heroes, humanoid enemies, NPCs), a
// quadruped rig (pets, beasts), the hawk, the end boss and its shards. Facing right; feet at (0,0);
// about 100 units tall before scaling.
// Lantern Gouache (docs/art/style-guide.md, draft; D120, D184; art overhaul stage A0, docs/specs/art-overhaul.md): with
// data-art="lantern" on <html> (theme.js artStyle) the look selectors heroLook, petLook, foeLook and foeBeastLook give
// painted looks (lantern: true: the direction's palette, an elite 1.3x with one oversized feature, no glowing eyes, red
// left to danger), and scene.js draws those actors with drawHumanoidL, drawBeastL and drawHawkL: the same rig, painted as
// it is drawn (style guide 3-4: three values per shape from the key light, a glaze and grain on the masses), every frame,
// with no sprites. Without the attribute the selectors give the looks below and only today's rig is drawn.
import { shade, rgba, mix, clamp, ease, glowBall, prng } from './util.js';
import { artStyle } from './theme.js';

const SKIN = '#d9a77f';

export const HERO_LOOKS = {
  rogue: { cloth: '#2c2e3a', cloth2: '#3e4252', trim: '#b23a33', skin: SKIN, hood: 'hood', scarf: '#b23a33', boots: '#1d1c22', pants: '#24252f',
    weapon: 'dagger', off: 'dagger', build: 0.98, metal: '#cfd6de', eyes: '#f3e2b0', pauldron: '#454a5c' },
  mage: { cloth: '#2c3d8a', cloth2: '#4560c0', trim: '#e8bf5d', skin: SKIN, hat: true, hair: '#e6e1d6', beard: true, robe: true, boots: '#2a1f3a', pants: '#2a2f60',
    weapon: 'staff', orb: '#8fd6ff', build: 0.95, eyes: '#cfe8ff', wood: '#6a4a2c', pauldron: '#3a4f9e' },
  hunter: { cloth: '#5a6b34', cloth2: '#6f5536', trim: '#d0a85a', skin: SKIN, hood: 'hood', cloak: '#3c5a3c', boots: '#3a2a1c', pants: '#4a3c28',
    weapon: 'bow', quiver: true, build: 1.02, eyes: '#f0e6c0', wood: '#7a5230', pauldron: '#6f5536' },
};

/** Enemy look by archetype, tinted by zone theme. */
export function enemyLook(arch, theme, rank, name = '') {
  const tint = { farmland: '#7a6a4a', wetlands: '#4f6a5a', highlands: '#5a6a7a', ruins: '#9a6a3a', haunted: '#5a4a7a', scorched: '#5a2a1a', observatory: '#3a4a7a' }[theme] || '#6a6a6a';
  const glow = { farmland: '#ffcf6a', wetlands: '#8ff0c0', highlands: '#a8d8ff', ruins: '#ffd27a', haunted: '#7ff0c8', scorched: '#ff8a3a', observatory: '#9fd0ff' }[theme] || '#ffffff';
  const skin = { farmland: '#b88a64', wetlands: '#7f9a72', highlands: '#a58a78', ruins: '#b07a4e', haunted: '#9a96b0', scorched: '#6a3a2a', observatory: '#7a86b0' }[theme] || SKIN;
  const big = rank === 'elite' || rank === 'rare' ? 1.18 : rank === 'dboss' ? 1.42 : 1;
  const base = { skin, glow, eyes: glow, metal: '#b9c0c8', wood: '#5a3e26', boots: shade(tint, -0.5), pants: shade(tint, -0.35) };
  switch (arch) {
    case 'brute': return { ...base, cloth: shade(tint, -0.2), cloth2: shade(tint, 0.1), trim: '#8a5a3a', weapon: 'club', build: 1.3 * big, bare: true, pads: true, crouch: 0.08 };
    case 'skulker': return { ...base, cloth: shade(tint, -0.45), cloth2: shade(tint, -0.25), trim: shade(tint, 0.2), hood: 'hood', weapon: 'dagger', off: 'dagger', build: 0.92 * big, crouch: 0.22 };
    case 'caster': return { ...base, cloth: shade(tint, -0.3), cloth2: mix(tint, glow, 0.25), trim: glow, hood: 'cowl', robe: true, weapon: 'none', handGlow: glow, build: 0.95 * big, float: true };
    case 'guardian': return { ...base, cloth: '#5a5f6a', cloth2: '#8a909a', trim: shade(tint, 0.1), helm: true, weapon: 'sword', off: 'shield', build: 1.12 * big, armored: true };
    case 'mender': return { ...base, cloth: mix(tint, '#e8e0c8', 0.35), cloth2: mix(tint, '#ffffff', 0.5), trim: '#7fd08a', hood: 'cowl', robe: true, weapon: 'staff', orb: '#9bf0a0', build: 0.95 * big };
    default: return { ...base, cloth: tint, cloth2: shade(tint, 0.2), trim: glow, build: big };
  }
}

export function beastLook(theme, name = '', rank = 'normal') {
  const n = name.toLowerCase();
  const big = rank === 'elite' || rank === 'rare' ? 1.25 : rank === 'dboss' ? 1.5 : 1;
  const fur = { farmland: '#7a5f45', wetlands: '#4f5f48', highlands: '#9a9488', ruins: '#b58a58', haunted: '#4a4560', scorched: '#3a2420', observatory: '#3a4470' }[theme] || '#777';
  const eye = { haunted: '#7ff0c8', scorched: '#ffb347', observatory: '#9fd0ff' }[theme] || '#ffdf7a';
  let kind = 'wolf';
  if (/boar|hog|tusk|swine|sow/.test(n)) kind = 'boar';
  else if (/cat|lynx|stalker|panther|prowler|mane/.test(n)) kind = 'cat';
  else if (/rat|swarm|vermin/.test(n)) kind = 'rat';
  else if (/toad|frog|snapper|turtle|crab|lizard|scorpion|basilisk/.test(n)) kind = 'lizard';
  else if (/bear|ursine/.test(n)) kind = 'bear';
  const glowCracks = theme === 'scorched' ? '#ff6a1a' : null;
  return { kind, fur, belly: shade(fur, 0.25), eye, size: big * (kind === 'bear' ? 1.25 : kind === 'rat' ? 0.7 : 1), glowCracks };
}

export const PET_LOOKS = {
  ridgewolf: { kind: 'wolf', fur: '#8d929c', belly: '#c9ccd2', eye: '#ffd76a', size: 0.82 },
  thornback: { kind: 'boar', fur: '#6e4d34', belly: '#9a7656', eye: '#ffb35a', size: 0.86, spikes: true },
  duskcat: { kind: 'cat', fur: '#2e2640', belly: '#4a3e66', eye: '#c79bff', size: 0.84 },
  stormhawk: { kind: 'hawk', fur: '#5a6f8a', belly: '#c8d6e6', eye: '#ffe08a', size: 0.9 },
};

// ------------------------------------------------------------------ rig helpers
function seg(ctx, ax, ay, bx, by, w, col) {
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
}
function limb2(ctx, a, b, c, w1, w2, col, lit) {
  seg(ctx, a[0], a[1], b[0], b[1], w1, col);
  seg(ctx, b[0], b[1], c[0], c[1], w2, col);
  if (lit) { seg(ctx, a[0] + w1 * 0.18, a[1], b[0] + w1 * 0.18, b[1], w1 * 0.32, lit); seg(ctx, b[0] + w2 * 0.18, b[1], c[0] + w2 * 0.18, c[1], w2 * 0.3, lit); }
}
const pt = (o, len, ang) => [o[0] + Math.sin(ang) * len, o[1] + Math.cos(ang) * len];

/** Compute joint positions for a humanoid. Angles: 0 = straight down, positive = forward. */
function pose(look, a) {
  const t = a.t || 0; const walk = a.walk || 0; const ph = a.phase || 0;
  const b = look.build || 1;
  const P = { lean: (look.crouch || 0) + walk * 0.1, bob: 0, dx: 0 };
  P.bob = walk ? -Math.abs(Math.sin(ph)) * 3 + 1.5 : Math.sin(t * 2.1) * 0.7;
  if (look.float) P.bob += -6 + Math.sin(t * 1.6) * 2;
  let nh = 0.14, fh = -0.12, nk = 0.1, fk = 0.06;
  if (walk) {
    nh = 0.55 * Math.sin(ph); fh = 0.55 * Math.sin(ph + Math.PI);
    nk = 0.15 + 0.9 * Math.max(0, Math.cos(ph)); fk = 0.15 + 0.9 * Math.max(0, Math.cos(ph + Math.PI));
  }
  let ns = 0.12 + (walk ? -0.55 * Math.sin(ph) : Math.sin(t * 1.7) * 0.04), ne = 0.35;
  let fs = 0.05 + (walk ? -0.55 * Math.sin(ph + Math.PI) : Math.sin(t * 1.7 + 1) * 0.04), fe = 0.45;
  // weapon holds
  if (look.weapon === 'staff') { ns = walk ? 0.35 + 0.15 * Math.sin(ph) : 0.4; ne = 1.0; }
  if (look.weapon === 'bow') { fs = 0.3 + (walk ? 0.1 * Math.sin(ph) : 0); fe = 0.35; }
  if (look.weapon === 'dagger') { ne = 0.9; fe = 0.8; }
  if (look.off === 'shield') { fs = 0.7; fe = 0.9; }
  if (look.weapon === 'club' || look.weapon === 'sword' || look.weapon === 'post') { ns = 0.35; ne = 0.9; }
  if (look.handGlow) { ns = 0.6 + Math.sin(t * 2) * 0.05; ne = 0.9; fs = 0.4; fe = 1.0; }
  // actions
  const act = a.act; const p = act ? clamp(act.p, 0, 1) : 0;
  if (act) {
    if (act.kind === 'melee') {
      const wind = p < 0.35 ? ease.out(p / 0.35) : p < 0.55 ? 1 - ease.out((p - 0.35) / 0.2) * 1.6 : -0.6 * (1 - (p - 0.55) / 0.45);
      P.lean += -0.18 * Math.max(0, wind) + 0.25 * Math.max(0, -wind);
      ns = -1.2 * Math.max(0, wind) + 1.9 * Math.max(0, -wind) / 0.6 * 0.8 + 0.2; ne = 0.6 - 0.4 * Math.max(0, -wind);
      fs = 0.9 * Math.max(0, -wind) + 0.1; fe = 0.6;
      nh = 0.5 * Math.max(0, -wind); fh = -0.4 * Math.max(0, -wind); nk = 0.3; fk = 0.1;
    } else if (act.kind === 'smash') {
      // a heavy blow: the weapon goes up overhead with both hands, then comes down forward (contact at p 0.5)
      const wind = p < 0.35 ? ease.out(p / 0.35) : p < 0.55 ? 1 - ease.out((p - 0.35) / 0.2) * 1.6 : -0.6 * (1 - (p - 0.55) / 0.45);
      const up = Math.max(0, wind); const down = Math.max(0, -wind) / 0.6; const rest = (1 - up) * (1 - down);
      P.lean += -0.2 * up + 0.32 * down;
      ns = -2.5 * up + 1.1 * down + 0.35 * rest; ne = 0.9 * rest - 0.5 * up + 0.15 * down;
      fs = -2.2 * up + 0.9 * down + 0.1 * rest; fe = 0.45 * rest - 0.3 * up + 0.2 * down;
      nh = 0.45 * down - 0.1 * up; fh = -0.35 * down - 0.12 * up; nk = 0.15 + 0.3 * down; fk = 0.1;
    } else if (act.kind === 'cast') {
      const raise = p < 0.6 ? ease.out(p / 0.6) : 1 - ease.out((p - 0.6) / 0.4) * 0.6;
      ns = 0.4 + 1.1 * raise; ne = 0.9 - 0.7 * raise; fs = 0.2 + 1.2 * raise; fe = 0.6 - 0.4 * raise; P.lean += -0.05 * raise;
    } else if (act.kind === 'shoot') {
      const draw = p < 0.6 ? ease.out(p / 0.6) : 1 - ease.out((p - 0.6) / 0.4);
      fs = 1.45; fe = 0.05; ns = 1.25 + 0.05 * draw; ne = 1.55 * draw + 0.2; P.lean += -0.04;
    } else if (act.kind === 'hit') {
      const k = Math.sin(p * Math.PI);
      P.lean -= 0.3 * k; P.dx = -8 * k; ns -= 0.4 * k; fs -= 0.3 * k;
    } else if (act.kind === 'cheer') {
      const k = Math.sin(clamp(p, 0, 1) * Math.PI);
      ns = 2.6 * k + 0.12 * (1 - k); ne = 0.2; fs = 2.4 * k + 0.05 * (1 - k); fe = 0.2;
    } else if (act.kind === 'item') {
      const k = Math.sin(p * Math.PI); ns = 0.3 + 1.6 * k; ne = 1.6 * k + 0.3; P.lean += -0.05 * k;
    }
  }
  const hip = [P.dx, -46 * b ** 0.15 + P.bob];
  const torsoLen = 34 * Math.sqrt(b);
  const neck = [hip[0] + Math.sin(P.lean) * torsoLen, hip[1] - Math.cos(P.lean) * torsoLen];
  const head = [neck[0] + Math.sin(P.lean) * 10 + 1.5, neck[1] - Math.cos(P.lean) * 10];
  const sh = [neck[0] - Math.sin(P.lean) * 3, neck[1] + 3];
  const thigh = 23, shin = 23, upper = 16 * Math.sqrt(b), fore = 15 * Math.sqrt(b);
  const legN = { hip: [hip[0] + 2, hip[1]] }; legN.knee = pt(legN.hip, thigh, nh); legN.foot = pt(legN.knee, shin, nh - nk);
  const legF = { hip: [hip[0] - 2, hip[1]] }; legF.knee = pt(legF.hip, thigh, fh); legF.foot = pt(legF.knee, shin, fh - fk);
  const armN = { sh: [sh[0] + 3 * b, sh[1]] }; armN.el = pt(armN.sh, upper, ns); armN.hand = pt(armN.el, fore, ns + ne);
  const armF = { sh: [sh[0] - 3 * b, sh[1] + 1] }; armF.el = pt(armF.sh, upper, fs); armF.hand = pt(armF.el, fore, fs + fe);
  // keep the lowest foot on the ground
  const low = Math.max(legN.foot[1], legF.foot[1]);
  const lift = look.float ? 0 : low;
  for (const o of [hip, neck, head, sh, legN.hip, legN.knee, legN.foot, legF.hip, legF.knee, legF.foot, armN.sh, armN.el, armN.hand, armF.sh, armF.el, armF.hand]) o[1] -= lift;
  return { ...P, hip, neck, head, sh, legN, legF, armN, armF, ns, ne, fs, fe, b, ph, walk };
}

// ------------------------------------------------------------------ humanoid
/**
 * Draw a humanoid. anim: { t, walk, phase, act: {kind, p}, flash (0..1), dead (0..1), alpha, flip, glowAura }
 */
export function drawHumanoid(ctx, x, y, s, look, anim) {
  const P = pose(look, anim);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(anim.flip ? -s : s, s);
  if (anim.dead) { ctx.rotate(-ease.out(clamp(anim.dead, 0, 1)) * 1.45); }
  const b = P.b;
  const C = look;
  const dark = (c, k = 0.3) => shade(c, -k);
  const lit = (c, k = 0.18) => rgba(shade(c, 0.45), k);

  // back: cloak / quiver / scarf tail
  if (C.cloak) {
    const sway = Math.sin((anim.t || 0) * 2 + P.ph) * 3 + (P.walk ? 8 : 0);
    ctx.fillStyle = dark(C.cloak, 0.1);
    ctx.beginPath();
    ctx.moveTo(P.sh[0] - 2, P.sh[1] - 3);
    ctx.quadraticCurveTo(P.hip[0] - 18 - sway, P.hip[1] - 6, P.hip[0] - 14 - sway * 1.4, P.hip[1] + 22);
    ctx.lineTo(P.hip[0] - 2 - sway * 0.6, P.hip[1] + 18);
    ctx.quadraticCurveTo(P.hip[0] + 2, P.hip[1] - 4, P.sh[0] + 4, P.sh[1] - 2);
    ctx.closePath(); ctx.fill();
  }
  if (C.quiver) {
    ctx.save(); ctx.translate(P.sh[0] - 7, P.sh[1] + 2); ctx.rotate(-0.5 + P.lean);
    ctx.fillStyle = '#5a3a22'; ctx.fillRect(-4, -4, 8, 26);
    ctx.fillStyle = '#e8dcc0'; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 2.4, -4); ctx.lineTo(i * 2.4 - 1.6, -11); ctx.lineTo(i * 2.4 + 1.6, -11); ctx.fill(); }
    ctx.restore();
  }
  if (C.scarf) {
    const sway = Math.sin((anim.t || 0) * 3 + P.ph) * 3;
    ctx.strokeStyle = dark(C.scarf, 0.15); ctx.lineWidth = 4.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(P.neck[0] - 1, P.neck[1] + 2);
    ctx.quadraticCurveTo(P.neck[0] - 12, P.neck[1] + 4 + sway, P.neck[0] - 22 - (P.walk ? 6 : 0), P.neck[1] + 10 + sway * 2); ctx.stroke();
  }

  // far arm + far leg (shaded)
  const farTint = (c) => shade(c, -0.28);
  if (!C.robe) limb2(ctx, P.legF.hip, P.legF.knee, P.legF.foot, 10.5 * b, 8.5 * b, farTint(C.pants || C.cloth), null);
  else limb2(ctx, P.legF.hip, P.legF.knee, P.legF.foot, 8 * b, 7 * b, farTint(C.pants || C.cloth), null);
  boot(ctx, P.legF.foot, farTint(C.boots || '#222'), b);
  limb2(ctx, P.armF.sh, P.armF.el, P.armF.hand, 8.5 * b, 7 * b, farTint(C.armored ? C.cloth2 : C.cloth), null);
  hand(ctx, P.armF.hand, farTint(C.bare ? C.skin : (C.gloves || C.skin)), b);
  if (C.off === 'shield') shield(ctx, P.armF.hand, C, b);
  if (C.off === 'dagger') dagger(ctx, P.armF.hand, P.fs + P.fe, C, b * 0.9, true);
  if (C.weapon === 'bow') bow(ctx, P.armF.hand, P.armN.hand, C, anim);

  // torso
  const hx = P.hip[0]; const hy = P.hip[1]; const nx = P.neck[0]; const ny = P.neck[1];
  const sw = 14 * b; const ww = 10.5 * b; const hw = 12 * b;
  ctx.beginPath();
  ctx.moveTo(nx - sw, ny + 3); ctx.quadraticCurveTo(nx, ny - 2, nx + sw, ny + 3);
  ctx.quadraticCurveTo((nx + hx) / 2 + ww + 1, (ny + hy) / 2, hx + hw, hy + 2);
  ctx.lineTo(hx - hw, hy + 2);
  ctx.quadraticCurveTo((nx + hx) / 2 - ww - 1, (ny + hy) / 2, nx - sw, ny + 3);
  ctx.closePath();
  const tg = ctx.createLinearGradient(hx - hw, 0, hx + hw, 0);
  tg.addColorStop(0, dark(C.cloth, 0.2)); tg.addColorStop(0.6, C.cloth); tg.addColorStop(1, shade(C.cloth, 0.12));
  ctx.fillStyle = C.bare ? skinGrad(ctx, hx, hw, C.skin) : tg; ctx.fill();
  if (C.bare) { // brute: harness strap + belly shade
    ctx.strokeStyle = C.trim; ctx.lineWidth = 3 * b; ctx.beginPath(); ctx.moveTo(nx - sw * 0.8, ny + 4); ctx.lineTo(hx + hw * 0.8, hy - 2); ctx.stroke();
  }
  if (C.armored) { // plate lines
    ctx.strokeStyle = rgba('#000000', 0.25); ctx.lineWidth = 1.2;
    for (let i = 1; i < 4; i++) { const yy = ny + (hy - ny) * (i / 4); ctx.beginPath(); ctx.moveTo(hx - hw + 1, yy); ctx.quadraticCurveTo(hx + 2, yy + 3, hx + hw - 1, yy); ctx.stroke(); }
    ctx.fillStyle = lit('#ffffff', 0.25); ctx.fillRect(hx + 2, ny + 6, 3, hy - ny - 10);
  }
  // trim line down the front & belt
  ctx.strokeStyle = C.trim; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(nx + 2, ny + 2); ctx.lineTo(hx + 2, hy); ctx.stroke();
  ctx.fillStyle = dark(C.cloth2 || C.cloth, 0.35); ctx.fillRect(hx - hw, hy - 6, hw * 2, 4.5);
  ctx.fillStyle = C.trim; ctx.fillRect(hx + 1, hy - 6.5, 4, 5.5);
  if (C.pads) { // shoulder pads
    for (const sx of [-1, 1]) { ctx.fillStyle = sx > 0 ? C.cloth2 : dark(C.cloth2); ctx.beginPath(); ctx.ellipse(nx + sx * sw * 0.8, ny + 4, 7 * b, 5 * b, 0, 0, Math.PI * 2); ctx.fill(); }
  }

  // robe skirt (mage, caster, mender)
  if (C.robe) {
    const sway = P.walk ? Math.sin(P.ph) * 4 : Math.sin((anim.t || 0) * 1.5) * 1.2;
    const footY = Math.max(P.legN.foot[1], P.legF.foot[1]);
    ctx.beginPath();
    ctx.moveTo(hx - hw, hy - 2);
    ctx.lineTo(hx + hw, hy - 2);
    ctx.quadraticCurveTo(hx + hw + 6, (hy + footY) / 2, hx + hw + 9 + sway, footY - 4);
    ctx.quadraticCurveTo(hx, footY + 1, hx - hw - 8 + sway * 0.5, footY - 3);
    ctx.quadraticCurveTo(hx - hw - 5, (hy + footY) / 2, hx - hw, hy - 2);
    const rg = ctx.createLinearGradient(hx - hw - 8, 0, hx + hw + 9, 0);
    rg.addColorStop(0, dark(C.cloth, 0.3)); rg.addColorStop(0.55, C.cloth); rg.addColorStop(1, shade(C.cloth2, 0.05));
    ctx.fillStyle = rg; ctx.fill();
    ctx.strokeStyle = C.trim; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(hx + hw + 9 + sway, footY - 4); ctx.quadraticCurveTo(hx, footY + 1, hx - hw - 8 + sway * 0.5, footY - 3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx + 2, hy); ctx.lineTo(hx + 4 + sway * 0.4, footY - 2); ctx.stroke();
  } else {
    limb2(ctx, P.legN.hip, P.legN.knee, P.legN.foot, 10.5 * b, 8.5 * b, C.pants || C.cloth, lit(C.pants || C.cloth, 0.25));
  }
  boot(ctx, P.legN.foot, C.boots || '#222', b);

  // head
  head(ctx, P, C, anim, b);

  // near arm and weapon
  if (C.weapon === 'staff') staff(ctx, P.armN.hand, C, anim, b);
  limb2(ctx, P.armN.sh, P.armN.el, P.armN.hand, 8.5 * b, 7 * b, C.armored ? C.cloth2 : C.bare ? C.skin : C.cloth, lit(C.cloth, 0.22));
  if (C.pauldron) { ctx.fillStyle = C.pauldron; ctx.beginPath(); ctx.ellipse(P.armN.sh[0] + 1, P.armN.sh[1] + 1, 7.5 * b, 5.5 * b, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = rgba('#ffffff', 0.18); ctx.beginPath(); ctx.ellipse(P.armN.sh[0] + 3, P.armN.sh[1] - 1, 4 * b, 2.2 * b, 0.3, 0, Math.PI * 2); ctx.fill(); }
  hand(ctx, P.armN.hand, C.bare ? C.skin : (C.gloves || C.skin), b);
  if (C.weapon === 'dagger') dagger(ctx, P.armN.hand, P.ns + P.ne, C, b, false);
  if (C.weapon === 'club') club(ctx, P.armN.hand, P.ns + P.ne, C, b);
  if (C.weapon === 'sword') sword(ctx, P.armN.hand, P.ns + P.ne, C, b);
  if (C.handGlow) for (const hnd of [P.armN.hand, P.armF.hand]) glowBall(ctx, hnd[0] + 2, hnd[1], 7 + Math.sin((anim.t || 0) * 5) * 1.5, C.handGlow);

  // hit flash
  if (anim.flash > 0) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = rgba('#ffffff', anim.flash * 0.75);
    ctx.fillRect(-60, -140, 140, 160);
  }
  ctx.restore();
}

function skinGrad(ctx, hx, hw, skin) {
  const g = ctx.createLinearGradient(hx - hw, 0, hx + hw, 0);
  g.addColorStop(0, shade(skin, -0.3)); g.addColorStop(0.6, skin); g.addColorStop(1, shade(skin, 0.1));
  return g;
}
function boot(ctx, f, col, b) {
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.moveTo(f[0] - 5.5 * b, f[1] - 8); ctx.lineTo(f[0] + 5 * b, f[1] - 8); ctx.quadraticCurveTo(f[0] + 13 * b, f[1] - 4, f[0] + 12 * b, f[1] + 1); ctx.lineTo(f[0] - 6 * b, f[1] + 1); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba('#ffffff', 0.12); ctx.fillRect(f[0] - 5 * b, f[1] - 8, 10 * b, 2);
}
function hand(ctx, h, col, b) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(h[0], h[1], 4 * b, 0, Math.PI * 2); ctx.fill(); }

function head(ctx, P, C, anim, b) {
  const [x, y] = P.head; const r = 10.6 * Math.sqrt(b);
  if (C.helm) {
    const g = ctx.createLinearGradient(x - r, 0, x + r, 0);
    g.addColorStop(0, shade(C.metal, -0.35)); g.addColorStop(0.6, C.metal); g.addColorStop(1, shade(C.metal, 0.2));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 1.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#15161a'; ctx.fillRect(x + 1, y - 2, r, 3.5);
    ctx.fillStyle = C.eyes; ctx.fillRect(x + r * 0.55, y - 1.5, 3, 2);
    ctx.fillStyle = C.trim; ctx.beginPath(); ctx.moveTo(x - 3, y - r * 1.05); ctx.quadraticCurveTo(x - 14, y - r * 1.9, x - 18, y - r * 1.2); ctx.lineTo(x - 2, y - r * 0.7); ctx.fill();
    return;
  }
  // face
  const g = ctx.createRadialGradient(x + 3, y - 3, 1, x, y, r);
  g.addColorStop(0, shade(C.skin, 0.15)); g.addColorStop(1, shade(C.skin, -0.2));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  if (C.bare) { // brute: heavy brow, tusks
    ctx.fillStyle = shade(C.skin, -0.35); ctx.fillRect(x - 2, y - 4, r + 2, 3);
    ctx.fillStyle = C.eyes; ctx.fillRect(x + r * 0.45, y - 2, 2.5, 2);
    ctx.fillStyle = '#efe6cf'; ctx.beginPath(); ctx.moveTo(x + r * 0.6, y + 4); ctx.lineTo(x + r * 0.75, y - 1); ctx.lineTo(x + r * 0.95, y + 4); ctx.fill();
    return;
  }
  if (C.hat) {
    // face, hair and a wide-brimmed hat
    ctx.fillStyle = C.hair || '#d8d4cc';
    ctx.beginPath(); ctx.moveTo(x - r * 0.9, y - r * 0.5); ctx.quadraticCurveTo(x - r * 1.5, y + r * 0.9, x - r * 0.9, y + r * 1.8); ctx.lineTo(x - r * 0.1, y + r * 0.9); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2a1d14'; ctx.fillRect(x + r * 0.3, y - r * 0.15, 2.4, 2.4); ctx.fillRect(x + r * 0.72, y - r * 0.15, 2.2, 2.2);
    ctx.fillStyle = shade(C.skin, -0.25); ctx.beginPath(); ctx.moveTo(x + r * 0.95, y - r * 0.05); ctx.lineTo(x + r * 1.18, y + r * 0.3); ctx.lineTo(x + r * 0.9, y + r * 0.35); ctx.fill();
    if (C.beard) { ctx.fillStyle = C.hair; ctx.beginPath(); ctx.moveTo(x - r * 0.2, y + r * 0.45); ctx.quadraticCurveTo(x + r * 0.5, y + r * 1.9, x + r * 0.95, y + r * 0.5); ctx.closePath(); ctx.fill(); }
    const tilt = Math.sin((anim.t || 0) * 1.3) * 0.03;
    ctx.save(); ctx.translate(x, y - r * 0.55); ctx.rotate(tilt - 0.08);
    const hg = ctx.createLinearGradient(-r * 2, 0, r * 2, 0);
    hg.addColorStop(0, shade(C.cloth, -0.3)); hg.addColorStop(0.6, C.cloth); hg.addColorStop(1, shade(C.cloth2, 0.1));
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 2.05, r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-r * 1.05, -r * 0.1); ctx.quadraticCurveTo(-r * 0.6, -r * 1.6, -r * 0.1, -r * 2.5);
    ctx.quadraticCurveTo(-r * 0.6, -r * 2.9, -r * 1.7, -r * 2.6); ctx.quadraticCurveTo(-r * 0.2, -r * 2.2, r * 0.25, -r * 2.05);
    ctx.quadraticCurveTo(r * 0.8, -r * 1.2, r * 1.05, -r * 0.1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = C.trim; ctx.beginPath(); ctx.moveTo(-r * 1.0, -r * 0.18); ctx.quadraticCurveTo(0, -r * 0.55, r * 1.0, -r * 0.18); ctx.lineTo(r * 0.98, -r * 0.48); ctx.quadraticCurveTo(0, -r * 0.85, -r * 0.95, -r * 0.48); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba('#ffffff', 0.12); ctx.beginPath(); ctx.ellipse(r * 0.6, -r * 0.08, r * 1.0, r * 0.16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    return;
  }
  if (C.hood === 'hood' || C.hood === 'cowl') {
    const hc = C.hood === 'cowl' ? C.cloth2 || C.cloth : C.cloak || C.cloth;
    ctx.fillStyle = shade(hc, -0.05);
    ctx.beginPath();
    ctx.moveTo(x - r * 1.25, y + r * 0.9);
    ctx.quadraticCurveTo(x - r * 1.5, y - r * 0.9, x - r * 0.3, y - r * 1.35);
    ctx.quadraticCurveTo(x + r * 1.1, y - r * 1.4, x + r * 1.15, y - r * 0.2);
    ctx.lineTo(x + r * 0.95, y + r * 0.9);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba(shade(hc, 0.4), 0.25);
    ctx.beginPath(); ctx.moveTo(x - r * 0.2, y - r * 1.3); ctx.quadraticCurveTo(x + r * 1.0, y - r * 1.2, x + r * 1.1, y - r * 0.2); ctx.lineTo(x + r * 0.6, y - r * 0.6); ctx.fill();
    // face opening in shadow
    ctx.fillStyle = 'rgba(10,8,12,0.78)';
    ctx.beginPath(); ctx.ellipse(x + r * 0.45, y + r * 0.05, r * 0.55, r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.eyes;
    const blink = Math.sin((anim.t || 0) * 0.9) > 0.985 ? 0.3 : 1;
    ctx.fillRect(x + r * 0.42, y - r * 0.12, 2.4, 1.6 * blink); ctx.fillRect(x + r * 0.78, y - r * 0.12, 2.0, 1.5 * blink);
    if (C.scarf) { ctx.fillStyle = C.scarf; ctx.beginPath(); ctx.ellipse(x + r * 0.35, y + r * 0.62, r * 0.85, r * 0.4, 0.1, 0, Math.PI * 2); ctx.fill(); }
  } else {
    ctx.fillStyle = '#2b1d14'; ctx.beginPath(); ctx.arc(x - 1, y - 2, r * 0.95, Math.PI * 0.9, Math.PI * 2.05); ctx.fill();
    ctx.fillStyle = '#1a1210'; ctx.fillRect(x + r * 0.45, y - 1, 2, 2);
  }
}

function dagger(ctx, h, ang, C, b, far) {
  ctx.save(); ctx.translate(h[0], h[1]); ctx.rotate(-ang + Math.PI);
  ctx.fillStyle = far ? shade(C.metal || '#ccc', -0.3) : (C.metal || '#d8dde3');
  ctx.beginPath(); ctx.moveTo(-2 * b, -2); ctx.lineTo(0, -20 * b); ctx.lineTo(2 * b, -2); ctx.fill();
  ctx.fillStyle = rgba('#ffffff', far ? 0.15 : 0.5); ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(0, -19 * b); ctx.lineTo(1.6 * b, -2); ctx.fill();
  ctx.fillStyle = C.trim || '#8a6a3a'; ctx.fillRect(-4 * b, -2, 8 * b, 2.5); ctx.fillStyle = '#3a2a1a'; ctx.fillRect(-1.3, 0, 2.6, 6);
  ctx.restore();
}
function sword(ctx, h, ang, C, b) {
  ctx.save(); ctx.translate(h[0], h[1]); ctx.rotate(-ang + Math.PI);
  ctx.fillStyle = C.metal; ctx.fillRect(-2.2 * b, -40 * b, 4.4 * b, 38 * b);
  ctx.fillStyle = rgba('#ffffff', 0.45); ctx.fillRect(0, -40 * b, 1.6 * b, 38 * b);
  ctx.fillStyle = C.trim; ctx.fillRect(-7 * b, -3, 14 * b, 3); ctx.fillStyle = '#3a2a1a'; ctx.fillRect(-1.5, 0, 3, 7);
  ctx.restore();
}
function club(ctx, h, ang, C, b) {
  ctx.save(); ctx.translate(h[0], h[1]); ctx.rotate(-ang + Math.PI);
  ctx.fillStyle = C.wood; ctx.beginPath(); ctx.moveTo(-2.5, 2); ctx.lineTo(-6 * b, -34 * b); ctx.quadraticCurveTo(0, -42 * b, 6 * b, -34 * b); ctx.lineTo(2.5, 2); ctx.fill();
  ctx.fillStyle = '#c8c0b0'; for (const [dx, dy] of [[-5, -26], [4, -30], [-1, -36]]) { ctx.beginPath(); ctx.moveTo(dx * b, dy * b); ctx.lineTo(dx * b + (dx > 0 ? 5 : -5), dy * b - 2); ctx.lineTo(dx * b, dy * b - 4); ctx.fill(); }
  ctx.restore();
}
function shield(ctx, h, C, b) {
  ctx.save(); ctx.translate(h[0] + 3, h[1] - 4);
  const g = ctx.createLinearGradient(-12 * b, 0, 12 * b, 0);
  g.addColorStop(0, shade(C.trim, -0.3)); g.addColorStop(0.6, C.trim); g.addColorStop(1, shade(C.trim, 0.25));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(-11 * b, -16 * b); ctx.lineTo(11 * b, -16 * b); ctx.lineTo(10 * b, 4 * b); ctx.quadraticCurveTo(0, 18 * b, -10 * b, 4 * b); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = C.metal; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.fillStyle = C.metal; ctx.beginPath(); ctx.arc(0, -3 * b, 3 * b, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function staff(ctx, h, C, anim, b) {
  const top = [h[0] + 6, h[1] - 52 * b]; const bot = [h[0] - 4, h[1] + 30 * b];
  seg(ctx, bot[0], bot[1], top[0], top[1], 3.4 * b, C.wood || '#6a4a2c');
  seg(ctx, bot[0] + 0.8, bot[1], top[0] + 0.8, top[1], 1.1 * b, rgba('#ffffff', 0.2));
  ctx.strokeStyle = C.trim; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(top[0], top[1] - 3, 6 * b, Math.PI * 0.15, Math.PI * 0.85, true); ctx.stroke();
  const pulse = 1 + Math.sin((anim.t || 0) * 3) * 0.12 + (anim.act && anim.act.kind === 'cast' ? Math.sin(clamp(anim.act.p, 0, 1) * Math.PI) * 0.9 : 0);
  glowBall(ctx, top[0], top[1] - 5, 5 * b * pulse, C.orb || '#8fd6ff');
}
function bow(ctx, hf, hn, C, anim) {
  const drawn = anim.act && anim.act.kind === 'shoot' ? clamp(anim.act.p, 0, 1) : 0;
  const pull = drawn < 0.6 ? ease.out(drawn / 0.6) : 0;
  ctx.save(); ctx.translate(hf[0], hf[1]);
  ctx.strokeStyle = C.wood || '#7a5230'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, -30); ctx.quadraticCurveTo(10, 0, -4, 30); ctx.stroke();
  ctx.strokeStyle = rgba('#ffffff', 0.25); ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(-3, -28); ctx.quadraticCurveTo(10, 0, -3, 28); ctx.stroke();
  const sx = -4 - pull * 18;
  ctx.strokeStyle = '#e8e2d0'; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.moveTo(-4, -30); ctx.lineTo(sx, 0); ctx.lineTo(-4, 30); ctx.stroke();
  if (pull > 0.05) { ctx.strokeStyle = '#d8c8a0'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(16, 0); ctx.stroke(); ctx.fillStyle = '#cfd6de'; ctx.beginPath(); ctx.moveTo(16, -2); ctx.lineTo(21, 0); ctx.lineTo(16, 2); ctx.fill(); }
  ctx.restore();
}
// glowBall (hand glow, staff orb) is in util.js since R5: art-fx.js draws charge-ups and bolts with it too

// ------------------------------------------------------------------ quadrupeds
/** anim: { t, walk, phase, act, flash, dead, flip } */
export function drawBeast(ctx, x, y, s, look, anim) {
  if (look.kind === 'hawk') return drawHawk(ctx, x, y, s, look, anim);
  const k = look.kind; const z = look.size || 1;
  ctx.save(); ctx.translate(x, y); ctx.scale((anim.flip ? -1 : 1) * s * z, s * z);
  if (anim.dead) { ctx.rotate(ease.out(clamp(anim.dead, 0, 1)) * 0.2); ctx.scale(1, 1 - ease.out(clamp(anim.dead, 0, 1)) * 0.45); }
  const t = anim.t || 0; const walk = anim.walk || 0; const ph = anim.phase || t * 2;
  const L = k === 'boar' ? 16 : k === 'rat' ? 10 : k === 'lizard' ? 10 : k === 'bear' ? 20 : 22; // leg length
  const bodyLen = k === 'boar' ? 52 : k === 'bear' ? 56 : k === 'rat' ? 40 : k === 'lizard' ? 58 : k === 'cat' ? 56 : 54;
  const bodyH = k === 'boar' ? 26 : k === 'bear' ? 30 : k === 'cat' ? 17 : k === 'lizard' ? 13 : 19;
  let lunge = 0; let rear = 0;
  if (anim.act) {
    const p = clamp(anim.act.p, 0, 1);
    if (anim.act.kind === 'melee' || anim.act.kind === 'cast' || anim.act.kind === 'shoot') { lunge = Math.sin(p * Math.PI) * 14; rear = Math.sin(p * Math.PI) * 0.12; }
    if (anim.act.kind === 'hit') { lunge = -Math.sin(p * Math.PI) * 8; }
  }
  const bob = walk ? Math.abs(Math.sin(ph)) * -2 : Math.sin(t * 2.4) * 0.6;
  const by = -L - bodyH * 0.55 + bob;
  ctx.translate(lunge, 0); ctx.rotate(-rear);
  const legs = [[-bodyLen * 0.32, 0], [bodyLen * 0.3, Math.PI]];
  const dark = shade(look.fur, -0.3);
  // far legs
  for (const [lx, off] of legs) leg(ctx, lx - 3, by + bodyH * 0.3, L, walk ? Math.sin(ph + off + Math.PI) * 0.5 : 0.05, dark, k);
  // tail
  ctx.strokeStyle = look.fur; ctx.lineCap = 'round';
  if (k === 'wolf' || k === 'cat') { ctx.lineWidth = k === 'wolf' ? 7 : 4.5; ctx.beginPath(); ctx.moveTo(-bodyLen * 0.48, by - 2); ctx.quadraticCurveTo(-bodyLen * 0.75, by - 6 + Math.sin(t * 3) * 4, -bodyLen * (k === 'cat' ? 0.95 : 0.78), by + (k === 'cat' ? -18 : 6) + Math.sin(t * 3) * 3); ctx.stroke(); }
  if (k === 'lizard') { ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(-bodyLen * 0.45, by + 2); ctx.quadraticCurveTo(-bodyLen * 0.8, by + 10, -bodyLen * 1.05, by + 14 + Math.sin(t * 3) * 3); ctx.stroke(); }
  if (k === 'rat') { ctx.lineWidth = 2; ctx.strokeStyle = shade(look.fur, 0.3); ctx.beginPath(); ctx.moveTo(-bodyLen * 0.45, by + 2); ctx.quadraticCurveTo(-bodyLen * 0.8, by + 14, -bodyLen * 1.1, by + 4); ctx.stroke(); }
  // body
  const g = ctx.createLinearGradient(0, by - bodyH, 0, by + bodyH);
  g.addColorStop(0, shade(look.fur, 0.15)); g.addColorStop(0.6, look.fur); g.addColorStop(1, look.belly || shade(look.fur, 0.2));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(0, by, bodyLen * 0.5, bodyH * 0.55, 0, 0, Math.PI * 2); ctx.fill();
  if (k === 'boar' || k === 'bear') { ctx.beginPath(); ctx.ellipse(bodyLen * 0.22, by - bodyH * 0.15, bodyLen * 0.3, bodyH * 0.62, -0.1, 0, Math.PI * 2); ctx.fill(); }
  if (look.spikes || k === 'boar') { ctx.fillStyle = shade(look.fur, -0.45); for (let i = 0; i < 7; i++) { const sx = -bodyLen * 0.3 + i * 8; ctx.beginPath(); ctx.moveTo(sx - 3, by - bodyH * 0.45); ctx.lineTo(sx + 1, by - bodyH * (0.85 + (i % 2) * 0.15)); ctx.lineTo(sx + 4, by - bodyH * 0.45); ctx.fill(); } }
  if (look.glowCracks) { ctx.strokeStyle = rgba(look.glowCracks, 0.8); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-10, by - 4); ctx.lineTo(-2, by + 2); ctx.lineTo(8, by - 3); ctx.moveTo(-18, by + 5); ctx.lineTo(-10, by + 8); ctx.stroke(); }
  ctx.fillStyle = rgba('#ffffff', 0.08); ctx.beginPath(); ctx.ellipse(4, by - bodyH * 0.3, bodyLen * 0.35, bodyH * 0.18, 0, 0, Math.PI * 2); ctx.fill();
  // near legs
  for (const [lx, off] of legs) leg(ctx, lx + 3, by + bodyH * 0.3, L, walk ? Math.sin(ph + off) * 0.5 : -0.04, look.fur, k);
  // head
  const hx = bodyLen * 0.5; const hy = by - bodyH * (k === 'cat' ? 0.45 : k === 'lizard' ? 0.1 : 0.5);
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(anim.act && anim.act.kind !== 'hit' ? 0.15 : 0);
  ctx.fillStyle = look.fur;
  if (k === 'wolf') {
    ctx.beginPath(); ctx.ellipse(2, 0, 11, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(6, -5); ctx.lineTo(22, 1); ctx.lineTo(20, 6); ctx.lineTo(4, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-4, -6); ctx.lineTo(-2, -17); ctx.lineTo(4, -7); ctx.fill();
    ctx.fillStyle = '#151515'; ctx.beginPath(); ctx.arc(21.5, 2, 2, 0, Math.PI * 2); ctx.fill();
  } else if (k === 'cat') {
    ctx.beginPath(); ctx.ellipse(3, 0, 10, 8.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(8, -3); ctx.lineTo(17, 1); ctx.lineTo(9, 6); ctx.fill();
    for (const ex of [-4, 4]) { ctx.beginPath(); ctx.moveTo(ex - 3, -6); ctx.lineTo(ex, -15); ctx.lineTo(ex + 3, -6); ctx.fill(); }
  } else if (k === 'boar' || k === 'bear') {
    ctx.beginPath(); ctx.ellipse(4, 2, 13, 11, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = shade(look.fur, -0.2); ctx.beginPath(); ctx.ellipse(16, 6, 6, 5, 0, 0, Math.PI * 2); ctx.fill();
    if (k === 'boar') { ctx.fillStyle = '#efe6cf'; ctx.beginPath(); ctx.moveTo(12, 8); ctx.quadraticCurveTo(20, 6, 18, -2); ctx.lineTo(15, 6); ctx.fill(); }
    ctx.fillStyle = look.fur; ctx.beginPath(); ctx.arc(-4, -8, 4, 0, Math.PI * 2); ctx.fill();
  } else if (k === 'rat') {
    ctx.beginPath(); ctx.moveTo(-6, -6); ctx.lineTo(16, 2); ctx.lineTo(-6, 7); ctx.fill();
    ctx.fillStyle = '#d8a0a0'; ctx.beginPath(); ctx.arc(-2, -7, 4, 0, Math.PI * 2); ctx.fill();
  } else if (k === 'lizard') {
    ctx.beginPath(); ctx.ellipse(6, 0, 14, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = shade(look.fur, -0.3); ctx.fillRect(4, 3, 14, 1.5);
  }
  // eye
  const ex = k === 'boar' || k === 'bear' ? 6 : k === 'lizard' ? 8 : 6; const ey = k === 'boar' ? -2 : -2;
  ctx.fillStyle = look.eye; ctx.beginPath(); ctx.arc(ex, ey, 2, 0, Math.PI * 2); ctx.fill();
  const eg = ctx.createRadialGradient(ex, ey, 0, ex, ey, 8); eg.addColorStop(0, rgba(look.eye, 0.5)); eg.addColorStop(1, rgba(look.eye, 0));
  ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(ex, ey, 8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (anim.flash > 0) { ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = rgba('#ffffff', anim.flash * 0.75); ctx.fillRect(-80, -90, 160, 100); }
  ctx.restore();
}
function leg(ctx, x, y, L, ang, col, k) {
  const w = k === 'boar' || k === 'bear' ? 8 : k === 'rat' ? 3.5 : 6;
  const knee = [x + Math.sin(ang) * L * 0.55, y + Math.cos(ang) * L * 0.55];
  const foot = [knee[0] + Math.sin(ang * 0.4) * L * 0.5, knee[1] + L * 0.5];
  seg(ctx, x, y, knee[0], knee[1], w, col); seg(ctx, knee[0], knee[1], foot[0], foot[1], w * 0.8, col);
  ctx.fillStyle = shade(col, -0.35); ctx.beginPath(); ctx.ellipse(foot[0] + 2, foot[1] - 1, w * 0.6, 2.2, 0, 0, Math.PI * 2); ctx.fill();
}

/** The hawk flies 70 units above its feet (x, y), bobbing; anim.portrait: its body at (x, y) itself, still (drawPortrait). */
export function drawHawk(ctx, x, y, s, look, anim) {
  const t = anim.t || 0; const flap = Math.sin(t * (anim.walk ? 11 : 7)) ;
  ctx.save(); ctx.translate(x, anim.portrait ? y : y - 70 * s + Math.sin(t * 2) * 4 * s); ctx.scale((anim.flip ? -1 : 1) * s * (look.size || 1), s * (look.size || 1));
  if (anim.act && anim.act.kind !== 'hit') { const p = clamp(anim.act.p, 0, 1); ctx.translate(Math.sin(p * Math.PI) * 30, Math.sin(p * Math.PI) * 30); }
  const wing = (dir) => { ctx.fillStyle = dir > 0 ? look.fur : shade(look.fur, -0.3); ctx.beginPath(); ctx.moveTo(-4, -2); ctx.quadraticCurveTo(-14, -26 * flap * dir - 6, -34, -18 * flap * dir - 2); ctx.quadraticCurveTo(-18, 2, -4, 4); ctx.fill(); };
  wing(-1);
  ctx.fillStyle = look.fur; ctx.beginPath(); ctx.ellipse(0, 0, 15, 7, -0.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = look.belly; ctx.beginPath(); ctx.ellipse(2, 3, 10, 3.5, -0.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = look.fur; ctx.beginPath(); ctx.arc(14, -4, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8c060'; ctx.beginPath(); ctx.moveTo(19, -5); ctx.lineTo(25, -2); ctx.lineTo(19, -1); ctx.fill();
  ctx.fillStyle = look.eye; ctx.beginPath(); ctx.arc(16, -5.5, 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = shade(look.fur, -0.2); ctx.beginPath(); ctx.moveTo(-14, -2); ctx.lineTo(-26, -6); ctx.lineTo(-26, 4); ctx.fill();
  wing(1);
  ctx.restore();
}

// ------------------------------------------------------------------ boss and shards
export function drawBoss(ctx, x, y, s, anim) {
  const t = anim.t || 0; const phase = anim.bossPhase || 1;
  const R = 120 * s;
  const cy = y - 210 * s + Math.sin(t * 0.8) * 8 * s;
  ctx.save();
  // corona
  const corona = phase === 3 ? '#ff7a5a' : '#ffd27a';
  for (let i = 0; i < 3; i++) {
    const r = R * (1.25 + i * 0.32 + Math.sin(t * 1.3 + i) * 0.03);
    const g = ctx.createRadialGradient(x, cy, R * 0.9, x, cy, r * 1.25);
    g.addColorStop(0, rgba(corona, 0.45 - i * 0.12)); g.addColorStop(1, rgba(corona, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, cy, r * 1.25, 0, Math.PI * 2); ctx.fill();
  }
  // rays
  ctx.save(); ctx.translate(x, cy); ctx.rotate(t * 0.05);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2; const len = R * (1.5 + 0.35 * Math.sin(t * 2 + i * 1.7));
    ctx.strokeStyle = rgba(corona, 0.12); ctx.lineWidth = 6 * s;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 1.05, Math.sin(a) * R * 1.05); ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len); ctx.stroke();
  }
  ctx.restore();
  // orbiting rings (observatory brass): back halves behind the star
  const ring = (i, front) => {
    ctx.save(); ctx.translate(x, cy); ctx.rotate(-0.35 + i * 0.7 + Math.sin(t * 0.2 + i) * 0.05); ctx.scale(1, 0.26);
    const rr = R * (1.5 + i * 0.28);
    ctx.strokeStyle = rgba('#c9a45a', front ? 0.85 : 0.45); ctx.lineWidth = (front ? 6 : 5) * s / 0.26 * 0.26;
    ctx.beginPath(); ctx.arc(0, 0, rr, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = rgba('#fff0c0', front ? 0.45 : 0.2); ctx.lineWidth = 1.5 * s; ctx.stroke();
    // a rune marker riding the ring
    const a = (t * (i ? -0.4 : 0.3) + i * 2) % (Math.PI * 2);
    const onFront = Math.sin(a) > 0;
    if (onFront === front) { ctx.fillStyle = rgba('#ffe6a0', 0.9); ctx.beginPath(); ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, 7 * s / 0.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  };
  ring(0, false); ring(1, false);
  // the dark star
  const core = ctx.createRadialGradient(x - R * 0.25, cy - R * 0.3, R * 0.05, x, cy, R);
  core.addColorStop(0, '#2a2140'); core.addColorStop(0.7, '#0a0812'); core.addColorStop(1, '#020104');
  ctx.fillStyle = core; ctx.beginPath(); ctx.arc(x, cy, R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = rgba(corona, 0.9); ctx.lineWidth = 2.5 * s; ctx.shadowColor = corona; ctx.shadowBlur = 25 * s;
  ctx.beginPath(); ctx.arc(x, cy, R, 0, Math.PI * 2); ctx.stroke(); ctx.shadowBlur = 0;
  // cracks of light
  ctx.strokeStyle = rgba('#9fd0ff', 0.55 + 0.25 * Math.sin(t * 3)); ctx.lineWidth = 2 * s;
  ctx.beginPath(); ctx.moveTo(x - R * 0.6, cy - R * 0.2); ctx.lineTo(x - R * 0.2, cy - R * 0.05); ctx.lineTo(x - R * 0.05, cy + R * 0.35); ctx.moveTo(x + R * 0.2, cy - R * 0.6); ctx.lineTo(x + R * 0.35, cy - R * 0.15); ctx.lineTo(x + R * 0.7, cy - R * 0.05); ctx.stroke();
  // the eye
  const look = Math.sin(t * 0.7) * R * 0.08;
  const eg = ctx.createRadialGradient(x - R * 0.25 + look, cy, 0, x - R * 0.25 + look, cy, R * 0.32);
  eg.addColorStop(0, rgba('#ffffff', 0.95)); eg.addColorStop(0.2, rgba(phase === 3 ? '#ff8a6a' : '#9fd0ff', 0.9)); eg.addColorStop(1, rgba('#9fd0ff', 0));
  ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(x - R * 0.25 + look, cy, R * 0.32, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#05030a'; ctx.beginPath(); ctx.ellipse(x - R * 0.25 + look, cy, R * 0.035, R * 0.14, 0, 0, Math.PI * 2); ctx.fill();
  ring(0, true); ring(1, true);
  // tendrils toward the ground
  ctx.strokeStyle = rgba('#120c20', 0.85); ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const sx = x - R * 0.6 + i * R * 0.3; ctx.lineWidth = (10 - i % 3 * 2) * s;
    ctx.beginPath(); ctx.moveTo(sx, cy + R * 0.85); ctx.quadraticCurveTo(sx + Math.sin(t * 1.5 + i) * 30 * s, cy + R * 1.5, sx + Math.sin(t + i) * 20 * s, y + 4 * s); ctx.stroke();
  }
  if (anim.flash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba('#ffffff', anim.flash * 0.35); ctx.beginPath(); ctx.arc(x, cy, R, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  return { cx: x, cy, R };
}

export function drawShard(ctx, x, y, s, anim) {
  const t = anim.t || 0; const fy = y - 70 * s + Math.sin(t * 2 + x) * 6 * s;
  ctx.save(); ctx.translate(x, fy); ctx.rotate(Math.sin(t + x) * 0.15); ctx.scale(s, s);
  if (anim.dead) { ctx.globalAlpha *= 1 - clamp(anim.dead, 0, 1); ctx.scale(1 + anim.dead, 1 + anim.dead); }
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 60);
  g.addColorStop(0, 'rgba(160,140,255,0.45)'); g.addColorStop(1, 'rgba(160,140,255,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 60, 0, Math.PI * 2); ctx.fill();
  const lg = ctx.createLinearGradient(-14, 0, 14, 0);
  lg.addColorStop(0, '#1a1430'); lg.addColorStop(0.5, '#4a3a8a'); lg.addColorStop(1, '#120e22');
  ctx.fillStyle = lg;
  ctx.beginPath(); ctx.moveTo(0, -42); ctx.lineTo(14, -6); ctx.lineTo(6, 34); ctx.lineTo(-8, 30); ctx.lineTo(-14, -4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(200,190,255,0.85)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.moveTo(0, -40); ctx.lineTo(2, 30); ctx.stroke();
  if (anim.flash > 0) { ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = rgba('#ffffff', anim.flash * 0.8); ctx.fillRect(-20, -50, 40, 90); }
  ctx.restore();
}

// ------------------------------------------------------------------ portraits
/** Draw a head-and-shoulders portrait of a look into a square canvas context. */
export function drawPortrait(ctx, size, look, kind = 'humanoid', extra = {}) {
  if (look && look.lantern && typeof document !== 'undefined') { lanternPortrait(ctx, size, look, kind, extra); return; }
  ctx.save();
  const bg = ctx.createRadialGradient(size * 0.5, size * 0.35, size * 0.1, size * 0.5, size * 0.5, size * 0.75);
  bg.addColorStop(0, extra.bg1 || '#3a3328'); bg.addColorStop(1, extra.bg2 || '#0d0b09');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, size, size);
  // the hawk flies above its feet: in a portrait its body sits in the frame, head and raised wing in view (BACKLOG 2026-11-12)
  if (kind === 'beast' && look && look.kind === 'hawk') drawHawk(ctx, size * 0.4, size * 0.6, size / 52, look, { t: 1, portrait: true });
  else if (kind === 'beast') drawBeast(ctx, size * 0.28, size * 1.02, size / 52, look, { t: 1 });
  else if (kind === 'boss') { ctx.save(); drawBoss(ctx, size * 0.55, size * 1.25, size / 300, { t: 1, bossPhase: 1 }); ctx.restore(); }
  else if (kind === 'shard') drawShard(ctx, size * 0.5, size * 1.15, size / 90, { t: 1 });
  else drawHumanoid(ctx, size * 0.44, size * 2.05, size / 50, look, { t: 1.3 });
  ctx.restore();
}

// ================================================================== Lantern Gouache (draft)
// docs/art/style-guide.md (draft; the rules below cite its sections), docs/art/README.md direction A, the proof slice
// docs/art/proof-slice-2026-11-25.md and art overhaul stage A0 (docs/specs/art-overhaul.md; D120, D184). Palette (style
// guide 2): dusk slate #27313b, fen green #5d7a5a, moss #8a9a5b, ochre #d9a441, lantern #f2c56b, paper #f1e3c0, umber
// #3d2c20, ink #2b2118, water #4f8a8b. No madder red: it is danger's alone (D120), so the Rogue's scarf is umber and no
// enemy wears red. Faces stay hidden or simple; eyes are small and do not glow. Rank is drawn: an elite is 1.3x (1.18
// today) with one oversized feature and a heavier shadow edge. Looks carry lantern: true; the features they add (cape,
// crown, jaw, sack, straw, ruff, the mooring post) exist only on these looks and only drawHumanoidL / drawBeastL draw them.
export const LANTERN_HERO_LOOKS = {
  rogue: { lantern: true, cloth: '#33404c', cloth2: '#4a5866', trim: '#d9a441', skin: '#d2a47c', hood: 'hood', scarf: '#6b5440', boots: '#211c1c', pants: '#2b3039',
    weapon: 'dagger', off: 'dagger', build: 0.98, metal: '#d9d6c6', eyes: '#f1e3c0', pauldron: '#4f5d6b', cloak: '#2b3640' },
  mage: { lantern: true, cloth: '#2f4f63', cloth2: '#4f8a8b', trim: '#d9a441', skin: '#d2a47c', hat: true, hair: '#ece2cc', beard: true, robe: true, boots: '#2b2118', pants: '#283c4c',
    weapon: 'staff', orb: '#f2c56b', build: 0.95, eyes: '#f1e3c0', wood: '#5e4128', pauldron: '#3c6474' },
  hunter: { lantern: true, cloth: '#7d8a4f', cloth2: '#6b4a2e', trim: '#d9a441', skin: '#d2a47c', hood: 'hood', cloak: '#4c6a4a', boots: '#3d2c20', pants: '#54432e',
    weapon: 'bow', quiver: true, build: 1.02, eyes: '#f1e3c0', wood: '#6b4a2e', pauldron: '#6b4a2e' },
};
export const LANTERN_PET_LOOKS = {
  ridgewolf: { lantern: true, kind: 'wolf', fur: '#8a8c8e', belly: '#d8cfba', eye: '#f2c56b', size: 0.82, ruff: '#b9b4a6' },
  thornback: { lantern: true, kind: 'boar', fur: '#6b4a2e', belly: '#9a7a56', eye: '#f2c56b', size: 0.86, spikes: true },
  duskcat: { lantern: true, kind: 'cat', fur: '#33384a', belly: '#4f566a', eye: '#d9c48a', size: 0.84 },
  stormhawk: { lantern: true, kind: 'hawk', fur: '#5b6f7c', belly: '#d8d4c4', eye: '#f2c56b', size: 0.9 },
};
// zone paint for enemies: farmland (zone 1: outlaws in umber leather, blight in straw and sackcloth, warm wild beasts) and
// wetlands (zone 2: reedfolk in fen green and reed straw, witchkin in water and dusk, fenbeasts in murk); other zones keep
// today's tints in the Lantern palette's values (zones 3-6 are stage A8)
const LANTERN_ZONE = {
  farmland: { cloth: '#6b5236', cloth2: '#8a6a44', trim: '#d9a441', skin: '#b8916a', metal: '#a9a596', wood: '#5a3f28', eyes: '#f1e3c0', glow: '#c9c46a', fur: '#8a7258' },
  wetlands: { cloth: '#3f5a4c', cloth2: '#5d7a5a', trim: '#b8a46a', skin: '#8a9a7a', metal: '#8a9a94', wood: '#3d3226', eyes: '#e8e4c8', glow: '#9fc7b4', fur: '#4f5a46' },
};

/** The hero's look for the art style on screen (theme.js artStyle): Lantern's or today's. */
export function heroLook(classId) {
  const L = artStyle() === 'lantern' ? LANTERN_HERO_LOOKS : HERO_LOOKS;
  return L[classId] || L.rogue;
}
/** The pet's look for the art style on screen (undefined for an unknown pet, as PET_LOOKS[id]). */
export function petLook(petId) { return (artStyle() === 'lantern' ? LANTERN_PET_LOOKS : PET_LOOKS)[petId]; }
/** A humanoid enemy's look for the art style on screen (enemyLook today). */
export function foeLook(arch, theme, rank, name = '') { return artStyle() === 'lantern' ? lanternEnemyLook(arch, theme, rank, name) : enemyLook(arch, theme, rank, name); }
/** A beast enemy's look for the art style on screen (beastLook today). */
export function foeBeastLook(theme, name = '', rank = 'normal') { return artStyle() === 'lantern' ? lanternBeastLook(theme, name, rank) : beastLook(theme, name, rank); }

/** Lantern enemy look: today's archetype rig in the zone's paint, the families of zones 1-2 drawn apart, the elite's feature. */
export function lanternEnemyLook(arch, theme, rank, name = '') {
  const Z = LANTERN_ZONE[theme];
  const old = enemyLook(arch, theme, rank, name);
  const big = rank === 'elite' || rank === 'rare' ? 1.3 : rank === 'dboss' ? 1.45 : 1;
  const base0 = { ...old, lantern: true, build: (old.build || 1) / (rank === 'elite' || rank === 'rare' ? 1.18 : rank === 'dboss' ? 1.42 : 1) * big };
  if (!Z) return { ...base0, eyes: '#f1e3c0', glow: mix(old.glow || '#ffffff', '#f1e3c0', 0.5), handGlow: old.handGlow ? mix(old.handGlow, '#f1e3c0', 0.4) : undefined };
  const n = name.toLowerCase();
  const base = { ...base0, skin: Z.skin, eyes: Z.eyes, glow: Z.glow, metal: Z.metal, wood: Z.wood, boots: shade(Z.cloth, -0.45), pants: shade(Z.cloth, -0.3) };
  switch (arch) {
    case 'brute': {
      const b = { ...base, cloth: shade(Z.cloth, -0.1), cloth2: Z.cloth2, trim: shade(Z.cloth2, -0.25), weapon: theme === 'farmland' ? 'post' : 'club', jaw: true, postLen: theme === 'farmland' ? 0.85 : 1 };
      if (/king|drowned/.test(n)) return { ...b, skin: '#7f8f70', crown: true, cape: '#2f4a4c', weapon: 'post', postLen: 1.25, rope: true, trim: '#6b4a2e' };
      return b;
    }
    case 'skulker': return { ...base, cloth: shade(Z.cloth, -0.25), cloth2: Z.cloth, trim: Z.trim, cloak: shade(Z.cloth2, -0.2) };
    case 'caster':
      if (/scarecrow|hexer|marrow|straw/.test(n)) return { ...base, cloth: '#5e4a34', cloth2: '#7a6446', trim: '#c9a85a', hood: null, sack: '#cdb98e', straw: '#d9b45a', handGlow: '#c9c46a', robe: true, float: false, crouch: 0.06 };
      return { ...base, cloth: theme === 'wetlands' ? '#2f4a52' : shade(Z.cloth, -0.2), cloth2: theme === 'wetlands' ? '#4f6a7a' : Z.cloth2, trim: Z.trim, handGlow: Z.glow };
    case 'guardian': return { ...base, cloth: mix(Z.metal, Z.cloth, 0.4), cloth2: Z.metal, trim: Z.trim };
    case 'mender': return { ...base, cloth: mix(Z.cloth2, '#f1e3c0', 0.35), cloth2: mix(Z.cloth2, '#f1e3c0', 0.55), trim: Z.trim, orb: '#f2c56b' };
    default: return { ...base, cloth: Z.cloth, cloth2: Z.cloth2, trim: Z.trim };
  }
}

/** Lantern beast look: warm or murky fur by zone, a lit ruff on wolves and hounds, eyes that do not glow. */
export function lanternBeastLook(theme, name = '', rank = 'normal') {
  const old = beastLook(theme, name, rank); const Z = LANTERN_ZONE[theme];
  const n = name.toLowerCase();
  const big = rank === 'elite' || rank === 'rare' ? 1.3 : rank === 'dboss' ? 1.5 : 1; const oldBig = rank === 'elite' || rank === 'rare' ? 1.25 : rank === 'dboss' ? 1.5 : 1;
  let fur = Z ? Z.fur : old.fur;
  if (/wolf|hound/.test(n)) fur = theme === 'wetlands' ? '#5f6660' : '#8a857a';
  if (/boar|hog/.test(n)) fur = '#6b4a2e';
  return { ...old, lantern: true, fur, belly: mix(fur, '#f1e3c0', 0.35), eye: '#f2c56b', size: old.size / oldBig * big, ruff: old.kind === 'wolf' ? mix(fur, '#f1e3c0', 0.3) : null, glowCracks: null };
}

// ------------------------------------------------------------------ Lantern paint kit (style guide 3, 4)
// The shading is part of the drawing (A0; the proof slice painted a finished sprite in extra canvas passes instead). Each
// shape is filled once with a band gradient along the key light (bands(): from the side away from the light to the side
// toward it): a darker edge value of its own hue, the base, a warm lit value. The bands have soft inner edges and lie
// inside the shape, so a shape never grows and nothing reads as an outline. A limb segment takes its bands across its
// width, on its normal, so they run along the limb. A mass (torso, robe, cloak, cape, a beast's body) then gets one fill
// of the glaze pattern (glazeCanvas): the glaze toward the shadow side of the figure, the contact shade at the feet, a
// faint lit tint and gouache grain, anchored to the actor so it does not swim. Smaller parts take the glaze mixed into
// their colour where they stand (glazed()). Colours are cached; a gradient is built per shape per frame (no sprites).
/** Band widths in the actor's own units (about 1.5 screen px each at 768 high), the soft inner edge, the light's rise. */
const LP = { edge: 2, edgeHeavy: 3, lit: 1.3, soft: 0.7, rise: -0.32 };
/** The key light of a portrait, or of an actor drawn without one: from the right, farmland's colours (art-world.js key). */
export const DEFAULT_KEY = Object.freeze({ dir: 1, lit: '#f6d48a', shade: '#3a2638' });
const turn = ([x, y], a) => { const c = Math.cos(a); const s = Math.sin(a); return [x * c - y * s, x * s + y * c]; };

/**
 * The paint kit of one Lantern actor this frame. anim.light: { dir (+1: the key light is to the right of the actor on
 * screen, -1: to the left), lit, shade (the light's warm and shadow colours, art-world.js LANTERN_THEMES key), heavy (an
 * elite's heavier shadow edge) }; anim.flatPaint: one flat fill per shape (an actor drawn see-through: stealth, a fading
 * body). rot: the rotation already set on ctx in the actor's frame (a fall), so the light keeps its direction on screen.
 */
function paintKit(ctx, anim, kind, b, rot = 0) {
  const Lt = anim.light || DEFAULT_KEY;
  const lx = (Lt.dir < 0 ? -1 : 1) * (anim.flip ? -1 : 1);
  const n = Math.hypot(1, LP.rise);
  const K = { ctx, kind, lx, bx: kind === 'humanoid' ? b : 1, Lt, heavy: !!Lt.heavy, d: Lt.heavy ? LP.edgeHeavy : LP.edge, e: LP.lit,
    flat: !!anim.flatPaint, L: turn([lx / n, LP.rise / n], -rot), at: null, glaze: null };
  if (!K.flat) K.glaze = glazeFill(ctx, K);
  return K;
}
/** The kit inside a nested frame turned by rot (a weapon, a hat): the light turned back; the glaze is read at `at`. */
const within = (K, rot, at) => ({ ...K, L: turn(K.L, -rot), at });

// the glaze and grain of a mass, by rig: the box it covers (actor units, feet at y 0), the half width the glaze spans (x
// the build, for a humanoid), the height of the contact shade over the feet, texture px per unit, grain strokes
const GLAZE = {
  humanoid: { x0: -60, x1: 60, y0: -170, y1: 10, span: 26, contact: 31, res: 2.5, grain: 300 },
  beast: { x0: -80, x1: 80, y0: -90, y1: 10, span: 46, contact: 30, res: 2.5, grain: 220 },
  hawk: { x0: -45, x1: 45, y0: -40, y1: 30, span: 30, contact: 0, res: 2.5, grain: 70 },
};
const glazeTex = new Map(); const glazePat = new WeakMap();
/** The glaze texture of a rig under a light (built once per rig, side and colours; about 0.1 to 0.5 MB each). */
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
/** The glaze pattern for this kit on ctx (one per context and texture), set to the actor's frame and build. */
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
  if (!v) { v = mix(mix(col, K.Lt.lit, ql / 32), K.Lt.shade, qs / 32); if (glazedCache.size > 4000) glazedCache.clear(); glazedCache.set(key, v); }
  return v;
}
/** A colour's values under the kit's light (style guide 3): the darker edge, the lit edge, the deep of a far limb. */
function tones(K, col) {
  const key = `${col}|${K.Lt.lit}|${K.Lt.shade}|${K.heavy ? 1 : 0}`;
  let t = toneCache.get(key);
  if (!t) {
    t = typeof col !== 'string' || col[0] !== '#' ? { edge: col, lit: col, deep: col } : {
      edge: K.heavy ? mix(shade(col, -0.46), K.Lt.shade, 0.4) : mix(shade(col, -0.3), K.Lt.shade, 0.3),
      lit: mix(shade(col, 0.16), K.Lt.lit, 0.45),
      deep: mix(shade(col, -0.2), K.Lt.shade, 0.18),
    };
    if (toneCache.size > 4000) toneCache.clear();
    toneCache.set(key, t);
  }
  return t;
}
/**
 * The three values of a paint under a key light (style guide 2.2), for code outside the rigs (the A1 icons, the style
 * sheet): { base, edge, lit, deep }. light: { lit, shade } (DEFAULT_KEY: zone 1's sun); heavy: an elite's edge.
 */
export function paintTones(col, light = DEFAULT_KEY, heavy = false) { return { base: col, ...tones({ Lt: light, heavy: !!heavy }, col) }; }
/**
 * The band gradient of a shape whose extent along the kit's light runs from p0 to p1 (in the same frame as the light):
 * the edge band K.d wide on the far side, the lit band K.e wide on the near side (none for a far part: its deep value
 * instead of base and lit), each with a soft inner edge.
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

/** A Path2D with its middle and its extent along the kit's light (p0..p1), for pShape and pStroke. */
function shape(K) {
  const p = new Path2D(); const [lx, ly] = K.L; let p0 = Infinity; let p1 = -Infinity; let n = 0; let sx = 0; let sy = 0; let px = 0; let py = 0;
  const add = (x, y, h = 0) => { const q = x * lx + y * ly; if (q - h < p0) p0 = q - h; if (q + h > p1) p1 = q + h; sx += x; sy += y; n++; };
  const S = {
    p,
    m(x, y) { p.moveTo(x, y); add(x, y); px = x; py = y; return S; },
    l(x, y) { p.lineTo(x, y); add(x, y); px = x; py = y; return S; },
    q(qx, qy, x, y) { p.quadraticCurveTo(qx, qy, x, y); add((px + 2 * qx + x) / 4, (py + 2 * qy + y) / 4); add(x, y); px = x; py = y; return S; },
    rect(x, y, w, h) { p.rect(x, y, w, h); add(x, y); add(x + w, y); add(x + w, y + h); add(x, y + h); return S; },
    ell(x, y, rx, ry, rot = 0) {
      p.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
      const c = Math.cos(rot); const s = Math.sin(rot);
      add(x, y, Math.hypot(rx * (lx * c + ly * s), ry * (ly * c - lx * s))); return S;
    },
    z() { p.closePath(); return S; },
    mid() { return n ? [sx / n, sy / n] : [0, 0]; },
    get p0() { return p0; },
    get p1() { return p1; },
  };
  return S;
}

/**
 * Paint a filled shape. mode: 'mass' (the bands, then the glaze pattern), 'part' (the bands on a base with the glaze of
 * its middle mixed in), 'far' (edge band and a deep value: a far limb in shade), 'flat' (one plain fill). over(): drawn
 * on the shape before the glaze (a belly on a body, a belt on a torso).
 */
function pShape(K, S, col, mode = 'part', over = null) {
  const c = K.ctx; const [cx, cy] = S.mid();
  const base = mode === 'mass' && !K.flat ? col : glazed(K, col, ...(K.at || [cx, cy]));
  if (K.flat || mode === 'flat' || !(S.p1 > S.p0)) c.fillStyle = base;
  else { const [lx, ly] = K.L; c.fillStyle = bands(K, base, lx * S.p0, ly * S.p0, lx * S.p1, ly * S.p1, S.p1 - S.p0, mode); }
  c.fill(S.p);
  if (over) over();
  if (mode === 'mass' && K.glaze && !K.flat) { c.fillStyle = K.glaze; c.fill(S.p); }
}
/** Paint a straight capsule (a limb segment): one stroke, its bands across its width on the normal toward the light. */
function pSeg(K, ax, ay, bx, by, w, col, mode = 'part') {
  const c = K.ctx; const base = glazed(K, col, ...(K.at || [(ax + bx) / 2, (ay + by) / 2]));
  c.lineCap = 'round'; c.lineWidth = Math.max(0.3, w);
  if (K.flat || mode === 'flat') c.strokeStyle = base;
  else {
    let nx = ay - by; let ny = bx - ax; const len = Math.hypot(nx, ny);
    if (len < 1e-6) { [nx, ny] = K.L; } else { nx /= len; ny /= len; if (nx * K.L[0] + ny * K.L[1] < 0) { nx = -nx; ny = -ny; } }
    const mx = (ax + bx) / 2; const my = (ay + by) / 2; const h = w / 2;
    c.strokeStyle = bands(K, base, mx - nx * h, my - ny * h, mx + nx * h, my + ny * h, w, mode);
  }
  c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
}
/** Paint a curved stroke (a tail, a scarf, a bow): its bands along the light across the curve's own extent. */
function pStroke(K, S, w, col, mode = 'part') {
  const c = K.ctx; const [cx, cy] = S.mid(); const base = glazed(K, col, ...(K.at || [cx, cy]));
  c.lineCap = 'round'; c.lineWidth = Math.max(0.3, w);
  if (K.flat || mode === 'flat') c.strokeStyle = base;
  else {
    const [lx, ly] = K.L; const p0 = S.p0 - w / 2; const p1 = S.p1 + w / 2;
    c.strokeStyle = bands(K, base, lx * p0, ly * p0, lx * p1, ly * p1, Math.max(w, p1 - p0), mode);
  }
  c.stroke(S.p);
}
const limbL = (K, a, b, c, w1, w2, col, mode) => { pSeg(K, a[0], a[1], b[0], b[1], w1, col, mode); pSeg(K, b[0], b[1], c[0], c[1], w2, col, mode); };

// ------------------------------------------------------------------ Lantern humanoid
/**
 * A humanoid in Lantern Gouache: today's rig (pose()) and shapes, painted as drawn. anim as drawHumanoid's, plus light and
 * flatPaint (paintKit). Smooth: every pose is drawn from the clock and the action's progress as it is, every frame.
 */
export function drawHumanoidL(ctx, x, y, s, look, anim) {
  const P = pose(look, anim);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(anim.flip ? -s : s, s);
  const fall = anim.dead ? -ease.out(clamp(anim.dead, 0, 1)) * 1.45 : 0;
  if (fall) ctx.rotate(fall);
  const b = P.b; const C = look;
  const K = paintKit(ctx, anim, 'humanoid', b, fall);
  ctx.lineJoin = 'round';

  // back: Bargh's drowned cape, the cloak, the quiver, the scarf's tail
  if (C.cape) capeL(K, P, C, anim, b);
  if (C.cloak) {
    const sway = Math.sin((anim.t || 0) * 2 + P.ph) * 3 + (P.walk ? 8 : 0);
    pShape(K, shape(K).m(P.sh[0] - 2, P.sh[1] - 3).q(P.hip[0] - 18 - sway, P.hip[1] - 6, P.hip[0] - 14 - sway * 1.4, P.hip[1] + 22)
      .l(P.hip[0] - 2 - sway * 0.6, P.hip[1] + 18).q(P.hip[0] + 2, P.hip[1] - 4, P.sh[0] + 4, P.sh[1] - 2).z(), shade(C.cloak, -0.1), 'mass');
  }
  if (C.quiver) {
    const qa = -0.5 + P.lean;
    ctx.save(); ctx.translate(P.sh[0] - 7, P.sh[1] + 2); ctx.rotate(qa);
    const Kq = within(K, qa, [P.sh[0] - 7, P.sh[1] + 12]); pShape(Kq, shape(Kq).rect(-4, -4, 8, 26), '#5a3a22', 'part');
    ctx.fillStyle = '#e8dcc0'; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 2.4, -4); ctx.lineTo(i * 2.4 - 1.6, -11); ctx.lineTo(i * 2.4 + 1.6, -11); ctx.fill(); }
    ctx.restore();
  }
  if (C.scarf) {
    const sway = Math.sin((anim.t || 0) * 3 + P.ph) * 3;
    pStroke(K, shape(K).m(P.neck[0] - 1, P.neck[1] + 2).q(P.neck[0] - 12, P.neck[1] + 4 + sway, P.neck[0] - 22 - (P.walk ? 6 : 0), P.neck[1] + 10 + sway * 2), 4.5, shade(C.scarf, -0.15));
  }

  // far side, in shade
  limbL(K, P.legF.hip, P.legF.knee, P.legF.foot, (C.robe ? 8 : 10.5) * b, (C.robe ? 7 : 8.5) * b, C.pants || C.cloth, 'far');
  bootL(K, P.legF.foot, C.boots || '#222222', b, 'far');
  limbL(K, P.armF.sh, P.armF.el, P.armF.hand, 8.5 * b, 7 * b, C.armored ? C.cloth2 : C.cloth, 'far');
  pShape(K, shape(K).ell(P.armF.hand[0], P.armF.hand[1], 4 * b, 4 * b), C.bare ? C.skin : (C.gloves || C.skin), 'far');
  if (C.off === 'shield') shieldL(K, P.armF.hand, C, b);
  if (C.off === 'dagger') daggerL(K, P.armF.hand, P.fs + P.fe, C, b * 0.9, true);
  if (C.weapon === 'bow') bowL(K, P.armF.hand, P.armN.hand, C, anim);

  // torso: a mass; the harness, plates, trim and belt laid on it before its glaze
  const hx = P.hip[0]; const hy = P.hip[1]; const nx = P.neck[0]; const ny = P.neck[1];
  const sw = 14 * b; const ww = 10.5 * b; const hw = 12 * b;
  const torso = shape(K).m(nx - sw, ny + 3).q(nx, ny - 2, nx + sw, ny + 3).q((nx + hx) / 2 + ww + 1, (ny + hy) / 2, hx + hw, hy + 2)
    .l(hx - hw, hy + 2).q((nx + hx) / 2 - ww - 1, (ny + hy) / 2, nx - sw, ny + 3).z();
  pShape(K, torso, C.bare ? C.skin : C.cloth, 'mass', () => {
    if (C.bare) { ctx.strokeStyle = C.trim; ctx.lineWidth = 3 * b; ctx.beginPath(); ctx.moveTo(nx - sw * 0.8, ny + 4); ctx.lineTo(hx + hw * 0.8, hy - 2); ctx.stroke(); }
    if (C.armored) {
      ctx.strokeStyle = rgba('#2b2118', 0.3); ctx.lineWidth = 1.2;
      for (let i = 1; i < 4; i++) { const yy = ny + (hy - ny) * (i / 4); ctx.beginPath(); ctx.moveTo(hx - hw + 2, yy); ctx.quadraticCurveTo(hx + 2, yy + 3, hx + hw - 2, yy); ctx.stroke(); }
    }
    ctx.strokeStyle = C.trim; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(nx + 2, ny + 2); ctx.lineTo(hx + 2, hy); ctx.stroke();
    ctx.fillStyle = shade(C.cloth2 || C.cloth, -0.35); ctx.fillRect(hx - hw + 1.5, hy - 6, hw * 2 - 3, 4.5);
    ctx.fillStyle = C.trim; ctx.fillRect(hx + 1, hy - 6.5, 4, 5.5);
  });
  if (C.pads) for (const sx of [-1, 1]) pShape(K, shape(K).ell(nx + sx * sw * 0.8, ny + 4, 7 * b, 5 * b), sx > 0 ? C.cloth2 : shade(C.cloth2, -0.3), sx > 0 ? 'part' : 'far');

  // robe skirt (mage, caster, mender) or the near leg
  if (C.robe) {
    const sway = P.walk ? Math.sin(P.ph) * 4 : Math.sin((anim.t || 0) * 1.5) * 1.2;
    const footY = Math.max(P.legN.foot[1], P.legF.foot[1]);
    const robe = shape(K).m(hx - hw, hy - 2).l(hx + hw, hy - 2).q(hx + hw + 6, (hy + footY) / 2, hx + hw + 9 + sway, footY - 4)
      .q(hx, footY + 1, hx - hw - 8 + sway * 0.5, footY - 3).q(hx - hw - 5, (hy + footY) / 2, hx - hw, hy - 2).z();
    pShape(K, robe, C.cloth, 'mass', () => {
      ctx.strokeStyle = C.trim; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(hx + hw + 9 + sway, footY - 4); ctx.quadraticCurveTo(hx, footY + 1, hx - hw - 8 + sway * 0.5, footY - 3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(hx + 2, hy); ctx.lineTo(hx + 4 + sway * 0.4, footY - 2); ctx.stroke();
    });
  } else limbL(K, P.legN.hip, P.legN.knee, P.legN.foot, 10.5 * b, 8.5 * b, C.pants || C.cloth, 'part');
  bootL(K, P.legN.foot, C.boots || '#222222', b, 'part');

  headL(K, P, C, anim, b);

  // near arm and weapon
  if (C.weapon === 'staff') staffL(K, P.armN.hand, C, anim, b);
  limbL(K, P.armN.sh, P.armN.el, P.armN.hand, 8.5 * b, 7 * b, C.armored ? C.cloth2 : C.bare ? C.skin : C.cloth, 'part');
  if (C.pauldron) pShape(K, shape(K).ell(P.armN.sh[0] + 1, P.armN.sh[1] + 1, 7.5 * b, 5.5 * b, 0.3), C.pauldron, 'part');
  pShape(K, shape(K).ell(P.armN.hand[0], P.armN.hand[1], 4 * b, 4 * b), C.bare ? C.skin : (C.gloves || C.skin), 'part');
  if (C.weapon === 'dagger') daggerL(K, P.armN.hand, P.ns + P.ne, C, b, false);
  if (C.weapon === 'club') clubL(K, P.armN.hand, P.ns + P.ne, C, b);
  if (C.weapon === 'post') mooringPostL(K, P.armN.hand, P.ns + P.ne, C, b);
  if (C.straw) for (const hnd of [P.armN.hand, P.armF.hand]) strawTuft(ctx, hnd, C, b);
  if (C.weapon === 'sword') swordL(K, P.armN.hand, P.ns + P.ne, C, b);
  if (C.handGlow) for (const hnd of [P.armN.hand, P.armF.hand]) glowBall(ctx, hnd[0] + 2, hnd[1], 7 + Math.sin((anim.t || 0) * 5) * 1.5, C.handGlow);

  if (anim.flash > 0) { // scene.js flashes through drawFlashed; this is for a caller that passes flash
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = rgba('#ffffff', anim.flash * 0.75);
    ctx.fillRect(-60, -140, 140, 160);
  }
  ctx.restore();
}

function bootL(K, f, col, b, mode) {
  pShape(K, shape(K).m(f[0] - 5.5 * b, f[1] - 8).l(f[0] + 5 * b, f[1] - 8).q(f[0] + 13 * b, f[1] - 4, f[0] + 12 * b, f[1] + 1).l(f[0] - 6 * b, f[1] + 1).z(), col, mode);
}

function headL(K, P, C, anim, b) {
  const ctx = K.ctx; const [x, y] = P.head; const r = 10.6 * Math.sqrt(b);
  if (C.sack) { sackHeadL(K, x, y, r, C, anim); return; }
  if (C.crown || C.jaw) { bruteHeadL(K, x, y, r, C); return; }
  if (C.helm) {
    pShape(K, shape(K).ell(x, y, r * 1.1, r * 1.1), C.metal, 'part');
    ctx.fillStyle = '#15161a'; ctx.fillRect(x + 1, y - 2, r, 3.5);
    ctx.fillStyle = C.eyes; ctx.fillRect(x + r * 0.55, y - 1.5, 3, 2);
    pShape(K, shape(K).m(x - 3, y - r * 1.05).q(x - 14, y - r * 1.9, x - 18, y - r * 1.2).l(x - 2, y - r * 0.7).z(), C.trim, 'part');
    return;
  }
  pShape(K, shape(K).ell(x, y, r, r), C.skin, 'part');
  if (C.bare) { // brute: heavy brow, tusks
    ctx.fillStyle = shade(C.skin, -0.35); ctx.fillRect(x - 2, y - 4, r + 2, 3);
    ctx.fillStyle = C.eyes; ctx.fillRect(x + r * 0.45, y - 2, 2.5, 2);
    ctx.fillStyle = '#efe6cf'; ctx.beginPath(); ctx.moveTo(x + r * 0.6, y + 4); ctx.lineTo(x + r * 0.75, y - 1); ctx.lineTo(x + r * 0.95, y + 4); ctx.fill();
    return;
  }
  if (C.hat) { // face, hair and a wide-brimmed hat
    pShape(K, shape(K).m(x - r * 0.9, y - r * 0.5).q(x - r * 1.5, y + r * 0.9, x - r * 0.9, y + r * 1.8).l(x - r * 0.1, y + r * 0.9).z(), C.hair || '#d8d4cc', 'part');
    ctx.fillStyle = '#2a1d14'; ctx.fillRect(x + r * 0.3, y - r * 0.15, 2.4, 2.4); ctx.fillRect(x + r * 0.72, y - r * 0.15, 2.2, 2.2);
    ctx.fillStyle = shade(C.skin, -0.25); ctx.beginPath(); ctx.moveTo(x + r * 0.95, y - r * 0.05); ctx.lineTo(x + r * 1.18, y + r * 0.3); ctx.lineTo(x + r * 0.9, y + r * 0.35); ctx.fill();
    if (C.beard) pShape(K, shape(K).m(x - r * 0.2, y + r * 0.45).q(x + r * 0.5, y + r * 1.9, x + r * 0.95, y + r * 0.5).z(), C.hair, 'part');
    const tilt = Math.sin((anim.t || 0) * 1.3) * 0.03 - 0.08;
    ctx.save(); ctx.translate(x, y - r * 0.55); ctx.rotate(tilt);
    const Kh = within(K, tilt, [x, y - r * 0.55]);
    pShape(Kh, shape(Kh).ell(0, 0, r * 2.05, r * 0.42), C.cloth, 'part');
    pShape(Kh, shape(Kh).m(-r * 1.05, -r * 0.1).q(-r * 0.6, -r * 1.6, -r * 0.1, -r * 2.5).q(-r * 0.6, -r * 2.9, -r * 1.7, -r * 2.6)
      .q(-r * 0.2, -r * 2.2, r * 0.25, -r * 2.05).q(r * 0.8, -r * 1.2, r * 1.05, -r * 0.1).z(), C.cloth, 'part');
    ctx.fillStyle = C.trim; ctx.beginPath(); ctx.moveTo(-r * 1.0, -r * 0.18); ctx.quadraticCurveTo(0, -r * 0.55, r * 1.0, -r * 0.18); ctx.lineTo(r * 0.98, -r * 0.48); ctx.quadraticCurveTo(0, -r * 0.85, -r * 0.95, -r * 0.48); ctx.closePath(); ctx.fill();
    ctx.restore();
    return;
  }
  if (C.hood === 'hood' || C.hood === 'cowl') {
    const hc = C.hood === 'cowl' ? C.cloth2 || C.cloth : C.cloak || C.cloth;
    pShape(K, shape(K).m(x - r * 1.25, y + r * 0.9).q(x - r * 1.5, y - r * 0.9, x - r * 0.3, y - r * 1.35).q(x + r * 1.1, y - r * 1.4, x + r * 1.15, y - r * 0.2).l(x + r * 0.95, y + r * 0.9).z(), shade(hc, -0.05), 'part');
    // face opening in shadow
    ctx.fillStyle = 'rgba(10,8,12,0.78)';
    ctx.beginPath(); ctx.ellipse(x + r * 0.45, y + r * 0.05, r * 0.55, r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.eyes;
    const blink = Math.sin((anim.t || 0) * 0.9) > 0.985 ? 0.3 : 1;
    ctx.fillRect(x + r * 0.42, y - r * 0.12, 2.4, 1.6 * blink); ctx.fillRect(x + r * 0.78, y - r * 0.12, 2.0, 1.5 * blink);
    if (C.scarf) pShape(K, shape(K).ell(x + r * 0.35, y + r * 0.62, r * 0.85, r * 0.4, 0.1), C.scarf, 'part');
  } else {
    ctx.fillStyle = '#2b1d14'; ctx.beginPath(); ctx.arc(x - 1, y - 2, r * 0.95, Math.PI * 0.9, Math.PI * 2.05); ctx.fill();
    ctx.fillStyle = '#1a1210'; ctx.fillRect(x + r * 0.45, y - 1, 2, 2);
  }
}

// weapons: each in its own turned frame (within(): the light turned back, the glaze read at the hand)
function daggerL(K, h, ang, C, b, far) {
  const ctx = K.ctx; const rot = -ang + Math.PI;
  ctx.save(); ctx.translate(h[0], h[1]); ctx.rotate(rot);
  const Kd = within(K, rot, h); pShape(Kd, shape(Kd).m(-2 * b, -2).l(0, -20 * b).l(2 * b, -2).z(), C.metal || '#d8dde3', far ? 'far' : 'part');
  ctx.fillStyle = C.trim || '#8a6a3a'; ctx.fillRect(-4 * b, -2, 8 * b, 2.5); ctx.fillStyle = '#3a2a1a'; ctx.fillRect(-1.3, 0, 2.6, 6);
  ctx.restore();
}
function swordL(K, h, ang, C, b) {
  const ctx = K.ctx; const rot = -ang + Math.PI;
  ctx.save(); ctx.translate(h[0], h[1]); ctx.rotate(rot);
  const Ks = within(K, rot, h); pShape(Ks, shape(Ks).rect(-2.2 * b, -40 * b, 4.4 * b, 38 * b), C.metal, 'part');
  ctx.fillStyle = C.trim; ctx.fillRect(-7 * b, -3, 14 * b, 3); ctx.fillStyle = '#3a2a1a'; ctx.fillRect(-1.5, 0, 3, 7);
  ctx.restore();
}
function clubL(K, h, ang, C, b) {
  const ctx = K.ctx; const rot = -ang + Math.PI;
  ctx.save(); ctx.translate(h[0], h[1]); ctx.rotate(rot);
  const Kc = within(K, rot, h); pShape(Kc, shape(Kc).m(-2.5, 2).l(-6 * b, -34 * b).q(0, -42 * b, 6 * b, -34 * b).l(2.5, 2).z(), C.wood, 'part');
  ctx.fillStyle = '#c8c0b0'; for (const [dx, dy] of [[-5, -26], [4, -30], [-1, -36]]) { ctx.beginPath(); ctx.moveTo(dx * b, dy * b); ctx.lineTo(dx * b + (dx > 0 ? 5 : -5), dy * b - 2); ctx.lineTo(dx * b, dy * b - 4); ctx.fill(); }
  ctx.restore();
}
function shieldL(K, h, C, b) {
  const ctx = K.ctx;
  ctx.save(); ctx.translate(h[0] + 3, h[1] - 4);
  const S = shape(K).m(-11 * b, -16 * b).l(11 * b, -16 * b).l(10 * b, 4 * b).q(0, 18 * b, -10 * b, 4 * b).z();
  pShape(within(K, 0, [h[0] + 3, h[1] - 4]), S, C.trim, 'far');
  ctx.strokeStyle = C.metal; ctx.lineWidth = 2.2; ctx.stroke(S.p);
  ctx.fillStyle = C.metal; ctx.beginPath(); ctx.arc(0, -3 * b, 3 * b, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function staffL(K, h, C, anim, b) {
  const ctx = K.ctx; const top = [h[0] + 6, h[1] - 52 * b]; const bot = [h[0] - 4, h[1] + 30 * b];
  pSeg(K, bot[0], bot[1], top[0], top[1], 3.4 * b, C.wood || '#6a4a2c', 'part');
  ctx.strokeStyle = C.trim; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(top[0], top[1] - 3, 6 * b, Math.PI * 0.15, Math.PI * 0.85, true); ctx.stroke();
  const pulse = 1 + Math.sin((anim.t || 0) * 3) * 0.12 + (anim.act && anim.act.kind === 'cast' ? Math.sin(clamp(anim.act.p, 0, 1) * Math.PI) * 0.9 : 0);
  glowBall(ctx, top[0], top[1] - 5, 5 * b * pulse, C.orb || '#f2c56b');
}
function bowL(K, hf, hn, C, anim) {
  const ctx = K.ctx;
  const drawn = anim.act && anim.act.kind === 'shoot' ? clamp(anim.act.p, 0, 1) : 0;
  const pull = drawn < 0.6 ? ease.out(drawn / 0.6) : 0;
  ctx.save(); ctx.translate(hf[0], hf[1]);
  const Kb = within(K, 0, hf); pStroke(Kb, shape(Kb).m(-4, -30).q(10, 0, -4, 30), 3.4, C.wood || '#7a5230', 'part');
  const sx = -4 - pull * 18;
  ctx.strokeStyle = '#e8e2d0'; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.moveTo(-4, -30); ctx.lineTo(sx, 0); ctx.lineTo(-4, 30); ctx.stroke();
  if (pull > 0.05) { ctx.strokeStyle = '#d8c8a0'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(16, 0); ctx.stroke(); ctx.fillStyle = '#d9d6c6'; ctx.beginPath(); ctx.moveTo(16, -2); ctx.lineTo(21, 0); ctx.lineTo(16, 2); ctx.fill(); }
  ctx.restore();
}

// ------------------------------------------------------------------ Lantern features (on Lantern looks only)
/** Bargh's waterlogged cape: long, heavy, a ragged hem that drips; it hangs behind the body (a mass). */
function capeL(K, P, C, anim, b) {
  const ctx = K.ctx; const t = anim.t || 0; const sway = Math.sin(t * 1.4 + P.ph) * 2 + (P.walk ? 5 : 0);
  const footY = Math.max(P.legN.foot[1], P.legF.foot[1]);
  const top = [P.sh[0] - 4 * b, P.sh[1] - 2];
  const S = shape(K).m(top[0] + 10 * b, top[1] - 2).q(P.hip[0] - 22 * b - sway, P.hip[1] - 10, P.hip[0] - 26 * b - sway * 1.3, footY - 6);
  const hem = [[-26, -6], [-21, 1], [-16, -4], [-11, 2], [-6, -5], [-1, 0], [4, -6]];
  for (const [dx, dy] of hem) S.l(P.hip[0] + dx * b - sway * (1 - (dx + 26) / 30), footY + dy);
  S.q(P.hip[0] + 2 * b, P.hip[1], top[0] + 12 * b, top[1]).z();
  pShape(K, S, C.cape, 'mass', () => {
    ctx.fillStyle = rgba(shade(C.cape, 0.25), 0.5);
    ctx.beginPath(); ctx.moveTo(top[0] + 6 * b, top[1]); ctx.quadraticCurveTo(P.hip[0] - 12 * b - sway, P.hip[1] - 8, P.hip[0] - 14 * b - sway, footY - 14); ctx.lineTo(P.hip[0] - 9 * b - sway, footY - 12); ctx.quadraticCurveTo(P.hip[0] - 6 * b, P.hip[1] - 8, top[0] + 10 * b, top[1]); ctx.fill();
  });
  ctx.fillStyle = rgba('#4f8a8b', 0.8);
  for (let i = 0; i < 4; i++) { const dx = -24 + i * 7; const k = ((t * 0.7 + i * 0.37) % 1); ctx.beginPath(); ctx.ellipse(P.hip[0] + dx * b - sway, footY + 3 + k * 7, 1.3, 2.2, 0, 0, Math.PI * 2); ctx.fill(); }
}
/** A mooring post as a club: a squared timber (a dark and a lit face) with an iron band and, on Bargh's, a coil of rope. */
function mooringPostL(K, h, ang, C, b) {
  const ctx = K.ctx; const L = 44 * b * (C.postLen || 1); const w = 6.5 * b * Math.sqrt(C.postLen || 1);
  const rot = -ang + Math.PI; const Kp = within(K, rot, h);
  ctx.save(); ctx.translate(h[0], h[1]); ctx.rotate(rot);
  // the face toward the light is the lit one
  const litRight = Kp.L[0] >= 0;
  const faceA = shape(Kp).m(-w * 0.55, 6).l(-w, -L).l(w * 0.9, -L - 2).l(w * 0.5, 6).z();
  pShape(Kp, faceA, shade(C.wood, -0.15), 'part');
  ctx.fillStyle = shade(C.wood, 0.12);
  ctx.beginPath();
  if (litRight) { ctx.moveTo(0, 4); ctx.lineTo(w * 0.1, -L); ctx.lineTo(w * 0.75, -L - 1.5); ctx.lineTo(w * 0.42, 5); } else { ctx.moveTo(-w * 0.45, 5); ctx.lineTo(-w * 0.85, -L); ctx.lineTo(-w * 0.1, -L - 1); ctx.lineTo(0, 4); }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = rgba('#2b2118', 0.45); ctx.lineWidth = 1; for (const k of [0.3, 0.55, 0.8]) { ctx.beginPath(); ctx.moveTo(-w * 0.7, -L * k); ctx.lineTo(-w * 0.2, -L * k - 6); ctx.stroke(); }
  ctx.fillStyle = '#56504a'; ctx.fillRect(-w * 1.05, -L * 0.78, w * 2, 4.5 * b);
  ctx.fillStyle = rgba('#d9d0b8', 0.35); ctx.fillRect(-w * 1.05, -L * 0.78, w * 2, 1.2);
  if (C.rope) {
    ctx.fillStyle = '#a8945c'; for (let i = 0; i < 4; i++) { ctx.save(); ctx.translate(0, -L * 0.6 + i * 3.4 * b); ctx.rotate(-0.25); ctx.fillRect(-w * 1.02, -1.3 * b, w * 2.04, 2.4 * b); ctx.restore(); }
    ctx.strokeStyle = '#8a7848'; ctx.lineWidth = 2 * b; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(w * 0.8, -L * 0.5); ctx.quadraticCurveTo(w * 2.6, -L * 0.42, w * 2.2, -L * 0.22); ctx.quadraticCurveTo(w * 1.8, -L * 0.1, w * 2.8, -L * 0.02); ctx.stroke();
  }
  ctx.restore();
}
/** A brute's head in Lantern: a heavy jaw with tusks, a brow in shade, and on Bargh a rusted crown with verdigris. */
function bruteHeadL(K, x, y, r, C) {
  const ctx = K.ctx;
  pShape(K, shape(K).ell(x, y, r * 1.02, r), C.skin, 'part');
  pShape(K, shape(K).m(x - r * 0.6, y + r * 0.3).q(x - r * 0.1, y + r * 1.3, x + r * 0.75, y + r * 1.0).q(x + r * 1.1, y + r * 0.8, x + r * 1.02, y + r * 0.2).z(), C.skin, 'part');
  ctx.fillStyle = shade(C.skin, -0.3); ctx.beginPath(); ctx.moveTo(x - r * 0.1, y - r * 0.45); ctx.quadraticCurveTo(x + r * 0.6, y - r * 0.7, x + r * 1.08, y - r * 0.3); ctx.lineTo(x + r * 1.0, y - r * 0.1); ctx.quadraticCurveTo(x + r * 0.5, y - r * 0.35, x - r * 0.1, y - r * 0.2); ctx.fill();
  ctx.fillStyle = '#1e1812'; ctx.beginPath(); ctx.ellipse(x + r * 0.62, y - r * 0.08, 1.8, 1.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = C.eyes; ctx.fillRect(x + r * 0.6, y - r * 0.12, 1.1, 1);
  ctx.fillStyle = '#ece2c8';
  for (const [dx, hh] of [[0.45, 0.5], [0.82, 0.4]]) { ctx.beginPath(); ctx.moveTo(x + r * (dx - 0.11), y + r * 0.86); ctx.lineTo(x + r * dx, y + r * (0.86 - hh)); ctx.lineTo(x + r * (dx + 0.11), y + r * 0.8); ctx.closePath(); ctx.fill(); }
  if (C.crown) {
    const cy = y - r * 0.82; const w = r * 0.95;
    const S = shape(K).m(x - w, cy + 4).l(x - w, cy - 3);
    const tips = 5; for (let i = 0; i <= tips; i++) { const px = x - w + (2 * w * i) / tips; S.l(px, cy - (i % 2 ? 3 : 13) - (i === 3 ? 4 : 0)); if (i < tips) S.l(px + w / tips, cy - 3); }
    S.l(x + w, cy + 4).z();
    pShape(K, S, '#9a6a2e', 'part');
    ctx.fillStyle = '#d9a441'; ctx.fillRect(x - w + 1, cy - 1, 2 * w - 2, 2.2);
    ctx.fillStyle = rgba('#4f8a8b', 0.85); for (const dx of [-0.6, 0.1, 0.55]) { ctx.beginPath(); ctx.ellipse(x + w * dx, cy + 1.5, 2.2, 1.4, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = rgba('#4f8a8b', 0.6); ctx.fillRect(x - w * 0.2, cy + 3, 1.2, 4); ctx.fillRect(x + w * 0.7, cy + 3, 1.2, 3);
  }
}
/** The Scarecrow Hexer's head: a stitched sack with two dark buttons, under a floppy straw hat. */
function sackHeadL(K, x, y, r, C, anim) {
  const ctx = K.ctx;
  pShape(K, shape(K).ell(x, y + r * 0.05, r * 0.95, r * 1.05, 0.1), C.sack, 'part');
  ctx.fillStyle = shade(C.sack, -0.25); ctx.beginPath(); ctx.moveTo(x - r * 0.8, y + r * 0.7); ctx.quadraticCurveTo(x, y + r * 1.15, x + r * 0.7, y + r * 0.8); ctx.lineTo(x + r * 0.5, y + r * 1.2); ctx.lineTo(x - r * 0.6, y + r * 1.15); ctx.fill();
  ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(x + r * 0.05, y + r * 0.45); ctx.lineTo(x + r * 0.85, y + r * 0.38); ctx.stroke();
  for (let i = 0; i < 4; i++) { const sx = x + r * (0.15 + i * 0.2); ctx.beginPath(); ctx.moveTo(sx, y + r * 0.32); ctx.lineTo(sx + 1, y + r * 0.55); ctx.stroke(); }
  ctx.fillStyle = '#1e1812'; ctx.beginPath(); ctx.arc(x + r * 0.32, y - r * 0.1, 1.9, 0, Math.PI * 2); ctx.arc(x + r * 0.74, y - r * 0.12, 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = C.straw; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) { const a = Math.PI * (0.55 + i * 0.12); ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 0.9, y + r * 0.9); ctx.lineTo(x + Math.cos(a) * r * 1.3, y + r * 1.4 + (i % 2) * 3); ctx.stroke(); }
  const tilt = Math.sin((anim.t || 0) * 1.1) * 0.04 - 0.12;
  ctx.save(); ctx.translate(x - r * 0.05, y - r * 0.7); ctx.rotate(tilt);
  const Kh = within(K, tilt, [x, y - r * 0.7]);
  pShape(Kh, shape(Kh).ell(0, 0, r * 2.0, r * 0.45), shade(C.straw, -0.2), 'part');
  pShape(Kh, shape(Kh).m(-r * 0.95, -r * 0.05).q(-r * 0.8, -r * 1.3, r * 0.05, -r * 1.35).q(r * 0.9, -r * 1.25, r * 0.95, -r * 0.05).z(), C.straw, 'part');
  ctx.fillStyle = '#6b4a2e'; ctx.fillRect(-r * 0.92, -r * 0.4, r * 1.84, r * 0.28);
  ctx.strokeStyle = shade(C.straw, -0.35); ctx.lineWidth = 0.9;
  for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(i * r * 0.45, r * 0.12); ctx.lineTo(i * r * 0.52, r * 0.42); ctx.stroke(); }
  ctx.restore();
}
/** Straw sticking out of a sleeve or a fist. */
function strawTuft(ctx, h, C, b) {
  ctx.strokeStyle = C.straw; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45; ctx.beginPath(); ctx.moveTo(h[0], h[1]); ctx.lineTo(h[0] + Math.cos(a) * 8 * b, h[1] + Math.sin(a) * 8 * b + 3); ctx.stroke(); }
}

// ------------------------------------------------------------------ Lantern quadrupeds and the hawk
/** A quadruped in Lantern Gouache: today's beast rig, painted as drawn (paintKit). anim as drawBeast's, plus light, flatPaint. */
export function drawBeastL(ctx, x, y, s, look, anim) {
  if (look.kind === 'hawk') return drawHawkL(ctx, x, y, s, look, anim);
  const k = look.kind; const z = look.size || 1;
  ctx.save(); ctx.translate(x, y); ctx.scale((anim.flip ? -1 : 1) * s * z, s * z);
  let rot = 0;
  if (anim.dead) { const dd = ease.out(clamp(anim.dead, 0, 1)); ctx.rotate(dd * 0.2); ctx.scale(1, 1 - dd * 0.45); rot = dd * 0.2; }
  const t = anim.t || 0; const walk = anim.walk || 0; const ph = anim.phase || t * 2;
  const L = k === 'boar' ? 16 : k === 'rat' ? 10 : k === 'lizard' ? 10 : k === 'bear' ? 20 : 22; // leg length
  const bodyLen = k === 'boar' ? 52 : k === 'bear' ? 56 : k === 'rat' ? 40 : k === 'lizard' ? 58 : k === 'cat' ? 56 : 54;
  const bodyH = k === 'boar' ? 26 : k === 'bear' ? 30 : k === 'cat' ? 17 : k === 'lizard' ? 13 : 19;
  let lunge = 0; let rear = 0;
  if (anim.act) {
    const p = clamp(anim.act.p, 0, 1);
    if (anim.act.kind === 'melee' || anim.act.kind === 'cast' || anim.act.kind === 'shoot') { lunge = Math.sin(p * Math.PI) * 14; rear = Math.sin(p * Math.PI) * 0.12; }
    if (anim.act.kind === 'hit') { lunge = -Math.sin(p * Math.PI) * 8; }
  }
  const bob = walk ? Math.abs(Math.sin(ph)) * -2 : Math.sin(t * 2.4) * 0.6;
  const by = -L - bodyH * 0.55 + bob;
  ctx.translate(lunge, 0); ctx.rotate(-rear); rot -= rear;
  const K = paintKit(ctx, anim, 'beast', 1, rot);
  const legs = [[-bodyLen * 0.32, 0], [bodyLen * 0.3, Math.PI]];
  // far legs, in shade
  for (const [lx, off] of legs) legL(K, lx - 3, by + bodyH * 0.3, L, walk ? Math.sin(ph + off + Math.PI) * 0.5 : 0.05, look.fur, k, 'far');
  // tail
  if (k === 'wolf' || k === 'cat') pStroke(K, shape(K).m(-bodyLen * 0.48, by - 2).q(-bodyLen * 0.75, by - 6 + Math.sin(t * 3) * 4, -bodyLen * (k === 'cat' ? 0.95 : 0.78), by + (k === 'cat' ? -18 : 6) + Math.sin(t * 3) * 3), k === 'wolf' ? 7 : 4.5, look.fur);
  if (k === 'lizard') pStroke(K, shape(K).m(-bodyLen * 0.45, by + 2).q(-bodyLen * 0.8, by + 10, -bodyLen * 1.05, by + 14 + Math.sin(t * 3) * 3), 7, look.fur);
  if (k === 'rat') { ctx.lineCap = 'round'; ctx.lineWidth = 2; ctx.strokeStyle = shade(look.fur, 0.3); ctx.beginPath(); ctx.moveTo(-bodyLen * 0.45, by + 2); ctx.quadraticCurveTo(-bodyLen * 0.8, by + 14, -bodyLen * 1.1, by + 4); ctx.stroke(); }
  // body: the fur in three values, the belly, then the glaze and grain
  pShape(K, shape(K).ell(0, by, bodyLen * 0.5, bodyH * 0.55), look.fur, 'mass', () => {
    ctx.fillStyle = look.belly || shade(look.fur, 0.2); ctx.beginPath(); ctx.ellipse(bodyLen * 0.04, by + bodyH * 0.2, bodyLen * 0.34, bodyH * 0.2, 0, 0, Math.PI * 2); ctx.fill();
  });
  if (k === 'boar' || k === 'bear') pShape(K, shape(K).ell(bodyLen * 0.22, by - bodyH * 0.15, bodyLen * 0.3, bodyH * 0.62, -0.1), look.fur, 'mass');
  if (look.spikes || k === 'boar') { ctx.fillStyle = shade(look.fur, -0.45); for (let i = 0; i < 7; i++) { const sx = -bodyLen * 0.3 + i * 8; ctx.beginPath(); ctx.moveTo(sx - 3, by - bodyH * 0.45); ctx.lineTo(sx + 1, by - bodyH * (0.85 + (i % 2) * 0.15)); ctx.lineTo(sx + 4, by - bodyH * 0.45); ctx.fill(); } }
  if (look.ruff && k === 'wolf') { // a wolf's or hound's ruff: a lighter mane of hand-cut tufts over the shoulders
    const x0 = bodyLen * 0.12; const x1 = bodyLen * 0.5; const S = shape(K).m(x0, by - bodyH * 0.45);
    for (let i = 0; i <= 6; i++) { const f = i / 6; S.l(x0 + (x1 - x0) * f, by - bodyH * (0.55 + (i % 2) * 0.22) + f * 2); }
    S.l(x1, by + bodyH * 0.35).l(x0 + 6, by + bodyH * 0.1).z();
    pShape(K, S, look.ruff, 'part');
  }
  // near legs
  for (const [lx, off] of legs) legL(K, lx + 3, by + bodyH * 0.3, L, walk ? Math.sin(ph + off) * 0.5 : -0.04, look.fur, k, 'part');
  // head (its own turned frame)
  const hx = bodyLen * 0.5; const hy = by - bodyH * (k === 'cat' ? 0.45 : k === 'lizard' ? 0.1 : 0.5);
  const hr = anim.act && anim.act.kind !== 'hit' ? 0.15 : 0;
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(hr);
  const KH = within(K, hr, [hx, hy]);
  if (k === 'wolf') {
    pShape(KH, shape(KH).ell(2, 0, 11, 9), look.fur, 'part');
    pShape(KH, shape(KH).m(6, -5).l(22, 1).l(20, 6).l(4, 7).z(), look.fur, 'part');
    pShape(KH, shape(KH).m(-4, -6).l(-2, -17).l(4, -7).z(), look.fur, 'part');
    ctx.fillStyle = '#1e1812'; ctx.beginPath(); ctx.arc(21.5, 2, 2, 0, Math.PI * 2); ctx.fill();
  } else if (k === 'cat') {
    pShape(KH, shape(KH).ell(3, 0, 10, 8.5), look.fur, 'part');
    pShape(KH, shape(KH).m(8, -3).l(17, 1).l(9, 6).z(), look.fur, 'part');
    for (const ex of [-4, 4]) pShape(KH, shape(KH).m(ex - 3, -6).l(ex, -15).l(ex + 3, -6).z(), look.fur, ex < 0 ? 'far' : 'part');
  } else if (k === 'boar' || k === 'bear') {
    pShape(KH, shape(KH).ell(4, 2, 13, 11, 0.2), look.fur, 'part');
    pShape(KH, shape(KH).ell(16, 6, 6, 5), shade(look.fur, -0.2), 'part');
    if (k === 'boar') { ctx.fillStyle = '#efe6cf'; ctx.beginPath(); ctx.moveTo(12, 8); ctx.quadraticCurveTo(20, 6, 18, -2); ctx.lineTo(15, 6); ctx.fill(); }
    pShape(KH, shape(KH).ell(-4, -8, 4, 4), look.fur, 'part');
  } else if (k === 'rat') {
    pShape(KH, shape(KH).m(-6, -6).l(16, 2).l(-6, 7).z(), look.fur, 'part');
    ctx.fillStyle = '#d8a0a0'; ctx.beginPath(); ctx.arc(-2, -7, 4, 0, Math.PI * 2); ctx.fill();
  } else if (k === 'lizard') {
    pShape(KH, shape(KH).ell(6, 0, 14, 7), look.fur, 'part');
    ctx.fillStyle = shade(look.fur, -0.3); ctx.fillRect(4, 3, 14, 1.5);
  }
  // eye: small, no glow
  const ex = k === 'boar' || k === 'bear' ? 6 : k === 'lizard' ? 8 : 6;
  ctx.fillStyle = look.eye; ctx.beginPath(); ctx.arc(ex, -2, 2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (anim.flash > 0) { ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = rgba('#ffffff', anim.flash * 0.75); ctx.fillRect(-80, -90, 160, 100); }
  ctx.restore();
}
function legL(K, x, y, L, ang, col, k, mode) {
  const w = k === 'boar' || k === 'bear' ? 8 : k === 'rat' ? 3.5 : 6;
  const knee = [x + Math.sin(ang) * L * 0.55, y + Math.cos(ang) * L * 0.55];
  const foot = [knee[0] + Math.sin(ang * 0.4) * L * 0.5, knee[1] + L * 0.5];
  pSeg(K, x, y, knee[0], knee[1], w, col, mode); pSeg(K, knee[0], knee[1], foot[0], foot[1], w * 0.8, col, mode);
  const c = K.ctx; c.fillStyle = shade(glazed(K, col, foot[0], foot[1]), -0.35); c.beginPath(); c.ellipse(foot[0] + 2, foot[1] - 1, w * 0.6, 2.2, 0, 0, Math.PI * 2); c.fill();
}

/** The hawk in Lantern Gouache: it flies 70 units above its feet as drawHawk does; painted as drawn. */
export function drawHawkL(ctx, x, y, s, look, anim) {
  const t = anim.t || 0; const flap = Math.sin(t * (anim.walk ? 11 : 7));
  ctx.save(); ctx.translate(x, anim.portrait ? y : y - 70 * s + Math.sin(t * 2) * 4 * s); ctx.scale((anim.flip ? -1 : 1) * s * (look.size || 1), s * (look.size || 1));
  if (anim.act && anim.act.kind !== 'hit') { const p = clamp(anim.act.p, 0, 1); ctx.translate(Math.sin(p * Math.PI) * 30, Math.sin(p * Math.PI) * 30); }
  const K = paintKit(ctx, anim, 'hawk', 1, 0);
  const wing = (dir) => pShape(K, shape(K).m(-4, -2).q(-14, -26 * flap * dir - 6, -34, -18 * flap * dir - 2).q(-18, 2, -4, 4).z(), look.fur, dir > 0 ? 'part' : 'far');
  wing(-1);
  pShape(K, shape(K).ell(0, 0, 15, 7, -0.1), look.fur, 'mass', () => { ctx.fillStyle = look.belly; ctx.beginPath(); ctx.ellipse(2, 3, 10, 3.2, -0.1, 0, Math.PI * 2); ctx.fill(); });
  pShape(K, shape(K).ell(14, -4, 6, 6), look.fur, 'part');
  ctx.fillStyle = '#d9a441'; ctx.beginPath(); ctx.moveTo(19, -5); ctx.lineTo(25, -2); ctx.lineTo(19, -1); ctx.fill();
  ctx.fillStyle = look.eye; ctx.beginPath(); ctx.arc(16, -5.5, 1.5, 0, Math.PI * 2); ctx.fill();
  pShape(K, shape(K).m(-14, -2).l(-26, -6).l(-26, 4).z(), shade(look.fur, -0.2), 'part');
  wing(1);
  ctx.restore();
}

// ------------------------------------------------------------------ Lantern portraits
/** A Lantern portrait: a warm dusk ground and the figure painted as it is in the scene, lit from the right. */
function lanternPortrait(ctx, size, look, kind) {
  const bg = ctx.createRadialGradient(size * 0.62, size * 0.3, size * 0.05, size * 0.5, size * 0.5, size * 0.8);
  bg.addColorStop(0, '#6e5a3e'); bg.addColorStop(0.55, '#3d2c20'); bg.addColorStop(1, '#1c1510');
  ctx.save(); ctx.fillStyle = bg; ctx.fillRect(0, 0, size, size);
  if (kind === 'beast' && look.kind === 'hawk') drawHawkL(ctx, size * 0.4, size * 0.6, size / 52, look, { t: 1, portrait: true, light: DEFAULT_KEY });
  else if (kind === 'beast') drawBeastL(ctx, size * 0.28, size * 1.02, size / 52, look, { t: 1, light: DEFAULT_KEY });
  else drawHumanoidL(ctx, size * 0.44, size * 2.05, size / 50, look, { t: 1.3, light: DEFAULT_KEY });
  ctx.restore();
}
