// Demo blind round 4, R4-3 (BACKLOG 2026-11-29; feedback 2026-11-29-blind-demo-r4-newcomer s0641 and -skipper "Stilts and
// Snares"; draft), the engine's two small changes:
// - the Wayfarer's kit (legacy.md 1.6, C.KIT_MAIN_SHARE): a kit item puts that share of its stat points in the main stat and
//   the rest in Stamina, so a found rare or epic piece of the same item level carries clearly more of the main stat;
// - a demo hero's last-run quests (demo.md 4.4): the hero record keeps the quests completed (`quests`), and the next demo run
//   sets them up only after every other quest of their zone. The full game writes neither.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../../src/rules.js';
import { CONTENT } from '../../src/content/index.js';
import { makeFixedGear } from '../../src/engine/items.js';

const C = R.C;
const PET = (c) => (c === 'hunter' ? 'ridgewolf' : null);
const legacyRun = (classId, hero, seed, gates) => {
  const old = { ...C.GATES };
  Object.assign(C.GATES, gates);
  try {
    let prof = { ...R.newProfile(), runs: 2, welcome: true, guide: 'done' };
    prof = R.debug.setHero(prof, classId, { level: hero, xp: 0 });
    return R.step(R.newRun({ classId, petId: PET(classId), seed, content: CONTENT, profile: prof, mapMode: 'expedition', prep: true }), { type: 'START_RUN' }).state;
  } finally { Object.assign(C.GATES, old); }
};
const LEG = { legacy: true, oruvathLegacy: true, economyV2: true };
const MAIN = { mage: 'INT', rogue: 'AGI', hunter: 'AGI' };

test('KIT_MAIN_SHARE: every kit item holds that share of its points in the main stat, the rest Stamina', () => {
  assert.equal(C.KIT_MAIN_SHARE, 0.4);
  for (const cls of ['mage', 'rogue', 'hunter']) {
    const s = legacyRun(cls, 7, 3, LEG);
    for (const it of Object.values(s.player.equipped)) {
      if (!it || it.rarity !== C.KIT_RARITY) continue;
      const pts = it.stats[MAIN[cls]] + it.stats.STA;
      assert.equal(it.stats[MAIN[cls]], pts > 0 ? Math.max(1, Math.round(C.KIT_MAIN_SHARE * pts)) : 0, `${cls} ${it.slot}`);
      assert.equal(it.stats.SPI, 0);
    }
  }
});

test('a found rare or epic piece of the kit\'s item level carries at least 1.4 times its main stat (hero 3, 4, 7)', () => {
  for (const cls of ['mage', 'rogue']) for (const hero of [3, 4, 7]) {
    const s = legacyRun(cls, hero, 5, LEG);
    const k = MAIN[cls];
    const kit = Object.values(s.player.equipped).filter((it) => it && it.rarity === C.KIT_RARITY);
    const sum = (list) => list.reduce((a, it) => a + it.stats[k], 0);
    for (const rarity of ['rare', 'epic']) {
      const found = kit.map((it) => makeFixedGear(s, it.slot, rarity, it.ilvl, null));
      assert.ok(sum(found) >= 1.4 * sum(kit), `${cls} hero ${hero} ${rarity}: ${sum(found)} against the kit's ${sum(kit)}`);
    }
  }
});

test('the full game\'s start gear is as before (no kit outside Legacy runs)', () => {
  const s = R.step(R.newRun({ classId: 'mage', seed: 3, content: CONTENT, mapMode: 'expedition', prep: true }), { type: 'START_RUN' }).state;
  const w = s.player.equipped.weapon;
  for (const it of [w, s.player.equipped.chest]) { assert.equal(it.stats.STA, 0); assert.equal(it.stats.SPI, 0); }
});

/** A demo hero's runs on autoplay: the quest ids each run completed, and the hero record after each. */
function demoRuns(classId, seeds) {
  const old = { ...C.GATES };
  R.applyDemo();
  try {
    let prof = { ...R.newProfile(), runs: 2, welcome: true, guide: 'done' };
    prof = R.debug.setHero(prof, classId, { level: 3, xp: 0 });
    const out = [];
    for (const seed of seeds) {
      let s = R.newRun({ classId, petId: PET(classId), seed, content: CONTENT, profile: prof, mapMode: 'expedition', prep: true });
      s = R.step(s, { type: 'START_RUN' }).state;
      const last = s.hero.lastQuests.slice();
      const done = [];
      for (let n = 0; s.phase !== 'ENDED' && n < 30000; n++) {
        const r = R.step(s, R.autoAction(s)); s = r.state;
        for (const e of r.events) if (e.t === 'questComplete') done.push(e.quest);
        if (s.zone && s.zone.mode === 'expedition' && !s.zone.checked) {
          s.zone.checked = true; // note the zone's set-up order once (nodes from the hub outward)
          out.push({ zone: s.zone.z, order: s.zone.nodes.filter((x) => x.type === 'quest').map((x) => x.quest), last });
        }
      }
      prof = s.result.profile;
      out.push({ done, record: R.migrateProfile(prof).heroes[classId].quests });
    }
    return out;
  } finally { Object.assign(C.GATES, old); }
}

test('demo: the hero record keeps the quests completed; the next run sets them up after every other quest of the zone', () => {
  const out = demoRuns('rogue', [61, 62]);
  const ends = out.filter((x) => x.done);
  assert.deepEqual(ends[0].record, ends[0].done, 'the record holds the run\'s completed quests, in order');
  assert.ok(ends[0].done.length > 0);
  const zones2 = out.slice(out.indexOf(ends[0]) + 1).filter((x) => x.order);
  assert.ok(zones2.length > 0);
  for (const z of zones2) {
    assert.deepEqual(z.last, ends[0].done, 'the second run read the first run\'s quests');
    const zq = CONTENT.zones[z.zone - 1].quests;
    const fresh = zq.filter((q) => !z.last.includes(q));
    // nodes set up in order: no last-run quest stands before a fresh quest while fresh ones are left
    const firstOld = z.order.findIndex((q) => z.last.includes(q));
    if (firstOld >= 0) assert.ok(z.order.slice(0, firstOld).length >= fresh.length || z.order.slice(firstOld).every((q) => z.last.includes(q)), JSON.stringify(z));
    if (fresh.length >= z.order.length) assert.ok(z.order.every((q) => !z.last.includes(q)), `zone ${z.zone}: enough fresh quests, none of the last run`);
  }
});

test('the full game writes no quests on the hero (Legacy without the demo)', () => {
  const s = legacyRun('rogue', 3, 7, LEG);
  assert.equal(s.hero.quests, undefined);
  assert.equal(s.hero.lastQuests, undefined);
});
