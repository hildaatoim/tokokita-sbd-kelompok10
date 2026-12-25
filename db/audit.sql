USE toko_sbd;
DROP TRIGGER IF EXISTS trg_produk_update;
DROP TRIGGER IF EXISTS trg_produk_delete;
CREATE TRIGGER trg_produk_update AFTER UPDATE ON products FOR EACH ROW
INSERT INTO audit_log(db_user, tabel, aksi, keterangan)
VALUES (USER(), 'products', 'UPDATE',
  CONCAT('id ', OLD.product_id, ': harga ', OLD.harga, ' -> ', NEW.harga, ', stok ', OLD.stok, ' -> ', NEW.stok));
CREATE TRIGGER trg_produk_delete AFTER DELETE ON products FOR EACH ROW
INSERT INTO audit_log(db_user, tabel, aksi, keterangan)
VALUES (USER(), 'products', 'DELETE', CONCAT('id ', OLD.product_id, ': ', OLD.nama_produk));
