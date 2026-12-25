-- Tahap 6: role, view, dan hak akses (jalankan sebagai root)
-- Password di bawah hanya contoh untuk demo lokal; ganti sesukamu.
USE toko_sbd;

DROP USER IF EXISTS 'u_admin'@'localhost', 'u_operator'@'localhost', 'u_manajer'@'localhost';
DROP ROLE IF EXISTS role_admin, role_operator, role_manajer;
CREATE ROLE role_admin, role_operator, role_manajer;

-- View: menyembunyikan kolom sensitif dan menampilkan ringkasan saja
CREATE OR REPLACE VIEW v_customer_publik AS
  SELECT customer_id, nama, kota FROM customers;
CREATE OR REPLACE VIEW v_omzet_bulanan AS
  SELECT DATE_FORMAT(tanggal_order,'%Y-%m') AS bulan, COUNT(*) AS jml_order, SUM(total_harga) AS omzet
  FROM orders WHERE status <> 'Batal' GROUP BY bulan;

-- Admin
GRANT SELECT, INSERT, UPDATE, DELETE ON toko_sbd.customers TO role_admin;          -- 1
GRANT SELECT, INSERT, UPDATE, DELETE ON toko_sbd.products TO role_admin WITH GRANT OPTION; -- 2
GRANT SELECT, INSERT, UPDATE ON toko_sbd.orders TO role_admin;                     -- 3
GRANT SELECT ON toko_sbd.audit_log TO role_admin;                                  -- 4

-- Operator (ada akses tingkat kolom)
GRANT SELECT ON toko_sbd.products TO role_operator;                                -- 5
GRANT UPDATE (stok) ON toko_sbd.products TO role_operator;                         -- 6
GRANT SELECT ON toko_sbd.orders TO role_operator;                                  -- 7
GRANT UPDATE (status) ON toko_sbd.orders TO role_operator;                         -- 8
GRANT SELECT (customer_id, nama, kota) ON toko_sbd.customers TO role_operator;     -- 9
GRANT SELECT ON toko_sbd.order_items TO role_operator;                             -- 10

-- Manajer (hanya ringkasan lewat view)
GRANT SELECT ON toko_sbd.v_omzet_bulanan TO role_manajer;                          -- 11
GRANT SELECT ON toko_sbd.v_customer_publik TO role_manajer;                        -- 12

CREATE USER 'u_admin'@'localhost'    IDENTIFIED BY 'Admin#123';
CREATE USER 'u_operator'@'localhost' IDENTIFIED BY 'Operator#123';
CREATE USER 'u_manajer'@'localhost'  IDENTIFIED BY 'Manajer#123';

GRANT role_admin    TO 'u_admin'@'localhost';
GRANT role_operator TO 'u_operator'@'localhost';
GRANT role_manajer  TO 'u_manajer'@'localhost';
SET DEFAULT ROLE ALL TO 'u_admin'@'localhost', 'u_operator'@'localhost', 'u_manajer'@'localhost';

SHOW GRANTS FOR 'u_admin'@'localhost'    USING role_admin;
SHOW GRANTS FOR 'u_operator'@'localhost' USING role_operator;
SHOW GRANTS FOR 'u_manajer'@'localhost'  USING role_manajer;
