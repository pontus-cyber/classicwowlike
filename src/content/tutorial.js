// Content table: the guided first run (docs/specs/m3-onboarding.md 2.3 overlay, 2.4 beats, 2.6-2.7 guide lines, 3.2
// first-time hints, 4.3 nudge; D135, D137). The authored overlay for zone 1 on TUTORIAL_SEED 8736 (board slot 1, Cull
// site fights, scripted fights S1-S4 with the wind-up fight third (D145 fix, D147), Gorrak's encounter and the gate's
// lines; D152, docs/specs/changes-m3-v2.md 2.1: his node opens after ONB_ELITE_FIGHTS fights of any kind, the gate's
// `afterScript` is retired), the lean first run's lines (D152, draft: the camp's unspent points, the held corridor, the
// Dimming's fall-back, Gorrak's bounty, G13 on a Road with no Bell), the 17 beats' coach lines (D142: G13.closed while the Roads wait for
// Gorrak's fight; D147: G8's joint line with G7; D150: G3 and G9 have none before a landed Deathblow; G14-G17, D150
// follow-up, draft: combo points, resource, Bloodlust, targets), the guide's lines
// (rescue, rescues left, skip, Roads open, end, hub welcome), the 37 hints (D150: H04, H12 and H34 retired, line null) and
// the Packed Satchel nudge. D150 (owner text pass 2026-11-14, docs/feedback/2026-11-14-blind-wording.md 2 and 4): the
// approved cut-list lines, each instruction once; new lines are draft. Shape: src/content/SCHEMA.md 2.11. Plain data
// only; levels, counts and every rule number are constants (spec section 12). Lines hold {placeholders} the UI fills
// (SCHEMA.md 2.11): key names from its key map, numbers from C.

export const TUTORIAL = {
  seed: 8736, // TUTORIAL_SEED as accepted in D137; the engine reads C.TUTORIAL_SEED, this is a cross-check only
  zone: 1,

  // Start camp board slot 1 (spec 2.3 "Board"): a Cull of wild beasts in the Barleyreach Verge, zone 1.
  board: { slot: 1, kind: 'cull', z: 1, region: 'z1_wilds', family: 'wild' },

  // Cull site fights, by order of the site fights the player starts in zone 1: the first plays site_1, every later
  // one site_2. Both stay at the node's level. No wind-ups (see `windup` below). quest (D144, draft): the quest a Quest
  // node shows while it plays this fight (src/content/quests.js), so its text names these enemies.
  siteFights: [
    { id: 'site_1', beat: 'G10', quest: 'q_z1_guide_tusks_in_the_verge', enemies: [{ enemy: 'z1_furrow_boar' }] },
    { id: 'site_2', beat: 'G10', quest: 'q_z1_guide_wolf_at_the_wallow', enemies: [{ enemy: 'z1_furrow_boar' }, { enemy: 'z1_barn_wolf' }] },
  ],

  // Scripted fights S1-S4 (spec 2.3): the first ONB_SCRIPTED_FIGHTS fights the player starts in zone 1 on Quest or
  // Grind nodes that are not Cull sites, in this order. Each teaches one thing (beat). In the guided zone an enemy
  // makes its turn-ONB_WINDUP_TURN (1) action a wind-up only where `windup: true` is set here (D149, m3-onboarding.md
  // 2.8 item 6, draft): FIRST_MEET_WINDUP is off for every other guided-zone fight (S1, S2 and the site fights would
  // otherwise get first-meeting wind-ups before G8 teaches them).
  // quest (D144, draft): the quest a Quest node shows while it plays this script (the blind testers met S1's boar under a
  // quest about cutpurses); S4 is zone 1's Lost Lambs, the others are the guided zone's own (src/content/quests.js).
  // D145 fix (m3-onboarding.md 2.8, draft; D147): S3 and S4 swapped, so the wind-up fight comes before Gorrak's gate (after
  // s3): G7 and G8 come in S3, before Gorrak; S4 (the Ogre and the Wolf) has no beat of its own (G7's "If not" may show).
  scripts: [
    { id: 's1', beat: 'G4', teaches: 'Win and loot: its fixed upgrade shows the green arrow.', quest: 'q_z1_guide_rooted_rows',
      enemies: [{ enemy: 'z1_furrow_boar' }],
      loot: { upgrade: 'uncommon', consumable: 'healing_draught' } }, // count: ONB_LOOT_POTIONS
    { id: 's2', beat: 'G6', teaches: 'Read the intent track: Heavy Smash shows two moves ahead.', quest: 'q_z1_guide_hedge_breaker',
      enemies: [{ enemy: 'z1_hedge_ogre' }] },
    { id: 's3', beat: 'G8', teaches: 'Open on the wind-up: the Hexer winds up its Bolt on its turn 1.', quest: 'q_z1_guide_straw_and_tusk',
      enemies: [{ enemy: 'z1_scarecrow_hexer', windup: true }, { enemy: 'z1_furrow_boar' }] },
    { id: 's4', beat: 'G7', teaches: 'Use the engage round on one of two foes.', quest: 'q_z1_lost_lambs',
      enemies: [{ enemy: 'z1_hedge_ogre' }, { enemy: 'z1_barn_wolf' }] },
  ],

  // Gorrak's encounter (spec 2.3 "Elite"; D137): the Elite node nearest the hub (seed 8736: node 18), Gorrak alone
  // (no add, never the rare variant), level clamp ONB_ELITE_LEVEL_MIN/MAX. His Deathblow is Threshing Blow (heavy).
  elite: {
    id: 'gorrak', beat: 'G9', enemy: 'z1_gorrak', deathblow: 'ab_z1_gorrak_heavy_blow', add: false, rare: false,
    // Gate (D137): the node is barred (MOVE onto it is illegal) until it opens. D152 (changes-m3-v2.md 2.1, draft):
    // after ONB_ELITE_FIGHTS fights of any kind in the guided zone (won, fled or rescued), or at once when no Quest or
    // Grind node outside the Dimming is left; on a first run (no Cull) the first three Quest or Grind fights are S1-S3,
    // so the route stays S1, S2, S3, Gorrak. `afterScript` is retired (D143-D150: the node opened after script S3; the
    // engine's ONB_GATE_SCRIPTS keeps that rule for GATES.guidedHold off). The gate is open at once after SKIP_GUIDE
    // and outside the guided zone. Barring the node cuts no route on seed 8736 (its neighbours 1, 7, 17 and 30 stay
    // linked through 7 and 17). {n}: fights still to come before the gate opens (tutorialView.elite.left). Newcomer check
    // 2026-11-15 (draft): "He comes back after 1 more fights" (s0066); the count is now a label, right for every {n}.
    gate: {
      barredLine: 'Gorrak is out on the downs. Fights before he comes back: {n}.',
      openLine: 'Gorrak is back on his threshing floor.',
    },
  },

  // Rescue and the end of the guide (spec 2.6, 2.7). {rescueTolls}: ONB_RESCUE_TOLLS.
  // rescueCapLine (D147, draft, Core Gameplay Engineer 2026-11-14): the ONB_RESCUE_MAX-th rescue ends the guide (event
  // guideSkipped with why 'rescues'); shown with that rescue's line, in place of the skip line.
  // rescueLeftLine (draft, Core Gameplay Engineer 2026-11-14; ui-2026-11-14 finding 3): with the rescue's line on a rescue
  // that leaves the guide on; {rescuesLeft}: tutorialView rescueMax - rescues after that rescue (1 to ONB_RESCUE_MAX - 1;
  // the ONB_RESCUE_MAX-th rescue shows rescueCapLine instead). skipLine (draft, same date; ui-2026-11-14 finding 4):
  // SKIP_GUIDE ended the guide (event guideSkipped without why); it replaces the UI's own SKIP_LINE.
  // roadsOpenLine (draft, Core Gameplay Engineer 2026-11-14; engine-2026-11-14b UI need 5): the guided zone's Roads open
  // (tutorialView.roads.closed true, then false in the same zone): after Gorrak's fight, on a skip or when he can no
  // longer be fought (spec 2.3), so it does not name him; it replaces the UI's own ROADS_OPEN_LINE.
  // hubLine / hubTrainerLine (D144, draft, Core Gameplay Engineer 2026-11-13): the welcome at a zone hub, any run; the
  // trainer line only while R.trainerView(state).useful (a lesson or a rank the gold covers), else the plain line. Both
  // blind testers paid a toll for "Visit the trainer" at level 1 with nothing to learn. {zone}: the zone's name. D150 (cut
  // list item 22, draft): neither repeats the trainer card ("Next spell at level 4") or the Set out button.
  // roadsOpenLine (D150, draft): the fact only; G12.road ("Take a Road to leave.") is the instruction at that moment.
  // D152 (changes-m3-v2.md 2.4, 3.4, 1.4; draft): holdLine, the map tooltip of a corridor node held from the Dimming
  // (mapView node `held`); dimBackLine, the log line of a rescue's fall-back of the Dimming (event `dimBack`); bountyLine,
  // the line of Gorrak's bounty on a first run (event `bounty`, his victory pays the guided Cull's reward).
  guide: {
    rescueLine: 'The Bellwrights ring you back to safety ({rescueTolls} tolls).',
    rescueCapLine: 'That was the last rescue: the guide ends here, and from now on a death ends the run.',
    rescueLeftLine: 'Rescues left before the guide ends: {rescuesLeft}.',
    skipLine: 'You skip the guide: new things get one hint each.',
    roadsOpenLine: 'The Roads are open.',
    endLine: 'The guide ends here. New things get one hint each.',
    hubLine: 'Welcome to {zone}.',
    hubTrainerLine: 'Welcome to {zone}. The trainer has something new for you.',
    holdLine: 'The Bellwrights ring back the dark on this road until Gorrak\'s fight is over.',
    dimBackLine: 'The Bellwrights ring their bells, and the dark falls back.',
    bountyLine: 'Gorrak is beaten: the Bellwrights pay his bounty when you reach the next hub.',
    // M3 v3 (D153, changes-m3-v3.md 3, draft): the bounty's XP paid on arrival at zone 2's hub (event bounty `road`); {xp}
    bountyRoadLine: 'The Bellwrights pay Gorrak\'s bounty: +{xp} XP.',
  },

  // The start camp of a lean first run (D152, changes-m3-v2.md 1.3, draft; prepView `first`): unspentFirst, over Set out
  // in place of the Reserve line, {echoes} = prepView.unspent.echoes (points left × PREP_ECHO_PER_POINT); unspentLabel,
  // the summary's Echo line `reserve` on such a run (summary `firstRun`).
  prep: {
    unspentFirst: 'Points you do not spend: +{echoes} Echoes at the end of the run.',
    unspentLabel: 'Unspent camp points',
  },

  // The 17 beats (spec 2.4). line: the coach line (null: none); byClass: the class's line (G15); alt: the beat's other
  // one-line states; hint: the first-time hint the beat stands in for (spec 3.1). (G9's class lines went with D150.)
  beats: [
    { id: 'G1', name: 'Contracts', hint: 'H23', anchor: 'board slot 1',
      line: 'Take a contract: win its fights for extra XP and a reward.',
      alt: { noContract: 'Set out with no contract? Press Set out again.' } },
    { id: 'G2', name: 'Moving', hint: 'H15', anchor: "player's node",
      line: 'Click a lit place next to you to walk there.' },
    // G3 (D150 item 11): no line; fight 1 shows G7's ("Press 1 to attack" contradicted the engage panel). The engine
    // still tracks the first fight won.
    { id: 'G3', name: 'First fight', anchor: null, line: null },
    // G4 (D150 item 18, draft): only when a loot row has the green arrow, never on a reward screen
    { id: 'G4', name: 'Loot', hint: 'H11', anchor: 'loot window',
      line: 'Green arrow means upgrade. Equip it in your bags {key_bags}.' },
    // G5 (D150 item 12, draft): at the first hub (it came five tolls late and named the bar's geometry)
    // demo blind round 1 B (2026-11-26, draft): the Furnace's one sentence, as its tooltip (ui heat.js FURNACE_LINE)
    { id: 'G5', name: 'The Furnace', hint: 'H16', anchor: 'the Furnace',
      line: 'Every move costs tolls. Overspend and fights pay more, but the Dimming spreads with every toll and the final boss gets stronger.' },
    { id: 'G6', name: 'Intents', hint: 'H02', anchor: "enemy's track",
      line: 'Its next three moves, in order. The big one is marked.' },
    { id: 'G7', name: 'Engage round', hint: 'H01', anchor: 'engage panel',
      line: 'Round 1 is yours: they act from round 2. Open with {key_engage1}, {key_engage2} or {key_engage3}.' },
    // withEngage (D145 fix, m3-onboarding.md 2.8, draft): S3 is the first fight with two enemies and the first with a
    // wind-up, so G7 and G8 open in the same engage round; the engine gives G8 this joint line (G7's waits) and the UI
    // points it at the engage panel's W button, with a second marker on the wind-up badge.
    { id: 'G8', name: 'Wind-up', hint: 'H03', anchor: 'wind-up badge',
      line: 'Wind-up: stop it with {key_engage2}, an interrupt or a stun, and it is weakened all fight.',
      alt: {
        landed: 'It landed: that enemy hits harder until it dies.',
        withEngage: 'Round 1 is yours: open with {key_engage2} on the wind-up and it is weakened all fight.',
      } },
    // G9 (D150, cut list item 2, draft): no line before it lands. The Deathblow's answer is said once, in the UI's prompt
    // bar ("Sap now [W], then Pass [X]"); the class lines (D144) were its fifth copy.
    { id: 'G9', name: 'Deathblow', hint: 'H04', anchor: 'Deathblow badge',
      alt: { landed: 'Maimed: your healing is halved this fight. Drink early.' } },
    // G10 (D150, draft): its line once, from round 2 of a site fight; G10.done when the contract's reward choice is up
    { id: 'G10', name: 'Contract sites', hint: 'H20', anchor: 'site badge',
      line: 'Marked place: win this fight to count it.',
      alt: { done: 'Contract done: choose one reward.' } },
    { id: 'G11', name: 'Potions', hint: 'H09', anchor: 'item slot',
      line: 'Low health: drink a Healing Draught ({key_item1}).' },
    // G12 (D150 item 13, draft): its line once (the purple star is the Shardfall's icon on the map); road: once its line
    // has been shown and the Roads are open (they are closed until Gorrak's fight). The caught line is gone: there was
    // nowhere to walk.
    { id: 'G12', name: 'The Dimming', hint: 'H18', anchor: 'dark wash nearest the player',
      line: 'The dark spreads from the purple star. Places it reaches are lost.',
      alt: { road: 'Take a Road to leave.' } },
    // closed (D142, draft, Core Gameplay Engineer 2026-11-13): while the guided zone's Roads stay closed until Gorrak's
    // fight has ended; anchor: Gorrak's node (tutorialView.roads.node).
    // G13: D150 (section 7, the Bell's cost): no toll count; a Dimmed node adds a fight and its tolls, so the Bell's own
    // tooltip says what it costs
    // onRoadFirst (D152, changes-m3-v2.md 2.4 `G13.road.first`, draft): on a Road in zone 1 of a first run, which has no
    // Bell yet (the engine's line id G13.onRoadFirst; the far line does not show then)
    { id: 'G13', name: 'Homeward Bell', hint: 'H19', anchor: 'Bell or Road button',
      line: 'Far from a Road? Ring the Homeward Bell to leave the zone.',
      alt: {
        onRoad: 'On a Road: take it to the next zone. Keep the Bell for when no Road is near.',
        closed: 'Face Gorrak first: the Roads open once his fight is over.',
        onRoadFirst: 'On a Road: take it to the next zone.',
      } },
    // G14-G17 (D150 follow-up, Lead 2026-11-14, draft): fight moments the blind testers met with no line (feedback
    // 2026-11-14-blind-wording.md 2, last sentence). Each shows once, from round 2 of a fight. G14 only for a class with
    // finishers (the Rogue); G15 by class (the resource is the class's); G16 the beasts' Bloodlust badge ("+10 %" to
    // "+50 %"); G17 Tab or a click (the UI's keys; no key chip yet).
    { id: 'G14', name: 'Combo points', anchor: 'the finisher on the bar',
      line: 'A finisher is ready: it spends all your combo points, and each point adds damage.' },
    { id: 'G15', name: 'Resource', anchor: 'resource bar',
      byClass: {
        rogue: 'Not enough energy for that spell yet: energy refills every round.',
        mage: 'Not enough mana for that spell: mana refills slowly, and a Mana Draught restores it.',
        hunter: 'Not enough focus for that spell yet: focus refills every round.',
      } },
    { id: 'G16', name: 'Bloodlust', anchor: 'Bloodlust badge',
      line: 'The red badge is Bloodlust: a beast hits harder each turn it acts, so kill it early.' },
    { id: 'G17', name: 'Targets', anchor: 'enemy nameplates',
      line: 'Press Tab or click an enemy to choose your target.' },
  ],

  // The 37 first-time hints (spec 3.2). perClass: seen per class (spec 3.1). sameAs: the line is that beat's line
  // (H19: both lines of G13). retired (D150): no line (null); the UI shows nothing for it.
  hints: [
    { id: 'H01', system: 'Engage round', perClass: true, line: 'Round 1 is yours: they act from round 2. Open with {key_engage1}, {key_engage2} or {key_engage3}.' },
    { id: 'H02', system: 'Intent track', line: 'Above each enemy: its next three moves, in order.' },
    { id: 'H03', system: 'Wind-up', line: 'Wind-up: stop it with {key_engage2}, an interrupt or a stun, and it is weakened all fight.' },
    // H04 (D150): retired, no line: the UI's prompt bar gives the Deathblow's answer
    { id: 'H04', system: 'Deathblow', perClass: true, line: null, retired: 'D150' },
    // alt.shield (D144, draft): the target's shield would absorb a whole hit (R.offBalance(...).absorbs): the big hit goes
    // into the shield (casual s0193: a crit for 0, 88 absorbed), so the line says to break the shield first
    { id: 'H05', system: 'Off-balance', line: 'Off-balance: it takes +{offbalPct} % damage. Spend your big hit now.',
      alt: { shield: 'Off-balance, but its shield takes your hits first: break it, then spend your big hit.' } },
    { id: 'H06', system: 'Maimed', line: 'Maimed: your healing is halved this fight. Drink early.' },
    { id: 'H07', system: 'Lethal', line: 'Lethal: this hit kills you. Stop it, heal, or kill first.' },
    { id: 'H08', system: 'DoT preview', line: 'The striped end of a health bar is what bleeds, burns and poisons take this round.' },
    { id: 'H09', system: 'Potions', line: 'Low health: drink a Healing Draught ({key_item1}).' },
    { id: 'H10', system: 'Free potion', line: 'Packed Satchel: your first potion each fight costs no turn, at half strength.' },
    { id: 'H11', system: 'Loot', line: 'Green arrow means upgrade. Equip it in your bags {key_bags}.' },
    // H12 (D150): retired, no line: the level-up banner names what is new at the trainer
    { id: 'H12', system: 'Trainer', line: null, retired: 'D150' },
    { id: 'H13', system: 'Spell bar', line: 'Drag your new spell onto the bar (spellbook, {key_spellbook}).' },
    { id: 'H14', system: 'Talents', line: 'Talent point: spend it in Talents ({key_talents}).' },
    { id: 'H15', system: 'Fog', line: 'You see the places next to you. Walking shows more.' },
    { id: 'H16', system: 'The Furnace', line: 'Every move costs tolls. Overspend and fights pay more, but the Dimming spreads with every toll and the final boss gets stronger.' }, // demo blind round 1 B (draft)
    { id: 'H17', system: 'Burning', line: 'Burning: more XP, gold and better drops, but the final boss gets stronger.' },
    { id: 'H18', system: 'The Dimming', line: 'The dark spreads from the purple star. Places it reaches are lost.' },
    { id: 'H19', system: 'Homeward Bell', sameAs: 'G13' },
    { id: 'H20', system: 'Contract mark', line: 'Marked place: win this fight to count it.' },
    { id: 'H21', system: 'Contract done', line: 'Contract done: choose one reward.' },
    { id: 'H22', system: 'Hub contract', line: 'This hub offers a contract. Pay in camp points, or swap one you hold.' },
    { id: 'H23', system: 'Start camp', line: 'Camp points buy contracts and supplies. Keep a few to take a contract at a hub later.' },
    { id: 'H24', system: 'Elite', line: 'Elite: hover it to see its Deathblow before you go in.' },
    { id: 'H25', system: 'Rare', line: 'Rare: a named foe with better loot. Read its moves first.' },
    { id: 'H26', system: 'Dungeon', line: 'Dungeon: several fights and a boss in one visit.' },
    { id: 'H27', system: 'Disrupt', line: 'Bosses resist control: {key_engage2} disrupts their first wind-up instead.' },
    { id: 'H28', system: 'Vendor', line: 'Sell what you do not need. Potions are always in stock.' },
    { id: 'H29', system: 'Rest', line: 'Rest: back to full health, for tolls.' },
    { id: 'H30', system: 'Pass', line: 'Sapped: press Pass ({key_pass}) and it stays sapped, so its wind-up never comes.' },
    { id: 'H31', system: 'Autoplay', line: '{key_autoplay} lets autoplay fight for you. It stops Deathblows too.' },
    // R5-1 item 3 (draft; blind round 5 newcomer: fled an elite, came back, found it Done): rules 1.9.1 and 7.8 resolve a
    // fled fight's place (no reward, no re-entry), so the line says that instead of "The place stays open for later."
    { id: 'H32', system: 'Flee', line: 'You can flee ({key_flee}). The place is then done: no reward, and no second try.' },
    { id: 'H33', system: 'Pet', perClass: true, line: 'Your pet fights beside you and draws some of the blows.' },
    // H34 (D150 item 11): retired, no line (it showed with no opener owned; the naming rule's word is Stealth)
    { id: 'H34', system: 'Stealth', perClass: true, line: null, retired: 'D150' },
    { id: 'H35', system: 'The Camp', line: 'The Camp: last stop before Oruvath. Spend your gold here.' },
    { id: 'H36', system: 'End boss', line: 'No engage round here: read its schedule above it.' },
    { id: 'H37', system: 'Hall of Echoes', line: 'Echoes buy lasting unlocks. They stay when a run ends.' },
  ],

  // Legacy wording (D154, legacy.md 4.6: "Echoes" becomes "Legacy points", the Hall of Echoes the Legacy hall; draft, for
  // the owner and the lore chat): the lines above that name Echoes, as they read while C.GATES.legacy is on. The content
  // index (index.js) makes each named field read this text under the switch, so the UI shows it with no word swap.
  // Placeholders as the line it replaces ({echoes} = prepView.unspent.echoes, the points' worth in Legacy points).
  legacy: {
    prep: {
      unspentFirst: 'Points you do not spend: +{echoes} Legacy points at the end of the run.',
    },
    hints: {
      H37: { system: 'Legacy hall', line: 'Legacy points buy lasting unlocks. They stay when a run ends.' },
    },
    // Economy v2 (D159, legacy.md 4.7 E1 and E6.1, draft): while C.GATES.economyV2 is on as well, camp points kept pay
    // nothing, so the first run's line over Set out says they are lost (no placeholder; prepView.unspent.echoes is 0).
    economyV2: {
      prep: {
        unspentFirst: 'Camp points you do not spend are lost.',
      },
    },
  },

  // Demo wording (MD D.5, draft; docs/specs/demo.md 4.2 and question Q1): no demo run meets the final boss, so the
  // Furnace lines that warn about him read this text while C.GATES.demo is on (L1: the content index binds it, as it
  // binds `legacy`). Same placeholders as the line each replaces.
  // D186 (R5-1 item 1, draft; demo.md 4.1a): the demo has no Furnace (no heat bar, no heat states, no pay for overspending),
  // so G5 and H16 say only what the clock is (tolls spread the Dimming) and H17 (Burning) has no line in the demo.
  // R6-4 (docs/handoffs/design-2026-12-03-r6.md 4.2-4.4, draft): the demo counts hours, not tolls (owner question 2, default
  // yes); the first run teaches one term per screen: G12 is the one "time" card (G5, H16 and H18 merged into it), G10 the contract's merged line, G12.road the Roads' card, H29 the rest place in hours. `guide` binds the
  // guide's lines the same way.
  demo: {
    beats: {
      G5: { line: 'Every move takes time, and the Dimming spreads as the hours pass.' },
      G10: { line: 'Marked place: win here for your contract.' },
      G12: { line: 'The dark spreads every few hours. Places it reaches are lost.', alt: { road: 'Take a Road to the next zone.' } },
    },
    hints: {
      H16: { line: 'Every move takes time, and the Dimming spreads as the hours pass.' },
      H17: { line: null },
      H18: { line: 'The dark spreads every few hours. Places it reaches are lost.' },
      H20: { line: 'Marked place: win here for your contract.' },
      H29: { line: 'Rest: back to full health, for a few hours.' },
    },
    guide: {
      rescueLine: 'The Bellwrights ring you back to safety ({rescueTolls} hours).',
    },
  },

  // The first-run nudge (spec 4.2-4.3). unlock: the META id the nudge points at. {satchelPotions}: META.satchel.potions.
  nudge: {
    unlock: 'satchel',
    welcomeLabel: 'First-run welcome',
    summaryLine: 'Your first unlock is ready: Packed Satchel.',
    hallLine: 'Buy Packed Satchel: {satchelPotions} potions every run, and your first potion each fight costs no turn, at half strength.',
    later: 'Later',
  },
};
