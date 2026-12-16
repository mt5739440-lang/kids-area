"use strict";
/* ============ Phase 7: reports, dashboard, xlsx export ============ */
function crc32(b){let t=crc32.t,c;if(!t){t=crc32.t=[];for(let n=0;n<256;n++){c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}}let r=-1;for(let i=0;i<b.length;i++)r=t[(r^b[i])&255]^(r>>>8);return (r^-1)>>>0}
function zipStore(files){
 const enc=new TextEncoder(),u16=v=>[v&255,(v>>8)&255],u32=v=>[v&255,(v>>8)&255,(v>>16)&255,(v>>>24)&255];
 const loc=[],cen=[];let off=0;
 files.forEach(f=>{
  const nm=enc.encode(f.name),d=enc.encode(f.data),crc=crc32(d),sz=d.length;
  const lh=Uint8Array.from([0x50,0x4b,3,4,...u16(20),...u16(0x0800),...u16(0),...u16(0),...u16(0x21),...u32(crc),...u32(sz),...u32(sz),...u16(nm.length),...u16(0)]);
  loc.push(lh,nm,d);
  cen.push(Uint8Array.from([0x50,0x4b,1,2,...u16(20),...u16(20),...u16(0x0800),...u16(0),...u16(0),...u16(0x21),...u32(crc),...u32(sz),...u32(sz),...u16(nm.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(off)]),nm);
  off+=lh.length+nm.length+sz;
 });
 const cdSize=cen.reduce((s,x)=>s+x.length,0);
 const end=Uint8Array.from([0x50,0x4b,5,6,...u16(0),...u16(0),...u16(files.length),...u16(files.length),...u32(cdSize),...u32(off),...u16(0)]);
 const all=loc.concat(cen,[end]),out=new Uint8Array(all.reduce((s,x)=>s+x.length,0));let p=0;all.forEach(x=>{out.set(x,p);p+=x.length});return out;
}
const xe=s=>String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
function colName(i){let s="";i++;while(i>0){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26)}return s}
function sheetXml(sh,rtl){
 const rows=[sh.head].concat(sh.rows),widths=[];
 rows.forEach(r=>r.forEach((v,i)=>{widths[i]=Math.min(40,Math.max(widths[i]||8,String(v==null?"":v).length+3))}));
 let x='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"'+(rtl?' rightToLeft="1"':"")+'/></sheetViews><cols>'+widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join("")+"</cols><sheetData>";
 rows.forEach((r,ri)=>{
  const st=ri===0?1:(sh.total&&ri===rows.length-1?2:0);
  x+='<row r="'+(ri+1)+'">'+r.map((v,ci)=>{
   const ref=colName(ci)+(ri+1),s=st?' s="'+st+'"':"";
   if(typeof v==="number"&&isFinite(v))return '<c r="'+ref+'"'+s+'><v>'+v+"</v></c>";
   return '<c r="'+ref+'"'+s+' t="inlineStr"><is><t xml:space="preserve">'+xe(v==null?"":v)+"</t></is></c>";
  }).join("")+"</row>";
 });
 return x+"</sheetData></worksheet>";
}
function xlsxBytes(sheets,rtl){
 const NS='xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"',H='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const names=sheets.map((s,i)=>(String(s.name).replace(/[\[\]:*?\/\\]/g," ").slice(0,28)||"Sheet")+(sheets.some((o,j)=>j<i&&o.name===s.name)?" "+(i+1):""));
 const files=[
  {name:"[Content_Types].xml",data:H+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheets.map((s,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join("")+"</Types>"},
  {name:"_rels/.rels",data:H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'},
  {name:"xl/workbook.xml",data:H+"<workbook "+NS+' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+names.map((n,i)=>'<sheet name="'+xe(n)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join("")+"</sheets></workbook>"},
  {name:"xl/_rels/workbook.xml.rels",data:H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+sheets.map((s,i)=>'<Relationship Id="rId'+(i+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join("")+'<Relationship Id="rId'+(sheets.length+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'},
  {name:"xl/styles.xml",data:H+"<styleSheet "+NS+'><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE3E6F0"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'}
 ].concat(sheets.map((s,i)=>({name:"xl/worksheets/sheet"+(i+1)+".xml",data:sheetXml(s,rtl)})));
 return zipStore(files);
}
function downloadXlsx(fn,sheets){
 const blob=new Blob([xlsxBytes(sheets,lang==="ar")],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
 const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=fn;document.body.appendChild(a);a.click();
 setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
}

/* ---- aggregation ---- */
let R={tab:null,from:null,to:null};
const eachDay=(a,b)=>{const o=[];for(let d=a;d<=b&&o.length<400;d=addDays(d,1))o.push(d);return o};
const hourOf=ts=>parseInt(new Date(ts).toLocaleTimeString("en-GB",{timeZone:TZ,hour:"2-digit",hourCycle:"h23"}),10);
const PM=["cash","card","wallet"];
function repData(a,b){
 const dm={};eachDay(a,b).forEach(d=>dm[d]={d:d,inv:0,sales:0,disc:0,cash:0,card:0,wallet:0,credit:0,refunds:0,voidN:0,voidAmt:0,visits:0,late:0,lateFee:0});
 const cat={},hours=new Array(24).fill(0);let dur=0,durN=0;
 S.invoices.forEach(i=>{
  if(i.void){const k=dayKey(i.void.at),d=dm[k];if(d){d.voidN++;d.voidAmt=r2(d.voidAmt+invRevenue(i))}return}
  const d=dm[dayKey(i.createdAt)];if(!d)return;
  d.inv++;d.sales=r2(d.sales+invRevenue(i));d.disc=r2(d.disc+i.disc.amount);d.credit=r2(d.credit+i.creditAmt);
  i.payments.forEach(p=>{if(PM.includes(p.m))d[p.m]=r2(d[p.m]+p.a)});
  i.lines.forEach(l=>{if(l.type==="topup")return;const k=["visit","late","cafe","game","package","party"].includes(l.type)||pcatsCustom().some(c=>c.id===l.type)?l.type:"other";cat[k]=r2((cat[k]||0)+l.price*l.qty)});
 });
 S.refunds.forEach(r=>{const d=dm[dayKey(r.at)];if(d){d.refunds=r2(d.refunds+r.a);if(PM.includes(r.m))d[r.m]=r2(d[r.m]-refCash(r))}});
 S.visits.forEach(v=>{
  const d=dm[dayKey(v.checkIn)];if(!d)return;
  d.visits++;hours[hourOf(v.checkIn)]++;
  if(v.status==="out"){dur+=(v.checkOut-v.checkIn-(v.pausedMs||0))/60000;durN++;if(v.lateMin>0){d.late++;d.lateFee=r2(d.lateFee+(v.lateFee||0))}}
 });
 const list=Object.keys(dm).sort().map(k=>{const d=dm[k];d.net=r2(d.sales-d.refunds);return d});
 const sum=k=>r2(list.reduce((s,d)=>s+d[k],0));
 const tot={};["inv","sales","disc","cash","card","wallet","credit","refunds","voidN","voidAmt","visits","late","lateFee","net"].forEach(k=>tot[k]=sum(k));
 return {list:list,tot:tot,cat:cat,hours:hours,avgDur:durN?Math.round(dur/durN):0};
}
function rptTable(sh){
 const f=v=>typeof v==="number"?(Number.isInteger(v)?v:v.toFixed(2)):esc(v==null?"":v);
 return '<div class="card" style="overflow:auto">'+(sh.title?"<h3>"+esc(sh.title)+"</h3>":"")+'<table style="min-width:520px"><thead><tr>'+sh.head.map(h=>"<th>"+esc(h)+"</th>").join("")+"</tr></thead><tbody>"+sh.rows.map((r,ri)=>"<tr"+(sh.total&&ri===sh.rows.length-1?' style="font-weight:700"':"")+">"+r.map(v=>"<td>"+f(v)+"</td>").join("")+"</tr>").join("")+"</tbody></table></div>";
}
function barSvg(labels,vals,w){
 const max=Math.max.apply(null,vals.concat([1])),n=vals.length||1,bw=Math.max(8,Math.min(70,Math.floor((w||560)/n)-6)),H=140;
 return '<svg viewBox="0 0 '+n*(bw+6)+" "+(H+34)+'" style="width:100%;max-width:'+Math.max(320,n*(bw+6))+'px;direction:ltr" role="img">'+vals.map((v,i)=>{const h=Math.round(v/max*H),x=i*(bw+6);return '<rect x="'+x+'" y="'+(H-h+14)+'" width="'+bw+'" height="'+h+'" rx="3" fill="var(--pri)"/><text x="'+(x+bw/2)+'" y="'+(H-h+10)+'" font-size="9" text-anchor="middle" fill="var(--muted)">'+(v?Math.round(v):"")+'</text><text x="'+(x+bw/2)+'" y="'+(H+28)+'" font-size="9" text-anchor="middle" fill="var(--muted)">'+esc(labels[i])+"</text>"}).join("")+"</svg>";
}

/* ---- رسوم بيانية للوحة المتابعة: ساعات الذروة + مقارنة المبيعات اليومية بالفترة السابقة ---- */
const chHr=h=>{const ar=lang==="ar",x=h%12||12;return x+(h<12?(ar?"ص":"a"):(ar?"م":"p"))};
const chNice=m=>{if(m<=0)return 1;const e=Math.pow(10,Math.floor(Math.log10(m))),f=m/e;return (f<=1?1:f<=2?2:f<=5?5:10)*e};
function chGrid(x0,W,H,top,nm,fmt){let o="";[0,.5,1].forEach(f=>{const y=top+H-Math.round(f*H);o+='<line x1="'+x0+'" x2="'+W+'" y1="'+y+'" y2="'+y+'" stroke="var(--line,#e3e7f0)" stroke-width="1"/><text x="'+(x0-6)+'" y="'+(y+3)+'" font-size="10" text-anchor="end" fill="var(--muted,#667)">'+fmt(nm*f)+"</text>"});return o}
function peakChart(D){
 const hrs=[];for(let h=0;h<24;h++)if(D.hours[h]||(h>=10&&h<=22))hrs.push(h);
 const vals=hrs.map(h=>D.hours[h]),tot=vals.reduce((a,b)=>a+b,0);
 if(!tot)return '<div class="muted">'+t("chNone")+"</div>";
 const max=Math.max.apply(null,vals),avg=tot/hrs.length,nm=chNice(max),n=hrs.length,bw=Math.max(14,Math.min(40,Math.floor(620/n)-6)),gap=6,x0=34,H=150,top=22,W=x0+n*(bw+gap)+4;
 const rank=vals.map((v,i)=>[v,i]).sort((a,b)=>b[0]-a[0]),topS={};rank.slice(0,3).forEach(r=>{if(r[0]>0)topS[r[1]]=1});
 let svg='<svg viewBox="0 0 '+W+" "+(top+H+30)+'" style="width:100%;min-width:'+Math.round(W*.8)+'px;max-width:'+Math.round(W*1.5)+'px;direction:ltr" role="img" aria-label="'+esc(t("chPeakT"))+'">'+chGrid(x0,W,H,top,nm,v=>Math.round(v));
 vals.forEach((v,i)=>{const h=Math.round(v/nm*H),x=x0+i*(bw+gap)+gap/2,y=top+H-h,hot=topS[i];
  svg+='<g><title>'+chHr(hrs[i])+" – "+chHr((hrs[i]+1)%24)+": "+v+" "+t("chVisitsW")+'</title><rect x="'+x+'" y="'+(h?y:top+H-1)+'" width="'+bw+'" height="'+(h||1)+'" rx="3" fill="var(--pri,#5b4bdb)" fill-opacity="'+(hot?1:.4)+'"/>'+(hot?'<text x="'+(x+bw/2)+'" y="'+(y-4)+'" font-size="11" font-weight="700" text-anchor="middle" fill="var(--ink,#1c2340)">'+v+"</text>":"")+'<text x="'+(x+bw/2)+'" y="'+(top+H+16)+'" font-size="10" text-anchor="middle" fill="var(--muted,#667)">'+chHr(hrs[i])+"</text></g>"});
 const ay=top+H-Math.round(avg/nm*H);
 svg+='<line x1="'+x0+'" x2="'+W+'" y1="'+ay+'" y2="'+ay+'" stroke="var(--muted,#667)" stroke-width="1.5" stroke-dasharray="5 4"/><text x="'+(W-2)+'" y="'+(ay-4)+'" font-size="10" text-anchor="end" fill="var(--muted,#667)">'+t("chAvgLn")+" "+avg.toFixed(1)+"</text></svg>";
 const ph=hrs[rank[0][1]];
 return '<div class="kpis">'+kpi(t("chPeakH"),chHr(ph))+kpi(t("chPeakN"),max)+kpi(t("chAvgHr"),avg.toFixed(1))+'</div><div style="overflow-x:auto;direction:ltr">'+svg+"</div>";
}
function cmpChart(D,Pv){
 const cur=D.list.map(d=>d.net),prv=Pv.list.map(d=>d.net),n=cur.length,sc=cur.reduce((a,b)=>a+b,0),sp=prv.reduce((a,b)=>a+b,0);
 const hasP=sp!==0,max=Math.max.apply(null,cur.concat(hasP?prv:[]).concat([1])),nm=chNice(max);
 const bw=Math.max(5,Math.min(24,Math.floor(620/n/(hasP?2:1))-2)),gw=(hasP?2*bw+2:bw)+(n>20?3:8),x0=44,H=160,top=24,W=x0+n*gw+4;
 let bi=0,wi=0;cur.forEach((v,i)=>{if(v>cur[bi])bi=i;if(v<cur[wi])wi=i});
 const pct=(a,b)=>b?Math.round((a-b)/Math.abs(b)*100):null,sg=p=>p===null?"—":(p>0?"+":"")+p+"%",ar=p=>p===null?"":p>0?"▲ ":p<0?"▼ ":"";
 let svg='<svg viewBox="0 0 '+W+" "+(top+H+30)+'" style="width:100%;min-width:'+Math.round(W*.8)+'px;max-width:'+Math.round(W*1.5)+'px;direction:ltr" role="img" aria-label="'+esc(t("chCmpT"))+'">'+chGrid(x0,W,H,top,nm,v=>Math.round(v));
 const step=Math.ceil(n/14);
 cur.forEach((v,i)=>{const x=x0+i*gw+3,hc=Math.round(v/nm*H),hp=Math.round(prv[i]/nm*H),p=pct(v,prv[i]);
  svg+="<g><title>"+esc(D.list[i].d)+" — "+t("chCur")+": "+money(v)+(hasP?" | "+t("chPrev")+" ("+esc(Pv.list[i].d)+"): "+money(prv[i])+" | "+sg(p):"")+"</title>";
  if(hasP)svg+='<rect x="'+x+'" y="'+(top+H-Math.max(hp,0))+'" width="'+bw+'" height="'+Math.max(hp,1)+'" rx="2" fill="var(--muted,#8a93ad)" fill-opacity=".45"/>';
  const cx=x+(hasP?bw+2:0);
  svg+='<rect x="'+cx+'" y="'+(top+H-Math.max(hc,0))+'" width="'+bw+'" height="'+Math.max(hc,1)+'" rx="2" fill="var(--pri,#5b4bdb)"/>';
  if((i===bi||i===wi)&&n>1)svg+='<text x="'+(cx+bw/2)+'" y="'+(top+H-Math.max(hc,0)-4)+'" font-size="10" font-weight="700" text-anchor="middle" fill="var(--ink,#1c2340)">'+Math.round(v)+"</text>";
  if(i%step===0)svg+='<text x="'+(x+(hasP?bw+1:bw/2))+'" y="'+(top+H+16)+'" font-size="10" text-anchor="middle" fill="var(--muted,#667)">'+esc(shortD(D.list[i].d))+"</text>";
  svg+="</g>"});
 svg+="</svg>";
 const dl=pct(sc,sp),avg=n?r2(sc/n):0;
 const leg='<div class="row" style="margin:0 0 8px;gap:14px"><span><svg width="12" height="12" aria-hidden="true"><rect width="12" height="12" rx="2" fill="var(--pri,#5b4bdb)"/></svg> '+t("chCur")+"</span>"+(hasP?'<span><svg width="12" height="12" aria-hidden="true"><rect width="12" height="12" rx="2" fill="var(--muted,#8a93ad)" fill-opacity=".45"/></svg> '+t("chPrev")+"</span>":"")+"</div>";
 const kp='<div class="kpis">'+kpi(t("chNet"),money(sc))+(hasP?kpi(t("chDelta"),ar(dl)+sg(dl)):"")+kpi(t("chBest"),n?shortD(D.list[bi].d)+" • "+money(cur[bi]):"—")+kpi(t("chWorst"),n?shortD(D.list[wi].d)+" • "+money(cur[wi]):"—")+kpi(t("chAvgDay"),money(avg))+"</div>";
 const tb={head:[t("rpDate"),t("chCur"),t("chPrev"),t("chDelta")],rows:D.list.map((d,i)=>[d.d,cur[i],hasP?prv[i]:"",hasP?sg(pct(cur[i],prv[i])):""])};
 return kp+leg+'<div style="overflow-x:auto">'+svg+"</div>"+(hasP?"":'<div class="muted">'+t("chNoPrev")+"</div>")+"<details><summary>"+t("chTable")+"</summary>"+rptTable(tb)+"</details>";
}

const CATS=["visit","late","cafe","game","package","party","other"];
const shortD=d=>d.slice(5).replace("-","/");

/* ---- tabs: each returns {html, sheets, pdf} ---- */
const RT={};
RT.dash=function(a,b){
 const D=repData(a,b),T=D.tot,per=T.visits?r2(T.sales/T.visits):0;
 const hrs=[];for(let h=0;h<24;h++)if(D.hours[h]||(h>=10&&h<=22))hrs.push(h);
 const kp='<div class="kpis">'+kpi(t("rpNet"),money(T.net))+kpi(t("rpInv"),T.inv)+kpi(t("rpVisitsN"),T.visits)+kpi(t("rpAvgVisit"),money(per))+kpi(t("rpDisc"),money(T.disc))+kpi(t("rpRef"),money(T.refunds))+kpi(t("rpCredit"),money(T.credit))+"</div>";
 const pay={title:t("rpNet")+" – "+t("m_cash")+" / "+t("m_card")+" / "+t("m_wallet"),head:[t("rpCash"),t("rpCard"),t("rpWallet"),t("rpCredit")],rows:[[T.cash,T.card,T.wallet,T.credit]]};
 const cats={title:t("rpCat"),head:[t("category"),t("rpTotal")],rows:CATS.slice(0,-1).concat(pcatsCustom().map(c=>c.id),["other"]).filter(k=>D.cat[k]).map(k=>[k==="cafe"||k==="game"?pcatName(k):CATS.includes(k)?t("c_"+k):pcatName(k),D.cat[k]]).concat([[t("rpTotal"),r2(Object.keys(D.cat).reduce((s,k)=>s+D.cat[k],0))]]),total:true};
 const html=kp+'<div class="card"><h3>'+t("chCmpT")+"</h3>"+cmpChart(D,repData(addDays(a,-D.list.length),addDays(a,-1)))+'</div><div class="card"><h3>'+t("chPeakT")+"</h3>"+peakChart(D)+"</div>"+rptTable(pay)+rptTable(cats);
 return {html:html,sheets:[{name:t("rp_dash"),head:[t("rpTotal"),""],rows:[[t("rpNet"),T.net],[t("rpInv"),T.inv],[t("rpVisitsN"),T.visits],[t("rpAvgVisit"),per],[t("rpDisc"),T.disc],[t("rpRef"),T.refunds],[t("rpCredit"),T.credit],[t("rpCash"),T.cash],[t("rpCard"),T.card],[t("rpWallet"),T.wallet]]},{name:t("rpCat"),head:cats.head,rows:cats.rows,total:true},{name:t("rpPeak"),head:[t("rpHour"),t("rpKids")],rows:hrs.map(h=>[h+":00",D.hours[h]])}],pdf:kp+rptTable(pay)+rptTable(cats)};
};
RT.sales=function(a,b){
 const D=repData(a,b),T=D.tot;
 const sh={head:[t("rpDate"),t("rpInv"),t("rpGross"),t("rpDisc"),t("rpRef"),t("rpNet"),t("rpCash"),t("rpCard"),t("rpWallet"),t("rpCredit"),t("rpVoid")],rows:D.list.map(d=>[d.d,d.inv,d.sales,d.disc,d.refunds,d.net,d.cash,d.card,d.wallet,d.credit,d.voidN]).concat([[t("rpTotal"),T.inv,T.sales,T.disc,T.refunds,T.net,T.cash,T.card,T.wallet,T.credit,T.voidN]]),total:true,name:t("rp_sales")};
 return {html:rptTable(sh)+'<div class="muted">'+t("rpNote")+"</div>",sheets:[sh],pdf:rptTable(sh)};
};
RT.visits=function(a,b){
 const D=repData(a,b),T=D.tot;
 const sh={name:t("rp_visits"),head:[t("rpDate"),t("rpVisitsN"),t("rpLateN"),t("rpLateFee")],rows:D.list.map(d=>[d.d,d.visits,d.late,d.lateFee]).concat([[t("rpTotal"),T.visits,T.late,T.lateFee]]),total:true};
 const hrs=[];for(let h=0;h<24;h++)if(D.hours[h])hrs.push([h+":00",D.hours[h]]);
 const hs={name:t("rpPeak"),title:t("rpPeak"),head:[t("rpHour"),t("rpKids")],rows:hrs};
 const kp='<div class="kpis">'+kpi(t("rpVisitsN"),T.visits)+kpi(t("rpAvgDur"),fMin(D.avgDur))+kpi(t("rpLateN"),T.late)+kpi(t("rpLateFee"),money(T.lateFee))+"</div>";
 return {html:kp+rptTable(sh)+rptTable(hs),sheets:[sh,hs],pdf:kp+rptTable(sh)+rptTable(hs)};
};
RT.pp=function(a,b){
 const D=repData(a,b),now=Date.now();
 let pn=0,pr=0;S.invoices.forEach(i=>{if(i.void||!(dayKey(i.createdAt)>=a&&dayKey(i.createdAt)<=b))return;i.lines.forEach(l=>{if(l.type==="package"){pn+=l.qty;pr+=l.price*l.qty}})});
 const act=S.subs.filter(s=>s.status==="active"&&s.expiresAt>now),left=act.reduce((s,x)=>s+x.remaining,0),soon=act.filter(s=>s.expiresAt<now+7*86400000).length;
 const pk={name:t("rpPkgSold"),title:t("rp_pp"),head:[t("rpPkgSold"),t("rpPkgRev"),t("rpPkgLeft"),t("rpPkgSoon")],rows:[[pn,r2(pr),Math.round(left/6)/10,soon]]};
 const bk=S.bookings.filter(x=>x.date>=a&&x.date<=b);
 const act2=bk.filter(x=>x.status!=="cancelled");
 const ps={name:t("rpParties"),title:t("rpParties")+" ("+t("rpCancelled")+": "+(bk.length-act2.length)+")",head:[t("rpBooking"),t("rpDate"),t("rpGuardian"),t("rpKids"),t("rpPartyTotal"),t("rpPartyPaid"),t("rpPartyDue")],rows:act2.map(x=>[x.no,x.date,x.name,x.kids,bkTotal(x),bkPaid(x),bkDue(x)]).concat([[t("rpTotal"),"","",act2.reduce((s,x)=>s+x.kids,0),r2(act2.reduce((s,x)=>s+bkTotal(x),0)),r2(act2.reduce((s,x)=>s+bkPaid(x),0)),r2(act2.reduce((s,x)=>s+bkDue(x),0))]]),total:true};
 return {html:rptTable(pk)+rptTable(ps),sheets:[pk,ps],pdf:rptTable(pk)+rptTable(ps)};
};
RT.hrinv=function(a,b){
 const ym=b.slice(0,7),sh=[];
 if(can("hr")){
  const L=payLines(ym),tt=k=>r2(L.reduce((s,l)=>s+l[k],0));
  sh.push({name:t("rpPay"),title:t("rpPay")+" – "+ym,head:[t("empName"),t("rpPresent"),t("payPaidLeave"),t("payOff"),t("rpAbsent"),t("payGross"),t("payBonus"),t("payPen"),t("payAdv"),t("payNet")],rows:L.map(l=>[l.name,l.present,l.paidLeave,l.offPaid||0,l.absent,l.gross,l.bonus||0,l.pen,l.adv,l.net]).concat([[t("rpTotal"),"","","","",tt("gross"),tt("bonus"),tt("pen"),tt("adv"),tt("net")]]),total:true});
 }
 const sold={};S.stockLog.forEach(m=>{const k=dayKey(m.at);if(k>=a&&k<=b&&(m.type==="sale"||m.type==="void"))sold[m.pid]=(sold[m.pid]||0)-m.d});
 sh.push({name:t("rpStockTitle"),title:t("rpStockTitle"),head:[t("name"),t("invStock"),t("invMin"),t("status"),t("rpSold")],rows:S.products.filter(p=>p.track).map(p=>[pname(p),stockOf(p),p.min||0,isLow(p)?t("invLow"):t("invOk"),sold[p.id]||0])});
 return {html:sh.map(rptTable).join(""),sheets:sh,pdf:sh.map(rptTable).join("")};
};
RT.shifts=function(a,b){
 const list=S.shifts.filter(s=>(can("reports")||s.userId===me.id)&&dayKey(s.openedAt)>=a&&dayKey(s.openedAt)<=b).sort((x,y)=>y.openedAt-x.openedAt);
 const sh={name:t("rp_shifts"),head:[t("rpShiftNo"),t("rpUser"),t("rpOpened"),t("rpClosed"),t("rpOpening"),t("rpInv"),t("rpGross"),t("rpCash"),t("rpCard"),t("rpWallet"),t("rpCredit"),t("rpExpected"),t("rpCounted"),t("rpDiff")],
  rows:list.map(s=>{const st=shiftStats(s),u=S.users.find(x=>x.id===s.userId);return [s.no,u?u.name:"",fDate(s.openedAt)+" "+fTime(s.openedAt),s.closedAt?fDate(s.closedAt)+" "+fTime(s.closedAt):"–",s.openingCash,st.cnt,st.sales,st.net.cash,st.net.card,st.net.wallet,st.credit,s.status==="closed"?s.expected:st.expected,s.status==="closed"?s.counted:"–",s.status==="closed"?s.diff:"–"]})};
 return {html:rptTable(sh),sheets:[sh],pdf:rptTable(sh)};
};
RT.top=function(a,b){
 const m={};
 S.invoices.forEach(i=>{if(i.void)return;const k=dayKey(i.createdAt);if(k<a||k>b)return;i.lines.forEach(l=>{if(l.type!=="cafe"&&l.type!=="game"&&!pcatsCustom().some(c=>c.id===l.type))return;const q=l.qty-(l.ret||0);if(q<=0)return;const e=m[l.name]=m[l.name]||{name:l.name,type:l.type,q:0,rev:0};e.q+=q;e.rev=r2(e.rev+q*l.price)})});
 const arr=Object.values(m).sort((x,y)=>y.q-x.q||y.rev-x.rev),tq=arr.reduce((s,e)=>s+e.q,0),tr=r2(arr.reduce((s,e)=>s+e.rev,0));
 const sh={name:t("rp_top"),head:["#",t("name"),t("category"),t("rpQty"),t("rpGross"),"%"],rows:arr.map((e,i)=>[i+1,e.name,pcatName(e.type),e.q,e.rev,tr?Math.round(e.rev/tr*1000)/10:0]).concat([["",t("rpTotal"),"",tq,tr,tr?100:0]]),total:true};
 const chart=arr.length?'<div class="card"><h3>'+t("rp_top")+"</h3>"+barSvg(arr.slice(0,10).map(e=>e.name.slice(0,9)),arr.slice(0,10).map(e=>e.q))+"</div>":"";
 return {html:chart+rptTable(sh),sheets:[sh],pdf:rptTable(sh)};
};
RT.items=function(a,b){
 const G={};
 S.invoices.forEach(i=>{if(i.void)return;const d=dayKey(i.createdAt);if(d<a||d>b)return;(i.lines||[]).forEach(l=>{const q=l.qty-(l.ret||0);if(q<=0)return;
  const p=l.pid?S.products.find(x=>x.id===l.pid):null,nm=p?pname(p):String(l.name||"").split(" – ")[0],k=l.type||"other",uc=p&&p.cost>0?p.cost:0;
  const g=G[k]=G[k]||{k:k,it:{}},e=g.it[nm]=g.it[nm]||{name:nm,q:0,rev:0,cost:0};
  e.q+=q;e.rev=r2(e.rev+q*l.price);e.cost=r2(e.cost+q*uc)})});
 const order=CATS.slice(0,-1).concat(pcatsCustom().map(c=>c.id),["other"]),keys=Object.keys(G).sort((x,y)=>{const ix=order.indexOf(x),iy=order.indexOf(y);return (ix<0?99:ix)-(iy<0?99:iy)});
 const lbl=k=>pcatsCustom().some(c=>c.id===k)||k==="cafe"||k==="game"?pcatName(k):CATS.includes(k)?t("c_"+k):k;
 const head=[t("name"),t("rpUnitPrice"),t("rpUnitCost"),t("rpQty"),t("rpSales"),t("rpPurch"),t("rpProfit")];
 const tot={n:0,q:0,rev:0,cost:0},sheetRows=[],html=[],pdf=[];
 keys.forEach(k=>{
  const arr=Object.values(G[k].it).sort((x,y)=>y.rev-x.rev||y.q-x.q),gq=arr.reduce((s,e)=>s+e.q,0),gr=r2(arr.reduce((s,e)=>s+e.rev,0)),gc=r2(arr.reduce((s,e)=>s+e.cost,0));
  tot.n+=arr.length;tot.q+=gq;tot.rev=r2(tot.rev+gr);tot.cost=r2(tot.cost+gc);
  const rows=arr.map(e=>[e.name,r2(e.rev/e.q),e.q?r2(e.cost/e.q):0,e.q,e.rev,e.cost,r2(e.rev-e.cost)]);
  const sub=[t("rpGrpTot")+" ("+arr.length+")","","",gq,gr,gc,r2(gr-gc)];
  const sh={title:lbl(k),head:head,rows:rows.concat([sub]),total:true};
  html.push(rptTable(sh));sheetRows.push([lbl(k)].concat(["","","","","",""]));rows.concat([sub]).forEach(r=>sheetRows.push([""].concat(r)))});
 const T=[[t("rpItemsSale"),tot.rev],[t("rpItemsCost"),tot.cost],[t("rpItemsNet"),r2(tot.rev-tot.cost)]];
 const gt={title:t("rpGrandTot"),head:[t("name"),t("rpTotal")],rows:T,total:true};
 const hint=tot.cost?"":'<div class="muted" style="margin:6px 0">'+t("rpCostHint")+"</div>";
 const sheet={name:t("rp_items"),head:[t("category")].concat(head),rows:sheetRows.concat([["",t("rpGrandTot")+" – "+t("rpItemsNet"),"","",tot.q,tot.rev,tot.cost,r2(tot.rev-tot.cost)]]),total:true};
 const all=html.join("")+rptTable(gt);
 return {html:(keys.length?hint+all:'<div class="card muted">'+t("rpItemsNone")+"</div>"),sheets:[sheet],pdf:all};
};
RT.qc=function(a,b){
 const items=S.qcItems.filter(x=>x.active),rows=eachDay(a,b).map(d=>{const lg=S.qcLogs[d]||{},n=items.filter(x=>lg[x.id]).length;return [d,n,items.length,items.length-n,items.length?Math.round(n/items.length*100):0]});
 const sh={name:t("rp_qc"),head:[t("rpDate"),t("rpQcDone"),t("rpQcTotal"),t("rpQcUndone"),"%"],rows:rows};
 return {html:rptTable(sh),sheets:[sh],pdf:rptTable(sh)};
};
RT.gc=function(a,b){
 const rows=[],AV=allVisits();
 S.guardians.slice().sort((x,y)=>x.name.localeCompare(y.name,"ar")).forEach(g=>{
  const bal=Math.round(pkgAvail(g.id)/6)/10;
  const kids=S.children.filter(c=>c.guardianId===g.id);
  (kids.length?kids:[null]).forEach(c=>{
   const vs=c?AV.filter(v=>v.childId===c.id):[],inP=vs.filter(v=>{const k=dayKey(v.checkIn);return k>=a&&k<=b}).length,last=vs.reduce((m,v)=>Math.max(m,v.checkIn),0);
   rows.push([g.name,phonesTxt(g),c?c.name:"",c?c.age:"",inP,vs.length,last?dayKey(last):"–",bal]);
  });
 });
 const sh={name:t("rp_gc"),head:[t("rpGuardian"),t("rpPhone"),t("rpChild"),t("rpAge"),t("rpVisitsP"),t("rpVisitsAll"),t("rpLastVisit"),t("rpPkgBal")],rows:rows.map((r,i)=>r)};
 const kp='<div class="kpis">'+kpi(t("guardians"),S.guardians.length)+kpi(t("rpGcCount"),S.children.length)+"</div>";
 return {html:kp+rptTable(sh),sheets:[sh],pdf:kp+rptTable(sh)};
};
RT.history=function(){return {html:'<div id="hhost"></div>',host:true}};
Object.assign(D,{rp_loy:["تقرير الولاء","Loyalty report"],rpLoyEarn:["مكتسبة","Earned"],rpLoyRed:["مستبدلة","Redeemed"],rpLoyAdj:["تعديلات/إلغاء","Adjust/void"],rpLoyBal:["الرصيد الحالي","Balance"],rpLoyVal:["قيمته","Value"],rpLoyLiab:["إجمالي الأرصدة القائمة","Outstanding points"],rpLoyLiabV:["قيمتها بالجنيه","Worth"],rpLoyMem:["أولياء أمور لديهم رصيد","Members with balance"],rpLoyNone:["لا توجد حركات نقاط ولاء","No loyalty activity"]});
RT.loy=function(a,b){
 const cfg=loyCfg(),M={};
 (S.loyaltyTx||[]).forEach(x=>{const g=S.guardians.find(q=>q.id===x.gid);if(!g)return;const e=M[x.gid]=M[x.gid]||{g:g,earn:0,red:0,oth:0,bal:0,last:0};e.bal+=x.pts;
  const d=dayKey(x.at);if(d<a||d>b)return;if(x.at>e.last)e.last=x.at;
  if(x.type==="earn")e.earn+=x.pts;else if(x.type==="redeem")e.red+=-x.pts;else e.oth+=x.pts});
 const arr=Object.values(M).sort((x,y)=>y.bal-x.bal||y.earn-x.earn),pv=cfg.ptVal||0;
 const T=arr.reduce((o,e)=>({earn:o.earn+e.earn,red:o.red+e.red,oth:o.oth+e.oth,bal:o.bal+Math.max(0,e.bal),mem:o.mem+(e.bal>0?1:0)}),{earn:0,red:0,oth:0,bal:0,mem:0});
 const head=[t("rpGuardian"),t("rpPhone"),t("rpLoyEarn"),t("rpLoyRed"),t("rpLoyAdj"),t("rpLoyBal"),t("rpLoyVal"),t("rpLastVisit")];
 const rows=arr.map(e=>[e.g.name,phonesTxt(e.g),e.earn,e.red,e.oth,e.bal,r2(Math.max(0,e.bal)*pv),e.last?dayKey(e.last):"–"]);
 const sh={name:t("rp_loy"),head:head,rows:rows.concat([[t("rpTotal"),"",T.earn,T.red,T.oth,T.bal,r2(T.bal*pv),""]]),total:true};
 const kp='<div class="kpis">'+kpi(t("rpLoyEarn"),T.earn)+kpi(t("rpLoyRed"),T.red)+kpi(t("rpLoyLiab"),T.bal)+kpi(t("rpLoyLiabV"),money(r2(T.bal*pv)))+kpi(t("rpLoyMem"),T.mem)+"</div>";
 const body=arr.length?kp+rptTable(sh):'<div class="card muted">'+t("rpLoyNone")+"</div>";
 return {html:body,sheets:[sh],pdf:body};
};
/* ============ Daily expenses (cash drawer) ============ */
Object.assign(D,{
 expTitle:["المصروفات","Expenses"],expAdd:["تسجيل مصروف","Add expense"],expCat:["الفئة","Category"],expAmount:["المبلغ","Amount"],expNote:["البيان / ملاحظة","Description / note"],
 expDay:["مصروفات اليوم","Expenses of the day"],expTotal:["إجمالي المصروفات","Total expenses"],expVoid:["إلغاء","Cancel"],expVoided:["ملغي","Cancelled"],expVoidTitle:["إلغاء مصروف","Cancel expense"],
 expVoidReason:["سبب الإلغاء","Reason"],expVoidDo:["تأكيد الإلغاء","Confirm cancel"],expNoShift:["افتح وردية أولًا لتسجيل مصروف نقدي من الدرج","Open a shift first to record a cash expense"],
 expOver:["المبلغ أكبر من النقدية المتوقعة في الدرج. متابعة؟","Amount exceeds expected cash in the drawer. Continue?"],expBad:["اكتب مبلغًا صحيحًا واختر الفئة","Enter a valid amount and choose a category"],
 expNeedNote:["اكتب بيان المصروف","Enter a description"],expClosedShift:["الوردية مغلقة؛ يلغيه مدير العمليات فقط","Shift is closed; only the operations manager can cancel it"],
 expShift:["مصروفات الوردية (من الدرج)","Shift expenses (from drawer)"],rp_exp:["المصروفات","Expenses"],rpExpCat:["حسب الفئة","By category"],rpExpDay:["حسب اليوم","By day"],rpExpList:["تفاصيل المصروفات","Expense details"],
 ec_clean:["نظافة","Cleaning"],ec_maint:["صيانة","Maintenance"],ec_hosp:["ضيافة","Hospitality"],ec_supplies:["مستلزمات","Supplies"],ec_transport:["مواصلات","Transport"],ec_labor:["عمالة يومية","Daily labor"],ec_other:["أخرى","Other"],
 userDel:["حذف","Delete"],waBtn:["واتساب","WhatsApp"],waNoPhone:["لا يوجد رقم موبايل صالح","No valid phone number"],waCardT:["رسائل واتساب لأولياء الأمور","WhatsApp messages"],waCardHelp:["الزر يفتح واتساب برسالة جاهزة ثم تضغط إرسال بنفسك، ولا يُرسل شيء تلقائيًا. المتغيرات: {guardian} {child} {venue} {left} {late} {time} {date} {total} {due} {hours} {until}","The button opens WhatsApp with a ready message; you press send yourself. Nothing is sent automatically. Variables: {guardian} {child} {venue} {left} {late} {time} {date} {total} {due} {hours} {until}"],waReset:["استرجاع الرسائل الافتراضية","Restore defaults"],waSaved:["تم حفظ الرسائل","Messages saved"],
wn_soon:["رسالة قرب انتهاء الوقت","Time almost up"],wn_over:["رسالة تجاوز الوقت","Time exceeded"],wn_in:["رسالة تأكيد الدخول","Entry confirmation"],wn_out:["رسالة تأكيد الخروج","Exit confirmation"],wn_party:["رسالة تذكير بالحفلة","Party reminder"],wn_pkg:["رسالة رصيد الباقة","Package balance"],
grpExit:["خروج الأطفال معًا","Check out together"],grpTitle:["خروج الأطفال معًا","Group check-out"],grpTotal:["الإجمالي للجميع","Total for all"],hideOut:["إخفاء النافد","Hide out of stock"],showOut:["إظهار النافد","Show out of stock"],del:["حذف","Delete"],prodDelHas:["لا يمكن حذف منتج بيع من قبل — عطّله بدل الحذف (إلغاء تفعيل)","A product that was sold can't be deleted — deactivate it instead"],prodDelConf:["حذف هذا المنتج نهائيًا؟","Delete this product permanently?"],prodDeleted:["تم حذف المنتج","Product deleted"],userDelHas:["للمستخدم سجلات (فواتير أو ورديات أو مصروفات). عطّله بدل حذفه","This user has records. Deactivate instead of deleting"],userDelConf:["حذف المستخدم نهائيًا؟","Delete this user permanently?"],
 userDelLast:["لا يمكن حذف آخر حساب إدارة","Cannot delete the last management account"],userDelSelf:["لا يمكنك حذف حسابك أنت","You cannot delete your own account"],userDeleted:["تم حذف المستخدم","User deleted"]
});
const EXP_CATS=["clean","maint","hosp","supplies","transport","labor","other"];
let exDay=null;
views.expenses=function(){
 if(!exDay)exDay=dayKey(Date.now());
 const today=dayKey(Date.now()),sh=curShift(),list=(S.expenses||[]).filter(x=>dayKey(x.at)===exDay).sort((a,b)=>b.at-a.at);
 const tot=r2(list.filter(x=>!x.void).reduce((s,x)=>s+x.amount,0));
 const form=exDay!==today?"":(sh?'<div class="card"><h3>'+t("expAdd")+'</h3><div class="grid2" style="gap:8px"><label>'+t("expCat")+'<select id="xc">'+EXP_CATS.map(c=>'<option value="'+c+'">'+t("ec_"+c)+"</option>").join("")+'</select></label><label>'+t("expAmount")+'<input id="xa" type="number" min="0" step="0.5" inputmode="decimal"></label></div><label>'+t("expNote")+'<input id="xn"></label><button class="btn pri" onclick="expAdd()">'+t("expAdd")+"</button></div>":'<div class="alertbox soon">'+t("expNoShift")+"</div>");
 $("#view").innerHTML='<div class="bar"><h2>'+t("expTitle")+'</h2><input type="date" style="max-width:200px" value="'+exDay+'" onchange="exDay=this.value||exDay;render()"></div>'+form+
  '<div class="card"><div class="bar"><h3>'+t("expDay")+'</h3><b>'+t("expTotal")+": "+money(tot)+'</b></div><table><thead><tr><th>'+t("time")+"</th><th>"+t("cashier")+"</th><th>"+t("expCat")+"</th><th>"+t("expNote")+"</th><th>"+t("expAmount")+"</th><th></th></tr></thead><tbody>"+
  (list.length?list.map(x=>{const u=S.users.find(y=>y.id===x.userId);return "<tr"+(x.void?' style="opacity:.55"':"")+"><td>"+fTime(x.at)+"</td><td>"+esc(u?u.name:"")+"</td><td>"+t("ec_"+x.cat)+"</td><td>"+esc(x.note||"")+(x.void?'<div class="muted">'+t("expVoided")+": "+esc(x.void.reason||"")+"</div>":"")+"</td><td>"+money(x.amount)+"</td><td>"+(!x.void&&can("approve")?'<button class="btn sm" onclick="expVoidAsk(\''+x.id+"')\">"+t("expVoid")+"</button>":(x.void?'<span class="tag over">'+t("expVoided")+"</span>":""))+"</td></tr>"}).join(""):'<tr><td colspan="6" class="muted">'+t("none")+"</td></tr>")+"</tbody></table></div>";
};
function expAdd(){
 if(!requireShift())return;
 const sh=curShift(),a=r2(parseFloat(norm($("#xa").value))),cat=$("#xc").value,note=$("#xn").value.trim();
 if(!(a>0)||EXP_CATS.indexOf(cat)<0){toast(t("expBad"));return}
 if(!note){toast(t("expNeedNote"));return}
 if(a>shiftStats(sh).expected&&!confirm(t("expOver")))return;
 S.expenses=S.expenses||[];S.expenses.push({id:uid(),at:Date.now(),shift:sh.id,userId:me.id,cat:cat,amount:a,note:note});
 log("expense",t("ec_"+cat)+" "+a+" – "+note);save();toast(t("saved"));render();
}
function expVoidAsk(id){
 const x=(S.expenses||[]).find(y=>y.id===id);if(!x||x.void||!can("approve"))return;
 const open=curShift();
 if(!(open&&open.id===x.shift)&&!can("hr")){toast(t("expClosedShift"));return}
 modal("<h3>"+t("expVoidTitle")+'</h3><div class="line"><span>'+t("ec_"+x.cat)+"</span><b>"+money(x.amount)+'</b></div><label>'+t("expVoidReason")+'<input id="xr"></label><div class="row"><button class="btn bad" onclick="expVoidDo(\''+id+"')\">"+t("expVoidDo")+'</button><button class="btn" onclick="closeModal()">'+t("cancel")+"</button></div>");
}
function expVoidDo(id){
 const x=(S.expenses||[]).find(y=>y.id===id),r=$("#xr").value.trim();if(!x||x.void)return;
 if(!r){toast(t("needReason"));return}
 x.void={by:me.id,at:Date.now(),reason:r};log("void expense",t("ec_"+x.cat)+" "+x.amount+" – "+r);save();closeModal();render();
}
RT.exp=function(a,b){
 const all=(S.expenses||[]).filter(x=>dayKey(x.at)>=a&&dayKey(x.at)<=b),ok=all.filter(x=>!x.void),tot=r2(ok.reduce((s,x)=>s+x.amount,0));
 const byC={},byD={};ok.forEach(x=>{byC[x.cat]=r2((byC[x.cat]||0)+x.amount);const d=dayKey(x.at);byD[d]=r2((byD[d]||0)+x.amount)});
 const sh=[
  {name:t("rpExpCat"),title:t("rpExpCat"),head:[t("expCat"),t("expAmount")],rows:EXP_CATS.filter(c=>byC[c]).map(c=>[t("ec_"+c),byC[c]]).concat([[t("rpTotal"),tot]]),total:true},
  {name:t("rpExpDay"),title:t("rpExpDay"),head:[t("rpDate"),t("expAmount")],rows:Object.keys(byD).sort().map(d=>[d,byD[d]]).concat([[t("rpTotal"),tot]]),total:true},
  {name:t("rpExpList"),title:t("rpExpList"),head:[t("rpDate"),t("time"),t("rpUser"),t("expCat"),t("expNote"),t("expAmount"),t("status")],rows:all.sort((x,y)=>x.at-y.at).map(x=>{const u=S.users.find(y=>y.id===x.userId);return [dayKey(x.at),fTime(x.at),u?u.name:"",t("ec_"+x.cat),x.note||"",x.amount,x.void?t("expVoided")+": "+(x.void.reason||""):""]})}
 ];
 return {html:sh.map(rptTable).join(""),sheets:sh,pdf:sh.map(rptTable).join("")};
};
/* ---- delete user (only when there are no records tied to them) ---- */
function userRefs(id){
 syncOut();let n=0;
 DB.branches.forEach(b=>{const s=DB.byBranch[b.id]||{};
  n+=(s.invoices||[]).filter(i=>i.cashier===id).length+(s.visits||[]).filter(v=>v.cashier===id).length+(s.shifts||[]).filter(x=>x.userId===id||x.closedBy===id).length+(s.expenses||[]).filter(x=>x.userId===id).length});
 return n;
}
function userDelete(id){
 if(!can("users"))return;
 const u=S.users.find(x=>x.id===id);if(!u)return;
 if(u.id===me.id){toast(t("userDelSelf"));return}
 if(u.role==="admin"&&me.role!=="admin"){toast("—");return}
 const mgmt=x=>x.active&&(x.role==="ops"||x.role==="admin");
 if(mgmt(u)&&!S.users.some(x=>x.id!==u.id&&mgmt(x))){toast(t("userDelLast"));return}
 if(userRefs(id)>0){toast(t("userDelHas"));return}
 if(!confirm(t("userDelConf")+"\n"+u.name))return;
 S.users.splice(S.users.indexOf(u),1);log("delete user",u.name+" ("+u.role+")");save();toast(t("userDeleted"));render();
}
const RTABS=[["dash","reports","rp_dash"],["sales","reports","rp_sales"],["visits","reports","rp_visits"],["pp","reports","rp_pp"],["top","reports","rp_top"],["items","reports","rp_items"],["loy","reports","rp_loy"],["qc","reports","rp_qc"],["hrinv","reports","rp_hrinv"],["cons","branches","rp_cons"],["branches","branches","rp_branches"],["history","history","rp_history"],["shifts","reportShift","rp_shifts"],["exp","reports","rp_exp"]];
function repPreset(p){
 const td=dayKey(Date.now());
 if(p==="today")R.from=R.to=td;
 else if(p==="yest")R.from=R.to=addDays(td,-1);
 else if(p==="7"){R.from=addDays(td,-6);R.to=td}
 else if(p==="month"){R.from=td.slice(0,7)+"-01";R.to=td}
 else if(p==="prev"){const pm=monthAdd(td.slice(0,7),-1),dd=monthDays(pm);R.from=dd[0];R.to=dd[dd.length-1]}
 render();
}
views.reports=function(){
 const tabs=RTABS.filter(x=>can(x[1]));
 if(!tabs.length){$("#view").innerHTML="";return}
 if(!R.tab||!tabs.some(x=>x[0]===R.tab))R.tab=tabs[0][0];
 const td=dayKey(Date.now());if(!R.from){R.from=td.slice(0,7)+"-01";R.to=td}
 if(R.from>R.to){const x=R.from;R.from=R.to;R.to=x}
 const o=RT[R.tab](R.from,R.to);window._rep=o.host?null:o;
 $("#view").innerHTML='<div class="bar"><h2>'+t("reportsTitle")+'</h2>'+(o.host?"":'<div class="row" style="margin:0"><button class="btn sm" onclick="repXlsx()">'+t("rpXlsx")+'</button><button class="btn sm" onclick="repPdf()">'+t("rpPdf")+'</button></div>')+'</div><div class="row" style="margin:0 0 10px">'+tabs.map(x=>'<button class="btn '+(R.tab===x[0]?"pri":"")+'" onclick="R.tab=\''+x[0]+'\';render()">'+t(x[2])+"</button>").join("")+'</div>'+(o.host?"":'<div class="bar"><div class="row" style="margin:0"><label style="margin:0">'+t("rpFrom")+' <input type="date" id="rf" value="'+R.from+'" onchange="R.from=this.value||R.from;render()"></label><label style="margin:0">'+t("rpTo")+' <input type="date" id="rt" value="'+R.to+'" onchange="R.to=this.value||R.to;render()"></label></div><div class="row" style="margin:0">'+[["today","rpToday"],["yest","rpYest"],["7","rp7"],["month","rpMonth"],["prev","rpPrevMonth"]].map(x=>'<button class="btn sm" onclick="repPreset(\''+x[0]+'\')">'+t(x[1])+"</button>").join("")+"</div></div>")+o.html;
 if(o.host){window._hT=$("#hhost");try{views.history()}finally{window._hT=null}}
}
function gcData(){const td=dayKey(Date.now());return RT.gc("2000-01-01",td)}
function gcXlsx(){if(!can("reports"))return;const o=gcData();log("export xlsx","guardians");save();downloadXlsx(t("rp_gc")+" "+dayKey(Date.now())+".xlsx",o.sheets)}
function gcPdf(){if(!can("reports"))return;const o=gcData();log("print report","guardians");save();printA4("<h1>"+esc(S.settings.venue)+"</h1><h2>"+esc(t("rp_gc")+" "+dayKey(Date.now()))+"</h2>"+o.pdf)}
function repName(){return t("rp_"+R.tab)+" "+R.from+(R.to!==R.from?" _ "+R.to:"")}
function repXlsx(){const o=window._rep;if(!o)return;log("export xlsx",R.tab+" "+R.from+" "+R.to);save();downloadXlsx(repName().replace(/[\\\/:*?"<>|]/g,"-")+".xlsx",o.sheets)}
function repPdf(){const o=window._rep;if(!o)return;log("print report",R.tab+" "+R.from+" "+R.to);save();printA4("<h1>"+esc(S.settings.venue)+"</h1><h2>"+esc(repName())+"</h2>"+o.pdf)}
