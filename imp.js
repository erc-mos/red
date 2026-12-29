/* RED portal: bulk-update filings from a spreadsheet, with a preview of every status change, a DU name matcher and undo.
   Loaded after the main script; uses its globals. */
(function(){
"use strict";
S.imports=S.imports||[];let ALIAS={};
const view=$("#v-import");if(!view)return;
const card=document.createElement("div");card.className="card";card.id="bi-card";card.style.marginBottom="14px";
card.innerHTML=`<h4>Bulk-update filings from a spreadsheet</h4>
 <p class="small">Upload an Excel or CSV sheet with one row per DU (a DU column, a status column, and optionally period, date received and remarks). Nothing is saved until you check the preview and press <b>Apply</b>. Every batch can be undone.</p>
 <div class="ops-row" style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end">
  <div class="f" style="margin:0"><label>Report</label><select id="bi-rep" style="border:1px solid var(--line);border-radius:8px;padding:5px 8px"></select></div>
  <div class="f" style="margin:0"><label>Period, if the sheet has none</label><select id="bi-per" style="border:1px solid var(--line);border-radius:8px;padding:5px 8px"></select></div>
  <div class="f" style="margin:0"><label>Sheet (.xlsx, .xls, .csv)</label><input type="file" id="bi-file" accept=".xlsx,.xlsm,.xls,.csv"></div>
  <label class="small" style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="bi-blank"> Only fill DUs with no record (don't change existing statuses)</label></div>
 <div class="f" style="margin-top:8px"><label>…or paste rows (with a header row) from Excel</label><textarea id="bi-paste" rows="3" style="width:100%" placeholder="DU&#9;Status&#9;Date received&#9;Remarks"></textarea><button class="btn sm" id="bi-pgo" style="margin-top:6px">Read pasted rows</button></div>
 <div id="bi-out"></div>
 <h4 style="margin-top:18px">Past batches</h4><div id="bi-hist" class="small"></div>`;
view.querySelector(".vh").insertAdjacentElement("afterend",card);
const vh=view.querySelector(".vh h2");if(vh)vh.textContent="Bulk update filings";const ld=view.querySelector(".vh .lede");if(ld)ld.textContent="Bulk-update filings from a spreadsheet, with a preview and undo. The one-time move from the Claude portal is at the bottom.";

let rep="",per="",rows=[],cols={},hdr=[],fileName="";
const REX={du:/^(du|du code|code|entity|ec|distribution utility|utility|du name|name of du|name|cooperative|electric cooperative)$|^du\b|utility/i,period:/period|month|quarter|coverage|year/i,status:/status|compliance|remark.?s? on compliance/i,received:/date.*(received|submitted|filed)|^received|^submitted|^date/i,remarks:/remark|finding|note|comment/i};
const reps=()=>sortedReports().filter(r=>r.entities==="DU"||(r.entityList||[]).length);
function fill(){const R=reps();if(!R.find(r=>r.id===rep))rep=(R.find(r=>r.id==="rps")||R[0]||{}).id;const r=R.find(x=>x.id===rep);if(!r)return;if(!(r.periods||[]).includes(per))per=(r.periods||[])[0]||"";
  $("#bi-rep").innerHTML=R.map(x=>`<option value="${esc(x.id)}" ${x.id===rep?"selected":""}>${esc(x.short||x.name)}</option>`).join("");
  $("#bi-per").innerHTML=(r.periods||[]).map(p=>`<option ${p===per?"selected":""}>${esc(p)}</option>`).join("")}
/* ---------- DU matcher ---------- */
const STOP=/\b(electric|cooperative|coop|inc|incorporated|corporation|corp|company|co|power|light|and|the|of|distribution|utility|ec)\b/gi;
function duIndex(){const m=new Map();const add=(k,code,how)=>{k=normCode(k);if(k&&!m.has(k))m.set(k,[code,how])};
  const all=[...(S.dus||[]),...((typeof DUC!=="undefined"&&DUC)||[])];
  all.forEach(d=>{add(d.code,d.code,"code")});all.forEach(d=>{const n=d.name||"";add(n,d.code,"name");const p=n.match(/\(([^)]+)\)/);if(p)add(p[1],d.code,"code in name");add(n.replace(/\([^)]*\)/g,"").replace(STOP,""),d.code,"name")});
  Object.entries(ALIAS).forEach(([a,c])=>add(a,c,"saved alias"));return m}
function matchDU(v,ix,ents){v=String(v||"").trim();if(!v)return null;const tryK=(k,how)=>{const h=ix.get(normCode(k));return h&&(!ents||ents.has(normCode(h[0])))?{code:h[0],how:how||h[1]}:null};
  let r=tryK(v);if(r)return r;const p=v.match(/\(([^)]+)\)/);if(p&&(r=tryK(p[1],"code in name")))return r;
  r=tryK(v.replace(/\([^)]*\)/g,"").replace(STOP,""),"name");if(r)return r;
  const first=v.split(/[\s,–-]+/)[0];if(first.length>=4&&(r=tryK(first,"first word")))return r;
  const vn=normCode(v.replace(STOP,""));if(vn.length>=6){for(const [k,h] of ix){if(k.length>=6&&(k.includes(vn)||vn.includes(k))&&(!ents||ents.has(normCode(h[0]))))return{code:h[0],how:"partial name"}}}
  return null}
/* ---------- value normalisers ---------- */
function normStatus(v){const t=String(v||"").trim().toLowerCase();if(!t)return null;
  if(/^(n\/?a|exempt|not applicable)/.test(t))return"Exempt";if(/defici|incomplete|lacking|insufficient|partial|not (yet )?(fully|complete\b)|wrong (template|format|period)/.test(t))return"Deficient";
  /* "not complied", "not yet submitted", "hasn't filed", "yet to comply", "no report filed": check before the words complied / submitted / filed */
  const neg=/non.?compli|no submission|^no$|^none$|missing|\b(not|never|(has|have|had|did|does)n['’]?t|yet to)\s+((yet|been|be|to)\s+)*(compl|submi|receiv|fil(e|ed|ing)\b)|\bno (report|filing|record)s?( yet)?( (was|were|has been|have been))?( (filed|submitted|received)|$)/.test(t);
  /* mixed wording such as "Complied, hard copy not yet received" is left for a person to decide */
  if(neg)return/^(compli|complete|submitted|received|filed)/.test(t)?null:"Noncompliant";
  if(/\blate(ly)?\b|\bbelated/.test(t))return"Late";if(/under review|for review|evaluat/.test(t))return"Under review";
  if(/^compli|complied|^complete|^ok$|^yes$|✓|✔/.test(t))return"Compliant";if(/received|submitted|filed/.test(t))return"Received";
  const ex=STATUSES.find(s=>s.toLowerCase()===t);return ex||null}
const MON=["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];
function normPeriod(v,r){if(v instanceof Date&&!isNaN(v))return MON[v.getMonth()].replace(/^./,c=>c.toUpperCase())+" "+v.getFullYear();const t=String(v||"").trim();if(!t)return null;const P=r.periods||[];
  const exact=P.find(p=>p.toLowerCase()===t.toLowerCase());if(exact)return exact;
  const y=(t.match(/(19|20)\d\d/)||[])[0];const mi=MON.findIndex(m=>t.toLowerCase().includes(m));
  if(y&&mi>=0){const c=MON[mi].replace(/^./,x=>x.toUpperCase())+" "+y;return c}
  const q=t.match(/Q\s*([1-4])/i);if(y&&q)return`${y} Q${q[1]}`;const s=t.match(/S\s*([12])|([12])(st|nd) sem/i);if(y&&s)return`${y} S${s[1]||s[2]}`;
  if(y&&/^\s*(19|20)\d\d\s*(annual)?\s*$/i.test(t))return P.includes(y+" Annual")?y+" Annual":P.includes(y)?y:y+" Annual";return null}
function normDate(v){if(v instanceof Date&&!isNaN(v))return new Date(v.getTime()-v.getTimezoneOffset()*6e4).toISOString().slice(0,10);const t=String(v||"").trim();if(!t)return"";
  if(/^\d{4}-\d\d-\d\d/.test(t))return t.slice(0,10);if(/^\d{5}$/.test(t)){const d=new Date(Date.UTC(1899,11,30)+(+t)*864e5);return d.toISOString().slice(0,10)}
  const d=new Date(t);return isNaN(d)?"":new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)}
/* ---------- read ---------- */
async function readFile(f){await loadScript(LIB.xlsx);const wb=XLSX.read(await f.arrayBuffer(),{type:"array",cellDates:true});
  let best=null;for(const sn of wb.SheetNames){const A=XLSX.utils.sheet_to_json(wb.Sheets[sn],{header:1,raw:true,defval:"",blankrows:false});const h=findHeader(A);if(h>=0&&(!best||A.length>best.A.length))best={A,h,sn}}
  if(!best)throw new Error("Couldn't find a header row with a DU column in this file.");fileName=f.name+(wb.SheetNames.length>1?" › "+best.sn:"");load(best.A,best.h)}
function findHeader(A){for(let i=0;i<Math.min(A.length,25);i++){const r=A[i].map(x=>String(x).trim());if(r.some(c=>REX.du.test(c))&&r.filter(Boolean).length>=2)return i}return-1}
function load(A,h){hdr=A[h].map((x,i)=>String(x).trim()||"Column "+(i+1));cols={};for(const k of Object.keys(REX)){const i=hdr.findIndex((c,j)=>REX[k].test(c)&&!Object.values(cols).includes(j));if(i>=0)cols[k]=i}
  if(cols.du==null)cols.du=0;rows=A.slice(h+1).filter(r=>r.some(x=>String(x).trim()));preview()}
/* ---------- preview ---------- */
let plan=[];const pick={};
function preview(){const out=$("#bi-out");const r=reps().find(x=>x.id===rep);if(!r||!rows.length){out.innerHTML="";return}
  const ents=new Set(entitiesFor(r).map(e=>normCode(e.code)));const ix=duIndex();const onlyBlank=$("#bi-blank").checked;const SUBS=S.subs;
  const cs=(k,l)=>`<label class="small">${l} <select data-col="${k}" style="border:1px solid var(--line);border-radius:6px;padding:3px 6px"><option value="">(none)</option>${hdr.map((c,i)=>`<option value="${i}" ${cols[k]===i?"selected":""}>${esc(c)}</option>`).join("")}</select></label>`;
  plan=rows.map((row,i)=>{const raw=row[cols.du];const m=pick[i]?{code:pick[i],how:"picked"}:matchDU(raw,ix,ents);
    const p=cols.period!=null?normPeriod(row[cols.period],r):per;const stt=cols.status!=null?normStatus(row[cols.status]):null;
    const rc=cols.received!=null?normDate(row[cols.received]):"";const rm=cols.remarks!=null?String(row[cols.remarks]||"").trim():"";
    const err=!raw?"empty":!m?"DU not recognised":!p?"period not recognised":cols.status!=null&&!stt&&String(row[cols.status]).trim()?`status "${String(row[cols.status]).slice(0,30)}" not recognised`:!stt&&!rc&&!rm?"nothing to update":"";
    const cur=m&&p?SUBS.find(s=>s.report===r.id&&normCode(s.entity)===normCode(m.code)&&s.period===p):null;
    const newSt=stt||(cur?cur.status:"Received");let act=err?"skip":!cur?"new":(onlyBlank?"keep":(cur.status!==newSt||(rc&&rc!==cur.received)||(rm&&!String(cur.remarks||"").includes(rm))?"change":"same"));
    return{i,raw,m,p,stt:newSt,rc,rm,cur,act,err}});
  const dups={};plan.filter(x=>x.m&&x.p&&x.act!=="skip").forEach(x=>{const k=x.m.code+"|"+x.p;(dups[k]=dups[k]||[]).push(x)});Object.values(dups).forEach(L=>{if(L.length>1)L.slice(0,-1).forEach(x=>{x.act="skip";x.err="duplicate row (the last one is used)"})});
  const tr={};plan.filter(x=>x.act==="new"||x.act==="change").forEach(x=>{const k=x.cur&&x.cur.status===x.stt?`${x.stt} (date or remarks only)`:`${x.cur?x.cur.status:"No record"} → ${x.stt}`;tr[k]=(tr[k]||0)+1});
  const n=k=>plan.filter(x=>x.act===k).length;const unk=plan.filter(x=>x.err==="DU not recognised");
  const opts=[...new Set([...(S.dus||[]).map(d=>d.code)])].filter(c=>ents.has(normCode(c))).sort();
  out.innerHTML=`<div class="callout" style="margin-top:12px"><b>${esc(fileName||"Pasted rows")}</b> · ${rows.length} rows · ${esc(r.name)}${cols.period==null?` · period ${esc(per)} for every row`:""}</div>
   <div style="display:flex;gap:10px;flex-wrap:wrap;margin:10px 0">${cs("du","DU column")}${cs("period","Period")}${cs("status","Status")}${cs("received","Date received")}${cs("remarks","Remarks")}</div>
   <div class="grid g4"><div class="card stat"><div class="n">${n("new")}</div><div class="l">new filings</div></div><div class="card stat"><div class="n">${n("change")}</div><div class="l">existing filings changed</div></div><div class="card stat"><div class="n" style="color:var(--muted)">${n("same")+n("keep")}</div><div class="l">${onlyBlank?"unchanged or kept":"already the same"}</div></div><div class="card stat"><div class="n" style="color:${n("skip")?"var(--red)":"var(--muted)"}">${n("skip")}</div><div class="l">skipped (see below)</div></div></div>
   ${Object.keys(tr).length?`<div style="margin-top:10px"><b class="small">Status changes</b><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">${Object.entries(tr).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<span class="chip grey">${esc(k)}: ${v}</span>`).join("")}</div></div>`:""}
   ${unk.length?`<div class="callout" style="margin-top:10px;border-color:var(--red)"><b>${unk.length} name${unk.length===1?"":"s"} not recognised.</b> Pick the DU for each; your choice is remembered as an alias for next time.</div>`:""}
   <div class="tbl" style="margin-top:10px;max-height:440px;overflow:auto"><table><thead><tr><th>Row</th><th>In the sheet</th><th>Matched DU</th><th>Period</th><th>Now</th><th>After</th><th>Received</th><th>Result</th></tr></thead><tbody>
   ${plan.map(x=>`<tr${x.act==="skip"?' style="background:var(--redbg)"':x.act==="same"||x.act==="keep"?' style="opacity:.6"':""}><td class="small">${x.i+1}</td><td class="small">${esc(String(x.raw||"").slice(0,60))}</td>
     <td>${x.err==="DU not recognised"||pick[x.i]?`<select data-pick="${x.i}" style="border:1px solid var(--line);border-radius:6px;padding:3px"><option value="">— pick —</option>${opts.map(c=>`<option ${pick[x.i]===c?"selected":""}>${esc(c)}</option>`).join("")}</select>`:x.m?`<b>${esc(x.m.code)}</b>${x.m.how!=="code"?` <span class="small muted">by ${esc(x.m.how)}</span>`:""}`:""}</td>
     <td class="small">${esc(x.p||"")}</td><td>${x.cur?chip(x.cur.status,ST_CLASS[x.cur.status]||"grey"):chip("No record","none")}</td><td>${x.act==="skip"?"":chip(x.stt,ST_CLASS[x.stt]||"grey")}</td><td class="small">${esc(x.rc||(x.cur&&x.cur.received)||"")}</td>
     <td class="small">${x.act==="skip"?`<span style="color:var(--red)">${esc(x.err)}</span>`:{new:"Add",change:"Update",same:"No change",keep:"Kept (has a record)"}[x.act]}</td></tr>`).join("")}</tbody></table></div>
   <div class="btns" style="margin-top:10px"><button class="btn pri" id="bi-go" ${n("new")+n("change")?"":"disabled"}>Apply ${n("new")+n("change")} change${n("new")+n("change")===1?"":"s"}</button><button class="btn" id="bi-clear">Clear</button></div>`;
  out.querySelectorAll("[data-col]").forEach(s=>s.onchange=()=>{const v=s.value;cols[s.dataset.col]=v===""?null:+v;preview()});
  out.querySelectorAll("[data-pick]").forEach(s=>s.onchange=()=>{if(s.value)pick[s.dataset.pick]=s.value;else delete pick[s.dataset.pick];preview()});
  $("#bi-clear").onclick=()=>{rows=[];plan=[];Object.keys(pick).forEach(k=>delete pick[k]);$("#bi-file").value="";$("#bi-paste").value="";preview()};
  $("#bi-go").onclick=apply}
async function apply(){if(!canWrite){toast("View only.");return}const r=reps().find(x=>x.id===rep);const todo=plan.filter(x=>x.act==="new"||x.act==="change");if(!todo.length)return;
  const b=$("#bi-go");b.disabled=true;const log=[];let done=0;
  try{for(const x of todo){const id=x.cur&&x.cur.id?x.cur.id:slug(`${r.id}__${x.m.code}__${x.p}`);const snap=await db.collection("submissions").doc(id).get();const before=snap.exists?snap.data():null;
      const base=before||{};const rem=x.rm?(base.remarks&&!String(base.remarks).includes(x.rm)?base.remarks+" | "+x.rm:x.rm):(base.remarks||"");
      const {id:_i,updatedAt:_u,updatedBy:_b,...keep}=base;
      await save("submissions",id,{...keep,report:r.id,reportName:r.short||r.name,entity:x.m.code,period:x.p,status:x.stt,received:x.rc||base.received||"",remarks:rem,files:base.files||[],localFiles:base.localFiles||[],importedFrom:fileName||"pasted rows"});
      log.push({id,before});done++;b.textContent=`Saving ${done}/${todo.length}…`}
    const al={};Object.entries(pick).forEach(([i,c])=>{const raw=String(rows[i]&&rows[i][cols.du]||"").trim();if(raw&&normCode(raw)!==normCode(c))al[normCode(raw)]=c});
    if(Object.keys(al).length){ALIAS={...ALIAS,...al};await db.doc("config/du-aliases").set({map:ALIAS,updatedAt:new Date().toISOString(),updatedBy:me||null})}
    await save("imports",null,{report:r.id,reportName:r.short||r.name,file:fileName||"pasted rows",count:log.length,added:log.filter(x=>!x.before).length,changed:log.filter(x=>x.before).length,rows:log,at:new Date().toISOString()});
    toast(`${log.length} filing${log.length===1?"":"s"} updated. You can undo this batch below.`,6000);rows=[];plan=[];Object.keys(pick).forEach(k=>delete pick[k]);preview()}
  catch(e){toast("Stopped after "+done+": "+(e.message||e),8000);if(log.length)try{await save("imports",null,{report:r.id,reportName:r.short||r.name,file:(fileName||"pasted rows")+" (incomplete)",count:log.length,added:log.filter(x=>!x.before).length,changed:log.filter(x=>x.before).length,rows:log,at:new Date().toISOString()})}catch(_){}}
  b.disabled=false}
function hist(){const el=$("#bi-hist");if(!el)return;const L=S.imports.slice().sort((a,b)=>String(b.at).localeCompare(String(a.at)));
  el.innerHTML=L.length?`<div class="tbl"><table><thead><tr><th>When</th><th>By</th><th>Report</th><th>File</th><th class="num">Added</th><th class="num">Changed</th><th></th></tr></thead><tbody>${L.slice(0,30).map(x=>`<tr><td style="white-space:nowrap">${esc(fmtDate(String(x.at).slice(0,10)))} ${esc(String(x.at).slice(11,16))}</td><td>${esc(who(x.updatedBy))}</td><td>${esc(x.reportName||x.report)}</td><td>${esc(x.file)}</td><td class="num">${esc(x.added||0)}</td><td class="num">${esc(x.changed||0)}</td><td>${x.undoneAt?`<span class="small muted">Undone ${esc(fmtDate(String(x.undoneAt).slice(0,10)))}</span>`:`<button class="btn sm" data-undo="${esc(x.id)}">Undo</button>`}</td></tr>`).join("")}</tbody></table></div>`:"No spreadsheet batches yet.";
  el.querySelectorAll("[data-undo]").forEach(b=>b.onclick=()=>undo(S.imports.find(x=>x.id===b.dataset.undo)))}
function undo(B){if(!B||!canWrite)return;const add=(B.rows||[]).filter(x=>!x.before).length,ch=(B.rows||[]).length-add;if(add&&!window.redIsAdmin){toast(`This batch added ${add} filing${add===1?"":"s"}, and only an admin can delete filings. Ask an admin to undo it. Nothing was changed.`,8000);return}
  openDialog({title:"Undo this import?",html:`<p>This puts back the ${ch} filing${ch===1?"":"s"} the batch changed, exactly as they were before it, and removes the ${add} filing${add===1?"":"s"} it added.</p><p class="small">Edits made to those filings after the import are lost. Removed filings cannot be brought back except by importing again.</p>`,
    footer:`<div></div><div class="btns"><button class="btn" data-cancel>Cancel</button><button class="btn danger" data-ok>Undo the batch</button></div>`,
    onMount(ov,close){ov.querySelector("[data-cancel]").onclick=close;ov.querySelector("[data-ok]").onclick=async()=>{const b=ov.querySelector("[data-ok]");b.disabled=true;let n=0;
      try{for(const x of B.rows||[]){if(x.before){const {id:_i,updatedAt:_u,updatedBy:_b,...d}=x.before;await save("submissions",x.id,d)}else try{await del("submissions",x.id)}catch(e){if(e.code!=="already_gone")throw e}n++;b.textContent=`Undoing ${n}/${B.rows.length}…`}
        const {id,...rest}=B;await save("imports",B.id,{...rest,undoneAt:new Date().toISOString()});toast("Batch undone");close()}catch(e){toast("Stopped after "+n+": "+(e.message||e),8000);b.disabled=false}}}})}
/* ---------- events ---------- */
$("#bi-rep").onchange=e=>{rep=e.target.value;per="";fill();preview()};$("#bi-per").onchange=e=>{per=e.target.value;preview()};$("#bi-blank").onchange=preview;
$("#bi-file").onchange=async e=>{const f=e.target.files[0];if(!f)return;try{Object.keys(pick).forEach(k=>delete pick[k]);await readFile(f)}catch(err){toast(err.message||String(err),6000)}};
$("#bi-pgo").onclick=()=>{const t=$("#bi-paste").value.replace(/\r/g,"").split("\n").filter(l=>l.trim());if(t.length<2){toast("Paste a header row and at least one data row");return}
  const sep=t[0].includes("\t")?"\t":",";const A=t.map(l=>l.split(sep));const h=findHeader(A);fileName="Pasted rows";Object.keys(pick).forEach(k=>delete pick[k]);load(A,h<0?0:h)};
const old=$("#imp-file")&&$("#imp-file").closest(".card");if(old){old.classList.add("adm");if(!window.redIsAdmin)old.hidden=true;old.insertAdjacentHTML("beforebegin",`<h4 class="adm" ${window.redIsAdmin?"":"hidden"} style="margin-top:18px">One-time move from the Claude portal (admin)</h4>`)}
const nav=$("#nav");const ia=nav&&nav.querySelector('a[data-v="import"]');if(ia){ia.classList.remove("adm");ia.hidden=false;ia.style.color="";ia.classList.remove("small");ia.textContent="Bulk update filings"}
const _ra=renderAll;renderAll=function(){_ra();try{if(document.querySelector(".ov"))return;fill();hist()}catch(e){console.error(e)}};
let tries=0;const iv=setInterval(()=>{if(typeof db!=="undefined"&&db){clearInterval(iv);try{db.collection("imports").onSnapshot(s=>{S.imports=s.docs.map(d=>({id:d.id,...d.data()}));hist()},e=>console.error("imports",e));db.doc("config/du-aliases").onSnapshot(d=>{ALIAS=(d.exists&&d.data().map)||{}},e=>console.error(e))}catch(e){console.error(e)}}else if(++tries>120)clearInterval(iv)},500);
fill();hist();
})();
