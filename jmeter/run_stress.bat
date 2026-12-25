@echo off
REM === EDIT 1 BARIS INI sesuai lokasi JMeter-mu ===
set "JMETER=%~dp0..\tools\apache-jmeter-5.6.3\bin\jmeter.bat"
REM Jalankan dari folder ini (yang berisi toko_sbd.jmx + 3 file csv). Backend harus sudah jalan di :3000
if not exist results mkdir results

echo ===== LOAD TEST (beban normal): 20 admin + 5 pelanggan, 5 menit =====
call :run load 20 5 300

echo ===== STRESS TEST bertahap (tiap tahap 2 menit) =====
call :run s10  8   2 120
call :run s25  21  4 120
call :run s50  42  8 120
call :run s100 85 15 120
call :run s200 170 30 120
echo Selesai. Buka results\report_*\index.html
goto :eof

:run
REM %1=nama  %2=thread admin  %3=thread pelanggan  %4=durasi detik
if exist "results\report_%1" rmdir /s /q "results\report_%1"
if exist "results\%1.jtl" del "results\%1.jtl"
call "%JMETER%" -n -t toko_sbd.jmx -l "results\%1.jtl" -e -o "results\report_%1" -Jthreads_admin=%2 -Jthreads_cust=%3 -Jrampup=10 -Jduration=%4
echo --- tahap %1 selesai. Catat metrik MySQL (monitor_mysql.sql), lalu tunggu 30 detik...
timeout /t 30 >nul
goto :eof
