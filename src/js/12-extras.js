"use strict";
/* ============ تنبيهات عابرة: مدة ظهور اللافتات والرسائل من الإعدادات ============ */
let ALK={};
function alertSec(){const v=S&&S.settings&&S.settings.alertSec;return v==null||isNaN(+v)?20:+v}
function toastSec(){const v=S&&S.settings&&S.settings.toastSec;return v==null||isNaN(+v)?3:+v}
/* اللافتة تظهر المدة المحددة ثم تختفي؛ تظهر من جديد عند فتح الشاشة أو عند تغيّر نصها (مثل زيادة العدد). 0 = ثابتة */
/* جداول الموبايل: نضيف اسم العمود لكل خلية فيعرضها CSS كبطاقة (بدون تمرير أفقي) */
function tblLabels(){
 document.querySelectorAll("#view table").forEach(tb=>{
  const hs=[...tb.querySelectorAll("thead th")].map(h=>h.textContent.trim());if(!hs.length)return;
  tb.classList.add("rt");
  tb.querySelectorAll("tbody tr").forEach(tr=>{if(tr.dataset.l)return;const f=tr.children[0],tot=f&&[t("payTotal"),t("total")].includes(f.textContent.trim());
   [...tr.children].forEach((td,i)=>{if(td.tagName==="TD"&&td.colSpan===1)td.setAttribute("data-l",tot&&i===0?"":(hs[i]||""))});if(tot)tr.classList.add("rtot");tr.dataset.l="1"});
 });
}
let _tl=0;try{new MutationObserver(()=>{if(_tl)return;_tl=requestAnimationFrame(()=>{_tl=0;tblLabels()})}).observe(document.body,{childList:true,subtree:true})}catch(e){}
function alertClose(btn){const el=btn.parentNode,k=alertKey(el);(ALK[k]||(ALK[k]={t:Date.now()})).x=true;el.style.display="none"}
const alertKey=el=>el.textContent.replace(/✕/g,"").replace(/\s+/g," ").trim();
function alertApply(){
 const sec=alertSec(),now=Date.now();
 document.querySelectorAll(".alertbox").forEach(el=>{
  if(!el.querySelector(":scope>.xbtn")){const b=document.createElement("button");b.type="button";b.className="xbtn";b.setAttribute("aria-label","close");b.textContent="✕";b.onclick=function(){alertClose(b)};el.appendChild(b)}
  const k=alertKey(el),r=ALK[k]||(ALK[k]={t:now});
  if(r.x){el.style.display="none";return}
  if(sec<=0){el.style.display="";return}
  el.style.display=sec*1000-(now-r.t)<=0?"none":"";
 });
}
try{new MutationObserver(alertApply).observe(document.body,{childList:true,subtree:true})}catch(e){}
setInterval(alertApply,250);
/* ============ إشعارات سطح المكتب (ka-v82) ============
   إشعار نظام (مثل إشعارات ويندوز) باسم الطفل عند اقتراب نهاية وقته وعند انتهائه.
   لكل جهاز: يُفعَّل بزر في شاشة "الأطفال الموجودين"، ويحتاج إذن المتصفح، والتطبيق مفتوح (حتى لو مصغَّر). */
const NF={key:"ls_notify",sent:{}};
function nfSupported(){return typeof Notification!=="undefined"}
function nfOn(){try{return nfSupported()&&Notification.permission==="granted"&&KV.get(NF.key)==="1"}catch(e){return false}}
function nfState(){if(!nfSupported())return "na";if(Notification.permission==="denied")return "denied";return nfOn()?"on":"off"}
function nfShow(title,body,tag){
 const o={body:body,tag:tag,icon:"icon-192.png",badge:"icon-192.png",lang:lang,dir:lang==="ar"?"rtl":"ltr",requireInteraction:false};
 try{if(navigator.serviceWorker&&navigator.serviceWorker.getRegistration){navigator.serviceWorker.getRegistration().then(r=>{if(r&&r.showNotification)r.showNotification(title,o);else new Notification(title,o)}).catch(()=>{try{new Notification(title,o)}catch(e){}});return}}catch(e){}
 try{new Notification(title,o)}catch(e){}
}
function nfToggle(){
 if(!nfSupported()){toast(t("nfNA"));return}
 if(nfOn()){KV.set(NF.key,"0");toast(t("nfOffDone"));render();return}
 const done=p=>{if(p==="granted"){KV.set(NF.key,"1");nfShow(t("nfTestT"),t("nfTestB"),"nf-test");toast(t("nfOnDone"))}else toast(t("nfDenied"));render()};
 try{const r=Notification.requestPermission(done);if(r&&r.then)r.then(done)}catch(e){toast(t("nfNA"))}
}
function nfBtn(){const st=nfState();if(st==="na")return "";
 return '<button class="btn sm '+(st==="on"?"ok":"")+'" id="nfbtn" onclick="nfToggle()" title="'+esc(t("nfHelp"))+'">🔔 '+t(st==="on"?"nfOn":st==="denied"?"nfBlocked":"nfEnable")+"</button>"}
function nfCheck(){
 if(!me||!nfOn()||!S||!S.visits)return;
 const now=Date.now(),live={};
 S.visits.forEach(v=>{
  if(v.status!=="in"||v.planType==="open"||v.pausedAt)return;
  const st=info(v,now).state;if(st!=="soon"&&st!=="over")return;
  const id=v.id+":"+st;live[id]=1;if(NF.sent[id])return;NF.sent[id]=now;
  const nm=C(v.childId).name,i=info(v,now);
  if(st==="over")nfShow("⏰ "+nm,t("nfOver"),id);
  else nfShow("⏳ "+nm,t("nfSoon").replace("{m}",String(Math.max(1,Math.ceil(i.left/60)))),id);
 });
 Object.keys(NF.sent).forEach(k=>{if(!live[k]&&now-NF.sent[k]>60000)delete NF.sent[k]});
}
setInterval(nfCheck,5000);
Object.assign(D,{nfEnable:["تفعيل إشعارات الجهاز","Enable device notifications"],nfOn:["الإشعارات مفعّلة","Notifications on"],nfBlocked:["الإشعارات محظورة","Notifications blocked"],nfHelp:["إشعار على الجهاز باسم الطفل عند قرب انتهاء وقته وعند انتهائه","Device notification with the child's name when time is almost up and when it ends"],nfNA:["هذا المتصفح لا يدعم الإشعارات","This browser does not support notifications"],nfOnDone:["تم تفعيل إشعارات هذا الجهاز","Notifications enabled on this device"],nfOffDone:["تم إيقاف إشعارات هذا الجهاز","Notifications turned off on this device"],nfDenied:["الإذن مرفوض: فعّله من إعدادات الموقع في المتصفح (أيقونة القفل بجوار الرابط)","Permission denied: allow it in the browser's site settings (lock icon next to the address)"],nfTestT:["🔔 الإشعارات تعمل","🔔 Notifications work"],nfTestB:["ستصلك رسالة باسم الطفل عند قرب انتهاء وقته وعند انتهائه","You will get a message with the child's name when time is almost up and when it ends"],nfSoon:["باقي {m} دقيقة على انتهاء وقته","{m} min left"],nfOver:["انتهى وقت الطفل","Time is up"]});
function alertsCard(){
 if(!can("settings"))return "";
 return '<div class="card" id="alcard"><h3>'+t("alTitle")+'</h3><div class="muted">'+t("alNote")+'</div><div class="grid2"><label style="grid-column:1/-1">'+t("alIdle")+'<input id="al_i" type="number" min="0" max="480" value="'+Math.round(idleLimit()/60000)+'"></label><label>'+t("alBanner")+'<input id="al_b" type="number" min="0" max="600" value="'+alertSec()+'"></label><label>'+t("alToast")+'<input id="al_t" type="number" min="1" max="30" value="'+toastSec()+'"></label></div><div class="row"><button class="btn pri" onclick="saveAlertPrefs()">'+t("save")+"</button></div></div>";
}
function saveAlertPrefs(){
 if(!can("settings"))return;
 const b=parseFloat(norm($("#al_b").value)),k=parseFloat(norm($("#al_t").value));
 const im=parseFloat(norm($("#al_i").value));
 if(!(b>=0&&b<=600)||!(k>=1&&k<=30)||!(im>=0&&im<=480)){toast(t("alBad"));return}
 S.settings.alertSec=Math.round(b);S.settings.toastSec=Math.round(k);S.settings.idleMin=Math.round(im);log("settings","alert durations, idle "+Math.round(im)+" min");save();ALK={};toast(t("saved"));alertApply();
}
{const _al3=views.settingsBody;views.settingsBody=function(){_al3();(window._hT||$("#view")).insertAdjacentHTML("beforeend",alertsCard())}}
{const _bk3=views.backupBody;views.backupBody=function(){_bk3();if(can("settings"))(window._hT||$("#view")).insertAdjacentHTML("beforeend",imCard())}}


/* ============ أجهزة الدخول: من فتح من أي جهاز ============ */
function devInfo(){
 let o=null;try{o=JSON.parse(localStorage.getItem("ls_dev")||"null")}catch(e){}
 if(!o||!o.id){
  const ua=(typeof navigator!=="undefined"&&navigator.userAgent)||"";
  const os=/Android/i.test(ua)?"Android":/iPhone|iPad|iOS/i.test(ua)?"iOS":/Windows/i.test(ua)?"Windows":/Mac/i.test(ua)?"Mac":/Linux/i.test(ua)?"Linux":"Device";
  const br=/Edg\//.test(ua)?"Edge":/SamsungBrowser/.test(ua)?"Samsung":/Chrome\//.test(ua)?"Chrome":/Firefox\//.test(ua)?"Firefox":/Safari\//.test(ua)?"Safari":"Browser";
  o={id:rnd(4).toUpperCase(),name:os+" · "+br};
  try{localStorage.setItem("ls_dev",JSON.stringify(o))}catch(e){}
 }
 return o;
}
function devLabel(){try{const d=devInfo();return d.name+" #"+d.id}catch(e){return ""}}
function devSave(){
 if(!can("settings"))return;const n=($("#dvn").value||"").trim().slice(0,40);if(!n){toast(t("needName"));return}
 const d=devInfo();d.name=n;try{localStorage.setItem("ls_dev",JSON.stringify(d))}catch(e){}
 log("device renamed",devLabel());save();toast(t("saved"));render();
}
function devCard(){
 if(!can("settings"))return "";
 return '<div class="card"><h3>'+t("devTitle")+'</h3><div class="muted">'+t("devNote")+'</div><label>'+t("devName")+'<input id="dvn" value="'+esc(devInfo().name)+'" maxlength="40"></label><div class="muted">#'+esc(devInfo().id)+'</div><div class="row"><button class="btn pri" onclick="devSave()">'+t("save")+"</button></div></div>";
}
function devAudit(){
 const m={};
 S.audit.forEach(a=>{if(!a.dev)return;const d=m[a.dev]||(m[a.dev]={dev:a.dev,last:0,user:"",logins:0,users:{}});
  if(a.ts>=d.last){d.last=a.ts;d.user=a.user}d.users[a.user]=1;if(a.action==="login")d.logins++});
 const rows=Object.values(m).sort((x,y)=>y.last-x.last);
 return '<div class="card"><h3>'+t("devList")+'</h3><div class="muted">'+t("devListNote")+"</div>"+(rows.length?"<table><thead><tr><th>"+t("device")+"</th><th>"+t("devLastUser")+"</th><th>"+t("devLastSeen")+"</th><th>"+t("devLogins")+"</th><th>"+t("devUsers")+"</th></tr></thead><tbody>"+
  rows.map(d=>"<tr><td>"+esc(d.dev)+"</td><td>"+esc(d.user)+"</td><td>"+fDate(d.last)+" "+fTime(d.last)+"</td><td>"+d.logins+"</td><td>"+esc(Object.keys(d.users).join("، "))+"</td></tr>").join("")+"</tbody></table>":'<div class="muted">'+t("none")+"</div>")+"</div>";
}

/* ============ وضع بدون إنترنت: إظهار ما لم يُزامَن ============ */
try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}
const SY_LBL={invoices:["فواتير","Invoices"],visits:["زيارات","Visits"],guardians:["أولياء أمور","Guardians"],children:["أطفال","Children"],shifts:["ورديات","Shifts"],expenses:["مصروفات","Expenses"],products:["منتجات","Products"],audit:["سجل التدقيق","Audit log"],bookings:["حجوزات","Bookings"],subs:["اشتراكات","Subscriptions"],balances:["أرصدة","Balances"],walletTx:["حركات المحفظة","Wallet"],users:["مستخدمون","Users"],attendance:["حضور","Attendance"],coupons:["كوبونات","Coupons"],couponUses:["استخدام كوبونات","Coupon uses"],packages:["باقات","Packages"],parties:["حفلات","Parties"],inventory:["مخزون","Inventory"],_meta:["إعدادات","Settings"]};
const syLbl=c=>SY_LBL[c]?SY_LBL[c][lang==="ar"?0:1]:c;
function syPendInfo(){
 const ks=Object.keys(SYQQ),by={};let old=0;
 ks.forEach(k=>{const q=SYQQ[k];by[q.collection]=(by[q.collection]||0)+1;if(q.ts&&(!old||q.ts<old))old=q.ts});
 return {n:ks.length,by:by,oldest:old};
}
function agoTxt(ts){
 const m=Math.max(0,Math.round((Date.now()-ts)/60000));
 if(m<1)return t("agoNow");if(m<60)return m+" "+t("agoMin");const h=Math.round(m/60);if(h<48)return h+" "+t("agoHour");return Math.round(h/24)+" "+t("agoDay");
}
function syBannerApply(){
 const old=document.getElementById("sybanner"),v=document.getElementById("view");
 if(!me||!v||!SY.on){if(old)old.remove();return}
 const p=syPendInfo(),stale=p.n>0&&p.oldest&&Date.now()-p.oldest>120000;
 const offline=SYSTAT==="off"||(typeof navigator!=="undefined"&&navigator.onLine===false),auth=SYSTAT==="auth";
 if(!offline&&!auth&&!stale){if(old)old.remove();return}
 const msg=auth?t("syBanAuth"):offline?(p.n?t("syBanOffN").replace("#",p.n):t("syBanOff")):t("syBanStale").replace("#",p.n);
 const html='<div id="sybanner" class="sybanner"><span>⚠ '+esc(msg)+(SY.last?" · "+t("syLast")+": "+agoTxt(SY.last):"")+'</span><span><button class="btn sm" onclick="syPendModal()">'+t("syDetails")+'</button> <button class="btn sm" onclick="syRun()">'+t("syRetry")+"</button></span></div>";
 if(old)old.outerHTML=html;else v.insertAdjacentHTML("afterbegin",html);
}
function syPendModal(){
 const p=syPendInfo();
 modal("<h3>"+t("syPendTitle")+'</h3><div class="muted">'+t("syPendNote")+"</div><hr>"+
  (p.n?Object.keys(p.by).sort((a,b)=>p.by[b]-p.by[a]).map(c=>'<div class="line"><span>'+esc(syLbl(c))+"</span><b>"+p.by[c]+"</b></div>").join("")+'<div class="line"><span>'+t("total")+"</span><b>"+p.n+"</b></div>"+(p.oldest?'<div class="muted">'+t("syOldest")+": "+agoTxt(p.oldest)+"</div>":""):'<div class="muted">'+t("syPendNone")+"</div>")+
  '<div class="muted">'+t("syLast")+": "+(SY.last?fDate(SY.last)+" "+fTime(SY.last):t("syNever"))+(SY.err?" · "+esc(SY.err):"")+'</div><div class="row"><button class="btn pri" onclick="syRun();closeModal()">'+t("syRetry")+'</button><button class="btn" onclick="closeModal()">'+t("close")+"</button></div>");
}
{const _spaint=syPaint;syPaint=function(){_spaint();try{syBannerApply();syBkFetch()}catch(e){}}}
window.addEventListener("offline",()=>{if(SY.on){SYSTAT="off";try{syPaint()}catch(e){}}});
window.addEventListener("online",()=>{setTimeout(()=>{try{syBannerApply()}catch(e){}},3000)});

/* ============ نسخة Supabase الأسبوعية: عرض حالتها للمدير ============ */
let SRVBK=null,srvBkAt=0;
function syBkTxt(){
 if(!SRVBK)return t("sbkUnknown");
 if(SRVBK.missing)return "⚠ "+t("sbkMissing");
 if(!SRVBK.at)return "⚠ "+t("sbkNone");
 const days=(Date.now()-new Date(SRVBK.at).getTime())/86400000;
 return (days>9?"⚠ ":"✓ ")+t("sbkLast")+": "+fDate(new Date(SRVBK.at).getTime())+" "+fTime(new Date(SRVBK.at).getTime())+" · "+t("sbkCount")+": "+SRVBK.total;
}
async function syBkFetch(){
 if(!SY.on||!SY.tok||!me||!can("settings")||Date.now()-srvBkAt<600000)return;srvBkAt=Date.now();
 try{
  const r=await syReq("POST","/rest/v1/rpc/backup_status",{});
  if(r.status===404||(r.json&&r.json.code==="PGRST202"))SRVBK={missing:true};
  else if(r.ok){const x=Array.isArray(r.json)?r.json[0]:r.json;SRVBK=x?{at:x.taken_at,total:x.total}:{at:null,total:0}}
  const e=document.getElementById("sybk");if(e)e.textContent=syBkTxt();
 }catch(e){}
}

/* ============ تقرير اليوم للإدارة (واتساب) ============ */
function drFigures(day,all){
 const brs=all&&can("branches")?DB.branches:[{id:CUR,name:branchName(CUR)}];
 return brs.map(br=>withBranch(br.id,()=>{
  const R_=repData(day,day),e=r2((S.expenses||[]).filter(x=>!x.void&&dayKey(x.at)===day).reduce((s,x)=>s+x.amount,0));
  return {name:br.name,T:R_.tot,exp:e};
 }));
}
function drText(day,all){
 const f=drFigures(day,all);
 const blk=p=>(f.length>1?"\n▪ "+p.name:"")+"\n• "+t("rpNet")+": "+money(p.T.net)+" ("+p.T.inv+" "+t("rpInv")+")\n• "+t("rpCash")+" "+money(p.T.cash)+" | "+t("rpCard")+" "+money(p.T.card)+" | "+t("rpWallet")+" "+money(p.T.wallet)+" | "+t("rpCredit")+" "+money(p.T.credit)+"\n• "+t("rpDisc")+" "+money(p.T.disc)+" | "+t("rpRef")+" "+money(p.T.refunds)+"\n• "+t("rpExpTot")+" "+money(p.exp)+" → "+t("rpNetAfter")+" "+money(r2(p.T.net-p.exp))+"\n• "+t("rpVisitsN")+": "+p.T.visits;
 let h="📊 "+t("drTitle")+" "+day+" – "+S.settings.venue+f.map(blk).join("\n");
 if(f.length>1){const sm=g=>r2(f.reduce((a,p)=>a+g(p),0));h+="\n\n▪ "+t("rpTotal")+"\n• "+t("rpNet")+": "+money(sm(p=>p.T.net))+"\n• "+t("rpExpTot")+" "+money(sm(p=>p.exp))+" → "+t("rpNetAfter")+" "+money(sm(p=>p.T.net-p.exp))}
 return h;
}
function drSend(day){
 if(!can("reports"))return;
 const ph=S.settings.mgmtPhone;if(!waNum(ph)){toast(t("drNoPhone"));return}
 waOpen(ph,drText(day,true));S.settings.drSent=day;log("daily report sent",day);save();render();
}
function drCopy(day){
 const tx=drText(day,true);
 try{navigator.clipboard.writeText(tx).then(()=>toast(t("copied")),()=>{prompt("",tx)})}catch(e){prompt("",tx)}
}
function drDay(){
 if(!me||!can("reports")||!waNum(S.settings.mgmtPhone))return null;
 const now=new Date(),td=dayKey(Date.now()),yd=dayKey(Date.now()-86400000),hr=+(S.settings.drHour==null?22:S.settings.drHour);
 const hour=+now.toLocaleTimeString("en-GB",{timeZone:TZ,hour:"2-digit",hour12:false}).slice(0,2);
 const has=d=>S.invoices.some(i=>dayKey(i.createdAt)===d&&!i.void);
 if(hour>=hr&&has(td)&&S.settings.drSent!==td)return td;
 if(has(yd)&&S.settings.drSent!==yd&&S.settings.drSent!==td&&hour<hr)return yd;
 return null;
}
function drBannerApply(){
 const old=document.getElementById("drbanner"),v=document.getElementById("view"),d=drDay();
 if(!v||!d||window._drNo===d||!(view==="present"||view==="shift")){if(old)old.remove();return}
 const html='<div id="drbanner" class="sybanner dr"><span>📊 '+esc(t("drReady").replace("#",d))+'</span><span><button class="btn sm pri" onclick="drSend(\''+d+'\')">'+t("drSend")+'</button> <button class="btn sm" onclick="window._drNo=\''+d+'\';drBannerApply()">'+t("drLater")+"</button></span></div>";
 if(old)old.outerHTML=html;else v.insertAdjacentHTML("afterbegin",html);
}
function drCard(){
 if(!can("settings"))return "";
 const td=dayKey(Date.now());
 return '<div class="card"><h3>'+t("drTitle2")+'</h3><div class="muted">'+t("drNote")+'</div><div class="grid2"><label>'+t("drPhone")+'<input id="dr_p" dir="ltr" inputmode="tel" value="'+esc(S.settings.mgmtPhone||"")+'" placeholder="01XXXXXXXXX"></label><label>'+t("drHour")+'<input id="dr_h" type="number" min="0" max="23" value="'+(S.settings.drHour==null?22:S.settings.drHour)+'"></label></div><div class="row"><button class="btn pri" onclick="drSave()">'+t("save")+'</button><button class="btn" onclick="drSend(\''+td+'\')">'+t("drSendNow")+'</button><button class="btn" onclick="drCopy(\''+td+'\')">'+t("drCopy")+"</button></div></div>";
}
function drSave(){
 if(!can("settings"))return;
 const p=($("#dr_p").value||"").trim(),h=parseInt(norm($("#dr_h").value),10);
 if(p&&!waNum(p)){toast(t("waNoPhone"));return}
 if(!(h>=0&&h<=23)){toast(t("alBad"));return}
 S.settings.mgmtPhone=p;S.settings.drHour=h;log("settings","daily report");save();toast(t("saved"));render();
}
{const _dc3=views.settingsBody;views.settingsBody=function(){_dc3();(window._hT||$("#view")).insertAdjacentHTML("beforeend",drCard()+devCard())}}

/* ============ Print settings ============ */
function prnFoot(){return S.settings.prnFoot?esc(S.settings.prnFoot).replace(/\n/g,"<br>"):t("rcptFoot")}
function prnCard(){
 if(!can("settings"))return "";const c=prnCfg(),sel=(id,v,opts)=>'<select id="'+id+'">'+opts.map(o=>'<option value="'+o[0]+'" '+(String(o[0])===String(v)?"selected":"")+">"+o[1]+"</option>").join("")+"</select>";
 return '<div class="card" id="prncard"><h3>🖨 '+t("prnTitle")+'</h3><div class="muted">'+t("prnDev")+'</div><div class="fgrid">'+
  '<label>'+t("prnPaper")+sel("pr_w",c.w,[[80,"80 mm"],[58,"58 mm"]])+'</label>'+
  '<label>'+t("prnFont")+'<input id="pr_fs" type="number" min="9" max="18" step="1" value="'+c.fs+'"></label>'+
  '<label>'+t("prnMargin")+'<input id="pr_m" type="number" min="0" max="10" step="1" value="'+c.m+'"></label>'+
  '<label>'+t("prnCopies")+sel("pr_cp",c.cp,[[1,"1"],[2,"2"],[3,"3"]])+'</label>'+
  '<label>'+t("prnA4")+sel("pr_a4",c.a4,[["A4","A4"],["A5","A5"]])+'</label>'+
  '<label>'+t("prnA4m")+'<input id="pr_a4m" type="number" min="5" max="25" step="1" value="'+c.a4m+'"></label>'+
  '<label>'+t("prnA4f")+'<input id="pr_a4f" type="number" min="11" max="18" step="1" value="'+c.a4f+'"></label></div>'+
  '<div class="muted" style="margin-top:8px">'+t("prnShared")+'</div>'+
  '<label>'+t("prnHead")+'<textarea id="pr_h" rows="2" maxlength="160">'+esc(S.settings.prnHead||"")+'</textarea></label>'+
  '<label>'+t("prnFootL")+'<textarea id="pr_f" rows="2" maxlength="160">'+esc(S.settings.prnFoot||"")+'</textarea></label>'+
  '<div class="row"><button class="btn pri" onclick="prnSave()">'+t("save")+'</button><button class="btn" onclick="prnTest()">'+t("prnTest")+"</button></div></div>"}
function prnSave(){
 if(!can("settings"))return;const g=id=>$("#"+id).value;
 const cfg={w:+g("pr_w"),fs:g("pr_fs"),m:g("pr_m"),cp:g("pr_cp"),a4:g("pr_a4"),a4m:g("pr_a4m"),a4f:g("pr_a4f")};
 try{localStorage.setItem("ls_print",JSON.stringify(cfg))}catch(e){}
 const ptx=(S.settings.prnHead||"")!==g("pr_h").trim()||(S.settings.prnFoot||"")!==g("pr_f").trim();S.settings.prnHead=g("pr_h").trim();S.settings.prnFoot=g("pr_f").trim();
 log("print settings",cfg.w+"mm font "+cfg.fs+" copies "+cfg.cp+(ptx?" | header/footer text changed":""));save();toast(t("saved"));render()}
function prnTest(){
 prnSave();const ts=Date.now();
 printHTML(rcptHead(t("prnTest"),"000",ts)+'<div class="r"><span>'+t("prnSample")+'</span><span class="b">'+money(123.5)+'</span></div><div class="r"><span>'+t("prnSample")+' 2</span><span>'+money(40)+'</span></div><hr><div class="c">'+prnFoot()+"</div>")}
{const _pr3=views.settingsBody;views.settingsBody=function(){_pr3();(window._hT||$("#view")).insertAdjacentHTML("beforeend",prnCard())}}
