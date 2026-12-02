// icons.js - the icon of each thing for the art style on screen (theme.js artStyle): today's icons (art-icons.js) or the
// Lantern Gouache set (art-icons-lantern.js; art overhaul stage A1, docs/specs/art-overhaul.md; docs/art/style-guide.md 7,
// draft). Art modules may import only util.js and theme.js (rule U6), so the choice between the two is made here, as
// looks.js does for the actors; hud.js, tracks.js, screens.js, windows.js, tooltip.js, prep.js and meta.js take their
// icons from this file. With the art switch off every function returns exactly what art-icons.js returned before.
//
// Under Lantern:
//   - each function names the thing (a spell, a status, an item and its rarity, an enemy action, ...) and
//     art-icons-lantern.js paints it. `px` is the size the icon is shown at on a 1366x768 screen, in CSS px: below
//     LI.simpleBelow (32) the icon draws its simple form (style guide 7.2); PX holds the usual sizes;
//   - `named(key, glyph, bg)` is today's icon(glyph, bg) with the Lantern key named, for a glyph that means more than one
//     thing today (the Bags button and junk share one);
//   - the icons drawn in CSS take data URLs through custom properties on <html> (--lgi-coin-g, -s, -c: the coins of a price;
//     --lgi-legacy: the Legacy point; --lgi-autoplay, -speed, -pass, -flee: the control row), read only by
//     :root[data-art="lantern"] rules in tokens.css;
//   - the icons a fight is likely to show are painted ahead after the first Lantern icon, in slices of 4 ms every 16 ms
//     (about a second in all, before a fight starts), so a fight does not pay for them (R9);
//   - a change of the art style (the Dev menu's switch) repaints the icons already on screen.
import * as A from './art-icons.js';
import * as L from './art-icons-lantern.js';
import { artStyle, onTheme, themeVersion } from './theme.js';

/** True while the Lantern art style is on screen. */
export const lanternOn = () => artStyle() === 'lantern';
/** Where each kind of icon is shown and at what size on a 1366x768 screen (CSS px; style.css, measured 2026-12-02). */
export const PX = Object.freeze({ bar: 52, basic: 44, row: 40, item: 46, card: 36, status: 34, track: 26, badge: 18, mark: 16, menu: 26, node: 30, legend: 16, coin: 10 });

const made = new Map(); // every URL handed out -> how to make it again under the style now on screen (the art switch)
function keep(url, again) { if (url && !made.has(url)) made.set(url, again); return url; }
/** A Lantern icon, or '' (the caller falls back to today's). */
function lan(key, opts) { if (!key || !L.lanternSpec(key)) return ''; setup(); return L.lanternIcon(key, opts); }

/** Today's icon(glyph, bg, opts); under Lantern its key from the raw table (art-icons-lantern.js RAW). */
export function icon(glyph, bg, opts = {}) {
  const again = () => icon(glyph, bg, opts);
  return keep((lanternOn() && lan(L.rawKey(glyph, bg), { px: opts.px })) || A.icon(glyph, bg, opts), again);
}
/** Today's icon(glyph, bg) under its Lantern key (a glyph that stands for more than one thing today). */
export function named(key, glyph, bg, opts = {}) {
  const again = () => named(key, glyph, bg, opts);
  return keep((lanternOn() && lan(key, { px: opts.px })) || A.icon(glyph, bg, opts), again);
}
export function spellIcon(id, spell, px = PX.bar) {
  const again = () => spellIcon(id, spell, px);
  return keep((lanternOn() && lan(`spell:${id}`, { px })) || A.spellIcon(id, spell), again);
}
export function basicIcon(classId, px = PX.basic) {
  const again = () => basicIcon(classId, px);
  return keep((lanternOn() && lan(L.basicKey(classId), { px })) || A.basicIcon(classId), again);
}
export function talentIcon(t, px = PX.item) {
  const again = () => talentIcon(t, px);
  return keep((lanternOn() && lan(`talent:${t.id}`, { px })) || A.talentIcon(t), again);
}
/** An item: gear by kind, a consumable, junk; its quality frame is its rarity (style guide 7.4). */
export function itemIcon(item, px = PX.item) {
  if (!item) return '';
  const again = () => itemIcon(item, px);
  return keep((lanternOn() && lan(L.itemKey(item), { px, frame: item.rarity || null })) || A.itemIcon(item), again);
}
/** A consumable on the item bar or a camp card (no quality frame: it is an action, not an item in the bags). */
export function consumableIcon(id, px = PX.bar) {
  const again = () => consumableIcon(id, px);
  return keep((lanternOn() && lan(`cons:${id}`, { px })) || A.consumableIcon(id), again);
}
export function slotIcon(slot, px = PX.item) {
  const again = () => slotIcon(slot, px);
  return keep((lanternOn() && lan(`slot:${slot}`, { px })) || A.slotIcon(slot), again);
}
export function nodeIcon(type, px = PX.node) {
  const again = () => nodeIcon(type, px);
  return keep((lanternOn() && lan(`node:${type}`, { px })) || A.nodeIcon(type), again);
}
export function statusIcon(id, px = PX.status) {
  const again = () => statusIcon(id, px);
  return keep((lanternOn() && lan(`status:${id}`, { px })) || A.statusIcon(id), again);
}
/** An enemy action: an intent row or a track entry. */
export function abilityIcon(intent, px = PX.track) {
  const again = () => abilityIcon(intent, px);
  return keep((lanternOn() && lan(L.intentKey(intent), { px })) || A.abilityIcon(intent), again);
}
export function roleIcon(arch, px = PX.badge) {
  const again = () => roleIcon(arch, px);
  return keep((lanternOn() && lan(L.lanternSpec(`role:${arch}`) ? `role:${arch}` : 'role:unknown', { px })) || A.roleIcon(arch), again);
}
export function engageIcon(id, px = PX.card) {
  const again = () => engageIcon(id, px);
  return keep((lanternOn() && lan(`engage:${id}`, { px })) || A.engageIcon(id), again);
}
export function controlIcon(by, px = PX.badge) {
  const again = () => controlIcon(by, px);
  return keep((lanternOn() && lan(L.controlKey(by), { px })) || A.controlIcon(by), again);
}
export function windupIcon(px = PX.mark) { const again = () => windupIcon(px); return keep((lanternOn() && lan('mark:windup', { px })) || A.windupIcon(), again); }
export function deathblowIcon(px = PX.mark) { const again = () => deathblowIcon(px); return keep((lanternOn() && lan('mark:deathblow', { px })) || A.deathblowIcon(), again); }
/**
 * Art overhaul A4 (draft): icons today's look never showed, so with the switch off they are '' and the caller adds nothing.
 * questIcon: a quest's objective (content quests[id].objective: slay, rescue, scout, gather, deliver), shown with the quest's
 * title (the quest's own panel, the tracker, the map's tooltip); petAbilityIcon: a pet's own ability (its special), shown on the
 * pet frame and in the companion's tooltip at class select.
 */
export function questIcon(objective, px = PX.mark) { const again = () => questIcon(objective, px); return lanternOn() && objective ? keep(lan(`quest:${objective}`, { px }), again) : ''; }
export function petAbilityIcon(petId, px = PX.badge) { const again = () => petAbilityIcon(petId, px); return lanternOn() && petId ? keep(lan(`pet:${petId}`, { px }), again) : ''; }
export const NODE_COLORS = A.NODE_COLORS;
export const GLYPHS = A.GLYPHS;
export const weaponKindOf = A.weaponKindOf;
export const offhandKindOf = A.offhandKindOf;

// ------------------------------------------------------------------ CSS icons, warm-up, the art switch
/** Icons drawn in CSS under Lantern: custom property, key, size (style.css draws the coins at .95rem, the gem at 1.3rem; tokens.css the control row's at 1.5rem). */
export const CSS_ICONS = Object.freeze([['coin-g', 'coin:gold', 14], ['coin-s', 'coin:silver', 14], ['coin-c', 'coin:copper', 14], ['legacy', 'coin:legacy', 16],
  ['autoplay', 'hud:autoplay', 16], ['speed', 'hud:speed', 16], ['pass', 'hud:pass', 16], ['flee', 'hud:flee', 16]]);
let cssFor = -1;
let warmFor = -1;
/** Under Lantern, once per theme: the CSS icons on <html>, and the warm-up queued. */
function setup() {
  const v = themeVersion();
  if (cssFor === v) return;
  cssFor = v;
  try {
    const root = document.documentElement;
    for (const [name, key, px] of CSS_ICONS) root.style.setProperty(`--lgi-${name}`, `url("${L.lanternIcon(key, { px })}")`);
  } catch { /* no page (Node) */ }
  warmSoon(v);
}
/** The icons a fight is likely to show, by size class: painted ahead after the first Lantern icon. */
function warmList() {
  const keys = Object.keys(L.LANTERN_ICONS);
  const sm = keys.filter((k) => /^(intent|role|mark|control|node|hud|status):/.test(k));
  const lg = keys.filter((k) => /^(status|spell|cons|engage):/.test(k));
  return [...sm.map((k) => [k, PX.track]), ...lg.map((k) => [k, k.startsWith('status:') ? PX.status : PX.bar])];
}
/** Painting slices of the warm-up: at most WARM_SLICE_MS of painting every WARM_EVERY_MS (idle callbacks rarely come while the scene loop runs). */
export const WARM_SLICE_MS = 4;
export const WARM_EVERY_MS = 16;
function warmSoon(v) {
  if (warmFor === v || typeof setTimeout !== 'function' || typeof performance === 'undefined') return;
  warmFor = v;
  const list = warmList(); let i = 0;
  const step = () => {
    if (themeVersion() !== v || !lanternOn()) return;
    const t0 = performance.now();
    while (i < list.length && performance.now() - t0 < WARM_SLICE_MS) { const [k, px] = list[i++]; L.lanternIcon(k, { px }); }
    if (i < list.length) setTimeout(step, WARM_EVERY_MS);
  };
  setTimeout(step, 50);
}
// the art switch: repaint every icon on screen that this module made (the HUD's fixed images keep their first src otherwise)
onTheme(() => {
  if (typeof document === 'undefined') return;
  setTimeout(() => {
    if (lanternOn()) setup();
    for (const img of document.querySelectorAll('img')) {
      const again = made.get(img.getAttribute('src'));
      if (again) { const u = again(); if (u && u !== img.getAttribute('src')) img.src = u; }
    }
  }, 0);
});
