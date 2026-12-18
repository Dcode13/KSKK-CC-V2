import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { as, createDatabase, user, type Db } from "./support/database";

const U = {
  sekretariat: "00000000-0000-4000-8000-000000000001",
  sekretaris: "00000000-0000-4000-8000-000000000002",
  ketua: "00000000-0000-4000-8000-000000000003",
  bupati: "00000000-0000-4000-8000-000000000004",
  koord2: "00000000-0000-4000-8000-000000000005",
  operatorDkp: "00000000-0000-4000-8000-000000000006",
  kepalaDkp: "00000000-0000-4000-8000-000000000007",
  operatorBappeda: "00000000-0000-4000-8000-000000000008",
};

type Row = Record<string, unknown>;
const rows = async (db: Db, sql: string, params: unknown[] = []) => (await db.query<Row>(sql, params)).rows;
const one = async (db: Db, sql: string, params: unknown[] = []) => (await rows(db, sql, params))[0];
const notif = async (db: Db, uid: string) =>
  (await rows(db, "select jenis, pesan, tautan from notifikasi where penerima = $1 order by id", [uid])).map((r) => r.jenis);

describe("skema SI KSKK", () => {
  let db: Db;
  let langkah: number; // langkah DKP dimensi 1 yang dipakai untuk alur penuh
  let langkahD2: number;

  before(async () => {
    db = await createDatabase();
    await user(db, U.sekretariat, "sekretariat@kskk.test", [["sekretariat"]]);
    await user(db, U.sekretaris, "sekretaris@kskk.test", [["sekretaris"]]);
    await user(db, U.ketua, "sekda@kskk.test", [["ketua"]]);
    await user(db, U.bupati, "bupati@kskk.test", [["pengarah"]]);
    await db.query("update pengguna set jabatan = 'Bupati' where id = $1", [U.bupati]);
    await user(db, U.koord2, "keuangan@kskk.test", [["koordinator", 2], ["koordinator", 6]]);
    await user(db, U.operatorDkp, "op.dkp@kskk.test", [["operator"]], "DKP");
    await user(db, U.kepalaDkp, "kadis.dkp@kskk.test", [["kepala_opd"]], "DKP");
    await user(db, U.operatorBappeda, "op.bappeda@kskk.test", [["operator"]], "BAPPEDA");
    await db.query("update pengaturan set tanggal_acuan = '2027-06-30' where id");
    langkah = Number((await one(db, "select id from langkah where kode = '1.1.1'"))!.id);
    langkahD2 = Number((await one(db, "select id from langkah where kode = '2.4.1'"))!.id);
  });

  it("memuat data awal dari seed", async () => {
    assert.equal((await one(db, "select count(*)::int n from dimensi"))!.n, 9);
    assert.equal((await one(db, "select count(*)::int n from opd"))!.n, 14);
    assert.equal((await one(db, "select count(*)::int n from langkah"))!.n, 148);
    assert.equal((await one(db, "select count(*)::int n from tonggak_siklus"))!.n, 11);
    const d7 = await one(db, "select count(*)::int n from langkah where dimensi = 7");
    assert.equal(d7!.n, 0, "Form DKP tidak memuat dimensi PAD");
    const slot = await one(db, "select sumber_bukti from langkah where kode = '1.1.4'");
    assert.deepEqual(slot!.sumber_bukti, ["Undangan", "daftar hadir", "berita acara"]);
    const pengguna = await one(db, "select nama, email from pengguna where id = $1", [U.sekretariat]);
    assert.equal(pengguna!.nama, "sekretariat");
  });

  it("membatasi OPD pada datanya sendiri", async () => {
    const lain = await as(db, U.operatorBappeda, () => rows(db, "select id from v_langkah"));
    assert.equal(lain.length, 0);
    const sendiri = await as(db, U.operatorDkp, () => rows(db, "select id from v_langkah"));
    assert.equal(sendiri.length, 148);
    const tim = await as(db, U.koord2, () => rows(db, "select id from v_langkah"));
    assert.equal(tim.length, 148);
    const pesan = await as(db, U.operatorDkp, () => rows(db, "select id from pesan"));
    assert.equal(pesan.length, 0);
  });

  it("menghitung status dan nilai turunan pada tanggal acuan", async () => {
    const v = await one(db, "select status, nilai, sisa_hari from v_langkah where id = $1", [langkah]);
    assert.equal(v!.status, "lewat"); // batas 30 Apr 2027, acuan 30 Jun 2027
    assert.equal(Number(v!.nilai), 0, "lewat > 7 hari tanpa realisasi bernilai 0");
    const belum = await one(db, "select status, nilai from v_langkah where kode = '2.1.1' limit 1");
    assert.equal(belum!.status, "belum");
    assert.equal(belum!.nilai, null);
  });

  it("menjalankan alur isi, periksa, tetapkan", async () => {
    await assert.rejects(
      as(db, U.operatorDkp, () => db.query("select simpan_realisasi($1, '2027-05-03', null, 'Selesai', true)", [langkah])),
      /minimal satu bukti/,
    );
    const path = `bukti/${langkah}/0-sk-tim.pdf`;
    await as(db, U.operatorDkp, async () => {
      await db.query("insert into storage.objects (bucket_id, name) values ('berkas', $1)", [path]);
      await db.query("insert into bukti (langkah_id, slot, nama, path, ukuran) values ($1, 0, 'sk-tim.pdf', $2, 1000)", [langkah, path]);
      await db.query("select simpan_realisasi($1, '2027-05-03', null, 'Draf', false)", [langkah]);
    });
    assert.equal((await one(db, "select status from realisasi where langkah_id = $1", [langkah]))!.status, "draf");
    assert.equal((await one(db, "select siap_diajukan from v_langkah where id = $1", [langkah]))!.siap_diajukan, true);

    // OPD lain tidak dapat membaca berkas bukti.
    const lihat = await as(db, U.operatorBappeda, () => rows(db, "select name from storage.objects"));
    assert.equal(lihat.length, 0);
    const lihatSendiri = await as(db, U.operatorDkp, () => rows(db, "select name from storage.objects"));
    assert.equal(lihatSendiri.length, 1);
    await assert.rejects(
      as(db, U.operatorBappeda, () => db.query("insert into bukti (langkah_id, slot, nama, path) values ($1, 1, 'x.pdf', $2)", [langkah, `bukti/${langkah}/1-x.pdf`])),
      /row-level security/,
    );

    await as(db, U.operatorDkp, () => db.query("select simpan_realisasi($1, '2027-05-03', null, 'Selesai', true)", [langkah]));
    let r = await one(db, "select status, kecepatan from realisasi where langkah_id = $1", [langkah]);
    assert.deepEqual([r!.status, r!.kecepatan], ["diajukan", 50]); // terlambat 3 hari
    assert.deepEqual(await notif(db, U.sekretariat), ["antrean"]);

    // Setelah diajukan, bukti terkunci untuk OPD.
    const hapus = await as(db, U.operatorDkp, () => db.query("delete from bukti where langkah_id = $1", [langkah]));
    assert.equal(hapus.affectedRows, 0);
    await assert.rejects(
      as(db, U.operatorDkp, () => db.query("select simpan_realisasi($1, '2027-05-01', null, '', true)", [langkah])),
      /tidak dapat diisi/,
    );

    await assert.rejects(
      as(db, U.operatorDkp, () => db.query("select periksa_langkah($1, 100, '', true)", [langkah])),
      /Hanya Sekretariat/,
    );
    await assert.rejects(
      as(db, U.sekretariat, () => db.query("select periksa_langkah($1, 0, '  ', false)", [langkah])),
      /catatan untuk OPD/,
    );
    await as(db, U.sekretariat, () => db.query("select periksa_langkah($1, 50, 'Jadwal belum ada', true)", [langkah]));
    assert.deepEqual(await notif(db, U.sekretaris), ["antrean"]);

    await as(db, U.sekretaris, () => db.query("select tetapkan_langkah($1, 0, 'Periksa ulang jadwal', false)", [langkah]));
    r = await one(db, "select status, catatan_sekretaris from realisasi where langkah_id = $1", [langkah]);
    assert.deepEqual([r!.status, r!.catatan_sekretaris], ["diajukan", "Periksa ulang jadwal"]);
    assert.deepEqual(await notif(db, U.sekretariat), ["antrean", "pengembalian"]);

    await as(db, U.sekretariat, () => db.query("select periksa_langkah($1, 100, 'Jadwal ada di lampiran', true)", [langkah]));
    await as(db, U.sekretaris, () => db.query("select tetapkan_langkah($1, 100, null, true)", [langkah]));
    r = await one(db, "select status, ketepatan, nilai from realisasi where langkah_id = $1", [langkah]);
    assert.deepEqual([r!.status, r!.ketepatan, Number(r!.nilai)], ["terverifikasi", 100, 75]);
    assert.ok((await notif(db, U.operatorDkp)).includes("penetapan"));
    assert.ok((await notif(db, U.kepalaDkp)).includes("penetapan"));

    const riwayat = await rows(db, "select peran, aksi from riwayat where langkah_id = $1 order by id", [langkah]);
    assert.deepEqual(riwayat.map((x) => x.peran), ["Operator OPD", "Sekretariat", "Sekretaris Tim", "Sekretariat", "Sekretaris Tim"]);
    const v = await one(db, "select status, nilai from v_langkah where id = $1", [langkah]);
    assert.deepEqual([v!.status, Number(v!.nilai)], ["terverifikasi", 75]);
  });

  it("mengembalikan ke OPD lalu OPD memperbaiki", async () => {
    const id = Number((await one(db, "select id from langkah where kode = '1.2.1'"))!.id);
    await as(db, U.operatorDkp, async () => {
      await db.query("insert into bukti (langkah_id, slot, nama, path) values ($1, 0, 'st.pdf', $2)", [id, `bukti/${id}/0-st.pdf`]);
      await db.query("select simpan_realisasi($1, '2027-01-10', null, null, true)", [id]);
    });
    await as(db, U.sekretariat, () => db.query("select periksa_langkah($1, null, 'Format data belum dilampirkan', false)", [id]));
    assert.equal((await one(db, "select status from v_langkah where id = $1", [id]))!.status, "dikembalikan");
    const pesan = await rows(db, "select pesan from notifikasi where penerima = $1 and jenis = 'pengembalian'", [U.operatorDkp]);
    assert.match(String(pesan[0].pesan), /Format data belum dilampirkan/);
    await as(db, U.operatorDkp, async () => {
      await db.query("insert into bukti (langkah_id, slot, nama, path) values ($1, 1, 'format.pdf', $2)", [id, `bukti/${id}/1-format.pdf`]);
      await db.query("select simpan_realisasi($1, '2027-01-10', null, 'Dilengkapi', true)", [id]);
    });
    const r = await one(db, "select status, kecepatan from realisasi where langkah_id = $1", [id]);
    assert.deepEqual([r!.status, r!.kecepatan], ["diajukan", 100]);
  });

  it("Kepala OPD mengajukan semua isian yang siap", async () => {
    const id = Number((await one(db, "select id from langkah where kode = '1.3.1'"))!.id);
    await as(db, U.operatorDkp, async () => {
      await db.query("insert into bukti (langkah_id, slot, nama, path) values ($1, 0, 'pohon.pdf', $2)", [id, `bukti/${id}/0-pohon.pdf`]);
      await db.query("select simpan_realisasi($1, '2027-01-09', null, null, false)", [id]);
    });
    await assert.rejects(as(db, U.operatorDkp, () => db.query("select ajukan_semua_siap()")), /Kepala OPD/);
    const n = await as(db, U.kepalaDkp, () => one(db, "select ajukan_semua_siap() n"));
    assert.equal(n!.n, 1);
    const riwayat = await one(db, "select peran from riwayat where langkah_id = $1", [id]);
    assert.equal(riwayat!.peran, "Kepala OPD");
  });

  it("merekap nilai dan membuka peringkat untuk OPD bila diizinkan", async () => {
    const rekap = await as(db, U.ketua, () => rows(db, "select * from rekap_nilai() where dimensi = 1"));
    assert.equal(rekap.length, 1);
    assert.equal(rekap[0].n_terverifikasi, 1);
    assert.ok(Number(rekap[0].n_dinilai) >= 1);
    const lain = await as(db, U.operatorBappeda, () => rows(db, "select * from rekap_nilai()"));
    assert.equal(lain.length, 0);
    await as(db, U.sekretariat, () => db.query("update pengaturan set peringkat_untuk_opd = true where id"));
    const terbuka = await as(db, U.operatorBappeda, () => rows(db, "select * from rekap_nilai()"));
    assert.ok(terbuka.length > 0);
    await assert.rejects(
      as(db, U.operatorBappeda, () => db.query("update pengaturan set peringkat_untuk_opd = false where id").then((r) => {
        if (!r.affectedRows) throw new Error("row-level security");
      })),
      /row-level security/,
    );
  });

  it("membatasi rekomendasi koordinator pada dimensinya", async () => {
    await as(db, U.koord2, () => db.query("select rekomendasi_langkah($1, 'Percepat input SIPD')", [langkahD2]));
    assert.equal((await one(db, "select rekomendasi from v_langkah where id = $1", [langkahD2]))!.rekomendasi, "Percepat input SIPD");
    await assert.rejects(as(db, U.koord2, () => db.query("select rekomendasi_langkah($1, 'x')", [langkah])), /koordinator dimensi ini/);
    await as(db, U.koord2, () =>
      db.query("insert into masalah (periode_id, dimensi, judul, lintas_sektor) values (periode_aktif(), 2, 'Anggaran kas terlambat', true)"),
    );
    await assert.rejects(
      as(db, U.koord2, () => db.query("insert into masalah (periode_id, dimensi, judul) values (periode_aktif(), 3, 'Bukan dimensinya')")),
      /row-level security/,
    );
    const rapat = await as(db, U.koord2, () =>
      one(db, "insert into rapat (periode_id, dimensi, masalah_id, tanggal, opd_ids) select periode_aktif(), 2, id, '2027-07-05', array[(select id from opd where kode = 'DKP')] from masalah returning id"),
    );
    assert.ok((await notif(db, U.sekretariat)).includes("rapat"));
    await as(db, U.sekretariat, () => db.query("update rapat set undangan_terkirim = '2027-07-01' where id = $1", [rapat!.id]));
    assert.ok((await notif(db, U.operatorDkp)).includes("rapat"));
  });

  it("mengalirkan rekomendasi lewat Ketua sampai keputusan Bupati", async () => {
    const pesan = await as(db, U.koord2, () =>
      one(db, "select kirim_pesan('rekomendasi', 'Percepatan anggaran kas', 'Usul rapat TAPD khusus', 2, 'Segera') id"),
    );
    assert.ok((await notif(db, U.ketua)).includes("pesan"));
    await assert.rejects(as(db, U.koord2, () => db.query("select kirim_pesan('rekomendasi', 'x', 'y', 3)")), /koordinator dimensi ini/);
    await assert.rejects(as(db, U.bupati, () => db.query("select putuskan_pesan($1, 'Setujui', null)", [pesan!.id])), /tidak sedang menunggu/);
    await as(db, U.ketua, () => db.query("select disposisi_pesan($1, 'Teruskan kepada Bupati', 'Mohon arahan')", [pesan!.id]));
    assert.ok((await notif(db, U.bupati)).includes("disposisi"));
    await as(db, U.bupati, () => db.query("select putuskan_pesan($1, 'Setujui dengan catatan', 'Libatkan Inspektorat')", [pesan!.id]));
    const p = await one(db, "select keputusan, pemutus_label, pengirim_label from pesan where id = $1", [pesan!.id]);
    assert.deepEqual([p!.keputusan, p!.pemutus_label, p!.pengirim_label], ["Setujui dengan catatan", "Bupati", "Koordinator Dimensi 2 · Kaban Keuangan"]);
    assert.ok((await notif(db, U.koord2)).includes("keputusan"));

    const a = await as(db, U.ketua, () =>
      one(db, "insert into arahan (periode_id, pesan_id, penerima, penerima_opd, isi, tenggat) values (periode_aktif(), $1, 'opd', (select id from opd where kode = 'DKP'), 'Input anggaran kas minggu ini', '2027-07-07') returning id", [pesan!.id]),
    );
    assert.ok((await notif(db, U.kepalaDkp)).includes("arahan"));
    const lihat = await as(db, U.operatorDkp, () => rows(db, "select id from arahan"));
    assert.equal(lihat.length, 1);
    assert.equal((await as(db, U.operatorBappeda, () => rows(db, "select id from arahan"))).length, 0);
    await assert.rejects(as(db, U.operatorDkp, () => db.query("select tandai_arahan($1, true)", [a!.id])), /bukan penerima/);
    await as(db, U.kepalaDkp, () => db.query("select tandai_arahan($1, true)", [a!.id]));
    assert.equal((await one(db, "select selesai from arahan where id = $1", [a!.id]))!.selesai, true);
    await assert.rejects(
      as(db, U.koord2, () => db.query("insert into arahan (penerima, isi, tenggat) values ('sekretariat', 'x', '2027-07-01')")),
      /row-level security/,
    );
  });

  it("mengirim draf laporan Sekretariat melalui Sekretaris Tim", async () => {
    const d = await as(db, U.sekretariat, async () => {
      const draf = await one(db, "insert into draf_laporan (periode_id, jenis, periode_label, judul, ringkasan, dibuat_oleh) values (periode_aktif(), 'Laporan berkala', 'Triwulan II 2027', 'Laporan TW II', array['Nilai kabupaten 60.'], auth.uid()) returning id");
      await db.query("insert into lampiran (pemilik_jenis, pemilik_id, nama, path) values ('draf_laporan', $1, 'lap.pdf', $2)", [draf!.id, `lampiran/${U.sekretariat}/a-lap.pdf`]);
      return draf;
    });
    assert.ok((await notif(db, U.sekretaris)).includes("laporan"));
    await assert.rejects(as(db, U.sekretariat, () => db.query("select kirim_draf_laporan($1, 'x', 'y')", [d!.id])), /Hanya Sekretaris/);
    const pesan = await as(db, U.sekretaris, () => one(db, "select kirim_draf_laporan($1, 'Laporan TW II final', 'Bina 3 OPD') id", [d!.id]));
    const p = await one(db, "select jenis, judul, isi from pesan where id = $1", [pesan!.id]);
    assert.equal(p!.judul, "Laporan berkala: Laporan TW II final");
    assert.match(String(p!.isi), /Rekomendasi: Bina 3 OPD/);
    assert.equal((await one(db, "select count(*)::int n from lampiran where pemilik_jenis = 'pesan' and pemilik_id = $1", [pesan!.id]))!.n, 1);
  });

  it("membatasi monev dan mencatat log audit", async () => {
    await as(db, U.sekretariat, () =>
      db.query("insert into monev_triwulan (periode_id, triwulan, opd_id, anggaran, fisik) values (periode_aktif(), 2, 1, 40, 45)"),
    );
    await as(db, U.sekretaris, () => db.query("update monev_triwulan set catatan = 'Fisik tertinggal' where opd_id = 1"));
    await assert.rejects(as(db, U.sekretaris, () => db.query("update monev_triwulan set fisik = 90 where opd_id = 1")), /diisi Sekretariat/);
    const audit = await as(db, U.sekretariat, () => rows(db, "select entitas, aksi from log_audit where entitas = 'realisasi'"));
    assert.ok(audit.length >= 5);
    assert.equal((await as(db, U.operatorDkp, () => rows(db, "select id from log_audit"))).length, 0);
    const hapus = await as(db, U.sekretariat, () => db.query("delete from log_audit"));
    assert.equal(hapus.affectedRows, 0);
  });

  it("mengimpor lalu menyetujui rencana aksi OPD", async () => {
    const ra = await as(db, U.sekretariat, () =>
      one(db, "insert into rencana_aksi (opd_id, periode_id, sumber) values ((select id from opd where kode = 'BAPPEDA'), periode_aktif(), 'Form.xlsx') returning id"));
    const id = Number(ra!.id);
    const tambah = "insert into langkah (rencana_aksi_id, dimensi, kegiatan, kode, uraian, sumber_bukti, batas) values ($1, 1, '1.1 Renja', $2, 'Membentuk tim', '{SK tim}', '2027-12-31')";
    await as(db, U.sekretariat, () => db.query(tambah, [id, "1.1.1"]));
    const isi = "select simpan_realisasi((select id from langkah where rencana_aksi_id = $1), '2027-06-01', null, null, false)";
    await assert.rejects(as(db, U.operatorBappeda, () => db.query(isi, [id])), /tidak dapat diisi/, "draf belum bisa diisi OPD");
    await assert.rejects(as(db, U.sekretariat, () => db.query("update rencana_aksi set status = 'disetujui' where id = $1", [id])), /row-level security/);
    await assert.rejects(as(db, U.operatorBappeda, () => db.query("select setujui_rencana_aksi($1)", [id])), /Hanya Sekretariat/);
    await as(db, U.sekretariat, () => db.query("select setujui_rencana_aksi($1)", [id]));
    const v = await as(db, U.sekretariat, () => one(db, "select status, n_langkah from v_rencana_aksi where id = $1", [id]));
    assert.deepEqual([v!.status, v!.n_langkah], ["disetujui", 1]);
    await assert.rejects(as(db, U.sekretariat, () => db.query(tambah, [id, "1.1.2"])), /row-level security/, "rencana disetujui terkunci");
    await as(db, U.operatorBappeda, () => db.query(isi, [id]));
  });

  it("mengirim peringatan batas waktu sekali per tahap", async () => {
    await db.query("update pengaturan set tanggal_acuan = '2027-09-24' where id");
    const n1 = await as(db, U.operatorBappeda, () => one(db, "select kirim_notifikasi_tenggat() n"));
    assert.ok(Number(n1!.n) > 0);
    const n2 = await as(db, U.operatorBappeda, () => one(db, "select kirim_notifikasi_tenggat() n"));
    assert.equal(n2!.n, 0);
    await assert.rejects(as(db, U.operatorDkp, () => db.query("select kirim_notif(array[$1]::uuid[], 'x', 'spam', null)", [U.ketua])), /permission denied/);
  });

  it("mengunci periode setelah Ketua menetapkan hasil evaluasi", async () => {
    await assert.rejects(as(db, U.sekretaris, () => db.query("select tetapkan_evaluasi(periode_aktif())")), /Hanya Ketua/);
    const n = await as(db, U.ketua, () => one(db, "select tetapkan_evaluasi(periode_aktif()) n"));
    assert.equal(n!.n, 14);
    const dkp = await one(db, "select h.nilai, h.kategori, h.peringkat from hasil_evaluasi h join opd o on o.id = h.opd_id where o.kode = 'DKP'");
    assert.ok(dkp!.nilai !== null && dkp!.peringkat === 1);
    assert.equal((await one(db, "select status from periode"))!.status, "dikunci");
    const id = Number((await one(db, "select id from langkah where kode = '1.2.1'"))!.id);
    await assert.rejects(as(db, U.sekretariat, () => db.query("select periksa_langkah($1, 100, null, true)", [id])), /dikunci/);
    await assert.rejects(as(db, U.sekretariat, () => db.query("update periode set status = 'dibuka'")), /dikunci/);
    await assert.rejects(
      as(db, U.operatorDkp, () => db.query("select simpan_realisasi((select id from langkah where kode = '1.4.1'), '2027-01-01', null, null, false)")),
      /tidak dapat diisi/,
    );
  });
});
