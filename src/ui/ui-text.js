// Display text for tooltips and screens (descriptions of spells, talents, statuses, consumables,
// boons and classes). Wording follows docs/specs/rules.md; numbers that matter come from the
// engine at run time. CONTENT.texts (src/content) overrides any line when it provides one.
// D150 (owner 2026-11-14, text pass): "stopped" for "answered", the engage cards' texts from the view with no Stealth
// reminder (Ambush "Gutting Jab at ×1.5. +2 combo points."), no par or Ascendancy in the Oaths' lines; "hidden" is only
// Stealth (Tracker's Notes: "nodes you have not seen yet").
import { SPELLS, TALENTS, STATUS_INFO as BASE_STATUS, CONSUMABLES, BOONS, CLASSES, PETS } from './mock-data.js';
import { lv, lvLearn, legacyShown, econShown, fmtNum as fmtN, moneyText } from './util.js'; // Legacy (D154 phase 1): the hero scale and words, identities off

/**
 * Economy v2 (D159, legacy.md 4.7 E6; content texts.economy, ids C.ECONOMY_TEXT_IDS, draft): line `id` of the content table
 * with its placeholders filled from vars ({points}, {level}, ...); numbers pass fmtNum. texts: ctx.data.content.texts (or
 * the table itself). '' when the content has no such line.
 */
export function econLine(texts, id, vars = {}) {
  const t = texts && (texts.economy || texts);
  const raw = t && typeof t[id] === 'string' ? t[id] : '';
  // the lines are written for counts above one: "1 contracts" reads "1 contract" (contracts, camp points, spells)
  return raw.replace(/\{(\w+)\}/g, (m, k) => (vars[k] === undefined || vars[k] === null ? m : typeof vars[k] === 'number' ? fmtN(vars[k]) : String(vars[k])))
    .replace(/(^|[^\d\s])(\s?)\b1 (contract|camp point|spell|Legacy point)s\b/g, '$1$2' + '1 $3');
}
/**
 * R4-4 (draft; newcomer s0338: "Kept: level 2 (was 2)"): the run end's Kept line from the content line run_kept: the hero's level
 * with "(no change)" when the run did not move it, else "(was 1)"; " · talents" only for a hero that has spent a talent point.
 * hero: the summary's { level, from }; talentRanks: the points spent.
 */
export function keptLine(texts, hero, talentRanks = 0) {
  return econLine(texts, 'run_kept', { level: hero.level, was: hero.level === hero.from ? 'no change' : `was ${hero.from}`, talents: talentRanks > 0 ? ' · talents' : '' });
}
/**
 * Blind Legacy v2 (2026-11-20; BACKLOG "bags and loot"): one sentence for full bags everywhere (the loot and reward
 * windows, the toast and log line when the bags fill, a Take the bags cannot hold). Draft, for the owner and content.
 */
export const BAGS_FULL = 'Your bags are full: equip, sell or discard something (B).';
/**
 * R5-1 item 2 (draft; blind round 5 returning: "Your bags are full" at 6 of 16 slots): the loot window's line when a carry
 * limit, not the bags, keeps an item out (the bridge's fit `carry`): "You can carry only one Ember of Return: this one
 * stays behind." Several names: "You can carry only one of each: Ember of Return, ...".
 */
export const carryLine = (names) => (names.length === 1 ? `You can carry only one ${names[0]}: this one stays behind.` : `You can carry only one of each: ${names.join(', ')}. These stay behind.`);
/**
 * Demo blind round 1 D (2026-11-26): autoplay stays on in a fight in the Dimming (no rule forbids it). One log line, once per
 * run, at the first such fight. Draft, for the owner and content.
 */
export const AUTO_DIM_LINE = 'Autoplay stays on in the Dimming. Press Z to take over.';
/**
 * Junk task (2026-11-20, s0426): the name in the one log line when a vendor opens and the bags' junk is sold at once:
 * "You sell 7 junk items for 42 c." (L5: money as gold, silver and copper) Draft, for the owner and content.
 */
/** L5 (MD D.5, draft): the log's gold and sell lines, money as gold, silver and copper as the summary has it ("1 g 20 s 5 c"). */
export const goldLogLine = (amount, heat) => `You receive ${moneyText(amount)}${heat ? ` (+${moneyText(heat)} from the Furnace)` : ''}.`;
export const sellLogLine = (name, gold) => `You sell ${name} for ${moneyText(gold)}.`;
export const junkSoldName = (n) => `${n} junk ${n === 1 ? 'item' : 'items'}`;
/** R5-1 item 5 (draft): the log's name for one SELL_SPARE: "You sell 4 spare items for 1 silver 20 copper." */
export const spareSoldName = (n) => `${n} spare ${n === 1 ? 'item' : 'items'}`;
/**
 * R5-1 item 5 (draft): the vendor's one button, its total shown before the press: "Sell junk and unusable gear: 4 items"
 * (the money beside it); only junk, or only gear the class cannot use, says just that.
 */
export const spareLabel = (sp) => `${sp.junk && sp.gear ? 'Sell junk and unusable gear' : sp.junk ? 'Sell all junk' : 'Sell unusable gear'}: ${sp.count} ${sp.count === 1 ? 'item' : 'items'}`;
/** R5-1 item 12 (draft): the ask before a dangerous elite on the map, and its intro panel's buttons. */
export const ELITE_ASK = { title: 'Fight this elite?', go: 'Fight it anyway', no: 'Not now', flee: 'Flee now', costs: 'Going in costs' };
/** R5-1 item 12 (draft): the danger in one line: "Deadly for you: level 3, two levels above you. It can kill you in one fight." */
export function perilLine(pr, level, hero) {
  const gap = pr.gap > 0 ? `, ${numWord(pr.gap)} ${plural(pr.gap, 'level')} above you (level ${hero})` : '';
  return pr.tier === 'deadly' ? `Deadly for you: level ${level}${gap}. It can kill you in one fight.` : `A hard fight for you: level ${level}${gap}. Go in with full health and potions.`;
}
/** R5-1 item 9 (draft): the class select's guide switch, its off state. */
export const GUIDE_OFF_LINE = 'Off: no guide and no first-time hints. Settings can turn the hints on again.';
/** R5-1 item 6 (draft): the map's line while Autoplay is on (it plays fights only, never the map). */
export const AUTO_MAP_LINE = 'Autoplay is on: it plays the fights. You pick the next place: click a lit place next to you.';
/**
 * R5-2c E1 (design-2026-12-02-r5.md 6, D195; shown labels draft): the two Autoplay modes (settings `autoWalk`), the map's
 * line in the walking mode, and the map line's mode button.
 */
export const AUTO_MODE = { fights: 'Autoplay: fights only', walk: 'Autoplay: fights and walking' };
/** R6-1 item 7 (draft): the mode's word beside the HUD's Autoplay switch. */
export const AUTO_MODE_SHORT = { fights: 'fights', walk: 'fights + walking' };
/**
 * R7-2 item 7 (draft; blind round 7: pressing Z to turn Autoplay off switched it to "fights + walking" and walked the hero
 * across the map): Z turns it off and on again in its last mode; Shift+Z or the switch's menu changes the mode. The toasts,
 * the menu's items and the switch's tooltip line.
 */
export const AUTO_OFF = 'Autoplay off';
/** R7-2 item 12 (draft; blind round 7: UNAWARE, NEW and the rank tags had no tooltip): what each nameplate or frame tag means. */
export const TAG_TIPS = {
  unaware: { name: 'Unaware', text: 'It has not noticed you yet and does not act this round. Your first move is free; it acts from round 2.' },
  newMeet: { name: 'New', text: 'The first time you meet this kind of enemy: its big move comes as a wind-up you can see on its track and stop.' },
  elite: { name: 'Elite', text: 'A strong enemy with a Deathblow, its one huge hit: stop it, or be ready to take it.' },
  rare: { name: 'Rare', text: 'A rare elite: stronger than an elite, with a Deathblow and better loot.' },
  lead: { name: 'Lead', text: 'The one to watch: its big move is on its track. Stop it, or take it.' }, // R7-4c (draft)
  boss: { name: 'Boss', text: 'A dungeon boss: immune to control, with a Deathblow and a second wind-up. Interrupts and stuns still stop its wind-ups.' },
};
/**
 * R7-2 items 6 and 11 (draft; blind round 7: "the quest log always read 'No active quest'" and "the rare reward for 3 of 3 zone
 * quests never came"): the quest log's lines on the expedition map.
 */
export const QUEST_LOG = {
  head: (zone) => `Quests in ${zone}`,
  now: (title) => `Now: ${title}. Win its fight to finish it.`,
  none: 'No quest place known yet. Quest places show on the zone map as you explore.',
  untitled: 'A quest',
  status: { open: 'open', done: 'done', lost: 'lost to the Dimming' },
  storyLine: (done, need, told) => (told ? `Zone story told: ${need} quests done here, and its rare reward was yours.` : `Zone story: ${need} quests here give a rare reward. Done: ${done} of ${need}.`),
};
/**
 * R7-2 item 5 (draft; blind round 7 newcomer: a Pass through left the hero on Gorrak's place, "You are here" and no action): the
 * tooltip of the place the hero stands on when he passed through it (it can be fought now, where he stands: rules 1.9.4 keeps it
 * unresolved) or fled from it (rules 1.9: a fled fight resolves its place, so it is not fought again).
 */
export const PASSED_HERE = {
  line: 'You passed through without a fight. It is still here to fight.',
  click: 'Click to fight here now',
  fled: 'You fled from this fight. A place is fought once a run, so this one is closed.',
};
export const autoModeOffToast = (walk) => `Autoplay mode: ${walk ? 'fights and walking' : 'fights only'}. It is off: Z turns it on.`;
export const AUTO_MENU = { title: 'Autoplay', off: 'Off', fights: 'Fights only', walk: 'Fights and walking', keys: 'Z: off and on · Shift+Z: change mode' };
export const autoSwitchLine = (walk) => `Mode: ${walk ? AUTO_MODE.walk : AUTO_MODE.fights}. Z (or a click) turns it off and on again in this mode; Shift+Z or ▾ changes the mode.`;
/** R6-1 item 6 (draft): the walking mode's option to take the best upgrade instead of stopping for a reward choice. */
export const AUTO_PICK_LABEL = 'Autoplay picks rewards';
export const AUTO_PICK_NOTE = 'Walking takes the best upgrade itself instead of stopping for a choice.';
export const AUTO_WALK_LINE = 'Autoplay: fights and walking. It walks the map and stops before special fights, the Dimming, low health, a choice between two upgrades and the end of the demo.';
/**
 * R5-2c E2 (draft): the one-line recap of a fight autoplay played at 4× or Instant: "Won in 6 rounds · took 34 damage · Ember
 * Bolt ×5, Frost Lance ×1 · 1 wind-up stopped". r: { rounds, taken, casts: [[name, n]], stopped }.
 */
export function recapLine(r) {
  const parts = [`Won in ${r.rounds} ${plural(r.rounds, 'round')}`, `took ${r.taken} damage`];
  if (r.casts.length) parts.push(r.casts.map(([n, k]) => `${n} ×${k}`).join(', '));
  if (r.stopped) parts.push(`${r.stopped} ${plural(r.stopped, 'wind-up')} stopped`);
  if (r.lead) parts.push(LEAD_STOPPED); // R7-4c (draft)
  return parts.join(' · ');
}
/** R7-4c (design-2026-12-12-r7.md 2.3, D209, draft): the lead's wind-up answered: the log line and the recap's part. */
export const LEAD_STOPPED = 'Lead stopped: better loot.';
/** R5-1 item 5 (draft): the button's tooltip line: what "unusable" means. */
/**
 * R6-6 (design-2026-12-03-r6.md 6.1, draft): the vendor's button when the list may hold old gear (spareView `oldGear`, the demo):
 * "Sell old gear and junk: 9 items"; its tip, the list's heading and its one button.
 */
export const SPARE_OLD = { label: 'Sell old gear and junk', tip: 'Sells your junk, gear made for another class and gear no better than what you wear in its slot. What you wear, upgrades and potions stay.', head: 'These will be sold:', sell: 'Sell', keep: 'Keep them' };
export const spareOldLabel = (sp) => `${SPARE_OLD.label}: ${sp.count} ${sp.count === 1 ? 'item' : 'items'}`;
/**
 * R6-6 (design 6.2, draft): what picking a reward does to make room, on its card before the pick (R.rewardRoom; null: no
 * line). take: the plain pick; equip: Equip now.
 */
export function roomLine(plan) {
  if (!plan) return '';
  const m = moneyText(plan.value || 0).replace(/ /g, '\u00a0'); // the price never breaks over two lines
  if (plan.kind === 'junk') return `Take: sells your junk (${plan.count} ${plan.count === 1 ? 'item' : 'items'}, ${m}) to make room`;
  if (plan.kind === 'old') return `Take: sells your ${plan.name} (${m}) to make room`;
  if (plan.kind === 'replaced') return `Equip now: sells your ${plan.name} (${m})`;
  return `Bags full: take it as ${m}`;
}
/** R6-6 (draft): the log line of the room made for a chosen reward (event room), or ''. */
export function roomLog(e) {
  const m = moneyText(e.value || 0);
  if (e.how === 'junk') return `Your junk is sold to make room (${m}).`;
  if (e.how === 'old' || e.how === 'replaced') return `Your ${(e.names && e.names[0]) || 'old piece'} is sold to make room (${m}).`;
  if (e.how === 'gold') return `Bags full: ${(e.names && e.names[0]) || 'the reward'} is taken as ${m}.`;
  return '';
}
export const SPARE_TIP = 'Sells every junk item and every piece of gear with another class\'s main stat and none of yours. Potions and your own gear stay.';
/**
 * Demo blind round 2 R2-3 (draft): Take all with full bags takes what fits and moves on; the one log line for what stayed:
 * "Left behind (bags full): Millroad Shoes, Bent Staff."
 */
export const leftBehindLine = (names) => `Left behind (bags full): ${names.join(', ')}.`;
/** R5-1 item 2 (draft): the log line for loot a carry limit kept out: "Left behind (you carry one already): Ember of Return." */
export const leftCarriedLine = (names) => `Left behind (you carry one already): ${names.join(', ')}.`;
/** The loot window's junk row (R2-3, draft): junk is sold as it is picked up, at the vendor's price. */
export const junkRowText = (n) => `${n} junk ${n === 1 ? 'item' : 'items'} sold`;
/** "3 camp points" (Economy v2, one name: legacy.md 4.7 E6.1). */
export const campPoints = (n) => `${n} camp ${n === 1 ? 'point' : 'points'}`;

/**
 * Player-facing words for the run's time pressure (docs/specs/changes-m2b-v7.md table D, draft; owner 2026-11-11 10:12):
 * the meter is the Furnace, its states Calm, Smouldering, Burning and Infernal (engine ids clear, warm, hot, scorched),
 * time is counted in tolls, whole numbers only, no "h" and no day clock. Every heat and time text of the UI takes its
 * words from here, so a rename is one edit. The engine counts tolls itself (M2b v7: view.time, heatView.time; whole numbers).
 */
export const HEAT_WORDS = {
  name: 'the Furnace', Name: 'The Furnace', // in a sentence / as a title
  state: { clear: 'Calm', warm: 'Smouldering', hot: 'Burning', scorched: 'Infernal' },
  unit: 'toll', units: 'tolls', Units: 'Tolls',
};
/**
 * R6-5 (design-2026-12-03-r6.md 5, draft): the map's marks in words. Each Key row names one mark, drawn beside it by the map's
 * own code (screens.js MARKS). The unit word ("toll") stays HEAT_WORDS.unit: "hour" for the demo is an owner question.
 */
export const MAP_KEY = {
  falls: 'Falls to the Dimming next', dims: 'Dims soon: shown where you stand and next to you', lvl: 'Fight level, coloured against yours',
  hrs: 'Time to walk there', foes: 'How many enemies', hard: 'Hard fight', site: 'Marked for your contract',
  lamp: 'Kept from the Dimming for now', pin: 'You are here', heat: 'Entered while the Furnace ran hot', marks: 'Marks',
};
/** R6-5 (draft): the tag over a place the Dimming reaches soon, the hero's own and those next to him: "Dims in 2 tolls" ("!" on his own at 2 or less). */
export const dimsTag = (n, urgent = false) => `Dims in ${tollsShort(n)}${urgent ? '!' : ''}`;
/** R6-5 (draft): a Road sign's second line, where it leads: "→ Greywater Fens". */
export const roadToLine = (to) => `→ ${to}`;
/** R6-5 (draft): a closed Road's line on its sign: "Closed until Gorrak's fight" (who: the elite holding it, else "Closed for now"); short, as the first map's words are counted (D150). */
export const roadClosedLine = (who) => (who ? `Closed until ${who}'s fight` : 'Closed for now');
/** R6-5 (draft): the far place's path tag and its parts. */
export const PATH_TEXT = { dimFirst: 'The Dimming gets there first.', walk: 'Walk there', none: 'No known way there yet: walk closer first.' };
/**
 * R6-5 (draft): "3 steps · 5 tolls · 1 fight on the way (Quest, level 3)"; fights: [{ name, level }] (level null: unknown).
 * More than two fights: the first two, then "and N more".
 */
export function pathLine(steps, time, fights) {
  const f = fights.length;
  const list = fights.slice(0, 2).map((x) => (x.level != null ? `${x.name}, level ${x.level}` : x.name)).join('; ') + (f > 2 ? `; and ${f - 2} more` : '');
  return `${steps} ${steps === 1 ? 'step' : 'steps'} · ${tolls(time)} · ${f ? `${f} ${f === 1 ? 'fight' : 'fights'} on the way (${list})` : 'no fight on the way'}`;
}
/** R6-5 (design 5.4, draft): the Dimming panel's line when it reaches the hub soon: "The Dimming will take Millbrook Rest in 3 tolls". */
export const hubDimLine = (hub, n) => `The Dimming will take ${hub} in ${tolls(n)}`;
/**
 * R6-4 (design-2026-12-03-r6.md 4.2, owner question 2, default yes; D203, draft): the time unit's word. The full game counts
 * tolls; the demo (no Furnace, D186) counts hours. setTimeWords swaps HEAT_WORDS' unit for the page (app.js at boot, from
 * the bridge's data.demo), so every line built with tolls() reads "2 hours" in the demo. The engine's word stays "toll".
 */
export const TIME_WORDS = { full: { unit: 'toll', units: 'tolls', Units: 'Tolls', short: null }, demo: { unit: 'hour', units: 'hours', Units: 'Hours', short: 'h' } };
export function setTimeWords(demo) { Object.assign(HEAT_WORDS, demo ? TIME_WORDS.demo : TIME_WORDS.full); return HEAT_WORDS.unit; }
/** A whole number of tolls in words: "1 toll", "3 tolls" (rounded; never a decimal, never "h"); in the demo "1 hour", "3 hours". */
/** R6-4 (design 4.2: "1 h", "Dims in 2 h"; draft): the map's labels with the short unit where it has one (the demo's "2 h"), else tolls(). */
export function tollsShort(n) { const k = Math.round(Math.abs(n || 0)); return HEAT_WORDS.short ? `${k} ${HEAT_WORDS.short}` : tolls(n); }
export function tolls(n) { const k = Math.round(Math.abs(n || 0)); return `${k} ${k === 1 ? HEAT_WORDS.unit : HEAT_WORDS.units}`; }

export const STATUS_INFO = {
  ...BASE_STATUS,
  BRACE: { name: 'Braced', debuff: false, text: 'Takes 50 % less damage.' },
  ADRENAL: { name: 'Adrenal Surge', debuff: false, text: 'Energy regeneration doubled.' },
  CONFLAGRANT: { name: 'Conflagrant Core', debuff: false, text: 'Fire spells cost nothing and crit more often.' },
  MIRROR: { name: 'Mirrorshade', debuff: false, text: 'Attacks may strike an image instead of you.' },
  FEIGN: { name: 'Feigning', debuff: false, text: 'Enemies attack your pet instead.' },
  COMMUNION: { name: 'Wild Communion', debuff: false, text: 'Your pet deals more damage and taunts.' },
  // combat v2 (docs/specs/combat-v2.md 5, 6; engine-api.md 6). v2Debuff: shown as a debuff on an enemy (the engine's
  // DEBUFFS list only names what can land on the player).
  OFF_BALANCE: { name: 'Off-balance', debuff: true, v2Debuff: true, text: 'Its big move failed: it takes more damage, your hits crit more often, and it cannot dodge. Hit it now.' },
  SAPPED: { name: 'Sapped', debuff: true, v2Debuff: true, text: 'Skips its turns. Any damage wakes it, damage over time included.' },
  TRAP: { name: 'Trap', debuff: true, v2Debuff: true, text: 'A trap waits under it and springs on its first heavy blow or cast, else on its first turn.' },
  GATHER: { name: 'Gathered Power', debuff: false, text: 'Your next damaging spells cost no mana and crit more often.' },
  PET_LEAD: { name: 'Leading the Charge', debuff: false, text: 'Your pet engaged first: it taunts and takes less damage.' },
  // R5-2b B (draft; the demo hall): Finer Training's Pounce and the Bearing of the Leash, on the companion
  POUNCE: { name: 'Pounce', debuff: false, text: 'Its next attack deals more damage.' },
  LEASH: { name: 'On the Leash', debuff: false, text: 'It deals more damage for the rest of this fight.' },
  // combat v2.1 (combat-v2.md 16.2, rules 7.12): the lasting result of an enemy's wind-ups, one stack per wind-up
  EMPOWERED: { name: 'Empowered', debuff: false, text: 'A wind-up landed: it deals more damage for the rest of the fight.' },
  STAGGERED: { name: 'Staggered', debuff: true, v2Debuff: true, text: 'A wind-up was stopped: it deals less damage for the rest of the fight.' },
  // M2b v13 (rules 7.4, D107): a landed Deathblow MAIMS the player for the rest of the fight; dispersal does not remove it.
  MAIMED: { name: 'Maimed', debuff: true, text: 'A Deathblow landed: the healing you receive is cut for the rest of the fight. Cleansing does not remove it.' },
};

// ------------------------------------------------------------------ combat v2.1 (docs/specs/combat-v2.md 16.2)
/**
 * What answers a wind-up (rules 7.7, 7.10, 7.12, 7.13 (3)) in one sentence: every interrupt, stun or control on its turn,
 * or an engage option that covers that turn; on an enemy immune to control (a dungeon boss) a stun or control spell acts
 * as an interrupt and the engage round's control option is Disrupt; a heavy one also by a full dodge, a WARD that takes
 * it all, Mirrorshade or the pet taking it (taunt).
 */
export function windupAnswers(heavy, immune = false) {
  const how = immune
    ? 'Stop it with an interrupt, a stun or a control spell on its turn (it cannot be controlled: each interrupts it), or with Disrupt in the engage round'
    : 'Stop it with an interrupt, a stun or control on its turn, or with an engage option that covers that turn';
  return `${how}${heavy ? '; a heavy one also by a full dodge, a ward that takes it all, Mirrorshade or your pet taking it' : ''}.`;
}
/**
 * A Deathblow's stakes in words (M2b v13, rules 7.12, 7.4), from the engine's windupView item (empower, maimHeal, stagger):
 * "Answered: staggered, −30 % damage for the rest of the fight. Landed: empowered +100 %, and you are MAIMED: healing you
 * receive −50 %, potions included." No number is written here.
 */
export function deathblowStakes(w) {
  if (!w) return '';
  return `Stopped: staggered, −${pct(w.stagger)} damage for the rest of the fight. Landed: empowered, +${pct(w.empower)} damage${w.maims ? `, and you are MAIMED: healing you receive −${pct(w.maimHeal)}, potions included` : ''}.`;
}
/**
 * R5-2 D1 (docs/handoffs/design-2026-12-02-r5.md 5, D188, draft): the badge word of a wind-up by the engine's word
 * (R.windupWord). One word per mechanic (D150): "Deathblow" only for a special enemy's damaging signature; "Crushing hit" for
 * any other wind-up that deals damage; the effect's name for one that deals none ("Curse", "Restore", "Barrier"); "Wind-up" in
 * the full game (and as the umbrella word in explanations). Names as renamed by the content review (design section 12).
 */
export const WINDUP_WORD = Object.freeze({ deathblow: 'Deathblow', crushing: 'Crushing hit', curse: 'Curse', restore: 'Restore', barrier: 'Barrier', windup: 'Wind-up' });
/** R5-2 D1 (draft; text review R5-2.24): the first tooltip line of a Crushing hit badge, after its round. */
export const CRUSHING_TIP = 'a big wind-up. Stop it and the enemy is staggered; if it lands it hits harder for the rest of the fight.';
/** R5-2 D2 (draft): the Deathblow line's stakes in place of "MAIMS if it lands" (a danger demo run). */
export const MAIMS_PLAIN = 'halves your healing if it lands';
/** R5-2 D2 (draft): the same for a Deathblow aimed at your pet. */
export const MAIMS_PLAIN_PET = 'halves your healing if it hits your pet';
/** R5-2 D2 (draft): the one line the first Deathblow a profile meets adds to the turn prompt (windupView `firstEver`). */
export const DEATHBLOW_FIRST_LINE = 'A Deathblow that lands also halves your healing for the rest of the fight. Stop it, or drink before it lands.';
/** What answers a Deathblow of this type (the map's `type`: 'heavy' or 'cast'; rules 7.12, 7.13 (3)), without its noun. */
export function deathblowAnswers(type) {
  return type === 'heavy' ? 'stun, control or interrupt it on its turn; a full dodge, a ward or your pet taking it also stop it'
    : 'interrupt it or control the caster on its turn';
}
/** How a Deathblow can be answered, by its kind (the map's `type`): "heavy blow: ..." or "cast: ...". */
export function deathblowKind(type) {
  return `${type === 'heavy' ? 'heavy blow' : 'cast'}: ${deathblowAnswers(type)}`;
}
/** M2b v14 (UI need 2): Sap is sure if the Rogue waits (windupView answer `wait`). D150: no "you stay hidden" (one word, Stealth). */
export function sapWaitText() {
  return 'Sure if you wait: press Pass next round';
}
/** The lasting result in words, from the engine's EMPOWER_DMG and STAGGER_DMG (data.v2.num); no number written here. */
export function windupStakes(n) {
  if (!n || n.empowerDmg == null) return 'Stopped, it is staggered for the fight; landed, it is empowered.';
  return `Stopped: staggered, −${pct(n.staggerDmg)} damage for the rest of the fight. Landed: empowered, +${pct(n.empowerDmg)}.`;
}

// ------------------------------------------------------------------ combat v2 (docs/specs/combat-v2.md 4, 6, 10)
/**
 * Enemy roles (rules 7.6 archetypes, combat-v2.md 4.1): the badge name, what the role does, and what its opening script
 * asks of the player (the spec's table, in words). The script itself is read from the engine (data.v2.scripts).
 */
export const ROLE_INFO = {
  brute: { name: 'Brute', text: 'Hits hard. Its Heavy Smash is a big blow, shown ahead on its track.', asks: 'Stop its Heavy Smash with a stun or control, or let a shield take it; then hit it while it is off-balance.' },
  caster: { name: 'Caster', text: 'Fragile, but its casts hurt and curse you.', asks: 'Stop its Hex Bolt with an interrupt or control, or kill it before it casts.' },
  skulker: { name: 'Skulker', text: 'Bleeds you, and as a lookout signals for help when it is not alone.', asks: 'Kill it, or stop it with an interrupt or control, before it signals.' },
  beast: { name: 'Beast', text: 'Bloodlust: deals more damage every turn it acts.', asks: 'Kill it early: every turn alive makes it stronger.' },
  guardian: { name: 'Guardian', text: 'Shields its ward and braces itself; tough to bring down.', asks: 'Do not spend your burst on its ward early, or control the guardian.' },
  mender: { name: 'Mender', text: 'Bolsters the weakest ally with a shield and mends the wounded.', asks: 'Kill or control it, and stop its Mend with an interrupt.' },
};
/** A control status as a word on the track ("Heavy Smash cancelled: stunned"). */
// R5-2b B1 (draft): HUSH, a wind-up Stillchime marked, cancelled when its turn comes ("stilled")
export const CONTROL_WORD = { STUN: 'stunned', FROZEN: 'frozen', HEXED: 'hexed', SAPPED: 'sapped', TRAP: 'trapped', INTERRUPT: 'interrupted', HUSH: 'stilled' };

/**
 * Demo blind round 3 R3-6 (draft; both testers: "Mend -> Strike (no wounded ally)", "Frenzy stopped (frozen)" read as debug output): the
 * combat log's two enemy lines as sentences. An enemy that cannot play the move it planned plays its basic attack; a move stopped by a
 * control effect is stopped (D150's word).
 */
const REPLACE_WHY = { 'on cooldown': 'is not ready', silenced: 'is silenced', 'no wounded ally': 'has no wounded ally', 'no ally to shield': 'has no ally to shield', 'not wounded': 'is not hurt', 'already shielded': 'is already shielded', 'help already called': 'has already called for help', 'no help nearby': 'has no help to call' };
export function replaceLine(who, from, to, reason) {
  const why = REPLACE_WHY[reason];
  return why ? `${who} ${why}, so it uses ${to} instead of ${from}.` : `${who} cannot use ${from} now, so it uses ${to}.`;
}
export function stoppedLine(who, move, by, offBalance) {
  const w = CONTROL_WORD[by];
  return `${who} is ${w || 'controlled'}: its ${move} is stopped.${offBalance ? ' It is off balance!' : ''}`;
}

/**
 * One-line effect of an engage option (rules 7.10, combat-v2.md 6.2) from its engine entry o (data.v2.options[id]: mult,
 * cp, turns, spells, crit, markRounds, stun, dr) and the numbers in n (data.v2.num). No number is written here.
 */
export function engageText(o, n, opts = {}) {
  if (!o) return '';
  switch (o.id) {
    // D150 item 4: built from what the hero knows, no "else" and no "You stay in Stealth" (the Stealth status says it):
    // "Gutting Jab at ×1.5. +2 combo points.", or once Shadowstep Strike is learned "Shadowstep Strike. +2 combo points."
    case 'ambush': {
      const ss = opts.knows && opts.knows('shadowstep_strike');
      const ssCp = ss && opts.spells && opts.spells.shadowstep_strike && opts.spells.shadowstep_strike.raw ? opts.spells.shadowstep_strike.raw.cp : o.cp;
      return ss ? `${n.shadowstep}. +${ssCp} combo points.` : `${n.jab} at ×${o.mult}. +${o.cp} combo points.`;
    }
    case 'sap': return `It skips its next ${numWord(o.turns)} turns. Any damage wakes it, damage over time included.`;
    case 'premeditate': return `+${o.cp} combo points before the fight starts.`;
    case 'precast': return 'Cast one spell from your bar for no mana before they notice you; its cooldown starts.';
    case 'binding_glyph': return `Frozen for its next ${numWord(o.turns)} turns; damage does not break it. Frozen counts as off-balance.`;
    case 'gather_power': return `Your next ${numWord(o.spells)} damaging spells cost no mana and get +${pct(o.crit)} critical strike chance.`;
    case 'opening_shot': return `${n.keen} ×${o.mult}, and the target is Marked (+${n.markValue != null ? pct1(n.markValue) : '?'} damage taken) for ${o.markRounds} rounds.`;
    case 'lay_trap': return `Springs on its first heavy blow or cast in its next ${numWord(n.trackLen)} turns (with none, on its first turn): cancelled, stunned, off-balance.`;
    case 'send_pet': return `Your pet charges first: it taunts for ${numWord(o.turns)} turns and takes ${pct(o.dr)} less damage.`;
    default: return '';
  }
}
/**
 * One line per engage option for the first-fight hint (tracks.js): what it is for, numbers from the engine's option
 * (C.ENGAGE_OPTION through data.v2.options).
 */
export function engageHint(o, n) {
  if (!o) return '';
  switch (o.id) {
    case 'ambush': return `big opening damage and +${o.cp} combo points.`;
    case 'sap': return `one enemy skips its next ${numWord(o.turns)} turns (not bosses; damage wakes it). The answer to a pack.`;
    case 'premeditate': return `+${o.cp} combo points before the fight starts.`;
    case 'precast': return 'one bar spell for no mana before they act.';
    case 'binding_glyph': return `one enemy is frozen for its next ${numWord(o.turns)} turns and takes more damage.`;
    case 'gather_power': return `your next ${numWord(o.spells)} damaging spells cost no mana and crit more often.`;
    case 'opening_shot': return `a strong first shot that Marks the target.`;
    case 'lay_trap': return `stops its first heavy blow or cast in its next ${numWord(n.trackLen || 3)} turns.`;
    case 'send_pet': return `your pet charges in and taunts for ${numWord(o.turns)} turns.`;
    default: return '';
  }
}
/**
 * R6-4 (design-2026-12-03-r6.md 4.3, draft): each opener in one line of at most ENGAGE_LINE_WORDS words (the demo's Engage
 * panel; engageText stays for the tooltip). Numbers from the engine's option (data.v2.options).
 */
export const ENGAGE_LINE_WORDS = 8;
export function engageLine(o, n = {}) {
  if (!o) return '';
  switch (o.id) {
    case 'ambush': return `Big first hit, +${o.cp} combo points.`;
    case 'sap': return `One enemy sleeps ${o.turns} turns. Damage wakes it.`;
    case 'premeditate': return `+${o.cp} combo points before the fight.`;
    case 'precast': return 'Cast one bar spell free, before they act.';
    case 'binding_glyph': return `Freeze one enemy for ${o.turns} turns.`;
    case 'gather_power': return `Next ${o.spells} spells free, ${o.crit >= 1 ? 'sure to crit' : 'crit more often'}.`;
    case 'opening_shot': return 'Strong first shot. Marks the target.';
    case 'lay_trap': return 'Stops its first big move.';
    case 'send_pet': return `Pet charges first and holds them ${o.turns} turns.`;
    default: return '';
  }
}
/** R6-4 (draft): the demo Engage panel's title (it says what G7's and H01's cards said) and the mark of the option that stops a wind-up. */
export const ENGAGE_DEMO = { title: 'Round 1 is yours.', sub: 'They act from round 2.', stops: 'Stops it', disrupt: 'Immune to control: a trap stops its wind-up.' }; // R7-2 item 2 (draft): Disrupt's one line says why
/** Kind of an engage option in words (strike, control, setup). */
export const ENGAGE_KIND = { strike: 'Strike', control: 'Control', setup: 'Setup' };

export const CLASS_UI = Object.fromEntries(Object.values(CLASSES).map((c) => [c.id, { color: c.color, role: c.role, blurb: c.blurb }]));

/**
 * Description of a spell. `sp` is the engine's spell entry (R.C.SPELL[id]); a spell with a bounce rule (Ricochet Bolt,
 * M2 v3) is described from its own numbers, never from the mock's text.
 */
export function spellText(id, content, sp = null) {
  const t = content && content.texts && content.texts.spells && content.texts.spells[id];
  if (t) return t;
  if (sp && sp.bounces) return bounceText(sp);
  return (SPELLS[id] && SPELLS[id].text) || '';
}
/** Ricochet Bolt (M2 v3): the target, then up to `bounces` other enemies for `bounceFrac` of the damage. */
export function bounceText(sp) {
  return `Hits the target, then up to ${numWord(sp.bounces)} other ${plural(sp.bounces, 'enemy', 'enemies')} for ${pct(sp.bounceFrac)} of the damage.`;
}
export function talentText(id, content) {
  const t = content && content.texts && content.texts.talents && content.texts.talents[id];
  return t || (TALENTS[id] && TALENTS[id].text) || '';
}

// ------------------------------------------------------------------ talent totals (owner feedback 2026-11-11 08:14)
/** How a per-rank talent field reads (C.TALENT_PER_RANK keys; the values come from R.talentInfo). ctx: { res } of the class. */
const TALENT_FX = {
  pct: (v) => `+${pct2(v)}`, crit: (v) => `+${pct2(v)} crit chance`, dodge: (v) => `+${pct2(v)} dodge`,
  critMult: (v) => `+${Math.round(v * 100) / 100} crit multiplier`,
  cost: (v, c) => (c.res === 'mana' ? `−${pct2(v)} of base mana in cost` : `−${v} ${c.res}`),
  cd: (v) => `−${v} ${plural(v, 'round')} cooldown`, cp: (v) => `+${v} combo ${plural(v, 'point')}`,
  energyPerCp: (v) => `+${v} energy per combo point`, chance: (v) => `${pct2(v)} chance`, healPct: (v) => `heals ${pct2(v)} of max health`,
  stacks: (v) => `+${v} ${plural(v, 'stack')}`, rounds: (v) => `+${v} ${plural(v, 'round')}`, strength: (v) => `${pct2(v)} strength`,
  wardPct: (v) => `a ward of ${pct2(v)} of max health`, chill: (v) => `Chilled: a further −${pct2(v)} damage`,
  hpPct: (v) => `+${pct2(v)} max health`, manaPct: (v) => `+${pct2(v)} max mana`, powerPct: (v) => `+${pct2(v)} Power`,
  petHpPct: (v) => `+${pct2(v)} pet max health`, petDmgPct: (v) => `+${pct2(v)} pet damage`, share: (v) => `${pct2(v)} of the heal`,
  petCrit: (v) => `+${pct2(v)} pet crit chance`, focus: (v) => `+${v} focus per pet crit`, revive: (v) => `+${pct2(v)} pet revive health`,
  petDr: (v) => `pet takes −${pct2(v)} damage`, marked: (v) => `Marked +${pct2(v)}`,
  base: (v) => (v == null ? null : `${v} damage before modifiers`),
  dotCrit: (v) => (v ? 'damage over time can crit' : null), dotPct: (v) => (v ? `+${pct2(v)} damage over time` : null),
};
/** Talents whose field reads differently from TALENT_FX. */
const TALENT_FX_ID = {
  r_c1: { base: (v) => (v == null ? null : `Poison ticks ${v} per stack before modifiers`) },
  r_c4: { pct: (v) => `poisoned enemies deal −${pct2(v)} damage` },
  m_c5: { manaPct: (v) => `${pct2(v)} of max mana back per interrupt` },
  h_c3: { base: (v) => (v == null ? null : `the trap deals ${v} damage before modifiers`) },
};
/**
 * The talent tooltip's totals (rules 6: "/rank" values multiply by the ranks taken) from R.talentInfo (`info`: per, now,
 * next): { now: 'text' | '', next: 'text' | '', max }. res: the class's resource word (energy, focus, mana).
 */
export function talentTotals(info, res) {
  if (!info) return null;
  const line = (vals) => {
    if (!vals) return '';
    const out = [];
    for (const [k, v] of Object.entries(vals)) {
      const f = (TALENT_FX_ID[info.id] && TALENT_FX_ID[info.id][k]) || TALENT_FX[k];
      const t = f ? f(v, { res }) : null;
      if (t) out.push(t);
    }
    return out.join(', ');
  };
  return { now: line(info.now), next: line(info.next), max: info.rank >= info.ranks };
}
/**
 * A consumable's text. c: the engine's entry (R.C.CONSUMABLE[id]) in engine mode. A draught that heals (`heal`) states
 * the engine's share of maximum health (M2 v4: Greater Healing Draught 37.5 %); the other sentences of the text stay.
 */
export function consumableText(id, content, c = null) {
  const t = content && content.texts && content.texts.consumables && content.texts.consumables[id];
  if (t) return t;
  const base = (CONSUMABLES[id] && CONSUMABLES[id].text) || '';
  if (!c || c.heal == null) return base;
  const rest = base.replace(HEAL_SENTENCE, '').trim();
  return `Restores ${pct1(c.heal)} of your maximum health.${rest ? ` ${rest}` : ''}`;
}
const HEAL_SENTENCE = /^Restores [\d.]+ % of your maximum health\./;
export function boonText(id, content) {
  const t = content && content.texts && content.texts.boons && content.texts.boons[id];
  return t || (BOONS[id] && BOONS[id].text) || '';
}
export function petText(id, content) {
  const t = content && content.texts && content.texts.pets && content.texts.pets[id];
  return t || (PETS[id] && PETS[id].text) || '';
}
export const UNIQUE_EFFECT_TEXT = {
  proc: 'Equip: your hits sometimes release a burst of magic damage.',
  healOnKill: 'Equip: heal a little each time you kill an enemy.',
  eliteDmg: 'Equip: more damage against elites and bosses.',
  potion: 'Equip: potions heal more.',
  ward: 'Equip: begin each fight behind a small ward.',
};
export const ECHO_LINE = {
  levels: 'Levels gained', zones: 'Zones completed', dungeons: 'Dungeons cleared', elites: 'Elites slain', rares: 'Rares slain',
  quests: 'Quests completed', bossReached: 'Reached the boss', bossPhases: 'Boss phases reached', bossKill: 'Oruvath defeated',
  speed: 'Swift victory', firstKill: 'First kill with this class',
  heat: `Fights won ${HEAT_WORDS.state.hot} or ${HEAT_WORDS.state.scorched}`, // rules 11.1 (heat): fights won in nodes entered Hot or Scorched
  contracts: 'Contracts completed', reserve: 'Reserve kept', // expedition.md 8.1, 11.1 (prep)
  finale: 'Finale won', // R5-2b C (draft, text review R5-2.20): the demo's zone 2 finale (FINALE_LEGACY)
};
/**
 * "N unlocks within reach" (R2-6, draft): how many hall entries the balance buys together, cheapest first, not how many it
 * could buy one at a time (77 points with entries of 50, 60, 70 and 80 reads "one", not "four"). offers: R.metaOffers (the
 * view's `meta.offers`: available, nextCost); balance: the points in hand. The next rank of an entry counts once.
 */
export function reachCount(offers, balance) {
  const costs = (offers || []).filter((o) => o.available).map((o) => o.nextCost).filter((c) => typeof c === 'number').sort((a, b) => a - b);
  let left = balance || 0; let n = 0;
  for (const c of costs) { if (c > left) break; left -= c; n++; }
  return n;
}
// R2-6's zone line (the zone follows your level) is retired (demo.md 3.3, R3-2): blind round 3 read it as "levels do
// not help"; since D180 zones 1-2 trail the hero. The start camp says what grew instead (sinceLastLine).
/**
 * demo.md 3.3 (R3-2, draft): the start camp's line comparing this run's start with the last run's (heroView `since`:
 * levels, maxHp, spells as names): "Since last run: +1 level, +67 health, new spell Mark Prey". null when nothing changed
 * or there is no last run.
 */
export function sinceLastLine(since) {
  if (!since) return null;
  const parts = [];
  if (since.levels > 0) parts.push(`+${since.levels} ${since.levels === 1 ? 'level' : 'levels'}`);
  if (since.maxHp > 0) parts.push(`+${since.maxHp} health`);
  const sp = (since.spells || []).filter(Boolean);
  if (sp.length) parts.push(`${sp.length === 1 ? 'new spell' : 'new spells'} ${sp.length === 1 ? sp[0] : `${sp.slice(0, -1).join(', ')} and ${sp[sp.length - 1]}`}`);
  return parts.length ? `Since last run: ${parts.join(', ')}` : null;
}

// ------------------------------------------------------------------ R5-2b B: the demo hall that changes play (draft)
// docs/handoffs/design-2026-12-02-r5.md 3 (D188), names by design section 12; text review rows R5-2b.B*. H: the bridge's
// data.meta.hallDemo (names and numbers from the engine's constants); no number is written here.
const timesWord = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${numWord(n)} times`);
const roundsWord = (n) => `${numWord(n)} ${plural(n, 'round')}`;
/** Stillchime's item text (B1). */
export function chimeText(H) {
  return `Ring it in a fight, as your action, to stop an enemy's next wind-up, a Deathblow too, even on an enemy that control cannot hold. It rings ${timesWord(H.hush.charges)} in each zone and stays in your bags all run.`;
}
/** Finer Training's line for class cls (B2): "Thawfire: Ember Bolt on a chilled or frozen target deals 50 % more ...". */
/**
 * R6-2 (design-2026-12-03-r6.md 2.6, draft): the rotation's tooltip line of a spell, or null. r: { cd (rounds), thaw (share),
 * chill (rounds), chillPct }. "Rekindles in 3 rounds. +25 % on a Chilled or Frozen target (Thawfire)."
 */
export function rotationLine(id, r) {
  if (id === 'ember_bolt') return `${r.cd > 0 ? `Rekindles in ${r.cd} ${plural(r.cd, 'round')}. ` : ''}+${pct(r.thaw)} on a Chilled or Frozen target (Thawfire).`;
  if (id === 'frost_lance') return `Chills for ${r.chill} ${plural(r.chill, 'round')}: it deals ${pct(r.chillPct)} less, and your next Ember Bolt on it deals +${pct(r.thaw)}.`;
  if (id === 'keen_shot') return r.cd > 0 ? `Reloads in ${r.cd} ${plural(r.cd, 'round')}.` : null;
  return null;
}
/** R6-2 (draft): the Ember Bolt key's chip while the target is Chilled or Frozen: "+25 %". */
export const thawChip = (share) => `+${pct(share)}`;
/**
 * R7-2 item 1 (draft; blind round 7 newcomer: Binding Glyph read "frozen: stopped", then Ember Bolt's "+25 %" thawed Gorrak and
 * his Deathblow landed): the bar's mark on a spell that would end the freeze holding back the target's wind-up, its line, and
 * the turn prompt's line ({ what: 'Deathblow' or the wind-up's name, round, key, spell, other: [key, name] of another window
 * spell or null }).
 */
export const THAW_TAG = 'Ends freeze';
/**
 * R7-2 item 4 (draft; blind round 7 newcomer: "Ember of Return did not trigger on death; a Bellwright rescue came instead"): the
 * rescue banner's line for the resurrect charges the guide's rescue spared (the rescue event's `kept`: 'ember', 'boon',
 * 'second_breath'), "Your Ember of Return is kept for later."; '' when none.
 */
const KEPT_NAME = { ember: ['Ember of Return', 'Embers of Return'], boon: ['Boon of Return', 'Boons of Return'], second_breath: ['Second Breath', 'Second Breaths'] };
export function rescueKeptLine(kept) {
  const n = {}; for (const k of kept || []) if (KEPT_NAME[k]) n[k] = (n[k] || 0) + 1;
  const parts = Object.keys(KEPT_NAME).filter((k) => n[k]).map((k) => (n[k] === 1 ? `your ${KEPT_NAME[k][0]}` : `your ${n[k]} ${KEPT_NAME[k][1]}`));
  if (!parts.length) return '';
  const list = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
  return `${list[0].toUpperCase()}${list.slice(1)} ${parts.length === 1 && n[Object.keys(KEPT_NAME).find((k) => n[k])] === 1 ? 'is' : 'are'} kept for later: the guide rescued you first.`;
}
/**
 * R7-4d (design-2026-12-12-r7.md 2.4, D208, draft): a level-up put its new spells where autoplay plays them, on a bar the player
 * never edited: "Rime Burst is on key 2. Your other keys moved one place." ([{ name, key }]; '' when none).
 */
export function barMovedLine(spells) {
  if (!spells || !spells.length) return '';
  const on = spells.map((x, i) => `${x.name} ${i ? 'on' : 'is on'} key ${x.key}`);
  const list = on.length === 1 ? on[0] : `${on.slice(0, -1).join(', ')} and ${on[on.length - 1]}`;
  return `${list}. Your other keys moved ${spells.length === 1 ? 'one place' : 'along'}.`;
}
export const thawWarn = (t) => `It ends the freeze: the ${t.deathblow ? 'Deathblow' : t.name} in round ${t.round} would land.`;
export const thawPrompt = ({ what, round, key, spell, other }) => [`Frozen: its ${what || 'Deathblow'} in round ${round} stays stopped unless you thaw it. `, key, ` ${spell} would thaw it`, ...(other ? ['; ', ...other, ' keeps the freeze'] : []), '.'];
export function lessonLine(cls, H) {
  const l = H.lessons[cls]; const n = H.lesson;
  if (!l) return '';
  if (cls === 'rogue') return `${l.name}: ${l.spellName} that stops a wind-up gives ${numWord(n.cp)} combo ${plural(n.cp, 'point')}, and its cooldown restarts ${roundsWord(n.cd)} shorter.`;
  if (cls === 'mage') return `${l.name}: ${l.spellName} on a chilled or frozen target deals ${pct(n.thaw)} more${n.thawBase ? ` instead of ${pct(n.thawBase)}` : ''} and ends the chill or the freeze.`; // R6-2 (draft): every demo Mage has the base Thawfire
  return `${l.name}: when ${l.spellName} or ${l.optionName} stops a wind-up, your companion's next attack deals ${pct(n.pounce)} more.`;
}
/** A Bearing's one line (B3), from its engage option's name and the numbers. */
export function bearingLine(id, H) {
  const b = H.bearings[id]; const n = H.bearing;
  if (!b) return '';
  switch (id) {
    case 'knife': return `${b.optionName} deals ${pct(n.knife - 1)} more.`;
    // R5-2c (D195 call 6, draft): the Wile's second half, a sapped enemy woken by damage is off balance
    case 'veil': return `${b.optionName} holds ${roundsWord(n.veilSap)} longer, and a sapped enemy you wake is off balance for your next action.`;
    case 'pyre': return `${b.optionName} lasts for ${numWord(n.pyre)} more ${plural(n.pyre, 'spell')}.`;
    case 'rime': return `${b.optionName} also chills every enemy for ${roundsWord(n.rime)}.`;
    case 'pack': return `${b.optionName} leads ${roundsWord(n.packTurns)} longer, and your companion deals ${pct(n.packDmg)} more for the fight.`;
    case 'snare': return `${b.optionName} stuns ${roundsWord(n.snare)} longer.`;
    default: return '';
  }
}
/** The log line of the run's Bearing at Set out (B3). */
export const bearingSetOut = (name) => `${name} for this run.`;
/**
 * The hall card of a play-changing demo entry (metaEffect; B1-B3): { short, long, more }. cls: the class picked at hero
 * select (Finer Training's own line first), else every class.
 */
export function hallDemoEffect(m, H, cls = null) {
  const CLS = { rogue: 'Rogue', mage: 'Mage', hunter: 'Hunter' };
  switch (m.id) {
    case 'hushbell': return { short: `Start with ${H.hush.name}: stop ${numWord(H.hush.charges)} ${plural(H.hush.charges, 'wind-up')} a zone`,
      long: `Every run starts with ${H.hush.name} on item slot ${H.hush.key}. ${chimeText(H)} It costs your turn.` };
    case 'lesson': return { short: 'A finer answer to wind-ups for each class',
      long: 'Each hero learns its class\'s finer answer to a wind-up, shown on the spell\'s tooltip.',
      more: Object.keys(H.lessons).sort((a, b) => (a === cls ? -1 : b === cls ? 1 : 0)).map((c) => `${CLS[c] || c}, ${lessonLine(c, H)}`) };
    case 'bearing': return { short: 'Pick one of two Bearings at every start camp',
      long: 'At every start camp you pick one of your class\'s two Bearings for the run: one strengthens your opening strike, the other your opening control. Your last pick is chosen for you.',
      more: Object.entries(H.byClass).sort(([a], [b]) => (a === cls ? -1 : b === cls ? 1 : 0)).map(([c, ids]) => `${CLS[c] || c}: ${ids.map((id) => `${H.bearings[id].name} (${bearingLine(id, H).replace(/\.$/, '')})`).join(' or ')}.`) };
    default: return null;
  }
}
/**
 * The start camp's line for a play-changing entry new since the last run (B4: named once): "New: Finer Training. Thawfire:
 * Ember Bolt ...". cls: the hero's class.
 */
export function hallNewLine(id, H, cls) {
  const name = H.names[id] || humanize(id);
  if (id === 'hushbell') return `New: ${name}. It is on item slot ${H.hush.key}: it stops ${numWord(H.hush.charges)} ${plural(H.hush.charges, 'wind-up')} a zone.`;
  if (id === 'lesson') return `New: ${name}. ${lessonLine(cls, H)}`;
  if (id === 'bearing') return `New: ${name}. Pick your Bearing for this run below.`;
  return `New: ${name}.`;
}
/** Stillchime rung (B1): this turn's wind-up, or a later one, stopped when its turn comes. */
export function chimeLog(e) {
  return e.now ? `${e.item} rung: ${e.who}'s ${e.name} stopped.` : `${e.item} rung: ${e.who}'s ${e.name} will be stopped when it comes (round ${e.round}).`;
}
/** A Finer Training lesson that fired (B2), for the log; H gives its numbers. */
export function lessonLog(e, H) {
  const n = H ? H.lesson : {};
  if (e.id === 'cut_short') return `${e.name}: +${e.cp ?? n.cp} combo points, and the cooldown is ${roundsWord(e.cd ?? n.cd)} shorter.`;
  if (e.id === 'thawfire') return `${e.name}: ${e.who ? `${e.who} thaws` : 'the target thaws'}; the hit dealt ${pct(e.pct != null ? e.pct : n.thaw)} more.`; // R6-2: the base Thawfire's own share
  if (e.id === 'pounce') return `${e.name}: your companion's next attack deals ${pct(n.pounce)} more.`;
  return `${e.name}.`;
}
/**
 * The summary's welcome line label (m3-onboarding.md 4.2): content's label; demo.md 1.2b (R3-1, draft): in the demo, with
 * its part ("Welcome bonus, part 2 of 3"; summary welcomePart).
 */
export const welcomeLabel = (label, part) => (part && part.of > 1 ? `Welcome bonus, part ${part.part} of ${part.of}` : label); // R4-4 (draft): not "First-run welcome" on a later run
/**
 * R2-6 (draft): the run summary's line for hero levels: the number of levels in words, because the figure beside it is
 * Legacy points ("Hero levels gained +20" read as twenty levels): "1 hero level gained", "2 hero levels gained".
 */
export const heroLevelsLine = (n) => `${n} hero ${n === 1 ? 'level' : 'levels'} gained`;
export const humanize = (id) => String(id || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

// ------------------------------------------------------------------ start camp and contracts (expedition.md 2, 3, 9; prep)
// Words from content (src/content/texts.js, docs/handoffs/content-2026-11-11.md): texts.families[id] { singular, plural },
// texts.prep[id] { name, flavour, rule }, texts.contracts { cull, bounty, delve, hub } sentence templates with {n},
// {family}, {familyOne}, {region}, {zone}, {levels}, {elite}, {dungeon}, {hub}, {contract}. Without them: the id in
// words ("wild foes") and the lines below. Every price, count and reward comes from R.prepView / R.contractView; radii
// and limits from the rules table (data.rules.prep).
export const CONTRACT_KIND = { cull: 'Cull', bounty: 'Wanted', delve: 'Delve' };
const CONTRACT_KIND_TEXT = {
  cull: 'Win fights at its marked places: Quest and Grind places, most of them in one region.',
  bounty: 'Hunt down one named elite that roams one region.',
  delve: "Clear the zone's dungeon, its boss included.",
};
const group = (content, g) => (content && content.texts && content.texts[g]) || null;
/** A family's display name (texts.families: plural, or singular with one), else its id in words: "wild foes". */
export function familyName(id, content, one = false) {
  if (!id) return one ? 'foe' : 'foes';
  const g = group(content, 'families'); const x = g && g[id];
  const t = typeof x === 'string' ? x : x && (one ? x.singular || x.plural : x.plural || x.singular);
  return t || `${String(id).replace(/_/g, ' ')} ${one ? 'foe' : 'foes'}`;
}
/** A level band in words: "levels 1-10". */
export const bandText = (band) => (band ? `levels ${lv(band[0])}-${lv(band[1])}` : '');
/** What a contract asks for, short: "wild beasts in Barleyreach Verge", "Grosk, roaming Harrow Lane", a dungeon's name. */
export function contractTarget(c, content) {
  if (c.kind === 'delve') return c.dungeon || "the zone's dungeon";
  if (c.kind === 'bounty') return `${c.name || 'a named elite'}${c.regionName ? `, roaming ${c.regionName}` : ''}`;
  return `${familyName(c.family, content)}${c.regionName ? ` in ${c.regionName}` : ''}`;
}
/** A contract in a few words (tracker, toasts, map marks): "Cull wild beasts in Barleyreach Verge", "Bounty: Grosk". */
export function contractTitle(c, content) {
  if (c.kind === 'cull') return `Cull ${contractTarget(c, content)}`;
  if (c.kind === 'bounty') return `Wanted: ${c.name || 'a named elite'}`;
  return `${CONTRACT_KIND[c.kind] || humanize(c.kind)}: ${contractTarget(c, content)}`;
}
const fill = (tpl, vals) => tpl.replace(/\{(\w+)\}/g, (m, k) => (vals[k] != null && vals[k] !== '' ? String(vals[k]) : m));
/**
 * A contract as a sentence (texts.contracts[kind], content): "Cull 2 wild beasts in Barleyreach Verge, Amberfold Downs,
 * levels 1-10." Without the template: the title, the zone and the band. A placeholder without a value stays as it is.
 */
export function contractSentence(c, content) {
  const g = group(content, 'contracts'); const tpl = g && typeof g[c.kind] === 'string' ? g[c.kind] : null;
  const vals = { n: c.need, family: familyName(c.family, content), familyOne: familyName(c.family, content, true), region: c.regionName, zone: c.zoneName,
    levels: bandText(c.band), elite: c.name, dungeon: c.dungeon };
  // "a {familyOne}" takes "an" before a vowel ("an outlaw")
  if (tpl) return fill(tpl.replace(/\ba \{familyOne\}/g, /^[aeiou]/i.test(vals.familyOne) ? 'an {familyOne}' : 'a {familyOne}'), vals);
  return `${contractTitle(c, content)}, ${c.zoneName}, ${bandText(c.band)}.`;
}
/**
 * The line in a completed contract's reward window (content-2026-11-20 section 3 row 6; draft): a Cull or Bounty reads its
 * family's `done` (texts.families[id].done), a Delve "{dungeon} is quiet at last."; the old runner line only as the fallback.
 */
export function contractDoneLine(c, hubName, content) {
  const g = group(content, 'families'); const x = c && c.family && g ? g[c.family] : null;
  if (c && c.kind !== 'delve' && x && typeof x === 'object' && x.done) return x.done;
  if (c && c.kind === 'delve' && c.dungeon) return `${c.dungeon} is quiet at last.`;
  return `A runner from ${hubName || 'the hub'} brings your pay. Well done.`;
}
/** The hub's offer as a sentence (texts.contracts.hub): "Millbrook Rest has a job for you: Cull ...". */
export function hubOfferSentence(c, hubName, content) {
  const g = group(content, 'contracts'); const tpl = g && typeof g.hub === 'string' ? g.hub : null;
  const one = contractSentence(c, content);
  return tpl ? fill(tpl, { hub: hubName, contract: one }) : `${hubName} has a job for you: ${one}`;
}
/** A contract kind in one line. */
export function contractKindText(kind) { return CONTRACT_KIND_TEXT[kind] || ''; }
/**
 * Where to go for a contract and when the map shows its marks (expedition.md 3.3, 5.1, 5.2), in plain sentences (R2-6,
 * draft): the place to go first, then what counts, then how far away the marks show. r: the rules table's prep block;
 * has: { guide, tracker } (the perk is owned or bought). One word for a map location: "place".
 */
export function contractSitesText(c, r, has = {}) {
  const dungeon = c.dungeon || "the zone's dungeon";
  if (c.kind === 'delve') return `Go to ${dungeon}. It shows on the zone map while you hold this contract.`;
  const region = c.regionName || 'its region';
  const steps = (n) => `${n} ${plural(n, 'step')}`;
  const see = `Its marks show on the map up to ${steps(r.vision)} away${has.guide ? `, ${r.guide} more with the Local Guide` : ''}${has.tracker ? `; with Tracker's Notes up to ${steps(r.tracker)}, even on places you have not seen` : ''}.`;
  if (c.kind === 'bounty') return `Go to ${region}. ${c.name || 'The elite'} stands at ${numWord(r.bountyPlaced)} marked Elite places there. Beat it at either one. ${see}`;
  // Legacy bugs 2026-11-19 (s0133): which places count, exactly (contracts.js placeSites, siteWon): the marked ones only
  return `Go to ${region}. Only the marked Quest and Grind places count; other fights do not. ${see}`;
}
/** A contract's item choice in words: "choose 1 of 3: 80 % rare, 20 % epic" (the drop table's weights, R.prepView). */
export function contractItemsText(rw) {
  const w = Object.entries(rw.rarity || {}); const tot = w.reduce((a, [, x]) => a + x, 0) || 1;
  return `choose 1 of ${rw.choices}${w.length ? `: ${w.map(([k, x]) => `${Math.round((x / tot) * 100)} % ${k}`).join(', ')}` : ''}`;
}
/** Levels-worth of XP in words ("3.2 levels of XP"; xpFrac from R.prepView, XP_WEIGHT_MULT included). */
export const levelsText = (x) => `${Math.round(x * 10) / 10} ${x === 1 ? 'level' : 'levels'} of XP`;
/**
 * A contract's XP in words: levels-worth (levelsText) or, in a Legacy run (legacy.md 5.3: the board shows the pay in hero
 * XP), "280 XP" from the engine's reward.xp. rw: R.prepView's or R.contractView's reward.
 */
export const xpPayText = (rw) => (legacyShown() && rw && typeof rw.xp === 'number' ? `${fmtN(rw.xp)} XP` : levelsText((rw && rw.xpFrac) || 0));
/**
 * What a start-camp option does, in one line with the engine's numbers (expedition.md 2.3, 2.4). o: R.prepView's option
 * (qty, bell, slots, charges); r: the rules table's prep block; name(id): a consumable's name; content: texts.prep's
 * rule line for an option this table does not know.
 */
export function prepOptionEffect(o, r, name = (id) => humanize(id), content = null) {
  const many = (n, nm) => (n === 1 || /s$/.test(nm) ? nm : `${nm}s`);
  switch (o.id) {
    case 'prep_draughts': case 'prep_rations': return `${o.qty} ${many(o.qty, name(o.item))} in your bags.`;
    case 'prep_ember': return `${o.qty > 1 ? o.qty : 'One'} ${name(o.item)}: you rise again once when you would die.`;
    case 'prep_bell': return `+${o.bell} Homeward Bell charge: one more way out of a zone.`;
    case 'prep_mule': return `+${o.slots} bag slots for the whole run.`;
    case 'prep_charts': return "Every place's region and every dungeon shown on each zone map.";
    case 'prep_tracker': return `Contract marks show up to ${r.tracker} steps away, even on places you have not seen yet.`;
    case 'prep_guide': return `Your full view reaches ${r.guide} ${plural(r.guide, 'step')} further on every zone map.`;
    case 'prep_spyglass': return `${o.charges} looks on the map: any place and its neighbours in full view, no tolls.`;
    default: { const g = group(content, 'prep'); const x = g && g[o.id]; return (x && x.rule) || ''; }
  }
}
/** A start-camp option's flavour line (texts.prep[id].flavour), or ''. */
export function prepFlavour(id, content) { const g = group(content, 'prep'); const x = g && g[id]; return (typeof x === 'string' ? x : x && (x.flavour || x.text)) || ''; }

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
/** A small count in words ("three"), larger ones as digits. */
export const numWord = (n) => WORDS[n] || String(n);
export const plural = (n, one, many = `${one}s`) => (n === 1 ? one : many);
const pct = (x) => `${Math.round(x * 100)} %`;
/** A share in per cent with up to one decimal ("12.5 %", "25 %"). */
export const pct1 = (x) => `${Math.round(x * 1000) / 10} %`;
/** A share in per cent with up to two decimals (talent totals: Pack Leader's 6.25 %). */
export const pct2 = (x) => `${Math.round(x * 10000) / 100} %`;
/**
 * The free potion's strength in words (rules 7.5, M2b v8): from the engine's FREE_POTION_MULT (the event's `mult`, the
 * bridge's `items[].mult` or data.meta.freePotionMult): 0.5 "half strength", another share "40 % strength"; null at full
 * strength or without a value (an engine before M2b v8, the mock).
 */
export const strengthText = (mult) => (mult == null || mult >= 1 ? null : mult === 0.5 ? 'half strength' : `${pct1(mult)} strength`);
/** "Free action (Packed Satchel)" with the strength when it is not full: "Free action, half strength (Packed Satchel)". */
export const freeActionText = (mult) => `Costs no turn${strengthText(mult) ? `, ${strengthText(mult)}` : ''} (Packed Satchel)`;

/**
 * What a status does, in exact numbers (rules 7.4). s: a view status (engine-bridge.js `statuses`: the engine's status
 * object with tick, amount, value, stacks, rounds, full, srcName); r: the rules table (r.status: CURSE_PCT, BRAND_DMG,
 * BRAND_MAX, STEALTH_MISS_BONUS, DODGE_CAP). Returns { effect, lines, duration, source }. No number is written here.
 */
export function statusEffect(s, r, info = {}) {
  const R = (r && r.status) || {};
  const left = s.rounds && s.rounds < 90 ? s.rounds : null;
  const lines = [];
  let effect = info.text || '';
  const roundsLeft = (n) => `${n} ${plural(n, 'round')}`;
  switch (s.id) {
    case 'BLEED': case 'BURN': case 'POISON': {
      if (!s.tick) break;
      const per = s.tick * (s.stacks || 1);
      effect = `Takes ${per} ${s.id === 'BURN' ? 'fire ' : ''}damage at the end of each round.`;
      if (s.id === 'POISON' || s.stacks > 1) lines.push(`${s.tick} per stack × ${s.stacks} ${plural(s.stacks, 'stack')}${s.max ? ` (at most ${s.max})` : ''}.`);
      if (left) lines.push(`${per * left} more over the ${roundsLeft(left)} left.`);
      if (s.canCrit) lines.push('Its ticks can strike critically.');
      break;
    }
    case 'CHILLED': if (s.value) effect = `Deals ${pct(s.value)} less damage.`; break;
    case 'CURSED': if (R.cursePct != null) effect = `Deals ${pct(R.cursePct)} less damage.`; break;
    case 'EXPOSED': case 'MARKED': if (s.value) effect = `Takes ${pct1(s.value)} more damage.`; break;
    case 'BRACE': case 'SHIELDED': if (s.value) effect = `Takes ${pct(s.value)} less damage.`; break;
    case 'ENRAGED': if (s.value) effect = `Deals ${pct(s.value)} more damage.`; break;
    case 'WARD': if (s.value) effect = `Absorbs the next ${s.value} damage.`; break;
    case 'HOT': if (s.amount) effect = `Heals ${s.amount} at the end of each round.`; if (s.amount && left) lines.push(`${s.amount * left} more over the ${roundsLeft(left)} left.`); break;
    case 'EVASION': if (s.value) effect = `+${pct(s.value)} chance to dodge attacks${R.dodgeCap != null ? ` (dodge at most ${pct(R.dodgeCap)})` : ''}.`; break;
    case 'STEALTH': if (R.stealthMiss != null) effect = `Unseen: openers can be used, and enemy attacks miss ${pct(R.stealthMiss)} more often. Any other action ends it.`; break;
    case 'RAPID': if (s.value) effect = `Your attacks deal ${pct(s.value)} more damage${s.focus ? ` and focus returns ${pct(s.focus)} faster` : ''}.`; break;
    case 'ADRENAL': if (s.value) effect = `Energy returns ${s.value} times as fast.`; break;
    case 'CONFLAGRANT': if (s.value) effect = `Fire spells cost no mana and have +${pct(s.value)} critical strike chance.`; break;
    case 'MIRROR': if (s.value) effect = `Each enemy attack has a ${pct(s.value)} chance to strike an image instead of you.`; break;
    case 'COMMUNION': if (s.value) effect = `Your pet deals ${pct(s.value)} more damage.`; break;
    // combat v2 (rules 7.10, 7.13): the window's numbers from the status (value = extra damage taken) and the rules table
    case 'OFF_BALANCE':
      if (s.value) effect = `Takes ${pct(s.value)} more damage from you and your pet${R.offbalCrit != null ? `, your hits on it crit ${pct(R.offbalCrit)} more often` : ''}, and it cannot dodge.`;
      lines.push('Use it: your next action is the window.');
      break;
    case 'SAPPED': effect = 'Skips its turns while sapped. Any damage wakes it, damage over time included.'; break;
    case 'TRAP': if (s.turn != null) effect = `A trap springs on its turn ${s.turn}: that action is cancelled and it is stunned${s.stun ? ` for ${roundsLeft(s.stun)}` : ''}; a cancelled heavy blow or cast leaves it off-balance.`; break;
    case 'GATHER': if (s.value) effect = `Your next ${s.stacks > 1 ? `${numWord(s.stacks)} damaging spells` : 'damaging spell'} ${s.stacks > 1 ? 'cost' : 'costs'} no mana and ${s.stacks > 1 ? 'have' : 'has'} +${pct(s.value)} critical strike chance.`; break;
    case 'PET_LEAD': if (s.value) effect = `Your pet taunts and takes ${pct(s.value)} less damage.`; break;
    case 'POUNCE': if (s.value) effect = `Its next attack deals ${pct(s.value)} more damage.`; break; // R5-2b B2 (draft)
    case 'LEASH': if (s.value) effect = `It deals ${pct(s.value)} more damage for the rest of this fight.`; break; // R5-2b B3 (draft)
    // combat v2.1 (rules 7.12): value = stacks × EMPOWER_DMG or × STAGGER_DMG (engine-api.md 6)
    case 'EMPOWERED': if (s.value) effect = `Deals ${pct(s.value)} more damage: ${s.stacks || 1} ${plural(s.stacks || 1, 'wind-up')} landed.`; break;
    // R5-2b item 0 (D193, draft): `cap` (a danger demo fight): the value is held at the engine's STAGGER_CAP
    case 'STAGGERED': if (s.value) effect = `Deals ${pct(s.value)} less damage: ${s.stacks || 1} ${plural(s.stacks || 1, 'wind-up')} stopped${s.cap ? ` (${pct(s.cap)} at most)` : ''}.`; break;
    // M2b v13 (rules 7.4, 7.5): value = MAIM_HEAL, the share of every heal on you (potions too) that is lost
    // R5-2 D2 (draft): `plain` (a danger demo fight): "Your healing is halved for the rest of this fight." when the cut is a half
    case 'MAIMED':
      if (s.plain && s.value === 0.5) { effect = 'Your healing is halved for the rest of this fight.'; lines.push('Potions too. Cleansing does not remove it.'); }
      else if (s.value) effect = `Healing you receive is ${pct(s.value)} lower, potions included, until the fight ends. Cleansing does not remove it.`;
      break;
    case 'BRAND':
      if (R.brandDmg != null) {
        effect = `Takes ${R.brandDmg} shadow damage per stack at the end of each round: ${R.brandDmg * (s.stacks || 1)} at ${s.stacks || 1} ${plural(s.stacks || 1, 'stack')}.`; // D150: no "before level difference and Ascendancy"
        lines.push(`${R.brandMax != null ? `Up to ${R.brandMax} stacks. ` : ''}Only dispersal removes it.`);
      }
      break;
    default: break;
  }
  const duration = left ? `${roundsLeft(left)} left${s.full && s.full > left ? ` (of ${s.full})` : ''}` : s.id === 'WARD' ? 'Until it breaks or the fight ends' : s.id === 'BRAND' ? 'Does not expire' : 'Until the fight ends';
  return { effect, lines, duration, source: s.srcName ? `From ${s.srcName}` : null };
}

/** Resurrect sources of the view (player.resurrect): Second Breath is 'meta' (rules 9). */
export const RES_NAME = { boon: 'Ember of Return', meta: 'Second Breath', ember: 'Ember of Return' };
/**
 * Resurrect charges in words (rules 9, M2 v3). `p.resurrect` lists what a death would use now, in order (the engine's
 * resurrectCharges().now); `p.resurrectHeld` counts the charges held. In the end-boss fight Second Breath does not work:
 * it is not in the list there, and `note` says so when one is held. Returns { list, note, count }.
 */
export function resurrectText(p, bossFight) {
  const counts = new Map();
  for (const k of p.resurrect || []) counts.set(k, (counts.get(k) || 0) + 1);
  // L6 (MD D.5, draft): the boon's charge and a carried Ember share one name, so they read as one count: "Ember of Return ×2"
  const byName = new Map();
  for (const [k, n] of counts) { const nm = RES_NAME[k] || humanize(k); const e = byName.get(nm) || { n: 0, meta: false }; e.n += n; e.meta = e.meta || k === 'meta'; byName.set(nm, e); }
  const items = [...byName].map(([nm, e]) => `${nm}${e.n > 1 ? ` ×${e.n}` : ''}${e.meta ? ' (not in the final fight)' : ''}`);
  const held = (p.resurrectHeld && p.resurrectHeld.meta) || 0;
  const note = bossFight && held > 0 && !counts.has('meta') ? 'Second Breath does not work in the final fight.' : null;
  return { list: items.length ? items.join(', ') : bossFight ? 'None in this fight' : 'None', note, count: (p.resurrect || []).length };
}

/**
 * Zone danger (rules 7.6, M2 v3; dungeons M2 v4) in words. Every number comes from the engine's zoneDanger, through the
 * bridge: the rules table's dangerStep and dangerStepDungeon (the extra damage DANGER_LEVELS levels above dangerFrom,
 * in the open world and in dungeons), zone.danger (at the zone's highest level) and node.danger (the node's enemies).
 * DANGER_LEVELS is the unit of ZONE_DANGER_STEP ("× per 10 levels above ZONE_DANGER_FROM", rules.md constants table).
 */
export const DANGER_LEVELS = 10;
/**
 * The rule in one sentence, or null without zone danger. A Legacy zone (z.tierDmg, legacy.md 2.2; engine-2026-11-19 UI need
 * 2) says its own number: its enemies deal zoneDanger × tierDmg (z.danger + 1) at its highest level, at every level of its
 * band (draft line); null when that is no extra damage.
 */
export function dangerRule(r, z = null) {
  if (z && z.tierDmg != null) return z.danger > 0 ? `Enemies here deal up to ${pct1(z.danger)} more damage than their level alone.` : null;
  if (r.dangerStep == null || r.dangerFrom == null) return null;
  const dungeon = r.dangerStepDungeon != null && r.dangerStepDungeon !== r.dangerStep ? ` (in dungeons +${pct1(r.dangerStepDungeon)})` : '';
  return `Enemies above level ${lv(r.dangerFrom)} hit harder: +${pct1(r.dangerStep)} damage per ${DANGER_LEVELS} levels${dungeon}.`;
}
/** Short line for the zone banner when the zone's enemies take zone danger (z.danger > 0), else null. */
export function dangerBanner(r, z) {
  if (z && z.tierDmg != null) return z.danger > 0 ? `Enemies here deal up to ${pct1(z.danger)} more damage than their level alone` : null; // Legacy (draft)
  return r.dangerFrom != null && z.danger > 0 ? `Enemies above level ${lv(r.dangerFrom)} hit harder` : null;
}

// ------------------------------------------------------------------ meta progression (rules 11)
/** Catalogue groups: the kinds of rules 11.2, in catalogue order (data.meta.kinds); title and a line for the group. */
export const META_KIND = {
  stat: ['Stats', 'Lasting bonuses for every hero.'],
  'start kit': ['Starting kit', 'What every hero carries from the first step.'],
  economy: ['Economy', 'Gold and training.'],
  map: ['Map and travel', 'See more of the road, and cover it faster.'],
  items: ['Items in the drop pools', 'New items that can drop or be bought.'],
  skill: ['Skills and companions', 'New spells at the trainer and a new companion.'],
  resurrect: ['Revives', 'A second chance on the journey.'], // D150 (Lead): not "Resurrection"; the item stays the Ember of Return
  challenge: ['Challenge', 'Harder runs for more Echoes.'],
};
const cls = (id) => ({ rogue: 'Rogue', mage: 'Mage', hunter: 'Hunter' }[id] || humanize(id));
const plurName = (n, name) => (n === 1 ? name : `${name}s`);

/**
 * What an unlock does, from its catalogue entry m (R.C.META[id]: the effect per rank) and data.meta (D), with the
 * spells and pets tables (d): { short } for the card, { long } for the tooltip, { more } extra tooltip lines.
 * No number is written here: each comes from m or from D. mode: 'expedition' when new runs start on the expedition map
 * with the start camp (expedition.md 8.2, M2b v11: Scout's Eye is Pathfinder there, Swift Boots a Bell charge; the
 * entries with m.mapMode 'expedition' act only there), else the classic map.
 */
export function metaEffect(m, D, d, mode = 'rows') {
  const N = D.num; const NM = D.names;
  const sp = m.spell && d.spells[m.spell];
  // D169 (legacy.md 2.4.3 item 2, draft): Lost Technique I (Hunter) as Keen Shot's passive (the bridge's m.passive)
  if (m.passive) return passiveEffect(m.passive, d);
  const exp = mode === 'expedition';
  const onlyExp = exp ? '' : ' No effect on the classic map.'; // D116: said only while new runs are classic (Dev menu)
  // L3 (MD D.5, draft): the demo hall sells rank I only (m.ranks 1): no "per rank", "for each rank", "with rank I" or "(N in all)"
  const one = !!(d && d.demo) && m.ranks === 1;
  switch (m.id) {
    // hall v3d (D167, legacy.md 4.7 E5, draft): a list is the value of each rank (META_HERO), a number the value per rank (META)
    case 'vigor': return Array.isArray(m.hpPct) ? byRank(m.hpPct, 'max health', 'Every hero starts with', 'more maximum health')
      : one ? { short: `+${pct1(m.hpPct)} max health`, long: `Every hero starts with ${pct1(m.hpPct)} more maximum health.` }
      : { short: `+${pct1(m.hpPct)} max health per rank`, long: `Every hero starts with ${pct1(m.hpPct)} more maximum health for each rank.` };
    case 'edge': return Array.isArray(m.powerPct) ? byRank(m.powerPct, 'Power', 'Every hero has', 'more Power', ': more damage from every attack and spell')
      : one ? { short: `+${pct1(m.powerPct)} Power`, long: `Every hero has ${pct1(m.powerPct)} more Power: more damage from every attack and spell.` }
      : { short: `+${pct1(m.powerPct)} Power per rank`, long: `Every hero has ${pct1(m.powerPct)} more Power for each rank: more damage from every attack and spell.` };
    case 'keen': return { short: `+${pct1(m.crit)} critical strike per rank`, long: `Every hero has +${pct1(m.crit)} chance to strike critically for each rank.` };
    case 'quick_study': return one ? { short: `+${pct1(m.xpPct)} experience`, long: `Every hero earns ${pct1(m.xpPct)} more experience: levels come sooner.` } : { short: `+${pct1(m.xpPct)} experience per rank`, long: `Every hero earns ${pct1(m.xpPct)} more experience for each rank: levels come sooner.` };
    case 'prospector': return { short: `+${pct1(m.goldPct)} gold per rank`, long: `Every hero finds ${pct1(m.goldPct)} more gold for each rank.` };
    case 'talent_pt': return { short: `+${m.points} talent ${plural(m.points, 'point')} at level ${lv(N.maxLevel)}`, long: `At level ${lv(N.maxLevel)} you get ${numWord(m.points)} more talent ${plural(m.points, 'point')} to spend.` };
    // M2b v6 (rules 7.5, 11.2): also the free potion, the first potion each fight costs no turn; M2b v8: at FREE_POTION_MULT
    // strength (D.freePotionMult from the engine; "half strength")
    case 'satchel': {
      const str = strengthText(D.freePotionMult);
      return { short: `Start with ${m.potions} ${plurName(m.potions, NM.potion)}; first potion each fight costs no turn${str ? `, at ${str}` : ''}`,
        long: `Every run begins with ${numWord(m.potions)} ${plurName(m.potions, NM.potion)} in your bags, and the first potion you drink in each fight costs no turn${str ? ` at ${str} (it restores ${pct1(D.freePotionMult)} of its normal amount)` : ''}: you act again in the same round.` };
    }
    case 'heirloom_blade': return { short: `${humanize(m.rarity)} starting weapon, item level ${lv(m.ilvl)}`, long: `Your starting weapon is ${m.rarity} quality, item level ${lv(m.ilvl)}, instead of a common one.` };
    case 'pockets': return one ? { short: `+${m.slots} bag slots`, long: `Your bags hold ${m.slots} more items.` } : { short: `+${m.slots} bag slots per rank`, long: `Your bags hold ${m.slots} more items for each rank.` };
    case 'ledger': return { short: 'First lesson at each trainer visit is free', long: 'At the trainer of every zone hub and of the camp, the first spell you learn or train costs no gold.' };
    case 'scout': {
      const x = m.expedition; const pf = x ? `the type of every place within ${numWord(x.typeRadius)} steps shows on the map (not its level, enemies or contract marks)` : null;
      const rows = `The zone map tells you which elites are rare, which chests are trapped, and which vendors sell an ${NM.ember}.`;
      if (exp && x) return { short: `${x.name}: place types within ${x.typeRadius} steps`, long: `On the expedition map Scout's Eye works as ${x.name}: ${pf}.`, more: [`Classic map: ${rows}`] };
      return { short: 'The map shows rare elites, traps and Embers', long: rows, more: pf ? [`Expedition map, as ${x.name}: ${pf}.`] : undefined };
    }
    case 'swift_boots': {
      const x = m.expedition; const bell = x ? `${numWord(x.bell)} more Homeward Bell ${plural(x.bell, 'charge')} each run (at most ${numWord(N.bellMax)})` : null;
      const rows = `You may travel on to the next zone ${numWord(m.levels)} ${plural(m.levels, 'level')} sooner than before.`;
      if (exp && x) return { short: `+${x.bell} Homeward Bell ${plural(x.bell, 'charge')} each run`, long: `On the expedition map you set out with ${bell}.`, more: [`Classic map: ${rows}`] };
      return { short: `Travel on opens ${numWord(m.levels)} ${plural(m.levels, 'level')} earlier`, long: rows, more: bell ? [`Expedition map: ${bell}.`] : undefined };
    }
    // expedition.md 8.2 (M2b v11): entries of the expedition map only (m.mapMode 'expedition'; a tag on classic runs, D116)
    // content-2026-11-20 (blind Legacy v2 s0385, draft): one plain sentence each, no "yours every run, free"
    case 'cartographer': return { short: `Free ${NM.charts} every run`, long: `Every run starts with ${NM.charts}: each zone map shows every place's region and where the dungeon is.${onlyExp}` };
    case 'old_hand': return { short: `Free ${NM.tracker} every run`, long: `Every run starts with ${NM.tracker}: contract marks show within ${numWord(N.trackerRadius)} steps, even on places you have not seen.${onlyExp}` };
    // Economy v2 (legacy.md 4.7 E6.1): one name, "camp points"
    case 'quartermaster': { const w = econShown() ? 'camp points' : 'preparation points';
      if (one) return { short: `+${m.points} ${w}`, long: `On the expedition map you have ${numWord(m.points)} more ${w} to spend at the start camp.${onlyExp}` };
      return { short: `+${m.points} ${w} per rank`, long: `On the expedition map you have ${numWord(m.points)} more ${w} to spend at the start camp for each rank.${onlyExp}` }; }
    case 'alchemist': return { short: `Vendors sell ${plurName(2, NM.greater)}`, long: `Every vendor also sells ${plurName(2, NM.greater)}: each restores ${pct1(D.greaterHeal)} of your maximum health.` };
    case 'cache': {
      const u = D.uniques.rare;
      return { short: `${u.length} unique rares join elite and treasure loot`, long: 'One unique rare item for each zone can drop from elites, rares and treasure chests there.', more: u.map((x) => `${x.name} (${x.zoneName})`) };
    }
    case 'relics': {
      const u = D.uniques.epic;
      return { short: `${u.length} unique epics join dungeon boss loot`, long: 'One unique epic item for each dungeon can drop from its boss.', more: u.map((x) => `${x.name} (${x.dungeon || x.zoneName})`) };
    }
    case 'stormhawk': { const pet = d.pets[m.pet]; return { short: `Hunters may take the ${pet ? pet.name : humanize(m.pet)}`, long: `${pet ? pet.name : humanize(m.pet)} can be chosen as the Hunter's companion.${pet && pet.text ? ` ${pet.text}` : ''}` }; }
    case 'second_breath': return { short: `${cap1(numWord(m.charges))} resurrection each run, not in the final fight`, long: `Each run you hold ${numWord(m.charges)} more ${plural(m.charges, 'resurrection')}: a death on the journey returns you to the fight. It does not work against ${NM.boss}.` };
    // R5-2b B (draft): the demo hall's play-changing entries (the bridge's D.hallDemo)
    case 'hushbell': case 'lesson': case 'bearing': if (D.hallDemo) return hallDemoEffect(m, D.hallDemo); return { short: humanize(m.kind), long: '' };
    case 'oaths': return { short: 'Swear Oaths at creation for more Echoes', long: `At character creation you may swear Oaths: each makes the run harder and adds ${pct1(N.oathEcho)} to the Echoes it earns.`, more: D.oathIds.map((o) => `${D.oaths[o].name}: ${oathEffect(D.oaths[o], D).short}`) };
    default:
      if (sp) return { short: `The ${cls(sp.cls)} trainer teaches ${sp.name}`, long: `${sp.name} can be learned from the ${cls(sp.cls)} trainer from level ${lvLearn(sp.lvl)}.${sp.text ? ` ${sp.text}` : ''}` };
      return { short: humanize(m.kind), long: '' };
  }
}
const cap1 = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
/**
 * D169 (draft): a technique that is a passive on a spell (C.KEEN_RICOCHET: spell, targets, frac, lvl) in words, for the hall
 * card (metaEffect) and the next run's line (nextRunLines): "Keen Shot also hits up to two other enemies for 30 %".
 */
export function passiveEffect(x, d) {
  const sp = d.spells[x.spell]; const name = sp ? sp.name : humanize(x.spell);
  const who = sp ? cls(sp.cls) : '';
  const short = `${name} also hits up to ${numWord(x.targets)} other ${plural(x.targets, 'enemy', 'enemies')} for ${pct(x.frac)}`;
  return { short, long: `A passive${who ? ` for the ${who}` : ''}: from ${legacyShown() ? 'hero ' : ''}level ${lvLearn(x.lvl)}, every ${name} also hits up to ${numWord(x.targets)} other ${plural(x.targets, 'enemy', 'enemies')} for ${pct(x.frac)} of its damage. No spell to learn, no bar slot.` };
}
/**
 * A stat entry whose ranks differ (hall v3d, D167: META_HERO Vigor [0.03, 0.01], Edge [0.02, 0.01]) in words: short "+3 %
 * max health, then +1 %"; long "Every hero starts with 3 % more maximum health with rank I and 1 % more with rank II (4 % in
 * all)." Numbers from the list only.
 */
const RANK_NAMES = ['I', 'II', 'III', 'IV'];
function byRank(v, stat, lead, more, tail = '') {
  if (v.length === 1) return { short: `+${pct1(v[0])} ${stat}`, long: `${lead} ${pct1(v[0])} ${more}${tail}.` }; // L3: one rank (the demo hall)
  const total = v.reduce((a, b) => a + b, 0);
  const parts = v.map((x, i) => `${pct1(x)}${i === 0 ? ` ${more}` : ' more'} with rank ${RANK_NAMES[i]}`);
  return {
    short: `+${pct1(v[0])} ${stat}${v.slice(1).map((x) => `, then +${pct1(x)}`).join('')}`,
    long: `${lead} ${parts.join(' and ')} (${pct1(total)} in all)${tail}.`,
  };
}

/** A requirement of an unlock in words (R.C.META req: an unlock id or a profile flag); short: for the card. */
export function metaReqText(req, D, short = false) {
  if (req === 'flag:reachedBoss') return short ? `${D.names.boss} reached once` : `Reach ${D.names.boss} once`;
  if (req === 'flag:bossKill') return short ? `a victory over ${D.names.boss}` : `Defeat ${D.names.boss} once`;
  const e = D.entries[req];
  return e ? (short ? e.name : `Own ${e.name}`) : humanize(req);
}

/** An Oath (rules 11.5, R.C.OATH) in words: { short, long }. Numbers from D.num. */
export function oathEffect(o, D) {
  switch (o.id) {
    // D150 naming rule: no "par" or "Ascendancy" in player text
    case 'haste': return { short: `${D.names.boss} strengthens ${tolls(D.num.oathHaste)} sooner`, long: `${D.names.boss} grows stronger from ${tolls(D.num.oathHaste)} fewer tolls, and the swift-victory bonus asks for a faster run.` };
    case 'frailty': return { short: 'No resurrections', long: `Nothing brings you back: no ${D.names.boon}, no Second Breath, no ${D.names.ember}. One death ends the run.` };
    case 'thrift': return { short: `Vendor prices ×${D.num.oathThrift}`, long: `Everything vendors sell costs ×${D.num.oathThrift}: potions, gear and Embers.` };
    default: return { short: '', long: '' };
  }
}

/**
 * The next run in lines, from the engine's run modifiers (n: the bridge's dry START_RUN, state.meta) and data.meta.
 * Each line: { id: the unlock it comes from, text }. Empty when no unlock applies.
 */
export function nextRunLines(n, D, d) {
  if (!n || !n.meta) return [];
  const m = n.meta; const out = [];
  const add = (id, text) => out.push({ id, text });
  if (m.hpPct) add('vigor', `+${pct1(m.hpPct)} max health`);
  if (m.powerPct) add('edge', `+${pct1(m.powerPct)} Power`);
  if (m.crit) add('keen', `+${pct1(m.crit)} critical strike`);
  if (m.xpPct) add('quick_study', `+${pct1(m.xpPct)} experience`);
  if (m.goldPct) add('prospector', `+${pct1(m.goldPct)} gold`);
  if (m.talentPoints) add('talent_pt', `+${m.talentPoints} talent ${plural(m.talentPoints, 'point')} at level ${lv(D.num.maxLevel)}`);
  if (m.satchel) add('satchel', `${n.potions} ${plurName(n.potions, D.names.potion)} in your bags`);
  if (m.heirloom && n.weapon) add('heirloom_blade', `${n.weapon.name}: ${n.weapon.rarity} weapon, item level ${lv(n.weapon.ilvl)}`);
  if (m.bagSlots) add('pockets', `+${m.bagSlots} bag slots (${n.bagSlots} in all)`);
  if (m.ledger) add('ledger', 'First lesson at each trainer visit free');
  // expedition.md 8.2 (M2b v11): n.exp when the next run starts on the expedition map with the start camp
  const x = n.exp;
  if (m.scout) add('scout', x ? `Pathfinder: place types within ${x.typeRadius} steps` : 'Rare elites, traps and Embers on the map');
  if (m.swiftBoots) add('swift_boots', x ? `Homeward Bell: ${x.bell} ${plural(x.bell, 'charge')}` : `Travel on ${numWord(D.entries.swift_boots.levels)} ${plural(D.entries.swift_boots.levels, 'level')} earlier`);
  if (x && x.unlocks.cartographer) add('cartographer', `${D.names.charts} owned`);
  if (x && x.unlocks.old_hand) add('old_hand', `${D.names.tracker} owned`);
  if (x && x.unlocks.quartermaster) add('quartermaster', `${x.points} ${econShown() ? 'camp' : 'preparation'} points (+${x.points - D.num.prepPoints})`);
  if (m.alchemist) add('alchemist', `${plurName(2, D.names.greater)} at vendors`);
  if (m.cache) add('cache', 'Unique rares in elite and treasure loot');
  if (m.relics) add('relics', 'Unique epics in dungeon boss loot');
  // D169 (draft): Lost Technique I (Hunter) as Keen Shot's passive (the run's meta.keenRicochet; its entry's `passive`)
  if (m.keenRicochet && D.entries.sp_h1 && D.entries.sp_h1.passive) add('sp_h1', passiveEffect(D.entries.sp_h1.passive, d).short);
  for (const id of m.spells || []) {
    const e = Object.values(D.entries).find((x) => x.spell === id); const sp = d.spells[id];
    add(e ? e.id : id, `${sp ? sp.name : humanize(id)} at the trainer${sp ? ` (level ${lvLearn(sp.lvl)})` : ''}`);
  }
  if (m.stormhawk && n.classId === 'hunter') add('stormhawk', `${(d.pets.stormhawk || {}).name || 'Stormhawk'} can join you`);
  if (m.resCharges) add('second_breath', n.oaths.includes('frailty') ? 'Second Breath held, but your Oath of Frailty forbids it' : `Second Breath: ${numWord(m.resCharges)} ${plural(m.resCharges, 'resurrection')} (not in the final fight)`);
  if (n.oaths.length) add('oaths', `${n.oaths.map((o) => (D.oaths[o] ? D.oaths[o].name.replace(/^Oath of /, '') : humanize(o))).join(', ')} sworn: Echoes ×${Math.round(n.oathMult * 100) / 100}`);
  return out;
}

/**
 * Linked (rules 10.2) in words, from the rules table (engine constants): 'banner' when phase 2 begins, 'log' when
 * the Shards link, 'tip' for the boss frame. An engine without LINK_DR_PER_SHARD has the older all-or-nothing rule.
 */
export function linkedText(r, form) {
  const per = r.linkPerShard;
  const aoe = r.shardAoeTaken ? ` Your AoE spells deal +${pct(r.shardAoeTaken)} damage to Shards.` : '';
  if (per == null) {
    if (form === 'banner') return `Shards of dead light tear free. While any Shard lives, Oruvath takes ${pct(r.linkCap)} less damage.`;
    if (form === 'log') return `The Shards link to Oruvath: it takes ${pct(r.linkCap)} less damage.`;
    return `While any Dimming Shard lives, Oruvath takes ${pct(r.linkCap)} less damage.`;
  }
  if (form === 'banner') return `Shards of dead light tear free. Each living Shard shields Oruvath: −${pct(per)} damage taken.${aoe}`;
  if (form === 'log') return `The Shards link to Oruvath: −${pct(per)} damage taken per living Shard, at most −${pct(r.linkCap)}.`;
  return `Each living Dimming Shard shields Oruvath: −${pct(per)} damage taken per Shard, at most −${pct(r.linkCap)}. Every Shard killed weakens the link.${aoe}`;
}

/**
 * Blind round 2 (casual re-run s0279: level 8 with two new spells and two ranks never trained, nothing said so): what waits
 * at the trainer, from R.trainerView ({ learn, train }) and the spells' names, in one short line, or null with nothing
 * waiting. New spells first ("New at the trainer: Shadowstep Strike, Gouge"), else the ranks ("2 spells can rank up at
 * the trainer"). Draft wording.
 */
export function trainerWaiting(t, name = (id) => id) {
  if (!t) return null;
  const learn = t.learn || []; const train = t.train || [];
  if (learn.length) return `New at the trainer: ${learn.map((x) => name(x.id)).join(', ')}`;
  if (train.length) return `${train.length} ${plural(train.length, 'spell')} can rank up at the trainer`;
  return null;
}
/** The hub Trainer card's line while lessons wait (blind round 2): "2 new spells, 1 rank" (draft). */
export function trainerWaitingShort(t) {
  if (!t) return null;
  const a = (t.learn || []).length; const b = (t.train || []).length;
  const parts = [a ? `${a} new ${plural(a, 'spell')}` : null, b ? `${b} ${plural(b, 'rank')}` : null].filter(Boolean);
  return parts.length ? `Waiting: ${parts.join(', ')}` : null;
}

/**
 * Newcomer check 2026-11-15 (docs/feedback/2026-11-15-blind-newcomer.md; draft wording): the UI's own first-time hints,
 * shown once each on the coach line (onboarding.js UI_HINT_IDS). {placeholders} are filled from the view; {key_pass} is
 * the X key chip. U01: once the Roads are open, how far the nearest one is (its hops, and the tolls to walk there and take
 * it). U02: the first time a toll label turns red, the cheaper way through a place. NEAREST_ROAD_TAIL is U01's numbers
 * added to the guided run's own "Take a Road" line (G12.road), so the two are one line.
 */
export const UI_HINTS = {
  U01: 'Nearest Road: {hops}, {tolls}.',
  U02: 'Pass through a place for {passTolls} {key_pass}.',
  // R6-4 (design 4.2 steps 5 and 9, draft): the first fight's one term (your spells) and the hours, when they first show
  U03: 'Press {key_spell1} to cast your first spell.',
  U04: 'Each step takes time: the hourglass shows how many hours.',
};
export const NEAREST_ROAD_TAIL = 'Nearest: {hops}, {tolls}.';
/** "2 hops", "1 hop". */
export const hopsText = (n) => `${n} ${n === 1 ? 'step' : 'steps'}`;
/**
 * The nearest open Road from the player's node on an expedition map (pure; mapView): { id, hops, tolls }, or null when the
 * player stands on a Road or none can be reached. Hops count the fewest steps along the paths, through nodes that are not
 * Dimmed or barred where such a way exists; tolls are what walking there costs (each step passes through: mapView
 * walkTime) plus the Road itself (travelTime).
 */
export function nearestRoad(mv) {
  if (!mv || !mv.nodes || !mv.edges || mv.pos == null) return null;
  const me = mv.nodes[mv.pos]; if (!me || me.road) return null;
  const open = new Set((mv.roads || []).filter((id) => mv.nodes[id] && !mv.nodes[id].closed));
  if (!open.size) return null;
  const nb = mv.nodes.map(() => []); for (const [a, b] of mv.edges) { nb[a].push(b); nb[b].push(a); }
  const walk = (avoid) => {
    const d = mv.nodes.map(() => Infinity); d[mv.pos] = 0; const q = [mv.pos];
    while (q.length) {
      const x = q.shift();
      if (open.has(x)) return { id: x, hops: d[x] };
      for (const y of nb[x]) if (d[y] === Infinity && (open.has(y) || !avoid(mv.nodes[y]))) { d[y] = d[x] + 1; q.push(y); }
    }
    return null;
  };
  const r = walk((n) => n.dimmed || n.barred) || walk((n) => n.barred);
  return r ? { ...r, tolls: r.hops * (mv.walkTime || 0) + (mv.travelTime || 0) } : null;
}

// ------------------------------------------------------------------ the way out of a zone (demo blind round 1 C, draft)
/**
 * Demo blind round 1 C (2026-11-26; docs/feedback/2026-11-26-blind-demo-skipper.md items 5-7, 22, -newcomer.md s0248,
 * s0303): every line here is a draft until the owner approves it. The Roads' signs name the goal ("Next zone »", as zone 2's
 * "End of the demo »" in the demo); the Bell's button says where it takes you and what its number is; the Bell's and the
 * Road's tooltips differ; a ring that ends in a Dimming fight says so before the click. The Bell keeps its name (lore canon,
 * docs/lore/style.md); a rename is proposed in docs/handoffs/ui-2026-11-26b.md.
 * `to`: 'next' (a zone follows), 'camp' (the Camp follows; name in `camp`), 'demo' (the demo ends).
 */
export const EXIT_WORDS = {
  nextZone: 'Next zone',
  demoEnd: 'end of the demo',
  bellLabel: 'Ring the Bell: {where} ({n} left)',
  bellWhereNext: 'next zone',
  bellTitle: 'Homeward Bell',
  bellLine: 'Rings you on to the next zone, the hub of {zone}, from anywhere on this map. No way back.',
  bellLineCamp: 'Rings you on to {zone}, from anywhere on this map. No way back.',
  bellCharges: 'The number on the button: {n} {charges} left this run. A Road needs none.',
  roadTitle: 'Take the Road',
  roadLine: 'You stand on a Road: walk on to {zone}.',
  roadFree: 'Uses no Bell charge.',
  fightNear: 'A fight comes first: the Dimming reaches you while the Bell rings.',
  fightIn: 'A fight comes first: you stand in the Dimming.',
  // R5-1 item 8 (draft; blind round 5 newcomer and returning: three ways to leave a zone, no word on how they differ): one
  // line each on how it differs; the Road button and a rim exit's sign are the same Road, said plainly
  bellDiff: 'How it differs: the Bell works from any place on this map; a Road only from a rim exit.',
  roadDiff: 'Same as clicking this rim exit\'s sign: you stand on it. Free, no Bell charge.',
  signDiff: 'A rim exit is a Road: walk onto it, then Take the Road (or click this sign). Free; the Bell works from anywhere for a charge.',
  sameDemo: 'Here the Bell and a Road do the same: both end this run. The Bell works from any place; a Road only from a rim exit.',
  // R5-2b C (draft): with the finale open (two fights won in the demo's last zone) both lead to its boss first
  sameFinale: 'Here the Bell and a Road do the same: both lead to {boss} on the causeway out. Beat him to finish the demo. The Bell works from any place; a Road only from a rim exit.',
};
const fillW = (s, vars) => s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? String(vars[k]) : m));
/** The Bell's button: "Ring the Bell: next zone (1 left)" ("...: end of the demo (1 left)", "...: Camp of ... (1 left)"). */
export function bellLabel(n, to, name = '') {
  const where = to === 'demo' ? EXIT_WORDS.demoEnd : to === 'camp' ? name : EXIT_WORDS.bellWhereNext;
  return fillW(EXIT_WORDS.bellLabel, { where, n });
}
/** The Bell's tooltip line on where it takes you ('' in the demo's last zone, whose leave line says it). */
export function bellLine(to, zone) {
  if (to === 'demo') return '';
  return fillW(to === 'camp' ? EXIT_WORDS.bellLineCamp : EXIT_WORDS.bellLine, { zone });
}
/** What the Bell's "(1)" means. */
export const bellCharges = (n) => fillW(EXIT_WORDS.bellCharges, { n, charges: plural(n, 'charge') });
/** The Road's tooltip line ('' in the demo's last zone). */
export const roadLine = (to, zone) => (to === 'demo' ? '' : fillW(EXIT_WORDS.roadLine, { zone }));
/** A Road's sign: "Next zone", the Camp's name, or the demo's sign. */
export function roadSignWord(to, name, demoSign) {
  return to === 'demo' ? demoSign : to === 'camp' ? name : EXIT_WORDS.nextZone;
}
/**
 * The line of a ring (or any leave) whose heat preview ends in a Dimmed encounter (heatPreview `dimFight`, or a cost part
 * `dimFight`): '' when no fight comes first. inDim: the player stands on a Dimmed node.
 */
export function leaveFightLine(p, inDim = false) {
  const fight = !!(p && (p.dimFight || (p.parts || []).some((x) => x.why === 'dimFight')));
  return fight ? (inDim ? EXIT_WORDS.fightIn : EXIT_WORDS.fightNear) : '';
}

/**
 * Demo blind round 2 R2-4 (returning player item 1: the Bell rung in the Dimming went from the map to "has fallen" with no
 * enemy, fight or threat shown; draft wording): the Bell's confirm names the fight that comes first and its threat. f: the
 * bridge's bellFight() ({ level, hero, enemies: [{ name, level }] }), lv: the level as shown. Threat by the level gap and
 * the count, one rule for every Bell fight (demo blind round 3 R3-5: two level 5 enemies were 'High' at hero 3 and 'Deadly' at hero 2):
 * Deadly (3 or more levels above you, or 2 or more levels above you with two or more enemies), High (above you, or three or more
 * enemies), Even, Low (2 or more below).
 * Returns { threat ('deadly' | 'high' | 'even' | 'low'), word, text } or null.
 */
export function bellFightInfo(f, lv = (x) => x) {
  if (!f || !f.enemies || !f.enemies.length) return null;
  const n = f.enemies.length; const gap = lv(f.level) - lv(f.hero);
  const threat = gap >= 3 || (gap >= 2 && n >= 2) ? 'deadly' : gap >= 1 || n >= 3 ? 'high' : gap >= -1 ? 'even' : 'low';
  const word = { deadly: 'Deadly', high: 'High', even: 'Even', low: 'Low' }[threat];
  const names = [...new Set(f.enemies.map((e) => e.name))].join(', ');
  const rel = gap > 0 ? `${gap} ${plural(gap, 'level')} above you` : gap < 0 ? `${-gap} ${plural(-gap, 'level')} below you` : 'your level';
  return { threat, word, text: `First a fight in the Dimming: ${n} ${plural(n, 'enemy', 'enemies')} at level ${lv(f.level)}, ${rel} (${names}).` };
}
/** Demo blind round 3 R3-5 (draft): a held contract whose places the Dimming has swallowed (contractView `lost`): its status, tracker line and notice. */
export const LOST_TO_DIMMING = 'Lost to the Dimming';
/** R3-5 (draft): the tracker's and tooltip's line for it. */
export const LOST_TO_DIMMING_LINE = 'The Dimming swallowed the places this contract needed. It pays nothing now.';
/** R6-1 item 8 (draft): the tracker warns this many tolls or fewer before a held contract is lost to the Dimming (contractView lostIn). */
export const CONTRACT_WARN_TOLLS = 3;
export const lostSoonLine = (n) => (n <= 0 ? 'Lost to the Dimming after your next step' : `Lost to the Dimming in ${n} ${n === 1 ? 'toll' : 'tolls'}`);
/** R2-4 (draft): the Bell's fight in the Dimming plays at normal speed and without autoplay; said in its confirm and log. */
export const BELL_FIGHT_PAUSE = 'Autoplay and fast speed pause for this fight.';
export const BELL_FIGHT_LOG = 'A fight in the Dimming before the Bell takes you: autoplay and fast speed pause for it.';
/**
 * Demo blind round 4 R4-2 items 1 and 3 (draft): the in-fight banner while autoplay waits for the player (app.js noteAutoHold):
 * a Deathblow about to land, a dungeon boss, or the Bell's fight in the Dimming (autoplay off for it, R2-4). The button
 * gives the fight back to autoplay; a potion autoplay drinks is said in a toast.
 */
export const AUTO_HOLD = {
  deathblow: "Autoplay paused: {enemy}'s Deathblow lands in round {round}. Your move. Autoplay goes on once it is over.",
  boss: 'Autoplay paused for {boss}, the dungeon boss: you play this fight at 1×. Autoplay goes on after it.',
  // R5-2b C (draft): the demo's finale is played at 1× as a dungeon boss is (D183)
  finale: 'Autoplay paused for {boss}, the last fight of the demo: you play it at 1×. Autoplay goes on after it.',
  bell: 'Autoplay is off for this fight in the Dimming, at 1×. Both come back once you win it.',
  button: 'Let autoplay play',
  // R5-2c E1 (design-2026-12-02-r5.md 6, D195, draft): the walking mode stops and hands over, one line each
  walkSpecial: 'Autoplay stopped: {what} is next. Your move; Autoplay goes on after it.',
  walkDim: 'Autoplay stopped: the next place is in the Dimming. Your move.',
  // R6-1 item 2 (draft): a place the danger cue marks hard or far above the hero
  walkHard: 'Autoplay stopped: you are under-levelled for {what}{levels}.{tries} Your move: go elsewhere, or go in yourself.',
  walkHp: 'Autoplay stopped: your health is under {pct} %. Your move.',
  walkReward: 'Autoplay stopped: two of these rewards are upgrades. Your pick.',
  walkEnd: 'Autoplay stopped: the next step ends this demo run. Your move.',
  // R7-7 (docs/handoffs/design-2026-12-12-r7.md 5, D209, draft): the demo's decisions and its one Dimming stop a zone
  walkTalent: 'Autoplay stopped: you have a talent point. Your pick.',
  walkDimCost: 'Autoplay stopped: the next place is in the Dimming ({cost}). Your move.',
  // the finale's first Deathblow is the player's: the line, then the key line (finaleDbPre, the key, finaleDbKey)
  finaleDb: "Autoplay paused: {short}'s Deathblow is yours.",
  finaleDbPre: 'Stop it with ',
  finaleDbKey: '{name}, or take it. Autoplay can play on after it.',
  finaleDbNone: 'Nothing ready stops it now: take it. Autoplay can play on after it.',
  resumed: 'Autoplay goes on.',
  potion: 'Autoplay used {item}: +{n} health',
  used: 'Autoplay used {item}',
};
/** An AUTO_HOLD line with its {x} filled. */
export const autoHoldLine = (id, vars = {}) => AUTO_HOLD[id].replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m));
/**
 * R7-1 item 1 (blind round 7 skipper: Space went on at a reward card, not at a map stop; 9 s idle; draft): a walking stop goes on
 * with Space or Enter, and its banner says so after its line: "[Space] or [Enter] lets autoplay play". At the reward stop the keys
 * take the default pick (the biggest upgrade), as its button does. Lead (R7-1 review): an in-fight hold (a Deathblow, a dungeon
 * boss, the finale) is the player's moment: no key gives it back; its line says to play it or press the button. The log is unchanged.
 */
export const HOLD_KEYS = { keys: ['Space', 'Enter'], play: 'lets autoplay play', walkReward: 'takes the biggest upgrade', fight: 'Play it yourself, or press "Let autoplay play".',
  // R7-7 (draft): the talent stop also names the talent window's key
  walkTalent: 'lets autoplay play; the point waits. N opens your talents.' };
/** The banner's key line of a hold kind: { keys, text } (keys empty in a fight), or null (the Bell's fight: autoplay is off). */
export const holdKeyLine = (kind) => (kind === 'bell' ? null : String(kind).startsWith('walk') ? { keys: HOLD_KEYS.keys, text: kind === 'walkReward' ? HOLD_KEYS.walkReward : kind === 'walkTalent' ? HOLD_KEYS.walkTalent : HOLD_KEYS.play } : { keys: [], text: HOLD_KEYS.fight });

/**
 * Danger cue on map nodes (ui-2026-11-28, draft): the tooltip's one line for a fight autoplay is likely to lose at the hero's
 * level. h: the bridge's estimate { hard, lost, tries } (src/ui/danger-cue.js: autoplay played the node on copies of the run).
 */
export function hardLine(h) {
  return `Hard fight for your level. Autoplay lost ${h.lost} of ${h.tries} tries here.`;
}

// ------------------------------------------------------------------ R7-3: the saved run, the title and the welcome (draft)
// docs/handoffs/engine-2026-12-11-r7-3.md; docs/review/demo-text-review.md rows R7-3.1 to R7-3.12. Every line is a draft for
// the owner. The run in progress is saved as it is played (src/ui/run-save.js); the title offers it first.
export const RESUME_TEXT = {
  saved: 'Your run is saved.',
  newRun: 'New run',
  // a Legacy run (the demo): starting over ends the saved run as Abandon run does, as a death where the hero stands
  askAbandon: 'Start a new run? Your saved run ends here, as a death: your hero keeps its level and experience. Click again to start.',
  // a run without Legacy (the full game's level 1-60 game; D207 follow-up: Abandon run there too): a death, its Echoes paid
  askEchoes: 'Start a new run? Your saved run ends here, as a death: its Echoes are paid. Click again to start.',
  confirm: 'New run: click again',
  ended: 'Your saved run has ended. Your hero keeps its level and experience.',
  endedEchoes: 'Your saved run has ended. Its Echoes are paid.',
  old: 'Your saved run was made by an older version of the game and cannot be continued. It has been cleared.',
  bad: 'Your saved run could not be read and has been cleared.',
  cannotSave: 'Your run cannot be saved: this browser\'s storage is full or blocked.',
  quit: 'Save and quit to title',
  quitNote: 'Your run is saved. Continue it from the title.',
  welcome: 'Welcome back',
  startCamp: 'the start camp',
  // the hero's place on the title and on the welcome when the hero has no name of its own: "your Hunter"
  yourClass: 'your {class}',
};
/**
 * The saved run on the title and on the welcome: "Rowan, Greywater Fens, level 3" (no zone: a new run's welcome). card: the
 * bridge's view of the run ({ name (null: no name of its own), className, zone (null at the start camp), level }).
 */
export function runPlace(card, withZone = true) {
  const who = card.name || RESUME_TEXT.yourClass.replace('{class}', card.className);
  const where = withZone ? card.zone || RESUME_TEXT.startCamp : null;
  return [who, where, `level ${card.level}`].filter(Boolean).join(', ');
}
/** The title's first choice: "Continue: Rowan, Greywater Fens, level 3". */
export const continueLabel = (card) => `Continue: ${runPlace(card)}`;

// ------------------------------------------------------------------ R7 phase 1 (draft): the upgrade line, the walking stops
// docs/handoffs/design-2026-12-12-r7.md 3.3 (R7-5c) and 5 (R7-7), D209; text rows R7-P1.* in docs/review/demo-text-review.md.
/**
 * R7-5c (draft; blind round 7 newcomer: "+1 Intellect" with "+0.1 score"): what a gear piece does for the hero in the hero's own
 * numbers, from the bridge's upgradeDelta (R.upgradeDelta d): "+4 % damage, +12 health", "-2 % damage". Damage in whole per
 * cent (one decimal under 1 %), health in whole points; a part that rounds to nothing is left out; '' when neither changes.
 */
/** R7-5d (design-2026-12-12-r7.md 3.4, draft): the reward autoplay took for the player: "Took Fenreed Gloves: +3 % damage." */
export const tookLine = (name, words) => `Took ${name}${words ? `: ${words}` : ''}.`;
export function deltaWords(d) {
  if (!d) return '';
  const parts = [];
  const pc = (d.dmg || 0) * 100;
  const pr = Math.abs(pc) >= 0.95 ? Math.round(pc) : Math.round(pc * 10) / 10;
  if (pr !== 0) parts.push(`${pr > 0 ? '+' : ''}${pr} % damage`);
  if (d.hp) parts.push(`${d.hp > 0 ? '+' : ''}${fmtN(d.hp)} health`);
  return parts.join(', ');
}
/**
 * R7-5c (draft): a change in neither damage nor health (Armor or Spirit only) is said by the stat that changed most: "+12 Armor",
 * "-3 Armor". it, eq: view items (eq null: an empty slot); '' when no such stat changed.
 */
export function otherStatWords(it, eq) {
  const a = (it && it.stats) || {}; const b = (eq && eq.stats) || {};
  const rows = [['armor', 'Armor'], ['spi', 'Spirit']].map(([k, name]) => [name, (a[k] || 0) - (b[k] || 0)]).filter(([, dv]) => dv !== 0).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]));
  return rows.length ? `${rows[0][1] > 0 ? '+' : ''}${fmtN(rows[0][1])} ${rows[0][0]}` : '';
}
/**
 * R7-5c (docs/handoffs/design-2026-12-12-r7.md 3.3, draft): the reward card's upgrade line in a demo run, { cls, text }:
 * "▲ +4 % damage, +12 health", "▲ Empty slot: +4 % damage", "▼ -2 % damage, -5 health"; another class's main stat stays
 * "Not an upgrade". U: the bridge's upgrade() (the arrow: the item score ranks); d: its upgradeDelta (null: the score line).
 */
export function upgradeCardLine(U, d, it, eq) {
  if (!U || U.off || !d) return null;
  const words = deltaWords(d) || otherStatWords(it, eq);
  if (U.up) return { cls: 'good', text: U.empty ? `▲ Empty slot${words ? `: ${words}` : ''}` : `▲ ${words || 'Upgrade'}` };
  return words ? { cls: 'bad', text: `▼ ${words}` } : { cls: 'muted', text: 'Not an upgrade' };
}
