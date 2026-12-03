"""Build a limited 2D idle from CC0 Quaternius 3D Idle_Loop torso/head samples.
No limb movement: the original art is a single flattened illustration.
Run from repo root with Blender background mode.
"""
import bpy, os, math
from mathutils import Quaternion
from math import radians
root=os.getcwd()
bpy.ops.wm.open_mainfile(filepath=os.path.join(root,'assets/working/2d-rig/male-head-sway-experiment.blend'))
scene=bpy.context.scene
rig=bpy.data.objects['Simple rig']
rig.animation_data_clear()
existing=set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=os.path.join(root,'assets/third-party/quaternius-ual/AdultLocomotion.glb'))
source=bpy.data.objects['Armature']
source.animation_data.action=bpy.data.actions['Idle_Loop']
samples=[]
for f in (0,15,30,45):
    scene.frame_set(f)
    samples.append((source.pose.bones['spine_03'].rotation_quaternion.to_euler().x, source.pose.bones['Head'].rotation_quaternion.to_euler().x))
# Project 3D forward tilt as a deliberately subtle 2D head/body lean;
# sampled relative to the first pose, not a direct bone-for-bone retarget.
for i,(spine,head) in enumerate(samples):
    for name,val,scale in [('body',spine-samples[0][0],0.35),('head',head-samples[0][1],0.8)]:
        bone=rig.pose.bones[name]; bone.rotation_mode='XYZ'
        bone.rotation_euler=(0.0,max(-radians(2),min(radians(2),val*scale)),0.0)
        bone.keyframe_insert(data_path='rotation_euler',frame=i+1)
# Close the cycle in the editable file.
for name in ('body','head'):
    bone=rig.pose.bones[name]; bone.rotation_euler=(0,0,0); bone.keyframe_insert(data_path='rotation_euler',frame=5)
for ob in list(bpy.data.objects):
    if ob not in existing: bpy.data.objects.remove(ob,do_unlink=True)
scene.render.resolution_x=543; scene.render.resolution_y=724; scene.render.resolution_percentage=100
scene.render.film_transparent=True
scene.render.image_settings.file_format='PNG'; scene.render.image_settings.color_mode='RGBA'
scene.frame_start=1; scene.frame_end=5; scene.render.fps=4
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(root,'assets/working/2d-rig/male-idle-cc0.blend'))
os.makedirs(os.path.join(root,'output/rig-2d-idle'), exist_ok=True)
for f in range(1,5):
    scene.frame_set(f)
    scene.render.filepath=os.path.join(root,'output/rig-2d-idle/male-idle-%02d.png'%f)
    bpy.ops.render.render(write_still=True)
print('SOURCE_SAMPLES',samples)
