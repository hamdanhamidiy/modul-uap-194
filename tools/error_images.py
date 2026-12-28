"""Ambil contoh citra salah tebak yang tampil di web dari arsip EuroSAT RGB asli ke web/public/salah.

Pemakaian: python tools/error_images.py EuroSAT_RGB.zip
Arsip: https://zenodo.org/records/7711810 (Helber dkk.). Setiap citra dicocokkan dengan SHA-256 di manifest.
"""
from pathlib import Path
from collections import defaultdict
import csv, hashlib, sys, zipfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'web/public/salah'


def rows(name):
    with (ROOT / 'results' / name).open(newline='', encoding='utf-8') as f:
        return list(csv.DictReader(f))


base = lambda path: path.rsplit('/', 1)[-1]
manifest = {base(r['path']): r['sha256'] for r in rows('split_manifest_seed42.csv')}
# Urutan dan jumlahnya sama dengan web/lib/errors.ts dan ErrorAnalysis.tsx: tiga pasangan kelas, empat citra.
PAIRS, EXAMPLES = 3, 4
count, weight, members_of = defaultdict(int), defaultdict(float), defaultdict(set)
for model in ('ResNet18', 'MobileNetV2'):
    for r in rows(f'{model}_test_predictions.csv'):
        if r['prediction'] != r['actual_class']:
            pair, name = tuple(sorted((r['actual_class'], r['prediction']))), base(r['path'])
            count[pair] += 1
            weight[name] += 1 + int(float(r['confidence']) * 1000) / 1000
            members_of[pair].add(name)
wanted = {name for pair in sorted(count, key=count.get, reverse=True)[:PAIRS]
          for name in sorted(members_of[pair], key=weight.get, reverse=True)[:EXAMPLES]}
OUT.mkdir(parents=True, exist_ok=True)
with zipfile.ZipFile(sys.argv[1]) as archive:
    members = {base(n): n for n in archive.namelist() if base(n) in wanted}
    for name in sorted(wanted):
        data = archive.read(members[name])
        assert hashlib.sha256(data).hexdigest() == manifest[name], f'{name} berbeda dari manifest'
        (OUT / name).write_bytes(data)
print(len(wanted), 'citra cocok dengan manifest')
