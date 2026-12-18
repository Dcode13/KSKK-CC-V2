"use client";
import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { bantuan } from "@/lib/bantuan";
import { kategori, peringatan, pesanGalat, r1, STL, ukuranTeks, type Langkah, type Lampiran, type Opd, type Status } from "@/lib/kskk";
import { cekPdf, unduhBerkas, useApp, type Berkas } from "./konteks";

// ---------- Ikon garis (jalur sama dengan prototipe) ----------

/** Ikon SVG dari daftar bentuk dipisah "|": "c ..." lingkaran, "r ..." persegi, selain itu path. */
export function Svg({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {d.split("|").map((x, i) => {
        if (x.startsWith("c ") || x.startsWith("r ")) {
          const at = Object.fromEntries([...x.slice(2).matchAll(/(\w+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
          return x[0] === "c" ? <circle key={i} {...at} /> : <rect key={i} {...at} />;
        }
        return <path key={i} d={x} />;
      })}
    </svg>
  );
}

export const IKON_DIMENSI: Record<number, string> = {
  1: 'r x="8" y="2" width="8" height="4" rx="1"|M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2|M12 11h4|M12 16h4|M8 11h.01|M8 16h.01',
  2: "M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1|M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4",
  3: 'c cx="8" cy="21" r="1"|c cx="19" cy="21" r="1"|M2 2h2.5l2.6 12.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L22.4 7H5.1',
  4: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2|c cx="9" cy="7" r="4"|M22 21v-2a4 4 0 0 0-3-3.87|M16 3.13a4 4 0 0 1 0 7.75',
  5: 'r x="2" y="5" width="20" height="14" rx="2"|c cx="8" cy="11" r="2"|M5 16.5a3 3 0 0 1 6 0|M14 10h5|M14 14h4',
  6: 'r x="4" y="2" width="16" height="20" rx="2"|M9 22v-4h6v4|M8 6h.01|M12 6h.01|M16 6h.01|M8 10h.01|M12 10h.01|M16 10h.01|M8 14h.01|M12 14h.01|M16 14h.01',
  7: 'c cx="8" cy="8" r="6"|M18.1 10.4A6 6 0 1 1 10.3 18|M7 6h1v4|M16.7 13.9l.7.7-2.8 2.8',
  8: "M20 13c0 5-3.5 7.5-7.7 9a1 1 0 0 1-.6 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.2-2.7a1.2 1.2 0 0 1 1.6 0C14.5 3.8 17 5 19 5a1 1 0 0 1 1 1z|m9 12 2 2 4-4",
  9: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z|M14 2v6h6|M8 18v-2|M12 18v-5|M16 18v-3",
};
export const LENCANA = {
  done: "m5 12 5 5L20 7", run: "M5 12h14|m13 6 6 6-6 6", late: "M12 7v6|M12 17h.01", wait: 'c cx="12" cy="12" r="8"|M12 8v4l2.5 1.5',
};
export const IKON_BUKA = "M15 3h6v6|M10 14 21 3|M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6";

// ---------- Lencana, batang, legenda ----------

export const St = ({ s }: { s: Status }) => <span className={`st ${s}`}>{STL[s]}</span>;

export function Bar({ l, v, me }: { l: string; v: number | null | undefined; me?: boolean }) {
  const [, c] = kategori(v);
  return (
    <div className={`bar ${me ? "me" : ""}`}>
      <span className="l">{l}</span>
      <span className="t"><i style={{ width: `${v == null ? 0 : Math.max(0, Math.min(100, v))}%`, background: c }} /></span>
      <span className="v">{r1(v)}</span>
    </div>
  );
}

export const LegendaKategori = () => (
  <div className="legend" style={{ marginTop: 14 }}>
    {[["Sangat Baik ≥85", "--sb"], ["Baik 70–84", "--b"], ["Cukup 55–69", "--c"], ["Kurang 40–54", "--k"], ["Sangat Kurang <40", "--sk"]].map(([t, c]) => (
      <span key={t} style={{ "--sw": `var(${c})` } as React.CSSProperties}>{t}</span>
    ))}
  </div>
);

export function Nilai({ v }: { v: number | null | undefined }) {
  const [k, c] = kategori(v);
  return <><span className="sc" style={{ color: c }}>{r1(v)}</span> <span className="sm mut">{k}</span></>;
}

export function Peringatan({ l }: { l: Pick<Langkah, "status" | "sisa_hari"> }) {
  const p = peringatan(l);
  return p ? <span className={`pw-chip ${p[0]}`}>{p[1]}</span> : null;
}

export function Bantuan({ menu }: { menu: string }) {
  const { role } = useApp();
  const h = bantuan(role, menu);
  if (!h) return null;
  return (
    <details className="help">
      <summary><b>Tentang menu ini:</b> {h[0]}</summary>
      <p><b>Diisi oleh:</b> {h[1]}</p>
      <p><b>Ke mana datanya:</b> {h[2]}</p>
    </details>
  );
}

export const Kosong = ({ children, kolom }: { children: ReactNode; kolom: number }) => (
  <tr><td colSpan={kolom} className="mut">{children}</td></tr>
);

export function Muat({ err }: { err?: string }) {
  return err ? <div className="salah">Data gagal dimuat: {err}</div> : <div className="muat">Memuat…</div>;
}

/** Tombol dua klik untuk aksi yang tidak bisa dibatalkan. */
export function TombolYakin({ children, yakin, onClick, disabled, className = "" }: {
  children: ReactNode; yakin: string; onClick: () => void; disabled?: boolean; className?: string;
}) {
  const [arm, setArm] = useState(false);
  useEffect(() => {
    if (!arm) return;
    const t = setTimeout(() => setArm(false), 5000);
    return () => clearTimeout(t);
  }, [arm]);
  return (
    <button className={arm ? "bah" : className} disabled={disabled}
      onClick={() => { if (arm) { setArm(false); onClick(); } else setArm(true); }}>
      {arm ? yakin : children}
    </button>
  );
}

// ---------- Modal ----------

export function Modal({ onClose, children, lebar, label }: { onClose: () => void; children: ReactNode; lebar?: boolean; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const tutup = useRef(onClose);
  useEffect(() => { tutup.current = onClose; });
  useEffect(() => {
    const sebelum = document.activeElement as HTMLElement | null;
    const el = ref.current?.querySelector<HTMLElement>("[data-fokus], input, textarea, select, button");
    el?.focus();
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector(".fv")) tutup.current();
    };
    addEventListener("keydown", esc);
    return () => { removeEventListener("keydown", esc); sebelum?.focus?.(); };
  }, []);
  return (
    <div className="ovl" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className={`md ${lebar ? "lebar" : ""}`} role="dialog" aria-modal="true" aria-label={label}>{children}</div>
    </div>
  );
}

// ---------- Penampil berkas ----------

interface PdfJs {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument(o: { data: Uint8Array }): { promise: Promise<{
    numPages: number;
    getPage(n: number): Promise<{
      getViewport(o: { scale: number }): { width: number; height: number };
      render(o: { canvasContext: CanvasRenderingContext2D; viewport: unknown }): { promise: Promise<void> };
    }>;
  }> };
}
const PDFJS = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/";
let pdfjs: Promise<PdfJs> | null = null;
function muatPdfJs() {
  pdfjs ??= new Promise<PdfJs>((res, rej) => {
    const s = document.createElement("script");
    s.src = `${PDFJS}pdf.min.js`;
    s.onload = () => {
      const L = (window as unknown as { pdfjsLib: PdfJs }).pdfjsLib;
      L.GlobalWorkerOptions.workerSrc = `${PDFJS}pdf.worker.min.js`;
      res(L);
    };
    s.onerror = () => { pdfjs = null; rej(new Error("pdf.js tidak dapat dimuat")); };
    document.head.appendChild(s);
  });
  return pdfjs;
}

export function simpanBlob(blob: Blob, nama: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: nama });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function Viewer({ berkas, onClose }: { berkas: Berkas; onClose: () => void }) {
  const { sb } = useApp();
  const kanvas = useRef<HTMLDivElement>(null);
  const [st, setSt] = useState<{ blob?: Blob; url?: string; teks?: string; iframe?: boolean; info?: string; err?: string }>({});
  const ext = (berkas.nama.split(".").pop() || "").toLowerCase();
  const gambar = /^(png|jpe?g|gif|webp)$/.test(ext);

  useEffect(() => {
    let hidup = true;
    let url: string | undefined;
    const c = kanvas.current!;
    (async () => {
      try {
        const blob = berkas.file ?? (await unduhBerkas(sb, berkas.path!));
        if (!hidup) return;
        url = URL.createObjectURL(blob);
        const teks = /^(txt|csv|md|json)$/.test(ext) ? await blob.text() : undefined;
        setSt({ blob, url, teks });
        if (ext !== "pdf") return;
        try {
          const L = await muatPdfJs();
          const doc = await L.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
          if (!hidup) return;
          setSt((s) => ({ ...s, info: `${doc.numPages} halaman` }));
          const w = Math.min(c.clientWidth - 24, 900);
          for (let i = 1; i <= doc.numPages && hidup; i++) {
            const pg = await doc.getPage(i);
            const v0 = pg.getViewport({ scale: 1 });
            const v = pg.getViewport({ scale: (w / v0.width) * (devicePixelRatio || 1) });
            const cv = document.createElement("canvas");
            cv.width = v.width;
            cv.height = v.height;
            cv.style.width = `${w}px`;
            c.appendChild(cv);
            await pg.render({ canvasContext: cv.getContext("2d")!, viewport: v }).promise;
          }
        } catch {
          if (hidup) setSt((s) => ({ ...s, iframe: true }));
        }
      } catch (e) {
        if (hidup) setSt({ err: pesanGalat(e) });
      }
    })();
    return () => {
      hidup = false;
      c.replaceChildren();
      if (url) URL.revokeObjectURL(url);
    };
  }, [berkas, sb, ext]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopImmediatePropagation(); onClose(); } };
    addEventListener("keydown", esc, true);
    return () => removeEventListener("keydown", esc, true);
  }, [onClose]);

  return (
    <div className="fv" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="fvb" role="dialog" aria-modal="true" aria-label={berkas.nama}>
        <div className="row h">
          <b>{berkas.nama}</b>
          {st.info && <span className="sm mut">{st.info}</span>}
          {st.blob && <button onClick={() => simpanBlob(st.blob!, berkas.nama)}>Unduh</button>}
          <button className="gh" onClick={onClose} autoFocus>Tutup</button>
        </div>
        <div className="fvc">
          {st.err && <p style={{ padding: 16 }}>Berkas tidak dapat dibuka: {st.err}</p>}
          {!st.err && !st.blob && <p className="mut" style={{ padding: 16 }}>Membuka berkas…</p>}
          {/* eslint-disable-next-line @next/next/no-img-element -- pratinjau blob lokal */}
          {st.url && gambar && <img src={st.url} alt={berkas.nama} />}
          {st.teks != null && <pre>{st.teks}</pre>}
          {st.url && st.iframe && <iframe src={st.url} title={berkas.nama} />}
          {st.blob && ext !== "pdf" && !gambar && st.teks == null && (
            <p style={{ padding: 16 }}>Pratinjau belum tersedia untuk berkas .{ext}. Gunakan tombol Unduh untuk membukanya.</p>
          )}
          <div ref={kanvas} />
        </div>
      </div>
    </div>
  );
}

// ---------- Lampiran PDF ----------

/** Pilihan lampiran PDF yang belum diunggah (diunggah saat formulir disimpan). */
export function LampiranInput({ files, setFiles, label = "Lampiran dokumen (PDF)" }: {
  files: File[]; setFiles: (f: File[]) => void; label?: string;
}) {
  const { lihat, toast } = useApp();
  return (
    <>
      <label>{label}</label>
      {files.length > 0 && (
        <ul className="slots">
          {files.map((f, n) => (
            <li key={n} className="ok">
              <span className="ic" aria-hidden="true">✓</span>
              <span><b>{f.name}</b><span className="sm mut" style={{ display: "block" }}>{ukuranTeks(f.size)}</span></span>
              <button type="button" className="gh" onClick={() => lihat({ nama: f.name, file: f })}>Buka</button>
              <button type="button" className="gh" onClick={() => setFiles(files.filter((_, i) => i !== n))} aria-label={`Hapus ${f.name}`}>Hapus</button>
            </li>
          ))}
        </ul>
      )}
      <div className="row" style={{ marginTop: 6 }}>
        <label className="up">Pilih PDF
          <input type="file" accept="application/pdf,.pdf" multiple hidden onChange={(e) => {
            const pilih = [...(e.target.files ?? [])];
            const ok = pilih.filter((f) => !cekPdf(f));
            if (ok.length < pilih.length) toast(`${pilih.length - ok.length} berkas dilewati: hanya PDF hingga 20 MB.`);
            setFiles([...files, ...ok]);
            e.target.value = "";
          }} />
        </label>
        <span className="sm mut">Opsional. Bisa lebih dari satu berkas.</span>
      </div>
    </>
  );
}

export function LampiranList({ items, label = "Lampiran" }: { items: Lampiran[] | undefined; label?: string }) {
  const { lihat } = useApp();
  if (!items?.length) return null;
  return (
    <div className="lamp">
      <span className="sm mut">{label}:</span>
      {items.map((f) => (
        <button key={f.id} type="button" className="gh" onClick={() => lihat({ nama: f.nama, path: f.path })} aria-label={`Buka lampiran ${f.nama}`}>
          <span className="pdf" aria-hidden="true">PDF</span>{f.nama}
        </button>
      ))}
    </div>
  );
}

// ---------- Pilihan OPD dan dimensi ----------

export function PilihOpd({ opd, value, onChange, id }: { opd: Opd[]; value: number[]; onChange: (v: number[]) => void; id: string }) {
  return (
    <div className="cek" id={id} role="group">
      {opd.map((o) => (
        <label key={o.id}>
          <input type="checkbox" checked={value.includes(o.id)}
            onChange={(e) => onChange(e.target.checked ? [...value, o.id] : value.filter((x) => x !== o.id))} />
          {o.nama}
        </label>
      ))}
    </div>
  );
}

export function DimSwitch() {
  const { dims, dim, setDim, ref } = useApp();
  if (dims.length < 2) return null;
  return (
    <div className="row mb">
      <span className="sm mut">Dimensi yang Anda koordinasikan:</span>
      {dims.map((n) => (
        <button key={n} className={n === dim ? "pri" : ""} aria-pressed={n === dim} onClick={() => setDim(n)}>
          Dimensi {n}. {ref.dimensi.find((d) => d.no === n)?.nama}
        </button>
      ))}
    </div>
  );
}

// ---------- Tayangan slide dashboard ----------

const SLIDE = ["/sites/kskk/banner.png", "/sites/kskk/banner1.png", "/sites/kskk/banner2.png"];

export function Hero({ judul, sub }: { judul: string; sub: string }) {
  const [i, setI] = useState(0);
  const [jeda, setJeda] = useState(false);
  useEffect(() => {
    if (jeda || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((x) => (x + 1) % SLIDE.length), 6000);
    return () => clearInterval(t);
  }, [jeda]);
  return (
    <section className="hero" aria-roledescription="carousel" aria-label="Gambar Kabupaten Gorontalo Utara"
      onMouseEnter={() => setJeda(true)} onMouseLeave={() => setJeda(false)} onFocus={() => setJeda(true)} onBlur={() => setJeda(false)}>
      {SLIDE.map((s, n) => (
        <div key={s} className={`sl ${n === i ? "on" : ""}`} aria-hidden={n !== i}>
          <Image src={s} alt="" fill sizes="(max-width: 860px) 100vw, 1300px" preload={n === 0} />
        </div>
      ))}
      <div className="cap2"><b>{judul}</b><span>{sub}</span></div>
      <div className="dots">
        {SLIDE.map((s, n) => (
          <button key={s} aria-label={`Tampilkan gambar ${n + 1}`} aria-pressed={n === i} onClick={() => setI(n)} />
        ))}
      </div>
    </section>
  );
}
