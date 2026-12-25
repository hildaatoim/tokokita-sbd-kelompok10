-- a. jumlah baris (10002, 10000, 5000, 250000, 1000000)
SELECT 'users' AS tabel, COUNT(*) AS jumlah FROM users
UNION ALL SELECT 'customers', COUNT(*) FROM customers
UNION ALL SELECT 'products', COUNT(*) FROM products
UNION ALL SELECT 'orders', COUNT(*) FROM orders
UNION ALL SELECT 'order_items', COUNT(*) FROM order_items;

-- b. ukuran tabel
ANALYZE TABLE users, customers, products, orders, order_items;

SELECT table_name, table_rows,
       ROUND(data_length/1024/1024, 1)  AS data_mb,
       ROUND(index_length/1024/1024, 1) AS index_mb
FROM information_schema.TABLES
WHERE table_schema = 'toko_sbd'
ORDER BY data_length DESC;

-- c. baris yatim (semua harus 0)
SELECT COUNT(*) AS yatim_items_order
FROM order_items oi LEFT JOIN orders o ON o.order_id = oi.order_id
WHERE o.order_id IS NULL;

SELECT COUNT(*) AS yatim_items_produk
FROM order_items oi LEFT JOIN products p ON p.product_id = oi.product_id
WHERE p.product_id IS NULL;

SELECT COUNT(*) AS yatim_orders_customer
FROM orders o LEFT JOIN customers c ON c.customer_id = o.customer_id
WHERE c.customer_id IS NULL;

-- d. distribusi tidak seragam
SELECT customer_id, COUNT(*) AS jml_order
FROM orders GROUP BY customer_id ORDER BY jml_order DESC LIMIT 5;

SELECT kota, COUNT(*) AS jumlah FROM customers GROUP BY kota ORDER BY jumlah DESC;

SELECT status, COUNT(*) AS jumlah FROM orders GROUP BY STATUS;

-- e. konsistensi total_harga (harus 0)
SELECT COUNT(*) AS total_tidak_cocok
FROM orders o
JOIN (SELECT order_id, SUM(jumlah*harga_satuan) AS s FROM order_items GROUP BY order_id) x
  ON x.order_id = o.order_id
WHERE o.total_harga <> x.s;


