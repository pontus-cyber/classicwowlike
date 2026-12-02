#!/usr/bin/env node
/**
 * qa/browser/frame-time.mjs - frame time of a fight while its rounds play, today's look against the Lantern art style:
 * readability rule R9 (docs/art/README.md 6: a stage may raise the median frame time of a fight by at most 2 ms) and the
 * done-when line of art overhaul stage A0 (docs/specs/art-overhaul.md 3: R9 passes while a round plays, no first-paint
 * spikes over 16 ms). It is the headless timing method of the proof slice (docs/art/proof-slice-2026-11-25.md 6: headless
 * Chromium, the time spent in the page's requestAnimationFrame callbacks per frame, 3 runs each), written down as a script.
 *
 *   NODE_PATH=/opt/npm-tools/node_modules node qa/browser/frame-time.mjs [--file <build>] [--runs 3] [--arts current,lantern]
 *        [--fights zone1,bargh] [--rounds 3] [--flush] [--json <file>]
 *   (no --file: builds this worktree's own build, build-path.mjs)
 *
 * Each measurement: a fresh page at 1366x768 (device pixel ratio 1) at the game's normal speed, ?seed=5&classic=1, the art
 * style from ?art=; the fight is set up with the Dev ops (window.__ui.dev; god mode on so no round ends the run), then the
 * script waits 1.5 s and times ROUNDS rounds: the engage round (key Q, the first engage option) and then the basic attack
 * (key A), each to the end of its animation (window.__ui.idle). An init script wraps requestAnimationFrame: the time of
 * every callback is summed per frame (callbacks with the same timestamp are one frame; the game's loop is
 * Scene.frame and the nameplates). With --flush every frame also reads one pixel of the scene canvas at the end of its
 * callbacks, which makes the browser rasterise the frame's canvas drawing inside the timed callback (a stricter number:
 * without it a software canvas rasterises after the callback, outside the timing).
 *
 * Reported per fight and look: frames, the median, 95th percentile and largest frame time; the largest after the first
 * second of the timed window and the number of frames over 16 ms after it; the median gap between frames. Runs of the two
 * looks alternate (current, lantern, current, ...) so a busy machine weighs on both alike. The verdict per fight: the
 * median of the Lantern runs' medians against today's (R9: at most +2 ms), and no Lantern frame over 16 ms after the first
 * second. Exit 1 when a verdict fails, a fight is not reached or a page logs an error; 2 on a usage error.
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolveBuild } from './build-path.mjs';

const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const FILE = resolveBuild(arg('--file', null));
const RUNS = Number(arg('--runs', 3));
const ARTS = arg('--arts', 'current,lantern').split(',');
const ROUNDS = Number(arg('--rounds', 3));
const FLUSH = args.includes('--flush');
const JSON_OUT = arg('--json', null);
const HINTS_KEY = 'tbwcr.hints.v2';
const R9_MS = 2; // R9: the median may rise by at most this much
const SPIKE_MS = 16; // A0: no frame over this after the first second
const WARM_MS = 1000; // the first second of the timed window, left out of the spike check
const SETTLE_MS = 1500; // wait after the fight is set up, before the timing starts
const FIGHTS = {
  zone1: { label: 'zone 1, three enemies (Rogue vs Hedge Ogre, Scarecrow Hexer, Barn Wolf)', classId: 'rogue', zone: 1, ids: ['z1_hedge_ogre', 'z1_scarecrow_hexer', 'z1_barn_wolf'] },
  bargh: { label: 'zone 2 elite (Hunter and Ridgewolf vs Bargh the Drowned King)', classId: 'hunter', zone: 2, ids: ['z2_bargh'] },
};
const PICK = arg('--fights', 'zone1,bargh').split(',');
for (const f of PICK) if (!FIGHTS[f]) { console.error(`unknown fight ${f} (zone1, bargh)`); process.exit(2); }

function loadPlaywright() {
  for (const base of ['/home/claude/tools-ui/package.json', import.meta.url, '/opt/npm-tools/node_modules/package.json', '/opt/npm-tools/package.json']) {
    try { return createRequire(base)('playwright'); } catch { /* next */ }
  }
  throw new Error('playwright not found (looked in /home/claude/tools-ui, next to this file and in /opt/npm-tools)');
}
const quant = (xs, q) => { if (!xs.length) return NaN; const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * (s.length - 1) + 0.5))]; };
const f2 = (x) => (Number.isFinite(x) ? x.toFixed(2) : '-');

/** Times the rAF callbacks of each frame (installed before the game's scripts run). */
function timer(flush) {
  const raf = window.requestAnimationFrame.bind(window);
  const ft = { on: false, t0: 0, frames: [], byTs: new Map() };
  window.__ft = ft;
  window.requestAnimationFrame = (cb) => raf((ts) => {
    const s = performance.now();
    try { cb(ts); } finally {
      if (flush) { const cv = document.getElementById('world'); if (cv) cv.getContext('2d').getImageData(0, 0, 1, 1); }
      if (ft.on) {
        const d = performance.now() - s;
        let f = ft.byTs.get(ts);
        if (!f) { f = { ts, at: s - ft.t0, ms: 0 }; ft.byTs.set(ts, f); ft.frames.push(f); }
        f.ms += d;
      }
    }
  });
}

async function measure(browser, fight, art) {
  const F = FIGHTS[fight];
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
  await context.addInitScript(([k]) => { try { localStorage.setItem(k, JSON.stringify({ off: true, seen: {} })); } catch { /* ignore */ } }, [HINTS_KEY]);
  await context.addInitScript(timer, FLUSH);
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  const idle = () => page.evaluate(async () => { await window.__ui.idle(); });
  try {
    await page.goto(`${pathToFileURL(FILE).href}?seed=5&classic=1&guide=0&art=${art}`);
    await page.waitForFunction(() => window.__ui);
    await idle();
    const got = await page.evaluate(() => document.documentElement.dataset.art || 'current');
    if (got !== art) throw new Error(`art is ${got}, wanted ${art}`);
    for (const [op, a] of [['build', { classId: F.classId, zone: F.zone }], ['god', { on: true }], ['fight', { ids: F.ids }]]) {
      await page.evaluate(([o, x]) => window.__ui.dev(o, x), [op, a]); await idle();
    }
    const gotIt = page.getByRole('button', { name: 'Got it' }); if (await gotIt.count()) { await gotIt.first().click(); await idle(); }
    await page.mouse.move(1, 1);
    await page.waitForTimeout(SETTLE_MS);
    if (!(await page.evaluate(() => !!(window.__ui.view().combat)))) throw new Error('no fight on screen');
    await page.evaluate(() => { window.__ft.t0 = performance.now(); window.__ft.on = true; });
    let rounds = 0;
    for (let r = 0; r < ROUNDS; r++) {
      const v = await page.evaluate(() => { const c = window.__ui.view().combat; return c && !c.over ? { engage: !!c.engage } : null; });
      if (!v) break;
      await page.keyboard.press(v.engage ? 'KeyQ' : 'KeyA');
      await page.waitForTimeout(100); await idle(); await page.waitForTimeout(250);
      rounds++;
    }
    const res = await page.evaluate(() => { window.__ft.on = false; return { frames: window.__ft.frames.map((f) => ({ at: f.at, ms: f.ms, ts: f.ts })), span: performance.now() - window.__ft.t0 }; });
    const ms = res.frames.map((f) => f.ms);
    const late = res.frames.filter((f) => f.at >= WARM_MS).map((f) => f.ms);
    const gaps = res.frames.slice(1).map((f, i) => f.ts - res.frames[i].ts);
    return {
      fight, art, rounds, n: ms.length, span: res.span, median: quant(ms, 0.5), p95: quant(ms, 0.95), max: Math.max(...ms),
      maxLate: late.length ? Math.max(...late) : NaN, overLate: late.filter((x) => x > SPIKE_MS).length, gap: quant(gaps, 0.5), errors,
    };
  } finally { await context.close(); }
}

const { chromium } = loadPlaywright();
const browser = await chromium.launch();
const results = [];
let bad = 0;
console.log(`frame-time: ${FILE}${FLUSH ? ' (--flush: canvas rasterised inside the timing)' : ''}`);
try {
  for (const fight of PICK) {
    for (let run = 0; run < RUNS; run++) {
      for (const art of ARTS) {
        try {
          const r = await measure(browser, fight, art);
          results.push(r);
          console.log(`${fight} ${art.padEnd(8)} run ${run + 1}: ${r.n} frames in ${r.rounds} rounds, median ${f2(r.median)} ms, p95 ${f2(r.p95)}, max ${f2(r.max)}, max after 1 s ${f2(r.maxLate)} (${r.overLate} over ${SPIKE_MS} ms), frame gap ${f2(r.gap)} ms${r.errors.length ? `  ERRORS: ${r.errors.join(' | ')}` : ''}`);
          if (r.errors.length || r.rounds < ROUNDS) bad++;
        } catch (e) { console.log(`${fight} ${art} run ${run + 1}: NOT REACHED: ${e.message.split('\n')[0]}`); bad++; }
      }
    }
  }
} finally { await browser.close(); }

console.log('\n| Fight | Look | Runs | Median of medians (ms) | Run medians | Largest p95 | Largest after 1 s | Frames over 16 ms after 1 s |');
console.log('|---|---|---|---|---|---|---|---|');
const verdicts = [];
for (const fight of PICK) {
  const by = {};
  for (const art of ARTS) {
    const rs = results.filter((r) => r.fight === fight && r.art === art);
    if (!rs.length) continue;
    by[art] = { med: quant(rs.map((r) => r.median), 0.5), maxLate: Math.max(...rs.map((r) => r.maxLate)), over: rs.reduce((s, r) => s + r.overLate, 0) };
    console.log(`| ${fight} | ${art} | ${rs.length} | ${f2(by[art].med)} | ${rs.map((r) => f2(r.median)).join(', ')} | ${f2(Math.max(...rs.map((r) => r.p95)))} | ${f2(by[art].maxLate)} | ${by[art].over} |`);
  }
  if (by.current && by.lantern) {
    const d = by.lantern.med - by.current.med;
    const ok = d <= R9_MS && by.lantern.over === 0;
    verdicts.push(`${fight}: Lantern median ${f2(by.lantern.med)} ms vs today ${f2(by.current.med)} ms (${d >= 0 ? '+' : ''}${f2(d)} ms, R9 limit +${R9_MS}); Lantern frames over ${SPIKE_MS} ms after the first second: ${by.lantern.over} -> ${ok ? 'PASS' : 'FAIL'}`);
    if (!ok) bad++;
  }
}
console.log(`\n${verdicts.join('\n')}`);
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify({ file: FILE, flush: FLUSH, rounds: ROUNDS, results, verdicts }, null, 1));
process.exitCode = bad ? 1 : 0;
