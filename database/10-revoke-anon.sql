-- منع تنفيذ الدوال الداخلية من غير تسجيل دخول (نُفّذ على التجريبي والحقيقي). آمن لتكراره.
revoke all on function public.my_role() from public, anon;
revoke all on function public.my_branch() from public, anon;
grant execute on function public.my_role() to authenticated;
grant execute on function public.my_branch() to authenticated;
revoke all on function public.ka_pin_digest(text,text) from public, anon, authenticated;
revoke all on function public.guard_users() from public, anon, authenticated;
revoke all on function public.guard_visit_terminal() from public, anon, authenticated;
