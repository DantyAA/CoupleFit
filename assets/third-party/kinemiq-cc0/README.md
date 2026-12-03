# KinemIQ CC0 motion research collection

These are unchanged GLBs extracted from the [official KinemIQ v1.0 release](https://github.com/Kinemiq/free-game-animations/releases/tag/v1.0): `KinemIQ_Free_Animations_CC0_GLB.zip`. KinemIQ credits Quaternius's Universal Animation Library as the source, and states that the included motions and mannequin are CC0 1.0. The archive's own permission notice is preserved in `SOURCE-README.txt`, with the full dedication in `CC0-1.0.txt`. The additional 460 motions advertised elsewhere include multiple licenses and are **not** covered by this conclusion.

All 35 clips are retained; the following 17 are useful for the current farm and interaction evaluation:

- `Action_interact`, `Action_pick_up_from_a_table`: interacting with objects and picking something up from table height. Neither is a dedicated tilling, planting, or watering motion.
- `Action_sit_down`, `Idle_sitting`, `Action_stand_up_from_sitting`: sitting sequence, subject to position and transition checks.
- `Action_dance`, `Idle_talking`, `Idle_arms_folded_waiting`, `Idle_relaxed`, `Idle_crouching`: expressive actions and idle candidates.
- `Walk_forwards`, `Walk_formal`, `Walk_carrying`, `Walk_crouched_forwards`, `Run_jog_forwards`: locomotion candidates. Carrying requires matching object attachment.
- `Move_climb_up_1_m`, `Move_get_up_from_the_ground`: candidates for future exploration.

The other 18 clips cover jumping, combat, falls and other movements, and are also present as source material; their presence does not mean those mechanics are implemented. File hashes, source archive hash, animation names, node and channel counts are in `PROVENANCE.json`. To reconstruct the files, download the named official archive and run `python3 extract_subset.py <archive.zip>`; the extractor verifies its exact hash.

Each GLB passes ZIP CRC checks, has a structurally valid GLB 2 header and declares one animation with 67 channels. Blender 5.3.0 imported each file and its animation, as recorded in `BLENDER-VALIDATION.json`. These separate clip files import as a hierarchy of 69 objects, **not as a Blender Armature**. They are 3D skeleton-node curves, not ready-made 2D sprite sheets and not already retargeted to CoupleFit's characters. The existing hand-painted characters are flattened 2D images: limb separation, hidden-area artwork, rigging and adaptation to the intended camera are required before these clips can be applied meaningfully. No gameplay integration or visual-quality acceptance has been performed here. The earlier Quaternius subset overlaps some of these clips; source naming alone does not establish matching timings or equivalent motion.
