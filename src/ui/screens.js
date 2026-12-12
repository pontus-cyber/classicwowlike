// Centre screens by phase: class select, hub/camp, zone map, node dialogs, loot, quest rewards,
// vendor, trainer, shrine, rest, treasure and the run summary (its Killed by line names the killing blow, never an id).
// Every button sends an action.
// R7-3 (draft): with a saved run class select is the title's saved-run panel first (buildResume: Continue, New run asked once).
// Start camp and contracts (docs/specs/expedition.md 9.1, 9.3; prep.js): the prep screen in phase PREP, the hub's contract
// offer, a completed contract's reward choice, the site marks and the Spyglass on the expedition map.
// Heat (docs/specs/expedition.md H.4): every time-costing choice (map node, Travel on, hub and camp service, Camp wave,
// Grind waves, the next wave) shows its tolls and the state it ends in from R.heatView's previews (view.heat.next) in its
// tooltip, colours its toll label when the state changes, and moves a ghost marker on the meter while hovered; nodes
// entered Hot or Scorched and items heat raised carry a badge; the summary has a heat card (heat.js).
// M2b v13 (docs/specs/changes-m2b-v13.md "UI needs" 7): elite and dungeon node tooltips name the special enemy's Deathblow
// and its kind (mapView `deathblow`, `bossDeathblow`), so the answer can be planned before entering.
// M2b v14 ("UI needs" 3): a hidden elite (a rare without Scout's Eye, every expedition elite) shows only its Deathblow's
// type: "Deathblow: a heavy blow (...)" or "Deathblow: a cast (...)", no name.
// D150 (owner 2026-11-14, text pass; docs/feedback/2026-11-14-blind-wording.md items 6-10, 19, 22, 23 and section 7): a node's
// tooltip has one cost line, "Costs 3 tolls.", and a bonus line only when there is one (heat.js previewBlock), no Dimming
// countdown and no Pass sentence; the expedition map has no Moves panel: a reachable node offers "Pass through (1 toll)" on
// itself while hovered or focused (a button of its own, so Tab reaches it too); no "zone toll", "Tolls so far" or par; an
// elite says "Has a Deathblow: one huge hit you must stop." and a node not open yet "Not here yet."; the hub's Trainer card
// is greyed with "Next spell at level N." when it has nothing to teach (no click, so no toll); loot rows carry no notes and
// say "item level"; reward cards use full stat names; the Bell's ask names its tolls and the fight that comes first (the
// engine's preview); on a first run class select shows no Seed field and no Echoes button. Naming: Oruvath, no
// "Ascendancy" or "par"; a Dimmed node's fight is "with this zone's creatures, made stronger by the dark" (no "Shardspawn":
// the engine fights the zone's own enemies there, variant shardspawn; engine-2026-11-14d UI need 15).
import { h, add, clear, fmtNum, moneyEl, moneyText, clamp, lv, lvLearn, legacyShown, econShown } from './util.js'; // lv, lvLearn: Legacy's hero scale (identity off)
import { spellIcon, itemIcon, nodeIcon, icon, named, consumableIcon, roleIcon, deathblowIcon, questIcon, petAbilityIcon, PX } from './icons.js'; // art A1: Lantern icons behind ?art=lantern; A4: quest objectives, pet abilities
import { drawPortrait, petLook } from './looks.js';
import { tip, itemTip, spellTip, hide as hideTip, STAT_NAMES, told } from './tooltip.js';
import { conColor, heroPortrait, travelState } from './hud.js';
import { numWord, plural, contractDoneLine, pct1, ROLE_INFO, humanize, tolls, HEAT_WORDS, trainerWaitingShort, econLine, BAGS_FULL, carryLine, reachCount, junkRowText, spareLabel, SPARE_TIP, SPARE_OLD, spareOldLabel, roomLine, MAP_KEY, dimsTag, tollsShort, roadToLine, roadClosedLine, PATH_TEXT, pathLine, hubDimLine, AUTO_MAP_LINE, AUTO_WALK_LINE, AUTO_MODE, GUIDE_OFF_LINE, ELITE_ASK, perilLine, PASSED_HERE } from './ui-text.js';
import { EXIT_WORDS, bellLabel, bellLine, bellCharges, roadLine, leaveFightLine, bellFightInfo, BELL_FIGHT_PAUSE, hardLine } from './ui-text.js';
import { createMeta, buildOaths, echoAmt } from './meta.js';
import { heatKey, previewBlock, costText, heatBadge, buildHeatSummary, fmtTime, HEAT_NAME, dimsLine, arrivalLine, atArrival } from './heat.js';
import { createPrepScreen, buildHubOffer, siteBadge, siteLines, contractTip, kindIcon } from './prep.js';
import { contractTitle, keptLine, RESUME_TEXT, continueLabel, upgradeCardLine } from './ui-text.js';
import { gateLine, closedRoadLine, shows as run1Shows } from './onboarding.js'; // R6-4: the first run's terms, one per screen
import { token, artStyle } from './theme.js';
import * as FXL from './fx-lantern.js'; // art overhaul A5 (Lantern only): panel entrances, Legacy points flying to the total
import { DEMO_TEXT, fill as demoFill, buildDemoBlock, atDemoExit, leaveLine as demoLeaveLine, capLevelText, demoOn, demoEarly, bellLabelDemo, demoProgress, zoneGoalChip, buildLeftHead, demoExitOf, bellLeft, nearestGate, finaleOpen, finaleOf, shortName, demoSignLines, hallWhyLine } from './demo.js';
/** A5: the screens whose panels make no entrance (class select and the start camp have their own, A3; a fight has none). */
const ENTER_SKIP = new Set(['create', 'prep', 'overlay', 'none', 'combat']);

/** D186 (R5-1 item 1): the zone has Dimmed encounters (every run but a demo run: mapView dim.fights false there). */
const dimFights = (mv) => !(mv && mv.dim && mv.dim.fights === false);
/** D186 (draft): a Dimmed place's line in a demo run, which has no Dimmed encounters; and a Dimmed Road's. */
export const DIMMED_LOST = 'Dimmed: what it held is lost.';
export const DIMMED_ROAD = 'Dimmed, but the Road can still be taken.';
/** The heat preview of a time-costing engine action now (view.heat.next, R.heatView), or null. */
const heatOf = (v, action) => (v.heat && v.heat.next ? v.heat.next[heatKey(action)] || null : null);
/** While the element is hovered the meter shows where the action leaves the player (a ghost marker). */
function ghostOn(el, ctx, action) {
  el.addEventListener('pointerenter', () => { const p = heatOf(ctx.view, action); if (p && ctx.hud && ctx.hud.heat) ctx.hud.heat.setGhost(p); });
  el.addEventListener('pointerleave', () => { if (ctx.hud && ctx.hud.heat) ctx.hud.heat.setGhost(null); });
  return el;
}
/** A toll label coloured by the state the action ends in when that is a new state (H.4). */
function tollLabel(el, p) {
  if (!el) return el;
  if (p && p.change) { el.dataset.hs = p.state; el.classList.add('heat-chg'); }
  return el;
}

// blind round 2 (skipper s0037, explorer s0299, casual s0235): a click that cannot move says why (draft wording)
export const TOO_FAR = 'Too far: click a lit place';
/** R5-1 item 13 (draft): the tag on a far place clicked: "2 steps away: walk next to it first". */
export const farText = (hops) => (hops > 1 ? `${hops} steps away: walk next to it first` : 'Not next to you: walk next to it first');
function farTag(nodeEl, hops) {
  const old = nodeEl.querySelector(':scope > .xfar'); if (old) old.remove();
  const t = h('div.xfar', { role: 'status' }, farText(hops));
  nodeEl.appendChild(t);
  setTimeout(() => t.remove(), 2200);
}
export const ROAD_FIRST = 'Walk to the Road first';
const NODE_NAME = { quest: 'Quest', grind: 'Grind', elite: 'Elite', dungeon: 'Dungeon', rest: 'Rest', vendor: 'Vendor', trainer: 'Trainer', treasure: 'Treasure', shrine: 'Shrine' };
/** The class resource's one name (R2-6: the Hunter's is Focus everywhere, never "Resource" or "mana"). */
const RES_WORD = { energy: 'Energy', mana: 'Mana', focus: 'Focus' };
const NO_FIGHT = new Set(['rest', 'vendor', 'trainer', 'shrine']); // nodes that hold no fight: labels in a neutral colour
const NEUTRAL = '#f0e0c0';
/**
 * Art overhaul A4 (draft): a quest's objective icon (icons.js questIcon, Lantern only; '' with the switch off) for a quest node of
 * the view (its questId) or of the map (its title), as an <img> or null. cls: its place's class (lantern.css).
 */
function questMark(ctx, n, cls, px) {
  const qs = (ctx.data.content && ctx.data.content.quests) || {};
  const q = n.questId ? qs[n.questId] : n.title ? Object.values(qs).find((x) => x.title === n.title) : null;
  const src = q ? questIcon(q.objective, px) : '';
  return src ? h('img.' + cls, { src, alt: '', dataset: { objective: q.objective } }) : null;
}
/**
 * A fight's pack as role badges (combat v2, rules 7.14: the map shows the enemy count and archetypes so a pull can be
 * planned): one chip per archetype with its count, "2 × Brute", in the order the engine lists the enemies.
 */
function archChips(list) {
  const counts = new Map();
  for (const a of list) counts.set(a, (counts.get(a) || 0) + 1);
  return h('span.archs', [...counts.entries()].map(([a, k]) => h('span.arch', { dataset: { arch: a } }, h('img', { src: roleIcon(a), alt: '' }), `${k > 1 ? `${k} × ` : ''}${(ROLE_INFO[a] || {}).name || humanize(a)}`)));
}
const enemies = (k) => `${k} ${k === 1 ? 'enemy' : 'enemies'}`;
/**
 * Blind demo round 1 (A, draft lines): a fight's real enemy count, those it calls in later included (mapView `calls`,
 * engine-api.md 10.3), and the call in words: "Calls 1 more in round 4 unless stopped." (who: the caller's name).
 */
export const foeCount = (n) => (n.archetypes ? n.archetypes.length : 0) + (n.calls ? n.calls.count : 0);
export const callsText = (c, who = null) => (c ? `${who ? `${who} calls` : 'Calls'} ${c.count} more in round ${c.round} unless stopped.` : '');
const foesWord = (k) => `${k} ${k === 1 ? 'foe' : 'foes'}`;
/** R6-5 (draft): the small hourglass of a time label (drawn in code). */
function hourglass() {
  const i = h('i.hg', { 'aria-hidden': 'true' });
  i.innerHTML = '<svg viewBox="0 0 10 14" width="100%" height="100%"><path d="M1.5 1 H8.5 M1.5 13 H8.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M2.5 1.8 C2.5 5 5 6 5 7 C5 8 2.5 9 2.5 12.2 H7.5 C7.5 9 5 8 5 7 C5 6 7.5 5 7.5 1.8 Z" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M3.6 11.6 C4 10.2 5 9.6 5 9.6 C5 9.6 6 10.2 6.4 11.6 Z" fill="currentColor"/></svg>';
  return i;
}
/**
 * R6-5 (design-2026-12-03-r6.md 5.1, draft): every mark the fog map draws on a place, one function each. The map and its Key
 * call the same function, so a Key row always looks like the mark it names (qa: ui-regress part R6 checks every mark on the
 * map against the Key's rows).
 */
export const MARKS = {
  /** a place that falls at the Dimming's next spread: a violet dashed rim round its ring */
  falls: () => h('div.xfalls', { 'aria-hidden': 'true' }),
  /** "Dims in 2 tolls" over the hero's place and the places next to it ("!" on his own at 2 or less) */
  dims: (n, urgent = false) => h('div.xclock' + (urgent ? '.urgent' : '.tag') + (n <= 2 ? '.soon' : ''), { dataset: { dimsIn: n } }, dimsTag(n, urgent)),
  /** a fight's level, coloured against the hero's */
  lvl: (text, color) => h('div.cl.lvl', { style: { color } }, text),
  /** the time a step there takes */
  hrs: (time, suffix = '') => h('div.mhrs', hourglass(), `${tollsShort(time)}${suffix}`), // R6-4: "2 h" in the demo
  /** how many enemies */
  foes: (k, calls = null) => h('div.xfoes', { dataset: { foes: k, ...(calls ? { calls } : {}) } }, foesWord(k)),
  /** the danger cue (a madder "!" disc) */
  hard: (r = null) => h('div.xhard', { dataset: r ? { lost: r.lost, tries: r.tries } : {} }),
};
/** A dungeon fight's head: "Fight 1: 3 enemies, calls 1 more in round 4". */
const fightHead = (i, k, c) => `Fight ${i + 1}: ${enemies(k)}${c ? `, calls ${c.count} more in round ${c.round}` : ''}`;
/** What a node holds, in words; counts and offsets from the rules table (ctx.data.rules, the engine's constants). */
function nodeDesc(type, r) {
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  switch (type) {
    // R7-2 item 6 (draft): the zone story's sentence only where the story pays (r.story false: the full game's expedition map)
    case 'quest': return `A quest giver needs help. One fight, then experience, gold and a choice of two rewards.${r.story === false ? '' : ` ${cap(numWord(r.storyQuests))} quests in a zone complete its story: a rare reward.`}`;
    case 'grind': return `Fight 1 to ${r.grindMaxWaves} waves of ${numWord(r.grindWaveSize)} enemies. Steady experience, gold and more drops.`;
    case 'elite': return `One powerful enemy, ${numWord(r.eliteLevelOffset)} ${plural(r.eliteLevelOffset, 'level')} higher. High experience and a guaranteed good item.`;
    case 'dungeon': return `${cap(numWord(r.dungeonTrashFights))} fights and a dungeon boss. The best loot in the zone, and the most dangerous place.`;
    case 'rest': return `Full health${r.hasMana === false ? '' : ' and mana'}, and rested experience: kills give double XP until it runs out.`; // hasMana: a Mage's mana; the other classes' energy and focus start every fight full
    case 'vendor': return 'Buy potions, rations and gear; sell junk and old equipment.';
    case 'trainer': return 'Learn new spells and train known ones to your level.';
    case 'treasure': return 'A chest with gold and an item. It may be guarded or trapped.';
    case 'shrine': return 'Choose one of two blessings.';
    default: return '';
  }
}

/** The level a fog-map node's fight is at: an elite's own `level` (its node level + ELITE_LEVEL_OFFSET), else its `cl`. */
export const nodeLevel = (n) => (n.type === 'elite' && n.level ? n.level : n.cl);
/**
 * A fog-map node's description (D144, engine-2026-11-13d UI needs 5 and 8): an elite says its level against the player's
 * (the casual read "one level higher" for a level 17 elite at level 10); a Grind says the waves this map gives
 * (mapView `waves`, one on the expedition map), not the classic map's 1 to GRIND_MAX_WAVES of GRIND_WAVE_SIZE.
 */
/** R3-6 (draft): "at the vendor's price" is said on the first loot window of a run (and again when that one is redrawn). */
function junkPriceSaid(ctx, v) {
  const key = `${v.zone ? v.zone.idx : ''}|${v.node ? v.node.id : ''}`;
  if (ctx.ui.junkSaidAt == null) ctx.ui.junkSaidAt = key;
  return ctx.ui.junkSaidAt === key;
}
export function expNodeDesc(n, p, rules) {
  if (n.type === 'elite' && n.level && p) {
    const gap = lv(n.level) - lv(p.level); // Legacy: the gap on the hero scale, as both levels show
    // blind demo round 1 (A): with an escort the line says so (the tooltip's "Foes: 2 enemies" and "One powerful enemy" disagreed)
    const escort = n.archetypes && n.archetypes.length > 1;
    return `${escort ? 'A powerful enemy' : 'One powerful enemy'} at level ${lv(n.level)}, ${gap > 0 ? `${gap} ${plural(gap, 'level')} above you` : gap < 0 ? `${-gap} ${plural(-gap, 'level')} below you` : 'your level'}${escort ? ', and its escort' : ''}. High experience and a guaranteed good item.`;
  }
  if (n.type === 'treasure' && n.guarded !== undefined) return treasureDesc(n);
  if (n.type === 'grind' && n.waves) {
    const foes = n.archetypes && n.archetypes.length ? ` of ${enemies(n.archetypes.length)}` : '';
    return `${n.waves === 1 ? `One wave${foes}` : `1 to ${n.waves} waves; the first${foes}`}. Steady experience, gold and more drops.`;
  }
  // blind round 2 (competitive s0143): the expedition map's counts (its dungeon's own fights when they are known)
  return nodeDesc(n.type, { ...rules, hasMana: !p || !p.res ? undefined : p.res.kind === 'mana', dungeonTrashFights: n.fights && n.fights.length ? n.fights.length : rules.expDungeonTrashFights ?? rules.dungeonTrashFights, grindMaxWaves: rules.expGrindMaxWaves ?? rules.grindMaxWaves });
}
/** A seen chest (mapView `guarded` known): only the trap stays unknown (blind demo round 1: "Unguarded" then "may be guarded"). */
const treasureDesc = (n) => (n.guarded ? 'A chest with gold and an item, watched by a guard. It may also be trapped.' : 'A chest with gold and an item. It may be trapped.');
/** The rules table with this run's map counts (blind round 2: the expedition map's dungeons have 2 fights before the boss). */
const rulesOf = (v, r) => (v && v.mapMode === 'expedition' ? { ...r, dungeonTrashFights: r.expDungeonTrashFights ?? r.dungeonTrashFights, grindMaxWaves: r.expGrindMaxWaves ?? r.grindMaxWaves } : r);

export function createScreens(root, ctx) {
  const layer = h('div#screens');
  root.appendChild(layer);
  let cur = { key: null, el: null };
  let createEl = null;
  // the Hall of Echoes lies over class select while it is open (meta.js); it is not one of the mounted screens
  const meta = createMeta(ctx);
  layer.appendChild(meta.el);

  function mount(key, build) {
    if (cur.key === key && cur.el) return cur.el;
    if (cur.el) { const hov = [...document.querySelectorAll(':hover')].pop(); if (hov && cur.el.contains(hov)) hideTip(); cur.el.remove(); } // a tooltip of a card that goes goes too
    const el = build();
    // art overhaul A5 (Lantern only): a panel makes its entrance (lantern.css .lg-in: the chart unrolls, a reward rises with
    // its seal) when the screen changes kind, not when the same screen is built again after a step
    if (el && FXL.lanternFx() && !ENTER_SKIP.has(FXL.screenKind(key)) && FXL.screenKind(key) !== FXL.screenKind(cur.key)) el.classList.add('lg-in');
    cur = { key, el };
    if (el) layer.appendChild(el);
    return el;
  }

  function update(v) {
    meta.sync(v);
    if (v.phase !== 'CREATE') endTitle(true); // A3: a jump away from class select (a dev op, a loaded run) ends the title beat at once
    if (ctx.ui.overlay) { mount('overlay', () => null); return; }
    const p = v.player;
    if (v.phase === 'CREATE') { mount('create', () => (createEl = buildCreate(ctx))); updateCreate(createEl, v, ctx); return; }
    // the start camp (expedition.md 9.1): one screen built once per run and patched on every view (focus stays put)
    if (v.phase === 'PREP' && v.prep) { const el = mount(`prep:${v.seed}`, () => createPrepScreen(v, ctx)); if (el && el.update) el.update(v); return; }
    if (v.phase === 'SUMMARY') { mount('summary:' + (v.summary ? v.summary.seed + v.summary.outcome : ''), () => buildSummary(v, ctx)); return; }
    if (v.loot) { mount('loot:' + lootKey(v), () => (v.loot.kind === 'loot' ? buildLoot(v, ctx) : buildReward(v, ctx))); return; }
    const n = v.node;
    if ((v.phase === 'ZONE_HUB' || v.phase === 'CAMP') && n && n.origin === 'hub') { mount(`svc:${n.type}:${svcKey(v)}`, () => (n.type === 'trainer' ? buildTrainer(v, ctx) : buildVendor(v, ctx))); return; }
    if (v.phase === 'ZONE_HUB') { mount('hub:' + JSON.stringify(v.hub) + (p && p.talentPoints) + hubContractKey(v), () => buildHub(v, ctx)); return; }
    if (v.phase === 'CAMP') { mount('camp:' + JSON.stringify(v.hub) + v.time + (p && p.level), () => buildCamp(v, ctx)); return; }
    if (v.phase === 'MAP') { mount('map:' + mapKey(v, ctx), () => buildMap(v, ctx, false)); return; }
    if (v.phase === 'NODE' && n) {
      if (n.step === 'combat' || (v.combat && !v.combat.over)) { mount('combat', () => null); return; }
      if (n.type === 'vendor') { mount('vendor:' + svcKey(v), () => buildVendor(v, ctx)); return; }
      if (n.type === 'trainer') { mount('trainer:' + svcKey(v), () => buildTrainer(v, ctx)); return; }
      // blind round 2 (casual re-run s0146-s0148): the panel between fights shows health and the rations left, so a ration
      // eaten there builds it again
      mount(`node:${n.type}:${n.step}:${n.row}:${n.lane}:${n.fightNo}:${p ? `${p.hp}|${p.res ? p.res.cur : ''}|${p.bag.map((x) => (x ? `${x.uid}:${x.count || 1}` : '-')).join(',')}` : ''}`, () => buildNode(v, ctx));
      return;
    }
    mount('none', () => null);
  }
  return { update, layer, meta, refresh() { cur.key = null; } };
}

const lootKey = (v) => `${v.loot.kind}|${v.loot.title}|${(v.loot.items || v.loot.choices || []).map((i) => i.uid).join(',')}|${v.player.bag.filter(Boolean).length}|${Object.values(v.player.equip || {}).map((e) => (e ? e.uid : '-')).join(',')}`;
const svcKey = (v) => `${v.player.gold}|${v.player.bag.map((s) => (s ? s.uid + ':' + (s.count || 1) : '-')).join(',')}|${v.player.spells.map((s) => s.id + s.tl).join(',')}|${v.player.talentPoints}|${(v.node.stock || []).length}`;
const mapKey = (v, ctx) => `${v.zone.idx}|${v.zone.pos.row}|${v.zone.pos.lane}|${v.zone.exp ? `${v.zone.exp.pos}|${v.zone.exp.spyglass}|${spy.armed}|${leave.armed}` : ''}|${v.player.level}|${v.legal.travelOn}|${v.time}|${v.autoplay ? 'auto' : ''}${ctx.settings.get('autoWalk') ? 'walk' : ''}`; // R5-1 item 6: the autoplay line; R5-2c E1: its mode
/** The hub's contract state in the hub screen's key (prep): the offer, Reserve and the held contracts. */
const hubContractKey = (v) => (v.contracts ? `|${v.contracts.reserve}|${v.contracts.held}|${v.contracts.hub ? `${v.contracts.hub.kind}${v.contracts.hub.reserve}${v.contracts.hub.swap.join(',')}` : '-'}` : '');
/** The Spyglass (expedition.md 2.4; prep): armed from the map's button, the next node clicked is looked at (USE_SPYGLASS). */
const spy = { armed: false };
/**
 * Leaving a zone with held contracts of it (expedition.md 3.1: they expire; QA playtest 2026-11-11 finding 3): the Road or
 * the Bell first asks, naming them; armed holds the action type waiting for the answer.
 */
const leave = { armed: null };
/**
 * Blind panel 2026-11-13 (item 8): resting at the hub's Inn (or the camp's Campfire) with health and mana nearly full asks
 * first (4 tolls spent by a misclick, no undo). armed: the zone (or camp) where the ask is open.
 */
const innAsk = { armed: null };
/** R4-3 (draft): the rest place asked about on the map (its node id), or null. */
const restAsk = { armed: null };
/** R6-5 (design 5.2, draft): the far place whose path is drawn on the map (pinned by a click, else by a hover). */
const pathShown = { id: null, pinned: false };
/** R6-5 (design 5.2 and 11, draft): how long the pointer rests on a far place before its path is drawn, in ms. */
export const PATH_HOVER_MS = 500;
/** R6-5 (design 5.1, draft): the hero's place and the places next to it say "Dims in N tolls" from this many tolls before they dim. */
export const DIMS_TAG_TOLLS = 3;
/** R6-6 (draft): the vendor's old-gear list open (the list's uids, so a changed bag closes it), or null. */
const spareAsk = { armed: null };
/** R5-1 item 12 (draft): the dangerous elite asked about on the map (its node id), or null. */
const eliteAsk = { armed: null };
/**
 * R5-1 item 12 (draft; blind round 5 skipper: a level 3 rare elite on the 4th move of run 1, the same red Engage as every
 * fight, death): how dangerous an elite is for the hero, from its level against the hero's (the level colours' steps, hud.js
 * conColor: more than 2 power levels above is a hard fight, more than 4 deadly) and the danger cue's estimate; null when
 * it is not. { tier: 'hard' | 'deadly', gap (levels above the hero, the hero scale), hard (the cue's { lost, tries }) }.
 */
export function elitePeril(level, pLevel, hard = null) {
  const d = level - pLevel;
  const tier = d > 4 ? 'deadly' : d > 2 || (hard && hard.hard) ? 'hard' : null;
  return tier ? { tier, gap: Math.max(0, lv(level) - lv(pLevel)), hard: hard && hard.hard ? hard : null } : null;
}
/** Health and mana (a mana class) at INN_ASK_SHARE or more of their maximum: a rest would give almost nothing back. */
export const INN_ASK_SHARE = 0.9;
export const nearlyFull = (p) => !!p && p.hp >= INN_ASK_SHARE * p.maxHp && (p.res.kind !== 'mana' || p.res.cur >= INN_ASK_SHARE * p.res.max);
/** Esc or a new screen disarms the Spyglass and puts away the leave prompt and the Inn's ask; true when one was armed. */
export function disarmSpyglass() { const was = spy.armed || !!leave.armed || innAsk.armed != null || restAsk.armed != null || eliteAsk.armed != null || pathShown.pinned; pathShown.pinned = false; spy.armed = false; leave.armed = null; innAsk.armed = null; restAsk.armed = null; eliteAsk.armed = null; return was; }
/** The held contracts of this zone that leaving it expires (contractView status 'active'). */
export function expiringHere(v) { return v.contracts ? v.contracts.contracts.filter((c) => c.status === 'active' && !c.lost) : []; } // a contract the Dimming made impossible (R3-5, draft) has nothing left to lose
/** "2 contracts here will expire: Cull reedfolk (1 / 3 sites); Delve: The Harrow Cellars (0 / 1 site)". */
export function expiryText(list, content) {
  const n = list.length;
  return `${n === 1 ? '1 contract' : `${n} contracts`} here will expire: ${list.map((c) => `${contractTitle(c, content)} (${c.progress} / ${c.need} ${plural(c.need, 'place')})`).join('; ')}`;
}

// ------------------------------------------------------------------ class select
function buildCreate(ctx) {
  const d = ctx.data;
  const root = h('div#create');
  // Legacy (legacy.md 1.1, draft line): the hero keeps its level; the refund note (4.6) once, filled by updateCreate
  root.appendChild(h('div.ctitle', h('div.t1', 'A classic fantasy roguelike'), h('div.t2', 'Choose your hero'),
    h('div.t3', d.demo ? demoFill('heroIntro', { cap: d.demo.heroMax }) : legacyShown() ? `Your hero keeps its level, 1 to ${d.rules.heroMaxLevel}, from run to run. ${cap(numWord(d.rules.zoneCount))} zones, then Oruvath.` : `Level from 1 to ${d.rules.maxLevel} across ${numWord(d.rules.zoneCount)} zones, then face Oruvath.`),
    h('div.t4.refund.hidden'),
    // R7-3 (draft): a saved run that could not be loaded was cleared (filled by updateCreate; the line stays until a run starts)
    h('div.t4.savenote.hidden'),
    // the demo (demo.md 2.4, draft): storage blocked or missing: one line, and the game plays on without saving
    d.demo && !d.demo.canSave ? h('div.t4.nosave', DEMO_TEXT.cannotSave) : null));
  root.appendChild(buildResume(ctx));
  const classes = h('div.classes');
  for (const id of ['rogue', 'mage', 'hunter']) {
    const c = d.classes[id];
    const cv = heroPortrait(id);
    // Legacy (legacy.md 1.1; R.heroesView): the class's hero, its level and XP bar, or "New hero" (filled by updateCreate)
    const card = h('div.ccard.panel', { dataset: { cls: id }, style: { '--cc': c.color } }, cv, h('div.cc-t', h('div.cn', { style: { color: c.color } }, c.name), h('div.cr', c.role),
      h('div.chero.hidden', h('div.ch-l'), h('div.ch-xp', h('i')))));
    card.addEventListener('click', () => ctx.act({ type: 'SELECT_CLASS', classId: id }));
    classes.appendChild(card);
  }
  classes.appendChild(h('div.oathslot')); // Oaths (rules 11.5) once the profile owns them; filled by updateCreate
  const details = h('div.details.panel', h('div.wtitle', h('div.title.dname'), h('div.subtitle.drole')), h('div.body'));
  const name = h('input', { type: 'text', maxLength: 16, placeholder: 'Your name', spellcheck: false, 'aria-label': 'Character name' });
  name.addEventListener('change', () => { if (ctx.view.phase === 'CREATE') ctx.act({ type: 'SET_NAME', name: name.value }); });
  name.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { ctx.act({ type: 'SET_NAME', name: name.value }); name.blur(); } });
  const seed = h('input.seed', { type: 'text', placeholder: 'random', inputMode: 'numeric', 'aria-label': 'Run seed' });
  seed.addEventListener('keydown', (e) => e.stopPropagation());
  seed.addEventListener('change', () => { if (ctx.view.phase === 'CREATE') ctx.act({ type: 'SET_SEED', seed: seed.value.trim() === '' ? null : seed.value.replace(/\D/g, '') }); });
  const go = h('button.btn.primary.big', 'Enter the world');
  go.addEventListener('click', async () => {
    name.blur(); seed.blur();
    if (name.value) await ctx.act({ type: 'SET_NAME', name: name.value });
    if (seed.value.trim()) await ctx.act({ type: 'SET_SEED', seed: seed.value.replace(/\D/g, '') });
    ctx.act({ type: 'START_RUN' });
  });
  // Hall of Echoes (meta progression, rules 11): engine mode only (the mock has no profile)
  let echoes = null;
  if (d.meta) {
    echoes = h('button.btn.echoes', { type: 'button', 'aria-label': 'Echoes' }, h('i.eg'), h('b.n', '0'), h('span.l', 'Echoes'), h('span.badge.hidden'));
    echoes.addEventListener('click', () => { name.blur(); seed.blur(); ctx.ui.openMeta(); });
    tip(echoes, () => {
      const m = ctx.view.meta; if (!m) return null;
      const reach = reachCount(m.offers, m.echoes);
      return h('div', h('div.tt-name', 'Hall of Echoes'), h('div.tt-line.desc', d.demo ? 'Spend Echoes on lasting unlocks.' : 'Spend Echoes on lasting unlocks: stats, items in the drop pools, skills and more.'), // the demo: its hall sells none of the latter
        h('div.tt-line.num', `${fmtNum(m.echoes)} Echoes · ${numWord(reach)} ${plural(reach, 'unlock')} within reach`), h('div.tt-hint', 'Click to open'));
    });
  }
  // the map new runs get, said on class select only when it is not the default (D116: the expedition map with the start
  // camp): the Dev menu's "Classic map (old)" or ?classic=1, the expedition without the start camp (?expedition=1)
  const mode = h('div.modechip.hidden');
  tip(mode, () => h('div', h('div.tt-name', mode.textContent), h('div.tt-line', 'Kept for testing; new runs normally start at the start camp on the expedition map. Switch it in the Dev menu (World).')));
  // M3 (m3-onboarding.md 2.2): "Guided first run", on by default while the profile's guide is 'todo' (a new profile); off
  // starts a normal run and the guide counts as skipped (first-time hints stay on)
  const guide = h('button.toggle.guide.hidden', { type: 'button', role: 'switch', 'aria-checked': 'true', 'aria-label': 'Guided first run' }, h('span.sw'), h('span', 'Guided first run'));
  // R5-1 item 9 (draft; blind round 5 returning: a hint came with the switch off): off is "no teaching lines": the guide and the
  // first-time hints both go (Settings turns hints on again); switched back on, the hints come back with it
  guide.addEventListener('click', () => { const m = ctx.view.meta; if (!m) return; const on = !m.guided; if (ctx.coach && ctx.coach.setOff) ctx.coach.setOff(!on); ctx.act({ type: 'SET_GUIDE', on }); });
  tip(guide, () => h('div', h('div.tt-name', 'Guided first run'), h('div.tt-line', 'Zone 1 teaches the game as you play: one short line at a time. Skip it at any point.'), h('div.tt-line', GUIDE_OFF_LINE), h('div.tt-sub', 'Settings can play it again later.')));
  // the demo build (demo.md 2.3): no Seed field and no mode chip
  const demoBuild = !!(d.demo && d.demo.build);
  root.append(classes, details, h('div.bottom.panel', h('div.field', h('label', 'Name'), name), demoBuild ? null : h('div.field.seedf', h('label', 'Seed'), seed), demoBuild ? null : mode, echoes, guide, go));
  if (artStyle() === 'lantern' && !title.shown && !ctx.settings.instant) startTitle(root, ctx);
  return root;
}

/**
 * R7-3 (draft; blind round 7 returning, problem 1): the saved run on the title, its first choice. While a run is saved the
 * title shows only this panel (class select's cards, details and bar wait under #create.saved): "Continue: Rowan, Greywater
 * Fens, level 3" (Enter too), the line that the run is saved, and "New run", asked once: the second click ends the saved run
 * (as Abandon run ends it, as a death; the line says what a Legacy hero keeps, or that the Echoes are paid) and class select shows. Filled
 * by updateCreate (view.meta.saved).
 */
function buildResume(ctx) {
  const go = h('button.btn.primary.big.rs-go', { type: 'button', dataset: { resume: 'go' } }, ''); // its label: updateResume
  go.addEventListener('click', () => { go.blur(); ctx.act({ type: 'RESUME_RUN' }); });
  const nb = h('button.btn.small.rs-newb', { type: 'button', dataset: { resume: 'new' } }, RESUME_TEXT.newRun);
  const ask = h('div.rs-ask.hidden');
  nb.addEventListener('click', () => {
    const m = ctx.view.meta; if (!m || !m.saved) return;
    if (nb.dataset.resume !== 'sure') { nb.dataset.resume = 'sure'; nb.classList.add('danger'); nb.textContent = RESUME_TEXT.confirm; ask.textContent = m.saved.legacy ? RESUME_TEXT.askAbandon : RESUME_TEXT.askEchoes; ask.classList.remove('hidden'); return; }
    nb.disabled = true; ctx.act({ type: 'NEW_RUN' });
  });
  return h('div.resume.panel', { role: 'group', 'aria-label': 'Saved run' }, go, h('div.rs-saved', RESUME_TEXT.saved), h('div.rs-new', nb, ask));
}
/** R7-3: the saved run's panel and class select's state under it (view.meta.saved, savedNote). */
function updateResume(root, m) {
  const sv = m && m.saved ? m.saved : null;
  root.classList.toggle('saved', !!sv);
  const box = root.querySelector('.resume');
  if (box) {
    const key = sv ? JSON.stringify(sv) : '';
    if (box.dataset.key !== key) {
      box.dataset.key = key;
      if (sv) box.querySelector('.rs-go').textContent = continueLabel(sv);
      // a run the storage could not keep is kept until the page closes: no "saved" line then
      box.querySelector('.rs-saved').classList.toggle('hidden', !(sv && sv.stored));
      const nb = box.querySelector('.rs-newb'); nb.dataset.resume = 'new'; nb.disabled = false; nb.classList.remove('danger'); nb.textContent = RESUME_TEXT.newRun;
      const ask = box.querySelector('.rs-ask'); ask.textContent = ''; ask.classList.add('hidden');
    }
  }
  const note = root.querySelector('.ctitle .savenote');
  if (note) { const t = m && m.savedNote ? m.savedNote.text : ''; note.textContent = t; note.classList.toggle('hidden', !t); }
}

/**
 * Art overhaul A3 (Lantern only, draft): the title beat. Once a page load, class select opens looking up into the dusk sky
 * over the muster yard with the game's line large in it (no new words: the class select's own title), holds TITLE_HOLD s,
 * tilts down to the fire where the three heroes wait (TITLE_TILT_S s; scene.js titleBeat) while the panels come in. Any key
 * or click ends it at once (the tilt finishes in TITLE_SKIP_S s; the input is not passed on), and so does Instant speed or
 * any screen but class select. Reduced motion: no tilt, a shorter hold. The panels are hidden while it shows, so nothing
 * under the title can be clicked by mistake.
 */
const TITLE_HOLD = 1.2; const TITLE_TILT_S = 1.8; const TITLE_PANELS_AT = 2.4; const TITLE_SKIP_S = 0.5; const TITLE_CALM_HOLD = 1.4;
const title = { shown: false, end: null };
function startTitle(root, ctx) {
  title.shown = true;
  const calm = ctx.settings.reduceMotion; const scene = ctx.scene;
  root.classList.add('intro');
  if (!calm && scene && scene.titleBeat) scene.titleBeat(TITLE_HOLD, TITLE_TILT_S);
  let timer = 0;
  const panels = () => { window.removeEventListener('pointerdown', skip, true); window.removeEventListener('keydown', skip, true); root.classList.remove('intro'); };
  const end = (now) => {
    if (title.end !== end) return;
    title.end = null; clearTimeout(timer); panels();
    if (scene) { if (now || calm) scene.settle(); else scene.titleTilt(TITLE_SKIP_S); }
  };
  const skip = (e) => { if (e.type === 'keydown' && (e.repeat || ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key))) return; e.preventDefault(); e.stopPropagation(); end(false); };
  window.addEventListener('pointerdown', skip, true); window.addEventListener('keydown', skip, true);
  // the panels come in while the camera finishes its tilt; from then on a click is the player's own (it reaches the cards)
  timer = setTimeout(() => { panels(); timer = setTimeout(() => { if (title.end === end) title.end = null; }, Math.max(0, TITLE_HOLD + TITLE_TILT_S - TITLE_PANELS_AT) * 1000 + 50); }, (calm ? TITLE_CALM_HOLD : TITLE_PANELS_AT) * 1000);
  title.end = end;
}
/** End the title beat if it is on (now: the camera settles at once). */
function endTitle(now) { if (title.end) title.end(now); }

function updateCreate(root, v, ctx) {
  const d = ctx.data; const c = v.create; const cls = d.classes[c.classId];
  updateResume(root, v.meta); // R7-3: the saved run waiting on the title
  const mc = root.querySelector('.modechip'); const rm = ctx.bridge.runMode ? ctx.bridge.runMode() : {};
  const odd = rm.mapMode === 'rows' ? 'Classic map (old)' : rm.mapMode === 'expedition' && rm.prep === false ? 'Expedition map without start camp' : '';
  if (mc) { mc.textContent = odd; mc.classList.toggle('hidden', !odd); }
  root.querySelectorAll('.ccard').forEach((el) => el.classList.toggle('sel', el.dataset.cls === c.classId));
  const m = v.meta;
  // Legacy hero select (legacy.md 1.1; engine-api.md 15.4 heroesView): "Level 7 · Ash" and the XP bar, or "New hero"
  const heroes = m && m.legacy && m.heroes ? m.heroes : null;
  const heroOf = (id) => (heroes ? heroes[['rogue', 'mage', 'hunter'].indexOf(id)] || null : null);
  root.querySelectorAll('.ccard').forEach((el) => {
    const box = el.querySelector('.chero'); if (!box) return;
    box.classList.toggle('hidden', !heroes);
    if (!heroes) return;
    const hr = heroOf(el.dataset.cls);
    const named = hr && hr.name && hr.name.toLowerCase() !== String(hr.className).toLowerCase() ? hr.name : null;
    // Economy v2 (legacy.md 4.7 E6.4): the hero of the run just ended shows its levels as "Level 4 → 7" (content level_progress)
    const lr = m.lastRun; const went = econShown() && hr && lr && lr.classId === el.dataset.cls && lr.from != null && lr.from !== hr.level;
    const lvText = went ? econLine(d.content.texts, 'level_progress', { from: lr.from, to: hr.level }) : hr ? `Level ${hr.level}` : '';
    // the demo (demo.md 3.1, draft): a hero at the demo's cap reads "Level 7: the demo's highest" with a full XP bar
    const capped = !!(hr && hr.cap === 'demo' && d.demo);
    box.querySelector('.ch-l').textContent = hr ? `${capped ? capLevelText(ctx) : lvText}${named ? ` · ${named}` : ''}` : 'New hero';
    box.dataset.from = went ? String(lr.from) : '';
    box.dataset.cap = capped ? 'demo' : '';
    box.classList.toggle('new', !hr);
    const f = capped ? 1 : hr && hr.xpToNext ? Math.max(0, Math.min(1, hr.xp / hr.xpToNext)) : 0;
    box.querySelector('.ch-xp i').style.width = `${Math.round(f * 1000) / 10}%`;
    box.dataset.level = hr ? String(hr.level) : '';
    box.dataset.xp = hr ? `${hr.xp}/${hr.xpToNext}` : '';
  });
  // the refund of past Echoes (legacy.md 4.6), once: textContent, so the words are not swapped (draft line)
  const rf = root.querySelector('.ctitle .refund');
  // D160 (engine-api.md 15.5; draft line): the old hall refunded when Economy v2 first reads a version 3 profile
  if (rf) {
    const back = m && m.refund ? m.refund.back : 0; rf.classList.toggle('hidden', !back);
    rf.textContent = !back ? '' : m.refund.hall ? `The Legacy hall has new prices. The ${fmtNum(back)} Legacy points you had spent are back.` : `Echoes are now Legacy points. The ${fmtNum(back)} you had spent are back.`;
    rf.dataset.kind = back ? (m.refund.hall ? 'hall' : 'echoes') : '';
  }
  // an existing hero keeps its name: the name field is for a new hero only
  const nf = root.querySelector('.bottom .field:not(.seedf)'); if (nf) nf.classList.toggle('hidden', !!heroOf(c.classId));
  const gt = root.querySelector('.bottom .guide');
  if (gt) { const offer = !!(m && m.guideOffer); gt.classList.toggle('hidden', !offer); gt.classList.toggle('on', !!(m && m.guided)); gt.setAttribute('aria-checked', m && m.guided ? 'true' : 'false'); }
  // D150: a first run (no run in the profile, no Echoes yet) shows no Seed field and no Echoes button
  const first = !!(m && !(m.runs > 0) && !(m.echoes > 0));
  const sf = root.querySelector('.bottom .seedf'); if (sf) sf.classList.toggle('hidden', first);
  // Echoes button: the balance and how many unlocks it can buy (the engine's offers)
  const eb = root.querySelector('.bottom .echoes');
  if (eb) eb.classList.toggle('hidden', first);
  if (eb && m) {
    eb.querySelector('.n').textContent = fmtNum(m.echoes);
    const reach = reachCount(m.offers, m.echoes); const badge = eb.querySelector('.badge');
    badge.textContent = String(reach); badge.classList.toggle('hidden', !reach);
  }
  // Oaths (rules 11.5): only when the profile owns them (SET_OATH is legal)
  const slot = root.querySelector('.oathslot');
  const okey = m && m.oathsOwned ? JSON.stringify([c.oaths, m.next && m.next.oathMult]) : '';
  if (slot && slot.dataset.key !== okey) { slot.dataset.key = okey; clear(slot); if (okey) slot.appendChild(buildOaths(v, ctx)); }
  const det = root.querySelector('.details');
  // pets that need an unlock (Stormhawk) open after a purchase: part of the key
  const hr0 = heroOf(c.classId);
  const key = `${c.classId}|${c.petId}|${Object.values(d.pets).map((pd) => (pd.locked ? 1 : 0)).join('')}|${hr0 ? hr0.level : ''}`;
  if (det.dataset.key === key) return;
  det.dataset.key = key;
  det.querySelector('.dname').textContent = cls.name;
  det.querySelector('.dname').style.color = cls.color;
  det.querySelector('.drole').textContent = cls.role;
  const body = clear(det.querySelector('.body'));
  body.appendChild(h('div.blurb', cls.blurb));
  body.appendChild(h('dl.kv', h('dt', 'Resource'), h('dd', { energy: 'Energy and combo points', mana: 'Mana', focus: 'Focus, plus a pet' }[cls.resource]), h('dt', 'Basic attack'), h('dd', cls.basic.name), h('dt', 'Primary stat'), h('dd', cls.primary === 'agi' ? 'Agility' : 'Intellect')));
  // Legacy (legacy.md 1.6-1.7): a hero starts with every class spell its level allows (power level, heroesView `power`)
  const starts = Object.values(d.spells).filter((s) => s.cls === c.classId && (hr0 ? s.lvl <= hr0.power : s.lvl === 1) && !(s.fx && (s.fx.meta || s.fx.talent)));
  body.appendChild(h('div', h('div.subtitle', { style: { marginBottom: '.5rem' } }, hr0 ? 'Spells' : 'Starting spells'), h('div.startspells', starts.map((s) => tip(h('div.sp', h('img', { src: spellIcon(s.id, s), alt: '' }), s.name), () => h('div', h('div.tt-name', s.name), h('div.tt-line.desc', s.text)))))));
  if (c.classId === 'hunter') {
    const pets = h('div.pets');
    for (const [id, pd] of Object.entries(d.pets)) {
      const cv = document.createElement('canvas'); cv.width = 120; cv.height = 120;
      drawPortrait(cv.getContext('2d'), 120, petLook(id), 'beast', { bg1: '#2e3a26' });
      const pab = petAbilityIcon(id, PX.badge); // art A4 (draft): the companion's own ability, Lantern only
      const el = h('div.pet' + (c.petId === id ? '.sel' : '') + (pd.locked ? '.locked' : ''), cv, h('div.pn', pd.name), pab ? h('img.lg-petab', { src: pab, alt: '' }) : null);
      const unlockName = pd.meta && d.meta && d.meta.entries[pd.meta] ? d.meta.entries[pd.meta].name : null;
      tip(el, () => h('div', pab ? h('div.tt-head', h('img.tt-icon', { src: petAbilityIcon(id, PX.card), alt: '' }), h('div.tt-name', pd.name)) : h('div.tt-name', pd.name), h('div.tt-line.desc', pd.text), pd.locked ? h('div.tt-warn', unlockName ? `Unlock it with ${unlockName} in the Hall of Echoes.` : 'Unlocked in the Hall of Echoes.') : null), { avoid: '.pets .pet' }); // blind round 2 (tactician s0005-s0008): not over the other companions
      if (!pd.locked) el.addEventListener('click', () => ctx.act({ type: 'SELECT_PET', petId: id }));
      pets.appendChild(el);
    }
    body.appendChild(h('div', h('div.subtitle', { style: { marginBottom: '.5rem' } }, 'Companion'), pets));
  }
}

// ------------------------------------------------------------------ hub & camp
/**
 * A service card. heat: { ctx, action, v } adds the heat preview of the engine action (R.heatView next): the toll label
 * coloured by a new state, a tooltip with "1 toll, ends Smouldering" and the ghost marker on the meter while hovered.
 */
function svcCard(glyph, bg, name, meta, cost, used, onClick, heat = null, idle = false) {
  // D150 item 22: an idle card (the Trainer with nothing to teach) is greyed with its line and no toll: no click, no tolls spent
  if (idle && !used) return h('div.svc-card.off', { 'aria-disabled': 'true' }, h('img', { src: icon(glyph, bg), alt: '' }), h('div', h('div.nm', name), h('div.meta', meta)));
  const p = heat && !used ? heatOf(heat.v, heat.action) : null;
  const hrs = tollLabel(h('div.hrs', p ? tolls(p.time) : cost), p);
  const el = h('div.svc-card' + (used ? '.used' : ''), h('img', { src: icon(glyph, bg), alt: '' }), h('div', h('div.nm', name), h('div.meta', used ? 'Used this visit' : meta)), hrs);
  if (!used) el.addEventListener('click', onClick);
  if (p) {
    tip(el, () => h('div', h('div.tt-name', name), h('div.tt-line.desc', meta), previewBlock(heatOf(heat.ctx.view, heat.action) || p, heat.ctx, { tag: true })), { avoid: '.svc-card' }); // blind round 2 (skipper s0147): not over the other services
    ghostOn(el, heat.ctx, heat.action);
  }
  return el;
}

/**
 * The Inn (or the camp's Campfire): a service card; with health and mana nearly full (nearlyFull) its first click asks in
 * the card's own place ("Rest anyway?" with the tolls, Rest and Cancel), so nothing below it moves.
 */
function innCard(v, ctx, name, meta, used, heat) {
  const p = v.player; const hr = ctx.data.rules.time; const where = v.zone ? v.zone.idx : 'camp';
  const rest = () => { innAsk.armed = null; ctx.act({ type: 'HUB_SERVICE', service: 'inn' }); };
  if (innAsk.armed !== null && (innAsk.armed !== where || used || !nearlyFull(p))) innAsk.armed = null;
  if (innAsk.armed === null || used) {
    return svcCard('rest', 'fire', name, meta, tolls(hr.inn), used, () => { if (nearlyFull(p)) { innAsk.armed = where; ctx.ui.refreshScreens(); } else rest(); }, heat);
  }
  const hp = heatOf(v, heat.action); const cost = tolls(hp ? hp.time : hr.inn);
  const pc = (a, b) => `${Math.floor((100 * a) / Math.max(1, b))} %`;
  // demo blind round 1 C: the action the player chose (Rest) is the highlighted one, not Cancel
  const yes = btn(`Rest · ${cost}`, rest, '.primary'); yes.dataset.inn = 'rest';
  const no = btn('Cancel', () => { innAsk.armed = null; ctx.ui.refreshScreens(); }); no.dataset.inn = 'cancel';
  return h('div.svc-card.ask', { role: 'alertdialog', 'aria-label': `Rest at the ${name}?` }, h('img', { src: icon('rest', 'fire'), alt: '' }),
    h('div', h('div.nm', `Rest anyway?`), h('div.meta', `Health ${pc(p.hp, p.maxHp)}${p.res.kind === 'mana' ? `, mana ${pc(p.res.cur, p.res.max)}` : ''}: nearly full`)),
    h('div.ask-b', yes, no));
}

/**
 * The hub Trainer card's line (D144, engine-2026-11-13d UI need 1): what it teaches; that its lessons cost more gold than
 * the hero has (lessons or ranks offered, none the gold covers); or that it has nothing new yet and the level of the next
 * spell (R.trainerView `learn`, `train`, `next`, `useful`, through the bridge's view.trainer).
 */
export function trainerMeta(v) {
  const t = v.trainer;
  if (!t) return 'Learn and rank up spells';
  if (t.useful) return trainerWaitingShort(t) || 'Learn and rank up spells'; // blind round 2: "Waiting: 2 new spells, 1 rank"
  if ((t.learn && t.learn.length) || (t.train && t.train.length)) return 'Its lessons cost more gold than you have.';
  return t.next ? `Next spell at level ${lvLearn(t.next)}.` : 'Nothing new to learn.';
}
/**
 * D150 item 22 (engine-2026-11-14d UI need 10): the hub Trainer has nothing the gold covers (R.trainerView `useful` false,
 * the autoplay's own test): its card is greyed, no click, no toll.
 */
export const trainerIdle = (v) => !!(v.trainer && !v.trainer.useful);
/** The hub row's grey-out: nothing to teach and no talent spent yet (the same test the map's Trainer place uses). */
export const trainerGreyed = (v) => trainerIdle(v) && !Object.values((v.player && v.player.talents) || {}).some((x) => x > 0);
/**
 * R2-6 (draft): a Trainer place on the zone map with nothing to teach now (the hub row greys out the same way): the map shows
 * it before the click, as a dimmed place and a tooltip line. Only a place the player knows (`know` full) and has not used.
 */
export const idleTrainer = (n, v) => !!n && n.type === 'trainer' && !n.hub && !n.done && n.know === 'full' && trainerGreyed(v);
/** R3-6 (draft): a Trainer place already used, with a lesson waiting: it teaches once, so the lesson is taken at the hub's Trainer or at another Trainer place. */
export const trainerDoneLine = () => 'Used already: a Trainer place teaches once. What waits for you is taught at the hub\'s Trainer or at a Trainer place you have not used.';
/** The tooltip line of an idle map Trainer: "Nothing to train yet. Next spell at level 4." */
export const idleTrainerLine = (v) => { const m = trainerMeta(v); return /^Nothing/.test(m) ? m : `Nothing to train yet. ${m}`; };

const hubSwap = { swap: false }; // the hub offer's swap list stays open across the hub screen's rebuilds
function buildHub(v, ctx) {
  const z = v.zone; const p = v.player; const used = (v.hub && v.hub.used) || {}; const hr = ctx.data.rules.time;
  const el = h('div.side.panel' + (run1Shows.hours(v, ctx.data) ? '' : '.nohrs')); // R6-4: a demo first run's hub says no times before fight 3
  el.append(h('div.wtitle', h('div', h('div.title', { style: { fontSize: '2.4rem' } }, z.hubName), h('div.subtitle', `${z.name} · levels ${lv(z.band[0])}–${lv(z.band[1])}`))));
  // blind panel 2026-11-13 (item 5): a little tighter, so the offer and the three services fit at 1366x768 (style.css .side)
  const body = h('div.body.col', { style: { padding: '1rem 1.6rem 1.2rem', gap: '.6rem' } });
  if (z.hubText || z.blurb) body.appendChild(h('div', { style: { font: 'italic 1.4rem var(--font-title)', color: 'var(--ink-dim)', marginBottom: '.2rem' } }, z.hubText || z.blurb));

  // the hub's contract offer (expedition.md 3.6; prep) first: it is only open before leaving the hub
  if (hubSwap.z !== z.idx) { hubSwap.swap = false; hubSwap.z = z.idx; hubSwap.taken = null; }
  const offer = buildHubOffer(v, ctx, hubSwap);
  if (offer) body.appendChild(offer);
  // blind panel 2026-11-13 (item 8): the offer just taken leaves a note of the same height, so the cards under it stay where
  // the pointer is (the next click hit the Inn instead of the Trainer)
  else if (hubSwap.taken && hubSwap.taken.z === z.idx) body.appendChild(h('div.hubtaken', { style: { minHeight: `${hubSwap.taken.h}px` } }, h('div.hx-t', 'Contract taken'), h('div.hx-s', `${hubSwap.taken.title}: its marks are on the map and in your tracker.`)));
  const svc = (service) => ({ ctx, v, action: { type: 'SERVICE', service } });
  const trainerCard = svcCard('tome', 'arcane', 'Trainer', trainerMeta(v), tolls(hr.trainer), used.trainer, () => ctx.act({ type: 'HUB_SERVICE', service: 'trainer' }), svc('trainer'), trainerGreyed(v));
  // blind round 2 (casual re-run s0279): the card stands out while a new spell the gold covers waits there
  if (!used.trainer && v.trainer && v.trainer.useful && (v.trainer.learn || []).length) trainerCard.classList.add('waiting');
  body.append(
    trainerCard,
    svcCard('vendor', 'earth', 'Vendor', vendorMeta(v), tolls(hr.vendor), used.vendor, () => ctx.act({ type: 'HUB_SERVICE', service: 'vendor' }), svc('vendor')),
    innCard(v, ctx, 'Inn', 'Full rest and rested experience', used.inn, svc('inn')));
  if (p.talentPoints) body.appendChild(h('div.warn', { style: { fontSize: '1.25rem' } }, `You have ${p.talentPoints} unspent talent point${p.talentPoints > 1 ? 's' : ''}. Press N.`));
  const go = h('button.btn.primary.big', 'Set out');
  go.addEventListener('click', () => ctx.act({ type: 'LEAVE_HUB' }));
  // D163 (draft; engine-2026-11-20b recommendation 4): the toll carry-over on arrival in zone 2 or later, beside Set out (the
  // body has no room to spare with a contract offer at 1366x768), while the meter still reads the arrival figure (a
  // service's tolls change it; the log keeps the line)
  const arr = atArrival(v.heat) ? arrivalLine(v.heat) : '';
  el.append(scrollCue(body), h('div.sfoot', arr ? h('div.hubcarry', arr) : h('span'), go)); // D150 item 10: no "Tolls so far" (the Furnace's number is the one)
  return el;
}

function buildCamp(v, ctx) {
  const z = v.zone; const used = (v.hub && v.hub.used) || {}; const R = ctx.data.rules; const hr = R.time;
  const asc = v.camp ? v.camp.asc : null; // the engine's Ascendancy if the boss were faced now
  const el = h('div.side.panel');
  el.append(h('div.wtitle', h('div', h('div.title', { style: { fontSize: '2.4rem' } }, z.hubName), h('div.subtitle', `${z.name} · the final camp`))));
  const body = h('div.body.col', { style: { padding: '1rem 1.6rem 1.2rem', gap: '.6rem' } });
  body.appendChild(h('div', { style: { font: 'italic 1.4rem var(--font-title)', color: 'var(--ink-dim)' } }, z.blurb || ''));
  const svc = (service) => ({ ctx, v, action: { type: 'SERVICE', service } });
  body.append(
    svcCard('tome', 'arcane', 'Trainer', 'Last chance to train', tolls(hr.trainer), used.trainer, () => ctx.act({ type: 'HUB_SERVICE', service: 'trainer' }), svc('trainer')),
    svcCard('vendor', 'earth', 'Quartermaster', `Level ${lv(z.campLevel ?? R.maxLevel)} stock`, tolls(hr.vendor), used.vendor, () => ctx.act({ type: 'HUB_SERVICE', service: 'vendor' }), svc('vendor')),
    innCard(v, ctx, 'Campfire', 'Full rest before the fight', used.inn, svc('inn')),
    svcCard('grind', 'steel', 'Camp wave', `Fight a wave of level ${lv(z.campLevel ?? R.campGrindLevel)} enemies`, `${tolls(hr.grindWave)} a wave`, false, () => ctx.act({ type: 'CAMP_GRIND' }), { ctx, v, action: { type: 'CAMP_GRIND' } }));
  // what the tolls did to Oruvath (the bridge's v.camp: R.heatView's ascIfPar at the Camp); D150: no par or Ascendancy
  const kv = h('dl.kv', h('dt', 'Oruvath'),
    asc == null ? h('dd.muted', 'Unknown') : h('dd', { class: asc > 0 ? 'bad' : 'good' }, asc > 0 ? `+${Math.round(asc * 100)} % health and damage` : 'Base strength'));
  const go = h('button.btn.primary.big', 'Face Oruvath');
  go.addEventListener('click', () => ctx.act({ type: 'FIGHT_BOSS' }));
  el.append(scrollCue(body), h('div.sfoot', kv, go));
  return el;
}

// ------------------------------------------------------------------ zone map
export function buildMap(v, ctx, readOnly) {
  const z = v.zone; const p = v.player; const L = v.legal || {};
  if (z.exp) return buildExpMap(v, ctx, readOnly);
  const win = h('div.mapwin.panel');
  const nextName = z.idx < ctx.data.rules.zoneCount ? 'the next zone' : 'the camp';
  const ts = travelState(v);
  const label = { done: 'Travel on (zone done)', open: 'Travel on', early: 'Travel on early', locked: `Travel on at level ${ts.need}` }[ts.kind];
  const travel = h('button.btn' + (L.travelOn ? '.primary' : ''), { dataset: { travel: ts.kind } }, label);
  travel.disabled = !L.travelOn || readOnly;
  travel.addEventListener('click', () => ctx.act({ type: 'TRAVEL_ON' }));
  tip(travel, () => h('div', h('div.tt-name', 'Travel on'),
    h('div.tt-line.desc', `Leave ${z.name} for ${nextName}.${travelCost(z, ctx)} Leaving early skips the remaining rows: fewer tolls, but less loot and gold.`),
    h('div.tt-line', ts.under > 0 ? `Open from level ${ts.need}, ${numWord(ts.under)} ${plural(ts.under, 'level')} below the exit level ${ts.exit}, or after row ${ts.rows}.` : `Open from level ${ts.exit}, or after row ${ts.rows}.`),
    ts.kind === 'locked' ? h('div.tt-warn', `Reach level ${ts.need} or finish row ${ts.rows} first (you are level ${p.level}).`) : null,
    ts.kind === 'early' ? h('div.tt-warn', `You are under the exit level (${ts.exit}): the next zone starts above your level. More risk, more experience.`) : null,
    ts.kind === 'done' ? h('div.tt-hint', `Row ${ts.rows} is done: the road leads on.`) : null,
    readOnly ? null : previewBlock(heatOf(ctx.view, { type: 'TRAVEL_ON' }), ctx, { leaves: true })));
  if (!readOnly) ghostOn(travel, ctx, { type: 'TRAVEL_ON' });
  const head = h('div.mhead', h('div', h('div.title', z.name), h('div.subtitle', `Levels ${z.band[0]}–${z.band[1]} · ${z.blurb || ''}`)), h('div.row', readOnly ? closeBtn(ctx, 'map') : null, readOnly ? null : travel));
  const body = h('div.mbody.parchment');
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 1000 1000'); svg.setAttribute('preserveAspectRatio', 'none');
  body.appendChild(svg);
  // horizontal: hub on the left, the last row on the right; lanes top to bottom. Rows and lanes as the engine's map has them.
  const ROWS = z.rows.length; const LANES = ROWS ? z.rows[0].length : 0;
  const PX = (r) => 60 + (r * 880) / Math.max(1, ROWS); const PY = (l) => (LANES > 1 ? 200 + (l * 600) / (LANES - 1) : 500);
  const mid = (LANES - 1) / 2; // the hub sits level with the middle lane
  const line = (x1, y1, x2, y2, cls) => {
    const ln = document.createElementNS(svgNS, 'line');
    ln.setAttribute('x1', x1); ln.setAttribute('y1', y1); ln.setAttribute('x2', x2); ln.setAttribute('y2', y2);
    const st = { base: ['#7a5a30', 3, '10 12', 0.55], path: ['#9a2a1a', 6, '', 0.9], reach: ['#c8901a', 5, '2 10', 0.95] }[cls];
    ln.setAttribute('stroke', st[0]); ln.setAttribute('stroke-width', st[1]); ln.setAttribute('stroke-linecap', 'round'); ln.setAttribute('vector-effect', 'non-scaling-stroke');
    if (st[2]) ln.setAttribute('stroke-dasharray', st[2]); ln.setAttribute('opacity', st[3]);
    svg.appendChild(ln);
  };
  const path = z.path || [];
  const onPath = (r1, l1, r2, l2) => path.some((pp, i) => pp.row === r2 && pp.lane === l2 && (r1 === 0 ? i === 0 : path[i - 1] && path[i - 1].row === r1 && path[i - 1].lane === l1));
  const reachable = new Set(readOnly ? [] : (L.lanes || []).map((l) => `${z.pos.row + 1}:${l}`));
  for (let l = 0; l < LANES; l++) line(PX(0), PY(mid), PX(1), PY(l), onPath(0, null, 1, l) ? 'path' : z.pos.row === 0 && reachable.has(`1:${l}`) ? 'reach' : 'base');
  for (let r = 1; r < ROWS; r++) for (let l = 0; l < LANES; l++) for (const nl of [l - 1, l, l + 1]) {
    if (nl < 0 || nl >= LANES) continue;
    const cls = onPath(r, l, r + 1, nl) ? 'path' : (z.pos.row === r && z.pos.lane === l && reachable.has(`${r + 1}:${nl}`)) ? 'reach' : 'base';
    line(PX(r), PY(l), PX(r + 1), PY(nl), cls);
  }
  // hub node
  const hub = h('div.mnode.hubnode' + (z.pos.row === 0 ? '.here' : '.visited'), { style: { left: `${PX(0) / 10}%`, top: `${PY(mid) / 10}%` } }, h('div.ring', h('img', { src: nodeIcon('hub'), alt: '' })), h('div.cl', { style: { color: '#f0e0c0' } }, 'Hub'));
  tip(hub, () => h('div.tt-node', h('div.tt-name', z.hubName), h('div.tt-sub', 'Zone hub: trainer, vendor and inn')));
  body.appendChild(hub);
  for (let r = 1; r <= ROWS; r++) for (let l = 0; l < LANES; l++) {
    const n = z.rows[r - 1][l];
    const reach = reachable.has(`${r}:${l}`);
    const here = z.pos.row === r && z.pos.lane === l;
    const closed = !n.visited && !reach && r <= z.pos.row;
    const el = h('button.mnode' + (reach ? '.reach' : '') + (n.visited ? '.visited' : '') + (here ? '.here' : '') + (closed ? '.closed' : ''), { style: { left: `${PX(r) / 10}%`, top: `${PY(l) / 10}%` }, 'aria-label': `${NODE_NAME[n.type]} level ${n.cl}`, dataset: { row: r, lane: l } },
      h('div.ring', h('img', { src: nodeIcon(n.type), alt: '' })), h('div.cl', { style: { color: NO_FIGHT.has(n.type) ? NEUTRAL : conColor(n.cl, p.level) } }, NO_FIGHT.has(n.type) ? NODE_NAME[n.type] : `${NODE_NAME[n.type]} ${n.cl}`));
    if (here) el.appendChild(flagSvg());
    // heat (H.4): a reachable node's tolls, in the colour of the state it ends in when that is a new one; a visited node
    // entered Hot or Scorched keeps a mark of what it paid
    const act = { type: 'CHOOSE_NODE', lane: l };
    const hp = reach && !readOnly ? heatOf(v, act) : null;
    if (hp) el.appendChild(tollLabel(h('div.mhrs', `${tolls(hp.time)}${hp.perWave ? '/wave' : ''}`), hp));
    if (n.visited && n.heat && ctx.data.rules.heat && (ctx.data.rules.heat.gain[n.heat] > 0 || ctx.data.rules.heat.rarityUp[n.heat] > 0)) el.appendChild(h('div.mheat', { dataset: { hs: n.heat } }));
    if (reach) el.addEventListener('click', () => ctx.act(act));
    tip(el, () => nodeTip(n, v, ctx, reach, reach && !readOnly ? heatOf(ctx.view, act) : null));
    if (hp) ghostOn(el, ctx, act);
    body.appendChild(el);
  }
  const legend = h('div.mlegend', Object.keys(NODE_NAME).map((t) => h('span', h('img', { src: nodeIcon(t), alt: '' }), NODE_NAME[t])));
  // row ruler
  for (let r = 1; r <= ROWS; r++) body.appendChild(h('div.mrow', { style: { left: `${PX(r) / 10}%` } }, `${r}`));
  const sq = ctx.data.rules.storyQuests;
  const story = h('div.dim', { style: { fontSize: '1.2rem', whiteSpace: 'nowrap' } }, `Story ${Math.min(sq, z.questsDone)}/${sq}`);
  win.append(head, body, h('div.mfoot', legend, story));
  if (readOnly) win.id = 'win-map';
  return win;
}
// ------------------------------------------------------------------ the fog map (expedition.md 4-6, 9.2; M2b 2b.6)
// Everything drawn comes from mapView (zone.exp, engine-api.md 10.3): rings, edges, every node's fog state, regions
// where `region` is given, landmarks, the Dimming (dimmed, dimsIn, dim.front), site marks and moves. Nothing else of the
// zone is read; the Shardfall's hop distances are counted on mapView's own edges (the skeleton is always visible, 5.1).
const SVGNS = 'http://www.w3.org/2000/svg';
const REGION_TINT = { wilds: '#7fa646', road: '#c8913c', haunt: '#8a6cc0', steads: '#e0bc52' };
/** Art overhaul A4 (draft): the region washes under Lantern: moss, clay, ash slate, wheat; the haunt leaves violet, the Dimming's alone (D120). */
const REGION_TINT_LANTERN = { wilds: '#8fa35e', road: '#c79a5e', haunt: '#8592a0', steads: '#dcbc66' };
const regionTint = (kind) => (artStyle() === 'lantern' ? REGION_TINT_LANTERN : REGION_TINT)[kind] || '#a08a60';
const REGION_FEEL = { wilds: 'Wilds: beasts, open country', road: 'Road country: bandits and waystations', haunt: 'Haunt: ruins, casters and shrines', steads: 'Steads: farms, villages and rest' };
const XR = [0, 138, 262, 376]; // ring radii in the disc's 1000 units
/** The colour of a Road's post line (newcomer check 2026-11-15): open, closed (the guided zone, D142), Dimmed. */
const ROAD_LINE = { open: '#c98a3e', closed: '#a0705a', dimmed: '#9b7cf0' };
const XCELL = [[0, 66], [66, 200], [200, 320], [320, 468]]; // each ring's band of the disc
const LANTERN_MAP_DEFS = '<filter id="xf-lwash" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="11" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="16"/><feGaussianBlur stdDeviation="1.2"/></filter>'
  + '<filter id="xf-lsoak" x="-30%" y="-30%" width="160%" height="160%"><feTurbulence type="fractalNoise" baseFrequency=".02" numOctaves="3" seed="5" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="34"/><feGaussianBlur stdDeviation="5"/></filter>'
  + '<pattern id="xp-lhatch" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><rect width="14" height="14" fill="#efe2c2"/><path d="M0 7 H14" stroke="#9a8460" stroke-width="1.3" opacity=".45"/></pattern>'
  // art overhaul A4 (draft): uncharted land cross-hatched, land seen from afar hatched one way (R7: the fog by line, not
  // only by tone); the Dimming a violet halo round a near-black void that puts the paper's specks out (the Nocturne language)
  + '<pattern id="xp-lxhatch" width="13" height="13" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><rect width="13" height="13" fill="#e9dbb8"/><path d="M0 6.5 H13 M6.5 0 V13" stroke="#7d6646" stroke-width="1.25" opacity=".5"/></pattern>'
  + '<pattern id="xp-lvoid" width="46" height="46" patternUnits="userSpaceOnUse"><rect width="46" height="46" fill="#221636"/><circle cx="9" cy="12" r="1.3" fill="#b9a6e8" opacity=".55"/><circle cx="31" cy="7" r=".9" fill="#d9ccf6" opacity=".5"/><circle cx="38" cy="33" r="1.4" fill="#9f88d8" opacity=".45"/><circle cx="17" cy="37" r=".8" fill="#d9ccf6" opacity=".45"/></pattern>'
  + '<filter id="xf-lhalo" x="-40%" y="-40%" width="180%" height="180%"><feTurbulence type="fractalNoise" baseFrequency=".02" numOctaves="3" seed="5" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="34"/><feGaussianBlur stdDeviation="11"/></filter>';
const svgEl = (tag, attrs = {}, parent = null) => { const e = document.createElementNS(SVGNS, tag); for (const [k, x] of Object.entries(attrs)) e.setAttribute(k, x); if (parent) parent.appendChild(e); return e; };
const polar = (r, deg) => { const a = (deg * Math.PI) / 180; return [500 + r * Math.cos(a), 500 + r * Math.sin(a)]; };
/** A node's cell: the annular sector of its ring between the half-steps to its ring neighbours (the hub: a disc). */
function cellPath(ring, angle, step) {
  const [r0, r1] = XCELL[ring];
  if (ring === 0) return `M${500 - r1} 500 a${r1} ${r1} 0 1 0 ${2 * r1} 0 a${r1} ${r1} 0 1 0 ${-2 * r1} 0 Z`;
  const a0 = angle - step / 2 - 0.6; const a1 = angle + step / 2 + 0.6; const large = a1 - a0 > 180 ? 1 : 0;
  const [x0, y0] = polar(r1, a0); const [x1, y1] = polar(r1, a1); const [x2, y2] = polar(r0, a1); const [x3, y3] = polar(r0, a0);
  return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r1} ${r1} 0 ${large} 1 ${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)} A${r0} ${r0} 0 ${large} 0 ${x3.toFixed(1)} ${y3.toFixed(1)} Z`;
}
/** Hops from `from` on the view's edges (breadth first). */
function hopsFrom(mv, from) {
  const nb = mv.nodes.map(() => []);
  for (const [a, b] of mv.edges) { nb[a].push(b); nb[b].push(a); }
  const d = mv.nodes.map(() => Infinity); d[from] = 0; const q = [from];
  while (q.length) { const x = q.shift(); for (const y of nb[x]) if (d[y] === Infinity) { d[y] = d[x] + 1; q.push(y); } }
  return d;
}
/** The circular mean of angles (degrees). */
function meanAngle(list) { let x = 0; let y = 0; for (const a of list) { x += Math.cos((a * Math.PI) / 180); y += Math.sin((a * Math.PI) / 180); } return (Math.atan2(y, x) * 180) / Math.PI; }
/** Where a Road leads: the next zone's name (zone 6's: the Camp). */
function roadTo(v, ctx) {
  if (atDemoExit(v, ctx)) return DEMO_TEXT.roadSign; // the demo (demo.md 4.3, draft): zone 2's Roads lead to the demo's end
  const zs = ctx.data.zones || []; const z = v.zone.idx;
  if (zs[z] && zs[z].name) return zs[z].name;
  return (ctx.data.camp && ctx.data.camp.name) || 'the Camp';
}
/** Demo blind round 1 C: what follows this zone: 'demo' (the demo ends), 'next' (a zone), 'camp' (the Camp). */
function exitKind(v, ctx) {
  if (atDemoExit(v, ctx)) return 'demo';
  const zs = ctx.data.zones || [];
  return zs[v.zone.idx] && zs[v.zone.idx].name ? 'next' : 'camp';
}
/** The fog state of a node: 'seen' (in sight now), 'known' (seen before, or its type known), 'unknown'. */
function fogState(n, mv) { return n.hub ? 'seen' : n.know === 'full' ? (n.hops <= mv.vision.radius ? 'seen' : 'remembered') : n.know === 'type' ? 'typed' : 'unknown'; }

/**
 * The expedition zone map (rules 1.9, engine-api.md 10.3; expedition.md 9.2): the zone disc with its rings, paths,
 * region tints and names (where mapView gives a node's region), the Roads as signposts on the rim with the zone they lead
 * to, the Shardfall as a cracked star, the Dimming as a dark wash over Dimmed nodes with "dims in N" on every node within
 * two hops of its front, fog (seen, remembered, type only, unknown), contract site marks, the player's node and the moves
 * (MOVE on a click, PASS_THROUGH in the list). Every move shows its heat preview (MOVE, PASS_THROUGH, TAKE_ROAD, RING_BELL).
 */
function buildExpMap(v, ctx, readOnly) {
  const z = v.zone; const mv = z.exp; const p = v.player;
  pathShown.id = null; pathShown.pinned = false; // R6-5: a new map shows no path until a far place is clicked or rested on
  // R6-4 (design 4.2, draft): in a demo first run each term shows on its own screen (onboarding.js shows)
  const stage = { hours: run1Shows.hours(v, ctx.data), dimming: run1Shows.dimming(v, ctx.data), regions: run1Shows.regions(v, ctx.data), roads: run1Shows.roads(v, ctx.data) };
  if (stage.hours && !readOnly) run1Shows.noteHours(v, ctx.data);
  const win = h('div.mapwin.panel.expmap' + (spy.armed && !readOnly ? '.spying' : ''));
  const acts = [];
  // demo blind round 1 C (draft): the Bell's button says where it takes you and what its number is
  const ek = exitKind(v, ctx);
  if (!readOnly && mv.onRoad) acts.push(['Take the Road', { type: 'TAKE_ROAD' }]);
  // demo.md 1.2a (R2-1, draft): the zone 2 Bell reads "End the demo run" (or "End this run early") and looks unlike zone 1's
  const demoBell = bellLabelDemo(v, ctx);
  if (!readOnly && mv.bell && !mv.bell.hidden && mv.bell.charges > 0) acts.push([demoBell || bellLabel(mv.bell.charges, ek, roadTo(v, ctx)), { type: 'RING_BELL' }]);
  const meNode = mv.nodes[mv.pos];
  const expiring = readOnly ? [] : expiringHere(v);
  // blind panel 2026-11-13 (item 8): the Bell (one charge a run, it leaves the zone) always asks first; a Road asks when
  // contracts of this zone would expire
  // the demo (demo.md 1.3): leaving its last zone ends the run, so the Road asks there too (one dialog, with the demo's line)
  const demoExit = atDemoExit(v, ctx);
  const roadEarly = demoEarly(v, ctx); // R3-5: a Road here ends the run early
  const fin = !readOnly && finaleOpen(v, ctx) ? finaleOf(v) : null; // R5-2b C (draft): every way out leads to the finale's boss first
  const asks = (type) => type === 'RING_BELL' || expiring.length > 0 || demoExit;
  if (leave.armed && (readOnly || !asks(leave.armed) || !acts.some(([, a]) => a.type === leave.armed))) leave.armed = null;
  const btns = acts.map(([label, a]) => {
    const b = btn(label, () => { if (asks(a.type) && leave.armed !== a.type) { leave.armed = a.type; ctx.ui.refreshScreens(); return; } leave.armed = null; ctx.act(a); }, a.type === 'TAKE_ROAD' && !roadEarly ? '.primary' : '');
    b.dataset.leave = a.type;
    if (demoBell && a.type === 'RING_BELL') { b.classList.add('demoexit'); if (demoEarly(v, ctx)) b.classList.add('early'); }
    // demo blind round 3 R3-5 (draft): in the demo's last zone before the demo end, a Road ends the run early like the Bell: muted, not primary
    if (roadEarly && a.type === 'TAKE_ROAD') b.classList.add('demoexit', 'early');
    // demo blind round 1 C (draft): the Bell's and the Road's tips differ: where each takes you, the Bell's charges (its
    // button's number), that a Road needs none, and a Dimming fight that comes first, before the click
    const bell = a.type === 'RING_BELL';
    tip(b, () => {
      if (leave.armed === a.type) return null; // R3-6 (draft): the open question says all of it (tolls, fight, charges); no second copy beside it
      const p = heatOf(ctx.view, a); const where = bell ? (fin ? demoFill('bellFinaleWhere', { short: shortName(fin.boss) }) : bellLine(ek, roadTo(v, ctx))) : roadLine(ek, roadTo(v, ctx)); // R6-5: the Bell with the finale open
      const fl = bell ? leaveFightLine(p, !!(meNode && meNode.dimmed)) : '';
      return h('div', h('div.tt-name', bell ? EXIT_WORDS.bellTitle : EXIT_WORDS.roadTitle),
        demoExit && told(ctx, 'demoLeave', a.type) ? h('div.tt-line.demo-leave', demoLeaveLine(ctx, v)) : null, where ? h('div.tt-line.lw-where', where) : null,
        bell && !demoBell ? h('div.tt-sub.lw-charges', bellCharges(mv.bell.charges)) : null, // R5-1 item 8: the Road's "no charge" is in its diff line // demo.md 1.2a: the zone 2 Bell's label has no number to explain
        h('div.tt-line.lw-diff', demoExit ? (fin ? EXIT_WORDS.sameFinale.replace('{boss}', fin.boss) : EXIT_WORDS.sameDemo) : bell ? EXIT_WORDS.bellDiff : EXIT_WORDS.roadDiff), // R5-1 item 8 (draft); R5-2b C: the finale
        fl ? h('div.tt-warn.lw-fight', fl) : null,
        expiring.length ? h('div.tt-warn', `${expiryText(expiring, ctx.data.content)}. No reward.`) : null, previewBlock(p, ctx),
        asks(a.type) ? h('div.tt-hint', 'Click, then confirm') : null);
    }, { avoid: '.expmap .xside .xpanel' }); // blind round 2 (tactician s0183): the Bell's tip not over Regions
    return ghostOn(b, ctx, a);
  });
  // the Spyglass (expedition.md 2.4; prep): arm it, then click any node: it and its neighbours come into full view, no tolls
  if (!readOnly && mv.spyglass > 0) {
    const sb = btn(spy.armed ? 'Choose a place…' : `Spyglass (${mv.spyglass})`, () => { spy.armed = !spy.armed; ctx.ui.refreshScreens(); }, spy.armed ? '.primary.spyon' : '');
    sb.dataset.spyglass = String(mv.spyglass);
    tip(sb, () => h('div', h('div.tt-name', 'Spyglass'), h('div.tt-line', 'Look at any place in the zone, however far: it and its neighbours come into full view. Costs no tolls.'),
      h('div.tt-sub', `${mv.spyglass} ${plural(mv.spyglass, 'look')} left`), h('div.tt-hint', spy.armed ? 'Click a place on the map · Esc or this button to stop' : 'Click, then click a place')));
    btns.unshift(sb);
  } else if (spy.armed) spy.armed = false;
  const dm = mv.dim || {}; const off = !!dm.off;
  // R5-1 item 6 (draft; blind round 5 skipper: sat on the map with Autoplay on, waiting): while Autoplay is on, the map says
  // in one line that it plays the fights and the player picks the next place
  // R5-2c E1 (draft): the line names the mode, and its button switches it (settings autoWalk, kept between runs)
  const walk = !!ctx.settings.get('autoWalk');
  const modeBtn = () => { const b = btn(walk ? AUTO_MODE.fights : AUTO_MODE.walk, () => { ctx.settings.set('autoWalk', !walk); }, '.small.mauto-mode'); tip(b, () => h('div', h('div.tt-name', walk ? AUTO_MODE.fights : AUTO_MODE.walk), h('div.tt-line', walk ? 'Autoplay plays the fights; you pick each place.' : AUTO_WALK_LINE))); return b; };
  // R6-5 (design 5.4, draft; blind round 6: the map moved about 20 px when the line came, a missed click): the line has a slot
  // of its own height whether Autoplay is on or not, so the map never moves
  const autoLine = readOnly ? null : v.autoplay ? h('div.mauto', { role: 'note' }, walk ? AUTO_WALK_LINE : AUTO_MAP_LINE, ' ', modeBtn()) : h('div.mauto.empty', { 'aria-hidden': 'true' });
  win.appendChild(h('div.mhead', h('div', h('div.title', z.name), h('div.subtitle', `Levels ${lv(z.band[0])}–${lv(z.band[1])}`), readOnly ? null : demoProgress(v, ctx) || zoneGoalChip(v, ctx), autoLine), h('div.row', readOnly ? closeBtn(ctx, 'map') : null, ...btns)));
  if (leave.armed) {
    const a = { type: leave.armed }; const road = a.type === 'TAKE_ROAD';
    // demo blind round 1 C (skipper item 22, s0261, s0352): the action the player chose is the highlighted one, not Stay
    // R5-2b C (draft): with the finale open both ways out go to its boss first: "Face Gulmar"
    const go = btn(fin ? demoFill('bellFinale', { short: shortName(fin.boss) }) : road ? (expiring.length ? 'Take the Road anyway' : 'Take the Road') : demoBell || (expiring.length ? 'Ring the Bell anyway' : 'Ring the Bell'), () => { leave.armed = null; ctx.act(a); }, '.primary');
    go.dataset.go = a.type;
    const stay = btn('Stay', () => { leave.armed = null; ctx.ui.refreshScreens(); });
    // section 7 (D150): the tolls and the fight that comes first are the engine's preview of the ring (RING_BELL), as on its tooltip
    const bp = !road ? heatOf(v, a) : null;
    const fight = !road ? leaveFightLine(bp, !!(meNode && meNode.dimmed)) : ''; // demo blind round 1 C (skipper item 7)
    // R4-4 (draft): "End the demo run?" has no charge or toll line (the run ends, neither matters); the other Bell asks keep it
    const bell = !road && !demoExit && mv.bell && !mv.bell.hidden ? h('div.lw-l.lw-bell', `The Homeward Bell takes you to the hub of ${roadTo(v, ctx)}. ${bp ? costText(bp) : `Costs ${tolls(mv.bell.channelTime)}.`} ${mv.bell.charges === 1 ? 'This is your last Bell charge.' : `${mv.bell.charges} Bell charges left this run.`} No way back to ${z.name}.`) : null;
    // demo.md 1.2a (R2-1, draft): in the demo's last zone the question names what the leave does
    const ask = demoExit ? (fin ? demoFill('askFinale', { boss: fin.boss }) : DEMO_TEXT[demoEarly(v, ctx) ? 'askEarly' : 'askDone']) : road ? `Leave ${z.name}?` : 'Ring the Homeward Bell?';
    // demo blind round 2 R2-4 (draft): the fight the Bell starts first, its enemies and threat (the engine's own step on a
    // copy, the bridge's bellFight), and that autoplay and fast speed pause for it
    const bf = !road ? bellFightInfo(ctx.bridge.bellFight ? ctx.bridge.bellFight() : null, lv) : null;
    const foes = bf ? h('div.lw-l.lw-foes', { dataset: { threat: bf.threat } }, bf.text, ' ', h('b.lw-threat', `Threat: ${bf.word}.`), ' ', h('span.lw-pause', BELL_FIGHT_PAUSE)) : null;
    win.appendChild(h('div.leavewarn' + (demoExit ? '.demoexit' : '') + (demoEarly(v, ctx) ? '.early' : ''), { role: 'alertdialog', 'aria-label': ask },
      h('div.lw-t', ask), foes || (fight ? h('div.lw-l.lw-fight', fight) : null), bell,
      demoExit ? h('div.lw-l.lw-demo', demoLeaveLine(ctx, v)) : null,
      expiring.length ? h('div.lw-l', `${expiryText(expiring, ctx.data.content)}. They pay nothing once expired.`) : null,
      h('div.row.lw-b', go, stay, h('span.muted', 'Esc: stay'))));
  }

  // R4-3 (draft): the rest place's ask (restAsk), in the leave ask's place: Rest, Pass through when it can be, Stay
  if (leave.armed || readOnly) restAsk.armed = null;
  if (restAsk.armed != null) {
    const rn = mv.nodes[restAsk.armed]; const rm = mv.moves.find((x) => x.nodeId === restAsk.armed);
    if (!rn || !rm || !restAsks(rn, rm, p)) restAsk.armed = null;
    else {
      const ra = { type: 'MOVE', nodeId: rn.id }; const pa = { type: 'PASS_THROUGH', nodeId: rn.id };
      const rp = heatOf(v, ra); const pp = heatOf(v, pa);
      const cost = tolls(rp ? rp.time : rm.time);
      const pc = (a, b) => `${Math.floor((100 * a) / Math.max(1, b))} %`;
      const yes = btn(`Rest · ${cost}`, () => { restAsk.armed = null; ctx.act(ra); }, '.primary'); yes.dataset.rest = 'rest';
      const pass = rm.passTime != null ? btn(`Pass through · ${tolls(pp ? pp.time : rm.passTime)}`, () => { restAsk.armed = null; ctx.act(pa); }) : null;
      if (pass) pass.dataset.rest = 'pass';
      const stay = btn('Stay', () => { restAsk.armed = null; ctx.ui.refreshScreens(); }); stay.dataset.rest = 'stay';
      win.appendChild(h('div.leavewarn.restask', { role: 'alertdialog', 'aria-label': 'Rest here?', dataset: { node: rn.id } }, h('div.lw-t', 'Rest here?'),
        h('div.lw-l', `Health ${pc(p.hp, p.maxHp)}${p.res.kind === 'mana' ? `, mana ${pc(p.res.cur, p.res.max)}` : ''}: you are nearly whole. Resting costs ${cost}.`),
        h('div.row.lw-b', yes, pass, stay, h('span.muted', 'Esc: stay'))));
    }
  }

  // R5-1 item 12 (draft): the dangerous elite's ask, in the leave ask's place: Fight it (danger red, D120), Pass through, Not now
  if (leave.armed || readOnly || restAsk.armed != null) eliteAsk.armed = null;
  if (eliteAsk.armed != null) {
    const en = mv.nodes[eliteAsk.armed]; const em = mv.moves.find((x) => x.nodeId === eliteAsk.armed);
    const pr = en && em ? elitePeril(nodeLevel(en), p.level, ctx.bridge.hardFight ? ctx.bridge.hardFight(en.id) : null) : null;
    if (!pr) eliteAsk.armed = null;
    else {
      const ea = { type: 'MOVE', nodeId: en.id }; const pa = { type: 'PASS_THROUGH', nodeId: en.id };
      const ep = heatOf(v, ea); const pp = heatOf(v, pa);
      const go = btn(ELITE_ASK.go, () => { eliteAsk.armed = null; ctx.act(ea); }, '.dangergo'); go.dataset.elite = 'fight';
      const pass = em.passTime != null && !en.barred ? btn(`Pass through · ${tolls(pp ? pp.time : em.passTime)}`, () => { eliteAsk.armed = null; ctx.act(pa); }) : null;
      if (pass) pass.dataset.elite = 'pass';
      const no = btn(ELITE_ASK.no, () => { eliteAsk.armed = null; ctx.ui.refreshScreens(); }); // not .primary: red is danger's alone (D120) in today's theme no.dataset.elite = 'no';
      win.appendChild(h('div.leavewarn.eliteask', { role: 'alertdialog', 'aria-label': ELITE_ASK.title, dataset: { node: en.id, tier: pr.tier } }, h('div.lw-t', ELITE_ASK.title),
        h('div.lw-l.lw-peril', perilLine(pr, lv(nodeLevel(en)), lv(p.level))),
        pr.hard ? h('div.lw-l', hardLine(pr.hard)) : null,
        h('div.lw-l.muted', `${ELITE_ASK.costs} ${tolls(ep ? ep.time : em.time)}.`),
        h('div.row.lw-b', no, pass, go, h('span.muted', 'Esc: not now'))));
    }
  }

  // ---- the disc
  const disc = h('div.xdisc');
  const svg = svgEl('svg', { viewBox: '0 0 1000 1000', class: 'xsvg' });
  disc.appendChild(svg);
  const defs = svgEl('defs', {}, svg);
  defs.innerHTML = '<radialGradient id="xg-land" cx="50%" cy="46%" r="55%"><stop offset="0" stop-color="#e9d6a8"/><stop offset=".62" stop-color="#d6bb84"/><stop offset=".9" stop-color="#a98552"/><stop offset="1" stop-color="#6e5130"/></radialGradient>'
    + '<radialGradient id="xg-dim" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#140a26" stop-opacity=".95"/><stop offset=".7" stop-color="#1e1038" stop-opacity=".85"/><stop offset="1" stop-color="#2a1650" stop-opacity="0"/></radialGradient>'
    + '<filter id="xf-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter>'
    + '<filter id="xf-mist" x="-30%" y="-30%" width="160%" height="160%"><feTurbulence type="fractalNoise" baseFrequency=".012" numOctaves="3" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="38"/><feGaussianBlur stdDeviation="7"/></filter>'
    + '<filter id="xf-ink" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="3" result="g"/><feColorMatrix in="g" type="matrix" values="0 0 0 0 .35  0 0 0 0 .24  0 0 0 0 .12  0 0 0 .22 0" result="gc"/><feComposite in="gc" in2="SourceGraphic" operator="in"/></filter>'
    + '<clipPath id="xc-disc"><circle cx="500" cy="500" r="468"/></clipPath>';
  // the Lantern proof slice (data-art="lantern", draft; docs/art/proof-slice-2026-11-25.md): a gouache wash edge, a violet
  // soak for the Dimming and a pencil hatch for uncharted land, used by the lantern rules of tokens.css only
  if (artStyle() === 'lantern') defs.insertAdjacentHTML('beforeend', LANTERN_MAP_DEFS);
  // land: the painted parchment disc, a grain over it, the rim
  svgEl('circle', { cx: 500, cy: 500, r: 482, fill: '#3a2814', opacity: 0.55, filter: 'url(#xf-soft)' }, svg);
  svgEl('circle', { cx: 500, cy: 500, r: 468, fill: 'url(#xg-land)' }, svg);
  svgEl('circle', { cx: 500, cy: 500, r: 468, fill: token('--shade'), filter: 'url(#xf-ink)' }, svg);
  const per = {}; for (const n of mv.nodes) per[n.ring] = (per[n.ring] || 0) + 1;
  const step = (ring) => 360 / Math.max(1, per[ring] || 1);
  // regions: a soft tint on every node whose region the view gives (seen, or Region Charts); names on the rim
  const gReg = svgEl('g', { 'clip-path': 'url(#xc-disc)', filter: 'url(#xf-soft)', opacity: 0.66, class: 'xregions' }, svg);
  const regAngles = new Map();
  for (const n of mv.nodes) {
    if (n.hub || n.region == null || !mv.regions[n.region]) continue;
    svgEl('path', { d: cellPath(n.ring, n.angle, step(n.ring)), fill: regionTint(mv.regions[n.region].kind), 'data-region': n.region }, gReg);
    if (n.ring >= 2) { if (!regAngles.has(n.region)) regAngles.set(n.region, []); regAngles.get(n.region).push(n.angle); }
  }
  // rings and the rim
  for (const r of XR.slice(1)) svgEl('circle', { cx: 500, cy: 500, r, fill: 'none', stroke: '#6a4a26', 'stroke-width': 1.6, 'stroke-dasharray': '3 9', opacity: 0.45 }, svg);
  svgEl('circle', { cx: 500, cy: 500, r: 468, fill: 'none', stroke: '#4a3018', 'stroke-width': 5, opacity: 0.8 }, svg);
  svgEl('circle', { cx: 500, cy: 500, r: 458, fill: 'none', style: 'stroke: var(--map-ring-edge)', 'stroke-width': 1.2, opacity: 0.6 }, svg); // the map's own token (tokens.css .expmap)
  // region names along the rim, at the middle of the region's known nodes (declutterRegionNames moves them apart once drawn)
  for (const [ri, angs] of (run1Shows.regions(v, ctx.data) ? regAngles : [])) {
    const reg = mv.regions[ri]; if (!reg || !reg.name) continue;
    const mid = meanAngle(angs);
    const id = `xr-arc-${ri}`;
    svgEl('path', { id, d: rimArc(mid), fill: 'none' }, defs);
    const t = svgEl('text', { class: 'xrname', 'text-anchor': 'middle', dy: 7, 'data-region': ri, 'data-mid': mid.toFixed(2) }, svg);
    const tp = svgEl('textPath', { href: `#${id}`, startOffset: '50%' }, t);
    tp.textContent = reg.name;
  }
  // fog: mist over every node the player has not seen
  const gFog = svgEl('g', { 'clip-path': 'url(#xc-disc)', filter: 'url(#xf-mist)', class: 'xfogwash' }, svg);
  for (const n of mv.nodes) if (!n.hub && n.know !== 'full') svgEl('path', { d: cellPath(n.ring, n.angle, step(n.ring)), fill: n.know === 'type' ? '#cfc8bc' : '#b4b0aa', opacity: n.know === 'type' ? 0.34 : 0.52 }, gFog);
  // the Dimming: a dark wash over every Dimmed node, from the Shardfall outward (a landmark: drawn over the fog, 5.1)
  const gDim = svgEl('g', { 'clip-path': 'url(#xc-disc)', class: 'xdimwash' }, svg);
  for (const n of mv.nodes) if (n.dimmed) svgEl('path', { d: cellPath(n.ring, n.angle, step(n.ring)), fill: '#1a0d30', opacity: 0.8, filter: 'url(#xf-soft)' }, gDim);
  // the Lantern proof slice: gouache edges on the washes, uncharted land as hatched paper, the Dimming a violet soak
  if (artStyle() === 'lantern') {
    gReg.setAttribute('filter', 'url(#xf-lwash)'); gFog.setAttribute('filter', 'url(#xf-lwash)');
    // A4 (R7): land seen from afar hatched one way, uncharted land cross-hatched and denser
    for (const pth of gFog.children) { const typed = pth.getAttribute('opacity') === '0.34'; pth.setAttribute('fill', typed ? 'url(#xp-lhatch)' : 'url(#xp-lxhatch)'); pth.setAttribute('opacity', typed ? '0.62' : '0.94'); }
    // A4: the Dimming in violet, a halo soaking into the paper round a void (the same cells, drawn first wide and soft)
    const halo = svgEl('g', { 'clip-path': 'url(#xc-disc)', class: 'xdimhalo' });
    svg.insertBefore(halo, gDim);
    for (const pth of gDim.children) {
      svgEl('path', { d: pth.getAttribute('d'), fill: '#7a5cc0', opacity: 0.75, filter: 'url(#xf-lhalo)' }, halo);
      pth.setAttribute('fill', 'url(#xp-lvoid)'); pth.setAttribute('opacity', '0.93'); pth.setAttribute('filter', 'url(#xf-lsoak)');
    }
  }
  // paths: every edge; the ones from the player's node lit
  const XY = (n) => polar(XR[n.ring], n.angle);
  // a path between two nodes of the same ring bends along it, as roads round a hill
  const edgeD = (na, nb) => {
    const [x1, y1] = XY(na); const [x2, y2] = XY(nb);
    return na.ring === nb.ring && na.ring > 0
      ? `M${x1.toFixed(1)} ${y1.toFixed(1)} A${XR[na.ring]} ${XR[na.ring]} 0 0 ${((nb.angle - na.angle + 540) % 360) - 180 > 0 ? 1 : 0} ${x2.toFixed(1)} ${y2.toFixed(1)}`
      : `M${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)}`;
  };
  // demo blind round 3 R3-5 (draft): after the demo end with no Bell charge, the nearest Road is marked (its sign and its node);
  // R4-4 (draft): and the route to it is drawn, place by place (the gold line under the nodes)
  const gateNow = !readOnly && atDemoExit(v, ctx) && demoExitOf(v) && demoExitOf(v).done && !bellLeft(v) ? nearestGate(v) : null;
  const routeIds = gateNow && gateNow.path.length > 1 ? new Set(gateNow.path.slice(1)) : new Set();
  const lanEdges = artStyle() === 'lantern'; // A4: the chart's paths by line (lantern.css .xedge.known, .unk; the hero's own trail)
  for (const [a, b] of mv.edges) {
    const na = mv.nodes[a]; const nb = mv.nodes[b];
    const near = !readOnly && (a === mv.pos || b === mv.pos);
    const known = na.know !== 'none' && nb.know !== 'none';
    const d = edgeD(na, nb);
    if (lanEdges && near) svgEl('path', { d, fill: 'none', stroke: '#f4e8c9', 'stroke-width': 10, 'stroke-linecap': 'round', opacity: 0.75, class: 'xedge-case' }, svg);
    svgEl('path', { d, fill: 'none', stroke: near ? '#f2c25a' : '#5a3c1c', 'stroke-width': near ? 5 : known ? 3.2 : 2.4, 'stroke-dasharray': near ? '3 9' : known ? '11 9' : '4 10', 'stroke-linecap': 'round', opacity: near ? 0.95 : known ? 0.8 : 0.55, class: near ? 'xedge near' : lanEdges ? (known ? 'xedge known' : 'xedge unk') : 'xedge' }, svg);
  }
  // R4-4 (draft): the route to the nearest Road, a gold line over the paths, drawn under the nodes and the Shardfall
  if (gateNow && gateNow.path.length > 1) {
    const g = svgEl('g', { class: 'xroute', 'data-steps': String(gateNow.hops), 'data-to': String(gateNow.id) }, svg);
    for (let i = 0; i + 1 < gateNow.path.length; i++) {
      const d = edgeD(mv.nodes[gateNow.path[i]], mv.nodes[gateNow.path[i + 1]]);
      svgEl('path', { d, fill: 'none', stroke: '#2a1808', 'stroke-width': 13, 'stroke-linecap': 'round', opacity: 0.55, class: 'xroute-case' }, g);
      svgEl('path', { d, fill: 'none', stroke: '#ffd45a', 'stroke-width': 6, 'stroke-linecap': 'round', opacity: 1, class: 'xroute-line', 'data-from': String(gateNow.path[i]), 'data-to': String(gateNow.path[i + 1]) }, g);
    }
  }
  // the Shardfall: a cracked star of cold light
  const sf = mv.nodes[mv.shardfall];
  if (sf) {
    const [sx, sy] = XY(sf); const g = svgEl('g', { class: 'xshard', transform: `translate(${sx.toFixed(1)} ${sy.toFixed(1)})` }, svg);
    const lanSf = artStyle() === 'lantern'; // A4: the Dimming's own violet (style guide 2.1), an ink edge, no glow
    svgEl('circle', { r: 58, fill: lanSf ? '#6b4fa0' : '#7a5cff', opacity: lanSf ? 0.42 : 0.28, filter: 'url(#xf-soft)' }, g);
    if (lanSf) svgEl('circle', { r: 31, fill: '#160e26', stroke: '#9f88d8', 'stroke-width': 2.2, opacity: 0.95 }, g);
    const pts = []; for (let i = 0; i < 16; i++) { const rr = i % 2 ? 17 : 44 - (i % 4 === 0 ? 0 : 8); const a = (i * Math.PI) / 8 - Math.PI / 2; pts.push(`${(rr * Math.cos(a)).toFixed(1)},${(rr * Math.sin(a)).toFixed(1)}`); }
    svgEl('polygon', { points: pts.join(' '), fill: lanSf ? '#d9ccf6' : '#cfc2ff', stroke: lanSf ? '#160e26' : '#2a1660', 'stroke-width': 3, opacity: lanSf ? 0.95 : 0.85 }, g);
    svgEl('path', { d: 'M-4 -30 L3 -8 L-6 4 L5 22 M3 -8 L16 -4 M-6 4 L-20 9', fill: 'none', stroke: '#1a0c40', 'stroke-width': 2.6, 'stroke-linecap': 'round' }, g);
  }
  // ---- the Roads: signposts on the rim with the zone they lead to
  const gateMark = gateNow ? gateNow.id : null; // (gateNow: see the paths above)
  const to = roadTo(v, ctx);
  // demo blind round 1 C (draft): the sign names the goal, "Next zone »" (zone 2 of the demo: "End of the demo »"; the last
  // zone: the Camp's name); the zone's name is on the sign's tooltip. A closed Road shows it too, with its Closed tag
  // R6-5 (design 5.3, draft; blind round 6: "all three rim exits say End of the demo"): a sign's head is its Road's own name;
  // its second line says where it leads ("→ Greywater Fens"), or on a closed Road what holds it, and in the demo's last zone
  // what leaving does now (demoSignLines: win N fights first, then the finale's causeway or the way round to it)
  const closer = shortName((mv.nodes.find((x) => x.name && (x.type === 'elite' || !x.type) && !x.done) || {}).name || '') || null; // Gorrak's node is named even unseen
  const roadNames = (mv.roads || []).map((rid, i) => (mv.roadNames && mv.roadNames[i]) || 'Road');
  const causeway = Math.max(0, roadNames.findIndex((x) => /causeway/i.test(x))); // [assumption] the finale's Road is the zone's causeway (content z2 roads)
  (mv.roads || []).forEach((rid, i) => {
    const n = mv.nodes[rid]; if (!n) return;
    if (!stage.roads && !readOnly) return; // R6-4: the Roads' signs come when the Roads open (first run, step 13)
    const side = Math.abs(Math.cos((n.angle * Math.PI) / 180)) > 0.6; // at the left or right edge: the board stands above its post
    const [x, y] = polar(side ? 484 : 478, n.angle); const right = Math.cos((n.angle * Math.PI) / 180) >= 0;
    const name = mv.roadNames && mv.roadNames[i] ? mv.roadNames[i] : 'Road';
    // D143: a closed Road of the guided zone (mapView `closed`, D142) carries a Closed tag and the coach's closed line
    // newcomer check 2026-11-15: a side sign in the lower half hangs under its post (outside the rim), so the board does not
    // cover the post line and the Road's node
    const down = side && Math.sin((n.angle * Math.PI) / 180) > 0.05;
    const lines = n.closed ? null : demoSignLines(v, ctx, i === causeway) || [roadToLine(to)];
    const sign = h('div.xroad' + (side ? '.side' : right ? '.r' : '.l') + (down ? '.down' : '') + (n.dimmed ? '.dimmed' : '') + (n.id === mv.pos ? '.on' : '') + (n.closed ? '.rclosed' : '') + (gateMark === rid ? '.gate' : ''), { style: { left: `${x / 10}%`, top: `${y / 10}%` }, dataset: { road: rid, angle: n.angle, ...(gateMark === rid ? { gate: '1' } : {}) } },
      h('span.xpost'), h('span.xsign', h('b', name), n.closed ? h('i.xshut', roadClosedLine(closer)) : lines.map((t) => h('i.xto', t))));
    // blind round 2 (casual re-run s0235-s0237: a click on the sign did nothing): standing on the Road, the sign takes it
    // (the Take the Road button, with its ask); elsewhere a short line says what to do
    if (!readOnly) {
      sign.addEventListener('click', () => {
        if (n.closed) { const cl = closedRoadLine(ctx.data); ctx.toast(cl || 'Closed for now.', 'info'); return; }
        const take = n.id === mv.pos ? win.querySelector('[data-leave="TAKE_ROAD"]') : null;
        if (take) take.click(); else ctx.toast(ROAD_FIRST, 'err');
      });
      sign.style.cursor = 'pointer';
    }
    // newcomer check 2026-11-15 (s0129: which node is "on the Road" only after a mistake): a short post line from the sign
    // to the Road's own node on the rim, which carries a ring of the same colour (style.css .mnode.xrd)
    const [ax, ay] = polar(side ? 484 : 476, n.angle); const [bx, by] = polar(XR[n.ring] + 26, n.angle);
    const lk = n.closed ? 'closed' : n.dimmed ? 'dimmed' : 'open';
    for (const [w, c] of [[9, '#2a1808'], [5, ROAD_LINE[lk]]]) svgEl('line', { x1: ax.toFixed(1), y1: ay.toFixed(1), x2: bx.toFixed(1), y2: by.toFixed(1), stroke: c, 'stroke-width': w, 'stroke-linecap': 'round', opacity: w > 5 ? 0.55 : 0.95, class: 'xroadln', 'data-road': rid, 'data-kind': lk }, svg);
    tip(sign, () => h('div', h('div.tt-name', name), h('div.tt-line', `A Road out of the zone, to ${to}.`), h('div.tt-line.lw-diff', atDemoExit(v, ctx) ? EXIT_WORDS.sameDemo : EXIT_WORDS.signDiff), n.closed ? h('div.tt-warn.rclosed', closedRoadLine(ctx.data) || 'Closed for now.') : h('div.tt-sub', `Standing on it: Take the Road · ${tolls(mv.travelTime)}`), n.dimmed ? h('div.tt-warn', dimFights(mv) ? 'Dimmed: first a fight with this zone\'s creatures, made stronger by the dark; then the Road can still be taken.' : DIMMED_ROAD) : null));
    disc.appendChild(sign);
  });

  // ---- nodes
  const front = off ? -Infinity : dm.front ?? -1;
  const sfHops = sf ? hopsFrom(mv, mv.shardfall) : mv.nodes.map(() => Infinity);
  const moves = new Map(mv.moves.map((m) => [m.nodeId, m]));
  // R7-2 item 5 (draft; blind round 7 newcomer: a Pass through left the hero on Gorrak's place with no fight and no retry): the
  // place the hero stands on, passed through and unresolved, can be entered where he stands (the engine's mapView `enterHere`)
  if (mv.enterHere && !moves.has(mv.enterHere.nodeId)) moves.set(mv.enterHere.nodeId, { nodeId: mv.enterHere.nodeId, via: 'enter', time: mv.enterHere.time, passTime: null, here: true });
  const hardEls = [];
  const nodeEls = new Map();
  const finite = (x) => x != null && Number.isFinite(x);
  for (const n of mv.nodes) {
    const [x, y] = XY(n); const m = readOnly ? null : moves.get(n.id);
    const fog = fogState(n, mv);
    const type = n.hub ? 'hub' : n.know !== 'none' && n.type ? n.type : null;
    const here = n.id === mv.pos;
    const full = n.know === 'full';
    const band = mv.bands && mv.bands[n.ring] ? mv.bands[n.ring] : null;
    const label = n.hub ? 'Hub' : full && n.cl ? String(lv(nodeLevel(n))) : n.know === 'type' && band ? `${lv(band[0])}–${lv(band[1])}` : '?';
    // D128 (owner playtest 2026-11-12 20:19: smaller icons, less clutter): text labels only where the player acts: his
    // node, the reachable nodes and contract sites. Every other node is "quiet": its level a small coloured pip, its band
    // and enemy count on hover (the tooltip), its Dimming clock a number only.
    const loud = here || !!m || !!(n.sites && n.sites.length);
    const fightLvl = full && n.cl && !n.hub && !NO_FIGHT.has(n.type);
    const shownLvl = nodeLevel(n);
    const el = h(`button.mnode.x-${fog}` + (m ? '.reach' : '') + (n.done && !n.hub ? '.visited' : '') + (here ? '.here' : '') + (n.dimmed ? '.dimmed' : '') + (n.lost ? '.lost' : '') + (type ? '' : '.fog') + (n.hub ? '.xhub' : '') + (n.shardfall ? '.xsf' : '') + (n.road ? '.xrd' : '') + (n.road && n.id === gateMark ? '.gate' : '') + (routeIds.has(n.id) && n.id !== gateMark ? '.onroute' : '') + (n.barred ? '.barred' : '') + (idleTrainer(n, v) ? '.idle' : '') + (n.road && n.closed ? '.rclosed' : '') + (loud ? '' : '.quiet'),
      { style: { left: `${x / 10}%`, top: `${y / 10}%` }, 'aria-label': `${n.name && (n.type === 'elite' || !type) ? n.name : type ? NODE_NAME[type] || 'Hub' : 'Unknown'} place ${n.id}`, dataset: { node: n.id, fog } },
      h('div.ring', type ? h('img', { src: nodeIcon(type), alt: '' }) : h('span.fogq', '?')),
      // R6-5 (draft; blind round 6: "green and yellow dots" the Key never named): a quiet place shows no level at all (its
      // level and enemies are on hover); a loud fight place its level, coloured against the hero's (MARKS.lvl)
      fightLvl ? (loud ? MARKS.lvl(label, conColor(shownLvl, p.level)) : null) : h('div.cl' + (n.know === 'type' ? '.band' : ''), { style: { color: NEUTRAL } }, label));
    if (here) el.appendChild(flagSvg());
    // enemy count on a seen fight node (BUG-QA-02); blind demo round 1 (A): in words, those the fight calls in later
    // included (mapView `calls`), on a neutral chip (red is danger's alone, D120; the level's colour says the danger)
    const foes = full && !n.hub && !n.done && !n.lost ? (n.type === 'dungeon' ? null : n.archetypes && n.archetypes.length ? foeCount(n) : null) : null;
    if (foes) el.appendChild(MARKS.foes(foes, n.calls ? n.calls.count : null));
    hardEls.push({ n, el }); // danger cue (ui-2026-11-28, draft): painted below, and again as the estimates come in
    const marks = siteBadge(n, v); // contract site marks (prep): only the ones the player sees; a hidden node stays unnamed
    if (marks) el.appendChild(marks);
    // the Dimming's clock: "dims in N" on every node within two hops of its front; the player's own count stands out at 2 or less
    // D128: the full "dims in N" on the player's node and the reachable ones; elsewhere the number alone (hover: the tolls)
    const near = !off && !n.dimmed && finite(n.dimsIn) && sfHops[n.id] <= front + 2;
    const fullClock = here || !!m;
    // D152 (changes-m3-v2.md 2.2; engine-2026-11-14f UI need 7): a node of the guided zone's corridor, held from the Dimming
    // (mapView `held`, no dimsIn): a small lamp in place of the clock; its tooltip says why (content guide.holdLine)
    if (n.held && !n.hub && !off && !n.dimmed) el.appendChild(lampMark());
    // newcomer check 2026-11-15 (s0134: "dims in 2" labels floated between nodes): every clock is a small badge with the
    // number, pinned to its node's lower left and never moved by the label declutter (the other labels keep off it); the
    // map's Key names it ("Dims in 3 tolls"); the player's own at 2 or less stays the "Dims in N!" tag over the node
    // R6-5 (design 5.1, draft; blind round 6: purple numbered badges the Key did not explain): the bare numbers on far places
    // go. A place that falls at the Dimming's next spread gets a violet dashed rim (MARKS.falls); the hero's own place and the
    // places next to it keep the words, "Dims in 2 tolls" (MARKS.dims), on his own with "!" at 2 or less
    const live = stage.dimming && !off && !n.dimmed && !n.held && finite(n.dimsIn); // R6-4: the Dimming's marks from its first spread
    if (live && n.dimsIn > 0 && finite(dm.nextIn) && n.dimsIn === dm.nextIn) { el.appendChild(MARKS.falls()); el.classList.add('falls'); }
    const urgent = here && live && n.dimsIn <= 2;
    if (urgent) el.appendChild(MARKS.dims(n.dimsIn, true));
    else if (live && near && fullClock && n.dimsIn <= DIMS_TAG_TOLLS && (here || !el.classList.contains('falls'))) el.appendChild(MARKS.dims(n.dimsIn)); // R6-4: a neighbour with the rim needs no second mark (the crowding near the front)
    const act = { type: 'MOVE', nodeId: n.id };
    const hp = m ? heatOf(v, act) : null;
    if (hp && stage.hours) el.appendChild(tollLabel(MARKS.hrs(hp.time), hp)); // R6-5: the step's time with its unit and an hourglass; R6-4: from fight 3 of a first run
    if (n.done && n.heat && ctx.data.rules.heat && (ctx.data.rules.heat.gain[n.heat] > 0 || ctx.data.rules.heat.rarityUp[n.heat] > 0)) el.appendChild(h('div.mheat', { dataset: { hs: n.heat } }));
    const look = { type: 'USE_SPYGLASS', nodeId: n.id };
    if (!readOnly) {
      el.addEventListener('click', () => {
        leave.armed = null;
        if (spy.armed) { spy.armed = false; ctx.act(look); return; }
        if (n.barred) { const gl = gateLine(ctx.data, v.tutorial); if (gl) ctx.toast(gl, 'info'); return; }
        // R4-3 (draft): a rest place with health (and mana) above REST_ASK_SHARE asks first, on the map (restAsk)
        if (m && restAsks(n, m, p) && restAsk.armed !== n.id) { restAsk.armed = n.id; ctx.ui.refreshScreens(); return; }
        restAsk.armed = null;
        // R5-1 item 12 (draft): an elite well above the hero asks first, on the map, so the fight can be declined for free
        if (m && eliteAsks(n, m, p, ctx) && eliteAsk.armed !== n.id) { eliteAsk.armed = n.id; ctx.ui.refreshScreens(); return; }
        eliteAsk.armed = null;
        if (m) { ctx.act(act); return; }
        if (here) return;
        // R4-3 (draft): a cleared place farther away, reached over cleared places, is one click: the same MOVEs, step by step
        const plan = ctx.bridge.travelPlan ? ctx.bridge.travelPlan(n.id) : null;
        if (plan) { walkPlan(ctx, plan); return; }
        // R6-5 (design 5.2, draft; blind round 6: "Not next to you (4 steps away)" did not show the way): a far click draws the
        // path, its steps, time, fights on the way and the Dimming's warning; it stays until another click
        if (ctx.bridge.pathPlan && ctx.bridge.pathPlan(n.id)) { showPath(n.id, true); return; }
        // R5-1 item 13 (draft; blind round 5 returning: a click on a far elite seemed to do nothing): the reason also shows at the
        // place clicked, a short tag for two seconds, where the eyes are
        farTag(el, n.hops);
        ctx.toast(n.hops > 1 ? `${TOO_FAR} (${n.hops} steps away)` : TOO_FAR, 'err'); // R3-6 (draft): a refusal takes a toast's place when two notes are up (returning s0295: the click looked dead)
      });
    }
    if (m) ghostOn(el, ctx, act);
    nodeEls.set(n.id, el);
    // R6-5 (design 5.2, draft): resting on a place more than one step away for PATH_HOVER_MS draws its path (showPath)
    if (!readOnly && !m && !here) {
      let t = null;
      // R7-2 item 10 (draft; blind round 7 returning: "Walk there ignored the first two clicks"): a click within PATH_HOVER_MS of
      // entering the place pinned the path, then the hover timer drew it again unpinned, so the way to the button cleared it.
      // The timer never redraws a pinned path, and the way from the place to the path's tag keeps it
      el.addEventListener('pointerenter', () => { clearTimeout(t); t = setTimeout(() => { if (el.isConnected && !pathShown.pinned) showPath(n.id, false); }, PATH_HOVER_MS); });
      el.addEventListener('pointerleave', (e) => { clearTimeout(t); const into = e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.xpathtag'); if (pathShown.id === n.id && !pathShown.pinned && !into) clearPath(); });
    }
    tip(el, () => expNodeTip(n, mv, v, ctx, m, here, readOnly, act), { avoid: '.xpass.on, .expmap .xside .xpanel, .expmap .xroad.rclosed' }); // R4-4 (draft): a node's tip also keeps off the side panels (Regions, Key, the Dimming) and a Closed sign
    disc.appendChild(el);
    // D150 item 9 (the Moves panel is gone): a node that can be walked through offers it on itself, "Pass through (1 toll)",
    // while the node or the button is hovered or has the focus (the button follows the node in the tab order)
    if (m && m.passTime != null && !(m.barred || n.barred)) disc.appendChild(passButton(n, m, el, v, ctx));
  }

  // ---- R6-5 (design-2026-12-03-r6.md 5.2, draft): the path to a far place (the bridge's pathPlan): a dashed gold line on its
  // connections (svg g.xpath), its step number on each place (.xstep) and a tag on the goal (.xpathtag): "3 steps · 5 tolls ·
  // 1 fight on the way (Quest, level 3)", in danger red "The Dimming gets there first." when it would, and "Walk there" when
  // every step but the last is a cleared place
  function clearPath() {
    pathShown.id = null; pathShown.pinned = false;
    for (const x of disc.querySelectorAll('.xstep, .xpathtag')) x.remove();
    const g = svg.querySelector('g.xpath'); if (g) g.remove();
    for (const e of disc.querySelectorAll('.mnode.onpath')) e.classList.remove('onpath');
  }
  function showPath(id, pinned) {
    const plan = ctx.bridge.pathPlan ? ctx.bridge.pathPlan(id) : null;
    clearPath();
    if (!plan) return null;
    pathShown.id = id; pathShown.pinned = pinned;
    const ids = [mv.pos, ...plan.path];
    const g = svgEl('g', { class: 'xpath', 'data-steps': String(plan.steps), 'data-to': String(id) });
    svg.insertBefore(g, svg.querySelector('g.xshard') || null);
    for (let i = 0; i + 1 < ids.length; i++) {
      const d = edgeD(mv.nodes[ids[i]], mv.nodes[ids[i + 1]]);
      svgEl('path', { d, fill: 'none', stroke: '#2a1808', 'stroke-width': 10, 'stroke-linecap': 'round', opacity: 0.4, class: 'xpath-case' }, g);
      svgEl('path', { d, fill: 'none', stroke: '#e8b040', 'stroke-width': 5, 'stroke-dasharray': '10 7', 'stroke-linecap': 'round', class: 'xpath-line', 'data-from': String(ids[i]), 'data-to': String(ids[i + 1]) }, g);
    }
    plan.path.forEach((nid, i) => { const e = nodeEls.get(nid); if (!e) return; e.classList.add('onpath'); e.appendChild(h('div.xstep' + (nid === plan.dimFirst ? '.dimfirst' : ''), { 'aria-hidden': 'true' }, String(i + 1))); });
    const goal = nodeEls.get(id);
    const fights = plan.fights.map((f) => ({ name: f.title || NODE_NAME[f.type] || 'A fight', level: f.level != null ? lv(f.level) : null }));
    const walkBtn = plan.walk && plan.path.length > 1 ? btn(PATH_TEXT.walk, (e) => { e.stopPropagation(); clearPath(); walkPath(ctx, plan, id); }, '.small.primary.xwalkthere') : null;
    // R7-2 item 10 (draft): a hover path whose button is reached stays (pinned) until the next click elsewhere
    if (walkBtn) walkBtn.addEventListener('pointerenter', () => { if (pathShown.id === id) pathShown.pinned = true; });
    const tag = h('div.xpathtag' + (goal && parseFloat(goal.style.top) < 50 ? '.below' : ''), { role: 'status', style: goal ? { left: goal.style.left, top: goal.style.top } : {}, dataset: { steps: String(plan.steps), time: String(plan.time), fights: String(plan.fights.length), ...(plan.dimFirst != null ? { dimFirst: String(plan.dimFirst) } : {}) } },
      h('div.xp-line', pathLine(plan.steps, plan.time, fights)), plan.dimFirst != null ? h('div.xp-warn.danger', PATH_TEXT.dimFirst) : null, walkBtn);
    disc.appendChild(tag); // beside the place, not in it: the place is a button and the tag holds one
    return plan;
  }

  // ---- danger cue (ui-2026-11-28, draft): a madder-red mark on a fight node autoplay is likely to lose at the hero's level.
  // The bridge works it out on copies of the run in small slices; the marks are painted from what is ready now and again
  // as each node's estimate comes in. Red is danger's alone (D120): the mark shows only for clear danger (3 of up to 5 lost).
  const paintHard = () => {
    for (const { n, el } of hardEls) {
      const r = ctx.bridge.hardFight && !n.hub && !n.done && !n.lost && !n.dimmed ? ctx.bridge.hardFight(n.id) : undefined;
      const mark = el.querySelector(':scope > .xhard');
      if (r && r.hard) { if (!mark) el.appendChild(MARKS.hard(r)); el.classList.add('hard'); }
      else { if (mark) mark.remove(); el.classList.remove('hard'); }
    }
  };
  paintHard();
  if (ctx.bridge.hardWarm && hardEls.length) ctx.bridge.hardWarm(() => { if (hardEls[0].el.isConnected) paintHard(); });

  // ---- side columns: the Dimming and the key (left), regions and moves (right)
  const me = mv.nodes[mv.pos];
  const left = h('div.xside.xleft');
  const dimBox = h('div.xpanel.xdimp' + (me && !off && finite(me.dimsIn) && me.dimsIn <= 2 ? '.urgent' : ''), h('div.xph', 'The Dimming'));
  if (off) dimBox.appendChild(h('div.xpl.muted', 'Not in this run.'));
  else if (dm.steady) {
    // D152 (changes-m3-v2.md 3.3; engine-2026-11-14f UI need 4): the steady Dimming's own numbers (mapView.dim nextIn,
    // nextCount, count, total); a held node (no dimsIn) has no "dims in" line
    if (finite(dm.nextIn)) dimBox.appendChild(h('div.xpl.xnext', dm.count ? `Spreads in ${tolls(dm.nextIn)}: ${dm.nextCount} ${plural(dm.nextCount, 'place')}` : `Starts to spread in ${tolls(dm.nextIn)}`));
    if (me && (me.dimmed || finite(me.dimsIn))) dimBox.appendChild(h('div.xpl.xmine', { dataset: { dimsIn: me.dimmed ? 0 : me.dimsIn } }, me.dimmed ? 'You stand in the Dimming!' : `Your place dims in ${tolls(me.dimsIn)}`));
    dimBox.appendChild(h('div.xpl.muted.xcount', `${dm.count ?? mv.nodes.filter((n) => n.dimmed).length} of ${dm.total ?? mv.nodes.length} places Dimmed`));
  } else {
    dimBox.appendChild(h('div.xpl', front < 0 ? `Starts to spread in ${tolls(dm.nextIn)}` : `Spreads again in ${tolls(dm.nextIn)}`));
    if (me) dimBox.appendChild(h('div.xpl.xmine', { dataset: { dimsIn: me.dimmed ? 0 : me.dimsIn } }, me.dimmed ? 'You stand in the Dimming!' : `Your place dims in ${tolls(me.dimsIn)}`));
    dimBox.appendChild(h('div.xpl.muted', `${mv.nodes.filter((n) => n.dimmed).length} of ${mv.nodes.length} nodes Dimmed`));
  }
  // R6-5 (design 5.4, draft; blind round 6: the Dimming took the hub unnoticed): the hub named when the Dimming reaches it soon
  const hubN = mv.nodes.find((x) => x.hub);
  if (!off && hubN && hubN.id !== mv.pos && !hubN.dimmed && !hubN.held && finite(hubN.dimsIn) && sfHops[hubN.id] <= front + 2) dimBox.insertBefore(h('div.xpl.xhubdim', hubDimLine(z.hubName, hubN.dimsIn)), dimBox.lastChild);
  const pace = dm.steady && mv.texts && mv.texts.dimming_pace ? mv.texts.dimming_pace.replace('{maxPerToll}', String(dm.maxPerToll)).replace('{grace}', String(dm.grace)) : null;
  tip(dimBox, () => h('div', h('div.tt-name', 'The Dimming'), mv.texts && mv.texts.dimming ? h('div.tt-line', mv.texts.dimming) : null,
    h('div.tt-line.xpace', pace || `It spreads ${dm.frontHops} steps every ${tolls(dm.frontTime)} from the Shardfall, after ${tolls(dm.grace)} in the zone.`),
    h('div.tt-sub', 'What a Dimmed place held is lost. Leave by a Road or the Bell before the dark reaches you.')));
  // blind round 2 (casual re-run s0014: the Key panel looked empty at rest, its rows only on hover): the node icons stay in
  // view as a row of pictures (no words, D150's budget), each named under the pointer; the fog rows on hover as before
  const kinds = ['quest', 'grind', 'elite', 'dungeon', 'treasure', 'shrine', 'rest', 'vendor', 'trainer'];
  // R6-5 (design 5.1, draft): the rows open beside the Key, over the chart, while it is pointed at or has the focus (a fly-out
  // with two columns: the places' states, then every mark this map can show, each drawn by the map's own code); the lines of
  // the old tip close it. At rest the Key keeps its nine icons (D150's word budget).
  const fly = h('div.xk-fly', { role: 'note' },
      h('div.xk-col', h('div.tt-name', 'What you see'), h('div.xk', h('i.xk-seen'), 'In sight'), h('div.xk', h('i.xk-rem'), 'Remembered'), h('div.xk', h('i.xk-typed'), 'Seen from afar'), h('div.xk', h('i.xk-unk'), 'Unknown'),
        h('div.xk', h('i.xk-dim'), 'Dimmed'), h('div.xk', h('i.xk-shard'), 'Shardfall'),
        h('div.xk-note.xk-lvltip', 'A fight\'s level is coloured against yours: green easier, yellow about your level, orange harder, red deadly.'), h('div.xk-note', `Places up to ${mv.vision.radius} ${plural(mv.vision.radius, 'step')} away are in full view; a place once seen stays on the map.`),
        mv.vision.typeRadius ? h('div.xk-note', `Pathfinder: place types up to ${mv.vision.typeRadius} steps away.`) : null, h('div.xk-note', mv.vision.regions ? 'Your charts show every region.' : 'A region shows where you have seen its land.')),
      h('div.xk-col.xk-marks', h('div.tt-name', MAP_KEY.marks), ...keyMarks(v, mv, ctx, off)));
  const key = h('div.xpanel.xkey', { tabIndex: 0 }, h('div.xph', 'Key'),
    h('div.xkicons', kinds.map((k) => h('span.xki', { dataset: { kind: k } }, h('img', { src: nodeIcon(k), alt: NODE_NAME[k] }), h('b', NODE_NAME[k])))));
  // the side columns clip what overflows them, so the fly-out stands in the map's window, placed beside the Key
  let flyT = null;
  const flyOn = () => { clearTimeout(flyT); const W = win.getBoundingClientRect(); const K = key.getBoundingClientRect(); const k = W.width / (win.offsetWidth || W.width || 1) || 1; fly.style.left = `${(K.right - W.left) / k + 6}px`; fly.style.top = `${(K.top - W.top) / k}px`; fly.classList.add('on'); key.classList.add('open'); };
  const flyOff = () => { clearTimeout(flyT); flyT = setTimeout(() => { if (!key.matches(':hover, :focus-within') && !fly.matches(':hover')) { fly.classList.remove('on'); key.classList.remove('open'); } }, 120); };
  for (const [e, f] of [['pointerenter', flyOn], ['focus', flyOn], ['pointerleave', flyOff], ['blur', flyOff]]) key.addEventListener(e, f);
  fly.addEventListener('pointerenter', () => clearTimeout(flyT)); fly.addEventListener('pointerleave', flyOff);
  left.append(...(stage.dimming ? [dimBox] : []), key); // R6-4: the Dimming's panel from its first spread
  const right = h('div.xside.xright');
  // R2-6 (draft): Region Charts show plainly what they do: every region painted and the dungeon marked from the start
  const regBox = h('div.xpanel.xregp', h('div.xph', 'Regions'), mv.vision.regions ? h('div.xnote', 'Your Region Charts show every region and the dungeon.') : null); // the line shows only when the Charts are owned: without them the map is as before (part T's word budget)
  mv.regions.forEach((r, i) => {
    const seen = mv.nodes.some((n) => n.region === i);
    const row = h('div.xreg' + (seen ? '' : '.unseen'), { dataset: { region: i } }, h('i', { style: { background: regionTint(r.kind) } }), h('span', r.name || REGION_FEEL[r.kind] || r.kind));
    tip(row, () => h('div', h('div.tt-name', r.name || r.kind), h('div.tt-line', REGION_FEEL[r.kind] || r.kind), h('div.tt-sub', seen ? (mv.vision.regions ? 'Charted' : 'Seen in part') : 'Not yet found')));
    regBox.appendChild(row);
  });
  if (stage.regions) right.appendChild(scrollCue(regBox)); // R6-4: no regions in a demo first run
  const body = h('div.mbody.parchment.xbody', left, disc, right);
  win.append(body, fly);
  if (readOnly) win.id = 'win-map';
  // labels of neighbouring nodes (levels, toll labels, Dimming clocks) step aside once the disc has its size
  // (again when the web fonts are in, which changes the labels' widths, and once the window's opening animation is over)
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => { declutterRoads(disc); declutterLabels(disc); declutterRegionNames(disc); }).observe(disc);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { declutterRoads(disc); declutterLabels(disc); declutterRegionNames(disc); });
  setTimeout(() => { declutterRoads(disc); declutterLabels(disc); declutterRegionNames(disc); }, 400);
  return win;
}
/**
 * R6-5 (design-2026-12-03-r6.md 5.1, draft): the Key's mark rows. Each sample is the map's own mark (MARKS, lampMark, flagSvg,
 * siteBadge) in a small sample of a place (`.xk-sample`, which the map's mark styles also select), and a row is listed only when
 * this map can show the mark: the Dimming's two when it runs, the lamp when a place is held from it, the contract mark with a
 * contract held, the danger cue with the engine's estimates, the Furnace's mark outside the demo. data-mark names the class.
 */
function keyMarks(v, mv, ctx, off) {
  const p = v.player;
  const row = (mark, el, text, ring = false) => h('div.xk.xk-mark', { dataset: { mark } }, h('span.xk-sample', ring ? h('div.ring') : null, el), text);
  const out = [row('flagm', flagSvg(), MAP_KEY.pin)];
  if (!off) out.push(row('xfalls', MARKS.falls(), MAP_KEY.falls, true), row('xclock', MARKS.dims(2), MAP_KEY.dims));
  out.push(row('lvl', MARKS.lvl(String(lv(p.level)), conColor(p.level, p.level)), MAP_KEY.lvl), row('mhrs', MARKS.hrs(1), MAP_KEY.hrs), row('xfoes', MARKS.foes(3), MAP_KEY.foes));
  if (ctx.bridge.backend && ctx.bridge.backend.hardFight) out.push(row('xhard', MARKS.hard(), MAP_KEY.hard)); // the engine's estimates (not the mock)
  const held = v.contracts ? v.contracts.contracts.find((c) => c.status === 'active') : null;
  if (held) { const b = siteBadge({ sites: [held.id] }, v); if (b) out.push(row('xsite', b, MAP_KEY.site)); }
  if (!off && mv.nodes.some((n) => n.held)) out.push(row('xheld', lampMark(), MAP_KEY.lamp));
  const H = ctx.data.rules.heat;
  if (dimFights(mv) && H && mv.nodes.some((n) => n.done && n.heat && (H.gain[n.heat] > 0 || H.rarityUp[n.heat] > 0))) out.push(row('mheat', h('div.mheat', { dataset: { hs: 'hot' } }), MAP_KEY.heat));
  return out;
}
/**
 * D150 item 9: the "Pass through (N tolls)" button of a node (PASS_THROUGH, its tolls from the engine's preview), placed at
 * the node and shown while the node or the button is hovered or focused; its cost moves the Furnace's ghost while hovered.
 * Its key is X (app.js onKey: on the map X presses the offer shown), as X passes a round in a fight.
 */
function passButton(n, m, nodeEl, v, ctx) {
  const pass = { type: 'PASS_THROUGH', nodeId: n.id };
  const pt = heatOf(v, pass);
  const b = h('button.xpass', { type: 'button', style: { left: nodeEl.style.left, top: nodeEl.style.top }, dataset: { node: n.id } }, `Pass through (${tolls(pt ? pt.time : m.passTime)})`, h('span.kbd', 'X'));
  b.addEventListener('click', (ev) => { ev.stopPropagation(); leave.armed = null; ctx.act(pass); });
  ghostOn(b, ctx, pass);
  let t = null;
  const on = () => { clearTimeout(t); b.classList.add('on'); };
  const off = () => { clearTimeout(t); t = setTimeout(() => { if (!b.matches(':hover, :focus') && !nodeEl.matches(':hover, :focus')) b.classList.remove('on'); }, 260); };
  for (const x of [nodeEl, b]) { x.addEventListener('pointerenter', on); x.addEventListener('pointerleave', off); x.addEventListener('focus', on); x.addEventListener('blur', off); }
  return b;
}
/**
 * A list that scrolls fades at its foot while more lies below (style.css .more-below; blind panel 2026-11-13, item 5: the
 * Moves and the hub's services were cut with no scrollbar to see). Returns el.
 */
function scrollCue(el) {
  const upd = () => { if (el.isConnected) el.classList.toggle('more-below', el.scrollTop + el.clientHeight < el.scrollHeight - 2); };
  el.addEventListener('scroll', upd, { passive: true });
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(upd).observe(el);
  requestAnimationFrame(upd);
  return el;
}
/**
 * R3-6 (draft; returning s0234: the trainer's list ended mid-row): a list that scrolls is cut to a whole number of rows, so no row is
 * half shown at rest (the fade and the scrollbar say there is more). Rows snap to the top when scrolled. Presentation only.
 */
function snapRows(list) {
  let busy = false;
  const fit = () => {
    if (!list.isConnected || busy) return;
    busy = true;
    list.style.maxHeight = ''; list.style.flex = '';
    if (list.scrollHeight > list.clientHeight + 1) {
      const L = list.getBoundingClientRect(); const padB = parseFloat(getComputedStyle(list).paddingBottom) || 0; const avail = list.clientHeight;
      let bottom = 0;
      for (const k of list.children) { const b = k.getBoundingClientRect().bottom - L.top + list.scrollTop; if (b + padB <= avail + 0.5) bottom = b; else break; }
      if (bottom > 0) { list.style.flex = '0 0 auto'; list.style.maxHeight = `${Math.floor(bottom + padB)}px`; }
    }
    busy = false;
  };
  requestAnimationFrame(() => { fit(); requestAnimationFrame(fit); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  window.addEventListener('resize', fit);
  return list;
}
/** The rim path a region's name runs along, centred on angle mid (degrees): RIM_SPAN wide at RIM_R, read upright. */
const RIM_R = 437; const RIM_SPAN = 70;
function rimArc(mid) {
  const top = Math.sin((mid * Math.PI) / 180) < 0.05; // upper half: read clockwise; lower half: counter-clockwise, so the text stands upright
  const [ax, ay] = polar(RIM_R, top ? mid - RIM_SPAN / 2 : mid + RIM_SPAN / 2); const [bx, by] = polar(RIM_R, top ? mid + RIM_SPAN / 2 : mid - RIM_SPAN / 2);
  return `M${ax.toFixed(1)} ${ay.toFixed(1)} A${RIM_R} ${RIM_R} 0 0 ${top ? 1 : 0} ${bx.toFixed(1)} ${by.toFixed(1)}`;
}
/**
 * Region names on the rim never overlap (blind panel 2026-11-13: ROTPLANK CAUSEWAY and GLOAMWATER HOLLOW at the bottom of
 * the zone 2 map). Each name's angle is measured from its drawn length; names closer than their half-angles plus a gap are
 * moved apart along the rim, each as little as it can be (pure: spreadAngles). Presentation only.
 */
function declutterRegionNames(disc) {
  if (!disc.isConnected) return;
  const svg = disc.querySelector('svg.xsvg'); if (!svg) return;
  const labs = [...svg.querySelectorAll('text.xrname')].map((t) => {
    let len = 0; try { len = t.getComputedTextLength(); } catch { len = 0; }
    return { t, mid: Number(t.dataset.mid), half: (len / 2 / RIM_R) * (180 / Math.PI) };
  }).filter((x) => Number.isFinite(x.mid) && x.half > 0);
  if (!labs.length) return;
  const mids = labs.length < 2 ? labs.map((x) => x.mid) : spreadAngles(labs.map((x) => ({ mid: x.mid, half: x.half })), RIM_GAP_DEG);
  avoidNodes(svg, labs, mids);
  labs.forEach((x, i) => {
    const path = svg.querySelector(`#xr-arc-${x.t.dataset.region}`);
    if (path) path.setAttribute('d', rimArc(mids[i]));
    x.t.dataset.at = mids[i].toFixed(2);
  });
}
/**
 * Demo blind round 3 R3-6 (draft; s0394: a region's name ran behind a rim node): the names are drawn in the map's svg, under the
 * nodes and the Roads' signs, so a name that touches one is moved along the rim, as little as it can be, to a stretch of rim
 * that is free (and clear of the other names). Each name is sampled along its arc (three radii across its height); a sample
 * inside a node's ring or a sign (a little padded) is a hit. With no free stretch the name keeps the one with the fewest hits.
 * Changes `mids` (degrees) in place. Presentation only.
 */
function avoidNodes(svg, labs, mids) {
  const disc = svg.parentElement; if (!disc) return;
  const S = svg.getBoundingClientRect(); if (!S.width) return;
  const k = S.width / 1000;
  const pad = 3;
  const blocks = [...disc.querySelectorAll(':scope > .mnode .ring, :scope > .xroad')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0);
  if (!blocks.length) return;
  const hits = (mid, half) => {
    let n = 0;
    const a0 = mid - half; const steps = Math.max(2, Math.ceil((2 * half) / 2));
    for (let i = 0; i <= steps; i++) for (const dr of [-9, 0, 9]) {
      const [x, y] = polar(RIM_R + dr, a0 + (2 * half * i) / steps);
      const px = S.left + x * k; const py = S.top + y * k;
      if (blocks.some((b) => px > b.left - pad && px < b.right + pad && py > b.top - pad && py < b.bottom + pad)) n++;
    }
    return n;
  };
  const circ = (a, b) => { const d = Math.abs((((a - b) % 360) + 540) % 360 - 180); return d; };
  const clear = (i, m) => labs.every((o, j) => j === i || circ(m, mids[j]) >= labs[i].half + o.half + RIM_GAP_DEG - 1e-6);
  labs.forEach((x, i) => {
    const base = mids[i];
    if (!hits(base, x.half)) return;
    let best = base; let bestK = hits(base, x.half);
    for (let d = 3; d <= 60 && bestK > 0; d += 3) for (const sg of [1, -1]) {
      const m = (((base + sg * d) % 360) + 360) % 360;
      if (!clear(i, m)) continue;
      const h = hits(m, x.half);
      if (h < bestK) { best = m; bestK = h; if (!bestK) break; }
    }
    mids[i] = best;
  });
}
/**
 * Blind round 2 (casual re-run s0249, s0234: "Greywater Fens" over a node): a Road's sign that lies on a node's ring moves
 * out along its angle (then a little sideways) until it is clear, with the CSS `translate` property; it never leaves the
 * map panel. Presentation only.
 */
function declutterRoads(disc) {
  if (!disc.isConnected) return;
  const D = disc.getBoundingClientRect(); const k = D.width / (disc.offsetWidth || D.width || 1) || 1;
  const P = (disc.closest('.mbody') || disc).getBoundingClientRect();
  const rings = [...disc.querySelectorAll(':scope > .mnode .ring')].map((r) => r.getBoundingClientRect());
  // R7-1 (blind round 7 returning player: in Greywater Fens the signs lay over the Dimming panel's text): the map's side panels
  // (the Dimming, the Key, Regions) count too, more than a ring, and so do the signs already placed
  const panels = [...((disc.closest('.mbody') || document).querySelectorAll('.xside .xpanel'))].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0);
  const placed = [];
  const over = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  const hit = (a) => rings.reduce((t, b) => t + over(a, b), 0) + (panels.reduce((t, b) => t + over(a, b), 0) + placed.reduce((t, b) => t + over(a, b), 0)) * SIGN_PANEL_WEIGHT;
  const inP = (r) => r.left >= P.left + 2 && r.right <= P.right - 2 && r.top >= P.top + 2 && r.bottom <= P.bottom - 2;
  for (const sign of disc.querySelectorAll(':scope > .xroad')) {
    sign.style.translate = '';
    const r0 = sign.getBoundingClientRect(); if (!r0.width) continue;
    if (!hit(r0) && inP(r0)) { placed.push(r0); continue; }
    const a = (Number(sign.dataset.angle) * Math.PI) / 180; const ux = Math.cos(a); const uy = Math.sin(a);
    // along its angle (out and a little in) and sideways, inside the map's panel; the least covered, then the nearest
    let best = null; let bestK = inP(r0) ? hit(r0) : Infinity; let bestD = 0;
    for (let out = -24; out <= 64; out += 8) for (let side = -SIGN_SIDE_MAX; side <= SIGN_SIDE_MAX; side += 10) {
      const dx = ux * out - uy * side; const dy = uy * out + ux * side;
      const r = { left: r0.left + dx, right: r0.right + dx, top: r0.top + dy, bottom: r0.bottom + dy };
      if (!inP(r)) continue;
      const kk = hit(r); const d = Math.hypot(dx, dy);
      if (kk < bestK - 0.5 || (Math.abs(kk - bestK) <= 0.5 && best && d < bestD)) { best = [dx, dy]; bestK = kk; bestD = d; }
    }
    if (best) sign.style.translate = `${(best[0] / k).toFixed(1)}px ${(best[1] / k).toFixed(1)}px`;
    placed.push(sign.getBoundingClientRect());
  }
  // R6-5 (draft): a sign of two or three lines (its Road's name, where it leads) is kept inside the map's panel, which clips
  for (const sign of disc.querySelectorAll(':scope > .xroad')) {
    const r = sign.getBoundingClientRect(); if (!r.width) continue;
    const dx = r.left < P.left + 2 ? P.left + 2 - r.left : r.right > P.right - 2 ? P.right - 2 - r.right : 0;
    const dy = r.top < P.top + 2 ? P.top + 2 - r.top : r.bottom > P.bottom - 2 ? P.bottom - 2 - r.bottom : 0;
    if (!dx && !dy) continue;
    const [tx, ty] = (sign.style.translate || '0px 0px').split(' ').map((x) => parseFloat(x) || 0);
    sign.style.translate = `${(tx + dx / k).toFixed(1)}px ${(ty + dy / k).toFixed(1)}px`;
  }
  // R7-1: the post line keeps to its sign: its sign end moves with the sign (the svg's 1000 units span the disc)
  const u = 1000 / (disc.offsetWidth || 1000);
  for (const sign of disc.querySelectorAll(':scope > .xroad')) {
    const [tx, ty] = (sign.style.translate || '0px 0px').split(' ').map((x) => parseFloat(x) || 0);
    for (const ln of disc.querySelectorAll(`.xroadln[data-road="${sign.dataset.road}"]`)) {
      if (ln.dataset.x1 == null) { ln.dataset.x1 = ln.getAttribute('x1'); ln.dataset.y1 = ln.getAttribute('y1'); }
      ln.setAttribute('x1', (Number(ln.dataset.x1) + tx * u).toFixed(1)); ln.setAttribute('y1', (Number(ln.dataset.y1) + ty * u).toFixed(1));
    }
  }
}
/** R7-1: how much a sign over a side panel or another sign weighs against one over a ring, and how far it may move sideways (px). */
const SIGN_PANEL_WEIGHT = 4;
const SIGN_SIDE_MAX = 160;
/** Degrees kept between two region names on the rim. */
const RIM_GAP_DEG = 4;
/**
 * Angles (degrees) for labels on a circle so that no two overlap: items { mid, half } (half-widths in degrees), at least
 * `gap` degrees between neighbours, each moved as little as it can be. The circle is cut at the widest free gap between
 * neighbours; along that line neighbours that would meet are pooled into a cluster at their least spacing, centred on the
 * mean of where its labels want to be (pool adjacent violators). Pure; returns the new mids in the items' order, in
 * [0, 360). When the labels cannot all fit on the circle, they are spread evenly.
 */
export function spreadAngles(items, gap = 0) {
  const n = items.length; const norm = (a) => ((a % 360) + 360) % 360;
  if (n < 2) return items.map((x) => norm(x.mid));
  const ord = items.map((x, i) => ({ i, mid: norm(x.mid), half: x.half })).sort((a, b) => a.mid - b.mid);
  if (items.reduce((a, x) => a + 2 * x.half + gap, 0) >= 360) { const out = []; ord.forEach((o, k) => { out[o.i] = norm(ord[0].mid + (k * 360) / n); }); return out; }
  let cut = 0; let widest = -Infinity;
  for (let k = 0; k < n; k++) { const a = ord[k]; const b = ord[(k + 1) % n]; const d = norm(b.mid - a.mid) - a.half - b.half; if (d > widest) { widest = d; cut = (k + 1) % n; } }
  const line = [];
  for (let k = 0; k < n; k++) { const o = ord[(cut + k) % n]; let want = o.mid; while (k && want < line[k - 1].want) want += 360; line.push({ ...o, want }); }
  const need = (a, b) => a.half + b.half + gap;
  const place = (c) => { c.pos = c.items.reduce((a, o, j) => a + o.want - c.offs[j], 0) / c.items.length; return c; };
  const clusters = [];
  for (const o of line) {
    clusters.push(place({ items: [o], offs: [0] }));
    while (clusters.length > 1) {
      const B = clusters[clusters.length - 1]; const A = clusters[clusters.length - 2];
      const aLast = A.items[A.items.length - 1]; const aOff = A.offs[A.offs.length - 1];
      if (B.pos - (A.pos + aOff) >= need(aLast, B.items[0]) - 1e-9) break;
      const base = aOff + need(aLast, B.items[0]);
      clusters.splice(-2, 2, place({ items: [...A.items, ...B.items], offs: [...A.offs, ...B.offs.map((x) => x + base)] }));
    }
  }
  const out = [];
  for (const c of clusters) c.items.forEach((o, j) => { out[o.i] = norm(c.pos + c.offs[j]); });
  return out;
}
/**
 * The fog map's node labels never overlap each other or another node (small screens crowd the hub's ring). Greedy, in
 * order of importance: levels, the player's own clock, toll labels, then the other clocks. A label keeps its place
 * (style.css) when it is free; otherwise it takes the first free spot around its own node (above, below, right, left,
 * the corners, then one more row out), set with the CSS `translate` property so the label's own transform stays. With no
 * free spot it keeps the one that overlaps least. Presentation only: what a label says does not change.
 */
function declutterLabels(disc) {
  if (!disc.isConnected) return;
  const nodes = [...disc.querySelectorAll(':scope > .mnode')];
  const labs = [];
  for (const n of nodes) for (const el of n.querySelectorAll(':scope > .cl, :scope > .mhrs, :scope > .xclock.tag')) { el.style.translate = ''; labs.push({ el, n }); } // R6-5: the Dimming's word tags step aside too
  const shown = labs.filter(({ el }) => el.getClientRects().length > 0);
  // in the disc's own pixels: the window may still be scaling in (its opening animation), which moves and scales every rect
  const D = disc.getBoundingClientRect(); const k = D.width / (disc.offsetWidth || D.width || 1) || 1;
  const box = (r) => ({ l: (r.left - D.left) / k, t: (r.top - D.top) / k, r: (r.right - D.left) / k, b: (r.bottom - D.top) / k });
  const ring = new Map(nodes.map((n) => [n, box((n.querySelector('.ring') || n).getBoundingClientRect())]));
  // demo blind round 3 R3-6 (draft; s0394: a "2 foes" tag under the hub's flag, another under a neighbour's ring): a node's enemy
  // count tries its own place (below, to the right), then the other sides, and keeps off every other node's ring, the flag and the
  // tags already placed. Placed first, so the clocks and toll labels below keep off it.
  declutterFoes(disc, nodes, ring, box);
  // newcomer check 2026-11-15: the Dimming's clocks stay pinned to their nodes; the other labels keep off them
  const fixed = nodes.flatMap((n) => [...n.querySelectorAll(':scope > .xfoes, :scope > .xsite, :scope > .xclock:not(.tag)')].map((x) => ({ n, b: box(x.getBoundingClientRect()) })));
  for (const sg of disc.querySelectorAll(':scope > .xroad')) fixed.push({ n: null, b: box(sg.getBoundingClientRect()) }); // blind round 2: not over a Road's sign
  const rank = ({ el }) => (el.classList.contains('cl') ? 0 : el.classList.contains('urgent') || el.classList.contains('tag') ? 1 : el.classList.contains('mhrs') ? 2 : 3);
  shown.sort((a, b) => rank(a) - rank(b));
  const area = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
  // candidate spots of each label: around its own node first, then any spot near it, nearest first (at most one and a half
  // label widths sideways and four rows up or down)
  const spots = new Map();
  for (const lab of shown) {
    const nat = box(lab.el.getBoundingClientRect()); const w = nat.r - nat.l; const ht = nat.b - nat.t;
    const R = ring.get(lab.n); const cx = (R.l + R.r) / 2; const cy = (R.t + R.b) / 2; const g = 2;
    const at = (x, y) => ({ l: x, t: y, r: x + w, b: y + ht });
    const cand = [nat, at(cx - w / 2, R.t - g - ht), at(cx - w / 2, R.b + g), at(R.r + g, cy - ht / 2), at(R.l - g - w, cy - ht / 2),
      at(R.r + g, R.t - ht), at(R.l - g - w, R.t - ht), at(R.r + g, R.b), at(R.l - g - w, R.b),
      at(cx - w / 2, R.t - 2 * (g + ht)), at(cx - w / 2, R.b + 2 * g + ht), at(nat.l, nat.b + g), at(nat.l, nat.t - g - ht),
      at(R.r + g, R.t - 2 * ht - g), at(R.l - g - w, R.t - 2 * ht - g), at(R.r + g, R.b + ht + g), at(R.l - g - w, R.b + ht + g),
      at(nat.l, nat.b + ht + 2 * g), at(nat.l, nat.t - 2 * (g + ht))];
    const near = [];
    for (let dx = -1.5 * w; dx <= 1.5 * w + 0.1; dx += w / 4) for (let dy = -4 * ht; dy <= 4 * ht + 0.1; dy += ht / 2) near.push(at(cx - w / 2 + dx, (lab.el.classList.contains('mhrs') ? R.t - g - ht : R.b + g) + dy));
    const d2 = (c) => (c.l - nat.l) ** 2 + (c.t - nat.t) ** 2;
    cand.push(...near.sort((a, b) => d2(a) - d2(b)));
    spots.set(lab, { nat, R, cand });
  }
  // text on text costs most, then a label on a node's icon, an unknown node's "?" marker included (after the Dimming
  // spreads, clocks crowd the outer rings: QA playtest 2026-11-11 finding 9), the enemy count or site marks
  const cost = (lab, c, others) => {
    const { R } = spots.get(lab); let k = 0;
    for (const [n, b] of ring) if (n !== lab.n) k += 8 * area(c, b);
    if (!lab.el.classList.contains('cl')) k += 2 * area(c, R); // a level may touch its own ring
    for (const f of fixed) k += 8 * area(c, f.b);
    for (const p of others) k += 50 * area(c, p);
    return k;
  };
  const pick = (lab, others) => {
    const { cand } = spots.get(lab);
    let best = cand[0]; let bestK = cost(lab, best, others);
    for (const c of cand.slice(1)) { if (bestK <= 0) break; const k = cost(lab, c, others); if (k < bestK - 0.5) { best = c; bestK = k; } }
    // still touching something: nudge it a few pixels (the spots are half a row apart; a sliver often clears)
    if (bestK > 0) {
      const base = best;
      nudge: for (const dy of [-2, 2, -4, 4, -6, 6, -8, 8, 0]) for (const dx of [0, -3, 3, -6, 6, -9, 9]) {
        if (!dx && !dy) continue;
        const c = { l: base.l + dx, t: base.t + dy, r: base.r + dx, b: base.b + dy };
        const k = cost(lab, c, others); if (k < bestK - 0.5) { best = c; bestK = k; if (bestK <= 0) break nudge; }
      }
    }
    return { best, k: bestK };
  };
  // greedy in rank order, then two repair passes: a label still on something looks again with every other label placed
  const at = new Map();
  for (const lab of shown) { const { best, k } = pick(lab, [...at.values()].map((x) => x.best)); at.set(lab, { best, k }); }
  for (let pass = 0; pass < 2; pass++) {
    for (const lab of shown) {
      if (at.get(lab).k <= 0) continue;
      const others = shown.filter((x) => x !== lab).map((x) => at.get(x).best);
      const r = pick(lab, others); if (r.k < at.get(lab).k - 0.5) at.set(lab, r);
    }
  }
  for (const lab of shown) {
    const { best } = at.get(lab); const { nat } = spots.get(lab);
    if (best !== spots.get(lab).cand[0]) lab.el.style.translate = `${(best.l - nat.l).toFixed(1)}px ${(best.t - nat.t).toFixed(1)}px`;
  }
  // a node's labels are drawn inside its own layer (the node's transform): nodes with toll labels or clocks sit over
  // plain nodes, the player's own urgent clock over all, so no label hides under a neighbour's ring
  for (const n of nodes) n.style.zIndex = n.classList.contains('here') ? '' : n.querySelector(':scope > .mhrs, :scope > .xclock') ? '3' : '';
}
function declutterFoes(disc, nodes, ring, box) {
  const tags = [];
  for (const n of nodes) for (const el of n.querySelectorAll(':scope > .xfoes')) { el.style.translate = ''; if (el.getClientRects().length > 0) tags.push({ el, n }); }
  if (!tags.length) return;
  const flags = [...disc.querySelectorAll(':scope > .mnode .flagm')].map((f) => box(f.getBoundingClientRect()));
  const signs = [...disc.querySelectorAll(':scope > .xroad')].map((f) => box(f.getBoundingClientRect()));
  const area = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
  const placed = [];
  for (const { el, n } of tags) {
    const nat = box(el.getBoundingClientRect()); const w = nat.r - nat.l; const ht = nat.b - nat.t;
    const R = ring.get(n); const cx = (R.l + R.r) / 2; const cy = (R.t + R.b) / 2; const g = 2;
    const at = (x, y) => ({ l: x, t: y, r: x + w, b: y + ht });
    const cand = [nat, at(cx - w + 6, R.b + g), at(cx - w / 2, R.b + g), at(R.r + g, cy - ht / 2), at(R.l - g - w, cy - ht / 2),
      at(R.r + g, R.t - ht), at(R.l - g - w, R.t - ht), at(cx - w / 2, R.t - g - ht), at(R.r + g, R.b), at(R.l - g - w, R.b), at(nat.l, nat.b + g)];
    const cost = (c) => {
      let k = 0;
      for (const [m, b] of ring) k += (m === n ? 2 : 8) * area(c, b);
      for (const f of flags) k += 12 * area(c, f);
      for (const sg of signs) k += 8 * area(c, sg);
      for (const p of placed) k += 50 * area(c, p);
      return k;
    };
    let best = cand[0]; let bestK = cost(best);
    for (const c of cand.slice(1)) { if (bestK <= 0) break; const k = cost(c); if (k < bestK - 0.5) { best = c; bestK = k; } }
    if (best !== nat) el.style.translate = `${(best.l - nat.l).toFixed(1)}px ${(best.t - nat.t).toFixed(1)}px`;
    placed.push(best);
  }
}
/** The tooltip of a node of the fog map: only what mapView gives of it. */
function expNodeTip(n, mv, v, ctx, m, here, readOnly, act) {
  const z = v.zone; const p = v.player;
  const type = n.hub ? 'hub' : n.know !== 'none' ? n.type : null;
  const full = n.know === 'full';
  const box = h('div.tt-node');
  const L = nodeLevel(n); // D144: an elite fights at its own level (mapView `level`), not the node's
  const lvl = full && L && !n.hub ? h('div', { style: { color: NO_FIGHT.has(n.type) ? NEUTRAL : conColor(L, p.level), fontWeight: 800 } }, `Level ${lv(L)}`) : null;
  // engine-2026-11-15 UI need 3: a named elite (Gorrak in the guided zone, mapView `name`, unseen too) titles his node
  const named = n.name && (n.type === 'elite' || !type) ? n.name : null;
  box.appendChild(h('div.tt-row', h('div.tt-name', n.hub ? z.hubName : named || (type ? NODE_NAME[type] || type : 'Unknown')), lvl));
  const band = mv.bands && mv.bands[n.ring];
  const reg = n.region != null && mv.regions[n.region] ? mv.regions[n.region] : null;
  // D144 (engine-2026-11-13d UI need 9; tactician s0119 "Ring 3 · levels 8-10" and "Level 5"): the ring's band only while the
  // node's own level is not known; a guided zone's scripted or site fight says so (mapView `guided`)
  const ringText = `Ring ${n.ring}${n.guided ? ' · guided fight' : band && !(full && L) ? ` · levels ${lv(band[0])}–${lv(band[1])}` : ''}`;
  box.appendChild(h('div.tt-sub', [n.hub ? 'Zone hub: trainer, vendor and inn' : ringText, reg && reg.name ? reg.name : null].filter(Boolean).join(' · ')));
  const fog = fogState(n, mv);
  if (fog === 'unknown') box.appendChild(h('div.tt-line.muted', 'Not seen yet. The ring (its distance from the hub) gives the level range.'));
  else if (fog === 'typed') box.appendChild(h('div.tt-line.muted', 'Seen from afar: only what kind of place it is.'));
  else if (fog === 'remembered') box.appendChild(h('div.tt-line.muted', 'Remembered: seen before, out of sight now.'));
  if (full && !n.hub) {
    if (n.type === 'quest' && n.title) box.appendChild(h('div.tt-line', { style: { color: token('--accent-cream'), fontWeight: 700 } }, questMark(ctx, n, 'lg-qobj-s', PX.mark), n.title));
    if (n.type === 'dungeon' && n.name) box.appendChild(h('div.tt-line', { style: { color: token('--tip-dungeon'), fontWeight: 700 } }, n.name));
    // R5-2b C3 (draft, text review R5-2.16): the dungeon of the demo's finale zone weakens its boss when cleared (mapView `weakens`)
    if (n.type === 'dungeon' && n.weakens && !n.done && !n.lost) box.appendChild(h('div.tt-line.tt-weakens', DEMO_TEXT.weirTip));
    const dbl = deathblowLine(n.type === 'elite' ? n.deathblow : n.type === 'dungeon' ? n.bossDeathblow : null, n.type === 'dungeon'); // M2b v13 (UI needs 7)
    if (dbl) box.appendChild(dbl);
    // blind demo round 1 (A): a node lost to the Dimming shows only the Dimmed line below (what it held is gone, so its
    // enemies, chest and type text would contradict it); every fight lists the enemy it calls in later (mapView `calls`)
    if (n.lost) { /* the Dimmed line says it */ } else if (n.type === 'dungeon' && n.fights && n.fights.length) {
      n.fights.forEach((f, i) => box.appendChild(h('div.tt-foes', h('span.k', fightHead(i, f.length, n.fightCalls && n.fightCalls[i])), archChips(f))));
      if (n.bossArchetype) box.appendChild(h('div.tt-foes', h('span.k', 'Boss'), archChips([n.bossArchetype])));
    } else if (n.archetypes && n.archetypes.length) {
      box.appendChild(h('div.tt-foes', h('span.k', `${n.type === 'grind' && n.waves > 1 ? 'Wave 1' : n.type === 'treasure' ? 'Guard' : 'Foes'}: ${enemies(n.archetypes.length)}`), archChips(n.archetypes)));
      if (n.calls) box.appendChild(h('div.tt-line.tt-calls', callsText(n.calls)));
    } else if (n.type === 'treasure' && n.guarded === false) box.appendChild(h('div.tt-line', 'Unguarded'));
    // R3-6 (draft): a quest's general text is said by the first quest tip of a screen; the next say their own title only
    if (n.type && !n.lost && (n.type !== 'quest' || told(ctx, 'questDesc', n.id))) box.appendChild(h('div.tt-line.desc', expNodeDesc(n, p, { ...ctx.data.rules, story: !!(v.zone && v.zone.story) })));
    const hd = !n.done && !n.lost && !n.dimmed && ctx.bridge.hardFight ? ctx.bridge.hardFight(n.id) : undefined; // danger cue (draft)
    if (hd && hd.hard) box.appendChild(h('div.tt-warn.danger.tt-hard', hardLine(hd)));
    if (idleTrainer(n, v) && !n.lost) box.appendChild(h('div.tt-warn.tt-idle', idleTrainerLine(v)));
    // R3-6 (draft; returning s0300: a visited Trainer place said "Done" while the level-up said to learn a spell at a trainer): a Trainer
    // place teaches once; with a lesson waiting, the tooltip says where it is taught now
    const waiting = n.type === 'trainer' && n.done && !n.lost && v.trainer && v.trainer.useful;
    if (waiting) box.appendChild(h('div.tt-warn.tt-waiting', trainerDoneLine()));
    if (n.done && !n.lost) box.appendChild(h(`div.tt-hint${n.fled ? '.xfled' : ''}`, n.fled ? PASSED_HERE.fled : waiting ? 'Used' : 'Done')); // R7-2 item 5: a place left by Flee says why it is closed
  }
  // R4-4 (draft): a Road's own block comes after the place's own action (below): the two are separate steps
  if (n.shardfall) box.appendChild(h('div.tt-line', mv.texts && mv.texts.shardfall ? mv.texts.shardfall : 'The Shardfall: the Dimming starts here.'));
  // R3-6 (draft): the full line once per screen, then the short one
  // D186 (R5-1 item 1, draft): a demo run has no Dimmed encounters (mapView dim.fights false): only the loss is said
  if (n.dimmed) box.appendChild(h('div.tt-warn', !dimFights(mv) ? DIMMED_LOST : told(ctx, 'dimmed', n.id) ? 'Dimmed: entering or staying here starts a fight with this zone\'s creatures, made stronger by the dark; what it held is lost.' : 'Dimmed: a fight, and what it held is lost.'));
  // M3 guided run (D138): Gorrak's node is barred until the scripted fights are done; the gate line says how many are left.
  // D150 item 8: no "Dims in N" here (the node's own clock on the map and the Dimming panel say it)
  const gl = n.barred ? gateLine(ctx.data, v.tutorial) : null;
  if (gl) box.appendChild(h('div.tt-warn.gate', gl));
  // D152 (changes-m3-v2.md 2.4): a held corridor node says why the dark keeps off it (content guide.holdLine, draft)
  if (n.held && !n.dimmed && !(mv.dim && mv.dim.off)) { const hl = holdLine(ctx.data); if (hl) box.appendChild(h('div.tt-line.xheldl', hl)); }
  for (const ln of siteLines(n, ctx.view, ctx)) box.appendChild(ln);
  if (spy.armed && !readOnly) { box.appendChild(h('div.tt-hint', 'Click to look here through the Spyglass')); return box; }
  const roadBlock = n.road ? roadTipBlock(n, mv, v, ctx, here) : null;
  // blind panel 2026-11-13 (no tooltip on Gorrak's node): a barred node next to the player is a move mapView lists with
  // `barred` and no heat preview; appending the missing preview threw, so the tooltip never showed. A barred node is no move
  // R7-2 item 5 (draft): a place passed through says so and that it can be fought now; a place left by Flee says why it is closed
  if (m && m.here) box.appendChild(h('div.tt-line.xpassed', PASSED_HERE.line));
  if (m && !(m.barred || n.barred)) {
    box.appendChild(h('div.tt-line', m.here ? PASSED_HERE.click : m.via === 'enter' ? 'Click to enter' : 'Click to walk here'));
    const hp = heatOf(ctx.view, act);
    const pb = previewBlock(hp, ctx, { tag: true }); // D150 item 6: "Costs 3 tolls." and a bonus line when there is one; the tag's colour
    if (pb) box.appendChild(pb);
    const dl = m.via === 'enter' ? dimsLine(hp, z.hubName) : ''; // D163 (draft): the places the Dimming takes while inside
    if (dl) box.appendChild(h('div.tt-line.xdims', dl));
  } else if (m && !gl) box.appendChild(h('div.tt-hint', 'Not here yet.')); // D150 item 23 (the gate line, when there is one, says more)
  else if (here) box.appendChild(h('div.tt-hint', 'You are here'));
  else if (!readOnly) {
    const plan = (n.done || n.hub) && ctx.bridge.travelPlan ? ctx.bridge.travelPlan(n.id) : null;
    if (plan) box.appendChild(h('div.tt-line.xwalk', travelLine(plan)));
    else box.appendChild(h('div.tt-warn', n.hops > 1 ? `Not next to you (${n.hops} steps away): walk next to it first.` : 'Not next to you')); // R5-1 item 13
  }
  if (m && !readOnly && restAsks(n, m, ctx.view.player)) box.appendChild(h('div.tt-hint.xrestask', REST_ASK_HINT));
  if (roadBlock) box.appendChild(roadBlock);
  return box;
}
/**
 * R4-4 (draft; returning s0375, s0380: the exit Road is also a Rest place and the tip mixed the two): a Road place's own block,
 * under the place's own action and its tolls. It names the Road and says what leaving takes: the place and the Road are two steps
 * (reach the place, then Take the Road). In the demo's last zone the demo's leave line says what the Road ends, once per screen.
 */
function roadTipBlock(n, mv, v, ctx, here) {
  const i = (mv.roads || []).indexOf(n.id); const rn = mv.roadNames && mv.roadNames[i] ? mv.roadNames[i] : 'A Road';
  const demo = atDemoExit(v, ctx);
  const box = h('div.tt-road', h('div.tt-rh', `Road: ${rn}`));
  if (n.closed) { box.appendChild(h('div.tt-warn.rclosed', closedRoadLine(ctx.data) || 'Closed for now.')); return box; } // D143
  const fin = demo && finaleOpen(v, ctx) ? finaleOf(v) : null; // R5-2b C (draft): the finale's boss holds the way out
  box.appendChild(demo
    ? h('div.tt-line.demo-leave', told(ctx, 'demoLeave', n.id) ? demoLeaveLine(ctx, v) : fin ? demoFill('roadFinale', { boss: fin.boss }) : 'Taking this Road ends the demo run.')
    : h('div.tt-line', `Leads to ${roadTo(v, ctx)}.`));
  box.appendChild(h('div.tt-sub.tt-road-step', here ? 'Use Take the Road above to leave.' : 'To leave: reach this place, then use Take the Road.'));
  return box;
}
/** R4-3 (draft): the tooltip line of a one-click walk over cleared places. */
export const travelLine = (plan) => `Click to walk here over cleared places: ${plan.path.length} steps, ${tolls(plan.time)}.`;
/** R4-3: send a travel plan's MOVEs one after another; each is sent only while the walk can go on (on the map, no fight). */
function walkPlan(ctx, plan) {
  for (const id of plan.path) {
    ctx.act(() => {
      const v = ctx.bridge.view;
      if (!v || v.phase !== 'MAP' || v.loot || (v.combat && !v.combat.over)) return null;
      const a = { type: 'MOVE', nodeId: id };
      return ctx.bridge.why && ctx.bridge.why(a) ? null : a;
    });
  }
}
/**
 * R6-5 (design 5.2, draft): "Walk there" on a far place's path: the cleared steps one after another (walkPlan), then the last
 * step into the place itself, unless it asks first (a dangerous elite, a rest at nearly full health): then the walk stops next
 * to it and a click on it asks as usual.
 */
function walkPath(ctx, plan, id) {
  walkPlan(ctx, { path: plan.path.slice(0, -1) });
  ctx.act(() => {
    const v = ctx.bridge.view; const mv = v && v.zone && v.zone.exp;
    if (!mv || v.phase !== 'MAP' || v.loot || (v.combat && !v.combat.over)) return null;
    const n = mv.nodes[id]; const m = mv.moves.find((x) => x.nodeId === id);
    if (!n || !m || m.barred || eliteAsks(n, m, v.player, ctx) || restAsks(n, m, v.player)) return null;
    const a = { type: 'MOVE', nodeId: id };
    return ctx.bridge.why && ctx.bridge.why(a) ? null : a;
  });
}
/**
 * R4-3 (skipper s0338: a rest place rested for 4 tolls at 410/445 health; draft): a rest place the player can enter asks
 * first while health (and a mana class's mana) is above this share of its maximum.
 */
export const REST_ASK_SHARE = 0.8;
/** R5-1 item 12: entering this elite place asks first (elitePeril): the danger, the level, and a way not to fight. */
const eliteAsks = (n, m, p, ctx) => !!(m && n && n.type === 'elite' && m.via === 'enter' && !n.done && p && elitePeril(nodeLevel(n), p.level, ctx.bridge.hardFight ? ctx.bridge.hardFight(n.id) : null));
const restAsks = (n, m, p) => !!(m && n && n.type === 'rest' && m.via === 'enter' && p && p.hp > REST_ASK_SHARE * p.maxHp && (p.res.kind !== 'mana' || p.res.cur > REST_ASK_SHARE * p.res.max));
const REST_ASK_HINT = 'You are nearly whole: the click asks before you rest.';
/**
 * M2b v13 (UI needs 7): a node's Deathblow line from mapView (`deathblow` of an elite, `bossDeathblow` of a dungeon): its name,
 * kind (heavy blow or cast) and what answers it; null when the view gives none. M2b v14 (UI need 3): an elite whose name is
 * hidden (a rare without Scout's Eye, every expedition elite) gives only `{ type }`: "Deathblow: a heavy blow (...)" or
 * "Deathblow: a cast (...)", no name.
 */
function deathblowLine(db, boss) {
  if (!db) return null;
  // D150 item 23: one line, no rules for abilities the hero may not own yet (the fight's prompt says how to stop it)
  return h('div.tt-line.tt-db', { dataset: { deathblow: db.id || '', type: db.type } }, h('img', { src: deathblowIcon(), alt: '' }),
    h('b', boss ? 'Its boss has a Deathblow' : 'Has a Deathblow'), ': one huge hit you must stop.');
}
/** The tolls Travel on costs now, from the engine (a dry TRAVEL_ON); the mock's own number in mock mode. */
function travelCost(z, ctx) {
  const hrs = z.travelTime !== undefined ? z.travelTime : ctx.data.rules.time.travel;
  return hrs == null ? '' : hrs > 0 ? ` Costs ${tolls(hrs)}.` : ' Costs no time.';
}
/** D152: the held corridor's mark, a small lamp (drawn in code). */
function lampMark() {
  const d = h('div.xheld', { 'aria-hidden': 'true' });
  d.innerHTML = '<svg viewBox="0 0 16 20" width="100%" height="100%"><path d="M5 3 h6 l1 2 h-8 z" fill="#5a3a18"/><path d="M4.5 5 h7 l-1 9 h-5 z" fill="#ffd27a" stroke="#6a4416" stroke-width="1"/><circle cx="8" cy="9.5" r="2.2" fill="#fff4c8"/><path d="M5 14 h6 v2 h-6 z" fill="#5a3a18"/><path d="M8 0.5 v2.5" stroke="#6a4416" stroke-width="1.2"/></svg>';
  return d;
}
/** The held corridor's tooltip line (content guide.holdLine), or null. */
function holdLine(data) { const g = data.tutorial && data.tutorial.table && data.tutorial.table.guide; return g && g.holdLine ? g.holdLine : null; }
function flagSvg() {
  // art overhaul A4 (draft): under Lantern the hero's place is a lantern pin (ochre, ink edge, lit from the upper right, a
  // lit lantern in it), not a red flag: red is danger's alone (D120)
  if (artStyle() === 'lantern') {
    const d = h('div.flagm.xpin');
    d.innerHTML = '<svg viewBox="0 0 24 32" width="100%" height="100%"><ellipse cx="12" cy="30.2" rx="5.2" ry="1.5" fill="#2b2118" opacity=".38"/>'
      + '<path d="M12 30 C7 22.5 3 18.5 3 11.6 A9 9 0 0 1 21 11.6 C21 18.5 17 22.5 12 30 Z" fill="#d9a441" stroke="#2b2118" stroke-width="1.5"/>'
      + '<path d="M13.6 3.9 A7.9 7.9 0 0 1 19.6 11" fill="none" stroke="#fbe6b0" stroke-width="1.6" stroke-linecap="round"/>'
      + '<path d="M12 28 C9.4 23.6 6.6 20.2 5.4 16.4" fill="none" stroke="#8a6424" stroke-width="1.4" stroke-linecap="round" opacity=".8"/>'
      + '<circle cx="12" cy="11.6" r="5.4" fill="#2b2118"/><circle cx="12" cy="11.6" r="3.7" fill="#f2c56b"/><circle cx="12.6" cy="11" r="1.7" fill="#fff6dc"/></svg>';
    return d;
  }
  const d = h('div.flagm');
  d.innerHTML = '<svg viewBox="0 0 24 30" width="100%" height="100%"><rect x="3" y="2" width="2.4" height="27" fill="#3a2410"/><path d="M5.4 3 L22 7 L5.4 13 Z" fill="#c0281a" stroke="#4a0a04" stroke-width="1"/></svg>';
  return d;
}
function closeBtn(ctx, win) { const b = h('button.xbtn', '×'); b.addEventListener('click', () => ctx.ui.closeWin(win)); return b; }

/**
 * Zone danger of a fight node (rules 7.6, M2 v3; dungeons M2 v4), or null: the extra damage of its enemies, n.danger
 * { lo, hi } from the engine's zoneDanger (the bridge). When the enemies differ, the line says "up to" the highest.
 */
function nodeDanger(n, r) {
  const d = n.danger;
  if (!d || !(d.hi > 0)) return null;
  return `Zone danger: enemies here deal ${d.hi > d.lo ? 'up to ' : ''}+${pct1(d.hi)} damage (above level ${lv(r.dangerFrom)}).`;
}

function nodeTip(n, v, ctx, reach, hp = null) {
  const p = v.player;
  const box = h('div.tt-node');
  box.appendChild(h('div.tt-row', h('div.tt-name', NODE_NAME[n.type] + (n.type === 'elite' && n.rare && n.rareVisible ? ' (rare)' : '')), h('div', { style: { color: NO_FIGHT.has(n.type) ? NEUTRAL : conColor(n.cl, p.level), fontWeight: 800 } }, `Level ${lv(n.cl)}`)));
  if (n.type === 'quest') add(box, h('div.tt-line', { style: { color: token('--accent-cream'), fontWeight: 700 } }, questMark(ctx, n, 'lg-qobj-s', PX.mark), n.title), h('div.tt-sub', `From ${n.giver}`));
  if (n.type === 'elite') add(box, h('div.tt-line', { style: { color: token('--tip-elite'), fontWeight: 700 } }, n.eliteName || 'An elite'), n.level ? h('div.tt-sub', `Elite level ${lv(n.level)}`) : null);
  if (n.type === 'dungeon') add(box, h('div.tt-line', { style: { color: token('--tip-dungeon'), fontWeight: 700 } }, n.dungeon), h('div.tt-sub', `Boss: ${n.bossName}`));
  // M2b v13 (UI needs 7): the special enemy's Deathblow and its kind (mapView `deathblow`, `bossDeathblow`), to plan the answer
  const dbl = deathblowLine(n.type === 'elite' ? n.deathblow : n.type === 'dungeon' ? n.bossDeathblow : null, n.type === 'dungeon');
  if (dbl) box.appendChild(dbl);
  // the enemies (combat v2, mapView): count and role badges per fight; a dungeon lists each trash fight and its boss
  if (n.type === 'dungeon' && n.fights && n.fights.length) {
    n.fights.forEach((f, i) => box.appendChild(h('div.tt-foes', h('span.k', fightHead(i, f.length, n.fightCalls && n.fightCalls[i])), archChips(f))));
    if (n.bossArchetype) box.appendChild(h('div.tt-foes', h('span.k', `Boss: ${n.bossName || 'the boss'}`), archChips([n.bossArchetype])));
  } else if (n.archetypes && n.archetypes.length) {
    box.appendChild(h('div.tt-foes', h('span.k', `${n.type === 'grind' ? 'Wave 1' : n.type === 'treasure' ? 'Guard' : 'Foes'}: ${enemies(n.archetypes.length)}`), archChips(n.archetypes)));
    if (n.calls) box.appendChild(h('div.tt-line.tt-calls', callsText(n.calls))); // blind demo round 1 (A)
  } else if (n.type === 'treasure' && n.guarded === false) box.appendChild(h('div.tt-line', 'Unguarded'));
  else if (n.enemyNames && n.enemyNames.length) box.appendChild(h('div.tt-line.foes', `Foes: ${n.enemyNames.join(', ')}`)); // mock engine: names only
  const escort = n.type === 'elite' && n.archetypes && n.archetypes.length > 1; // blind demo round 1 (A): no "One powerful enemy" beside "Foes: 2"
  box.appendChild(h('div.tt-line.desc', n.type === 'treasure' && n.guarded !== undefined ? treasureDesc(n) : escort ? nodeDesc('elite', ctx.data.rules).replace('One powerful enemy', 'A powerful enemy and its escort') : nodeDesc(n.type, n.type === 'dungeon' && n.fights && n.fights.length ? { ...ctx.data.rules, dungeonTrashFights: n.fights.length } : rulesOf(ctx.view, ctx.data.rules))));
  const danger = nodeDanger(n, ctx.data.rules);
  if (danger) box.appendChild(h('div.tt-warn.danger', danger));
  // the tolls: from the heat preview when the node can be entered now (R.heatView, the engine's tolls and the state the
  // node ends in, H.4), else the node type's tolls
  const hrs = ctx.data.nodeTime ? ctx.data.nodeTime[n.type] : null;
  const pb = hp ? previewBlock(hp, ctx, { tag: true }) : null; // null without the heat rules (the mock): never appended
  if (pb) box.appendChild(pb);
  else if (hrs != null) box.appendChild(h('div.tt-sub', n.type === 'grind' ? `Costs ${tolls(hrs)} a wave.` : `Costs ${tolls(hrs)}.`));
  const H = ctx.data.rules.heat;
  // D186 (R5-1 item 1): no heat state named in a demo run (heatView `off`)
  if (n.visited && n.heat && H && !(v.heat && v.heat.off)) box.appendChild(h('div.tt-sub', `Entered ${HEAT_NAME[n.heat]}${H.gain[n.heat] > 0 || H.rarityUp[n.heat] > 0 ? ': it gave a bonus' : ''}`));
  if (n.visited) box.appendChild(h('div.tt-hint', 'Visited'));
  else if (reach) box.appendChild(h('div.tt-hint', 'Click to travel here'));
  else box.appendChild(h('div.tt-warn', 'Not next to you'));
  return box;
}

// ------------------------------------------------------------------ node dialogs
/**
 * A right-side dialog. Demo blind round 4 R4-3 (skipper s0328-s0336; draft): the buttons (and opts.note, a line such as the
 * bags-full warning) stand in a foot outside the part that scrolls, so the primary button and its Space hint stay in view at
 * 1366x768 however long the body grows (a contract's three cards, the loot shown with a reward, the bags-full line).
 */
function dialog(title, sub, content, actions, opts = {}) {
  const has = (actions && actions.length) || opts.note;
  const el = h('div.dialog.panel.rightside' + (opts.cls ? '.' + opts.cls : '') + (has ? '.hasfoot' : ''), { style: opts.style || {} },
    h('div.wtitle', h('div', h('div.title', { style: { fontSize: '2.2rem' } }, title), sub ? h('div.subtitle', sub) : null), opts.badge || null),
    h('div.body', content),
    has ? h('div.dfoot', opts.note || null, actions && actions.length ? h('div.actions', actions) : null) : null);
  return el;
}
/** R5-1 item 12 (draft): the intro's way out of a dangerous elite: "Flee now (60 % chance)". */
const fleeLabel = (v) => `${ELITE_ASK.flee}${v.legal && v.legal.fleeChance != null ? ` (${Math.round(v.legal.fleeChance * 100)} % chance)` : ''}`;
function btn(label, onClick, cls = '') { const b = h('button.btn' + cls, label); b.addEventListener('click', onClick); return b; }
/** The Space key hint on a dialog's primary button (demo blind round 2 R2-5, returning player item 15: Accept and Engage showed none while Continue did). */
function keyed(b) { b.appendChild(h('span.k', 'Space')); return b; }

function foeList(v, list, ctx) {
  const p = v.player;
  // each enemy at its own level (an elite's is above its escort's), same name and level counted once: "2 × Barn Wolf (level 1)"
  const counts = new Map();
  for (const t of list || []) { const L = t.level ?? v.node.cl; const key = `${L}|${t.name}`; const x = counts.get(key) || { nm: t.name, L, k: 0 }; x.k++; counts.set(key, x); }
  // R2-6 (draft): "2 × Barn Wolf (level 1)": the level after the name, in words, so a bare number never reads as a count
  return h('div.foes', [...counts.values()].map(({ nm, L, k }) => h('div.foe', `${k > 1 ? k + ' × ' : ''}${nm}`, h('span.con', { style: { color: conColor(L, p.level) } }, `(level ${lv(L)})`))));
}
/** Blind demo round 1 (A): the panel's line for the enemy a fight calls in later (the view's `calls`), or null. */
const callsLine = (c) => (c ? h('div.foes-calls', callsText(c, c.name)) : null);

function buildNode(v, ctx) {
  const n = v.node; const p = v.player;
  const left = 'calc(50% + 12rem)';
  // a node entered Hot or Scorched shows what it pays (its entry state, rules 1.7.3) in the dialog's title
  const hb = heatBadge(n.heat, ctx);
  if (n.type === 'quest' && n.step === 'intro') {
    const qm = questMark(ctx, n, 'lg-qobj', PX.card); // art A4 (draft): the quest's objective by its title, Lantern only
    return dialog(n.title, `Quest · level ${lv(n.cl)}`, [
      h('div.qtext.parchment', h('div.giver', `${n.giver} says:`), h('div', `“${n.text}”`)),
      h('div.subtitle', 'Enemies'), foeList(v, n.mobs, ctx), callsLine(n.calls),
      h('div.dim', { style: { fontSize: '1.2rem' } }, 'Reward: experience, gold and a choice of two items.'),
    ], [keyed(btn('Accept', () => ctx.act({ type: 'ACCEPT' }), '.primary'))], { left, badge: qm ? h('span.row.lg-qbadge', hb, qm) : hb });
  }
  if (n.type === 'grind' && n.step === 'intro') {
    const R = ctx.data.rules;
    // the waves on offer are the engine's (heatView lists GRIND_SET_WAVES per legal n) with their tolls and the state they
    // end in; without heat (mock) the rules table's
    const offered = v.heat ? (v.heat.list || []).filter((x) => x.action.type === 'GRIND_SET_WAVES').map((x) => x.action.n) : [];
    const ks = offered.length ? offered : Array.from({ length: R.grindMaxWaves }, (_, i) => i + 1);
    const w = (k) => {
      const a = { type: 'GRIND_SET_WAVES', n: k }; const hp = heatOf(v, a);
      const b = btn('', () => ctx.act(a), k === Math.min(2, ks.length) ? '.primary' : '');
      b.append(`${k} wave${k > 1 ? 's' : ''} · `, tollLabel(h('span.bh', tolls(hp ? hp.time : k * R.time.grindWave)), hp));
      if (hp) { tip(b, () => previewBlock(heatOf(ctx.view, a), ctx)); ghostOn(b, ctx, a); }
      return b;
    };
    const waves = ks.map(w);
    return dialog('Grind', `Level ${lv(n.cl)}`, [h('div.dim', { style: { fontSize: '1.35rem' } }, nodeDesc('grind', rulesOf(v, R))), h('div.subtitle', 'Enemies'), foeList(v, n.mobs, ctx), callsLine(n.calls), h('div.muted', 'You can stop after any wave.')], waves, { left, badge: heatBadge(n.heat, ctx) });
  }
  if (n.type === 'elite' && n.step === 'intro') {
    const e = n.elite || {};
    const eL = n.mobs && n.mobs[0] && n.mobs[0].level ? n.mobs[0].level : n.cl; const eLv = lv(eL);
    const peril = elitePeril(eL, p.level, n.id != null && ctx.bridge.hardFight ? ctx.bridge.hardFight(n.id) : null); // R5-1 item 12
    // section 7 (D150): the elite's own level (its fight's, as the map shows it), not the node's
    return dialog(n.eliteName, `${n.rare ? 'Rare elite' : 'Elite'} · level ${lv(n.mobs && n.mobs[0] && n.mobs[0].level ? n.mobs[0].level : n.cl)}`, [
      e.text ? h('div', { style: { font: 'italic 1.45rem var(--font-title)', color: 'var(--ink-dim)' } }, e.text) : null,
      h('dl.kv', h('dt', 'Threat'), peril ? h('dd.bad.peril', { dataset: { tier: peril.tier } }, perilLine(peril, eLv, lv(p.level))) : h('dd.bad', 'High: elites hit hard and have special abilities'), h('dt', 'Reward'), h('dd', 'Large experience, gold and a guaranteed good item'), n.add && !(n.mobs && n.mobs.length) ? h('dt', 'Escort') : null, n.add && !(n.mobs && n.mobs.length) ? h('dd', n.add.name) : null),
      // blind demo round 1 (A): every enemy of the fight at its level, and the one it calls in later
      n.mobs && n.mobs.length ? h('div.subtitle', 'Enemies') : null, n.mobs && n.mobs.length ? foeList(v, n.mobs, ctx) : null, callsLine(n.calls),
    ], peril
      // R5-1 item 12 (draft): a fight well above the hero: the button in danger's red (D120) and a way out, the flee, said with its odds
      ? [btn(fleeLabel(v), () => ctx.act({ type: 'FLEE' })), btn(ELITE_ASK.go, () => ctx.act({ type: 'ACCEPT' }), '.dangergo')] // no Space: a reflex press does not start it
      : [keyed(btn('Engage', () => ctx.act({ type: 'ACCEPT' }), '.primary'))], { left, badge: h('span.row', { style: { gap: '.5rem' } }, hb, h('span.rank-tag' + (n.rare ? '.rare' : ''), n.rare ? 'Rare' : 'Elite')) });
  }
  if (n.type === 'dungeon' && n.step === 'intro') {
    return dialog(n.dungeon, `Dungeon · level ${lv(n.cl)}`, [
      n.dungeonText ? h('div', { style: { font: 'italic 1.45rem var(--font-title)', color: 'var(--ink-dim)' } }, n.dungeonText) : null,
      h('dl.kv', h('dt', 'Fights'), h('dd', `${n.trash ?? ctx.data.rules.dungeonTrashFights} ${plural(n.trash ?? ctx.data.rules.dungeonTrashFights, 'group')}, then ${n.bossName}`), h('dt', 'Between fights'), h('dd', 'You may eat, change gear, or leave with what you have'), h('dt', 'Warning'), h('dd.bad', 'No fleeing from the dungeon boss')),
      // blind demo round 1 (A): each fight's enemies, the one it calls in later included (mapView `fights`, `fightCalls`)
      n.fights && n.fights.length ? h('div.foes.dfights', n.fights.map((k, i) => h('div.foe', fightHead(i, k, n.fightCalls && n.fightCalls[i]))), h('div.foe', `Then ${n.bossName}`)) : null,
    ], [btn('Enter the dungeon', () => ctx.act({ type: 'ACCEPT' }), '.primary')], { left, badge: hb });
  }
  if (n.type === 'treasure' && n.step === 'intro') {
    return dialog('Treasure', `Level ${lv(n.cl)}`, [h('div', { style: { font: 'italic 1.45rem var(--font-title)', color: 'var(--ink-dim)' } }, n.text || ''), h('div.warn', `A guardian watches the chest: ${n.guard ? n.guard.name : 'an enemy'}.`)], [btn('Fight the guardian', () => ctx.act({ type: 'ACCEPT' }), '.primary')], { left, badge: hb });
  }
  if (n.type === 'treasure' && n.step === 'chest') {
    return dialog('Treasure', `Level ${lv(n.cl)}`, [h('div', { style: { font: 'italic 1.45rem var(--font-title)', color: 'var(--ink-dim)' } }, n.text || 'The chest is yours.')], [keyed(btn('Open the chest', () => ctx.act({ type: 'OPEN_CHEST' }), '.primary'))], { left, badge: hb });
  }
  if (n.step === 'between') {
    const hpTxt = `Health ${fmtNum(p.hp)} / ${fmtNum(p.maxHp)}${p.res.kind === 'mana' ? ` · Mana ${fmtNum(p.res.cur)} / ${fmtNum(p.res.max)}` : ''}`;
    const rations = p.bag.find((s) => s && s.id === 'trail_rations');
    const eat = rations ? btn(`Eat Trail Rations (${rations.count})`, () => ctx.act({ type: 'USE_ITEM', uid: rations.uid })) : null;
    // the next fight: a Grind wave costs tolls (heatView's NEXT_FIGHT); the dungeon's fights cost none
    const next = (label) => { const b = btn(label, () => ctx.act({ type: 'CONTINUE' }), '.primary'); const hp = heatOf(v, { type: 'NEXT_FIGHT' }); if (hp) { tip(b, () => previewBlock(heatOf(ctx.view, { type: 'NEXT_FIGHT' }), ctx)); ghostOn(b, ctx, { type: 'NEXT_FIGHT' }); } return b; };
    if (n.type === 'grind') return dialog('Grind', `Wave ${n.waves} of ${n.wavesChosen} done`, [h('div.dim', hpTxt)], [eat, btn('Stop here', () => ctx.act({ type: 'GRIND_STOP' })), next('Next wave')].filter(Boolean), { left, badge: hb });
    const trash = n.trash ?? ctx.data.rules.dungeonTrashFights; // the boss is fight trash + 1 (the bridge's count for this map)
    return dialog(n.dungeon, `Fight ${n.fightNo} of ${trash + 1} cleared`, [h('div.dim', hpTxt), n.fightNo === trash ? h('div.warn', `Next: ${n.bossName}. There is no fleeing from the boss.`) : null],
      [eat, btn('Leave the dungeon', () => ctx.act({ type: 'DUNGEON_LEAVE' })), next(n.fightNo === trash ? 'Face the boss' : 'Press on')].filter(Boolean), { left, badge: hb });
  }
  if (n.type === 'rest') {
    return dialog('Rest', 'Campfire', [h('div', { style: { font: 'italic 1.5rem var(--font-title)', color: 'var(--ink-dim)' } }, 'You rest by the fire until the ache leaves your bones.'),
      h('dl.kv', h('dt', 'Health'), h('dd.good', 'Full'), h('dt', RES_WORD[p.res.kind] || 'Resource'), h('dd.good', 'Full'), p.pet ? h('dt', 'Pet') : null, p.pet ? h('dd.good', 'Restored') : null, h('dt', 'Rested'), h('dd', { style: { color: token('--rested-text') } }, `${fmtNum(p.rested)} XP: kills give double experience`))],
    [keyed(btn('Continue', () => ctx.act({ type: 'LEAVE' }), '.primary'))], { left });
  }
  if (n.type === 'shrine') {
    const cards = h('div.choice-cards', (n.boons || []).map((b, i) => {
      const c = h('div.icard', h('img', { src: named(`boon:${b.id}`, boonGlyph(b.id), 'heal'), alt: '' }), h('div', h('div.nm', { style: { color: token('--boon-name') } }, b.name), h('div.meta', b.text)));
      c.addEventListener('click', () => ctx.act({ type: 'CHOOSE_REWARD', i }));
      return c;
    }));
    return dialog('Shrine', 'Choose one blessing', [h('div', { style: { font: 'italic 1.45rem var(--font-title)', color: 'var(--ink-dim)' } }, n.text || 'An old shrine hums softly.'), cards], [], { left });
  }
  return null;
}
const boonGlyph = (id) => ({ return: 'ember', insight: 'stars3', fury: 'flame', plenty: 'coin', mending: 'cross', clarity: 'tome' }[id] || 'spark');

// ------------------------------------------------------------------ loot & rewards
function buildLoot(v, ctx) {
  const L = v.loot; const p = v.player;
  const win = h('div.loot.panel.rightside');
  // spoils of a node entered Hot or Scorched (its heat state, rules 1.7.3): a badge by the title
  // Demo blind round 2 R2-3 (returning player item 5: "Leave then Leave again"; draft): Leave is one click. Its label says
  // what it leaves ("Leave 2 behind"), so the click is informed; × does the same
  const waiting = (L.items || []).filter((it) => it.pending).reduce((a, it) => a + (it.uids ? it.uids.length : 1), 0); // pieces, not rows: a junk stack is several
  const leaveFn = () => ctx.act({ type: 'LOOT_CLOSE' });
  win.appendChild(h('div.wtitle', h('div.row', { style: { gap: '.8rem', alignItems: 'center' } }, h('div.title', L.title || 'Loot'), heatBadge(v.node && v.node.heat, ctx)), closeLootBtn(leaveFn)));
  if (ctx.ui.recap) win.appendChild(recapEl(ctx)); // R5-2c E2 (draft): the fight autoplay just won at 4× or Instant, in one line
  const rows = h('div.rows');
  lootRows(L, v, ctx, rows);
  if (!(L.items || []).length && !L.gold && !L.xp) rows.appendChild(h('div.muted', { style: { padding: '1rem' } }, 'Nothing of value.'));
  win.appendChild(rows);
  const pending = (L.items || []).filter((it) => it.pending || (!it.inBag && L.items && !('inBag' in it))).length;
  // R2-3 (skipper re-test: "Space stops working with full bags"; draft): Space always moves on. Take all takes what fits
  // (the bridge's dry run, L.fit) and leaves the rest; the foot says so before the press, once (the one bags-full line)
  const fit = L.fit || { take: waiting, left: 0 };
  const label = !pending ? 'Continue' : fit.left === 0 ? 'Take all' : fit.take > 0 ? 'Take what fits' : 'Continue';
  const take = btn(label, () => ctx.act({ type: 'LOOT_TAKE_ALL' }), '.primary');
  take.appendChild(h('span.k', 'Space'));
  // R5-1 item 2 (draft): the items a carry limit keeps out (one Ember of Return) are named as such, not as full bags
  const carry = fit.carry || []; const full = fit.left - carry.length > 0;
  if (fit.left) tip(take, () => h('div', h('div.tt-name', label), h('div.tt-line', fit.take ? `Takes ${fit.take} ${plural(fit.take, 'item')}; ${fit.left} ${plural(fit.left, 'item')} stay behind.` : full ? `Your bags are full: ${fit.left} ${plural(fit.left, 'item')} stay behind.` : carryLine(carry)), full ? h('div.tt-hint', 'Equip now keeps an upgrade.') : null));
  const nx = nextStrip(L); if (nx) win.appendChild(nx);
  const note = fit.left ? h('span.warn' + (full ? '.bfull' : '.bcarry'), full ? BAGS_FULL : carryLine(carry)) : h('span.muted.nowrap', `Bags ${p.bag.filter(Boolean).length}/${p.bag.length}`);
  // Leave only when it does something Take all does not (it leaves items that would fit)
  const leave = pending && fit.take > 0 ? btn(`Leave ${waiting} behind`, leaveFn) : null;
  if (leave) leave.dataset.leave = String(waiting);
  win.appendChild(h('div.foot', note, h('div.row', { style: { gap: '.6rem' } }, leave, take)));
  return win;
}
/**
 * The rows of a loot window (L: the view's loot, or the loot shown with a reward, loot.found): gold, experience, the needle
 * trap, the junk sold and each item with its actions. Appends to rows.
 */
function lootRows(L, v, ctx, rows) {
  const p = v.player;
  // D150 item 19: no notes under the coins and the experience (Continue already says they are yours)
  if (L.gold) rows.appendChild(h('div.lrow', { style: { cursor: 'default' } }, h('img', { src: icon('coin', 'gold'), alt: '' }), h('div', h('div.nm', moneyEl(L.gold)))));
  if (L.xp) rows.appendChild(h('div.lrow', { style: { cursor: 'default' } }, h('img', { src: icon('stars3', 'epic'), alt: '' }), h('div', h('div.nm', { style: { color: token('--xp-text') } }, `${fmtNum(L.xp)} experience`))));
  if (L.trap) rows.appendChild(h('div.lrow', { style: { cursor: 'default' } }, h('img', { src: icon('trap', 'blood'), alt: '' }), h('div', h('div.nm.bad', 'A needle trap!'), h('div.meta', 'You lost some health opening it.'))));
  // R2-3 (draft): the junk of these spoils was sold as it was picked up (the bridge's CASH_JUNK): one row with its price
  if (L.junk && L.junk.count) rows.appendChild(h('div.lrow.junksold', { style: { cursor: 'default' } }, h('img', { src: icon('junk', 'earth'), alt: '' }), h('div', h('div.nm.r-junk', junkRowText(L.junk.count)), h('div.meta', moneyEl(L.junk.gold), junkPriceSaid(ctx, v) ? ' · at the vendor\'s price' : null))));
  (L.items || []).forEach((it, i) => {
    const worn = it.kind === 'gear' && !!p.equip[it.slot] && p.equip[it.slot].uid === it.uid; // put on from this window
    const up = ctx.bridge.upgrade(it).up; // blind Legacy v2 (s0502): never for another class's main stat
    const meta = it.kind === 'gear' ? `${cap(it.slot)} · item level ${lv(it.ilvl)}` : it.kind === 'junk' ? 'Junk' : 'Consumable';
    const tag = worn ? h('span.good', ' · equipped') : up ? h('span.good', ' · ▲ upgrade') : null; // D150 item 19: no "in your bags" note
    const r = h('div.lrow.' + (it.rarity || 'common'), { dataset: { uid: it.uid } }, h('img', { src: itemIcon(it), alt: '' }), h('div.grow', h('div.nm.r-' + it.rarity, it.name + (it.count > 1 ? ` ×${it.count}` : ''), it.heatUp ? heatBadge(it.heatUp, ctx, 'item') : null), h('div.meta', meta, tag)));
    // blind round 2 (casual re-run s0071-s0079): every gear row of the spoils and of a chest offers "Equip now", and a click
    // on the row does the same: from the bags (EQUIP), or from the loot window when the bags were full (LOOT_EQUIP)
    const inBags = () => { const b = ctx.bridge.view.player; return !!(b && b.bag.some((x) => x && x.uid === it.uid)); };
    // demo blind round 4 R4-3 (skipper s0308, s0313: level 3 trousers swapped for level 2 Waders; draft): Equip now only on an
    // upgrade (or an empty slot), as on the reward cards; another piece is taken (or dropped) and put on from the bags
    const equip = it.kind === 'gear' && !worn && up ? () => ctx.act(it.pending ? { type: 'LOOT_EQUIP', i } : () => (inBags() ? { type: 'EQUIP', uid: it.uid } : null)) : null;
    if (it.pending) {
      const acts = h('div.row', { style: { gap: '.35rem' } });
      if (equip) acts.appendChild(miniBtn('Equip now', equip, '.eqnow'));
      acts.appendChild(miniBtn('Take', () => ctx.act({ type: 'LOOT_TAKE', i })));
      acts.appendChild(miniBtn('Drop', () => ctx.act({ type: 'LOOT_DROP', i })));
      r.appendChild(acts);
      r.style.cursor = 'default';
    } else if (equip) {
      r.appendChild(miniBtn('Equip now', equip, '.eqnow'));
      r.addEventListener('click', equip);
    } else if (!it.inBag) r.addEventListener('click', () => ctx.act({ type: 'LOOT_TAKE', i }));
    else r.style.cursor = 'default';
    const hint = it.pending ? (equip ? 'Waiting in the loot window: equip, take or drop it' : 'Waiting in the loot window: take or drop it') : equip ? 'Click or Equip now: put it on' : worn ? null : it.inBag ? 'Already in your bags' : 'Click to take';
    tip(r, () => itemTip(it, ctx, { hint }), { avoid: '.loot .lrow, .loot .foot' });
    rows.appendChild(r);
  });
}
/**
 * The reward windows that follow the one on screen (the bridge's loot.next), in one line: "Next  Quest complete: The Lost
 * Ledger, then Contract complete: Cull reedfolk" (QA playtest 2026-11-11 finding 8: the windows come one after the other).
 */
function nextStrip(L) {
  const list = L.next || []; if (!list.length) return null;
  const word = (x) => (x.kind === 'contract' ? `Contract complete: ${x.title}` : x.kind === 'story' ? `Zone story complete: ${x.title}` : x.kind === 'bounty' ? x.title : `Quest complete: ${x.title}`);
  return h('div.lnext', { dataset: { next: list.map((x) => x.kind).join(',') } }, h('span.nx', 'Next'), h('span.nt', list.map(word).join(', then ')));
}
function miniBtn(label, fn, cls = '') { const b = h('button.btn.small' + cls, { type: 'button' }, label); b.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); return b; }
function closeLootBtn(fn) { const b = h('button.xbtn', '×'); b.addEventListener('click', fn); return b; }
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/**
 * The reward a press of Space takes (demo blind round 2 R2-3, skipper re-test s0205, s0207: two "Not an upgrade" items, no
 * button, Space ignored; draft): the biggest upgrade, put on (Equip now); with none, the item closest to what is worn for
 * the class's main stat (another class's main stat last). up(it) is the bridge's upgrade info. Returns { i, equip }.
 */
export function defaultPick(choices, up) {
  let best = null;
  (choices || []).forEach((it, i) => {
    const U = up(it); const rank = U.up ? 2 : U.off ? 0 : 1;
    const d = U.up && U.empty ? Infinity : U.diff || 0;
    if (!best || rank > best.rank || (rank === best.rank && d > best.d)) best = { i, rank, d, equip: !!(U.up && it.kind === 'gear') };
  });
  return best ? { i: best.i, equip: best.equip } : null;
}

/** R5-2c E2 (draft): the recap line of the fight autoplay just won at 4× or Instant (app.js noteRecap), under a loot or reward title. */
const recapEl = (ctx) => h('div.recap', { role: 'note' }, ctx.ui.recap);
function buildReward(v, ctx) {
  const L = v.loot; const p = v.player;
  const pick = defaultPick(L.choices, (it) => ctx.bridge.upgrade(it));
  const equipNow = (it, i) => {
    ctx.act({ type: 'CHOOSE_REWARD', i, equip: true });
    ctx.act(() => { const b = ctx.bridge.view.player; return b && b.bag.some((x) => x && x.uid === it.uid) ? { type: 'EQUIP', uid: it.uid } : null; });
  };
  const cards = h('div.choice-cards', (L.choices || []).map((it, i) => {
    const U = ctx.bridge.upgrade(it); const up = U.diff; // blind Legacy v2 (s0502): another class's main stat is never an upgrade
    // R7-5c (design-2026-12-12-r7.md 3.3, draft): in a demo run the line says what the piece does for the hero ("▲ +4 % damage,
    // +12 health"), not its score; the full game keeps the score line
    const dl = upgradeCardLine(U, ctx.bridge.upgradeDelta ? ctx.bridge.upgradeDelta(it) : null, it, p.equip[it.slot] || null);
    const stats = Object.entries(it.stats || {}).filter(([k, val]) => ['sta', 'agi', 'int', 'spi', 'power'].includes(k) && val > 0).map(([k, val]) => `+${val} ${STAT_NAMES[k] || k}`).join('  '); // D150: full stat names
    // blind panel 2026-11-13 (item 9): a reward that fills an empty slot or is an upgrade offers "Equip now": it is chosen
    // and put on at once (CHOOSE_REWARD, then EQUIP of the same item once it is in the bags)
    const offer = it.kind === 'gear' && U.up;
    const eq = offer ? h('button.btn.small.eqnow', { type: 'button', dataset: { uid: it.uid } }, 'Equip now') /* not .primary: Space keeps choosing nothing here */ : null;
    const c = h('div.icard' + (pick && pick.i === i ? '.dflt' : ''), h('img', { src: itemIcon(it), alt: '' }), h('div', h('div.nm.r-' + it.rarity, it.name, it.heatUp ? heatBadge(it.heatUp, ctx, 'item') : null), h('div.meta', `${cap(it.slot)} · item level ${lv(it.ilvl)}`), h('div.stats', stats || ' '), dl ? h('div.upg.' + dl.cls, { dataset: { delta: '1' } }, dl.text) : h('div.upg.' + (U.up ? 'good' : 'muted'), !U.up ? 'Not an upgrade' : up > 0 ? `▲ Upgrade (+${Math.round(up * 10) / 10} score)` : '▲ Empty slot'),
      // R6-6 (draft): with full bags the card names the trade before the pick (R.rewardRoom: junk, the worst old piece, or as gold)
      it.room ? h('div.roomline', { dataset: { room: it.room.kind } }, roomLine(it.room)) : null, eq));
    c.addEventListener('click', () => ctx.act({ type: 'CHOOSE_REWARD', i }));
    // Legacy bugs 2026-11-19 (blind returning player s0044, s0160): the engine puts it on in the choice's own step
    // (CHOOSE_REWARD `equip`), before a Dimmed encounter that starts at once, and from the loot window when the bags are
    // full; the EQUIP after it is for an engine without the option (the mock), and sends nothing once the item is worn
    if (eq) eq.addEventListener('click', (e) => { e.stopPropagation(); equipNow(it, i); });
    // blind Legacy v2 (s0318): with full bags Equip now leaves the replaced piece behind (the bridge's CHOOSE_REWARD), and says so first (draft)
    const leaves = () => !!p.equip[it.slot] && p.bag.every(Boolean);
    const eqTrade = it.roomEquip ? `; ${roomLine(it.roomEquip).replace(/^Equip now: /, '')}` : !('room' in it) && leaves() ? `; your bags are full, so your ${p.equip[it.slot].name} is left behind` : '';
    if (eq && it.roomEquip) eq.dataset.room = it.roomEquip.kind;
    tip(c, () => itemTip(it, ctx, { hint: eq ? `Click to choose this reward · Equip now: choose it and put it on${eqTrade}` : 'Click to choose this reward' }), { avoid: '.choice-cards .icard' }); // blind round 2 (skipper s0045): not over another card's Equip now
    return c;
  }));
  // the default pick's button (R2-3, draft): Space presses it (the dialog's primary)
  const dIt = pick ? L.choices[pick.i] : null;
  const dBtn = dIt ? btn(`${pick.equip ? 'Equip' : 'Take'} ${dIt.name}`, () => (pick.equip ? equipNow(dIt, pick.i) : ctx.act({ type: 'CHOOSE_REWARD', i: pick.i })), '.primary.dpick') : null;
  if (dBtn) {
    dBtn.appendChild(h('span.k', 'Space'));
    dBtn.dataset.pick = String(pick.i);
    tip(dBtn, () => h('div', h('div.tt-name', dIt.name), h('div.tt-line', pick.equip ? 'The biggest upgrade here: chosen and put on.' : 'None of these is an upgrade; this one is the closest to what you wear.'), h('div.tt-hint', 'Or click the reward you want.')));
  }
  const btns = dBtn ? [dBtn] : [];
  // demo blind round 4 R4-3 (skipper top 3, point 3: "one panel for loot and reward"; draft): the fight's loot (or an item
  // still waiting for room) shows in the reward's own panel, above the choice; choosing a reward takes it too (the bridge's
  // CHOOSE_REWARD: what fits, the rest left behind with one log line). The bags-full line stands in the foot, by the button
  const found = foundBlock(L, v, ctx);
  // R6-6 (draft): with the room rule the cards say what makes room, so no bags-full warning
  const full = !(L.choices || []).some((it) => 'room' in it) && (p.bag.every(Boolean) || !!(L.found && L.found.fit && L.found.fit.left));
  const note = h('div.rnote', full ? h('div.warn.bfull', BAGS_FULL) : null, nextStrip(L));
  const opts = (o) => ({ ...o, cls: o.cls ? `${o.cls}.rwd` : 'rwd', note: note.childNodes.length ? note : null });
  if (L.kind === 'bounty') {
    // D152 (changes-m3-v2.md 1.4): Gorrak's bounty on a first run: its line (content guide.bountyLine, draft), what it paid
    // (the bridge's sums of its `why: 'bounty'` XP and gold) and its item choice
    return dialog(L.title, '', [
      L.text ? h('div.qtext.parchment.bounty', h('div.turnin', L.text)) : null,
      h('div.row', { style: { gap: '2rem' } }, L.xp ? h('span', { style: { color: token('--xp-text'), fontWeight: 700, fontSize: '1.35rem' } }, `+${fmtNum(L.xp)} XP`) : null, L.gold ? h('span', moneyEl(L.gold)) : null),
      ctx.ui.recap ? recapEl(ctx) : null, h('div.subtitle', 'Choose one reward'), cards, found,
    ], btns, opts({ style: { width: '60rem' }, cls: 'bounty-reward' }));
  }
  if (L.kind === 'contract') {
    // a completed contract (expedition.md 3.1, 9.3): paid at once on its last site; its item choice as the story's
    const c = L.contract;
    const head = h('div.qtext.parchment.ctr', c ? h('div.giver', h('img', { src: kindIcon(c.kind), alt: '' }), contractTitle(c, ctx.data.content)) : null, h('div.turnin', `“${contractDoneLine(c, L.hubName, ctx.data.content)}”`));
    if (c) tip(head, () => contractTip(c, ctx, { status: 'Complete' }));
    return dialog('Contract complete', c ? `Zone ${c.z} · ${c.zoneName}` : '', [head,
      h('div.row', { style: { gap: '2rem' } }, L.xp ? h('span', { style: { color: token('--xp-text'), fontWeight: 700, fontSize: '1.35rem' } }, `+${fmtNum(L.xp)} XP`) : null, L.gold ? h('span', moneyEl(L.gold)) : null),
      ctx.ui.recap ? recapEl(ctx) : null, h('div.subtitle', 'Choose one reward'), cards, found,
    ], btns, opts({ style: { width: '60rem' }, cls: 'contract-reward' }));
  }
  const story = L.kind === 'story';
  return dialog(story ? 'Zone story complete' : 'Quest complete', L.title, [
    h('div.qtext.parchment', L.giver ? h('div.giver', `${L.giver} says:`) : null, h('div.turnin', `“${L.text}”`)),
    h('div.row', { style: { gap: '2rem' } }, L.xp ? h('span', { style: { color: token('--xp-text'), fontWeight: 700, fontSize: '1.35rem' } }, `+${fmtNum(L.xp)} XP`) : null, L.gold ? h('span', moneyEl(L.gold)) : null),
    ctx.ui.recap ? recapEl(ctx) : null, h('div.subtitle', story ? 'Choose one rare reward' : 'Choose your reward'), cards, found,
  ], btns, opts({ style: { width: '60rem' } }));
}
/**
 * Demo blind round 4 R4-3 (draft): the loot shown with a reward (the bridge's loot.found: the fight's spoils, or an item
 * waiting for room in the bags), as compact loot rows under one heading that says choosing takes it; null without.
 */
function foundBlock(L, v, ctx) {
  const F = L.found; if (!F) return null;
  // the coins, experience, needle trap and junk sold in one line; the items as compact rows (their own actions)
  const bits = [F.gold ? h('span.fb', moneyEl(F.gold)) : null, F.xp ? h('span.fb', { style: { color: token('--xp-text') } }, `${fmtNum(F.xp)} experience`) : null,
    F.trap ? h('span.fb.bad', 'A needle trap!') : null, F.junk && F.junk.count ? h('span.fb.r-junk', junkRowText(F.junk.count), ' ', moneyEl(F.junk.gold)) : null].filter(Boolean);
  const rows = h('div.rows.frows');
  lootRows({ items: F.items }, v, ctx, rows);
  if (!bits.length && !rows.childNodes.length) return null;
  const waits = (F.items || []).some((it) => it.pending);
  return h('div.found', { dataset: { found: String((F.items || []).length) } },
    h('div.fhead', h('span.ft', F.title || 'Loot'), heatBadge(v.node && v.node.heat, ctx), ...bits, h('span.muted.fs', waits ? FOUND_TAKEN : FOUND_YOURS)), rows.childNodes.length ? rows : null);
}
/** R4-3 (draft): the line by the loot in a reward's panel: choosing takes what waits, or it is in the bags already. */
export const FOUND_TAKEN = 'Taken with your reward, as far as your bags allow';
export const FOUND_YOURS = 'In your bags';

// ------------------------------------------------------------------ vendor & trainer
/**
 * The hub Vendor card's line (blind round 2, tactician s0028): what the hub vendor sells now. Gear while the zone's stock
 * holds unsold gear (or before the stock is drawn: the engine always stocks VENDOR_GEAR_STOCK pieces), else supplies only.
 */
export function vendorMeta(v) {
  const left = v.hub && v.hub.gearLeft;
  return left === 0 ? 'Potions and rations (gear sold out)' : 'Potions, rations and gear';
}
function buildVendor(v, ctx) {
  const n = v.node; const p = v.player;
  // blind round 2 (tactician s0028: "sells only consumables"): the gear rows came last and sat below the list's fold at
  // 1366x768. Gear now comes first; data-i keeps the engine's stock index (BUY), the list shows a cue when more is below.
  const rowsOf = (n.stock || []).map((it, i) => [it, i]).sort((a, b) => (a[0].kind === 'gear' ? 0 : 1) - (b[0].kind === 'gear' ? 0 : 1) || a[1] - b[1]);
  // Demo blind round 2 R2-3 (newcomer s0226-s0241, skipper s0193-s0308: bought gear sat in the bags and was left behind;
  // draft): an upgrade is put on as it is bought ("Buy and equip": BUY, then EQUIP of the same item; the worn piece goes to
  // the bags, where it can be sold), and an upgrade already in the bags has Equip beside Sell
  const equipAfter = (uid) => ctx.act(() => { const b = ctx.bridge.view.player; return b && b.bag.some((x) => x && x.uid === uid) ? { type: 'EQUIP', uid } : null; });
  const stock = snapRows(scrollCue(h('div.list', rowsOf.map(([it, i]) => {
    const up = !it.sold && it.kind === 'gear' && ctx.bridge.upgrade(it).up;
    const r = h('div.trow' + (it.sold ? '.locked' : ''), { dataset: { i: String(i) } }, h('img', { src: itemIcon(it), alt: '' }), h('div', h('div.nm.r-' + it.rarity, it.name), h('div.meta', it.kind === 'gear' ? `${cap(it.slot)} · item level ${lv(it.ilvl)}` : 'Consumable', up ? h('span.good', ' · ▲ upgrade') : null)),
      h('div.right', it.sold ? h('span.muted', 'Sold') : moneyEl(it.price, { lack: p.gold < it.price }), it.sold ? null : h('button.btn.small' + (p.gold < it.price ? '.disabled' : '') + (up ? '.eqnow' : ''), up ? 'Buy and equip' : 'Buy')));
    if (!it.sold) r.querySelector('button').addEventListener('click', () => { ctx.act({ type: 'BUY', i }); if (up) equipAfter(it.uid); });
    tip(r, () => itemTip(it, ctx, { price: it.price, hint: up ? 'Buy and equip: bought and put on; what you wear now goes to your bags' : undefined }));
    return r;
  }))));
  const bag = h('div.list', p.bag.filter(Boolean).map((it) => {
    const up = it.kind === 'gear' && ctx.bridge.upgrade(it).up;
    const eq = up ? h('button.btn.small.eqnow', 'Equip') : null;
    const r = h('div.trow', h('img', { src: itemIcon(it), alt: '' }), h('div', h('div.nm.r-' + it.rarity, it.name + (it.count > 1 ? ` ×${it.count}` : '')), h('div.meta', it.sell ? moneyText(it.sell * (it.count || 1)) : it.kind === 'gear' ? `${cap(it.slot)} · item level ${lv(it.ilvl)}` : it.kind === 'junk' ? 'Junk' : 'Consumable', up ? h('span.good', ' · ▲ upgrade') : null)), h('div.right', eq, h('button.btn.small.sell', 'Sell')));
    r.querySelector('button.sell').addEventListener('click', () => ctx.act({ type: 'SELL', uid: it.uid }));
    if (eq) eq.addEventListener('click', () => ctx.act({ type: 'EQUIP', uid: it.uid }));
    tip(r, () => itemTip(it, ctx, {}));
    return r;
  }));
  // R5-1 item 5 (draft; blind round 5 newcomer: "about eight items sold one click at a time"): one button sells every junk
  // item and every piece of gear the class cannot use, its count and total on the button before the press (the view's
  // `spare`, R.spareView); its tooltip names the items. Without the engine's view (the mock) the old "Sell junk" stays.
  const sp = n.spare || null;
  const hasJunk = p.bag.some((s) => s && s.kind === 'junk');
  let spareBtn = null;
  // R6-6 (design 6.1, draft): with old gear in play (sp.oldGear, the demo) the button reads "Sell old gear and junk: N items"
  // and its press first opens the list of what is sold, each with its price, and one Sell button; nothing is sold before
  let spareList = null;
  if (sp && sp.oldGear) {
    const key = sp.rows.map((r) => r.uid).join(',');
    const open = spareAsk.armed === key;
    spareBtn = h('button.btn.sellspare.sellold' + (open ? '.on' : ''), { type: 'button', dataset: { count: String(sp.count), gold: String(sp.gold), old: String(sp.old) } }, spareOldLabel(sp), ' · ', moneyEl(sp.gold));
    spareBtn.addEventListener('click', () => { spareAsk.armed = open ? null : key; ctx.ui.refreshScreens(); });
    tip(spareBtn, () => h('div', h('div.tt-name', SPARE_OLD.label), h('div.tt-line', SPARE_OLD.tip), h('div.tt-hint', 'Click to see the list first')));
    if (open) {
      const sell = btn(SPARE_OLD.sell, () => { spareAsk.armed = null; ctx.act({ type: 'SELL_SPARE' }); }, '.primary.spare-go');
      sell.appendChild(document.createTextNode(' · ')); sell.appendChild(moneyEl(sp.gold));
      const keep = btn(SPARE_OLD.keep, () => { spareAsk.armed = null; ctx.ui.refreshScreens(); }, '.spare-keep');
      spareList = h('div.sparelist', { role: 'dialog', 'aria-label': SPARE_OLD.head, dataset: { rows: String(sp.rows.length) } }, h('div.sl-head', SPARE_OLD.head),
        scrollCue(h('div.sl-rows', sp.rows.map((r) => h('div.sl-row', { dataset: { uid: r.uid } }, h('span.nm.r-' + (r.rarity || (r.kind === 'junk' ? 'junk' : 'common')), `${r.name || 'an item'}${r.qty > 1 ? ` ×${r.qty}` : ''}`), h('span.sl-price', moneyEl(r.value)))))),
        h('div.row.sl-btns', keep, sell));
    }
  } else if (sp) {
    spareBtn = h('button.btn.sellspare', { type: 'button', dataset: { count: String(sp.count), gold: String(sp.gold) } }, spareLabel(sp), ' · ', moneyEl(sp.gold));
    spareBtn.addEventListener('click', () => ctx.act({ type: 'SELL_SPARE' }));
    tip(spareBtn, () => h('div', h('div.tt-name', spareLabel(sp)), h('div.tt-line', SPARE_TIP), h('div.tt-line.spare-list', sp.names.join(', ')), h('div.tt-line.num', 'Total: ', moneyEl(sp.gold))));
  } else if (hasJunk && !('spare' in n)) spareBtn = btn('Sell junk', () => ctx.act({ type: 'SELL_JUNK' }));
  const win = h('div.svc.panel.rightside', { style: { width: '74rem' } },
    h('div.wtitle', h('div', h('div.title', n.origin === 'hub' ? 'Vendor' : 'Wandering merchant'), h('div.subtitle', `Buy and sell.${visitToll(ctx, 'vendor')}`)), h('div.row', moneyEl(p.gold))),
    h('div.vendor-cols', h('div', h('h3', 'For sale'), stock), h('div', h('h3', 'Your bags'), bag)),
    spareList,
    h('div.row', { style: { justifyContent: 'flex-end', padding: '0 1.4rem 1.4rem' } }, spareBtn, btn('Done', () => { spareAsk.armed = null; ctx.act({ type: 'LEAVE' }); }, spareList ? '' : '.primary')));
  return win;
}

/**
 * R4-4 (draft; returning s0333: the Trainer's toll was thought to come with the hub contract): the tolls a visit to this service
 * cost, said in its own window: " The visit cost 1 toll." The engine charges them on entering (openService), not on training and
 * not on taking a contract; '' where the rules table has none.
 */
function visitToll(ctx, kind) {
  if (!run1Shows.hours(ctx.view, ctx.data)) return ''; // R6-4: a demo first run says no times before fight 3
  const t = ctx.data.rules && ctx.data.rules.time && ctx.data.rules.time[kind];
  return t > 0 ? ` The visit cost ${tolls(t)}.` : '';
}
function buildTrainer(v, ctx) {
  const p = v.player; const list = v.legal.trainer || [];
  const rows = snapRows(scrollCue(h('div.list', list.map((e) => {
    const sp = ctx.data.spells[e.id];
    let right;
    const afford = e.affordable !== undefined ? e.affordable : p.gold >= e.cost;
    const price = e.cost != null ? moneyEl(e.cost, { lack: !afford }) : h('span.bad', 'Need more gold');
    if (e.state === 'learnable') right = h('div.right', price, btnSmall('Learn', afford, () => ctx.act({ type: 'LEARN', spellId: e.id })));
    else if (e.state === 'trainable') right = h('div.right', price, btnSmall(`Train to rank ${(e.rank || 1) + 1}`, afford, () => ctx.act({ type: 'TRAIN', spellId: e.id })));
    else if (e.state === 'current') right = h('div.right', h('span.good', `Rank ${e.rank}`));
    else right = h('div.right', h('span.muted', `Requires level ${lvLearn(e.lvl)}`));
    // D150 item 21: "Level N ·" only where it is the level a spell needs (not yet known); a known spell's rank is on the right
    const known = e.state === 'current' || e.state === 'trainable';
    const r = h('div.trow' + (e.state === 'locked' ? '.locked' : ''), h('img', { src: spellIcon(e.id, sp), alt: '' }), h('div', h('div.nm', sp.name), h('div.meta', known ? sp.text : `Level ${lvLearn(e.lvl)} · ${sp.text}`)), right);
    tip(r, () => spellTip(e.id, ctx), { avoid: '.svc .list .trow .right' }); // blind round 2 (tactician s0210): no row's price or Learn covered
    return r;
  }))));
  // D150 item 21: Train all also learns the new spells the gold covers; shown while the engine allows it (the mock: a rank)
  const trainAll = v.legal.trainAll != null ? v.legal.trainAll : list.some((e) => e.state === 'trainable');
  const spent = Object.values(p.talents || {}).reduce((a, b) => a + b, 0);
  return h('div.svc.panel.rightside', {},
    h('div.wtitle', h('div', h('div.title', 'Trainer'), h('div.subtitle', `Train spells to bring them up to your level.${visitToll(ctx, 'trainer')} Training costs gold.`)), h('div.row', moneyEl(p.gold))),
    rows,
    h('div.row', { style: { justifyContent: 'space-between', padding: '.4rem 1.4rem 1.4rem' } },
      spent ? btn('Reset talents', () => ctx.act({ type: 'RESPEC' })) : h('span'),
      h('div.row', trainAll ? trainAllBtn(v, ctx) : null, btn('Done', () => ctx.act({ type: 'LEAVE' }), '.primary'))));
}
/** Train all with what it costs in all (D150 item 21: the ranks, then the new spells the gold covers; the engine's dry step). */
function trainAllBtn(v, ctx) {
  const cost = v.legal.trainAllCost;
  const b = btn('Train all', () => ctx.act({ type: 'TRAIN_ALL' }));
  if (cost > 0) b.append(' · ', moneyEl(cost));
  tip(b, () => h('div', h('div.tt-name', 'Train all'), h('div.tt-line', 'Raises each spell that can train by one rank, then learns the new spells your gold covers.')));
  return b;
}
function btnSmall(label, ok, fn) { const b = h('button.btn.small' + (ok ? '' : '.disabled'), label); b.addEventListener('click', fn); return b; }

// ------------------------------------------------------------------ summary
/**
 * The {cost} of the run end's "Next in the hall" line (content run_balance; the bridge's nextHall): the price, and when the
 * balance does not buy it, how far off it is: "60 (52 more points)" (blind Legacy v2 s0596; the words draft for content).
 */
export const hallCost = (n) => (n.short > 0 ? `${fmtNum(n.cost)} (${fmtNum(n.short)} more ${n.short === 1 ? 'point' : 'points'})` : n.cost);
function buildSummary(v, ctx) {
  const s = v.summary; if (!s) return null;
  const win = h('div.summary.panel.center');
  const won = s.outcome === 'victory';
  // a hero without a name of its own carries the class name: say it once (QA playtest 2026-11-11 finding 10)
  const named = s.name && s.name.toLowerCase() !== String(s.className).toLowerCase() ? s.name : null;
  // the demo (demo.md 1.4): a run that ended at the cut has the demo block over the summary's lines; demoRun: no Oruvath
  // line and no play-time estimate (4.1); the demo build: no Seed row (2.3)
  const demoEnd = !!(s.demo && demoOn(ctx));
  const demoBuild = !!(ctx.data.demo && ctx.data.demo.build);
  if (demoEnd) win.classList.add('demo-end');
  // R2-6 (draft): the block's "so far" line already names the hero and its level, so the second hero line goes (blind demo round 2)
  const soFar = !!(v.meta && v.meta.after && v.meta.after.demo);
  if (demoEnd) win.appendChild(h('div.shead', buildDemoBlock(s, v.meta && v.meta.after, ctx),
    soFar ? null : h('div.subtitle.s-who', `${named ? `${named} · level` : 'Level'} ${lv(s.level)} ${s.className}${s.petId ? ' with ' + ctx.data.pets[s.petId].name : ''} · ${s.zone}`)));
  // demo.md 1.2a (R2-1, draft): a demo run that left its last zone early: a plain run end that says so (no demo block)
  else if (s.demoLeft && demoOn(ctx)) win.appendChild(h('div.shead', buildLeftHead(s, ctx),
    h('div.subtitle.s-who', `${named ? `${named} · level` : 'Level'} ${lv(s.level)} ${s.className}${s.petId ? ' with ' + ctx.data.pets[s.petId].name : ''} · ${s.zone}`)));
  else win.appendChild(h('div.shead', h('div.t1.subtitle', { style: { letterSpacing: '.4em', textTransform: 'uppercase' } }, won ? 'Victory' : 'The run has ended'),
    // Legacy (legacy.md 1.5; draft line): a run abandoned from the menu ends as a death, and says so
    h('div.t2', { style: { color: won ? token('--accent-pale') : token('--summary-fell') } }, won ? 'Oruvath has fallen' : s.death && s.death.abandoned ? `${named || `Your ${s.className}`} left the run` : named ? `${named} has fallen` : `Your ${s.className} has fallen`),
    h('div.subtitle.s-who', `${named ? `${named} · level` : 'Level'} ${lv(s.level)} ${s.className}${s.petId ? ' with ' + ctx.data.pets[s.petId].name : ''} · ${s.zone}`),
    // a dev run (engine-api.md 12): the dev tools changed it, so it earns no Echoes
    s.dev ? h('div.devrun', `Dev run${s.dev.god ? ' · god mode' : ''}`) : null));
  const kv = (pairs) => h('dl.kv', pairs.flatMap(([k, val]) => [h('dt', k), h('dd', val)]));
  const card1 = h('div.card', h('h3', 'The journey'), kv([
    ['Reached', `${s.zone}${s.row ? `, row ${s.row}` : ''}`],
    // Legacy (legacy.md 1.5, 4.1; draft line): the hero's levels and the hero XP of the run, kept whatever the outcome
    // Economy v2 (legacy.md 4.7 E6.4): "Level 4 → 7" (content level_progress) with the hero's XP bar
    ...(s.hero ? [['Hero', h('span.s-hero', { dataset: { from: String(s.hero.from), to: String(s.hero.level), xp: String(s.hero.xpGained) } },
      econShown() && s.hero.level !== s.hero.from ? econLine(ctx.data.content.texts, 'level_progress', { from: s.hero.from, to: s.hero.level }) : `Level ${s.hero.from}${s.hero.level !== s.hero.from ? ` → ${s.hero.level}` : ''}`, ` · +${fmtNum(s.hero.xpGained)} XP`,
      econShown() && s.hero.xpToNext ? h('span.s-xp', { title: `${fmtNum(s.hero.xp)} / ${fmtNum(s.hero.xpToNext)} XP to level ${s.hero.level + 1}` }, h('i', { style: { width: `${Math.round(Math.max(0, Math.min(1, s.hero.xp / s.hero.xpToNext)) * 1000) / 10}%` } })) : null)]] : []),
    [HEAT_WORDS.Units, fmtTime(s.time)], ...(s.demoRun ? [] : [['Oruvath', s.asc ? `+${Math.round(s.asc * 100)} % health and damage` : 'Base strength: no tolls overspent']]),
    // Legacy bugs 2026-11-19 (blind returning player s0247): no time estimate for a run without a fight (it was the model's
    // fixed set-up time, "2 min manual · 2 min autoplay")
    ...(s.fights > 0 && !s.demoRun ? [['Play time', `about ${s.estMinutes.manual} min by hand, ${s.estMinutes.auto} with autoplay`]] : []), ['Fights', `${s.fights} (${s.rounds} ${plural(s.rounds, 'round')})`], ...(demoBuild ? [] : [['Seed', String(s.seed)]]),
    // the killing blow by its display name (the bridge's actionName; without a name only the killer)
    ...(s.death && s.death.abandoned ? [['Ended', h('span.killed.abandoned', 'Abandoned from the menu')], ['Where', `${s.death.node || s.zone}${s.death.round != null ? `, round ${s.death.round}` : ''}`]] : []),
    ...(s.death && !s.death.abandoned ? [['Killed by', h('span.killed', { dataset: { ability: s.death.ability || '' } }, s.death.ability ? `${s.death.killer} (${s.death.ability})` : s.death.killer)], ['Where', `${s.death.node}, round ${s.death.round}`]] : []),
  ]));
  const card2 = h('div.card', h('h3', 'Deeds'), kv([
    ['Kills', `${s.kills.normal} normal · ${s.kills.elite} elite · ${s.kills.rare} rare · ${s.kills.boss} boss`], ['Quests', s.contracts ? String(s.quests) : `${s.quests} (zone stories: ${s.story})`],
    // contracts (expedition.md 8.1; prep): the summary's expedition.contracts
    ...(s.contracts && !s.firstRun ? [['Contracts', `${s.contracts.completed} of ${s.contracts.taken} completed${s.contracts.expired ? ` · ${s.contracts.expired} expired` : ''}${s.contracts.abandoned ? ` · ${s.contracts.abandoned} given up` : ''}${econShown() ? '' : ` · Reserve left ${s.contracts.reserve}`}`]] : []),
    ['Dungeons cleared', String(s.dungeons)],
    ['Gold', `earned ${moneyText(s.goldEarned)} · spent ${moneyText(s.goldSpent)}`], ['Potions used', String(s.potions)], ['Returned to the fight', String(s.resurrects)],
    ['Damage', `dealt ${fmtNum(s.dealt)} · taken ${fmtNum(s.taken)}`], ['Top spells', s.topSpells.map(([n, d]) => `${n} ${fmtNum(d)}`).join(', ') || '—'],
  ]), h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '.4rem', marginTop: '.8rem' } }, s.equipped.map((it) => tip(h('div.slot.q-' + it.rarity, h('img', { src: itemIcon(it), alt: '' })), () => itemTip(it, ctx, { compare: false })))));
  // Echoes (rules 11.1): the engine's lines; the balance after the run from the bridge's dry END_RUN (view.meta.after)
  const after = v.meta && v.meta.after;
  const oathLine = s.echoMult && s.echoMult !== 1 ? h('div.echo', h('span.dim', `${s.oaths.join(', ')}`), h('b', `×${Math.round(s.echoMult * 100) / 100}`)) : null;
  const devLine = s.dev ? h('div.echo.devline', h('span', `A dev run earns no Echoes (${s.dev.withheld} withheld)`)) : null;
  // Economy v2 (legacy.md 4.7 E6.3; content run_kept, run_left, run_balance, draft): what the run keeps and leaves, above
  // the Legacy lines, and the balance against the next hall entry under the total (the bridge's dry END_RUN)
  const E = (id, vars) => econLine(ctx.data.content.texts, id, vars);
  const carry = econShown() && s.hero ? h('div.s-carry', h('div.s-kept', keptLine(ctx.data.content.texts, s.hero, s.talentRanks)), h('div.s-left', E('run_left'))) : null;
  const balance = econShown() && after ? h('div.s-balance', after.nextHall ? E('run_balance', { legacy: after.echoes, next: after.nextHall.name, cost: hallCost(after.nextHall) }) : s.demoRun ? DEMO_TEXT.hallAllOwned : `You have ${fmtNum(after.echoes)} Legacy points. Every entry in the hall is yours.`) : null;
  // R7-6b (docs/handoffs/design-2026-12-12-r7.md 4.2, draft): in the demo "Next in the hall" names the entry that fits the run
  // just played, and one line under it says why (the bridge's nextHall `why`)
  const fitWhy = after && after.nextHall && after.nextHall.why ? hallWhyLine(after.nextHall.why, after.nextHall.name, ctx) : '';
  const whyEl = balance && fitWhy ? h('div.s-why', { dataset: { why: after.nextHall.why.id, id: after.nextHall.id } }, fitWhy) : null;
  const reachOnCard = !(ctx.coach && ctx.coach.summaryNudge(v)); // the nudge line under the buttons says the same
  const card3 = h('div.card', h('h3', 'Echoes earned'), carry, s.echoes.map(([k, n, id]) => h('div.echo' + (id === 'welcome' ? '.welcome' : ''), { dataset: { line: id || '' } }, h('span.dim', k), h('b', `+${n}`))), oathLine, devLine, h('div.echo.total', h('span', 'Total'), h('span', `${s.echoTotal} Echoes`)),
    // R3-6 (draft; returning s0397, newcomer: three lines said one thing, the points and what they buy): with the balance line ("You have 112
    // Legacy points. Next in the hall: ...") the separate "after this run" figure goes, and so does the "within reach" line while the
    // button's own line (the first unlock is ready) says it
    after && !balance ? h('div.echo.after', h('span.dim', 'Your Echoes after this run'), echoAmt(after.echoes)) : null, balance, whyEl,
    reachOnCard ? h('div.muted', { style: { marginTop: '.8rem', fontSize: '1.1rem' } }, after
      ? (after.affordable ? `${cap(numWord(after.affordable))} ${plural(after.affordable, 'unlock')} within reach.` : 'Keep them for the next run.')
      : 'Echoes buy lasting unlocks between runs.') : null);
  // heat (H.4, engine-api.md 11.3): the tolls-against-the-line track per zone, tolls by state, the end against the line or the par
  win.appendChild(h('div.sbody', card1, card2, card3, s.heat ? buildHeatSummary(s, ctx) : null));
  // Demo blind round 2 R2-5 (returning player item 14: the buttons differed between the death and the demo-end screens, and
  // "Same hero" against "Next run" was unclear; draft): every run end has the same three buttons in the same order. Spend
  // Echoes (the hall, Legacy points in a Legacy run), "Choose a hero" (class select) and "Same hero" (primary: the next run
  // at once). data-end names each; the demo end keeps data-demo on the first two.
  const legacyRun = !!s.hero;
  const pick = legacyRun ? 'hero select' : 'class select';
  const again = btn('Choose a hero', () => ctx.act({ type: 'END_RUN' }), v.meta ? '.big' : '.primary.big');
  again.dataset.end = 'hero';
  if (demoEnd) again.dataset.demo = 'next';
  // Spend Echoes: END_RUN stores the profile, then the Hall of Echoes opens over class select
  const spend = v.meta ? btn('Spend Echoes', () => { ctx.ui.openMeta(); ctx.act({ type: 'END_RUN' }); }, '.big') : null;
  if (spend) spend.dataset.end = 'hall';
  if (spend && demoEnd) spend.dataset.demo = 'hall';
  if (spend && after && after.affordable) spend.appendChild(h('span.badge', String(after.affordable)));
  if (spend) tip(spend, () => h('div', h('div.tt-name', 'Hall of Echoes'), h('div.tt-line.desc', 'Spend the Echoes of this run and the runs before on lasting unlocks.'),
    after ? h('div.tt-line.num', `${fmtNum(after.echoes)} Echoes · ${numWord(after.affordable)} ${plural(after.affordable, 'unlock')} within reach`) : null, h('div.tt-hint', 'Then choose your next hero.')));
  // demo blind round 1 D (skipper: four screens before the first fight): "Same hero" ends the run and starts the next one at once
  // with the same hero (class, pet and the hero's level are kept by END_RUN), so the next screen is the start camp
  // demo blind round 3 R3-5 (returning player s0399: run 3 started with 50 unspent): with an unlock the Echoes can buy, the
  // next screen is the Legacy hall (one screen, a Skip button that starts the run); with none it starts at once as before
  const same = v.meta ? btn('Same hero', async () => {
    same.disabled = true;
    const viaHall = !!(after && after.affordable > 0);
    if (viaHall) ctx.ui.openMeta({ start: true });
    const r = await ctx.act({ type: 'END_RUN' });
    if (r && r.ok) { if (!viaHall) await ctx.act({ type: 'START_RUN' }); } else { if (viaHall) ctx.ui.closeMeta(); same.disabled = false; }
  }, '.primary.big') : null;
  const petName = s.petId && ctx.data.pets[s.petId] ? ctx.data.pets[s.petId].name : null;
  if (same) {
    same.dataset.same = '1'; same.dataset.end = 'same';
    tip(same, () => h('div', h('div.tt-name', 'Same hero'),
      h('div.tt-line.desc', legacyRun
        ? `The next run starts at once with ${named || `your ${s.className}`}${petName ? ` and ${petName}` : ''}: the hero's level and spells${s.talentRanks > 0 ? ' and talents' : ''} are kept; gear and gold start over. You go straight to the start camp.`
        : `The next run starts at once as a ${s.className}${petName ? ` with ${petName}` : ''}. You go straight to the start camp.`),
      after && after.affordable > 0 ? h('div.tt-line', `You have ${numWord(after.affordable)} ${plural(after.affordable, 'unlock')} within reach: the hall opens first, with a Skip button.`) : null,
      h('div.tt-hint', `Choose a hero goes to ${pick} first, to change ${legacyRun ? 'hero' : 'class'} or visit the hall.`)));
  }
  tip(again, () => h('div', h('div.tt-name', 'Choose a hero'), h('div.tt-line.desc', `Back to ${pick}: the same ${legacyRun ? 'hero' : 'class'} or another, and the hall. Your Echoes are kept.`)));
  // M3 nudge (m3-onboarding.md 4.3 step 1): the first summary (and once more while Packed Satchel is not bought): Spend Echoes
  // glows, with one line under it; the Hall then highlights the Satchel (onboarding.js). Nothing is disabled.
  const coach = ctx.coach;
  let nudge = null;
  if (spend && coach && coach.summaryNudge(v)) {
    coach.noteSummary(v);
    spend.classList.add('glow');
    spend.addEventListener('click', () => coach.armHall(), true);
    // R7-6b (draft): the first unlock named is the suggested one when it is not Packed Satchel
    const T0 = ctx.data.tutorial.table.nudge; const sg = after && after.nextHall && after.nextHall.why ? after.nextHall : null;
    nudge = h('div.nudgeline', sg && sg.id !== T0.unlock ? demoFill('firstUnlock', { name: sg.name }) : T0.summaryLine);
  }
  win.appendChild(h('div.sfoot', nudge ? h('div.spendcol', spend, nudge) : spend, again, same));
  // art overhaul A5 (Lantern only): each Legacy line's points fly to the total once the panel is up (the numbers are final)
  if (FXL.lanternFx() && typeof requestAnimationFrame === 'function') requestAnimationFrame(() => FXL.legacyFly(win));
  return win;
}
