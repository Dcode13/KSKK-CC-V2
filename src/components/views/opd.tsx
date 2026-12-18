"use client";
import { Fragment, useState } from "react";
import { lembarInstrumen } from "@/lib/impor";
import { fd, kategori, r1, SARINGAN, STL, type Langkah, type Status } from "@/lib/kskk";
import { unduh, xlsx } from "@/lib/xlsx";
import { rpc, useAksi, useApp, useLangkah, useRekap } from "../konteks";
import { Bar, IKON_BUKA, IKON_DIMENSI, Kosong, LENCANA, Muat, Peringatan, St, Svg } from "../ui";

function BelumAdaOpd() {
  return <div className="pn"><h2>OPD belum diatur</h2><p>Akun Anda belum ditautkan ke perangkat daerah. Hubungi Sekretariat Tim Pengendali.</p></div>;
}

export function IsiOpd() {
  const { sb, ref, opdSaya, role, buka } = useApp();
  const [langkah, err] = useLangkah({ opd: opdSaya?.id ?? -1, semuaRencana: true });
  const { nilai } = useRekap();
  const [dim, setDim] = useState(0);
  const [fs, setFs] = useState<Status | "">("");
  const [busy, run] = useAksi();
  if (!opdSaya) return <BelumAdaOpd />;
  if (!langkah) return <Muat err={err} />;
  if (!langkah.length)
    return (
      <div className="pn"><h2>{opdSaya.nama}</h2>
        <p>Rencana aksi KSKK perangkat daerah ini belum diimpor. Sekretariat mengimpor Form KSKK (Excel) di menu Rencana aksi OPD. Setelah disetujui, langkahnya muncul di sini untuk diisi.</p></div>
    );
  if (langkah[0].status_rencana !== "disetujui")
    return (
      <div className="pn"><h2>{opdSaya.nama}</h2>
        <p>Rencana aksi sudah diimpor ({langkah.length} langkah) dan sedang ditinjau Sekretariat. Pengisian realisasi dibuka setelah rencana aksi disetujui.</p></div>
    );

  const n = nilai.get(opdSaya.id);
  const aktif = langkah.filter((l) => l.status !== "tidak_berlaku");
  const scope = langkah.filter((l) => !dim || l.dimensi === dim);
  const cnt: Partial<Record<Status, number>> = {};
  scope.forEach((l) => { cnt[l.status] = (cnt[l.status] || 0) + 1; });
  const siap = langkah.filter((l) => l.siap_diajukan).length;

  const head = (
    <div className="row mb">
      <div>
        <h2>Rencana aksi KSKK {opdSaya.nama}</h2>
        <p className="mut sm" style={{ margin: "6px 0 0" }}>
          {aktif.length} langkah. Pilih dimensi, isi realisasi dan unggah bukti, lalu ajukan. Berkas diperiksa Sekretariat dan nilainya ditetapkan Sekretaris Tim.
        </p>
      </div>
      <span className="sp" />
      <div className="row">
        {role === "kepala_opd" && (
          <button className="pri" disabled={busy || !siap} title="Mengajukan semua langkah berstatus draf yang sudah berisi tanggal dan minimal satu bukti"
            onClick={() => run(async () => { const k = await rpc<number>(sb, "ajukan_semua_siap", {}); return k; }, `Semua isian yang lengkap diajukan ke Sekretariat.`)}>
            Ajukan semua yang siap · {siap}
          </button>
        )}
        <button onClick={() => unduh(xlsx(lembarInstrumen(opdSaya, ref.dimensi, langkah, n)), `Instrumen_KSKK_${opdSaya.kode}.xlsx`)}>Unduh instrumen Excel</button>
      </div>
    </div>
  );
  const chips = (
    <div className="row sm" style={{ marginBottom: 12 }}>
      {SARINGAN.map((s) => (
        <button key={s} className={`kc ${fs === s ? "pri" : ""}`} aria-pressed={fs === s} onClick={() => setFs(fs === s ? "" : s)}>{STL[s]} · {cnt[s] || 0}</button>
      ))}
      {fs && <button className="gh kc" onClick={() => setFs("")}>Semua status</button>}
    </div>
  );

  if (!dim && !fs) {
    const dimAda = ref.dimensi.filter((d) => aktif.some((l) => l.dimensi === d.no));
    return (
      <>
        {head}{chips}
        <ol className="flow">
          {dimAda.map((d) => {
            const its = aktif.filter((l) => l.dimensi === d.no);
            const c: Partial<Record<Status, number>> = {};
            its.forEach((l) => { c[l.status] = (c[l.status] || 0) + 1; });
            const total = its.length;
            const sub = (c.terverifikasi || 0) + (c.diajukan || 0) + (c.diperiksa || 0);
            const bs = its.map((l) => l.batas).sort();
            const st = c.terverifikasi === total ? "done" : c.lewat ? "late" : sub || c.dikembalikan || its.some((l) => l.tanggal) ? "run" : "wait";
            const stTxt = { done: "Selesai, semua terverifikasi", late: `${c.lewat} langkah lewat batas`, run: "Sedang berjalan", wait: "Belum dimulai" }[st];
            const v = n?.dims[d.no];
            return (
              <li key={d.no} className={`step ${st}`}>
                <button className="sbtn" onClick={() => { setDim(d.no); scrollTo(0, 0); }} aria-label={`Buka Dimensi ${d.no} ${d.nama}`}>
                  <span className="ib"><Svg d={IKON_DIMENSI[d.no]} /><span className="bd"><Svg d={LENCANA[st]} /></span></span>
                  <span className="sm mut">Dimensi {d.no}</span>
                  <b className="stt">{d.nama}</b>
                  <span className="dr">{fd(bs[0])} – {fd(bs[bs.length - 1])}</span>
                  <span className="sx">{stTxt} · {sub} dari {total} langkah diajukan{c.dikembalikan ? ` · ${c.dikembalikan} dikembalikan` : ""}</span>
                  {v != null && <span className="sv">Nilai <b style={{ color: kategori(v)[1] }}>{r1(v)}</b> {kategori(v)[0]}</span>}
                  <span className="go"><Svg d={IKON_BUKA} /> Buka langkah</span>
                </button>
              </li>
            );
          })}
        </ol>
      </>
    );
  }

  const list = scope.filter((l) => !fs || l.status === fs);
  const d = dim ? ref.dimensi.find((x) => x.no === dim) : null;
  return (
    <>
      {head}
      <div className="row" style={{ marginBottom: 12 }}>
        <button onClick={() => { setDim(0); setFs(""); }}>← Semua dimensi</button>
        {d && <h2>Dimensi {d.no}. {d.nama}</h2>}
      </div>
      {chips}
      <TabelLangkah list={list} grup={!dim} buka={buka} />
    </>
  );
}

function TabelLangkah({ list, grup, buka }: { list: Langkah[]; grup: boolean; buka: (id: number) => void }) {
  const kunci = (l: Langkah) => `${l.dimensi}|${l.kegiatan}`;
  return (
    <div className="pn tb">
      <table className="stack">
        <thead><tr><th>Kode</th><th>Langkah & bukti</th><th>Batas waktu</th><th>Realisasi</th><th>Status & nilai</th><th></th></tr></thead>
        <tbody>
          {list.map((l, i) => {
            const baru = i === 0 || kunci(list[i - 1]) !== kunci(l);
            const bisaIsi = l.status_isian == null || l.status_isian === "draf" || l.status_isian === "dikembalikan";
            return (
              <Fragment key={l.id}>
                {baru && <tr className="g"><td colSpan={6}>{grup ? `Dimensi ${l.dimensi} · ` : ""}{l.kegiatan}</td></tr>}
                <tr>
                  <td>{l.kode}</td>
                  <td><b>{l.uraian}</b><div className="sm mut">{l.sumber_bukti.join("; ") || "Bukti dokumen"} · <b>{l.n_bukti}/{l.n_slot} bukti</b></div></td>
                  <td className="nowrap">{fd(l.batas)}<div><Peringatan l={l} /></div></td>
                  <td>{l.tanggal ? fd(l.tanggal) : "–"}</td>
                  <td><St s={l.status} />{l.nilai != null && <> <span className="sc">{r1(l.nilai)}</span></>}</td>
                  <td><button onClick={() => buka(l.id)}>{bisaIsi && !l.tidak_berlaku ? "Isi" : "Lihat"}</button></td>
                </tr>
              </Fragment>
            );
          })}
          {!list.length && <Kosong kolom={6}>Tidak ada langkah dengan filter ini.</Kosong>}
        </tbody>
      </table>
    </div>
  );
}

export function NilaiSaya() {
  const { ref, opdSaya } = useApp();
  const [langkah, err] = useLangkah({ opd: opdSaya?.id ?? -1 });
  const { rekap, nilai } = useRekap();
  if (!opdSaya) return <BelumAdaOpd />;
  if (!langkah || !rekap) return <Muat err={err} />;
  const n = nilai.get(opdSaya.id);
  const [kt, kc] = kategori(n?.total);
  const c = (s: Status) => langkah.filter((l) => l.status === s).length;
  return (
    <>
      <div className="row mb"><h2>Nilai KSKK {opdSaya.nama}</h2><span className="sp" />
        <button onClick={() => unduh(xlsx(lembarInstrumen(opdSaya, ref.dimensi, langkah, n)), `Instrumen_KSKK_${opdSaya.kode}.xlsx`)}>Unduh instrumen Excel</button>
      </div>
      <div className="kpis">
        <div><div className="sm mut">Nilai KSKK {opdSaya.singkatan}</div><div className="big" style={{ color: kc }}>{r1(n?.total)}</div><b>{kt}</b></div>
        <div><div className="sm mut">Terverifikasi</div><div className="n">{c("terverifikasi")}</div><div className="sm mut">dari {langkah.filter((l) => l.status !== "tidak_berlaku").length} langkah</div></div>
        <div><div className="sm mut">Menunggu pemeriksaan</div><div className="n">{c("diajukan") + c("diperiksa")}</div></div>
        <div><div className="sm mut">Lewat batas, belum dilapor</div><div className="n" style={{ color: "var(--ac)" }}>{c("lewat")}</div></div>
      </div>
      <div className="pn" style={{ marginTop: 16 }}>
        <h3 style={{ marginBottom: 12 }}>Nilai per dimensi</h3>
        <div className="bars">{ref.dimensi.map((d) => <Bar key={d.no} l={`${d.no}. ${d.nama}`} v={n?.dims[d.no]} />)}</div>
        <p className="sm mut" style={{ margin: "12px 0 0" }}>
          Nilai langkah = rata-rata skor kecepatan dan ketepatan. Langkah yang belum ditetapkan belum dihitung, kecuali yang lewat batas lebih dari 7 hari tanpa laporan (dihitung 0). Langkah Tidak Berlaku tidak dihitung.
        </p>
      </div>
    </>
  );
}

export { TabelLangkah };
