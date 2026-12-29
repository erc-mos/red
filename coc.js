/* RED portal: RESources COC Database (DOE). One monthly upload feeds two tabs:
   FIT-All > FIT plants (COC) and GEA-All > GEA plants (COC), and the GEA winners map.
   Parsed rows are shared through config/coc; the original workbook is kept for download when file storage is available. */
(function(){
"use strict";
const st=document.createElement("style");st.textContent=`
.coc-kpi{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:10px 0}
.coc-kpi>div{border:1px solid var(--line);border-radius:var(--r);padding:10px 12px;background:var(--panel)}
.coc-kpi b{display:block;font-size:20px}.coc-kpi span{font-size:12px;color:var(--muted)}
.coc-tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}
.coc-tools input,.coc-tools select{border:1px solid var(--line);border-radius:8px;padding:6px 9px;font:inherit;background:var(--panel);color:var(--ink)}
.coc-st{display:inline-block;padding:1px 7px;border-radius:9px;font-size:11.5px;background:var(--grey)}
.coc-st.ok{background:var(--leaf);color:var(--green)}.coc-st.warn{background:var(--sunbg);color:var(--sun)}.coc-st.bad{background:var(--redbg);color:var(--red)}`;
document.head.appendChild(st);

let COC=null;
const num=v=>{const n=typeof v==="number"?v:parseFloat(String(v||"").replace(/,/g,""));return isFinite(n)?n:null};
const dstr=v=>{if(!v)return"";if(v instanceof Date&&!isNaN(v))return ymdLocal(v);const s=String(v).trim();return /^-+$/.test(s)?"":s};
const txt=v=>v==null?"":String(v).replace(/\s+/g," ").trim();
const mw=v=>(+v||0).toLocaleString(undefined,{maximumFractionDigits:2});

/* ---------- reading the workbook ---------- */
function findHeader(rows,need){for(let i=0;i<Math.min(rows.length,12);i++){const r=(rows[i]||[]).map(x=>txt(x).toLowerCase());if(need.every(n=>r.some(c=>c===n||c.startsWith(n))))return i}return -1}
function col(hdr,...names){const h=hdr.map(x=>txt(x).toLowerCase());for(const n of names){const i=h.findIndex(c=>c===n||c.startsWith(n));if(i>=0)return i}return -1}
function asOfOf(rows){for(const r of rows.slice(0,3))for(const c of r||[]){const m=txt(c).match(/as of\s+(.+)/i);if(m)return m[1]}return""}
async function parse(file){await loadScript(LIB.xlsx);const wb=XLSX.read(await file.arrayBuffer(),{type:"array",cellDates:true});
  const sh=n=>wb.SheetNames.find(s=>s.trim().toLowerCase()===n);
  const fitN=sh("fit plants"),geaN=sh("gea plants");if(!fitN&&!geaN)throw new Error("This workbook has no 'FIT Plants' or 'GEA Plants' sheet. Is it the RESources COC Database?");
  const out={fileName:file.name,asOf:"",fit:[],gea:[]};
  if(fitN){const rows=XLSX.utils.sheet_to_json(wb.Sheets[fitN],{header:1,raw:true,defval:null});out.asOf=asOfOf(rows)||out.asOf;const hi=findHeader(rows,["re resources","re plant"]);
    if(hi>=0){const H=rows[hi];const c={isl:col(H,"island"),res:col(H,"re resources"),fit:col(H,"fit"),dev:col(H,"re developer"),plant:col(H,"re plant"),loc:col(H,"location"),coc:col(H,"installed capacity as per coc"),coe:col(H,"installed capacity as per coe"),sub:col(H,"subscribed fit capacity"),cod:col(H,"cod per coe"),start:col(H,"start of fit"),end:col(H,"fit end term"),term:col(H,"fit term"),appr:col(H,"coc date approved"),rate:col(H,"original fit rate"),rem:col(H,"remarks"),st:col(H,"status")};
      rows.slice(hi+1).forEach(r=>{if(!r||!txt(r[c.res])||!txt(r[c.plant]))return;out.fit.push({isl:txt(r[c.isl]),res:txt(r[c.res]).toUpperCase(),fit:txt(r[c.fit]),dev:txt(r[c.dev]),plant:txt(r[c.plant]),loc:txt(r[c.loc]),coc:num(r[c.coc]),sub:num(r[c.sub]),cod:dstr(r[c.cod]),start:dstr(r[c.start]),end:dstr(r[c.end]),term:num(r[c.term]),appr:dstr(r[c.appr]),rate:num(r[c.rate]),rem:txt(r[c.rem]).slice(0,400),st:txt(r[c.st])})})}}
  if(geaN){const rows=XLSX.utils.sheet_to_json(wb.Sheets[geaN],{header:1,raw:true,defval:null});out.asOf=out.asOf||asOfOf(rows);const hi=findHeader(rows,["grid","technology","gea"]);
    if(hi>=0){const H=rows[hi];const c={grid:col(H,"grid"),tech:col(H,"technology"),gea:col(H,"gea"),dev:col(H,"re developer"),name:col(H,"project name"),addr:col(H,"address"),prov:col(H,"location"),mw:col(H,"capacity \n(mw)","capacity (mw)","capacity"),gear:col(H,"gear price"),bid:col(H,"bid price"),ecod:col(H,"expected cod"),dcd:col(H,"delivery commencement"),coa:col(H,"certificate of award"),cod:col(H,"actual cod"),rem:col(H,"remarks"),coc:col(H,"status"),cocno:col(H,"coc no"),repa:col(H,"repa-geap status")};
      rows.slice(hi+1).forEach(r=>{if(!r)return;const g=txt(r[c.gea]).match(/GEA\s*-?\s*(\d)/i);if(!g||!txt(r[c.name]))return;
        out.gea.push({gea:+g[1],grid:txt(r[c.grid]),tech:txt(r[c.tech]),dev:txt(r[c.dev]),name:txt(r[c.name]),prov:txt(r[c.prov]).replace(/\u00a0/g," ").trim(),addr:txt(r[c.addr]).slice(0,160),mw:num(r[c.mw]),gear:num(r[c.gear]),bid:num(r[c.bid]),ecod:dstr(r[c.ecod]),dcd:dstr(r[c.dcd]),cod:dstr(r[c.cod]),rem:txt(r[c.rem]).slice(0,400),coc:txt(r[c.coc]),repa:txt(r[c.repa])})})}}
  if(!out.fit.length&&!out.gea.length)throw new Error("No plant rows found in the FIT Plants or GEA Plants sheet.");
  return out}

async function upload(file){if(!canWrite){toast("View only.");return}
  if(!file)file=await pickFile(".xlsm,.xlsx,.xls");if(!file)return;toast("Reading "+file.name+"…",0);
  try{const d=await parse(file);let fileId=null;
    try{if(typeof assets!=="undefined"&&assets){const r=await assets.upload(file,{type:file.type||"application/vnd.ms-excel.sheet.macroEnabled.12"});fileId=r.id}}catch(e){}
    const u=window.redUser&&redUser();
    await db.doc("config/coc").set({...d,fileId,by:(u&&u.email)||"",updatedAt:new Date().toISOString()});
    setData({...d,fileId});toast(`RESources COC Database as of ${d.asOf||"?"} saved: ${d.fit.length} FIT plants, ${d.gea.length} GEA plants`);
  }catch(e){toast(e.message||String(e))}}
window.redCocUpload=upload;

function setData(d){COC=d;window.__redCoc=d;try{renderFit();renderGea()}catch(e){}
  const f=document.querySelector("#v-viz-gea iframe.viz-frame");if(f&&f.src){try{f.contentWindow.location.reload()}catch(e){}}}

/* ---------- views ---------- */
const foot=document.querySelector("main footer.pg");
const add=s=>{foot?foot.parentNode.insertBefore(s,foot):document.querySelector("main").appendChild(s)};
function view(id,what){const s=document.createElement("section");s.className="view";s.id="v-"+id;
  s.innerHTML=`<div class="vh" style="margin-top:4px"><div><p class="lede" id="${id}-lede">DOE's RESources COC Database: every ${what} plant with its capacity, COC/PAO, dates and status. Upload the new workbook each month; the ${what==="FIT"?"FIT-All":"GEA-All"} and ${what==="FIT"?"GEA-All":"FIT-All"} tabs both update from the same file.</p></div>
  <div class="btns"><button class="btn" data-dl>Download workbook</button><button class="btn pri" data-up>Upload RESources COC Database</button></div></div>
  <div id="${id}-body"><p class="small muted">Loading…</p></div>`;add(s);VIEWS.push(id);
  s.querySelector("[data-up]").onclick=()=>upload();s.querySelector("[data-dl]").onclick=download;return s}
async function download(){if(!COC||!COC.fileId){toast("The original workbook isn't stored. Upload it again to keep a copy.");return}
  try{const b=await (await dataFetch("/_blob/"+COC.fileId)).blob();const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=COC.fileName||"RESources COC Database.xlsm";document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500)}catch(e){toast("Download failed: "+(e.message||e))}}
view("fitcoc","FIT");view("geacoc","GEA");
const stCls=s=>/^active$/i.test(s)||/^(coc|pao)$/i.test(s)?"ok":/expired|no issuance|shutdown|withdraw|terminat|convert/i.test(s)?"bad":s?"warn":"";
const uniq=a=>[...new Set(a.filter(Boolean))].sort();
const fs={q:"",res:"",isl:"",st:""},gs={q:"",gea:"",tech:"",grid:""};
function empty(el){el.innerHTML=`<div class="card"><p>No RESources COC Database uploaded yet.</p><p class="small muted">Click <b>Upload RESources COC Database</b> (or drop it on the Upload files page). It reads the FIT Plants and GEA Plants sheets.</p></div>`}
function renderFit(){const el=document.getElementById("fitcoc-body");if(!el)return;if(!COC||!COC.fit||!COC.fit.length)return empty(el);
  const R=COC.fit;const by={};R.forEach(r=>{by[r.res]=by[r.res]||{n:0,mw:0};by[r.res].n++;by[r.res].mw+=r.sub||0});
  const act=R.filter(r=>/^active/i.test(r.st));
  const L=R.filter(r=>(!fs.res||r.res===fs.res)&&(!fs.isl||r.isl===fs.isl)&&(!fs.st||r.st===fs.st)&&(!fs.q||(r.plant+" "+r.dev+" "+r.loc).toLowerCase().includes(fs.q.toLowerCase())));
  el.innerHTML=`<div class="small muted">As of ${esc(COC.asOf||"")} · ${esc(COC.fileName||"")}</div>
  <div class="coc-kpi"><div><b>${R.length}</b><span>FIT plants</span></div><div><b>${mw(R.reduce((a,r)=>a+(r.sub||0),0))} MW</b><span>subscribed FIT capacity (COE)</span></div><div><b>${act.length}</b><span>with active COC/PAO</span></div>
  ${Object.entries(by).map(([k,v])=>`<div><b>${mw(v.mw)} MW</b><span>${esc(k)} · ${v.n} plants</span></div>`).join("")}</div>
  <div class="coc-tools"><input id="fc-q" placeholder="Search plant, developer, location" value="${esc(fs.q)}" style="width:250px">
   <select id="fc-res"><option value="">All resources</option>${uniq(R.map(r=>r.res)).map(x=>`<option ${x===fs.res?"selected":""}>${esc(x)}</option>`).join("")}</select>
   <select id="fc-isl"><option value="">All grids</option>${uniq(R.map(r=>r.isl)).map(x=>`<option ${x===fs.isl?"selected":""}>${esc(x)}</option>`).join("")}</select>
   <select id="fc-st"><option value="">All statuses</option>${uniq(R.map(r=>r.st)).map(x=>`<option ${x===fs.st?"selected":""}>${esc(x)}</option>`).join("")}</select>
   <span class="small muted">${L.length} shown</span></div>
  <div class="tbl"><table><thead><tr><th>Plant</th><th>Developer</th><th>Resource</th><th>Grid</th><th style="text-align:right">FIT capacity, MW</th><th>FIT rate</th><th>FIT period</th><th>Status</th></tr></thead><tbody>
  ${L.map(r=>`<tr title="${esc(r.rem)}"><td><b>${esc(r.plant)}</b><div class="small muted">${esc(r.loc)}</div></td><td>${esc(r.dev)}</td><td>${esc(r.res)} <span class="small muted">${esc(r.fit)}</span></td><td>${esc(r.isl)}</td><td style="text-align:right">${r.sub!=null?mw(r.sub):""}</td><td>${r.rate!=null?"₱"+esc(r.rate):""}</td><td class="small">${esc(r.start)}${r.end?" → "+esc(r.end):""}</td><td><span class="coc-st ${stCls(r.st)}">${esc(r.st||"—")}</span></td></tr>`).join("")}</tbody></table></div>`;
  const b=(id,k,ev)=>{const e=document.getElementById(id);e.addEventListener(ev,()=>{fs[k]=e.value;renderFit();if(k==="q"){const n=document.getElementById(id);n.focus();n.setSelectionRange(n.value.length,n.value.length)}})};
  b("fc-q","q","input");b("fc-res","res","change");b("fc-isl","isl","change");b("fc-st","st","change")}
const gStatus=r=>/withdraw|terminat/i.test(r.rem)?"Withdrawn":r.cod?"In operation":/^(coc|pao)$/i.test(r.coc)?r.coc.toUpperCase()+" issued":"Awarded";
function renderGea(){const el=document.getElementById("geacoc-body");if(!el)return;if(!COC||!COC.gea||!COC.gea.length)return empty(el);
  const R=COC.gea;const lab=n=>n===6?"Special GEA-WTE":"GEA-"+n;const by={};R.forEach(r=>{const k=lab(r.gea);by[k]=by[k]||{n:0,mw:0};by[k].n++;by[k].mw+=r.mw||0});
  const L=R.filter(r=>(!gs.gea||String(r.gea)===gs.gea)&&(!gs.tech||r.tech===gs.tech)&&(!gs.grid||r.grid===gs.grid)&&(!gs.q||(r.name+" "+r.dev+" "+r.prov).toLowerCase().includes(gs.q.toLowerCase())));
  el.innerHTML=`<div class="small muted">As of ${esc(COC.asOf||"")} · ${esc(COC.fileName||"")} · <a href="#gea/winners">See them on the map →</a></div>
  <div class="coc-kpi"><div><b>${R.length}</b><span>GEA plants</span></div><div><b>${mw(R.reduce((a,r)=>a+(r.mw||0),0))} MW</b><span>awarded capacity</span></div><div><b>${R.filter(r=>/^(coc|pao)$/i.test(r.coc)||r.cod).length}</b><span>with COC/PAO or in operation</span></div>
  ${Object.entries(by).map(([k,v])=>`<div><b>${mw(v.mw)} MW</b><span>${esc(k)} · ${v.n} plants</span></div>`).join("")}</div>
  <div class="coc-tools"><input id="gc-q" placeholder="Search project, developer, province" value="${esc(gs.q)}" style="width:250px">
   <select id="gc-gea"><option value="">All rounds</option>${uniq(R.map(r=>String(r.gea))).map(x=>`<option value="${esc(x)}" ${x===gs.gea?"selected":""}>${lab(+x)}</option>`).join("")}</select>
   <select id="gc-tech"><option value="">All technologies</option>${uniq(R.map(r=>r.tech)).map(x=>`<option ${x===gs.tech?"selected":""}>${esc(x)}</option>`).join("")}</select>
   <select id="gc-grid"><option value="">All grids</option>${uniq(R.map(r=>r.grid)).map(x=>`<option ${x===gs.grid?"selected":""}>${esc(x)}</option>`).join("")}</select>
   <span class="small muted">${L.length} shown</span></div>
  <div class="tbl"><table><thead><tr><th>Project</th><th>Developer</th><th>Round</th><th>Technology</th><th>Grid</th><th style="text-align:right">MW</th><th>Bid, ₱/kWh</th><th>Delivery start</th><th>Status</th></tr></thead><tbody>
  ${L.map(r=>{const s=gStatus(r);return`<tr title="${esc(r.rem)}"><td><b>${esc(r.name)}</b><div class="small muted">${esc(r.prov)}</div></td><td>${esc(r.dev)}</td><td style="white-space:nowrap">${esc(lab(r.gea))}</td><td>${esc(r.tech)}</td><td>${esc(r.grid)}</td><td style="text-align:right">${r.mw!=null?mw(r.mw):""}</td><td>${r.bid!=null?esc(r.bid):""}</td><td class="small" style="white-space:nowrap">${esc(r.dcd||r.ecod)}</td><td><span class="coc-st ${s==="Withdrawn"?"bad":s==="Awarded"?"":"ok"}">${s}</span></td></tr>`}).join("")}</tbody></table></div>`;
  const b=(id,k,ev)=>{const e=document.getElementById(id);e.addEventListener(ev,()=>{gs[k]=e.value;renderGea();if(k==="q"){const n=document.getElementById(id);n.focus();n.setSelectionRange(n.value.length,n.value.length)}})};
  b("gc-q","q","input");b("gc-gea","gea","change");b("gc-tech","tech","change");b("gc-grid","grid","change")}

/* hub tabs */
const tab=(hub,key,label,view,before)=>{const H=HUBS[hub];if(!H||H.tabs.some(x=>x[0]===key))return;const i=H.tabs.findIndex(x=>x[0]===before);H.tabs.splice(i<0?H.tabs.length:i,0,[key,label,view])};
tab("fit","plants","FIT plants (COC)","fitcoc","rates");tab("gea","plants","GEA plants (COC)","geacoc","rates");

/* shared data */
window.__redCocP=(async()=>{let ok=false;for(let i=0;i<20&&!ok;i++){try{const d=await db.doc("config/coc").get();if(d.exists){setData(d.data());ok=true}}catch(e){}if(!ok)await new Promise(r=>setTimeout(r,1500))}if(!ok){renderFit();renderGea()}
  try{db.doc("config/coc").onSnapshot(s=>{if(s.exists){const v=s.data();if(!COC||v.updatedAt!==COC.updatedAt)setData(v)}},()=>{})}catch(e){}return COC})();
if(/^#(fit|gea)\/plants$/.test(location.hash))route();
})();
