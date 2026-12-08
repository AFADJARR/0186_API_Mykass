# MyKass API

REST API untuk aplikasi MyKass: pengelolaan kas kelas (iuran, pembayaran, pengeluaran, dan saldo kas)

| Informasi | Keterangan |
|---|---|
| Mata kuliah | Pengembangan Aplikasi Mobile (Project Akhir 2026) |
| Pembuat | Achmad Fadjar Mufasirin (20240140186) |
| Platform | Node.js + Express, database MySQL (XAMPP) |
| Repositori aplikasi | `0186_MyKass` (Android, Kotlin, Jetpack Compose) |
| Dokumen acuan | SRS MyKass (`MyKass_SRS_0186.pdf`, ada di repositori aplikasi pada folder `docs/`) |
| Status | Tahap implementasi dimulai: skema database dan server dasar selesai |

## Daftar Isi

1. [Ringkasan](#1-ringkasan)
2. [Teknologi](#2-teknologi)
3. [Status Fitur terhadap Pedoman PAM 2026](#3-status-fitur-terhadap-pedoman-pam-2026)
4. [Skema Basis Data](#4-skema-basis-data)
5. [Daftar Endpoint](#5-daftar-endpoint)
6. [Aturan Bisnis](#6-aturan-bisnis)
7. [Autentikasi dan Hak Akses](#7-autentikasi-dan-hak-akses)
8. [Struktur Proyek](#8-struktur-proyek)
9. [Cara Menjalankan](#9-cara-menjalankan)
10. [Progress Mingguan](#10-progress-mingguan)
11. [Rencana Pengerjaan](#11-rencana-pengerjaan)

## 1. Ringkasan

MyKass API adalah backend untuk aplikasi Android MyKass. API menyediakan autentikasi berbasis JWT dengan refresh token, pengelolaan data anggota, iuran, pembayaran, kategori pengeluaran, dan pengeluaran (CRUDS), serta perhitungan saldo kas. Aplikasi Android berkomunikasi dengan API ini lewat REST dan JSON. Dua peran pengguna didukung: Bendahara dan Anggota, dengan hak akses yang berbeda.

## 2. Teknologi

| Bagian | Teknologi |
|---|---|
| Runtime dan framework | Node.js, Express |
| Database | MySQL (dijalankan lewat XAMPP), driver `mysql2` |
| Autentikasi | JWT (`jsonwebtoken`): access token 15 menit, refresh token 7 hari |
| Keamanan kata sandi | `bcrypt` |
| Unggah file | `multer` (JPG atau PNG, maksimal 2 MB) |
| Konfigurasi | `dotenv` (berkas `.env`, tidak diunggah ke repositori) |
| Lainnya | `cors`, `nodemon` (pengembangan) |

## 3. Status Fitur terhadap Pedoman PAM 2026

Keterangan: ⏳ Belum dikerjakan · ✅ Selesai

| Ketentuan pedoman | Rencana implementasi | Status |
|---|---|---|
| Database MySQL | 6 tabel saling terhubung (users, refresh_tokens, iuran, pembayaran, kategori_pengeluaran, pengeluaran) | ✅ |
| REST API dan JSON | Seluruh endpoint mengembalikan JSON | ⏳ |
| Login, register, JWT, refresh token | Endpoint `/api/auth/*`, refresh token disimpan di database | ⏳ |
| Otorisasi berbasis peran | Middleware peran, akses yang bukan hak ditolak dengan 403 | ⏳ |
| Minimal 5 fitur CRUDS | Anggota, Iuran, Pembayaran, Kategori Pengeluaran, Pengeluaran | ⏳ |
| File storage | Unggah bukti pembayaran ke folder `uploads/` | ⏳ |
| README berisi status fitur dan progress mingguan | Dokumen ini | ✅ |

## 4. Skema Basis Data

Skrip pembuatan tabel ada di `database/mykass.sql`.

| Tabel | Kolom utama | Relasi |
|---|---|---|
| `users` | `id_users`, nama, email, password (hash), peran | Satu user punya banyak pembayaran dan refresh_tokens |
| `refresh_tokens` | `id_refresh_token`, `id_users`, token, expires_at, revoked | Milik satu user |
| `iuran` | `id_iuran`, nama, nominal, jatuh_tempo, `created_by` | Dibuat satu Bendahara, punya banyak pembayaran |
| `pembayaran` | `id_pembayaran`, `id_users`, `id_iuran`, status, tanggal_bayar, bukti | Milik satu anggota dan satu iuran (pasangan unik) |
| `kategori_pengeluaran` | `id_kategori`, nama | Satu kategori punya banyak pengeluaran |
| `pengeluaran` | `id_pengeluaran`, `id_kategori`, `created_by`, judul, jumlah, tanggal, catatan | Termasuk satu kategori, dicatat satu Bendahara |

Status pembayaran: `belum` → `menunggu` → `lunas`. Jika bukti ditolak, status kembali ke `belum`.

## 5. Daftar Endpoint

Prefix: `/api`. Respons sukses berupa JSON. Respons gagal berbentuk `{ "pesan": "..." }` dengan kode status yang sesuai.

### Autentikasi

| Metode | Endpoint | Keterangan | Akses |
|---|---|---|---|
| POST | `/auth/register` | Daftar akun, selalu berperan Anggota | Publik |
| POST | `/auth/login` | Login, mengembalikan access token, refresh token, dan data user | Publik |
| POST | `/auth/refresh` | Menukar refresh token dengan access token baru | Publik |
| POST | `/auth/logout` | Mencabut refresh token | Login |

### Matriks CRUDS

| Fitur | Create | Read | Update | Delete | Search |
|---|---|---|---|---|---|
| Anggota | `POST /users` | `GET /users` | `PUT /users/:id` | `DELETE /users/:id` | `?search=` |
| Iuran | `POST /iuran` | `GET /iuran` | `PUT /iuran/:id` | `DELETE /iuran/:id` | `?search=` |
| Pembayaran | `POST /pembayaran` (catat tunai) | `GET /pembayaran` | `PUT /pembayaran/:id` (unggah bukti), `PUT /pembayaran/:id/verifikasi` | `DELETE /pembayaran/:id` | `?search=`, `?status=` |
| Kategori Pengeluaran | `POST /kategori` | `GET /kategori` | `PUT /kategori/:id` | `DELETE /kategori/:id` | `?search=` |
| Pengeluaran | `POST /pengeluaran` | `GET /pengeluaran` | `PUT /pengeluaran/:id` | `DELETE /pengeluaran/:id` | `?search=` |

Endpoint tambahan: `GET /ringkasan` (saldo kas, total pemasukan, total pengeluaran) dan `GET /ping` (pemeriksaan koneksi server dan database).

Unggah bukti memakai `multipart/form-data` dengan nama field `bukti`. Berkas yang tersimpan dapat diakses lewat `/uploads/<nama-berkas>`.

## 6. Aturan Bisnis

- Saldo kas dihitung di server: **saldo = total nominal pembayaran berstatus lunas dikurangi total pengeluaran**.
- Registrasi selalu menghasilkan peran Anggota. Akun Bendahara dibuat lewat data awal (seed) di database.
- Saat Bendahara membuat iuran, server otomatis membuat tagihan berstatus `belum` untuk setiap anggota.
- Anggota hanya dapat mengunggah bukti untuk tagihan miliknya yang belum lunas. Setelah bukti diunggah, status menjadi `menunggu`.
- Bendahara menerima bukti (status `lunas`) atau menolaknya (status kembali `belum`, berkas bukti dihapus).
- Pencatatan pembayaran tunai oleh Bendahara mengubah tagihan yang ada langsung menjadi `lunas`.
- Kategori yang masih dipakai pengeluaran tidak dapat dihapus (respons 409).
- Anggota yang memiliki pembayaran lunas, akun yang sedang login, dan akun pembuat data iuran atau pengeluaran tidak dapat dihapus (respons 409).
- Berkas bukti hanya menerima JPG atau PNG dengan ukuran maksimal 2 MB.

## 7. Autentikasi dan Hak Akses

- Login menghasilkan **access token** (berlaku 15 menit) dan **refresh token** (berlaku 7 hari, disimpan di tabel `refresh_tokens`).
- Setiap permintaan ke endpoint terlindungi menyertakan header `Authorization: Bearer <access token>`.
- Saat access token kedaluwarsa, aplikasi memanggil `/auth/refresh` untuk mendapat token baru.
- Kata sandi disimpan dalam bentuk hash `bcrypt`, tidak pernah dikirim kembali ke aplikasi.

| Peran | Hak akses |
|---|---|
| Bendahara | Mengelola seluruh data: anggota, iuran, pembayaran, kategori, dan pengeluaran |
| Anggota | Melihat tagihan miliknya, mengunggah bukti, serta melihat iuran, pengeluaran, kategori, dan saldo kas |

## 8. Struktur Proyek

Rencana struktur folder:

```
0186_API_MyKass/
├── database/
│   └── mykass.sql          # Skema tabel MySQL
├── src/
│   ├── config/
│   │   └── db.js           # Koneksi MySQL
│   ├── middleware/         # Autentikasi JWT, peran, dan unggah berkas
│   └── routes/             # auth, users, iuran, pembayaran, kategori, pengeluaran, ringkasan
├── uploads/                # Berkas bukti pembayaran
├── server.js
├── package.json
├── .env                    # Tidak diunggah ke repositori
└── README.md
```

## 9. Cara Menjalankan

Kebutuhan: Node.js (LTS), XAMPP (MySQL), dan Git.

1. Jalankan MySQL lewat XAMPP Control Panel.
2. Buka `http://localhost/phpmyadmin`, buat database `mykass` (collation `utf8mb4_general_ci`), lalu impor `database/mykass.sql`.
3. Pasang dependensi:

   ```
   npm install
   ```

4. Buat berkas `.env` di folder utama:

   ```
   PORT=3000
   DB_HOST=localhost
   DB_USER=root
   DB_PASSWORD=
   DB_NAME=mykass
   JWT_SECRET=ganti-dengan-kalimat-rahasia-panjang
   ACCESS_TOKEN_EXPIRES=15m
   REFRESH_TOKEN_DAYS=7
   ```

5. Jalankan server:

   ```
   npm run dev
   ```

6. Uji di browser: `http://localhost:3000/api/ping`. Hasil `{"status":"ok","database":"terhubung"}` berarti server dan database tersambung.

Alamat API dari emulator Android: `http://10.0.2.2:3000/api/`. Dari perangkat fisik, gunakan alamat IP komputer di jaringan yang sama.

Akun Bendahara untuk demo akan dibuat lewat skrip seed pada tahap autentikasi, dan informasinya ditambahkan di bagian ini.

## 10. Progress Mingguan

Kewajiban pedoman: minimal satu progress per minggu, disertai commit.

**Minggu 4 (7 Desember 2026 – 13 Desember 2026)**

- Skema Basis Data (-): Pembuatan 6 tabel MySQL beserta relasi dan aturan hapus (`database/mykass.sql`).
- Inisialisasi Proyek Backend (-): Pembuatan proyek Node.js, pemasangan Express, mysql2, jsonwebtoken, bcrypt, multer, dotenv, dan cors.
- Koneksi Database dan Server Dasar (-): Pembuatan koneksi pool MySQL dan endpoint pemeriksaan `/api/ping`.

## 11. Rencana Pengerjaan

Keterangan: ⏳ Belum dikerjakan · ✅ Selesai

| No | Kelompok pekerjaan | Perkiraan commit | Target minggu | Status |
|---|---|---|---|---|
| 1 | Skema MySQL | 1 | 4 | ✅ |
| 2 | Inisialisasi proyek Express dan koneksi database | 2 | 4 | ✅ |
| 3 | Seed akun Bendahara | 1 | 4 | ⏳ |
| 4 | Autentikasi: register, login, refresh token, logout | 3 | 4 | ⏳ |
| 5 | Middleware JWT dan peran | 1 | 4 | ⏳ |
| 6 | CRUDS Anggota | 2 | 5 | ⏳ |
| 7 | CRUDS Kategori Pengeluaran | 2 | 5 | ⏳ |
| 8 | CRUDS Iuran beserta pembuatan tagihan otomatis | 2 | 5 | ⏳ |
| 9 | Pembayaran: unggah bukti, verifikasi, dan catat tunai | 3 | 5 | ⏳ |
| 10 | CRUDS Pengeluaran | 2 | 5 | ⏳ |
| 11 | Endpoint ringkasan saldo kas | 1 | 6 | ⏳ |
| 12 | Pengujian endpoint dan perbaikan bug | 2 | 6 | ⏳ |
| 13 | README final | 1 | 7 | ⏳ |
