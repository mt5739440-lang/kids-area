"use strict";
/* ============ Phase 5: employees, attendance, payroll ============ */
function monthDays(ym){const p=ym.split("-").map(Number),n=new Date(Date.UTC(p[0],p[1],0)).getUTCDate(),a=[];for(let i=1;i<=n;i++)a.push(ym+"-"+String(i).padStart(2,"0"));return a}
function weekStart(k){const p=k.split("-").map(Number),dow=new Date(Date.UTC(p[0],p[1]-1,p[2])).getUTCDay();return addDays(k,-((dow+1)%7))}
function nowHM(){return new Date().toLocaleTimeString("en-GB",{timeZone:TZ,hour:"2-digit",minute:"2-digit",hourCycle:"h23"})}
const shiftOf=id=>S.settings.shifts.find(x=>x.id===id)||null;
const shiftName=x=>x?(x.name[lang]||x.name.ar):"";
const shiftTxt=x=>x?shiftName(x)+" "+t12(x.start)+"–"+t12(x.end):"";
const durMin=(a,b)=>{const x=toMin(a),y=toMin(b);return (isNaN(x)||isNaN(y))?0:(y-x+1440)%1440};
Object.assign(D,{offDay:["يوم الراحة الأسبوعي","Weekly day off"],offNone:["بدون","None"],payOff:["راحة أسبوعية (مدفوعة)","Weekly off (paid)"],
 wd0:["الأحد","Sunday"],wd1:["الاثنين","Monday"],wd2:["الثلاثاء","Tuesday"],wd3:["الأربعاء","Wednesday"],wd4:["الخميس","Thursday"],wd5:["الجمعة","Friday"],wd6:["السبت","Saturday"]});
const wdOf=d=>new Date(d+"T12:00:00Z").getUTCDay();
/* يوم راحة الموظف: صفّ الجدول إن وُجد (راحة صريحة أو وردية = يعمل) وإلا يومه الثابت */
function isOffDay(e,d){
 const rv=(S.roster[d]||{})[e.id];if(rv==="off")return true;if(rv)return false;
 if(e.offDay===undefined||e.offDay===null||e.offDay==="")return false;
 if(e.hireDate&&d<e.hireDate)return false;
 return +e.offDay===wdOf(d);
}
const leaveOn=(eid,d)=>S.leaves.find(l=>l.emp===eid&&l.from<=d&&d<=l.to)||null;
const payLocked=ym=>!!S.payrolls[ym];
const empN=id=>(S.employees.find(e=>e.id===id)||{name:"?"}).name;
function lateMin(a,sh){
 if(!a||a.status!=="present"||!a.in||!sh)return 0;
 let df=toMin(a.in)-toMin(sh.start);if(isNaN(df))return 0;if(df<-720)df+=1440;if(df>720)df-=1440;
 return Math.max(0,df-S.settings.hrGrace);
}
function guardLock(d){if(payLocked(d.slice(0,7))){toast(t("monthLocked"));return true}return false}

let HR={tab:null,date:null,week:null,month:null};
const HRTABS=[["attendance","attendance","t_attendance"],["roster","attendance","t_roster"],["employees","hr","t_employees"],["leaves","hr","t_leaves"],["money","hr","t_money"],["payroll","hr","t_payroll"]];
const hrTabs={};
views.hr=function(){
 const tabs=HRTABS.filter(x=>can(x[1]));
 if(!tabs.length){$("#view").innerHTML="";return}
 if(!HR.tab||!tabs.some(x=>x[0]===HR.tab))HR.tab=tabs[0][0];
 const today=dayKey(Date.now());if(!HR.date)HR.date=today;if(!HR.month)HR.month=today.slice(0,7);
 $("#view").innerHTML='<div class="bar"><h2>'+t("hrTitle")+'</h2></div><div class="row" style="margin:0 0 12px">'+tabs.map(x=>'<button class="btn '+(HR.tab===x[0]?"pri":"")+'" onclick="HR.tab=\''+x[0]+'\';render()">'+t(x[2])+"</button>").join("")+'</div><div id="hrbody"></div>';
 hrTabs[HR.tab]();
};
function dateBar(){
 return '<div class="bar"><div class="row" style="margin:0"><button class="btn sm" onclick="HR.date=addDays(HR.date,-1);render()">‹ '+t("prevDay")+'</button><input type="date" style="max-width:170px" value="'+HR.date+'" onchange="HR.date=this.value||HR.date;render()"><button class="btn sm" onclick="HR.date=addDays(HR.date,1);render()">'+t("nextDay")+' ›</button></div><b>'+fDay(HR.date)+"</b></div>";
}
function monthBar(){
 return '<div class="bar"><div class="row" style="margin:0"><button class="btn sm" onclick="HR.month=monthAdd(HR.month,-1);render()">‹</button><input type="month" style="max-width:170px" value="'+HR.month+'" onchange="HR.month=this.value||HR.month;render()"><button class="btn sm" onclick="HR.month=monthAdd(HR.month,1);render()">›</button></div></div>';
}

/* ---- daily attendance ---- */
hrTabs.attendance=function(){
 const d=HR.date,today=dayKey(Date.now()),emps=S.employees.filter(e=>e.active);
 let cp=0,ca=0,cl=0,cu=0,cof=0;
 const rows=emps.map(e=>{
  const a=(S.attendance[d]||{})[e.id]||null,lv=leaveOn(e.id,d),rv=(S.roster[d]||{})[e.id],sh=shiftOf(rv),off=isOffDay(e,d);
  if(a&&a.status==="present")cp++;else if(a&&a.status==="absent")ca++;else if(lv)cl++;else if(off)cof++;else cu++;
  const late=lateMin(a,sh),hrs=a&&a.status==="present"&&a.out?Math.round(durMin(a.in,a.out)/6)/10:null;
  const sel=`<select onchange="attStatus('${d}','${e.id}',this.value)" ${lv&&!a?"disabled":""}><option value="">—</option><option value="present" ${a&&a.status==="present"?"selected":""}>${t("st_present")}</option><option value="absent" ${a&&a.status==="absent"?"selected":""}>${t("st_absent")}</option></select>`;
  const tin=`<input type="time" style="max-width:120px" value="${a&&a.in||""}" ${a&&a.status==="present"?"":"disabled"} onchange="attTime('${d}','${e.id}','in',this.value)">`;
  const tout=`<input type="time" style="max-width:120px" value="${a&&a.out||""}" ${a&&a.status==="present"?"":"disabled"} onchange="attTime('${d}','${e.id}','out',this.value)">`;
  const quick=d===today?((!a&&!lv?`<button class="btn sm ok" onclick="attNow('${d}','${e.id}','in')">${t("presentNow")}</button>`:"")+(a&&a.status==="present"&&!a.out?`<button class="btn sm" onclick="attNow('${d}','${e.id}','out')">${t("leaveNow")}</button>`:"")):"";
  const shTxt=off?t("st_off"):sh?shiftTxt(sh):'<span class="muted">'+t("notScheduled")+"</span>";
  return `<tr><td><b>${esc(e.name)}</b><div class="muted">${esc(e.job||"")}</div></td><td>${shTxt}</td><td>${lv&&!a?'<span class="tag open">'+t("st_leave")+" ("+t(lv.type==="paid"?"lt_paid":"lt_unpaid")+")</span>":sel}</td><td>${tin}</td><td>${tout}</td><td>${hrs===null?"–":hrs}</td><td>${late>0?'<span class="tag soon">'+fMin(late)+"</span>":"–"}</td><td>${quick}</td></tr>`;
 }).join("");
 $("#hrbody").innerHTML=dateBar()+`<div class="kpis">${kpi(t("st_present"),cp)}${kpi(t("st_absent"),ca)}${kpi(t("st_leave"),cl)}${kpi(t("st_off"),cof)}${kpi(t("st_unrec"),cu)}</div><div class="card"><table><thead><tr><th>${t("empName")}</th><th>${t("shiftLbl")}</th><th>${t("status")}</th><th>${t("inTime")}</th><th>${t("outTime")}</th><th>${t("hoursLbl")}</th><th>${t("lateLbl")}</th><th></th></tr></thead><tbody>${rows||'<tr><td colspan="8" class="muted">'+t("noEmployees")+"</td></tr>"}</tbody></table></div>`;
};
function attEnsure(d,eid){S.attendance[d]=S.attendance[d]||{};return S.attendance[d][eid]=S.attendance[d][eid]||{status:"present",in:"",out:"",by:me.id,at:Date.now()}}
function attStatus(d,eid,v){
 if(guardLock(d)){render();return}
 if(!v){if(S.attendance[d])delete S.attendance[d][eid];log("attendance clear",empN(eid)+" "+d)}
 else{const a=attEnsure(d,eid),first=!a.in&&!a.out;a.status=v;a.by=me.id;a.at=Date.now();
  if(v==="absent"){a.in="";a.out=""}
  else if(first&&!a.in){const sh=shiftOf((S.roster[d]||{})[eid]);a.in=d===dayKey(Date.now())?nowHM():(sh?sh.start:"")}
  log("attendance",empN(eid)+" "+d+" "+v)}
 save();render();
}
function attTime(d,eid,k,v){
 if(guardLock(d)){render();return}
 const a=(S.attendance[d]||{})[eid];if(!a)return;a[k]=v;a.by=me.id;a.at=Date.now();
 log("attendance time",empN(eid)+" "+d+" "+k+" "+v);save();render();
}
function attNow(d,eid,k){
 if(guardLock(d))return;
 const a=attEnsure(d,eid);a.status="present";a[k]=nowHM();a.by=me.id;a.at=Date.now();
 log("attendance",empN(eid)+" "+d+" "+k+" "+a[k]);save();render();
}

/* ---- roster ---- */
hrTabs.roster=function(){
 const ws=HR.week||weekStart(HR.date);HR.week=ws;
 const days=[0,1,2,3,4,5,6].map(i=>addDays(ws,i)),emps=S.employees.filter(e=>e.active);
 const head=days.map(k=>{const p=k.split("-").map(Number);return "<th>"+new Date(Date.UTC(p[0],p[1]-1,p[2],12)).toLocaleDateString(loc(),{timeZone:"UTC",weekday:"short",day:"2-digit",month:"2-digit"})+"</th>"}).join("");
 const rows=emps.map(e=>"<tr><td><b>"+esc(e.name)+"</b></td>"+days.map(k=>{const v=(S.roster[k]||{})[e.id]||(isOffDay(e,k)?"off":"");return `<td><select onchange="rosterSet('${k}','${e.id}',this.value)"><option value="">—</option>${S.settings.shifts.map(s=>`<option value="${s.id}" ${v===s.id?"selected":""}>${esc(shiftName(s))}</option>`).join("")}<option value="off" ${v==="off"?"selected":""}>${t("st_off")}</option></select></td>`}).join("")+"</tr>").join("");
 $("#hrbody").innerHTML=`<div class="bar"><div class="row" style="margin:0"><button class="btn sm" onclick="HR.week=addDays(HR.week,-7);render()">‹ ${t("prevW")}</button><button class="btn sm" onclick="HR.week=addDays(HR.week,7);render()">${t("nextW")} ›</button></div><div class="row" style="margin:0"><button class="btn sm" onclick="rosterFill()">${t("rosterFill")}</button><button class="btn sm" onclick="rosterCopy()">${t("rosterCopy")}</button></div></div><div class="card"><table style="min-width:760px"><thead><tr><th>${t("empName")}</th>${head}</tr></thead><tbody>${rows||'<tr><td colspan="8" class="muted">'+t("noEmployees")+"</td></tr>"}</tbody></table></div>`;
};
function rosterSet(d,eid,v){S.roster[d]=S.roster[d]||{};if(v)S.roster[d][eid]=v;else delete S.roster[d][eid];log("roster",empN(eid)+" "+d+" "+(v||"-"));save()}
function rosterFill(){
 const ws=HR.week;let n=0;
 for(let i=0;i<7;i++){const k=addDays(ws,i);S.employees.filter(e=>e.active&&e.shift&&!isOffDay(e,k)).forEach(e=>{S.roster[k]=S.roster[k]||{};if(!S.roster[k][e.id]){S.roster[k][e.id]=e.shift;n++}})}
 log("roster fill",ws+" +"+n);save();render();
}
function rosterCopy(){
 if(!confirm(t("confirmCopy")))return;
 const ws=HR.week;
 for(let i=0;i<7;i++){const k=addDays(ws,i),pk=addDays(ws,i-7);S.roster[k]={};Object.assign(S.roster[k],S.roster[pk]||{})}
 log("roster copy",ws);save();render();
}


/* ---- employees ---- */
hrTabs.employees=function(){
 $("#hrbody").innerHTML=`<div class="bar"><h3>${t("t_employees")}</h3><button class="btn pri" onclick="empModal('')">${t("addEmp")}</button></div><div class="card"><table><thead><tr><th>${t("name")}</th><th>${t("jobTitle")}</th><th>${t("phone")}</th><th>${t("defShift")}</th><th>${t("dailyWage")}</th><th>${t("hireDate")}</th><th>${t("active")}</th><th></th></tr></thead><tbody>${S.employees.map(e=>`<tr><td><b>${esc(e.name)}</b></td><td>${esc(e.job||"")}</td><td dir="ltr">${esc(e.phone||"")}</td><td>${esc(shiftName(shiftOf(e.shift))||"–")}</td><td>${money(e.wage)}</td><td>${esc(e.hireDate||"–")}</td><td>${e.active?"✔":"✘"}</td><td><button class="btn sm" onclick="empModal('${e.id}')">${t("edit")}</button></td></tr>`).join("")||'<tr><td colspan="8" class="muted">'+t("noEmployees")+"</td></tr>"}</tbody></table></div>`;
};
function empModal(id){
 const e=id?S.employees.find(x=>x.id===id):null;
 modal(`<h3>${e?t("editEmp"):t("addEmp")}</h3><label>${t("empName")}<input id="en1" value="${esc(e?e.name:"")}"></label><div class="grid2" style="gap:8px"><label>${t("jobTitle")}<input id="en2" value="${esc(e?e.job:"")}"></label><label>${t("phone")}<input id="en3" dir="ltr" inputmode="tel" value="${esc(e?e.phone:"")}"></label><label>${t("dailyWage")}<input id="en4" type="number" min="0" step="0.5" value="${e?e.wage:""}"></label><label>${t("hireDate")}<input id="en5" type="date" value="${esc(e?e.hireDate:"")}"></label><label>${t("offDay")}<select id="en9"><option value="">${t("offNone")}</option>${[5,6,0,1,2,3,4].map(i=>`<option value="${i}" ${e&&e.offDay!==undefined&&e.offDay!==""&&+e.offDay===i?"selected":""}>${t("wd"+i)}</option>`).join("")}</select></label></div><label>${t("defShift")}<select id="en6"><option value="">${t("noShift")}</option>${S.settings.shifts.map(s=>`<option value="${s.id}" ${e&&e.shift===s.id?"selected":""}>${esc(shiftTxt(s))}</option>`).join("")}</select></label><label>${t("notes")}<input id="en7" value="${esc(e?e.notes:"")}"></label><label class="opt"><input type="checkbox" id="en8" ${!e||e.active?"checked":""}><span>${t("active")}</span></label><div class="row"><button class="btn pri" onclick="saveEmp('${id||""}')">${t("save")}</button><button class="btn" onclick="closeModal()">${t("cancel")}</button></div>`);
}
function saveEmp(id){
 const name=$("#en1").value.trim(),wage=num($("#en4").value),ph=normPhone($("#en3").value);
 if(!name){toast(t("needName"));return}
 if(!(wage>0)){toast(t("badAmount"));return}
 if(ph&&!/^\+?\d{8,15}$/.test(ph)){toast(t("badPhone"));return}
 const o={name:name,job:$("#en2").value.trim(),phone:ph,wage:wage,hireDate:$("#en5").value,shift:$("#en6").value,offDay:$("#en9").value===""?"":+$("#en9").value,notes:$("#en7").value.trim(),active:$("#en8").checked};
 if(id)Object.assign(S.employees.find(x=>x.id===id),o);else S.employees.push(Object.assign({id:uid()},o));
 log(id?"edit employee":"new employee",name);save();closeModal();render();
}

/* ---- leaves ---- */
hrTabs.leaves=function(){
 const list=S.leaves.slice().sort((a,b)=>a.from<b.from?1:-1);
 $("#hrbody").innerHTML=`<div class="bar"><h3>${t("t_leaves")}</h3><button class="btn pri" onclick="leaveModal()">${t("addLeave")}</button></div><div class="card"><table><thead><tr><th>${t("empName")}</th><th>${t("leaveFrom")}</th><th>${t("leaveTo")}</th><th>${t("leaveDays")}</th><th>${t("leaveType")}</th><th>${t("reasonLbl")}</th><th></th></tr></thead><tbody>${list.map(l=>`<tr><td>${esc(empN(l.emp))}</td><td>${l.from}</td><td>${l.to}</td><td>${leaveLen(l)}</td><td>${t(l.type==="paid"?"lt_paid":"lt_unpaid")}</td><td>${esc(l.reason||"")}</td><td><button class="btn sm" onclick="leaveDel('${l.id}')">${t("delete")}</button></td></tr>`).join("")||'<tr><td colspan="7" class="muted">'+t("none")+"</td></tr>"}</tbody></table></div>`;
};
function leaveLen(l){return Math.round((Date.parse(l.to+"T00:00:00Z")-Date.parse(l.from+"T00:00:00Z"))/86400000)+1}
function leaveMonths(f,to){const a=[];for(let m=f.slice(0,7);m<=to.slice(0,7);m=monthAdd(m,1))a.push(m);return a}
function leaveModal(){
 const td=dayKey(Date.now());
 modal(`<h3>${t("addLeave")}</h3><label>${t("empName")}<select id="lv1"><option value="">—</option>${S.employees.filter(e=>e.active).map(e=>`<option value="${e.id}">${esc(e.name)}</option>`).join("")}</select></label><div class="grid2" style="gap:8px"><label>${t("leaveFrom")}<input type="date" id="lv2" value="${td}"></label><label>${t("leaveTo")}<input type="date" id="lv3" value="${td}"></label></div><label>${t("leaveType")}<select id="lv4"><option value="paid">${t("lt_paid")}</option><option value="unpaid">${t("lt_unpaid")}</option></select></label><label>${t("reasonLbl")}<input id="lv5"></label><div class="row"><button class="btn pri" onclick="saveLeave()">${t("save")}</button><button class="btn" onclick="closeModal()">${t("cancel")}</button></div>`);
}
function saveLeave(){
 const emp=$("#lv1").value,f=$("#lv2").value,to=$("#lv3").value;
 if(!emp){toast(t("needEmp"));return}
 if(!f||!to||to<f){toast(t("badRange"));return}
 if(leaveMonths(f,to).some(payLocked)){toast(t("monthLocked"));return}
 if(S.leaves.some(l=>l.emp===emp&&l.from<=to&&f<=l.to)){toast(t("leaveOverlap"));return}
 S.leaves.push({id:uid(),emp:emp,from:f,to:to,type:$("#lv4").value,reason:$("#lv5").value.trim(),by:me.id,at:Date.now()});
 log("leave",empN(emp)+" "+f+" → "+to+" "+$("#lv4").value);save();closeModal();render();
}
function leaveDel(id){
 const l=S.leaves.find(x=>x.id===id);if(!l)return;
 if(leaveMonths(l.from,l.to).some(payLocked)){toast(t("monthLocked"));return}
 if(!confirm(t("confirmDel")))return;
 S.leaves=S.leaves.filter(x=>x.id!==id);log("delete leave",empN(l.emp)+" "+l.from);save();render();
}

/* ---- penalties & advances ---- */
hrTabs.money=function(){
 const pen=S.penalties.slice().sort((a,b)=>a.date<b.date?1:-1),adv=S.advances.slice().sort((a,b)=>a.date<b.date?1:-1);
 $("#hrbody").innerHTML=`<div class="card"><div class="bar"><h3>${t("penalties")}</h3><button class="btn sm pri" onclick="moneyModal('pen')">${t("addPenalty")}</button></div><table><thead><tr><th>${t("empName")}</th><th>${t("date")}</th><th>${t("amount")}</th><th>${t("reasonLbl")}</th><th></th></tr></thead><tbody>${pen.map(p=>`<tr><td>${esc(empN(p.emp))}</td><td>${p.date}</td><td>${money(p.amount)}</td><td>${esc(p.reason||"")}</td><td><button class="btn sm" onclick="moneyDel('pen','${p.id}')">${t("delete")}</button></td></tr>`).join("")||'<tr><td colspan="5" class="muted">'+t("none")+"</td></tr>"}</tbody></table></div>${can("hr")?`<div class="card"><div class="bar"><h3>${t("bonuses")}</h3><button class="btn sm pri" onclick="bonusModal('')">${t("addBonus")}</button></div><table><thead><tr><th>${t("empName")}</th><th>${t("date")}</th><th>${t("amount")}</th><th>${t("reasonLbl")}</th><th></th></tr></thead><tbody>${S.bonuses.slice().sort((a,b)=>a.date<b.date?1:-1).map(p=>`<tr><td>${esc(empN(p.emp))}</td><td>${p.date}</td><td>${money(p.amount)}</td><td>${esc(p.reason||"")}</td><td><button class="btn sm" onclick="bonusModal('${p.id}')">${t("edit")}</button> <button class="btn sm" onclick="moneyDel('bon','${p.id}')">${t("delete")}</button></td></tr>`).join("")||'<tr><td colspan="5" class="muted">'+t("none")+"</td></tr>"}</tbody></table></div>`:""}<div class="card"><div class="bar"><h3>${t("advances")}</h3><button class="btn sm pri" onclick="moneyModal('adv')">${t("addAdvance")}</button></div><table><thead><tr><th>${t("empName")}</th><th>${t("date")}</th><th>${t("amount")}</th><th>${t("deductMonth")}</th><th>${t("reasonLbl")}</th><th></th></tr></thead><tbody>${adv.map(p=>`<tr><td>${esc(empN(p.emp))}</td><td>${p.date}</td><td>${money(p.amount)}</td><td>${p.deductMonth}</td><td>${esc(p.reason||"")}</td><td><button class="btn sm" onclick="moneyDel('adv','${p.id}')">${t("delete")}</button></td></tr>`).join("")||'<tr><td colspan="6" class="muted">'+t("none")+"</td></tr>"}</tbody></table></div>`;
};
function moneyModal(kind){
 modal(`<h3>${kind==="pen"?t("addPenalty"):t("addAdvance")}</h3><label>${t("empName")}<select id="mn1"><option value="">—</option>${S.employees.filter(e=>e.active).map(e=>`<option value="${e.id}">${esc(e.name)}</option>`).join("")}</select></label><div class="grid2" style="gap:8px"><label>${t("date")}<input type="date" id="mn2" value="${dayKey(Date.now())}"></label><label>${t("amount")}<input type="number" min="1" step="0.5" id="mn3"></label></div><label>${t("reasonLbl")}<input id="mn4"></label><div class="row"><button class="btn pri" onclick="saveMoney('${kind}')">${t("save")}</button><button class="btn" onclick="closeModal()">${t("cancel")}</button></div>`);
}
function saveMoney(kind){
 const emp=$("#mn1").value,d=$("#mn2").value,a=r2(num($("#mn3").value)),reason=$("#mn4").value.trim();
 if(!emp){toast(t("needEmp"));return}if(!d){toast(t("badDate"));return}if(!(a>0)){toast(t("badAmount"));return}
 if(kind==="pen"){
  if(payLocked(d.slice(0,7))){toast(t("monthLocked"));return}
  S.penalties.push({id:uid(),emp:emp,date:d,amount:a,reason:reason,by:me.id});log("penalty",empN(emp)+" "+a+" "+reason);
 }else{
  const dm=d.slice(0,7);if(payLocked(dm)){toast(t("monthLocked"));return}
  {const em=S.employees.find(x=>x.id===emp),cap=r2(em.wage*30*S.settings.advMaxPct/100),used=r2(S.advances.filter(x=>x.emp===emp&&x.deductMonth===dm).reduce((q,x)=>q+x.amount,0));if(used+a>cap+0.001){toast(t("advCap")+" "+money(Math.max(0,r2(cap-used))));return}}
  S.advances.push({id:uid(),emp:emp,date:d,amount:a,reason:reason,by:me.id,deductMonth:dm});log("advance",empN(emp)+" "+a+" → "+dm);
 }
 save();closeModal();render();
}
function moneyDel(kind,id){
 if(kind==="bon"&&!can("hr"))return;
 const list=kind==="pen"?S.penalties:kind==="bon"?S.bonuses:S.advances,r=list.find(x=>x.id===id);if(!r)return;
 const m=kind==="adv"?r.deductMonth:r.date.slice(0,7);if(payLocked(m)){toast(t("monthLocked"));return}
 if(!confirm(t("confirmDel")))return;
 if(kind==="pen")S.penalties=S.penalties.filter(x=>x.id!==id);else if(kind==="bon")S.bonuses=S.bonuses.filter(x=>x.id!==id);else S.advances=S.advances.filter(x=>x.id!==id);
 log("delete "+kind,empN(r.emp)+" "+r.amount);save();render();
}


function bonusModal(id){
 if(!can("hr"))return;
 const b=id?S.bonuses.find(x=>x.id===id):null;
 modal(`<h3>${b?t("editBonus"):t("addBonus")}</h3><label>${t("empName")}<select id="bn1">${b?"":'<option value="">—</option>'}${S.employees.filter(e=>e.active||(b&&b.emp===e.id)).map(e=>`<option value="${e.id}" ${b&&b.emp===e.id?"selected":""}>${esc(e.name)}</option>`).join("")}</select></label><div class="grid2" style="gap:8px"><label>${t("date")}<input type="date" id="bn2" value="${b?b.date:dayKey(Date.now())}"></label><label>${t("amount")}<input type="number" min="1" step="0.5" id="bn3" value="${b?b.amount:""}"></label></div><label>${t("reasonLbl")}<input id="bn4" value="${esc(b?b.reason:"")}"></label><div class="row"><button class="btn pri" onclick="saveBonus('${id||""}')">${t("save")}</button><button class="btn" onclick="closeModal()">${t("cancel")}</button></div>`);
}
function saveBonus(id){
 if(!can("hr"))return;
 const emp=$("#bn1").value,d=$("#bn2").value,a=r2(num($("#bn3").value)),reason=$("#bn4").value.trim();
 if(!emp){toast(t("needEmp"));return}if(!d){toast(t("badDate"));return}if(!(a>0)){toast(t("badAmount"));return}
 const old=id?S.bonuses.find(x=>x.id===id):null;
 if(payLocked(d.slice(0,7))||(old&&payLocked(old.date.slice(0,7)))){toast(t("monthLocked"));return}
 if(old){log("edit bonus",empN(emp)+" "+old.amount+" → "+a);Object.assign(old,{emp:emp,date:d,amount:a,reason:reason})}
 else{S.bonuses.push({id:uid(),emp:emp,date:d,amount:a,reason:reason,by:me.id});log("bonus",empN(emp)+" "+a+" "+reason)}
 save();closeModal();render();
}

/* ---- payroll ---- */
function payCalc(ym,e){
 let present=0,pl=0,absent=0,mins=0,offPaid=0;
 monthDays(ym).forEach(d=>{
  const a=(S.attendance[d]||{})[e.id],lv=leaveOn(e.id,d);
  if(a&&a.status==="present"){present++;if(a.out)mins+=durMin(a.in,a.out)}
  else if(lv&&lv.type==="paid")pl++;
  else if(a&&a.status==="absent")absent++;
  else if(isOffDay(e,d)&&!(lv&&lv.type!=="paid"))offPaid++;
 });
 const pen=S.penalties.filter(p=>p.emp===e.id&&p.date.slice(0,7)===ym),adv=S.advances.filter(p=>p.emp===e.id&&p.deductMonth===ym),bon=S.bonuses.filter(p=>p.emp===e.id&&p.date.slice(0,7)===ym);
 const gross=r2(e.wage*(present+pl+offPaid)),penT=r2(pen.reduce((s,p)=>s+p.amount,0)),advT=r2(adv.reduce((s,p)=>s+p.amount,0)),bonT=r2(bon.reduce((s,p)=>s+p.amount,0));
 return {emp:e.id,name:e.name,job:e.job||"",wage:e.wage,present:present,paidLeave:pl,offPaid:offPaid,absent:absent,hours:Math.round(mins/6)/10,gross:gross,bonus:bonT,pen:penT,adv:advT,net:r2(gross+bonT-penT-advT),bonList:bon.map(p=>({date:p.date,amount:p.amount,reason:p.reason})),penList:pen.map(p=>({date:p.date,amount:p.amount,reason:p.reason})),advList:adv.map(p=>({date:p.date,amount:p.amount,reason:p.reason}))};
}
function payLines(ym){return S.payrolls[ym]?S.payrolls[ym].lines:S.employees.map(e=>payCalc(ym,e)).filter((l,i)=>S.employees[i].active||l.present+l.paidLeave+(l.offPaid||0)>0)}
hrTabs.payroll=function(){
 const ym=HR.month,pr=S.payrolls[ym],lines=payLines(ym);
 const tot=k=>r2(lines.reduce((s,l)=>s+(l[k]||0),0));
 $("#hrbody").innerHTML=monthBar()+`<div class="card"><div class="bar"><h3>${t("t_payroll")} ${ym} ${pr?'<span class="tag ok">'+t("payApproved")+"</span>":""}</h3><div class="row" style="margin:0">${pr?(can("reset")?`<button class="btn sm" onclick="payReopen()">${t("payReopen")}</button>`:""):`<button class="btn sm ok" onclick="payApprove()">${t("payApprove")}</button>`}<button class="btn sm" onclick="payPrintSheet()">${t("printSheet")}</button></div></div><table style="min-width:900px"><thead><tr><th>${t("empName")}</th><th>${t("dailyWage")}</th><th>${t("payDays")}</th><th>${t("payPaidLeave")}</th><th>${t("payOff")}</th><th>${t("payAbsent")}</th><th>${t("payGross")}</th><th>${t("payBonus")}</th><th>${t("payPen")}</th><th>${t("payAdv")}</th><th>${t("payNet")}</th><th></th></tr></thead><tbody>${lines.map(l=>{const pd=pr&&pr.paid&&pr.paid[l.emp];return `<tr><td><b>${esc(l.name)}</b></td><td>${money(l.wage)}</td><td>${l.present}</td><td>${l.paidLeave}</td><td>${l.offPaid||0}</td><td>${l.absent}</td><td>${money(l.gross)}</td><td>${l.bonus?"+"+money(l.bonus):"–"}</td><td>${l.pen?"−"+money(l.pen):"–"}</td><td>${l.adv?"−"+money(l.adv):"–"}</td><td><b style="color:${l.net<0?"var(--bad)":"inherit"}">${money(l.net)}</b>${l.net<0?'<div class="muted">'+t("negNet")+"</div>":""}</td><td><button class="btn sm" onclick="paySlip('${l.emp}')">${t("paySlip")}</button> ${pr?(pd?'<span class="tag ok">'+t("payPaidTag")+"</span>":`<button class="btn sm ok" onclick="payPaid('${l.emp}')">${t("payMarkPaid")}</button>`):""}</td></tr>`}).join("")||'<tr><td colspan="12" class="muted">'+t("noEmployees")+"</td></tr>"}<tr><td><b>${t("payTotal")}</b></td><td></td><td></td><td></td><td></td><td></td><td><b>${money(tot("gross"))}</b></td><td>${money(tot("bonus"))}</td><td>${money(tot("pen"))}</td><td>${money(tot("adv"))}</td><td><b>${money(tot("net"))}</b></td><td></td></tr></tbody></table>${pr?'<div class="muted">'+t("approvedBy")+" "+esc((S.users.find(u=>u.id===pr.by)||{name:""}).name)+" • "+fDate(pr.at)+"</div>":""}</div>`;
};
function payApprove(){
 const ym=HR.month;if(S.payrolls[ym])return;
 if(ym>=dayKey(Date.now()).slice(0,7)&&!confirm(t("monthNotEnded")))return;
 S.payrolls[ym]={lines:payLines(ym),by:me.id,at:Date.now(),paid:{}};
 log("approve payroll",ym+" net "+r2(S.payrolls[ym].lines.reduce((s,l)=>s+l.net,0)));save();render();
}
function payReopen(){const ym=HR.month;if(!S.payrolls[ym]||!can("reset"))return;if(!confirm(t("confirmDel")))return;delete S.payrolls[ym];log("reopen payroll",ym);save();render()}
function payPaid(eid){const pr=S.payrolls[HR.month];if(!pr)return;pr.paid[eid]={at:Date.now(),by:me.id};log("payroll paid",empN(eid)+" "+HR.month);save();render()}
function payPrintSheet(){
 const ym=HR.month,lines=payLines(ym),tot=k=>r2(lines.reduce((s,l)=>s+(l[k]||0),0));
 printA4("<h1>"+esc(S.settings.venue)+"</h1><h2>"+t("t_payroll")+" – "+ym+"</h2><table><tr><th>"+t("empName")+"</th><th>"+t("dailyWage")+"</th><th>"+t("payDays")+"</th><th>"+t("payPaidLeave")+"</th><th>"+t("payOff")+"</th><th>"+t("payGross")+"</th><th>"+t("payBonus")+"</th><th>"+t("payPen")+"</th><th>"+t("payAdv")+"</th><th>"+t("payNet")+"</th></tr>"+lines.map(l=>"<tr><td>"+esc(l.name)+"</td><td>"+money(l.wage)+"</td><td>"+l.present+"</td><td>"+l.paidLeave+"</td><td>"+(l.offPaid||0)+"</td><td>"+money(l.gross)+"</td><td>"+money(l.bonus)+"</td><td>"+money(l.pen)+"</td><td>"+money(l.adv)+"</td><td><b>"+money(l.net)+"</b></td></tr>").join("")+"<tr><th>"+t("payTotal")+"</th><td></td><td></td><td></td><td></td><th>"+money(tot("gross"))+"</th><th>"+money(tot("bonus"))+"</th><th>"+money(tot("pen"))+"</th><th>"+money(tot("adv"))+"</th><th>"+money(tot("net"))+'</th></tr></table><div class="sig"><div>'+t("signStaff")+"</div><div>"+t("approvedBy")+"</div></div>");
}
function paySlip(eid){
 const ym=HR.month,l=payLines(ym).find(x=>x.emp===eid);if(!l)return;
 const r=(a,v)=>"<tr><th style=\"width:45%\">"+a+"</th><td>"+v+"</td></tr>";
 printA4("<h1>"+esc(S.settings.venue)+"</h1><h2>"+t("paySlip")+" – "+ym+"</h2><table>"+r(t("empName"),esc(l.name)+(l.job?" ("+esc(l.job)+")":""))+r(t("dailyWage"),money(l.wage))+r(t("payDays"),l.present)+r(t("payPaidLeave"),l.paidLeave)+r(t("payOff"),l.offPaid||0)+r(t("payAbsent"),l.absent)+r(t("payGross"),money(l.gross))+"</table><table>"+
  (l.bonList&&l.bonList.length?l.bonList.map(p=>r(t("payBonus")+" "+p.date+(p.reason?" – "+esc(p.reason):""),"+"+money(p.amount))).join(""):"")+(l.penList.length?l.penList.map(p=>r(t("payPen")+" "+p.date+(p.reason?" – "+esc(p.reason):""),"−"+money(p.amount))).join(""):"")+(l.advList.length?l.advList.map(p=>r(t("payAdv")+" ("+p.date+")"+(p.reason?" – "+esc(p.reason):""),"−"+money(p.amount))).join(""):"")+r(t("payNet"),"<b>"+money(l.net)+"</b>")+'</table><div class="sig"><div>'+t("signStaff")+"</div><div>"+t("approvedBy")+"</div></div>");
}

/* ---- settings: shifts ---- */
function hrCard(){
 const s=S.settings;
 return '<div class="card"><h3>'+t("hrSettings")+'</h3><div class="grid2">'+s.shifts.map((x,i)=>'<label>'+esc(shiftName(x))+" – "+t("startTime")+'<input type="time" id="hs'+i+'a" value="'+x.start+'"></label><label>'+esc(shiftName(x))+" – "+t("endTime")+'<input type="time" id="hs'+i+'b" value="'+x.end+'"></label>').join("")+'<label>'+t("hrGraceLbl")+'<input id="hg" type="number" min="0" value="'+s.hrGrace+'"></label><label>'+t("advMaxLbl")+'<input id="hadv" type="number" min="0" max="100" value="'+s.advMaxPct+'"></label></div><div class="row"><button class="btn pri" onclick="saveHrSettings()">'+t("save")+"</button></div></div>";
}
function saveHrSettings(){
 const s=S.settings,g=num($("#hg").value);
 for(let i=0;i<s.shifts.length;i++){if(isNaN(toMin($("#hs"+i+"a").value))||isNaN(toMin($("#hs"+i+"b").value))){toast(t("badTime"));return}}
 if(g<0){toast(t("badAge"));return}
 const hk=()=>{const o={hrGrace:s.hrGrace,advMaxPct:s.advMaxPct};s.shifts.forEach(x=>{o["s_"+x.id]=x.start+"–"+x.end});return o},bfH=hk(),LH={hrGrace:"grace (min)",advMaxPct:"advance max %"};s.shifts.forEach(x=>{LH["s_"+x.id]=(x.name&&(x.name[lang]||x.name.ar))||x.id});
 s.shifts.forEach((x,i)=>{x.start=$("#hs"+i+"a").value;x.end=$("#hs"+i+"b").value});s.hrGrace=g;{const ap=num($("#hadv").value);if(ap>=0&&ap<=100)s.advMaxPct=ap}
 log("hr settings",chgTxt(bfH,hk(),LH)||"no change");save();toast(t("saved"));render();
}
