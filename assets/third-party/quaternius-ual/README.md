# Quaternius adult humanoid animation source

Official author pages:
- https://quaternius.com/packs/universalanimationlibrary.html
- https://quaternius.itch.io/universal-animation-library

Author: Quaternius (Paul Laulhé). License: **CC0 1.0 Universal**, as supplied in `SOURCE-License.txt`. The author's credits also thank animator Gonzalo Furnier on the official product page. This is the **free Standard v3** archive downloaded from the author's own itch.io page; it contains no paid Pro/Source files and no pixiv VRMA motion.

`AdultLocomotion.glb` is a lossless subset of the non-root-motion `Unreal-Godot/UAL1_Standard.glb`, keeping `Idle_Loop`, `Walk_Loop`, `Walk_Formal_Loop`, `Interact`, and `Idle_Talking_Loop`. It retains the original source skeleton/rest transforms and mannequin for reference, but the game hides that mannequin and drives the detailed VRM models. No alternate low-poly body is displayed.

The subset removes unused animation channels/accessors/buffer views; retained rotation curves and pelvis translations retain their exact original bytes. There is no generated limb movement or forced hand-lowering. `PROVENANCE.json` records the official source, archive/source/subset hashes and byte sizes. `prepare_subset.py <official-standard-zip>` reproduces the subset.

The public API in `game/avatar-vrm.mjs` preserves the existing requested clip names:

| Requested name | Actual authored source |
| --- | --- |
| `Idle` | `Idle_Loop` |
| `Walking_B` | `Walk_Loop` |
| `Interact` | `Interact` |

Other retained clip names can be requested verbatim. Retargeting maps 52 semantic bones and 53 eligible animation tracks using Babylon `AnimatorAvatar` reference-pose compensation; target bone translations/scales retain VRM adult proportions. Faces, eyes, hair and clothing retain source VRM materials. This file does not contain the target VRM models.

Local verification loaded both adult samples in a standalone Babylon studio and rendered front-facing idle/walking poses. Original and subset skeleton/material JSON and **330 authored channels** were compared: all retained input/output accessor bytes matched exactly. Runtime footage is still subject to gameplay integration and locomotion-speed matching; these checks do not claim full mobile performance or complete cloth/spring-bone physics validation.

Khronos glTF Validator (`gltf-validator` 2.0.0-dev.3.10) reports **0 errors / 1 warning** for both the full official GLB and this subset. The inherited warning is `NODE_SKINNED_MESH_NON_ROOT` on the hidden reference mannequin mesh, not a newly introduced animation-data problem. See `GLTF-VALIDATION.json`; unused texture-coordinate notices are informational. No warning or validation rule was suppressed.
