// صلاحيات خاصة بكل مستخدم. node tests/user-perms.test.js <html>
const {JSDOM}=require("jsdom"),fs=require("fs");
const dom=new JSDOM(fs.readFileSync(process.argv[2],"utf8"),{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{};w.open=()=>{}}});
const w=dom.window,d=w.document,$=s=>d.querySelector(s),E=c=>w.eval(c);let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
// 1) كاشير بدون تعديلات: حسب الدور
$("#lu").value="u1";$("#lp").value="1111";w.doLogin();
ok(E("can('discount')")===false&&E("can('entry')")===true,"cashier default: no discount, entry yes");
// 2) صلاحية خاصة تمنح/تمنع، وتتغلّب على إعداد الدور
E("S.users.find(u=>u.id==='u1').perms={discount:true,entry:false}");
ok(E("can('discount')")===true&&E("can('entry')")===false,"user override grants discount and denies entry");
E("S.settings.perms={cashier:{discount:false,entry:true}}");
ok(E("can('discount')")===true&&E("can('entry')")===false,"user override beats role override");
E("S.users.find(u=>u.id==='u1').perms={reset:true,users:true}");
ok(E("can('reset')")===false,"reset can never be granted by override");
E("delete S.users.find(u=>u.id==='u1').perms;delete S.settings.perms");
ok(E("can('discount')")===false,"removing override restores default");
// 3) المدير يحرّر من نافذة المستخدم
E("logout()");
$("#lu").value="u4";$("#lp").value="4444";w.doLogin();
E("go('settings');window._st='users';render();userModal('u1')");
ok(!!$("#upbox")&&d.querySelectorAll(".upm").length>10,"admin sees per-user permission editor");
const sel=[...d.querySelectorAll(".upm")].find(x=>x.dataset.p==="discount");sel.value="1";
const sel2=[...d.querySelectorAll(".upm")].find(x=>x.dataset.p==="expense");sel2.value="0";
w.saveUser("u1");
const u1=E("S.users.find(u=>u.id==='u1').perms");
ok(Object.keys(u1).length===2&&u1.discount===true&&u1.expense===false,"saved overrides: "+JSON.stringify(u1));
ok(E("S.audit.some(a=>a.action==='edit user'&&/perms/.test(a.details))"),"change logged");
// 4) إعادة الحفظ بكل الخانات 'حسب الدور' يمسح الصلاحيات
E("userModal('u1')");d.querySelectorAll(".upm").forEach(e=>e.value="");w.saveUser("u1");
ok(E("S.users.find(u=>u.id==='u1').perms")===undefined,"all role-default clears perms");
// 5) المشرف/الكاشير لا يرى المحرر
E("userModal('u1')");ok(!!$("#upbox"),"admin still sees it");E("closeModal()");
E("S.users.find(u=>u.id==='u3').role");
E("logout()");$("#lu").value="u3";$("#lp").value="3333";w.doLogin();
E("go('settings');window._st='users';render();userModal('u1')");
ok(!$("#upbox"),"ops (not admin) cannot edit per-user permissions");
const before=E("JSON.stringify(S.users.find(u=>u.id==='u1').perms||null)");w.saveUser("u1");
ok(E("JSON.stringify(S.users.find(u=>u.id==='u1').perms||null)")===before,"ops saving user does not touch perms");
process.exit(bad?1:0);
