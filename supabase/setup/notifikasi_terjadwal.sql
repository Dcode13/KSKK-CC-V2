-- SI KSKK · opsional: peringatan batas waktu (H-14, H-7, H-1, lewat batas) setiap hari pukul 07.00 WITA.
-- Tanpa jadwal ini, peringatan tetap dibuat saat ada pengguna yang masuk ke aplikasi.
-- Aktifkan dulu ekstensi pg_cron: Database > Extensions > pg_cron.

select cron.schedule(
  'si-kskk-notifikasi-tenggat',
  '0 23 * * *', -- 23.00 UTC = 07.00 WITA
  $$ select public.kirim_notifikasi_tenggat(); $$
);

-- Untuk menghentikan: select cron.unschedule('si-kskk-notifikasi-tenggat');
