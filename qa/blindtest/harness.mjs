// Blind-tester harness: drives game.html in the folder it is started from,
// through a tiny local HTTP API, and writes a screenshot after every action.
// Usage: node harness.mjs <port> <shotsDir>   (run from the tester's folder,
// which holds game.html). The browser profile lives in ./profile, so closing
// and restarting the harness keeps the save, like a real browser.
// Commands (see act.sh): shot, key <Key>, click <x> <y>, move <x> <y>,
// type <text>, wait <ms>, reload, quit.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); // resolved through NODE_PATH=/opt/npm-tools/node_modules

const port = Number(process.argv[2] || 7150);
const shotsDir = path.resolve(process.argv[3] || './shots');
const here = process.cwd();
const game = path.join(here, 'game.html');
if (!fs.existsSync(game)) { console.error('no game.html in ' + here); process.exit(1); }
fs.mkdirSync(shotsDir, { recursive: true });

const ctx = await chromium.launchPersistentContext(path.join(here, 'profile'), {
  viewport: { width: 1366, height: 768 },
});
const page = ctx.pages()[0] || await ctx.newPage();
await page.goto('file://' + game);
await page.waitForTimeout(1200);

let n = fs.readdirSync(shotsDir).filter(f => /^s\d+\.png$/.test(f)).length;
async function shot() {
  await page.waitForTimeout(250);
  n += 1;
  const file = path.join(shotsDir, 's' + String(n).padStart(4, '0') + '.png');
  await page.screenshot({ path: file });
  return file + '\n';
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  const q = u.searchParams;
  try {
    if (u.pathname === '/shot') res.end(await shot());
    else if (u.pathname === '/key') { await page.keyboard.press(q.get('k')); res.end(await shot()); }
    else if (u.pathname === '/click') { await page.mouse.click(+q.get('x'), +q.get('y')); res.end(await shot()); }
    else if (u.pathname === '/move') { await page.mouse.move(+q.get('x'), +q.get('y')); res.end(await shot()); }
    else if (u.pathname === '/type') { await page.keyboard.type(q.get('t') || ''); res.end(await shot()); }
    else if (u.pathname === '/wait') { await page.waitForTimeout(Math.min(+q.get('ms') || 500, 60000)); res.end(await shot()); }
    else if (u.pathname === '/reload') { await page.reload(); await page.waitForTimeout(1200); res.end(await shot()); }
    else if (u.pathname === '/quit') { res.end('bye\n'); await ctx.close(); server.close(); process.exit(0); }
    else { res.statusCode = 404; res.end('unknown command\n'); }
  } catch (e) { res.statusCode = 500; res.end('error: ' + e.message + '\n'); }
});
server.listen(port, '127.0.0.1', () => console.log('ready ' + port));
