-- SI KSKK · akun Sekretariat pertama.
-- 1. Buat akun di Supabase: Authentication > Users > Add user (isi email dan kata sandi, centang Auto Confirm).
-- 2. Ganti email di bawah, lalu jalankan skrip ini di SQL Editor.
-- Setelah itu Sekretariat mengelola akun dan peran lain dari menu Master data di aplikasi.

update public.pengguna
set nama = 'Sekretariat Tim Pengendali', jabatan = 'Bagian Administrasi Pembangunan'
where email = 'ganti@contoh.go.id';

insert into public.peran_pengguna (pengguna_id, peran)
select id, 'sekretariat' from public.pengguna where email = 'ganti@contoh.go.id'
on conflict do nothing;

-- Periksa hasil: harus ada satu baris.
select u.email, u.nama, r.peran
from public.pengguna u join public.peran_pengguna r on r.pengguna_id = u.id
where u.email = 'ganti@contoh.go.id';
