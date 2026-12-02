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
  function showLogin(msg){
    if(document.getElementById("login"))return;
    const st=document.createElement("style");st.textContent=css;document.head.appendChild(st);
    const d=document.createElement("div");d.id="login";
    d.innerHTML=`<form class="box"><h1>Renewable Energy Division</h1><p>Market Operations Service · ERC<br>Sign in with your invited email. We'll email you a sign-in link.</p>
      <input type="email" required placeholder="you@erc.ph" autocomplete="email"><button>Email me a sign-in link</button><div class="msg">${msg||""}</div></form>`;
    document.body.appendChild(d);
    const f=d.querySelector("form"),inp=f.querySelector("input"),btn=f.querySelector("button"),m=f.querySelector(".msg");
    f.onsubmit=async e=>{e.preventDefault();if(!sb){m.innerHTML='<span class="err">Site not configured yet (config.js).</span>';return}
      btn.disabled=true;m.textContent="Sending…";
      const {error}=await sb.auth.signInWithOtp({email:inp.value.trim(),options:{shouldCreateUser:false,emailRedirectTo:location.origin+location.pathname}});
      btn.disabled=false;
      m.innerHTML=error?`<span class="err">${/not allowed|signup/i.test(error.message+" "+(error.code||""))?"Not signed up yet. If you were invited, open the invitation email (subject \"You have been invited\") and click its link first; after that, this button works. Otherwise ask the site admin to invite you.":/rate limit/i.test(error.message)?"Too many sign-in emails were sent just now. Wait a few minutes and try again.":error.message}</span>`:"Check your inbox for the sign-in link (it may take a minute; check spam too).";};
  }
  function hideLogin(){const d=document.getElementById("login");if(d)d.remove()}

  if(!sb){document.addEventListener("DOMContentLoaded",()=>showLogin('<span class="err">Site not configured yet.</span>'))}
  else{
    sb.auth.onAuthStateChange((ev,s)=>{session=s;if(s){hideLogin();resolveAuth(s)}else if(ev==="SIGNED_OUT"){location.reload()}});
    sb.auth.getSession().then(({data})=>{session=data.session;if(session){resolveAuth(session)}else{const go=()=>showLogin();document.readyState==="loading"?document.addEventListener("DOMContentLoaded",go):go()}});
  }
  window.redSignOut=()=>sb&&sb.auth.signOut();
  window.redUser=()=>session&&session.user;

  /* ---------- storage helpers ---------- */
  const pathFor=n=>String(n).startsWith("/_blob/")?"files/"+String(n).slice(7):"data/"+n;
  window.dataFetch=async function(name){
    await window.authReady;
    const {data,error}=await sb.storage.from(BUCKET).download(pathFor(name));
    if(error||!data)return new Response(null,{status:404});
    return new Response(data,{status:200,headers:{"content-type":data.type||"application/octet-stream"}});
  };
  const signed={};
  async function signedUrl(path){const c=signed[path];if(c&&c.t>Date.now())return c.u;
    const {data,error}=await sb.storage.from(BUCKET).createSignedUrl(path,3600);if(error)throw error;signed[path]={u:data.signedUrl,t:Date.now()+50*60e3};return data.signedUrl}
  /* rewrite any src/href="/_blob/<id>" in the page to a short-lived signed link */
  function fix(el){for(const a of ["src","href"]){const v=el.getAttribute&&el.getAttribute(a);if(v&&v.startsWith("/_blob/")){el.setAttribute(a,"about:blank#loading");if(a==="href")el.dataset.blob=v;signedUrl(pathFor(v)).then(u=>el.setAttribute(a,u)).catch(()=>{})}}}
  new MutationObserver(ms=>{for(const m of ms){if(m.type==="attributes")fix(m.target);else m.addedNodes.forEach(n=>{if(n.nodeType!==1)return;fix(n);n.querySelectorAll&&n.querySelectorAll("[src^='/_blob/'],[href^='/_blob/']").forEach(fix)})}})
    .observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:["src","href"]});

  /* ---------- db: collections of JSON docs in table public.docs ---------- */
  const listeners={};let channel=null;
  async function fetchColl(coll){const out=[];let from=0;for(;;){const {data,error}=await sb.from("docs").select("id,data").eq("coll",coll).range(from,from+999);if(error)throw error;out.push(...data);if(data.length<1000)break;from+=1000}return out}
  function snap(rows){return{docs:rows.map(r=>({id:r.id,exists:true,data:()=>r.data})),metadata:{fromCache:false}}}
  async function refresh(coll){const ls=listeners[coll];if(!ls||!ls.size)return;try{const rows=await fetchColl(coll);ls.forEach(l=>l(rows))}catch(e){ls.forEach(l=>l.err&&l.err(e))}}
  function ensureChannel(){if(channel)return;channel=sb.channel("docs-changes").on("postgres_changes",{event:"*",schema:"public",table:"docs"},p=>{const c=(p.new&&p.new.coll)||(p.old&&p.old.coll);if(c)refresh(c);else Object.keys(listeners).forEach(refresh)}).subscribe()}
  function listen(coll,fn,err){ensureChannel();(listeners[coll]=listeners[coll]||new Set());const l=rows=>fn(rows);l.err=err;listeners[coll].add(l);fetchColl(coll).then(l).catch(e=>err&&err(e));return()=>listeners[coll].delete(l)}
  async function put(coll,id,data){const {error}=await sb.from("docs").upsert({coll,id,data,updated_at:new Date().toISOString(),updated_by:session.user.id});if(error)throw error;refresh(coll)}
  async function remove(coll,id){const {error}=await sb.from("docs").delete().eq("coll",coll).eq("id",id);if(error)throw error;refresh(coll)}
  function docRef(coll,id){return{id,
    set:d=>put(coll,id,d),delete:()=>remove(coll,id),
    get:async()=>{const {data}=await sb.from("docs").select("data").eq("coll",coll).eq("id",id).maybeSingle();return{id,exists:!!data,data:()=>data&&data.data}},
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
