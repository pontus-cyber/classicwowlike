// Danger cue on map nodes (skipper re-test 2026-11-26, top-3 point 3; BACKLOG 2026-11-28; UI hand-off ui-2026-11-28, draft).
// A read-only estimate, UI side, no rules: for a fight node the player sees in full, the engine's own autoplay plays the
// node out on COPIES of the run (R.step is pure) with a few different fight seeds, and the node is "hard" when autoplay
// loses most of them. Nothing here changes the run, draws from its streams or reaches the simulator; the answer is cached
// per hero (level, health, gear, spells, bags) and node, and worked out in small slices after the map is drawn.
//
// Rule (HARD_TRIES, HARD_LOSSES): up to 5 tries, try 0 on the run's own seed. A try is lost when the hero dies in it or
// a resurrect has to be spent. Hard = 3 or more of the 5 lost; the count stops as soon as it is decided (3 lost, or 3 won).
// Types that fight: quest, grind, elite, dungeon, treasure (a guarded chest). Only unresolved nodes seen in full that are
// not Dimmed or barred; any node can be tried (a node out of reach is entered from a neighbour on the copy).
const FIGHT_TYPES = new Set(['quest', 'grind', 'elite', 'dungeon', 'treasure']);
/** Tries per node and how many lost make a node hard (3 of 5: a clear majority; 1 in 12 nodes in the calibration). */
export const HARD_TRIES = 5;
export const HARD_LOSSES = 3;
/** Fight seeds of tries 1..: the run's seed plus a step (try 0 is the run's own). */
const SEED_STEP = 7919;
/** One try never runs longer than this many engine steps (a fight or a dungeon is a few hundred at most). */
const MAX_STEPS = 700;
/** The player's fields that decide a fight (xp, gold, rested and the name do not): the cache key. */
const KEY_FIELDS = ['classId', 'level', 'hp', 'mana', 'spells', 'bar', 'itemBar', 'talents', 'equipped', 'bag', 'buffs', 'res', 'pet'];

/**
 * R: the rules API (src/rules.js), passed in so this file imports nothing. Returns { read, warm, eligible }.
 *   read(st, id)          undefined while not worked out, else { hard, lost, tries } (hard false when it is not)
 *   warm(st, onResult)    works the nodes of st out in slices (setTimeout), calling onResult() after each node; a new
 *                         state drops the old queue; returns the number of nodes still to do
 *   eligible(st)          the node ids that get an estimate now (map phase, no node or fight open)
 */
export function createDangerCue(R) {
  const cache = new Map(); // `${hero key}|${zone}|${node}` -> result
  const keys = new WeakMap(); // state -> its hero key
  const bases = new WeakMap(); // state -> the state a node is entered from (the hub is left first)
  const lists = new WeakMap(); // state -> eligible node ids
  let queue = null; // { st, ids, cbs, busy }

  function heroKey(st) {
    let k = keys.get(st);
    if (k === undefined) {
      const p = st.player; const o = {};
      for (const f of KEY_FIELDS) o[f] = p[f];
      k = `${JSON.stringify(o)}|${p.d ? p.d.maxHp : 0}`;
      keys.set(st, k);
    }
    return k;
  }
  const keyOf = (st, id) => `${heroKey(st)}|${st.zone.z}|${id}`;

  /** The state a MOVE is tried from: the map itself, or the hub's map once the hub is left (a copy; the run is not touched). */
  function baseOf(st) {
    if (bases.has(st)) return bases.get(st);
    let b = null;
    try {
      if (st.phase === 'MAP' && !st.node && !st.fight) b = st;
      else if (st.phase === 'ZONE_HUB' && !st.fight && !st.node && R.isLegal(st, { type: 'LEAVE_HUB' })) b = R.step(st, { type: 'LEAVE_HUB' }).state;
    } catch { b = null; }
    bases.set(st, b);
    return b;
  }

  function eligible(st) {
    if (lists.has(st)) return lists.get(st);
    let out = [];
    try {
      const b = st && st.player && st.zone && !st.zone.camp && R.mapView ? baseOf(st) : null;
      const mv = b && b.mapMode === 'expedition' ? R.mapView(b) : null;
      if (mv && mv.mode === 'expedition') {
        out = mv.nodes.filter((n) => !n.hub && FIGHT_TYPES.has(n.type) && n.know === 'full' && !n.done && !n.lost && !n.dimmed && !n.barred && !n.road)
          .map((n) => ({ id: n.id, nb: n.nb || [] }));
      }
    } catch { out = []; }
    lists.set(st, out);
    return out;
  }

  /** A copy of the run (serialize round trip: the public API; content is shared). */
  const copy = (b) => R.deserialize(R.serialize(b), b.content);

  /** One try: autoplay plays the node out on a copy. true lost, false won, null unfinished (never counted as lost). */
  function tryOnce(b, e, k) {
    const c = copy(b);
    if (k) c.seed = (c.seed + k * SEED_STEP) >>> 0;
    const move = { type: 'MOVE', nodeId: e.id };
    if (!R.isLegal(c, move)) { // out of reach: stand next to it on the copy (the Dimming and the tolls do not matter here)
      let ok = false;
      for (const nb of e.nb) { c.zone.pos = nb; if (R.isLegal(c, move)) { ok = true; break; } }
      if (!ok) return undefined;
    }
    const res0 = c.stats ? c.stats.resUsed || 0 : 0;
    let t = R.step(c, move).state;
    for (let n = 0; n < MAX_STEPS; n++) {
      if (t.death || t.phase === 'SUMMARY' || t.player.hp <= 0) return true;
      if (t.stats && (t.stats.resUsed || 0) > res0) return true;
      if (t.phase === 'MAP' || t.phase === 'ZONE_HUB') return false;
      const a = R.autoAction(t);
      if (!a) return null;
      t = R.step(t, a).state;
    }
    return null;
  }

  /** The estimate of one node: { hard, lost, tries } or null when it cannot be tried. */
  function evaluate(st, e) {
    const b = baseOf(st);
    if (!b) return null;
    let lost = 0; let won = 0; let tries = 0;
    for (let k = 0; k < HARD_TRIES; k++) {
      const r = tryOnce(b, e, k);
      if (r === undefined) return null;
      tries++;
      if (r === true) lost++; else won++;
      if (lost >= HARD_LOSSES || won > HARD_TRIES - HARD_LOSSES) break;
    }
    return { hard: lost >= HARD_LOSSES, lost, tries };
  }

  function read(st, id) {
    if (!st || !st.player || !st.zone) return undefined;
    if (!eligible(st).some((e) => e.id === id)) return undefined;
    return cache.get(keyOf(st, id));
  }

  function warm(st, onResult) {
    const todo = eligible(st).filter((e) => !cache.has(keyOf(st, e.id)));
    if (!todo.length) return 0;
    if (queue && queue.st === st) { if (onResult) queue.cbs.push(onResult); return todo.length; }
    queue = { st, todo, cbs: onResult ? [onResult] : [], busy: false };
    const q = queue;
    const tick = () => {
      if (queue !== q) return; // a newer state took over
      const e = q.todo.shift();
      if (!e) { queue = null; return; }
      try { cache.set(keyOf(q.st, e.id), evaluate(q.st, e) || { hard: false, lost: 0, tries: 0 }); } catch { cache.set(keyOf(q.st, e.id), { hard: false, lost: 0, tries: 0 }); }
      for (const cb of q.cbs.slice()) { try { cb(); } catch { /* a screen that has gone */ } }
      if (cache.size > 2000) { const first = cache.keys().next().value; cache.delete(first); }
      setTimeout(tick, 0);
    };
    setTimeout(tick, 0);
    return todo.length;
  }

  return { read, warm, eligible: (st) => eligible(st).map((e) => e.id), evaluate: (st, id) => { const e = eligible(st).find((x) => x.id === id); return e ? evaluate(st, e) : null; } };
}
