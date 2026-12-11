// R7-2 (look script, not a test): screenshots for the hand-off, demo build (Lantern default) at 1366x768: item 1 the freeze's
// honest forecast on Gorrak (Binding Glyph, Ember Bolt hovered), item 4 the rescue that keeps the Ember of Return, items 6/8/11
// zone 1's goal and the quest log, item 5 a place passed through, item 7 the Autoplay menu, item 2 Disrupt on Gulmar, item 12 a
// tag's tooltip. States are made with the engine in Node and loaded with window.__ui.loadState.
//   NODE_PATH=/opt/npm-tools/node_modules node qa/browser/r7-2-look.mjs [--file /tmp/tbwcr-wt-engine/demo.html] [--out docs/handoffs/screens/r7-2]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { REPO, BUILD_DIR } from './build-path.mjs';
import * as R from '../../src/rules.js';
import { CONTENT } from '../../src/content/index.js';

const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const OUT = path.resolve(arg('--out', path.join(REPO, 'docs/handoffs/screens/r7-2')));
let FILE = arg('--file', null);
if (!FILE) {
  FILE = path.join(BUILD_DIR, 'demo.html');
  const r = spawnSync(process.execPath, [path.join(REPO, 'tools/build.mjs'), '--demo', '--out', FILE, '--quiet'], { cwd: REPO, encoding: 'utf8' });
  if (r.status !== 0) { console.error(r.stdout + r.stderr); process.exit(2); }
}
fs.mkdirSync(OUT, { recursive: true });
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
R.applyDemo();
const later = (cls, H) => R.debug.setHero({ ...R.newProfile(), runs: 2, welcome: true, guide: 'done' }, cls, { level: H, xp: 0 });
const auto = (s, until, max = 6000) => { for (let n = 0; n < max && s.phase !== 'SUMMARY' && s.phase !== 'ENDED'; n++) { if (until(s)) return s; s = R.step(s, R.autoAction(s)).state; } return until(s) ? s : null; };
const guided = (cls = 'mage') => R.step(R.newRun({ classId: cls, seed: 1, content: CONTENT, profile: R.newProfile(), mapMode: 'expedition', prep: true, tutorial: true }), { type: 'START_RUN' }).state;

const shots = [];
// item 1: Gorrak after Binding Glyph (round 2), the freeze held back his Deathblow; Ember Bolt would thaw him
const atGorrak = auto(guided(), (s) => !!(s.fight && s.fight.tut && s.fight.tut.kind === 'elite'));
const glyph = R.step(atGorrak, { type: 'ENGAGE', option: 'binding_glyph', target: 0 }).state;
shots.push({ name: 'freeze-if-not-thawed', state: glyph, hover: 'ember_bolt' });
shots.push({ name: 'freeze-prompt', state: glyph });
// item 4: Gorrak's fight in round 2 (no opener), the hero at 1 health: Pass, his Strike kills, the guided rescue keeps the Ember
const low = R.deserialize(R.serialize(R.step(atGorrak, { type: 'PASS' }).state), CONTENT); low.player.hp = 1;
shots.push({ name: 'rescue-keeps-ember', state: low, press: 'KeyX', wait: 2200 });
// item 8: zone 1's goal chip, guided zone before Gorrak (no "Road" yet) and after (Roads open)
const map0 = auto(guided(), (s) => s.phase === 'MAP' && s.zone && s.zone.z === 1 && s.zone.questsDone >= 1);
shots.push({ name: 'zone1-goal-guided', state: map0 });
const map1 = auto(guided(), (s) => s.phase === 'MAP' && s.zone && s.zone.z === 1 && s.tutorial && s.tutorial.elite);
shots.push({ name: 'zone1-goal-roads-open', state: map1 });
// item 11: the quest log on that map
shots.push({ name: 'quest-log', state: map1, press: 'KeyL', wait: 500 });
// item 5: a place passed through (a later demo run of a hero 3 Rogue)
let sp = auto(R.step(R.newRun({ classId: 'rogue', seed: 9501, content: CONTENT, profile: later('rogue', 3), mapMode: 'expedition', prep: true }), { type: 'START_RUN' }).state, (s) => s.phase === 'MAP' && s.zone && s.zone.z === 1, 400);
const pid = sp.zone.nodes[sp.zone.pos].nb.find((x) => R.isLegal(sp, { type: 'PASS_THROUGH', nodeId: x }) && ['quest', 'grind', 'elite'].includes(sp.zone.nodes[x].type));
sp = R.step(sp, { type: 'PASS_THROUGH', nodeId: pid }).state;
shots.push({ name: 'passed-place', state: sp, hoverNode: pid });
// item 7: the Autoplay menu, on that map
shots.push({ name: 'autoplay-menu', state: sp, menu: true });
// item 2: Disrupt on Gulmar (a hero 3 Mage, zone 2, his fight's engage round)
const gb = R.debug.encounter(R.debug.build({ content: CONTENT, classId: 'mage', zone: 2, level: R.powerOfLevel(3), seed: 9000, profile: later('mage', 3) }).state, { ids: ['z2_gulmar'], level: R.powerOfLevel(3) }).state;
shots.push({ name: 'disrupt-on-gulmar', state: gb, hoverCard: 'binding_glyph' });
// item 12: the Unaware badge's tooltip (a later run's first fight, engage round)
const ua = auto(R.step(R.newRun({ classId: 'mage', seed: 9011, content: CONTENT, profile: later('mage', 3) }), { type: 'START_RUN' }).state, (s) => !!(s.fight && s.fight.round === 1 && s.fight.enemies.length >= 1));
shots.push({ name: 'unaware-tooltip', state: ua, hoverSel: '#nameplates .np .zz:not(.hidden)' });

const browser = await chromium.launch();
const report = [];
for (const sh of shots) {
  if (!sh.state) { report.push(`${sh.name}: no state`); continue; }
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  const idle = () => page.evaluate(() => window.__ui.idle());
  await page.goto(pathToFileURL(FILE).href);
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('tbwcr.demo.hints.off', '1'); }); await page.reload(); await page.waitForFunction(() => !!window.__ui, null, { timeout: 20000 });
  await page.waitForTimeout(1500); await page.mouse.click(4, 4); await page.waitForTimeout(400);
  await page.evaluate((v) => window.__ui.loadState(v), R.serialize(sh.state)); await idle(); await page.waitForTimeout(900);
  await page.mouse.move(683, 120); await page.waitForTimeout(200);
  const hoverAt = async (b) => { if (!b) return; await page.mouse.move(b.x + b.width / 2 - 6, b.y + b.height / 2, { steps: 4 }); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 4 }); await page.waitForTimeout(800); };
  if (sh.hover) {
    const slot = (await page.evaluate(() => window.__ui.view().player.bar)).indexOf(sh.hover);
    await hoverAt(await page.locator(`#actionbar .ab[data-slot="${slot}"]`).boundingBox());
  }
  if (sh.press) { await page.keyboard.press(sh.press); await page.waitForTimeout(sh.wait || 600); }
  if (sh.hoverNode != null) await hoverAt(await page.locator(`.expmap .mnode[data-node="${sh.hoverNode}"]`).boundingBox());
  if (sh.menu) { const b = await page.locator('#actionbar .ctrl .toggle .amenu').boundingBox(); if (b) { await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(400); } }
  if (sh.hoverCard) await hoverAt(await page.locator(`#engage .eg-opt[data-opt="${sh.hoverCard}"]`).boundingBox());
  if (sh.hoverSel) await hoverAt(await page.locator(sh.hoverSel).first().boundingBox());
  const info = await page.evaluate(() => ({
    prompt: (document.querySelector('#turnprompt:not(.hidden)') || {}).textContent || null,
    banner: [...document.querySelectorAll('#nameplates .np .wub:not(.hidden)')].map((x) => x.textContent),
    chips: [...document.querySelectorAll('#nameplates .np .b-wu')].map((x) => x.textContent),
    tip: (document.querySelector('.tooltip.on') || {}).innerText || null,
    goal: (document.querySelector('.expmap .mhead .demoprog') || {}).textContent || null,
    quest: (document.querySelector('#win-questlog') || {}).innerText || null,
    menu: (document.querySelector('#automenu:not(.hidden)') || {}).innerText || null,
    egtxt: [...document.querySelectorAll('#engage .eg-txt')].map((x) => x.textContent),
    banners: (document.querySelector('#banner') || {}).innerText || null,
    log: [...document.querySelectorAll('#log .lines > div, #combatlog div')].slice(-3).map((x) => x.textContent),
    sapw: [...document.querySelectorAll('#actionbar .ab .sapw')].map((x) => x.textContent),
  }));
  report.push(`${sh.name}: ${JSON.stringify(info)}${errors.length ? ` ERRORS ${errors.join(' | ')}` : ''}`);
  await page.screenshot({ path: path.join(OUT, `${sh.name}-lantern-1366x768.png`) });
  await page.close();
}
await browser.close();
console.log(report.join('\n'));
