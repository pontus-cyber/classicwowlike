// Frames of art overhaul stage A5, motion and feedback (docs/specs/art-overhaul.md 3; docs/art/style-guide.md 8, 9, 14; draft,
// D184, D185): the real client under ?art=lantern at 1366x768 and 1x speed, stepped with Playwright's fake clock (time,
// timers and requestAnimationFrame move only in the script's steps) and Math.random seeded, so every run gives the same
// frames. Each set plays its moments (a spell, a Deathblow's turns, a crit, a level-up, a loot drop) and saves a frame
// every STEP ms; the set's picks become one key-frame strip (JPG, labelled with the moment and its time) and, for the sets
// marked anim, an animated WebP of the whole run (ffmpeg, libwebp_anim).
//   node tools/build.mjs --out /tmp/tbwcr-wt-ui/game.html
//   NODE_PATH=/opt/npm-tools/node_modules node docs/art/overhaul/a5/frames.mjs --file /tmp/tbwcr-wt-ui/game.html
//        [--out docs/art/overhaul/a5] [--raw /tmp/tbwcr-wt-ui/a5-frames] [--sets rogue,mage,...] [--sheets] [--no-anim]
//        [--motion reduce] [--speed 2] [--size 1920x1080]
// --sheets: also a contact sheet of every frame of a set in --raw (to choose the picks). --motion reduce and --speed 2|4
// play the sets with reduced motion or at that speed (the checks of style guide 8.4), --size at another screen size (the
// crops scaled by its width); their pictures go to --raw only.
// Exit 1 when a set fails or a page logs a console error.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const FILE = path.resolve(arg('--file', '/tmp/tbwcr-wt-ui/game.html'));
const OUT = path.resolve(arg('--out', HERE));
const RAW = path.resolve(arg('--raw', '/tmp/tbwcr-wt-ui/a5-frames'));
const SHEETS = args.includes('--sheets');
const ANIM = !args.includes('--no-anim');
const MOTION = arg('--motion', 'no-preference');
const SPEED = Number(arg('--speed', 1));
const [VW, VH] = arg('--size', '1366x768').split('x').map(Number);
const SC = VW / 1366; // the crops are CSS px at 1366x768
const VARIANT = MOTION === 'reduce' || SPEED !== 1 || VW !== 1366 || VH !== 768;
const STEP = 50; // ms of game time between two frames (20 frames a second)
function loadPlaywright() {
  for (const base of ['/home/claude/tools-ui/package.json', import.meta.url, '/opt/npm-tools/node_modules/package.json', '/opt/npm-tools/package.json']) {
    try { return createRequire(base)('playwright'); } catch { /* next */ }
  }
  throw new Error('playwright not found');
}

// ------------------------------------------------------------------ the sets
// A set: title, query, crop [x, y, w, h] (CSS px at 1366x768), setup(P) to reach its fight, moments: [{ tag, label, go(P), n
// (frames), pick: [frame indices for the strip] }]. P: the page helpers (dev, key, run, ready, castId, pass, view).
const FIGHT_CROP = [290, 240, 920, 420];
const SETS = {
  rogue: {
    title: 'Rogue: every demo spell and engage option in Lantern (strike from stealth, daggers, cosh, bleed, smoke)', query: 'seed=5&classic=1', crop: FIGHT_CROP,
    setup: async (P) => { await P.dev('build', { classId: 'rogue', zone: 2, level: 16 }); await P.dev('god', { on: true }); await P.dev('fight', { ids: ['z2_mire_brute', 'z2_reed_stalker'], level: 19 }); },
    moments: [
      { tag: 'ambush', label: 'Ambush (engage, from stealth)', go: (P) => P.key('KeyQ'), n: 12, pick: [3, 6] },
      { tag: 'gutting_jab', label: 'Gutting Jab', go: (P) => P.castId('gutting_jab'), n: 10, pick: [4] },
      { tag: 'severing_flourish', label: 'Severing Flourish (finisher)', go: (P) => P.castId('severing_flourish'), n: 10, pick: [4] },
      { tag: 'throat_jab', label: 'Throat Jab (silence)', go: (P) => P.castId('throat_jab'), n: 12, pick: [4, 11] },
      { tag: 'gutting_jab2', label: 'Gutting Jab', go: (P) => P.castId('gutting_jab'), n: 6, pick: [] },
      { tag: 'open_vein', label: 'Open Vein (bleed)', go: (P) => P.castId('open_vein'), n: 14, pick: [1, 13] },
      { tag: 'gutting_jab3', label: 'Gutting Jab', go: (P) => P.castId('gutting_jab'), n: 6, pick: [] },
      { tag: 'temple_blow', label: 'Temple Blow (stun)', go: (P) => P.castId('temple_blow'), n: 14, pick: [1, 13] },
      { tag: 'smoke_veil', label: 'Smoke Veil', go: (P) => P.castId('smoke_veil'), n: 16, pick: [8, 15] },
    ],
  },
  mage: {
    title: 'Mage: every demo spell and engage option in Lantern (fire, frost, arcane in periwinkle)', query: 'seed=5&classic=1', crop: FIGHT_CROP,
    setup: async (P) => { await P.dev('build', { classId: 'mage', zone: 2, level: 16 }); await P.dev('god', { on: true }); await P.dev('fight', { ids: ['z2_mire_brute', 'z2_reed_stalker', 'z2_bog_witch'], level: 19 }); },
    moments: [
      { tag: 'binding_glyph', label: 'Binding Glyph (engage)', go: (P) => P.key('KeyW'), n: 14, pick: [8, 12] },
      { tag: 'ember_bolt', label: 'Ember Bolt', go: (P) => P.castId('ember_bolt'), n: 18, pick: [9, 13] },
      { tag: 'frost_lance', label: 'Frost Lance (chill)', go: (P) => P.castId('frost_lance'), n: 14, pick: [5, 8] },
      { tag: 'arcane_ward', label: 'Arcane Ward', go: (P) => P.castId('arcane_ward'), n: 14, pick: [7, 13] },
      { tag: 'rime_burst', label: 'Rime Burst (area, freeze)', go: (P) => P.castId('rime_burst'), n: 22, pick: [11, 16] },
      { tag: 'living_flame', label: 'Living Flame (burn)', go: (P) => P.castId('living_flame'), n: 16, pick: [7, 15] },
      { tag: 'spellsnap', label: 'Spellsnap (silence)', go: (P) => P.castId('spellsnap'), n: 14, pick: [5, 8] },
    ],
  },
  hunter: {
    title: 'Hunter and Ridgewolf: every demo spell and engage option in Lantern (arrows, the mark, traps, the pet)', query: 'seed=5&classic=1', crop: FIGHT_CROP,
    setup: async (P) => { await P.dev('build', { classId: 'hunter', zone: 2, level: 16 }); await P.dev('god', { on: true }); await P.dev('fight', { ids: ['z2_mire_brute', 'z2_reed_stalker'], level: 19 }); },
    moments: [
      { tag: 'lay_trap', label: 'Lay Trap (engage)', go: (P) => P.key('KeyW'), n: 14, pick: [8] },
      { tag: 'keen_shot', label: 'Keen Shot', go: (P) => P.castId('keen_shot'), n: 16, pick: [8, 11] },
      { tag: 'barbed_arrow', label: 'Barbed Arrow (bleed)', go: (P) => P.castId('barbed_arrow'), n: 16, pick: [8, 15] },
      { tag: 'mark_prey', label: 'Mark Prey', go: (P) => P.castId('mark_prey'), n: 14, pick: [8, 13] },
      { tag: 'muzzle_shot', label: 'Muzzle Shot (silence)', go: (P) => P.castId('muzzle_shot'), n: 16, pick: [7, 10] },
      { tag: 'snare_trap', label: 'Snare Trap (stun)', go: (P) => P.castId('snare_trap'), n: 16, pick: [9, 14] },
      { tag: 'mend_companion', label: 'Mend Companion (on the Ridgewolf)', go: (P) => P.castId('mend_companion'), n: 18, pick: [10] },
    ],
  },
  deathblow: {
    title: "The Deathblow builds over its turns and lands: Bargh's Tidefall Slam (rounds 1-3; the hero passes)", query: 'seed=5&classic=1', crop: [250, 150, 1000, 540], anim: true,
    // no god mode: an immune hero takes no Deathblow (it neither lands nor is stopped)
    setup: async (P) => { await P.dev('build', { classId: 'hunter', zone: 2, level: 14 }); await P.dev('fight', { ids: ['z2_bargh'] }); },
    moments: [
      { tag: 'r1', label: 'Round 1: a third of its ring', go: null, n: 8, step: 100, pick: [7] },
      { tag: 'r2', label: 'Round 2: two thirds', go: (P) => P.key('KeyX'), n: 30, step: 100, pick: [29] },
      { tag: 'r3', label: 'Round 3: full, held, its stroke to the hero', go: (P) => P.key('KeyX'), n: 34, step: 100, pick: [33] },
      { tag: 'land', label: 'It lands: wedge, cracks, dim edge, shake', go: (P) => P.key('KeyX'), n: 50, pick: [22, 24, 27, 33] },
    ],
  },
  stopped: {
    title: 'The Deathblow stopped: Muzzle Shot in round 3 breaks its mark (water ring, flakes, Staggered)', query: 'seed=5&classic=1', crop: [250, 150, 1000, 540], anim: true,
    setup: async (P) => {
      await P.dev('build', { classId: 'hunter', zone: 2, level: 14 }); await P.dev('god', { on: true }); await P.dev('fight', { ids: ['z2_bargh'] });
      for (const k of ['KeyX', 'KeyX']) { await P.key(k); await P.run(400); await P.ready(); await P.run(300); }
    },
    moments: [
      { tag: 'held', label: 'Round 3: held', go: null, n: 6, step: 100, pick: [5] },
      { tag: 'stop', label: 'Muzzle Shot stops it: the mark snaps', go: (P) => P.castId('muzzle_shot'), n: 40, pick: [10, 13, 16, 22] },
    ],
  },
  crit: {
    title: 'A crit with the light shake: Gathered Power, then Ember Bolt (Mage)', query: 'seed=5&classic=1', crop: [250, 200, 1000, 480], anim: true,
    setup: async (P) => { await P.dev('build', { classId: 'mage', zone: 2, level: 16 }); await P.dev('god', { on: true }); await P.dev('fight', { ids: ['z2_mire_brute'], level: 19 }); },
    moments: [
      { tag: 'gather', label: 'Gathered Power (engage)', go: (P) => P.key('KeyE'), n: 16, pick: [8] },
      { tag: 'ember', label: 'Ember Bolt crits', go: (P) => P.castId('ember_bolt'), n: 30, pick: [8, 11, 12, 14, 18] },
    ],
  },
  levelup: {
    title: 'Level-up: the column, the rings, motes and a short title over the hero (Hunter, an Opening Shot kill)', query: 'seed=5&classic=1', crop: [120, 60, 1000, 560], anim: true,
    setup: async (P) => {
      await P.dev('build', { classId: 'hunter', zone: 1, level: 4 }); await P.dev('god', { on: true }); await P.dev('fight', { ids: ['z1_barn_wolf'], level: 1 });
      await P.nearLevel();
    },
    moments: [{ tag: 'kill', label: 'The kill, the level', go: (P) => P.key('KeyQ'), n: 64, pick: [20, 28, 36, 48] }],
  },
  victory: {
    title: 'A rare falls: kill puff and shake, the bloom, coins fly to the gold line, the loot lands with its glint, the panel rises', query: 'seed=5&classic=1', crop: [250, 120, 1116, 640], anim: true,
    setup: async (P) => { await P.dev('build', { classId: 'hunter', zone: 1, level: 16 }); await P.dev('god', { on: true }); await P.dev('fight', { ids: ['z1_thistlewick'], level: 3 }); },
    moments: [{ tag: 'kill', label: 'Opening Shot on Mother Thistlewick', go: (P) => P.key('KeyQ'), n: 70, pick: [16, 24, 34, 46, 69] }],
  },
  gulmar: {
    title: 'The finale: Gulmar the Lampdrinker drinks the lamps (his Deathblow), rolls the Black Undertow, calls the Mudlings', query: 'seed=5&classic=1', crop: [200, 90, 1100, 600], anim: true,
    setup: async (P) => {
      await P.dev('build', { classId: 'hunter', zone: 2, level: 16 }); await P.dev('fight', { ids: ['z2_gulmar'] });
      await P.edit((st) => { st.fight.kind = 'finale'; }); // the dev fight played as the demo's finale (its adds are the Mudlings)
      for (const k of ['KeyX', 'KeyX']) { await P.key(k); await P.run(400); await P.ready(); await P.run(300); }
    },
    moments: [
      { tag: 'held', label: 'Round 3: Drink the Lamps held (his own figure, boss scale)', go: null, n: 4, step: 100, pick: [3] },
      { tag: 'drink', label: 'He drinks the place\'s lamps dark, then his Deathblow lands', go: (P) => P.key('KeyX'), n: 46, pick: [15, 19, 23, 30] },
      { tag: 'r4', label: 'Round 4', go: (P) => P.key('KeyX'), n: 0, pick: [] },
      { tag: 'undertow', label: 'The Black Undertow rolls through the hero and the pet', go: (P) => P.key('KeyX'), n: 40, pick: [16, 22, 28] },
      { tag: 'half', label: 'Half health', go: async (P) => { await P.edit((st) => { st.fight.enemies[0].hp = Math.round(st.fight.enemies[0].maxHp * 0.52); }); await P.castId('keen_shot'); }, n: 0, pick: [] },
      { tag: 'mudlings', label: 'Call the Mudlings: two adds rise out of the fen, coated in mud', go: (P) => P.key('KeyX'), n: 44, pick: [16, 24, 40] },
    ],
  },
};
const PICK = arg('--sets', Object.keys(SETS).join(',')).split(',');

// ------------------------------------------------------------------ run
const { chromium } = loadPlaywright();
const browser = await chromium.launch();
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(RAW, { recursive: true });
let bad = 0;
for (const name of PICK) {
  const S = SETS[name]; if (!S) { console.log(`unknown set ${name}`); bad++; continue; }
  const tags = [MOTION === 'reduce' && 'calm', SPEED !== 1 && `x${SPEED}`, (VW !== 1366 || VH !== 768) && `${VW}x${VH}`].filter(Boolean);
  const dir = path.join(RAW, `${name}${tags.length ? `-${tags.join('-')}` : ''}`); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const context = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1, reducedMotion: MOTION });
  await context.addInitScript(() => { try { localStorage.setItem('tbwcr.hints.v2', JSON.stringify({ off: true, seen: {} })); } catch { /* ignore */ } });
  await context.addInitScript(() => {
    let s = 0x2f6b9d1;
    Math.random = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.clock.install({ time: new Date('2026-12-03T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-03T12:00:01Z'));
  const frames = []; // { file, tag, label, i, t }
  try {
    await page.goto(`${pathToFileURL(FILE).href}?${S.query}&guide=0&art=lantern${SPEED !== 1 ? `&speed=${SPEED}` : ''}`, { waitUntil: 'load' });
    const run = async (ms) => { for (let t = 0; t < ms; t += 25) await page.clock.runFor(25); };
    const ready = async () => {
      for (let i = 0; i < 800; i++) {
        const ok = await page.evaluate(() => !!(window.__ui && window.__ui.view) && window.__devDone !== false && !window.__ui.playingEvent());
        if (ok) return; await run(50);
      }
      throw new Error('the game did not become idle');
    };
    const P = {
      page, run, ready,
      view: () => page.evaluate(() => window.__ui.view()),
      dev: async (op, a) => { await page.evaluate(([o, x]) => { window.__devDone = false; Promise.resolve(window.__ui.dev(o, x)).finally(() => { window.__devDone = true; }); }, [op, a]); await run(700); await ready(); },
      key: (k) => page.keyboard.press(k),
      /** Change the run's state (fn edits the serialized state) and load it (window.__ui.loadState). */
      edit: async (fn) => {
        const st = JSON.parse(await page.evaluate(() => { const x = window.__ui.state(); return typeof x === 'string' ? x : JSON.stringify(x); }));
        fn(st);
        if (!(await page.evaluate((x) => window.__ui.loadState(x), JSON.stringify(st)))) throw new Error('the edited state did not load');
        await run(300);
      },
      /** Load the run with the hero 3 XP short of the next level (window.__ui.loadState), so the next kill levels up. */
      nearLevel: async () => {
        const st = JSON.parse(await page.evaluate(() => { const x = window.__ui.state(); return typeof x === 'string' ? x : JSON.stringify(x); }));
        const need = await page.evaluate(() => window.__ui.view().player.xpToNext);
        st.player.xp = Math.max(0, need - 3);
        if (!(await page.evaluate((x) => window.__ui.loadState(x), JSON.stringify(st)))) throw new Error('the near-level state did not load');
        await run(300);
      },
      /** Cast a bar spell by id (its key 1-7), on the first living enemy. */
      castId: async (id) => {
        const i = await page.evaluate((x) => window.__ui.view().player.bar.indexOf(x), id);
        if (i < 0) throw new Error(`${id} is not on the bar`);
        await page.keyboard.press(`Digit${i + 1}`);
      },
    };
    await run(600); await ready();
    await S.setup(P);
    const got = page.getByRole('button', { name: 'Got it' }); if (await got.count()) { await got.first().click(); await run(200); }
    await page.mouse.move(2, 2);
    let t = 0;
    for (const m of S.moments) {
      if (m.go) { await P.dev('refill', {}); await run(300); await m.go(P); }
      const st = m.step || STEP;
      for (let i = 0; i < m.n; i++) {
        await run(st); t += st;
        const file = path.join(dir, `${m.tag}-${String(i).padStart(2, '0')}.png`);
        const [cx, cy, cw, ch] = S.crop.map((v) => Math.round(v * SC));
        await page.screenshot({ path: file, clip: { x: cx, y: cy, width: Math.min(cw, VW - cx), height: Math.min(ch, VH - cy) } });
        frames.push({ file, tag: m.tag, label: m.label, i, t, ms: (i + 1) * st, step: st });
      }
      if (m.go) { await ready(); await run(400); }
    }
    console.log(`${name}: ${frames.length} frames${errors.length ? `  console errors: ${errors.join(' | ')}` : ''}`);
    if (errors.length) bad++;
  } catch (e) { console.log(`${name} FAILED: ${e.message.split('\n')[0]}`); bad++; } finally { await context.close(); }
  if (!frames.length) continue;
  fs.writeFileSync(path.join(dir, 'frames.json'), JSON.stringify(frames.map((f) => ({ ...f, file: path.basename(f.file) })), null, 1));
  if (SHEETS) await sheet(frames, path.join(dir, 'sheet.jpg'), `${S.title}: every frame (${STEP} ms apart)`);
  if (!VARIANT) {
    const picks = S.moments.flatMap((m) => m.pick.map((i) => frames.find((f) => f.tag === m.tag && f.i === i)).filter(Boolean));
    if (picks.length) await strip(picks, path.join(OUT, `${name}-strip.jpg`), S.title);
    if (ANIM && S.anim) anim(frames, path.join(OUT, `${name}.webp`));
  }
}
await browser.close();
process.exitCode = bad ? 1 : 0;

// ------------------------------------------------------------------ pictures
/** A key-frame strip: the picks in a grid of 3 columns, each labelled with its moment and its frame's time. */
async function strip(picks, out, title) {
  const cols = picks.length <= 4 ? 2 : 3; const k = cols === 2 ? 0.62 : 0.5;
  await compose(out, title, picks.map((f) => ({ file: f.file, label: `${f.label} · ${f.ms} ms` })), cols, k);
}
/** Every frame of a set in a grid (to choose the picks). */
async function sheet(frames, out, title) {
  await compose(out, title, frames.map((f) => ({ file: f.file, label: `${f.tag} #${f.i}` })), 6, 0.25);
}
async function compose(out, title, cells, cols, k) {
  const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
  const data = await page.evaluate(async ([T, C, n, K]) => {
    const load = (s) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = `data:image/png;base64,${s}`; });
    const imgs = await Promise.all(C.map((c) => load(c.b64)));
    const w = Math.round(imgs[0].width * K); const h = Math.round(imgs[0].height * K); const gap = 14; const lab = 26; const head = 44;
    const rows = Math.ceil(imgs.length / n);
    const cv = document.createElement('canvas'); cv.width = n * w + (n + 1) * gap; cv.height = head + rows * (h + lab + gap) + gap; const c = cv.getContext('2d');
    c.fillStyle = '#17120d'; c.fillRect(0, 0, cv.width, cv.height); c.imageSmoothingQuality = 'high'; c.textBaseline = 'middle';
    c.font = '600 20px "Palatino Linotype", Palatino, Georgia, serif'; c.fillStyle = '#f1e3c0'; c.fillText(T, gap, head / 2 + 4);
    imgs.forEach((im, i) => {
      const x = gap + (i % n) * (w + gap); const y = head + Math.floor(i / n) * (h + lab + gap);
      c.font = '500 14px system-ui, "Segoe UI", sans-serif'; c.fillStyle = '#cdbc97'; c.fillText(C[i].label, x, y + lab / 2);
      c.drawImage(im, x, y + lab, w, h);
    });
    return cv.toDataURL('image/jpeg', 0.88).split(',')[1];
  }, [title, cells.map((c) => ({ ...c, b64: fs.readFileSync(c.file).toString('base64') })), cols, k]);
  fs.writeFileSync(out, Buffer.from(data, 'base64'));
  await page.close();
  console.log(path.relative(process.cwd(), out));
}
/** An animated WebP of a set's frames (20 a second), 840 px wide, looping. */
function anim(frames, out) {
  const list = path.join(path.dirname(frames[0].file), 'anim.txt');
  fs.writeFileSync(list, frames.map((f) => `file '${f.file}'\nduration ${(f.step || STEP) / 1000}`).join('\n') + `\nfile '${frames[frames.length - 1].file}'\n`);
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-vf', 'scale=840:-2:flags=lanczos,fps=20', '-c:v', 'libwebp_anim', '-quality', '78', '-loop', '0', out]);
  console.log(`${path.relative(process.cwd(), out)} (${Math.round(fs.statSync(out).size / 1024)} KB)`);
}
