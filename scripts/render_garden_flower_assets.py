"""Render actual CC0 Poly Haven flowers + a procedural empty wooden planter.
Blender -b --python scripts/render_garden_flower_assets.py -- --output assets/2d/garden
No image repainting, generative model, source glTF modification or game-state writes.
"""
import argparse
import hashlib
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'assets/local-licensed/polyhaven-garden-research'

def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.samples=32
    scene.cycles.use_denoising=True
    scene.render.film_transparent=True
    scene.render.resolution_x=768
    scene.render.resolution_y=768
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.render.image_settings.color_mode='RGBA'
    scene.view_settings.view_transform='Standard'
    scene.world=bpy.data.worlds.new('Warm garden daylight')
    scene.world.use_nodes=True
    scene.world.node_tree.nodes['Background'].inputs['Color'].default_value=(.82,.88,1,1)
    scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value=.65
    for name,position,energy,size,color in [
        ('Warm soft key',(-3,-4,7),850,5,(1,.84,.66)),
        ('Cool sky fill',(4,-1,5),450,5,(.76,.86,1)),
        ('Warm rim',(1,4,6),650,4,(1,.94,.8))]:
        light=bpy.data.lights.new(name,'AREA');light.energy=energy;light.shape='DISK';light.size=size;light.color=color
        obj=bpy.data.objects.new(name,light);scene.collection.objects.link(obj);obj.location=position;obj.rotation_euler=(-obj.location).to_track_quat('-Z','Y').to_euler()
    return scene

def bounds(objects):
    points=[obj.matrix_world@Vector(corner) for obj in objects for corner in obj.bound_box]
    return points,Vector(tuple(min(p[i] for p in points) for i in range(3))),Vector(tuple(max(p[i] for p in points) for i in range(3)))

def frame(scene,objects):
    bpy.context.view_layer.update()
    points,low,high=bounds(objects);target=(low+high)/2
    camera=bpy.data.objects.new('Garden orthographic camera',bpy.data.cameras.new('Garden orthographic camera'))
    scene.collection.objects.link(camera);camera.location=target+Vector((5,-7,8));camera.rotation_euler=(target-camera.location).to_track_quat('-Z','Y').to_euler();camera.data.type='ORTHO';scene.camera=camera
    rotation=camera.rotation_euler.to_matrix().transposed();projected=[rotation@(p-target) for p in points]
    camera.data.ortho_scale=max(max(p.x for p in projected)-min(p.x for p in projected),max(p.y for p in projected)-min(p.y for p in projected))*1.16

def flowers(kind):
    bpy.ops.import_scene.gltf(filepath=str(SOURCE/kind/(kind+'_1k.gltf')))
    imported=[obj for obj in bpy.context.scene.objects if obj.type=='MESH']
    bpy.context.view_layer.update()
    if kind=='flower_gazania':
        # The source includes leafy non-flowering variants. Taller bounds select
        # the actual flower-bearing meshes rather than inventing blooms.
        chosen=sorted(imported,key=lambda obj:bounds([obj])[2].z-bounds([obj])[1].z,reverse=True)[:3]
    else:
        chosen=sorted(imported,key=lambda obj:obj.name)
    print('FLOWER_VARIANTS',kind,[obj.name for obj in chosen],flush=True)
    for obj in imported:
        if obj not in chosen:bpy.data.objects.remove(obj,do_unlink=True)
    positions=[(-.21,-.1),(.2,-.06),(0,.2)] if kind=='flower_gazania' else [(-.14,-.08),(.16,-.04),(0,.14)]
    for index,obj in enumerate(chosen):
        bpy.context.view_layer.update();_,low,high=bounds([obj]);centre=(low+high)/2
        # Each source variant was supplied as part of an authoring layout.
        # Reassemble actual meshes around their own ground contact, not a bitmap.
        size=max(high.x-low.x,high.y-low.y)
        factor=(.85 if kind=='flower_gazania' else 1.05)/size
        obj.location-=Vector((centre.x,centre.y,low.z));obj.scale*=factor;obj.location*=factor
        obj.location.x+=positions[index][0];obj.location.y+=positions[index][1]
    return chosen

def wood():
    material=bpy.data.materials.new('Original procedural honey oak');material.use_nodes=True
    nodes=material.node_tree.nodes;links=material.node_tree.links;bsdf=nodes.get('Principled BSDF');bsdf.inputs['Roughness'].default_value=.58
    tex=nodes.new('ShaderNodeTexCoord');mapping=nodes.new('ShaderNodeVectorMath');mapping.operation='MULTIPLY';mapping.inputs[1].default_value=(1.3,35,9);links.new(tex.outputs['Generated'],mapping.inputs[0])
    grain=nodes.new('ShaderNodeTexNoise');grain.inputs['Scale'].default_value=3;grain.inputs['Detail'].default_value=4;grain.inputs['Roughness'].default_value=.65;links.new(mapping.outputs['Vector'],grain.inputs['Vector'])
    ramp=nodes.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].position=.18;ramp.color_ramp.elements[0].color=(.08,.025,.008,1);ramp.color_ramp.elements[1].position=.83;ramp.color_ramp.elements[1].color=(.38,.16,.045,1);links.new(grain.outputs['Fac'],ramp.inputs[0]);links.new(ramp.outputs['Color'],bsdf.inputs['Base Color'])
    bump=nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.2;bump.inputs['Distance'].default_value=.025;links.new(grain.outputs['Fac'],bump.inputs['Height']);links.new(bump.outputs['Normal'],bsdf.inputs['Normal'])
    return material

def material(name,color,roughness=.6,metallic=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;bsdf=m.node_tree.nodes.get('Principled BSDF');bsdf.inputs['Base Color'].default_value=(*color,1);bsdf.inputs['Roughness'].default_value=roughness;bsdf.inputs['Metallic'].default_value=metallic;return m

def box(name,location,scale,mat,bevel=.025):
    bpy.ops.mesh.primitive_cube_add(size=1,location=location);obj=bpy.context.object;obj.name=name;obj.dimensions=scale;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);obj.data.materials.append(mat)
    modifier=obj.modifiers.new('Soft crafted edges','BEVEL');modifier.width=bevel;modifier.segments=4;obj.modifiers.new('Weighted plank normals','WEIGHTED_NORMAL');return obj

def planter():
    oak=wood();soil=material('Unplanted dark soil',(.07,.035,.016),.95);brass=material('Aged warm brass',(.5,.27,.065),.4,.65);parts=[]
    for z in [.37,.60,.83]:
        for y in [-.49,.49]:parts.append(box('Separate long oak plank',(0,y,z),(2.4,.105,.215),oak))
        for x in [-1.15,1.15]:parts.append(box('Separate end oak plank',(x,0,z),(.105,.97,.215),oak))
    for x in [-1.17,1.17]:
        for y in [-.49,.49]:
            parts.append(box('Corner post',(x,y,.48),(.15,.15,.96),oak,.035))
            for z in [.24,.76]:
                bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=.036,location=(x,y-.083 if y<0 else y+.083,z));obj=bpy.context.object;obj.name='Brass joinery stud';obj.scale=(1,.35,1);obj.data.materials.append(brass);parts.append(obj)
    for y in [-.5,.5]:parts.append(box('Top edge rail',(0,y,.96),(2.55,.17,.09),oak))
    for x in [-1.18,1.18]:parts.append(box('Top side rail',(x,0,.96),(.17,.83,.09),oak))
    parts.append(box('Recessed empty soil',(0,0,.73),(2.16,.82,.11),soil,.015))
    return parts

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--output',default=str(ROOT/'assets/2d/garden'));args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    output=Path(args.output).resolve();output.mkdir(parents=True,exist_ok=True);report=[]
    for kind,name in [('flower_gazania','gazania'),('flower_heliophila','heliophila'),(None,'empty-planter')]:
        scene=setup();objects=flowers(kind) if kind else planter();frame(scene,objects);path=output/(name+'.png');scene.render.filepath=str(path);bpy.ops.render.render(write_still=True)
        report.append({'name':name,'source':str(SOURCE/kind/(kind+'_1k.gltf')) if kind else 'Original procedural plank geometry and noise wood material in this script','file':str(path),'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'cameraElevation':'approximately 43 degrees','resolution':[768,768],'transparent':True})
    print('GARDEN_RENDER_REPORT '+json.dumps(report),flush=True)
if __name__=='__main__':main()
