// Screenshots of art overhaul stage A4, UI frames and the map (docs/specs/art-overhaul.md 3; docs/art/style-guide.md 2.5, 13,
// draft; D184, D185): the real client at 1366x768, today's look (the art switch off) beside Lantern Gouache (?art=lantern), same
// seed and state, one side-by-side image per state; the demo's screens are shot in the team build with ?demo=1 (the demo's
// words: Legacy points and the Legacy hall; the Furnace hidden, D186). Extra Lantern pictures: the action bar's states in a
// close-up, the chart in greyscale (R7), the cellar's rats in greyscale (R6).
// States are reached with the Dev ops (window.__ui.dev) and the game's own controls, as docs/art/overhaul/a3/shots.mjs does.
//   node tools/build.mjs --out /tmp/tbwcr-wt-ui/game.html
//   NODE_PATH=/opt/npm-tools/node_modules node docs/art/overhaul/a4/shots.mjs --file /tmp/tbwcr-wt-ui/game.html
//        [--out docs/art/overhaul/a4] [--halves /tmp/tbwcr-wt-ui/a4-halves] [--states map,reward,...] [--size 1920x1080 --check]
// --check: only the Lantern halves at the given size, no side-by-sides (the 1920x1080 check). Exit 1 when a state is not
// reached or a page logs a console error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import * as R from '../../../../src/rules.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../..');
const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const FILE = path.resolve(arg('--file', '/tmp/tbwcr-wt-ui/game.html'));
const OUT = path.resolve(arg('--out', HERE));
const HALVES = path.resolve(arg('--halves', '/tmp/tbwcr-wt-ui/a4-halves'));
const [W, H] = arg('--size', '1366x768').split('x').map(Number);
const CHECK = args.includes('--check');
const HINTS_KEY = 'tbwcr.hints.v2';
const PROFILE_KEY = 'tbwcr.profile.v1';
function loadPlaywright() {
  for (const base of ['/home/claude/tools-ui/package.json', import.meta.url, '/opt/npm-tools/node_modules/package.json', '/opt/npm-tools/package.json']) {
    try { return createRequire(base)('playwright'); } catch { /* next */ }
  }
  throw new Error('playwright not found');
}
const idle = (page) => page.evaluate(async () => { await window.__ui.idle(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); });
const dev = async (page, op, a) => { await page.evaluate(([o, x]) => window.__ui.dev(o, x), [op, a]); await idle(page); };
const gotIt = async (page) => { const b = page.getByRole('button', { name: 'Got it' }); if (await b.count()) { await b.first().click(); await idle(page); } };
/** Autoplay steps (the engine's own choices) until test(view) holds; false after max steps. */
const autoUntil = (page, test, max = 400) => page.evaluate(async ([src, n]) => {
  const ui = window.__ui; const f = new Function('v', src);
  for (let i = 0; i < n; i++) { if (f(ui.view())) return true; await ui.act({ type: 'AUTO' }); await ui.idle(); }
  return f(ui.view());
}, [test, max]);
/** HUD, screens and nameplates hidden: only the scene canvas is seen. */
const bare = async (page) => { await page.addStyleTag({ content: '#app > :not(#world), body > :not(#app) { visibility: hidden !important; }' }); await idle(page); };
/** A profile that owns Scout's Eye (Pathfinder: place types two steps away), so the chart shows land seen from afar (R7). */
function scoutProfile() { let p = R.newProfile(); p.echoes = 100000; p = R.buyMeta(p, 'scout'); p.echoes = 0; return p; }

/** Zone 1 mid-run with the Dimming: a Rogue's dev-built expedition on autoplay until three places are Dimmed and the hero is clear of it. */
const mapMidRun = (seed) => async (page) => {
  await dev(page, 'build', { classId: 'rogue', zone: 1, mapMode: 'expedition', prep: true, seed });
  await dev(page, 'god', { on: true });
  const ok = await autoUntil(page, "if (v.phase !== 'MAP' || !v.zone || !v.zone.exp) return false; const me = v.zone.exp.nodes[v.zone.exp.pos]; return v.zone.exp.nodes.filter((n) => n.dimmed).length >= 3 && Number.isFinite(me.dimsIn) && me.dimsIn >= 2 && !me.dimmed;", 300);
  if (!ok) throw new Error('the Dimming did not reach three places with the hero clear of it');
  await gotIt(page);
};
/** The Bargh fight, Hunter (level 14: Muzzle Shot answers his Deathblow), god mode; round 1 is the engage round. */
const bargh = async (page) => { await dev(page, 'build', { classId: 'hunter', zone: 2, level: 14 }); await dev(page, 'god', { on: true }); await dev(page, 'fight', { ids: ['z2_bargh'] }); await gotIt(page); };
/** The action bar's states (1): a Mage vs Bargh, round 3: Arcane Ward cooling down (cast in round 2), Rime Burst answering the
 * Deathblow now, Flee pressed once (armed, its ask over the control row). */
async function barStates(page) {
  await dev(page, 'build', { classId: 'mage', zone: 2 }); await dev(page, 'god', { on: true }); await dev(page, 'fight', { ids: ['z2_bargh'] }); await gotIt(page);
  await page.keyboard.press('KeyX'); await idle(page); await gotIt(page);
  await page.keyboard.press('Digit1'); await idle(page); await gotIt(page);
  await page.keyboard.press('KeyF'); await idle(page);
}
/** The action bar's states (2): a Rogue vs Bargh, round 2: Throat Jab kept for the Deathblow's round (R3), energy run low (a dev
 * state: the fight's energy set to 22 and loaded), so the dearer strikes wait for energy. */
async function barStates2(page) {
  await dev(page, 'build', { classId: 'rogue', zone: 2 }); await dev(page, 'god', { on: true }); await dev(page, 'fight', { ids: ['z2_bargh'] }); await gotIt(page);
  await page.keyboard.press('KeyX'); await idle(page); await gotIt(page);
  const st = JSON.parse(await page.evaluate(() => { const x = window.__ui.state(); return typeof x === 'string' ? x : JSON.stringify(x); }));
  st.fight.p.energy = 22;
  if (!(await page.evaluate((x) => window.__ui.loadState(x), JSON.stringify(st)))) throw new Error('the low-energy state did not load');
  await idle(page);
}
async function demoHall(page) {
  await dev(page, 'echoes', { n: 300 });
  await page.locator('#create .btn.echoes').click(); await idle(page);
}
async function deathSummary(page) {
  await dev(page, 'build', { classId: 'hunter', zone: 1 }); await dev(page, 'fight', { ids: ['z2_bargh'], level: 40 });
  for (let n = 0; n < 12 && (await page.evaluate(() => window.__ui.view().phase)) !== 'SUMMARY'; n++) { await page.keyboard.press('KeyX'); await idle(page); }
  if ((await page.evaluate(() => window.__ui.view().phase)) !== 'SUMMARY') throw new Error('no summary');
}
async function questReward(page) {
  await dev(page, 'build', { classId: 'hunter', zone: 1, mapMode: 'expedition', prep: true, seed: 3 });
  await dev(page, 'god', { on: true });
  if (!(await autoUntil(page, "return !!(v.loot && (v.loot.kind === 'reward' || v.loot.kind === 'contract'));", 300))) throw new Error('no reward');
}
async function cellars(page) {
  await dev(page, 'build', { classId: 'rogue', zone: 1 });
  await dev(page, 'fight', { ids: ['z1_harrow_deserter', 'z1_candle_cultist', 'z1_cellar_rat_swarm'] }); await gotIt(page);
  await page.keyboard.press('KeyX'); await idle(page); await gotIt(page);
}

const STATES = {
  map: { n: 1, title: 'The zone map, zone 1 mid-run with the Dimming (Amberfold Downs; demo build words)', query: 'demo=1&seed=1', go: mapMidRun(1) },
  reward: { n: 2, title: 'The reward panel: a quest complete with its choice and the fight\'s loot', query: 'demo=1&seed=3', go: questReward },
  vendor: { n: 3, title: 'The vendor at Millbrook Rest', query: 'demo=1&seed=7', go: async (page) => { await dev(page, 'build', { classId: 'hunter', zone: 1 }); await page.evaluate(() => window.__ui.act({ type: 'HUB_SERVICE', service: 'vendor' })); await idle(page); } },
  hall: { n: 4, title: 'The Legacy hall (demo build words)', query: 'demo=1&seed=7', go: demoHall },
  summary: { n: 5, title: 'The run summary after a death (demo build words; a dev run, so it earns nothing)', query: 'demo=1&seed=5&classic=1', go: deathSummary },
  engage: { n: 6, title: 'A fight with the Engage panel: Hunter and Ridgewolf vs Bargh, round 1, his Deathblow due in round 3', query: 'demo=1&seed=5&classic=1', go: bargh },
  character: { n: 7, title: 'The character sheet (Hunter, zone 2)', query: 'demo=1&seed=5&classic=1', go: async (page) => { await dev(page, 'build', { classId: 'hunter', zone: 2 }); await page.evaluate(() => window.__ui.openWin('character')); await idle(page); } },
  bar: { n: 8, title: 'The action bar\'s states: Mage, round 3: Arcane Ward cooling down, Rime Burst answers the Deathblow now, Flee armed', query: 'demo=1&seed=5&classic=1', go: barStates, crop: [330, 548, 720, 220], with: 'bar2' },
  bar2: { n: 8, title: 'Rogue, round 2: Throat Jab kept for the Deathblow in round 3 (R3); energy low, the dearer strikes wait', query: 'demo=1&seed=5&classic=1', go: barStates2, crop: [330, 548, 720, 220], part: true },
  camp: { n: 9, title: 'The start camp, a third run: the contract board and four supplies (their lines whole)', query: 'demo=1&prep=1&seed=7', go: async (page) => {
    for (let r = 1; r <= 3; r++) {
      await page.locator('#create .ccard[data-cls="hunter"]').click(); await idle(page);
      await page.getByRole('button', { name: 'Enter the world' }).click(); await idle(page);
      if (r === 3) break;
      await page.evaluate(() => window.__ui.act({ type: 'SET_OUT' })); await idle(page);
      for (let i = 0; i < 5 && (await page.evaluate(() => window.__ui.view().phase)) !== 'MAP'; i++) { await page.evaluate(() => window.__ui.act({ type: 'AUTO' })); await idle(page); }
      await page.evaluate(() => window.__ui.act({ type: 'ABANDON_RUN' })); await idle(page);
      await page.evaluate(() => window.__ui.act({ type: 'END_RUN' })); await idle(page);
    }
    await gotIt(page);
  } },
  'demo-end': { n: 10, title: 'The demo end: a narrower panel, so the road\'s end and the lands ahead show (a dev run)', query: 'demo=1&seed=11', go: async (page) => {
    await page.evaluate(() => { const s = window.__ui.settings; s.set('speed', 0); s.set('skipTravel', true); s.set('autoDelay', 0); });
    await dev(page, 'build', { classId: 'hunter', zone: 2 }); await dev(page, 'god', { on: true });
    if (!(await autoUntil(page, "return v.phase === 'SUMMARY';", 3000))) throw new Error('no demo end');
    await page.waitForSelector('.summary .sfoot button', { timeout: 15000 });
  } },
  'chart-r7': { n: 11, title: 'R7: the chart\'s six place states in greyscale (in sight, remembered, seen from afar, unknown, Dimmed, the Shardfall); Scout\'s Eye owned', query: 'seed=2', profile: scoutProfile, go: mapMidRun(2), lanternOnly: true, grey: true, crop: [330, 80, 830, 510] },
  'rats-r6': { n: 12, title: 'R6: the Cellar Rat Swarm on the cellar floor, greyscale, HUD hidden', query: 'seed=5&classic=1', go: async (page) => { await cellars(page); await bare(page); }, grey: true, crop: [860, 440, 506, 220] },
};
const PICK = arg('--states', Object.keys(STATES).join(',')).split(',');
const LABEL = { current: 'Today (art switch off)', lantern: 'Lantern Gouache after A4 (?art=lantern, draft)' };

const { chromium } = loadPlaywright();
const browser = await chromium.launch();
let bad = 0;
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(HALVES, { recursive: true });
const files = {};
for (const name of PICK) {
  const st = STATES[name]; if (!st) { console.log(`unknown state ${name}`); bad++; continue; }
  for (const art of CHECK || st.lanternOnly ? ['lantern'] : ['current', 'lantern']) {
    const context = await browser.newContext({ viewport: { width: W, height: H } });
    // the first-time hints off, in the team build's store and the demo's (?demo=1 keeps its keys under tbwcr.demo., D171)
    await context.addInitScript(([k]) => { try { for (const key of [k, k.replace('tbwcr.', 'tbwcr.demo.')]) localStorage.setItem(key, JSON.stringify({ off: true, seen: {} })); } catch { /* ignore */ } }, [HINTS_KEY]);
    if (st.profile) await context.addInitScript(([k, json]) => { try { localStorage.setItem(k, json); } catch { /* ignore */ } }, [PROFILE_KEY, JSON.stringify(st.profile())]);
    await context.addInitScript(() => {
      let s = 0x2f6b9d1;
      Math.random = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    });
    const page = await context.newPage();
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    try {
      await page.goto(`${pathToFileURL(FILE).href}?${st.query}&guide=0&speed=instant&art=${art}`);
      await page.waitForFunction(() => window.__ui);
      await idle(page);
      await st.go(page, art);
      await page.mouse.move(1, 1);
      await page.evaluate(() => { if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); });
      await page.waitForFunction(() => !document.querySelector('#boot, .toast, #banner.on'), null, { timeout: 9000, polling: 100 }).catch(() => {});
      await page.waitForTimeout(1800);
      await idle(page);
      const got = await page.evaluate(() => document.documentElement.dataset.art || 'current');
      if (got !== art) throw new Error(`art is ${got}, wanted ${art}`);
      const file = path.join(HALVES, `${name}-${art}${CHECK ? `-${W}` : ''}.png`);
      const k = W / 1366;
      await page.screenshot({ path: file, type: 'png', ...(st.crop && !CHECK ? { clip: { x: st.crop[0] * k, y: st.crop[1] * k, width: st.crop[2] * k, height: st.crop[3] * k } } : {}) });
      (files[name] ||= {})[art] = file;
      console.log(`${path.basename(file)}${errors.length ? `  console errors: ${errors.join(' | ')}` : ''}`);
      if (errors.length) bad++;
    } catch (e) { console.log(`${name} ${art} NOT REACHED: ${e.message.split('\n')[0]}`); bad++; } finally { await context.close(); }
  }
}

if (!CHECK) {
  // compose: today | Lantern (the close-ups at 2x); a Lantern-only state (R7) alone, in greyscale when it says so
  const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
  const b64 = (f) => fs.readFileSync(f).toString('base64');
  async function compose(out, spec) {
    const data = await page.evaluate(async (S) => {
      const load = (s) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = `data:image/png;base64,${s}`; });
      const blocks = [];
      for (const b of S.blocks) blocks.push({ ...b, imgs: await Promise.all(b.imgs.map(load)) });
      const gap = 18; const head = 40; const lab = 30; let Wd = 0; let Ht = 0;
      for (const b of blocks) { const w = b.imgs.reduce((a, i) => a + i.width * (b.k || 1), 0) + gap * (b.imgs.length - 1); Wd = Math.max(Wd, w); Ht += head + lab + Math.max(...b.imgs.map((i) => i.height * (b.k || 1))) + gap; }
      const cv = document.createElement('canvas'); cv.width = Wd + 2 * gap; cv.height = Ht + gap; const c = cv.getContext('2d');
      c.fillStyle = '#17120d'; c.fillRect(0, 0, cv.width, cv.height); c.textBaseline = 'middle'; c.imageSmoothingQuality = 'high';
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
    const f = files[name]; const st = STATES[name]; if (!f || !f.lantern || st.part) continue;
    const k = st.crop ? 1.6 : 1;
    const blocks = st.lanternOnly
      ? [{ title: st.title, imgs: [b64(f.lantern)], labels: ['Lantern, greyscale'], grey: !!st.grey, k }]
      : [{ title: st.title, imgs: [b64(f.current), b64(f.lantern)], labels: [LABEL.current, LABEL.lantern], grey: !!st.grey, k }];
    if (!st.lanternOnly && !f.current) continue;
    const w = st.with && files[st.with]; // a second state in the same picture (the bar's two moments)
    if (w && w.current && w.lantern) blocks.push({ title: STATES[st.with].title, imgs: [b64(w.current), b64(w.lantern)], labels: [LABEL.current, LABEL.lantern], k });
    await compose(path.join(OUT, `${String(st.n).padStart(2, '0')}-${name}-side-by-side.jpg`), { blocks });
  }
  await page.close();
}
await browser.close();
process.exitCode = bad ? 1 : 0;
