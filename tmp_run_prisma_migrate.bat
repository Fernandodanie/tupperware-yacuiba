@echo off
setlocal enabledelayedexpansion
set DBPATH=prisma\new_clean_after_fix2.db
if exist "!DBPATH!" del /f /q "!DBPATH!"
set DATABASE_URL=file:./prisma/new_clean_after_fix2.db
echo DATABASE_URL=!DATABASE_URL!
where npx.cmd
npx.cmd prisma migrate deploy
if errorlevel 1 exit /b 1
exit /b 0
