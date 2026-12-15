// يضبط "كود إعداد أول مدير": node tools/set-setup-code.js <الكود>   (أو "-" لإلغاء الكود)
const fs=require("fs"),c=require("crypto"),p=__dirname+"/../src/js/02-core.js";
const code=(process.argv[2]||"").trim().toLowerCase();
if(!code){console.log("usage: node tools/set-setup-code.js <code|->");process.exit(1)}
const h=code==="-"?"":c.createHash("sha256").update("ka-setup|"+code).digest("hex");
let s=fs.readFileSync(p,"utf8");
if(!/let SETUP_H="[0-9a-f]*";/.test(s)){console.log("SETUP_H not found");process.exit(1)}
fs.writeFileSync(p,s.replace(/let SETUP_H="[0-9a-f]*";/,'let SETUP_H="'+h+'";'));
console.log(h?"setup code set":"setup code disabled");
console.log("تنبيه: 02-core.js من ملفات الكاش. ارفع VER في src/sw.js ثم شغّل: node tools/sw-stamp.js (وإلا يفشل tests/sw-version.test.js)");
