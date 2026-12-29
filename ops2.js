/* RED portal: notice badges, correspondence bulk close/reassign, rule-making milestones and blockers,
   bottleneck alerts, and Ask RED briefings and drafts. Loaded after ops.js; uses the main script's globals. */
(function(){
"use strict";
const DAY=864e5,todayD=()=>new Date(today()+"T00:00:00");
const days=d=>{const x=String(d||"").slice(0,10);return /^\d{4}-\d\d-\d\d$/.test(x)?Math.round((todayD()-new Date(x+"T00:00:00"))/DAY):null};
const copy=async(t,m)=>{try{await navigator.clipboard.writeText(t);toast(m||"Copied")}catch(e){toast("Couldn't copy")}};
async function download(name,blob){try{const ns=await claude.use("downloads");await ns.save({filename:name,data:blob})}catch(e){const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>a.remove(),1500)}}
const wordDoc=(title,html)=>new Blob(["\ufeff",`<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><style>@page{size:8.5in 13in;margin:1in}body{font-family:Georgia,serif;font-size:11pt}h1{font-size:15pt}h2{font-size:12.5pt;margin-top:14pt}table{border-collapse:collapse;width:100%}td,th{border:1pt solid #000;padding:4pt 6pt;font-size:10.5pt;text-align:left}</style></head><body><p style="text-align:center">Energy Regulatory Commission<br>Market Operations Service<br><b>RENEWABLE ENERGY DIVISION</b></p><h1>${esc(title)}</h1>${html}<p style="font-size:9pt">Generated from the RED portal on ${esc(fmtDate(today()))}</p></body></html>`],{type:"application/msword"});
const st=document.createElement("style");st.textContent=`
.nt-b{font-size:11px;margin-left:3px}.corr-bulk{display:none;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px}
.prog.edit i{cursor:pointer}.ms-line{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}
.brief{border:1px solid var(--line);border-radius:var(--r);padding:14px 16px;background:var(--panel);margin-bottom:12px}.brief h3{margin:0 0 4px}.brief h4{margin:12px 0 4px;font-size:13.5px}.brief p,.brief li{font-size:13.5px;line-height:1.5}.brief ul{margin:4px 0 4px 18px;padding:0}`;document.head.appendChild(st);

/* ======================= notice badges ======================= */
const ntFor=(rep,code,per)=>(S.notices||[]).filter(n=>n.report===rep&&normCode(n.entity)===normCode(code)&&(!per||n.period===per)).sort((a,b)=>String(b.sentOn).localeCompare(String(a.sentOn)));
function badges(){const rid=typeof rrSel!=="undefined"?rrSel:"";if(!rid||!S.notices||!S.notices.length)return;
  $$("#rr-body td.cell[data-e]").forEach(td=>{if(td.querySelector(".nt-b"))return;const L=ntFor(rid,td.dataset.e,td.dataset.p);if(!L.length)return;const s=document.createElement("span");s.className="nt-b";s.textContent="✉"+(L.length>1?L.length:"");s.title=L.map(n=>`${n.kind} sent ${fmtDate(n.sentOn)}${n.ref?" · "+n.ref:""}`).join("\n");td.firstElementChild?td.firstElementChild.after(s):td.prepend(s)})}
function fuBadges(){if(typeof fuRep==="undefined")return;$$("#fu-body tr[data-du]").forEach(tr=>{const td=tr.cells[1];if(!td||td.querySelector(".nt-b"))return;const L=ntFor(fuRep,tr.dataset.du,fuPer);const s=document.createElement("div");s.className="nt-b small "+(L.length?"":"muted");s.textContent=L.length?`✉ ${L[0].kind}, ${fmtDate(L[0].sentOn)}${L.length>1?` (+${L.length-1})`:""}`:"No notice yet";td.appendChild(s)})}
if(typeof renderReports==="function"){const _r=renderReports;renderReports=function(){_r.apply(this,arguments);try{badges()}catch(e){}}}
if(typeof renderDU==="function"){const _d=renderDU;renderDU=function(){_d.apply(this,arguments);try{fuBadges()}catch(e){}}}

/* ======================= correspondences: bulk close / archive / reassign ======================= */
const cSel=new Set();
function corrBulk(){const body=$("#corr-body");if(!body)return;const thr=body.closest("table").querySelector("thead tr");
  if(thr&&!thr.querySelector("[data-cb]"))thr.insertAdjacentHTML("afterbegin",`<th class="w" data-cb style="width:28px"><input type="checkbox" id="cb-all" aria-label="Select all shown"></th>`);
  body.querySelectorAll("tr[data-id]").forEach(tr=>{if(tr.querySelector("[data-cbx]"))return;tr.insertAdjacentHTML("afterbegin",`<td class="w" data-cbx><input type="checkbox" ${cSel.has(tr.dataset.id)?"checked":""} aria-label="Select"></td>`);
    const td=tr.firstElementChild;td.addEventListener("click",e=>e.stopPropagation());td.querySelector("input").onchange=e=>{e.target.checked?cSel.add(tr.dataset.id):cSel.delete(tr.dataset.id);bar()}});
  body.querySelectorAll("tr:not([data-id]) td[colspan]").forEach(td=>td.colSpan=12);
  let b=$("#corr-bulk");if(!b){body.closest(".tbl").insertAdjacentHTML("beforebegin",`<div class="callout w corr-bulk" id="corr-bulk"><b id="cb-n"></b><button class="btn sm pri" data-a="close">Close with a note…</button><button class="btn sm" data-a="archive">Archive as resolved offline…</button><button class="btn sm" data-a="reassign">Reassign…</button><button class="btn sm ghost" data-a="clear">Clear selection</button></div>`);b=$("#corr-bulk");b.querySelectorAll("[data-a]").forEach(x=>x.onclick=()=>act(x.dataset.a))}
  const all=$("#cb-all");const ids=[...body.querySelectorAll("tr[data-id]")].map(t=>t.dataset.id);all.checked=ids.length&&ids.every(i=>cSel.has(i));
  all.onchange=()=>{ids.forEach(i=>all.checked?cSel.add(i):cSel.delete(i));body.querySelectorAll("[data-cbx] input").forEach(c=>c.checked=all.checked);bar()};bar()}
function bar(){const b=$("#corr-bulk");if(!b)return;b.style.display=cSel.size?"flex":"none";$("#cb-n").textContent=`${cSel.size} selected`}
function act(a){if(a==="clear"){cSel.clear();renderCorr();return}if(!canWrite){toast("View only.");return}const L=(S.corr||[]).filter(c=>cSel.has(c.id));if(!L.length)return;
  const ppl=(()=>{const m=new Map();(S.corr||[]).forEach(c=>String(c.assigned||"").split(/\n|;|\//).forEach(x=>{x=x.replace(/^Alternate:\s*/i,"").trim();if(x)m.set(x.toLowerCase(),x)}));return[...m.values()].sort()})();
  const title=a==="reassign"?`Reassign ${L.length} correspondence${L.length===1?"":"s"}`:a==="archive"?`Archive ${L.length} as resolved offline`:`Close ${L.length} correspondence${L.length===1?"":"s"}`;
  const html=a==="reassign"?`<div class="f"><label>Assign to</label><input id="ca-to" list="ca-dl" style="width:100%" placeholder="Name"><datalist id="ca-dl">${ppl.map(p=>`<option value="${esc(p)}">`).join("")}</datalist></div><label class="small" style="display:flex;gap:6px"><input type="checkbox" id="ca-keep"> Keep the current assignee as alternate</label><div class="f"><label>Note (optional)</label><input id="ca-note" style="width:100%"></div>`
    :`<div class="f"><label>Resolution note</label><textarea id="ca-note" rows="3" style="width:100%">${a==="archive"?"Resolved outside the portal; archived during clean-up.":""}</textarea></div><div class="f"><label>Date completed</label><input type="date" id="ca-date" value="${today()}"></div>`;
  openDialog({title,html:`<p class="small">${L.slice(0,10).map(c=>`No. ${esc(c.no??"")} · ${esc(String(c.from||"").split("\n")[0].slice(0,50))}`).join("<br>")}${L.length>10?`<br>and ${L.length-10} more`:""}</p>`+html+`<span class="hint">Each change is recorded in Change history and can be reversed by editing the item.</span>`,
    footer:`<div></div><div class="btns"><button class="btn" data-cancel>Cancel</button><button class="btn pri" data-ok>${a==="reassign"?"Reassign":a==="archive"?"Archive":"Close"}</button></div>`,
    onMount(ov,close){ov.querySelector("[data-cancel]").onclick=close;ov.querySelector("[data-ok]").onclick=async()=>{const k=ov.querySelector("[data-ok]");const note=(ov.querySelector("#ca-note").value||"").trim();
      if(a==="close"&&!note){toast("Add a resolution note");return}const to=a==="reassign"?ov.querySelector("#ca-to").value.trim():"";if(a==="reassign"&&!to){toast("Who should it go to?");return}
      k.disabled=true;let n=0;try{for(const c of L){const {id,...rest}=c;const d=a==="reassign"?today():(ov.querySelector("#ca-date").value||today());
          const line=`${d}: ${a==="reassign"?"Reassigned to "+to+(note?" — "+note:""):(a==="archive"?"Archived — ":"Closed — ")+note}`;
          const upd={...rest,status:(rest.status?rest.status+"\n":"")+line,lastTouch:d};
          if(a==="reassign")upd.assigned=ov.querySelector("#ca-keep").checked&&rest.assigned?to+"\nAlternate: "+String(rest.assigned).split("\n")[0]:to;else{upd.state="Completed";upd.dateEnded=d;if(a==="archive")upd.archived=true}
          await save("correspondence",id,upd);n++;k.textContent=`Saving ${n}/${L.length}…`}
        toast(`${n} updated`);cSel.clear();close();renderCorr()}catch(e){toast(`Stopped after ${n}: ${e.message||e}`);k.disabled=false}}}})}
if(typeof renderCorr==="function"){const _c=renderCorr;renderCorr=function(){_c.apply(this,arguments);try{corrBulk()}catch(e){console.error(e)}}}

/* ======================= rule-making milestones and blockers ======================= */
const BLOCK=["Awaiting Legal Service review","Awaiting Commission deliberation schedule","Awaiting stakeholder data or comments","Awaiting DOE input or policy","Awaiting internal (MOS) review","Other"];
const msOf=r=>r.ms||{};
function msDialog(r,stg){const M=msOf(r)[stg]||{};const cur=r.stage||1;const name=STAGES[stg-1][0];
  openDialog({title:`${name} — ${String(r.title).slice(0,70)}`,html:`<p class="small">${esc(STAGES[stg-1][1])}. ${stg<cur?"Done.":stg===cur?"Current stage.":"Upcoming."}</p>
   <div class="ops-row" style="display:flex;gap:10px;flex-wrap:wrap"><div class="f"><label>Target date</label><input type="date" id="ms-t" value="${esc(M.target||(stg===cur?r.target||"":""))}"></div><div class="f"><label>Date started</label><input type="date" id="ms-s" value="${esc(M.start||"")}"></div><div class="f"><label>Date completed</label><input type="date" id="ms-d" value="${esc(M.done||"")}"></div></div>
   <div class="f"><label>Lead for this stage</label><input id="ms-l" value="${esc(M.lead||r.lead||"")}" style="width:100%"></div>
   <div class="f"><label>Blocker</label><select id="ms-b" style="width:100%"><option value="">None</option>${BLOCK.map(b=>`<option ${M.blocker===b?"selected":""}>${esc(b)}</option>`).join("")}</select></div>
   <div class="f"><label>Notes</label><textarea id="ms-n" rows="3" style="width:100%">${esc(M.note||"")}</textarea></div>`,
   footer:`<div>${stg!==cur&&stg<8?`<button class="btn" data-move>Move the rule to this stage</button>`:stg===8&&cur<8?`<button class="btn" data-move>Mark promulgated…</button>`:""}</div><div class="btns"><button class="btn" data-cancel>Cancel</button><button class="btn pri" data-ok>Save</button></div>`,
   onMount(ov,close){const q=s=>ov.querySelector(s);q("[data-cancel]").onclick=close;
    const val=()=>({target:q("#ms-t").value,start:q("#ms-s").value,done:q("#ms-d").value,lead:q("#ms-l").value.trim(),blocker:q("#ms-b").value,note:q("#ms-n").value.trim()});
    const put=async(extra)=>{const{id,...rest}=r;const ms={...msOf(r),[stg]:val()};const upd={...rest,ms,...extra};if(stg===(extra&&extra.stage||cur)&&ms[stg].target)upd.target=ms[stg].target;upd.blocker=(ms[upd.stage||cur]||{}).blocker||"";await save("rules",id,upd)};
    q("[data-ok]").onclick=async()=>{if(!canWrite){toast("View only.");return}try{await put();toast("Saved");close()}catch(e){toast(e.message||String(e))}};
    const mv=q("[data-move]");if(mv)mv.onclick=async()=>{if(!canWrite)return;if(stg===8){close();promulgateFlow(r);return}
      try{const ms={...msOf(r)};if(stg>cur)ms[cur]={...(ms[cur]||{}),done:(ms[cur]||{}).done||today()};const v=val();if(!v.start)v.start=today();ms[stg]=v;const{id,...rest}=r;await save("rules",id,{...rest,ms,stage:stg,target:v.target||rest.target,blocker:v.blocker||""});toast("Moved to "+STAGES[stg-1][0]);close()}catch(e){toast(e.message||String(e))}}}})}
const _bp=typeof bindProg==="function"?bindProg:null;
bindProg=function(scope){$$(scope+" .prog").forEach(p=>{const r=S.rules.find(x=>x.id===p.dataset.prog);if(!r)return;const M=msOf(r);
  p.querySelectorAll("i").forEach(i=>{const s=+i.dataset.s;const m=M[s]||{};const late=m.target&&!m.done&&m.target<today()&&s>=(r.stage||1);i.title=`${STAGES[s-1][0]}${m.target?" · target "+fmtDate(m.target):""}${m.done?" · done "+fmtDate(m.done):""}${m.lead?" · "+m.lead:""}${m.blocker?" · blocked: "+m.blocker:""}`;if(late)i.style.outline="2px solid var(--red)";if(m.blocker&&s===(r.stage||1))i.style.boxShadow="inset 0 -3px 0 var(--red)";
    i.onclick=e=>{e.stopPropagation();msDialog(r,s)}})})};
function pendPlus(){$$("#pend-list .card").forEach(card=>{const b=card.querySelector("[data-ed]");if(!b||card.querySelector(".ms-line"))return;const r=S.rules.find(x=>x.id===b.dataset.ed);if(!r)return;const M=msOf(r),cur=r.stage||1,m=M[cur]||{};
  const inStage=days(m.start);const bits=[];if(r.blocker||m.blocker)bits.push(chip("Blocked: "+(m.blocker||r.blocker),"red"));const tg=m.target||r.target;if(tg&&tg<today())bits.push(chip(`${days(tg)} days past target`,"red"));else if(tg)bits.push(chip(`target ${fmtDate(tg)}`,"blue"));
  if(inStage!=null)bits.push(chip(`${inStage} days in ${STAGES[cur-1][0]}`,inStage>90?"red":inStage>45?"sun":"grey"));
  const prog=card.querySelector(".prog");const html=`<div class="ms-line">${bits.join("")}<span class="small muted">Click a stage for its target, lead and blocker.</span></div>`;prog?prog.insertAdjacentHTML("afterend",html):card.insertAdjacentHTML("beforeend",html)})}
if(typeof renderPending==="function"){const _p=renderPending;renderPending=function(){_p.apply(this,arguments);try{bindProg("#pend-list");pendPlus()}catch(e){console.error(e)}}}

/* ======================= bottleneck alerts in Needs attention ======================= */
function attn2(){const el=$("#ov-attn");if(!el||el.querySelector("[data-b2]"))return;const it=[];
  S.rules.filter(r=>r.kind==="pending").forEach(r=>{const M=msOf(r),cur=r.stage||1,m=M[cur]||{};const bl=m.blocker||r.blocker;if(bl)it.push([`Blocked: ${r.title} — ${bl}`,"#pending","red","Unblock"]);
    const ds=days(m.start);if(!bl&&ds!=null&&ds>90)it.push([`${r.title}: ${ds} days in ${STAGES[cur-1][0]}`,"#pending","sun","Stalled"])});
  const old=(S.corr||[]).filter(c=>c.state!=="Completed"&&(typeof corrAging==="function"?corrAging(c):0)>180).length;if(old)it.push([`${old} correspondence${old===1?"":"s"} pending for over 6 months — close or reassign the ones already settled`,"#corr","red","Clean up"]);
  if(!it.length)return;el.insertAdjacentHTML("afterbegin",it.map(([t,h,c,l])=>`<a href="${h}" data-b2><span>${esc(t)}</span>${chip(l,c)}</a>`).join(""))}

/* ======================= Ask RED: briefings and drafts ======================= */
const findDUq=q=>{const U=" "+q.toUpperCase().replace(/[^A-Z0-9 ]+/g," ")+" ";const all=[...(S.dus||[]),...((typeof DUC!=="undefined"&&DUC)||[])].map(d=>d.code).filter(Boolean).sort((a,b)=>b.length-a.length);
  for(const c of all){const k=" "+String(c).toUpperCase().replace(/[^A-Z0-9 ]+/g," ")+" ";if(U.includes(k))return c}return null};
function rangeOf(q){const t=today(),T=todayD();const ymd=d=>new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10);
  if(/today/.test(q))return[t,t,"today"];if(/yesterday/.test(q)){const y=ymd(new Date(T.getTime()-DAY));return[y,y,"yesterday"]}
  if(/last week/.test(q)){const d=T.getDay()||7;const e=new Date(T.getTime()-d*DAY),s=new Date(e.getTime()-6*DAY);return[ymd(s),ymd(e),"last week"]}
  if(/this month/.test(q))return[t.slice(0,8)+"01",t,"this month"];if(/last month/.test(q)){const s=new Date(T.getFullYear(),T.getMonth()-1,1),e=new Date(T.getFullYear(),T.getMonth(),0);return[ymd(s),ymd(e),"last month"]}
  const n=q.match(/last (\d+) days/);if(n)return[ymd(new Date(T.getTime()-(+n[1]-1)*DAY)),t,`the last ${n[1]} days`];
  const d=T.getDay()||7;return[ymd(new Date(T.getTime()-(d-1)*DAY)),t,"this week"]}
function briefing(code){const d=(S.dus||[]).find(x=>normCode(x.code)===normCode(code))||{};const c=typeof ducFor==="function"?ducFor(code)||{}:{};const nm=d.name||c.name||code;
  const reps=sortedReports().filter(r=>r.entities==="DU"&&entitiesFor(r).some(e=>normCode(e.code)===normCode(code)));
  const prog=reps.map(r=>{const P=(r.periods||[]).slice(0,r.id==="rps"?12:6);const L=P.map(p=>({p,s:subFor(r,code,p)}));const by={};L.forEach(x=>{const k=x.s?x.s.status:"No record";(by[k]=by[k]||[]).push(x.p)});
    const latest=L.find(x=>x.s);const gaps=L.filter(x=>!x.s||/Deficient|Late|Noncompliant/.test(x.s.status));
    return{r,txt:`${Object.entries(by).map(([k,v])=>`${v.length} ${k.toLowerCase()}`).join(", ")} over the last ${P.length} periods.${latest?` Latest on record: ${latest.p}, ${latest.s.status.toLowerCase()}${latest.s.received?" (received "+fmtDate(latest.s.received)+")":""}.`:""}`,gaps:gaps.slice(0,6).map(x=>`${x.p}: ${x.s?x.s.status:"no record"}${x.s&&x.s.remarks&&/Deficient|Noncompliant/.test(x.s.status)?" — "+String(x.s.remarks).slice(0,140):""}`)}});
  const re=new RegExp("\\b"+normCode(code).replace(/[^A-Z0-9]/gi,"[^A-Za-z0-9]?")+"\\b","i");const corr=(S.corr||[]).filter(x=>re.test((x.from||"")+" "+(x.details||"")));const open=corr.filter(x=>x.state!=="Completed");
  const nts=(S.notices||[]).filter(n=>normCode(n.entity)===normCode(code));
  const html=`<h3>${esc(code)} — ${esc(nm)}</h3><p class="small">${esc([d.region||c.region,d.grid||c.area,d.status?"Net-metering: "+d.status:""].filter(Boolean).join(" · "))} · as of ${esc(fmtDate(today()))}</p>
   ${prog.map(x=>`<h4>${esc(x.r.name)}</h4><p>${esc(x.txt)}</p>${x.gaps.length?`<ul>${x.gaps.map(g=>`<li>${esc(g)}</li>`).join("")}</ul>`:""}`).join("")}
   <h4>Correspondence</h4><p>${open.length?`${open.length} open (${open.map(x=>`No. ${esc(x.no)}, ${corrAging(x)} days`).join("; ")}).`:"None open."} ${corr.length-open.length} completed on record.</p>${open.length?`<ul>${open.slice(0,5).map(x=>`<li>No. ${esc(x.no??"")} (${esc(fmtDate(x.date))}): ${esc(String(x.details||"").slice(0,160))}</li>`).join("")}</ul>`:""}
   <h4>Notices</h4><p>${nts.length?nts.map(n=>esc(`${n.kind} for ${n.reportName} ${n.period} sent ${fmtDate(n.sentOn)}`)).join("; ")+".":"None recorded."}</p>
   <h4>Contacts</h4><p>${esc((c.emails||[]).join(", ")||"No email on file")}${(c.phones||[]).length?" · "+esc(c.phones.join(", ")):""}</p>`;
  return{html,title:`Briefing: ${code} (${nm})`}}
function myDraft(q){const u=typeof redUser==="function"?redUser():null;const em=String(u&&u.email||"").toLowerCase();const [a,b,lab]=rangeOf(q);
  const H=(S.history||[]).filter(h=>String(h.byEmail||"").toLowerCase()===em&&String(h.at).slice(0,10)>=a&&String(h.at).slice(0,10)<=b);
  const C={rules:"Rule-making",consultations:"Public consultations",ratecases:"Rate cases",submissions:"Reportorial compliance",correspondence:"Correspondence",cnd:"FIT-All and GEA-All fund monitoring",notices:"Notices to DUs",library:"Document library",tasks:"Team tasks",meetings:"Meetings",reports:"Reportorial requirements",config:"Shared data and settings",imports:"Bulk updates",stakeholders:"Stakeholders",faq:"FAQ",events:"Calendar",accomplishments:"Accomplishments"};
  const g={};H.forEach(h=>{const k=C[h.coll]||h.coll;(g[k]=g[k]||[]).push(h)});
  const line=(k,L)=>{if(k==="Reportorial compliance"){const st={};L.forEach(h=>{const f=(h.fields||[]).find(x=>x.k==="status");const s=f?f.to:h.action==="Added"?"logged":"updated";st[s]=(st[s]||0)+1});return`${L.length} filing record${L.length===1?"":"s"} updated (${Object.entries(st).map(([s,n])=>`${n} ${String(s).toLowerCase()}`).join(", ")}).`}
    const labels=[...new Set(L.map(h=>h.label).filter(Boolean))];return`${labels.slice(0,8).join("; ")}${labels.length>8?` and ${labels.length-8} more`:""} (${L.length} change${L.length===1?"":"s"}).`};
  const items=Object.entries(g).sort((x,y)=>y[1].length-x[1].length).map(([k,L])=>({k,t:line(k,L)}));
  const html=`<h3>My accomplishments, ${esc(lab)}</h3><p class="small">${esc(fmtDate(a))}${a!==b?" to "+esc(fmtDate(b)):""} · from your ${H.length} recorded change${H.length===1?"":"s"} in Change history${(S.history||[]).length?"":" (none yet)"}</p>
   ${items.length?`<ul>${items.map(x=>`<li><b>${esc(x.k)}:</b> ${esc(x.t)}</li>`).join("")}</ul>`:`<p>No changes recorded for you in this period. Change history started on 15 Dec 2026.</p>`}`;
  return{html,title:`Accomplishments, ${lab}`,items,from:a,to:b}}
function addHighlights(D){const PROG={"Rule-making":"Rule-making","Public consultations":"Public consultation","Reportorial compliance":"Reportorial","Notices to DUs":"Reportorial","FIT-All and GEA-All fund monitoring":"FIT-All","Correspondence":"Admin"};
  openDialog({title:"Add to Accomplishment reports",html:`<p class="small">One highlight per line, dated ${esc(fmtDate(D.to))}. Edit before saving.</p><textarea id="hl-t" rows="${Math.min(12,D.items.length+2)}" style="width:100%">${esc(D.items.map(x=>x.k+": "+x.t).join("\n"))}</textarea>`,
    footer:`<div></div><div class="btns"><button class="btn" data-cancel>Cancel</button><button class="btn pri" data-ok>Save highlights</button></div>`,
    onMount(ov,close){ov.querySelector("[data-cancel]").onclick=close;ov.querySelector("[data-ok]").onclick=async()=>{const L=ov.querySelector("#hl-t").value.split("\n").map(x=>x.trim()).filter(Boolean);if(!L.length)return;
      try{for(const t of L){const k=t.split(":")[0];await save("accomplishments",null,{text:t,program:PROG[k]||"General",year:+D.to.slice(0,4),date:D.to})}toast(`${L.length} highlight${L.length===1?"":"s"} added`);close()}catch(e){toast(e.message||String(e))}}}})}
function askPlus(){const box=$("#ask-ans");if(!box)return;const q=String(($("#ask-in")&&$("#ask-in").value)||($("#q")&&$("#q").value)||"").trim();box.querySelectorAll(".brief").forEach(x=>x.remove());if(!q)return;const ql=q.toLowerCase();let D=null,kind="";
  if(/brief|one.?page|1.?page|profile|summary of|overview of/.test(ql)){const code=findDUq(q);if(code){D=briefing(code);kind="du";D.code=code}}
  if(!D&&/accomplish|what did i|my (updates|work|changes)|weekly report|draft.*(summary|report)/.test(ql)){D=myDraft(ql);kind="me"}
  if(!D)return;const el=document.createElement("div");el.className="brief";el.innerHTML=D.html+`<div class="btns" style="margin-top:10px"><button class="btn sm" data-bc>Copy</button><button class="btn sm" data-bw>Download (Word)</button>${kind==="du"?`<button class="btn sm" data-bp>Open DU profile</button><button class="btn sm" data-bn>Draft a notice</button>`:`<button class="btn sm pri" data-bh>Add to Accomplishment reports</button><a class="btn sm" href="#history">Change history</a>`}</div>`;
  box.prepend(el);const txt=()=>{const d=document.createElement("div");d.innerHTML=D.html;d.querySelectorAll("li").forEach(l=>l.prepend("• "));d.querySelectorAll("h3,h4,p,li").forEach(x=>x.append("\n"));return d.textContent.replace(/\n{3,}/g,"\n\n").trim()};
  el.querySelector("[data-bc]").onclick=()=>copy(txt(),"Copied");el.querySelector("[data-bw]").onclick=()=>download(D.title.replace(/[^A-Za-z0-9 ._-]+/g," ").replace(/\s+/g," ").trim()+".doc",wordDoc(D.title,D.html.replace(/<h3>.*?<\/h3>/,"")));
  const bp=el.querySelector("[data-bp]");if(bp)bp.onclick=()=>window.redDU&&window.redDU(D.code);const bn=el.querySelector("[data-bn]");if(bn)bn.onclick=()=>window.redNotices&&window.redNotices({codes:[D.code],st:"all"});
  const bh=el.querySelector("[data-bh]");if(bh)bh.onclick=()=>{if(!D.items.length){toast("Nothing to add for this period");return}addHighlights(D)}}
const ans=$("#ask-ans");if(ans){let busy=false;new MutationObserver(()=>{if(busy)return;busy=true;try{askPlus()}catch(e){console.error(e)}busy=false}).observe(ans,{childList:true})}
/* suggestions in Ask RED */
function sugg(){const s=$("#v-search");if(!s||$("#ask-x"))return;const tgt=$("#ask-ans");if(!tgt)return;tgt.insertAdjacentHTML("beforebegin",`<div class="small" id="ask-x" style="margin:6px 0 10px">Try: <a href="#" data-ax="Briefing on LANECO">Briefing on LANECO</a> · <a href="#" data-ax="Draft my accomplishments this week">Draft my accomplishments this week</a> · <a href="#" data-ax="What did I update last month">What did I update last month</a></div>`);
  $$("#ask-x [data-ax]").forEach(a=>a.onclick=e=>{e.preventDefault();const i=$("#ask-in");i.value=a.dataset.ax;i.dispatchEvent(new Event("input",{bubbles:true}))})}

const _ra=renderAll;renderAll=function(){_ra();try{if(document.querySelector(".ov"))return;attn2();sugg();badges();fuBadges()}catch(e){console.error(e)}};
try{attn2();sugg()}catch(e){}
})();
