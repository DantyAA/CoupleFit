"""Experimental cutout for the existing front-facing male illustration.

Usage: python3 -m pip install Pillow
       python3 assets/working/2d-rig/split-male-forearms.py

The forearms overlap the trouser silhouette; the hidden art is unavailable.
This is a reversible visual experiment, not a production animation or a
replacement for hand-painted inbetweens and a properly rigged character.
"""
from pathlib import Path
import json
import math
from PIL import Image, ImageDraw, ImageFilter, ImageChops

ROOT = Path(__file__).resolve().parents[3]
SOURCE = ROOT / 'assets/2d/avatar-male.webp'
OUT = ROOT / 'output/rig-male-forearms'
OUT.mkdir(parents=True, exist_ok=True)
im = Image.open(SOURCE).convert('RGBA')
assert im.size == (1086, 1448), 'Mask coordinates are specific to the current source artwork'
# Exact source-pixel coordinates, including a small overlap at the sleeve seam.
parts = {
    'left_forearm': {'pivot': (384, 716), 'polygon': [(341,712),(425,712),(419,753),(409,785),(415,825),(411,875),(397,894),(366,892),(342,879),(341,842),(346,797),(344,748)]},
    'right_forearm': {'pivot': (702, 716), 'polygon': [(660,712),(745,712),(742,755),(740,793),(748,837),(745,879),(723,893),(687,893),(671,876),(674,830),(672,789),(663,753)]},
}
alpha = im.getchannel('A')
masks = []
for name, spec in parts.items():
    mask = Image.new('L', im.size)
    ImageDraw.Draw(mask).polygon(spec['polygon'], fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(0.7))
    masks.append(mask)
    layer = im.copy()
    layer.putalpha(ImageChops.multiply(alpha, mask))
    layer.save(OUT / (name + '.png'))
combined = ImageChops.lighter(*masks)
body = im.copy()
body.putalpha(ImageChops.multiply(alpha, ImageChops.invert(combined)))
body.save(OUT / 'body.png')
manifest = {'source': str(SOURCE.relative_to(ROOT)), 'size': list(im.size), 'parts': parts, 'warning': 'Experimental flat cutout; occluded body is not reconstructed.'}
(OUT / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2)+'\n')
# Preview conservative motion, keeping joint positions fixed in image coordinates.
layers = {name: Image.open(OUT / (name + '.png')).convert('RGBA') for name in parts}
frames=[]
for frame in range(16):
    phase=math.sin(frame * 2 * math.pi / 16)
    result=body.copy()
    for name,spec in parts.items():
        angle=phase * (7 if name == 'left_forearm' else -7)
        moved=layers[name].rotate(angle, resample=Image.Resampling.BICUBIC, center=spec['pivot'])
        result=Image.alpha_composite(result,moved)
    # Checkerboard for reviewing transparency and seams.
    result.thumbnail((326,435), Image.Resampling.LANCZOS)
    bg=Image.new('RGB',result.size, '#eee7da')
    bg.paste(result,mask=result.getchannel('A'))
    frames.append(bg)
frames[0].save(OUT / 'forearm-preview.gif', save_all=True, append_images=frames[1:], duration=100, loop=0)
print('Generated experimental layers and preview:', OUT)
