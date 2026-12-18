-- SI KSKK · data awal. Jalankan setelah migrasi 20261218000001_si_kskk.sql.
-- Berisi 9 dimensi, daftar OPD awal, periode 2027, tonggak siklus APBD 2028,
-- dan rencana aksi Dinas Ketahanan Pangan dari Form KSKK (sama dengan prototipe).
-- Akun pengguna tidak dibuat di sini; lihat supabase/setup/akun_sekretariat.sql.

insert into public.dimensi (no, nama, koordinator) values
  (1, 'Perencanaan dan Data', 'Kepala Bappeda'),
  (2, 'Penganggaran', 'Kaban Keuangan'),
  (3, 'Pengadaan Barang dan Jasa', 'Kabag PBJ'),
  (4, 'Pelayanan Publik', 'Asisten Pemerintahan dan Kesra'),
  (5, 'Manajemen ASN', 'Kepala BKPP'),
  (6, 'Pengelolaan Barang Milik Daerah', 'Kaban Keuangan'),
  (7, 'Optimalisasi Pendapatan Asli Daerah', 'Asisten Administrasi dan Umum'),
  (8, 'Optimalisasi APIP pada Pencegahan', 'Inspektur Daerah'),
  (9, 'Pelaporan', 'Kepala Bappeda');

insert into public.opd (kode, nama, singkatan) values
  ('BAPPEDA', 'Badan Perencanaan Pembangunan Daerah', 'Bappeda'),
  ('BAKEU', 'Badan Keuangan', 'Badan Keuangan'),
  ('INSP', 'Inspektorat Daerah', 'Inspektorat'),
  ('BKPP', 'Badan Kepegawaian dan Pengembangan Sumber Daya Manusia', 'BKPP'),
  ('DIKBUD', 'Dinas Pendidikan dan Kebudayaan', 'Dinas Pendidikan dan Kebudayaan'),
  ('DINKES', 'Dinas Kesehatan', 'Dinas Kesehatan'),
  ('PUPR', 'Dinas Pekerjaan Umum dan Penataan Ruang', 'Dinas PUPR'),
  ('DKP', 'Dinas Ketahanan Pangan', 'Dinas Ketahanan Pangan'),
  ('DISTAN', 'Dinas Pertanian', 'Dinas Pertanian'),
  ('DKPP', 'Dinas Kelautan dan Perikanan', 'Dinas Kelautan dan Perikanan'),
  ('DINSOS', 'Dinas Sosial', 'Dinas Sosial'),
  ('DUKCAPIL', 'Dinas Kependudukan dan Pencatatan Sipil', 'Dinas Dukcapil'),
  ('DPMPTSP', 'Dinas Penanaman Modal dan Pelayanan Terpadu Satu Pintu', 'DPMPTSP'),
  ('DLH', 'Dinas Lingkungan Hidup', 'Dinas Lingkungan Hidup');

insert into public.periode (tahun, nama, mulai, selesai, status)
values (2027, 'Tahun Anggaran 2027', '2027-01-01', '2027-12-31', 'dibuka');

update public.pengaturan set periode_aktif = (select id from public.periode where tahun = 2027) where id;

-- Tonggak siklus perencanaan dan penganggaran APBD 2028 (F9.6).
insert into public.tonggak_siklus (periode_id, urut, nama, batas, sumber)
select p.id, t.urut, t.nama, t.batas::date, t.sumber
from public.periode p, (values
  (1, 'Pembentukan Tim Penyusun RKPD', '2027-01-31', 'Instrumen Dim.1 no.14'),
  (2, 'Penetapan SOP penyusunan RKPD', '2027-02-10', 'Instrumen Dim.1 no.15'),
  (3, 'Rancangan awal RKPD', '2027-03-15', 'Instrumen Dim.1 no.16'),
  (4, 'Desk verifikasi RKPD bersama TAPD', '2027-04-30', 'Instrumen Dim.1 no.17'),
  (5, 'Musrenbang RKPD', '2027-05-15', 'Instrumen Dim.1 no.18'),
  (6, 'Penetapan Perbup RKPD', '2027-06-10', 'Instrumen Dim.1 no.19'),
  (7, 'Input RKPD ke SIPD', '2027-06-20', 'Instrumen Dim.1 no.20'),
  (8, 'Penyusunan KUA dan PPAS', '2027-06-25', 'Instrumen Dim.2 no.11'),
  (9, 'Penyerahan KUA-PPAS ke DPRD', '2027-07-01', 'Instrumen Dim.2 no.12'),
  (10, 'Persetujuan bersama Raperda APBD', '2027-11-30', 'PP 12/2019: paling lambat 1 bulan sebelum tahun anggaran'),
  (11, 'Penetapan Perda APBD dan Perbup penjabaran', '2027-12-31', 'PP 12/2019')
) as t (urut, nama, batas, sumber)
where p.tahun = 2027;

-- Rencana aksi Dinas Ketahanan Pangan, sudah disetujui agar OPD dapat langsung mengisi.
-- Lembar Form OPD (8 lembar) dipetakan ke 9 dimensi: SPIP -> Dimensi 8, Pelaporan/LPJ -> Dimensi 9.
-- Batas 8.5.3 di Form tertulis 29/02/2027 (tidak valid) dan dikoreksi menjadi 28/02/2027.
insert into public.rencana_aksi (opd_id, periode_id, status, sumber, disetujui_pada)
select o.id, p.id, 'disetujui', 'Form KSKK Dinas Ketahanan Pangan.xlsx', now()
from public.opd o, public.periode p where o.kode = 'DKP' and p.tahun = 2027;

with src as (select $json$[
{"dim":1,"groups":[
 {"judul":"1.1 MENYUSUN RENJA PERANGKAT DAERAH 2028","items":[
  ["1.1.1","Membentuk tim penyusun Renja","Ketersediaan tim dan jadwal kerja","SK tim; jadwal penyusunan","2027-04-30","SK dan jadwal ditetapkan"],
  ["1.1.2","Mengevaluasi Renja tahun lalu dan menghimpun data","Analisis capaian dan permasalahan","Evaluasi Renja; data kinerja","2027-05-31","100% program dievaluasi"],
  ["1.1.3","Menyusun rancangan Renja","Keselarasan dengan Renstra dan rancangan RKPD","Rancangan Renja; matriks keselarasan","2027-06-15","100% subkegiatan selaras"],
  ["1.1.4","Melaksanakan Forum Perangkat Daerah","Partisipasi pemangku kepentingan","Undangan; daftar hadir; berita acara","2027-06-30","Seluruh usulan diberi keputusan"],
  ["1.1.5","Verifikasi dan penetapan Renja","Pengesahan Renja 2027","Hasil verifikasi Bappeda; Renja ditetapkan","2027-07-31","Koreksi verifikasi 100% ditindaklanjuti"]]},
 {"judul":"1.2 MENYUSUN DATA DASAR KETAHANAN PANGAN","items":[
  ["1.2.1","Menetapkan tim dan format data","Penanggung jawab setiap data","Surat tugas; format data","2027-01-15","Semua sumber data memiliki PIC"],
  ["1.2.2","Mengumpulkan data produksi, stok, konsumsi dan kerawanan","Kelengkapan data","Data BPS/OPD; surat permintaan data","2027-02-15","100% indikator terisi"],
  ["1.2.3","Memvalidasi dan menganalisis data","Keakuratan NBM, PPH dan FSVA","Berita acara validasi; kertas kerja","2027-03-15","Tidak ada data belum terverifikasi"],
  ["1.2.4","Menetapkan dan mendiseminasikan hasil","Pemanfaatan hasil untuk perencanaan","Dokumen FSVA, NBM, PPH; bahan paparan","2027-03-31","3 dokumen ditetapkan dan disebarluaskan"]]},
 {"judul":"1.3 MENYUSUN PERJANJIAN KINERJA","items":[
  ["1.3.1","Menyusun pohon kinerja dan cascading","Logika sasaran sampai individu","Pohon kinerja; matriks cascading","2027-01-10","100% sasaran terurai"],
  ["1.3.2","Merumuskan indikator dan target","Indikator SMART dan selaras DPA","Daftar IKU; definisi operasional","2027-01-20","100% indikator memiliki formula dan baseline"],
  ["1.3.3","Menandatangani dan mempublikasikan PK","Legalitas PK berjenjang","PK bertanda tangan; publikasi","2027-01-31","100% pejabat/pegawai memiliki PK"]]},
 {"judul":"1.4 MENYUSUN RENCANA AKSI","items":[
  ["1.4.1","Menguraikan target per triwulan","Target terukur per periode","Matriks target triwulan","2027-01-20","100% indikator memiliki target"],
  ["1.4.2","Menetapkan jadwal, anggaran dan PIC","Keterpaduan kegiatan, kas dan pengadaan","Jadwal; matriks PIC","2027-01-25","100% subkegiatan memiliki PIC dan jadwal"],
  ["1.4.3","Menetapkan rencana aksi","Pengesahan rencana aksi","Rencana aksi ditandatangani","2027-01-31","Dokumen sah dan disosialisasikan"]]}]},
{"dim":2,"groups":[
 {"judul":"2.1 MENYUSUN RKA-OPD 2028","items":[
  ["2.1.1","Menelaah KUA-PPAS dan pedoman RKA","Pemahaman pagu dan ketentuan","KUA-PPAS; SE penyusunan RKA; notulen","2027-08-31","Seluruh bidang menerima pagu"],
  ["2.1.2","Menyusun KAK, RAB dan usulan belanja","Kewajaran sesuai SSH/SBU/ASB","KAK; RAB; dukungan harga","2027-09-15","100% subkegiatan memiliki KAK dan RAB"],
  ["2.1.3","Menginput dan menyampaikan RKA","Ketepatan kode rekening dan sumber dana","RKA; bukti input SIPD","2027-09-22","Tidak ada salah rekening"],
  ["2.1.4","Memperbaiki hasil reviu APIP/TAPD","Tindak lanjut koreksi","Catatan reviu; RKA perbaikan","2027-09-30","100% koreksi diselesaikan"]]},
 {"judul":"2.1 MENYUSUN RKA-OPD PERUBAHAN 2027","items":[
  ["2.1.1","Menelaah KUA-PPAS Perubahan dan pedoman RKA Perubahan","Pemahaman pagu dan ketentuan","KUA-PPAS; SE penyusunan RKA; notulen","2027-08-31","Seluruh bidang menerima pagu"],
  ["2.1.2","Menyusun KAK, RAB dan usulan belanja APBD Perubahan","Kewajaran sesuai SSH/SBU/ASB","KAK; RAB; dukungan harga","2027-09-15","100% subkegiatan memiliki KAK dan RAB"],
  ["2.1.3","Menginput dan menyampaikan RKA APBD Perubahan","Ketepatan kode rekening dan sumber dana","RKA; bukti input SIPD","2027-09-22","Tidak ada salah rekening"],
  ["2.1.4","Memperbaiki hasil reviu APIP/TAPD","Tindak lanjut koreksi","Catatan reviu; RKA perbaikan","2027-09-30","100% koreksi diselesaikan"]]},
 {"judul":"2.3 PENGESAHAN DPA-OPD APBD Perubahan","items":[
  ["2.3.1","Menyusun rancangan DPA","Kesesuaian DPA dengan APBD","Rancangan DPA; penjabaran APBD","2027-09-15","Selisih pagu = 0"],
  ["2.3.2","Memverifikasi DPA bersama TAPD","Kelengkapan rencana penarikan","Berita acara verifikasi","2027-09-23","100% koreksi diselesaikan"],
  ["2.3.3","Menerima pengesahan DPA","DPA sah","DPA ditandatangani TAPD","2027-10-31","DPA diterima sebelum 1 Januari"]]},
 {"judul":"2.4 MENYUSUN ANGGARAN KAS","items":[
  ["2.4.1","Menghimpun jadwal kegiatan bidang","Kebutuhan kas bulanan","Jadwal kegiatan dan pengadaan","2027-01-05","100% subkegiatan terjadwal"],
  ["2.4.2","Menyusun dan menyampaikan anggaran kas","Keselarasan kas dengan jadwal","Anggaran kas; surat pengantar","2027-01-10","Total sama dengan DPA"],
  ["2.4.3","Menetapkan anggaran kas dan SPD","Ketersediaan dana","Anggaran kas sah; SPD","2027-01-15","SPD triwulan I tersedia"]]},
 {"judul":"2.5 MENETAPKAN PEJABAT PENGELOLA KEUANGAN","items":[
  ["2.5.1","Mengidentifikasi calon pejabat","Pemenuhan syarat dan kompetensi","Daftar calon; sertifikat","2027-01-02","100% calon memenuhi syarat"],
  ["2.5.2","Menetapkan SK dan spesimen","Legalitas kewenangan","SK; spesimen tanda tangan","2027-01-05","Tidak ada jabatan kosong"],
  ["2.5.3","Membagi tugas dan memberi pengarahan","Pemahaman tugas dan pemisahan fungsi","Uraian tugas; notulen","2027-01-08","Tidak ada rangkap fungsi yang dilarang"]]},
 {"judul":"2.6 MEREALISASIKAN ANGGARAN SEMESTER I","items":[
  ["2.6.1","Melaksanakan kegiatan dan pencairan triwulan I","Realisasi terhadap anggaran kas","SP2D; laporan triwulan I","2027-04-10","≥ 90% target triwulan I"],
  ["2.6.2","Mengendalikan deviasi","Rapat evaluasi bulanan","Notulen; daftar tindak lanjut","2027-05-31","100% deviasi > 10% punya solusi"],
  ["2.6.3","Menutup realisasi semester I","Pertanggungjawaban lengkap","SPJ; rekonsiliasi","2027-06-30","Tidak ada SPJ tertunda"],
  ["2.6.4","Menyusun LRA semester I dan prognosis","Ketepatan laporan","LRA semester I; prognosis","2027-07-10","Cocok dengan hasil rekonsiliasi"]]},
 {"judul":"2.7 MENYELESAIKAN REALISASI AKHIR TAHUN","items":[
  ["2.7.1","Mengevaluasi sisa target semester II","Rencana percepatan","Matriks percepatan","2027-07-31","100% subkegiatan tertinggal punya rencana"],
  ["2.7.2","Menyesuaikan melalui perubahan anggaran","Kesesuaian DPPA","DPPA; usulan perubahan","2027-09-30","Perubahan disertai justifikasi"],
  ["2.7.3","Memproses seluruh tagihan akhir tahun","Ketepatan SPP/SPM","SPP; SPM; SP2D","2027-12-20","Tidak ada tunda bayar"],
  ["2.7.4","Menyetor sisa kas dan rekonsiliasi","Penutupan kas dan realisasi","STS; BKU; berita acara rekonsiliasi","2027-12-31","Keuangan ≥ 95%, fisik 100%, sisa UP disetor"]]}]},
{"dim":3,"groups":[
 {"judul":"3.1 MENYUSUN DAN MENGUMUMKAN RUP","items":[
  ["3.1.1","Mengidentifikasi kebutuhan pengadaan","Kebutuhan sesuai DPA","Daftar kebutuhan bidang","2027-01-08","100% belanja pengadaan teridentifikasi"],
  ["3.1.2","Menentukan paket, metode dan jadwal","Tidak ada pemecahan paket","Matriks paket","2027-01-20","100% paket punya metode dan jadwal"],
  ["3.1.3","Mengumumkan RUP","Kelengkapan SiRUP","Tangkapan layar SiRUP","2027-01-31","100% pagu terumumkan"]]},
 {"judul":"3.2 MENYUSUN DOKUMEN PERSIAPAN PENGADAAN","items":[
  ["3.2.1","Menyusun spesifikasi teknis/KAK","Kejelasan mutu, volume dan waktu","Spesifikasi; KAK","2027-01-31","100% paket memiliki spesifikasi"],
  ["3.2.2","Menyusun HPS dan referensi harga","Kewajaran harga","HPS; survei harga","2027-02-15","Sumber harga terdokumentasi"],
  ["3.2.3","Menyusun rancangan kontrak dan menetapkan dokumen","Kelengkapan klausul","Rancangan kontrak; persetujuan PPK","2027-02-28","100% dokumen disetujui"]]},
 {"judul":"3.3 MELAKSANAKAN PEMILIHAN PENYEDIA","items":[
  ["3.3.1","Menyampaikan permintaan pemilihan","Kelengkapan berkas","Surat permintaan; lampiran","2027-03-31","Tidak ada berkas dikembalikan"],
  ["3.3.2","Melaksanakan e-purchasing/pemilihan penyedia","Kesesuaian metode; PDN dan UMK-K","Riwayat SPSE/e-katalog; TKDN","2027-05-31","100% sesuai metode dan target PDN"],
  ["3.3.3","Menerbitkan SPPBJ, kontrak/SP","Legalitas ikatan","SPPBJ; kontrak; SPMK","2027-06-30","100% paket berkontrak"]]},
 {"judul":"3.4 MENGENDALIKAN KONTRAK","items":[
  ["3.4.1","Rapat persiapan pelaksanaan kontrak","Kesepahaman jadwal dan mutu","Notulen","2027-07-31","Seluruh kontrak memiliki jadwal serah terima"],
  ["3.4.2","Memantau progres dan mutu","Deviasi jadwal dan mutu","Laporan progres; foto","2027-11-30","Deviasi ditangani 100%"],
  ["3.4.3","Memeriksa dan serah terima hasil","Kesesuaian volume dan spesifikasi","BA pemeriksaan; BAST","2027-12-15","Tidak ada kekurangan volume/mutu"]]},
 {"judul":"3.5 MENCATAT REALISASI DAN MENILAI PENYEDIA","items":[
  ["3.5.1","Mencatat realisasi pada SPSE","Kelengkapan pencatatan","Data e-kontrak/pencatatan","2027-12-20","100% paket tercatat"],
  ["3.5.2","Menilai kinerja penyedia","Penilaian dalam SIKaP","Hasil penilaian","2027-12-27","100% penyedia dinilai"],
  ["3.5.3","Mengarsipkan dokumen pengadaan","Kelengkapan arsip","Daftar arsip; berkas digital","2027-12-31","100% paket terarsip"]]}]},
{"dim":4,"groups":[
 {"judul":"4.1 MENETAPKAN STANDAR PELAYANAN","items":[
  ["4.1.1","Menginventarisasi jenis layanan","Daftar layanan lengkap","Daftar layanan","2027-01-08","100% layanan terdata"],
  ["4.1.2","Menyusun rancangan standar dan SOP","Komponen standar pelayanan","Rancangan SP dan SOP","2027-01-15","Persyaratan, waktu, biaya dan alur jelas"],
  ["4.1.3","Melaksanakan Forum Konsultasi Publik","Keterlibatan pengguna layanan","Daftar hadir; berita acara","2027-01-22","Masukan ditindaklanjuti 100%"],
  ["4.1.4","Menetapkan dan mempublikasikan","SK dan maklumat","SK; maklumat; laman/papan informasi","2027-01-31","100% layanan dipublikasikan"]]},
 {"judul":"4.2 MEMANTAU PASOKAN DAN HARGA PANGAN","items":[
  ["4.2.1","Menetapkan enumerator, pasar dan komoditas","Cakupan pemantauan","SK/surat tugas; daftar pasar","2027-01-15","Seluruh lokasi memiliki petugas"],
  ["4.2.2","Mengumpulkan dan menginput data","Ketepatan input berkala","Bukti input panel harga","2027-12-31","100% periode terisi tepat waktu"],
  ["4.2.3","Menganalisis gejolak dan memberi peringatan dini","Respons terhadap kenaikan harga","Analisis; nota dinas","2027-12-31","100% gejolak direkomendasikan tindakannya"],
  ["4.2.4","Merekap laporan tahunan","Konsistensi data","Laporan rekapitulasi","2027-12-31","Data lengkap dan tervalidasi"]]},
 {"judul":"4.3 MENGELOLA CADANGAN PANGAN PEMERINTAH DAERAH","items":[
  ["4.3.1","Menghitung kebutuhan dan menetapkan target CPPD","Dasar perhitungan cadangan","Perkada/SK; kertas kerja","2027-02-28","Target sesuai ketentuan"],
  ["4.3.2","Mengadakan cadangan pangan","Jumlah dan mutu","Kontrak/kerja sama; BAST","2027-06-30","100% volume dan mutu sesuai"],
  ["4.3.3","Menyimpan dan memelihara stok","Keamanan dan susut stok","Kartu stok; BA opname","2027-10-31","Selisih stok tidak terjelaskan = 0"],
  ["4.3.4","Menyalurkan dan melaporkan","Ketepatan sasaran","Daftar penerima; BAST; laporan","2027-11-30","100% penerima terverifikasi"]]},
 {"judul":"4.4 MELAKSANAKAN GERAKAN PANGAN MURAH","items":[
  ["4.4.1","Menyusun jadwal dan lokasi","Prioritas wilayah rawan/harga tinggi","Jadwal; analisis lokasi","2027-01-31","100% lokasi berbasis data"],
  ["4.4.2","Berkoordinasi dengan pemasok","Ketersediaan komoditas","Notulen; komitmen pemasok","2027-02-28","Pemasok terkonfirmasi"],
  ["4.4.3","Melaksanakan GPM","Keterlaksanaan sesuai jadwal","Dokumentasi; rekap transaksi","2027-11-30","100% jadwal terlaksana"],
  ["4.4.4","Mengevaluasi dampak","Manfaat bagi masyarakat dan harga","Laporan evaluasi","2027-12-15","Setiap kegiatan memiliki laporan"]]},
 {"judul":"4.5 MENGAWASI KEAMANAN PANGAN SEGAR","items":[
  ["4.5.1","Menyusun rencana pengawasan dan sampel","Cakupan berbasis risiko","Rencana sampling","2027-01-31","Target sampel ditetapkan"],
  ["4.5.2","Mengambil dan menguji sampel","Pelaksanaan pengujian","BA sampel; hasil uji","2027-11-30","100% target sampel diuji"],
  ["4.5.3","Melayani registrasi PSAT","Kepatuhan SLA","Register permohonan; sertifikat","2027-12-15","100% selesai sesuai SLA"],
  ["4.5.4","Menindaklanjuti hasil tidak memenuhi syarat","Pembinaan dan penanganan","Surat tindak lanjut","2027-12-15","100% temuan ditindaklanjuti"]]},
 {"judul":"4.6 MENGELOLA PENGADUAN DAN KEPUASAN","items":[
  ["4.6.1","Menunjuk pengelola dan menyediakan kanal","Kanal aktif","SK admin; publikasi kanal","2027-01-31","Kanal aktif dan diketahui publik"],
  ["4.6.2","Melaksanakan SKM","Nilai kepuasan","Kuesioner; laporan SKM","2027-11-30","Nilai ≥ 76,61"],
  ["4.6.3","Menangani pengaduan","Waktu respons","Rekap SP4N-LAPOR","2027-12-15","100% direspons sesuai batas waktu"],
  ["4.6.4","Menindaklanjuti dan mempublikasikan hasil","Perbaikan layanan","Rencana tindak; publikasi","2027-12-15","100% rencana tindak dijalankan"]]}]},
{"dim":5,"groups":[
 {"judul":"5.1 MEMUTAKHIRKAN PETA JABATAN","items":[
  ["5.1.1","Mengumpulkan data jabatan","Kelengkapan isian jabatan","Formulir Anjab/ABK","2027-01-31","100% jabatan terisi"],
  ["5.1.2","Menganalisis beban kerja","Kebutuhan pegawai","Kertas kerja ABK","2027-02-28","Selisih kebutuhan teridentifikasi"],
  ["5.1.3","Menetapkan dan menyampaikan peta jabatan","Pengesahan","Peta jabatan; surat penyampaian","2027-03-31","Dokumen diverifikasi bagian organisasi"]]},
 {"judul":"5.2 MENYUSUN SKP","items":[
  ["5.2.1","Melakukan dialog kinerja","Pembagian peran sesuai PK","Matriks peran hasil; notulen","2027-01-15","100% unit melaksanakan dialog"],
  ["5.2.2","Menyusun SKP pada e-Kinerja","Kesesuaian rencana hasil kerja","SKP draf","2027-01-24","100% ASN mengajukan SKP"],
  ["5.2.3","Menyetujui SKP","Persetujuan pejabat penilai","SKP disetujui","2027-01-31","100% SKP disetujui"]]},
 {"judul":"5.3 MENYAMPAIKAN LHKPN DAN KEWAJIBAN INTEGRITAS","items":[
  ["5.3.1","Memutakhirkan daftar wajib lapor","Keakuratan daftar","SK wajib lapor","2027-01-15","Daftar lengkap"],
  ["5.3.2","Menandatangani pakta integritas","Komitmen integritas","Pakta integritas","2027-01-31","100% ASN menandatangani"],
  ["5.3.3","Menyampaikan dan memantau LHKPN","Kepatuhan lapor","Tanda terima LHKPN","2027-03-31","100% patuh"]]},
 {"judul":"5.4 MENGEMBANGKAN KOMPETENSI ASN","items":[
  ["5.4.1","Menganalisis kebutuhan kompetensi","Kesenjangan kompetensi","Dokumen AKPK","2027-02-28","100% ASN terpetakan"],
  ["5.4.2","Menyusun rencana pengembangan","Prioritas pelatihan","Rencana diklat","2027-03-31","Setiap ASN punya rencana"],
  ["5.4.3","Melaksanakan pelatihan/pembelajaran","Capaian JP","Surat tugas; sertifikat","2027-11-30","≥ 90% rencana terlaksana"],
  ["5.4.4","Merekap dan mengevaluasi","Pemenuhan JP","Rekap JP; evaluasi","2027-12-15","Min. 20 JP per ASN atau sesuai ketentuan"]]},
 {"judul":"5.5 MENEGAKKAN DISIPLIN DAN EVALUASI KINERJA","items":[
  ["5.5.1","Memantau kehadiran bulanan","Disiplin kehadiran","Rekap presensi","2027-12-31","Kehadiran ≥ 95%"],
  ["5.5.2","Membina pelanggaran disiplin","Tindak lanjut","Berita acara pembinaan","2027-12-31","100% pelanggaran diproses"],
  ["5.5.3","Mengevaluasi kinerja periodik","Umpan balik dan predikat","Hasil evaluasi e-Kinerja","2027-12-31","100% ASN dinilai"]]}]},
{"dim":6,"groups":[
 {"judul":"6.1 MENETAPKAN PENGELOLA BARANG","items":[
  ["6.1.1","Mengusulkan nama pengelola barang","Kesesuaian kompetensi","Nota usulan","2027-01-10","Seluruh peran diusulkan"],
  ["6.1.2","Menetapkan SK","Legalitas","SK pengurus barang","2027-01-25","SK ditetapkan"],
  ["6.1.3","Serah terima tugas dan data aset","Kesinambungan data","BA serah terima; daftar BMD","2027-01-31","100% data diserahterimakan"]]},
 {"judul":"6.2 MELAKSANAKAN INVENTARISASI","items":[
  ["6.2.1","Menyusun jadwal dan tim inventarisasi","Kesiapan inventarisasi","Surat tugas; jadwal","2027-03-31","Seluruh lokasi terjadwal"],
  ["6.2.2","Memeriksa fisik aset","Keberadaan dan kondisi","Kertas kerja; foto; label","2027-07-31","100% aset diperiksa"],
  ["6.2.3","Merekonsiliasi dengan KIB/KIR","Kecocokan data","Daftar selisih","2027-08-31","100% selisih dijelaskan"],
  ["6.2.4","Menetapkan hasil dan memutakhirkan data","Data mutakhir","BA inventarisasi; KIB/KIR","2027-09-30","Data aplikasi sesuai fisik"]]},
 {"judul":"6.3 MENERTIBKAN PENGGUNAAN ASET","items":[
  ["6.3.1","Mengidentifikasi pengguna aset","Status penggunaan","Daftar pemegang aset","2027-04-30","100% aset teridentifikasi"],
  ["6.3.2","Membuat atau memperbarui BAST","Penanggung jawab aset","BAST; SK penggunaan","2027-05-31","100% memiliki BAST"],
  ["6.3.3","Menarik aset dari pihak tidak berhak","Penertiban","Surat penarikan; BA pengembalian","2027-06-30","100% kasus ditindaklanjuti"]]},
 {"judul":"6.4 MENGAMANKAN DAN MEMANFAATKAN ASET","items":[
  ["6.4.1","Menyusun jadwal pemeliharaan","Rencana pemeliharaan","Jadwal; kartu pemeliharaan","2027-02-28","Aset prioritas terjadwal"],
  ["6.4.2","Melaksanakan pemeliharaan dan pengamanan","Kondisi dan keamanan aset","Bukti pemeliharaan; dokumen kepemilikan","2027-11-30","≥ 95% jadwal terlaksana"],
  ["6.4.3","Mengusulkan pemanfaatan/penghapusan","Penanganan aset idle atau rusak","Surat usulan; daftar aset","2027-12-15","100% aset idle/rusak berat ada rencana"]]},
 {"judul":"6.5 MENYUSUN RKBMD 2028","items":[
  ["6.5.1","Menelaah ketersediaan dan kondisi aset","Dasar kebutuhan","Daftar aset; analisis kebutuhan","2027-05-31","Tidak ada duplikasi usulan"],
  ["6.5.2","Menyusun usulan RKBMD","Kesesuaian standar barang","Usulan RKBMD","2027-06-30","100% usulan sesuai standar"],
  ["6.5.3","Menyampaikan dan memperbaiki hasil telaah","Persetujuan RKBMD","Hasil telaah; RKBMD","2027-07-31","100% koreksi diselesaikan"]]},
 {"judul":"6.6 MENYUSUN LAPORAN BMD DAN REKONSILIASI","items":[
  ["6.6.1","Menyusun laporan barang semester I","Ketepatan laporan semester","Laporan semester I","2027-07-10","Mutasi semester I tercatat 100%"],
  ["6.6.2","Mencatat mutasi dan penyusutan akhir tahun","Kelengkapan mutasi","Daftar mutasi; BAST","2028-01-10","100% mutasi tercatat"],
  ["6.6.3","Rekonsiliasi dan menyampaikan laporan tahunan","Kecocokan dengan neraca","BA rekonsiliasi; laporan tahunan","2028-01-31","Selisih = 0"]]}]},
{"dim":8,"groups":[
 {"judul":"7.1 MEMBENTUK SATGAS SPIP","items":[
  ["7.1.1","Menyusun usulan Satgas","Keterwakilan unit","Nota usulan","2027-01-10","Seluruh bidang terwakili"],
  ["7.1.2","Menetapkan SK Satgas","Legalitas dan uraian tugas","SK Satgas","2027-01-20","SK ditetapkan"],
  ["7.1.3","Menyusun rencana kerja dan sosialisasi","Pemahaman pegawai","Rencana kerja; daftar hadir","2027-01-31","Sosialisasi terlaksana"]]},
 {"judul":"7.2 MENYUSUN REGISTER RISIKO","items":[
  ["7.2.1","Menetapkan konteks dan selera risiko","Sasaran yang dinilai","Formulir penetapan konteks","2027-01-31","100% sasaran strategis tercakup"],
  ["7.2.2","Mengidentifikasi risiko","Risiko strategis, operasional, korupsi","Daftar risiko; notulen","2027-02-15","100% program memiliki identifikasi"],
  ["7.2.3","Menganalisis dan menetapkan register","Skala dampak dan kemungkinan","Register dan peta risiko","2027-02-28","Register disahkan pimpinan"]]},
 {"judul":"7.3 MENYUSUN RENCANA TINDAK PENGENDALIAN","items":[
  ["7.3.1","Menilai pengendalian yang ada","Celah pengendalian","Kertas kerja","2027-03-10","100% risiko prioritas dinilai"],
  ["7.3.2","Merancang tindakan, PIC dan jadwal","Kelayakan RTP","Rancangan RTP","2027-03-20","Setiap RTP memiliki PIC"],
  ["7.3.3","Menetapkan dan mengomunikasikan RTP","Pengesahan","RTP; bukti sosialisasi","2027-03-31","RTP ditetapkan"]]},
 {"judul":"7.4 MEMANTAU PENGENDALIAN","items":[
  ["7.4.1","Pemantauan triwulan I","Pelaksanaan RTP","Laporan triwulan I","2027-04-10","Disampaikan tepat waktu"],
  ["7.4.2","Pemantauan triwulan II","Pelaksanaan RTP","Laporan triwulan II","2027-07-10","Disampaikan tepat waktu"],
  ["7.4.3","Pemantauan triwulan III","Pelaksanaan RTP","Laporan triwulan III","2027-10-10","Disampaikan tepat waktu"],
  ["7.4.4","Pemantauan akhir tahun","Efektivitas pengendalian","Laporan tahunan","2027-12-31","RTP terlaksana ≥ 90%"]]},
 {"judul":"7.5 MENINDAKLANJUTI TEMUAN APIP/BPK","items":[
  ["7.5.1","Menginventarisasi temuan dan rekomendasi","Daftar temuan","Matriks temuan; LHP","2027-01-31","100% temuan terdata"],
  ["7.5.2","Menyusun rencana aksi penyelesaian","PIC dan tenggat","Rencana aksi","2027-02-15","100% rekomendasi memiliki PIC"],
  ["7.5.3","Menindaklanjuti dan mengunggah bukti","Penyelesaian dalam 60 hari sejak LHP","Bukti setor/perbaikan","2027-11-30","100% ditindaklanjuti sesuai tenggat"],
  ["7.5.4","Memantau status penyelesaian","Status dari APIP/BPK","Berita acara pemutakhiran","2027-12-31","Status sesuai rekomendasi"]]}]},
{"dim":9,"groups":[
 {"judul":"8.1 MENYAMPAIKAN LPJ BENDAHARA","items":[
  ["8.1.1","Menutup BKU setiap bulan","Kelengkapan pencatatan","BKU; bukti transaksi","2026-12-31","12 penutupan lengkap"],
  ["8.1.2","Rekonsiliasi kas dan bank","Kecocokan saldo","Rekening koran; BA pemeriksaan kas","2027-01-05","Selisih = 0"],
  ["8.1.3","Verifikasi PPK-SKPD","Keabsahan SPJ","Lembar verifikasi","2027-01-15","100% SPJ terverifikasi"],
  ["8.1.4","Menyampaikan LPJ fungsional","Tanggal penyampaian","Tanda terima LPJ","2027-01-25","12 dari 12 tepat waktu"]]},
 {"judul":"8.2 MELAPORKAN EVALUASI TRIWULANAN","items":[
  ["8.2.1","Laporan triwulan I","Capaian fisik, keuangan, kinerja","Laporan dan eviden","2027-04-10","Lengkap dan valid"],
  ["8.2.2","Laporan triwulan II","Capaian dan tindak lanjut","Laporan dan eviden","2027-07-10","Lengkap dan valid"],
  ["8.2.3","Laporan triwulan III","Capaian dan tindak lanjut","Laporan dan eviden","2027-10-10","Lengkap dan valid"],
  ["8.2.4","Laporan triwulan IV","Capaian akhir","Laporan dan eviden","2027-12-25","Lengkap dan valid"]]},
 {"judul":"8.3 MENYUSUN LAPORAN KINERJA (LKPD)","items":[
  ["8.3.1","Mengumpulkan data capaian","Kelengkapan data dukung","Data kinerja bidang","2027-01-10","100% indikator ada data"],
  ["8.3.2","Menganalisis capaian dan efisiensi","Kualitas analisis","Draf LKjIP","2027-01-20","Penyebab dan solusi diuraikan"],
  ["8.3.3","Reviu internal dan penyampaian","Ketepatan LKjIP","Catatan reviu; LKjIP; tanda terima","2027-01-31","Koreksi 100% diselesaikan"]]},
 {"judul":"8.4 MENYAMPAIKAN BAHAN LPPD","items":[
  ["8.4.1","Menunjuk PIC IKK","Penanggung jawab data","Surat tugas","2027-01-15","100% IKK memiliki PIC"],
  ["8.4.2","Mengisi IKK dan mengunggah eviden","Kesesuaian definisi operasional","Isian IKK; eviden","2027-01-25","100% IKK terisi"],
  ["8.4.3","Memperbaiki hasil reviu dan menyampaikan","Validitas data","Catatan reviu; tanda terima","2027-02-15","Lolos reviu"]]},
 {"judul":"8.5 MENYUSUN LAPORAN KEUANGAN OPD","items":[
  ["8.5.1","Rekonsiliasi pendapatan, belanja, persediaan dan aset","Kecocokan data akuntansi","BA rekonsiliasi; BA stock opname","2027-01-31","Selisih = 0"],
  ["8.5.2","Menyusun jurnal penyesuaian dan draf LK","Kesesuaian SAP","Jurnal; draf LRA, LO, Neraca, LPE, CaLK","2027-02-15","Seluruh komponen lengkap"],
  ["8.5.3","Menandatangani dan menyampaikan LK SKPD","Pertanggungjawaban Kepala Dinas","LK final; pernyataan tanggung jawab","2027-02-28","Tanpa koreksi material"]]}]}
]$json$::jsonb as j),
baris as (
  select (s.value ->> 'dim')::int as dimensi, g.value ->> 'judul' as kegiatan, i.value as it,
         row_number() over (order by s.ordinality, g.ordinality, i.ordinality) as urut
  from src,
    jsonb_array_elements(src.j) with ordinality as s(value, ordinality),
    jsonb_array_elements(s.value -> 'groups') with ordinality as g(value, ordinality),
    jsonb_array_elements(g.value -> 'items') with ordinality as i(value, ordinality)
)
insert into public.langkah (rencana_aksi_id, dimensi, kegiatan, kode, uraian, variabel, sumber_bukti, batas, target, urut)
select ra.id, b.dimensi, b.kegiatan, b.it ->> 0, b.it ->> 1, b.it ->> 2,
  array(select trim(x) from unnest(string_to_array(b.it ->> 3, ';')) as x where trim(x) <> ''),
  (b.it ->> 4)::date, b.it ->> 5, b.urut
from baris b
cross join public.rencana_aksi ra
join public.opd o on o.id = ra.opd_id and o.kode = 'DKP';
