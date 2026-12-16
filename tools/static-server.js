// خادم ملفات بسيط لاختبارات المتصفح: node tools/static-server.js [port]  (127.0.0.1 فقط)
const http=require("http"),fs=require("fs"),path=require("path"),root=path.resolve(__dirname,"..","src");
const T={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css",".json":"application/json",".webmanifest":"application/manifest+json",".png":"image/png",".svg":"image/svg+xml"};
function send(r,code,msg){r.writeHead(code);r.end(msg)}
http.createServer((q,r)=>{
 let u;try{u=decodeURIComponent(q.url.split("?")[0])}catch(e){return send(r,400,"bad request")}   // ترميز % غير صالح
 if(u.indexOf("\0")>=0)return send(r,400,"bad request");
 if(u.endsWith("/"))u+="index.html";
 // نطبّع المسار أولًا (يزيل ../ ويقيّده بالجذر) ثم نحلّه تحت root، ثم نتأكد أنه داخل root فقط
 const rel=path.posix.normalize("/"+u).replace(/^\/+/,"");
 const f=path.resolve(root,rel);
 if(!f.startsWith(root+path.sep))return send(r,404,"nf");   // مجلد شقيق يبدأ بنفس الاسم (src-other) يُرفض أيضًا
 fs.stat(f,(e,st)=>{
  if(e||!st.isFile())return send(r,404,"nf");
  r.writeHead(200,{"Content-Type":T[path.extname(f)]||"application/octet-stream","Cache-Control":"no-store"});fs.createReadStream(f).pipe(r)});
}).listen(+process.argv[2]||4173,"127.0.0.1");
