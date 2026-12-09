#!/usr/bin/env bash
# Script to create labels and 11 GitHub issues for Availo
# Uses gh CLI (must be authenticated)

set -e
GH="C:/Program Files/GitHub CLI/gh.exe"

echo "=== Creating/updating labels ==="
"$GH" label create bug --description "Something isn't working" --color d73a4a --force 2>/dev/null || true
"$GH" label create enhancement --description "New feature or request" --color a2eeef --force 2>/dev/null || true
"$GH" label create "priority: critical" --description "P0 - Must fix immediately" --color b60205 --force 2>/dev/null || true
"$GH" label create "priority: high" --description "P1 - Important" --color d93f0b --force 2>/dev/null || true
"$GH" label create "priority: medium" --description "P2 - Normal priority" --color fbca04 --force 2>/dev/null || true
"$GH" label create "priority: low" --description "P3 - Nice to have" --color 0e8a16 --force 2>/dev/null || true
echo "Labels ready."

echo ""
echo "=== Creating 11 Issues ==="

# Issue 1: Race Condition Double Booking
echo "Creating Issue 1..."
"$GH" issue create \
  --title "[BUG] Potensi pemesanan ganda (double booking) akibat ketiadaan isolasi transaksi database saat reservasi konkuren" \
  --label "bug" --label "priority: critical" \
  --body "## Lokasi Kode
\`apps/api/src/services/reservationService.ts:40-48\`

## Deskripsi
Dua mahasiswa secara bersamaan mengirim request \`POST /api/reservations\` untuk ruangan dan rentang jam yang sama. Kedua request lolos validasi overlap karena proses *read-then-write* tidak dibungkus dalam \`prisma.\$transaction\` dengan level isolasi yang memadai.

## Langkah Reproduksi
1. Siapkan dua terminal / HTTP client parallel.
2. Kirim \`POST /api/reservations\` secara bersamaan (dalam milidetik yang sama) untuk ruangan dan jam yang identik.
3. Periksa database: kedua reservasi tersimpan.

## Expected vs Actual
- **Expected:** Request pertama berhasil, request kedua ditolak dengan status \`409 Conflict\`.
- **Actual:** Kedua request berhasil tersimpan, terjadi bentrok jadwal.

## Saran Perbaikan
Bungkus proses validasi overlap dan \`create\` dalam \`prisma.\$transaction({ isolationLevel: 'Serializable' })\` atau gunakan database-level constraint."

# Issue 2: Timezone Date Validation
echo "Creating Issue 2..."
"$GH" issue create \
  --title "[BUG] Validasi tanggal lampau keliru menolak reservasi hari yang sama akibat perbedaan zona waktu UTC dan WIB" \
  --label "bug" --label "priority: high" \
  --body "## Lokasi Kode
\`apps/api/src/services/reservationService.ts:29-31\`

## Deskripsi
Validasi tanggal lampau menggunakan \`new Date(data.Date) < new Date(new Date().toDateString())\`. Parsing \`new Date(\"YYYY-MM-DD\")\` menghasilkan UTC midnight (= 07:00 WIB). Reservasi pagi hari bisa keliru ditolak.

## Langkah Reproduksi
1. Jalankan backend di timezone GMT+7 (WIB).
2. Kirim \`POST /api/reservations\` pada jam 05:00 WIB untuk tanggal hari ini.
3. Server menolak dengan error \`DATE_IN_PAST\`.

## Expected vs Actual
- **Expected:** Reservasi untuk hari ini dengan jam mulai di masa depan diterima.
- **Actual:** Ditolak karena perbandingan \`Date\` UTC vs lokal.

## Saran Perbaikan
Normalisasi perbandingan tanggal menggunakan format string kalender \`YYYY-MM-DD\` saja, tanpa melibatkan objek \`Date\` yang timezone-sensitive."

# Issue 3: Status Calculator Ignores Filter Date
echo "Creating Issue 3..."
"$GH" issue create \
  --title "[BUG] Kalkulasi status ketersediaan fasilitas mengabaikan parameter filter tanggal masa depan" \
  --label "bug" --label "priority: high" \
  --body "## Lokasi Kode
\`apps/api/src/services/facilityService.ts:36-39\` & \`apps/api/src/utils/statusCalculator.ts\`

## Deskripsi
Saat filter tanggal masa depan digunakan pada \`GET /api/facilities?date=YYYY-MM-DD\`, fungsi \`calculateFacilityStatus\` tetap membandingkan reservasi terhadap \`new Date()\` (waktu saat ini). Ruangan yang penuh di tanggal yang dicari tetap berstatus \`TERSEDIA\`.

## Langkah Reproduksi
1. Reservasi ruangan A untuk besok pukul 09:00-12:00.
2. Panggil \`GET /api/facilities?date=<tanggal_besok>\`.
3. Status ruangan A tetap \`TERSEDIA\`.

## Expected vs Actual
- **Expected:** Status menunjukkan keterisian sesuai tanggal filter.
- **Actual:** Selalu menampilkan status hari ini.

## Saran Perbaikan
Teruskan parameter \`referenceDate\` ke \`calculateFacilityStatus()\` yang diambil dari \`filters.date\`."

# Issue 4: No Pagination
echo "Creating Issue 4..."
"$GH" issue create \
  --title "[BUG] Endpoint GET /api/facilities dan GET /api/reservations/my belum mendukung pagination" \
  --label "bug" --label "priority: medium" \
  --body "## Lokasi Kode
\`apps/api/src/services/facilityService.ts:21\` & \`apps/api/src/services/reservationService.ts:78\`

## Deskripsi
Query \`prisma.facility.findMany()\` dan \`prisma.reservation.findMany()\` tidak membatasi jumlah data (\`take\`/\`skip\`). Dengan ratusan data, payload HTTP menjadi sangat besar dan memperlambat FlatList di mobile.

## Langkah Reproduksi
1. Isi database dengan 500+ data reservasi.
2. Buka tab Riwayat di aplikasi mobile.
3. Response time lambat, rendering tersendat.

## Expected vs Actual
- **Expected:** Data dipaginasi (10-20 per halaman) dengan infinite scroll.
- **Actual:** Seluruh record ditarik sekaligus.

## Saran Perbaikan
Tambahkan query parameter \`page\` dan \`limit\` pada controller/service backend, implementasikan \`onEndReached\` pada FlatList mobile."

# Issue 5: Capacity Integrity
echo "Creating Issue 5..."
"$GH" issue create \
  --title "[BUG] Tidak ada validasi saat pengelola mengubah kapasitas fasilitas lebih kecil dari peserta reservasi aktif" \
  --label "bug" --label "priority: medium" \
  --body "## Lokasi Kode
\`apps/api/src/services/facilityService.ts:149-152\`

## Deskripsi
Saat Pengelola mengubah kapasitas ruangan via \`PUT /api/facilities/:Id\` (misal dari 40 menjadi 10 orang), sistem tidak mengecek apakah ada reservasi berstatus \`UPCOMING\` dengan \`PartySize\` lebih besar dari kapasitas baru.

## Langkah Reproduksi
1. Mahasiswa membuat reservasi Lab Komputer dengan 30 peserta.
2. Pengelola mengubah kapasitas Lab menjadi 15 orang.
3. Reservasi 30 orang tetap aktif tanpa peringatan.

## Expected vs Actual
- **Expected:** Sistem menolak atau memberi peringatan jika kapasitas baru lebih kecil dari peserta reservasi aktif.
- **Actual:** Perubahan berhasil tanpa validasi, data integritas rusak.

## Saran Perbaikan
Tambahkan pengecekan \`MAX(PartySize)\` reservasi \`UPCOMING\` pada \`facilityService.update\` sebelum mengizinkan penurunan kapasitas."

# Issue 6: Keyboard Covers Submit Button
echo "Creating Issue 6..."
"$GH" issue create \
  --title "[BUG] Keyboard virtual menutupi tombol submit dan error message pada form reservasi Android" \
  --label "bug" --label "priority: medium" \
  --body "## Lokasi Kode
\`apps/mobile/app/create.tsx:116\` & \`apps/mobile/app/edit/[id].tsx\`

## Deskripsi
Pada HP Android fisik, saat mengisi field \"Tujuan Penggunaan\" di bawah form, keyboard menutupi tombol \"Konfirmasi Reservasi\" dan pesan error validasi.

## Langkah Reproduksi
1. Buka layar buat/edit reservasi di HP Android.
2. Tap field \"Tujuan Penggunaan\".
3. Keyboard muncul, tombol submit dan error message tertutup.

## Expected vs Actual
- **Expected:** ScrollView otomatis bergeser ke atas sehingga tombol aksi tetap terlihat.
- **Actual:** Tombol dan pesan error tertutup keyboard.

## Saran Perbaikan
Tambahkan \`KeyboardAvoidingView\` dengan \`behavior=\"height\"\` untuk Android, atau gunakan \`react-native-keyboard-aware-scroll-view\`."

# Issue 7: Background Scheduler
echo "Creating Issue 7..."
"$GH" issue create \
  --title "[ENHANCEMENT] Background cron job untuk otomatisasi transisi status UPCOMING -> ACTIVE -> COMPLETED" \
  --label "enhancement" --label "priority: high" \
  --body "## Deskripsi
Saat ini status reservasi di database tidak berubah otomatis saat waktu mulai atau selesai tercapai. Perubahan hanya terjadi saat diakhiri manual (Early End) atau dibatalkan.

## Acceptance Criteria
- Tambahkan background job menggunakan \`node-cron\` (setiap 5 menit) di backend untuk:
  - Mengubah status \`UPCOMING\` → \`ACTIVE\` jika \`now >= StartTime\` dan \`now < EndTime\`.
  - Mengubah status \`ACTIVE\` → \`COMPLETED\` jika \`now >= EndTime\`.
- Tambahkan logging untuk setiap transisi status.
- Tambahkan unit test untuk logika transisi."

# Issue 8: Amenity Filter
echo "Creating Issue 8..."
"$GH" issue create \
  --title "[ENHANCEMENT] Filter pencarian fasilitas berdasarkan kelengkapan fasilitas pendukung (Amenities)" \
  --label "enhancement" --label "priority: medium" \
  --body "## Deskripsi
Filter pencarian fasilitas saat ini hanya mendukung Gedung, Tipe Ruangan, dan Kapasitas Minimal. Mahasiswa sering membutuhkan ruangan dengan kriteria khusus seperti Proyektor, AC, atau Wi-Fi.

## Acceptance Criteria
- Tambahkan query parameter \`amenityIds\` pada endpoint \`GET /api/facilities\`.
- Tambahkan filter chip komponen di layar facilities mobile.
- Tambahkan unit test untuk filter amenity di backend."

# Issue 9: Unread Notification Badge
echo "Creating Issue 9..."
"$GH" issue create \
  --title "[ENHANCEMENT] Badge notifikasi pada ikon lonceng untuk menampilkan jumlah pengumuman belum dibaca" \
  --label "enhancement" --label "priority: medium" \
  --body "## Lokasi Kode
\`apps/mobile/app/index.tsx:210-218\`

## Deskripsi
Ikon lonceng notifikasi (🔔) di navigasi atas tidak memiliki badge counter merah. Pengguna tidak tahu ada notifikasi baru kecuali membuka layar notifikasi secara manual.

## Acceptance Criteria
- Buat endpoint \`GET /api/notifications/unread-count\` di backend.
- Pasang komponen Badge lingkaran merah di atas ikon lonceng di header mobile.
- Badge otomatis diperbarui saat layar utama dimuat.
- Tambahkan unit test untuk endpoint unread-count."

# Issue 10: Calendar Export
echo "Creating Issue 10..."
"$GH" issue create \
  --title "[ENHANCEMENT] Fitur ekspor jadwal reservasi ke kalender ponsel native (Google Calendar / iCal)" \
  --label "enhancement" --label "priority: low" \
  --body "## Deskripsi
Setelah mahasiswa berhasil mereservasi ruangan, akan membantu jika jadwal bisa langsung ditambahkan ke kalender ponsel native dengan satu klik.

## Acceptance Criteria
- Integrasikan library \`expo-calendar\` di \`apps/mobile\`.
- Tambahkan tombol \"Tambahkan ke Kalender HP\" di kartu detail reservasi berhasil.
- Buat event kalender dengan judul ruangan, lokasi gedung, dan rentang waktu."

# Issue 11: Forgot Password
echo "Creating Issue 11..."
"$GH" issue create \
  --title "[ENHANCEMENT] Fitur lupa password dan reset password berbasis token email" \
  --label "enhancement" --label "priority: medium" \
  --body "## Deskripsi
Saat ini sistem otentikasi hanya mendukung registrasi dan login. Jika mahasiswa lupa password, tidak ada mekanisme swalayan untuk mereset kata sandi.

## Acceptance Criteria
- Endpoint \`POST /api/auth/forgot-password\` untuk mengirimkan token reset ke email.
- Endpoint \`POST /api/auth/reset-password\` untuk memverifikasi token dan mengubah hash password.
- Token memiliki masa kedaluwarsa (15 menit).
- Layar \"Lupa Password\" di aplikasi mobile.
- Tambahkan unit test untuk kedua endpoint."

echo ""
echo "=== Done! All 11 issues created successfully ==="
