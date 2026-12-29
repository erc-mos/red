/* RED portal enhancements (Dec 2026):
   1 bulk-apply Compliant suggestions · 2 data freshness panel · 3 COC watch list · 4 render batching
   5 RPS reminders · 6 FIT-All / GEA-All rate history · 7 Ask RED plant answers */
(function(){
"use strict";
const st=document.createElement("style");st.textContent=`
#ov-fresh{margin-bottom:14px}#ov-fresh .fr{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;margin-top:8px}
#ov-fresh .fr a{display:block;border:1px solid var(--line);border-radius:var(--r);padding:8px 10px;text-decoration:none;color:var(--ink);background:var(--panel)}
#ov-fresh .fr a:hover{border-color:var(--green2)}#ov-fresh .fr b{display:block;font-size:13px}#ov-fresh .fr span{font-size:12px;color:var(--muted)}
.fr-dot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px;vertical-align:1px}.fr-ok{background:#2e9e5b}.fr-amb{background:#d98a14}.fr-red{background:#c8372d}.fr-na{background:#a7b0aa}
.wl{border-left:4px solid var(--sun)}.wl table td{font-size:13px}
.rate-chart{width:100%;height:auto;display:block}.rate-tip{font-size:12px;color:var(--muted)}
.plant-ans .tbl{max-height:420px;overflow:auto}`;document.head.appendChild(st);
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const daysAgo=d=>{const t=d instanceof Date?d:new Date(d);return isNaN(t)?null:Math.floor((Date.now()-t.getTime())/864e5)};
const monthEnd=ym=>{const [y,m]=String(ym).split("-").map(Number);return new Date(y,m,0)};
const mwf=v=>(+v||0).toLocaleString(undefined,{maximumFractionDigits:2});

/* ===================== 4. render batching =====================
   Many shared-data listeners each call renderAll(); during loading and big saves that meant dozens of full redraws.
   The first call runs at once; calls that follow within 150 ms are folded into one redraw. Hidden tabs wait until shown. */
(function(){const inner=renderAll;let last=0,timer=null,pending=false;
  const run=()=>{timer=null;pending=false;if(document.hidden){pending=true;return}last=Date.now();return inner.apply(this,arguments)};
  renderAll=function(){if(document.hidden){pending=true;return}const now=Date.now();if(now-last>150&&!timer){last=now;return inner.apply(this,arguments)}if(!timer)timer=setTimeout(run,150)};
  document.addEventListener("visibilitychange",()=>{if(!document.hidden&&pending){pending=false;last=Date.now();inner()}})})();

/* ===================== 1. apply all Compliant suggestions ===================== */
function applyAllDialog(){if(!canWrite){toast("View only.");return}
  const L=S.subs.filter(s=>["Received","Under review"].includes(s.status)&&s.suggest&&s.suggest.status==="Compliant");
  if(!L.length){toast("No Compliant suggestions waiting.");return}const pick=new Set(L.map(s=>s.id));
  const row=s=>`<tr><td><input type="checkbox" data-id="${esc(s.id)}" checked></td><td><b>${esc(s.entity)}</b></td><td>${esc((S.reports.find(r=>r.id===s.report)||{}).name||s.report)}</td><td>${esc(s.period)}</td><td class="small">${esc(String(s.suggest.reason||"").slice(0,120))}</td></tr>`;
  openDialog({title:`Apply ${L.length} Compliant suggestions`,wide:true,
    html:`<p class="small">Each filing below is marked <b>Compliant</b>, with "Reviewed ${today()}: <i>reason</i>" added to its remarks. Untick any you want to check yourself. The other suggestions (Deficient, Under review, Exempt, Noncompliant) are left for you.</p>
    <div class="small" style="margin:6px 0"><a href="#" id="aa-all">Select all</a> · <a href="#" id="aa-none">Select none</a> · <span id="aa-n"></span></div>
    <div class="tbl" style="max-height:52vh;overflow:auto"><table><thead><tr><th></th><th>DU</th><th>Report</th><th>Period</th><th>Automated check</th></tr></thead><tbody>${L.map(row).join("")}</tbody></table></div><div id="aa-prog" class="small" style="margin-top:8px"></div>`,
    footer:`<div></div><div class="btns"><button class="btn" data-cancel>Cancel</button><button class="btn pri" id="aa-go">Apply</button></div>`,
    onMount(ov,close){const n=()=>{ov.querySelector("#aa-n").textContent=pick.size+" selected";ov.querySelector("#aa-go").textContent=`Apply to ${pick.size}`};n();
      ov.querySelectorAll("[data-id]").forEach(c=>c.onchange=()=>{c.checked?pick.add(c.dataset.id):pick.delete(c.dataset.id);n()});
      ov.querySelector("#aa-all").onclick=e=>{e.preventDefault();ov.querySelectorAll("[data-id]").forEach(c=>{c.checked=true;pick.add(c.dataset.id)});n()};
      ov.querySelector("#aa-none").onclick=e=>{e.preventDefault();ov.querySelectorAll("[data-id]").forEach(c=>{c.checked=false});pick.clear();n()};
      ov.querySelector("[data-cancel]").onclick=close;
      ov.querySelector("#aa-go").onclick=async()=>{const b=ov.querySelector("#aa-go");if(!pick.size)return;b.disabled=true;const ids=[...pick];let ok=0,bad=0;const p=ov.querySelector("#aa-prog");
        for(const id of ids){const s=S.subs.find(x=>x.id===id);if(!s||!s.suggest){bad++;continue}try{const {id:_i,...rest}=s;const sg=rest.suggest;delete rest.suggest;delete rest.updatedAt;delete rest.updatedBy;
          await save("submissions",id,{...rest,status:"Compliant",remarks:(rest.remarks?rest.remarks+" | ":"")+`Reviewed ${today()}: ${sg.reason}`,reviewedOn:today(),suggestApplied:{...sg,on:today()}});ok++}catch(e){bad++}
          p.textContent=`Applied ${ok} of ${ids.length}${bad?` · ${bad} failed`:""}…`}
        p.textContent=`Done: ${ok} marked Compliant${bad?`, ${bad} not saved`:""}.`;toast(`${ok} filings marked Compliant`);b.textContent="Done";setTimeout(()=>{close();try{renderAll()}catch(e){}},900)}}})}
function rqButton(){const host=$("#rq-sg");if(!host||$("#rq-aa"))return;host.insertAdjacentHTML("afterend",` <button class="btn sm pri" id="rq-aa" title="Mark every filing with a Compliant suggestion as Compliant, after a preview">Apply all Compliant suggestions</button>`);$("#rq-aa").onclick=applyAllDialog}
function rqCount(){const b=$("#rq-aa");if(!b)return;const n=S.subs.filter(s=>["Received","Under review"].includes(s.status)&&s.suggest&&s.suggest.status==="Compliant").length;b.textContent=`Apply all Compliant suggestions (${n})`;b.disabled=!n}

/* ===================== 2. data freshness ===================== */
let NMDERDOC=null;(async()=>{for(let i=0;i<12&&!NMDERDOC;i++){try{const d=await db.doc("config/nmder").get();if(d.exists)NMDERDOC=d.data()}catch(e){}if(!NMDERDOC)await new Promise(r=>setTimeout(r,1500))}fresh()})();
const parseAsOf=s=>{if(!s)return null;const d=new Date(String(s).replace(/^as of\s*/i,""));return isNaN(d)?null:d};
function sources(){const L=[];
  const nm=NMDERDOC&&parseAsOf(NMDERDOC.asOf);L.push({k:"GSMD list of QEs and DER",d:nm,amb:45,red:75,go:"#uploads",note:"monthly from GSMD"});
  const coc=window.__redCoc&&parseAsOf(window.__redCoc.asOf);L.push({k:"RESources COC Database",d:coc,amb:45,red:75,go:"#uploads",note:"monthly from DOE"});
  let fit=null;try{const s=(typeof fundSnaps==="function"?fundSnaps():[]).map(x=>x.date).filter(Boolean).sort();if(s.length)fit=new Date(s[s.length-1])}catch(e){}
  try{(FUNDSNAP||[]).forEach(x=>{const d=new Date(x.date);if(!isNaN(d)&&(!fit||d>fit))fit=d})}catch(e){}
  L.push({k:"TransCo FIT-All update",d:fit,amb:45,red:75,go:"#uploads",note:"monthly from TransCo"});
  let gea=null;try{(GEAF||[]).forEach(x=>{const d=x.month?monthEnd(x.month):null;if(d&&(!gea||d>gea))gea=d});(GEAUP||[]).forEach(x=>{const d=new Date(x.date);if(!isNaN(d)&&(!gea||d>gea))gea=d})}catch(e){}
  L.push({k:"TransCo GEA-All update",d:gea,amb:45,red:75,go:"#uploads",note:"monthly from TransCo"});
  let lw=null;try{const m=(LWAP&&LWAP.rows||[]).map(r=>r.m).sort().pop();if(m)lw=monthEnd(m)}catch(e){}
  L.push({k:"WESM LWAP (IEMOP)",d:lw,amb:75,red:110,go:"#fit/lwap",note:"weekly sync"});
  let rem=null;try{rem=REMX&&REMX.asof?new Date(REMX.asof):null}catch(e){}
  L.push({k:"REM participants (IEMOP)",d:rem,amb:45,red:90,go:"#rps/rem",note:"weekly sync"});
  let rps=null;try{S.subs.forEach(s=>{if(s.report==="rps"&&s.ourrs&&s.ourrs.submitted){const d=new Date(s.ourrs.submitted);if(!isNaN(d)&&(!rps||d>rps))rps=d}})}catch(e){}
  L.push({k:"RPS filings from OURRS",d:rps,amb:40,red:70,go:"#rps/filings",note:"weekly sync"});
  return L}
function fresh(){const ov=$("#ov-hubs");if(!ov)return;let box=$("#ov-fresh");if(!box){ov.insertAdjacentHTML("afterend",`<div class="card" id="ov-fresh"></div>`);box=$("#ov-fresh")}
  const L=sources();const lvl=s=>{const a=s.d?daysAgo(s.d):null;return a==null?"na":a>s.red?"red":a>s.amb?"amb":"ok"};
  const late=L.filter(s=>["amb","red"].includes(lvl(s))).length;
  box.innerHTML=`<div class="ch"><h4>Data freshness</h4><a class="small" href="#uploads">Upload files →</a></div><div class="small muted">${late?`${late} source${late>1?"s are":" is"} due for an update.`:L.some(s=>!s.d)?(performance.now()<30000?"Checking the sources…":"Some sources have no data yet."):"Everything is up to date."} Amber: due; red: overdue.</div>
  <div class="fr">${L.map(s=>{const a=s.d?daysAgo(s.d):null;const lv=lvl(s);return`<a href="${s.go}"><b><span class="fr-dot fr-${lv}"></span>${esc(s.k)}</b><span>${s.d?`As of ${fmtDate(ymdLocal(s.d))} · ${a} days old`:(performance.now()<30000?"Loading…":"Not loaded yet")} · ${esc(s.note)}</span></a>`}).join("")}</div>`}

setTimeout(()=>{try{fresh()}catch(e){}},30500);

/* ===================== 3. COC watch list ===================== */
const todayD=()=>new Date(today());
function watch(){const C=window.__redCoc;if(!C)return{gea:[],fit:[]};const t=todayD();
  const gea=(C.gea||[]).filter(r=>!/withdraw|terminat/i.test(r.rem||"")&&!r.cod).map(r=>{const due=r.dcd?new Date(r.dcd):null;const why=[];
    if(due&&due<t&&!/^(coc|pao)$/i.test(r.coc||""))why.push(`delivery start ${r.dcd} passed, no COC/PAO`);
    if((r.gea===1||r.gea===2)&&due&&due<t)why.push(`GEA-${r.gea} project running late`);
    return why.length?{...r,why:why.join("; "),days:daysAgo(due)}:null}).filter(Boolean).sort((a,b)=>b.days-a.days);
  const fit=(C.fit||[]).filter(r=>/expired|renewal/i.test(r.st||""));return{gea,fit}}
function watchCard(kind){const id=kind+"coc-body";const host=document.getElementById(id);if(!host||!window.__redCoc)return;const W=watch();let box=document.getElementById("wl-"+kind);
  if(!box){host.insertAdjacentHTML("beforebegin",`<div class="card wl" id="wl-${kind}" style="margin-bottom:12px"></div>`);box=document.getElementById("wl-"+kind)}
  if(kind==="gea"){const L=W.gea;box.innerHTML=`<div class="ch"><h4>Watch list: ${L.length} GEA project${L.length===1?"":"s"} behind schedule</h4></div><div class="small muted">Past their delivery commencement date without a COC/PAO, or GEA-1/GEA-2 projects past delivery start and not yet operating. From the RESources COC Database as of ${esc(window.__redCoc.asOf||"")}.</div>
    ${L.length?`<div class="tbl" style="max-height:300px;overflow:auto;margin-top:8px"><table><thead><tr><th>Project</th><th>Developer</th><th>Round</th><th class="num">MW</th><th>Delivery start</th><th class="num">Days late</th><th>Why</th></tr></thead><tbody>${L.map(r=>`<tr><td><b>${esc(r.name)}</b><div class="small muted">${esc(r.prov||"")}</div></td><td>${esc(r.dev)}</td><td style="white-space:nowrap">${r.gea===6?"Special GEA-WTE":"GEA-"+esc(r.gea)}</td><td class="num">${mwf(r.mw)}</td><td style="white-space:nowrap">${esc(r.dcd)}</td><td class="num">${r.days}</td><td class="small">${esc(r.why)}</td></tr>`).join("")}</tbody></table></div>`:""}`}
  else{const L=W.fit;box.innerHTML=`<div class="ch"><h4>Watch list: ${L.length} FIT plant${L.length===1?"":"s"} with an expired PAO/COC or renewal pending</h4></div><div class="small muted">From the RESources COC Database as of ${esc(window.__redCoc.asOf||"")}.</div>
    ${L.length?`<div class="tbl" style="max-height:300px;overflow:auto;margin-top:8px"><table><thead><tr><th>Plant</th><th>Developer</th><th>Resource</th><th class="num">FIT MW</th><th>Status</th></tr></thead><tbody>${L.map(r=>`<tr title="${esc(r.rem||"")}"><td><b>${esc(r.plant)}</b><div class="small muted">${esc(r.loc||"")}</div></td><td>${esc(r.dev)}</td><td>${esc(r.res)}</td><td class="num">${r.sub!=null?mwf(r.sub):""}</td><td class="small">${esc(r.st)}</td></tr>`).join("")}</tbody></table></div>`:""}`}}
function watchOverview(){const att=$("#ov-attn")||$("#ov-fresh");if(!att||!window.__redCoc)return;const W=watch();let el=$("#ov-watch");
  if(!el){$("#ov-fresh").insertAdjacentHTML("beforeend",`<div id="ov-watch" class="small" style="margin-top:10px"></div>`);el=$("#ov-watch")}
  const RM=rpsMissing();el.innerHTML=`<b>Watch list:</b> <a href="#gea/plants">${W.gea.length} GEA projects behind schedule</a> · <a href="#fit/plants">${W.fit.length} FIT plants with expired PAO/COC or renewal pending</a> · <a href="#" id="ov-rps-rem">${RM.codes.length} DUs with no RPS filing for ${esc(RM.per)}</a>`;
  const b=$("#ov-rps-rem");if(b)b.onclick=e=>{e.preventDefault();rpsReminders()}}

/* ===================== 5. RPS reminders ===================== */
function rpsMissing(){const r=S.reports.find(x=>x.id==="rps");if(!r)return{per:"",codes:[]};const d=new Date(today());d.setDate(1);d.setMonth(d.getMonth()-1);
  const per=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][d.getMonth()]+" "+d.getFullYear();
  const okSt=/^(Compliant|Late|Received|Under review|Exempt)$/;const codes=entitiesFor(r).filter(e=>{const s=subFor(r,e.code,per);return!s||!okSt.test(s.status||"")}).map(e=>e.code);return{per,codes}}
function rpsReminders(){const m=rpsMissing();if(!m.codes.length){toast("Every DU has an RPS filing for "+m.per);return}if(typeof window.redNotices!=="function"){toast("Batch notices isn't available.");return}
  window.redNotices({rep:"rps",per:m.per,codes:m.codes,st:"all"});toast(`${m.codes.length} DUs with no RPS filing for ${m.per}: review the drafts, then send them yourself`)}
function rpsButton(){if(curHub!=="rps"||curTab!=="filings")return;const vh=$("#v-reports .vh .btns")||$("#v-reports .vh");if(!vh||$("#rps-rem"))return;
  vh.insertAdjacentHTML("beforeend",` <button class="btn pri" id="rps-rem">Draft RPS reminders</button>`);$("#rps-rem").onclick=rpsReminders}
window.redRpsReminders=rpsReminders;

/* ===================== 6. rate history ===================== */
const rateOf_=r=>{if(r.rate!=null&&r.rate!=="")return +r.rate;const m=String(r.note||"").match(/(?:GEA-All|FIT-All)[^.]*?(?:approved at|at)\s*PhP\s*([0-9]*\.[0-9]+)\s*\/kWh/i);return m?+m[1]:null};
const yearOf=r=>{const m=String(r.period||"").match(/(20\d\d)(?:\s*[–-]\s*(20\d\d))?/);return m?(m[2]||m[1]):""};
let RP=null;(async()=>{for(let i=0;i<12&&!RP;i++){try{const d=await db.doc("config/rate-periods").get();if(d.exists)RP=d.data()}catch(e){}if(!RP)await new Promise(r=>setTimeout(r,1500))}try{db.doc("config/rate-periods").onSnapshot(d=>{if(d.exists){RP=d.data();all()}},()=>{})}catch(e){}all()})();
const ymN=ym=>{const [y,m]=String(ym).split("-").map(Number);return y*12+m-1};const ymS=n=>`${Math.floor(n/12)}-${String(n%12+1).padStart(2,"0")}`;
const MON3=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];const ymL=ym=>{const n=ymN(ym);return MON3[n%12]+" "+Math.floor(n/12)};
function rateCard(charge,viewId){const v=document.getElementById(viewId);if(!v)return;let box=document.getElementById("rh-"+charge);
  if(!box){const kpi=v.querySelector(".grid.g4")||v.querySelector(".vh");kpi.insertAdjacentHTML("afterend",`<div class="card" id="rh-${charge}" style="margin-top:14px"></div>`);box=document.getElementById("rh-"+charge)}
  const key=charge==="FIT-All"?"fit":"gea";const P=((RP&&RP[key])||[]).slice().sort((a,b)=>a.from.localeCompare(b.from));
  if(!P.length){box.innerHTML=`<div class="ch"><h4>${charge} rate by billing period (PhP/kWh)</h4><button class="btn sm" id="rh-ed-${charge}">Edit periods</button></div><p class="small muted">No periods entered yet.</p>`;document.getElementById("rh-ed-"+charge).onclick=()=>periodEdit(key,charge);return}
  const nowN=ymN(today().slice(0,7));const RNG=window.__rateRng||(window.__rateRng={});const recent=RNG[key]==="recent";const start=recent?Math.max(ymN(P[0].from),(Math.floor(nowN/12)-2)*12):ymN(P[0].from),end=Math.max(nowN,ymN(P[P.length-1].from)+11)+1;
  const W=1000,H=230,L=46,R=12,T=18,B=34;const x=n=>L+(n-start)/(end-start)*(W-L-R);const max=Math.max(...P.map(p=>+p.rate||0))*1.3||0.1;const y=v=>T+(1-(v/max))*(H-T-B);
  let path="";const segs=P.map((p,i)=>{const a=ymN(p.from),b=i<P.length-1?ymN(P[i+1].from):end;return{...p,a,b}}).filter(s=>s.b>start).map(s=>({...s,a:Math.max(s.a,start)}));
  segs.forEach((s,i)=>{const v=+s.rate||0;path+=(i?`L${x(s.a)},${y(v)}`:`M${x(s.a)},${y(v)}`)+`L${x(s.b)},${y(v)}`});
  const yrs=[];for(let n=Math.ceil(start/12)*12;n<end;n+=12)yrs.push(n);
  const grid=[0,0.25,0.5,0.75,1].map(f=>{const v=max*f/1.3;return`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-dasharray="${f?"3 3":""}"/><text x="${L-6}" y="${y(v)+4}" text-anchor="end" font-size="11" fill="var(--muted)">${v.toFixed(3)}</text>`}).join("");
  const placed=[];const txt=[];const lab=segs.map(s=>{const v=+s.rate||0;const w=x(s.b)-x(s.a);const sus=/suspend/i.test(s.basis||"");const t=sus?"suspended":String(v);const tw=t.length*6.6+6;
   let cx=Math.min(Math.max(x(s.a)+w/2,L+tw/2),W-R-tw/2),ly=y(v)-6;for(let k=0;k<6;k++){const hit=placed.find(p=>Math.abs(p.cx-cx)<(p.tw+tw)/2&&Math.abs(p.ly-ly)<13);if(!hit)break;ly=Math.min(ly,hit.ly)-13}if(!(sus&&w<tw))placed.push({cx,ly,tw});
   const lead=Math.abs(ly-(y(v)-6))>1?`<line x1="${x(s.a)+w/2}" x2="${cx}" y1="${y(v)-1}" y2="${ly+3}" stroke="var(--muted)" stroke-width="0.8"/>`:"";
   if(!(sus&&w<tw))txt.push(`${lead}<text x="${cx}" y="${ly}" text-anchor="middle" font-size="11" font-weight="600" fill="var(--ink)" stroke="var(--panel)" stroke-width="4" stroke-linejoin="round" paint-order="stroke" pointer-events="none">${t}</text>`);
   return`<g><title>${ymL(ymS(s.a))} – ${ymL(ymS(s.b-1))}: ${sus?"collection suspended":"PhP"+v+"/kWh"} · ${esc(s.basis||"")}${s.case?" ("+esc(s.case)+")":""}${s.approx?" · start month approximate (next billing after the decision)":""}</title><rect x="${x(s.a)}" y="${T}" width="${Math.max(2,w)}" height="${H-T-B}" fill="${sus?"var(--redbg)":"transparent"}" opacity="${sus?0.6:1}"/></g>`}).join("");
  const nowX=nowN>=start&&nowN<end?`<line x1="${x(nowN)}" x2="${x(nowN)}" y1="${T}" y2="${H-B}" stroke="var(--sun)" stroke-dasharray="4 3"/><text x="${x(nowN)+4}" y="${T+10}" font-size="10.5" fill="var(--sun)">today</text>`:"";
  const cur=segs.filter(s=>s.a<=nowN).pop(),nxt=segs.find(s=>s.a>nowN);
  box.innerHTML=`<div class="ch"><h4>${charge} rate by billing period (PhP/kWh)</h4><div class="btns"><button class="btn sm ${recent?"":"pri"}" data-rng="all">All years</button><button class="btn sm ${recent?"pri":""}" data-rng="recent">Last 3 years</button><button class="btn sm" id="rh-ed-${charge}">Edit periods</button></div></div>
   <div class="rate-tip">${cur?`Now: <b>${/suspend/i.test(cur.basis||"")?"collection suspended":"PhP"+esc(cur.rate)+"/kWh"}</b> since ${ymL(ymS(cur.a))} billing (${esc(cur.basis||"")}).`:""} ${nxt?`Next: <b>PhP${esc(nxt.rate)}/kWh</b> from ${ymL(nxt.from)} billing.`:""} Hover a step for its basis.</div>
   <svg class="rate-chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="height:230px">${grid}${lab}<path d="${path}" fill="none" stroke="var(--green2)" stroke-width="2.4" pointer-events="none"/>${nowX}${txt.join("")}${yrs.map(n=>`<text x="${x(n)}" y="${H-12}" text-anchor="middle" font-size="11" fill="var(--muted)">${Math.floor(n/12)}</text><line x1="${x(n)}" x2="${x(n)}" y1="${H-B}" y2="${H-B+4}" stroke="var(--muted)"/>`).join("")}</svg>
   ${(()=>{const su=segs.filter(s=>/suspend/i.test(s.basis||""));if(!su.length)return"";return`<div style="margin-top:10px"><div class="small" style="font-weight:600;margin-bottom:4px">Collection suspensions</div><div class="tbl"><table><thead><tr><th>Billing months</th><th class="num">Months</th><th>Basis</th></tr></thead><tbody>${su.map(s=>`<tr><td style="white-space:nowrap">${ymL(ymS(s.a))} – ${s.b>=end?"until lifted":ymL(ymS(s.b-1))}${s.approx?" *":""}</td><td class="num">${s.b>=end?"—":s.b-s.a}</td><td class="small">${esc(s.basis||"")}</td></tr>`).join("")}</tbody></table></div></div>`})()}<details style="margin-top:6px"><summary class="small">Periods table</summary><div class="tbl" style="margin-top:6px"><table><thead><tr><th>From (billing month)</th><th>To</th><th class="num">PhP/kWh</th><th>Basis</th></tr></thead><tbody>${segs.slice().reverse().map(s=>`<tr><td>${ymL(ymS(s.a))}${s.approx?" *":""}</td><td>${s.b>=end?"—":ymL(ymS(s.b-1))}</td><td class="num">${/suspend/i.test(s.basis||"")?"suspended":esc(s.rate)}</td><td class="small">${esc(s.basis||"")}${s.case?` · ${esc(s.case)}`:""}</td></tr>`).join("")}</tbody></table></div><div class="small muted">* Start month estimated as the billing month after the decision ("effective next billing cycle").</div></details>`;
  box.querySelectorAll("[data-rng]").forEach(b=>b.onclick=()=>{RNG[key]=b.dataset.rng;rateCard(charge,viewId)});document.getElementById("rh-ed-"+charge).onclick=()=>periodEdit(key,charge)}
function periodEdit(key,charge){if(!canWrite){toast("View only.");return}const had=!!RP;let P=((RP&&RP[key])||[]).map(p=>({...p}));
  const row=(p,i)=>`<tr data-i="${i}"><td><input type="month" data-f="from" value="${esc(p.from||"")}"></td><td><input data-f="rate" value="${esc(p.rate??"")}" style="width:90px" inputmode="decimal"></td><td><input data-f="basis" value="${esc(p.basis||"")}" style="width:100%"></td><td><input data-f="case" value="${esc(p.case||"")}" style="width:120px"></td><td><button class="btn ghost sm" data-del>✕</button></td></tr>`;
  openDialog({title:`${charge} rate periods`,wide:true,html:`<p class="small">Each row is the billing month a rate starts; it runs until the next row. Use rate 0 and a basis containing "suspended" for suspended collection.</p><div class="tbl"><table><thead><tr><th>From</th><th>PhP/kWh</th><th>Basis</th><th>Case</th><th></th></tr></thead><tbody id="pe-b">${P.map(row).join("")}</tbody></table></div><button class="btn sm" id="pe-add" style="margin-top:8px">+ Add period</button>`,
    footer:`<div></div><div class="btns"><button class="btn" data-cancel>Cancel</button><button class="btn pri" id="pe-save">Save</button></div>`,
    onMount(ov,close){const tb=ov.querySelector("#pe-b");const bind=()=>tb.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>b.closest("tr").remove());bind();
      ov.querySelector("#pe-add").onclick=()=>{tb.insertAdjacentHTML("beforeend",row({},tb.children.length));bind()};ov.querySelector("[data-cancel]").onclick=close;
      ov.querySelector("#pe-save").onclick=async()=>{const rows=[...tb.querySelectorAll("tr")].map(tr=>{const g=f=>tr.querySelector(`[data-f="${f}"]`).value.trim();return{from:g("from"),rate:g("rate")===""?null:+g("rate"),basis:g("basis"),case:g("case")}}).filter(r=>/^\d{4}-\d{2}$/.test(r.from));
        const old=(RP&&RP[key])||[];rows.forEach(r=>{const o=old.find(x=>x.from===r.from);if(o&&o.approx&&o.rate===r.rate)r.approx=true});
        try{if(!had&&(await db.doc("config/rate-periods").get()).exists)throw new Error("Not saved: the saved rate periods hadn't loaded when you opened this. Close it, reload the page and try again.");
        const doc={...(RP||{}),[key]:rows,updatedAt:new Date().toISOString()};delete doc.updatedBy;await db.doc("config/rate-periods").set(doc);RP=doc;toast("Rate periods saved");close();all()}catch(e){toast(e.message||String(e),8000)}}}})}
/* ===================== 7. Ask RED: plant questions ===================== */
const TECH=[["solar",/solar/i],["wind",/wind/i],["hydro",/hydro|run.?of.?river|\bror\b|pumped|impounding/i],["biomass",/biomass/i],["geothermal",/geotherm/i],["waste",/waste|wte/i],["floating",/floating/i],["rooftop",/roof/i],["iress",/iress|storage|battery/i]];
function plantAnswer(q){const C=window.__redCoc;if(!C)return null;const ql=q.toLowerCase();
  if(!/plant|project|coc\b|pao\b|gea-?\s?\d|special gea|wte|\bfit\b|solar|wind|hydro|biomass|geotherm|iress|developer|operat|expired|renewal|withdrawn|late|delay/.test(ql))return null;
  if(/brief|accomplish|fund|balance|collection|rate case|lwap|gear price|reserve price/.test(ql))return null;
  const fitQ=/\bfit\b/.test(ql)&&!/gea/.test(ql);let R=fitQ?C.fit.map(r=>({...r,_k:"fit"})):C.gea.map(r=>({...r,_k:"gea"}));
  const rd=ql.match(/gea-?\s?(\d)/);if(!fitQ&&rd)R=R.filter(r=>r.gea===+rd[1]);if(!fitQ&&/special|wte|waste/.test(ql))R=R.filter(r=>r.gea===6||/waste/i.test(r.tech));
  TECH.forEach(([k,re])=>{if(re.test(ql))R=R.filter(r=>re.test(fitQ?r.res:r.tech))});
  ["luzon","visayas","mindanao"].forEach(g=>{if(ql.includes(g))R=R.filter(r=>String(fitQ?r.isl:r.grid).toLowerCase()===g)});
  const places=[...new Set(R.map(r=>String(fitQ?r.loc:r.prov).trim()).filter(Boolean))];const pl=places.filter(p=>p.length>3&&ql.includes(p.toLowerCase().split(",")[0]));
  if(pl.length)R=R.filter(r=>pl.some(p=>String(fitQ?r.loc:r.prov).toLowerCase().includes(p.toLowerCase().split(",")[0])));
  if(/expired|renewal/.test(ql))R=R.filter(r=>/expired|renewal/i.test(fitQ?r.st:r.rem+" "+r.coc));
  if(/withdrawn|terminat/.test(ql))R=R.filter(r=>/withdraw|terminat/i.test(r.rem||""));
  if(/operat|commission/.test(ql))R=R.filter(r=>fitQ?/^active/i.test(r.st):(r.cod||/^(coc|pao)$/i.test(r.coc||"")));
  if(/late|delay|behind/.test(ql)&&!fitQ){const w=new Set(watch().gea.map(r=>r.name));R=R.filter(r=>w.has(r.name))}
  const dev=(C[fitQ?"fit":"gea"]||[]).map(r=>r.dev).find(d=>d&&d.length>5&&ql.includes(d.toLowerCase().split(/[ ,]/)[0])&&d.toLowerCase().split(/[ ,]/)[0].length>4);if(dev&&/develop|by |of /.test(ql))R=R.filter(r=>r.dev===dev);
  const tot=R.reduce((a,r)=>a+((fitQ?r.sub:r.mw)||0),0);
  const head=`<div class="ch"><h4>${R.length} ${fitQ?"FIT plant":"GEA project"}${R.length===1?"":"s"} · ${mwf(tot)} MW</h4><a class="small" href="#${fitQ?"fit":"gea"}/plants">Open ${fitQ?"FIT":"GEA"} plants →</a></div><div class="small muted">From the RESources COC Database as of ${esc(C.asOf||"")}.</div>`;
  const rows=R.slice(0,40).map(r=>fitQ?`<tr><td><b>${esc(r.plant)}</b><div class="small muted">${esc(r.loc)}</div></td><td>${esc(r.dev)}</td><td>${esc(r.res)} ${esc(r.fit)}</td><td class="num">${r.sub!=null?mwf(r.sub):""}</td><td class="small">${esc(r.st)}</td></tr>`:`<tr><td><b>${esc(r.name)}</b><div class="small muted">${esc(r.prov)}</div></td><td>${esc(r.dev)}</td><td style="white-space:nowrap">${r.gea===6?"Special GEA-WTE":"GEA-"+esc(r.gea)}</td><td>${esc(r.tech)}</td><td class="num">${mwf(r.mw)}</td><td>${esc(r.bid??"")}</td><td class="small">${esc(r.dcd||r.ecod||"")}</td></tr>`).join("");
  return`<div class="card plant-ans" style="margin-top:12px">${head}${R.length?`<div class="tbl" style="margin-top:8px"><table><thead><tr>${fitQ?"<th>Plant</th><th>Developer</th><th>Resource</th><th class='num'>FIT MW</th><th>Status</th>":"<th>Project</th><th>Developer</th><th>Round</th><th>Technology</th><th class='num'>MW</th><th>Bid</th><th>Delivery start</th>"}</tr></thead><tbody>${rows}</tbody></table></div>${R.length>40?`<div class="small muted">First 40 shown.</div>`:""}`:`<p class="small">No plants match. Try a round (GEA-4), a technology (solar, wind) or a province.</p>`}</div>`}
const ans=$("#ask-ans");let busy=false;
function doPlant(){if(!ans||busy)return;busy=true;try{ans.querySelectorAll(".plant-ans").forEach(x=>x.remove());const q=String(($("#ask-in")&&$("#ask-in").value)||"").trim();const h=q&&plantAnswer(q);if(h)ans.insertAdjacentHTML("afterbegin",h)}catch(e){console.error(e)}setTimeout(()=>{busy=false},0)}
if(ans){new MutationObserver(()=>{if(!busy)doPlant()}).observe(ans,{childList:true});const go=$("#ask-go"),inp=$("#ask-in");if(go)go.addEventListener("click",()=>setTimeout(doPlant,250));if(inp)inp.addEventListener("keydown",e=>{if(e.key==="Enter")setTimeout(doPlant,250)})}

/* ===================== wiring ===================== */
function all(){try{rqButton();rqCount()}catch(e){}try{fresh();watchOverview()}catch(e){}try{watchCard("gea");watchCard("fit")}catch(e){}try{rateCard("FIT-All","v-fund");rateCard("GEA-All","v-gea")}catch(e){}try{rpsButton()}catch(e){}}
const _ra=renderAll;renderAll=function(){const r=_ra.apply(this,arguments);all();return r};
const _sh=show;show=function(){const r=_sh.apply(this,arguments);setTimeout(all,0);return r};
window.addEventListener("hashchange",()=>setTimeout(all,50));
if(window.__redCocP)window.__redCocP.then(()=>all());
setTimeout(all,0);setTimeout(all,3000);
})();
