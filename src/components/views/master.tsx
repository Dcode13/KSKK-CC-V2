"use client";
import { useState } from "react";
import { fd, fdt, PERAN_LABEL, URUT_PERAN, type Opd, type Pengguna, type Peran, type PeranPengguna, type Periode } from "@/lib/kskk";
import { ambil, useAksi, useApp, useLoad } from "../konteks";
import { Kosong, Modal, Muat } from "../ui";

const BAGIAN: [string, string][] = [["pengguna", "Pengguna & peran"], ["opd", "Perangkat daerah"], ["dimensi", "Dimensi"], ["periode", "Periode & pengaturan"], ["log", "Log audit"], ["aturan", "Aturan nilai"]];

export function Master() {
  const [b, setB] = useState("pengguna");
  return (
    <>
      <div className="seg mb" role="tablist" aria-label="Bagian master data">
        {BAGIAN.map(([k, t]) => <button key={k} role="tab" aria-selected={b === k} onClick={() => setB(k)}>{t}</button>)}
      </div>
      {b === "pengguna" && <Pengguna_ />}
      {b === "opd" && <OpdMaster />}
      {b === "dimensi" && <DimensiMaster />}
      {b === "periode" && <PeriodeMaster />}
      {b === "log" && <LogAudit />}
      {b === "aturan" && <Aturan />}
    </>
  );
}

type PeranPilih = { peran: Peran[]; dims: number[] };
const keBaris = (p: PeranPilih) => [
  ...p.peran.filter((x) => x !== "koordinator").map((peran) => ({ peran, dimensi: null as number | null })),
  ...p.dims.map((d) => ({ peran: "koordinator" as Peran, dimensi: d as number | null })),
];

function PilihPeran({ v, set }: { v: PeranPilih; set: (v: PeranPilih) => void }) {
  const { ref } = useApp();
  return (
    <>
      <label>Peran</label>
      <div className="cek">
        {URUT_PERAN.filter((p) => p !== "koordinator").map((p) => (
          <label key={p}><input type="checkbox" checked={v.peran.includes(p)} onChange={(e) => set({ ...v, peran: e.target.checked ? [...v.peran, p] : v.peran.filter((x) => x !== p) })} />{PERAN_LABEL[p]}</label>
        ))}
      </div>
      <label>Koordinator dimensi</label>
      <div className="cek">
        {ref.dimensi.map((d) => (
          <label key={d.no}><input type="checkbox" checked={v.dims.includes(d.no)} onChange={(e) => set({ ...v, dims: e.target.checked ? [...v.dims, d.no] : v.dims.filter((x) => x !== d.no) })} />{d.no}. {d.nama}</label>
        ))}
      </div>
    </>
  );
}

function Pengguna_() {
  const { sb, ref, namaOpd } = useApp();
  const [data, err] = useLoad(async () => {
    const [pengguna, peran] = await Promise.all([
      ambil<Pengguna[]>(sb.from("pengguna").select("*").order("nama")),
      ambil<PeranPengguna[]>(sb.from("peran_pengguna").select("*")),
    ]);
    return { pengguna, peran };
  }, []);
  const [edit, setEdit] = useState<Pengguna | "baru" | null>(null);
  const [cari, setCari] = useState("");
  if (!data) return <Muat err={err} />;
  const q = cari.trim().toLowerCase();
  const list = data.pengguna.filter((p) => !q || [p.nama, p.email, p.nip, p.jabatan, namaOpd(p.opd_id)].some((x) => x?.toLowerCase().includes(q)));
  const peranDari = (id: string) => data.peran.filter((r) => r.pengguna_id === id);
  return (
    <>
      <div className="row mb">
        <h2>Pengguna & peran</h2><span className="sp" />
        <input style={{ maxWidth: 280 }} placeholder="Cari nama, email, NIP, OPD" value={cari} onChange={(e) => setCari(e.target.value)} aria-label="Cari pengguna" />
        <button className="pri" onClick={() => setEdit("baru")}>Tambah akun</button>
      </div>
      <div className="pn tb">
        <table className="stack">
          <thead><tr><th>Nama</th><th>Email / NIP</th><th>OPD</th><th>Peran</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id}>
                <td><b>{p.nama || "–"}</b><div className="sm mut">{p.jabatan}</div></td>
                <td className="sm">{p.email}<div className="mut">{p.nip}</div></td>
                <td className="sm">{p.opd_id ? namaOpd(p.opd_id) : "–"}</td>
                <td className="sm">{peranDari(p.id).map((r) => r.peran === "koordinator" ? `Koordinator D${r.dimensi}` : PERAN_LABEL[r.peran]).join(", ") || <span className="ac">Belum ada peran</span>}</td>
                <td>{p.aktif ? <span className="st terverifikasi">Aktif</span> : <span className="st belum">Nonaktif</span>}</td>
                <td><button onClick={() => setEdit(p)}>Ubah</button></td>
              </tr>
            ))}
            {!list.length && <Kosong kolom={6}>Tidak ada pengguna.</Kosong>}
          </tbody>
        </table>
      </div>
      <p className="sm mut">Akun baru juga bisa dibuat di Supabase Dashboard (Authentication → Users). Profilnya otomatis muncul di sini, lalu atur peran dan OPD-nya.</p>
      {edit === "baru" && <AkunBaru tutup={() => setEdit(null)} opd={ref.opd} />}
      {edit && edit !== "baru" && <UbahPengguna key={edit.id} p={edit} peran={peranDari(edit.id)} tutup={() => setEdit(null)} />}
    </>
  );
}

function UbahPengguna({ p, peran, tutup }: { p: Pengguna; peran: PeranPengguna[]; tutup: () => void }) {
  const { sb, ref, toast } = useApp();
  const [busy, run] = useAksi();
  const [f, setF] = useState({ nama: p.nama, nip: p.nip ?? "", jabatan: p.jabatan ?? "", no_hp: p.no_hp ?? "", opd_id: p.opd_id ?? 0, aktif: p.aktif });
  const [v, setV] = useState<PeranPilih>({
    peran: [...new Set(peran.filter((r) => r.peran !== "koordinator").map((r) => r.peran))],
    dims: peran.filter((r) => r.peran === "koordinator").map((r) => r.dimensi!),
  });
  const simpan = () => run(async () => {
    await ambil(sb.from("pengguna").update({
      nama: f.nama.trim(), nip: f.nip.trim() || null, jabatan: f.jabatan.trim() || null, no_hp: f.no_hp.trim() || null, opd_id: f.opd_id || null, aktif: f.aktif,
    }).eq("id", p.id));
    const mau = keBaris(v);
    const sama = (a: { peran: string; dimensi: number | null }, b: { peran: string; dimensi: number | null }) => a.peran === b.peran && (a.dimensi ?? 0) === (b.dimensi ?? 0);
    const hapus = peran.filter((r) => !mau.some((m) => sama(m, r))).map((r) => r.id);
    const tambah = mau.filter((m) => !peran.some((r) => sama(m, r)));
    if (hapus.length) await ambil(sb.from("peran_pengguna").delete().in("id", hapus));
    if (tambah.length) await ambil(sb.from("peran_pengguna").insert(tambah.map((m) => ({ pengguna_id: p.id, ...m }))));
    tutup();
  }, "Data pengguna tersimpan.");
  return (
    <Modal onClose={tutup} label="Ubah pengguna">
      <h2>Ubah pengguna</h2>
      <p className="sm mut">{p.email}</p>
      <label htmlFor="un">Nama</label><input id="un" value={f.nama} onChange={(e) => setF({ ...f, nama: e.target.value })} />
      <div className="row" style={{ gap: 12 }}>
        <div className="f1"><label htmlFor="unip">NIP</label><input id="unip" value={f.nip} onChange={(e) => setF({ ...f, nip: e.target.value })} inputMode="numeric" /></div>
        <div className="f1"><label htmlFor="uhp">No. HP</label><input id="uhp" value={f.no_hp} onChange={(e) => setF({ ...f, no_hp: e.target.value })} /></div>
      </div>
      <label htmlFor="ujab">Jabatan</label><input id="ujab" value={f.jabatan} onChange={(e) => setF({ ...f, jabatan: e.target.value })} placeholder="Contoh: Bupati, Sekretaris Daerah, Kabag Adm. Pembangunan" />
      <label htmlFor="uopd">Perangkat daerah (untuk Operator dan Kepala OPD)</label>
      <select id="uopd" value={f.opd_id} onChange={(e) => setF({ ...f, opd_id: Number(e.target.value) })}>
        <option value={0}>Tidak ada</option>{ref.opd.map((o) => <option key={o.id} value={o.id}>{o.nama}</option>)}
      </select>
      <PilihPeran v={v} set={setV} />
      <label className="cb"><input type="checkbox" checked={f.aktif} onChange={(e) => setF({ ...f, aktif: e.target.checked })} /> Akun aktif</label>
      <div className="row" style={{ marginTop: 20 }}>
        <button className="gh" onClick={tutup}>Batal</button>
        <button disabled={busy} onClick={async () => {
          const { error } = await sb.auth.resetPasswordForEmail(p.email, { redirectTo: location.origin });
          toast(error ? error.message : `Tautan atur ulang kata sandi dikirim ke ${p.email}.`);
        }}>Kirim tautan atur ulang sandi</button>
        <span className="sp" />
        <button className="pri" disabled={busy} onClick={simpan}>Simpan</button>
      </div>
    </Modal>
  );
}

function AkunBaru({ tutup, opd }: { tutup: () => void; opd: Opd[] }) {
  const { sb, toast, refresh } = useApp();
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ email: "", sandi: "", nama: "", nip: "", jabatan: "", no_hp: "", opd_id: 0 });
  const [v, setV] = useState<PeranPilih>({ peran: [], dims: [] });
  const [err, setErr] = useState("");
  const kirim = async () => {
    setErr(""); setBusy(true);
    try {
      const { data } = await sb.auth.getSession();
      const r = await fetch("/api/pengguna", {
        method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token ?? ""}` },
        body: JSON.stringify({ ...f, opd_id: f.opd_id || null, peran: keBaris(v) }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Akun gagal dibuat.");
      toast("Akun dibuat.");
      refresh();
      tutup();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal onClose={tutup} label="Tambah akun">
      <h2>Tambah akun</h2>
      <div className="row" style={{ gap: 12 }}>
        <div className="f1"><label htmlFor="ae">Email</label><input id="ae" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="off" /></div>
        <div className="f1"><label htmlFor="as">Kata sandi awal (min. 8)</label><input id="as" type="text" value={f.sandi} onChange={(e) => setF({ ...f, sandi: e.target.value })} autoComplete="new-password" /></div>
      </div>
      <label htmlFor="an">Nama</label><input id="an" value={f.nama} onChange={(e) => setF({ ...f, nama: e.target.value })} />
      <div className="row" style={{ gap: 12 }}>
        <div className="f1"><label htmlFor="anip">NIP</label><input id="anip" value={f.nip} onChange={(e) => setF({ ...f, nip: e.target.value })} inputMode="numeric" /></div>
        <div className="f1"><label htmlFor="ahp">No. HP</label><input id="ahp" value={f.no_hp} onChange={(e) => setF({ ...f, no_hp: e.target.value })} /></div>
      </div>
      <label htmlFor="ajab">Jabatan</label><input id="ajab" value={f.jabatan} onChange={(e) => setF({ ...f, jabatan: e.target.value })} />
      <label htmlFor="aopd">Perangkat daerah</label>
      <select id="aopd" value={f.opd_id} onChange={(e) => setF({ ...f, opd_id: Number(e.target.value) })}>
        <option value={0}>Tidak ada</option>{opd.map((o) => <option key={o.id} value={o.id}>{o.nama}</option>)}
      </select>
      <PilihPeran v={v} set={setV} />
      {err && <p className="salah" role="alert">{err}</p>}
      <div className="row" style={{ marginTop: 20 }}><button className="gh" onClick={tutup}>Batal</button><span className="sp" /><button className="pri" disabled={busy} onClick={kirim}>{busy ? "Membuat…" : "Buat akun"}</button></div>
    </Modal>
  );
}

function OpdMaster() {
  const { sb, ref } = useApp();
  const [busy, run] = useAksi();
  const [baru, setBaru] = useState({ kode: "", nama: "", singkatan: "", kepala: "" });
  const ubah = (o: Opd, f: keyof Opd, v: string | boolean) => run(() => ambil(sb.from("opd").update({ [f]: typeof v === "string" ? v.trim() || null : v }).eq("id", o.id)), "Tersimpan.");
  return (
    <>
      <h2>Perangkat daerah</h2>
      <p className="sm mut lead">OPD nonaktif tidak ikut dihitung di dashboard dan hasil evaluasi.</p>
      <div className="pn tb">
        <table className="stack">
          <thead><tr><th>Kode</th><th>Nama</th><th>Singkatan</th><th>Kepala</th><th>Aktif</th></tr></thead>
          <tbody>
            {ref.opd.map((o) => (
              <tr key={o.id}>
                <td><input defaultValue={o.kode} key={o.kode} aria-label={`Kode ${o.nama}`} onBlur={(e) => e.target.value.trim() && e.target.value !== o.kode && ubah(o, "kode", e.target.value)} style={{ width: 120 }} /></td>
                <td><input defaultValue={o.nama} key={o.nama} aria-label={`Nama ${o.nama}`} onBlur={(e) => e.target.value.trim() && e.target.value !== o.nama && ubah(o, "nama", e.target.value)} /></td>
                <td><input defaultValue={o.singkatan} key={o.singkatan} aria-label={`Singkatan ${o.nama}`} onBlur={(e) => e.target.value.trim() && e.target.value !== o.singkatan && ubah(o, "singkatan", e.target.value)} style={{ width: 120 }} /></td>
                <td><input defaultValue={o.kepala ?? ""} key={o.kepala ?? ""} aria-label={`Kepala ${o.nama}`} onBlur={(e) => e.target.value !== (o.kepala ?? "") && ubah(o, "kepala", e.target.value)} /></td>
                <td><input type="checkbox" checked={o.aktif} disabled={busy} aria-label={`Aktif ${o.nama}`} onChange={(e) => ubah(o, "aktif", e.target.checked)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="pn" style={{ marginTop: 16 }}>
        <h3>Tambah perangkat daerah</h3>
        <div className="row" style={{ gap: 12, alignItems: "flex-end" }}>
          <div className="f1"><label htmlFor="ok">Kode</label><input id="ok" value={baru.kode} onChange={(e) => setBaru({ ...baru, kode: e.target.value })} /></div>
          <div className="f2"><label htmlFor="on">Nama</label><input id="on" value={baru.nama} onChange={(e) => setBaru({ ...baru, nama: e.target.value })} /></div>
          <div className="f1"><label htmlFor="os">Singkatan</label><input id="os" value={baru.singkatan} onChange={(e) => setBaru({ ...baru, singkatan: e.target.value })} /></div>
          <div className="f1"><label htmlFor="okp">Kepala</label><input id="okp" value={baru.kepala} onChange={(e) => setBaru({ ...baru, kepala: e.target.value })} /></div>
          <button className="pri" disabled={busy || !baru.kode.trim() || !baru.nama.trim() || !baru.singkatan.trim()} onClick={() => run(async () => {
            await ambil(sb.from("opd").insert({ kode: baru.kode.trim(), nama: baru.nama.trim(), singkatan: baru.singkatan.trim(), kepala: baru.kepala.trim() || null }));
            setBaru({ kode: "", nama: "", singkatan: "", kepala: "" });
          }, "Perangkat daerah ditambahkan.")}>Tambah</button>
        </div>
      </div>
    </>
  );
}

function DimensiMaster() {
  const { sb, ref } = useApp();
  const [, run] = useAksi();
  return (
    <>
      <h2>Dimensi KSKK</h2>
      <p className="sm mut lead">Sembilan dimensi tetap. Nama dan jabatan koordinator mengikuti SK Tim Pengendali.</p>
      <div className="pn tb">
        <table className="stack">
          <thead><tr><th>No</th><th>Nama dimensi</th><th>Koordinator (jabatan)</th></tr></thead>
          <tbody>
            {ref.dimensi.map((d) => (
              <tr key={d.no}>
                <td className="sc">{d.no}</td>
                <td><input defaultValue={d.nama} key={d.nama} aria-label={`Nama dimensi ${d.no}`} onBlur={(e) => e.target.value.trim() && e.target.value !== d.nama && run(() => ambil(sb.from("dimensi").update({ nama: e.target.value.trim() }).eq("no", d.no)), "Tersimpan.")} /></td>
                <td><input defaultValue={d.koordinator} key={d.koordinator} aria-label={`Koordinator dimensi ${d.no}`} onBlur={(e) => e.target.value.trim() && e.target.value !== d.koordinator && run(() => ambil(sb.from("dimensi").update({ koordinator: e.target.value.trim() }).eq("no", d.no)), "Tersimpan.")} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function PeriodeMaster() {
  const { sb, ref } = useApp();
  const [busy, run] = useAksi();
  const th = new Date().getFullYear() + 1;
  const [baru, setBaru] = useState({ tahun: th, nama: `Tahun Anggaran ${th}`, mulai: `${th}-01-01`, selesai: `${th}-12-31` });
  const ubahAtur = (f: string, v: unknown) => run(() => ambil(sb.from("pengaturan").update({ [f]: v }).eq("id", true)), "Pengaturan tersimpan.");
  return (
    <>
      <div className="grid2 nt">
        <div className="pn">
          <h3>Pengaturan</h3>
          <label htmlFor="pa">Periode aktif</label>
          <select id="pa" value={ref.pengaturan.periode_aktif ?? 0} disabled={busy} onChange={(e) => ubahAtur("periode_aktif", Number(e.target.value) || null)}>
            <option value={0}>Belum dipilih</option>{ref.periode.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}
          </select>
          <label htmlFor="ta">Tanggal acuan (simulasi / pelatihan)</label>
          <div className="row">
            <input id="ta" type="date" style={{ maxWidth: 220 }} value={ref.pengaturan.tanggal_acuan ?? ""} disabled={busy} onChange={(e) => ubahAtur("tanggal_acuan", e.target.value || null)} />
            {ref.pengaturan.tanggal_acuan && <button disabled={busy} onClick={() => ubahAtur("tanggal_acuan", null)}>Pakai tanggal hari ini</button>}
          </div>
          <p className="sm mut" style={{ margin: "4px 0 0" }}>Kosongkan untuk operasional. Bila diisi, status lewat batas, peringatan, dan nilai dihitung terhadap tanggal ini untuk semua pengguna.</p>
          <label className="cb"><input type="checkbox" checked={ref.pengaturan.peringkat_untuk_opd} disabled={busy} onChange={(e) => ubahAtur("peringkat_untuk_opd", e.target.checked)} /> Tampilkan peringkat seluruh OPD kepada OPD</label>
        </div>
        <div className="pn">
          <h3>Tambah periode</h3>
          <div className="row" style={{ gap: 12 }}>
            <div className="f1"><label htmlFor="pt">Tahun</label><input id="pt" type="number" value={baru.tahun} onChange={(e) => setBaru({ ...baru, tahun: Number(e.target.value) })} /></div>
            <div className="f2"><label htmlFor="pn">Nama</label><input id="pn" value={baru.nama} onChange={(e) => setBaru({ ...baru, nama: e.target.value })} /></div>
          </div>
          <div className="row" style={{ gap: 12 }}>
            <div className="f1"><label htmlFor="pm">Mulai</label><input id="pm" type="date" value={baru.mulai} onChange={(e) => setBaru({ ...baru, mulai: e.target.value })} /></div>
            <div className="f1"><label htmlFor="ps">Selesai</label><input id="ps" type="date" value={baru.selesai} onChange={(e) => setBaru({ ...baru, selesai: e.target.value })} /></div>
          </div>
          <div className="row" style={{ marginTop: 12 }}><span className="sp" />
            <button className="pri" disabled={busy || !baru.nama.trim()} onClick={() => run(() => ambil(sb.from("periode").insert({ ...baru, nama: baru.nama.trim(), status: "draf" })), "Periode ditambahkan.")}>Tambah periode</button>
          </div>
        </div>
      </div>
      <h3 style={{ margin: "24px 0 8px" }}>Daftar periode</h3>
      <div className="pn tb">
        <table className="stack">
          <thead><tr><th>Periode</th><th>Rentang</th><th>Status</th></tr></thead>
          <tbody>
            {ref.periode.map((p: Periode) => (
              <tr key={p.id}>
                <td><b>{p.nama}</b>{p.id === ref.pengaturan.periode_aktif && <> <span className="st terverifikasi">Aktif</span></>}</td>
                <td>{fd(p.mulai)} – {fd(p.selesai)}</td>
                <td>{p.status === "dikunci" ? <span className="st dikembalikan">Dikunci (hasil evaluasi ditetapkan)</span> : (
                  <select value={p.status} disabled={busy} aria-label={`Status ${p.nama}`} onChange={(e) => run(() => ambil(sb.from("periode").update({ status: e.target.value }).eq("id", p.id)), "Status periode diperbarui.")}>
                    <option value="draf">Draf</option><option value="dibuka">Dibuka (OPD dapat mengisi)</option><option value="ditutup">Ditutup</option>
                  </select>
                )}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

type Log = { id: number; pengguna: string | null; aksi: string; entitas: string; entitas_id: string | null; lama: unknown; baru: unknown; ip: string | null; waktu: string };

function LogAudit() {
  const { sb } = useApp();
  const [n, setN] = useState(100);
  const [data, err] = useLoad(async () => {
    const [log, pengguna] = await Promise.all([
      ambil<Log[]>(sb.from("log_audit").select("*").order("waktu", { ascending: false }).limit(n)),
      ambil<{ id: string; nama: string; email: string }[]>(sb.from("pengguna").select("id, nama, email")),
    ]);
    return { log, nama: new Map(pengguna.map((p) => [p.id, p.nama || p.email])) };
  }, [n]);
  if (!data) return <Muat err={err} />;
  return (
    <>
      <h2>Log audit</h2>
      <p className="sm mut lead">Setiap perubahan data tercatat: siapa, kapan, apa, nilai lama dan baru, serta alamat IP. Log tidak dapat diubah atau dihapus dari aplikasi.</p>
      <div className="pn tb scroll">
        <table>
          <thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Data</th><th>IP</th></tr></thead>
          <tbody>
            {data.log.map((l) => (
              <tr key={l.id}>
                <td className="nowrap sm">{fdt(l.waktu)}</td>
                <td className="sm">{l.pengguna ? data.nama.get(l.pengguna) ?? l.pengguna : "Sistem"}</td>
                <td className="sm">{l.aksi}</td>
                <td className="sm">{l.entitas}{l.entitas_id ? ` #${l.entitas_id}` : ""}
                  <details><summary className="mut">Rincian</summary><pre style={{ whiteSpace: "pre-wrap", fontSize: 12, margin: 0 }}>{JSON.stringify({ lama: l.lama, baru: l.baru }, null, 1)}</pre></details></td>
                <td className="sm">{l.ip ?? "–"}</td>
              </tr>
            ))}
            {!data.log.length && <Kosong kolom={5}>Belum ada catatan.</Kosong>}
          </tbody>
        </table>
      </div>
      {data.log.length >= n && <button style={{ marginTop: 12 }} onClick={() => setN(n + 200)}>Muat lebih banyak</button>}
    </>
  );
}

function Aturan() {
  const { ref } = useApp();
  return (
    <div className="grid2 nt">
      <div className="pn">
        <h3>Susunan Tim Pengendali</h3>
        <p className="sm mut">Pengarah: Bupati dan Wakil Bupati. Ketua: Sekretaris Daerah. Sekretaris: Asisten Ekonomi dan Pembangunan, Kabag Administrasi Pembangunan. Sekretariat: Bagian Administrasi Pembangunan.</p>
        <table className="stack"><thead><tr><th>Dimensi</th><th>Koordinator dimensi</th></tr></thead>
          <tbody>{ref.dimensi.map((d) => <tr key={d.no}><td>{d.no}. {d.nama}</td><td>{d.koordinator}</td></tr>)}</tbody></table>
      </div>
      <div className="pn">
        <h3>Aturan nilai</h3>
        <table><tbody>
          <tr><td>Kecepatan</td><td>100 tepat atau sebelum batas · 50 terlambat ≤ 7 hari · 0 terlambat &gt; 7 hari</td></tr>
          <tr><td>Ketepatan</td><td>100 bukti lengkap dan sesuai · 50 sebagian · 0 tidak ada / tidak sesuai</td></tr>
          <tr><td>Nilai langkah</td><td>Rata-rata kecepatan dan ketepatan</td></tr>
          <tr><td>Lewat batas</td><td>Lebih dari 7 hari tanpa laporan dihitung 0</td></tr>
          <tr><td>Nilai OPD</td><td>Rata-rata seluruh nilai langkah</td></tr>
          <tr><td>Kategori</td><td>Sangat Baik ≥ 85 · Baik 70–84 · Cukup 55–69 · Kurang 40–54 · Sangat Kurang &lt; 40</td></tr>
          <tr><td>Peringatan</td><td>Hijau &gt; 14 hari · Kuning 7–14 hari · Oranye &lt; 7 hari · Merah terlewat</td></tr>
        </tbody></table>
      </div>
    </div>
  );
}
