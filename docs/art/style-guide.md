# Lantern Gouache style guide

Status: **draft** (UI/UX & Visual Engineer, 2026-12-02; art overhaul stage A0, docs/specs/art-overhaul.md; section 7 rewritten for what stage A1 built; section 2.5 and the new section 13 for stage A4, 2026-12-03; section 14, motion and feedback, for stage A5 (open questions and constants now 15 and 16), 2026-12-03). The direction is the owner's (D120, D184). The rules and numbers here are for the Lead to approve at the end of A0 and for the owner to steer at any time (D121). Every later stage (A1-A8) draws by this file; a stage that needs a rule changed changes it here in the same commit.

Claims are tagged as in docs/README.md: [stated], [source], [inference], [assumption]. "In code" marks a number the game already uses (the file is named); "proposed" marks a number that the named stage sets when it builds it. Every number is also in the table in section 16.

A one-page picture of sections 2 and 7: `docs/art/overhaul/a0/style-guide-sheet.png`.

## 1. Fixed rules

1. Direction A, Lantern Gouache: a storybook painted in opaque gouache at dusk; a limited earthy palette; one warm low light against cool distance [source: docs/art/README.md 3A; D120, D184].
2. **Red is danger's alone** (D120). The madder family means "this will hurt you": the Deathblow, LETHAL, MAIMED and the danger icons. No actor, prop, button, health bar, target ring or spell uses red.
3. **The HUD keeps today's dark panels** (D129). Lantern changes what is painted on the canvas and the paints on the panels, not the panel style. The zone map is the paper chart (D129).
4. Everything is drawn in code (canvas, SVG, CSS) inside the one game.html: no image or font files from outside, nothing paid, system font stacks only. Every shape, name and drawing is original [source: docs/README.md; D184].
5. Motion is smooth: actors are drawn from their pose every frame, never as stepped sprites (D184, the proof slice's default for its question 2). Lit edge and grain as the proof slice showed them; the hatched paper map with a compass rose (D184 defaults).
6. R1-R9 (docs/art/README.md 6) are the acceptance bar of every stage. R9: no stage raises the median frame time of a fight by more than 2 ms (`qa/browser/frame-time.mjs`).
7. Until A7 Lantern is behind `?art=lantern` and the Dev menu switch (World > Look); with it off the game looks exactly as today.

## 2. Palette

### 2.1 Paints

The tokens are in `src/ui/tokens.css`, block `:root[data-art="lantern"]`. Art code reads them by name; it does not write new hex values for these roles. `qa/docs/style-guide.test.mjs` keeps this table and tokens.css equal.

| Token | Hex | Name | Use | Never |
|---|---|---|---|---|
| `--lg-dusk` | `#27313b` | dusk slate | Far sky, cool distance, night; the Rogue's cloth | Danger |
| `--lg-fen` | `#5d7a5a` | fen green | Zone 2 land and reedfolk, leaves in shade | Danger, the Dimming |
| `--lg-moss` | `#8a9a5b` | moss | Zone 1 fields and leaves; the Hunter's tunic | |
| `--lg-ochre` | `#d9a441` | ochre | Trims and buckles, gold, the primary button, warm accents | Warnings |
| `--lg-lantern` | `#f2c56b` | lantern | The key light, the selected-target ring, highlights, the Mage's orb | Danger |
| `--lg-paper` | `#f1e3c0` | paper | Cards and the chart, text on dark, the cores of spell effects | Large dark-scene areas |
| `--lg-umber` | `#3d2c20` | umber board | Wood, leather, earth, ground shadows | |
| `--lg-ink` | `#2b2118` | ink | Lines on paper only (chart, cards, flat warnings); the deepest values | Outlines round painted shapes |
| `--lg-water` | `#4f8a8b` | water | Water, mana, verdigris, answers to a wind-up | |
| `--lg-madder` | `#b8432f` | madder red (reserved) | Danger only: the Deathblow banner and ground stroke, LETHAL, MAIMED, danger icons | Anything else |
| `--lg-violet` | `#6b4fa0` | Dimming violet (reserved) | The Dimming, Shardfall, Shardspawn, the Unlit Star (the Nocturne language, docs/art/README.md 4) | Anything else |

### 2.2 Three values per paint

Every painted colour is used in three values, set by the scene's key light (section 3) [in code: art-actors.js `tones()`]:

| Value | How it is made | Where |
|---|---|---|
| base | The colour itself | The middle of a shape |
| edge | Base darkened 30 %, then mixed 30 % toward the key's shadow colour (elite, rare, dungeon boss: 46 % and 40 %) | The side away from the light |
| lit | Base lightened 16 %, then mixed 45 % toward the key's lit colour | The side toward the light |
| far | Base darkened 20 %, then mixed 18 % toward the key's shadow colour | A limb or ear behind the body (no lit edge) |

### 2.3 Key lights (one per scene)

`x` is where the light stands, in viewport widths.

| Scene | Key | x | Lit colour | Shadow colour |
|---|---|---|---|---|
| Zone 1, Amberfold Downs (farmland) | Low sun, right | 0.86 | `#f6d48a` | `#3a2638` |
| Zone 2, Greywater Fens (wetlands) | Low sun, left | 0.12 | `#efdca6` | `#2e2a3c` |
| Class select and the title beat (dusk) | The campfire | 0.6 | `#f6c47a` | `#241a2c` |
| The start camp (dusk) | The campfire, left of the panels (A3) | 0.245 | `#f6c47a` | `#241a2c` |
| Millbrook Rest, Stilt Haven | Their zone's low sun | 0.86, 0.12 | as their zone | as their zone |
| The Harrow Cellars | A hanging iron lamp between the hero and the enemies | 0.45 | `#f4c77c` | `#2a1c26` |
| Belk's strongroom (cellars boss) | The hearth behind the boss | 0.6 | `#f6be72` | `#2a1a22` |
| The Sunken Weir | A lamp on a pillar's bracket | 0.45 | `#f0d08c` | `#1c2830` |
| The lock chamber (weir boss) | Lamps on the gate posts | 0.52 | `#f0cc84` | `#1a2630` |
| The road's end (demo end) | The setting sun ahead | 0.8 | `#f6cf8e` | `#2e2238` |

In code: art-scenes.js `SCENES[place].key` (A3; the zone keys moved there from art-world.js).

### 2.4 Actor paints (zones 1-2)

In code: art-actors.js `LANTERN_HERO_LOOKS`, `LANTERN_PET_LOOKS`, `LANTERN_ZONE`.

| Actor | Main paints |
|---|---|
| Hunter | Tunic `#7d8a4f` (moss family), cloak `#4c6a4a` (fen), leather `#6b4a2e`, boots `#3d2c20` (umber), trim `#d9a441` (ochre) |
| Rogue | Cloth `#33404c` (dusk), cloak `#2b3640`, scarf `#6b5440` (umber, not red), trim `#d9a441` |
| Mage | Robe and hat `#2f4f63`, second cloth `#4f8a8b` (water), hair and beard `#ece2cc`, orb `#f2c56b` (lantern) |
| Pets | Ridgewolf `#8a8c8e` with a ruff `#b9b4a6`; Thornback `#6b4a2e`; Duskcat `#33384a`; Stormhawk `#5b6f7c`; eyes `#f2c56b`, never glowing |
| Zone 1 enemies (farmland) | Cloth `#6b5236`, `#8a6a44`; skin `#b8916a`; wood `#5a3f28`; fur `#8a7258`; the Scarecrow Hexer's sack `#cdb98e` and straw `#d9b45a` |
| Zone 2 enemies (wetlands) | Cloth `#3f5a4c`, `#5d7a5a`; skin `#8a9a7a`; wood `#3d3226`; fur `#4f5a46`; Bargh's skin `#7f8f70`, cape `#2f4a4c`, crown `#9a6a2e` with verdigris `#4f8a8b` |
| Quest givers (R7-1, draft; art-figures.js `lanternNpcLook`, looks.js `giverRole` by the title in the giver's name) | Farmer (zone 1): straw hat, moss shirt, a sealed letter. Fen guide (zone 2's own): oilskin rain hat `#8f7d45`, grey hair, water-green coat `#40696a`, wading boots, a wicker creel `#8a6a44`, a small lit lantern `#f2c56b`. Cleric (a priestess, brother, elder, healer): cream robe `#d8cfba`, stole `#5d7a8a` (fens `#4f8a8b`), ochre circlet and trim. Warden (a wardkeeper, reeve, captain, harbour warden): steel cap `#8a8478` with an ochre crest, padded coat `#5f6e3e` (fens `#2f4f63`), a spear. No red, no violet; each reads apart from the zone's enemies by its silhouette |

### 2.5 The HUD on dark panels (D129)

Rewritten for stage A4 (section 13). The panels stay today's dark panels: their shape, their darkness and their place. What is painted on them takes the Lantern palette [in code: tokens.css, the A4 block under `data-art="lantern"`; lantern.css]:
- **Text and lines**: text in paper (`--ink` `#f1e3c0`, dim `#cdbc97`, mute `#9a8b6e`); the frame's hairline is the painted cream line (`--edge-hi` `#e6d4a8` and its alphas), not gold; accents lantern and ochre (`--gold` `#f2c56b`, `--gold-2` `#d9a441`); shadows warm ink (`--shade` `#150f0a`), never black.
- **Bars** in opaque gouache with a soft lit top and no glass shine: health fen green (`--hp-2` `#567a42`), mana water (`--mana-2` `#3f7778`), energy ochre, focus burnt orange, experience dusk slate (`--xp-2` `#5d7389`; violet is the Dimming's), rested water; enemy health brick with an ink edge (`--lg-brick-*`); low health burnt orange, not red. Health and mana keep a middle value under which white numbers stay at 4.5:1 (R4).
- **Danger** keeps the bright `--danger-*` family on the dark panels for contrast (R4); in the world and on the chart the Deathblow, LETHAL, MAIMED and the danger cue are flat madder with an ink edge, no glow and no pulse (section 13.4). It and the painted madder are the only reds on screen.
- **Rarity** keeps today's `--r-*` on the dark panels (the A1 frames); on paper cards the names take darker inks of the same hues (`--lg-r-*`).
- **The Furnace** is a kiln strip: Calm water glaze, Smouldering ochre, Burning burnt orange, Infernal burnt sienna (`--heat-scorched` `#97431f`, D129); its embers lantern and orange; the Star's chasing line in the Dimming's violet.
- **Telegraphs** on the HUD: a wind-up burnt orange (`--tele-windup` `#cf6a26`), an answer water (`--tele-answer` `#8fd0cb`), the off-balance window lantern (`--tele-window` `#eeb244`) (section 9).

## 3. Light

1. **One key light per scene**: the low sun in a zone, the fire at the camp, a lamp or hearth indoors. Its place and its lit and shadow colours belong to the scene's theme (section 2.3). Nothing else shapes the actors; a spell's light is an effect (section 9) and never moves an actor's lit edge.
2. **Each actor is lit from the key's side** [in code: scene.js `keyLight()`]: the side of the actor that faces the key's `x` gets the lit edge. The light comes from a little above: its direction is (1, -0.32), normalised, toward the key.
3. **Lit edge**: a band of the lit value, 1.3 actor units wide (about 2 px at 768 px high), on the side toward the light, with a soft inner edge of 0.7 units.
4. **Shadow side**: a band of the edge value, 2 units wide (3 on an elite, rare or dungeon boss), on the side away from the light.
5. **Shadow glaze on the masses** (torso, robe, cloak, cape, a beast's body): the key's shadow colour at 42 % at the far side of the figure, 10 % at its middle, 0 at 72 % across, and a lit tint of 10 % at the near side; **contact shade** at the feet: 38 % at the ground, fading out over the lowest 31 units. Smaller parts take the same glaze as a colour mix at the point where they stand.
6. **Ground**: every actor stands on an umber pool (`rgba(43,33,24)` at 26 % with a 32 % core) [in code: art-fx.js `drawShadow`]. Never a black shadow.
7. **Distance** is cooler and lighter; a mist band separates depth layers; the sky warms toward the key; trees and hills are lit on the side toward the key.
8. Backdrops are built once per zone and size; the actors' glaze textures are built with them [in code: scene.js `getBackdrop`, art-actors.js `warmPaint`].
9. Proposed, not built: the Furnace warms the key light (Calm: normal dusk; Infernal: ember) [docs/art/README.md 3A, after the owner's steer]; the Unlit Star in each zone's sky waits for the lore (docs/art/README.md 7, question 3).

## 4. Edges and outlines

1. **No outlines on painted things** (actors, props, backdrops). An edge is a darker value of the shape's own hue, inside the shape, on its shadow side. A shape never grows and no line of another hue runs round it.
2. Every part carries its own values. A near arm over the torso shows its darker band where it meets the torso: that band is the separation.
3. Backdrop shapes are hand-cut: their outlines wobble by 3 to 25 % of their radius [in code: art-world.js `cutBlob`], built once, never per frame.
4. **Ink lines only on paper**: the chart, cards, contract cards and the flat warning banner (from direction B: "flat on painted" is what makes a warning jump).
5. **Rank is in the drawing**: an elite is heavier at the edge (section 3.4) and has one oversized feature; no rank glow (off under Lantern) [in code: art-fx.js `drawRankAura`].
6. Canvas lines at 1366x768 [in code: art-fx.js]: selected-target ring 3 px solid lantern; hovered 2 px dashed (6 on, 5 off) paper at 55 %. The Deathblow marker (A5) is a flat madder shape with an ink edge and no glow [proposed].

## 5. Gouache grain

1. **Actors**: the masses carry grain inside their glaze pattern: short strokes 2.6 to 7.2 units long and 0.7 to 1.75 wide, within 0.25 rad of horizontal, paper (`rgba(255,240,210,.06)`) and ink (`rgba(30,20,14,.065)`) in turn, 300 to a humanoid's texture (120 x 180 units) [in code: art-actors.js `GLAZE`, `glazeCanvas`]. The grain is anchored to the actor: it moves with it, never swims and never animates.
2. **Backdrops**: dry-brush strokes along the lit side of ridges and brush strokes in fields, built once [in code: art-world.js `strokes`, `dryRidge`].
3. **Paper**: a faint fibre of crossing lines at 3 to 3.5 % (the chart) [in code: tokens.css `.expmap .xbody`].
4. **None on text, numbers or bars.** An icon carries grain in its ground only, at 6 %, and none in its simple form [in code: art-icons-lantern.js `LI.grain`, A1].

## 6. Actors: proportions by class and family

The rig is about 100 units tall with the feet at 0 [in code: art-actors.js `pose()`]. On screen one unit is `scale` px: hero 1.5u, pet 1.42u x its size, humanoid enemy 1.42u, beast 1.45u, where u = canvas height / 768 [in code: scene.js]. Heroes are upright and narrow; enemies are wide and low.

| Group | Build | Silhouette and feature |
|---|---|---|
| Hunter | 1.02 | Hood, cloak, quiver on the back, bow in the far hand |
| Rogue | 0.98 | Hood, scarf tail, a dagger in each hand |
| Mage | 0.95 | Robe to the feet, wide hat with a bent tip, beard, staff with a lantern orb |
| Pets | size 0.82-0.9 | Ridgewolf 0.82 with a lit ruff; Thornback 0.86 with spikes; Duskcat 0.84; Stormhawk 0.9, flies 70 units above its feet |
| Outlaws (zone 1, brute and skulker) | 1.3 (brute), 0.92 (skulker, crouched 0.22) | Brute bare-chested with a tusked jaw and a fence post; skulker hooded with a cloak |
| Blight (zone 1) | 0.95 | The Scarecrow Hexer: robe, stitched sack head, straw hat, straw at the cuffs; stands, does not float |
| Wild (zone 1) | beast 1.0 | Wolves warm grey with a lit ruff; boars in umber |
| Reedfolk, witchkin, fenbeasts (zone 2) | as their archetype | Fen green and reed straw; water and dusk; murk |
| Elite and rare | 1.3x their archetype | One oversized feature and the heavier edge. Bargh: rusted crown with verdigris, drowned cape that drips, mooring post with rope |
| Dungeon boss | 1.45x | One oversized feature (A2) |

Faces are simple and readable (art overhaul A2, D187): a three-quarter face looking right with brow, a small eye with a warm white and a dark iris, nose, mouth and ear, framed by its hood, hat or helm, with the hood's shade on the forehead; no black face opening. Eyes are small and never glow. Figures are cut-out puppets of shaped parts (art-figures.js), not segment rigs. Each actor must separate from its backdrop in greyscale, and an elite must read as an elite with the HUD hidden (R6). Stage A2 gives every zone 1-2 actor idle, move, attack, cast, hit and death, and draws portraits as portraits.

## 7. Icons (stage A1)

Built in A1 [in code: art-icons-lantern.js, the set; icons.js, which picks today's set or Lantern's for the art style on screen; tokens.css, the icons drawn in CSS]. About 350 keys from about 250 glyphs: every class spell and basic attack (each its own design), every talent, pet abilities, statuses, enemy actions, roles, engage options, the wind-up and the Deathblow, gear by kind, empty slots, quality frames, consumables, camp supplies, currencies and points, quest objectives, contracts, map places, hub services, the HUD's buttons, Hall entries and boons. Contact sheets: `docs/art/overhaul/a1/icons.png` (48 px), `icons-24.png` (24 px). `qa/ui/icons-lantern.test.mjs` walks every icon key of the content and the UI and fails on one without a design.

On screen at 1366x768 the icons run from 15 px (the map key) through 17-34 px (role badges, tracks, the micro menu, map places, statuses) and 40-46 px (rows, bags, talents) to 52 px (action bar) [source: measured in the game, 2026-12-02; icons.js `PX`].

### 7.1 Grid
| Measure | Units (of 64) |
|---|---|
| Tile, corner radius | 64 x 64, radius 6 |
| Frame band (quality, section 7.4) | the outer 4 |
| Live area | 56 x 56 (4 to 60) |
| Glyph keylines | square mass 40 x 40 (12 to 52); round 44 across; tall 32 x 48; wide 48 x 32 |
| Clear margin | nothing that matters outside 6 to 58 |

### 7.2 Line weight, detail and the simple form
- Glyph strokes 4 units (1.5 px at 24 px). Smallest detail 3 units; smallest gap 3 units.
- Below 32 px (the size the call site names, icons.js `PX`; a status in a 16 px chip, a track entry, a map place, the micro menu) a glyph draws its **simple form**: marks (seams, grain lines, rivets) are left out, thin masses are 1.22 times as wide and the value bands 1.2 times; glints stay. The A1 sheet shows every icon at 24 px.

### 7.3 Silhouette and light
- One object per icon, readable as a black shape at 24 px. Weapons on the 45-degree diagonal, point to the upper right; objects face right, as the actors do.
- **The icon's key light is at the upper right, 60 degrees up**: direction (0.5, -0.866). A blade on the diagonal then has one lit edge (its upper side) and one shadowed edge, which a light exactly at 45 degrees would not give.
- Three values per paint as on the actors (section 2.2), with the icon key (lit `#f6d48a`, shade `#2e2234`): a mass takes its bands along the light (edge band 5 units on the far side, lit band 3.2 units on the near side, soft edges 2.4 units); an elongated part (a blade, a shaft, a limb) takes them across its width, lit on the side toward the light. No outline: the glyph separates from its ground by value and by its **cast shadow**, its own silhouette in umber-black offset (-1.6, 2.7) units at 50 % and again at 1.6 times the offset at 30 %.
- The glyph is painted in paper, metal or its own material, never in its ground's hue. Glow only on spells, embers, lanterns and the Mage's orb (section 10).

### 7.4 Quality frames (items)
Rarity is carried by line and corner marks as well as colour, so it survives greyscale (the logic of R7). The frame colours are the rarity tokens `--r-*`, today's values on the dark HUD (the proof slice kept them). Every item draws its frame: gear, consumables in the bags, junk. Notches are triangles 11 units on a side in the frame colour with a thin dark edge.

| Quality | Frame | Mark |
|---|---|---|
| Junk | 1 unit, `--r-junk` | none |
| Common | 1.5 units, `--r-common` | none |
| Uncommon | 2 units, `--r-uncommon` | one corner notch, upper right |
| Rare | 2 units, `--r-rare` | two notches, upper right and lower left |
| Epic | 2.5 units, `--r-epic` | four notches |

### 7.5 Grounds, rings and edges
- The ground is its school or type colour in two values, light at the upper right to deep at the lower left, a dark vignette (50 %; paper 28 %) and grain at 6 % (none in the simple form). The light end is taken part of the way toward the deep end so a light glyph reads on it: phys 30 %, frost 20 %, heal 22 %, gold 14 %, paper 2 %, the rest 12 %.
- Schools (section 9 tokens): spells and statuses by school; physical, steel and gear `--lg-school-phys`; currency and loot `--lg-school-gold`. Types: **rust** (`--icon-blood`, the Lantern value `#b07a4a` to `#3d2416`) for bleeds, finishers that cut and the potion grounds (section 2.5); **water** (`--lg-water` to `--lg-dusk`) for Mana Siphon and Staggered; **dusk** (`--lg-dusk` to `--lg-ink`) for the unaware eye, the unknown role and the Guide; **umber** (`--lg-umber` to `--lg-ink`) for the HUD's buttons (a traveller's kit on the dark panels, D129) and junk; **paper** (`--lg-paper`) for quests, contracts and the map places, which are round medallions on the chart (their states: section 13.6); **slot** (umber) for the character sheet's empty slots, the slot's object at 42 %.
- Buffs take their school ground with a **lantern ring** (2.6 units, `--lg-lantern`, a thin ink line inside); debuffs and statuses a **dusk ring** (2.6 units between two paper lines) and a dusk **corner notch** at the upper right (13 units), the shape the HUD's debuff cells had. Under Lantern a status cell's CSS frame leaves its colour to the icon (no red debuff frame, D120) and keeps its shape (round: buff, square: debuff).
- Every tile has a dark edge (1.6 units; 2 in the simple form) and a thin lit line on its upper and right sides. Bare icons (no ground, no ring, no edge) are drawn where the HUD gives the frame: the price coins, the Legacy point, the control row's buttons, the lethal mark on a health bar, the contract seal.
- `--lg-school-danger` (madder) only for the Deathblow, LETHAL and MAIMED; `--lg-school-dimming` (violet) only for the Dimming (A1: LINKED, a Shard's ward). The A1 sheet measures it on the pictures: the three danger keys are 31-60 % madder, every other key at most 0.13 % red pixels.
- The Deathblow's mark is new in A1 (original, replaces today's skull): a heavy wedge falling on a struck line, flat paper on madder with an ink edge, no glow (section 4.6). MAIMED is a mending cross cut through; the lethal mark on a health bar is the wedge alone, madder with a paper edge.

### 7.6 States on the action bar
Built in A4 [in code: hud.js `cdSweep`, lantern.css section 6]: the cooldown an ink sweep at 55 % over a faint ink, from 12 o'clock clockwise, the rounds left in bold paper; not usable the icon at 30 % of its colour and darker; short of energy, mana or focus the same, with a dashed burnt-orange line inside the slot and the cost on a dark chip; an answer to the Deathblow a lantern ring and its key (now: a solid ring with a slow pulse; kept for its round: a dashed lantern ring and "R3" on a dusk tag), never a red tile; a wind-up's answer burnt orange, an Avoid water, the off-balance window and the queued action lantern. R3 holds (`docs/art/overhaul/a4/08-bar-side-by-side.jpg`).

### 7.7 Materials
Glyph paints that are not palette roles (as the actor paints of section 2.4) [in code: art-icons-lantern.js `M`]:

| Material | Hex | Material | Hex |
|---|---|---|---|
| steel | `#c9c4b4` | leather | `#7a5434` |
| iron | `#7c7f85` | cloth | `#cdb98e` |
| brass | `#d9a441` | linen | `#e6d8b4` |
| gold (coin) | `#e2b04a` | parchment | `#e2cc98` |
| bronze (bells) | `#a8783c` | glass | `#c6ddd8` |
| wood | `#8a6a44` | bone, horn | `#e3d6b8`, `#c9b48a` |
| light wood | `#b28c5c` | fur | `#8a7258` |
| ember, flame | `#e0782e`, `#f2a64a` | ice, frost | `#d4ecea`, `#9fd0cf` |
| arcane light | `#c2c8f2` | smoke | `#7a7884` |
| leaf | `#8fb46a` | venom | `#aab84a` |
| old blood (bleeds, never red) | `#6e4426` | stone | `#9a968a` |

### 7.8 Sizes, caching and the CSS icons
- Bitmaps: 64 px (shown at 32 px and more) or 32 px (the simple form), times a quality factor: device pixels per CSS px times the HUD scale (1rem = 10 px at 1366x768), 1 to 3 in steps of 0.5 (1920x1080: 1.5). Cached per key, size class, bitmap size and frame as PNG data URLs, painted on reused scratch canvases (a small icon about 0.6 ms, as today's; a large one about 1.6 ms [source: measured, 2026-12-02]).
- The icons a fight is likely to show (statuses, intents, roles, marks, map places, the HUD, every spell, consumables, engage options) are painted ahead after the first Lantern icon, in slices of 4 ms every 16 ms (about a second in all, at boot), so a fight does not pay for them (R9). Idle callbacks were tried first: they rarely come while the scene loop runs.
- Icons drawn in CSS take data URLs through custom properties on `<html>`, set by icons.js under Lantern and read only by `:root[data-art="lantern"]` rules: `--lgi-coin-g`, `-s`, `-c` (the coins of a price), `--lgi-legacy` (the Legacy point), `--lgi-autoplay`, `-speed`, `-pass`, `-flee` (the control row; the row keeps today's width, the turn prompt sits beside it).
- With the switch off icons.js returns today's icons (art-icons.js) unchanged; the Dev menu's switch repaints the icons on screen.

## 8. Motion: timings and easing

Durations at 1x speed. "In code" names the source; the rest is proposed for A2 (actors) and A5 (effects).

### 8.1 Actors
| Motion | Timing | Easing | Source |
|---|---|---|---|
| Idle | Body bob 0.7 units at 2.1 rad/s (a 3.0 s loop); arm sway 0.04 rad at 1.7 rad/s; cloak and scarf sway 2-3 units | Sine | In code, art-actors.js `pose()` |
| Idle in Lantern | Drawn from the clock every frame: smooth, no steps; an idle fight repaints 12 times a second (D189) | | A0, A2b |
| Move | Stride 7.5 rad/s (humanoid, 0.84 s per cycle), 9 rad/s (beast); bob 3 units; actors settle on their mark at 4/s (hero), 3.2/s (enemy) | Sine; exponential settle | In code, scene.js |
| Attack (melee) | The weapon rises over the first 70 % of the wind-up and strikes in its last 30 %, contact at pose 0.5; the follow-through takes the rest. Lunge: hero 120, pet 70, enemy 60 units | Rise ease-out, strike ease-in, lunge sine | In code, scene.js `poseP()`, art-actors.js `pose()` |
| Cast and shoot | Draw to 60 % (ease-out), release, settle | Ease-out | In code, art-actors.js `pose()` |
| Beats | Rogue 80-130 ms to contact; Hunter draw 180-380 ms, flight 210-320 ms; Mage cast 70-520 ms, flight 110-400 ms; enemy melee 380, heavy 700, cast 340 ms | | In code, combat-feel.js `BEAT` |
| Hit | Hit-stop 40-115 ms by weight; recoil 8 + 24 x power px, out in 18 % of its time, back in 82 %; white flash 0.2 s at 85 % | Out ease-out, back ease-in-out | In code, combat-feel.js, scene.js `knock`, `hitFlash` |
| Death | Fall over 0.7 s (A2 figures: divided by the speed). A figure crumples (knees, then the body folds, weapons go slack) and falls back flat; a beast's legs give, it slumps and rolls; the hawk drops. An enemy fades to 25 % from 60 % to 90 % of the fall as one picture (scratch canvas) and the still body is kept as that picture | Ease-out | scene.js, art-figures.js (A2) |

### 8.2 Text and effects
| Motion | Timing | Source |
|---|---|---|
| Damage number | Slams from 1.5-1.85x by the hit's weight (crit 2.1x) to rest in 0.11 s (crit 0.17 s), then rises 18-28 px (crit 18) over 0.9 s (crit 1.25 s); lives 1.55 s (crit 2.0) | In code, scene.js |
| Words (Dodge, Staggered) | Own lane under the number; a row held 0.55 s; the word before fades in 0.16 s | In code, scene.js |
| Screen shake | Up to 11 px on the hero's side, 6 on the enemy's, scaled by the share of health a hit took; decays to 2 % per second | In code, scene.js |
| Spell effects | Charge-up for the beat's wind-up; a projectile flies its flight beat; impact core 0.14-0.32 s; ring 0.28-0.4 s | In code, scene.js; under Lantern the A5 effects of section 14, each life divided by the speed |

### 8.3 Interface
| Change | Duration token | Easing |
|---|---|---|
| Press, hover | `--dur-fast-*` (0.05-0.15 s) | Ease-out |
| State change (open, close, select) | `--dur-base-*` (0.2-0.45 s) | Ease-out in, ease-in out |
| One-shot attention (a reward, a level-up line) | `--dur-slow-*` (0.55-1.2 s) | Ease-out |
| Pulses and loops | `--dur-long-*` (1.4-7 s), only where the pulse means something | Ease-in-out |
| Screen change in the world | Backdrop cross-fade 1.4 s | Ease-in-out (scene.js) |

Without a GPU every running CSS loop costs frame time (docs/handoffs/ui-2026-11-25.md); a new loop needs a reason.

### 8.4 Fast mode and reduced motion
- Speeds 2x and 4x divide every combat duration [in code: settings.js `dur`]. Instant shows each result at once and skips travel; Speedrun mode is Instant with no travel and a short autoplay delay. Idle loops keep real time.
- Every animation can be skipped (Space or a click) and never holds input past its beat.
- Reduced motion (the setting; by default the system's): no screen shake, recoil at 30 %, no number slam, no telegraph tremble [in code: scene.js]; CSS pulses off [in code: style.css media rules]. A5 (section 14.8): each Lantern effect reads `settings.reduceMotion` (which follows the media query until the player chooses) and draws still or not at all, its life is divided by the speed, none plays at Instant but the result, and no flash repeats more than three times a second.

## 9. Spell effects: colour per school (stage A5)

Every effect has a paper core (`--lg-paper`), a body in its school colour and sparks that mix the two. Light and deep values are the tokens in tokens.css; the deep end is also the icon ground's (section 7.5).

| School or type | Body | Deep | Notes |
|---|---|---|---|
| Physical | `--lg-school-phys` `#c9c4b4` | `#4a463e` | Steel and paper; the slash in paper |
| Fire | `--lg-school-fire` `#e0782e` | `#6a2a10` | Ember orange, sparks in lantern; never red |
| Frost | `--lg-school-frost` `#9fd0cf` | `#2c5559` | Ice on water |
| Arcane | `--lg-school-arcane` `#8f98d8` | `#2c3366` | Periwinkle; not violet, which is the Dimming's |
| Shadow | `--lg-school-shadow` `#6b6a73` | `#1f1e24` | Smoke with a paper core |
| Nature | `--lg-school-nature` `#8fb46a` | `#2c4a20` | Leaf |
| Healing | `--lg-school-heal` `#cfe3a0` | `#4a6a30` | Pale spring green; plus marks in paper |
| Poison | `--lg-school-poison` `#aab84a` | `#3e4416` | Bile moss |
| Earth | `--lg-school-earth` `#b8905a` | `#4a3218` | Clay |
| Gold, loot | `--lg-school-gold` `#d9a441` | `#5a3e12` | Rewards and currency |
| Danger | `--lg-school-danger` `#b8432f` | `#4a1a12` | The Deathblow, LETHAL, MAIMED only: flat, ink edge, no glow |
| The Dimming | `--lg-school-dimming` `#6b4fa0` | `#22163a` | The Dimming, Shardfall, Shardspawn only |

Telegraphs keep their roles (proposal 1's values as the starting point): a wind-up in burnt orange (a warning, not yet the Deathblow), an answer in water, the off-balance window in lantern.

## 10. Do and do not

| Do | Do not |
|---|---|
| Light every actor from the scene's one key: lit band toward it, darker band away, glaze on the masses | Outline actors or props; use black lines or black shadows |
| Keep red for danger, and danger in red | Use madder or any red for health, buttons, targets, damage spells or fire |
| Keep violet for the Dimming and the star | Use the Dimming violet (`--lg-violet`) for arcane, items or decoration |
| Draw rank into the figure: size, one feature, heavier edge | Add glows for rank, eyes or decoration (glow is for spells, the Mage's orb and the level-up) |
| Keep faces simple and readable: brow, small eye, nose, mouth | Draw a black face opening with dot eyes, or detailed faces at this size |
| Carry state by line and shape as well as colour (rings, dashes, notches) | Let colour alone tell two states apart |
| Draw icons on the 64 grid: one object, readable as a black shape at 24 px | Shrink a big drawing into a small icon without its simple form |
| Build heavy art once (backdrops, glaze textures); draw actors as vectors each frame | Use canvas filters, `shadowBlur`, `getImageData` or extra canvas passes per actor per frame |
| Animate smoothly from the pose and the clock | Step actors on twos or keep posed sprites |
| Scale every combat duration by the speed; turn screen-moving effects off under reduced motion | Add a looping animation that means nothing |
| Draw every shape and name new | Copy shapes, icons, names or palettes from existing games, books or films |
| Check every visible change at 1366x768 and 1920x1080 and post a side-by-side (D185) | Download images or fonts; put grain on text, numbers or bars |

## 11. How a stage is checked

| Rule | Check | Tool |
|---|---|---|
| Switch off: today's look unchanged | Style snapshot and canvas pixels identical to the build before the stage | `qa/browser/style-snapshot.mjs --compare`, `qa/browser/canvas-shot.mjs --compare` |
| R9 frame time | Median of the frame callbacks while three rounds play, zone 1 three enemies and the Bargh fight, 3 runs: at most +2 ms over today; no frame over 16 ms after the first second | `qa/browser/frame-time.mjs` (`--flush` also times the canvas rasterisation) |
| R1, R4, R6, R7 | Greyscale screenshots (HUD hidden for R6) | The stage's screenshot script |
| Palette | This guide's tables equal tokens.css | `qa/docs/style-guide.test.mjs` |
| D185 | 1366x768 side-by-sides, today vs Lantern, in docs/art/overhaul/<stage>/ | `docs/art/overhaul/a0/shots.mjs` (A0); later stages extend it |
| Icons (A1) | Every icon key of the content and the UI has a Lantern design; every key draws at five sizes with no error; madder only on the danger keys, measured on the pictures | `qa/ui/icons-lantern.test.mjs`, `docs/art/overhaul/a1/sheet.mjs` |
| UI frames and the chart (A4) | The chart's six place states told apart in greyscale (R7); the rats against the cellar floor in greyscale (R6); the bar's answers and states (R3); 1366x768 side-by-sides and a 1920x1080 pass with no console error | `docs/art/overhaul/a4/shots.mjs` (`chart-r7`, `rats-r6`, `bar`; `--size 1920x1080 --check`) |

## 12. Scenes (stage A3)

Built in A3 [in code: art-scenes.js; scene.js; app.js `lanternPlace`; screens.js `startTitle`; tokens.css]. Draft for the owner (D121).

1. **Places.** Every place a demo player sees is a scene of its own, built once per size: the zones (Amberfold Downs, Greywater Fens), the dungeon interiors (the Harrow Cellars, the Sunken Weir) and their boss rooms, the hubs (Millbrook Rest, Stilt Haven), the Bellwrights' muster yard (title beat, class select, start camp) and the road's end (demo end). A dungeon's intro stands at its gate (the zone); its fights and the rests between them are inside. Zones 3-6 and the Camp keep today's backdrops until A8.
2. **Depth.** A zone has six parallax strips: far range (0.05), rolling downs or reedbeds (0.12), near hills or willows and pools (0.26), the bank (0.55), the road (1), the foreground (1.6); a mist band at the foot of each range, cooler and lighter with distance. Interiors and the muster yard do not scroll.
3. **Light indoors.** A room is painted twice with the same seeds, in its shadow paint (base darkened 50 %, mixed 42 % toward the key's shade) and in its lit paint (lightened 8 %, mixed 22 % toward the key's lit colour); the lit picture is laid over through a soft ellipse round the lamp or hearth. Shapes are lit on the side that faces the lamp. Actors stand against the lit back wall, so they read as darker shapes (R6). A second, cold light (daylight through a broken vault or a grate) falls on the hero's side.
4. **Ambient motion** (drawn every frame from the clock; nothing moves under reduced motion; birds are left out): wind in the foreground clumps and ground tufts (one gust for all, a skew about each clump's base), water glints, falling water, drifting haze, smoke, fires, flickering lamp halos, turning sails and a mill wheel, motes per place (seed fluff, midges, fireflies, embers, dust in a light, drips). In a fight the pass is lighter (no ground tufts, half the glints and motes; R9).
5. **Cost** (R9): the still layers are one cached picture while the scroll does not move (a fight, the map, a hub), so a fight draws one image for its backdrop instead of six; an interior is one picture.
6. **Class select**: the chosen hero stands in its class pose by the fire (Rogue daggers ready, Hunter drawing, Mage staff raised), reached by a 0.75 s flourish; the other two heroes wait back by the fire. **The title beat** (once a page load, not at Instant): the camera looks up into the dusk sky with the class select's own title large in it, holds 1.2 s, tilts down to the fire in 1.8 s while the heroes fade in and the panels come in; any key or click ends it. No new words (the game has no name yet: section 15, question 8).
7. **The start camp** stands the hero and its fire left of the panels; the board and the supplies keep to the right of it (they no longer cover it).
8. **The demo end** stands the hero at the demo road's last signpost; the full game's lands lie ahead (the moors and standing stones, the Wastes' haze and mesas, the forest, a mountain with a thread of smoke); the panel steps right and down a little.

## 13. UI frames and the chart (stage A4)

Built in A4 [in code: lantern.css; tokens.css, the A4 block; hud.js, screens.js, windows.js, prep.js, icons.js under the switch]. Draft for the owner (D121). Pictures: `docs/art/overhaul/a4/`.

1. **Three frame types** (docs/art/README.md 3A; D129). The **board**: today's dark panel with a warm board (umber at the top to ink at the foot), one painted cream line (`--lg-board-line`) inside an umber edge, a faint lit upper edge and a lantern wash from the upper right (the icons' key light, section 7.3); its studs are ochre lozenges with an ink edge and no glow. The **paper card** with an ink edge is for what the player chooses: a reward's choices, the Engage options, the contract notices, the chart's side panels; ink text, rarity in its dark ink. The **flat warning**: the Deathblow, LETHAL, MAIMED and the danger cue in madder with an ink edge (section 4.6). Tooltips, the turn prompt, the flee ask, toasts and the asks over the chart are boards.
2. **Buttons**: the secondary a board button with a cream line; hover lifts its value and lights the line lantern; press sinks it 1 px with an inner shadow; focus a 2 px lantern outline. The primary lantern to ochre with ink text (A0). A disabled button at 25 % of its colour. A fight far above the hero (R5-1 item 12) is danger, so its button is madder, flat. Switches turn fen green when on.
3. **Bars and frames**: section 2.5. Portraits in an ink and ochre ring; an elite's frame a lantern double ring, a rare's a paper one, no glow (rank is in the drawing, section 4.5); the level in lantern on an ink disc; combo points ochre pips.
4. **Intents** (combat v2): chips and rows on the board; a heavy blow burnt orange, a cast periwinkle (arcane, not violet), support moss; a wind-up burnt orange on umber, answered water. The Deathblow's line over its owner is a flat madder banner with a cream line, which pops in once and does not pulse; its chip, row and ribbon madder too. EMPOWERED burnt orange (a landed wind-up's gain is a warning), STAGGERED water.
5. **The Engage panel** (the opening move) is 28 rem wide at 1.4 rem from the left: at 1366x768 its right edge stands about 50 px left of the hero (scene.js: 27 % of the width), so it never covers him; its options are paper cards with the kind's colour on their left edge (strike burnt orange, control periwinkle, setup water); an option that answers the Deathblow carries the lantern ring (section 7.6).
6. **The chart** (D129, D184: the hatched paper map with a compass rose). Node states by line as well as colour (R7, checked in greyscale: `11-chart-r7-side-by-side.jpg`):

| State | Ring | Medallion |
|---|---|---|
| In sight | solid ink ring inside a lantern ring, ink outside | full colour |
| Remembered | one thin umber ring | faded (35 % colour) |
| Seen from afar | dashed ink ring | in ink (greyscale) |
| Unknown | dotted ink ring, smaller | blank, cross-hatched, "?" in ink |
| Dimmed | violet ring in ink | a void disc, the icon dark |
| The Shardfall | none | its star in the Dimming's violet on a void, an ink edge |
| A move | a wide lantern ring and a slow dashed ochre ring round it | as its state |
| The hero's place | paper, ochre and ink rings | a lantern pin above it (ochre, ink edge, a lit lantern), never the red flag |
| Done | as its state | a hatch of ink over it |

The fog: uncharted land cross-hatched, land seen from afar hatched one way. The Dimming: a violet halo soaking into the paper round a near-black void with a few paper specks (the Nocturne language, docs/art/README.md 4). The paths: the hero's own a dotted trail in deep ochre on a paper case, known roads ink dashes, unknown ones faint ink dots. Region washes moss, clay, ash slate and wheat (the haunt leaves violet). The side panels are paper cards in ink; the compass rose is an eight-point star in ink, ochre, clay and fen; a neat-line runs inside the chart's edge. The **minimap** is the chart in small (paper, the rings, the known paths, each place by its state, the Dimming, the hero's lantern), drawn again only when what it shows changes.
7. **Icons A1 drew and A4 placed**: a pet's own ability on the pet frame (with its tooltip) and on its companion card at class select; a quest's objective by the quest's title on its panel, on the tracker and in the chart's tooltip. Lantern only (today's look never showed them).
8. **The character sheet** shows the hero as its A2 figure, whole and at its own proportions, lit from the upper right on a painted ground with an umber pool at the feet.
9. **A3's known issues**: the start camp's supplies in two columns of two, each line whole, and the contract notices' task line on two lines; the demo end's panel narrower (68 rem) and set right, so the hero at the road's last signpost and the lands ahead show; the Cellar Rat Swarm in dusty grey-brown, a size larger, lighter than the cellar floor (R6).

## 14. Motion and feedback (stage A5)

Built in A5 [in code: art-fx-lantern.js, the drawing; fx-lantern.js, which effect each moment shows; scene.js, director.js, app.js, screens.js and lantern.css section 18, every path behind the switch]. Draft for the owner (D121). Pictures and animations: `docs/art/overhaul/a5/`.

1. **Spell effects by school** (section 9): a paper core, a body in the school's colour, its deep value on the shade side, sparks that mix the two; glow only from spells, embers and lanterns (section 10), from sprites built once per colour.
   - Rogue: daggers cut paper crescents (one; two crossing for Severing Flourish and Open Vein); thrusts are paper spikes with an ink shadow (Gutting Jab, Throat Jab, Shadowstep Strike, Ambush); a cosh lands a flat star (Temple Blow, Sap); a strike from stealth leaves a puff of smoke where the Rogue stood; Smoke Veil's smoke turns round the legs while it lasts.
   - Mage: Ember Bolt a flame in three values with embers and smoke, its contact a bloom of petals; Frost Lance a crystal spear with a rime trail, its contact an ice star that sheds shards; Spark and Spellsnap periwinkle needles with motes turning round them, their contact a ring of arcane marks; Living Flame a small flame; Rime Burst a frost wave along the ground and ice spikes rising under each enemy; Arcane Ward a bubble forming with a glyph at the feet; Binding Glyph and Gathered Power arcane sigils. Arcane is periwinkle, never the Dimming's violet.
   - Hunter: arrows in light wood with a steel head, paper and ochre fletching and a paper trail; Keen Shot and Opening Shot heavier with a lantern glint; Barbed Arrow barbed, dripping old blood (never red); Muzzle Shot a wrapped, blunt head; Mark Prey a lantern sigil, then a reticle on the chest; Snare Trap thrown to the enemy's feet, where its iron jaws snap shut; Lay Trap set before the enemy, snapping when it springs; Mend Companion a column of spring light with leaves and pluses on the pet.
   - Pets: the Ridgewolf's jaws close, the Thornback gores, the Duskcat rakes, the Stormhawk strikes with its talons.
   - Enemies: blows by the figure (a club's or a fist's flat star and dust, blades' crescents, claws' rakes, a pole's thrust, beasts' bites); casts by zone (blight pods in Amberfold Downs, fen water in Greywater Fens, a candle's flame for the Candle Cultist), their contacts a spore puff, a splash, a bloom; a physical wind-up (played as a cast so it can be interrupted) sends a wave along the ground instead of a bolt.
2. **Telegraphs** (section 9): a heavy blow a burnt-orange ring; a cast a periwinkle rune ring turning slowly (casts read as arcane on the HUD, A4); a wind-up (a heavy hit) a thick burnt-orange ring and a dashed one round it, burnt-orange flakes rising. No glow, and no pulse faster than once a second.
3. **The Deathblow** (sections 4.6, 13.4): flat madder with an ink edge, never a glow.
   - It builds over its turns: a ring of three segments under its owner, outside the target ring; one segment is filled for each round that has passed since it showed (two rounds before its round: a third; one round before: two thirds; its round: full); madder flakes rise round its owner, more as it nears.
   - In its round the dashed madder stroke runs along the ground to its target, with a ring at their feet.
   - It lands: its wedge (the A1 mark) hangs over the target through the wind-up and falls to the struck line at contact; a madder wave runs along the ground to the target; at contact cracks run out, a madder ring and an ink ring spread, flakes fly and the frame's edge dims (an ink pulse). The hit-stop is a little longer.
   - It is stopped: the three segments of its ring burst outward and fade to paper, its wedge stands on the struck line and snaps in two, the answer's water ring spreads.
4. **Hit feedback**: the hit-stop as before; the flash is paper tinted by the hit's school, not white; recoil and the heavy enemies' stagger (A2) as before; numbers in their school's paint with an ink edge (physical paper, fire flame, frost ice, arcane light, nature leaf; the pet's linen), damage taken in burnt orange, heals in spring green; a crit's number in paper on a flat ten-point starburst (ink, then lantern) that slams in with it, and a smaller lantern star at the contact; Miss and Dodge in dim paper with a swoosh; a light shake on crits and kills only.
5. **Rewards**: a kill throws dust and paper flecks; its loot drops from the body (or the chest) as a tied bundle that lands with its rarity's glint (uncommon, rare, epic in their frame colours; common a paper twinkle); gold pops out as coins and coins fly to the gold line, which pulses as each lands; at the run's end each Legacy line's points fly to the total; the level-up is a column of lantern light, two rings at the feet, motes rising and the short title "Level N" over the hero, with the banner as before; a quest's, a zone story's, a bounty's or a contract's reward dialog carries an ochre wax seal stamped by its title as it enters; the demo's end opens in the setting sun's bloom over the road's end.
6. **Transitions**: class select to the start camp, an ink iris opening from the fire; setting out and leaving the hub for the chart, an umber wash across the frame; the map to a fight, an ink iris closing on the enemies' side and opening on the fight; travel, dust streaks along the road while the world scrolls and a wash at a zone's border; into a dungeon's room or its boss room, the frame goes dark and opens on the room's lamp; a fight to its reward, a lantern bloom over the hero, then the loot panel rises. Panels make an entrance only when the screen changes kind: the chart unrolls from its top edge, a right-side panel rises and settles, the run's end rises.
7. **Gulmar the Lampdrinker** (the demo's finale, content z2_gulmar; D188): his own figure at boss scale (1.5x): a fenbeast the size of a barge, hunched on short legs with long dragging arms; a broad flat head with a heavy brow, small sunk eyes and a wide jaw hanging open on a throat lit by the lamp light he has drunk; the drowned lamp cages he drank on a chain across his chest, their glass dark; their light in his gullet, showing through the hide. Drink the Lamps (his Deathblow): through its wind-up the place's lamp light streams along curves into his maw, the frame dims as the light goes, his maw and gullet brighten; then it lands as every Deathblow (item 3). Black Undertow: a wave of black fen water with foam on its curling crest rolls along the ground through the pet and the hero. Call the Mudlings: the adds rise out of the fen in a burst of mud, coated in it (every paint mixed half toward mud, the eyes kept, mud dripping).
8. **Speed and reduced motion** (section 8.4): every effect's life is divided by the speed (2x, 4x); at Instant no effect plays, only the result (numbers, bars, banners, the panels); under reduced motion nothing is thrown and nothing shakes, records draw still (no sweep, no flicker), a transition is a short dim, panels make no entrance and nothing flies to a counter; no flash repeats more than three times a second (glints flare under once a second; the build-up's flakes drift slowly).
9. **Cost** (R9): no shadowBlur and no canvas filters; soft light from glow sprites built once per colour and drawn with drawImage; most shapes one flat fill; a Lantern contact throws fewer particles than today's; status marks and a Deathblow's build-up are drawn from the clock, so an idle fight shows them at its slow repaint (IDLE_FPS, D189) and nothing keeps the canvas busy.

## 15. Open questions (defaults apply until answered)

1. **Epic items are purple today** (`--r-epic`), and violet is reserved for the Dimming. Default: epic keeps its light lilac on item names and frames only; the Dimming keeps the deep violet and the void, in the world and on the map.
2. **Arcane leaves violet** under Lantern (periwinkle, section 9), so the Mage's spells no longer share the Dimming's colour. Default: yes, from A1 (icons) and A5 (effects).
3. **The icon key light** is fixed at the upper right for every icon, whatever the zone. Default: yes.
4. **The Furnace warms the key light** (section 3.9). Default: built in A5 behind the switch and shown to the owner before it ships.

5. **The Deathblow's mark** (A1): an original falling wedge on a struck line replaces today's skull, in every place the skull showed (track, nameplate banner, tooltips, LETHAL). Default: yes.
6. **Icons on the control row** (A1): Autoplay, Speed, Pass and Flee carry small icons before their words, Lantern only; the words and keys stay. Default: yes.
7. **A talent that teaches or changes a spell shows that spell's icon** on its tree's ground (A1); the other talents have their own. Default: yes.

8. **The title** (A3): the title beat shows the class select's own line, "A classic fantasy roguelike", because the game has no name yet. Default: that line until the owner names the game; the name then takes its place.
9. **Belk's sigil** (A3): the manor's hangings carry a barley sheaf. Default: yes, draft.

10. **Choices on paper** (A4): a reward's choices and the Engage options are paper cards with ink text on the dark panels. Default: yes.
11. **The Hall's Buy in fen green, Legacy points in lantern** (A4; violet is the Dimming's). Default: yes.
12. **The hero's place a lantern pin** on the chart and the minimap (A4), instead of today's red flag. Default: yes.
13. **Experience in dusk slate** (A4): the bar and every experience number, as violet is the Dimming's. Default: yes.

14. **No shake when the Deathblow lands** (A5): "a light screen shake on crits and kills only" leaves its landing without one; its weight is the wedge falling on the target, the slam, a longer hit-stop and the ink pulse at the frame's edge. Default: as built; one short shake can be added if the owner wants it.
15. **Damage taken in burnt orange** (A5): red is danger's alone (D120), so the hero's and the pet's damage numbers leave red for the HUD's burnt orange (`--ink-bad`); the big-hit red flash becomes an ink pulse. Default: yes.
16. **The level-up's short title over the hero** ("Level 7", paper with a lantern underline) as well as the banner. Default: yes.
17. **Gulmar the Lampdrinker** (A5): his figure as drawn (a hunched fenbeast with a lamp-lit maw, the drowned lamps he drank on a chain, their light in his gullet), and the Mudlings as mud-coated zone 2 adds (the engine calls them from the zone's add pool) rather than creatures of their own. Default: as drawn; Mudlings of their own need a content template first.
18. **Effects at fight scale** (A5): contacts 1.3 times the size first drawn, so they read against figures about 170 px tall at 1366x768. Default: yes.

## 16. Constants

| Name | Value | Where |
|---|---|---|
| Edge band | 2 actor units | art-actors.js `LP.edge` |
| Edge band, elite, rare, dungeon boss | 3 units | `LP.edgeHeavy` |
| Lit band | 1.3 units | `LP.lit` |
| Soft inner edge of a band | 0.7 units | `LP.soft` |
| Rise of the key light | 0.32 (direction (1, -0.32)) | `LP.rise` |
| Edge value | darken 30 %, mix 30 % to key shadow (heavy: 46 %, 40 %) | `tones()` |
| Lit value | lighten 16 %, mix 45 % to key lit | `tones()` |
| Far value | darken 20 %, mix 18 % to key shadow | `tones()` |
| Glaze at the far side, middle, end, lit tint | 42 %, 10 %, 0 at 72 % across, 10 % | `glazeCanvas`, `glazeAt` |
| Glaze half width | 26 units x build (humanoid), 46 (beast), 30 (hawk), x 1.2 | `GLAZE.*.span` |
| Contact shade | 38 % at the ground over 31 units (beast 30, hawk none) | `GLAZE.*.contact` |
| Glaze steps for small parts | 32 | `glazed()` |
| Grain strokes | 300 humanoid, 220 beast, 70 hawk; 2.6-7.2 x 0.7-1.75 units; 6 % and 6.5 % | `GLAZE`, `glazeCanvas` |
| Glaze texture resolution | 2.5 px per unit | `GLAZE.*.res` |
| Ground pool | umber at 26 %, core 32 % | art-fx.js `drawShadow` |
| Key lights | section 2.3 | art-world.js `LANTERN_THEMES` |
| Actor scales | hero 1.5u, pet 1.42u, enemy 1.42u, beast 1.45u | scene.js |
| Elite, dungeon boss size | 1.3x, 1.45x | `lanternEnemyLook` |
| Icon master, frame band, live area, radius | 64, 4, 56, 6 units | art-icons-lantern.js `LI` (A1) |
| Icon stroke, smallest detail, smallest gap | 4, 3, 3 units | `LI` (A1) |
| Icon simple form below; its widening | 32 px; masses x 1.22, bands x 1.2 | `LI.simpleBelow`, `wd()`, `Kit.bandK` (A1) |
| Icon key light | upper right, 60 degrees up: (0.5, -0.866); lit `#f6d48a`, shade `#2e2234` | `LI.light`, `KEY` (A1) |
| Icon value bands | edge 5, lit 3.2, soft 2.4 units | `LI.edgeBand`, `litBand`, `soft` (A1) |
| Icon cast shadow | (-1.6, 2.7) units at 50 %, and at 1.6 x the offset at 30 % | `LI.shadow`, `shadowAlpha` (A1) |
| Icon grain | 6 % on the ground only, none below 32 px | `LI.grain` (A1) |
| Buff and debuff rings | 2.6 units; the debuff's corner notch 13 units | `LI.ring`, `paintRing` (A1) |
| Quality frames | 1, 1.5, 2, 2, 2.5 units; 0, 0, 1, 2, 4 notches 11 units on a side | `LI.frame`, `LI.notch` (A1) |
| Icon bitmaps | 64 and 32 px x the quality factor (1 to 3 in steps of 0.5) | `LI.bitmap`, `qualityNow` (A1) |
| Empty slot object | 42 % | `drawLanternIcon` (A1) |
| CSS icons | coins 14 px bitmaps shown at .95rem; Legacy point 16 px; the control row 16 px shown at 1.5rem | icons.js `CSS_ICONS`, tokens.css (A1) |
| Icon warm-up | 4 ms of painting every 16 ms after the first Lantern icon | icons.js `WARM_SLICE_MS`, `WARM_EVERY_MS` (A1) |
| Cooldown sweep | ink at 55 % over ink at 14 %, from 12 o'clock clockwise | hud.js `cdSweep` (A4) |
| Disabled icon, short of resource | 30 % colour, 55 % and 60 % value; a dashed burnt-orange line inside the slot | lantern.css section 6 (A4) |
| HUD paints | section 2.5 | tokens.css, the A4 block under `data-art="lantern"` (A4) |
| Board | umber `rgba(46,35,25,.97)` to `rgba(25,19,14,.97)`, cream line `--lg-board-line` (paper at 30 %), lit edge `--lg-board-lit` | lantern.css section 1 (A4) |
| Paper card | `--lg-paper-1` `#f4e8c9` to `--lg-paper-2` `#e7d4a8`, ink edge `--lg-ink-edge` | lantern.css (A4) |
| Engage panel | 28 rem wide, 1.4 rem from the left, top 19.2 rem | lantern.css section 7 (A4) |
| Demo-end panel | 68 rem wide (at most the screen less 30 rem), 2.4 rem from the right | lantern.css section 12 (A4) |
| Start camp supplies | two columns; a supply's line clamped at three lines, a notice's task at two | lantern.css section 14 (A4) |
| Chart rings (px at 1366x768) | ink .14 rem; in sight lantern to .32 rem; a move lantern to .36 rem and a dashed ring .62 rem out; seen from afar a .16 rem dashed outline; unknown a .14 rem dotted outline | lantern.css section 16 (A4) |
| Chart paths | hero's trail ochre `#8a5a1c`, 5.5 wide, dots 11 apart on a paper case 10 wide; known ink 2.8 wide, dashes 12 and 8, 62 %; unknown ink 2.4 wide, dots 9 apart, 40 % (chart units of 1000) | lantern.css section 16, screens.js (A4) |
| The Dimming on the chart | halo `#7a5cc0` at 75 %, blur 11; void `#221636` with paper specks at 93 % | screens.js `LANTERN_MAP_DEFS` (A4) |
| Minimap rings | 0.295, 0.56, 0.803 of the chart's radius | hud.js `MINI_RING` (A4) |
| Cellar Rat Swarm | fur `#857464`, belly `#ab9880`, tail `#c4a08e`; 1.18x | art-figures.js (A4) |
| Hit flash | 0.2 s, 85 % | scene.js |
| Death | 0.7 s; an enemy fades to 25 % from 60 % to 90 % of it | scene.js |
| Backdrop cross-fade | 1.4 s | scene.js |
| Flash limit | at most 3 a second | section 8.4 (A5) |
| Figure proportions (hero) | thigh 23.5, shin 21.5, ankle 3.2, lower torso 13, upper torso 17.5, neck 4.4, upper arm 16.2, forearm 14.4, head radius 9.2 units | art-figures.js `HUM` (A2) |
| Flat below | parts under 6 units across the light, and every far-side part, painted in one value (R9) | art-figures.js `BAND_MIN` (A2) |
| Rim from behind | lit band 2.4 units when the key light is behind the figure (it faces away from it) | art-figures.js `LP.litBack` (A2b, R6) |
| Idle repaint of a Lantern fight | 12 paints a second (D189) | scene.js `IDLE_FPS` |
| Marks left out below | 1 device px wide (a seam, a stitch, a lace dot at fight size) | art-figures.js `MARK_MIN_PX` (A2) |
| Fall | crumple to 34 % of the fall, then back about the heel by 1.47 rad, legs straightening; a small bounce (none under reduced motion); divided by the speed | art-figures.js `humanPose` (A2) |
| Title beat | hold 1.2 s, tilt 1.8 s from 0.3 of the height, panels in at 2.4 s, a skip finishes the tilt in 0.5 s; reduced motion: no tilt, 1.4 s | screens.js `TITLE_*`, scene.js `TITLE_TILT` (A3) |
| Class select pose | Rogue melee 0.27, Hunter shoot 0.5, Mage cast 0.45 (pose progress), reached in 0.75 s | scene.js `SELECT_POSE`, `POSE_IN` (A3) |
| Zone parallax factors | 0.04 (clouds, drift), 0.05, 0.12, 0.26, 0.55, 1, 1.6 | art-scenes.js `BUILD.farmland`, `BUILD.wetlands` (A3) |
| Interior paint | shadow: darken 50 %, mix 42 % to the key's shade; lit: lighten 8 %, mix 22 % to the key's lit | art-scenes.js `paints` (A3) |
| Lantern contact scale | 1.3 (a hero stands about 170 px at 1366x768) | scene.js `LFX_SCALE` (A5) |
| Light shake | crits 2.5 to 4.5 px by the hit's share of health, kills 3 px; at most 5 px at 768 high; nothing else shakes under Lantern | scene.js `LIGHT_SHAKE`, `shakeHit`; fx-lantern.js `death` (A5) |
| Deathblow build-up ring | radius 58 (humanoid), 78 (beast), 170 (boss) units x the actor's scale, 0.26 as tall; three segments with 0.2 rad gaps; filled: madder 8 px in an 11 px ink edge; empty: a dashed ink line | art-fx-lantern.js `drawDeathblowBuild`, `buildRadius` (A5) |
| Deathblow build-up levels | 3 or more rounds before: none; 2: one third; 1: two thirds; its round: full | app.js `applyStatusFx` (A5) |
| Deathblow release | its wedge hangs 46 units over the target and falls in the last 28 % of the wind-up; slam 1.1 s; ink pulse 0.6 s at most 62 %; hit-stop + 90 ms | art-fx-lantern.js `wedgefall`, `slam`; scene.js `deathblowRelease` (A5) |
| Deathblow stopped | 1.1 s: the segments burst out to 1.55x and fade to paper, the wedge's halves fall apart; the water ring to 140 units | art-fx-lantern.js `break`; scene.js `deathblowBreak` (A5) |
| Hit flash (Lantern) | 0.2 s at 78 %, paper mixed 32 % toward the school | scene.js `drawFlashed`, `impactL` (A5) |
| Crit starburst | 10 points; radius the larger of half the text's width and 0.78 of its size; ink, then lantern; the number paper | art-fx-lantern.js `drawLFloat` (A5) |
| Loot glint | 26 units, flaring at 5.2 rad/s (under once a second); the bundle thrown 36 units back (26 more for each further item) | art-fx-lantern.js `drawGlint`; fx-lantern.js `lootDrop` (A5) |
| Coins and Legacy points | icons 2.2 and 2.4 rem; a coin's flight 640 ms (+40 each), 70 ms apart after 180 ms; Legacy lines 170 ms apart from 500 ms | fx-lantern.js `flyTo`, `legacyFly`; lantern.css section 18 (A5) |
| Level-up | the column 2.0 s, two rings 1.0 s (the second 0.2 s later), the title 2.3 s, 26 motes | scene.js `levelUpL` (A5) |
| Transitions | iris 0.8-1.0 s, wash 0.8-1.3 s, dark 1.3 s, bloom 1.2-2.6 s; reduced motion: a 0.45 s dim | scene.js `transition`; director.js (A5) |
| Panel entrances | the chart 0.6 s, right-side panels 0.45 s, the run's end 0.8 s (the demo's end 1.4 s), the seal 0.5 s after 0.32 s; all x `--lg-k` (1, 0.5, 0.25 by speed) | lantern.css section 18 (A5) |
| Gulmar | 1.5x, top 128 units; the gullet's light 24-54 % lantern; the drink's dim at most 30 % | art-figures.js `FOES.gulmar`, `mawHead`, `gearL`; art-fx-lantern.js `drink` (A5) |
