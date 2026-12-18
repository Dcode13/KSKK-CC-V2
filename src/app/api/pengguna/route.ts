import { galat, klienAdmin } from "@/lib/server";

const PERAN = ["pengarah", "ketua", "sekretaris", "sekretariat", "koordinator", "kepala_opd", "operator"];

/** Sekretariat membuat akun baru beserta peran (F1.2). Membutuhkan SUPABASE_SECRET_KEY di server. */
export async function POST(request: Request) {
  const admin = klienAdmin();
  if (!admin) return galat("Pembuatan akun dari aplikasi belum diaktifkan (SUPABASE_SECRET_KEY belum diatur).", 501);
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return galat("Sesi tidak ditemukan.", 401);
  const { data: auth } = await admin.auth.getUser(token);
  if (!auth.user) return galat("Sesi tidak valid.", 401);
  const { data: saya } = await admin.from("pengguna").select("aktif, peran_pengguna(peran)").eq("id", auth.user.id).maybeSingle();
  const sekretariat = saya?.aktif && (saya.peran_pengguna as { peran: string }[] | null)?.some((r) => r.peran === "sekretariat");
  if (!sekretariat) return galat("Hanya Sekretariat yang dapat membuat akun.", 403);

  const b = await request.json().catch(() => null);
  const email = typeof b?.email === "string" ? b.email.trim().toLowerCase() : "";
  const sandi = typeof b?.sandi === "string" ? b.sandi : "";
  const nama = typeof b?.nama === "string" ? b.nama.trim() : "";
  const peran: { peran: string; dimensi: number | null }[] = Array.isArray(b?.peran) ? b.peran : [];
  if (!/^\S+@\S+\.\S+$/.test(email) || sandi.length < 8 || !nama) return galat("Isi nama, email yang valid, dan kata sandi minimal 8 karakter.", 400);
  if (peran.some((r) => !PERAN.includes(r.peran) || (r.peran === "koordinator") !== (r.dimensi != null))) return galat("Peran tidak valid.", 400);

  const { data: dibuat, error } = await admin.auth.admin.createUser({ email, password: sandi, email_confirm: true, user_metadata: { nama } });
  if (error || !dibuat.user) return galat(error?.message.includes("already") ? "Email sudah terdaftar." : `Akun gagal dibuat: ${error?.message}`, 400);
  const id = dibuat.user.id;
  const profil = await admin.from("pengguna").upsert({
    id, email, nama, nip: b?.nip?.trim() || null, jabatan: b?.jabatan?.trim() || null, no_hp: b?.no_hp?.trim() || null,
    opd_id: typeof b?.opd_id === "number" ? b.opd_id : null,
  });
  const roles = peran.length
    ? await admin.from("peran_pengguna").insert(peran.map((r) => ({ pengguna_id: id, peran: r.peran, dimensi: r.dimensi })))
    : { error: null };
  if (profil.error || roles.error) {
    await admin.auth.admin.deleteUser(id);
    const m = profil.error?.message ?? roles.error?.message ?? "";
    return galat(m.includes("nip") ? "NIP sudah dipakai akun lain." : `Akun gagal disimpan: ${m}`, 400);
  }
  return Response.json({ id });
}
