"use client";
import { useState } from "react";
import { cetak, esc } from "@/lib/cetak";
import {
  ASPEK, avg, days, DOKUMEN, fd, kategori, r1, STATUS_ASPEK, TARGET_FISIK, TRIWULAN,
  type DrafLaporan, type Masalah, type Monev, type Pesan, type Rapat,
} from "@/lib/kskk";
import { ambil, rpc, unggahLampiran, useAksi, useApp, useLoad, useRekap } from "../konteks";
import { IKON_DIMENSI, LampiranInput, LampiranList, LENCANA, Muat, Svg } from "../ui";
import { KartuRapat } from "./koordinator";
import { PesanTerkirim, StatusPesan, urutNilai, useLampiran } from "./bersama";

type Tonggak = { id: number; periode_id: number; urut: number; nama: string; batas: string; sumber: string | null; selesai: string | null };
type Dok = { dokumen: string; ketersediaan: string; keselarasan: string; catatan: string | null };
type Aspek = { opd_id: number; aspek: string; status: string; catatan: string | null };

function useMonev() {
  const { sb, periode } = useApp();
  return useLoad(() => (periode ? ambil<Monev[]>(sb.from("monev_triwulan").select("*").eq("periode_id", periode.id)) : Promise.resolve([])), [periode?.id]);
}
function useTonggak() {
  const { sb, periode } = useApp();
  return useLoad(() => (periode ? ambil<Tonggak[]>(sb.from("tonggak_siklus").select("*").eq("periode_id", periode.id).order("urut")) : Promise.resolve([])), [periode?.id]);
}

/** Isian yang disimpan saat kehilangan fokus (onBlur) bila nilainya berubah. */
function IsianSimpan({ v, simpan, disabled, angka, label, placeholder, style }: {
  v: string | number | null; simpan: (x: string) => void; disabled?: boolean; angka?: boolean; label: string; placeholder?: string; style?: React.CSSProperties;
}) {
  const awal = v == null ? "" : String(v);
  return (
    <input key={awal} defaultValue={awal} disabled={disabled} aria-label={label} placeholder={placeholder} style={style}
      type={angka ? "number" : "text"} min={angka ? 0 : undefined} max={angka ? 100 : undefined} step={angka ? "0.01" : undefined}
      onBlur={(e) => { if (e.target.value !== awal) simpan(e.target.value); }} />
  );
}

export function Monev() {
  const { sb, role, periode, opdAktif, terkunci, toast } = useApp();
  const [data, err] = useMonev();
  const { nilai } = useRekap();
  const [tw, setTw] = useState(() => Math.min(3, Math.max(0, Math.floor(new Date().getMonth() / 3))));
  const [busy, run] = useAksi();
  if (!periode) return <p>Periode aktif belum diatur.</p>;
  if (!data) return <Muat err={err} />;
  const stf = role === "sekretariat" && !terkunci;
  const tg = TARGET_FISIK[tw];
  const d = new Map(data.filter((m) => m.triwulan === tw + 1).map((m) => [m.opd_id, m]));
  const simpan = (opd: number, f: "anggaran" | "fisik" | "catatan", x: string) => {
    let val: number | string | null = x.trim() || null;
    if (f !== "catatan" && val != null) {
      const n = Number(String(val).replace(",", "."));
      if (Number.isNaN(n) || n < 0 || n > 100) return toast("Persentase harus 0 sampai 100.");
      val = n;
    }
    run(() => ambil(sb.from("monev_triwulan").upsert({ periode_id: periode.id, triwulan: tw + 1, opd_id: opd, [f]: val }, { onConflict: "periode_id,triwulan,opd_id" })), "Tersimpan.");
  };
  const filled = opdAktif.filter((o) => d.get(o.id)?.fisik != null);
  const below = filled.filter((o) => Number(d.get(o.id)!.fisik) - tg < -10);
  const batasTw = `${periode.tahun}-${["03-31", "06-30", "09-30", "12-31"][tw]}`;
  return (
    <>
      <div className="row" style={{ alignItems: "flex-end", marginBottom: 12 }}>
        <div><h2>Monev berkala pelaksanaan APBD</h2>
          <p className="sm mut" style={{ margin: "6px 0 0" }}>Ketercapaian kinerja, efektivitas, efisiensi, dan kesesuaian rencana dengan pelaksanaan. Sekretariat mengisi realisasi; Sekretaris Tim dan Sekretariat mengisi catatan.</p></div>
        <span className="sp" />
        <div style={{ width: 220 }}><label htmlFor="mtw" style={{ marginTop: 0 }}>Periode</label>
          <select id="mtw" value={tw} onChange={(e) => setTw(Number(e.target.value))}>{TRIWULAN.map((t, i) => <option key={t} value={i}>{t} {periode.tahun}</option>)}</select></div>
      </div>
      <div className="kpis mb">
        <div><div className="sm mut">Rata-rata realisasi fisik</div><div className="big">{filled.length ? r1(avg(filled.map((o) => Number(d.get(o.id)!.fisik)))) : "–"}<span style={{ fontSize: ".4em" }}>%</span></div><b>target {TRIWULAN[tw]} {tg}%</b></div>
        <div><div className="sm mut">Rata-rata realisasi anggaran</div><div className="n">{filled.length ? r1(avg(filled.map((o) => Number(d.get(o.id)!.anggaran ?? 0)))) : "–"}%</div></div>
        <div><div className="sm mut">OPD tertinggal &gt; 10 poin</div><div className="n" style={{ color: below.length ? "var(--ac)" : "var(--ink)" }}>{below.length}</div><div className="sm mut">dari {filled.length} OPD yang dilaporkan</div></div>
        <div><div className="sm mut">Batas laporan periode</div><div className="n" style={{ fontSize: 26 }}>{fd(batasTw)}</div></div>
      </div>
      <div className="pn scroll tb">
        <table>
          <thead><tr><th>Perangkat daerah</th><th>Realisasi anggaran %</th><th>Realisasi fisik %</th><th>Deviasi fisik vs target</th><th>Efisiensi</th><th>Nilai KSKK</th><th>Catatan</th></tr></thead>
          <tbody>
            {opdAktif.map((o) => {
              const x = d.get(o.id);
              const fis = x?.fisik == null ? null : Number(x.fisik);
              const ang = x?.anggaran == null ? null : Number(x.anggaran);
              const dev = fis == null ? null : Math.round((fis - tg) * 100) / 100;
              const eff = fis != null && ang != null ? fis - ang : null;
              const v = nilai.get(o.id)?.total;
              return (
                <tr key={o.id}>
                  <td>{o.nama}</td>
                  <td><IsianSimpan angka v={ang} disabled={!stf || busy} label={`Realisasi anggaran ${o.nama}`} simpan={(s) => simpan(o.id, "anggaran", s)} style={{ width: 96 }} /></td>
                  <td><IsianSimpan angka v={fis} disabled={!stf || busy} label={`Realisasi fisik ${o.nama}`} simpan={(s) => simpan(o.id, "fisik", s)} style={{ width: 96 }} /></td>
                  <td className="sc" style={{ color: dev == null ? "var(--mut)" : dev < -10 ? "var(--ac)" : dev < 0 ? "var(--c)" : "var(--sb)" }}>{dev == null ? "–" : `${dev > 0 ? "+" : ""}${r1(dev)}`}</td>
                  <td className="sm">{eff == null ? "–" : eff < -5 ? <b style={{ color: "var(--c)" }}>Anggaran mendahului fisik</b> : eff > 5 ? "Fisik mendahului anggaran" : "Seimbang"}</td>
                  <td><span className="sc" style={{ color: kategori(v)[1] }}>{r1(v)}</span></td>
                  <td><IsianSimpan v={x?.catatan ?? null} disabled={terkunci || busy || !["sekretariat", "sekretaris"].includes(role)} label={`Catatan ${o.nama}`} placeholder="Temuan / tindak lanjut" simpan={(s) => simpan(o.id, "catatan", s)} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function Dok() {
  const { sb, role, periode, opdAktif, terkunci } = useApp();
  const [data, err] = useLoad(async () => {
    if (!periode) return null;
    const [dok, asp] = await Promise.all([
      ambil<Dok[]>(sb.from("keselarasan_dokumen").select("*").eq("periode_id", periode.id)),
      ambil<Aspek[]>(sb.from("kualitas_aspek").select("*").eq("periode_id", periode.id)),
    ]);
    return { dok, asp };
  }, [periode?.id]);
  const [opd, setOpd] = useState(0);
  const [busy, run] = useAksi();
  if (!periode) return <p>Periode aktif belum diatur.</p>;
  if (!data) return <Muat err={err} />;
  const ro = role !== "sekretariat" || terkunci || busy;
  const qopd = opd || opdAktif[0]?.id;
  const dok = new Map(data.dok.map((x) => [x.dokumen, x]));
  const asp = (o: number, a: string) => data.asp.find((x) => x.opd_id === o && x.aspek === a);
  const ubahDok = (dokumen: string, f: string, v: string) =>
    run(() => ambil(sb.from("keselarasan_dokumen").upsert({ periode_id: periode.id, dokumen, [f]: f === "catatan" ? v.trim() || null : v }, { onConflict: "periode_id,dokumen" })), "Tersimpan.");
  const ubahAsp = (aspek: string, f: string, v: string) =>
    run(() => ambil(sb.from("kualitas_aspek").upsert({ periode_id: periode.id, opd_id: qopd, aspek, [f]: f === "catatan" ? v.trim() || null : v }, { onConflict: "periode_id,opd_id,aspek" })), "Tersimpan.");
  return (
    <>
      <h2>Keselarasan dokumen perencanaan dan penganggaran</h2>
      <p className="sm mut" style={{ margin: "6px 0 12px" }}>Setiap dokumen dicek terhadap dokumen acuannya sesuai Permendagri 86/2017. Status diisi Sekretariat (bersama Bappeda), lalu dikawal Ketua.</p>
      <div className="pn tb">
        <table className="stack">
          <thead><tr><th>Dokumen</th><th>Ketersediaan</th><th>Acuan</th><th>Keselarasan</th><th>Catatan</th></tr></thead>
          <tbody>
            {DOKUMEN.map(([n, ac]) => {
              const x = dok.get(n);
              return (
                <tr key={n}>
                  <td><b>{n}</b></td>
                  <td><select disabled={ro} aria-label={`Ketersediaan ${n}`} value={x?.ketersediaan ?? "Belum dicek"} onChange={(e) => ubahDok(n, "ketersediaan", e.target.value)}>
                    {["Belum dicek", "Tersedia", "Belum tersedia"].map((o) => <option key={o}>{o}</option>)}</select></td>
                  <td>{ac}</td>
                  <td><select disabled={ro} aria-label={`Keselarasan ${n}`} value={x?.keselarasan ?? "Belum dicek"} onChange={(e) => ubahDok(n, "keselarasan", e.target.value)}>
                    {["Belum dicek", "Selaras", "Perlu penyesuaian"].map((o) => <option key={o}>{o}</option>)}</select></td>
                  <td><IsianSimpan v={x?.catatan ?? null} disabled={ro} label={`Catatan ${n}`} placeholder="Bagian yang belum selaras" simpan={(s) => ubahDok(n, "catatan", s)} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <h2 style={{ marginTop: 32 }}>Kualitas perencanaan dan penganggaran per OPD</h2>
      <p className="sm mut" style={{ margin: "6px 0 12px" }}>Delapan aspek program, kegiatan, dan subkegiatan.</p>
      <div className="grid2 nt">
        <div className="pn">
          <label htmlFor="qopd" style={{ marginTop: 0 }}>Perangkat daerah</label>
          <select id="qopd" value={qopd} onChange={(e) => setOpd(Number(e.target.value))}>{opdAktif.map((o) => <option key={o.id} value={o.id}>{o.nama}</option>)}</select>
          <table style={{ marginTop: 12 }}><tbody>
            {ASPEK.map((a) => {
              const x = asp(qopd, a);
              return (
                <tr key={`${qopd}-${a}`}>
                  <td><b>{a}</b></td>
                  <td>
                    <select disabled={ro} aria-label={a} value={x?.status ?? STATUS_ASPEK[0]} onChange={(e) => ubahAsp(a, "status", e.target.value)}>{STATUS_ASPEK.map((o) => <option key={o}>{o}</option>)}</select>
                    <IsianSimpan v={x?.catatan ?? null} disabled={ro} label={`Catatan ${a}`} placeholder="Catatan" simpan={(s) => ubahAsp(a, "catatan", s)} style={{ marginTop: 6 }} />
                  </td>
                </tr>
              );
            })}
          </tbody></table>
        </div>
        <div className="pn">
          <h3 style={{ marginBottom: 10 }}>Ringkasan seluruh OPD</h3>
          <div className="bars">
            {opdAktif.map((o) => {
              const c: Record<string, number> = {};
              ASPEK.forEach((a) => { const s = asp(o.id, a)?.status ?? STATUS_ASPEK[0]; c[s] = (c[s] || 0) + 1; });
              return (
                <div key={o.id} className={`bar ${o.id === qopd ? "me" : ""}`}>
                  <span className="l">{o.nama}</span>
                  <span className="t">{([["Sesuai", "var(--sb)"], ["Perlu perbaikan", "var(--c)"], ["Tidak sesuai", "var(--ac)"]] as const).map(([s, col]) =>
                    c[s] ? <i key={s} style={{ width: `${(c[s] / ASPEK.length) * 100}%`, background: col }} /> : null)}</span>
                  <span className="v">{c["Sesuai"] || 0}/{ASPEK.length}</span>
                </div>
              );
            })}
          </div>
          <div className="legend" style={{ marginTop: 12 }}>
            <span style={{ "--sw": "var(--sb)" } as React.CSSProperties}>Sesuai</span>
            <span style={{ "--sw": "var(--c)" } as React.CSSProperties}>Perlu perbaikan</span>
            <span style={{ "--sw": "var(--ac)" } as React.CSSProperties}>Tidak sesuai</span>
          </div>
        </div>
      </div>
    </>
  );
}

// Tonggak standar siklus perencanaan dan penganggaran (bulan-hari pada tahun periode).
const TONGGAK: [string, string, string][] = [
  ["Pembentukan Tim Penyusun RKPD", "01-31", "Instrumen Dim.1 no.14"], ["Penetapan SOP penyusunan RKPD", "02-10", "Instrumen Dim.1 no.15"],
  ["Rancangan awal RKPD", "03-15", "Instrumen Dim.1 no.16"], ["Desk verifikasi RKPD bersama TAPD", "04-30", "Instrumen Dim.1 no.17"],
  ["Musrenbang RKPD", "05-15", "Instrumen Dim.1 no.18"], ["Penetapan Perbup RKPD", "06-10", "Instrumen Dim.1 no.19"],
  ["Input RKPD ke SIPD", "06-20", "Instrumen Dim.1 no.20"], ["Penyusunan KUA dan PPAS", "06-25", "Instrumen Dim.2 no.11"],
  ["Penyerahan KUA-PPAS ke DPRD", "07-01", "Instrumen Dim.2 no.12"],
  ["Persetujuan bersama Raperda APBD", "11-30", "PP 12/2019: paling lambat 1 bulan sebelum tahun anggaran"],
  ["Penetapan Perda APBD dan Perbup penjabaran", "12-31", "PP 12/2019"],
];
const IKON_TONGGAK = [
  'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2|c cx="9" cy="7" r="4"|M22 21v-2a4 4 0 0 0-3-3.87|M16 3.13a4 4 0 0 1 0 7.75', IKON_DIMENSI[1], IKON_DIMENSI[9],
  "M9 11l3 3L22 4|M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11", "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
  "M5 22h14|M19 18H5a1 1 0 0 1-1-1v-1a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v1a1 1 0 0 1-1 1z|M15 14V9a3 3 0 1 0-6 0v5", 'r x="2" y="3" width="20" height="14" rx="2"|M8 21h8|M12 17v4',
  IKON_DIMENSI[2], "M22 2 11 13|M22 2l-7 20-4-9-9-4z",
  "M18 11V6a2 2 0 0 0-4 0|M14 10V4a2 2 0 0 0-4 0v2|M10 10.5V6a2 2 0 0 0-4 0v8|M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15",
  "M5 22h14|M19 18H5a1 1 0 0 1-1-1v-1a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v1a1 1 0 0 1-1 1z|M15 14V9a3 3 0 1 0-6 0v5",
];

export function Siklus() {
  const { sb, role, periode, acuan, terkunci } = useApp();
  const [list, err] = useTonggak();
  const [busy, run] = useAksi();
  if (!periode) return <p>Periode aktif belum diatur.</p>;
  if (!list) return <Muat err={err} />;
  const stf = role === "sekretariat" && !terkunci;
  return (
    <>
      <h2>Siklus perencanaan dan penganggaran APBD {periode.tahun + 1}</h2>
      <p className="sm mut lead">Tonggak tingkat kabupaten dari RKPD sampai penetapan APBD. Tanggal selesai diisi Sekretariat. Posisi per {fd(acuan)}.</p>
      {!list.length && (
        <div className="pn">
          <p style={{ marginTop: 0 }}>Belum ada tonggak untuk periode ini.</p>
          {stf && <button className="pri" disabled={busy} onClick={() => run(() => ambil(sb.from("tonggak_siklus").insert(
            TONGGAK.map(([nama, md, sumber], i) => ({ periode_id: periode.id, urut: i + 1, nama, batas: `${periode.tahun}-${md}`, sumber })))), "Tonggak standar dibuat.")}>Buat tonggak standar</button>}
        </div>
      )}
      <ol className="flow">
        {list.map((t, i) => {
          let st: "done" | "late" | "run" | "wait", tx: string;
          if (t.selesai) { const l = days(t.batas, t.selesai); st = l > 0 ? "late" : "done"; tx = l > 0 ? `Selesai, terlambat ${l} hari` : "Selesai tepat waktu"; }
          else if (t.batas < acuan) { st = "late"; tx = `Lewat batas ${days(t.batas, acuan)} hari`; }
          else if (days(acuan, t.batas) <= 21) { st = "run"; tx = `Mendekati batas, ${days(acuan, t.batas)} hari lagi`; }
          else { st = "wait"; tx = "Belum jatuh tempo"; }
          return (
            <li key={t.id} className={`step ${st}`}>
              <div className="sbtn">
                <span className="ib"><Svg d={IKON_TONGGAK[i % IKON_TONGGAK.length]} /><span className="bd"><Svg d={LENCANA[st === "late" && t.selesai ? "done" : st]} /></span></span>
                <span className="sm mut">Tahap {t.urut}</span>
                <b className="stt">{t.nama}</b>
                <span className="dr">Paling lambat {fd(t.batas)}</span>
                <span className="sx">{tx}</span>
                <label className="sm" htmlFor={`ms${t.id}`} style={{ margin: "6px 0 0", fontWeight: 500 }}>Tanggal selesai</label>
                <input type="date" id={`ms${t.id}`} disabled={!stf || busy} value={t.selesai ?? ""}
                  onChange={(e) => run(() => ambil(sb.from("tonggak_siklus").update({ selesai: e.target.value || null }).eq("id", t.id)), "Tersimpan.")} />
                {t.sumber && <span className="sm mut">{t.sumber}</span>}
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}

export function RapatStf() {
  const { sb, periode } = useApp();
  const [data, err] = useLoad(async () => {
    if (!periode) return null;
    const [rapat, masalah] = await Promise.all([
      ambil<Rapat[]>(sb.from("rapat").select("*").eq("periode_id", periode.id).order("tanggal", { ascending: false })),
      ambil<Masalah[]>(sb.from("masalah").select("*").eq("periode_id", periode.id)),
    ]);
    return { rapat, masalah };
  }, [periode?.id]);
  const lamp = useLampiran(["rapat"], (data?.rapat ?? []).map((r) => r.id));
  if (!data) return <Muat err={err} />;
  return (
    <>
      <h2>Dukungan rapat koordinasi</h2>
      <p className="sm mut lead">Sekretariat membantu koordinator dimensi: mengirim undangan, mencatat notulen, dan mengunggah berita acara serta daftar hadir. Rapat dijadwalkan oleh koordinator di menu Koordinasi OPD.</p>
      <div className="stack-y">
        {data.rapat.length ? data.rapat.map((r) => <KartuRapat key={r.id} r={r} masalah={data.masalah.find((m) => m.id === r.masalah_id)} lamp={lamp} stf />)
          : <div className="pn"><p className="mut" style={{ margin: 0 }}>Belum ada rapat yang dijadwalkan koordinator.</p></div>}
      </div>
    </>
  );
}

// ---------- Laporan ----------

function useRingkasan(tw: number) {
  const { ref, opdAktif, acuan, periode } = useApp();
  const { nilai } = useRekap();
  const [monev] = useMonev();
  const [tonggak] = useTonggak();
  const tot = urutNilai(opdAktif, nilai);
  const kab = avg(tot.map((x) => x[1]).filter((v): v is number => v != null));
  const dimAvg = ref.dimensi
    .map((d) => [d, avg(opdAktif.map((o) => nilai.get(o.id)?.dims[d.no]).filter((v): v is number => v != null))] as const)
    .filter(([, v]) => v != null).sort((a, b) => a[1]! - b[1]!);
  const low = tot.filter(([, v]) => v != null && v < 55).map(([o]) => o.nama);
  const m = (monev ?? []).filter((x) => x.triwulan === tw + 1 && x.fisik != null);
  const msl = (tonggak ?? []).filter((t) => !t.selesai && t.batas < acuan).length;
  return [
    `Nilai KSKK kabupaten ${r1(kab)} (${kategori(kab)[0]}).`,
    dimAvg.length ? `Dimensi terlemah: ${dimAvg[0][0].nama} (${r1(dimAvg[0][1])}).` : "Belum ada nilai per dimensi.",
    `OPD kategori Kurang/Sangat Kurang: ${low.length ? low.join(", ") : "tidak ada"}.`,
    m.length
      ? `Realisasi ${TRIWULAN[tw]}: fisik rata-rata ${r1(avg(m.map((x) => Number(x.fisik))))}%, anggaran ${r1(avg(m.map((x) => Number(x.anggaran ?? 0))))}% (target fisik ${TARGET_FISIK[tw]}%).`
      : `Data monev ${TRIWULAN[tw]} belum diisi.`,
    `Tahapan siklus APBD lewat batas: ${msl}.`,
    `Posisi data per ${fd(acuan)}${periode ? `, ${periode.nama}` : ""}.`,
  ];
}

function cetakLaporan(judul: string, sub: string, ringkasan: string[], analisis: string) {
  cetak(judul, `<p class="mut">${esc(sub)}</p><h3>Ringkasan</h3><ul>${ringkasan.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
    ${analisis ? `<h3>Analisis dan rekomendasi</h3><p style="white-space:pre-line">${esc(analisis)}</p>` : ""}`);
}

function FormLaporan({ sub, tombol, kirim }: { sub: string; tombol: string; kirim: (f: { jenis: string; tw: number; judul: string; rek: string; ringkasan: string[]; files: File[] }) => Promise<unknown> }) {
  const { periode, terkunci } = useApp();
  const [busy, run] = useAksi();
  const [jenis, setJenis] = useState("Laporan berkala");
  const [tw, setTw] = useState(() => Math.min(3, Math.floor(new Date().getMonth() / 3)));
  const [judul, setJudul] = useState<string | null>(null);
  const [rek, setRek] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const ringkasan = useRingkasan(tw);
  const tahun = periode?.tahun ?? "";
  const jud = judul ?? `Laporan pengendalian dan monev KSKK ${TRIWULAN[tw]} ${tahun}`;
  return (
    <div className="pn">
      <div className="row" style={{ gap: 12 }}>
        <div className="f1"><label htmlFor="ljen" style={{ marginTop: 0 }}>Jenis</label>
          <select id="ljen" value={jenis} onChange={(e) => setJenis(e.target.value)}><option>Laporan berkala</option><option>Laporan sewaktu-waktu</option></select></div>
        <div className="f1"><label htmlFor="ltw" style={{ marginTop: 0 }}>Periode</label>
          <select id="ltw" value={tw} onChange={(e) => setTw(Number(e.target.value))}>{TRIWULAN.map((t, i) => <option key={t} value={i}>{t} {tahun}</option>)}</select></div>
      </div>
      <label>Ringkasan otomatis dari sistem</label>
      <ul className="sm ls">{ringkasan.map((x) => <li key={x}>{x}</li>)}</ul>
      <label htmlFor="ljud">Judul</label>
      <input id="ljud" value={jud} onChange={(e) => setJudul(e.target.value)} />
      <label htmlFor="lrek">{sub}</label>
      <textarea id="lrek" value={rek} onChange={(e) => setRek(e.target.value)} placeholder="Contoh: Perlu surat edaran percepatan pengumuman RUP dan pembinaan bagi OPD kategori Kurang." />
      <LampiranInput files={files} setFiles={setFiles} label="Dokumen laporan (PDF)" />
      <div className="row" style={{ marginTop: 12 }}>
        <button onClick={() => cetakLaporan(`${jenis}: ${jud}`, `${TRIWULAN[tw]} ${tahun}`, ringkasan, rek)}>Cetak / PDF berkop</button>
        <span className="sp" />
        <button className="pri" disabled={busy || terkunci} onClick={() => run(async () => {
          await kirim({ jenis, tw, judul: jud.trim() || "Laporan KSKK", rek: rek.trim(), ringkasan, files });
          setRek(""); setFiles([]); setJudul(null);
        }, "Terkirim.")}>{tombol}</button>
      </div>
    </div>
  );
}

export function Lapor() {
  const { sb, ref, role, periode } = useApp();
  const [data, err] = useLoad(async () => {
    const [draf, pesan] = await Promise.all([
      ambil<DrafLaporan[]>(sb.from("draf_laporan").select("*").order("dibuat", { ascending: false }).limit(50)),
      ambil<Pesan[]>(sb.from("pesan").select("*").eq("jenis", "laporan").order("dibuat", { ascending: false }).limit(50)),
    ]);
    return { draf, pesan };
  }, [periode?.id]);
  const lamp = useLampiran(["draf_laporan", "pesan", "disposisi", "keputusan"], [...(data?.draf ?? []).map((d) => d.id), ...(data?.pesan ?? []).map((m) => m.id)]);
  if (!data) return <Muat err={err} />;
  const tahun = periode?.tahun ?? "";

  if (role === "sekretariat")
    return (
      <div className="grid2 nt">
        <div>
          <h2>Draf laporan</h2>
          <p className="sm mut" style={{ margin: "6px 0 12px" }}>Sekretariat menyusun draf laporan hasil pengendalian dan monev. Draf diperiksa dan dikirim oleh Sekretaris Tim kepada Bupati melalui Ketua Tim.</p>
          <FormLaporan sub="Analisis dan usulan rekomendasi (draf)" tombol="Kirim draf ke Sekretaris Tim" kirim={async (f) => {
            const r = await ambil<{ id: number }>(sb.from("draf_laporan").insert({
              periode_id: periode?.id ?? null, jenis: f.jenis, periode_label: `${TRIWULAN[f.tw]} ${tahun}`, judul: f.judul, ringkasan: f.ringkasan, analisis: f.rek || null,
            }).select("id").single());
            await unggahLampiran(sb, ref.me.id, "draf_laporan", r.id, f.files);
          }} />
        </div>
        <div>
          <h2>Draf yang sudah dikirim</h2>
          <div className="stack-y" style={{ marginTop: 12 }}>
            {data.draf.length ? data.draf.map((d) => {
              const m = d.pesan_id ? data.pesan.find((x) => x.id === d.pesan_id) : undefined;
              return (
                <div key={d.id} className="pn">
                  <div className="row"><span className="sm mut">{fd(d.dibuat.slice(0, 10))} · {d.periode_label}</span><span className="sp" />
                    {d.status === "draf" ? <span className="st diajukan">Di meja Sekretaris Tim</span> : d.status === "dikembalikan" ? <span className="st dikembalikan">Dikembalikan</span> : m ? <StatusPesan m={m} /> : <span className="st terverifikasi">Terkirim</span>}</div>
                  <b>{d.jenis}: {d.judul}</b>
                  <LampiranList items={lamp("draf_laporan", d.id)} />
                  {d.catatan_sekretaris && <p className="sm ac" style={{ margin: "6px 0 0" }}><b>Catatan Sekretaris Tim:</b> {d.catatan_sekretaris}</p>}
                </div>
              );
            }) : <p className="mut">Belum ada draf.</p>}
          </div>
        </div>
      </div>
    );

  const tunggu = data.draf.filter((d) => d.status === "draf");
  return (
    <div className="grid2 nt">
      <div>
        <h2>Laporan ke Bupati</h2>
        <p className="sm mut" style={{ margin: "6px 0 12px" }}>Sekretaris Tim memeriksa draf dari Sekretariat, lalu mengirimnya kepada Bupati melalui Sekretaris Daerah (Ketua Tim).</p>
        <h3 style={{ margin: "0 0 8px" }}>Draf dari Sekretariat · {tunggu.length}</h3>
        <div className="stack-y">
          {tunggu.length ? tunggu.map((d) => <PeriksaDraf key={d.id} d={d} lamp={lamp} />)
            : <div className="pn"><p className="mut" style={{ margin: 0 }}>Tidak ada draf yang menunggu.</p></div>}
        </div>
        <details style={{ marginTop: 16 }}>
          <summary className="sm"><b>Susun laporan sewaktu-waktu sendiri</b></summary>
          <FormLaporan sub="Analisis dan rekomendasi Sekretaris" tombol="Kirim ke Ketua Tim" kirim={async (f) => {
            const isi = f.ringkasan.join(" ") + (f.rek ? ` Rekomendasi: ${f.rek}` : "");
            const id = await rpc<number>(sb, "kirim_pesan", { p_jenis: "laporan", p_judul: `${f.jenis}: ${f.judul}`, p_isi: isi });
            await unggahLampiran(sb, ref.me.id, "pesan", id, f.files);
          }} />
        </details>
      </div>
      <div>
        <h2>Laporan terkirim</h2>
        <div className="stack-y" style={{ marginTop: 12 }}>
          {data.pesan.length ? data.pesan.map((m) => <PesanTerkirim key={m.id} m={m} lamp={lamp} />) : <p className="mut">Belum ada laporan.</p>}
        </div>
      </div>
    </div>
  );
}

function PeriksaDraf({ d, lamp }: { d: DrafLaporan; lamp: ReturnType<typeof useLampiran> }) {
  const { sb, ref, toast, terkunci } = useApp();
  const [busy, run] = useAksi();
  const [judul, setJudul] = useState(d.judul);
  const [an, setAn] = useState(d.analisis ?? "");
  const [cat, setCat] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  return (
    <div className="pn kiri-ung">
      <span className="sm mut">Sekretariat · {fd(d.dibuat.slice(0, 10))} · {d.jenis}, {d.periode_label}</span>
      <label htmlFor={`dj-${d.id}`}>Judul</label>
      <input id={`dj-${d.id}`} value={judul} onChange={(e) => setJudul(e.target.value)} />
      <label>Ringkasan sistem (saat draf disusun)</label>
      <ul className="sm ls">{d.ringkasan.map((x) => <li key={x}>{x}</li>)}</ul>
      <label htmlFor={`dr-${d.id}`}>Analisis dan rekomendasi</label>
      <textarea id={`dr-${d.id}`} value={an} onChange={(e) => setAn(e.target.value)} />
      <LampiranList items={lamp("draf_laporan", d.id)} label="Lampiran dari Sekretariat" />
      <LampiranInput files={files} setFiles={setFiles} label="Tambah lampiran (PDF)" />
      <label htmlFor={`dc-${d.id}`}>Catatan untuk Sekretariat (wajib jika dikembalikan)</label>
      <input id={`dc-${d.id}`} value={cat} onChange={(e) => setCat(e.target.value)} />
      <div className="row" style={{ marginTop: 12 }}>
        <button disabled={busy || terkunci} onClick={() => {
          if (!cat.trim()) return toast("Tulis catatan untuk Sekretariat dulu.");
          run(() => rpc(sb, "kembalikan_draf_laporan", { p_draf: d.id, p_catatan: cat }), "Draf dikembalikan ke Sekretariat.");
        }}>Kembalikan ke Sekretariat</button>
        <button onClick={() => cetakLaporan(`${d.jenis}: ${judul}`, d.periode_label, d.ringkasan, an)}>Cetak / PDF berkop</button>
        <span className="sp" />
        <button className="pri" disabled={busy || terkunci} onClick={() => run(async () => {
          await unggahLampiran(sb, ref.me.id, "draf_laporan", d.id, files);
          await rpc(sb, "kirim_draf_laporan", { p_draf: d.id, p_judul: judul, p_analisis: an });
        }, "Laporan terkirim ke kotak masuk Ketua Tim.")}>Kirim ke Ketua Tim</button>
      </div>
    </div>
  );
}

