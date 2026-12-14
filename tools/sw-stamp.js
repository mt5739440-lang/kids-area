// يسجّل بصمة ملفات الكاش (CORE+OPT) ورقم VER الحالي في tests/sw-manifest.json.
// شغّله بعد كل تعديل في ملفات التطبيق وبعد رفع VER في src/sw.js:  node tools/sw-stamp.js
const fs=require("fs"),path=require("path"),crypto=require("crypto");
const SRC=path.join(__dirname,"..","src"),OUT=path.join(__dirname,"..","tests","sw-manifest.json");
function state(){
 const sw=fs.readFileSync(path.join(SRC,"sw.js"),"utf8").replace(/\r\n/g,"\n");
 const ver=/const VER="([^"]+)"/.exec(sw)[1];
 const list=a=>JSON.parse(new RegExp("const "+a+"=(\\[[\\s\\S]*?\\]);").exec(sw)[1]).map(f=>f==="./"?"index.html":f);
 const files=[...new Set([...list("CORE"),...list("OPT")])].sort();
 const h=crypto.createHash("sha256");
 // sw.js نفسه يدخل في البصمة لكن بدون سطر VER (حتى لا يتغير الهاش بمجرد رفع الرقم)
 h.update("sw.js\n"+sw.replace(/const VER="[^"]*";/,"")+"\n");
 const TEXT=/\.(js|css|html|json|webmanifest|svg|txt)$/i;
 for(const f of files){
  h.update(f+"\n");const p=path.join(SRC,f);
  if(!fs.existsSync(p)){h.update("MISSING");continue}            // ملف OPT غير موجود: قيمة ثابتة بدل انهيار السكربت
  const b=fs.readFileSync(p);
  h.update(TEXT.test(f)?Buffer.from(b.toString("utf8").replace(/\r\n/g,"\n")):b);   // النصوص: توحيد نهايات الأسطر. الثنائيات (png): كما هي
 }
 return {ver,hash:h.digest("hex"),files:files.length};
}
module.exports=state;
if(require.main===module){const s=state();fs.writeFileSync(OUT,JSON.stringify(s,null,1)+"\n");console.log("stamped",s.ver,s.hash.slice(0,12),s.files+" files")}
