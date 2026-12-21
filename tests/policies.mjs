// Use an ephemeral Postgres with minimal Supabase schemas, never a live database.
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
await db.exec(`
create role authenticated;
create role anon;
create role service_role bypassrls;
create schema auth;
create schema storage;
grant usage on schema auth,storage to authenticated;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid')::uuid $$;
create table storage.buckets(id text,name text,public boolean,file_size_limit int,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text);
alter table storage.objects enable row level security;
grant insert on storage.objects to authenticated;
`);
await db.exec(
  fs.readFileSync(
    new URL(
      "../supabase/migrations/202612200001_smartrecruit.sql",
      import.meta.url,
    ),
    "utf8",
  ),
);
const user = crypto.randomUUID(),
  other = crypto.randomUUID(),
  id = crypto.randomUUID();
await db.exec(`
insert into auth.users values ('${user}'), ('${other}');
set role service_role;
insert into public.recruit_resumes(id,owner_id,filename,file_size) values('${id}','${user}','x.pdf',3);
`);
const quota = await db.query(
  "select public.recruit_use_quota($1,'analyze') as allowed from generate_series(1,61)",
  [user],
);
assert.equal(quota.rows.filter((r) => r.allowed).length, 60);
await db.exec(`set role authenticated; set test.uid = '${user}'`);
const insert = () =>
  db.exec(
    `insert into storage.objects values ('smartrecruit-resumes','${user}/${id}.pdf')`,
  );
await insert();
assert.equal(
  (await db.query("select * from public.recruit_resumes")).rows.length,
  1,
);
await assert.rejects(
  db.exec("update public.recruit_resumes set status='failed'"),
);
await db.exec(`set test.uid = '${other}'`);
assert.equal(
  (await db.query("select * from public.recruit_resumes")).rows.length,
  0,
);
await assert.rejects(insert());
await db.exec(
  `set role service_role; update public.recruit_resumes set status='ready'; set role authenticated; set test.uid = '${user}'`,
);
await assert.rejects(insert());
await db.close();
console.log("Migration, quotas and isolation checks passed");
