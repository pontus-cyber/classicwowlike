// Content table: enemy ability templates (rules.md 12, 7.6). Plain data only (Content Designer).
// R5-2b C (docs/handoffs/design-2026-12-02-r5.md 4 and 12, D188, draft names): the zone 2 finale's three abilities
// (ab_z2_gulmar_*: Drink the Lamps, his Deathblow; Black Undertow, his turn-4 wind-up; Call the Mudlings at half health).
export const ABILITIES = {
 "ab_z1_gorrak_heavy_blow": {
  "id": "ab_z1_gorrak_heavy_blow",
  "template": "heavy_blow",
  "name": "Threshing Blow",
  "pct": 1.9,
  "cd": 3
 },
 "ab_z1_marrow_curse": {
  "id": "ab_z1_marrow_curse",
  "template": "curse",
  "name": "Rot-in-the-Seed",
  "cd": 4
 },
 "ab_z1_marrow_lament": {
  "id": "ab_z1_marrow_lament",
  "template": "dark_cast",
  "name": "Lament of Straw",
  "pct": 2,
  "cd": 4
 },
 "ab_z1_thistlewick_self_heal": {
  "id": "ab_z1_thistlewick_self_heal",
  "template": "self_heal",
  "name": "Nightbloom Poultice",
  "pct": 0.18,
  "cd": 5
 },
 "ab_z1_thistlewick_rend": {
  "id": "ab_z1_thistlewick_rend",
  "template": "rend",
  "name": "Thorn Lash",
  "pct": 0.65,
  "tickPct": 0.2,
  "cd": 3
 },
 "ab_z1_belk_heavy_blow": {
  "id": "ab_z1_belk_heavy_blow",
  "template": "heavy_blow",
  "name": "Ledger-Breaker",
  "pct": 2,
  "cd": 3
 },
 "ab_z1_belk_rend": {
  "id": "ab_z1_belk_rend",
  "template": "rend",
  "name": "Distraint Chain",
  "pct": 0.65,
  "tickPct": 0.2,
  "cd": 3
 },
 "ab_z2_bargh_heavy_blow": {
  "id": "ab_z2_bargh_heavy_blow",
  "template": "heavy_blow",
  "name": "Tidefall Slam",
  "pct": 1.8,
  "cd": 3
 },
 "ab_z2_sisel_dark_cast": {
  "id": "ab_z2_sisel_dark_cast",
  "template": "dark_cast",
  "name": "Choking Mist",
  "pct": 2.1,
  "cd": 4
 },
 "ab_z2_gloam_eel_rend": {
  "id": "ab_z2_gloam_eel_rend",
  "template": "rend",
  "name": "Venom Fangs",
  "pct": 0.7,
  "tickPct": 0.2,
  "cd": 3
 },
 "ab_z2_gloam_eel_cleave_all": {
  "id": "ab_z2_gloam_eel_cleave_all",
  "template": "cleave_all",
  "name": "Thrashing Coils",
  "pct": 0.85,
  "cd": 3
 },
 "ab_z2_mawgrim_heavy_blow": {
  "id": "ab_z2_mawgrim_heavy_blow",
  "template": "heavy_blow",
  "name": "Flood Hammer",
  "pct": 2,
  "cd": 4
 },
 "ab_z2_mawgrim_self_heal": {
  "id": "ab_z2_mawgrim_self_heal",
  "template": "self_heal",
  "name": "Draw the Tide",
  "pct": 0.18,
  "cd": 5
 },
 "ab_z2_gulmar_drink": {
  "id": "ab_z2_gulmar_drink",
  "template": "heavy_blow",
  "name": "Drink the Lamps",
  "pct": 1.9,
  "cd": 3
 },
 "ab_z2_gulmar_undertow": {
  "id": "ab_z2_gulmar_undertow",
  "template": "cleave_all",
  "name": "Black Undertow",
  "pct": 0.8,
  "cd": 3
 },
 "ab_z2_gulmar_mudlings": {
  "id": "ab_z2_gulmar_mudlings",
  "template": "summon",
  "name": "Call the Mudlings",
  "count": 2
 },
 "ab_z3_tavrik_heavy_blow": {
  "id": "ab_z3_tavrik_heavy_blow",
  "template": "heavy_blow",
  "name": "Cairn-Splitter",
  "pct": 2,
  "cd": 4
 },
 "ab_z3_urseth_dark_cast": {
  "id": "ab_z3_urseth_dark_cast",
  "template": "dark_cast",
  "name": "Stormbolt",
  "pct": 2.2,
  "cd": 4
 },
 "ab_z3_mawra_self_shield": {
  "id": "ab_z3_mawra_self_shield",
  "template": "self_shield",
  "name": "Shieldwall",
  "pct": 0.22,
  "cd": 5
 },
 "ab_z3_grey_stag_cleave_all": {
  "id": "ab_z3_grey_stag_cleave_all",
  "template": "cleave_all",
  "name": "Antler Sweep",
  "pct": 0.9,
  "cd": 3
 },
 "ab_z3_grey_stag_heavy_blow": {
  "id": "ab_z3_grey_stag_heavy_blow",
  "template": "heavy_blow",
  "name": "Rutting Charge",
  "pct": 1.9,
  "cd": 3
 },
 "ab_z3_king_aldrec_heavy_blow": {
  "id": "ab_z3_king_aldrec_heavy_blow",
  "template": "heavy_blow",
  "name": "Crown-Breaker",
  "pct": 2.1,
  "cd": 4
 },
 "ab_z3_king_aldrec_cleave_all": {
  "id": "ab_z3_king_aldrec_cleave_all",
  "template": "cleave_all",
  "name": "Royal Sweep",
  "pct": 0.85,
  "cd": 3
 },
 "ab_z4_kharun_heavy_blow": {
  "id": "ab_z4_kharun_heavy_blow",
  "template": "heavy_blow",
  "name": "Imperial Smite",
  "pct": 2.1,
  "cd": 4
 },
 "ab_z4_nesret_dark_cast": {
  "id": "ab_z4_nesret_dark_cast",
  "template": "dark_cast",
  "name": "Sun-Glyph",
  "pct": 2.3,
  "cd": 4
 },
 "ab_z4_tazem_rend": {
  "id": "ab_z4_tazem_rend",
  "template": "rend",
  "name": "Dune Fang",
  "pct": 0.75,
  "tickPct": 0.22,
  "cd": 3
 },
 "ab_z4_gilded_queen_cleave_all": {
  "id": "ab_z4_gilded_queen_cleave_all",
  "template": "cleave_all",
  "name": "Brood Sweep",
  "pct": 0.9,
  "cd": 3
 },
 "ab_z4_gilded_queen_summon": {
  "id": "ab_z4_gilded_queen_summon",
  "template": "summon",
  "name": "Call the Brood",
  "count": 2
 },
 "ab_z4_pharan_self_shield": {
  "id": "ab_z4_pharan_self_shield",
  "template": "self_shield",
  "name": "Eternal Vigil",
  "pct": 0.25,
  "cd": 5
 },
 "ab_z4_pharan_heavy_blow": {
  "id": "ab_z4_pharan_heavy_blow",
  "template": "heavy_blow",
  "name": "Pillar Fall",
  "pct": 1.9,
  "cd": 4
 },
 "ab_z4_ammeset_dark_cast": {
  "id": "ab_z4_ammeset_dark_cast",
  "template": "dark_cast",
  "name": "Sunbrand",
  "pct": 2.3,
  "cd": 4
 },
 "ab_z4_ammeset_self_heal": {
  "id": "ab_z4_ammeset_self_heal",
  "template": "self_heal",
  "name": "Sacred Flame",
  "pct": 0.18,
  "cd": 5
 },
 "ab_z5_varis_heavy_blow": {
  "id": "ab_z5_varis_heavy_blow",
  "template": "heavy_blow",
  "name": "Graveblade",
  "pct": 2.1,
  "cd": 4
 },
 "ab_z5_wenlith_dark_cast": {
  "id": "ab_z5_wenlith_dark_cast",
  "template": "dark_cast",
  "name": "Keening Wail",
  "pct": 2.4,
  "cd": 4
 },
 "ab_z5_grimmel_self_shield": {
  "id": "ab_z5_grimmel_self_shield",
  "template": "self_shield",
  "name": "Barkwall",
  "pct": 0.22,
  "cd": 5
 },
 "ab_z5_pale_hunter_rend": {
  "id": "ab_z5_pale_hunter_rend",
  "template": "rend",
  "name": "Silver Arrow",
  "pct": 0.75,
  "tickPct": 0.22,
  "cd": 3
 },
 "ab_z5_pale_hunter_dark_cast": {
  "id": "ab_z5_pale_hunter_dark_cast",
  "template": "dark_cast",
  "name": "Horn of the Hunt",
  "pct": 2.2,
  "cd": 4
 },
 "ab_z5_black_doe_heavy_blow": {
  "id": "ab_z5_black_doe_heavy_blow",
  "template": "heavy_blow",
  "name": "Antler Rush",
  "pct": 1.9,
  "cd": 3
 },
 "ab_z5_black_doe_self_heal": {
  "id": "ab_z5_black_doe_self_heal",
  "template": "self_heal",
  "name": "Sap Blessing",
  "pct": 0.17,
  "cd": 5
 },
 "ab_z5_father_vael_dark_cast": {
  "id": "ab_z5_father_vael_dark_cast",
  "template": "dark_cast",
  "name": "Black Benediction",
  "pct": 2.4,
  "cd": 4
 },
 "ab_z5_father_vael_curse": {
  "id": "ab_z5_father_vael_curse",
  "template": "curse",
  "name": "Writ of Excommunion",
  "cd": 4
 },
 "ab_z6_skarn_heavy_blow": {
  "id": "ab_z6_skarn_heavy_blow",
  "template": "heavy_blow",
  "name": "Magma Fist",
  "pct": 2.2,
  "cd": 4
 },
 "ab_z6_kaelith_dark_cast": {
  "id": "ab_z6_kaelith_dark_cast",
  "template": "dark_cast",
  "name": "Firestorm",
  "pct": 2.5,
  "cd": 4
 },
 "ab_z6_drathor_rend": {
  "id": "ab_z6_drathor_rend",
  "template": "rend",
  "name": "Searing Cut",
  "pct": 0.8,
  "tickPct": 0.25,
  "cd": 3
 },
 "ab_z6_ember_drake_cleave_all": {
  "id": "ab_z6_ember_drake_cleave_all",
  "template": "cleave_all",
  "name": "Tail Sweep",
  "pct": 0.95,
  "cd": 3
 },
 "ab_z6_ember_drake_dark_cast": {
  "id": "ab_z6_ember_drake_dark_cast",
  "template": "dark_cast",
  "name": "Inferno Breath",
  "pct": 2.4,
  "cd": 4
 },
 "ab_z6_stone_matron_self_shield": {
  "id": "ab_z6_stone_matron_self_shield",
  "template": "self_shield",
  "name": "Glassplate",
  "pct": 0.25,
  "cd": 5
 },
 "ab_z6_stone_matron_heavy_blow": {
  "id": "ab_z6_stone_matron_heavy_blow",
  "template": "heavy_blow",
  "name": "Mountain Fall",
  "pct": 2,
  "cd": 4
 },
 "ab_z6_karth_heavy_blow": {
  "id": "ab_z6_karth_heavy_blow",
  "template": "heavy_blow",
  "name": "Anvil Strike",
  "pct": 2.2,
  "cd": 4
 },
 "ab_z6_karth_cleave_all": {
  "id": "ab_z6_karth_cleave_all",
  "template": "cleave_all",
  "name": "Molten Wave",
  "pct": 0.9,
  "cd": 3
 },
 "ab_z1_hobb_tollwright_tollhook": {
  "id": "ab_z1_hobb_tollwright_tollhook",
  "template": "rend",
  "name": "Toll Hook",
  "pct": 0.75,
  "tickPct": 0.22,
  "cd": 3
 },
 "ab_z1_hobb_tollwright_receipt": {
  "id": "ab_z1_hobb_tollwright_receipt",
  "template": "heavy_blow",
  "name": "Final Receipt",
  "pct": 1.8,
  "cd": 3
 },
 "ab_z1_mildew_warden_husk": {
  "id": "ab_z1_mildew_warden_husk",
  "template": "self_shield",
  "name": "Blight Husk",
  "pct": 0.24,
  "cd": 5
 },
 "ab_z1_mildew_warden_haymaker": {
  "id": "ab_z1_mildew_warden_haymaker",
  "template": "heavy_blow",
  "name": "Rotting Haymaker",
  "pct": 1.9,
  "cd": 4
 },
 "ab_z2_skerrow_barb": {
  "id": "ab_z2_skerrow_barb",
  "template": "rend",
  "name": "Reed Barb",
  "pct": 0.7,
  "tickPct": 0.2,
  "cd": 3
 },
 "ab_z2_skerrow_pole_sweep": {
  "id": "ab_z2_skerrow_pole_sweep",
  "template": "cleave_all",
  "name": "Pole Sweep",
  "pct": 0.85,
  "cd": 3
 },
 "ab_z2_wrenna_peat": {
  "id": "ab_z2_wrenna_peat",
  "template": "self_heal",
  "name": "Peat Poultice",
  "pct": 0.17,
  "cd": 5
 },
 "ab_z2_wrenna_whisper": {
  "id": "ab_z2_wrenna_whisper",
  "template": "dark_cast",
  "name": "Drowning Whisper",
  "pct": 2.1,
  "cd": 4
 },
 "ab_z3_kell_hamstring": {
  "id": "ab_z3_kell_hamstring",
  "template": "rend",
  "name": "Hamstring Cut",
  "pct": 0.75,
  "tickPct": 0.22,
  "cd": 3
 },
 "ab_z3_kell_raiders_sweep": {
  "id": "ab_z3_kell_raiders_sweep",
  "template": "cleave_all",
  "name": "Raider's Sweep",
  "pct": 0.9,
  "cd": 3
 },
 "ab_z3_hesk_rain_mercy": {
  "id": "ab_z3_hesk_rain_mercy",
  "template": "self_heal",
  "name": "Rainfall Mercy",
  "pct": 0.17,
  "cd": 5
 },
 "ab_z3_hesk_thunder_verse": {
  "id": "ab_z3_hesk_thunder_verse",
  "template": "dark_cast",
  "name": "Thunder Verse",
  "pct": 2.2,
  "cd": 4
 },
 "ab_z4_qatheb_noon_balm": {
  "id": "ab_z4_qatheb_noon_balm",
  "template": "self_heal",
  "name": "Noon Balm",
  "pct": 0.17,
  "cd": 5
 },
 "ab_z4_qatheb_noon_verdict": {
  "id": "ab_z4_qatheb_noon_verdict",
  "template": "dark_cast",
  "name": "Noonday Verdict",
  "pct": 2.3,
  "cd": 4
 },
 "ab_z5_weeping_chandler_wax_mending": {
  "id": "ab_z5_weeping_chandler_wax_mending",
  "template": "self_heal",
  "name": "Wax Mending",
  "pct": 0.17,
  "cd": 5
 },
 "ab_z5_weeping_chandler_candle_dirge": {
  "id": "ab_z5_weeping_chandler_candle_dirge",
  "template": "dark_cast",
  "name": "Dirge of Candles",
  "pct": 2.3,
  "cd": 4
 },
 "ab_z6_karrith_absolution": {
  "id": "ab_z6_karrith_absolution",
  "template": "self_heal",
  "name": "Ash Absolution",
  "pct": 0.17,
  "cd": 5
 },
 "ab_z6_karrith_pyre_verdict": {
  "id": "ab_z6_karrith_pyre_verdict",
  "template": "dark_cast",
  "name": "Pyre Verdict",
  "pct": 2.4,
  "cd": 4
 }
};
