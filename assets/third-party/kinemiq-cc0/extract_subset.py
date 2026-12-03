#!/usr/bin/env python3
"""Extract the verified CC0 GLB motion collection from the original official archive."""
import hashlib
import pathlib
import sys
import zipfile

EXPECTED_SHA256 = '64ca5ab4a92c9da079c5e88ca509391b0a58a24ccf2a1307b16e2f0fc6b23ffc'
FILES = ['Action_dance.glb', 'Action_interact.glb', 'Action_pick_up_from_a_table.glb', 'Action_sit_down.glb', 'Action_stand_up_from_sitting.glb', 'Block_with_the_sword.glb', 'Death_fall_backwards.glb', 'Dodge_roll.glb', 'Hit_knockback.glb', 'Hit_to_the_chest.glb', 'Hit_to_the_head.glb', 'Idle_arms_folded_waiting.glb', 'Idle_crouching.glb', 'Idle_relaxed.glb', 'Idle_sitting.glb', 'Idle_talking.glb', 'Idle_with_a_sword.glb', 'Idle_zombie.glb', 'Jump_in_the_air.glb', 'Jump_landing.glb', 'Jump_take_off.glb', 'Move_climb_up_1_m.glb', 'Move_get_up_from_the_ground.glb', 'Punch_cross_right_2.glb', 'Punch_hook_right_2.glb', 'Punch_jab_left_2.glb', 'Run_jog_forwards.glb', 'Run_sprint.glb', 'Strike_zombie_scratch.glb', 'Sword_slash.glb', 'Walk_carrying.glb', 'Walk_crouched_forwards.glb', 'Walk_formal.glb', 'Walk_forwards.glb', 'Walk_zombie_forwards.glb']
root = pathlib.Path(__file__).resolve().parent
archive = pathlib.Path(sys.argv[1])
if hashlib.sha256(archive.read_bytes()).hexdigest() != EXPECTED_SHA256:
    raise SystemExit("Archive SHA-256 differs from the verified official release")
with zipfile.ZipFile(archive) as bundle:
    if bundle.testzip() is not None:
        raise SystemExit("Archive failed CRC validation")
    for name in FILES:
        (root / name).write_bytes(bundle.read("GLB/" + name))
    (root / "SOURCE-README.txt").write_bytes(bundle.read("README.txt"))
print("Extracted", len(FILES), "original GLB files")
