// Output helpers: commit hash, cell names (M2b v12: 'rcg' for the gated Ricochet Bolt arm; C.GATES tags, GATE_TAG, D152's
// five switches included; D128: the start camp's options, campMark; D154: 'leg' a Legacy cell, `h<H>` its hero level; D156: 'or2'; D159: 'e2'; D171: 'demo', the demo's cut, cap, hall and board; D188: 'dng', R5-2's danger rules),
// JSON/JSONL/Markdown writers, number formatting.
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { profileLabel } from './profiles.mjs';
import { C, GATE_DEFAULTS, gatesFor, CAMP_DEFAULTS, campOptionsFor } from './engine.mjs';

export const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

/**
 * Cell-name tags of the C.GATES switches: 'g5' RARE_HP_MULT_Z1 (M2b v13 row 5), 'g6' first meeting (v13 row 6), 'sap'
 * rule H, the wait after Sap (M2b v14 row 1 (a), sapHold), 'pst' a PASS keeps STEALTH (v14 row 1 (b), passStealth),
 * 'swift' the Swift passage (M2b v15 row 2, swiftRoad; off by default since D126, so the passage-on arm is '-swift'), 'rr'
 * the start camp's reroll (D128, campReroll; off by default, so the reroll-on arm is '-rr'); the camp board across the run (D132, boardAcrossRun; on by default, so the old board arm is '-noba'); 'rp' the reward choices' class
 * bias (D144, rewardPrimary; on by default, so the arm before D144 is '-norp'); 'z2c' zone 2's inner-ring quest cap (D146,
 * zone2InnerCap; on by default, so the arm before D146 is '-noz2c'); 'z1d' zone 1's enemy damage (D147, z1Dmg; on by
 * default, so the arm before D147 is '-noz1d'); D152 (changes-m3-v2.md, each on by default, so the arm without it is
 * '-no<tag>'): 'frl' the lean first run (firstRunLean), 'gb' Gorrak's bounty (gorrakBounty), 'gh' the guided zone's fight
 * count and held corridor (guidedHold), 'sd' the steady Dimming (steadyDim), 'rd' the rescue's pause and fall-back of the
 * Dimming (rescueDim); D153 (changes-m3-v3.md, on by default): 'gl' Gorrak one level above the player (gorrakLevel), 'br'
 * the bounty's XP on the road to zone 2 (bountyRoad); D154-D155 (legacy.md, off by default): 'leg' a Legacy run (legacy); a
 * switch without a tag is marked by its key. (M2b v15's mawgrimHp switch and its 'maw' tag are gone: D126 put Mawgrim's 0.95
 * in content.)
 */
export const GATE_TAG = { rareHpMultZ1: 'g5', firstMeetWindup: 'g6', sapHold: 'sap', passStealth: 'pst', swiftRoad: 'swift', campReroll: 'rr', boardAcrossRun: 'ba', autoEmberFirst: 'ae', rewardPrimary: 'rp', zone2InnerCap: 'z2c', z1Dmg: 'z1d', firstRunLean: 'frl', gorrakBounty: 'gb', guidedHold: 'gh', steadyDim: 'sd', rescueDim: 'rd', gorrakLevel: 'gl', bountyRoad: 'br', legacy: 'leg', oruvathLegacy: 'or2', economyV2: 'e2', demo: 'demo', eliteSpread: 'es', dangerDemo: 'dng', finaleDemo: 'fin', hallDemo: 'hall', bagsDemo: 'bags', rotationDemo: 'rot', finaleLevelDemo: 'flv', firstCampDemo: 'fcamp', fightsDemo: 'fight', lootDemo: 'loot', dimCostDemo: 'dimc' };

/**
 * Cell-name mark of the start camp's options (D128, cell.campOptions): none when the cell plays the engine's list
 * (CAMP_DEFAULTS), 'campall' when it offers every option (the camp before D128), else 'camp' and the ids' short names.
 */
export function campMark(campOptions = null) {
  if (!campOptions) return null;
  const ids = campOptionsFor(campOptions);
  if (ids.join() === CAMP_DEFAULTS.join()) return null;
  if (ids.length === Object.keys(C.PREP_OPTION).length) return 'campall';
  return `camp${ids.map((id) => id.replace(/^prep_/, '')).join('')}`;
}

/** Short commit hash of the repository, with "+dirty" when tracked files under src/ or sim/ have changes. */
export function commitInfo() {
  try {
    const hash = execSync('git rev-parse --short HEAD', { cwd: REPO, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    const dirty = execSync('git status --porcelain -- src sim', { cwd: REPO, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    return dirty ? `${hash}+dirty` : hash;
  } catch {
    return 'unknown';
  }
}

export function cellName(cell) {
  const parts = [cell.bot, profileLabel(cell.prof)];
  if (cell.tree !== undefined && cell.tree !== null && cell.treeTag) parts.push(`tree${cell.tree}`);
  if (cell.style && cell.style !== 'balanced') parts.push(cell.style);
  if (cell.variant) parts.push(cell.variant);
  if (cell.pet) parts.push(cell.pet);
  if (cell.map === 'expedition') parts.push('exp');
  if (cell.prep) parts.push(cell.prepPolicy ? `prep${cell.prepPolicy}` : 'prep');
  if (cell.prepForce) parts.push(`force${cell.prepForce.map((id) => id.replace(/^prep_/, '')).join('')}`);
  if (cell.prepBan) parts.push(`ban${cell.prepBan.map((id) => id.replace(/^prep_/, '')).join('')}`);
  const camp = campMark(cell.campOptions);
  if (camp) parts.push(camp);
  if (cell.metaDrop) parts.push(`drop${cell.metaDrop.map((id) => id.replace(/_/g, '').slice(0, 4)).join('')}`);
  if (cell.beastcallGated) parts.push('bcg');
  if (cell.ricochetGated) parts.push('rcg');
  // C.GATES switches (M2b v13-v14): every switch the cell plays at another value than the engine's default, `<tag>` when
  // on and `no<tag>` when off (GATE_TAG); a cell that names no gates plays the defaults and has no mark.
  for (const [k, on] of Object.entries(gatesFor(cell.gates) || {})) if (on !== GATE_DEFAULTS[k]) parts.push(`${on ? '' : 'no'}${GATE_TAG[k] || k}`);
  if (cell.expMeta) parts.push(`meta${Object.keys(cell.expMeta).map((k) => k.slice(0, 2)).join('')}`);
  if (cell.vision) parts.push(`vis${Object.keys(cell.vision).map((k) => k[0]).join('')}`);
  if (cell.dimming === false) parts.push('nodim');
  if (cell.oracle) parts.push('oracle');
  if (cell.route) parts.push('route');
  if (cell.guided) parts.push('guided');
  if (cell.hero) parts.push(`h${cell.hero}`); // D154 (legacy.md 5.7): the hero cell's level
  if (cell.hall) parts.push(`hall${cell.hall.replace(/[^a-z0-9]/g, '').slice(0, 24)}`); // LH1: the hall arm (sim/lib/hall.mjs)
  return parts.join('-');
}

export function ensureDir(d) {
  mkdirSync(d, { recursive: true });
  return d;
}

export function writeJson(file, obj) {
  ensureDir(dirname(file));
  writeFileSync(file, `${JSON.stringify(obj, null, 1)}\n`);
}

export function writeJsonl(file, rows) {
  ensureDir(dirname(file));
  writeFileSync(file, rows.map((r) => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : ''));
}

export function readJsonl(file) {
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
}

export function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

// ---------------- Formatting ----------------
export const pct = (x, d = 1) => (x === null || x === undefined || Number.isNaN(x) ? 'n/a' : `${(x * 100).toFixed(d)} %`);
export const num = (x, d = 1) => (x === null || x === undefined || Number.isNaN(x) ? 'n/a' : Number(x).toFixed(d));
export const ci = (c, f = pct) => (!c || c[0] === null || c[0] === undefined ? '' : `${f(c[0])} - ${f(c[1])}`);
export const rateCell = (r) => (r && r.n ? `${pct(r.p)} (${r.k}/${r.n}; ${ci(r.ci)})` : 'n/a (0 runs)');
export const medCell = (m, d = 1) => (m && m.n ? `${num(m.v, d)} (${ci(m.ci, (x) => num(x, d))}; n=${m.n})` : 'n/a');

export function table(head, rows) {
  const out = [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`];
  for (const r of rows) out.push(`| ${r.join(' | ')} |`);
  return out.join('\n');
}
