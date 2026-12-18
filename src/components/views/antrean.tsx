"use client";
import { useState, type ReactNode } from "react";
import { fd, jumlahStatus, skorKecepatan, usulanSistem, type Langkah } from "@/lib/kskk";
import { ambil, useApp, useLangkah, useLoad, useRekap } from "../konteks";
import { Kosong, Muat, Peringatan } from "../ui";
import { cetakRekap, eksporRekap, LegendaDimensi, Matriks } from "./bersama";

function Saring({ dim, setDim, opd, setOpd }: { dim: number; setDim: (n: number) => void; opd: number; setOpd: (n: number) => void }) {
  const { ref, opdAktif } = useApp();
  return (
    <div className="row mb" style={{ gap: 12 }}>
      <div className="f1" style={{ maxWidth: 380 }}>
        <label htmlFor="fdim" style={{ marginTop: 0 }}>Dimensi</label>
        <select id="fdim" value={dim} onChange={(e) => setDim(Number(e.target.value))}>
          <option value={0}>Semua dimensi</option>
          {ref.dimensi.map((d) => <option key={d.no} value={d.no}>{d.no}. {d.nama}</option>)}
        </select>
      </div>
      <div className="f1" style={{ maxWidth: 380 }}>
        <label htmlFor="fopd" style={{ marginTop: 0 }}>Perangkat daerah</label>
        <select id="fopd" value={opd} onChange={(e) => setOpd(Number(e.target.value))}>
          <option value={0}>Semua OPD</option>
          {opdAktif.map((o) => <option key={o.id} value={o.id}>{o.nama}</option>)}
        </select>
      </div>
    </div>
  );
}

const kec = (l: Langkah) => l.kecepatan ?? (l.tanggal ? skorKecepatan(l.batas, l.tanggal) : null);
const urutBatas = (a: Langkah, b: Langkah) => a.batas.localeCompare(b.batas) || a.id - b.id;

export function Verif() {
  const { buka } = useApp();
  const [dim, setDim] = useState(0);
  const [opd, setOpd] = useState(0);
  const [list, err] = useLangkah({ status: ["diajukan"], dimensi: dim || undefined, opd: opd || undefined });
  const q = (list ?? []).slice().sort(urutBatas);
  return (
    <>
      <h2>Pemeriksaan berkas</h2>
      <p className="mut sm lead">{list ? q.length : "…"} langkah menunggu. Sekretariat membuka setiap bukti, mengusulkan nilai ketepatan, lalu meneruskan ke Sekretaris Tim atau mengembalikan ke OPD.</p>
      <Saring dim={dim} setDim={setDim} opd={opd} setOpd={setOpd} />
      {!list ? <Muat err={err} /> : (
        <div className="pn tb">
          <table className="stack">
            <thead><tr><th>Perangkat daerah</th><th>Langkah</th><th>Batas</th><th>Realisasi</th><th>Kecepatan</th><th></th></tr></thead>
            <tbody>
              {q.map((l) => (
                <tr key={l.id}>
                  <td>{l.opd_nama}</td>
                  <td>
                    <span className="sm mut">D{l.dimensi} · {l.kode}</span> <b>{l.uraian}</b>
                    <div className="sm mut">
                      {l.n_bukti} dari {l.n_slot} bukti · usulan sistem {usulanSistem(l.n_bukti, l.n_slot)}
                      {l.catatan_sekretaris && <> · <b className="ac">dikembalikan Sekretaris Tim</b></>}
                    </div>
                  </td>
                  <td className="nowrap">{fd(l.batas)}</td>
                  <td className="nowrap">{fd(l.tanggal)}</td>
                  <td className="sc">{kec(l)}</td>
                  <td><button className="pri" onClick={() => buka(l.id)}>Periksa</button></td>
                </tr>
              ))}
              {!q.length && <Kosong kolom={6}>Antrean kosong.</Kosong>}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export function Tetap() {
  const { buka } = useApp();
  const { rekap } = useRekap();
  const [dim, setDim] = useState(0);
  const [opd, setOpd] = useState(0);
  const [list, err] = useLangkah({ status: ["diperiksa"], dimensi: dim || undefined, opd: opd || undefined });
  const q = (list ?? []).slice().sort(urutBatas);
  const done = rekap ? jumlahStatus(rekap, "n_terverifikasi") : 0;
  return (
    <>
      <h2>Penetapan nilai</h2>
      <p className="mut sm lead">{list ? q.length : "…"} langkah sudah diperiksa Sekretariat dan menunggu penetapan. {done} langkah sudah ditetapkan. Sekretaris Tim menetapkan nilai akhir atau mengembalikan ke Sekretariat.</p>
      <Saring dim={dim} setDim={setDim} opd={opd} setOpd={setOpd} />
      {!list ? <Muat err={err} /> : (
        <div className="pn tb">
          <table className="stack">
            <thead><tr><th>Perangkat daerah</th><th>Langkah</th><th>Kecepatan</th><th>Usulan Sekretariat</th><th></th></tr></thead>
            <tbody>
              {q.map((l) => (
                <tr key={l.id}>
                  <td>{l.opd_nama}</td>
                  <td><span className="sm mut">D{l.dimensi} · {l.kode}</span> <b>{l.uraian}</b>
                    <div className="sm mut">{l.n_bukti} dari {l.n_slot} bukti{l.catatan_periksa ? ` · ${l.catatan_periksa}` : ""}</div></td>
                  <td className="sc">{kec(l)}</td>
                  <td className="sc">{l.usulan}</td>
                  <td><button className="pri" onClick={() => buka(l.id)}>Tetapkan</button></td>
                </tr>
              ))}
              {!q.length && <Kosong kolom={5}>Tidak ada yang menunggu penetapan.</Kosong>}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function Blok<T>({ judul, ket, list, item }: { judul: string; ket: string; list: T[]; item: (x: T) => ReactNode }) {
  const [semua, setSemua] = useState(false);
  const tampil = semua ? list : list.slice(0, 6);
  return (
    <div className="pn">
      <div className="row"><h3>{judul}</h3><span className="sp" /><span className="sc" style={{ fontSize: 24, color: list.length ? "var(--ac)" : "var(--sb)" }}>{list.length}</span></div>
      <p className="sm mut" style={{ margin: "4px 0 8px" }}>{ket}</p>
      {list.length ? (
        <>
          <ul className="sm ls">{tampil.map(item)}</ul>
          {list.length > 6 && <button className="gh kc" onClick={() => setSemua(!semua)}>{semua ? "Ringkas" : `Tampilkan ${list.length - 6} lainnya`}</button>}
        </>
      ) : <p className="sm" style={{ margin: 0 }}>Tidak ada temuan.</p>}
    </div>
  );
}

export function PengendalianData() {
  const { sb, ref, opdAktif, periode, acuan, buka } = useApp();
  const [langkah, err] = useLangkah();
  const { nilai } = useRekap();
  const [ra] = useLoad(
    () => (periode ? ambil<{ opd_id: number; status: string }[]>(sb.from("rencana_aksi").select("opd_id, status").eq("periode_id", periode.id)) : Promise.resolve([])),
    [periode?.id],
  );
  if (!langkah || !ra) return <Muat err={err} />;
  const disetujui = new Set(ra.filter((r) => r.status === "disetujui").map((r) => r.opd_id));
  const it = (l: Langkah) => (
    <li key={l.id}><button className="gh kc" style={{ height: "auto", padding: "2px 4px", textAlign: "left" }} onClick={() => buka(l.id)}>
      {l.opd_singkatan} · {l.kode} {l.uraian}</button>{l.status === "lewat" && <> <Peringatan l={l} /></>}</li>
  );
  const judul = `Rekap Nilai KSKK ${periode?.nama ?? ""}`.trim();
  return (
    <>
      <h2>Pengendalian kualitas data</h2>
      <p className="sm mut lead">Menjamin keselarasan, keakuratan, validitas, dan keterpaduan data di sistem. Pemeriksaan otomatis terhadap isian OPD per {fd(acuan)}.</p>
      <div className="grid2 nt">
        <Blok judul="Lewat batas, belum dilaporkan" ket="Kelengkapan: langkah yang batasnya sudah lewat tetapi belum diajukan OPD."
          list={langkah.filter((l) => l.status === "lewat").sort((a, b) => a.sisa_hari - b.sisa_hari)} item={it} />
        <Blok judul="Diajukan dengan bukti belum lengkap" ket="Validitas: tidak semua sumber bukti diunggah. Periksa saat pemeriksaan berkas."
          list={langkah.filter((l) => l.bukti_kurang)} item={(l) => <li key={l.id}><button className="gh kc" style={{ height: "auto", padding: "2px 4px", textAlign: "left" }} onClick={() => buka(l.id)}>{l.opd_singkatan} · {l.kode} {l.uraian} ({l.n_bukti}/{l.n_slot})</button></li>} />
        <Blok judul="Tanggal realisasi melewati tanggal acuan" ket="Keakuratan: tanggal selesai berada di masa depan, kemungkinan salah ketik."
          list={langkah.filter((l) => l.tanggal_masa_depan)} item={it} />
        <Blok judul="Selesai lebih dari 90 hari sebelum batas" ket="Keakuratan: tidak wajar, perlu konfirmasi ke OPD."
          list={langkah.filter((l) => l.terlalu_awal)} item={it} />
        <Blok judul="Rencana aksi belum disetujui" ket="Keterpaduan: OPD yang Form KSKK-nya belum diimpor atau belum disetujui Sekretariat."
          list={opdAktif.filter((o) => !disetujui.has(o.id))} item={(o) => <li key={o.id}>{o.nama}{ra.some((r) => r.opd_id === o.id) ? " · draf menunggu persetujuan" : ""}</li>} />
      </div>
      <div className="row" style={{ margin: "28px 0 10px" }}>
        <h2>Pemantauan nilai per dimensi</h2><span className="sp" />
        <button onClick={() => eksporRekap(opdAktif, ref.dimensi, nilai, judul)}>Unduh Excel</button>
        <button onClick={() => cetakRekap(opdAktif, ref.dimensi, nilai, judul, `Posisi per ${fd(acuan)}`)}>Cetak / PDF</button>
      </div>
      <p className="mut sm" style={{ margin: "0 0 10px" }}>Kosong berarti belum ada langkah yang dinilai.</p>
      <Matriks opd={opdAktif} dimensi={ref.dimensi} nilai={nilai} />
      <LegendaDimensi dimensi={ref.dimensi} />
    </>
  );
}
