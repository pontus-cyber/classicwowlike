// Player-facing presentation settings (animation speed, fast mode, screen shake, reduce motion, the Dev menu) and the Dev
// menu's "Classic map (old)": the map new runs get. Since D116 new runs start on the expedition map with the start camp
// (expedition.md 2, 9.1); the classic map is kept for testing, in the Dev menu only. Persisted in localStorage when
// available. Nothing here changes game rules: the map mode is a newRun option the engine already has. Sound (audio.js,
// docs/specs/audio.md; D127): master, effects and interface volumes and mute, on at 70 % / 60 % UI after the first gesture.
// The colour theme (data-theme, ?theme=) and the art style (data-art, ?art=; the Lantern proof slice) are set on <html> here.
import { emitter } from './util.js';
import { store } from './store.js';
import { DEMO_BUILD, ART_DEFAULT } from '../build-flags.js';

const KEY = 'tbwcr.ui.settings.v1';
const DEFAULTS = {
  speed: 1,            // animation speed multiplier: 1, 2, 4, or 0 = instant
  skipTravel: false,   // jump straight to the node
  autoDelay: 350,      // ms between autoplay rounds at speed 1
  showLog: true,       // combat log panel
  shake: true,         // screen shake on heavy hits
  speedrun: false,     // preset: instant animations, no travel, short autoplay delay
  autoplay: false,     // demo blind round 2 R2-5: the player's last Autoplay choice, sent again at the next run's start
  autoWalk: false,     // R5-2c E1 (draft): Autoplay's mode: false 'fights only', true 'fights and walking' (kept between runs)
  autoPick: false,     // R6-1 item 6 (draft): walking takes the best reward itself instead of stopping for a choice of two upgrades
  reduceMotion: null,  // no screen shake, small recoil, no number slam; null follows the system's reduced-motion setting
  devTools: true,      // the Dev menu (dev-menu.js, engine-api.md 12): its corner button and the backquote key
  classicMap: false,   // Dev menu: new runs on the classic map (old, rules 1.4); off: the expedition map with the start camp (D116)
  lanternTheme: false, // Dev menu: the Lantern colour theme, a proposal (docs/art/proposal-1; D120, D121); off: the current look
  lanternArt: false,   // Dev menu: the Lantern Gouache proof slice, a proposal (docs/art/proof-slice-2026-11-25.md; D121, MD D.4); kept as read: true still picks Lantern
  artPick: null,       // A6b (D198): the Dev menu's art pick: null follows the build (build-flags.js ART_DEFAULT), 'lantern' or 'current' overrides it
  soundMaster: 0.7,    // sound (audio.js): master volume 0..1
  soundSfx: 1,         // effects bus
  soundUi: 0.6,        // interface bus: clicks, windows, errors
  soundMuted: false,
};

function load() {
  try {
    const raw = store.get(KEY);
    if (raw) { const s = { ...DEFAULTS, ...JSON.parse(raw) }; delete s.expeditionCamp; return s; } // the preview setting before D116
  } catch { /* storage blocked (sandbox / file://): use defaults */ }
  return { ...DEFAULTS };
}

const ev = emitter();
const state = load();
let held = false; // holdSpeed (R2-4): 1x for one fight, the setting kept
// demo.md 2.1, 2.3: the demo build reads no URL switch (?speed, ?theme, ?art) and plays today's look (the colour theme and
// the art style stay 'current' until the owner decides on Lantern, D121)
const urlParam = (k) => { if (DEMO_BUILD) return null; try { return new URLSearchParams(location.search).get(k); } catch { return null; } };
try {
  const sp = urlParam('speed');
  const n = sp === 'instant' ? 0 : Number(sp);
  if (sp !== null && [0, 1, 2, 4].includes(n)) state.speed = n;
} catch { /* no location */ }
// The colour theme: data-theme on <html> picks the block of tokens.css; no attribute is the current look. ?theme=lantern or
// ?theme=current wins for this page and is not saved; the Dev menu's switch (the lanternTheme setting) takes over when used.
let urlTheme = null;
{ const t = urlParam('theme'); if (t === 'lantern' || t === 'current') urlTheme = t; }
function applyTheme() {
  const theme = DEMO_BUILD ? 'current' : urlTheme || (state.lanternTheme ? 'lantern' : 'current');
  try { if (theme === 'lantern') document.documentElement.dataset.theme = theme; else delete document.documentElement.dataset.theme; } catch { /* no document (Node) */ }
}
applyTheme();
// The art style: data-art="lantern" on <html> turns on the Lantern Gouache proof slice (docs/art/proof-slice-2026-11-25.md,
// draft): painted actors and zone 1-2 backdrops on the canvas, the painted chart, the camp at dusk, and red kept for danger.
// It is apart from the colour theme: the HUD keeps today's dark panels (D129). No attribute is today's look. ?art=lantern or
// ?art=current wins for this page and is not saved; the Dev menu's switch (the lanternArt setting) takes over when used.
let urlArt = null;
{ const a = urlParam('art'); if (a === 'lantern' || a === 'current') urlArt = a; }
/** The art in play: the demo build plays its build default; else ?art=, the Dev menu's pick, the old switch, the build default. */
function artNow() { return DEMO_BUILD ? ART_DEFAULT : urlArt || state.artPick || (state.lanternArt ? 'lantern' : ART_DEFAULT); }
function applyArt() {
  // A6: a build made with --art lantern plays Lantern by default (build-flags.js ART_DEFAULT); the demo build reads only that
  const art = artNow();
  try { if (art === 'lantern') document.documentElement.dataset.art = art; else delete document.documentElement.dataset.art; } catch { /* no document (Node) */ }
}
applyArt();

export const settings = {
  get(k) { return state[k]; },
  all() { return { ...state }; },
  set(k, v) {
    state[k] = v;
    if (k === 'lanternTheme') { urlTheme = null; applyTheme(); }
    if (k === 'lanternArt') { urlArt = null; applyArt(); }
    if (k === 'artPick') { state.lanternArt = false; urlArt = null; applyArt(); } // A6b: the pick replaces the old switch
    if (k === 'speedrun') {
      if (v) Object.assign(state, { speed: 0, skipTravel: true, autoDelay: 60 });
      else Object.assign(state, { speed: 1, skipTravel: false, autoDelay: DEFAULTS.autoDelay });
    }
    // demo blind round 2 R2-5: a speed other than Instant chosen while Speedrun mode is on ends the mode (its preset kept the speed at Instant)
    let runOff = false;
    if (k === 'speed' && v !== 0 && state.speedrun) { Object.assign(state, { speedrun: false, skipTravel: false, autoDelay: DEFAULTS.autoDelay }); runOff = true; }
    try { store.set(KEY, JSON.stringify(state)); } catch { /* ignore */ }
    ev.emit('change', k, v);
    if (runOff) ev.emit('change', 'speedrun', false);
  },
  /** Every setting back to its default for this page, nothing stored (the demo's Start over, demo.md 2.4: its keys are cleared). */
  resetAll() {
    for (const k of Object.keys(state)) delete state[k];
    Object.assign(state, DEFAULTS);
    applyTheme(); applyArt();
    for (const k of Object.keys(DEFAULTS)) ev.emit('change', k, state[k]);
  },
  on: ev.on,
  /** The colour theme on screen: 'lantern' or 'current'. */
  get theme() { return DEMO_BUILD ? 'current' : urlTheme || (state.lanternTheme ? 'lantern' : 'current'); },
  /** The art style on screen: 'lantern' (the proof slice) or 'current'. */
  get art() { return artNow(); },
  /** A6b: the build's own default art (build-flags.js ART_DEFAULT), the Dev menu's "Build default". */
  get artDefault() { return ART_DEFAULT; },
  /** Scale a duration in ms by the animation speed (0 = instant). */
  dur(ms) { const sp = this.speedNow; return sp === 0 ? 0 : ms / sp; },
  get instant() { return this.speedNow === 0; },
  /**
   * The speed the game plays at now: the setting, or 1x while a hold is on (demo blind round 2 R2-4: the Bell's fight in
   * the Dimming plays at normal speed). The setting itself (get('speed'), the Speed button, Settings) is not changed.
   */
  get speedNow() { return held ? 1 : state.speed; },
  /** Hold the speed at 1x (on) or release it; emits 'hold'. */
  holdSpeed(on) { if (held === !!on) return; held = !!on; ev.emit('change', 'hold', held); },
  get held() { return held; },
  /** Reduce motion: the player's choice, or the system's prefers-reduced-motion until the player chooses. */
  get reduceMotion() {
    if (state.reduceMotion != null) return !!state.reduceMotion;
    try { return !!(globalThis.matchMedia && globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch { return false; }
  },
};
