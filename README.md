# Toko Kita - Tugas Besar Sistem Basis Data

Kebutuhan: Windows, Laragon (MySQL 8), Node.js, Java 17 (untuk JMeter).

## Menjalankan
1. Salin `backend/.env.example` menjadi `backend/.env`, lalu isi:
   `DB_HOST`, `DB_USER=app_toko`, `DB_PASS`, `DB_NAME=toko_sbd`, `JWT_SECRET`, `HP_KEY`.
2. Di folder `db`: `mysql -u root < db_schema.sql`
3. Jika CSV belum ada: di folder `db/generator`, jalankan `python gen.py`.
4. Masih di folder `db`: `mysql --local-infile=1 -u root`, lalu
   `SET @kunci='<nilai HP_KEY>';` dan `SOURCE db_load.sql;`
5. `SOURCE db_user_app_sql.sql;` lalu `SOURCE keamanan_role.sql;` dan `SOURCE audit.sql;`
6. Di folder `backend`: `npm install` lalu `node server.js`
7. Buka `frontend/index.html` di browser.

## Pengujian
- Stress test: jalankan `jmeter/monitor.bat`, lalu `jmeter/run_stress.bat` (backend harus aktif).
- Backup: `backup.bat full` atau `backup.bat inc`.
- Demo SQL Injection (hanya localhost): `node sqli_demo.js` di folder `backend`.

Jangan commit `.env`, `node_modules`, atau file dump.

Catatan: folder tools tidak ikut di repo. Unduh Apache JMeter 5.6.3 lalu ekstrak ke tools/apache-jmeter-5.6.3 sebelum menjalankan run_stress.bat.
