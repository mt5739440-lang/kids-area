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
-- ops لا يعدّل صفوف admin ولا يمنح دور admin (الأدمن يتجاوز الحراس، فمنح الدور تصعيد صلاحيات)
create policy staff_manage on staff for all
  using (my_role() = 'admin' or (my_role() = 'ops' and role <> 'admin'))
  with check (my_role() = 'admin' or (my_role() = 'ops' and role <> 'admin'));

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
create trigger docs_touch before insert or update on docs for each row execute function touch_updated_at();

insert into branches (id, name) values ('b1','السموحة'), ('b2','جليمنابوليس')
  on conflict do nothing;

-- صلاحيات الجداول لدور authenticated (مطلوبة في المشاريع التي لا تمنحها تلقائيًا)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.branches, public.staff, public.docs to authenticated;
grant execute on function public.my_role(), public.my_branch() to authenticated;
