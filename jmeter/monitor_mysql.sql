-- Jalankan di HeidiSQL SEBELUM, SAAT, dan SESUDAH tiap tahap uji (screenshot tiap kali)
SHOW GLOBAL STATUS LIKE 'Threads_connected';
SHOW GLOBAL STATUS LIKE 'Threads_running';
SHOW GLOBAL STATUS LIKE 'Max_used_connections';
SHOW GLOBAL STATUS LIKE 'Innodb_row_lock_waits';
SHOW GLOBAL STATUS LIKE 'Slow_queries';
SHOW VARIABLES LIKE 'max_connections';
SHOW VARIABLES LIKE 'slow_query_log';
SHOW VARIABLES LIKE 'long_query_time';
-- Nyalakan slow query log (wajib dicatat di laporan):
-- SET GLOBAL slow_query_log = 1;  SET GLOBAL long_query_time = 1;
