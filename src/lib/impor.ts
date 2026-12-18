// Impor Form KSKK OPD (F3.1) dan ekspor instrumen/rekap (F14.1, F14.2).
// Lembar dimensi memakai kolom A–I: No, Langkah, Variabel, Sumber bukti, Batas waktu, Target ketepatan,
// Realisasi waktu, Realisasi bukti, Keterangan. Baris kelompok berkode dua tingkat (1.1), langkah tiga tingkat (1.1.1).

import { kategori, type Dimensi, type Langkah, type NilaiOpd, type Opd, STL } from "./kskk";
import type { Cell, LembarBaca, Sheet } from "./xlsx";

export interface BarisImpor {
  lembar: string; baris: number; dimensi: number; kegiatan: string; kode: string; uraian: string; variabel: string;
  sumber_bukti: string[]; batas: string | null; target: string; galat: string[]; peringatan: string[];
}

/** Lembar Form OPD ke dimensi. SPIP/APIP -> 8, Pelaporan/LPJ -> 9, Sampul/Rekap dilewati. */
export function petaDimensi(nama: string): number | null {
  const t = nama.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const ada = (...k: string[]) => t.some((x) => k.some((y) => x.startsWith(y)));
  if (ada("sampul", "rekap", "petunjuk", "cover")) return null;
  if (ada("spip", "apip", "pengawasan", "inspektorat")) return 8;
  if (ada("pelaporan", "lpj", "pertanggungjawaban", "laporan")) return 9;
  if (ada("pad", "pendapatan")) return 7;
  if (ada("bmd", "aset") || (ada("barang") && ada("milik"))) return 6;
  if (ada("asn", "kepegawaian", "sdm")) return 5;
  if (ada("pelayanan", "layanan")) return 4;
  if (ada("pbj", "pengadaan")) return 3;
  if (t.some((x) => x.includes("anggaran"))) return 2;
  if (ada("perencanaan", "data")) return 1;
  const n = t.map(Number).find((x) => x >= 1 && x <= 9);
  return n ?? null;
}

const HARI = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const kabisat = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const BULAN: Record<string, number> = {
  jan: 1, januari: 1, feb: 2, februari: 2, mar: 3, maret: 3, apr: 4, april: 4, mei: 5, jun: 6, juni: 6, jul: 7, juli: 7,
  agu: 8, agt: 8, agustus: 8, sep: 9, september: 9, okt: 10, oktober: 10, nov: 11, november: 11, des: 12, desember: 12,
};

/** Membaca tanggal dari sel. Mengembalikan [yyyy-mm-dd | null, catatan]. Tanggal melewati akhir bulan dikoreksi. */
export function parseTanggal(v: string): [string | null, string | null] {
  const s = v.trim();
  if (!s) return [null, "Batas waktu kosong"];
  let y: number, m: number, d: number;
  let r: RegExpExecArray | null;
  if (/^\d+(\.\d+)?$/.test(s) && Number(s) > 20000 && Number(s) < 80000) {
    const t = new Date(Math.round((Number(s) - 25569) * 864e5));
    return [t.toISOString().slice(0, 10), null];
  } else if ((r = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) {
    [y, m, d] = [Number(r[1]), Number(r[2]), Number(r[3])];
  } else if ((r = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s))) {
    [d, m, y] = [Number(r[1]), Number(r[2]), Number(r[3])];
  } else if ((r = /^(\d{1,2})\s+([a-z]+)\.?\s+(\d{4})$/i.exec(s)) && BULAN[r[2].toLowerCase()]) {
    [d, m, y] = [Number(r[1]), BULAN[r[2].toLowerCase()], Number(r[3])];
  } else return [null, `Tanggal "${s}" tidak dikenali`];
  if (m < 1 || m > 12 || d < 1 || d > 31) return [null, `Tanggal "${s}" tidak valid`];
  const maks = m === 2 && kabisat(y) ? 29 : HARI[m - 1];
  const iso = (dd: number) => `${y}-${String(m).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
  if (d > maks) return [iso(maks), `Tanggal "${s}" tidak ada, dikoreksi menjadi ${maks}/${m}/${y}. Periksa kembali.`];
  return [iso(d), null];
}

const KODE3 = /^\d+(\.\d+){2,}\.?$/;
const KODE2 = /^\d+\.\d+\.?$/;
const KELOMPOK = /^(\d+\.\d+)\.?\s+(\S.*)$/;

interface Kolom { kode: number; uraian: number; variabel: number; bukti: number; batas: number; target: number }
function cariKolom(rows: string[][]): [number, Kolom] {
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    const r = rows[i].map((c) => (c ?? "").toLowerCase());
    const batas = r.findIndex((c) => /batas/.test(c) && !/realisasi/.test(c));
    if (batas < 0) continue;
    const cari = (re: RegExp, alt: number) => {
      const k = r.findIndex((c) => re.test(c) && !/realisasi/.test(c));
      return k >= 0 ? k : alt;
    };
    return [i, {
      kode: cari(/^(no|kode)/, 0), uraian: cari(/langkah|kegiatan|tahap|uraian/, 1), variabel: cari(/variabel|sub indikator/, 2),
      bukti: cari(/sumber|bukti/, 3), batas, target: cari(/target|ketepatan/, 5),
    }];
  }
  return [-1, { kode: 0, uraian: 1, variabel: 2, bukti: 3, batas: 4, target: 5 }];
}

/** Mengurai buku kerja Form KSKK menjadi baris langkah beserta galat dan peringatan validasi. */
export function uraiForm(sheets: LembarBaca[]): { baris: BarisImpor[]; dilewati: string[] } {
  const baris: BarisImpor[] = [];
  const dilewati: string[] = [];
  for (const sh of sheets) {
    const dim = petaDimensi(sh.name);
    if (dim == null) { dilewati.push(sh.name); continue; }
    const [h, k] = cariKolom(sh.rows);
    let kegiatan = "";
    for (let i = h + 1; i < sh.rows.length; i++) {
      const r = sh.rows[i].map((c) => (c ?? "").replace(/\s+/g, " ").trim());
      const kode = r[k.kode] ?? "";
      const pertama = r.find(Boolean) ?? "";
      if (KODE3.test(kode)) {
        const [batas, catBatas] = parseTanggal(r[k.batas] ?? "");
        const b: BarisImpor = {
          lembar: sh.name, baris: i + 1, dimensi: dim, kegiatan: kegiatan || `Dimensi ${dim}`, kode: kode.replace(/\.$/, ""),
          uraian: r[k.uraian] ?? "", variabel: r[k.variabel] ?? "",
          sumber_bukti: (r[k.bukti] ?? "").split(";").map((x) => x.trim()).filter(Boolean),
          batas, target: r[k.target] ?? "", galat: [], peringatan: [],
        };
        if (!b.uraian) b.galat.push("Uraian langkah kosong");
        if (!batas) b.galat.push(catBatas ?? "Batas waktu kosong");
        else if (catBatas) b.peringatan.push(catBatas);
        if (!b.sumber_bukti.length) b.peringatan.push("Sumber bukti kosong; satu slot bukti umum dipakai");
        baris.push(b);
      } else if (KODE2.test(kode) && r[k.uraian]) {
        kegiatan = `${kode.replace(/\.$/, "")} ${r[k.uraian]}`;
      } else if (KELOMPOK.test(pertama)) {
        const m = KELOMPOK.exec(pertama)!;
        kegiatan = `${m[1]} ${m[2]}`;
      }
    }
  }
  const seen = new Map<string, BarisImpor>();
  for (const b of baris) {
    const key = `${b.dimensi}|${b.kode}`;
    const prev = seen.get(key);
    if (prev) b.peringatan.push(`Kode ${b.kode} ganda (juga di baris ${prev.baris} "${prev.kegiatan}")`);
    else seen.set(key, b);
  }
  return { baris, dilewati };
}

const NAMA_LEMBAR = ["1_Perencanaan", "2_Penganggaran", "3_PBJ", "4_Pelayanan_Publik", "5_Manajemen_ASN", "6_BMD", "7_PAD", "8_APIP", "9_Pelaporan"];
const KEPALA = ["No", "Langkah / kegiatan", "Variabel / sub indikator", "Sumber bukti (pisahkan dengan ;)", "Batas waktu", "Target ketepatan", "Realisasi waktu", "Realisasi bukti", "Keterangan / tindak lanjut"];
const LEBAR = [8, 46, 32, 34, 14, 30, 14, 24, 30];

/** Templat Form KSKK kosong, satu lembar per dimensi. */
export function templatForm(dimensi: Dimensi[]): Sheet[] {
  return dimensi.map((d, i) => ({
    name: NAMA_LEMBAR[i] ?? `${d.no}_${d.nama}`,
    widths: LEBAR,
    boldRows: [0, 2, 3],
    rows: [
      [`DIMENSI ${d.no}. ${d.nama.toUpperCase()}`],
      [],
      KEPALA,
      [`${d.no}.1`, "NAMA KEGIATAN"],
      [`${d.no}.1.1`, "Uraian langkah", "Variabel", "Dokumen A; Dokumen B", "31/01/2027", "Target ketepatan"],
    ],
  }));
}

/** Instrumen monev per OPD sesuai format A–I ditambah kolom status dan nilai (F14.1). */
export function lembarInstrumen(opd: Opd, dimensi: Dimensi[], langkah: Langkah[], nilai: NilaiOpd | undefined): Sheet[] {
  const rekap: Sheet = {
    name: "Rekap",
    widths: [10, 44, 14, 18],
    rows: [
      [`Instrumen Monev KSKK ${opd.nama}`], [],
      ["Dimensi", "Nama", "Nilai", "Kategori"],
      ...dimensi.map((d): Cell[] => {
        const v = nilai?.dims[d.no] ?? null;
        return [d.no, d.nama, v == null ? "" : Math.round(v * 100) / 100, v == null ? "Belum ada nilai" : kategori(v)[0]];
      }),
      [],
      ["", "Nilai KSKK OPD", nilai?.total == null ? "" : Math.round(nilai.total * 100) / 100, kategori(nilai?.total)[0]],
    ],
    boldRows: [0, 2, dimensi.length + 4],
  };
  const per = dimensi.map((d, i): Sheet => {
    const rows: Cell[][] = [[`DIMENSI ${d.no}. ${d.nama.toUpperCase()}`], [], [...KEPALA, "Status", "Kecepatan", "Ketepatan", "Nilai"]];
    const bold = [0, 2];
    let g = "";
    for (const l of langkah.filter((x) => x.dimensi === d.no)) {
      if (l.kegiatan !== g) { g = l.kegiatan; bold.push(rows.length); rows.push(["", g]); }
      rows.push([l.kode, l.uraian, l.variabel, l.sumber_bukti.join("; "), l.batas, l.target, l.tanggal ?? "",
        `${l.n_bukti} dari ${l.n_slot} bukti`, l.keterangan ?? "", STL[l.status], l.kecepatan ?? "", l.ketepatan ?? "",
        l.nilai == null ? "" : Number(l.nilai)]);
    }
    return { name: NAMA_LEMBAR[i] ?? `Dimensi ${d.no}`, rows, widths: [...LEBAR, 20, 11, 11, 9], boldRows: bold };
  });
  return [rekap, ...per];
}

/** Rekap nilai seluruh OPD (F14.2). */
export function lembarRekap(opd: Opd[], dimensi: Dimensi[], nilai: Map<number, NilaiOpd>, judul: string): Sheet {
  const urut = opd.map((o) => [o, nilai.get(o.id)?.total ?? null] as const).sort((a, b) => (b[1] ?? -1) - (a[1] ?? -1));
  let rank = 0;
  return {
    name: "Rekap Nilai KSKK",
    widths: [10, 40, ...dimensi.map(() => 8), 10, 16],
    boldRows: [0, 2],
    rows: [
      [judul], [],
      ["Peringkat", "Perangkat daerah", ...dimensi.map((d) => `D${d.no}`), "Nilai", "Kategori"],
      ...urut.map(([o, t]): Cell[] => [
        t == null ? "" : ++rank, o.nama,
        ...dimensi.map((d) => {
          const v = nilai.get(o.id)?.dims[d.no];
          return v == null ? "" : Math.round(v * 100) / 100;
        }),
        t == null ? "" : Math.round(t * 100) / 100, kategori(t)[0],
      ]),
    ],
  };
}
