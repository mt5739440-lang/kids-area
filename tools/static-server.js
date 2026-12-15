// خادم ملفات بسيط لاختبارات المتصفح: node tools/static-server.js [port]
const http=require("http"),fs=require("fs"),path=require("path"),root=path.resolve(__dirname,"..","src");
const T={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css",".json":"application/json",".webmanifest":"application/manifest+json",".png":"image/png",".svg":"image/svg+xml"};
http.createServer((q,r)=>{
 let u;try{u=decodeURIComponent(q.url.split("?")[0])}catch(e){r.writeHead(400);r.end("bad request");return}   // ترميز % غير صالح
 if(u.endsWith("/"))u+="index.html";
 const f=path.join(root,u);
 // داخل المجلد فقط: نقارن بـ root+sep حتى لا يمرّ مجلد شقيق يبدأ بنفس الاسم (مثل src-other)
 if((f!==root&&!f.startsWith(root+path.sep))||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end("nf");return}
 r.writeHead(200,{"Content-Type":T[path.extname(f)]||"application/octet-stream","Cache-Control":"no-store"});fs.createReadStream(f).pipe(r)}).listen(+process.argv[2]||4173,"127.0.0.1");
