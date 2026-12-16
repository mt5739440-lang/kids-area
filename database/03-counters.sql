-- عدّاد أرقام (فواتير/إيصالات/ورديات...) على الخادم: يحجز كل جهاز "كتلة" أرقام فلا تتكرر بين الأجهزة
create table if not exists public.counters (
  branch_id text not null,
  key text not null,
  value bigint not null default 0,
  primary key (branch_id, key)
);
alter table public.counters enable row level security;   -- لا سياسات: الوصول عبر الدالة فقط

create or replace function public.reserve_block(p_branch text, p_key text, p_size int, p_min bigint)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_old bigint; v_cur bigint;
begin
  if my_role() is null then raise exception 'not allowed'; end if;
  if p_branch is null or p_key is null or p_size is null then raise exception 'bad args'; end if;
  if my_branch() is not null and my_branch() <> p_branch then raise exception 'wrong branch'; end if;
  if p_size < 1 or p_size > 1000 then raise exception 'bad size'; end if;
  -- سقف للقفز: لا يُقبل p_min أكبر من القيمة الحالية بأكثر من مليون (يمنع مستخدمًا مسجّلًا من إفساد العدّاد)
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
