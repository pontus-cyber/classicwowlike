// R5-2c E (look script, not a test): watch Autoplay "fights and walking" in the demo build (/tmp/tbwcr-wt-engine/demo.html) from a run start at 4x; logs each stop and takes the hand-off screenshots. node qa/browser/walk-look.mjs OUTDIR [hunter|mage|rogue] [steps]
import { createRequire } from 'node:module';
const require = createRequire('/home/claude/wt-engine/qa/browser/x.mjs');
const { chromium } = require('playwright');
const OUT = process.argv[2] || '/tmp/r52c/shots';
const CLS = process.argv[3] || 'warrior';
const MAXS = Number(process.argv[4] || 240);
const W = 1366, H = 768;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });
const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const idle = () => page.evaluate(() => window.__ui.idle());
await page.goto(`file://${process.env.FILE || '/tmp/tbwcr-wt-engine/demo.html'}`);
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('tbwcr.demo.hints.off', '1'); }); await page.reload(); await idle();
await page.evaluate(() => { const st = window.__ui.settings; st.set('speed', 4); st.set('hints', false); st.set('autoWalk', true); });
await page.locator(`#create .ccard[data-cls="${CLS}"]`).click(); await idle();
await page.getByRole('button', { name: 'Enter the world' }).click(); await idle();
await page.evaluate(async () => { await window.__ui.act({ type: 'SET_AUTOPLAY', on: true }); });
const seen = new Map(); let shotRecap = false; let shotWalk = false; let last = ''; let still = 0;
for (let i = 0; i < MAXS; i++) {
  await page.waitForTimeout(500);
  const s = await page.evaluate(() => { const v = window.__ui.view(); const h = window.__ui.autoHeld && window.__ui.autoHeld(); const b = document.querySelector('#autohold'); const r = document.querySelector('.recap'); const ml = document.querySelector('.expmap .mauto');
    return { phase: v.phase, zone: v.zone && v.zone.idx, hp: v.player && v.player.hp, max: v.player && v.player.maxHp, lvl: v.player && v.player.level, fight: !!(v.combat && !v.combat.over), loot: !!v.loot, auto: v.autoplay, hold: h, banner: b && !b.classList.contains('hidden') ? b.textContent : null, recap: r ? r.textContent : null, time: v.time, mapLine: !!ml }; });
  const key = JSON.stringify([s.phase, s.zone, s.hold && s.hold.key, s.fight, s.loot, s.time, s.hp]);
  if (key === last) still++; else still = 0; last = key;
  if (s.recap && !shotRecap) { shotRecap = true; console.log('RECAP', s.recap); await page.mouse.move(W - 4, 4); await page.screenshot({ path: `${OUT}/recap-loot-${W}x${H}.png` }); }
  if (s.hold && !seen.has(s.hold.key)) {
    seen.set(s.hold.key, 1); console.log('STOP', i, s.hold.kind, s.zone, `${s.hp}/${s.max}`, 'L' + s.lvl, '|', s.banner);
    if (s.hold.kind.startsWith('walk') || s.hold.kind === 'finale') { await page.mouse.move(W - 4, 4); await page.screenshot({ path: `${OUT}/walk-stop-${s.hold.kind}-${W}x${H}.png` }); }
    if (!s.hold.kind.startsWith('walk') || s.hold.kind === 'walkEnd') { if (s.hold.kind === 'walkEnd') break; }
    // let it go (the banner's button) so the walk goes on
    // R6-1 item 6: the release button sits beside Autoplay (.ctrl .letgo)
    await page.evaluate(() => { const b = document.querySelector('#actionbar .ctrl .letgo'); if (b && !b.classList.contains('hidden')) b.click(); });
  }
  if (!shotWalk && s.mapLine && !s.hold && s.auto && i > 4) { shotWalk = true; await page.mouse.move(W - 4, 4); await page.screenshot({ path: `${OUT}/walk-map-${W}x${H}.png` }); }
  if (s.phase === 'PREP' && still > 2) { await page.keyboard.press('Enter'); await page.waitForTimeout(300); await page.keyboard.press('Enter'); still = 0; continue; }
  if (still > 12) { console.log('STALL', JSON.stringify(s)); console.log('next', JSON.stringify(await page.evaluate(() => window.__ui.bridge ? window.__ui.bridge.walkAction() : null))); console.log('act', JSON.stringify(await page.evaluate(async () => { const r = await window.__ui.act({ type: 'AUTO_WALK' }); return r && { ok: r.ok, error: r.error }; }))); break; }
  if (s.phase === 'SUMMARY' || s.phase === 'ENDED') { console.log('END', s.phase); break; }
}
console.log('errors', errors.slice(0, 5));
await browser.close();
