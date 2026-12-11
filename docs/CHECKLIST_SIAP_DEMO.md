# Checklist Siap Demo & Daftar Screenshot — Availo

Gunakan dokumen ini sebagai panduan persiapan teknis sebelum presentasi dan daftar tangkapan layar (*screenshot*) untuk slide.

---

## 1. Checklist Persiapan Teknis ("Siap Demo")

- [ ] **Database PostgreSQL aktif** (jalankan Docker `docker compose up -d` atau layanan PostgreSQL lokal pada port `5432`).
- [ ] **Migrasi & Seed berhasil** di `apps/api`:
  - `npx prisma migrate deploy`
  - `npm run db:seed` (memastikan akun `budi@kampus.ac.id` & `pengelola@kampus.ac.id` dengan password `password123` serta 6 fasilitas kampus tersedia).
- [ ] **Backend API berjalan** (`cd apps/api && npm run dev`) dan `GET http://localhost:3000/api/health` merespons `200 OK`.
- [ ] **Aplikasi Mobile berjalan** (`cd apps/mobile && npm start`) di Android Emulator atau HP fisik via Expo Go.
- [ ] **Koneksi Mobile ↔ API teruji**: Jika menggunakan HP fisik, pastikan URL server di layar Login/Profil sudah diarahkan ke IP Wi-Fi lokal komputer (mis. `http://192.168.x.x:3000/api`).
- [ ] **Izin perangkat siap**: Berikan izin **Kamera** dan **Notifikasi** pada Expo Go / Emulator sebelum demo dimulai (atau siapkan 1 skenario untuk menunjukkan dialog izin).
- [ ] **Verifikasi test otomatis lulus**:
  - `apps/api`: `npx tsc --noEmit` & `npm test` (52/52 lulus)
  - `apps/mobile`: `npx tsc --noEmit` & `npm run test:all` (6 persistensi + 42/42 business rules lulus)

---

## 2. Catatan Kejujuran Pengujian (Sebelum Demo)

- **Sudah terverifikasi:** Seluruh logika controller/service API (`52` test Jest dengan mock Prisma), helper validasi & persistensi mobile (`6 + 42` test script), typecheck TypeScript kedua app, serta alur HTTP in-process.
- **Belum terverifikasi sebelum demo:** Eksekusi nyata terhadap database **PostgreSQL** (migrasi, seed, query Prisma live) dan uji sentuh langsung di **perangkat fisik/emulator** (kamera, notifikasi status bar, keyboard Android, dan gestur *pull-to-refresh*). Wajib dicoba minimal 1 kali sebelum presentasi dimulai.

---

## 3. Daftar Screenshot yang Sebaiknya Diambil untuk Slide

| # | Nama File Disarankan | Layar / Route | Data & Kondisi yang Harus Tampil |
| --- | --- | --- | --- |
| 1 | `01-login.png` | `apps/mobile/app/login.tsx` | Logo **Availo**, form email/password, tombol chip demo **🎓 Mahasiswa** dan **🏢 Pengelola**. |
| 2 | `02-cari-ruangan-filter.png` | `apps/mobile/app/facilities/index.tsx` | Chip **🟢 Tersedia Sekarang** aktif (hijau), jumlah hasil `Menampilkan X ruangan (Tersedia Sekarang)`, dan kartu **Ruang Diskusi 301** berstatus `Tersedia`. |
| 3 | `03-detail-fasilitas-jadwal.png` | `apps/mobile/app/facilities/[id].tsx` | Info **Ruang Diskusi 301**, fasilitas pendukung (Whiteboard, AC, Wi-Fi), dan kartu **Jadwal Terpakai (Aktif & Mendatang)** yang hanya menampilkan tanggal, jam, dan badge status (tanpa nama pemesan). |
| 4 | `04-buat-reservasi-validasi.png` | `apps/mobile/app/create.tsx` | Contoh skenario gagal: tanggal `2027-99-99` atau jumlah peserta `15` dengan pesan error inline merah muncul sebelum submit. |
| 5 | `05-reservasi-berhasil-foto.png` | `apps/mobile/app/create.tsx` | Form reservasi terisi valid (`10:00`–`12:00`, `4` peserta) beserta pratinjau foto kondisi ruangan. |
| 6 | `06-beranda-reservasi-aktif.png` | `apps/mobile/app/index.tsx` | Tab **Mendatang & Aktif** menampilkan kartu reservasi **Ruang Diskusi 301** dengan tombol **✏️ Ubah**, **⏱️ Selesai**, dan **✕ Batal**. |
| 7 | `07-konfirmasi-early-end.png` | `apps/mobile/app/index.tsx` | Dialog konfirmasi `Alert` **"Selesai Lebih Awal?"** sebelum membebaskan ruangan. |
| 8 | `08-notifikasi-lokal.png` | `apps/mobile/app/notifications.tsx` | Daftar notifikasi aplikasi + tombol **🔔 Uji Notifikasi** (atau tangkapan layar notifikasi sistem di status bar). |
| 9 | `09-profil-role-api.png` | `apps/mobile/app/profile.tsx` | Profil user (`Budi Santoso`, badge `🎓 Mahasiswa`) dan pengaturan Base URL API. |
