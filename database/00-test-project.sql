-- مشروع تجريبي فقط: يشغّل 01 و03 و04 و06 بالترتيب في لصقة واحدة.
-- (02 يحتاج حسابات Auth أنشأتها يدويًا، و05 يحتاج pg_cron؛ نتخطاهما في التجربة)

-- ======== 01-schema.sql ========
-- SYSTEM KIDS AREA — shared database schema (Supabase / PostgreSQL)
-- Design: mirrors the current app state. Shared collections have branch_id NULL;
-- per-branch collections carry their branch_id. Each row is a JSON document so the
-- existing screens keep working with minimal change.
-- Run in Supabase > SQL Editor (safe to re-run: policies and trigger are dropped and recreated).

create table if not exists branches (
  id text primary key,            -- 'b1', 'b2'
  name text not null,
  created_at timestamptz default now()
);

-- staff profile linked to Supabase Auth (real login, not a PIN in the browser)
create table if not exists staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  role text not null check (role in ('cashier','supervisor','ops','admin')),
  branch_id text references branches(id),   -- NULL = may see all branches (ops/admin)
  active boolean default true
);

-- one table for all documents
--   shared:     guardians, children, subs, packages, coupons, couponUses, balances, walletTx
--   per branch: visits, invoices, shifts, parties, attendance, inventory, products, audit ...
create table if not exists docs (
  collection text not null,
  id text not null,
  branch_id text,   -- NULL for shared collections. No foreign key on purpose: a branch added later from the app (b3...) must sync without editing `branches` by hand; access is enforced by RLS.
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  deleted boolean not null default false,
  primary key (collection, id)
);
create index if not exists docs_branch_idx on docs (branch_id, collection);
create index if not exists docs_updated_idx on docs (updated_at);

-- helper functions
create or replace function my_role() returns text language sql stable security definer set search_path = public as
$$ select role from staff where user_id = auth.uid() and active $$;
create or replace function my_branch() returns text language sql stable security definer set search_path = public as
$$ select branch_id from staff where user_id = auth.uid() and active $$;

alter table branches enable row level security;
alter table staff enable row level security;
alter table docs enable row level security;

-- everyone signed in and active can read branches and their own profile
drop policy if exists branches_read on branches;
create policy branches_read on branches for select using (my_role() is not null);
drop policy if exists staff_self on staff;
create policy staff_self on staff for select using (user_id = auth.uid() or my_role() in ('ops','admin'));
drop policy if exists staff_manage on staff;
create policy staff_manage on staff for all using (my_role() in ('ops','admin')) with check (my_role() in ('ops','admin'));

-- shared docs: any active staff may read/write (guardians, children, packages)
-- branch docs: cashier/supervisor only their own branch; ops/admin any branch
drop policy if exists docs_read on docs;
create policy docs_read on docs for select using (
  my_role() is not null and (branch_id is null or my_branch() is null or branch_id = my_branch())
);
drop policy if exists docs_write on docs;
create policy docs_write on docs for insert with check (
  my_role() is not null and (branch_id is null or my_branch() is null or branch_id = my_branch())
);
drop policy if exists docs_update on docs;
create policy docs_update on docs for update using (
  my_role() is not null and (branch_id is null or my_branch() is null or branch_id = my_branch())
) with check (
  my_role() is not null and (branch_id is null or my_branch() is null or branch_id = my_branch())
);
-- no hard deletes from the app; use deleted=true. Only admin may purge.
drop policy if exists docs_purge on docs;
create policy docs_purge on docs for delete using (my_role() = 'admin');

-- keep updated_at honest on every write (used for offline sync conflict resolution)
create or replace function touch_updated_at() returns trigger language plpgsql set search_path = public as
$$ begin new.updated_at = now(); return new; end $$;
drop trigger if exists docs_touch on docs;
create trigger docs_touch before update on docs for each row execute function touch_updated_at();

insert into branches (id, name) values ('b1','السموحة'), ('b2','جليمنابوليس')
  on conflict do nothing;

-- صلاحيات الجداول لدور authenticated (مطلوبة في المشاريع التي لا تمنحها تلقائيًا)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.branches, public.staff, public.docs to authenticated;
grant execute on function public.my_role(), public.my_branch() to authenticated;


-- ======== 03-counters.sql ========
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


-- ======== 04-indexes.sql ========
-- فهارس للترقيم بمؤشر (cursor) في سحب المزامنة. شغّله في Supabase > SQL Editor (آمن لتكراره).

-- يطابق ترتيب وفلتر الاستعلام: order by updated_at, collection, id
create index if not exists docs_cursor_idx on docs (updated_at, collection, id);

-- اختياري: فهرس على الفئة داخل JSON (للمنتجات فقط). التطبيق لا يستعلم بها على الخادم حاليًا،
-- فأزل علامة التعليق فقط لو ستبحث بها من SQL Editor.
-- create index if not exists docs_category_idx on docs ((data->>'category')) where collection = 'products';


-- ======== 06-hardening.sql ========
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


