"""Local CC BY asset conversion. Does not reproduce Unity wind/lighting shaders."""
import bpy
import json
import math
import re
import struct
import numpy as np
from pathlib import Path
from mathutils import Vector, Matrix

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / 'source'
OUT = ROOT / 'converted'
OUT.mkdir(exist_ok=True)
GUIDS = json.loads((ROOT / 'UNITY-GUID-PATHS.json').read_text())
MODELS = ['StylisedTree1', 'StylisedTree3', 'StylisedTree5', 'StylisedTree9', 'StylisedBush', 'Rock1']

def make_material(source_path):
    text = (SOURCE / source_path).read_text()
    name = Path(source_path).stem
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.diffuse_color = (0.6, 0.7, 0.4, 1)
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    shader = nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value = 0.92
    shader.inputs['Metallic'].default_value = 0
    shader.inputs['Specular IOR Level'].default_value = 0.15
    is_leaf = 'Leaf' in name or 'Bush' in name
    key = 'Texture2D_5F2FA852' if is_leaf else '_BaseMap'
    hit = re.search(re.escape(key) + r':\s*\n\s*m_Texture: \{[^}\n]*guid: ([a-f0-9]+)', text)
    texture_path = GUIDS.get(hit.group(1)) if hit else None
    if texture_path:
        tex = nodes.new('ShaderNodeTexImage')
        tex.image = bpy.data.images.load(str(SOURCE / texture_path), check_existing=True)
        if is_leaf:
            # Keep the author's hand-painted opacity/detail; use a calm garden palette.
            # This is an explicitly adapted material, not a port of the Unity shader.
            # Bake the tint into a derivative PNG: arbitrary Blender node graphs
            # do not survive standard glTF export, as the Babylon test revealed.
            baked = tex.image.copy()
            rgba = np.array(baked.pixels[:], dtype=np.float32).reshape((-1, 4))
            rgba[:, :3] *= np.array([0.36, 0.55, 0.20], dtype=np.float32)
            baked.pixels[:] = rgba.reshape(-1)
            baked.filepath_raw = str(OUT / (name + '-garden-tint.png'))
            baked.file_format = 'PNG'
            baked.save()
            tex.image = baked
            links.new(tex.outputs['Color'], shader.inputs['Base Color'])
            links.new(tex.outputs['Alpha'], shader.inputs['Alpha'])
            mat.surface_render_method = 'DITHERED'
            mat.use_backface_culling = False
            mat['alpha_cutoff'] = 0.5
        else:
            links.new(tex.outputs['Color'], shader.inputs['Base Color'])
    else:
        shader.inputs['Base Color'].default_value = (0.48, 0.48, 0.44, 1)
    return mat

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
reports = []
groups = []
for model in MODELS:
    fbx = SOURCE / 'Assets/Stylised Nature/Models' / (model + '.fbx')
    metadata = fbx.with_suffix('.fbx.meta').read_text()
    mapping = dict(re.findall(r'name: ([^\n]+)\n\s+second: \{fileID: 2100000, guid: ([a-f0-9]+)', metadata))
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=str(fbx))
    objects = list(set(bpy.data.objects) - before)
    meshes = [o for o in objects if o.type == 'MESH']
    # The source FBX mesh is authored Y-up without a matching FBX axis declaration.
    # Correct the entire imported group, then put its base at the origin.
    for obj in objects:
        if obj.parent not in objects:
            obj.matrix_world = Matrix.Rotation(math.pi / 2, 4, 'X') @ obj.matrix_world
    bpy.context.view_layer.update()
    source_points = [o.matrix_world @ Vector(v) for o in meshes for v in o.bound_box]
    center = Vector([(min(v[i] for v in source_points) + max(v[i] for v in source_points)) / 2
                     for i in range(3)])
    center.z = min(v.z for v in source_points)
    for obj in objects:
        if obj.parent not in objects:
            obj.matrix_world = Matrix.Translation(-center) @ obj.matrix_world
    bpy.context.view_layer.update()
    material_names = []
    for obj in meshes:
        for slot in obj.material_slots:
            if not slot.material:
                continue
            imported = re.sub(r'\.\d+$', '', slot.material.name)
            guid = mapping.get(imported)
            if guid and guid in GUIDS:
                slot.material = make_material(GUIDS[guid])
                material_names.append(slot.material.name)
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    dest = OUT / (model + '.glb')
    bpy.ops.export_scene.gltf(filepath=str(dest), export_format='GLB', use_selection=True,
                              export_animations=False, export_materials='EXPORT')
    # Explicit glTF alpha test: foliage should cast cutout shadows and avoid
    # alpha-sort artefacts. Keep original alpha texture embedded.
    binary = dest.read_bytes()
    json_length = struct.unpack_from('<I', binary, 12)[0]
    gltf = json.loads(binary[20:20 + json_length])
    for material in gltf.get('materials', []):
        if 'Leaf' in material.get('name', '') or 'Bush' in material.get('name', ''):
            material['alphaMode'] = 'MASK'
            material['alphaCutoff'] = 0.5
    encoded = json.dumps(gltf, separators=(',', ':')).encode()
    encoded += b' ' * (-len(encoded) % 4)
    chunks = struct.pack('<II', len(encoded), 0x4e4f534a) + encoded + binary[20 + json_length:]
    dest.write_bytes(struct.pack('<4sII', b'glTF', 2, 12 + len(chunks)) + chunks)
    points = [o.matrix_world @ Vector(v) for o in meshes for v in o.bound_box]
    low = Vector([min(v[i] for v in points) for i in range(3)])
    high = Vector([max(v[i] for v in points) for i in range(3)])
    reports.append({'model': model, 'path': str(dest), 'boundsMin': list(low), 'boundsMax': list(high),
                    'meshObjects': len(meshes), 'polygonCount': sum(len(o.data.polygons) for o in meshes),
                    'materials': material_names})
    groups.append((objects, low, high, model))

# Arrange a real geometry/material preview, separate from the game under development.
for index, (objects, low, high, name) in enumerate(groups):
    parent = bpy.data.objects.new(name + '_PreviewRoot', None)
    bpy.context.collection.objects.link(parent)
    for obj in objects:
        if obj.parent not in objects:
            obj.parent = parent
    target_h = 3.5 if 'Tree' in name else 0.8
    scale = target_h / max(0.01, high.z - low.z)
    parent.scale = (scale,) * 3
    parent.location = ((index % 3 - 1) * 3.2, (index // 3) * 3.7,
                       -low.z * scale)

bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, -0.03))
ground = bpy.context.object
mat = bpy.data.materials.new('Preview Ground')
mat.diffuse_color = (0.69, 0.73, 0.59, 1)
ground.data.materials.append(mat)
world = bpy.context.scene.world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (0.77, 0.84, 0.90, 1)
world.node_tree.nodes['Background'].inputs[1].default_value = 0.65
bpy.ops.object.light_add(type='AREA', location=(-4, -5, 10))
light = bpy.context.object
light.data.energy = 1600
light.data.shape = 'DISK'
light.data.size = 8
bpy.ops.object.camera_add(location=(10, -15, 10))
camera = bpy.context.object
camera.rotation_euler = (Vector((0, 1.7, 1.5)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
camera.data.type = 'ORTHO'
camera.data.ortho_scale = 13.2
scene = bpy.context.scene
scene.camera = camera
scene.render.engine = 'CYCLES'
scene.cycles.samples = 24
scene.render.resolution_x = 1280
scene.render.resolution_y = 900
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.filepath = str(OUT / 'environment-material-preview.png')
scene.view_settings.view_transform = 'AgX'
(OUT / 'CONVERSION-REPORT.json').write_text(json.dumps(reports, indent=2) + '\n')
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'environment-preview.blend'))
bpy.ops.render.render(write_still=True)
