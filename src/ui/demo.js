// The demo's player-facing lines and its demo-end block (docs/specs/demo.md 1.3, 1.4, 2.4, 3.1, 3.2, 4.3; D171). Every
// line here is a draft for D.5 (the owner approves every line); the Content Designer may move them to content. Zone, class,
// camp and boss names come from the bridge (ctx.data.demo, the view), never typed here. Presentation only.
import { h, fmtNum } from './util.js';
import { numWord, plural, contractTitle } from './ui-text.js';

/** The demo's lines (draft). `{x}` placeholders are filled by fill(). */
export const DEMO_TEXT = {
  heading: 'End of the demo',
  // R7-7 (docs/handoffs/design-2026-12-12-r7.md 5.4, D209, draft): a run that ends at the cut before the hero's last demo level
  // is a zone cleared, not the demo's end ("End of the demo" is kept for the hero at the cap); then what the next run brings
  cleared: '{last} cleared',
  goesOn: 'The demo goes on. Next: level {level} brings {what}.',
  madeIt: 'You made it through {zones}.',
  runs: 'Runs so far: {n}',
  hero: '{who}, level {level}',
  hall: 'Legacy hall: {owned} of {total} unlocks owned',
  capReached: '{who} has reached level {cap}, the demo\'s highest.',
  fullGame: 'The full game goes on past {last}: {more} more zones and a final boss.',
  nextRun: 'Next run',
  hallButton: 'Legacy hall',
  leaveLine: 'Leaving {last} ends this demo run. You keep your levels and Legacy points.',
  roadSign: 'End of the demo',
  cannotSave: 'This browser window cannot save your progress.',
  startOver: 'Start over',
  startOverNote: 'Deletes your heroes and Legacy unlocks and starts the demo from the beginning.',
  startOverAsk: 'Start over? Your heroes and Legacy unlocks are deleted.',
  startOverConfirm: 'Start over: click again',
  capLevel: 'Level {cap}: the demo\'s highest',
  hallAllOwned: 'You own every unlock in the demo.',
  heroIntro: 'Your hero keeps its level from run to run, up to level {cap} in the demo.',
  // R7-6b (docs/handoffs/design-2026-12-12-r7.md 4.2, D209, draft): why the run end's "Next in the hall" names its entry ({name}:
  // the entry's name from the hall), the hall's mark on that card, and the first nudge's line when it is not Packed Satchel
  whyDeathblow: 'A Deathblow hit you this run. {name} stops one in every zone.',
  whyLowHp: 'Your health fell under half in a fight. {name} stops one Deathblow in every zone.',
  whyFell: 'Your hero fell this run. {name} stops one Deathblow in every zone.',
  whyStopped: 'You stopped {n} wind-ups. {name} makes your answer hit harder.',
  whyPotion: 'You drank {n} {potions} this run. {name} starts every run with {k}.',
  whyRescue: 'You were rescued this run. {name} starts every run with {k} potions.',
  whyDeath: 'Your hero fell this run. {name} starts every run with {k} potions.',
  whyStyle: 'A new way to open your fights: {name} lets you pick a Bearing at every start camp.',
  suggested: 'Suggested',
  suggestedTip: 'Suggested by your last run.',
  firstUnlock: 'Your first unlock is ready: {name}.',
  // R7-2 item 8 (draft): zone 1's goal under its levels, as zone 2's chip (zoneGoalChip)
  goalQuests: 'Zone goal: {need} quests here ({done} of {need} done), then a Road to {next}.',
  goalDone: 'Zone goal done: take a Road to {next}.',
  goalQuestsGate: 'Zone goal: {need} quests here ({done} of {need} done), and {elite}.',
  goalGate: 'Zone goal: {elite} opens the way on.',
  // MD D.5 (draft): demo variants of full-game lines that name what the demo never reaches. Wired (L1): heat.js reads
  // furnaceLine in the demo for the meter's tooltip and the hub intro; the tutorial's G5, H16 and H17 read TUTORIAL.demo.
  // D186 (R5-1 item 1, draft): the demo shows no Furnace, so the line says only what the clock is (as G5 and H16 in the demo)
  furnaceLine: 'Every move takes time, and the Dimming spreads as the hours pass.', // R6-4 (draft): the demo counts hours
  // demo.md 1.2a (R2-1, draft): the demo's end needs C.DEMO_END_WINS fights won in its last zone; before that, leaving ends
  // the run early. The zone 2 Bell reads (and looks) unlike zone 1's.
  bellDone: 'End the demo run',
  bellEarly: 'End this run early',
  askDone: 'End the demo run?',
  askEarly: 'End this run early?',
  progress: 'Demo end: {wins} of {need} fights won here',
  progressDone: 'Demo end reached: leave by a Road or the Bell',
  // demo blind round 3 R3-5 (draft): no Bell charge left, so the chip names the way out: the nearest Road, marked on the map
  // R4-4 (draft): the route to that Road is drawn on the map, a gold path
  progressDoneRoad: 'Demo end reached: follow the gold path to the nearest Road ({n} {steps} away).',
  progressDoneHere: 'Demo end reached: take the Road you stand on.',
  earlyLine: 'Leaving now ends this run early. Win {more} more {fights} in {last} to finish the demo; an early leave earns nothing for {last}.',
  leftHeading: '{who} left {last} early',
  leftLine: 'The demo ends after {need} fights won in {last}. This run won {wins} there.',
  // R5-2c (draft): with the finale on (summary demoLeft.finale)
  leftFinale: 'The demo ends when you win {open} fights in {last}, then beat {boss}. This run won {wins} there.',
  // R4-4 (draft): a contract of this zone still open when the demo end is reached; leaving now pays nothing for it
  openContracts: 'Still open: {list}. Leaving earns nothing for {them}.',
  welcomeWaits: 'Your welcome bonus waits for a run that is not left early.',
  // demo.md 3.5 (R4-2 item 4, draft): in the demo a level-up teaches its new spells at once (no trainer visit)
  levelNewSpell: 'New spell learned: {spell}.',
  // R5-2b C (docs/handoffs/design-2026-12-02-r5.md 4 and 12, draft; text review R5-2.14-19): the zone 2 finale. {boss} is the
  // finale boss's name from the engine's view, {short} its first word, {last} the zone, {next} the next zone's name (content)
  finaleOpen: '{boss} holds the causeway out. Beat him to finish the demo.',
  // R5-2c (D195 call 7, draft): before the finale opens the chip counts the two wins, then names him
  finaleProgress: 'Demo end: win {need} fights here, then beat {boss} ({wins} of {need} won)',
  finaleEarly: 'Leaving now ends this run early. Win {more} more {fights} in {last}, then beat {boss}, to finish the demo; an early leave earns nothing for {last}.',
  finaleOpenWeir: '{boss} holds the causeway out. Beat him to finish the demo. The Weir is cleared: he is weakened.',
  bellFinale: 'Face {short}',
  askFinale: 'Face {boss}?',
  finaleLeave: 'He holds the causeway out of {last}. Beat him to finish the demo. You can flee and try again.',
  weirLine: "The Weir's sluices are open: the water under the causeway runs low. {short} is weakened.",
  weirTip: "Clearing it weakens the causeway's keeper.",
  roadFinale: 'Taking this Road leads to {boss} first.',
  mudlings: '{short} calls the Mudlings out of the reeds.',
  finaleBanner: 'The last fight of the demo',
  epilogue: 'The causeway lamps burn again. Past them the road climbs to {next}.',
  // R6-5 (design-2026-12-03-r6.md 5.3, draft): each zone 2 Road sign names its road (the sign's head) and where it leads
  signEarly: 'Ends this run early.',
  signWins: 'Win {more} {fights} here to open the causeway.',
  signWinsEnd: 'Win {more} {fights} here to finish the demo.',
  signFinale: '→ {boss}, the last fight',
  signRound: '→ round to the causeway: {short}, the last fight',
  bellFinaleWhere: "Ring the Bell → {short}'s causeway from here",
};

/** A line with its placeholders filled. */
export const fill = (id, vars = {}) => DEMO_TEXT[id].replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : m));
/** "Amberfold Downs and Greywater Fens" (an "and" list of names). */
export const andList = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
/** The demo is on in this page (the demo build, or ?demo=1 in a team build): ctx.data.demo. */
export const demoOn = (ctx) => !!(ctx && ctx.data && ctx.data.demo);
/** Standing in the demo's last zone (its Roads and the Bell end the run): the view's zone index is DEMO_LAST_ZONE or more. */
export const atDemoExit = (v, ctx) => demoOn(ctx) && !!(v && v.zone && !v.zone.camp && v.zone.idx >= ctx.data.demo.lastZone);
/** demo.md 1.2a: the map view's demoExit ({ wins, need, done }) of the demo's last zone, or null. */
export const demoExitOf = (v) => (v && v.zone && v.zone.exp && v.zone.exp.demoExit) || null;
/**
 * R5-2b C (draft): the finale of the map view's demoExit ({ boss, open, opensAt, weir, tries }), or null (the full game, the demo
 * without the finale, another zone).
 */
export const finaleOf = (v) => { const de = demoExitOf(v); return (de && de.finale) || null; };
/** R5-2b C (draft): every way out of the demo's last zone now starts the finale fight (two fights won there, not beaten yet). */
export const finaleOpen = (v, ctx) => atDemoExit(v, ctx) && !!(finaleOf(v) && finaleOf(v).open);
/** "Gulmar" of "Gulmar the Lampdrinker": a name's first part, before " the " (the whole name when it has none). */
export const shortName = (name) => String(name || '').split(' the ')[0];
/** demo.md 1.2a: leaving the demo's last zone now ends the run early (fewer than need fights won there); R5-2b C: not while the finale is open. */
export const demoEarly = (v, ctx) => atDemoExit(v, ctx) && !!demoExitOf(v) && !demoExitOf(v).done && !finaleOpen(v, ctx);
const lastName = (ctx) => ctx.data.demo.zones[ctx.data.demo.lastZone - 1];
/**
 * The zone 2 leave line (demo.md 1.3), with the zone's name from content; demo.md 1.2a: before the demo end is reached,
 * the early line (how many fights are still to win).
 */
export function leaveLine(ctx, v = null) {
  const de = demoExitOf(v);
  // R5-2b C (draft): with the finale open the way out leads to its boss first
  if (de && de.finale && de.finale.open) return fill('finaleLeave', { last: lastName(ctx) });
  if (de && de.finale && !de.finale.open && !de.done) { const more = Math.max(1, de.finale.opensAt - de.wins); return fill('finaleEarly', { more: numWord(more), fights: more === 1 ? 'fight' : 'fights', last: lastName(ctx), boss: de.finale.boss }); } // R5-2c (draft)
  if (de && !de.done) { const more = de.need - de.wins; return fill('earlyLine', { more: numWord(more), fights: more === 1 ? 'fight' : 'fights', last: lastName(ctx) }); }
  return fill('leaveLine', { last: lastName(ctx) });
}
/**
 * R6-5 (design 5.3, draft): the second lines of a Road sign in the demo's last zone, or null elsewhere (the sign then says
 * where the Road leads). Before the finale opens: the run ends early, and how many fights open the way; with the finale open:
 * the causeway's Road (`causeway`) names the boss and the last fight, the others go round to it; once the demo end is reached
 * with no finale: the demo's end.
 */
export function demoSignLines(v, ctx, causeway) {
  if (!atDemoExit(v, ctx)) return null;
  const de = demoExitOf(v); if (!de) return [fill('roadSign')];
  const fin = de.finale;
  if (fin && fin.open) return [causeway ? fill('signFinale', { boss: fin.boss }) : fill('signRound', { short: shortName(fin.boss) })];
  if (!de.done) {
    const more = Math.max(1, (fin ? fin.opensAt : de.need) - de.wins);
    return [DEMO_TEXT.signEarly, fill(fin ? 'signWins' : 'signWinsEnd', { more: String(more), fights: more === 1 ? 'fight' : 'fights' })];
  }
  return [`→ ${DEMO_TEXT.roadSign}`];
}
/** demo.md 1.2a: the zone 2 Bell's button ("End the demo run" / "End this run early"), null outside the demo's last zone. */
export const bellLabelDemo = (v, ctx) => (!atDemoExit(v, ctx) || !demoExitOf(v) ? null
  : finaleOpen(v, ctx) ? fill('bellFinale', { short: shortName(finaleOf(v).boss) }) : DEMO_TEXT[demoExitOf(v).done ? 'bellDone' : 'bellEarly']); // R5-2b C (draft)
/** demo.md 1.2a: the map header's progress chip in the demo's last zone, null elsewhere. */
/**
 * R7-2 item 8 (draft; blind round 7 newcomer: "zone 1 never states a goal; the band under 'Levels 1-2' is empty"): a demo zone
 * before the last states its goal as zone 2's chip does, from the engine's zoneGoalView (the zone's `goal`): its quests (the zone
 * story's STORY_QUESTS), then a Road to the next zone; in the guided zone, while its Roads are closed, its elite (no "Road"
 * before the Roads open, R6-4).
 */
export function zoneGoalChip(v, ctx) {
  const g = v && v.zone && !v.zone.camp ? v.zone.goal : null;
  if (!g || !g.next || !demoOn(ctx) || atDemoExit(v, ctx)) return null;
  const q = g.quests;
  const text = g.gate ? (g.done ? fill('goalGate', { elite: g.gate }) : fill('goalQuestsGate', { need: q.need, done: Math.min(q.done, q.need), elite: g.gate }))
    : g.done ? fill('goalDone', { next: g.next }) : fill('goalQuests', { need: q.need, done: Math.min(q.done, q.need), next: g.next });
  return h('div.demoprog.zgoal' + (g.done && !g.gate ? '.done' : ''), { dataset: { questsDone: String(q.done), questsNeed: String(q.need), ...(g.gate ? { gate: '1' } : {}) } }, text);
}

export function demoProgress(v, ctx) {
  const de = atDemoExit(v, ctx) ? demoExitOf(v) : null;
  if (!de) return null;
  // R5-2b C (draft, text review R5-2.14): with the finale open the chip names its boss (and that the Weir weakened him)
  if (de.finale && de.finale.open) {
    return h('div.demoprog.finale', { dataset: { demoWins: String(de.wins), demoNeed: String(de.need), finale: 'open', ...(de.finale.weir ? { weir: '1' } : {}) } },
      fill(de.finale.weir ? 'finaleOpenWeir' : 'finaleOpen', { boss: de.finale.boss }));
  }
  // R3-5 (draft): after the demo end with no Bell charge left, the way out is a Road: the nearest one is named and marked
  const gate = de.done && !bellLeft(v) ? nearestGate(v) : null;
  const text = !de.done ? (de.finale ? fill('finaleProgress', { wins: Math.min(de.wins, de.finale.opensAt), need: de.finale.opensAt, boss: de.finale.boss }) : fill('progress', { wins: de.wins, need: de.need })) // R5-2c (draft): two wins, then the finale
    : gate ? (gate.hops === 0 ? DEMO_TEXT.progressDoneHere : fill('progressDoneRoad', { n: numWord(gate.hops), steps: gate.hops === 1 ? 'step' : 'steps' })) : DEMO_TEXT.progressDone;
  // R4-4 (draft): the demo end does not strand a contract: the chip names the ones of this zone still open
  const open = de.done ? openContractsHere(v) : [];
  return h('div.demoprog' + (de.done ? '.done' : ''), { dataset: { demoWins: String(de.wins), demoNeed: String(de.need), ...(gate ? { gate: String(gate.id) } : {}), ...(open.length ? { open: String(open.length) } : {}) } }, text,
    open.length ? h('div.dp-open', fill('openContracts', { list: open.map((c) => `${contractTitle(c, ctx.data.content)} (${c.progress} / ${c.need} ${plural(c.need, 'place')})`).join('; '), them: open.length === 1 ? 'it' : 'them' })) : null);
}
/** R4-4: the held contracts of the map's zone that are not done and can still be (what a leave would expire; a lost one has nothing to lose). */
export const openContractsHere = (v) => (v && v.contracts ? v.contracts.contracts.filter((c) => c.status === 'active' && !c.lost) : []);
/** The Homeward Bell has a charge to ring (the map view's bell block; zone 1 of a lean first run hides it). */
export const bellLeft = (v) => { const b = v && v.zone && v.zone.exp && v.zone.exp.bell; return !!(b && !b.hidden && b.charges > 0); };
/**
 * R3-5 (draft): the Road of this zone nearest to the hero by steps on the map's own edges (a closed Road is not a way out),
 * { id, hops, path } or null; `path` lists the places from the hero's to the Road's (R4-4: the map draws it). Of several
 * shortest routes the one through the fewest Dimmed places wins (a Dimmed place is a fight). Reads the map view only.
 */
export function nearestGate(v) {
  const mv = v && v.zone && v.zone.exp; if (!mv || !mv.roads || !mv.roads.length) return null;
  const nb = mv.nodes.map(() => []);
  for (const [a, b] of mv.edges) { nb[a].push(b); nb[b].push(a); }
  // a step costs 1000 and a Dimmed place 1 more: fewest steps first, then the quietest route
  const cost = mv.nodes.map(() => Infinity); const prev = mv.nodes.map(() => -1); cost[mv.pos] = 0;
  const open = [mv.pos];
  while (open.length) {
    let bi = 0; for (let i = 1; i < open.length; i++) if (cost[open[i]] < cost[open[bi]]) bi = i;
    const x = open.splice(bi, 1)[0];
    for (const y of nb[x]) { const c = cost[x] + 1000 + (mv.nodes[y] && mv.nodes[y].dimmed ? 1 : 0); if (c < cost[y]) { cost[y] = c; prev[y] = x; if (!open.includes(y)) open.push(y); } }
  }
  let best = null;
  for (const id of mv.roads) { const n = mv.nodes[id]; if (!n || n.closed || cost[id] === Infinity) continue; if (!best || cost[id] < cost[best]) best = id; }
  if (best == null) return null;
  const path = []; for (let x = best; x !== -1; x = prev[x]) path.unshift(x);
  return { id: best, hops: path.length - 1, path };
}
/**
 * demo.md 1.2a: the summary head of a demo run left early (outcome 'left'; summary demoLeft { zone, wins, need, welcome }):
 * "Vex left Greywater Fens early", the demo end's rule and what this run won, and the welcome line when it waits.
 */
export function buildLeftHead(s, ctx) {
  const named = s.name && s.name.toLowerCase() !== String(s.className).toLowerCase() ? s.name : `Your ${s.className}`;
  const d = s.demoLeft;
  return h('div.demoleft', { dataset: { demo: 'left' } },
    h('div.t1.subtitle', 'The run has ended'),
    h('div.t2', fill('leftHeading', { who: named, last: lastName(ctx) })),
    h('div.dl-line', d.finale ? fill('leftFinale', { open: numWord(d.finale.opensAt), boss: d.finale.boss, last: lastName(ctx), wins: d.wins > 0 ? numWord(d.wins) : 'none' }) : fill('leftLine', { need: numWord(d.need), last: lastName(ctx), wins: d.wins > 0 ? numWord(d.wins) : 'none' })),
    d.welcome ? h('div.dl-welcome', DEMO_TEXT.welcomeWaits) : null);
}
/** "Vex, Rogue" or "Rogue" (a hero without a name of its own). */
const whoOf = (x) => (x.name ? `${x.name}, ${x.className}` : x.className);

/**
 * The demo block over the summary of a run that ended at the cut (demo.md 1.4): heading, what this run did, so far (runs,
 * heroes with a run, the hall), the cap line (only when the run's hero is at the demo's cap), the full game's line.
 * s: the view's summary (demo, cap, name, className); after: view.meta.after (its `demo`: runs, heroes, owned, total).
 * The run's own lines (level, fights, Legacy, Kept / Left behind) are the summary's, under it. Buttons are the caller's.
 */
export function buildDemoBlock(s, after, ctx) {
  const d = ctx.data.demo;
  const so = after && after.demo;
  const named = s.name && s.name.toLowerCase() !== String(s.className).toLowerCase() ? s.name : null;
  // R5-2b C4 (draft, text review R5-2.18-19): a demo end by the won finale opens with the epilogue and the hero's next step
  const fin = !!s.demo.finale;
  // R7-7 (design 5.4, draft; blind round 7 skipper: "End of the demo" after one run read as "done"): below the demo's last hero
  // level the heading names the zone cleared and the next line says the demo goes on, with what the next level brings
  const atCap = s.cap === 'demo';
  const next = fin && s.demo.next && !s.demo.next.cap && !atCap ? s.demo.next : null;
  const lines = [
    fin ? h('div.dm-made.dm-epilogue', fill('epilogue', { next: d.nextZone || '' })) : h('div.dm-made', fill('madeIt', { zones: andList(s.demo.zones) })),
    next ? h('div.dm-next', fill('goesOn', { level: next.level, what: nextWhat(next, ctx) })) : null,
    so ? h('div.dm-sofar', [fill('runs', { n: fmtNum(so.runs) }), ...so.heroes.map((x) => fill('hero', { who: whoOf(x), level: x.level }))].join(' · ')) : null,
    so ? h('div.dm-hall', fill('hall', { owned: so.owned, total: so.total })) : null,
    s.cap === 'demo' ? h('div.dm-cap', fill('capReached', { who: named || `Your ${s.className}`, cap: d.heroMax })) : null,
    h('div.dm-full', fill('fullGame', { last: d.zones[d.lastZone - 1], more: numWord(d.moreZones), boss: d.boss })),
  ];
  const head = atCap ? DEMO_TEXT.heading : fill('cleared', { last: d.zones[d.lastZone - 1] });
  return h('div.demoend', { dataset: { demo: 'end', head: atCap ? 'end' : 'cleared' } }, h('div.dm-h', head), ...lines.filter(Boolean));
}

/**
 * R5-2b C4 (draft): what the next hero level brings, in words, from the summary's `demo.next` { spells, talentPoints, first }:
 * "Smoke Veil and your first talent points", "Open Vein and 2 more talent points", "your first talent point".
 */
export function nextWhat(n, ctx) {
  const names = (n.spells || []).map((id) => (ctx.data.spells && ctx.data.spells[id] ? ctx.data.spells[id].name : id));
  const tp = n.talentPoints > 0 ? (n.first ? `your first talent ${plural(n.talentPoints, 'point')}` : `${numWord(n.talentPoints)} more talent ${plural(n.talentPoints, 'point')}`) : null;
  const parts = [...names, tp].filter(Boolean);
  return parts.length ? andList(parts) : 'more health and Power';
}

/** Words of an element's visible text (demo.md 1.4: the demo block holds at most DEMO_END_MAX_WORDS). */
export const wordCount = (text) => (String(text).match(/[A-Za-z0-9][\w'’-]*/g) || []).length;

/** The hero select and HUD line of a capped hero (demo.md 3.1): "Level 7: the demo's highest". */
export const capLevelText = (ctx) => fill('capLevel', { cap: ctx.data.demo.heroMax });

/**
 * R7-6b (docs/handoffs/design-2026-12-12-r7.md 4.2, D209, draft): the line that says why the hall suggests an entry, from the
 * bridge's nextHall `why` ({ id, n }) and the entry's name; '' for none. k: Packed Satchel's potions (the hall's numbers).
 */
export function hallWhyLine(why, name, ctx) {
  if (!why || !name) return '';
  const id = { deathblow: 'whyDeathblow', lowHp: 'whyLowHp', fell: 'whyFell', stopped: 'whyStopped', potion: 'whyPotion', rescue: 'whyRescue', death: 'whyDeath', style: 'whyStyle' }[why.id];
  if (!id) return '';
  const sat = ctx && ctx.data && ctx.data.meta && ctx.data.meta.entries ? ctx.data.meta.entries.satchel : null;
  const k = sat && sat.potions ? sat.potions : 3;
  return fill(id, { name, n: why.n || 0, k, potions: (why.n || 0) === 1 ? 'potion' : 'potions' });
}
