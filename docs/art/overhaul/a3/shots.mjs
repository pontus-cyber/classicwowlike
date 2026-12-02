// Screenshots of art overhaul stage A3, scenes (docs/specs/art-overhaul.md 3; docs/art/style-guide.md 12, draft; D184,
// D185): the real client at 1366x768, today's look (the art switch off) beside Lantern Gouache (?art=lantern), same seed and
// state, as one side-by-side image per state; with --grey each Lantern half also in greyscale with the HUD hidden (R6).
// States are reached with the Dev ops (window.__ui.dev) and the game's own controls, as docs/art/overhaul/a2/shots.mjs does.
//   node tools/build.mjs --out /tmp/tbwcr-wt-ui/game.html
//   NODE_PATH=/opt/npm-tools/node_modules node docs/art/overhaul/a3/shots.mjs --file /tmp/tbwcr-wt-ui/game.html
//        [--out docs/art/overhaul/a3] [--halves /tmp/tbwcr-wt-ui/a3-halves] [--states title,select,...] [--grey]
// The title: today's first screen (class select as it opens) beside Lantern's title beat 0.8 s after the page is ready.
// The demo end: the team build with ?demo=1, a Hunter built in zone 2 (Dev op) and played by autoplay to the demo end (god
// mode, so it is a dev run and its summary says so). Exit 1 when a state is not reached or a page logs a console error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../..');
const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const FILE = path.resolve(arg('--file', '/tmp/tbwcr-wt-ui/game.html'));
const OUT = path.resolve(arg('--out', HERE));
const HALVES = path.resolve(arg('--halves', '/tmp/tbwcr-wt-ui/a3-halves'));
const GREY = args.includes('--grey');
const HINTS_KEY = 'tbwcr.hints.v2';
function loadPlaywright() {
  for (const base of ['/home/claude/tools-ui/package.json', import.meta.url, '/opt/npm-tools/node_modules/package.json', '/opt/npm-tools/package.json']) {
    try { return createRequire(base)('playwright'); } catch { /* next */ }
  }
  throw new Error('playwright not found');
}
const idle = (page) => page.evaluate(async () => { await window.__ui.idle(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); });
const dev = async (page, op, a) => { await page.evaluate(([o, x]) => window.__ui.dev(o, x), [op, a]); await idle(page); };
const gotIt = async (page) => { const b = page.getByRole('button', { name: 'Got it' }); if (await b.count()) { await b.first().click(); await idle(page); } };
/** HUD, screens and nameplates hidden: only the scene canvas is seen. */
const bare = async (page) => { await page.addStyleTag({ content: '#app > :not(#world), body > :not(#app) { visibility: hidden !important; }' }); await idle(page); };
/** A fight, then `passes` rounds passed with key X (the engage round is the first). */
const fight = (classId, zone, ids, passes = 1) => async (page) => {
  await dev(page, 'build', { classId, zone });
  await dev(page, 'fight', { ids });
  await gotIt(page);
  for (let i = 0; i < passes; i++) { await page.keyboard.press('KeyX'); await idle(page); await gotIt(page); }
};
/** Runs (fresh profile, ?demo=1 so the profile is a Legacy one) ended from the map until the third start camp (contracts on the board). */
async function campRun3(page) {
  for (let r = 1; r <= 3; r++) {
    await page.locator('#create .ccard[data-cls="hunter"]').click(); await idle(page);
    await page.getByRole('button', { name: 'Enter the world' }).click(); await idle(page);
    if (r === 3) break;
    await page.evaluate(() => window.__ui.act({ type: 'SET_OUT' })); await idle(page);
    for (let i = 0; i < 5 && (await page.evaluate(() => window.__ui.view().phase)) !== 'MAP'; i++) { await page.evaluate(() => window.__ui.act({ type: 'AUTO' })); await idle(page); }
    await page.evaluate(() => window.__ui.act({ type: 'ABANDON_RUN' })); await idle(page);
    await page.evaluate(() => window.__ui.act({ type: 'END_RUN' })); await idle(page);
  }
}
/** The map: one autoplay step that walks to the next place, shot while the hero walks there (normal speed). */
async function travel(page) {
  await dev(page, 'build', { classId: 'hunter', zone: 1 });
  await page.evaluate(() => { const s = window.__ui.settings; s.set('speed', 1); s.set('skipTravel', false); });
  if ((await page.evaluate(() => window.__ui.view().phase)) === 'ZONE_HUB') { await page.evaluate(() => window.__ui.act({ type: 'LEAVE_HUB' })); await idle(page); }
  await page.evaluate(() => { const m = window.__ui.view().zone.exp.moves.find((x) => x.via === 'enter'); window.__ui.act({ type: 'MOVE', nodeId: m.nodeId }); });
  await page.waitForFunction(() => window.__ui.sceneFrames().mode === 'travel', null, { timeout: 8000 });
  await page.waitForTimeout(1200);
}
/** The demo end: a Hunter built in zone 2 (god mode) played by autoplay to the demo-end screen. */
async function demoEnd(page) {
  await page.evaluate(() => { const s = window.__ui.settings; s.set('speed', 0); s.set('skipTravel', true); s.set('autoDelay', 0); });
  await dev(page, 'build', { classId: 'hunter', zone: 2 }); await dev(page, 'god', { on: true });
  for (let i = 0; i < 3000 && (await page.evaluate(() => window.__ui.view().phase)) !== 'SUMMARY'; i++) { await page.evaluate(() => window.__ui.act({ type: 'AUTO' })); await idle(page); }
  const v = await page.evaluate(() => { const x = window.__ui.view(); return { phase: x.phase, outcome: x.summary && x.summary.outcome }; });
  if (v.phase !== 'SUMMARY' || v.outcome !== 'demo') throw new Error(`the demo end was not reached: ${JSON.stringify(v)}`);
  await page.waitForSelector('.summary .sfoot button', { timeout: 15000 });
}
const STATES = {
  title: { n: 1, title: 'The title: the first screen of a page load (Lantern: the title beat, 0.8 s in)', query: 'seed=7', go: async (page, art) => { if (art === 'current') await page.waitForTimeout(1500); }, shotAfter: 800, raw: true },
  select: { n: 2, title: 'Class select: the Hunter chosen (Lantern: in its pose by the fire, the other two heroes waiting)', query: 'seed=7', go: async (page) => { await page.locator('#create .ccard[data-cls="hunter"]').click(); await page.mouse.move(1, 1); }, shotAfter: 1600, raw: true },
  camp: { n: 3, title: 'The start camp, a first run (the supplies row covered the hero)', query: 'prep=1&seed=7', go: async (page) => { await page.locator('#create .ccard[data-cls="hunter"]').click(); await page.getByRole('button', { name: 'Enter the world' }).click(); await idle(page); } },
  'camp-board': { n: 4, title: 'The start camp, a third run: the contract board and the supplies', query: 'demo=1&prep=1&seed=7&guide=0', go: campRun3 },
  travel: { n: 5, title: 'Zone 1 travel: walking to the next place on the map (Amberfold Downs)', query: 'seed=7', go: travel, raw: true, shotAfter: 0 },
  'zone2-fight': { n: 6, title: 'Zone 2 fight: Mage vs Reed Stalker, Bog Witch, Mistfang Hound (Greywater Fens)', query: 'seed=5&classic=1', go: fight('mage', 2, ['z2_reed_stalker', 'z2_bog_witch', 'z2_mist_hound']), grey: true },
  cellars: { n: 7, title: 'Dungeon, zone 1: the Harrow Cellars, Rogue vs Harrow Deserter, Candle Cultist, Cellar Rat Swarm', query: 'seed=5&classic=1', go: fight('rogue', 1, ['z1_harrow_deserter', 'z1_candle_cultist', 'z1_cellar_rat_swarm']), grey: true },
  'cellars-boss': { n: 8, title: 'Dungeon boss, zone 1: Warden Belk of Harrow in his strongroom, with a Rust-Shackled Guard', query: 'seed=5&classic=1', go: fight('rogue', 1, ['z1_belk', 'z1_rust_shackled_guard']), grey: true },
  weir: { n: 9, title: 'Dungeon, zone 2: the Sunken Weir, Mage vs Drowned Sentry, Sluice Cutthroat, Weir Crawler', query: 'seed=5&classic=1', go: fight('mage', 2, ['z2_drowned_sentry', 'z2_sluice_cutthroat', 'z2_weir_crawler']), grey: true },
  'weir-boss': { n: 10, title: 'Dungeon boss, zone 2: Mawgrim of the Locks in the lock chamber, with a Weir Crawler', query: 'seed=5&classic=1', go: fight('hunter', 2, ['z2_mawgrim', 'z2_weir_crawler']), grey: true },
  hub1: { n: 11, title: 'Zone 1 hub: Millbrook Rest', query: 'seed=7', go: async (page) => { await dev(page, 'build', { classId: 'hunter', zone: 1 }); } },
  hub2: { n: 12, title: 'Zone 2 hub: Stilt Haven', query: 'seed=7', go: async (page) => { await dev(page, 'build', { classId: 'mage', zone: 2 }); } },
  'demo-end': { n: 13, title: 'The demo end (team build with ?demo=1; a dev run, so it earns no Legacy points)', query: 'demo=1&seed=11&guide=0', go: demoEnd },
};
const PICK = arg('--states', Object.keys(STATES).join(',')).split(',');
const LABEL = { current: 'Today (art switch off)', lantern: 'Lantern Gouache after A3 (?art=lantern, draft)' };

const { chromium } = loadPlaywright();
const browser = await chromium.launch();
let bad = 0;
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(HALVES, { recursive: true });
const files = {};
for (const name of PICK) {
  const st = STATES[name]; if (!st) { console.log(`unknown state ${name}`); bad++; continue; }
  for (const art of ['current', 'lantern']) {
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    await context.addInitScript(([k]) => { try { localStorage.setItem(k, JSON.stringify({ off: true, seen: {} })); } catch { /* ignore */ } }, [HINTS_KEY]);
    await context.addInitScript(() => {
      let s = 0x2f6b9d1;
      Math.random = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    });
    const page = await context.newPage();
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    try {
      // raw states keep the game's normal speed (the title beat, the walk); the rest go at Instant as the other stages' shots
      await page.goto(`${pathToFileURL(FILE).href}?${st.query}${st.raw ? '' : '&speed=instant'}&art=${art}`);
      await page.waitForFunction(() => window.__ui);
      if (!st.raw) await idle(page);
      await st.go(page, art);
      if (!st.raw) {
        await page.mouse.move(1, 1);
        await page.evaluate(() => { if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); });
        await page.waitForFunction(() => !document.querySelector('#boot, .toast, #banner.on'), null, { timeout: 9000, polling: 100 }).catch(() => {});
        await page.waitForTimeout(2600);
        await idle(page);
      } else if (st.shotAfter) await page.waitForTimeout(st.shotAfter);
      const got = await page.evaluate(() => document.documentElement.dataset.art || 'current');
      if (got !== art) throw new Error(`art is ${got}, wanted ${art}`);
      const file = path.join(HALVES, `${name}-${art}.png`);
      await page.screenshot({ path: file, type: 'png' });
      (files[name] ||= {})[art] = file;
      if (GREY && st.grey && art === 'lantern') {
        await bare(page);
        const g = path.join(HALVES, `${name}-lantern-grey-nohud.png`);
        await page.screenshot({ path: g, type: 'png' });
        files[name].grey = g;
      }
      console.log(`${path.basename(file)}${errors.length ? `  console errors: ${errors.join(' | ')}` : ''}`);
      if (errors.length) bad++;
    } catch (e) { console.log(`${name} ${art} NOT REACHED: ${e.message.split('\n')[0]}`); bad++; } finally { await context.close(); }
  }
}

// compose: today | Lantern, then (with --grey) the Lantern half in greyscale with the HUD hidden
const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
const b64 = (f) => fs.readFileSync(f).toString('base64');
async function compose(out, spec) {
  const data = await page.evaluate(async (S) => {
    const load = (s) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = `data:image/png;base64,${s}`; });
    const blocks = [];
    for (const b of S.blocks) blocks.push({ ...b, imgs: await Promise.all(b.imgs.map(load)) });
    const gap = 18; const head = 40; const lab = 30; let W = 0; let H = 0;
    for (const b of blocks) { const w = b.imgs.reduce((a, i) => a + i.width * (b.k || 1), 0) + gap * (b.imgs.length - 1); W = Math.max(W, w); H += head + lab + Math.max(...b.imgs.map((i) => i.height * (b.k || 1))) + gap; }
    const cv = document.createElement('canvas'); cv.width = W + 2 * gap; cv.height = H + gap; const c = cv.getContext('2d');
    c.fillStyle = '#17120d'; c.fillRect(0, 0, cv.width, cv.height); c.textBaseline = 'middle';
    let y = gap;
    for (const b of blocks) {
      c.font = '600 21px "Palatino Linotype", Palatino, Georgia, serif'; c.fillStyle = '#f1e3c0'; c.fillText(b.title, gap, y + head / 2);
      let x = gap; const hh = Math.max(...b.imgs.map((i) => i.height * (b.k || 1)));
      b.imgs.forEach((im, i) => {
        c.font = '500 16px system-ui, "Segoe UI", sans-serif'; c.fillStyle = '#cdbc97'; c.fillText(b.labels[i], x + (i ? 12 : 0), y + head + lab / 2);
        if (i) { c.fillStyle = '#d9a441'; c.fillRect(x, y + head + 4, 4, lab - 8); }
        c.filter = b.grey ? 'grayscale(1)' : 'none';
        c.drawImage(im, x, y + head + lab, im.width * (b.k || 1), im.height * (b.k || 1)); x += im.width * (b.k || 1) + gap; c.filter = 'none';
      });
      y += head + lab + hh + gap;
    }
    return cv.toDataURL('image/jpeg', 0.9).split(',')[1];
  }, spec);
  fs.writeFileSync(out, Buffer.from(data, 'base64'));
  console.log(path.relative(ROOT, out));
}
for (const name of PICK) {
  const f = files[name]; const st = STATES[name]; if (!f || !f.current || !f.lantern) continue;
  const blocks = [{ title: st.title, imgs: [b64(f.current), b64(f.lantern)], labels: [LABEL.current, LABEL.lantern] }];
  if (f.grey) blocks.push({ title: `${st.title}: Lantern in greyscale, HUD hidden (R6)`, imgs: [b64(f.grey)], labels: ['greyscale, HUD hidden'], grey: true, k: 0.6 });
  await compose(path.join(OUT, `${String(st.n).padStart(2, '0')}-${name}-side-by-side.jpg`), { blocks });
}
await page.close();
await browser.close();
process.exitCode = bad ? 1 : 0;
