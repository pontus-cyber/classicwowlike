// R6-2 (look script, not a test): a demo Mage fight with Ember Bolt on its cooldown, and one with the Thawfire chip on a Chilled target; screenshots for the hand-off (demo build at /tmp/tbwcr-wt-engine/demo-lantern.html)
import { createRequire } from 'node:module';
import * as R from '/home/claude/wt-engine/src/rules.js';
import { CONTENT } from '/home/claude/wt-engine/src/content/index.js';
const require = createRequire('/home/claude/wt-engine/qa/browser/x.mjs');
const { chromium } = require('playwright');
R.applyDemo();
const profile = R.debug.setHero({ ...R.newProfile(), runs: 2, welcome: true, guide: 'done' }, 'mage', { level: 3, xp: 0 });
const pick = (want) => { let s = R.step(R.newRun({ classId: 'mage', seed: 9011, content: CONTENT, profile }), { type: 'START_RUN' }).state;
  for (let n = 0; n < 20000 && s.phase !== 'ENDED'; n++) { if (s.fight && s.fight.round >= 2 && want(s)) return s; s = R.step(s, R.autoAction(s)).state; } return null; };
const cold = (e) => e && e.alive && e.st.some((x) => x.id === 'CHILLED');
const sCd = pick((s) => (s.fight.p.cds.ember_bolt || 0) > s.fight.round && s.fight.enemies.filter((e) => e.alive).length >= 1 && s.fight.round >= 3);
const sThaw = pick((s) => !((s.fight.p.cds.ember_bolt || 0) > s.fight.round) && cold(s.fight.enemies[s.fight.p.target ?? 0]) && s.fight.round >= 2);
const browser = await chromium.launch();
for (const [name, st] of [['cooldown', sCd], ['thawfire', sThaw]]) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  const idle = () => page.evaluate(() => window.__ui.idle());
  await page.goto('file:///tmp/tbwcr-wt-engine/demo-lantern.html');
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('tbwcr.demo.hints.off', '1'); }); await page.reload(); await idle();
  await page.locator('#create .ccard[data-cls="mage"]').click(); await idle();
  await page.getByRole('button', { name: 'Enter the world' }).click(); await idle();
  await page.evaluate((v) => window.__ui.loadState(v), R.serialize(st)); await idle(); await page.waitForTimeout(900);
  const slot = (await page.evaluate(() => window.__ui.view().player.bar)).indexOf('ember_bolt');
  const box = await page.locator(`#actionbar .ab[data-slot="${slot}"]`).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.waitForTimeout(600);
  const info = await page.evaluate((i) => { const b = document.querySelector(`#actionbar .ab[data-slot="${i}"]`); return { cd: b.querySelector('.cd').textContent, chip: (b.querySelector('.thawtag') || {}).textContent || null, tip: (document.querySelector('#tooltip') || {}).innerText || '' }; }, slot);
  console.log(name, JSON.stringify(info));
  await page.screenshot({ path: `/home/claude/wt-engine/docs/handoffs/screens/r6-2/mage-${name}-lantern-1366x768.png` });
  console.log('errors', errors); await page.close();
}
await browser.close();
