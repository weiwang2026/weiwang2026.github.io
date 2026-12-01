const MEMBERS=new Set(["chang-meng-yang","chang-jing-jie","xu-mei-qin","zhang-kai-xue","zhong-yue","dai-wang-heng","huang-ying","jiang-qi-xuan","li-hong-yuan","ma-li-jie","ren-jun-xin","sun-yao-zong","wang-ying-ao","wu-hao-yun","cui-li-wei","yi-hai-yi","jia-shi-qi","zhou-wen-jun","zhang-jia-hao","ding-gu-yu"]);
const FIELDS=["biography","research","education","work_experience","publications","email","academic_links"];
const ORIGINS=new Set(["https://wanglab.eitech.edu.cn","https://weiwang2026.github.io"]);
const REPO="weiwang2026/weiwang2026.github.io";
const enc=new TextEncoder();
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
async function authenticate(key,id,env){
 if(!/^[A-Za-z0-9_-]{43}$/.test(key))return false;
 const digest=hex(new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(key))));
 const hashes=JSON.parse(env.MEMBER_KEY_HASHES||"{}");
 const expected=hashes[id];if(typeof expected!=="string"||expected.length!==64)return false;
 let mismatch=0;for(let i=0;i<64;i++)mismatch|=digest.charCodeAt(i)^expected.charCodeAt(i);return mismatch===0;
}
function encode64(s){return btoa(String.fromCharCode(...enc.encode(s)));}
function decode64(s){return new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,"")),c=>c.charCodeAt(0)));}
async function github(path,env,method="GET",body){
 return fetch("https://api.github.com/repos/"+REPO+"/contents/"+path,{method,headers:{"Authorization":"Bearer "+env.GITHUB_TOKEN,"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","User-Agent":"WangLab-Profile-Editor","Content-Type":"application/json"},body:body?JSON.stringify(body):undefined});
}
export default {async fetch(request,env){
 const origin=request.headers.get("Origin")||"";
 const headers={"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","Referrer-Policy":"no-referrer","Vary":"Origin"};
 if(ORIGINS.has(origin))Object.assign(headers,{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Authorization, Content-Type","Access-Control-Max-Age":"600"});
 const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
 if(!ORIGINS.has(origin))return reply({error:"Origin not allowed"},403);
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(request.method!=="POST")return reply({error:"Method not allowed"},405);
 try{
  if(!env.GITHUB_TOKEN||!env.MEMBER_KEY_HASHES)return reply({error:"Editor not configured"},503);
  const reader=request.body?.getReader();if(!reader)return reply({error:"Missing body"},400);
  let length=0;const parts=[];for(;;){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>160000){await reader.cancel();return reply({error:"Request too large"},413);}parts.push(value);}
  const bytes=new Uint8Array(length);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length;}
  let input;try{input=JSON.parse(new TextDecoder().decode(bytes));}catch{return reply({error:"Invalid JSON"},400);}
  if(!input||typeof input!=="object"||!MEMBERS.has(input.id))return reply({error:"Invalid member"},400);
  const key=(request.headers.get("Authorization")||"").replace(/^Bearer /,"");
  if(!await authenticate(key,input.id,env))return reply({error:"Invalid or revoked editing link"},403);
  const path="data/member_updates/"+input.id+".json";
  const current=await github(path+"?ref=main",env);
  let version=null,fields={};
  if(current.ok){const data=await current.json();version=data.sha;fields=JSON.parse(decode64(data.content));}
  else if(current.status!==404)return reply({error:"Unable to read profile"},502);
  if(input.action==="read")return reply({version,fields});
  if(input.action!=="save")return reply({error:"Invalid action"},400);
  if(input.version!==version)return reply({error:"Profile changed. Reopen your private link and try again."},409);
  if(!input.fields||typeof input.fields!=="object"||Object.keys(input.fields).length!==FIELDS.length)return reply({error:"Invalid fields"},400);
  const clean={};
  for(const field of FIELDS){const value=input.fields[field];if(typeof value!=="string"||value.length>(field==="email"?254:5000))return reply({error:"Invalid field: "+field},400);clean[field]=value.trim();}
  if(clean.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email))return reply({error:"Invalid email"},400);
  const payload={message:"Update member profile: "+input.id,branch:"main",content:encode64(JSON.stringify(clean,null,2)+"\n")};
  if(version)payload.sha=version;
  const saved=await github(path,env,"PUT",payload);
  if(!saved.ok)return reply({error:saved.status===409||saved.status===422?"Profile changed. Reopen your private link.":"Unable to save profile"},saved.status===409||saved.status===422?409:502);
  const result=await saved.json();return reply({version:result.content.sha});
 }catch{return reply({error:"Unable to process profile request"},500);}
}};
