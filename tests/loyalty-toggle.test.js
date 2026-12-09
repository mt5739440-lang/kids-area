// زر إيقاف/تفعيل الولاء. node tests/loyalty-toggle.test.js <html>
const {JSDOM}=require("jsdom"),fs=require("fs");
const dom=new JSDOM(fs.readFileSync(process.argv[2],"utf8"),{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{};w.open=()=>{}}});
const w=dom.window,$=s=>w.document.querySelector(s),E=c=>w.eval(c);let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
$("#lu").value="u4";$("#lp").value="4444";w.doLogin();
E("S.settings.loy=undefined;go('settings');R2=0");
E("(window._hT=null);go('settings')");
ok(E("loyCfg().on")===true,"default on");
ok(/ly_tg/.test(E("loyCardHtml(loyCfg())"))&&/إيقاف نقاط الولاء/.test(E("loyCardHtml(loyCfg())")),"card has OFF button when on");
E("S.loyaltyTx=[{id:'a',gid:'g',pts:50,type:'earn',at:Date.now()}]");
E("loyToggle()");
ok(E("loyCfg().on")===false&&E("S.settings.loy.on")===false,"toggle turns off and persists");
ok(E("S.settings.loy.rewards.length")>0&&E("S.settings.loy.per")>0,"other settings kept");
ok(E("loyBal('g')")===50,"balances kept when off");
ok(/تفعيل نقاط الولاء/.test(E("loyCardHtml(loyCfg())"))&&/الولاء متوقف/.test(E("loyCardHtml(loyCfg())")),"card shows ON button + off status");
ok(E("(function(){P={gid:'g',noDisc:false,loy:null,rows:[]};return loyBlk()})()")==="","redeem block hidden when off");
E("loyToggle()");ok(E("loyCfg().on")===true,"toggle back on");
ok(E("S.audit.some(x=>x.action==='loyalty settings')")===true,"change logged");
process.exit(bad?1:0);
