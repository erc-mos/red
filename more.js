/* RED portal: document library and change history. Loaded last; uses the main script's globals. */
(function(){
"use strict";
const st=document.createElement("style");st.textContent=`
.lib{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:10px}
.doc{border:1px solid var(--line);border-radius:var(--r);background:var(--panel);padding:12px 14px;display:flex;flex-direction:column;gap:6px;min-width:0}
.doc b{font-size:14.5px}.doc .m{display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:12px;color:var(--muted)}.doc .a{display:flex;gap:6px;flex-wrap:wrap;margin-top:auto;padding-top:4px}
.hist td{vertical-align:top}.hist tr{cursor:pointer}.diff{width:100%;border-collapse:collapse}.diff td,.diff th{border:1px solid var(--line);padding:5px 8px;font-size:12.5px;vertical-align:top;word-break:break-word}.diff .o{background:var(--redbg)}.diff .n{background:var(--leaf)}`;
document.head.appendChild(st);
S.library=S.library||[];S.history=S.history||[];
const section=(id,html)=>{const s=document.createElement("section");s.className="view";s.id="v-"+id;s.innerHTML=html;const foot=document.querySelector("main footer.pg");foot?foot.parentNode.insertBefore(s,foot):document.querySelector("main").appendChild(s);VIEWS.push(id);return s};
const selCss='style="border:1px solid var(--line);border-radius:8px;padding:5px 8px"';

/* ================= document library ================= */
const PROGS=["Net-Metering & DER","FIT-All","GEA-All","GEAR","RPS","Rule-making","Public consultation","Reportorial","Admin","General"];
const CATS=["Memo","Template","Reference","Presentation","Letter","Report","Form","Other"];
const progOfRule=r=>{const p=String(r.program||r.area||"");if(/net|\bnm\b|der/i.test(p))return"Net-Metering & DER";if(/gear/i.test(p))return"GEAR";if(/gea/i.test(p))return"GEA-All";if(/fit/i.test(p))return"FIT-All";if(/rps|rem\b/i.test(p))return"RPS";return"General"};
section("library",`<div class="vh"><div><h2>Document library</h2><p class="lede">Memos, templates and reference materials by program. Add a link to the file in OneDrive or SharePoint, or attach a small file. RED's promulgated resolutions appear here automatically as references.</p></div><button class="btn pri w" id="lib-add">+ Add document</button></div>
 <div class="toolbar"><input id="lib-q" placeholder="Search title, description, tags…" ${selCss.replace('"border','"min-width:240px;border')}><select id="lib-prog" ${selCss}></select><select id="lib-cat" ${selCss}></select><label class="small" style="display:flex;gap:5px;align-items:center"><input type="checkbox" id="lib-rules" checked> Include resolutions</label><span class="small muted" id="lib-sum"></span></div>
 <div id="lib-body"></div>`);
let libQ="",libProg="",libCat="",libRules=true;
function libItems(){const own=S.library.map(d=>({...d,own:true}));
  const rules=libRules?S.rules.filter(r=>r.kind==="promulgated"&&(r.scope||"RED")==="RED").map(r=>({id:"rule:"+r.id,title:(r.number?r.number+" — ":"")+r.title,program:progOfRule(r),category:"Reference",date:r.date||(r.year?String(r.year):""),desc:r.summary||"",link:ercLink(r),tags:"resolution",own:false})):[];
  return[...own,...rules]}
function libForm(d){let file=d&&d.file||null;
  openForm({title:d?"Edit document":"Add document",values:d?{...d}:{category:"Reference",program:libProg||"General",date:today()},
   intro:`<div class="callout">Best: paste the OneDrive or SharePoint link to the file, so the library never runs out of space. A file can also be attached here if it is under 5 MB.</div>`,
   fields:[{key:"title",label:"Title",req:true},{key:"program",label:"Program",type:"list",options:PROGS,half:true},{key:"category",label:"Type",type:"list",options:CATS,half:true},{key:"date",label:"Document date",type:"date",half:true},{key:"ref",label:"Reference no. (optional)",half:true},{key:"link",label:"Link (https) to the file or folder"},{key:"desc",label:"Description",type:"textarea",rows:3},{key:"tags",label:"Tags (comma-separated)"}],
   onSubmit:async v=>{const pick=document.getElementById("lib-file");const f=pick&&pick.files[0];if(f){if(f.size>5*1024*1024)throw new Error("That file is over 5 MB. Put it in OneDrive and paste its link instead.");file=await storeFile(f)}
    if(!safeUrl(v.link)&&!file)throw new Error("Add a link or attach a file.");const{id,own,...rest}=d||{};await save("library",d?d.id:null,{...rest,...v,file:file||null});toast("Saved")},
   onDelete:d?async()=>{await del("library",d.id);toast("Deleted")}:null});
  setTimeout(()=>{const body=document.querySelector(".ov .dlg .body");if(body&&!document.getElementById("lib-file"))body.insertAdjacentHTML("beforeend",`<div class="f" style="margin-top:10px"><label>Attach a file (optional, under 5 MB)</label><input type="file" id="lib-file">${file?`<span class="small">Attached now: ${esc(file.name)}</span>`:""}</div>`)},30)}
function renderLib(){const el=$("#lib-body");if(!el)return;
  $("#lib-prog").innerHTML=`<option value="">All programs</option>`+PROGS.map(p=>`<option ${p===libProg?"selected":""}>${esc(p)}</option>`).join("");$("#lib-cat").innerHTML=`<option value="">All types</option>`+CATS.map(p=>`<option ${p===libCat?"selected":""}>${esc(p)}</option>`).join("");
  const t=libQ.toLowerCase().split(/\s+/).filter(Boolean);const all=libItems();
  const L=all.filter(d=>(!libProg||d.program===libProg)&&(!libCat||d.category===libCat)&&t.every(w=>[d.title,d.desc,d.tags,d.ref,d.program,d.category].join(" ").toLowerCase().includes(w))).sort((a,b)=>(b.own-a.own)||String(b.date||"").localeCompare(String(a.date||"")));
  $("#lib-sum").textContent=`${L.length} of ${all.length} documents · ${S.library.length} added by the team`;
  const groups={};L.forEach(d=>(groups[d.program||"General"]=groups[d.program||"General"]||[]).push(d));
  const card=d=>`<div class="doc"><b>${esc(d.title)}</b><div class="m">${chip(d.category||"Other",d.category==="Template"?"blue":d.category==="Memo"?"sun":d.category==="Reference"?"green":"grey")}${d.date?`<span>${esc(/^\d{4}-\d\d-\d\d$/.test(d.date)?fmtDate(d.date):d.date)}</span>`:""}${d.ref?`<span class="mono">${esc(d.ref)}</span>`:""}${d.own&&d.updatedBy?`<span>· ${esc(who(d.updatedBy))}</span>`:""}</div>${d.desc?`<div class="small">${esc(String(d.desc).slice(0,220))}</div>`:""}
   <div class="a">${safeUrl(d.link)?`<a class="btn sm pri" href="${esc(d.link)}" target="_blank" rel="noopener">Open</a>`:""}${d.file?fileBtns(d.file):""}${d.own&&canWrite?`<button class="btn sm" data-led="${esc(d.id)}">Edit</button>`:""}</div></div>`;
  el.innerHTML=L.length?(libProg?[libProg]:PROGS.filter(p=>groups[p]).concat(Object.keys(groups).filter(p=>!PROGS.includes(p)))).filter(p=>groups[p]).map(p=>`<h3>${esc(p)} <span class="small muted">(${groups[p].length})</span></h3><div class="lib">${groups[p].map(card).join("")}</div>`).join(""):`<div class="card empty">Nothing here yet. Click “+ Add document” to add the first memo, template or reference.</div>`;
  $$("#lib-body [data-led]").forEach(b=>b.onclick=()=>libForm(S.library.find(x=>x.id===b.dataset.led)))}
$("#lib-add").onclick=()=>libForm(null);$("#lib-q").oninput=e=>{libQ=e.target.value;renderLib()};$("#lib-prog").onchange=e=>{libProg=e.target.value;renderLib()};$("#lib-cat").onchange=e=>{libCat=e.target.value;renderLib()};$("#lib-rules").onchange=e=>{libRules=e.target.checked;renderLib()};

/* ================= change history ================= */
const COLL={rules:["Rules","rules","#promulgated"],consultations:["Public consultations","cons","#consultations"],ratecases:["Rate cases","rcs","#rate-cases"],reports:["Report types","reports","#rr/nm"],submissions:["Filings","subs","#rr/nm"],dashboards:["External links","dash","#dashboards"],correspondence:["Correspondences","corr","#corr"],tasks:["Team tasks","tasks","#tasks"],events:["Calendar","events","#calendar"],library:["Document library","library","#library"],accomplishments:["Accomplishments","accomp","#accomp"],meetings:["Meeting notes","meetings","#meetings"],stakeholders:["Stakeholders","stake","#stake"],faq:["FAQ and how-to","faq","#faq"],cnd:["Fund collection and disbursement","cnd","#fit/fund"],notices:["Notices sent","notices","#rr/followup"],imports:["Import batches","imports","#import"],config:["Settings and shared data","","#overview"]};
const CFG={nmder:"NM & DER installations list",dus:"DU net-metering status",lwap:"WESM LWAP",rpsbook:"RPS workbook cells",capacity:"FIT / GEA capacity","transco-files":"TransCo reports","od-index":"OneDrive file index"};
const labelOf=(coll,id,d)=>{d=d||{};if(coll==="config")return CFG[id]||id;if(coll==="notices")return d.subject||id;if(coll==="imports")return (d.reportName||"")+" · "+(d.file||"")+(d.undoneAt?" (undone)":"");if(coll==="submissions")return [d.entity,d.reportName||d.report,d.period].filter(Boolean).join(" · ")||id;if(coll==="correspondence")return "No. "+(d.no||"")+" · "+String(d.from||"").split("\n")[0];if(coll==="ratecases")return [(d.case||""),(d.charge||"")].join(" ").trim()||id;return d.title||d.q||(d.prog&&d.month?(d.prog==="gea"?"GEA-All ":"FIT-All ")+d.month:"")||(d.name&&d.org?d.name+" — "+d.org:"")||d.name||d.org||(d.text?String(d.text).slice(0,80):"")||(d.number?d.number:"")||id};
const SKIP=new Set(["updatedAt","updatedBy","id","sortDate","statusUpdatedAt","statusUpdatedBy"]);
const brief=v=>{if(v==null||v==="")return"";if(Array.isArray(v)){if(v.length&&typeof v[0]==="object")return v.length+" item(s): "+v.map(x=>x&&(x.name||x.title||x.date||x.label)||"").filter(Boolean).slice(0,6).join(", ");return v.join(", ").slice(0,300)}if(typeof v==="object")return JSON.stringify(v).slice(0,300);return String(v).slice(0,300)};
function diff(a,b){a=a||{};b=b||{};const out=[];new Set([...Object.keys(a),...Object.keys(b)]).forEach(k=>{if(SKIP.has(k))return;const x=a[k],y=b[k];if(JSON.stringify(x==null?"":x)===JSON.stringify(y==null?"":y))return;
   if(k==="kit"&&x&&y&&typeof x==="object"&&typeof y==="object"){diff(x,y).forEach(f=>out.push({k:"kit › "+f.k,from:f.from,to:f.to}));return}out.push({k,from:brief(x),to:brief(y)})});return out.slice(0,40)}
let logging=false;
async function log(entry){if(logging||!db)return;logging=true;try{const u=redUser();await db.collection("history").add({...entry,at:new Date().toISOString(),by:me||null,byEmail:u?u.email:""})}catch(e){console.error("history",e)}logging=false}
const _save=save,_del=del;
save=async function(coll,id,data){if(coll==="history")return _save(coll,id,data);const key=(COLL[coll]||[])[1];const old=id&&key?(S[key]||[]).find(x=>x.id===id):null;const oldC=old?JSON.parse(JSON.stringify(old)):null;
  const rid=await _save(coll,id,data);try{const f=oldC?diff(oldC,data):[];if(!oldC||f.length||coll==="config")log({coll,rid:rid||id,label:labelOf(coll,rid||id,data),action:oldC?"Edited":(coll==="config"?"Updated":"Added"),fields:f})}catch(e){console.error(e)}return rid};
del=async function(coll,id){const key=(COLL[coll]||[])[1];const old=key?(S[key]||[]).find(x=>x.id===id):null;const r=await _del(coll,id);if(coll!=="history")log({coll,rid:id,label:labelOf(coll,id,old),action:"Deleted",fields:[]});return r};
section("history",`<div class="vh"><div><h2>Change history</h2><p class="lede">Who added, edited or deleted what, and when. Click a row to see the old and new values. Recording started on 15 Dec 2026; earlier edits and bulk imports are not listed.</p></div></div>
 <div class="toolbar"><input id="hs-q" placeholder="Search record or person…" ${selCss.replace('"border','"min-width:220px;border')}><select id="hs-who" ${selCss}></select><select id="hs-coll" ${selCss}></select><select id="hs-act" ${selCss}><option value="">Any action</option><option>Added</option><option>Edited</option><option>Updated</option><option>Deleted</option></select><span class="small muted" id="hs-sum"></span></div>
 <div class="tbl"><table class="hist"><thead><tr><th style="white-space:nowrap">When</th><th>Who</th><th>Section</th><th>Record</th><th>Change</th></tr></thead><tbody id="hs-body"></tbody></table></div>`);
let hsQ="",hsWho="",hsColl="",hsAct="";
const whoOf=h=>h.by===me?"you":(h.byEmail?h.byEmail.split("@")[0]:who(h.by)||"someone");
function histRows(){const q=hsQ.toLowerCase();return S.history.filter(h=>(!hsWho||(h.byEmail||h.by)===hsWho)&&(!hsColl||h.coll===hsColl)&&(!hsAct||h.action===hsAct)&&(!q||[h.label,h.byEmail,(COLL[h.coll]||[h.coll])[0],(h.fields||[]).map(f=>f.k).join(" ")].join(" ").toLowerCase().includes(q))).sort((a,b)=>String(b.at).localeCompare(String(a.at)))}
function renderHist(){const el=$("#hs-body");if(!el)return;const ppl=[...new Map(S.history.map(h=>[h.byEmail||h.by,h.byEmail||who(h.by)])).entries()].filter(x=>x[0]);
  $("#hs-who").innerHTML=`<option value="">Everyone</option>`+ppl.map(([k,n])=>`<option value="${esc(k)}" ${k===hsWho?"selected":""}>${esc(n)}</option>`).join("");
  $("#hs-coll").innerHTML=`<option value="">All sections</option>`+Object.entries(COLL).map(([k,v])=>`<option value="${k}" ${k===hsColl?"selected":""}>${esc(v[0])}</option>`).join("");
  const L=histRows();$("#hs-sum").textContent=`${L.length} change${L.length===1?"":"s"}`+(L.length>400?" · showing the latest 400":"");
  el.innerHTML=L.length?L.slice(0,400).map(h=>`<tr data-h="${esc(h.id)}"><td class="small" style="white-space:nowrap" title="${esc(new Date(h.at).toLocaleString())}">${esc(new Date(h.at).toLocaleString(undefined,{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}))}</td><td>${esc(whoOf(h))}</td><td class="small">${esc((COLL[h.coll]||[h.coll])[0])}</td><td>${esc(h.label||h.rid||"")}</td><td>${chip(h.action,h.action==="Deleted"?"red":h.action==="Added"?"green":"blue")} <span class="small">${esc((h.fields||[]).map(f=>f.k).slice(0,5).join(", "))}${(h.fields||[]).length>5?" +"+((h.fields||[]).length-5):""}</span></td></tr>`).join(""):`<tr><td colspan="5" class="empty">No changes recorded yet. Edits made from now on will appear here.</td></tr>`;
  $$("#hs-body tr[data-h]").forEach(tr=>tr.onclick=()=>{const h=S.history.find(x=>x.id===tr.dataset.h);if(!h)return;const C=COLL[h.coll]||[h.coll,"","#overview"];
   openDialog({title:h.action+": "+(h.label||h.rid||""),wide:true,html:`<div class="small">${esc(whoOf(h))}${h.byEmail?" ("+esc(h.byEmail)+")":""} · ${esc(new Date(h.at).toLocaleString())} · ${esc(C[0])}</div>${(h.fields||[]).length?`<table class="diff" style="margin-top:10px"><thead><tr><th style="width:22%">Field</th><th>Before</th><th>After</th></tr></thead><tbody>${h.fields.map(f=>`<tr><td><b>${esc(f.k)}</b></td><td class="o">${esc(f.from||"—")}</td><td class="n">${esc(f.to||"—")}</td></tr>`).join("")}</tbody></table>`:`<p class="small" style="margin-top:10px">${h.action==="Added"?"New record.":h.action==="Deleted"?"The record was deleted.":"Updated; field-level detail is not kept for this type of data."}</p>`}`,
    footer:`<a class="btn" href="${h.coll==="submissions"&&/^(\w+)__/.test(h.rid||"")?"#rr/"+h.rid.split("__")[0]:C[2]}" data-x3>Open section</a>`,onMount:(ov,close)=>{ov.querySelector("[data-x3]").onclick=()=>close()}})})}
$("#hs-q").oninput=e=>{hsQ=e.target.value;renderHist()};$("#hs-who").onchange=e=>{hsWho=e.target.value;renderHist()};$("#hs-coll").onchange=e=>{hsColl=e.target.value;renderHist()};$("#hs-act").onchange=e=>{hsAct=e.target.value;renderHist()};

/* ================= wiring ================= */
const nav=$("#nav");const dash=nav.querySelector('a[data-v="dashboards"]');if(dash)dash.insertAdjacentHTML("beforebegin",`<a href="#library" data-v="library">Document library <span class="n" id="n-lib"></span></a>`);
const cal=nav.querySelector('a[data-v="calendar"]')||nav.querySelector('a[data-v="corr"]');if(cal)cal.insertAdjacentHTML("afterend",`<a href="#history" data-v="history">Change history</a>`);
const tbx=$("#v-toolbox");if(tbx){const h=[...tbx.querySelectorAll("h3")].find(x=>/^Team/.test(x.textContent));const g=h&&h.nextElementSibling;if(g)g.insertAdjacentHTML("beforeend",`<a class="tool" href="#library"><b>Document library</b><span>Memos, templates and references by program.</span></a><a class="tool" href="#history"><b>Change history</b><span>Who edited what, with before and after.</span></a>`)}
const rec=$("#ov-recent");if(rec&&rec.parentNode.querySelector("h4"))rec.parentNode.querySelector("h4").insertAdjacentHTML("beforeend",` <a href="#history" class="small" style="font-weight:400;float:right">Full history →</a>`);
const _ra=renderAll;renderAll=function(){_ra();try{renderLib();renderHist();const n=$("#n-lib");if(n)n.textContent=S.library.length||""}catch(e){console.error(e)}};
let tries=0;const iv=setInterval(()=>{if(typeof db!=="undefined"&&db){clearInterval(iv);
  [["library","library"],["history","history"]].forEach(([c,k])=>{try{db.collection(c).onSnapshot(s=>{S[k]=s.docs.map(d=>({id:d.id,...d.data()}));renderAll()},e=>console.error(c,e))}catch(e){console.error(e)}});
  /* shared settings saved straight to config/* (DU status, LWAP, RPS workbook cells, NM & DER list) */
  try{const od=db.doc.bind(db);db.doc=function(path){const ref=od(path);if(/^config\//.test(path)&&ref&&typeof ref.set==="function"){const os=ref.set.bind(ref);ref.set=async function(d){const r=await os(d);const id=path.split("/")[1];if(id!=="od-index")log({coll:"config",rid:id,label:CFG[id]||id,action:"Updated",fields:[]});return r}}return ref}}catch(e){console.error(e)}
 }else if(++tries>120)clearInterval(iv)},500);
route();renderLib();renderHist();
})();
