"use client";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  fd, fdt, hariIniWita, isOpd, PERAN_LABEL, pesanGalat, TABS, URUT_PERAN,
  type Dimensi, type Notifikasi, type Opd, type Pengaturan, type Pengguna, type Peran, type PeranPengguna, type Periode,
} from "@/lib/kskk";
import { supabase, supabaseSiap } from "@/lib/supabase";
import { ambil, Ctx, useApp, useLoad, type App as AppCtx, type Berkas, type Ref, type Titipan } from "./konteks";
import { LangkahModal } from "./langkah";
import { Login, SandiBaru } from "./login";
import { Bantuan, IKON_DIMENSI, Svg, Viewer } from "./ui";
import { ArahanSaya } from "./views/bersama";
import { Dashboard } from "./views/dashboard";
import { IsiOpd, NilaiSaya } from "./views/opd";
import { PengendalianData, Tetap, Verif } from "./views/antrean";
import { Antre, Koordinasi, Masalah, RekapDimensi, Rekom } from "./views/koordinator";
import { Dok, Lapor, Monev, RapatStf, Siklus } from "./views/sekretariat";
import { Evaluasi, Kendali, Masuk } from "./views/ketua";
import { ArahanPengarah } from "./views/pengarah";
import { Master } from "./views/master";
import { Rencana } from "./views/rencana";

const VIEW: Record<string, () => ReactNode> = {
  dash: Dashboard, isi: IsiOpd, nilai: NilaiSaya, antre: Antre, masalah: Masalah, koordinasi: Koordinasi, rekom: Rekom,
  rekap: RekapDimensi, verif: Verif, rencana: Rencana, monev: Monev, data: PengendalianData, dok: Dok, siklus: Siklus,
  rapat: RapatStf, lapor: Lapor, master: Master, tetap: Tetap, kendali: Kendali, masuk: Masuk, evaluasi: Evaluasi,
  arahan: ArahanPengarah,
};
const DENGAN_ARAHAN = ["isi", "antre", "verif", "tetap"];
const IDLE = 30 * 60 * 1000;

type Fase = { t: "muat" } | { t: "keluar"; pesan?: string } | { t: "masuk"; uid: string } | { t: "pulih" };

export default function App() {
  const [fase, setFase] = useState<Fase>({ t: "muat" });

  useEffect(() => {
    if (!supabaseSiap) return;
    const { data } = supabase().auth.onAuthStateChange((ev, session) => {
      setFase((f) => {
        if (ev === "PASSWORD_RECOVERY") return { t: "pulih" };
        if (!session) return { t: "keluar", pesan: f.t === "keluar" ? f.pesan : undefined };
        if (f.t === "pulih") return f;
        if (f.t === "masuk" && f.uid === session.user.id) return f;
        return { t: "masuk", uid: session.user.id };
      });
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const keluar = useCallback((pesan?: string) => {
    setFase({ t: "keluar", pesan });
    supabase().auth.signOut().catch(() => {});
  }, []);

  if (!supabaseSiap) return <Login />;
  if (fase.t === "muat") return <div className="muat" style={{ minHeight: "100vh" }}>Memuat…</div>;
  if (fase.t === "keluar") return <Login pesan={fase.pesan} />;
  if (fase.t === "pulih")
    return <SandiBaru selesai={() => supabase().auth.getUser().then(({ data }) => setFase(data.user ? { t: "masuk", uid: data.user.id } : { t: "keluar" }))} />;
  return <Workspace key={fase.uid} uid={fase.uid} keluar={keluar} />;
}

const kunciPeran = (uid: string) => `si-kskk:peran:${uid}`;
const bacaHash = () => (typeof location === "undefined" ? "" : decodeURIComponent(location.hash.slice(1)));

function Workspace({ uid, keluar }: { uid: string; keluar: (pesan?: string) => void }) {
  const sb = useMemo(() => supabase(), []);
  const [ref, setRef] = useState<Ref | null>(null);
  const [err, setErr] = useState("");
  const [version, setVersion] = useState(0);
  const [roleState, setRoleState] = useState<Peran | null>(() =>
    typeof localStorage === "undefined" ? null : (localStorage.getItem(kunciPeran(uid)) as Peran | null));
  const [dimState, setDimState] = useState(0);
  const [tab, setTab] = useState(bacaHash);
  const [pesanToast, setPesanToast] = useState<{ t: string; n: number } | null>(null);
  const [berkas, setBerkas] = useState<{ b: Berkas; n: number } | null>(null);
  const [langkah, setLangkah] = useState<number | null>(null);
  const [titip, setTitip] = useState<Titipan | null>(null);

  // Data rujukan: profil, peran, dimensi, OPD, periode, pengaturan.
  useEffect(() => {
    let hidup = true;
    Promise.all([
      ambil<Pengguna>(sb.from("pengguna").select("*").eq("id", uid).single()),
      ambil<PeranPengguna[]>(sb.from("peran_pengguna").select("*").eq("pengguna_id", uid)),
      ambil<Dimensi[]>(sb.from("dimensi").select("*").order("no")),
      ambil<Opd[]>(sb.from("opd").select("*").order("id")),
      ambil<Periode[]>(sb.from("periode").select("*").order("mulai", { ascending: false })),
      ambil<Pengaturan | null>(sb.from("pengaturan").select("*").maybeSingle()),
    ]).then(
      ([me, peran, dimensi, opd, periode, pengaturan]) => {
        if (!hidup) return;
        setRef({ me, peran, dimensi, opd, periode, pengaturan: pengaturan ?? { periode_aktif: null, tanggal_acuan: null, peringkat_untuk_opd: false } });
        setErr("");
      },
      (e) => hidup && setErr(pesanGalat(e)),
    );
    return () => { hidup = false; };
  }, [sb, uid, version]);

  // Muat ulang otomatis saat data berubah di perangkat lain (Supabase Realtime).
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const ch = sb
      .channel(`si-kskk-${uid}`)
      .on("postgres_changes", { event: "*", schema: "public" }, () => {
        clearTimeout(t);
        t = setTimeout(() => setVersion((v) => v + 1), 700);
      })
      .subscribe();
    return () => { clearTimeout(t); sb.removeChannel(ch); };
  }, [sb, uid]);

  // Peringatan batas waktu (H-14, H-7, H-1, lewat) dikirim sekali per tahap; aman dipanggil berulang.
  useEffect(() => {
    sb.rpc("kirim_notifikasi_tenggat").then(() => {}, () => {});
  }, [sb]);

  // Keluar otomatis setelah 30 menit tanpa aktivitas.
  useEffect(() => {
    let akhir = Date.now();
    const aktif = () => { akhir = Date.now(); };
    const ev = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    ev.forEach((e) => addEventListener(e, aktif, { passive: true }));
    const t = setInterval(() => {
      if (Date.now() - akhir > IDLE) keluar("Sesi berakhir karena tidak ada aktivitas selama 30 menit. Silakan masuk kembali.");
    }, 60_000);
    return () => { ev.forEach((e) => removeEventListener(e, aktif)); clearInterval(t); };
  }, [keluar]);

  useEffect(() => {
    const f = () => setTab(bacaHash());
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);

  useEffect(() => {
    if (!pesanToast) return;
    const t = setTimeout(() => setPesanToast(null), 3200);
    return () => clearTimeout(t);
  }, [pesanToast]);

  // Label kolom untuk tabel bertumpuk di layar sempit.
  useEffect(() => {
    const isi = () => {
      for (const c of document.querySelectorAll<HTMLTableCellElement>(".stack td:not([data-l])")) {
        let i = 0;
        for (let p = c.previousElementSibling as HTMLTableCellElement | null; p; p = p.previousElementSibling as HTMLTableCellElement | null) i += p.colSpan;
        c.dataset.l = c.closest("table")?.rows[0]?.cells[i]?.textContent || "";
      }
    };
    const mo = new MutationObserver(isi);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, []);

  const goto = useCallback((t: string) => {
    setTab(t);
    if (bacaHash() !== t) location.hash = t;
    scrollTo(0, 0);
  }, []);

  if (err && !ref)
    return (
      <div className="muat" style={{ minHeight: "100vh" }}>
        <div className="pn" style={{ maxWidth: 520 }}>
          <h2>Data tidak dapat dimuat</h2>
          <p>{err}</p>
          <div className="row"><button className="pri" onClick={() => setVersion((v) => v + 1)}>Coba lagi</button><button onClick={() => keluar()}>Keluar</button></div>
        </div>
      </div>
    );
  if (!ref) return <div className="muat" style={{ minHeight: "100vh" }}>Memuat…</div>;

  const roles = URUT_PERAN.filter((p) => ref.peran.some((r) => r.peran === p));
  if (!ref.me.aktif || !roles.length)
    return (
      <div className="muat" style={{ minHeight: "100vh" }}>
        <div className="pn" style={{ maxWidth: 520 }}>
          <h2>{ref.me.aktif ? "Akun belum memiliki peran" : "Akun dinonaktifkan"}</h2>
          <p>Akun {ref.me.email} {ref.me.aktif ? "belum diberi peran" : "sedang dinonaktifkan"}. Hubungi Sekretariat Tim Pengendali.</p>
          <button className="pri" onClick={() => keluar()}>Keluar</button>
        </div>
      </div>
    );

  return (
    <Shell
      ref_={ref} roles={roles} roleState={roleState} setRoleState={setRoleState} dimState={dimState} setDimState={setDimState}
      tab={tab} goto={goto} version={version} setVersion={setVersion} toast={(t) => setPesanToast((p) => ({ t, n: (p?.n ?? 0) + 1 }))}
      berkas={berkas} setBerkas={setBerkas} langkah={langkah} setLangkah={setLangkah} titip={titip} setTitip={setTitip}
      keluar={keluar} pesanToast={pesanToast?.t} uid={uid}
    />
  );
}

interface ShellProps {
  ref_: Ref; roles: Peran[]; roleState: Peran | null; setRoleState: (p: Peran) => void; dimState: number; setDimState: (n: number) => void;
  tab: string; goto: (t: string) => void; version: number; setVersion: (f: (v: number) => number) => void; toast: (t: string) => void;
  berkas: { b: Berkas; n: number } | null; setBerkas: (b: { b: Berkas; n: number } | null) => void;
  langkah: number | null; setLangkah: (n: number | null) => void; titip: Titipan | null; setTitip: (t: Titipan | null) => void;
  keluar: (pesan?: string) => void; pesanToast?: string; uid: string;
}

function Shell(p: ShellProps) {
  const { ref_: ref, roles, uid } = p;
  const sb = useMemo(() => supabase(), []);
  const role = p.roleState && roles.includes(p.roleState) ? p.roleState : roles[0];
  const dims = ref.peran.filter((r) => r.peran === "koordinator").map((r) => r.dimensi!).sort((a, b) => a - b);
  const dim = dims.includes(p.dimState) ? p.dimState : dims[0] ?? 0;
  const tabs = TABS[role];
  const tab = tabs.some(([k]) => k === p.tab) ? p.tab : tabs[0][0];
  const periode = ref.periode.find((x) => x.id === ref.pengaturan.periode_aktif) ?? null;
  const opdSaya = ref.opd.find((o) => o.id === ref.me.opd_id) ?? null;
  const { goto, setRoleState, setVersion, setBerkas, setLangkah, toast } = p;

  const app: AppCtx = {
    sb, ref, role, roles,
    setRole: (r: Peran, t?: string) => {
      setRoleState(r);
      try { localStorage.setItem(kunciPeran(uid), r); } catch {}
      goto(t ?? TABS[r][0][0]);
    },
    dims, dim, setDim: p.setDimState,
    opdSaya, opdAktif: ref.opd.filter((o) => o.aktif),
    namaOpd: (id) => ref.opd.find((o) => o.id === id)?.nama ?? "–",
    periode, terkunci: periode?.status === "dikunci", acuan: ref.pengaturan.tanggal_acuan ?? hariIniWita(),
    tab, goto, version: p.version, refresh: () => setVersion((v) => v + 1), toast,
    lihat: (b) => setBerkas({ b, n: (p.berkas?.n ?? 0) + 1 }), buka: (id) => setLangkah(id),
    titip: p.titip, setTitip: p.setTitip,
  };

  const dimTeks = dims.join(" & ");
  const label =
    role === "koordinator" ? `Koordinator Dimensi ${dimTeks} · ${ref.dimensi.find((d) => d.no === dim)?.koordinator ?? ""}`
      : isOpd(role) ? `${PERAN_LABEL[role]} · ${opdSaya?.nama ?? "OPD belum diatur"}`
        : `${PERAN_LABEL[role]}${ref.me.jabatan ? ` · ${ref.me.jabatan}` : ""}`;
  const View = VIEW[tab];

  return (
    <Ctx.Provider value={app}>
      <aside className="side">
        <div className="brand">
          <Image src="/sites/kskk/logo.png" alt="Logo KSKK" width={46} height={38} />
          <div><b>SI <i>KSKK</i></b><small>Kab. Gorontalo Utara</small></div>
        </div>
        <p className="cap">Menu</p>
        <nav className="tabs" role="tablist" aria-label="Menu">
          {tabs.map(([k, t]) => (
            <button key={k} role="tab" aria-selected={k === tab} onClick={() => goto(k)}>{t}</button>
          ))}
        </nav>
        <div className="bawah">
          <a className="ped" href="/sites/kskk/pedoman-teknis-kskk.pdf" target="_blank" rel="noopener">
            <Svg d={IKON_DIMENSI[9]} /><span>Pedoman teknis KSKK</span>
          </a>
          <button className="out" onClick={() => p.keluar()}>Keluar</button>
        </div>
      </aside>
      <div className="ws">
        <header className="top">
          <span className="who">{ref.me.nama || ref.me.email}<small>{label}</small></span>
          <span className="sp" />
          {periode ? (
            <span className={`badge ${periode.status === "dikunci" ? "kunci" : ""}`}>
              {periode.nama}{periode.status !== "dibuka" ? ` · ${periode.status}` : ""}
            </span>
          ) : <span className="badge kunci">Periode aktif belum diatur</span>}
          {ref.pengaturan.tanggal_acuan && (
            <span className="badge sim" title="Tanggal acuan simulasi diatur Sekretariat di Master data">
              Tanggal acuan {fd(ref.pengaturan.tanggal_acuan)}
            </span>
          )}
          {roles.length > 1 && (
            <select aria-label="Masuk sebagai peran" value={role} onChange={(e) => app.setRole(e.target.value as Peran)}>
              {roles.map((r) => <option key={r} value={r}>{PERAN_LABEL[r]}</option>)}
            </select>
          )}
          <Lonceng />
        </header>
        <main>
          <Bantuan menu={tab} />
          {(DENGAN_ARAHAN.includes(tab) || (tab === "dash" && isOpd(role))) && <ArahanSaya />}
          <View />
        </main>
      </div>
      {p.langkah != null && <LangkahModal key={p.langkah} id={p.langkah} onClose={() => setLangkah(null)} />}
      {p.berkas && <Viewer key={p.berkas.n} berkas={p.berkas.b} onClose={() => setBerkas(null)} />}
      {p.pesanToast && <div className="toast" role="status">{p.pesanToast}</div>}
    </Ctx.Provider>
  );
}

function Lonceng() {
  const { sb, ref, roles, role, setRole, goto, refresh } = useApp();
  const [buka, setBuka] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const [data] = useLoad(
    () => Promise.all([
      ambil<Notifikasi[]>(sb.from("notifikasi").select("*").order("dibuat", { ascending: false }).limit(40)),
      ambil<{ id: number }[]>(sb.from("notifikasi").select("id").eq("dibaca", false).limit(100)),
    ]),
    [],
  );
  const list = data?.[0];
  const n = data?.[1].length ?? 0;

  useEffect(() => {
    if (!buka) return;
    const luar = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setBuka(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setBuka(false); };
    addEventListener("mousedown", luar);
    addEventListener("keydown", esc);
    return () => { removeEventListener("mousedown", luar); removeEventListener("keydown", esc); };
  }, [buka]);

  const klik = async (x: Notifikasi) => {
    setBuka(false);
    if (!x.dibaca) await sb.from("notifikasi").update({ dibaca: true }).eq("id", x.id);
    if (x.tautan) {
      const punya = (r: Peran) => TABS[r].some(([k]) => k === x.tautan);
      const r = punya(role) ? role : roles.find(punya);
      if (r === role) goto(x.tautan);
      else if (r) setRole(r, x.tautan);
    }
    refresh();
  };
  const semuaDibaca = async () => {
    await sb.from("notifikasi").update({ dibaca: true }).eq("penerima", ref.me.id).eq("dibaca", false);
    refresh();
  };

  return (
    <div className="bell" ref={box}>
      <button onClick={() => setBuka(!buka)} aria-expanded={buka} aria-label={`Notifikasi, ${n} belum dibaca`}>
        <Svg d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9|M10.3 21a1.94 1.94 0 0 0 3.4 0" />
      </button>
      {n > 0 && <span className="n" aria-hidden="true">{n > 99 ? "99+" : n}</span>}
      {buka && (
        <div className="npanel" role="dialog" aria-label="Notifikasi">
          <div className="h"><b>Notifikasi</b><span className="sp" />{n > 0 && <button className="gh kc" onClick={semuaDibaca}>Tandai semua dibaca</button>}</div>
          {list?.length ? (
            <ul>
              {list.map((x) => (
                <li key={x.id} className={x.dibaca ? "" : "baru"}>
                  <button onClick={() => klik(x)}>{x.pesan}<time>{fdt(x.dibuat)}</time></button>
                </li>
              ))}
            </ul>
          ) : <p className="kosong">Belum ada notifikasi.</p>}
        </div>
      )}
    </div>
  );
}
