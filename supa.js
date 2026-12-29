/* RED site platform layer: Supabase sign-in, shared data, file storage.
   Provides the same window.claude.use(...) interface the portal was written against. */
(function(){
  const CFG=window.RED_CONFIG||{};
  const ready=!!(CFG.url&&CFG.key&&window.supabase);
  const sb=ready?window.supabase.createClient(CFG.url,CFG.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:"implicit"}}):null;
  window.RED_SB=sb;
  const BUCKET="red";
  let session=null,resolveAuth;
  window.authReady=new Promise(r=>resolveAuth=r);

  /* ---------- login screen ---------- */
  const css=`#login{position:fixed;inset:0;z-index:9999;background:#f4f7f2;display:flex;align-items:center;justify-content:center;font:15px system-ui,-apple-system,"Segoe UI",sans-serif}
  #login .box{background:#fff;border:1px solid #dfe6dc;border-radius:16px;padding:30px 32px;width:min(400px,92vw);box-shadow:0 10px 30px rgba(20,60,30,.08)}
  #login h1{font-size:20px;margin:0 0 4px;color:#14532d}#login p{color:#5d6a62;margin:0 0 18px;font-size:14px}
  #login input{width:100%;box-sizing:border-box;border:1px solid #cfd8cc;border-radius:9px;padding:10px 12px;font:inherit;margin-bottom:10px}
  #login button{width:100%;border:0;border-radius:9px;padding:10px;background:#166534;color:#fff;font:inherit;font-weight:600;cursor:pointer}
  #login button:disabled{opacity:.6}#login .msg{margin-top:12px;font-size:13.5px;color:#5d6a62}#login .err{color:#b42318}`;
  function errText(error){const t=(error.message||"")+" "+(error.code||"");
    if(/invalid login|invalid_credentials/i.test(t))return "Wrong email or password. First time here, or forgot it? Use “Email me a sign-in link” below, then set your password.";
    if(/not allowed|signup/i.test(t))return "This email isn't invited yet. Ask a site admin to add you.";
    if(/rate limit|security purposes|over_email_send_rate/i.test(t))return "Too many sign-in emails were sent in the last hour (the free email service allows only a few). Sign in with your password instead, or try the link again later.";
    if(/expired|otp/i.test(t))return "That code is wrong or expired. Request a new link.";
    return error.message;}
  function showLogin(msg){
    if(document.getElementById("login"))return;
    const st=document.createElement("style");st.textContent=css+`#login a{color:#166534}#login .alt{margin-top:14px;font-size:13.5px;text-align:center}#login .sec{border:0;background:none;color:#166534;padding:6px;font-weight:500;cursor:pointer;width:auto}`;document.head.appendChild(st);
    const d=document.createElement("div");d.id="login";
    d.innerHTML=`<form class="box"><h1>Renewable Energy Division</h1><p>Market Operations Service · ERC<br><span class="hint">Sign in with your invited email and password.</span></p>
      <input type="email" name="email" required placeholder="you@erc.ph" autocomplete="username">
      <input type="password" name="pw" placeholder="Password" autocomplete="current-password">
      <input type="text" name="code" inputmode="numeric" autocomplete="one-time-code" placeholder="Code from the email (if it has one)" style="display:none;letter-spacing:4px;font-size:18px;text-align:center" maxlength="10">
      <button class="go">Sign in</button><div class="msg">${msg||""}</div>
      <div class="alt"><button type="button" class="sec mode">First time here or forgot your password? Email me a sign-in link</button></div></form>`;
    document.body.appendChild(d);
    const f=d.querySelector("form"),em=f.email,pw=f.pw,cd=f.code,btn=f.querySelector(".go"),m=f.querySelector(".msg"),mode=f.querySelector(".mode"),hint=f.querySelector(".hint");
    try{const last=localStorage.getItem("red_last_email");if(last)em.value=last}catch{}
    let stage="password";
    const set=st=>{stage=st;m.textContent="";
      pw.style.display=st==="password"?"":"none";pw.required=st==="password";
      cd.style.display=st==="code"?"":"none";em.disabled=st==="code";
      btn.textContent=st==="password"?"Sign in":st==="link"?"Email me a sign-in link":"Sign in with code";
      mode.textContent=st==="password"?"First time here or forgot your password? Email me a sign-in link":"Back to password sign-in";
      hint.textContent=st==="password"?"Sign in with your invited email and password.":st==="link"?"We'll email you a one-time sign-in link. After signing in you can set a password, so you won't need emails again.":"Open the email and click its Sign in link. If it shows a code instead, type it below."};
    mode.onclick=()=>set(stage==="password"?"link":"password");
    f.onsubmit=async e=>{e.preventDefault();if(!sb){m.innerHTML='<span class="err">Site not configured yet (config.js).</span>';return}
      const email=em.value.trim();try{localStorage.setItem("red_last_email",email)}catch{}
      btn.disabled=true;m.textContent=stage==="link"?"Sending…":"Signing in…";
      let error;
      if(stage==="password")({error}=await sb.auth.signInWithPassword({email,password:pw.value}));
      else if(stage==="link"){({error}=await sb.auth.signInWithOtp({email,options:{shouldCreateUser:false,emailRedirectTo:location.origin+location.pathname}}));if(!error){btn.disabled=false;set("code");m.textContent="Email sent to "+email+". It may take a minute; check spam too.";return}}
      else ({error}=await sb.auth.verifyOtp({email,token:cd.value.replace(/\s/g,""),type:"email"}));
      btn.disabled=false;
      if(error){m.innerHTML=`<span class="err">${esc(errText(error))}</span>`;return}
      try{localStorage.setItem("red_signed_in_at",String(Date.now()))}catch{}
    };
  }
  /* set or change password (signed-in users) */
  window.redSetPassword=function(first){
    if(document.getElementById("pwset"))return;
    const st=document.createElement("style");st.textContent=css.replace(/#login/g,"#pwset")+`#pwset .row{display:flex;gap:8px}#pwset .row button{flex:1}#pwset .later{background:#eef2ec;color:#14532d}`;document.head.appendChild(st);
    const d=document.createElement("div");d.id="pwset";
    d.innerHTML=`<form class="box"><h1>${first?"Set your password":"Change password"}</h1><p>${first?"Choose a password so next time you can sign in right away, without waiting for an email.":"Choose a new password."}</p>
      <input type="password" name="a" required minlength="8" placeholder="New password (at least 8 characters)" autocomplete="new-password">
      <input type="password" name="b" required minlength="8" placeholder="Type it again" autocomplete="new-password">
      <div class="row"><button type="button" class="later">${first?"Later":"Cancel"}</button><button class="ok">Save password</button></div><div class="msg"></div></form>`;
    document.body.appendChild(d);
    const f=d.querySelector("form"),m=f.querySelector(".msg");
    f.querySelector(".later").onclick=()=>{d.remove();try{if(first)sessionStorage.setItem("red_pw_later","1")}catch{}};
    f.onsubmit=async e=>{e.preventDefault();if(f.a.value!==f.b.value){m.innerHTML='<span class="err">The two passwords don\'t match.</span>';return}
      m.textContent="Saving…";const {error}=await sb.auth.updateUser({password:f.a.value,data:{has_password:true}});
      if(error){m.innerHTML=`<span class="err">${/should be different/i.test(error.message)?"That's your current password. Choose a new one.":esc(error.message)}</span>`;return}
      d.innerHTML='<div class="box"><h1>Password saved</h1><p>Next time, sign in with your email and this password.</p></div>';setTimeout(()=>d.remove(),1800)};
  };
  /* invitation link: ?invite=<token>&e=<email> -> set a password and create the account */
  function showInvite(email,token){
    if(document.getElementById("login"))return;
    const st=document.createElement("style");st.textContent=css;document.head.appendChild(st);
    const d=document.createElement("div");d.id="login";
    d.innerHTML=`<form class="box"><h1>Welcome to the RED site</h1><p>Renewable Energy Division · Market Operations Service · ERC<br>You were invited as <b></b>. Choose a password to finish setting up your account.</p>
      <input type="password" name="a" required minlength="8" placeholder="New password (at least 8 characters)" autocomplete="new-password">
      <input type="password" name="b" required minlength="8" placeholder="Type it again" autocomplete="new-password">
      <button class="go">Create my account</button><div class="msg"></div></form>`;
    d.querySelector("b").textContent=email;document.body.appendChild(d);
    const f=d.querySelector("form"),m=f.querySelector(".msg"),btn=f.querySelector(".go");
    f.onsubmit=async e=>{e.preventDefault();if(f.a.value!==f.b.value){m.innerHTML='<span class="err">The two passwords don\'t match.</span>';return}
      btn.disabled=true;m.textContent="Creating your account…";
      const {data,error}=await sb.auth.signUp({email,password:f.a.value,options:{data:{invite:token,has_password:true}}});
      btn.disabled=false;
      if(error){const t=error.message||"";m.innerHTML=`<span class="err">${/already|registered|exists/i.test(t)?"This email already has an account. Use the normal sign-in page.":/invitation|database error/i.test(t)?"This invitation link is not valid or was already used. Ask the site admin for a new one.":esc(t)}</span>`;return}
      try{localStorage.setItem("red_last_email",email);localStorage.setItem("red_signed_in_at",String(Date.now()))}catch{}
      history.replaceState(null,"",location.pathname+location.hash);
      if(!data.session){const r=await sb.auth.signInWithPassword({email,password:f.a.value});if(r.error){m.innerHTML=`<span class="err">Account created. Please sign in with your email and new password.</span>`;setTimeout(()=>location.reload(),2500)}}
    };
  }
  function hideLogin(){const d=document.getElementById("login");if(d)d.remove()}

  if(!sb){document.addEventListener("DOMContentLoaded",()=>showLogin('<span class="err">Site not configured yet.</span>'))}
  else{
    const ready=async s=>{try{const {data}=await sb.from("profiles").select("role,name,email").eq("id",s.user.id).maybeSingle();window.redIsAdmin=!!(data&&data.role==="admin");window.redProfile=data||null}catch{window.redIsAdmin=false}resolveAuth(s);try{if(!(s.user.user_metadata||{}).has_password&&!sessionStorage.getItem("red_pw_later"))setTimeout(()=>window.redSetPassword(true),800)}catch{}};
    sb.auth.onAuthStateChange((ev,s)=>{session=s;if(s){hideLogin();ready(s)}else if(ev==="SIGNED_OUT"){location.reload()}});
    sb.auth.getSession().then(async({data})=>{session=data.session;
      if(session){let t=0;try{t=+localStorage.getItem("red_signed_in_at")||0;if(!t){t=Date.now();localStorage.setItem("red_signed_in_at",String(t))}}catch{}if(Date.now()-t>30*864e5){try{localStorage.removeItem("red_signed_in_at")}catch{}await sb.auth.signOut();return}}
      const qp=new URLSearchParams(location.search),it=qp.get("invite"),ie=qp.get("e");
      if(session){ready(session)}else{const go=()=>(it&&ie)?showInvite(ie.trim().toLowerCase(),it.trim()):showLogin();document.readyState==="loading"?document.addEventListener("DOMContentLoaded",go):go()}});
  }
  window.redIsAdmin=false;
  window.redTeam={list:async()=>{const {data,error}=await sb.from("profiles").select("id,email,name,role").order("email");if(error)throw error;return data},setRole:async(id,role)=>{const {error}=await sb.from("profiles").update({role}).eq("id",id);if(error)throw error}};
  window.redSignOut=()=>{try{localStorage.removeItem("red_signed_in_at")}catch{}return sb&&sb.auth.signOut()};
  window.redUser=()=>session&&session.user;

  /* ---------- storage helpers ---------- */
  const pathFor=n=>String(n).startsWith("/_blob/")?"files/"+String(n).slice(7):"data/"+n;
  window.dataFetch=async function(name){
    await window.authReady;
    let {data,error}=await sb.storage.from(BUCKET).download(pathFor(name));
    if(error||!data){/* large files may be stored in parts: <path>.part1, .part2, … */
      const parts=[];for(let k=1;k<20;k++){const r=await sb.storage.from(BUCKET).download(pathFor(name)+".part"+k);if(r.error||!r.data)break;parts.push(r.data)}
      if(!parts.length)return new Response(null,{status:404});data=new Blob(parts,{type:/\.xlsx|^\/_blob\//.test(name)?"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":""})}
    return new Response(data,{status:200,headers:{"content-type":data.type||"application/octet-stream"}});
  };
  const signed={};
  async function signedUrl(path){const c=signed[path];if(c&&c.t>Date.now())return c.u;
    const {data,error}=await sb.storage.from(BUCKET).createSignedUrl(path,3600);if(error)throw error;signed[path]={u:data.signedUrl,t:Date.now()+50*60e3};return data.signedUrl}
  window.redSignedUrl=id=>signedUrl(pathFor("/_blob/"+id));
  /* rewrite any src/href="/_blob/<id>" in the page to a short-lived signed link */
  function fix(el){for(const a of ["src","href"]){const v=el.getAttribute&&el.getAttribute(a);if(v&&v.startsWith("/_blob/")){el.setAttribute(a,"about:blank#loading");if(a==="href")el.dataset.blob=v;signedUrl(pathFor(v)).then(u=>el.setAttribute(a,u)).catch(()=>{})}}}
  new MutationObserver(ms=>{for(const m of ms){if(m.type==="attributes")fix(m.target);else m.addedNodes.forEach(n=>{if(n.nodeType!==1)return;fix(n);n.querySelectorAll&&n.querySelectorAll("[src^='/_blob/'],[href^='/_blob/']").forEach(fix)})}})
    .observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:["src","href"]});

  /* ---------- db: collections of JSON docs in table public.docs ---------- */
  const listeners={};let channel=null;
  /* long lists load 1,000 at a time in id order, each batch starting after the last id received, so none is skipped or repeated */
  async function fetchColl(coll){const out=[];for(;;){let q=sb.from("docs").select("id,data").eq("coll",coll);if(out.length)q=q.gt("id",out[out.length-1].id);const {data,error}=await q.order("id").limit(1000);if(error)throw error;out.push(...data);if(data.length<1000)break}return out}
  function snap(rows){return{docs:rows.map(r=>({id:r.id,exists:true,data:()=>r.data})),metadata:{fromCache:false}}}
  /* one reload at a time per collection: saves that arrive meanwhile share the next reload */
  const busy={};
  async function refresh(coll){const ls=listeners[coll];if(!ls||!ls.size)return;if(busy[coll]){busy[coll]=2;return}
    do{busy[coll]=1;try{const rows=await fetchColl(coll);ls.forEach(l=>l(rows))}catch(e){ls.forEach(l=>l.err&&l.err(e))}}while(busy[coll]===2);busy[coll]=0}
  function ensureChannel(){if(channel)return;channel=sb.channel("docs-changes").on("postgres_changes",{event:"*",schema:"public",table:"docs"},p=>{const c=(p.new&&p.new.coll)||(p.old&&p.old.coll);if(c)refresh(c);else Object.keys(listeners).forEach(refresh)}).subscribe()}
  function listen(coll,fn,err){ensureChannel();(listeners[coll]=listeners[coll]||new Set());const l=rows=>{l.ok=true;fn(rows)};l.err=err;listeners[coll].add(l);fetchColl(coll).then(l).catch(e=>err&&err(e));return()=>listeners[coll].delete(l)}
  /* a list that never loaded makes existing records look new, so nothing is saved over them until it has */
  function checkLoaded(coll){const ls=listeners[coll];if(!ls||[...ls].every(l=>l.ok))return;refresh(coll);throw new Error("Not saved: the existing records haven't loaded yet, and saving now could overwrite them. Wait a few seconds, or reload the page, then open the record again.")}
  async function put(coll,id,data){const {error}=await sb.from("docs").upsert({coll,id,data,updated_at:new Date().toISOString(),updated_by:session.user.id});if(error)throw error;refresh(coll)}
  async function readDoc(coll,id){const {data,error}=await sb.from("docs").select("data").eq("coll",coll).eq("id",id).maybeSingle();if(error)throw new Error("Couldn't read the saved record. Check your connection and try again. ("+(error.message||error)+")");return data}
  /* the database skips deletes it doesn't allow without an error, so check what was really removed */
  async function remove(coll,id){const {data,error}=await sb.from("docs").delete().eq("coll",coll).eq("id",id).select("id");if(error)throw error;if(data&&data.length){refresh(coll);return}
    const still=await readDoc(coll,id);if(!still)refresh(coll);const e=new Error(still?"Nothing was deleted. Only an admin can delete records.":"Nothing was deleted: this record isn't in the shared database. It may already be deleted, or be part of the site's built-in list.");e.code=still?"not_allowed":"already_gone";throw e}
  function docRef(coll,id){return{id,
    set:async d=>{checkLoaded(coll);return put(coll,id,d)},delete:()=>remove(coll,id),
    get:async()=>{const data=await readDoc(coll,id);return{id,exists:!!data,data:()=>data&&data.data}},
    onSnapshot:(fn,err)=>listen(coll,rows=>{const r=rows.find(x=>x.id===id);fn({id,exists:!!r,data:()=>r&&r.data})},err)}}
  const db={
    collection:coll=>({doc:id=>docRef(coll,id),
      add:async d=>{const id=(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2));await put(coll,id,d);return{id}},
      get:async()=>snap(await fetchColl(coll)),
      onSnapshot:(fn,err)=>listen(coll,rows=>fn(snap(rows)),err)}),
    doc:path=>{const [c,...rest]=String(path).split("/");return docRef(c,rest.join("/"))}
  };

  const user={id:async()=>session.user.id,can:async()=>true,
    profiles:async ids=>{const {data}=await sb.from("profiles").select("id,name,email").in("id",ids);const o={};(data||[]).forEach(p=>o[p.id]={name:p.name||p.email});return o}};
  const assets={upload:async(blob,opts={})=>{const id=Array.from(crypto.getRandomValues(new Uint8Array(16))).map(b=>b.toString(16).padStart(2,"0")).join("");
    const {error}=await sb.storage.from(BUCKET).upload("files/"+id,blob,{contentType:opts.type||blob.type||"application/octet-stream",upsert:false});if(error)throw error;return{id,sizeBytes:blob.size}}};
  const downloads={save:async({filename,data})=>{const u=URL.createObjectURL(data);const a=document.createElement("a");a.href=u;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),10000)}};

  window.claude={use:async name=>{await window.authReady;
    if(name==="db")return db;if(name==="user")return user;if(name==="assets")return assets;if(name==="downloads")return downloads;
    throw Object.assign(new Error(name+" is not available on the RED site"),{code:"unavailable"})}};

  /* ---------- one-time import from the Claude portal export ---------- */
  window.redImport=async function(file,log){
    const b=JSON.parse(await file.text());if(b.kind!=="red-portal-export")throw new Error("This isn't a RED portal export file.");
    const rows=[];for(const [coll,list] of Object.entries(b.docs||{}))for(const d of list)rows.push({coll,id:d.id,data:d.data,updated_by:session.user.id});
    for(let i=0;i<rows.length;i+=200){log(`Saving records ${Math.min(i+200,rows.length)}/${rows.length}…`);const {error}=await sb.from("docs").upsert(rows.slice(i,i+200));if(error)throw error}
    const files=Object.entries(b.files||{});let k=0;
    for(const [name,text] of files){k++;log(`Uploading data sets ${k}/${files.length}…`);const {error}=await sb.storage.from(BUCKET).upload("data/"+name,new Blob([text],{type:name.endsWith(".html")?"text/html":"application/json"}),{upsert:true});if(error)throw error}
    const blobs=Object.entries(b.blobs||{});k=0;
    for(const [id,o] of blobs){k++;log(`Uploading files ${k}/${blobs.length}…`);const bin=Uint8Array.from(atob(o.b64),c=>c.charCodeAt(0));const {error}=await sb.storage.from(BUCKET).upload("files/"+id,new Blob([bin],{type:o.type}),{upsert:true,contentType:o.type});if(error)throw error}
    log(`Done: ${rows.length} records, ${files.length} data sets, ${blobs.length} files imported. Reloading…`);setTimeout(()=>location.reload(),1500);
  };
})();
