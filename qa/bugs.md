# Bugs

Found by the Playtest & QA Lead. Severity: blocker (a run cannot go on), critical (a core feature does not work, no workaround), major (wrong behaviour or missing information that changes decisions), minor (wrong text or small UX fault), trivial (cosmetic or API detail with no player impact).

Build: game.html 5b3e929 on main (source a4ed861; my rebuild differs only in the build stamp). Bugs 01-05 were first seen on f973648 and are unchanged on 5b3e929. Check scripts: qa/browser/ui-checks.mjs (01, 02, 03), qa/browser/full-run.mjs (01), `node --test qa/rules/` todo tests (06, 07).

Status: open unless marked.

## BUG-QA-01 · critical · Autoplay never plays a fight in the visual build
- Build: f973648, 5b3e929.
- Steps: start a run, enter any fight (Accept), click the Autoplay toggle on the action bar (or press Z). Wait.
- Expected: autoplay picks each action at the autoplay pace until the fight ends or the toggle is turned off (rules 7.1, BRIEF core loop 3).
- Actual: the toggle turns green and `state.autoplay` is true, but the round never advances. Each manual action still plays exactly one round. Seen in every browser run (zone 2, first fight: "round 1 for 5 s").
- Cause (read in the code): src/ui/app.js `scheduleAuto()` is called only from `afterPlay()`, which runs inside `act()` before its `finally { this.pending-- }`, so the guard `this.pending > 0` always returns early and no timer is ever set.
- Note: the hand-off's headless checks drove autoplay through `window.__ui.act({ type: 'AUTO' })`, which bypasses the toggle. The 17:50 report to the owner lists autoplay as working.
- Status: fixed in 670b0d9.

## BUG-QA-02 · major · Map tooltip hides how many enemies a node holds
- Build: f973648, 5b3e929.
- Steps: on the zone map, hover a quest or grind node whose enemies share an archetype (5b3e929 seed 5: row 1 quest "Ashes on the Wind", 3 enemies: skulker, caster, caster).
- Expected: the tooltip tells the encounter size (rules 1.4: the map shows enemy archetypes; mapView gives one entry per enemy).
- Actual: "Foes: Skulker, Caster": duplicates are merged, so a 3-enemy quest reads like a 2-enemy one, and "Foes: Skulker" can be 1 or 3 enemies. The count is only visible after the node is entered (intro dialog), when the hours are already spent.
- Cause: src/ui/engine-bridge.js convZone builds `enemyNames` with `new Set(...)`.
- Status: fixed in 8d29e3d.

## BUG-QA-03 · minor · Combat log says "item" and "0 copper" for vendor and bag actions
- Build: f973648, 5b3e929.
- Steps: at a vendor buy a Healing Draught, sell Trail Rations; equip an item from the bags; use a consumable from the bags. Read the combat log.
- Expected: the item's name and the copper received, e.g. "You buy Healing Draught.", "You sell Trail Rations for N copper.", "Equipped <item name>.", "You use Trail Rations."
- Actual: "You buy item.", "You sell item for 0 copper.", "Equipped item.", "You use item.", and the heal that follows an item used out of combat logs " heals you for 110." with no source (src/engine/nodes.js healUnitOoc sends no `spell`).
- Cause: engine-bridge.js convEvents reads `e.name`, `e.gold`, `e.id`, `e.item.name`; the engine's events carry `{ item: id or uid, price }`, `{ item: uid, value }`, `{ item: uid, slot, old }`, `{ item: id }`.
- Status: fixed in e76c0e2.

## BUG-QA-04 · minor · Bought potions stay off the item bar, and nothing says so
- Build: 5b3e929.
- Steps: new run, Vendor, buy Healing Draughts, set out, enter a fight with low HP.
- Expected (proposal): a bought or looted combat consumable goes to a free item-bar slot, as a learned spell goes to a free spell slot (src/engine/nodes.js placeOnBar), or the vendor says it must be put on the bar.
- Actual: the item bar stays empty; in the fight the potion cannot be used (rules 7.5 allow only item-bar items). The only hint is the tooltip of an empty slot ("Drag a potion or flask here from your bags").
- Status: fixed in 9ea17e0.

## BUG-QA-05 · minor · Victory banner covers the run summary
- Build: f973648.
- Steps: win a run (seed 7 Rogue on f973648 with the QA player); look at the summary as it appears.
- Expected: the summary is readable when it appears.
- Actual: "The end of the road / Victory / Oruvath, the Unlit Star, is no more." is drawn over the Deeds column for about 3 s (1.2 s at Instant). Screenshot: docs/handoffs/qa-screens/1366-victory-banner-over-summary.jpg.
- Status: fixed in b4c303b.

## BUG-QA-06 · trivial · spellInfo reports a stale trained level for talent spells
- Build: source a4ed861.
- Steps: take a capstone spell talent (e.g. Winter's Crown at level 42), level to 44, call `spellInfo(state, 'glacier_spike')`.
- Expected: `tl` = 44 (rules 5.2: talent spells always use tl = L; the engine does use 44 for damage).
- Actual: `tl` = 42 (the level the talent was taken). The amount is right; only the reported tl is stale. No UI text shows it today.
- Test: qa/rules/r04-r07-character-combat.test.mjs (todo).
- Status: fixed in 5ee0d83.

## BUG-QA-07 · minor · Boss telegraph counters: Pulse and Shards
- Build: source a4ed861.
- Steps: boss fight into phases 2 and 3 (qa/rules/r10-boss.test.mjs builds the schedule).
- Expected: like Litany and Brand ("this round" on the round it happens), and a Shards countdown only for a wave that will come.
- Actual: (a) on a round whose intent includes Starless Pulse, `pulseInRounds` already counts to the next Pulse, so the boss frame reads "Pulse in 3" while the Pulse lands this round. (b) with SHARD_MAX Shards alive, the Shards counter still counts down to "next round" and then resets with no Shards.
- Tests: qa/rules/r10-boss.test.mjs (two todo tests).
- Status: fixed in a6f2564.

## BUG-QA-08 · trivial · Map labels of non-combat nodes are coloured as if dangerous
- Build: f973648, 5b3e929.
- Steps: zone 1 map at level 1.
- Expected: Rest, Vendor, Trainer and Shrine labels in a neutral colour (they hold no fight).
- Actual: their labels use the content-level colour, so a Shrine or Trainer in row 5 shows red like a hard fight.
- Status: fixed in 8d29e3d.

## BUG-QA-09 · trivial · The minimap clock keeps the same day past midnight
- Build: f973648, 5b3e929.
- Steps: play past 18 in-game hours and watch the clock under the minimap.
- Expected: Day 2 starts at midnight ("Day 1, 23:00" is followed by "Day 2, 00:00").
- Actual: "Day 1, 23:00" (17 h) is followed by "Day 1, 00:00" and "Day 1, 02:00" (20 h); the day number changes at 06:00. Cause: src/ui/util.js hoursText counts days from hour 0 but shows the time from 06:00.
- Status: fixed in f45b03d.

## BUG-QA-10 · major · The camp hides "Face Oruvath" below the fold
- Build: f973648, 5b3e929; 1366x768 and 1920x1080.
- Steps: reach the camp (Observatory Steps) and look at the camp panel.
- Expected: the button that starts the boss fight, the time and the Boss Ascendancy line are visible.
- Actual: the panel shows the four service cards; the time, Ascendancy, level lines and "Face Oruvath" sit below the panel's visible area (button at y 690-730 inside a panel that ends at 618 at 1366x768; 969-1025 inside 869 at 1920x1080). The panel scrolls (`.side`, max-height calc(100vh - 36rem)), but no scrollbar shows in Chromium's screenshots, so nothing tells the player how to start the fight or what the hours cost. Screenshot: docs/handoffs/qa-screens/1920-camp-no-boss-button.jpg. The browser run found it only by scrolling to click; full-run.mjs now flags a primary button that is hidden in a scrolling panel.
- Status: fixed in a60a717.

## BUG-QA-11 · minor · The bag item menu runs off the right edge at 1920x1080
- Build: 5b3e929; 1920x1080 (fine at 1366x768).
- Steps: open the bags (B), click an item in one of the right-hand columns.
- Expected: the menu (Equip, Use, Put on item slot, Discard) lies inside the window.
- Actual: the menu is 212 px wide at this size and starts at x = 1727, so its right 19 px are cut off (seen 8 times in the 1920x1080 Rogue run). Cause: src/ui/windows.js clamps the left edge to `innerWidth - 200` px, but the menu's width grows with the UI scale (rem).
- Status: fixed in 6315c97.

## BUG-QA-12 · major (for the demo) · A reload on the run summary loses everything the run paid
- Build: c53d04d (game.html); found by qa/browser/demo/reload.mjs, point "demo-end screen" (docs/specs/demo.md 5.3).
- Steps: play a run to its summary (any class, fresh profile), press F5 (or close and reopen the tab) before pressing "Begin a new run" or "Spend Echoes".
- Expected (spec 5.3): the run end is a checkpoint: hero level and XP, Legacy points and the first-run welcome are as at the run end; the guide counts as done once the guided run ended; nothing is paid twice.
- Actual: the profile is stored at zone and Camp arrival and when the summary's button sends END_RUN (src/ui/engine-bridge.js, saveProfile in the step wrapper and in case 'END_RUN'). After F5 on the summary the Legacy balance is as before the run (222 points paid on the summary, balance 0 after F5 in the harness run), the last zone's hero XP is gone and the profile still says guide "todo", so the next run is a guided run again. Nothing is paid twice (the check passes), but nothing is paid at all.
- Why it matters for the demo: the demo-end screen is where a player is most likely to refresh or close the tab, and the 60-point welcome and the hall purchases they lead to live in that payment.
- Fix idea (owner decision needed, a spec 5.3 reading): store the profile when the run ends (the engine's result profile at the SUMMARY phase) and let END_RUN only move to hero select; or state in 5.3 that the run end is stored by the button.
- Status: fixed in be3632f (D175: store at run end). The step that ends the run stores the profile of a dry END_RUN and the run log before the summary shows; END_RUN stores the same profile and logs the run once. reload.mjs on the demo build: 11/11, no WARN (Legacy 110 after F5 on the demo-end screen); two seeded runs leave storage identical to 4792392 after END_RUN, and END_RUN itself now changes no stored key. Hand-off docs/handoffs/ui-2026-11-25.md.

## BUG-QA-13 · minor · The DOM node count of a long tab grows by about 130 a run
- Build: c53d04d (game.html); found by qa/browser/demo/long-session.mjs (docs/specs/demo.md 5.4: nodes at the end at most 1.2 x after the first run).
- Steps: one tab, engine autoplay at instant speed, 8 runs (rogue, mage, hunter in turn, 138-191 pace minutes), read Chromium's node count (CDP Performance Nodes, after a forced GC) at hero select after each run.
- Expected: at most 1.2 x the count after run 1.
- Actual: 1016, 1186, 1348, 1467, 1557, 1721, 1818, 1930 (1.90 x); in a second run 1.93 x. The same storage in a fresh page has 493 nodes. Elements still attached to the document grow only slowly (575, 574, 594 over three runs, 348 fresh), so most of the growth is detached nodes that something still holds (event listeners 281 -> 500). JS heap is within the limit (10.9 -> 14.1 MB = 1.29 x; 1.5 x allowed) but rises with the runs.
- Not seen: console errors; the bridge's run log is cleared at each run start (2-3 entries).
- Cause (ui-2026-11-25): not the game. qa/browser/demo/lib.mjs `startRun` waited with `page.waitForSelector`, which returns an element handle that is never disposed; each handle kept that run's old hero select screen (the class card and its whole detached tree) alive. A heap snapshot after 4 runs: 232 of 305 detached nodes were held only by DevTools handles; with a locator wait instead, 0 (the rest are the scene's backdrop canvases and the portrait cache, fixed-size caches), and nodes stay flat over 5 runs (956, 970, 1004, 971, 977); window and document listeners were constant in both.
- Status: fixed in dc7b986 (the harness). long-session.mjs on the demo build: 900 -> 948 nodes = 1.05x over 13 runs, 121 pace minutes (limit 1.2x); heap 1.29x (limit 1.5x); console clean.

## BUG-QA-14 · minor (test only) · ui-regress AA-3 "Equip now with full bags" misses the left-behind toast when an earlier toast is still up
- Build: 965406d and a74425b (reported by the UI role, docs/handoffs/ui-2026-11-26.md); not a regression: the check passes at 965406d (2 of 2 runs) and at a74425b (8 of 8 runs, 4 of them at once under load), so no commit broke it.
- Steps: part AA3 loads a state with a quest reward and full bags, clicks Equip now, then reads the toasts the page showed.
- Expected: the line "Your old X is left behind (no room in your bags)." is in the log and was shown as a toast.
- Actual (when it fails): the log has the line, the toast is missing. The toast stack shows two toasts at a time and queues the rest (src/ui/app.js TOAST_MAX 2, TOAST_MS 2.7 s). If a toast of the run so far is still up when the click comes (a fast machine, a faster auto run), the line waits in the queue and shows about 2.7 s later, after the check had read the page. Reproduced by showing two toasts through `__ui.toast` just before the click: the same failing detail as reported (toasts end with "Quest complete!", "L1"; log has the line).
- Cause: the check read the toasts straight after `idle`, which does not wait for queued toasts. The game is right: the line is in the log and the queued toast shows.
- Status: fixed in the check (qa/browser/ui-regress.mjs AA3 waits up to 9 s for the toast; the log line is still checked at once). With the two injected toasts it fails before the wait and passes after.

## BUG-QA-15 · minor (test only) · ui-regress D144-2 (part S) and M3-R (part R) failed on main after the D.5 text pass
- Build: a74425b, 70ef358 and 4977f7b. Not a regression: the game changed on purpose and two text pins in the checks were missed.
- Steps: `node qa/browser/ui-regress.mjs --sizes 1366x768 --parts S` (and `--parts R`).
- Expected: the checks pin the current wording.
- Actual: D144-2 "a later off-balance window without a shield" expected "it takes +50% damage"; the game says "+50 % damage". M3-R "every beat line ... in the engine's order" flagged G12.road at steps 65-66: the check accepted the tail "Nearest: N hops, N tolls." and the game says "Nearest: 2 steps, 4 tolls." The beat order itself was correct.
- Cause: 05c216c (D.5 part 2, review row GR31: space before %) changed H05's line; 6b805dc (D.5 part 2, review row GR80: "steps" for "hops") changed the Road tail. Both commits updated other pins in ui-regress and missed these two regexes.
- Status: fixed in the checks (qa/browser/ui-regress.mjs: `\+\d+ %` and `steps?`). R 48/48 and S 53/53, three runs each at 1366x768.
- Also: qa/browser/demo-campaign.mjs without --file already rebuilt, but a failed build could leave an old file; it now deletes /tmp/tbwcr-<worktree>/demo.html first and exits 2 if no fresh file exists after the build.

## BUG-QA-16 · minor (test only) · ui-regress AA-4 (part AA) and BC-3 (part BC) failed on main: two stale pins
- Build: 862f791 and 9489eed (reported in docs/handoffs/ui-2026-11-28.md). Not game bugs: the game changed on purpose and two pins were missed.
- Steps: `node qa/browser/ui-regress.mjs --sizes 1366x768 --parts AA,BC`.
- BC-3 expected the Bell dialog's first line under the title to be the generic "A fight comes first: ..." line (.lw-fight). Actual: the first line is the engine's own fight, "First a fight in the Dimming: N enemies at level L, ... Threat: X. Autoplay and fast speed pause for this fight." (.lw-foes); the generic line is only the fallback when the bridge has no fight. Cause: fbe910e (R2-4, demo blind round 2, intended). The tooltip still says the generic line and is still checked.
- AA-4 threw "the test piece does not out-score the worn one": the check built a piece with the worn piece's Stamina +6, no Agility, and needed its item score to beat the worn Hunter piece. After 71ac8e8 (D180, zones 1-2 trail the hero 2 levels per 3; intended) the same seed 9 run reaches that point with a different worn piece, and its Agility outweighs +6 Stamina. Bisected: 71ac8e8^ passes AA and fails only BC-3; 71ac8e8 fails both. Not R2-3/R2-4 (junk sale, loot window) for AA-4.
- Status: fixed in the checks (qa/browser/ui-regress.mjs). BC-3 now requires the first line to be the .lw-foes line with its enemies, "Threat: Deadly/High/Even/Low" and the pause sentence (or the generic line when there is no fight foes line), still first under the title and the tooltip equal to the engine's line. AA-4 adds Stamina until the piece out-scores the worn one, so it still guards "higher item score but no Agility is not an upgrade" (no arrow, "Not an upgrade: Agility is the Hunter's main stat"). AA and BC pass 3 of 3 at 1366x768; 1184/1184 node tests.
