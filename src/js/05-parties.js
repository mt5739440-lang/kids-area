"use strict";
/* ============ Phase 4: party bookings ============ */
const num=v=>{const n=parseFloat(norm(v));return isFinite(n)?n:0};
const toMin=h=>{const m=/^(\d{1,2}):(\d{2})$/.exec(h||"");return m?(+m[1])*60+(+m[2]):NaN};
const t12=h=>{const n=toMin(h);if(isNaN(n))return h;const H=Math.floor(n/60),m=n%60,ap=H>=12?(lang==="ar"?"م":"PM"):(lang==="ar"?"ص":"AM");return ((H%12)||12)+":"+String(m).padStart(2,"0")+" "+ap};
const fDay=k=>{const p=k.split("-").map(Number);return new Date(Date.UTC(p[0],p[1]-1,p[2],12)).toLocaleDateString(loc(),{timeZone:"UTC",weekday:"long",year:"numeric",month:"2-digit",day:"2-digit"})};
const bkPaid=b=>r2((b.payments||[]).reduce((s,p)=>s+p.a,0));
const bkTotal=b=>r2(Math.max(0,(b.kids||0)*(b.perChild||0)+(b.extras||[]).reduce((s,e)=>s+e.price,0)-(b.discount||0)));
const bkDue=b=>b.status==="cancelled"?0:r2(bkTotal(b)-bkPaid(b));
function bkConflict(date,st,en,exceptId){
 const buf=S.settings.partyBuffer||0,a=toMin(st),b=toMin(en);
 return S.bookings.find(x=>x.id!==exceptId&&x.status!=="cancelled"&&x.date===date&&a<toMin(x.end)+buf&&b+buf>toMin(x.start))||null;
}
function printA4(body){
 const c=prnCfg();
 prnFrame("@page{size:"+c.a4+";margin:"+c.a4m+"mm}body{font-family:Tahoma,Arial,sans-serif;font-size:"+c.a4f+"px;color:#000}h1{text-align:center;margin:0}h2{text-align:center;margin:6px 0 14px}table{width:100%;border-collapse:collapse;margin-bottom:12px}td,th{border:1px solid #888;padding:6px 8px;text-align:start}.sig{display:flex;justify-content:space-between;margin-top:50px}.sig div{width:40%;border-top:1px solid #000;text-align:center;padding-top:4px}",body);
}
function partyReminderHTML(){
 const today=dayKey(Date.now()),tom=addDays(today,1);
 const list=S.bookings.filter(b=>b.status==="confirmed"&&(b.date===today||b.date===tom)).sort((a,b)=>a.date===b.date?toMin(a.start)-toMin(b.start):(a.date<b.date?-1:1));
 if(!list.length)return "";
 return '<div class="alertbox party"><div>🎂 '+t("partyReminder")+"</div>"+list.map(b=>{const due=bkDue(b);return '<div class="line"><span>'+(b.date===today?t("today"):t("tomorrow"))+" • "+t12(b.start)+" – "+esc(b.child)+" ("+b.kids+" "+t("kidsS")+")"+(due>0?" • "+t("due")+" "+money(due):"")+"</span>"+(due>0&&can("partyPay")?'<button class="btn sm" onclick="bkCollect(\''+b.id+"')\">"+t("collectRemaining")+"</button>":"")+'<button class="btn sm" onclick="waBooking(\''+b.id+"')\">💬</button></div>"}).join("")+"</div>";
}

/* ---- calendar & list ---- */
let PV={month:null};
views.parties=function(){
 const today=dayKey(Date.now());if(!PV.month)PV.month=today.slice(0,7);
 const ym=PV.month.split("-").map(Number),y=ym[0],m=ym[1];
 const dim=new Date(Date.UTC(y,m,0)).getUTCDate(),lead=(new Date(Date.UTC(y,m-1,1)).getUTCDay()+1)%7;
 const mname=new Date(Date.UTC(y,m-1,15)).toLocaleDateString(loc(),{timeZone:"UTC",month:"long",year:"numeric"});
 const names=lang==="ar"?["سبت","أحد","اثنين","ثلاثاء","أربعاء","خميس","جمعة"]:["Sat","Sun","Mon","Tue","Wed","Thu","Fri"];
 let cells=names.map(n=>'<div class="muted" style="text-align:center">'+n+"</div>").join("");
 for(let i=0;i<lead;i++)cells+="<div></div>";
 for(let d=1;d<=dim;d++){
  const k=PV.month+"-"+String(d).padStart(2,"0");
  const bs=S.bookings.filter(b=>b.date===k&&b.status!=="cancelled").sort((a,b)=>toMin(a.start)-toMin(b.start));
  cells+='<div class="cday'+(k===today?" today":"")+(k<today?" past":"")+'" onclick="bkNew(\''+k+'\')"><b>'+d+"</b>"+bs.map(b=>'<div class="chip'+(b.status==="done"?" done":"")+'" onclick="event.stopPropagation();bkOpen(\''+b.id+"')\">"+t12(b.start)+" "+esc(b.child)+"</div>").join("")+"</div>";
 }
 const up=S.bookings.filter(b=>b.status==="confirmed"&&b.date>=today).sort((a,b)=>a.date===b.date?toMin(a.start)-toMin(b.start):(a.date<b.date?-1:1));
 $("#view").innerHTML='<div class="bar"><h2>'+t("partiesTitle")+' – '+esc(S.settings.hallName)+'</h2><button class="btn pri" onclick="bkNew(\'\')">'+t("newBooking")+'</button></div><div class="card"><div class="bar"><button class="btn sm" onclick="pvMove(-1)">‹ '+t("prevM")+'</button><b>'+mname+'</b><button class="btn sm" onclick="pvMove(1)">'+t("nextM")+' ›</button></div><div class="cal">'+cells+'</div></div><div class="card"><h3>'+t("upcoming")+"</h3><table><thead><tr><th>#</th><th>"+t("date")+"</th><th>"+t("time")+"</th><th>"+t("birthdayChild")+"</th><th>"+t("clientName")+"</th><th>"+t("kidsCount")+"</th><th>"+t("bookingTotal")+"</th><th>"+t("paidSoFar")+"</th><th>"+t("due")+"</th><th></th></tr></thead><tbody>"+
 (up.length?up.map(b=>"<tr><td>"+b.no+"</td><td>"+b.date+"</td><td>"+t12(b.start)+" – "+t12(b.end)+"</td><td>"+esc(b.child)+"</td><td>"+esc(b.name)+' <span dir="ltr" class="muted">'+esc(b.phone)+"</span></td><td>"+b.kids+"</td><td>"+money(bkTotal(b))+"</td><td>"+money(bkPaid(b))+"</td><td>"+(bkDue(b)>0?'<span class="tag soon">'+money(bkDue(b))+"</span>":'<span class="tag ok">'+t("paidTag")+"</span>")+'</td><td><button class="btn sm" onclick="bkOpen(\''+b.id+"')\">"+t("details")+'</button> <button class="btn sm" onclick="waBooking(\''+b.id+"')\">💬</button></td></tr>").join(""):'<tr><td colspan="10" class="muted">'+t("noBookings")+"</td></tr>")+"</tbody></table></div>";
};
function pvMove(d){const p=PV.month.split("-").map(Number),x=new Date(Date.UTC(p[0],p[1]-1+d,1));PV.month=x.toISOString().slice(0,7);render()}

/* ---- booking form ---- */
let B=null;
function newB(date){const pk=S.partyPkgs.find(p=>p.active)||S.partyPkgs[0]||{id:"",perChild:0};return {id:"",name:"",phone:"",gid:null,child:"",age:"",date:date||dayKey(Date.now()),start:"17:00",end:"19:30",kids:"",pkg:pk.id,perChild:pk.perChild,extras:[],cake:"",notes:"",discount:"",dep:"",depAuto:true}}
function bkNew(date){if(!can("parties"))return;B=newB(date);bkRender()}
function bkEdit(id){
 const b=S.bookings.find(x=>x.id===id);if(!b||b.status!=="confirmed")return;
 B={id:b.id,no:b.no,name:b.name,phone:b.phone,gid:b.gid||null,child:b.child,age:b.age||"",date:b.date,start:b.start,end:b.end,kids:String(b.kids),pkg:b.pkg,perChild:b.perChild,extras:b.extras.map(e=>({name:e.name,price:e.price})),cake:b.cake||"",notes:b.notes||"",discount:b.discount||"",dep:"",depAuto:false};
 bkRender();
}
function bs(k,v){B[k]=v;bkCalc()}
function bkPkg(id){const p=S.partyPkgs.find(x=>x.id===id);B.pkg=id;B.perChild=p?p.perChild:0;bkRender()}
function bkNums(){
 const kids=Math.max(0,parseInt(norm(B.kids),10)||0),perChild=num(B.perChild);
 const ext=B.extras.filter(e=>String(e.name).trim()).map(e=>({name:String(e.name).trim(),price:Math.max(0,num(e.price))}));
 const gross=r2(kids*perChild+ext.reduce((s,e)=>s+e.price,0)),disc=r2(num(B.discount));
 return {kids:kids,perChild:perChild,ext:ext,gross:gross,disc:disc,total:r2(gross-disc)};
}
function bkCalc(){
 const n=bkNums();if(B.depAuto&&!B.id)B.dep=Math.round(Math.max(0,n.total)*(S.settings.depositPct||0)/100);
 const set=(id,v)=>{const e=$(id);if(e)e.textContent=v};
 set("#bgross",money(n.gross));set("#btot",money(Math.max(0,n.total)));
 const d=$("#bdep");if(d&&B.depAuto)d.value=B.dep;
 const paid=B.id?bkPaid(S.bookings.find(x=>x.id===B.id)):num(B.dep);set("#brem",money(Math.max(0,n.total-paid)));
}
function bkRender(){
 const pk=S.partyPkgs.filter(p=>p.active||p.id===B.pkg);
 modal(`<h3>${B.id?t("editBooking")+" #"+B.no:t("newBooking")}</h3>
 <div class="row" style="margin:0 0 8px"><button class="btn sm" onclick="gpModal(id=>{const g=G(id);B.gid=id;B.name=g.name;B.phone=g.phone;bkRender()})">${t("pickGuardianBtn")}</button></div>
 <div class="grid2" style="gap:8px"><label>${t("clientName")}<input value="${esc(B.name)}" oninput="bs('name',this.value)"></label><label>${t("phone")}<input dir="ltr" inputmode="tel" value="${esc(B.phone)}" oninput="bs('phone',this.value)"></label>
 <label>${t("birthdayChild")}<input value="${esc(B.child)}" oninput="bs('child',this.value)"></label><label>${t("age")}<input type="number" min="0" max="17" value="${esc(B.age)}" oninput="bs('age',this.value)"></label>
 <label>${t("partyDate")}<input type="date" value="${esc(B.date)}" ${B.id?"":'min="'+dayKey(Date.now())+'"'} onchange="bs('date',this.value)"></label><label>${t("kidsCount")}<input type="number" min="1" value="${esc(B.kids)}" oninput="bs('kids',this.value)"></label>
 <label>${t("startTime")}<input type="time" value="${esc(B.start)}" onchange="B.start=this.value;const m=toMin(this.value);if(!isNaN(m)&&!(toMin(B.end)>m)){B.end=String(Math.floor(((m+150)%1440)/60)).padStart(2,'0')+':'+String((m+150)%60).padStart(2,'0');bkRender()}"></label><label>${t("endTime")}<input type="time" value="${esc(B.end)}" onchange="bs('end',this.value)"></label></div>
 <label>${t("partyPkg")}<select onchange="bkPkg(this.value)">${pk.map(p=>`<option value="${p.id}" ${B.pkg===p.id?"selected":""}>${esc(p.name[lang]||p.name.ar)} – ${money(p.perChild)}</option>`).join("")}</select></label>
 <div class="muted" style="margin:-4px 0 8px">${t("perChildPrice")}: ${money(num(B.perChild))}</div>
 <h4>${t("extras")}</h4>${B.extras.map((e,i)=>`<div class="row" style="margin:0 0 6px;flex-wrap:nowrap"><input placeholder="${t("extraName")}" value="${esc(e.name)}" oninput="B.extras[${i}].name=this.value;bkCalc()"><input type="number" min="0" step="0.5" style="max-width:110px" value="${esc(e.price)}" oninput="B.extras[${i}].price=this.value;bkCalc()"><button class="btn sm" onclick="B.extras.splice(${i},1);bkRender()">✕</button></div>`).join("")}<div class="row" style="margin-top:0"><button class="btn sm" onclick="B.extras.push({name:'',price:''});bkRender()">${t("addExtra")}</button></div>
 <label>${t("cakeLbl")}<input value="${esc(B.cake)}" oninput="B.cake=this.value"></label><label>${t("notes")}<input value="${esc(B.notes)}" oninput="B.notes=this.value"></label>
 <div class="grid2" style="gap:8px"><label>${t("discountAmt")}<input type="number" min="0" step="0.5" value="${esc(B.discount)}" oninput="bs('discount',this.value)"></label>${B.id?"":`<label>${t("depositAmt")}<input id="bdep" type="number" min="0" step="1" value="${esc(B.dep)}" oninput="B.dep=this.value;B.depAuto=false;bkCalc()"></label>`}</div>
 <div class="line"><span>${t("grossTotal")}</span><span id="bgross"></span></div><div class="line"><span>${t("bookingTotal")}</span><span class="tot" id="btot"></span></div><div class="line"><span>${t("remainingAmt")}</span><b id="brem"></b></div>
 <div class="row"><button class="btn ok" onclick="bkSave()">${B.id?t("saveChanges"):t("saveBook")}</button><button class="btn" onclick="closeModal()">${t("cancel")}</button></div>`);
 bkCalc();
}
function bkValidate(){
 const n=bkNums();
 if(!B.name.trim())return t("needName");
 if(!/^\+?\d{8,15}$/.test(normPhone(B.phone)))return t("badPhone");
 if(!B.child.trim())return t("needChild");
 if(!/^\d{4}-\d{2}-\d{2}$/.test(B.date))return t("badDate");
 if(!B.id&&B.date<dayKey(Date.now()))return t("pastDate");
 const a=toMin(B.start),b=toMin(B.end);if(isNaN(a)||isNaN(b)||b<=a)return t("badTime");
 if(!(n.kids>=1))return t("badKids");
 if(!S.partyPkgs.find(p=>p.id===B.pkg))return t("needPkg");
 if(n.disc<0||n.disc>n.gross)return t("badDisc");
 const c=bkConflict(B.date,B.start,B.end,B.id);if(c)return t("conflictMsg")+" ("+t12(c.start)+" – "+t12(c.end)+" "+c.child+")";
 if(!B.id){const d=num(B.dep);if(!(d>0)||d>n.total+0.005)return t("badDeposit")}
 else{const bk=S.bookings.find(x=>x.id===B.id);if(n.total+0.005<bkPaid(bk))return t("totalBelowPaid")}
 return "";
}
function bkApply(b,n,ap){
 const p=S.partyPkgs.find(x=>x.id===B.pkg);
 Object.assign(b,{name:B.name.trim(),phone:normPhone(B.phone),gid:B.gid||null,child:B.child.trim(),age:parseInt(norm(B.age),10)||0,date:B.date,start:B.start,end:B.end,kids:n.kids,cake:B.cake.trim(),notes:B.notes.trim(),extras:n.ext,discount:n.disc,discountBy:n.disc>0?(ap?ap.id:null):null});
 if(!b.pkg||b.pkg!==B.pkg){b.pkg=B.pkg;b.pkgName=p.name;b.includes=p.includes.slice();b.perChild=n.perChild}
}
function bkSave(){
 const e=bkValidate();if(e){toast(e);return}
 const n=bkNums();
 const go=ap=>{
  if(B.id){
   const b=S.bookings.find(x=>x.id===B.id);bkApply(b,n,ap);
   log("edit booking","#"+b.no+" "+b.child+" "+b.date);save();closeModal();toast(t("saved"));render();bkOpen(b.id);return;
  }
  if(!requireShift())return;
  const dep=r2(num(B.dep)),snap=JSON.parse(JSON.stringify(B)),no=peekNo("booking");
  payOpen({title:t("depositTitle"),lines:[{type:"party",name:t("depositLine")+" #"+no+" – "+snap.child.trim(),qty:1,price:dep}],gid:snap.gid||null,print:true,noDisc:true,noCredit:true,onDone:inv=>{
   B=snap;const b={id:uid(),no:nextNo("booking"),payments:[{inv:inv.id,a:dep,at:Date.now(),by:me.id}],status:"confirmed",check:{},createdAt:Date.now(),createdBy:me.id};
   bkApply(b,n,ap);S.bookings.push(b);
   log("new booking","#"+b.no+" "+b.child+" "+b.date+" "+b.start+" deposit "+dep);save();toast(t("bookingSaved"));render();bkOpen(b.id)}});
 };
 if(n.disc>0&&!can("discount"))needApproval(u=>go(u),bkRender);else go(me);
}

/* ---- booking details ---- */
function bkChecklist(b){
 const l=[t("ck_hall"),t("ck_sound"),t("ck_hosp")+" – "+b.kids+" "+t("kidsS")];
 if(b.cake)l.push(t("ck_cake")+": "+b.cake);
 (b.includes||[]).forEach(x=>l.push(x));b.extras.forEach(e=>l.push(e.name));l.push(t("ck_clean"));
 return l.filter((x,i)=>l.indexOf(x)===i);
}
function bkOpen(id){
 const b=S.bookings.find(x=>x.id===id);if(!b)return;
 const tot=bkTotal(b),paid=bkPaid(b),due=bkDue(b),canP=can("parties");
 const list=bkChecklist(b),pn_=b.pkgName?(b.pkgName[lang]||b.pkgName.ar):"";
 const tag=b.status==="confirmed"?"open":b.status==="done"?"ok":"over";
 modal(`<h3>${t("booking")} #${b.no} <span class="tag ${tag}">${t("bs_"+b.status)}</span></h3>
 <div class="line"><span>${t("partyDate")}</span><b>${fDay(b.date)}</b></div><div class="line"><span>${t("time")}</span><b>${t12(b.start)} – ${t12(b.end)}</b></div><div class="line"><span>${t("hallLbl")}</span><span>${esc(S.settings.hallName)}</span></div>
 <div class="line"><span>${t("clientName")}</span><span>${esc(b.name)} <span dir="ltr" class="muted">${esc(b.phone)}</span></span></div><div class="line"><span>${t("birthdayChild")}</span><span>${esc(b.child)}${b.age?" • "+b.age+" "+t("years"):""}</span></div>
 <div class="line"><span>${t("kidsCount")}</span><span>${b.kids}</span></div><div class="line"><span>${t("partyPkg")}</span><span>${esc(pn_)} • ${money(b.perChild)}</span></div>
 ${b.extras.length?b.extras.map(e=>`<div class="line"><span>${esc(e.name)}</span><span>${money(e.price)}</span></div>`).join(""):""}
 ${b.cake?`<div class="line"><span>${t("ck_cake")}</span><span>${esc(b.cake)}</span></div>`:""}${b.notes?`<div class="muted">${esc(b.notes)}</div>`:""}<hr>
 ${b.discount?`<div class="line"><span>${t("discount")}</span><span>−${money(b.discount)}</span></div>`:""}<div class="line"><span>${t("bookingTotal")}</span><b>${money(tot)}</b></div><div class="line"><span>${t("paidSoFar")}</span><span>${money(paid)}</span></div><div class="line"><span>${t("due")}</span><b style="color:${due>0?"var(--bad)":"var(--ok)"}">${money(due)}</b></div>
 <h4>${t("paymentsList")}</h4>${b.payments.map(p=>{const iv=S.invoices.find(i=>i.id===p.inv);return `<div class="line"><span>${fDate(p.at)} ${fTime(p.at)}${iv?" • "+t("invNo")+" "+iv.no:""}</span><span>${money(p.a)}</span></div>`}).join("")}
 ${b.status==="cancelled"&&b.cancel?`<h4>${t("cancelInfo")}</h4><div class="muted">${esc(b.cancel.reason)} • ${b.cancel.refund?t("refundDeposit"):t("forfeitDeposit")}</div>`:`<h4>${t("checklist")}</h4>${list.map((x,i)=>`<label class="opt" style="margin-bottom:4px"><input type="checkbox" ${b.check[x]?"checked":""} ${canP?"":"disabled"} onchange="bkCheck('${b.id}',${i})"><span>${esc(x)}</span></label>`).join("")}`}
 <div class="row">${due>0&&b.status==="confirmed"&&can("partyPay")?`<button class="btn ok" onclick="bkCollect('${b.id}')">${t("collectRemaining")}</button>`:""}${canP&&b.status==="confirmed"?`<button class="btn" onclick="bkEdit('${b.id}')">${t("edit")}</button><button class="btn" onclick="bkDone('${b.id}')">${t("markDone")}</button><button class="btn bad" onclick="bkCancel('${b.id}')">${t("cancelBooking")}</button>`:""}${canP?`<button class="btn" onclick="bkPrint('${b.id}')">${t("printContract")}</button><button class="btn" onclick="bkPrintList('${b.id}')">${t("printChecklist")}</button>`:""}<button class="btn" onclick="closeModal();render()">${t("close")}</button></div>`);
}
function bkCheck(id,i){
 const b=S.bookings.find(x=>x.id===id);if(!b||!can("parties"))return;
 const x=bkChecklist(b)[i];if(b.check[x])delete b.check[x];else b.check[x]={by:me.id,at:Date.now()};
 save();bkOpen(id);
}
function bkDone(id){
 const b=S.bookings.find(x=>x.id===id);if(!b||b.status!=="confirmed")return;
 if(bkDue(b)>0&&!confirm(t("doneWithDue")))return;
 b.status="done";log("booking done","#"+b.no);save();bkOpen(id);
}
function bkCollect(id){
 const b=S.bookings.find(x=>x.id===id);if(!b)return;const due=bkDue(b);if(!(due>0))return;
 modal("<h3>"+t("collectRemaining")+" – "+esc(b.child)+'</h3><div class="line"><span>'+t("due")+"</span><b>"+money(due)+'</b></div><label>'+t("amount")+'<input id="bca" type="number" min="1" step="0.5" value="'+due+'"></label><div class="row"><button class="btn ok" onclick="bkCollectGo(\''+id+'\')">'+t("pay")+'</button><button class="btn" onclick="closeModal();render()">'+t("cancel")+"</button></div>");
}
function bkCollectGo(id){
 const b=S.bookings.find(x=>x.id===id),a=r2(num($("#bca").value));
 if(!b||!(a>0)||a>bkDue(b)+0.005){toast(t("payMismatch"));return}
 if(!requireShift())return;
 payOpen({title:t("payLine")+" – "+b.child,lines:[{type:"party",name:t("payLine")+" #"+b.no+" – "+b.child,qty:1,price:a}],gid:b.gid||null,print:true,noDisc:true,noCredit:true,onDone:inv=>{
  b.payments.push({inv:inv.id,a:a,at:Date.now(),by:me.id});log("party payment","#"+b.no+" "+a);save();toast(t("paidOk"));render()}});
}
function bkCancel(id){
 const b=S.bookings.find(x=>x.id===id);if(!b||b.status!=="confirmed")return;
 needApproval(u=>{
  modal("<h3>"+t("cancelBooking")+" #"+b.no+'</h3><label>'+t("voidReason")+'<input id="bcr"></label><label class="opt"><input type="radio" name="bcm" value="refund" checked><span>'+t("refundDeposit")+" ("+money(bkPaid(b))+')</span></label><label class="opt"><input type="radio" name="bcm" value="keep"><span>'+t("forfeitDeposit")+'</span></label><label>'+t("refundMethod")+'<select id="bcp">'+PAYM.map(m=>'<option value="'+m+'">'+mLabel(m)+"</option>").join("")+'</select></label><div class="row"><button class="btn bad" onclick="bkCancelDo(\''+id+"','"+u.id+"')\">"+t("confirmCancel")+'</button><button class="btn" onclick="closeModal()">'+t("cancel")+"</button></div>");
 },closeModal);
}
function bkCancelDo(id,ap){
 const b=S.bookings.find(x=>x.id===id),reason=$("#bcr").value.trim();
 if(!b||b.status!=="confirmed")return;if(!reason){toast(t("needReason"));return}
 const refund=(document.querySelector('input[name="bcm"]:checked')||{}).value==="refund"&&bkPaid(b)>0,m=$("#bcp").value;
 if(refund&&!requireShift())return;
 if(refund)b.payments.forEach(p=>{loyRefund(p.inv,p.a);S.refunds.push({id:uid(),inv:p.inv,items:[],a:p.a,m:m,reason:reason,by:me.id,approvedBy:ap,at:Date.now(),shift:curShift().id})});
 b.status="cancelled";b.cancel={by:me.id,approvedBy:ap,at:Date.now(),reason:reason,refund:refund,method:refund?m:null};
 log("cancel booking","#"+b.no+" "+reason+(refund?" refund "+bkPaid(b):" kept"));save();closeModal();render();toast(t("saved"));
}
function bkPrint(id){
 const b=S.bookings.find(x=>x.id===id);if(!b)return;const tot=bkTotal(b),paid=bkPaid(b),r=(a,v)=>"<tr><th style=\"width:35%\">"+a+"</th><td>"+v+"</td></tr>";
 printA4("<h1>"+esc(S.settings.venue)+"</h1><h2>"+t("contractTitle")+" #"+b.no+"</h2><table>"+
  r(t("partyDate"),fDay(b.date))+r(t("time"),t12(b.start)+" – "+t12(b.end))+r(t("hallLbl"),esc(S.settings.hallName))+r(t("clientName"),esc(b.name))+r(t("phone"),'<span dir="ltr">'+esc(b.phone)+"</span>")+r(t("birthdayChild"),esc(b.child)+(b.age?" ("+b.age+" "+t("years")+")":""))+
  r(t("kidsCount"),b.kids)+r(t("partyPkg"),esc((b.pkgName?b.pkgName[lang]||b.pkgName.ar:""))+" – "+money(b.perChild)+" / "+t("child"))+(b.includes&&b.includes.length?r(t("partyContents"),b.includes.map(esc).join("، ")):"")+
  (b.extras.length?r(t("extras"),b.extras.map(e=>esc(e.name)+" ("+money(e.price)+")").join("، ")):"")+(b.cake?r(t("ck_cake"),esc(b.cake)):"")+(b.notes?r(t("notes"),esc(b.notes)):"")+"</table><table>"+
  (b.discount?r(t("discount"),money(b.discount)):"")+r(t("bookingTotal"),money(tot))+r(t("paidSoFar"),money(paid))+r(t("due"),money(Math.max(0,tot-paid)))+"</table><h3>"+t("termsLbl")+'</h3><div style="white-space:pre-line">'+esc(S.settings.partyTerms)+'</div><div class="sig"><div>'+t("signClient")+"</div><div>"+t("signStaff")+"</div></div>");
}
function bkPrintList(id){
 const b=S.bookings.find(x=>x.id===id);if(!b)return;
 printA4("<h1>"+esc(S.settings.venue)+"</h1><h2>"+t("checklist")+" – "+t("booking")+" #"+b.no+"</h2><table><tr><th>"+t("partyDate")+"</th><td>"+fDay(b.date)+"</td><th>"+t("time")+"</th><td>"+t12(b.start)+" – "+t12(b.end)+"</td></tr><tr><th>"+t("birthdayChild")+"</th><td>"+esc(b.child)+"</td><th>"+t("kidsCount")+"</th><td>"+b.kids+"</td></tr></table><table>"+bkChecklist(b).map(x=>'<tr><td style="width:30px">'+(b.check[x]?"☑":"☐")+"</td><td>"+esc(x)+"</td></tr>").join("")+"</table>");
}

/* ---- settings: hall, terms, party packages ---- */
function partyCard(){
 const s=S.settings;
 return '<div class="card"><h3>'+t("partySettings")+'</h3><div class="grid2"><label>'+t("hallName")+'<input id="ph" value="'+esc(s.hallName)+'"></label><label>'+t("partyBuffer")+'<input id="pb" type="number" min="0" value="'+s.partyBuffer+'"></label><label>'+t("depositPct")+'<input id="pd" type="number" min="0" max="100" value="'+s.depositPct+'"></label></div><label>'+t("partyTerms")+'<textarea id="pt" rows="5">'+esc(s.partyTerms)+'</textarea></label><div class="row"><button class="btn pri" onclick="savePartySettings()">'+t("save")+'</button></div></div>'+
 '<div class="card"><div class="bar"><h3>'+t("partyPkgs")+'</h3><button class="btn sm pri" onclick="ppModal(\'\')">'+t("addPkg")+'</button></div><table><thead><tr><th>'+t("name")+"</th><th>"+t("perChildPrice")+"</th><th>"+t("partyContents")+"</th><th>"+t("active")+"</th><th></th></tr></thead><tbody>"+
 S.partyPkgs.map(p=>"<tr><td>"+esc(p.name[lang]||p.name.ar)+"</td><td>"+money(p.perChild)+"</td><td>"+esc(p.includes.join("، "))+"</td><td>"+(p.active?"✔":"✘")+'</td><td><button class="btn sm" onclick="ppModal(\''+p.id+"')\">"+t("edit")+"</button></td></tr>").join("")+"</tbody></table></div>";
}
function savePartySettings(){
 const b=num($("#pb").value),d=num($("#pd").value);
 if(b<0||d<0||d>100){toast(t("badAge"));return}
 const s=S.settings,pk=()=>({hallName:s.hallName,partyBuffer:s.partyBuffer,depositPct:s.depositPct,partyTerms:(s.partyTerms||"").slice(0,40)+((s.partyTerms||"").length>40?"…":"")}),bfT=pk();
 s.hallName=$("#ph").value.trim()||s.hallName;s.partyBuffer=b;s.depositPct=d;s.partyTerms=$("#pt").value;
 log("party settings",chgTxt(bfT,pk(),{hallName:"hall",partyBuffer:"buffer",depositPct:"deposit %",partyTerms:"terms"})||"no change");save();toast(t("saved"));render();
}
function ppModal(id){
 const p=id?S.partyPkgs.find(x=>x.id===id):null;
 modal("<h3>"+(p?t("edit"):t("addPkg"))+'</h3><label>'+t("nameAr")+'<input id="pp1a" value="'+esc(p?p.name.ar:"")+'"></label><label>'+t("nameEn")+'<input id="pp1b" value="'+esc(p?p.name.en:"")+'"></label><label>'+t("perChildPrice")+'<input id="pp1c" type="number" min="0" step="0.5" value="'+(p?p.perChild:"")+'"></label><label>'+t("pkgIncludes")+'<textarea id="pp1d" rows="4">'+esc(p?p.includes.join("\n"):"")+'</textarea></label><label class="opt"><input type="checkbox" id="pp1e" '+(!p||p.active?"checked":"")+"><span>"+t("active")+'</span></label><div class="row"><button class="btn pri" onclick="savePP(\''+(id||"")+'\')">'+t("save")+'</button><button class="btn" onclick="closeModal()">'+t("cancel")+"</button></div>");
}
function savePP(id){
 const ar=$("#pp1a").value.trim(),en=$("#pp1b").value.trim()||ar,pr=num($("#pp1c").value);
 if(!ar){toast(t("needName"));return}if(!(pr>0)){toast(t("badAge"));return}
 const o={name:{ar:ar,en:en},perChild:pr,includes:$("#pp1d").value.split("\n").map(x=>x.trim()).filter(Boolean),active:$("#pp1e").checked};
 const fq=x=>({name:x.name&&x.name.ar,perChild:x.perChild,includes:(x.includes||[]).join("، "),active:x.active}),bfQ=id?fq(S.partyPkgs.find(x=>x.id===id)):null;
 if(id)Object.assign(S.partyPkgs.find(x=>x.id===id),o);else S.partyPkgs.push(Object.assign({id:uid()},o));
 log(id?"edit party package":"new party package",id?ar+" — "+(chgTxt(bfQ,fq(o),{name:t("name"),perChild:t("perChildPrice"),includes:t("pkgIncludes"),active:t("active")})||"no change"):ar+" "+pr);save();closeModal();render();
}
