from pathlib import Path
import sqlite3

paths = [Path('prisma/new_clean_after_fix2.db'), Path('prisma/prisma/new_clean_after_fix2.db')]
for p in paths:
    print('PATH:', p.resolve())
    print('EXISTS:', p.exists())
    if p.exists():
        print('SIZE:', p.stat().st_size)
        try:
            conn = sqlite3.connect(p)
            cur = conn.cursor()
            cur.execute("SELECT name FROM sqlite_master WHERE type='table';")
            rows = cur.fetchall()
            print('TABLES:', rows)
            conn.close()
        except Exception as e:
            print('ERROR OPENING DB:', type(e).__name__, e)
    print('---')
