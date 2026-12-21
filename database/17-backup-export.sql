-- 17-backup-export.sql  (المرحلة 6أ - النسخة الخارجية المشفّرة)
-- يضيف حسابًا "قارئ نسخ" مخصّصًا: لا يقرأ ولا يكتب أي جدول، وكل ما يقدر عليه استدعاء export_backup()
-- الذي يرجع لقطة كاملة (docs, branches, staff, counters) بصيغة JSON.
-- يستعمله سكربت GitHub Actions في مستودع خاص (انظر tools/offsite-backup/README.md) ويشفّر الناتج قبل حفظه.
-- ⚠ لا تشغّل 07-role-guard.sql أبدًا. آمن للتكرار.
--
-- بعد التشغيل: أنشئ مستخدمًا في Supabase (Authentication → Users) باسم backup@... وباسورد طويل،
-- ثم سجّله كقارئ نسخ (بدل <UID> بمعرّف المستخدم):
--   insert into public.backup_reader(user_id) values ('<UID>');
-- لا تضفه إلى جدول staff.
--
-- Rollback:
--   drop function if exists public.export_backup();
--   drop table if exists public.backup_reader;

create table if not exists public.backup_reader(user_id uuid primary key);
alter table public.backup_reader enable row level security;
revoke all on public.backup_reader from anon, authenticated;

create or replace function public.export_backup() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from public.backup_reader where user_id = auth.uid()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'taken_at', now(),
    'docs',     coalesce((select jsonb_agg(to_jsonb(d)) from public.docs d),     '[]'::jsonb),
    'branches', coalesce((select jsonb_agg(to_jsonb(b)) from public.branches b), '[]'::jsonb),
    'staff',    coalesce((select jsonb_agg(to_jsonb(s)) from public.staff s),    '[]'::jsonb),
    'counters', coalesce((select jsonb_agg(to_jsonb(c)) from public.counters c), '[]'::jsonb));
end $$;
revoke all on function public.export_backup() from public, anon;
grant execute on function public.export_backup() to authenticated;
