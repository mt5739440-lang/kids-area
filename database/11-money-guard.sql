-- حارس الأموال: منع حذف الفواتير والورديات والمرتجعات (حذف فعلي أو إخفاء deleted=true) من أي جهاز.
-- مسار الحذف هذا غير موجود في التطبيق، فلا يتأثر التشغيل. مالك القاعدة (SQL Editor) مستثنى للصيانة.
-- يحدّث أيضًا حارس المستخدمين ليستثني SQL Editor. شغّله على التجريبي أولًا. آمن لتكراره.
create or replace function public.guard_money() returns trigger
language plpgsql set search_path = public as $$
declare c text := case when tg_op='DELETE' then old.collection else new.collection end;
begin
  if c not in ('invoices','shifts','refunds') then return coalesce(new, old); end if;
  if current_user in ('postgres','supabase_admin','service_role') or my_role() = 'admin' then return coalesce(new, old); end if;
  if tg_op = 'DELETE' then raise exception 'financial records cannot be deleted'; end if;
  if coalesce(new.deleted,false) and not coalesce(old.deleted,false) then raise exception 'financial records cannot be deleted'; end if;
  return new;
end $$;
revoke all on function public.guard_money() from public, anon, authenticated;
drop trigger if exists docs_guard_money on public.docs;
create trigger docs_guard_money before update or delete on public.docs
  for each row execute function public.guard_money();

create or replace function public.guard_users() returns trigger
language plpgsql set search_path = public as $$
begin
  if coalesce(case when tg_op='DELETE' then old.collection else new.collection end,'') <> 'users'
     or coalesce(current_setting('ka.admin_ok',true),'') = 'on' or my_role() = 'admin'
     or current_user in ('postgres','supabase_admin','service_role') then
    return coalesce(new, old);
  end if;
  raise exception 'users are admin-only (use admin_write)';
end $$;
revoke all on function public.guard_users() from public, anon, authenticated;
