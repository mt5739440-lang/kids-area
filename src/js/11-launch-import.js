"use strict";
/* ============ Launch readiness ============ */
Object.assign(D,{
 lrTitle:["جاهزية الإطلاق","Launch readiness"],
 lrPins:["الرموز السرية التجريبية ما زالت مستخدمة","Demo PINs are still in use"],
 lrData:["بيانات تجريبية (أولياء أمور / فواتير)","Demo data (guardians / invoices)"],
 lrSync:["الاتصال بقاعدة البيانات المشتركة وبلا عمليات معلّقة","Shared database connected, nothing pending"],
 lrBackup:["نسخة احتياطية محمّلة خلال آخر 24 ساعة","Backup downloaded in last 24h"],
 lrWipe:["مسح البيانات التجريبية والبدء الفعلي","Clear demo data and start for real"],
 lrWipeSure:["سيتم مسح كل أولياء الأمور والأطفال والفواتير والزيارات والورديات والموظفين والحفلات في الفرعين، وتصفير المخزون. تبقى الأسعار والباقات والمنتجات والمستخدمون. تُحفظ نسخة احتياطية قبل المسح. متابعة؟","This clears guardians, children, invoices, visits, shifts, employees and parties in all branches and zeroes stock. Prices, packages, products and users stay. A backup is saved first. Continue?"],
 lrWiped:["تم المسح. غيّر الرموز السرية وأدخل المخزون والموظفين","Cleared. Now change PINs and enter stock and employees"],
 lrNote:["بعد المسح: غيّر الرموز السرية من الإعدادات، وأدخل المخزون الفعلي والموظفين.","After clearing: change PINs in Settings, then enter real stock and employees."]
});
function lrChecks(){
 const demoPins=["1111","2222","3333","4444","5555","6666"];
 const pins=(DB.shared.users||[]).filter(u=>u.active&&demoPins.some(p=>pinOk(u,p))).length;
 syncOut();
 const inv=DB.branches.reduce((a,b)=>a+((DB.byBranch[b.id]||{}).invoices||[]).length,0);
 const gs=(DB.shared.guardians||[]).length;
 const ld=(DB.meta&&DB.meta.lastDownload)||0;
 return [
  {ok:pins===0,txt:t("lrPins")+(pins?" ("+pins+")":"")},
  {ok:gs===0&&inv===0,txt:t("lrData")+" ("+gs+" / "+inv+")"},
  {ok:!!SY.on&&SYSTAT==="ok"&&Object.keys(SYQQ).length===0,txt:t("lrSync")},
  {ok:Date.now()-ld<86400000,txt:t("lrBackup")}
 ];
}
function lrCard(){
 const rows=lrChecks().map(c=>'<div class="line"><span>'+(c.ok?"✔":"✖")+" "+c.txt+"</span></div>").join("");
 return '<div class="card" id="lrcard"><h3>'+t("lrTitle")+"</h3>"+rows+'<div class="muted">'+t("lrNote")+"</div>"+(can("reset")?'<div class="row"><button class="btn" onclick="lrWipe()">'+t("lrWipe")+"</button></div>":"")+"</div>";
}
function lrWipe(){
 if(!can("reset"))return;if(!confirm(t("lrWipeSure")))return;
 makeBackup("pre");syncOut();
 const empty=o=>Object.keys(o).forEach(k=>{if(["guardians","children","subs","coupons","couponUses","walletTx","loyaltyTx"].indexOf(k)>=0)o[k]=[];if(k==="balances")o[k]={}});
 empty(DB.shared);
 DB.branches.forEach(b=>{DB.byBranch[b.id]=blankBranchState(DB.byBranch[b.id],true)});
 S=compose(CUR);migrate(S);log("clear demo data","launch");save();toast(t("lrWiped"));render();
}
{const _bk2=views.backupBody;views.backupBody=function(){_bk2();if(can("settings"))(window._hT||$("#view")).insertAdjacentHTML("beforeend",lrCard())}}

/* ============ Import customers from the old system (xlsx / csv) ============ */
Object.assign(D,{
 imTitle:["استيراد العملاء من النظام القديم","Import customers from the old system"],
 imHelp:["اختر ملف Excel (xlsx) أو CSV يحتوي أولياء الأمور والأطفال. الأعمدة: اسم ولي الأمر، الموبايل، اسم الطفل، العمر، ملاحظات. صف لكل طفل، وولي الأمر يتكرر باسمه ورقمه.","Choose an Excel (xlsx) or CSV file with guardians and children. One row per child; repeat the guardian name and phone."],
 imFile:["اختيار ملف","Choose file"],imTpl:["تحميل نموذج الملف","Download template"],
 imMap:["مطابقة الأعمدة","Column mapping"],imGName:["اسم ولي الأمر","Guardian name"],imGPhone:["الموبايل","Phone"],imGPhone2:["رقم آخر (اختياري)","Other number (optional)"],imCName:["اسم الطفل (الأول)","Child name (first)"],imCName2:["اسم الطفل الثاني (اختياري)","Second child (optional)"],imCAge:["العمر","Age"],imNotes:["ملاحظات","Notes"],imNone:["— بدون —","— none —"],
 imRows:["صفوف في الملف","Rows in file"],imNewG:["أولياء أمور جدد","New guardians"],imNewC:["أطفال جدد","New children"],imDupG:["أولياء أمور موجودون (تُضاف لهم أطفال جدد فقط)","Existing guardians (only new children added)"],imDupC:["أطفال مكررون (يُتجاهلون)","Duplicate children (skipped)"],imBad:["صفوف مرفوضة (رقم أو اسم غير صالح)","Rejected rows (bad phone or name)"],imNoAge:["أطفال بلا عمر صالح (يُسجّل 0)","Children without valid age (saved as 0)"],
 imGo:["استيراد الآن","Import now"],imDone:["تم الاستيراد","Import done"],imEmpty:["لا توجد بيانات في الملف","No data in file"],imErr:["تعذّرت قراءة الملف","Could not read the file"],imNeed:["حدّد عمودي ولي الأمر والموبايل على الأقل","Map at least guardian name and phone"]
});
function imInflate(b){if(window.__inflate)return window.__inflate(b);return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer().then(x=>new Uint8Array(x))}
async function imZip(buf){
 const u=new Uint8Array(buf),dv=new DataView(buf);let e=-1;
 for(let i=u.length-22;i>=Math.max(0,u.length-70000);i--){if(dv.getUint32(i,true)===0x06054b50){e=i;break}}
 if(e<0)throw new Error("zip");
 const n=dv.getUint16(e+10,true);let p=dv.getUint32(e+16,true);const files={};
 for(let k=0;k<n;k++){
  if(dv.getUint32(p,true)!==0x02014b50)break;
  const meth=dv.getUint16(p+10,true),cs=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),off=dv.getUint32(p+42,true);
  const name=new TextDecoder().decode(u.subarray(p+46,p+46+nl));
  files[name]={meth:meth,cs:cs,off:off};p+=46+nl+xl+cl;
 }
 return {u:u,dv:dv,files:files};
}
async function imRead(z,name){
 const f=z.files[name];if(!f)return null;
 const nl=z.dv.getUint16(f.off+26,true),xl=z.dv.getUint16(f.off+28,true),s=f.off+30+nl+xl,data=z.u.subarray(s,s+f.cs);
 const out=f.meth===0?data:await imInflate(data);
 return new TextDecoder("utf-8").decode(out);
}
function imColIdx(ref){const m=/^([A-Za-z]+)/.exec(ref||"");if(!m)return -1;let n=0;for(const ch of m[1].toUpperCase())n=n*26+ch.charCodeAt(0)-64;return n-1}
async function imXlsx(buf){
 const z=await imZip(buf),P=new DOMParser();
 let ss=[];const sx=await imRead(z,"xl/sharedStrings.xml");
 if(sx){const d=P.parseFromString(sx,"application/xml");ss=Array.from(d.getElementsByTagName("si")).map(si=>Array.from(si.getElementsByTagName("t")).map(t=>t.textContent).join(""))}
 const sheets=Object.keys(z.files).filter(n=>/^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort((a,b)=>parseInt(a.match(/\d+/)[0])-parseInt(b.match(/\d+/)[0]));
 if(!sheets.length)throw new Error("sheet");
 const d=P.parseFromString(await imRead(z,sheets[0]),"application/xml"),rows=[];
 Array.from(d.getElementsByTagName("row")).forEach(r=>{
  const row=[];let nxt=0;Array.from(r.getElementsByTagName("c")).forEach(c=>{
   let i=imColIdx(c.getAttribute("r"));if(i<0)i=nxt;nxt=i+1;   // خلية بلا مرجع r: التالية بالترتيب
   const ty=c.getAttribute("t"),v=c.getElementsByTagName("v")[0],is=c.getElementsByTagName("is")[0];
   let val="";if(ty==="s"&&v)val=ss[parseInt(v.textContent,10)]||"";else if(ty==="inlineStr"&&is)val=Array.from(is.getElementsByTagName("t")).map(t=>t.textContent).join("");else if(v)val=v.textContent;
   row[i]=val;
  });
  const rn=parseInt(r.getAttribute("r"),10)-1;rows[rn>=0?rn:rows.length]=Array.from(row,x=>x===undefined?"":x);
 });
 return Array.from(rows,r=>r||[]);
}
function imCsv(text){
 text=text.replace(/^\ufeff/,"");
 const first=text.split(/\r?\n/)[0]||"";const del=[",",";","\t"].map(c=>[c,first.split(c).length]).sort((a,b)=>b[1]-a[1])[0][0];
 const rows=[];let row=[],cur="",q=false;
 for(let i=0;i<text.length;i++){const ch=text[i];
  if(q){if(ch==='"'){if(text[i+1]==='"'){cur+='"';i++}else q=false}else cur+=ch}
  else if(ch==='"')q=true;else if(ch===del){row.push(cur);cur=""}
  else if(ch==="\n"||ch==="\r"){if(ch==="\r"&&text[i+1]==="\n")i++;row.push(cur);rows.push(row);row=[];cur=""}
  else cur+=ch}
 if(cur!==""||row.length){row.push(cur);rows.push(row)}
 return rows;
}
function imDecode(buf){try{return new TextDecoder("utf-8",{fatal:true}).decode(buf)}catch(e){try{return new TextDecoder("windows-1256").decode(buf)}catch(e2){return new TextDecoder().decode(buf)}}}
const IM_SYN={g:["الاسم","الاسم الكامل","name","full name","اسم ولي الامر","اسم ولي الأمر","ولي الامر","ولي الأمر","اسم العميل","العميل","guardian","parent","customer","client"],p:["الموبايل","موبايل","التليفون","تليفون","الهاتف","هاتف","رقم الهاتف","رقم الموبايل","phone","mobile","tel"],p2:["رقم اخر","رقم آخر","رقم تاني","رقم ثاني","رقم اضافي","رقم إضافي","ارقام اخرى","أرقام أخرى","موبايل 2","موبايل2","تليفون 2","تليفون2","هاتف 2","هاتف2","واتس","واتساب","whatsapp","phone 2","phone2","mobile 2","mobile2","other phone","other number"],c:["الطفل الاول","طفل 1","اسم الطفل","الطفل","child","child 1","kid"],c2:["الطفل الثاني","الطفل الثانى","طفل 2","child 2"],a:["العمر","السن","age"],n:["ملاحظات","ملاحظة","notes","note"]};
function imGuess(head){
 const nm=s=>norm(String(s||"")).replace(/[\u0623\u0625\u0622]/g,"\u0627").replace(/\u0649/g,"\u064A").replace(/\s+/g," ").trim().toLowerCase(),res={g:-1,p:-1,p2:-1,c:-1,c2:-1,a:-1,n:-1};
 Object.keys(IM_SYN).forEach(k=>{
  const syn=IM_SYN[k].map(nm);let ix=head.findIndex(h=>syn.indexOf(nm(h))>=0);
  if(ix<0)ix=head.findIndex(h=>syn.some(s=>nm(h).indexOf(s)>=0&&nm(h).length<=s.length+6));
  res[k]=ix});
 if(res.p>=0&&res.p===res.p2){const ex=IM_SYN.p.map(nm),j=head.findIndex((h,i)=>i!==res.p2&&ex.indexOf(nm(h))>=0);if(j>=0)res.p=j;else{res.p=res.p2;res.p2=-1}}
 if(res.g>=0&&res.g===res.c)res.c=-1;
 if(res.c>=0&&res.c===res.c2)res.c2=-1;
 return res;
}
let IM=null;
function imPhone(raw){
 const parts=String(raw||"").split(/[\/,،;؛\n]|\s{2,}/).map(x=>normPhone(x)).filter(Boolean).map(p=>/^1\d{9}$/.test(p)?"0"+p:p);
 const ok=parts.filter(p=>/^\+?\d{8,15}$/.test(p));return {primary:ok[0]||"",more:ok.slice(1).filter((p,i,a)=>a.indexOf(p)===i&&p!==ok[0]),bad:!ok.length};
}
function imKids(r){
 const m=IM.map,out=[];
 [m.c,m.c2].forEach(ci=>{if(ci>=0)String(r[ci]||"").split(/[+\u060C,\/&]/).forEach(x=>{const n=x.replace(/\s+/g," ").trim();if(n&&out.indexOf(n)<0)out.push(n)})});
 return out;
}
function imPlan(){
 const m=IM.map,rows=IM.rows.slice(IM.hasHead?1:0).filter(r=>r.some(x=>String(x||"").trim()!==""));
 const gByPhone={};S.guardians.forEach(g=>phonesOf(g).forEach(p=>{gByPhone[p]=g}));
 const plan={rows:rows.length,newG:{},dupG:{},newC:0,dupC:0,bad:0,noAge:0,items:[]},seenKids={};
 rows.forEach(r=>{
  const gname=String(r[m.g]||"").replace(/\s+/g," ").trim(),ph=imPhone(String(r[m.p]||"")+(m.p2>=0?" / "+String(r[m.p2]||""):""));
  if(!gname||ph.bad){plan.bad++;return}
  const kids=imKids(r);
  const ex=gByPhone[ph.primary]||ph.more.map(p=>gByPhone[p]).filter(Boolean)[0]||null;
  const key=ph.primary,note=m.n>=0?String(r[m.n]||"").replace(/\s+/g," ").trim():"";
  const ageRaw=m.a>=0?parseInt(norm(String(r[m.a]||"")).replace(/\D/g,""),10):NaN;
  if(ex)plan.dupG[ex.id]=1;else plan.newG[key]=1;
  if(!kids.length){plan.items.push({ex:ex?ex.id:null,key:key,gname:gname,ph:ph,cname:"",age:0,note:note});return}
  kids.forEach(cname=>{
   const gk=ex?ex.id:key,kk=gk+"|"+cname.toLowerCase();
   const existsKid=ex&&S.children.some(c=>c.guardianId===ex.id&&c.name.trim().toLowerCase()===cname.toLowerCase());
   if(existsKid||seenKids[kk]){plan.dupC++;return}
   seenKids[kk]=1;plan.newC++;
   const useAge=kids.length===1&&validAge(ageRaw);if(!useAge)plan.noAge++;
   plan.items.push({ex:ex?ex.id:null,key:key,gname:gname,ph:ph,cname:cname,age:useAge?ageRaw:0,note:note});
  });
 });
 plan.nNewG=Object.keys(plan.newG).length;plan.nDupG=Object.keys(plan.dupG).length;
 return plan;
}
function imRender(){
 const head=IM.hasHead?IM.rows[0]:IM.rows[0].map((_,i)=>"#"+(i+1)),opt=sel=>'<option value="-1">'+t("imNone")+"</option>"+head.map((h,i)=>'<option value="'+i+'"'+(sel===i?" selected":"")+">"+esc(String(h||"#"+(i+1)))+"</option>").join("");
 const sel=(k,lab)=>'<label>'+t(lab)+'<select onchange="imSet(\''+k+'\',this.value)">'+opt(IM.map[k])+"</select></label>";
 const ready=IM.map.g>=0&&IM.map.p>=0,pl=ready?imPlan():null;IM.plan=pl;
 modal("<h3>"+t("imTitle")+'</h3><div class="muted">'+esc(IM.name)+"</div><h4>"+t("imMap")+'</h4><div class="grid2" style="gap:8px">'+sel("g","imGName")+sel("p","imGPhone")+sel("p2","imGPhone2")+sel("c","imCName")+sel("c2","imCName2")+sel("a","imCAge")+sel("n","imNotes")+"</div>"+
  (pl?'<div class="card"><div class="line"><span>'+t("imRows")+"</span><b>"+pl.rows+'</b></div><div class="line"><span>'+t("imNewG")+"</span><b>"+pl.nNewG+'</b></div><div class="line"><span>'+t("imNewC")+"</span><b>"+pl.newC+'</b></div><div class="line"><span>'+t("imDupG")+"</span><b>"+pl.nDupG+'</b></div><div class="line"><span>'+t("imDupC")+"</span><b>"+pl.dupC+'</b></div><div class="line"><span>'+t("imNoAge")+"</span><b>"+pl.noAge+'</b></div><div class="line"><span>'+t("imBad")+"</span><b>"+pl.bad+"</b></div></div>":'<div class="muted">'+t("imNeed")+"</div>")+
  '<div class="row"><button class="btn pri" '+(pl&&(pl.newC||pl.nNewG)?"":"disabled")+' onclick="imGo()">'+t("imGo")+'</button><button class="btn" onclick="closeModal()">'+t("cancel")+"</button></div>");
}
function imSet(k,v){IM.map[k]=parseInt(v,10);imRender()}
function imGo(){
 if(!can("settings")||!IM||!IM.plan)return;
 makeBackup("pre");
 const byPhone={};S.guardians.forEach(g=>phonesOf(g).forEach(p=>{byPhone[p]=g}));let ng=0,nc=0;
 IM.plan.items.forEach(it=>{
  let g=it.ex?S.guardians.find(x=>x.id===it.ex):byPhone[it.ph.primary];
  if(!g){g={id:uid(),name:it.gname,phone:it.ph.primary,morePhones:it.ph.more,notes:""};S.guardians.push(g);byPhone[g.phone]=g;it.ph.more.forEach(p=>{byPhone[p]=g});ng++}
  if(it.cname){S.children.push({id:uid(),guardianId:g.id,name:it.cname,age:it.age,notes:it.note});nc++}
 });
 log("import customers",ng+" guardians / "+nc+" children ("+IM.name+")");save();closeModal();IM=null;toast(t("imDone")+": "+ng+" / "+nc);render();
}
async function imFile(inp){
 const f=inp.files&&inp.files[0];if(!f||!can("settings"))return;
 try{
  const buf=await f.arrayBuffer();let rows;
  if(/\.xlsx$/i.test(f.name)||new Uint8Array(buf.slice(0,2)).join()==="80,75")rows=await imXlsx(buf);else rows=imCsv(imDecode(buf));
  rows=rows.filter(r=>r&&r.some(x=>String(x||"").trim()!==""));
  if(!rows.length){toast(t("imEmpty"));inp.value="";return}
  const g=imGuess(rows[0]),hasHead=g.g>=0||g.p>=0;
  IM={name:f.name,rows:rows,hasHead:hasHead,map:hasHead?g:{g:0,p:1,p2:-1,c:2,c2:-1,a:3,n:4}};
  inp.value="";imRender();
 }catch(e){toast(t("imErr"));inp.value=""}
}
function imTemplate(){downloadXlsx("customers-template.xlsx",[{name:"Customers",head:[t("imGName"),t("imGPhone"),t("imCName"),t("imCAge"),t("imNotes")],rows:[["ولي أمر مثال","01012345678","طفل مثال","5",""]]}])}
function imCard(){return '<div class="card"><h3>'+t("imTitle")+'</h3><div class="muted">'+t("imHelp")+'</div><div class="row"><label class="btn pri" style="cursor:pointer">'+t("imFile")+'<input type="file" accept=".xlsx,.csv,.txt,text/csv" style="display:none" onchange="imFile(this)"></label><button class="btn" onclick="imTemplate()">'+t("imTpl")+"</button></div></div>"}
{const _wst=views.settingsBody;views.settingsBody=function(){_wst();(window._hT||$("#view")).insertAdjacentHTML("beforeend",waCard())}}
