"use client";
import { useState } from "react";
import { avg, fd, isOpd, jumlahStatus, kategori, KEPUTUSAN, r1, type Pesan } from "@/lib/kskk";
import { ambil, rpc, unggahLampiran, useAksi, useApp, useLangkah, useLoad, useRekap } from "../konteks";
import { Bar, Hero, LampiranInput, LampiranList, LegendaKategori, Muat, Peringatan, St } from "../ui";
import { cetakRekap, eksporRekap, LegendaDimensi, Matriks, urutNilai, useLampiran } from "./bersama";

export function Dashboard() {
  const { role } = useApp();
  return isOpd(role) ? <DashboardOpd /> : <DashboardKab />;
}

function DashboardKab() {
  const { ref, opdAktif, acuan, periode, role, buka } = useApp();
  const { rekap, nilai, err } = useRekap();
  const [lewat] = useLangkah({ status: ["lewat"] });
  if (!rekap) return <Muat err={err} />;
  const tot = urutNilai(opdAktif, nilai);
  const kab = avg(tot.map((x) => x[1]).filter((v): v is number => v != null));
  const [kt, kc] = kategori(kab);
  const dimAvg = ref.dimensi.map((d) => [d, avg(opdAktif.map((o) => nilai.get(o.id)?.dims[d.no]).filter((v): v is number => v != null))] as const);
  const worst = dimAvg.filter(([, v]) => v != null).sort((a, b) => a[1]! - b[1]!)[0];
  const kc2: Record<string, number> = {};
  tot.forEach(([, v]) => { if (v != null) { const k = kategori(v)[0]; kc2[k] = (kc2[k] || 0) + 1; } });
  const dinilai = tot.filter(([, v]) => v != null).length;
  const antre = jumlahStatus(rekap, "n_diajukan") + jumlahStatus(rekap, "n_diperiksa");
  const lw = (lewat ?? []).slice().sort((a, b) => a.sisa_hari - b.sisa_hari);
  const judul = `Rekap Nilai KSKK ${periode?.nama ?? ""}`.trim();

  return (
    <>
      <Hero
        judul={kab == null ? "Belum ada nilai KSKK yang ditetapkan" : `Nilai KSKK kabupaten ${r1(kab)} · ${kt}`}
        sub={`${worst ? `Dimensi terlemah: ${worst[0].nama} · ` : ""}posisi per ${fd(acuan)}`}
      />
      {role === "pengarah" && <Diteruskan />}
      <div className="kpis">
        <div><div className="sm mut">Nilai KSKK kabupaten (rata-rata OPD)</div><div className="big" style={{ color: kc }}>{r1(kab)}</div><b>{kt}</b></div>
        <div><div className="sm mut">OPD Sangat Baik / Baik</div><div className="n">{(kc2["Sangat Baik"] || 0) + (kc2["Baik"] || 0)}</div><div className="sm mut">dari {dinilai} OPD yang sudah dinilai</div></div>
        <div><div className="sm mut">OPD Kurang / Sangat Kurang</div><div className="n" style={{ color: "var(--ac)" }}>{(kc2["Kurang"] || 0) + (kc2["Sangat Kurang"] || 0)}</div><div className="sm mut">perlu pembinaan</div></div>
        <div><div className="sm mut">Menunggu pemeriksaan / penetapan</div><div className="n">{antre}</div><div className="sm mut">langkah</div></div>
      </div>
      <div className="grid2">
        <div className="pn">
          <h3 style={{ marginBottom: 12 }}>Peringkat perangkat daerah</h3>
          <div className="bars">{tot.map(([o, v]) => <Bar key={o.id} l={o.nama} v={v} />)}</div>
          <LegendaKategori />
        </div>
        <div className="pn">
          <h3 style={{ marginBottom: 12 }}>Rata-rata per dimensi</h3>
          <div className="bars">{dimAvg.map(([d, v]) => <Bar key={d.no} l={`${d.no}. ${d.nama}`} v={v} />)}</div>
          <h3 style={{ margin: "24px 0 8px" }}>Lewat batas, belum dilaporkan · {lw.length}</h3>
          {lw.length ? (
            <>
              <table><tbody>{lw.slice(0, 6).map((l) => (
                <tr key={l.id}>
                  <td className="sm"><button className="gh kc" onClick={() => buka(l.id)} style={{ textAlign: "left", height: "auto", padding: "2px 6px" }}>{l.opd_singkatan} · {l.kode} {l.uraian}</button></td>
                  <td className="sm nowrap ac">{-l.sisa_hari} hari</td>
                </tr>
              ))}</tbody></table>
              {lw.length > 6 && <p className="sm mut">dan {lw.length - 6} lainnya (lihat Pengendalian data)</p>}
            </>
          ) : <p className="mut sm">Tidak ada.</p>}
        </div>
      </div>
      <div className="row" style={{ margin: "28px 0 10px" }}>
        <h2>Matriks nilai OPD × dimensi</h2><span className="sp" />
        <button onClick={() => eksporRekap(opdAktif, ref.dimensi, nilai, judul)}>Unduh Excel</button>
        <button onClick={() => cetakRekap(opdAktif, ref.dimensi, nilai, judul, `Posisi per ${fd(acuan)}`)}>Cetak / PDF</button>
      </div>
      <Matriks opd={opdAktif} dimensi={ref.dimensi} nilai={nilai} />
      <LegendaDimensi dimensi={ref.dimensi} />
      <p className="sm mut">Nilai langkah = rata-rata skor kecepatan dan ketepatan. Langkah yang belum ditetapkan belum dihitung, kecuali yang lewat batas lebih dari 7 hari tanpa laporan (dihitung 0).</p>
    </>
  );
}

function DashboardOpd() {
  const { ref, opdSaya, acuan, buka } = useApp();
  const { rekap, nilai, err } = useRekap();
  const [langkah] = useLangkah({ opd: opdSaya?.id ?? -1 });
  if (!opdSaya) return <div className="pn"><h2>OPD belum diatur</h2><p>Akun Anda belum ditautkan ke perangkat daerah. Hubungi Sekretariat.</p></div>;
  if (!rekap || !langkah) return <Muat err={err} />;
  const n = nilai.get(opdSaya.id);
  const [kt, kc] = kategori(n?.total);
  const c = (s: string) => langkah.filter((l) => l.status === s).length;
  const perhatian = langkah.filter((l) => ["lewat", "dikembalikan", "belum"].includes(l.status) && l.sisa_hari <= 14).sort((a, b) => a.sisa_hari - b.sisa_hari);
  const lain = nilai.size > 1 ? urutNilai(ref.opd.filter((o) => nilai.has(o.id)), nilai) : null;
  return (
    <>
      <Hero judul={`Nilai KSKK ${opdSaya.nama} ${r1(n?.total)}`} sub={`${kt} · posisi per ${fd(acuan)}`} />
      <div className="kpis">
        <div><div className="sm mut">Nilai KSKK {opdSaya.singkatan}</div><div className="big" style={{ color: kc }}>{r1(n?.total)}</div><b>{kt}</b></div>
        <div><div className="sm mut">Terverifikasi</div><div className="n">{c("terverifikasi")}</div><div className="sm mut">dari {langkah.filter((l) => l.status !== "tidak_berlaku").length} langkah</div></div>
        <div><div className="sm mut">Menunggu pemeriksaan / penetapan</div><div className="n">{c("diajukan") + c("diperiksa")}</div></div>
        <div><div className="sm mut">Lewat batas / dikembalikan</div><div className="n" style={{ color: "var(--ac)" }}>{c("lewat") + c("dikembalikan")}</div></div>
      </div>
      <div className="grid2">
        <div className="pn">
          <h3 style={{ marginBottom: 8 }}>Perlu perhatian (≤ 14 hari, lewat, atau dikembalikan)</h3>
          {perhatian.length ? (
            <table className="stack"><thead><tr><th>Langkah</th><th>Batas</th><th>Status</th></tr></thead><tbody>
              {perhatian.slice(0, 10).map((l) => (
                <tr key={l.id}>
                  <td><button className="gh kc" style={{ textAlign: "left", height: "auto", padding: "2px 6px" }} onClick={() => buka(l.id)}><span className="sm mut">{l.kode}</span> {l.uraian}</button></td>
                  <td className="nowrap">{fd(l.batas)}<div><Peringatan l={l} /></div></td>
                  <td><St s={l.status} /></td>
                </tr>
              ))}
            </tbody></table>
          ) : <p className="sm mut">Tidak ada langkah yang mendesak.</p>}
          {perhatian.length > 10 && <p className="sm mut">dan {perhatian.length - 10} lainnya di Rencana aksi & realisasi.</p>}
        </div>
        <div className="pn">
          <h3 style={{ marginBottom: 12 }}>Nilai per dimensi</h3>
          <div className="bars">{ref.dimensi.map((d) => <Bar key={d.no} l={`${d.no}. ${d.nama}`} v={n?.dims[d.no]} />)}</div>
        </div>
      </div>
      {lain && (
        <div className="pn" style={{ marginTop: 18 }}>
          <h3 style={{ marginBottom: 12 }}>Peringkat perangkat daerah</h3>
          <div className="bars">{lain.map(([o, v]) => <Bar key={o.id} l={o.nama} v={v} me={o.id === opdSaya.id} />)}</div>
          <LegendaKategori />
        </div>
      )}
    </>
  );
}

/** Hal yang diteruskan Ketua Tim kepada Bupati untuk diputuskan. */
function Diteruskan() {
  const { sb } = useApp();
  const [list] = useLoad(
    () => ambil<Pesan[]>(sb.from("pesan").select("*").eq("disposisi", "Teruskan kepada Bupati").order("keputusan", { nullsFirst: true }).order("disposisi_pada", { ascending: false }).limit(30)),
    [],
  );
  const lamp = useLampiran(["pesan", "disposisi", "keputusan"], (list ?? []).map((m) => m.id));
  if (!list?.length) return null;
  return (
    <div className="pn kiri-ac mb">
      <h3 style={{ marginBottom: 8 }}>Diteruskan oleh Ketua Tim untuk keputusan Bupati</h3>
      {list.map((m) => (
        <div key={m.id} className="item">
          <b>{m.judul}</b><br />
          <span className="sm mut">{m.pengirim_label} · diteruskan {fd(m.disposisi_pada?.slice(0, 10))}{m.catatan_ketua ? ` · Catatan Sekda: ${m.catatan_ketua}` : ""}</span>
          <p style={{ margin: "4px 0", whiteSpace: "pre-line" }}>{m.isi}</p>
          <LampiranList items={lamp("pesan", m.id)} />
          <LampiranList items={lamp("disposisi", m.id)} label="Lampiran Sekda" />
          {m.keputusan ? (
            <>
              <p className="sm" style={{ margin: "8px 0 0" }}>
                <span className="st terverifikasi">Keputusan: {m.keputusan}</span> <span className="mut">{m.pemutus_label} · {fd(m.keputusan_pada?.slice(0, 10))}</span>
                {m.catatan_keputusan && <><br />{m.catatan_keputusan}</>}
              </p>
              <LampiranList items={lamp("keputusan", m.id)} label="Lampiran keputusan" />
            </>
          ) : <FormKeputusan id={m.id} />}
        </div>
      ))}
    </div>
  );
}

function FormKeputusan({ id }: { id: number }) {
  const { sb, ref } = useApp();
  const [busy, run] = useAksi();
  const [kep, setKep] = useState(KEPUTUSAN[0]);
  const [cat, setCat] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  return (
    <>
      <div className="row" style={{ gap: 12, alignItems: "flex-end", marginTop: 6 }}>
        <div className="f1"><label htmlFor={`pk-${id}`}>Keputusan</label>
          <select id={`pk-${id}`} value={kep} onChange={(e) => setKep(e.target.value)}>{KEPUTUSAN.map((x) => <option key={x}>{x}</option>)}</select></div>
        <div className="f2"><label htmlFor={`pc-${id}`}>Catatan / arahan</label><input id={`pc-${id}`} value={cat} onChange={(e) => setCat(e.target.value)} /></div>
      </div>
      <LampiranInput files={files} setFiles={setFiles} label="Lampiran keputusan (PDF), misalnya disposisi bertanda tangan" />
      <div className="row" style={{ marginTop: 8 }}>
        <span className="sp" />
        <button className="pri" disabled={busy} onClick={() => run(async () => {
          await rpc(sb, "putuskan_pesan", { p_pesan: id, p_keputusan: kep, p_catatan: cat });
          await unggahLampiran(sb, ref.me.id, "keputusan", id, files);
        }, "Keputusan terkirim ke Ketua Tim.")}>Kirim keputusan ke Ketua Tim</button>
      </div>
    </>
  );
}
