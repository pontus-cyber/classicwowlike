#!/usr/bin/env node
/**
 * qa/browser/first-run.mjs - R6-4 (docs/handoffs/design-2026-12-03-r6.md 4 and 7.3, D201; draft): the first ten minutes of a
 * fresh demo profile, checked on the demo build.
 *
 *   NODE_PATH=/opt/npm-tools/node_modules node qa/browser/first-run.mjs [--file <demo build>] [--size 1366x768] [--class mage]
 *        [--shots <dir>] [--steps 400]
 *
 * Without --file it builds this worktree's demo (tools/build.mjs --demo) to /tmp/tbwcr-<worktree>/demo-first-run.html. A fresh
 * page (empty storage), hero select, the class, Enter the world, then the guided run on the engine's own choices (the UI's
 * AUTO step) until the run ends or --steps. Checks:
 *   - no start camp: Enter the world leads to zone 1's hub (FIRST_RUN_CAMP off)
 *   - one new term per screen (FIRST_RUN_TERMS_PER_SCREEN 1): every screen (a phase, node, loot or fight round 1) reads the
 *     visible text (the combat log, toasts and tooltips left out) for the terms of TERMS; a screen that shows more than one
 *     term not seen on an earlier screen fails
 *   - "Got it" cards in run 1: at most FIRST_RUN_CARDS 5 (the coach log's cards), the Legacy hall's H37 after the run included
 *   - the opener panel: never in fight 1; elsewhere every option's line at most ENGAGE_LINE_WORDS 8 words
 *   - no console or page error
 * Screenshots (--shots): the first five screens (hero select, hub, map, fight 1, loot) for the owner. Exit 1 on a failure.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { REPO, BUILD_DIR } from './build-path.mjs';

const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const [W, H] = arg('--size', '1366x768').split('x').map(Number);
const CLS = arg('--class', 'mage');
const SHOTS = arg('--shots', null);
const STEPS = Number(arg('--steps', '400'));
const ART = arg('--art', null); // a team build's look (the demo build ignores it)
let FILE = arg('--file', null);
if (!FILE) {
  FILE = path.join(BUILD_DIR, 'demo-first-run.html');
  fs.rmSync(FILE, { force: true });
  const r = spawnSync(process.execPath, [path.join(REPO, 'tools/build.mjs'), '--demo', '--out', FILE, '--quiet'], { cwd: REPO, encoding: 'utf8' });
  if (r.status !== 0) { console.error(`demo build failed:\n${r.stdout}${r.stderr}`); process.exit(2); }
}
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
/** The terms of the first run (design 7.3), each a pattern on the visible text. */
export const TERMS = { time: /\b(tolls?|hours?)\b|\b\d+ h\b/i, dimming: /\bDimm(ing|ed)\b/, campPoint: /\bcamp points?\b/i, contract: /\bcontracts?\b/i, ring: /\bRing \d|\brings? (of|from) the hub\b/i,
  region: /\bregions?\b/i, bell: /\bBell\b/, road: /\bRoads?\b/, gold: /\bgold\b/i, legacy: /\bLegacy\b/, engage: /\b(engage|opener|Round 1 is yours)\b/i, windup: /\bwind-ups?\b/i, deathblow: /\bDeathblows?\b/ };
const FIRST_RUN_CARDS = 5; const TERMS_PER_SCREEN = 1; const LINE_WORDS = 8;
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const fails = [];
const check = (ok, what) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}`); if (!ok) fails.push(what); };

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: W, height: H } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`${pathToFileURL(path.resolve(FILE)).href}${ART ? `?art=${ART}` : ''}`);
await page.waitForFunction(() => !!window.__ui, null, { timeout: 20000 });
await page.waitForTimeout(2500);
await page.mouse.click(4, 4); await page.waitForTimeout(400); // the title beat ends
const idle = async () => { await page.evaluate(() => window.__ui.idle()); await page.waitForTimeout(150); };
/** The visible words a player reads now: the screens, the HUD and panels, the coach line; not the log, toasts or tooltips. */
const visibleText = () => page.evaluate(() => {
  const skip = '#log, .log, #toasts, .toast, .tooltip, #combatlog, .clog, #dev, #devmenu';
  const out = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = n.textContent.trim(); if (!t) continue;
    const e = n.parentElement; if (!e || e.closest(skip)) continue;
    const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
    const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || +cs.opacity < 0.05 || parseFloat(cs.fontSize) === 0) continue;
    let hidden = false; for (let x = e; x; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < 0.05) { hidden = true; break; } }
    if (!hidden) out.push(t);
  }
  return out.join(' ');
});
const screenKey = () => page.evaluate(() => {
  const v = window.__ui.view(); const c = v.combat && !v.combat.over ? v.combat : null;
  return [v.phase, v.zone ? v.zone.idx : '', v.loot ? v.loot.kind : '', c ? `fight:${c.round <= 1 ? 1 : 'n'}` : '', v.node && !c ? v.node.type + v.node.step : '', v.phase === 'MAP' ? 'map' : ''].join('|');
});
const seen = new Set(); const perScreen = [];
let shots = 0; const shotNames = ['hero-select', 'hub', 'map', 'fight-1', 'loot'];
async function readScreen(label) {
  await page.waitForTimeout(700);
  const text = await visibleText();
  const found = Object.entries(TERMS).filter(([, re]) => re.test(text)).map(([k]) => k);
  const fresh = found.filter((k) => !seen.has(k));
  for (const k of found) seen.add(k);
  perScreen.push({ label, fresh, found });
  if (fresh.length > TERMS_PER_SCREEN) check(false, `screen ${label}: ${fresh.length} new terms (${fresh.join(', ')}) - want at most ${TERMS_PER_SCREEN}: "${text.slice(0, 300)}"`);
  return fresh;
}
async function shotIf(name) { if (SHOTS && shots < shotNames.length && shotNames[shots] === name) { await page.mouse.move(2, 2); await page.waitForTimeout(500); await page.screenshot({ path: path.join(SHOTS, `${String(shots + 1).padStart(2, '0')}-${name}.png`) }); shots += 1; } }

// ---- hero select
await page.waitForSelector(`#create .ccard[data-cls="${CLS}"]`);
await readScreen('hero select');
await page.locator(`#create .ccard[data-cls="${CLS}"]`).click(); await idle();
await shotIf('hero-select');
await page.getByRole('button', { name: 'Enter the world' }).click(); await idle(); await page.waitForTimeout(1500);
const first = await page.evaluate(() => window.__ui.view().phase);
check(first === 'ZONE_HUB', `Enter the world leads to zone 1's hub, no start camp (phase ${first})`);
await readScreen('hub'); await shotIf('hub');
// ---- the run on the engine's choices; the hub's Set out by its button
let last = await screenKey(); let fight1; let fight1Seen = false; let engageLines = []; let lootShot = false;
for (let i = 0; i < STEPS; i++) {
  const v = await page.evaluate(() => { const x = window.__ui.view(); return { phase: x.phase, fight: !!(x.combat && !x.combat.over), engage: !!(x.combat && !x.combat.over && x.combat.engage), loot: x.loot ? x.loot.kind : null, round: x.combat ? x.combat.round : 0 }; });
  if (v.phase === 'SUMMARY' || v.phase === 'ENDED' || v.phase === 'CREATE') break;
  const key = await screenKey();
  if (key !== last) {
    last = key;
    const label = key.replace(/\|+/g, ' ').trim();
    await readScreen(label);
    if (v.phase === 'MAP' && shots === 2) await shotIf('map');
    if (v.engage) {
      const panel = await page.evaluate(() => { const e = document.querySelector('#engage'); return e && !e.classList.contains('hidden') ? [...e.querySelectorAll('.eg-txt')].map((x) => x.textContent.trim()) : null; });
      if (!fight1Seen) { fight1Seen = true; fight1 = panel; if (shots === 3) await shotIf('fight-1'); } else if (panel) engageLines.push(...panel);
    }
    if (v.loot && !lootShot && shots === 4) { lootShot = true; await shotIf('loot'); } // the first spoils or reward after fight 1
  }
  await page.evaluate(() => window.__ui.act({ type: 'AUTO' })); await idle();
}
check(fight1Seen && !fight1, `fight 1 shows no opener panel (${JSON.stringify(fight1)})`);
const long = engageLines.filter((t) => (t.match(/[A-Za-z0-9+][\w'%+-]*/g) || []).length > LINE_WORDS);
check(long.length === 0, `every opener line at most ${LINE_WORDS} words (${engageLines.length} read${long.length ? `; too long: ${JSON.stringify(long.slice(0, 3))}` : ''})`);
// ---- the run's cards (and the Legacy hall's after it)
const log = await page.evaluate(() => window.__ui.coach().log);
const cards = log.filter((x) => x.card && (x.run1 || x.id === 'H37'));
const ids = [...new Set(cards.map((x) => x.id))];
check(ids.length <= FIRST_RUN_CARDS, `"Got it" cards in run 1: ${ids.length} (${ids.join(', ')}) - at most ${FIRST_RUN_CARDS}; inline prompts ${new Set(log.filter((x) => x.run1 && !x.card).map((x) => x.id)).size}`);
check(perScreen.length >= 6, `${perScreen.length} screens read; terms in their order: ${perScreen.filter((s) => s.fresh.length).map((s) => `${s.label}: ${s.fresh.join('+')}`).join(' / ')}`);
check(errors.length === 0, `no console or page errors ${errors.slice(0, 3).join(' | ')}`);
await browser.close();
console.log(`\nfirst-run ${W}x${H}: ${fails.length ? `FAIL (${fails.length})` : 'pass'}`);
process.exit(fails.length ? 1 : 0);
