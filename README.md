# Rawon Gusti Surabaya — Sistem POS & Kitchen Display

Sistem Point-of-Sale (POS) terintegrasi dan Kitchen Display System (KDS) untuk restoran autentik **Rawon Gusti Surabaya**. Aplikasi pemesanan mandiri pelanggan berbasis QR meja **tidak termasuk** dalam repositori ini.

Proyek ini dikembangkan untuk memenuhi standar mata kuliah **Interaksi User dan Manusia (IUM)** dengan mengutamakan kenyamanan pengguna, pencegahan kesalahan (*error prevention*), keterbacaan tinggi (*high visual affordance*), dan konsistensi sistem desain warisan budaya Nusantara (*Heritage Nusantara UI*).

---

## 1. Ikhtisar Arsitektur

Proyek ini adalah aplikasi **Next.js 16 static export** untuk POS kasir. Seluruh operasi data dilakukan langsung ke **Supabase** (PostgreSQL + Auth + Realtime) melalui RLS dan RPC atomik; tidak ada API route server-side di repositori ini.

```text
Ini-namanya-anu-/
├── app/                      # Next.js App Router (static export)
│   ├── page.tsx              # Rute utama POS kasir & operasional (/)
│   └── layout.tsx            # Root layout, font lokal, metadata
├── src/                      # Antarmuka React 19 + TypeScript + Tailwind v4
│   ├── pos/                  # Kasir, waiter, KDS dapur, & manajer
│   └── lib/                  # Domain tagihan, adapter Supabase, ESC/POS, laporan
├── lib/                      # Modul backend lama (tidak dipakai oleh build Next.js)
├── docs/                     # Dokumentasi teknis, desain, & panduan pengguna
├── supabase/migrations/      # Skema, RLS, dan RPC (lokal; folder di-gitignore)
├── public/                   # Aset statis
└── package.json
```

---

## 2. Fitur-Fitur Utama

### A. Cakupan aplikasi
- Aplikasi ini hanya berisi **POS kasir, waiter, KDS, dan manajemen outlet**.
- Pemesanan mandiri pelanggan (`/pesan`), token QR meja, dan unduhan stiker QR **tidak tersedia**.
- Pembayaran QRIS dicatat **secara manual** oleh kasir setelah dana dipastikan masuk di aplikasi merchant; aplikasi tidak menampilkan QR pembayaran.

### B. Aplikasi POS Kasir, Waiter, & KDS (POS App — `/`)
1. **Manajemen Meja 3-Kolom Proporsional**:
   - Grid kartu meja disusun konsisten 3 kolom per baris (`grid-cols-2 sm:grid-cols-3`) agar nyaman dan terbaca tegas pada zoom normal 100% maupun zoom 80%.
   - Indikator status meja jelas: Meja Tersedia vs Meja Terisi.
2. **Pembatalan Aman & Audit Kasir (*Void Order*)**:
   - Mendukung pembatalan sebagian porsi (*partial cancel*) maupun pembatalan total meja (*void table*).
   - Tombol pembatalan menggunakan warna tegas **Crimson Wine** (`#ba1a1a`) dengan modal konfirmasi bertingkat untuk mencegah insiden salah klik (*human error prevention*).
3. **Checkout Terpadu (Tunai, QRIS, & Kartu Debit)**:
   - Perhitungan otomatis Subtotal, Biaya Layanan, dan Pajak Restoran (PB1) sesuai pengaturan outlet.
   - Input tunai dilengkapi kalkulator uang kembalian instan.
   - QRIS dicatat manual setelah pembayaran diverifikasi di aplikasi merchant/EDC.
   - Cetak struk belanja standar format kasir termal (58mm / 80mm).
4. **Kitchen Display System (KDS)**:
   - Panel antrean pesanan dapur dengan bilah filter stasiun *sticky*, proteksi *text overflow*, wadah gulir independen, dan tombol toggle bel audio (*Web Audio chime*) 1-klik aktif/senyap.
5. **Dashboard & Laporan Selaras (4-Metric Strip)**:
   - Dashboard dan Laporan diselaraskan dengan strip 4 metrik ringkas: Total Penjualan Lunas, Jumlah Transaksi, Rata-rata per Transaksi, dan Pajak Restoran.
6. **Manajemen Menu, Meja, & Pengaturan**:
   - Tab filter kategori simetris dan proporsional tanpa ikon asimetris serta pengaturan fitur restoran yang ringkas dan bebas polusi visual.

---

## 3. Skema Basis Data Relasional (Supabase PostgreSQL)

Sistem menggunakan 10 tabel ternormalisasi (3NF) tanpa data statis palsu:

| Tabel | Fungsi dan Peran Sistem |
|---|---|
| `tables` | Master data nomor meja, kapasitas, dan area. |
| `table_sessions` | Sesi aktif pelanggan di meja, waktu buka, dan penutupan transaksi. |
| `categories` | Kategori hidangan (Menu Nusantara, Sambelan, Pendamping, Minuman, dll). |
| `products` | Katalog produk menu, harga dasar, deskripsi, gambar, dan flag favorit. |
| `extras` | Pilihan ekstra topping (kerupuk udang, telur asin, ekstra sambal). |
| `orders` | Header transaksi pesanan (nomor tiket, sumber pesanan, total bayar). |
| `order_items` | Rincian porsi makanan, harga satuan, dan catatan dapur per item. |
| `payments` | Rekapitulasi pembayaran kasir (metode tunai/QRIS, jumlah uang, kembalian). |
| `service_requests` | Log pemanggilan pelayan dan permintaan tagihan dari meja. |
| `profiles` | Akun pengguna dan otorisasi hak akses (Role: Kasir, Waiter, Dapur, Admin). |

---

## 4. Panduan Menjalankan Sistem

### Prasyarat
- **Node.js** v18.0.0 atau lebih baru
- **npm** v9.0.0 atau lebih baru

### Langkah Instalasi & Menjalankan Aplikasi
```bash
# 1. Masuk ke direktori root proyek
cd ium_rework_last

# 2. Pasang dependensi
npm install

# 3. Jalankan server pengembangan Next.js
npm run dev
```

Aplikasi aktif pada:
- **POS Kasir & Operasional**: `http://localhost:3000/`

Data operasional dibaca/ditulis langsung ke Supabase. Tidak ada API route terpisah di aplikasi ini.

### Verifikasi Build Produksi
```bash
npm run build
```

### Menjalankan Pengujian Keamanan & Integrasi
```bash
npm test
```

---

## 5. Kredensial Akun Demo Bawaan

| Peran (Role) | Email | Kata Sandi | Halaman Utama |
|---|---|---|---|
| **Kasir & Pelayan** | `kasir@rawongusti.test` | `password123` | Meja & Pelanggan, Pesanan Baru, Checkout |
| **Koki Dapur (KDS)** | `dapur@rawongusti.test` | `password123` | Pantau Pesanan (KDS) |
| **Manajer / Admin** | `admin@rawongusti.test` | `password123` | Dashboard, Kelola Menu, Kelola Meja, Laporan |

---

## 6. Indeks Dokumentasi Teknis

Untuk rincian desain, evaluasi interaksi manusia-komputer, dan arsitektur kode lengkap, silakan merujuk ke dokumen di folder `docs/`:
1. [Panduan Pengguna (User Manual)](docs/USER_MANUAL.md) — Prosedur operasional langkah-demi-langkah tiap peran.
2. [Matriks Perubahan Desain](docs/MATRIX_PERUBAHAN.md) — Komparasi desain sebelum vs sesudah dan justifikasi kaidah IUM/HCI.
3. [Rekapitulasi Pembaruan Sistem](docs/REKAP_PERUBAHAN.md) — Log kronologis seluruh pembaruan, perbaikan bug, dan optimasi UX.
4. [Panduan Desain & Antarmuka](docs/DESIGN.md) — Filosofi warna Nusantara, tipografi, dan sistem layout.
5. [Arsitektur Sistem & Alur Data](docs/ARCHITECTURE.md) — Diagram relasi data, mitigasi celah keamanan, dan sinkronisasi realtime.
6. [Dokumentasi Kode Sumber (TSDoc)](docs/CODE_DOCUMENTATION.md) — Kamus tipe data dan spesifikasi fungsi inti.
