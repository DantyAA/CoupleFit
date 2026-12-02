"""Reproduce the lossless animation subset from the official free Standard zip."""
import copy
import hashlib
import json
import struct
import sys
import zipfile
from pathlib import Path

out = Path(__file__).parent
archive = Path(sys.argv[1])
z = zipfile.ZipFile(archive)
source_name = next(n for n in z.namelist() if n.endswith('/Unreal-Godot/UAL1_Standard.glb'))
source = z.read(source_name)
json_len = struct.unpack_from('<I', source, 12)[0]
doc = json.loads(source[20:20 + json_len])
binary = source[28 + json_len:]
selected = ['Idle_Loop', 'Walk_Loop', 'Walk_Formal_Loop', 'Interact', 'Idle_Talking_Loop']
doc['animations'] = [a for a in doc['animations'] if a['name'] in selected]
assert len(doc['animations']) == len(selected)
for animation in doc['animations']:
    # Preserve original rotation curves and pelvis translations byte-for-byte.
    animation['channels'] = [c for c in animation['channels'] if c['target']['path'] == 'rotation'
        or (c['target']['path'] == 'translation' and doc['nodes'][c['target']['node']].get('name') == 'pelvis')]
    used = sorted({c['sampler'] for c in animation['channels']})
    remap = {old: new for new, old in enumerate(used)}
    animation['samplers'] = [animation['samplers'][i] for i in used]
    for channel in animation['channels']:
        channel['sampler'] = remap[channel['sampler']]

refs = []
for mesh in doc.get('meshes', []):
    for primitive in mesh['primitives']:
        refs += [(primitive['attributes'], k) for k in primitive['attributes']]
        if 'indices' in primitive: refs.append((primitive, 'indices'))
        for target in primitive.get('targets', []): refs += [(target, k) for k in target]
for skin in doc.get('skins', []):
    if 'inverseBindMatrices' in skin: refs.append((skin, 'inverseBindMatrices'))
for animation in doc['animations']:
    for sampler in animation['samplers']: refs += [(sampler, 'input'), (sampler, 'output')]
used_accessors = sorted({obj[key] for obj, key in refs})
accessor_map = {old: new for new, old in enumerate(used_accessors)}
for obj, key in refs: obj[key] = accessor_map[obj[key]]
doc['accessors'] = [doc['accessors'][i] for i in used_accessors]
view_refs = []
for accessor in doc['accessors']:
    if 'bufferView' in accessor: view_refs.append((accessor, 'bufferView'))
    if 'sparse' in accessor:
        view_refs += [(accessor['sparse'][key], 'bufferView') for key in ['indices', 'values']]
for image in doc.get('images', []):
    if 'bufferView' in image: view_refs.append((image, 'bufferView'))
used_views = sorted({obj[key] for obj, key in view_refs})
view_map = {old: new for new, old in enumerate(used_views)}
views, packed = [], bytearray()
for i in used_views:
    view = copy.deepcopy(doc['bufferViews'][i])
    assert view['buffer'] == 0
    packed += b'\x00' * ((-len(packed)) % 4)
    offset = len(packed)
    packed += binary[view.get('byteOffset', 0):view.get('byteOffset', 0) + view['byteLength']]
    view['byteOffset'] = offset
    views.append(view)
for obj, key in view_refs: obj[key] = view_map[obj[key]]
doc['bufferViews'] = views
doc['buffers'] = [{'byteLength': len(packed)}]
encoded = json.dumps(doc, separators=(',', ':')).encode()
encoded += b' ' * ((-len(encoded)) % 4)
packed += b'\x00' * ((-len(packed)) % 4)
result = struct.pack('<III', 0x46546C67, 2, 28 + len(encoded) + len(packed))
result += struct.pack('<II', len(encoded), 0x4E4F534A) + encoded
result += struct.pack('<II', len(packed), 0x004E4942) + packed
(out / 'AdultLocomotion.glb').write_bytes(result)
for filename in ['License.txt', 'README.txt']:
    (out / ('SOURCE-' + filename)).write_bytes(z.read(next(n for n in z.namelist() if n.endswith('/' + filename))))
report = {'author': 'Quaternius', 'license': 'CC0-1.0',
    'official_url': 'https://quaternius.itch.io/universal-animation-library',
    'official_license_url': 'https://quaternius.com/packs/universalanimationlibrary.html',
    'edition': 'Standard free v3 / no root motion, archive dated 2026-06-17',
    'source_member': source_name, 'archive_sha256': hashlib.sha256(archive.read_bytes()).hexdigest(),
    'source_glb_sha256': hashlib.sha256(source).hexdigest(), 'subset_sha256': hashlib.sha256(result).hexdigest(),
    'source_bytes': len(source), 'subset_bytes': len(result),
    'clips': {a['name']: len(a['channels']) for a in doc['animations']},
    'processing': 'Lossless subset of authored rotation curves and pelvis translation; unused accessor/bufferViews removed. Original skeleton, rest transforms, skin, geometry, and materials preserved. No generated limb motion.'}
(out / 'PROVENANCE.json').write_text(json.dumps(report, indent=2) + '\n')
print(json.dumps(report, indent=2))
