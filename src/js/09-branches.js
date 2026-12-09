"use strict";
/* ============ Phase 8: branches, backups, audit ============ */
function branchName(id){return (DB.branches.find(b=>b.id===id)||{name:id}).name}
function branchBadge(){
 if(DB.branches.length<2)return "";
 if(can("branches"))return '<select class="brsel" onchange="switchBranch(this.value)" title="'+t("branchLbl")+'">'+DB.branches.map(b=>'<option value="'+b.id+'" '+(b.id===CUR?"selected":"")+">"+esc(b.name)+"</option>").join("")+"</select>";
 return '<span class="who">'+esc(branchName(CUR))+"</span>";
}
function switchBranch(id){
 if(!can("branches")||id===CUR||!DB.branches.some(b=>b.id===id))return;
 log("leave branch",branchName(CUR)+" → "+branchName(id));save();
 closeModal();enterBranch(id);log("enter branch",branchName(id));save();render();
}
function insideAny(cid){return allVisits().some(v=>v.status==="in"&&v.childId===cid)}
function allVisits(){syncOut();return DB.branches.reduce((a,b)=>a.concat(DB.byBranch[b.id].visits||[]),[])}
function withBranch(id,fn){syncOut();const keep=S,tmp=compose(id);migrate(tmp);S=tmp;try{return fn()}finally{S=keep}}

/* ---- branches tab (settings) ---- */
views.branchesBody=function(){
 const others=DB.branches.filter(b=>b.id!==CUR);
 (window._hT||$("#view")).innerHTML='<div class="card"><h3>'+t("brTitle")+'</h3><div class="muted">'+t("brNote")+'</div><table><tbody>'+DB.branches.map(b=>'<tr><td><input id="bn_'+b.id+'" value="'+esc(b.name)+'"></td><td>'+(b.id===CUR?'<span class="tag ok">'+t("brCurrent")+"</span>":"")+'</td><td><button class="btn sm" onclick="brRename(\''+b.id+'\')">'+t("brRename")+"</button> "+(can("reset")&&b.id!==CUR&&DB.branches.length>1?'<button class="btn sm bad" onclick="brDelete(\''+b.id+'\')">'+t("brDelete")+"</button>":"")+"</td></tr>").join("")+'</tbody></table><div class="row"><input id="bnew" placeholder="'+t("brName")+'" style="max-width:260px"><button class="btn pri" onclick="brAdd()">'+t("brAdd")+'</button></div></div>'+
  (others.length?'<div class="card"><h3>'+t("brCopyTitle")+'</h3><div class="row"><label style="margin:0">'+t("brCopyFrom")+' <select id="cps">'+others.map(b=>'<option value="'+b.id+'">'+esc(b.name)+"</option>").join("")+'</select></label><button class="btn" onclick="brCopyPrices()">'+t("brCopyBtn")+"</button></div></div>":"");
};
function brRename(id){
 const n=$("#bn_"+id).value.trim();if(!can("branches"))return;
 if(!n){toast(t("needName"));return}
 if(DB.branches.some(b=>b.id!==id&&b.name===n)){toast(t("brDupName"));return}
 const old=branchName(id);DB.branches.find(b=>b.id===id).name=n;log("rename branch",old+" → "+n);save();render();
}
function brDelete(id){
 if(!can("reset"))return;
 if(id===CUR||DB.branches.length<2){toast(t("brDelLast"));return}
 const us=S.users.filter(u=>u.branch===id);
 if(us.length){toast(t("brDelUsers")+" "+us.map(u=>u.name).join("، "));return}
 const nm=branchName(id);if(prompt(t("brDelType"))!==nm)return;
 makeBackup("pre");
 delete DB.byBranch[id];DB.branches=DB.branches.filter(b=>b.id!==id);
 log("delete branch",nm);save();toast(t("brDelDone"));render();
}
function brAdd(){
 if(!can("branches"))return;
 const n=$("#bnew").value.trim();if(!n){toast(t("needName"));return}
 if(DB.branches.some(b=>b.name===n)){toast(t("brDupName"));return}
 syncOut();const id="b"+Date.now().toString(36);
 DB.byBranch[id]=blankBranchState(splitState(S).br,true);DB.branches.push({id:id,name:n});
 log("add branch",n);save();toast(t("brAddDone"));render();
}
function brCopyPrices(){
 if(!can("branches"))return;
 const src=$("#cps").value,sp=(DB.byBranch[src]||{}).products||[];let n=0;
 S.products.forEach(p=>{const q=sp.find(x=>x.name.ar===p.name.ar&&x.cat===p.cat);if(q&&q.price!==p.price){p.price=q.price;n++}});
 log("copy prices",branchName(src)+" → "+branchName(CUR)+" ("+n+")");save();toast(t("brCopyDone")+" "+n);render();
}

/* ---- backups ---- */
/* مساحة التخزين المحلي: نقدّر المستخدم بعدد الحروف مقابل حد محافظ 5 ملايين حرف */
const LS_LIMIT=5000000;
function lsUsage(){if(KV.idb)return {chars:KV.size(),pct:0,idb:true};let n=0;try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);n+=k.length+(localStorage.getItem(k)||"").length}}catch(e){}return {chars:n,pct:Math.min(100,Math.round(n*100/LS_LIMIT))}}
function lsWarn(){if(!me||!can("reset")||KV.idb)return;const u=lsUsage();if(u.pct<60)return;const d=dayKey(Date.now());let last="";try{last=localStorage.getItem("ls_stwarn")||""}catch(e){}if(last===d)return;try{localStorage.setItem("ls_stwarn",d)}catch(e){}toast(t("stWarn").replace("#",u.pct))}
function getBackups(){try{const a=JSON.parse(KV.get(BKKEY)||"[]");return Array.isArray(a)?a:[]}catch(e){return []}}
function putBackups(a){
 while(true){try{KV.set(BKKEY,JSON.stringify(a));return true}catch(e){if(a.length<=1)return false;a.shift()}}
}
function makeBackup(kind){
 syncOut();const a=getBackups();
 a.push({at:Date.now(),kind:kind,by:me?me.name:"",data:JSON.stringify(DB)});
 while(a.length>5)a.shift();
 return putBackups(a);
}
function autoBackup(){
 if(!me)return;const a=getBackups(),last=a.length?a[a.length-1].at:0;
 if(Date.now()-last>=3600000)makeBackup("auto");
}
function downloadBlob(fn,blob){
 const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=fn;document.body.appendChild(a);a.click();
 setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
}
function bkDeleteAt(i){
 if(!can("settings"))return;const a=getBackups();if(!a[i]||!confirm(t("bkDelConf")))return;
 a.splice(i,1);try{KV.set(BKKEY,JSON.stringify(a))}catch(e){}log("backup deleted","1");save();toast(t("bkDeleted"));render();
}
function bkDeleteOld(){
 if(!can("settings"))return;const a=getBackups();if(a.length<=2)return;
 if(!confirm(t("bkDelConf")+" ("+(a.length-2)+")"))return;
 const keep=a.slice(-2);try{KV.set(BKKEY,JSON.stringify(keep))}catch(e){}log("backup deleted",String(a.length-2));save();toast(t("bkDeleted"));render();
}
function bkDeleteAll(){
 if(!can("settings")||!getBackups().length||!confirm(t("bkDelAllConf")))return;
 const n=getBackups().length;try{KV.del(BKKEY)}catch(e){}log("backup deleted","all "+n);save();toast(t("bkDeleted"));render();
}
function bkNow(){if(!can("settings"))return;const ok=makeBackup("manual");log("backup",ok?"manual":"failed");save();toast(t(ok?"bkDone":"bkFail"));render()}
function bkDownload(){
 if(!can("settings"))return;DB.meta=DB.meta||{};DB.meta.lastDownload=Date.now();syncOut();
 const d=new Date(),k=dayKey(d.getTime())+"-"+String(d.getHours()).padStart(2,"0")+String(d.getMinutes()).padStart(2,"0");
 log("backup download",k);save();
 downloadBlob("kids-area-backup-"+k+".json",new Blob([JSON.stringify(DB)],{type:"application/json"}));
}
function bkValid(d){
 return !!d&&d.v===2&&Array.isArray(d.branches)&&d.branches.length>0&&d.shared&&Array.isArray(d.shared.users)&&d.shared.users.length>0&&d.byBranch&&d.branches.every(b=>b&&b.id&&d.byBranch[b.id]&&typeof d.byBranch[b.id]==="object");
}
function restoreDB(text,label){
 if(!can("reset"))return false;
 let d;try{d=JSON.parse(text)}catch(e){d=null}
 if(!bkValid(d)){toast(t("bkBadFile"));return false}
 if(!confirm(t("bkConfirm")))return false;
 makeBackup("pre");
 DB=d;const uid0=me.id;
 CUR=DB.branches.some(b=>b.id===CUR)?CUR:DB.branches[0].id;
 S=compose(CUR);migrate(S);syncOut();
 me=S.users.find(u=>u.id===uid0&&u.active)||null;
 if(me){bindBranch();log("restore backup",label||"")}
 else{try{sessionStorage.removeItem("ls_user")}catch(e){}}
 save();view="present";toast(t("bkRestored"));render();return true;
}
function bkFile(inp){
 const f=inp.files&&inp.files[0];if(!f)return;
 const r=new FileReader();r.onload=()=>{restoreDB(String(r.result),f.name);inp.value=""};r.readAsText(f);
}
function bkRestoreAt(i){const a=getBackups();if(a[i])restoreDB(a[i].data,"auto "+fDate(a[i].at)+" "+fTime(a[i].at))}
views.backupBody=function(){
 const a=getBackups(),kinds={auto:"bkAuto",manual:"bkManual",pre:"bkPre"};
 (window._hT||$("#view")).innerHTML='<div class="card"><h3>'+t("bkTitle")+'</h3><div class="muted">'+t("bkWarn")+'</div><div class="kpis">'+kpi(t("bkLast"),a.length?fDate(a[a.length-1].at)+" "+fTime(a[a.length-1].at):t("bkNone"))+kpi(t("bkCount"),a.length)+kpi(t("stUse"),KV.idb?t("stIdb").replace("#",Math.round(KV.size()/1024)):lsUsage().pct+"%")+'</div><div class="row"><button class="btn pri" onclick="bkNow()">'+t("bkNow")+'</button><button class="btn" onclick="bkDownload()">'+t("bkDownload")+"</button>"+(can("reset")?'<label class="btn" style="cursor:pointer">'+t("bkRestoreFile")+'<input type="file" id="bkf" accept=".json,application/json" style="display:none" onchange="bkFile(this)"></label>':"")+(can("settings")&&a.length?'<button class="btn" onclick="bkDeleteOld()">'+t("bkDelOld")+'</button><button class="btn bad" onclick="bkDeleteAll()">'+t("bkDelAll")+"</button>":"")+'</div></div><div class="card"><h3>'+t("bkList")+'</h3><table><thead><tr><th>'+t("time")+"</th><th>"+t("bkKind")+"</th><th>"+t("user")+"</th><th>"+t("bkSize")+"</th><th></th></tr></thead><tbody>"+
  (a.length?a.map((x,i)=>"<tr><td>"+fDate(x.at)+" "+fTime(x.at)+"</td><td>"+t(kinds[x.kind]||"bkManual")+"</td><td>"+esc(x.by||"")+"</td><td>"+Math.round(x.data.length/1024)+" KB</td><td>"+(can("reset")?'<button class="btn sm" onclick="bkRestoreAt('+i+')">'+t("bkRestore")+"</button> ":"")+(can("settings")?'<button class="btn sm bad" onclick="bkDeleteAt('+i+')">'+t("bkDelOne")+"</button>":"")+"</td></tr>").reverse().join(""):'<tr><td colspan="5" class="muted">'+t("bkNone")+"</td></tr>")+"</tbody></table></div>";
};
setInterval(autoBackup,60000);

/* ---- branch comparison report ---- */
RT.branches=function(a,b){
 const rows=DB.branches.map(br=>{const T=withBranch(br.id,()=>repData(a,b)).tot;return [br.name,T.inv,T.sales,T.disc,T.refunds,T.net,T.cash,T.card,T.wallet,T.credit,T.visits]});
 const tot=rows.reduce((s,r)=>{r.forEach((v,i)=>{if(i)s[i]=r2((s[i]||0)+v)});return s},[t("rpTotal")]);
 const sh={name:t("rp_branches"),head:[t("rpBranch"),t("rpInv"),t("rpGross"),t("rpDisc"),t("rpRef"),t("rpNet"),t("rpCash"),t("rpCard"),t("rpWallet"),t("rpCredit"),t("rpVisitsN")],rows:rows.concat([tot]),total:true};
 const chart='<div class="card"><h3>'+t("rpNet")+"</h3>"+barSvg(rows.map(r=>r[0]),rows.map(r=>r[5]))+"</div>";
 return {html:chart+rptTable(sh),sheets:[sh],pdf:rptTable(sh)};
};

/* ---- تقرير مجمّع: كل الفروع معًا (مبيعات، طرق دفع، تصنيفات، مصروفات، صافي) ---- */
RT.cons=function(a,b){
 const brs=DB.branches,per=brs.map(br=>withBranch(br.id,()=>{
  const R_=repData(a,b),ex=(S.expenses||[]).filter(x=>!x.void&&dayKey(x.at)>=a&&dayKey(x.at)<=b),byC={};
  let e=0;ex.forEach(x=>{e=r2(e+x.amount);byC[x.cat]=r2((byC[x.cat]||0)+x.amount)});
  const lab={};pcatsCustom().forEach(c=>lab[c.id]=c[lang]||c.ar);["cafe","game"].forEach(k=>lab[k]=pcatName(k));
  return {id:br.id,name:br.name,T:R_.tot,list:R_.list,cat:R_.cat,exp:e,byC:byC,lab:lab};
 }));
 const sum=f=>r2(per.reduce((s,p)=>s+f(p),0)),T={net:sum(p=>p.T.net),inv:sum(p=>p.T.inv),vis:sum(p=>p.T.visits),disc:sum(p=>p.T.disc),ref:sum(p=>p.T.refunds),cr:sum(p=>p.T.credit),exp:sum(p=>p.exp)};
 const after=r2(T.net-T.exp),avg=T.vis?r2(T.net/T.vis):0;
 const kp='<div class="kpis">'+kpi(t("rpNet"),money(T.net))+kpi(t("rpExpTot"),money(T.exp))+kpi(t("rpNetAfter"),money(after))+kpi(t("rpInv"),T.inv)+kpi(t("rpVisitsN"),T.vis)+kpi(t("rpAvgVisit"),money(avg))+kpi(t("rpDisc"),money(T.disc))+kpi(t("rpRef"),money(T.ref))+"</div>";
 const addTot=(rows)=>rows.concat([rows.reduce((s,r)=>{r.forEach((v,i)=>{if(i)s[i]=r2((s[i]||0)+v)});return s},[t("rpTotal")])]);
 const br_={title:t("rp_branches"),head:[t("rpBranch"),t("rpInv"),t("rpGross"),t("rpDisc"),t("rpRef"),t("rpNet"),t("rpExpTot"),t("rpNetAfter"),t("rpVisitsN")],rows:addTot(per.map(p=>[p.name,p.T.inv,p.T.sales,p.T.disc,p.T.refunds,p.T.net,p.exp,r2(p.T.net-p.exp),p.T.visits])),total:true};
 const pay={title:t("rpPayM"),head:[t("rpBranch"),t("rpCash"),t("rpCard"),t("rpWallet"),t("rpCredit")],rows:addTot(per.map(p=>[p.name,p.T.cash,p.T.card,p.T.wallet,p.T.credit])),total:true};
 const keys=[];CATS.slice(0,-1).concat(pcatsCustom().map(c=>c.id),per.reduce((a2,p)=>a2.concat(Object.keys(p.cat)),[]),["other"]).forEach(k=>{if(!keys.includes(k)&&per.some(p=>p.cat[k]))keys.push(k)});
 const lbl=k=>{for(const p of per)if(p.lab[k])return p.lab[k];return CATS.includes(k)?t("c_"+k):k};
 const cats={title:t("rpCat"),head:[t("category")].concat(per.map(p=>p.name),[t("rpTotal")]),rows:keys.map(k=>[lbl(k)].concat(per.map(p=>p.cat[k]||0),[r2(per.reduce((s,p)=>s+(p.cat[k]||0),0))])),total:false};
 cats.rows.push([t("rpTotal")].concat(per.map((p,i)=>r2(cats.rows.reduce((s,r)=>s+r[i+1],0))),[r2(cats.rows.reduce((s,r)=>s+r[per.length+1],0))]));cats.total=true;
 const ek=EXP_CATS.filter(c=>per.some(p=>p.byC[c]));
 const exps={title:t("rpExpCat"),head:[t("expCat")].concat(per.map(p=>p.name),[t("rpTotal")]),rows:ek.map(c=>[t("ec_"+c)].concat(per.map(p=>p.byC[c]||0),[r2(per.reduce((s,p)=>s+(p.byC[c]||0),0))])).concat([[t("rpTotal")].concat(per.map(p=>p.exp),[T.exp])]),total:true};
 const days=per.length?per[0].list.map((d,i)=>[d.d].concat(per.map(p=>p.list[i].net),[r2(per.reduce((s,p)=>s+p.list[i].net,0))])):[];
 const day={title:t("rpPerDay"),head:[t("rpDate")].concat(per.map(p=>p.name),[t("rpTotal")]),rows:days.concat(days.length?[[t("rpTotal")].concat(per.map((p,i)=>r2(days.reduce((s,r)=>s+r[i+1],0))),[T.net])]:[]),total:true};
 const chart='<div class="card"><h3>'+t("rpPerDay")+" – "+t("rpTotal")+"</h3>"+barSvg(days.map(r=>shortD(r[0])),days.map(r=>r[r.length-1]))+"</div>";
 const sh=[br_,pay,cats,exps,day].map(x=>Object.assign({name:x.title},x));
 const html=kp+chart+[br_,pay,cats,exps,day].map(rptTable).join("");
 return {html:html,sheets:sh,pdf:html};
};

/* ---- audit log with filters + export (a tab inside the Settings page) ---- */
const SETLOG_RE=/^(settings|print settings|whatsapp templates|permissions|party settings|hr settings|edit product|new product|delete product|edit package|new package|edit coupon|new coupon|edit party package|new party package|(new|edit|rename|delete) product category|copy prices|(add|rename|delete) branch|edit user|new user|delete user|device renamed|pickup setting|quality items edit|inventory setup|clear demo data|restore backup|backup deleted)/;
function auditList(){
 const A=window._af||(window._af={u:"",q:"",from:"",to:""}),q=A.q.toLowerCase();
 return S.audit.filter(a=>(!A.s||SETLOG_RE.test(a.action))&&(!A.u||a.user===A.u)&&(!q||(a.action+" "+a.details).toLowerCase().includes(q))&&(!A.from||dayKey(a.ts)>=A.from)&&(!A.to||dayKey(a.ts)<=A.to)).sort((a,b)=>b.ts-a.ts);
}
const AUD_PS=30,PG={inv:0,his:0,gd:0},AUD_DEL="audit deleted";
function audDesc(){const A=window._af||{},p=[];if(A.u)p.push(t("auditUser")+" "+A.u);if(A.q)p.push("«"+A.q+"»");if(A.from)p.push(A.from+"→");if(A.to)p.push("→"+A.to);if(A.s)p.push(t("auditSetOnly"));return p.join(" ، ")||t("auditAll")}
function audRemove(arr,why){
 if(!can("reset")||!arr.length)return;
 const set=new Set(arr),f=arr.reduce((m,a)=>Math.min(m,a.ts),Infinity),l=arr.reduce((m,a)=>Math.max(m,a.ts),0);
 S.audit=S.audit.filter(a=>!set.has(a));
 log(AUD_DEL,arr.length+" · "+why+" · "+dayKey(f)+" → "+dayKey(l));
 save();toast(t("audDeleted").replace("#",arr.length));render()}
function audDel(i){
 if(!can("reset"))return;const a=auditList()[i];if(!a||a.action===AUD_DEL)return;
 if(!confirm(t("audDelOne")+"\n\n"+fDate(a.ts)+" "+fTime(a.ts)+" – "+a.user+" – "+a.action))return;
 audRemove([a],"1")}
function audDelShown(){
 if(!can("reset"))return;const arr=auditList().filter(a=>a.action!==AUD_DEL);if(!arr.length)return;
 if(!confirm(t("audDelConf").replace("#",arr.length)+"\n\n"+t("audDelFilter")+": "+audDesc()))return;
 if(arr.length===S.audit.filter(a=>a.action!==AUD_DEL).length&&!confirm(t("audDelAll")))return;
 audRemove(arr,audDesc())}
function auditPage(n){(window._af||(window._af={})).pg=n;render()}
function pgGo(k,n){PG[k]=n;render()}
function pgClamp(k,total){const pages=Math.max(1,Math.ceil(total/AUD_PS));if(!(PG[k]>=0))PG[k]=0;if(PG[k]>=pages)PG[k]=pages-1;return {pages:pages,from:PG[k]*AUD_PS,cur:PG[k]}}
function pgPager(k,cur,pages){return auditPager(cur,pages,"pgGo('"+k+"',")}
function pgInfo(from,total){return (total?from+1:0)+"–"+Math.min(from+AUD_PS,total)+" / "+total}
function auditPager(cur,pages,fn){
 fn=fn||"auditPage(";
 if(pages<=1)return "";
 const set=new Set([0,1,pages-2,pages-1,cur-1,cur,cur+1]),arr=[...set].filter(i=>i>=0&&i<pages).sort((a,b)=>a-b);
 let h='<div class="pager"><button class="btn sm" '+(cur>0?'onclick="'+fn+(cur-1)+')"':"disabled")+'>‹ '+t("prev")+"</button>",last=-1;
 arr.forEach(i=>{if(last>=0&&i>last+1)h+='<span class="muted">…</span>';h+='<button class="btn sm '+(i===cur?"pri":"")+'" onclick="'+fn+i+')">'+(i+1)+"</button>";last=i});
 return h+'<button class="btn sm" '+(cur<pages-1?'onclick="'+fn+(cur+1)+')"':"disabled")+'>'+t("next")+" ›</button></div>"}
views.auditBody=function(){
 const A=window._af||(window._af={u:"",q:"",from:"",to:""}),list=auditList(),pages=Math.max(1,Math.ceil(list.length/AUD_PS));
 if(!(A.pg>=0))A.pg=0;if(A.pg>=pages)A.pg=pages-1;
 const canDel=can("reset"),from=A.pg*AUD_PS,users=Array.from(new Set(S.audit.map(a=>a.user))).sort();
 (window._hT||$("#view")).innerHTML='<div class="bar"><h2>'+t("audit")+(DB.branches.length>1?" – "+esc(branchName(CUR)):"")+'</h2><div class="row" style="margin:0"><button class="btn sm" onclick="auditXlsx()">'+t("auditXlsx")+'</button><button class="btn sm" onclick="auditPdf()">'+t("auditPrint")+'</button>'+(canDel&&list.some(a=>a.action!==AUD_DEL)?'<button class="btn sm bad" onclick="audDelShown()">🗑 '+t("audDelShown")+" ("+list.filter(a=>a.action!==AUD_DEL).length+")</button>":"")+'</div></div>'+devAudit()+'<div class="card"><div class="row" style="margin:0"><label style="margin:0">'+t("auditUser")+' <select onchange="_af.u=this.value;_af.pg=0;render()"><option value="">'+t("auditAll")+"</option>"+users.map(u=>'<option '+(A.u===u?"selected ":"")+'value="'+esc(u)+'">'+esc(u)+"</option>").join("")+'</select></label><input id="aq" style="max-width:240px" placeholder="'+t("auditSearch")+'" value="'+esc(A.q)+'" onchange="_af.q=this.value;_af.pg=0;render()"><label style="margin:0">'+t("rpFrom")+' <input type="date" value="'+A.from+'" onchange="_af.from=this.value;_af.pg=0;render()"></label><label style="margin:0">'+t("rpTo")+' <input type="date" value="'+A.to+'" onchange="_af.to=this.value;_af.pg=0;render()"></label><label class="opt" style="margin:0"><input type="checkbox" '+(A.s?"checked":"")+' onchange="_af.s=this.checked;_af.pg=0;render()"><span>'+t("auditSetOnly")+'</span></label><span class="muted">'+t("auditShown")+": "+(list.length?from+1:0)+"–"+Math.min(from+AUD_PS,list.length)+" / "+list.length+'</span></div></div><div class="card"><table><thead><tr><th>'+t("time")+"</th><th>"+t("user")+"</th><th>"+t("action")+"</th><th>"+t("details")+"</th><th>"+t("device")+"</th>"+(canDel?"<th></th>":"")+"</tr></thead><tbody>"+
 list.slice(from,from+AUD_PS).map((a,k)=>"<tr><td>"+fDate(a.ts)+" "+fTime(a.ts)+"</td><td>"+esc(a.user)+"</td><td>"+esc(a.action)+"</td><td>"+esc(a.details)+"</td><td>"+esc(a.dev||"")+"</td>"+(canDel?"<td>"+(a.action===AUD_DEL?'<span class="muted" title="'+t("audKeep")+'">🔒</span>':'<button class="btn sm bad" onclick="audDel('+(from+k)+')">🗑</button>')+"</td>":"")+"</tr>").join("")+"</tbody></table>"+auditPager(A.pg,pages)+"</div>";
};
function auditSheet(){return {name:t("audit"),head:[t("time"),t("user"),t("action"),t("details"),t("device")],rows:auditList().map(a=>[fDate(a.ts)+" "+fTime(a.ts),a.user,a.action,a.details,a.dev||""])}}
function auditXlsx(){if(!can("audit"))return;log("export xlsx","audit");save();downloadXlsx(t("audit")+" "+branchName(CUR)+" "+dayKey(Date.now())+".xlsx",[auditSheet()])}
function auditPdf(){if(!can("audit"))return;const sh=auditSheet();log("print report","audit");save();printA4("<h1>"+esc(S.settings.venue)+"</h1><h2>"+esc(t("audit")+" – "+branchName(CUR))+"</h2>"+rptTable(sh))}
