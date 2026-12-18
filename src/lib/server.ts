// Hanya untuk Route Handler di server. Jangan impor dari komponen klien.
import { createClient } from "@supabase/supabase-js";

const opsi = { auth: { persistSession: false, autoRefreshToken: false } };

/** Klien dengan kunci rahasia (service role). Null bila SUPABASE_SECRET_KEY belum diatur. */
export function klienAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? createClient(url, key, opsi) : null;
}

/** Klien dengan kunci publishable, untuk login atas nama pengguna. */
export function klienPublik() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && key ? createClient(url, key, opsi) : null;
}

export const galat = (pesan: string, status: number) => Response.json({ error: pesan }, { status });
