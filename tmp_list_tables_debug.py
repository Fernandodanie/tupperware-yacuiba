import os
import sqlite3
path = 'prisma/new_clean_after_fix2.db'
print('path=', os.path.abspath(path))
print('exists=', os.path.exists(path))
if os.path.exists(path):
    print('size=', os.path.getsize(path))
    conn = sqlite3.connect(path)
    cur = conn.cursor()
    cur.execute("SELECT name FROM sqlite_master WHERE type='table';")
    rows = cur.fetchall()
    print('tables=')
    for row in rows:
        print(row[0])
    conn.close()
