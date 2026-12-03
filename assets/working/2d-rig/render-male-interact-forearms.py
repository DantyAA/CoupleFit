"""Sample CC0 Action_interact timing onto the experimental flat 2D arm rig.

Run with Blender from repository root after build-male-forearm-rig.py.
This is an artistic, angle-limited 2D approximation, not 3D retargeting.
"""
import bpy, json, math
from pathlib import Path

root = Path.cwd()
curves = json.loads((root / 'assets/working/2d-rig/action-interact-curves.json').read_text())
out = root / 'output/rig-male-forearms/interact'
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=str(root / 'assets/working/2d-rig/male-forearm-experiment.blend'))
scene = bpy.context.scene
rig = bpy.data.objects['CutoutRig']
rig.animation_data_clear()

def sample(name, seconds):
    points = curves['curves'][name]['samples']
    return min(points, key=lambda pair: abs(pair[0] - seconds))[1]

# Anatomical left is viewer-right. Only one forearm has meaningful movement
# in the source. Seven degrees deliberately limits visible sleeve separation.
for frame, seconds in enumerate((0.0, 0.5, 1.0, 1.5, 2.0), start=1):
    for bone_name, source_name, scale in (
        ('right_forearm', 'lowerarm_l', 7.0),
        ('left_forearm', 'lowerarm_r', 7.0),
    ):
        value = sample(source_name, seconds)
        bone=rig.pose.bones[bone_name]; bone.rotation_mode='XYZ'
        bone.rotation_euler = (0.0, 0.0, math.radians(max(-7.0, min(7.0, value * scale))))
        bone.keyframe_insert(data_path='rotation_euler', frame=frame)
scene.frame_start=1; scene.frame_end=4; scene.render.fps=2
scene.render.resolution_x=543; scene.render.resolution_y=724; scene.render.resolution_percentage=100
scene.render.film_transparent=True
scene.render.image_settings.file_format='PNG'; scene.render.image_settings.color_mode='RGBA'
for frame in range(1,5):
    scene.frame_set(frame); scene.render.filepath=str(out / f'{frame:02d}.png')
    bpy.ops.render.render(write_still=True)
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(root / 'assets/working/2d-rig/male-forearm-interact.blend'))
