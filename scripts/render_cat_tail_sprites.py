"""Reproduce Tuantuan's nine-frame tail swish from the original blink atlas.

Run in Blender 5.2.5 LTS with Google's standalone libwebp 1.6.0 tools:
  blender -b --factory-startup --python scripts/render_cat_tail_sprites.py -- \
    --webp-bin /path/to/libwebp/bin --output /explicit/file.webp

https://developers.google.com/speed/webp/download
https://developers.google.com/speed/webp/docs/cwebp
"""

import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import struct
import subprocess
import sys
import tempfile
import zlib

import bpy


WIDTH = 543
HEIGHT = 724
ATLAS = Path(__file__).resolve().parents[1] / "assets" / "2d" / "silver-cat-blink.webp"
ATLAS_SHA256 = "5108bfcbfde4f8c2ff9f94cf4c35df746f8f239d32e59d7c53837fe911fc16a3"
UV_SHA256 = "3e7262528262e55459e02b72a8252a2d1b15f0ecaf8e68ef6e67eda0fcdb6997"
RELEASE_SHA256 = "b42d6c8b911bf790610d318bba367332a69e7e5b8e2812f1732ba48045e6f35e"
ANGLES = (0.0, -1.45, -3.25, -2.0, -0.6, 1.25, 2.15, 1.0, 0.0)
# Four or more pixels of padding around the measured alpha/color union.
TAIL_LEFT, TAIL_TOP, TAIL_RIGHT, TAIL_BOTTOM = 20, 56, 194, 206


def arguments():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--webp-bin", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--atlas", default=ATLAS, type=Path, help="Optional path to the exact original blink atlas")
    return parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def run(command, *args):
    result = subprocess.run([str(command), *map(str, args)], check=True, capture_output=True, text=True)
    return result.stdout if result.stdout else result.stderr


def webp_tools(bin_dir):
    suffix = ".exe" if os.name == "nt" else ""
    tools = tuple(bin_dir / (name + suffix) for name in ("cwebp", "dwebp"))
    for tool in tools:
        if not tool.is_file() or run(tool, "-version").strip().splitlines()[:1] != ["1.6.0"]:
            raise ValueError(f"Expected official libwebp 1.6.0 tool: {tool}")
    return tools


def make_grid(scene):
    columns, rows = 90, 120
    positions = [(x * WIDTH / columns, y * HEIGHT / rows)
                 for y in range(rows + 1) for x in range(columns + 1)]
    quads = []
    for row in range(rows):
        for column in range(columns):
            start = row * (columns + 1) + column
            quads.append((start, start + columns + 1, start + columns + 2, start + 1))
    mesh = bpy.data.meshes.new("Uncut original-frame grid")
    mesh.from_pydata([(x - WIDTH / 2, HEIGHT / 2 - y, 0) for x, y in positions], [], quads)
    mesh.update()
    uvs = mesh.uv_layers.new(name="Original blink atlas - first frame")
    for loop in mesh.loops:
        x, y = positions[loop.vertex_index]
        uvs.data[loop.index].uv = (x / (4 * WIDTH), 1 - y / HEIGHT)
    uv_values = [tuple(loop.uv) for loop in uvs.data]
    if hashlib.sha256(json.dumps(uv_values).encode()).hexdigest() != UV_SHA256:
        raise ValueError("First-frame atlas UVs differ from the approved grid")
    cat = bpy.data.objects.new("Tuantuan original pixels, one surface", mesh)
    scene.collection.objects.link(cat)
    return cat, positions


def ease(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def make_tail_key(cat, positions, angle):
    shape = cat.shape_key_add(name=f"Tail {angle:+g} degrees", from_mix=False)
    cosine, sine = math.cos(math.radians(angle)), math.sin(math.radians(angle))
    for index, (x, y) in enumerate(positions):
        # A continuous envelope holds the face, torso, paws and tail base still.
        weight = ease((207 - x) / 49) * ease((225 - y) / 99) * ease(x / 30)
        if weight == 0:
            continue
        dx, dy = x - 100, y - 203
        shape.data[index].co.x += weight * (dx * (cosine - 1) - dy * sine)
        shape.data[index].co.y -= weight * (dx * sine + dy * (cosine - 1))
    return shape


def original_material(atlas_path):
    atlas = bpy.data.images.load(str(atlas_path))
    if tuple(atlas.size) != (4 * WIDTH, HEIGHT):
        raise ValueError(f"Expected a four-frame {4 * WIDTH} x {HEIGHT} atlas")
    atlas.colorspace_settings.name = "Non-Color"
    material = bpy.data.materials.new("Original atlas - unlit RGBA")
    material.use_nodes = True
    material.surface_render_method = "BLENDED"
    nodes, links = material.node_tree.nodes, material.node_tree.links
    nodes.clear()
    image = nodes.new("ShaderNodeTexImage")
    image.image = atlas
    image.interpolation = "Closest"
    image.extension = "CLIP"
    emission = nodes.new("ShaderNodeEmission")
    transparent = nodes.new("ShaderNodeBsdfTransparent")
    mix = nodes.new("ShaderNodeMixShader")
    output = nodes.new("ShaderNodeOutputMaterial")
    links.new(image.outputs["Color"], emission.inputs["Color"])
    links.new(image.outputs["Alpha"], mix.inputs[0])
    links.new(transparent.outputs[0], mix.inputs[1])
    links.new(emission.outputs[0], mix.inputs[2])
    links.new(mix.outputs[0], output.inputs[0])
    return material


def render_frames(atlas_path, scratch):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "Raw"
    scene.view_settings.exposure = 0
    scene.view_settings.gamma = 1
    scene.render.resolution_percentage = 100
    scene.render.resolution_x = WIDTH
    scene.render.resolution_y = HEIGHT
    scene.render.filter_size = 0.01
    scene.eevee.taa_render_samples = 1

    cat, positions = make_grid(scene)
    cat.data.materials.append(original_material(atlas_path))
    cat.shape_key_add(name="Original exact geometry", from_mix=False)
    positive = make_tail_key(cat, positions, 3.5)
    negative = make_tail_key(cat, positions, -3.5)
    camera_data = bpy.data.cameras.new("Orthographic original frame")
    camera_data.type = "ORTHO"
    camera_data.ortho_scale = HEIGHT
    camera = bpy.data.objects.new("Orthographic view", camera_data)
    camera.location = (0, 0, 10)
    scene.collection.objects.link(camera)
    scene.camera = camera
    bpy.context.view_layer.objects.active = cat
    cat.select_set(True)

    for index, angle in enumerate(ANGLES):
        positive.value = max(0, angle) / 3.5
        negative.value = max(0, -angle) / 3.5
        bpy.context.view_layer.update()
        frame = scratch / f"frame-{index:02}.png"
        scene.render.filepath = str(frame)
        bpy.ops.render.render(write_still=True)
        yield frame


def decode_webp(dwebp, source, pam_path, width, height, crop=()):
    crop_options = ("-crop", *crop) if crop else ()
    run(dwebp, source, "-pam", "-quiet", *crop_options, "-o", pam_path)
    header, end, pixels = pam_path.read_bytes().partition(b"ENDHDR\n")
    if not end or not header.startswith(b"P7\n"):
        raise ValueError(f"Invalid PAM from {source.name}")
    fields = dict(line.split(maxsplit=1) for line in header.splitlines()[1:])
    if (fields.get(b"WIDTH"), fields.get(b"HEIGHT"), fields.get(b"DEPTH"), fields.get(b"MAXVAL")) != (
        str(width).encode(), str(height).encode(), b"4", b"255"
    ) or len(pixels) != width * height * 4:
        raise ValueError(f"Expected {width} x {height} 8-bit RGBA in {source.name}")
    return pixels


def decoded_renders(frames, scratch, cwebp, dwebp):
    intermediate = scratch / "render.webp"
    pam = scratch / "render.pam"
    for frame in frames:
        # Reuse the official decoder for RGBA extraction instead of adding an image dependency.
        run(cwebp, "-quiet", "-lossless", "-exact", frame, "-o", intermediate)
        yield decode_webp(dwebp, intermediate, pam, WIDTH, HEIGHT)


def composite_frame(original, rest, posed):
    frame = bytearray(original)
    output = memoryview(frame).cast("I")
    for index, (before, after) in enumerate(zip(memoryview(rest).cast("I"), memoryview(posed).cast("I"))):
        if before == after:
            continue
        y, x = divmod(index, WIDTH)
        if not (TAIL_LEFT <= x < TAIL_RIGHT and TAIL_TOP <= y < TAIL_BOTTOM):
            raise ValueError(f"Blender changed a pixel outside the tail region at ({x}, {y})")
        output[index] = after
    return frame


def make_sheet(original, rendered_frames):
    rest = next(rendered_frames)
    row_bytes = WIDTH * 4
    sheet_stride = row_bytes * len(ANGLES)
    sheet = bytearray(sheet_stride * HEIGHT)
    for index, posed in enumerate((rest, *rendered_frames)):
        frame = composite_frame(original, rest, posed)
        if (index == 0 or index == len(ANGLES) - 1) and frame != original:
            raise ValueError("The first and final frames must exactly match the original WebP")
        for row in range(HEIGHT):
            source = row * row_bytes
            target = row * sheet_stride + index * row_bytes
            sheet[target:target + row_bytes] = frame[source:source + row_bytes]
    return sheet


def write_png(destination, rgba, width, height):
    def chunk(name, data):
        return struct.pack(">I", len(data)) + name + data + struct.pack(">I", zlib.crc32(name + data))

    stride = width * 4
    rgba = memoryview(rgba)
    rows = b"".join(b"\0" + rgba[start:start + stride].tobytes() for start in range(0, len(rgba), stride))
    header = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    destination.write_bytes(
        b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(rows)) + chunk(b"IEND", b"")
    )


def main():
    if not bpy.app.background:
        raise RuntimeError("Use Blender background mode so the renderer does not replace an open project")
    args = arguments()
    atlas = args.atlas.expanduser().resolve(strict=True)
    output = args.output.expanduser().resolve()
    if output == atlas or output.suffix.lower() != ".webp":
        raise ValueError("Specify a separate output .webp file")
    if digest(atlas) != ATLAS_SHA256:
        raise ValueError(f"The atlas is not the approved Tuantuan original: {atlas}")
    cwebp, dwebp = webp_tools(args.webp_bin.expanduser().resolve())
    output.parent.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory(prefix=".cat-tail-", dir=output.parent) as staging:
        scratch = Path(staging)
        original = decode_webp(dwebp, atlas, scratch / "original.pam", WIDTH, HEIGHT, (0, 0, WIDTH, HEIGHT))
        sheet = make_sheet(original, decoded_renders(render_frames(atlas, scratch), scratch, cwebp, dwebp))
        sheet_width = WIDTH * len(ANGLES)
        png = scratch / "sheet.png"
        candidate = scratch / "sheet.webp"
        write_png(png, sheet, sheet_width, HEIGHT)
        run(cwebp, "-quiet", "-lossless", "-exact", "-m", 6, "-q", 100, png, "-o", candidate)
        if decode_webp(dwebp, candidate, scratch / "verified.pam", sheet_width, HEIGHT) != sheet:
            raise ValueError("Lossless WebP round trip changed sheet pixels")
        checksum = digest(candidate)
        if checksum != RELEASE_SHA256:
            print(f"Warning: this renderer did not reproduce the published SHA-256 {RELEASE_SHA256}", file=sys.stderr)
        os.replace(candidate, output)
    print(f"{output}: {sheet_width} x {HEIGHT}, SHA-256 {checksum}")


if __name__ == "__main__":
    main()
