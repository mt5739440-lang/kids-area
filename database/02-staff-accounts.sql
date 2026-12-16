-- بعد إنشاء حسابات الأجهزة من Supabase > Authentication > Users (بريد + كلمة مرور، مع Auto Confirm)
-- ⚠ غيّر البريد أدناه (smouha@example.com / glym@example.com / mgmt@example.com) إلى بريد كل حساب أنشأته فعلًا ثم شغّل الملف،
-- وإلا لن يُربط أي حساب بجدول staff. الاستعلام الأخير يعرض الحسابات المربوطة للتأكد.
-- حساب لكل فرع (يرى فرعه فقط) وحساب للإدارة (يرى الفرعين).
insert into staff (user_id, name, role, branch_id)
select id, 'جهاز السموحة', 'supervisor', 'b1' from auth.users where email = 'smouha@example.com'
on conflict (user_id) do update set role=excluded.role, branch_id=excluded.branch_id, active=true;

insert into staff (user_id, name, role, branch_id)
select id, 'جهاز جليمنابوليس', 'supervisor', 'b2' from auth.users where email = 'glym@example.com'
on conflict (user_id) do update set role=excluded.role, branch_id=excluded.branch_id, active=true;

insert into staff (user_id, name, role, branch_id)
select id, 'الإدارة', 'ops', null from auth.users where email = 'mgmt@example.com'
on conflict (user_id) do update set role=excluded.role, branch_id=excluded.branch_id, active=true;

-- تحقق: يجب أن ترى ثلاثة صفوف (فرعان + الإدارة)
select u.email, s.name, s.role, s.branch_id, s.active from staff s join auth.users u on u.id = s.user_id order by s.role, s.branch_id;
