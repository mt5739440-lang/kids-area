-- 18-schema-status.sql  (المرحلة 6ب - تطابق التجريبي مع الإنتاج)
-- دالة schema_status() ترجع صفًا لكل عنصر متوقع من ملفات SQL (01..17): الملف · العنصر · موجود؟
-- للمقارنة: شغّل في كل مشروع (التجريبي والإنتاج):
--     select * from public.schema_status() where not ok;
-- وما يظهر هو ما ينقص المشروع. المشروعان متطابقان حين تكون النتيجة نفسها في الاثنين.
-- تقرأ الكتالوج فقط ولا تغيّر شيئًا. تعمل لـ admin/ops ولمحرر SQL فقط.
-- ⚠ لا تشغّل 07-role-guard.sql أبدًا. آمن للتكرار.
--
-- Rollback:  drop function if exists public.schema_status();

create or replace function public.schema_status()
returns table(file text, item text, ok boolean)
language plpgsql stable security definer set search_path = public as $$
declare cron_ok boolean := false;
begin
  if not (current_user in ('postgres','supabase_admin','service_role') or my_role() in ('admin','ops')) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if to_regclass('cron.job') is not null then
    execute $q$select exists(select 1 from cron.job where jobname = 'weekly-backup')$q$ into cron_ok;
  end if;

  return query
  select x.f, x.i, x.o from (
    select t.f, 'table ' || t.n as i, to_regclass('public.' || t.n) is not null as o
      from (values ('01','branches'),('01','staff'),('01','docs'),('03','counters'),('05','backups_weekly'),
                   ('09','pin_fail'),('15','audit_log'),('17','backup_reader')) t(f,n)
    union all
    select f.f, 'function ' || f.n,
           exists(select 1 from pg_proc p where p.proname = f.n and p.pronamespace = 'public'::regnamespace)
      from (values ('01','my_role'),('01','my_branch'),('01','touch_updated_at'),('03','reserve_block'),
                   ('05','take_weekly_backup'),('05','backup_status'),('08','guard_visit_terminal'),
                   ('09','ka_pin_digest'),('09','admin_write'),('09','guard_users'),('11','guard_money'),
                   ('13','guard_fin_fields'),('14','guard_hr_write'),('14','hr_may_write'),
                   ('15','audit_docs'),('15','purge_audit_log'),('17','export_backup')) f(f,n)
    union all
    select g.f, 'trigger ' || g.n,
           exists(select 1 from pg_trigger r where r.tgname = g.n and r.tgrelid = 'public.docs'::regclass and not r.tgisinternal)
      from (values ('01','docs_touch'),('08','docs_guard_visit'),('09','docs_guard_users'),('11','docs_guard_money'),
                   ('13','docs_guard_fin'),('14','docs_guard_hr'),('15','docs_audit_ins'),
                   ('15','docs_audit_upd'),('15','docs_audit_del')) g(f,n)
    union all
    select q.f, 'policy ' || q.tb || '.' || q.n,
           exists(select 1 from pg_policies s where s.schemaname = 'public' and s.tablename = q.tb and s.policyname = q.n)
      from (values ('01','docs','docs_read'),('01','docs','docs_write'),('01','docs','docs_update'),('01','docs','docs_purge'),
                   ('01','branches','branches_read'),('01','staff','staff_self'),('01','staff','staff_manage'),
                   ('14','docs','docs_hr_read'),('15','audit_log','audit_log_admin_read'),('16','docs','docs_users_read')) q(f,tb,n)
    union all select '04', 'index docs_cursor_idx', to_regclass('public.docs_cursor_idx') is not null
    union all select '05', 'cron job weekly-backup', cron_ok
    union all select '10', 'anon cannot read docs', not has_table_privilege('anon', 'public.docs', 'select')
    union all select '10', 'anon cannot write docs', not (has_table_privilege('anon', 'public.docs', 'insert')
                                                          or has_table_privilege('anon', 'public.docs', 'update')
                                                          or has_table_privilege('anon', 'public.docs', 'delete'))
  ) x order by x.f, x.i;
end $$;
revoke all on function public.schema_status() from public, anon;
grant execute on function public.schema_status() to authenticated;
