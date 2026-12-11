# Catatan Presentasi Proyek Akhir — Availo (KelasKosong)

Dokumen ini disusun berdasarkan kondisi kode aktual pada repositori `d:\Availo` (`apps/api` dan `apps/mobile`) setelah seluruh fase Project Review (Fase 1–3) selesai.

---

## 1. Masalah & Pengguna Sasaran

Mahasiswa sering membuang waktu berkeliling gedung kampus karena tidak ada informasi real-time mengenai ruang kelas atau ruang diskusi yang sedang kosong. Di sisi lain, pengelola fasilitas kampus kesulitan memantau keterisian ruangan serta mencegah jadwal ganda atau ruangan yang tetap terkunci padahal pemakaian sudah selesai lebih awal. **Availo (KelasKosong)** membantu mahasiswa melihat ketersediaan ruangan secara real-time, memesan slot tanpa bentrok, dan membebaskan ruangan lebih awal saat selesai. Saat ruangan dibebaskan lebih awal, sistem otomatis memberi notifikasi kepada mahasiswa lain yang sedang memantau ruangan tersebut. Dengan begitu, pemanfaatan ruang kampus menjadi lebih transparan, cepat, dan efisien bagi mahasiswa maupun pengelola.

---

## 2. Fitur Selesai

### Tabel Target Awal vs Hasil Akhir

*(Target awal mengacu pada [README.md](file:///d:/Availo/README.md) dan [USER_STORIES.md](file:///d:/Availo/docs/USER_STORIES.md)).*

| Fitur | Target Awal | Hasil Akhir di Kode | Status |
| --- | --- | --- | --- |
| **Register & Login (JWT)** | Registrasi mahasiswa & login dengan email/password + JWT | Berjalan di API (`/api/auth/register`, `/api/auth/login`, `/api/auth/me`) & Mobile. Registrasi publik memaksa `Role = MAHASISWA` dan menormalisasi email (`trim().toLowerCase()`). | **Tercapai** |
| **Pencarian & Filter Fasilitas** | Cari nama serta filter gedung, tipe, dan kapasitas minimum | API mendukung `search`, `type`, `buildingId`, `minCapacity`, `date`. Mobile menyediakan pencarian nama (debounce 300ms), filter tipe ruangan, dan chip **🟢 Tersedia Sekarang**; filter gedung & kapasitas minimum belum ada di UI mobile. | **Sebagian** |
| **Reservasi Ruangan** | Pesan ruangan tanpa bentrok jadwal dan sesuai kapasitas | Berjalan dengan validasi kapasitas, anti-bentrok slot (`409`), validasi tanggal kalender & jam `00:00–23:59` (`400`), serta penanganan error jaringan/server. | **Tercapai** |
| **Ubah & Batalkan Reservasi** | Ubah jumlah peserta/tujuan & batalkan reservasi `UPCOMING` | Berjalan di API (`PATCH /reservations/:Id`, `PATCH /reservations/:Id/cancel`) dengan cek kepemilikan (`403`) dan UI `edit/[id].tsx` serta konfirmasi `Alert` batal di `index.tsx`. | **Tercapai** |
| **Akhiri Lebih Awal + Notifikasi** | Bebaskan ruangan sebelum jadwal usai & beri tahu pemantau | Berjalan via `PATCH /reservations/:Id/early-end`: status menjadi `EARLY_ENDED`, membuat notifikasi `FACILITY_AVAILABLE` untuk pemantau (`FacilityWatch`), dan mendukung notifikasi lokal perangkat (`expo-notifications`). | **Tercapai** |
| **Status Ketersediaan Real-Time** | Status `TERSEDIA`, `AKAN_TERSEDIA` (≤30 menit), `SEDANG_DIGUNAKAN` | Dihitung dinamis oleh `calculateFacilityStatus` di API setiap kali daftar/detail fasilitas dimuat. | **Tercapai** |
| **Jadwal Terpakai di Detail Fasilitas** | Menampilkan slot terpakai ruangan tanpa membocorkan data pribadi | Kartu **"Jadwal Terpakai (Aktif & Mendatang)"** + *pull-to-refresh* di `facilities/[id].tsx`; API hanya mengirim `Id`, `Date`, `StartTime`, `EndTime`, `Status`. | **Tercapai** |
| **Validasi Input Real-Time** | Umpan balik validasi instan di form sebelum submit | Helper bersama `apps/mobile/src/utils/validation.ts` aktif pada `register.tsx`, `create.tsx`, dan `edit/[id].tsx` (tampil setelah field disentuh/`touched` atau submit). | **Tercapai** |
| **Kamera & Dokumentasi Ruangan** | Foto kondisi ruangan via kamera/galeri & simpan lokal | Implementasi di `CameraService.ts` + `ReservationPhotoStorage.ts` (`expo-image-picker` + `AsyncStorage`), menangani izin `granted`/`denied`/`blocked` dan pembatalan aman. | **Tercapai** |
| **Secure Store (JWT)** | Penyimpanan token terenkripsi di perangkat | Implementasi di `AuthStorage.ts` (`expo-secure-store` dengan fallback `AsyncStorage` untuk web) + redirect `401` terpusat di `ApiClient.ts` & `_layout.tsx`. | **Tercapai** |

### Ringkasan Hasil Project Review (Fase 1–3)
- **Bug Ditemukan & Diperbaiki:** Total **11 bug** terverifikasi (**3 High**, **6 Medium**, **2 Low**) dan seluruhnya berstatus **Fixed** di [BUG_REPORT.md](file:///d:/Availo/docs/BUG_REPORT.md):
  - **High:** `BUG-01` (privilege escalation pada register), `BUG-02` (IDOR pada `GET /reservations/:Id`), `BUG-03` (tanggal tidak valid memicu `500`).
  - **Medium:** `BUG-04` (ID non-numerik memicu `500`), `BUG-05` (validasi nama/email & duplikat email case-sensitive), `BUG-06` (password akun demo Pengelola tidak cocok dengan `seed.ts`), `BUG-07` (format ISO mentah di halaman edit), `BUG-08` (penanganan `401` tidak konsisten antar layar), `BUG-09` (validasi tanggal/jam klien hanya regex).
  - **Low:** `BUG-10` (`KeyboardAvoidingView` Android `undefined`), `BUG-11` (pencarian tanpa debounce).
- **3 Fitur Kecil Ditambahkan (Fase 3):**
  1. Chip filter kombinasi **🟢 Tersedia Sekarang** di daftar fasilitas.
  2. Kartu **Jadwal Terpakai** (tanpa data pribadi) + *pull-to-refresh* di detail fasilitas.
  3. **Validasi input real-time (inline)** berbasis satu helper bersama pada form register, buat reservasi, dan ubah reservasi.

---

## 3. Arsitektur

Diagram alur data lengkap tersedia pada file [architecture.mmd](file:///d:/Availo/docs/architecture.mmd):

```mermaid
flowchart LR
    subgraph Mobile["Aplikasi Mobile (React Native Expo)"]
        UI["Layar Expo Router (Login, Cari Ruang, Detail, Reservasi, Edit, Notifikasi, Profil)"]
        ValidasiClient["Validasi Input Real-Time (validation.ts & dateTime.ts)"]
        SecureStore["Expo SecureStore (Token JWT & Sesi User)"]
        LocalStorage["AsyncStorage (Foto Kondisi Ruangan)"]
        LocalNotif["Expo Notifications (Pengingat Lokal)"]
        Camera["Expo ImagePicker (Kamera & Galeri)"]
        ApiClient["ApiClient (HTTP + Header Bearer + Penanganan 401 Terpusat)"]

        UI --> ValidasiClient
        UI --> Camera
        Camera --> LocalStorage
        UI --> LocalNotif
        UI --> ApiClient
        ApiClient <--> SecureStore
    end

    subgraph Backend["Backend REST API (Node.js + Express)"]
        AuthMW["Auth Middleware (Verifikasi JWT)"]
        Controllers["Controllers (Auth, Facility, Reservation, Notification, Building)"]
        ValidasiAPI["Validasi Bersama (validation.ts: ID, Email, Tanggal, Jam)"]
        Services["Services & Status Calculator (TERSEDIA / AKAN_TERSEDIA / SEDANG_DIGUNAKAN)"]
        Logger["Winston Logger & Error Handler"]

        Controllers --> ValidasiAPI
        Controllers --> AuthMW
        AuthMW --> Services
        Controllers --> Services
        Services --> Logger
    end

    subgraph Data["Lapisan Data"]
        Prisma["Prisma ORM 6.1 (Query & Select Ketat)"]
        Postgres[("PostgreSQL 16 (User, Building, Facility, Amenity, Reservation, Notification, FacilityWatch)")]

        Prisma <--> Postgres
    end

    ApiClient -- "REST JSON + Authorization Bearer JWT" --> Controllers
    Services <--> Prisma
```

**Penjelasan Alur (untuk dibacakan saat presentasi):**
> "Di sisi mobile, Expo memvalidasi input pengguna secara real-time, menyimpan token JWT di `SecureStore`, serta mengelola kamera dan notifikasi lokal langsung di perangkat. Setiap permintaan data dikirim melalui `ApiClient` dengan header `Bearer JWT` ke backend Express, yang memverifikasi token, memvalidasi parameter, lalu menghitung status ketersediaan ruangan dan mengakses PostgreSQL melalui Prisma ORM."

---

## 4. Demo Langsung

### Persiapan Sebelum Demo
1. Pastikan Docker / PostgreSQL 16 aktif dan file `.env` mengarah ke database `kelaskosong`.
2. Jalankan migrasi & seed di `apps/api`: `npx prisma migrate deploy` dan `npm run db:seed` (tersedia di `apps/api/package.json`).
3. Jalankan backend API: `cd apps/api && npm run dev` (pastikan `GET http://localhost:3000/api/health` membalas `200 OK`).
4. Jalankan Expo di `apps/mobile`: `npm start`, buka di Android Emulator atau Expo Go (atur URL API ke IP Wi-Fi laptop di layar Login/Profil jika memakai HP fisik).
5. **Akun & Data Uji:**
   - Akun demo Mahasiswa: `budi@kampus.ac.id` / `password123`
   - Ruangan uji: **Ruang Diskusi 301** (Gedung A, Kapasitas 8 orang)
   - Data reservasi valid: Tanggal hari ini (`YYYY-MM-DD`), Jam `10:00` – `12:00`, Peserta `4`, Tujuan `Diskusi Proyek Akhir`
   - Data input gagal: Tanggal `2027-99-99`, Jam Mulai `25:00`, Peserta `15` (melebihi kapasitas 8)

### Skrip A — Alur Utama (Estimasi Total: ~2,5 menit)

| Langkah | Aksi di Aplikasi | Hasil yang Diharapkan | Estimasi |
| --- | --- | --- | --- |
| 1. Login | Di layar Login, ketuk chip demo **🎓 Mahasiswa** (`budi@kampus.ac.id` / `password123`) lalu tekan **Masuk**. | Token JWT tersimpan di `SecureStore` dan masuk ke Beranda **Reservasi Saya**. | 20 dtk |
| 2. Cari Ruangan | Ketuk **🔍 Cari Ruangan** → ketuk chip **🟢 Tersedia Sekarang** → ketik `301`. | Daftar menyaring hanya **Ruang Diskusi 301** berstatus `Tersedia`. | 25 dtk |
| 3. Buat Reservasi | Pilih **Ruang Diskusi 301** → tekan **📅 Reservasi Ruangan Ini** → isi tanggal hari ini, jam `10:00`–`12:00`, peserta `4`, tujuan `Diskusi Proyek Akhir` → tekan **Konfirmasi Reservasi**. | Muncul alert sukses, notifikasi pengingat lokal dijadwalkan, dan kembali ke Beranda dengan kartu reservasi berstatus `Mendatang`. | 40 dtk |
| 4. Lihat Jadwal di Detail | Buka **🔍 Cari Ruangan** → pilih **Ruang Diskusi 301** → gulir ke **Jadwal Terpakai (Aktif & Mendatang)**. | Slot tanggal hari ini `10:00 - 12:00` (`Mendatang`) tampil rapi **tanpa** nama pemesan/tujuan/jumlah peserta. | 25 dtk |
| 5. Akhiri Lebih Awal & Refresh | Kembali ke Beranda → tekan **⏱️ Selesai** pada kartu reservasi → konfirmasi **Bebaskan Ruangan**. Buka lagi detail **Ruang Diskusi 301** dan tarik layar ke bawah (*pull-to-refresh*). | Status reservasi menjadi `Selesai Lebih Awal`; setelah refresh, daftar jadwal terpakai kembali kosong (*"Belum ada jadwal reservasi aktif"*). | 40 dtk |

### Skrip B — Skenario Gagal: Input Tidak Valid (Estimasi: ~30 detik)
1. Buka form **Reservasi Ruangan** (`/create`) untuk **Ruang Diskusi 301** (kapasitas 8).
2. Ubah **Tanggal** menjadi `2027-99-99`, **Jam Mulai** menjadi `25:00`, dan **Jumlah Peserta** menjadi `15`, lalu pindahkan fokus ke kolom Tujuan.
3. **Respons yang Diharapkan:** Tanpa perlu memanggil server, pesan error merah inline langsung muncul di bawah masing-masing field (*"Tanggal tidak valid..."*, *"Format jam tidak valid (00:00 - 23:59)"*, dan *"Maksimal kapasitas ruangan adalah 8 orang"*).

### Rencana Cadangan Jika Jaringan / Server Bermasalah Saat Demo
1. Buka **⚙️ Ubah Alamat Server API** di layar Login/Profil untuk beralih cepat ke `http://10.0.2.2:3000/api` (emulator), `http://localhost:3000/api` (web), atau IP Wi-Fi lokal.
2. Jika backend tetap tidak dapat dijangkau, tunjukkan bahwa aplikasi tetap menampilkan pesan error jaringan yang ramah (`NetworkError` + tombol **🔄 Coba Lagi**) tanpa crash, lalu gunakan rekaman/screenshot cadangan dari [CHECKLIST_SIAP_DEMO.md](file:///d:/Availo/docs/CHECKLIST_SIAP_DEMO.md) dan jalankan test otomatis di terminal (`npm test`).

---

## 5. Pengujian & UAT

### Ringkasan Pengujian Otomatis
- **Backend (`apps/api` — Jest):** **52/52 test lulus** pada **7 test suite** (`auth`, `facility`, `reservation`, `earlyEnd`, `statusCalculator`, `logger`, `bugFixes`), plus `npx tsc --noEmit` lulus (0 error). *Catatan: seluruh test API menggunakan mock Prisma untuk mengisolasi logika bisnis dari database.*
- **Mobile (`apps/mobile` — `tsx` scripts):** **6 tahap pengujian persistensi CRUD** (`test-persistence.ts`) dan **42/42 pengujian business rules** (`test-business-rules.ts`) lulus, plus `npx tsc --noEmit` lulus (0 error). *Catatan: script mobile menguji helper/aturan bisnis menggunakan mock penyimpanan lokal, bukan komponen UI React Native maupun HTTP nyata.*
- **Catatan Keterbatasan Verifikasi:** Pengujian terhadap **PostgreSQL nyata** dan **perangkat fisik/emulator langsung** belum dijalankan pada lingkungan pengembang saat ini karena Docker Desktop / PostgreSQL daemon sedang tidak aktif.

### Template Tabel UAT (User Acceptance Testing)

*(Nama penguji dan hasil UAT dikosongkan untuk diisi saat sesi uji coba pengguna sebenarnya).*

| Penguji | Peran | Skenario | Hasil (Berhasil/Gagal) | Catatan |
| --- | --- | --- | --- | --- |
| | Mahasiswa | Daftar akun baru lalu login dengan email & password yang baru dibuat | | |
| | Mahasiswa | Cari ruangan menggunakan kombinasi teks, tipe, dan chip *Tersedia Sekarang* | | |
| | Mahasiswa | Buat reservasi valid beserta foto kondisi ruangan (kamera/galeri) | | |
| | Mahasiswa | Coba buat reservasi dengan jam bentrok atau peserta melebihi kapasitas | | |
| | Mahasiswa | Akhiri reservasi lebih awal dan cek pembaruan status ruangan | | |
| | Mahasiswa / Pengelola | Buka detail fasilitas dan tarik layar ke bawah (*pull-to-refresh*) untuk melihat jadwal terpakai | | |

### Temuan Penting + Tindak Lanjut (dari `BUG_REPORT.md`)
- **Temuan (BUG-01 — High, Privilege Escalation pada Registrasi):**
  - *Sebelum perbaikan:* Endpoint `POST /api/auth/register` menerima field `Role` dari body request dan UI register menyediakan pilihan peran **Pengelola**, sehingga siapa saja bisa mendaftar sebagai `PENGELOLA` dan mengakses endpoint admin (`pengelolaOnly`).
  - *Tindak lanjut:* Backend memaksa `Role = MAHASISWA` di `authController.ts` & `authService.ts` (mengabaikan `Role` dari body), dan opsi pemilihan peran Pengelola dihapus dari `apps/mobile/app/register.tsx`.
  - *Pembuktian test:* `BUG-01: register memaksa Role = MAHASISWA walau body mengirim PENGELOLA` pada `apps/api/tests/bugFixes.test.ts` lulus.

### Temuan yang Masih Terbuka & Dampaknya bagi Pengguna
- **Bug berstatus `Open`:** Tidak ada (`0` bug terbuka; seluruh 11 temuan di [BUG_REPORT.md](file:///d:/Availo/docs/BUG_REPORT.md) berstatus **Fixed**).
- **Keterbatasan yang Diketahui:**
  1. **Verifikasi DB PostgreSQL Nyata:** Karena PostgreSQL belum dijalankan di mesin saat review, skema migrasi Prisma dan query SQL aktual ke PostgreSQL wajib diuji sebelum demo berlangsung.
  2. **Uji Perangkat Fisik:** Izin kamera (`expo-image-picker`), notifikasi lokal (`expo-notifications`), dan tampilan keyboard/layar kecil Android baru diverifikasi di level kode/unit test, sehingga perlu 1 kali uji langsung di HP/Emulator sebelum presentasi.
