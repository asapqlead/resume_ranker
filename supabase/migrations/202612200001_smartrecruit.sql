begin;
create table public.recruit_resumes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete restrict,
  batch_id uuid,
  filename text not null check (length(filename) between 1 and 240 and filename ~* '\.(pdf|docx)$'),
  file_size integer not null check (file_size between 1 and 10485760),
  status text not null default 'uploading' check (status in ('uploading','ready','processing','failed','completed','deleting')),
  analysis jsonb,
  version uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'completed') = (analysis is not null))
);
create index recruit_owner_time on public.recruit_resumes(owner_id,created_at desc);
create index recruit_owner_batch on public.recruit_resumes(owner_id,batch_id);
create function public.recruit_touch() returns trigger language plpgsql set search_path = '' as $$
begin
  new.version := gen_random_uuid();
  new.updated_at := now();
  return new;
end $$;
create trigger recruit_version before update on public.recruit_resumes
for each row execute function public.recruit_touch();

alter table public.recruit_resumes enable row level security;
revoke all on public.recruit_resumes from anon, authenticated, public;
grant select on public.recruit_resumes to authenticated;
grant select, insert, update, delete on public.recruit_resumes to service_role;
create policy recruit_own on public.recruit_resumes for select to authenticated
using (owner_id = (select auth.uid()));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('smartrecruit-resumes','smartrecruit-resumes',false,10485760,
array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document']);
create policy recruit_upload on storage.objects for insert to authenticated
with check (bucket_id = 'smartrecruit-resumes' and exists (
  select 1 from public.recruit_resumes r where r.owner_id = (select auth.uid())
    and r.status = 'uploading' and r.created_at > now() - interval '1 hour'
    and storage.objects.name = r.owner_id::text || '/' || r.id::text ||
      case when lower(r.filename) like '%.pdf' then '.pdf' else '.docx' end
));

create table public.recruit_usage (
  owner_id uuid references auth.users(id) on delete cascade,
  action text, period timestamptz not null, used integer not null,
  primary key (owner_id,action)
);
alter table public.recruit_usage enable row level security;
revoke all on public.recruit_usage from anon,authenticated,public;
grant select,insert,update on public.recruit_usage to service_role;
create function public.recruit_use_quota(account uuid,operation text) returns boolean
language plpgsql set search_path = '' as $$
declare n integer;
begin
  insert into public.recruit_usage as u values(account,operation,date_trunc('hour',now()),1)
  on conflict (owner_id,action) do update
    set used = case when u.period = excluded.period then u.used+1 else 1 end,
        period = excluded.period returning used into n;
  return n <= case when operation='analyze' then 60 else 30 end;
end $$;
revoke all on function public.recruit_use_quota(uuid,text) from public, anon, authenticated;
grant execute on function public.recruit_use_quota(uuid,text) to service_role;
commit;
