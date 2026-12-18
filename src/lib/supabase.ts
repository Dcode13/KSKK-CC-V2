import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Variabel NEXT_PUBLIC_* disisipkan saat build; tulis nama lengkapnya agar Next.js menggantinya.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabaseSiap = Boolean(url && key);

let client: SupabaseClient | undefined;
/** Klien Supabase di peramban (kunci publishable; hak akses dijaga RLS). */
export function supabase(): SupabaseClient {
  if (!supabaseSiap) throw new Error("Koneksi Supabase belum diatur.");
  client ??= createClient(url!, key!, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  return client;
}
