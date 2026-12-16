"use strict";
/* ============ نقاط الولاء: تُكتسب على الفواتير وتُستبدل عند الدفع ============ */
function loyCfg(){return Object.assign({on:true,paidOnly:false,per:10,ptVal:0.5,rewards:[{id:"lr1",name:t("loyDef1"),pts:100,value:60},{id:"lr2",name:t("loyDef2"),pts:40,value:20}]},S.settings.loy||{})}
function loyBal(gid){return(S.loyaltyTx||[]).reduce((a,x)=>x.gid===gid?a+x.pts:a,0)}
function loyAdd(gid,pts,type,inv,note){if(!gid||!pts)return;S.loyaltyTx=S.loyaltyTx||[];S.loyaltyTx.push({id:uid(),gid:gid,pts:pts,type:type,inv:inv||null,at:Date.now(),by:me?me.id:null,note:note||""})}
function loyPost(inv){
 if(!inv.gid)return;const cfg=loyCfg();
 if(P&&P.loy){loyAdd(inv.gid,-P.loy.pts,"redeem",inv.id,P.loy.name);inv.loyRedeem={pts:P.loy.pts,value:P.loy.value,name:P.loy.name}}
 if(!cfg.on)return;
 const tp=inv.lines.reduce((s,l)=>s+(l.type==="topup"?l.price*l.qty:0),0),base=Math.max(0,r2(inv.total-tp-(cfg.paidOnly?(inv.creditAmt||0):0))),pts=Math.floor(base/Math.max(1,cfg.per));
 if(pts>0){loyAdd(inv.gid,pts,"earn",inv.id);inv.loyEarn=pts}
}
/* عند تفعيل «النقاط على المدفوع فقط»: تُمنح نقاط الآجل وقت التحصيل، بسقف النقاط الكاملة للفاتورة */
function loyCollect(i,a){
 const cfg=loyCfg();if(!i.gid||!cfg.on||!cfg.paidOnly)return;
 const tp=i.lines.reduce((s,l)=>s+(l.type==="topup"?l.price*l.qty:0),0),per=Math.max(1,cfg.per),cap=Math.floor(Math.max(0,r2(i.total-tp))/per);
 const pts=Math.min(Math.floor(a/per),cap-(i.loyEarn||0));if(pts>0){loyAdd(i.gid,pts,"earn",i.id);i.loyEarn=(i.loyEarn||0)+pts}}
function loyVoid(i){if(!i.gid)return;if(i.loyEarn)loyAdd(i.gid,-(i.loyEarn-(i.loyRev||0)),"void",i.id);if(i.loyRedeem)loyAdd(i.gid,i.loyRedeem.pts,"void",i.id,i.loyRedeem.name)}
function loyRefund(invId,amt){const i=S.invoices.find(x=>x.id===invId);if(!i||!i.gid||!i.loyEarn)return;const pts=Math.min(Math.floor(amt/Math.max(1,loyCfg().per)),i.loyEarn-(i.loyRev||0));if(pts>0){loyAdd(i.gid,-pts,"refund",i.id);i.loyRev=(i.loyRev||0)+pts}}
function loyBlk(){
 const cfg=loyCfg();if(!P.gid||!cfg.on||P.noDisc)return "";const bal=loyBal(P.gid);if(bal<=0&&!P.loy)return "";
 if(P.loy)return '<div class="line"><span>🎁 '+esc(P.loy.name)+" (−"+P.loy.pts+" "+t("loyPts")+")</span><button class=\"btn sm\" onclick=\"loyRemove()\">"+t("loyRemove")+"</button></div>";
 const rs=cfg.rewards.filter(r=>r.pts<=bal);
 return '<div class="muted">🎁 '+t("loyBal")+": <b>"+bal+"</b> "+t("loyPts")+'</div><div class="row" style="margin:4px 0 8px;flex-wrap:nowrap"><select id="loyr">'+rs.map(r=>'<option value="'+esc(r.id)+'">'+esc(r.name)+" — "+r.pts+" "+t("loyPts")+" → "+money(r.value)+"</option>").join("")+'<option value="amt">'+t("loyAmtOpt")+'</option></select><input id="loya" type="number" min="1" step="1" placeholder="'+t("loyAmtPts")+'" style="max-width:110px"><button class="btn sm" onclick="loyApply()">'+t("loyApply")+"</button></div>"}
function loyApply(){
 const cfg=loyCfg(),bal=loyBal(P.gid),sel=$("#loyr").value,c=pCalc(),avail=r2(c.elig-c.dm);let pts,value,name;
 if(sel==="amt"){pts=Math.floor(parseFloat(norm($("#loya").value))||0);if(pts<1)return;if(pts>bal){toast(t("loyNotEnough"));return}
  if(cfg.ptVal<=0)return;if(r2(pts*cfg.ptVal)>avail)pts=Math.floor(avail/cfg.ptVal);if(pts<1){toast(t("loyTooBig"));return}
  value=r2(pts*cfg.ptVal);name=t("loyAmtOpt").replace(/\s*\(.*\)/,"")}
 else{const r=cfg.rewards.find(x=>x.id===sel);if(!r)return;if(r.pts>bal){toast(t("loyNotEnough"));return}if(r.value>avail+0.005){toast(t("loyTooBig"));return}pts=r.pts;value=r.value;name=r.name}
 P.loy={pts:pts,value:value,name:name};if(P.rows.length===1)P.rows[0].a=pCalc().total;payRender();
}
function loyRemove(){P.loy=null;if(P.rows.length===1)P.rows[0].a=pCalc().total;payRender()}
function loyGBlock(gid){
 const bal=loyBal(gid),tx=(S.loyaltyTx||[]).filter(x=>x.gid===gid).sort((a,b)=>b.at-a.at).slice(0,8);
 return "<h4>🎁 "+t("loyTitle")+'</h4><div class="line"><span>'+t("loyBal")+"</span><b>"+bal+" "+t("loyPts")+"</b></div>"+
  (tx.length?'<div class="muted">'+t("loyHist")+"</div>"+tx.map(x=>'<div class="line"><span>'+fDate(x.at)+" • "+t("loyT_"+x.type)+(x.note?" – "+esc(x.note):"")+"</span><span dir=\"ltr\">"+(x.pts>0?"+":"")+x.pts+"</span></div>").join(""):"")+
  (can("users")?'<div class="muted" style="margin-top:6px">'+t("loyAdjLbl")+'</div><div class="row" style="flex-wrap:nowrap"><input id="lj" type="number" step="1" placeholder="+10 / -10" style="max-width:110px"><input id="ljn" placeholder="'+t("loyAdjWhy")+'"><button class="btn sm" onclick="loyAdjust(\''+gid+'\')">'+t("loyAdjBtn")+"</button></div>":"")}
function loyAdjust(gid){
 if(!can("users"))return;const n=Math.trunc(parseFloat(norm($("#lj").value))||0),why=$("#ljn").value.trim();
 if(!n)return;if(!why){toast(t("needReason"));return}
 if(loyBal(gid)+n<0){toast(t("loyNotEnough"));return}
 loyAdd(gid,n,"adjust",null,why);log("loyalty adjust",G(gid).name+" "+(n>0?"+":"")+n+" ("+why+")");save();guardianModal(gid,_cb);
}
function loyCard(){
 if(!can("settings"))return "";window._ly=null;return loyCardHtml(loyCfg())}
function loyCardHtml(c){
 return '<div class="card" id="loycard"><h3>🎁 '+t("loyTitle")+'</h3><div class="row" style="align-items:center"><span class="tag '+(c.on?"ok":"bad")+'" id="ly_st">'+(c.on?t("loyStOn"):t("loyStOff"))+'</span><button class="btn sm '+(c.on?"":"pri")+'" id="ly_tg" onclick="loyToggle()">'+(c.on?t("loyDoOff"):t("loyDoOn"))+'</button></div><div class="muted">'+(c.on?"":t("loyOffNote")+" ")+t("loyHelp")+'</div><label class="opt"><input type="checkbox" id="ly_on" '+(c.on?"checked":"")+'><span>'+t("loyOn")+'</span></label><label class="opt"><input type="checkbox" id="ly_po" '+(c.paidOnly?"checked":"")+'><span>'+t("loyPaidOnly")+'</span></label><div class="fgrid"><label>'+t("loyPer")+'<input id="ly_per" type="number" min="1" step="1" value="'+c.per+'"></label><label>'+t("loyPtVal")+'<input id="ly_pv" type="number" min="0" step="0.05" value="'+c.ptVal+'"></label></div><h4>'+t("loyRewards")+"</h4>"+
  c.rewards.map((r,i)=>'<div class="fgrid"><label>'+t("loyRName")+'<input id="ly_n'+i+'" value="'+esc(r.name)+'"></label><label>'+t("loyRPts")+'<input id="ly_p'+i+'" type="number" min="1" step="1" value="'+r.pts+'"></label><label>'+t("loyRVal")+'<input id="ly_v'+i+'" type="number" min="0" step="0.5" value="'+r.value+'"></label><button class="btn sm bad" onclick="loyDel('+i+')">'+t("delete")+"</button></div>").join("")+
  '<div class="row"><button class="btn sm" onclick="loyAddR()">'+t("loyAddR")+'</button><button class="btn pri" onclick="loySave()">'+t("save")+"</button></div></div>"}
function loyToggle(){
 if(!can("settings"))return;const c=loyCfg(),on=!c.on;
 S.settings.loy=Object.assign({},S.settings.loy||{},{on:on,per:c.per,ptVal:c.ptVal,rewards:c.rewards});
 log("loyalty settings",t("loyOn")+": "+(c.on?"on":"off")+" → "+(on?"on":"off"));window._ly=null;save();toast(on?t("loyNowOn"):t("loyNowOff"));render()}
function loyRead(){
 const c=window._ly||JSON.parse(JSON.stringify(loyCfg()));c.on=$("#ly_on").checked;c.paidOnly=!!($("#ly_po")&&$("#ly_po").checked);c.per=parseFloat(norm($("#ly_per").value));c.ptVal=parseFloat(norm($("#ly_pv").value));
 c.rewards.forEach((r,i)=>{r.name=$("#ly_n"+i).value.trim();r.pts=parseInt(norm($("#ly_p"+i).value),10);r.value=parseFloat(norm($("#ly_v"+i).value))});window._ly=c;return c}
function loyRepaint(){const e=$("#loycard");if(e)e.outerHTML=loyCardHtml(window._ly)}
function loyAddR(){loyRead();window._ly.rewards.push({id:uid(),name:"",pts:50,value:10});loyRepaint()}
function loyDel(i){loyRead();window._ly.rewards.splice(i,1);loyRepaint()}
function loySave(){
 if(!can("settings"))return;const c=loyRead();
 if(!(c.per>=1)||!(c.ptVal>=0)||c.rewards.some(r=>!r.name||!(r.pts>=1)||!(r.value>=0))){toast(t("loyBad"));return}
 const old=loyCfg();S.settings.loy={on:c.on,paidOnly:!!c.paidOnly,per:c.per,ptVal:c.ptVal,rewards:c.rewards.map(r=>({id:r.id,name:r.name,pts:r.pts,value:r.value}))};
 log("loyalty settings",chgTxt({on:old.on,paidOnly:!!old.paidOnly,per:old.per,ptVal:old.ptVal,rewards:old.rewards.map(r=>r.name+"/"+r.pts+"/"+r.value).join(", ")},{on:c.on,paidOnly:!!c.paidOnly,per:c.per,ptVal:c.ptVal,rewards:c.rewards.map(r=>r.name+"/"+r.pts+"/"+r.value).join(", ")},{on:t("loyOn"),paidOnly:t("loyPaidOnly"),per:t("loyPer"),ptVal:t("loyPtVal"),rewards:t("loyRewards")}));
 window._ly=null;save();toast(t("loySaved"));render()}
{const _ly0=views.settingsBody;views.settingsBody=function(){_ly0();(window._hT||$("#view")).insertAdjacentHTML("beforeend",loyCard())}}

/* ============ Role permissions editor (admin) ============ */
const PERM_LIST=[["entry","pEntry"],["checkout","pCheckout"],["late","pLate"],["guardians","pGuardians"],["history","pHistory"],["pos","pPos"],["shift","pShift"],["invoices","pInvoices"],["expense","pExpense"],["partyPay","pPartyPay"],["approve","pApprove"],["discount","pDiscount"],["parties","pParties"],["attendance","pAttendance"],["inventory","pInventory"],["maintain","pMaintain"],["report","pReport"],["reportShift","pReportShift"],["reports","pReports"],["hr","pHr"],["branches","pBranches"],["audit","pAudit"],["users","pUsers"],["settings","pSettings"]];
const PERM_ROLES=["cashier","supervisor","ops"];
function permEff(role,p){const o=(S.settings.perms||{})[role];return o&&typeof o[p]==="boolean"?o[p]:PERMS[role].includes(p)}
function permCard(){
 if(!can("reset"))return "";
 const th='<th>'+t("permName")+"</th>"+PERM_ROLES.map(r=>"<th>"+t(ROLES[r])+"</th>").join("")+"<th>"+t(ROLES.admin)+"</th>";
 const rows=PERM_LIST.map(x=>"<tr><td>"+t(x[1])+"</td>"+PERM_ROLES.map(r=>'<td><input type="checkbox" class="pmc" data-r="'+r+'" data-p="'+x[0]+'" '+(permEff(r,x[0])?"checked":"")+"></td>").join("")+'<td class="muted">✔</td></tr>').join("");
 return '<div class="card" id="permcard"><h3>🔐 '+t("permTitle")+'</h3><div class="muted">'+t("permNote")+'</div><div style="overflow:auto"><table style="min-width:420px"><thead><tr>'+th+"</tr></thead><tbody>"+rows+'</tbody></table></div><div class="row"><button class="btn pri" onclick="permSave()">'+t("save")+'</button><button class="btn" onclick="permReset()">'+t("permDefault")+"</button></div></div>"}
function permWrite(v){
 DB.branches.forEach(b=>{const st=(DB.byBranch[b.id]||{}).settings;if(!st)return;if(v)st.perms=JSON.parse(JSON.stringify(v));else delete st.perms});
 if(S.settings&&v)S.settings.perms=JSON.parse(JSON.stringify(v));else if(S.settings)delete S.settings.perms}
function permSave(){
 if(!can("reset"))return;const out={};let n=0;
 document.querySelectorAll(".pmc").forEach(c=>{const r=c.dataset.r,p=c.dataset.p;if(c.checked!==PERMS[r].includes(p)){(out[r]=out[r]||{})[p]=c.checked;n++}});
  permWrite(n?out:null);log("permissions",n+" change(s)"+(n?": "+Object.keys(out).map(r=>r+" ["+Object.keys(out[r]).map(k=>(out[r][k]?"+":"-")+k).join(" ")+"]").join(" ; "):""));save();toast(t("saved"));render()}
function permReset(){if(!can("reset")||!confirm(t("permDefConf")))return;permWrite(null);log("permissions","reset to default");save();toast(t("saved"));render()}
{const _pm=views.usersBody;views.usersBody=function(){_pm();(window._hT||$("#view")).insertAdjacentHTML("beforeend",permCard())}}

/* صلاحيات خاصة بمستخدم واحد: تتغلّب على صلاحيات الدور (للمدير فقط، ولا تشمل "reset") */
function userPermBlock(u){
 if(!can("reset"))return "";
 const role=u?u.role:"cashier";
 return '<details class="card" id="upbox" style="margin:8px 0"><summary><b>'+t("uPermTitle")+(u&&u.perms&&Object.keys(u.perms).length?" ("+Object.keys(u.perms).length+")":"")+'</b></summary><div class="muted">'+t("uPermNote")+'</div><div style="max-height:260px;overflow:auto"><table><tbody>'+
  PERM_LIST.map(x=>{const v=u&&u.perms&&typeof u.perms[x[0]]==="boolean"?(u.perms[x[0]]?"1":"0"):"";
   return "<tr><td>"+t(x[1])+'</td><td><select class="upm" data-p="'+x[0]+'"><option value="" '+(v===""?"selected":"")+">"+t("uPermDef")+'</option><option value="1" '+(v==="1"?"selected":"")+">"+t("uPermYes")+'</option><option value="0" '+(v==="0"?"selected":"")+">"+t("uPermNo")+"</option></select></td></tr>"}).join("")+"</tbody></table></div></details>"}
function userPermRead(role){
 if(!can("reset")||!document.querySelector(".upm"))return undefined;
 if(role==="admin")return null;
 const o={};document.querySelectorAll(".upm").forEach(e=>{if(e.value==="1")o[e.dataset.p]=true;else if(e.value==="0")o[e.dataset.p]=false});
 return Object.keys(o).length?o:null}
Object.assign(D,{uPermTitle:["صلاحيات خاصة بهذا المستخدم","Custom permissions for this user"],uPermNote:["تتغلّب على صلاحيات الدور. \"حسب الدور\" = بدون تغيير.","Overrides the role's permissions. \"Role default\" = no change."],uPermDef:["حسب الدور","Role default"],uPermYes:["مسموح","Allowed"],uPermNo:["ممنوع","Denied"]});

/* ============ Date/time inputs: don't re-render while the user is still typing ============ */
(function(){
 const typed=x=>x&&x.tagName==="INPUT"&&(x.type==="date"||x.type==="time");
 const fire=x=>{if(!x._pend)return;x._pend=false;clearTimeout(x._tm);
  if(x.type==="date"&&x.value){const y=+x.value.slice(0,4);if(!(y>=1990&&y<=2100)){x.value=x.defaultValue||"";try{toast(t("badDate"))}catch(_){}return}}
  x._go=true;x.dispatchEvent(new Event("change",{bubbles:true}))};
 document.addEventListener("change",e=>{const x=e.target;if(!typed(x))return;
  if(x._go){x._go=false;return}
  if(document.activeElement===x){e.stopImmediatePropagation();x._pend=true;clearTimeout(x._tm);x._tm=setTimeout(()=>fire(x),900);return}
  if(x.type==="date"&&x.value){const y=+x.value.slice(0,4);if(!(y>=1990&&y<=2100)){e.stopImmediatePropagation();x.value=x.defaultValue||""}}
 },true);
 document.addEventListener("focusout",e=>{if(typed(e.target))fire(e.target)},true);
 document.addEventListener("keydown",e=>{if(e.key==="Enter"&&typed(e.target)){fire(e.target);e.target.blur()}},true);
})();

/* ============ Keyboard access (ka-v75) ============ */
(function(){
 const NATIVE=/^(BUTTON|A|INPUT|SELECT|TEXTAREA|LABEL|SUMMARY|OPTION)$/;
 function enh(root){try{root.querySelectorAll("[onclick]").forEach(el=>{if(NATIVE.test(el.tagName)||el.hasAttribute("tabindex"))return;el.setAttribute("tabindex","0");if(!el.hasAttribute("role"))el.setAttribute("role","button")})}catch(e){}}
 let tm=0;const sched=()=>{if(tm)return;tm=setTimeout(()=>{tm=0;enh(document)},60)};
 try{if(window.MutationObserver){const mo=new MutationObserver(sched);mo.observe(document.body,{childList:true,subtree:true})}}catch(e){}
 enh(document);
 const FOC='button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex="0"]';
 document.addEventListener("keydown",e=>{
  const m=document.getElementById("modal"),open=m&&!m.hidden;
  if(e.key==="Escape"&&open){e.preventDefault();
   const bs=[].slice.call(m.querySelectorAll("button[onclick]")),c=bs.filter(b=>/apCancel|closeModal|[cC]ancel/.test(b.getAttribute("onclick")||"")).pop();
   if(c)c.click();else closeModal();return}
  if(e.key==="Tab"&&open){const fs=[].slice.call(m.querySelectorAll(FOC)).filter(x=>x.offsetParent!==null||x===document.activeElement);
   if(!fs.length){e.preventDefault();return}
   const f=fs[0],l=fs[fs.length-1],ae=document.activeElement;
   if(!m.contains(ae)){e.preventDefault();f.focus()}
   else if(e.shiftKey&&(ae===f||ae===m.firstChild)){e.preventDefault();l.focus()}
   else if(!e.shiftKey&&ae===l){e.preventDefault();f.focus()}
   return}
  if((e.key==="Enter"||e.key===" ")&&e.target&&e.target.getAttribute&&e.target.hasAttribute("onclick")&&!NATIVE.test(e.target.tagName)){e.preventDefault();e.target.click()}
 });
})();
