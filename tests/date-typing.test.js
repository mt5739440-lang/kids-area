const {JSDOM}=require("jsdom"),fs=require("fs");
const dom=new JSDOM(fs.readFileSync(process.argv[2],"utf8"),{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{};w.open=()=>{}}});
const w=dom.window,$=s=>w.document.querySelector(s),E=c=>w.eval(c);let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
$("#lu").value="u3";$("#lp").value="3333";w.doLogin();
E("go('invoices')");
w.eval("window.__r=0;const _r=render;render=function(){window.__r++;return _r.apply(this,arguments)}");
const inputs=()=>[...w.document.querySelectorAll('#view input[type=date]')];
let to=inputs()[1];to.focus();
const type=v=>{to.value=v;to.dispatchEvent(new w.Event("change",{bubbles:true}))};
// user types the year digit by digit: 0002, 0020, 0202, 2026
type("0002-11-30");type("0020-11-30");type("0202-11-30");
ok(E("window.__r")===0,"no re-render while typing the year");
ok(E("IF.to")==="","filter not changed by partial years");
type("2026-11-29");await sleep(1000);
ok(E("IF.to")==="2026-11-29","full year applied once typing pauses");
ok(E("window.__r")===1,"exactly one render");
// after render the input is replaced — typing again on the new field
to=inputs()[1];to.focus();
type("0001-11-30");to.blur();
ok(E("IF.to")==="2026-11-29","partial year at blur is rejected, previous value kept");
// not focused (e.g. set programmatically / picker closed) → immediate
to=inputs()[1];to.blur();to.value="2026-11-28";to.dispatchEvent(new w.Event("change",{bubbles:true}));
ok(E("IF.to")==="2026-11-28","unfocused change applies immediately");
// Enter applies immediately
to=inputs()[1];to.focus();to.value="2026-11-27";to.dispatchEvent(new w.Event("change",{bubbles:true}));
ok(E("IF.to")==="2026-11-28","still pending before Enter");
to.dispatchEvent(new w.KeyboardEvent("keydown",{key:"Enter",bubbles:true}));
ok(E("IF.to")==="2026-11-27","Enter applies immediately");
// time input also debounced
to=$("#view input[type=time]");to.focus();const r0=E("window.__r");
to.value="01:00";to.dispatchEvent(new w.Event("change",{bubbles:true}));
to.value="01:30";to.dispatchEvent(new w.Event("change",{bubbles:true}));
ok(E("window.__r")===r0&&E("IF.tf")==="","time typing doesn't re-render mid-typing");
await sleep(1000);ok(E("IF.tf")==="01:30","time applied once after pause");
console.log(bad?"FAILED "+bad:"ALL PASSED");process.exit(bad?1:0);
})();
