"""Generate the female idle experiment from the original Blender 2D rig.

Run with Blender in the project root, passing the male rig as input:
blender -b assets/working/2d-rig/male-head-sway-experiment.blend --python scripts/render_female_idle_rig.py
The output is an experimental single-plane deformation, not a limb rig.
"""
from pathlib import Path
import bpy

root = Path.cwd()
scene = bpy.context.scene
source = root / 'assets/2d/avatar-female.webp'
if not source.is_file():
    raise FileNotFoundError(source)
material = bpy.data.materials['Original illustration']
texture = next(n for n in material.node_tree.nodes if n.type == 'TEX_IMAGE')
image = bpy.data.images.load(str(source), check_existing=False)
image.pack()
texture.image = image
scene.render.resolution_x = 543
scene.render.resolution_y = 724
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
project = root / 'assets/working/2d-rig/female-head-sway-experiment.blend'
bpy.ops.wm.save_as_mainfile(filepath=str(project))
frames_dir = root / 'output/rig-2d-experiment/female-idle'
frames_dir.mkdir(parents=True, exist_ok=True)
for index, frame in enumerate((1, 9, 17, 25)):
    scene.frame_set(frame)
    scene.render.filepath = str(frames_dir / f'frame-{index}.png')
    bpy.ops.render.render(write_still=True)
