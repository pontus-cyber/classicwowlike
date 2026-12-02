#!/usr/bin/env node
/**
 * qa/browser/lantern-sweep.mjs - every Lantern look drawn: the figures of art overhaul A2 (art-figures.js drawFigure,
 * drawFigurePortrait; figureLooks(): every demo actor drawn as a figure so far) and the A0 painted rigs still in use
 * (art-actors.js drawHumanoidL, drawBeastL, drawHawkL: every enemy archetype in every zone's paint at normal, elite and
 * dungeon-boss rank, the named zone 1-2 features, every beast kind; docs/art/style-guide.md), in every pose (idle, walk,
 * melee, smash, cast, shoot, hit, cheer, item, falling, dead; a figure also at several points of each action and with
 * reduced motion), facing both ways, lit from both sides, painted flat (see-through) and as portraits. A page or console
 * error, or a draw that throws, fails the run. Writes a contact sheet of one row per group (default /tmp/lantern-sweep.png).
 * The page imports src/ui over a local route (as tools/art-sheet.mjs does), with data-art="lantern" on <html>.
 *
 *   NODE_PATH=/opt/npm-tools/node_modules node qa/browser/lantern-sweep.mjs [--out /tmp/lantern-sweep.png]
 * Exit 0 when every draw ran clean, 1 otherwise.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SRC = path.join(ROOT, 'src');
const OUT = path.resolve(arg('--out', '/tmp/lantern-sweep.png'));
const ORIGIN = 'http://lantern-sweep.local';
function loadPlaywright() {
  for (const base of ['/home/claude/tools-ui/package.json', import.meta.url, '/opt/npm-tools/node_modules/package.json', '/opt/npm-tools/package.json']) {
    try { return createRequire(base)('playwright'); } catch { /* next */ }
  }
  throw new Error('playwright not found');
}

const PAGE = `<!DOCTYPE html><html data-art="lantern"><head><meta charset="utf-8"><link rel="stylesheet" href="/src/ui/tokens.css"></head>
<body style="margin:0;background:#17120d"><canvas id="c"></canvas><script type="module">
import * as A from '/src/ui/art-actors.js';
import * as F from '/src/ui/art-figures.js';
const ZONES = ['farmland', 'wetlands', 'highlands', 'ruins', 'haunted', 'scorched', 'observatory'];
const ARCH = ['brute', 'skulker', 'caster', 'guardian', 'mender', 'other'];
const KINDS = [['wolf', 'Barn Wolf'], ['boar', 'Furrow Boar'], ['cat', 'Reed Stalker cat'], ['rat', 'Cellar Rat Swarm'], ['lizard', 'Marsh Snapper lizard'], ['bear', 'Mire Bear']];
const POSES = [null, ['walk'], ['melee', 0.5], ['smash', 0.3], ['cast', 0.6], ['shoot', 0.5], ['hit', 0.5], ['dead', 0.5], ['dead', 1]];
const LIGHTS = [{ dir: 1, lit: '#f6d48a', shade: '#3a2638' }, { dir: -1, lit: '#efdca6', shade: '#2e2a3c', heavy: true }];
const rows = [];
// the A2 figures, a row per group
const figs = F.figureLooks(); const groups = [...new Set(figs.map((f) => f.group))];
for (const g of groups) rows.push(['fig ' + g, figs.filter((f) => f.group === g).map((f) => ['f', f.look, f.kind])]);
rows.push(['A0 heroes', Object.keys(A.LANTERN_HERO_LOOKS).map((id) => ['h', A.LANTERN_HERO_LOOKS[id]])]);
rows.push(['pets', Object.keys(A.LANTERN_PET_LOOKS).map((id) => ['b', A.LANTERN_PET_LOOKS[id]])]);
for (const rank of ['normal', 'elite', 'dboss']) rows.push([\`enemies \${rank}\`, ZONES.flatMap((z) => ARCH.map((a) => ['h', A.lanternEnemyLook(a, z, rank, '')]))]);
rows.push(['named', [['h', A.lanternEnemyLook('caster', 'farmland', 'normal', 'Scarecrow Hexer')], ['h', A.lanternEnemyLook('brute', 'wetlands', 'elite', 'Bargh the Drowned King')], ['h', A.lanternEnemyLook('brute', 'farmland', 'elite', 'Gorrak the Fieldbreaker')]]]);
rows.push(['beasts', ZONES.slice(0, 2).flatMap((z) => KINDS.map(([, n]) => ['b', A.lanternBeastLook(z, n, 'normal')]))]);
rows.push(['beasts elite', KINDS.map(([, n]) => ['b', A.lanternBeastLook('wetlands', n, 'elite')])]);
const W = 92, H = 150, cols = Math.max(...rows.map((r) => r[1].length));
const cv = document.getElementById('c'); cv.width = 150 + cols * W; cv.height = rows.length * H + 200;
const c = cv.getContext('2d'); c.fillStyle = '#d8c9a4'; c.fillRect(0, 0, cv.width, cv.height);
let draws = 0; const errors = [];
const run = (what, fn) => { try { fn(); draws++; } catch (e) { errors.push(what + ': ' + (e && e.message)); } };
rows.forEach(([name, looks], r) => {
  c.fillStyle = '#2b2118'; c.font = '13px system-ui'; c.fillText(name, 8, r * H + 20);
  looks.forEach(([kind, look], i) => {
    const x = 150 + i * W + W / 2; const y = r * H + H - 18;
    c.fillStyle = 'rgba(43,33,24,.26)'; c.beginPath(); c.ellipse(x, y + 2, 26, 5, 0, 0, 7); c.fill();
    const draw = kind === 'f' ? F.drawFigure : kind === 'h' ? A.drawHumanoidL : A.drawBeastL; const s = kind === 'b' ? 0.95 : 1;
    run(name + ' ' + i, () => draw(c, x, y, s, look, { t: 1.3, light: LIGHTS[0], flip: r % 2 === 1 }));
  });
});
// every look in every pose, both ways round, both lights, flat paint and portraits, drawn off-sheet (errors only)
const off = document.createElement('canvas'); off.width = 300; off.height = 300; const o = off.getContext('2d');
for (const [name, looks] of rows) for (const [kind, look] of looks) for (const pz of POSES) for (const L of LIGHTS) for (const flip of [false, true]) for (const flat of [false, true]) {
  const anim = { t: 2.7, flip, light: L, flatPaint: flat, walk: pz && pz[0] === 'walk' ? 1 : 0, phase: 1.1, act: pz && !['walk', 'dead'].includes(pz[0]) ? { kind: pz[0], p: pz[1] } : null, dead: pz && pz[0] === 'dead' ? pz[1] : 0 };
  run(name + ' pose ' + (pz ? pz[0] : 'idle'), () => (kind === 'f' ? F.drawFigure : kind === 'h' ? A.drawHumanoidL : A.drawBeastL)(o, 150, 250, 1.2, look, anim));
}
// a figure through every action at eleven points, walking at eight, falling at eleven, with and without reduced motion
const ACTS = ['melee', 'smash', 'cast', 'shoot', 'hit', 'cheer', 'item'];
for (const f of figs) for (const calm of [false, true]) {
  for (const kind of ACTS) for (let i = 0; i <= 10; i++) run(f.name + ' ' + kind + ' ' + i, () => F.drawFigure(o, 150, 250, 1.2, f.look, { t: 1 + i * 0.1, light: LIGHTS[i % 2], calm, act: { kind, p: i / 10 } }));
  for (let i = 0; i < 8; i++) run(f.name + ' walk ' + i, () => F.drawFigure(o, 150, 250, 1.2, f.look, { t: 1, light: LIGHTS[0], calm, walk: 1, phase: i * 0.785 }));
  for (let i = 0; i <= 10; i++) run(f.name + ' dead ' + i, () => F.drawFigure(o, 150, 250, 1.2, f.look, { t: 1, light: LIGHTS[1], calm, dead: i / 10, flip: true }));
}
for (const [name, looks] of rows) for (const [kind, look] of looks) run(name + ' portrait', () => (kind === 'f' ? F.drawFigurePortrait(o, 96, look, {}) : A.drawPortrait(o, 96, look, kind === 'h' ? 'humanoid' : 'beast', {})));
run('warmPaint figures', () => F.warmPaint(LIGHTS[1]));
run('warmPaint', () => A.warmPaint(LIGHTS[1]));
window.__done = { draws, errors };
</script></body></html>`;

const { chromium } = loadPlaywright();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1200 } });
const errors = [];
page.on('pageerror', (e) => errors.push(`page: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
await page.route(`${ORIGIN}/**`, async (route) => {
  const url = new URL(route.request().url());
  if (url.pathname === '/' || url.pathname === '/index.html') return route.fulfill({ contentType: 'text/html', body: PAGE });
  const file = path.join(ROOT, decodeURIComponent(url.pathname));
  if (!file.startsWith(SRC) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
  return route.fulfill({ contentType: file.endsWith('.css') ? 'text/css' : 'text/javascript', body: fs.readFileSync(file) });
});
await page.goto(`${ORIGIN}/`, { timeout: 180000 });
const done = await page.waitForFunction(() => window.__done, null, { timeout: 120000 }).then((h) => h.jsonValue()).catch((e) => ({ draws: 0, errors: [`timeout: ${e.message}`] }));
await page.locator('#c').screenshot({ path: OUT });
await browser.close();
const all = [...errors, ...done.errors];
console.log(`lantern-sweep: ${done.draws} draws, ${all.length} errors; sheet ${OUT}`);
for (const e of all.slice(0, 20)) console.log(`  ${e}`);
process.exitCode = all.length ? 1 : 0;
