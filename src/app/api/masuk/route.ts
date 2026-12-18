import { galat, klienAdmin, klienPublik } from "@/lib/server";

/** Login dengan NIP (F1.1): NIP dicari di server, lalu sesi dikembalikan ke peramban. */
export async function POST(request: Request) {
  const admin = klienAdmin();
  const publik = klienPublik();
  if (!admin || !publik) return galat("Login dengan NIP belum diaktifkan. Masuk dengan email.", 501);
  const body = await request.json().catch(() => null);
  const nip = typeof body?.nip === "string" ? body.nip.replace(/\s+/g, "") : "";
  const sandi = typeof body?.sandi === "string" ? body.sandi : "";
  if (!nip || !sandi) return galat("Isi NIP dan kata sandi.", 400);
  const salah = galat("NIP atau kata sandi salah.", 401);
  const { data } = await admin.from("pengguna").select("email").eq("nip", nip).eq("aktif", true).maybeSingle();
  if (!data?.email) return salah;
  const { data: masuk, error } = await publik.auth.signInWithPassword({ email: data.email, password: sandi });
  if (error || !masuk.session) return salah;
  return Response.json({ access_token: masuk.session.access_token, refresh_token: masuk.session.refresh_token });
}
