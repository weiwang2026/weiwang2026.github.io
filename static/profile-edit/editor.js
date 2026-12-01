"use strict";
(async()=>{
 const status=document.getElementById("status"),login=document.getElementById("login"),form=document.getElementById("editor");
 const entry=new URLSearchParams(location.hash.slice(1)).get("access")||"";
 if(location.hash)history.replaceState(null,"",location.pathname);
 if(!/^[A-Za-z0-9_-]{43}$/.test(entry)){status.textContent="Please open the shared private editing address provided by the lab administrator.";return;}
 let endpoint;
 try{
  const config=await fetch("./config.json",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error("Editor configuration unavailable");return r.json();});
  if(!config.endpoint)throw Error("Online editing is not connected yet.");
  endpoint=new URL(config.endpoint);if(endpoint.protocol!=="https:")throw Error("Invalid editor configuration");
 }catch(e){status.textContent=e.message;return;}
 let session=null,version=null;
 const call=async(id,password,body)=>{
  const response=await fetch(endpoint.href,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+entry+"."+password},body:JSON.stringify({id,...body}),cache:"no-store",referrerPolicy:"no-referrer",credentials:"omit",redirect:"error"});
  const data=await response.json();if(!response.ok)throw Error(data.error||"Request failed");return data;
 };
 login.hidden=false;status.textContent="Select your name and enter your password.";
 login.addEventListener("submit",async e=>{
  e.preventDefault();const button=login.querySelector("button");button.disabled=true;
  const id=login.elements.member.value,password=login.elements.password.value;
  status.textContent="Signing in…";
  try{
   if(!/^[a-z0-9-]{1,80}$/.test(id)||!/^[A-Za-z0-9_-]{6,128}$/.test(password))throw Error("Invalid name or password");
   const data=await call(id,password,{action:"read"});
   const url="/members/"+encodeURIComponent(id)+"/";
   const page=await fetch(url,{cache:"no-store"}).then(r=>{if(!r.ok)throw Error("Profile unavailable");return r.text();});
   const node=new DOMParser().parseFromString(page,"text/html").getElementById("wwl-profile-data");if(!node)throw Error("Profile unavailable");
   const fields={...JSON.parse(node.dataset.profile),...data.fields};
   form.reset();for(const [k,v] of Object.entries(fields)){const field=form.elements.namedItem(k);if(field)field.value=v||"";}
   session={id,password};version=data.version;
   document.getElementById("member-name").textContent=node.dataset.name;document.getElementById("view").href=url;
   login.reset();login.hidden=true;form.hidden=false;status.textContent="Signed in. Saved information will be public.";
  }catch(e){status.textContent=e.message||"Unable to sign in";login.elements.password.value="";}finally{button.disabled=false;}
 });
 form.addEventListener("submit",async e=>{
  e.preventDefault();if(!session)return;const b=form.querySelector("button[type=submit]"),out=document.getElementById("logout");b.disabled=true;out.disabled=true;status.textContent="Saving…";
  try{const result=await call(session.id,session.password,{action:"save",fields:Object.fromEntries(new FormData(form)),version});version=result.version;status.textContent="Saved to GitHub. Your public profile will update after deployment.";}
  catch(e){status.textContent=e.message;}finally{b.disabled=false;out.disabled=false;}
 });
 document.getElementById("logout").addEventListener("click",()=>{session=null;version=null;form.reset();form.hidden=true;login.reset();login.hidden=false;status.textContent="Signed out. Select your name to sign in again.";});
})();