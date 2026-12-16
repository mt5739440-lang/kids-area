-- 12: تقوية أمان المرحلة 1 لقاعدة تعمل بالفعل (جرّبه على المشروع التجريبي أولًا). آمن لتكراره. لا يمسح بيانات.
-- (1) docs_touch يعمل عند الإدخال أيضًا: صف يُنشأ أوفلاين بـ updated_at قديم لا يفوت من مؤشر المزامنة.
-- (2) staff_manage: حساب ops لا يعدّل صفوف admin ولا يمنح دور admin (تصعيد صلاحيات؛ الأدمن يتجاوز كل الحراس).
-- (3) guard_visit_terminal: عند رفض كتابة قديمة لزيارة منتهية نعيد أيضًا deleted وbranch_id.
-- (4) admin_write: فحص نوع p_rows وصفوف users قبل أي كتابة (قبل فحص PIN فلا تستهلك محاولاته).
-- (5) reserve_block: رفض NULL صراحةً في الفرع والمفتاح والحجم.
-- ⚠ لا تشغّل 07-role-guard.sql أبدًا. شغّل هذا الملف بعد 08 و09 و11 (لا يمسّ guard_users).

-- (1)
drop trigger if exists docs_touch on public.docs;
create trigger docs_touch before insert or update on public.docs
  for each row execute function public.touch_updated_at();

-- (2)
drop policy if exists staff_manage on public.staff;
create policy staff_manage on public.staff for all
  using (my_role() = 'admin' or (my_role() = 'ops' and role <> 'admin'))
  with check (my_role() = 'admin' or (my_role() = 'ops' and role <> 'admin'));

-- (3)
create or replace function public.guard_visit_terminal() returns trigger
language plpgsql set search_path = public as $$
begin
  if old.collection = 'visits' and old.data->>'status' = 'out'
     and (new.data->>'status') is distinct from 'out' then
    new.data := old.data;           -- نتجاهل الكتابة القديمة؛ الجهاز المتأخر سيسحب نسخة "out" في المزامنة التالية
    new.deleted := old.deleted;
    new.branch_id := old.branch_id;
  end if;
  return new;
end $$;

-- (4)
create or replace function public.admin_write(p_pin text, p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare f pin_fail%rowtype; ok boolean := false; has_admin boolean; r jsonb; me uuid := auth.uid();
begin
  if my_role() is null then return jsonb_build_object('ok',false,'err','not allowed'); end if;
  if p_rows is null or jsonb_typeof(p_rows) is distinct from 'array' then return jsonb_build_object('ok',false,'err','bad rows'); end if;
  if exists (select 1 from jsonb_array_elements(p_rows) e
             where jsonb_typeof(e) is distinct from 'object'
                or (e->>'collection' = 'users' and (
                      jsonb_typeof(e->'data') is distinct from 'object'
                      or coalesce(e->>'id','') = ''
                      or ((e->>'deleted') is not null and (e->>'deleted') not in ('true','false'))))) then
    return jsonb_build_object('ok',false,'err','bad row');
  end if;
  select * into f from pin_fail where uid = me;
  if f.until_ts is not null and f.until_ts > now() then
    return jsonb_build_object('ok',false,'err','locked','secs',ceil(extract(epoch from f.until_ts-now())));
  end if;
  select exists(select 1 from docs where collection='users' and not deleted and data->>'role' in ('admin','ops') and coalesce((data->>'active')::boolean,true)) into has_admin;
  if not has_admin then ok := true;   -- إنشاء أول مدير
  else
    select exists(select 1 from docs d where d.collection='users' and not d.deleted
      and d.data->>'role' in ('admin','ops') and coalesce((d.data->>'active')::boolean,true)
      and d.data ? 'pinHash' and ka_pin_digest(coalesce(p_pin,''), d.data->>'pinSalt') = d.data->>'pinHash') into ok;
  end if;
  if not ok then
    insert into pin_fail(uid,n) values (me,1)
      on conflict (uid) do update set
        until_ts = case when pin_fail.n+1 >= 5 then now() + interval '60 seconds' else pin_fail.until_ts end,
        n = case when pin_fail.n+1 >= 5 then 0 else pin_fail.n+1 end;
    return jsonb_build_object('ok',false,'err','bad pin');
  end if;
  delete from pin_fail where uid = me;
  perform set_config('ka.admin_ok','on',true);
  for r in select * from jsonb_array_elements(p_rows) loop
    if r->>'collection' <> 'users' then continue; end if;
    insert into docs(collection,id,branch_id,data,deleted)
    values ('users', r->>'id', nullif(r->>'branch_id',''), r->'data', coalesce((r->>'deleted')::boolean,false))
    on conflict (collection,id) do update set data=excluded.data, deleted=excluded.deleted, branch_id=excluded.branch_id;
  end loop;
  return jsonb_build_object('ok',true);
end $$;
revoke all on function public.admin_write(text,jsonb) from public, anon;
grant execute on function public.admin_write(text,jsonb) to authenticated;

-- (5)
create or replace function public.reserve_block(p_branch text, p_key text, p_size int, p_min bigint)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_old bigint; v_cur bigint;
begin
  if my_role() is null then raise exception 'not allowed'; end if;
  if p_branch is null or p_key is null or p_size is null then raise exception 'bad args'; end if;
  if my_branch() is not null and my_branch() <> p_branch then raise exception 'wrong branch'; end if;
  if p_size < 1 or p_size > 1000 then raise exception 'bad size'; end if;
  select value into v_cur from counters where branch_id = p_branch and key = p_key;
  if coalesce(p_min,0) > coalesce(v_cur,0) + 1000000 then raise exception 'bad min'; end if;
  insert into counters (branch_id, key, value) values (p_branch, p_key, greatest(coalesce(p_min,0), 0) + p_size)
  on conflict (branch_id, key) do update
    set value = greatest(counters.value, coalesce(p_min,0)) + p_size
  returning value - p_size into v_old;
  return v_old + 1;   -- أول رقم في الكتلة المحجوزة
end $$;
revoke all on function public.reserve_block(text, text, int, bigint) from public, anon;
grant execute on function public.reserve_block(text, text, int, bigint) to authenticated;
