-- SYSTEM KIDS AREA — الخطوة 5أ: تجميد الحقول المالية للفواتير والورديات
-- شغّله على المشروع التجريبي أولًا، ثم الإنتاج. آمن للتكرار. لا يمسح بيانات.
-- المبدأ: لغير المدير، أي تحديث على فاتورة أو وردية يمرّ بدالة "تنقية" تعيد الحقول المالية الثابتة
-- لقيمها القديمة وتدمج الدفعات (إضافة فقط) وتسمح لـ ret بالزيادة فقط. لا تُرفع أخطاء، فلا تتعطل طوابير المزامنة
-- في الأجهزة المتأخرة (نفس أسلوب guard_visit_terminal). المدير ومالك القاعدة مستثنون.
-- الفواتير: ثابت  id,no,cashier,createdAt,shift,gid,sub,disc,total,creditAmt,visitIds,coupon وأسطر (type,name,pid,qty,price,total,ded,ovBy)
--           مسموح payments (إضافة فقط)، ret (زيادة فقط)، void (يُضبط مرة ولا يُلغى)، loyEarn وغيرها.
-- الورديات: بعد status='closed' لا يتغيّر شيء عدا note. الإغلاق نفسه (open -> closed) مسموح.
-- التراجع:  drop trigger if exists docs_guard_fin on public.docs; drop function if exists public.guard_fin_fields();

create or replace function public.guard_fin_fields() returns trigger
language plpgsql set search_path = public as $$
declare
  k text; d jsonb; ol jsonb; nl jsonb; lines jsonb := '[]'::jsonb; ln jsonb; pay jsonb; p jsonb; i int; r1 numeric; r2 numeric;
begin
  if old.collection not in ('invoices','shifts') or new.collection is distinct from old.collection then
    return new;
  end if;
  if current_user in ('postgres','supabase_admin','service_role') or my_role() = 'admin' then
    return new;
  end if;
  if jsonb_typeof(old.data) is distinct from 'object' or jsonb_typeof(new.data) is distinct from 'object' then
    new.data := old.data;
    return new;
  end if;

  if old.collection = 'shifts' then
    if old.data->>'status' = 'closed' then
      d := old.data;
      if new.data ? 'note' then d := jsonb_set(d, '{note}', new.data->'note', true); end if;
      new.data := d;
    end if;
    return new;
  end if;

  -- invoices
  d := new.data;
  foreach k in array array['id','no','cashier','createdAt','shift','gid','sub','disc','total','creditAmt','visitIds','coupon'] loop
    if old.data ? k then d := jsonb_set(d, array[k], old.data->k, true);
    else d := d - k;
    end if;
  end loop;

  ol := old.data->'lines'; nl := new.data->'lines';
  if jsonb_typeof(ol) = 'array' then
    for i in 0 .. jsonb_array_length(ol) - 1 loop
      ln := ol->i;
      if jsonb_typeof(ln) = 'object' and (ln ? 'ret' or (jsonb_typeof(nl) = 'array' and jsonb_typeof(nl->i) = 'object' and (nl->i) ? 'ret')) then
        r1 := coalesce(case when jsonb_typeof(ln->'ret') = 'number' then (ln->>'ret')::numeric end, 0);
        r2 := coalesce(case when jsonb_typeof(nl) = 'array' and jsonb_typeof(nl->i) = 'object' and jsonb_typeof(nl->i->'ret') = 'number' then (nl->i->>'ret')::numeric end, 0);
        ln := jsonb_set(ln, '{ret}', to_jsonb(greatest(r1, r2)), true);
      end if;
      lines := lines || jsonb_build_array(ln);
    end loop;
    d := jsonb_set(d, '{lines}', lines, true);
  end if;

  pay := case when jsonb_typeof(old.data->'payments') = 'array' then old.data->'payments' else '[]'::jsonb end;
  if jsonb_typeof(new.data->'payments') = 'array' then
    for p in select e from jsonb_array_elements(new.data->'payments') e loop
      if not (pay @> jsonb_build_array(p)) then pay := pay || jsonb_build_array(p); end if;
    end loop;
  end if;
  d := jsonb_set(d, '{payments}', pay, true);

  if jsonb_typeof(old.data->'void') = 'object' then
    d := jsonb_set(d, '{void}', old.data->'void', true);
  end if;

  new.data := d;
  return new;
end $$;
revoke all on function public.guard_fin_fields() from public, anon, authenticated;

drop trigger if exists docs_guard_fin on public.docs;
create trigger docs_guard_fin before update on public.docs
  for each row execute function public.guard_fin_fields();
