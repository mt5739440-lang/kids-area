"use strict";
/* ============ PIN hashing (salted, iterated SHA-256) ============ */
const sha256=(()=>{
 const K=[],H0=[];let n=2;
 while(K.length<64){let p=true;for(let d=2;d*d<=n;d++)if(n%d===0){p=false;break}if(p){if(H0.length<8)H0.push((Math.pow(n,.5)%1)*4294967296|0);K.push((Math.pow(n,1/3)%1)*4294967296|0)}n++}
 const rr=(x,c)=>(x>>>c)|(x<<(32-c));
 return function(s){
  const u=unescape(encodeURIComponent(s)),b=[];for(let i=0;i<u.length;i++)b.push(u.charCodeAt(i));
  const bl=b.length*8;b.push(0x80);while(b.length%64!==56)b.push(0);
  for(let i=7;i>=0;i--)b.push(i>=4?0:(bl>>>(i*8))&255);
  const h=H0.slice(),w=new Array(64);
  for(let o=0;o<b.length;o+=64){
   for(let i=0;i<16;i++)w[i]=(b[o+i*4]<<24)|(b[o+i*4+1]<<16)|(b[o+i*4+2]<<8)|b[o+i*4+3];
   for(let i=16;i<64;i++){const s0=rr(w[i-15],7)^rr(w[i-15],18)^(w[i-15]>>>3),s1=rr(w[i-2],17)^rr(w[i-2],19)^(w[i-2]>>>10);w[i]=(w[i-16]+s0+w[i-7]+s1)|0}
   let [a,bb,c,d,e,f,g,hh]=h;
   for(let i=0;i<64;i++){const S1=rr(e,6)^rr(e,11)^rr(e,25),ch=(e&f)^(~e&g),t1=(hh+S1+ch+K[i]+w[i])|0,S0=rr(a,2)^rr(a,13)^rr(a,22),mj=(a&bb)^(a&c)^(bb&c),t2=(S0+mj)|0;hh=g;g=f;f=e;e=(d+t1)|0;d=c;c=bb;bb=a;a=(t1+t2)|0}
   h[0]=(h[0]+a)|0;h[1]=(h[1]+bb)|0;h[2]=(h[2]+c)|0;h[3]=(h[3]+d)|0;h[4]=(h[4]+e)|0;h[5]=(h[5]+f)|0;h[6]=(h[6]+g)|0;h[7]=(h[7]+hh)|0;
  }
  return h.map(x=>("00000000"+(x>>>0).toString(16)).slice(-8)).join("");
 };
})();
function pinDigest(pin,salt){let x=sha256("kids|"+salt+"|"+pin);for(let i=0;i<1500;i++)x=sha256(x+salt);return x}
function pinSet(u,pin){u.pinSalt=uid()+uid();u.pinHash=pinDigest(pin,u.pinSalt);delete u.pin}
function pinOk(u,pin){if(!u)return false;if(u.pinHash)return pinDigest(pin,u.pinSalt)===u.pinHash;return u.pin!==undefined&&u.pin===pin}
function pinMigrate(){const us=DB&&DB.shared&&DB.shared.users;if(!us)return false;let ch=false;us.forEach(u=>{if(u.pin!==undefined){pinSet(u,String(u.pin));ch=true}});return ch}
pinMigrate();
{const _sv2=save;save=function(){pinMigrate();_sv2.apply(this,arguments)}}

/* ============ Server number blocks (no duplicate numbers across devices) ============ */
const BLK_SIZE={receipt:10,invoice:10,shift:3,booking:3,fault:3},BLK_KEY="ls_blocks";
let BLK=(()=>{try{return JSON.parse(localStorage.getItem(BLK_KEY)||"{}")}catch(e){return {}}})();
function blkSave(){try{localStorage.setItem(BLK_KEY,JSON.stringify(BLK))}catch(e){}}
function blkCur(key){const b=(BLK[CUR]||{})[key];return b&&b.next<=b.end?b:null}
function peekNo(key){const b=SY.on?blkCur(key):null;return b?b.next:(S.seq[key]||0)+1}
function nextNo(key){
 const b=SY.on?blkCur(key):null;let n;
 if(b){n=b.next++;blkSave();if(!(S.seq[key]>=n))S.seq[key]=n}else n=S.seq[key]=(S.seq[key]||0)+1;
 if(SY.on&&(!blkCur(key)||b&&b.end-b.next<2))setTimeout(syBlocks,50);
 return n;
}
async function syBlocks(){
 if(!SY.on||!SY.tok||!navigator.onLine)return;
 for(const key of Object.keys(BLK_SIZE)){
  const br=CUR,b=(BLK[br]||{})[key];
  if(b&&b.end-b.next>=3)continue;
  try{
   const r=await syReq("POST","/rest/v1/rpc/reserve_block",{p_branch:br,p_key:key,p_size:BLK_SIZE[key],p_min:Math.max(S.seq[key]||0,b?b.end:0)});
   const first=r.ok&&typeof r.json==="number"?r.json:(r.ok&&r.json!=null?parseInt(r.json,10):NaN);
   if(isFinite(first)){BLK[br]=BLK[br]||{};BLK[br][key]={next:first,end:first+BLK_SIZE[key]-1};blkSave()}
   else if(r.status===404||(r.json&&r.json.code==="PGRST202"))return;
  }catch(e){return}
 }
}

render();
if(window.__recovered)setTimeout(()=>toast(t(window.__recovered==="backup"?"recBackup":"recFresh")),400);
