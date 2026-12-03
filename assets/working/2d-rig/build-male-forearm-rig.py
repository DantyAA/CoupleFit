"""Build an editable 2D cutout/armature prototype from split-male-forearms.py.

Run from repo root, after generating the layers:
/Applications/Blender.app/Contents/MacOS/Blender -b --python assets/working/2d-rig/build-male-forearm-rig.py

A deliberately limited front view: the flattened source has no hidden body art.
"""
import bpy, json, math
from pathlib import Path
from mathutils import Vector
root = Path.cwd()
source = root / 'output/rig-male-forearms'
data = json.loads((source / 'manifest.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 8
scene.render.resolution_x = 543
scene.render.resolution_y = 724
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'Standard'
w,h=data['size']; ratio=h/w
arm=bpy.data.armatures.new('CutoutArmature')
rig=bpy.data.objects.new('CutoutRig',arm); scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig; rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
body=arm.edit_bones.new('body'); body.head=(0,0,0); body.tail=(0,.2,0)
for name,part in data['parts'].items():
    x,y=part['pivot']; bone=arm.edit_bones.new(name)
    bone.head=(x/w-.5, ratio/2-y/w,0); bone.tail=(x/w-.5, ratio/2-y/w-.1,0)
    bone.parent=body
bpy.ops.object.mode_set(mode='OBJECT')
for i,name in enumerate(['body'] + list(data['parts'])):
    mesh=bpy.data.meshes.new(name+'Mesh')
    mesh.from_pydata([(-.5,-ratio/2,0),(.5,-ratio/2,0),(.5,ratio/2,0),(-.5,ratio/2,0)],[],[(0,1,2,3)])
    obj=bpy.data.objects.new(name,mesh); scene.collection.objects.link(obj)
    obj.location.z=i*.001
    uv=mesh.uv_layers.new(name='UVMap')
    for polygon in mesh.polygons:
        for idx,coords in zip(polygon.loop_indices,[(0,0),(1,0),(1,1),(0,1)]): uv.data[idx].uv=coords
    material=bpy.data.materials.new(name+'Material'); material.use_nodes=True
    nodes=material.node_tree.nodes; nodes.clear(); links=material.node_tree.links
    texture=nodes.new('ShaderNodeTexImage'); texture.image=bpy.data.images.load(str(source/(name+'.png')),check_existing=True); texture.image.pack()
    transparent=nodes.new('ShaderNodeBsdfTransparent'); emission=nodes.new('ShaderNodeEmission'); mix=nodes.new('ShaderNodeMixShader'); output=nodes.new('ShaderNodeOutputMaterial')
    links.new(texture.outputs['Color'],emission.inputs['Color']); links.new(texture.outputs['Alpha'],mix.inputs[0]); links.new(transparent.outputs[0],mix.inputs[1]); links.new(emission.outputs[0],mix.inputs[2]); links.new(mix.outputs[0],output.inputs[0]); obj.data.materials.append(material)
    group=obj.vertex_groups.new(name=name); group.add(list(range(4)),1,'REPLACE')
    modifier=obj.modifiers.new('Armature','ARMATURE'); modifier.object=rig
for name in data['parts']:
    bone=rig.pose.bones[name]; bone.rotation_mode='XYZ'
    for frame,value in [(1,0),(5,7 if name=='left_forearm' else -7),(9,0),(13,-7 if name=='left_forearm' else 7),(17,0)]:
        bone.rotation_euler.z=math.radians(value); bone.keyframe_insert(data_path='rotation_euler',frame=frame)
cam_data=bpy.data.cameras.new('Camera'); camera=bpy.data.objects.new('Camera',cam_data); scene.collection.objects.link(camera)
camera.location=(0,0,5); cam_data.type='ORTHO'; cam_data.ortho_scale=ratio; scene.camera=camera
scene.frame_start=1; scene.frame_end=16; scene.render.fps=10; scene.frame_set(5)
scene.render.filepath=str(source/'blender-pose.png'); bpy.ops.render.render(write_still=True)
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'assets/working/2d-rig/male-forearm-experiment.blend'))
