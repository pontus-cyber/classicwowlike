// Hover tooltips for spells, items, talents, statuses and map nodes. Content is built from the
// view and the bridge's data tables; nothing here decides game rules. Talents show the totals of the ranks taken and the
// next rank's (owner feedback 2026-11-11 08:14) from R.talentInfo through the bridge.
// Placement (QA playtest 2026-11-11 finding 7): a tooltip never covers the next action. It takes the first spot (below
// right of the pointer, below left, above right, above left, beside the hovered element, then for a tip with `avoid`
// beside that whole group) that covers no primary button (and, with `avoid`, none of those elements but the hovered
// one); with none free, the spot that covers least. Never under the pointer; it keeps its spot while that stays free.
import { h, clear, moneyEl, pct, fmtNum, lv } from './util.js'; // lv: Legacy's hero scale (identity off)
import { itemIcon } from './icons.js'; // art A1: Lantern icons behind ?art=lantern
import { statusEffect, talentTotals, HEAT_WORDS, deltaWords, otherGainWords } from './ui-text.js';

let el = null;
let current = null;
let hover = null; // { target, avoid }: the hovered element and the selector of what else its tip must not cover
let spot = -1; // the spot the tip took last (kept while it stays free)
let last = null; // the pointer's last position ({ x, y })
let parked = null; // a tip a key put away: { target, avoid, build }, shown again when the pointer moves on its element
let movedAt = -Infinity; // R5-1 item 11: when the pointer last really moved (pointermove)
let realAt = -Infinity; // R7-1 item 5: when the pointer last moved to a new position (not the browser's own event after a layout change)
let quietAt = -Infinity; // R7-1 item 5: when quietTips() was called; a tip entered before the next real move waits (parked)

export function initTooltip(root) {
  el = h('div.tooltip', { role: 'tooltip' });
  root.appendChild(el);
  document.addEventListener('pointermove', (e) => {
    // R7-1 item 5: a move to a new position is a real move (the browser's own move event after a layout change keeps the position)
    const real = !last || last.x !== e.clientX || last.y !== e.clientY;
    movedAt = performance.now();
    if (real) realAt = movedAt;
    last = { x: e.clientX, y: e.clientY };
    // blind round 2: a tip put away by a key comes back, built anew, when the pointer moves on its element again
    if (!current && parked && (real || !parked.quiet)) {
      const pk = parked; parked = null;
      if (pk.target.isConnected && (e.target === pk.target || pk.target.contains(e.target))) { hover = { target: pk.target, avoid: pk.avoid, self: pk.self }; show(pk.build, e.clientX, e.clientY, true); }
      return;
    }
    if (!current) return;
    // blind panel 2026-11-13: a tip whose element went away under the pointer (bags closed with B, a re-rendered list)
    // gets no pointerleave; it stayed and followed the cursor over the map. It goes once the pointer is off its element
    if (stale(e.target)) { hide(); return; }
    place(e.clientX, e.clientY);
  }, { passive: true });
  // blind round 2 (competitive s0028, s0038-s0055; tactician s0112): a key changes what a tip says (a spell cast, the bags
  // opened over a map node), so any key puts the tip away; it shows again, up to date, when the pointer moves on its element
  document.addEventListener('keydown', () => {
    if (!current) return;
    const pk = hover && hover.target ? { target: hover.target, avoid: hover.avoid, self: hover.self, build: current } : null;
    hide(); parked = pk;
  }, true);
}
/**
 * After a step (app.js afterPlay): the tip on screen is built again from the new view while its element is still under the
 * pointer and on top there (a window opened over it hides it), so it never shows numbers of a state that is gone.
 */
export function refreshTip() {
  if (!current || typeof current !== 'function' || !hover || !hover.target) return;
  const t = hover.target;
  const top = last ? document.elementFromPoint(last.x, last.y) : null;
  if (!t.isConnected || (top && !(top === t || t.contains(top)) && !(el && el.contains(top)))) { hide(); return; }
  const content = current(); if (!content) { hide(); return; }
  clear(el).appendChild(content);
  if (last) place(last.x, last.y);
}
/** The hovered element is gone from the page, or the pointer (at `at`, the event's target) is no longer over it. */
function stale(at) {
  const t = hover && hover.target;
  if (!t) return false;
  return !t.isConnected || !(at && (at === t || (t.contains && t.contains(at))));
}
/** Hide the tip if its element lies inside `root` (a window or screen that closes). */
export function hideIn(root) { const t = hover && hover.target; if (current && t && root && (root === t || root.contains(t))) hide(); }

/** The next action on screen: primary buttons (Set out, Take the Road, Continue, ...), wherever they are. */
// demo blind round 1 B: and the Furnace note's "Got it" while it shows (heat.js)
const PRIMARY = '.btn.primary, #pp-go, #heat-intro:not(.hidden) .hi-f button';
/**
 * Demo blind round 1 C (skipper s0260, s0352; newcomer s0305: a tip hid the Take the Road button of the ask): an open
 * confirm dialog (role alertdialog: the leave ask, the inn's ask, the flee ask) is never covered by a tip; when no spot
 * keeps clear of it, the tip is not shown.
 */
const DIALOG = '[role="alertdialog"]:not(.hidden)';
/** The rects of the open confirm dialogs, except one the hovered element lies in. */
function dialogRects() {
  const t = hover && hover.target;
  return [...document.querySelectorAll(DIALOG)].filter((d) => !(t && d.contains(t)))
    .map((d) => d.getBoundingClientRect()).filter((q) => q.width > 0 && q.height > 0);
}
/** The parts of a hovered element its own tip keeps clear of: its buttons, a row's right column (price), a rank counter. */
const OWN = 'button, .btn, .right, .rk, .rank, .eqnow';
/** Rects the tip must not cover: visible primary buttons and the tip's own `avoid` elements, never the hovered one. */
function keepClear() {
  const t = hover && hover.target;
  const els = [...document.querySelectorAll(PRIMARY + (hover && hover.avoid ? `, ${hover.avoid}` : ''))]
    .filter((b) => !(t && (b === t || b.contains(t) || t.contains(b))));
  // blind round 2 (tactician s0065, s0210; casual s0334): the hovered element's own controls and numbers (its Equip now,
  // a trainer row's price and Learn, a talent's rank counter) stay in view too
  if (t && t.querySelectorAll) els.push(...t.querySelectorAll(OWN));
  if (t && hover.self) els.push(t);
  return els.filter((b) => !b.closest('.tooltip'))
    .map((b) => b.getBoundingClientRect()).filter((q) => q.width > 0 && q.height > 0 && q.bottom > 0 && q.right > 0 && q.top < innerHeight && q.left < innerWidth);
}
function place(x, y) {
  const r = el.getBoundingClientRect(); const w = r.width; const ht = r.height; const pad = 8;
  const W = window.innerWidth; const H = window.innerHeight;
  const fit = ([tx, ty]) => [Math.max(pad, Math.min(tx, W - w - pad)), Math.max(pad, Math.min(ty, H - ht - pad))];
  const tr = hover && hover.target && hover.target.isConnected ? hover.target.getBoundingClientRect() : null;
  const spots = [[x + 18, y + 18], [x - w - 14, y + 18], [x + 18, y - ht - 14], [x - w - 14, y - ht - 14]];
  if (tr) spots.push([tr.right + 10, tr.top], [tr.left - w - 10, tr.top], [tr.left, tr.bottom + 10], [tr.left, tr.top - ht - 10]);
  // a tip with `avoid` (a group of cards): also beside the whole group, level with the hovered card
  if (tr && hover.avoid) {
    const g = [...document.querySelectorAll(hover.avoid)].map((b) => b.getBoundingClientRect()).filter((q) => q.width > 0);
    if (g.length) spots.push([Math.max(...g.map((q) => q.right)) + 12, tr.top], [Math.min(...g.map((q) => q.left)) - w - 12, tr.top]);
  }
  const clearOf = keepClear(); const dialogs = dialogRects();
  const area = (a, b) => Math.max(0, Math.min(a[2], b.right) - Math.max(a[0], b.left)) * Math.max(0, Math.min(a[3], b.bottom) - Math.max(a[1], b.top));
  const overDialog = (p) => { const [tx, ty] = fit(p); const box = [tx, ty, tx + w, ty + ht]; return dialogs.some((q) => area(box, q) > 0); };
  const cost = (p) => {
    const [tx, ty] = fit(p); const box = [tx, ty, tx + w, ty + ht];
    let k = 0; for (const q of clearOf) k += area(box, q);
    for (const q of dialogs) { const a = area(box, q); if (a > 0) k += 1e8 + a; } // a dialog weighs more than all else
    // never under the pointer itself
    if (x >= box[0] - 4 && x <= box[2] + 4 && y >= box[1] - 4 && y <= box[3] + 4) k += 1e7;
    return k;
  };
  let best = spot >= 0 && spot < spots.length && cost(spots[spot]) === 0 ? spot : -1;
  if (best < 0) {
    let bestK = Infinity;
    spots.forEach((p, i) => { const k = cost(p); if (k < bestK - 0.5) { best = i; bestK = k; } });
  }
  spot = best;
  let [tx, ty] = fit(spots[best]);
  // R4-4 (draft; newcomer s0121, s0129, s0285: a tip over the Regions legend, the hall's prices, a Closed sign): a tip with `avoid` whose
  // best spot still covers one of those looks over the screen for a free one (a coarse grid, the nearest to the pointer first)
  if (hover && hover.avoid && cost(spots[best]) >= 1 && cost(spots[best]) < 1e7) {
    let g = null; let gk = cost(spots[best]);
    for (let yy = pad; yy <= H - ht - pad; yy += 24) for (let xx = pad; xx <= W - w - pad; xx += 32) {
      const k = cost([xx, yy]);
      if (k < gk - 0.5 || (k === gk && g && Math.hypot(xx - x, yy - y) < Math.hypot(g[0] - x, g[1] - y))) { g = [xx, yy]; gk = k; }
    }
    if (g) { spot = -1; [tx, ty] = fit(g); }
  }
  el.style.transform = `translate(${Math.round(tx)}px, ${Math.round(ty)}px)`;
  // never over a confirm dialog: with every spot over one, the tip stays hidden (it comes back when a spot is free)
  el.classList.toggle('off-dialog', dialogs.length > 0 && overDialog(spots[best]));
}

/**
 * Attach a tooltip to an element; build() returns DOM content (called on hover). opts.avoid: a selector of elements the
 * tip must not cover besides the primary buttons (the start camp's cards: their neighbours). opts.self: the tip keeps
 * clear of the hovered element itself (a panel whose tip explains what it shows: the map's Key, newcomer check 2026-11-15).
 */
export function tip(target, build, opts = null) {
  // R5-1 item 11 (blind round 5 skipper: after every fight the map's tooltip opened under the cursor and covered half the
  // map until the mouse moved): an element drawn under a pointer that has not moved since gets no tip yet; it is parked and
  // shows on the pointer's first real move over it (as a tip a key put away)
  const born = performance.now();
  target.addEventListener('pointerenter', (e) => {
    const o = { target, avoid: opts && opts.avoid, self: !!(opts && opts.self) };
    if (movedAt < born) { parked = { ...o, build }; return; }
    if (realAt < quietAt) { parked = { ...o, build, quiet: true }; return; }
    hover = o; show(build, e.clientX, e.clientY, true);
  });
  target.addEventListener('pointerleave', hide);
  target.addEventListener('pointerdown', hide);
  return target;
}
export function show(build, x, y, keepHover = false) {
  const content = typeof build === 'function' ? build() : build;
  if (!content) return;
  if (!keepHover) hover = null;
  clear(el).appendChild(content);
  el.classList.add('on');
  current = build;
  spot = -1;
  place(x, y);
}
/**
 * R7-1 item 5 (blind round 7 skipper: after "Let autoplay play" the button went and the pointer rested on the Autoplay switch,
 * whose tip covered slots 1-7): the tip on screen goes, and an element that comes under the resting pointer shows its tip only
 * after the pointer really moves (as a tip a key put away).
 */
export function quietTips() { quietAt = performance.now(); hide(); }
export function hide() { current = null; hover = null; spot = -1; parked = null; if (el) el.classList.remove('on'); }

// ------------------------------------------------------------------ once per screen
// R3-6 (draft; blind demo round 3, newcomer and returning: the same sentence on every item, every quest, every dark node):
// a sentence that explains a thing in general is said by the first tip that wants it on a screen. `told(ctx, key, owner)`
// is true for that first owner (and for the same owner when its tip is built again) and false for the others. A screen is
// the phase, the zone, the node and an open loot window; it changes when one of them does.
const toldOn = new Map();
let toldScreen = '';
export function told(ctx, key, owner) {
  const v = ctx && ctx.view ? ctx.view : {};
  const screen = [v.phase, v.zone && (v.zone.index ?? v.zone.idx ?? v.zone.name), v.node && v.node.id, v.loot ? 'loot' : ''].join('|');
  if (screen !== toldScreen) { toldScreen = screen; toldOn.clear(); }
  if (!toldOn.has(key)) toldOn.set(key, owner);
  return toldOn.get(key) === owner;
}

// ------------------------------------------------------------------ builders
const STAT_NAMES = { sta: 'Stamina', agi: 'Agility', int: 'Intellect', spi: 'Spirit', power: 'Power', crit: 'Critical strike', armor: 'Armor', wd: 'Weapon damage' };
const SLOT_NAMES = { head: 'Head', neck: 'Neck', chest: 'Chest', hands: 'Hands', legs: 'Legs', feet: 'Feet', ring: 'Ring', trinket: 'Trinket', weapon: 'Weapon', offhand: 'Off-hand' };

export function statLine(k, v) {
  if (k === 'crit') return `+${(v * 100).toFixed(1)} % ${STAT_NAMES[k]}`;
  if (k === 'wd') return `${fmtNum(v)} ${STAT_NAMES[k]}`;
  if (k === 'armor') return `${fmtNum(v)} Armor`;
  return `+${fmtNum(v)} ${STAT_NAMES[k] || k}`;
}

export function itemTip(item, ctx, opts = {}) {
  if (!item) return null;
  const d = ctx.data;
  const box = h('div.tt-item');
  box.appendChild(h('div.tt-head', h('img.tt-icon', { src: itemIcon(item), alt: '' }), h('div', h('div.tt-name.r-' + (item.rarity || 'common'), item.name), item.kind === 'gear' ? h('div.tt-sub', `${SLOT_NAMES[item.slot] || item.slot} · Item level ${lv(item.ilvl)}`) : null)));
  // heat (rules 8.4): found in a node entered Hot or Scorched, one rarity higher (the bridge's heatUp)
  if (item.heatUp) box.appendChild(h('div.tt-line.heatup', { dataset: { hs: item.heatUp } }, `▲ ${HEAT_WORDS.Name} raised it one rarity (found ${item.heatUp[0].toUpperCase()}${item.heatUp.slice(1)})`));
  if (item.kind === 'gear') {
    const s = item.stats || {};
    if (s.wd) box.appendChild(h('div.tt-line', statLine('wd', s.wd)));
    if (s.armor) box.appendChild(h('div.tt-line', statLine('armor', s.armor)));
    for (const k of ['sta', 'agi', 'int', 'spi']) if (s[k]) box.appendChild(h('div.tt-line.stat', statLine(k, s[k])));
    for (const k of ['power', 'crit']) if (s[k]) box.appendChild(h('div.tt-line.affix', `Equip: ${statLine(k, s[k])}`));
    if (item.effectText) box.appendChild(h('div.tt-line.affix', item.effectText));
    const eq = ctx.view.player && ctx.view.player.equip[item.slot];
    // blind Legacy v2 (2026-11-20, s0502): an item with another class's main stat is never called an upgrade (bridge
    // upgradeInfo `off`); the line says why (draft wording)
    const U = ctx.bridge.upgrade ? ctx.bridge.upgrade(item) : { off: false };
    const offLine = () => { const p = ctx.view.player; const c = p && d.classes && d.classes[p.classId]; return h('span.down', `Not an upgrade: ${c ? `${STAT_NAMES[c.primary]} is the ${c.name}'s main stat` : 'not your main stat'}`); };
    if (opts.compare !== false && eq && eq.uid !== item.uid) {
      const a = ctx.bridge.itemScore(item); const b = ctx.bridge.itemScore(eq);
      const diff = Math.round((a - b) * 10) / 10;
      // R3-6 (draft; returning s0334: "Weaker than Boarhide Quiver" on an item called Boarhide Quiver): two pieces with one name are told
      // apart by where each is (this one in the bags, the other worn)
      const same = eq.name === item.name;
      if (same) { const sub = box.querySelector('.tt-sub'); const bagged = ((ctx.view.player && ctx.view.player.bag) || []).some((x) => x && x.uid === item.uid); if (sub && bagged) sub.textContent += ' · In your bags'; }
      const other = same ? `the ${eq.name} you wear` : eq.name;
      // R7-5c (design-2026-12-12-r7.md 3.3, draft): in a demo run the compare line says what the piece does for the hero
      // (R.upgradeDelta: "▲ +4 % damage, +12 health", "▼ Weaker than X: -2 % damage") and "score" leaves the text
      const dl = ctx.bridge.upgradeDelta ? ctx.bridge.upgradeDelta(item) : null;
      const words = dl ? deltaWords(dl) || (diff > 0 ? otherGainWords(item, eq) : '') : '';
      if (dl) box.appendChild(h('div.tt-compare', { dataset: { delta: '1' } }, U.off ? offLine() : diff > 0 ? h('span.up', `▲ ${words || 'Upgrade'}`) : diff < 0 ? h('span.down', `▼ Weaker than ${other}${words ? `: ${words}` : ''}`) : h('span', 'As good overall as what you wear')));
      else box.appendChild(h('div.tt-compare', U.off ? offLine() : diff > 0 ? h('span.up', `▲ Upgrade (+${diff} score)`) : diff < 0 ? h('span.down', `▼ Weaker than ${other} (${diff} score)`) : h('span', 'As good overall as what you wear')));
      // R2-6 (draft): what the number is, said once where it first appears
      if (!dl && !U.off && diff !== 0 && told(ctx, 'score', item.uid)) box.appendChild(h('div.tt-sub.tt-score', 'Score ranks the item for your class. Higher is better.'));
      const deltas = [];
      for (const k of ['wd', 'armor', 'sta', 'agi', 'int', 'spi', 'power', 'crit']) {
        const dv = (item.stats[k] || 0) - (eq.stats[k] || 0);
        if (Math.abs(dv) > 1e-6) deltas.push(h('span.' + (dv > 0 ? 'up' : 'down'), `${dv > 0 ? '+' : ''}${k === 'crit' ? (dv * 100).toFixed(1) + ' %' : fmtNum(dv)} ${STAT_NAMES[k]}`));
      }
      if (deltas.length) box.appendChild(h('div.tt-deltas', deltas));
    } else if (opts.compare !== false && !eq && ctx.view.player) {
      // R7-5c (draft): in a demo run the empty slot's line names the gain ("▲ Empty slot: +4 % damage, +12 health")
      const dl = ctx.bridge.upgradeDelta ? ctx.bridge.upgradeDelta(item) : null; const words = dl ? deltaWords(dl) || otherGainWords(item, null) : '';
      box.appendChild(h('div.tt-compare', U.off ? offLine() : h('span.up', words ? `▲ Empty slot: ${words}` : '▲ Empty slot: an upgrade')));
    }
  } else if (item.kind === 'consumable') {
    const c = d.consumables[item.id];
    if (c) box.appendChild(h('div.tt-line.use', c.text));
    if (item.count > 1) box.appendChild(h('div.tt-sub', `Stack: ${item.count} / ${item.stack}`));
  } else if (item.kind === 'junk') {
    box.appendChild(h('div.tt-sub', 'Junk. Sell it to a vendor.'));
  }
  const price = opts.price != null ? opts.price : null;
  if (price != null) box.appendChild(h('div.tt-price', 'Price: ', moneyEl(price)));
  else if (item.sell) box.appendChild(h('div.tt-price', 'Sells for: ', moneyEl(item.sell * (item.count || 1))));
  if (opts.hint) box.appendChild(h('div.tt-hint', opts.hint));
  return box;
}

export function spellTip(id, ctx, opts = {}) {
  const sp = ctx.data.spells[id];
  if (!sp) return null;
  const info = ctx.bridge.describeSpell(id, ctx.ui ? ctx.ui.target : null) || {}; // the hit chance is the target's (D144)
  const box = h('div.tt-spell');
  box.appendChild(h('div.tt-row', h('div.tt-name', sp.name), info.rank ? h('div.tt-rank', info.rank) : null));
  box.appendChild(h('div.tt-row', h('div.tt-sub', info.cost || ''), h('div.tt-sub', info.cd || (sp.cd ? `${sp.cd} round cooldown` : 'No cooldown'))));
  box.appendChild(h('div.tt-line.desc', sp.text));
  for (const l of info.lines || []) box.appendChild(h(/^Before/.test(l) ? 'div.tt-sub' : 'div.tt-line.num', l));
  if (info.flavour) box.appendChild(h('div.tt-sub', { style: { fontStyle: 'italic' } }, info.flavour));
  if (sp.tags && sp.tags.length) box.appendChild(h('div.tt-tags', sp.tags.map((t) => h('span.tag', t))));
  if (info.trained) box.appendChild(h('div.tt-hint', info.trained));
  if (opts.reason) box.appendChild(h('div.tt-warn', opts.reason));
  if (opts.hint) box.appendChild(h('div.tt-hint', opts.hint));
  return box;
}

export function basicTip(ctx) {
  const p = ctx.view.player; const cls = ctx.data.classes[p.classId];
  return h('div.tt-spell', h('div.tt-name', cls.basic.name), h('div.tt-sub', 'Free · basic attack'), h('div.tt-line.desc', 'Your basic attack. Costs nothing; use it when nothing better is ready.'), h('div.tt-hint', 'Key: A'));
}

/**
 * A talent: rank, text, and (owner feedback 2026-11-11 08:14) the totals of the ranks taken from the engine's talent data
 * (R.talentInfo through the bridge): "Now: +30 %", then "Next rank: +40 %" or "Max rank".
 */
export function talentTip(t, st, ctx) {
  const box = h('div.tt-spell.tt-talent');
  box.appendChild(h('div.tt-row', h('div.tt-name', t.name), h('div.tt-rank', `Rank ${st ? st.rank : 0}/${t.ranks}`)));
  box.appendChild(h('div.tt-line.desc', t.text));
  const info = ctx.bridge && ctx.bridge.talentInfo ? ctx.bridge.talentInfo(t.id) : null;
  const p = ctx.view && ctx.view.player;
  const tot = info ? talentTotals(info, p && p.res ? p.res.kind : 'energy') : null;
  if (tot && tot.now) box.appendChild(h('div.tt-line.num.tal-now', h('b', 'Now: '), tot.now));
  if (tot && tot.max) box.appendChild(h('div.tt-sub.tal-next', 'Max rank'));
  else if (tot && tot.next) box.appendChild(h('div.tt-line.tal-next', { style: { color: '#9fdcff' } }, h('b', 'Next rank: '), tot.next));
  if (st && st.locked) box.appendChild(h('div.tt-warn', `Requires ${st.need} points in this tree (${st.spentTree} spent)`));
  else if (st && st.canSpend) box.appendChild(h('div.tt-hint', 'Click to learn'));
  else if (st && st.reason && st.reason !== 'Maxed') box.appendChild(h('div.tt-warn', st.reason));
  return box;
}

/** A status: buff or debuff, its exact effect from the engine's status object and rules table, time left and source. */
export function statusTip(s, ctx) {
  const info = (ctx.data.statuses || {})[s.id] || { name: s.id, text: '' };
  const fx = statusEffect(s, ctx.data.rules, info);
  return h('div.tt-spell.tt-status',
    h('div.tt-row', h('div.tt-name' + (info.debuff ? '.bad' : '.good'), info.name + (s.stacks > 1 ? ` ×${s.stacks}` : '')), h('div.tt-kind' + (info.debuff ? '.bad' : '.good'), info.debuff ? 'Debuff' : 'Buff')),
    fx.effect ? h('div.tt-line.desc', fx.effect) : null,
    fx.lines.map((l) => h('div.tt-line.num', l)),
    h('div.tt-sub', fx.duration), fx.source ? h('div.tt-sub', fx.source) : null);
}

export { SLOT_NAMES, STAT_NAMES, pct };
