// تماسك الملفات: src/js = قائمة preload.js = CORE في sw.js، وكل ملف سليم النحو. node tests/modules.test.js
const fs=require("fs"),path=require("path"),vm=require("vm"),src=path.join(__dirname,"..","src");
let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
const files=fs.readdirSync(path.join(src,"js")).filter(f=>/\.js$/.test(f)).sort().map(f=>"js/"+f);
const pre=fs.readFileSync(path.join(src,"preload.js"),"utf8"),sw=fs.readFileSync(path.join(src,"sw.js"),"utf8");
const lst=s=>(s.match(/"js\/[^"]+"/g)||[]).map(x=>x.slice(1,-1));
ok(files.length>=10,"split into "+files.length+" files");
ok(JSON.stringify(lst(pre))===JSON.stringify(files),"preload.js list matches src/js in order");
ok(JSON.stringify(lst(sw))===JSON.stringify(files),"sw.js CORE list matches src/js");
ok(!fs.existsSync(path.join(src,"app.js")),"no leftover app.js");
files.forEach((f,i)=>{const t=fs.readFileSync(path.join(src,f),"utf8");
 try{new vm.Script(t,{filename:f})}catch(e){ok(false,f+" syntax: "+e.message);return}
 ok(i===0||/^"use strict";/.test(t),f+" parses"+(i?" and is strict":""));
 ok(t.split("\n").length<650,f+" under 650 lines")});
process.exit(bad?1:0);
