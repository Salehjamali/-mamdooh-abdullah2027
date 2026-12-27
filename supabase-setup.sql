-- إعداد Supabase لمنصة تقرير النواقص v2.0.0 (GitHub Pages)
-- شغّل هذا الكود مرة واحدة في Supabase > SQL Editor > Run
-- الجدول موجود أصلًا من النسخة السابقة، فالتسجيلات القديمة تبقى كما هي.

create table if not exists public.submissions (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  day text not null,
  date_label text not null,
  merchandizer text not null,
  city text not null,
  chain text not null,
  ph_no text not null,
  answers jsonb not null
);
create index if not exists submissions_day_idx on public.submissions (day);

-- الحماية: لا وصول لأي شخص بدون تسجيل دخول،
-- والمسجلون (الموظفون وadmin) يقدرون يسجلون ويعرضون ويحذفون وينزلون Excel.
alter table public.submissions enable row level security;

revoke all on public.submissions from anon;
revoke all on public.submissions from public;
grant select, insert, update, delete on public.submissions to authenticated;
grant usage, select on sequence public.submissions_id_seq to authenticated;

drop policy if exists "authenticated select submissions" on public.submissions;
drop policy if exists "authenticated insert submissions" on public.submissions;
drop policy if exists "authenticated update submissions" on public.submissions;
drop policy if exists "authenticated delete submissions" on public.submissions;

create policy "authenticated select submissions"
  on public.submissions for select to authenticated using (true);
create policy "authenticated insert submissions"
  on public.submissions for insert to authenticated with check (true);
create policy "authenticated update submissions"
  on public.submissions for update to authenticated using (true) with check (true);
create policy "authenticated delete submissions"
  on public.submissions for delete to authenticated using (true);
