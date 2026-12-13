// الباقة الافتراضية عند الدخول (لكل فرع). node tests/default-plan.test.js <html>
const {JSDOM}=require("jsdom"),fs=require("fs");
const dom=new JSDOM(fs.readFileSync(process.argv[2],"utf8"),{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{};w.open=()=>{}}});
const w=dom.window,d=w.document,$=s=>d.querySelector(s),E=c=>w.eval(c);let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
$("#lu").value="u4";$("#lp").value="4444";w.doLogin();
const fx=E("S.settings.plans.find(p=>p.type==='fixed').id");
E("go('entry');entryRender&&entryRender()");
ok(E("E.plan")===null,"no default: no plan preselected");
// ضبط من الإعدادات
E("go('settings');window._st='general';render()");
ok(!!$("#sdp")&&$("#sdp").options.length>=2,"settings has default plan select");
$("#sdp").value=fx;w.saveSettings();
ok(E("S.settings.defPlan")===fx,"saved defPlan");
ok(E("S.audit.some(a=>a.action==='settings'&&/defPlan|الافتراضية|Default/.test(a.details))"),"change logged");
E("resetE();go('entry');entryRender&&entryRender()");
ok(E("E.plan")===fx,"entry opens with default plan selected");
ok(!!$("input[name=pl]:checked"),"radio checked in UI");
// تغيير يدوي ممكن
const other=E("S.settings.plans.filter(p=>p.type==='fixed')[1].id");E("E.plan='"+other+"'");ok(E("E.plan")===other,"cashier can change plan");
// تنظيف: لا افتراضي
E("go('settings');window._st='general';render()");$("#sdp").value="";w.saveSettings();
ok(E("S.settings.defPlan")===undefined,"clearing removes defPlan");
// معرّف غير موجود لا يكسر
E("S.settings.defPlan='nope'");ok(E("defPlanId()")===null,"unknown default ignored");
process.exit(bad?1:0);
