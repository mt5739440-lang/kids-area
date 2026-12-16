-- SYSTEM KIDS AREA — نسخة احتياطية أسبوعية تلقائية داخل Supabase
-- شغّله مرة واحدة في SQL Editor. لا يغيّر أي جدول موجود؛ يضيف جدولًا ودالتين ومهمة مجدولة فقط.
-- يحفظ لقطة من الجداول (docs, branches, staff, counters) كل أسبوع ويُبقي آخر 8 لقطات.
-- الجدول محمي: RLS مفعّل بلا أي policy، وصلاحيات التطبيق (anon/authenticated) مسحوبة بالكامل،
-- فلا يقرؤه أحد إلا من لوحة Supabase (SQL Editor) أو service role.

create extension if not exists pg_cron with schema pg_catalog;

create table if not exists public.backups_weekly (
  id         bigint generated always as identity primary key,
  taken_at   timestamptz not null default now(),
  row_count  integer     not null,
  data       jsonb       not null
);
alter table public.backups_weekly enable row level security;
revoke all on public.backups_weekly from anon, authenticated;

create or replace function public.take_weekly_backup(p_keep integer default 8)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare v_id bigint;
begin
  insert into public.backups_weekly(row_count, data)
  select
    (select count(*) from public.docs),
    jsonb_build_object(
      'docs',     coalesce((select jsonb_agg(to_jsonb(d)) from public.docs d),     '[]'::jsonb),
      'branches', coalesce((select jsonb_agg(to_jsonb(b)) from public.branches b), '[]'::jsonb),
      'staff',    coalesce((select jsonb_agg(to_jsonb(s)) from public.staff s),    '[]'::jsonb),
      'counters', coalesce((select jsonb_agg(to_jsonb(c)) from public.counters c), '[]'::jsonb)
    )
  returning id into v_id;

  delete from public.backups_weekly
   where id not in (select id from public.backups_weekly order by taken_at desc limit greatest(p_keep, 2));
  return v_id;
end $$;
revoke all on function public.take_weekly_backup(integer) from public, anon, authenticated;

-- حالة آخر نسخة (تاريخ وعدد فقط) ليعرضها التطبيق للمدير؛ لا تُرجع أي بيانات.
create or replace function public.backup_status()
returns table(taken_at timestamptz, row_count integer, total bigint)
language sql
stable
security definer
set search_path = public
as $$
  select b.taken_at, b.row_count, (select count(*) from public.backups_weekly)
    from public.backups_weekly b order by b.taken_at desc limit 1
$$;
revoke all on function public.backup_status() from public, anon;
grant execute on function public.backup_status() to authenticated;

-- كل خميس 22:00 UTC (= الجمعة 00:00 صباحًا بتوقيت القاهرة الشتوي)
select cron.schedule('weekly-backup', '0 22 * * 4', $cron$select public.take_weekly_backup(8)$cron$);

-- لقطة أولى الآن للتأكد أنها تعمل (اختياري):
-- select public.take_weekly_backup(8);

-- ================= الاستعادة (في حالة كارثة) =================
-- 1) اعرض اللقطات:   select id, taken_at, row_count from public.backups_weekly order by taken_at desc;
-- 2) استرجع جدول docs من لقطة رقم X (يضيف/يحدّث الصفوف ولا يمسح الأحدث):
--    insert into public.docs
--    select * from jsonb_populate_recordset(null::public.docs, (select data->'docs' from public.backups_weekly where id = X))
--    on conflict (collection, id) do update
--      set data = excluded.data, deleted = excluded.deleted, branch_id = excluded.branch_id, updated_at = now();
--    (إن كانت أسماء الأعمدة مختلفة راجع database/01-schema.sql)
-- 3) افتح التطبيق على كل جهاز: ستنزل البيانات المستعادة تلقائيًا بالمزامنة.
-- لإيقاف المهمة:  select cron.unschedule('weekly-backup');
