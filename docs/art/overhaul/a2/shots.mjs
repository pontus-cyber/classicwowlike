// Screenshots of art overhaul stage A2, actors and animation (docs/specs/art-overhaul.md 3; docs/art/style-guide.md 6, 8,
// draft; D184, D185, D187): the real client at 1366x768, today's look (the art switch off) beside Lantern Gouache
// (?art=lantern), same seed and state, as side-by-side images; close-ups at 3x pixels with the HUD hidden. States are reached
// with the Dev ops (window.__ui.dev) at Instant speed, as docs/art/overhaul/a0/shots.mjs does.
//   node tools/build.mjs --out /tmp/tbwcr-wt-ui/game.html
//   NODE_PATH=/opt/npm-tools/node_modules node docs/art/overhaul/a2/shots.mjs --file /tmp/tbwcr-wt-ui/game.html
//        [--out docs/art/overhaul/a2] [--halves /tmp/tbwcr-wt-ui/a2-halves] [--sets heroes,zone1,...] [--grey]
// --grey also writes each Lantern half in greyscale with the HUD hidden (readability rule R6). Exit 1 when a state is not
// reached or a page logs a console error.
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
const HALVES = path.resolve(arg('--halves', '/tmp/tbwcr-wt-ui/a2-halves'));
const SETS = (arg('--sets', 'heroes')).split(',');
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
/** A fight, then `passes` rounds passed with key X (the engage round is the first). */
const fight = (classId, zone, ids, passes = 0) => async (page) => {
  await dev(page, 'build', { classId, zone });
  await dev(page, 'fight', { ids });
  await gotIt(page);
  for (let i = 0; i < passes; i++) { await page.keyboard.press('KeyX'); await idle(page); await gotIt(page); }
};
/** HUD, screens and nameplates hidden: only the scene canvas is seen. */
const bare = async (page) => { await page.addStyleTag({ content: '#app > :not(#world), body > :not(#app) { visibility: hidden !important; }' }); await idle(page); };
// a hero's close-up: the hero's box at 3x pixels, HUD hidden (the hero stands at 0.27 of the width in a fight)
const HERO_CLIP = { x: 300, y: 405, width: 150, height: 210 };
const STATES = {
  'heroes-fight': { set: 'heroes', title: 'Zone 1 fight (Amberfold Downs): Rogue vs Hedge Ogre, Scarecrow Hexer, Barn Wolf, round 2',
    go: fight('rogue', 1, ['z1_hedge_ogre', 'z1_scarecrow_hexer', 'z1_barn_wolf'], 1) },
  'close-hunter': { set: 'heroes', title: 'Hunter', go: async (page) => { await fight('hunter', 1, ['z1_hedge_ogre'])(page); await bare(page); }, clip: HERO_CLIP, dpr: 3 },
  'close-rogue': { set: 'heroes', title: 'Rogue (round 2, out of stealth)', go: async (page) => { await fight('rogue', 1, ['z1_hedge_ogre'], 1)(page); await bare(page); }, clip: HERO_CLIP, dpr: 3 },
  'close-mage': { set: 'heroes', title: 'Mage', go: async (page) => { await fight('mage', 1, ['z1_hedge_ogre'])(page); await bare(page); }, clip: { ...HERO_CLIP, y: 385, height: 230 }, dpr: 3 },
};
const PET = (classId, petId) => async (page) => { await dev(page, 'build', { classId, zone: 1, petId }); await dev(page, 'fight', { ids: ['z1_hedge_ogre'] }); await gotIt(page); await bare(page); };
Object.assign(STATES, {
  'pets-fight': { set: 'pets', title: 'Zone 2 elite fight: Hunter and Ridgewolf vs Bargh the Drowned King', go: fight('hunter', 2, ['z2_bargh']) },
  'close-ridgewolf': { set: 'pets', title: 'Hunter and Ridgewolf, 3x pixels, HUD hidden', go: PET('hunter', 'ridgewolf'), clip: { x: 300, y: 430, width: 280, height: 185 }, dpr: 3 },
});
Object.assign(STATES, {
  'zone1-fight': { set: 'zone1', title: 'Zone 1 fight: Hunter vs Hedge Ogre, Scarecrow Hexer, Furrow Boar, Hedgerow Cutpurse', go: fight('hunter', 1, ['z1_hedge_ogre', 'z1_scarecrow_hexer', 'z1_furrow_boar', 'z1_hedgerow_cutpurse']) },
  'zone2-elite': { set: 'zone2', title: 'Zone 2 elite fight: Hunter and Ridgewolf vs Bargh the Drowned King, Deathblow pending', go: fight('hunter', 2, ['z2_bargh']) },
  'zone2-fight': { set: 'zone2', title: 'Zone 2 fight: Mage vs Reed Stalker, Bog Witch, Mistfang Hound', go: fight('mage', 2, ['z2_reed_stalker', 'z2_bog_witch', 'z2_mist_hound']) },
  'boss-belk': { set: 'boss', title: 'Dungeon boss (zone 1): Rogue vs Warden Belk of Harrow and a Rust-Shackled Guard', go: fight('rogue', 1, ['z1_belk', 'z1_rust_shackled_guard'], 1) },
  'boss-mawgrim': { set: 'boss', title: 'Dungeon boss (zone 2): Mage vs Mawgrim of the Locks and the Weir Crawler', go: fight('mage', 2, ['z2_mawgrim', 'z2_weir_crawler']) },
});
const LABEL = { current: 'Today (art switch off)', lantern: 'Lantern Gouache after A2 (?art=lantern, draft)' };

const { chromium } = loadPlaywright();
const browser = await chromium.launch();
let bad = 0;
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(HALVES, { recursive: true });
const names = Object.keys(STATES).filter((n) => SETS.includes(STATES[n].set));
const files = {};
for (const name of names) {
  const st = STATES[name];
  for (const art of ['current', 'lantern']) {
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: st.dpr || 1 });
    await context.addInitScript(([k]) => { try { localStorage.setItem(k, JSON.stringify({ off: true, seen: {} })); } catch { /* ignore */ } }, [HINTS_KEY]);
    // the same idle moment in both looks: Math.random seeded (sparks, float jitter), as qa/browser/canvas-shot.mjs does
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
      await st.go(page);
      await page.mouse.move(1, 1);
      await page.evaluate(() => { if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); });
      await page.waitForFunction(() => !document.querySelector('#boot, .toast, #banner.on'), null, { timeout: 9000, polling: 100 }).catch(() => {});
      await page.waitForTimeout(2600);
      await idle(page);
      const got = await page.evaluate(() => document.documentElement.dataset.art || 'current');
      if (got !== art) throw new Error(`art is ${got}, wanted ${art}`);
      const file = path.join(HALVES, `${name}-${art}.png`);
      await page.screenshot({ path: file, type: 'png', ...(st.clip ? { clip: st.clip } : {}) });
      (files[name] ||= {})[art] = file;
      if (GREY && art === 'lantern' && !st.clip) {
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

// compose: a fight today | Lantern, then (heroes) a row of close-ups today and a row in Lantern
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
const blocks = [];
for (const name of names.filter((n) => !STATES[n].clip)) {
  const f = files[name]; if (!f || !f.current || !f.lantern) continue;
  blocks.push({ title: STATES[name].title, imgs: [b64(f.current), b64(f.lantern)], labels: [LABEL.current, LABEL.lantern] });
  if (f.grey) blocks.push({ title: `${STATES[name].title}: Lantern in greyscale, HUD hidden (R6)`, imgs: [b64(f.grey)], labels: ['greyscale'], grey: true });
}
if (SETS.includes('heroes')) {
  const close = ['close-hunter', 'close-rogue', 'close-mage'].filter((n) => files[n] && files[n].current && files[n].lantern);
  if (close.length) {
    blocks.push({ title: 'Close-up at 3x pixels, HUD hidden: today', imgs: close.map((n) => b64(files[n].current)), labels: close.map((n) => STATES[n].title), k: 1 });
    blocks.push({ title: 'Close-up at 3x pixels, HUD hidden: Lantern Gouache after A2', imgs: close.map((n) => b64(files[n].lantern)), labels: close.map((n) => STATES[n].title), k: 1 });
  }
  if (blocks.length) await compose(path.join(OUT, 'heroes-side-by-side.jpg'), { blocks });
}
for (const set of SETS.filter((x) => x !== 'heroes')) {
  const bl = [];
  for (const name of names.filter((n) => STATES[n].set === set)) {
    const f = files[name]; if (!f || !f.current || !f.lantern) continue;
    bl.push({ title: STATES[name].title, imgs: [b64(f.current), b64(f.lantern)], labels: [LABEL.current, LABEL.lantern] });
    if (f.grey) bl.push({ title: `${STATES[name].title}: Lantern in greyscale, HUD hidden (R6)`, imgs: [b64(f.grey)], labels: ['greyscale, HUD hidden'], grey: true, k: 0.6 });
  }
  if (bl.length) await compose(path.join(OUT, `${set}-side-by-side.jpg`), { blocks: bl });
}
await page.close();
await browser.close();
process.exitCode = bad ? 1 : 0;
