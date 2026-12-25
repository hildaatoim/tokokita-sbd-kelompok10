// DEMO TAHAP 6 - hanya untuk laptop sendiri. Jangan digabung ke server.js.
require('dotenv').config();
const express = require('express');
const mysql = require('mysql2/promise');

const app = express();
const pool = mysql.createPool({
  host: process.env.DB_HOST, user: process.env.DB_USER,
  password: process.env.DB_PASS, database: process.env.DB_NAME,
});
const KOLOM = 'SELECT product_id, nama_produk, kategori, harga, stok FROM products';

// SEBELUM (rentan): input ditempel langsung ke teks SQL
app.get('/rentan', async (req, res) => {
  try {
    const [rows] = await pool.query(`${KOLOM} WHERE nama_produk LIKE '%${req.query.q}%' LIMIT 10`);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// SESUDAH (aman): validasi input + prepared statement
app.get('/aman', async (req, res) => {
  const q = req.query.q;
  if (typeof q !== 'string' || q.length > 100) return res.status(400).json({ error: 'Input tidak valid' });
  try {
    const [rows] = await pool.execute(`${KOLOM} WHERE nama_produk LIKE ? LIMIT 10`, [`%${q}%`]);
    res.json(rows);
  } catch { res.status(500).json({ error: 'Server error' }); }
});

app.listen(3001, '127.0.0.1', () => console.log('Demo jalan di http://localhost:3001'));
