# Panduan Manual Pengguna (User Manual Guide)
## Sistem POS & Kitchen Display Rawon Gusti Surabaya

Dokumen ini merupakan panduan operasional bagi **Kasir**, **Pelayan**, **Koki Dapur (KDS)**, dan **Manajer/Admin Outlet**.

---

## 1. Cakupan Aplikasi

Aplikasi ini hanya mencakup operasional internal restoran. **Tidak ada aplikasi pemesanan mandiri pelanggan (`/pesan`)** dan tidak ada pembuatan atau cetak QR meja.

Pesanan pelanggan selalu dicatat oleh kasir melalui menu **Pesanan Baru**, lalu dikirim ke dapur.
3. Pesanan tambahan akan secara otomatis **ditumpuk (*stacked*)** ke dalam tagihan meja Anda tanpa menghilangkan pesanan sebelumnya.

### 1.5 Memanggil Pelayan
1. Tekan tombol **"Panggil Pelayan"** di bagian bawah layar.
2. Pelayan akan menerima panggilan melalui notifikasi audio dan segera menghampiri meja Anda.
3. Tombol memiliki sistem pendingin (*cooldown*) selama 60 detik untuk mencegah panggilan berulang tanpa sengaja.

---

## 2. Panduan Kasir (Cashier POS)

### 2.1 Membuka & Memantau Denah Meja
1. Masuk ke menu **Meja & Pelanggan** pada bilah navigasi kiri.
2. Layar menampilkan kartu-kartu meja dalam grid 3-kolom yang proporsional.
3. Status meja ditandai dengan warna dan teks yang jelas:
   - **Tersedia**: Meja kosong dan siap menerima tamu baru.
   - **Terisi**: Meja memiliki sesi aktif atau pesanan yang sedang berjalan.
4. Pilih kartu meja untuk melihat rincian pesanan aktif di panel sebelah kanan.

### 2.2 Membuka Pesanan Baru untuk Meja
1. Pada meja yang berstatus *Tersedia*, tekan tombol **"+ Buka Pesanan untuk Meja [XX]"**.
2. Anda akan dialihkan ke layar **Pesanan Baru**.
3. Masukkan menu yang dipesan pelanggan, sesuaikan kuantiti, dan tambahkan catatan jika diperlukan.
4. Tekan **"Kirim Pesanan ke Dapur"**.

### 2.3 Pembatalan Porsi & Meja (*Void Order Audit*)
Jika terjadi kesalahan pemesanan atau pembatalan hidangan:
- **Membatalkan Sebagian Porsi Menu**:
  1. Pada panel rincian meja, cari menu yang ingin dibatalkan.
  2. Tekan tombol ikon tempat sampah berwarna **Crimson Wine** (`#ba1a1a`).
  3. Jika porsi lebih dari 1, tentukan jumlah porsi yang akan dibatalkan menggunakan tombol `+` atau `-`.
  4. Tekan tombol merah **"Ya, Hapus Menu"**. Sistem akan memperbarui sisa porsi dan total tagihan secara instan.
- **Membatalkan Seluruh Pesanan Meja (*Void Table*)**:
  1. Tekan tombol **"Batalkan Seluruh Pesanan Meja [XX]"** di bagian bawah panel detail meja.
  2. Kotak dialog konfirmasi bahaya akan muncul.
  3. Tekan **"Batalkan Meja"** untuk mengonfirmasi. Sesi meja akan ditutup dan status meja kembali menjadi *Tersedia*.

### 2.4 Memproses Pembayaran (Checkout & Bayar)
1. Buka menu **Checkout & Bayar** dari bilah navigasi atau tekan **"Buka Checkout"** pada panel meja.
2. Pilih nomor tagihan meja yang akan dilunasi.
3. Pilih metode pembayaran yang digunakan pelanggan:
   - **Tunai**: Masukkan nominal uang yang diterima. Sistem menghitung uang kembalian secara otomatis. Tombol konfirmasi dinonaktifkan bila nominal kurang dari total.
   - **QRIS**: Minta pelanggan membayar melalui QRIS merchant, pastikan dana masuk di aplikasi merchant/EDC, lalu catat sebagai QRIS. Aplikasi **tidak menampilkan QR pembayaran**.
   - **Kartu Debit / EDC**: Catat pembayaran setelah transaksi kartu berhasil di mesin EDC.
4. Tekan tombol **"Konfirmasi Pembayaran (Rp ...)"**.
5. Struk kasir dapat langsung dicetak atau ditampilkan dalam format pratinjau termal.

> **Mengosongkan meja:** tombol **Kosongkan Meja** akan ditolak selama meja masih memiliki pesanan aktif. Batalkan seluruh pesanan meja terlebih dahulu.

---

## 3. Panduan Koki Dapur (Kitchen Display System — KDS)

### 3.1 Memantau Pesanan Masuk
1. Buka menu **Pantau Pesanan** pada perangkat tablet atau layar monitor dapur.
2. Setiap kali ada pesanan baru dari kasir, sistem akan membunyikan nada lonceng (*audio chime*) otomatis.
3. Koki dapat mengatur suara bel kapan saja via tombol **Suara Bel: Aktif / Senyap** di pojok kanan bilah atas KDS dengan 1 kali klik.
4. Filter stasiun (**Semua Bagian**, **Dapur Makanan**, **Bar Minuman**) terkunci di bagian atas (*sticky*) sehingga memudahkan koki menyaring tiket hidangan spesifik.
5. Kartu tiket pesanan menampilkan:
   - Nomor tiket dan nomor meja/antrean (misal: `Meja 03` atau `Antrean 01`).
   - Waktu pemesanan dan durasi waktu tunggu.
   - Daftar hidangan beserta kuantiti porsi dan instruksi khusus dapur (catatan yang dicetak tebal/warna khusus).
   - Seluruh teks catatan terproteksi *word-wrap* sehingga tidak akan keluar batas kartu.

### 3.2 Menyelesaikan Pesanan
1. Setelah seluruh makanan siap saji, tekan tombol **"Tandai Siap Saji"** pada tiket pesanan.
2. Tiket akan berpindah status menjadi selesai, memberi sinyal kepada pelayan untuk mengantarkan makanan ke meja tujuan.

---

## 4. Panduan Manajer & Admin Outlet

### 4.1 Manajemen Katalog Menu (Kelola Menu)
1. Buka menu **Kelola Menu**.
2. **Menambah Menu Baru**: Tekan tombol **"+ Tambah Menu Baru"**, isi nama hidangan, kategori, harga satuan, status *Signature/Favorit*, serta unggah foto menu.
3. **Mengubah Ketersediaan Menu**: Geser sakelar (*toggle*) status untuk mengubah status menu antara *Tersedia* dan *Habis*. Perubahan ini langsung terdistribusi secara *realtime* ke kasir dan layar dapur.
4. **Menghapus Menu**: Tekan tombol hapus dengan konfirmasi aman.

### 4.2 Manajemen Meja (Kelola Meja)
1. Buka menu **Kelola Meja**.
2. **Menambah Meja**: Tentukan nomor meja baru, lalu simpan.
3. **Mengubah Meja**: Klik baris meja untuk mengganti nomor atau status operasional (Tersedia/Terisi).
4. **Mengosongkan Meja**: Status *Tersedia* hanya dapat dipilih bila meja tidak memiliki pesanan aktif.
5. **Menghapus Meja**: Meja hanya dapat dihapus saat kosong. Meja virtual `00` untuk bawa pulang tidak ditampilkan dan tidak dapat diubah.

### 4.3 Membaca Laporan Penjualan (Laporan)
1. Buka menu **Laporan**.
2. Layar menyajikan ringkasan kinerja penjualan:
   - **Total Penjualan Lunas**: Nilai bruto omzet penjualan.
   - **Jumlah Transaksi**: Frekuensi transaksi yang berhasil diselesaikan.
   - **Rata-rata per Transaksi**: Nilai rata-rata keranjang belanja (*Average Order Value*).
   - **Komposisi Pembayaran**: Diagram perbandingan proporsi transaksi Tunai vs QRIS vs Kartu.
   - **Tabel Riwayat Transaksi**: Rincian transaksi historis lengkap dengan rincian menu dan waktu cetak.
