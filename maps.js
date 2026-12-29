/* RED portal: Maps — NM map by DU and GEA winners map.
   Each page lives in tools/ and is shown in a frame with the portal's skin; it also opens full screen. */
(function(){
"use strict";
const st=document.createElement("style");st.textContent=`
.viz-frame{width:100%;height:900px;border:0;background:transparent;display:block;margin:0 -14px;width:calc(100% + 28px)}
.viz-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.viz-cards a.card{display:block;text-decoration:none;color:inherit;border:1px solid var(--line)}
.viz-cards a.card:hover{border-color:var(--green2)}
.viz-cards .ic{width:38px;height:38px;border-radius:9px;display:grid;place-items:center;background:var(--leaf);color:var(--green);margin-bottom:8px}
.viz-cards h4{margin:0 0 4px}.viz-cards p{margin:0;color:var(--muted);font-size:13px}
.viz-rounds{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin-top:8px}.viz-rounds>div{border:1px solid var(--line);border-radius:8px;padding:7px 9px;font-size:13px}.viz-rounds b{display:block}.viz-rounds span{font-weight:600;color:var(--green)}.viz-rounds i{display:block;font-style:normal;color:var(--muted);font-size:12px}
.viz-note{font-size:12px;color:var(--muted);margin:8px 2px 0}
@media (max-width:900px){.viz-cards{grid-template-columns:1fr}}`;document.head.appendChild(st);
const ICON={map:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/></svg>',
 wind:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 12v10M12 12 7 3M12 12l9 3M12 12 4 17"/></svg>',
 sim:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 21V14M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg>'};
const T=[
 {id:"viz-nm",hub:"nm",tab:"map",label:"NM map by DU",file:"tools/nm-map.html",icon:"map",title:"Net-metering map by DU",
  lede:"Where the net-metering QEs are: a map of every participating DU, top 10 DUs by capacity or QEs, the Luzon/Visayas/Mindanao split, growth by year, and the full DU table. Click a DU on the map for its numbers.",
  note:"Data: the latest GSMD list of QEs shared on the portal (the same list as the Installations dashboard). Upload a newer list there and this map follows."},
 {id:"viz-gea",hub:"gear",tab:"winners",label:"GEA winners map",file:"tools/gea-winners.html",icon:"wind",title:"GEA winners and projects",
  lede:"Every winning project from GEA-1 to GEA-4 and the Special GEA-WTE round on a map and in a sortable table: developer, technology, capacity, location and status. Click a project for details, or a developer for their whole portfolio.",
  note:"Project list: DOE GEA notices, RESources COC (31 Aug 2026) and the Special GEA-WTE Notice of Award (3 Nov 2026). Round totals above come from the portal. Locations are approximate."}];
const foot=document.querySelector("main footer.pg");
const add=s=>{foot?foot.parentNode.insertBefore(s,foot):document.querySelector("main").appendChild(s)};
T.forEach(t=>{const s=document.createElement("section");s.className="view";s.id="v-"+t.id;
 s.innerHTML=`<div class="vh" style="margin-top:4px"><div><p class="lede" style="max-width:900px">${t.lede}</p></div></div>
 ${t.id==="viz-gea"?`<div class="card" id="viz-gea-strip" style="margin-bottom:10px"></div>`:""}<iframe class="viz-frame" data-src="${t.file}?v=11" title="${t.title}" loading="lazy"></iframe><p class="viz-note">${t.note}</p>`;
 add(s);VIEWS.push(t.id);
 const H=HUBS[t.hub];if(H&&!H.tabs.some(x=>x[0]===t.tab)){const i=H.tabs.findIndex(x=>x[0]==="rules");H.tabs.splice(i<0?H.tabs.length:i,0,[t.tab,t.label,t.id])}});
/* landing page with the three tools */
const L=document.createElement("section");L.className="view";L.id="v-maps";
L.innerHTML=`<div class="vh"><div><h2>Maps</h2><p class="lede">Interactive maps for briefings and quick questions. Each one also sits under its program.</p></div></div>
<div class="viz-cards">${T.map(t=>`<a class="card" href="#${t.hub}/${t.tab}"><div class="ic">${ICON[t.icon]}</div><h4>${t.title}</h4><p>${t.lede.split(". ")[0].replace(/\.$/,"")}.</p></a>`).join("")}</div>`;
add(L);VIEWS.push("maps");
const nav=document.querySelector('#nav a[data-v="hub-rr"]');if(nav)nav.insertAdjacentHTML("afterend",`<a href="#maps" data-v="maps">Maps</a>`);

/* NM map data: the latest GSMD list aggregate, shared through config/nmagg so every teammate's map matches the Installations dashboard */
const localAgg=()=>{try{return JSON.parse(localStorage.getItem("nmder.v1.agg")||"null")}catch(e){return null}};
const newer=(a,b)=>a&&a.nm&&(!b||!b.nm||String(a.asOf||"")>String(b.asOf||"")||(String(a.asOf||"")===String(b.asOf||"")&&String(a.loadedAt||"")>String(b.loadedAt||"")));
window.__redNmAggP=(async()=>{let shared=null,readOk=false;for(let i=0;i<8&&!shared;i++){try{const d=await db.doc("config/nmagg").get();shared=d&&d.exists?d.data():null;shared=shared&&shared.agg?JSON.parse(shared.agg):null;readOk=true}catch(e){}if(!shared)await new Promise(r=>setTimeout(r,1500))}
 const loc=localAgg();let best=newer(loc,shared)?loc:shared||loc;window.__redNmAgg=best||null;
 /* share this browser's copy only when the shared one was really read */
 if(readOk&&newer(loc,shared)&&(typeof canWrite==="function"?canWrite():canWrite)){try{await db.doc("config/nmagg").set({agg:JSON.stringify(loc),asOf:loc.asOf||"",updatedAt:new Date().toISOString()})}catch(e){}}
 return best})();

/* GEA: the portal's awarded-capacity figures (GEA-All > Fund update) shown above the project map */
function geaStrip(){const el=document.getElementById("viz-gea-strip");if(!el||typeof capData!=="function")return;const d=capData("gea");if(!d||!d.rows)return;
 const f=n=>(+n||0).toLocaleString(undefined,{maximumFractionDigits:2});const T=d.rows.reduce((a,r)=>a+(+r.mw||0),0);
 el.innerHTML=`<div class="ch"><h4>Awarded capacity by round: ${f(T)} MW</h4><a class="small" href="#gea/fund">Edit on GEA-All →</a></div><div class="small muted">As of ${esc(d.asof||"")} · ${esc(d.src||"")}</div>
 <div class="viz-rounds">${d.rows.map(r=>`<div><b>${esc(r.name)}</b><span>${+r.mw?f(r.mw)+" MW":"—"}</span><i>${esc(r.note||"")}</i></div>`).join("")}</div>`}
/* load a frame the first time its view opens */
if(typeof renderCap==="function"){const _rc=renderCap;renderCap=function(){const r=_rc.apply(this,arguments);try{geaStrip()}catch(e){}return r}}
const _show=show;show=function(v){const f=document.querySelector("#v-"+v+" iframe.viz-frame");
 if(f&&!f.src){if(v==="viz-nm"){const loc=localAgg();if(newer(loc,window.__redNmAgg))window.__redNmAgg=loc;window.__redNmAggP.finally(()=>{const l2=localAgg();if(newer(l2,window.__redNmAgg))window.__redNmAgg=l2;f.src=f.dataset.src})}else if(v==="viz-gea"&&window.__redCocP){window.__redCocP.finally(()=>{f.src=f.dataset.src})}else f.src=f.dataset.src}
 if(v==="viz-gea"){setTimeout(geaStrip,0);setTimeout(geaStrip,1500);setTimeout(geaStrip,5000)}return _show.apply(this,arguments)};
if(typeof renderHubHeader==="function"&&curHub)renderHubHeader();
if(/^#(maps|nm\/map|gear\/winners)$/.test(location.hash))route();
})();
