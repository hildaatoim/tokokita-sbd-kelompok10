-- Jalankan di HeidiSQL pada database toko_sbd, lalu export hasilnya ke CSV
-- (klik kanan hasil -> Export grid rows -> CSV, tanpa kutip, pemisah koma).

-- 1) ids.csv  (header: product_id,order_id,kota,status,q)
--    Ambil 1000 baris acak dari order_items (tabel besar) supaya variasinya nyata.
SELECT oi.product_id, oi.order_id, c.kota, o.status,
       SUBSTRING_INDEX(p.nama_produk,' ',1) AS q
FROM (SELECT item_id FROM order_items ORDER BY RAND() LIMIT 1000) pick
JOIN order_items oi ON oi.item_id = pick.item_id
JOIN orders o   ON o.order_id    = oi.order_id
JOIN customers c ON c.customer_id = o.customer_id
JOIN products p ON p.product_id  = oi.product_id;

-- 2) users_cust.csv: username pelanggan (isi password sesuai password akun dummy kalian)
SELECT u.username FROM users u JOIN customers c ON c.user_id = u.user_id LIMIT 200;

-- 3) users_admin.csv: akun admin/operator
SELECT username, role FROM users WHERE role IN ('admin','operator');
