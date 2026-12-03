"""Render transparent, consistently framed orthographic character sprites.

Run with Blender: blender -b --python scripts/render_character_sprites.py -- \
  --model path/to/character.glb --output /tmp/character-sprites
Pass --action <name> only for an existing animation; static meshes are not animated.
"""
import argparse
import json
import math
import os
import sys
from pathlib import Path

import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector


def arguments():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--model', required=True)
    parser.add_argument('--output', required=True)
    parser.add_argument('--width', type=int, default=256)
    parser.add_argument('--height', type=int, default=342)
    parser.add_argument('--samples', type=int, default=24)
    parser.add_argument('--action', help='Name of an existing Blender action; omit for a static render')
    parser.add_argument('--frames', type=int, default=4, help='Frames sampled for an action')
    parser.add_argument('--front-angle', type=float, default=0, help='Front camera angle in degrees; 0 looks from -Y')
    parser.add_argument('--elevation', type=float, default=15)
    parser.add_argument('--margin', type=float, default=1.25, help='Framing margin (increase for long limbs or props)')
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    args = parser.parse_args(argv)
    if min(args.width, args.height, args.samples, args.frames) < 1 or args.margin < 1:
        parser.error('dimensions, samples and frames must be positive; margin must be >= 1')
    return args


def renderable_meshes(layer_collection):
    collection = layer_collection.collection
    if layer_collection.exclude or collection.hide_render:
        return
    for obj in collection.objects:
        if obj.type == 'MESH' and not obj.hide_render:
            yield obj
    for child in layer_collection.children:
        yield from renderable_meshes(child)


def main():
    args = arguments()
    source = Path(args.model).expanduser().resolve()
    if not source.is_file() or source.suffix.lower() not in ('.glb', '.gltf'):
        raise ValueError('model must be an existing GLB/GLTF file')
    output = Path(args.output).expanduser().resolve()
    output.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(source))
    scene = bpy.context.scene
    # Importers may create hidden meshes for armature display. Frame only
    # renderable objects, counting each mesh once if linked to several collections.
    meshes = list(dict.fromkeys(renderable_meshes(bpy.context.view_layer.layer_collection)))
    if not meshes:
        raise ValueError('model has no renderable meshes')
    frame_rate = None
    if args.action:
        action = bpy.data.actions.get(args.action)
        if action is None:
            raise ValueError('action not found; available actions: ' + ', '.join(bpy.data.actions.keys()))
        armatures = [o for o in scene.objects if o.type == 'ARMATURE']
        if len(armatures) != 1:
            raise ValueError('action rendering requires exactly one armature; resolve the binding first')
        armatures[0].animation_data_create()
        armatures[0].animation_data.action = action
        start, end = action.frame_range
        frame_span = end - start
        if frame_span > 0:
            frame_rate = args.frames * scene.render.fps / (frame_span * scene.render.fps_base)
        # Avoid duplicating the endpoint in a looping animation.
        sample_frames = [start + frame_span * i / args.frames for i in range(args.frames)]
    else:
        sample_frames = [scene.frame_current]
    # Include each sampled pose and each view in a common bound, so the feet do
    # not shift due to per-frame auto-cropping. The margin is deliberately explicit.
    points = []
    for frame in sample_frames:
        scene.frame_set(int(frame), subframe=frame % 1)
        depsgraph = bpy.context.evaluated_depsgraph_get()
        for obj in meshes:
            evaluated = obj.evaluated_get(depsgraph)
            points.extend(evaluated.matrix_world @ Vector(corner) for corner in evaluated.bound_box)
    low = Vector(tuple(min(p[i] for p in points) for i in range(3)))
    high = Vector(tuple(max(p[i] for p in points) for i in range(3)))
    center = (low + high) / 2
    ground_reference = Vector((center.x, center.y, low.z))
    # The enclosing sphere accommodates all azimuths and avoids directional scale changes.
    radius = max((p - center).length for p in points)
    if radius <= 1e-6:
        raise ValueError('model has zero-sized bounds')
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = args.samples
    scene.cycles.use_denoising = True
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.resolution_x = args.width
    scene.render.resolution_y = args.height
    scene.render.resolution_percentage = 100
    scene.world = bpy.data.worlds.new('Soft ambient')
    scene.world.color = (0.25, 0.25, 0.25)
    for name, location, energy, size in [('Key', (3, -4, 6), 500, 5), ('Fill', (-4, -2, 3), 220, 5)]:
        data = bpy.data.lights.new(name, 'AREA')
        data.energy = energy * radius * radius
        data.shape = 'DISK'
        data.size = size * radius
        lamp = bpy.data.objects.new(name, data)
        scene.collection.objects.link(lamp)
        lamp.location = center + Vector(location) * radius
        lamp.rotation_euler = (center - lamp.location).to_track_quat('-Z', 'Y').to_euler()
    camera_data = bpy.data.cameras.new('Orthographic camera')
    camera_data.type = 'ORTHO'
    # ortho_scale covers width for landscape renders, height for portrait renders.
    camera_data.ortho_scale = 2 * radius * args.margin / min(1, args.width / args.height)
    camera = bpy.data.objects.new('Orthographic camera', camera_data)
    scene.collection.objects.link(camera)
    scene.camera = camera
    directions = {'front': 0, 'right': 90, 'back': 180, 'left': 270}
    manifest = {'model': source.name, 'action': args.action, 'static': not bool(args.action),
                'frameWidth': args.width, 'frameHeight': args.height, 'frameRate': frame_rate,
                'orthographicScale': camera_data.ortho_scale, 'directions': {}}
    for direction, offset in directions.items():
        angle = math.radians(args.front_angle + offset)
        elevation = math.radians(args.elevation)
        camera.location = center + Vector((math.sin(angle) * math.cos(elevation),
                                           -math.cos(angle) * math.cos(elevation),
                                           math.sin(elevation))) * radius * 5
        camera.rotation_euler = (center - camera.location).to_track_quat('-Z', 'Y').to_euler()
        bpy.context.view_layer.update()
        # Project the shared bounds reference into a top-origin sprite frame.
        # This point describes the model extent, independent of paw contact.
        projected = world_to_camera_view(scene, camera, ground_reference)
        files = []
        for index, frame in enumerate(sample_frames):
            scene.frame_set(int(frame), subframe=frame % 1)
            filename = f'{direction}-{index:03d}.png'
            scene.render.filepath = str(output / filename)
            bpy.ops.render.render(write_still=True)
            files.append(filename)
        # Phaser's sprite loader expects horizontal, equal-sized frames. Keep
        # the individual PNGs too, for visual review and extraction if needed.
        sheet = bpy.data.images.new(direction + '-sheet', width=args.width * len(files), height=args.height, alpha=True)
        canvas = np.zeros((args.height, args.width * len(files), 4), dtype=np.float32)
        for index, filename in enumerate(files):
            image = bpy.data.images.load(str(output / filename), check_existing=False)
            pixels = np.empty(args.width * args.height * 4, dtype=np.float32)
            image.pixels.foreach_get(pixels)
            canvas[:, index * args.width:(index + 1) * args.width, :] = pixels.reshape((args.height, args.width, 4))
            bpy.data.images.remove(image)
        sheet.pixels.foreach_set(canvas.ravel())
        sheet.file_format = 'PNG'
        sheet.filepath_raw = str(output / (direction + '-sheet.png'))
        sheet.save()
        bpy.data.images.remove(sheet)
        manifest['directions'][direction] = {
            'frames': files,
            'sheet': direction + '-sheet.png',
            'groundReferenceNormalized': {'x': projected.x, 'y': 1 - projected.y},
        }
    (output / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
    print('Rendered manifest:', output / 'manifest.json')


if __name__ == '__main__':
    main()
