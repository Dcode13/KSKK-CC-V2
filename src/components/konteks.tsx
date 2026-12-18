"use client";
import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useState } from "react";
import {
  agregat, amanNamaBerkas, pesanGalat, type Dimensi, type Lampiran, type Langkah, type Opd, type Pengaturan, type Pengguna,
  type Peran, type PeranPengguna, type Periode, type Rekap, type Status,
} from "@/lib/kskk";

export interface Ref {
  me: Pengguna; peran: PeranPengguna[]; dimensi: Dimensi[]; opd: Opd[]; periode: Periode[]; pengaturan: Pengaturan;
}

/** Isian awal yang dititipkan dari satu menu ke menu lain (mis. Catat masalah dari Pantauan dimensi). */
export type Titipan =
  | { jenis: "masalah"; judul: string; opd: number[]; sebab: string }
  | { jenis: "rapat"; masalah: number }
  | { jenis: "rekom"; masalah: number }
  | { jenis: "arahan"; ke?: string; isi?: string; pesan?: number };

export interface Berkas { nama: string; path?: string; file?: File }

export interface App {
  sb: SupabaseClient; ref: Ref;
  role: Peran; roles: Peran[]; setRole: (p: Peran, tab?: string) => void;
  dims: number[]; dim: number; setDim: (n: number) => void;
  opdSaya: Opd | null; opdAktif: Opd[]; namaOpd: (id: number | null | undefined) => string;
  periode: Periode | null; terkunci: boolean; acuan: string;
  tab: string; goto: (tab: string) => void;
  version: number; refresh: () => void; toast: (t: string) => void;
  lihat: (b: Berkas) => void; buka: (langkah: number) => void;
  titip: Titipan | null; setTitip: (t: Titipan | null) => void;
}

export const Ctx = createContext<App | null>(null);
export const useApp = () => useContext(Ctx)!;

type Hasil<T> = { data: T | null; error: PostgrestError | null };
/** Menunggu kueri Supabase dan melempar galat bila gagal. */
export async function ambil<T>(q: PromiseLike<Hasil<T>>): Promise<T> {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data as T;
}

/** Mengambil semua baris per halaman (PostgREST membatasi 1000 baris per permintaan). */
export async function semua<T>(buat: (dari: number, sampai: number) => PromiseLike<Hasil<T[]>>, ukuran = 1000): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; ; i += ukuran) {
    const d = (await ambil<T[]>(buat(i, i + ukuran - 1))) ?? [];
    out.push(...d);
    if (d.length < ukuran) return out;
  }
}

/** Memuat data dan memuat ulang ketika deps atau versi data (setelah aksi atau Realtime) berubah. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]): [T | undefined, string | undefined] {
  const { version } = useApp();
  const key = JSON.stringify([...deps, version]);
  const [st, setSt] = useState<{ key?: string; data?: T; error?: string }>({});
  useEffect(() => {
    let hidup = true;
    fn().then(
      (data) => hidup && setSt({ key, data }),
      (e) => hidup && setSt((s) => ({ key, data: s.data, error: pesanGalat(e) })),
    );
    return () => { hidup = false; };
    // fn dibuat ulang setiap render; pemuatan ulang dikendalikan oleh key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return [st.data, st.error];
}

/** Rekap nilai OPD × dimensi untuk periode aktif. */
export function useRekap() {
  const { sb, periode } = useApp();
  const [rekap, err] = useLoad(
    () => (periode ? ambil<Rekap[]>(sb.rpc("rekap_nilai", { p_periode: periode.id })) : Promise.resolve([])),
    [periode?.id],
  );
  return { rekap, nilai: agregat(rekap ?? []), err };
}

/** Langkah periode aktif dari rencana aksi yang disetujui (atau semua, bila semuaRencana). */
export function useLangkah(f: { opd?: number | null; dimensi?: number; status?: Status[]; semuaRencana?: boolean } = {}) {
  const { sb, periode } = useApp();
  return useLoad(() => {
    if (!periode) return Promise.resolve([] as Langkah[]);
    return semua<Langkah>((a, b) => {
      let q = sb.from("v_langkah").select("*").eq("periode_id", periode.id);
      if (f.opd) q = q.eq("opd_id", f.opd);
      if (f.dimensi) q = q.eq("dimensi", f.dimensi);
      if (f.status) q = q.in("status", f.status);
      if (!f.semuaRencana) q = q.eq("status_rencana", "disetujui");
      return q.order("opd_id").order("dimensi").order("urut").order("id").range(a, b);
    });
  }, [periode?.id, f.opd, f.dimensi, f.status?.join(), f.semuaRencana]);
}

/** Menjalankan aksi dengan status sibuk, pesan sukses, galat, dan muat ulang data. */
export function useAksi() {
  const { toast, refresh } = useApp();
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    if (busy) return false;
    setBusy(true);
    try {
      await fn();
      if (ok) toast(ok);
      refresh();
      return true;
    } catch (e) {
      toast(pesanGalat(e));
      return false;
    } finally {
      setBusy(false);
    }
  };
  return [busy, run] as const;
}

export async function rpc<T = unknown>(sb: SupabaseClient, fn: string, args: Record<string, unknown>) {
  return ambil<T>(sb.rpc(fn, args));
}

// ---------- Berkas di bucket "berkas" ----------

export const BUCKET = "berkas";
const MAKS = 20 * 1024 * 1024;
const JENIS_BUKTI = /\.(pdf|jpe?g|png|xlsx)$/i;
const acak = () => Math.random().toString(36).slice(2, 10);

export function cekBukti(f: File) {
  if (!JENIS_BUKTI.test(f.name)) return "Bukti harus berupa PDF, JPG, PNG, atau XLSX.";
  if (f.size > MAKS) return "Ukuran berkas maksimal 20 MB.";
  return null;
}
export function cekPdf(f: File) {
  if (!(f.type === "application/pdf" || /\.pdf$/i.test(f.name))) return "Lampiran harus berupa PDF.";
  if (f.size > MAKS) return "Ukuran berkas maksimal 20 MB.";
  return null;
}

export async function unggahBukti(sb: SupabaseClient, langkah: number, slot: number, f: File) {
  const salah = cekBukti(f);
  if (salah) throw new Error(salah);
  const path = `bukti/${langkah}/${slot}-${acak()}-${amanNamaBerkas(f.name)}`;
  const up = await sb.storage.from(BUCKET).upload(path, f, { contentType: f.type || undefined });
  if (up.error) throw new Error(up.error.message);
  const { error } = await sb.from("bukti").insert({ langkah_id: langkah, slot, nama: f.name, path, ukuran: f.size });
  if (error) {
    await sb.storage.from(BUCKET).remove([path]);
    throw new Error(error.message);
  }
}

export async function hapusBukti(sb: SupabaseClient, b: { id: number; path: string }) {
  await ambil(sb.from("bukti").delete().eq("id", b.id));
  await sb.storage.from(BUCKET).remove([b.path]);
}

export async function unggahLampiran(sb: SupabaseClient, uid: string, jenis: string, id: number, files: File[]) {
  for (const f of files) {
    const path = `lampiran/${uid}/${acak()}-${amanNamaBerkas(f.name)}`;
    const up = await sb.storage.from(BUCKET).upload(path, f, { contentType: "application/pdf" });
    if (up.error) throw new Error(`${f.name}: ${up.error.message}`);
    await ambil(sb.from("lampiran").insert({ pemilik_jenis: jenis, pemilik_id: id, nama: f.name, path, ukuran: f.size }));
  }
}

/** Lampiran beberapa pemilik sekaligus, dikelompokkan per "jenis:id". */
export async function muatLampiran(sb: SupabaseClient, jenis: string[], ids: number[]) {
  const map = new Map<string, Lampiran[]>();
  if (!ids.length) return map;
  const rows = await ambil<Lampiran[]>(
    sb.from("lampiran").select("*").in("pemilik_jenis", jenis).in("pemilik_id", [...new Set(ids)]).order("id"),
  );
  for (const l of rows) {
    const k = `${l.pemilik_jenis}:${l.pemilik_id}`;
    map.set(k, [...(map.get(k) ?? []), l]);
  }
  return map;
}

export async function unduhBerkas(sb: SupabaseClient, path: string) {
  const { data, error } = await sb.storage.from(BUCKET).download(path);
  if (error || !data) throw new Error(error?.message || "Berkas tidak dapat diunduh.");
  return data;
}
