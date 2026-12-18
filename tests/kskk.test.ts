import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { deflateRawSync } from "node:zlib";
import { parseTanggal, petaDimensi, templatForm, uraiForm } from "../src/lib/impor";
import { agregat, kategori, peringatan, skorKecepatan, usulanSistem, type Rekap } from "../src/lib/kskk";
import { bacaXlsx, unzip, xlsx, zip } from "../src/lib/xlsx";

describe("aturan nilai", () => {
  it("menghitung skor kecepatan 100/50/0", () => {
    assert.equal(skorKecepatan("2027-01-31", "2027-01-31"), 100);
    assert.equal(skorKecepatan("2027-01-31", "2027-01-20"), 100);
    assert.equal(skorKecepatan("2027-01-31", "2027-02-07"), 50);
    assert.equal(skorKecepatan("2027-01-31", "2027-02-08"), 0);
  });
  it("mengusulkan ketepatan dari kelengkapan slot", () => {
    assert.equal(usulanSistem(3, 3), 100);
    assert.equal(usulanSistem(1, 3), 50);
    assert.equal(usulanSistem(0, 3), 0);
  });
  it("menentukan kategori kinerja", () => {
    assert.equal(kategori(85)[0], "Sangat Baik");
    assert.equal(kategori(84.99)[0], "Baik");
    assert.equal(kategori(55)[0], "Cukup");
    assert.equal(kategori(40)[0], "Kurang");
    assert.equal(kategori(39.9)[0], "Sangat Kurang");
    assert.equal(kategori(null)[0], "Belum ada nilai");
  });
  it("memberi warna peringatan dini", () => {
    assert.equal(peringatan({ status: "belum", sisa_hari: 20 })?.[0], "hijau");
    assert.equal(peringatan({ status: "belum", sisa_hari: 14 })?.[0], "kuning");
    assert.equal(peringatan({ status: "belum", sisa_hari: 6 })?.[0], "oranye");
    assert.equal(peringatan({ status: "lewat", sisa_hari: -2 })?.[0], "merah");
    assert.equal(peringatan({ status: "terverifikasi", sisa_hari: -2 }), null);
  });
  it("merata-ratakan nilai OPD per langkah, bukan per dimensi", () => {
    const r = (dimensi: number, n: number, jumlah: number) => ({ opd_id: 1, dimensi, n_dinilai: n, jumlah, nilai: n ? jumlah / n : null }) as Rekap;
    const a = agregat([r(1, 3, 300), r(2, 1, 0), r(3, 0, 0)]).get(1)!;
    assert.equal(a.total, 75);
    assert.equal(a.dims[1], 100);
    assert.equal(a.dims[3], null);
  });
});

describe("impor Form KSKK", () => {
  it("memetakan lembar ke dimensi", () => {
    assert.equal(petaDimensi("1_Perencanaan"), 1);
    assert.equal(petaDimensi("2_Penganggaran"), 2);
    assert.equal(petaDimensi("3_PBJ"), 3);
    assert.equal(petaDimensi("7_SPIP"), 8);
    assert.equal(petaDimensi("8_Pelaporan_LPJ"), 9);
    assert.equal(petaDimensi("Dim.7 Optimalisasi PAD"), 7);
    assert.equal(petaDimensi("6_BMD"), 6);
    assert.equal(petaDimensi("Sampul"), null);
    assert.equal(petaDimensi("Rekap Nilai KSKK"), null);
  });
  it("membaca dan memvalidasi tanggal", () => {
    assert.deepEqual(parseTanggal("30/04/2027"), ["2027-04-30", null]);
    assert.deepEqual(parseTanggal("2027-04-30"), ["2027-04-30", null]);
    assert.deepEqual(parseTanggal("46507"), ["2027-04-30", null]);
    assert.deepEqual(parseTanggal("30 April 2027"), ["2027-04-30", null]);
    const [t, c] = parseTanggal("29/02/2027");
    assert.equal(t, "2027-02-28");
    assert.match(c!, /dikoreksi/);
    assert.equal(parseTanggal("31/13/2027")[0], null);
    assert.equal(parseTanggal("akhir tahun")[0], null);
  });
  it("mengurai kelompok, langkah, galat, dan kode ganda", () => {
    const { baris, dilewati } = uraiForm([
      { name: "Sampul", rows: [["Form KSKK"]] },
      { name: "2_Penganggaran", rows: [
        ["No", "Langkah", "Variabel", "Sumber bukti", "Batas waktu", "Target ketepatan", "Realisasi waktu"],
        ["2.1", "MENYUSUN RKA"],
        ["2.1.1", "Menelaah KUA", "Pemahaman", "KUA-PPAS; notulen", "31/08/2027", "Semua bidang"],
        ["2.1  MENYUSUN RKA PERUBAHAN"],
        ["2.1.1", "Menelaah KUA Perubahan", "", "", "", ""],
      ] },
    ]);
    assert.deepEqual(dilewati, ["Sampul"]);
    assert.equal(baris.length, 2);
    assert.equal(baris[0].kegiatan, "2.1 MENYUSUN RKA");
    assert.deepEqual(baris[0].sumber_bukti, ["KUA-PPAS", "notulen"]);
    assert.equal(baris[0].galat.length, 0);
    assert.equal(baris[1].kegiatan, "2.1 MENYUSUN RKA PERUBAHAN");
    assert.ok(baris[1].galat.includes("Batas waktu kosong"));
    assert.ok(baris[1].peringatan.some((p) => p.includes("ganda")));
  });
});

describe("xlsx", () => {
  it("menulis lalu membaca kembali templat", async () => {
    const dims = [{ no: 1, nama: "Perencanaan dan Data", koordinator: "" }, { no: 2, nama: "Penganggaran", koordinator: "" }];
    const data = xlsx(templatForm(dims));
    const sheets = await bacaXlsx(data);
    assert.deepEqual(sheets.map((s) => s.name), ["1_Perencanaan", "2_Penganggaran"]);
    const { baris } = uraiForm(sheets);
    assert.equal(baris.length, 2);
    assert.equal(baris[1].kode, "2.1.1");
    assert.equal(baris[1].batas, "2027-01-31");
    assert.equal(baris[1].kegiatan, "2.1 NAMA KEGIATAN");
  });
  it("membaca entri deflate dan shared strings seperti keluaran Excel", async () => {
    const t = new TextEncoder();
    const files = {
      "xl/workbook.xml": '<workbook xmlns:r="r"><sheets><sheet name="1_Perencanaan" sheetId="1" r:id="rId1"/></sheets></workbook>',
      "xl/_rels/workbook.xml.rels": '<Relationships><Relationship Id="rId1" Type="ws" Target="worksheets/sheet1.xml"/></Relationships>',
      "xl/sharedStrings.xml": "<sst><si><t>1.1.1</t></si><si><r><t>Membentuk </t></r><r><t>tim &amp; jadwal</t></r></si></sst>",
      "xl/worksheets/sheet1.xml": '<worksheet><sheetData><row r="3"><c r="A3" t="s"><v>0</v></c><c r="B3" t="s"><v>1</v></c><c r="E3"><v>46507</v></c></row></sheetData></worksheet>',
    };
    const raw = zip(Object.entries(files).map(([name, s]) => ({ name, data: t.encode(s) })));
    // Ganti setiap entri dengan versi deflate agar jalur DecompressionStream teruji.
    const entries = await unzip(raw);
    assert.equal(entries.size, 4);
    const deflated = deflateZip(Object.entries(files).map(([name, s]) => ({ name, data: t.encode(s) })));
    const [sheet] = await bacaXlsx(deflated);
    assert.deepEqual(sheet.rows[2].slice(0, 5), ["1.1.1", "Membentuk tim & jadwal", "", "", "46507"]);
  });
});

/** ZIP dengan metode deflate (8), meniru berkas dari Excel. */
function deflateZip(files: { name: string; data: Uint8Array }[]) {
  const stored = zip(files);
  const v = new DataView(stored.buffer);
  const parts: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0, p = 0;
  for (const f of files) {
    const name = Buffer.from(f.name);
    const comp = deflateRawSync(f.data);
    const crc = v.getUint32(p + 14, true);
    p += 30 + name.length + f.data.length;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(8, 8);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(comp.length, 18); local.writeUInt32LE(f.data.length, 22); local.writeUInt16LE(name.length, 26);
    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(8, 10); cd.writeUInt32LE(crc, 16); cd.writeUInt32LE(comp.length, 20);
    cd.writeUInt32LE(f.data.length, 24); cd.writeUInt16LE(name.length, 28); cd.writeUInt32LE(offset, 42);
    parts.push(local, name, comp);
    central.push(cd, name);
    offset += 30 + name.length + comp.length;
  }
  const cdBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cdBuf.length, 12); end.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([...parts, cdBuf, end]));
}
