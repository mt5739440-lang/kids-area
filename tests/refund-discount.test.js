// الاسترجاع يرد المبلغ الفعلي المدفوع للصنف (خصم الصنف + خصم الفاتورة، والشحن خارج الخصم). node tests/refund-discount.test.js <html>
const {JSDOM}=require("jsdom"),fs=require("fs");
const dom=new JSDOM(fs.readFileSync(process.argv[2],"utf8"),{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{};w.open=()=>{}}});
const w=dom.window,$=s=>w.document.querySelector(s),E=c=>w.eval(c);let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
$("#lu").value="u4";$("#lp").value="4444";w.doLogin();
const mk=(lines,disc,total)=>E("(function(){const i={id:'iv'+Math.random(),no:1,lines:"+JSON.stringify(lines)+",sub:"+lines.reduce((s,l)=>s+l.price*l.qty,0)+",disc:{amount:"+disc+"},total:"+total+"};return i})()");
// 1) بدون خصم
let i=mk([{type:"cafe",name:"a",qty:2,price:30,total:60}],0,60);
ok(E("lineUnitNet("+JSON.stringify(i)+","+JSON.stringify(i.lines[0])+")")===30,"no discount: unit 30");
// 2) خصم صنف فقط: 60 بخصم 6 => وحدة 27
i=mk([{type:"cafe",name:"a",qty:2,price:30,total:60,ld:6},{type:"game",name:"b",qty:1,price:40,total:40}],6,94);
ok(E("lineUnitNet("+JSON.stringify(i)+","+JSON.stringify(i.lines[0])+")")===27,"item discount only: unit 27");
ok(E("lineUnitNet("+JSON.stringify(i)+","+JSON.stringify(i.lines[1])+")")===40,"other line full price");
// 3) الشحن + خصم فاتورة 10%: 100 شحن + 100 صنف، خصم 10 => الصنف 90 (وليس 95)
i=mk([{type:"topup",name:"t",qty:1,price:100,total:100},{type:"cafe",name:"a",qty:1,price:100,total:100}],10,190);
ok(E("lineUnitNet("+JSON.stringify(i)+","+JSON.stringify(i.lines[1])+")")===90,"topup excluded from discount base: refund 90 not 95");
// 4) خصم صنف + خصم فاتورة: صنفان 100 و100، خصم صنف 20 على الأول، خصم فاتورة 10% من 180 = 18
i=mk([{type:"cafe",name:"a",qty:1,price:100,total:100,ld:20},{type:"game",name:"b",qty:1,price:100,total:100}],38,162);
const u1=E("lineUnitNet("+JSON.stringify(i)+","+JSON.stringify(i.lines[0])+")"),u2=E("lineUnitNet("+JSON.stringify(i)+","+JSON.stringify(i.lines[1])+")");
ok(Math.abs(u1+u2-162)<0.01,"sum of line nets equals invoice total: "+u1+" + "+u2);
// 5) مجموع الاسترجاع الكامل لا يتجاوز المدفوع
ok(u1<=100&&u2<=100,"never refunds above line price");
process.exit(bad?1:0);
