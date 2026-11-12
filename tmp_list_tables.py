import sqlite3
conn = sqlite3.connect('prisma/new_clean_after_fix2.db')
cur = conn.cursor()
cur.execute("SELECT name FROM sqlite_master WHERE type='table';")
rows = cur.fetchall()
for row in rows:
    print(row[0])
conn.close()
