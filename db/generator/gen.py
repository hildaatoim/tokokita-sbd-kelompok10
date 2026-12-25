import os, time
import numpy as np, pandas as pd, bcrypt
from faker import Faker

t0 = time.time()
rng = np.random.default_rng(42)
fake = Faker('id_ID'); Faker.seed(42)
N_CUST, N_PROD, N_ORD, N_ITEM = 10_000, 5_000, 250_000, 1_000_000
OUT = 'output'; os.makedirs(OUT, exist_ok=True)

def zipf(n, s):
    w = 1 / np.arange(1, n + 1) ** s
    return w / w.sum()

def rand_dates(start, days, n):
    d = rng.integers(0, days, n).astype('timedelta64[D]')
    return (np.datetime64(start) + d).astype(str)

def save(df, name):
    df.to_csv(f'{OUT}/{name}.csv', index=False, header=False, lineterminator='\n')
    print(f'{name}: {len(df):,} baris')

# ---- users (1..10000 pelanggan, 10001 admin, 10002 operator)
pw = bcrypt.hashpw(b'password123', bcrypt.gensalt(10)).decode()  # 1 hash utk semua user fiktif
users = pd.DataFrame({
    'user_id': np.arange(1, N_CUST + 3),
    'username': [f'user{i}' for i in range(1, N_CUST + 1)] + ['admin', 'operator'],
    'password_hash': pw,
    'role': ['pelanggan'] * N_CUST + ['admin', 'operator'],
})
save(users, 'users')

# ---- customers
kota = ['Bandung','Jakarta','Surabaya','Medan','Semarang','Yogyakarta','Malang','Sidoarjo']
cust = pd.DataFrame({
    'customer_id': np.arange(1, N_CUST + 1),
    'user_id': np.arange(1, N_CUST + 1),
    'nama': [fake.first_name() + ' ' + fake.last_name() for _ in range(N_CUST)],
    'email': [f'user{i}@mail.com' for i in range(1, N_CUST + 1)],
    'no_hp': ['08' + str(x) for x in rng.integers(10**9, 10**10, N_CUST)],
    'kota': rng.choice(kota, N_CUST, p=[.10,.30,.20,.10,.08,.08,.07,.07]),
    'tanggal_lahir': rand_dates('1980-01-01', 9131, N_CUST),
    'tanggal_daftar': rand_dates('2022-01-01', 730, N_CUST),
})
save(cust, 'customers')

# ---- products
kat = ['Elektronik','Fashion','Makanan','Buku','Olahraga','Rumah Tangga']
sifat = ['Premium','Hemat','Super','Mini','Pro','Klasik','Baru','Eco']
kategori = rng.choice(kat, N_PROD, p=[.25,.25,.20,.10,.10,.10])
harga = np.clip(rng.lognormal(12.0, 0.9, N_PROD), 10_000, 1_000_000)
harga = (np.round(harga / 1000) * 1000).astype(int)
prod = pd.DataFrame({
    'product_id': np.arange(1, N_PROD + 1),
    'nama_produk': [f'{k} {rng.choice(sifat)} {i}' for i, k in enumerate(kategori, 1)],
    'kategori': kategori,
    'harga': harga,
    'stok': rng.integers(500, 5000, N_PROD),
})
save(prod, 'products')

# ---- order_items dulu (supaya total_harga order konsisten)
order_ids = np.sort(np.concatenate([
    np.arange(1, N_ORD + 1),                       # tiap order min. 1 item
    rng.integers(1, N_ORD + 1, N_ITEM - N_ORD)]))  # sisanya acak
product_ids = rng.choice(np.arange(1, N_PROD + 1), N_ITEM, p=zipf(N_PROD, 0.9))
jumlah = rng.choice([1,2,3,4,5], N_ITEM, p=[.50,.25,.12,.08,.05])
harga_satuan = harga[product_ids - 1]
items = pd.DataFrame({'order_id': order_ids, 'product_id': product_ids,
                      'jumlah': jumlah, 'harga_satuan': harga_satuan})
save(items, 'order_items')

# ---- orders
total = np.bincount(order_ids, weights=jumlah * harga_satuan,
                    minlength=N_ORD + 1)[1:].astype('int64')
orders = pd.DataFrame({
    'order_id': np.arange(1, N_ORD + 1),
    'customer_id': rng.choice(np.arange(1, N_CUST + 1), N_ORD, p=zipf(N_CUST, 0.8)),
    'tanggal_order': rand_dates('2024-01-01', 1096, N_ORD),
    'status': rng.choice(['Selesai','Diproses','Dikirim','Batal'], N_ORD, p=[.70,.10,.10,.10]),
    'total_harga': total,
})
save(orders, 'orders')

print(f'Selesai dalam {time.time() - t0:.1f} detik')   # CATAT untuk laporan