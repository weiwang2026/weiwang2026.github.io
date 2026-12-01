const MEMBERS=new Set(["chang-meng-yang","chang-jing-jie","xu-mei-qin","zhang-kai-xue","zhong-yue","dai-wang-heng","huang-ying","jiang-qi-xuan","li-hong-yuan","ma-li-jie","ren-jun-xin","sun-yao-zong","wang-ying-ao","wu-hao-yun","cui-li-wei","yi-hai-yi","jia-shi-qi","zhou-wen-jun","zhang-jia-hao","ding-gu-yu"]);
const FIELDS=["biography","research","education","work_experience","publications","email","academic_links"];
const ORIGINS=new Set(["https://wanglab.eitech.edu.cn","https://weiwang2026.github.io"]);
const REPO="weiwang2026/weiwang2026.github.io";
const enc=new TextEncoder();
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
const equal=(a,b)=>{if(typeof a!=="string"||typeof b!=="string"||a.length!==64||b.length!==64)return false;let d=0;for(let i=0;i<64;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;};
async function authenticate(credential,id,config){
 const match=/^([A-Za-z0-9_-]{43})\.([A-Za-z0-9_-]{6,128})$/.exec(credential);
 if(!match)return false;
 const [,entry,password]=match;
 const entryDigest=hex(new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(entry))));
 if(!equal(entryDigest,config.entry_hash))return false;
 const expected=config.members?.[id];
 if(typeof expected!=="string")return false;
 const key=await crypto.subtle.importKey("raw",enc.encode(entry),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const digest=hex(new Uint8Array(await crypto.subtle.sign("HMAC",key,enc.encode(id+"\n"+password))));
 return equal(digest,expected);
}
function encode64(s){const b=enc.encode(s);let raw="";for(let i=0;i<b.length;i+=8192)raw+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(raw);}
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
 let stage="configuration";
 try{
  if(!env.GITHUB_TOKEN||!env.MEMBER_KEY_HASHES)return reply({error:"Editor not configured"},503);
  let config;
  try { config=JSON.parse(env.MEMBER_KEY_HASHES.trim().replace(/^\uFEFF/,"")); } catch { return reply({error:"MEMBER_KEY_HASHES is not valid JSON (E101)"},503); }
  if(!config||typeof config!=="object"||!(/^[0-9a-f]{64}$/.test(config.entry_hash||""))||!config.members||typeof config.members!=="object"||Array.isArray(config.members))return reply({error:"MEMBER_KEY_HASHES has the wrong structure (E102)"},503);
  stage="request";
  const reader=request.body?.getReader();if(!reader)return reply({error:"Missing body"},400);
  let length=0;const parts=[];for(;;){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>160000){await reader.cancel();return reply({error:"Request too large"},413);}parts.push(value);}
  const bytes=new Uint8Array(length);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length;}
  let input;try{input=JSON.parse(new TextDecoder().decode(bytes));}catch{return reply({error:"Invalid JSON"},400);}
  if(!input||typeof input!=="object"||!MEMBERS.has(input.id))return reply({error:"Invalid member"},400);
  const key=(request.headers.get("Authorization")||"").replace(/^Bearer /,"");
  stage="authentication";
  if(!await authenticate(key,input.id,config))return reply({error:"Invalid name, password or shared access address"},403);
  const path="data/member_updates/"+input.id+".json";
  stage="github-read";
  const current=await github(path+"?ref=main",env);
  let version=null,fields={};
  if(current.ok){stage="profile-decode";const data=await current.json();version=data.sha;fields=JSON.parse(decode64(data.content));}
  else if(current.status===401||current.status===403)return reply({error:"GitHub access denied; check GITHUB_TOKEN (E201)"},502);
  else if(current.status!==404)return reply({error:"GitHub profile read failed (E202)"},502);
  stage="profile-validation";
  if(input.action==="read")return reply({version,fields});
  if(input.action!=="save")return reply({error:"Invalid action"},400);
  if(input.version!==version)return reply({error:"Profile changed. Sign in again and try again."},409);
  if(!input.fields||typeof input.fields!=="object"||Object.keys(input.fields).length!==FIELDS.length)return reply({error:"Invalid fields"},400);
  const clean={};
  for(const field of FIELDS){const value=input.fields[field];if(typeof value!=="string"||value.length>(field==="email"?254:5000))return reply({error:"Invalid field: "+field},400);clean[field]=value.trim();}
  if(clean.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email))return reply({error:"Invalid email"},400);
  const payload={message:"Update member profile: "+input.id,branch:"main",content:encode64(JSON.stringify(clean,null,2)+"\n")};
  if(version)payload.sha=version;
  stage="github-write";
  const saved=await github(path,env,"PUT",payload);
  if(!saved.ok)return reply({error:saved.status===409||saved.status===422?"Profile changed. Sign in again.":"Unable to save profile"},saved.status===409||saved.status===422?409:502);
  const result=await saved.json();return reply({version:result.content.sha});
 }catch{const codes={"configuration":"E100","request":"E110","authentication":"E120","github-read":"E210","profile-decode":"E220","profile-validation":"E230","github-write":"E240"};return reply({error:"Profile request failed ("+(codes[stage]||"E999")+")"},500);}
}};
