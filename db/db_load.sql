-- Jalankan dari folder db:  SET @kunci='isi HP_KEY';  SOURCE db_load.sql;
USE toko_sbd;

SET @t0 = NOW(6);
SET foreign_key_checks = 0;
SET unique_checks = 0;
SET autocommit = 0;

LOAD DATA LOCAL INFILE 'generator/output/users.csv'
INTO TABLE users
FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"' LINES TERMINATED BY '\n'
(user_id, username, password_hash, role);

LOAD DATA LOCAL INFILE 'generator/output/customers.csv'
INTO TABLE customers
FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"' LINES TERMINATED BY '\n'
(customer_id, user_id, nama, email, @no_hp, kota, tanggal_lahir, tanggal_daftar)
SET no_hp = AES_ENCRYPT(@no_hp, @kunci);

LOAD DATA LOCAL INFILE 'generator/output/products.csv'
INTO TABLE products
FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"' LINES TERMINATED BY '\n'
(product_id, nama_produk, kategori, harga, stok);

LOAD DATA LOCAL INFILE 'generator/output/orders.csv'
INTO TABLE orders
FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"' LINES TERMINATED BY '\n'
(order_id, customer_id, tanggal_order, status, total_harga);

LOAD DATA LOCAL INFILE 'generator/output/order_items.csv'
INTO TABLE order_items
FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"' LINES TERMINATED BY '\n'
(order_id, product_id, jumlah, harga_satuan);

COMMIT;
SET foreign_key_checks = 1;
SET unique_checks = 1;
SET autocommit = 1;

SELECT TIMEDIFF(NOW(6), @t0) AS waktu_load;

CREATE INDEX idx_oi_produk ON order_items(product_id, jumlah, harga_satuan);
SELECT COUNT(*) AS hp_kosong_harus_0 FROM customers WHERE no_hp IS NULL;
