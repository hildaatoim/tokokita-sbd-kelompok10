DROP DATABASE IF EXISTS toko_sbd;
CREATE DATABASE toko_sbd CHARACTER SET utf8mb4;
USE toko_sbd;

CREATE TABLE users (
  user_id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  role ENUM('admin','operator','pelanggan') NOT NULL
) ENGINE=InnoDB;

CREATE TABLE customers (
  customer_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNIQUE,
  nama VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL UNIQUE,
  no_hp VARBINARY(255),
  kota VARCHAR(50) NOT NULL,
  tanggal_lahir DATE,
  tanggal_daftar DATE NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(user_id)
) ENGINE=InnoDB;

CREATE TABLE products (
  product_id INT AUTO_INCREMENT PRIMARY KEY,
  nama_produk VARCHAR(100) NOT NULL,
  kategori VARCHAR(50) NOT NULL,
  harga INT NOT NULL CHECK (harga > 0),
  stok INT NOT NULL CHECK (stok >= 0)
) ENGINE=InnoDB;

CREATE TABLE orders (
  order_id INT AUTO_INCREMENT PRIMARY KEY,
  customer_id INT NOT NULL,
  tanggal_order DATE NOT NULL,
  status ENUM('Diproses','Dikirim','Selesai','Batal') NOT NULL,
  total_harga BIGINT NOT NULL DEFAULT 0,
  FOREIGN KEY (customer_id) REFERENCES customers(customer_id)
) ENGINE=InnoDB;

CREATE TABLE order_items (
  item_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  product_id INT NOT NULL,
  jumlah INT NOT NULL CHECK (jumlah > 0),
  harga_satuan INT NOT NULL CHECK (harga_satuan > 0),
  FOREIGN KEY (order_id) REFERENCES orders(order_id),
  FOREIGN KEY (product_id) REFERENCES products(product_id)
) ENGINE=InnoDB;

CREATE TABLE audit_log (
  log_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  waktu DATETIME DEFAULT CURRENT_TIMESTAMP,
  db_user VARCHAR(100),
  tabel VARCHAR(50),
  aksi VARCHAR(10),
  keterangan TEXT
) ENGINE=InnoDB;

SHOW TABLES;

SET GLOBAL local_infile = 1;
SHOW VARIABLES LIKE 'local_infile';   -- harus ON

