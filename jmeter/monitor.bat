@echo off
cd /d "%~dp0"
for /d %%D in ("C:\laragon\bin\mysql\mysql-8*") do set "BIN=%%D\bin"
if not exist results mkdir results
"%BIN%\mysql.exe" -u root -e "SET GLOBAL slow_query_log=1; SET GLOBAL long_query_time=1; FLUSH STATUS;"
echo Mencatat tiap 10 detik ke results\monitor.txt. Tutup jendela ini setelah uji selesai.
:loop
echo ==== %date% %time%>> results\monitor.txt
"%BIN%\mysql.exe" -u root -N -e "SHOW GLOBAL STATUS WHERE Variable_name IN ('Threads_connected','Max_used_connections','Innodb_row_lock_waits','Slow_queries')" >> results\monitor.txt
powershell -NoProfile -Command "$c=(Get-CimInstance Win32_Processor).LoadPercentage; $o=Get-CimInstance Win32_OperatingSystem; 'CPU_persen {0}  RAM_terpakai_MB {1:N0}' -f $c,(($o.TotalVisibleMemorySize-$o.FreePhysicalMemory)/1024)" >> results\monitor.txt
timeout /t 10 >nul
goto loop
