// Plays the events of one engine step as animation, then hands the new view to the HUD.
// The DoT preview (view `dot`, engine-api.md 6.1) is the next decision's: the views shown while a round plays carry none.
// Heat (docs/specs/expedition.md H.3): XP and gold lines name the extra from heat (the events' `heat`), loot that heat
// raised one rarity says so; expedition moves (MOVE, TAKE_ROAD, RING_BELL) travel like map choices and Travel on.
// Combat v2 (docs/specs/combat-v2.md 10.6): cancelled and replaced track entries, off-balance windows, traps, Signals and
// Bolster shields are logged; tracks, roles and windows on screen change at the round's start like the intents.
// Combat v2.1 (combat-v2.md 10.9): a wind-up answered or landed gets its moment (a float, a burst and a log line in a beat
// of the round's timeline); its stack badge appears with its own status event; a Disrupt names the wind-up it stops.
// M2b v13 (docs/specs/changes-m2b-v13.md "UI needs" 5): a Deathblow answered or landed floats "Deathblow answered: staggered"
// or "Deathblow landed: empowered" (and "Maimed: healing −50 %" on the hero), its log line says the same; a heal that
// MAIMED cut floats "Healing halved". QA 2026-11-12: these two go to the headline lane (scene.headline), clear of the rest.
// Combat rounds play as beats from src/ui/combat-feel.js (owner feedback 2026-11-10): each action winds up, its hits land
// with a hit-stop, recoil, a weighted number and screen shake, and enemies' telegraphed blows get a readable pause.
// Skipping: Space or a click in a round skips to the end of the hit on screen (the next hit plays normally); any other
// step, or Instant speed, finishes at once. Waits go through skip tokens.
// Sound (docs/specs/audio.md, D127): each event goes to ctx.audio.event at its moment (audio.js maps it to cues); a zone
// arrival rings its bell pair with the banner.
// D150 (owner 2026-11-14, text pass): "Deathblow stopped" and "Wind-up stopped" (floats and log lines), the end boss
// and the Ember of Return by their names ("Oruvath", "You return to the fight"); a quest's, story's or contract's XP
// floats not with the fight's (its window shows it), so the fight's floats add up to the spoils' experience.
import { wait, SkipToken, fmtNum, deepClone, lv, econShown } from './util.js'; // lv: Legacy's hero scale (identity off)
import { settings } from './settings.js';
import { linkedText, dangerBanner, replaceLine, stoppedLine, CONTROL_WORD as CONTROL_LOG, HEAT_WORDS, freeActionText, trainerWaiting, econLine, goldLogLine, sellLogLine, chimeLog, lessonLog, rescueKeptLine } from './ui-text.js';
import { capLevelText, fill, DEMO_TEXT, shortName } from './demo.js';
import { timeline, roundPace, hitShare, STATUS_LABEL } from './combat-feel.js';
import { CAST, token as themeToken } from './theme.js'; // not `token`: play() has its own SkipToken of that name
import { fillLine, rescueLeftLine } from './onboarding.js';
import { arrivalLine } from './heat.js'; // D163: the toll carry-over on arrival (draft)
// art overhaul A5 (Lantern only, draft): the look of each spell, blow and reward moment (fx-lantern.js); with the art switch
// off every call below takes today's path
import * as FXL from './fx-lantern.js';

const SCHOOL_PROJ = { fire: 'fire', frost: 'frost', arcane: 'arcane', shadow: 'shadow', nature: 'nature' };
const SCHOOL_GLOW = CAST; // theme.js: the --fx-cast-* tokens (frost: --school-frost-text)
const ref = (r) => (r.side === 'player' ? 'player' : r.side === 'pet' ? 'pet' : r.side === 'enemy' ? `enemy:${r.idx}` : null);

/** Combat v2.1: an enemy's wind-up stacks (rules 7.12), shown when their own status event plays. */
const WINDUP_STACK_IDS = new Set(['EMPOWERED', 'STAGGERED']);
/** The log line of experience gained: "You gain 274 experience (60 rested bonus)." */
const xpLine = (amount, rested, heat) => `You gain ${fmtNum(amount)} experience${rested ? ` (${fmtNum(rested)} rested bonus)` : ''}${heat ? ` (+${fmtNum(heat)} from the Furnace)` : ''}.`;
const OWN_WINDOW_XP = new Set(['quest', 'story', 'contract']); // XP shown on its own reward window (D150 section 7)
// Moments with their own place in the pacing model (rules 3: level-up, fight overhead, boss): outside the round budget.
const M = { levelUp: 1200, victory: 500, playerDeath: 900, resurrect: 1200, bossPhase: 1400 };
// Round budget: the planned beats are fitted into PLAN_SHARE of the round cap (combat-feel.js roundPace); once
// DEADLINE_SHARE of it has passed since the input, the rest of the round plays at once.
const PLAN_SHARE = 0.9;
const DEADLINE_SHARE = 0.96;
/** Demo blind round 2 R2-4: ms the fight's last moment stays on screen before the fallen screen, at any speed (skippable). */
const LAST_MOMENT_MS = 1200;

/** Sum of the round's waits in ms at 1x, as play() spends them (moments excluded). */
export function planMs(events, prev, spells, scale = 1) { return timeline(events, prev, spells, scale).total; }
/** A step that plays a combat round: a fight was on before it and the engine resolved a round or an action. */
const isRound = (prev, events) => !!(prev && prev.combat && !prev.combat.over && events.some((e) => e.t === 'round' || e.t === 'action'));

/** Zone banner sub-line: the level band, and the zone danger line where the zone's enemies take zone danger (z.danger, M2 v3). */
function zoneLine(z, rules) {
  const d = dangerBanner(rules, z);
  return `Levels ${lv(z.band[0])}–${lv(z.band[1])}${d ? ` · ${d}` : ''}`;
}
/** The death screen's second line: a Second Breath held at a death in the end-boss fight stays unused (rules 9, M2 v3). */
function deathLine(next) {
  const held = next.player && next.player.resurrectHeld ? next.player.resurrectHeld.meta : 0;
  const atBoss = next.summary && next.summary.death && next.summary.death.node === 'boss';
  return atBoss && held > 0 ? 'Second Breath does not work in the final fight. Your journey ends here.' : 'No resurrection remains. Your journey ends here.';
}

/** View shown while events play: next view, with unit values rolled back to the previous view. */
export function makeInterim(prev, next) {
  if (!prev || !next) return next;
  const v = deepClone(next);
  v.loot = prev.loot ? deepClone(prev.loot) : null;
  v.summary = prev.summary;
  v.phase = prev.phase === 'SUMMARY' ? next.phase : prev.phase;
  if (prev.node) v.node = deepClone(prev.node);
  if (prev.player && v.player) {
    const pp = prev.player;
    // the DoT preview (dot) is the next decision's: none while the round plays (its HP numbers are the previous view's)
    Object.assign(v.player, { hp: pp.hp, maxHp: pp.maxHp, cp: pp.cp, statuses: deepClone(pp.statuses), level: pp.level, xp: pp.xp, xpToNext: pp.xpToNext, rested: pp.rested, gold: pp.gold, dot: null });
    // resurrect charges change when the 'resurrect' event plays
    if (pp.resurrect) Object.assign(v.player, { resurrect: deepClone(pp.resurrect), resurrectHeld: deepClone(pp.resurrectHeld), resurrectBoss: deepClone(pp.resurrectBoss) });
    v.player.res = { ...v.player.res, cur: pp.res.cur, max: pp.res.max };
    if (pp.pet && v.player.pet) Object.assign(v.player.pet, { hp: pp.pet.hp, maxHp: pp.pet.maxHp, alive: pp.pet.alive, statuses: deepClone(pp.pet.statuses), dot: null });
  }
  if (prev.combat) {
    if (!v.combat) { v.combat = deepClone(prev.combat); for (const e of v.combat.enemies) e.dot = null; }
    else {
      v.combat.round = prev.combat.round;
      v.combat.over = prev.combat.over;
      v.combat.cooldowns = { ...prev.combat.cooldowns };
      for (const e of v.combat.enemies) {
        const pe = prev.combat.enemies.find((x) => x.idx === e.idx && x.uid === e.uid);
        // combat v2: the track, role and off-balance window change with the round (refreshed at its 'round' event)
        if (pe) Object.assign(e, { hp: pe.hp, alive: pe.alive, statuses: deepClone(pe.statuses), intent: deepClone(pe.intent), track: deepClone(pe.track), role: deepClone(pe.role), offBalance: deepClone(pe.offBalance), dot: null });
        else e.hidden = true;
      }
    }
  }
  return v;
}

/** The rescue banner's line (content guide.rescueLine, {rescueTolls} from the event / C.ONB_RESCUE_TOLLS). */
function rescueLine(ctx, n) {
  const t = ctx.data.tutorial;
  const raw = t && t.table.guide && t.table.guide.rescueLine ? t.table.guide.rescueLine : 'The Bellwrights ring you back to safety ({rescueTolls} tolls).';
  return raw.replace('{rescueTolls}', String(n ?? (t ? t.num.rescueTolls : 2)));
}

export class Director {
  constructor(ctx) { this.ctx = ctx; this.token = null; this.beat = null; this.beatNo = 0; this.round = null; }
  get playing() { return !!this.token; }
  /** A combat round is playing: a click skips one hit at a time. */
  get inRound() { return !!(this.token && this.round); }
  /** Finish the whole step at once. */
  skip() { if (this.token && !this.token.skipped) { this.token.skip(); if (this.beat) this.beat.skip(); this.ctx.scene.finishAll(); } }
  /** Skip to the end of the hit on screen (in a round); any other step finishes at once. Returns the beat skipped, or null. */
  skipHit() {
    if (!this.inRound) { this.skip(); return null; }
    if (!this.beat || this.beat.skipped) return null;
    this.beat.skip(); this.ctx.scene.landFlights();
    return this.beatNo;
  }

  /**
   * Play one step. opts.t0: when the input was taken (before the engine step), the start of the round's time budget.
   * Round time budget (rules 3, M2 v2): at the default speed a combat round is on screen for at most PACE_ROUND_ANIM_S
   * (data.rules.roundAnimMs). Its waits are compressed by one factor (tempo) to fit, and once the budget is spent the
   * rest of the round plays at once. 2x and 4x divide the round's time again; Instant has no waits.
   */
  async play(prev, next, events, action, opts = {}) {
    const ctx = this.ctx; const scene = ctx.scene; const hud = ctx.hud;
    const token = (this.token = new SkipToken());
    const round = isRound(prev, events);
    const pace = roundPace(ctx.data.rules);
    const budget = round ? pace.capMs : 0; // ms at 1x
    const speed = settings.instant ? 0 : settings.speedNow || 1;
    const tl = timeline(events, prev, ctx.data.spells, pace.scale);
    const plan = budget ? tl.total : 0;
    const tempo = budget ? Math.max(1, plan / (budget * PLAN_SHARE)) : 1;
    const t0 = opts.t0 ?? performance.now(); let momentMs = 0;
    // beats: a click skips the current one (see skipHit); a new one starts with each action, the round's ticks and its end
    const newBeat = () => { this.beat = new SkipToken(); this.beatNo += 1; if (token.skipped) this.beat.skip(); return this.beat; };
    newBeat();
    // ms left of the round's budget (Infinity without one); no wait or flight runs past it
    const left = () => (budget && speed ? (budget * DEADLINE_SHARE) / speed - (performance.now() - t0 - momentMs) : Infinity);
    const D = (ms) => settings.dur(ms) / tempo; // a wait or an animation of this step, at this step's tempo
    // Waits run on the step's own clock: each ends at its planned time (due), so a late timer or a slow frame does not
    // push the rest of the step back. After a skipped hit or a moment the clock restarts from now.
    let due = performance.now(); let reanchor = false;
    const until = (ms) => { const now = performance.now(); if (reanchor || due < now - 250) { due = now; reanchor = false; } due += D(ms); return Math.min(due - now, left()); };
    const W = (ms) => { if (this.beat.skipped) { reanchor = true; return Promise.resolve(); } const d = until(ms); return d <= 0 ? Promise.resolve() : wait(d, this.beat); };
    // a moment (level-up, victory, death, resurrect, boss phase) keeps its own length and does not use up the budget
    const WM = async (ms) => { const a = performance.now(); await wait(settings.dur(ms), this.beat); momentMs += performance.now() - a; reanchor = true; };
    // bolt: one projectile; several targets (AoE) fly together, the last landing after ms (each list entry: [to, share of ms])
    const bolt = (from, to, kind, ms, o) => {
      if (this.beat.skipped) { reanchor = true; return Promise.resolve(); }
      const d = until(ms); if (d <= 0) return Promise.resolve();
      return Array.isArray(to) ? Promise.all(to.map(([id, k]) => scene.projectile(from, id, kind, d * k, o))) : scene.projectile(from, to, kind, d, o);
    };
    const live = () => !this.beat.skipped && !settings.instant && left() > 0; // effects that only make sense while the beat plays
    // A5: the Lantern art style is on (its effects, colours and moments); its effects play only while live()
    const L = FXL.lanternFx(); const LF = FXL.FLOAT; const cls = prev && prev.player ? prev.player.classId : next && next.player ? next.player.classId : null;
    this.lootNo = 0;
    this.round = budget ? { budget, avg: pace.avgMs, speed, plan, tempo, t0 } : null;
    const fast = () => token.skipped || this.beat.skipped || settings.instant;
    const shown = makeInterim(prev, next);
    ctx.setShown(shown);
    const p = () => shown.player;
    const enemy = (idx) => shown.combat && shown.combat.enemies.find((e) => e.idx === idx);
    const name = (r) => (r.side === 'player' ? 'you' : r.side === 'pet' ? (p().pet ? p().pet.name : 'your pet') : (enemy(r.idx) || {}).name || 'enemy');
    const unit = (r) => (r.side === 'player' ? p() : r.side === 'pet' ? p().pet : enemy(r.idx));
    const push = () => ctx.setShown(shown);
    ctx.ui.overlay = false;

    try {
      // ------------------------------------------------ transitions driven by the action
      const t = action.type;
      if (t === 'SELECT_CLASS' || t === 'SELECT_PET') { ctx.syncScene(next); scene.act('player', 'cheer', D(900)); }
      if (t === 'START_RUN' || t === 'SET_OUT') {
        // the hub panel shows at once; the world fades in behind it. A run with the start camp (expedition.md 2) opens
        // the camp first (no zone yet); SET_OUT leaves it for zone 1's hub. A5 (Lantern): the start camp opens from its fire
        // (an iris), setting out washes across to the zone (the camp-to-map transition)
        if (!L) scene.screenFlash(themeToken('--shade'), 1, 1.1);
        ctx.syncScene(next, { instant: true });
        if (L) scene.transition(t === 'SET_OUT' ? 'wash' : 'iris', { x: scene.W * 0.25, y: scene.H * 0.62, life: t === 'SET_OUT' ? 1.1 : 1.0 });
        Object.assign(shown, next); push();
        hud.clearLog();
        if (next.zone) {
          ctx.ui.banner(next.zone.name, zoneLine(next.zone, ctx.data.rules), 'zone', 2400);
          hud.log(hubWelcome(next, ctx.data), 'lg-sys');
        }
      }
      // an expedition move into a node (MOVE, rules 1.9) travels like a map choice; a Road or the Bell like Travel on
      if ((t === 'CHOOSE_NODE' || t === 'MOVE') && next.phase === 'NODE') await this.travel(prev, next, token);
      if (t === 'TRAVEL_ON' || ((t === 'TAKE_ROAD' || t === 'RING_BELL') && prev.zone && next.zone && prev.zone.idx !== next.zone.idx)) await this.zoneTravel(prev, next, token);
      // newcomer check 2026-11-15 (s0013: about 1.5 s of empty screen while the hero walked out of the hub): the zone map
      // shows at once, with its window's own short fade-in
      if (t === 'LEAVE_HUB') { Object.assign(shown, deepClone(next)); push(); if (L) scene.transition('wash', { life: 0.8 }); } // A5: the hub to the chart
      if (t === 'FIGHT_BOSS') await this.bossIntro(next, token);
      // R5-2b C (draft): a Road or the Bell that starts the demo's finale: its fight's scene and banner, as a dungeon boss's
      if ((t === 'TAKE_ROAD' || t === 'RING_BELL') && next.combat && next.combat.kind === 'finale' && !(prev && prev.combat)) {
        ctx.ui.overlay = true; shown.phase = next.phase; shown.node = deepClone(next.node); shown.combat = deepClone(next.combat); push();
        ctx.syncScene(shown, { enter: true });
        ctx.ui.banner(DEMO_TEXT.finaleBanner, next.combat.title, 'phase', 1800);
        await W(750);
        ctx.ui.overlay = false;
      }
      if ((t === 'ACCEPT' || t === 'GRIND_SET_WAVES' || t === 'CONTINUE' || t === 'CAMP_GRIND') && next.combat) {
        ctx.ui.overlay = true; shown.phase = next.phase; shown.node = deepClone(next.node); shown.combat = deepClone(next.combat); push();
        ctx.syncScene(shown, { enter: true });
        // A5 (Lantern): the map (or a node) to the fight, an ink iris closing on the enemies' side and opening on the fight
        if (L && t !== 'CONTINUE') scene.transition('iris', { x: scene.W * 0.66, y: scene.groundY - 90 * scene.u, life: 0.8 });
        if (next.combat.kind === 'elite' || next.combat.kind === 'rare' || next.combat.kind === 'dboss') ctx.ui.banner(next.combat.kind === 'dboss' ? 'Dungeon boss' : next.combat.kind === 'rare' ? 'Rare elite' : 'Elite', next.combat.title, 'phase', 1600);
        await W(750);
        ctx.ui.overlay = false;
      }

      // ------------------------------------------------ events
      let lastDamageTarget = null; let hitCtx = null; let inTicks = false;
      // Economy v2 (legacy.md 4.7 E6.4): the hero's level-ups of this step make one banner, played after the step's events
      // (out of a fight at once; in a fight after the victory, before the loot window), with its cue at that moment
      const heroLv = econShown(); const lvQ = [];
      for (let i = 0; i < events.length; i++) {
        const e = events[i]; const tm = tl.beats[i] || { wait: 0 };
        this.cursor = e; // test hook: the event on screen
        // a new beat (what a click skips) starts with each action, with the first of the round's ticks and with its end
        const tick = e.t === 'damage' && e.tick;
        if (round && i > 0 && (e.t === 'action' || e.t === 'round' || (tick && !inTicks))) newBeat();
        inTicks = tick || (inTicks && e.t !== 'action' && e.t !== 'round');
        // sound (audio.js): the event's cues at its moment; a skipped or Instant step plays only its top cue
        if (ctx.audio && !(heroLv && e.t === 'levelUp' && e.heroLevel != null)) ctx.audio.event(e, { power: tm.power, heavy: !!(hitCtx && hitCtx.heavy), rank: e.dst && e.dst.side === 'enemy' ? (enemy(e.dst.idx) || {}).rank : null, beat: this.beatNo, fast: token.skipped || settings.instant });
        switch (e.t) {
          case 'fightStart': hud.log(`Combat: ${e.enemies.join(', ')}.`, 'lg-sys'); break;
          case 'action': {
            if (this.striker) { this.striker.teleSpent = true; this.striker = null; }
            const src = ref(e.src); const dst = e.dst ? ref(e.dst) : null;
            if (e.resAfter != null && e.src.side === 'player') { p().res.cur = e.resAfter; push(); }
            if (e.src.side === 'player') {
              hitCtx = { side: 'player', school: e.school };
              if (e.kind === 'pass') { scene.float('player', 'Pass', { color: '#cfc6b0', size: 16, small: true }); await W(tm.wait); break; }
              if (e.kind === 'item') {
                scene.act('player', 'item', D(tm.act || 420)); hud.log(`You use ${e.name}.`, 'lg-you');
                // M2b v6 (rules 7.5): Packed Satchel's free potion costs no turn; the player acts again this round. M2b v8: at the
                // event's strength (mult, FREE_POTION_MULT): "Free action, half strength (Packed Satchel)."; the heal line is the engine's
                if (e.free) { scene.float('player', 'Free action', { color: themeToken('--accent-pale'), size: 16, small: true }); hud.log(`${freeActionText(e.mult)}.`, 'lg-sys'); }
                await W(tm.wait); break;
              }
              // combat v2: the engage round's opening (an engage option, or a bar spell cast free by Pre-cast); combat v2.1: a
              // Disrupt on a dungeon boss says the wind-up its trap will stop (engine-api.md 5: "Disrupt: <boss> will miss <wind-up>")
              if (e.kind === 'engage' && e.disrupt) hud.log(`Disrupt (${e.name}): ${cap(name(e.target))} will miss ${e.disrupt.name || 'its wind-up'}${e.disrupt.round ? ` in round ${e.disrupt.round}` : ''}.`, 'lg-you');
              else if (e.kind === 'engage') hud.log(`You open with ${e.name}${e.target ? ` on ${name(e.target)}` : ''}.`, 'lg-you');
              if (e.engage === 'precast') hud.log(`Pre-cast: ${e.name}, no mana.`, 'lg-you');
              const glow = SCHOOL_GLOW[e.school] || CAST.phys;
              // A5 (Lantern): the action's look (fx-lantern.js SPELL_FX), kept for its hits (hitCtx)
              const fx = L ? FXL.playerFx(e, cls) : null;
              if (fx) Object.assign(hitCtx, { fx: fx.hit, n: fx.n, size: fx.size });
              if (tm.style === 'self') {
                scene.act('player', 'cast', D(tm.act), { contact: tm.windup / tm.act });
                if (fx && live() && e.kind !== 'item') scene.charge('player', glow, D(tm.windup), 0.3, { school: fx.self === 'smoke' || fx.self === 'shadow' ? 'shadow' : fx.self === 'trap' || fx.self === 'pet' ? 'gold' : e.school });
                await W(tm.windup);
                const onPet = e.dst && e.dst.side === 'pet';
                // an area spell names no target (Rime Burst): its frost wave and the ice under each enemy (fx-lantern.js areaCast)
                if (fx) { if (live()) { if (fx.area) FXL.areaCast(scene, e, fx, D(240)); else FXL.selfCast(scene, e, fx, onPet); } }
                else scene.aura(onPet ? 'pet' : 'player', e.tags && e.tags.includes('defensive') ? '#9fc4ff' : themeToken('--accent-pale'));
                await W(tm.aura);
              } else if (tm.style === 'melee') {
                { const hero = scene.actors.get('player'); const ta = dst ? scene.anchor(dst) : null; const pa = scene.anchor('player'); if (hero) hero.lungeDist = Math.max(60, ta && pa ? ta.x - pa.x - 70 * scene.u : 120); }
                if (fx && fx.smoke && live()) FXL.stealthPuff(scene, 'player'); // a strike from stealth leaves a puff where the Rogue stood
                scene.act('player', 'melee', D(tm.act), { contact: tm.windup / tm.act });
                await W(tm.windup);
              } else if (tm.style === 'shoot') {
                scene.act('player', 'shoot', D(tm.act), { contact: tm.windup / tm.act });
                if (fx) { if (live()) scene.charge('player', '#ffd27a', D(tm.windup), Math.max(0.2, tm.w * 0.6), { look: 'bow' }); }
                else if (tm.w > 0.45 && live()) scene.charge('player', '#ffd27a', D(tm.windup), tm.w * 0.6);
                await W(tm.windup);
                if (fx && (fx.sigil || fx.trap || fx.heal)) { if (live()) FXL.areaCast(scene, e, fx, 0); } // Mark Prey, Snare Trap, Mend Companion: no arrow
                else if (dst) await this.projectiles(e, src, bolt, tm, 'arrow', fx);
              } else {
                scene.act('player', 'cast', D(tm.act), { contact: tm.windup / tm.act });
                if (live()) scene.charge('player', glow, D(tm.windup), tm.w, fx ? { school: e.school === 'phys' ? 'arcane' : e.school } : undefined);
                await W(tm.windup);
                if (fx && (fx.area || fx.sigil)) { if (live()) { const ms = FXL.areaCast(scene, e, fx, D(tm.travel || 0)); if (ms) await W(tm.travel || 0); } }
                else if (dst) await this.projectiles(e, src, bolt, tm, undefined, fx);
              }
            } else if (e.src.side === 'pet') {
              hitCtx = { side: 'pet' };
              if (L) hitCtx.fx = FXL.petHit(scene); // A5: the pet's bite, gore, rake or talon
              scene.act('pet', 'melee', D(tm.act), { contact: tm.windup / tm.act }); await W(tm.windup);
            } else if (e.src.side === 'enemy') {
              const en = enemy(e.src.idx); const actor = scene.actors.get(src);
              hitCtx = { side: 'enemy', heavy: !!e.heavy };
              // A5 (Lantern): the blow by the enemy's figure; a Deathblow (its telegraph says so) lands with its slam
              if (L) Object.assign(hitCtx, { fx: FXL.enemyHit(scene, src, !!e.heavy), src, deathblow: !!(actor && actor.tele && actor.tele.deathblow && !actor.teleSpent) });
              // A5 (Lantern): Gulmar the Lampdrinker (the demo's finale) drinks the lamps before his Deathblow and rolls the Black
              // Undertow through the hero and the pet (fx-lantern.js); his adds are the Mudlings (the summon below)
              const gul = L && FXL.isGulmar(scene, src); const under = gul && /undertow/i.test(e.name || '');
              if (under) { hitCtx.fx = 'splash'; if (live()) FXL.undertow(scene, src, D(tm.windup) + D(tm.travel || 0)); }
              if (gul && hitCtx.deathblow && live()) FXL.drinkLamps(scene, src, D(tm.windup));
              this.striker = actor || null; // its telegraph stays up through the wind-up and goes at contact
              const glow = e.heavy && tm.style !== 'cast' ? '#ff4a2a' : SCHOOL_GLOW[e.school] || CAST.magic;
              if (tm.style === 'melee') {
                const kind = e.heavy && actor && actor.kind === 'humanoid' ? 'smash' : 'melee';
                scene.act(src, kind, D(tm.act), { contact: tm.windup / tm.act, from: actor && actor.tele ? 0.26 : 0, heavy: !!e.heavy });
                if (e.heavy) hud.log(`${en ? en.name : 'Enemy'} winds up ${e.name}!`, 'lg-warn');
                if (L && hitCtx.deathblow && live() && dst) FXL.slamWindup(scene, src, dst, D(tm.windup), true); // A5: its wedge over the target
                await W(tm.windup);
              } else {
                scene.act(src, 'cast', D(tm.act), { contact: tm.windup / tm.act, from: actor && actor.tele ? 0.42 : 0, heavy: !!e.heavy });
                hud.log(`${en ? en.name : 'Enemy'} uses ${e.name}.`, 'lg-warn');
                const look = L ? FXL.enemyBolt(scene, src, e.school) : null; // A5: blight, fen water, a candle's flame
                // A5: a physical wind-up played as a cast (a heavy blow: wind-ups can be interrupted) sends no bolt in Lantern: a
                // wave runs along the ground to its target (a Deathblow's in madder, its wedge over the target falling as it comes)
                const slamWave = L && tm.style === 'cast' && e.heavy && (e.school || 'phys') === 'phys';
                if (L && tm.style === 'cast' && !under) hitCtx.fx = slamWave ? 'heavy' : FXL.BOLT_HIT[look] || 'smoke';
                if (slamWave && live() && dst) FXL.slamWindup(scene, src, dst, D(tm.windup) + D(tm.travel || 0), hitCtx.deathblow);
                if (live() && !slamWave && !under) scene.charge(src, tm.style === 'support' ? '#9fe0b0' : glow, D(tm.windup), e.heavy || tm.style === 'boss' ? 0.8 : 0.4, L ? { school: tm.style === 'support' ? 'heal' : FXL.BOLT_SCHOOL[look] || 'arcane' } : undefined);
                await W(tm.windup);
                if (slamWave || under) { if (dst && dst !== src) { if (live() && !under) FXL.slamWave(scene, src, dst, D(tm.travel || 0), hitCtx.deathblow); await W(tm.travel || 0); } }
                else if (tm.style === 'cast' && dst && dst !== src) await bolt(src, dst, SCHOOL_PROJ[e.school] || 'shadow', tm.travel, { weight: e.heavy ? 0.8 : 0.35, ...(L ? { look } : {}) });
                if (tm.style === 'support') scene.aura(src, L ? themeToken('--lg-school-heal') : '#9fe0b0');
              }
            }
            break;
          }
          case 'damage': {
            const dst = ref(e.dst); const u = unit(e.dst);
            if (this.striker && e.src.side === 'enemy') { this.striker.teleSpent = true; this.striker = null; }
            if (u && e.hpAfter != null) { u.hp = e.hpAfter; if (e.dst.side === 'pet' && e.hpAfter <= 0) u.alive = false; }
            push();
            const toPlayerSide = e.dst.side === 'player' || e.dst.side === 'pet';
            if (dst) {
              if (e.immune) scene.float(dst, 'Immune', { color: L ? LF.ward() : '#cfe4ff', size: 18, small: true });
              else if (e.miss) { scene.float(dst, e.dodge ? 'Dodge' : 'Miss', { color: L ? LF.miss() : '#c8c0b0', size: 20, small: true, miss: true }); scene.act(dst, 'hit', D(200)); }
              else {
                // A5 (Lantern): numbers in their paint with an ink edge; taken in burnt orange (red is danger's alone, D120)
                const col = L ? (toPlayerSide ? LF.taken() : e.tick ? LF.tick(e.school) : e.src.side === 'pet' ? LF.pet() : LF.dealt(e.school))
                  : toPlayerSide ? '#ff5a4a' : e.tick ? { fire: '#ffb05a', nature: '#a8f070', phys: '#ff9a8a', shadow: '#c8a0ff' }[e.school] || '#ffe0c0' : e.src.side === 'pet' ? '#f0e0c0' : { fire: '#ffb05a', frost: '#a8e4ff', arcane: '#e0b8ff', shadow: '#c8a0ff', nature: '#b0f080' }[e.school] || '#ffffff';
                const txt = (toPlayerSide ? '-' : '') + fmtNum(e.amount) + (e.crit ? '!' : '');
                if (e.tick) {
                  scene.float(dst, txt, { color: col, size: 18, small: true });
                  scene.hitFlash(dst, 0, 0.45);
                } else {
                  // contact: hit-stop, flash and sparks at the side facing the attacker, recoil, the number, shake by share of health
                  const power = tm.power ?? 0.3; const dir = toPlayerSide ? -1 : 1; const share = hitShare(e);
                  const stop = live() ? D(tm.stop || 0) : 0;
                  const hc = hitCtx || {};
                  const db = L && hc.deathblow && toPlayerSide && !hc.released; // A5: the Deathblow's first hit is its release
                  scene.hitStop(db && live() ? stop + D(90) : stop);
                  if (!L) scene.impact(dst, e.school, { crit: e.crit, power, dir, hold: stop / 1000 });
                  else if (live()) scene.impact(dst, e.school, { crit: e.crit, power: db ? 1 : power, dir, hold: stop / 1000, fx: hc.fx, n: hc.n, size: hc.size });
                  if (db && live()) { hc.released = true; scene.deathblowRelease(hc.src, dst); }
                  scene.knock(dst, dir, power, D((tm.stop || 0) + (tm.settle || 200)));
                  const actor = scene.actors.get(dst); if (actor && !actor.act) scene.act(dst, 'hit', D(260));
                  scene.float(dst, txt, { color: col, size: e.crit ? 33 : 25, crit: e.crit, weight: power, ...(L ? { burst: toPlayerSide ? LF.taken() : themeToken('--lg-lantern'), critCol: toPlayerSide ? themeToken('--lg-paper') : themeToken('--lg-paper') } : {}) });
                  scene.shakeHit(share, toPlayerSide, e.crit);
                  if (e.dst.side === 'player' && share > 0.18) { if (!L) scene.screenFlash('#ff2a1a', Math.min(0.32, 0.12 + share * 0.5), 0.45); else if (!db && live()) scene.transition('pulse', { x: scene.W * 0.3, y: scene.H * 0.55, life: 0.45 }); }
                }
                if (e.absorbed) {
                  scene.float(dst, `(${fmtNum(e.absorbed)} absorbed)`, { color: L ? LF.ward() : '#9fc4ff', size: 14, dy: 24 * scene.u, small: true, under: true });
                  if (L && live()) { const an = scene.anchor(dst); if (an) scene.addFx({ kind: 'ring', x: an.x, y: an.cy - 8 * scene.u, r0: an.w * 0.6, r1: an.w * 1.25, w: 3 * scene.u, col: themeToken('--lg-school-arcane'), flat: false, life: 0.4 }); } // the ward takes it: a ripple
                }
              }
            }
            hud.log(logDamage(e, name), e.miss ? 'lg-miss' : e.dst.side === 'player' ? 'lg-taken' : e.crit ? 'lg-crit' : 'lg-hit');
            lastDamageTarget = dst;
            await W(tm.wait);
            break;
          }
          case 'heal': {
            const u = unit(e.dst); if (u) { u.hp = e.hpAfter; if (e.dst.side === 'pet') u.alive = true; } push();
            const dst = ref(e.dst);
            if (e.dst.side === 'pet' && e.name === 'Revive') scene.revive('pet');
            // A5 (Lantern): leaves and paper pluses (a column for Mend Companion); the number in spring green
            if (!L) scene.heal(dst); else if (live()) scene.heal(dst, { big: e.name === 'Mend Companion' || e.name === 'Revive' });
            scene.float(dst, `+${fmtNum(e.amount)}`, { color: L ? LF.heal() : '#7dff8a', size: 22 });
            if (e.maimed) scene.float(dst, 'Healing halved', { color: L ? LF.taken() : '#ff8a8a', size: 17, small: true }); // M2b v13: a heal cut by MAIMED (engine-api.md 5)
            hud.log(e.dst.side === 'enemy' ? `${name(e.dst)} is healed for ${fmtNum(e.amount)} (${e.name}).` : `${e.name} heals ${e.dst.side === 'player' ? 'you' : name(e.dst)} for ${fmtNum(e.amount)}.`, e.dst.side === 'enemy' ? 'lg-warn' : 'lg-heal');
            await W(tm.wait);
            break;
          }
          case 'status': {
            const u = unit(e.dst); const nu = statusSource(next, e.dst);
            // combat v2: the off-balance marker follows the statuses (OFF_BALANCE, or FROZEN which counts as it); combat v2.1:
            // a wind-up stack changes only at its own status event, so another status earlier in the round does not show it
            if (u && nu) { u.statuses = withStacks(u.statuses, nu.statuses, e.id); if (e.dst.side === 'enemy') u.offBalance = deepClone(nu.offBalance); push(); }
            const dst = ref(e.dst);
            const label = e.id === 'BRAND' ? `Brand ×${e.stacks || 1}` : STATUS_LABEL[e.id];
            if (e.op === 'add' && label) scene.float(dst, label, { color: ['BRAND', 'CURSED', 'ENRAGED'].includes(e.id) ? (L ? LF.warn() : '#ff9a8a') : themeToken('--accent-pale'), size: 17, dy: -16 * scene.u, small: true });
            // A5 (Lantern): each status's onset (the ward forms, smoke rises, frost, a trap's sigil); the lasting mark is the scene's
            if (L) { if (e.op === 'add' && live()) FXL.statusOnset(scene, dst, e.id); }
            else {
              if (e.op === 'add' && e.id === 'WARD') scene.aura(dst, '#9fc4ff');
              if (e.op === 'add' && e.id === 'STEALTH') scene.aura(dst, '#7a6aa0');
            }
            if (e.op === 'add' && label) await W(tm.wait);
            break;
          }
          case 'interrupt': scene.float(ref(e.dst), 'Interrupted!', { color: L ? LF.arcane() : '#d0b0ff', size: 24, crit: true }); if (!L || live()) scene.impact(ref(e.dst), 'arcane', L ? { crit: true, fx: 'glyph', power: 0.7 } : true); { const en = enemy(e.dst.idx); if (en && en.intent) en.intent.interrupted = true; } push(); hud.log(`You interrupt ${name(e.dst)}: ${e.name} is stopped.`, 'lg-you'); await W(tm.wait); break;
          case 'immune': scene.float(ref(e.dst), 'Immune', { color: L ? LF.ward() : '#cfe4ff', size: 18, small: true }); await W(tm.wait); break;
          case 'skip': if (e.reason && e.reason !== 'Unaware') scene.float(ref(e.src), e.reason, { color: '#c8c0b0', size: 16, small: true }); await W(tm.wait); break;
          case 'cleanse': scene.aura(ref(e.dst), themeToken('--ink-bright')); scene.float(ref(e.dst), 'Cleansed', { color: themeToken('--ink-bright'), size: 18 }); { const u = unit(e.dst); const nu = statusSource(next, e.dst); if (u && nu) u.statuses = deepClone(nu.statuses); push(); } await W(tm.wait); break;
          case 'resource': p().res.cur = e.after; push(); scene.float('player', `+${fmtNum(e.amount)} ${p().res.kind}`, { color: L ? themeToken('--mana-1') : '#8fc4ff', size: 16, small: true }); break;
          case 'cp': p().cp = e.after; push(); break;
          case 'death': {
            const dst = ref(e.dst); const u = unit(e.dst);
            if (u) { u.alive = false; u.hp = 0; }
            push();
            scene.kill(dst);
            // A5 (Lantern): a puff of dust and a light kill shake; the loot and gold that follow come from this body
            if (L && e.dst.side === 'enemy') { this.lastKill = dst; if (!e.despawn && live()) FXL.death(scene, dst, true); }
            if (e.dst.side === 'enemy') { hud.log(`${e.name} dies.`, 'lg-death'); const an = scene.anchor(dst); if (!L && !e.despawn && an) scene.burst(an.x, an.cy, '#ffe8c0', 10, 90); if (ctx.ui.target === e.dst.idx) ctx.ui.retarget(shown); }
            else if (e.dst.side === 'pet') hud.log(`${e.name} has fallen.`, 'lg-death');
            else hud.log('You die.', 'lg-death');
            if (e.dst.side === 'player') await WM(M.playerDeath); else await W(tm.wait);
            break;
          }
          case 'resurrect': scene.revive('player'); scene.aura('player', themeToken('--accent-hi'), 1.4); scene.levelUp('player'); p().hp = e.hpAfter;
            if (next.player) Object.assign(p(), { resurrect: deepClone(next.player.resurrect), resurrectHeld: deepClone(next.player.resurrectHeld), resurrectBoss: deepClone(next.player.resurrectBoss) });
            push(); ctx.ui.banner(e.source || 'Ember of Return', 'You return to the fight', 'phase', 1800); hud.log(`${e.source} flares: you return to the fight!`, 'lg-loot'); await WM(M.resurrect); break;
          case 'round': {
            if (!shown.combat) break;
            shown.combat.round = e.round;
            const nc = next.combat;
            if (nc) for (const en of shown.combat.enemies) { const ne = nc.enemies.find((x) => x.idx === en.idx && x.uid === en.uid); if (ne) { en.intent = deepClone(ne.intent); en.statuses = deepClone(ne.statuses); en.track = deepClone(ne.track); en.role = deepClone(ne.role); en.offBalance = deepClone(ne.offBalance); } }
            if (nc) shown.combat.cooldowns = { ...nc.cooldowns };
            if (next.player) { p().statuses = deepClone(next.player.statuses); p().res.cur = next.player.res.cur; }
            this.striker = null;
            for (const a of scene.actors.values()) a.teleSpent = false; // new intents: wind-ups show again
            push();
            await W(tm.wait);
            break;
          }
          // D150 section 7: a quest's, story's or contract's XP floats on its own window (its "+N XP"), not with the fight's:
          // the fight's floats add up to the spoils window's experience
          case 'xp': if (e.amount > 0) { if (!OWN_WINDOW_XP.has(e.why)) scene.float('player', `+${fmtNum(e.amount)} XP`, { color: L ? LF.xp() : '#d0a8ff', size: 17, dy: -30 * scene.u, small: true }); // A5: experience in dusk slate (violet is the Dimming's) p().xp = Math.min(p().xpToNext, p().xp + e.amount); p().rested = Math.max(0, (p().rested || 0) - (e.rested || 0)); push();
            // R3-6 (draft; returning s0366, s0205: the loot panel said 274 XP, the log three smaller numbers): the experience of a fight is one
            // log line, with the fight's total (what the spoils window shows), written when the fight is over; a quest's, story's or
            // contract's XP is its own line, as it is its own window
            if (OWN_WINDOW_XP.has(e.why) || e.why === 'bounty') hud.log(xpLine(e.amount, e.rested, e.heat), 'lg-xp');
            else { const f = this.fightXp || (this.fightXp = { amount: 0, rested: 0, heat: 0 }); f.amount += e.amount; f.rested += e.rested || 0; f.heat += e.heat || 0; }
          } break;
          case 'levelUp': {
            // Legacy (engine-api.md 15.2): the hero's own xpToNext (e.xpToNext; XP carries over, the next view's XP lands after)
            Object.assign(p(), { level: e.level, maxHp: e.maxHp, hp: e.hp, xp: 0, xpToNext: e.xpToNext != null ? e.xpToNext : (next.player && next.player.level === e.level) ? next.player.xpToNext : p().xpToNext });
            push();
            if (heroLv && e.heroLevel != null) { lvQ.push(e); hud.log(`You have reached level ${e.heroLevel}!`, 'lg-loot'); break; }
            if (!L) scene.levelUp('player'); else if (!fast()) scene.levelUp('player', e.heroLevel ?? e.level); // A5: with its short title
            // blind round 2 (casual re-run s0279): the banner points to the trainer whenever a spell or a rank waits there
            // (R.trainerView after the step), once per level; the mock has no trainer view: the level's new spells. engine-2026-11-15
            // UI need 2: the offer as at this level (the bridge's levelUp `trainer`), so a level 3 banner never names a level 4 spell
            const waiting = (e.trainer || next.trainer) ? trainerWaiting(e.trainer || next.trainer, (id) => (ctx.data.spells[id] || {}).name || id) : e.newSpells && e.newSpells.length ? `New at the trainer: ${e.newSpells.join(', ')}` : null;
            // Legacy (UI need 4): the hero level on the banner; a step may give 2 or more talent points
            const tp = e.talentPoints > 1 ? `+${e.talentPoints} talent points` : e.talentPoint ? '+1 talent point' : null;
            const extra = [tp, waiting].filter(Boolean).join('  ·  ');
            const shown = e.heroLevel ?? e.level;
            ctx.ui.banner(`Level ${shown}`, extra || 'You feel stronger.', 'level', 2200);
            hud.log(`You have reached level ${shown}!`, 'lg-loot');
            if (!fast()) await WM(M.levelUp);
            break;
          }
          case 'victory': hud.log('Victory!', 'lg-sys'); scene.act('player', 'cheer', settings.dur(900));
            // A5 (Lantern): the fight gives way to its reward in a lantern bloom over the hero
            if (L && live()) { const an = scene.anchor('player'); if (an) scene.transition('bloom', { x: an.x, y: an.cy, life: 1.2 }); }
            await WM(M.victory); break;
          case 'defeat': break;
          // M3 guided run (m3-onboarding.md 2.6, U5): a death in the guided zone is a rescue; the hero rises, a short banner
          // says so with its toll cost (the content's line), the log keeps it, and the fight gives way to the map
          // engine-2026-11-14b UI need 4: on a rescue that leaves the guide on, the banner's second line and the log say how
          // many rescues are left (content guide.rescueLeftLine, from the view after the step); the ONB_RESCUE_MAX-th shows
          // nothing extra (onboarding.js: the cap line's toast says the guide ends)
          case 'rescue': {
            const line = rescueLine(ctx, e.tolls);
            // R7-2 item 4 (draft; blind round 7 newcomer): the guide's rescue comes before the Ember of Return, which is kept: said
            const kept = rescueKeptLine(e.kept);
            const left = [rescueLeftLine(next.tutorial, ctx.data.tutorial && ctx.data.tutorial.table), kept].filter(Boolean).join(' ');
            scene.revive('player'); scene.aura('player', themeToken('--accent-hi'), 1.2);
            ctx.ui.banner(line, left, 'rescue', kept ? 3200 : 2200); hud.log(line, 'lg-loot'); if (left) hud.log(left, 'lg-sys');
            scene.setMode('map'); scene.clearEnemies(); await WM(M.resurrect); break;
          }
          case 'flee': if (e.ok) { scene.float('player', 'Escaped!', { color: themeToken('--accent-pale'), size: 22 }); hud.log('You flee from the fight.', 'lg-warn'); scene.setMode('map'); scene.clearEnemies(); await W(tm.wait); } else { scene.float('player', 'Flee failed', { color: L ? LF.warn() : '#ff9a8a', size: 20 }); hud.log('You fail to escape!', 'lg-warn'); await W(tm.wait); } break;
          case 'bossPhase': scene.bossPhase = e.phase; scene.screenFlash(e.phase === 3 ? '#ff5a2a' : '#8a6aff', 0.35, 0.8); scene.shake(14); ctx.ui.banner(`Phase ${e.phase}: ${e.name}`, e.text, 'phase', 2400); hud.log(`${e.name}: ${e.text}`, 'lg-warn'); await WM(M.bossPhase); break;
          case 'summon': if (!shown.combat) break; for (const idx of e.idxs) { const en = shown.combat.enemies.find((x) => x.idx === idx); if (en) en.hidden = false; } ctx.syncScene(shown, { enter: !(L && e.finale) }); push(); if (L && e.finale && live()) FXL.mudlings(scene, e.idxs.map((x) => `enemy:${x}`)); /* A5: the Mudlings rise out of the fen */ hud.log(e.signal ? `${e.names[0]} answers the signal!` : e.finale ? fill('mudlings', { short: shortName(e.by) }) : `${e.names.length} ${e.names[0]}s appear!`, 'lg-warn'); await W(tm.wait); break;
          // R5-2b C3 (draft, text review R5-2.15): the demo's finale boss starts staggered: the Sunken Weir was cleared this run
          case 'weir': { hud.log(fill('weirLine', { short: shortName(e.who) }), 'lg-sys'); if (e.dst) scene.float(ref(e.dst), 'Weakened', { color: '#9fdcff', size: 18 }); await W(tm.wait || 300); break; }
          // combat v2 (engine-api.md 5): what control, traps, Signal and Bolster do to the tracks, in the log (no extra wait)
          case 'cancel': hud.log(stoppedLine(cap(e.who), e.name, e.by, e.offBalance), e.offBalance ? 'lg-loot' : 'lg-you'); break; // R3-6 (draft): a sentence, not "X stopped (frozen)"
          case 'replace': hud.log(replaceLine(cap(e.who), e.fromName, e.toName, e.reason), 'lg-sys'); break; // R3-6 (draft): not "Mend → Strike (no wounded ally)"

          case 'offBalance': {
            const en = enemy(e.dst.idx); const ob = (statusSource(next, e.dst) || {}).offBalance;
            if (en && ob) { en.offBalance = deepClone(ob); push(); }
            const why = { interrupt: 'its cast was interrupted', control: 'its big move was stopped', avoided: `its ${e.name || 'heavy blow'} missed you`, wile: 'woken from its Sap: the Bearing of the Wile' }[e.why] || 'its big move failed';
            hud.log(`${cap(e.who)} is off-balance (${why}): ${ob ? `+${Math.round(ob.taken * 100)} % damage taken, +${Math.round(ob.crit * 100)} % crit` : 'hit it now'} for your next action.`, 'lg-loot');
            break;
          }
          case 'trapSprung': scene.float(ref(e.dst), e.disrupt ? 'Disrupted!' : 'Trap!', { color: themeToken('--accent-pale'), size: 22, crit: true });
            // A5 (Lantern): the trap set before the enemy snaps shut on it
            if (L && live()) { const an = scene.anchor(ref(e.dst)); if (an) { scene.addFx({ kind: 'trap', x: an.x - an.w * 0.5, gy: an.feet + 4 * scene.u, size: 1, snap: 0, life: 0.9 }); scene.spray(an.x - an.w * 0.5, an.feet, 8, { colors: ['#c9c4b4', themeToken('--lg-paper')], lk: 'shard', spread: 170, up: 90, g: 520, size: 2 }); } } hud.log(e.disrupt ? `Your Disrupt springs on ${e.who}!` : `Your trap springs on ${e.who}!`, 'lg-you'); break;
          // combat v2.1 (rules 7.12): the moment a wind-up is answered (STAGGERED) or lands (EMPOWERED). The stack's status
          // event came first, so the frame's badge is already up; the float, the burst and the log line say what happened,
          // in a beat of the round's own timeline (combat-feel.js BEAT.windup, inside the D47 round budget)
          case 'windup': {
            const dst = ref(e.dst); const nu = statusSource(next, e.dst); const u = unit(e.dst);
            const answered = e.result === 'answered';
            if (u && nu) { u.statuses = withStacks(u.statuses, nu.statuses, answered ? 'STAGGERED' : 'EMPOWERED'); push(); }
            const pct = Math.round((e.value || 0) * 100);
            if (live()) scene.windupResult(dst, answered, { deathblow: !!e.deathblow }); // A5 (Lantern): a stopped Deathblow's mark snaps (deathblowBreak)
            const how = answered ? windupHow(e) : null;
            if (e.deathblow) {
              // M2b v13 (UI needs 5): a Deathblow's moment says so, in the word lane (spaced from the other floats); landed, the
              // hero is MAIMED (its badge came with the status event) and the screen flashes crimson
              const n = (ctx.data.v2 && ctx.data.v2.num) || {};
              const add = Math.round((answered ? 0 : n.deathblowEmpower ?? 0) * 100); // this stack's share; value is the sum
              const maim = Math.round(((((next.player && next.player.statuses) || []).find((x) => x.id === 'MAIMED') || {}).value || 0) * 100);
              // QA 2026-11-12: both in the headline lane (scene.headline), clear of the numbers, the pet's numbers and Dodge
              // D150 naming rule: a Deathblow is stopped (one word for it; the line over the enemy says the rest, tracks.js)
              scene.float(dst, answered ? 'Deathblow stopped' : 'Deathblow landed: empowered', { color: answered ? (L ? LF.answer() : '#9fdcff') : themeToken('--danger-float'), size: 24, crit: true, life: 2.2, lane: 'head' });
              if (!answered && e.maimed) { scene.float('player', maim ? `Maimed: healing −${maim} %` : 'Maimed', { color: themeToken('--danger-lethal'), size: 22, crit: true, life: 2.4, lane: 'head' }); if (live()) scene.screenFlash(L ? themeToken('--lg-madder') : themeToken('--danger-flash'), L ? 0.18 : 0.3, 0.6); }
              hud.log(answered ? `Deathblow stopped: ${cap(e.who)}'s ${e.name}${how ? ` ${how}` : ''}. Staggered${e.stacks > 1 ? ` ×${e.stacks}` : ''}: −${pct} % damage for the rest of the fight.`
                : `Deathblow landed: ${cap(e.who)}'s ${e.name}. Empowered: +${add || pct} % damage for the rest of the fight${e.maimed ? `; you are maimed: healing you receive −${maim} % until the fight ends` : ''}.`, answered ? 'lg-loot' : 'lg-warn');
              await W(tm.wait);
              break;
            }
            scene.float(dst, answered ? 'Stopped!' : 'Empowered!', { color: answered ? (L ? LF.answer() : '#9fdcff') : L ? LF.warn() : '#ff7a5a', size: 26, crit: true, dy: -34 * scene.u });
            hud.log(answered ? `Wind-up stopped: ${cap(e.who)}'s ${e.name}${how ? ` ${how}` : ''}. Staggered${e.stacks > 1 ? ` ×${e.stacks}` : ''}: −${pct} % damage for the rest of the fight.`
              : `Wind-up landed: ${cap(e.who)}'s ${e.name}. Empowered${e.stacks > 1 ? ` ×${e.stacks}` : ''}: +${pct} % damage for the rest of the fight.`, answered ? 'lg-loot' : 'lg-warn');
            await W(tm.wait);
            break;
          }
          // R5-2b B (draft; the demo hall): Stillchime rung over the enemy it stops; a Finer Training lesson over who gains it
          case 'chime': scene.float(ref(e.dst), e.item, { color: '#9fdcff', size: 22, crit: true }); hud.log(chimeLog({ ...e, who: cap(e.who) }), 'lg-you'); await W(tm.wait); break;
          case 'lesson': {
            const at = e.id === 'pounce' ? 'pet' : e.id === 'cut_short' ? 'player' : e.dst ? ref(e.dst) : 'player';
            scene.float(at, e.id === 'cut_short' && e.cp ? `${e.name} +${e.cp}` : e.name, { color: '#ffd27a', size: 20, crit: true, lane: 'head' });
            hud.log(lessonLog({ ...e, who: e.who ? cap(e.who) : null }, ctx.data.meta && ctx.data.meta.hallDemo), 'lg-loot');
            break;
          }
          case 'signal': scene.float(ref(e.src), 'Signal!', { color: L ? LF.warn() : '#ffb05a', size: 22, crit: true }); hud.log(`${cap(e.who)} signals for help: ${e.adds === 1 ? 'one more enemy joins' : `${e.adds} more enemies join`} at the end of the round!`, 'lg-warn'); break;
          case 'bolster': hud.log(`${cap(e.by)} bolsters ${e.name === e.by ? 'itself' : e.name}: a ${fmtNum(e.amount)} shield.`, 'lg-warn'); break;
          case 'gotItem': hud.log(`You find ${e.name}${e.heatUp ? ` (${HEAT_WORDS.name} raised it one rarity)` : ''}${e.to === 'window' ? ': it waits in the loot window' : ''}.`, 'lg-loot');
            // A5 (Lantern): the loot drops from the last body (or the chest) and lands with its rarity's glint
            if (L && live() && (shown.combat || (next.node && next.node.type === 'treasure'))) { this.lootNo = (this.lootNo || 0) + 1; FXL.lootDrop(scene, shown.combat ? this.lastKill : null, e.rarity, this.lootNo - 1); }
            break;
          case 'channel': scene.float(ref(e.src), `${e.name} ${e.step}/2`, { color: '#d0b0ff', size: 22, crit: e.step === 2 }); if (e.step === 2) scene.screenFlash('#6a4aff', 0.3, 0.6); hud.log(`${e.name}: ${e.step === 1 ? 'the channel begins' : 'the channel resolves'}.`, 'lg-warn'); await W(tm.wait); break;
          case 'linked': {
            // n: living Shards when the wave came (engine event); the strength from the rules table
            const R = ctx.data.rules; const dr = e.on && e.n ? R.linkDr[Math.min(e.n, R.linkDr.length - 1)] : 0;
            const b = shown.combat && shown.combat.enemies.find((x) => x.rank === 'boss');
            if (b) scene.float(`enemy:${b.idx}`, e.on ? (dr ? `Linked −${Math.round(dr * 100)} %` : 'Linked') : 'Link broken', { color: e.on ? '#c8a8ff' : themeToken('--accent-pale'), size: 20 });
            hud.log(e.on ? linkedText(R, 'log') : 'The link is broken.', 'lg-warn'); await W(tm.wait); break;
          }
          case 'gold': hud.log(goldLogLine(e.amount, e.heat), 'lg-loot');
            // A5 (Lantern): a fight's or a chest's gold pops out as coins that fly to the gold line
            if (L && live() && e.amount > 0 && (shown.combat || (next.node && next.node.type === 'treasure'))) FXL.gold(scene, shown.combat ? this.lastKill : null, e.amount);
            break;
          case 'msg': if (!e.quiet) ctx.ui.toast(e.text, e.kind === 'warn' ? 'err' : e.kind || 'info'); hud.log(e.text, e.kind === 'warn' ? 'lg-warn' : 'lg-sys'); break; // quiet: the log only
          case 'rest': scene.aura('player', L ? themeToken('--lg-lantern') : '#ffd8a0', 1.4); scene.float('player', 'Rested', { color: L ? LF.rested() : '#9fb8ff', size: 22 }); hud.log(`You rest: health${next.player && next.player.res && next.player.res.kind === 'mana' ? ' and mana' : ''} restored.`, 'lg-sys'); await W(500); break;
          case 'chest': ctx.ui.chestOpen = true; ctx.syncScene(next); scene.burst(scene.W * 0.62, scene.groundY - 40 * scene.u, themeToken('--accent-pale'), 30, 160, { up: 80 }); await W(500); break;
          case 'trap': break;
          case 'buy': hud.log(`You buy ${e.name}.`, 'lg-loot'); break;
          case 'sell': hud.log(sellLogLine(e.name, e.gold), 'lg-loot'); break;
          // demo.md 3.5 (R4-2): a spell the level-up teaches (free) is named in the level-up banner; no second toast
          case 'learn': scene.aura('player', L ? themeToken('--lg-lantern') : '#c8a8ff'); if (!e.free) ctx.ui.toast(`Learned ${e.name}`, 'good'); hud.log(`You learn ${e.name}.`, 'lg-sys'); break;
          case 'train': hud.log(`${e.name} trained to rank ${e.rank}.`, 'lg-sys'); break;
          case 'equip': hud.log(`Equipped ${e.name}.`, 'lg-sys'); break;
          case 'talent': scene.aura('player', themeToken('--accent-hi')); hud.log(`Talent learned: ${e.name} (rank ${e.rank}).`, 'lg-sys'); break;
          case 'used': hud.log(`You use ${e.name}.`, 'lg-sys'); break;
          case 'boon': scene.aura('player', L ? themeToken('--lg-school-heal') : '#9fe0b0', 1.2); ctx.ui.toast(e.name, 'good'); hud.log(`The shrine grants ${e.name}.`, 'lg-sys'); break;
          case 'zone': break;
          default: break;
        }
      }
      // the fight's experience, once, when the fight is no longer on (a kill's XP mid-fight waits for the step that ends it)
      if (this.fightXp && !(next.combat && !next.combat.over)) { const f = this.fightXp; this.fightXp = null; hud.log(xpLine(f.amount, f.rested, f.heat), 'lg-xp'); }
      // a fight still on (a kill's XP mid-fight): the banner waits for the step that ends it (after the victory); a run's
      // end drops it (no banner over the summary)
      if (heroLv) {
        const all = [...(this.lvHold || []), ...lvQ];
        const on = !!(next.combat && !next.combat.over);
        this.lvHold = on && next.phase !== 'SUMMARY' ? all : [];
        if (all.length && !on && next.phase !== 'SUMMARY' && next.phase !== 'CREATE') await this.heroLevelUp(all, next, fast(), WM);
      } else this.lvHold = [];
      // Legacy bugs 2026-11-19: a run abandoned from the menu ends as a death, but no "You have died" over it
      if (next.phase === 'SUMMARY' && prev.phase !== 'SUMMARY' && next.summary && next.summary.outcome === 'death' && !(next.summary.death && next.summary.death.abandoned)) {
        // demo blind round 2 R2-4 (returning player item 1: Autoplay and Speedrun went from the map to "has fallen" with no
        // fight seen): the fight's last moment stays on screen LAST_MOMENT_MS at any speed, then the fallen screen its own
        // time. A fresh token: a click skips them, a skip made earlier in the step does not
        const last = new SkipToken();
        this.token = last; this.beat = last; this.round = null;
        await wait(LAST_MOMENT_MS, last);
        await this.deathScreen(last, deathLine(next));
      }
      if (next.phase === 'SUMMARY' && next.summary && next.summary.outcome === 'victory' && prev.phase !== 'SUMMARY') { ctx.ui.banner('Victory', 'Oruvath is no more.', 'boss', 3000); await WM(2200); }
      // A5 (Lantern): the demo's end opens in the setting sun's bloom over the road's end (art-scenes.js roadsend, key x 0.8)
      if (L && next.phase === 'SUMMARY' && prev.phase !== 'SUMMARY' && next.summary && next.summary.demo) scene.transition('bloom', { x: scene.W * 0.8, y: scene.H * 0.42, life: 2.6 });
    } finally {
      ctx.ui.overlay = false;
      this.token = null; this.cursor = null;
      // the run summary must be readable as soon as it appears: no banner over it
      if (next.phase === 'SUMMARY' && prev.phase !== 'SUMMARY') ctx.ui.hideBanner();
      ctx.setShown(next);
    }
  }

  /**
   * Economy v2 (legacy.md 4.7 E6.4; content texts.economy level_*, draft): the hero's level-ups of one step (the bridge's
   * levelUp events with heroLevel) as one banner: "Level 7" or "Level 7 (+2)", then only the lines that apply, in order:
   * health (and mana for a mana class) before and after, the new spell(s) or the ranks a trainer has, the talent point, the
   * Legacy points the levels pay (at hero 20 the trees line, at 25 the line of the XP past it). 2.5 s, any key or click
   * closes it; Autoplay, Speedrun and Instant show it 1.2 s and do not wait. The XP bar flashes, the hero frame glows, the
   * levelUp cue plays.
   */
  async heroLevelUp(list, next, fastNow, WM) {
    const ctx = this.ctx; const R = ctx.data.rules; const T = ctx.data.content && ctx.data.content.texts;
    const E = (id, vars) => econLine(T, id, vars);
    const z = list[list.length - 1]; const n = list.length;
    const sum = (k) => list.reduce((a, e) => a + (e[k] || 0), 0);
    const lines = [];
    if (z.maxHp) lines.push(E('level_health', { from: z.maxHp - sum('hpGain'), to: z.maxHp }));
    const mana = next.player && next.player.res && next.player.res.kind === 'mana';
    if (mana && z.maxMana) lines.push(E('level_mana', { from: z.maxMana - sum('manaGain'), to: z.maxMana }));
    const spells = [...new Set(list.flatMap((e) => e.heroSpells || []))];
    // demo.md 3.5 (R4-2 item 4, draft): in the demo the level teaches its new spells itself (engine `learn` free, by 'level')
    if (spells.length) for (const sp of spells.slice(0, 2)) lines.push(ctx.data.demo ? fill('levelNewSpell', { spell: sp }) : E('level_new_spell', { spell: sp }));
    else if (z.ranks > 0) lines.push(E('level_new_ranks', { n: z.ranks }));
    if (sum('talentPoints') > 0) lines.push(E('level_talent', { key_talents: 'N' }));
    const reached = (L) => L != null && list.some((e) => e.heroLevel === L);
    // the demo (demo.md 3.1, draft): the level-up to the demo's highest level says so, once (the engine's `cap` on that event)
    if (list.some((e) => e.cap === 'demo') && ctx.data.demo) lines.push(capLevelText(ctx));
    else if (reached(R.heroMaxLevel)) lines.push(E('level_hero25', { xp: R.heroXpAtMax, legacy: R.legacyPerLevel }));
    else if (reached(R.treeOpenLevel)) lines.push(E('level_hero20'));
    else if (R.legacyPerLevel) lines.push(E('level_legacy', { legacy: R.legacyPerLevel * n }));
    const title = n > 1 ? E('level_title_multi', { level: z.heroLevel, n }) : E('level_title', { level: z.heroLevel });
    const quick = fastNow || !!(next && next.autoplay) || !!settings.get('speedrun');
    ctx.ui.levelBanner(title, lines.filter(Boolean), quick ? 1200 : 2500);
    // A5 (Lantern): the level-up's column, rings, motes and short title ("Level 7"); at Instant only the banner (the result)
    if (!FXL.lanternFx()) ctx.scene.levelUp('player'); else if (!settings.instant) ctx.scene.levelUp('player', z.heroLevel);
    ctx.hud.levelFlash(1000);
    if (ctx.audio) ctx.audio.event({ t: 'levelUp', heroLevel: z.heroLevel }, { fast: fastNow });
    if (!quick) await WM(2500);
  }

  /** The player's projectiles; bolt(from, to, kind, ms at 1x, opts) fires one at the step's tempo; tm: the action's timing (travel, weight). */
  async projectiles(e, src, bolt, tm, forceKind, fx = null) {
    const scene = this.ctx.scene;
    const kind = forceKind || SCHOOL_PROJ[e.school] || (e.school === 'phys' ? 'arrow' : 'arcane');
    const o = { weight: tm.w || 0 };
    if (fx && fx.bolt) o.look = fx.bolt; // A5 (Lantern): the projectile's look (fx-lantern.js SPELL_FX)
    if (e.aoe) {
      const ids = [...scene.actors.keys()].filter((k) => k.startsWith('enemy:') && scene.actors.get(k).alive !== false && !scene.actors.get(k).deadT0 && scene.actors.get(k).visible !== false);
      const last = 0.88 + Math.max(0, ids.length - 1) * 0.1;
      await bolt(src, ids.map((id, i) => [id, (0.88 + i * 0.1) / last]), kind, tm.travel, o);
    } else await bolt(src, ref(e.dst), e.name === 'Pyre Comet' ? 'comet' : kind, tm.travel, o);
  }

  async travel(prev, next, token) {
    const ctx = this.ctx; const scene = ctx.scene;
    ctx.ui.overlay = true; ctx.setShown(Object.assign(makeInterim(prev, next), { phase: 'MAP' }));
    if (settings.get('skipTravel') || settings.instant) { ctx.syncScene(next, { instant: true }); return; }
    scene.setMode('travel', { props: [] });
    scene.targetSpeed = 260 * scene.u;
    await wait(settings.dur(1500), token);
    // the destination slides in with the ground
    ctx.syncScene(next, { arrive: true });
    await wait(settings.dur(900), token);
    scene.targetSpeed = 0;
    await wait(settings.dur(400), token);
  }

  async zoneTravel(prev, next, token) {
    const ctx = this.ctx; const scene = ctx.scene;
    ctx.ui.overlay = true; ctx.setShown(Object.assign(makeInterim(prev, next), { phase: 'MAP', zone: prev.zone }));
    if (!(settings.get('skipTravel') || settings.instant)) {
      scene.setMode('travel', { props: [] });
      scene.targetSpeed = 300 * scene.u;
      await wait(settings.dur(1300), token);
      ctx.syncScene(next);
      if (FXL.lanternFx()) scene.transition('wash', { life: 1.3 }); // A5 (Lantern): the next zone washes in across the road
      scene.setMode('travel', { props: [] });
      await wait(settings.dur(1500), token);
      scene.targetSpeed = 0;
    } else ctx.syncScene(next, { instant: true });
    const z = next.zone;
    if (ctx.audio) ctx.audio.cue('arrive'); // a bell pair with the zone banner (audio.js)
    ctx.ui.banner(z.name, z.camp || z.idx > ctx.data.rules.zoneCount ? 'The last camp before the Sunken Observatory' : zoneLine(z, ctx.data.rules), 'zone', 2600);
    ctx.hud.log(`You arrive in ${z.name}.`, 'lg-sys');
    const al = arrivalLine(next.heat); if (al) ctx.hud.log(al, 'lg-sys'); // D163 (draft): the toll carry-over, as on the hub
    await wait(settings.dur(900), token);
  }

  async bossIntro(next, token) {
    const ctx = this.ctx; const scene = ctx.scene;
    ctx.ui.overlay = true;
    scene.targetDim = 0.55;
    ctx.syncScene(next, { enter: true });
    ctx.ui.banner('Oruvath', ctx.data.boss.intro || 'The dead star turns its eye on you.', 'boss', 3400);
    scene.shake(8);
    await wait(settings.dur(2600), token);
    scene.targetDim = 0;
  }

  async deathScreen(token, text) {
    const ctx = this.ctx;
    ctx.scene.desat = 1;
    ctx.ui.showDeath(true, text);
    await wait(settings.dur(2600) || 400, token);
    ctx.ui.showDeath(false);
    ctx.scene.desat = 0;
  }
}

/**
 * The statuses to show after a status event: the next view's, except the wind-up stacks (combat v2.1), which keep what is
 * on screen unless the event is that stack's own (id); so a stack never shows before its moment in the round.
 */
function withStacks(shown, next, id) {
  const keep = (shown || []).filter((s) => WINDUP_STACK_IDS.has(s.id) && s.id !== id);
  return deepClone(next || []).filter((s) => !WINDUP_STACK_IDS.has(s.id) || s.id === id).concat(deepClone(keep));
}

/** How a wind-up was answered, for the log (the `stagger` event's why and by, engine-api.md 5). */
function windupHow(e) {
  switch (e.why) {
    case 'interrupt': return e.byName ? `by your ${e.byName}` : '';
    case 'control': return `(${CONTROL_LOG[e.by] || 'controlled'})`;
    case 'trap': return 'by your trap';
    case 'disrupt': return 'by your Disrupt';
    case 'hush': return e.byName ? `by your ${e.byName}` : ''; // R5-2b B1 (draft): Stillchime's mark, when the wind-up's turn came
    case 'silenced': return '(silenced)';
    case 'avoided': return '(it cost you no health)';
    default: return '';
  }
}

function statusSource(next, r) {
  if (!next) return null;
  if (r.side === 'player') return next.player;
  if (r.side === 'pet') return next.player && next.player.pet;
  return next.combat && next.combat.enemies.find((e) => e.idx === r.idx);
}

function logDamage(e, name) {
  const src = e.src; const dst = e.dst;
  if (dst.side === 'player' && src.side === 'player') return `${e.name} costs you ${fmtNum(e.amount)} health.`;
  if (e.tick) return `${dst.side === 'player' ? 'You suffer' : name(dst) + ' suffers'} ${fmtNum(e.amount)} from ${e.name}.`;
  if (src.side === 'player') {
    if (e.miss) return e.dodge ? `${cap(name(dst))} dodges your ${e.name}.` : `Your ${e.name} misses ${name(dst)}.`;
    return `Your ${e.name} ${e.crit ? 'crits' : 'hits'} ${name(dst)} for ${fmtNum(e.amount)}${e.crit ? '!' : '.'}${e.absorbed ? ` (${fmtNum(e.absorbed)} absorbed)` : ''}`;
  }
  if (src.side === 'pet') return e.miss ? `${e.name} misses ${name(dst)}.` : `${e.name} ${e.crit ? 'crits' : 'hits'} ${name(dst)} for ${fmtNum(e.amount)}.`;
  const who = src.side === 'env' ? e.name : `${cap(name(src))}'s ${e.name}`;
  if (e.immune) return `${who}: you are immune.`;
  if (e.miss) return `${who} ${e.dodge ? 'is dodged by' : 'misses'} ${dst.side === 'player' ? 'you' : name(dst)}.`;
  return `${who} ${e.crit ? 'crits' : 'hits'} ${dst.side === 'player' ? 'you' : name(dst)} for ${fmtNum(e.amount)}${e.crit ? '!' : '.'}${e.absorbed ? ` (${fmtNum(e.absorbed)} absorbed)` : ''}`;
}
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/**
 * The welcome at a zone hub (D144, engine-2026-11-13d UI need 1; both blind testers paid a toll for "Visit the trainer" at
 * level 1 with nothing to learn): content guide.hubTrainerLine while the trainer has something to teach
 * (R.trainerView `useful`, the bridge's view.trainer), else guide.hubLine; {zone} the zone's name.
 */
export function hubWelcome(v, data) {
  const G = data.tutorial && data.tutorial.table ? data.tutorial.table.guide : null;
  const raw = G ? (v.trainer && !v.trainer.useful ? G.hubLine : G.hubTrainerLine) : null;
  return raw ? fillLine(raw, { zone: v.zone.name }).text : `Welcome to ${v.zone.name}. Visit the trainer, then set out.`;
}
