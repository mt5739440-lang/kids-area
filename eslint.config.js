// فحص الأخطاء الحقيقية فقط (لا أسلوب كتابة). الملفات تتشارك نطاقًا عامًا واحدًا فلا يصلح no-undef.
const js=require("@eslint/js"),globals=require("globals");
module.exports=[
 {ignores:["node_modules/**","tests/**","tools/**","playwright-report/**","test-results/**"]},
 js.configs.recommended,
 {files:["*.config.js"],languageOptions:{sourceType:"commonjs",globals:{...globals.node}}},
 {files:["src/js/*.js","src/preload.js"],languageOptions:{ecmaVersion:2022,sourceType:"script",globals:{...globals.browser}},
  rules:{"no-undef":"off","no-unused-vars":"off","no-redeclare":"off","no-empty":["error",{allowEmptyCatch:true}],"no-useless-escape":"off","no-prototype-builtins":"off","no-cond-assign":["error","except-parens"],"no-control-regex":"off","no-inner-declarations":"off","no-fallthrough":"warn","no-case-declarations":"off","no-misleading-character-class":"off","no-self-assign":"off"}},
 {files:["src/sw.js"],languageOptions:{ecmaVersion:2022,sourceType:"script",globals:{...globals.serviceworker}},rules:{"no-undef":"off","no-unused-vars":"off","no-empty":["error",{allowEmptyCatch:true}]}}
];
