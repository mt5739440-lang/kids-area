// فحص دخان في متصفح حقيقي: تحميل الملفات المقسّمة بالترتيب، الدخول، التبويبات، لوحة المفاتيح.
const {test,expect}=require("@playwright/test");
const USERS=[{id:"u4",name:"الإدارة العليا",pin:"4444",role:"admin",active:true,branch:"all"},{id:"u1",name:"كاشير 1",pin:"1111",role:"cashier",active:true,branch:"b1"}];
async function open(page,errs){
 page.on("pageerror",e=>errs.push(String(e)));page.on("console",m=>{if(m.type()==="error")errs.push(m.text())});
 await page.addInitScript(u=>{window.KA_TEST_USERS=u},USERS);
 await page.goto("/index.html");await page.waitForSelector("#lu");
}
async function login(page,id,pin){await page.selectOption("#lu",id);await page.fill("#lp",pin);await page.press("#lp","Enter");await page.waitForSelector("nav button")}
test("كل ملفات src/js تُحمَّل بدون أخطاء وتظهر شاشة الدخول",async({page})=>{
 const errs=[];await open(page,errs);
 const n=await page.evaluate(()=>[].filter.call(document.scripts,s=>/js\/\d\d-/.test(s.src)).length);
 expect(n).toBeGreaterThanOrEqual(10);
 expect(errs).toEqual([]);
});
test("دخول المدير وفتح التقارير وتبويب الولاء",async({page})=>{
 const errs=[];await open(page,errs);await login(page,"u4","4444");
 expect((await page.locator("nav button").allTextContents()).some(t=>/الإعدادات/.test(t))).toBe(true);   // الأدمن يراها: شاهد يثبت أن فحص الكاشير ليس فارغًا
 await page.evaluate(()=>{go("reports");R.tab="loy";render()});
 await expect(page.locator("#view")).toContainText("الولاء");
 expect(errs).toEqual([]);
});
test("Esc يقفل النافذة ويرجع الفوكس، وTab يلف داخلها",async({page})=>{
 const errs=[];await open(page,errs);await login(page,"u4","4444");
 await page.evaluate(()=>{const b=document.createElement("button");b.id="opn";b.textContent="o";document.body.appendChild(b);b.focus();
  modal('<input id="mi"><button class="btn" id="mb" onclick="closeModal()">إلغاء</button>')});
 await expect(page.locator("#mi")).toBeFocused();
 await page.keyboard.press("Tab");await expect(page.locator("#mb")).toBeFocused();
 await page.keyboard.press("Tab");await expect(page.locator("#mi")).toBeFocused();
 await page.keyboard.press("Escape");
 await expect(page.locator("#modal")).toBeHidden();
 await expect(page.locator("#opn")).toBeFocused();
 expect(errs).toEqual([]);
});
test("كاشير: لا يرى الإعدادات، والتبويبات قابلة للوصول بلوحة المفاتيح",async({page})=>{
 const errs=[];await open(page,errs);await login(page,"u1","1111");
 const labels=await page.locator("nav button").allTextContents();
 expect(labels.length).toBeGreaterThan(2);
 expect(labels.some(t=>/الإعدادات/.test(t))).toBe(false);
 await page.locator("nav button").first().focus();await page.keyboard.press("Tab");
 expect(await page.evaluate(()=>document.activeElement.tagName)).toBe("BUTTON");
 expect(errs).toEqual([]);
});
test("المظهر اليدوي: الإجبار على داكن/فاتح يغلب مظهر الجهاز، والاختيار يبقى بعد إعادة التحميل",async({page})=>{
 const errs=[];await open(page,errs);
 const bg=()=>page.evaluate(()=>getComputedStyle(document.body).backgroundColor);
 const DARK="rgb(18, 22, 38)",LIGHT="rgb(238, 241, 246)";
 await page.emulateMedia({colorScheme:"light"});
 expect(await bg()).toBe(LIGHT);                                   // تلقائي + جهاز فاتح
 await page.click(".themebtn");                                    // -> داكن
 expect(await page.evaluate(()=>document.documentElement.dataset.theme)).toBe("dark");
 expect(await bg()).toBe(DARK);                                    // داكن إجباري رغم أن الجهاز فاتح
 await page.reload();await page.waitForSelector("#lu");
 expect(await bg()).toBe(DARK);                                    // الاختيار محفوظ
 await login(page,"u4","4444");
 expect(await page.evaluate(()=>getComputedStyle(document.querySelector("header")).backgroundColor)).toBe("rgb(42, 36, 112)");
 await page.click("header .themebtn");                             // -> فاتح
 await page.emulateMedia({colorScheme:"dark"});
 expect(await bg()).toBe(LIGHT);                                   // فاتح إجباري رغم أن الجهاز داكن
 await page.click("header .themebtn");                             // -> تلقائي
 expect(await page.evaluate(()=>document.documentElement.hasAttribute("data-theme"))).toBe(false);
 expect(await bg()).toBe(DARK);                                    // تلقائي + جهاز داكن
 expect(errs).toEqual([]);
});
