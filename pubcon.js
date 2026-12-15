/* RED portal: PubCon kit — one page per public consultation with links, QR codes, Notice, Annex B, attendance sheet,
   consolidated comments and the standard checklist. Loaded after plus.js; uses the main script's globals. */
(function(){
"use strict";
const QR_LIB="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js",ZIP_LIB="https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js";
const VENUE="11th Floor Multi-purpose Hall, Energy Regulatory Commission, Exquadra Tower 1 Jade Drive, Ortigas Center, Brgy. San Antonio, Pasig City";
const ATT_VENUE="ERC Multipurpose Hall, 11th Floor, Exquadra Tower, 1 Jade Drive, Ortigas Center, Brgy. San Antonio, Pasig City";
const DEF={division:"Market Operations Service – Renewable Energy Division (MOS-RED)",division_email:"mos.red@erc.ph",records_email:"records@erc.ph",signatory_name:"FRANCIS SATURNINO C. JUAN",signatory_title:"Chairperson and CEO",initials:"MOS-RED:"};
const st=document.createElement("style");st.textContent=`
#v-pubcon .f{margin-top:8px}#v-pubcon input,#v-pubcon select,#v-pubcon textarea{border:1px solid var(--line);border-radius:8px;padding:6px 9px;width:100%;font:inherit;background:#fff}
#v-pubcon h3{margin-top:22px}.pk-ses{display:grid;grid-template-columns:140px 110px 120px 1fr 34px;gap:6px;margin-top:6px}
.pk-qr{display:flex;gap:18px;flex-wrap:wrap;margin-top:10px}.pk-qr figure{margin:0;text-align:center;font-size:12.5px;color:var(--muted)}.pk-qr .q{background:#fff;padding:8px;border:1px solid var(--line);border-radius:8px;width:176px;height:176px;display:grid;place-items:center}
.pk-chk td{vertical-align:top}.pk-chk tr.done td{color:var(--muted);text-decoration:line-through}.pk-chk tr.late td:nth-child(3){color:var(--red);font-weight:600}
.pk-row{display:flex;gap:6px;align-items:end}.pk-row .f{flex:1}
@media (max-width:900px){.pk-ses{grid-template-columns:1fr 1fr}}`;document.head.appendChild(st);

/* ---------- dates ---------- */
const D=v=>v?new Date(v+"T00:00:00"):null,iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const MN=["January","February","March","April","May","June","July","August","September","October","November","December"];
const erc=v=>{const d=D(v);return d?String(d.getDate()).padStart(2,"0")+" "+MN[d.getMonth()]+" "+d.getFullYear():"________"};
const addWD=(v,n)=>{const d=D(v);if(!d)return"";const s=n<0?-1:1;let k=0;while(k<Math.abs(n)){d.setDate(d.getDate()+s);if(d.getDay()%6!==0)k++}return iso(d)};
function joinDates(ss){const ds=ss.map(s=>D(s.date)).filter(Boolean).sort((a,b)=>a-b);if(!ds.length)return"";const same=ds.every(d=>d.getMonth()===ds[0].getMonth()&&d.getFullYear()===ds[0].getFullYear());
  if(ds.length===1)return erc(iso(ds[0]));if(same){const days=ds.map(d=>String(d.getDate()).padStart(2,"0"));return days.slice(0,-1).join(", ")+" and/or "+days.at(-1)+" "+MN[ds[0].getMonth()]+" "+ds[0].getFullYear()}
  return ds.map(d=>erc(iso(d))).slice(0,-1).join(", ")+" and/or "+erc(iso(ds.at(-1)))}

/* ---------- state ---------- */
let sel="",K=null,dirty=false;
const cons=()=>S.cons.slice().sort((a,b)=>String(b.sortDate||b.sessionDate||b.year||"").localeCompare(String(a.sortDate||a.sessionDate||a.year||"")));
const cur=()=>S.cons.find(c=>c.id===sel);
function kitOf(c){const k=JSON.parse(JSON.stringify(c.kit||{}));const o=Object.assign({title:c.title||"",title_caps:"",short_name:"",case_no:c.caseNo||"",approval_date:"",posting_date:"",comment_deadline:c.deadline||"",additional_comments_deadline:"",sessions:[],teams_link:"",registration_form:"",registration_link:safeUrl(c.link)||"",consolidated_comments_link:"",steps:{}},DEF,k);
  if(!o.sessions.length&&c.sessionDate)o.sessions=[{date:c.sessionDate,time:"1:30 P.M.",mode:"hybrid",label:"Public Consultation"}];if(!o.steps)o.steps={};return o}

/* ---------- view ---------- */
VIEWS.push("pubcon");
const sec=document.createElement("section");sec.className="view";sec.id="v-pubcon";
sec.innerHTML=`<div class="vh"><div><h2>PubCon kit</h2><p class="lede">Everything for one public consultation in one page: schedule, Teams and registration links, short link and QR codes, the Notice, the template for comments, the attendance sheet, consolidated comments and the checklist.</p></div>
  <div class="btns"><button class="btn w" id="pk-new">+ New consultation</button><button class="btn pri w" id="pk-save">Save</button></div></div>
 <div class="toolbar"><label class="small">Consultation <select id="pk-sel" style="max-width:min(640px,80vw);width:auto"></select></label> <span class="small muted" id="pk-state"></span></div>
 <div id="pk-body"></div>`;
const foot=document.querySelector("main footer.pg");foot?foot.parentNode.insertBefore(sec,foot):document.querySelector("main").appendChild(sec);
const nav=$("#nav").querySelector('a[data-v="consultations"]');if(nav)nav.insertAdjacentHTML("afterend",`<a href="#pubcon" data-v="pubcon">PubCon kit</a>`);
const F=(k,l,o={})=>`<div class="f"><label>${l}</label><input data-k="${k}" type="${o.type||"text"}" value="${esc(K[k]||"")}" placeholder="${esc(o.ph||"")}"></div>`;

const STEPS=[["Before posting","Draft rules approved for posting by the Commission","approval",0],["","Prepare Notice of Posting, Annex B (Word + Excel), attendance sheet","approval",0],["","Create registration link (MS Forms) and short link","posting",-1],["","Create MS Teams meeting link(s) (virtual / hybrid)","posting",-1],["","Book 11F Multi-purpose Hall + AV support (physical / hybrid)","posting",0],["","Set up comments folder + consolidation sheet in SharePoint","posting",-1],
 ["Posting","Send Notice + Annexes for website / social media posting","posting",0],["","Check the posted page and registration link","posting",1],
 ["Comment period","File every submission into the comments folder","deadline",0],["","Consolidate comments; list stakeholders","deadline",1],["","Save consolidated comments as PDF and upload","deadline",2],["","Send consolidated comments (PDF) to registrants","deadline",3],["","Prepare presentation","first",-2],["","Reminder with venue / meeting link to registrants","first",-1],["","Print attendance sheets (physical)","first",-1],
 ["Consultation day","Attendance sign-in; recording; announce additional-comments deadline","first",0],
 ["After","Upload recording; send link to registrants","last",2],["","Receive additional comments","additional",0],["","Add additional comments + ERC remarks to consolidated file","additional",2],["","File attendance, recording, final consolidated comments","additional",5]];
function anchors(){const ds=K.sessions.map(s=>s.date).filter(Boolean).sort();return{approval:K.approval_date,posting:K.posting_date||(K.approval_date?addWD(K.approval_date,1):""),deadline:K.comment_deadline,first:ds[0]||"",last:ds.at(-1)||"",additional:K.additional_comments_deadline||(ds.length?addWD(ds.at(-1),1):"")}}

function draw(){const c=cur();const body=$("#pk-body");const L=cons();
  $("#pk-sel").innerHTML=L.map(x=>`<option value="${esc(x.id)}" ${x.id===sel?"selected":""}>${esc((x.year?x.year+" · ":"")+x.title)}</option>`).join("");
  if(!c){body.innerHTML=`<div class="card empty">No consultation yet. Click “+ New consultation”.</div>`;return}
  const sesRow=(s,i)=>`<div class="pk-ses" data-i="${i}"><input type="date" data-s="date" value="${esc(s.date||"")}"><input data-s="time" value="${esc(s.time||"")}" placeholder="1:30 P.M."><select data-s="mode">${["physical","virtual","hybrid"].map(m=>`<option ${s.mode===m?"selected":""}>${m}</option>`).join("")}</select><input data-s="label" value="${esc(s.label||"")}" placeholder="Luzon Public Consultation (Physical)"><button class="btn ghost sm" data-sdel title="Remove">✕</button></div>`;
  body.innerHTML=`
  <div class="grid g2">
   <div class="card"><h4>1 · Details</h4>
    ${F("title","Title as written in the Notice (title case)",{ph:"Rules for Electric Vehicle Charging Stations (EVCS)"})}
    ${F("title_caps","Caption in capitals (IN RE: … and Annex B heading)",{ph:"A RESOLUTION ADOPTING THE RULES FOR …"})}
    <div class="grid g2">${F("short_name","Short name",{ph:"EVCS"})}${F("case_no","ERC Case No.",{ph:"2026-___RM"})}</div>
    <div class="grid g2">${F("approval_date","Approved for posting",{type:"date"})}${F("posting_date","Posting date",{type:"date"})}</div>
    <div class="grid g2">${F("comment_deadline","Deadline for comments",{type:"date"})}${F("additional_comments_deadline","Deadline for additional comments",{type:"date"})}</div>
    <div class="f"><label>Sessions (date · time · mode · label)</label><div id="pk-ses">${K.sessions.map(sesRow).join("")}</div><button class="btn sm" id="pk-sadd" style="margin-top:6px;align-self:flex-start">+ Add session</button></div>
    <div class="grid g2">${F("signatory_name","Signatory")}${F("signatory_title","Signatory title")}</div>
    <div class="grid g2">${F("initials","Initials line",{ph:"MOS-RED: JGC/ SOM"})}${F("division_email","Division email")}</div>
   </div>
   <div class="card"><h4>2 · Links and QR codes</h4>
    <div class="pk-row">${F("teams_link","MS Teams meeting link",{ph:"Paste the join link here"})}<button class="btn sm" id="pk-teams" title="Opens Teams with the title and first virtual session filled in">Schedule in Teams</button></div>
    <div class="pk-row">${F("registration_form","Registration form (long link, e.g. MS Forms)",{ph:"https://forms.office.com/…"})}<a class="btn sm" href="https://forms.office.com/" target="_blank" rel="noopener">Open Forms</a></div>
    <div class="pk-row"><div class="f"><label>Short link name</label><input id="pk-alias" value="${esc((K.registration_link.match(/is\.gd\/(.+)$/)||[])[1]||((D(K.comment_deadline)||new Date()).getFullYear()+(K.short_name||"PubCon").replace(/[^A-Za-z0-9]/g,"")+"Registration"))}"></div><button class="btn sm pri" id="pk-short">Make short link</button><a class="btn sm" href="https://app.bitly.com/" target="_blank" rel="noopener" title="Use Bitly instead, then paste the link below">Bitly</a></div>
    ${F("registration_link","Registration short link (goes in the Notice and the QR code)",{ph:"https://is.gd/2026EVCSRegistration or https://bit.ly/…"})}
    ${F("consolidated_comments_link","Consolidated comments link (shared PDF)",{ph:"https://…"})}
    <div class="pk-qr" id="pk-qr"></div>
    <div class="small muted" style="margin-top:8px">The short link is made with is.gd (free, no account). The link works for anyone who has it. For a bit.ly address, make it in Bitly and paste it in the box.</div>
   </div>
  </div>
  <h3>3 · Documents</h3>
  <div class="grid g4">
   <button class="tool" data-pk="notice"><b>Notice (Word)</b><span>Caption, dates, schedule table and registration link, in the office wording.</span></button>
   <button class="tool" data-pk="annexw"><b>Template for comments (Word)</b><span>Annex “B”, three columns.</span></button>
   <button class="tool" data-pk="annexx"><b>Template for comments (Excel)</b><span>Same columns; easiest to consolidate.</span></button>
   <button class="tool" data-pk="attend"><b>Attendance sheet (Word)</b><span>One page per physical or hybrid session.</span></button>
  </div>
  <div class="small muted" style="margin-top:6px">These are plain Word and Excel files in the office wording, without the letterhead or e-signature. Paste them into the official letterhead file, or use “Copy details for Claude” and ask Claude to prepare the full set (letterhead Notice, provision-by-provision template, presentation).</div>
  <div class="btns" style="margin-top:8px"><button class="btn sm" data-pk="json">Copy details for Claude</button><button class="btn sm" data-pk="invite">Copy invitation message</button></div>
  <h3>4 · Consolidated comments</h3>
  <div class="card"><p class="small" style="margin-top:0">Choose every filled-in template you received (Excel or Word). The portal reads the company details and each comment row and builds one workbook: a Comments sheet with an “ERC Remarks” column and a Stakeholders sheet. PDFs and scanned letters are not read; add those by hand.</p>
   <input type="file" id="pk-files" multiple accept=".xlsx,.xls,.docx" style="width:auto"> <button class="btn pri" id="pk-cons">Build consolidated comments (Excel)</button><div class="small" id="pk-cons-log" style="margin-top:8px"></div></div>
  <h3>5 · Checklist</h3>
  <div class="tbl"><table class="pk-chk"><thead><tr><th style="width:36px"></th><th>Task</th><th style="white-space:nowrap">Target date</th></tr></thead><tbody id="pk-chk"></tbody></table></div>
  <div class="small muted" style="margin-top:6px">Target dates count working days (Mon–Fri) from the approval, posting, deadline and session dates above. Holidays are not excluded.</div>`;
  drawChk();drawQR();bind()}
function drawChk(){const A=anchors();const t=today();$("#pk-chk").innerHTML=STEPS.map((s,i)=>{const base=A[s[2]];const d=base?addWD(base,s[3]):"";const done=!!K.steps[i];return `${s[0]?`<tr><td colspan="3" style="background:var(--leaf);font-weight:600">${s[0]}</td></tr>`:""}<tr class="${done?"done":d&&d<t?"late":""}"><td><input type="checkbox" data-step="${i}" ${done?"checked":""} style="width:auto"></td><td>${esc(s[1])}</td><td style="white-space:nowrap">${d?esc(fmtDate(d)):"—"}</td></tr>`}).join("");
  $$("#pk-chk [data-step]").forEach(b=>b.onchange=()=>{K.steps[b.dataset.step]=b.checked?today():"";touch();drawChk()})}
async function drawQR(){const box=$("#pk-qr");if(!box)return;const items=[["Registration",K.registration_link||K.registration_form],["Consolidated comments",K.consolidated_comments_link],["MS Teams meeting",K.teams_link]].filter(x=>safeUrl(x[1]));
  if(!items.length){box.innerHTML=`<span class="small muted">QR codes appear here once a link is filled in.</span>`;return}
  try{await loadScript(QR_LIB)}catch(e){box.innerHTML=`<span class="small">Couldn't load the QR generator. Check the connection and reload.</span>`;return}
  box.innerHTML=items.map((x,i)=>`<figure><div class="q" id="pk-q${i}"></div><figcaption>${esc(x[0])}<br><a href="#" data-qdl="${i}" data-n="${esc(x[0])}">Download PNG</a></figcaption></figure>`).join("");
  items.forEach((x,i)=>new QRCode($("#pk-q"+i),{text:x[1],width:160,height:160,correctLevel:QRCode.CorrectLevel.M}));
  $$("#pk-qr [data-qdl]").forEach(a=>a.onclick=e=>{e.preventDefault();const src=items[+a.dataset.qdl][1];const tmp=document.createElement("div");new QRCode(tmp,{text:src,width:1024,height:1024,correctLevel:QRCode.CorrectLevel.M});setTimeout(()=>{const cv=tmp.querySelector("canvas");const out=document.createElement("canvas");out.width=out.height=1144;const g=out.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,1144,1144);g.drawImage(cv,60,60);out.toBlob(async b=>{const ns=await claude.use("downloads");ns.save({filename:`QR ${a.dataset.n} ${K.short_name||""}.png`.replace(/\s+/g," "),data:b})})},60)})}
const touch=()=>{dirty=true;$("#pk-state").textContent="Unsaved changes"};
function bind(){
  $$("#pk-body [data-k]").forEach(i=>i.oninput=()=>{K[i.dataset.k]=i.value.trim();touch();if(/link|form/.test(i.dataset.k)){clearTimeout(bind.t);bind.t=setTimeout(drawQR,500)}if(/date|deadline/.test(i.dataset.k))drawChk()});
  const ses=$("#pk-ses");ses.oninput=ses.onchange=e=>{const row=e.target.closest("[data-i]");if(!row||!e.target.dataset.s)return;K.sessions[+row.dataset.i][e.target.dataset.s]=e.target.value;touch();drawChk()};
  ses.onclick=e=>{if(e.target.closest("[data-sdel]")){K.sessions.splice(+e.target.closest("[data-i]").dataset.i,1);touch();draw()}};
  $("#pk-sadd").onclick=()=>{K.sessions.push({date:"",time:"1:30 P.M.",mode:"physical",label:""});touch();draw()};
  $("#pk-teams").onclick=()=>{const s=K.sessions.find(x=>x.mode!=="physical"&&x.date)||K.sessions.find(x=>x.date);let q="subject="+encodeURIComponent("Public Consultation: "+(K.title||""));if(s){const m=String(s.time||"").match(/(\d{1,2})[:.](\d{2})\s*([AP])/i);let h=m?+m[1]%12+(/p/i.test(m[3])?12:0):13,mi=m?m[2]:"30";const p=n=>String(n).padStart(2,"0");q+="&startTime="+encodeURIComponent(`${s.date}T${p(h)}:${mi}:00+08:00`)+"&endTime="+encodeURIComponent(`${s.date}T${p(Math.min(23,h+3))}:${mi}:00+08:00`)}
   q+="&content="+encodeURIComponent("Public consultation on the draft "+(K.title||"")+". Comments: "+K.records_email+", copy "+K.division_email+".");window.open("https://teams.microsoft.com/l/meeting/new?"+q,"_blank","noopener");toast("Teams opens in a new tab. Save the meeting there, then paste its join link here.",7000)};
  $("#pk-short").onclick=async()=>{const long=K.registration_form;if(!safeUrl(long)){toast("Paste the registration form link first.");return}const alias=$("#pk-alias").value.trim().replace(/[^A-Za-z0-9_]/g,"");const b=$("#pk-short");b.disabled=true;b.textContent="Making…";
   try{const r=await fetch("https://is.gd/create.php?format=json&url="+encodeURIComponent(long)+(alias?"&shorturl="+encodeURIComponent(alias):""));const j=await r.json();if(j.shorturl){K.registration_link=j.shorturl;touch();draw();toast("Short link ready: "+j.shorturl,6000)}else toast((j.errormessage||"Couldn't make the short link")+". Try another name.",7000)}catch(e){toast("Couldn't reach is.gd. Use Bitly and paste the link instead.",6000)}b.disabled=false;b.textContent="Make short link"};
  $$("#pk-body [data-pk]").forEach(b=>b.onclick=()=>DOCS[b.dataset.pk]().catch(e=>toast("Couldn't prepare it: "+(e.message||e))));
  $("#pk-cons").onclick=()=>consolidate().catch(e=>{$("#pk-cons-log").textContent="Couldn't build it: "+(e.message||e)})}
async function saveKit(){const c=cur();if(!c)return;const{id,...rest}=c;const ds=K.sessions.map(s=>s.date).filter(Boolean).sort();
  const sessions=K.sessions.filter(s=>s.date).map(s=>`${erc(s.date)}${s.time?", "+s.time:""} — ${s.label||s.mode}`);
  await save("consultations",c.id,{...rest,kit:K,caseNo:K.case_no||rest.caseNo||"",deadline:K.comment_deadline||rest.deadline||"",sessionDate:ds[0]||rest.sessionDate||"",sessions:sessions.length?sessions:(rest.sessions||[]),link:safeUrl(K.registration_link)||rest.link||"",posted:K.posting_date?erc(K.posting_date):(rest.posted||""),sortDate:ds[0]||K.comment_deadline||rest.sortDate||String(rest.year||"")});
  dirty=false;$("#pk-state").textContent="Saved";toast("Saved")}
function pick(id){sel=id;try{localStorage.setItem("red-pk",id)}catch(e){}const c=cur();K=c?kitOf(c):null;dirty=false;$("#pk-state").textContent="";draw()}
$("#pk-sel").onchange=e=>{if(dirty&&!confirmLeave())return draw();pick(e.target.value)};
const confirmLeave=()=>true;
$("#pk-save").onclick=()=>saveKit().catch(e=>toast(e.message||String(e)));
$("#pk-new").onclick=()=>{const before=new Set(S.cons.map(c=>c.id));editCons(null);const t=setInterval(()=>{const n=S.cons.find(c=>!before.has(c.id));if(n){clearInterval(t);pick(n.id)}},800);setTimeout(()=>clearInterval(t),180000)};
function open(){if(!sel||!cur()){let id="";try{id=localStorage.getItem("red-pk")||""}catch(e){}const L=cons();const up=L.filter(c=>!/concluded/i.test(c.status||"")).at(-1);pick(S.cons.find(c=>c.id===id)?id:(up||L[0]||{}).id||"")}else if(!dirty){K=kitOf(cur());draw()}}
window.addEventListener("hashchange",()=>{if(location.hash==="#pubcon")open()});
window.redOpenPubcon=id=>{if(id)pick(id);location.hash="#pubcon"};

/* ---------- documents ---------- */
const saveBlob=async(blob,name)=>{const ns=await claude.use("downloads");await ns.save({filename:name,data:blob})};
const wordDoc=(html,land)=>new Blob(["﻿",`<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><style>@page{size:${land?"13in 8.5in":"8.5in 13in"};margin:1in 1.3in 1in 1.3in}body{font-family:Georgia,serif;font-size:11pt;line-height:1.25}p{margin:0 0 10pt;text-align:justify}table{border-collapse:collapse;width:100%}td,th{font-family:Georgia,serif;font-size:11pt;vertical-align:top}.b td,.b th{border:1pt solid #000;padding:5pt 6pt}.c{text-align:center}</style></head><body>${html}</body></html>`],{type:"application/msword"});
const tt=()=>esc(K.title||"________");const caps=()=>esc(K.title_caps||(K.title||"").toUpperCase()||"________");
const fname=s=>s.replace(/[\\/:*?"<>|]+/g," ").replace(/\s+/g," ").trim();
const yr=()=>(D(K.posting_date||K.comment_deadline||K.approval_date)||new Date()).getFullYear();
const DOCS={
 notice:async()=>{const ss=K.sessions.filter(s=>s.date);const rows=[`<tr><td>${erc(K.comment_deadline)}</td><td>Deadline for submission of Comments</td></tr>`,...ss.map(s=>`<tr><td>${erc(s.date)}<br>(${esc(s.time||"")}${s.mode!=="virtual"?", "+esc(s.venue||VENUE):""})</td><td>${esc(s.label||(s.mode==="virtual"?"Public Consultation (Online)":"Public Consultation (Physical)"))}</td></tr>`)].join("");
  const html=`<p class="c" style="text-align:center">Republic of the Philippines<br><b>ENERGY REGULATORY COMMISSION</b><br>Pasig City</p><br>
  <table><tr><td style="width:55%"><b>IN RE: ${caps()}</b></td><td></td></tr><tr><td></td><td><b>ERC CASE NO. ${esc(K.case_no||"____-___RM")}</b></td></tr><tr><td>x------------------------------------------x</td><td></td></tr></table><br>
  <p class="c" style="text-align:center;font-size:14pt"><b>NOTICE</b></p><p><b>TO ALL INTERESTED PARTIES:</b></p>
  <p style="text-indent:.5in">Notice is hereby given that, on ${erc(K.approval_date)}, the Commission approved for posting on its official website and social media platforms the draft <i>${tt()}</i>, attached as <b>Annex “A.”</b></p>
  <p style="text-indent:.5in">All interested parties may submit their comments using the prescribed template for comments, attached as <b>Annex “B,”</b> on or before <b>${erc(K.comment_deadline)}</b>. Electronic copies must be officially filed at the Commission’s Central Records Division at <u>${esc(K.records_email)}</u>, and a copy must be furnished to the ${esc(K.division)} through <u>${esc(K.division_email)}</u>.</p>
  <p style="text-indent:.5in">The public consultation on the draft <i>${tt()}</i> will be conducted on the dates indicated below:</p>
  <table class="b"><tr><th>Date and Time</th><th>Particulars</th></tr>${rows}</table><br>
  <p style="text-indent:.5in">All interested stakeholders who intend to join the ${esc(joinDates(ss)||"________")} scheduled public consultation${ss.length>1?"s":""} must register using this link: <u>${esc(K.registration_link||"________")}</u> to access the MS Teams link, copies of the recorded videos of the physical and virtual public consultations, and the list of submitted comments.</p>
  <p style="text-indent:.5in">All comments received by the Commission within the prescribed period shall form part of the records of this rule-making proceeding and shall be considered in finalizing the draft <i>${tt()}</i>.</p>
  <p style="text-indent:.5in">Pasig City.</p><br>
  <table><tr><td style="width:50%"></td><td class="c" style="text-align:center">FOR AND BY AUTHORITY OF COMMISSION:<br><br><br><br><b>${esc(K.signatory_name)}</b><br>${esc(K.signatory_title)}</td></tr></table><br><p style="font-size:8pt">${esc(K.initials||"")}</p>`;
  await saveBlob(wordDoc(html),fname(`Notice of Posting ${yr()} ${K.short_name||""}.doc`))},
 annexw:async()=>{const html=`<p style="text-align:right"><b>Annex “B”</b></p><p class="c" style="text-align:center"><b>${caps()}</b></p><p>Company:</p><p>Office Address:</p><p>Email Address:</p>
  <table class="b"><tr><th style="width:20%">Page/ Section Number</th><th style="width:40%">Discussion of Comment(s) and/or Questions for Clarification</th><th>Comment/s and Suggestion/s</th></tr>${"<tr><td>&nbsp;<br>&nbsp;</td><td></td><td></td></tr>".repeat(8)}</table>`;
  await saveBlob(wordDoc(html,true),fname(`Annex B - Template for Comments ${K.short_name||""}.doc`))},
 annexx:async()=>{await loadScript(LIB.xlsx);const rows=[[K.title_caps||(K.title||"").toUpperCase()],["Company:"],["Office Address:"],["Email Address:"],["Page/ Section Number","Discussion of Comment(s) and/or Questions for Clarification","Comment/s and Suggestion/s"]];for(let i=0;i<25;i++)rows.push(["","",""]);
  const ws=XLSX.utils.aoa_to_sheet(rows);ws["!cols"]=[{wch:28},{wch:60},{wch:60}];ws["!merges"]=[{s:{r:0,c:0},e:{r:0,c:2}}];const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,"Comments");
  await saveBlob(new Blob([XLSX.write(wb,{bookType:"xlsx",type:"array"})],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),fname(`${K.short_name||"PubCon"} Template for Comments.xlsx`))},
 attend:async()=>{const ss=K.sessions.filter(s=>s.date&&s.mode!=="virtual");if(!ss.length){toast("No physical or hybrid session with a date yet.");return}
  const page=s=>`<p class="c" style="text-align:center"><b>${tt()}</b><br>${esc(s.venue||ATT_VENUE)}</p><p><b>Date: ${erc(s.date)}</b>${s.label?" · "+esc(s.label):""}</p><table class="b"><tr><th style="width:4%">No.</th><th>Name</th><th>Company</th><th>Position</th><th>Contact No.</th><th>Email address</th></tr>${Array.from({length:22},(_, i)=>`<tr><td>${i+1}</td><td>&nbsp;</td><td></td><td></td><td></td><td></td></tr>`).join("")}</table>`;
  await saveBlob(wordDoc(ss.map(page).join(`<br clear="all" style="page-break-before:always">`),true),fname(`${yr()} ${K.short_name||"PubCon"} attendance.doc`))},
 json:async()=>{const o={title:K.title,title_caps:K.title_caps,short_name:K.short_name,case_no:K.case_no,approval_date:K.approval_date,posting_date:K.posting_date,comment_deadline:K.comment_deadline,sessions:K.sessions,presentation_date:(K.sessions.map(s=>s.date).filter(Boolean).sort()[0]||""),additional_comments_deadline:K.additional_comments_deadline,registration_link:K.registration_link,consolidated_comments_link:K.consolidated_comments_link,records_email:K.records_email,division:K.division,division_email:K.division_email,initials:K.initials,signatory_name:K.signatory_name,signatory_title:K.signatory_title};
  await navigator.clipboard.writeText("Prepare the pubcon documents.\n\n"+JSON.stringify(o,null,2));toast("Copied. Paste it to Claude with the draft rules attached.",6000)},
 invite:async()=>{const ss=K.sessions.filter(s=>s.date);const t=`PUBLIC CONSULTATION\n${K.title||""}${K.case_no?"\nERC Case No. "+K.case_no:""}\n\n${ss.map(s=>`• ${erc(s.date)}${s.time?", "+s.time:""} — ${s.label||s.mode}${s.mode!=="virtual"?"\n  "+(s.venue||VENUE):""}`).join("\n")}\n\nDeadline for comments: ${erc(K.comment_deadline)}\nSend comments to ${K.records_email}, copy ${K.division_email}.\n\nRegister here: ${K.registration_link||K.registration_form||"________"}${K.consolidated_comments_link?"\nConsolidated comments: "+K.consolidated_comments_link:""}`;
  await navigator.clipboard.writeText(t);toast("Invitation text copied")}};

/* ---------- consolidate comment templates ---------- */
const clean=s=>String(s==null?"":s).replace(/ /g," ").replace(/[ \t]+/g," ").trim();
function parseRows(rows,file){const o={file,company:"",address:"",email:"",comments:[]};let head=-1;
  rows.forEach((r,i)=>{const a=clean(r[0]);const rest=r.slice(1).map(clean).filter(Boolean).join(" ");const m=a.match(/^(company|office address|e-?mail address)\s*:?\s*(.*)$/i);
   if(m&&head<0){const v=clean(m[2])||rest;const k=/^company/i.test(m[1])?"company":/^office/i.test(m[1])?"address":"email";if(v&&!o[k])o[k]=v}
   if(head<0&&/page.*section|section number/i.test(a))head=i});
  rows.slice(head+1).forEach(r=>{const a=clean(r[0]),b=clean(r[1]),c=clean(r[2]);if(head<0&&/^(company|office|e-?mail)/i.test(a))return;if(b||c)o.comments.push({ref:a,disc:b,sugg:c})});
  if(!o.company)o.company=file.replace(/\.[^.]+$/,"");return o}
async function parseFile(f){const ext=f.name.split(".").pop().toLowerCase();
  if(ext==="docx"){await loadScript(ZIP_LIB);const z=await JSZip.loadAsync(await f.arrayBuffer());const xml=await z.file("word/document.xml").async("string");const doc=new DOMParser().parseFromString(xml,"application/xml");const W="http://schemas.openxmlformats.org/wordprocessingml/2006/main";
   const txt=n=>[...n.getElementsByTagNameNS(W,"p")].map(p=>[...p.getElementsByTagNameNS(W,"t")].map(t=>t.textContent).join("")).join("\n");
   const body=doc.getElementsByTagNameNS(W,"body")[0];const rows=[];[...body.children].forEach(n=>{if(n.localName==="p"){const t=[...n.getElementsByTagNameNS(W,"t")].map(x=>x.textContent).join("");if(clean(t))rows.push([t])}else if(n.localName==="tbl"){[...n.getElementsByTagNameNS(W,"tr")].forEach(tr=>{const cells=[...tr.children].filter(c=>c.localName==="tc").map(txt);rows.push(cells)})}});
   return parseRows(rows,f.name)}
  await loadScript(LIB.xlsx);const wb=XLSX.read(await f.arrayBuffer(),{type:"array"});const ws=wb.Sheets[wb.SheetNames.find(n=>/comment/i.test(n))||wb.SheetNames[0]];return parseRows(XLSX.utils.sheet_to_json(ws,{header:1,defval:""}),f.name)}
async function consolidate(){const files=[...$("#pk-files").files];const log=$("#pk-cons-log");if(!files.length){log.textContent="Choose the filled-in templates first.";return}
  log.textContent="Reading "+files.length+" file(s)…";const subs=[],bad=[];for(const f of files){try{const s=await parseFile(f);(s.comments.length?subs:bad).push(s.comments.length?s:f.name+" (no comment rows found)")}catch(e){bad.push(f.name+" ("+(e.message||e)+")")}}
  if(!subs.length){log.textContent="No comments could be read. "+bad.join("; ");return}
  await loadScript(LIB.xlsx);const rows=[[K.title_caps||(K.title||"").toUpperCase()],["CONSOLIDATED COMMENTS"+(K.comment_deadline?" (deadline "+erc(K.comment_deadline)+")":"")],[],["No.","Page/ Section Number","Stakeholder","Discussion of Comment(s) and/or Questions for Clarification","Comment/s and Suggestion/s","ERC Remarks"]];
  let n=0;subs.forEach(s=>s.comments.forEach(c=>rows.push([++n,c.ref,s.company,c.disc,c.sugg,""])));
  const ws=XLSX.utils.aoa_to_sheet(rows);ws["!cols"]=[{wch:5},{wch:24},{wch:26},{wch:60},{wch:60},{wch:40}];ws["!merges"]=[{s:{r:0,c:0},e:{r:0,c:5}},{s:{r:1,c:0},e:{r:1,c:5}}];
  const ws2=XLSX.utils.aoa_to_sheet([["No.","Company","Office Address","Email Address","Comments","File"],...subs.map((s,i)=>[i+1,s.company,s.address,s.email,s.comments.length,s.file])]);ws2["!cols"]=[{wch:5},{wch:40},{wch:50},{wch:32},{wch:10},{wch:40}];
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,"Comments");XLSX.utils.book_append_sheet(wb,ws2,"Stakeholders");
  await saveBlob(new Blob([XLSX.write(wb,{bookType:"xlsx",type:"array"})],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),fname(`Consolidated Comments ${K.short_name||""}.xlsx`));
  log.innerHTML=`Built: <b>${n}</b> comments from <b>${subs.length}</b> stakeholder${subs.length===1?"":"s"}.${bad.length?" Not read: "+bad.map(esc).join("; ")+".":""} Check the workbook against the originals before sending it out.`}

/* consultations page: a kit button on every card */
const _rc=renderCons;renderCons=function(){_rc();$$("#cons-list .card[data-id]").forEach(cd=>{if(cd.querySelector("[data-kit]"))return;const b=document.createElement("button");b.className="btn sm";b.dataset.kit=1;b.textContent="Open PubCon kit";b.style.marginTop="10px";b.onclick=e=>{e.stopPropagation();window.redOpenPubcon(cd.dataset.id)};cd.appendChild(b)})};
const _ra=renderAll;renderAll=function(){_ra();if(location.hash==="#pubcon"&&!dirty&&!document.activeElement.closest("#pk-body"))open()};
try{renderCons()}catch(e){}
route();if(location.hash==="#pubcon")open();
})();
