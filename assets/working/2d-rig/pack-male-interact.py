"""Pack four Blender interact preview frames; requires Pillow."""
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parents[3]
source=root/'output/rig-male-forearms/interact'
frames=[Image.open(source/f'{i:02d}.png').convert('RGBA') for i in range(1,5)]
assert all(frame.size == (543,724) for frame in frames)
atlas=Image.new('RGBA',(543*4,724))
for i,frame in enumerate(frames): atlas.paste(frame,(i*543,0))
atlas.save(source/'male-interact-atlas.png')
frames[2].crop((300,320,385,390)).resize((680,560)).save(source/'sleeve-detail.png')
print(atlas.size,source/'male-interact-atlas.png')
