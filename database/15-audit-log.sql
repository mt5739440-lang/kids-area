-- SYSTEM KIDS AREA — الخطوة 5ج: سجل تدقيق من السيرفر (إضافة فقط، يقرؤه المدير فقط)
-- شغّله على المشروع التجريبي أولًا، ثم الإنتاج. آمن للتكرار. لا يمسح ولا يغيّر أي بيانات موجودة.
--
-- يسجّل تلقائيًا (بـ trigger بعد الكتابة) كل إضافة/تعديل/حذف على المجموعات الحساسة:
--   invoices, shifts, refunds, users, payrolls, bonuses, advances, penalties, employees, expenses, settings, packages, coupons
-- التعديل يُسجَّل كفرق فقط (الحقول التي تغيّرت: قيمتها القديمة والجديدة)، والكائنات المغلّفة بـ _w (مثل payrolls)
-- يُقارن داخلها على مستوى المفتاح (الشهر مثلًا). التحديثات التي لا تغيّر شيئًا لا تُسجَّل.
-- الحذف الناعم (deleted=true) يُسجَّل بعملية SOFT_DELETE.
-- لا يستطيع أي دور في التطبيق الإضافة أو التعديل أو الحذف في الجدول؛ القراءة للمدير فقط. التسجيل يتم من دالة بصلاحية المالك.
-- ملاحظة: لا يسجّل محاولات الرفض الصامت (docs_guard_hr) ولا تنقية docs_guard_fin؛ هذه خطوة لاحقة.
-- الاحتفاظ: select public.purge_audit_log(365);  (يُشغَّل يدويًا أو بجدولة pg_cron إن كانت مفعّلة)
-- التراجع:
--   drop trigger if exists docs_audit_ins on public.docs; drop trigger if exists docs_audit_upd on public.docs;
--   drop trigger if exists docs_audit_del on public.docs; drop function if exists public.audit_docs();
--   (الجدول يُترك للاحتفاظ بما سُجّل، أو drop table public.audit_log;)

create table if not exists public.audit_log (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  uid         uuid,
  staff_name  text,
  role        text,
  op          text not null,
  collection  text not null,
  doc_id      text not null,
  branch_id   text,
  old_data    jsonb,
  new_data    jsonb
);
create index if not exists audit_log_at_idx  on public.audit_log (at desc);
create index if not exists audit_log_doc_idx on public.audit_log (collection, doc_id, at desc);

alter table public.audit_log enable row level security;
drop policy if exists audit_log_admin_read on public.audit_log;
create policy audit_log_admin_read on public.audit_log for select to authenticated using (my_role() = 'admin');
revoke all on public.audit_log from anon, authenticated;
grant select on public.audit_log to authenticated;

create or replace function public.audit_docs() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  c text := case when tg_op = 'DELETE' then old.collection else new.collection end;
  oo jsonb; nn jsonb; od jsonb; nd jsonb; op text := tg_op; k text;
begin
  if c not in ('invoices','shifts','refunds','users','payrolls','bonuses','advances','penalties','employees','expenses','settings','packages','coupons') then
    return coalesce(new, old);
  end if;

  if tg_op = 'INSERT' then
    nd := new.data;
  elsif tg_op = 'DELETE' then
    od := old.data;
  else
    if new.deleted and not old.deleted then op := 'SOFT_DELETE'; end if;
    oo := case when jsonb_typeof(old.data) = 'object' and old.data ? '_w' and jsonb_typeof(old.data->'_w') = 'object' then old.data->'_w' else old.data end;
    nn := case when jsonb_typeof(new.data) = 'object' and new.data ? '_w' and jsonb_typeof(new.data->'_w') = 'object' then new.data->'_w' else new.data end;
    if jsonb_typeof(oo) = 'object' and jsonb_typeof(nn) = 'object' then
      od := '{}'::jsonb; nd := '{}'::jsonb;
      for k in select distinct x from (select jsonb_object_keys(oo) x union all select jsonb_object_keys(nn)) s loop
        if (oo->k) is distinct from (nn->k) then
          if oo ? k then od := od || jsonb_build_object(k, oo->k); end if;
          if nn ? k then nd := nd || jsonb_build_object(k, nn->k); end if;
        end if;
      end loop;
      if od = '{}'::jsonb and nd = '{}'::jsonb and op = 'UPDATE' and new.deleted = old.deleted then
        return new;   -- لا تغيير فعلي: لا نسجّل
      end if;
    else
      od := old.data; nd := new.data;
    end if;
  end if;

  insert into public.audit_log (uid, staff_name, role, op, collection, doc_id, branch_id, old_data, new_data)
  values (auth.uid(), (select name from public.staff where user_id = auth.uid()), public.my_role(), op, c,
          case when tg_op = 'DELETE' then old.id else new.id end,
          case when tg_op = 'DELETE' then old.branch_id else new.branch_id end, od, nd);
  return coalesce(new, old);
end $$;
revoke all on function public.audit_docs() from public, anon, authenticated;

drop trigger if exists docs_audit_ins on public.docs;
create trigger docs_audit_ins after insert on public.docs
  for each row when (new.collection in ('invoices','shifts','refunds','users','payrolls','bonuses','advances','penalties','employees','expenses','settings','packages','coupons'))
  execute function public.audit_docs();

drop trigger if exists docs_audit_upd on public.docs;
create trigger docs_audit_upd after update on public.docs
  for each row when (old.collection in ('invoices','shifts','refunds','users','payrolls','bonuses','advances','penalties','employees','expenses','settings','packages','coupons')
                  or new.collection in ('invoices','shifts','refunds','users','payrolls','bonuses','advances','penalties','employees','expenses','settings','packages','coupons'))
  execute function public.audit_docs();

drop trigger if exists docs_audit_del on public.docs;
create trigger docs_audit_del after delete on public.docs
  for each row when (old.collection in ('invoices','shifts','refunds','users','payrolls','bonuses','advances','penalties','employees','expenses','settings','packages','coupons'))
  execute function public.audit_docs();

create or replace function public.purge_audit_log(p_keep_days integer default 365) returns bigint
language plpgsql security definer set search_path = public as $$
declare n bigint;
begin
  if p_keep_days < 30 then raise exception 'keep at least 30 days'; end if;
  delete from public.audit_log where at < now() - make_interval(days => p_keep_days);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.purge_audit_log(integer) from public, anon, authenticated;
