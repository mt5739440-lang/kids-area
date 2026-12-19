-- 16-role-accounts.sql  (المرحلة 5د - الجزء 1)
-- يخفي مستندات مستخدمي الإدارة (admin / ops) وفيها pinHash/pinSalt عن حسابات الكاشير والمشرف.
-- لا يغيّر أي شيء لحساب ops الحالي (كل الأجهزة الحالية تعمل كما هي).
-- يبدأ مفعوله فقط عندما يوجد جهاز مربوط بحساب Supabase دوره cashier أو supervisor.
-- ⚠ لا تشغّل 07-role-guard.sql أبدًا. شغّل هذا الملف بعد 02 و09 و11.
--
-- Rollback:  drop policy if exists docs_users_read on public.docs;

drop policy if exists docs_users_read on public.docs;
create policy docs_users_read on public.docs as restrictive for select to authenticated
  using (
    collection <> 'users'
    or my_role() in ('admin','ops')
    or coalesce(data->>'role','') not in ('admin','ops')
  );
