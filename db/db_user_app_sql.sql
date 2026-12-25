DROP USER IF EXISTS 'app_toko'@'localhost';
CREATE USER 'app_toko'@'localhost' IDENTIFIED BY 'AppToko#2026';

GRANT SELECT ON toko_sbd.users TO 'app_toko'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON toko_sbd.customers TO 'app_toko'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON toko_sbd.products TO 'app_toko'@'localhost';
GRANT SELECT, INSERT, UPDATE ON toko_sbd.orders TO 'app_toko'@'localhost';
GRANT SELECT, INSERT ON toko_sbd.order_items TO 'app_toko'@'localhost';
GRANT SELECT, INSERT ON toko_sbd.audit_log TO 'app_toko'@'localhost';
FLUSH PRIVILEGES;

SHOW GRANTS FOR 'app_toko'@'localhost';

