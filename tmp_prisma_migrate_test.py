import os
import sqlite3
import subprocess
from pathlib import Path

cwd = Path('c:\tupperware-yacuiba')
db_path = cwd / 'prisma' / 'new_clean_after_fix2.db'
if db_path.exists():
    db_path.unlink()

env = os.environ.copy()
env['DATABASE_URL'] = 'file:./prisma/new_clean_after_fix2.db'
proc = subprocess.run(['npx', 'prisma', 'migrate', 'deploy'], cwd=cwd, env=env, capture_output=True, text=True)
print('RETURNCODE=', proc.returncode)
print('STDOUT=')
print(proc.stdout)
print('STDERR=')
print(proc.stderr)
if proc.returncode != 0:
    raise SystemExit(1)

conn = sqlite3.connect(str(db_path))
cur = conn.cursor()
cur.execute("SELECT name FROM sqlite_master WHERE type='table';")
rows = cur.fetchall()
print('TABLES=')
for row in rows:
    print(row[0])
conn.close()
