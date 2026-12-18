"use client";
import { useState } from "react";
import { avg, fd, kategori, r1, STATUS_MASALAH, STL, type Masalah, type Pesan, type Rapat } from "@/lib/kskk";
import { ambil, rpc, unggahLampiran, useAksi, useApp, useLangkah, useLoad, useRekap } from "../konteks";
import { Bar, DimSwitch, Kosong, LampiranInput, LampiranList, Muat, PilihOpd, St } from "../ui";
import { PesanTerkirim, useLampiran, useTitipan } from "./bersama";

const namaDim = (app: ReturnType<typeof useApp>) => app.ref.dimensi.find((d) => d.no === app.dim);

export function Antre() {
  const app = useApp();
  const { dim, buka, setTitip, goto } = app;
  const d = namaDim(app);
  const [mine, err] = useLangkah({ dimensi: dim });
  if (!d) return <p>Akun ini belum ditetapkan sebagai koordinator dimensi.</p>;
  if (!mine) return <><DimSwitch /><Muat err={err} /></>;
  const prob = mine.filter((l) => ["lewat", "dikembalikan"].includes(l.status) || (l.nilai != null && l.nilai < 75));
  const c = (s: string) => mine.filter((l) => l.status === s).length;
  return (
    <>
      <DimSwitch />
      <h2>Dimensi {d.no}. {d.nama}</h2>
      <p className="mut sm lead">{c("lewat")} lewat batas · {c("dikembalikan")} dikembalikan · {c("diajukan") + c("diperiksa")} menunggu pemeriksaan atau penetapan · {c("terverifikasi")} terverifikasi</p>
      {!mine.length ? <div className="pn"><p>Belum ada langkah untuk dimensi ini pada rencana aksi OPD yang sudah disetujui.</p></div> : (
        <>
          <h3 style={{ marginBottom: 8 }}>Langkah bermasalah yang perlu ditindaklanjuti</h3>
          <div className="pn tb">
            <table className="stack">
              <thead><tr><th>Perangkat daerah</th><th>Langkah</th><th>Batas</th><th>Status & nilai</th><th>Rekomendasi</th><th></th></tr></thead>
              <tbody>
                {prob.map((l) => (
                  <tr key={l.id}>
                    <td>{l.opd_nama}</td>
                    <td><span className="sm mut">{l.kode}</span> <b>{l.uraian}</b></td>
                    <td className="nowrap">{fd(l.batas)}</td>
                    <td><St s={l.status} />{l.nilai != null && <> <span className="sc">{r1(l.nilai)}</span></>}</td>
                    <td className="sm">{l.rekomendasi || <span className="mut">Belum ada</span>}</td>
                    <td>
                      <div style={{ display: "grid", gap: 6 }}>
                        <button onClick={() => buka(l.id)}>Rekomendasi langkah</button>
                        <button onClick={() => { setTitip({ jenis: "masalah", judul: `${l.kode} ${l.uraian} bermasalah`, opd: [l.opd_id], sebab: `${l.opd_singkatan}: ${STL[l.status]}. ` }); goto("masalah"); }}>Catat masalah</button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!prob.length && <Kosong kolom={6}>Tidak ada langkah bermasalah.</Kosong>}
              </tbody>
            </table>
          </div>
        </>
      )}
      <p className="sm mut">Sesuai SK Tim Pengendali, koordinator dimensi mengidentifikasi dan menangani permasalahan, mengoordinasikan perangkat daerah, dan memberi rekomendasi kepada Bupati. Pemeriksaan berkas oleh Sekretariat dan penetapan nilai oleh Sekretaris Tim.</p>
    </>
  );
}

function useMasalah() {
  const { sb, periode, dim } = useApp();
  return useLoad(
    () => (periode ? ambil<Masalah[]>(sb.from("masalah").select("*").eq("periode_id", periode.id).eq("dimensi", dim).order("dibuat", { ascending: false })) : Promise.resolve([])),
    [periode?.id, dim],
  );
}

export function Masalah() {
  const app = useApp();
  const { sb, ref, dim, periode, opdAktif, namaOpd, terkunci, setTitip, goto } = app;
  const d = namaDim(app);
  const pre = useTitipan("masalah");
  const [list, err] = useMasalah();
  const [mine] = useLangkah({ dimensi: dim });
  const { nilai } = useRekap();
  const lamp = useLampiran(["masalah"], (list ?? []).map((x) => x.id));
  const [busy, run] = useAksi();
  const [f, setF] = useState({ judul: pre?.judul ?? "", opd: pre?.opd ?? [], sebab: pre?.sebab ?? "", tl: "", pj: "", tgl: "", lintas: false });
  const [files, setFiles] = useState<File[]>([]);
  if (!d) return <p>Akun ini belum ditetapkan sebagai koordinator dimensi.</p>;

  const grp: Record<string, number> = {};
  (mine ?? []).forEach((l) => {
    if (["lewat", "dikembalikan"].includes(l.status) || (l.nilai != null && l.nilai < 75)) grp[l.kegiatan] = (grp[l.kegiatan] || 0) + 1;
  });
  const pola = Object.entries(grp).sort((a, b) => b[1] - a[1]);
  const low = opdAktif.filter((o) => { const v = nilai.get(o.id)?.dims[dim]; return v != null && v < 55; });
  const simpan = () => {
    if (!f.judul.trim()) return app.toast("Tulis permasalahannya dulu.");
    run(async () => {
      const r = await ambil<{ id: number }>(sb.from("masalah").insert({
        periode_id: periode!.id, dimensi: dim, judul: f.judul.trim(), opd_ids: f.opd, penyebab: f.sebab.trim() || null,
        tindak_lanjut: f.tl.trim() || null, penanggung_jawab: f.pj.trim() || null, tenggat: f.tgl || null, lintas_sektor: f.lintas,
      }).select("id").single());
      await unggahLampiran(sb, ref.me.id, "masalah", r.id, files);
      setF({ judul: "", opd: [], sebab: "", tl: "", pj: "", tgl: "", lintas: false });
      setFiles([]);
    }, "Masalah tercatat.");
  };

  return (
    <>
      <DimSwitch />
      <h2>Register masalah Dimensi {d.no}. {d.nama}</h2>
      <p className="sm mut lead">Identifikasi, analisis, penanganan, dan langkah tindak lanjut permasalahan di dimensi.</p>
      <div className="grid2 nt">
        <div className="pn">
          <h3>Analisis</h3>
          <p className="sm mut" style={{ margin: "6px 0" }}>Kegiatan dengan langkah bermasalah terbanyak (seluruh OPD):</p>
          {pola.length ? (
            <div className="bars">{pola.slice(0, 5).map(([g, c]) => (
              <div key={g} className="bar"><span className="l">{g}</span><span className="t"><i style={{ width: `${Math.min(100, c * 10)}%`, background: "var(--ac)" }} /></span><span className="v">{c}</span></div>
            ))}</div>
          ) : <p className="sm">Tidak ada.</p>}
          <p className="sm mut" style={{ margin: "14px 0 4px" }}>OPD dengan nilai dimensi di bawah 55:</p>
          <p className="sm" style={{ margin: 0 }}>{low.length ? low.map((o) => o.nama).join(", ") : "Tidak ada."}</p>
        </div>
        <div className="pn">
          <h3>Catat masalah</h3>
          <label htmlFor="ijud">Permasalahan</label>
          <input id="ijud" value={f.judul} onChange={(e) => setF({ ...f, judul: e.target.value })} placeholder="Contoh: Pengumuman RUP terlambat di banyak OPD" />
          <label htmlFor="iopd">OPD terkait</label>
          <PilihOpd id="iopd" opd={opdAktif} value={f.opd} onChange={(opd) => setF({ ...f, opd })} />
          <label htmlFor="isebab">Penyebab (hasil analisis)</label>
          <textarea id="isebab" value={f.sebab} onChange={(e) => setF({ ...f, sebab: e.target.value })} />
          <label htmlFor="itl">Langkah tindak lanjut</label>
          <textarea id="itl" value={f.tl} onChange={(e) => setF({ ...f, tl: e.target.value })} />
          <div className="row" style={{ gap: 12 }}>
            <div className="f1"><label htmlFor="ipj">Penanggung jawab</label><input id="ipj" value={f.pj} onChange={(e) => setF({ ...f, pj: e.target.value })} /></div>
            <div className="f1"><label htmlFor="itgl">Tenggat</label><input type="date" id="itgl" value={f.tgl} onChange={(e) => setF({ ...f, tgl: e.target.value })} /></div>
          </div>
          <LampiranInput files={files} setFiles={setFiles} label="Bukti atau dokumen pendukung (PDF)" />
          <label className="cb"><input type="checkbox" checked={f.lintas} onChange={(e) => setF({ ...f, lintas: e.target.checked })} /> Lintas sektor / strategis, perlu koordinasi beberapa OPD</label>
          <div className="row" style={{ marginTop: 12 }}><span className="sp" /><button className="pri" disabled={busy || terkunci} onClick={simpan}>Simpan masalah</button></div>
        </div>
      </div>
      <h3 style={{ margin: "24px 0 8px" }}>Daftar masalah</h3>
      {!list ? <Muat err={err} /> : (
        <div className="pn tb">
          <table className="stack">
            <thead><tr><th>Masalah</th><th>Penyebab</th><th>Tindak lanjut</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {list.map((x) => (
                <tr key={x.id}>
                  <td><b>{x.judul}</b>{x.lintas_sektor && <> <span className="st diajukan">Lintas sektor</span></>}
                    <div className="sm mut">{x.opd_ids.map(namaOpd).join(", ")}</div><LampiranList items={lamp("masalah", x.id)} /></td>
                  <td className="sm">{x.penyebab || "–"}</td>
                  <td className="sm">{x.tindak_lanjut || "–"}<div className="mut">PJ: {x.penanggung_jawab || "–"} · tenggat {x.tenggat ? fd(x.tenggat) : "–"}</div></td>
                  <td>
                    <select aria-label={`Status ${x.judul}`} value={x.status} disabled={busy || terkunci}
                      onChange={(e) => run(() => ambil(sb.from("masalah").update({ status: e.target.value }).eq("id", x.id)), "Status masalah diperbarui.")}>
                      {STATUS_MASALAH.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </td>
                  <td>
                    <div style={{ display: "grid", gap: 6 }}>
                      {x.lintas_sektor && x.status !== "Selesai" && <button onClick={() => { setTitip({ jenis: "rapat", masalah: x.id }); goto("koordinasi"); }}>Jadwalkan koordinasi</button>}
                      <button onClick={() => { setTitip({ jenis: "rekom", masalah: x.id }); goto("rekom"); }}>Jadikan rekomendasi</button>
                    </div>
                  </td>
                </tr>
              ))}
              {!list.length && <Kosong kolom={5}>Belum ada masalah tercatat. Catat dari formulir di atas atau dari tombol Catat masalah di Pantauan dimensi.</Kosong>}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/** Kartu rapat koordinasi: notulen dan lampiran hasil (koordinator dan Sekretariat). */
export function KartuRapat({ r, masalah, lamp, stf }: { r: Rapat; masalah?: Masalah; lamp: ReturnType<typeof useLampiran>; stf?: boolean }) {
  const { sb, ref, namaOpd, terkunci, acuan } = useApp();
  const [busy, run] = useAksi();
  const [not, setNot] = useState(r.notulen ?? "");
  const [files, setFiles] = useState<File[]>([]);
  const d = ref.dimensi.find((x) => x.no === r.dimensi);
  const ada = r.notulen || lamp("rapat", r.id)?.length;
  return (
    <div className="pn">
      <div className="row">
        <b>{fd(r.tanggal)}</b>
        <span className="sm mut">{stf ? `Dimensi ${d?.no} · ${d?.koordinator}` : ""}{r.tempat ? `${stf ? " · " : ""}${r.tempat}` : ""}
          {!stf && (r.undangan_terkirim ? ` · undangan dikirim Sekretariat ${fd(r.undangan_terkirim)}` : " · undangan belum dikirim Sekretariat")}</span>
        <span className="sp" />
        {stf ? (r.undangan_terkirim ? <span className="st terverifikasi">Undangan terkirim {fd(r.undangan_terkirim)}</span>
          : <button disabled={busy || terkunci} onClick={() => run(() => ambil(sb.from("rapat").update({ undangan_terkirim: acuan }).eq("id", r.id)), "Undangan ditandai terkirim.")}>Tandai undangan terkirim</button>)
          : ada ? <span className="st terverifikasi">Ada hasil</span> : <span className="st diajukan">Terjadwal</span>}
      </div>
      <p style={{ margin: "6px 0" }}>{masalah?.judul ?? "–"}</p>
      <p className="sm mut" style={{ margin: 0 }}>Diundang: {r.opd_ids.map(namaOpd).join(", ") || "–"}</p>
      <label htmlFor={`rn${r.id}`}>Notulen / kesepakatan</label>
      <textarea id={`rn${r.id}`} value={not} onChange={(e) => setNot(e.target.value)} />
      <LampiranList items={lamp("rapat", r.id)} label="Terunggah" />
      <LampiranInput files={files} setFiles={setFiles} label="Tambah notulen / berita acara / daftar hadir (PDF)" />
      <div className="row" style={{ marginTop: 10 }}><span className="sp" />
        <button disabled={busy || terkunci} onClick={() => run(async () => {
          await ambil(sb.from("rapat").update({ notulen: not.trim() || null }).eq("id", r.id));
          await unggahLampiran(sb, ref.me.id, "rapat", r.id, files);
          setFiles([]);
        }, "Hasil koordinasi tersimpan.")}>Simpan hasil</button>
      </div>
    </div>
  );
}

export function Koordinasi() {
  const app = useApp();
  const { sb, dim, periode, opdAktif, terkunci } = app;
  const d = namaDim(app);
  const pre = useTitipan("rapat");
  const [masalah] = useMasalah();
  const [rapat, err] = useLoad(
    () => (periode ? ambil<Rapat[]>(sb.from("rapat").select("*").eq("periode_id", periode.id).eq("dimensi", dim).order("tanggal", { ascending: false })) : Promise.resolve([])),
    [periode?.id, dim],
  );
  const lamp = useLampiran(["rapat"], (rapat ?? []).map((r) => r.id));
  const [busy, run] = useAksi();
  const [f, setF] = useState({ masalah: pre?.masalah ? String(pre.masalah) : "", tgl: "", tempat: "", opd: [] as number[] });
  if (!d) return <p>Akun ini belum ditetapkan sebagai koordinator dimensi.</p>;
  const lin = (masalah ?? []).filter((x) => x.lintas_sektor && x.status !== "Selesai");
  const simpan = () => {
    if (!f.masalah || !f.tgl) return app.toast("Pilih masalah dan tanggal rapat dulu.");
    run(async () => {
      await ambil(sb.from("rapat").insert({ periode_id: periode!.id, dimensi: dim, masalah_id: Number(f.masalah), tanggal: f.tgl, tempat: f.tempat.trim() || null, opd_ids: f.opd }));
      const m = lin.find((x) => x.id === Number(f.masalah));
      if (m?.status === "Terbuka") await ambil(sb.from("masalah").update({ status: "Dalam penanganan" }).eq("id", m.id));
      setF({ masalah: "", tgl: "", tempat: "", opd: [] });
    }, "Rapat koordinasi dijadwalkan. Sekretariat mendapat notifikasi untuk mengirim undangan.");
  };
  return (
    <>
      <DimSwitch />
      <h2>Koordinasi OPD Dimensi {d.no}. {d.nama}</h2>
      <p className="sm mut lead">Mengoordinasikan OPD untuk menyelesaikan masalah perencanaan, penganggaran, dan pelaksanaan APBD yang bersifat lintas sektor dan strategis.</p>
      <div className="grid2 nt">
        <div className="pn">
          <h3>Jadwalkan rapat koordinasi</h3>
          <label htmlFor="rmas">Masalah yang dibahas</label>
          <select id="rmas" value={f.masalah} onChange={(e) => {
            const m = lin.find((x) => x.id === Number(e.target.value));
            setF({ ...f, masalah: e.target.value, opd: f.opd.length ? f.opd : m?.opd_ids ?? [] });
          }}>
            <option value="">Pilih masalah lintas sektor</option>
            {lin.map((x) => <option key={x.id} value={x.id}>{x.judul}</option>)}
          </select>
          <div className="row" style={{ gap: 12 }}>
            <div className="f1"><label htmlFor="rtgl">Tanggal rapat</label><input type="date" id="rtgl" value={f.tgl} onChange={(e) => setF({ ...f, tgl: e.target.value })} /></div>
            <div className="f1"><label htmlFor="rtem">Tempat</label><input id="rtem" value={f.tempat} onChange={(e) => setF({ ...f, tempat: e.target.value })} placeholder="Ruang rapat Sekda" /></div>
          </div>
          <label htmlFor="ropd">OPD diundang</label>
          <PilihOpd id="ropd" opd={opdAktif} value={f.opd} onChange={(opd) => setF({ ...f, opd })} />
          <div className="row" style={{ marginTop: 12 }}><span className="sp" /><button className="pri" disabled={busy || terkunci} onClick={simpan}>Simpan jadwal</button></div>
        </div>
        <div>
          <h3 style={{ marginBottom: 8 }}>Agenda dan hasil koordinasi</h3>
          {!rapat ? <Muat err={err} /> : (
            <div className="stack-y">
              {rapat.length ? rapat.map((r) => <KartuRapat key={r.id} r={r} masalah={masalah?.find((x) => x.id === r.masalah_id)} lamp={lamp} />)
                : <p className="mut">Belum ada agenda. Tandai masalah sebagai lintas sektor di Register masalah, lalu jadwalkan di sini.</p>}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export function Rekom() {
  const app = useApp();
  const { sb, ref, dim, periode, opdAktif, terkunci } = app;
  const d = namaDim(app);
  const pre = useTitipan("rekom");
  const [masalah] = useMasalah();
  const { nilai } = useRekap();
  const [sent, err] = useLoad(
    () => ambil<Pesan[]>(sb.from("pesan").select("*").eq("jenis", "rekomendasi").eq("dimensi", dim).order("dibuat", { ascending: false })),
    [dim, periode?.id],
  );
  const lamp = useLampiran(["pesan", "disposisi", "keputusan"], (sent ?? []).map((m) => m.id));
  const [busy, run] = useAksi();
  const [f, setF] = useState<{ judul: string; usul: string; urg: string } | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  if (!d) return <p>Akun ini belum ditetapkan sebagai koordinator dimensi.</p>;
  const asal = pre && masalah?.find((x) => x.id === pre.masalah);
  const form = f ?? { judul: asal?.judul ?? "", usul: asal?.tindak_lanjut ?? "", urg: "Biasa" };
  const v = avg(opdAktif.map((o) => nilai.get(o.id)?.dims[dim]).filter((x): x is number => x != null));
  const open = (masalah ?? []).filter((x) => x.status !== "Selesai");
  const kirim = () => {
    if (!form.judul.trim() || !form.usul.trim()) return app.toast("Isi isu dan usulan kebijakan dulu.");
    const isi = `Dasar: nilai Dimensi ${d.no} ${r1(v)} (${kategori(v)[0]}), ${open.length} masalah terbuka. Usulan: ${form.usul.trim()}`;
    run(async () => {
      const id = await rpc<number>(sb, "kirim_pesan", { p_jenis: "rekomendasi", p_judul: form.judul, p_isi: isi, p_dimensi: dim, p_urgensi: form.urg, p_tenggat: null });
      await unggahLampiran(sb, ref.me.id, "pesan", id, files);
      setF({ judul: "", usul: "", urg: "Biasa" });
      setFiles([]);
    }, "Rekomendasi terkirim ke kotak masuk Ketua Tim.");
  };
  return (
    <>
      <DimSwitch />
      <div className="grid2 nt">
        <div>
          <h2>Rekomendasi kebijakan kepada Bupati</h2>
          <p className="sm mut" style={{ margin: "6px 0 12px" }}>Dikirim melalui Ketua Tim (Sekda).</p>
          <div className="pn">
            <label style={{ marginTop: 0 }}>Dasar data dimensi (otomatis)</label>
            <ul className="sm ls">
              <li>Nilai rata-rata Dimensi {d.no}: {r1(v)} ({kategori(v)[0]})</li>
              <li>Masalah terbuka: {open.length}{open.length ? ` (${open.map((x) => x.judul).join("; ")})` : ""}</li>
            </ul>
            <label htmlFor="kjud">Isu</label>
            <input id="kjud" value={form.judul} onChange={(e) => setF({ ...form, judul: e.target.value })} />
            <label htmlFor="kusul">Usulan kebijakan</label>
            <textarea id="kusul" value={form.usul} onChange={(e) => setF({ ...form, usul: e.target.value })} />
            <label htmlFor="kurg">Urgensi</label>
            <select id="kurg" value={form.urg} onChange={(e) => setF({ ...form, urg: e.target.value })}><option>Biasa</option><option>Segera</option><option>Sangat segera</option></select>
            <LampiranInput files={files} setFiles={setFiles} label="Dokumen pendukung (PDF), misalnya kajian atau notulen" />
            <div className="row" style={{ marginTop: 12 }}><span className="sp" /><button className="pri" disabled={busy || terkunci} onClick={kirim}>Kirim ke Ketua Tim</button></div>
          </div>
        </div>
        <div>
          <h2>Rekomendasi terkirim</h2>
          {!sent ? <Muat err={err} /> : (
            <div className="stack-y" style={{ marginTop: 12 }}>
              {sent.length ? sent.map((m) => <PesanTerkirim key={m.id} m={m} lamp={lamp} />) : <p className="mut">Belum ada rekomendasi.</p>}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export function RekapDimensi() {
  const app = useApp();
  const { opdAktif, dim } = app;
  const d = namaDim(app);
  const { rekap, nilai, err } = useRekap();
  if (!d) return <p>Akun ini belum ditetapkan sebagai koordinator dimensi.</p>;
  if (!rekap) return <><DimSwitch /><Muat err={err} /></>;
  const rows = opdAktif.map((o) => [o, nilai.get(o.id)?.dims[dim] ?? null] as const).sort((a, b) => (b[1] ?? -1) - (a[1] ?? -1));
  return (
    <>
      <DimSwitch />
      <h2>Nilai Dimensi {d.no}. {d.nama} per perangkat daerah</h2>
      <p className="mut sm lead">Rata-rata nilai langkah dimensi ini pada setiap OPD. Kosong berarti belum ada langkah yang dinilai.</p>
      <div className="pn"><div className="bars">{rows.map(([o, v]) => <Bar key={o.id} l={o.nama} v={v} />)}</div></div>
    </>
  );
}
