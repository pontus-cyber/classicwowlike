// run-save.js - the run in progress in browser storage (R7-3, draft; docs/specs/engine-api.md 17). Presentation only: no
// rules here. One record per profile kind, next to the profile it goes with: tbwcr.run.v1 beside tbwcr.profile.v1 (the full
// game) and tbwcr.run.v3 beside the Legacy profile tbwcr.profile.v3; in the demo both live under tbwcr.demo.* (src/ui/store.js).
// The record is JSON: { v: RUN_SAVE_V, engine: R.STATE_VERSION, content (CONTENT.version), build (the page's build stamp, for
// reading only), at (ms since 1970, when it was written), local (the bridge's presentation state: intros read, open windows),
// state: R.serialize(state) }. The engine state is plain JSON and carries its random streams (src/rng.js: each stream is an
// array of four uint32 numbers inside the state), so a loaded run plays on exactly as the saved one would have (same seeds,
// same draws). Reading checks the record's version, the engine's state version and the content version, deserializes the
// state and tries it (legalActions, summary, mapView): any failure gives { ok: false, why: 'old' | 'bad' } and the caller
// removes the record and says so once.

/** The record's format version: a record of another version is not loaded (it is an old save). */
export const RUN_SAVE_V = 1;
/** The storage key of the run saved beside the page's profile: Legacy's (version 3, legacy true) or the full game's (version 1). */
export const runKeyFor = (legacy) => (legacy ? 'tbwcr.run.v3' : 'tbwcr.run.v1');
/** A run is in progress (and is saved) from START_RUN until it ends: any phase but class select, the summary and after it. */
export const inRun = (s) => !!(s && s.player && s.phase !== 'CREATE' && s.phase !== 'SUMMARY' && s.phase !== 'ENDED');

/**
 * The record of a run as one JSON string. The engine's serialized state is put in as it is (it is JSON already), so the
 * state is not encoded twice. o: { R (src/rules.js), state, local, content, build, at }.
 */
export function packRun(o) {
  const head = { v: RUN_SAVE_V, engine: o.R.STATE_VERSION, content: (o.content && o.content.version) || null, build: o.build || null, at: o.at ?? null, local: o.local || null };
  return `${JSON.stringify(head).slice(0, -1)},"state":${o.R.serialize(o.state)}}`;
}

/**
 * A record read back: { ok: true, state, local, at, build } or { ok: false, why, detail }. why 'old': written by another
 * version of the save, the engine's state or the content (it cannot be loaded); 'bad': not a record, not JSON, or a state the
 * engine cannot play (a damaged or partly written save). Never throws. o: { R, content }.
 */
export function unpackRun(raw, o) {
  const { R, content } = o;
  let rec = null;
  try { rec = JSON.parse(raw); } catch (e) { return { ok: false, why: 'bad', detail: `not JSON (${e.message})` }; }
  if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return { ok: false, why: 'bad', detail: 'not a record' };
  if (rec.v !== RUN_SAVE_V) return { ok: false, why: 'old', detail: `record version ${rec.v}, this game reads ${RUN_SAVE_V}` };
  if (rec.engine !== R.STATE_VERSION) return { ok: false, why: 'old', detail: `engine state version ${rec.engine}, this engine ${R.STATE_VERSION}` };
  if (rec.content && content && content.version && rec.content !== content.version) return { ok: false, why: 'old', detail: `content ${rec.content}, this game ${content.version}` };
  if (!rec.state || typeof rec.state !== 'object') return { ok: false, why: 'bad', detail: 'no state' };
  let state = null;
  try { state = R.deserialize(JSON.stringify(rec.state), content); } catch (e) { return { ok: false, why: /version/.test(e.message) ? 'old' : 'bad', detail: e.message }; }
  if (!inRun(state)) return { ok: false, why: 'bad', detail: `not a run in progress (phase ${state.phase})` };
  // the state must be one the engine can play: these read every part of it a step or the screen reads first
  try {
    const legal = R.legalActions(state);
    if (!Array.isArray(legal) || !legal.length) return { ok: false, why: 'bad', detail: 'no legal action' };
    R.summary(state); R.mapView(state);
  } catch (e) { return { ok: false, why: 'bad', detail: `the engine cannot read it (${e.message})` }; }
  const local = rec.local && typeof rec.local === 'object' && !Array.isArray(rec.local) ? rec.local : null;
  return { ok: true, state, local, at: typeof rec.at === 'number' ? rec.at : null, build: rec.build || null };
}
