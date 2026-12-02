// Screenshots of art overhaul stage A1, icons (docs/specs/art-overhaul.md 3; docs/art/style-guide.md 7, draft; D184,
// D185): the real client at 1366x768, today's look (the art switch off) beside Lantern Gouache (?art=lantern), same seed
// and state, as side-by-side images with 2x crops: the action bar in a fight with a Deathblow due (R1: the danger colour
// on the Deathblow alone; R3: the answers marked on the bar with their keys), the bags with items of every quality, the
// character sheet, an item tooltip. Each state is also shot in greyscale (R1). Fights are reached with the Dev ops at
// Instant speed (as docs/art/overhaul/a2/shots.mjs); the bags and the sheet load one run state made here in Node with
// the engine's own debug builds (gear of four rarities and several kinds, junk, consumables).
//   node tools/build.mjs --out /tmp/tbwcr-a1/game.html
//   NODE_PATH=/opt/npm-tools/node_modules node docs/art/overhaul/a1/shots.mjs --file /tmp/tbwcr-a1/game.html
//        [--out docs/art/overhaul/a1] [--halves /tmp/tbwcr-a1/halves]
// Exit 1 when a state is not reached or a page logs a console error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../..');
const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const FILE = path.resolve(arg('--file', '/tmp/tbwcr-a1/game.html'));
const OUT = path.resolve(arg('--out', HERE));
const HALVES = path.resolve(arg('--halves', '/tmp/tbwcr-a1/halves'));
const HINTS_KEY = 'tbwcr.hints.v2';
function loadPlaywright() {
  for (const base of ['/home/claude/tools-ui/package.json', import.meta.url, '/opt/npm-tools/node_modules/package.json', '/opt/npm-tools/package.json']) {
    try { return createRequire(base)('playwright'); } catch { /* next */ }
  }
  throw new Error('playwright not found');
}

// ---- one run state with mixed gear in the bags and on the hero (the engine's own builds, serialized)
const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
const R = await import(pathToFileURL(path.join(ROOT, 'src/rules.js')).href);
const { CONTENT } = await import(pathToFileURL(path.join(ROOT, 'src/content/index.js')).href);
const build = (classId, zone, level, rarity, seed) => JSON.parse(R.serialize(R.debug.build({ classId, zone, level, rarity, content: CONTENT, seed }).state));
function mixedState() {
  const base = build('hunter', 2, 14, 'uncommon', 5);
  const src = { common: build('mage', 1, 6, 'common', 7), rare: build('rogue', 2, 14, 'rare', 9), epic: build('hunter', 1, 8, 'epic', 11), rare2: build('mage', 2, 14, 'rare', 13), common2: build('rogue', 1, 4, 'common', 17) };
  let n = 900;
  const take = (o, slot) => ({ ...o.player.equipped[slot], uid: `i${n++}` });
  const p = base.player;
  p.bag = [
    ...p.bag,
    take(src.epic, 'weapon'), take(src.rare2, 'weapon'), take(src.common, 'weapon'), take(src.rare, 'offhand'), take(src.rare2, 'offhand'),
    take(src.common, 'offhand'), take(src.common2, 'head'), take(src.rare, 'chest'), take(src.epic, 'ring'), take(src.common2, 'feet'),
    { uid: `i${n++}`, kind: 'junk', name: CONTENT.zones[1].junkNames[1], level: 14, qty: 2 },
    { uid: `i${n++}`, kind: 'junk', name: CONTENT.zones[0].junkNames[0], level: 6, qty: 1 },
    { uid: `i${n++}`, kind: 'cons', id: 'mana_draught', qty: 2 }, { uid: `i${n++}`, kind: 'cons', id: 'greater_healing_draught', qty: 1 },
  ].slice(0, 16);
  p.equipped.head = take(src.rare, 'head'); p.equipped.chest = take(src.epic, 'chest'); p.equipped.neck = take(src.common2, 'neck');
  p.equipped.trinket = take(src.rare2, 'trinket'); p.equipped.weapon = take(src.epic, 'weapon');
  return JSON.stringify(base);
}
const MIXED = mixedState();

const idle = (page) => page.evaluate(async () => { await window.__ui.idle(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); });
const dev = async (page, op, a) => { await page.evaluate(([o, x]) => window.__ui.dev(o, x), [op, a]); await idle(page); };
const gotIt = async (page) => { const b = page.getByRole('button', { name: 'Got it' }); if (await b.count()) { await b.first().click(); await idle(page); } };
const loadMixed = async (page) => { const ok = await page.evaluate((s) => window.__ui.loadState(s), MIXED); if (!ok) throw new Error('loadState refused'); await idle(page); };
/** The union of the boxes of some selectors (page px), padded, inside the viewport. */
const boxOf = (page, sels, pad = 10) => page.evaluate(([ss, p]) => {
  let x0 = Infinity; let y0 = Infinity; let x1 = -Infinity; let y1 = -Infinity;
  for (const s of ss) for (const el of document.querySelectorAll(s)) { const b = el.getBoundingClientRect(); if (b.width < 1 || b.height < 1) continue; x0 = Math.min(x0, b.left); y0 = Math.min(y0, b.top); x1 = Math.max(x1, b.right); y1 = Math.max(y1, b.bottom); }
  if (!Number.isFinite(x0)) return null;
  x0 = Math.max(0, Math.floor(x0 - p)); y0 = Math.max(0, Math.floor(y0 - p)); x1 = Math.min(innerWidth, Math.ceil(x1 + p)); y1 = Math.min(innerHeight, Math.ceil(y1 + p));
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}, [sels, pad]);

const STATES = {
  fight: {
    title: 'A fight, round 2: Hunter (level 14) and Ridgewolf vs Bargh the Drowned King, his Deathblow due in round 3 (R1, R3)',
    go: async (page) => {
      await dev(page, 'build', { classId: 'hunter', zone: 2, level: 14 });
      await dev(page, 'fight', { ids: ['z2_bargh'] });
      await gotIt(page);
      await page.keyboard.press('KeyX'); await idle(page); await gotIt(page);
    },
    crops: [['The action bar with the answers to the Deathblow marked (R3), the control row, the turn prompt, the micro menu (2x)', ['#actionbar', '#actionbar .ctrl', '#turnprompt', '#micromenu']],
      ['The enemy\'s nameplate: the Deathblow banner, its track, its role (2x)', ['.np.sel']], ['The target frame and the player frame with its statuses (2x)', ['#target-frame', '#player-frame']]],
  },
  bags: {
    title: 'The bags: gear in four qualities and several kinds, junk, consumables',
    go: async (page) => { await loadMixed(page); await page.evaluate(() => window.__ui.openWin('bags')); await idle(page); },
    crops: [['The bags (2x)', ['#win-bags']]],
  },
  character: {
    title: 'The character sheet: gear of mixed quality, the slots',
    go: async (page) => { await loadMixed(page); await page.evaluate(() => window.__ui.openWin('character')); await idle(page); },
    crops: [['The slots of the character sheet (2x)', ['#win-character .slot']]],
  },
  tooltip: {
    title: 'An item tooltip over the bags',
    go: async (page) => {
      await loadMixed(page); await page.evaluate(() => window.__ui.openWin('bags')); await idle(page);
      const slot = page.locator('#win-bags .slot.q-epic').first();
      await slot.hover(); await page.waitForTimeout(400); await page.locator('.tooltip').first().waitFor({ state: 'visible', timeout: 4000 });
    },
    crops: [['The tooltip and the item under it (2x)', ['.tooltip', '#win-bags .slot.q-epic']]],
    keepMouse: true,
  },
};
const LABEL = { current: 'Today (art switch off)', lantern: 'Lantern Gouache icons after A1 (?art=lantern, draft)' };

const { chromium } = loadPlaywright();
const browser = await chromium.launch();
let bad = 0;
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(HALVES, { recursive: true });
const files = {};
for (const [name, st] of Object.entries(STATES)) {
  for (const art of ['current', 'lantern']) {
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 });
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
      await page.goto(`${pathToFileURL(FILE).href}?seed=5&classic=1&speed=instant&guide=0&art=${art}`);
      await page.waitForFunction(() => window.__ui);
      await idle(page);
      if (!st.keepMouse) await page.mouse.move(1, 1);
      await st.go(page);
      await page.evaluate(() => { if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); });
      await page.waitForFunction(() => !document.querySelector('#boot, .toast, #banner.on'), null, { timeout: 9000, polling: 100 }).catch(() => {});
      await page.waitForTimeout(1500);
      await idle(page);
      const got = await page.evaluate(() => document.documentElement.dataset.art || 'current');
      if (got !== art) throw new Error(`art is ${got}, wanted ${art}`);
      const file = path.join(HALVES, `${name}-${art}.png`);
      await page.screenshot({ path: file, type: 'png' });
      const crops = [];
      for (const [title, sels] of st.crops) { const box = await boxOf(page, sels); if (box) { const f = path.join(HALVES, `${name}-${art}-crop${crops.length}.png`); await page.screenshot({ path: f, type: 'png', clip: box }); crops.push({ title, file: f }); } }
      (files[name] ||= {})[art] = { file, crops };
      console.log(`${path.basename(file)}${errors.length ? `  console errors: ${errors.join(' | ')}` : ''}`);
      if (errors.length) bad++;
    } catch (e) { console.log(`${name} ${art} NOT REACHED: ${e.message.split('\n')[0]}`); bad++; } finally { await context.close(); }
  }
}

// compose: per state, today | Lantern at full size, then each crop at 2x today | Lantern, then Lantern in greyscale (R1)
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
        c.filter = b.grey ? 'grayscale(1)' : 'none'; c.imageSmoothingEnabled = !(b.k > 1);
        c.drawImage(im, x, y + head + lab, im.width * (b.k || 1), im.height * (b.k || 1)); x += im.width * (b.k || 1) + gap; c.filter = 'none';
      });
      y += head + lab + hh + gap;
    }
    return cv.toDataURL('image/jpeg', 0.9).split(',')[1];
  }, spec);
  fs.writeFileSync(out, Buffer.from(data, 'base64'));
  console.log(path.relative(ROOT, out));
}
for (const [name, st] of Object.entries(STATES)) {
  const f = files[name]; if (!f || !f.current || !f.lantern) continue;
  const blocks = [{ title: st.title, imgs: [b64(f.current.file), b64(f.lantern.file)], labels: [LABEL.current, LABEL.lantern] }];
  f.lantern.crops.forEach((cl, i) => { const ct = f.current.crops[i]; if (ct) blocks.push({ title: cl.title, imgs: [b64(ct.file), b64(cl.file)], labels: [LABEL.current, LABEL.lantern], k: 2 }); });
  blocks.push({ title: `${st.title}: Lantern in greyscale (R1)`, imgs: [b64(f.lantern.file)], labels: ['greyscale'], grey: true, k: 0.6 });
  await compose(path.join(OUT, `${name}-side-by-side.jpg`), { blocks });
}
await page.close();
await browser.close();
process.exitCode = bad ? 1 : 0;
