import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

// Skema milik Supabase (auth, storage, realtime) ditiru seperlunya; SQL aplikasi dijalankan apa adanya.
const fixture = `
  create role anon nologin; create role authenticated nologin;
  create publication supabase_realtime;
  create schema auth; create schema storage;
  create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, storage to authenticated;
  grant execute on function auth.uid() to authenticated;
  create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id), name text, unique(bucket_id, name));
  alter table storage.objects enable row level security;
  grant select, insert, update, delete on storage.objects to authenticated;
`;

export type Db = PGlite;

/** PostgreSQL tertanam dengan seluruh migrasi dan seed. */
export async function createDatabase(): Promise<Db> {
  const db = new PGlite();
  await db.exec(fixture);
  const files = (await readdir("supabase/migrations")).filter((f) => f.endsWith(".sql")).sort();
  for (const file of files) await db.exec(await readFile(`supabase/migrations/${file}`, "utf8"));
  await db.exec(await readFile("supabase/seed.sql", "utf8"));
  return db;
}

/** Menjalankan fn sebagai pengguna masuk (role authenticated) dengan auth.uid() = uid. */
export async function as<T>(db: Db, uid: string, fn: () => Promise<T>): Promise<T> {
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
  await db.exec("set role authenticated");
  try {
    return await fn();
  } finally {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', '', false)");
  }
}

/** Membuat akun auth beserta perannya. */
export async function user(db: Db, id: string, email: string, roles: [string, number?][], opdKode?: string) {
  await db.query("insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)", [id, email, { nama: email.split("@")[0] }]);
  if (opdKode)
    await db.query("update pengguna set opd_id = (select id from opd where kode = $2) where id = $1", [id, opdKode]);
  for (const [peran, dimensi] of roles)
    await db.query("insert into peran_pengguna (pengguna_id, peran, dimensi) values ($1, $2, $3)", [id, peran, dimensi ?? null]);
}
