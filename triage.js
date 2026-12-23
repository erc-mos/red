/* RED portal: Overview triage. Missing target dates with one-click "Set date" · date prompt when a rule or rate case changes stage ·
   DER follow-ups checked against GSMD's list · no double counting · severity order · shorter titles · one "More" menu. */
(function(){
"use strict";
const st=document.createElement("style");st.textContent=`
#ov-recent a,#ov-up a,#ov-pend .ch>span:first-child,#ov-nodate .t{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
#ov-nodate .r{display:flex;gap:10px;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid var(--line);font-size:13.5px}#ov-nodate .r:last-child{border:0}
#ov-nodate .t{flex:1}#ov-nodate .btn{flex:none}
.ops-mq .sla{cursor:default}.ops-mq .sla>a{color:inherit;text-decoration:none}.ops-mq .sla>a:hover{text-decoration:underline}.ops-mq .sla .small{margin-top:3px}
.attn a{align-items:center}.attn a>.chip{align-self:center}
.attn .gs{display:block;font-size:12.5px;color:var(--muted);margin-top:2px}
.qa details{position:relative}.qa summary{list-style:none}.qa summary::-webkit-details-marker{display:none}
.qa .mn{position:absolute;z-index:30;top:calc(100% + 6px);left:0;min-width:200px;background:var(--panel);border:1px solid var(--line);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.14);padding:6px}
.qa .mn a{display:block;padding:8px 10px;border-radius:7px;color:var(--ink);text-decoration:none;font-size:14px}.qa .mn a:hover{background:var(--grey)}
.qa .mn .sm-only{display:none}
@media (max-width:640px){.qa>.btn:not(.pri){display:none}.qa .mn .sm-only{display:block}}`;document.head.appendChild(st);

/* one menu for the secondary shortcuts */
(function(){const qa=document.querySelector("#v-overview .qa");if(!qa)return;const A=[...qa.querySelectorAll(":scope>a")];const main=A.slice(0,4),more=A.slice(4);if(!more.length)return;
  const d=document.createElement("details");d.innerHTML=`<summary class="btn">More ▾</summary><div class="mn"></div>`;const mn=d.lastElementChild;
  main.slice(1).forEach(a=>{const c=a.cloneNode(true);c.className="sm-only";mn.appendChild(c)});more.forEach(a=>{a.className="";mn.appendChild(a)});qa.appendChild(d);
  mn.addEventListener("click",()=>{d.open=false});document.addEventListener("click",e=>{if(d.open&&!d.contains(e.target))d.open=false});document.addEventListener("keydown",e=>{if(e.key==="Escape")d.open=false})})();

/* target dates */
const stName=(k,s)=>((k==="rules"?STAGES:RC_STAGES)[(s||1)-1]||[""])[0];
const tgt=r=>((r.ms||{})[r.stage||1]||{}).target||r.target||"";
function missing(){return[...S.rules.filter(r=>r.kind==="pending"&&!tgt(r)).map(r=>({k:"rules",r,t:r.title})),...S.rcs.filter(r=>(r.stage||0)<8&&!r.nextDate).map(r=>({k:"ratecases",r,t:(r.case||"")+" "+(r.subject||r.charge||"")}))].sort((a,b)=>(b.r.stage||0)-(a.r.stage||0))}
function askDate(k,id,moved){if(!canWrite){toast("View only.");return}const get=()=>(k==="rules"?S.rules:S.rcs).find(x=>x.id===id);const r=get();if(!r)return;const s=stName(k,r.stage);
  const ru=k==="rules";openForm({title:ru?"Set a target date":"Set the next date",intro:`<p class="small"><b>${esc(ru?r.title:(r.case||"")+" "+(r.subject||""))}</b><br>${moved?`Moved to ${esc(s)}. `:`Now in ${esc(s)}. `}${ru?"When should this stage be finished?":"What happens next, and when?"} It will show in Coming up and the Calendar.</p>`,
    values:ru?{d:"",lead:((r.ms||{})[r.stage||1]||{}).lead||r.lead||""}:{d:"",ev:r.nextEvent||""},
    fields:[{key:"d",label:ru?`Target date for ${s}`:"Next date",type:"date"},ru?{key:"lead",label:"Lead (optional)"}:{key:"ev",label:"Next event",placeholder:"Hearing, evaluation, draft decision…"}],
    onSubmit:async v=>{if(!v.d)throw new Error("Pick a date, or click Cancel.");const c=get()||r;const{id:_,...rest}=c;
      if(ru){const n=c.stage||1;const m={...((c.ms||{})[n]||{}),target:v.d};if(v.lead)m.lead=v.lead;await save("rules",id,{...rest,target:v.d,ms:{...(c.ms||{}),[n]:m}})}else await save("ratecases",id,{...rest,nextDate:v.d,nextEvent:v.ev||""});toast("Date set")}})}
window.redAskDate=askDate;
function noDates(){const up=document.getElementById("ov-up");if(!up)return;let b=document.getElementById("ov-nodate");if(!b){b=document.createElement("div");b.id="ov-nodate";up.after(b)}
  const M=missing();const sig=JSON.stringify(M.map(x=>[x.r.id,x.r.stage,x.t]))+canWrite;if(b.dataset.s===sig)return;b.dataset.s=sig;if(!M.length){b.innerHTML="";return}
  b.innerHTML=`<div class="small" style="margin-top:10px;font-weight:600;color:var(--sun)">${M.length} active item${M.length===1?" has":"s have"} no target date</div>`+M.slice(0,7).map((x,i)=>`<div class="r"><span class="t" title="${esc(x.t)}">${esc(x.t)}</span>${chip(stName(x.k,x.r.stage),"grey")}${canWrite?`<button class="btn sm" data-i="${i}">Set date</button>`:""}</div>`).join("")+(M.length>7?`<div class="small muted">and ${M.length-7} more</div>`:"");
  b.querySelectorAll("[data-i]").forEach(e=>e.onclick=()=>{const x=M[+e.dataset.i];askDate(x.k,x.r.id)})}

/* ask for a date when someone moves a rule or rate case to another stage */
const _save=save;save=async function(coll,id,data){let was=null;if(id&&data&&(coll==="ratecases"||(coll==="rules"&&data.kind==="pending"))){const o=(coll==="rules"?S.rules:S.rcs).find(x=>x.id===id);if(o)was=Number(o.stage||1)}
  const out=await _save.apply(this,arguments);
  if(was!=null){const n=Number(data.stage||1);const d=coll==="rules"?((data.ms||{})[n]||{}).target:data.nextDate;if(n!==was&&n<8&&!(d&&d>=today()))setTimeout(()=>{if(!document.querySelector(".ov"))askDate(coll,id,true)},700)}return out};

/* DER: which of the DUs without a filing actually have DER on GSMD's list */
let AGG=null;(async()=>{try{const p=window.__redNmAggP;if(p)await p}catch(e){}for(let i=0;i<12&&!AGG;i++){try{const d=await db.doc("config/nmagg").get();if(d.exists){const a=d.data().agg;AGG=typeof a==="string"?JSON.parse(a):a}}catch(e){}if(!AGG)await new Promise(r=>setTimeout(r,1500))}soon()})();
function derCodes(){if(!AGG||!AGG.der||!AGG.der.du)return null;const names=Object.values(AGG.der.du).flat().map(x=>Array.isArray(x)?x[0]:x&&(x.name||x.du||x.entity)).filter(Boolean).map(String);const N=s=>normCode(s);
  const by=new Map();(S.dus||[]).forEach(d=>{by.set(N(d.code),d.code);if(d.name)by.set(N(d.name),d.code)});const set=new Set();names.forEach(n=>{const p=(n.match(/\(([^)]+)\)\s*$/)||[])[1];const c=by.get(N(n))||(p&&by.get(N(p)))||by.get(N(n.replace(/\s*\([^)]*\)\s*$/,"")));if(c)set.add(N(c))});return{set,total:names.length}}
function attn(){const el=document.getElementById("ov-attn");if(!el)return;const A=[...el.querySelectorAll(":scope>a")];if(!A.length)return;
  const six=A.map(a=>a.textContent.match(/^(\d+) correspondences? pending for over 6 months/)).find(Boolean);
  A.forEach(a=>{const sp=a.firstElementChild;if(!sp||a.dataset.tr)return;const t=sp.textContent;
    const m=t.match(/^(\d+) correspondences? dormant for over 30 days/);if(m&&six){const n=+m[1]-+six[1];a.dataset.tr=1;if(n<=0)a.remove();else sp.textContent=`${n} more correspondence${n===1?"":"s"} dormant for 1 to 6 months`;return}
    const q=t.match(/^DER · (.+?): \d+ of \d+ DUs have no record yet/);if(q){const D=derCodes();const r=S.reports.find(x=>x.id==="der");if(!r)return;if(!D||!D.set.size)return;a.dataset.tr=1;
      const L=entitiesFor(r).filter(e=>!subFor(r,e.code,q[1])&&D.set.has(normCode(e.code))).map(e=>e.code);const as=AGG.asOf||"";
      const g=document.createElement("span");g.className="gs";g.textContent=L.length?`${L.length} of these have DER on GSMD's list${as?" as of "+fmtDate(as):""}. Start with them.`:"None of these have DER on GSMD's list.";sp.appendChild(g);
      const b=a.querySelector("[data-ng]");if(b&&L.length&&window.redNotices){b.textContent=`Draft for the ${L.length}`;b.onclick=e=>{e.preventDefault();e.stopPropagation();window.redNotices({rep:"der",per:q[1],codes:L,st:"No record"})}}}});
  const rank=a=>{const c=a.querySelector(".chip:last-child");const k=c?c.className:"";return/c-red/.test(k)?0:/c-sun/.test(k)?1:/c-blue/.test(k)?2:3};
  const now=[...el.querySelectorAll(":scope>a")],want=now.map((a,i)=>[a,rank(a),i]).sort((x,y)=>x[1]-y[1]||x[2]-y[2]).map(x=>x[0]);if(want.some((a,i)=>a!==now[i]))want.forEach(a=>el.appendChild(a))}
function titles(){document.querySelectorAll("#ov-recent a,#ov-up a,#ov-pend .ch>span:first-child").forEach(e=>{if(!e.title)e.title=e.textContent})}
function run(){try{noDates()}catch(e){console.error(e)}try{attn()}catch(e){console.error(e)}try{titles()}catch(e){}}
let tm;const soon=()=>{clearTimeout(tm);tm=setTimeout(run,60)};
["ov-attn","ov-up","ov-recent","ov-pend"].forEach(i=>{const e=document.getElementById(i);if(e)new MutationObserver(soon).observe(e,{childList:true})});
const _ra=renderAll;renderAll=function(){const r=_ra.apply(this,arguments);soon();return r};soon();
})();
