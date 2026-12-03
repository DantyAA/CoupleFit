"""Pack female idle rig renders in a horizontal RGBA spritesheet (requires Pillow)."""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
frames_dir = root / 'output/rig-2d-experiment/female-idle'
frames = [Image.open(frames_dir / f'frame-{i}.png').convert('RGBA') for i in range(4)]
if any(frame.size != (543, 724) for frame in frames):
    raise ValueError('All frames must be 543 × 724')
sheet = Image.new('RGBA', (543 * len(frames), 724))
for i, frame in enumerate(frames):
    sheet.paste(frame, (i * 543, 0))
sheet.save(root / 'assets/2d/avatar-female-rig-idle.png', optimize=True)
