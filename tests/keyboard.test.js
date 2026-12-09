// الوصول بلوحة المفاتيح. node tests/keyboard.test.js <html>
const {JSDOM}=require("jsdom"),fs=require("fs");
const dom=new JSDOM(fs.readFileSync(process.argv[2],"utf8"),{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{};w.open=()=>{}}});
const w=dom.window,d=w.document,$=s=>d.querySelector(s),E=c=>w.eval(c);let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
const key=(t,k,o)=>{const e=new w.KeyboardEvent("keydown",Object.assign({key:k,bubbles:true,cancelable:true},o||{}));t.dispatchEvent(e);return e};
(async()=>{
$("#lu").value="u4";$("#lp").value="4444";w.doLogin();
await new Promise(r=>setTimeout(r,150));
// Escape closes a dialog and restores focus
const op=d.createElement("button");op.id="opener";op.textContent="x";d.body.appendChild(op);op.focus();
E("modal('<h3>t</h3><input id=\"mi\"><div class=\"row\"><button class=\"btn pri\" onclick=\"closeModal()\">ok</button><button class=\"btn\" onclick=\"closeModal()\">'+t('cancel')+'</button></div>')");
ok(!$("#modal").hidden,"modal open");
ok(d.activeElement&&d.activeElement.id==="mi","focus moves to first field");
key(d.activeElement,"Escape");
ok($("#modal").hidden,"Escape closes modal");
ok(d.activeElement===op,"focus returns to opener");
// Escape on approval dialog runs its cancel handler
E("modal('<button onclick=\"window.__c=1\">cancel</button>')");
// no matching handler: falls back to closeModal
key($("#modal button"),"Escape");ok($("#modal").hidden,"Escape closes dialog without cancel button");
// Escape with cancel handler
E("window.__c=0;modal('<button class=\"btn\" id=\"b1\">a</button><button class=\"btn\" onclick=\"window.__c=1;closeModal()\">cancel</button>')");
key(d.activeElement,"Escape");ok(E("window.__c")===1&&$("#modal").hidden,"Escape clicks the cancel button");
// Tab trap
E("modal('<input id=\"i1\"><button id=\"b1\" class=\"btn\" onclick=\"closeModal()\">x</button>')");
const b1=$("#b1");b1.focus();
// jsdom has no layout: offsetParent null, activeElement exemption covers only focused; stub
[].forEach.call($("#modal").querySelectorAll("input,button"),x=>Object.defineProperty(x,"offsetParent",{get:()=>d.body}));
let e=key(b1,"Tab");ok(e.defaultPrevented&&d.activeElement.id==="i1","Tab on last wraps to first");
e=key($("#i1"),"Tab",{shiftKey:true});ok(e.defaultPrevented&&d.activeElement.id==="b1","Shift+Tab on first wraps to last");
E("closeModal()");
// Clickable non-native elements become focusable and react to Enter/Space
const dv=d.createElement("div");dv.setAttribute("onclick","window.__k=(window.__k||0)+1");dv.textContent="row";d.body.appendChild(dv);
await new Promise(r=>setTimeout(r,200));
ok(dv.getAttribute("tabindex")==="0"&&dv.getAttribute("role")==="button","clickable div gets tabindex + role");
E("window.__k=0");key(dv,"Enter");key(dv,"Enter");ok(E("window.__k")===2,"Enter activates");
key(dv,"Space"===" "?" ":" ");ok(E("window.__k")===3,"Space activates");
const bt=d.createElement("button");bt.setAttribute("onclick","1");d.body.appendChild(bt);
await new Promise(r=>setTimeout(r,200));
ok(!bt.hasAttribute("role"),"native buttons untouched");
process.exit(bad?1:0);
})();
