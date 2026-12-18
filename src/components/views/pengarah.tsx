"use client";
import { useState } from "react";
import { fd, fdt, JENIS_ARAHAN_PENGARAH, type Arahan, type Pesan } from "@/lib/kskk";
import { ambil, rpc, unggahLampiran, useAksi, useApp, useLoad } from "../konteks";
import { LampiranInput, LampiranList, Muat } from "../ui";
import { labelPenerima, useLampiran } from "./bersama";

export function ArahanPengarah() {
  const { sb, ref, toast, terkunci } = useApp();
  const [data, err] = useLoad(async () => {
    const pesan = await ambil<Pesan[]>(sb.from("pesan").select("*").eq("jenis", "arahan_pengarah").order("dibuat", { ascending: false }).limit(50));
    const arahan = pesan.length ? await ambil<Arahan[]>(sb.from("arahan").select("*").in("pesan_id", pesan.map((m) => m.id))) : [];
    return { pesan, arahan };
  }, []);
  const lamp = useLampiran(["pesan"], (data?.pesan ?? []).map((m) => m.id));
  const [busy, run] = useAksi();
  const [f, setF] = useState({ jenis: JENIS_ARAHAN_PENGARAH[0], sasaran: "", isi: "", tgl: "" });
  const [files, setFiles] = useState<File[]>([]);
  const jabatan = ref.me.jabatan || "Pengarah";
  const kirim = () => {
    if (!f.isi.trim()) return toast("Tulis isi arahan dulu.");
    run(async () => {
      const id = await rpc<number>(sb, "kirim_pesan", {
        p_jenis: "arahan_pengarah", p_judul: `${f.jenis} dari ${jabatan}${f.sasaran.trim() ? ` · ${f.sasaran.trim()}` : ""}`, p_isi: f.isi,
        p_dimensi: null, p_urgensi: "Arahan Pengarah", p_tenggat: f.tgl || null,
      });
      await unggahLampiran(sb, ref.me.id, "pesan", id, files);
      setF({ ...f, sasaran: "", isi: "", tgl: "" });
      setFiles([]);
    }, "Arahan terkirim ke Ketua Tim.");
  };
  return (
    <div className="grid2 nt">
      <div>
        <h2>Arahan Pengarah</h2>
        <p className="sm mut" style={{ margin: "6px 0 12px" }}>Arahan strategis, pembinaan, pengawasan, dan rekomendasi kebijakan. Disampaikan kepada Ketua Tim (Sekda), yang meneruskannya sebagai arahan kepada koordinator, Sekretaris, Sekretariat, atau OPD.</p>
        <div className="pn">
          <label htmlFor="pjen" style={{ marginTop: 0 }}>Jenis</label>
          <select id="pjen" value={f.jenis} onChange={(e) => setF({ ...f, jenis: e.target.value })}>{JENIS_ARAHAN_PENGARAH.map((x) => <option key={x}>{x}</option>)}</select>
          <label htmlFor="psas">Sasaran (opsional)</label>
          <input id="psas" value={f.sasaran} onChange={(e) => setF({ ...f, sasaran: e.target.value })} placeholder="Contoh: Seluruh OPD kategori Kurang, Dimensi 3 PBJ" />
          <label htmlFor="pisi">Isi arahan</label>
          <textarea id="pisi" value={f.isi} onChange={(e) => setF({ ...f, isi: e.target.value })} placeholder="Contoh: Percepat pengumuman RUP. Laporkan progresnya setiap pekan." />
          <label htmlFor="ptgl">Tenggat (opsional)</label>
          <input type="date" id="ptgl" value={f.tgl} onChange={(e) => setF({ ...f, tgl: e.target.value })} />
          <LampiranInput files={files} setFiles={setFiles} label="Lampiran (PDF), misalnya nota dinas Bupati" />
          <div className="row" style={{ marginTop: 12 }}><span className="sp" /><button className="pri" disabled={busy || terkunci} onClick={kirim}>Kirim ke Ketua Tim</button></div>
        </div>
      </div>
      <div>
        <h2>Arahan terkirim</h2>
        {!data ? <Muat err={err} /> : (
          <div className="stack-y" style={{ marginTop: 12 }}>
            {data.pesan.length ? data.pesan.map((m) => {
              const turun = data.arahan.filter((a) => a.pesan_id === m.id);
              return (
                <div key={m.id} className="pn">
                  <div className="row"><span className="sm mut">{m.pengirim_label} · {fdt(m.dibuat)}{m.tenggat ? ` · tenggat ${fd(m.tenggat)}` : ""}</span><span className="sp" />
                    {m.status === "baru" ? <span className="st diajukan">Di meja Ketua</span> : <span className="st terverifikasi">{m.disposisi}</span>}</div>
                  <b>{m.judul}</b>
                  <p className="sm" style={{ margin: "4px 0 0", whiteSpace: "pre-line" }}>{m.isi}</p>
                  <LampiranList items={lamp("pesan", m.id)} />
                  {m.catatan_ketua && <p className="sm" style={{ margin: "6px 0 0" }}>Catatan Sekda: {m.catatan_ketua}</p>}
                  {turun.length > 0 && (
                    <p className="sm" style={{ margin: "6px 0 0" }}><b>Diturunkan Ketua kepada:</b>{" "}
                      {turun.map((a) => `${labelPenerima(a, ref.dimensi, ref.opd)} (${a.selesai ? "selesai" : "terbuka"})`).join(", ")}</p>
                  )}
                </div>
              );
            }) : <p className="mut">Belum ada arahan.</p>}
          </div>
        )}
      </div>
    </div>
  );
}
