import os
from pathlib import Path
root = Path(r'C:\tupperware-yacuiba')
search_root = root / 'node_modules'
terms = ['injected env', 'tip: ⌁ auth for agents', 'vestauth']
results = {t: [] for t in terms}
count = 0
for dirpath, dirnames, filenames in os.walk(search_root):
    for fname in filenames:
        if not fname.lower().endswith(('.js', '.jsx', '.ts', '.tsx', '.json', '.md', '.cjs', '.mjs', '.txt')):
            continue
        p = Path(dirpath) / fname
        try:
            text = p.read_text(errors='ignore')
        except Exception:
            continue
        for t in terms:
            if t in text:
                results[t].append(str(p))
                count += 1
                if count > 200:
                    break
    if count > 200:
        break
print('RESULTS:')
for term, paths in results.items():
    print(term)
    for p in paths[:20]:
        print('  ', p)
    if len(paths) > 20:
        print('  ...', len(paths), 'paths total')
