import os
import sqlite3
import subprocess
from pathlib import Path

cwd = Path(r'C:\tupperware-yacuiba')
db_path = cwd / 'prisma' / 'new_clean_after_fix2.db'
if db_path.exists():
    db_path.unlink()

env = os.environ.copy()
env['DATABASE_URL'] = 'file:./prisma/new_clean_after_fix2.db'

npx_path = Path(r'C:\Program Files\nodejs\npx.cmd')
if not npx_path.exists():
    raise FileNotFoundError(f'{npx_path} not found')

print('Running migrate deploy against', db_path)
proc = subprocess.run([str(npx_path), 'prisma', 'migrate', 'deploy'], cwd=str(cwd), env=env, capture_output=True, text=True)
print('returncode=', proc.returncode)
print('stdout=')
print(proc.stdout)
print('stderr=')
print(proc.stderr)
if proc.returncode != 0:
    raise SystemExit(proc.returncode)

conn = sqlite3.connect(str(db_path))
cur = conn.cursor()
cur.execute("SELECT name FROM sqlite_master WHERE type='table';")
rows = cur.fetchall()
print('TABLES:')
for row in rows:
    print(row[0])
conn.close()
