// Rules constants (docs/specs/rules.md). Single source of every number the engine uses.
//
// Part 1: the global constant table, rules.md section 13, same names and values.
// Part 2: the data tables (CLASS, SPELL, PET, TALENT, ARCHETYPE, OPENING_SCRIPT, SCRIPT_ACTION, ENGAGE_OPTION,
//         SLOT, RARITY, DROP_TABLE, ITEM_SCORE, CONSUMABLE, BOON, META, ABILITY_TEMPLATE, CONTENT_RANGE), rules.md
//         sections 2.9, 5, 6, 7.6, 7.10, 8, 11, 12. A cell is addressed TABLE.id.field, as in the spec.
// Part 3: ENGINE_ASSUMPTION: numbers the spec leaves open. Each one is listed under "Spec questions" in
//         docs/handoffs/engineer-2026-11-09.md. Tune them like any other constant.
//
// The Simulation & Balance Engineer tunes values here (balance.md 2, TUNE_LIMIT). Names never change.

// ---------------------------------------------------------------------------------------------
// Part 1. rules.md section 13
// ---------------------------------------------------------------------------------------------
export const MAX_LEVEL = 60;
export const ZONE_COUNT = 6;
export const ZONE_LEVELS = 10;
export const ZONE_CHOICE_ROWS = 7;
export const LANES = 3;
export const DUNGEON_ROW_MIN = 4;
export const DUNGEON_ROW_MAX = 6;
export const REST_ROW_MIN = 3;
export const REST_ROW_MAX = 5;
export const TRAINER_ROW_MIN = 3;
export const TRAINER_ROW_MAX = 5;
export const MAX_SAME_TYPE_PER_ROW = 2;
export const W_QUEST = 38;
export const W_GRIND = 14;
export const W_ELITE = 14;
export const W_REST = 12;
export const W_VENDOR = 6;
export const W_TRAINER = 4;
export const W_TREASURE = 6;
export const W_SHRINE = 6;
export const QUEST_LEVEL_OFFSETS = [-1, 0, 0, 1];
export const ELITE_LEVEL_OFFSET = 1;
export const DUNGEON_LEVEL_OFFSET = 4;
export const DUNGEON_BOSS_LEVEL_OFFSET = 2;
export const RARE_CHANCE = 0.20;
export const CAMP_GRIND_LEVEL = 58;
export const TIME_QUEST = 2;
export const TIME_GRIND_WAVE = 1;
export const TIME_ELITE = 2;
export const TIME_DUNGEON = 5;
export const TIME_REST = 4;
export const TIME_VENDOR = 1;
export const TIME_TRAINER = 1;
export const TIME_TREASURE = 1;
export const TIME_SHRINE = 1;
export const TIME_TRAVEL = 2;
export const TRAVEL_EARLY_LEVELS = 1;
export const BOSS_TIME_PAR = 120;
export const ASC_STEP_TIME = 10;
/** rules 1.7 (M2b v6, D62: was 0.04): boss Ascendancy per full ASC_STEP_TIME past the par. */
export const ASC_PER_STEP = 0.02;
export const ASC_CAP = 0.40;
/** rules 11.2 (M2 v4): tolls the full catalogue's time entries may save on the planner's median route (measured by the sim, balance.md B17). */
export const META_TIME_BUDGET = 5;
export const QUEST_SIZE_W1 = 25;
export const QUEST_SIZE_W2 = 50;
export const QUEST_SIZE_W3 = 25;
export const QUEST_MAX_SIZE_Z1 = 2;
/**
 * rules 1.9.3, 2.1 (D146; report balance-2026-11-13c option a6): the rings of zone 2 (from ring 1) whose quests keep the
 * zone 1 cap QUEST_MAX_SIZE_Z1, while GATES.zone2InnerCap is on (expedition map; 0 = none). Three-enemy quests then start
 * at zone 2's ring 2, after the player has gained levels in its inner ring.
 */
export const QUEST_CAP_Z2_RINGS = 1;
export const QUEST_TURNIN_XP_FRAC = 1.15;
export const QUEST_GOLD_V = 2;
export const QUEST_REWARD_CHOICES = 2;
export const STORY_QUESTS = 3;
export const STORY_XP_FRAC = 0.90;
/**
 * R7-2 item 6 (draft; demo.md 4.3a): the zone story's XP share in a demo run, where the story pays on the expedition map too
 * (nodes.js storyChain): 0, so it pays its rare item choice only (with STORY_XP_FRAC the planner reached the demo's cap 6.6
 * pace minutes sooner, DM1 55.5 -> 48.9; hand-off engine-2026-12-11-r7-2).
 */
export const STORY_XP_FRAC_DEMO = 0;
export const STORY_REWARD_CHOICES = 3;
export const GRIND_MAX_WAVES = 3;
export const GRIND_WAVE_SIZE = 2;
export const GRIND_WAVE_XP_FRAC = 0.115;
export const GRIND_DROP_MULT = 1.5;
export const ELITE_ADD_CHANCE = 0.30;
export const ELITE_GOLD_V = 2;
export const DUNGEON_TRASH_FIGHTS = 3;
export const DUNGEON_SIZE_W2 = 50;
export const DUNGEON_SIZE_W3 = 50;
export const DUNGEON_CLEAR_XP_FRAC = 0.70;
export const DUNGEON_GOLD_V = 6;
export const DUNGEON_BOSS_DROPS = 2;
export const TREASURE_GUARD_CHANCE = 0.50;
export const TREASURE_GOLD_V = 3;
export const TREASURE_TRAP_CHANCE = 0.10;
export const TREASURE_TRAP_PCT = 0.15;
export const BOON_W_RETURN = 10;
export const BOON_W_INSIGHT = 20;
export const BOON_W_FURY = 20;
export const BOON_W_PLENTY = 20;
export const BOON_W_MENDING = 20;
export const BOON_W_CLARITY = 10;
export const BOON_XP_PCT = 0.20;
export const BOON_DMG_PCT = 0.15;
export const BOON_NODES = 3;
export const BOON_GOLD_V = 4;
export const MOB_XP_FRAC = 0.285;
export const DUNGEON_MOB_XP_MULT = 1.0;
export const ELITE_XP_MULT = 6;
export const RARE_XP_MULT = 8;
export const DUNGEON_BOSS_XP_MULT = 8;
export const XP_A = 20;
export const XP_B = 180;
export const XP_C = 200;
export const XP_DIFF_STEP = 0.05;
export const XP_DIFF_MAX = 1.25;
export const XP_DIFF_SOFT_FLOOR = -2;
export const XP_DIFF_FALL = 0.20;
export const XP_GREY_DIFF = -6;
export const XP_GREY_MOD = 0.10;
export const REST_RESTED_FRAC = 0.60;
export const RESTED_CAP_FRAC = 1.50;
export const RESTED_MULT = 2;
export const TALENT_FIRST_LEVEL = 10;
export const TALENT_LEVEL_STEP = 2;
export const TALENT_TIER_GATE = 4;
export const START_GOLD = 50;
export const START_RATIONS = 2;
export const HP_PER_STA = 10;
export const POWER_PER_PRIMARY = 1;
export const RATING_K = 4;
export const RATING_C = 20;
export const CRIT_BASE = 0.05;
export const CRIT_FROM_PRIMARY = 0.12;
export const CRIT_CAP = 0.50;
export const CRIT_MULT = 1.5;
export const DODGE_CAP = 0.75;
export const ARMOR_K = 40;
export const ARMOR_C = 100;
export const ARMOR_MIT_CAP = 0.75;
export const MANA_BASE = 50;
export const MANA_PER_LEVEL = 12;
export const MANA_PER_INT = 6;
export const MANA_REGEN_ROUND_PCT = 0.025;
export const ENERGY_MAX = 100;
export const ENERGY_REGEN = 25;
export const FOCUS_MAX = 100;
export const FOCUS_REGEN = 25;
export const CP_MAX = 5;
export const POST_FIGHT_REGEN_BASE = 0.10;
export const POST_FIGHT_REGEN_SPI = 0.12;
export const REGEN_SPI_K = 2;
export const REGEN_SPI_C = 10;
export const SPELL_BAR_SLOTS = 7;
export const ITEM_BAR_SLOTS = 3;
export const PET_DMG_BASE = 2;
export const PET_DMG_PER_LEVEL = 0.65;
export const PET_DMG_POWER = 0.375;
export const PET_REVIVE_PCT = 0.25;
export const MISS_BASE = 0.05;
export const MISS_PER_LEVEL = 0.02;
export const MISS_CAP = 0.35;
export const LVL_DMG_STEP = 0.04;
export const LVL_DMG_MIN = 0.70;
export const LVL_DMG_MAX = 1.30;
export const DMG_VARIANCE = 0.10;
export const ENEMY_CRIT = 0.05;
export const ENEMY_DODGE = 0.05;
export const CHILL_PCT = 0.20;
export const CURSE_PCT = 0.15;
export const STEALTH_MISS_BONUS = 0.50;
export const POTION_CD = 4;
/** rules 7.5 (M2b v8, D77): Packed Satchel's free potion restores this × its normal amount (it still costs no turn). */
export const FREE_POTION_MULT = 0.5;
export const FLEE_BASE = 0.60;
export const FLEE_PER_EXTRA_ENEMY = 0.05;
export const FIGHT_SOFT_ENRAGE_ROUND = 20;
export const FIGHT_SOFT_ENRAGE_STEP = 0.25;
export const ENEMY_HP_BASE = 20;
export const ENEMY_HP_PER_LEVEL = 12;
export const ENEMY_DMG_BASE = 4;
export const ENEMY_DMG_PER_LEVEL = 2.6;
export const ZONE_DANGER_FROM = 20;
/** rules 7.6 (M2b v8, D72: was 0.25; M2b v9, D80: 0.375 -> 0.45): zone danger × per 10 levels above ZONE_DANGER_FROM. */
export const ZONE_DANGER_STEP = 0.45;
export const DUNGEON_DANGER_FRAC = 0.5;
/** rules 7.6 (M2b v8, D72): × the damage of every template enemy of level <= EARLY_DMG_MAX_LEVEL (zone danger's early factor). */
export const EARLY_DMG_MULT = 0.80;
export const EARLY_DMG_MAX_LEVEL = 20;
/**
 * rules 7.6 (M3 v1, draft; changes-m3-v1.md row 1, D147): × the damage of every template enemy of level <= Z1_DMG_MAX_LEVEL
 * (zone 1), on top of EARLY_DMG_MULT, while GATES.z1Dmg is on.
 */
export const Z1_DMG_MULT = 1.25;
export const Z1_DMG_MAX_LEVEL = 10;
export const ENEMY_ARMOR_PER_LEVEL = 15;
export const DUNGEON_TRASH_HP_MULT = 1.2;
export const DUNGEON_TRASH_DMG_MULT = 1.1;
export const ELITE_HP_MULT = 2.8;
export const ELITE_DMG_MULT = 1.5;
export const RARE_HP_MULT = 4.5;
export const RARE_DMG_MULT = 1.6;
export const DUNGEON_BOSS_HP_MULT = 5.6;
export const DUNGEON_BOSS_DMG_MULT = 1.5;
export const AUTO_POTION_HP = 0.35;
export const AUTO_MANA_POTION = 0.20;
export const AUTO_TONIC_STACKS = 3;
export const AUTO_FOOD_HP = 0.50;
export const BUDGET_PER_ILVL = 0.6;
export const ILVL_MAX = 63;
export const MIN_HIT_DAMAGE = 1;
export const RARITY_ILVL_BONUS = { common: 0, uncommon: 0, rare: 1, epic: 3 };
export const AFFIX_SHARE = 0.25;
export const AFFIX_CRIT_PCT = 0.015;
export const AFFIX_EPIC_MULT = 1.4;
export const AFFIX_POWER_PER_PT = 1;
export const AFFIX_ARMOR_PER_PT = 10;
export const SPLIT2_MAIN = 0.60;
export const SPLIT3_MAIN = 0.45;
export const SPLIT3_SECOND = 0.35;
export const DROP_CLASS_BIAS = 0.70;
/**
 * rules 8.3 (D144, draft; blind tester pilot: zone 1 rewards offered Agility rings to a Mage and Intellect items to a
 * Rogue): the chance that a reward choice's primary stat is the class's, on the tables of REWARD_DROP_TABLES while
 * GATES.rewardPrimary is on (1: always; the primary draw is made all the same, so the stream does not move).
 */
export const REWARD_CLASS_BIAS = 1.0;
/** rules 8.3-8.4 (D144): the drop tables whose items are a "choose one" reward: quest, story, contract and bounty. */
export const REWARD_DROP_TABLES = ['quest', 'story', 'contract', 'bounty'];
export const WEAPON_DMG_BASE = 4;
export const WEAPON_DMG_PER_ILVL = 1.8;
export const ARMOR_PER_ILVL = 5;
export const MOB_ITEM_CHANCE = 0.15;
export const DUNGEON_ITEM_CHANCE = 0.25;
export const MOB_JUNK_CHANCE = 0.30;
export const EMBER_ELITE_DROP_CHANCE = 0.04;
export const UNIQUE_DROP_CHANCE = 0.15;
export const VALUE_BASE = 10;
export const VALUE_COEF = 3;
export const VALUE_EXP = 1.5;
export const MOB_COIN_V = 0.5;
export const JUNK_V = 0.6;
export const BUY_MULT = 4;
export const TRAIN_NEW_V = 2;
export const TRAIN_RANK_V = 0.5;
export const RESPEC_V = 10;
export const VENDOR_CONSUMABLES = 6;
export const VENDOR_GEAR_STOCK = 3;
export const EMBER_STOCK_CHANCE = 0.15;
export const EMBER_V = 30;
export const EMBER_MAX_CARRIED = 1;
export const HEAL_DRAUGHT_PCT = 0.35;
export const MANA_DRAUGHT_PCT = 0.35;
export const RATION_PCT = 0.40;
export const GREATER_HEAL_PCT = 0.375;
export const SPARK_BASE = 6;
export const SPARK_PER_LEVEL = 2.2;
export const ELIXIR_DMG_PCT = 0.10;
export const ELIXIR_NODES = 3;
export const PRICE_HEAL_V = 1.5;
export const PRICE_MANA_V = 1.5;
export const PRICE_RATION_V = 0.5;
export const PRICE_TONIC_V = 2;
export const PRICE_SPARK_V = 1;
export const PRICE_ELIXIR_V = 3;
export const PRICE_GHEAL_V = 2.5;
export const STACK_POTION = 5;
export const STACK_FOOD = 10;
export const STACK_ELIXIR = 3;
export const STACK_JUNK = 10;
export const BAG_SLOTS = 16;
export const RES_HP_PCT = 0.40;
export const RES_MANA_PCT = 0.40;
export const RES_META_CHARGES = 1;
export const BOSS_LEVEL = 62;
/** rules 10.1 (M2b v6, D64: 13900 -> 13066, × 0.94; M2b v8, D74: 13066 -> 12282, × 0.94). */
export const BOSS_HP = 12282;
/** rules 10.1 (M2b v6, D64; M2b v8, D74: 1.17 -> 1.30, ladder 1.32 / 1.34 by sim result): every damage the end-boss fight's enemies deal (Oruvath, the Shards, the Brand's ticks) × this, with (1 + asc). */
export const BOSS_DMG_MULT = 1.30;
export const BOSS_ARMOR = 1200;
export const BOSS_MELEE = 260;
export const BOSS_CRUSH = 380;
export const BOSS_CRUSH_EVERY = 6;
export const BOSS_LITANY_DMG = 850;
export const LITANY_FIRST = 3;
export const LITANY_EVERY = 5;
export const BRAND_EVERY = 4;
export const BRAND_DMG = 35;
export const BRAND_MAX = 10;
export const P2_AT = 0.70;
export const P3_AT = 0.40;
export const SHARD_HP = 1000;
export const SHARD_DMG = 110;
export const SHARD_COUNT = 2;
export const SHARD_EVERY = 8;
export const SHARD_MAX = 4;
export const LINK_DR = 0.60;
export const LINK_DR_PER_SHARD = 0.15;
export const SHARD_AOE_TAKEN = 1.00;
export const ECLIPSE_STEP = 0.05;
export const PULSE_DMG = 280;
export const PULSE_EVERY = 3;
export const BOSS_ENRAGE_ROUND = 57;
export const FINAL_DARK_DMG = 99999;
/** rules 11.1 (M2b v9, D81: was 1.5): Echoes per level gained (the in-run level line; GATES.legacy: LEGACY_PER_LEVEL). */
export const ECHO_PER_LEVEL = 1.0;
/**
 * The run's lines (rules 11.1; legacy.md 4.1, 10, D154: the Echo lines renamed LEGACY_*, same values). The ECHO_* names
 * stay as aliases of the same values for rules.md 13, which keeps them until it is rewritten after the owner's steer
 * (legacy.md header), and for the clients that read them.
 */
export const LEGACY_PER_ZONE = 7.5;
export const LEGACY_PER_DUNGEON = 8;
export const LEGACY_PER_ELITE = 3;
export const LEGACY_PER_RARE = 6;
export const LEGACY_PER_QUEST = 1;
export const LEGACY_BOSS_REACHED = 20;
export const LEGACY_BOSS_PHASE = 12;
export const LEGACY_BOSS_KILL = 120;
export const LEGACY_SPEED_BONUS = 40;
export const LEGACY_FIRST_KILL_CLASS = 100;
export const LEGACY_OATH_BONUS = 0.25;
export const ECHO_PER_ZONE = LEGACY_PER_ZONE;
export const ECHO_PER_DUNGEON = LEGACY_PER_DUNGEON;
export const ECHO_PER_ELITE = LEGACY_PER_ELITE;
export const ECHO_PER_RARE = LEGACY_PER_RARE;
export const ECHO_PER_QUEST = LEGACY_PER_QUEST;
export const ECHO_BOSS_REACHED = LEGACY_BOSS_REACHED;
export const ECHO_BOSS_PHASE = LEGACY_BOSS_PHASE;
export const ECHO_BOSS_KILL = LEGACY_BOSS_KILL;
export const ECHO_SPEED_BONUS = LEGACY_SPEED_BONUS;
export const ECHO_FIRST_KILL_CLASS = LEGACY_FIRST_KILL_CLASS;
export const OATH_ECHO_BONUS = LEGACY_OATH_BONUS;
export const OATH_HASTE_TIME = 20;
export const OATH_THRIFT_MULT = 1.5;
export const UNIQUE_PROC_CHANCE = 0.15;
export const UNIQUE_PROC_BASE = 5;
export const UNIQUE_PROC_PER_LEVEL = 2;
export const UNIQUE_HEAL_ON_KILL = 0.08;
export const UNIQUE_ELITE_DMG = 0.08;
export const UNIQUE_POTION_PCT = 0.25;
export const UNIQUE_WARD_PCT = 0.08;
export const PACE_CREATE_S = 40;
export const PACE_DECIDE_S = 5;
export const PACE_TRAVEL_NODE_S = 3.5;
export const PACE_ZONE_TRAVEL_S = 8;
export const PACE_QUEST_TEXT_S = 5;
export const PACE_FIGHT_OVERHEAD_S = 3;
/** rules 3 (combat v2: 1.5 -> 2.1, the animation +40 %). */
export const PACE_ROUND_ANIM_S = 2.1;
export const PACE_ROUND_DECIDE_S = 1.0;
/** rules 3: manual round = UI animation budget + decision time. */
export const PACE_MANUAL_ROUND_S = PACE_ROUND_ANIM_S + PACE_ROUND_DECIDE_S;
/** rules 3 (combat v2: 0.8 -> 1.1). */
export const PACE_AUTO_ROUND_S = 1.1;
/** rules 3 (combat v2): reading the tracks and choosing the engage, manual profile, every fight with an engage round. */
export const PACE_ENGAGE_S = 6;
export const PACE_LOOT_S = 3;
export const PACE_LEVELUP_S = 2;
export const PACE_TALENT_S = 6;
export const PACE_REST_S = 5;
export const PACE_SHRINE_S = 6;
export const PACE_TREASURE_S = 4;
export const PACE_VENDOR_S = 20;
export const PACE_VENDOR_TX_S = 3;
export const PACE_TRAINER_S = 6;
export const PACE_TRAINER_TX_S = 2;
export const PACE_BOSS_INTRO_S = 20;
// Combat v2 (rules 7, marked "(combat v2)"; docs/specs/combat-v2.md 15).
/** rules 7.11: entries of an enemy's intent track (now + 2). */
export const INTENT_TRACK_LEN = 3;
/** rules 7.12: enemy turns with a scripted opening action. */
export const OPENING_TURNS = 3;
/** rules 7.12: enemy turn of the signature ability (elite, rare, dungeon boss). */
export const SIGNATURE_TURN = 2;
/** rules 7.12: enemy turn of a dungeon boss's second template ability (combat v2.1: was 5). */
export const SIGNATURE_TURN_2 = 4;
/** rules 7.12: × the pct of a heavy damaging action on a scripted turn (tuning lever; combat v2.1, D55: was 1.0; D60: damage only). */
export const HEAVY_SCRIPT_MULT = 1.5;
/** rules 7.12: × the pct of a cast damaging action on a scripted turn (tuning lever; combat v2.1, D55: was 1.0; D60: damage only). */
export const CAST_SCRIPT_MULT = 1.5;
/** rules 7.6, 7.11: Mend needs an ally below this fraction of max HP (ARCHETYPE.mender Mend `below`). */
export const MEND_BELOW = 0.70;
/** rules 7.12: enemies a skulker's Signal brings. */
export const SIGNAL_ADDS = 1;
/** rules 7.12: Bolster shield, fraction of the ally's max HP. */
export const BOLSTER_PCT = 0.20;
/** rules 7.12: Bolster cooldown in turns. */
export const BOLSTER_CD = 4;
/** rules 7.12: a beast's damage per turn it has acted (Bloodlust). */
export const BLOODLUST_STEP = 0.10;
/** rules 7.12: Bloodlust cap. */
export const BLOODLUST_MAX = 0.50;
/** rules 7.13: OFF_BALANCE, damage taken from the player and pet (combat v2.1, D55: was 0.30). */
export const OFFBAL_TAKEN = 0.50;
/** rules 7.13, 10: OFF_BALANCE on the end boss, damage taken (combat v2.1, D55: was 0.15; its crit and dodge effects stay). */
export const OFFBAL_BOSS_TAKEN = 0;
/** rules 7.13: OFF_BALANCE, the player's crit chance against it. */
export const OFFBAL_CRIT = 0.20;
/** rules 7.13: OFF_BALANCE status duration (one player action). */
export const OFFBAL_DURATION = 2;
/** rules 7.6, 7.10: enemy damage × this for every template enemy (the price of the engage round; not the end boss). */
export const ENGAGE_DMG_COMP = 1.15;
/** rules 7.10: Ambush = Gutting Jab × this before Shadowstep Strike is learned. */
export const AMBUSH_MULT = 1.5;
/** rules 7.10: Sap, enemy turns SAPPED (M2b v6, D65: was 3). */
export const SAP_TURNS = 4;
/** rules 7.10: Premeditate, combo points (combat v2.1, D57: was 3). */
export const PREMED_CP = 5;
/** rules 7.10: Binding Glyph, enemy turns FROZEN. */
export const GLYPH_TURNS = 2;
/** rules 7.10: Gathered Power, damaging spells that cost 0 mana (combat v2.1, D57: was 2). */
export const GATHER_SPELLS = 3;
/** rules 7.10: Gathered Power, crit chance on those spells (combat v2.1, D57: was 0.50; gathered spells always crit). */
export const GATHER_CRIT = 1.0;
/** rules 7.10: Opening Shot = Keen Shot × this. */
export const OPENING_SHOT_MULT = 1.5;
/** rules 7.10: Opening Shot, MARKED status duration in rounds. */
export const OPENING_MARK_ROUNDS = 4;
/** rules 7.10: Lay Trap, STUN rounds when it springs. */
export const TRAP_STUN = 1;
/** rules 7.10: Send the Pet, enemy turns of pet TAUNT. */
export const PET_LEAD_TURNS = 2;
/** rules 7.10: Send the Pet, damage the pet takes less during them. */
export const PET_LEAD_DR = 0.30;
/** rules 7.9 rule E: enemy turns autoplay reads when it picks the control target. */
export const ENGAGE_AUTO_LOOK = 2;
// Combat v2.1 (rules 7.2, 7.4, 7.12, marked "(combat v2.1)"; docs/specs/combat-v2.md 16, D56).
/** rules 7.12: damage dealt per EMPOWERED stack (a wind-up landed; 7.2 step 2). */
export const EMPOWER_DMG = 0.15;
/** rules 7.12: damage dealt less per STAGGERED stack (a wind-up answered; 7.2 step 2). */
export const STAGGER_DMG = 0.30;
// M2b v13 (rules 7.4, 7.5, 7.9, 7.12, marked "(M2b v13)"; docs/specs/changes-m2b-v13.md, D105-D109).
/**
 * rules 7.12 (D105): × the pct of a Deathblow, the SIGNATURE_TURN wind-up of an elite, rare or dungeon boss, when it
 * deals damage (hit, rend, cleave), on top of HEAVY_SCRIPT_MULT / CAST_SCRIPT_MULT (so × 3.0 of the ability's pct).
 */
export const DEATHBLOW_MULT = 2.0;
/** rules 7.4, 7.12 (D106): EMPOWERED value a landed Deathblow adds (other wind-ups add EMPOWER_DMG). */
export const DEATHBLOW_EMPOWER = 1.0;
/** rules 7.4, 7.5 (D107): share of the healing the player receives that MAIMED removes (rest of the fight). */
export const MAIM_HEAL = 0.5;
/** rules 2.3 (D109, M2b v13 row 5; on by default since M2b v14, D113): × HP of a zone-1 rare elite while GATES.rareHpMultZ1 is on (off: RARE_HP_MULT). */
export const RARE_HP_MULT_Z1 = 3.0;
/**
 * Rule switches, on by default unless marked off; kept so the sim can play an arm with or without a rule (it sets them in
 * every process before a run, as RICOCHET_BOUNCE_FRAC_GATED; a scratch copy changes them here).
 * M2b v13 rows 5-6 (D109), on since M2b v14 row 4 (D113, the sim's decision rules of the v13 measure):
 * rareHpMultZ1 (row 5): a zone-1 rare is made with RARE_HP_MULT_Z1 instead of RARE_HP_MULT (rules 2.3, combat.js makeEnemy).
 * firstMeetWindup (row 6, FIRST_MEET_WINDUP): the first-meeting wind-up of a new normal enemy type in a quest fight
 * (rules 7.12). The engine reads them when it makes an enemy and when a fight starts.
 * M2b v14 row 1 (D111, changes-m2b-v14.md "What the sim must run"): sapHold (row 1 (a)): autoplay rule H, wait while every
 * living enemy is SAPPED and Sap will cancel a wind-up (rules 7.9, autoplay.js); passStealth (row 1 (b)): a PASS keeps
 * STEALTH while every living enemy is SAPPED (rules 7.4, spells.js playerAction).
 * M2b v15 (D124, changes-m2b-v15.md "What the sim must run"): swiftRoad (row 2): the Swift passage of a Road
 * (ROAD_SWIFT_TOLLS, rules 1.9.7; nodes.js takeRoad, expedition.js swiftView). **Off** since D126 (report 2026-11-12c:
 * the planner's win falls 3.2 pp on PALL and P0 is under 20 % with it on); the rule and the switch stay.
 * Mawgrim's HP arm (row 4) applied by D126: z2_mawgrim hpMult 0.95 in content; its switch and the gated-template
 * mechanism are removed.
 * D128 (owner playtest 2026-11-12 20:19, a lean start camp): campReroll: REROLL_BOARD at the start camp (expedition.md
 * 2.2). **Off**: no reroll on the first screen; the rule stays for a later meta unlock.
 * D132 (report 2026-11-12d: zone 4-6 contracts left the board): boardAcrossRun: the camp's offers are drawn one from each
 * band of CONTRACT_BOARD_BANDS (zones 1-2, 3-4, 5-6; expedition.md 2.2). **On**; off plays the D128 board (zones 1, 2, 3).
 * D133 (report 2026-11-13: the planner's camp, the Ember in every run, wins +11.5 pp over autoplay's on the same seeds):
 * autoEmberFirst: autoplay's start camp buys the Ember of Return first, then its contracts, then Field Draughts if the
 * Reserve holds (engine-api.md 13.4, expedition.md 10.2). **On**; off plays the order before D133 (Field Draughts, then the contracts).
 * D144 (blind tester pilot, draft): rewardPrimary: a reward choice (REWARD_DROP_TABLES) carries the class's primary stat at
 * REWARD_CLASS_BIAS instead of DROP_CLASS_BIAS (rules 8.3). **On**; off plays the rewards before D144.
 * D146 (report balance-2026-11-13c, option a6: the zone 2 entry cliff): zone2InnerCap: on the expedition map, zone 2's
 * rings 1..QUEST_CAP_Z2_RINGS keep zone 1's quest cap QUEST_MAX_SIZE_Z1 (rules 1.9.3, 2.1). **On**; off plays zone 2 as
 * before D146 (three-enemy quests from its ring 1).
 * D147 (changes-m3-v1.md row 1, draft: zone 1 asks for care): z1Dmg: template enemies of level <= Z1_DMG_MAX_LEVEL deal
 * × Z1_DMG_MULT on top of the early factor (rules 7.6, both maps). **On**; off plays every enemy as before D147.
 * D152 (changes-m3-v2.md, D151; each **on**, off plays the rule before D151):
 * - firstRunLean (1.2-1.3): a profile's first run with the start camp (profile.runs 0) has no contracts, Reserve, hub
 *   offers or vision perks, PREP_POINTS_FIRST points and, in zone 1, no Homeward Bell; the second run's board is
 *   CONTRACT_BOARD_FIRST_BANDS, later boards CONTRACT_BOARD_SIZE. Off: the D150 first-run board (one zone 1 offer).
 * - gorrakBounty (1.4): on such a first run, Gorrak's victory in the guided zone pays the guided Cull's reward (needs
 *   firstRunLean: the bounty stands in for the Cull that the lean first run removes).
 * - guidedHold (2.1-2.2): Gorrak's node opens after ONB_ELITE_FIGHTS fights of any kind (or when no Quest or Grind node
 *   outside the Dimming is left), and the corridor (hub, Gorrak, the Road nearest him and the paths) is held from the
 *   Dimming until his fight or the guide ends. Off: the D143 gate after ONB_GATE_SCRIPTS scripted fights, no corridor.
 * - steadyDim (3.2-3.3): the Dimming's fixed order with at most DIM_MAX_PER_TOLL nodes a toll, the front's pace
 *   DIM_FRONT_TIME (off: DIM_FRONT_TIME_NOCAP), the depth of a Dimmed encounter by its time in the dark, the panel data.
 * - rescueDim (3.4): a guided rescue's tolls do not move the Dimming, and it falls back to at most DIM_RESCUE_MAX_SHARE
 *   of the zone Dimmed.
 * D153 (changes-m3-v3.md; each **on**, off plays D152):
 * - gorrakLevel (2): in the guided zone Gorrak plays at clamp(L + ELITE_LEVEL_OFFSET, ONB_ELITE_LEVEL_MIN,
 *   ONB_ELITE_LEVEL_MAX); off: clamp(L, ONB_ELITE_LEVEL_MIN, ONB_ELITE_LEVEL_MAX_V2).
 * - bountyRoad (3): Gorrak's bounty pays its gold and item choice on his victory and its XP on arrival at zone 2's hub,
 *   once, on a guided lean first run, whatever his fight's outcome (needs gorrakBounty); off: all of it on his victory.
 * D154-D155 (docs/specs/legacy.md, draft; phase 1, engine side): legacy. **Off** until the phase 1 measures pass. On, a run
 * created by newRun is a Legacy run (state.legacy, read from then on): the profile is version 3 (Legacy points, one hero
 * per class; migrateProfile turns a version 1 profile's Echoes into Legacy points), the run plays the class's hero (level
 * 1-25 and hero XP kept across runs; the engine's level is the power level POWER_OF_LEVEL[H]), starts with the Wayfarer's
 * kit, every spell trained and START_GOLD_V × V gold, sets each zone at arrival from the hero's level (ZONE_TIER, the
 * *_HERO ring, dungeon and contract offsets, ZONE_TIER_DMG, CL_MAX, ILVL_MAX_HERO), the Camp at CAMP_TIER and Oruvath at
 * BOSS_TIER with his HP factor (legacy.js oruvathScale), and pays LEGACY_PER_LEVEL a hero level gained. Off, every run
 * and profile is as before D154.
 * D156 (legacy.md 2.4.1, draft): oruvathLegacy. **Off** until the owner or Lead switches it on with legacy. On: in a Legacy
 * run Oruvath's fight follows 2.4.1 (BOSS_HP_LEVEL, dmgScale0 × bossDmgLevel, the Shards' HP ramp, Final Dark by hero
 * level; legacy.js oruvathScale); autoplay casts Living Flame and Barbed Arrow on a boss at any HP and never on a Dimming
 * Shard (autoplay.js), and the class numbers ORUVATH_SPELL / ORUVATH_TALENT apply (the SPELL fields read the switches at
 * each use). D158: all of it in Legacy runs only: with GATES.legacy off (every run a level-60 run) the switch changes
 * nothing; the boss rules read the run's mark (state.legacy) as well.
 * D159 (legacy.md 4.7 Economy v2, draft): economyV2. **Off** until the owner or Lead switches it on with legacy (the UI's
 * ?legacy=1 set turns it on with the other two). On, in a Legacy run only (state.legacy; a level-60 run never reads it,
 * D158): camp points kept pay no Legacy points (LEGACY_PER_PREP_POINT_HERO) and a zone left pays LEGACY_PER_ZONE_HERO
 * (E1); every XP award is counted against the level of the place it is earned (legacy.js xpRef; XP_ZONE_STEP, no xpCurve
 * ratio, no diffMod; contracts at CONTRACT_CL_OFFSET_HERO) (E2); zones 1-2 trail the hero by ZONE_LAG (E3, D180); HERO_XP_ECON2
 * (E4); a version 3 profile is sold the hall of 4.2 at the E5 prices (META_HERO) and a Legacy run reads its effects (E5).
 * R2-6 (blind demo round 2, draft): eliteSpread. **Off** by default (the level-60 runs and every golden hash stay as they were); the
 * UI's ?legacy=1 set and DEMO_GATES turn it on. On, no elite template stands on two Elite places of one expedition zone while
 * its pool holds another (expedition.js spreadElites: a repeat takes the pool's next template, no draw is made).
 * R5-2 A and D (docs/handoffs/design-2026-12-02-r5.md 2 and 5, D188, draft): dangerDemo. **Off** by default (the full game
 * and every golden hash stay as they were); DEMO_GATES turns it on. On, in a demo run only (state.demo; legacy.js
 * dangerDemo): DEATHBLOW_FLOOR, the Deathblow's return (DEATHBLOW_REPEAT_TURNS from DEATHBLOW_REPEAT_HERO), Muzzle Shot
 * at hero 3 (DEMO_SPELL), no rare elite near zone 1's hub for a hero at level 1-2 (DEMO_RARE_MIN_STEPS), a Deathblow only
 * for a damaging signature, and the templates' `demoAbilities` (Old Marrow's Lament of Straw). R5-2b item 0 (D193): STAGGER_CAP.
 * R5-2b C (design-2026-12-02-r5.md 4, D188, draft): finaleDemo. **Off** by default; DEMO_GATES turns it on. On, in a demo run
 * only (legacy.js finaleDemo): after DEMO_FINALE_OPEN_WINS fights won in zone DEMO_LAST_ZONE every way out (a Road, the
 * Bell) starts the finale fight first (the zone's content `finale`, FINALE_*); its win ends the demo (nodes.js).
 * R5-2b B (design 3, D188, draft): hallDemo. **Off** by default; DEMO_GATES turns it on. On, the demo hall is DEMO_HALL
 * (Stillchime, Finer Training and Style Token, META_DEMO, in place of Vigor I, Edge I and Deeper Pockets; off: DEMO_HALL_R4)
 * and a demo run plays what the profile owns of them (HUSHBELL_*, LESSON_*, BEARING_*; legacy.js hallDemo). The full game's
 * hall (META_HERO) never lists them.
 * R6-6 (docs/handoffs/design-2026-12-03-r6.md 6, D201, draft): bagsDemo. **Off** by default; DEMO_GATES turns it on. On, in a
 * demo run only (legacy.js bagsDemo): the vendor's SELL_SPARE also sells old gear (items.js oldGear: a bag piece the upgrade
 * arrow does not mark, never worn), and a chosen reward always reaches the bags (nodes.js makeRoom: junk sold, else the
 * lowest-scoring old piece, else the reward is taken as gold); it never goes to the loot window.
 * R6-4 (design 4.2, draft): firstCampDemo. **Off** by default; DEMO_GATES turns it on. On, a demo profile's lean first run
 * skips the start camp: the camp's defaults are bought for the player and the run sets out to zone 1's hub (nodes.js startRun).
 * R6-2 (docs/handoffs/design-2026-12-03-r6.md 2, D201, draft): rotationDemo. **Off** by default; DEMO_GATES turns it on. On,
 * in a demo run only (legacy.js rotationDemo): Ember Bolt and Keen Shot have a cooldown (EMBER_CD_DEMO, KEEN_CD_DEMO;
 * DEMO_SPELL), every Mage has Thawfire at THAW_BASE (LESSON_MAGE_THAW with Finer Training), and autoplay's Mage plays
 * Frost Lance, then Ember Bolt on the Chilled target (autoplay.js; ROTATION_BAR_ORDER).
 * R6-3 (design-2026-12-03-r6.md 3.2, D201, draft): finaleLevelDemo. **Off** by default; DEMO_GATES turns it on. On, with
 * finaleDemo, a hero at FINALE_LEVEL_FROM_HERO or more meets Gulmar at his power level and the Mudlings FINALE_ADD_LAG below it
 * (nodes.js finaleLevels); below it R5-2c's rule (at most the hero's power level, at the dungeon's levels).
 * R7-4 (docs/handoffs/design-2026-12-12-r7.md 2, D209, draft): fightsDemo. **Off** by default; DEMO_GATES turns it on. On, in a
 * demo run only: the next spells at hero 2 (DEMO_SPELL_FIGHTS) and the lead enemy of an ordinary fight (LEAD_*; combat.js). (A
 * level-up's new spell placed in autoplay's bar order, design 2.4, is R7-2 Q1, D208: every demo run, progress.js.)
 * R7-5 (design 3, D209, draft): lootDemo. **Off** by default; DEMO_GATES turns it on. On, in a demo run only: a reward choice
 * rolls at the hero's level, each item in a different slot (nodes.js genChoices; items.js rewardSlots).
 * R7-8 (design 6, D209, draft): dimCostDemo. **Off** by default; DEMO_GATES turns it on. On, in a demo run only: a step onto
 * a Dimmed place costs DIM_STEP_HP of maximum health (never below 1), no Rest there, and the places the Dimming takes are named.
 */
export const GATES = { rareHpMultZ1: true, firstMeetWindup: true, sapHold: true, passStealth: true, swiftRoad: false, campReroll: false, boardAcrossRun: true, autoEmberFirst: true, rewardPrimary: true, zone2InnerCap: true, z1Dmg: true, firstRunLean: true, gorrakBounty: true, guidedHold: true, steadyDim: true, rescueDim: true, gorrakLevel: true, bountyRoad: true, legacy: false, oruvathLegacy: false, economyV2: false, eliteSpread: false, demo: false, dangerDemo: false, finaleDemo: false, hallDemo: false, bagsDemo: false, firstCampDemo: false, rotationDemo: false, finaleLevelDemo: false, fightsDemo: false, lootDemo: false, dimCostDemo: false };
// ---------------- The demo build (docs/specs/demo.md 1-4, 10; D170-D171, draft for the owner) ----------------
/**
 * demo.md 2.2: the switches R.applyDemo() sets (src/rules.js): every switch at its main default, plus legacy, oruvathLegacy
 * (the Legacy class numbers, the D169 Hunter package included: it reads the same two switches), economyV2 and demo. With
 * GATES.demo on, a run made then is a demo run (state.demo): leaving zone DEMO_LAST_ZONE ends it (outcome 'demo'), its
 * hero stops at HERO_MAX_DEMO, the hall sells DEMO_HALL at rank DEMO_HALL_MAX_RANK and the board draws from
 * CONTRACT_BOARD_BANDS_DEMO. Off (the default), nothing of it is read. R5-2 (D188, draft): plus dangerDemo, the danger and
 * Deathblow naming rules of the R5-2 design (A1-A4, D1), demo runs only; R5-2b (D188, draft): plus finaleDemo (the zone 2
 * finale, part C) and hallDemo (the demo hall that changes play, part B).
 */
export const DEMO_GATES = Object.freeze({ ...GATES, legacy: true, oruvathLegacy: true, economyV2: true, eliteSpread: true, demo: true, dangerDemo: true, finaleDemo: true, hallDemo: true, bagsDemo: true, firstCampDemo: true, rotationDemo: true, finaleLevelDemo: true, fightsDemo: true, lootDemo: true, dimCostDemo: true });
/** demo.md 1.2: leaving this zone (a Road or the Bell) ends a demo run (event demoEnd, outcome 'demo'); zone 3 is never made. */
export const DEMO_LAST_ZONE = 2;
/** demo.md 3.1 [inference; DM1]: the hero level cap in a demo run (in place of HERO_MAX_LEVEL). */
export const HERO_MAX_DEMO = 7;
/**
 * demo.md 3.2 (R5-2b B0, design 3 and 12, D188, draft): the hall entries sold in the demo with GATES.hallDemo (META_HERO and
 * META_DEMO ids), in the planner's buying order: Packed Satchel, Stillchime, Finer Training, Style Token, Quartermaster I,
 * Cartographer, Quick Study I (470 points). meta.js demoHall() gives the list a page sells now.
 */
export const DEMO_HALL = Object.freeze(['satchel', 'hushbell', 'lesson', 'bearing', 'quartermaster', 'cartographer', 'quick_study']);
/** demo.md 3.2: the demo hall before R5-2b B (hall v3d prices, 450 points), sold while GATES.hallDemo is off. */
export const DEMO_HALL_R4 = Object.freeze(['satchel', 'vigor', 'edge', 'quick_study', 'pockets', 'cartographer', 'quartermaster']);
/** demo.md 3.2: the highest rank of each DEMO_HALL entry sold in the demo. */
export const DEMO_HALL_MAX_RANK = 1;
/**
 * demo.md 4.3 (R5-1 item 4, draft; blind round 5 newcomer: a Mage offered a cutlass and a shield): the chance that a demo
 * run's generated gear (drops, rewards, chests, vendor stock) carries the class's main stat, in place of DROP_CLASS_BIAS and
 * REWARD_CLASS_BIAS. The primary draw is still made, so no later draw moves.
 */
export const DEMO_CLASS_BIAS = 1;
/** demo.md 4.3: the zone band of each board slot in a demo run from the third run (in place of CONTRACT_BOARD_BANDS). */
export const CONTRACT_BOARD_BANDS_DEMO = [[1, 1], [1, 2], [2, 2]];
/**
 * demo.md 4.3 (R4-2 item 5, draft; blind demo round 4 newcomer s0289-s0305): the kind of the one offer on a demo profile's
 * small board (its second run, CONTRACT_BOARD_FIRST_BANDS): a Cull (quest and Grind places), not a Bounty (a rare elite with
 * a Deathblow) or a Delve (the dungeon boss). The kind draw is still made.
 */
export const DEMO_FIRST_CONTRACT = 'cull';
/** demo.md 2.4: the storage keys of the demo build (tbwcr.* keys of the full game read as tbwcr.demo.*; src/ui/store.js). */
export const DEMO_STORAGE_PREFIX = 'tbwcr.demo.';
/** demo.md 1.4: words of the demo block on the demo-end screen, at most. */
export const DEMO_END_MAX_WORDS = 80;
/**
 * demo.md 1.2a (R2-1, draft; report demo-carryover-2026-11-26): fights won in zone DEMO_LAST_ZONE (any kind, a Dimmed
 * encounter included) that a demo run needs before leaving the zone ends it as the demo's end (outcome 'demo'); with
 * fewer, leaving ends it early (outcome 'left': no zone line for the zone, no demo-end screen, the welcome waits).
 */
export const DEMO_END_WINS = 3;
/**
 * demo.md 1.2b (R3-1, draft; BACKLOG 'Demo blind round 3'): in a demo run the first-run welcome (LEGACY_WELCOME, 60) is paid
 * in these parts, one by each of the profile's first runs that is not left early (outcome 'left' pays none and the part
 * waits), so the second run does not pay less than half of the first. The parts sum to LEGACY_WELCOME. Profile key
 * `welcomeParts` (parts paid); `welcome` turns true with the last part. The full game pays LEGACY_WELCOME once, as before.
 */
export const DEMO_WELCOME_PARTS = [30, 20, 10];
/** demo.md 3.1 [inference]: hero XP of a later demo run, planner (a sim reference, not read by the engine). */
export const DEMO_RUN_XP = 2000;
/** demo.md 5.1 A2 and A5: random-action runs per class of the cut fuzz; seeds of the board check. */
export const DEMO_FUZZ_RUNS = 200;
export const DEMO_BOARD_SEEDS = 200;
// Expedition map (rules 1.9, marked "(expedition)"; docs/specs/expedition.md 4-7, 9.5, 13). Used only by a run created
// with mapMode 'expedition'; a run on today's map (mapMode 'rows', the default) never reads them.
/** rules 1.9.2: nodes per ring (ring 0 = the hub). */
export const RING_NODES = [1, 6, 12, 12];
/** rules 1.9.3: content level of a ring above the zone's band minimum. */
export const RING_CL_BASE = [0, 1, 4, 7];
/** rules 1.9.3: a node adds u, uniform in 0..RING_CL_SPREAD-1. */
export const RING_CL_SPREAD = 3;
/** rules 1.9.2: chance that two ring 1 / ring 2 / ring 3 neighbours are linked. */
export const EDGE_KEEP_R1 = 0.80;
export const EDGE_KEEP_R2 = 0.70;
export const EDGE_KEEP_R3 = 0.65;
/** rules 1.9.2: chance of a ring 3 node's second (diagonal) link to ring 2. */
export const EDGE_DIAG_R23 = 0.35;
/** rules 1.9.2: regions (wedges) per zone. */
export const REGION_COUNT = 4;
/** rules 1.9.3: share of encounter templates drawn from the region's families. */
export const REGION_FAMILY_SHARE = 0.70;
/** rules 1.9.4: tolls of a step to a resolved node, the hub, a Dimmed node, or through an unresolved node. */
export const TIME_WALK = 1;
/** rules 1.9.2, 1.9.7: Roads on the rim. */
export const ROAD_COUNT = 3;
/** rules 1.9.5: full vision radius in hops (fresh profile). */
export const VISION_RADIUS = 1;
/** rules 1.9.5: full vision radius cap. */
export const VISION_RADIUS_MAX = 2;
/** rules 1.9.5: Local Guide, full vision radius bonus. */
export const GUIDE_RADIUS_BONUS = 1;
/** rules 1.9.5: Pathfinder, node types (only) within this many hops. */
export const PATHFINDER_RADIUS = 2;
/** rules 1.9.6: zone tolls before the Dimming starts. */
export const DIM_GRACE = 6;
/**
 * rules 1.9.6 (M2b v7, D70: replaces DIM_HOURS_PER_HOP 2.5): the Dimming's front advances DIM_FRONT_HOPS hops every
 * DIM_FRONT_TIME zone tolls, the earliest pace a node can dim at (D152, changes-m3-v2.md 3.2: 4, was 5, so the capped
 * Dimming keeps the clock's length; also the depth step of 3.3). DIM_FRONT_TIME_NOCAP: the pace while GATES.steadyDim is
 * off (the front before D151, no cap).
 */
export const DIM_FRONT_HOPS = 2;
export const DIM_FRONT_TIME = 4;
export const DIM_FRONT_TIME_NOCAP = 5;
/**
 * rules 1.9.6 (D152, changes-m3-v2.md 3.2; GATES.steadyDim): nodes that dim in one toll, at most (the corridor's release
 * can add one, 2.2). The Dimming takes the zone's nodes in a fixed order (hops from the Shardfall, angle from it, id).
 */
export const DIM_MAX_PER_TOLL = 2;
/**
 * rules 1.9.6 (D152, changes-m3-v2.md 3.4; GATES.rescueDim): share of the zone's nodes Dimmed, at most, after a guided
 * rescue (the Dimming falls back toll by toll to floor(share × nodes): 15 of 31).
 */
export const DIM_RESCUE_MAX_SHARE = 0.5;
/** rules 1.9.6: enemies in a Dimmed encounter. */
export const DIM_PACK_SIZE = 2;
/** rules 1.9.6: levels per hop of depth in the Dimming. */
export const DIM_LEVEL_PER_DEPTH = 2;
/** rules 1.9.6: Shardspawn HP and damage multipliers. */
export const DIM_HP_MULT = 1.2;
export const DIM_DMG_MULT = 1.3;
/** rules 1.9.6: Shardspawn kill XP × this. */
export const DIM_XP_MULT = 0.25;
/** rules 1.9.6 (M2b v11, D94: 1 -> 2; the arm is 1 with DIM_DMG_MULT 1.6): tolls of a Dimmed encounter. */
export const TIME_DIM_FIGHT = 2;
/**
 * rules 1.9.6 (M2b v12, D101; expedition.md 6.3, 13): tolls of a Dimmed encounter that a MOVE (a walk) farther from the
 * Shardfall started (the settle step after that MOVE); every other Dimmed encounter costs TIME_DIM_FIGHT.
 * (M2b v12, D100: DUNGEON_DIM_HOLD removed; the Dungeon dims by its hops as every node.)
 */
export const TIME_DIM_ESCAPE = 1;
/** rules 1.9.7: Homeward Bell charges at the start of a run, and the most a run can hold. */
export const BELL_START_CHARGES = 1;
export const BELL_MAX_CHARGES = 2;
/** rules 1.9.7: tolls of the Bell's channel. */
export const BELL_CHANNEL_TIME = 2;
/** rules 1.9.8, 3: seconds of the Bell's channel on screen (instead of PACE_ZONE_TRAVEL_S). */
export const PACE_BELL_S = 6;
/**
 * Swift passage (rules 1.9.7, expedition.md 7.1; M2b v15 row 2, D124; played only while GATES.swiftRoad, off since D126): a TAKE_ROAD at zone time
 * <= ROAD_SWIFT_TOLLS (tolls since arrival at the zone's hub, checked before TIME_TRAVEL) grants
 * round(ROAD_SWIFT_XP_FRAC × xpToNext(L)) XP. Not by the Homeward Bell.
 */
export const ROAD_SWIFT_TOLLS = 15;
export const ROAD_SWIFT_XP_FRAC = 0.75;
/** rules 1.9.8 (expedition.md 9.5; M2b v10, D86: 1.6 -> 1.4): XP of kills, quest turn-ins, grind waves, dungeon clears and contracts × this. */
export const XP_WEIGHT_MULT = 1.4;
/** rules 1.9.8 (expedition.md 9.5): grind waves, dungeon trash fights and node tolls in an expedition run. */
export const EXPED_GRIND_MAX_WAVES = 1;
export const EXPED_DUNGEON_TRASH_FIGHTS = 2;
export const EXPED_TIME_QUEST = 3;
export const EXPED_TIME_ELITE = 3;
export const EXPED_TIME_GRIND_WAVE = 2;
export const EXPED_TIME_DUNGEON = 5; // M2b v10 (D84): 6 -> 5, the rows map's TIME_DUNGEON
/**
 * rules 1.9.8, 8.4 (M2b v11, D91; expedition.md 9.5, 13): × the item and junk chance of a normal or dungeon-trash kill in an
 * expedition run (× GRIND_DROP_MULT as well on a Grind node or a Camp wave; a chance is capped at 1). Not elites, rares,
 * dungeon bosses, treasure or rewards; Dimmed encounters drop nothing. M2b v12 (D100): 1.6 -> 1.9 (v11's cell 10).
 */
export const EXPED_DROP_MULT = 1.9;
/** rules 1.9.8, 8.4 (M2b v11, D92): rolls on "Dungeon boss" at a dungeon clear in an expedition run (rows: DUNGEON_BOSS_DROPS). */
export const EXPED_DUNGEON_BOSS_DROPS = 3;
// Start camp and contracts (docs/specs/expedition.md 2, 3 and 13, task M2b 2b.5; "(prep)" in engine-api.md). Used only by
// an expedition run (mapMode 'expedition'): the PREP phase after START_RUN, the contract board, supplies and vision perks,
// contracts with their sites and rewards, the hub contract, Reserve.
/** expedition.md 2.1: preparation points of a fresh profile, and per Quartermaster rank (meta). */
export const PREP_POINTS = 10;
export const PREP_POINTS_PER_QM = 2;
/**
 * expedition.md 2.1 (D152, changes-m3-v2.md 1.3; GATES.firstRunLean): preparation points of a profile's first run (=
 * PRICE_PREP_DRAUGHTS + PRICE_PREP_EMBER: both supplies spend every point). Points left pay PREP_ECHO_PER_POINT Echoes.
 */
export const PREP_POINTS_FIRST = 5;
/** expedition.md 8.2, 13 (meta, M2b v11 build): costs of the expedition catalogue entries Cartographer, Old Hand and Quartermaster's two ranks. */
export const META_COST_CARTOGRAPHER = 100;
export const META_COST_OLD_HAND = 150;
export const META_COST_QM_1 = 120;
export const META_COST_QM_2 = 200;
/** expedition.md 2.6, 11.1: Echoes per Reserve point left at SUMMARY (legacy.md 4.1: LEGACY_PER_PREP_POINT; the old name an alias). */
export const LEGACY_PER_PREP_POINT = 2;
export const PREP_ECHO_PER_POINT = LEGACY_PER_PREP_POINT;
/**
 * expedition.md 2.2: contracts on the board. D128 (owner playtest 2026-11-12 20:19, a lean start camp): 3 (was 8: one
 * per zone and CONTRACT_BOARD_EXTRA 2 drawn zones; that constant is retired). D132: one from each band of
 * CONTRACT_BOARD_BANDS (GATES.boardAcrossRun, on); off, one each for zones 1-3. Every zone 2-6 also offers one at its
 * hub (3.6).
 */
export const CONTRACT_BOARD_SIZE = 3;
/**
 * expedition.md 2.2 (D132, report 2026-11-12d): the zone band of each board slot while GATES.boardAcrossRun is on: slot i
 * draws its zone uniformly from CONTRACT_BOARD_BANDS[i] (one draw; a band of one zone makes none), so the three offers
 * span the run. Off: slot i is zone i + 1 (D128). A slot past the bands draws from 1..ZONE_COUNT.
 */
export const CONTRACT_BOARD_BANDS = [[1, 2], [3, 4], [5, 6]];
/**
 * expedition.md 2.2 (D150, cut list item 15, owner-approved): one offer per band here, so one contract of zone 1. D152
 * (changes-m3-v2.md 1.2; GATES.firstRunLean): the board of a profile's second run (profile.runs 1); the first run has no
 * board, from the third run (runs >= 2) the board is CONTRACT_BOARD_SIZE offers from CONTRACT_BOARD_BANDS. Switch off: the
 * board of the first run (runs 0), as D150 built it.
 */
export const CONTRACT_BOARD_FIRST_BANDS = [[1, 1]];
/** expedition.md 2.2, 3.5: contracts held at once (PREP and hubs together). */
export const CONTRACT_SLOTS = 4;
/** expedition.md 2.2: price of REROLL_BOARD and the most rerolls per run; legal only with GATES.campReroll (off since D128). */
export const REROLL_PRICE = 1;
export const REROLL_MAX = 2;
/** expedition.md 2.2: weight of each contract kind on the board. */
export const CW_CULL = 55;
export const CW_BOUNTY = 25;
export const CW_DELVE = 20;
/** expedition.md 3.1: Cull sites needed. */
export const CULL_SITES = 2;
/** expedition.md 3.3: extra Cull sites guaranteed beyond CULL_SITES. */
export const CULL_SITE_SPARE = 1;
/** expedition.md 3.3: chance per Quest or Grind node of being a Cull site, in the target region and elsewhere. */
export const CULL_SITE_IN = 0.65;
export const CULL_SITE_OUT = 0.08;
/** expedition.md 3.3: nodes that carry a Bounty's elite. */
export const BOUNTY_PLACED = 2;
/** expedition.md 3.1 (M2b v10, D83: 5 -> 8, the zone's rim level): the contract level CL_c = ZONE_LEVELS × (z - 1) + CONTRACT_CL_OFFSET. */
export const CONTRACT_CL_OFFSET = 8;
/** expedition.md 3.1: contract XP as a share of xpToNext(CL_c) (× XP_WEIGHT_MULT, 9.5; no level-difference modifier, M2b v10). */
export const CULL_XP_FRAC = 2.0;
export const BOUNTY_XP_FRAC = 2.5;
export const DELVE_XP_FRAC = 1.5; // M2b v10 (D84): 1.0 -> 1.5
/** expedition.md 3.1: contract gold × V(CL_c). */
export const CULL_GOLD_V = 4;
export const BOUNTY_GOLD_V = 6;
export const DELVE_GOLD_V = 2;
/** expedition.md 3.1: items to choose from (one is taken). */
export const CONTRACT_REWARD_CHOICES = 3;
export const DELVE_REWARD_CHOICES = 2;
/** expedition.md 3.1: drop tables "Contract" and "Bounty", rare and epic weights (DROP_TABLE.contract, DROP_TABLE.bounty; M2b v10, D83: 80 / 20 and 60 / 40). */
export const CONTRACT_RARE_W = 65;
export const CONTRACT_EPIC_W = 35;
export const BOUNTY_RARE_W = 40;
export const BOUNTY_EPIC_W = 60;
/** expedition.md 8.1, 11.1: Echoes per contract completed = ECHO_PER_QUEST × this (legacy.md 4.1: LEGACY_CONTRACT_MULT; the old name an alias). */
export const LEGACY_CONTRACT_MULT = 3;
export const ECHO_CONTRACT_MULT = LEGACY_CONTRACT_MULT;
/** expedition.md 2.3: supply prices and amounts. */
export const PRICE_PREP_DRAUGHTS = 1;
export const PREP_DRAUGHT_COUNT = 2;
export const PRICE_PREP_RATIONS = 1;
export const PREP_RATION_COUNT = 3;
export const PRICE_PREP_EMBER = 4;
export const PRICE_PREP_BELL = 2;
export const PRICE_PREP_MULE = 1;
export const PREP_MULE_SLOTS = 4;
/** expedition.md 2.4: vision perk prices; Spyglass charges; Tracker's Notes radius. */
export const PRICE_CHARTS = 1;
export const PRICE_TRACKER = 2;
export const PRICE_GUIDE = 3;
export const PRICE_SPYGLASS = 1;
export const SPYGLASS_CHARGES = 3;
export const TRACKER_RADIUS = 2;
/** expedition.md 9.4: seconds of the prep screen and of a hub contract decision (rules 3 pacing terms). */
export const PACE_PREP_S = 60;
export const PACE_HUB_CONTRACT_S = 6;

// Heat (rules 1.7.1-1.7.4, 1.9.10, marked "(heat)"; docs/specs/expedition.md section H, constants block "Heat"): time
// pressure on one meter in both map modes (the player sees it as the Furnace, M2b v7). Time is counted in whole tolls
// (M2b v7, D69). The line per zone is derived (par × z / ZONE_COUNT rounded up, D70), not a constant.
/** rules 1.7.2: heat states in order, coolest first. */
export const HEAT_STATES = ['clear', 'warm', 'hot', 'scorched'];
/** rules 1.7.2: tolls past the line from which the run is Warm, Hot (= ASC_STEP_TIME) and Scorched. */
export const HEAT_WARM_AT = 0;
export const HEAT_HOT_AT = 10;
export const HEAT_SCORCH_AT = 30;
/** rules 1.9.10: tolls until the player's node dims at or below which the Dimming is Warm, Hot. */
export const HEAT_DIM_WARM = 4;
export const HEAT_DIM_HOT = 2;
/** rules 1.7.3: extra XP and gold of a node by the state it was entered in (× (1 + this)). */
export const HEAT_GAIN = { clear: 0, warm: 0, hot: 0.35, scorched: 0.50 };
/** rules 8.4: chance per item rolled in a node that its rarity is one step higher, by the node's entry state (M2b v6, D62: hot 0.25 -> 0.50, scorched 0.40 -> 0.70). */
export const HEAT_RARITY_UP = { clear: 0, warm: 0, hot: 0.50, scorched: 0.70 };
/** rules 11.1: Echoes per fight won in a node entered Hot or Scorched (legacy.md 4.1: LEGACY_PER_HEAT_FIGHT; the old name an alias). */
export const LEGACY_PER_HEAT_FIGHT = 1;
export const ECHO_PER_HEAT_FIGHT = LEGACY_PER_HEAT_FIGHT;
/** expedition.md H.4: tolls of heat shown on the meter, left and right end. */
export const HEAT_BAR_MIN = -20;
export const HEAT_BAR_MAX = 40;

// ---------------------------------------------------------------------------------------------
// Part 2. Data tables
// ---------------------------------------------------------------------------------------------

/** Node types (rules 2.0) with map weight and time (tolls). Dungeon has no weight: placed once by map step 1. */
export const NODE_TYPE = {
  quest: { id: 'quest', name: 'Quest', weight: W_QUEST, time: TIME_QUEST },
  grind: { id: 'grind', name: 'Grind', weight: W_GRIND, time: TIME_GRIND_WAVE },
  elite: { id: 'elite', name: 'Elite', weight: W_ELITE, time: TIME_ELITE },
  rest: { id: 'rest', name: 'Rest', weight: W_REST, time: TIME_REST },
  vendor: { id: 'vendor', name: 'Vendor', weight: W_VENDOR, time: TIME_VENDOR },
  trainer: { id: 'trainer', name: 'Trainer', weight: W_TRAINER, time: TIME_TRAINER },
  treasure: { id: 'treasure', name: 'Treasure', weight: W_TREASURE, time: TIME_TREASURE },
  shrine: { id: 'shrine', name: 'Shrine', weight: W_SHRINE, time: TIME_SHRINE },
  dungeon: { id: 'dungeon', name: 'Dungeon', weight: 0, time: TIME_DUNGEON },
};
/** Map step 3 draw order (row 1 forbids elite, rest, vendor, trainer). */
export const NODE_DRAW_ORDER = ['quest', 'grind', 'elite', 'rest', 'vendor', 'trainer', 'treasure', 'shrine'];
export const ROW1_FORBIDDEN = ['elite', 'rest', 'vendor', 'trainer'];
export const MAP_REDRAW_TRIES = 10;

/**
 * Region kinds (rules 1.9.2, expedition): node-type weights of the weighted fill, REGION_W.kind.type. The draw goes
 * over NODE_DRAW_ORDER; in ring 1 the RING1_FORBIDDEN types weigh 0.
 */
export const REGION_W = {
  wilds: { quest: 36, grind: 24, elite: 10, rest: 10, vendor: 2, trainer: 2, treasure: 10, shrine: 6 },
  road: { quest: 34, grind: 10, elite: 18, rest: 8, vendor: 12, trainer: 6, treasure: 8, shrine: 4 },
  haunt: { quest: 34, grind: 12, elite: 16, rest: 8, vendor: 2, trainer: 4, treasure: 10, shrine: 14 },
  steads: { quest: 42, grind: 8, elite: 8, rest: 20, vendor: 10, trainer: 6, treasure: 2, shrine: 4 },
};
/** Region kinds in order: a zone without content regions has one region of each kind, in this order (rules 1.9.2). */
export const REGION_KINDS = ['wilds', 'road', 'haunt', 'steads'];
/** Text ids of the content group texts.expedition (D51; rules 1.9.5-1.9.7): the Shardfall, Shardspawn, the Dimming, the Bell; D152 (changes-m3-v2.md 3.3): the steady Dimming's pace line. */
export const EXPEDITION_TEXT_IDS = ['shardfall', 'shardspawn', 'dimming', 'homeward_bell', 'dimming_pace'];
/**
 * Text ids of the content group texts.progress (newcomer check 2026-11-15, s0108: "One point every 2 levels" with one point
 * at level 10): the talent window's rule lines, filled from TALENT_FIRST_LEVEL ({first}) and TALENT_LEVEL_STEP ({step}).
 */
export const PROGRESS_TEXT_IDS = ['talent_points', 'talents_locked'];
/**
 * Text ids of the content group texts.economy (D159, legacy.md 4.7 E6, draft): the clarity lines of Economy v2 the UI shows
 * in a Legacy run while GATES.economyV2 is on (one name "camp points", the second camp, what a run's end keeps and leaves
 * behind, the level-up banner). ECONOMY_TEXT_NEEDS: the placeholders each line must hold (the validator reports a missing one).
 */
export const ECONOMY_TEXT_IDS = [
  'camp_points', 'camp_points_tip', 'set_out', 'hub_offer', 'tracker', 'first_run_lost', 'second_camp',
  'run_kept', 'run_left', 'run_balance', 'abandon_confirm',
  'level_title', 'level_title_multi', 'level_health', 'level_mana', 'level_new_spell', 'level_new_ranks', 'level_talent',
  'level_legacy', 'level_hero20', 'level_hero25', 'level_progress',
];
export const ECONOMY_TEXT_NEEDS = {
  set_out: ['{contracts}', '{points}'], hub_offer: ['{price}', '{points}'], tracker: ['{points}'], second_camp: ['{points}'],
  run_kept: ['{level}', '{was}'], run_balance: ['{legacy}', '{next}', '{cost}'], level_title: ['{level}'],
  level_title_multi: ['{level}', '{n}'], level_health: ['{from}', '{to}'], level_mana: ['{from}', '{to}'],
  level_new_spell: ['{spell}'], level_new_ranks: ['{n}'], level_talent: ['{key_talents}'], level_legacy: ['{legacy}'],
  level_hero25: ['{xp}', '{legacy}'], level_progress: ['{from}', '{to}'],
};
/** rules 1.9.2: no Elite, Vendor or Trainer in ring 1. */
export const RING1_FORBIDDEN = ['elite', 'vendor', 'trainer'];

/** Classes (rules 5.1). stats: [base, growth per level]. basic: free basic attack, b + l×L + p×P + w×WD. */
export const CLASS = {
  rogue: {
    id: 'rogue', name: 'Rogue', primary: 'AGI', resource: 'energy',
    hpBase: 100, hpPerLevel: 21, // M2b v6 (D65): was 70 / 20
    stats: { STA: [10, 1.4], AGI: [20, 2.0], INT: [6, 0.3], SPI: [8, 0.6] },
    armorBase: 20, armorPerLevel: 6, armorMult: 1.0, dodgeBase: 0.05, dodgeFromAgi: 0.10,
    basic: { id: 'strike', name: 'Strike', school: 'phys', b: 0, l: 0, p: 0.30, w: 1.0 },
    startSpells: ['gutting_jab', 'severing_flourish'],
    trees: ['Bladework', 'Shadowcraft', 'Venomcraft'],
  },
  mage: {
    id: 'mage', name: 'Mage', primary: 'INT', resource: 'mana',
    hpBase: 62, hpPerLevel: 21.06, // M2b v8 (D73): was 50 / 19.5
    stats: { STA: [8, 1.25], AGI: [8, 0.5], INT: [22, 2.2], SPI: [12, 1.0] },
    armorBase: 10, armorPerLevel: 3, armorMult: 0.5, dodgeBase: 0.03, dodgeFromAgi: 0,
    basic: { id: 'spark', name: 'Spark', school: 'arcane', b: 2, l: 0.6, p: 0.35, w: 0 },
    startSpells: ['ember_bolt', 'frost_lance'],
    trees: ['Pyromancy', 'Rimecraft', 'Arcanism'],
  },
  hunter: {
    id: 'hunter', name: 'Hunter', primary: 'AGI', resource: 'focus',
    hpBase: 60, hpPerLevel: 15.5,
    stats: { STA: [9, 1.2], AGI: [18, 1.8], INT: [10, 0.8], SPI: [9, 0.8] },
    armorBase: 25, armorPerLevel: 7, armorMult: 1.3, dodgeBase: 0.04, dodgeFromAgi: 0.06,
    basic: { id: 'auto_shot', name: 'Auto Shot', school: 'phys', b: 0, l: 0, p: 0.35, w: 1.0 },
    startSpells: ['keen_shot', 'barbed_arrow'],
    trees: ['Beastbond', 'Marksmanship', 'Wildcraft'],
  },
};
export const CLASS_IDS = ['rogue', 'mage', 'hunter'];

/**
 * rules 5.6 (M2b v11 row 8, D98): Beastcall Horn's cooldown in rounds (SPELL.beastcall_horn.cd). M2b v12 (D100): stays
 * 12, row 8 void; its gated switch (BEASTCALL_HORN_CD_GATED 15) is removed.
 */
export const BEASTCALL_HORN_CD = 12;
/**
 * rules 5.6 (M2b v12 row 5, D104): Ricochet Bolt's bounce, × the main hit per bounce (SPELL.ricochet_bolt.bounceFrac).
 * The sim's gate passed (docs/reports/balance-2026-11-11h.md: cell 3, expedition planner PALL 50.1 % >= 50 %), so the
 * default is the gated value 0.30 (was 0.40). RICOCHET_BOUNCE_FRAC_GATED stays, equal to it, for the sim's
 * --ricochet-gated arm (the engine reads the field at each cast and in spellInfo).
 */
export const RICOCHET_BOUNCE_FRAC = 0.3;
export const RICOCHET_BOUNCE_FRAC_GATED = 0.3;

/**
 * Spells (rules 5.3-5.6, talent spells 6.x).
 * cost: energy/focus points, or fraction of base mana for the Mage (rules 7.3).
 * Damage = b + l×tl + p×P + w×WD (talent spells use tl = L). perCp: the b/l/p part is × CP.
 * source: 'class' (trainer), 'talent' (granted by a talent, tl = L) or 'meta' (trainer after unlock).
 * target: 'enemy' (single target), 'all' (every enemy), 'self', 'pet'.
 */
export const SPELL = {
  // Rogue (5.3)
  gutting_jab: { id: 'gutting_jab', cls: 'rogue', name: 'Gutting Jab', lvl: 1, cost: 40, cd: 0, school: 'phys', b: 6, l: 1.3, p: 0.55, w: 1.0, cp: 1, tags: ['builder'], target: 'enemy', source: 'class' },
  severing_flourish: { id: 'severing_flourish', cls: 'rogue', name: 'Severing Flourish', lvl: 1, cost: 35, cd: 0, school: 'phys', b: 4, l: 1.0, p: 0.30, perCp: true, wFlat: 0.5, tags: ['finisher'], target: 'enemy', source: 'class', autoCp: 4, autoCpLow: 2, autoLowHp: 0.25 },
  shadowstep_strike: { id: 'shadowstep_strike', cls: 'rogue', name: 'Shadowstep Strike', lvl: 4, cost: 50, cd: 0, school: 'phys', b: 10, l: 2.0, p: 0.9, w: 1.5, cp: 2, tags: ['opener'], target: 'enemy', source: 'class' },
  throat_jab: { id: 'throat_jab', cls: 'rogue', name: 'Throat Jab', lvl: 6, cost: 20, cd: 4, school: 'phys', b: 2, l: 0.4, p: 0.2, w: 0, silence: 1, tags: ['interrupt'], target: 'enemy', source: 'class' },
  open_vein: { id: 'open_vein', cls: 'rogue', name: 'Open Vein', lvl: 10, cost: 30, cd: 0, dot: { status: 'BLEED', rounds: 4, b: 2, l: 0.45, p: 0.10, perCp: true }, tags: ['finisher', 'dot'], target: 'enemy', source: 'class', autoCp: 4 },
  temple_blow: { id: 'temple_blow', cls: 'rogue', name: 'Temple Blow', lvl: 12, cost: 25, cd: 5, stunBase: 1, stunMax: 3, tags: ['finisher', 'stun'], target: 'enemy', source: 'class', autoCp: 1 },
  smoke_veil: { id: 'smoke_veil', cls: 'rogue', name: 'Smoke Veil', lvl: 16, cost: 25, cd: 8, dodge: 0.45, rounds: 3, tags: ['defensive'], target: 'self', source: 'class', autoHp: 0.50, autoEnemies: 2 },
  whirling_edges: { id: 'whirling_edges', cls: 'rogue', name: 'Whirling Edges', lvl: 20, cost: 50, cd: 0, school: 'phys', b: 3, l: 0.6, p: 0.3, w: 0.6, cp: 1, tags: ['aoe', 'builder'], target: 'all', source: 'class', autoEnemies: 2 },
  expose_weakness: { id: 'expose_weakness', cls: 'rogue', name: 'Expose Weakness', lvl: 24, cost: 25, cd: 0, exposedPerCp: 0.04, rounds: 5, tags: ['finisher'], target: 'enemy', source: 'class', autoCp: 4 },
  adrenal_surge: { id: 'adrenal_surge', cls: 'rogue', name: 'Adrenal Surge', lvl: 30, cost: 0, cd: 10, energy: 60, regenMult: 2, rounds: 3, tags: ['resource'], target: 'self', source: 'class', autoEnergy: 40 },
  vanishing_step: { id: 'vanishing_step', cls: 'rogue', name: 'Vanishing Step', lvl: 36, cost: 0, cd: 12, tags: ['defensive', 'cleanse'], target: 'self', source: 'class', autoHp: 0.30, autoStacks: 3 },
  final_reckoning: { id: 'final_reckoning', cls: 'rogue', name: 'Final Reckoning', lvl: 44, cost: 40, cd: 0, school: 'phys', b: 6, l: 1.3, p: 0.35, perCp: true, executeBelow: 0.35, executeMult: 2, tags: ['finisher', 'execute'], target: 'enemy', source: 'class', autoCp: 3 },
  thousand_cuts: { id: 'thousand_cuts', cls: 'rogue', name: 'Thousand Cuts', lvl: 1, cost: 30, cd: 6, school: 'phys', hits: 4, gjFrac: 0.6, cp: 2, tags: ['builder'], target: 'enemy', source: 'talent' },
  rupture_venom: { id: 'rupture_venom', cls: 'rogue', name: 'Rupture Venom', lvl: 1, cost: 30, cd: 0, school: 'phys', b: 4, l: 0.9, p: 0.3, perCp: true, perPoison: 0.15, tags: ['finisher'], target: 'enemy', source: 'talent' },
  ghostblade_rush: { id: 'ghostblade_rush', cls: 'rogue', name: 'Ghostblade Rush', lvl: 20, cost: 45, cd: 5, school: 'phys', hits: 2, gjFrac: 0.8, cp: 2, tags: ['builder'], target: 'enemy', source: 'meta', meta: 'sp_r1', autoCpMax: 3 },
  bloodprice_gambit: { id: 'bloodprice_gambit', cls: 'rogue', name: 'Bloodprice Gambit', lvl: 40, cost: 0, cd: 12, hpCost: 0.10, cpGain: 5, energy: 50, tags: ['resource'], target: 'self', source: 'meta', meta: 'sp_r2', autoHp: 0.60 },
  // Mage (5.4)
  ember_bolt: { id: 'ember_bolt', cls: 'mage', name: 'Ember Bolt', lvl: 1, cost: 0.09, cd: 0, school: 'fire', b: 6, l: 2.1, p: 1.12, tags: ['nuke'], target: 'enemy', source: 'class' },
  frost_lance: { id: 'frost_lance', cls: 'mage', name: 'Frost Lance', lvl: 1, cost: 0.08, cd: 0, school: 'frost', b: 4, l: 1.54, p: 0.84, chill: 2, tags: ['control'], target: 'enemy', source: 'class' },
  arcane_ward: { id: 'arcane_ward', cls: 'mage', name: 'Arcane Ward', lvl: 4, cost: 0.12, cd: 5, ward: { b: 10, l: 3.0, p: 1.0 }, rounds: 4, tags: ['defensive'], target: 'self', source: 'class' },
  rime_burst: { id: 'rime_burst', cls: 'mage', name: 'Rime Burst', lvl: 10, cost: 0.12, cd: 6, school: 'frost', b: 2, l: 0.5, p: 0.25, freeze: 1, tags: ['aoe', 'stun'], target: 'all', source: 'class', autoEnemies: 2, autoHp: 0.50 },
  living_flame: { id: 'living_flame', cls: 'mage', name: 'Living Flame', lvl: 12, cost: 0.10, cd: 0, school: 'fire', dot: { status: 'BURN', rounds: 5, b: 2, l: 0.5, p: 0.22 }, tags: ['dot'], target: 'enemy', source: 'class', autoTargetHp: 0.60 },
  spellsnap: { id: 'spellsnap', cls: 'mage', name: 'Spellsnap', lvl: 14, cost: 0.06, cd: 5, school: 'arcane', b: 2, l: 0.3, p: 0.2, silence: 2, tags: ['interrupt'], target: 'enemy', source: 'class' },
  hexbind: { id: 'hexbind', cls: 'mage', name: 'Hexbind', lvl: 18, cost: 0.10, cd: 6, hex: 3, tags: ['control'], target: 'enemy', source: 'class', autoEnemies: 2 },
  cinder_storm: { id: 'cinder_storm', cls: 'mage', name: 'Cinder Storm', lvl: 22, cost: 0.22, cd: 0, school: 'fire', b: 5, l: 1.4, p: 0.63, tags: ['aoe'], target: 'all', source: 'class', autoEnemies: 3 },
  mana_siphon: { id: 'mana_siphon', cls: 'mage', name: 'Mana Siphon', lvl: 26, cost: 0, cd: 12, manaPct: 0.30, tags: ['resource'], target: 'self', source: 'class', autoMana: 0.30 },
  glacial_tomb: { id: 'glacial_tomb', cls: 'mage', name: 'Glacial Tomb', lvl: 30, cost: 0, cd: 15, healPct: 0.10, rounds: 2, tags: ['defensive', 'cleanse'], target: 'self', source: 'class', autoHp: 0.25, autoStacks: 3 },
  pyre_comet: { id: 'pyre_comet', cls: 'mage', name: 'Pyre Comet', lvl: 38, cost: 0.20, cd: 3, school: 'fire', b: 12, l: 4.2, p: 2.1, critVsBurn: 0.25, tags: ['nuke'], target: 'enemy', source: 'class' },
  starlance_barrage: { id: 'starlance_barrage', cls: 'mage', name: 'Starlance Barrage', lvl: 46, cost: 0.25, cd: 4, school: 'arcane', hits: 3, b: 4, l: 1.2, p: 0.6, tags: ['nuke'], target: 'enemy', source: 'class' },
  conflagrant_core: { id: 'conflagrant_core', cls: 'mage', name: 'Conflagrant Core', lvl: 1, cost: 0, cd: 12, rounds: 3, critBonus: 0.50, tags: ['burst'], target: 'self', source: 'talent' },
  glacier_spike: { id: 'glacier_spike', cls: 'mage', name: 'Glacier Spike', lvl: 1, cost: 0.15, cd: 3, school: 'frost', b: 10, l: 3.9, p: 2.1, vsChillMult: 1.5, tags: ['nuke'], target: 'enemy', source: 'talent' },
  hourglass_reversal: { id: 'hourglass_reversal', cls: 'mage', name: 'Hourglass Reversal', lvl: 1, cost: 0, cd: 15, manaPct: 0.20, tags: ['resource'], target: 'self', source: 'talent' },
  chrono_sigil: { id: 'chrono_sigil', cls: 'mage', name: 'Chrono Sigil', lvl: 20, cost: 0.10, cd: 8, tags: ['control'], target: 'enemy', source: 'meta', meta: 'sp_m1' },
  mirrorshade: { id: 'mirrorshade', cls: 'mage', name: 'Mirrorshade', lvl: 40, cost: 0.15, cd: 10, rounds: 3, chance: 0.5, tags: ['defensive'], target: 'self', source: 'meta', meta: 'sp_m2', autoHp: 0.60 },
  // Hunter (5.5)
  keen_shot: { id: 'keen_shot', cls: 'hunter', name: 'Keen Shot', lvl: 1, cost: 30, cd: 0, school: 'phys', b: 5, l: 1.1, p: 0.5, w: 0.9, tags: ['nuke'], target: 'enemy', source: 'class' },
  barbed_arrow: { id: 'barbed_arrow', cls: 'hunter', name: 'Barbed Arrow', lvl: 1, cost: 20, cd: 0, school: 'phys', dot: { status: 'BLEED', rounds: 4, b: 2, l: 0.45, p: 0.18 }, tags: ['dot'], target: 'enemy', source: 'class', autoTargetHp: 0.60 },
  mark_prey: { id: 'mark_prey', cls: 'hunter', name: 'Mark Prey', lvl: 4, cost: 10, cd: 0, marked: 0.08, rounds: 6, tags: ['debuff'], target: 'enemy', source: 'class' },
  mend_companion: { id: 'mend_companion', cls: 'hunter', name: 'Mend Companion', lvl: 6, cost: 25, cd: 3, heal: { b: 15, l: 4.0, p: 0.8 }, revivePct: 0.30, tags: ['pet'], target: 'pet', source: 'class', autoPetHp: 0.45 },
  muzzle_shot: { id: 'muzzle_shot', cls: 'hunter', name: 'Muzzle Shot', lvl: 12, cost: 20, cd: 5, school: 'phys', b: 2, l: 0.4, p: 0.25, w: 0.3, silence: 2, tags: ['interrupt'], target: 'enemy', source: 'class' },
  snare_trap: { id: 'snare_trap', cls: 'hunter', name: 'Snare Trap', lvl: 14, cost: 20, cd: 6, stun: 2, tags: ['stun'], target: 'enemy', source: 'class', autoEnemies: 2, autoHp: 0.40 },
  field_dressing: { id: 'field_dressing', cls: 'hunter', name: 'Field Dressing', lvl: 18, cost: 25, cd: 6, healPct: 0.12, hotPct: 0.04, rounds: 3, tags: ['heal'], target: 'self', source: 'class', autoHp: 0.50 },
  volley_rain: { id: 'volley_rain', cls: 'hunter', name: 'Volley Rain', lvl: 22, cost: 45, cd: 0, school: 'phys', b: 3, l: 0.7, p: 0.3, w: 0.4, tags: ['aoe'], target: 'all', source: 'class', autoEnemies: 3 },
  feign_stillness: { id: 'feign_stillness', cls: 'hunter', name: 'Feign Stillness', lvl: 28, cost: 10, cd: 10, rounds: 2, tags: ['defensive', 'cleanse'], target: 'self', source: 'class', autoHp: 0.35, autoStacks: 3 },
  savage_order: { id: 'savage_order', cls: 'hunter', name: 'Savage Order', lvl: 34, cost: 30, cd: 4, school: 'phys', b: 8, l: 2.0, p: 1.0, tags: ['pet'], target: 'enemy', source: 'class' },
  rapid_volley: { id: 'rapid_volley', cls: 'hunter', name: 'Rapid Volley', lvl: 40, cost: 0, cd: 10, rounds: 3, dmgPct: 0.40, focusRegenPct: 0.50, tags: ['burst'], target: 'self', source: 'class' },
  heartseeker_shot: { id: 'heartseeker_shot', cls: 'hunter', name: 'Heartseeker Shot', lvl: 46, cost: 40, cd: 3, school: 'phys', b: 14, l: 3.0, p: 1.3, w: 1.5, critBelow: 0.30, critBonus: 0.5, tags: ['nuke'], target: 'enemy', source: 'class' },
  wild_communion: { id: 'wild_communion', cls: 'hunter', name: 'Wild Communion', lvl: 1, cost: 30, cd: 10, rounds: 4, petDmgPct: 0.50, tags: ['pet'], target: 'self', source: 'talent' },
  starfall_arrow: { id: 'starfall_arrow', cls: 'hunter', name: 'Starfall Arrow', lvl: 1, cost: 50, cd: 5, school: 'phys', b: 20, l: 4.0, p: 1.8, w: 2.0, refundOnKill: 50, tags: ['nuke'], target: 'enemy', source: 'talent' },
  deadfall_trap: { id: 'deadfall_trap', cls: 'hunter', name: 'Deadfall Trap', lvl: 1, cost: 30, cd: 8, school: 'phys', b: 10, l: 2.4, p: 1.0, stun: 1, tags: ['aoe', 'stun'], target: 'all', source: 'talent' },
  ricochet_bolt: { id: 'ricochet_bolt', cls: 'hunter', name: 'Ricochet Bolt', lvl: 20, cost: 35, cd: 0, school: 'phys', b: 5, l: 1.1, p: 0.5, w: 0.9, bounces: 2, bounceFrac: RICOCHET_BOUNCE_FRAC, tags: ['aoe'], target: 'enemy', source: 'meta', meta: 'sp_h1', autoEnemies: 2 },
  beastcall_horn: { id: 'beastcall_horn', cls: 'hunter', name: 'Beastcall Horn', lvl: 40, cost: 0, cd: BEASTCALL_HORN_CD, taunt: 2, tags: ['pet', 'defensive'], target: 'self', source: 'meta', meta: 'sp_h2', autoHp: 0.40 },
};

/** Pets (rules 5.5). Specials: doubleEvery (every Nth pet action hits twice), tauntEvery (TAUNT in round 1 and every N rounds after, tauntRounds long), cleave (attack also hits a second enemy). */
export const PET = {
  ridgewolf: { id: 'ridgewolf', name: 'Ridgewolf', hpPct: 0.50, armorMult: 1.0, dmgMult: 1.0, critBonus: 0, aggro: 0.30, doubleEvery: 3 },
  thornback: { id: 'thornback', name: 'Thornback Boar', hpPct: 0.80, armorMult: 1.4, dmgMult: 1.1, critBonus: 0, aggro: 0.60, tauntEvery: 4, tauntRounds: 1 },
  duskcat: { id: 'duskcat', name: 'Duskcat', hpPct: 0.40, armorMult: 0.8, dmgMult: 1.3, critBonus: 0.10, aggro: 0.20 },
  stormhawk: { id: 'stormhawk', name: 'Stormhawk', hpPct: 0.35, armorMult: 0.7, dmgMult: 0.8, critBonus: 0, aggro: 0.15, cleave: true, meta: 'stormhawk' },
};

/**
 * Talents (rules 6). tree: 0..2 (index into CLASS.trees), tier 1..5. Values are per rank unless noted.
 * spell: talent that adds a spell (tl = L).
 */
export const TALENT = {
  // Rogue: Bladework
  r_a1: { id: 'r_a1', cls: 'rogue', tree: 0, tier: 1, name: 'Honed Edges', ranks: 3, crit: 0.03 },
  r_a2: { id: 'r_a2', cls: 'rogue', tree: 0, tier: 1, name: 'Swift Hands', ranks: 3, cost: 3 },
  r_a3: { id: 'r_a3', cls: 'rogue', tree: 0, tier: 2, name: 'Serrated Finish', ranks: 3, pct: 0.08 },
  r_a4: { id: 'r_a4', cls: 'rogue', tree: 0, tier: 2, name: 'Riposte Stance', ranks: 2, pct: 0.25 },
  r_a5: { id: 'r_a5', cls: 'rogue', tree: 0, tier: 3, name: 'Keen Calculus', ranks: 2, critMult: 0.20 },
  r_a6: { id: 'r_a6', cls: 'rogue', tree: 0, tier: 3, name: 'Ruthless Momentum', ranks: 2, energyPerCp: 5 },
  r_a7: { id: 'r_a7', cls: 'rogue', tree: 0, tier: 4, name: 'Twin Fangs', ranks: 3, chance: 0.10, frac: 0.5 },
  r_a8: { id: 'r_a8', cls: 'rogue', tree: 0, tier: 4, name: 'Whetted Whirl', ranks: 2, pct: 0.15, cp: 1 },
  r_a9: { id: 'r_a9', cls: 'rogue', tree: 0, tier: 5, name: 'Thousand Cuts', ranks: 1, spell: 'thousand_cuts' },
  // Rogue: Shadowcraft
  r_b1: { id: 'r_b1', cls: 'rogue', tree: 1, tier: 1, name: 'Silent Footing', ranks: 3, pct: 0.10 },
  r_b2: { id: 'r_b2', cls: 'rogue', tree: 1, tier: 1, name: 'Slippery', ranks: 3, dodge: 0.02 },
  r_b3: { id: 'r_b3', cls: 'rogue', tree: 1, tier: 2, name: 'Lingering Shade', ranks: 2, cp: 1 },
  r_b4: { id: 'r_b4', cls: 'rogue', tree: 1, tier: 2, name: 'Veiled Recovery', ranks: 2, healPct: 0.02 }, // M2b v8 (D76): was 0.03
  r_b5: { id: 'r_b5', cls: 'rogue', tree: 1, tier: 3, name: 'Cheap Trick', ranks: 2, cost: 10, cd: 1 },
  r_b6: { id: 'r_b6', cls: 'rogue', tree: 1, tier: 3, name: "Ambusher's Patience", ranks: 2, pct: 0.20 },
  r_b7: { id: 'r_b7', cls: 'rogue', tree: 1, tier: 4, name: 'Shroudwalk', ranks: 2, cd: 3, healPct: 0.05 }, // M2b v8 (D76): heal was 0.10
  r_b8: { id: 'r_b8', cls: 'rogue', tree: 1, tier: 4, name: 'Night Instinct', ranks: 3, pct: 0.05 },
  r_b9: { id: 'r_b9', cls: 'rogue', tree: 1, tier: 5, name: "Death's Sidestep", ranks: 1, below: 0.20, healPct: 0.15 }, // M2b v8 (D76): heal 0.20 -> 0.10; M2b v9 (D78): 0.10 -> 0.15
  // Rogue: Venomcraft
  r_c1: { id: 'r_c1', cls: 'rogue', tree: 2, tier: 1, name: 'Toxic Coating', ranks: 3, rounds: 4, maxStacks: 5, b: 0.5, l: 0.15, p: 0.04, spells: ['strike', 'gutting_jab', 'shadowstep_strike', 'whirling_edges'] },
  r_c2: { id: 'r_c2', cls: 'rogue', tree: 2, tier: 1, name: 'Deep Wounds', ranks: 3, pct: 0.09 },
  r_c3: { id: 'r_c3', cls: 'rogue', tree: 2, tier: 2, name: 'Lethal Mixture', ranks: 2, stacks: 2 },
  r_c4: { id: 'r_c4', cls: 'rogue', tree: 2, tier: 2, name: 'Crippling Toxin', ranks: 2, pct: 0.05 },
  r_c5: { id: 'r_c5', cls: 'rogue', tree: 2, tier: 3, name: 'Hemorrhage Mastery', ranks: 2, rank2DotPct: 0.10 },
  r_c6: { id: 'r_c6', cls: 'rogue', tree: 2, tier: 3, name: 'Septic Edge', ranks: 2, pct: 0.04 },
  r_c7: { id: 'r_c7', cls: 'rogue', tree: 2, tier: 4, name: 'Rupture Venom', ranks: 1, spell: 'rupture_venom' },
  r_c8: { id: 'r_c8', cls: 'rogue', tree: 2, tier: 4, name: 'Fester', ranks: 3, pct: 0.03 },
  r_c9: { id: 'r_c9', cls: 'rogue', tree: 2, tier: 5, name: 'Plague Heart', ranks: 1 },
  // Mage: Pyromancy
  m_a1: { id: 'm_a1', cls: 'mage', tree: 0, tier: 1, name: 'Kindling', ranks: 3, pct: 0.04 },
  m_a2: { id: 'm_a2', cls: 'mage', tree: 0, tier: 1, name: 'Searing Focus', ranks: 3, crit: 0.02 },
  m_a3: { id: 'm_a3', cls: 'mage', tree: 0, tier: 2, name: 'Smoldering', ranks: 2, rounds: 1, pct: 0.10 },
  m_a4: { id: 'm_a4', cls: 'mage', tree: 0, tier: 2, name: 'Fire Economy', ranks: 2, cost: 0.01 },
  m_a5: { id: 'm_a5', cls: 'mage', tree: 0, tier: 3, name: 'Combustive Crits', ranks: 2, rounds: 2, pct: 0.20 },
  m_a6: { id: 'm_a6', cls: 'mage', tree: 0, tier: 3, name: 'Flashpoint', ranks: 2, cd: 1 },
  m_a7: { id: 'm_a7', cls: 'mage', tree: 0, tier: 4, name: 'Wildfire', ranks: 2, strength: 0.50 },
  m_a8: { id: 'm_a8', cls: 'mage', tree: 0, tier: 4, name: 'Heat Haze', ranks: 3, wardPct: 0.03 },
  m_a9: { id: 'm_a9', cls: 'mage', tree: 0, tier: 5, name: 'Conflagrant Core', ranks: 1, spell: 'conflagrant_core' },
  // Mage: Rimecraft
  m_b1: { id: 'm_b1', cls: 'mage', tree: 1, tier: 1, name: 'Biting Cold', ranks: 3, pct: 0.12 },
  m_b2: { id: 'm_b2', cls: 'mage', tree: 1, tier: 1, name: 'Hoarfrost Skin', ranks: 3, hpPct: 0.03 },
  m_b3: { id: 'm_b3', cls: 'mage', tree: 1, tier: 2, name: 'Deep Chill', ranks: 2, chill: 0.05 },
  m_b4: { id: 'm_b4', cls: 'mage', tree: 1, tier: 2, name: 'Brittle', ranks: 2, pct: 0.06 },
  m_b5: { id: 'm_b5', cls: 'mage', tree: 1, tier: 3, name: 'Permafrost', ranks: 2, cd: 1 },
  m_b6: { id: 'm_b6', cls: 'mage', tree: 1, tier: 3, name: 'Shatter', ranks: 2, crit: 0.25 },
  m_b7: { id: 'm_b7', cls: 'mage', tree: 1, tier: 4, name: 'Lattice Ward', ranks: 2, pct: 0.15, chill: 2 },
  m_b8: { id: 'm_b8', cls: 'mage', tree: 1, tier: 4, name: 'Deep Tomb', ranks: 1, cd: 5, healPct: 0.25 },
  m_b9: { id: 'm_b9', cls: 'mage', tree: 1, tier: 5, name: "Winter's Crown", ranks: 1, spell: 'glacier_spike' },
  // Mage: Arcanism
  m_c1: { id: 'm_c1', cls: 'mage', tree: 2, tier: 1, name: 'Deep Reserves', ranks: 3, manaPct: 0.05 },
  m_c2: { id: 'm_c2', cls: 'mage', tree: 2, tier: 1, name: 'Arcane Acuity', ranks: 3, powerPct: 0.03 },
  m_c3: { id: 'm_c3', cls: 'mage', tree: 2, tier: 2, name: 'Lucid Flow', ranks: 2, chance: 0.05 },
  m_c4: { id: 'm_c4', cls: 'mage', tree: 2, tier: 2, name: 'Ward Weaving', ranks: 2, pct: 0.10 },
  m_c5: { id: 'm_c5', cls: 'mage', tree: 2, tier: 3, name: 'Spell Rebound', ranks: 2, cd: 1, manaPct: 0.03 },
  m_c6: { id: 'm_c6', cls: 'mage', tree: 2, tier: 3, name: 'Barrage Mastery', ranks: 2, pct: 0.15 },
  m_c7: { id: 'm_c7', cls: 'mage', tree: 2, tier: 4, name: 'Mindguard', ranks: 1, share: 0.20, manaPerDmg: 2 },
  m_c8: { id: 'm_c8', cls: 'mage', tree: 2, tier: 4, name: 'Arcane Momentum', ranks: 3, pct: 0.01, maxStacks: 5 },
  m_c9: { id: 'm_c9', cls: 'mage', tree: 2, tier: 5, name: 'Hourglass Reversal', ranks: 1, spell: 'hourglass_reversal' },
  // Hunter: Beastbond
  h_a1: { id: 'h_a1', cls: 'hunter', tree: 0, tier: 1, name: 'Thick Hide', ranks: 3, petHpPct: 0.115 }, // M2b v8 (D75): 0.08 -> 0.10; M2b v9 (D79): 0.10 -> 0.115
  h_a2: { id: 'h_a2', cls: 'hunter', tree: 0, tier: 1, name: 'Ferocity', ranks: 3, petDmgPct: 0.18 }, // M2b v8 (D75): 0.125 -> 0.15625; M2b v9 (D79): 0.15625 -> 0.18
  h_a3: { id: 'h_a3', cls: 'hunter', tree: 0, tier: 2, name: 'Bonded Spirit', ranks: 2, share: 0.30 },
  h_a4: { id: 'h_a4', cls: 'hunter', tree: 0, tier: 2, name: 'Frenzy Link', ranks: 2, petCrit: 0.05, focus: 5 },
  h_a5: { id: 'h_a5', cls: 'hunter', tree: 0, tier: 3, name: 'Unbreakable Bond', ranks: 2, revive: 0.25, petDr: 0.05 },
  h_a6: { id: 'h_a6', cls: 'hunter', tree: 0, tier: 3, name: 'Pack Leader', ranks: 2, pct: 0.0625 },
  h_a7: { id: 'h_a7', cls: 'hunter', tree: 0, tier: 4, name: 'Savage Mastery', ranks: 2, cd: 1, pct: 0.125 },
  h_a8: { id: 'h_a8', cls: 'hunter', tree: 0, tier: 4, name: 'Shared Wounds', ranks: 1, share: 0.20 },
  h_a9: { id: 'h_a9', cls: 'hunter', tree: 0, tier: 5, name: 'Primal Unity', ranks: 1, spell: 'wild_communion' },
  // Hunter: Marksmanship
  h_b1: { id: 'h_b1', cls: 'hunter', tree: 1, tier: 1, name: 'Steady Aim', ranks: 3, pct: 0.04 },
  h_b2: { id: 'h_b2', cls: 'hunter', tree: 1, tier: 1, name: 'Lethal Shots', ranks: 3, crit: 0.02 },
  h_b3: { id: 'h_b3', cls: 'hunter', tree: 1, tier: 2, name: 'Efficiency', ranks: 2, cost: 5 },
  h_b4: { id: 'h_b4', cls: 'hunter', tree: 1, tier: 2, name: 'Mortal Shots', ranks: 2, critMult: 0.15 },
  h_b5: { id: 'h_b5', cls: 'hunter', tree: 1, tier: 3, name: 'Deep Mark', ranks: 2, marked: 0.04 },
  h_b6: { id: 'h_b6', cls: 'hunter', tree: 1, tier: 3, name: 'Piercing Volley', ranks: 2, pct: 0.20 },
  h_b7: { id: 'h_b7', cls: 'hunter', tree: 1, tier: 4, name: 'Trueshot Focus', ranks: 2, cd: 2, pct: 0.10 },
  h_b8: { id: 'h_b8', cls: 'hunter', tree: 1, tier: 4, name: 'Concussive Precision', ranks: 1, stun: 1 },
  h_b9: { id: 'h_b9', cls: 'hunter', tree: 1, tier: 5, name: 'Starfall Arrow', ranks: 1, spell: 'starfall_arrow' },
  // Hunter: Wildcraft
  h_c1: { id: 'h_c1', cls: 'hunter', tree: 2, tier: 1, name: 'Hardy', ranks: 3, hpPct: 0.03 }, // M2b v8 (D76): was 0.04
  h_c2: { id: 'h_c2', cls: 'hunter', tree: 2, tier: 1, name: 'Barbed Mastery', ranks: 3, pct: 0.20 },
  h_c3: { id: 'h_c3', cls: 'hunter', tree: 2, tier: 2, name: 'Trapper', ranks: 2, cd: 1, b: 4, l: 1.0, p: 0.4 },
  h_c4: { id: 'h_c4', cls: 'hunter', tree: 2, tier: 2, name: 'Field Medic', ranks: 2, pct: 0.10 }, // M2b v8 (D76): was 0.20
  h_c5: { id: 'h_c5', cls: 'hunter', tree: 2, tier: 3, name: 'Survivalist', ranks: 2, dodge: 0.02 }, // M2b v8 (D76): was 0.03
  h_c6: { id: 'h_c6', cls: 'hunter', tree: 2, tier: 3, name: 'Venom Barbs', ranks: 2, stacks: 1 },
  h_c7: { id: 'h_c7', cls: 'hunter', tree: 2, tier: 4, name: 'Fire Snare', ranks: 1, rounds: 3, b: 3, l: 0.6, p: 0.25 },
  h_c8: { id: 'h_c8', cls: 'hunter', tree: 2, tier: 4, name: 'Cornered Beast', ranks: 3, pct: 0.08, below: 0.50 },
  h_c9: { id: 'h_c9', cls: 'hunter', tree: 2, tier: 5, name: 'Deadfall Mastery', ranks: 1, spell: 'deadfall_trap' },
};

/**
 * The TALENT fields that multiply by the ranks taken (rules 6: the "/rank" values); every other field is fixed. No
 * numbers here: they stay in TALENT. `base`: the damage formula b + l × L + p × Power per rank (Trapper h_c3: l × the
 * Snare Trap's training level), evaluated by talentInfo (engine-api.md 1). Hemorrhage Mastery (r_c5) has rank-specific
 * effects instead (rank 1: ticks can crit; rank 2: also rank2DotPct), handled by talentInfo. Owner feedback 2026-11-11
 * 08:14 (talent totals in tooltips).
 */
export const TALENT_PER_RANK = {
  r_a1: ['crit'], r_a2: ['cost'], r_a3: ['pct'], r_a4: ['pct'], r_a5: ['critMult'], r_a6: ['energyPerCp'], r_a7: ['chance'], r_a8: ['pct', 'cp'], r_a9: [],
  r_b1: ['pct'], r_b2: ['dodge'], r_b3: ['cp'], r_b4: ['healPct'], r_b5: ['cost', 'cd'], r_b6: ['pct'], r_b7: ['cd', 'healPct'], r_b8: ['pct'], r_b9: [],
  r_c1: ['base'], r_c2: ['pct'], r_c3: ['stacks'], r_c4: ['pct'], r_c5: [], r_c6: ['pct'], r_c7: [], r_c8: ['pct'], r_c9: [],
  m_a1: ['pct'], m_a2: ['crit'], m_a3: ['rounds', 'pct'], m_a4: ['cost'], m_a5: ['pct'], m_a6: ['cd'], m_a7: ['strength'], m_a8: ['wardPct'], m_a9: [],
  m_b1: ['pct'], m_b2: ['hpPct'], m_b3: ['chill'], m_b4: ['pct'], m_b5: ['cd'], m_b6: ['crit'], m_b7: ['pct'], m_b8: [], m_b9: [],
  m_c1: ['manaPct'], m_c2: ['powerPct'], m_c3: ['chance'], m_c4: ['pct'], m_c5: ['cd', 'manaPct'], m_c6: ['pct'], m_c7: [], m_c8: ['pct'], m_c9: [],
  h_a1: ['petHpPct'], h_a2: ['petDmgPct'], h_a3: ['share'], h_a4: ['petCrit', 'focus'], h_a5: ['revive', 'petDr'], h_a6: ['pct'], h_a7: ['cd', 'pct'], h_a8: [], h_a9: [],
  h_b1: ['pct'], h_b2: ['crit'], h_b3: ['cost'], h_b4: ['critMult'], h_b5: ['marked'], h_b6: ['pct'], h_b7: ['cd', 'pct'], h_b8: [], h_b9: [],
  h_c1: ['hpPct'], h_c2: ['pct'], h_c3: ['cd', 'base'], h_c4: ['pct'], h_c5: ['dodge'], h_c6: ['stacks'], h_c7: [], h_c8: ['pct'], h_c9: [],
};

/**
 * Enemy archetypes (rules 7.6). Action kinds: hit (pct of 100 % damage, hits times), rend (hit + BLEED),
 * curse (CURSED on the player), brace (self takes less), shieldAlly (lowest-HP other ally takes less),
 * heal (lowest-HP ally incl. self, only if some ally is below `below`). The first action is the basic attack.
 */
export const ARCHETYPE = {
  brute: { id: 'brute', hp: 1.2, dmg: 1.0, armor: 1.0, dodge: 0, actions: [
    { id: 'strike', name: 'Strike', kind: 'hit', pct: 1.0, school: 'phys', w: 70 },
    { id: 'heavy_smash', name: 'Heavy Smash', kind: 'hit', pct: 1.8, school: 'phys', heavy: true, cd: 3, w: 30 },
  ] },
  skulker: { id: 'skulker', hp: 0.9, dmg: 1.0, armor: 0.8, dodge: 0.10, actions: [
    { id: 'strike', name: 'Strike', kind: 'hit', pct: 1.0, school: 'phys', w: 60 },
    { id: 'rend', name: 'Rend', kind: 'rend', pct: 0.6, tickPct: 0.20, rounds: 3, school: 'phys', cd: 3, w: 40 },
  ] },
  caster: { id: 'caster', hp: 0.8, dmg: 1.1, armor: 0.5, dodge: 0, actions: [
    { id: 'bolt', name: 'Bolt', kind: 'hit', pct: 1.1, school: 'magic', w: 60 },
    { id: 'hex_bolt', name: 'Hex Bolt', kind: 'hit', pct: 2.0, school: 'magic', cast: true, cd: 3, w: 25 },
    { id: 'wither', name: 'Wither', kind: 'curse', rounds: 3, cast: true, cd: 5, w: 15 },
  ] },
  beast: { id: 'beast', hp: 1.0, dmg: 0.9, armor: 0.8, dodge: 0.05, actions: [
    { id: 'bite', name: 'Bite', kind: 'hit', pct: 1.0, school: 'phys', w: 60 },
    { id: 'frenzy', name: 'Frenzy', kind: 'hit', pct: 0.7, hits: 2, school: 'phys', cd: 2, w: 40 },
  ] },
  guardian: { id: 'guardian', hp: 1.5, dmg: 0.8, armor: 2.0, dodge: 0, actions: [
    { id: 'strike', name: 'Strike', kind: 'hit', pct: 1.0, school: 'phys', w: 60 },
    { id: 'brace', name: 'Brace', kind: 'brace', reduce: 0.5, rounds: 2, cd: 4, w: 20 },
    { id: 'shield_ally', name: 'Shield Ally', kind: 'shieldAlly', reduce: 0.5, rounds: 2, cd: 4, w: 20 },
  ] },
  mender: { id: 'mender', hp: 0.9, dmg: 0.6, armor: 0.8, dodge: 0, actions: [
    { id: 'strike', name: 'Strike', kind: 'hit', pct: 1.0, school: 'phys', w: 50 },
    { id: 'mend', name: 'Mend', kind: 'heal', pct: 0.25, below: MEND_BELOW, cast: true, cd: 3, w: 50 },
  ] },
};

/**
 * Opening scripts (rules 7.12, combat v2): the action ids an enemy that is present at fight start plays on its turns
 * 1..OPENING_TURNS. 'signal' and 'bolster' are SCRIPT_ACTION entries; every other id is an ARCHETYPE action. A skulker
 * plays Signal only if the fight started with at least 2 enemies (else its basic attack). Elites, rares and dungeon
 * bosses play their signature ability on SIGNATURE_TURN (and a dungeon boss its other ability on SIGNATURE_TURN_2).
 */
export const OPENING_SCRIPT = {
  brute: ['strike', 'heavy_smash', 'strike'],
  caster: ['bolt', 'hex_bolt', 'wither'],
  skulker: ['rend', 'strike', 'signal'],
  beast: ['frenzy', 'bite', 'frenzy'],
  guardian: ['shield_ally', 'strike', 'brace'],
  mender: ['bolster', 'strike', 'mend'],
};

/**
 * Script-only archetype actions (rules 7.12, combat v2). They are played from OPENING_SCRIPT and never drawn by weight.
 * signal (skulker, cast, once per fight): at the end of the round SIGNAL_ADDS normal enemy joins from the add pool.
 * bolster (mender): the lowest-HP ally (self included) gains an enemy shield of BOLSTER_PCT × its max HP.
 */
export const SCRIPT_ACTION = {
  signal: { id: 'signal', name: 'Signal', kind: 'signal', cast: true, adds: SIGNAL_ADDS, once: true },
  bolster: { id: 'bolster', name: 'Bolster', kind: 'bolster', pct: BOLSTER_PCT, cd: BOLSTER_CD },
};

/**
 * Engage options (rules 7.10, combat v2): one strike, one control and one setup option per class, usable only in the
 * engage round, no bar slot, no training, no resource; strength uses L (tl = L). target: 'enemy' (a living enemy),
 * 'control' (a living enemy that is not immune to control), 'none', 'spell' (a bar spell and that spell's target).
 */
export const ENGAGE_OPTION = {
  ambush: { id: 'ambush', cls: 'rogue', kind: 'strike', name: 'Ambush', target: 'enemy', mult: AMBUSH_MULT, cp: 2 },
  sap: { id: 'sap', cls: 'rogue', kind: 'control', name: 'Sap', target: 'control', turns: SAP_TURNS },
  premeditate: { id: 'premeditate', cls: 'rogue', kind: 'setup', name: 'Premeditate', target: 'none', cp: PREMED_CP },
  precast: { id: 'precast', cls: 'mage', kind: 'strike', name: 'Pre-cast', target: 'spell' },
  binding_glyph: { id: 'binding_glyph', cls: 'mage', kind: 'control', name: 'Binding Glyph', target: 'control', turns: GLYPH_TURNS },
  gather_power: { id: 'gather_power', cls: 'mage', kind: 'setup', name: 'Gathered Power', target: 'none', spells: GATHER_SPELLS, crit: GATHER_CRIT },
  opening_shot: { id: 'opening_shot', cls: 'hunter', kind: 'strike', name: 'Opening Shot', target: 'enemy', mult: OPENING_SHOT_MULT, markRounds: OPENING_MARK_ROUNDS },
  lay_trap: { id: 'lay_trap', cls: 'hunter', kind: 'control', name: 'Lay Trap', target: 'control', stun: TRAP_STUN },
  send_pet: { id: 'send_pet', cls: 'hunter', kind: 'setup', name: 'Send the Pet', target: 'enemy', turns: PET_LEAD_TURNS, dr: PET_LEAD_DR },
};
/** Engage options of each class in display order: strike, control, setup. */
export const ENGAGE_OPTIONS = {
  rogue: ['ambush', 'sap', 'premeditate'],
  mage: ['precast', 'binding_glyph', 'gather_power'],
  hunter: ['opening_shot', 'lay_trap', 'send_pet'],
};

/** Enemy variants (rules 7.6): HP and damage multipliers on top of the archetype. */
export const VARIANT = {
  normal: { hp: 1, dmg: 1 },
  trash: { hp: DUNGEON_TRASH_HP_MULT, dmg: DUNGEON_TRASH_DMG_MULT },
  elite: { hp: ELITE_HP_MULT, dmg: ELITE_DMG_MULT },
  rare: { hp: RARE_HP_MULT, dmg: RARE_DMG_MULT },
  dboss: { hp: DUNGEON_BOSS_HP_MULT, dmg: DUNGEON_BOSS_DMG_MULT },
  /** Shardspawn (rules 1.9.6, expedition): the Dimmed encounter's enemies, zone danger as normal. */
  shardspawn: { hp: DIM_HP_MULT, dmg: DIM_DMG_MULT },
};

/** Equipment slots (rules 8.1). */
export const SLOT = {
  head: { id: 'head', name: 'Head', slotW: 1.00, armor: true },
  chest: { id: 'chest', name: 'Chest', slotW: 1.00, armor: true },
  legs: { id: 'legs', name: 'Legs', slotW: 1.00, armor: true },
  hands: { id: 'hands', name: 'Hands', slotW: 0.75, armor: true },
  feet: { id: 'feet', name: 'Feet', slotW: 0.75, armor: true },
  neck: { id: 'neck', name: 'Neck', slotW: 0.56, armor: false },
  ring: { id: 'ring', name: 'Ring', slotW: 0.56, armor: false },
  trinket: { id: 'trinket', name: 'Trinket', slotW: 0.56, armor: false },
  weapon: { id: 'weapon', name: 'Weapon', slotW: 1.00, armor: false },
  offhand: { id: 'offhand', name: 'Off-hand', slotW: 0.56, armor: false },
};
export const SLOT_IDS = ['head', 'chest', 'legs', 'hands', 'feet', 'neck', 'ring', 'trinket', 'weapon', 'offhand'];

/** Rarity (rules 8.2). Junk has no stats; its value is JUNK_V × V(level). */
export const RARITY = {
  junk: { id: 'junk', mult: 0, ilvlBonus: 0, stats: 0, affix: 0, sellMult: 0 },
  common: { id: 'common', mult: 0.60, ilvlBonus: RARITY_ILVL_BONUS.common, stats: 1, affix: 0, sellMult: 0.5 },
  uncommon: { id: 'uncommon', mult: 1.00, ilvlBonus: RARITY_ILVL_BONUS.uncommon, stats: 2, affix: 0, sellMult: 1.0 },
  rare: { id: 'rare', mult: 1.30, ilvlBonus: RARITY_ILVL_BONUS.rare, stats: 2, affix: 1, sellMult: 2.5 },
  epic: { id: 'epic', mult: 1.65, ilvlBonus: RARITY_ILVL_BONUS.epic, stats: 3, affix: 1, sellMult: 6.0 },
};
/** Rarity order of DROP_TABLE weights. */
export const RARITY_ORDER = ['common', 'uncommon', 'rare', 'epic'];
/** Stat split choices (rules 8.3). */
export const STAT1_PRIMARY_CHANCE = 0.5; // 1 stat: primary or STA (50/50)
export const STAT2_STA_CHANCE = 0.7; // 2 stats: second is STA or SPI (70/30)
export const AFFIX_KINDS = ['crit', 'power', 'armor']; // uniform

/** Drop tables (rules 8.4). item/junk: chances; weights: C / U / R / E. */
export const DROP_TABLE = {
  mob: { item: MOB_ITEM_CHANCE, junk: MOB_JUNK_CHANCE, weights: [60, 35, 5, 0] },
  trash: { item: DUNGEON_ITEM_CHANCE, junk: MOB_JUNK_CHANCE, weights: [30, 50, 18, 2] },
  elite: { item: 1, junk: 1, weights: [0, 40, 55, 5] },
  rare: { item: 1, junk: 1, weights: [0, 0, 75, 25] },
  dboss: { item: 1, junk: 0, weights: [0, 0, 85, 15] },
  quest: { item: 1, junk: 0, weights: [0, 80, 20, 0] },
  story: { item: 1, junk: 0, weights: [0, 0, 100, 0] },
  treasure: { item: 1, junk: 0, weights: [0, 70, 27, 3] },
  vendor: { item: 1, junk: 0, weights: [0, 60, 40, 0] },
  // expedition.md 3.1 (prep): contract and bounty reward choices
  contract: { item: 1, junk: 0, weights: [0, 0, CONTRACT_RARE_W, CONTRACT_EPIC_W] },
  bounty: { item: 1, junk: 0, weights: [0, 0, BOUNTY_RARE_W, BOUNTY_EPIC_W] },
};

/** Item score weights (rules 8.3). crit is per CRIT unit (0.01). Wrong primary scores 0; Mage scores WD 0. */
export const ITEM_SCORE = { primary: 1.0, STA: 0.6, SPI: 0.3, power: 1.1, crit: 1.5, armor: 0.02, wd: 2.0 };
export const ITEM_SCORE_CRIT_UNIT = 0.01;

/** Consumables (rules 8.6). use: 'any' (combat or out), 'combat', 'out', 'passive'. */
export const CONSUMABLE = {
  healing_draught: { id: 'healing_draught', name: 'Healing Draught', use: 'any', heal: HEAL_DRAUGHT_PCT, potion: true, priceV: PRICE_HEAL_V, stack: STACK_POTION },
  mana_draught: { id: 'mana_draught', name: 'Mana Draught', use: 'any', mana: MANA_DRAUGHT_PCT, potion: true, priceV: PRICE_MANA_V, stack: STACK_POTION },
  trail_rations: { id: 'trail_rations', name: 'Trail Rations', use: 'out', restore: RATION_PCT, priceV: PRICE_RATION_V, stack: STACK_FOOD },
  purifying_tonic: { id: 'purifying_tonic', name: 'Purifying Tonic', use: 'combat', dispersal: true, priceV: PRICE_TONIC_V, stack: STACK_POTION },
  spark_flask: { id: 'spark_flask', name: 'Spark Flask', use: 'combat', sparkBase: SPARK_BASE, sparkPerLevel: SPARK_PER_LEVEL, priceV: PRICE_SPARK_V, stack: STACK_POTION },
  elixir_ferocity: { id: 'elixir_ferocity', name: 'Elixir of Ferocity', use: 'out', dmgPct: ELIXIR_DMG_PCT, nodes: ELIXIR_NODES, priceV: PRICE_ELIXIR_V, stack: STACK_ELIXIR },
  ember_of_return: { id: 'ember_of_return', name: 'Ember of Return', use: 'passive', priceV: EMBER_V, stack: 1, max: EMBER_MAX_CARRIED },
  greater_healing_draught: { id: 'greater_healing_draught', name: 'Greater Healing Draught', use: 'any', heal: GREATER_HEAL_PCT, potion: true, priceV: PRICE_GHEAL_V, stack: STACK_POTION, meta: 'alchemist' },
  // R5-2b B1 (design 3, D188, draft; the demo hall's Stillchime, hallDemo): rung in a fight it stops the target's next wind-up;
  // HUSHBELL_CHARGES a zone, never used up (`chime`); it stays in the bags all run: not sold or dropped (`keep`)
  hushbell: { id: 'hushbell', name: 'Stillchime', use: 'combat', chime: true, keep: true, priceV: 0, stack: 1 },
};
/** The VENDOR_CONSUMABLES types every vendor sells (rules 2.6). */
export const VENDOR_STOCK_CONSUMABLES = ['healing_draught', 'mana_draught', 'trail_rations', 'purifying_tonic', 'spark_flask', 'elixir_ferocity'];

/** Shrine boons (rules 2.9). */
export const BOON = {
  return: { id: 'return', name: 'Boon of Return', weight: BOON_W_RETURN },
  insight: { id: 'insight', name: 'Boon of Insight', weight: BOON_W_INSIGHT, xpPct: BOON_XP_PCT, nodes: BOON_NODES },
  fury: { id: 'fury', name: 'Boon of Fury', weight: BOON_W_FURY, dmgPct: BOON_DMG_PCT, nodes: BOON_NODES },
  plenty: { id: 'plenty', name: 'Boon of Plenty', weight: BOON_W_PLENTY, goldV: BOON_GOLD_V },
  mending: { id: 'mending', name: 'Boon of Mending', weight: BOON_W_MENDING, restedFrac: REST_RESTED_FRAC },
  clarity: { id: 'clarity', name: 'Boon of Clarity', weight: BOON_W_CLARITY },
};
export const BOON_IDS = ['return', 'insight', 'fury', 'plenty', 'mending', 'clarity'];
export const SHRINE_BOON_COUNT = 2;

/**
 * Meta catalogue (rules 11.2). costs: per rank. req: list of requirement ids (unlock ids or profile flags).
 * Meta power budget (M2 v4): at all ranks the catalogue adds at most max HP +0.04, Power +0.04, crit +0.015, potion
 * healing +0.025 of max HP per potion (Greater Healing Draught against the Healing Draught) and +1 talent point; its
 * time entries (Quick Study, Swift Boots) save at most META_TIME_BUDGET on the planner's route (qa/engine s11 checks
 * the engine side, balance.md B17 the tolls). Second Breath does not work in the end-boss fight.
 * Removed (M2 v4): wayfinder (TRAVEL_ON 0 tolls). Removed (M2 v5, D45): starforged (the class's unique epic weapon,
 * ilvl 62, at the Camp vendor; the three class weapons stay in content). A saved profile that owns a removed id
 * keeps it stored; it has no effect and no refund (D42).
 */
export const META = {
  vigor: { id: 'vigor', name: 'Vigor of the Line', kind: 'stat', ranks: 4, costs: [80, 120, 170, 230], hpPct: 0.005, req: [] }, // M2b v6 (D66): was 0.01
  edge: { id: 'edge', name: 'Edge of the Line', kind: 'stat', ranks: 4, costs: [80, 120, 170, 230], powerPct: 0.005, req: [] }, // M2b v6 (D66): was 0.01
  keen: { id: 'keen', name: 'Keen Lineage', kind: 'stat', ranks: 2, costs: [150, 250], crit: 0.0075, req: [] },
  quick_study: { id: 'quick_study', name: 'Quick Study', kind: 'stat', ranks: 3, costs: [100, 180, 280], xpPct: 0.0375, req: [] },
  prospector: { id: 'prospector', name: 'Prospector', kind: 'stat', ranks: 3, costs: [60, 110, 170], goldPct: 0.06, req: [] },
  // M2b v6 (D66): also the free potion, the first potion each fight costs no turn (rules 7.5; combat.js)
  satchel: { id: 'satchel', name: 'Packed Satchel', kind: 'start kit', ranks: 1, costs: [60], potions: 3, req: [] },
  heirloom_blade: { id: 'heirloom_blade', name: 'Heirloom Blade', kind: 'start kit', ranks: 1, costs: [80], rarity: 'uncommon', ilvl: 3, req: [] },
  pockets: { id: 'pockets', name: 'Deeper Pockets', kind: 'start kit', ranks: 2, costs: [50, 100], slots: 4, req: [] },
  // expedition.md 2.1, 8.2 (M2b v11 build): +PREP_POINTS_PER_QM preparation points per rank at the start camp; expedition only
  quartermaster: { id: 'quartermaster', name: 'Quartermaster', kind: 'start kit', ranks: 2, costs: [META_COST_QM_1, META_COST_QM_2], req: [], mapMode: 'expedition', points: PREP_POINTS_PER_QM },
  ledger: { id: 'ledger', name: "Trainer's Ledger", kind: 'economy', ranks: 1, costs: [120], req: [] },
  // expedition.md 8.2 (M2b v11 build): in an expedition run with the start camp Scout's Eye is replaced by Pathfinder (node
  // types only within PATHFINDER_RADIUS hops) and Swift Boots is +1 Homeward Bell charge (no level gate to lower); `expedition`
  // holds that effect, the other fields the rows map's (rules 11.2)
  scout: { id: 'scout', name: "Scout's Eye", kind: 'map', ranks: 1, costs: [100], req: [], expedition: { name: 'Pathfinder', typeRadius: PATHFINDER_RADIUS } },
  swift_boots: { id: 'swift_boots', name: 'Swift Boots', kind: 'map', ranks: 1, costs: [200], levels: 1, req: [], expedition: { bell: 1 } },
  // expedition.md 8.2 (M2b v11 build): entries that act only in an expedition run with the start camp (mapMode 'expedition';
  // on the rows map they do nothing, and the UI labels them): Cartographer owns Region Charts, Old Hand Tracker's Notes
  cartographer: { id: 'cartographer', name: 'Cartographer', kind: 'map', ranks: 1, costs: [META_COST_CARTOGRAPHER], req: [], mapMode: 'expedition', perk: 'prep_charts' },
  old_hand: { id: 'old_hand', name: 'Old Hand', kind: 'map', ranks: 1, costs: [META_COST_OLD_HAND], req: [], mapMode: 'expedition', perk: 'prep_tracker' },
  alchemist: { id: 'alchemist', name: "Alchemist's Notes", kind: 'items', ranks: 1, costs: [150], req: ['satchel'] },
  cache: { id: 'cache', name: 'Cache of the Wanderer', kind: 'items', ranks: 1, costs: [200], req: [] },
  relics: { id: 'relics', name: 'Relics of the Deep', kind: 'items', ranks: 1, costs: [400], req: ['cache'] },
  sp_r1: { id: 'sp_r1', name: 'Lost Technique I (Rogue)', kind: 'skill', ranks: 1, costs: [150], spell: 'ghostblade_rush', req: [] },
  sp_m1: { id: 'sp_m1', name: 'Lost Technique I (Mage)', kind: 'skill', ranks: 1, costs: [150], spell: 'chrono_sigil', req: [] },
  sp_h1: { id: 'sp_h1', name: 'Lost Technique I (Hunter)', kind: 'skill', ranks: 1, costs: [150], spell: 'ricochet_bolt', req: [] },
  sp_r2: { id: 'sp_r2', name: 'Lost Technique II (Rogue)', kind: 'skill', ranks: 1, costs: [300], spell: 'bloodprice_gambit', req: ['sp_r1'] },
  sp_m2: { id: 'sp_m2', name: 'Lost Technique II (Mage)', kind: 'skill', ranks: 1, costs: [300], spell: 'mirrorshade', req: ['sp_m1'] },
  sp_h2: { id: 'sp_h2', name: 'Lost Technique II (Hunter)', kind: 'skill', ranks: 1, costs: [300], spell: 'beastcall_horn', req: ['sp_h1'] },
  stormhawk: { id: 'stormhawk', name: 'Stormhawk Companion', kind: 'skill', ranks: 1, costs: [250], pet: 'stormhawk', req: [] },
  talent_pt: { id: 'talent_pt', name: 'Ancestral Insight', kind: 'stat', ranks: 1, costs: [500], points: 1, req: [] },
  second_breath: { id: 'second_breath', name: 'Second Breath', kind: 'resurrect', ranks: 1, costs: [500], charges: RES_META_CHARGES, req: ['flag:reachedBoss'] },
  oaths: { id: 'oaths', name: 'Oaths', kind: 'challenge', ranks: 1, costs: [0], req: ['flag:bossKill'] },
};

/**
 * Start camp options (expedition.md 2.3 supplies, 2.4 vision perks; prep). Each is bought at most once per run (engine
 * default, designer to confirm). kind 'supply' takes effect at SET_OUT; kind 'vision' lasts the whole run.
 */
export const PREP_OPTION = {
  prep_draughts: { id: 'prep_draughts', name: 'Field Draughts', kind: 'supply', price: PRICE_PREP_DRAUGHTS, item: 'healing_draught', qty: PREP_DRAUGHT_COUNT },
  prep_rations: { id: 'prep_rations', name: 'Trail Pack', kind: 'supply', price: PRICE_PREP_RATIONS, item: 'trail_rations', qty: PREP_RATION_COUNT },
  prep_ember: { id: 'prep_ember', name: 'Ember of Return', kind: 'supply', price: PRICE_PREP_EMBER, item: 'ember_of_return', qty: 1 },
  prep_bell: { id: 'prep_bell', name: 'Second Clapper', kind: 'supply', price: PRICE_PREP_BELL, bell: 1 },
  prep_mule: { id: 'prep_mule', name: 'Pack Mule', kind: 'supply', price: PRICE_PREP_MULE, slots: PREP_MULE_SLOTS },
  prep_charts: { id: 'prep_charts', name: 'Region Charts', kind: 'vision', price: PRICE_CHARTS, meta: 'cartographer' },
  prep_tracker: { id: 'prep_tracker', name: "Tracker's Notes", kind: 'vision', price: PRICE_TRACKER, meta: 'old_hand' },
  prep_guide: { id: 'prep_guide', name: 'Local Guide', kind: 'vision', price: PRICE_GUIDE },
  prep_spyglass: { id: 'prep_spyglass', name: 'Spyglass', kind: 'vision', price: PRICE_SPYGLASS, charges: SPYGLASS_CHARGES },
};
export const PREP_OPTION_IDS = Object.keys(PREP_OPTION);
/**
 * expedition.md 2.3, 2.4 (D128, owner playtest 2026-11-12 20:19): the options the start camp offers, in PREP_OPTION
 * order: the two supplies and the two vision perks the planner valued most (balance 2026-11-11f: Field Draughts in 100 %
 * of runs, Region Charts 54 %, the Ember 30 %, Tracker's Notes 9 %; the Local Guide and the Second Clapper never). The
 * other options stay in PREP_OPTION (their rules and SET_OUT effects unchanged) but BUY_PREP refuses them.
 */
export const PREP_CAMP_OPTIONS = ['prep_draughts', 'prep_ember', 'prep_charts', 'prep_tracker'];
/** Contract kinds (expedition.md 3.1; prep): price, sites needed, XP share, gold × V, item choices and table, board weight (M2b v10, D84: delve price 1 -> 2; M2b v11, D93: 2 -> 1; M2b v12, D100: 2 again, the D93 guard). */
export const CONTRACT = {
  cull: { id: 'cull', price: 2, sites: CULL_SITES, xpFrac: CULL_XP_FRAC, goldV: CULL_GOLD_V, choices: CONTRACT_REWARD_CHOICES, table: 'contract', weight: CW_CULL },
  bounty: { id: 'bounty', price: 3, sites: 1, xpFrac: BOUNTY_XP_FRAC, goldV: BOUNTY_GOLD_V, choices: CONTRACT_REWARD_CHOICES, table: 'bounty', weight: CW_BOUNTY },
  delve: { id: 'delve', price: 2, sites: 1, xpFrac: DELVE_XP_FRAC, goldV: DELVE_GOLD_V, choices: DELVE_REWARD_CHOICES, table: 'contract', weight: CW_DELVE },
};
export const CONTRACT_KINDS = ['cull', 'bounty', 'delve'];
/**
 * The expedition-only catalogue entries of expedition.md 8.2 (META entries with mapMode 'expedition', the same objects):
 * Quartermaster ranks add PREP_POINTS_PER_QM points each, Cartographer owns Region Charts, Old Hand owns Tracker's Notes.
 * In META since the M2b v11 build (they were read from `profile.unlocks` before); kept as a name for the simulator.
 */
export const META_EXPEDITION = Object.fromEntries(Object.values(META).filter((m) => m.mapMode === 'expedition').map((m) => [m.id, m]));

/** Oaths (rules 11.5). */
export const OATH = {
  haste: { id: 'haste', name: 'Oath of Haste', parTime: OATH_HASTE_TIME },
  frailty: { id: 'frailty', name: 'Oath of Frailty' },
  thrift: { id: 'thrift', name: 'Oath of Thrift', priceMult: OATH_THRIFT_MULT },
};
export const OATH_IDS = ['haste', 'frailty', 'thrift'];

/**
 * Ability templates (rules 12.4): allowed ranges for content and the mechanic.
 * weight: intent weight (ENGINE_ASSUMPTION, see Part 3). below/at: HP fraction triggers from the spec.
 */
export const ABILITY_TEMPLATE = {
  heavy_blow: { id: 'heavy_blow', kind: 'hit', school: 'phys', heavy: true, pct: [1.60, 2.20], cd: [3, 4], weight: 30 },
  dark_cast: { id: 'dark_cast', kind: 'hit', school: 'magic', cast: true, pct: [1.80, 2.50], cd: [3, 5], weight: 25 },
  cleave_all: { id: 'cleave_all', kind: 'cleave', school: 'phys', pct: [0.70, 1.00], cd: [3, 3], weight: 30 },
  rend: { id: 'rend', kind: 'rend', school: 'phys', rounds: 3, pct: [0.50, 0.80], tickPct: [0.15, 0.25], cd: [3, 3], weight: 40 },
  curse: { id: 'curse', kind: 'curse', cast: true, rounds: 3, cd: [4, 4], weight: 15 },
  self_heal: { id: 'self_heal', kind: 'selfHeal', cast: true, pct: [0.15, 0.20], cd: [5, 5], below: 0.70, weight: 50 },
  self_shield: { id: 'self_shield', kind: 'selfShield', pct: [0.15, 0.25], cd: [5, 5], weight: 20 },
  enrage: { id: 'enrage', kind: 'enrage', pct: [0.30, 0.50], below: 0.30, once: true },
  summon: { id: 'summon', kind: 'summon', count: [1, 2], at: 0.50, once: true },
};

/** Content ranges (rules 12.1-12.5), used by validateContent. */
export const CONTENT_RANGE = {
  zones: ZONE_COUNT,
  normals: [6, 9], elites: [2, 3], rares: [1, 3], dungeonTrash: [3, 5], quests: [8, 12],
  itemNamesPerSlot: 3, affixWordsPerKey: 2, shrineLines: 2, treasureLines: 2, junkNames: 3,
  uniqueRares: 6, uniqueEpics: 6, uniqueWeapons: 3,
  hpMult: [0.85, 1.20], dmgMult: [0.85, 1.20], hpDmgProduct: [0.90, 1.15],
  abilities: { normal: [0, 0], trash: [0, 0], elite: [1, 1], rare: [2, 2], dboss: [2, 2], finale: [3, 3] }, // R5-2b C: the zone 2 finale (a Deathblow, a turn-4 wind-up, a summon)
  questSizeAvg: [1.6, 2.4],
  len: { enemyName: 28, enemyText: 140, questTitle: 32, questText: 240, questTurnIn: 120, itemName: 30, itemText: 100, zoneName: 28, zoneTheme: 100, hubName: 28, hubText: 140, line: 100, abilityName: 28, classText: 240, flavour: 140, bossText: 240 },
  objectives: ['slay', 'gather', 'rescue', 'deliver', 'scout'],
};

/** End boss (rules 10). Names are rules data. D150 (naming rule): the final boss is "Oruvath" everywhere (was "Oruvath, the Unlit Star"). */
export const BOSS_TEXT = {
  name: 'Oruvath', raid: 'the Sunken Observatory', shard: 'Dimming Shard',
  strike: 'Umbral Strike', crush: 'Gravity Crush', litany: 'Collapse Litany', brand: 'Brand of the Hollow',
  pulse: 'Starless Pulse', finalDark: 'Final Dark', linked: 'Linked', eclipse: 'Eclipse',
};

/** Statuses that count as debuffs (dispersal removes them from the player; autoplay counts them). */
export const DEBUFFS = ['BLEED', 'BURN', 'POISON', 'CHILLED', 'CURSED', 'BRAND', 'STUN', 'FROZEN', 'HEXED', 'SILENCED', 'EXPOSED', 'MARKED'];

// ---------------------------------------------------------------------------------------------
// Part 3. ENGINE_ASSUMPTION: values the spec leaves open (see the hand-off, "Spec questions").
// ---------------------------------------------------------------------------------------------
export const ENGINE_ASSUMPTION = {
  /** rules 7.4 says STEALTH is removed by "any non-opener action", so an opener keeps STEALTH. true = openers also break it. */
  OPENER_BREAKS_STEALTH: false,
  /** Camp is addressed as zone ZONE_COUNT + 1 in stream keys. */
  CAMP_ZONE: ZONE_COUNT + 1,
  /** Shard armor: a normal enemy of the Shard's level (ENEMY_ARMOR_PER_LEVEL × 60). */
  SHARD_LEVEL: 60,
  /** Autoplay conditions for talent spells (rules 6 gives none). */
  AUTO_HOURGLASS_MANA: 0.30,
  AUTO_RUPTURE_CP: 4,
  AUTO_THOUSAND_CUTS_CP_MAX: 3,
  /** Default out-of-combat policy of autoAction (not the 7.9 combat policy). */
  AUTO_INN_HP: 0.70,
  AUTO_REST_HP: 0.60,
  AUTO_TOPUP_HP: 0.75,
  // prep (expedition.md 2; autoplay's default start camp): contracts for zones 1..this, and points kept back as Reserve.
  AUTO_PREP_ZONES: 3,
  AUTO_PREP_RESERVE: 2,
  AUTO_DUNGEON_HP: 0.85,
  AUTO_ELITE_HP: 0.80,
  AUTO_LEAVE_DUNGEON_HP: 0.30,
  AUTO_GRIND_WAVES: 2,
  AUTO_GRIND_STOP_HP: 0.50,
  AUTO_POTION_STOCK: 4,
  AUTO_MANA_STOCK: 2,
  AUTO_TONIC_STOCK: 3,
  AUTO_RATION_STOCK: 4,
  AUTO_GOLD_RESERVE_V: 2,
  AUTO_ELITE_LEVEL_SLACK: 0,
  /** Legacy runs only (D162): a quest whose level (node.cl) is more than this over the power level scores risky. */
  AUTO_QUEST_LEVEL_SLACK: 3,
  AUTO_BAG_FREE_MIN: 4,
  AUTO_DEADFALL_ENEMIES: 2,
  AUTO_DUNGEON_LEVEL_SLACK: 1,
  /** Node preference of the default autopilot (higher first); rest jumps to restLow when HP < AUTO_REST_HP. */
  AUTO_NODE_SCORE: { quest: 50, dungeon: 60, elite: 45, grind: 40, shrine: 35, treasure: 30, vendor: 10, vendorNeed: 38, trainer: 8, trainerNeed: 42, rest: 15, restLow: 100, risky: 1 },
  /** Default autopilot talent tree per class (index into CLASS.trees). */
  AUTO_TREE: { rogue: 0, mage: 0, hunter: 1 },
  /** Default autopilot spell choice (first 7 known go on the bar) and bar priority order (rules 7.9 rule 5). */
  AUTO_PICK: {
    rogue: ['gutting_jab', 'severing_flourish', 'shadowstep_strike', 'throat_jab', 'final_reckoning', 'whirling_edges', 'vanishing_step', 'smoke_veil', 'thousand_cuts', 'rupture_venom', 'temple_blow', 'adrenal_surge', 'open_vein', 'expose_weakness', 'ghostblade_rush', 'bloodprice_gambit'],
    mage: ['ember_bolt', 'frost_lance', 'spellsnap', 'arcane_ward', 'pyre_comet', 'glacial_tomb', 'mana_siphon', 'starlance_barrage', 'rime_burst', 'cinder_storm', 'conflagrant_core', 'glacier_spike', 'hourglass_reversal', 'living_flame', 'hexbind', 'chrono_sigil', 'mirrorshade'],
    hunter: ['keen_shot', 'barbed_arrow', 'muzzle_shot', 'mend_companion', 'field_dressing', 'heartseeker_shot', 'volley_rain', 'feign_stillness', 'mark_prey', 'savage_order', 'rapid_volley', 'starfall_arrow', 'deadfall_trap', 'wild_communion', 'snare_trap', 'ricochet_bolt', 'beastcall_horn'],
  },
  AUTO_BAR_ORDER: {
    rogue: ['throat_jab', 'vanishing_step', 'smoke_veil', 'temple_blow', 'adrenal_surge', 'bloodprice_gambit', 'expose_weakness', 'open_vein', 'final_reckoning', 'rupture_venom', 'severing_flourish', 'whirling_edges', 'shadowstep_strike', 'thousand_cuts', 'ghostblade_rush', 'gutting_jab'],
    mage: ['spellsnap', 'glacial_tomb', 'arcane_ward', 'mirrorshade', 'mana_siphon', 'hourglass_reversal', 'conflagrant_core', 'rime_burst', 'cinder_storm', 'hexbind', 'chrono_sigil', 'living_flame', 'pyre_comet', 'glacier_spike', 'starlance_barrage', 'frost_lance', 'ember_bolt'],
    hunter: ['muzzle_shot', 'feign_stillness', 'field_dressing', 'beastcall_horn', 'mend_companion', 'snare_trap', 'rapid_volley', 'wild_communion', 'mark_prey', 'deadfall_trap', 'volley_rain', 'ricochet_bolt', 'barbed_arrow', 'starfall_arrow', 'heartseeker_shot', 'savage_order', 'keen_shot'],
  },
  AUTO_BOON_ORDER: ['return', 'fury', 'insight', 'mending', 'clarity', 'plenty'],
};
/**
 * R6-2 (design-2026-12-03-r6.md 2.5, D201, draft; GATES.rotationDemo): autoplay's bar order in a demo run with the rotation:
 * the Mage's Ember Bolt before Frost Lance (autoTarget then casts it only on a Chilled or Frozen target); other classes as
 * ENGINE_ASSUMPTION.AUTO_BAR_ORDER.
 */
export const ROTATION_BAR_ORDER = {
  mage: ENGINE_ASSUMPTION.AUTO_BAR_ORDER.mage.filter((id) => id !== 'ember_bolt').flatMap((id) => (id === 'frost_lance' ? ['ember_bolt', 'frost_lance'] : [id])),
};

// ---------------------------------------------------------------------------------------------
// Part 4. DEV: defaults of the dev tools (docs/specs/engine-api.md 12; owner feedback 2026-11-11). Not game rules:
// they only shape a state the dev tools build. A run a dev tool changed is a dev run (no Echoes).
// ---------------------------------------------------------------------------------------------
export const DEV = {
  /** debug.build: gold of the built character, × V(level) (rules 8.5). */
  GOLD_V: 30,
  /** debug.build: Healing Draughts in the bag (and Mana Draughts for a Mage). */
  POTIONS: 5,
  /** debug.build: the rarity of every equipped item when none is given. */
  RARITY: 'uncommon',
};

// ---------------------------------------------------------------------------------------------
// Part 5. M3 onboarding (docs/specs/m3-onboarding.md 12; D135, D137, D138): the guided first run (newRun option
// `tutorial`), its rescue, beats and the first-run welcome. Only a run created with tutorial: true reads the run rules;
// ONB_WELCOME_ECHOES is paid once per profile by the first non-dev run (meta.js). The UI-only numbers (hint pace,
// queue, line length) are here too so the UI reads them from C.
// ---------------------------------------------------------------------------------------------
/** Seed of zone 1's streams map(1), node(1, id), fight(1, id, k), loot(1, id), dim(1, id, n) in a guided run (D137). */
export const TUTORIAL_SEED = 8736;
/** Scripted fights S1-S4 on non-site Quest or Grind nodes of the guided zone (spec 2.3). */
export const ONB_SCRIPTED_FIGHTS = 4;
/** Level cap of the scripted fights (spec 2.3; the node's own level below it). */
export const ONB_SCRIPT_LEVEL_MAX = 5;
/** Healing Draughts in S1's fixed loot (spec 2.3). */
export const ONB_LOOT_POTIONS = 1;
/**
 * Gorrak's level in the guided zone (spec 2.3): (M3 v3, D153, changes-m3-v3.md 2; GATES.gorrakLevel) clamp(L +
 * ELITE_LEVEL_OFFSET, MIN, MAX), one level above the player as every elite over its node, MAX 8 (was 6); switch off:
 * clamp(L, MIN, ONB_ELITE_LEVEL_MAX_V2), the rule before D153.
 */
export const ONB_ELITE_LEVEL_MIN = 4;
export const ONB_ELITE_LEVEL_MAX = 8;
/** Gorrak's highest level with GATES.gorrakLevel off (M3 v2 and before: clamp(L, ONB_ELITE_LEVEL_MIN, 6)). */
export const ONB_ELITE_LEVEL_MAX_V2 = 6;
/** Tolls a rescue costs (spec 2.6). */
export const ONB_RESCUE_TOLLS = 2;
/**
 * Fights of any kind in the guided zone (won, fled or rescued; Gorrak's own excepted) before Gorrak's node opens (D152,
 * changes-m3-v2.md 2.1; GATES.guidedHold). It opens at once when no Quest or Grind node outside the Dimming is left.
 */
export const ONB_ELITE_FIGHTS = 3;
/**
 * Scripted fights (S1-S3) that open Gorrak's node while GATES.guidedHold is off: the D143 gate (content
 * elite.gate.afterScript 's3', retired by D152).
 */
export const ONB_GATE_SCRIPTS = 3;
/**
 * Tolls after Gorrak's fight (or the guide's end) before the first corridor node can dim; then one node a toll, nearest
 * the Shardfall first (D152, changes-m3-v2.md 2.2; GATES.guidedHold).
 */
export const ONB_HOLD_RELEASE = 3;
/**
 * Rescues after which the guide ends (spec 2.6; D147, draft): the ONB_RESCUE_MAX-th rescue still pulls the player back,
 * then the guide ends as SKIP_GUIDE does, so a later death is a normal one.
 */
export const ONB_RESCUE_MAX = 3;
/** Extra wind-ups G8 stays open for after one lands (spec 2.4). */
export const ONB_BEAT_RETRIES = 1;
/**
 * Enemy turn of the guided zone's marked wind-up (S3's Hexer), in place of SIGNATURE_TURN (spec 2.8 item 6; D149,
 * draft): turn 1 is round 2, so a control from the engage round cancels it at round 2's start, in the step of the W press.
 */
export const ONB_WINDUP_TURN = 1;
/** HP share under which G11 / H09 fire (spec 2.4, 3.2). */
export const ONB_POTION_HP = 0.5;
/** HP share under which H32 fires (spec 3.2; UI). */
export const ONB_FLEE_HP = 0.25;
/** G13 / H19: hops from every Road, and tolls until the player's node dims (spec 2.4). */
export const ONB_BELL_HOPS = 3;
export const ONB_BELL_DIM = 4;
/** G12: the Dimming's front this many hops from the player's node opens the beat (spec 2.4 "within 2 hops"; engine name). */
export const ONB_DIM_NEAR_HOPS = 2;
/** G7: fights whose engage round shows the line ("shown once more in the next fight's round 1", spec 2.4; engine name). */
export const ONB_ENGAGE_SHOWS = 2;
/** Coach line: steps a beat's line stays the top line before it yields to the next open beat with a line (spec 2.5, D141). */
export const ONB_LINE_STEPS = 2;
/**
 * Coach line (spec 2.5; Lead 2026-11-14, D150 spirit, draft): beats whose line becomes the top line in any one fight, at
 * most; a further beat whose moment comes in that fight waits for a later one (it stays open). G7 and G9 are exempt.
 */
export const ONB_LINES_PER_FIGHT = 2;
/** Coach line: times a resting line comes back when its trigger fires again, per zone (G12; spec 2.5, D142; D150: 0, was 1: the Dimming line once). */
export const ONB_LINE_RETURNS = 0;
/** UI numbers (spec 3.1-3.2, 2.5): H31's fights won, line length, time on screen, pace, queue. */
export const ONB_AUTOPLAY_AFTER = 5;
export const ONB_HINT_MAX_CHARS = 90;
export const ONB_HINT_MIN_MS = 1500;
export const ONB_HINTS_PER_FIGHT = 2;
export const ONB_QUEUE_MAX = 2;
/** UI number (D142 (3), spec 3.1 draft): showings after which a hint counts as seen, however short each showing was. */
export const ONB_HINT_SHOWS = 2;
/**
 * The Bellwrights' welcome: Echoes once per profile, at the first non-dev run's summary (spec 4.2; = Packed Satchel).
 * legacy.md 4.1, 4.6: LEGACY_WELCOME, paid in Legacy points under GATES.legacy; the old name an alias.
 */
export const LEGACY_WELCOME = 60;
export const ONB_WELCOME_ECHOES = LEGACY_WELCOME;
/** Target ONB1, minutes to leave the guided zone (spec 8). */
export const ONB_GUIDE_MAX_MIN = 15;
/**
 * The beats in spec order (2.4) and the coach line's priority (2.5: Deathblow > wind-up > potion > engage > the rest).
 * D150 follow-up (Lead 2026-11-14, draft): G14-G17, the fight moments with no line before (combo points, resource,
 * Bloodlust, targets), after G6 and before G10 in the priority.
 */
export const ONB_BEATS = ['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8', 'G9', 'G10', 'G11', 'G12', 'G13', 'G14', 'G15', 'G16', 'G17'];
export const ONB_BEAT_PRIORITY = ['G9', 'G8', 'G11', 'G7', 'G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G14', 'G15', 'G16', 'G17', 'G10', 'G12', 'G13'];
/** Profile values of `guide` (spec E6). */
export const ONB_GUIDE_STATES = ['todo', 'done', 'skipped'];

// ---------------------------------------------------------------------------------------------
// Part 6. Legacy (D154-D155; docs/specs/legacy.md 10, draft for owner steering): phase 1, the hero and zones at the
// hero's level, played only while GATES.legacy is on (a run created then carries state.legacy). Names of legacy.md 10
// whose rules.md 13 value differs carry the suffix _HERO here (RING_CL_BASE_HERO, ..., ILVL_MAX_HERO), so both tables
// hold until rules.md is rewritten after the owner's steer. Not built yet (later phases): the Legacy hall, trees from
// level 20, the Armoury, the Camp waves' cap and XP (CAMP_WAVE_MAX, CAMP_WAVE_XP_MULT).
// ---------------------------------------------------------------------------------------------
/** legacy.md 1.1: heroes per class on a profile. */
export const HEROES_PER_CLASS = 1;
/** legacy.md 1.2: the highest hero level. */
export const HERO_MAX_LEVEL = 25;
/** legacy.md 1.2: the power level (the engine's 1-60 level) of hero levels 1-25: round(1 + (H - 1) × 59 / 24). */
export const POWER_OF_LEVEL = [1, 3, 6, 8, 11, 13, 16, 18, 21, 23, 26, 28, 31, 33, 35, 38, 40, 43, 45, 48, 50, 53, 55, 58, 60];
/** legacy.md 1.3: hero XP per level-equivalent (an award of `frac` levels at the hero's power level pays frac × this). */
export const HERO_XP_UNIT = 100;
/** legacy.md 1.4: hero XP from level H to H + 1, H = 1-24 (69 800 in all). */
export const HERO_XP = [2000, 2000, 2050, 2100, 2150, 2250, 2350, 2450, 2550, 2650, 2750, 2850, 2900, 3000, 3100, 3200, 3300, 3400, 3500, 3600, 3750, 3850, 3950, 4100];
/** legacy.md 1.3: hero XP past level 25 that pays LEGACY_PER_LEVEL at the run's end (= HERO_XP[24]). */
export const HERO_XP_AT_MAX = 4100;
/** legacy.md 4.1: Legacy points per hero level gained in the run, and per HERO_XP_AT_MAX XP gained at level 25. */
export const LEGACY_PER_LEVEL = 20;
/** legacy.md 1.6: gold at Set out, × V(power level) (two Healing Draughts at the first vendor; was START_GOLD copper). */
export const START_GOLD_V = 3;
/** legacy.md 1.6: the Wayfarer's kit, an item of this rarity at the hero's power level in every slot (KIT_SLOTS: all ten). */
export const KIT_RARITY = 'common';
/**
 * legacy.md 1.6 (R4-3, demo blind round 4 newcomer s0641; draft): the share of a kit item's stat points in the class's main
 * stat (at least 1 point), the rest Stamina. A common item put all its points in one stat, so the kit carried more of the
 * main stat than found rare and epic gear of its level (hero 4: 24 Intellect against a rare set's 16); at this share a found
 * rare or epic piece of the same level carries 1.6 to 2.5 times the kit's main stat from hero 3 on (hero 1-2: equal, the
 * budgets are 1-2 points).
 */
export const KIT_MAIN_SHARE = 0.4;
/** legacy.md 2.1-2.2: power levels added to zones 1-6's band at arrival (band = clamp(P + ZONE_TIER[z - 1], 1, CL_MAX)). */
export const ZONE_TIER = [-2, -1, 0, 1, 2, 3];
/** legacy.md 2.2: × the damage of every template enemy in zones 1-6 (the Camp: zone 6's), on top of zone danger. */
export const ZONE_TIER_DMG = [1.25, 1.30, 1.35, 1.40, 1.45, 1.50];
/** legacy.md 2.1: levels above the band of rings 0-3 (rules.md RING_CL_BASE 0, 1, 4, 7) and the spread u (RING_CL_SPREAD 3). */
export const RING_CL_BASE_HERO = [0, 0, 1, 2];
export const RING_CL_SPREAD_HERO = 2;
/** legacy.md 2.1: dungeon trash above the band (rules.md DUNGEON_LEVEL_OFFSET 4); its boss DUNGEON_BOSS_LEVEL_OFFSET more. */
export const DUNGEON_LEVEL_OFFSET_HERO = 2;
/** legacy.md 2.1, 5.3: contract level above the zone's band (rules.md CONTRACT_CL_OFFSET 8 of a ten-level band). */
export const CONTRACT_CL_OFFSET_HERO = 2;
/** legacy.md 2.1: the highest content level (was MAX_LEVEL 60): late zones and Oruvath over a level-25 hero sit above 60. */
export const CL_MAX = 66;
/** legacy.md 2.1, 5.6: the highest item level (legacy.md's ILVL_MAX 69; rules.md ILVL_MAX 63). */
export const ILVL_MAX_HERO = 69;
/** legacy.md 2.4: the Camp's level is the hero's power level at arrival + CAMP_TIER (zone 6's tier): its vendor and waves. */
export const CAMP_TIER = 3;
/** legacy.md 5.1: Gorrak's lowest level in the guided zone (rules.md ONB_ELITE_LEVEL_MIN 4). */
export const ONB_ELITE_LEVEL_MIN_HERO = 2;
/**
 * Oruvath at the hero's level (legacy.md 2.4; one block, read only by legacy.js oruvathScale, so the Designer's rework of
 * the fight replaces it in one place): his level LB = P(hero at FIGHT_BOSS) + BOSS_TIER; HP and Shard HP × hpScale(LB) ×
 * min(1, BOSS_HP_LEVEL_BASE + BOSS_HP_LEVEL_STEP × H); every damage of the fight × dmgScale(LB); armour × LB /
 * BOSS_REF_LEVEL; Shards at LB - 2. BOSS_REF_LEVEL is the level his numbers are tuned at (BOSS_LEVEL).
 */
export const BOSS_TIER = 5;
export const BOSS_REF_LEVEL = 62;
export const BOSS_HP_LEVEL_BASE = 0.40;
export const BOSS_HP_LEVEL_STEP = 0.024;

/**
 * Oruvath on the 1-25 scale (legacy.md 2.4.1 and 10, D156, draft; GATES.oruvathLegacy, in a Legacy run). H: the hero's
 * level at FIGHT_BOSS. His and the Shards' HP × hpScale(LB) × BOSS_HP_LEVEL[H - 1] (replaces min(1, BOSS_HP_LEVEL_BASE +
 * BOSS_HP_LEVEL_STEP × H)); every damage of the fight × dmgScale0(LB) (the normal enemy curve with zone danger, without the
 * early factors) × max(BOSS_DMG_LEVEL_MIN, min(BOSS_DMG_LEVEL_MAX, BOSS_DMG_LEVEL_BASE - BOSS_DMG_LEVEL_STEP × H)); the
 * Shards' HP further × SHARD_HP_LEVEL_LOW up to hero level SHARD_HP_RAMP_FROM, linear to 1 at SHARD_HP_RAMP_TO; Final Dark
 * at round min(FINAL_DARK_ROUND_MAX, BOSS_ENRAGE_ROUND + round(FINAL_DARK_LEVEL_STEP × (HERO_MAX_LEVEL - H))). Read only by
 * legacy.js oruvathScale.
 */
// D157 (legacy.md 2.4.2 item 2 and 9, draft): hero 9 1.00 -> 1.08; hero 23 / 24 / 25 0.92 / 0.89 / 0.89 -> 0.93 / 0.92 / 0.92
export const BOSS_HP_LEVEL = [0.50, 0.53, 0.57, 0.61, 0.71, 0.84, 0.87, 0.90, 1.08, 1.12, 1.10, 1.07, 1.07, 1.07, 1.05, 1.03, 1.02, 1.01, 0.99, 0.96, 0.94, 0.94, 0.93, 0.92, 0.92];
export const BOSS_DMG_LEVEL_BASE = 1.40;
export const BOSS_DMG_LEVEL_STEP = 0.021;
export const BOSS_DMG_LEVEL_MIN = 0.90;
export const BOSS_DMG_LEVEL_MAX = 1.20;
export const SHARD_HP_LEVEL_LOW = 0.5;
export const SHARD_HP_RAMP_FROM = 17;
export const SHARD_HP_RAMP_TO = 23;
export const FINAL_DARK_LEVEL_STEP = 1.4;
export const FINAL_DARK_ROUND_MAX = 76;
/**
 * legacy.md 2.4.1 item 7 (D156, draft) and 2.4.2 (D157, draft): the class numbers while GATES.oruvathLegacy is on, in
 * Legacy runs only (D158: GATES.legacy on as well; a level-60 run keeps rules.md's numbers). The SPELL fields named here
 * are getters that read both switches at each use (either off: the values of rules.md).
 * 2.4.1: Frost Lance +15 %, Pyre Comet learnable at power 21 (hero 9), Field Dressing healPct 0.18. 2.4.2: Cinder Storm at
 * power 21 (hero 9), Glacial Tomb at 43 (hero 18), Feign Stillness at 23 (hero 10), Heartseeker Shot at 43 (hero 18) and
 * -5 %, Barbed Arrow's DoT l 0.52, p 0.21 (2.4.1 0.495, 0.20), Open Vein's DoT +15 %.
 */
export const ORUVATH_SPELL = {
  frost_lance: { l: 1.77, p: 0.97 },
  pyre_comet: { lvl: 21 },
  barbed_arrow: { dot: { l: 0.52, p: 0.21 } },
  field_dressing: { healPct: 0.18 },
  cinder_storm: { lvl: 21 },
  glacial_tomb: { lvl: 43 },
  feign_stillness: { lvl: 23 },
  heartseeker_shot: { lvl: 43, b: 13.3, l: 2.85, p: 1.235, w: 1.425 },
  open_vein: { dot: { l: 0.52, p: 0.115 } },
};
/**
 * legacy.md 2.4.2 item 7 (D157, draft): the talent numbers while GATES.oruvathLegacy and GATES.legacy are on (D158; getters as
 * ORUVATH_SPELL). D169 (legacy.md 2.4.3 item 1, draft): Ferocity 0.10 -> 0.045 a rank (the Hunter's hero 24-25 spike with a
 * bought hall; report legacy-hunter-dungeon-2026-11-20 section 4). A level-60 run keeps 0.18.
 */
export const ORUVATH_TALENT = {
  h_a2: { petDmgPct: 0.045 },
};
/**
 * legacy.md 2.4.3 item 2 (D169, draft): Lost Technique I (Hunter) in a Legacy run with the D157 numbers on (GATES.legacy and
 * GATES.oruvathLegacy, D158; legacy.js oruvathRules). The entry `meta` teaches no spell there (`replaces`, Ricochet Bolt, is
 * not taught); while it is owned, from power level `lvl` (Ricochet Bolt's learn level, hero 9 on screen), every Keen Shot
 * (`spell`; a cast, not the opening shot of 7.14) also hits up to `targets` other living enemies, in list order, for `frac`
 * of its hit (Keen Shot's talent bonus included, no crit bonus): spells.js keenRicochet. A level-60 run keeps Ricochet Bolt.
 */
export const KEEN_RICOCHET = { id: 'keen_ricochet', meta: 'sp_h1', spell: 'keen_shot', replaces: 'ricochet_bolt', targets: 2, frac: 0.3, lvl: 20 };
(function gateOruvathNumbers() {
  const bind = (obj, now) => {
    for (const [k, v] of Object.entries(now)) {
      if (v && typeof v === 'object') { bind(obj[k], v); continue; }
      const was = obj[k];
      // D158: Legacy runs only, so both switches (GATES.legacy makes every new run a Legacy run); a level-60 run never reads them
      Object.defineProperty(obj, k, { get: () => (GATES.legacy && GATES.oruvathLegacy ? v : was), enumerable: true, configurable: true });
    }
  };
  for (const [id, now] of Object.entries(ORUVATH_SPELL)) bind(SPELL[id], now);
  for (const [id, now] of Object.entries(ORUVATH_TALENT)) bind(TALENT[id], now);
}());
/**
 * demo.md 3.4 (R3-3, draft; BACKLOG 'Demo blind round 3'): the spell numbers of a demo run (GATES.demo; getters as
 * ORUVATH_SPELL, read at each use). Arcane Ward is learnable from power level 1, so a demo Mage starts with it beside Ember
 * Bolt and Frost Lance (the start camp trains every spell the level allows, legacy.md 1.7): a third choice before the first
 * elite of the guided run. The full game keeps learn level 4 (hero 3).
 */
/**
 * R6-2 (design-2026-12-03-r6.md 2.2-2.3, D201, draft; GATES.rotationDemo, owner question with default yes): Ember Bolt
 * rekindles and Keen Shot reloads for this many rounds in a demo run (cast in round r, ready in round r + 3). 0 turns one off.
 * Measured on the keyhuman bot (design 2.2): at 3 the Mage's top spell falls from 95.6 % to 56.8 %, at 2 only to 66-74 %.
 */
export const EMBER_CD_DEMO = 3;
export const KEEN_CD_DEMO = 3;
/** R6-2 (design 2.2, draft): Thawfire for every demo Mage: Ember Bolt on a Chilled or Frozen target deals this much more (Finer Training: LESSON_MAGE_THAW). */
export const THAW_BASE = 0.25;
export const DEMO_SPELL = {
  arcane_ward: { lvl: 1 },
  // R6-2 (draft; with GATES.rotationDemo, DEMO_SPELL_GATE): the rotation's cooldowns (0: off)
  ember_bolt: { cd: EMBER_CD_DEMO },
  keen_shot: { cd: KEEN_CD_DEMO },
  // demo.md 3.5 (R4-2 item 4, draft): Rime Burst from power level 6 (hero 3; full game 10, hero 5), so the demo Mage gets a
  // new spell at hero 3 as the Rogue and the Hunter do (two each), and a wind-up answer that stops it
  rime_burst: { lvl: 6 },
  // R5-2 A3 (design-2026-12-02-r5.md 2, D188, draft; with GATES.dangerDemo, DEMO_SPELL_GATE): Muzzle Shot from power level 6
  // (hero 3; full game 12, hero 6), so every class has a mid-fight answer to the Deathblow's return (A2) by hero 3
  muzzle_shot: { lvl: 6 },
};
/** R5-2 A3 (draft): the switch a DEMO_SPELL entry needs besides GATES.demo (an entry not named here needs GATES.demo only). */
export const DEMO_SPELL_GATE = { muzzle_shot: 'dangerDemo', ember_bolt: 'rotationDemo', keen_shot: 'rotationDemo' };
/**
 * R7-4a (docs/handoffs/design-2026-12-12-r7.md 2.1, D209, draft; GATES.fightsDemo): the next spells at hero 2 (power level 3)
 * in a demo run: Shadowstep Strike and Throat Jab (Rogue), Rime Burst (Mage), Mark Prey and Muzzle Shot (Hunter). Mend
 * Companion stays at hero 3. Read over DEMO_SPELL (fightsDemo off: DEMO_SPELL's values).
 */
export const DEMO_SPELL_FIGHTS = { shadowstep_strike: { lvl: 3 }, throat_jab: { lvl: 3 }, rime_burst: { lvl: 3 }, mark_prey: { lvl: 3 }, muzzle_shot: { lvl: 3 } };
/**
 * R7-4c (design-2026-12-12-r7.md 2.3, D209, draft; GATES.fightsDemo): the lead enemy. In a demo fight of kind quest or grind
 * whose enemies at the start are all normal (no elite, rare or boss; not the guided zone's overlay fights), the first enemy by
 * archetype in LEAD_ORDER (then the lowest index) is the lead: HP × LEAD_HP_DEMO and the first-meeting wind-up on its turn 2
 * in every fight. Stopping that wind-up, or killing the lead before it, raises the fight's later drops LEAD_LOOT_STEP rarity
 * step (items.js rarityUpChance at 100 %). LEAD_HP_DEMO 2.0 is the design's lever.
 */
export const LEAD_ORDER = ['caster', 'mender', 'skulker', 'brute', 'beast', 'guardian'];
export const LEAD_HP_DEMO = 1.6;
export const LEAD_LOOT_STEP = 1;
(function gateDemoNumbers() {
  const layer = (table, gateOf) => {
    for (const [id, now] of Object.entries(table)) {
      const extra = gateOf(id);
      for (const [k, v] of Object.entries(now)) {
        const d = Object.getOwnPropertyDescriptor(SPELL[id], k);
        const was = d.get ? d.get : (() => d.value);
        Object.defineProperty(SPELL[id], k, { get: () => (GATES.demo && (!extra || GATES[extra]) ? v : was()), enumerable: true, configurable: true });
      }
    }
  };
  layer(DEMO_SPELL, (id) => DEMO_SPELL_GATE[id] || null);
  layer(DEMO_SPELL_FIGHTS, () => 'fightsDemo');
}());
// ---------------- R5-2 A: danger in special fights (docs/handoffs/design-2026-12-02-r5.md 2 and 12, D188, draft) ----------------
// Demo runs with GATES.dangerDemo only (legacy.js dangerDemo); the full game reads none of them.
/**
 * A1: a damaging Deathblow (hit, rend, cleave) is scaled when it enters the track so that its estimate is at least this
 * share of its target's maximum health at the fight's start (track.js deathblowFloor; the entry's `dbScale`).
 */
export const DEATHBLOW_FLOOR = 0.40;
/**
 * A2: an elite's, rare's or dungeon boss's Deathblow comes back every this many turns after SIGNATURE_TURN (turns 2, 6, 10,
 * ...). The design's 3, raised to its lever 4 by the first sim pass (docs/reports/demo-danger-2026-12-02.md: at 3 the Mage
 * died in 24 % of planner runs started at hero 3-4, mostly to dungeon bosses, over DM4's 12 %; at 4, 9 %).
 */
export const DEATHBLOW_REPEAT_TURNS = 4;
/** A2: the hero level (at the fight's start) from which the Deathblow comes back; hero 1-2 keep one Deathblow a fight. */
export const DEATHBLOW_REPEAT_HERO = 3;
/**
 * R5-2b item 0 (D193, draft; the R5-2a hand-off's open question 5): the most damage a STAGGERED status takes off its enemy,
 * however many wind-ups were stopped (STAGGER_DMG a stack, summed, at most this). With the Deathblow's return (A2) an enemy
 * stopped four times was at -120 % and dealt MIN_HIT_DAMAGE. Damage.js windupStack, demo runs with GATES.dangerDemo only.
 */
export const STAGGER_CAP = 0.60;
/**
 * A4: in a demo run whose hero starts at level 1 or 2, an Elite node of zone 1 fewer than this many steps from the hub is
 * never a rare (its rare draw is made, then it takes a template of the elite pool; expedition.js setupExpNode).
 */
export const DEMO_RARE_MIN_STEPS = 3;
/** A4: the highest hero level (at the run's start) for which DEMO_RARE_MIN_STEPS applies. */
export const DEMO_RARE_HERO_MAX = 2;
// ---------------- R5-2b C: the zone 2 finale (docs/handoffs/design-2026-12-02-r5.md 4 and 12, D188, draft) ----------------
// Demo runs with GATES.finaleDemo only (legacy.js finaleDemo); the full game reads none of them.
/**
 * C1: fights won in zone DEMO_LAST_ZONE (state.demoWins) after which every way out of it (a Road, the Bell) starts the finale
 * fight first; its win is a fight won there too, so the demo end (DEMO_END_WINS) is reached by winning it.
 */
export const DEMO_FINALE_OPEN_WINS = 2;
/** C2: × the HP of the finale boss (made as the dungeon boss variant, VARIANT.dboss): about a zone 2 rare's health. */
export const FINALE_HP_MULT = 0.80;
/**
 * C2 lever: × his HP in a profile's first run (its `runs` 0). Applied after the sim pass of docs/reports/demo-r5-2b-2026-12-03.md:
 * the greedy bot's first-run win rate was under FINALE_FIRST_WIN_MIN (45 %).
 */
export const FINALE_HP_FIRST = 0.80;
/**
 * C2 Rogue lever (R5-2c, D195 item 2, draft): × the finale boss's HP when the hero is a Rogue. The sim's Rogue was the one
 * class still over DM4's 12 % in the finale (greedy, runs started at hero 1-2: no companion, no ward, the longest fights):
 * 20.5 % without it, 15.1 % at 0.80, 9.6 % at 0.65 (docs/reports/demo-r5-2b-2026-12-03.md, R5-2c).
 */
export const FINALE_HP_ROGUE = 0.65;
/**
 * R5-2d Mage lever (D197 item 1, draft; demo runs with GATES.dangerDemo): × the HP of zone DEMO_LAST_ZONE's dungeon boss
 * (Mawgrim of the Locks) when the hero is a Mage whose run started at hero level MAWGRIM_MAGE_HEROES[0]-[1]. The planner's
 * Mage at hero 3-4 died in 15.7 % of runs, most to Mawgrim: 8.5 % at 0.95 (6.5 % at 0.90 and 0.80, which move the
 * one-button Mage's cell 6.6 and 15.1 pp; 0.95 moves every other cell at most 2.6 pp; docs/reports/demo-r5-2b-2026-12-03.md, R5-2d).
 */
export const MAWGRIM_HP_MAGE = 0.95;
export const MAWGRIM_MAGE_HEROES = [3, 4];
/**
 * R6-1 item 2 (draft; the UI's Autoplay "fights and walking", R.walkAction): walking never enters an unbeaten dungeon whose
 * boss, or an elite, more than this many power levels above the hero (blind round 6: a level 2 hero walked into Warden Belk;
 * the walking sim died to Mawgrim, boss level 5, at power 3 in 34 of 61 Rogue runs at hero 1-2).
 */
export const WALK_SPECIAL_GAP = 1;
/** C2 (R5-2c, D195 call 2, draft): the finale's kill XP is that of this enemy kind (an elite's), not a dungeon boss's. */
export const FINALE_XP_AS = 'elite';
/** R6-3 (design-2026-12-03-r6.md 3.2, D201, draft; GATES.finaleLevelDemo): from this hero level Gulmar plays at the hero's power level. */
export const FINALE_LEVEL_FROM_HERO = 5;
/** R6-3 (draft): the Mudlings then play this many power levels below the hero. */
export const FINALE_ADD_LAG = 1;
/**
 * R6-3 Mage lever (design 3.2, draft; applied in D205): × Gulmar's HP for a Mage under the rule above. Without it the walking
 * bot's Mage died in 13.2 % of runs started at hero 3-4 (all to Gulmar); at 0.85: walk 4.4 % (h3-4) and 4.2 % (h5-7), planner
 * 2.3 %, greedy 9.8 % (docs/reports/demo-r5-2b-2026-12-03.md, R6-2/3 and D205).
 */
export const FINALE_HP_MAGE_HIGH = 0.85;
/** C2: Legacy points of a won finale (the summary's line `finale`, "Finale won"). */
export const FINALE_LEGACY = 10;
/** C3: STAGGERED stacks the finale boss starts with when the zone's dungeon (the Sunken Weir) was cleared in this run. */
export const FINALE_WEIR_STAGGER = 1;
/** DM12 (design 7.1): the finale's first-run win rate, planner and greedy, at least (the measure's target; read by the sim). */
export const FINALE_FIRST_WIN_MIN = 0.85;
// ---------------- R5-2b B: a demo hall that changes play (docs/handoffs/design-2026-12-02-r5.md 3 and 12, D188, draft) ----------------
// Demo runs with GATES.hallDemo only (legacy.js hallDemo); the full game's hall (META_HERO) never lists these entries. Ids and
// constants keep the design's working names (Hushbell, Second Lesson, Bearing Stone; design section 12 allows it); shown names
// are the content review's: Stillchime, Finer Training (Cut Short, Thawfire, Pounce), Style Token and its six Bearings.
/** B0: the three new demo hall entries (rank I only); `item`: the consumable a run starts with; prices 60 / 70 / 80. */
export const META_DEMO = {
  hushbell: { id: 'hushbell', name: 'Stillchime', kind: 'start kit', ranks: 1, costs: [60], req: [], item: 'hushbell' },
  lesson: { id: 'lesson', name: 'Finer Training', kind: 'skill', ranks: 1, costs: [70], req: [] },
  bearing: { id: 'bearing', name: 'Style Token', kind: 'skill', ranks: 1, costs: [80], req: [] },
};
/** B1: Stillchime rings this many times a zone (refilled on each zone's arrival). */
export const HUSHBELL_CHARGES = 1;
/** B1: the item bar slot Stillchime starts a run on (index; the bar's keys are 8, 9, 0: slot 1 is key 9). */
export const HUSHBELL_SLOT = 1;
/** B2 Cut Short (Rogue, Finer Training): Throat Jab that stops a wind-up gives this many combo points ... */
export const LESSON_ROGUE_CP = 1; // R5-2c (D195 call 3): was 2
/** ... and its cooldown restarts this many rounds shorter. */
export const LESSON_ROGUE_CD = 2;
/** B2 Thawfire (Mage): Ember Bolt on a Chilled or Frozen target deals this much more and ends the Chill and the freeze. */
export const LESSON_MAGE_THAW = 0.50;
/** B2 Pounce (Hunter): when Muzzle Shot or Lay Trap stops a wind-up, the companion's next attack deals this much more. */
export const LESSON_HUNTER_POUNCE = 1.00;
/** B3 Bearing of the Fleet Hand (Rogue): × Ambush's damage. */
export const BEARING_KNIFE_MULT = 1.5;
/** B3 Bearing of the Wile (Rogue): Sap holds this many more turns ... */
export const BEARING_VEIL_SAP = 1;
/** B3 Bearing of the Flare (Mage): Gathered Power holds this many more spells. */
export const BEARING_PYRE_SPELLS = 1;
/** B3 Bearing of the Glaze (Mage): Binding Glyph also Chills every enemy for this many of its turns. */
export const BEARING_RIME_CHILL = 2;
/** B3 Bearing of the Leash (Hunter): Send the Pet leads this many more turns ... */
export const BEARING_PACK_TURNS = 1;
/** ... and the companion deals this much more for the rest of that fight. */
export const BEARING_PACK_DMG = 0.10;
/** B3 Bearing of the Pitfall (Hunter): Lay Trap stuns this many more turns. */
export const BEARING_SNARE_STUN = 1;
/** B3: the six Bearings: class, the engage option each changes, attack- or control-first. */
export const BEARING = {
  knife: { id: 'knife', cls: 'rogue', name: 'Bearing of the Fleet Hand', option: 'ambush', kind: 'attack' },
  veil: { id: 'veil', cls: 'rogue', name: 'Bearing of the Wile', option: 'sap', kind: 'control' },
  pyre: { id: 'pyre', cls: 'mage', name: 'Bearing of the Flare', option: 'gather_power', kind: 'attack' },
  rime: { id: 'rime', cls: 'mage', name: 'Bearing of the Glaze', option: 'binding_glyph', kind: 'control' },
  pack: { id: 'pack', cls: 'hunter', name: 'Bearing of the Leash', option: 'send_pet', kind: 'attack' },
  snare: { id: 'snare', cls: 'hunter', name: 'Bearing of the Pitfall', option: 'lay_trap', kind: 'control' },
};
/** B3: each class's two Bearings, attack-first then control-first; the control one is autoplay's pick and the first default. */
export const BEARINGS = { rogue: ['knife', 'veil'], mage: ['pyre', 'rime'], hunter: ['pack', 'snare'] };
/**
 * B2: each class's Finer Training lesson (names by the content review, design section 12): its event id (`lesson` events),
 * name, the spell it changes, and for Pounce the engage option that also triggers it (Lay Trap; its Disrupt too).
 */
export const LESSON = {
  rogue: { id: 'cut_short', name: 'Cut Short', spell: 'throat_jab' },
  mage: { id: 'thawfire', name: 'Thawfire', spell: 'ember_bolt' },
  hunter: { id: 'pounce', name: 'Pounce', spell: 'muzzle_shot', option: 'lay_trap' },
};

// ---------------------------------------------------------------------------------------------
// Part 7. Legacy Economy v2 (D159; docs/specs/legacy.md 4.7 and its section 10 rows marked 4.7, draft), played only while
// GATES.economyV2 is on and only in a Legacy run (state.legacy; D158: a level-60 run keeps every value above).
// ---------------------------------------------------------------------------------------------
/** legacy.md 4.7 E1: Legacy points per camp point kept at the run's end, Legacy runs (level-60 runs: LEGACY_PER_PREP_POINT). */
export const LEGACY_PER_PREP_POINT_HERO = 0;
/** legacy.md 4.7 E1: Legacy points per zone left (Road or Bell), Legacy runs (level-60 runs: LEGACY_PER_ZONE 7.5). */
export const LEGACY_PER_ZONE_HERO = 10;
/**
 * legacy.md 4.7 E2: every Legacy XP award is round(HERO_XP_UNIT × frac × (1 + XP_ZONE_STEP × max(0, CL - Z)) × (1 +
 * xpPctMods)), Z the level of the place it is earned (legacy.js xpRef); contracts and Gorrak's bounty at CL - Z =
 * CONTRACT_CL_OFFSET_HERO. No xpCurve ratio, no diffMod.
 */
export const XP_ZONE_STEP = 0.10;
/**
 * legacy.md 4.7 E3: power levels per power level above 1 that zones 1-6 trail the hero: band - round(lag × (P - 1)).
 * D180 (owner 2026-11-26, draft numbers): zones 1-2 trail the hero about 2 levels per 3 hero levels, ZONE_LAG + 0.33 for
 * zones 1-2 (was [0.15, 0, ...]; the 2-per-3 arm of report demo-carryover-2026-11-26); zones 3-6 unchanged.
 */
export const ZONE_LAG = [0.48, 0.33, 0, 0, 0, 0];
/** legacy.md 4.7 E4: HERO_XP with levels 1-3 at 1800 / 1850 / 1900 (was 2000 / 2000 / 2050); 69 300 in all. */
export const HERO_XP_ECON2 = [1800, 1850, 1900, ...HERO_XP.slice(3)];
/**
 * demo.md 3.5 (R4-2 item 4, draft): the hero XP table of a demo run (GATES.demo with GATES.economyV2): level 2 at
 * DEMO_HERO_XP_FIRST (900), so the first level-up lands inside zone 1 of the guided first run (the guided zone pays about
 * 1 150-1 250 hero XP, Gorrak's win about 950-1 050 of it), and the 900 moved to level 2 -> 3; from level 3 on (cumulative 3 650 at level 3) the table is HERO_XP_ECON2, so the
 * minutes to hero 7 stay (DM1).
 */
export const DEMO_HERO_XP_FIRST = 900;
export const HERO_XP_DEMO = HERO_XP_ECON2.map((x, i) => (i === 0 ? DEMO_HERO_XP_FIRST : i < HERO_MAX_DEMO - 1 ? x + (HERO_XP_ECON2[0] - DEMO_HERO_XP_FIRST) / (HERO_MAX_DEMO - 2) : x));
/**
 * legacy.md 4.7 E5 hall v3d (D167, draft): Vigor of the Line's max HP by rank (rank I, rank II), front-loaded; a profile
 * at rank r has the sum of the first r values (+0.03, then +0.04 in all). Was +0.01 a rank under the v2 hall.
 */
export const HALL_VIGOR_PCT = [0.03, 0.01];
/** legacy.md 4.7 E5 hall v3d (D167, draft): Edge of the Line's Power by rank (rank I, rank II); +0.02, then +0.03 in all. */
export const HALL_EDGE_PCT = [0.02, 0.01];
/** legacy.md 4.7 E5 hall v3d (D167, draft): Deeper Pockets' bag slots (one rank; was 4). */
export const HALL_POCKETS_SLOTS = 8;
/**
 * legacy.md 4.2 and 4.7 E5 (draft): the Legacy hall a version 3 profile is sold under GATES.economyV2: the 13 entries of
 * 4.2 (the per-class techniques are six ids) at the E5 prices (hall v3d, D167: Deeper Pockets 50, Stormhawk 90; the rest
 * as the v2 hall), with the effects of 4.2 except the v3d stat ranks and pockets: Vigor HALL_VIGOR_PCT and Edge
 * HALL_EDGE_PCT (a list, the value of each rank; nodes.js metaFromProfile sums the ranks owned), Quick Study +0.05 XP per
 * rank, two ranks each; Deeper Pockets one rank of HALL_POCKETS_SLOTS bag slots. Same ids and fields as META, so the
 * engine's readers take either table (a number field is per rank, a list field by rank); needs (req) as META. The rest of
 * META (Keen Lineage, Prospector, Heirloom Blade, Trainer's Ledger, Scout's Eye, Alchemist's Notes, the Cache, the Relics,
 * Ancestral Insight) is retired from the hall (4.6): not sold, and a rank stored on the profile has no effect in a Legacy
 * run. A profile that bought under the v2 prices keeps its ranks and plays the v3d effects; no refund (legacy.md 4.7 E5,
 * D167 refund note).
 */
const hall = (id, costs, more = {}) => [id, { ...META[id], ranks: costs.length, costs, ...more }];
export const META_HERO = Object.fromEntries([
  hall('satchel', [50]),
  hall('pockets', [50], { slots: HALL_POCKETS_SLOTS }),
  hall('quartermaster', [70, 110]),
  hall('cartographer', [60]),
  hall('old_hand', [70]),
  hall('swift_boots', [100]),
  hall('vigor', [70, 130], { hpPct: HALL_VIGOR_PCT }),
  hall('edge', [70, 130], { powerPct: HALL_EDGE_PCT }),
  hall('quick_study', [80, 140], { xpPct: 0.05 }),
  hall('second_breath', [200]),
  hall('sp_r1', [120]), hall('sp_m1', [120]), hall('sp_h1', [120]),
  hall('sp_r2', [200]), hall('sp_m2', [200]), hall('sp_h2', [200]),
  hall('stormhawk', [90]),
  hall('oaths', [0]),
]);
/**
 * legacy.md 4.3, 4.4 and 4.7 E5 (draft): the level-20 wing, from hero level TREE_OPEN_LEVEL: the second and third talent
 * tree per hero, and the Armoury once. Not sold yet: phases 4-5 (legacy.md 7.1) build what they open.
 */
export const TREE_OPEN_LEVEL = 20;
export const TREE_OPEN_COST = [250, 300];
export const ARMOURY_COST = 150;
