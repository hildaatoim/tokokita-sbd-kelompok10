-- Untuk database yang SUDAH terisi. Ganti nilai kunci (sama dengan HP_KEY), jangan di-commit.
USE toko_sbd;
SET @kunci = NULL;  -- ganti NULL dengan 'kunci-kamu'
UPDATE customers SET no_hp = AES_ENCRYPT(no_hp, @kunci)
WHERE @kunci IS NOT NULL
  AND CAST(no_hp AS CHAR CHARACTER SET latin1) REGEXP '^0[0-9]{8,14}$';
CREATE INDEX idx_oi_produk ON order_items(product_id, jumlah, harga_satuan);
SELECT customer_id, HEX(no_hp), CAST(AES_DECRYPT(no_hp, @kunci) AS CHAR) AS asli FROM customers LIMIT 3;
