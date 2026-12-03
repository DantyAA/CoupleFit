#!/usr/bin/env python3
"""Inventory a user-provided C# project without copying its source or resources.
This is evidence of input availability, never evidence of runtime integration.
"""
import argparse
import hashlib
import json
import re
import os
import tempfile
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


def preserve_progress(report, previous):
    """Keep results only for identical source bytes; changed inputs need review."""
    if not isinstance(previous, dict) or previous.get('schemaVersion') != 1 or not isinstance(previous.get('files'), list):
        raise ValueError('Existing inventory is invalid; refusing to overwrite progress')
    old = {}
    for record in previous['files']:
        if not isinstance(record, dict) or not isinstance(record.get('path'), str) or record['path'] in old or not isinstance(record.get('sha256'), str):
            raise ValueError('Existing file records are invalid or duplicated')
        old[record['path']] = record
    source_fields = {'path', 'sha256', 'bytes', 'namespace', 'imports'}
    for record in report['files']:
        prior = old.pop(record['path'], None)
        if not prior:
            continue
        if prior['sha256'] == record['sha256']:
            record.update({key: value for key, value in prior.items() if key not in source_fields})
        else:
            record['status'] = 'source-changed-needs-review'
            record['previousResult'] = {key: prior[key] for key in ['sha256', 'status', 'destination', 'verification', 'remaining'] if key in prior}
    # Missing files remain an obligation, not a way to improve completion counts.
    removed = {item['path']: item for item in previous.get('removedSources', [])}
    removed.update(old)
    current = {record['path'] for record in report['files']}
    report['removedSources'] = [value for key, value in sorted(removed.items()) if key not in current]
    if any(record['status'] != 'pending-analysis' for record in report['files']):
        report['status'] = 'file-by-file adaptation in progress; statuses do not imply whole-system completion'
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    if args.output.resolve().is_relative_to(args.source.resolve()):
        parser.error('Write audit outside the source directory to keep it read-only')
    report = audit(args.source)
    if args.output.exists():
        report = preserve_progress(report, json.loads(args.output.read_text()))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8', dir=args.output.parent, delete=False) as output:
        output.write(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
        temporary = output.name
    try:
        os.replace(temporary, args.output)
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)
    print(json.dumps({'sourceFiles': report['sourceFiles'],
                      'projects': len(report['projects']),
                      'missingReferences': sum(not ref['present'] for p in report['projects'] for ref in p['references']),
                      'dllFiles': len(report['dllFiles']), 'output': str(args.output)}, ensure_ascii=False))


if __name__ == '__main__':
    main()
