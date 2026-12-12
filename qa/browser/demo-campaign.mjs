#!/usr/bin/env node
/**
 * qa/browser/demo-campaign.mjs - headless campaign of the demo build (docs/specs/demo.md 1-4, 5.1 A1, A6-A9; D171, task D.3).
 *
 *   NODE_PATH=/opt/npm-tools/node_modules node qa/browser/demo-campaign.mjs [--file /tmp/x/demo.html] [--runs 4]
 *        [--size 1366x768] [--shots /tmp/tbwcr-<worktree>/demo-shots] [--quiet] [--lantern]
 * --lantern (art overhaul A6): the demo built with Lantern as its art (tools/build.mjs --demo --art lantern; with --file, give
 * such a build); the boot check then wants data-art="lantern" (from the build, never from ?art=).
 *
 * Without --file it always builds this worktree's demo (tools/build.mjs --demo) fresh to /tmp/tbwcr-<worktree folder>/demo.html first
 * (the old file is deleted before the build; a missing or older-than-a-minute file after the build is an error).
 * The page is opened with URL switches (?legacy=0&dev=1&debug=1&seed=5&classic=1&mock=1&demo=0&art=current): the demo build
 * must read none of them. Then: two campaigns of --runs runs each (classes in turn), the first from a fresh page, the second
 * after Settings > Start over. Every run is played by the engine's autoplay (the UI's AUTO step, instant speed) from hero
 * select to the summary. Checks:
 *   - every run ends at the demo-end screen (outcome demo: the demo block, at most DEMO_END_MAX_WORDS words, Next run and
 *     Legacy hall buttons, no Oruvath line, no play-time line, no Seed row) or by death (the normal summary, no demo block);
 *     at least one run per campaign reaches the demo-end screen
 *   - the view never shows zone 3 or later, the Camp or a boss fight
 *   - hero select: no Seed field, no mode chip; no Dev menu element; the backquote key opens nothing; the art and theme are
 *     today's (no data-art / data-theme on <html>); a Hunter shows no Stormhawk
 *   - the Legacy hall lists exactly seven cards and no level-20 wing
 *   - Start over: the profile is new (no runs, no Legacy points, no heroes), and the next run is the guided one
 *   - text logic (hand-off content-2026-11-25 L1, L3, L4; D186, R5-1 item 1): no Furnace meter, first-map note or "Overspend"
 *     sentence at the first hub, and no Furnace card on the demo-end screen; the hall's five stat and kit cards read one rank; Settings has no
 *     "Engine: ... build ..." line
 *   - demo.md 1.2a (R2-1, draft): on zone 2's map the header shows the progress chip and the Bell button reads "End the demo
 *     run" / "End this run early" with its own look (class demoexit); one extra run leaves zone 2 early by that button and
 *     its confirm: outcome left, the early-leave head ("left ... early", no demo block, no "made it through")
 *   - demo.md 3.3 (R3-2, draft): a hero's first run on the profile shows no "Since last run" line at the start camp; a later
 *     run of a hero that gained levels shows "Since last run: +N level(s)..."; no hub or map shows the retired zone line
 *   - R5-2b C (draft): with two fights won in zone 2 the header chip names the finale's boss and the Bell reads "Face <boss>";
 *     a run that reaches the demo end fights the finale (combat kind finale, autoplay paused for it at 1x) and its demo-end
 *     screen opens with the epilogue ("The causeway lamps burn again ..."), not "made it through", and the Legacy line
 *     "Finale won"
 *   - R5-2b B (draft): the hall sells R.C.DEMO_HALL (Stillchime, Finer Training and Style Token in, their card lines); campaign
 *     B buys the play-changing entries its balance covers after its third run (Style Token first) and its fourth run's camp
 *     names each ("New: ...") and shows the two Bearing cards, one picked; Stillchime is on item slot 9 in its fights
 *   - R7-3 (draft): the second run of each campaign is reloaded mid-fight: the title offers it first ("Continue: <hero>, <zone>,
 *     level N" and "Your run is saved."), Continue lands it in the same fight round with the same engine state and the
 *     welcome ("Welcome back"), and the run goes on to its end
 *   - storage: every key the page wrote starts with tbwcr.demo.
 *   - no request besides the file, no console error or page error; the file holds no <a href> and no window.open
 * Screenshots (--shots): the demo-end screen, the Legacy hall, (R5-2b C) the finale fight's first round and (R5-2b B) the start
 * camp with the Bearing cards. Exit 1 on any failure.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { REPO, BUILD_DIR } from './build-path.mjs';
import * as R from '../../src/rules.js';

const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const QUIET = args.includes('--quiet');
// art overhaul A6: a demo build with Lantern as its art. Since A7 (D200, src/build-flags.js ART_DEFAULT 'lantern') every demo build
// plays Lantern, so the flag only names the file; no --art is passed to the builder
const LANTERN = true; void args.includes('--lantern');
const RUNS = Number(arg('--runs', '4'));
const [W, H] = arg('--size', '1366x768').split('x').map(Number);
const SHOTS = arg('--shots', path.join(BUILD_DIR, 'demo-shots'));
let FILE = arg('--file', null);
if (!FILE) {
  FILE = path.join(BUILD_DIR, LANTERN ? 'demo-lantern.html' : 'demo.html');
  fs.rmSync(FILE, { force: true }); // never test an earlier file: a failed build leaves nothing behind
  const r = spawnSync(process.execPath, [path.join(REPO, 'tools/build.mjs'), '--demo', '--out', FILE, '--quiet', ], { cwd: REPO, encoding: 'utf8' });
  if (r.status !== 0) { console.error(`demo build failed:\n${r.stdout}${r.stderr}`); process.exit(2); }
  if (!fs.existsSync(FILE) || Date.now() - fs.statSync(FILE).mtimeMs > 60000) { console.error(`demo build did not write a fresh ${FILE}`); process.exit(2); }
}
FILE = path.resolve(FILE);
fs.mkdirSync(SHOTS, { recursive: true });
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const log = (...x) => { if (!QUIET) console.log(...x); };
const fails = [];
const check = (ok, what) => { if (!ok) { fails.push(what); console.log(`FAIL ${what}`); } };

// the file itself (A8): no link and no window.open anywhere in the built page
const html = fs.readFileSync(FILE, 'utf8');
check(!/<a\s[^>]*href/i.test(html), 'the built file holds an <a href>');
check(!/window\.open\s*\(/.test(html), 'the built file calls window.open');
const urls = [...html.matchAll(/https?:\/\/[^\s'"`)<]+/g)].map((m) => m[0]);
const urlsOther = urls.filter((u) => u !== 'http://www.w3.org/2000/svg');
check(urlsOther.length === 0, `the built file holds URLs other than the SVG namespace: ${[...new Set(urlsOther)].slice(0, 5).join(', ')}`);
log(`file: ${FILE} (${Math.round(fs.statSync(FILE).size / 1024)} KB); URL strings: ${urls.length} (all the SVG namespace identifier, never fetched)`);

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: W, height: H } });
const page = await context.newPage();
const errors = [];
const requests = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('request', (r) => { if (!r.url().startsWith('file://') && !r.url().startsWith('data:')) requests.push(r.url()); });
const url = `${pathToFileURL(FILE).href}?legacy=0&dev=1&debug=1&seed=5&classic=1&mock=1&demo=0&art=current&theme=lantern&speed=1&guide=0`;
await page.goto(url);
await page.waitForFunction(() => !!window.__ui, null, { timeout: 20000 });
const idle = () => page.evaluate(() => window.__ui.idle());
await page.evaluate(() => { const s = window.__ui.settings; s.set('speed', 0); s.set('skipTravel', true); s.set('autoDelay', 0); });

// A6, A7: the URL switches did nothing; nothing for developers
const boot = await page.evaluate(() => ({
  mode: window.__ui.mode, seed: window.__ui.view().seed, phase: window.__ui.view().phase, mapMode: window.__ui.view().mapMode,
  art: document.documentElement.dataset.art || null, theme: document.documentElement.dataset.theme || null,
  seedField: !!document.querySelector('#create .seedf, #create input.seed'), modeChip: !!document.querySelector('#create .modechip'),
  dev: !!document.querySelector('.devmenu, #devmenu, [class*="devmenu"], #dev-menu, .dm-tab, .dm-win'), guide: window.__ui.view().meta && window.__ui.view().meta.guided,
  canDebug: window.__ui.canDebug,
}));
log('boot', JSON.stringify(boot));
check(boot.mode === 'engine', 'mock engine in the demo');
check(boot.seed !== 5, '?seed=5 was read');
check(boot.mapMode === 'expedition', '?classic=1 was read');
check(boot.art === 'lantern' && !boot.theme, 'the demo build does not play Lantern, its default since D200 (or ?art=current or ?theme= was read)');
check(!boot.seedField && !boot.modeChip, 'hero select shows a Seed field or the mode chip');
check(!boot.dev, 'a Dev menu element is on the page');
check(boot.guide === true, '?guide=0 was read (the guided first run is not offered on a new profile)');
await page.keyboard.press('Backquote'); await idle();
check(!(await page.evaluate(() => window.__ui.devOpen())), 'the backquote key opened the Dev menu');
const devOp = await page.evaluate(() => window.__ui.dev('give', { gold: 100 }));
check(!devOp || devOp.ok === false, 'a dev op ran in the demo');
check(!(await page.evaluate(() => /\bSeed\b/.test(document.body.innerText))), 'hero select shows the word Seed');

const CLASSES = ['rogue', 'mage', 'hunter'];
let shotEnd = false; let shotHall = false; let shotFinale = false; let hubTip = null; let hubSaid = false; const signs = {}; const signLines2 = new Set(); const z2bell = []; // signLines2 (R6-5): every zone 2 sign line seen
const finales = []; // R5-2b C: per run that met the finale: { held (autoplay paused for it), kind, title }; R7-7: held = the first Deathblow the player's, after = then the finale's hold
const heads = []; // R7-7: the demo end's heading per run that reached it ('cleared' below the cap, 'end' at it)
let bought = []; // R5-2b B: the play-changing entries campaign B bought before its fourth run
const playSeen = []; // R5-2b B: what a run after the purchase showed: { run, bears, sel, news, chime }
let shotCamp = false; // R5-2b B: the start camp with the Bearing cards
const finChips = []; // R5-2b C: zone 2's header and Bell while the finale is open
let heroPrev = {}; // R3-2: per class, the hero's level at the start and the end of its last run on this profile
/**
 * D186 (R5-1 item 1, draft): the demo shows no Furnace: the meter (#heat) and its first-map note are never visible. Returns
 * 'hidden', or what the meter shows when it is on screen (a failure). hubSaid: the old Overspend sentence was on screen.
 */
const FURNACE_SENTENCE = 'Overspend and fights pay more';
async function heatTipText() {
  hubSaid = hubSaid || await page.evaluate((t) => document.body.innerText.includes(t), FURNACE_SENTENCE);
  return page.evaluate(() => { const v = (sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.closest('.hidden') ? e.innerText : null; }; return v('#heat') || v('#heat-intro') || 'hidden'; });
}
/**
 * R7-3 (draft): reload the page mid-run and continue: the title's saved-run panel, the same engine state and fight round after
 * Continue, the welcome. Records { n, zone, round } in `reloads`.
 */
const reloads = [];
async function reloadAndContinue(n) {
  const before = await page.evaluate(() => window.__ui.state());
  const v0 = await page.evaluate(() => { const v = window.__ui.view(); return { round: v.combat ? v.combat.round : null, zone: v.zone ? v.zone.name : null }; });
  await page.reload(); await page.waitForFunction(() => !!window.__ui, null, { timeout: 20000 }); await idle();
  // the Lantern title beat (A3) hides the panels until the camera has tilted down (campaign B plays at 1x after Start over)
  await page.waitForSelector('#create:not(.intro)', { timeout: 15000 }).catch(() => null);
  const t = await page.evaluate(() => { const box = document.querySelector('#create .resume'); const vis = !!box && box.getClientRects().length > 0; return { phase: window.__ui.view().phase, vis, cards: [...document.querySelectorAll('#create .ccard')].some((e) => e.getClientRects().length > 0), go: vis ? box.querySelector('.rs-go').innerText.trim() : '', saved: vis ? box.querySelector('.rs-saved').innerText.trim() : '' }; });
  check(t.phase === 'CREATE' && t.vis && !t.cards && /^Continue: .+, level \d+$/.test(t.go) && t.go.includes(`, ${v0.zone}, `) && t.saved === 'Your run is saved.', `run ${n}: after a reload the title offers the run first: ${JSON.stringify(t)}`);
  await page.locator('#create .resume .rs-go').click(); await idle();
  const after = await page.evaluate(() => window.__ui.state());
  const v1 = await page.evaluate(() => { const v = window.__ui.view(); return { round: v.combat ? v.combat.round : null, auto: !!v.autoplay }; });
  const ban = await page.evaluate(() => { const b = document.querySelector('#banner'); return b.classList.contains('welcome') ? b.innerText.replace(/\s+/g, ' ').trim() : ''; });
  check(after === before && v1.round === v0.round && !v1.auto, `run ${n}: Continue lands in the same fight (round ${v0.round} -> ${v1.round}) with the same engine state`);
  check(/^welcome back /i.test(ban), `run ${n}: the welcome after Continue: "${ban}"`);
  reloads.push({ n, zone: v0.zone, round: v0.round });
  log(`  run ${n}: reloaded in ${v0.zone}, round ${v0.round}: ${t.go} | ${ban}`);
}
async function oneRun(n, cls, reloadMid = false) {
  await page.locator(`#create .ccard[data-cls="${cls}"]`).click(); await idle();
  if (cls === 'hunter') check(!(await page.evaluate(() => [...document.querySelectorAll('#create .pets .pet .pn')].some((x) => /stormhawk/i.test(x.textContent)))), 'hero select offers Stormhawk');
  await page.getByRole('button', { name: 'Enter the world' }).click(); await idle();
  let maxZone = 0; let steps = 0; let since; let zline = false; let finale = null;
  for (; steps < 6000; steps++) {
    const v = await page.evaluate(() => { const x = window.__ui.view(); const bt = document.querySelector('#heat .ht-boss'); return { phase: x.phase, z: x.zone ? x.zone.idx : 0, camp: !!(x.zone && x.zone.camp), boss: !!(x.combat && x.combat.isBoss), bossTxt: bt ? bt.textContent.trim() : '' }; });
    if (v.phase === 'SUMMARY') break;
    if (v.bossTxt) { check(false, `run ${n}: the Furnace meter shows "${v.bossTxt}" in the demo`); }
    if (v.phase === 'ZONE_HUB' && !hubTip) hubTip = await heatTipText();
    // demo.md 3.3 (R3-2, draft): the start camp's "Since last run" line; the retired zone line on no hub or map
    // (read once the start camp's head is drawn: the first PREP step can come before its render)
    if (v.phase === 'PREP' && since === undefined) {
      await page.waitForSelector('#prep .pp-head', { timeout: 5000 }).catch(() => null);
      since = await page.evaluate(() => { const e = document.querySelector('#prep .pp-since'); return e ? e.textContent : null; });
      // R5-2b B (draft): after the purchase, the camp names the new entries and shows the Bearing cards (one picked)
      if (bought.length) {
        const x = await page.evaluate(() => ({ bears: document.querySelectorAll('#prep .pp-bear').length, sel: document.querySelectorAll('#prep .pp-bear.sel').length, news: [...document.querySelectorAll('#prep .pp-new')].map((e) => e.textContent) }));
        playSeen.push({ run: n, ...x, chime: null });
        if (x.bears && !shotCamp) { await page.screenshot({ path: path.join(SHOTS, `camp-bearings-${W}x${H}.png`) }); shotCamp = true; }
      }
    }
    // R5-2b B: Stillchime on item slot 9 in a fight of a run after its purchase
    if (bought.includes('hushbell') && playSeen.length && playSeen[playSeen.length - 1].run === n && playSeen[playSeen.length - 1].chime === null && v.phase !== 'PREP') {
      const ch = await page.evaluate(() => { const x = window.__ui.view(); if (!x.combat || x.combat.over) return null; return { id: x.player.itemBar[1], left: (x.legal.items[1] || {}).chime ? x.legal.items[1].chime.left : null }; });
      if (ch) playSeen[playSeen.length - 1].chime = ch;
    }
    if ((v.phase === 'ZONE_HUB' || v.phase === 'MAP') && !zline) zline = await page.evaluate(() => /The zone matches your level/.test(document.body.innerText) || !!document.querySelector('.zmatch'));
    // demo blind round 1 C (draft): the Roads' signs name the goal: "Next zone" in zone 1, "End of the demo" in zone 2
    // A6: the last chart seen in each zone counts. With Lantern on, one run read zone 1's signs at zone 2's first MAP step
    // (a chart not yet built again); zone 2's chart itself reads "End of the demo" in both looks
    if (v.phase === 'MAP') {
      // R6-5 (draft): a sign's head is its Road's own name, its lines where it leads (zone 2: win N fights first, then the finale)
      const ws = await page.evaluate(() => { const mv = window.__ui.view().zone.exp; return [...document.querySelectorAll('#screens .expmap .xroad .xsign')].map((g) => ({ b: g.querySelector('b').textContent.trim(), lines: [...g.querySelectorAll('i')].map((x) => x.textContent.trim()), names: mv.roadNames })); });
      if (ws.length) { signs[v.z] = ws; if (v.z === 2) for (const w of ws) signLines2.add(w.lines.join(' ')); }
    }
    // R5-2b C (draft): zone 2's map with the finale open: the chip names its boss, the Bell reads "Face Gulmar"
    if (v.phase === 'MAP' && v.z === 2 && finChips.length < 4) {
      const x = await page.evaluate(() => { const de = window.__ui.view().zone.exp && window.__ui.view().zone.exp.demoExit; if (!de || !de.finale || !de.finale.open) return null; const t = document.querySelector('#screens .expmap .mhead .title'); if (!t || t.textContent !== window.__ui.view().zone.name) return null; const b = document.querySelector('#screens .expmap .mhead [data-leave="RING_BELL"]'); const c = document.querySelector('#screens .expmap .mhead .demoprog'); return { chip: c ? c.textContent : null, bell: b ? b.textContent : null }; });
      if (x) finChips.push(x);
    }
    // demo.md 1.2a: zone 2's map: the progress chip and the Bell's own label and look
    if (v.phase === 'MAP' && v.z === 2 && z2bell.length < 6) {
      // sampled once the map screen shows zone 2 (its header title is zone 2's name; it is rebuilt after the travel animation)
      const x = await page.evaluate(() => { const t = document.querySelector('#screens .expmap .mhead .title'); if (!t || t.textContent !== window.__ui.view().zone.name) return null; const b = document.querySelector('#screens .expmap .mhead [data-leave="RING_BELL"]'); const c = document.querySelector('#screens .expmap .mhead .demoprog'); return { chip: c ? c.textContent : null, bell: b ? b.textContent : null, cls: b ? b.className : '' }; });
      if (x) z2bell.push(x);
    }
    maxZone = Math.max(maxZone, v.z);
    if (v.z > 2 || v.camp || v.boss || v.phase === 'CAMP' || v.phase === 'BOSS') { check(false, `run ${n}: zone ${v.z}, camp ${v.camp}, boss ${v.boss}`); break; }
    // R5-2b C (draft): the finale fight: its kind, its title (the boss), and autoplay waiting for the player (the hold banner).
    // Autoplay is switched on just before the step that starts it (a Road or the Bell with the finale open: autoplay's next
    // choice), outside a fight, so the fight starts under autoplay as a player's would (autoplay switched on inside a fight
    // gives that fight to autoplay, R4-2); it must wait for the player (D183's dungeon boss rule); then off again (the
    // campaign plays by AUTO steps)
    if (!finale) {
      const f = await page.evaluate(() => { const x = window.__ui.view(); const c = x.combat; if (!c || c.kind !== 'finale' || c.over) return null; return { kind: c.kind, title: c.title, round: c.round, auto: !!x.autoplay }; });
      if (f) {
        finale = f;
        const heldNow = () => page.evaluate(() => { const a = window.__ui.autoHeld(); const el = document.querySelector('#autohold'); const g = document.querySelector('#actionbar .ctrl .letgo'); return { kind: a ? a.kind : null, line: el && !el.classList.contains('hidden') ? el.innerText : '', letgo: !!g && !g.classList.contains('hidden'), over: !!(window.__ui.view().combat && window.__ui.view().combat.over) || !window.__ui.view().combat }; });
        // R7-7 (draft): Gulmar's first Deathblow is the player's: held with no "Let autoplay play" (the banner names the answer)
        const held = await heldNow();
        finale.held = held.kind === 'finaleDb' && !held.letgo && /Deathblow is yours/.test(held.line);
        if (!shotFinale) { await page.screenshot({ path: path.join(SHOTS, `finale-fight-${W}x${H}.png`) }); shotFinale = true; }
        // the player plays to it (autoplay's choice sent as the player's step); after it, the finale's hold with its button
        for (let i = 0; i < 12 && (await heldNow()).kind === 'finaleDb'; i++) { await page.evaluate(() => window.__ui.act({ type: 'AUTO' })); await idle(); }
        const after = await heldNow();
        finale.after = (after.kind === 'finale' && after.letgo && /last fight of the demo/.test(after.line)) || after.over;
        if (f.auto) { await page.evaluate(() => window.__ui.act({ type: 'SET_AUTOPLAY', on: false })); await idle(); }
      } else if (v.phase === 'MAP' && v.z === 2) {
        const due = await page.evaluate(() => { const x = window.__ui.view(); const de = x.zone && x.zone.exp && x.zone.exp.demoExit; const a = window.__ui.autoChoice(); const t = a && a.type === 'ENGINE' ? a.action.type : a && a.type; return !!(de && de.finale && de.finale.open) && !x.autoplay && (t === 'TAKE_ROAD' || t === 'RING_BELL'); });
        if (due) { await page.evaluate(() => window.__ui.act({ type: 'SET_AUTOPLAY', on: true })); await idle(); }
      }
    }
    // R7-3 (draft): the reload-and-continue step, once, mid-fight (not the finale: its own checks follow it)
    if (reloadMid && v.phase === 'NODE' && await page.evaluate(() => { const c = window.__ui.view().combat; return !!(c && !c.over && c.round >= 2 && c.kind !== 'finale'); })) { reloadMid = false; await reloadAndContinue(n); }
    const r = await page.evaluate(() => window.__ui.act({ type: 'AUTO' }));
    await idle();
    if (r && r.ok === false && /Nothing to do/.test(r.error || '')) break;
  }
  await idle();
  // the summary screen may wait for a banner or overlay of the run's last step
  await page.waitForSelector('.summary .sfoot button', { timeout: 15000 }).catch(() => null);
  const out = await page.evaluate(() => {
    const v = window.__ui.view(); const s = v.summary || {};
    const block = document.querySelector('.summary .demoend');
    const kv = [...document.querySelectorAll('.summary dl.kv dt')].map((x) => x.textContent);
    return {
      phase: v.phase, outcome: s.outcome, demo: !!s.demo, block: !!block, text: block ? block.innerText : '', kv,
      next: !!document.querySelector('.summary [data-demo="next"]'), hall: !!document.querySelector('.summary [data-demo="hall"]'),
      seedWord: /\bSeed\b/.test(document.querySelector('.summary') ? document.querySelector('.summary').innerText : ''),
      hero: s.hero ? s.hero.level : null, from: s.hero ? s.hero.from : null,
      finaleLine: /Finale won/.test(document.querySelector('.summary') ? document.querySelector('.summary').innerText : ''),
      cap: s.cap === 'demo', // R7-7: the hero at the demo's highest level
    };
  });
  const words = (out.text.match(/[A-Za-z0-9][\w'’-]*/g) || []).length;
  log(`run ${n} ${cls}: ${out.outcome} after ${steps} steps, max zone ${maxZone}, hero ${out.hero}, demo block ${out.block} (${words} words)${since ? `; camp: ${since}` : ''}`);
  check(!zline, `run ${n}: the retired zone line ("The zone matches your level") shows on a hub or map`);
  // R3-2: a hero's second run on the page (classes in turn) says what grew since its last start; its first run says nothing
  const prev = heroPrev[cls];
  if (!prev) check(!since, `run ${n}: the first run of the ${cls} shows "${since}"`);
  else if (prev.to > prev.from) check(new RegExp(`^Since last run: \\+${prev.to - prev.from} levels?`).test(since || ''), `run ${n}: the ${cls} went from level ${prev.from} to ${prev.to} last run, the camp says "${since}"`);
  heroPrev[cls] = { from: out.from, to: out.hero };
  check(out.phase === 'SUMMARY', `run ${n}: no summary`);
  check(['demo', 'death', 'left'].includes(out.outcome), `run ${n}: outcome ${out.outcome}`);
  check(!out.kv.includes('Oruvath') && !out.kv.includes('Play time') && !out.kv.includes('Seed') && !out.seedWord, `run ${n}: Oruvath, Play time or Seed on the summary (${out.kv.join(', ')})`);
  if (out.outcome === 'demo') {
    check(out.block && out.next && out.hall, `run ${n}: the demo-end screen lacks its block or buttons`);
    // R5-2b C (draft): the demo end is the finale won: the run met him, and the screen opens with the epilogue
    finales.push(finale);
    check(!!finale && finale.title === 'Gulmar the Lampdrinker', `run ${n}: the demo end without the finale fight (${JSON.stringify(finale)})`);
    check(/^The causeway lamps burn again\. Past them the road climbs to /.test(out.text.replace(/^(End of the demo|Greywater Fens cleared)\s*/, '')) && !/made it through/.test(out.text), `run ${n}: the demo-end screen lacks the epilogue: ${out.text.slice(0, 160)}`);
    // R7-7 (design 5.4, draft): below the demo's last hero level the run end is a zone cleared and the demo goes on
    if (out.cap) check(/^End of the demo\n/.test(out.text) && !/The demo goes on/.test(out.text), `run ${n}: at the cap the heading is "End of the demo": ${out.text.slice(0, 120)}`);
    else check(/^Greywater Fens cleared\n/.test(out.text) && /The demo goes on\. Next: level \d+ brings /.test(out.text), `run ${n}: below the cap the heading is "Greywater Fens cleared" and the demo goes on: ${out.text.slice(0, 200)}`);
    heads.push(out.cap ? 'end' : 'cleared');
    check(out.finaleLine, `run ${n}: the summary lacks the Legacy line "Finale won"`);
    check(words <= R.C.DEMO_END_MAX_WORDS, `run ${n}: the demo block has ${words} words (at most ${R.C.DEMO_END_MAX_WORDS})`);
    // R3-6 (draft; blind round 3 s0361, third report): the demo-end screen's Furnace card is whole at 1366x768: the body does not scroll
    // (its last line was cut off by it) and the Furnace card ends above the buttons' row
    // A6b (blind round 6): the demo end's entrance at 1x (replayed here; the campaign plays at Instant, which skips it) ends with
    // the whole panel in view (its keyframes once held it half off the left edge under Lantern)
    const inView = await page.evaluate(async () => {
      const s = document.querySelector('.summary'); if (!s) return null;
      const root = document.documentElement; const still = root.classList.contains('lg-still'); root.classList.remove('lg-still');
      s.classList.remove('lg-in'); void s.offsetWidth; s.classList.add('lg-in');
      await new Promise((r) => setTimeout(r, 1800));
      const q = s.getBoundingClientRect(); if (still) root.classList.add('lg-still');
      return { left: Math.round(q.left), right: Math.round(q.right), w: innerWidth };
    });
    check(!inView || (inView.left >= 0 && inView.right <= inView.w), `run ${n}: the demo-end panel ends its entrance off the screen: ${JSON.stringify(inView)}`);
    if (H <= 800) {
      const fit = await page.evaluate(() => {
        // D186: no heat card in the demo; the last card of the body is checked
        const b = document.querySelector('.summary .sbody'); const f = document.querySelector('.summary .sbody > .card:last-child'); const foot = document.querySelector('.summary .sfoot');
        const last = f ? f.lastElementChild : null; const lr = last ? last.getBoundingClientRect() : null; const fr = foot ? foot.getBoundingClientRect() : null;
        return { cards: [...document.querySelectorAll('.summary .sbody > .card')].map((c) => Math.round(c.getBoundingClientRect().height)), scroll: b ? b.scrollHeight : null, client: b ? b.clientHeight : null, lastBottom: lr ? Math.round(lr.bottom) : null, footTop: fr ? Math.round(fr.top) : null };
      });
      check(fit.scroll != null && fit.scroll <= fit.client + 1 && fit.lastBottom != null && fit.lastBottom <= fit.footTop, `run ${n}: the demo-end screen's body scrolls (its last card is cut): ${JSON.stringify(fit)}`);
      check(!(await page.$('.summary .heatcard')), `run ${n}: D186: the demo-end screen shows no Furnace card`);
    }
    if (!shotEnd) { await page.screenshot({ path: path.join(SHOTS, `demo-end-${W}x${H}.png`) }); shotEnd = true; log(`  demo block: ${out.text.replace(/\n/g, ' | ')}`); }
    // demo blind round 1 D: "Same hero" is on the demo-end screen too; used once, it starts the next run at the start camp
    check(await page.locator('.summary [data-same]').count() === 1, `run ${n}: no Same hero button on the demo-end screen`);
    await page.locator('.summary [data-demo="next"]').click();
  } else {
    check(await page.locator('.summary [data-same]').count() === 1, `run ${n}: no Same hero button on the summary`);
    check(!out.block, `run ${n}: a death shows the demo block`);
    // demo blind round 2 R2-5: the same buttons as the demo end ("Choose a hero" was "Begin a new run")
    check(await page.locator('.summary [data-end="hero"]').count() === 1 && await page.locator('.summary [data-end="hall"]').count() === 1, `run ${n}: the death summary lacks the demo end's buttons`);
    await page.locator('.summary [data-end="hero"]').click();
  }
  await idle();
  check((await page.evaluate(() => window.__ui.view().phase)) === 'CREATE', `run ${n}: not back at hero select`);
  return out.outcome;
}
async function hall() {
  await page.locator('#create .bottom .echoes').click(); await idle();
  const h = await page.evaluate(() => ({ cards: [...document.querySelectorAll('#meta .mcard:not(.wing)')].map((x) => x.dataset.id), wing: document.querySelectorAll('#meta .mcard.wing').length }));
  log(`hall: ${h.cards.join(', ')} (wing cards ${h.wing})`);
  check(h.cards.length === R.C.DEMO_HALL.length && R.C.DEMO_HALL.every((id) => h.cards.includes(id)), `the hall lists ${h.cards.join(', ')}`);
  check(h.wing === 0, 'the hall shows the level-20 wing');
  // L3: the five stat and kit entries read one rank: the card's line and the tooltip's long line, as the hand-off gives them
  // (R5-2b B: the ones the hall still sells), and the play-changing entries' cards (draft)
  const ONE = {
    vigor: ['+3 % max health', 'Every hero starts with 3 % more maximum health.'],
    edge: ['+2 % Power', 'Every hero has 2 % more Power: more damage from every attack and spell.'],
    quick_study: ['+5 % experience', 'Every hero earns 5 % more experience: levels come sooner.'],
    pockets: ['+8 bag slots', 'Your bags hold 8 more items.'],
    quartermaster: ['+2 camp points', 'On the expedition map you have two more camp points to spend at the start camp.'],
    hushbell: ['Start with Stillchime: stop one wind-up a zone', 'Every run starts with Stillchime on item slot 9.'],
    lesson: ['A finer answer to wind-ups for each class', 'Each hero learns its class\'s finer answer to a wind-up'],
    bearing: ['Pick one of two Bearings at every start camp', 'At every start camp you pick one of your class\'s two Bearings for the run'],
  };
  for (const [id, [short, long]] of Object.entries(ONE).filter(([x]) => R.C.DEMO_HALL.includes(x))) {
    const fx = page.locator(`#meta .mcard[data-id="${id}"] .mc-fx`);
    const card = (await fx.innerText()).replace(/\s+/g, ' ').trim();
    await fx.hover(); const tt = (await page.getByRole('tooltip').innerText()).replace(/\s+/g, ' ');
    await page.mouse.move(2, 2);
    check(card === short && tt.includes(long) && !/per rank|each rank|rank I\b|in all/.test(`${card} ${tt}`), `hall card ${id}: "${card}" / "${tt}" (want "${short}" / "${long}")`);
  }
  if (!shotHall) { await page.screenshot({ path: path.join(SHOTS, `demo-hall-${W}x${H}.png`) }); shotHall = true; }
  await page.keyboard.press('Escape'); await idle();
}
/**
 * R5-2b B (draft): buy the play-changing entries the balance covers, Style Token first (the camp's Bearing cards), then
 * Finer Training and Stillchime, by the hall's own Buy buttons. Returns the ids bought.
 */
async function buyPlay() {
  await page.locator('#create .bottom .echoes').click(); await idle();
  const got = [];
  for (const id of ['bearing', 'lesson', 'hushbell']) {
    const b = page.locator(`#meta .mcard[data-id="${id}"] button.buy`);
    if (!(await b.count())) continue;
    const ok = await page.evaluate((x) => { const o = window.__ui.view().meta.offers.find((y) => y.id === x); return !!(o && o.available && o.affordable); }, id);
    if (!ok) continue;
    await b.click(); await idle(); await page.waitForTimeout(400);
    if (await page.evaluate((x) => (window.__ui.view().meta.offers.find((y) => y.id === x) || {}).rank > 0, id)) got.push(id);
  }
  await page.keyboard.press('Escape'); await idle();
  log(`bought: ${got.join(', ') || 'nothing'} (Legacy left ${await page.evaluate(() => window.__ui.view().meta.echoes)})`);
  return got;
}
async function campaign(label) {
  const outs = [];
  for (let i = 0; i < RUNS; i++) {
    // R5-2b B: in campaign B, after its third run, the play-changing entries; its fourth run shows them (oneRun's `bought`)
    if (label === 'B' && i === 3) bought = await buyPlay();
    outs.push(await oneRun(`${label}.${i + 1}`, CLASSES[i % 3], i === 1)); // R7-3: the second run is reloaded mid-fight
  }
  check(outs.includes('demo'), `campaign ${label}: no run reached the demo-end screen (${outs.join(', ')})`);
  if (outs.length > 1) await hall();
  return outs;
}
const c1 = await campaign('A');
// L1: the meter's tooltip at the first hub
log(`hub tooltip: ${hubTip && hubTip.replace(/\n/g, ' | ').slice(0, 160)}`);
check(hubTip === 'hidden' && !hubSaid, `D186: no Furnace meter, note or Overspend sentence in the demo (meter: "${hubTip}", sentence seen: ${hubSaid})`);
log(`road signs: ${JSON.stringify(signs)}`);
check(!!signs[1] && signs[1].length && signs[1].every((x) => x.names.includes(x.b) && /^→ \S/.test(x.lines[0] || '') && !/demo/i.test(x.lines[0])), `R6-5: zone 1's Road signs name their Road and the zone they lead to: ${JSON.stringify(signs[1] && signs[1].map((x) => [x.b, x.lines]))}`);
check(!!signs[2] && new Set(signs[2].map((x) => [x.b, ...x.lines].join(' '))).size === signs[2].length && signs[2].every((x) => x.names.includes(x.b)), `R6-5: zone 2's signs name their Roads, each its own text: ${JSON.stringify(signs[2] && signs[2].map((x) => [x.b, x.lines]))}`);
check([...signLines2].some((t) => /Win \d+ fights? here/.test(t)) && [...signLines2].some((t) => /the last fight/.test(t)), `R6-5: zone 2's signs say "win N fights" first, then the finale: ${JSON.stringify([...signLines2])}`);
const before = await page.evaluate(() => window.__ui.view().meta);
// Start over (demo.md 2.4): Settings, two clicks
await page.evaluate(() => window.__ui.openWin('settings')); await idle();
const setText = await page.evaluate(() => document.querySelector('#win-settings').innerText);
check(!/Engine:|\bbuild\b/i.test(setText), `Settings shows the engine and build line: ${setText.replace(/\n/g, ' | ').slice(-120)}`);
const so = page.locator('#win-settings [data-startover]');
check(await so.count() === 1, 'Settings has no Start over');
await so.click(); await so.click(); await idle();
const after = await page.evaluate(() => { const m = window.__ui.view().meta; return { phase: window.__ui.view().phase, runs: m.runs, legacy: m.echoes, heroes: (m.heroes || []).filter(Boolean).length, guided: m.guided }; });
log(`start over: before runs ${before.runs}, Legacy ${before.echoes}; after ${JSON.stringify(after)}`);
check(after.phase === 'CREATE' && after.runs === 0 && after.legacy === 0 && after.heroes === 0 && after.guided === true, 'Start over did not give a new profile with the guided run');
heroPrev = {}; // a new profile: no hero has a last run
const c2 = await campaign('B');
// demo.md 1.2a (R2-1, draft): the zone 2 Bell before three wins, then an early leave by it
log(`zone 2 map (chip, Bell): ${JSON.stringify(z2bell.slice(0, 3))}`);
// R5-2b C (draft): with two fights won the chip names the finale's boss and the Bell reads "Face Gulmar"
check(z2bell.length > 0 && z2bell.every((x) => x.chip && (/^Demo end/.test(x.chip) || /^Gulmar the Lampdrinker holds the causeway out\./.test(x.chip))), `zone 2's map lacks the demo end chip: ${JSON.stringify(z2bell.slice(0, 2))}`);
check(z2bell.filter((x) => x.bell).every((x) => /demoexit/.test(x.cls) && /^(End (the demo run|this run early)|Face Gulmar)$/.test(x.bell.trim())), `zone 2's Bell button: ${JSON.stringify(z2bell.filter((x) => x.bell).slice(0, 2))}`);
log(`finale fights met by runs that reached the demo end: ${JSON.stringify(finales)}`);
log(`zone 2 with the finale open (chip, Bell): ${JSON.stringify(finChips.slice(0, 2))}`);
check(finChips.length > 0 && finChips.every((x) => /^Gulmar the Lampdrinker holds the causeway out\. Beat him to finish the demo\./.test(x.chip || '') && (!x.bell || x.bell.trim() === 'Face Gulmar')), `zone 2 with the finale open: ${JSON.stringify(finChips.slice(0, 2))}`);
check(finales.length > 0 && finales.every((f) => f && f.held), `autoplay did not wait for the player's Deathblow in the finale (R7-7): ${JSON.stringify(finales)}`);
check(finales.length > 0 && finales.every((f) => f && f.after), `after Gulmar's first Deathblow the finale's hold with "Let autoplay play" did not come (R7-7): ${JSON.stringify(finales)}`);
// R5-2b B (draft): the run after the purchase showed what was bought
log(`hall purchase (campaign B): ${JSON.stringify(bought)}; seen: ${JSON.stringify(playSeen)}`);
if (bought.length) {
  const x = playSeen[0] || {};
  check(!!playSeen.length, 'no start camp after the purchase');
  if (bought.includes('bearing')) check(x.bears === 2 && x.sel === 1, `Style Token: the camp shows ${x.bears} Bearing cards, ${x.sel} picked (want 2, 1)`);
  for (const id of bought) check((x.news || []).some((l) => l.startsWith(`New: ${{ hushbell: 'Stillchime', lesson: 'Finer Training', bearing: 'Style Token' }[id]}.`)), `the camp does not name the new ${id}: ${JSON.stringify(x.news)}`);
  if (bought.includes('hushbell')) check(!!x.chime && x.chime.id === 'hushbell' && x.chime.left >= 0, `Stillchime is not on item slot 9 in a fight: ${JSON.stringify(x.chime)}`);
}
async function earlyRun(cls) {
  await page.locator(`#create .ccard[data-cls="${cls}"]`).click(); await idle();
  await page.getByRole('button', { name: 'Enter the world' }).click(); await idle();
  for (let i = 0; i < 6000; i++) {
    const v = await page.evaluate(() => { const x = window.__ui.view(); return { phase: x.phase, z: x.zone ? x.zone.idx : 0 }; });
    if (v.phase === 'SUMMARY' || (v.phase === 'MAP' && v.z === 2)) break;
    if (v.phase === 'ZONE_HUB' && v.z === 2) { await page.evaluate(() => window.__ui.act({ type: 'LEAVE_HUB' })); await idle(); continue; }
    await page.evaluate(() => window.__ui.act({ type: 'AUTO' })); await idle();
  }
  // the map screen is rebuilt after the zone travel's animation: wait for zone 2's header (its demo end chip) first
  // R7-2 item 8: zone 1 has a goal chip too (.demoprog.zgoal), so wait for zone 2's own chip
  await page.waitForSelector('#screens .expmap .mhead .demoprog:not(.zgoal)', { timeout: 15000 }).catch(() => null);
  const bell = page.locator('#screens .expmap .mhead [data-leave="RING_BELL"]');
  if (await bell.count() !== 1) {
    log(`early run (${cls}): no Bell button on zone 2's map (died, or the charge was rung in zone 1); next class`);
    if ((await page.evaluate(() => window.__ui.view().phase)) !== 'SUMMARY') await page.evaluate(() => window.__ui.act({ type: 'ABANDON_RUN' }));
    for (let i = 0; i < 400 && (await page.evaluate(() => window.__ui.view().phase)) !== 'SUMMARY'; i++) { await page.evaluate(() => window.__ui.act({ type: 'AUTO' })); await idle(); }
    await page.waitForSelector('.summary .sfoot button', { timeout: 15000 }).catch(() => null);
    await page.locator('.summary [data-end="hero"]').click().catch(() => null); await idle();
    return null;
  }
  check((await bell.innerText()).trim() === 'End this run early' && /early/.test(await bell.getAttribute('class')), `early run: the Bell reads "${await bell.innerText()}"`);
  await bell.click(); await idle();
  const ask = await page.locator('#screens .leavewarn .lw-t').innerText().catch(() => '');
  const line = await page.locator('#screens .leavewarn .lw-demo').innerText().catch(() => '');
  check(ask === 'End this run early?' && /ends this run early/.test(line), `early run: the confirm reads "${ask}" / "${line}"`);
  await page.locator('#screens .leavewarn [data-go="RING_BELL"]').click(); await idle();
  for (let i = 0; i < 400; i++) { if ((await page.evaluate(() => window.__ui.view().phase)) === 'SUMMARY') break; await page.evaluate(() => window.__ui.act({ type: 'AUTO' })); await idle(); }
  await page.waitForSelector('.summary .sfoot button', { timeout: 15000 }).catch(() => null);
  const out = await page.evaluate(() => { const s = window.__ui.view().summary || {}; const sm = document.querySelector('.summary'); return { outcome: s.outcome, left: !!document.querySelector('.summary .demoleft'), end: !!document.querySelector('.summary .demoend'), text: sm ? sm.innerText : '' }; });
  log(`early run: ${out.outcome}; head ${out.text.split('\n').slice(0, 4).join(' | ')}`);
  if (out.outcome === 'death') return out.outcome; // a Dimmed fight before the Bell killed the hero
  check(out.outcome === 'left' && out.left && !out.end && !/made it through/i.test(out.text) && /left .* early/.test(out.text), `early run: ${JSON.stringify({ ...out, text: out.text.slice(0, 200) })}`);
  await page.screenshot({ path: path.join(SHOTS, `demo-left-${W}x${H}.png`) });
  await page.locator('.summary [data-end="hero"]').click(); await idle();
  return out.outcome;
}
let early = null;
for (const cls of CLASSES) { early = await earlyRun(cls); if (early) break; }
check(early !== null, 'no early-leave run could be played (no class reached zone 2 with a Bell charge)');

// ---------------------------------------------------------------- campaign W: the autoplay player (R7-7)
/**
 * R7-7 (docs/handoffs/design-2026-12-12-r7.md 5, D209, draft): campaign W plays as the round 7 skipper did: Start over, then
 * WALK_RUNS runs of one hero (the Rogue) with Autoplay "fights and walking" at instant speed, the UI's own walking and fights.
 * At a stop the script does what that player does: a decision gets its first option (a talent point: autoplay's own pick sent
 * as the player's; a place marked hard or an early end: "Let autoplay play"; Gulmar's first Deathblow: the player's move,
 * autoplay's choice sent as the player's); a Deathblow held in a fight: the player's move; a dungeon boss or the finale after
 * its Deathblow: "Let autoplay play"; any other walking stop: Space. Counts per run, by the hold's key: decisions (walkTalent,
 * walkHard, walkEnd, finaleDb), small stops (walkReward, walkSpecial: none in the demo now) and the other stops and holds.
 * DM19 (design 5.5): 4-8 decisions and at most one small stop a run; phase 2's rumour, spell pick and traits are not built yet.
 */
const WALK_RUNS = Number(arg('--walk-runs', '4'));
const DECISIONS = new Set(['walkTalent', 'walkHard', 'walkEnd', 'finaleDb']);
const SMALL = new Set(['walkReward', 'walkSpecial']);
const walkRuns = [];
async function walkRun(n) {
  const t0 = Date.now();
  await page.locator('#create .ccard[data-cls="rogue"]').click(); await idle();
  await page.getByRole('button', { name: 'Enter the world' }).click(); await idle();
  const seen = new Map(); const counts = {}; let last = ''; let still = 0; let polls = 0; let level0 = null;
  const note = (k) => { counts[k] = (counts[k] || 0) + 1; };
  for (; polls < 9000; polls++) {
    const x = await page.evaluate(() => {
      const v = window.__ui.view(); const a = window.__ui.autoHeld(); const g = document.querySelector('#actionbar .ctrl .letgo');
      return { phase: v.phase, auto: !!v.autoplay, hold: a, letgo: !!g && !g.classList.contains('hidden'), fight: !!(v.combat && !v.combat.over), level: v.player ? v.player.level : null, tp: v.player ? v.player.talentPoints : 0, time: v.time, n: window.__ui.engineLog().length, busy: !!window.__ui.playingEvent() };
    });
    if (level0 === null && x.level != null) level0 = x.level;
    if (x.phase === 'SUMMARY') break;
    if (x.phase === 'PREP') { await page.locator('#pp-go').click().catch(() => null); await idle(); continue; }
    if (x.phase !== 'CREATE' && !x.auto && !x.hold) { await page.evaluate(() => window.__ui.act({ type: 'SET_AUTOPLAY', on: true })); await idle(); continue; }
    if (x.hold && !seen.has(x.hold.key)) { seen.set(x.hold.key, x.hold.kind); note(x.hold.kind); }
    if (x.hold) {
      const k = x.hold.kind;
      if (k === 'walkTalent' || k === 'finaleDb' || k === 'deathblow' || k === 'bell') await page.evaluate(() => window.__ui.act({ type: 'AUTO' })); // the player's move (autoplay's choice)
      else if ((k === 'boss' || k === 'finale') && x.letgo) await page.locator('#actionbar .ctrl .letgo').click().catch(() => null);
      else if (k.startsWith('walk')) await page.keyboard.press('Space');
      await idle(); still = 0; continue;
    }
    const key = `${x.phase}|${x.n}|${x.time}|${x.fight}`;
    if (key === last && !x.busy) still += 1; else still = 0;
    last = key;
    // a moment with no step and no stop: the UI's walking waits on something the script does not press (a dialog): nudge it once
    if (still > 60) { await page.evaluate(() => window.__ui.act({ type: 'AUTO' })); await idle(); still = 0; note('nudged'); }
    await page.waitForTimeout(100);
  }
  await page.waitForSelector('.summary .sfoot button', { timeout: 15000 }).catch(() => null);
  const out = await page.evaluate(() => { const s = window.__ui.view().summary || {}; return { outcome: s.outcome, hero: s.hero ? s.hero.level : null, from: s.hero ? s.hero.from : null, head: (document.querySelector('.summary .demoend .dm-h') || {}).innerText || null }; });
  const dec = Object.entries(counts).filter(([k]) => DECISIONS.has(k)).reduce((a, [, c]) => a + c, 0);
  const small = Object.entries(counts).filter(([k]) => SMALL.has(k)).reduce((a, [, c]) => a + c, 0);
  const r = { n, outcome: out.outcome, hero: `${out.from} -> ${out.hero}`, head: out.head, decisions: dec, small, counts, polls, secs: Math.round((Date.now() - t0) / 1000) };
  walkRuns.push(r);
  log(`walk run ${n}: ${JSON.stringify(r)}`);
  await page.locator('.summary [data-end="hero"]').click().catch(() => null); await idle();
  return r;
}
if (WALK_RUNS > 0) {
  await page.evaluate(() => window.__ui.openWin('settings')); await idle();
  const so2 = page.locator('#win-settings [data-startover]'); await so2.click(); await so2.click(); await idle();
  await page.evaluate(() => { const s = window.__ui.settings; s.set('speed', 0); s.set('skipTravel', true); s.set('autoDelay', 0); s.set('autoWalk', true); s.set('autoPick', false); s.set('autoplay', true); });
  for (let i = 0; i < WALK_RUNS; i++) await walkRun(`W.${i + 1}`);
  const runsW = walkRuns.length;
  const avg = (f) => Math.round((walkRuns.reduce((a, r) => a + f(r), 0) / Math.max(1, runsW)) * 10) / 10;
  log(`campaign W (walking, ${runsW} runs): decisions a run ${avg((r) => r.decisions)} (DM19 4-8 with phase 2), small stops a run ${avg((r) => r.small)} (DM19 at most 1), by kind ${JSON.stringify(walkRuns.map((r) => r.counts))}`);
  check(walkRuns.every((r) => r.small <= 1), `R7-7: a walking run made more than one small stop (two upgrades, an elite not marked hard): ${JSON.stringify(walkRuns.map((r) => r.counts))}`);
  check(walkRuns.every((r) => !r.counts.walkReward && !r.counts.walkSpecial), `R7-7: the demo's walking stopped for two upgrades or an elite not marked hard: ${JSON.stringify(walkRuns.map((r) => r.counts))}`);
  check(walkRuns.every((r) => ['demo', 'death', 'left'].includes(r.outcome)), `campaign W: a walking run did not end (${JSON.stringify(walkRuns.map((r) => r.outcome))})`);
  check(walkRuns.filter((r) => r.outcome === 'demo').every((r) => r.counts.finaleDb === 1), `R7-7: a walking run that won the finale did not hold Gulmar's first Deathblow for the player: ${JSON.stringify(walkRuns.map((r) => [r.outcome, r.counts.finaleDb]))}`);
}
const keys = await page.evaluate(() => Object.keys(localStorage));
check(keys.length > 0 && keys.every((k) => k.startsWith('tbwcr.demo.')), `storage keys outside tbwcr.demo.: ${keys.filter((k) => !k.startsWith('tbwcr.demo.')).join(', ')}`);
check(reloads.length === 2, `R7-3: each campaign reloaded and continued one run mid-fight (${JSON.stringify(reloads)})`);
check(requests.length === 0, `requests besides the file: ${requests.slice(0, 3).join(', ')}`);
check(errors.length === 0, `console: ${errors.slice(0, 3).join(' | ')}`);
await browser.close();
console.log(`demo campaign ${W}x${H}: A ${c1.join(', ')} · B ${c2.join(', ')} · early ${early} · reloads ${reloads.length} · heads ${heads.join(', ')} · W ${walkRuns.map((r) => `${r.outcome} (decisions ${r.decisions}, small ${r.small})`).join(', ') || 'off'} · keys ${keys.length} · ${fails.length ? `FAIL (${fails.length})` : 'pass'}`);
console.log(`screenshots: ${SHOTS}`);
process.exitCode = fails.length ? 1 : 0;
