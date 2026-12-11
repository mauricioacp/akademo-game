# assets/ MANIFEST (El Jardín de Akademo, art Phase B reduced)

Drop this folder into `games/el-jardin/public/assets/`. Contracts: `BRIEF.md` §8. All sprites are true pixel art at native 480×270 (scale ×4 nearest for 1080p), palette `style/palette.json` (64 colours), alpha 0/255. Anchors `ax, ay` = ground-contact point inside the frame (UI/portraits: 0,0).

Generated 2026-12-11 with Nano Banana 3 on fal (see ART_PROMPTS.md), cut/aligned/packed by `pipeline/` (not in the zip).

## 1. Style
| File | Size | Use |
|---|---|---|
| style/style_key_480x270.png | 480×270 | look reference (the approved key, seed 102). Not a game screen |
| style/palette.json, palette.png | 64 colours | snap any code-drawn art (UI tints, beams, particles) to these |

## 2. Maps (`maps/<id>/`)
Each map: `ground.png` (painted flat ground + N/E/W boundary walls or hedges), `walk.png` (same size; white walkable, black blocked; from the plan classes), `plan_debug.png` (the colour plan it was painted from), `map.json` (world size, K, **features** = exact coordinates of beds, exits, sockets, stones, knots, etc. from the plan).

| Map | Size (wu = px) | Features in map.json | Notes |
|---|---|---|---|
| hub | 880×470 | exits×6, pond×1, beds×7, spawns×3 | pond, 3 ring paths, 7 beds (coords in features.beds), exits NW teatro / N estanque / NE zarzal / E huerto / W rio / S verja. Gate, trees, bench, fire pit, lamps are props |
| teatro | 880×270 | stage×1, exits×1, pedestals×5, hiding×3 | stage (wood floor painted), 3 walkway arcs + brick arc (pedestal row), exit SE. Curtains, audience topiaries, pedestals, prompter box are props. A faint brightness seam is visible at x≈480 |
| zarzal | 880×270 | heart×1, exits×1, knots×3 | bare earth with meadow patches and a winding path; the maze walls are bramble props (thick → low variants after the solve). Heart clearing at (650,150). Patches have hard round edges (known weakness) |
| rio | 880×270 | exits×1, stones×6, shards×5, far_gate×1, bridge×1 | river runs bottom-left → top-right (blocked in walk.png); stepping-stone and shard coordinates in features; broken footbridge halves are props; animate a water overlay in code (flowing up) |
| huerto | 480×470 | exits×1, grid×1, lamps×7 | three terraces, stone retaining walls with central steps, irrigation channels (walkable, block beams), puzzle soil grid features.grid (10×6 cells of 32×18 px) |
| estanque | 480×470 | exits×1, bridge×1, sockets×3, sombra×1 | black pond with stone rim; bridge is built in code from props bridge_seg/bridge_end_s/bridge_end_n along features.bridge with the 64-px gap; 3 sockets on the south bank (east one casts) |

Night/dusk/dawn and withered states are **engine grades** over this art (DESIGN §4.5, §10.1).

## 3. Characters (`chars/`)
`chars.png` + `chars.json` (atlas), one `<name>.json` per character (animations, fps, dirs). Frames are 48×64, anchor (24, 61) = between the feet.

| Character | Frames | Height (idle S, px) | Notes |
|---|---|---|---|
| player | 28: idle S/E/N/W ×1, walk S/E/N/W ×6 | 39 |  |
| vera | 28: idle S/E/N/W ×1, walk S/E/N/W ×6 | 37 | lantern flame is solid pixels; add the light in code (props-like light #ffb24a r 60) |
| dani | 28: idle S/E/N/W ×1, walk S/E/N/W ×6 | 39 |  |
| joel | 28: idle S/E/N/W ×1, walk S/E/N/W ×6 | 39 |  |
| ainhoa | 28: idle S/E/N/W ×1, walk S/E/N/W ×6 | 39 |  |
| maru | 28: idle S/E/N/W ×1, walk S/E/N/W ×6 | 39 | walk from seed 802 (first try was too tall) |
| leo | 28: idle S/E/N/W ×1, walk S/E/N/W ×6 | 39 | drawn about as tall as the others (DESIGN wanted 32 px) |
| sombra | 28: idle S/E/N/W ×1, walk S/E/N/W ×6 | 39 | player recolour (dark teal ramp); add 2 amber eye pixels in code if wanted |

Not drawn (use idle + tweens/poses in code): sit, breathe, kneel/plant, throw, juggle, kick, run, lantern-raise, Ainhoa tired. 8-direction art: not drawn (4 directions only).

## 4. Portraits (`portraits/`)
`portraits.png` + `portraits.json`; per character 4 expressions `<name>_<0-3>_bust` (128×128, opaque dark teal background) and `<name>_<0-3>_face` (64×64 crop for the dialogue box). `expressions.json` says which index is which expression (e.g. vera 2 = "biting her tongue").

Characters: player, vera, dani, joel, ainhoa, maru, leo, sombra (recoloured player). 64 frames.

## 5. Props (`props/`)
`props.png` + `atlas.json` (frames) + `props.json` (BRIEF props contract: sort, collider in wu, shadow, light, sway, tags). Colliders are rough ellipses (rx = w/3); tune per prop.

| Prop id | Frame size | Sort | Collider | Light | Tags |
|---|---|---|---|---|---|
| bridge_end_n | 30×32 | flat | - | - | estanque |
| bridge_end_s | 32×32 | flat | - | - | estanque |
| bridge_seg | 32×32 | flat | - | - | estanque |
| bush_a | 28×22 | billboard | ellipse 9×4 | - | estanque |
| bush_b | 20×16 | billboard | ellipse 6×3 | - | estanque |
| grass_a | 9×9 | flat | - | - | estanque |
| grass_b | 8×8 | flat | - | - | estanque |
| night_flower_a | 12×14 | billboard | - | - | estanque |
| night_flower_b | 12×12 | billboard | - | - | estanque |
| note_bottle | 14×8 | flat | - | - | estanque |
| note_pinned | 8×14 | billboard | - | - | estanque |
| note_stone | 12×8 | flat | - | - | estanque |
| rock_a | 20×14 | billboard | ellipse 6×3 | - | estanque |
| rock_b | 14×9 | billboard | ellipse 4×2 | - | estanque |
| rock_c | 10×7 | flat | - | - | estanque |
| stone_post | 8×16 | billboard | ellipse 3×2 | - | estanque |
| bloom_cardo | 40×34 ×6 frames | billboard | - | - | flowers, anim |
| bloom_farolillo | 40×34 ×6 frames | billboard | - | - | flowers, anim |
| bloom_guayacan | 40×34 ×6 frames | billboard | - | - | flowers, anim |
| bloom_hiedra | 40×34 ×6 frames | billboard | - | - | flowers, anim |
| bloom_lirio | 40×34 ×6 frames | billboard | - | - | flowers, anim |
| bloom_margarita | 40×34 ×6 frames | billboard | - | - | flowers, anim |
| bloom_sombra | 40×34 ×6 frames | billboard | - | - | flowers, anim |
| cardo_bloom | 16×20 | billboard | - | - | flowers |
| cardo_bud | 11×14 | billboard | - | - | flowers |
| cardo_sprout | 10×7 | billboard | - | - | flowers |
| farolillo_bloom | 16×20 | billboard | - | - | flowers |
| farolillo_bud | 12×13 | billboard | - | - | flowers |
| farolillo_sprout | 10×7 | billboard | - | - | flowers |
| guayacan_bud | 12×14 | billboard | - | - | flowers |
| guayacan_sprout | 10×6 | billboard | - | - | flowers |
| hiedra_bloom | 16×19 | billboard | - | - | flowers |
| hiedra_bud | 12×14 | billboard | - | - | flowers |
| hiedra_sprout | 10×7 | billboard | - | - | flowers |
| lirio_bloom | 15×20 | billboard | - | - | flowers |
| lirio_bud | 10×14 | billboard | - | - | flowers |
| lirio_sprout | 8×6 | billboard | - | - | flowers |
| margarita_bloom | 15×20 | billboard | - | - | flowers |
| margarita_bud | 12×14 | billboard | - | - | flowers |
| margarita_sprout | 10×6 | billboard | - | - | flowers |
| sombra_bloom | 16×20 | billboard | - | - | flowers |
| sombra_bud | 12×14 | billboard | - | - | flowers |
| sombra_sprout | 10×6 | billboard | - | - | flowers |
| sprout_dormant | 10×8 | billboard | - | - | flowers |
| bench | 32×18 | billboard | ellipse 10×5 | - | hub |
| fig_tree | 79×84 | billboard | ellipse 26×8 | - | hub |
| firepit_anim | 60×60 ×6 frames | billboard | ellipse 10×5 | yes | hub, anim |
| firepit_lit | 24×19 | billboard | ellipse 8×4 | yes | hub |
| firepit_unlit | 24×14 | billboard | ellipse 8×4 | - | hub |
| gate_closed | 64×51 | billboard | ellipse 21×8 | - | hub |
| gate_open | 64×56 | billboard | ellipse 21×8 | - | hub |
| hedge_south | 48×28 | billboard | ellipse 16×8 | - | hub |
| lamp_post | 10×44 | billboard | ellipse 3×2 | - | hub |
| lemon_pot | 35×55 | billboard | ellipse 11×5 | - | hub |
| pot_small | 14×14 | billboard | ellipse 4×2 | - | hub |
| topiary_ball | 28×30 | billboard | ellipse 9×4 | - | hub |
| topiary_cone | 24×48 | billboard | ellipse 8×4 | - | hub |
| lamp_lit | 10×44 | billboard | ellipse 3×2 | yes | huerto |
| lamp_unlit | 10×44 | billboard | ellipse 3×2 | - | huerto |
| lantern | 8×12 | billboard | - | - | huerto |
| mirror_a | 14×20 | billboard | ellipse 4×2 | - | huerto |
| mirror_b | 14×20 | billboard | ellipse 4×2 | - | huerto |
| socket | 12×8 | flat | - | - | huerto |
| socket_lantern | 12×15 | billboard | ellipse 4×2 | yes | huerto |
| sprout_dark | 8×9 | billboard | - | - | huerto |
| sprout_lit | 10×13 | billboard | - | yes | huerto |
| watering_can | 14×10 | billboard | ellipse 4×2 | - | huerto |
| wheelbarrow | 28×18 | billboard | ellipse 9×4 | - | huerto |
| bridge_l | 44×26 | billboard | ellipse 14×7 | - | rio |
| bridge_r | 44×26 | billboard | ellipse 14×7 | - | rio |
| guayacan_bloom | 20×32 | billboard | ellipse 6×3 | - | rio |
| reeds_a | 16×22 | billboard | ellipse 5×2 | - | rio |
| reeds_b | 12×16 | billboard | ellipse 4×2 | - | rio |
| seed_pouch | 8×20 | billboard | ellipse 3×2 | - | rio |
| shard_bright | 8×8 | flat | - | - | rio |
| shard_dark | 8×7 | flat | - | - | rio |
| stone_dark | 16×10 | flat | - | - | rio |
| stone_socket | 12×7 | flat | - | - | rio |
| stone_warm | 16×10 | flat | - | - | rio |
| willow | 90×110 | billboard | ellipse 30×8 | - | rio |
| audience_1 | 24×54 | billboard | ellipse 8×4 | - | theatre |
| audience_2 | 24×49 | billboard | ellipse 8×4 | - | theatre |
| audience_3 | 24×54 | billboard | ellipse 8×4 | - | theatre |
| audience_4 | 23×45 | billboard | ellipse 7×3 | - | theatre |
| ivy_curtain_l | 24×69 | billboard | - | - | theatre |
| ivy_curtain_r | 24×70 | billboard | - | - | theatre |
| mask_cracked | 10×10 | billboard | - | - | theatre |
| mask_dark | 10×8 | billboard | - | - | theatre |
| mask_gold | 10×8 | billboard | - | - | theatre |
| mask_ribbon | 11×10 | billboard | - | - | theatre |
| mask_smile | 10×10 | billboard | - | - | theatre |
| mask_white | 12×8 | billboard | - | - | theatre |
| pedestal | 12×22 | billboard | ellipse 4×2 | - | theatre |
| prompter_box | 28×20 | billboard | ellipse 9×4 | - | theatre |
| bramble_l | 56×39 | billboard | ellipse 18×8 | - | zarzal |
| bramble_l_low | 55×16 | flat | - | - | zarzal |
| bramble_m | 36×27 | billboard | ellipse 12×6 | - | zarzal |
| bramble_m_low | 33×12 | flat | - | - | zarzal |
| bramble_s | 20×15 | billboard | ellipse 6×3 | - | zarzal |
| stump | 28×24 | billboard | ellipse 9×4 | - | zarzal |
| thistle_brown | 15×19 | billboard | ellipse 5×2 | - | zarzal |
| thistle_gold | 16×20 | billboard | ellipse 5×2 | - | zarzal |
| thistle_gold2 | 15×17 | billboard | ellipse 5×2 | - | zarzal |
| vine_knot | 24×21 | flat | - | - | zarzal |

Puzzle objects: Zarzal knots = `vine_knot` prop on the map + the 4×4 overlay from `ui` (vine_* tiles, tile_frame, node_*). Huerto light puzzle = `lamp_lit/lamp_unlit`, `socket`, `socket_lantern`, `lantern`, `mirror_a/b` (flip = swap frames), `sprout_dark` → `sprout_lit`; beams drawn by the engine. Río = `stone_socket` → `stone_dark` → flip → `stone_warm` (squash-X tween to flip), `shard_dark/shard_bright`, `seed_pouch`, `guayacan_bloom`. Estanque = bridge pieces + `socket`/`socket_lantern`. Theatre masks = `mask_*` (6) on `pedestal`. Flowers: `<flower>_sprout|bud|bloom` + `bloom_<flower>` (6-frame bloom animation, ends on the open flower). Flower ↔ value: lirio = Autoconocimiento, cardo = Responsabilidad, farolillo = Autoestima, guayacan = Amor, sombra = Talento, margarita = Felicidad, hiedra = Bien común.

## 6. UI (`ui/`)
`ui.png` + `ui.json` + `ui_meta.json` (9-slice insets). Frames: tile_frame 104×104, notebook_page 112×81, portrait_frame 72×72, card_front 48×64, card_back 48×64, dialogue_panel 120×48, letter_corner 32×32, vine_straight 24×24, vine_corner 24×24, vine_tee 24×24, vine_cross 24×24, vine_end 24×24, vine_empty 24×24, node_a 20×20, node_b 20×20, node_c 20×20, button 48×16, icon_cuaderno 14×16, icon_settings 16×16, icon_breathe 14×15, nameplate_teal 64×14, nameplate_cream 64×14, chip 40×12, tab_a 24×12, tab_b 24×12, chispa 6×8. All text in code. `portrait_frame` came out with a filled dark centre: draw the 64×64 face on top of it.

## 7. VFX (`vfx/`)
Code-drawn in the palette (no model calls). `vfx.png` + `vfx_atlas.json` + `vfx.json`:

- `ripple`: 8 frames, 14 fps, loop False, blend normal, plane ground
- `reveal_ring`: 6 frames, 10 fps, loop True, blend add, plane ground
- `chispa`: 4 frames, 6 fps, loop True, blend normal, plane upright
- `firefly`: 4 frames, 4 fps, loop True, blend add, plane upright
- `fog_wisp`: 3 frames, 0 fps, loop False, blend normal, plane upright
- `petal_burst`: 6 frames, 12 fps, loop False, blend normal, plane upright
- `stone_rings`: 8 frames, 14 fps, loop False, blend normal, plane ground
- procedural (engine): beam: light beams for the Huerto puzzle: 2-px lines in #ffd27a with a 1-px #fff2c4 core, drawn by the engine on the 16-px grid; breathe_vignette: engine postFX; zone_grade: engine colour matrix (saturation 0.35 when unsolved); shadow_bridge: engine: extruded dark-teal quad from the east socket; fog_layer: fog_wisp sprites at alpha 0.35-0.6, scrolling

## 8. Recuerdos (`recuerdos/`)
Each memory = a 480×90 strip of three 156×86 panels (`<id>.png`) plus the single panels (`<id>_p1..p3.png`); `recuerdos.json` lists the scene of each panel. The Spanish caption line comes from DESIGN §3 (rendered in code).

- `dani_1`: a school classroom: a boy with curly ginger hair stands at his desk reading aloud from a sheet of paper / his classmates turning round in their seats and laughing behind their hands / the boy sitting down again, hiding his face behind the paper
- `dani_2`: a warm kitchen: his mother laughing, her hand on his shoulder, while he pulls a funny face / a close view of him smiling very widely / alone in a dim hallway, the smile gone, leaning against the wall, tired
- `dani_3`: his small bedroom at night with a mirror on the wardrobe door / him in front of the mirror making a big comic gesture / his reflection in the mirror looking back at him, not smiling
- `maru_1`: a big airport hall: a young woman with a long dark braid and a yellow shawl pulling a suitcase / behind a glass wall, her mother crying with one hand on the glass / the young woman walking away down a long corridor, looking back over her shoulder
- `maru_2`: a small rented room with a tiny plastic Christmas tree / the young woman eating a plain supermarket arepa alone at a small table / the window at night with other families' warm lights across the street
- `maru_3`: a classroom: the young woman speaking with her hand raised / a teacher frowning, one hand cupped to her ear / the young woman looking down at her desk, quiet
- `maru_4`: the young woman at a desk holding a phone up for a video call / the phone screen: an old grandmother with a confused, searching look / the young woman hugging the phone to her chest, eyes closed
- `maru_5`: her small room on a quiet Sunday morning, the bed unmade / the afternoon: sitting by the window, the phone silent beside her / the evening: sitting on the floor with a notebook, a small calm smile
- `maru_celia`: a sunny patio with a small tree covered in bright yellow blossoms / an old grandmother pressing a seed into the hand of a girl with a dark braid / the seed resting in her open palm

(`maru_celia` is a bonus memory for Maru's guayacán monologue.)

## 9. Title
`title/title_480x270.png`: the hub at dusk with the gate open and the two figures seen from behind; upper part kept calm for the title, which is rendered in code.

## 10. Missing: placeholders the coder must make
| Missing | Why | Placeholder suggestion |
|---|---|---|
| Audio (music stems, ~24 SFX) | not generated by decision | CC0 packs or procedural WebAudio; list in CREDITS.md |
| Special character poses (sit, breathe, throw, kneel, juggle, kick, run, tired) | reduced plan | idle frame + tweens (squash 1 px, bob, rotate the held item sprite) |
| 8-direction sprites | reduced plan | 4 directions, pick by dominant axis |
| Lit/withered prop variants (dead-prop versions) | reduced plan | engine grade (desaturate, darken) on the same sprites |
| Gate opening animation, bramble retract, mask place, shard/stone flip, lantern ignite, shadow merge | reduced plan | tween between the two prop states (crossfade + squash), petal_burst / stone_rings VFX on the change |
| Water surface animation (Río flowing uphill, pond shimmer) | not generated | scrolling 2-colour dither overlay masked by the plan's water class |
| Fog | partly | fog_wisp sprites at low alpha + engine vignette |
| Night/dawn keys | reduced plan | engine colour grades (DESIGN §4.5) |
| Normal maps / emissive | skipped | engine lights only (`light` entries in props.json) |
| Letter paper, cuaderno pages beyond the one `notebook_page`, value card art per value | reduced plan | 9-slice `notebook_page`/`card_front` + `letter_corner` ornament mirrored in 4 corners; text in code |
| Leo shorter than the others; Vera taller than the player | the model drew all at ~39–44 px | accept, or offset Vera 0 px / Leo; do not scale pixel art |
| Teatro and hub tile seams (faint brightness steps) | stitching limits | can be hidden with a prop (topiary/bench) placed on the seam line |
