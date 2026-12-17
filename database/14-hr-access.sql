-- SYSTEM KIDS AREA — الخطوة 5ب: صلاحيات قراءة وكتابة مجموعات الموارد البشرية المالية حسب دور الموظف
-- شغّله على المشروع التجريبي أولًا، ثم الإنتاج. آمن للتكرار. لا يمسح بيانات.
--
-- القراءة (سياسة RESTRICTIVE تُضاف فوق docs_read الحالية):
--   payrolls, bonuses, evals           : admin, ops فقط
--   employees (فيه wage), advances, penalties : admin, ops, supervisor  (الكاشير لا يراها)
-- الكتابة (trigger يتجاهل الصف بصمت ولا يرفع خطأ، فلا تتعطل طوابير المزامنة في جهاز قديم):
--   payrolls, bonuses, evals, employees : admin, ops
--   advances, penalties                 : admin, ops, supervisor
-- المجموعات الأخرى (visits, invoices, products, ...) لا تتأثر. الإعدادات خارج الحماية عمدًا.
-- مالك القاعدة (SQL Editor) وservice_role مستثنون.
-- ملاحظة: منح مشرف صلاحية "hr" من إعدادات المستخدم لا يكفي للسيرفر؛ يلزم دور ops.
-- التراجع:
--   drop policy if exists docs_hr_read on public.docs;
--   drop trigger if exists docs_guard_hr on public.docs; drop function if exists public.guard_hr_write();

drop policy if exists docs_hr_read on public.docs;
create policy docs_hr_read on public.docs as restrictive for select to authenticated
using (
  case
    when collection in ('payrolls','bonuses','evals') then my_role() in ('admin','ops')
    when collection in ('employees','advances','penalties') then my_role() in ('admin','ops','supervisor')
    else true
  end
);

create or replace function public.hr_may_write(p_collection text, p_role text) returns boolean
language sql immutable set search_path = public as $$
  select case
    when p_collection in ('payrolls','bonuses','evals','employees') then p_role in ('admin','ops')
    when p_collection in ('advances','penalties') then p_role in ('admin','ops','supervisor')
    else true
  end
$$;
-- دالة نقية بلا وصول للبيانات؛ تُترك قابلة للاستدعاء لأن الـ trigger يعمل بصلاحيات المستخدم.

create or replace function public.guard_hr_write() returns trigger
language plpgsql set search_path = public as $$
declare r text; c_old text; c_new text;
begin
  if current_user in ('postgres','supabase_admin','service_role') then return coalesce(new, old); end if;
  c_old := case when tg_op <> 'INSERT' then old.collection end;
  c_new := case when tg_op <> 'DELETE' then new.collection end;
  r := my_role();
  if (c_old is null or public.hr_may_write(c_old, r)) and (c_new is null or public.hr_may_write(c_new, r)) then
    return coalesce(new, old);
  end if;
  return null;   -- تجاهل صامت
end $$;
revoke all on function public.guard_hr_write() from public, anon, authenticated;

drop trigger if exists docs_guard_hr on public.docs;
create trigger docs_guard_hr before insert or update or delete on public.docs
  for each row execute function public.guard_hr_write();
