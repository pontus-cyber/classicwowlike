// docs/art/style-guide.md (draft, art overhaul stage A0) and src/ui/tokens.css agree: every paint and school colour the
// guide names in its tables (section 2.1 paints, section 9 schools) is a token in tokens.css's :root[data-art="lantern"]
// block with the same hex, and every --lg- paint or school token in that block is in the guide. The reserved colours
// (madder, the Dimming violet) are the guide's danger and Dimming school colours. Nothing else in tokens.css is read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const guide = readFileSync(`${ROOT}docs/art/style-guide.md`, 'utf8');
const css = readFileSync(`${ROOT}src/ui/tokens.css`, 'utf8');

/** The declarations of the :root[data-art="lantern"] { ... } block (the first rule with exactly that selector). */
function lanternTokens() {
  const i = css.indexOf(':root[data-art="lantern"] {');
  assert.ok(i >= 0, 'tokens.css has no :root[data-art="lantern"] block');
  const body = css.slice(i, css.indexOf('}', i)).replace(/\/\*[\s\S]*?\*\//g, '');
  const out = new Map();
  for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out.set(m[1], m[2].trim().toLowerCase());
  return out;
}
const PALETTE = /^--lg-(dusk|fen|moss|ochre|lantern|paper|umber|ink|water|madder|violet|school-[\w-]+)$/;

/** Table rows of the guide that name a palette token: [token, hex] from "| `--lg-x` | `#hex` |" or "| ... | `--lg-x` `#hex` | `#deep` |". */
function guideColours() {
  const out = new Map();
  for (const line of guide.split('\n')) {
    if (!line.startsWith('|')) continue;
    const paint = /^\|\s*`(--lg-[\w-]+)`\s*\|\s*`(#[0-9a-fA-F]{6})`/.exec(line);
    if (paint) out.set(paint[1], paint[2].toLowerCase());
    const school = /`(--lg-school-[\w-]+)`\s*`(#[0-9a-fA-F]{6})`\s*\|\s*`(#[0-9a-fA-F]{6})`/.exec(line);
    if (school) { out.set(school[1], school[2].toLowerCase()); out.set(`${school[1]}-deep`, school[3].toLowerCase()); }
  }
  return out;
}

test('style guide: every paint and school colour in its tables is a Lantern token with the same hex', () => {
  const tokens = lanternTokens(); const named = guideColours();
  assert.ok(named.size >= 30, `the guide's palette tables were not found (${named.size} colours read)`);
  const bad = [];
  for (const [k, hex] of named) if (tokens.get(k) !== hex) bad.push(`${k}: guide ${hex}, tokens.css ${tokens.get(k) || 'missing'}`);
  assert.deepEqual(bad, []);
});

test('style guide: every --lg- paint and school token of the Lantern block is in the guide', () => {
  const named = guideColours();
  const missing = [...lanternTokens().keys()].filter((k) => PALETTE.test(k) && !named.has(k));
  assert.deepEqual(missing, [], `add these tokens to docs/art/style-guide.md (2.1 or 9):\n  ${missing.join('\n  ')}`);
});

test('style guide: madder and the Dimming violet are the danger and Dimming school colours (reserved)', () => {
  const t = lanternTokens();
  assert.equal(t.get('--lg-school-danger'), t.get('--lg-madder'));
  assert.equal(t.get('--lg-school-dimming'), t.get('--lg-violet'));
  for (const [k, v] of t) if (/^--lg-school-/.test(k) && !/danger|dimming/.test(k)) assert.ok(v !== t.get('--lg-madder') && v !== t.get('--lg-violet'), `${k} uses a reserved colour`);
});

test('style guide: marked draft, and its constants table is the last section (docs/README.md: specs before code)', () => {
  assert.match(guide, /^Status: \*\*draft\*\*/m);
  const heads = [...guide.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
  assert.match(heads[heads.length - 1], /^\d+\. Constants$/);
});
