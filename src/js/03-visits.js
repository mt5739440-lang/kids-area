"use strict";
/* ============ present now ============ */
views.present=function(){
 $("#view").innerHTML='<div class="bar"><h2>'+t("present")+' <span id="cnt" class="badge"></span></h2>'+(can("entry")?'<button class="btn pri" onclick="go(\'entry\')">+ '+t("newEntry")+'</button>':"")+nfBtn()+'<input id="flt" style="max-width:340px" placeholder="'+t("searchHere")+'" oninput="presentRows()"></div><div id="alerts"></div><div class="card" style="overflow-x:auto"><table class="one"><thead><tr><th>#</th><th>'+t("child")+"</th><th>"+t("guardian")+"</th><th>"+t("phone")+"</th><th>"+t("plan")+"</th><th>"+t("checkIn")+"</th><th>"+t("timeLeft")+'</th><th></th></tr></thead><tbody id="rows"></tbody></table></div>';
 presentRows();
};
const regByName=v=>{const u=S.users.find(x=>x.id===v.cashier);return u?u.name:""};
function presentRows(){
 const body=document.getElementById("rows");if(!body||view!=="present")return;
 const q=norm((document.getElementById("flt")||{}).value||"");const now=Date.now();
 let list=S.visits.filter(v=>v.status==="in");
 const all=list.length;
 if(q)list=list.filter(v=>[C(v.childId).name,G(v.guardianId).name,phonesTxt(G(v.guardianId)),String(v.rno)].some(x=>norm(x).includes(q)));
 list.sort((a,b)=>{const ia=info(a,now),ib=info(b,now);const ka=ia.state==="open"?1e9+a.checkIn:ia.left,kb=ib.state==="open"?1e9+b.checkIn:ib.left;return ka-kb});
 let soon=0,over=0;
 S.visits.filter(v=>v.status==="in").forEach(v=>{const s=info(v,now).state;if(s==="soon")soon++;if(s==="over")over++});
 document.getElementById("cnt").textContent=all;
 document.getElementById("alerts").innerHTML=(over?'<div class="alertbox over">⚠ '+over+" "+t("overN")+"</div>":"")+(soon?'<div class="alertbox soon">⏰ '+soon+" "+t("soonN")+"</div>":"")+partyReminderHTML()+p6Alerts();
 body.innerHTML=list.length?list.map(v=>{
  const i=info(v,now);let cell;
  if(i.state==="open")cell='<span class="tag open">'+t("open")+" • "+fDur(i.el)+"</span>";
  else if(i.state==="over")cell='<span class="tag over">'+t("late")+" "+fDur(i.left)+"</span>";
  else cell='<span class="tag '+i.state+'">'+fDur(i.left)+"</span>";
  if(v.pausedAt)cell='<span class="tag soon">⏸ '+t("vPaused")+"</span> "+cell;
  const g=G(v.guardianId);
  return "<tr><td>"+v.rno+"</td><td><b>"+esc(C(v.childId).name)+"</b>"+(C(v.childId).notes?'<div class="muted">'+esc(C(v.childId).notes)+"</div>":"")+(v.note?'<div class="muted vnote">📝 '+esc(v.note)+"</div>":"")+"</td><td>"+esc(g.name)+"</td><td dir=\"ltr\">"+esc(phonesTxt(g))+"</td><td>"+esc(pn(v))+(v.prepaid?' <span class="badge">'+t("paidTag")+"</span>":"")+(v.payMode==="pkg"?' <span class="badge">'+t("pkgTag")+"</span>":"")+"</td><td>"+fTime(v.checkIn)+"</td><td>"+cell+(vItems(v).length?' <span class="badge">🍽 '+money(vItemsTot(v))+"</span>":"")+'</td><td><div class="acts"><button class="btn ok sm" onclick="checkoutModal(\''+v.id+"')\">"+t("doCheckout")+'</button> '+(can("checkout")?(v.pausedAt?'<button class="btn sm" onclick="visitResume(\''+v.id+"')\">▶ "+t("vResume")+'</button> ':'<button class="btn sm" onclick="visitPause(\''+v.id+"')\">⏸ "+t("vPause")+'</button> '):"")+(can("pos")?'<button class="btn sm" onclick="visitItemsModal(\''+v.id+"')\">🍽</button> ":"")+'<button class="btn sm" onclick="waVisit(\''+v.id+"')\">💬</button>"+(S.visits.filter(x=>x.status==="in"&&x.guardianId===v.guardianId).length>1?' <button class="btn sm" title="'+esc(t("grpExit"))+'" aria-label="'+esc(t("grpExit"))+'" onclick="checkoutGroupModal(\''+v.guardianId+"')\">👥 ×"+S.visits.filter(x=>x.status==="in"&&x.guardianId===v.guardianId).length+"</button>":"")+"</div></td></tr>";
 }).join(""):'<tr><td colspan="9" class="muted">'+t("noneInside")+"</td></tr>";
}
window._md=0;["mousedown","touchstart"].forEach(e=>document.addEventListener(e,()=>{window._md=1},true));["mouseup","touchend","touchcancel"].forEach(e=>document.addEventListener(e,()=>{setTimeout(()=>{window._md=0},80)},true));
setInterval(()=>{if(me&&view==="present"&&!window._md)presentRows()},1000);

/* ============ new check-in ============ */
function defPlanId(){const st=S.settings,p=st&&st.defPlan&&st.plans.find(x=>x.id===st.defPlan&&x.type==="fixed");return p?p.id:null}
let E={g:null,kids:[],plan:null,print:true,note:"",pay:"exit"};
function resetE(){E={g:null,kids:[],plan:null,print:true,note:"",pay:"exit"}}
views.entry=function(){entryRender()};
function entryRender(){
 const g=E.g?S.guardians.find(x=>x.id===E.g):null;
 const kids=g?S.children.filter(c=>c.guardianId===g.id):[];
 const inside=id=>insideAny(id);
 let left='<div class="card"><h3>1. '+t("guardian")+"</h3>";
 if(!g){left+='<input id="es" placeholder="'+t("searchGuardian")+'" oninput="entrySearch(this.value)" autofocus><div id="eres"></div><div class="row"><button class="btn pri" onclick="guardianModal(\'\',id=>{pickGuardian(id)})">'+t("newGuardian")+"</button></div>"}
 else{
  left+='<div class="line"><b>'+esc(g.name)+'</b><span dir="ltr">'+esc(phonesTxt(g))+'</span></div>'+(g.notes?'<div class="muted">'+esc(g.notes)+"</div>":"")+acctLine(g.id)+'<div class="row"><button class="btn sm" onclick="E.g=null;E.kids=[];entryRender()">'+t("changeGuardian")+"</button></div><h4>"+t("selectChildren")+"</h4>"+
  kids.map(c=>{const ins=inside(c.id),on=E.kids.includes(c.id);return '<label class="opt '+(on?"on":"")+(ins?" dis":"")+'"><input type="checkbox" '+(on?"checked":"")+(ins?" disabled":"")+' onchange="toggleKid(\''+c.id+'\')"><span><b>'+esc(c.name)+"</b> • "+c.age+" "+t("years")+(ins?' <span class="badge">'+t("inside")+"</span>":"")+(c.notes?'<div class="muted">'+esc(c.notes)+"</div>":"")+"</span></label>"}).join("")+
  '<div class="row"><button class="btn sm" onclick="childModal(\''+g.id+"','',id=>{E.kids.push(id);entryRender()})\">"+t("addChild")+"</button></div>";
 }
 left+="</div>";
 const pl=S.settings.plans.filter(x=>x.type!=="open");
 if(!S.settings.plans.some(x=>x.id===E.plan))E.plan=defPlanId();
 let sum=0;const n=E.kids.length;const p=pl.find(x=>x.id===E.plan);if(p&&p.type==="fixed"&&E.pay!=="pkg")sum=p.price*n;if(p&&p.type==="open"&&E.pay==="now")E.pay="exit";if(E.pay==="pkg"&&(!g||!pkgAvail(g.id)))E.pay="exit";
 let right='<div class="card"><h3>2. '+t("choosePlan")+"</h3>"+pl.map(x=>'<label class="opt '+(E.plan===x.id?"on":"")+'"><input type="radio" name="pl" '+(E.plan===x.id?"checked":"")+' onchange="E.plan=\''+x.id+'\';entryRender()"><span><b>'+esc(x.name[lang])+"</b> • "+(x.type==="fixed"?fMin(x.minutes)+" • "+money(x.price):money(x.rate)+" "+t("perHalf"))+"</span></label>").join("")+
  '<h4>'+t("payWhen")+'</h4><label class="opt '+(E.pay==="now"?"on":"")+(p&&p.type==="open"?" dis":"")+'"><input type="radio" name="pw" '+(E.pay==="now"?"checked":"")+(p&&p.type==="open"?" disabled":"")+' onchange="E.pay=\'now\';entryRender()"><span>'+t("payNow")+'</span></label><label class="opt '+(E.pay==="exit"?"on":"")+'"><input type="radio" name="pw" '+(E.pay==="exit"?"checked":"")+' onchange="E.pay=\'exit\';entryRender()"><span>'+t("payLater")+'</span></label>'+(g&&pkgAvail(g.id)>0?'<label class="opt '+(E.pay==="pkg"?"on":"")+'"><input type="radio" name="pw" '+(E.pay==="pkg"?"checked":"")+' onchange="E.pay=\'pkg\';entryRender()"><span>'+t("payPkg")+" ("+fMin(pkgAvail(g.id))+")</span></label>":"")+
  '<label>'+t("visitNote")+'<input id="en" value="'+esc(E.note)+'" oninput="E.note=this.value"></label>'+
  '<label class="opt" style="margin-top:6px"><input type="checkbox" '+(E.print?"checked":"")+' onchange="E.print=this.checked"><span>'+t("printReceipt")+"</span></label>"+
  (sum?'<div class="line"><span>'+t("total")+'</span><span class="tot">'+money(sum)+"</span></div>":"")+
  '<button class="btn pri big" onclick="submitEntry()">'+t("confirmEntry")+"</button></div>";
 const nIn=S.visits.filter(v=>v.status==="in").length;
 $("#view").innerHTML='<div class="bar"><h2>'+t("newEntry")+'</h2><button class="btn" onclick="go(\'present\')">'+t("present")+" ("+nIn+")</button></div>"+'<div class="grid2">'+left+right+"</div>";
}
function guardianMatches(q){
 q=norm(q);if(!q)return [];
 return S.guardians.filter(g=>norm(g.name).includes(q)||norm(phonesTxt(g)).includes(q)||S.children.some(c=>c.guardianId===g.id&&norm(c.name).includes(q))).slice(0,8);
}
function entrySearch(q){
 const r=guardianMatches(q);
 $("#eres").innerHTML=!norm(q)?"":r.length?r.map(g=>'<div class="res" onclick="pickGuardian(\''+g.id+'\')"><b>'+esc(g.name)+'</b> <span dir="ltr" class="muted">'+esc(phonesTxt(g))+"</span><div class=\"muted\">"+S.children.filter(c=>c.guardianId===g.id).map(c=>esc(c.name)+(insideAny(c.id)?" 🟢":"")).join("، ")+"</div></div>").join(""):'<div class="muted">'+t("none")+"</div>";
}
function pickGuardian(id){
 E.g=id;const kids=S.children.filter(c=>c.guardianId===id&&!insideAny(c.id));
 E.kids=kids.length===1?[kids[0].id]:[];entryRender();
}
function toggleKid(id){const i=E.kids.indexOf(id);if(i>=0)E.kids.splice(i,1);else E.kids.push(id);entryRender()}
function submitEntry(){
 if(!E.g){toast(t("needGuardian"));return}
 if(!E.kids.length){toast(t("needKids"));return}
 const plan=S.settings.plans.find(p=>p.id===E.plan);if(!plan){toast(t("needPlan"));return}
 if(E.kids.some(id=>insideAny(id))){toast(t("inside"));return}
 const mk=()=>{const now=Date.now(),grp=uid(),rno=nextNo("receipt");return E.kids.map(id=>mkVisit(S,id,plan,now,grp,rno,me.id,E.note))};
 if(E.pay==="now"&&plan.type==="fixed"){
  if(!requireShift())return;
  const lines=E.kids.map(id=>({type:"visit",name:plan.name[lang]+" – "+C(id).name,qty:1,price:plan.price}));
  payOpen({title:t("payEntryTitle"),lines:lines,gid:E.g,print:false,onDone:inv=>commitEntry(mk(),inv)});
 }else{const vs=mk();if(E.pay==="pkg"&&pkgAvail(E.g)>0)vs.forEach(v=>{v.payMode="pkg"});commitEntry(vs,null)}
}
function commitEntry(vs,inv){
 if(inv){vs.forEach(v=>{v.prepaid=true;v.invoiceId=inv.id});inv.visitIds=vs.map(v=>v.id)}
 vs.forEach(v=>S.visits.push(v));
 log("check-in","#"+vs[0].rno+" "+vs.map(v=>C(v.childId).name).join(", ")+" / "+G(vs[0].guardianId).name+(inv?" (paid, invoice #"+inv.no+")":"")+(vs[0].payMode==="pkg"?" (package)":""));save();
 if(E.print)printHTML(receiptEntry(vs));
 toast(t("entryDone"));resetE();view="present";render();
}

/* ============ guardian & child forms ============ */
let _cb=null;
function normPhone(p){return norm(p).replace(/[\s\-()]/g,"")}
function phonesOf(g){return [g&&g.phone].concat((g&&g.morePhones)||[]).filter(Boolean)}
function phonesTxt(g){return phonesOf(g).join(" / ")}
function parsePhones(txt,primary){const out=[];String(txt||"").split(/[,\u060C;\u061B\n]/).forEach(x=>{const p=normPhone(x);if(p&&p!==primary&&out.indexOf(p)<0)out.push(p)});return out}
function guardianModal(gid,cb){
 const g=gid?S.guardians.find(x=>x.id===gid):null;_cb=cb||null;
 modal("<h3>"+(g?t("editGuardian"):t("newGuardian"))+'</h3><label>'+t("guardianName")+'<input id="gn" value="'+esc(g?g.name:"")+'"></label><label>'+t("phone")+'<input id="gp" inputmode="tel" dir="ltr" value="'+esc(g?g.phone:"")+'"></label><label>'+t("morePhones")+'<input id="gp2" inputmode="tel" dir="ltr" value="'+esc(g?(g.morePhones||[]).join(", "):"")+'"></label><label>'+t("notes")+'<input id="gnote" value="'+esc(g?g.notes:"")+'"></label>'+
 (g?"":"<h4>"+t("firstChild")+'</h4><label>'+t("childName")+'<input id="cn"></label><label>'+t("age")+'<input id="ca" type="number" min="0" max="17"></label><label>'+t("notes")+'<input id="cnote"></label>')+
 (g?loyGBlock(gid):"")+'<div class="row"><button class="btn pri" onclick="saveGuardian(\''+(gid||"")+'\')">'+t("save")+'</button><button class="btn" onclick="closeModal()">'+t("cancel")+"</button>"+(g&&can("reset")?'<button class="btn bad" onclick="guardianErase(\''+gid+'\')">'+t("eraseBtn")+"</button>":"")+"</div>");
}
/* ============ حذف بيانات عميل نهائيًا (عند طلبه أو انتهاء الغرض) ============ */
function eraseTxt(str,words,rep){if(typeof str!=="string"||!str)return str;let o=str;words.forEach(w=>{if(w&&w.length>=2)o=o.split(w).join(rep)});return o}
function guardianErase(gid){
 if(!can("reset"))return;
 const g=S.guardians.find(x=>x.id===gid);if(!g)return;
 const kids=S.children.filter(c=>c.guardianId===gid),kidIds=kids.map(c=>c.id);
 if(S.visits.some(v=>v.status==="in"&&(v.guardianId===gid||kidIds.indexOf(v.childId)>=0))){toast(t("eraseInside"));return}
 const bal=(S.balances&&S.balances[gid])||0,subs=(S.subs||[]).filter(x=>x.gid===gid&&x.status==="active"&&x.remaining>0&&x.expiresAt>Date.now());
 if(!confirm(t("eraseSure")+(bal>0||subs.length?"\n\n"+t("eraseBal"):"")))return;
 if(!confirm(t("eraseSure2")+"\n"+g.name))return;
 const words=[g.name].concat(kids.map(c=>c.name),phonesOf(g)),rep=t("erasedName");
 syncOut();
 const states=DB.branches.map(b=>DB.byBranch[b.id]).filter(Boolean);
 states.forEach(b=>{
  (b.invoices||[]).forEach(inv=>{(inv.lines||[]).forEach(l=>{l.name=eraseTxt(l.name,words,rep)});if(inv.gid===gid)delete inv.gid;if(inv.note)inv.note=eraseTxt(inv.note,words,rep)});
  (b.bookings||[]).forEach(bk=>{if(bk.gid===gid||(bk.phone&&phonesOf(g).indexOf(bk.phone)>=0)){bk.name=rep;bk.phone="";bk.child="";bk.note="";delete bk.gid;if(bk.notes)bk.notes=""}});
  (b.visits||[]).forEach(v=>{if(v.note)v.note=eraseTxt(v.note,words,rep);if(v.lateNote)v.lateNote=eraseTxt(v.lateNote,words,rep)});
  (b.audit||[]).forEach(a=>{a.details=eraseTxt(a.details,words,rep)});
  (b.refunds||[]).forEach(r=>{if(r.reason)r.reason=eraseTxt(r.reason,words,rep)});
  (b.invoices||[]).forEach(inv=>{if(inv.disc&&inv.disc.reason)inv.disc.reason=eraseTxt(inv.disc.reason,words,rep)});
  (b.bookings||[]).forEach(bk=>{if(bk.cancel&&bk.cancel.reason)bk.cancel.reason=eraseTxt(bk.cancel.reason,words,rep)});
 });
 S.guardians=S.guardians.filter(x=>x.id!==gid);
 S.children=S.children.filter(c=>c.guardianId!==gid);
 S.subs=(S.subs||[]).filter(x=>x.gid!==gid);
 if(S.balances)delete S.balances[gid];
 S.walletTx=(S.walletTx||[]).filter(x=>x.gid!==gid&&x.g!==gid);
 S.loyaltyTx=(S.loyaltyTx||[]).filter(x=>x.gid!==gid);
 S.couponUses=(S.couponUses||[]).filter(x=>x.gid!==gid);
 try{KV.del(BKKEY)}catch(e){}
 log("erase customer","#"+gid);save();closeModal();toast(t("eraseDone"));render();
}
function validAge(a){return Number.isInteger(a)&&a>=0&&a<=17}
function saveGuardian(gid){
 const name=$("#gn").value.trim(),phone=normPhone($("#gp").value),more=parsePhones($("#gp2")?$("#gp2").value:"",phone);
 if(!name){toast(t("needName"));return}
 if(!/^\+?\d{8,15}$/.test(phone)||more.some(p=>!/^\+?\d{8,15}$/.test(p))){toast(t("badPhone"));return}
 if(S.guardians.some(x=>x.id!==gid&&[phone].concat(more).some(p=>phonesOf(x).indexOf(p)>=0))){toast(t("dupPhone"));return}
 let id=gid;
 if(gid){const g=S.guardians.find(x=>x.id===gid);g.name=name;g.phone=phone;g.morePhones=more;g.notes=$("#gnote").value.trim();log("edit guardian",name)}
 else{
  const cn=$("#cn").value.trim(),ca=parseInt(norm($("#ca").value),10);
  if(!cn){toast(t("needName"));return}if(!validAge(ca)){toast(t("badAge"));return}
  id=uid();S.guardians.push({id:id,name:name,phone:phone,morePhones:more,notes:$("#gnote").value.trim()});
  S.children.push({id:uid(),guardianId:id,name:cn,age:ca,notes:$("#cnote").value.trim()});log("new guardian",name+" / "+cn);
 }
 save();closeModal();const cb=_cb;_cb=null;if(cb)cb(id);else render();
}
function childModal(gid,cid,cb){
 const c=cid?S.children.find(x=>x.id===cid):null;_cb=cb||null;
 modal("<h3>"+(c?t("editChild"):t("addChild"))+'</h3><label>'+t("childName")+'<input id="cn" value="'+esc(c?c.name:"")+'"></label><label>'+t("age")+'<input id="ca" type="number" min="0" max="17" value="'+(c?c.age:"")+'"></label><label>'+t("notes")+'<input id="cnote" value="'+esc(c?c.notes:"")+'"></label><div class="row"><button class="btn pri" onclick="saveChild(\''+gid+"','"+(cid||"")+'\')">'+t("save")+'</button><button class="btn" onclick="closeModal()">'+t("cancel")+"</button></div>");
}
function saveChild(gid,cid){
 const name=$("#cn").value.trim(),age=parseInt(norm($("#ca").value),10);
 if(!name){toast(t("needName"));return}if(!validAge(age)){toast(t("badAge"));return}
 let id=cid;
 if(cid){const c=S.children.find(x=>x.id===cid);c.name=name;c.age=age;c.notes=$("#cnote").value.trim()}
 else{id=uid();S.children.push({id:id,guardianId:gid,name:name,age:age,notes:$("#cnote").value.trim()})}
 log(cid?"edit child":"new child",name);save();closeModal();const cb=_cb;_cb=null;if(cb)cb(id);else render();
}
views.guardians=function(){
 $("#view").innerHTML='<div class="bar"><h2>'+t("guardians")+'</h2><div class="row"><input id="gq" style="max-width:300px" placeholder="'+t("searchGuardian")+'" oninput="PG.gd=0;guardianRows()"><button class="btn pri" onclick="guardianModal(\'\')">'+t("newGuardian")+'</button>'+(can("reports")?'<button class="btn" onclick="gcXlsx()">'+t("rpXlsx")+'</button><button class="btn" onclick="gcPdf()">'+t("rpPdf")+'</button>':"")+'</div></div><div id="grows"></div>';
 guardianRows();
};

/* ============ check-out ============ */
function checkoutModal(id,ts){
 const v=S.visits.find(x=>x.id===id);if(!v||v.status!=="in")return;
 const now=ts||Date.now(),c=calc(v,now),pk=c.pkg;
 window._co={id:id,ts:now,c:c,prep:!!v.prepaid};
 const open=v.planType==="open";
 modal("<h3>"+t("exitTitle")+" – "+esc(C(v.childId).name)+'</h3><div class="muted">'+esc(G(v.guardianId).name)+" • "+t("rcptNo")+" "+v.rno+"</div><hr>"+
  '<div class="line"><span>'+t("checkIn")+"</span><span>"+fTime(v.checkIn)+'</span></div><div class="line"><span>'+t("checkOut")+"</span><span>"+fTime(now)+'</span></div><div class="line"><span>'+t("duration")+"</span><span>"+fMin(c.el)+'</span></div><div class="line"><span>'+t("plan")+"</span><span>"+esc(pn(v))+"</span></div>"+
  (open?'<div class="line"><span>'+t("openUnits")+"</span><span>"+c.units+"</span></div>":"")+
  (pk?'<div class="line"><span>'+t("fromPackage")+"</span><span>"+fMin(pk.use)+"</span></div>"+(pk.extra?'<div class="line"><span>'+t("extraTime")+"</span><span>"+fMin(pk.extra)+" • "+money(c.base)+"</span></div>":""):(c.sugBase!==undefined&&!v.prepaid&&c.late===0?('<label>'+t("priceEdit")+" ("+money(v.price)+')<input id="cbp" type="number" min="0" step="0.5" value="'+c.sugBase+'" oninput="coUpdate()" '+(can("discount")?"":"disabled")+'></label>'+(c.sugBase<v.price?'<div class="muted">'+t("earlyHint")+" "+esc(c.sugName)+" • "+money(c.sugBase)+"</div>":"")):'<div class="line"><span>'+t("planPrice")+(v.prepaid?" ("+t("paidTag")+")":"")+'</span><span id="cbase">'+money(c.base)+"</span></div>"))+
  (open||c.late===0?"":'<div class="line"><span>'+t("lateMin")+"</span><span>"+fMin(c.late)+'</span></div><div class="line"><span>'+t("suggestedFee")+"</span><span>"+money(c.sug)+"</span></div>"+
   '<label>'+t("lateFee")+'<input id="cfee" type="number" min="0" step="0.5" value="'+c.sug+'" oninput="coUpdate()" '+(can("late")?"":"disabled")+'></label>')+
  (vItems(v).length?vItems(v).map(x=>'<div class="line"><span>'+esc(x.name)+(x.qty>1?" ×"+x.qty:"")+"</span><span>"+money(x.qty*x.price)+"</span></div>").join(""):"")+(S.settings.pickupCheck?pickupBlock(v):"")+'<div class="line"><span>'+t("dueNow")+'</span><span class="tot" id="ctot">'+money((v.prepaid?0:(c.sugBase!==undefined?c.sugBase:c.base))+(open?0:c.sug)+vItemsTot(v))+'</span></div><label class="opt"><input type="checkbox" id="cpr" checked><span>'+t("printReceipt")+'</span></label><div class="row"><button class="btn ok" onclick="confirmCheckout()">'+t("confirmExit")+'</button><button class="btn" onclick="checkoutModal(\''+id+'\')">'+t("refreshTime")+'</button><button class="btn" onclick="closeModal()">'+t("cancel")+"</button></div>");
}
/* ============ طلبات الكافتيريا على زيارة الطفل: تُسجَّل أثناء الزيارة وتُحاسَب عند الخروج مع الوقت ============ */
const vItems=v=>v.items||[];
const vItemsTot=v=>r2(vItems(v).reduce((a,x)=>a+x.qty*x.price,0));
function itemsReserved(pid){return S.visits.filter(v=>v.status==="in").reduce((a,v)=>a+vItems(v).filter(x=>x.pid===pid).reduce((b,x)=>b+x.qty,0),0)}
function itemsFree(p){return tracked(p)?stockOf(p)-itemsReserved(p.id):1e9}
function vItemsLines(v){return vItems(v).map(x=>({type:x.cat||"cafe",name:x.name+" – "+C(v.childId).name,qty:x.qty,price:x.price,pid:x.pid}))}
let VI={cat:"all"};
function visitItemsModal(vid){
 const v=S.visits.find(x=>x.id===vid);if(!v||v.status!=="in")return;
 if(!can("pos")){toast(t("noPerm"));return}
 const its=vItems(v),prods=S.products.filter(p=>p.active&&(VI.cat==="all"||p.cat===VI.cat)&&itemsFree(p)>0);
 modal("<h3>"+t("kidOrders")+" – "+esc(C(v.childId).name)+'</h3><div class="muted">'+t("kidOrdersNote")+"</div><hr>"+
  (its.length?its.map(x=>'<div class="line"><span>'+esc(x.name)+'</span><span><button class="btn sm" onclick="visitItemQty(\''+vid+"','"+x.id+'\',-1)">−</button> <b>'+x.qty+'</b> <button class="btn sm" onclick="visitItemQty(\''+vid+"','"+x.id+'\',1)">+</button> '+money(x.qty*x.price)+"</span></div>").join("")+'<div class="line"><span>'+t("total")+'</span><span class="tot">'+money(vItemsTot(v))+'</span></div><div class="row"><button class="btn sm bad" onclick="visitItemsCancel(\''+vid+'\')">'+t("kidCancelAll")+"</button></div>":'<div class="muted">'+t("kidNoOrders")+"</div>")+
  '<div class="row">'+pcatBtns(VI.cat,"VI.cat='@';visitItemsModal('"+vid+"')")+'</div><div class="pgrid" style="margin-top:8px">'+(prods.length?prods.map(p=>'<button class="pbtn" onclick="visitItemAdd(\''+vid+"','"+p.id+'\')"><b>'+esc(pname(p))+"</b><span>"+money(p.price)+"</span></button>").join(""):'<div class="muted">'+t("none")+"</div>")+'</div><div class="row"><button class="btn pri" onclick="closeModal();render()">'+t("done")+"</button></div>");
}
function visitItemAdd(vid,pid){
 const v=S.visits.find(x=>x.id===vid),p=S.products.find(x=>x.id===pid);if(!v||v.status!=="in"||!p||!can("pos"))return;
 if(itemsFree(p)<1){toast(t("noStock"));return}
 v.items=vItems(v);const x=v.items.find(z=>z.pid===pid);
 if(x)x.qty++;else v.items.push({id:uid(),pid:pid,name:pname(p),cat:p.cat,qty:1,price:p.price,by:me.id,at:Date.now()});
 log("child order","#"+v.rno+" "+pname(p));save();visitItemsModal(vid);
}
function visitItemsCancel(vid){
 const v=S.visits.find(x=>x.id===vid);if(!v||v.status!=="in"||!can("pos"))return;
 const its=vItems(v);if(!its.length)return;
 if(!confirm(t("kidCancelConf")+"\n"+its.map(x=>x.name+" × "+x.qty).join("\n")+"\n"+t("total")+": "+money(vItemsTot(v))))return;
 log("child orders cancelled","#"+v.rno+" "+its.map(x=>x.name+"×"+x.qty).join(", ")+" = "+vItemsTot(v));
 v.items=[];save();toast(t("kidCancelDone"));visitItemsModal(vid);render();
}
function visitItemQty(vid,iid,d){
 const v=S.visits.find(x=>x.id===vid);if(!v||v.status!=="in"||!can("pos"))return;
 const x=vItems(v).find(z=>z.id===iid);if(!x)return;
 if(d>0){const p=S.products.find(z=>z.id===x.pid);if(p&&itemsFree(p)<1){toast(t("noStock"));return}}
 x.qty+=d;if(x.qty<=0){v.items=v.items.filter(z=>z!==x);log("child order removed","#"+v.rno+" "+x.name)}
 save();visitItemsModal(vid);
}
function coBase(){const e=$("#cbp");if(!e)return window._co.c.base;const n=parseFloat(norm(e.value));return isFinite(n)&&n>=0?n:0}
function coFee(){const e=$("#cfee");if(!e)return 0;const n=parseFloat(norm(e.value));return isFinite(n)&&n>=0?n:0}
function coUpdate(){
 const o=window._co,c=o.c,fee=coFee();$("#ctot").textContent=money((o.prep?0:coBase())+fee+vItemsTot(S.visits.find(x=>x.id===o.id)||{}));
 
}
function confirmCheckout(){
 const o=window._co,v=S.visits.find(x=>x.id===o.id);if(!v||v.status!=="in")return;
 const c=o.c,open=v.planType==="open",fee=open?0:coFee();
 const note="";
 let pk=null;
 if(S.settings.pickupCheck){
  const ov=window._pkOv&&window._pkOv.id===v.id?window._pkOv:null;
  if(ov)pk={other:true,approvedBy:ov.by};
  else{const typed=norm(($("#cpk")||{}).value||"").replace(/\D/g,"");if(typed.length!==4||phone4s(v.guardianId).indexOf(typed)<0){toast(t("pkBad"));log("pickup mismatch","#"+v.rno);save();return}pk={ok:true}}
 }
  const pr=$("#cpr").checked,lines=[],base=(!v.prepaid&&!c.pkg&&c.sugBase!==undefined)?coBase():c.base;
 if(!v.prepaid){
  if(c.pkg){if(c.base>0)lines.push({type:"visit",name:t("extraTime")+" – "+C(v.childId).name,qty:1,price:c.base})}
  else if(base>0)lines.push({type:"visit",name:pn(v)+" – "+C(v.childId).name,qty:1,price:base});
 }
 if(fee>0)lines.push({type:"late",name:t("late")+" – "+C(v.childId).name,qty:1,price:fee});
 vItemsLines(v).forEach(l=>lines.push(l));
 const fin=inv=>{
  v.itemsTotal=vItemsTot(v);
  pauseEnd(v,o.ts);v.checkOut=o.ts;v.status="out";v.pickup=pk;window._pkOv=null;v.outBy=me.id;v.lateMin=c.late;v.suggestedFee=c.sug;v.lateFee=fee;v.lateNote=note;
  if(open){v.price=c.base;v.units=c.units}else if(!v.prepaid&&!c.pkg&&base!==v.price){v.priceOrig=v.price;v.price=base}
  if(c.pkg&&c.pkg.use>0){pkgDeduct(v.guardianId,c.pkg.use,v.id);v.pkgMins=c.pkg.use}
  v.total=base+fee;
  if(inv){v.exitInvoiceId=inv.id;inv.visitIds=[v.id]}
  log("check-out","#"+v.rno+" "+C(v.childId).name+" total "+v.total+(base!==c.base?" (price "+base+" vs plan "+c.base+")":"")+(c.pkg?" (package "+c.pkg.use+" min)":"")+(fee!==c.sug?" (fee "+fee+" vs suggested "+c.sug+")":""));save();toast(t("exitDone"));render();
 };
 closeModal();
 if(!lines.length){fin(null);if(pr)printHTML(receiptExit(v));return}
 if(!requireShift())return;
 payOpen({title:t("exitTitle")+" – "+C(v.childId).name,lines:lines,gid:v.guardianId,print:pr,onDone:fin,invId:"co_"+v.id});
}

/* ---- group check-out: all of one guardian's children in a single payment ---- */
function groupCalcs(vs,now){
 let avail=0;const gid=vs[0].guardianId;avail=pkgAvail(gid);
 return vs.map(v=>{const c=calc(v,now);
  if(c.pkg){const use=Math.min(c.pkg.mins,avail);avail-=use;const extra=c.pkg.mins-use;c.pkg={mins:c.pkg.mins,use:use,extra:extra};c.base=r2(extra/30*openRate())}
  return {v:v,c:c}});
}
function checkoutGroupModal(gid,ts){
 const vs=S.visits.filter(x=>x.status==="in"&&x.guardianId===gid).sort((a,b)=>a.checkIn-b.checkIn);
 if(vs.length<2){if(vs[0])checkoutModal(vs[0].id,ts);return}
 const now=ts||Date.now(),items=groupCalcs(vs,now);
 window._co={id:vs[0].id,group:gid,ts:now,items:items,prep:false,c:items[0].c};
 const rows=items.map((it,i)=>{const v=it.v,c=it.c,open=v.planType==="open";
  let priceHtml;
  if(c.pkg)priceHtml='<div class="line"><span>'+t("fromPackage")+"</span><span>"+fMin(c.pkg.use)+(c.pkg.extra?" + "+fMin(c.pkg.extra)+" • "+money(c.base):"")+"</span></div>";
  else if(c.sugBase!==undefined&&!v.prepaid&&c.late===0)priceHtml='<label>'+t("priceEdit")+" ("+money(v.price)+')<input id="gbp'+i+'" type="number" min="0" step="0.5" value="'+c.sugBase+'" oninput="grpUpdate()" '+(can("discount")?"":"disabled")+'></label>';
  else priceHtml='<div class="line"><span>'+t("planPrice")+(v.prepaid?" ("+t("paidTag")+")":"")+"</span><span>"+money(v.prepaid?0:c.base)+"</span></div>";
  const feeHtml=(open||c.late===0)?"":'<div class="line"><span>'+t("lateMin")+"</span><span>"+fMin(c.late)+'</span></div><label>'+t("lateFee")+'<input id="gfee'+i+'" type="number" min="0" step="0.5" value="'+c.sug+'" oninput="grpUpdate()" '+(can("late")?"":"disabled")+"></label>";
  const itHtml=vItems(v).map(x=>'<div class="line"><span>'+esc(x.name)+(x.qty>1?" ×"+x.qty:"")+"</span><span>"+money(x.qty*x.price)+"</span></div>").join("");
  return '<div class="card" style="margin:0 0 8px"><b>'+esc(C(v.childId).name)+'</b> <span class="muted">#'+v.rno+" • "+esc(pn(v))+" • "+fMin(c.el)+"</span>"+priceHtml+feeHtml+itHtml+"</div>"}).join("");
 modal("<h3>"+t("grpTitle")+" – "+esc(G(gid).name)+'</h3><div class="muted">'+t("checkOut")+": "+fTime(now)+"</div><hr>"+rows+(S.settings.pickupCheck?pickupBlock(vs[0]):"")+'<div class="line"><span>'+t("grpTotal")+'</span><span class="tot" id="gtot"></span></div><label class="opt"><input type="checkbox" id="cpr" checked><span>'+t("printReceipt")+'</span></label><div class="row"><button class="btn ok" onclick="confirmGroupCheckout()">'+t("confirmExit")+'</button><button class="btn" onclick="checkoutGroupModal(\''+gid+'\')">'+t("refreshTime")+'</button><button class="btn" onclick="closeModal()">'+t("cancel")+"</button></div>");
 grpUpdate();
}
function grpVals(){
 return window._co.items.map((it,i)=>{const v=it.v,c=it.c,open=v.planType==="open";
  const be=$("#gbp"+i),fe=$("#gfee"+i),pn_=e=>{const n=parseFloat(norm(e.value));return isFinite(n)&&n>=0?n:0};
  const base=(!v.prepaid&&!c.pkg&&c.sugBase!==undefined)?(be?pn_(be):c.sugBase):c.base;
  const fee=open?0:(fe?pn_(fe):0);
  return {v:v,c:c,base:base,fee:fee,charged:(v.prepaid?0:base)+fee+vItemsTot(v)};
 });
}
function grpUpdate(){const e=$("#gtot");if(e)e.textContent=money(grpVals().reduce((s,x)=>s+x.charged,0))}
function confirmGroupCheckout(){
 const o=window._co;if(!o||!o.group)return;
 const vals=grpVals();if(vals.some(x=>x.v.status!=="in"))return;
 const first=vals[0].v;let pk=null;
 if(S.settings.pickupCheck){
  const ov=window._pkOv&&window._pkOv.id===first.id?window._pkOv:null;
  if(ov)pk={other:true,approvedBy:ov.by};
  else{const typed=norm(($("#cpk")||{}).value||"").replace(/\D/g,"");if(typed.length!==4||phone4s(first.guardianId).indexOf(typed)<0){toast(t("pkBad"));log("pickup mismatch","#"+first.rno);save();return}pk={ok:true}}
 }
 const pr=$("#cpr").checked,lines=[];
 vals.forEach(x=>{const v=x.v,c=x.c,nm=C(v.childId).name;
  if(!v.prepaid){
   if(c.pkg){if(c.base>0)lines.push({type:"visit",name:t("extraTime")+" – "+nm,qty:1,price:c.base})}
   else if(x.base>0)lines.push({type:"visit",name:pn(v)+" – "+nm,qty:1,price:x.base});
  }
  if(x.fee>0)lines.push({type:"late",name:t("late")+" – "+nm,qty:1,price:x.fee});
  vItemsLines(v).forEach(l=>lines.push(l));
 });
 const fin=inv=>{
  vals.forEach(x=>{const v=x.v,c=x.c,open=v.planType==="open";
   pauseEnd(v,o.ts);v.checkOut=o.ts;v.status="out";v.pickup=pk;v.outBy=me.id;v.lateMin=c.late;v.suggestedFee=c.sug;v.lateFee=x.fee;v.lateNote="";
   if(open){v.price=c.base;v.units=c.units}else if(!v.prepaid&&!c.pkg&&x.base!==v.price){v.priceOrig=v.price;v.price=x.base}
   if(c.pkg&&c.pkg.use>0){pkgDeduct(v.guardianId,c.pkg.use,v.id);v.pkgMins=c.pkg.use}
   v.total=x.base+x.fee;v.itemsTotal=vItemsTot(v);
   if(inv)v.exitInvoiceId=inv.id;
   log("check-out","#"+v.rno+" "+C(v.childId).name+" total "+v.total+" (group)");
  });
  window._pkOv=null;
  if(inv)inv.visitIds=vals.map(x=>x.v.id);
  save();toast(t("exitDone"));render();
 };
 closeModal();
 if(!lines.length){fin(null);if(pr)printHTML(receiptExitGroup(vals.map(x=>x.v),null));return}
 if(!requireShift())return;
 payOpen({title:t("grpTitle")+" – "+G(first.guardianId).name,lines:lines,gid:first.guardianId,print:pr,onDone:fin,invId:"co_"+vals.map(x=>x.v.id).sort().join("_"),customPrint:inv=>printHTML(receiptExitGroup(vals.map(x=>x.v),inv))});
}

/* ============ WhatsApp click-to-chat (no API, nothing sent automatically) ============ */
const WA_DEF={
 soon:["مرحبًا {guardian}، تنبيه من {venue}: متبقي {left} على وقت {child}. موعد الانتهاء {until}.","Hello {guardian}, {venue}: {left} left for {child}. Ends at {until}."],
 over:["مرحبًا {guardian}، تنبيه من {venue}: انتهى وقت {child} منذ {late}. برجاء الحضور لاستلامه.","Hello {guardian}, {venue}: {child}'s time ended {late} ago. Please come to pick up."],
 in:["مرحبًا {guardian}، تم تسجيل دخول {child} في {venue} الساعة {time}. شكرًا لكم.","Hello {guardian}, {child} checked in at {venue} at {time}. Thank you."],
 out:["مرحبًا {guardian}، تم تسجيل خروج {child} من {venue} الساعة {time}. الإجمالي {total}. شكرًا لزيارتكم.","Hello {guardian}, {child} checked out of {venue} at {time}. Total {total}. Thank you."],
 party:["مرحبًا {guardian}، تذكير بحفلة {child} في {venue} يوم {date} الساعة {time}. المتبقي للدفع {due}.","Hello {guardian}, reminder: {child}'s party at {venue} on {date} at {time}. Remaining {due}."],
 pkg:["مرحبًا {guardian}، رصيد باقتكم في {venue}: {hours}. صالحة حتى {until}.","Hello {guardian}, your package balance at {venue}: {hours}. Valid until {until}."]
};
function waTpl(k){const c=S.settings.wa&&S.settings.wa[k];return c&&c.trim()?c:WA_DEF[k][lang==="ar"?0:1]}
function waFill(k,v){let x=waTpl(k);Object.keys(v).forEach(n=>{x=x.split("{"+n+"}").join(v[n]==null?"":v[n])});return x}
function waNum(p){
 let d=String(p||"").replace(/[^\d+]/g,"").replace(/^\+/,"").replace(/^00/,"");
 if(/^0\d{9,10}$/.test(d))d="20"+d.slice(1);
 else if(/^1\d{9}$/.test(d))d="20"+d;
 return /^\d{10,15}$/.test(d)?d:"";
}
function waOpen(phone,text){
 const n=waNum(phone);if(!n){toast(t("waNoPhone"));return}
 log("whatsapp","+"+n);save();
 window.open("https://wa.me/"+n+"?text="+encodeURIComponent(text),"_blank","noopener");
}
function waVars(g,extra){return Object.assign({guardian:g?g.name:"",venue:S.settings.venue},extra||{})}
function waVisit(id){
 const v=S.visits.find(x=>x.id===id);if(!v)return;
 const g=G(v.guardianId),c=C(v.childId),now=Date.now();let k,x={child:c.name};
 if(v.status==="out"){k="out";x.time=fTime(v.checkOut);x.total=money(v.total||0)}
 else{
  const i=info(v,now);
  if(i.state==="over"){k="over";x.late=fMin(Math.abs(i.left)/60)}
  else if(i.state==="open"){k="in";x.time=fTime(v.checkIn)}
  else{k="soon";x.left=fMin(i.left/60);x.until=fTime(v.checkIn+v.minutes*60000+(v.pausedMs||0))}
 }
 waOpen(phonesOf(g)[0],waFill(k,waVars(g,x)));
}
function waBooking(id){
 const b=S.bookings.find(x=>x.id===id);if(!b)return;
 waOpen(b.phone,waFill("party",waVars({name:b.name},{child:b.child,date:b.date,time:t12(b.start),due:money(bkDue(b))})));
}
function waGuardianPkg(gid){
 const g=G(gid),subs=activeSubs(gid);
 if(!subs.length){toast("—");return}
 const mins=subs.reduce((s,x)=>s+x.remaining,0),exp=Math.min.apply(null,subs.map(x=>x.expiresAt));
 waOpen(phonesOf(g)[0],waFill("pkg",waVars(g,{hours:fMin(mins),until:fDate(exp)})));
}
function waCard(){
 if(!can("settings"))return "";
 const ks=["soon","over","in","out","party","pkg"];
 return '<div class="card"><h3>'+t("waCardT")+'</h3><div class="muted">'+t("waCardHelp")+"</div>"+ks.map(k=>'<label>'+t("wn_"+k)+'<textarea id="wat_'+k+'" rows="2">'+esc(waTpl(k))+"</textarea></label>").join("")+'<div class="row"><button class="btn pri" onclick="waSave()">'+t("save")+'</button><button class="btn" onclick="waReset()">'+t("waReset")+"</button></div></div>";
}
function waSave(){
 if(!can("settings"))return;
 const o={};["soon","over","in","out","party","pkg"].forEach(k=>{const v=($("#wat_"+k)||{}).value||"";if(v.trim()&&v.trim()!==WA_DEF[k][lang==="ar"?0:1])o[k]=v.trim()});
 const bfW=S.settings.wa||{},chW=["soon","over","in","out","party","pkg"].filter(k=>(bfW[k]||"")!==(o[k]||""));S.settings.wa=o;log("whatsapp templates",chW.length?"changed: "+chW.join(", "):"no change");save();toast(t("waSaved"));render();
}
function waReset(){if(!can("settings"))return;S.settings.wa={};log("whatsapp templates","reset to default");save();toast(t("waSaved"));render()}

/* ============ visits & daily report ============ */
let hDay=null;
views.history=function(){
 if(!hDay)hDay=dayKey(Date.now());
 const vs=S.visits.filter(v=>dayKey(v.checkIn)===hDay).sort((a,b)=>b.checkIn-a.checkIn);
 const outs=S.visits.filter(v=>v.status==="out"&&dayKey(v.checkOut)===hDay);
 const invs=S.invoices.filter(i=>!i.void&&dayKey(i.createdAt)===hDay),refs=S.refunds.filter(r=>dayKey(r.at)===hDay);const rev=invs.reduce((s,i)=>s+invRevenue(i),0)-refs.reduce((s,r)=>s+r.a,0),fees=outs.reduce((s,v)=>s+v.lateFee,0),discs=invs.reduce((s,i)=>s+i.disc.amount,0),tps=invs.reduce((s,i)=>s+invTopup(i),0),pks=invs.reduce((s,i)=>s+i.lines.filter(l=>l.type==="package").length,0),pty=invs.reduce((s,i)=>s+i.lines.filter(l=>l.type==="party").reduce((a,l)=>a+l.total,0),0);
 const avg=outs.length?outs.reduce((s,v)=>s+(v.checkOut-v.checkIn-(v.pausedMs||0))/60000,0)/outs.length:0;
 const pgH=pgClamp("his",vs.length);
 (window._hT||$("#view")).innerHTML='<div class="bar"><h2>'+t("history")+'</h2><input type="date" id="hd" style="max-width:200px" value="'+hDay+'" onchange="hDay=this.value;PG.his=0;render()"></div><div class="kpis"><div class="kpi">'+t("entries")+"<b>"+vs.length+'</b></div><div class="kpi">'+t("exits")+"<b>"+outs.length+'</b></div><div class="kpi">'+t("revenue")+"<b>"+money(rev)+'</b></div><div class="kpi">'+t("lateFees")+"<b>"+money(fees)+'</b></div><div class="kpi">'+t("avgDur")+"<b>"+fMin(avg)+'</b></div><div class="kpi">'+t("discounts")+"<b>"+money(discs)+'</b></div><div class="kpi">'+t("pkgSold")+"<b>"+pks+'</b></div><div class="kpi">'+t("partyPay")+"<b>"+money(pty)+"</b></div></div>"+
 '<div class="card"><table><thead><tr><th>#</th><th>'+t("child")+"</th><th>"+t("guardian")+"</th><th>"+t("plan")+"</th><th>"+t("checkIn")+"</th><th>"+t("checkOut")+"</th><th>"+t("lateFees")+"</th><th>"+t("total")+"</th><th>"+t("cashier")+"</th><th>"+t("status")+"</th><th></th></tr></thead><tbody>"+
 (vs.length?vs.slice(pgH.from,pgH.from+AUD_PS).map(v=>{const u=S.users.find(x=>x.id===v.cashier);return "<tr><td>"+v.rno+"</td><td>"+esc(C(v.childId).name)+"</td><td>"+esc(G(v.guardianId).name)+"</td><td>"+esc(pn(v))+"</td><td>"+fTime(v.checkIn)+"</td><td>"+(v.checkOut?fTime(v.checkOut):"–")+"</td><td>"+(v.lateFee?money(v.lateFee):"–")+"</td><td>"+(v.status==="out"?money(v.total):"–")+"</td><td>"+esc(u?u.name:"")+'</td><td><span class="tag '+(v.status==="in"?"ok":"open")+'">'+(v.status==="in"?t("in"):t("out"))+'</span></td><td><button class="btn sm" onclick="reprint(\''+v.id+"')\">"+t("reprint")+'</button> <button class="btn sm" onclick="waVisit(\''+v.id+"')\">💬</button></td></tr>"}).join(""):'<tr><td colspan="11" class="muted">'+t("none")+"</td></tr>")+"</tbody></table>"+(vs.length>AUD_PS?'<div class="muted" style="text-align:center;margin-top:8px">'+pgInfo(pgH.from,vs.length)+"</div>":"")+pgPager("his",pgH.cur,pgH.pages)+"</div>";
};
function reprint(id){
 const v=S.visits.find(x=>x.id===id);if(!v)return;
 if(v.status==="out"){
  /* إن وُجدت فاتورة الخروج نعيد طباعتها كما صدرت (بخصوماتها وتفاصيل المجموعة)، وإلا إيصال الخروج البسيط */
  const inv=v.exitInvoiceId&&S.invoices.find(x=>x.id===v.exitInvoiceId);
  if(inv){const vs=(inv.visitIds||[]).map(x=>S.visits.find(y=>y.id===x)).filter(Boolean);
   printHTML(vs.length>1?receiptExitGroup(vs,inv):receiptInvoice(inv))}
  else printHTML(receiptExit(v))}
 else printHTML(receiptEntry(S.visits.filter(x=>x.group===v.group)));
}

/* ============ users ============ */
views.usersBody=function(){
 (window._hT||$("#view")).innerHTML='<div class="bar"><h2>'+t("users")+'</h2><button class="btn pri" onclick="userModal(\'\')">'+t("addUser")+'</button></div><div class="card"><table><thead><tr><th>'+t("name")+"</th><th>"+t("role")+"</th><th>"+t("userBranch")+"</th><th>"+t("active")+"</th><th></th></tr></thead><tbody>"+
 S.users.map(u=>"<tr><td>"+esc(u.name)+"</td><td>"+t(ROLES[u.role])+"</td><td>"+(u.branch==="all"?t("allBranches"):esc(branchName(u.branch)))+"</td><td>"+(u.active?"✔":"✘")+'</td><td><button class="btn sm" onclick="userModal(\''+u.id+"')\">"+t("edit")+"</button>"+(can("users")&&u.id!==me.id&&!(u.role==="admin"&&me.role!=="admin")?' <button class="btn sm bad" onclick="userDelete(\''+u.id+"')\">"+t("userDel")+"</button>":"")+"</td></tr>").join("")+"</tbody></table></div>";
};
function userModal(id){
 const u=id?S.users.find(x=>x.id===id):null;
 if(u&&u.role==="admin"&&me.role!=="admin"){toast("—");return}
 const roles=Object.keys(ROLES).filter(r=>r!=="admin"||me.role==="admin");
 modal("<h3>"+(u?t("edit"):t("addUser"))+'</h3><label>'+t("name")+'<input id="un" value="'+esc(u?u.name:"")+'"></label><label>'+t("pin4")+'<input id="up" inputmode="numeric" maxlength="4" value="" placeholder="'+(u?"••••":"")+'" autocomplete="off"></label><label>'+t("role")+'<select id="ur">'+roles.map(r=>'<option value="'+r+'" '+(u&&u.role===r?"selected":"")+">"+t(ROLES[r])+"</option>").join("")+'</select></label><label>'+t("userBranch")+'<select id="ub"><option value="all" '+(u&&u.branch==="all"?"selected":"")+">"+t("allBranches")+"</option>"+DB.branches.map(b=>'<option value="'+b.id+'" '+((u?u.branch===b.id:b.id===CUR)?"selected":"")+">"+esc(b.name)+"</option>").join("")+'</select></label><label class="opt"><input type="checkbox" id="ua" '+(!u||u.active?"checked":"")+(u&&u.id===me.id?" disabled":"")+"><span>"+t("active")+'</span></label>'+userPermBlock(u)+'<div class="row"><button class="btn pri" onclick="saveUser(\''+(id||"")+'\')">'+t("save")+'</button><button class="btn" onclick="closeModal()">'+t("cancel")+"</button></div>");
}
function saveUser(id){
 const name=$("#un").value.trim(),pin=norm($("#up").value);
 const keepPin=!!id&&pin==="";
 if(!name){toast(t("needName"));return}if(!keepPin&&!/^\d{4}$/.test(pin)){toast(t("badPin"));return}
 if(!keepPin&&S.users.some(x=>x.id!==id&&pinOk(x,pin))){toast(t("dupPin"));return}
 const role=$("#ur").value,act=$("#ua").checked,br=$("#ub").value;
 if((role==="cashier"||role==="supervisor")&&br==="all"){toast(t("needBranch"));return}
 let chg="";const upm=userPermRead(role);
 if(id){const u=S.users.find(x=>x.id===id),o={r:u.role,b:u.branch,a:u.active,p:JSON.stringify(u.perms||{})};u.name=name;if(!keepPin)pinSet(u,pin);u.role=role;u.branch=br;if(u.id!==me.id)u.active=act;
  if(upm!==undefined){if(upm)u.perms=upm;else delete u.perms}
  chg=(o.p!==JSON.stringify(u.perms||{})?" perms "+o.p+"→"+JSON.stringify(u.perms||{}):"")+(o.r!==u.role?" role "+o.r+"→"+u.role:"")+(o.b!==u.branch?" branch "+o.b+"→"+u.branch:"")+(o.a!==u.active?(u.active?" activated":" deactivated"):"")+(keepPin?"":" PIN changed")}
 else{const nu={id:uid(),name:name,role:role,active:act,branch:br};if(upm)nu.perms=upm;pinSet(nu,pin);S.users.push(nu)}
 log(id?"edit user":"new user",name+" ("+role+")"+chg);save();closeModal();render();
}

/* ============ settings ============ */
views.settings=function(){
 const tabs=[["general","settingsGeneral",can("settings")],["users","users",can("users")],["branches","brTitle",can("branches")],["backup","bkTitle",can("settings")],["audit","audit",can("audit")]].filter(x=>x[2]);
 if(!tabs.length){$("#view").innerHTML="";return}
 if(!window._st||!tabs.some(x=>x[0]===window._st))window._st=tabs[0][0];
 $("#view").innerHTML='<div class="row" style="margin:0 0 12px">'+tabs.map(x=>'<button class="btn '+(window._st===x[0]?"pri":"")+'" onclick="window._st=\''+x[0]+'\';render()">'+t(x[1])+"</button>").join("")+'</div><div id="sthost"></div>';
 window._hT=$("#sthost");try{({general:views.settingsBody,users:views.usersBody,branches:views.branchesBody,backup:views.backupBody,audit:views.auditBody})[window._st]()}finally{window._hT=null}
};
views.settingsBody=function(){
 const s=S.settings;
 (window._hT||$("#view")).innerHTML="<h2>"+t("settings")+'</h2><div class="grid2"><div class="card"><label>'+t("venue")+'<input id="sv" value="'+esc(s.venue)+'"></label><label>'+t("branch")+'<input id="sb" value="'+esc(s.branch)+'"></label><label>'+t("graceMin")+'<input id="sg" type="number" min="0" value="'+s.graceMin+'"></label><label>'+t("alertMin")+'<input id="sa" type="number" min="1" value="'+s.alertMin+'"></label><label>'+t("lateFeePer15")+'<input id="sl" type="number" min="0" step="0.5" value="'+s.lateFeePer15+'"></label></div><div class="card"><h3>'+t("plansTitle")+"</h3>"+
 s.plans.map(p=>p.type==="fixed"?'<div class="grid2"><label>'+esc(p.name[lang])+" – "+t("minutes")+'<input type="number" min="5" id="pm_'+p.id+'" value="'+p.minutes+'"></label><label>'+t("price")+'<input type="number" min="0" step="0.5" id="pp_'+p.id+'" value="'+p.price+'"></label></div>':'<label>'+t("openRate")+'<input type="number" min="0" step="0.5" id="pr_'+p.id+'" value="'+p.rate+'"></label>').join("")+
 '<label>'+t("defPlan")+'<select id="sdp"><option value="">'+t("defPlanNone")+"</option>"+s.plans.filter(p=>p.type==="fixed").map(p=>'<option value="'+p.id+'" '+(s.defPlan===p.id?"selected":"")+">"+esc(p.name[lang])+"</option>").join("")+'</select></label><div class="muted">'+t("defPlanNote")+'</div>'+
 '</div></div>'+productsCard()+packagesCard()+couponsCard()+partyCard()+hrCard()+p6Card()+'<div class="row"><button class="btn pri" onclick="saveSettings()">'+t("save")+"</button>"+(can("reset")?'<button class="btn bad" onclick="resetDemo()">'+t("resetDemo")+"</button>":"")+'</div><p class="muted">'+t("dataNote")+"</p>";
};
/* ---- audit: what exactly changed (old → new) ---- */
const _fv=v=>v===undefined||v===null||v===""?"—":typeof v==="boolean"?(v?"✔":"✘"):typeof v==="object"?JSON.stringify(v):String(v);
function chgTxt(a,b,L){L=L||{};return Object.keys(b).filter(k=>JSON.stringify(a[k])!==JSON.stringify(b[k])).map(k=>(L[k]||k)+": "+_fv(a[k])+" → "+_fv(b[k])).join(" | ")}
function saveSettings(){
 const s=S.settings,n=id=>parseFloat(norm($(id).value));
 const g=n("#sg"),a=n("#sa"),l=n("#sl");
 if(![g,a,l].every(x=>isFinite(x)&&x>=0)){toast(t("badAge"));return}
 const np=[];
 for(const p of s.plans){
  if(p.type==="fixed"){const m=n("#pm_"+p.id),pr=n("#pp_"+p.id);if(!(m>0)||!(pr>=0)){toast(t("badAge"));return}np.push([p,{minutes:m,price:pr}])}
  else{const r=n("#pr_"+p.id);if(!(r>=0)){toast(t("badAge"));return}np.push([p,{rate:r}])}
 }
 const snapS=()=>{const o={venue:s.venue,branch:s.branch,graceMin:s.graceMin,alertMin:s.alertMin,lateFeePer15:s.lateFeePer15,defPlan:s.defPlan||""};s.plans.forEach(p=>{o["m_"+p.id]=p.minutes;o["p_"+p.id]=p.price;o["r_"+p.id]=p.rate});return o},bfS=snapS(),LS={venue:lang==="ar"?"اسم المكان":"Venue name",branch:lang==="ar"?"اسم الفرع":"Branch name",graceMin:lang==="ar"?"مهلة السماح (دقيقة)":"Grace (min)",alertMin:lang==="ar"?"التنبيه قبل النهاية (دقيقة)":"Alert before end (min)",lateFeePer15:t("lateFeePer15")};
 LS.defPlan=t("defPlan");
 s.plans.forEach(p=>{const nm=(p.name&&(p.name[lang]||p.name.ar))||p.id;LS["m_"+p.id]=nm+" ("+t("minutes")+")";LS["p_"+p.id]=nm+" ("+t("price")+")";LS["r_"+p.id]=nm+" ("+t("rate")+")"});
 s.venue=$("#sv").value.trim()||s.venue;s.branch=$("#sb").value.trim()||s.branch;s.graceMin=g;s.alertMin=a;s.lateFeePer15=l;
 np.forEach(x=>Object.assign(x[0],x[1]));s.defPlan=$("#sdp")?$("#sdp").value:s.defPlan;if(!s.defPlan)delete s.defPlan;
 log("settings",chgTxt(bfS,snapS(),LS)||"no change");save();toast(t("saved"));render();
}
function resetDemo(){if(SY.on){toast(t("resetSync"));return}if(!confirm(t("resetSure")))return;DB=freshDB();BLK={};blkSave();CUR="b1";S=compose(CUR);migrate(S);syncOut();me=null;try{sessionStorage.removeItem("ls_branch")}catch(e){}try{sessionStorage.removeItem("ls_user")}catch(e){}save();render()}

/* ============ audit ============ */
views.audit=function(){
 const list=S.audit.slice().sort((a,b)=>b.ts-a.ts).slice(0,200);
 $("#view").innerHTML="<h2>"+t("audit")+'</h2><div class="card"><table><thead><tr><th>'+t("time")+"</th><th>"+t("user")+"</th><th>"+t("action")+"</th><th>"+t("details")+"</th></tr></thead><tbody>"+
 list.map(a=>"<tr><td>"+fDate(a.ts)+" "+fTime(a.ts)+"</td><td>"+esc(a.user)+"</td><td>"+esc(a.action)+"</td><td>"+esc(a.details)+"</td></tr>").join("")+"</tbody></table></div>";
};
