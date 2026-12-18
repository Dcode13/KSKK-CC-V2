"use client";
import { useState } from "react";
import {
  fd, fdt, isOpd, kecTxt, r1, skorKecepatan, slotBukti, ukuranTeks, usulanSistem,
  type Bukti, type Langkah, type Peran, type Riwayat,
} from "@/lib/kskk";
import { ambil, hapusBukti, rpc, unggahBukti, useAksi, useApp, useLoad } from "./konteks";
import { Modal, Muat, Peringatan, St } from "./ui";

const SKOR: [number, string][] = [[100, "Lengkap dan sesuai (100)"], [50, "Sebagian (50)"], [0, "Tidak ada / tidak sesuai (0)"]];

export function LangkahModal({ id, onClose }: { id: number; onClose: () => void }) {
  const app = useApp();
  const { sb, role, dims, terkunci, periode, lihat, toast, acuan } = app;
  const [data, err] = useLoad(async () => {
    const [l, bukti, riwayat] = await Promise.all([
      ambil<Langkah>(sb.from("v_langkah").select("*").eq("id", id).single()),
      ambil<Bukti[]>(sb.from("bukti").select("*").eq("langkah_id", id).order("slot")),
      ambil<Riwayat[]>(sb.from("riwayat").select("*").eq("langkah_id", id).order("waktu")),
    ]);
    return { l, bukti, riwayat };
  }, [id]);

  return (
    <Modal onClose={onClose} label="Langkah rencana aksi">
      {!data ? <Muat err={err} /> : (
        <Isi key={data.l.diubah ?? "baru"} {...data} onClose={onClose} app={{ role, dims, terkunci, dibuka: periode?.status === "dibuka", lihat, toast, acuan }} sb={sb} />
      )}
    </Modal>
  );
}

function Isi({ l, bukti, riwayat, onClose, app, sb }: {
  l: Langkah; bukti: Bukti[]; riwayat: Riwayat[]; onClose: () => void;
  app: { role: Peran; dims: number[]; terkunci: boolean; dibuka: boolean; lihat: ReturnType<typeof useApp>["lihat"]; toast: (t: string) => void; acuan: string };
  sb: ReturnType<typeof useApp>["sb"];
}) {
  const { role, dims, terkunci, dibuka, lihat, toast, acuan } = app;
  const [busy, run] = useAksi();
  const sl = slotBukti(l.sumber_bukti);
  const bySlot = new Map(bukti.map((b) => [b.slot, b]));
  const nDone = sl.filter((_, n) => bySlot.has(n)).length;
  const isian = l.status_isian;
  const canEdit = isOpd(role) && dibuka && !terkunci && l.status_rencana === "disetujui" && !l.tidak_berlaku
    && (isian == null || isian === "draf" || isian === "dikembalikan");
  const canCek = role === "sekretariat" && l.status === "diajukan" && !terkunci;
  const canVer = role === "sekretaris" && l.status === "diperiksa" && !terkunci;
  const canRek = role === "koordinator" && dims.includes(l.dimensi) && !terkunci;
  const canTb = role === "sekretariat" && !terkunci && l.status_rencana === "disetujui"
    && (l.tidak_berlaku || isian == null || isian === "draf");

  const [tanggal, setTanggal] = useState(l.tanggal ?? "");
  const [tautan, setTautan] = useState(l.tautan ?? "");
  const [ket, setKet] = useState(l.keterangan ?? "");
  const [rek, setRek] = useState(l.rekomendasi ?? "");
  const [skor, setSkor] = useState(canCek ? (l.usulan ?? usulanSistem(nDone, sl.length)) : (l.usulan ?? 100));
  const [cat, setCat] = useState("");
  const [alasan, setAlasan] = useState(l.alasan_tidak_berlaku ?? "");
  const [unggah, setUnggah] = useState<number | null>(null);
  const k = l.tanggal ? skorKecepatan(l.batas, l.tanggal) : null;

  const simpan = (ajukan: boolean) => {
    if (ajukan && (!tanggal || !nDone)) return toast("Isi realisasi waktu dan unggah minimal satu bukti dulu.");
    if (tautan && !/^https?:\/\//i.test(tautan)) return toast("Tautan harus diawali http:// atau https://");
    run(async () => {
      await rpc(sb, "simpan_realisasi", { p_langkah: l.id, p_tanggal: tanggal || null, p_tautan: tautan.trim() || null, p_keterangan: ket.trim() || null, p_ajukan: ajukan });
      onClose();
    }, ajukan ? "Diajukan ke Sekretariat untuk diperiksa." : "Draf tersimpan.");
  };
  const unggahSlot = async (n: number, f: File | undefined) => {
    if (!f) return;
    setUnggah(n);
    await run(async () => {
      const lama = bySlot.get(n);
      if (lama) await hapusBukti(sb, lama);
      await unggahBukti(sb, l.id, n, f);
    }, "Bukti terunggah.");
    setUnggah(null);
  };
  const aksi = (fn: string, args: Record<string, unknown>, ok: string, wajibCatatan?: string) => {
    if (wajibCatatan && !cat.trim()) return toast(wajibCatatan);
    run(async () => { await rpc(sb, fn, args); onClose(); }, ok);
  };

  const slot = (s: string, n: number) => {
    const b = bySlot.get(n);
    return (
      <li key={n} className={b ? "ok" : ""}>
        <span className="ic" aria-hidden="true">{b ? "✓" : n + 1}</span>
        <span><b>{s}</b><span className="sm mut" style={{ display: "block" }}>{b ? `${b.nama} · ${ukuranTeks(b.ukuran)}` : unggah === n ? "Mengunggah…" : "Belum diunggah"}</span></span>
        {b && <button className="gh" onClick={() => lihat({ nama: b.nama, path: b.path })} aria-label={`Buka ${b.nama}`}>Buka</button>}
        {canEdit && b && <button className="gh" disabled={busy} onClick={() => run(() => hapusBukti(sb, b), "Bukti dihapus.")} aria-label={`Hapus berkas ${s}`}>Hapus</button>}
        {canEdit && !b && (
          <label className={`up ${busy ? "dis" : ""}`}>Unggah
            <input type="file" hidden accept=".pdf,.jpg,.jpeg,.png,.xlsx" onChange={(e) => { unggahSlot(n, e.target.files?.[0]); e.target.value = ""; }} />
          </label>
        )}
      </li>
    );
  };

  return (
    <>
      <div className="row">
        <span className="sm mut">Dimensi {l.dimensi} · {l.kode} · {l.opd_nama}</span>
        <span className="sp" />
        <Peringatan l={l} />
        <St s={l.status} />
      </div>
      <h2 style={{ marginTop: 8 }}>{l.uraian}</h2>
      <dl className="kv">
        <dt>Kegiatan</dt><dd>{l.kegiatan}</dd>
        <dt>Variabel / sub indikator</dt><dd>{l.variabel || "–"}</dd>
        <dt>Batas waktu</dt><dd><b>{fd(l.batas)}</b></dd>
        <dt>Target ketepatan</dt><dd>{l.target || "–"}</dd>
      </dl>
      {l.tidak_berlaku && <div className="guess"><b>Tidak berlaku:</b> {l.alasan_tidak_berlaku}</div>}
      {l.status === "dikembalikan" && l.catatan_kembali && <div className="guess ac"><b>Catatan Sekretariat:</b> {l.catatan_kembali}</div>}
      {l.rekomendasi && !canRek && <div className="guess"><b>Rekomendasi koordinator dimensi:</b> {l.rekomendasi}</div>}

      <div className="fill">
        <h3>{canEdit ? "Diisi oleh perangkat daerah" : "Isian perangkat daerah"}</h3>
        {canEdit ? (
          <>
            <label htmlFor="mreal">Realisasi waktu pelaksanaan</label>
            <input type="date" id="mreal" value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
            {tanggal && (
              <div className="sm mut" style={{ marginTop: 4 }}>
                Perkiraan skor kecepatan: {skorKecepatan(l.batas, tanggal)} ({kecTxt(l.batas, tanggal)})
                {tanggal > acuan && <b className="ac"> · tanggal ini di masa depan</b>}
              </div>
            )}
            <label>Realisasi bukti dokumen <span className="mut">· {nDone} dari {sl.length} terunggah</span></label>
            <p className="sm mut" style={{ margin: "0 0 6px" }}>Satu berkas untuk setiap sumber bukti yang diminta. PDF, JPG, PNG, atau XLSX, maksimal 20 MB.</p>
            <ul className="slots">{sl.map(slot)}</ul>
            <label htmlFor="mlink">Tautan bukti tambahan (opsional)</label>
            <input type="url" id="mlink" placeholder="https://" value={tautan} onChange={(e) => setTautan(e.target.value)} />
            <label htmlFor="mket">Keterangan / tindak lanjut</label>
            <textarea id="mket" value={ket} onChange={(e) => setKet(e.target.value)} />
          </>
        ) : (
          <dl className="kv">
            <dt>Realisasi waktu</dt>
            <dd>{l.tanggal ? fd(l.tanggal) : "–"}{k != null && <> · kecepatan <b>{k}</b> ({kecTxt(l.batas, l.tanggal!)})</>}</dd>
            <dt>Realisasi bukti</dt>
            <dd>
              {nDone} dari {sl.length} sumber bukti
              <ul className="slots">{sl.map(slot)}</ul>
              {l.tautan && <div className="sm"><a href={l.tautan} target="_blank" rel="noopener noreferrer">{l.tautan}</a></div>}
            </dd>
            <dt>Keterangan</dt><dd>{l.keterangan || "–"}</dd>
            {l.status === "terverifikasi" && <><dt>Ketepatan</dt><dd><b>{l.ketepatan}</b> · nilai langkah <b>{r1(l.nilai)}</b></dd></>}
          </dl>
        )}
      </div>

      {canRek && (
        <>
          <label htmlFor="mrek">Rekomendasi / tindak lanjut koordinator</label>
          <textarea id="mrek" value={rek} onChange={(e) => setRek(e.target.value)} />
        </>
      )}
      {l.usulan != null && (l.status === "diperiksa" || !isOpd(role)) && (
        <div className="guess ung"><b>Hasil pemeriksaan Sekretariat:</b> usulan ketepatan {l.usulan}{l.catatan_periksa ? ` · ${l.catatan_periksa}` : ""}</div>
      )}
      {l.catatan_sekretaris && l.status === "diajukan" && role === "sekretariat" && (
        <div className="guess ac"><b>Dikembalikan Sekretaris Tim:</b> {l.catatan_sekretaris}</div>
      )}
      {(canCek || canVer) && (
        <>
          <label>{canCek ? "Usulan nilai ketepatan" : "Penetapan nilai ketepatan"}</label>
          <p className="sm mut" style={{ margin: "0 0 6px" }}>
            {canCek
              ? <>Usulan sistem dari kelengkapan bukti: <b>{usulanSistem(nDone, sl.length)}</b>. Buka setiap berkas dan periksa kesesuaian isi dengan target ketepatan.</>
              : <>Usulan Sekretariat: <b>{l.usulan}</b>. Sekretaris Tim menetapkan nilai akhir.</>}
          </p>
          <div className="seg">
            {SKOR.map(([v, t]) => <button key={v} aria-pressed={v === skor} onClick={() => setSkor(v)}>{t}</button>)}
          </div>
          <label htmlFor="mcat">{canCek ? "Catatan pemeriksaan (wajib jika dikembalikan ke OPD)" : "Catatan (wajib jika dikembalikan ke Sekretariat)"}</label>
          <textarea id="mcat" value={cat} onChange={(e) => setCat(e.target.value)} />
        </>
      )}
      {canTb && (
        <details style={{ marginTop: 14 }}>
          <summary className="sm"><b>{l.tidak_berlaku ? "Berlakukan kembali langkah ini" : "Nyatakan langkah Tidak Berlaku"}</b></summary>
          {!l.tidak_berlaku && (
            <>
              <label htmlFor="mtb">Alasan (wajib)</label>
              <input id="mtb" value={alasan} onChange={(e) => setAlasan(e.target.value)} placeholder="Contoh: kegiatan tidak dianggarkan tahun ini" />
            </>
          )}
          <div className="row" style={{ marginTop: 8 }}>
            <button disabled={busy} onClick={() => {
              if (!l.tidak_berlaku && !alasan.trim()) return toast("Tulis alasan Tidak Berlaku dulu.");
              run(async () => { await rpc(sb, "atur_tidak_berlaku", { p_langkah: l.id, p_tidak_berlaku: !l.tidak_berlaku, p_alasan: alasan }); onClose(); },
                l.tidak_berlaku ? "Langkah diberlakukan kembali." : "Langkah dinyatakan Tidak Berlaku.");
            }}>{l.tidak_berlaku ? "Berlakukan kembali" : "Simpan Tidak Berlaku"}</button>
          </div>
        </details>
      )}

      <div className="row" style={{ marginTop: 20 }}>
        <button className="gh" onClick={onClose}>Tutup</button>
        <span className="sp" />
        {canEdit && <><button disabled={busy} onClick={() => simpan(false)}>Simpan draf</button><button className="pri" disabled={busy} onClick={() => simpan(true)}>Ajukan verifikasi</button></>}
        {canRek && <button className="pri" disabled={busy} onClick={() => run(async () => { await rpc(sb, "rekomendasi_langkah", { p_langkah: l.id, p_teks: rek }); onClose(); }, "Rekomendasi tersimpan.")}>Simpan rekomendasi</button>}
        {canCek && <>
          <button disabled={busy} onClick={() => aksi("periksa_langkah", { p_langkah: l.id, p_usulan: skor, p_catatan: cat, p_teruskan: false }, "Dikembalikan ke OPD.", "Tulis catatan untuk OPD dulu.")}>Kembalikan ke OPD</button>
          <button className="pri" disabled={busy} onClick={() => aksi("periksa_langkah", { p_langkah: l.id, p_usulan: skor, p_catatan: cat, p_teruskan: true }, "Diteruskan ke Sekretaris Tim untuk penetapan.")}>Teruskan ke Sekretaris Tim</button>
        </>}
        {canVer && <>
          <button disabled={busy} onClick={() => aksi("tetapkan_langkah", { p_langkah: l.id, p_ketepatan: skor, p_catatan: cat, p_tetapkan: false }, "Dikembalikan ke Sekretariat.", "Tulis catatan untuk Sekretariat dulu.")}>Kembalikan ke Sekretariat</button>
          <button className="pri" disabled={busy} onClick={() => aksi("tetapkan_langkah", { p_langkah: l.id, p_ketepatan: skor, p_catatan: cat, p_tetapkan: true }, "Nilai ditetapkan.")}>Tetapkan nilai</button>
        </>}
      </div>
      {isOpd(role) && !canEdit && l.status_rencana === "disetujui" && !l.tidak_berlaku && (isian == null || isian === "draf" || isian === "dikembalikan") && (
        <p className="sm mut">{terkunci ? "Periode sudah dikunci." : "Periode belum dibuka untuk pengisian."}</p>
      )}
      {riwayat.length > 0 && (
        <div className="log">
          {riwayat.map((x) => <div key={x.id}>{fdt(x.waktu)} · {x.peran}: {x.aksi}{x.catatan ? ` (${x.catatan})` : ""}</div>)}
        </div>
      )}
    </>
  );
}
