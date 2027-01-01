# MyKass API

REST API untuk aplikasi MyKass: pengelolaan kas kelas (iuran, pembayaran, pengeluaran, dan saldo kas)

| Informasi | Keterangan |
|---|---|
| Mata kuliah | Pengembangan Aplikasi Mobile (Project Akhir 2026) |
| Pembuat | Achmad Fadjar Mufasirin (20240140186) |
| Platform | Node.js + Express, database MySQL (XAMPP) |
| Repositori aplikasi | `0186_MyKass` (Android, Kotlin, Jetpack Compose) |
| Dokumen acuan | SRS MyKass (Software Requirements Specification, dokumen perancangan proyek) |
| Status | Seluruh endpoint selesai diimplementasi dan diuji dengan Postman |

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

| Ketentuan pedoman | Implementasi | Status |
|---|---|---|
| Database MySQL | 6 tabel saling terhubung (users, refresh_tokens, iuran, pembayaran, kategori_pengeluaran, pengeluaran) | ✅ |
| REST API dan JSON | Seluruh endpoint mengembalikan JSON | ✅ |
| Login, register, JWT, refresh token | Endpoint `/api/auth/*`, refresh token disimpan di database dan diganti baru setiap dipakai | ✅ |
| Otorisasi berbasis peran | Middleware peran, akses yang bukan hak ditolak dengan 403 | ✅ |
| Minimal 5 fitur CRUDS | Anggota, Iuran, Pembayaran, Kategori Pengeluaran, Pengeluaran | ✅ |
| File storage | Unggah bukti pembayaran ke folder `uploads/` | ✅ |
| README berisi status fitur dan progress mingguan | Dokumen ini | ✅ |

## 4. Skema Basis Data

Struktur tabel mengikuti Kamus Data pada SRS (Lampiran A.5). Perintah SQL untuk membuat seluruh tabel ada pada bagian [Cara Menjalankan](#9-cara-menjalankan).

| Tabel | Kolom utama | Relasi |
|---|---|---|
| `users` | `id_users`, nama, email, `password_hash`, `role` (`bendahara` atau `anggota`), created_at | Satu user punya banyak pembayaran dan refresh_tokens |
| `refresh_tokens` | `id_refresh_token`, `id_users`, token, expires_at | Milik satu user |
| `iuran` | `id_iuran`, nama, nominal, jatuh_tempo (opsional), `created_by` | Dibuat satu Bendahara, punya banyak pembayaran |
| `pembayaran` | `id_pembayaran`, `id_users`, `id_iuran`, status, tanggal_bayar, `bukti_foto` | Milik satu anggota dan satu iuran (pasangan unik) |
| `kategori_pengeluaran` | `id_kategori`, nama | Satu kategori punya banyak pengeluaran |
| `pengeluaran` | `id_pengeluaran`, `id_kategori`, `created_by`, judul, jumlah, tanggal, catatan | Termasuk satu kategori, dicatat satu Bendahara |

Status pembayaran: `belum` → `menunggu` → `lunas`. Jika bukti ditolak, status kembali ke `belum`.

## 5. Daftar Endpoint

Prefix: `/api`. Respons sukses berupa JSON. Respons gagal berbentuk `{ "success": false, "message": "..." }` dengan kode status yang sesuai.

### Autentikasi

| Metode | Endpoint | Keterangan | Akses |
|---|---|---|---|
| POST | `/auth/register` | Daftar akun, selalu berperan Anggota | Publik |
| POST | `/auth/login` | Login, mengembalikan access token, refresh token, dan data user | Publik |
| POST | `/auth/refresh` | Menukar refresh token dengan access token dan refresh token baru | Publik (membawa refresh token) |
| POST | `/auth/logout` | Mencabut refresh token | Publik (membawa refresh token) |

### Matriks CRUDS

Seluruh endpoint di bawah ini memerlukan login. Kolom Search memakai parameter `?search=`.

| Fitur | Create | Read | Update | Delete | Search |
|---|---|---|---|---|---|
| Anggota | `POST /users` (atau lewat register) | `GET /users`, `GET /users/:id` | `PUT /users/:id` | `DELETE /users/:id` | nama atau email |
| Iuran | `POST /iuran` | `GET /iuran`, `GET /iuran/:id` | `PUT /iuran/:id` | `DELETE /iuran/:id` | nama iuran |
| Pembayaran | `POST /pembayaran` (catat tunai) | `GET /pembayaran`, `GET /pembayaran/:id`, `GET /pembayaran/:id/bukti` | `POST /pembayaran/:id/bukti` (unggah bukti), `PUT /pembayaran/:id/verifikasi` | `DELETE /pembayaran/:id` | nama anggota atau iuran, `?status=` |
| Kategori Pengeluaran | `POST /kategori` | `GET /kategori` | `PUT /kategori/:id` | `DELETE /kategori/:id` | nama kategori |
| Pengeluaran | `POST /pengeluaran` | `GET /pengeluaran`, `GET /pengeluaran/:id` | `PUT /pengeluaran/:id` | `DELETE /pengeluaran/:id` | judul atau catatan, `?id_kategori=` |

Endpoint tambahan: `GET /ringkasan` (saldo kas, total pemasukan, total pengeluaran, serta ringkasan sesuai peran: jumlah pembayaran menunggu verifikasi untuk Bendahara, atau jumlah dan total tagihan belum lunas untuk Anggota) dan `GET /ping` (pemeriksaan koneksi server dan database).

Daftar pembayaran untuk Bendahara dapat disaring dengan `?id_iuran=`, `?id_users=`, dan `?status=`. Untuk Anggota, daftar otomatis hanya berisi tagihan miliknya.

Unggah bukti memakai `multipart/form-data` dengan nama field `bukti`. Berkas bukti tidak dibuka untuk umum: hanya pemilik tagihan dan Bendahara yang dapat mengambilnya lewat `GET /pembayaran/:id/bukti`.

## 6. Aturan Bisnis

- Saldo kas dihitung di server: **saldo = total nominal pembayaran berstatus lunas dikurangi total pengeluaran**.
- Kata sandi minimal 8 karakter dan email harus berformat valid, baik saat register maupun saat Bendahara menambah atau mengubah anggota.
- Registrasi selalu menghasilkan peran Anggota. Bendahara dapat menambah anggota dengan peran Anggota atau Bendahara, mengubah peran, dan mereset kata sandi anggota. Akun Bendahara awal dibuat lewat skrip seed.
- Perubahan peran tidak boleh menyisakan nol Bendahara (respons 409).
- Anggota tidak dapat dihapus bila: akun tersebut sedang login, tercatat sebagai pembuat iuran atau pengeluaran, atau memiliki pembayaran lunas (respons 409).
- Saat Bendahara membuat iuran, server otomatis membuat tagihan berstatus `belum` untuk setiap anggota, dalam satu transaksi. Jatuh tempo bersifat opsional.
- Anggota baru otomatis mendapat tagihan untuk iuran yang sudah ada.
- Nominal iuran tidak dapat diubah bila sudah ada pembayaran berstatus menunggu atau lunas (respons 409).
- Menghapus iuran ikut menghapus seluruh pembayarannya, termasuk yang lunas, sehingga saldo kas ikut berubah. Berkas bukti terkait ikut dibersihkan.
- Anggota hanya dapat mengunggah bukti untuk tagihan miliknya yang berstatus `belum`. Setelah bukti diunggah, status menjadi `menunggu`.
- Bendahara menerima bukti (status `lunas`) atau menolaknya (status kembali `belum`, berkas bukti dihapus).
- Pencatatan tunai oleh Bendahara (`POST /pembayaran` dengan `id_users` dan `id_iuran`) menjadikan tagihan `lunas`. Tagihan yang sudah lunas ditolak (409).
- Tagihan yang sudah lunas tidak dapat dihapus (respons 409).
- Kategori yang masih dipakai pengeluaran tidak dapat dihapus (respons 409).
- Berkas bukti hanya menerima JPG atau PNG dengan ukuran maksimal 2 MB, disimpan dengan nama acak.

## 7. Autentikasi dan Hak Akses

- Login menghasilkan **access token** (berlaku 15 menit) dan **refresh token** (berlaku 7 hari, disimpan di tabel `refresh_tokens`).
- Setiap permintaan ke endpoint terlindungi menyertakan header `Authorization: Bearer <access token>`.
- Saat access token kedaluwarsa, aplikasi memanggil `/auth/refresh` untuk mendapat token baru. Refresh token lama langsung tidak berlaku (rotasi token).
- Kata sandi disimpan dalam bentuk hash `bcrypt`, tidak pernah dikirim kembali ke aplikasi.

| Peran | Hak akses |
|---|---|
| Bendahara | Mengelola seluruh data: anggota, iuran, pembayaran, kategori, dan pengeluaran |
| Anggota | Melihat tagihan miliknya, mengunggah bukti, serta melihat iuran, pengeluaran, kategori, dan saldo kas |

## 8. Struktur Proyek

```
0186_API_MyKass/
├── scripts/
│   └── seed.js                 # Pembuat akun Bendahara
├── src/
│   ├── config/
│   │   └── db.js               # Koneksi MySQL
│   ├── controllers/            # auth, user, iuran, pembayaran, kategori, pengeluaran, ringkasan
│   ├── middleware/             # auth (JWT), peran, upload
│   ├── routes/                 # Pemetaan endpoint per fitur
│   └── utils/
│       ├── token.js            # Pembuat access token dan refresh token
│       └── validasi.js         # Validasi email, panjang kata sandi, daftar peran
├── uploads/                    # Berkas bukti pembayaran
├── server.js
├── package.json
├── .env                        # Tidak diunggah ke repositori
└── README.md
```

## 9. Cara Menjalankan

Kebutuhan: Node.js (LTS), XAMPP (MySQL), dan Git.

1. Jalankan MySQL lewat XAMPP Control Panel.
2. Buka `http://localhost/phpmyadmin`, buat database `mykass` (collation `utf8mb4_general_ci`), pilih database tersebut, buka tab **SQL**, lalu jalankan perintah pada bagian [Perintah SQL](#perintah-sql) di bawah.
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

5. Buat akun Bendahara awal (cukup sekali):

   ```
   npm run seed
   ```

6. Jalankan server:

   ```
   npm run dev
   ```

7. Uji di browser: `http://localhost:3000/api/ping`. Hasil `{"status":"ok","database":"terhubung"}` berarti server dan database tersambung.

Alamat API dari emulator Android: `http://10.0.2.2:3000/api/`. Dari perangkat fisik, gunakan alamat IP komputer di jaringan yang sama.

**Akun demo**

| Peran | Email | Kata sandi |
|---|---|---|
| Bendahara | `bendahara@mykass.com` | `bendahara123` |

Akun Anggota dibuat lewat fitur daftar di aplikasi atau `POST /api/auth/register`.

### Perintah SQL

Jalankan sekali pada database `mykass` (tab SQL di phpMyAdmin). Perintah ini membuat 6 tabel beserta relasinya dan mengisi 5 kategori pengeluaran bawaan.

```sql
CREATE TABLE users (
  id_users      INT          NOT NULL AUTO_INCREMENT,
  nama          VARCHAR(100) NOT NULL,
  email         VARCHAR(100) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('bendahara','anggota') NOT NULL DEFAULT 'anggota',
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_users),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

CREATE TABLE refresh_tokens (
  id_refresh_token INT          NOT NULL AUTO_INCREMENT,
  id_users         INT          NOT NULL,
  token            VARCHAR(255) NOT NULL,
  expires_at       DATETIME     NOT NULL,
  PRIMARY KEY (id_refresh_token),
  KEY idx_refresh_token (token),
  CONSTRAINT fk_refresh_users FOREIGN KEY (id_users)
    REFERENCES users (id_users) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE iuran (
  id_iuran    INT          NOT NULL AUTO_INCREMENT,
  nama        VARCHAR(100) NOT NULL,
  nominal     INT          NOT NULL,
  jatuh_tempo DATE         NULL,
  created_by  INT          NOT NULL,
  PRIMARY KEY (id_iuran),
  CONSTRAINT fk_iuran_users FOREIGN KEY (created_by)
    REFERENCES users (id_users)
) ENGINE=InnoDB;

CREATE TABLE pembayaran (
  id_pembayaran INT          NOT NULL AUTO_INCREMENT,
  id_users      INT          NOT NULL,
  id_iuran      INT          NOT NULL,
  status        ENUM('belum','menunggu','lunas') NOT NULL DEFAULT 'belum',
  bukti_foto    VARCHAR(255) NULL,
  tanggal_bayar DATETIME     NULL,
  PRIMARY KEY (id_pembayaran),
  UNIQUE KEY uq_pembayaran_users_iuran (id_users, id_iuran),
  CONSTRAINT fk_pembayaran_users FOREIGN KEY (id_users)
    REFERENCES users (id_users) ON DELETE CASCADE,
  CONSTRAINT fk_pembayaran_iuran FOREIGN KEY (id_iuran)
    REFERENCES iuran (id_iuran) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE kategori_pengeluaran (
  id_kategori INT         NOT NULL AUTO_INCREMENT,
  nama        VARCHAR(50) NOT NULL,
  PRIMARY KEY (id_kategori),
  UNIQUE KEY uq_kategori_nama (nama)
) ENGINE=InnoDB;

CREATE TABLE pengeluaran (
  id_pengeluaran INT          NOT NULL AUTO_INCREMENT,
  judul          VARCHAR(100) NOT NULL,
  jumlah         INT          NOT NULL,
  tanggal        DATE         NOT NULL,
  catatan        TEXT         NULL,
  id_kategori    INT          NOT NULL,
  created_by     INT          NOT NULL,
  PRIMARY KEY (id_pengeluaran),
  CONSTRAINT fk_pengeluaran_kategori FOREIGN KEY (id_kategori)
    REFERENCES kategori_pengeluaran (id_kategori) ON DELETE RESTRICT,
  CONSTRAINT fk_pengeluaran_users FOREIGN KEY (created_by)
    REFERENCES users (id_users)
) ENGINE=InnoDB;

INSERT INTO kategori_pengeluaran (nama) VALUES
  ('Alat Tulis'), ('Konsumsi'), ('Fotokopi'), ('Kegiatan'), ('Lainnya');
```

## 10. Progress Mingguan

Kewajiban pedoman: minimal satu progress per minggu, disertai commit.

**Minggu 4 (7 Desember 2026 – 13 Desember 2026)**

- Skema Basis Data (-): Pembuatan 6 tabel MySQL beserta relasi dan aturan hapus.
- Inisialisasi Proyek Backend (-): Pembuatan proyek Node.js, pemasangan Express, mysql2, jsonwebtoken, bcrypt, multer, dotenv, dan cors.
- Koneksi Database dan Server Dasar (-): Pembuatan koneksi pool MySQL dan endpoint pemeriksaan `/api/ping`.
- Seed dan Autentikasi (-): Skrip seed akun Bendahara, utilitas token, middleware JWT dan peran, serta endpoint register, login, refresh, dan logout.
- CRUDS Kategori dan Anggota (-): Endpoint kategori pengeluaran dan pengelolaan anggota dengan pembatasan peran.
- CRUDS Iuran dan Pembayaran (-): Endpoint iuran dengan pembuatan tagihan otomatis, unggah bukti, verifikasi, dan pencatatan tunai.
- CRUDS Pengeluaran dan Ringkasan (-): Endpoint pengeluaran dan perhitungan saldo kas di server.

## 11. Rencana Pengerjaan

Keterangan: ⏳ Belum dikerjakan · ✅ Selesai

| No | Kelompok pekerjaan | Target minggu | Status |
|---|---|---|---|
| 1 | Skema MySQL | 4 | ✅ |
| 2 | Inisialisasi proyek Express dan koneksi database | 4 | ✅ |
| 3 | Seed akun Bendahara | 4 | ✅ |
| 4 | Autentikasi: register, login, refresh token, logout | 4 | ✅ |
| 5 | Middleware JWT dan peran | 4 | ✅ |
| 6 | CRUDS Anggota | 4 | ✅ |
| 7 | CRUDS Kategori Pengeluaran | 4 | ✅ |
| 8 | CRUDS Iuran beserta pembuatan tagihan otomatis | 4 | ✅ |
| 9 | Pembayaran: unggah bukti, verifikasi, dan catat tunai | 4 | ✅ |
| 10 | CRUDS Pengeluaran | 4 | ✅ |
| 11 | Endpoint ringkasan saldo kas | 4 | ✅ |
| 12 | Pengujian endpoint dan perbaikan bug | 5 | ✅ |
| 13 | Integrasi dengan aplikasi Android | 5 | ✅ |
