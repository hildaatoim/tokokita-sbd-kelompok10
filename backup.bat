@echo off
rem Pakai:  backup.bat full   atau   backup.bat inc
setlocal
set "DIR=%USERPROFILE%\Downloads\backup_sbd\auto"
set "DATADIR=C:\laragon\data\mysql-8"
rem Isi dengan folder flashdisk atau Google Drive PRIBADI, contoh: E:\backup_sbd
set "OFFSITE="
for /d %%D in ("C:\laragon\bin\mysql\mysql-8*") do set "BIN=%%D\bin"
for /f %%T in ('powershell -NoProfile -Command "Get-Date -Format yyyyMMdd_HHmm"') do set "TS=%%T"
if not exist "%DIR%\binlog" mkdir "%DIR%\binlog"

if /i "%1"=="full" (
  "%BIN%\mysqldump.exe" -u root --single-transaction --routines --triggers --source-data=2 --flush-logs --databases toko_sbd --result-file="%DIR%\full_%TS%.sql"
) else (
  "%BIN%\mysqladmin.exe" -u root flush-logs
)
if errorlevel 1 (
  echo %TS% GAGAL %1>> "%DIR%\backup.log"
  exit /b 1
)
robocopy "%DATADIR%" "%DIR%\binlog" binlog.* /NJH /NJS /NP >nul
if errorlevel 8 (
  echo %TS% GAGAL salin binlog>> "%DIR%\backup.log"
  exit /b 1
)

rem Rotasi: hapus backup yang lebih dari 7 hari
forfiles /p "%DIR%" /m full_*.sql /d -7 /c "cmd /c del @path" 2>nul
forfiles /p "%DIR%\binlog" /m binlog.0* /d -7 /c "cmd /c del @path" 2>nul

if defined OFFSITE robocopy "%DIR%" "%OFFSITE%" /E /NJH /NJS /NP >nul
echo %TS% OK %1>> "%DIR%\backup.log"
exit /b 0
