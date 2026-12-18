"use client";
import Image from "next/image";
import { useState, type FormEvent } from "react";
import { pesanGalat } from "@/lib/kskk";
import { supabase, supabaseSiap } from "@/lib/supabase";

function Merek({ sub }: { sub: string }) {
  return (
    <div className="brand">
      <Image src="/sites/kskk/logo.png" alt="Logo KSKK" width={64} height={53} preload />
      <div><b>SI <i>KSKK</i></b><small>{sub}</small></div>
    </div>
  );
}

function Kiri() {
  return (
    <div className="l">
      <Image className="bgi" src="/sites/kskk/background.png" alt="" fill sizes="(max-width: 860px) 100vw, 56vw" preload />
      <Merek sub="Sistem Informasi KSKK" />
      <p className="ov">Pemerintah Kabupaten Gorontalo Utara</p>
      <h1>Kebijakan Strategi Kecepatan dan Ketepatan</h1>
      <p>
        Perangkat daerah melaporkan realisasi waktu dan bukti setiap langkah, Sekretariat memeriksa berkas, Sekretaris Tim
        menetapkan nilai, koordinator dimensi menindaklanjuti masalah, dan pimpinan memantau nilai secara langsung.
      </p>
      <div className="cyc">
        <div><b>9</b>dimensi KSKK</div>
        <div><b>100 / 50 / 0</b>skor kecepatan dan ketepatan</div>
        <div><b>≥ 85</b>kategori Sangat Baik</div>
      </div>
      <svg className="gauge" viewBox="0 0 200 112" aria-hidden="true">
        <g fill="none" strokeWidth="18">
          <path d="M20 100A80 80 0 0 1 75.3 23.9" stroke="#ef4444" />
          <path d="M75.3 23.9A80 80 0 0 1 112.5 21" stroke="#f97316" />
          <path d="M112.5 21A80 80 0 0 1 147 35.3" stroke="#eab308" />
          <path d="M147 35.3A80 80 0 0 1 171.3 63.7" stroke="#84cc16" />
          <path d="M171.3 63.7A80 80 0 0 1 180 100" stroke="#22c55e" />
        </g>
        <path d="M100 100L156.1 73.6" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
        <circle cx="100" cy="100" r="9" fill="#fff" />
        <circle cx="100" cy="100" r="4" fill="#ee8b45" />
      </svg>
    </div>
  );
}

function Sandi({ id, value, onChange, auto, label }: { id: string; value: string; onChange: (v: string) => void; auto: string; label: string }) {
  const [lihat, setLihat] = useState(false);
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <div className="pw">
        <input id={id} type={lihat ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={auto} required />
        <button type="button" className="gh" onClick={() => setLihat(!lihat)} aria-pressed={lihat}>{lihat ? "Sembunyikan" : "Lihat"}</button>
      </div>
    </>
  );
}

export function Login({ pesan }: { pesan?: string }) {
  const [akun, setAkun] = useState("");
  const [sandi, setSandi] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(pesan ?? "");
  const [info, setInfo] = useState("");

  const masuk = async (e: FormEvent) => {
    e.preventDefault();
    setErr(""); setInfo(""); setBusy(true);
    try {
      const nip = akun.replace(/\s+/g, "");
      if (/^\d{8,}$/.test(nip)) {
        const r = await fetch("/api/masuk", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ nip, sandi }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || "NIP atau kata sandi salah.");
        const { error } = await supabase().auth.setSession({ access_token: j.access_token, refresh_token: j.refresh_token });
        if (error) throw error;
      } else {
        const { error } = await supabase().auth.signInWithPassword({ email: akun.trim(), password: sandi });
        if (error) throw new Error(error.message === "Invalid login credentials" ? "Email atau kata sandi salah." : error.message);
      }
    } catch (e) {
      setErr(pesanGalat(e));
    } finally {
      setBusy(false);
    }
  };

  const lupa = async () => {
    setErr(""); setInfo("");
    if (!akun.includes("@")) { setErr("Tulis email akun Anda di kolom di atas, lalu klik Lupa kata sandi."); return; }
    const { error } = await supabase().auth.resetPasswordForEmail(akun.trim(), { redirectTo: location.origin });
    if (error) setErr(error.message);
    else setInfo("Jika email terdaftar, tautan untuk mengatur ulang kata sandi sudah dikirim. Periksa kotak masuk email Anda.");
  };

  return (
    <section className="login">
      <Kiri />
      <div className="r">
        {!supabaseSiap ? (
          <div style={{ maxWidth: 460 }}>
            <h2>Koneksi belum diatur</h2>
            <p>Aplikasi belum terhubung ke basis data Supabase. Atur variabel lingkungan <code>NEXT_PUBLIC_SUPABASE_URL</code> dan{" "}
              <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>, lalu bangun ulang aplikasi. Petunjuk lengkap ada di README.</p>
          </div>
        ) : (
          <form onSubmit={masuk}>
            <h2>Masuk</h2>
            <p className="sm mut" style={{ margin: 0 }}>Gunakan akun yang dibuat Sekretariat Tim Pengendali.</p>
            <label htmlFor="akun">Email atau NIP</label>
            <input id="akun" value={akun} onChange={(e) => setAkun(e.target.value)} autoComplete="username" required />
            <Sandi id="sandi" label="Kata sandi" value={sandi} onChange={setSandi} auto="current-password" />
            {err && <p className="salah" role="alert">{err}</p>}
            {info && <p className="info" role="status">{info}</p>}
            <button className="go-btn" disabled={busy}>{busy ? "Memeriksa…" : "Masuk"}</button>
            <div className="row" style={{ marginTop: 8 }}>
              <button type="button" className="gh" onClick={lupa}>Lupa kata sandi</button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}

/** Formulir kata sandi baru setelah membuka tautan atur ulang dari email. */
export function SandiBaru({ selesai }: { selesai: () => void }) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const kirim = async (e: FormEvent) => {
    e.preventDefault();
    if (a.length < 8) return setErr("Kata sandi minimal 8 karakter.");
    if (a !== b) return setErr("Konfirmasi kata sandi tidak sama.");
    setBusy(true);
    const { error } = await supabase().auth.updateUser({ password: a });
    setBusy(false);
    if (error) setErr(error.message);
    else selesai();
  };
  return (
    <section className="login">
      <Kiri />
      <div className="r">
        <form onSubmit={kirim}>
          <h2>Kata sandi baru</h2>
          <Sandi id="baru" label="Kata sandi baru (minimal 8 karakter)" value={a} onChange={setA} auto="new-password" />
          <Sandi id="ulang" label="Ulangi kata sandi baru" value={b} onChange={setB} auto="new-password" />
          {err && <p className="salah" role="alert">{err}</p>}
          <button className="go-btn" disabled={busy}>{busy ? "Menyimpan…" : "Simpan dan masuk"}</button>
        </form>
      </div>
    </section>
  );
}
