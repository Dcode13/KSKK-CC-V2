"use client";
import { useEffect, useState } from "react";
import { esc, cetak } from "@/lib/cetak";
import { lembarRekap } from "@/lib/impor";
import { fd, kategori, r1, type Arahan, type Dimensi, type NilaiOpd, type Opd, type Pesan } from "@/lib/kskk";
import { unduh, xlsx } from "@/lib/xlsx";
import { ambil, muatLampiran, rpc, useAksi, useApp, useLoad, type Titipan } from "../konteks";
import { LampiranList } from "../ui";

/** Mengambil isian titipan dari menu lain sekali, lalu mengosongkannya. */
export function useTitipan<T extends Titipan["jenis"]>(jenis: T) {
  const { titip, setTitip } = useApp();
  const [awal] = useState(() => (titip?.jenis === jenis ? (titip as Extract<Titipan, { jenis: T }>) : null));
  useEffect(() => { if (awal) setTitip(null); }, [awal, setTitip]);
  return awal;
}

/** Nama penerima arahan Ketua. */
export function labelPenerima(a: Pick<Arahan, "penerima" | "penerima_dimensi" | "penerima_opd">, dimensi: Dimensi[], opd: Opd[]) {
  if (a.penerima === "koordinator") {
    const d = dimensi.find((x) => x.no === a.penerima_dimensi);
    return `Koordinator Dimensi ${a.penerima_dimensi}${d ? ` · ${d.koordinator}` : ""}`;
  }
  if (a.penerima === "opd") return `Kepala ${opd.find((o) => o.id === a.penerima_opd)?.nama ?? "OPD"}`;
  return a.penerima === "sekretaris" ? "Sekretaris Tim Pengendali" : "Sekretariat Tim Pengendali";
}

/** Lampiran beberapa pemilik, dimuat ulang bersama data lain. */
export function useLampiran(jenis: string[], ids: number[]) {
  const { sb } = useApp();
  const [map] = useLoad(() => muatLampiran(sb, jenis, ids), [jenis.join(), ids.join()]);
  return (j: string, id: number) => map?.get(`${j}:${id}`);
}

/** Arahan Ketua Tim untuk peran yang sedang aktif. */
export function ArahanSaya() {
  const { sb, role, dims, opdSaya, acuan, periode } = useApp();
  const [busy, run] = useAksi();
  const [list] = useLoad(async () => {
    let q = sb.from("arahan").select("*");
    if (role === "koordinator") q = q.eq("penerima", "koordinator").in("penerima_dimensi", dims);
    else if (role === "sekretaris" || role === "sekretariat") q = q.eq("penerima", role);
    else if ((role === "operator" || role === "kepala_opd") && opdSaya) q = q.eq("penerima", "opd").eq("penerima_opd", opdSaya.id);
    else return [];
    if (periode) q = q.eq("periode_id", periode.id);
    return ambil<Arahan[]>(q.order("selesai").order("tenggat"));
  }, [role, dims.join(), opdSaya?.id, periode?.id]);
  const lamp = useLampiran(["arahan"], (list ?? []).map((a) => a.id));
  if (!list?.length) return null;
  const bisa = role !== "operator";
  return (
    <div className="pn kiri-info mb">
      <h3 style={{ marginBottom: 6 }}>Arahan Ketua Tim (Sekda)</h3>
      {list.map((a) => {
        const late = !a.selesai && a.tenggat < acuan;
        return (
          <div key={a.id} className="row item">
            <div style={{ flex: 1, minWidth: 200 }}>
              {role === "koordinator" && dims.length > 1 && <span className="sm mut">Dimensi {a.penerima_dimensi} · </span>}
              {a.isi}
              <LampiranList items={lamp("arahan", a.id)} />
              <div className={`sm ${late ? "ac" : "mut"}`} style={late ? { fontWeight: 700 } : undefined}>
                Tenggat {fd(a.tenggat)}{late ? " · lewat tenggat" : ""} · {a.selesai ? "Selesai" : "Terbuka"}
              </div>
            </div>
            {bisa && (
              <button disabled={busy} onClick={() => run(() => rpc(sb, "tandai_arahan", { p_arahan: a.id, p_selesai: !a.selesai }), a.selesai ? "Arahan dibuka lagi." : "Arahan ditandai selesai.")}>
                {a.selesai ? "Buka lagi" : "Tandai selesai"}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Status pesan di jalur Ketua → Bupati (dipakai pengirim). */
export function StatusPesan({ m }: { m: Pesan }) {
  if (m.status === "baru") return <span className="st diajukan">Di meja Ketua</span>;
  if (m.disposisi === "Teruskan kepada Bupati")
    return <span className="st terverifikasi">{m.keputusan ? `Keputusan ${m.pemutus_label || "Bupati"}: ${m.keputusan}` : "Diteruskan ke Bupati"}</span>;
  return <span className="st belum">{m.disposisi}</span>;
}

/** Kartu pesan terkirim beserta catatan Sekda dan keputusan Bupati. */
export function PesanTerkirim({ m, lamp }: { m: Pesan; lamp: ReturnType<typeof useLampiran> }) {
  return (
    <div className="pn">
      <div className="row"><span className="sm mut">{fd(m.dibuat.slice(0, 10))}{m.urgensi ? ` · ${m.urgensi}` : ""}</span><span className="sp" /><StatusPesan m={m} /></div>
      <b>{m.judul}</b>
      <LampiranList items={lamp("pesan", m.id)} />
      {m.catatan_ketua && <p className="sm" style={{ margin: "6px 0 0" }}>Catatan Sekda: {m.catatan_ketua}</p>}
      <LampiranList items={lamp("disposisi", m.id)} label="Lampiran Sekda" />
      {m.catatan_keputusan && <p className="sm" style={{ margin: "6px 0 0" }}>Catatan {m.pemutus_label || "Bupati"}: {m.catatan_keputusan}</p>}
      <LampiranList items={lamp("keputusan", m.id)} label="Lampiran keputusan" />
    </div>
  );
}

/** Matriks nilai OPD × dimensi. */
export function Matriks({ opd, dimensi, nilai, sorot }: { opd: Opd[]; dimensi: Dimensi[]; nilai: Map<number, NilaiOpd>; sorot?: number }) {
  return (
    <div className="pn scroll" style={{ padding: 10 }}>
      <table className="mx">
        <thead>
          <tr><th>Perangkat daerah</th>{dimensi.map((d) => <th key={d.no} title={d.nama}>D{d.no}</th>)}<th>Total</th></tr>
        </thead>
        <tbody>
          {opd.map((o) => {
            const n = nilai.get(o.id);
            return (
              <tr key={o.id}>
                <td>{o.id === sorot ? <b>{o.nama}</b> : o.nama}</td>
                {dimensi.map((d) => {
                  const v = n?.dims[d.no];
                  return <td key={d.no}>{v == null ? <span className="mut">–</span> : <span className="cell" style={{ background: kategori(v)[1] }}>{Math.round(v)}</span>}</td>;
                })}
                <td className="sc">{r1(n?.total)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function LegendaDimensi({ dimensi }: { dimensi: Dimensi[] }) {
  return (
    <div className="legend" style={{ marginTop: 10 }}>
      {dimensi.map((d) => <span key={d.no} style={{ "--sw": "transparent" } as React.CSSProperties}>D{d.no} {d.nama}</span>)}
    </div>
  );
}

export const urutNilai = (opd: Opd[], nilai: Map<number, NilaiOpd>) =>
  opd.map((o) => [o, nilai.get(o.id)?.total ?? null] as const).sort((a, b) => (b[1] ?? -1) - (a[1] ?? -1));

export function eksporRekap(opd: Opd[], dimensi: Dimensi[], nilai: Map<number, NilaiOpd>, judul: string) {
  unduh(xlsx([lembarRekap(opd, dimensi, nilai, judul)]), `${judul.replace(/[^\w ]+/g, "").replace(/\s+/g, "_")}.xlsx`);
}

export function cetakRekap(opd: Opd[], dimensi: Dimensi[], nilai: Map<number, NilaiOpd>, judul: string, catatan: string) {
  let rank = 0;
  const baris = urutNilai(opd, nilai).map(([o, t]) => `<tr><td class="n">${t == null ? "" : ++rank}</td><td>${esc(o.nama)}</td>${dimensi
    .map((d) => `<td class="n">${r1(nilai.get(o.id)?.dims[d.no])}</td>`).join("")}<td class="n"><b>${r1(t)}</b></td><td>${esc(kategori(t)[0])}</td></tr>`).join("");
  cetak(judul, `<p class="mut">${esc(catatan)}</p><table><thead><tr><th>No</th><th>Perangkat daerah</th>${dimensi
    .map((d) => `<th>D${d.no}</th>`).join("")}<th>Nilai</th><th>Kategori</th></tr></thead><tbody>${baris}</tbody></table>
    <p class="mut">${dimensi.map((d) => `D${d.no} ${esc(d.nama)}`).join(" · ")}</p>`);
}
