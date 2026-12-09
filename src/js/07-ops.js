"use strict";
/* ============ Phase 6: safe pickup, inventory, maintenance ============ */
const phone4=gid=>String((G(gid)||{}).phone||"").replace(/\D/g,"").slice(-4);
const phone4s=gid=>phonesOf(G(gid)).map(p=>String(p).replace(/\D/g,"").slice(-4));
function pickupBlock(v){
 const ov=window._pkOv&&window._pkOv.id===v.id?window._pkOv:null;
 if(ov)return '<div class="alertbox soon">'+t("pkOvNote")+": "+esc((S.users.find(u=>u.id===ov.by)||{name:""}).name)+"</div>";
 return '<label>'+t("pkLbl")+'<input id="cpk" inputmode="numeric" maxlength="4" autocomplete="off" dir="ltr"></label><div class="row" style="margin:0 0 8px"><button class="btn sm" onclick="pickupOther()">'+t("pkOther")+"</button></div>";
}
function pickupOther(){
 const o=window._co;if(!o)return;
 needApproval(u=>{window._pkOv={id:o.id,by:u.id};log("pickup by other approved","#"+(S.visits.find(x=>x.id===o.id)||{}).rno);save();o.group?checkoutGroupModal(o.group,o.ts):checkoutModal(o.id,o.ts)},()=>o.group?checkoutGroupModal(o.group,o.ts):checkoutModal(o.id,o.ts));
}

/* ---- inventory ---- */
const tracked=p=>!!p.track;
const stockOf=p=>p.stock||0;
const isLow=p=>tracked(p)&&p.active&&stockOf(p)<=(p.min||0);
function stockMove(p,d,type,ref,note){const b=stockOf(p);p.stock=Math.max(0,b+d);const act=p.stock-b;S.stockLog.push({id:uid(),pid:p.id,d:act,after:p.stock,type:type,ref:ref||"",note:note||"",by:me?me.id:"",at:Date.now()});return act}
function stockClear(){
 if(!can("reset")||!S.stockLog.length)return;
 const n=S.stockLog.length;if(!confirm(t("stkClrConf").replace("#",n)))return;
 S.stockLog.length=0;log("stock log cleared",String(n));save();toast(t("stkClrDone"));render()}
function stockDeduct(inv){inv.lines.forEach(l=>{const p=l.pid&&S.products.find(x=>x.id===l.pid);if(p&&tracked(p)){const act=-stockMove(p,-l.qty,"sale","#"+inv.no,"");l.ded=act;if(l.ovBy&&act<l.qty){const lg=S.stockLog[S.stockLog.length-1];lg.note=t("ovAppr")+": "+(l.qty-act)}}})}
function stockRestore(inv){inv.lines.forEach(l=>{const p=l.pid&&S.products.find(x=>x.id===l.pid);if(p&&tracked(p)&&l.ded>0){stockMove(p,l.ded,"void","#"+inv.no);l.ded=0}})}
function stockRefund(inv,items){items.forEach(x=>{const l=inv.lines[x.k],p=l.pid&&S.products.find(z=>z.id===l.pid);if(p&&tracked(p)&&l.ded>0){const q=Math.min(x.q,l.ded);stockMove(p,q,"refund","#"+inv.no);l.ded-=q}})}
function cartStockOk(id,qty){const p=S.products.find(x=>x.id===id);return !p||!tracked(p)||qty<=(typeof itemsFree==="function"?itemsFree(p):stockOf(p))}
const MV={sale:"invSale",void:"invVoid",refund:"invRefund",in:"invIn",adj:"invAdj"};
views.inventory=function(){
 const rows=S.products.map(p=>{
  const st=!tracked(p)?'<span class="muted">'+t("invUntracked")+"</span>":stockOf(p)<=0?'<span class="tag soon">'+t("invOut")+"</span>":isLow(p)?'<span class="tag soon">'+t("invLow")+"</span>":'<span class="tag ok">'+t("invOk")+"</span>";
  return "<tr><td><b>"+esc(pname(p))+"</b></td><td>"+(tracked(p)?stockOf(p):"–")+"</td><td>"+(tracked(p)?p.min||0:"–")+"</td><td>"+st+'</td><td>'+(tracked(p)?'<button class="btn sm" onclick="stockModal(\''+p.id+'\',\'in\')">'+t("invReceive")+'</button> <button class="btn sm" onclick="stockModal(\''+p.id+'\',\'adj\')">'+t("invCount")+"</button> ":"")+'<button class="btn sm" onclick="trackModal(\''+p.id+'\')">'+t("edit")+"</button></td></tr>"}).join("");
 const lg=S.stockLog.slice(-30).reverse().map(m=>{const p=S.products.find(x=>x.id===m.pid);return "<tr><td>"+fTime(m.at)+"</td><td>"+esc(p?pname(p):"("+t("prodDeleted")+")")+"</td><td>"+t(MV[m.type]||"invAdj")+" "+esc(m.ref||"")+'</td><td dir="ltr">'+(m.d>0?"+":"")+m.d+"</td><td>"+m.after+"</td><td>"+esc(m.note||"")+"</td></tr>"}).join("");
 $("#view").innerHTML='<div class="bar"><h2>'+t("invTitle")+'</h2></div><div class="card"><table><thead><tr><th>'+t("name")+"</th><th>"+t("invStock")+"</th><th>"+t("invMin")+"</th><th>"+t("status")+"</th><th></th></tr></thead><tbody>"+rows+'</tbody></table></div><div class="card"><div class="bar"><h3>'+t("invLog")+"</h3>"+(can("reset")&&S.stockLog.length?'<button class="btn sm" onclick="stockClear()">'+t("stkClr")+"</button>":"")+"</div><table><thead><tr><th>"+t("time")+"</th><th>"+t("name")+"</th><th></th><th>±</th><th>"+t("invStock")+"</th><th>"+t("invNote")+"</th></tr></thead><tbody>"+(lg||'<tr><td colspan="6" class="muted">'+t("none")+"</td></tr>")+"</tbody></table></div>";
};
function trackModal(id){
 const p=S.products.find(x=>x.id===id);if(!p)return;
 modal("<h3>"+esc(pname(p))+'</h3><label class="opt"><input type="checkbox" id="tk1" '+(p.track?"checked":"")+"><span>"+t("invTrack")+'</span></label><div class="grid2" style="gap:8px"><label>'+t("invMin")+'<input id="tk2" type="number" min="0" value="'+(p.min||0)+'"></label>'+(p.track?"":"<label>"+t("invStock")+'<input id="tk3" type="number" min="0" value="0"></label>')+'</div><div class="row"><button class="btn pri" onclick="saveTrack(\''+id+'\')">'+t("save")+'</button><button class="btn" onclick="closeModal()">'+t("cancel")+"</button></div>");
}
function saveTrack(id){
 const p=S.products.find(x=>x.id===id);if(!p||!can("inventory"))return;
 const tk=$("#tk1").checked,min=Math.floor(num($("#tk2").value));if(!(min>=0)){toast(t("badAmount"));return}
 const wasT=!!p.track;p.track=tk;p.min=min;
 if(tk&&!wasT){p.stock=0;const q=$("#tk3")?Math.floor(num($("#tk3").value)):0;if(q>0)stockMove(p,q,"in","","initial")}
 log("inventory setup",pname(p)+" track "+tk+" min "+min);save();closeModal();render();
}
function stockModal(id,kind){
 const p=S.products.find(x=>x.id===id);if(!p)return;
 modal("<h3>"+esc(pname(p))+" – "+t(kind==="in"?"invReceive":"invCount")+'</h3><label>'+t(kind==="in"?"invQty":"invActual")+'<input id="sq" type="number" min="0" value="'+(kind==="in"?"":stockOf(p))+'"></label><label>'+t("invNote")+'<input id="sn"></label><div class="row"><button class="btn pri" onclick="saveStock(\''+id+"','"+kind+'\')">'+t("save")+'</button><button class="btn" onclick="closeModal()">'+t("cancel")+"</button></div>");
}
function saveStock(id,kind){
 const p=S.products.find(x=>x.id===id);if(!p||!can("inventory"))return;
 const q=Math.floor(num($("#sq").value)),note=$("#sn").value.trim();
 if(!(q>=0)||(kind==="in"&&q<=0)){toast(t("badAmount"));return}
 if(kind==="in")stockMove(p,q,"in","",note);
 else{const d=q-stockOf(p);if(d===0){closeModal();return}stockMove(p,d,"adj","",note)}
 log("stock "+kind,pname(p)+" "+q);save();closeModal();render();
}

/* ---- maintenance / fault reports ---- */
const FST={open:"fOpen",progress:"fProg",done:"fDone"};
views.maint=function(){
 const list=S.faults.slice().sort((a,b)=>(a.status==="done")-(b.status==="done")||b.at-a.at);
 const rows=list.map(f=>{
  const act=can("maintain")?(f.status==="open"?'<button class="btn sm" onclick="faultSet(\''+f.id+'\',\'progress\')">'+t("fSetProg")+"</button> ":"")+(f.status!=="done"?'<button class="btn sm ok" onclick="faultSet(\''+f.id+'\',\'done\')">'+t("fSetDone")+'</button> <button class="btn sm" onclick="faultStop(\''+f.id+'\')">'+t("fToggleStop")+"</button>":'<button class="btn sm" onclick="faultSet(\''+f.id+'\',\'open\')">'+t("fReopen")+"</button>"):"";
  return "<tr><td>#"+f.no+"</td><td><b>"+esc(f.item)+"</b><div class=\"muted\">"+esc(f.desc)+"</div>"+(f.note?'<div class="muted">'+t("fNote")+": "+esc(f.note)+"</div>":"")+"</td><td>"+(f.stopped&&f.status!=="done"?'<span class="tag soon">'+t("fStopped")+"</span> ":"")+'<span class="tag '+(f.status==="done"?"ok":"open")+'">'+t(FST[f.status])+"</span></td><td>"+fTime(f.at)+"<div class=\"muted\">"+t("fBy")+" "+esc((S.users.find(u=>u.id===f.by)||{name:""}).name)+"</div></td><td>"+act+"</td></tr>"}).join("");
 $("#view").innerHTML='<div class="bar"><h2>'+t("maintTitle")+'</h2></div>'+qcCard()+'<div class="card"><h3>'+t("fReport")+'</h3><div class="grid2" style="gap:8px"><label>'+t("fItem")+'<input id="fi"></label><label>'+t("fDesc")+'<input id="fd"></label></div><label class="opt"><input type="checkbox" id="fs"><span>'+t("fStopped")+'</span></label><div class="row"><button class="btn pri" onclick="faultAdd()">'+t("fSend")+'</button></div></div><div class="card"><table><thead><tr><th>#</th><th>'+t("fItem")+"</th><th>"+t("fStatus")+"</th><th>"+t("time")+"</th><th></th></tr></thead><tbody>"+(rows||'<tr><td colspan="5" class="muted">'+t("none")+"</td></tr>")+"</tbody></table></div>";
};
function faultAdd(){
 const item=$("#fi").value.trim(),desc=$("#fd").value.trim();
 if(!item||!desc){toast(t("fNeed"));return}
 S.faults.push({id:uid(),no:nextNo("fault"),item:item,desc:desc,stopped:$("#fs").checked,status:"open",note:"",by:me.id,at:Date.now()});
 log("fault report","#"+S.seq.fault+" "+item);save();render();
}
function faultSet(id,st){
 const f=S.faults.find(x=>x.id===id);if(!f||!can("maintain"))return;
 let note=f.note;
 if(st==="done"||st==="progress"){const n=prompt(t("fNote"),f.note||"");if(n!==null)note=n.trim()}
 f.status=st;f.note=note;f.updatedBy=me.id;f.updatedAt=Date.now();if(st==="done")f.stopped=false;
 log("fault "+st,"#"+f.no+" "+f.item);save();render();
}
function faultStop(id){const f=S.faults.find(x=>x.id===id);if(!f||!can("maintain"))return;f.stopped=!f.stopped;log("fault stop","#"+f.no+" "+f.stopped);save();render()}


/* ---- daily quality checklist ---- */
function qcCard(){
 const d=dayKey(Date.now()),lg=S.qcLogs[d]||{},items=S.qcItems.filter(x=>x.active),can_=can("maintain");
 return '<div class="card"><div class="bar"><h3>'+t("qcTitle")+" – "+d+" ("+items.filter(x=>lg[x.id]).length+"/"+items.length+')</h3>'+(can("settings")?'<button class="btn sm" onclick="qcModal()">'+t("qcManage")+"</button>":"")+'</div><table><tbody>'+items.map(x=>{const l=lg[x.id];return '<tr><td><label class="opt" style="margin:0"><input type="checkbox" '+(l?"checked ":"")+(can_?"":"disabled ")+'onchange="qcToggle(\''+x.id+'\')"><span>'+esc(x.name)+"</span></label></td><td>"+(l?fTime(l.at)+" – "+t("qcBy")+" "+esc((S.users.find(u=>u.id===l.by)||{name:""}).name):"")+"</td></tr>"}).join("")+"</tbody></table></div>";
}
function qcToggle(id){
 if(!can("maintain"))return;
 const d=dayKey(Date.now());S.qcLogs[d]=S.qcLogs[d]||{};
 if(S.qcLogs[d][id])delete S.qcLogs[d][id];else S.qcLogs[d][id]={by:me.id,at:Date.now()};
 log("quality check",id+" "+(S.qcLogs[d][id]?"done":"undone"));save();render();
}
function qcModal(){
 if(!can("settings"))return;
 modal("<h3>"+t("qcManage")+'</h3><div id="qcl">'+S.qcItems.map(qcRow).join("")+'</div><div class="row"><button class="btn sm" onclick="document.getElementById(\'qcl\').insertAdjacentHTML(\'beforeend\',qcRow({id:\'\',name:\'\',active:true}))">'+t("qcAdd")+'</button></div><div class="row"><button class="btn pri" onclick="qcSave()">'+t("save")+'</button><button class="btn" onclick="closeModal()">'+t("cancel")+"</button></div>");
}
const qcRow=x=>'<div class="row" style="margin:0 0 6px" data-id="'+x.id+'"><input class="qn" value="'+esc(x.name)+'"><label class="opt" style="margin:0"><input type="checkbox" class="qa" '+(x.active?"checked":"")+"><span>"+t("active")+"</span></label></div>";
function qcSave(){
 if(!can("settings"))return;
 const out=[];document.querySelectorAll("#qcl [data-id]").forEach(r=>{const n=r.querySelector(".qn").value.trim();if(!n)return;out.push({id:r.dataset.id||uid(),name:n,active:r.querySelector(".qa").checked})});
 S.qcItems=out;log("quality items edit",out.length);save();closeModal();render();
}

/* ---- alerts (present screen) ---- */
function p6Alerts(){
 let h="";
 const low=S.products.filter(isLow);
 if(low.length)h+='<div class="alertbox soon">📦 '+low.length+" "+t("invLowAlert")+": "+low.map(p=>esc(pname(p))+" ("+stockOf(p)+")").join("، ")+"</div>";
 if(can("settings")&&!(DB.meta&&DB.meta.lastDownload&&dayKey(DB.meta.lastDownload)===dayKey(Date.now())))h+='<div class="alertbox soon">💾 '+t("bkRemind")+' <button class="btn sm" onclick="bkDownload()">'+t("bkDownload")+"</button></div>"
 return h;
}
function p6Card(){
 return '<div class="card"><h3>'+t("p6Settings")+'</h3><label class="opt"><input type="checkbox" id="pkc" '+(S.settings.pickupCheck?"checked":"")+" onchange=\"S.settings.pickupCheck=this.checked;log('pickup setting',this.checked);save()\"><span>"+t("pkSetting")+"</span></label></div>";
}
