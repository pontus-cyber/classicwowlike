// Contact sheets of art overhaul stage A1, icons (docs/specs/art-overhaul.md 3; docs/art/style-guide.md 7, draft; D184,
// D185): every key of the Lantern Gouache icon set (src/ui/art-icons-lantern.js), grouped, with its name, drawn at 48 px
// (icons.png) and at 24 px, the simple form (icons-24.png). Drawn straight from the art module with tokens.css under
// data-art="lantern"; nothing is built and no game runs (as tools/art-sheet.mjs). Also the browser half of the A1 check:
// every key is drawn at 64, 48, 32, 24 and 16 px and the run fails on any error or console error, and the R1 rule is
// measured on the pictures: only the danger keys (the Deathblow, LETHAL, MAIMED) may show madder red.
//   NODE_PATH=/opt/npm-tools/node_modules node docs/art/overhaul/a1/sheet.mjs [--out docs/art/overhaul/a1] [--src src]
// Exit 1 on an error, a key drawn by no group, or an R1 failure.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../..');
const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const OUT = path.resolve(arg('--out', HERE));
const SRC = path.resolve(arg('--src', path.join(ROOT, 'src')));
const ORIGIN = 'http://a1-sheet.local';
function loadPlaywright() {
  for (const base of ['/home/claude/tools-ui/package.json', import.meta.url, '/opt/npm-tools/node_modules/package.json', '/opt/npm-tools/package.json']) {
    try { return createRequire(base)('playwright'); } catch { /* next */ }
  }
  throw new Error('playwright not found');
}

/** Runs in the page: { sheets: { 48: png, 24: png }, keys, drawn, errors, red: [[key, share]] }. */
async function drawSheets() {
  const L = await import('/src/ui/art-icons-lantern.js');
  const C = await import('/src/constants.js');
  const T = await import('/src/ui/ui-text.js');
  const KEYS = Object.keys(L.LANTERN_ICONS);
  const errors = [];
  // ---- names
  const human = (s) => String(s).replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
  const nameOf = (key) => {
    const [ns, id] = key.split(':');
    if (ns === 'spell') return (C.SPELL[id] || Object.values(C.CLASS).map((c) => c.basic).find((b) => b.id === id) || { name: human(id) }).name;
    if (ns === 'talent') return C.TALENT[id] ? C.TALENT[id].name : human(id);
    if (ns === 'status') { const nm = (T.STATUS_INFO[id] || { name: human(id.toLowerCase()) }).name; return Object.entries(T.STATUS_INFO).some(([o, x]) => o !== id && x.name === nm) ? `${nm} (${human(id.toLowerCase())})` : nm; }
    if (ns === 'cons') return (C.CONSUMABLE[id] || { name: human(id) }).name;
    if (ns === 'engage') return (C.ENGAGE_OPTION[id] || { name: human(id) }).name;
    if (ns === 'supply') return human(id.replace(/^prep_/, ''));
    if (ns === 'hall') return (C.META[id] || { name: human(id) }).name || human(id);
    if (ns === 'boon') return `Boon of ${human(id)}`;
    if (ns === 'pet') return (C.PET[id] || { name: human(id) }).name;
    if (ns === 'mark') return { windup: 'Wind-up', deathblow: 'Deathblow', lethal: 'Lethal (health bar)' }[id] || human(id);
    if (ns === 'control') return { TRAP: 'Trap sprung', INTERRUPT: 'Interrupted' }[id] || human(id);
    if (ns === 'node') return human(id);
    if (ns === 'gear') return { offdagger: 'Off-hand knife', dagger: 'Knife, dagger' }[id] || human(id);
    return human(id.replace(/-/g, ', '));
  };
  // ---- groups (every key in one group; a key in none is an error)
  const spellsOf = (cls) => Object.values(C.SPELL).filter((s) => s.cls === cls).map((s) => `spell:${s.id}`);
  const talentsOf = (cls) => Object.values(C.TALENT).filter((t) => t.cls === cls).map((t) => `talent:${t.id}`);
  const pre = (p) => KEYS.filter((k) => k.startsWith(p));
  const ring = (r) => pre('status:').filter((k) => L.LANTERN_ICONS[k].ring === r && L.LANTERN_ICONS[k].ground !== 'danger');
  const RAR = ['junk', 'common', 'uncommon', 'rare', 'epic'];
  const gear = pre('gear:');
  const groups = [
    ['Rogue: the basic attack and every spell', ['spell:strike', ...spellsOf('rogue')]],
    ['Mage: the basic attack and every spell (arcane is periwinkle, style guide 12.2)', ['spell:spark', ...spellsOf('mage')]],
    ['Hunter: the basic attack and every spell', ['spell:auto_shot', ...spellsOf('hunter')]],
    ['Rogue talents (Bladework, Shadowcraft, Venomcraft)', talentsOf('rogue')],
    ['Mage talents (Pyromancy, Rimecraft, Arcanism)', talentsOf('mage')],
    ['Hunter talents (Beastbond, Marksmanship, Wildcraft)', talentsOf('hunter')],
    ['Pet abilities (each pet\'s special)', pre('pet:')],
    ['Buffs (a lantern ring)', ring('buff')],
    ['Debuffs and statuses (a dusk ring, a corner notch)', ring('debuff')],
    ['Danger, madder only here (D120): the Deathblow, LETHAL on a health bar, MAIMED; the wind-up', ['mark:deathblow', 'mark:lethal', 'status:MAIMED', 'mark:windup']],
    ['Enemy actions (intent rows, tracks), control marks', [...pre('intent:'), ...pre('control:')]],
    ['Roles of a pack', pre('role:')],
    ['Engage options (round 1)', pre('engage:')],
    ['Item quality frames: line and corner notches (style guide 7.4), one item in each rarity', RAR.map((r) => `frame:${r}`)],
    ['Gear by kind (frames cycle through the rarities)', gear],
    ['Empty slots on the character sheet', pre('slot:')],
    ['Consumables and junk', [...pre('cons:'), 'item:junk']],
    ['Camp supplies (the start camp)', pre('supply:')],
    ['Currencies and points; the CSS coins and Legacy point', [...pre('cur:'), ...pre('coin:')]],
    ['Quest objectives and contracts (paper, ink)', [...pre('quest:'), ...pre('contract:')]],
    ['Places on the map (round, on the paper chart; A4 draws their states)', pre('node:')],
    ['Hub services, loot rows and seals', [...pre('svc:'), ...pre('loot:'), ...pre('misc:')]],
    ['HUD buttons: micro menu, and the control row (drawn bare on its buttons)', pre('hud:')],
    ['Legacy hall entries', pre('hall:')],
    ['Shrine boons', pre('boon:')],
  ];
  const seen = new Set(groups.flatMap(([, ks]) => ks));
  const left = KEYS.filter((k) => !seen.has(k));
  if (left.length) errors.push(`keys in no group: ${left.join(', ')}`);
  for (const k of seen) if (!k.startsWith('frame:') && !L.LANTERN_ICONS[k]) errors.push(`no such key: ${k}`);
  // ---- every key at five sizes (the browser half of the check)
  let drawn = 0;
  for (const k of KEYS) for (const px of [64, 48, 32, 24, 16]) {
    const cv = document.createElement('canvas'); cv.width = px; cv.height = px;
    try { if (!L.drawLanternIcon(cv.getContext('2d'), k, px, { frame: k.startsWith('gear:') ? 'rare' : null })) errors.push(`not drawn: ${k}`); else drawn++; } catch (e) { errors.push(`${k} at ${px}: ${e.message}`); }
  }
  // ---- R1 on the pictures: the share of madder-red pixels (hue under 16 or over 345 degrees, saturated, not dark)
  const redShare = (cv) => {
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let red = 0; let n = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 128) continue; n++;
      const r = d[i] / 255; const g = d[i + 1] / 255; const b = d[i + 2] / 255; const mx = Math.max(r, g, b); const mn = Math.min(r, g, b); const c = mx - mn;
      if (mx < 0.28 || c / mx < 0.45) continue;
      let h = mx === r ? ((g - b) / c) % 6 : mx === g ? (b - r) / c + 2 : (r - g) / c + 4; h *= 60; if (h < 0) h += 360;
      if (h < 16 || h > 345) red++;
    }
    return n ? red / n : 0;
  };
  const red = [];
  for (const k of KEYS) { const cv = document.createElement('canvas'); cv.width = 48; cv.height = 48; L.drawLanternIcon(cv.getContext('2d'), k, 48); red.push([k, redShare(cv)]); }
  // ---- the sheets
  const sheet = (px) => {
    const cellW = px === 48 ? 112 : 84; const cellH = px + (px === 48 ? 34 : 30); const W = 1500; const PAD = 16; const HEAD = 30;
    const per = Math.floor((W - PAD * 2) / cellW);
    let H = 96;
    for (const [, ks] of groups) H += HEAD + Math.ceil(ks.length / per) * cellH + 10;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H + PAD; const c = cv.getContext('2d');
    c.fillStyle = '#17120d'; c.fillRect(0, 0, W, cv.height);
    c.fillStyle = '#f1e3c0'; c.font = '600 24px "Palatino Linotype", Palatino, Georgia, serif'; c.textBaseline = 'alphabetic';
    c.fillText(`Lantern Gouache icons, art overhaul A1 (draft): every icon at ${px} px${px < 32 ? ', the simple form' : ''}`, PAD, 38);
    c.fillStyle = '#cdbc97'; c.font = '14px system-ui, "Segoe UI", sans-serif';
    c.fillText(`${KEYS.length} keys from ${L.LANTERN_GLYPHS.length} glyphs, on the 64-unit grid of docs/art/style-guide.md 7. Light from the upper right; three values per paint; a cast shadow down and left; madder only on danger, violet only on the Dimming.`, PAD, 62);
    c.fillText('Grounds by school or type; buffs a lantern ring, debuffs a dusk ring with a corner notch; items carry their quality frame. All drawn in code, original.', PAD, 82);
    let y = 96;
    for (const [title, ks] of groups) {
      c.fillStyle = '#f1e3c0'; c.font = '600 16px "Palatino Linotype", Palatino, Georgia, serif'; c.fillText(title, PAD, y + 20); y += HEAD;
      ks.forEach((k, i) => {
        const x = PAD + (i % per) * cellW; const yy = y + Math.floor(i / per) * cellH;
        const t = document.createElement('canvas'); t.width = px; t.height = px;
        try {
          if (k.startsWith('frame:')) L.drawLanternIcon(t.getContext('2d'), 'gear:cutlass', px, { frame: k.slice(6) });
          else L.drawLanternIcon(t.getContext('2d'), k, px, { frame: k.startsWith('gear:') ? RAR[(i + 1) % 5] : null });
        } catch (e) { errors.push(`${k}: ${e.message}`); }
        c.drawImage(t, x + (cellW - px) / 2, yy);
        c.fillStyle = '#d8c8a8'; c.font = `${px === 48 ? 11 : 10}px system-ui, "Segoe UI", sans-serif`; c.textAlign = 'center';
        const name = k.startsWith('frame:') ? human(k.slice(6)) : nameOf(k);
        const words = name.split(' '); const lines = []; let line = '';
        for (const w of words) { const tryLine = line ? `${line} ${w}` : w; if (c.measureText(tryLine).width > cellW - 6 && line) { lines.push(line); line = w; } else line = tryLine; }
        if (line) lines.push(line);
        lines.slice(0, 2).forEach((ln, j) => c.fillText(ln, x + cellW / 2, yy + px + 13 + j * 12, cellW - 4));
        c.textAlign = 'left';
      });
      y += Math.ceil(ks.length / per) * cellH + 10;
    }
    return cv.toDataURL('image/png');
  };
  return { sheets: { 48: sheet(48), 24: sheet(24) }, keys: KEYS.length, glyphs: L.LANTERN_GLYPHS.length, drawn, errors, red };
}

const PAGE = `<!DOCTYPE html><html data-art="lantern"><head><meta charset="utf-8"><link rel="stylesheet" href="/src/ui/tokens.css"></head>
<body><script type="module">
(${drawSheets.toString()})().then((r) => { window.__sheet = r; }, (e) => { window.__sheet = { error: String(e && e.stack || e) }; });
</script></body></html>`;

const { chromium } = loadPlaywright();
const browser = await chromium.launch();
const errors = [];
let r;
try {
  const context = await browser.newContext({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1 });
  await context.route(`${ORIGIN}/**`, async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/sheet.html') return route.fulfill({ body: PAGE, contentType: 'text/html' });
    if (url.pathname.startsWith('/src/')) {
      const f = path.join(SRC, decodeURIComponent(url.pathname.slice('/src/'.length)));
      if (f.startsWith(SRC + path.sep) && fs.existsSync(f) && fs.statSync(f).isFile()) return route.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.css') ? 'text/css' : 'text/javascript' });
    }
    errors.push(`not served: ${url.pathname}`);
    return route.fulfill({ status: 404, body: '' });
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  await page.goto(`${ORIGIN}/sheet.html`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__sheet !== undefined, null, { timeout: 180000 });
  r = await page.evaluate(() => window.__sheet);
  await context.close();
} finally { await browser.close(); }
if (r.error) errors.push(r.error);
if (r.sheets) {
  fs.mkdirSync(OUT, { recursive: true });
  for (const [px, name] of [[48, 'icons.png'], [24, 'icons-24.png']]) { fs.writeFileSync(path.join(OUT, name), Buffer.from(r.sheets[px].split(',')[1], 'base64')); console.log(path.relative(ROOT, path.join(OUT, name))); }
}
errors.push(...(r.errors || []));
// R1: the danger keys show madder; no other key shows more than a trace (antialiased edges of rust or ember)
const DANGER = new Set(['mark:deathblow', 'mark:lethal', 'status:MAIMED']);
const r1 = [];
for (const [k, share] of r.red || []) {
  if (DANGER.has(k) && share < 0.2) r1.push(`${k}: only ${(share * 100).toFixed(1)} % madder`);
  if (!DANGER.has(k) && share > 0.01) r1.push(`${k}: ${(share * 100).toFixed(1)} % red pixels`);
}
const top = (r.red || []).filter(([k]) => !DANGER.has(k)).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, s]) => `${k} ${(s * 100).toFixed(2)} %`);
console.log(`keys ${r.keys}, glyphs ${r.glyphs}, draws ${r.drawn} (5 sizes each), errors ${errors.length}`);
console.log(`R1: danger keys ${[...DANGER].map((k) => `${k} ${((r.red.find((x) => x[0] === k) || [0, 0])[1] * 100).toFixed(0)} %`).join(', ')}; most red of the rest: ${top.join(', ')}`);
if (r1.length) console.log(`R1 FAIL:\n  ${r1.join('\n  ')}`);
if (errors.length) console.log(`ERRORS:\n  ${errors.join('\n  ')}`);
process.exitCode = errors.length || r1.length ? 1 : 0;
