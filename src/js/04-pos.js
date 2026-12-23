"use strict";
/* ============ Phase 2: POS, payments, shifts, invoices ============ */
/* معرّف ثابت للسجلات القديمة (بدون id) حتى تُزامَن كل سجل على حدة لا ككتلة واحدة؛ نفس السجل ينتج نفس المعرّف على كل الأجهزة */
const pname=p=>p.name[lang]||p.name.ar;
/* تصنيفات المنتجات: كافيتريا وألعاب ثابتان + تصنيفات يضيفها المدير في الإعدادات (S.settings.pcats) */
const pcatsCustom=()=>(S.settings&&Array.isArray(S.settings.pcats)?S.settings.pcats:[]);
const pcatBuilt=id=>{const o=S.settings&&S.settings.pcatNames&&S.settings.pcatNames[id];return o&&(o[lang]||o.ar)||t(id==="cafe"?"catCafe":"catGame")};
const pcatName=id=>id==="cafe"||id==="game"?pcatBuilt(id):(c=>c?(c[lang]||c.ar):id)(pcatsCustom().find(x=>x.id===id));
const pcatPairs=()=>["cafe","game"].map(c=>[c,pcatBuilt(c)]).concat(pcatsCustom().map(c=>[c.id,c[lang]||c.ar]));
const pcatBtns=(cur,setJs)=>[["all",t("catAll")]].concat(pcatPairs()).map(c=>'<button class="btn sm '+(cur===c[0]?"pri":"")+'" onclick="'+setJs.replace("@",c[0])+'">'+esc(c[1])+"</button>").join("");
const mLabel=m=>t("m_"+m);const PAYM=["cash","card","wallet"];
const r2=n=>Math.round(n*100)/100;
const curShift=()=>S.shifts.find(s=>s.status==="open")||null;
function requireShift(){if(curShift())return true;closeModal();toast(t("needShift"));view="shift";render();return false}
const paidOf=i=>r2(i.payments.reduce((s,p)=>s+p.a,0));
const refundedOf=i=>r2(S.refunds.filter(r=>r.inv===i.id).reduce((s,r)=>s+r.a,0));
/* الاسترجاع: a = قيمة البنود المرتجعة، cash = ما خرج فعلًا من الدرج (الباقي يخفّض المديونية). الاسترجاعات القديمة بلا cash تُعامل كأنها كلها نقد */
const refCash=r=>r.cash!==undefined?r.cash:r.a;
const cashOutOf=i=>r2(S.refunds.filter(r=>r.inv===i.id).reduce((s,r)=>s+refCash(r),0));
const dueOf=i=>i.void?0:Math.max(0,r2(i.total-refundedOf(i)-(paidOf(i)-cashOutOf(i))));
const rw=(a,b,bold)=>'<div class="r'+(bold?" b":"")+'"><span>'+a+"</span><span>"+esc(b)+"</span></div>";
const kpi=(a,b)=>'<div class="kpi">'+a+"<b>"+b+"</b></div>";

/* ---- supervisor approval by PIN ---- */
let _ap=null,_apBack=null;
function needApproval(cb,back){
 if(can("approve")){cb(me);return}
 _ap=cb;_apBack=back||null;
 modal("<h3>"+t("approveTitle")+'</h3><p class="muted">'+t("approveHint")+'</p><label>'+t("pin")+'<input id="apin" type="password" inputmode="numeric" maxlength="4" onkeydown="if(event.key===\'Enter\')doApprove()"></label><div class="row"><button class="btn pri" onclick="doApprove()">'+t("approve")+'</button><button class="btn" onclick="apCancel()">'+t("cancel")+"</button></div>");
}
function doApprove(){
 const pin=norm($("#apin").value);
 const u=S.users.find(x=>x.active&&pinOk(x,pin)&&PERMS[x.role].includes("approve"));
 if(!u){toast(t("badApprover"));return}
 const cb=_ap;_ap=null;_apBack=null;closeModal();log("approval","by "+u.name);cb(u);
}
function apCancel(){const b=_apBack;_ap=null;_apBack=null;if(b)b();else closeModal()}

/* ---- payment dialog ---- */
let P=null;
function pCalc(){
 const elig=r2(P.lines.reduce((s,l)=>s+(l.type==="topup"?0:l.price*l.qty),0));
 const sub=r2(P.lines.reduce((s,l)=>s+l.price*l.qty,0));
 const D=P.coupon?P.coupon:P.disc;let d=0;
 /* خصم على مستوى الصنف: لكل سطر نسبة أو مبلغ (بحد أقصى قيمة السطر)، ثم يُطبَّق خصم الفاتورة على الباقي */
 const lda=P.lines.map(l=>{if(P.coupon||l.type==="topup"||!l.ld||!(l.ld.value>0))return 0;const g=l.price*l.qty,x=l.ld.type==="pct"?g*Math.min(100,l.ld.value)/100:l.ld.value;return r2(Math.min(g,x))});
 const lineD=r2(lda.reduce((x,y)=>x+y,0)),rest=r2(elig-lineD);
 if(D.value>0)d=D.type==="pct"?rest*Math.min(100,D.value)/100:D.value;
 d=r2(Math.min(rest,d));const lv=P.loy?r2(Math.max(0,Math.min(P.loy.value,rest-d))):0;const dm=r2(lineD+d);return {sub:sub,d:r2(dm+lv),dm:dm,lv:lv,lineD:lineD,lda:lda,elig:elig,total:r2(sub-dm-lv)};
}
function payOpen(o){
 P={invId:o.invId||null,customPrint:o.customPrint||null,title:o.title,lines:o.lines.map(l=>{const c=Object.assign({},l);delete c.ld;return c}),gid:o.gid||null,print:o.print!==false,onDone:o.onDone,noDisc:!!o.noDisc,noPrepaid:!!o.noPrepaid,noCredit:!!o.noCredit,coupon:null,loy:null,disc:{type:"pct",value:0,reason:"",by:null,open:false},rows:[]};
 P.rows=[{m:"cash",a:pCalc().total}];payRender();
}
function payRender(){
 const c=pCalc();
 const dOn=!P.noDisc&&!P.coupon&&(can("discount")||P.disc.open);
 const methods=PAYM.concat(P.gid&&!P.noCredit?["credit"]:[]);
 const cpn=P.noDisc?"":P.coupon?'<div class="line"><span>'+t("couponLbl")+" "+esc(P.coupon.code)+'</span><button class="btn sm" onclick="removeCoupon()">'+t("removeCoupon")+"</button></div>":'<div class="row" style="margin:0 0 8px;flex-wrap:nowrap"><input id="cpn" placeholder="'+t("couponLbl")+'"><button class="btn sm" onclick="applyCoupon()">'+t("applyCoupon")+"</button></div>";
 const man=(P.noDisc||P.coupon)?"":(dOn?'<div style="display:grid;grid-template-columns:60px 80px 1fr;gap:6px"><label>'+t("discount")+'<select id="dt" onchange="pDisc()"><option value="pct" '+(P.disc.type==="pct"?"selected":"")+'>%</option><option value="amt" '+(P.disc.type==="amt"?"selected":"")+">"+t("egp")+'</option></select></label><label>'+t("value")+'<input id="dv" type="number" min="0" step="0.5" value="'+(P.disc.value||"")+'" oninput="pDisc()"></label><label>'+t("discReason")+'<input id="dr" value="'+esc(P.disc.reason)+'" oninput="pDisc()"></label></div>':'<button class="btn sm" onclick="pAskDisc()">'+t("discount")+" ("+t("needSup")+")</button>");
 modal("<style>.pcm input,.pcm select{padding:4px 6px;min-height:0;height:30px;font-size:13px}.pcm .line{padding:3px 0;margin:0}.pcm .pl{gap:6px;align-items:center}.pcm .pl>span:first-child{flex:1}.pcm .ldrow{display:flex;gap:4px}.pcm .ldrow select{width:52px}.pcm .ldrow input{width:70px}.pcm h3{margin:0 0 6px;font-size:16px}.pcm h4{margin:8px 0 4px;font-size:14px}.pcm hr{margin:6px 0}.pcm label{margin:0;font-size:12px}.pcm .btn{padding:5px 10px}.pcm .row{margin:4px 0}</style><div class=\"pcm\"><h3>"+esc(P.title)+"</h3>"+P.lines.map((l,i)=>'<div class="line pl"><span>'+esc(l.name)+(l.qty>1?" ×"+l.qty:"")+"</span>"+(dOn&&l.type!=="topup"?'<span class="ldrow"><select id="ldt_'+i+'" title="'+t("lineDisc")+'" onchange="pLine('+i+')"><option value="pct" '+(!l.ld||l.ld.type==="pct"?"selected":"")+'>%</option><option value="amt" '+(l.ld&&l.ld.type==="amt"?"selected":"")+">"+t("egp")+'</option></select><input id="ldv_'+i+'" type="number" min="0" step="0.5" placeholder="'+t("discount")+'" value="'+(l.ld&&l.ld.value?l.ld.value:"")+'" oninput="pLine('+i+')"></span>':"")+"<span>"+money(l.price*l.qty)+"</span></div>").join("")+"<hr>"+cpn+loyBlk()+man+
 '<div class="line"><span>'+t("subtotal")+'</span><span id="psub"></span></div><div class="line"><span>'+t("discount")+'</span><span id="pdisc"></span></div><div class="line"><span>'+t("total")+'</span><span class="tot" id="ptot"></span></div><h4>'+t("payMethods")+"</h4>"+
 P.rows.map((r,i)=>'<div class="grid2" style="gap:8px;margin-bottom:6px"><select onchange="pRow('+i+",'m',this.value)\">"+methods.map(m=>'<option value="'+m+'" '+(r.m===m?"selected":"")+">"+mLabel(m)+"</option>").join("")+'</select><div class="row" style="margin:0;flex-wrap:nowrap"><input type="number" min="0" step="0.5" id="pa_'+i+'" value="'+r.a+'" oninput="pRow('+i+",'a',this.value)\"><button class=\"btn sm\" onclick=\"pFill("+i+')">'+t("fill")+"</button>"+(P.rows.length>1?'<button class="btn sm" onclick="pDel('+i+')">✕</button>':"")+"</div></div>").join("")+
 '<div class="row" style="margin-top:0"><button class="btn sm" onclick="pAddRow()">'+t("addMethod")+'</button></div><div class="line"><span>'+t("remaining")+'</span><b id="prem"></b></div><label class="opt"><input type="checkbox" id="ppr" '+(P.print?"checked":"")+"><span>"+t("printReceipt")+'</span></label><div class="row"><button class="btn ok" onclick="payConfirm()">'+t("confirmPay")+'</button><button class="btn" onclick="payCancel()">'+t("cancel")+"</button></div></div>");
 payUpdate();
}
function applyCoupon(){
 const r=couponCheck($("#cpn").value,P.gid);if(r.msg){toast(r.msg);return}
 P.coupon={code:r.c.code,type:r.c.type,value:r.c.value};P.disc={type:"pct",value:0,reason:"",by:null,open:false};P.lines.forEach(l=>{delete l.ld});
 if(P.rows.length===1)P.rows[0].a=pCalc().total;payRender();
}
function removeCoupon(){P.coupon=null;if(P.rows.length===1)P.rows[0].a=pCalc().total;payRender()}
function payUpdate(){
 const c=pCalc(),rem=r2(c.total-P.rows.reduce((s,r)=>s+r.a,0));
 $("#psub").textContent=money(c.sub);$("#pdisc").textContent=money(c.d);$("#ptot").textContent=money(c.total);
 const e=$("#prem");e.textContent=money(rem);e.style.color=Math.abs(rem)<0.005?"var(--ok)":"var(--bad)";
}
function pDisc(){
 P.disc.type=$("#dt").value;P.disc.value=Math.max(0,parseFloat(norm($("#dv").value))||0);P.disc.reason=$("#dr").value;
 if(P.disc.value>0&&!P.disc.by&&can("discount"))P.disc.by=me;
 if(P.rows.length===1){P.rows[0].a=pCalc().total;const e=$("#pa_0");if(e)e.value=P.rows[0].a}
 payUpdate();
}
function pRow(i,k,v){if(k==="a")P.rows[i].a=Math.max(0,parseFloat(norm(v))||0);else P.rows[i].m=v;payUpdate()}
function pAddRow(){const c=pCalc();P.rows.push({m:"card",a:Math.max(0,r2(c.total-P.rows.reduce((s,r)=>s+r.a,0)))});payRender()}
function pDel(i){P.rows.splice(i,1);payRender()}
function pFill(i){const c=pCalc();const o=P.rows.reduce((s,r,k)=>k===i?s:s+r.a,0);P.rows[i].a=Math.max(0,r2(c.total-o));payRender()}
function pLine(i){
 const l=P.lines[i];if(!l)return;const v=Math.max(0,parseFloat(norm($("#ldv_"+i).value))||0);
 l.ld=v>0?{type:$("#ldt_"+i).value,value:v}:null;
 if(v>0&&!P.disc.by&&can("discount"))P.disc.by=me;
 if(P.rows.length===1){P.rows[0].a=pCalc().total;const e=$("#pa_0");if(e)e.value=P.rows[0].a}
 payUpdate();
}
function pAskDisc(){needApproval(u=>{P.disc.open=true;P.disc.by=u;payRender()},payRender)}
function payCancel(){P=null;closeModal()}
function payConfirm(){
 const c=pCalc(),sh=curShift();
 if(!sh){payCancel();requireShift();return}
 if(P.loy&&c.lv<P.loy.value-0.005){toast(t("loyTooBig"));P.loy=null;if(P.rows.length===1)P.rows[0].a=pCalc().total;payRender();return}
 if(c.dm>0&&!P.coupon){
  if(!P.disc.reason.trim()){toast(t("needReason"));return}
  if(!P.disc.by){if(can("discount"))P.disc.by=me;else{toast(t("needSup"));return}}
 }
 const paid=r2(P.rows.reduce((s,r)=>s+r.a,0));
 if(Math.abs(paid-c.total)>0.005){toast(t("payMismatch"));return}
 const now=Date.now(),credit=r2(P.rows.filter(r=>r.m==="credit").reduce((s,r)=>s+r.a,0));
 const disc=P.coupon?{type:P.coupon.type,value:P.coupon.value,amount:c.d,reason:t("couponLbl")+" "+P.coupon.code,by:null}:{type:P.disc.type,value:P.disc.value,amount:c.d,reason:P.disc.reason.trim(),by:P.disc.by?P.disc.by.id:null};
 if(P.loy){const lr=t("loyTitle")+" "+P.loy.name;disc.reason=(disc.reason?disc.reason+" + ":"")+lr;if(!(c.dm>0)){disc.type="amt";disc.value=c.lv}}
 if(P.invId&&S.invoices.some(x=>x.id===P.invId)){toast(t("coAlready"));P=null;closeModal();render();return}
 const inv={id:P.invId||uid(),no:nextNo("invoice"),cashier:me.id,createdAt:now,shift:sh.id,
  lines:P.lines.map((l,k)=>({type:l.type,name:l.name,qty:l.qty,price:l.price,total:r2(l.price*l.qty),ret:0,pid:l.pid||null,ovBy:l.ovBy||null,ld:c.lda[k]>0?c.lda[k]:undefined})),
  sub:c.sub,disc:disc,total:c.total,coupon:P.coupon?P.coupon.code:null,
  payments:P.rows.filter(r=>r.m!=="credit"&&r.a>0).map(r=>({m:r.m,a:r2(r.a),shift:sh.id,at:now})),
  creditAmt:credit,gid:P.gid,visitIds:[],void:null};
 S.invoices.push(inv);stockDeduct(inv);loyPost(inv);
 if(P.coupon){const cc=S.coupons.find(x=>x.code===P.coupon.code);if(cc)cc.used=(cc.used||0)+1;S.couponUses.push({id:uid(),code:P.coupon.code,gid:P.gid,inv:inv.id,at:now})}
 log("invoice","#"+inv.no+" total "+inv.total+(c.d>0?" disc "+c.d+" ("+disc.reason+")":"")+" "+inv.payments.map(p=>p.m+":"+p.a).join(",")+(credit?" credit:"+credit:""));save();
 const cb=P.onDone,cp=P.customPrint,pr=$("#ppr").checked;P=null;closeModal();
 if(cb)cb(inv);
 if(pr){if(cp)cp(inv);else printHTML(receiptInvoice(inv))}
}
function receiptInvoice(inv){
 const u=S.users.find(x=>x.id===inv.cashier);
 let h=rcptHead(t("rcptInvoice"),inv.no,inv.createdAt);
 if(inv.gid)h+=rw(t("guardian"),G(inv.gid).name,true)+"<hr>";
 let any=false;
 (inv.visitIds||[]).forEach(id=>{const v=S.visits.find(x=>x.id===id);if(!v)return;any=true;
  h+='<div class="kid"><div class="b">'+esc(C(v.childId).name)+"</div>"+rw(t("checkIn"),fTime(v.checkIn))+(v.checkOut?rw(t("checkOut"),fTime(v.checkOut)):rw(t("expectedExit"),v.planType==="open"?t("open"):fTime(v.checkIn+v.minutes*60000)))+"</div>"});
 if(any)h+="<hr>";
 inv.lines.forEach(l=>{h+=rw(esc(l.name)+(l.qty>1?" ×"+l.qty:""),money(l.price*l.qty));if(l.ld>0)h+=rw("&nbsp;&nbsp;"+t("discount"),"-"+money(l.ld))});
 h+="<hr>";
 if(inv.disc.amount>0)h+=rw(t("subtotal"),money(inv.sub))+rw(t("discount"),"-"+money(inv.disc.amount));
 h+=rw(t("total"),money(inv.total),true);
 inv.payments.forEach(p=>{h+=rw(mLabel(p.m),money(p.a))});
 if(dueOf(inv)>0)h+=rw(t("due")+" ("+t("m_credit")+")",money(dueOf(inv)),true);
 return h+'<hr><div class="c">'+esc(u?u.name:"")+"</div><div class=\"c\">"+t("thanks")+"</div>";
}

/* ---- POS (cafeteria & extra games) ---- */
let K={cat:"all",cart:[],gid:null,ov:{},showOut:false};
views.pos=function(){posRender()};
function posRender(){
 const cq=K.cart.reduce((a,c)=>a+c.qty,0);
  const outN=S.products.filter(p=>p.active&&tracked(p)&&itemsFree(p)<=0).length;
 const items=S.products.filter(p=>p.active&&(K.cat==="all"||p.cat===K.cat)&&(K.showOut||!tracked(p)||itemsFree(p)>0));
 let total=0;
 const cart=K.cart.map(c=>{const p=S.products.find(x=>x.id===c.id);if(!p)return "";total+=p.price*c.qty;
  return '<div class="line"><span>'+esc(pname(p))+'</span><span><button class="btn sm" onclick="cartQty(\''+c.id+'\',-1)">−</button> <b>'+c.qty+'</b> <button class="btn sm" onclick="cartQty(\''+c.id+'\',1)">+</button> '+money(p.price*c.qty)+"</span></div>"}).join("");
 const gl=K.gid?'<div class="line"><span>'+esc(G(K.gid).name)+'</span><button class="btn sm" onclick="K.gid=null;posRender()">✕</button></div>'+acctLine(K.gid):'<button class="btn sm" onclick="gpModal(id=>{K.gid=id;posRender()})">'+t("linkGuardian")+"</button>";
 $("#view").innerHTML="<h2>"+t("posTitle")+'</h2><div class="grid2"><div class="card"><div class="row" style="margin:0 0 10px">'+pcatBtns(K.cat,"K.cat='@';posRender()")+(outN?'<button class="btn sm '+(K.showOut?"pri":"")+'" onclick="K.showOut=!K.showOut;posRender()">'+(K.showOut?t("hideOut"):t("showOut")+" ("+outN+")")+"</button>":"")+'</div><div class="pgrid">'+
  items.map(p=>'<button class="pbtn" onclick="cartAdd(\''+p.id+'\')"><b>'+esc(pname(p))+"</b><span>"+money(p.price)+"</span></button>").join("")+'</div></div><div class="card" id="cartcard"><h3>'+t("cart")+"</h3>"+gl+"<hr>"+(cart||'<div class="muted">'+t("cartEmpty")+"</div>")+
  '<div class="line"><span>'+t("total")+'</span><span class="tot">'+money(total)+'</span></div><div class="row"><button class="btn ok big" onclick="posPay()">'+t("pay")+'</button><button class="btn" onclick="K.cart=[];K.ov={};K.gid=null;posRender()">'+t("clear")+"</button></div></div></div>";
 {const cb=document.getElementById("cartbar");if(cb)cb.remove();if(cq>0){let tot=0;K.cart.forEach(c=>{const p=S.products.find(x=>x.id===c.id);if(p)tot+=p.price*c.qty});const b=document.createElement("button");b.id="cartbar";b.className="cartbar";b.type="button";b.innerHTML="<span>🛒 "+t("cart")+" ("+cq+")</span><b>"+money(tot)+"</b>";b.onclick=function(){const e=document.getElementById("cartcard");if(e)e.scrollIntoView({behavior:"smooth",block:"start"})};document.body.appendChild(b)}}
}
function stockOv(id,cb){const p=S.products.find(x=>x.id===id);needApproval(u=>{K.ov[id]=u.id;log("oversell approved",(p?pname(p):id)+" by "+u.name);save();cb()},()=>posRender())}
function cartAdd(id){const c=K.cart.find(x=>x.id===id);if(!cartStockOk(id,(c?c.qty:0)+1)&&!K.ov[id]){stockOv(id,()=>cartAdd(id));return}if(c)c.qty++;else K.cart.push({id:id,qty:1});posRender()}
function cartQty(id,d){const c=K.cart.find(x=>x.id===id);if(!c)return;if(d>0&&!cartStockOk(id,c.qty+d)&&!K.ov[id]){stockOv(id,()=>cartQty(id,d));return}c.qty+=d;if(c.qty<=0)K.cart=K.cart.filter(x=>x!==c);posRender()}
function gpModal(cb){window._gp=cb;modal("<h3>"+t("linkGuardian")+'</h3><input id="gps" placeholder="'+t("searchGuardian")+'" oninput="gpSearch(this.value)"><div id="gpres"></div><div class="row"><button class="btn" onclick="closeModal()">'+t("cancel")+"</button></div>")}
function gpSearch(q){$("#gpres").innerHTML=guardianMatches(q).map(g=>'<div class="res" onclick="gpPick(\''+g.id+'\')"><b>'+esc(g.name)+'</b> <span dir="ltr" class="muted">'+esc(phonesTxt(g))+"</span></div>").join("")}
function gpPick(id){const cb=window._gp;window._gp=null;closeModal();if(cb)cb(id)}
function posPay(){
 const lines=K.cart.map(c=>{const p=S.products.find(x=>x.id===c.id);return p?{type:p.cat,name:pname(p),qty:c.qty,price:p.price,pid:p.id,ovBy:K.ov[p.id]||null}:null}).filter(Boolean);
 if(K.cart.some(c=>!cartStockOk(c.id,c.qty)&&!K.ov[c.id])){toast(t("noStock"));return}
 if(!lines.length){toast(t("cartEmpty"));return}
 if(!requireShift())return;
 payOpen({title:t("posTitle"),lines:lines,gid:K.gid,print:true,onDone:()=>{K.cart=[];K.ov={};K.gid=null;toast(t("paidOk"));render()}});
}

/* ---- shifts ---- */
function shiftStats(sh){
 const z=()=>({cash:0,card:0,wallet:0}),net=z(),out=z();
 let sales=0,cnt=0,credit=0,disc=0,voids=0,voidAmt=0,refAmt=0,topups=0;
 const expT=r2((S.expenses||[]).filter(x=>x.shift===sh.id&&!x.void).reduce((a,x)=>a+x.amount,0));
 S.invoices.forEach(i=>{
  i.payments.forEach(p=>{if(p.shift===sh.id)net[p.m]=(net[p.m]||0)+p.a});
  if(i.shift===sh.id&&!i.void){cnt++;sales+=invRevenue(i);topups+=invTopup(i);credit+=i.creditAmt;disc+=i.disc.amount}
  if(i.void&&i.void.shift===sh.id){voids++;i.payments.forEach(p=>{out[p.m]=(out[p.m]||0)+p.a;voidAmt+=p.a})}
 });
 S.refunds.filter(r=>r.shift===sh.id).forEach(r=>{out[r.m]=(out[r.m]||0)+refCash(r);refAmt+=r.a});
 Object.keys(net).forEach(m=>{net[m]=r2(net[m]-(out[m]||0))});
 return {net:net,sales:r2(sales),cnt:cnt,credit:r2(credit),disc:r2(disc),voids:voids,voidAmt:r2(voidAmt),refAmt:r2(refAmt),topups:r2(topups),exp:expT,expected:r2(sh.openingCash+net.cash-expT)};
}
function daySales(){const td=dayKey(Date.now());return r2(S.invoices.reduce((a,i)=>a+(!i.void&&dayKey(i.createdAt)===td?invRevenue(i):0),0))}
views.shift=function(){
 const sh=curShift();let h="<h2>"+t("shiftTitle")+"</h2>";
 if(!sh){
  h+='<div class="card"><h3>'+t("openShift")+'</h3><label>'+t("openingCash")+'<input id="oc" type="number" min="0" step="0.5" value="0"></label><button class="btn pri" onclick="openShift()">'+t("openShift")+"</button></div>";
 }else{
  const st=shiftStats(sh),u=S.users.find(x=>x.id===sh.userId);
  h+='<div class="card"><div class="bar"><h3>'+t("shiftOpen")+" #"+sh.no+'</h3><span class="muted">'+esc(u?u.name:"")+" • "+fTime(sh.openedAt)+'</span></div><div class="kpis">'+
   kpi(t("salesShift"),money(st.sales))+kpi(t("salesToday"),money(daySales()))+kpi(t("openingCash"),money(sh.openingCash))+kpi(mLabel("cash"),money(st.net.cash))+kpi(mLabel("card"),money(st.net.card))+kpi(mLabel("wallet"),money(st.net.wallet))+kpi(mLabel("credit"),money(st.credit))+kpi(t("invoicesN"),st.cnt)+kpi(t("discounts"),money(st.disc))+kpi(t("refunds"),money(st.refAmt+st.voidAmt))+kpi(t("expShift"),money(st.exp))+
   '</div><div class="kpi">'+t("expectedCash")+"<b>"+money(st.expected)+'</b></div><h4>'+t("closeShift")+'</h4>'+denomGrid()+'<label>'+t("countedCash")+'<input id="cc" type="number" min="0" step="0.5" oninput="shiftDiff()"></label><div id="sdiff" class="line"></div><label>'+t("notes")+'<input id="cnote3"></label><label class="opt"><input type="checkbox" id="csp" checked><span>'+t("printShiftReport")+'</span></label><button class="btn bad" onclick="closeShift()">'+t("closeShift")+"</button></div>";
 }
 const past=S.shifts.filter(s=>s.status==="closed").sort((a,b)=>b.no-a.no).slice(0,10);
 h+='<div class="card"><h3>'+t("pastShifts")+'</h3><table><thead><tr><th>#</th><th>'+t("cashier")+"</th><th>"+t("openedAt")+"</th><th>"+t("closedAt")+"</th><th>"+t("expected")+"</th><th>"+t("counted")+"</th><th>"+t("diff")+"</th><th></th></tr></thead><tbody>"+
  (past.length?past.map(s=>{const u=S.users.find(x=>x.id===s.userId);return "<tr><td>"+s.no+"</td><td>"+esc(u?u.name:"")+"</td><td>"+fDate(s.openedAt)+" "+fTime(s.openedAt)+"</td><td>"+fTime(s.closedAt)+"</td><td>"+money(s.expected)+"</td><td>"+money(s.counted)+'</td><td><span class="tag '+(s.diff<0?"over":s.diff>0?"soon":"ok")+'">'+diffText(s.diff)+'</span></td><td><button class="btn sm" onclick="printShift(\''+s.id+"')\">"+t("reprint")+"</button></td></tr>"}).join(""):'<tr><td colspan="8" class="muted">'+t("none")+"</td></tr>")+"</tbody></table></div>";
 $("#view").innerHTML=h;if(sh)shiftDiff();
};
function diffText(d){return d<0?t("diffShort")+" "+money(-d):d>0?t("diffOver")+" "+money(d):t("diffZero")}
const DENOMS=[200,100,50,20,10,5];
function denomGrid(){return '<div class="card" style="margin:8px 0;padding:10px"><b>'+t("denomTitle")+'</b><div class="fgrid" style="margin-top:6px">'+DENOMS.map(d=>'<label>'+d+' × <input class="dn" data-d="'+d+'" type="number" min="0" step="1" inputmode="numeric" placeholder="0" oninput="denomSum()"></label>').join("")+'<label>'+t("denomOther")+'<input id="dnx" type="number" min="0" step="0.5" inputmode="decimal" placeholder="0" oninput="denomSum()"></label></div><div class="line"><span>'+t("denomTotal")+'</span><b id="dnt">0</b></div></div>'}
function denomRead(){const o={};let tot=0,any=false;document.querySelectorAll(".dn").forEach(i=>{const n=Math.max(0,Math.floor(parseFloat(norm(i.value))||0));if(n){o[i.dataset.d]=n;tot+=n*(+i.dataset.d);any=true}});const x=Math.max(0,parseFloat(norm(($("#dnx")||{}).value||""))||0);if(x){o.other=x;tot+=x;any=true}return {o:o,tot:r2(tot),any:any}}
function denomSum(){const r=denomRead();$("#dnt").textContent=money(r.tot);if(r.any){$("#cc").value=r.tot;shiftDiff()}}
function shiftDiff(){
 const sh=curShift(),e=$("#sdiff");if(!sh||!e)return;const raw=$("#cc").value;
 if(raw===""){e.textContent="";return}
 const d=r2(parseFloat(norm(raw))-shiftStats(sh).expected);e.innerHTML="<span>"+t("diff")+'</span><b style="color:'+(d<0?"var(--bad)":d>0?"var(--warn)":"var(--ok)")+'">'+diffText(d)+"</b>";
}
function openShift(){
 if(curShift()){render();return}
 const oc=parseFloat(norm($("#oc").value));if(!isFinite(oc)||oc<0){toast(t("badAge"));return}
 S.shifts.push({id:uid(),no:nextNo("shift"),userId:me.id,openedAt:Date.now(),openingCash:oc,status:"open"});
 log("open shift","opening cash "+oc);save();render();
}
function closeShift(){
 const sh=curShift();if(!sh)return;
 if(!(sh.userId===me.id||can("approve"))){toast(t("shiftNotYours"));return}
 const raw=$("#cc").value,cnt=parseFloat(norm(raw));
 if(raw===""||!isFinite(cnt)||cnt<0){toast(t("needCounted"));return}
 const st=shiftStats(sh);if(!confirm(t("confirmClose")))return;
 sh.status="closed";sh.closedAt=Date.now();sh.closedBy=me.id;sh.expected=st.expected;sh.counted=cnt;{const dr=denomRead();if(dr.any&&Math.abs(dr.tot-cnt)<0.01)sh.denoms=dr.o}sh.diff=r2(cnt-st.expected);sh.note=$("#cnote3").value.trim();
 const pr=$("#csp").checked;log("close shift","#"+sh.no+" expected "+sh.expected+" counted "+cnt+" diff "+sh.diff+(sh.note?" ("+sh.note+")":""));save();
 if(pr)printHTML(shiftReport(sh));toast(t("saved"));render();
}
function printShift(id){const s=S.shifts.find(x=>x.id===id);if(s)printHTML(shiftReport(s))}
function shiftReport(sh){
 const st=shiftStats(sh),u=S.users.find(x=>x.id===sh.userId),exp=sh.status==="closed"?sh.expected:st.expected;
 let h="<h1>"+esc(S.settings.venue)+"</h1>"+(S.settings.branch?'<div class="c">'+esc(S.settings.branch)+"</div>":"")+"<h2>"+t("shiftReport")+" #"+sh.no+"</h2><hr>"+
  rw(t("cashier"),u?u.name:"")+rw(t("openedAt"),fDate(sh.openedAt)+" "+fTime(sh.openedAt))+(sh.closedAt?rw(t("closedAt"),fDate(sh.closedAt)+" "+fTime(sh.closedAt)):"")+"<hr>"+
  rw(t("openingCash"),money(sh.openingCash))+rw(mLabel("cash"),money(st.net.cash))+rw(mLabel("card"),money(st.net.card))+rw(mLabel("wallet"),money(st.net.wallet))+rw(mLabel("credit"),money(st.credit))+"<hr>"+
  rw(t("invoicesN"),String(st.cnt))+rw(t("sales"),money(st.sales))+rw(t("discounts"),money(st.disc))+rw(t("refunds"),money(st.refAmt))+rw(t("voidedN"),st.voids+" / "+money(st.voidAmt))+rw(t("expShift"),money(st.exp))+"<hr>"+
  rw(t("expectedCash"),money(exp),true);
 if(sh.status==="closed")h+=rw(t("countedCash"),money(sh.counted),true)+(sh.denoms?rw(t("denomTitle"),Object.keys(sh.denoms).map(k=>k==="other"?t("denomOther")+" "+sh.denoms[k]:k+"×"+sh.denoms[k]).join(" · "),true):"")+rw(t("diff"),diffText(sh.diff),true)+(sh.note?'<div class="c">'+esc(sh.note)+"</div>":"");
 return h;
}

/* ---- invoices, collect, void, refund ---- */
let iDay=null;
/* فلتر وترتيب الفواتير: من/إلى تاريخ، من/إلى وقت داخل اليوم، رقم الفاتورة (رقم أو مدى 100-120 أو عدة أرقام 5,9)، الحالة، والترتيب */
let IF={from:"",to:"",tf:"",tt:"",no:"",st:"all",sort:"new"};
const tKey=ts=>new Date(ts).toLocaleTimeString("en-GB",{timeZone:TZ,hour:"2-digit",minute:"2-digit",hour12:false}).replace(/^24/,"00");
function invNoMatch(q,no){
 q=norm(String(q||"")).replace(/\s+/g,"");if(!q)return true;
 return q.split(/[,،;]/).filter(Boolean).some(p=>{
  const m=p.match(/^(\d+)-(\d+)$/);if(m){const lo=+m[1],hi=+m[2];return no>=Math.min(lo,hi)&&no<=Math.max(lo,hi)}
  return /^\d+$/.test(p)&&+p===no});
}
function invFilter(list){
 const today=dayKey(Date.now()),f=IF.from||iDay||today,tt_=IF.to||IF.from||iDay||today,lo=f<=tt_?f:tt_,hi=f<=tt_?tt_:f;
 let r=list.filter(i=>{const d=dayKey(i.createdAt);if(d<lo||d>hi)return false;
  if(IF.tf||IF.tt){const k=tKey(i.createdAt),a=IF.tf||"00:00",b=IF.tt||"23:59";if(a<=b){if(k<a||k>b)return false}else if(k<a&&k>b)return false}
  if(!invNoMatch(IF.no,i.no))return false;
  const due=dueOf(i);
  if(IF.st==="paid"&&(i.void||due>0))return false;
  if(IF.st==="credit"&&(i.void||!(due>0)))return false;
  if(IF.st==="void"&&!i.void)return false;
  if(IF.st==="ref"&&!(refundedOf(i)>0))return false;
  return true});
 const cmp={new:(a,b)=>b.createdAt-a.createdAt||b.no-a.no,old:(a,b)=>a.createdAt-b.createdAt||a.no-b.no,totD:(a,b)=>b.total-a.total||b.no-a.no,totA:(a,b)=>a.total-b.total||a.no-b.no,noD:(a,b)=>b.no-a.no,noA:(a,b)=>a.no-b.no}[IF.sort]||((a,b)=>b.no-a.no);
 return r.sort(cmp);
}
function invSet(k,v){PG.inv=0;IF[k]=v;if(k==="from"||k==="to")iDay=null;render()}
function invReset(){PG.inv=0;IF={from:"",to:"",tf:"",tt:"",no:"",st:"all",sort:"new"};iDay=null;render()}
views.invoices=function(){
 if(!iDay&&!IF.from)iDay=dayKey(Date.now());
 const list=invFilter(S.invoices),shown=list.filter(i=>!i.void),sum=r2(shown.reduce((a,i)=>a+i.total,0));
 const df=IF.from||iDay||dayKey(Date.now()),dt=IF.to||IF.from||iDay||dayKey(Date.now());
 const pgI=pgClamp("inv",list.length);
 const opt=(v,l,cur)=>'<option value="'+v+'" '+(cur===v?"selected":"")+">"+t(l)+"</option>";
 $("#view").innerHTML='<div class="bar"><h2>'+t("invoices")+'</h2><span class="muted">'+list.length+" • "+t("total")+" "+money(sum)+'</span></div><div class="card"><div class="fgrid"><label>'+t("invFrom")+'<input type="date" value="'+df+'" onchange="invSet(\'from\',this.value)"></label><label>'+t("invTo")+'<input type="date" value="'+dt+'" onchange="invSet(\'to\',this.value)"></label><label>'+t("invTimeFrom")+'<input type="time" value="'+IF.tf+'" onchange="invSet(\'tf\',this.value)"></label><label>'+t("invTimeTo")+'<input type="time" value="'+IF.tt+'" onchange="invSet(\'tt\',this.value)"></label><label>'+t("invNoF")+'<input id="invno" placeholder="105 / 100-120 / 5,9" value="'+esc(IF.no)+'" onchange="invSet(\'no\',this.value)"></label><label>'+t("status")+'<select onchange="invSet(\'st\',this.value)">'+opt("all","invAll",IF.st)+opt("paid","paidTag",IF.st)+opt("credit","creditTag",IF.st)+opt("void","voided",IF.st)+opt("ref","refunds",IF.st)+'</select></label><label>'+t("invSort")+'<select onchange="invSet(\'sort\',this.value)">'+opt("new","sortNew",IF.sort)+opt("old","sortOld",IF.sort)+opt("noD","sortNoD",IF.sort)+opt("noA","sortNoA",IF.sort)+opt("totD","sortTotD",IF.sort)+opt("totA","sortTotA",IF.sort)+'</select></label></div><div class="row"><button class="btn sm" onclick="invReset()">'+t("invReset")+'</button></div></div><div class="card"><table><thead><tr><th>#</th><th>'+t("time")+"</th><th>"+t("cashier")+"</th><th>"+t("items")+"</th><th>"+t("total")+"</th><th>"+t("method")+"</th><th>"+t("status")+"</th><th></th></tr></thead><tbody>"+
 (list.length?list.slice(pgI.from,pgI.from+AUD_PS).map(i=>{
  const u=S.users.find(x=>x.id===i.cashier),due=dueOf(i),ref=refundedOf(i);
  const items=i.lines.map(l=>l.name+(l.qty>1?"×"+l.qty:"")).join("، ");
  const st=i.void?'<span class="tag over">'+t("voided")+"</span>":due>0?'<span class="tag soon">'+t("creditTag")+" "+money(due)+"</span>":'<span class="tag ok">'+t("paidTag")+"</span>";
  return "<tr><td>"+i.no+"</td><td>"+(df!==dt?dayKey(i.createdAt)+" ":"")+fTime(i.createdAt)+"</td><td>"+esc(u?u.name:"")+"</td><td>"+esc(items.length>46?items.slice(0,46)+"…":items)+"</td><td>"+money(i.total)+(i.disc.amount?'<div class="muted">−'+money(i.disc.amount)+"</div>":"")+"</td><td>"+(i.payments.map(p=>mLabel(p.m)+" "+money(p.a)).join("، ")||"–")+"</td><td>"+st+(ref?'<div class="muted">'+t("refunds")+" "+money(ref)+"</div>":"")+'</td><td><button class="btn sm" onclick="printInv(\''+i.id+"')\">"+t("reprint")+"</button> "+
   (!i.void&&due>0?'<button class="btn sm" onclick="collectModal(\''+i.id+"')\">"+t("collect")+"</button> ":"")+(!i.void?'<button class="btn sm" onclick="refundStart(\''+i.id+"')\">"+t("refundInv")+'</button> <button class="btn sm" onclick="voidStart(\''+i.id+"')\">"+t("voidInv")+"</button>":"")+"</td></tr>";
 }).join(""):'<tr><td colspan="8" class="muted">'+t("none")+"</td></tr>")+"</tbody></table>"+(list.length>AUD_PS?'<div class="muted" style="text-align:center;margin-top:8px">'+pgInfo(pgI.from,list.length)+"</div>":"")+pgPager("inv",pgI.cur,pgI.pages)+"</div>";
};
function printInv(id){const i=S.invoices.find(x=>x.id===id);if(i)printHTML(receiptInvoice(i))}
function collectModal(id){
 const i=S.invoices.find(x=>x.id===id);if(!i)return;
 modal("<h3>"+t("collect")+" #"+i.no+'</h3><div class="line"><span>'+t("due")+"</span><b>"+money(dueOf(i))+'</b></div><label>'+t("method")+'<select id="cm">'+PAYM.map(m=>'<option value="'+m+'">'+mLabel(m)+"</option>").join("")+'</select></label><label>'+t("amount")+'<input id="ca2" type="number" min="0" step="0.5" value="'+dueOf(i)+'"></label><div class="row"><button class="btn ok" onclick="collectDo(\''+id+'\')">'+t("collect")+'</button><button class="btn" onclick="closeModal()">'+t("cancel")+"</button></div>");
}
function collectDo(id){
 const i=S.invoices.find(x=>x.id===id),a=r2(parseFloat(norm($("#ca2").value)));
 if(!i||!(a>0)||a>dueOf(i)+0.005){toast(t("payMismatch"));return}
 if(!requireShift())return;
 i.payments.push({m:$("#cm").value,a:a,shift:curShift().id,at:Date.now()});loyCollect(i,a);
 log("collect","invoice #"+i.no+" "+a);save();closeModal();render();
}
function voidStart(id){
 const i=S.invoices.find(x=>x.id===id);if(!i||i.void)return;
 if(refundedOf(i)>0){toast(t("voidHasRefunds"));return}
 if(i.lines.some(l=>l.type==="party")){toast(t("voidParty"));return}
 const sub=S.subs.find(s=>s.invoiceId===i.id);if(sub&&sub.usage.length){toast(t("voidPkgUsed"));return}
 needApproval(u=>{
  modal("<h3>"+t("voidInv")+" #"+i.no+'</h3><label>'+t("voidReason")+'<input id="vr"></label><div class="row"><button class="btn bad" onclick="voidDo(\''+id+"','"+u.id+"')\">"+t("confirmVoid")+'</button><button class="btn" onclick="closeModal()">'+t("cancel")+"</button></div>");
 },closeModal);
}
function voidDo(id,ap){
 const i=S.invoices.find(x=>x.id===id),reason=$("#vr").value.trim();
 if(!i||i.void)return;if(!reason){toast(t("needReason"));return}
 if(!requireShift())return;
 const now=Date.now();
 i.void={by:me.id,approvedBy:ap,at:now,reason:reason,shift:curShift().id};
 (i.visitIds||[]).forEach(vid=>{const v=S.visits.find(x=>x.id===vid);if(v&&v.status==="in"&&v.invoiceId===i.id){v.prepaid=false;v.invoiceId=null}});
 stockRestore(i);loyVoid(i);
 const sub=S.subs.find(s=>s.invoiceId===i.id);if(sub)sub.status="void";
 if(i.coupon){const cc=S.coupons.find(x=>x.code===i.coupon);if(cc)cc.used=Math.max(0,(cc.used||0)-1);S.couponUses=S.couponUses.filter(u=>u.inv!==i.id)}
 log("void invoice","#"+i.no+" "+reason);save();closeModal();render();
}
function refundStart(id){const i=S.invoices.find(x=>x.id===id);if(!i||i.void)return;needApproval(u=>refundForm(id,u.id),closeModal)}
function refundForm(id,ap){
 const i=S.invoices.find(x=>x.id===id);window._rf={id:id,ap:ap,amt:0};
 modal("<h3>"+t("refundInv")+" #"+i.no+"</h3>"+i.lines.map((l,k)=>{const mx=refMax(l);return '<div class="line"><span>'+esc(l.name)+" ("+money(l.price)+")</span><input type=\"number\" id=\"rq"+k+"\" min=\"0\" max=\""+mx+"\" value=\"0\" style=\"width:70px\" "+(mx<=0?"disabled":"")+' oninput="refCalc()"></div>'}).join("")+
  '<label>'+t("refundMethod")+'<select id="rm">'+PAYM.map(m=>'<option value="'+m+'">'+mLabel(m)+"</option>").join("")+'</select></label><label>'+t("voidReason")+'<input id="rr"></label><div class="line"><span>'+t("refundAmount")+'</span><span class="tot" id="ramt">'+money(0)+'</span></div><div class="muted" id="rsplit"></div><div class="row"><button class="btn bad" onclick="refundDo()">'+t("confirmRefund")+'</button><button class="btn" onclick="closeModal()">'+t("cancel")+"</button></div>");
}
/* سعر الوحدة الفعلي المدفوع للسطر: بعد خصم الصنف ثم نصيبه من خصم الفاتورة (الشحن لا يدخل في الخصم فلا يُخفِّض نسبته) */
function lineUnitNet(i,l){
 const own=(l.ld||0),sumLd=r2(i.lines.reduce((x,y)=>x+(y.ld||0),0)),elig=r2(i.lines.reduce((x,y)=>x+(y.type==="topup"?0:y.price*y.qty),0));
 const rest=elig-sumLd,invD=Math.max(0,r2((i.disc&&i.disc.amount||0)-sumLd)),f=rest>0?Math.max(0,1-invD/rest):1;
 return ((l.price*l.qty-own)*f)/Math.max(1,l.qty)}
function refItems(){
 const i=S.invoices.find(x=>x.id===window._rf.id),items=[];let a=0;
 i.lines.forEach((l,k)=>{const q=Math.min(Math.max(0,parseInt(norm($("#rq"+k).value),10)||0),refMax(l));if(q>0){items.push({k:k,q:q});a+=q*lineUnitNet(i,l)}});
 return {i:i,items:items,amt:r2(a)};
}
function refSplit(i,amt){const cash=Math.max(0,r2(amt-dueOf(i)));return {cash:cash,debt:r2(amt-cash)}}
function refCalc(){const r=refItems();$("#ramt").textContent=money(r.amt);const e=$("#rsplit"),s=refSplit(r.i,r.amt);if(e)e.textContent=r.amt>0&&s.debt>0?t("refSplit").replace("#",money(s.cash)).replace("#",money(s.debt)):""}
function refundDo(){
 const r=refItems(),reason=$("#rr").value.trim();
 if(!r.items.length||!(r.amt>0)){toast(t("nothingToRefund"));return}
 if(!reason){toast(t("needReason"));return}
 if(!requireShift())return;
 const sp=refSplit(r.i,r.amt);   /* ما لم يُدفع بعد (آجل) يخفّض المديونية أولًا ولا يخرج نقدًا */
 S.refunds.push({id:uid(),inv:r.i.id,items:r.items,a:r.amt,cash:sp.cash,m:$("#rm").value,reason:reason,by:me.id,approvedBy:window._rf.ap,at:Date.now(),shift:curShift().id});
 loyRefund(r.i.id,r.amt);
 r.items.forEach(x=>{r.i.lines[x.k].ret=(r.i.lines[x.k].ret||0)+x.q});stockRefund(r.i,r.items);
 log("refund","invoice #"+r.i.no+" "+r.amt+(sp.debt>0?" (cash "+sp.cash+", debt -"+sp.debt+")":"")+" "+reason);save();closeModal();render();
}

/* ---- product catalog (settings) ---- */
function productsCard(){
 return '<div class="card"><div class="bar"><h3>'+t("products")+'</h3><span><button class="btn sm" onclick="pcatModal()">'+t("pcatManage")+'</button> <button class="btn sm pri" onclick="productModal(\'\')">'+t("addProduct")+'</button></span></div><table><thead><tr><th>'+t("name")+"</th><th>"+t("category")+"</th><th>"+t("price")+"</th><th>"+t("active")+"</th><th></th></tr></thead><tbody>"+
 S.products.map(p=>"<tr><td>"+esc(pname(p))+"</td><td>"+esc(pcatName(p.cat))+"</td><td>"+money(p.price)+"</td><td>"+(p.active?"✔":"✘")+'</td><td><button class="btn sm" onclick="productModal(\''+p.id+"')\">"+t("edit")+"</button> <button class=\"btn sm bad\" onclick=\"productDelete(\'"+p.id+"\')\">"+t("del")+"</button></td></tr>").join("")+"</tbody></table></div>";
}
function pcatModal(){
 if(!can("settings"))return;
 const L=pcatsCustom();
 modal("<h3>"+t("pcatManage")+'</h3><div class="muted">'+t("pcatNote")+"</div><hr>"+
  ["cafe","game"].map(id=>'<div class="line"><span>'+esc(pcatBuilt(id))+' <span class="muted">('+t("pcatBuilt")+')</span></span><span><button class="btn sm" onclick="pcatRenameBuilt(\''+id+'\')">'+t("edit")+"</button></span></div>").join("")+(L.length?L.map(c=>'<div class="line"><span>'+esc(c.ar)+" / "+esc(c.en)+'</span><span><button class="btn sm" onclick="pcatEdit(\''+c.id+'\')">'+t("edit")+'</button> <button class="btn sm bad" onclick="pcatDel(\''+c.id+'\')">'+t("del")+"</button></span></div>").join(""):'<div class="muted">'+t("none")+"</div>")+
  '<hr><label>'+t("nameAr")+'<input id="pcn1"></label><label>'+t("nameEn")+'<input id="pcn2"></label><div class="row"><button class="btn pri" onclick="pcatAdd()">'+t("pcatAdd")+'</button><button class="btn" onclick="closeModal()">'+t("close")+"</button></div>");
}
function pcatAdd(){
 if(!can("settings"))return;
 const ar=$("#pcn1").value.trim(),en=$("#pcn2").value.trim()||ar;if(!ar){toast(t("needName"));return}
 const all=pcatPairs().map(c=>c[1].toLowerCase());if(all.includes(ar.toLowerCase())||all.includes(en.toLowerCase())){toast(t("pcatDup"));return}
 S.settings.pcats=pcatsCustom().concat([{id:"pc_"+uid(),ar:ar,en:en}]);log("new product category",ar);save();pcatModal();render()}
function pcatEdit(id){
 const c=pcatsCustom().find(x=>x.id===id);if(!c||!can("settings"))return;
 const ar=prompt(t("nameAr"),c.ar);if(ar===null)return;const en=prompt(t("nameEn"),c.en);if(en===null)return;
 if(!ar.trim()){toast(t("needName"));return}
 c.ar=ar.trim();c.en=en.trim()||ar.trim();log("edit product category",c.ar);save();pcatModal();render()}
function pcatRenameBuilt(id){
 if(!can("settings")||(id!=="cafe"&&id!=="game"))return;
 const cur=(S.settings.pcatNames||{})[id]||{ar:t(id==="cafe"?"catCafe":"catGame"),en:""};
 const def=D[id==="cafe"?"catCafe":"catGame"];
 const ar=prompt(t("nameAr"),cur.ar||def[0]);if(ar===null)return;const en=prompt(t("nameEn"),cur.en||def[1]);if(en===null)return;
 if(!ar.trim()){toast(t("needName"));return}
 const others=pcatPairs().filter(c=>c[0]!==id).map(c=>c[1].toLowerCase());
 if(others.includes(ar.trim().toLowerCase())||others.includes((en.trim()||ar.trim()).toLowerCase())){toast(t("pcatDup"));return}
 S.settings.pcatNames=Object.assign({},S.settings.pcatNames||{},{[id]:{ar:ar.trim(),en:en.trim()||ar.trim()}});
 log("rename product category",ar.trim());save();pcatModal();render()}
function pcatDel(id){
 const c=pcatsCustom().find(x=>x.id===id);if(!c||!can("settings"))return;
 if(S.products.some(p=>p.cat===id)){toast(t("pcatInUse"));return}
 if(!confirm(t("pcatDelConf")+"\n"+c.ar))return;
 S.settings.pcats=pcatsCustom().filter(x=>x.id!==id);log("delete product category",c.ar);save();pcatModal();render()}
function productDelete(id){
 if(!can("settings"))return;
 const p=S.products.find(x=>x.id===id);if(!p)return;
 if(S.invoices.some(i=>(i.lines||[]).some(l=>l.pid===id))){toast(t("prodDelHas"));return}
 if(!confirm(t("prodDelConf")+"\n"+pname(p)))return;
 S.products.splice(S.products.indexOf(p),1);K.cart=K.cart.filter(c=>c.id!==id);delete K.ov[id];
 log("delete product",pname(p));save();toast(t("prodDeleted"));render();
}
function productModal(id){
 const p=id?S.products.find(x=>x.id===id):null;
 modal("<h3>"+(p?t("edit"):t("addProduct"))+'</h3><label>'+t("nameAr")+'<input id="pn1" value="'+esc(p?p.name.ar:"")+'"></label><label>'+t("nameEn")+'<input id="pn2" value="'+esc(p?p.name.en:"")+'"></label><label>'+t("category")+'<select id="pc">'+pcatPairs().map(c=>'<option value="'+esc(c[0])+'" '+((p?p.cat:"cafe")===c[0]?"selected":"")+">"+esc(c[1])+"</option>").join("")+'</select></label><label>'+t("price")+'<input id="pp1" type="number" min="0" step="0.5" value="'+(p?p.price:"")+'"></label><label>'+t("prodCost")+'<input id="pcost" type="number" min="0" step="0.01" value="'+(p&&p.cost?p.cost:"")+'"></label><label class="opt"><input type="checkbox" id="pa1" '+(!p||p.active?"checked":"")+"><span>"+t("active")+'</span></label><div class="row"><button class="btn pri" onclick="saveProduct(\''+(id||"")+'\')">'+t("save")+'</button><button class="btn" onclick="closeModal()">'+t("cancel")+"</button></div>");
}
function saveProduct(id){
 const ar=$("#pn1").value.trim(),en=$("#pn2").value.trim()||ar,price=parseFloat(norm($("#pp1").value));
 if(!ar){toast(t("needName"));return}if(!isFinite(price)||price<0){toast(t("badAge"));return}
 const cost=Math.max(0,parseFloat(norm($("#pcost").value))||0);const o={name:{ar:ar,en:en},cat:$("#pc").value,price:price,cost:cost,active:$("#pa1").checked};
 const fl=x=>({name:x.name&&x.name.ar,cat:x.cat,price:x.price,cost:x.cost||0,active:x.active}),bfP=id?fl(S.products.find(x=>x.id===id)):null;
 if(id)Object.assign(S.products.find(x=>x.id===id),o);else S.products.push(Object.assign({id:uid()},o));
 log(id?"edit product":"new product",id?ar+" — "+(chgTxt(bfP,fl(o),{name:t("name"),cat:t("category"),price:t("price"),cost:t("prodCost"),active:t("active")})||"no change"):ar+" "+price);save();closeModal();render();
}

/* ============ Phase 3: packages, prepaid wallet, coupons ============ */
const balanceOf=g=>S.balances[g]||0;
const activeSubs=g=>S.subs.filter(s=>s.gid===g&&s.status==="active"&&s.remaining>0&&s.expiresAt>Date.now()).sort((a,b)=>a.expiresAt-b.expiresAt);
const pkgAvail=g=>activeSubs(g).reduce((s,x)=>s+x.remaining,0);
const openRate=()=>{const p=S.settings.plans.find(x=>x.type==="open");return p?p.rate:0};
const refMax=l=>(l.type==="package"||l.type==="topup"||l.type==="party")?0:l.qty-(l.ret||0);
const invTopup=i=>r2(i.lines.reduce((s,l)=>s+(l.type==="topup"?l.price*l.qty:0),0));
const invRevenue=i=>r2(i.total-invTopup(i));
function pkgDeduct(g,mins,vid){let left=mins;activeSubs(g).forEach(s=>{if(left<=0)return;const u=Math.min(left,s.remaining);s.remaining-=u;left-=u;s.usage.push({visit:vid,mins:u,at:Date.now()});if(s.remaining<=0)s.status="used"})}
function acctLine(g){const a=pkgAvail(g);if(!a)return "";return '<div class="muted">'+t("packagesLeft")+": "+fMin(a)+"</div>"}
function couponCheck(code,gid){
 const c=S.coupons.find(x=>x.active&&x.code.toLowerCase()===String(code).trim().toLowerCase());
 if(!c)return {msg:t("cpInvalid")};
 if(c.expires&&Date.now()>c.expires)return {msg:t("cpExpired")};
 if(c.maxUses&&c.used>=c.maxUses)return {msg:t("cpMax")};
 if(c.oncePerGuardian){if(!gid)return {msg:t("cpNeedG")};if(S.couponUses.some(u=>u.code===c.code&&u.gid===gid))return {msg:t("cpOnce")}}
 return {c:c};
}

/* ---- Phase 3 UI: sell package, top-up, account ---- */
function sellPackage(gid){
 const list=S.packages.filter(p=>p.active);if(!list.length){toast(t("noPackages"));return}
 modal("<h3>"+t("sellPackage")+" – "+esc(G(gid).name)+"</h3>"+list.map(p=>'<div class="opt" onclick="sellPkgPay(\''+gid+"','"+p.id+"')\"><span><b>"+esc(p.name[lang]||p.name.ar)+"</b> • "+p.hours+" "+t("hoursShort")+" • "+money(p.price)+" • "+p.validDays+" "+t("daysShort")+"</span></div>").join("")+'<div class="row"><button class="btn" onclick="closeModal()">'+t("cancel")+"</button></div>");
}
function sellPkgPay(gid,pid){
 const p=S.packages.find(x=>x.id===pid);if(!p)return;if(!requireShift())return;
 payOpen({title:t("sellPackage"),lines:[{type:"package",name:p.name[lang]||p.name.ar,qty:1,price:p.price}],gid:gid,print:true,onDone:inv=>{
  const now=Date.now();S.subs.push({id:uid(),gid:gid,pkgId:p.id,name:p.name,total:p.hours*60,remaining:p.hours*60,purchasedAt:now,expiresAt:now+p.validDays*86400000,invoiceId:inv.id,status:"active",usage:[]});
  log("sell package",p.name.ar+" / "+G(gid).name);save();toast(t("pkgSoldOk"));render()}});
}
function acctModal(gid){
 const subs=S.subs.filter(s=>s.gid===gid).sort((a,b)=>b.purchasedAt-a.purchasedAt);
 modal("<h3>"+esc(G(gid).name)+" – "+t("account")+'</h3><h4>'+t("packages")+"</h4>"+
 (subs.length?subs.map(s=>{const st=s.status==="void"?"st_void":s.status==="used"?"st_used":(s.expiresAt<Date.now()?"st_expired":"st_active");return '<div class="line"><span>'+esc(s.name[lang]||s.name.ar)+"</span><span>"+fMin(s.remaining)+" / "+fMin(s.total)+" • "+t("expires")+" "+fDate(s.expiresAt)+' <span class="tag '+(st==="st_active"?"ok":"over")+'">'+t(st)+"</span></span></div>"}).join(""):'<div class="muted">'+t("none")+"</div>")+
 '<div class="row"><button class="btn" onclick="closeModal()">'+t("close")+"</button></div>");
}
function guardianRows(){
 const q=norm(($("#gq")||{}).value||"");
 const all=(q?guardianMatches(q):S.guardians.slice().sort((a,b)=>a.name.localeCompare(b.name,"ar"))),pg=pgClamp("gd",all.length),list=all.slice(pg.from,pg.from+AUD_PS);
 $("#grows").innerHTML=list.length?list.map(g=>{
  const kids=S.children.filter(c=>c.guardianId===g.id);
  return '<div class="card"><div class="bar"><div><b>'+esc(g.name)+'</b> <span dir="ltr" class="muted">'+esc(phonesTxt(g))+'</span>'+(g.notes?'<div class="muted">'+esc(g.notes)+"</div>":"")+acctLine(g.id)+'</div><div class="row" style="margin:0"><button class="btn sm" onclick="sellPackage(\''+g.id+"')\">"+t("sellPackage")+'</button><button class="btn sm" onclick="acctModal(\''+g.id+"')\">"+t("account")+'</button>'+(activeSubs(g.id).length?'<button class="btn sm" onclick="waGuardianPkg(\''+g.id+"')\">"+t("waBtn")+" – "+t("pkgTag")+"</button>":"")+'<button class="btn sm" onclick="guardianModal(\''+g.id+"')\">"+t("edit")+"</button></div></div>"+
   kids.map(c=>'<div class="line"><span>'+esc(c.name)+" • "+c.age+" "+t("years")+(c.notes?' <span class="muted">('+esc(c.notes)+")</span>":"")+'</span><span><span class="muted">'+S.visits.filter(v=>v.childId===c.id).length+" "+t("visitsCount")+'</span> <button class="btn sm" onclick="childModal(\''+g.id+"','"+c.id+"')\">"+t("edit")+"</button></span></div>").join("")+
   '<div class="row"><button class="btn sm" onclick="childModal(\''+g.id+"','')\">"+t("addChild")+"</button></div></div>";
 }).join("")+(all.length>AUD_PS?'<div class="muted" style="text-align:center;margin-top:8px">'+pgInfo(pg.from,all.length)+"</div>"+auditPager(pg.cur,pg.pages,"gdGo("):""):'<div class="muted">'+t("none")+"</div>";
}
function gdGo(n){PG.gd=n;guardianRows();const e=document.getElementById("view");if(e&&e.scrollIntoView)e.scrollIntoView()}
/* ---- settings: packages & coupons ---- */
function packagesCard(){
 return '<div class="card"><div class="bar"><h3>'+t("packages")+'</h3><button class="btn sm pri" onclick="packageModal(\'\')">'+t("addPackage")+'</button></div><table><thead><tr><th>'+t("name")+"</th><th>"+t("hours")+"</th><th>"+t("price")+"</th><th>"+t("validDays")+"</th><th>"+t("active")+"</th><th></th></tr></thead><tbody>"+
 S.packages.map(p=>"<tr><td>"+esc(p.name[lang]||p.name.ar)+"</td><td>"+p.hours+"</td><td>"+money(p.price)+"</td><td>"+p.validDays+"</td><td>"+(p.active?"✔":"✘")+'</td><td><button class="btn sm" onclick="packageModal(\''+p.id+"')\">"+t("edit")+"</button></td></tr>").join("")+"</tbody></table></div>";
}
function packageModal(id){
 const p=id?S.packages.find(x=>x.id===id):null;
 modal("<h3>"+(p?t("edit"):t("addPackage"))+'</h3><label>'+t("nameAr")+'<input id="kn1" value="'+esc(p?p.name.ar:"")+'"></label><label>'+t("nameEn")+'<input id="kn2" value="'+esc(p?p.name.en:"")+'"></label><label>'+t("hours")+'<input id="kh" type="number" min="1" step="0.5" value="'+(p?p.hours:"")+'"></label><label>'+t("price")+'<input id="kp" type="number" min="0" step="0.5" value="'+(p?p.price:"")+'"></label><label>'+t("validDays")+'<input id="kv" type="number" min="1" value="'+(p?p.validDays:30)+'"></label><label class="opt"><input type="checkbox" id="ka" '+(!p||p.active?"checked":"")+"><span>"+t("active")+'</span></label><div class="row"><button class="btn pri" onclick="savePackage(\''+(id||"")+'\')">'+t("save")+'</button><button class="btn" onclick="closeModal()">'+t("cancel")+"</button></div>");
}
function savePackage(id){
 const ar=$("#kn1").value.trim(),en=$("#kn2").value.trim()||ar,h=parseFloat(norm($("#kh").value)),pr=parseFloat(norm($("#kp").value)),d=parseInt(norm($("#kv").value),10);
 if(!ar){toast(t("needName"));return}if(!(h>0)||!(pr>=0)||!(d>0)){toast(t("badAge"));return}
 const o={name:{ar:ar,en:en},hours:h,price:pr,validDays:d,active:$("#ka").checked};
 const fk=x=>({name:x.name&&x.name.ar,hours:x.hours,price:x.price,validDays:x.validDays,active:x.active}),bfK=id?fk(S.packages.find(x=>x.id===id)):null;
 if(id)Object.assign(S.packages.find(x=>x.id===id),o);else S.packages.push(Object.assign({id:uid()},o));
 log(id?"edit package":"new package",id?ar+" — "+(chgTxt(bfK,fk(o),{name:t("name"),hours:"hours",price:t("price"),validDays:"days",active:t("active")})||"no change"):ar+" "+pr);save();closeModal();render();
}
function couponsCard(){
 return '<div class="card"><div class="bar"><h3>'+t("coupons")+'</h3><button class="btn sm pri" onclick="couponModal(\'\')">'+t("addCoupon")+'</button></div><table><thead><tr><th>'+t("code")+"</th><th>"+t("discount")+"</th><th>"+t("expiresOn")+"</th><th>"+t("usedN")+"</th><th>"+t("active")+"</th><th></th></tr></thead><tbody>"+
 (S.coupons.length?S.coupons.map(c=>"<tr><td><b>"+esc(c.code)+"</b></td><td>"+(c.type==="pct"?c.value+"%":money(c.value))+"</td><td>"+(c.expires?fDate(c.expires):"–")+"</td><td>"+c.used+(c.maxUses?" / "+c.maxUses:"")+"</td><td>"+(c.active?"✔":"✘")+'</td><td><button class="btn sm" onclick="couponModal(\''+c.id+"')\">"+t("edit")+"</button></td></tr>").join(""):'<tr><td colspan="6" class="muted">'+t("none")+"</td></tr>")+"</tbody></table></div>";
}
function couponModal(id){
 const c=id?S.coupons.find(x=>x.id===id):null;
 const ex=c&&c.expires?dayKey(c.expires):"";
 modal("<h3>"+(c?t("edit"):t("addCoupon"))+'</h3><label>'+t("code")+'<input id="cc1" dir="ltr" value="'+esc(c?c.code:"")+'"></label><div class="grid2" style="gap:8px"><label>'+t("couponType")+'<select id="cc2"><option value="pct" '+(c&&c.type==="pct"?"selected":"")+">"+t("pct")+'</option><option value="amt" '+(c&&c.type==="amt"?"selected":"")+">"+t("amtFixed")+'</option></select></label><label>'+t("value")+'<input id="cc3" type="number" min="0" step="0.5" value="'+(c?c.value:"")+'"></label></div><label>'+t("expiresOn")+'<input id="cc4" type="date" value="'+ex+'"></label><label>'+t("maxUses")+'<input id="cc5" type="number" min="1" value="'+(c&&c.maxUses?c.maxUses:"")+'"></label><label class="opt"><input type="checkbox" id="cc6" '+(c&&c.oncePerGuardian?"checked":"")+"><span>"+t("oncePer")+'</span></label><label class="opt"><input type="checkbox" id="cc7" '+(!c||c.active?"checked":"")+"><span>"+t("active")+'</span></label><div class="row"><button class="btn pri" onclick="saveCoupon(\''+(id||"")+'\')">'+t("save")+'</button><button class="btn" onclick="closeModal()">'+t("cancel")+"</button></div>");
}
function saveCoupon(id){
 const code=$("#cc1").value.trim().toUpperCase(),type=$("#cc2").value,val=parseFloat(norm($("#cc3").value));
 if(!code){toast(t("needName"));return}if(!(val>0)||(type==="pct"&&val>100)){toast(t("badAge"));return}
 if(S.coupons.some(x=>x.code===code&&x.id!==id)){toast(t("cpDup"));return}
 const d=$("#cc4").value,mu=parseInt(norm($("#cc5").value),10);
 const o={code:code,type:type,value:val,expires:d?Date.parse(d+"T23:59:59"):null,maxUses:mu>0?mu:null,oncePerGuardian:$("#cc6").checked,active:$("#cc7").checked};
 const bfC=id?Object.assign({},S.coupons.find(x=>x.id===id)):null;
 if(id)Object.assign(S.coupons.find(x=>x.id===id),o);else S.coupons.push(Object.assign({id:uid(),used:0},o));
 log(id?"edit coupon":"new coupon",id?code+" — "+(chgTxt(bfC,o,{code:t("code"),type:t("couponType"),value:t("discount"),expires:t("expiresOn"),maxUses:"max",oncePerGuardian:"once/guardian",active:t("active")})||"no change"):code+" "+val+(type==="pct"?"%":""));save();closeModal();render();
}
