USE toko_sbd;
SELECT * FROM orders ORDER BY order_id DESC LIMIT 1;
SELECT * FROM order_items ORDER BY item_id DESC LIMIT 1;
SELECT product_id, harga, stok FROM products WHERE product_id = 10;

