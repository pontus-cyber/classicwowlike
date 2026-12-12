// App orchestrator: owns the bridge, scene, HUD, screens and windows; turns input into actions and
// plays each step through the director. Presentation only.
// Input during a combat round (owner feedback 2026-11-10): an action key or button queues one next action, shown on the
// action bar, and pressing the same one again changes nothing, so mashing cannot run rounds together; Space or a click
// skips to the end of the hit on screen. Outside rounds any input finishes the step at once.
// Combat v2 (docs/specs/combat-v2.md 10.3): in the engage round the engage panel's options act on the current target (keys
// Q, W, E; the Mage's Pre-cast: Q, then a spell key), and hovering an option previews it on the tracks (R.engagePreview).
// Combat v2.1 (combat-v2.md 10.9): the wind-up hovered on a track, the ruler or a nameplate (the bar marks what answers it),
// and a wind-up's own telegraph. Toasts: the same message merges ("×2") and at most two show at once (a queue holds the
// rest), placed where no panel is: under the ruler in a fight, left of the zone map on the map.
// Dev tools (owner feedback 2026-11-11; engine-api.md 12): the Dev menu (dev-menu.js) opens with the backquote key or its
// corner button; each of its ops runs through devAct (the bridge's dev, R.debug) and the result is shown at once, as a
// loaded state (no animation). ?dev=0 or the settings hide it.
// Start camp (docs/specs/expedition.md 2, 9.1; prep.js): phase PREP shows the prep screen over the camp scene, its keys go
// to prepKey (1-8, A-I, R, Enter). Since D116 new runs start on the expedition map with the start camp; the Dev menu's
// setting "Classic map (old)" sets the map new runs get (the bridge's setRunMode; at class select at once). Esc also puts
// the map's armed Spyglass away.
// Sound (audio.js, docs/specs/audio.md; D127): each step is one audio step (the decision view's Deathblow telegraph and
// Furnace cues after it); a click on a button or card, an error toast and a window opening or closing have their cues.
// D150 (owner 2026-11-14, text pass): on the zone map X presses the Pass through offer shown on a node (screens.js); a bar
// key refused for lack of resource while the guide's G15 is open shows G15's coach line in place of the refusal toast.
// R7-3 (draft): the saved run's actions (RESUME_RUN, NEW_RUN, SAVE_QUIT) show their result at once (jumpTo); a continued run, or
// the first run started after earlier play, gets the welcome (welcome: the level-up banner's form); Enter on the title continues.
import { createBridge, flags } from './engine-bridge.js';
import { Scene } from './scene.js';
import { createHud, nextSpeed } from './hud.js';
import { createScreens, disarmSpyglass, elitePeril } from './screens.js';
import { prepKey } from './prep.js';
import { createWindows } from './windows.js';
import { Director } from './director.js';
import { initTooltip, hide as hideTip, refreshTip, quietTips } from './tooltip.js';
import { createDevMenu } from './dev-menu.js';
import { createOnboarding } from './onboarding.js';
import { noOpenerPanel, answersToShow, hasAnswer } from './tracks.js'; // R6-4: fight 1 of a demo first run has no opener panel; R7-7: the finale's Deathblow keys
import { createAudio, CLICKABLE } from './audio.js';
import { settings } from './settings.js';
import { h, clear, lv } from './util.js'; // lv: Legacy's hero scale (identity off)
import { enemyLook } from './art-actors.js';
import { giverRole } from './looks.js'; // R7-1: a quest giver's figure by its title
// telegraph colours (tokens.css --fx-tele-*): a heavy blow in orange (the target ring is red), a cast in its school's colour
// (an unknown school: magic's), a wind-up in ember red
import { TELE, TELE_CAST, artStyle, onTheme } from './theme.js';
import * as FXL from './fx-lantern.js'; // art overhaul A5 (Lantern only): status marks, a Deathblow's build-up, the page's motion state
import { HEAT_WORDS, setTimeWords, tolls, BAGS_FULL, AUTO_DIM_LINE, BELL_FIGHT_LOG, AUTO_HOLD, autoHoldLine, holdKeyLine, recapLine, AUTO_MODE, RESUME_TEXT, runPlace, sinceLastLine, AUTO_OFF, autoModeOffToast } from './ui-text.js';
/** R5-2c E1 (design-2026-12-02-r5.md 6, D195, draft): the walking mode hands over when the hero's health share is under this. */
export const AUTO_ROUTE_HP = 0.50;
/** R7-3 (draft): the UI actions of the saved run, shown as a loaded state (App.jumpTo). */
const JUMPS = new Set(['RESUME_RUN', 'NEW_RUN', 'SAVE_QUIT']);
/** R7-3 (draft): how long the welcome stays when no key or click closes it first (ms). */
export const WELCOME_MS = 9000;
/** R5-2c E2 (draft): the recap line follows a fight autoplay played at this speed or faster (0: Instant). */
export const RECAP_SPEED = 4;
/** R5-2c E1: the walking mode's pause between its map steps at speed 1 (ms; divided by the speed, never under WALK_MIN_MS). */
export const WALK_STEP_MS = 400;
export const WALK_MIN_MS = 60;

/**
 * R7-7 (docs/handoffs/design-2026-12-12-r7.md 5.2, D209, draft): the finale boss's first Deathblow is still to come: neither
 * stopped nor landed (his STAGGERED or EMPOWERED carries no Deathblow yet; the Weir's head start carries none). c: the fight view.
 */
export function finaleFirstDb(c) {
  if (!c || c.kind !== 'finale' || c.over) return false;
  const b = c.enemies.find((e) => e.rank === 'boss' || e.rank === 'dboss' || e.kind === 'dboss') || c.enemies[0];
  if (!b || !b.alive) return false;
  return !(b.statuses || []).some((x) => (x.id === 'STAGGERED' || x.id === 'EMPOWERED') && x.deathblows > 0);
}
/**
 * R7-7 (draft): the banner's key line while the finale's first Deathblow is the player's: { pre, keys, text }: "Stop it with [W]
 * Disrupt, or take it. Autoplay can play on after it." (the first answer the hero has on screen, R.windupView's answers as the
 * turn prompt reads them), or "Nothing ready stops it now: take it, ..." with none.
 */
export function finaleDbKeys(v, ctx) {
  const c = v && v.combat;
  const w = c ? (c.windups || []).find((q) => q.deathblow) : null;
  const sh = w && ctx ? answersToShow(w, v, ctx) : null;
  const first = sh ? sh.list.find((q) => q.key && hasAnswer(v, q.a)) : null;
  if (!first) return { pre: '', keys: [], text: AUTO_HOLD.finaleDbNone };
  return { pre: AUTO_HOLD.finaleDbPre, keys: [first.key], text: autoHoldLine('finaleDbKey', { name: first.name }) };
}

export class App {
  constructor() {
    // the map new runs get (D116): the expedition map with the start camp; the Dev menu's "Classic map (old)" or ?classic=1:
    // the classic map; ?expedition=1: the expedition without the start camp (a test switch)
    this.bridge = createBridge(settings.get('classicMap') ? { classic: true } : {});
    this.data = this.bridge.data;
    setTimeWords(!!this.data.demo); // R6-4 (draft): the demo counts hours, the full game tolls (one constant, ui-text.js HEAT_WORDS)
    this.scene = new Scene(document.getElementById('world'));
    this.root = document.getElementById('hud');
    this.shown = this.bridge.view;
    this.queue = Promise.resolve();
    this.pending = 0;
    this.plays = []; // test hook: timing of the last played steps (testApi().plays)
    this.ownActions = []; // test hook: actions the UI sent on its own, not from input (a new potion put on the item bar)
    this.renderQueued = false;
    this.autoTimer = null;
    this.audio = createAudio(settings); // no sound before the first gesture (audio.js)
    const app = this;
    const ui = {
      target: null, overlay: false, dragging: false, fleeArmed: false, chestOpen: false,
      get playing() { return app.director.playing; },
      /** R4-2: autoplay waits for the player in this fight (app.noteAutoHold): { kind, key } or null. */
      get autoHeld() { return app.autoHeld; },
      setTarget: (idx) => { ui.target = idx; app.scene.target = idx == null ? null : `enemy:${idx}`; app.queueRender(); },
      retarget: (v) => app.retarget(v),
      toast: (t, k) => app.toast(t, k), banner: (a, b, k, ms) => app.banner(a, b, k, ms), hideBanner: () => app.hideBanner(),
      levelBanner: (title, lines, ms) => app.levelBanner(title, lines, ms),
      toggleWin: (n) => app.windows.toggle(n), closeWin: (n) => app.windows.close(n), openWin: (n) => app.windows.open(n),
      attack: () => { if (app.strikeOpener(null, null)) return; if (app.refused(app.bridge.view.legal && app.bridge.view.legal.attack ? null : { type: 'ATTACK', target: app.validTarget(app.bridge.view) })) return; ui.fleeArmed = false; app.combatAct((t) => ({ type: 'ATTACK', target: t }), 'attack', 'Attack'); },
      castSlot: (i) => {
        const id = app.shown.player && app.shown.player.bar[i]; if (!id) return;
        if (ui.precastArmed && app.bridge.view.combat && app.bridge.view.combat.engage) { app.hud.flashSlot(i); app.engageAct('precast', id); return; }
        if (app.strikeOpener(id, i)) return; // R6-4 (draft): fight 1 of a demo first run, no opener panel
        // blind panel 2026-11-13: a key the engine refuses (energy, mana, a combo point, a cooldown) says why at once, also
        // while a round plays (it used to be queued and refused only when the round ended)
        const why = app.spellRefusal(id);
        // D150 (Lead 2026-11-14): refused for lack of resource while the guide's G15 is open: its coach line, not the toast
        if (why && app.coach && app.coach.refusedLine(app.bridge.view, why)) return;
        if (app.refused(why, i)) return;
        ui.fleeArmed = false;
        app.combatAct((t) => ({ type: 'CAST', spellId: id, target: t }), `spell${i}`, (app.data.spells[id] || {}).name || id, () => app.hud.flashSlot(i));
      },
      useItemSlot: (i) => {
        const v = app.shown; if (!v.player || !v.player.itemBar[i]) return;
        if (v.combat && !v.combat.over) {
          const L = app.bridge.view.legal && app.bridge.view.legal.items ? app.bridge.view.legal.items[i] : null;
          if (app.refused(L && !L.ok && app.inFight() ? L.reason || 'Not usable now' : null, 7 + i)) return;
          ui.fleeArmed = false;
          // R5-2b B1 (draft): Stillchime rings at the target when it has a wind-up to stop (legal items' chime targets), else at the first coming
          const aim = (t) => { const c = ((app.bridge.view.legal || {}).items || [])[i]; return c && c.chime ? (c.chime.targets.includes(t) ? t : null) : t; };
          app.combatAct((t) => ({ type: 'USE_ITEM', slot: i, target: aim(t) }), `item${i}`, (app.data.consumables[v.player.itemBar[i]] || {}).name || 'Item', () => app.hud.flashSlot(7 + i));
        } else { app.hud.flashSlot(7 + i); const it = v.player.bag.find((s) => s && s.id === v.player.itemBar[i]); if (it) app.act({ type: 'USE_ITEM', uid: it.uid }); }
      },
      // read the state when the action runs, so two quick presses (Z Z) turn it on and off again
      // demo blind round 2 R2-5 (skipper re-test: autoplay reset every run; draft): the player's own choice is kept between
      // runs (settings.js autoplay) and sent again when the next run starts (keepAutoplay)
      // R7-2 item 7 (draft; blind round 7: Z to turn it off switched it to "fights + walking" and walked the hero across the map;
      // R6-1 item 7's cycle is gone): Z and a click on the switch turn Autoplay off and on again in its last mode (settings
      // autoWalk); setAutoMode (Shift+Z: the other mode; the switch's menu: off, fights only, fights and walking) changes it
      toggleAuto: () => app.act(() => {
        const on = !app.bridge.view.autoplay;
        app.toast(on ? AUTO_MODE[settings.get('autoWalk') ? 'walk' : 'fights'] : AUTO_OFF, 'info');
        settings.set('autoplay', on); return { type: 'SET_AUTOPLAY', on };
      }),
      setAutoMode: (mode) => app.act(() => {
        const was = !!app.bridge.view.autoplay;
        if (mode === 'off') { if (!was) return null; app.toast(AUTO_OFF, 'info'); settings.set('autoplay', false); return { type: 'SET_AUTOPLAY', on: false }; }
        const walk = mode === 'next' ? !settings.get('autoWalk') : mode === 'walk';
        settings.set('autoWalk', walk);
        // Shift+Z keeps Autoplay off when it is off (and says so); a mode picked in the menu turns it on
        if (!was && mode === 'next') { app.toast(autoModeOffToast(walk), 'info'); return null; }
        app.toast(AUTO_MODE[walk ? 'walk' : 'fights'], 'info');
        if (was) return null;
        settings.set('autoplay', true); return { type: 'SET_AUTOPLAY', on: true };
      }),
      releaseHold: () => app.releaseHold(),
      pass: () => { ui.fleeArmed = false; app.combatAct(() => ({ type: 'PASS' }), 'pass', 'Pass'); },
      // Flee asks first (key F or the button: the same path). Blind panel 2026-11-13: F seemed to do nothing (its "press again"
      // toast waited behind others, faded, and the arming lapsed after 2.2 s). Now the ask is a box over the button (hud.js
      // #fleeask) that stays until acted on: F or the button again flees, any other action or Esc puts it away. A refused
      // flee says why (the button is greyed then)
      flee: () => {
        if (!app.inFight()) return;
        if (!app.bridge.view.legal || !app.bridge.view.legal.flee) { app.refused({ type: 'FLEE' }); return; }
        if (!ui.fleeArmed) { ui.fleeArmed = true; app.queueRender(); return; }
        ui.fleeArmed = false; app.queueRender(); app.combatAct(() => ({ type: 'FLEE' }), 'flee', 'Flee');
      },
      cancelFlee: () => { if (!ui.fleeArmed) return false; ui.fleeArmed = false; app.queueRender(); return true; },
      /** The queued next action ({ key, label }) or null. */
      get queued() { return app.next ? { key: app.next.key, label: app.next.label } : null; },
      // combat v2 engage round (docs/specs/combat-v2.md 10.3): the hovered option's preview on the tracks
      // ({ option, spellId, target, valid, ctl, data: R.engagePreview }), an engage option, Pre-cast armed (Mage, key Q)
      preview: null, precastArmed: false,
      setPreview: (p) => { ui.preview = p; app.queueRender(); },
      // combat v2.1: the wind-up hovered on a track, the ruler or a nameplate ({ idx, turn }): the bar marks what answers it
      wuHover: null,
      setWindupHover: (w) => { if (JSON.stringify(ui.wuHover) === JSON.stringify(w)) return; ui.wuHover = w; app.queueRender(); },
      engage: (id, spellId) => app.engageAct(id, spellId),
      armPrecast: () => { ui.precastArmed = !ui.precastArmed; app.queueRender(); },
      showDeath: (on, text) => app.showDeath(on, text),
      // Hall of Echoes (meta progression between runs): over class select; from the summary it opens after END_RUN
      openMeta: (opts) => { hideTip(); app.windows.closeAll(); app.screens.meta.open(opts); app.queueRender(); }, // opts.start (R3-5, draft): the hall from "Same hero", with a Skip button that starts the next run
      closeMeta: () => { app.screens.meta.close(); hideTip(); app.queueRender(); },
      get metaOpen() { return !!(app.screens && app.screens.meta.isOpen()); },
      // a screen that changed only in presentation (the map's armed Spyglass) is built again
      refreshScreens: () => { app.screens.refresh(); hideTip(); app.queueRender(); },
    };
    this.ui = ui;
    this.ctx = {
      bridge: this.bridge, data: this.data, scene: this.scene, ui, settings, audio: this.audio,
      get view() { return app.shown; },
      act: (a) => app.act(a),
      // an action the UI sends on its own, not from input (R4-3: Set out's LEAVE_HUB at a hub with nothing to choose), for the test hook ownActions
      own: (a) => { app.ownActions.push(a); return a; },
      // the Dev menu (dev-menu.js): one dev op through the bridge (engine-api.md 12), and its messages
      dev: (op, args) => app.devAct(op, args),
      toast: (t, k) => app.toast(t, k),
      setShown: (v) => { app.shown = v; app.queueRender(); },
      syncScene: (v, o) => app.syncScene(v, o),
      get hud() { return app.hud; },
      get coach() { return app.coach; },
    };
    initTooltip(document.body);
    this.hud = createHud(this.root, this.ctx);
    this.screens = createScreens(this.root, this.ctx);
    this.windows = createWindows(this.root, this.ctx);
    // M3 onboarding (m3-onboarding.md 2.4-4.3; onboarding.js): the coach line, the beats, the hints and the nudge
    this.coach = createOnboarding(this.root, this.ctx);
    // toasts step aside when a window opens, closes or re-renders (placeToasts)
    // ... and a window opening or closing has its sound (a re-render replaces one window: no change in the count)
    this.winCount = 0;
    new MutationObserver(() => { this.placeToasts(); const n = this.root.querySelectorAll('#windows > .win').length; if (n !== this.winCount) this.audio.cue(n > this.winCount ? 'winOpen' : 'winClose'); this.winCount = n; }).observe(this.root.querySelector('#windows'), { childList: true });
    // ... and when the screen changes (the hub's panel comes after a rescue's toast; ui-2026-11-14 finding 2)
    new MutationObserver(() => this.placeToasts()).observe(this.root.querySelector('#screens'), { childList: true });
    // demo.md 2.3: the demo build creates no Dev menu (its tab, its window and the backquote key)
    this.devMenu = flags.demoBuild ? null : createDevMenu(this.root, this.ctx, { allowed: () => flags.dev && this.bridge.mode === 'engine' });
    this.director = new Director(this.ctx);
    this.bannerEl = h('div#banner', h('div.b0'), h('div.b1'), h('div.b2'));
    this.toasts = h('div#toasts', { 'aria-live': 'polite' });
    this.toastQueue = []; // toasts waiting for room (toast below)
    this.skipHint = h('div#skiphint', 'Space or click to skip');
    this.next = null; // the one queued next action during a combat round: { make, key, label }
    this.deathEl = h('div.hidden', h('div.overlay-dark'), h('div.deathmsg', h('div.d1', 'You have died'), h('div.d2', 'No resurrection remains. Your journey ends here.')));
    // demo blind round 4 R4-2 items 1 and 3 (draft): the in-fight banner while autoplay waits for the player (noteAutoHold)
    // R7-1 item 1 (draft): .ah-k, the keys that go on ("[Space] or [Enter] lets autoplay play"; ui-text holdKeyLine)
    this.holdEl = h('div#autohold.hidden', { role: 'status' }, h('span.ah-t'), h('span.ah-k.hidden'), h('button.ah-b', { type: 'button' }, AUTO_HOLD.button));
    this.holdEl.querySelector('.ah-b').addEventListener('click', () => this.releaseHold());
    this.autoHeld = null; this.holdFree = new Set(); this.fightSeq = 0; this.freeFight = -1;
    this.root.append(this.bannerEl, this.toasts, this.skipHint, this.deathEl, this.holdEl);
    this.bindInput();
    // "Classic map (old)" (Dev menu, World): the map of new runs; at class select the run changes now (D116: off by default)
    settings.on('change', (k) => {
      if (k !== 'classicMap') return;
      const classic = !!settings.get('classicMap');
      const r = this.bridge.setRunMode(classic ? { mapMode: 'rows' } : { mapMode: 'expedition', prep: true });
      if (r.now) { this.shown = this.bridge.view; this.syncScene(this.shown, { instant: true }); this.queueRender(); }
      if (r.ok) this.toast(classic ? `Classic map (old)${r.now ? '' : ': from the next run'}` : `Expedition map with start camp${r.now ? '' : ': from the next run'}`, 'info');
    });
    window.addEventListener('resize', () => { this.scene.resize(); this.applyScale(); this.syncScene(this.shown, { instant: true }); this.queueRender(); requestAnimationFrame(() => this.coach.place()); });
    // A5 (Lantern only): the page's motion state for the Lantern CSS (reduced motion or Instant: entrances still; the speed)
    FXL.syncMotion();
    settings.on('change', (k) => { if (k === 'speed' || k === 'speedrun' || k === 'hold' || k === 'reduceMotion' || k === 'lanternArt' || k === 'artPick') FXL.syncMotion(); });
    onTheme(() => FXL.syncMotion());
    // R5-2c E1: Autoplay's mode switched (the map's button, Settings): the map line, the stops and the walk follow at once
    settings.on('change', (k) => { if (k !== 'autoWalk') return; const v = this.bridge.view; this.noteAutoHold(v, v); this.queueRender(); this.scheduleAuto(); });
    this.applyScale();
    this.syncScene(this.shown, { instant: true });
    this.render();
    const loop = (now) => {
      this.scene.frame(now); this.hud.placeNameplates();
      const hint = this.director.playing && (performance.now() - (this.playStart || 0)) > 700 && !settings.instant;
      this.skipHint.classList.toggle('on', hint);
      if (hint) { const txt = this.director.inRound ? 'Space or click: skip this hit' : 'Space or click to skip'; if (this.skipHint.textContent !== txt) this.skipHint.textContent = txt; this.placeSkipHint(); }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    globalThis.__ui = this.testApi();
    // R7-3 (draft): a saved run that could not be loaded was cleared: said once (the title keeps the line until a run starts)
    if (this.shown.meta && this.shown.meta.savedNote) this.toast(this.shown.meta.savedNote.text, 'err');
    const boot = document.getElementById('boot'); if (boot) { boot.classList.add('gone'); setTimeout(() => boot.remove(), 700); }
  }

  /**
   * Demo blind round 3 R3-6 (draft): the skip line sits just above the control panel (Autoplay, Speed, Pass, Flee), left edges
   * aligned, so it never covers one of them. Out of a fight (no panel on screen) the stylesheet's own place holds.
   */
  placeSkipHint() {
    const el = this.skipHint; const c = document.querySelector('#actionbar .ctrl');
    const r = c && c.getBoundingClientRect();
    if (!r || r.width < 1 || r.height < 1 || !document.body.classList.contains('in-fight')) { if (el.style.top) { el.style.left = ''; el.style.top = ''; el.style.bottom = ''; el.style.transform = ''; } return; }
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 10;
    el.style.transform = 'none'; el.style.bottom = 'auto';
    el.style.left = `${Math.round(r.left)}px`; el.style.top = `${Math.round(r.top - el.offsetHeight - 0.6 * rem)}px`;
  }

  applyScale() {
    const s = Math.max(0.72, Math.min(1.8, Math.min(window.innerWidth / 1366, window.innerHeight / 768)));
    document.documentElement.style.fontSize = `${(10 * s).toFixed(2)}px`;
  }

  // ------------------------------------------------------------------ actions
  /**
   * Queue an action (or a function that returns one when its turn comes) and play its events. Input while a step other
   * than a combat round plays finishes that step's animations at once; a combat round plays on (combat actions wait in
   * the one-slot queue of combatAct, other actions after the round).
   */
  act(actionOrFn) {
    const tIn = performance.now();
    this.pending++;
    if (!this.director.inRound) this.skipPlay();
    const run = async () => {
      try {
        const action = typeof actionOrFn === 'function' ? actionOrFn() : actionOrFn;
        if (!action) return { ok: false, error: null };
        const prev = this.bridge.view;
        const t0 = performance.now(); // the round's time budget starts before the engine step
        const res = this.bridge.dispatch(action);
        if (!res.ok) { if (res.error) { this.toast(res.error, 'err'); console.info(`[ui] action ${action.type} refused: ${res.error}`); } return res; }
        if (JUMPS.has(action.type)) { this.jumpTo(res, action); return res; } // R7-3: the saved run, shown as a loaded state
        if (action.type === 'START_RUN' || action.type === 'END_RUN') this.ui.target = null;
        this.playStart = performance.now();
        const rec = { type: action.type === 'ENGINE' ? action.action.type : action.type, input: tIn, t0, events: res.events.map((e) => e.t), round: null, end: null, skippedAt: null, hitSkips: [], queued: null };
        this.plays.push(rec); if (this.plays.length > 200) this.plays.shift();
        this.audio.beginStep(rec.type);
        const playing = this.director.play(prev, res.view, res.events, action, { t0 });
        rec.round = this.director.round ? { budget: this.director.round.budget, avg: this.director.round.avg, plan: this.director.round.plan, tempo: this.director.round.tempo, speed: this.director.round.speed } : null;
        await playing;
        this.audio.view(prev, res.view); this.audio.endStep(); // the decision view's cues (Deathblow telegraph, Furnace)
        rec.end = performance.now();
        this.hud.heat.noteStep(prev, res.view); // heat (expedition.md H.4): a toast when the step changed the meter's state
        this.afterPlay();
        this.coach.onStep(prev, res.view, res.events, action);
        this.placeNewItems(prev, res.view, action);
        this.noteBagLoot(res.events, action);
        this.noteBagsFull(prev, res.view);
        this.noteAutoStop(prev, res.view, res.events, action);
        this.keepAutoplay(action, res.view);
        this.noteAutoHold(prev, res.view, action);
        this.noteRecap(prev, res.view, res.events); // R5-2c E2
        const wel = res.events.find((e) => e.t === 'welcome'); if (wel) this.welcome(wel); // R7-3: a new run after earlier play
        return res;
      } catch (err) { console.error(err); this.shown = this.bridge.view; this.queueRender(); return { ok: false, error: String(err) }; } finally {
        this.pending--;
        // The queued next action plays when nothing else is queued or playing; else autoplay's next round is planned.
        if (this.pending === 0 && !this.flushNext()) this.scheduleAuto();
      }
    };
    const p = this.queue.then(run, run);
    this.queue = p;
    return p;
  }

  /** Test hook: the step that was playing when an input skipped it. */
  notePlaySkip(t) { const r = this.plays[this.plays.length - 1]; if (r && r.end == null && r.skippedAt == null) r.skippedAt = t; }
  /** Space or a click: in a combat round skip to the end of the hit on screen; any other step finishes at once. */
  skipPlay() {
    if (!this.director.playing) return;
    const now = performance.now();
    if (this.director.inRound) {
      const beat = this.director.skipHit();
      const r = this.plays[this.plays.length - 1];
      if (beat != null && r && r.end == null) r.hitSkips.push({ at: now, beat, event: this.director.cursor ? this.director.cursor.t : null });
      return;
    }
    this.director.skip(); this.notePlaySkip(now);
  }
  /** Is a step queued or playing (a combat action now waits in the one-slot queue)? */
  busy() { return this.pending > 0 || this.director.playing; }

  /**
   * A combat action. While a step resolves it becomes the one queued next action, shown on the action bar: the same key
   * again changes nothing, another action replaces it. onTake runs when the input is taken (the slot's press flash).
   */
  combatAct(make, key = null, label = '', onTake = null) {
    const v = this.bridge.view;
    if (!v.combat || v.combat.over) return;
    if (this.busy() && key) {
      if (this.next && this.next.key === key) return; // a repeated press while the round resolves: ignored
      this.next = { make, key, label };
      const r = this.plays[this.plays.length - 1]; if (r && r.end == null) r.queued = key;
      if (onTake) onTake();
      this.hud.setQueued(key, label); this.queueRender();
      return;
    }
    if (onTake) onTake();
    const t = this.validTarget(v);
    this.act(make(t));
  }
  /** Play the queued next action once nothing else is queued or playing; true when one was sent. */
  flushNext() {
    const n = this.next; if (!n) return false;
    this.next = null; this.hud.setQueued(null);
    const v = this.bridge.view;
    if (!v.combat || v.combat.over || v.phase === 'SUMMARY') return false; // the fight ended: the queued action lapses
    this.act(n.make(this.validTarget(v)));
    return true;
  }
  /**
   * R6-4 (design-2026-12-03-r6.md 4.2 step 5, draft): in the first fight of a demo first run there is no opener panel
   * (tracks.js noOpenerPanel); the first bar key or A pressed in its engage round plays the class's strike opener (the
   * Mage's Pre-cast with that spell, or the first bar spell for A; the Rogue's Ambush; the Hunter's Opening Shot). True when
   * it was sent (or refused with a reason).
   */
  strikeOpener(spellId, slot) {
    const v = this.bridge.view;
    if (!noOpenerPanel(v, this.data)) return false;
    const o = v.combat.engage.options.find((x) => x.kind === 'strike' && !x.reason);
    if (!o) return false;
    if (slot != null) this.hud.flashSlot(slot);
    const id = o.spells ? (spellId && o.spells.some((x) => x.spellId === spellId) ? spellId : (o.spells.find((x) => v.player.bar.includes(x.spellId)) || o.spells[0]).spellId) : null;
    this.engageAct(o.id, id);
    return true;
  }
  /**
   * An engage option (combat v2, rules 7.10) from the engage panel or keys Q, W, E: sent as ENGAGE on the current target
   * when the option may target it (R.engageOptions targets); options without a target take none; Pre-cast needs the spell.
   * A target the option cannot take, or an option the engine greys out, is refused with its reason (no action is sent).
   */
  engageAct(id, spellId = null) {
    const v = this.bridge.view; const eg = v.combat && !v.combat.over ? v.combat.engage : null;
    if (!eg) return;
    const o = eg.options.find((x) => x.id === id); if (!o) return;
    if (o.reason) { this.toast(`${o.name}: ${o.reason}`, 'err'); return; }
    let targets = o.targets;
    if (o.spells) {
      const sp = o.spells.find((x) => x.spellId === spellId);
      if (!sp) { if (spellId) this.toast(`${o.name}: ${(this.data.spells[spellId] || {}).name || spellId} cannot be cast now`, 'err'); else { this.ui.armPrecast(); } return; }
      targets = sp.targets;
    }
    const none = targets.length === 1 && targets[0] === null;
    const cur = this.validTarget(v);
    if (!none && !targets.includes(cur)) {
      const names = targets.map((i) => (v.combat.enemies.find((e) => e.idx === i) || {}).name).filter(Boolean);
      this.toast(`${o.name}: not on ${(v.combat.enemies.find((e) => e.idx === cur) || {}).name || 'that target'}. Choose ${names.join(' or ')}.`, 'err');
      return;
    }
    this.ui.precastArmed = false; this.ui.preview = null; this.ui.fleeArmed = false;
    const label = spellId ? `${o.name}: ${(this.data.spells[spellId] || {}).name || spellId}` : o.name;
    this.combatAct(() => ({ type: 'ENGAGE', option: id, spellId: spellId || undefined, target: none ? null : cur }), `engage-${id}`, label);
  }
  validTarget(v) {
    const c = v.combat; if (!c) return 0;
    const cur = c.enemies.find((e) => e.idx === this.ui.target && e.alive && !e.hidden);
    if (cur) return cur.idx;
    const t = c.enemies.find((e) => e.idx === c.target && e.alive) || c.enemies.find((e) => e.alive && !e.hidden);
    return t ? t.idx : 0;
  }
  /** A fight is on in the engine's view (a round may still be playing on screen). */
  inFight() { const v = this.bridge.view; return !!(v.combat && !v.combat.over); }
  /** Why the engine would refuse this bar spell now, or null (bridge legal.spells: not castable on any target). */
  spellRefusal(id) {
    if (!this.inFight()) return null;
    const L = this.bridge.view.legal && this.bridge.view.legal.spells ? this.bridge.view.legal.spells[id] : null;
    return L && !L.ok ? L.reason || 'Not usable now' : null;
  }
  /**
   * Refuse a combat key at once (blind panel 2026-11-13, item 7): why (a reason, or an action whose reason the engine gives)
   * as a refusal toast, nothing queued or sent. False when there is nothing to refuse.
   */
  refused(why, slot = null) {
    if (!why || !this.inFight()) return false;
    const text = typeof why === 'string' ? why : this.bridge.why(why) || 'Not now';
    this.toast(text, 'err'); console.info(`[ui] refused at once: ${text}`);
    // R6-1 item 4 (draft): the slot pressed shakes and shows the reason over it, and the log keeps it
    if (slot != null && this.hud.refuseSlot) this.hud.refuseSlot(slot, text);
    this.hud.log(`${text}.`.replace(/\.\.$/, '.'), 'lg-sys');
    return true;
  }
  retarget(v) {
    const c = v.combat;
    if (!c || c.over) return;
    const cur = c.enemies.find((e) => e.idx === this.ui.target && e.alive && !e.hidden);
    if (!cur) this.ui.setTarget(this.validTarget(v));
  }

  afterPlay() {
    const v = this.bridge.view;
    // the engage round is over: no preview, Pre-cast no longer armed
    if (!(v.combat && v.combat.engage)) { this.ui.precastArmed = false; this.ui.preview = null; document.body.classList.remove('eg-bar-hint'); }
    if (!(v.combat && !v.combat.over)) { this.ui.wuHover = null; this.ui.fleeArmed = false; } // the fight is over: no hover, no ask
    this.ui.chestOpen = v.node && v.node.type === 'treasure' && v.node.step === 'opened' ? true : v.node && v.node.type === 'treasure' ? this.ui.chestOpen : false;
    if (v.combat && !v.combat.over) this.retarget(v); else if (!v.combat) this.ui.setTarget(null);
    this.windows.update();
    refreshTip(); // blind round 2: a tip under the pointer shows the new state (or goes, when a window now covers its element)
  }

  /**
   * A combat consumable that has just come into the bags (bought, looted) goes to a free item-bar slot,
   * as the engine puts a newly learned spell on a free spell slot. The UI sends SET_ITEM_BAR for it.
   * Items already in the bags are left alone, so a slot the player cleared stays clear. The run's first such step counts
   * what the run started with as new (ui-2026-11-14e 2.3: Packed Satchel's potions are in the bags from START_RUN, so they
   * never came "new" and never reached the bar).
   */
  placeNewItems(prev, next, action = null) {
    if (action && action.type === 'START_RUN') this.runStartItems = true;
    const p = next.player;
    if (!p || !['ZONE_HUB', 'MAP', 'NODE', 'CAMP'].includes(next.phase) || !next.legal || !next.legal.outOfCombat) return;
    const first = this.runStartItems; this.runStartItems = false;
    const had = new Set(first ? [] : ((prev && prev.player && prev.player.bag) || []).filter((it) => it && it.kind === 'consumable').map((it) => it.id));
    const fresh = [];
    for (const it of p.bag) {
      if (!it || it.kind !== 'consumable' || had.has(it.id) || fresh.includes(it.id) || p.itemBar.includes(it.id)) continue;
      const c = this.data.consumables[it.id];
      if (!c || !(c.use === 'combat' || c.use === 'both') || (c.mana && p.res.kind !== 'mana')) continue;
      fresh.push(it.id);
    }
    const free = p.itemBar.map((id, i) => (id ? -1 : i)).filter((i) => i >= 0);
    fresh.slice(0, free.length).forEach((id, k) => {
      const slot = free[k]; const key = ['8', '9', '0'][slot]; const nm = this.data.consumables[id].name;
      const a = { type: 'SET_ITEM_BAR', slot, itemId: id };
      this.ownActions.push(a); // test hook: actions the UI sends on its own (qa/browser/full-run.mjs mirrors them in its twin)
      this.act(a).then((r) => {
        if (r && r.ok) { this.toast(`${nm} is on item slot ${key}`, 'good'); this.hud.log(`${nm} goes on item slot ${key} (key ${key}).`, 'lg-sys'); }
      });
    });
  }

  /**
   * Newcomer check 2026-11-15 (s0124): loot that went into the bags while they were shut shows as "+N items" on the Bags
   * button (hud.noteNewItems; opening the bags clears it, as does a new run).
   */
  noteBagLoot(events, action) {
    const t = action ? (action.type === 'ENGINE' ? action.action.type : action.type) : null;
    if (t === 'START_RUN' || t === 'END_RUN') { this.hud.noteNewItems(0); return; }
    // blind Legacy v2 (2026-11-20, s0313): counted by item, and only while the item is still in the bags
    const uids = this.windows.isOpen('bags') ? [] : (events || []).filter((e) => e.t === 'gotItem' && e.to === 'bag').map((e) => e.uid);
    const p = this.bridge.view && this.bridge.view.player;
    this.hud.noteNewItems(uids, p ? p.bag : []);
  }
  /**
   * Blind round 2 (skipper s0161-s0166: loot lost with full bags, no warning): the step that fills the last bag slot says
   * so at once, before any loot has to wait in the loot window (one toast and a log line each time the bags fill up).
   */
  noteBagsFull(prev, next) {
    const free = (v) => (v && v.player ? v.player.bag.filter((x) => !x).length : null);
    const a = free(prev); const b = free(next);
    if (a == null || b == null || a === 0 || b !== 0 || next.phase === 'SUMMARY') return;
    // Demo blind round 2 R2-3 (returning player item 6: toast, loot panel and log at once): said once. A loot or reward
    // window says it in its foot; otherwise one toast (blind Legacy v2: one sentence for full bags, ui-text.js BAGS_FULL, draft)
    if (next.loot) return;
    this.toast(BAGS_FULL, 'warn');
  }

  /**
   * Blind round 2 (casual re-run s0234-s0249: autoplay walked from a rescue into the next forced fight and died there):
   * autoplay switches off after a rescue (the hero was beaten and the fight is over) with one line saying why. The UI sends
   * SET_AUTOPLAY itself (an own action, mirrored by the Node twins).
   * Demo blind round 1 D (skipper s0061, s0263; docs/feedback/2026-11-26-blind-demo-skipper.md): autoplay stays on after
   * an Ember of Return (the fight goes on) and in a fight in the Dimming, until the player turns it off. No rule forbids
   * either, so nothing asks first; the first Dimming fight of a run says in one log line that autoplay plays it and how to
   * take over (draft wording).
   */
  noteAutoStop(prev, next, events, action) {
    if (next.phase === 'PREP' || next.phase === 'CREATE') { this.dimAutoSaid = false; this.ctx.ui.junkSaidAt = null; } // a new run: say it again once
    this.noteBellFight(prev, next, action);
    if (!next.autoplay) return;
    const t = (x) => events.some((e) => e.t === x);
    const dimStart = next.node && next.node.type === 'dim' && next.combat && !next.combat.over && !(prev.node && prev.node.type === 'dim' && prev.combat && !prev.combat.over);
    if (dimStart && !this.dimAutoSaid && !this.bellHold) { this.dimAutoSaid = true; this.hud.log(AUTO_DIM_LINE, 'lg-sys'); }
    if (!t('rescue') || (action && action.type === 'SET_AUTOPLAY')) return;
    const why = 'Autoplay off after your death.';
    clearTimeout(this.autoTimer);
    const a = { type: 'SET_AUTOPLAY', on: false };
    this.ownActions.push(a);
    this.act(a).then((r) => { if (r && r.ok) { this.toast(why, 'warn'); this.hud.log(why, 'lg-sys'); } });
  }

  /**
   * Demo blind round 2 R2-5 (draft): autoplay is kept between runs. A new run starts with it off (the engine's newRun); when
   * the player last left it on, the UI turns it on again at the run's start (an own action, mirrored by the Node twins).
   */
  keepAutoplay(action, next) {
    if (!action || action.type !== 'START_RUN' || !settings.get('autoplay') || next.autoplay || next.phase === 'CREATE') return;
    const a = { type: 'SET_AUTOPLAY', on: true };
    this.ownActions.push(a);
    this.act(a);
  }

  /**
   * R7-3 (draft): the saved run's actions (RESUME_RUN, NEW_RUN, SAVE_QUIT) change the whole screen at once, as a loaded state
   * (devAct): no animation, no queued action, the scene, screens and windows built again, the log cleared. A continued run
   * lands where it was, with autoplay off (an own action the Node twins mirror; the player's choice for new runs is kept) and
   * the welcome; NEW_RUN's line says what became of the saved run.
   */
  jumpTo(res, action) {
    clearTimeout(this.autoTimer); this.next = null; this.hud.setQueued(null);
    this.ui.target = null; this.ui.preview = null; this.ui.precastArmed = false; this.ui.wuHover = null; this.ui.fleeArmed = false;
    this.scene.clearFx(); this.showDeath(false); hideTip(); this.hideBanner(); this.windows.closeAll();
    if (this.ui.metaOpen) this.screens.meta.close();
    this.hud.clearLog(); this.runStartItems = false;
    this.shown = res.view; this.syncScene(this.shown, { instant: true, enter: true }); this.retarget(this.shown);
    this.screens.refresh(); this.render(); // drawn now: the welcome below is placed clear of the panels now on screen
    this.noteAutoHold(null, res.view);
    for (const e of res.events) {
      if (e.t === 'welcome') this.welcome(e);
      else if (e.t === 'msg') { this.toast(e.text, e.kind === 'warn' ? 'err' : e.kind || 'info'); this.hud.log(e.text, 'lg-sys'); }
    }
    if (action.type === 'RESUME_RUN' && res.view.autoplay) { const a = { type: 'SET_AUTOPLAY', on: false }; this.ownActions.push(a); this.act(a); }
  }

  /**
   * R7-3 (draft; blind round 7 returning: "no welcome back", the recap "did not appear on return"): the welcome of a run
   * continued from the title or started after earlier play: "Welcome back", where the hero is ("Rowan, Greywater Fens,
   * level 3"; a new run: no place) and the run's "Since last run" recap when the engine gives one (heroView `since`). Shown as
   * the level-up banner is: in the upper third, clear of the screen's panels, until the next key or click (or WELCOME_MS).
   */
  welcome(e) {
    const since = sinceLastLine(e.since);
    const place = runPlace(e.card, e.how === 'resume');
    const title = place.charAt(0).toUpperCase() + place.slice(1);
    this.levelBanner(title, since ? [since] : [], WELCOME_MS, { head: RESUME_TEXT.welcome, kind: 'welcome' });
    this.hud.log(`${RESUME_TEXT.welcome}: ${title}.${since ? ` ${since}.` : ''}`, 'lg-sys');
  }

  /**
   * Demo blind round 2 R2-4 (returning player item 1: with Autoplay and Speedrun one click went from the map to "has fallen"):
   * the fight the Homeward Bell starts first in the Dimming is seen. While it lasts the game plays at 1x (settings.holdSpeed;
   * the Speed setting is kept) and autoplay is paused (SET_AUTOPLAY off, an own action the Node twins mirror); when it ends
   * with the hero standing, autoplay comes back on if it was on. One log line says so (draft).
   */
  noteBellFight(prev, next, action) {
    const fighting = (v) => !!(v && v.node && v.node.type === 'dim' && v.combat && !v.combat.over && !v.loot);
    const t = action && (action.type === 'ENGINE' ? action.action && action.action.type : action.type);
    if (!this.bellHold && t === 'RING_BELL' && fighting(next)) {
      this.bellHold = { auto: !!next.autoplay };
      settings.holdSpeed(true);
      this.hud.log(BELL_FIGHT_LOG, 'lg-sys');
      if (next.autoplay) {
        clearTimeout(this.autoTimer);
        const a = { type: 'SET_AUTOPLAY', on: false };
        this.ownActions.push(a);
        this.act(a);
      }
      return;
    }
    if (this.bellHold && !fighting(next)) {
      const h0 = this.bellHold; this.bellHold = null;
      settings.holdSpeed(false);
      if (h0.auto && !next.autoplay && next.phase !== 'SUMMARY' && next.phase !== 'CREATE') {
        const a = { type: 'SET_AUTOPLAY', on: true };
        this.ownActions.push(a);
        this.act(a);
      }
    }
  }

  /**
   * Demo blind round 4 R4-2 item 1 (returning player s0362, s0244: on INSTANT the dungeon boss and its Deathblow played
   * unseen) and item 3 (skipper s0130-s0135: the Bell fight's switch-off said only in its confirm), draft, demo and full game.
   * While autoplay is on, it waits for the player (a pause: autoplay stays switched on) and the game plays at 1x
   * (settings.holdSpeed, the Speed setting kept) in a dungeon boss's fight (the whole fight) and at a Deathblow about to
   * land (from the engage round or the round before it until it has landed or been stopped: the turn prompt's Deathblow
   * line, R.windupView). A banner in the fight says why and how it goes on; its button gives that fight (the boss) or that
   * Deathblow back to autoplay; so does the player's own Autoplay switch turned on in the fight (Z or the button: the rest of
   * that fight). The Bell's fight in the Dimming (noteBellFight, autoplay off) shows the same banner while autoplay is off.
   * Nothing is sent to the engine, so the Node twins need no mirror. A potion autoplay drinks: noteAutoItem.
   */
  autoHoldOf(v) {
    const c = v && v.combat;
    if (!c || c.over || v.loot || v.phase === 'SUMMARY') return this.walkStopOf(v); // R5-2c E1: out of a fight, the walking mode's stops
    // the Bell's fight: autoplay is off (noteBellFight); the banner says so until the player turns it on again
    if (this.bellHold) return v.autoplay ? null : { kind: 'bell', key: `bell:${this.fightSeq}` };
    if (!v.autoplay) return null;
    // R7-7 (design-2026-12-12-r7.md 5.2, draft): in the demo's finale the boss's first Deathblow is the player's: until it has
    // been stopped or has landed, autoplay waits whatever the switch says (the player's own switch included) and no button
    // hands it over; after it the finale's hold below (or the switch the player turned on) as before
    const mine = c.kind === 'finale' && !!(this.data && this.data.demo) && finaleFirstDb(c);
    if (this.freeFight === this.fightSeq && !mine) return null;
    if (c.kind === 'dboss' || c.kind === 'finale') {
      const b = c.enemies.find((e) => e.rank === 'boss' || e.rank === 'dboss' || e.kind === 'dboss') || c.enemies[0] || {};
      const boss = b.name || (v.node && v.node.bossName) || 'the boss';
      if (mine) return { kind: 'finaleDb', key: `finaleDb:${this.fightSeq}`, mine: true, vars: { boss, short: String(boss).split(' the ')[0] } };
      // R5-2b C (draft): the demo's finale is held at 1× as a dungeon boss is (its own line)
      return { kind: c.kind === 'finale' ? 'finale' : 'boss', key: `boss:${this.fightSeq}`, vars: { boss } };
    }
    const w = (c.windups || []).find((q) => q.deathblow && !(q.cancel && q.cancel.stagger && !q.cancel.breaks) && (c.engage || q.inRounds <= 1));
    if (w) return { kind: 'deathblow', key: `db:${this.fightSeq}:${w.u}:${w.turn}`, vars: { enemy: w.enemy, round: w.round } };
    return null;
  }
  noteAutoHold(prev, next, action = null) {
    const inFight = (x) => !!(x && x.combat && !x.combat.over);
    if (inFight(next) && !inFight(prev)) { this.fightSeq += 1; for (const k of [...this.holdFree]) if (!k.startsWith('walk')) this.holdFree.delete(k); }
    // the player's own Autoplay switch (Z or the button, not one the UI sent) turned on in a fight: that fight is autoplay's
    if (action && action.type === 'SET_AUTOPLAY' && action.on && !this.ownActions.includes(action) && inFight(next)) this.freeFight = this.fightSeq;
    if (!inFight(next)) for (const k of [...this.holdFree]) if (!k.startsWith('walk')) this.holdFree.delete(k); // a walking stop let go stays let go
    let hold = this.autoHoldOf(next);
    if (hold && hold.kind !== 'bell' && this.holdFree.has(hold.key)) hold = null;
    const was = this.autoHeld;
    this.autoHeld = hold;
    settings.holdSpeed(!!((hold && !hold.walk) || this.bellHold));
    const el = this.holdEl;
    el.classList.toggle('hidden', !hold);
    document.body.classList.toggle('auto-held', !!hold);
    if (!hold && this.hud.els.letgo) this.hud.els.letgo.classList.add('hidden');
    if (!hold) { if (was && was.kind !== 'bell' && next.autoplay && inFight(next)) this.hud.log(AUTO_HOLD.resumed, 'lg-sys'); return; }
    el.dataset.kind = hold.kind;
    el.dataset.walk = hold.walk ? '1' : ''; // R5-2c E1: a walking stop's banner shows out of a fight (style.css)
    el.querySelector('.ah-b').classList.add('hidden'); // R6-1 item 6: the release button sits beside Autoplay (hud.js els.letgo)
    // R7-7 (draft): the finale's first Deathblow has no button: it is the player's
    if (this.hud.els.letgo) this.hud.els.letgo.classList.toggle('hidden', hold.kind === 'bell' || !!hold.mine);
    if (hold.zone) this.dimStopAt = { zone: hold.zone, key: hold.key }; // R7-7: the Dimming's stop, once a zone in the demo
    const t = autoHoldLine(hold.kind, hold.vars);
    const te = el.querySelector('.ah-t');
    if (te.textContent !== t) te.textContent = t;
    // R7-1 item 1 (draft): the keys that go on, after the line; R7-7 (draft): the player's Deathblow names its answer's key
    const kl = hold.kind === 'finaleDb' ? finaleDbKeys(next, this.ctx) : holdKeyLine(hold.kind); const ke = el.querySelector('.ah-k');
    ke.classList.toggle('hidden', !kl);
    const ksig = kl ? `${hold.kind}|${kl.keys.join(',')}|${kl.text}|${kl.pre || ''}` : '';
    if (kl && ke.dataset.kind !== ksig) { ke.dataset.kind = ksig; ke.replaceChildren(...(kl.pre ? [kl.pre] : []), ...kl.keys.flatMap((k, i) => [i ? ' or ' : '', h('kbd', k)]).filter(Boolean), kl.keys.length ? ` ${kl.text}` : kl.text); }
    if (!was || was.key !== hold.key) { clearTimeout(this.autoTimer); if (hold.kind !== 'bell') this.hud.log(t, 'lg-sys'); }
    requestAnimationFrame(() => this.placeHold());
  }
  /**
   * A6b (Lantern; blind round 6: the boss's warning box hid under the banner): Lantern's figures stand tall, so a boss's
   * nameplate, its Deathblow box and its intent tiles reach up the screen. In a fight the banner takes the first of its places
   * (data-place: top, right, left, low; lantern.css section 19) that covers none of them, the target frame, the Engage panel
   * or the minimap. Today's look keeps its one place.
   */
  placeHold() {
    const el = this.holdEl;
    if (!el || el.classList.contains('hidden') || document.documentElement.dataset.art !== 'lantern' || !document.body.classList.contains('in-fight')) { if (el) delete el.dataset.place; return; }
    // R7-1 item 4 (blind round 7 skipper: the banner lay over the status tag under Gulmar's plate): a plate's row under its
    // health bar (.under: statuses, tags, the off-balance chip) hangs outside the plate's box, so its parts count too
    const rects = [...document.querySelectorAll('#nameplates .np, #nameplates .tk, #nameplates .np .under > :not(.hidden), #nameplates .np .sts > *, #target-frame:not(.hidden), #engage:not(.hidden), #minimap, #turnprompt:not(.hidden)')]
      .map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
    const hit = (a) => rects.some((b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top);
    // checked again every 0.6 s while it shows: nameplates come and move as the fight goes (cheap: a few rects)
    clearTimeout(this.holdPlaceT); this.holdPlaceT = setTimeout(() => this.placeHold(), 600);
    const cur = el.dataset.place;
    if (cur && !hit(el.getBoundingClientRect())) return;
    for (const p of ['top', 'right', 'left', 'low']) { el.dataset.place = p; if (!hit(el.getBoundingClientRect())) return; }
    el.dataset.place = 'right';
  }
  /** R7-1 item 1: Space or Enter at an autoplay stop: as the button, and no tip comes up under a pointer that has not moved. */
  resumeByKey() { quietTips(); this.releaseHold(); }
  /** The banner's button: this boss fight or this Deathblow goes back to autoplay (and to the Speed setting). */
  releaseHold() {
    const h0 = this.autoHeld;
    if (!h0 || h0.kind === 'bell' || h0.mine) return; // R7-7: the finale's first Deathblow is the player's
    this.holdFree.add(h0.key);
    this.noteAutoHold(this.bridge.view, this.bridge.view);
    this.scheduleAuto();
  }

  /**
   * R4-2 item 1 (returning player s0362: "potions 3 -> 0 with no notice"; draft): an item autoplay used in a fight is said
   * in a toast (and the log): "Autoplay used Healing Draught: +120 health".
   */
  noteAutoItem(sent, res) {
    const a = sent && sent.type === 'ENGINE' ? sent.action : sent;
    if (!a || a.type !== 'USE_ITEM' || !res || !res.ok) return;
    const used = (res.events || []).find((e) => e.t === 'used');
    const item = (used && used.name) || (this.data.consumables[(this.bridge.view.player || {}).itemBar && a.slot != null ? this.bridge.view.player.itemBar[a.slot] : a.itemId] || {}).name || 'an item';
    const heal = (res.events || []).filter((e) => e.t === 'heal' && e.dst && e.dst.side === 'player').reduce((n, e) => n + (e.amount || 0), 0);
    const t = heal > 0 ? autoHoldLine('potion', { item, n: heal }) : autoHoldLine('used', { item });
    this.toast(t, 'info'); this.hud.log(`${t}.`, 'lg-sys');
  }

  /**
   * R5-2c E1 (docs/handoffs/design-2026-12-02-r5.md 6, D195, draft): Autoplay "fights and walking" (settings `autoWalk`). Out of
   * a fight, while Autoplay is on, the walking mode's stop now ({ kind, key, vars, walk: true }) or null: health under
   * AUTO_ROUTE_HP; a reward choice with two upgrades; the walking step (R.walkAction; R5-2d: the way out once the zone's goals
   * are done) onto an elite, rare or dungeon place, a Dimmed place, or a way out that ends the demo run (R5-2d: not the
   * finale's way out; its fight's 1x hold stays). Read only.
   */
  walkStopOf(v, probe = false) {
    if (!v || (!probe && (!v.autoplay || !settings.get('autoWalk'))) || !v.player || ['SUMMARY', 'CREATE', 'ENDED', 'PREP', 'CAMP'].includes(v.phase)) return null;
    const z = v.zone ? v.zone.idx : 0; const pos = v.zone && v.zone.exp ? v.zone.exp.pos : null;
    const key = (k) => `walk:${k}:${z}:${pos}:${v.time}`;
    const p = v.player;
    // R7-7 (docs/handoffs/design-2026-12-12-r7.md 5, D209, draft): the demo's list: autoplay plays the fights and stops only for
    // the run's few choices (a talent point, a place marked hard, a way out that ends the run) and for low health and the
    // Dimming (once a zone); no stop for two upgrades or for an elite or dungeon that is not marked hard
    const demo = !!(this.data && this.data.demo);
    if (p.maxHp > 0 && p.hp / p.maxHp < AUTO_ROUTE_HP) return { kind: 'walkHp', key: `walk:hp:${this.fightSeq}`, walk: true, vars: { pct: Math.round(AUTO_ROUTE_HP * 100) } };
    const L = v.loot;
    // R6-1 item 6 (draft): with "Autoplay picks rewards" (settings autoPick) walking takes the best upgrade itself (the AUTO helper)
    if (!demo && !settings.get('autoPick') && L && L.choices && L.choices.filter((it) => { try { return this.bridge.upgrade(it).up; } catch { return false; } }).length >= 2) return { kind: 'walkReward', key: key('reward'), walk: true };
    if (!['MAP', 'NODE', 'ZONE_HUB'].includes(v.phase) || L) return null;
    // R7-7 (design 5.2, draft): a free talent point is the player's pick (walking spends none in a demo run, R.walkAction); let go,
    // it waits until the next point comes
    if (demo && p.talentPoints > 0) return { kind: 'walkTalent', key: `walk:talent:${p.level}:${p.talentPoints}`, walk: true, decision: true, vars: { n: p.talentPoints } };
    let a = null;
    try { const x = this.bridge.walkAction(); a = x && x.type === 'ENGINE' ? x.action : null; } catch { a = null; } // R5-2d: the walking step
    if (!a) return null;
    const exp = v.zone && v.zone.exp;
    if ((a.type === 'MOVE' || a.type === 'PASS_THROUGH') && exp && exp.nodes) {
      const n = exp.nodes[a.nodeId]; // mapView's nodes by id
      if (n && n.dimmed) {
        if (!demo) return { kind: 'walkDim', key: key('dim'), walk: true };
        // R7-7 (design 5.3, draft): in the demo at most once a zone, and the line names what a Dimmed step costs (R7-8's rule, its switch on)
        const zone = `${v.seed}:${z}`; const k = key('dim');
        if (this.dimStopAt && this.dimStopAt.zone === zone && this.dimStopAt.key !== k) return null;
        const cost = this.data.demo.dimStep;
        return { kind: cost ? 'walkDimCost' : 'walkDim', key: k, walk: true, zone, ...(cost ? { vars: { cost: `-${Math.round(cost * 100)} % health` } } : {}) };
      }
      // a MOVE enters the place (PASS_THROUGH walks past it, no fight)
      if (a.type === 'MOVE' && n && !n.done && (n.type === 'elite' || n.type === 'dungeon')) {
        const what = n.type === 'dungeon' ? `the dungeon ${n.name || ''}`.trim() : n.rare ? 'a rare elite fight' : `the elite fight${n.name ? ` with ${n.name}` : ''}`;
        // R6-1 item 2 (blind round 6: walking took a level 2 hero into Warden Belk): a place the danger cue marks hard, or
        // more than two levels above the hero (elitePeril), stops with a plain under-levelled line
        const lvl = n.type === 'dungeon' ? (n.bossLevel != null ? n.bossLevel : n.level) : n.level;
        const cue = this.hardNow(v, n.id);
        const pr = lvl != null ? elitePeril(lvl, p.level, cue) : (cue && cue.hard ? { tier: 'hard' } : null);
        if (pr) return { kind: 'walkHard', key: key('hard'), walk: true, decision: true, vars: { what, levels: lvl != null ? ` (level ${lv(lvl)}; you are level ${lv(p.level)})` : '', tries: cue && cue.hard ? ` Autoplay lost ${cue.lost} of ${cue.tries} tries there.` : '' } };
        if (demo) return null; // R7-7 (design 5.3): walking fights it; the Deathblow hold inside the fight stays
        return { kind: 'walkSpecial', key: key('special'), walk: true, vars: { what } };
      }
    }
    if (a.type === 'TAKE_ROAD' || a.type === 'RING_BELL') {
      const de = exp && exp.demoExit;
      // R5-2d (D197 item 3): no walking stop before the finale (its fight's 1x hold stays); a way out that ends the run stops
      if (de && !(de.finale && de.finale.open)) return { kind: 'walkEnd', key: key('end'), walk: true, decision: true };
    }
    return null;
  }
  /** R6-1 item 2: the danger cue of node id for view v, worked out once per state (cached by the view's time and node). */
  hardNow(v, id) {
    const k = `${v.zone && v.zone.idx}:${v.time}:${id}:${v.player && v.player.hp}`;
    if (!this.hardCache || this.hardCache.k !== k) { let r = null; try { r = this.bridge.hardFightNow ? this.bridge.hardFightNow(id) : null; } catch { r = null; } this.hardCache = { k, r }; }
    return this.hardCache.r;
  }
  /** R5-2c E1: out of a fight in the walking mode, the engine's next step (the AUTO helper) after a short pause, unless a stop holds. */
  scheduleWalk(v) {
    if (!settings.get('autoWalk') || !v.player || ['SUMMARY', 'CREATE', 'ENDED', 'PREP', 'CAMP'].includes(v.phase)) return;
    if (this.ui.overlay) return;
    const hd = this.autoHoldOf(v);
    if (hd && !this.holdFree.has(hd.key)) { if (!this.autoHeld || this.autoHeld.key !== hd.key) this.noteAutoHold(v, v); return; }
    if (this.autoHeld && this.autoHeld.walk) this.noteAutoHold(v, v);
    const delay = settings.instant ? WALK_MIN_MS : Math.max(WALK_MIN_MS, WALK_STEP_MS / Math.max(1, settings.speedNow || 1));
    this.autoTimer = setTimeout(() => {
      const vv = this.bridge.view;
      if (!vv.autoplay || !settings.get('autoWalk') || this.pending > 0 || (vv.combat && !vv.combat.over)) return;
      const h0 = this.autoHoldOf(vv); if (h0 && !this.holdFree.has(h0.key)) return;
      this.act({ type: vv.mode === 'engine' ? 'AUTO_WALK' : 'AUTO' }).then((res) => { if (res && !res.ok && this.bridge.view.autoplay) { this.toast('Autoplay stopped walking', 'err'); settings.set('autoWalk', false); } });
    }, delay);
  }
  /**
   * R5-2c E2 (design 6, draft): a fight's tally from its steps (the UI's events), and when autoplay played it at RECAP_SPEED or
   * faster and won it, the recap line (ctx.ui.recap, shown in the loot window and logged).
   */
  noteRecap(prev, next, events) {
    const inF = (x) => !!(x && x.combat && !x.combat.over);
    if (inF(next) && !inF(prev)) { this.tally = { rounds: 0, taken: 0, casts: new Map(), stopped: 0, manual: false }; this.ui.recap = null; }
    if (prev && prev.loot && !next.loot && !inF(next)) this.ui.recap = null; // the loot window closed: the recap goes with it
    const t = this.tally; if (!t) return;
    for (const e of events) {
      if (e.t === 'damage' && e.dst && e.dst.side === 'player' && !e.miss) t.taken += (e.amount || 0);
      if (e.t === 'action' && e.src && e.src.side === 'player' && (e.kind === 'spell' || e.kind === 'attack') && e.name) t.casts.set(e.name, (t.casts.get(e.name) || 0) + 1);
      if (e.t === 'windup' && e.result === 'answered') t.stopped += 1;
      if (e.t === 'victory') t.won = true;
      if (e.t === 'leadStopped') t.lead = true; // R7-4c (draft)
    }
    if (next.combat) t.rounds = Math.max(t.rounds, next.combat.round || 0);
    if (!next.autoplay) t.manual = true;
    if (prev && inF(prev) && !inF(next)) {
      const fast = settings.instant || (settings.speedNow || settings.get('speed') || 1) >= RECAP_SPEED;
      this.ui.recap = t.won && !t.manual && fast ? recapLine({ rounds: t.rounds, taken: t.taken, stopped: t.stopped, lead: !!t.lead, casts: [...t.casts.entries()].sort((x, y) => y[1] - x[1]) }) : null;
      if (this.ui.recap) this.hud.log(this.ui.recap, 'lg-sys');
      this.tally = null;
    }
  }

  /** While autoplay is on in a fight, play the engine's autoplay choice after the autoplay pause. */
  scheduleAuto() {
    clearTimeout(this.autoTimer);
    const v = this.bridge.view;
    if (v.autoplay && this.pending === 0 && (!v.combat || v.combat.over)) { this.scheduleWalk(v); return; } // R5-2c E1
    if (!v.autoplay || !v.combat || v.combat.over || this.pending > 0) return;
    // R4-2: autoplay waits for the player (noteAutoHold; also for a fight that did not start through act, a dev tool's)
    if (!this.autoHeld) { const hd = this.autoHoldOf(v); if (hd && !this.holdFree.has(hd.key)) this.noteAutoHold(v, v); }
    if (this.autoHeld && this.autoHeld.kind !== 'bell') return;
    let delay = settings.instant ? 30 : settings.get('autoDelay') / Math.max(1, settings.speedNow || 1);
    // M2b v13 (UI needs 8): in an engage round where autoplay answers a wind-up (rule E2), its hint stays readable a moment
    if (!settings.instant && v.combat.engage && v.combat.autoEngage) delay = Math.max(delay, AUTO_HINT_MS / Math.max(1, settings.speedNow || 1));
    this.autoTimer = setTimeout(() => {
      const vv = this.bridge.view;
      if (!vv.autoplay || !vv.combat || vv.combat.over || this.pending > 0 || (this.autoHeld && this.autoHeld.kind !== 'bell')) return;
      let sent = null;
      this.act(() => (sent = this.bridge.autoAction())).then((res) => {
        // never retry a refused choice in a loop: switch autoplay off and say why
        if (res && !res.ok && this.bridge.view.autoplay) { this.toast('Autoplay stopped', 'err'); this.act({ type: 'SET_AUTOPLAY', on: false }); return; }
        this.noteAutoItem(sent, res);
      });
    }, delay);
  }

  // ------------------------------------------------------------------ rendering
  queueRender() {
    if (this.renderQueued) return;
    this.renderQueued = true;
    requestAnimationFrame(() => { this.renderQueued = false; this.render(); });
  }
  render() {
    const v = this.shown;
    if (!this.ui.overlay) this.syncScene(v);
    this.hud.update(v);
    this.screens.update(v);
    if (!this.director.playing) this.windows.update();
    this.coach.update(this.bridge.view);
    if (this.devMenu) this.devMenu.update(this.bridge.view);
    // Legacy bugs 2026-11-19 (blind returning player s0236, s0247): the run summary opens clear of toasts (their lines are
    // in the log); "You abandon the run." lay over the Deeds card
    if (v.phase === 'SUMMARY' && document.body.dataset.phase !== 'SUMMARY') this.clearToasts();
    document.body.dataset.phase = v.phase;
    // a fight on screen (the toasts move below the opening ruler, clear of the target frame; in the end-boss fight under the
    // boss frame, between the target frame and the boss's nameplate; style.css)
    document.body.classList.toggle('in-fight', !!(v.combat && !v.combat.over && !v.loot));
    document.body.classList.toggle('boss-fight', !!(v.combat && !v.combat.over && !v.loot && v.combat.isBoss));
    // a banner shown as a fight comes on screen (an elite's name) steps aside once its panels are drawn
    if (this.bannerEl.classList.contains('on')) { this.placeBanner(); this.placeToasts(); } // in a fight, or beside the zone map (blind round 2); the toasts keep clear of it
  }

  syncScene(v, opts = {}) {
    const s = this.scene;
    if (!v) return;
    if (v.phase === 'CREATE' || v.phase === 'PREP') {
      // class select and the start camp (expedition.md 9.1): the hero by the fire at dusk
      const place = this.lanternPlace(v);
      s.setTheme('dusk', false, true, place);
      if (v.phase === 'PREP') {
        s.setHero(v.player.classId, v.player.petId); s.clearEnemies();
        // A3 (Lantern): the start camp's fire stands left of the panels, by the hero (the yard is painted in the backdrop)
        const props = place === 'camp' ? [{ kind: 'campfire', at: 0.245 }] : [{ kind: 'campfire', at: 0.635 }, { kind: 'tent', at: 0.77 }, { kind: 'banner', at: 0.37, color: this.data.classes[v.player.classId].color }];
        if (s.mode !== 'create' || opts.instant || (s.propsFor || null) !== place) { s.propsFor = place; s.setMode('create', { props, instant: opts.instant }); }
        return;
      }
      s.setHero(v.create.classId, v.create.classId === 'hunter' ? v.create.petId : null);
      s.clearEnemies();
      if (place === 'select') { // A3 (Lantern): the other two heroes wait back by the fire; the class banner flies at the yard's edge
        const others = ['rogue', 'mage', 'hunter'].filter((id) => id !== v.create.classId);
        const props = [{ kind: 'banner', at: 0.31, color: this.data.classes[v.create.classId].color }, { kind: 'hero', classId: others[0], at: 0.548, dy: 22, s: 0.8, ph: 1.7 }, { kind: 'hero', classId: others[1], at: 0.668, dy: 26, s: 0.78, flip: true, ph: 4.1 }, { kind: 'campfire', at: 0.6 }];
        s.propsFor = place; s.setMode('create', { props, instant: opts.instant });
        return;
      }
      if (s.mode !== 'create' || opts.instant || s.propsFor) { s.propsFor = null; s.setMode('create', { props: [{ kind: 'campfire', at: 0.635 }, { kind: 'tent', at: 0.77 }, { kind: 'banner', at: 0.37, color: this.data.classes[v.create.classId].color }], instant: opts.instant }); }
      else { const b = s.props.find((p) => p.kind === 'banner'); if (b) b.color = this.data.classes[v.create.classId].color; }
      return;
    }
    if (!v.player) return;
    s.setHero(v.player.classId, v.player.petId);
    if (v.player.pet && !v.player.pet.alive) { const a = s.actors.get('pet'); if (a && !a.deadT0) a.dead = 1; } else { const a = s.actors.get('pet'); if (a && v.player.pet && v.player.pet.alive) { a.dead = 0; a.deadT0 = 0; } }
    const theme = v.phase === 'CAMP' || v.phase === 'BOSS' ? 'observatory' : (v.zone && v.zone.theme) || 'farmland';
    s.setTheme(theme, v.phase === 'ZONE_HUB', opts.instant, this.lanternPlace(v));
    const c = v.combat;
    const W = s.W;
    const arrive = (props) => props.map((p) => (opts.arrive ? { ...p, x: W * (p.at || 0.6) + W * 0.75, tx: W * (p.at || 0.6) } : { ...p, x: W * (p.at || 0.6) }));
    if (c && (!c.over || v.loot || c.over === 'victory' || c.over === 'defeat')) {
      s.setEnemies(c.enemies, theme, { enterFromRight: opts.enter || opts.arrive, finale: c.kind === 'finale' }); // A5: the finale's adds are Mudlings (Lantern)
      s.setMode(c.isBoss ? 'boss' : 'combat', { props: [] });
      if (this.ui.target == null && !c.over) this.ui.setTarget(this.validTarget(v));
      this.applyStatusFx(v);
      return;
    }
    s.clearEnemies();
    this.applyStatusFx(v);
    if (v.phase === 'ZONE_HUB') { s.setMode('hub', { props: arrive([{ kind: 'banner', at: 0.4 }, { kind: 'campfire', at: 0.5 }]) }); return; }
    if (v.phase === 'CAMP') { s.setMode('camp', { props: arrive([{ kind: 'banner', at: 0.34, color: '#6a7ad8' }, { kind: 'campfire', at: 0.42 }, { kind: 'tent', at: 0.53 }]) }); return; }
    if (v.phase === 'MAP') { if (!opts.keepMode) s.setMode('map', { props: [] }); return; }
    if (v.phase === 'SUMMARY') { if (s.mode !== 'summary') s.clearFx(); s.setMode('summary', { props: [] }); return; }
    if (v.phase === 'NODE' && v.node) {
      const n = v.node; const props = [];
      const th = theme;
      // R7-1 (draft): under Lantern the giver's figure follows the title in its name (looks.js giverRole: farmer, cleric, warden)
      if (n.type === 'quest') props.push({ kind: 'sign', at: 0.41 }, { kind: 'npc', at: 0.52, look: npcLook(th, 'giver'), role: giverRole(n.giver), mark: n.step === 'reward' || n.step === 'story' ? '?' : '!' });
      if (n.type === 'rest') props.push({ kind: 'tent', at: 0.55 }, { kind: 'campfire', at: 0.44 });
      if (n.type === 'vendor') props.push({ kind: 'cart', at: 0.52 }, { kind: 'npc', at: 0.42, look: npcLook(th, 'merchant'), role: 'merchant' });
      if (n.type === 'trainer') props.push({ kind: 'banner', at: 0.42 }, { kind: 'npc', at: 0.5, look: npcLook(th, 'trainer'), role: 'trainer' });
      if (n.type === 'shrine') props.push({ kind: 'stone', at: 0.49 });
      if (n.type === 'treasure') props.push({ kind: 'chest', at: 0.49, open: this.ui.chestOpen || n.step === 'opened' });
      if (n.type === 'dungeon') props.push({ kind: 'gate', at: 0.52 });
      if (n.type === 'elite' || n.type === 'grind' || n.type === 'camp_grind') props.push({ kind: th === 'highlands' ? 'pine' : 'oak', at: 0.5 });
      s.setMode('node', { props: arrive(props) });
    }
  }

  /**
   * Art overhaul A3 (Lantern only, draft): the art-scenes.js place of what is on screen where it is more than its zone: the
   * muster yard of class select and of the start camp, a zone 1-2 dungeon's interior (its fights and the rests between
   * them; not its intro, which stands at the gate) or its boss room, and the road's end behind the demo-end screen. Null
   * with the art switch off, so today's scene is untouched.
   */
  lanternPlace(v) {
    if (artStyle() !== 'lantern' || !v) return null;
    if (v.phase === 'CREATE') return 'select';
    if (v.phase === 'PREP') return 'camp';
    // A6b (blind round 6): the run's end over a death keeps the place the hero fell in (a dungeon room stays a room)
    if (v.phase === 'SUMMARY') return v.summary && v.summary.demo && this.data.demo ? 'roadsend' : (this.placeHeld || null);
    const place = this.placeOf(v);
    this.placeHeld = place;
    return place;
  }
  placeOf(v) {
    const dun = { farmland: 'cellars', wetlands: 'weir' }[v.zone && v.zone.theme];
    const c = v.combat; const n = v.node;
    if (!dun || (n && n.step === 'intro')) return null;
    if (c && (c.kind === 'dungeon' || c.kind === 'dboss')) return c.kind === 'dboss' ? `${dun}-boss` : dun;
    if (v.phase === 'NODE' && n && n.type === 'dungeon' && n.step === 'between') return dun;
    return null;
  }

  applyStatusFx(v) {
    const s = this.scene; const p = v.player;
    const has = (u, id) => u && (u.statuses || []).some((x) => x.id === id);
    const hero = s.actors.get('player');
    if (hero) { hero.fxWard = has(p, 'WARD'); }
    s.stealth = has(p, 'STEALTH');
    // art overhaul A5 (Lantern only, draft): the marks Lantern draws besides today's (frost, bleed, the mark, the hush, smoke,
    // a set trap) and, from the view's wind-ups (R.windupView), each Deathblow's build-up over its turns (scene.js a.db)
    const L = artStyle() === 'lantern';
    if (L) {
      if (hero) Object.assign(hero, FXL.statusFlags(p && p.statuses));
      const pet = s.actors.get('pet'); if (pet && p && p.pet) { Object.assign(pet, FXL.statusFlags(p.pet.statuses)); pet.fxWard = has(p.pet, 'WARD'); }
    }
    if (v.combat) for (const e of v.combat.enemies) {
      const a = s.actors.get(`enemy:${e.idx}`); if (!a) continue;
      a.fxStun = has(e, 'STUN'); a.fxFrozen = has(e, 'FROZEN'); a.fxHex = has(e, 'HEXED'); a.fxBurn = has(e, 'BURN'); a.fxWard = has(e, 'WARD');
      a.fxSap = has(e, 'SAPPED');
      a.fxOffBal = !!(e.offBalance && e.alive && !v.combat.over); // combat v2: the off-balance marker under the enemy
      // telegraph: a heavy blow or a cast in the intent shows as a held wind-up until the enemy acts; combat v2.1: a wind-up
      // (rules 7.12) of any kind gets its own, hotter telegraph
      const it = e.intent;
      const tele = e.alive && !v.combat.over && it && !it.interrupted && !(it.support && !it.windup) && (it.heavy || it.cast) && it.id !== 'none' && it.id !== 'unaware';
      a.tele = tele ? (it.windup ? { kind: 'windup', color: TELE.windup } : { kind: it.heavy && !it.cast ? 'heavy' : 'cast', color: it.heavy && !it.cast ? TELE.heavy : TELE_CAST[it.school] || TELE_CAST.magic }) : null;
      if (L) {
        Object.assign(a, FXL.statusFlags(e.statuses));
        if (a.tele && it.deathblow) Object.assign(a.tele, { deathblow: true, target: it.target });
        // the open Deathblow of this enemy: 3 turns away or less, one segment of its ring for each turn passed (1/3, 2/3, full)
        const w = (v.combat.windups || []).find((x) => x.u === e.idx && x.deathblow && !x.cancel && x.inRounds >= 0 && x.inRounds <= 2);
        a.db = w && e.alive && !v.combat.over ? { level: (3 - w.inRounds) / 3, round: w.round } : null;
      }
    }
  }

  // ------------------------------------------------------------------ banners & toasts
  banner(title, sub, kind = '', ms = 2000) {
    const b = this.bannerEl;
    b.className = 'on ' + kind;
    clearTimeout(this.bannerFadeT); this.bannerFadeUntil = 0; delete b.dataset.placed; b.style.left = ''; b.style.top = '';
    b.querySelector('.b0').textContent = kind === 'level' ? 'Level up' : kind === 'zone' ? 'Entering' : kind === 'boss' ? 'The end of the road' : '';
    b.querySelector('.b1').textContent = title;
    b.querySelector('.b2').textContent = sub || '';
    this.placeBanner(); this.placeToasts();
    clearTimeout(this.bannerT);
    this.bannerT = setTimeout(() => { b.className = kind + (b.classList.contains('side') ? ' side' : ''); this.afterBannerFade(); }, settings.instant ? Math.min(ms, 1200) : ms / Math.max(1, Math.min(2, settings.speedNow)));
  }
  hideBanner() { clearTimeout(this.bannerT); this.bannerEl.classList.remove('on'); this.afterBannerFade(); }
  /**
   * R7-1 item 3 (blind round 7 skipper: the zone title drew under "You set out." and the item-slot toast): while the banner
   * fades out the toasts keep their place under it (placeToasts reads bannerFading); the queue and the stack's own place come
   * back once the fade is over.
   */
  afterBannerFade() {
    const b = this.bannerEl;
    const ms = (parseFloat(getComputedStyle(b).transitionDuration) || 0) * 1000;
    clearTimeout(this.bannerFadeT);
    this.bannerFadeUntil = performance.now() + ms;
    const done = () => { this.bannerFadeUntil = 0; this.flushToasts(); this.placeToasts(); };
    if (ms > 0) this.bannerFadeT = setTimeout(done, ms + 20); else done();
  }
  /** The banner is on screen: shown, or fading out (R7-1 item 3). */
  bannerShown() { return this.bannerEl.classList.contains('on') || (this.bannerFadeUntil || 0) > performance.now(); }
  /**
   * Economy v2 (legacy.md 4.7 E6.4; draft): the hero's level-up banner in the upper third: "Level up", the title ("Level 7",
   * "Level 7 (+2)") and its lines, for exactly ms (2.5 s; 1.2 s in Autoplay and Speedrun, the director's choice). Any key or
   * click closes it early (the click or key still does what it does).
   */
  levelBanner(title, lines, ms = 2500, o = {}) {
    const b = this.bannerEl;
    const kind = o.kind || 'level'; // R7-3: 'welcome' (the welcome back, o.head) shares the banner and its rules
    b.className = `on ${kind} hero`;
    b.querySelector('.b0').textContent = o.head || 'Level up';
    b.querySelector('.b1').textContent = title;
    const sub = b.querySelector('.b2'); sub.textContent = '';
    for (const l of lines) { const d = document.createElement('div'); d.className = 'bl'; d.textContent = l; sub.appendChild(d); }
    this.placeBanner(); this.placeToasts();
    clearTimeout(this.bannerT);
    const tok = (this.heroBannerTok = (this.heroBannerTok || 0) + 1); // R7-3: a later hero banner (welcome, level up) is not closed by this one's timer
    const done = () => {
      removeEventListener('keydown', done, true); removeEventListener('pointerdown', done, true);
      if (this.heroBannerTok !== tok || !b.classList.contains('hero') || !b.classList.contains('on')) return; // another banner took its place
      clearTimeout(this.bannerT); b.className = kind + (b.classList.contains('side') ? ' side' : ''); this.flushToasts(); this.placeToasts();
    };
    this.bannerT = setTimeout(done, ms);
    // the next input closes it (armed after this frame, so the click or key that caused the step does not)
    requestAnimationFrame(() => { if (b.classList.contains('hero')) { addEventListener('keydown', done, true); addEventListener('pointerdown', done, true); } });
  }
  /**
   * Blind panel 2026-11-13 (item 6): in a fight the banner ("Level up" mid-fight, an elite's name, a boss phase) covered the
   * target frame's Next actions and the action numbers. It takes the first spot, from its own (top 30 %) down over the
   * field and then off centre, that covers no fight panel (BANNER_KEEP); with none free, the one that covers least. Outside
   * fights it stays put unless a screen's panel is up (blind round 2, below).
   */
  placeBanner() {
    const b = this.bannerEl;
    if (!b.classList.contains('on')) return; // a banner fading out stays where it was
    const fight = document.body.classList.contains('in-fight');
    // blind round 2 (casual re-run s0061: the rescue banner over the map's text): outside fights, with a screen's panel up
    // (the zone map, the hub), the banner moves aside of it; when no spot clears the panel (the map fills the middle) it
    // takes a smaller type in a side column
    const panel = !fight && b.classList.contains('on') && !!document.querySelector('#screens .panel, #screens .mapwin');
    // R7-1 item 3: a banner placed aside of a panel stays there while the screen is built again (no panel for a moment)
    if (!fight && !panel && b.dataset.placed) return;
    b.style.left = ''; b.style.top = ''; delete b.dataset.placed;
    b.classList.remove('side');
    if (!b.classList.contains('on') || !(panel || fight)) return;
    const W = innerWidth; const H = innerHeight;
    // R7-1 item 3: a screen's panel is read where it settles, not where its entrance animation has it now (layoutRect)
    const keep = [...document.querySelectorAll(fight ? BANNER_KEEP : BANNER_KEEP_MAP)].filter((x) => !x.closest('.hidden')).map((x) => (x.closest('#screens') ? layoutRect(x) : x.getBoundingClientRect())).filter((q) => q.width > 0 && q.height > 0);
    const best = (xs, ys) => {
      const r = b.getBoundingClientRect();
      const cost = ([cx, cy]) => keep.reduce((k, q) => k + Math.max(0, Math.min(cx + r.width / 2, q.right) - Math.max(cx - r.width / 2, q.left)) * Math.max(0, Math.min(cy + r.height / 2, q.bottom) - Math.max(cy - r.height / 2, q.top)), 0);
      let at = null; let atK = Infinity;
      for (const fx of xs(r)) for (const fy of ys) {
        const p = [Math.max(r.width / 2 + 4, Math.min(W - r.width / 2 - 4, fx * W)), Math.max(r.height / 2 + 4, Math.min(H - r.height / 2 - 4, fy * H))];
        const k = cost(p); if (k < atK - 0.5) { at = p; atK = k; } if (k <= 0) return { at, k: 0 };
      }
      return { at, k: atK };
    };
    let pick = fight ? best(() => [0.5, 0.42, 0.58, 0.36], [0.3, 0.44, 0.5, 0.56, 0.38]) : best(() => [0.5, 0.42, 0.36, 0.3], [0.3, 0.24, 0.36]);
    if (!fight && pick.k > 0) { b.classList.add('side'); pick = best((r) => [1 - (r.width / 2 + 12) / W, (r.width / 2 + 12) / W], [0.55, 0.62, 0.48, 0.7, 0.4]); }
    b.style.left = `${Math.round(pick.at[0])}px`; b.style.top = `${Math.round(pick.at[1])}px`;
    if (!fight) b.dataset.placed = '1';
  }
  /**
   * A short message in the toast stack. The same message while it is on screen merges into it ("Quest complete! ×2") and
   * its time starts again; at most TOAST_MAX show at once and the rest wait in a queue (the same message queued merges
   * too), so a burst (quests turned in at speed, a level, a heat change) never stacks over the map or the frames.
   */
  toast(text, kind = '') {
    if (kind === 'err') this.audio.cue('error');
    // a change of the heat state (heat.js, expedition.md H.4) shows at once and never merges. Only one heat toast is on
    // screen: a later change replaces it, so a burst (a zone change: Burning, Smouldering, Calm, ...) ends on the final
    // state and the stack keeps TOAST_MAX (QA playtest 2026-11-11 finding 1)
    const first = /^heat-/.test(kind);
    const key = `${kind}|${text}`;
    if (first) for (const t of [...this.toasts.children]) if (/\bheat-/.test(t.className)) { clearTimeout(t._toastT); t.remove(); }
    if (!first) {
      const live = [...this.toasts.children].find((t) => t.dataset.key === key);
      if (live) {
        live.dataset.n = String(Number(live.dataset.n || 1) + 1);
        live.textContent = `${text} ×${live.dataset.n}`;
        live.style.animation = 'none'; void live.offsetWidth; live.style.animation = ''; // the fade starts again
        this.armToast(live);
        return;
      }
      const q = this.toastQueue.find((x) => x.key === key);
      if (q) { q.n += 1; return; }
    }
    // demo blind round 1 D (newcomer s0405: the level-up banner faded behind the "Contract complete" toast): while the level-up
    // banner shows, a new toast waits in the queue (a refusal and a heat change do not); the queue goes on when the banner goes
    if (!first && kind !== 'err' && this.levelBannerOn()) {
      this.toastQueue.push({ key, text, kind, n: 1 });
      if (this.toastQueue.length > TOAST_QUEUE) this.toastQueue.shift();
      return;
    }
    if (this.toasts.children.length >= TOAST_MAX) {
      // the heat change takes the place of the oldest other toast. QA playtest 2026-11-13 (finding 5): so does a refusal
      // ('err', why a key or click did nothing), of the oldest toast that is no refusal and no heat change (its line is in
      // the log); it waited behind two notes before, so a refused key looked as if nothing had happened
      const old = [...this.toasts.children].find((t) => !/\bheat-/.test(t.className) && (first || !/\berr\b/.test(t.className)));
      if (!first && !(kind === 'err' && old)) {
        this.toastQueue.push({ key, text, kind, n: 1 });
        if (this.toastQueue.length > TOAST_QUEUE) this.toastQueue.shift(); // a long burst: the oldest waiting message lapses
        return;
      }
      if (old) { clearTimeout(old._toastT); old.remove(); }
    }
    this.showToast({ key, text, kind, n: 1 });
  }
  showToast(x) {
    const t = h('div.toast' + (x.kind ? '.' + x.kind : ''), { dataset: { key: x.key, n: String(x.n) } }, x.n > 1 ? `${x.text} ×${x.n}` : x.text);
    this.toasts.appendChild(t);
    this.armToast(t);
    this.placeToasts();
  }
  /**
   * Toasts never cover an open window (UX review item 9) or the hub's or camp's panel (TOAST_KEEP; ui-2026-11-14 finding 2:
   * a long toast on the hub ran over the panel's top-left corner at 1366x768). The stack keeps its place (style.css) while
   * it is clear of all of them; otherwise it moves sideways, at the same height, into the nearest gap wide enough for it;
   * with no such gap its toasts wrap (#toasts.wrap) and it tries again; with still none it stays and goes under the
   * windows. Called when a toast shows, when the banner comes or goes, and when windows or the screen open, close or
   * re-render.
   */
  placeToasts() {
    const el = this.toasts;
    if (!el) return;
    el.style.left = ''; el.style.top = ''; el.classList.remove('under-wins', 'wrap');
    if (!el.children.length) return;
    // blind panel 2026-11-13 (item 6): toasts drew over the centre banner ("Entering ...", "Level up"); while it shows, the
    // stack sits under it (then clear of the windows and panels as below)
    const bn = this.bannerShown() ? this.bannerEl.getBoundingClientRect() : null; // R7-1 item 3: also while it fades out
    const base = () => (el.offsetParent || document.body).getBoundingClientRect();
    const put = (x0, y0, r) => { const b = base(); el.style.left = `${x0 + r.width / 2 - b.left}px`; el.style.top = `${y0 - b.top}px`; };
    const underBanner = () => {
      if (!bn || !(bn.width > 0)) return;
      const r0 = el.getBoundingClientRect();
      if (r0.left < bn.right + 8 && r0.right > bn.left - 8 && r0.top < bn.bottom + 8 && r0.bottom > bn.top - 8) put(r0.left, bn.bottom + 10, r0);
    };
    underBanner();
    const keep = [...document.querySelectorAll(TOAST_KEEP)].filter((x) => !x.closest('.hidden')).map((w) => w.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
    if (!keep.length) return;
    const pad = 8;
    const fit = () => {
      const r = el.getBoundingClientRect();
      const hits = (x0, y0) => keep.some((w) => x0 < w.right + pad && x0 + r.width > w.left - pad && y0 < w.bottom + pad && y0 + r.height > w.top - pad);
      if (!hits(r.left, r.top)) return true;
      // sideways at the same height: candidate left edges next to each window or panel, nearest the stack's own place first
      const xs = [pad, innerWidth - r.width - pad, ...keep.flatMap((w) => [w.right + pad, w.left - pad - r.width])]
        .filter((x0) => x0 >= pad && x0 + r.width <= innerWidth - pad).sort((a, b) => Math.abs(a - r.left) - Math.abs(b - r.left));
      const x = xs.find((x0) => !hits(x0, r.top));
      if (x === undefined) return false;
      put(x, r.top, r); return true;
    };
    if (fit()) return;
    // too wide for every gap: the toasts wrap (style.css #toasts.wrap) from the stack's own place, and it tries again
    el.style.left = ''; el.style.top = ''; el.classList.add('wrap');
    underBanner();
    if (fit()) return;
    // no gap at its height (moving it up or down would put it on the Furnace, the frames or the action bar): it stays
    // where it is, under the windows
    el.classList.add('under-wins');
  }
  /** Every toast on screen and waiting goes at once. */
  clearToasts() {
    this.toastQueue.length = 0;
    for (const t of [...this.toasts.children]) { clearTimeout(t._toastT); t.remove(); }
    this.placeToasts();
  }
  /** A toast leaves after TOAST_MS; the next queued one takes its place while there is room. */
  armToast(t) {
    clearTimeout(t._toastT);
    t._toastT = setTimeout(() => { t.remove(); this.flushToasts(); }, TOAST_MS);
  }
  /** The level-up banner is on screen (banner(..., 'level') or levelBanner). */
  levelBannerOn() { const b = this.bannerEl; return !!b && b.classList.contains('on') && b.classList.contains('level'); }
  /** Queued toasts take the free places (not while the level-up banner shows). */
  flushToasts() {
    while (this.toastQueue.length && this.toasts.children.length < TOAST_MAX && !this.levelBannerOn()) this.showToast(this.toastQueue.shift());
  }
  showDeath(on, text) {
    if (on) this.deathEl.querySelector('.d2').textContent = text || 'No resurrection remains. Your journey ends here.';
    this.deathEl.classList.toggle('hidden', !on);
    // blind panel 2026-11-13 (item 6): "You have died" drew over the target frame's Next actions; the fight's panels give
    // way while it shows (style.css body.dying)
    document.body.classList.toggle('dying', !!on);
  }

  // ------------------------------------------------------------------ input
  bindInput() {
    const cv = this.scene.cv;
    cv.addEventListener('pointerdown', (e) => {
      if (this.director.playing) { this.skipPlay(); return; }
      const idx = this.scene.pick(e.clientX, e.clientY);
      if (idx != null) this.ui.setTarget(idx);
    });
    cv.addEventListener('pointermove', (e) => { const idx = this.scene.pick(e.clientX, e.clientY); this.scene.hover = idx == null ? null : `enemy:${idx}`; cv.style.cursor = idx == null ? '' : 'pointer'; });
    this.root.addEventListener('pointerdown', (e) => { if (this.director.playing && !e.target.closest('button, .win, input')) this.skipPlay(); }, true);
    window.addEventListener('contextmenu', (e) => { if (!e.target.closest('input')) e.preventDefault(); });
    // combat v2.1: a hovered wind-up whose element was redrawn (the round moved on) gives no pointerleave; drop it here
    window.addEventListener('pointerover', (e) => { if (this.ui.wuHover && !(e.target.closest && e.target.closest('.tk.wu, .tr.wu, .wub, .rl-x.wu'))) this.ui.setWindupHover(null); });
    window.addEventListener('keydown', (e) => this.onKey(e));
    // R7-1 item 3 (blind round 7 skipper: the zone title ran under the hub's panel): a screen's panel rises into place (Lantern's
    // entrance), so a banner placed while it moved is placed again where the panel settles, and the toasts with it
    document.addEventListener('animationend', (e) => { if (this.bannerEl.classList.contains('on') && e.target && e.target.closest && e.target.closest('#screens')) { this.placeBanner(); this.placeToasts(); } });
    // sound: one document-level listener clicks for every button, card, slot or map node pressed (audio.js CLICKABLE)
    document.addEventListener('click', (e) => { if (e.isTrusted && e.target.closest && e.target.closest(CLICKABLE)) this.audio.cue('uiClick'); }, true);
  }

  onKey(e) {
    // the Dev menu (dev-menu.js): the backquote key opens and closes it, also from its own fields
    if (e.code === 'Backquote' && this.devMenu && this.devMenu.enabled()) { e.preventDefault(); this.devMenu.toggle(); return; }
    if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
    const v = this.shown; const code = e.code;
    const inFight = v.combat && !v.combat.over;
    // R7-1 item 1 (blind round 7 skipper: Space went on at a reward card, not at a map stop; draft): at a walking stop Space or
    // Enter goes on as "Let autoplay play" does; at the reward stop they take the default pick (below). Lead (R7-1 review): an
    // in-fight hold (Deathblow, dungeon boss, finale) is never released by a key: the player's own action or the button
    const hold = this.autoHeld && this.autoHeld.walk ? this.autoHeld : null;
    if ((code === 'Enter' || code === 'NumpadEnter') && hold && v.phase !== 'CREATE' && v.phase !== 'PREP') {
      e.preventDefault();
      if (e.repeat || this.director.playing) return;
      if (hold.kind === 'walkReward') { const prim = this.root.querySelector('#screens .dialog .btn.primary'); if (prim && !prim.disabled) prim.click(); return; }
      this.resumeByKey(); return;
    }
    if (code === 'Space') {
      e.preventDefault();
      if (this.director.playing) { this.skipPlay(); return; }
      if (v.loot && v.loot.kind === 'loot') { this.act({ type: 'LOOT_TAKE_ALL' }); return; }
      if (hold && hold.kind !== 'walkReward') { if (!e.repeat) this.resumeByKey(); return; }
      const prim = this.root.querySelector('#screens .dialog .btn.primary, #screens .side .btn.primary');
      if (prim && !prim.disabled) prim.click();
      return;
    }
    if (code === 'Escape') {
      if (this.ui.precastArmed) { this.ui.precastArmed = false; this.queueRender(); return; }
      if (this.ui.cancelFlee()) return; // the flee ask: Esc stays
      if (disarmSpyglass()) { this.ui.refreshScreens(); return; }
      if (this.windows.anyOpen()) this.windows.closeAll();
      else if (this.ui.metaOpen) this.ui.closeMeta();
      // blind round 2 (skipper s0118: Esc on the map opened Settings): the expedition's zone map is the screen itself, so
      // Esc there closes what lies over it (the leave ask and the Spyglass above, windows) and opens nothing else
      else if (v.phase === 'MAP' && v.zone && v.zone.exp && !v.loot && !(v.combat && !v.combat.over)) this.toast(MAP_ESC, 'info');
      else this.windows.toggle('settings');
      hideTip(); return;
    }
    // R7-3: with a saved run on the title Enter continues it (its first choice); a focused button keeps its own Enter
    if (v.phase === 'CREATE') {
      const saved = !!(v.meta && v.meta.saved);
      if (code === 'Enter' && !this.ui.metaOpen && !e.repeat && !(saved && e.target && e.target.tagName === 'BUTTON')) this.act({ type: saved ? 'RESUME_RUN' : 'START_RUN' });
      return;
    }
    // the start camp (prep.js): 1-8 contracts, A-I supplies and sight, R reroll, Enter set out; Tab and a focused card's
    // Space or Enter as the browser's own
    if (v.phase === 'PREP') { if (prepKey(e, this.ctx) === 'native') return; return; }
    if (/^Digit[1-7]$/.test(code)) { this.ui.castSlot(Number(code[5]) - 1); return; }
    if (code === 'Digit8') { this.ui.useItemSlot(0); return; }
    if (code === 'Digit9') { this.ui.useItemSlot(1); return; }
    if (code === 'Digit0') { this.ui.useItemSlot(2); return; }
    if (code === 'Tab') {
      e.preventDefault();
      if (!inFight) return;
      const alive = v.combat.enemies.filter((x) => x.alive && !x.hidden);
      if (!alive.length) return;
      const i = alive.findIndex((x) => x.idx === this.ui.target);
      // blind round 2 (competitive s0070): the pointer's hover ring stayed under the old target and read as the target ring;
      // a key puts it away (as it does a tooltip) until the pointer moves again
      this.scene.hover = null;
      this.ui.setTarget(alive[(i + (e.shiftKey ? alive.length - 1 : 1)) % alive.length].idx);
      return;
    }
    // engage options in the engage round (combat v2): Q strike, W control, E setup (Pre-cast: Q arms it, then a spell key)
    const eg = this.bridge.view.combat && !this.bridge.view.combat.over ? this.bridge.view.combat.engage : null;
    if (eg && /^Key[QWE]$/.test(code)) {
      e.preventDefault();
      const o = eg.options[{ KeyQ: 0, KeyW: 1, KeyE: 2 }[code]];
      if (o) { if (o.spells && !o.reason) this.ui.armPrecast(); else this.ui.engage(o.id); }
      return;
    }
    // D150 item 9 (the keyboard path of "Pass through"): on the zone map, X passes through the node whose offer is shown
    // (the node hovered or focused; screens.js passButton), as X passes a round in a fight
    if (code === 'KeyX' && !inFight) { const pb = this.root.querySelector('#screens .expmap .xpass.on, #screens .expmap .xpass.coach-also'); /* newcomer check 2026-11-15: U02 shows one */ if (pb) { e.preventDefault(); pb.click(); return; } }
    const map = { KeyA: () => this.ui.attack(), KeyZ: () => (e.shiftKey ? this.ui.setAutoMode('next') : this.ui.toggleAuto()), KeyX: () => this.ui.pass(), KeyF: () => this.ui.flee(), KeyV: () => nextSpeed(), // R7-2 item 7: Shift+Z changes the mode
      KeyC: () => this.windows.toggle('character'), KeyB: () => this.windows.toggle('bags'), KeyP: () => this.windows.toggle('spellbook'),
      KeyN: () => this.windows.toggle('talents'), KeyL: () => this.windows.toggle('questlog'), KeyM: () => this.windows.toggle('map') };
    if (map[code]) { e.preventDefault(); map[code](); }
  }

  /**
   * A dev op from the Dev menu (engine-api.md 12): queued after the step on screen (which finishes at once), sent to the
   * bridge (R.debug), and its result shown at once like a loaded state: no animation, the target, previews and the
   * queued action cleared, the scene redrawn. A toast and a log line say what changed; a refusal shows its reason.
   * Returns { ok, error }.
   */
  devAct(op, args = {}) {
    clearTimeout(this.autoTimer);
    if (this.director.playing) this.director.skip();
    this.next = null; this.hud.setQueued(null);
    const run = async () => {
      try {
        const r = this.bridge.dev(op, args);
        if (!r.ok) { this.toast(r.error, 'err'); return r; }
        this.ui.target = null; this.ui.preview = null; this.ui.precastArmed = false; this.ui.wuHover = null; this.ui.fleeArmed = false;
        this.scene.clearFx(); this.showDeath(false); hideTip();
        this.shown = this.bridge.view; this.syncScene(this.shown, { instant: true, enter: true }); this.retarget(this.shown);
        this.screens.refresh(); // the screen is built again from the result (a revealed map shows its nodes at once)
        this.windows.update(); this.queueRender();
        const text = devText(op, args, r, this.shown);
        this.toast(text, 'good'); this.hud.log(`Dev: ${text}`, 'lg-sys');
        return r;
      } catch (err) { console.error(err); return { ok: false, error: String(err) }; } finally { this.scheduleAuto(); }
    };
    const p = this.queue.then(run, run);
    this.queue = p;
    return p;
  }

  // ------------------------------------------------------------------ test hooks (headless checks)
  testApi() {
    const app = this;
    return {
      mode: this.bridge.mode,
      view: () => app.bridge.view,
      shown: () => app.shown,
      act: (a) => app.act(a),
      // an action the UI sends on its own, not from input (R4-3: Set out's LEAVE_HUB at a hub with nothing to choose), for the test hook ownActions
      own: (a) => { app.ownActions.push(a); return a; },
      idle: async () => { for (let i = 0; i < 400 && (app.pending > 0 || app.director.playing); i++) await new Promise((r) => setTimeout(r, 25)); await app.queue; },
      /** Timing of the last played steps: { type, input, t0, end, skippedAt, events, round: { budget, plan, tempo, speed } }. */
      plays: () => app.plays.map((p) => ({ ...p })),
      /** M3 onboarding: the coach line on screen, every line shown so far, the hint store (onboarding.js). */
      coach: () => app.coach.test(),
      /** The action the engine's autoplay policy would choose now (not sent). */
      autoChoice: () => app.bridge.autoAction(),
      /** The event the director is playing now ({ t, side }), or null. */
      playingEvent: () => { const e = app.director.playing && app.director.cursor; return e ? { t: e.t, side: e.src ? e.src.side : null, dst: e.dst ? e.dst.side : null, beat: app.director.beatNo, inRound: app.director.inRound } : null; },
      skip: () => app.director.skip(),
      /** The queued next action during a combat round ({ key, label }) or null. */
      queued: () => (app.next ? { key: app.next.key, label: app.next.label } : null),
      settings,
      openWin: (n) => app.windows.open(n), closeWins: () => app.windows.closeAll(),
      /** A toast, as the game shows one (tests of where toasts go). */
      toast: (t, k) => app.toast(t, k),
      /** The hero's level-up banner, as the director shows it (demo blind round 1 D: the toasts wait behind it). */
      levelBanner: (title, lines, ms) => app.levelBanner(title, lines || [], ms),
      /** Whether the Hall of Echoes is open (it shows over class select). */
      metaOpen: () => app.ui.metaOpen,
      /** The engine actions applied to this run, in order (engine mode; a Node twin replays them). */
      engineLog: () => app.bridge.engineLog(),
      /** The recent floats with their boxes (scene.floatBoxes; QA 2026-11-12: the Deathblow's floats do not overlap). */
      floats: () => app.scene.floatBoxes(),
      /** Actions the UI sent on its own since the page loaded (copies), e.g. a new potion put on the item bar. */
      ownActions: () => app.ownActions.map((a) => ({ ...a })),
      /** R4-2: autoplay waits for the player: { kind ('boss' | 'deathblow' | 'bell'), key } or null. */
      autoHeld: () => (app.autoHeld ? { kind: app.autoHeld.kind, key: app.autoHeld.key, ...(app.autoHeld.decision ? { decision: true } : {}), ...(app.autoHeld.mine ? { mine: true } : {}) } : null),
      /** R7-7 (draft): the walking stop the view would make with "fights and walking" on, whatever the switch ({ kind, key, decision }), or null. */
      walkProbe: () => { const x = app.walkStopOf(app.bridge.view, true); return x ? { kind: x.kind, key: x.key, decision: !!x.decision } : null; },
      /** The engage hover preview now shown on the tracks (combat v2), or null. */
      preview: () => (app.ui.preview ? { option: app.ui.preview.option, target: app.ui.preview.target, data: app.ui.preview.data } : null),
      /** The current target (enemy index) or null. */
      target: () => app.ui.target,
      /** The enemy actors drawn with a ring under them now: { id, sel } (sel: the target's red ring, else the hover ring). */
      rings: () => app.scene.ringed(),
      /** The wind-up hovered on a track, the ruler or a nameplate ({ idx, turn }) or null (combat v2.1). */
      windupHover: () => (app.ui.wuHover ? { ...app.ui.wuHover } : null),
      /**
       * Replace the run with a state saved by R.serialize (engine mode; qa/browser/ui-regress.mjs part J shows a state the
       * real content never reaches). The view, the scene and the target follow; returns false in mock mode.
       */
      loadState: (serialized) => {
        if (app.busy() || !app.bridge.testLoad(serialized)) return false;
        app.ui.target = null; app.ui.preview = null; app.ui.precastArmed = false; app.ui.wuHover = null;
        app.scene.clearFx(); app.hud.clearLog();
        app.shown = app.bridge.view; app.syncScene(app.shown, { instant: true, enter: true }); app.retarget(app.shown); app.screens.refresh(); app.queueRender();
        app.noteAutoHold(null, app.bridge.view); // R4-2: a loaded fight is a new fight for the autoplay hold (nothing is sent)
        return true;
      },
      canDebug: app.bridge.canDebug,
      /** The run as R.serialize has it (engine mode), for a Node twin to compare (qa/browser/ui-regress.mjs part K). */
      state: () => app.bridge.serialized(),
      /** Dev menu (engine-api.md 12): whether it is open; a dev op as the menu sends it. */
      devOpen: () => !!(app.devMenu && app.devMenu.isOpen()),
      dev: (op, args) => app.devAct(op, args),
      /** Sound (audio.js): { unlocked, state, muted, log: [{ cue, step, t, kept, sound }] }; the log is written locked or muted too. */
      audio: () => app.audio.info(),
      /** The scene loop (D175, scene.js frame): frames painted and frames that only moved the state on, the scene mode, stale. */
      sceneFrames: () => ({ painted: app.scene.painted, coasted: app.scene.coasted, mode: app.scene.mode, stale: app.scene.stale }),
      /** Paint the scene canvas now if the last frame did not (canvas-shot.mjs reads the canvas after this). */
      paintScene: () => app.scene.paintNow(),
      /** Art overhaul A5 (Lantern): the effect records on screen ({ kind, x, y, t0, life }), the transition's kind, the particles. */
      fx: () => ({ lfx: app.scene.lfx.map((r) => ({ kind: r.kind, x: Math.round(r.x ?? r.x0 ?? 0), y: Math.round(r.y ?? r.gy ?? r.cy ?? 0), t0: r.t0, life: r.life })), trans: app.scene.trans ? app.scene.trans.kind : null, particles: app.scene.particles.length, now: app.scene.time }),
    };
  }
}

/** What a dev op did, for its toast and log line (dev-menu.js; presentation only). */
function devText(op, args, r, v) {
  const p = v.player;
  const where = v.zone ? (v.zone.camp ? v.zone.name : `${v.zone.name} (zone ${v.zone.idx})`) : '';
  switch (op) {
    case 'build': return `${p ? `Level ${lv(p.level)} ${p.className}` : 'A new run'} at ${where}`;
    case 'camp': return `At ${where}`;
    case 'boss': return `End-boss fight, phase ${args.phase || 1}`;
    case 'nextZone': return `On to ${where}`;
    case 'fight': return `Fight: ${v.combat ? v.combat.enemies.map((e) => e.name).join(', ') : 'started'}`;
    case 'kill': return 'Target killed';
    case 'refill': return 'Health and resources refilled';
    case 'god': return v.dev && v.dev.god ? 'God mode on: you take no damage' : 'God mode off';
    case 'give': { const g = r.note || {}; return [g.gold ? `${g.gold} copper` : '', g.potions ? `${g.potions} potions` : '', g.talentPoints ? `${g.talentPoints} talent points` : ''].filter(Boolean).join(', ') + (g.gold || g.potions || g.talentPoints ? ' given' : 'Nothing fits in the bags'); }
    case 'time': case 'heat': return `${tolls(v.time)}${v.heat ? `, ${HEAT_WORDS.state[v.heat.state] || v.heat.state}` : ''}`;
    case 'reveal': return 'Map revealed';
    case 'mapMode': return args.mode === 'expedition' ? 'Expedition map' : 'Classic map (old)';
    case 'echoes': return `${args.n} Echoes given`;
    case 'catalogue': return 'Every unlock in the catalogue';
    case 'hero': return `${String(args.classId || '').replace(/^./, (c) => c.toUpperCase())} hero set to level ${args.level}`; // Legacy (draft)
    case 'resetOnboarding': return 'Onboarding reset: the next run is guided, the welcome is paid again, every hint shows again';
    case 'seed': return `New run on seed ${args.seed}`;
    default: return `Dev: ${op}`;
  }
}

/** Esc on the zone map with nothing over it (blind round 2, draft wording). */
export const MAP_ESC = 'The zone map stays open: click a lit place to move';

/** What a banner keeps clear of outside fights while a screen's panel is up (placeBanner, blind round 2). */
const BANNER_KEEP_MAP = '#screens .mapwin, #screens .panel, #toasts .toast, #tracker, #player-frame, #pet-frame, #minimap, #combatlog, #actionbar, #coach, #heat';
/** The fight's panels a banner in a fight keeps clear of (placeBanner). */
/** What the toast stack keeps clear of (placeToasts): open windows, and the hub's or camp's panel (screens.js .side). */
const TOAST_KEEP = '#windows > .win, #screens .side.panel';
const BANNER_KEEP = '#target-frame, #boss-frame, #nameplates .np, #engage, #turnprompt, #actionbar, #player-frame, #pet-frame, #tracker, #coach, #fleeask';
/** M2b v13: how long autoplay's engage round holds at 1x when it shows "Autoplay will answer the Deathblow with ..." (ms). */
const AUTO_HINT_MS = 1600;
// toasts: on screen at most TOAST_MAX at once for TOAST_MS each (the CSS fade is 2.6 s); at most TOAST_QUEUE wait
const TOAST_MAX = 2;
const TOAST_MS = 2700;
const TOAST_QUEUE = 6;

/** R7-1 item 3: an element's box in the page without the transforms on it or its ancestors (an entrance animation's slide). */
function layoutRect(el) {
  let x = 0; let y = 0;
  for (let e = el; e; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
  return { left: x, top: y, right: x + el.offsetWidth, bottom: y + el.offsetHeight, width: el.offsetWidth, height: el.offsetHeight };
}

function npcLook(theme, kind) {
  const base = enemyLook(kind === 'merchant' ? 'mender' : kind === 'trainer' ? 'caster' : 'mender', theme, 'normal');
  if (kind === 'giver') return { ...base, cloth: '#6a5232', cloth2: '#8a6a42', trim: '#e0b860', hood: null, robe: false, weapon: 'none', handGlow: null, build: 1, crouch: 0, float: false, eyes: '#2a1d14', pants: '#4a3a24', boots: '#2a1c10' };
  if (kind === 'merchant') return { ...base, cloth: '#7a3a2a', cloth2: '#a8583a', trim: '#e8c060', hood: null, robe: true, weapon: 'none', orb: null, build: 1.08, float: false, eyes: '#2a1d14' };
  return { ...base, cloth: '#2a2a5a', cloth2: '#4a4a8a', trim: '#e8c060', robe: true, weapon: 'staff', orb: '#ffd36a', handGlow: null, float: false, hood: 'cowl' };
}
export { flags };
