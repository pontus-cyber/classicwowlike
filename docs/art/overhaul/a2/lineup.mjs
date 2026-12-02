// The line-up sheet and the animation strip of art overhaul stage A2 (docs/specs/art-overhaul.md 3; docs/art/style-guide.md
// 6, 8, draft): every demo actor drawn as a Lantern figure (art-figures.js figureLooks: heroes, pets, zone 1 and zone 2
// enemies with their ranks, the NPCs) at 2x their size in a fight, lit by zone 1's sun, and key frames of attack, cast, hit
// and death for one hero (the Rogue, the Mage's cast) and one enemy (Bargh the Drowned King). The page imports src/ui over a
// local route (as qa/browser/lantern-sweep.mjs does). Exit 1 on any page error.
//   NODE_PATH=/opt/npm-tools/node_modules node docs/art/overhaul/a2/lineup.mjs [--out docs/art/overhaul/a2]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../..'); const SRC = path.join(ROOT, 'src');
const args = process.argv.slice(2); const OUT = path.resolve(args[args.indexOf('--out') + 1] && args.includes('--out') ? args[args.indexOf('--out') + 1] : HERE);
const ORIGIN = 'http://a2-lineup.local';
function loadPlaywright() {
  for (const base of ['/home/claude/tools-ui/package.json', import.meta.url, '/opt/npm-tools/node_modules/package.json', '/opt/npm-tools/package.json']) {
    try { return createRequire(base)('playwright'); } catch { /* next */ }
  }
  throw new Error('playwright not found');
}
const SHEETS = {
  lineup: `
const all = A.figureLooks(); const groups = [...new Set(all.map((f) => f.group))];
const per = 8; const cw = 230; const rh = 380; let rows = 0; for (const g of groups) rows += Math.ceil(all.filter((f) => f.group === g).length / per);
cv.width = per * cw + 40; cv.height = rows * rh + groups.length * 40 + 70; const W = cv.width;
const bg = c.createLinearGradient(0, 0, 0, cv.height); bg.addColorStop(0, '#b4bca8'); bg.addColorStop(1, '#a89c6c'); c.fillStyle = bg; c.fillRect(0, 0, W, cv.height);
c.fillStyle = '#2b2118'; c.font = '600 26px Georgia, serif'; c.fillText('Every demo actor as a Lantern figure (art overhaul A2, draft): 2x fight size, zone 1 sun', 20, 42);
let y0 = 70; const light = { dir: 1, lit: '#f6d48a', shade: '#3a2638' };
for (const g of groups) {
  const fs = all.filter((f) => f.group === g); const labels = []; c.fillStyle = '#2b2118'; c.font = '600 20px Georgia, serif'; c.fillText(g, 20, y0 + 24); y0 += 34;
  fs.forEach((f, i) => { const x = 20 + cw * (i % per) + cw / 2; const y = y0 + Math.floor(i / per) * rh + rh - 46; const enemy = !['heroes', 'pets', 'NPCs'].includes(g);
    c.fillStyle = 'rgba(43,33,24,0.26)'; c.beginPath(); c.ellipse(x, y + 2, 44, 8, 0, 0, 7); c.fill();
    const s = (f.kind === 'humanoid' ? (enemy ? 1.42 : 1.5) : 1.45) * (f.look.size > 1.2 ? 1.5 : 1.9);
    A.drawFigure(c, x, y, s, f.look, { t: 1.3 + i * 0.7, light: { ...light, heavy: ['elite', 'rare', 'dboss'].includes(f.rank) }, flip: enemy });
    // the label in its own band under the ground line, on paper, never under a figure
    labels.push([f.name + (f.rank && !['normal'].includes(f.rank) ? ' (' + f.rank + ')' : ''), x, y]); });
  for (const [label, x, y] of labels) { c.font = '13px system-ui'; const tw = c.measureText(label).width;
    c.fillStyle = 'rgba(241,227,192,0.94)'; c.fillRect(x - tw / 2 - 6, y + 16, tw + 12, 20); c.fillStyle = '#2b2118'; c.fillText(label, x - tw / 2, y + 31); }
  y0 += Math.ceil(fs.length / per) * rh + 6;
}`,
  'animation-strip': `
const hero = A.lanternHeroLook('rogue'); const mage = A.lanternHeroLook('mage'); const foe = A.lanternFoeLook('brute', 'wetlands', 'elite', 'Bargh the Drowned King');
const rows = [['Rogue: attack (anticipation, strike at 0.5, follow-through)', hero, 'melee'], ['Mage: cast (gather, release at 0.6)', mage, 'cast'], ['Rogue: hit', hero, 'hit'], ['Rogue: death (crumple, fall)', hero, 'dead'],
  ['Bargh: heavy blow (wind-up, slam at 0.5)', foe, 'smash'], ['Bargh: hit', foe, 'hit'], ['Bargh: death', foe, 'dead']];
const ps = [0, 0.15, 0.3, 0.4, 0.5, 0.6, 0.7, 0.85, 1]; const cw = 190; const rh = 300;
cv.width = ps.length * cw + 40; cv.height = rows.length * rh + 70;
const bg = c.createLinearGradient(0, 0, 0, cv.height); bg.addColorStop(0, '#b4bca8'); bg.addColorStop(1, '#a89c6c'); c.fillStyle = bg; c.fillRect(0, 0, cv.width, cv.height);
c.fillStyle = '#2b2118'; c.font = '600 26px Georgia, serif'; c.fillText('Animation key frames (art overhaul A2, draft): progress of each action left to right', 20, 42);
rows.forEach(([title, look, kind], r) => { const y0 = 60 + r * rh; c.fillStyle = '#2b2118'; c.font = '600 17px Georgia, serif'; c.fillText(title, 20, y0 + 22);
  ps.forEach((p, i) => { const x = 20 + i * cw + cw / 2; const y = y0 + rh - 40; const enemy = look === foe;
    c.fillStyle = 'rgba(43,33,24,0.26)'; c.beginPath(); c.ellipse(x, y + 2, 40, 7, 0, 0, 7); c.fill();
    A.drawFigure(c, x, y, enemy ? 1.42 * 1.3 : 2.4, look, { t: 1.3 + p * 0.6, light: { dir: 1, lit: '#f6d48a', shade: '#3a2638', heavy: enemy }, flip: enemy,
      act: kind === 'dead' ? null : { kind, p }, dead: kind === 'dead' ? p : 0 });
    c.fillStyle = '#2b2118'; c.font = '12px system-ui'; c.fillText('p ' + p, x - 14, y + 24); }); });`,
};
const { chromium } = loadPlaywright();
const browser = await chromium.launch(); let bad = 0;
for (const [name, body] of Object.entries(SHEETS)) {
  const PAGE = `<!DOCTYPE html><html data-art="lantern"><head><meta charset="utf-8"></head><body style="margin:0"><canvas id="c"></canvas><script type="module">
import * as A from '/src/ui/art-figures.js'; const cv = document.getElementById('c'); const c = cv.getContext('2d');
try { ${body} window.__done = { ok: true, w: cv.width, h: cv.height }; } catch (e) { window.__done = { ok: false, e: String(e.stack || e) }; }
</script></body></html>`;
  const page = await browser.newPage({ viewport: { width: 1900, height: 1200 } }); const errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.route(`${ORIGIN}/**`, async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: PAGE });
    const file = path.join(ROOT, decodeURIComponent(url.pathname));
    if (!file.startsWith(SRC) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
    return route.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(file) });
  });
  await page.goto(`${ORIGIN}/`);
  const done = await page.waitForFunction(() => window.__done, null, { timeout: 60000 }).then((h) => h.jsonValue());
  if (!done.ok || errors.length) { bad++; console.log(name, done.e || '', errors.join(' | ')); }
  const out = path.join(OUT, `${name}.png`);
  await page.locator('#c').screenshot({ path: out }); console.log(path.relative(ROOT, out)); await page.close();
}
await browser.close();
process.exitCode = bad ? 1 : 0;
