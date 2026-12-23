/* RED portal: batch notices, correspondence workload and aging, review queue, "My queue", and the DU profile drawer.
   Loaded after the main script; uses its globals (S, db, save, openDialog, chip, esc, fmtDate, today, entitiesFor, subFor, ...). */
(function(){
"use strict";
S.notices=S.notices||[];
const LS=k=>{try{return JSON.parse(localStorage.getItem("red-"+k)||"null")}catch(e){return null}};
const LSset=(k,v)=>{try{localStorage.setItem("red-"+k,JSON.stringify(v))}catch(e){}};
const JSZIP="https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js";
const DAY=864e5,todayD=()=>new Date(today()+"T00:00:00");
const daysSince=d=>{const x=String(d||"").slice(0,10);if(!/^\d{4}-\d\d-\d\d$/.test(x))return null;return Math.max(0,Math.round((todayD()-new Date(x+"T00:00:00"))/DAY))};
const BUCKETS=[["0–7",0,7,"green"],["8–30",8,30,"grey"],["31–60",31,60,"sun"],["60+",61,1e9,"red"]];
const bucketOf=a=>a==null?null:(BUCKETS.find(b=>a>=b[1]&&a<=b[2])||[null])[0];
const sel=(id,opts,v,st)=>`<select id="${id}" style="border:1px solid var(--line);border-radius:8px;padding:5px 8px${st?";"+st:""}">${opts.map(([k,l])=>`<option value="${esc(k)}" ${String(k)===String(v)?"selected":""}>${esc(l)}</option>`).join("")}</select>`;
async function download(name,blob){try{const ns=await claude.use("downloads");await ns.save({filename:name,data:blob})}catch(e){const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500)}}
const copy=async(t,m)=>{try{await navigator.clipboard.writeText(t);toast(m||"Copied")}catch(e){toast("Couldn't copy")}};

/* ---------- styles ---------- */
const st=document.createElement("style");st.textContent=`
.ops-ng{display:grid;grid-template-columns:minmax(0,320px) minmax(0,1fr);gap:14px}
.ops-ng .lst{border:1px solid var(--line);border-radius:var(--r);max-height:52vh;overflow:auto}
.ops-ng .lst label{display:flex;gap:8px;align-items:flex-start;padding:7px 9px;border-bottom:1px solid var(--line);cursor:pointer;font-size:13px}
.ops-ng .lst label.on{background:var(--leaf)}
.ops-ng .lst label .m{flex:1;min-width:0}.ops-ng .lst .e{color:var(--muted);font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ops-row{display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;margin-bottom:10px}.ops-row .f{margin:0}
.ops-buckets{display:flex;gap:6px;flex-wrap:wrap}
.ops-load td.n{text-align:right;cursor:pointer}.ops-load td.n:hover{background:var(--leaf)}.ops-load td.z{color:var(--muted)}
.ops-mq{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:10px}
.ops-mq .col h5{margin:0 0 6px;font-size:13px}.ops-mq .it{display:block;padding:6px 0;border-bottom:1px solid var(--line);font-size:13px;color:var(--ink);text-decoration:none;cursor:pointer}
.ops-mq .it:hover{color:var(--green)}.ops-mq .it .small{display:block}
.du-dr{position:fixed;inset:0;z-index:60;display:flex;justify-content:flex-end;background:rgba(15,25,20,.32)}
.du-dr .pn{background:var(--panel);width:min(560px,100%);height:100%;overflow:auto;box-shadow:-12px 0 40px rgba(0,0,0,.2);padding:18px 20px 40px}
.du-dr h3{margin:0;font-size:18px}.du-dr h4{margin:18px 0 6px}
.du-dr .tl{display:flex;gap:4px;flex-wrap:wrap}.du-dr .tl button{border:0;background:none;padding:0;cursor:pointer}
.du-dr .sum{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:10px}
.du-dr .sum div{border:1px solid var(--line);border-radius:8px;padding:6px 8px}.du-dr .sum b{display:block;font-size:18px}
.du-link{cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px}
@media (max-width:640px){.ops-ng{grid-template-columns:1fr}.ops-ng .lst{max-height:30vh}.ops-mq{grid-template-columns:1fr}.du-dr .pn{padding:14px 14px 60px}.du-dr .sum{grid-template-columns:repeat(2,minmax(0,1fr))}}
html[data-dark] .du-dr .pn{background:var(--panel)}`;document.head.appendChild(st);

/* ---------- people and "me" ---------- */
const TITLE=/^(engr\.?|mr\.?|ms\.?|mrs\.?|sir|atty\.?|dr\.?)\s*/i;
function personKey(n){n=String(n||"").replace(/^Alternate:\s*/i,"").replace(/\s+/g," ").trim();if(!n)return"";
  if(/team|division|mos-|smd|commission|assigned|handled|assistance|^\*/i.test(n))return n.replace(/^\*/,"").replace(/\s*-\s*$/,"");
  let t=n;while(TITLE.test(t))t=t.replace(TITLE,"");t=t.replace(/\./g,". ").replace(/\s+/g," ").trim();const w=t.split(" ");if(w.length<2)return t;
  let k=w[w.length-1];if(w.length>2&&/^(san|de|dela|del|delos|la)$/i.test(w[w.length-2]))k=w[w.length-2]+" "+k;return k.replace(/[^A-Za-zñÑ ]/g,"")}
const peopleIn=c=>[...new Set(String(c.assigned||"").split(/\n|;|\//).map(personKey).filter(Boolean))];
function people(){const m=new Map();(S.corr||[]).forEach(c=>String(c.assigned||"").split(/\n|;|\//).forEach(raw=>{const k=personKey(raw);if(!k)return;const clean=raw.replace(/^Alternate:\s*/i,"").replace(/\s+/g," ").trim();if(!m.has(k)||clean.length>m.get(k).length)m.set(k,clean)}));return m}
function myKey(){const s=LS("me-key");if(s)return s;const u=typeof redUser==="function"?redUser():null;const loc=String(u&&u.email||"").split("@")[0].toLowerCase();if(!loc)return"";
  for(const k of people().keys()){const kk=k.toLowerCase().replace(/[^a-zñ]/g,"");if(kk.length>3&&loc.includes(kk))return k}return""}
function pickMe(after){const ppl=[...people().entries()].filter(([k])=>!/team|division|mos-|smd|commission|assigned|handled|assistance/i.test(k)).sort((a,b)=>a[0].localeCompare(b[0]));
  openDialog({title:"Who are you in the assignments?",html:`<p class="small">Correspondences are assigned by name. Pick the name that is you, so "Assigned to me" finds your items. This is saved on this device only.</p><div class="f"><label>Your name</label>${sel("me-pick",[["","(choose)"],...ppl.map(([k,v])=>[k,v])],myKey(),"width:100%")}</div>`,
    footer:`<div></div><div class="btns"><button class="btn" data-cancel>Cancel</button><button class="btn pri" data-ok>Save</button></div>`,
    onMount(ov,close){ov.querySelector("[data-cancel]").onclick=close;ov.querySelector("[data-ok]").onclick=()=>{const v=ov.querySelector("#me-pick").value;LSset("me-key",v||null);close();after&&after()}}})}
window.redMyKey=myKey;

/* ---------- DU directory ---------- */
const duName=c=>{const d=(S.dus||[]).find(x=>normCode(x.code)===normCode(c))||(typeof ducFor==="function"?ducFor(c):null);return d?(d.name||d.code):c};
function duContacts(code){const c=typeof ducFor==="function"?ducFor(code):null;const nm=normCode(duName(code));const nc=normCode(code);
  const sk=(S.stake||[]).filter(s=>{const o=normCode(s.org||"");return o&&(o===nc||o.includes(nc)&&nc.length>3||o===nm||o.includes(nm)&&nm.length>8)});
  const emails=[...new Set([...(c?c.emails:[]),...sk.flatMap(s=>String(s.email||"").split(/[;,\s]+/).filter(x=>/@/.test(x)))])];
  return{emails,phones:c?c.phones:[],people:sk,nmStatus:c&&c.nmStatus}}
window.redDUContacts=duContacts;

/* ======================= 1. batch notices ======================= */
const KIND={auto:"Match the status",rem:"Reminder",def:"Notice of deficiency",nc:"Notice of non-compliance"};
const autoKind=st=>st==="Deficient"?"def":st==="Noncompliant"?"nc":"rem";
const longDate=d=>new Date((d||today())+"T00:00:00").toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric"});
function letter(r,per,row,kind,set){const k=kind==="auto"?autoKind(row.st):kind;const due=set.days?longDate(new Date(todayD().getTime()+set.days*DAY).toISOString().slice(0,10)):"";
  const sub=row.sub,rec=sub&&sub.received?longDate(sub.received):"";
  const subj=(k==="def"?"Notice of Deficiency":k==="nc"?"Notice of Non-Compliance":"Reminder")+` - ${r.name}, ${per} (${row.code})`;
  const basis=set.cite?` under ${set.cite}${r.basis&&!r.basis.includes(set.cite)?` and ${r.basis}`:""}`:r.basis?` under ${r.basis}`:"";const how=`through the ERC Online Uniform Reportorial Requirements System (OURRS) or by email to records@erc.ph and docket@erc.ph, copy furnished mos.red@erc.ph`;
  let p;
  if(k==="def")p=`This refers to your ${r.name} for ${per}${rec?`, received by the Commission on ${rec}`:""}.\n\nUpon evaluation, the submission was found deficient${row.find?`:\n\n${row.find}`:"."}\n\nYou are hereby directed to submit the lacking documents or corrections${due?` on or before ${due}`:" at the soonest possible time"}, ${how}.`;
  else if(k==="nc")p=`Records of the Commission show that ${row.sub?`your ${r.name} for ${per} was not filed in accordance with the requirements`:`no ${r.name} for ${per} has been received from your office`}${basis?`, as required${basis}`:""}.${row.find?`\n\nFindings:\n${row.find}`:""}\n\nYou are hereby directed to submit the report${due?` on or before ${due}`:" immediately"}, ${how}, and to explain in writing the reason for the non-compliance.`;
  else p=`This is to remind your office that the ${r.name} for ${per} has ${row.st==="Late"?"been received late, and the complete submission is still awaited":"not yet been received by the Energy Regulatory Commission (ERC)"}${basis?`, as required${basis}`:""}.\n\nPlease submit the report${due?` on or before ${due}`:" at the soonest possible time"}, ${how}.\n\nIf you have already submitted, kindly disregard this notice and send us the proof of submission.`;
  const ref=set.ref?`Ref. No. ${set.ref}\n\n`:"";
  const body=`${longDate()}\n\n${ref}THE GENERAL MANAGER\n${row.name} (${row.code})\n\nSubject: ${subj.replace(/ \(.*\)$/,"")}\n\nDear Sir/Madam:\n\n${p}\n\nThank you.\n\nVery truly yours,\n\n${set.sign||"[Name]"}\n${set.pos||"[Position]"}\nRenewable Energy Division, Market Operations Service\nEnergy Regulatory Commission`;
  return{kind:k,subject:subj,body}}
function findingsOf(sub){if(!sub)return"";let t=String(sub.remarks||"");t=t.replace(/\s*\[previously [^\]]*\]/g,"").replace(/\(weekly sync[^)]*\)/g,"").replace(/\s*\|\s*Email to mos\.red.*$/,"").trim();return t.length>600?t.slice(0,600)+"…":t}
function noticeGen(pre){pre=pre||{};if(!canWrite){toast("View only.");return}
  const reps=sortedReports().filter(r=>r.entities==="DU"||(r.entityList||[]).length);
  let rep=pre.rep||(typeof fuRep!=="undefined"?fuRep:"")||(reps[0]&&reps[0].id);if(!reps.find(r=>r.id===rep))rep=reps[0].id;
  let per=pre.per||"",stF=pre.st||"open",kind="auto",only=pre.codes?new Set(pre.codes.map(normCode)):null;
  const set=Object.assign({ref:"",days:10,sign:"",pos:"",cc:"mos.red@erc.ph"},LS("notice-set")||{});
  let rows=[],cur=null;const edits={},chk=new Set();
  const build=()=>{const r=reps.find(x=>x.id===rep);if(!r)return[];if(!(r.periods||[]).includes(per))per=(r.periods||[])[0]||"";
    return entitiesFor(r).filter(e=>!only||only.has(normCode(e.code))).map(e=>{const sub=subFor(r,e.code,per);const stt=sub?sub.status:"No record";const c=duContacts(e.code);
      return{code:e.code,name:e.name||duName(e.code),st:stt,sub,emails:c.emails,find:findingsOf(sub),sent:S.notices.filter(n=>n.report===r.id&&n.period===per&&normCode(n.entity)===normCode(e.code)).length}})
     .filter(x=>stF==="all"?true:stF==="open"?["Noncompliant","Deficient","Late","No record"].includes(x.st):x.st===stF)};
  const html=`<div class="ops-row">
      <div class="f"><label>Report</label>${sel("ng-r",reps.map(r=>[r.id,r.short||r.name]),rep)}</div>
      <div class="f"><label>Period</label><select id="ng-p" style="border:1px solid var(--line);border-radius:8px;padding:5px 8px"></select></div>
      <div class="f"><label>Who</label>${sel("ng-s",[["open","Still owing (no record, late, deficient, noncompliant)"],["No record","No record"],["Late","Late"],["Deficient","Deficient"],["Noncompliant","Noncompliant"],["Received","Received, not reviewed"],["all","All DUs"]],stF)}</div>
      <div class="f"><label>Letter</label>${sel("ng-k",Object.entries(KIND),kind)}</div></div>
    <details style="margin-bottom:10px"><summary class="small" style="cursor:pointer">Reference number, reply period and signatory</summary>
      <div class="ops-row" style="margin-top:8px"><div class="f"><label>Reference no. prefix</label><input id="ng-ref" value="${esc(set.ref)}" placeholder="e.g. MOS-RED-2026-12" style="width:200px"></div>
      <div class="f"><label>Reply within (days)</label><input id="ng-days" type="number" min="0" value="${esc(set.days)}" style="width:90px"></div>
      <div class="f"><label>Signatory</label><input id="ng-sign" value="${esc(set.sign)}" placeholder="Name" style="width:200px"></div>
      <div class="f"><label>Position</label><input id="ng-pos" value="${esc(set.pos)}" placeholder="e.g. Division Chief" style="width:180px"></div>
      <div class="f"><label>Cc</label><input id="ng-cc" value="${esc(set.cc)}" style="width:200px"></div>
      <div class="f" style="flex:1;min-width:260px"><label>Cite a promulgated resolution</label><select id="ng-cite" style="width:100%;border:1px solid var(--line);border-radius:8px;padding:5px 8px"></select></div></div>
      <span class="hint">Saved on this device. With a prefix, each letter gets its own number (prefix-001, -002 …) in list order.</span></details>
    <div class="small" id="ng-sum" style="margin-bottom:6px"></div>
    <div class="ops-ng"><div><div style="display:flex;gap:8px;margin-bottom:6px"><button class="btn sm" id="ng-all">Select all</button><button class="btn sm" id="ng-none">None</button></div><div class="lst" id="ng-list"></div></div>
      <div><div class="f"><label>To</label><input id="ng-to" style="width:100%"></div><div class="f"><label>Subject</label><input id="ng-subj" style="width:100%"></div>
      <div class="f"><label>Letter <span class="muted">(edits are kept for this DU)</span></label><textarea id="ng-body" rows="16" style="width:100%;font-family:inherit"></textarea></div>
      <div class="btns"><button class="btn sm" id="ng-cpy">Copy letter</button><button class="btn sm" id="ng-cpt">Copy addresses</button><button class="btn sm" id="ng-one">Download this as email (.eml)</button></div></div></div>`;
  openDialog({title:"Batch notices and follow-ups",wide:true,html,
    footer:`<div class="small muted" id="ng-foot"></div><div class="btns"><button class="btn" data-csv>Mail-merge CSV</button><button class="btn" data-eml>Emails (.eml) for selected</button><button class="btn pri" data-sent>Mark selected as sent</button><button class="btn" data-cancel>Close</button></div>`,
    onMount(ov,close){const q=s=>ov.querySelector(s);const dlg=q(".dlg");if(dlg)dlg.style.width="min(1100px,100%)";
      const readSet=()=>{set.ref=q("#ng-ref").value.trim();set.days=+q("#ng-days").value||0;set.sign=q("#ng-sign").value.trim();set.pos=q("#ng-pos").value.trim();set.cc=q("#ng-cc").value.trim();LSset("notice-set",set)};
      const r=()=>reps.find(x=>x.id===rep);
      const refFor=code=>{if(!set.ref)return"";const i=rows.filter(x=>chk.has(x.code)).findIndex(x=>x.code===code);return i<0?set.ref:set.ref+"-"+String(i+1).padStart(3,"0")};
      const gen=row=>{const k=row.code+"|"+rep+"|"+per+"|"+kind;const L=letter(r(),per,row,kind,{...set,ref:refFor(row.code)});if(edits[k])return{...L,...edits[k]};return L};
      const showCur=()=>{const row=rows.find(x=>x.code===cur);if(!row){q("#ng-to").value="";q("#ng-subj").value="";q("#ng-body").value="";return}const L=gen(row);q("#ng-to").value=row.emails.join("; ");q("#ng-subj").value=L.subject;q("#ng-body").value=L.body;
        ov.querySelectorAll("#ng-list label").forEach(l=>l.classList.toggle("on",l.dataset.c===cur))};
      const keep=()=>{if(!cur)return;const k=cur+"|"+rep+"|"+per+"|"+kind;const row=rows.find(x=>x.code===cur);if(!row)return;const L=letter(r(),per,row,kind,{...set,ref:refFor(row.code)});const s=q("#ng-subj").value,b=q("#ng-body").value;if(s!==L.subject||b!==L.body)edits[k]={subject:s,body:b}};
      const draw=()=>{const R=r();citeOpts();q("#ng-p").innerHTML=(R.periods||[]).map(p=>`<option ${p===per?"selected":""}>${esc(p)}</option>`).join("");rows=build();q("#ng-p").value=per;
        [...chk].forEach(c=>{if(!rows.some(x=>x.code===c))chk.delete(c)});if(!chk.size)rows.forEach(x=>chk.add(x.code));if(!rows.some(x=>x.code===cur))cur=rows[0]&&rows[0].code;
        const noMail=rows.filter(x=>!x.emails.length).length;
        q("#ng-sum").innerHTML=`<b>${rows.length}</b> DU${rows.length===1?"":"s"} · ${R.name}, ${esc(per)}${noMail?` · <span style="color:var(--red)">${noMail} without an email on file</span>`:""}`;
        q("#ng-list").innerHTML=rows.length?rows.map(x=>`<label data-c="${esc(x.code)}"><input type="checkbox" ${chk.has(x.code)?"checked":""}><span class="m"><b>${esc(x.code)}</b> ${chip(x.st,ST_CLASS[x.st]||"grey")}${x.sent?` <span class="small" title="Notices already marked sent for this period">✉ ${x.sent}</span>`:""}<div class="e">${x.emails.length?esc(x.emails.join(", ")):"No email on file"}</div></span></label>`).join(""):`<div class="small" style="padding:10px">Nobody on this list.</div>`;
        ov.querySelectorAll("#ng-list label").forEach(l=>{const cb=l.querySelector("input");cb.onchange=()=>{cb.checked?chk.add(l.dataset.c):chk.delete(l.dataset.c);foot()};l.onclick=e=>{if(e.target===cb)return;e.preventDefault();keep();cur=l.dataset.c;showCur()}});
        showCur();foot()};
      const foot=()=>{q("#ng-foot").textContent=`${chk.size} selected`};
      q("#ng-r").onchange=e=>{keep();rep=e.target.value;per="";chk.clear();draw()};q("#ng-p").onchange=e=>{keep();per=e.target.value;chk.clear();draw()};
      q("#ng-s").onchange=e=>{keep();stF=e.target.value;chk.clear();draw()};q("#ng-k").onchange=e=>{keep();kind=e.target.value;showCur()};
      const citeOpts=()=>{const R=r();const re=(HUBS[{nm:"nm",der:"nm",rps:"rps",fitall:"fit",geaall:"gea"}[R.id]]||{}).re;const L=S.rules.filter(x=>x.kind==="promulgated"&&(x.scope||"RED")==="RED"&&(!re||re.test([x.title,x.program,x.summary,x.area].join(" ")))).sort((a,b)=>(b.year||0)-(a.year||0));
        const lab=x=>`${x.number||""}${x.title?" ("+x.title+")":""}`.trim();q("#ng-cite").innerHTML=`<option value="">Only the report's legal basis</option>`+L.map(x=>`<option value="${esc(lab(x))}" ${lab(x)===set.cite?"selected":""}>${esc((x.number||"")+" — "+String(x.title||"").slice(0,90))}</option>`).join("")};
      q("#ng-cite").onchange=()=>{keep();set.cite=q("#ng-cite").value;LSset("notice-set",set);showCur()};
      ["#ng-ref","#ng-days","#ng-sign","#ng-pos","#ng-cc"].forEach(s=>q(s).onchange=()=>{keep();readSet();showCur()});
      q("#ng-all").onclick=()=>{rows.forEach(x=>chk.add(x.code));draw()};q("#ng-none").onclick=()=>{chk.clear();ov.querySelectorAll("#ng-list input").forEach(c=>c.checked=false);foot()};
      q("#ng-cpy").onclick=()=>copy(q("#ng-body").value,"Letter copied");q("#ng-cpt").onclick=()=>copy(q("#ng-to").value,"Addresses copied");
      const picked=()=>{keep();readSet();return rows.filter(x=>chk.has(x.code))};
      const eml=(row)=>{const L=gen(row);const b64=s=>btoa(unescape(encodeURIComponent(s)));
        return [`To: ${row.emails.join(", ")}`,set.cc?`Cc: ${set.cc}`:null,`Subject: =?UTF-8?B?${b64(L.subject)}?=`,"X-Unsent: 1","MIME-Version: 1.0","Content-Type: text/plain; charset=utf-8","Content-Transfer-Encoding: base64","",b64(L.body).replace(/(.{76})/g,"$1\r\n")].filter(x=>x!=null).join("\r\n")};
      const fn=row=>`${row.code} ${KIND[gen(row).kind]} ${r().short||r().name} ${per}`.replace(/[^A-Za-z0-9 ._-]+/g," ").replace(/\s+/g," ").trim();
      q("#ng-one").onclick=()=>{keep();readSet();const row=rows.find(x=>x.code===cur);if(row)download(fn(row)+".eml",new Blob([eml(row)],{type:"message/rfc822"}))};
      ov.querySelector("[data-eml]").onclick=async()=>{const L=picked();if(!L.length){toast("Select at least one DU");return}if(L.length===1){download(fn(L[0])+".eml",new Blob([eml(L[0])],{type:"message/rfc822"}));return}
        try{await loadScript(JSZIP);const z=new JSZip();L.forEach(x=>z.file(fn(x)+".eml",eml(x)));download(`RED notices ${r().short||r().name} ${per}`.replace(/[^A-Za-z0-9 ._-]+/g," ")+".zip",await z.generateAsync({type:"blob"}));toast(`${L.length} emails zipped. Open each .eml in Outlook, check it, then Send.`,6000)}catch(e){toast("Couldn't build the zip: "+(e.message||e))}};
      ov.querySelector("[data-csv]").onclick=()=>{const L=picked();if(!L.length){toast("Select at least one DU");return}const qv=v=>`"${String(v??"").replace(/"/g,'""')}"`;
        const H=["To","Cc","Subject","Body","DU code","DU name","Report","Period","Status","Letter","Reference no.","Findings"];
        const lines=[H.map(qv).join(","),...L.map(x=>{const G=gen(x);return[x.emails.join("; "),set.cc,G.subject,G.body,x.code,x.name,r().name,per,x.st,KIND[G.kind],refFor(x.code),x.find].map(qv).join(",")})];
        download(`RED mail merge ${r().short||r().name} ${per}.csv`.replace(/[^A-Za-z0-9 ._-]+/g," "),new Blob(["\ufeff"+lines.join("\r\n")],{type:"text/csv"}))};
      ov.querySelector("[data-sent]").onclick=async()=>{const L=picked();if(!L.length){toast("Select at least one DU");return}
        const b=ov.querySelector("[data-sent]");b.disabled=true;b.textContent="Saving…";
        try{for(const x of L){const G=gen(x);await save("notices",null,{report:rep,reportName:r().short||r().name,period:per,entity:x.code,kind:KIND[G.kind],status:x.st,subject:G.subject,ref:refFor(x.code),to:x.emails.join("; "),sentOn:today()})}toast(`${L.length} notice${L.length===1?"":"s"} recorded as sent`);draw()}catch(e){toast(e.message||String(e))}
        b.disabled=false;b.textContent="Mark selected as sent"};
      ov.querySelector("[data-cancel]").onclick=close;draw()}})}
window.redNotices=noticeGen;

/* ======================= 2. correspondence workload and aging ======================= */
let cAge="",cWho="",cMine=false;
if(typeof corrRows==="function"){const _cr=corrRows;corrRows=function(){let L=_cr();if(cAge)L=L.filter(c=>c.state!=="Completed"&&bucketOf(corrAging(c))===cAge);if(cWho)L=L.filter(c=>peopleIn(c).includes(cWho));if(cMine){const k=myKey();L=k?L.filter(c=>peopleIn(c).includes(k)):[]}return L}}
function corrPlus(){const kpi=$("#corr-kpi");if(!kpi)return;let box=$("#corr-load");if(!box){kpi.insertAdjacentHTML("afterend",`<div class="card" id="corr-load" style="margin-top:12px"></div>`);box=$("#corr-load")}
  const pend=(S.corr||[]).filter(c=>c.state!=="Completed");const pm=people();const me=myKey();
  const by={};pend.forEach(c=>{const ks=peopleIn(c);(ks.length?ks:["No one assigned"]).forEach(k=>{by[k]=by[k]||{t:0};by[k].t++;const b=bucketOf(corrAging(c));if(b)by[k][b]=(by[k][b]||0)+1})});
  const tot={};BUCKETS.forEach(([b])=>tot[b]=pend.filter(c=>bucketOf(corrAging(c))===b).length);
  const keys=Object.keys(by).sort((a,b)=>by[b].t-by[a].t);
  box.innerHTML=`<div class="ch"><h4>Workload and aging <span class="small muted" style="font-weight:400">· pending only, days since received</span></h4><span class="ops-buckets">
     <button class="pill ${cMine?"on":""}" data-mine>${me?"Assigned to me ("+esc(pm.get(me)||me)+")":"Assigned to me"}</button><a href="#" class="small" data-whoami>${me?"not you?":"set who you are"}</a></span></div>
    <div class="ops-buckets" style="margin:8px 0">${[["","Any age"],...BUCKETS.map(b=>[b[0],b[0]+" days · "+tot[b[0]]])].map(([k,l])=>`<button class="pill ${cAge===k?"on":""}" data-age="${k}">${l}</button>`).join("")}${cWho?` <button class="pill on" data-clrw>${esc(pm.get(cWho)||cWho)} ✕</button>`:""}</div>
    <details ${cWho||LS("corr-load-open")?"open":""} data-ld><summary class="small" style="cursor:pointer">By person (${keys.length})</summary>
    <div class="tbl ops-load" style="margin-top:8px;max-height:320px;overflow:auto"><table><thead><tr><th>Assigned to</th>${BUCKETS.map(b=>`<th style="text-align:right">${b[0]} d</th>`).join("")}<th style="text-align:right">Pending</th></tr></thead><tbody>
    ${keys.map(k=>`<tr${k===cWho?' style="background:var(--leaf)"':""}><td>${esc(pm.get(k)||k)}${k===me?' <span class="small muted">(you)</span>':""}</td>${BUCKETS.map(b=>`<td class="n ${by[k][b[0]]?"":"z"}" data-w="${esc(k)}" data-a="${b[0]}">${by[k][b[0]]||0}</td>`).join("")}<td class="n" data-w="${esc(k)}" data-a=""><b>${by[k].t}</b></td></tr>`).join("")}</tbody></table></div></details>`;
  box.querySelectorAll("[data-age]").forEach(b=>b.onclick=()=>{cAge=b.dataset.age;if(cAge){corrState="Pending";corrCat=""}renderCorr()});
  box.querySelectorAll("td[data-w]").forEach(td=>td.onclick=()=>{cWho=td.dataset.w==="No one assigned"?"":td.dataset.w;cAge=td.dataset.a;cMine=false;corrState="Pending";corrCat="";corrWho="";renderCorr()});
  const clr=box.querySelector("[data-clrw]");if(clr)clr.onclick=()=>{cWho="";renderCorr()};
  box.querySelector("[data-mine]").onclick=()=>{if(!myKey()){pickMe(()=>{cMine=true;renderCorr()});return}cMine=!cMine;cWho="";renderCorr()};
  box.querySelector("[data-whoami]").onclick=e=>{e.preventDefault();pickMe(()=>renderCorr())};
  box.querySelector("[data-ld]").ontoggle=e=>LSset("corr-load-open",e.target.open)}
if(typeof renderCorr==="function"){const _rc=renderCorr;renderCorr=function(){_rc();try{corrPlus()}catch(e){console.error(e)}}}

/* ======================= 2b. review queue ======================= */
const RQ_ST=["Received","Under review"];
let rqRep="",rqAge="",rqQ="",rqSg=false,rqOwn="";const rqSel=new Set();let rqShown=[];
async function setStatus(L,status,reason){let n=0;for(const s of L){const {id,...rest}=s;const rem=reason?((rest.remarks?rest.remarks+" | ":"")+`Reviewed ${today()}: deficient — ${reason}`):(rest.remarks||"");await save("submissions",id,{...rest,status,remarks:rem,reviewedOn:today()});n++}return n}
function deficientDialog(L,after){openDialog({title:`Flag ${L.length} filing${L.length===1?"":"s"} as deficient`,html:`<div class="f"><label>What is lacking or wrong</label><div style="display:flex;flex-direction:column;gap:4px;margin:6px 0">${["Missing required annex or attachment","Unsigned or not certified by the General Manager","Wrong template or format","Data incomplete or inconsistent","Wrong reporting period"].map(x=>`<label class="small" style="display:flex;gap:6px"><input type="checkbox" value="${esc(x)}">${esc(x)}</label>`).join("")}</div><textarea id="df-t" rows="3" style="width:100%" placeholder="Details (optional)"></textarea></div><span class="hint">The reason is added to each filing's remarks, so Batch notices can quote it in the deficiency letter.</span>`,
  footer:`<div></div><div class="btns"><button class="btn" data-cancel>Cancel</button><button class="btn danger" data-ok>Flag deficient</button></div>`,
  onMount(ov,close){ov.querySelector("[data-cancel]").onclick=close;ov.querySelector("[data-ok]").onclick=async()=>{const r=[...ov.querySelectorAll("input[type=checkbox]:checked")].map(x=>x.value);const t=ov.querySelector("#df-t").value.trim();if(t)r.push(t);if(!r.length){toast("Say what is lacking");return}
    const b=ov.querySelector("[data-ok]");b.disabled=true;try{const n=await setStatus(L,"Deficient",r.join("; "));toast(`${n} flagged deficient`);close();after&&after()}catch(e){toast(e.message||String(e));b.disabled=false}}}})}
function section(id,html,after){const s=document.createElement("section");s.className="view";s.id="v-"+id;s.innerHTML=html;const foot=document.querySelector("main footer.pg");foot?foot.parentNode.insertBefore(s,foot):document.querySelector("main").appendChild(s);VIEWS.push(id);
  const nav=$("#nav");const at=after&&nav.querySelector(`a[data-v="${after}"]`);const a=`<a href="#${id}" data-v="${id}">${html.match(/<h2>(.*?)<\/h2>/)[1]}</a>`;if(at)at.insertAdjacentHTML("afterend",a)}
section("review",`<div class="vh"><div><h2>Review queue</h2><p class="lede">Filings logged as Received or Under review, oldest first, with days since they were received. Click a row to open the filing and set its status.</p></div><div class="btns"><button class="btn pri w" id="rq-parse">Drop &amp; parse a filing…</button><button class="btn" id="rq-dl">Download Excel</button></div></div>
  <div class="grid g4" id="rq-kpi"></div>
  <div class="toolbar" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:12px"><span id="rq-rep"></span><input id="rq-q" type="search" placeholder="Filter DU…" style="border:1px solid var(--line);border-radius:8px;padding:5px 10px;width:170px"><span class="small" id="rq-n"></span><select id="rq-own" aria-label="Owner" style="border:1px solid var(--line);border-radius:8px;padding:5px 8px"></select><button class="pill" id="rq-sg" title="Show only filings with a suggested verdict">With a suggestion</button></div>
  <div id="rq-bar" class="callout w" style="display:none;margin-top:10px;align-items:center;gap:8px;flex-wrap:wrap"><b id="rq-k"></b><button class="btn sm pri" data-bulk="Compliant">Mark compliant</button><button class="btn sm" data-bulk="Deficient">Flag deficient…</button><button class="btn sm" data-bulk="Under review">Mark under review</button><button class="btn sm" id="rq-route">Assign to…</button><button class="btn sm ghost" data-bulk="">Clear selection</button></div>
  <div class="tbl" style="margin-top:10px;max-height:calc(100vh - 300px);overflow:auto"><table><thead><tr><th class="w" style="width:28px"><input type="checkbox" id="rq-all" aria-label="Select all shown"></th><th>DU</th><th>Report</th><th>Period</th><th>Received</th><th class="num">Days</th><th>Status</th><th>Files</th><th>Remarks</th><th class="w">Quick review</th></tr></thead><tbody id="rq-body"></tbody></table></div>`,"corr");
const rqAll=()=>S.subs.filter(s=>RQ_ST.includes(s.status)).map(s=>({s,age:daysSince(s.received||s.updatedAt)}));
function renderRQ(){if(!$("#rq-body"))return;const all=rqAll();const reps=sortedReports();
  $("#rq-kpi").innerHTML=BUCKETS.map(([b,,,c])=>{const n=all.filter(x=>bucketOf(x.age)===b).length;return`<div class="card kpi" style="cursor:pointer;${rqAge===b?"outline:2px solid var(--green)":""}" data-a="${b}"><div class="small">${b} days</div><div style="font-size:26px;font-weight:700;color:var(--${c==="green"?"green":c==="grey"?"ink":c==="sun"?"sun":"red"})">${n.toLocaleString()}</div></div>`}).join("");
  $$("#rq-kpi [data-a]").forEach(e=>e.onclick=()=>{rqAge=rqAge===e.dataset.a?"":e.dataset.a;renderRQ()});
  const cnt=id=>all.filter(x=>x.s.report===id).length;
  $("#rq-rep").innerHTML=[["","All reports · "+all.length],...reps.filter(r=>cnt(r.id)).map(r=>[r.id,(r.short||r.name)+" · "+cnt(r.id)])].map(([k,l])=>`<button class="pill ${rqRep===k?"on":""}" data-r="${k}">${esc(l)}</button>`).join(" ");
  $$("#rq-rep [data-r]").forEach(b=>b.onclick=()=>{rqRep=b.dataset.r;renderRQ()});
  const q=rqQ.toLowerCase();$("#rq-sg").classList.toggle("on",rqSg);$("#rq-sg").textContent=`With a suggestion · ${all.filter(x=>x.s.suggest).length}`;
  const ow=[...new Set(all.map(x=>x.s.owner).filter(Boolean))].sort();if(rqOwn&&rqOwn!=="-"&&!ow.includes(rqOwn))rqOwn="";$("#rq-own").innerHTML=[["","Any owner"],["-","No owner · "+all.filter(x=>!x.s.owner).length],...ow.map(o=>[o,o+" · "+all.filter(x=>x.s.owner===o).length])].map(([k,l])=>`<option value="${esc(k)}" ${k===rqOwn?"selected":""}>${esc(l)}</option>`).join("");$("#rq-own").onchange=e=>{rqOwn=e.target.value;renderRQ()};
  const L=all.filter(x=>(!rqOwn||(rqOwn==="-"?!x.s.owner:x.s.owner===rqOwn))&&(!rqSg||x.s.suggest)&&(!rqRep||x.s.report===rqRep)&&(!rqAge||bucketOf(x.age)===rqAge)&&(!q||(x.s.entity+" "+duName(x.s.entity)).toLowerCase().includes(q))).sort((a,b)=>(b.age??-1)-(a.age??-1));
  $("#rq-n").textContent=`${L.length.toLocaleString()} shown`;rqShown=L.map(x=>x.s.id);[...rqSel].forEach(id=>{if(!all.some(x=>x.s.id===id))rqSel.delete(id)});
  $("#rq-body").innerHTML=L.length?L.slice(0,600).map(({s,age})=>{const r=reps.find(x=>x.id===s.report);const nf=(s.files||[]).length+(r?odxFor(r,s.entity,s.period).filter(f=>!(s.files||[]).some(g=>g.od&&String(g.od).endsWith("/"+f.p))).length:0);const sg=s.suggest;return`<tr class="rowclick" data-id="${esc(s.id)}"><td class="w" data-nb><input type="checkbox" data-sel ${rqSel.has(s.id)?"checked":""} aria-label="Select"></td><td><b class="du-link" data-duprof="${esc(s.entity)}">${esc(s.entity)}</b></td><td>${esc(r?r.short||r.name:s.report)}</td><td style="white-space:nowrap">${esc(s.period)}</td><td style="white-space:nowrap">${esc(s.received?fmtDate(s.received):"—")}</td><td class="num">${age??""}</td><td>${chip(s.status,ST_CLASS[s.status]||"grey")}${s.owner?`<div class="small muted" style="margin-top:3px">${esc(s.owner)}</div>`:""}</td><td>${nf?"📎"+(nf>1?nf:""):""}</td><td class="small" style="max-width:360px">${sg?`<div style="margin-bottom:3px">${chip("Suggested: "+sg.status,ST_CLASS[sg.status]||"grey")} <span title="${esc(sg.reason||"")}">${esc(String(sg.reason||"").slice(0,140))}</span> <button class="btn sm w" data-q="sg" data-nb>Apply</button></div>`:""}${esc(String(s.remarks||"").slice(0,160))}</td><td class="w" data-nb style="white-space:nowrap"><button class="btn sm" data-q="ok" title="Mark compliant">✓ Compliant</button> <button class="btn sm" data-q="def" title="Flag deficient">⚑ Deficient</button></td></tr>`}).join("")+(L.length>600?`<tr><td colspan="10" class="small">First 600 shown; narrow with the filters.</td></tr>`:""):`<tr><td colspan="10" class="empty">Nothing waiting for review.</td></tr>`;
  const bar=$("#rq-bar");bar.style.display=rqSel.size?"flex":"none";$("#rq-k").textContent=`${rqSel.size} selected`;const ra=$("#rq-all");ra.checked=rqShown.length>0&&rqShown.slice(0,600).every(id=>rqSel.has(id));
  ra.onchange=()=>{rqShown.slice(0,600).forEach(id=>ra.checked?rqSel.add(id):rqSel.delete(id));renderRQ()};
  $$("#rq-body [data-sel]").forEach(cb=>cb.onchange=()=>{const id=cb.closest("tr").dataset.id;cb.checked?rqSel.add(id):rqSel.delete(id);bar.style.display=rqSel.size?"flex":"none";$("#rq-k").textContent=`${rqSel.size} selected`});
  $$("#rq-body [data-q]").forEach(b=>b.onclick=async e=>{e.stopPropagation();const s=S.subs.find(x=>x.id===b.closest("tr").dataset.id);if(!s)return;if(!canWrite){toast("View only.");return}
    if(b.dataset.q==="def"){deficientDialog([s],renderRQ);return}
    if(b.dataset.q==="sg"&&s.suggest){b.disabled=true;try{const {id,...rest}=s;const sg=rest.suggest;delete rest.suggest;await save("submissions",id,{...rest,status:sg.status,remarks:(rest.remarks?rest.remarks+" | ":"")+`Reviewed ${today()}: ${sg.reason}`,reviewedOn:today(),suggestApplied:{...sg,on:today()}});toast(`${s.entity} · ${s.period}: ${sg.status.toLowerCase()}`)}catch(er){toast(er.message||String(er));b.disabled=false}return}b.disabled=true;try{await setStatus([s],"Compliant");toast(`${s.entity} · ${s.period}: compliant`)}catch(er){toast(er.message||String(er));b.disabled=false}});
  $$("#rq-body tr[data-id]").forEach(tr=>tr.onclick=e=>{if(e.target.closest("[data-duprof],[data-nb]"))return;const s=S.subs.find(x=>x.id===tr.dataset.id);const r=s&&S.reports.find(x=>x.id===s.report);if(r)openSubmission(r,s.entity,s.period)})}
$("#rq-q").oninput=e=>{rqQ=e.target.value;renderRQ()};$("#rq-sg").onclick=()=>{rqSg=!rqSg;renderRQ()};
$$("#rq-bar [data-bulk]").forEach(b=>b.onclick=async()=>{const st=b.dataset.bulk;if(!st){rqSel.clear();renderRQ();return}if(!canWrite){toast("View only.");return}const L=S.subs.filter(s=>rqSel.has(s.id));if(!L.length)return;
  if(st==="Deficient"){deficientDialog(L,()=>{rqSel.clear();renderRQ()});return}
  openDialog({title:`Mark ${L.length} filing${L.length===1?"":"s"} ${st.toLowerCase()}?`,html:`<p>${L.slice(0,12).map(s=>esc(s.entity+" · "+s.period)).join(", ")}${L.length>12?` and ${L.length-12} more`:""}.</p><p class="small">Each change is recorded in Change history.</p>`,footer:`<div></div><div class="btns"><button class="btn" data-cancel>Cancel</button><button class="btn pri" data-ok>Mark ${esc(st.toLowerCase())}</button></div>`,
    onMount(ov,close){ov.querySelector("[data-cancel]").onclick=close;ov.querySelector("[data-ok]").onclick=async()=>{const k=ov.querySelector("[data-ok]");k.disabled=true;try{const n=await setStatus(L,st);toast(`${n} marked ${st.toLowerCase()}`);rqSel.clear();close();renderRQ()}catch(e){toast(e.message||String(e));k.disabled=false}}}})});
/* give filings an owner, one at a time or a whole age band */
function routeFilings(L,title,after){if(!canWrite){toast("View only.");return}if(!L.length){toast("Nothing to assign.");return}
  const ppl=[...people().entries()].filter(([k])=>!/team|division|mos-|smd|commission|assigned|handled|assistance/i.test(k)).map(x=>x[1]);const names=[...new Set([...S.subs.map(s=>s.owner).filter(Boolean),...ppl])].sort();const free=L.filter(s=>!s.owner).length;const myN=myKey()?people().get(myKey())||"":"";
  openDialog({title:title||`Assign ${L.length} filing${L.length===1?"":"s"}`,html:`<p class="small">The person you choose becomes the owner of the review. It shows in their My queue; nothing is emailed.</p><div class="f"><label>Owner</label><input id="rt-p" list="rt-l" style="width:100%" placeholder="Type or pick a name"><datalist id="rt-l">${names.map(n=>`<option value="${esc(n)}">`).join("")}</datalist>${myN?`<button type="button" class="btn sm" id="rt-me" style="margin-top:6px">Assign to me</button>`:""}</div>
    ${free<L.length?`<label class="small" style="display:flex;gap:6px;margin-top:8px"><input type="checkbox" id="rt-f" checked>Only the ${free} without an owner (leave the other ${L.length-free} as they are)</label>`:""}`,
    footer:`<div><button class="btn ghost" data-clr>Remove owner</button></div><div class="btns"><button class="btn" data-cancel>Cancel</button><button class="btn pri" data-ok>Assign</button></div>`,
    onMount(ov,close){const q=x=>ov.querySelector(x);q("[data-cancel]").onclick=close;if(q("#rt-me"))q("#rt-me").onclick=()=>{q("#rt-p").value=myN};
      const go=async name=>{const f=name&&q("#rt-f")&&q("#rt-f").checked;const T=L.filter(s=>name?(!f||!s.owner)&&s.owner!==name:s.owner);if(!T.length){toast("Nothing to change.");return}const b=q("[data-ok]");b.disabled=q("[data-clr]").disabled=true;let n=0;
        try{for(const s of T){const c=S.subs.find(x=>x.id===s.id)||s;const{id,...rest}=c;const d={...rest};if(name){d.owner=name;d.ownedOn=today()}else{delete d.owner;delete d.ownedOn}await save("submissions",id,d);n++;b.textContent=`Saving ${n}/${T.length}…`}toast(name?`${n} assigned to ${name}`:`${n} now without an owner`);close();after&&after()}catch(e){toast(`Stopped after ${n}: ${e.message||e}`);b.disabled=q("[data-clr]").disabled=false;b.textContent="Assign"}};
      q("[data-ok]").onclick=()=>{const v=q("#rt-p").value.trim();if(!v){toast("Who should own these?");return}go(v)};q("[data-clr]").onclick=()=>go("")}})}
$("#rq-route").onclick=()=>routeFilings(S.subs.filter(s=>rqSel.has(s.id)),"",()=>{rqSel.clear();renderRQ()});
$("#rq-parse").onclick=()=>window.redIntake&&window.redIntake();
$("#rq-dl").onclick=async()=>{await loadScript(LIB.xlsx);const reps=sortedReports();const rows=rqAll().sort((a,b)=>(b.age??-1)-(a.age??-1)).map(({s,age})=>({DU:s.entity,"DU name":duName(s.entity),Report:(reps.find(r=>r.id===s.report)||{}).name||s.report,Period:s.period,Received:s.received||"","Days since received":age,Status:s.status,Files:(s.files||[]).length,Remarks:s.remarks||""}));
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rows),"Review queue");download(`RED review queue ${today()}.xlsx`,new Blob([XLSX.write(wb,{bookType:"xlsx",type:"array"})],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}))};

/* ======================= 2c. My queue on Overview ======================= */
function upcomingAll(days){const end=new Date(todayD().getTime()+days*DAY).toISOString().slice(0,10),t=today();const it=[];const add=(d,txt,h)=>{d=String(d||"").slice(0,10);if(d>=t&&d<=end)it.push([d,txt,h])};
  S.cons.forEach(c=>{add(c.deadline,"Comments due: "+c.title,"#consultations");add(c.sessionDate,"Consultation: "+c.title,"#consultations");((c.kit&&c.kit.sessions)||[]).forEach(x=>add(x.date,"Consultation session: "+c.title,"#pubcon"))});
  S.rules.filter(r=>r.kind==="pending").forEach(r=>add(r.target,"Target: "+r.title,"#pending"));S.rcs.forEach(r=>add(r.nextDate,"Rate case "+(r.case||"")+": "+(r.nextEvent||"next event"),"#cases"));
  (S.events||[]).forEach(e=>add(e.date,e.title||"Event","#calendar"));sortedReports().forEach(r=>add(r.nextDue,(r.short||r.name)+" due","#rr/"+r.id));
  return it.sort((a,b)=>a[0].localeCompare(b[0]))}
function myQueue(){const ov=$("#v-overview");if(!ov)return;let box=$("#ov-mine");if(!box){const qa=ov.querySelector(".qa");const html=`<div class="card" id="ov-mine" style="margin:14px 0"></div>`;qa?qa.insertAdjacentHTML("afterend",html):$("#ov-hubs").insertAdjacentHTML("beforebegin",html);box=$("#ov-mine")}
  const on=LS("my-queue")!==false;const me=myKey();const pm=people();
  if(!on){box.innerHTML=`<div class="ch"><h4 style="margin:0">My queue</h4><button class="pill" data-mq>Show assigned to me</button></div>`;box.querySelector("[data-mq]").onclick=()=>{LSset("my-queue",true);myQueue()};return}
  const mine=me?(S.corr||[]).filter(c=>c.state!=="Completed"&&peopleIn(c).includes(me)).map(c=>({c,a:corrAging(c)})).sort((a,b)=>(b.a??0)-(a.a??0)):[];
  const u=typeof redUser==="function"?redUser():null;const em=String(u&&u.email||"").toLowerCase();
  const tasks=(S.tasks||[]).filter(t=>t.status!=="Done"&&(String(t.assignee||"").toLowerCase().includes(em.split("@")[0])||me&&personKey(t.assignee||"")===me||(t.assignee||"").toLowerCase()===em));
  const rq=rqAll();const myF=me?rq.filter(x=>x.s.owner&&personKey(x.s.owner)===me):[];const up=upcomingAll(14);
  const ages=mine.reduce((o,x)=>{const b=bucketOf(x.a);o[b]=(o[b]||0)+1;return o},{});
  box.innerHTML=`<div class="ch"><h4 style="margin:0">My queue ${me?`<span class="small muted" style="font-weight:400">· ${esc(pm.get(me)||me)}</span>`:""}</h4><span style="display:flex;gap:8px;align-items:center"><a href="#" class="small" data-who>${me?"not you?":"set who you are"}</a><button class="pill on" data-mq>Assigned to me ✕</button></span></div>
   <div class="ops-mq">
    <div class="col"><h5>My correspondences · ${mine.length}${mine.length?` <span class="small muted" style="font-weight:400">(${BUCKETS.filter(b=>ages[b[0]]).map(b=>ages[b[0]]+" at "+b[0]+" d").join(", ")})</span>`:""}</h5>${me?(mine.length?mine.slice(0,6).map(({c,a})=>`<a class="it" data-corr="${esc(c.id)}">No. ${esc(c.no??"")} · ${esc(String(c.from||"").split("\n")[0].slice(0,60))}<span class="small muted">${esc(String(c.details||"").slice(0,90))} · ${a??"?"} days</span></a>`).join("")+(mine.length>6?`<a class="it small" href="#corr" data-allmine>All ${mine.length} →</a>`:""):`<div class="small">Nothing pending.</div>`):`<div class="small"><a href="#" data-who>Choose your name</a> to see the correspondences assigned to you.</div>`}
     ${tasks.length?`<h5 style="margin-top:12px">My tasks · ${tasks.length}</h5>`+tasks.slice(0,4).map(t=>`<a class="it" href="#tasks">${esc(t.title)}${t.due?`<span class="small muted">due ${esc(fmtDate(t.due))}</span>`:""}</a>`).join(""):""}</div>
    <div class="col"><h5>Filings to review · ${rq.length.toLocaleString()}</h5>${[["60+ days","Overdue","red",x=>x.age>60,"60+"],["31–60 days","Aging","sun",x=>x.age>30&&x.age<=60,"31–60"],["0–30 days","On track","grey",x=>!(x.age>30),""]].map(([d,l,c,f,k])=>{const B=rq.filter(f),sg=B.filter(x=>x.s.suggest&&x.s.suggest.status==="Compliant").length,no=B.filter(x=>!x.s.owner).length;return`<div class="it sla"><a href="#review" data-rqa="${k}">${chip(l,c)} <b>${B.length.toLocaleString()}</b> <span class="small muted" style="display:inline">${d}</span></a>${B.length?`<span class="small muted">${[sg?sg+" ready to approve":"",no?no+" without an owner":"all assigned"].filter(Boolean).join(" · ")}${no?` · <a href="#" data-rt="${d}">Assign</a>`:""}</span>`:""}</div>`}).join("")}${myF.length?`<a class="it" href="#review" data-myf><b>${myF.length}</b> assigned to me</a>`:""}</div>
    <div class="col"><h5>Next 14 days · ${up.length}</h5>${up.length?up.slice(0,6).map(([d,t,h])=>`<a class="it" href="${h}">${esc(t.slice(0,90))}<span class="small muted">${esc(fmtDate(d))}</span></a>`).join(""):`<div class="small">No deadlines in the next two weeks.</div>`}</div>
   </div>`;
  box.querySelector("[data-mq]").onclick=()=>{LSset("my-queue",false);myQueue()};box.querySelectorAll("[data-who]").forEach(a=>a.onclick=e=>{e.preventDefault();pickMe(()=>{myQueue();renderCorr&&renderCorr()})});
  box.querySelectorAll("[data-corr]").forEach(a=>a.onclick=()=>{const c=(S.corr||[]).find(x=>x.id===a.dataset.corr);if(c)corrForm(c)});
  const am=box.querySelector("[data-allmine]");if(am)am.onclick=()=>{cMine=true;cWho="";cAge="";corrState="Pending";corrCat=""};
  box.querySelectorAll("[data-rqa]").forEach(a=>a.onclick=()=>{rqAge=a.dataset.rqa;rqRep="";rqOwn="";setTimeout(renderRQ,0)});
  const mf=box.querySelector("[data-myf]");if(mf)mf.onclick=()=>{rqAge="";rqRep="";rqOwn=myF[0].s.owner;setTimeout(renderRQ,0)};
  box.querySelectorAll("[data-rt]").forEach(a=>a.onclick=e=>{e.preventDefault();const d=a.dataset.rt;const L=rqAll().filter(x=>d[0]==="6"?x.age>60:d[0]==="3"?x.age>30&&x.age<=60:!(x.age>30)).map(x=>x.s);routeFilings(L,`Assign filings waiting ${d}`,()=>myQueue())})}
/* Needs attention: point "not yet reviewed" at the queue and add "Draft notices" to DU items */
function attnPlus(){const el=$("#ov-attn");if(!el)return;el.querySelectorAll("a").forEach(a=>{const t=a.textContent;if(/not yet reviewed/.test(t))a.setAttribute("href","#review");
  const m=t.match(/^(.+?) · (.+?): .*(no record yet|deficient, late or noncompliant)/);if(m&&!a.querySelector("[data-ng]")){const r=sortedReports().find(x=>(x.short||x.name)===m[1]);if(!r)return;const b=document.createElement("button");b.className="btn sm";b.dataset.ng="1";b.textContent="Draft notices";b.style.cssText="margin-left:auto;margin-right:8px;flex:none";
    b.onclick=e=>{e.preventDefault();e.stopPropagation();noticeGen({rep:r.id,per:m[2],st:/no record/.test(m[3])?"No record":"open"})};const c=a.lastElementChild;a.insertBefore(b,c&&c!==a.firstElementChild?c:null)}})}

/* ======================= 3. DU profile drawer ======================= */
function openDrawer(code){if(!code)return;code=String(code).trim();const d=(S.dus||[]).find(x=>normCode(x.code)===normCode(code));const c=typeof ducFor==="function"?ducFor(code):null;
  if(!d&&!c){toast("No DU called "+code);return}const C=duContacts(code);const reps=sortedReports().filter(r=>r.entities==="DU");
  const tl=reps.filter(r=>entitiesFor(r).some(e=>normCode(e.code)===normCode(code))).map(r=>{const pers=(r.periods||[]).slice(0,10);const items=pers.map(p=>{const s=subFor(r,code,p);return{p,s,st:s?s.status:"No record"}});
    return{r,items,n:{comp:items.filter(x=>x.st==="Compliant").length,iss:items.filter(x=>/Deficient|Late|Noncompliant/.test(x.st)).length,miss:items.filter(x=>x.st==="No record").length,rev:items.filter(x=>RQ_ST.includes(x.st)).length}}});
  const tot=tl.reduce((o,x)=>{for(const k in x.n)o[k]=(o[k]||0)+x.n[k];return o},{});
  const nm=duName(code);const re=new RegExp("\\b"+normCode(code).replace(/[^A-Z0-9]/gi,"[^A-Za-z0-9]?")+"\\b","i");
  const corr=(S.corr||[]).filter(x=>re.test((x.from||"")+" "+(x.details||""))||nm.length>10&&((x.from||"")+" "+(x.details||"")).toLowerCase().includes(nm.toLowerCase())).sort((a,b)=>(b.date||"").localeCompare(a.date||""));
  const open=corr.filter(x=>x.state!=="Completed");const nts=S.notices.filter(n=>normCode(n.entity)===normCode(code)).sort((a,b)=>String(b.sentOn||"").localeCompare(String(a.sentOn||"")));
  const rem=typeof remAll==="function"?remAll().filter(p=>normCode(p.short)===normCode(code)):[];
  const ov=document.createElement("div");ov.className="du-dr";
  ov.innerHTML=`<div class="pn" role="dialog" aria-label="DU profile"><div class="ch"><div><h3>${esc((d&&d.code)||c.code)}</h3><div>${esc(nm)}</div><div class="small muted">${esc([(d&&d.region)||(c&&c.region),(d&&d.grid)||(c&&c.area),d&&d.status&&("NM: "+d.status)].filter(Boolean).join(" · "))}</div></div><button class="btn ghost sm" data-x aria-label="Close">✕</button></div>
   <div class="btns" style="margin-top:10px"><button class="btn sm pri" data-notice>Draft a notice</button><button class="btn sm" data-status>Status reply</button>${C.emails.length?`<button class="btn sm" data-copy>Copy emails</button>`:""}</div>
   <div class="sum"><div><b style="color:var(--green)">${tot.comp||0}</b><span class="small">compliant</span></div><div><b style="color:var(--red)">${tot.iss||0}</b><span class="small">deficient / late / noncompliant</span></div><div><b style="color:var(--sun)">${tot.miss||0}</b><span class="small">no record</span></div><div><b style="color:var(--blue)">${tot.rev||0}</b><span class="small">to review</span></div></div>
   <div class="small muted" style="margin-top:4px">Across the last ${Math.max(...tl.map(x=>x.items.length),0)} periods of ${tl.map(x=>x.r.short||x.r.name).join(", ")}.</div>
   <h4>Filings</h4>${tl.map(({r,items})=>`<div style="margin:8px 0"><b class="small">${esc(r.short||r.name)}</b><div class="tl" style="margin-top:4px">${items.map(x=>`<button data-r="${esc(r.id)}" data-p="${esc(x.p)}" title="${esc(x.s&&x.s.remarks||"")}">${chip(x.p+": "+x.st,x.s?(ST_CLASS[x.st]||"grey"):"none")}</button>`).join("")||'<span class="small">No periods</span>'}</div></div>`).join("")}
   <h4>Open correspondences · ${open.length}</h4>${open.length?open.slice(0,10).map(x=>`<a class="it" style="display:block;padding:6px 0;border-bottom:1px solid var(--line);cursor:pointer" data-corr="${esc(x.id)}"><b>No. ${esc(x.no??"")}</b> · ${esc(fmtDate(x.date))} · ${chip(corrCatOf(x)||"—",{New:"green","For Follow Up":"sun",Dormant:"red"}[corrCatOf(x)]||"grey")}<div class="small">${esc(String(x.details||"").slice(0,160))}</div><div class="small muted">${esc(String(x.assigned||"").replace(/\n/g,", "))}</div></a>`).join(""):`<div class="small">None open.</div>`}${corr.length>open.length?`<div class="small muted" style="margin-top:4px">${corr.length-open.length} completed on record.</div>`:""}
   <h4>Notices sent · ${nts.length}</h4>${nts.length?nts.slice(0,8).map(n=>`<div class="small" style="padding:3px 0">${esc(fmtDate(n.sentOn))} · ${esc(n.kind)} · ${esc(n.reportName||n.report)} ${esc(n.period)}${n.ref?" · "+esc(n.ref):""}</div>`).join(""):`<div class="small">None recorded. Use "Draft a notice", then "Mark selected as sent".</div>`}
   <h4>Contacts</h4><dl class="kv"><dt>Emails</dt><dd>${C.emails.length?C.emails.map(esc).join("<br>"):"—"}</dd><dt>Phones</dt><dd>${(C.phones||[]).map(esc).join(", ")||"—"}</dd>${C.nmStatus?`<dt>NM status</dt><dd>${esc(C.nmStatus)}</dd>`:""}${rem.length?`<dt>REM</dt><dd>${rem.map(p=>esc(p.no+" · "+p.category)).join("<br>")}</dd>`:""}</dl>
   ${C.people.length?C.people.map(p=>`<div class="small" style="margin-top:4px"><b>${esc(p.name||"")}</b>${p.position?", "+esc(p.position):""}${p.email?" · "+esc(p.email):""}${p.phone?" · "+esc(p.phone):""}</div>`).join(""):`<div class="small muted" style="margin-top:6px">Named officers can be added in Stakeholders (organization = ${esc(code)}).</div>`}
  </div>`;
  const close=()=>{ov.remove();document.removeEventListener("keydown",k)};const k=e=>{if(e.key==="Escape"&&!document.querySelector(".ov"))close()};document.addEventListener("keydown",k);
  ov.addEventListener("mousedown",e=>{if(e.target===ov)close()});ov.querySelector("[data-x]").onclick=close;
  ov.querySelectorAll(".tl button").forEach(b=>b.onclick=()=>{const r=S.reports.find(x=>x.id===b.dataset.r);if(r)openSubmission(r,code,b.dataset.p)});
  ov.querySelectorAll("[data-corr]").forEach(a=>a.onclick=()=>{const x=(S.corr||[]).find(y=>y.id===a.dataset.corr);if(x)corrForm(x)});
  ov.querySelector("[data-notice]").onclick=()=>{const r=tl.find(x=>x.items.length&&x.items[0].st!=="Compliant")||tl[0];noticeGen({rep:r&&r.r.id,codes:[code],st:"all"})};
  ov.querySelector("[data-status]").onclick=()=>{close();location.hash="#rr/status";setTimeout(()=>{const i=$("#ds-q");if(i){i.value=code;i.dispatchEvent(new Event("input",{bubbles:true}));i.dispatchEvent(new Event("change",{bubbles:true}))}},120)};
  const cp=ov.querySelector("[data-copy]");if(cp)cp.onclick=()=>copy(C.emails.join("; "),"Emails copied");
  document.body.appendChild(ov)}
window.redDU=openDrawer;
/* open the drawer from DU names across the portal */
document.addEventListener("click",e=>{const t=e.target;if(!(t instanceof Element))return;
  const a=t.closest('[data-act="du"]');if(a){e.preventDefault();e.stopPropagation();openDrawer(a.dataset.a);return}
  const p=t.closest("[data-duprof]");if(p){e.preventDefault();e.stopPropagation();openDrawer(p.dataset.duprof);return}
  const b=t.closest(".mx tbody tr>td:first-child b, #fu-body tr td:first-child b");if(b&&b.textContent.trim()){e.preventDefault();e.stopPropagation();openDrawer(b.textContent.trim())}},true);
const st2=document.createElement("style");st2.textContent=`.mx tbody tr>td:first-child b,#fu-body tr td:first-child b{cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px}`;document.head.appendChild(st2);

/* ---------- buttons in Follow-ups and DU status ---------- */
function wire(){const fd=$("#fu-draft");if(fd&&!$("#fu-batch")){fd.insertAdjacentHTML("afterend",`<button class="btn sm" id="fu-batch" title="One letter per DU, ready to copy, mail-merge or open in Outlook">Batch notices…</button>`);$("#fu-batch").onclick=()=>noticeGen({rep:typeof fuRep!=="undefined"?fuRep:"",per:typeof fuPer!=="undefined"?fuPer:"",st:typeof fuSt!=="undefined"&&fuSt!=="Compliant"?fuSt:"open"})}
  const ds=$("#v-du-status .vh");if(ds&&!$("#ds-batch")){ds.insertAdjacentHTML("beforeend",`<div class="btns"><button class="btn" id="ds-batch">Batch notices…</button></div>`);$("#ds-batch").onclick=()=>{const codes=(typeof dsCodes==="function"?dsCodes():[]).filter(Boolean);noticeGen(codes.length?{codes,st:"all"}:{})}}
  const tbx=$("#v-toolbox");if(tbx&&!tbx.querySelector('[href="#review"]')){const h=[...tbx.querySelectorAll("h3")].find(x=>/^(Team|Reportorial|Compliance)/.test(x.textContent))||tbx.querySelector("h3");const g=h&&h.nextElementSibling;if(g)g.insertAdjacentHTML("afterbegin",`<a class="tool" href="#review"><b>Review queue</b><span>Filings waiting for review, by days since received.</span></a><a class="tool" href="#rr/followup" onclick="setTimeout(()=>redNotices(),300)"><b>Batch notices</b><span>Reminders and deficiency notices for every DU still owing, as emails or a mail-merge CSV.</span></a>`)}}

/* ---------- wiring ---------- */
const _ra=renderAll;renderAll=function(){_ra();try{if(document.querySelector(".ov"))return;wire();renderRQ();myQueue();attnPlus();if($("#corr-load"))corrPlus()}catch(e){console.error(e)}};
let tries=0;const iv=setInterval(()=>{if(typeof db!=="undefined"&&db){clearInterval(iv);try{db.collection("notices").onSnapshot(s=>{S.notices=s.docs.map(d=>({id:d.id,...d.data()}));try{renderRQ()}catch(e){}},e=>console.error("notices",e))}catch(e){console.error(e)}}else if(++tries>120)clearInterval(iv)},500);
window.addEventListener("hashchange",()=>setTimeout(()=>{try{if(location.hash==="#review")renderRQ();if(location.hash==="#corr")corrPlus();if(location.hash==="#overview"||location.hash==="")myQueue()}catch(e){}},50));
try{wire();renderRQ();myQueue();attnPlus()}catch(e){console.error(e)}
if(typeof route==="function")route();
})();
