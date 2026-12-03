// Build switches (docs/specs/demo.md 2.1, D171): DEMO_BUILD is true only in the demo build (tools/build.mjs --demo writes
// this module as `export const DEMO_BUILD = true;`); game.html and the unbundled src/ keep false. Nothing else differs.
export const DEMO_BUILD = false;
// The art a build plays by default (art overhaul A6, D196, draft): 'current' (today's look) unless the build is made with
// `tools/build.mjs --art lantern` (QA's Lantern builds; the switch A7 would flip). ?art= and the Dev menu still win in the
// team build; the demo build reads no URL switch and plays this.
export const ART_DEFAULT = 'lantern';
