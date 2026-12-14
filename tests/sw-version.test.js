// يضمن رفع VER في src/sw.js عند أي تعديل في ملفات الكاش (CORE/OPT)، فيُسحب التحديث كله معًا ذريًا. node tests/sw-version.test.js
const fs=require("fs"),path=require("path"),state=require("../tools/sw-stamp.js");let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
const cur=state(),mf=JSON.parse(fs.readFileSync(path.join(__dirname,"sw-manifest.json"),"utf8"));
const changed=cur.hash!==mf.hash;
ok(!(changed&&cur.ver===mf.ver),"ملفات الكاش تغيّرت لكن VER لم يُرفع ("+mf.ver+") — ارفع VER في src/sw.js ثم شغّل: node tools/sw-stamp.js");
ok(!(changed&&cur.ver!==mf.ver),"VER رُفع لكن البصمة لم تُحدَّث — شغّل: node tools/sw-stamp.js");
ok(!(!changed&&cur.ver!==mf.ver),"VER تغيّر دون تغيير في الملفات — شغّل: node tools/sw-stamp.js (أو ارجع للرقم السابق)");
ok(/^ka-v\d+$/.test(cur.ver),"VER بصيغة ka-vN");
process.exit(bad?1:0);
