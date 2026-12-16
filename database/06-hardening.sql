-- تقوية أمان لقاعدة بيانات تعمل بالفعل (شغّله مرة واحدة في Supabase > SQL Editor، آمن لتكراره).
-- لا يمسح ولا يعدّل أي بيانات؛ يغيّر تعريف دوال وقيدًا واحدًا فقط.

-- 1) تثبيت search_path للدوال (تحذير Security Advisor)
alter function public.my_role() set search_path = public;
alter function public.my_branch() set search_path = public;
alter function public.touch_updated_at() set search_path = public;

-- 2) السماح بإضافة فرع ثالث من التطبيق: إزالة المفتاح الأجنبي docs.branch_id -> branches(id)
--    (الحماية تبقى بسياسات RLS؛ بدونه تفشل مزامنة مستندات أي فرع جديد b3)
alter table public.docs drop constraint if exists docs_branch_id_fkey;

-- 3) سقف لقفزة العدّاد في reserve_block (انظر 03-counters.sql)
create or replace function public.reserve_block(p_branch text, p_key text, p_size int, p_min bigint)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_old bigint; v_cur bigint;
begin
  if my_role() is null then raise exception 'not allowed'; end if;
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
