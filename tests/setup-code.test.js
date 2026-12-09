// كود إعداد أول مدير. node tests/setup-code.test.js <html بدون مستخدمين تجريبيين>
const {JSDOM}=require("jsdom"),fs=require("fs"),crypto=require("crypto");
let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
const dom=new JSDOM(fs.readFileSync(process.argv[2],"utf8"),{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{}}});
const w=dom.window,$=s=>w.document.querySelector(s),E=c=>w.eval(c);
const fill=(c,n,p)=>{if($("#sc"))$("#sc").value=c;$("#sn").value=n;$("#sp").value=p;$("#sp2").value=p};
(async()=>{
await new Promise(r=>setTimeout(r,300));
ok(/^[0-9a-f]{64}$/.test(E("SETUP_H")),"real build ships a setup-code hash (not the plain code)");
ok(!fs.readdirSync(__dirname+"/../src/js").map(f=>fs.readFileSync(__dirname+"/../src/js/"+f,"utf8")).join("\n").includes(fs.existsSync("/tmp/setupcode.txt")?fs.readFileSync("/tmp/setupcode.txt","utf8").trim():"@@@@"),"plain code is not in app.js");
ok(E("sha256('abc')")===crypto.createHash("sha256").update("abc").digest("hex"),"in-page sha256 matches node");
ok(!!$("#sc"),"setup screen shows the code field");
fill("wrong999","المدير","4829");w.setupAdmin();ok(E("S.users.length")===0,"wrong code refused");
fill("","المدير","4829");w.setupAdmin();ok(E("S.users.length")===0,"empty code refused");
for(let i=0;i<5;i++){fill("bad"+i,"المدير","4829");w.setupAdmin()}
E("SETUP_H=sha256('ka-setup|'+'abcd2345')");E("SC_FAIL={n:0,until:0}");E("renderSetup()");
fill("abcd2345","المدير","4829");w.setupAdmin();ok(E("S.users.length")===1&&E("S.users[0].role")==="admin","correct code creates the admin");
// lockout
E("S.users.length=0;SC_FAIL={n:0,until:0};renderSetup()");
for(let i=0;i<5;i++){fill("zzz"+i,"المدير","4829");w.setupAdmin()}
fill("abcd2345","المدير","4829");w.setupAdmin();ok(E("S.users.length")===0,"5 wrong attempts lock even the right code for a minute");
// disabled gate
E("SETUP_H='';SC_FAIL={n:0,until:0};renderSetup()");ok(!$("#sc"),"no code field when gate disabled");
fill("","المدير","4829");w.setupAdmin();ok(E("S.users.length")===1,"works without code when disabled");
process.exit(bad?1:0);
})();
