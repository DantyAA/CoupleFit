#!/usr/bin/env python3
"""Inventory a user-provided C# project without copying its source or resources.
This is evidence of input availability, never evidence of runtime integration.
"""
import argparse
import hashlib
import json
import re
from pathlib import Path
import xml.etree.ElementTree as ET


def audit(root):
    root = root.resolve(strict=True)
    projects = []
    for path in sorted(root.rglob('*.csproj')):
        tree = ET.parse(path)
        references = []
        for ref in tree.findall('.//Reference'):
            hint = ref.findtext('HintPath')
            target = path.parent / hint.replace('\\', '/') if hint else None
            references.append({'assembly': ref.get('Include'), 'hint': hint,
                               'present': bool(target and target.is_file())})
        projects.append({'path': path.relative_to(root).as_posix(),
                         'framework': tree.findtext('.//TargetFramework'),
                         'references': references})
    files = []
    for path in sorted(root.rglob('*.cs')):
        data = path.read_bytes()
        text = data.decode('utf-8-sig', errors='replace')
        namespace = re.search(r'^namespace\s+([\w.]+)', text, re.MULTILINE)
        imports = sorted(set(re.findall(r'^using\s+([\w.]+)\s*;', text, re.MULTILINE)))
        files.append({'path': path.relative_to(root).as_posix(),
                      'namespace': namespace.group(1) if namespace else None,
                      'imports': imports,
                      'status': 'pending-analysis',
                      'destination': None,
                      'verification': [],
                      'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()})
    return {'schemaVersion': 1, 'sourceFiles': len(files), 'projects': projects,
            'dllFiles': sorted(p.relative_to(root).as_posix() for p in root.rglob('*.dll')),
            'contentDirectories': sorted(p.relative_to(root).as_posix() for p in root.rglob('Content') if p.is_dir()),
            'licenseFiles': sorted(p.relative_to(root).as_posix() for p in root.rglob('*')
                                   if p.is_file() and p.name.lower().startswith(('license', 'copying'))),
            'status': 'inventory-only; not compiled, ported, licensed or runtime-verified',
            'files': files}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    if args.output.resolve().is_relative_to(args.source.resolve()):
        parser.error('Write audit outside the source directory to keep it read-only')
    report = audit(args.source)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps({'sourceFiles': report['sourceFiles'],
                      'projects': len(report['projects']),
                      'missingReferences': sum(not ref['present'] for p in report['projects'] for ref in p['references']),
                      'dllFiles': len(report['dllFiles']), 'output': str(args.output)}, ensure_ascii=False))


if __name__ == '__main__':
    main()
