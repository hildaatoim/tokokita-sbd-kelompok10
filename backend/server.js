require('dotenv').config();
const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');

// [FIX 1] Gagal cepat kalau rahasia JWT tidak diisi (sebelumnya server tetap jalan lalu error 500 saat login)
const SECRET = process.env.JWT_SECRET;
if (!SECRET || SECRET.length < 16) {
  console.error('JWT_SECRET belum diisi / terlalu pendek (minimal 16 karakter) di file .env');
  process.exit(1);
}
const HP_KEY = process.env.HP_KEY;
if (!HP_KEY) { console.error('HP_KEY belum diisi di file .env'); process.exit(1); }
const PORT = parseInt(process.env.PORT) || 3000;

const app = express();
app.disable('x-powered-by');                       // [FIX 2] jangan beri tahu bahwa ini Express
app.use((req, res, next) => {                      // [FIX 2] header keamanan dasar
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Cache-Control': 'no-store',
  });
  next();
});

// [FIX 3] CORS dibatasi lewat .env (CORS_ORIGIN=http://localhost:5173,http://localhost:3001)
const origins = (process.env.CORS_ORIGIN || '').split(',').map(s => s.trim()).filter(Boolean);
if (origins.length) app.use(cors({ origin: origins }));
else { app.use(cors()); console.warn('PERINGATAN: CORS_ORIGIN belum diisi di .env, semua origin diizinkan'); }

app.use(express.json({ limit: '100kb' }));         // [FIX 4] batasi ukuran body

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  connectionLimit: parseInt(process.env.DB_POOL) || 20,   // bisa diubah lewat .env untuk percobaan JMeter
  waitForConnections: true,
  queueLimit: 0,
  connectTimeout: 10000,
  enableKeepAlive: true,
  dateStrings: true,
});

// ---------- helper ----------
class BizError extends Error {                     // [FIX 5] pesan yang BOLEH dilihat klien
  constructor(msg, status = 400) { super(msg); this.status = status; }
}

const pg = (q) => {
  const page = Math.max(1, parseInt(q.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(q.limit) || 20));
  return { page, limit, offset: (page - 1) * limit };
};

const toId = (v) => { const n = Number(v); return Number.isInteger(n) && n > 0 ? n : null; };
const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s));
const str = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;

const auth = (roles = []) => (req, res, next) => {
  try {
    const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
    if (!m) throw new Error('no token');
    req.user = jwt.verify(m[1], SECRET, { algorithms: ['HS256'] });   // [FIX 6] kunci algoritma
    if (roles.length && !roles.includes(req.user.role))
      return res.status(403).json({ error: 'Forbidden' });
    next();
  } catch {
    res.status(401).json({ error: 'Unauthorized' });
  }
};

// [FIX 5] Satu tempat penanganan error: pesan DB tidak bocor ke klien
const handleError = (e, res) => {
  if (e instanceof BizError) return res.status(e.status).json({ error: e.message });
  if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Data sudah ada (duplikat)' });
  if (e.code === 'ER_NO_REFERENCED_ROW_2') return res.status(400).json({ error: 'Data referensi tidak ditemukan' });
  console.error(e);
  res.status(500).json({ error: 'Server error' });
};
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => handleError(e, res));

// ---------- LOGIN (+ pembatasan percobaan gagal) ----------
// [FIX 7] Maks 5 login GAGAL per menit untuk kombinasi IP + username (hanya yang gagal dihitung,
// jadi pengujian JMeter dengan login benar tidak terblokir).
const fails = new Map();
const MAX_FAIL = 5, WINDOW_MS = 60_000;
const isBlocked = (k) => {
  const e = fails.get(k);
  if (!e) return false;
  if (e.reset < Date.now()) { fails.delete(k); return false; }
  return e.count >= MAX_FAIL;
};
const addFail = (k) => {
  const e = fails.get(k);
  if (!e || e.reset < Date.now()) fails.set(k, { count: 1, reset: Date.now() + WINDOW_MS });
  else e.count++;
};
setInterval(() => { const n = Date.now(); for (const [k, e] of fails) if (e.reset < n) fails.delete(k); }, WINDOW_MS).unref();
const DUMMY_HASH = bcrypt.hashSync('dummy-password', 10);   // [FIX 8] waktu respons sama utk user yg tidak ada

app.post('/login', wrap(async (req, res) => {
  const { username, password } = req.body || {};
  if (!str(username, 50) || typeof password !== 'string' || password.length === 0 || password.length > 100)
    throw new BizError('Input tidak valid', 400);

  const k = `${req.ip}|${username.toLowerCase()}`;
  if (isBlocked(k)) throw new BizError('Terlalu banyak percobaan login. Coba lagi 1 menit lagi.', 429);

  const [rows] = await pool.execute(
    `SELECT u.user_id, u.password_hash, u.role, c.customer_id
     FROM users u LEFT JOIN customers c ON c.user_id = u.user_id
     WHERE u.username = ?`, [username]);

  const ok = await bcrypt.compare(password, rows.length ? rows[0].password_hash : DUMMY_HASH);
  if (!rows.length || !ok) {
    addFail(k);
    throw new BizError('Username/password salah', 401);
  }
  fails.delete(k);

  const u = rows[0];
  const token = jwt.sign(
    { user_id: u.user_id, role: u.role, customer_id: u.customer_id },
    SECRET, { algorithm: 'HS256', expiresIn: '2h' });
  res.json({ token, role: u.role });
}));

// ---------- CRUD products ----------
const validProduct = (b) =>
  str(b.nama_produk, 100) && str(b.kategori, 50) &&
  typeof b.harga === 'number' && b.harga > 0 &&
  Number.isInteger(b.stok) && b.stok >= 0;

app.get('/products', auth(), wrap(async (req, res) => {
  const { page, limit, offset } = pg(req.query);
  const q = `%${String(req.query.q || '')}%`;
  const [rows] = await pool.execute(
    `SELECT * FROM products WHERE nama_produk LIKE ?
     ORDER BY product_id LIMIT ${limit} OFFSET ${offset}`, [q]);
  res.json({ page, data: rows });
}));

app.post('/products', auth(['admin', 'operator']), wrap(async (req, res) => {
  const b = req.body || {};
  if (!validProduct(b)) throw new BizError('Input tidak valid', 400);
  const [r] = await pool.execute(
    'INSERT INTO products(nama_produk,kategori,harga,stok) VALUES(?,?,?,?)',
    [b.nama_produk, b.kategori, b.harga, b.stok]);
  res.status(201).json({ product_id: r.insertId });
}));

// [FIX 9] PUT sebelumnya tidak divalidasi (body kurang lengkap -> error 500) dan selalu "ok" walau id tidak ada
app.put('/products/:id', auth(['admin', 'operator']), wrap(async (req, res) => {
  const id = toId(req.params.id), b = req.body || {};
  if (!id || !validProduct(b)) throw new BizError('Input tidak valid', 400);
  const [r] = await pool.execute(
    'UPDATE products SET nama_produk=?, kategori=?, harga=?, stok=? WHERE product_id=?',
    [b.nama_produk, b.kategori, b.harga, b.stok, id]);
  if (r.affectedRows === 0) throw new BizError('Produk tidak ditemukan', 404);
  res.json({ ok: true });
}));

// [FIX 10] DELETE: hanya error "masih dipakai" yang dijawab 409; error lain tidak lagi disamarkan
app.delete('/products/:id', auth(['admin']), wrap(async (req, res) => {
  const id = toId(req.params.id);
  if (!id) throw new BizError('ID tidak valid', 400);
  try {
    const [r] = await pool.execute('DELETE FROM products WHERE product_id=?', [id]);
    if (r.affectedRows === 0) throw new BizError('Produk tidak ditemukan', 404);
    res.json({ ok: true });
  } catch (e) {
    if (e.code === 'ER_ROW_IS_REFERENCED_2') throw new BizError('Produk masih dipakai di order_items', 409);
    throw e;
  }
}));

// ---------- CRUD customers ----------
const validEmail = (s) => str(s, 100) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

const validHp = (v) => v === undefined || v === '' || (typeof v === 'string' && /^0\d{8,14}$/.test(v));

app.get('/customers', auth(['admin', 'operator']), wrap(async (req, res) => {
  const { page, limit, offset } = pg(req.query);
  const [rows] = await pool.execute(
    `SELECT customer_id,nama,email,kota,CAST(AES_DECRYPT(no_hp,?) AS CHAR) AS no_hp
     FROM customers ORDER BY customer_id DESC LIMIT ${limit} OFFSET ${offset}`, [HP_KEY]);
  res.json({ page, data: rows });
}));

app.post('/customers', auth(['admin', 'operator']), wrap(async (req, res) => {
  const b = req.body || {};
  if (!str(b.nama, 80) || !validEmail(b.email) || !str(b.kota, 50) || !validHp(b.no_hp))
    throw new BizError('Input tidak valid', 400);
  const [r] = await pool.execute(
    'INSERT INTO customers(nama,email,kota,no_hp,tanggal_daftar) VALUES(?,?,?,AES_ENCRYPT(?,?),CURDATE())',
    [b.nama, b.email, b.kota, b.no_hp || null, HP_KEY]);
  res.status(201).json({ customer_id: r.insertId });
}));

app.put('/customers/:id', auth(['admin', 'operator']), wrap(async (req, res) => {
  const id = toId(req.params.id), b = req.body || {};
  if (!id || !str(b.nama, 80) || !str(b.kota, 50) || !validHp(b.no_hp))
    throw new BizError('Input tidak valid', 400);
  const hp = b.no_hp || '';
  const [r] = await pool.execute(
    "UPDATE customers SET nama=?, kota=?, no_hp=IF(?='', no_hp, AES_ENCRYPT(?,?)) WHERE customer_id=?",
    [b.nama, b.kota, hp, hp, HP_KEY, id]);
  if (r.affectedRows === 0) throw new BizError('Customer tidak ditemukan', 404);
  res.json({ ok: true });
}));

app.delete('/customers/:id', auth(['admin']), wrap(async (req, res) => {
  const id = toId(req.params.id);
  if (!id) throw new BizError('ID tidak valid', 400);
  try {
    const [r] = await pool.execute('DELETE FROM customers WHERE customer_id=?', [id]);
    if (r.affectedRows === 0) throw new BizError('Customer tidak ditemukan', 404);
    res.json({ ok: true });
  } catch (e) {
    if (e.code === 'ER_ROW_IS_REFERENCED_2') throw new BizError('Customer masih punya order', 409);
    throw e;
  }
}));

// ---------- PENCARIAN + PAGINASI ----------
app.get('/orders', auth(), wrap(async (req, res) => {
  const { page, limit, offset } = pg(req.query);
  const { status, kota, dari, sampai } = req.query;
  // [FIX 11] validasi format tanggal dan tipe parameter (sebelumnya "dari=abc" lolos ke MySQL)
  if ((dari && !isDate(dari)) || (sampai && !isDate(sampai)) ||
      (status && typeof status !== 'string') || (kota && typeof kota !== 'string'))
    throw new BizError('Parameter tidak valid (tanggal harus YYYY-MM-DD)', 400);
  const w = [], p = [];
  if (req.user.role === 'pelanggan') { w.push('o.customer_id=?'); p.push(req.user.customer_id); }
  if (status) { w.push('o.status=?'); p.push(status); }
  if (kota)   { w.push('c.kota=?');   p.push(kota); }
  if (dari)   { w.push('o.tanggal_order>=?'); p.push(dari); }
  if (sampai) { w.push('o.tanggal_order<=?'); p.push(sampai); }
  const where = w.length ? 'WHERE ' + w.join(' AND ') : '';
  const [rows] = await pool.execute(
    `SELECT o.order_id,o.tanggal_order,o.status,o.total_harga,c.nama,c.kota
     FROM orders o JOIN customers c ON c.customer_id=o.customer_id ${where}
     ORDER BY o.order_id DESC LIMIT ${limit} OFFSET ${offset}`, p);
  res.json({ page, data: rows });
}));

// pencarian di tabel BESAR (order_items, 1 juta baris)
app.get('/items', auth(['admin', 'operator']), wrap(async (req, res) => {
  const { page, limit, offset } = pg(req.query);
  const w = [], p = [];
  for (const [field, col] of [['product_id', 'oi.product_id'], ['order_id', 'oi.order_id']]) {
    if (req.query[field] !== undefined) {
      const id = toId(req.query[field]);
      if (!id) throw new BizError(`${field} tidak valid`, 400);   // [FIX 11]
      w.push(`${col}=?`); p.push(id);
    }
  }
  const where = w.length ? 'WHERE ' + w.join(' AND ') : '';
  const [rows] = await pool.execute(
    `SELECT oi.item_id,oi.order_id,oi.product_id,pr.nama_produk,oi.jumlah,oi.harga_satuan
     FROM order_items oi JOIN products pr ON pr.product_id=oi.product_id ${where}
     ORDER BY oi.item_id DESC LIMIT ${limit} OFFSET ${offset}`, p);
  res.json({ page, data: rows });
}));

// ---------- CHECKOUT (transaksi multi-tabel) ----------
async function runCheckout(customerId, items) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [o] = await conn.execute(
      `INSERT INTO orders(customer_id,tanggal_order,status,total_harga)
       VALUES(?,CURDATE(),'Diproses',0)`, [customerId]);
    let total = 0;
    for (const it of items) {
      const [[p]] = await conn.execute('SELECT harga FROM products WHERE product_id=?', [it.product_id]);
      if (!p) throw new BizError('Produk tidak ada', 400);
      const [u] = await conn.execute(
        'UPDATE products SET stok=stok-? WHERE product_id=? AND stok>=?',
        [it.jumlah, it.product_id, it.jumlah]);
      if (u.affectedRows === 0) throw new BizError('Stok tidak cukup', 400);
      await conn.execute(
        'INSERT INTO order_items(order_id,product_id,jumlah,harga_satuan) VALUES(?,?,?,?)',
        [o.insertId, it.product_id, it.jumlah, p.harga]);
      total += p.harga * it.jumlah;
    }
    await conn.execute('UPDATE orders SET total_harga=? WHERE order_id=?', [total, o.insertId]);
    await conn.commit();
    return { order_id: o.insertId, total };
  } catch (e) {
    try { await conn.rollback(); } catch { /* koneksi sudah putus */ }
    throw e;
  } finally {
    conn.release();
  }
}

app.post('/checkout', auth(['pelanggan']), wrap(async (req, res) => {
  if (!req.user.customer_id) throw new BizError('Akun ini tidak punya data customer', 403);
  const raw = (req.body || {}).items;
  if (!Array.isArray(raw) || !raw.length || raw.length > 20 ||
      raw.some(i => !i || !Number.isInteger(i.product_id) || i.product_id < 1 ||
                     !Number.isInteger(i.jumlah) || i.jumlah < 1 || i.jumlah > 100))
    throw new BizError('items tidak valid', 400);

  // [FIX 12] produk yang sama muncul dua kali digabung jadi satu baris
  const merged = new Map();
  for (const i of raw) merged.set(i.product_id, (merged.get(i.product_id) || 0) + i.jumlah);
  const items = [...merged].map(([product_id, jumlah]) => ({ product_id, jumlah }))
                           .sort((a, b) => a.product_id - b.product_id);   // urutan tetap, kurangi deadlock
  if (items.some(i => i.jumlah > 100)) throw new BizError('items tidak valid', 400);

  // [FIX 13] Kalau terkena deadlock MySQL (bisa terjadi saat beban tinggi), ulangi maksimal 2 kali
  for (let attempt = 0; ; attempt++) {
    try {
      return res.json(await runCheckout(req.user.customer_id, items));
    } catch (e) {
      if (e.code === 'ER_LOCK_DEADLOCK' && attempt < 2) continue;
      throw e;
    }
  }
}));

// ---------- LAPORAN (agregasi) ----------
app.get('/laporan/top-produk', auth(['admin', 'operator']), wrap(async (req, res) => {
  const [rows] = await pool.execute(
    `SELECT p.product_id, p.nama_produk, t.terjual, t.omzet
     FROM (SELECT product_id, SUM(jumlah) AS terjual, SUM(jumlah*harga_satuan) AS omzet
           FROM order_items GROUP BY product_id ORDER BY terjual DESC LIMIT 10) t
     JOIN products p ON p.product_id=t.product_id
     ORDER BY t.terjual DESC`);
  res.json(rows);
}));

app.get('/laporan/penjualan-bulanan', auth(['admin', 'operator']), wrap(async (req, res) => {
  const [rows] = await pool.execute(
    `SELECT DATE_FORMAT(tanggal_order,'%Y-%m') AS bulan, COUNT(*) AS jml_order,
            SUM(total_harga) AS omzet
     FROM orders WHERE status<>'Batal' GROUP BY bulan ORDER BY bulan`);
  res.json(rows);
}));

app.get('/', (req, res) => res.json({ status: 'API toko_sbd berjalan' }));
// [FIX 14] cek kesehatan (berguna untuk docker-compose dan memastikan MySQL terhubung sebelum JMeter jalan)
app.get('/health', wrap(async (req, res) => { await pool.query('SELECT 1'); res.json({ ok: true }); }));

// [FIX 15] jawaban JSON untuk rute tidak dikenal dan JSON rusak (sebelumnya halaman HTML)
app.use((req, res) => res.status(404).json({ error: 'Rute tidak ditemukan' }));
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON tidak valid' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Body terlalu besar' });
  console.error(err);
  res.status(500).json({ error: 'Server error' });
});

const server = app.listen(PORT, () => console.log(`API jalan di http://localhost:${PORT}`));
process.on('SIGINT', async () => { server.close(); await pool.end(); process.exit(0); });