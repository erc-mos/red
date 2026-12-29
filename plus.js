/* RED portal add-ons: Ask RED (search + answers), Toolbox, Needs-attention on the Overview.
   Loaded after the main script in index.html and uses its globals (S, HUBS, VIEWS, $, esc, chip, …). */
(function(){
"use strict";
const css=`
.hubtabs{flex-wrap:wrap;overflow:visible}
.askbox{display:flex;gap:8px;margin:4px 0 14px}
.askbox input{flex:1;min-width:0;border:1px solid var(--line);border-radius:10px;padding:11px 14px;font-size:15px;background:#fff}
.sugg{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 14px}
.sugg button{border:1px solid var(--line);background:#fff;border-radius:999px;padding:5px 12px;font-size:13px;cursor:pointer;color:var(--ink)}
.sugg button:hover{border-color:var(--green2);background:var(--leaf)}
.ans{border:1px solid #cfe5d6;background:#fff;border-left:4px solid var(--green);border-radius:12px;padding:14px 16px;margin-bottom:14px}
.ans h4{margin:0 0 6px}
.ans .btns{margin-top:10px;display:flex;gap:6px;flex-wrap:wrap}
.pills{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}
.pills a{border:1px solid var(--line);border-radius:999px;padding:2px 9px;font-size:12.5px;text-decoration:none;color:var(--ink);background:#fff;cursor:pointer}
.pills a:hover{background:var(--leaf)}
.resgrp{margin-top:14px}.resgrp h4{margin:0 0 6px;font-size:13px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}
.res{display:flex;gap:10px;align-items:baseline;padding:8px 12px;border:1px solid var(--line);border-radius:8px;background:#fff;margin-bottom:5px;cursor:pointer;text-decoration:none;color:var(--ink)}
.res:hover{border-color:var(--green2);background:var(--leaf)}
.res b{font-weight:600}.res .d{color:var(--muted);font-size:12.5px;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tool{display:block;border:1px solid var(--line);border-radius:12px;padding:12px 14px;background:#fff;text-decoration:none;color:var(--ink);cursor:pointer;text-align:left;font:inherit;width:100%}
.tool:hover{border-color:var(--green2);background:var(--leaf)}
.tool b{display:block;color:var(--green);font-size:14.5px}.tool span{font-size:12.5px;color:var(--muted)}
.calc label{display:block;font-size:12px;font-weight:600;color:#39443d;margin-top:8px}
.calc input,.calc select{border:1px solid var(--line);border-radius:8px;padding:6px 9px;width:100%;font:inherit;background:#fff}
.calc .out{margin-top:10px;background:var(--leaf);border-radius:8px;padding:9px 12px;font-size:14px;min-height:20px}
.attn a{display:flex;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid var(--line);text-decoration:none;color:var(--ink);font-size:13.5px}
.attn a:last-child{border:0}.attn a:hover{color:var(--green)}
.qa{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px}
.qa a{text-decoration:none}
@media (max-width:900px){.res{flex-direction:column;gap:2px}.res .d{white-space:normal}}
`;
const st=document.createElement("style");st.textContent=css;document.head.appendChild(st);

/* ---------- helpers ---------- */
const go=h=>{if(location.hash===h){route()}else location.hash=h};
const rep=id=>S.reports.find(r=>r.id===id);
const curPer=r=>{const ps=r.periods||[];if(/^annual/i.test(r.freq||"")){const a=ps.find(p=>/Annual/.test(p)&&S.subs.some(s=>s.report===r.id&&s.period===p));if(a)return a}
  return ps.find(x=>S.subs.some(s=>s.report===r.id&&s.period===x))||ps[0]};
const MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const MONRE=/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i;
function findPeriod(r,q){const y=(q.match(/\b20\d\d\b/)||[])[0],m=(q.match(MONRE)||[])[1],qt=(q.match(/\bq([1-4])\b/i)||[])[1],se=(q.match(/\bs([12])\b|\b(first|second)\s+sem/i)||[]);
  const sem=se[1]||(se[2]?(/first/i.test(se[2])?"1":"2"):"");if(!y&&!m&&!qt&&!sem)return null;const mon=m?MON.find(x=>x.toLowerCase()===m.toLowerCase().slice(0,3)):"";
  return (r.periods||[]).find(p=>(!y||p.includes(y))&&(!mon||p.startsWith(mon+" "))&&(!qt||p.includes("Q"+qt))&&(!sem||p.includes("S"+sem))&&(mon||qt||sem||!/^[A-Z][a-z]{2} /.test(p)||true))||null}
function findReport(q){if(/net.?metering|\bnm\b|\bnmir\b/i.test(q))return rep("nm");if(/hosting|\bder\b/i.test(q))return rep("der");if(/\brps\b|renewable portfolio/i.test(q))return rep("rps");if(/fit.?all/i.test(q)&&/report|fil|submi|complian/i.test(q))return rep("fitall");if(/gea.?all/i.test(q)&&/report|fil|submi|complian/i.test(q))return rep("geaall");return null}
function findDU(q){const Q=" "+q.toUpperCase().replace(/[^A-Z0-9]+/g," ")+" ";let best=null;
  for(const d of S.dus){const parts=String(d.code).toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);if(!parts.length)continue;if(Q.includes(" "+parts.join(" ")+" ")&&(!best||parts.join("").length>normCode(best.code).length))best=d}
  return best}
const openDU=code=>{duSel=code;go("#rr/followup");setTimeout(()=>{const i=$("#du-q");if(i)i.value=code;duSel=code;drawDU();const p=$("#du-prof");if(p)p.scrollIntoView({behavior:"smooth",block:"center"})},60)};
const stChip=s=>s?chip(s.status||"Logged",ST_CLASS[s.status]||"grey"):chip("No record","none");
const nfiles=(r,code,p)=>{const s=subFor(r,code,p);const xf=(s&&s.files)||[];let n=xf.length;try{n+=odxFor(r,code,p).filter(f=>!xf.some(g=>g.od&&String(g.od).endsWith("/"+f.p))).length}catch(e){}return n};

/* ---------- answers ---------- */
function ansDU(d,r,per){const c=ducFor(d.code);const rem=(typeof REMP!=="undefined"?REMP:[]).find(x=>normCode(x.short)===normCode(d.code));
  const reps=(r?[r]:sortedReports().filter(x=>x.entities==="DU"));
  const rows=reps.map(x=>{const ps=per&&r?[per]:(x.periods||[]).slice(0,x.id==="rps"?6:5);
    return `<tr><td style="white-space:nowrap"><b>${esc(x.short||x.name)}</b></td><td><div class="pills">${ps.map(p=>{const s=subFor(x,d.code,p);const n=nfiles(x,d.code,p);return `<a data-act="sub" data-a="${esc(x.id)}" data-b="${esc(d.code)}" data-c="${esc(p)}" title="Open this filing">${esc(p)} ${stChip(s)}${n?" 📎"+n:""}</a>`}).join("")}</div></td></tr>`}).join("");
  const re=new RegExp("\\b"+String(d.code).replace(/[^A-Za-z0-9]+/g,"[\\s-]*")+"\\b","i");const cor=(S.corr||[]).filter(x=>re.test((x.from||"")+" "+(x.details||""))).sort((a,b)=>(b.date||"").localeCompare(a.date||""));
  return `<div class="ans"><h4>${esc(d.code)} — ${esc(d.name||"")}</h4>
   <div class="small">${esc([d.grid,d.region].filter(Boolean).join(" · "))}${d.status?" · Net-metering status: <b>"+esc(d.status)+"</b>":""}${rem?" · REM: "+esc(rem.status||"registered")+" ("+esc(rem.no||"")+")":""}</div>
   ${c&&(c.emails||[]).length?`<div class="small" style="margin-top:6px"><b>Emails:</b> ${c.emails.map(e=>`<a href="mailto:${esc(e)}">${esc(e)}</a>`).join(", ")}</div>`:""}
   ${c&&(c.phones||[]).length?`<div class="small"><b>Phones:</b> ${c.phones.map(esc).join(", ")}</div>`:""}
   <div class="tw" style="margin-top:8px"><table><tbody>${rows}</tbody></table></div>
   ${cor.length?`<div class="small" style="margin-top:8px"><b>Correspondence mentioning this DU (${cor.length}):</b> ${cor.slice(0,3).map(x=>`<a href="#" data-act="corr" data-a="${esc(x.id)}">No. ${esc(x.no||"")} · ${esc(fmtDate(x.date))} (${esc(x.state==="Completed"?"completed":"pending")})</a>`).join(" · ")}</div>`:""}
   <div class="btns"><button class="btn sm pri" data-act="du" data-a="${esc(d.code)}">Open full DU profile</button>${c&&(c.emails||[]).length?`<button class="btn sm" data-act="copy" data-a="${esc(c.emails.join("; "))}">Copy emails</button>`:""}</div></div>`}
function ansCompliance(r,per,q){const p=per||curPer(r);if(!p)return"";const s=periodStats(r,p);const ents=entitiesFor(r);
  const grp={missing:[],comp:[],iss:[],recv:[]};ents.forEach(e=>{const x=subFor(r,e.code,p);if(!x||x.status==="Noncompliant"){if(!x)grp.missing.push(e.code);else grp.iss.push(e.code);return}if(x.status==="Exempt")return;if(x.status==="Compliant")grp.comp.push(e.code);else if(/Deficient|Late/.test(x.status))grp.iss.push(e.code);else grp.recv.push(e.code)});
  const pills=(l)=>`<div class="pills">${l.map(c=>`<a data-act="sub" data-a="${esc(r.id)}" data-b="${esc(c)}" data-c="${esc(p)}">${esc(c)}</a>`).join("")}</div>`;
  const sec=(t,l,open)=>l.length?`<details ${open?"open":""} style="margin-top:8px"><summary style="cursor:pointer"><b>${t}: ${l.length}</b> <a href="#" class="small" data-act="copy" data-a="${esc(l.join(", "))}">copy list</a></summary>${pills(l)}</details>`:"";
  const want=/not\s+(yet\s+)?fil|hasn.?t|have\s?n.?t|missing|no record|did not|didn.?t|owing|owe|pending/i.test(q)?"missing":/non.?compl|deficien|late\b/i.test(q)?"iss":/\bcompliant|complied\b/i.test(q)?"comp":"";
  return `<div class="ans"><h4>${esc(r.name)} — ${esc(p)}</h4>
   <div>${s.received} of ${s.expected} filed · <b>${s.comp}</b> compliant · <b>${s.iss}</b> deficient / late / noncompliant · <b>${grp.missing.length}</b> with no record${s.rate!=null?` · compliance rate ${s.rate}%`:""}</div>
   ${sec("No record yet",grp.missing,want==="missing"||!want&&grp.missing.length<=40)}${sec("Deficient, late or noncompliant",grp.iss,want==="iss")}${sec("Received, not yet reviewed",grp.recv,false)}${sec("Compliant",grp.comp,want==="comp")}
   <div class="btns"><button class="btn sm pri" data-act="go" data-a="#rr/${esc(r.id)}">Open the matrix</button>${r.entities==="DU"?`<button class="btn sm" data-act="fu" data-a="${esc(r.id)}" data-b="${esc(p)}">Follow-up list &amp; reminder email</button>`:""}</div></div>`}
const cloneOf=(sel,title,hash,label)=>{const el=$(sel);if(!el||!el.innerHTML.trim())return"";return `<div class="ans"><h4>${title}</h4><div class="${el.classList.contains("grid")?"grid g4":""}">${el.innerHTML.replace(/<button[^>]*data-capedit[\s\S]*?<\/button>/g,"")}</div><div class="btns"><button class="btn sm pri" data-act="go" data-a="${hash}">${label}</button></div></div>`};
function ansCorr(q){const pend=(S.corr||[]).filter(c=>c.state!=="Completed");const cat={New:0,"For Follow Up":0,Dormant:0};pend.forEach(c=>{const k=corrCatOf(c);if(cat[k]!=null)cat[k]++});
  const by={};pend.forEach(c=>String(c.assigned||"Unassigned").split(/\n|;|\//).map(x=>x.trim()).filter(Boolean).forEach(n=>by[n]=(by[n]||0)+1));
  const old=pend.slice().sort((a,b)=>(a.date||"").localeCompare(b.date||"")).slice(0,5);
  return `<div class="ans"><h4>Incoming correspondences</h4><div><b>${pend.length}</b> pending: ${cat.New} new (0–7 days) · ${cat["For Follow Up"]} for follow-up (8–30 days) · <b>${cat.Dormant}</b> dormant (over 30 days) · ${(S.corr||[]).length-pend.length} completed</div>
   <div class="small" style="margin-top:6px"><b>Pending by person:</b> ${Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([n,k])=>esc(n)+" ("+k+")").join(" · ")}</div>
   <div class="small" style="margin-top:6px"><b>Oldest pending:</b> ${old.map(c=>`<a href="#" data-act="corr" data-a="${esc(c.id)}">No. ${esc(c.no||"")} · ${esc(fmtDate(c.date))} · ${esc(String(c.from||"").split("\n")[0].slice(0,40))}</a>`).join(" · ")}</div>
   <div class="btns"><button class="btn sm pri" data-act="go" data-a="#corr">Open the log</button></div></div>`}
function upcoming(days){const now=new Date(today()),lim=new Date(now);lim.setDate(lim.getDate()+days);const up=[];
  S.rules.filter(r=>r.kind==="pending").forEach(r=>r.target&&up.push([r.target,"Target: "+r.title,"#pending"]));
  S.cons.forEach(c=>{c.deadline&&up.push([c.deadline,"Comments due: "+c.title,"#consultations"]);c.sessionDate&&up.push([c.sessionDate,"Consultation: "+c.title,"#consultations"])});
  S.rcs.forEach(r=>r.nextDate&&up.push([r.nextDate,(r.nextEvent||"Next step")+": "+r.case+" "+(r.charge||""),"#rate-cases"]));
  S.reports.forEach(r=>r.nextDue&&up.push([r.nextDue,"Report due: "+r.name,"#rr/"+r.id]));
  return up.filter(([d])=>{const x=new Date(d);return!isNaN(x)&&x>=now&&x<=lim}).sort((a,b)=>a[0].localeCompare(b[0]))}
function ansDeadlines(){const u=upcoming(180);return `<div class="ans"><h4>Deadlines and dates in the next 6 months</h4>${u.length?`<div class="attn">${u.slice(0,12).map(([d,t,h])=>`<a href="${esc(h)}"><span>${esc(t)}</span><span class="small" style="white-space:nowrap">${esc(fmtDate(d))}</span></a>`).join("")}</div>`:`<div class="small">Nothing dated yet. Add target dates to rules, consultations and rate cases.</div>`}</div>`}
function ansPending(){const p=S.rules.filter(r=>r.kind==="pending").sort((a,b)=>(b.stage||0)-(a.stage||0));return `<div class="ans"><h4>${p.length} rules in progress</h4>${p.map(x=>`<div style="margin:7px 0" class="ch"><span>${esc(x.title)}${x.caseNo?` <span class="small">· ERC Case No. ${esc(x.caseNo)}</span>`:""}${x.next?` <span class="small">· Next: ${esc(x.next)}</span>`:""}</span>${chip((STAGES[(x.stage||1)-1]||[""])[0],"sun")}</div>`).join("")}<div class="btns"><button class="btn sm pri" data-act="go" data-a="#pending">Open rule-making</button></div></div>`}
function ansLwap(){const r=lwapRows().at(-1);if(!r)return"";const f=v=>v!=null?"₱"+(+v).toLocaleString()+"/MWh":"—";return `<div class="ans"><h4>WESM LWAP — ${esc(r.m)}</h4><div>Luzon ${f(r.luzon)} · Visayas ${f(r.visayas)} · Mindanao ${f(r.mindanao)}${r.system!=null?" · System "+f(r.system):""}</div><div class="small">Source: ${esc(r.src||"")}</div><div class="btns"><button class="btn sm pri" data-act="go" data-a="#fit/lwap">Open LWAP</button></div></div>`}
function ansDUs(){const g={};S.dus.forEach(d=>g[d.grid||"—"]=(g[d.grid||"—"]||0)+1);const stt={};S.dus.forEach(d=>stt[d.status||"—"]=(stt[d.status||"—"]||0)+1);
  return `<div class="ans"><h4>${S.dus.length} distribution utilities</h4><div>${Object.entries(g).map(([k,v])=>esc(k)+": "+v).join(" · ")}</div><div class="small" style="margin-top:6px"><b>Net-metering status:</b> ${Object.entries(stt).sort((a,b)=>b[1]-a[1]).map(([k,v])=>esc(k)+" ("+v+")").join(" · ")}</div><div class="btns"><button class="btn sm pri" data-act="go" data-a="#nm/installations">NM &amp; DER installations</button><button class="btn sm" data-act="go" data-a="#rr/followup">DU desk</button></div></div>`}

function answers(q){const out=[];const d=findDU(q),r=findReport(q),per=r?findPeriod(r,q):null;
  if(d)out.push(ansDU(d,r,per));
  else if(r&&r.entities==="DU"||r&&/fil|submi|complian|status|who|how many|list/i.test(q))out.push(ansCompliance(r,per,q));
  if(!d){
   if(/correspond|letters?\b|incoming|dormant|follow.?up/i.test(q)&&!r)out.push(ansCorr(q));
   if(/fit/i.test(q)&&/capacity|subscri|install|target|\bmw\b/i.test(q))out.push(cloneOf("#fit-cap","FIT subscribed capacity","#fit/fund","Open FIT-All fund"));
   if(/gea/i.test(q)&&/capacity|award|\bmw\b|round|auction/i.test(q))out.push(cloneOf("#gea-cap","GEA awarded capacity","#gea/fund","Open GEA-All fund"));
   if(/fit/i.test(q)&&/fund|balance|payable|claim|acrr|paid/i.test(q))out.push(cloneOf("#fund-kpi","FIT-All fund, latest update","#fit/fund","Open FIT-All fund"));
   if(/gea|\bget\b/i.test(q)&&/fund|balance|payable|collect|paid/i.test(q))out.push(cloneOf("#gea-kpi","GEA-All fund, latest update","#gea/fund","Open GEA-All fund"));
   if(/lwap|wesm|spot price/i.test(q))out.push(ansLwap());
   if(/deadline|due\b|upcoming|coming up|schedule|calendar/i.test(q))out.push(ansDeadlines());
   if(/^(how|what|where|when|who|can|do|does|is|are)\b/i.test(q)&&window.redFaqItems){const t=q.toLowerCase().split(/[^a-z0-9]+/).filter(w=>w.length>2&&!STOP.has(w));const best=window.redFaqItems().map(f=>[t.filter(w=>(f.q+" "+(f.tags||"")).toLowerCase().includes(w)).length,f]).filter(x=>t.length&&x[0]>=Math.max(2,Math.ceil(t.length*0.6))).sort((a,b)=>b[0]-a[0])[0];if(best&&!out.length)out.push(`<div class="ans"><h4>${esc(best[1].q)}</h4><div style="white-space:pre-wrap">${esc(best[1].a)}</div><div class="btns"><button class="btn sm" data-act="copy" data-a="${esc(best[1].a)}">Copy answer</button><button class="btn sm" data-act="go" data-a="#faq">Open FAQ</button></div></div>`)}
   if(/(rules?|rule.?making).*(progress|pending|draft|ongoing)|pending rules?|ongoing rules?/i.test(q))out.push(ansPending());
   if(/how many (dus?|distribution|ecs?|electric coop)|number of dus?|list of dus?/i.test(q))out.push(ansDUs());
  }
  return out.filter(Boolean).join("")}

/* ---------- search index ---------- */
const PAGES=[["Overview","#overview","home dashboard at a glance"],["Toolbox","#toolbox","tools calculators exports quick links"],
 ["DU status reply for IEGSD","#rr/status","status reply email copy outlook iegsd"],["NM Implementation Report matrix","#rr/nm","net metering compliance filings log submission"],["DER IR & Hosting Capacity matrix","#rr/der","der hosting capacity compliance filings"],["RPS monthly matrix","#rr/rps","rps compliance appendix a recovery filings"],["FIT-All fund reports (TransCo filings)","#rr/fitall","transco fit-all reportorial"],["GEA-All fund reports (TransCo filings)","#rr/geaall","transco gea-all reportorial"],["DU desk: profile, follow-up list, reminder email","#rr/followup","du lookup contacts emails follow up reminder"],
 ["NM & DER installations (GSMD list)","#nm/installations","qualified end-users qe der list monthly report word pdf excel"],["FIT-All fund update","#fit/fund","fit-all fund balance payables acrr transco subscribed capacity"],["FIT-All rate cases","#fit/rates","fit-all rate application"],["WESM prices (LWAP)","#fit/lwap","lwap wesm load weighted average price"],
 ["GEA-All fund update","#gea/fund","gea-all fund get payables awarded capacity"],["GEA-All rate cases","#gea/rates","gea-all rate application"],["GEAR prices","#gear/prices","green energy auction reserve price ceiling"],["RE plant capacity factors","#gear/cf","capacity factor generation plants"],
 ["RPS compliance workbook","#rps/workbook","rps workbook mos-pdd collection download xlsx"],["REM participants","#rps/rem","renewable energy market registry participants"],
 ["Rule-making board","#pending","pending rules stages drafting consultation"],["Public consultations","#consultations","pubcon comments notice"],["PubCon Desk: checklist, links, emails, Notice, template for comments, consolidated comments, presentation","#pubcon","public consultation pubcon desk kit teams meeting registration short link bitly qr code notice annex b attendance consolidated comments checklist presentation"],["Promulgated rules","#promulgated","resolutions issuances in force"],["Rate cases","#rate-cases","erc case decisions"],["External links","#dashboards","dashboards power bi links"],["Incoming correspondences","#corr","letters emails log assigned pending dormant"],["Document library","#library","documents memos templates references files library"],["Change history","#history","history audit log who edited changed"],["Annual accomplishment summary","#accomp","accomplishment report annual year-end summary word"],["Hearing and case tracker","#cases","hearing case tracker orders next action rate case"],["Meeting notes and action items","#meetings","meeting minutes notes action items"],["Stakeholder directory","#stake","stakeholders contacts generators developers doe transco directory"],["FAQ and how-to","#faq","faq how to guide standard answers questions help"],["Team tasks","#tasks","tasks to do assigned due board kanban"],["Division calendar","#calendar","calendar schedule events deadlines outlook ics"]];
const STOP=new Set("a an the of for in on to is are was were what whats which who whom how many much show me give list tell please status and or with from by about do does did has have had not yet its it this that their our my we i at as be can you find get need want any all".split(" "));
function results(q){const raw=q.toLowerCase().split(/[^a-z0-9.\-]+/).filter(Boolean);let t=raw.filter(w=>!STOP.has(w));if(!t.length)t=raw;if(!t.length)return[];
  const hit=s=>{const x=s.toLowerCase();return t.every(w=>x.includes(w))};const G=[];const add=(name,items)=>{if(items.length)G.push([name,items])};
  add("Pages and tools",PAGES.filter(p=>hit(p[0]+" "+p[2])).map(p=>({t:p[0],d:"",act:"go",a:p[1]})));
  add("Distribution utilities",S.dus.filter(d=>hit(d.code+" "+d.name+" "+(d.region||"")+" "+(d.grid||""))).slice(0,12).map(d=>({t:d.code,d:(d.name||"")+" · "+(d.grid||"")+(d.status?" · "+d.status:""),act:"du",a:d.code})));
  add("Rule-making",S.rules.filter(r=>r.kind==="pending"&&hit(r.title+" "+(r.caseNo||"")+" "+(r.area||"")+" "+(r.note||""))).map(r=>({t:r.title,d:(r.caseNo?"ERC Case No. "+r.caseNo+" · ":"")+((STAGES[(r.stage||1)-1]||[""])[0]),act:"pend",a:r.title})));
  add("Promulgated rules",S.rules.filter(r=>r.kind==="promulgated"&&hit((r.number||"")+" "+r.title+" "+(r.program||"")+" "+(r.summary||"")+" "+(r.year||""))).sort((a,b)=>((b.scope||"RED")==="RED")-((a.scope||"RED")==="RED")||(b.year||0)-(a.year||0)).slice(0,15).map(r=>({t:(r.number||"")+" — "+r.title,d:[r.program,r.year,(r.scope||"RED")!=="RED"?"other ERC":""].filter(Boolean).join(" · "),act:"rule",a:r.id})));
  add("Public consultations",S.cons.filter(c=>hit(c.title+" "+(c.caseNo||"")+" "+(c.status||"")+" "+(c.year||""))).map(c=>({t:c.title,d:[c.caseNo,c.status,c.year].filter(Boolean).join(" · "),act:"go",a:"#consultations"})));
  add("Rate cases",S.rcs.filter(r=>hit((r.case||"")+" "+(r.charge||"")+" "+(r.subject||"")+" "+(r.applicant||"")+" "+(r.note||""))).map(r=>({t:(r.case||"")+" · "+(r.charge||""),d:(r.subject||"")+" · "+((RC_STAGES[(r.stage||1)-1]||[""])[0]),act:"go",a:"#rate-cases"})));
  add("Correspondences",(S.corr||[]).filter(c=>hit("no "+(c.no||"")+" "+(c.from||"")+" "+(c.details||"")+" "+(c.status||"")+" "+(c.assigned||"")+" "+(c.date||""))).sort((a,b)=>(b.date||"").localeCompare(a.date||"")).slice(0,12).map(c=>({t:"No. "+(c.no||"")+" · "+String(c.from||"").split("\n")[0],d:fmtDate(c.date)+" · "+(c.state==="Completed"?"Completed":corrCatOf(c)||"Pending")+" · "+String(c.details||"").replace(/\s+/g," ").slice(0,120),act:"corr",a:c.id})));
  add("Filings",S.subs.filter(s=>hit(s.entity+" "+(s.reportName||s.report)+" "+s.period+" "+(s.status||"")+" "+(s.remarks||""))).sort((a,b)=>String(b.updatedAt||"").localeCompare(String(a.updatedAt||""))).slice(0,15).map(s=>({t:s.entity+" · "+(s.reportName||s.report)+" "+s.period,d:(s.status||"")+((s.files||[]).length?" · 📎"+s.files.length:"")+(s.remarks?" · "+String(s.remarks).slice(0,100):""),act:"sub",a:s.report,b:s.entity,c:s.period})));
  add("RE plants",(typeof CFP!=="undefined"?CFP:[]).filter(p=>hit((p.facility||"")+" "+(p.company||"")+" "+(p.abbr||"")+" "+(p.resource||"")+" "+(p.fit||"")+" "+(p.grid||""))).slice(0,12).map(p=>({t:p.facility||p.abbr,d:[p.company,p.resource,p.grid,p.kw!=null?(p.kw/1000).toLocaleString()+" MW":"",p.fit].filter(Boolean).join(" · "),act:"plant",a:p.facility||p.abbr})));
  add("REM participants",(typeof REMP!=="undefined"?REMP:[]).filter(p=>hit((p.no||"")+" "+(p.name||"")+" "+(p.short||"")+" "+(p.category||"")+" "+(p.status||""))).slice(0,10).map(p=>({t:(p.short?p.short+" — ":"")+p.name,d:[p.no,p.category,p.status].filter(Boolean).join(" · "),act:"go",a:"#rps/rem"})));
  const tf=typeof TCF!=="undefined"&&TCF?[...(TCF.fit||[]).map(f=>[f,"#fit/fund"]),...(TCF.gea||[]).map(f=>[f,"#gea/fund"])]:[];
  add("TransCo reports on file",tf.filter(([f])=>hit((f.name||"")+" "+(f.group||"")+" transco")).slice(0,8).map(([f,h])=>({t:f.name,d:f.group||"",act:"go",a:h})));
  add("Document library",(S.library||[]).filter(d=>hit([d.title,d.desc,d.tags,d.ref,d.program,d.category].join(" "))).slice(0,12).map(d=>({t:d.title,d:[d.category,d.program,d.date].filter(Boolean).join(" · "),act:"go",a:"#library"})));
  add("Team tasks",(S.tasks||[]).filter(d=>hit([d.title,d.assignee,d.program,d.notes,d.status].join(" "))).slice(0,10).map(d=>({t:d.title,d:[d.status,d.assignee,d.due?"due "+fmtDate(d.due):""].filter(Boolean).join(" · "),act:"go",a:"#tasks"})));
  add("FAQ and how-to",(window.redFaqItems?window.redFaqItems():[]).filter(f=>hit(f.q+" "+f.a+" "+(f.tags||""))).slice(0,8).map(f=>({t:f.q,d:String(f.a).replace(/\s+/g," ").slice(0,140),act:"faq",a:f.q})));
  add("Stakeholders",(S.stake||[]).filter(k=>hit([k.name,k.org,k.position,k.email,k.type,k.notes].join(" "))).slice(0,10).map(k=>({t:(k.name?k.name+" — ":"")+(k.org||""),d:[k.type,k.position,k.email,k.phone].filter(Boolean).join(" · "),act:"go",a:"#stake"})));
  add("Meetings",(S.meetings||[]).filter(m=>hit([m.title,m.notes,m.agenda,m.attendees,(m.actions||[]).map(a=>a.text).join(" ")].join(" "))).slice(0,8).map(m=>({t:m.title,d:fmtDate(m.date)+((m.actions||[]).length?" · "+m.actions.length+" action items":""),act:"go",a:"#meetings"})));
  add("External links",(S.dash||[]).filter(d=>hit(d.title+" "+(d.desc||""))).map(d=>({t:d.title,d:d.desc||"",act:"go",a:"#dashboards"})));
  return G}

/* ---------- Ask RED view ---------- */
const EX=["LANECO","RPS Oct 2026 not filed","NM 2025 annual compliance","FIT-All fund balance","GEA awarded capacity","pending correspondences","rules in progress","deadlines","Res. No. 15 2025","LWAP"];
const sec=$("#v-search");
sec.innerHTML=`<div class="vh"><div><h2>Ask RED</h2><p class="lede">Type a question or a keyword. Answers come straight from the portal's own records: DUs, filings, rules, cases, correspondences, funds and plants. Click any result to open that exact item.</p></div></div>
 <div class="askbox"><input id="ask-in" type="search" placeholder="e.g. LANECO · RPS Oct 2026 not filed · FIT-All fund balance · Res. No. 15" aria-label="Ask RED"><button class="btn pri" id="ask-go">Ask</button></div>
 <div class="sugg" id="ask-sugg"></div><div id="ask-ans"></div><div id="ask-res"></div>`;
const recent=()=>{try{return JSON.parse(localStorage.getItem("red-ask")||"[]")}catch(e){return[]}};
const remember=q=>{try{const l=[q,...recent().filter(x=>x.toLowerCase()!==q.toLowerCase())].slice(0,6);localStorage.setItem("red-ask",JSON.stringify(l))}catch(e){}};
function drawSugg(){const r=recent();$("#ask-sugg").innerHTML=(r.length?`<span class="small" style="align-self:center">Recent:</span>`+r.map(x=>`<button data-q="${esc(x)}">${esc(x)}</button>`).join("")+`<span class="small" style="align-self:center;margin-left:6px">Try:</span>`:`<span class="small" style="align-self:center">Try:</span>`)+EX.filter(x=>!r.includes(x)).map(x=>`<button data-q="${esc(x)}">${esc(x)}</button>`).join("");
  $$("#ask-sugg button").forEach(b=>b.onclick=()=>ask(b.dataset.q,true))}
let lastQ="";
function ask(q,keep){q=String(q||"").trim();lastQ=q;const top=$("#q");if(top&&top.value!==q)top.value=q;const inp=$("#ask-in");if(inp&&inp.value!==q&&document.activeElement!==inp)inp.value=q;
  if(!q){$("#ask-ans").innerHTML="";$("#ask-res").innerHTML="";drawSugg();return}
  let a="",G=[];try{a=answers(q)}catch(e){console.error(e)}try{G=results(q)}catch(e){console.error(e)}
  $("#ask-ans").innerHTML=a;const n=G.reduce((s,g)=>s+g[1].length,0);
  $("#ask-res").innerHTML=(n?`<div class="small muted">${n} matching item${n===1?"":"s"}</div>`:(a?"":`<div class="card small">Nothing found for “${esc(q)}”. Try a DU code, a resolution number, a case number or a name.</div>`))+G.map(([name,items])=>`<div class="resgrp"><h4>${esc(name)} (${items.length})</h4>${items.map(i=>`<a class="res" data-act="${i.act}" data-a="${esc(i.a||"")}" data-b="${esc(i.b||"")}" data-c="${esc(i.c||"")}"><b>${esc(i.t)}</b><span class="d">${esc(i.d||"")}</span></a>`).join("")}</div>`).join("");
  if(keep)remember(q);drawSugg()}
window.runSearch=ask;try{runSearch=ask}catch(e){}
$("#ask-in").addEventListener("input",e=>ask(e.target.value));
$("#ask-in").addEventListener("keydown",e=>{if(e.key==="Enter")ask(e.target.value,true)});
$("#ask-go").onclick=()=>ask($("#ask-in").value,true);
$("#q").placeholder="Ask or search: LANECO, RPS Oct 2026 not filed…";
$("#q").addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.value.trim())remember(e.target.value.trim())});
document.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();go("#search");setTimeout(()=>$("#ask-in").focus(),50)}});
window.addEventListener("hashchange",()=>{if(location.hash==="#search"){if(!$("#q").value){$("#ask-in").value="";ask("")}setTimeout(()=>$("#ask-in").focus(),50)}});

/* one click handler for every answer / result action */
document.addEventListener("click",e=>{const el=e.target.closest&&e.target.closest("[data-act]");if(!el)return;const {act,a,b,c}=el.dataset;e.preventDefault();
  if(lastQ&&el.closest("#v-search"))remember(lastQ);
  if(act==="go")go(a);
  else if(act==="du")openDU(a);
  else if(act==="sub"){const r=rep(a);if(r){$("#q").value="";go("#rr/"+a);setTimeout(()=>openSubmission(r,b,c),80)}}
  else if(act==="corr"){const x=(S.corr||[]).find(k=>k.id===a);$("#q").value="";go("#corr");if(x)setTimeout(()=>corrForm(x),80)}
  else if(act==="rule"){const r=S.rules.find(k=>k.id===a);if(!r)return;const l=ercLink(r);if(l)window.open(l,"_blank","noopener");$("#q").value="";promQ=String(r.number||r.title).toLowerCase();if((r.scope||"RED")!=="RED")promScope="all";go("#promulgated");setTimeout(()=>{const i=$("#prom-q");if(i)i.value=r.number||r.title;renderPromulgated()},60)}
  else if(act==="pend"){$("#q").value="";pendQ=a.toLowerCase();go("#pending");setTimeout(()=>{const i=$("#pend-q");if(i)i.value=a;renderPending()},60)}
  else if(act==="plant"){$("#q").value="";go("#gear/cf");setTimeout(()=>{cfQ=a;const i=$("#cf-q");if(i)i.value=a;drawCFRows()},80)}
  else if(act==="fu"){fuRep=a;fuPer=b;fuSt="open";$("#q").value="";go("#rr/followup");setTimeout(renderDU,60)}
  else if(act==="faq"){$("#q").value="";go("#faq");setTimeout(()=>{const i=$("#fq-q");if(i){i.value=a;i.dispatchEvent(new Event("input"))}const d=document.querySelector("#fq-body details");if(d)d.open=true},80)}
  else if(act==="copy"){navigator.clipboard.writeText(a).then(()=>toast("Copied"),()=>toast("Couldn't copy"))}
  else if(act==="tool"){TOOLS_FN[a]&&TOOLS_FN[a](el)}
});

/* ---------- Toolbox ---------- */
VIEWS.push("toolbox");
const tb=document.createElement("section");tb.className="view";tb.id="v-toolbox";
const tool=(t,d,act,a)=>`<a class="tool" data-act="${act}" data-a="${esc(a)}"><b>${t}</b><span>${d}</span></a>`;
tb.innerHTML=`<div class="vh"><div><h2>Toolbox</h2><p class="lede">Everything you do often, in one place: replies and reminders, logging, downloads, calculators and quick links.</p></div></div>
 <h3>Replies and reminders</h3><div class="grid g3">
  ${tool("DU status reply for IEGSD","Pick DUs and years, then copy the reply table straight into Outlook.","go","#rr/status")}
  ${tool("Follow-up list and reminder email","List every DU still owing a report and draft the reminder with all addresses.","go","#rr/followup")}
  ${tool("DU profile","Contacts, compliance history, files and REM membership for one DU.","go","#rr/followup")}</div>
 <h3>Log and update</h3><div class="grid g3">
  ${tool("Log a DU submission","NM, DER, hosting capacity or RPS: open the matrix and click the DU's cell.","go","#rr/nm")}
  ${tool("Log an incoming correspondence","Add a letter or email to the division log and assign it.","go","#corr")}
  ${tool("Upload the GSMD NM &amp; DER list","Refresh the installations dashboard for the whole team.","go","#nm/installations")}
  ${tool("Upload TransCo FIT-All file","Monthly subsidiary ledger and fund monitoring workbook.","go","#fit/fund")}
  ${tool("Upload TransCo GEA-All file","GEA-All fund workbook and GEA subsidiary ledger.","go","#gea/fund")}
  ${tool("Update rule-making board","Move a rule to its next stage or set its target date.","go","#rule-making")}</div>
 <h3>Public consultations</h3><div class="grid g3">
  ${tool("PubCon Desk","Checklist, details, links, emails and the document generator: Notice, template for comments, attendance sheet, consolidated comments, presentation.","go","#pubcon")}
  ${tool("Short link, QR code, Teams meeting","Quick link tools at the top of the PubCon Desk page.","go","#pubcon")}
  ${tool("Consultations list","All consultations with dates and status.","go","#consultations")}</div>
 <h3>Downloads</h3><div class="grid g3">
  ${tool("Compliance matrix (Excel)","One sheet per report: every DU against every period, with status.","tool","xlsMatrix")}
  ${tool("DU directory (Excel)","All DUs with grid, region, net-metering status, emails and phones.","tool","xlsDus")}
  ${tool("Who has not filed (Excel)","DUs with no record for the current period of each report.","tool","xlsMissing")}
  ${tool("Incoming correspondences (Excel)","Summary, pending and completed sheets.","tool","xlsCorr")}
  ${tool("RPS compliance workbook","MOS-PDD workbook with the portal's updates applied.","go","#rps/workbook")}
  ${tool("NM &amp; DER monthly report","Word, PDF and Excel from the latest GSMD list.","go","#nm/installations")}</div>
 <h3>Calculators</h3><div class="grid g2">
  <div class="card calc"><h4>Deadline calculator</h4><div class="grid g3"><div><label>Start date</label><input type="date" id="tc-d1"></div><div><label>Number of days</label><input type="number" id="tc-n" value="15"></div><div><label>Count</label><select id="tc-m"><option value="c">Calendar days</option><option value="w">Working days (Mon–Fri)</option></select></div></div><div class="out" id="tc-o1"></div>
   <div class="grid g2"><div><label>From</label><input type="date" id="tc-a"></div><div><label>To</label><input type="date" id="tc-b"></div></div><div class="out" id="tc-o2"></div><div class="small muted" style="margin-top:6px">Working days skip Saturdays and Sundays only. Holidays are not excluded, so check the calendar for those.</div></div>
  <div class="card calc"><h4>Capacity factor</h4><div class="grid g3"><div><label>Generation, MWh</label><input type="number" id="cf-g" placeholder="e.g. 2400"></div><div><label>Capacity, MW</label><input type="number" id="cf-c" placeholder="e.g. 2.04"></div><div><label>Period</label><select id="cf-h"><option value="8760">Year (8,760 h)</option><option value="8784">Leap year (8,784 h)</option><option value="744">31-day month</option><option value="720">30-day month</option><option value="672">28-day month</option></select></div></div><div class="out" id="cf-o"></div>
   <label>Or: expected generation at a capacity factor of (%)</label><input type="number" id="cf-p" placeholder="e.g. 16"><div class="out" id="cf-o2"></div></div>
  <div class="card calc"><h4>Bill impact of a per-kWh charge</h4><div class="grid g2"><div><label>Rate, ₱/kWh</label><input type="number" step="any" id="bi-r" placeholder="e.g. 0.1189"></div><div><label>Monthly consumption, kWh</label><input type="number" id="bi-k" value="200"></div></div><div class="out" id="bi-o"></div><div class="small muted" style="margin-top:6px">Use the approved FIT-All or GEA-All rate from the Rate cases page. Shown before VAT.</div></div>
  <div class="card calc"><h4>Unit converter</h4><div class="grid g2"><div><label>Value</label><input type="number" step="any" id="uc-v" value="1"></div><div><label>Unit</label><select id="uc-u"><option value="kW">kW</option><option value="MW" selected>MW</option><option value="GW">GW</option><option value="kWh">kWh</option><option value="MWh">MWh</option><option value="GWh">GWh</option></select></div></div><div class="out" id="uc-o"></div></div></div>
 <h3>Quick links</h3><div class="grid g4">
  <a class="tool" href="https://www.erc.gov.ph" target="_blank" rel="noopener"><b>ERC website</b><span>Issuances and case records</span></a>
  <a class="tool" href="https://urr.erc.ph" target="_blank" rel="noopener"><b>OURRS</b><span>DU monthly reports and RPS attachments</span></a>
  <a class="tool" href="https://outlook.office.com/mail/mos.red@erc.ph/" target="_blank" rel="noopener"><b>mos.red mailbox</b><span>Division inbox in Outlook</span></a>
  <a class="tool" id="tb-od" target="_blank" rel="noopener"><b>OneDrive: DU Submissions</b><span>All DU files by report and period</span></a>
  <a class="tool" href="https://doe.gov.ph" target="_blank" rel="noopener"><b>DOE</b><span>FIT summaries and GEA notices</span></a>
  ${tool("External links","Dashboards and sheets the team has saved.","go","#dashboards")}
  ${tool("Ask RED","Search everything or ask a question (Ctrl+K).","go","#search")}</div>`;
const foot=document.querySelector("main footer.pg");foot?foot.parentNode.insertBefore(tb,foot):document.querySelector("main").appendChild(tb);
try{$("#tb-od").href=OD_BASE+encodeURIComponent(OD_ROOT)}catch(e){}

const saveXlsx=async(wb,name)=>{const data=new Blob([XLSX.write(wb,{bookType:"xlsx",type:"array"})],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});const ns=await claude.use("downloads");await ns.save({filename:name,data})};
const busy=async(el,fn)=>{const b=el.querySelector("b"),t=b.textContent;b.textContent="Preparing…";try{await loadScript(LIB.xlsx);await fn()}catch(e){toast("Couldn't prepare the file: "+(e.message||e))}b.textContent=t};
const TOOLS_FN={
 xlsMatrix:el=>busy(el,async()=>{const wb=XLSX.utils.book_new();sortedReports().forEach(r=>{const ents=entitiesFor(r),ps=r.periods||[];const rows=[[r.entities==="DU"?"DU":"Entity","Name","Grid",...ps]];ents.forEach(e=>rows.push([e.code,e.name||"",e.grid||"",...ps.map(p=>{const s=subFor(r,e.code,p);return s?(s.status||"Logged"):""})]));const ws=XLSX.utils.aoa_to_sheet(rows);ws["!cols"]=[{wch:16},{wch:44},{wch:10},...ps.map(()=>({wch:14}))];XLSX.utils.book_append_sheet(wb,ws,String(r.short||r.name).replace(/[\\/?*[\]:]/g," ").slice(0,31))});await saveXlsx(wb,"RED compliance matrix "+today()+".xlsx")}),
 xlsDus:el=>busy(el,async()=>{const rows=[["Code","Name","Grid","Region","Net-metering status","Emails","Phones"]];S.dus.slice().sort((a,b)=>String(a.code).localeCompare(b.code)).forEach(d=>{const c=ducFor(d.code)||{};rows.push([d.code,d.name||"",d.grid||"",d.region||"",d.status||"",(c.emails||[]).join("; "),(c.phones||[]).join("; ")])});const ws=XLSX.utils.aoa_to_sheet(rows);ws["!cols"]=[{wch:16},{wch:46},{wch:10},{wch:14},{wch:30},{wch:60},{wch:36}];const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,"DU directory");await saveXlsx(wb,"RED DU directory "+today()+".xlsx")}),
 xlsMissing:el=>busy(el,async()=>{const wb=XLSX.utils.book_new();sortedReports().filter(r=>r.entities==="DU").forEach(r=>{const p=curPer(r);const rows=[["DU","Name","Grid","Status for "+p,"Emails"]];entitiesFor(r).forEach(e=>{const s=subFor(r,e.code,p);if(s&&!/Noncompliant|Deficient|Late/.test(s.status||""))return;const c=ducFor(e.code)||{};rows.push([e.code,e.name||"",e.grid||"",s?s.status:"No record",(c.emails||[]).join("; ")])});const ws=XLSX.utils.aoa_to_sheet(rows);ws["!cols"]=[{wch:16},{wch:44},{wch:10},{wch:20},{wch:60}];XLSX.utils.book_append_sheet(wb,ws,String((r.short||r.name)+" "+p).replace(/[\\/?*[\]:]/g," ").slice(0,31))});await saveXlsx(wb,"RED still owing "+today()+".xlsx")}),
 xlsCorr:el=>busy(el,async()=>{await corrDownload()})};

/* calculators */
const D=v=>v?new Date(v+"T00:00:00"):null,fmtD=d=>d.toLocaleDateString(undefined,{weekday:"long",year:"numeric",month:"long",day:"numeric"});
function calc(){const d1=D($("#tc-d1").value),n=+$("#tc-n").value||0,m=$("#tc-m").value;
  if(d1){const x=new Date(d1);if(m==="c")x.setDate(x.getDate()+n);else{let k=0;const step=n<0?-1:1;while(k<Math.abs(n)){x.setDate(x.getDate()+step);if(x.getDay()%6!==0)k++}}
   const wk=x.getDay()%6===0;$("#tc-o1").innerHTML=`<b>${esc(fmtD(x))}</b>${wk&&m==="c"?" · falls on a weekend":""}`}else $("#tc-o1").textContent="Pick a start date.";
  const a=D($("#tc-a").value),b=D($("#tc-b").value);if(a&&b){const cal=Math.round((b-a)/864e5);let w=0;const s=cal>=0?1:-1;const x=new Date(a);for(let i=0;i<Math.abs(cal);i++){x.setDate(x.getDate()+s);if(x.getDay()%6!==0)w++}$("#tc-o2").innerHTML=`<b>${cal.toLocaleString()}</b> calendar days · <b>${(s*w).toLocaleString()}</b> working days`}else $("#tc-o2").textContent="Pick two dates to count the days between them.";
  const g=+$("#cf-g").value,c=+$("#cf-c").value,h=+$("#cf-h").value,p=+$("#cf-p").value;$("#cf-o").innerHTML=g>0&&c>0?`Capacity factor: <b>${(g/(c*h)*100).toFixed(2)}%</b> · maximum possible ${(c*h).toLocaleString(undefined,{maximumFractionDigits:1})} MWh`:"Enter generation and capacity.";
  $("#cf-o2").innerHTML=c>0&&p>0?`Expected generation: <b>${(c*h*p/100).toLocaleString(undefined,{maximumFractionDigits:1})} MWh</b> (${(c*h*p/100000).toLocaleString(undefined,{maximumFractionDigits:3})} GWh)`:"Enter capacity above and a capacity factor.";
  const r=+$("#bi-r").value,k=+$("#bi-k").value;$("#bi-o").innerHTML=r>0&&k>0?`<b>₱${(r*k).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}</b> per month · ₱${(r*k*12).toLocaleString(undefined,{maximumFractionDigits:2})} per year · ₱${(r*1000).toLocaleString(undefined,{maximumFractionDigits:2})} per MWh`:"Enter a rate and a consumption.";
  const v=+$("#uc-v").value,u=$("#uc-u").value;const P={kW:1,MW:1e3,GW:1e6},E={kWh:1,MWh:1e3,GWh:1e6};const f=x=>x.toLocaleString(undefined,{maximumFractionDigits:6});
  $("#uc-o").innerHTML=P[u]?Object.keys(P).map(k2=>`<b>${f(v*P[u]/P[k2])}</b> ${k2}`).join(" · ")+`<div class="small">Running all year: ${f(v*P[u]*8760/1e6)} GWh</div>`:Object.keys(E).map(k2=>`<b>${f(v*E[u]/E[k2])}</b> ${k2}`).join(" · ")}
$("#tc-d1").value=today();$("#tc-a").value=today();tb.addEventListener("input",calc);tb.addEventListener("change",calc);calc();

/* ---------- navigation ---------- */
const nav=$("#nav"),ov=nav.querySelector('a[data-v="overview"]');
ov.insertAdjacentHTML("afterend",`<a href="#search" data-v="search">Ask RED</a><a href="#toolbox" data-v="toolbox">Toolbox</a>`);

/* ---------- Overview: quick actions, needs attention, tidy "recently updated" ---------- */
$("#ov-hubs").insertAdjacentHTML("beforebegin",`<div class="qa"><a class="btn pri" href="#search">Ask RED</a><a class="btn" href="#rr/nm">+ Log submission</a><a class="btn" href="#corr">+ Log incoming</a><a class="btn" href="#rr/status">DU status reply</a><a class="btn" href="#rr/followup">Follow-ups</a><a class="btn" href="#toolbox">Toolbox</a></div>`);
$("#ov-stats").insertAdjacentHTML("afterend",`<div class="card" style="margin-top:14px"><h4>Needs attention</h4><div class="attn" id="ov-attn"></div></div>`);
function overviewPlus(){const el=$("#ov-attn");if(!el)return;const it=[];
  const pend=(S.corr||[]).filter(c=>c.state!=="Completed");const dorm=pend.filter(c=>corrCatOf(c)==="Dormant").length,fu=pend.filter(c=>corrCatOf(c)==="For Follow Up").length,nw=pend.filter(c=>corrCatOf(c)==="New").length;
  if(nw)it.push([`${nw} new correspondence${nw===1?"":"s"} this week`,"#corr","blue"]);if(fu)it.push([`${fu} correspondence${fu===1?"":"s"} for follow-up (8–30 days)`,"#corr","sun"]);if(dorm)it.push([`${dorm} correspondence${dorm===1?"":"s"} dormant for over 30 days`,"#corr","red"]);
  sortedReports().filter(r=>r.entities==="DU").forEach(r=>{const p=curPer(r);if(!p)return;const s=periodStats(r,p);const nr=entitiesFor(r).filter(e=>!subFor(r,e.code,p)).length;if(nr)it.push([`${r.short||r.name} · ${p}: ${nr} of ${s.expected} DUs have no record yet`,"#rr/"+r.id,"sun"]);if(s.iss)it.push([`${r.short||r.name} · ${p}: ${s.iss} deficient, late or noncompliant`,"#rr/"+r.id,"red"])});
  const rv=S.subs.filter(s=>s.status==="Received").length;if(rv)it.push([`${rv.toLocaleString()} filings received and not yet reviewed`,"#rr/nm","blue"]);
  S.rules.filter(r=>r.kind==="pending"&&r.target&&r.target<today()).forEach(r=>it.push([`Past target date: ${r.title}`,"#pending","red"]));
  upcoming(30).slice(0,4).forEach(([d,t,h])=>it.push([`${t} — ${fmtDate(d)}`,h,"green"]));
  el.innerHTML=it.length?it.map(([t,h,c])=>`<a href="${esc(h)}"><span>${esc(t)}</span>${chip(c==="red"?"Act":c==="sun"?"Follow up":c==="blue"?"Review":"Upcoming",c)}</a>`).join(""):`<div class="small">Nothing needs attention right now.</div>`;
  /* recently updated: fold bulk updates of the same report on the same day into one line */
  const rec=[...S.rules.map(r=>[r,r.kind==="pending"?"#pending":"#promulgated",r.title]),...S.cons.map(r=>[r,"#consultations",r.title]),...S.rcs.map(r=>[r,"#rate-cases",(r.case||"")+" "+(r.subject||"")]),...(S.corr||[]).filter(r=>r.src!=="excel"||String(r.updatedAt||"")>"2026-12-04").map(r=>[r,"#corr","Correspondence No. "+(r.no||"")+" · "+String(r.from||"").split("\n")[0]])].filter(x=>x[0].updatedAt).map(([r,h,t])=>({at:r.updatedAt,by:r.updatedBy,h,t}));
  const g={};S.subs.forEach(s=>{if(!s.updatedAt)return;const k=s.report+"|"+String(s.updatedAt).slice(0,10)+"|"+(s.updatedBy||"");(g[k]=g[k]||[]).push(s)});
  Object.values(g).forEach(l=>{l.sort((a,b)=>String(b.updatedAt).localeCompare(a.updatedAt));const s=l[0];if(l.length>3)rec.push({at:s.updatedAt,by:s.updatedBy,h:"#rr/"+s.report,t:`${s.reportName||s.report}: ${l.length} filings updated`});else l.forEach(x=>rec.push({at:x.updatedAt,by:x.updatedBy,h:"#rr/"+x.report,t:`${x.entity} · ${x.reportName||x.report} ${x.period}: ${x.status}`}))});
  rec.sort((a,b)=>String(b.at).localeCompare(a.at));const o=$("#ov-recent");if(o&&rec.length)o.innerHTML=rec.slice(0,8).map(r=>`<div><a href="${esc(r.h)}">${esc(r.t)}</a><span class="small" style="white-space:nowrap">${esc(ago(r.at))}${r.by?" · "+esc(who(r.by)):""}</span></div>`).join("")}
const _ro=renderOverview;renderOverview=function(){_ro();try{overviewPlus()}catch(e){console.error(e)}};
const _ra=renderAll;renderAll=function(){_ra();try{if(location.hash==="#search"||$("#v-search").classList.contains("on"))ask(lastQ)}catch(e){}};

route();renderOverview();if(location.hash==="#search")ask("");
})();
