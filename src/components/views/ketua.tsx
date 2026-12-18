"use client";
import { useState } from "react";
import {
  avg, DISPOSISI, DISPOSISI_PENGARAH, fd, fdt, kategori, r1, type Arahan, type Masalah, type NilaiOpd, type Pesan,
} from "@/lib/kskk";
import { ambil, rpc, unggahLampiran, useAksi, useApp, useLoad, useRekap } from "../konteks";
import { Kosong, LampiranInput, LampiranList, Muat, Nilai, TombolYakin } from "../ui";
import { cetakRekap, eksporRekap, labelPenerima, LegendaDimensi, Matriks, useLampiran, useTitipan } from "./bersama";

export function Kendali() {
  const { sb, ref, periode, opdAktif, acuan, goto, setTitip } = useApp();
  const { nilai } = useRekap();
  const [data, err] = useLoad(async () => {
    if (!periode) return null;
    const [baru, arahan, masalah, tonggak, dok] = await Promise.all([
      ambil<{ id: number }[]>(sb.from("pesan").select("id").eq("status", "baru")),
      ambil<Arahan[]>(sb.from("arahan").select("*").eq("periode_id", periode.id)),
      ambil<Masalah[]>(sb.from("masalah").select("*").eq("periode_id", periode.id).neq("status", "Selesai")),
      ambil<{ batas: string; selesai: string | null }[]>(sb.from("tonggak_siklus").select("batas, selesai").eq("periode_id", periode.id)),
      ambil<{ keselarasan: string }[]>(sb.from("keselarasan_dokumen").select("keselarasan").eq("periode_id", periode.id)),
    ]);
    return { baru: baru.length, arahan, masalah, tonggak, dok };
  }, [periode?.id]);
  if (!data) return <Muat err={err} />;
  const open = data.arahan.filter((a) => !a.selesai);
  const late = open.filter((a) => a.tenggat < acuan).length;
  const msLate = data.tonggak.filter((t) => !t.selesai && t.batas < acuan).length;
  const dokPerlu = data.dok.filter((x) => x.keselarasan === "Perlu penyesuaian").length;
  return (
    <>
      <div className="kpis mb">
        <div><div className="sm mut">Perlu keputusan Ketua</div><div className="big" style={{ color: data.baru ? "var(--ac)" : "var(--ink)" }}>{data.baru}</div>
          <b>rekomendasi, laporan, dan arahan baru</b><div><button onClick={() => goto("masuk")} style={{ marginTop: 8 }}>Buka kotak masuk</button></div></div>
        <div><div className="sm mut">Arahan terbuka</div><div className="n">{open.length}</div><div className="sm mut">{late ? <b className="ac">{late} lewat tenggat</b> : "tidak ada yang lewat tenggat"}</div></div>
        <div><div className="sm mut">Tahapan siklus APBD lewat batas</div><div className="n" style={{ color: msLate ? "var(--ac)" : "var(--ink)" }}>{msLate}</div><div className="sm mut">dari {data.tonggak.length} tonggak</div></div>
        <div><div className="sm mut">Dokumen perlu penyesuaian</div><div className="n">{dokPerlu}</div><div className="sm mut">dari 6 dokumen</div></div>
      </div>
      <h2 style={{ marginBottom: 10 }}>Kendali per dimensi</h2>
      <div className="pn tb">
        <table className="stack">
          <thead><tr><th>Dimensi</th><th>Koordinator</th><th>Nilai rata-rata</th><th>OPD di bawah 55</th><th>Masalah terbuka</th><th>Arahan terbuka</th><th></th></tr></thead>
          <tbody>
            {ref.dimensi.map((d) => {
              const vs = opdAktif.map((o) => nilai.get(o.id)?.dims[d.no]).filter((x): x is number => x != null);
              const low = vs.filter((x) => x < 55).length;
              const mi = data.masalah.filter((x) => x.dimensi === d.no).length;
              const ar = open.filter((a) => a.penerima === "koordinator" && a.penerima_dimensi === d.no).length;
              return (
                <tr key={d.no}>
                  <td><b>{d.no}. {d.nama}</b></td>
                  <td>{d.koordinator}</td>
                  <td><Nilai v={avg(vs)} /></td>
                  <td>{low ? <b className="ac">{low} OPD</b> : "–"}</td>
                  <td>{mi ? <b className="ac">{mi}</b> : "–"}</td>
                  <td>{ar || "–"}</td>
                  <td><button onClick={() => { setTitip({ jenis: "arahan", ke: `koordinator:${d.no}` }); goto("masuk"); }}>Beri arahan</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <h2 style={{ margin: "28px 0 10px" }}>Matriks nilai OPD × dimensi</h2>
      <Matriks opd={opdAktif} dimensi={ref.dimensi} nilai={nilai} />
      <LegendaDimensi dimensi={ref.dimensi} />
    </>
  );
}

const urutPesan = (a: Pesan, b: Pesan) => (a.status === b.status ? b.dibuat.localeCompare(a.dibuat) : a.status === "baru" ? -1 : 1);

export function Masuk() {
  const { sb, ref, periode, opdAktif, acuan, toast, terkunci } = useApp();
  const pre = useTitipan("arahan");
  const [data, err] = useLoad(async () => {
    const [pesan, arahan] = await Promise.all([
      ambil<Pesan[]>(sb.from("pesan").select("*").order("dibuat", { ascending: false }).limit(100)),
      ambil<Arahan[]>(sb.from("arahan").select("*").order("dibuat", { ascending: false }).limit(200)),
    ]);
    return { pesan: pesan.sort(urutPesan), arahan };
  }, [periode?.id]);
  const lamp = useLampiran(["pesan", "disposisi", "keputusan", "arahan"], [...(data?.pesan ?? []).map((m) => m.id), ...(data?.arahan ?? []).map((a) => a.id)]);
  const [busy, run] = useAksi();
  const [form, setForm] = useState({ ke: pre?.ke ?? "koordinator:1", isi: pre?.isi ?? "", tgl: "", pesan: pre?.pesan ?? null as number | null });
  const [files, setFiles] = useState<File[]>([]);
  if (!data) return <Muat err={err} />;

  const tujuan: [string, string][] = [
    ...ref.dimensi.map((d): [string, string] => [`koordinator:${d.no}`, `Koordinator Dimensi ${d.no} · ${d.koordinator}`]),
    ["sekretaris", "Sekretaris Tim Pengendali"], ["sekretariat", "Sekretariat Tim Pengendali"],
    ...opdAktif.map((o): [string, string] => [`opd:${o.id}`, `Kepala ${o.nama}`]),
  ];
  const turunkan = (m: Pesan) => {
    setForm({ ...form, pesan: m.id, isi: m.jenis === "arahan_pengarah" ? m.isi : `Menindaklanjuti keputusan ${m.pemutus_label || "Bupati"} (${m.keputusan}) atas "${m.judul}"${m.catatan_keputusan ? `: ${m.catatan_keputusan}` : ""}.` });
    document.getElementById("aisi")?.focus();
  };
  const kirimArahan = () => {
    if (!form.isi.trim() || !form.tgl) return toast("Isi arahan dan tenggatnya dulu.");
    const [jenis, no] = form.ke.split(":");
    run(async () => {
      const r = await ambil<{ id: number }>(sb.from("arahan").insert({
        periode_id: periode?.id ?? null, pesan_id: form.pesan, penerima: jenis, isi: form.isi.trim(), tenggat: form.tgl,
        penerima_dimensi: jenis === "koordinator" ? Number(no) : null, penerima_opd: jenis === "opd" ? Number(no) : null,
      }).select("id").single());
      await unggahLampiran(sb, ref.me.id, "arahan", r.id, files);
      setForm({ ...form, isi: "", tgl: "", pesan: null });
      setFiles([]);
    }, "Arahan terkirim.");
  };
  const sumber = form.pesan ? data.pesan.find((m) => m.id === form.pesan) : null;

  return (
    <div className="grid2 nt">
      <div>
        <h2 style={{ marginBottom: 6 }}>Kotak masuk</h2>
        <p className="sm mut" style={{ margin: "0 0 12px" }}>Arahan dan keputusan Pengarah, rekomendasi koordinator dimensi, dan laporan Sekretaris Tim.</p>
        <div className="stack-y">
          {data.pesan.length ? data.pesan.map((m) => <KartuMasuk key={m.id} m={m} lamp={lamp} turunkan={turunkan} />) : <p className="mut">Kotak masuk kosong.</p>}
        </div>
      </div>
      <div>
        <h2 style={{ marginBottom: 6 }}>Beri arahan</h2>
        <div className="pn">
          <label htmlFor="atuj" style={{ marginTop: 0 }}>Kepada</label>
          <select id="atuj" value={form.ke} onChange={(e) => setForm({ ...form, ke: e.target.value })}>{tujuan.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
          <label htmlFor="aisi">Arahan</label>
          {sumber && <p className="sm" style={{ margin: "0 0 6px", color: "var(--ung)" }}><b>Menurunkan {sumber.jenis === "arahan_pengarah" ? "arahan" : "keputusan"} {sumber.pemutus_label || sumber.pengirim_label}.</b> Pilih penerima, sesuaikan isi, lalu kirim. <button className="gh kc" onClick={() => setForm({ ...form, pesan: null })}>Lepas</button></p>}
          <textarea id="aisi" value={form.isi} onChange={(e) => setForm({ ...form, isi: e.target.value })} placeholder="Contoh: Pastikan seluruh OPD mengumumkan RUP paling lambat 15 Februari." />
          <label htmlFor="atgl">Tenggat</label>
          <input type="date" id="atgl" value={form.tgl} onChange={(e) => setForm({ ...form, tgl: e.target.value })} />
          <LampiranInput files={files} setFiles={setFiles} label="Lampiran arahan (PDF), misalnya surat atau nota dinas" />
          <div className="row" style={{ marginTop: 12 }}><span className="sp" /><button className="pri" disabled={busy || terkunci} onClick={kirimArahan}>Kirim arahan</button></div>
        </div>
        <h3 style={{ margin: "20px 0 8px" }}>Arahan yang sudah diberikan</h3>
        <div className="pn tb">
          <table className="stack">
            <thead><tr><th>Kepada</th><th>Arahan</th><th>Tenggat</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {data.arahan.map((a) => {
                const lw = !a.selesai && a.tenggat < acuan;
                return (
                  <tr key={a.id}>
                    <td>{labelPenerima(a, ref.dimensi, ref.opd)}</td>
                    <td>{a.isi}<LampiranList items={lamp("arahan", a.id)} /></td>
                    <td className="nowrap" style={lw ? { color: "var(--ac)", fontWeight: 700 } : undefined}>{fd(a.tenggat)}{lw ? " · lewat" : ""}</td>
                    <td>{a.selesai ? <span className="st terverifikasi">Selesai</span> : <span className="st diajukan">Terbuka</span>}</td>
                    <td><button disabled={busy} onClick={() => run(() => rpc(sb, "tandai_arahan", { p_arahan: a.id, p_selesai: !a.selesai }))}>{a.selesai ? "Buka lagi" : "Tandai selesai"}</button></td>
                  </tr>
                );
              })}
              {!data.arahan.length && <Kosong kolom={5}>Belum ada arahan.</Kosong>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function KartuMasuk({ m, lamp, turunkan }: { m: Pesan; lamp: ReturnType<typeof useLampiran>; turunkan: (m: Pesan) => void }) {
  const { sb, ref, terkunci } = useApp();
  const [busy, run] = useAksi();
  const pilihan = m.jenis === "arahan_pengarah" ? DISPOSISI_PENGARAH : DISPOSISI;
  const [disp, setDisp] = useState(pilihan[0]);
  const [cat, setCat] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  return (
    <div className={`pn msg ${m.status}`}>
      <div className="row">
        <span className="sm mut">{m.pengirim_label} · {fdt(m.dibuat)}{m.urgensi ? ` · Urgensi: ${m.urgensi}` : ""}{m.tenggat ? ` · tenggat ${fd(m.tenggat)}` : ""}</span>
        <span className="sp" />
        {m.status === "baru" ? <span className="st diajukan">Perlu keputusan</span> : <span className="st terverifikasi">Didisposisi</span>}
      </div>
      <h3 style={{ margin: "6px 0" }}>{m.judul}</h3>
      <p style={{ margin: 0, whiteSpace: "pre-line" }}>{m.isi}</p>
      <LampiranList items={lamp("pesan", m.id)} />
      {m.status === "baru" ? (
        <>
          <label htmlFor={`disp-${m.id}`}>Disposisi</label>
          <select id={`disp-${m.id}`} value={disp} onChange={(e) => setDisp(e.target.value)}>{pilihan.map((d) => <option key={d}>{d}</option>)}</select>
          <label htmlFor={`dcat-${m.id}`}>Catatan Ketua</label>
          <input id={`dcat-${m.id}`} value={cat} onChange={(e) => setCat(e.target.value)} placeholder="Opsional" />
          <LampiranInput files={files} setFiles={setFiles} label="Lampiran disposisi (PDF)" />
          <div className="row" style={{ marginTop: 10 }}><span className="sp" />
            <button className="pri" disabled={busy || terkunci} onClick={async () => {
              const ok = await run(async () => {
                await rpc(sb, "disposisi_pesan", { p_pesan: m.id, p_disposisi: disp, p_catatan: cat });
                await unggahLampiran(sb, ref.me.id, "disposisi", m.id, files);
              }, disp === "Teruskan kepada Bupati" ? "Diteruskan ke dashboard Bupati." : "Disposisi terkirim.");
              if (ok && disp === "Turunkan sebagai arahan Ketua") turunkan(m);
            }}>Kirim disposisi</button>
          </div>
        </>
      ) : (
        <>
          <p className="sm" style={{ margin: "10px 0 0" }}><b>Disposisi {fd(m.disposisi_pada?.slice(0, 10))}:</b> {m.disposisi}{m.catatan_ketua ? ` · ${m.catatan_ketua}` : ""}</p>
          <LampiranList items={lamp("disposisi", m.id)} label="Lampiran disposisi" />
          {m.keputusan && (
            <>
              <p className="sm" style={{ margin: "8px 0 0" }}><span className="st terverifikasi">Keputusan {m.pemutus_label || "Bupati"}: {m.keputusan}</span>{m.catatan_keputusan ? ` ${m.catatan_keputusan}` : ""}</p>
              <LampiranList items={lamp("keputusan", m.id)} label="Lampiran keputusan" />
            </>
          )}
          {(m.keputusan || m.jenis === "arahan_pengarah") && (
            <div className="row" style={{ marginTop: 8 }}><span className="sp" /><button onClick={() => turunkan(m)}>Turunkan sebagai arahan</button></div>
          )}
        </>
      )}
    </div>
  );
}

type Hasil = { opd_id: number; nilai_dimensi: Record<string, number>; nilai: number | null; kategori: string | null; peringkat: number | null; ditetapkan_pada: string };

export function Evaluasi() {
  const { sb, ref, periode, opdAktif, acuan, terkunci } = useApp();
  const { rekap, nilai, err } = useRekap();
  const [hasil] = useLoad(
    () => (periode ? ambil<Hasil[]>(sb.from("hasil_evaluasi").select("*").eq("periode_id", periode.id).order("peringkat", { nullsFirst: false })) : Promise.resolve([])),
    [periode?.id],
  );
  const [busy, run] = useAksi();
  if (!periode) return <p>Periode aktif belum diatur.</p>;
  if (!rekap || !hasil) return <Muat err={err} />;
  const judul = `Hasil Evaluasi KSKK ${periode.nama}`;
  const peta = new Map<number, NilaiOpd>(hasil.map((h) => [h.opd_id, {
    dims: Object.fromEntries(Object.entries(h.nilai_dimensi).map(([k, v]) => [Number(k), Number(v)])), total: h.nilai == null ? null : Number(h.nilai), rows: [],
  }]));
  const tampil = terkunci && hasil.length ? peta : nilai;
  return (
    <>
      <div className="row mb">
        <div>
          <h2>Hasil evaluasi {periode.nama}</h2>
          <p className="sm mut" style={{ margin: "6px 0 0" }}>
            {terkunci
              ? `Hasil evaluasi ditetapkan ${hasil[0] ? fdt(hasil[0].ditetapkan_pada) : ""}. Periode dikunci: isian, pemeriksaan, dan penetapan nilai tidak dapat diubah lagi.`
              : `Pratinjau nilai per ${fd(acuan)}. Saat Ketua menetapkan, nilai per dimensi, nilai total, kategori, dan peringkat setiap OPD disimpan, lalu periode dikunci.`}
          </p>
        </div>
        <span className="sp" />
        <button onClick={() => eksporRekap(opdAktif, ref.dimensi, tampil, judul)}>Unduh Excel</button>
        <button onClick={() => cetakRekap(opdAktif, ref.dimensi, tampil, judul, terkunci ? "Hasil evaluasi yang ditetapkan Ketua Tim" : `Pratinjau per ${fd(acuan)}`)}>Cetak / PDF</button>
        {!terkunci && (
          <TombolYakin className="pri" disabled={busy} yakin="Yakin? Periode akan dikunci. Klik lagi"
            onClick={() => run(() => rpc(sb, "tetapkan_evaluasi", { p_periode: periode.id }), "Hasil evaluasi ditetapkan dan periode dikunci.")}>
            Tetapkan hasil dan kunci periode
          </TombolYakin>
        )}
      </div>
      {terkunci && hasil.length > 0 && (
        <div className="pn tb mb">
          <table className="stack">
            <thead><tr><th>Peringkat</th><th>Perangkat daerah</th><th>Nilai</th><th>Kategori</th></tr></thead>
            <tbody>
              {hasil.map((h) => (
                <tr key={h.opd_id}>
                  <td className="sc">{h.peringkat ?? "–"}</td>
                  <td>{ref.opd.find((o) => o.id === h.opd_id)?.nama}</td>
                  <td className="sc" style={{ color: kategori(h.nilai == null ? null : Number(h.nilai))[1] }}>{r1(h.nilai == null ? null : Number(h.nilai))}</td>
                  <td>{h.kategori ?? "Belum ada nilai"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Matriks opd={opdAktif} dimensi={ref.dimensi} nilai={tampil} />
      <LegendaDimensi dimensi={ref.dimensi} />
    </>
  );
}
