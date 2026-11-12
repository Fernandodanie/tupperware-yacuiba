import os
from pathlib import Path
import sqlite3

path = Path('c:/tupperware-yacuiba/prisma/new_clean_after_fix2.db')
print('path', path)
print('exists', path.exists())
if path.exists():
    print('size', path.stat().st_size)
    conn = sqlite3.connect(path)
    cur = conn.cursor()
    cur.execute("SELECT name FROM sqlite_master WHERE type='table';")
    rows = cur.fetchall()
    print('rows', rows)
    conn.close()
