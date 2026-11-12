@echo off
setlocal enabledelayedexpansion
echo BEFORE:
dir prisma\new_clean_after_fix2.db
set "DATABASE_URL=file:./prisma/new_clean_after_fix2.db"
echo DATABASE_URL=[%DATABASE_URL%]
del prisma\new_clean_after_fix2.db 2>nul
npx.cmd prisma migrate deploy
echo AFTER:
dir prisma\new_clean_after_fix2.db
pause
