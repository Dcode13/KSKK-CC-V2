"use client";
import { useState } from "react";
import { lembarInstrumen, templatForm, uraiForm, type BarisImpor } from "@/lib/impor";
import { fd, fdt, pesanGalat, type Opd } from "@/lib/kskk";
import { bacaXlsx, unduh, xlsx } from "@/lib/xlsx";
import { ambil, rpc, useAksi, useApp, useLangkah, useLoad, useRekap } from "../konteks";
import { Kosong, Modal, Muat, TombolYakin } from "../ui";
import { TabelLangkah } from "./opd";

type Ra = { id: number; opd_id: number; periode_id: number; status: "draf" | "disetujui"; sumber: string | null; disetujui_pada: string | null; dibuat: string; n_langkah: number; n_tidak_berlaku: number };

export function Rencana() {
  const { sb, ref, periode, opdAktif, terkunci } = useApp();
  const [list, err] = useLoad(
    () => (periode ? ambil<Ra[]>(sb.from("v_rencana_aksi").select("*").eq("periode_id", periode.id)) : Promise.resolve([])),
    [periode?.id],
  );
  const [busy, run] = useAksi();
  const [impor, setImpor] = useState<Opd | null>(null);
  const [lihat, setLihat] = useState<Opd | null>(null);
  if (!periode) return <p>Periode aktif belum diatur. Atur di Master data → Periode & pengaturan.</p>;
  if (!list) return <Muat err={err} />;
  const ra = new Map(list.map((r) => [r.opd_id, r]));
  return (
    <>
      <div className="row mb">
        <div>
          <h2>Rencana aksi OPD · {periode.nama}</h2>
          <p className="sm mut" style={{ margin: "6px 0 0" }}>Impor Form KSKK tiap OPD (Excel), periksa pratinjau, simpan sebagai draf, lalu setujui. Setelah disetujui, langkah terkunci dan OPD dapat mengisi realisasi.</p>
        </div>
        <span className="sp" />
        <button onClick={() => unduh(xlsx(templatForm(ref.dimensi)), "Templat_Form_KSKK.xlsx")}>Unduh templat Form KSKK</button>
      </div>
      <div className="pn tb">
        <table className="stack">
          <thead><tr><th>Perangkat daerah</th><th>Status</th><th>Langkah</th><th>Sumber</th><th></th></tr></thead>
          <tbody>
            {opdAktif.map((o) => {
              const r = ra.get(o.id);
              return (
                <tr key={o.id}>
                  <td><b>{o.nama}</b></td>
                  <td>{!r ? <span className="st belum">Belum diimpor</span> : r.status === "draf" ? <span className="st diajukan">Draf</span>
                    : <span className="st terverifikasi">Disetujui {fd(r.disetujui_pada?.slice(0, 10))}</span>}</td>
                  <td className="sm">{r ? `${r.n_langkah} langkah${r.n_tidak_berlaku ? ` · ${r.n_tidak_berlaku} tidak berlaku` : ""}` : "–"}</td>
                  <td className="sm">{r?.sumber ?? "–"}{r && <div className="mut">{fdt(r.dibuat)}</div>}</td>
                  <td>
                    <div className="row" style={{ gap: 6 }}>
                      {(!r || r.status === "draf") && <button disabled={terkunci} onClick={() => setImpor(o)}>{r ? "Impor ulang" : "Impor Form"}</button>}
                      {r && <button onClick={() => setLihat(o)}>Lihat langkah</button>}
                      {r?.status === "draf" && (
                        <>
                          <TombolYakin className="pri" disabled={busy || terkunci} yakin="Yakin? Langkah akan dikunci"
                            onClick={() => run(() => rpc(sb, "setujui_rencana_aksi", { p_rencana: r.id }), `Rencana aksi ${o.singkatan} disetujui.`)}>Setujui</TombolYakin>
                          <TombolYakin disabled={busy || terkunci} yakin="Yakin hapus draf?"
                            onClick={() => run(() => ambil(sb.from("rencana_aksi").delete().eq("id", r.id)), "Draf dihapus.")}>Hapus draf</TombolYakin>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="sm mut">Perubahan setelah disetujui: langkah yang tidak relevan dinyatakan Tidak Berlaku dari formulir langkah (tombol Lihat langkah), dengan alasan. Langkah Tidak Berlaku tidak dihitung dalam nilai.</p>
      {impor && <Impor opd={impor} ra={ra.get(impor.id)} tutup={() => setImpor(null)} />}
      {lihat && <LihatLangkah opd={lihat} tutup={() => setLihat(null)} />}
    </>
  );
}

function LihatLangkah({ opd, tutup }: { opd: Opd; tutup: () => void }) {
  const { ref, buka } = useApp();
  const [langkah, err] = useLangkah({ opd: opd.id, semuaRencana: true });
  const { nilai } = useRekap();
  return (
    <Modal onClose={tutup} lebar label={`Langkah ${opd.nama}`}>
      <div className="row mb">
        <h2>{opd.nama}</h2><span className="sp" />
        {langkah && <button onClick={() => unduh(xlsx(lembarInstrumen(opd, ref.dimensi, langkah, nilai.get(opd.id))), `Instrumen_KSKK_${opd.kode}.xlsx`)}>Unduh instrumen Excel</button>}
        <button className="gh" onClick={tutup}>Tutup</button>
      </div>
      {!langkah ? <Muat err={err} /> : <TabelLangkah list={langkah} grup buka={(id) => { tutup(); buka(id); }} />}
    </Modal>
  );
}

function Impor({ opd, ra, tutup }: { opd: Opd; ra?: Ra; tutup: () => void }) {
  const { sb, ref, periode } = useApp();
  const [busy, run] = useAksi();
  const [hasil, setHasil] = useState<{ nama: string; baris: BarisImpor[]; dilewati: string[] } | null>(null);
  const [err, setErr] = useState("");
  const [baca, setBaca] = useState(false);

  const pilih = async (f: File | undefined) => {
    if (!f) return;
    setErr(""); setHasil(null); setBaca(true);
    try {
      if (!/\.xlsx$/i.test(f.name)) throw new Error("Pilih berkas Excel .xlsx (Form KSKK).");
      const r = uraiForm(await bacaXlsx(new Uint8Array(await f.arrayBuffer())));
      if (!r.baris.length) throw new Error("Tidak ada langkah yang terbaca. Pastikan baris judul kolom memuat \"Batas waktu\" dan kode langkah tiga tingkat (mis. 1.1.1).");
      setHasil({ nama: f.name, ...r });
    } catch (e) {
      setErr(pesanGalat(e));
    } finally {
      setBaca(false);
    }
  };
  const galat = hasil?.baris.filter((b) => b.galat.length) ?? [];
  const per = ref.dimensi.map((d) => [d, hasil?.baris.filter((b) => b.dimensi === d.no).length ?? 0] as const).filter(([, n]) => n);

  const simpan = () => run(async () => {
    if (!hasil || !periode) return;
    let id = ra?.id;
    if (id) await ambil(sb.from("langkah").delete().eq("rencana_aksi_id", id));
    else id = (await ambil<{ id: number }>(sb.from("rencana_aksi").insert({ opd_id: opd.id, periode_id: periode.id, sumber: hasil.nama }).select("id").single())).id;
    if (ra) await ambil(sb.from("rencana_aksi").update({ sumber: hasil.nama }).eq("id", id));
    const rows = hasil.baris.map((b, i) => ({
      rencana_aksi_id: id, dimensi: b.dimensi, kegiatan: b.kegiatan, kode: b.kode, uraian: b.uraian, variabel: b.variabel,
      sumber_bukti: b.sumber_bukti, batas: b.batas, target: b.target, urut: i + 1,
    }));
    for (let i = 0; i < rows.length; i += 500) await ambil(sb.from("langkah").insert(rows.slice(i, i + 500)));
    tutup();
  }, `Rencana aksi ${opd.singkatan} tersimpan sebagai draf.`);

  return (
    <Modal onClose={tutup} lebar label={`Impor Form KSKK ${opd.nama}`}>
      <h2>Impor Form KSKK · {opd.nama}</h2>
      <p className="sm mut">Satu lembar per dimensi dengan kolom A–I (No, Langkah, Variabel, Sumber bukti, Batas waktu, Target ketepatan, …). Nama lembar dipetakan ke dimensi; lembar sampul atau rekap dilewati.
        {ra && " Impor ulang mengganti seluruh langkah draf yang ada."}</p>
      <label className="up" style={{ marginTop: 8 }}>{baca ? "Membaca…" : "Pilih berkas .xlsx"}
        <input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden onChange={(e) => { pilih(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      {err && <p className="salah" role="alert">{err}</p>}
      {hasil && (
        <>
          <div className="guess">
            <b>{hasil.nama}</b>: {hasil.baris.length} langkah terbaca
            {per.length > 0 && <> · {per.map(([d, n]) => `D${d.no}: ${n}`).join(", ")}</>}
            {hasil.dilewati.length > 0 && <div className="sm mut">Dilewati: {hasil.dilewati.join("; ")}</div>}
            {galat.length > 0 && <div className="ac"><b>{galat.length} baris bermasalah.</b> Perbaiki di Excel lalu impor ulang.</div>}
          </div>
          <div className="scroll" style={{ maxHeight: "50vh", overflow: "auto", border: "1px solid var(--ln)", borderRadius: 8 }}>
            <table>
              <thead><tr><th>Lembar · baris</th><th>Dim</th><th>Kode</th><th>Langkah</th><th>Sumber bukti</th><th>Batas</th><th>Catatan</th></tr></thead>
              <tbody>
                {hasil.baris.map((b, i) => (
                  <tr key={i} style={b.galat.length ? { background: "var(--acs)" } : b.peringatan.length ? { background: "#fff7ed" } : undefined}>
                    <td className="sm nowrap">{b.lembar} · {b.baris}</td>
                    <td>{b.dimensi}</td>
                    <td>{b.kode}</td>
                    <td className="sm"><b>{b.uraian}</b><div className="mut">{b.kegiatan}</div></td>
                    <td className="sm">{b.sumber_bukti.join("; ") || "–"}</td>
                    <td className="nowrap sm">{b.batas ? fd(b.batas) : "–"}</td>
                    <td className="sm">{[...b.galat.map((x) => `✗ ${x}`), ...b.peringatan.map((x) => `! ${x}`)].join(" ") || "–"}</td>
                  </tr>
                ))}
                {!hasil.baris.length && <Kosong kolom={7}>Tidak ada baris.</Kosong>}
              </tbody>
            </table>
          </div>
        </>
      )}
      <div className="row" style={{ marginTop: 20 }}>
        <button className="gh" onClick={tutup}>Batal</button><span className="sp" />
        <button className="pri" disabled={busy || !hasil || galat.length > 0 || !hasil.baris.length} onClick={simpan}>Simpan sebagai draf</button>
      </div>
    </Modal>
  );
}
