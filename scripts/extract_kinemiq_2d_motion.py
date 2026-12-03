#!/usr/bin/env python3
"""Extract reproducible exploratory arm curves from the CC0 Action_interact GLB.

The resulting dominant-axis twist is a *2D adaptation input*, not a rigged or
camera-accurate motion. See the generated JSON for projection metadata. Apply
only to separately illustrated limbs and visually review before game use.
"""
import argparse
import hashlib
import json
import math
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'assets/third-party/kinemiq-cc0/Action_interact.glb'
OUTPUT = ROOT / 'assets/working/2d-rig/action-interact-curves.json'
BONES = ('upperarm_l', 'lowerarm_l', 'hand_l', 'upperarm_r', 'lowerarm_r', 'hand_r')


def read_glb(path):
    raw = path.read_bytes()
    magic, version, total = struct.unpack_from('<4sII', raw)
    if magic != b'glTF' or version != 2 or total != len(raw):
        raise ValueError('Invalid GLB header')
    size, kind = struct.unpack_from('<I4s', raw, 12)
    if kind != b'JSON':
        raise ValueError('Missing JSON chunk')
    doc = json.loads(raw[20:20 + size])
    start = 20 + size
    binary_size, kind = struct.unpack_from('<I4s', raw, start)
    if kind != b'BIN\x00':
        raise ValueError('Missing BIN chunk')
    return raw, doc, raw[start + 8:start + 8 + binary_size]


def accessor(doc, binary, index, expected):
    a = doc['accessors'][index]
    if a['componentType'] != 5126 or a['type'] != expected or 'sparse' in a:
        raise ValueError('Expected non-sparse float accessor: ' + expected)
    view = doc['bufferViews'][a['bufferView']]
    if view.get('buffer', 0) != 0:
        raise ValueError('Unexpected external buffer')
    count = {'SCALAR': 1, 'VEC4': 4}[expected]
    size = count * 4
    stride = view.get('byteStride', size)
    start = view.get('byteOffset', 0) + a.get('byteOffset', 0)
    end = start + max(0, a['count'] - 1) * stride + size
    if stride < size or end > len(binary) or end > view.get('byteOffset', 0) + view['byteLength']:
        raise ValueError('Accessor outside buffer view')
    return [struct.unpack_from('<' + 'f' * count, binary, start + i * stride) for i in range(a['count'])]


def multiply(a, b):
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return (aw*bx + ax*bw + ay*bz - az*by,
            aw*by - ax*bz + ay*bw + az*bx,
            aw*bz + ax*by - ay*bx + az*bw,
            aw*bw - ax*bx - ay*by - az*bz)


def project(quaternions):
    # q0^-1 * q expresses each sample relative to the source's initial pose.
    x, y, z, w = quaternions[0]
    relative = [multiply((-x, -y, -z, w), q) for q in quaternions]
    # A GLTF quaternion can flip sign without changing its orientation.
    continuous = []
    for q in relative:
        if continuous and sum(a*b for a, b in zip(q, continuous[-1])) < 0:
            q = tuple(-v for v in q)
        continuous.append(q)
    axis = max(range(3), key=lambda i: max(abs(q[i]) for q in continuous))
    angles = []
    for q in continuous:
        angle = 2 * math.atan2(q[axis], q[3])
        if angles:
            while angle - angles[-1] > math.pi:
                angle -= 2 * math.pi
            while angle - angles[-1] < -math.pi:
                angle += 2 * math.pi
        angles.append(angle)
    peak = max(abs(a) for a in angles)
    # A static arm has no meaningful direction and must not be amplified.
    normalized = [0.0 if peak < 1e-5 else a / peak for a in angles]
    return 'xyz'[axis], math.degrees(peak), normalized


def extract(path):
    raw, doc, binary = read_glb(path)
    animation, = doc['animations']
    curves = {}
    for channel in animation['channels']:
        target = channel['target']
        name = doc['nodes'][target['node']]['name']
        if name not in BONES or target['path'] != 'rotation':
            continue
        sampler = animation['samplers'][channel['sampler']]
        if sampler.get('interpolation', 'LINEAR') != 'LINEAR':
            raise ValueError('Only linear source interpolation supported')
        times = [t[0] for t in accessor(doc, binary, sampler['input'], 'SCALAR')]
        values = accessor(doc, binary, sampler['output'], 'VEC4')
        if len(times) != len(values) or not times or any(a >= b for a, b in zip(times, times[1:])):
            raise ValueError('Invalid animation samples')
        axis, peak, normalized = project(values)
        curves[name] = {'local_twist_axis': axis, 'peak_degrees': round(peak, 5),
                        'samples': [[round(t, 6), round(v, 6)] for t, v in zip(times, normalized)]}
    if set(curves) != set(BONES):
        raise ValueError('Missing arm curves')
    return {'schema_version': 1,
            'source': {'file': 'assets/third-party/kinemiq-cc0/Action_interact.glb',
                       'sha256': hashlib.sha256(raw).hexdigest(),
                       'animation': animation.get('name'),
                       'license': 'CC0-1.0',
                       'provenance': 'assets/third-party/kinemiq-cc0/README.md'},
            'duration_seconds': max(s['samples'][-1][0] for s in curves.values()),
            'projection': 'Relative to initial quaternion; dominant local-axis twist, per-bone normalized to peak absolute angle. Static curves stay zero. Not camera projection or a direct retarget.',
            'curves': curves}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true', help='verify the committed output is current')
    args = parser.parse_args()
    content = json.dumps(extract(SOURCE), ensure_ascii=False, indent=2) + '\n'
    if args.check:
        if not OUTPUT.exists() or OUTPUT.read_text() != content:
            raise SystemExit('Motion data is missing or stale')
        print('Motion data matches source')
    else:
        OUTPUT.write_text(content)
        print('Wrote', OUTPUT.relative_to(ROOT))


if __name__ == '__main__':
    main()
