// The world canvas: painted parallax backdrop, the hero in the centre, enemies, set pieces and
// combat effects. Pure presentation: it is told what happened and animates it.
// Combat feel (owner feedback 2026-11-10, src/ui/combat-feel.js): actors run on their own clock (atime) that a hit-stop
// freezes for a moment at contact; hits knock the target back, flash, throw sparks and pop a damage number that slams in
// (crits larger and slower); screen shake scales with the share of health a hit took and is off under Reduce motion;
// heavy and cast intents hold a visible wind-up (telegraph) until the enemy acts; spells charge up and projectiles leave trails.
// Combat v2.1 (docs/specs/combat-v2.md 16): a wind-up intent has its own, hotter telegraph, and the moment one is answered
// (a frost shatter) or lands (an ember flare) has its effect (windupResult).
// UX pass 2026-11-11: floating words (Interrupted!, Off-balance!, Staggered!, statuses) have their own lane under the
// damage numbers and take turns in it (word()), so the words and the number of one moment never cover each other.
// QA 2026-11-12 (playtest finding 4): the Deathblow's headlines ("Deathblow landed: empowered", "Maimed: healing -50 %")
// have a lane of their own per actor (headline()): above the head of the hero or the pet (no nameplate there), under the
// word lane of an enemy (its nameplate is above), so they never cover a damage number, a pet's number or a Dodge.
// floatBoxes() lists the recent floats with their boxes for the browser checks.
// Track R5 (2026-11-12): the drawing moved to the art modules (set pieces to art-props.js; telegraphs, status marks,
// effects, floats, motes and the grade to art-fx.js). This file keeps layout and animation state: actors and where they
// stand, poses, effect records and their lifetimes, particle motion, the floats' lanes, slam and rise.
// Lantern Gouache (docs/art/style-guide.md, draft; D121, D184): while data-art="lantern" is on <html> (theme.js artStyle)
// backdrops are built with art-world.js's Lantern pass (zones 1-2 and the camp), actors take the Lantern looks (art-actors.js
// heroLook, foeLook via looks.js) and are drawn every frame as figures (art-figures.js drawFigure, A2) lit by the key light of
// the backdrop on screen (keyLight()); art overhaul A0: no sprites, so every pose moves smoothly. A switch of the attribute
// rebuilds the backdrops and the looks at once (restyle()).
// Art overhaul A3 (scenes, draft): under Lantern every place is an art-scenes.js scene (the zones, their dungeon interiors
// and boss rooms, the hubs, the muster yard of the title, class select and start camp, the road's end of the demo end):
// setTheme names the place, the backdrop is built by buildScene, painted by drawSceneBack (the still layers from one
// cached picture while the scroll does not move: R9), its ambient motion by drawSceneAmbient and its foreground by
// drawSceneFront; the place's key light lights the actors. Today's look never reaches that code.
// Paint on demand (D175, docs/specs/demo.md 5.4 frame time): frame() moves the scene's state on every frame as before, but
// on the map and in fights (IDLE_MODES) it paints the canvas only while something is moving or has changed (busy(), sig());
// a still map or idle fight keeps its last paint. paintNow() paints a stale canvas at once (canvas-shot.mjs).
import { buildBackdrop, drawBackdrop, drawForeground, THEMES, GROUND_Y, oak, pine } from './art-world.js';
import { buildScene, drawSceneBack, drawSceneFront, drawSceneAmbient, releaseScene } from './art-scenes.js';
import { drawHumanoid, drawBeast, drawBoss, drawShard } from './art-actors.js';
import { drawFigure, figureBox, warmPaint, DEFAULT_KEY, mudLook } from './art-figures.js';
import { heroLook, petLook, foeLook, foeBeastLook, isFigure, npcLookFor } from './looks.js';
import { drawProp as drawSetPiece, drawQuestMark } from './art-props.js';
import {
  floatFont, drawShadow, drawTargetRing, drawRankAura, drawWard, drawStun, burnSpark, drawFrozen, drawHex, drawSleep, drawOffBalance,
  drawTelegraph, drawCharge, drawBolt, drawCore, drawRays, drawRing, drawSlash, drawPillar, drawParticle, drawFloat, drawMote, drawGrade,
} from './art-fx.js';
import {
  drawLBolt, drawLParticle, drawLRec, drawLCharge, drawLTelegraph, drawDeathblowBuild, drawStatusL, drawLFloat, lfloatFont, drawLTransition,
  drawTravelStreaks, schoolPaint, MAT, buildRadius,
} from './art-fx-lantern.js';
import { clamp, lerp, ease, rgba, shade, mix, prng } from './util.js';
import { settings } from './settings.js';
import { IMPACT, token, artStyle, onTheme } from './theme.js';

// floating text lanes (UX pass 2026-11-11): a damage or heal number (NUM_RE) slams in on the body and rises; every other
// float is a word in its own lane under the number: WORD_ROWS rows from WORD_DY0, WORD_ROW apart (px at 768 high), a
// row held WORD_HOLD s before the next word may take it (the word in it then fades in WORD_CUT s), words at most
// WORD_MAX px and rising WORD_RISE px
const NUM_RE = /^[-+\u2212]?[\d\s\u00a0\u2009\u202f.,]+!?$/;
const WORD_ROWS = 2; const WORD_DY0 = 34; const WORD_ROW = 27; const WORD_HOLD = 0.55; const WORD_CUT = 0.16; const WORD_MAX = 22; const WORD_RISE = 8;
// headline lane (QA 2026-11-12): HEAD_ROWS rows per actor, HEAD_ROW px apart; over the hero or pet the first row's middle
// is HEAD_DY0 px above the head; under an enemy it is HEAD_GAP px below the word lane's last row (px at 768 high)
const HEAD_ROWS = 2; const HEAD_DY0 = 18; const HEAD_ROW = 28; const HEAD_GAP = 30; const FLOG_MAX = 240;
const SCHOOL_COL = IMPACT; // theme.js: the --fx-impact-* tokens (frost: --school-frost)
// paint on demand (D175; Scene.frame): the modes whose canvas may hold its last paint while nothing on it moves (the map and
// fights; class select, the camp, the hub, nodes and the summary paint every frame as before); an actor or prop within
// SETTLE_PX of its mark, a scroll under SETTLE_SPEED px/s and a dim within SETTLE_DIM of its target count as settled
const IDLE_MODES = new Set(['map', 'combat', 'boss']);
/** Paints per second of an idle Lantern fight (D189): enough for breathing and blinks, a fraction of a busy fight's cost. */
const IDLE_FPS = 12;
/** A3: how far the title beat's camera looks up, in viewport heights (the class select's sky is built taller, art-scenes.js). */
const TITLE_TILT = 0.3;
const SETTLE_PX = 0.25; const SETTLE_SPEED = 0.5; const SETTLE_DIM = 0.001;
/** A5 (Lantern): the light screen shake on crits and kills, at most this many px at 768 high (style guide 8.2). */
const LIGHT_SHAKE = 5;
const DEATHBLOW_SHAKE = 10; // A5b: a Deathblow that lands, a short heavy shake (px at 768 high; none under reduced motion)
/** A5 (Lantern): a hit's contact style by school when the caller names none (fx-lantern.js names one per spell and weapon). */
/** A5 (Lantern): the size of a hit's contact against the actors at fight scale (1366x768: a hero stands about 170 px). */
const LFX_SCALE = 1.3;
const IMPACT_STYLE = { phys: 'pow', fire: 'bloom', frost: 'icestar', arcane: 'glyph', shadow: 'smoke', nature: 'spore', magic: 'glyph', poison: 'spore' };
/** A small number per object (sig(): the same look or backdrop object, the same number). */
const objIds = new WeakMap(); let objNext = 0;
const objId = (x) => { let n = objIds.get(x); if (n === undefined) { n = ++objNext; objIds.set(x, n); } return n; };

export class Scene {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.W = 1; this.H = 1; this.dpr = 1;
    this.backdrops = new Map();
    this.theme = 'farmland'; this.hub = false; this.place = null;
    this.bd = null; this.prevBd = null; this.fade = 1;
    this.scroll = 0; this.speed = 0; this.targetSpeed = 0;
    this.time = 0; this.last = 0;
    this.actors = new Map();
    this.props = [];
    this.particles = []; this.texts = []; this.projectiles = []; this.rings = []; this.beams = [];
    this.wrows = new Map(); // word lanes per actor (word())
    this.hrows = new Map(); this.flog = []; // headline lanes per actor (headline()); recent floats (floatBoxes())
    // rects (CSS px, as getBoundingClientRect) a headline keeps clear of: the coach line (onboarding.js sets it while it shows)
    this.keepOut = [];
    this.ambient = []; this.shakeAmt = 0; this.flash = null; this.pillar = null; this.dim = 0; this.targetDim = 0;
    this.atime = 0; this.freeze = 0; // actor clock and hit-stop (s left)
    this.charges = []; this.cores = []; this.rays = []; this.fstack = new Map();
    // art overhaul A5 (Lantern only, draft): the Lantern effect records (art-fx-lantern.js drawLRec) and the screen
    // transition over the frame (drawLTransition); both stay empty with the art switch off
    this.lfx = []; this.trans = null;
    this.mode = 'create';
    this.target = null; this.hover = null;
    this.desat = 0;
    this.art = artStyle();
    // the paint on demand (D175; frame()): the canvas is out of date (dirty), the last frame did not paint (stale), what the
    // last paint in an idle mode showed (lastSig), and frame counts for the checks (painted, coasted)
    this.dirty = true; this.stale = false; this.lastSig = null; this.painted = 0; this.coasted = 0;
    this.resize();
    // a theme or art style switch (Lantern) changes the paint of tokens and looks: the next frame paints
    onTheme(() => { this.restyle(); this.invalidate(); });
  }

  /** The art style changed (data-art on <html>): rebuild the backdrops and give every actor the look of the new style. */
  restyle() {
    const art = artStyle(); if (art === this.art) return;
    this.art = art;
    this.backdrops.clear(); this.bd = this.getBackdrop(this.theme, this.hub, this.place); this.prevBd = null; this.fade = 1;
    this.seedAmbient();
    const hero = this.actors.get('player');
    if (hero && hero.classId) this.setHero(hero.classId, this.petId);
    for (const a of this.actors.values()) {
      if (!a.id.startsWith('enemy:') || !a.lookArgs) continue;
      const [arch, theme, rank, name, alt] = a.lookArgs;
      a.look = arch === 'beast' ? foeBeastLook(theme, name, rank) : foeLook(arch, theme, rank, name, alt);
      if (a.mud && art === 'lantern') a.look = mudLook(a.look); // A5: a Mudling keeps its mud
    }
  }

  resize() {
    const W = Math.max(320, window.innerWidth); const H = Math.max(240, window.innerHeight);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (W === this.W && H === this.H && dpr === this.dpr) return;
    this.W = W; this.H = H; this.dpr = dpr;
    this.cv.width = Math.round(W * dpr); this.cv.height = Math.round(H * dpr);
    this.cv.style.width = W + 'px'; this.cv.style.height = H + 'px';
    this.backdrops.clear();
    this.bd = this.getBackdrop(this.theme, this.hub, this.place); this.prevBd = null;
    this.dirty = true;
    this.u = H / 768;
    this.layout(true);
    this.seedAmbient();
  }

  getBackdrop(theme, hub, place = null) {
    const lantern = artStyle() === 'lantern';
    const key = `${theme}|${hub ? 1 : 0}${lantern ? `|lantern|${place || ''}` : ''}`;
    if (!this.backdrops.has(key)) {
      // A3: under Lantern the place's scene (art-scenes.js), else the zone's hub or the zone; a theme it does not paint
      // (zones 3-6, the Camp: stage A8) keeps today's backdrop
      let bd = null;
      if (lantern) for (const p of [place, hub ? `hub-${theme}` : null, theme === 'dusk' ? 'select' : theme]) if (p && !bd) bd = buildScene(p, this.W, this.H, { seed: 1234 + p.length * 7, groundY: GROUND_Y });
      if (!bd) bd = buildBackdrop(theme, this.W, this.H, { hub, seed: hub ? 991 : 1234 + theme.length * 7 });
      this.backdrops.set(key, bd);
      // Lantern: the actors' glaze textures for this light are built with the backdrop, so no fight's first frame pays for them
      if (lantern) { const key = (bd.lantern && bd.theme && bd.theme.key) || DEFAULT_KEY; warmPaint(key); }
    }
    return this.backdrops.get(key);
  }

  /** The backdrop of a theme (a zone's), at its hub or not; place (A3, Lantern only): a scene of art-scenes.js SCENES. */
  setTheme(theme, hub = false, instant = false, place = null) {
    if (theme === this.theme && hub === this.hub && place === this.place && this.bd) return;
    const next = this.getBackdrop(theme, hub, place);
    if (next === this.bd) { this.theme = theme; this.hub = hub; this.place = place; return; }
    // A5 (Lantern): into a dungeon's interior or its boss room the frame goes dark and opens on the room's lamp
    if (!instant && this.bd && this.art === 'lantern' && place && place !== this.place && /^(cellars|weir)/.test(place)) {
      const key = next && next.theme && next.theme.key; this.transition('dark', { x: this.W * ((key && key.x) || 0.45), y: this.H * 0.38, life: 1.3 });
    }
    if (instant || settings.instant || !this.bd) { this.release(this.bd); this.release(this.prevBd); this.bd = next; this.prevBd = null; this.fade = 1; }
    else { this.release(this.prevBd); this.prevBd = this.bd; this.bd = next; this.fade = 0; }
    const changed = theme !== this.theme || (place !== this.place && !!this.bd.place);
    this.theme = theme; this.hub = hub; this.place = place;
    if (changed) this.seedAmbient();
  }
  /** A3: a Lantern scene that left the screen drops its cached picture (art-scenes.js releaseScene). */
  release(bd) { if (bd && bd.place && bd !== this.bd) releaseScene(bd); }
  /** The back of a backdrop: a Lantern scene (art-scenes.js) or today's (art-world.js). */
  drawBack(ctx, bd, alpha) { if (bd.place) drawSceneBack(ctx, bd, this.scroll, this.time, alpha, this.camTilt ? 1 : 0); else drawBackdrop(ctx, bd, this.scroll, this.time, alpha, true); }
  /**
   * A3 (Lantern, draft): the title beat over class select. hold s looking up into the dusk sky (the camera raised by
   * TITLE_TILT of the height), then tilt s down to the fire; settle() ends it at once (any input, a new screen).
   */
  titleBeat(hold, tilt) { this.camTilt = { from: this.H * TITLE_TILT, t0: this.time + hold, dur: tilt, fade: true }; this.invalidate(); }
  titleTilt(tilt) { if (this.camTilt) { const k = clamp((this.time - this.camTilt.t0) / this.camTilt.dur, 0, 1); const now = this.camTilt.from * (1 - ease.inOut(k)); this.camTilt = { from: now, t0: this.time, dur: tilt, fade: this.camTilt.fade && k < 1 }; } }
  settle() { this.camTilt = null; this.invalidate(); }
  /** The foreground of a backdrop; a Lantern scene's clumps sway in the wind (still under reduced motion). */
  drawFront(ctx, bd, alpha) { if (bd.place) drawSceneFront(ctx, bd, this.scroll, this.time, alpha, settings.reduceMotion); else drawForeground(ctx, bd, this.scroll, alpha); }

  get groundY() { return this.H * GROUND_Y; }
  /** The paint of the backdrop on screen: art-world.js THEMES[theme], or its Lantern palette while that is built. */
  palette() { return (this.bd && this.bd.lantern && this.bd.theme) || THEMES[this.theme] || THEMES.farmland; }

  // ------------------------------------------------------------------ actors
  setHero(classId, petId) {
    const s = 1.5 * this.u;
    const a = this.actors.get('player') || { id: 'player', x: this.W * 0.5, act: null, flashT: 0, alpha: 1 };
    if (a.classId !== classId) a.poseT0 = this.atime; // A3: a new class at class select plays its flourish into its pose
    Object.assign(a, { kind: 'humanoid', look: heroLook(classId), scale: s, flip: false, classId, visible: true, dead: 0, deadT0: 0 });
    this.actors.set('player', a);
    this.petId = petId;
    const pl = petId ? petLook(petId) : null;
    if (pl) {
      const p = this.actors.get('pet') || { id: 'pet', x: this.W * 0.4, act: null, flashT: 0, alpha: 1 };
      Object.assign(p, { kind: pl.kind === 'hawk' ? 'hawk' : 'beast', look: pl, scale: s * 0.95, flip: false, visible: true, dead: 0, deadT0: 0 });
      this.actors.set('pet', p);
    } else this.actors.delete('pet');
    this.layout();
  }

  /** Sync enemy actors with the combat view. */
  setEnemies(enemies, theme, opts = {}) {
    const keep = new Set();
    const list = enemies || [];
    for (const e of list) {
      const id = `enemy:${e.idx}`; keep.add(id);
      let a = this.actors.get(id);
      if (!a || a.uid !== e.uid) {
        a = { id, uid: e.uid, act: null, flashT: 0, alpha: 1, x: opts.enterFromRight ? this.W + 120 * this.u : null, dead: e.alive ? 0 : 1, deadT0: 0, born: this.time };
        if (e.rank === 'boss') { a.kind = 'boss'; a.scale = 1.05 * this.u; }
        else if (e.rank === 'shard' || e.arch === 'shard') { a.kind = 'shard'; a.scale = 1.1 * this.u; }
        else if (e.arch === 'beast') { a.kind = 'beast'; a.look = foeBeastLook(theme, e.name, e.rank); a.scale = 1.45 * this.u; a.lookArgs = ['beast', theme, e.rank, e.name]; }
        else { a.kind = 'humanoid'; a.look = foeLook(e.arch, theme, e.rank, e.name, e.look || null); a.scale = 1.42 * this.u; a.lookArgs = [e.arch, theme, e.rank, e.name, e.look || null]; } // R5-2b C: a template's stand-in figure
        // A5 (Lantern): the adds the demo's finale boss calls are the Mudlings, coated in fen mud (art-figures.js mudLook)
        if (opts.finale && e.added && e.rank === 'normal' && this.art === 'lantern' && a.look) { a.mud = true; a.look = mudLook(a.look); }
        a.rank = e.rank; a.name = e.name; a.flip = true; a.visible = !e.hidden;
        this.actors.set(id, a);
      }
      a.alive = e.alive; a.hidden = !!e.hidden; a.visible = !e.hidden;
      if (!e.alive && !a.deadT0 && !a.dead) a.dead = 1;
    }
    for (const id of [...this.actors.keys()]) if (id.startsWith('enemy:') && !keep.has(id)) this.actors.delete(id);
    this.layout();
  }

  /** The enemy actors that get a ring under them (the draw's own test): [{ id, sel }] (sel: the target's ring). */
  ringed() {
    return [...this.actors.values()].filter((a) => a.id.startsWith('enemy') && a.alive !== false && !a.deadT0 && (this.target === a.id || this.hover === a.id)).map((a) => ({ id: a.id, sel: this.target === a.id }));
  }
  clearEnemies() { for (const id of [...this.actors.keys()]) if (id.startsWith('enemy:')) this.actors.delete(id); this.target = null; }

  setMode(mode, opts = {}) {
    this.mode = mode;
    this.modeOpts = opts;
    if (opts.props !== undefined) this.props = opts.props;
    this.layout(opts.instant);
  }

  layout(instant = false) {
    const W = this.W; const m = this.mode;
    const hero = this.actors.get('player'); const pet = this.actors.get('pet');
    let hx = 0.5, px = 0.42;
    if (m === 'create') { hx = 0.5; px = 0.4; }
    else if (m === 'hub' || m === 'camp') { hx = 0.24; px = 0.17; }
    else if (m === 'map') { hx = 0.15; px = 0.085; }
    else if (m === 'travel') { hx = 0.5; px = 0.42; }
    else if (m === 'node') { hx = 0.3; px = 0.22; }
    else if (m === 'combat') { hx = 0.27; px = 0.37; }
    else if (m === 'boss') { hx = 0.2; px = 0.3; }
    else if (m === 'summary') { hx = 0.5; px = 0.42; if (this.bd && this.bd.place === 'roadsend') { hx = 0.085; px = 0.035; } } // A3: the demo end's hero at the road's last signpost
    // A3 (Lantern): class select stands the hero right of its party by the fire; the start camp stands it left of the
    // panels by its fire, smaller, so the board and the supplies no longer cover it
    const place = m === 'create' && this.bd && this.bd.place;
    if (place === 'select') { hx = 0.42; px = 0.345; } else if (place === 'camp') { hx = 0.155; px = 0.07; }
    const big = m === 'create' ? (place === 'camp' ? 1.28 : 1.45) : 1;
    if (hero) { hero.tx = W * hx; hero.scale = 1.5 * this.u * big; if (instant || hero.x == null) hero.x = hero.tx; }
    if (pet) { pet.tx = W * px; pet.scale = 1.42 * this.u * big; if (instant || pet.x == null) pet.x = pet.tx; }
    const enemies = [...this.actors.values()].filter((a) => a.id.startsWith('enemy:'));
    const boss = enemies.find((a) => a.kind === 'boss');
    const others = enemies.filter((a) => a.kind !== 'boss');
    if (boss) { boss.tx = W * 0.72; if (instant || boss.x == null) boss.x = boss.tx; }
    if (boss) {
      // Shards float between the hunter's side and the star; dead ones stay where they fell.
      const live = others.filter((a) => a.alive !== false && a.visible !== false);
      const slots = live.length <= 2 ? [0.43, 0.55] : [0.37, 0.45, 0.53, 0.61];
      live.forEach((a, i) => { a.tx = W * (slots[i] ?? (0.4 + i * 0.07)); a.dy = (i % 2 ? -56 : 6) * this.u; if (instant || a.x == null) a.x = a.tx; });
      return;
    }
    const n = others.length;
    const slots = n === 1 ? [0.7] : n === 2 ? [0.62, 0.79] : n === 3 ? [0.57, 0.7, 0.84] : [0.52, 0.63, 0.74, 0.85, 0.94];
    others.forEach((a, i) => { a.tx = W * (slots[i] ?? (0.55 + i * 0.1)); a.dy = n === 3 && i === 1 ? -10 * this.u : (i % 2) * 6 * this.u; if (instant || a.x == null) a.x = a.tx; });
  }

  /**
   * Start an action pose. dur in ms (already scaled). opts.contact: the share of dur at which the pose reaches its contact
   * key (melee strike, cast or bow release), so the wind-up stretches to the director's anticipation time; opts.from:
   * the pose to start from (an enemy holding its telegraph wind-up).
   */
  act(id, kind, dur, opts = {}) {
    const a = this.actors.get(id); if (!a) return;
    a.act = { kind, t0: this.atime, dur: Math.max(0.05, dur / 1000), contact: opts.contact ?? null, from: opts.from || 0, heavy: !!opts.heavy };
  }
  /** White flash on an actor; hold: seconds it stays full (the hit-stop). */
  hitFlash(id, hold = 0, strength = 1) { const a = this.actors.get(id); if (a) { a.flashT = this.time + hold; a.flashK = strength; } }
  kill(id) { const a = this.actors.get(id); if (a) { a.deadT0 = this.time; a.alive = false; } }
  /** Hit-stop: actors freeze for ms (contact frame); effects keep moving. */
  hitStop(ms) { if (ms > 0) this.freeze = Math.max(this.freeze, ms / 1000); }
  /** Recoil: push an actor away from the attacker (dir -1 left, +1 right) by a distance that grows with power, then back over ms. */
  knock(id, dir, power, ms) {
    const a = this.actors.get(id); if (!a || !dir) return;
    const far = (8 + 24 * clamp(power, 0, 1)) * this.u * (settings.reduceMotion ? 0.3 : 1) * (a.kind === 'boss' ? 0.35 : 1);
    a.kb = { t0: this.atime, dur: Math.max(0.15, ms / 1000), dist: far, dir };
  }
  revive(id) { const a = this.actors.get(id); if (a) { a.deadT0 = 0; a.dead = 0; a.alive = true; } }

  /** Screen anchor of an actor (CSS px): feet, head top, centre. */
  anchor(id) {
    const a = this.actors.get(id);
    if (!a) return null;
    const gy = this.groundY + (a.dy || 0);
    let top = gy - 112 * a.scale; let cy = gy - 60 * a.scale; let w = 50 * a.scale;
    if (a.kind === 'beast') { top = gy - 64 * a.scale * (a.look.size || 1); cy = gy - 30 * a.scale; w = 60 * a.scale * (a.look.size || 1); }
    if (a.kind === 'hawk') { top = gy - 105 * a.scale; cy = gy - 72 * a.scale; }
    if (a.kind === 'shard') { top = gy - 125 * a.scale; cy = gy - 72 * a.scale; w = 30 * a.scale; }
    if (a.kind === 'boss') { top = gy - 380 * a.scale; cy = gy - 210 * a.scale; w = 150 * a.scale; }
    if (a.kind === 'humanoid' && a.look && a.look.build) top = gy - 112 * a.scale * Math.sqrt(a.look.build);
    if (isFigure(a.look)) { const B = figureBox(a.look); top = gy - B.top * a.scale; if (a.kind === 'humanoid') cy = gy - B.top * 0.54 * a.scale; }
    // steadyX: x without the tremble of a held telegraph, for what must stay readable over the actor (its nameplate)
    return { x: a.x + (a.lunge || 0), steadyX: a.x + (a.lunge || 0) - (a.tremble || 0), feet: gy, top, cy, w, alive: a.alive !== false && !a.deadT0, visible: a.visible !== false };
  }

  pick(x, y) {
    let best = null;
    for (const a of this.actors.values()) {
      if (!a.id.startsWith('enemy:') || a.alive === false || a.deadT0 || a.visible === false) continue;
      const an = this.anchor(a.id);
      if (x > an.x - an.w * 0.8 && x < an.x + an.w * 0.8 && y > an.top - 20 && y < an.feet + 10) {
        const d = Math.abs(x - an.x);
        if (!best || d < best.d) best = { id: a.id, d };
      }
    }
    return best ? Number(best.id.split(':')[1]) : null;
  }

  // ------------------------------------------------------------------ effects
  /**
   * Floating text over an actor. Damage numbers (style.weight 0..1 = the hit's power) slam in from a larger size and rise
   * a little; heavier hits are larger and rise less; crits are larger still, shake and linger. Numbers sit on the body,
   * below the nameplate; a second one on the same actor within 0.6 s goes beside the first, alternating sides.
   */
  float(id, text, style = {}) {
    const an = this.anchor(id); if (!an) return;
    if (style.under) { // a note under the number just shown on this actor (absorbed damage)
      const last = [...this.texts].reverse().find((f) => f.id === id && !f.small && !f.word);
      if (last) { this.texts.push({ ...last, text, color: style.color || token('--ink-bright'), size: (style.size || 14) * this.u, small: true, crit: false, slam: false, weight: 0, y: last.y + (style.dy || 20 * this.u) }); return; }
    }
    const now = this.time;
    if (style.lane === 'head') { this.headline(id, an, text, style); return; }
    if (!NUM_RE.test(text)) { this.word(id, an, text, style); return; }
    const st = this.fstack.get(id);
    const n = st && now - st.t < 0.6 ? Math.min(4, st.n + 1) : 0; this.fstack.set(id, { t: now, n });
    // numbers sit on the body (the nameplate is over the head); a second one beside the first, alternating sides
    const side = n ? (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 50 * this.u : 0;
    const jitter = (Math.random() - 0.5) * 16 * this.u;
    const w = clamp(style.weight || 0, 0, 1);
    const crit = !!style.crit; const small = !!style.small;
    const f = { id, x: an.x + jitter + side + (style.dx || 0), y: an.cy - (an.cy - an.top) * 0.15 + (style.dy || 0) - n * 6 * this.u, text, color: style.color || token('--ink-bright'),
      size: (style.size || 22) * this.u * (small ? 1 : 1 + 0.4 * w), t0: now, life: style.life || (crit ? 2.0 : small ? 1.3 : 1.55), crit, small,
      weight: w, slam: !small && style.slam !== false && !settings.reduceMotion, rise: (crit ? 18 : small ? 34 : 28 - 10 * w) * this.u, outline: style.outline || token('--fx-float-outline') };
    // A5 (Lantern): a crit's starburst paint and turn, the number's paint on it, a miss's swoosh (art-fx-lantern.js drawLFloat)
    if (this.art === 'lantern') Object.assign(f, { burst: style.burst || null, critCol: style.critCol || null, miss: !!style.miss, rot: crit ? Math.random() * 0.6 : 0 });
    this.texts.push(f); this.logFloat(f);
  }
  /**
   * A headline over an actor (QA 2026-11-12): "Deathblow landed: empowered", "Deathblow answered: staggered", "Maimed:
   * healing -50 %". Its own lane: HEAD_ROWS rows above the head of the hero or the pet, under the word lane of an enemy; a
   * second headline on the same actor takes the next row. No slam (it pops from smaller), kept inside the canvas.
   */
  headline(id, an, text, style) {
    const u = this.u; const now = this.time;
    const rows = this.hrows.get(id) || Array.from({ length: HEAD_ROWS }, () => 0);
    this.hrows.set(id, rows);
    let r = rows.findIndex((t) => t <= now);
    if (r < 0) r = rows.indexOf(Math.min(...rows));
    const life = style.life || 2.2;
    const above = !String(id).startsWith('enemy:');
    const numY = an.cy - (an.cy - an.top) * 0.15;
    const y = above ? an.top - (HEAD_DY0 + r * HEAD_ROW) * u : numY + (WORD_DY0 + (WORD_ROWS - 1) * WORD_ROW + HEAD_GAP + r * HEAD_ROW) * u;
    const f = { id, x: an.x + (style.dx || 0), y, text, color: style.color || token('--ink-bright'), size: (style.size || 22) * u, t0: now, life, crit: true, small: false,
      word: true, head: true, weight: 0, slam: false, rise: (above ? 6 : 0) * u, outline: style.outline || token('--fx-float-outline') };
    const half = this.textWidth(f) / 2 + 8 * u;
    f.x = clamp(f.x, half, Math.max(half, this.W - half));
    // blind panel 2026-11-13 (item 6): an enemy's headline ("Deathblow answered: staggered") sat under the coach line at the
    // bottom centre. It moves sideways clear of a keep-out rect (right, else left), else over the enemy's head
    const box = (x, y) => ({ l: x - half, r: x + half, t: y - f.size / 2 - f.rise, b: y + f.size / 2 });
    const hit = (b) => this.keepOut.find((k) => b.l < k.right + 6 && b.r > k.left - 6 && b.t < k.bottom + 4 && b.b > k.top - 4);
    const k = hit(box(f.x, f.y));
    if (k) {
      const xs = [k.right + 8 + half, this.W - half, k.left - 8 - half, half].filter((x) => x >= half - 0.5 && x <= this.W - half + 0.5);
      const x = xs.find((xx) => !hit(box(xx, f.y)));
      if (x !== undefined) f.x = x; else f.y = an.top - (HEAD_DY0 + r * HEAD_ROW) * u;
    }
    rows[r] = now + life * 0.85;
    this.texts.push(f); this.logFloat(f);
  }
  /** The width of a float's text at rest (its font as drawn). */
  textWidth(f) {
    const c = this.ctx; c.save(); c.font = this.art === 'lantern' ? lfloatFont(f) : floatFont(f); // art-fx.js / art-fx-lantern.js: the font the float is drawn with
    const w = c.measureText(f.text).width; c.restore();
    return w + Math.max(2, f.size * (f.crit ? 0.2 : 0.16));
  }
  logFloat(f) { this.flog.push(f); if (this.flog.length > FLOG_MAX) this.flog.splice(0, this.flog.length - FLOG_MAX); }
  /**
   * The recent floats with their boxes at rest, for the browser checks (QA 2026-11-12): { id, text, x, y (top and bottom of
   * the path it rises along), w, t0, t1 (the end of its opaque time, or when the next word took its row), lane ('num',
   * 'word', 'head') }, and the scene clock.
   */
  floatBoxes() {
    const out = this.flog.map((f) => {
      const w = this.textWidth(f); const h = f.size;
      const t1 = Math.min(f.t0 + f.life * 0.72, f.cut != null ? f.cut : Infinity);
      return { id: f.id, text: f.text, x0: f.x - w / 2, x1: f.x + w / 2, y0: f.y - f.rise - h / 2, y1: f.y + h / 2, t0: f.t0, t1, lane: f.head ? 'head' : f.word ? 'word' : 'num' };
    });
    return { now: this.time, floats: out };
  }
  /**
   * A word over an actor (Interrupted!, Off-balance!, Staggered!, Dodge, a status...; UX pass 2026-11-11): words have
   * their own lane under the number lane (numbers rise away from it), in WORD_ROWS rows centred on the actor. A word takes
   * the first row that is free when it starts; a row is free WORD_HOLD s after its word started, and the word still in
   * it then fades out quickly. When every row is held, the word waits its turn (it is not drawn until it starts), so the
   * words of one moment come one after another and never cover the damage number or each other.
   */
  word(id, an, text, style) {
    const u = this.u; const now = this.time;
    const rows = this.wrows.get(id) || Array.from({ length: WORD_ROWS }, () => ({ free: 0, f: null }));
    this.wrows.set(id, rows);
    let r = 0;
    for (let i = 1; i < rows.length; i++) if (Math.max(now, rows[i].free) < Math.max(now, rows[r].free)) r = i;
    const start = Math.max(now, rows[r].free);
    const old = rows[r].f; if (old && this.texts.includes(old)) old.cut = start; // the word before it in this row makes room
    const numY = an.cy - (an.cy - an.top) * 0.15;
    const crit = !!style.crit;
    const f = { id, x: an.x + (style.dx || 0), y: numY + (WORD_DY0 + r * WORD_ROW) * u, text, color: style.color || token('--ink-bright'),
      size: Math.min(style.size || 20, WORD_MAX) * u, t0: start, life: style.life || (crit ? 1.9 : 1.5), crit, small: !crit, word: true,
      weight: 0, slam: crit && !settings.reduceMotion, rise: WORD_RISE * u, outline: style.outline || token('--fx-float-outline') };
    if (this.art === 'lantern') f.miss = !!style.miss; // A5: a miss or dodge carries its swoosh (drawLFloat)
    rows[r] = { free: start + WORD_HOLD, f };
    this.texts.push(f); this.logFloat(f);
  }
  floatAt(x, y, text, style = {}) {
    this.texts.push({ x, y, text, color: style.color || token('--ink-bright'), size: (style.size || 22) * this.u, t0: this.time, life: style.life || 1.4, crit: !!style.crit, weight: 0, slam: false, rise: 40 * this.u, outline: token('--fx-float-outline') });
  }

  burst(x, y, color, n = 14, spread = 160, opts = {}) {
    if (this.art === 'lantern') { this.spray(x, y, Math.round(n * 0.7), { color, spread, up: opts.up || 0, lk: 'dab', size: (opts.size || 3) * 0.9 }); return; }
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2; const sp = (0.3 + Math.random()) * spread * this.u;
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (opts.up || 0) * this.u, life: 0.35 + Math.random() * 0.4, t0: this.time,
        size: (opts.size || 3) * this.u * (0.5 + Math.random()), color, g: opts.g ?? 260, glow: opts.glow ?? true });
    }
  }
  /**
   * The contact of a hit: a white-hot core at the side facing the attacker, sparks thrown away from it, a ring, a slash for
   * physical hits and a starburst for crits. o: { crit, power 0..1, dir (-1 hit from the right, +1 from the left), hold
   * (s of hit-stop: the target stays white) }; a boolean o is the crit flag (older callers).
   */
  impact(id, school = 'phys', o = false) {
    const opts = typeof o === 'object' && o ? o : { crit: !!o };
    if (this.art === 'lantern') { this.impactL(id, school, opts); return; }
    const an = this.anchor(id); if (!an) return;
    const crit = !!opts.crit; const power = clamp(opts.power ?? (crit ? 0.7 : 0.35), 0, 1); const dir = opts.dir || 0; const u = this.u;
    const col = SCHOOL_COL[school] || token('--fx-light');
    const x = an.x - dir * an.w * 0.3; const y = an.cy;
    this.cores.push({ x, y, t0: this.time, life: 0.14 + 0.12 * power + (crit ? 0.06 : 0), r: (22 + 34 * power + (crit ? 22 : 0)) * u, color: col });
    const n = Math.round(8 + 16 * power + (crit ? 12 : 0));
    for (let i = 0; i < n; i++) {
      const ang = (dir ? (dir > 0 ? 0 : Math.PI) : Math.random() * Math.PI * 2) + (Math.random() - 0.5) * 2.3;
      const sp = (110 + Math.random() * 250 * (0.6 + power)) * u;
      this.particles.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 50 * u, life: 0.22 + Math.random() * 0.3, t0: this.time,
        size: (1.4 + Math.random() * 1.8) * u, color: Math.random() < 0.3 ? token('--fx-light') : col, g: 520, glow: true, streak: true });
    }
    this.rings.push({ x, y, t0: this.time, life: 0.28 + 0.12 * power, r0: 6 * u, r1: (32 + 46 * power + (crit ? 24 : 0)) * u, color: col, width: (2 + 2.6 * power) * u });
    if (school === 'phys') this.beams.push({ kind: 'slash', x, y, t0: this.time, life: 0.2 + 0.08 * power, color: token('--fx-light'), crit, size: 1 + 0.45 * power + (crit ? 0.25 : 0), dir });
    if (crit) this.rays.push({ x, y, t0: this.time, life: 0.34, r: (64 + 46 * power) * u, color: col, rot: Math.random() * Math.PI });
    this.hitFlash(id, opts.hold || 0);
  }
  /**
   * Screen shake (px at 768 high); none when shake is off or under Reduce motion. A5 (Lantern): a light shake on crits and
   * kills only (why 'crit' or 'kill'), at most LIGHT_SHAKE px, and a landed Deathblow (why 'deathblow', A5b) a heavier one;
   * every other call shakes nothing.
   */
  shake(amt, why = null) {
    if (this.art === 'lantern') { if (why !== 'crit' && why !== 'kill' && why !== 'deathblow') return; amt = Math.min(amt, why === 'deathblow' ? DEATHBLOW_SHAKE : LIGHT_SHAKE); }
    if (settings.get('shake') && !settings.reduceMotion) this.shakeAmt = Math.max(this.shakeAmt, amt * this.u);
  }
  /** Screen shake for a hit that took `share` of the target's maximum health: none under 3 %, up to 11 px on the hero's side (6 on enemies). */
  shakeHit(share, onPlayerSide, crit = false) {
    if (this.art === 'lantern') { if (crit) this.shake(2.5 + 2 * clamp(share * 3, 0, 1), 'crit'); return; } // A5: crits only (kills: the death)
    if (share < 0.03) return;
    const k = Math.pow(clamp((share - 0.03) / 0.3, 0, 1), 0.7);
    this.shake(k * (onPlayerSide ? 11 : 6) * (crit ? 1.25 : 1) + 0.6);
  }
  /**
   * A spell or a heavy shot charging up for ms: an orb at the hands grows and draws sparks in; a heavy one (weight > 0.55)
   * adds a rune circle under the caster.
   */
  charge(id, color, ms, weight = 0.5, o = {}) {
    if (!(ms > 0) || !this.actors.get(id)) return;
    // A5 (Lantern): o.school (the charge's paint) and o.look ('bow': a lantern glint at the arrow's tip)
    this.charges.push({ id, t0: this.time, dur: ms / 1000, color, w: clamp(weight, 0, 1), school: o.school || null, look: o.look || null });
  }
  screenFlash(color, alpha = 0.35, life = 0.35) { this.flash = { color, alpha, t0: this.time, life }; }
  heal(id, o = {}) {
    if (this.art === 'lantern') { this.healL(id, o); return; }
    const an = this.anchor(id); if (!an) return;
    for (let i = 0; i < 16; i++) this.particles.push({ x: an.x + (Math.random() - 0.5) * an.w * 1.4, y: an.feet - Math.random() * 40 * this.u, vx: 0, vy: -(40 + Math.random() * 70) * this.u, life: 0.9 + Math.random() * 0.5, t0: this.time, size: 2.5 * this.u, color: token('--fx-heal-plus'), g: 0, glow: true, plus: true });
  }
  /**
   * Combat v2.1: the moment a wind-up is answered (a frost-white shatter: core, starburst, a wide ring and shards thrown
   * out) or lands (an ember flare: a red core, a ring at the feet and sparks rising through the body).
   */
  windupResult(id, answered, o = {}) {
    if (this.art === 'lantern') { this.windupResultL(id, answered, o); return; }
    const an = this.anchor(id); if (!an) return;
    const u = this.u; const col = answered ? token('--fx-answer') : token('--fx-tele-windup'); const x = an.x; const y = an.cy;
    this.cores.push({ x, y, t0: this.time, life: 0.3, r: 64 * u, color: answered ? token('--fx-answer-core') : token('--fx-ember-core') });
    this.rings.push({ x, y, t0: this.time, life: 0.55, r0: 12 * u, r1: 120 * u, color: col, width: 4 * u });
    if (answered) {
      this.rays.push({ x, y, t0: this.time, life: 0.45, r: 110 * u, color: col, rot: Math.random() * Math.PI });
      for (let i = 0; i < 26; i++) { const a = Math.random() * Math.PI * 2; const sp = (160 + Math.random() * 260) * u; this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40 * u, life: 0.35 + Math.random() * 0.35, t0: this.time, size: (1.6 + Math.random() * 2) * u, color: Math.random() < 0.35 ? token('--fx-light') : col, g: 420, glow: true, streak: true }); }
      this.shake(5);
    } else {
      this.rings.push({ x, y: an.feet, t0: this.time, life: 0.8, r0: 10 * u, r1: 80 * u, color: col, width: 3.5 * u, flat: true });
      for (let i = 0; i < 24; i++) this.particles.push({ x: x + (Math.random() - 0.5) * an.w * 1.2, y: an.feet - Math.random() * 30 * u, vx: (Math.random() - 0.5) * 30 * u, vy: -(120 + Math.random() * 140) * u, life: 0.6 + Math.random() * 0.4, t0: this.time, size: (2 + Math.random() * 1.6) * u, color: Math.random() < 0.4 ? token('--accent-hi') : col, g: 0, glow: true });
      this.shake(4);
    }
    this.hitFlash(id, 0, answered ? 0.7 : 0.5);
  }
  aura(id, color, life = 0.9) {
    const an = this.anchor(id); if (!an) return;
    if (this.art === 'lantern') { // A5: a flat ring with an ink edge and paint dabs rising, no glow
      const u = this.u; this.addFx({ kind: 'ring', x: an.x, y: an.feet, r0: 10 * u, r1: 64 * u, w: 3 * u, col: color, flat: true, edge: 0.8 * u, life });
      if (!settings.reduceMotion) for (let i = 0; i < 7; i++) this.particles.push({ x: an.x + (Math.random() - 0.5) * an.w, y: an.feet - Math.random() * 80 * u, vx: (Math.random() - 0.5) * 10 * u, vy: -42 * u, life: 0.8 * this.fxK(), t0: this.time, size: 2 * u, color, g: 0, lk: 'dab', rot: Math.random() * 6, vr: 2 });
      return;
    }
    this.rings.push({ x: an.x, y: an.feet, t0: this.time, life, r0: 10 * this.u, r1: 70 * this.u, color, width: 3 * this.u, flat: true });
    for (let i = 0; i < 12; i++) this.particles.push({ x: an.x + (Math.random() - 0.5) * an.w, y: an.feet - Math.random() * 90 * this.u, vx: 0, vy: -50 * this.u, life: 0.8, t0: this.time, size: 2.2 * this.u, color, g: 0, glow: true });
  }
  levelUp(id = 'player', level = null) {
    if (this.art === 'lantern') { this.levelUpL(id, level); return; }
    const an = this.anchor(id); if (!an) return;
    this.pillar = { x: an.x, feet: an.feet, t0: this.time, life: 2.2 };
    this.screenFlash(token('--fx-levelup-flash'), 0.25, 0.6);
    for (let i = 0; i < 60; i++) this.particles.push({ x: an.x + (Math.random() - 0.5) * 90 * this.u, y: an.feet - Math.random() * 30 * this.u, vx: (Math.random() - 0.5) * 40 * this.u, vy: -(120 + Math.random() * 220) * this.u, life: 1 + Math.random() * 1.2, t0: this.time, size: 3 * this.u, color: Math.random() < 0.5 ? token('--accent-pale') : token('--fx-levelup-mote'), g: 30, glow: true });
  }

  /**
   * Fire a projectile between two actors; resolves at impact. dur: flight time in ms, already scaled by the caller (speed,
   * tempo). opts.weight 0..1: a heavier shot is larger and leaves a brighter, longer trail.
   */
  projectile(fromId, toId, kind = 'arcane', dur = 380, opts = {}) {
    const fa = this.anchor(fromId); const ta = this.anchor(toId);
    if (!fa || !ta) return Promise.resolve();
    const d = dur;
    if (!d) return Promise.resolve();
    return new Promise((resolve) => {
      const from = { x: fa.x + (fa.x < ta.x ? 34 : -34) * this.u, y: fa.cy - 18 * this.u };
      // A5 (Lantern): opts.look, the projectile's Lantern look (art-fx-lantern.js drawLBolt); opts.arc, its own arc in px
      this.projectiles.push({ from, toId, to: { x: ta.x, y: ta.cy }, t0: this.time, dur: d / 1000, kind, resolve, w: clamp(opts.weight || 0, 0, 1),
        arc: opts.arc != null ? opts.arc * this.u : kind === 'arrow' ? 26 * this.u : kind === 'comet' ? 150 * this.u : 0, look: this.art === 'lantern' ? opts.look || null : null });
    });
  }
  /** Skip one hit: land the projectiles in flight and drop charge-ups at once. */
  landFlights() {
    for (const p of this.projectiles) p.resolve();
    this.projectiles = []; this.charges = []; this.freeze = 0;
  }
  finishAll() { // skip the step: land projectiles at once, end every pose
    this.landFlights();
    for (const a of this.actors.values()) { a.act = null; a.kb = null; if (a.deadT0) a.dead = 1; }
  }
  /** Drop floating text, rings, beams and sparks left from a fight (e.g. behind the run summary). */
  clearFx() { this.finishAll(); this.texts = []; this.wrows.clear(); this.hrows.clear(); this.flog = []; this.rings = []; this.beams = []; this.particles = []; this.cores = []; this.rays = []; this.pillar = null; this.lfx = []; } // a screen transition (A5) runs on

  // ------------------------------------------------------------------ A5: Lantern effects (art-fx-lantern.js; draft)
  // Called only while the Lantern art style is on (fx-lantern.js and the Lantern branches above); today's look never
  // reaches them. Lifetimes are seconds at 1x, divided by the speed (2x, 4x); reduced motion throws no particles and the
  // records draw still (style guide 8.4).
  /** Effect lifetimes at the animation speed: shorter at 2x and 4x (style guide 8.4). */
  fxK() { return 1 / Math.max(1, settings.speedNow || 1); }
  /** Add a Lantern effect record (drawLRec); r.life (s at 1x) is scaled by the speed; r.delay (s) starts it later. */
  addFx(r) {
    const K = this.fxK(); const rec = { ...r, t0: this.time + (r.delay || 0) * K, life: Math.max(0.06, (r.life || 0.4) * K) };
    this.lfx.push(rec); return rec;
  }
  /** Throw n Lantern particles from (x, y): o { color, colors, spread (px/s at 768 high), up, lk, size, life, g, dir, cone, grow, edge }. */
  spray(x, y, n, o = {}) {
    if (settings.reduceMotion || !(n > 0)) return;
    const u = this.u; const K = this.fxK();
    for (let i = 0; i < n; i++) {
      const a = o.dir != null ? o.dir + (Math.random() - 0.5) * (o.cone ?? 1.6) : Math.random() * Math.PI * 2;
      const sp = (0.35 + Math.random() * 0.9) * (o.spread ?? 140) * u;
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up || 0) * u, life: (o.life ?? (0.35 + Math.random() * 0.35)) * K, t0: this.time,
        size: (o.size ?? 2.4) * u * (0.6 + Math.random() * 0.7), color: o.colors ? o.colors[i % o.colors.length] : o.color, g: o.g ?? 300, lk: o.lk || 'dab',
        rot: Math.random() * 6.3, vr: (Math.random() - 0.5) * 10, grow: o.grow ?? 1, edge: !!o.edge });
    }
  }
  /**
   * A hit's contact in Lantern: its style by weapon or school (o.fx: cut, stab, pow, arrow, bloom, icestar, glyph, smoke,
   * spore, splash, rake, jaws, gore, talon, heavy), a crit's flat starburst behind it, paint flecks thrown away from the
   * attacker, and the hit flash in paper tinted by the school. o: { crit, power, dir, hold, fx, n (blades), size, high }.
   */
  impactL(id, school, o) {
    const an = this.anchor(id); if (!an) return;
    const u = this.u; const crit = !!o.crit; const power = clamp(o.power ?? (crit ? 0.7 : 0.35), 0, 1); const dir = o.dir || 0;
    const x = an.x - dir * an.w * 0.3; const y = an.cy - (o.high ? (an.cy - an.top) * 0.3 : 0);
    const P = schoolPaint(school); const paper = token('--lg-paper'); const away = dir >= 0 ? 0 : Math.PI;
    const fx = o.fx || IMPACT_STYLE[school] || 'pow';
    const size = (0.8 + 0.45 * power + (crit ? 0.25 : 0)) * (o.size || 1) * LFX_SCALE;
    const life = 0.26 + 0.14 * power + (crit ? 0.1 : 0);
    if (crit) this.addFx({ kind: 'star', x, y, size: size * 0.8, col: token('--lg-lantern'), rot: Math.random(), life: life * 1.25 });
    const rec = { x, y, dir: dir || 1, size, crit, life, seed: Math.random() * 6 };
    const n = Math.round(4 + 5 * power + (crit ? 4 : 0));
    switch (fx) {
      case 'cut': case 'stab':
        this.addFx({ ...rec, kind: fx, n: o.n || 1, col: paper });
        this.spray(x, y, n, { colors: [paper, MAT.steel, P.body], dir: away, cone: 1.3, spread: 230, g: 420, size: 2 }); break;
      case 'arrow':
        this.addFx({ ...rec, kind: 'pow', size: size * 0.55, col: paper, life: life * 0.8 });
        this.spray(x, y, Math.max(3, n - 3), { colors: [MAT.lightWood, paper], dir: away, cone: 1.8, spread: 170, g: 480, size: 1.8, lk: 'shard' }); break;
      case 'bloom':
        this.addFx({ ...rec, kind: 'bloom', life: life * 1.4 });
        this.spray(x, y, n + 2, { colors: [MAT.flame, MAT.ember], lk: 'ember', spread: 120, up: 60, g: -40, size: 1.8 });
        this.spray(x, y - 6 * u, 2, { color: MAT.smoke, lk: 'smoke', spread: 20, up: 24, g: -20, size: 7, life: 0.9, grow: 1.6 }); break;
      case 'icestar':
        this.addFx({ ...rec, kind: 'icestar', life: life * 1.3 });
        this.spray(x, y, n + 2, { colors: [MAT.ice, P.body, paper], lk: 'shard', spread: 210, g: 520, size: 2.4 }); break;
      case 'glyph':
        this.addFx({ ...rec, kind: 'glyph', life: life * 1.3 });
        this.spray(x, y, n, { colors: [MAT.arcaneLight, P.body], lk: 'ember', spread: 150, g: 0, size: 1.6 }); break;
      case 'smoke':
        this.addFx({ ...rec, kind: 'ring', r0: 6 * u, r1: 46 * u * size, w: 3 * u, col: P.deep, flat: false, life });
        this.spray(x, y, 5, { colors: [MAT.smoke, P.body], lk: 'smoke', spread: 60, g: -20, size: 7, life: 0.8, grow: 1.4 }); break;
      case 'spore':
        this.addFx({ ...rec, kind: 'spore', col: MAT.venom, life: life * 1.8 });
        this.spray(x, y, n, { colors: [MAT.venom, schoolPaint('poison').deep], spread: 90, up: 30, g: -10, size: 2 }); break;
      case 'splash':
        this.addFx({ ...rec, kind: 'splash', col: token('--lg-water'), life: life * 1.4 });
        this.spray(x, y, n + 2, { colors: [token('--lg-water'), MAT.glass], lk: 'drip', spread: 200, up: 120, g: 600, size: 1.8 }); break;
      case 'rake': case 'talon':
        this.addFx({ ...rec, kind: 'rake', size: size * (fx === 'talon' ? 0.75 : 1), col: paper });
        this.spray(x, y, n - 1, { colors: fx === 'talon' ? [paper, MAT.fur] : [paper, MAT.fur], lk: fx === 'talon' ? 'feather' : 'dab', dir: away, cone: 1.6, spread: 170, g: 260, size: 2 }); break;
      case 'jaws': case 'gore':
        this.addFx({ ...rec, kind: fx, col: paper });
        this.spray(x, y, n - 1, { colors: [paper, MAT.fur], dir: away, cone: 1.8, spread: 180, g: 360, size: 2 }); break;
      case 'heavy':
        this.addFx({ ...rec, kind: 'pow', size: size * 1.3, col: paper, life: life * 1.2 });
        this.addFx({ kind: 'ring', x: an.x, y: an.feet, r0: 10 * u, r1: 80 * u, w: 4 * u, col: token('--lg-umber'), flat: true, life: 0.5 });
        this.spray(an.x, an.feet - 4 * u, n + 4, { colors: [token('--lg-umber'), MAT.stone, paper], dir: -Math.PI / 2, cone: 2.8, spread: 200, g: 520, size: 2.6 }); break;
      default:
        this.addFx({ ...rec, kind: 'pow', col: paper });
        this.spray(x, y, n, { colors: [paper, token('--lg-umber'), P.body], spread: 180, g: 380, size: 2.2 }); break;
    }
    this.hitFlash(id, o.hold || 0);
    const a = this.actors.get(id); if (a) a.flashCol = mix(paper, P.body, 0.32);
  }
  /** A heal in Lantern: leaves and paper pluses rising, a ring of spring green at the feet; o.big: a column too (Mend Companion). */
  healL(id, o = {}) {
    const an = this.anchor(id); if (!an) return;
    const u = this.u; const P = schoolPaint('heal'); const K = this.fxK();
    this.addFx({ kind: 'ring', x: an.x, y: an.feet, r0: 12 * u, r1: 58 * u, w: 3 * u, col: P.body, flat: true, edge: 0.8 * u, life: 0.8 });
    if (o.big) this.addFx({ kind: 'column', x: an.x, feet: an.feet, size: 0.75, col: P.body, life: 1.1 });
    if (settings.reduceMotion) return;
    for (let i = 0; i < 9; i++) {
      const kind = i % 3 === 0 ? 'plus' : 'leaf';
      this.particles.push({ x: an.x + (Math.random() - 0.5) * an.w * 1.3, y: an.feet - Math.random() * 40 * u, vx: (Math.random() - 0.5) * 16 * u, vy: -(34 + Math.random() * 50) * u,
        life: (0.9 + Math.random() * 0.5) * K, t0: this.time, size: (kind === 'plus' ? 2.6 : 2.4) * u, color: kind === 'plus' ? token('--lg-paper') : i % 2 ? MAT.leaf : P.body, g: -6, lk: kind, rot: Math.random() * 6.3, vr: (Math.random() - 0.5) * 3 });
    }
  }
  /**
   * A wind-up's moment in Lantern (combat v2.1): stopped, the answer's water ring and shards (a Deathblow's mark snaps:
   * deathblowBreak); landed, EMPOWERED in burnt orange (a warning; danger stays the Deathblow's). No shake (crits and kills only).
   */
  windupResultL(id, answered, o = {}) {
    const an = this.anchor(id); if (!an) return;
    const u = this.u; const a = this.actors.get(id);
    if (answered && o.deathblow) this.deathblowBreak(id);
    else if (answered) {
      const col = token('--tele-answer');
      this.addFx({ kind: 'ring', x: an.x, y: an.feet, r0: 14 * u, r1: 96 * u, w: 4 * u, col, flat: true, edge: 1 * u, life: 0.6 });
      this.addFx({ kind: 'ring', x: an.x, y: an.cy, r0: 8 * u, r1: 60 * u, w: 2.6 * u, col, flat: false, life: 0.45 });
      this.spray(an.x, an.cy, 12, { colors: [col, token('--lg-paper')], lk: 'shard', spread: 220, g: 380, size: 2.6 });
    } else {
      const col = token('--tele-windup');
      this.addFx({ kind: 'ring', x: an.x, y: an.feet, r0: 10 * u, r1: 82 * u, w: 3.5 * u, col, flat: true, edge: 0.8 * u, life: 0.7 });
      if (!settings.reduceMotion) for (let i = 0; i < 14; i++) this.particles.push({ x: an.x + (Math.random() - 0.5) * an.w * 1.2, y: an.feet - Math.random() * 30 * u, vx: (Math.random() - 0.5) * 24 * u, vy: -(90 + Math.random() * 110) * u,
        life: (0.6 + Math.random() * 0.4) * this.fxK(), t0: this.time, size: 2.4 * u, color: i % 3 ? col : token('--tele-windup-hi'), g: 0, lk: 'flake', rot: Math.random() * 6.3, vr: 3, edge: true });
    }
    this.hitFlash(id, 0, answered ? 0.6 : 0.4);
    if (a) a.flashCol = answered ? token('--tele-answer') : token('--tele-windup-hi');
  }
  /** A5 (Lantern): an actor rises out of the ground over s seconds (the Mudlings Gulmar calls up from the fen). */
  rise(id, s = 0.7) { const a = this.actors.get(id); if (a) { a.riseT0 = this.time; a.riseDur = Math.max(0.1, s * this.fxK()); } }
  /** The Deathblow stopped (A5): its madder mark snaps in two over its owner, flakes fall, the answer's water ring spreads. */
  deathblowBreak(id) {
    const an = this.anchor(id); if (!an) return;
    const u = this.u; const a = this.actors.get(id);
    this.addFx({ kind: 'break', x: an.x, gy: an.feet + 2 * u, w: buildRadius(a ? a.kind : 'humanoid', a ? a.scale : this.u * 1.42), size: 1.2, life: 1.1 });
    this.spray(an.x, an.feet, 14, { colors: [token('--lg-madder'), token('--lg-madder'), token('--lg-paper'), token('--tele-answer')], lk: 'flake', spread: 250, up: 110, g: 420, size: 3.2, edge: true });
    if (a) a.db = null; // its build-up is spent
  }
  /**
   * The Deathblow lands (A5): its wedge falls on the struck line at the target's feet, cracks run out along the ground, a
   * madder ring and flakes fly, the frame's edge dims for a moment (an ink pulse) and the screen shakes, short and heavy
   * (A5b; none under reduced motion or with shake off).
   */
  deathblowRelease(srcId, dstId) {
    const an = this.anchor(dstId); if (!an) return;
    const u = this.u; const s = this.actors.get(srcId);
    this.addFx({ kind: 'slam', x: an.x, gy: an.feet, size: 1.2, seed: Math.random() * 9, life: 1.1 });
    this.spray(an.x, an.feet - 6 * u, 16, { colors: [token('--lg-madder'), token('--lg-ink'), token('--lg-umber')], lk: 'flake', spread: 240, up: 170, g: 560, size: 3.2, edge: true, dir: -Math.PI / 2, cone: 2.6 });
    this.transition('pulse', { x: an.x, y: an.cy, life: 0.6 });
    this.shake(DEATHBLOW_SHAKE, 'deathblow');
    if (s) s.db = null;
  }
  /**
   * A5b (Lantern): how much of the place's lamp light Gulmar has drunk (0-1): it drains as he winds up and comes back after
   * the blow (a.drink, fx-lantern.js drinkLamps); the ambient pass darkens the lamps' panes and halos by it.
   */
  lampDrain() {
    let d = 0;
    for (const a of this.actors.values()) if (a.drink) { const k = (this.time - a.drink.t0) / a.drink.dur; d = Math.max(d, k < 1 ? ease.inOut(clamp(k, 0, 1)) : clamp(1 - (k - 1) * 2.5, 0, 1)); }
    return d;
  }
  /** A5b: the lamps of the place on screen now (their panes and halos, bd.lamps and the fixed flicker lights): [x, y] in px. */
  lampPoints() {
    const bd = this.bd; const out = []; if (!bd || !bd.place) return out;
    const at = (L) => (L.factor ? ((((L.x - this.scroll * L.factor) % bd.SW) + bd.SW) % bd.SW) : L.x);
    for (const L of bd.lamps || []) { const x = at(L); if (x >= 0 && x <= this.W) out.push([x, L.y]); }
    for (const f of (bd.amb && bd.amb.flicker) || []) { if (f.factor) continue; for (const x of [].concat(f.x)) if (x >= 0 && x <= this.W) out.push([x, f.y]); }
    return out;
  }
  /** The level-up in Lantern: a column of lantern light, two rings at the feet, motes rising, a short title over the hero. */
  levelUpL(id, level) {
    const an = this.anchor(id); if (!an) return;
    const u = this.u; const L = token('--lg-lantern'); const paper = token('--lg-paper');
    this.addFx({ kind: 'column', x: an.x, feet: an.feet, size: 1.15, col: L, life: 2.0 });
    this.addFx({ kind: 'ring', x: an.x, y: an.feet, r0: 10 * u, r1: 118 * u, w: 5 * u, col: L, flat: true, edge: 1.2 * u, life: 1.0 });
    this.addFx({ kind: 'ring', x: an.x, y: an.feet, r0: 6 * u, r1: 78 * u, w: 3 * u, col: paper, flat: true, edge: 0.8 * u, life: 1.0, delay: 0.2 });
    this.addFx({ kind: 'bloomL', x: an.x, y: an.cy, size: 1.3, col: L, life: 0.9 });
    if (level != null) this.addFx({ kind: 'title', x: an.x, y: an.top - 30 * u, text: `Level ${level}`, life: 2.3 });
    if (settings.reduceMotion) return;
    for (let i = 0; i < 26; i++) this.particles.push({ x: an.x + (Math.random() - 0.5) * 90 * u, y: an.feet - Math.random() * 30 * u, vx: (Math.random() - 0.5) * 40 * u, vy: -(110 + Math.random() * 210) * u,
      life: (1 + Math.random() * 1.1) * this.fxK(), t0: this.time, size: (1.6 + Math.random()) * u, color: i % 3 ? L : paper, g: 30, lk: i % 4 ? 'ember' : 'dab', rot: Math.random() * 6.3, vr: 2 });
  }
  /**
   * A screen transition over the frame (A5): 'iris' (map to fight), 'wash' (the start camp to the map), 'dark' (into a
   * dungeon), 'bloom' (a fight to its reward, an arrival), 'pulse' (an ink pulse at the edges: a Deathblow lands). Reduced
   * motion: a short dim ('fade'); Instant: none.
   */
  transition(kind, o = {}) {
    if (this.art !== 'lantern' || settings.instant) return;
    const calm = settings.reduceMotion && kind !== 'bloom' && kind !== 'pulse';
    this.trans = { kind: calm ? 'fade' : kind, x: o.x ?? this.W / 2, y: o.y ?? this.H / 2, t0: this.time, life: Math.max(0.1, (calm ? 0.45 : o.life || 0.9) * this.fxK()) };
    this.invalidate();
  }

  seedAmbient() {
    if (this.bd && this.bd.place) { this.ambient = []; return; } // A3: a Lantern scene draws its own motes (art-scenes.js)
    const kind = (THEMES[this.theme] || {}).particles;
    this.ambient = [];
    const n = { pollen: 40, motes: 50, wind: 26, dust: 50, wisps: 18, embers: 70, stars: 50 }[kind] || 30;
    const rnd = prng(42);
    for (let i = 0; i < n; i++) this.ambient.push({ x: rnd() * this.W, y: rnd() * this.H, s: 0.5 + rnd(), p: rnd() * 10, kind });
  }

  // ------------------------------------------------------------------ frame
  /**
   * One animation frame (D175, BUG: the map and idle fights cost a full canvas paint every frame). The scene's state moves on
   * every frame exactly as before (the clock, the ambient motes, actors settling on their marks, the scroll); the canvas is
   * painted only when that paint shows something new: always outside IDLE_MODES; in them while an effect, a tween or a
   * running animation is on (busy()), when anything the paint reads changed (sig()), and after invalidate(). An idle map
   * or fight keeps its last paint (its ambient motion holds still) until then. Returns true when it painted.
   */
  frame(now) {
    const t = now / 1000;
    const dt = this.last ? Math.min(0.05, t - this.last) : 0.016;
    this.last = t;
    if (this.mustPaint()) { this.paint(dt); this.stale = false; this.painted++; this.paintedAt = this.time; return true; }
    this.coast(dt); this.stale = true; this.coasted++;
    return false;
  }

  /** Mark the canvas out of date: the next frame paints (a resize, an art style switch). */
  invalidate() { this.dirty = true; }

  /** Test hook (canvas-shot.mjs): when the last frame did not paint, paint the scene as it stands now (no time passes). */
  paintNow() { if (this.stale) { this.paint(0, true); this.stale = false; } }

  /** Does this frame need a paint? Records what was painted (lastSig) when it does. */
  mustPaint() {
    if (this.dirty || !IDLE_MODES.has(this.mode) || this.busy()) { this.dirty = false; this.lastSig = null; return true; }
    const sig = this.sig();
    // D189 (art overhaul A2b): under Lantern an idle fight repaints IDLE_FPS times a second, so the figures breathe and
    // blink between rounds; today's look keeps D175's still idle fight
    if (sig === this.lastSig) return this.art === 'lantern' && (this.mode === 'combat' || this.mode === 'boss') && this.time - (this.paintedAt || 0) >= 1 / IDLE_FPS;
    this.lastSig = sig;
    return true;
  }

  /**
   * Is an effect, a tween or a running animation on screen? Effects with a lifetime, the hit-stop, the screen shake, the
   * scroll, the dim and the backdrop cross-fade, actors in a pose, a recoil, a hit flash, a death fade or walking to their
   * mark, a prop sliding in; and the animations that carry meaning: a held telegraph (its tremble and sparks) and the
   * animated status marks (stun, burn, hex, sleep, off-balance). The idle breathing, the rank glow, the drifting backdrop
   * and the ambient motes are not counted: they hold still between paints.
   */
  busy() {
    if (this.freeze > 0 || this.prevBd || this.shakeAmt > 0 || this.flash || this.pillar) return true;
    if (this.targetSpeed !== 0 || Math.abs(this.speed) > SETTLE_SPEED || Math.abs(this.dim - this.targetDim) > SETTLE_DIM) return true;
    if (this.particles.length || this.texts.length || this.projectiles.length || this.charges.length || this.cores.length || this.rays.length || this.rings.length || this.beams.length) return true;
    if (this.lfx.length || this.trans) return true; // A5 (Lantern): effect records and a transition (empty with the switch off)
    const t = this.time; const lantern = this.art === 'lantern';
    for (const a of this.actors.values()) {
      if (a.visible === false) continue;
      if (a.act || a.kb || (a.flashT && t - a.flashT < 0.2) || (a.deadT0 && t - a.deadT0 < 0.7)) return true;
      if (a.riseT0 != null || a.drink) return true; // A5 (Lantern): a Mudling rising, Gulmar drinking
      if (a.tx != null && (a.x == null || Math.abs(a.x - a.tx) > SETTLE_PX)) return true;
      const live = a.alive !== false;
      if (a.tele && !a.teleSpent && live && !a.deadT0) return true;
      // A5: Lantern's status marks and a Deathblow's build-up are drawn from the clock and move at an idle fight's slow
      // repaint (IDLE_FPS), so they keep nothing busy; today's animated marks still do
      if (!lantern && live && (a.fxStun || a.fxBurn || a.fxHex || ((a.fxSap || a.fxOffBal) && !a.deadT0))) return true;
    }
    for (const pr of this.props) if (pr.tx != null && (pr.x == null || Math.abs(pr.x - pr.tx) > SETTLE_PX)) return true;
    return false;
  }

  /** What a paint reads besides the clock and the ambient motion, as one string (equal strings: the same picture). */
  sig() {
    const o = (x) => (x && typeof x === 'object' ? objId(x) : x);
    const p = [this.mode, this.theme, this.hub ? 1 : 0, o(this.bd), this.W, this.H, this.dpr, this.art, this.target, this.hover, this.stealth ? 1 : 0, this.desat, this.bossPhase, this.targetDim];
    for (const a of this.actors.values()) {
      p.push(a.id, a.uid, a.kind, o(a.look), a.scale, a.flip ? 1 : 0, a.visible, a.alive, a.hidden, a.dead, a.deadT0, a.rank, a.dy, a.alpha, a.tx, a.born,
        a.fxWard, a.fxStun, a.fxFrozen, a.fxHex, a.fxBurn, a.fxSap, a.fxOffBal, a.tele ? `${a.tele.kind}${a.tele.color}` : '', a.teleSpent);
    }
    for (const pr of this.props) p.push(pr.kind, pr.at, pr.tx, pr.color, pr.open, pr.mark, pr.look ? JSON.stringify(pr.look) : '');
    return p.join('|');
  }

  /**
   * A frame without a paint: the state moves on as paint() would move it (the same steps in the same order), so the next
   * paint is the one the old every-frame loop would have shown at that moment. Only reached when busy() is false, so no
   * effect, pose or random draw is pending.
   */
  coast(dt) {
    this.time += dt;
    const adt = this.freeze > 0 ? Math.max(0, dt - this.freeze) : dt;
    this.freeze = Math.max(0, this.freeze - dt); this.atime += adt;
    this.speed = lerp(this.speed, this.targetSpeed, Math.min(1, dt * 3.2));
    this.scroll += this.speed * dt;
    if (this.prevBd) { this.fade = Math.min(1, this.fade + dt / 1.4); if (this.fade >= 1) { const old = this.prevBd; this.prevBd = null; this.release(old); } }
    this.dim = lerp(this.dim, this.targetDim, Math.min(1, dt * 5));
    this.shakeAmt = 0;
    for (let i = 0; i < this.ambient.length; i++) this.moveMote(this.ambient[i], (i % 3 === 0), dt);
    for (const pr of this.props) this.moveProp(pr);
    const walking = Math.abs(this.speed) > 5;
    for (const a of this.actors.values()) {
      if (a.visible === false) continue;
      if (a.tx != null) a.x = lerp(a.x ?? a.tx, a.tx, Math.min(1, dt * (a.id.startsWith('enemy') ? 3.2 : 4)));
      const moving = walking && (a.id === 'player' || a.id === 'pet') || (a.tx != null && Math.abs(a.x - a.tx) > 3);
      a.phase = (a.phase || 0) + dt * (moving ? (a.kind === 'beast' ? 9 : 7.5) : 0);
    }
  }

  /** Paint a frame dt seconds after the last one (the scene loop as it always was). still: paint the state as it stands. */
  paint(dt, still = false) {
    this.time += dt;
    // the actor clock stops during a hit-stop
    const adt = this.freeze > 0 ? Math.max(0, dt - this.freeze) : dt;
    this.freeze = Math.max(0, this.freeze - dt); this.atime += adt;
    const ctx = this.ctx; const W = this.W; const H = this.H; const u = this.u;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // scrolling
    this.speed = lerp(this.speed, this.targetSpeed, Math.min(1, dt * 3.2));
    this.scroll += this.speed * dt;
    if (this.prevBd) { this.fade = Math.min(1, this.fade + dt / 1.4); if (this.fade >= 1) { const old = this.prevBd; this.prevBd = null; this.release(old); } }
    this.dim = lerp(this.dim, this.targetDim, Math.min(1, dt * 5));

    // shake
    let sx = 0, sy = 0;
    if (this.shakeAmt > 0.2) { sx = (Math.random() - 0.5) * this.shakeAmt; sy = (Math.random() - 0.5) * this.shakeAmt; this.shakeAmt *= Math.pow(0.02, dt); } else this.shakeAmt = 0;
    // A3: the title beat's camera, looking up into the sky and tilting down to the fire (titleBeat())
    // the heroes are not there while the camera looks up; they fade in by the fire as it tilts down (camK)
    let cam = 0; this.camK = 1;
    if (this.camTilt) { const k = clamp((this.time - this.camTilt.t0) / this.camTilt.dur, 0, 1); cam = this.camTilt.from * (1 - ease.inOut(k)); this.camK = this.camTilt.fade ? ease.inOut(k) : 1; if (k >= 1) this.camTilt = null; }
    ctx.save(); ctx.translate(sx, sy + cam);

    const fadeIn = this.prevBd ? ease.inOut(this.fade) : 1;
    if (this.prevBd) this.drawBack(ctx, this.prevBd, 1);
    this.drawBack(ctx, this.bd, fadeIn);

    this.drawAmbient(ctx, dt, false, still);
    // A3: a Lantern scene's ambient motion (haze, glints, sway, smoke, birds), behind the props and the actors
    if (this.prevBd && this.prevBd.place) drawSceneAmbient(ctx, this.prevBd, this.scroll, this.time, false, settings.reduceMotion, 1 - fadeIn);
    const lite = this.mode === 'combat' || this.mode === 'boss'; // a fight: a lighter ambient pass (R9)
    if (this.bd.place) { this.bd.drain = this.lampDrain(); drawSceneAmbient(ctx, this.bd, this.scroll, this.time, false, settings.reduceMotion, fadeIn, lite); }
    // props (set pieces) scroll with the ground
    for (const pr of this.props) this.drawProp(ctx, pr, still);
    // A5 (Lantern): dust streaks along the road while the world scrolls (travel), from the clock and the scroll
    if (this.art === 'lantern' && Math.abs(this.speed) > 5 && !settings.reduceMotion) drawTravelStreaks(ctx, W, this.groundY, this.scroll, this.speed, u, this.time);

    // actors sorted by depth
    const walking = Math.abs(this.speed) > 5;
    const list = [...this.actors.values()].filter((a) => a.visible !== false).sort((a, b) => (a.dy || 0) - (b.dy || 0));
    for (const a of list) {
      if (a.tx != null) a.x = lerp(a.x ?? a.tx, a.tx, Math.min(1, dt * (a.id.startsWith('enemy') ? 3.2 : 4)));
      const moving = walking && (a.id === 'player' || a.id === 'pet') || (a.tx != null && Math.abs(a.x - a.tx) > 3);
      a.phase = (a.phase || 0) + dt * (moving ? (a.kind === 'beast' ? 9 : 7.5) : 0);
      this.drawActor(ctx, a, moving);
    }
    if (this.prevBd) this.drawFront(ctx, this.prevBd, 1 - fadeIn);
    this.drawFront(ctx, this.bd, fadeIn);

    this.drawFx(ctx, dt);
    this.drawAmbient(ctx, dt, true, still);
    if (this.bd.place) drawSceneAmbient(ctx, this.bd, this.scroll, this.time, true, settings.reduceMotion, fadeIn, lite);
    ctx.restore();

    // grade + vignette, desaturation, dim and the screen flash (art-fx.js drawGrade); the flash ends here
    const th = this.palette();
    let flash = null;
    if (this.flash) {
      const k = (this.time - this.flash.t0) / this.flash.life;
      if (k >= 1) this.flash = null; else flash = { color: this.flash.color, alpha: this.flash.alpha * (1 - k) };
    }
    drawGrade(ctx, W, H, th.grade, this.desat, this.dim, flash);
    // A5 (Lantern): a screen transition over the whole frame (transition())
    if (this.trans) { const k = (this.time - this.trans.t0) / this.trans.life; if (k >= 1) this.trans = null; else if (k >= 0) drawLTransition(ctx, this.trans, k, W, H, u); }
  }

  drawActor(ctx, a, moving) {
    const gy = this.groundY + (a.dy || 0) + (a.riseT0 != null ? (1 - ease.out(clamp((this.time - a.riseT0) / a.riseDur, 0, 1))) * 46 * this.u : 0); // A5: a Mudling rising
    const t = this.time; const at = this.atime; const u = this.u;
    let act = null;
    let windup = false;
    if (a.act) { const raw = (at - a.act.t0) / a.act.dur; if (raw >= 1) a.act = null; else { act = { kind: a.act.kind, p: poseP(a.act, raw) }; windup = a.act.heavy && a.act.contact != null && raw < a.act.contact; } }
    // telegraph: an enemy whose next action is heavy or a cast holds its wind-up until it acts
    const tele = a.tele && !a.teleSpent && a.alive !== false && !a.deadT0 && a.visible !== false ? a.tele : null;
    let tremble = 0;
    if (tele && !act && a.kind !== 'boss' && a.kind !== 'shard') {
      act = a.kind === 'humanoid' ? { kind: tele.kind === 'cast' ? 'cast' : 'smash', p: tele.kind === 'cast' ? TELE_POSE.cast : TELE_POSE.smash } : { kind: 'hit', p: 0.5 };
      if (!settings.reduceMotion) tremble = Math.sin(t * 38) * (tele.kind === 'heavy' ? 1.6 : 0.7) * u;
    }
    if (windup && !settings.reduceMotion) tremble = Math.sin(t * 44) * 2 * u;
    // A3 (Lantern): at class select the hero holds its class's pose in the firelight, reached by a short flourish
    let posed = false;
    if (!act && a.id === 'player' && this.mode === 'create' && this.bd && this.bd.place === 'select' && SELECT_POSE[a.classId]) {
      const P = SELECT_POSE[a.classId]; const k = settings.reduceMotion ? 1 : clamp((at - (a.poseT0 || 0)) / POSE_IN, 0, 1);
      act = { kind: P.kind, p: P.p * ease.out(k) }; posed = true;
    }
    const lanternFx = this.art === 'lantern';
    // A5 (Lantern): a Deathblow building over its turns, under its owner (art-fx-lantern.js drawDeathblowBuild; app.js sets a.db)
    if (lanternFx && a.db && a.db.level > 0 && a.alive !== false && !a.deadT0 && a.visible !== false) {
      const an = this.anchor(a.id); if (an) drawDeathblowBuild(ctx, an, gy, a.kind, a.scale, a.db.level, u, t, settings.reduceMotion);
    }
    if (tele) { // art-fx.js; drawn at the anchor of the last frame (before this frame's lunge), as before R5
      const an = this.anchor(a.id);
      let spark = null;
      if (an && lanternFx) { // A5: the Lantern telegraph; a Deathblow's stroke runs along the ground to its target
        const tg = tele.deathblow ? this.anchor(tele.target === 'pet' && this.actors.get('pet') ? 'pet' : 'player') : null;
        spark = drawLTelegraph(ctx, an, gy, a.kind, a.scale, a.db && a.db.level >= 1 ? { ...tele, built: true } : tele, u, t, tg ? tg.x : null, tg ? tg.feet : null, settings.reduceMotion);
      } else if (an) spark = drawTelegraph(ctx, an, gy, a.kind, a.scale, tele, u, t);
      if (spark) this.particles.push(spark);
    }
    let lunge = 0;
    // R7-1 item 2 (blind round 7 skipper: back at class select from the Legacy hall the Rogue stood behind the info panel): the
    // class-select pose steps the fixed SELECT_LUNGE, never the reach of the last fight's strike (director.js lungeDist)
    if (act && act.kind === 'melee' && (a.kind === 'humanoid') && a.id === 'player') lunge = Math.sin(clamp(act.p, 0, 1) * Math.PI) * (posed ? SELECT_LUNGE : (a.lungeDist || SELECT_LUNGE)) * u;
    if (act && act.kind === 'melee' && a.id === 'pet') lunge = Math.sin(clamp(act.p, 0, 1) * Math.PI) * 70 * u;
    if (act && (act.kind === 'melee' || act.kind === 'smash') && a.id.startsWith('enemy') && a.kind !== 'boss' && !(tele && !a.act)) lunge = -Math.sin(clamp(act.p, 0, 1) * Math.PI) * 60 * u;
    // recoil from a hit
    let kbx = 0;
    if (a.kb) { const k = (at - a.kb.t0) / a.kb.dur; if (k >= 1) a.kb = null; else kbx = a.kb.dir * a.kb.dist * (k < 0.18 ? ease.out(k / 0.18) : 1 - ease.inOut((k - 0.18) / 0.82)); }
    lunge += kbx + tremble;
    a.lunge = lunge; a.tremble = tremble; // anchor(): nameplates follow the lunge and recoil, not the telegraph's tremble
    const flash = a.flashT ? clamp(1 - (t - a.flashT) / 0.2, 0, 1) * (a.flashK ?? 1) : 0;
    let dead = a.dead || 0;
    // the fall takes 0.7 s (a figure's: divided by the speed, style guide 8.4)
    if (a.deadT0) { dead = clamp((t - a.deadT0) / (isFigure(a.look) ? 0.7 / Math.max(1, settings.speedNow || 1) : 0.7), 0, 1); if (dead >= 1) a.dead = 1; }
    const camK = this.camK ?? 1; // A3: the title beat fades the heroes in (1 otherwise)
    if (camK <= 0.01) return;
    // A5 (Lantern): an add rising out of the fen (a Mudling: rise()) comes up from the ground and fades in
    let riseK = 1;
    if (a.riseT0 != null) { riseK = clamp((t - a.riseT0) / a.riseDur, 0, 1); if (riseK >= 1) a.riseT0 = null; }
    const alpha = (a.alpha ?? 1) * (a.kind === 'humanoid' && a.id === 'player' && this.stealth ? 0.55 : 1) * (dead > 0 && a.id !== 'player' ? 1 - clamp((dead - 0.6) / 0.4, 0, 0.75) : 1) * camK * riseK;
    const x = a.x + lunge;
    // shadow, the target / hover ring, the rank aura (art-fx.js)
    if (camK < 1) { ctx.save(); ctx.globalAlpha *= camK; drawShadow(ctx, a.kind, x, gy, a.scale, a.look, u); ctx.restore(); } else drawShadow(ctx, a.kind, x, gy, a.scale, a.look, u);
    if (a.id.startsWith('enemy') && a.alive !== false && !a.deadT0 && (this.target === a.id || this.hover === a.id)) drawTargetRing(ctx, a.kind, x, gy, a.scale, u, this.target === a.id);
    if (a.alive !== false && !a.deadT0) drawRankAura(ctx, a.rank, x, gy, a.scale, t);
    ctx.save(); ctx.globalAlpha *= alpha;
    const anim = { t: at + (a.born || 0) * 0.37 + (a.id.length * 0.9), walk: moving ? 1 : 0, phase: a.phase, act, flash: 0, dead, flip: a.flip, bossPhase: this.bossPhase };
    // A5 (Lantern): the lamp light Gulmar drinks fills his maw and gullet as he winds up, and fades after (drinkLamps)
    if (a.drink) { const k = (t - a.drink.t0) / a.drink.dur; anim.glow = k < 1 ? ease.in(clamp(k, 0, 1)) : Math.max(0, 1 - (k - 1) * 2.5); if (k > 1.4) a.drink = null; }
    // Lantern: the painted rig, lit by the backdrop's key light; a see-through actor (stealth, a fading body) is painted
    // flat, one fill per shape, so its layered fills do not show through each other
    const lantern = !!(a.look && a.look.lantern) && a.kind !== 'boss' && a.kind !== 'shard';
    const figure = lantern && isFigure(a.look); // art overhaul A2: a Lantern figure (art-figures.js)
    if (lantern) { anim.light = this.keyLight(x, a.rank); anim.flatPaint = !figure && alpha < 0.999 && !(flash > 0.02); anim.calm = settings.reduceMotion; }
    const draw = (c) => {
      if (figure) drawFigure(c, x, gy, a.scale, a.look, anim);
      else if (a.kind === 'humanoid') drawHumanoid(c, x, gy, a.scale, a.look, anim);
      else if (a.kind === 'beast' || a.kind === 'hawk') drawBeast(c, x, gy, a.scale, a.look, anim);
      else if (a.kind === 'boss') drawBoss(c, x, gy, a.scale, { ...anim, flash });
      else if (a.kind === 'shard') drawShard(c, x, gy, a.scale, anim);
    };
    // the hit flash tints only the actor's own pixels (drawn on a scratch canvas), not the scene behind it
    if (flash > 0.02 && a.kind !== 'boss') this.drawFlashed(ctx, a, x, gy, flash, draw);
    else if (figure && alpha < 0.999) {
      // a see-through figure (stealth, a fading or fallen body) is painted whole on the scratch canvas, then faded as one
      // picture, so its parts do not show through each other; a body that has fallen and lies still is kept as that picture
      const still = dead >= 1 && !act && !a.kb;
      const key = still ? `${objId(a.look)}|${a.scale}|${a.flip ? 1 : 0}|${anim.light.dir}|${anim.light.lit}|${anim.light.shade}|${this.dpr}` : null;
      const C = a.corpse;
      if (key && C && C.key === key) ctx.drawImage(C.cv, 0, 0, C.pw, C.ph, x + C.dx, gy + C.dy, C.bw, C.bh);
      else this.drawFlashed(ctx, a, x, gy, 0, draw, key);
    } else draw(ctx);
    ctx.restore();
    // ward bubble / status visuals (art-fx.js); a burning actor throws an ember now and then
    if (lanternFx) { // A5: the Lantern marks (art-fx-lantern.js drawStatusL), from the clock
      const live = a.alive !== false && !a.deadT0;
      if (!(a.fxWard || a.fxEvasion || (live && (a.fxStun || a.fxBurn || a.fxFrozen || a.fxHex || a.fxSap || a.fxOffBal || a.fxChill || a.fxBleed || a.fxMarked || a.fxSilenced || a.fxTrap)))) return;
      const an = this.anchor(a.id);
      const S = { ward: a.fxWard ? (a.id === 'player' || a.id === 'pet' ? schoolPaint('arcane').body : token('--lg-ochre')) : null, evasion: !!a.fxEvasion,
        stun: live && a.fxStun, frozen: live && a.fxFrozen, chill: live && a.fxChill, burn: live && a.fxBurn, bleed: live && a.fxBleed, marked: live && a.fxMarked,
        silenced: live && a.fxSilenced, sapped: live && a.fxSap, hexed: live && a.fxHex, offBal: live && a.fxOffBal, trap: live && a.fxTrap };
      for (const s of drawStatusL(ctx, an, gy, S, u, t, a.kind, a.scale, settings.reduceMotion)) this.particles.push(s);
      return;
    }
    if (!(a.fxWard || a.fxStun || a.fxBurn || a.fxFrozen || a.fxHex || a.fxSap || a.fxOffBal)) return;
    const an = this.anchor(a.id); const live = a.alive !== false;
    if (a.fxWard) drawWard(ctx, an, u);
    if (a.fxStun && live) drawStun(ctx, an, u, t);
    if (a.fxBurn && live) { const spark = burnSpark(an, u, t); if (spark) this.particles.push(spark); }
    if (a.fxFrozen && live) drawFrozen(ctx, an);
    if (a.fxHex && live) drawHex(ctx, an, u, t);
    if (a.fxSap && live && !a.deadT0) drawSleep(ctx, an, u, t);
    if (a.fxOffBal && live && !a.deadT0) { const spark = drawOffBalance(ctx, an, gy, a.kind, a.scale, u, t); if (spark) this.particles.push(spark); }
  }

  /**
   * Lantern: the key light of the backdrop on screen for an actor standing at x (art-world.js LANTERN_THEMES key: where it
   * stands and its warm and shadow colours; the sun to the right where the backdrop has none), and an elite's heavier edge.
   */
  keyLight(x, rank) {
    const key = (this.bd && this.bd.lantern && this.bd.theme && this.bd.theme.key) || null;
    const kx = key ? key.x * this.W : this.W * 0.85;
    return { dir: kx >= x ? 1 : -1, lit: (key && key.lit) || DEFAULT_KEY.lit, shade: (key && key.shade) || DEFAULT_KEY.shade, heavy: rank === 'elite' || rank === 'rare' || rank === 'dboss' || rank === 'finale' };
  }

  /**
   * Draw an actor through a scratch canvas and tint its pixels white by `flash` (the contact frame of a hit); the canvas is
   * drawn at the context's alpha. keep (a Lantern figure lying still): the picture is kept on the actor under that key.
   */
  drawFlashed(ctx, a, x, gy, flash, draw, keep = null) {
    const u = this.u; const L = a.look || {}; const k = isFigure(L) ? Math.max(1, figureBox(L).top / 112) : L.lantern ? Math.max(L.size || 1, (L.build || 1) / 1.15) : L.size || 1;
    const bw = 340 * u * k; const bh = 360 * u * k; const left = x - bw / 2; const top = gy - bh + 30 * u;
    const dpr = this.dpr; const pw = Math.ceil(bw * dpr); const ph = Math.ceil(bh * dpr);
    let oc = keep ? null : this.flashCanvas || (this.flashCanvas = document.createElement('canvas'));
    if (keep) { oc = document.createElement('canvas'); oc.width = pw; oc.height = ph; }
    if (oc.width < pw || oc.height < ph) { oc.width = Math.max(oc.width, pw); oc.height = Math.max(oc.height, ph); }
    const o = oc.getContext('2d');
    o.setTransform(1, 0, 0, 1, 0, 0); o.globalCompositeOperation = 'source-over'; o.globalAlpha = 1; o.clearRect(0, 0, pw, ph);
    o.setTransform(dpr, 0, 0, dpr, -left * dpr, -top * dpr);
    draw(o);
    o.setTransform(1, 0, 0, 1, 0, 0);
    if (flash > 0.02) {
      o.globalCompositeOperation = 'source-atop';
      // A5 (Lantern): the flash is paper tinted by the hit's school (impactL sets a.flashCol), not white
      o.fillStyle = this.art === 'lantern' ? rgba(a.flashCol || token('--lg-paper'), 0.78 * clamp(flash, 0, 1)) : rgba(token('--fx-light'), 0.85 * clamp(flash, 0, 1)); o.fillRect(0, 0, pw, ph);
      o.globalCompositeOperation = 'source-over';
    }
    ctx.drawImage(oc, 0, 0, pw, ph, left, top, bw, bh);
    if (keep) a.corpse = { key: keep, cv: oc, pw, ph, dx: left - x, dy: top - gy, bw, bh };
  }

  /** A prop's place this frame (where it is drawn), then its slide toward its mark (an arriving one); kept as pr.dx. */
  moveProp(pr) {
    const x = pr.x != null ? pr.x : this.W * (pr.at || 0.66);
    if (pr.tx != null) pr.x = lerp(pr.x ?? pr.tx, pr.tx, Math.min(1, 0.06));
    pr.dx = x;
    return x;
  }

  /** A set piece (art-props.js), an NPC (art-actors.js) or a tree (art-world.js) on the ground line; an arriving one slides in. */
  drawProp(ctx, pr, still = false) {
    const u = this.u; const gy = this.groundY; const t = this.time;
    const x = still && pr.dx != null ? pr.dx : this.moveProp(pr);
    const th = this.palette();
    if (pr.kind === 'hero' && artStyle() === 'lantern') { // A3: one of the party at class select, back by the fire
      const L = heroLook(pr.classId); const k = this.keyLight(x); const sc = 1.5 * u * (pr.s || 1); const y = gy - (pr.dy || 0) * u;
      const fade = this.camK ?? 1; if (fade <= 0.01) return;
      ctx.save(); ctx.globalAlpha *= fade;
      drawShadow(ctx, 'humanoid', x, y, sc, L, u);
      drawFigure(ctx, x, y, sc, L, { t: t * 0.9 + (pr.ph || 0), flip: !!pr.flip, light: { ...k, lit: mix(k.lit, k.shade, 0.3) }, calm: settings.reduceMotion });
      ctx.restore();
      return;
    }
    if (pr.kind === 'npc') {
      // art overhaul A2: under Lantern the NPC is a figure of its role (quest giver, vendor, trainer), lit by the scene's key
      if (artStyle() === 'lantern' && pr.role) drawFigure(ctx, x, gy, 1.4 * u, npcLookFor(this.theme, pr.role), { t: t + 3, flip: true, light: this.keyLight(x), calm: settings.reduceMotion });
      else drawHumanoid(ctx, x, gy, 1.4 * u, pr.look, { t: t + 3, flip: true });
      if (pr.mark) drawQuestMark(ctx, pr.mark, x, gy, u, t); // floating quest mark
    } else if (pr.kind === 'oak') oak(ctx, x, gy, u * 1.3, { near: shade(th.near, 0.1), leaf: shade(th.near, 0.12), light: th.light }, prng(7));
    else if (pr.kind === 'pine') pine(ctx, x, gy, u * 1.6, th.near, prng(8));
    else drawSetPiece(ctx, pr.kind, x, gy, u, t, th, pr);
  }

  /** Effects (art-fx.js draws them): this keeps the records, ends them, moves the particles and lays out the floats. */
  drawFx(ctx, dt) {
    const t = this.time; const u = this.u;
    const lantern = this.art === 'lantern'; const calm = lantern && settings.reduceMotion;
    // charge-ups: an orb at the caster's hands grows and pulls sparks in; heavy ones draw a rune circle on the ground
    for (const c of [...this.charges]) {
      const k = (t - c.t0) / c.dur; const an = this.anchor(c.id);
      if (k >= 1 || !an) { this.charges.splice(this.charges.indexOf(c), 1); continue; }
      const toward = an.x < this.W * 0.5 ? 1 : -1;
      const spark = lantern ? drawLCharge(ctx, an, toward, k, c.w, c.school || 'arcane', u, t, c.look, calm) : drawCharge(ctx, an, toward, k, c.w, c.color, u, t); if (spark) this.particles.push(spark);
    }
    // projectiles, with trails: the flight path is here, the shot and its trail in art-fx.js (A5: a Lantern look in art-fx-lantern.js)
    for (const p of [...this.projectiles]) {
      const k = (t - p.t0) / p.dur;
      const ta = this.anchor(p.toId); if (ta) { p.to.x = ta.x; p.to.y = ta.cy; }
      if (k >= 1) { this.projectiles.splice(this.projectiles.indexOf(p), 1); p.resolve(); continue; }
      const ease1 = (q) => (p.kind === 'arrow' ? q : ease.in(q));
      const at = (q) => { const e = ease1(clamp(q, 0, 1)); return [lerp(p.from.x, p.to.x, e), lerp(p.from.y, p.to.y, e) - Math.sin(e * Math.PI) * p.arc]; };
      for (const s of (p.look ? drawLBolt(ctx, p.look, p.w, k, at, u, t, calm) : drawBolt(ctx, p.kind, p.w, k, at, u, t))) this.particles.push(s);
    }
    // A5 (Lantern): the effect records (impacts, rings, slams, glints, titles; art-fx-lantern.js drawLRec); a record that
    // starts later (delay) waits
    for (const r of [...this.lfx]) {
      const k = (t - r.t0) / r.life;
      if (k >= 1) { this.lfx.splice(this.lfx.indexOf(r), 1); continue; }
      if (k >= 0) { ctx.save(); drawLRec(ctx, r, k, u, t, calm); ctx.restore(); }
    }
    // impact cores (a white-hot flash at the contact point), crit starbursts, rings, slashes
    for (const c of [...this.cores]) { const k = (t - c.t0) / c.life; if (k >= 1) { this.cores.splice(this.cores.indexOf(c), 1); continue; } drawCore(ctx, c, k); }
    for (const b of [...this.rays]) { const k = (t - b.t0) / b.life; if (k >= 1) { this.rays.splice(this.rays.indexOf(b), 1); continue; } drawRays(ctx, b, k, u); }
    for (const r of [...this.rings]) { const k = (t - r.t0) / r.life; if (k >= 1) { this.rings.splice(this.rings.indexOf(r), 1); continue; } drawRing(ctx, r, k); }
    for (const b of [...this.beams]) { const k = (t - b.t0) / b.life; if (k >= 1) { this.beams.splice(this.beams.indexOf(b), 1); continue; } drawSlash(ctx, b, k, u); }
    // level-up pillar
    if (this.pillar) { const k = (t - this.pillar.t0) / this.pillar.life; if (k >= 1) this.pillar = null; else drawPillar(ctx, this.pillar, k, u); }
    // particles: they move here
    ctx.save();
    for (const q of [...this.particles]) {
      const k = (t - q.t0) / q.life; if (k >= 1) { this.particles.splice(this.particles.indexOf(q), 1); continue; }
      q.vy += (q.g || 0) * u * dt; q.x += q.vx * dt; q.y += q.vy * dt;
      if (q.lk) drawLParticle(ctx, q, 1 - k, t - q.t0, u); else drawParticle(ctx, q, 1 - k); // A5: a Lantern dab (lk) or today's spark
    }
    ctx.restore();
    if (this.particles.length > 900) this.particles.splice(0, this.particles.length - 900);
    // floating text: damage numbers slam in (crits larger, slower, shaking), then rise a little and fade
    for (const f of [...this.texts]) {
      const age = t - f.t0; const k = age / f.life;
      const cutK = f.cut != null && t > f.cut ? (t - f.cut) / WORD_CUT : 0; // a word whose row the next word took
      if (k >= 1 || cutK >= 1) { this.texts.splice(this.texts.indexOf(f), 1); continue; }
      if (age < 0) continue; // a word waiting for its row
      let sc = 1;
      if (f.slam) {
        const s0 = f.word ? 1.45 : f.crit ? 2.1 : 1.5 + 0.35 * f.weight; const sd = f.crit ? 0.17 : 0.11; const rest = f.crit && !f.word ? 1.1 : 1;
        sc = age < sd ? lerp(s0, rest * 0.92, ease.out(age / sd)) : age < sd + 0.08 ? lerp(rest * 0.92, rest, (age - sd) / 0.08) : rest;
      } else if (!f.small && age < 0.1) sc = 0.75 + 2.5 * age;
      const y = f.y - f.rise * ease.out(clamp(age / (f.crit ? 1.25 : 0.9), 0, 1));
      const jx = f.crit && f.slam && age < 0.32 ? Math.sin(age * 95) * 3.2 * u * (1 - age / 0.32) : 0;
      const a = (k < 0.72 ? 1 : 1 - (k - 0.72) / 0.28) * (1 - cutK);
      if (lantern) drawLFloat(ctx, f, f.x + jx, y, sc, a, u, age); else drawFloat(ctx, f, f.x + jx, y, sc, a, u);
    }
  }

  drawAmbient(ctx, dt, front, still = false) {
    const u = this.u; const t = this.time;
    ctx.save();
    for (let i = 0; i < this.ambient.length; i++) {
      const p = this.ambient[i];
      if ((i % 3 === 0) !== front) continue;
      if (!still) this.moveMote(p, front, dt);
      drawMote(ctx, p, front, u, t);
    }
    ctx.restore();
  }
  /** An ambient mote drifts for dt seconds (its kind's motion, the scroll) and wraps round the screen. */
  moveMote(p, front, dt) {
    const u = this.u; const t = this.time; const W = this.W; const H = this.H; const sp = this.speed;
    const k = p.kind;
    let vx = -sp * (front ? 0.9 : 0.35) * 0.05, vy = 0;
    if (k === 'pollen') { vx += 8 * u; vy = Math.sin(t + p.p) * 6 * u; }
    if (k === 'motes') { vx += 4 * u; vy = -3 * u + Math.sin(t * 0.7 + p.p) * 4 * u; }
    if (k === 'wind') { vx += -260 * u * p.s; }
    if (k === 'dust') { vx += -30 * u * p.s; vy = Math.sin(t + p.p) * 5 * u; }
    if (k === 'wisps') { vx += Math.sin(t * 0.5 + p.p) * 10 * u; vy = Math.cos(t * 0.6 + p.p) * 8 * u; }
    if (k === 'embers') { vx += 10 * u; vy = -40 * u * p.s; }
    if (k === 'stars') { vy = -10 * u * p.s; }
    p.x += vx * dt - sp * dt * (front ? 0.6 : 0.15); p.y += vy * dt;
    if (p.x < -20) p.x += W + 40; if (p.x > W + 20) p.x -= W + 40; if (p.y < -20) p.y += H + 40; if (p.y > H + 20) p.y -= H + 40;
  }
}

/** A3: each class's pose at class select (Lantern): an action held part way (pose progress), reached in POSE_IN s. */
const SELECT_POSE = { rogue: { kind: 'melee', p: 0.27 }, hunter: { kind: 'shoot', p: 0.5 }, mage: { kind: 'cast', p: 0.45 } };
const POSE_IN = 0.75;
/** R7-1 item 2: the class-select melee pose's step forward (actor units; the strike's reach before any fight sets its own). */
const SELECT_LUNGE = 120;
/** Held pose of a telegraph wind-up (pose progress): the weapon raised, or the hands up for a cast. */
const TELE_POSE = { melee: 0.26, smash: 0.26, cast: 0.42 };
/** Pose keys (pose progress) at contact: the melee strike lands, a cast or a bow is released. */
const POSE_KEY = { melee: 0.5, smash: 0.5, cast: 0.6, shoot: 0.6 };
/**
 * Pose progress of an action at real progress raw: the wind-up up to the contact key fills act.contact of the time. A melee
 * wind-up raises the weapon and holds it, then strikes in the last 30 % (anticipation); a cast or a bow draw eases into
 * full draw and holds there until the release.
 */
function poseP(act, raw) {
  const key = POSE_KEY[act.kind];
  if (act.contact == null || key == null) return raw;
  const c = clamp(act.contact, 0.05, 0.95); const from = Math.min(act.from || 0, key);
  if (raw >= c) return key + (1 - key) * ((raw - c) / (1 - c));
  const k = raw / c;
  if (act.kind === 'melee' || act.kind === 'smash') {
    const top = Math.max(0.33, from); const split = 0.7;
    return k < split ? from + (top - from) * ease.out(k / split) : top + (key - top) * ease.in((k - split) / (1 - split));
  }
  return from + (key - from) * ease.out(k);
}
