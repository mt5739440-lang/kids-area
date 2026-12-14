// مراجعة الكود: كتل الأرقام عند تغيير القاعدة، منتصف الليل (24)، خلايا Excel بلا مرجع. node tests/review2.test.js <html>
const {JSDOM}=require("jsdom"),fs=require("fs"),zlib=require("zlib"),path=require("path");
const dom=new JSDOM(fs.readFileSync(process.argv[2],"utf8"),{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{};w.open=()=>{};w.__inflate=async b=>new Uint8Array(zlib.inflateRawSync(Buffer.from(b)));w.TextDecoder=TextDecoder}});
const w=dom.window,$=s=>w.document.querySelector(s),E=c=>w.eval(c);let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
w.eval("window.printHTML=function(){};window.printA4=function(){}");
$("#lu").value="u4";$("#lp").value="4444";w.doLogin();
const fx=n=>fs.readFileSync(path.join(__dirname,"fixtures",n)),fi=(n,b)=>({files:[{name:n,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}],value:"x"});
(async()=>{
 // 1) كتل الأرقام تُصفَّر
 const seed=()=>E("BLK={b1:{receipt:{next:5,end:9}}};blkSave();1");
 seed();E("SY.on=false;resetDemo()");ok(E("JSON.stringify(BLK)")==="{}"&&E("localStorage.getItem('ls_blocks')")==="{}","resetDemo clears reserved number blocks");
 $("#lu").value="u4";E("me=S.users.find(u=>u.id==='u4')||me");
 seed();E("SY.on=true;syDisconnect()");ok(E("JSON.stringify(BLK)")==="{}","syDisconnect clears reserved number blocks");
 // 2) منتصف الليل = 0 وليس 24
 ok(E("hourOf(Date.UTC(2026,11,14,22,0,0))")===0,"hourOf at Cairo midnight is 0 (not 24)");
 ok(!/hour12\s*:\s*false/.test(fs.readFileSync(path.join(__dirname,"..","src/js/12-extras.js"),"utf8")),"drDay no longer uses hour12:false");
 // 3) استيراد Excel
 E("me=S.users.find(u=>u.role==='admin')");
 const rows=async n=>{E("IM=null");await w.imFile(fi(n,fx(n)));return JSON.stringify(E("IM&&IM.rows.slice(0,5)"))};   // الصفوف الكاملة فقط: خلية فارغة محذوفة بلا مرجع لا يمكن تحديد مكانها
 const base=await rows("customers.xlsx");
 ok(base&&base!=="null"&&E("IM.rows.length")===9,"baseline xlsx parses 9 rows");
 ok(await rows("customers-noref.xlsx")===base,"cells without r attribute parse identically");
 ok(await rows("customers-lowref.xlsx")===base,"lower-case cell refs parse identically");
 ok(E("imColIdx('AA3')")===26&&E("imColIdx('b1')")===1&&E("imColIdx(null)")===-1,"imColIdx handles case and missing ref");
 process.exit(bad?1:0);
})();
