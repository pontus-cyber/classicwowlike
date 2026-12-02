// Screenshots of art overhaul stage A0 (docs/specs/art-overhaul.md; docs/art/style-guide.md, draft; D184, D185): the
// real client at 1366x768, today's look (the art switch off) beside Lantern Gouache (?art=lantern), same seed and state,
// one side-by-side image per state, plus one page of the style guide's palette and icon grid (style-guide-sheet.png).
// States are reached with the Dev ops (window.__ui.dev) at Instant speed, as in docs/art/proof-slice/shots.mjs.
//   node tools/build.mjs --out /tmp/tbwcr-wt-ui/game.html
//   NODE_PATH=/opt/npm-tools/node_modules node docs/art/overhaul/a0/shots.mjs --file /tmp/tbwcr-wt-ui/game.html
//        [--out docs/art/overhaul/a0] [--halves /tmp/tbwcr-wt-ui/a0-halves] [--states a,b] [--no-sheet]
// Exit 1 when a state is not reached or a page logs a console error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { paintTones, LANTERN_HEROES as LANTERN_HERO_LOOKS, DEFAULT_KEY } from '../../../../src/ui/art-figures.js'; // A2 moved the paint kit there
import { SCENES } from '../../../../src/ui/art-scenes.js'; // A3 moved the Lantern places there (the camp's fire: the class select's)

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../..');
const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const FILE = path.resolve(arg('--file', '/tmp/tbwcr-wt-ui/game.html'));
const OUT = path.resolve(arg('--out', HERE));
const HALVES = path.resolve(arg('--halves', '/tmp/tbwcr-wt-ui/a0-halves'));
const PICK = arg('--states', null);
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
const fight = (classId, zone, ids, passes) => async (page) => {
  await dev(page, 'build', { classId, zone });
  await dev(page, 'fight', { ids });
  await gotIt(page);
  for (let i = 0; i < passes; i++) { await page.keyboard.press('KeyX'); await idle(page); await gotIt(page); }
};
/** HUD, screens and nameplates hidden: only the scene canvas is seen (the close-up). */
const bare = async (page) => { await page.addStyleTag({ content: '#app > :not(#world), body > :not(#app) { visibility: hidden !important; }' }); await idle(page); };
const STATES = {
  '1-zone1-fight': { title: 'Zone 1 fight (Amberfold Downs): Rogue vs Hedge Ogre, Scarecrow Hexer, Barn Wolf, round 2',
    go: fight('rogue', 1, ['z1_hedge_ogre', 'z1_scarecrow_hexer', 'z1_barn_wolf'], 1) },
  '2-zone2-elite-fight': { title: 'Zone 2 elite fight (Greywater Fens): Hunter and Ridgewolf vs Bargh the Drowned King, Deathblow pending',
    go: fight('hunter', 2, ['z2_bargh'], 0) },
  '3-hero-closeup': { title: 'Hero close-up: Hunter and Ridgewolf in zone 1 (HUD hidden, 3x pixels)',
    go: async (page) => { await fight('hunter', 1, ['z1_hedge_ogre'], 0)(page); await bare(page); }, clip: { x: 285, y: 400, width: 330, height: 225 }, dpr: 3 },
};
const LABEL = { current: 'Today (art switch off)', lantern: 'Lantern Gouache after A0 (?art=lantern, draft)' };

const { chromium } = loadPlaywright();
const browser = await chromium.launch();
let bad = 0;
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(HALVES, { recursive: true });
const names = PICK ? PICK.split(',').filter((n) => STATES[n]) : Object.keys(STATES);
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
      // clean: no boot screen, toast or banner, and the round's floating numbers gone
      await page.waitForFunction(() => !document.querySelector('#boot, .toast, #banner.on'), null, { timeout: 9000, polling: 100 }).catch(() => {});
      await page.waitForTimeout(2600);
      await idle(page);
      const got = await page.evaluate(() => document.documentElement.dataset.art || 'current');
      if (got !== art) throw new Error(`art is ${got}, wanted ${art}`);
      const file = path.join(HALVES, `${name}-${art}.png`);
      await page.screenshot({ path: file, type: 'png', ...(st.clip ? { clip: st.clip } : {}) });
      (files[name] ||= {})[art] = file;
      console.log(`${path.basename(file)}${errors.length ? `  console errors: ${errors.join(' | ')}` : ''}`);
      if (errors.length) bad++;
    } catch (e) { console.log(`${name} ${art} NOT REACHED: ${e.message.split('\n')[0]}`); bad++; } finally { await context.close(); }
  }
}

// side by side: today on the left, Lantern on the right, a title and a label over each half
const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
for (const [name, f] of Object.entries(files)) {
  if (!f.current || !f.lantern) continue;
  const a = fs.readFileSync(f.current).toString('base64'); const b = fs.readFileSync(f.lantern).toString('base64');
  const data = await page.evaluate(async ([a64, b64, title, la, lb]) => {
    const load = (s) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = `data:image/png;base64,${s}`; });
    const [A, B] = await Promise.all([load(a64), load(b64)]);
    const k = A.height > 700 ? 1 : 2; const gap = 18 * k; const head = 70 * k; const cv = document.createElement('canvas');
    cv.width = A.width + B.width + gap; cv.height = Math.max(A.height, B.height) + head;
    const c = cv.getContext('2d'); c.fillStyle = '#17120d'; c.fillRect(0, 0, cv.width, cv.height);
    c.textBaseline = 'middle';
    c.font = `600 ${19 * k}px "Palatino Linotype", Palatino, Georgia, serif`; c.fillStyle = '#f1e3c0'; c.fillText(title, 14 * k, 21 * k);
    c.font = `500 ${15 * k}px system-ui, "Segoe UI", sans-serif`; c.fillStyle = '#cdbc97';
    c.fillText(la, 14 * k, 52 * k); c.fillText(lb, A.width + gap + 14 * k, 52 * k);
    c.fillStyle = '#d9a441'; c.fillRect(A.width + gap, 40 * k, 4 * k, 24 * k);
    c.drawImage(A, 0, head); c.drawImage(B, A.width + gap, head);
    return cv.toDataURL('image/jpeg', 0.9).split(',')[1];
  }, [a, b, STATES[name].title, LABEL.current, LABEL.lantern]);
  const out = path.join(OUT, `${name}-side-by-side.jpg`);
  fs.writeFileSync(out, Buffer.from(data, 'base64'));
  console.log(path.relative(ROOT, out));
}
await page.close();

// ------------------------------------------------------------------ the style guide sheet (sections 2 and 7)
if (!args.includes('--no-sheet')) {
  const css = fs.readFileSync(path.join(ROOT, 'src/ui/tokens.css'), 'utf8');
  const i = css.indexOf(':root[data-art="lantern"] {');
  const block = css.slice(i, css.indexOf('}', i)).replace(/\/\*[\s\S]*?\*\//g, '');
  const tok = Object.fromEntries([...block.matchAll(/(--lg-[\w-]+)\s*:\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2].toLowerCase()]));
  const PAINTS = [['--lg-dusk', 'dusk slate'], ['--lg-fen', 'fen green'], ['--lg-moss', 'moss'], ['--lg-ochre', 'ochre'], ['--lg-lantern', 'lantern'],
    ['--lg-paper', 'paper'], ['--lg-umber', 'umber board'], ['--lg-ink', 'ink'], ['--lg-water', 'water']];
  const RESERVED = [['--lg-madder', 'madder red', 'danger only'], ['--lg-violet', 'Dimming violet', 'the Dimming only']];
  const SCHOOLS = [['phys', 'Physical'], ['fire', 'Fire'], ['frost', 'Frost'], ['arcane', 'Arcane'], ['shadow', 'Shadow'], ['nature', 'Nature'],
    ['heal', 'Healing'], ['poison', 'Poison'], ['earth', 'Earth'], ['gold', 'Gold, loot'], ['danger', 'Danger'], ['dimming', 'The Dimming']];
  const zone1 = SCENES.farmland.key;
  const data = {
    paints: PAINTS.map(([t, n]) => ({ t, n, hex: tok[t], v: paintTones(tok[t], zone1) })),
    reserved: RESERVED.map(([t, n, r]) => ({ t, n, r, hex: tok[t] })),
    schools: SCHOOLS.map(([k, n]) => ({ k, n, body: tok[`--lg-school-${k}`], deep: tok[`--lg-school-${k}-deep`] })),
    keys: [['Zone 1, farmland', SCENES.farmland.key], ['Zone 2, wetlands', SCENES.wetlands.key], ['Camp at dusk (the fire)', SCENES.select.key]].map(([n, k]) => ({ n, ...k })),
    hunter: LANTERN_HERO_LOOKS.hunter, def: DEFAULT_KEY,
  };
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  body { margin: 0; background: #efe4c8; color: #2b2118; font: 15px system-ui, "Segoe UI", sans-serif; }
  .page { width: 1560px; padding: 34px 40px 30px; box-sizing: border-box; }
  h1 { font: 600 30px "Palatino Linotype", Palatino, Georgia, serif; margin: 0 0 2px; }
  .sub { color: #6a5a40; margin-bottom: 22px; }
  h2 { font: 600 19px "Palatino Linotype", Palatino, Georgia, serif; margin: 0 0 10px; }
  .row { display: flex; gap: 26px; align-items: flex-start; }
  .card { background: #f6eed8; border-radius: 10px 6px 9px 5px; box-shadow: inset 0 0 0 1px rgba(43,33,24,.35), 2px 3px 0 rgba(43,33,24,.18); padding: 16px 18px; }
  .dark { background: #17120d; color: #efe6d0; box-shadow: inset 0 0 0 1px rgba(208,170,96,.35), 2px 3px 0 rgba(43,33,24,.25); }
  .dark h2 { color: #f1e3c0; }
  .sw { display: grid; grid-template-columns: repeat(9, 1fr); gap: 12px; }
  .chip { font-size: 12px; line-height: 1.35; }
  .chip .v { display: flex; height: 54px; border-radius: 6px; overflow: hidden; box-shadow: inset 0 0 0 1px rgba(43,33,24,.3); }
  .chip .v i { flex: 1; } .chip .v i:nth-child(2) { flex: 2; }
  .chip b { display: block; font-size: 13px; margin-top: 6px; } .chip code { font: 12px ui-monospace, Menlo, Consolas, monospace; color: #5a4a34; }
  .note { font-size: 12.5px; color: #5a4a34; margin-top: 10px; }
  .dark .note { color: #bfb299; }
  .res { display: flex; gap: 14px; margin-top: 12px; }
  .res .chip { width: 160px; } .res .v { height: 34px; }
  canvas { display: block; flex: none; }
  .schools { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px 12px; }
  .schools div { font-size: 12.5px; text-align: center; } .schools code { display: block; font: 11px ui-monospace, Menlo, Consolas, monospace; color: #bfb299; }
  .keys { display: flex; gap: 14px; }
  .keys .k { flex: 1; font-size: 12.5px; }
  .keys .k .bar { height: 26px; border-radius: 5px; margin-bottom: 5px; }
  .ig { display: flex; gap: 22px; align-items: flex-start; }
  .legend { font-size: 12.5px; line-height: 1.55; } .legend span { display: inline-block; width: 12px; height: 12px; border-radius: 2px; vertical-align: -1px; margin-right: 6px; }
  .q { display: flex; gap: 14px; align-items: flex-end; } .q div { text-align: center; font-size: 12px; }
  </style></head><body><div class="page">
  <h1>Lantern Gouache: palette and icon grid</h1>
  <div class="sub">Style guide sheet, art overhaul stage A0 (docs/art/style-guide.md, sections 2 and 7). Draft, for the Lead and the owner. Every colour is a token in src/ui/tokens.css.</div>
  <div class="card"><h2>1. Paints, each in its three values under zone 1's sun (edge, base, lit)</h2>
    <div class="sw" id="paints"></div>
    <div class="res" id="reserved"></div>
    <div class="note">Edge: base darkened 30 %, mixed 30 % toward the key's shadow colour. Lit: base lightened 16 %, mixed 45 % toward the key's lit colour. Reserved colours are never used for anything else.</div>
  </div>
  <div class="row" style="margin-top:22px">
    <div class="card" style="width:640px;flex:none"><h2>2. One key light per scene</h2><div class="keys" id="keys"></div>
      <div style="margin-top:16px;gap:18px" class="row"><canvas id="light" width="300" height="260" style="width:300px;height:260px"></canvas>
      <div class="legend" style="flex:1;min-width:250px"><b>The light rule</b><br>The side facing the key gets a lit band (1.3 units), the far side a darker band of the shape's own hue (2 units; 3 on an elite). The masses take a glaze toward the far side and contact shade at the feet, with gouache grain. No outlines: the bands sit inside each shape.<br><br>The two figures: lit from the right (zone 1's sun) and from the left (zone 2's). Each shape is one fill; the bands are part of it.</div></div>
    </div>
    <div class="card dark" style="flex:1;min-width:0"><h2>3. Spell effects and icon grounds by school</h2><div class="schools" id="schools"></div>
      <div class="note">A paper core, a body in the school colour, sparks mixing both. Icon grounds run from the body colour (upper right) to the deep colour (lower left). Never red, unless it is danger; never violet, unless it is the Dimming.</div></div>
  </div>
  <div class="card dark" style="margin-top:22px"><h2>4. The icon grid (stage A1): a 64-unit master, drawn in code at every size</h2>
    <div class="ig"><canvas id="grid" width="400" height="400" style="width:400px;height:400px"></canvas>
      <div style="flex:1">
        <div class="legend"><span style="background:#8f6f33"></span>Frame band: the outer 4 units (the quality frame)<br>
          <span style="background:#d9a441"></span>Live area: 56 x 56 &nbsp; <span style="background:#f1e3c0"></span>Keylines: square 40, round 44, tall 32 x 48, wide 48 x 32<br>
          Strokes 4 units (1.5 px at 24 px); smallest detail and gap 3 units; below 32 px the simple form. One object, faces right, weapons on the diagonal, the icon's light from the upper right.</div>
        <div style="margin-top:16px"><b>Quality frames: line and corner notches as well as colour</b></div>
        <div class="q" id="quality" style="margin-top:8px"></div>
        <div style="margin-top:16px"><b>Two sample glyphs, enlarged and at 48 and 24 px</b> (illustrations of the rules, not the A1 set)</div>
        <div class="q" id="samples" style="margin-top:8px"></div>
      </div></div>
  </div>
  </div><script>
  const D = ${JSON.stringify(data)};
  const el = (t, h) => { const e = document.createElement(t); if (h != null) e.innerHTML = h; return e; };
  for (const p of D.paints) { const c = el('div'); c.className = 'chip'; c.innerHTML = '<div class="v"><i style="background:' + p.v.edge + '"></i><i style="background:' + p.hex + '"></i><i style="background:' + p.v.lit + '"></i></div><b>' + p.n + '</b><code>' + p.t + '</code><br><code>' + p.hex + '</code>'; document.getElementById('paints').append(c); }
  for (const p of D.reserved) { const c = el('div'); c.className = 'chip'; c.innerHTML = '<div class="v"><i style="background:' + p.hex + '"></i></div><b>' + p.n + ' (' + p.r + ')</b><code>' + p.t + ' ' + p.hex + '</code>'; document.getElementById('reserved').append(c); }
  for (const k of D.keys) { const c = el('div'); c.className = 'k'; c.innerHTML = '<div class="bar" style="background:linear-gradient(90deg,' + k.shade + ',' + k.lit + ')"></div><b>' + k.n + '</b><br>key at ' + k.x + ' of the width<br><code>lit ' + k.lit + ' / shade ' + k.shade + '</code>'; document.getElementById('keys').append(c); }
  // schools: an effect blob (paper core, body, fading) over the dark panel, and the icon ground
  for (const s of D.schools) {
    const c = el('div'); const cv = el('canvas'); cv.width = 150; cv.height = 64; const g = cv.getContext('2d');
    const r = g.createRadialGradient(40, 32, 2, 40, 32, 30); r.addColorStop(0, '#f1e3c0'); r.addColorStop(0.28, s.body); r.addColorStop(1, s.body + '00');
    g.fillStyle = r; g.beginPath(); g.arc(40, 32, 30, 0, 7); g.fill();
    const lg = g.createLinearGradient(124, 10, 82, 54); lg.addColorStop(0, s.body); lg.addColorStop(1, s.deep);
    g.fillStyle = lg; g.beginPath(); g.roundRect(84, 8, 48, 48, 5); g.fill(); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1; g.stroke();
    c.append(cv); c.append(el('div', '<b>' + s.n + '</b><code>' + s.body + ' / ' + s.deep + '</code>')); document.getElementById('schools').append(c);
  }
  // the light rule: one simple figure lit from the right, then from the left (bands 4 px per actor unit, to be read)
  { const cv = document.getElementById('light'); const g = cv.getContext('2d'); g.fillStyle = '#d8c9a4'; g.fillRect(0, 0, cv.width, cv.height);
    const T = D.paints.find((p) => p.t === '--lg-moss').v; const U = 4;
    const band = (cx, cy, half, dir) => { const n = Math.hypot(1, 0.32); const lx = dir / n; const ly = -0.32 / n;
      const gr = g.createLinearGradient(cx - lx * half, cy - ly * half, cx + lx * half, cy + ly * half); const w = 2 * half;
      const d = 2 * U / w; const e = 1.3 * U / w; const s = 0.7 * U / w;
      gr.addColorStop(0, T.edge); gr.addColorStop(d, T.edge); gr.addColorStop(d + s, T.base); gr.addColorStop(1 - e - s, T.base); gr.addColorStop(1 - e, T.lit); gr.addColorStop(1, T.lit); return gr; };
    const figure = (cx, dir) => {
      g.fillStyle = 'rgba(43,33,24,0.26)'; g.beginPath(); g.ellipse(cx, 228, 46, 9, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(43,33,24,0.32)'; g.beginPath(); g.ellipse(cx, 227, 25, 5, 0, 0, 7); g.fill();
      for (const lx of [-9, 9]) { g.fillStyle = band(cx + lx, 196, 8, dir); g.beginPath(); g.roundRect(cx + lx - 8, 166, 16, 62, 8); g.fill(); }
      g.fillStyle = band(cx, 130, 30, dir); g.beginPath(); g.ellipse(cx, 130, 30, 44, 0, 0, 7); g.fill();
      g.fillStyle = band(cx, 66, 19, dir); g.beginPath(); g.arc(cx, 66, 19, 0, 7); g.fill();
      g.fillStyle = D.keys[0].lit; g.beginPath(); g.arc(cx + dir * 58, 26, 10, 0, 7); g.fill(); g.strokeStyle = 'rgba(43,33,24,.45)'; g.lineWidth = 1; g.stroke();
    };
    figure(80, 1); figure(220, -1);
    g.fillStyle = '#2b2118'; g.font = '12px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('key to the right', 80, 252); g.fillText('key to the left', 220, 252);
  }
  // the icon grid at 6 px per unit
  { const cv = document.getElementById('grid'); const g = cv.getContext('2d'); const K = 6; const O = 8;
    g.fillStyle = '#0f0c09'; g.fillRect(0, 0, cv.width, cv.height);
    const u = (v) => O + v * K;
    g.fillStyle = '#2a2018'; g.beginPath(); g.roundRect(u(0), u(0), 64 * K, 64 * K, 6 * K); g.fill();
    g.strokeStyle = 'rgba(143,111,51,.9)'; g.lineWidth = 4 * K; g.beginPath(); g.roundRect(u(2), u(2), 60 * K, 60 * K, 5 * K); g.stroke();
    g.strokeStyle = 'rgba(241,227,192,.12)'; g.lineWidth = 1; for (let i = 0; i <= 64; i += 4) { g.beginPath(); g.moveTo(u(i), u(0)); g.lineTo(u(i), u(64)); g.moveTo(u(0), u(i)); g.lineTo(u(64), u(i)); g.stroke(); }
    g.strokeStyle = '#d9a441'; g.lineWidth = 2; g.setLineDash([]); g.strokeRect(u(4), u(4), 56 * K, 56 * K);
    g.strokeStyle = 'rgba(241,227,192,.8)'; g.lineWidth = 1.5; g.setLineDash([6, 4]);
    g.strokeRect(u(12), u(12), 40 * K, 40 * K); g.beginPath(); g.arc(u(32), u(32), 22 * K, 0, 7); g.stroke();
    g.strokeRect(u(16), u(8), 32 * K, 48 * K); g.strokeRect(u(8), u(16), 48 * K, 32 * K); g.setLineDash([]);
    g.fillStyle = '#f1e3c0'; g.font = '13px system-ui'; g.fillText('64', u(29), u(63) + 2); g.fillText('56', u(30), u(58)); g.fillText('40', u(30), u(50));
  }
  // a glyph by the rules: three values, the light from the upper right, on its school ground, in its quality frame
  function tile(size, ground, deep, frame, fw, notches, glyph) {
    const cv = el('canvas'); cv.width = size * 2; cv.height = size * 2; cv.style.width = size + 'px'; cv.style.height = size + 'px';
    const g = cv.getContext('2d'); g.scale(size * 2 / 64, size * 2 / 64);
    const gr = g.createLinearGradient(60, 4, 4, 60); gr.addColorStop(0, ground); gr.addColorStop(1, deep);
    g.fillStyle = gr; g.beginPath(); g.roundRect(0, 0, 64, 64, 6); g.fill();
    const v = g.createRadialGradient(32, 30, 18, 32, 32, 46); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.45)'); g.fillStyle = v; g.fill();
    if (glyph) glyph(g, size);
    g.strokeStyle = frame; g.lineWidth = fw; g.beginPath(); g.roundRect(fw / 2 + 0.5, fw / 2 + 0.5, 63 - fw, 63 - fw, 6); g.stroke();
    // corner notches: a filled triangle in the corner, in the frame colour (upper right, lower left, upper left, lower right)
    g.fillStyle = frame; const C = [[64, 0, -1, 1], [0, 64, 1, -1], [0, 0, 1, 1], [64, 64, -1, -1]];
    for (let i = 0; i < notches; i++) { const [x, y, sx, sy] = C[i]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + sx * 15, y); g.lineTo(x, y + sy * 15); g.closePath(); g.fill(); }
    return cv;
  }
  const BAND = (g, x0, y0, x1, y1, edge, base, lit) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, edge); gr.addColorStop(0.3, edge); gr.addColorStop(0.36, base); gr.addColorStop(0.74, base); gr.addColorStop(0.8, lit); gr.addColorStop(1, lit); return gr; };
  const blade = (g, size) => { // a straight knife on the diagonal, point to the upper right
    g.save(); g.translate(32, 32); g.rotate(Math.PI / 4);
    g.fillStyle = BAND(g, -6, 0, 6, 0, '#5f6168', '#c9c4b4', '#f4ecd8'); g.beginPath(); g.moveTo(-5, 6); g.lineTo(0, -26); g.lineTo(5, 6); g.closePath(); g.fill();
    g.fillStyle = '#d9a441'; g.fillRect(-11, 6, 22, 5); g.fillStyle = '#5a3f28'; g.fillRect(-3, 11, 6, 12); g.fillStyle = '#d9a441'; g.beginPath(); g.arc(0, 25, 4, 0, 7); g.fill();
    if (size >= 32) { g.strokeStyle = 'rgba(43,33,24,.35)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, -20); g.lineTo(0, 4); g.stroke(); }
    g.restore();
  };
  const flame = (g, size) => {
    g.fillStyle = BAND(g, 16, 40, 48, 24, '#8a3a14', '#e0782e', '#f2c56b'); g.beginPath(); g.moveTo(32, 8); g.bezierCurveTo(46, 22, 52, 34, 46, 46); g.bezierCurveTo(42, 56, 22, 58, 18, 46); g.bezierCurveTo(14, 36, 20, 30, 24, 22); g.bezierCurveTo(26, 30, 30, 32, 32, 28); g.bezierCurveTo(34, 20, 30, 14, 32, 8); g.fill();
    g.fillStyle = '#f1e3c0'; g.beginPath(); g.moveTo(33, 30); g.bezierCurveTo(40, 38, 40, 46, 33, 49); g.bezierCurveTo(26, 47, 27, 40, 33, 30); g.fill();
  };
  const QUAL = [['Junk', '#9d9d9d', 1, 0], ['Common', '#f2f2f2', 1.5, 0], ['Uncommon', '#4fe05a', 2, 1], ['Rare', '#5aa0ff', 2, 2], ['Epic', '#c27aff', 2.5, 4]];
  for (const [n, col, w, k] of QUAL) { const d = el('div'); d.append(tile(64, '#5a5048', '#1f1b18', col, w, k, null)); d.append(el('div', n)); document.getElementById('quality').append(d); }
  const S = D.schools; const phys = S.find((s) => s.k === 'phys'); const fire = S.find((s) => s.k === 'fire');
  for (const [glyph, sc, q] of [[blade, phys, 2], [flame, fire, 1]]) for (const size of [96, 48, 24]) { const d = el('div'); d.append(tile(size, sc.body, sc.deep, q === 2 ? '#5aa0ff' : '#f2f2f2', q === 2 ? 2 : 1.5, q === 2 ? 2 : 0, glyph)); d.append(el('div', size === 96 ? 'enlarged' : size + ' px')); document.getElementById('samples').append(d); }
  </script></body></html>`;
  const sheet = await browser.newPage({ viewport: { width: 1560, height: 1000 }, deviceScaleFactor: 1 });
  const errs = []; sheet.on('pageerror', (e) => errs.push(e.message)); sheet.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await sheet.setContent(html);
  await sheet.waitForTimeout(300);
  const out = path.join(OUT, 'style-guide-sheet.png');
  await sheet.screenshot({ path: out, fullPage: true });
  console.log(`${path.relative(ROOT, out)}${errs.length ? `  errors: ${errs.join(' | ')}` : ''}`);
  if (errs.length) bad++;
  await sheet.close();
}
await browser.close();
process.exitCode = bad ? 1 : 0;
