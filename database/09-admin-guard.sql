-- حارس المستخدمين: لا تعديل على مستندات users إلا عبر admin_write مع PIN مدير يتحقق منه السيرفر.
-- شغّله أولًا على المشروع التجريبي. آمن لتكراره. لا يمسح بيانات.
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.pin_fail(uid uuid primary key, n int not null default 0, until_ts timestamptz);
alter table public.pin_fail enable row level security;   -- بلا سياسات: لا وصول مباشر

-- نفس خوارزمية التطبيق: x=sha256("kids|salt|pin") ثم 1500 مرة x=sha256(x||salt)
create or replace function public.ka_pin_digest(p_pin text, p_salt text) returns text
language plpgsql immutable set search_path = public, extensions as $$
declare x text; i int;
begin
  x := encode(digest('kids|'||p_salt||'|'||p_pin,'sha256'),'hex');
  for i in 1..1500 loop x := encode(digest(x||p_salt,'sha256'),'hex'); end loop;
  return x;
end $$;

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

create or replace function public.guard_users() returns trigger
language plpgsql set search_path = public as $$
begin
  if coalesce(case when tg_op='DELETE' then old.collection else new.collection end,'') <> 'users'
     or coalesce(current_setting('ka.admin_ok',true),'') = 'on' or my_role() = 'admin' then
    return coalesce(new, old);
  end if;
  raise exception 'users are admin-only (use admin_write)';
end $$;
drop trigger if exists docs_guard_users on public.docs;
create trigger docs_guard_users before insert or update or delete on public.docs
  for each row execute function public.guard_users();
