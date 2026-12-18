-- SI KSKK · skema awal sesuai PRD v0.2 bagian 8.
-- Jalankan sekali pada proyek Supabase baru (SQL Editor atau `supabase db push`), lalu jalankan supabase/seed.sql.
-- Alur nilai: OPD mengajukan -> Sekretariat memeriksa -> Sekretaris Tim menetapkan.
-- Laporan, rekomendasi, dan arahan Pengarah selalu melewati Ketua Tim (SK.104.V.2026 Diktum KELIMA).

-- =====================================================================
-- 1. Master data
-- =====================================================================

create table public.dimensi (
  no int primary key check (no between 1 and 9),
  nama text not null,
  koordinator text not null -- jabatan koordinator menurut SK Diktum KETIGA D
);

create table public.opd (
  id int generated always as identity primary key,
  kode text not null unique,
  nama text not null unique,
  singkatan text not null,
  kepala text,
  aktif boolean not null default true
);

create table public.pengguna (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null default '',
  nama text not null default '',
  nip text unique,
  no_hp text,
  jabatan text,
  opd_id int references public.opd (id),
  aktif boolean not null default true,
  dibuat timestamptz not null default now()
);

create table public.peran_pengguna (
  id bigint generated always as identity primary key,
  pengguna_id uuid not null references public.pengguna (id) on delete cascade,
  peran text not null check (peran in ('pengarah', 'ketua', 'sekretaris', 'sekretariat', 'koordinator', 'kepala_opd', 'operator')),
  dimensi int references public.dimensi (no),
  check ((peran = 'koordinator') = (dimensi is not null))
);
create unique index peran_pengguna_unik on public.peran_pengguna (pengguna_id, peran, coalesce(dimensi, 0));

create table public.periode (
  id int generated always as identity primary key,
  tahun int not null,
  nama text not null,
  mulai date not null,
  selesai date not null,
  status text not null default 'draf' check (status in ('draf', 'dibuka', 'ditutup', 'dikunci')),
  check (selesai >= mulai)
);

create table public.pengaturan (
  id boolean primary key default true check (id),
  periode_aktif int references public.periode (id),
  tanggal_acuan date, -- untuk pelatihan/simulasi; kosong berarti hari ini (WITA)
  peringkat_untuk_opd boolean not null default false
);
insert into public.pengaturan (id) values (true);

-- =====================================================================
-- 2. Rencana aksi, langkah, dan realisasi
-- =====================================================================

create table public.rencana_aksi (
  id int generated always as identity primary key,
  opd_id int not null references public.opd (id),
  periode_id int not null references public.periode (id),
  status text not null default 'draf' check (status in ('draf', 'disetujui')),
  sumber text,
  disetujui_oleh uuid references public.pengguna (id),
  disetujui_pada timestamptz,
  dibuat timestamptz not null default now(),
  unique (opd_id, periode_id)
);

create table public.langkah (
  id bigint generated always as identity primary key,
  rencana_aksi_id int not null references public.rencana_aksi (id) on delete cascade,
  dimensi int not null references public.dimensi (no),
  kegiatan text not null,
  kode text not null,
  uraian text not null,
  variabel text not null default '',
  sumber_bukti text[] not null default '{}',
  batas date not null,
  target text not null default '',
  referensi text,
  urut int not null default 0,
  tidak_berlaku boolean not null default false,
  alasan_tidak_berlaku text
);
create index langkah_rencana on public.langkah (rencana_aksi_id);
create index langkah_dimensi on public.langkah (dimensi);

create table public.realisasi (
  langkah_id bigint primary key references public.langkah (id) on delete cascade,
  tanggal date,
  tautan text,
  keterangan text,
  status text not null default 'draf' check (status in ('draf', 'diajukan', 'dikembalikan', 'diperiksa', 'terverifikasi')),
  usulan int check (usulan in (0, 50, 100)),
  catatan_periksa text,
  catatan_kembali text, -- Sekretariat ke OPD
  catatan_sekretaris text, -- Sekretaris Tim ke Sekretariat
  kecepatan int check (kecepatan in (0, 50, 100)),
  ketepatan int check (ketepatan in (0, 50, 100)),
  nilai numeric(5, 2),
  rekomendasi text,
  diajukan_pada timestamptz,
  diperiksa_pada timestamptz,
  ditetapkan_pada timestamptz,
  diubah timestamptz not null default now()
);
create index realisasi_status on public.realisasi (status);

create table public.bukti (
  id bigint generated always as identity primary key,
  langkah_id bigint not null references public.langkah (id) on delete cascade,
  slot int not null check (slot >= 0),
  nama text not null,
  path text not null unique,
  ukuran bigint not null default 0,
  pengunggah uuid default auth.uid() references public.pengguna (id),
  waktu timestamptz not null default now(),
  unique (langkah_id, slot)
);

create table public.riwayat (
  id bigint generated always as identity primary key,
  langkah_id bigint not null references public.langkah (id) on delete cascade,
  pelaku uuid references public.pengguna (id),
  peran text not null,
  aksi text not null,
  catatan text,
  waktu timestamptz not null default now()
);
create index riwayat_langkah on public.riwayat (langkah_id);

-- =====================================================================
-- 3. Kerja Tim Pengendali
-- =====================================================================

create table public.masalah (
  id bigint generated always as identity primary key,
  periode_id int not null references public.periode (id),
  dimensi int not null references public.dimensi (no),
  judul text not null,
  opd_ids int[] not null default '{}',
  penyebab text,
  tindak_lanjut text,
  penanggung_jawab text,
  tenggat date,
  lintas_sektor boolean not null default false,
  status text not null default 'Terbuka' check (status in ('Terbuka', 'Dalam penanganan', 'Selesai')),
  dibuat_oleh uuid default auth.uid() references public.pengguna (id),
  dibuat timestamptz not null default now()
);

create table public.rapat (
  id bigint generated always as identity primary key,
  periode_id int not null references public.periode (id),
  dimensi int not null references public.dimensi (no),
  masalah_id bigint references public.masalah (id) on delete set null,
  tanggal date not null,
  tempat text,
  opd_ids int[] not null default '{}',
  undangan_terkirim date,
  notulen text,
  dibuat_oleh uuid default auth.uid() references public.pengguna (id),
  dibuat timestamptz not null default now()
);

create table public.pesan (
  id bigint generated always as identity primary key,
  periode_id int references public.periode (id),
  jenis text not null check (jenis in ('rekomendasi', 'laporan', 'arahan_pengarah')),
  pengirim uuid not null references public.pengguna (id),
  pengirim_label text not null,
  dimensi int references public.dimensi (no),
  judul text not null,
  isi text not null,
  urgensi text,
  tenggat date,
  status text not null default 'baru' check (status in ('baru', 'didisposisi')),
  disposisi text,
  catatan_ketua text,
  disposisi_oleh uuid references public.pengguna (id),
  disposisi_pada timestamptz,
  keputusan text check (keputusan in ('Setujui', 'Setujui dengan catatan', 'Tolak', 'Minta kajian lanjutan')),
  catatan_keputusan text,
  pemutus uuid references public.pengguna (id),
  pemutus_label text,
  keputusan_pada timestamptz,
  dibuat timestamptz not null default now()
);

create table public.arahan (
  id bigint generated always as identity primary key,
  periode_id int references public.periode (id),
  pesan_id bigint references public.pesan (id) on delete set null,
  penerima text not null check (penerima in ('koordinator', 'sekretaris', 'sekretariat', 'opd')),
  penerima_dimensi int references public.dimensi (no),
  penerima_opd int references public.opd (id),
  isi text not null,
  tenggat date not null,
  selesai boolean not null default false,
  selesai_pada timestamptz,
  selesai_oleh uuid references public.pengguna (id),
  dibuat_oleh uuid default auth.uid() references public.pengguna (id),
  dibuat timestamptz not null default now(),
  check ((penerima = 'koordinator') = (penerima_dimensi is not null)),
  check ((penerima = 'opd') = (penerima_opd is not null))
);

create table public.draf_laporan (
  id bigint generated always as identity primary key,
  periode_id int references public.periode (id),
  jenis text not null,
  periode_label text not null,
  judul text not null,
  ringkasan text[] not null default '{}',
  analisis text,
  status text not null default 'draf' check (status in ('draf', 'dikembalikan', 'terkirim')),
  catatan_sekretaris text,
  pesan_id bigint references public.pesan (id),
  dibuat_oleh uuid default auth.uid() references public.pengguna (id),
  dibuat timestamptz not null default now()
);

create table public.lampiran (
  id bigint generated always as identity primary key,
  pemilik_jenis text not null check (pemilik_jenis in ('masalah', 'rapat', 'pesan', 'disposisi', 'keputusan', 'arahan', 'draf_laporan')),
  pemilik_id bigint not null,
  nama text not null,
  path text not null,
  ukuran bigint not null default 0,
  pengunggah uuid default auth.uid() references public.pengguna (id),
  waktu timestamptz not null default now()
);
create index lampiran_pemilik on public.lampiran (pemilik_jenis, pemilik_id);

-- =====================================================================
-- 4. Monev, keselarasan, kualitas, siklus APBD, hasil evaluasi
-- =====================================================================

create table public.monev_triwulan (
  periode_id int not null references public.periode (id),
  triwulan int not null check (triwulan between 1 and 4),
  opd_id int not null references public.opd (id),
  anggaran numeric(5, 2) check (anggaran between 0 and 100),
  fisik numeric(5, 2) check (fisik between 0 and 100),
  catatan text,
  diubah timestamptz not null default now(),
  primary key (periode_id, triwulan, opd_id)
);

create table public.keselarasan_dokumen (
  periode_id int not null references public.periode (id),
  dokumen text not null check (dokumen in ('RPJMD', 'RKPD', 'KUA', 'PPAS', 'RKA Perangkat Daerah', 'DPA')),
  ketersediaan text not null default 'Belum dicek' check (ketersediaan in ('Belum dicek', 'Tersedia', 'Belum tersedia')),
  keselarasan text not null default 'Belum dicek' check (keselarasan in ('Belum dicek', 'Selaras', 'Perlu penyesuaian')),
  catatan text,
  primary key (periode_id, dokumen)
);

create table public.kualitas_aspek (
  periode_id int not null references public.periode (id),
  opd_id int not null references public.opd (id),
  aspek text not null check (aspek in ('Tujuan', 'Sasaran', 'Indikator kinerja', 'Target', 'Lokasi', 'Kelompok sasaran', 'Pagu anggaran', 'Sumber pendanaan')),
  status text not null default 'Belum dinilai' check (status in ('Belum dinilai', 'Sesuai', 'Perlu perbaikan', 'Tidak sesuai')),
  catatan text,
  primary key (periode_id, opd_id, aspek)
);

create table public.tonggak_siklus (
  id bigint generated always as identity primary key,
  periode_id int not null references public.periode (id),
  urut int not null,
  nama text not null,
  batas date not null,
  sumber text,
  selesai date,
  unique (periode_id, urut)
);

create table public.hasil_evaluasi (
  periode_id int not null references public.periode (id),
  opd_id int not null references public.opd (id),
  nilai_dimensi jsonb not null default '{}',
  nilai numeric(5, 2),
  kategori text,
  peringkat int,
  ditetapkan_oleh uuid references public.pengguna (id),
  ditetapkan_pada timestamptz not null default now(),
  primary key (periode_id, opd_id)
);

create table public.log_audit (
  id bigint generated always as identity primary key,
  pengguna uuid,
  aksi text not null,
  entitas text not null,
  entitas_id text,
  lama jsonb,
  baru jsonb,
  ip text,
  waktu timestamptz not null default now()
);
create index log_audit_waktu on public.log_audit (waktu desc);

create table public.notifikasi (
  id bigint generated always as identity primary key,
  penerima uuid not null references public.pengguna (id) on delete cascade,
  jenis text not null,
  pesan text not null,
  tautan text,
  kunci text, -- mencegah notifikasi ganda (tenggat, antrean)
  dibaca boolean not null default false,
  dibuat timestamptz not null default now()
);
create index notifikasi_penerima on public.notifikasi (penerima, dibuat desc);
create unique index notifikasi_kunci on public.notifikasi (penerima, kunci) where kunci is not null;

-- =====================================================================
-- 5. Fungsi bantu hak akses
-- =====================================================================

create function public.punya_peran(variadic p_peran text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from peran_pengguna r join pengguna u on u.id = r.pengguna_id
    where r.pengguna_id = auth.uid() and u.aktif and r.peran = any (p_peran))
$$;

create function public.anggota_tim() returns boolean
language sql stable security definer set search_path = public as $$
  select public.punya_peran('pengarah', 'ketua', 'sekretaris', 'sekretariat', 'koordinator')
$$;

create function public.opd_saya() returns int
language sql stable security definer set search_path = public as $$
  select u.opd_id from pengguna u
  where u.id = auth.uid() and u.aktif
    and exists (select 1 from peran_pengguna r where r.pengguna_id = u.id and r.peran in ('kepala_opd', 'operator'))
$$;

create function public.koordinator_dimensi(p_dimensi int) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from peran_pengguna r join pengguna u on u.id = r.pengguna_id
    where r.pengguna_id = auth.uid() and u.aktif and r.peran = 'koordinator' and r.dimensi = p_dimensi)
$$;

create function public.tanggal_acuan() returns date
language sql stable security definer set search_path = public as $$
  select coalesce((select tanggal_acuan from pengaturan where id), (now() at time zone 'Asia/Makassar')::date)
$$;

create function public.periode_aktif() returns int
language sql stable security definer set search_path = public as $$
  select periode_aktif from pengaturan where id
$$;

create function public.periode_terkunci(p_periode int) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select status = 'dikunci' from periode where id = p_periode), false)
$$;

create function public.opd_langkah(p_langkah bigint) returns int
language sql stable security definer set search_path = public as $$
  select ra.opd_id from langkah l join rencana_aksi ra on ra.id = l.rencana_aksi_id where l.id = p_langkah
$$;

-- Langkah dapat diisi OPD pemiliknya selama periode dibuka, rencana aksi disetujui, dan belum diajukan.
create function public.langkah_bisa_diisi(p_langkah bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from langkah l
    join rencana_aksi ra on ra.id = l.rencana_aksi_id
    join periode pe on pe.id = ra.periode_id
    left join realisasi r on r.langkah_id = l.id
    where l.id = p_langkah and ra.opd_id = public.opd_saya() and ra.status = 'disetujui'
      and pe.status = 'dibuka' and not l.tidak_berlaku
      and coalesce(r.status, 'draf') in ('draf', 'dikembalikan'))
$$;

create function public.angka_segmen(p_path text, p_ke int) returns bigint
language sql immutable as $$
  select case when split_part(p_path, '/', p_ke) ~ '^[0-9]{1,18}$' then split_part(p_path, '/', p_ke)::bigint end
$$;

-- Berkas di bucket "berkas": bukti/<langkah>/<slot>-<nama>, lampiran/<pengunggah>/<acak>-<nama>.
create function public.boleh_baca_berkas(p_path text) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  if p_path like 'bukti/%' then
    return public.anggota_tim() or public.opd_langkah(public.angka_segmen(p_path, 2)) = public.opd_saya();
  elsif p_path like 'lampiran/%' then
    return public.anggota_tim() or exists (
      select 1 from lampiran la join arahan a on a.id = la.pemilik_id
      where la.path = p_path and la.pemilik_jenis = 'arahan' and a.penerima = 'opd' and a.penerima_opd = public.opd_saya());
  end if;
  return false;
end $$;

create function public.boleh_unggah_berkas(p_path text) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  if p_path like 'bukti/%' then
    return coalesce(public.langkah_bisa_diisi(public.angka_segmen(p_path, 2)), false);
  elsif p_path like 'lampiran/%' then
    return public.anggota_tim() and split_part(p_path, '/', 2) = auth.uid()::text;
  end if;
  return false;
end $$;

create function public.boleh_hapus_berkas(p_path text) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  if p_path like 'bukti/%' then
    return coalesce(public.langkah_bisa_diisi(public.angka_segmen(p_path, 2)), false);
  end if;
  return false;
end $$;

-- =====================================================================
-- 6. Aturan nilai (PRD bagian 7)
-- =====================================================================

create function public.skor_kecepatan(p_batas date, p_tanggal date) returns int
language sql immutable as $$
  select case when p_tanggal is null then null
              when p_tanggal <= p_batas then 100
              when p_tanggal - p_batas <= 7 then 50
              else 0 end
$$;

create function public.kategori_nilai(p_nilai numeric) returns text
language sql immutable as $$
  select case when p_nilai is null then null
              when p_nilai >= 85 then 'Sangat Baik'
              when p_nilai >= 70 then 'Baik'
              when p_nilai >= 55 then 'Cukup'
              when p_nilai >= 40 then 'Kurang'
              else 'Sangat Kurang' end
$$;

-- Satu baris per langkah dengan status turunan dan nilai.
-- Status: tidak_berlaku, diajukan, dikembalikan, diperiksa, terverifikasi, lewat (batas lewat, belum diajukan), belum.
-- Nilai: terverifikasi = (kecepatan + ketepatan) / 2; lewat > 7 hari tanpa realisasi = 0; lainnya belum dinilai.
create view public.v_langkah with (security_invoker = true) as
select
  l.id, l.rencana_aksi_id, ra.opd_id, o.nama as opd_nama, o.singkatan as opd_singkatan, ra.periode_id,
  ra.status as status_rencana, l.dimensi, l.kegiatan, l.kode, l.uraian, l.variabel, l.sumber_bukti, l.batas,
  l.target, l.referensi, l.urut, l.tidak_berlaku, l.alasan_tidak_berlaku,
  r.tanggal, r.tautan, r.keterangan, r.status as status_isian, r.usulan, r.catatan_periksa, r.catatan_kembali,
  r.catatan_sekretaris, r.kecepatan, r.ketepatan, r.rekomendasi, r.diubah,
  greatest(cardinality(l.sumber_bukti), 1) as n_slot,
  b.n as n_bukti,
  s.status,
  case when s.status = 'terverifikasi' then r.nilai
       when s.status = 'lewat' and r.tanggal is null and a.acuan - l.batas > 7 then 0 end as nilai,
  l.batas - a.acuan as sisa_hari,
  coalesce(r.status = 'diajukan' and b.n < greatest(cardinality(l.sumber_bukti), 1), false) as bukti_kurang,
  coalesce(r.tanggal > a.acuan, false) as tanggal_masa_depan,
  coalesce(l.batas - r.tanggal > 90, false) as terlalu_awal,
  coalesce(r.status = 'draf' and r.tanggal is not null and b.n > 0 and not l.tidak_berlaku, false) as siap_diajukan
from public.langkah l
join public.rencana_aksi ra on ra.id = l.rencana_aksi_id
join public.opd o on o.id = ra.opd_id
left join public.realisasi r on r.langkah_id = l.id
cross join lateral (select count(*)::int as n from public.bukti bk where bk.langkah_id = l.id) b
cross join (select public.tanggal_acuan() as acuan) a
cross join lateral (
  select case when l.tidak_berlaku then 'tidak_berlaku'
              when r.status in ('diajukan', 'dikembalikan', 'diperiksa', 'terverifikasi') then r.status
              when l.batas < a.acuan then 'lewat'
              else 'belum' end as status) s;

-- Rencana aksi per OPD beserta jumlah langkah.
create view public.v_rencana_aksi with (security_invoker = true) as
select ra.*, (select count(*)::int from public.langkah l where l.rencana_aksi_id = ra.id) as n_langkah,
  (select count(*)::int from public.langkah l where l.rencana_aksi_id = ra.id and l.tidak_berlaku) as n_tidak_berlaku
from public.rencana_aksi ra;

-- Rekap per OPD x dimensi (hanya rencana aksi yang disetujui). OPD hanya melihat OPD-nya, kecuali Sekretariat membuka peringkat untuk OPD.
create function public.rekap_nilai(p_periode int default null)
returns table (
  opd_id int, dimensi int, n_langkah int, n_dinilai int, jumlah numeric, nilai numeric,
  n_belum int, n_lewat int, n_diajukan int, n_dikembalikan int, n_diperiksa int, n_terverifikasi int)
language sql stable security definer set search_path = public as $$
  select v.opd_id, v.dimensi, count(*)::int, count(v.nilai)::int, coalesce(sum(v.nilai), 0), avg(v.nilai),
    (count(*) filter (where v.status = 'belum'))::int,
    (count(*) filter (where v.status = 'lewat'))::int,
    (count(*) filter (where v.status = 'diajukan'))::int,
    (count(*) filter (where v.status = 'dikembalikan'))::int,
    (count(*) filter (where v.status = 'diperiksa'))::int,
    (count(*) filter (where v.status = 'terverifikasi'))::int
  from v_langkah v
  where v.periode_id = coalesce(p_periode, public.periode_aktif())
    and v.status_rencana = 'disetujui' and v.status <> 'tidak_berlaku'
    and (public.anggota_tim()
         or (select peringkat_untuk_opd from pengaturan where id)
         or v.opd_id = public.opd_saya())
  group by v.opd_id, v.dimensi
$$;

-- =====================================================================
-- 7. Alur nilai: isi -> periksa -> tetapkan
-- =====================================================================

create function public.pastikan_tidak_terkunci(p_periode int) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if public.periode_terkunci(p_periode) then
    raise exception 'Periode sudah dikunci setelah hasil evaluasi ditetapkan.';
  end if;
end $$;

create function public.simpan_realisasi(
  p_langkah bigint, p_tanggal date, p_tautan text, p_keterangan text, p_ajukan boolean default false)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_batas date; v_slot int; v_nb int; v_kec int;
begin
  if not public.langkah_bisa_diisi(p_langkah) then
    raise exception 'Langkah ini tidak dapat diisi: periode belum dibuka, rencana aksi belum disetujui, atau langkah sudah diajukan.';
  end if;
  select l.batas, greatest(cardinality(l.sumber_bukti), 1) into v_batas, v_slot from langkah l where l.id = p_langkah;
  select count(*) into v_nb from bukti where langkah_id = p_langkah;
  if p_ajukan then
    if p_tanggal is null or v_nb = 0 then
      raise exception 'Isi tanggal realisasi dan unggah minimal satu bukti sebelum mengajukan.';
    end if;
    v_kec := public.skor_kecepatan(v_batas, p_tanggal);
  end if;
  insert into realisasi as r (langkah_id, tanggal, tautan, keterangan, status, kecepatan, diajukan_pada, diubah)
  values (p_langkah, p_tanggal, nullif(trim(p_tautan), ''), nullif(trim(p_keterangan), ''),
          case when p_ajukan then 'diajukan' else 'draf' end, v_kec, case when p_ajukan then now() end, now())
  on conflict (langkah_id) do update set
    tanggal = excluded.tanggal,
    tautan = excluded.tautan,
    keterangan = excluded.keterangan,
    status = case when p_ajukan then 'diajukan' else r.status end,
    kecepatan = case when p_ajukan then excluded.kecepatan else r.kecepatan end,
    diajukan_pada = case when p_ajukan then now() else r.diajukan_pada end,
    usulan = case when p_ajukan then null else r.usulan end,
    catatan_periksa = case when p_ajukan then null else r.catatan_periksa end,
    catatan_sekretaris = case when p_ajukan then null else r.catatan_sekretaris end,
    diubah = now();
  if p_ajukan then
    insert into riwayat (langkah_id, pelaku, peran, aksi)
    values (p_langkah, auth.uid(),
            case when public.punya_peran('kepala_opd') then 'Kepala OPD' else 'Operator OPD' end,
            format('Diajukan (%s/%s bukti)', least(v_nb, v_slot), v_slot));
  end if;
  return case when p_ajukan then 'diajukan' else 'draf' end;
end $$;

-- Kepala OPD meninjau lalu mengajukan semua isian yang sudah lengkap (F4.7).
create function public.ajukan_semua_siap() returns int
language plpgsql security definer set search_path = public as $$
declare
  v record; v_n int := 0;
begin
  if not public.punya_peran('kepala_opd') then
    raise exception 'Hanya Kepala OPD yang dapat mengajukan isian periode.';
  end if;
  for v in
    select l.id, r.tanggal, r.tautan, r.keterangan
    from langkah l join rencana_aksi ra on ra.id = l.rencana_aksi_id join realisasi r on r.langkah_id = l.id
    where ra.opd_id = public.opd_saya() and r.status = 'draf' and r.tanggal is not null
      and exists (select 1 from bukti b where b.langkah_id = l.id)
  loop
    if public.langkah_bisa_diisi(v.id) then
      perform public.simpan_realisasi(v.id, v.tanggal, v.tautan, v.keterangan, true);
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end $$;

create function public.periksa_langkah(p_langkah bigint, p_usulan int, p_catatan text, p_teruskan boolean)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_status text; v_periode int; v_catatan text := nullif(trim(p_catatan), '');
begin
  if not public.punya_peran('sekretariat') then
    raise exception 'Hanya Sekretariat yang dapat memeriksa berkas.';
  end if;
  select r.status, ra.periode_id into v_status, v_periode
  from realisasi r join langkah l on l.id = r.langkah_id join rencana_aksi ra on ra.id = l.rencana_aksi_id
  where r.langkah_id = p_langkah for update of r;
  if v_status is distinct from 'diajukan' then
    raise exception 'Langkah tidak sedang menunggu pemeriksaan.';
  end if;
  perform public.pastikan_tidak_terkunci(v_periode);
  if p_teruskan then
    if p_usulan is null or p_usulan not in (0, 50, 100) then
      raise exception 'Usulan ketepatan harus 100, 50, atau 0.';
    end if;
    update realisasi set status = 'diperiksa', usulan = p_usulan, catatan_periksa = v_catatan,
      catatan_sekretaris = null, diperiksa_pada = now(), diubah = now()
    where langkah_id = p_langkah;
    insert into riwayat (langkah_id, pelaku, peran, aksi, catatan)
    values (p_langkah, auth.uid(), 'Sekretariat', 'Diperiksa, usulan ketepatan ' || p_usulan, v_catatan);
    return 'diperiksa';
  end if;
  if v_catatan is null then
    raise exception 'Tulis catatan untuk OPD sebelum mengembalikan.';
  end if;
  update realisasi set status = 'dikembalikan', catatan_kembali = v_catatan, diubah = now() where langkah_id = p_langkah;
  insert into riwayat (langkah_id, pelaku, peran, aksi, catatan)
  values (p_langkah, auth.uid(), 'Sekretariat', 'Dikembalikan ke OPD', v_catatan);
  return 'dikembalikan';
end $$;

create function public.tetapkan_langkah(p_langkah bigint, p_ketepatan int, p_catatan text, p_tetapkan boolean)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_status text; v_periode int; v_kec int; v_catatan text := nullif(trim(p_catatan), '');
begin
  if not public.punya_peran('sekretaris') then
    raise exception 'Hanya Sekretaris Tim yang dapat menetapkan nilai.';
  end if;
  select r.status, r.kecepatan, ra.periode_id into v_status, v_kec, v_periode
  from realisasi r join langkah l on l.id = r.langkah_id join rencana_aksi ra on ra.id = l.rencana_aksi_id
  where r.langkah_id = p_langkah for update of r;
  if v_status is distinct from 'diperiksa' then
    raise exception 'Langkah tidak sedang menunggu penetapan.';
  end if;
  perform public.pastikan_tidak_terkunci(v_periode);
  if p_tetapkan then
    if p_ketepatan is null or p_ketepatan not in (0, 50, 100) then
      raise exception 'Nilai ketepatan harus 100, 50, atau 0.';
    end if;
    update realisasi set status = 'terverifikasi', ketepatan = p_ketepatan, nilai = (v_kec + p_ketepatan) / 2.0,
      ditetapkan_pada = now(), diubah = now()
    where langkah_id = p_langkah;
    insert into riwayat (langkah_id, pelaku, peran, aksi, catatan)
    values (p_langkah, auth.uid(), 'Sekretaris Tim', 'Nilai ditetapkan, ketepatan ' || p_ketepatan, v_catatan);
    return 'terverifikasi';
  end if;
  if v_catatan is null then
    raise exception 'Tulis catatan untuk Sekretariat sebelum mengembalikan.';
  end if;
  update realisasi set status = 'diajukan', catatan_sekretaris = v_catatan, diubah = now() where langkah_id = p_langkah;
  insert into riwayat (langkah_id, pelaku, peran, aksi, catatan)
  values (p_langkah, auth.uid(), 'Sekretaris Tim', 'Dikembalikan ke Sekretariat', v_catatan);
  return 'diajukan';
end $$;

create function public.rekomendasi_langkah(p_langkah bigint, p_teks text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_dimensi int; v_periode int;
begin
  select l.dimensi, ra.periode_id into v_dimensi, v_periode
  from langkah l join rencana_aksi ra on ra.id = l.rencana_aksi_id where l.id = p_langkah;
  if v_dimensi is null or not public.koordinator_dimensi(v_dimensi) then
    raise exception 'Hanya koordinator dimensi ini yang dapat memberi rekomendasi.';
  end if;
  perform public.pastikan_tidak_terkunci(v_periode);
  insert into realisasi (langkah_id, rekomendasi) values (p_langkah, nullif(trim(p_teks), ''))
  on conflict (langkah_id) do update set rekomendasi = excluded.rekomendasi, diubah = now();
  insert into riwayat (langkah_id, pelaku, peran, aksi, catatan)
  values (p_langkah, auth.uid(), 'Koordinator dimensi', 'Rekomendasi dicatat', nullif(trim(p_teks), ''));
end $$;

-- Langkah Tidak Berlaku dikeluarkan dari perhitungan (PRD bagian 7, kasus khusus).
create function public.atur_tidak_berlaku(p_langkah bigint, p_tidak_berlaku boolean, p_alasan text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_periode int;
begin
  if not public.punya_peran('sekretariat') then
    raise exception 'Hanya Sekretariat yang dapat menyatakan langkah Tidak Berlaku.';
  end if;
  if p_tidak_berlaku and coalesce(trim(p_alasan), '') = '' then
    raise exception 'Tulis alasan langkah Tidak Berlaku.';
  end if;
  select ra.periode_id into v_periode from langkah l join rencana_aksi ra on ra.id = l.rencana_aksi_id where l.id = p_langkah;
  perform public.pastikan_tidak_terkunci(v_periode);
  update langkah set tidak_berlaku = p_tidak_berlaku,
    alasan_tidak_berlaku = case when p_tidak_berlaku then trim(p_alasan) end
  where id = p_langkah;
  insert into riwayat (langkah_id, pelaku, peran, aksi, catatan)
  values (p_langkah, auth.uid(), 'Sekretariat',
          case when p_tidak_berlaku then 'Dinyatakan Tidak Berlaku' else 'Diberlakukan kembali' end,
          nullif(trim(p_alasan), ''));
end $$;

-- Sekretariat menyetujui rencana aksi hasil impor. Setelah disetujui, langkah terkunci dan dapat diisi OPD.
-- (Kebijakan RLS "ubah" hanya mengizinkan perubahan selama draf, jadi persetujuan lewat fungsi ini.)
create function public.setujui_rencana_aksi(p_rencana int)
returns void language plpgsql security definer set search_path = public as $$
declare
  v rencana_aksi;
begin
  if not public.punya_peran('sekretariat') then
    raise exception 'Hanya Sekretariat yang dapat menyetujui rencana aksi.';
  end if;
  select * into v from rencana_aksi where id = p_rencana for update;
  if v.id is null or v.status <> 'draf' then
    raise exception 'Rencana aksi tidak berstatus draf.';
  end if;
  perform public.pastikan_tidak_terkunci(v.periode_id);
  if not exists (select 1 from langkah where rencana_aksi_id = p_rencana) then
    raise exception 'Rencana aksi belum memiliki langkah.';
  end if;
  update rencana_aksi set status = 'disetujui', disetujui_oleh = auth.uid(), disetujui_pada = now() where id = p_rencana;
end $$;

-- =====================================================================
-- 8. Pesan ke Ketua, disposisi, keputusan Pengarah, arahan, laporan
-- =====================================================================

create function public.kirim_pesan(
  p_jenis text, p_judul text, p_isi text, p_dimensi int default null, p_urgensi text default null, p_tenggat date default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  v_label text; v_nama text; v_jabatan text; v_id bigint;
begin
  select nama, jabatan into v_nama, v_jabatan from pengguna where id = auth.uid();
  if p_jenis = 'rekomendasi' then
    if p_dimensi is null or not public.koordinator_dimensi(p_dimensi) then
      raise exception 'Hanya koordinator dimensi ini yang dapat mengirim rekomendasi.';
    end if;
    select 'Koordinator Dimensi ' || no || ' · ' || koordinator into v_label from dimensi where no = p_dimensi;
  elsif p_jenis = 'laporan' then
    if not public.punya_peran('sekretaris') then
      raise exception 'Hanya Sekretaris Tim yang dapat mengirim laporan kepada Ketua Tim.';
    end if;
    v_label := 'Sekretaris Tim · ' || coalesce(nullif(v_jabatan, ''), nullif(v_nama, ''), 'Sekretaris');
  elsif p_jenis = 'arahan_pengarah' then
    if not public.punya_peran('pengarah') then
      raise exception 'Hanya Pengarah yang dapat mengirim arahan Pengarah.';
    end if;
    v_label := coalesce(nullif(v_jabatan, ''), 'Pengarah');
  else
    raise exception 'Jenis pesan tidak dikenal.';
  end if;
  if coalesce(trim(p_judul), '') = '' or coalesce(trim(p_isi), '') = '' then
    raise exception 'Judul dan isi wajib diisi.';
  end if;
  insert into pesan (periode_id, jenis, pengirim, pengirim_label, dimensi, judul, isi, urgensi, tenggat)
  values (public.periode_aktif(), p_jenis, auth.uid(), v_label,
          case when p_jenis = 'rekomendasi' then p_dimensi end, trim(p_judul), trim(p_isi), nullif(p_urgensi, ''), p_tenggat)
  returning id into v_id;
  return v_id;
end $$;

create function public.disposisi_pesan(p_pesan bigint, p_disposisi text, p_catatan text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v pesan;
begin
  if not public.punya_peran('ketua') then
    raise exception 'Hanya Ketua Tim yang dapat mendisposisi.';
  end if;
  select * into v from pesan where id = p_pesan for update;
  if v.id is null or v.status <> 'baru' then
    raise exception 'Pesan sudah didisposisi.';
  end if;
  if (v.jenis = 'arahan_pengarah' and p_disposisi not in (
        'Turunkan sebagai arahan Ketua', 'Bahas dalam rapat Tim Pengendali / TAPD', 'Arsipkan, cukup sebagai informasi'))
     or (v.jenis <> 'arahan_pengarah' and p_disposisi not in (
        'Tindak lanjuti oleh koordinator dimensi', 'Bahas dalam rapat Tim Pengendali / TAPD',
        'Teruskan kepada Bupati', 'Arsipkan, cukup sebagai informasi')) then
    raise exception 'Pilihan disposisi tidak valid.';
  end if;
  update pesan set status = 'didisposisi', disposisi = p_disposisi, catatan_ketua = nullif(trim(p_catatan), ''),
    disposisi_oleh = auth.uid(), disposisi_pada = now()
  where id = p_pesan;
end $$;

create function public.putuskan_pesan(p_pesan bigint, p_keputusan text, p_catatan text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v pesan; v_label text;
begin
  if not public.punya_peran('pengarah') then
    raise exception 'Hanya Pengarah yang dapat memutuskan.';
  end if;
  select * into v from pesan where id = p_pesan for update;
  if v.id is null or v.disposisi is distinct from 'Teruskan kepada Bupati' or v.keputusan is not null then
    raise exception 'Hal ini tidak sedang menunggu keputusan Pengarah.';
  end if;
  if p_keputusan not in ('Setujui', 'Setujui dengan catatan', 'Tolak', 'Minta kajian lanjutan') then
    raise exception 'Pilihan keputusan tidak valid.';
  end if;
  select coalesce(nullif(jabatan, ''), nullif(nama, ''), 'Pengarah') into v_label from pengguna where id = auth.uid();
  update pesan set keputusan = p_keputusan, catatan_keputusan = nullif(trim(p_catatan), ''), pemutus = auth.uid(),
    pemutus_label = v_label, keputusan_pada = now()
  where id = p_pesan;
end $$;

create function public.tandai_arahan(p_arahan bigint, p_selesai boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  v arahan;
begin
  select * into v from arahan where id = p_arahan for update;
  if v.id is null then
    raise exception 'Arahan tidak ditemukan.';
  end if;
  if not (public.punya_peran('ketua')
          or (v.penerima = 'koordinator' and public.koordinator_dimensi(v.penerima_dimensi))
          or (v.penerima = 'sekretaris' and public.punya_peran('sekretaris'))
          or (v.penerima = 'sekretariat' and public.punya_peran('sekretariat'))
          or (v.penerima = 'opd' and v.penerima_opd = public.opd_saya() and public.punya_peran('kepala_opd'))) then
    raise exception 'Anda bukan penerima arahan ini.';
  end if;
  update arahan set selesai = p_selesai,
    selesai_pada = case when p_selesai then now() end,
    selesai_oleh = case when p_selesai then auth.uid() end
  where id = p_arahan;
end $$;

-- Sekretaris Tim mengirim draf Sekretariat kepada Ketua Tim (F8.5). Lampiran draf ikut terkirim.
create function public.kirim_draf_laporan(p_draf bigint, p_judul text, p_analisis text)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  v draf_laporan; v_pesan bigint; v_isi text;
begin
  if not public.punya_peran('sekretaris') then
    raise exception 'Hanya Sekretaris Tim yang dapat mengirim laporan.';
  end if;
  select * into v from draf_laporan where id = p_draf for update;
  if v.id is null or v.status <> 'draf' then
    raise exception 'Draf tidak sedang menunggu pemeriksaan.';
  end if;
  v_isi := array_to_string(v.ringkasan, ' ')
           || case when coalesce(trim(p_analisis), '') <> '' then ' Rekomendasi: ' || trim(p_analisis) else '' end;
  v_pesan := public.kirim_pesan('laporan', v.jenis || ': ' || coalesce(nullif(trim(p_judul), ''), v.judul),
                                coalesce(nullif(v_isi, ''), v.jenis));
  insert into lampiran (pemilik_jenis, pemilik_id, nama, path, ukuran, pengunggah)
  select 'pesan', v_pesan, nama, path, ukuran, pengunggah from lampiran
  where pemilik_jenis = 'draf_laporan' and pemilik_id = p_draf;
  update draf_laporan set status = 'terkirim', judul = coalesce(nullif(trim(p_judul), ''), judul),
    analisis = nullif(trim(p_analisis), ''), pesan_id = v_pesan
  where id = p_draf;
  return v_pesan;
end $$;

create function public.kembalikan_draf_laporan(p_draf bigint, p_catatan text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.punya_peran('sekretaris') then
    raise exception 'Hanya Sekretaris Tim yang dapat mengembalikan draf.';
  end if;
  if coalesce(trim(p_catatan), '') = '' then
    raise exception 'Tulis catatan untuk Sekretariat sebelum mengembalikan.';
  end if;
  update draf_laporan set status = 'dikembalikan', catatan_sekretaris = trim(p_catatan)
  where id = p_draf and status = 'draf';
  if not found then
    raise exception 'Draf tidak sedang menunggu pemeriksaan.';
  end if;
end $$;

-- Ketua menetapkan hasil evaluasi periode; nilai periode dikunci (F9.7).
create function public.tetapkan_evaluasi(p_periode int)
returns int language plpgsql security definer set search_path = public as $$
declare
  v_n int;
begin
  if not public.punya_peran('ketua') then
    raise exception 'Hanya Ketua Tim yang dapat menetapkan hasil evaluasi.';
  end if;
  perform public.pastikan_tidak_terkunci(p_periode);
  delete from hasil_evaluasi where periode_id = p_periode;
  insert into hasil_evaluasi (periode_id, opd_id, nilai_dimensi, nilai, kategori, peringkat, ditetapkan_oleh)
  select p_periode, x.opd_id, x.nd, x.n, public.kategori_nilai(x.n),
    case when x.n is not null then rank() over (order by x.n desc nulls last) end, auth.uid()
  from (
    select o.id as opd_id,
      coalesce((select jsonb_object_agg(d.dimensi, round(d.n, 2)) from (
         select v.dimensi, avg(v.nilai) as n from v_langkah v
         where v.opd_id = o.id and v.periode_id = p_periode and v.status_rencana = 'disetujui' and v.nilai is not null
         group by v.dimensi) d), '{}') as nd,
      (select round(avg(v.nilai), 2) from v_langkah v
       where v.opd_id = o.id and v.periode_id = p_periode and v.status_rencana = 'disetujui' and v.nilai is not null) as n
    from opd o where o.aktif) x;
  get diagnostics v_n = row_count;
  update periode set status = 'dikunci' where id = p_periode;
  return v_n;
end $$;

-- =====================================================================
-- 9. Notifikasi dalam aplikasi (M13)
-- =====================================================================

create function public.kirim_notif(p_penerima uuid[], p_jenis text, p_pesan text, p_tautan text, p_kunci text default null)
returns void language sql security definer set search_path = public as $$
  insert into notifikasi (penerima, jenis, pesan, tautan, kunci)
  select distinct x, p_jenis, left(p_pesan, 500), p_tautan, p_kunci
  from unnest(coalesce(p_penerima, '{}')) as x where x is not null
  on conflict do nothing
$$;

create function public.pengguna_peran(p_peran text, p_dimensi int default null) returns uuid[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct u.id), '{}') from pengguna u join peran_pengguna r on r.pengguna_id = u.id
  where u.aktif and r.peran = p_peran and (p_dimensi is null or r.dimensi = p_dimensi)
$$;

create function public.pengguna_opd(p_opd int) returns uuid[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct u.id), '{}') from pengguna u join peran_pengguna r on r.pengguna_id = u.id
  where u.aktif and u.opd_id = p_opd and r.peran in ('kepala_opd', 'operator')
$$;

create function public.tautan_pesan(p_jenis text) returns text
language sql immutable as $$
  select case p_jenis when 'rekomendasi' then 'rekom' when 'laporan' then 'lapor' else 'arahan' end
$$;

create function public.notif_realisasi() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v record;
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then
    return new;
  end if;
  select l.kode, l.uraian, ra.opd_id, o.singkatan into v
  from langkah l join rencana_aksi ra on ra.id = l.rencana_aksi_id join opd o on o.id = ra.opd_id
  where l.id = new.langkah_id;
  if new.status = 'diajukan' and tg_op = 'UPDATE' and old.status = 'diperiksa' then
    perform public.kirim_notif(public.pengguna_peran('sekretariat'), 'pengembalian',
      format('Sekretaris Tim mengembalikan langkah %s (%s) untuk diperiksa ulang: %s', v.kode, v.singkatan, new.catatan_sekretaris), 'verif');
  elsif new.status = 'diajukan' then
    perform public.kirim_notif(public.pengguna_peran('sekretariat'), 'antrean',
      'Ada langkah baru yang menunggu pemeriksaan berkas.', 'verif', 'antre:verif');
  elsif new.status = 'dikembalikan' then
    perform public.kirim_notif(public.pengguna_opd(v.opd_id), 'pengembalian',
      format('Langkah %s %s dikembalikan Sekretariat: %s', v.kode, v.uraian, new.catatan_kembali), 'isi');
  elsif new.status = 'diperiksa' then
    perform public.kirim_notif(public.pengguna_peran('sekretaris'), 'antrean',
      'Ada langkah yang menunggu penetapan nilai.', 'tetap', 'antre:tetap');
  elsif new.status = 'terverifikasi' then
    perform public.kirim_notif(public.pengguna_opd(v.opd_id), 'penetapan',
      format('Nilai langkah %s %s ditetapkan: %s.', v.kode, v.uraian, round(new.nilai)), 'isi');
  end if;
  return new;
end $$;
create trigger notif_realisasi after insert or update of status on public.realisasi
  for each row execute function public.notif_realisasi();

create function public.notif_pesan() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.kirim_notif(public.pengguna_peran('ketua'), 'pesan', 'Masuk ke kotak masuk: ' || new.judul, 'masuk');
    return new;
  end if;
  if old.status = 'baru' and new.status = 'didisposisi' then
    if new.disposisi = 'Teruskan kepada Bupati' then
      perform public.kirim_notif(public.pengguna_peran('pengarah'), 'disposisi',
        'Diteruskan Ketua Tim untuk keputusan: ' || new.judul, 'dash');
    end if;
    perform public.kirim_notif(array[new.pengirim], 'disposisi',
      format('Ketua Tim mendisposisi "%s": %s', new.judul, new.disposisi), public.tautan_pesan(new.jenis));
  end if;
  if old.keputusan is null and new.keputusan is not null then
    perform public.kirim_notif(public.pengguna_peran('ketua'), 'keputusan',
      format('Keputusan %s atas "%s": %s', new.pemutus_label, new.judul, new.keputusan), 'masuk');
    perform public.kirim_notif(array[new.pengirim], 'keputusan',
      format('Keputusan %s atas "%s": %s', new.pemutus_label, new.judul, new.keputusan), public.tautan_pesan(new.jenis));
  end if;
  return new;
end $$;
create trigger notif_pesan after insert or update on public.pesan
  for each row execute function public.notif_pesan();

create function public.notif_arahan() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_ke uuid[]; v_tautan text;
begin
  if tg_op = 'INSERT' then
    if new.penerima = 'koordinator' then
      v_ke := public.pengguna_peran('koordinator', new.penerima_dimensi); v_tautan := 'antre';
    elsif new.penerima = 'sekretaris' then
      v_ke := public.pengguna_peran('sekretaris'); v_tautan := 'tetap';
    elsif new.penerima = 'sekretariat' then
      v_ke := public.pengguna_peran('sekretariat'); v_tautan := 'verif';
    else
      v_ke := public.pengguna_opd(new.penerima_opd); v_tautan := 'isi';
    end if;
    perform public.kirim_notif(v_ke, 'arahan',
      format('Arahan baru Ketua Tim (tenggat %s): %s', to_char(new.tenggat, 'DD-MM-YYYY'), left(new.isi, 160)), v_tautan);
  elsif new.selesai and not old.selesai then
    perform public.kirim_notif(public.pengguna_peran('ketua'), 'arahan',
      'Arahan ditandai selesai: ' || left(new.isi, 160), 'masuk');
  end if;
  return new;
end $$;
create trigger notif_arahan after insert or update of selesai on public.arahan
  for each row execute function public.notif_arahan();

create function public.notif_rapat() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_ke uuid[] := '{}'; v_opd int;
begin
  if tg_op = 'INSERT' then
    perform public.kirim_notif(public.pengguna_peran('sekretariat'), 'rapat',
      format('Rapat koordinasi Dimensi %s dijadwalkan %s. Kirim undangan.', new.dimensi, to_char(new.tanggal, 'DD-MM-YYYY')), 'rapat');
  elsif old.undangan_terkirim is null and new.undangan_terkirim is not null then
    foreach v_opd in array new.opd_ids loop
      v_ke := v_ke || public.pengguna_opd(v_opd);
    end loop;
    perform public.kirim_notif(v_ke, 'rapat',
      format('Undangan rapat koordinasi Dimensi %s pada %s%s.', new.dimensi, to_char(new.tanggal, 'DD-MM-YYYY'),
             coalesce(' di ' || nullif(new.tempat, ''), '')), null);
    perform public.kirim_notif(public.pengguna_peran('koordinator', new.dimensi), 'rapat',
      format('Undangan rapat %s sudah dikirim Sekretariat.', to_char(new.tanggal, 'DD-MM-YYYY')), 'koordinasi');
  end if;
  return new;
end $$;
create trigger notif_rapat after insert or update of undangan_terkirim on public.rapat
  for each row execute function public.notif_rapat();

create function public.notif_draf() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.kirim_notif(public.pengguna_peran('sekretaris'), 'laporan', 'Draf laporan dari Sekretariat: ' || new.judul, 'lapor');
  elsif new.status = 'dikembalikan' and old.status <> 'dikembalikan' then
    perform public.kirim_notif(array[new.dibuat_oleh], 'laporan',
      format('Draf "%s" dikembalikan Sekretaris Tim: %s', new.judul, new.catatan_sekretaris), 'lapor');
  end if;
  return new;
end $$;
create trigger notif_draf after insert or update of status on public.draf_laporan
  for each row execute function public.notif_draf();

-- Notifikasi antrean dapat muncul lagi setelah dibaca; notifikasi tenggat tidak dikirim ulang.
create function public.notifikasi_dibaca() returns trigger
language plpgsql as $$
begin
  if new.dibaca and new.kunci like 'antre:%' then
    new.kunci := null;
  end if;
  return new;
end $$;
create trigger notifikasi_dibaca before update on public.notifikasi
  for each row execute function public.notifikasi_dibaca();

-- Peringatan batas waktu H-14, H-7, H-1 dan lewat batas. Dipanggil saat login dan (opsional) oleh pg_cron harian.
create function public.kirim_notifikasi_tenggat() returns int
language plpgsql security definer set search_path = public as $$
declare
  v_n int;
begin
  insert into notifikasi (penerima, jenis, pesan, tautan, kunci)
  select u.id,
    case when v.sisa_hari < 0 then 'terlambat' else 'tenggat' end,
    case when v.sisa_hari < 0 then format('Langkah %s %s lewat batas waktu %s dan belum diajukan.', v.kode, v.uraian, to_char(v.batas, 'DD-MM-YYYY'))
         when v.sisa_hari = 0 then format('Batas waktu langkah %s %s adalah hari ini.', v.kode, v.uraian)
         else format('Batas waktu langkah %s %s tinggal %s hari (%s).', v.kode, v.uraian, v.sisa_hari, to_char(v.batas, 'DD-MM-YYYY')) end,
    'isi',
    case when v.sisa_hari < 0 then 'lewat:' when v.sisa_hari <= 1 then 'h1:' when v.sisa_hari <= 7 then 'h7:' else 'h14:' end || v.id
  from v_langkah v
  join pengguna u on u.opd_id = v.opd_id and u.aktif
  where v.periode_id = public.periode_aktif() and v.status_rencana = 'disetujui'
    and v.status in ('belum', 'lewat') and v.sisa_hari between -30 and 14
    and exists (select 1 from peran_pengguna r where r.pengguna_id = u.id and r.peran in ('kepala_opd', 'operator'))
  on conflict do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- =====================================================================
-- 10. Pengguna baru, penjaga perubahan, log audit (F14.4)
-- =====================================================================

create function public.pengguna_baru() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.pengguna (id, email, nama)
  values (new.id, coalesce(new.email, ''),
          coalesce(nullif(new.raw_user_meta_data ->> 'nama', ''), split_part(coalesce(new.email, ''), '@', 1)))
  on conflict (id) do update set email = excluded.email;
  return new;
end $$;
create trigger pengguna_baru after insert or update of email on auth.users
  for each row execute function public.pengguna_baru();

insert into public.pengguna (id, email, nama)
select id, coalesce(email, ''), split_part(coalesce(email, ''), '@', 1) from auth.users
on conflict (id) do nothing;

create function public.jaga_periode() returns trigger
language plpgsql as $$
begin
  if old.status = 'dikunci' then
    raise exception 'Periode yang sudah dikunci tidak dapat diubah.';
  end if;
  return coalesce(new, old);
end $$;
create trigger jaga_periode before update or delete on public.periode
  for each row execute function public.jaga_periode();

-- Sekretaris Tim hanya mengisi catatan monev; angka realisasi diisi Sekretariat.
create function public.jaga_monev() returns trigger
language plpgsql as $$
begin
  if auth.uid() is not null and not public.punya_peran('sekretariat')
     and (new.anggaran is distinct from old.anggaran or new.fisik is distinct from old.fisik) then
    raise exception 'Realisasi anggaran dan fisik diisi Sekretariat.';
  end if;
  return new;
end $$;
create trigger jaga_monev before update on public.monev_triwulan
  for each row execute function public.jaga_monev();

create function public.catat_audit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_lama jsonb; v_baru jsonb; v_baris jsonb; v_ip text;
begin
  if tg_op <> 'INSERT' then v_lama := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then v_baru := to_jsonb(new); end if;
  v_baris := coalesce(v_baru, v_lama);
  begin
    v_ip := trim(split_part(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ',', 1));
  exception when others then
    v_ip := null;
  end;
  insert into log_audit (pengguna, aksi, entitas, entitas_id, lama, baru, ip)
  values (auth.uid(), tg_op, tg_table_name,
          coalesce(v_baris ->> 'id', v_baris ->> 'langkah_id',
                   concat_ws(':', v_baris ->> 'periode_id', v_baris ->> 'triwulan', v_baris ->> 'opd_id',
                             v_baris ->> 'dokumen', v_baris ->> 'aspek', v_baris ->> 'no')),
          v_lama, v_baru, nullif(v_ip, ''));
  return coalesce(new, old);
end $$;

do $$
declare
  t text;
begin
  foreach t in array array['dimensi', 'opd', 'pengguna', 'peran_pengguna', 'periode', 'pengaturan', 'rencana_aksi',
    'langkah', 'realisasi', 'bukti', 'masalah', 'rapat', 'pesan', 'arahan', 'draf_laporan', 'lampiran',
    'monev_triwulan', 'keselarasan_dokumen', 'kualitas_aspek', 'tonggak_siklus', 'hasil_evaluasi'] loop
    execute format('create trigger audit after insert or update or delete on public.%I for each row execute function public.catat_audit()', t);
  end loop;
end $$;

-- =====================================================================
-- 11. Row Level Security
-- =====================================================================

alter table public.dimensi enable row level security;
alter table public.opd enable row level security;
alter table public.pengguna enable row level security;
alter table public.peran_pengguna enable row level security;
alter table public.periode enable row level security;
alter table public.pengaturan enable row level security;
alter table public.rencana_aksi enable row level security;
alter table public.langkah enable row level security;
alter table public.realisasi enable row level security;
alter table public.bukti enable row level security;
alter table public.riwayat enable row level security;
alter table public.masalah enable row level security;
alter table public.rapat enable row level security;
alter table public.pesan enable row level security;
alter table public.arahan enable row level security;
alter table public.draf_laporan enable row level security;
alter table public.lampiran enable row level security;
alter table public.monev_triwulan enable row level security;
alter table public.keselarasan_dokumen enable row level security;
alter table public.kualitas_aspek enable row level security;
alter table public.tonggak_siklus enable row level security;
alter table public.hasil_evaluasi enable row level security;
alter table public.log_audit enable row level security;
alter table public.notifikasi enable row level security;

-- Referensi: semua pengguna masuk dapat membaca; Sekretariat mengelola.
create policy baca on public.dimensi for select to authenticated using (true);
create policy ubah on public.dimensi for update to authenticated using ((select public.punya_peran('sekretariat')));
create policy baca on public.opd for select to authenticated using (true);
create policy tambah on public.opd for insert to authenticated with check ((select public.punya_peran('sekretariat')));
create policy ubah on public.opd for update to authenticated using ((select public.punya_peran('sekretariat')));
create policy baca on public.periode for select to authenticated using (true);
create policy tambah on public.periode for insert to authenticated with check ((select public.punya_peran('sekretariat')));
create policy ubah on public.periode for update to authenticated using ((select public.punya_peran('sekretariat')));
create policy baca on public.pengaturan for select to authenticated using (true);
create policy ubah on public.pengaturan for update to authenticated using ((select public.punya_peran('sekretariat')));

create policy baca on public.pengguna for select to authenticated
  using (id = auth.uid() or (select public.anggota_tim()));
create policy ubah on public.pengguna for update to authenticated using ((select public.punya_peran('sekretariat')));
create policy baca on public.peran_pengguna for select to authenticated
  using (pengguna_id = auth.uid() or (select public.anggota_tim()));
create policy tambah on public.peran_pengguna for insert to authenticated with check ((select public.punya_peran('sekretariat')));
create policy hapus on public.peran_pengguna for delete to authenticated using ((select public.punya_peran('sekretariat')));

-- Rencana aksi: OPD hanya melihat miliknya. Setelah disetujui, rencana aksi terkunci.
create policy baca on public.rencana_aksi for select to authenticated
  using ((select public.anggota_tim()) or opd_id = (select public.opd_saya()));
create policy tambah on public.rencana_aksi for insert to authenticated
  with check ((select public.punya_peran('sekretariat')) and status = 'draf');
create policy ubah on public.rencana_aksi for update to authenticated
  using ((select public.punya_peran('sekretariat')) and status = 'draf');
create policy hapus on public.rencana_aksi for delete to authenticated
  using ((select public.punya_peran('sekretariat')) and status = 'draf');

create policy baca on public.langkah for select to authenticated
  using ((select public.anggota_tim()) or exists (
    select 1 from public.rencana_aksi ra where ra.id = rencana_aksi_id and ra.opd_id = (select public.opd_saya())));
create policy tambah on public.langkah for insert to authenticated
  with check ((select public.punya_peran('sekretariat')) and exists (
    select 1 from public.rencana_aksi ra where ra.id = rencana_aksi_id and ra.status = 'draf'));
create policy ubah on public.langkah for update to authenticated
  using ((select public.punya_peran('sekretariat')) and exists (
    select 1 from public.rencana_aksi ra where ra.id = rencana_aksi_id and ra.status = 'draf'));
create policy hapus on public.langkah for delete to authenticated
  using ((select public.punya_peran('sekretariat')) and exists (
    select 1 from public.rencana_aksi ra where ra.id = rencana_aksi_id and ra.status = 'draf'));

-- Realisasi dan riwayat hanya ditulis lewat fungsi alur di atas.
create policy baca on public.realisasi for select to authenticated
  using ((select public.anggota_tim()) or public.opd_langkah(langkah_id) = (select public.opd_saya()));
create policy baca on public.riwayat for select to authenticated
  using ((select public.anggota_tim()) or public.opd_langkah(langkah_id) = (select public.opd_saya()));
create policy baca on public.bukti for select to authenticated
  using ((select public.anggota_tim()) or public.opd_langkah(langkah_id) = (select public.opd_saya()));
create policy tambah on public.bukti for insert to authenticated
  with check (pengunggah = auth.uid() and public.langkah_bisa_diisi(langkah_id)
    and path like 'bukti/' || langkah_id || '/%'
    and slot < (select greatest(cardinality(l.sumber_bukti), 1) from public.langkah l where l.id = langkah_id));
create policy hapus on public.bukti for delete to authenticated using (public.langkah_bisa_diisi(langkah_id));

-- Kerja tim: hanya anggota Tim Pengendali.
create policy baca on public.masalah for select to authenticated using ((select public.anggota_tim()));
create policy tambah on public.masalah for insert to authenticated
  with check (public.koordinator_dimensi(dimensi) and not public.periode_terkunci(periode_id));
create policy ubah on public.masalah for update to authenticated
  using (public.koordinator_dimensi(dimensi) and not public.periode_terkunci(periode_id));

create policy baca on public.rapat for select to authenticated using ((select public.anggota_tim()));
create policy tambah on public.rapat for insert to authenticated
  with check (public.koordinator_dimensi(dimensi) and not public.periode_terkunci(periode_id));
create policy ubah on public.rapat for update to authenticated
  using ((public.koordinator_dimensi(dimensi) or (select public.punya_peran('sekretariat')))
         and not public.periode_terkunci(periode_id));

create policy baca on public.pesan for select to authenticated using ((select public.anggota_tim()));

create policy baca on public.arahan for select to authenticated
  using ((select public.anggota_tim()) or (penerima = 'opd' and penerima_opd = (select public.opd_saya())));
create policy tambah on public.arahan for insert to authenticated
  with check ((select public.punya_peran('ketua')) and not selesai);

create policy baca on public.draf_laporan for select to authenticated
  using ((select public.punya_peran('sekretariat', 'sekretaris', 'ketua')));
create policy tambah on public.draf_laporan for insert to authenticated
  with check ((select public.punya_peran('sekretariat')) and status = 'draf' and dibuat_oleh = auth.uid());

create policy baca on public.lampiran for select to authenticated
  using ((select public.anggota_tim()) or (pemilik_jenis = 'arahan' and exists (
    select 1 from public.arahan a where a.id = pemilik_id and a.penerima = 'opd' and a.penerima_opd = (select public.opd_saya()))));
create policy tambah on public.lampiran for insert to authenticated
  with check ((select public.anggota_tim()) and pengunggah = auth.uid() and path like 'lampiran/' || auth.uid() || '/%');

create policy baca on public.monev_triwulan for select to authenticated using ((select public.anggota_tim()));
create policy tambah on public.monev_triwulan for insert to authenticated
  with check (not public.periode_terkunci(periode_id) and ((select public.punya_peran('sekretariat'))
    or ((select public.punya_peran('sekretaris')) and anggaran is null and fisik is null)));
create policy ubah on public.monev_triwulan for update to authenticated
  using ((select public.punya_peran('sekretariat', 'sekretaris')) and not public.periode_terkunci(periode_id));

create policy baca on public.keselarasan_dokumen for select to authenticated using ((select public.anggota_tim()));
create policy tambah on public.keselarasan_dokumen for insert to authenticated
  with check ((select public.punya_peran('sekretariat')) and not public.periode_terkunci(periode_id));
create policy ubah on public.keselarasan_dokumen for update to authenticated
  using ((select public.punya_peran('sekretariat')) and not public.periode_terkunci(periode_id));

create policy baca on public.kualitas_aspek for select to authenticated using ((select public.anggota_tim()));
create policy tambah on public.kualitas_aspek for insert to authenticated
  with check ((select public.punya_peran('sekretariat')) and not public.periode_terkunci(periode_id));
create policy ubah on public.kualitas_aspek for update to authenticated
  using ((select public.punya_peran('sekretariat')) and not public.periode_terkunci(periode_id));

create policy baca on public.tonggak_siklus for select to authenticated using ((select public.anggota_tim()));
create policy tambah on public.tonggak_siklus for insert to authenticated
  with check ((select public.punya_peran('sekretariat')) and not public.periode_terkunci(periode_id));
create policy ubah on public.tonggak_siklus for update to authenticated
  using ((select public.punya_peran('sekretariat')) and not public.periode_terkunci(periode_id));

create policy baca on public.hasil_evaluasi for select to authenticated
  using ((select public.anggota_tim()) or opd_id = (select public.opd_saya()));

create policy baca on public.log_audit for select to authenticated
  using ((select public.punya_peran('sekretariat', 'sekretaris', 'ketua')));

create policy baca on public.notifikasi for select to authenticated using (penerima = auth.uid());
create policy ubah on public.notifikasi for update to authenticated using (penerima = auth.uid()) with check (penerima = auth.uid());

-- =====================================================================
-- 12. Penyimpanan berkas (M11): bucket privat, maks 20 MB per berkas
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('berkas', 'berkas', false, 20971520, array[
  'application/pdf', 'image/jpeg', 'image/png',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do nothing;

create policy si_kskk_baca on storage.objects for select to authenticated
  using (bucket_id = 'berkas' and public.boleh_baca_berkas(name));
create policy si_kskk_unggah on storage.objects for insert to authenticated
  with check (bucket_id = 'berkas' and public.boleh_unggah_berkas(name));
create policy si_kskk_hapus on storage.objects for delete to authenticated
  using (bucket_id = 'berkas' and public.boleh_hapus_berkas(name));

-- =====================================================================
-- 13. Hak akses objek dan Realtime
-- =====================================================================

revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
-- Fungsi internal: hanya dipanggil oleh pemicu dan fungsi lain.
revoke execute on function public.kirim_notif(uuid[], text, text, text, text) from authenticated;
revoke execute on function public.pengguna_peran(text, int) from authenticated;
revoke execute on function public.pengguna_opd(int) from authenticated;
revoke execute on function public.pastikan_tidak_terkunci(int) from authenticated;
-- Secret key (service_role) dipakai rute server /api/masuk dan /api/pengguna. Proyek Supabase baru
-- tidak lagi memberi hak baca/tulis tabel baru ke service_role secara otomatis, jadi diberikan di sini.
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.realisasi, public.bukti, public.langkah, public.rencana_aksi,
      public.pesan, public.arahan, public.masalah, public.rapat, public.draf_laporan, public.notifikasi,
      public.monev_triwulan, public.keselarasan_dokumen, public.kualitas_aspek, public.tonggak_siklus, public.periode,
      public.pengaturan;
  end if;
end $$;
