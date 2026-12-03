#!/usr/bin/env node
/**
 * qa/browser/lantern-qa.mjs - art overhaul stage A6 (docs/specs/art-overhaul.md 3; D196, draft): the readability rules
 * R1-R9 (docs/art/README.md 6) checked on the real client with Lantern Gouache forced on, at 1366x768 and 1920x1080, in
 * one rerunnable script. With no --file it builds this worktree's game with Lantern as its default art (tools/build.mjs
 * --art lantern, build-path.mjs); every page also gets ?art=lantern, so a team build works too.
 *
 *   NODE_PATH=/opt/npm-tools/node_modules node qa/browser/lantern-qa.mjs [--file <build>] [--sizes 1366x768,1920x1080]
 *        [--out /tmp/tbwcr-<worktree>/lantern-qa] [--r9 [--r9-runs 3]] [--json <file>] [--look current] [--states map,deathblow]
 * --look current runs the same checks on today's look (?art=current; pictures in --out too), the baseline for a finding.
 *
 * States (each size, each in a fresh context, Instant speed unless noted): class select, the start camp (?demo=1&prep=1),
 * the zone 1 chart, a quiet fight (Mage vs a Mire Brute, no wind-up), Bargh's Deathblow in round 3 (Hunter), the loot
 * panel after a kill, the character sheet, the finale (Gulmar the Lampdrinker). Pictures of every state go to --out (the
 * R6 and R7 greyscale ones too) for review.
 * Checks:
 *   R1  DOM: no visible element paints a danger red (madder; hue 345-20, saturated) unless it is the Deathblow, LETHAL,
 *       MAIMED or the danger cue. Canvas: the quiet fight's world shows no danger red (under 0.05 % of its pixels); the
 *       Deathblow fight shows it (its ring, stroke and wedge). Greyscale picture of the Deathblow fight for review.
 *   R2  the Deathblow's name is stated in at most two places on screen (the world's plan banner and its own intent).
 *   R3  in the Deathblow's round at least one bar button carries the answer ring (wu-ans) and shows its key (11 px or more).
 *   R4  each health bar's text against its fill (and its empty track when the bar is not full): contrast 4.5:1 or more,
 *       the fill and track colours sampled from the screen.
 *   R5  each big intent row shows an icon, a number of 16 px or more at 1366x768 and its target.
 *   R6  greyscale picture of the fight with #hud hidden (review): r6-<size>.png.
 *   R7  greyscale picture of the chart (review): r7-<size>.png.
 *   R8  no visible text under 11 px at 1366x768 (the count under 12 px is reported).
 *   R9  with --r9: qa/browser/frame-time.mjs on the team build (today's look and Lantern interleaved in one run).
 *   No console or page error on any page.
 * Exit 0 when every automatic check passes, 1 otherwise. The review pictures are listed at the end.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolveBuild, BUILD_DIR, REPO } from './build-path.mjs';

const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const LOOK = arg('--look', 'lantern'); // --look current: the same checks on today's look (the baseline a finding is weighed against)
const FILE = resolveBuild(arg('--file', null), { art: LOOK === 'lantern' ? 'lantern' : null });
const SIZES = arg('--sizes', '1366x768,1920x1080').split(',').map((s) => s.split('x').map(Number));
const OUT = path.resolve(arg('--out', path.join(BUILD_DIR, 'lantern-qa')));
const JSON_OUT = arg('--json', null);
fs.mkdirSync(OUT, { recursive: true });
function loadPlaywright() {
  for (const base of ['/home/claude/tools-ui/package.json', import.meta.url, '/opt/npm-tools/node_modules/package.json', '/opt/npm-tools/package.json']) {
    try { return createRequire(base)('playwright'); } catch { /* next */ }
  }
  throw new Error('playwright not found');
}
const { chromium } = loadPlaywright();

const results = []; // { rule, size, state, ok, note, review }
const record = (rule, size, state, ok, note, review = false) => { results.push({ rule, size, state, ok, note, review }); console.log(`${ok ? (review ? 'REVIEW' : 'pass  ') : 'FAIL  '} ${rule} ${size} ${state}: ${note}`); };

// ------------------------------------------------------------------ the states
const ONLY = arg("--states", null);
const STATES = {
  select: { query: '' },
  camp: { query: 'demo=1&prep=1&seed=7', go: async (P) => { await P.page.locator('#create .ccard[data-cls="hunter"]').click(); await P.idle(); await P.page.getByRole('button', { name: 'Enter the world' }).click(); await P.idle(); } },
  map: { query: 'seed=2', go: async (P) => { await P.dev('build', { classId: 'hunter', zone: 1, level: 4 }); await P.dev('reveal', {}); if ((await P.page.evaluate(() => window.__ui.view().phase)) !== 'MAP') { await P.page.getByRole('button', { name: 'Set out' }).first().click(); await P.idle(); await P.page.waitForTimeout(800); } } },
  quiet: { query: 'seed=5&classic=1', fight: true, go: async (P) => { await P.dev('build', { classId: 'mage', zone: 2, level: 16 }); await P.dev('god', { on: true }); await P.dev('fight', { ids: ['z2_mire_brute'], level: 17 }); } },
  deathblow: { query: 'seed=5&classic=1', fight: true, go: async (P) => {
    await P.dev('build', { classId: 'hunter', zone: 2, level: 14 }); await P.dev('god', { on: true }); await P.dev('fight', { ids: ['z2_bargh'] });
    for (let i = 0; i < 2; i++) { await P.page.keyboard.press('KeyX'); await P.idle(); }
  } },
  loot: { query: 'seed=5&classic=1', go: async (P) => { await P.dev('build', { classId: 'hunter', zone: 1, level: 6 }); await P.dev('god', { on: true }); await P.dev('fight', { ids: ['z1_barn_wolf'], level: 2 }); await P.dev('kill', {}); await P.idle(); } },
  character: { query: 'seed=5&classic=1', go: async (P) => { await P.dev('build', { classId: 'hunter', zone: 2 }); await P.page.evaluate(() => window.__ui.openWin('character')); await P.idle(); } },
  finale: { query: 'seed=5&classic=1', fight: true, go: async (P) => { await P.dev('build', { classId: 'hunter', zone: 2, level: 16 }); await P.dev('god', { on: true }); await P.dev('fight', { ids: ['z2_gulmar'] }); } },
};

// ------------------------------------------------------------------ in-page measures
/** R1 (DOM), R2, R3, R5, R8 in the page. */
function domChecks() {
  const vis = (e) => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth; };
  const rgbs = (s) => [...String(s).matchAll(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/g)].map((m) => [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]]);
  const isRed = ([r, g, b, a]) => {
    if (a < 0.35) return false; const mx = Math.max(r, g, b) / 255; const mn = Math.min(r, g, b) / 255; const l = (mx + mn) / 2; const d = mx - mn;
    if (d < 0.2) return false; const s = d / (1 - Math.abs(2 * l - 1)); if (s < 0.45 || l < 0.18 || l > 0.7) return false;
    let h; if (mx === r / 255) h = ((g - b) / 255 / d) % 6; else if (mx === g / 255) h = (b - r) / 255 / d + 2; else h = (r - g) / 255 / d + 4; h = (h * 60 + 360) % 360;
    return h >= 345 || h <= 12;
  };
  const DANGER = '[class*="db"], [class*="deathblow"], [class*="Deathblow"], [class*="lethal"], [class*="maim"], [class*="danger"], [class*="dmark"], .flag.wu, [data-danger], [class*="xhard"], [class*="xk-hard"], .mnode .cl.lvl';
  // (the chart's far-too-hard mark and a place's level in its con colour, deadly when far above the hero, are danger cues: A4)
  const red = [];
  const all = [...document.querySelectorAll('body *')].filter(vis);
  for (const e of all) {
    const cs = getComputedStyle(e);
    const paints = [...rgbs(cs.backgroundColor), ...rgbs(cs.backgroundImage), ...(e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) ? rgbs(cs.color) : []),
      ...(parseFloat(cs.borderTopWidth) > 0 ? rgbs(cs.borderTopColor) : [])];
    if (paints.some(isRed) && !e.closest(DANGER) && !/^(deathblow|lethal|maimed)\b/i.test((e.textContent || '').trim())) red.push(`${e.tagName.toLowerCase()}.${[...e.classList].join('.')} "${(e.textContent || '').trim().slice(0, 30)}"`);
  }
  // R2: where the Deathblow's own name stands (the deepest elements that hold it)
  const v = window.__ui.view(); const c = v.combat; const db = c && (c.windups || []).find((w) => w.deathblow);
  let r2 = null;
  if (db) {
    const name = db.name || (db.ability && db.ability.name) || null;
    if (name) { const holders = all.filter((e) => e.textContent.includes(name) && ![...e.children].some((k) => k.textContent.includes(name))); r2 = { name, n: holders.length, where: holders.map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')}`) }; }
  }
  // R3: the answer ring on the bar and its key
  const ans = [...document.querySelectorAll('.wu-ans')].filter(vis).map((b) => {
    const keys = [...b.querySelectorAll('*')].filter((k) => vis(k) && k.children.length === 0 && /^\s*[0-9]\s*$/.test(k.textContent));
    return { key: keys.length ? keys[0].textContent.trim() : null, px: keys.length ? parseFloat(getComputedStyle(keys[0]).fontSize) : 0 };
  });
  // R5: the big intent rows
  const intents = [...document.querySelectorAll('.tk.big')].filter(vis).map((t) => {
    const b = t.querySelector('.tv b'); const i = t.querySelector('.tv i'); const img = t.querySelector('img, i.b-ic, .ic');
    return { num: b ? b.textContent.trim() : null, px: b ? parseFloat(getComputedStyle(b).fontSize) : 0, target: i ? i.textContent.trim() : null, icon: !!img };
  });
  // R8: visible text sizes
  const sizes = []; const small = [];
  for (const e of all) {
    if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    const px = parseFloat(getComputedStyle(e).fontSize); if (px === 0) continue; sizes.push(px); // font-size 0: text hidden on purpose (a quiet place's level dot)
    if (px < 11) small.push(`${e.tagName.toLowerCase()}.${[...e.classList].join('.')} ${px}px "${e.textContent.trim().slice(0, 24)}"`);
  }
  // R4: the health bars, their text colour and boxes (the fills are sampled from the screen)
  const bars = [...document.querySelectorAll('.bar.hp')].filter(vis).map((b) => {
    const r = b.getBoundingClientRect(); const f = b.querySelector('.fill'); const fr = f ? f.getBoundingClientRect() : null;
    const txt = [...b.querySelectorAll('*')].concat([b]).find((k) => [...k.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
    return { cls: b.className, text: b.textContent.trim().slice(0, 20), col: txt ? getComputedStyle(txt).color : null, box: [r.x, r.y, r.width, r.height], fill: fr ? fr.width / r.width : 1 };
  });
  return { red: [...new Set(red)].slice(0, 20), redN: red.length, r2, ans, intents, under11: small.slice(0, 15), n11: small.length, n12: sizes.filter((x) => x < 12).length, nText: sizes.length, bars, art: document.documentElement.dataset.art || null };
}

// ------------------------------------------------------------------ pixels (decoded in a helper page)
let helper = null;
async function pixels(buf, fn, a) {
  return helper.evaluate(async ([b64, src, x]) => {
    const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode();
    const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const c = cv.getContext('2d'); c.drawImage(img, 0, 0);
    const d = c.getImageData(0, 0, cv.width, cv.height); return new Function('d', 'x', src)(d, x); // eslint-disable-line no-new-func
  }, [buf.toString('base64'), fn, a]);
}
const RED_SHARE = `let n = 0; const p = d.data; for (let i = 0; i < p.length; i += 4) { const r = p[i], g = p[i + 1], b = p[i + 2];
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx - mn < 60 || mx < 90) continue; if (r !== mx) continue; const h = (g - b) / (mx - mn) * 60; if ((h <= 12 && h >= -15) && (mx - mn) / mx > 0.5) n++; }
  return n / (p.length / 4);`;
const SAMPLE = `const at = (x, y) => { const i = (Math.round(y) * d.width + Math.round(x)) * 4; return [d.data[i], d.data[i + 1], d.data[i + 2]]; }; return x.map(([px, py]) => at(px, py));`;
const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const contrast = (a, b) => { const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const parseRgb = (s) => (String(s).match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);

// ------------------------------------------------------------------ run
const browser = await chromium.launch();
helper = await browser.newPage();
const errors = [];
for (const [W, H] of SIZES) {
  const size = `${W}x${H}`;
  for (const [name, S] of Object.entries(STATES).filter(([n]) => !ONLY || ONLY.split(',').includes(n))) {
    const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    await context.addInitScript(() => { try { for (const k of ['tbwcr.hints.v2', 'tbwcr.demo.hints.v2']) localStorage.setItem(k, JSON.stringify({ off: true, seen: {} })); } catch { /* ignore */ } });
    const page = await context.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    const idle = async () => { for (let i = 0; i < 200; i++) { if (await page.evaluate(() => !!window.__ui && window.__ui.idle && window.__ui.idle() && !window.__ui.playingEvent())) return; await page.waitForTimeout(50); } };
    const P = { page, idle, dev: async (op, a) => { await page.evaluate(([o, x]) => window.__ui.dev(o, x), [op, a]); await page.waitForTimeout(250); await idle(); } };
    try {
      await page.goto(`${pathToFileURL(FILE).href}?${S.query ? `${S.query}&` : ''}guide=0&art=${LOOK}&speed=instant`, { waitUntil: 'load' });
      await page.waitForFunction(() => !!window.__ui, null, { timeout: 20000 }); await idle();
      if (S.go) await S.go(P);
      const got = page.getByRole('button', { name: 'Got it' }); if (await got.count()) { await got.first().click(); await idle(); }
      await page.mouse.move(2, 2); await page.waitForTimeout(S.fight ? 1800 : 700);
      const shot = await page.screenshot({ path: path.join(OUT, `${name}-${size}.png`) });
      const D = await page.evaluate(domChecks);
      if ((D.art || 'current') !== LOOK) record('setup', size, name, false, `the page plays ${D.art || 'current'}, not ${LOOK}`);
      record('R1', size, name, D.redN === 0, D.redN ? `danger red outside the danger marks: ${D.red.join('; ')}` : 'no danger red outside the Deathblow, LETHAL, MAIMED and the danger cue');
      if (S.fight) {
        const world = await page.locator('canvas').first().screenshot();
        const share = await pixels(world, RED_SHARE);
        if (name === 'quiet') record('R1', size, name, share < 0.0005, `world pixels in danger red: ${(share * 100).toFixed(3)} % (want under 0.05 %)`);
        if (name === 'deathblow') {
          record('R1', size, name, share > 0.0005, `world pixels in danger red: ${(share * 100).toFixed(3)} % (the Deathblow's ring, stroke and wedge)`);
          await page.addStyleTag({ content: 'html { filter: grayscale(1); }' }); await page.waitForTimeout(150);
          await page.screenshot({ path: path.join(OUT, `r1-grey-${size}.png`) });
          record('R1', size, name, true, `greyscale picture r1-grey-${size}.png: the Deathblow mark is the first thing seen`, true);
          record('R2', size, name, !!D.r2 && D.r2.n <= 2, D.r2 ? `"${D.r2.name}" stands in ${D.r2.n} places: ${D.r2.where.join(', ')}` : 'no Deathblow found');
          record('R3', size, name, D.ans.length > 0 && D.ans.every((a) => a.key && a.px >= 11), D.ans.length ? `answer ring on ${D.ans.length} button(s), keys ${D.ans.map((a) => `${a.key} (${a.px}px)`).join(', ')}` : 'no bar button carries the answer ring');
          await page.addStyleTag({ content: '#hud { visibility: hidden !important; }' }); await page.waitForTimeout(150);
          await page.screenshot({ path: path.join(OUT, `r6-${size}.png`) });
          record('R6', size, name, true, `greyscale picture with #hud hidden: r6-${size}.png`, true);
        }
        if (D.intents.length) {
          const bad = D.intents.filter((t) => !t.icon || !t.num || (W === 1366 && t.px < 16));
          record('R5', size, name, bad.length === 0, `${D.intents.length} intent rows; numbers ${[...new Set(D.intents.map((t) => `${t.px}px`))].join(', ')}; targets ${D.intents.map((t) => t.target || '-').join(', ')}${bad.length ? `; short: ${JSON.stringify(bad)}` : ''}`);
        }
        // R4 (on the shot taken before the greyscale)
        const res = [];
        for (const b of D.bars) {
          const [x, y, w, h] = b.box; const col = parseRgb(b.col); // three points on the fill (and on the track), the median kept: a mote or flake drifting over one point does not decide it
          const med = (v) => v.sort((p, q) => p - q)[1];
          const fillPts = [0.06, 0.12, 0.18].map((k) => [x + Math.max(4, w * k), y + h * 0.5]);
          const trackPts = b.fill < 0.95 ? [0.02, 0.025, 0.03].map((k) => [x + w - Math.max(3, w * k), y + h * 0.5]) : [];
          const cs = [med((await pixels(shot, SAMPLE, fillPts)).map((p) => contrast(col, p)))];
          if (trackPts.length) cs.push(med((await pixels(shot, SAMPLE, trackPts)).map((p) => contrast(col, p))));
          res.push({ bar: b.text, c: cs.map((v) => v.toFixed(1)) });
        }
        if (res.length) { const min = Math.min(...res.flatMap((r) => r.c.map(Number))); record('R4', size, name, min >= 4.5, `text against fill / track: ${res.map((r) => `${r.bar} ${r.c.join(' / ')}`).join('; ')} (min ${min.toFixed(1)})`); }
      }
      if (name === 'map') {
        await page.addStyleTag({ content: 'html { filter: grayscale(1); }' }); await page.waitForTimeout(150);
        await page.screenshot({ path: path.join(OUT, `r7-${size}.png`) });
        record('R7', size, name, true, `greyscale chart: r7-${size}.png`, true);
      }
      if (W === 1366) record('R8', size, name, D.n11 === 0, `${D.nText} text elements; under 11 px: ${D.n11}${D.n11 ? ` (${D.under11.join('; ')})` : ''}; under 12 px: ${D.n12}`);
    } catch (e) { record('setup', size, name, false, `did not reach the state: ${e.message.split('\n')[0]}`); }
    record('errors', size, name, errs.length === 0, errs.length ? errs.join(' | ').slice(0, 300) : 'no console or page error');
    errors.push(...errs);
    await context.close();
  }
}
await browser.close();

if (args.includes('--r9')) {
  const team = path.join(BUILD_DIR, 'game.html');
  spawnSync(process.execPath, [path.join(REPO, 'tools/build.mjs'), '--out', team, '--quiet'], { cwd: REPO });
  const r = spawnSync(process.execPath, [path.join(REPO, 'qa/browser/frame-time.mjs'), '--file', team, '--runs', arg('--r9-runs', '3')], { cwd: REPO, encoding: 'utf8', env: process.env });
  const lines = (r.stdout || '').split('\n').filter((l) => /->|R9 limit/.test(l));
  for (const l of lines) record('R9', '1366x768', l.split(':')[0], /\+(\d+\.\d+) ms/.test(l) && Number(l.match(/\+(-?\d+\.\d+) ms/)[1]) <= 2, l.trim());
  console.log((r.stdout || '').split('\n').filter((l) => l.startsWith('|')).join('\n'));
}

const fails = results.filter((r) => !r.ok);
console.log(`\nlantern-qa: ${results.length} checks, ${fails.length} failed, ${results.filter((r) => r.review).length} pictures to review in ${OUT}`);
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify({ file: FILE, results }, null, 1));
process.exitCode = fails.length ? 1 : 0;
