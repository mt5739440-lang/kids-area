-- فهارس للترقيم بمؤشر (cursor) في سحب المزامنة. شغّله في Supabase > SQL Editor (آمن لتكراره).

-- يطابق ترتيب وفلتر الاستعلام: order by updated_at, collection, id
create index if not exists docs_cursor_idx on docs (updated_at, collection, id);

-- اختياري: فهرس على الفئة داخل JSON (للمنتجات فقط). التطبيق لا يستعلم بها على الخادم حاليًا،
-- فأزل علامة التعليق فقط لو ستبحث بها من SQL Editor.
-- create index if not exists docs_category_idx on docs ((data->>'category')) where collection = 'products';
