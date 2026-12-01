"use strict";
(async()=>{
 const status=document.getElementById("status"),form=document.getElementById("editor");
 const fragment=new URLSearchParams(location.hash.slice(1));
 const id=fragment.get("id")||new URLSearchParams(location.search).get("id")||"",key=fragment.get("key")||"";
 if(location.hash)history.replaceState(null,"",location.pathname+"?id="+encodeURIComponent(id));
 if(!/^[a-z0-9-]{1,80}$/.test(id)||!/^[A-Za-z0-9_-]{43}$/.test(key)){status.textContent="Open the private editing link provided by the lab administrator.";return;}
 try{
  const config=await fetch("./config.json",{cache:"no-store"}).then(r=>r.json());
  if(!config.endpoint){status.textContent="Online editing is not connected yet. Please contact the lab administrator.";return;}
  const endpoint=new URL(config.endpoint);if(endpoint.protocol!=="https:")throw Error("Invalid configuration");
  const call=async(body)=>{const response=await fetch(endpoint.href,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+key},body:JSON.stringify({id,...body}),cache:"no-store",referrerPolicy:"no-referrer",credentials:"omit",redirect:"error"});const data=await response.json();if(!response.ok)throw Error(data.error||"Request failed");return data;};
  const url="/members/"+encodeURIComponent(id)+"/";
  const data=await call({action:"read"});
  const page=await fetch(url,{cache:"no-store"}).then(r=>{if(!r.ok)throw Error("Profile unavailable");return r.text();});
  const node=new DOMParser().parseFromString(page,"text/html").getElementById("wwl-profile-data");if(!node)throw Error("Profile unavailable");
  const fields={...JSON.parse(node.dataset.profile),...data.fields};let version=data.version;
  document.getElementById("member-name").textContent=node.dataset.name;document.getElementById("view").href=url;
  for(const [k,v] of Object.entries(fields)){const e=form.elements.namedItem(k);if(e)e.value=v||"";}
  form.hidden=false;status.textContent="Private link verified. Edit your profile below.";
  form.addEventListener("submit",async e=>{e.preventDefault();const b=form.querySelector("button");b.disabled=true;status.textContent="Saving…";try{const result=await call({action:"save",fields:Object.fromEntries(new FormData(form)),version});version=result.version;status.textContent="Saved to GitHub. Your public profile will update after deployment.";}catch(e){status.textContent=e.message;}finally{b.disabled=false;}});
 }catch(e){status.textContent=e.message||"Unable to connect to editor.";}
})();