# Identifikasi Risiko Keamanan 01: Penyimpanan Token JWT dan Data Sesi di Perangkat

## Risiko terpilih

Token JWT dan data sesi pengguna tersimpan tanpa enkripsi di `AsyncStorage` ketika `SecureStore` tidak tersedia atau gagal diakses.

---

## Fitur terkait

1. **Autentikasi (Login & Registrasi)**
   - `apps/mobile/app/login.tsx` (baris 49–55): mengirim kredensial ke `/auth/login` dan menyimpan sesi melalui `saveAuthSession`.
   - `apps/mobile/app/register.tsx` (baris 79–86): mendaftarkan akun ke `/auth/register` dan menyimpan sesi melalui `saveAuthSession`.
2. **Penyimpanan & Pembacaan Sesi Perangkat (`AuthStorage`)**
   - `apps/mobile/src/services/AuthStorage.ts` (baris 6–78): menulis (`saveAuthSession`), membaca (`getAuthToken`, `getAuthUser`), dan menghapus (`clearAuthSession`) token serta data user dengan *fallback* ke `AsyncStorage`.
3. **Auto-Login saat Aplikasi Dibuka**
   - `apps/mobile/app/_layout.tsx` (baris 37–54): membaca `getAuthToken()` saat startup tanpa memverifikasi validitas token ke server.
4. **Logout Pengguna**
   - `apps/mobile/app/profile.tsx` (baris 40–56): memanggil `clearAuthSession()` dan mengarahkan pengguna ke `/login`.

---

## Pemicu

### Pemicu utama
- **`SecureStore` tidak tersedia atau gagal diakses, memicu *fallback* ke `AsyncStorage` dalam bentuk *plaintext***:
  - Jika `Platform.OS === "web"` atau `SecureStore.isAvailableAsync()` mengembalikan `false` maupun melempar error, `saveAuthSession` menyimpan token JWT (`availo_auth_token`) dan profil pengguna (`availo_auth_user`) tanpa enkripsi di `AsyncStorage` (`apps/mobile/src/services/AuthStorage.ts` baris 9–29). Pada pembacaan, `getAuthToken` dan `getAuthUser` juga melakukan *fallback* membaca dari `AsyncStorage` (`apps/mobile/src/services/AuthStorage.ts` baris 31–56).

### Faktor pemberat
- **Masa berlaku token 24 jam tanpa mekanisme *revoke***: `JWT_EXPIRES_IN` bernilai default `'24h'` (`apps/api/src/utils/jwt.ts` baris 7 & 16) dan tidak ada endpoint logout/blacklist maupun refresh token di `apps/api/src/routes/authRoutes.ts` (baris 8–10), sehingga token yang bocor dari `AsyncStorage` tetap valid hingga 24 jam meskipun pengguna sudah logout.
- **Data booking dan foto lokal tidak ikut dihapus saat logout**: `clearAuthSession` (`apps/mobile/src/services/AuthStorage.ts` baris 66–78) hanya menghapus `TOKEN_KEY` dan `USER_KEY`, sementara data `@availo/bookings` (`apps/mobile/src/services/BookingStorage.ts` baris 4, 21–28) dan `@availo/reservation_photos` (`apps/mobile/src/services/ReservationPhotoStorage.ts` baris 3, 5–14) milik pengguna sebelumnya pada perangkat bersama tetap tersimpan di `AsyncStorage`.

### Catatan hasil pengecekan item lainnya
- **Logout tidak menghapus token/sesi**: **tidak ditemukan** (`clearAuthSession` di `apps/mobile/src/services/AuthStorage.ts` baris 66–78 menghapus `TOKEN_KEY` dan `USER_KEY` dari `SecureStore` dan `AsyncStorage`, serta dipanggil di `apps/mobile/app/profile.tsx` baris 50).
- **Token tercetak lewat `console.log` atau error handler**: **tidak ditemukan** (logger di `apps/mobile/src/utils/logger.ts` baris 6–38 dan `apps/api/src/utils/logger.ts` baris 3–46 menyensor key `token`, `jwt`, `authorization`, serta pola `Bearer ...`).
- **NIM tersimpan di perangkat**: **tidak ditemukan** (model `User` di `apps/mobile/src/types/Models.ts` baris 3–8 hanya memuat `Id`, `Name`, `Email`, `Role`).

---

## Data atau akses yang terpapar

1. **Token JWT (`availo_auth_token`)**
   - **Dampak:** Penyerang yang membaca token dari `AsyncStorage` dapat mengakses seluruh endpoint API terautentikasi atas nama korban selama masa berlaku 24 jam, termasuk membuat, mengubah, atau membatalkan reservasi, serta melakukan CRUD fasilitas jika akun korban memiliki peran `PENGELOLA`.
2. **Data profil sesi (`availo_auth_user`: `Id`, `Name`, `Email`, `Role`)**
   - **Dampak:** Mengungkap identitas pengguna, alamat email kampus, dan peran akses akun (`MAHASISWA` atau `PENGELOLA`) yang tersimpan secara *plaintext* di perangkat.
3. **Riwayat booking lokal & mapping foto reservasi (`@availo/bookings`, `@availo/reservation_photos`)**
   - **Dampak:** Mengungkap jadwal aktivitas pengguna sebelumnya pada perangkat bersama (nama fasilitas, tanggal, jam, tujuan reservasi, dan URI foto lokal) karena tidak ikut dibersihkan saat logout.

---

## Tingkat keparahan dan kemungkinan

- **Tingkat Keparahan: Tinggi**
  - **Alasan:** Token JWT dan data profil yang terpapar di `AsyncStorage` memungkinkan penyerang mengambil alih sesi pengguna secara penuh sesuai perannya (termasuk hak `PENGELOLA` untuk mengelola fasilitas) hingga token kedaluwarsa dalam 24 jam tanpa bisa dicabut.
- **Tingkat Kemungkinan: Sedang**
  - **Alasan:** Pada perangkat Android/iOS modern dengan `SecureStore` aktif, penyimpanan aman tetap digunakan; risiko terpicu pada skenario *fallback* seperti platform web atau perangkat yang gagal mengakses `SecureStore`.

---

## Bukti

### 1. `saveAuthSession` — *fallback* penyimpanan token dan data user ke `AsyncStorage`
Path: `apps/mobile/src/services/AuthStorage.ts` (baris 20–29)
```ts
  const secureAvailable = await isSecureStoreAvailable();

  if (secureAvailable) {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    await SecureStore.setItemAsync(USER_KEY, userJson);
  } else {
    await AsyncStorage.setItem(TOKEN_KEY, token);
    await AsyncStorage.setItem(USER_KEY, userJson);
  }
}
```

### 2. `getAuthToken` — *fallback* pembacaan token dari `AsyncStorage`
Path: `apps/mobile/src/services/AuthStorage.ts` (baris 32–41)
```ts
  const secureAvailable = await isSecureStoreAvailable();
  if (secureAvailable) {
    try {
      const token = await SecureStore.getItemAsync(TOKEN_KEY);
      if (token) return token;
    } catch {
      // fallback
    }
  }
  return await AsyncStorage.getItem(TOKEN_KEY);
```

### 3. Faktor pemberat — masa berlaku JWT 24 jam tanpa mekanisme *revoke*
Path: `apps/api/src/utils/jwt.ts` (baris 7, 15–17)
```ts
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';
```
```ts
export function generateToken(payload: TokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN as any });
}
```

---

## Risiko lain yang ditemukan (untuk tahap berikutnya)

Pada `apps/api/src/utils/jwt.ts` baris 6 ditemukan *fallback* `const JWT_SECRET = process.env.JWT_SECRET || 'default-secret';`. Apabila variabel lingkungan `JWT_SECRET` tidak dikonfigurasi saat aplikasi dijalankan, backend akan menandatangani dan memverifikasi JWT menggunakan secret statis yang lemah sehingga token dapat dipalsukan oleh pihak lain. Temuan ini dipisahkan dari risiko penyimpanan di perangkat dan dicatat untuk ditangani pada tahap berikutnya.
