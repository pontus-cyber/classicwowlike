#!/usr/bin/env node
/**
 * qa/browser/resume.mjs - R7-3 (draft; blind round 7 returning, problem 1; docs/handoffs/engine-2026-12-11-r7-3.md): the game
 * closed mid-run and opened again continues the run. Like qa/blindtest/harness.mjs the browser keeps its profile in a folder
 * (launchPersistentContext), and "closing" closes the whole browser, not only the page.
 *
 *   NODE_PATH=/opt/npm-tools/node_modules node qa/browser/resume.mjs [--demo-file f] [--game-file f] [--shots dir] [--quiet]
 *
 * Without files it builds this worktree's demo and game (tools/build.mjs, to /tmp/tbwcr-<worktree>/). Checks, 1366x768:
 * Demo build (a profile after two runs, hints off):
 *   1. run 1 of the Hunter to hero level 2, ended from the menu (Abandon run); class select pre-selects the Hunter
 *   2. run 2 (its start camp says "Since last run: +1 level ..."), played by the UI's AUTO steps into a fight past round 1
 *   3. the browser closed and started again on the same profile: the title shows only the saved run: "Continue: your Hunter,
 *      <zone>, level 2", "Your run is saved.", New run; no class cards
 *   4. Continue: the same engine state as before closing, the fight's round on screen, the welcome ("Welcome back", where the
 *      hero is, "Since last run: +1 level ..."), autoplay off
 *   5. the same future: 20 AUTO steps, then the page's engine log (a LOAD entry, then the actions) replayed in Node gives the
 *      page's state
 *   6. Esc: the menu's first row "Save and quit to title"; it returns to the title with Continue; Continue: the same state
 *   7. New run over the saved run, asked once (its line names the death and what the hero keeps): class select with the Hunter;
 *      the profile is the one Abandon run gives (runs + 1, the hero's XP kept)
 *   8. a damaged record: the page opens on class select with the line that it was cleared, and no record is left
 * Full game (?guide=0&speed=instant): a Mage run closed mid-fight and opened again continues with the same state; New run
 *   ends it as a death (D207 follow-up: its Echoes paid, the run counted). No console errors, no requests.
 * Screenshots (--shots, default docs/handoffs/screens/r7-3): 1-title-continue, 2-welcome-recap, 3-esc-menu, 4-new-run-ask,
 * 5-title-cleared (the demo build). Exit 1 on any failure.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { REPO, BUILD_DIR } from './build-path.mjs';
import * as R from '../../src/rules.js';
import { CONTENT } from '../../src/content/index.js';

const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const QUIET = args.includes('--quiet');
const SHOTS = path.resolve(arg('--shots', path.join(REPO, 'docs/handoffs/screens/r7-3')));
const W = 1366; const H = 768;
const log = (...x) => { if (!QUIET) console.log(...x); };
const fails = [];
const check = (ok, what) => { if (!ok) { fails.push(what); console.log(`FAIL ${what}`); } else log(`ok   ${what}`); };
function build(out, demo) {
  fs.mkdirSync(BUILD_DIR, { recursive: true }); fs.rmSync(out, { force: true });
  const r = spawnSync(process.execPath, [path.join(REPO, 'tools/build.mjs'), ...(demo ? ['--demo'] : []), '--out', out, '--quiet'], { cwd: REPO, encoding: 'utf8' });
  if (r.status !== 0 || !fs.existsSync(out)) { console.error(`build failed:\n${r.stdout}${r.stderr}`); process.exit(2); }
  return out;
}
const DEMO = path.resolve(arg('--demo-file', null) || build(path.join(BUILD_DIR, 'demo-resume.html'), true));
const GAME = path.resolve(arg('--game-file', null) || build(path.join(BUILD_DIR, 'game-resume.html'), false));
fs.mkdirSync(SHOTS, { recursive: true });
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

/** A browser on a profile folder; open(url) gives its page with the error and request lists. */
async function browserOn(dir) {
  const ctx = await chromium.launchPersistentContext(dir, { viewport: { width: W, height: H } });
  const page = ctx.pages()[0] || await ctx.newPage();
  const errors = []; const requests = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('request', (r) => { if (!r.url().startsWith('file://') && !r.url().startsWith('data:')) requests.push(r.url()); });
  return { ctx, page, errors, requests };
}
const idle = (page) => page.evaluate(() => window.__ui.idle());
// the title opens after the Lantern title beat (A3: the panels are hidden while it plays)
const ready = async (page, url) => { await page.goto(url); await page.waitForFunction(() => !!window.__ui, null, { timeout: 20000 }); await idle(page); await page.waitForSelector('#create:not(.intro)', { timeout: 15000 }).catch(() => null); };
const view = (page) => page.evaluate(() => { const v = window.__ui.view(); return { phase: v.phase, round: v.combat ? v.combat.round : null, over: v.combat ? !!v.combat.over : null, auto: !!v.autoplay, hero: v.player ? v.player.heroLevel ?? v.player.level : null, saved: v.meta ? v.meta.saved : null, note: v.meta ? v.meta.savedNote : null, cls: v.create ? v.create.classId : null, zone: v.zone ? v.zone.name : null }; });
async function auto(page, until, max = 3000) {
  for (let i = 0; i < max; i++) {
    const v = await view(page);
    if (await until(v)) return true;
    if (v.phase === 'SUMMARY') return false;
    await page.evaluate(() => window.__ui.act({ type: 'AUTO' })); await idle(page);
  }
  return false;
}
const midFight = (v) => v.phase === 'NODE' && v.round >= 2 && v.over === false;
/** The menu (Esc in a fight or a hub; on the zone map Esc opens nothing, blind round 2: the HUD's menu button, as here). */
const menu = async (page) => { await page.evaluate(() => window.__ui.openWin('settings')); await idle(page); await page.waitForSelector('#win-settings', { timeout: 5000 }); };
/** The title's saved-run panel as shown: { shown, go, saved, newb, cards (class cards visible) }. */
const titleOf = (page) => page.evaluate(() => {
  const vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const box = document.querySelector('#create .resume');
  return { shown: vis(box), go: vis(box) ? box.querySelector('.rs-go').innerText.trim() : null, saved: box && vis(box.querySelector('.rs-saved')) ? box.querySelector('.rs-saved').innerText.trim() : null,
    newb: box ? box.querySelector('.rs-newb').innerText.trim() : null, cards: [...document.querySelectorAll('#create .ccard')].some(vis), note: (document.querySelector('#create .ctitle .savenote') || {}).innerText || '' };
});
/** The page's engine log replayed in Node from its LOAD entry: the state it reaches (the page's own state is compared). */
function replay(logEntries) {
  const [load, ...rest] = logEntries;
  if (!load || load.type !== 'LOAD') return null;
  let s = R.deserialize(load.state, CONTENT);
  for (const a of rest) s = R.step(s, a).state;
  return R.serialize(s);
}
const sameState = (a, b) => a === b;

// ------------------------------------------------------------------------------------------------ the demo build
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tbwcr-resume-demo-'));
  const url = pathToFileURL(DEMO).href;
  const gates = { ...R.C.GATES }; R.applyDemo();
  const prof = { ...R.newProfile(), runs: 2, welcome: true, guide: 'done' };
  R.setGates(gates);
  let b = await browserOn(dir);
  let { page } = b;
  await ready(page, url);
  // a profile after two runs (the demo's first-run cards and guide are not this check's), hints off, Instant
  await page.evaluate((p) => { localStorage.setItem('tbwcr.demo.profile.v3', JSON.stringify(p)); localStorage.setItem('tbwcr.demo.hints.v2', JSON.stringify({ off: true, seen: {} })); const s = window.__ui.settings; s.set('speed', 0); s.set('skipTravel', true); s.set('autoDelay', 0); }, prof);
  await page.reload(); await page.waitForFunction(() => !!window.__ui); await idle(page);
  // 1. run 1 to hero level 2, ended from the menu
  await page.locator('#create .ccard[data-cls="hunter"]').click(); await idle(page);
  await page.getByRole('button', { name: 'Enter the world' }).click(); await idle(page);
  check(await auto(page, (v) => v.hero >= 2 && v.phase === 'MAP'), 'demo: run 1 reached hero level 2 on a map');
  await menu(page);
  const ab = page.locator('#win-settings [data-abandon]');
  await ab.click(); await ab.click(); await idle(page);
  await page.waitForSelector('.summary [data-end="hero"]', { timeout: 15000 });
  await page.locator('.summary [data-end="hero"]').click(); await idle(page);
  check((await view(page)).cls === 'hunter', 'demo: class select keeps the Hunter after the run');
  // 2. run 2 into a fight past its first round
  await page.getByRole('button', { name: 'Enter the world' }).click(); await idle(page);
  await page.waitForSelector('#prep .pp-head', { timeout: 5000 }).catch(() => null);
  const since = await page.evaluate(() => (document.querySelector('#prep .pp-since') || {}).innerText || '');
  check(/^Since last run: \+1 level/.test(since), `demo: run 2's start camp says what grew ("${since}")`);
  check(await auto(page, midFight), 'demo: run 2 reached a fight past round 1');
  const before = await page.evaluate(() => window.__ui.state());
  const v0 = await view(page);
  const prof0 = await page.evaluate(() => JSON.parse(localStorage.getItem('tbwcr.demo.profile.v3')));
  // 3. the browser closed and started again on the same profile
  await b.ctx.close();
  b = await browserOn(dir); page = b.page;
  await ready(page, url);
  const t = await titleOf(page); const tv = await view(page);
  log(`title: ${JSON.stringify(t)}`);
  check(tv.phase === 'CREATE' && t.shown && !t.cards, 'demo: the title shows the saved run alone (no class cards)');
  check(t.go === `Continue: your Hunter, ${v0.zone}, level 2`, `demo: the first choice reads "${t.go}"`);
  check(t.saved === 'Your run is saved.' && t.newb === 'New run', `demo: the saved line and New run ("${t.saved}", "${t.newb}")`);
  await page.mouse.move(2, 2);
  await page.screenshot({ path: path.join(SHOTS, '1-title-continue.png') });
  // 4. Continue
  await page.locator('#create .resume .rs-go').click(); await idle(page);
  await page.waitForTimeout(250);
  const after = await page.evaluate(() => window.__ui.state());
  const v1 = await view(page);
  const ban = await page.evaluate(() => { const b0 = document.querySelector('#banner'); return { on: b0.classList.contains('on') && b0.classList.contains('welcome'), text: b0.innerText.replace(/\s+/g, ' ').trim() }; });
  log(`welcome: ${JSON.stringify(ban)}`);
  check(sameState(after, before), 'demo: Continue gives the same engine state as before the browser closed');
  check(v1.phase === 'NODE' && v1.round === v0.round && !v1.auto, `demo: the run lands in the fight, round ${v1.round}, autoplay off`);
  check(ban.on && new RegExp(`^WELCOME BACK Your Hunter, ${v0.zone}, level 2 Since last run: \\+1 level`, 'i').test(ban.text), `demo: the welcome with the recap ("${ban.text}")`);
  await page.screenshot({ path: path.join(SHOTS, '2-welcome-recap.png') });
  // 5. the same future: the page's log replayed in Node
  for (let i = 0; i < 20; i++) { await page.evaluate(() => window.__ui.act({ type: 'AUTO' })); await idle(page); }
  const logEntries = await page.evaluate(() => window.__ui.engineLog());
  check(logEntries[0] && logEntries[0].type === 'LOAD' && logEntries[0].state === before, 'demo: the engine log starts with the state loaded');
  const gates2 = { ...R.C.GATES }; R.applyDemo();
  try { check(replay(logEntries) === await page.evaluate(() => window.__ui.state()), `demo: ${logEntries.length - 1} steps after Continue replay in Node to the page's state`); } finally { R.setGates(gates2); }
  // 6. Esc: Save and quit to title, then Continue again
  check(await auto(page, (v) => v.phase === 'NODE' || v.phase === 'MAP' || v.phase === 'ZONE_HUB'), 'demo: a run screen for the menu');
  await menu(page);
  const rows = await page.evaluate(() => [...document.querySelectorAll('#win-settings .setrow')].slice(0, 2).map((r) => r.innerText.replace(/\s+/g, ' ').trim()));
  check(/^Save and quit to title Your run is saved\. Continue it from the title\. Save and quit$/.test(rows[0] || ''), `demo: the menu's first row ("${rows[0]}")`);
  await page.screenshot({ path: path.join(SHOTS, '3-esc-menu.png') });
  const s2 = await page.evaluate(() => window.__ui.state());
  await page.locator('#win-settings [data-savequit]').click(); await idle(page);
  const t2 = await titleOf(page);
  check((await view(page)).phase === 'CREATE' && t2.shown && /^Continue: your Hunter, /.test(t2.go || ''), 'demo: Save and quit returns to the title with Continue');
  await page.keyboard.press('Enter'); await idle(page);
  check(await page.evaluate(() => window.__ui.state()) === s2, 'demo: Enter on the title continues, with the same state');
  // 7. New run over the saved run, asked once
  const prof1 = await page.evaluate(() => JSON.parse(localStorage.getItem('tbwcr.demo.profile.v3')));
  const saved1 = await page.evaluate(() => window.__ui.state());
  await menu(page);
  await page.locator('#win-settings [data-savequit]').click(); await idle(page);
  const nb = page.locator('#create .resume .rs-newb');
  await nb.click(); await idle(page);
  const ask = await page.evaluate(() => ({ b: document.querySelector('#create .resume .rs-newb').innerText.trim(), a: document.querySelector('#create .resume .rs-ask').innerText.trim() }));
  check(ask.b === 'New run: click again' && /^Start a new run\? Your saved run ends here, as a death: your hero keeps its level and experience\./.test(ask.a), `demo: New run asks first ("${ask.b}" / "${ask.a}")`);
  check((await view(page)).saved !== null, 'demo: the first click ends nothing');
  await page.mouse.move(2, 2);
  await page.screenshot({ path: path.join(SHOTS, '4-new-run-ask.png') });
  await nb.click(); await idle(page);
  const t3 = await titleOf(page); const v3 = await view(page);
  const prof2 = await page.evaluate(() => JSON.parse(localStorage.getItem('tbwcr.demo.profile.v3')));
  const s1 = R.deserialize(saved1, CONTENT);
  check(!t3.shown && t3.cards && v3.cls === 'hunter' && v3.saved === null, 'demo: class select after New run, the Hunter pre-selected');
  check(prof2.runs === prof1.runs + 1 && prof2.heroes.hunter.xp === s1.player.xp && prof2.heroes.hunter.level === s1.player.heroLevel && prof2.legacy >= prof1.legacy, `demo: the saved run ended as a death: runs ${prof1.runs} -> ${prof2.runs}, the hero kept level ${prof2.heroes.hunter.level} and ${prof2.heroes.hunter.xp} XP`);
  check(await page.evaluate(() => localStorage.getItem('tbwcr.demo.run.v3')) === null, 'demo: no saved run left');
  check(prof0.runs === 3, 'demo: (the profile before closing had run 1 counted)');
  // 8. a damaged record
  await page.evaluate(() => localStorage.setItem('tbwcr.demo.run.v3', '{"v":1,"engine":3,"state":{'));
  await page.reload(); await page.waitForFunction(() => !!window.__ui); await idle(page);
  const t4 = await titleOf(page); const v4 = await view(page);
  check(!t4.shown && t4.cards && v4.note && v4.note.why === 'bad' && t4.note === 'Your saved run could not be read and has been cleared.', `demo: a damaged record is cleared with a line ("${t4.note}")`);
  check(await page.evaluate(() => localStorage.getItem('tbwcr.demo.run.v3')) === null, 'demo: the damaged record is removed');
  check(v4.cls === 'hunter', 'demo: the last hero played is pre-selected');
  await page.mouse.move(2, 2);
  await page.screenshot({ path: path.join(SHOTS, '5-title-cleared.png') });
  const keys = await page.evaluate(() => Object.keys(localStorage));
  check(keys.every((k) => k.startsWith('tbwcr.demo.')), `demo: every key the page wrote starts with tbwcr.demo. (${keys.join(', ')})`);
  check(b.errors.length === 0, `demo: no console errors (${b.errors.slice(0, 3).join(' | ')})`);
  check(b.requests.length === 0, 'demo: no requests');
  await b.ctx.close();
  fs.rmSync(dir, { recursive: true, force: true });
}

// ------------------------------------------------------------------------------------------------ the full game
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tbwcr-resume-game-'));
  const url = `${pathToFileURL(GAME).href}?guide=0&speed=instant&seed=5`;
  let b = await browserOn(dir); let { page } = b;
  await ready(page, url);
  await page.evaluate(() => { localStorage.setItem('tbwcr.hints.v2', JSON.stringify({ off: true, seen: {} })); const s = window.__ui.settings; s.set('speed', 0); s.set('skipTravel', true); s.set('autoDelay', 0); });
  await page.locator('#create .ccard[data-cls="mage"]').click(); await idle(page);
  await page.getByRole('button', { name: 'Enter the world' }).click(); await idle(page);
  check(await auto(page, midFight), 'game: a fight past round 1');
  const before = await page.evaluate(() => window.__ui.state());
  const prof0 = await page.evaluate(() => localStorage.getItem('tbwcr.profile.v1'));
  await b.ctx.close();
  b = await browserOn(dir); page = b.page;
  await ready(page, url);
  const t = await titleOf(page);
  check(t.shown && /^Continue: your Mage, .+, level \d+$/.test(t.go || ''), `game: the title offers the run ("${t.go}")`);
  await page.locator('#create .resume .rs-go').click(); await idle(page);
  check(await page.evaluate(() => window.__ui.state()) === before, 'game: Continue gives the same engine state');
  check(midFight(await view(page)), 'game: in the fight');
  await menu(page);
  await page.locator('#win-settings [data-savequit]').click(); await idle(page);
  const nb = page.locator('#create .resume .rs-newb');
  await nb.click(); await idle(page);
  const ask = await page.evaluate(() => document.querySelector('#create .resume .rs-ask').innerText.trim());
  check(/^Start a new run\? Your saved run ends here, as a death: its Echoes are paid\./.test(ask), `game: New run asks first ("${ask}")`);
  await nb.click(); await idle(page);
  check((await view(page)).cls === 'mage' && (await titleOf(page)).cards, 'game: class select after New run, the Mage pre-selected');
  { const p0 = JSON.parse(prof0 || '{"runs":0}'); const p1 = JSON.parse(await page.evaluate(() => localStorage.getItem('tbwcr.profile.v1'))); check(p1.runs === (p0.runs || 0) + 1 && p1.echoes >= (p0.echoes || 0), `game: the saved run ended as a death (runs ${p0.runs || 0} -> ${p1.runs}, Echoes ${p0.echoes || 0} -> ${p1.echoes})`); }
  check(b.errors.length === 0, `game: no console errors (${b.errors.slice(0, 3).join(' | ')})`);
  await b.ctx.close();
  fs.rmSync(dir, { recursive: true, force: true });
}

console.log(`resume: ${fails.length ? `FAIL (${fails.length})` : 'pass'}; screenshots in ${SHOTS}`);
process.exitCode = fails.length ? 1 : 0;
