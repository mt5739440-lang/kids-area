-- 08: حارس في السيرفر: زيارة تم تسجيل خروجها لا يمكن إرجاعها "داخل" بنسخة قديمة من جهاز آخر.
-- المشكلة التي ثبتت بالتجربة: جهاز لم يستلم الخروج بعد حفظ إضافة صنف على نسخته القديمة من الزيارة،
-- فكتب فوق نسخة الخروج، فتحوّلت الزيارة إلى "داخل" وصدرت لها فاتورتان.
-- لا يمسح ولا يعدّل بيانات موجودة. آمن لتكراره. للتراجع: drop trigger docs_guard_visit on public.docs;
create or replace function public.guard_visit_terminal() returns trigger
language plpgsql set search_path = public as $$
begin
  if old.collection = 'visits' and old.data->>'status' = 'out'
     and (new.data->>'status') is distinct from 'out' then
    new.data := old.data;   -- نتجاهل الكتابة القديمة؛ الجهاز المتأخر سيسحب نسخة "out" في المزامنة التالية
    new.deleted := old.deleted;
    new.branch_id := old.branch_id;
  end if;
  return new;
end $$;

drop trigger if exists docs_guard_visit on public.docs;
create trigger docs_guard_visit before update on public.docs
  for each row execute function public.guard_visit_terminal();
