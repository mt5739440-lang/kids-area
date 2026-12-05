const {JSDOM}=require("jsdom"),fs=require("fs");
const dom=new JSDOM(fs.readFileSync(process.argv[2],"utf8"),{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{};w.open=()=>{}}});
const w=dom.window,$=s=>w.document.querySelector(s),E=c=>w.eval(c);let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
$("#lu").value="u4";$("#lp").value="4444";w.doLogin();
ok(E("S.audit.length>0&&S.audit.every(a=>typeof a.id==='string')"),"login log entries have ids");
ok(E("syItemized(S.audit)"),"audit is itemized");
// legacy entries get stable ids, same on two migrations
E("S.audit.push({ts:1000,user:'x',action:'old',details:'d'},{ts:1000,user:'x',action:'old',details:'d'})");
E("migrate(S)");const ids=E("S.audit.slice(-2).map(a=>a.id)");
ok(ids[0]&&ids[1]&&ids[0]!==ids[1]&&ids.every(i=>i.indexOf('|')<0),"legacy ids unique, no pipe");
ok(E("syItemized(S.audit)"),"still itemized after legacy");
// one new log = one changed sync row
E("syDiff();SYQQ={}");E("log('t1','x')");E("syDiff()");
const q=E("Object.keys(SYQQ).filter(k=>k.indexOf('audit|')===0)");
ok(q.length===1&&!/:_$/.test(q[0]),"single audit row queued: "+q.join());
// old blob from a stale device merges instead of replacing
const before=E("S.audit.length");
E("syApply([{collection:'audit',id:CUR+':_',branch_id:CUR,deleted:false,data:{_w:[{ts:5,user:'z',action:'legacy',details:''}]}}])");
E("S=compose(CUR);migrate(S)");
ok(E("S.audit.length")===before+1&&E("S.audit.some(a=>a.action==='legacy'&&a.id)")&&E("S.audit.some(a=>a.action==='t1')"),"legacy blob merged, new entries kept");
// order: auditList newest first even if pushed out of order
E("S.audit.push({id:'o1',ts:Date.now()+99999,user:'x',action:'future',details:''})");
ok(E("auditList()[0].action")==="future","auditList sorted by ts");
// overflow removes the oldest by ts, not index 0
E("S.audit.length=0;for(let i=0;i<5000;i++)S.audit.push({id:'a'+i,ts:1000+i,user:'u',action:'x',details:''});S.audit.push({id:'old',ts:5,user:'u',action:'x',details:''});S.audit.push({id:'first',ts:2000,user:'u',action:'x',details:''})");
E("log('trim','')");
ok(E("S.audit.length")===5002&&!E("S.audit.some(a=>a.id==='old')")&&E("S.audit.some(a=>a.id==='a0')"),"overflow drops lowest ts (not index 0)");
process.exit(bad?1:0);
