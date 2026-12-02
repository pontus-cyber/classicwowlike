# Blind round 5: returning player (Hunter), demo build 4a401f7

Tester: Fable, high effort, blind (screen only). Saved by the Lead from the tester's hand-back; the tester's own report.md was not written to disk.

Scores: clarity 7, fun 7, would play again tomorrow 6.

## Test gaps
- Reload (`reload`, F5, Ctrl+R) left the screen pixel-identical, so the tester could not tell whether the page reloaded and restored state.
- Restarting the harness opened a fresh browser profile and wiped the save ("New hero" on all classes, Hunter level 1). This is a harness limit, not a game finding; the return needs a harness that keeps storage across a restart.
- Play time: session 1 was one full demo run (2 zones, 11 fights, level 1 to 3, Legacy hall); session 2 was 3 fights.

## Top 5 problems
1. False "Your bags are full" in the loot window after the elite Old Marrow the Hexer, with Bags at 6 / 16. The real cause is the one-Ember-of-Return carry limit.
2. Weak pull to return: one full run earned 106 Legacy points, which bought +2 % Power; the other unlocks are similar small percentages and none changes how the class plays.
3. No danger: health never below about 70 %, no potions used; the same opener (Lay Trap, Barbed Arrow, Keen Shot) won every fight including the boss and both zone 2 elites; a lethal Deathblow is removed by one key press.
4. Tolls / Furnace / Dimming hard to read: the two bar markers and "it pays as Calm, whatever the bar shows now" were not understood.
5. Map traps: clicking a non-adjacent elite does nothing with no message; one quest node in session 2 was a dead end; "Take the Road" and "End the demo run" seem to do the same thing.

Smaller: a hint appeared with "Guided first run" off and its text was cut off; the Bags panel jumped position after loot closed and the next click opened a stray Equip / Discard menu.

## What worked best
- Enemy intents: next three moves with numbers, targets and the round a wind-up lands.
- The free first move, each option saying which wind-up it stops.
- Autoplay pausing for a Deathblow, handing over the move, then resuming at 4x.
- Gear handling: upgrade scores, one-key equip, junk sold automatically, "Buy and equip".
- The end-of-run summary stating what is kept and what is lost.

## The return
The tester knew where they were and did not need the guide; a different map layout was welcome. They arrived at level 1 with nothing marking them as a returning player and no sign of the bought unlock, which is the harness wipe above; it needs a re-check with persistent storage.
