// R5-2d (D197 item 2): how far the Dimming reaches before the walking mode leaves a zone, autoAction (R5-2c's walking) against
// walkAction (R5-2d: the way out once the zone's goals are done). Demo gates (C.DEMO_GATES), a later profile with the class's
// hero at --hero (default 1,3,5), one run per seed. Per zone left: the places Dimmed when the hero leaves it (share of the
// zone's places); per run: outcome, the finale reached and won, the power level on arrival in zone 2, the pace minutes.
//   node sim/walk-reach.mjs [--seeds 60] [--seed 9600] [--hero 1,3,5] [--out file.json]
import { writeFileSync } from 'node:fs';
const { C, R, newRunFor } = await import('./lib/engine.mjs');
const { CONTENT } = await import('../src/content/index.js');
const { uiWalkAction } = await import('./lib/policy.mjs'); // R7-2 item 9
const argv = process.argv.slice(2); const arg = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };
const SEEDS = Number(arg('seeds', 60)); const SEED0 = Number(arg('seed', 9600)); const HEROES = arg('hero', '1,3,5').split(',').map(Number);
R.applyDemo();
const ended = (s) => s.phase === 'SUMMARY' || s.phase === 'ENDED';
function play(cls, H, seed, policy) {
  const profile = R.debug.setHero({ ...R.newProfile(), runs: 2, welcome: true, guide: 'done' }, cls, { level: H, xp: 0 });
  let s = R.step(newRunFor({ classId: cls, petId: cls === 'hunter' ? 'ridgewolf' : null, seed, profile, mapMode: 'expedition', prep: true, tutorial: false }), { type: 'START_RUN' }).state;
  const zones = []; let lv2 = null; let finale = 0; let finaleWon = false;
  for (let i = 0; i < 30000 && !ended(s); i++) {
    const mv = s.zone && !s.zone.camp && s.phase === 'MAP' ? R.mapView(s) : null;
    const a = policy(s);
    if (!a) break;
    const r = R.step(s, a);
    if (mv && mv.nodes && (a.type === 'TAKE_ROAD' || a.type === 'RING_BELL') && r.events.some((e) => e.t === 'zone' || e.t === 'finale' || e.t === 'demoEnd' || e.t === 'travel')) {
      const dimmed = mv.nodes.filter((n) => n.dimmed && !n.hub).length; zones.push({ z: mv.z, dimmed, of: mv.nodes.length - 1, how: a.type });
    }
    if (r.events.some((e) => e.t === 'finale')) finale += 1;
    if (r.events.some((e) => e.t === 'zone' && e.z === 2)) lv2 = r.state.player.level;
    s = r.state;
    if (s.finale && s.finale.won) finaleWon = true;
  }
  const sm = R.summary(s);
  return { cls, H, seed, out: s.outcome, zones, lv2, finale, finaleWon, min: Math.round((sm.estSeconds ? sm.estSeconds.auto : 0) / 6) / 10 };
}
const out = { A: [], B: [] };
for (const cls of ['rogue', 'mage', 'hunter']) for (const H of HEROES) for (let k = 0; k < SEEDS; k++) {
  const seed = SEED0 + k;
  out.A.push(play(cls, H, seed, (s) => R.autoAction(s)));
  out.B.push(play(cls, H, seed, (s) => uiWalkAction(s))); // R7-2 item 9: the UI's walking (bars kept, new items placed)
}
const pct = (a, b) => (b ? `${(100 * a / b).toFixed(1)} %` : '-');
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const lines = ['| policy | runs | Dimmed when leaving zone 1 (share, mean) | zone 2 (mean) | deaths | finale reached | finale won | power level on reaching zone 2 (mean) |', '|---|---|---|---|---|---|---|---|'];
for (const [k, name] of [['A', 'autoAction (R5-2c walking)'], ['B', 'walkAction (R6-1)']]) {
  const rr = out[k];
  const z1 = rr.flatMap((r) => r.zones.filter((x) => x.z === 1)); const z2 = rr.flatMap((r) => r.zones.filter((x) => x.z === 2));
  lines.push(`| ${name} | ${rr.length} | ${pct(mean(z1.map((x) => x.dimmed)), mean(z1.map((x) => x.of)))} (${mean(z1.map((x) => x.dimmed)).toFixed(1)} of ${mean(z1.map((x) => x.of)).toFixed(0)}) | ${pct(mean(z2.map((x) => x.dimmed)), mean(z2.map((x) => x.of)))} | ${pct(rr.filter((r) => r.out === 'death').length, rr.length)} | ${pct(rr.filter((r) => r.finale > 0).length, rr.length)} | ${pct(rr.filter((r) => r.finaleWon).length, rr.length)} | ${mean(rr.filter((r) => r.lv2 != null).map((r) => r.lv2)).toFixed(2)} |`);
}
console.log(lines.join('\n'));
if (arg('out')) writeFileSync(arg('out'), JSON.stringify(out));
