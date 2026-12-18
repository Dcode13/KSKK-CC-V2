# SI KSKK · Kabupaten Gorontalo Utara

Sistem Informasi Pengendalian dan Monev **Kebijakan Strategi Kecepatan dan Ketepatan (KSKK)**. Tampilan mengikuti prototipe SI KSKK, dan fungsinya mengikuti PRD SI KSKK v0.2.

Dibangun dengan Next.js 16, React 19, TypeScript, dan Supabase (Auth, PostgreSQL dengan RLS, Storage, Realtime).

## Alur utama

1. **Perangkat daerah (Operator/Kepala OPD)** mengisi tanggal realisasi, lalu mengunggah satu bukti untuk setiap sumber bukti dan mengajukan langkah.
2. **Sekretariat** memeriksa berkas di penampil dokumen. Sekretariat bisa meneruskan langkah ke Sekretaris Tim beserta usulan skor ketepatan, atau mengembalikannya ke OPD dengan catatan.
3. **Sekretaris Tim** menetapkan nilai, atau mengembalikan langkah ke Sekretariat.
4. **Koordinator dimensi** memantau, mencatat masalah, mengadakan rapat koordinasi, dan mengirim rekomendasi. Koordinator tidak menilai.
5. **Ketua Tim (Sekda)** mendisposisi rekomendasi, laporan, dan arahan Pengarah, memberi arahan, lalu menetapkan hasil evaluasi. Setelah hasil ditetapkan, periode terkunci.
6. **Pengarah (Bupati/Wakil Bupati)** memutuskan hal yang diteruskan Ketua dan mengirim arahan.

Aturan nilai:
- Kecepatan bernilai 100 bila tepat waktu, 50 bila terlambat 1–7 hari, dan 0 bila terlambat lebih dari 7 hari.
- Ketepatan bernilai 100, 50, atau 0.
- Nilai langkah adalah rata-rata kecepatan dan ketepatan.
- Langkah yang lewat batas lebih dari 7 hari tanpa laporan bernilai 0.
- Nilai OPD adalah rata-rata langkah yang sudah dinilai.
- Kategori: Sangat Baik ≥ 85, Baik ≥ 70, Cukup ≥ 55, Kurang ≥ 40, dan Sangat Kurang di bawahnya.
- Semua aturan ini dihitung di database (`v_langkah`, `rekap_nilai`), jadi angka di layar, Excel, dan PDF selalu sama.

## Menyiapkan database Supabase baru

1. Buat proyek baru di Supabase.
2. Buka **SQL Editor** dan jalankan berkas berikut secara berurutan:
   1. `supabase/migrations/20261218000001_si_kskk.sql` membuat tabel, view, fungsi alur kerja, RLS, audit, bucket Storage `berkas` (privat, maksimal 20 MB), dan publikasi Realtime.
   2. `supabase/seed.sql` mengisi data awal: 9 dimensi, daftar OPD, periode 2027, tonggak siklus APBD, dan rencana aksi Dinas Ketahanan Pangan. Langkah ini boleh dilewati bila data akan diisi dari menu Master data.

   Bila memakai Supabase CLI, jalankan `supabase link --project-ref <REF>` lalu `supabase db push`, kemudian jalankan `seed.sql` dari SQL Editor.
3. Buat akun Sekretariat pertama:
   1. Buka **Authentication → Users → Add user**, isi email dan kata sandi, lalu centang *Auto Confirm User*.
   2. Ganti email di `supabase/setup/akun_sekretariat.sql`, lalu jalankan skrip itu.
   3. Sekretariat kemudian membuat akun dan peran lain dari menu **Master data**.
4. Atur Authentication:
   - **URL Configuration:** isi *Site URL* dengan alamat aplikasi, lalu tambahkan alamat itu ke *Redirect URLs*. Ini dipakai oleh tautan "Lupa kata sandi".
   - **Sign In / Providers → Email:** matikan *Allow new users to sign up*. Akun dibuat oleh Sekretariat, bukan oleh pengguna sendiri.
5. Opsional: jalankan `supabase/setup/notifikasi_terjadwal.sql` agar peringatan batas waktu dikirim setiap pagi. Aktifkan ekstensi `pg_cron` lebih dulu. Tanpa jadwal ini, peringatan tetap dibuat saat ada pengguna yang masuk.

## Variabel lingkungan

Repositori ini tidak menyimpan berkas `.env`. Atur variabel berikut di layanan hosting. Untuk pengembangan lokal, buat sendiri `.env.local`; berkas ini sudah diabaikan git.

| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Ya | URL API proyek (`https://<REF>.supabase.co`). Jangan isi dengan connection string PostgreSQL. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Ya | Publishable key dari **Project Settings → API Keys**. Kunci lama `NEXT_PUBLIC_SUPABASE_ANON_KEY` juga diterima. |
| `SUPABASE_SECRET_KEY` | Tidak | Secret key (atau `SUPABASE_SERVICE_ROLE_KEY`) yang hanya dipakai di server. Variabel ini diperlukan untuk login dengan NIP dan untuk membuat akun baru dari Master data. Tanpa variabel ini, pengguna masuk dengan email, dan akun dibuat dari dasbor Supabase. **Jangan beri awalan `NEXT_PUBLIC_`.** |

Variabel `NEXT_PUBLIC_*` disertakan saat build, jadi lakukan build ulang setiap kali nilainya diubah. Tanpa konfigurasi, halaman login menampilkan pesan "Koneksi belum diatur".

## Menjalankan

Gunakan Node.js 24, sesuai `.nvmrc`.

```bash
npm ci
npm run dev        # http://localhost:3000
```

| Perintah | Fungsi |
| --- | --- |
| `npm run lint` | ESLint |
| `npm run typecheck` | Pemeriksaan TypeScript |
| `npm test` | Uji aturan nilai, impor Excel, dan uji SQL migrasi (RLS, alur kerja, notifikasi) pada PGlite. Tidak memerlukan Supabase. |
| `npm run build` | Build produksi |
| `npm run check` | Menjalankan semua perintah di atas |

## Struktur

```
public/sites/kskk/        logo, foto latar login, banner dashboard, pedoman teknis (PDF)
src/app/                  halaman (SPA satu rute) dan API /api/masuk (login NIP), /api/pengguna (buat akun)
src/components/           cangkang aplikasi, login, modal langkah, komponen UI
src/components/views/     menu per peran: dashboard, OPD, antrean, koordinator, sekretariat, ketua, pengarah, master, rencana
src/lib/                  aturan nilai dan konstanta (kskk.ts), baca/tulis Excel, impor Form OPD, klien Supabase
supabase/                 migrasi, data awal, skrip penyiapan
tests/                    uji unit dan uji SQL
```

## Keputusan atas pertanyaan terbuka PRD

Bagian ini mengikuti prototipe dan bisa diubah setelah ada keputusan resmi:

- Nilai OPD dirata-ratakan per langkah, bukan per dimensi.
- Langkah yang lewat batas lebih dari 7 hari tanpa laporan bernilai 0 seluruhnya.
- Kecepatan dan ketepatan berbobot sama, dan bobot antardimensi juga sama.
- Realisasi anggaran dan fisik triwulan diisi oleh Sekretariat. Datanya belum diambil dari SIPD.

Fitur Rilis 1.1 belum dibuat: notifikasi email/WhatsApp, autentikasi dua langkah, tren antarperiode, serta usulan penghargaan dan sanksi.
