// Tipe data, aturan nilai (PRD bagian 7), dan format tampilan SI KSKK.

export type Peran = "pengarah" | "ketua" | "sekretaris" | "sekretariat" | "koordinator" | "kepala_opd" | "operator";
export type Status = "belum" | "lewat" | "diajukan" | "dikembalikan" | "diperiksa" | "terverifikasi" | "tidak_berlaku";

export interface Dimensi { no: number; nama: string; koordinator: string }
export interface Opd { id: number; kode: string; nama: string; singkatan: string; kepala: string | null; aktif: boolean }
export interface Periode {
  id: number; tahun: number; nama: string; mulai: string; selesai: string;
  status: "draf" | "dibuka" | "ditutup" | "dikunci";
}
export interface Pengaturan { periode_aktif: number | null; tanggal_acuan: string | null; peringkat_untuk_opd: boolean }
export interface Pengguna {
  id: string; email: string; nama: string; nip: string | null; no_hp: string | null; jabatan: string | null;
  opd_id: number | null; aktif: boolean;
}
export interface PeranPengguna { id: number; pengguna_id: string; peran: Peran; dimensi: number | null }

export interface Langkah {
  id: number; rencana_aksi_id: number; opd_id: number; opd_nama: string; opd_singkatan: string; periode_id: number;
  status_rencana: "draf" | "disetujui"; dimensi: number; kegiatan: string; kode: string; uraian: string; variabel: string;
  sumber_bukti: string[]; batas: string; target: string; referensi: string | null; urut: number;
  tidak_berlaku: boolean; alasan_tidak_berlaku: string | null;
  tanggal: string | null; tautan: string | null; keterangan: string | null; status_isian: string | null;
  usulan: number | null; catatan_periksa: string | null; catatan_kembali: string | null; catatan_sekretaris: string | null;
  kecepatan: number | null; ketepatan: number | null; rekomendasi: string | null; diubah: string | null;
  n_slot: number; n_bukti: number; status: Status; nilai: number | null; sisa_hari: number;
  bukti_kurang: boolean; tanggal_masa_depan: boolean; terlalu_awal: boolean; siap_diajukan: boolean;
}
export interface Bukti { id: number; langkah_id: number; slot: number; nama: string; path: string; ukuran: number; waktu: string }
export interface Riwayat { id: number; langkah_id: number; peran: string; aksi: string; catatan: string | null; waktu: string }
export interface Rekap {
  opd_id: number; dimensi: number; n_langkah: number; n_dinilai: number; jumlah: number; nilai: number | null;
  n_belum: number; n_lewat: number; n_diajukan: number; n_dikembalikan: number; n_diperiksa: number; n_terverifikasi: number;
}
export interface Lampiran { id: number; pemilik_jenis: string; pemilik_id: number; nama: string; path: string; ukuran: number }
export interface Masalah {
  id: number; periode_id: number; dimensi: number; judul: string; opd_ids: number[]; penyebab: string | null;
  tindak_lanjut: string | null; penanggung_jawab: string | null; tenggat: string | null; lintas_sektor: boolean;
  status: "Terbuka" | "Dalam penanganan" | "Selesai"; dibuat: string;
}
export interface Rapat {
  id: number; periode_id: number; dimensi: number; masalah_id: number | null; tanggal: string; tempat: string | null;
  opd_ids: number[]; undangan_terkirim: string | null; notulen: string | null;
}
export interface Pesan {
  id: number; jenis: "rekomendasi" | "laporan" | "arahan_pengarah"; pengirim: string; pengirim_label: string;
  dimensi: number | null; judul: string; isi: string; urgensi: string | null; tenggat: string | null;
  status: "baru" | "didisposisi"; disposisi: string | null; catatan_ketua: string | null; disposisi_pada: string | null;
  keputusan: string | null; catatan_keputusan: string | null; pemutus_label: string | null; keputusan_pada: string | null;
  dibuat: string;
}
export interface Arahan {
  id: number; pesan_id: number | null; penerima: "koordinator" | "sekretaris" | "sekretariat" | "opd";
  penerima_dimensi: number | null; penerima_opd: number | null; isi: string; tenggat: string; selesai: boolean; dibuat: string;
}
export interface DrafLaporan {
  id: number; jenis: string; periode_label: string; judul: string; ringkasan: string[]; analisis: string | null;
  status: "draf" | "dikembalikan" | "terkirim"; catatan_sekretaris: string | null; pesan_id: number | null; dibuat: string;
}
export interface Monev { periode_id: number; triwulan: number; opd_id: number; anggaran: number | null; fisik: number | null; catatan: string | null }
export interface Notifikasi { id: number; jenis: string; pesan: string; tautan: string | null; dibaca: boolean; dibuat: string }

// ---------- Peran dan menu ----------

export const PERAN_LABEL: Record<Peran, string> = {
  pengarah: "Pengarah", ketua: "Ketua Tim", sekretaris: "Sekretaris Tim", sekretariat: "Sekretariat",
  koordinator: "Koordinator dimensi", kepala_opd: "Kepala OPD", operator: "Operator OPD",
};
export const URUT_PERAN: Peran[] = ["pengarah", "ketua", "sekretaris", "sekretariat", "koordinator", "kepala_opd", "operator"];
export const PERAN_TIM: Peran[] = ["pengarah", "ketua", "sekretaris", "sekretariat", "koordinator"];
export const isOpd = (p: Peran) => p === "operator" || p === "kepala_opd";

export const TABS: Record<Peran, [string, string][]> = {
  operator: [["dash", "Dashboard"], ["isi", "Rencana aksi & realisasi"], ["nilai", "Nilai saya"]],
  kepala_opd: [["dash", "Dashboard"], ["isi", "Rencana aksi & realisasi"], ["nilai", "Nilai saya"]],
  koordinator: [["dash", "Dashboard"], ["antre", "Pantauan dimensi"], ["masalah", "Register masalah"], ["koordinasi", "Koordinasi OPD"], ["rekom", "Rekomendasi ke Bupati"], ["rekap", "Rekap dimensi"]],
  sekretariat: [["dash", "Dashboard"], ["verif", "Pemeriksaan berkas"], ["rencana", "Rencana aksi OPD"], ["monev", "Input monev"], ["data", "Pengendalian data"], ["dok", "Keselarasan & kualitas"], ["siklus", "Siklus APBD"], ["rapat", "Dukungan rapat"], ["lapor", "Draf laporan"], ["master", "Master data"]],
  sekretaris: [["dash", "Dashboard"], ["tetap", "Penetapan nilai"], ["monev", "Monev berkala"], ["data", "Pengendalian data"], ["lapor", "Laporan ke Bupati"], ["dok", "Keselarasan & kualitas"], ["siklus", "Siklus APBD"]],
  ketua: [["dash", "Dashboard"], ["kendali", "Ruang kendali"], ["masuk", "Kotak masuk & arahan"], ["dok", "Keselarasan & kualitas"], ["siklus", "Siklus APBD"], ["evaluasi", "Hasil evaluasi"]],
  pengarah: [["dash", "Dashboard"], ["arahan", "Arahan Pengarah"]],
};

// ---------- Status langkah ----------

export const STL: Record<Status, string> = {
  belum: "Belum diisi", lewat: "Lewat batas", diajukan: "Menunggu pemeriksaan", diperiksa: "Menunggu penetapan",
  dikembalikan: "Dikembalikan", terverifikasi: "Terverifikasi", tidak_berlaku: "Tidak berlaku",
};
export const SARINGAN: Status[] = ["lewat", "dikembalikan", "belum", "diajukan", "diperiksa", "terverifikasi"];

// ---------- Tanggal ----------

const BLN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
export const parseYmd = (s: string) => {
  const [a, b, c] = s.slice(0, 10).split("-").map(Number);
  return new Date(a, b - 1, c);
};
export const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** Selisih hari kalender b - a. */
export const days = (a: string, b: string) => Math.round((parseYmd(b).getTime() - parseYmd(a).getTime()) / 864e5);
export const fd = (s: string | null | undefined) => {
  if (!s) return "";
  const d = parseYmd(s);
  return `${d.getDate()} ${BLN[d.getMonth()]} ${d.getFullYear()}`;
};
export const fdt = (s: string | null | undefined) => {
  if (!s) return "";
  const d = new Date(s);
  return `${fd(ymd(d))} ${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`;
};
/** Hari ini menurut WITA (Asia/Makassar). */
export const hariIniWita = () => new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10);

// ---------- Nilai ----------

export const skorKecepatan = (batas: string, tanggal: string) => {
  const l = days(batas, tanggal);
  return l <= 0 ? 100 : l <= 7 ? 50 : 0;
};
export const kecTxt = (batas: string, real: string) => {
  const l = days(batas, real);
  return l <= 0 ? (l === 0 ? "tepat batas" : `${-l} hari lebih awal`) : `${l} hari terlambat`;
};
export const usulanSistem = (terisi: number, slot: number) => (terisi >= slot ? 100 : terisi ? 50 : 0);

export const KATEGORI: [string, string, number][] = [
  ["Sangat Baik", "var(--sb)", 85], ["Baik", "var(--b)", 70], ["Cukup", "var(--c)", 55], ["Kurang", "var(--k)", 40], ["Sangat Kurang", "var(--sk)", -1],
];
export const kategori = (v: number | null | undefined): [string, string] => {
  if (v == null || Number.isNaN(v)) return ["Belum ada nilai", "var(--lns)"];
  const k = KATEGORI.find(([, , min]) => v >= min)!;
  return [k[0], k[1]];
};
export const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
export const r1 = (v: number | null | undefined) =>
  v == null || Number.isNaN(v) ? "–" : (Math.round(v * 10) / 10).toLocaleString("id-ID");

/** Peringatan dini per langkah (F12.3): hijau > 14 hari, kuning 7–14, oranye < 7, merah terlewat. */
export function peringatan(l: Pick<Langkah, "status" | "sisa_hari">): ["hijau" | "kuning" | "oranye" | "merah", string] | null {
  if (!["belum", "lewat", "dikembalikan"].includes(l.status)) return null;
  const s = l.sisa_hari;
  if (s < 0) return ["merah", `lewat ${-s} hari`];
  if (s < 7) return ["oranye", s === 0 ? "hari ini" : `${s} hari lagi`];
  if (s <= 14) return ["kuning", `${s} hari lagi`];
  return ["hijau", `${s} hari lagi`];
}

export interface NilaiOpd { dims: Record<number, number | null>; total: number | null; rows: Rekap[] }
/** Menggabungkan rekap per OPD. Nilai KSKK OPD = rata-rata seluruh nilai langkah yang sudah dinilai. */
export function agregat(rekap: Rekap[]) {
  const by = new Map<number, NilaiOpd>();
  for (const r of rekap) {
    const o = by.get(r.opd_id) ?? { dims: {}, total: null, rows: [] };
    o.dims[r.dimensi] = r.n_dinilai ? Number(r.nilai) : null;
    o.rows.push(r);
    by.set(r.opd_id, o);
  }
  for (const o of by.values()) {
    const n = o.rows.reduce((s, r) => s + r.n_dinilai, 0);
    o.total = n ? o.rows.reduce((s, r) => s + Number(r.jumlah), 0) / n : null;
  }
  return by;
}
export const jumlahStatus = (rows: Rekap[], k: keyof Rekap) => rows.reduce((s, r) => s + Number(r[k] ?? 0), 0);

// ---------- Rujukan tetap ----------

export const DOKUMEN: [string, string][] = [
  ["RPJMD", "RPJPD dan RPJMN"], ["RKPD", "RPJMD"], ["KUA", "RKPD"], ["PPAS", "KUA"], ["RKA Perangkat Daerah", "PPAS"], ["DPA", "RKA Perangkat Daerah"],
];
export const ASPEK = ["Tujuan", "Sasaran", "Indikator kinerja", "Target", "Lokasi", "Kelompok sasaran", "Pagu anggaran", "Sumber pendanaan"];
export const STATUS_ASPEK = ["Belum dinilai", "Sesuai", "Perlu perbaikan", "Tidak sesuai"];
export const TRIWULAN = ["Triwulan I", "Triwulan II", "Triwulan III", "Triwulan IV"];
export const TARGET_FISIK = [25, 50, 75, 100];
export const DISPOSISI = ["Tindak lanjuti oleh koordinator dimensi", "Bahas dalam rapat Tim Pengendali / TAPD", "Teruskan kepada Bupati", "Arsipkan, cukup sebagai informasi"];
export const DISPOSISI_PENGARAH = ["Turunkan sebagai arahan Ketua", "Bahas dalam rapat Tim Pengendali / TAPD", "Arsipkan, cukup sebagai informasi"];
export const KEPUTUSAN = ["Setujui", "Setujui dengan catatan", "Tolak", "Minta kajian lanjutan"];
export const JENIS_ARAHAN_PENGARAH = ["Arahan strategis", "Pembinaan", "Pengawasan", "Rekomendasi kebijakan"];
export const STATUS_MASALAH = ["Terbuka", "Dalam penanganan", "Selesai"] as const;

export const slotBukti = (sumber: string[]) => (sumber.length ? sumber : ["Bukti dokumen"]);
export const ukuranTeks = (b: number) =>
  b >= 1048576 ? `${(b / 1048576).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;
export const amanNamaBerkas = (n: string) => n.normalize("NFKD").replace(/[^\w.\- ]+/g, "").replace(/\s+/g, "_").slice(-80) || "berkas";
export const pesanGalat = (e: unknown) => {
  const m = e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : String(e);
  return m.replace(/^.*?ERROR:\s*/, "");
};
