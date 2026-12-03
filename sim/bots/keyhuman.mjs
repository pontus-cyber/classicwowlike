// keyhuman bot (docs/handoffs/design-2026-12-03-r6.md 2.1, R6-2, D201): a human who answers what the game asks and otherwise
// presses the biggest number. The planner outside fights. In a fight it takes autoplay's action (R.autoAction) when that
// action is an answer: the engage round's choice (an ENGAGE), Stillchime, a healing item, an interrupt or stun, a defensive,
// cleanse, heal or pet spell; otherwise it presses the ready bar key with the most direct damage on the default target, as
// its tooltip shows it (spellInfo amount × hits; interrupts and stuns kept for answers); with none ready, the basic attack.
// The `dot` reading (opts.dot, demo-danger --dot): a DoT spell counts its full ticks (perTick × rounds) on a target that does
// not have it. Manual time profile.
import { C, R } from '../lib/engine.mjs';
import { defaultTarget } from '../lib/view.mjs';
import { directDamage } from './masher.mjs';
import { createPlannerBot } from './planner.mjs';

/** Spell tags that make autoplay's cast an answer the keyhuman takes as is. */
const ANSWER_TAGS = ['interrupt', 'stun', 'defensive', 'heal', 'cleanse', 'pet'];
const isAnswerSpell = (id) => !!id && !!C.SPELL[id] && C.SPELL[id].tags.some((t) => ANSWER_TAGS.includes(t));

/** Is autoplay's action `a` an answer (taken as is)? */
export function isAnswer(s, a) {
  if (!a) return false;
  if (a.type === 'ENGAGE' || a.type === 'PASS') return true; // the engage round's answer or opener; a Sap wait
  if (a.type === 'USE_ITEM') return true; // Stillchime, a healing or mana item
  if (a.type === 'CAST') return isAnswerSpell(a.spellId);
  return false;
}

/** The tooltip's damage of a bar spell on target index t (the dot reading: a DoT's whole ticks when t lacks it). */
function shownDamage(s, id, t, dot) {
  const d = directDamage(s, id);
  if (d > 0 || !dot) return d;
  const info = R.spellInfo(s, id);
  const a = info && info.amount;
  if (!a || a.kind !== 'dot') return 0;
  const e = s.fight.enemies[t];
  const has = e && (e.st || []).some((x) => x.src === id || x.spell === id);
  return has ? 0 : (a.perTick || 0) * (a.rounds || 0);
}

/** One combat turn of the keyhuman. */
export function keyChoice(s, { dot = false } = {}) {
  const f = s.fight;
  if (f.p.skip) return { type: 'PASS' };
  const auto = R.autoAction(s);
  if (isAnswer(s, auto)) return auto;
  const tgt = defaultTarget(s);
  const living = f.enemies.filter((e) => e.alive).length;
  let best = null;
  for (const id of s.player.bar) {
    if (!id || isAnswerSpell(id)) continue;
    const sp = C.SPELL[id];
    const a = { type: 'CAST', spellId: id, target: sp.target === 'enemy' ? tgt : null };
    const d = shownDamage(s, id, tgt, dot) * (sp.target === 'all' ? living : 1);
    if (d <= 0 || (best && d <= best.d) || !R.isLegal(s, a)) continue;
    best = { a, d };
  }
  if (best) return best.a;
  const atk = { type: 'ATTACK', target: tgt };
  return R.isLegal(s, atk) ? atk : auto;
}

export function createKeyhumanBot(opts) {
  return createPlannerBot({ ...opts, name: 'keyhuman', combat: (s) => keyChoice(s, { dot: !!opts.dot }) });
}
