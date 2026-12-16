/* RED portal: Maps & simulators — NM map by DU, GEA winners map, DER export-cap simulator.
   Each page lives in tools/ and is shown in a frame with the portal's skin; it also opens full screen. */
(function(){
"use strict";
const st=document.createElement("style");st.textContent=`
.viz-frame{width:100%;height:calc(100vh - 190px);min-height:680px;border:1px solid var(--line);border-radius:var(--r);background:var(--bg);display:block}
.viz-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.viz-cards a.card{display:block;text-decoration:none;color:inherit;border:1px solid var(--line)}
.viz-cards a.card:hover{border-color:var(--green2)}
.viz-cards .ic{width:38px;height:38px;border-radius:9px;display:grid;place-items:center;background:var(--leaf);color:var(--green);margin-bottom:8px}
.viz-cards h4{margin:0 0 4px}.viz-cards p{margin:0;color:var(--muted);font-size:13px}
.viz-note{font-size:12px;color:var(--muted);margin:8px 2px 0}
@media (max-width:900px){.viz-cards{grid-template-columns:1fr}.viz-frame{height:calc(100vh - 120px);min-height:560px}}`;document.head.appendChild(st);
const ICON={map:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/></svg>',
 wind:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 12v10M12 12 7 3M12 12l9 3M12 12 4 17"/></svg>',
 sim:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 21V14M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg>'};
const T=[
 {id:"viz-nm",hub:"nm",tab:"map",label:"NM map by DU",file:"tools/nm-map.html",icon:"map",title:"Net-metering map by DU",
  lede:"Where the net-metering QEs are: a map of every participating DU, top 10 DUs by capacity or QEs, the Luzon/Visayas/Mindanao split, growth by year, and the full DU table. Click a DU on the map for its numbers.",
  note:"Data: annual implementation with COC as of 31 August 2026. The live, month-by-month list from GSMD is under Installations dashboard."},
 {id:"viz-der",hub:"nm",tab:"der30",label:"DER export-cap simulator",file:"tools/der-simulator.html",icon:"sim",title:"DER 30% export-cap simulator",
  lede:"Move the sliders (system size, export cap, generation rate, DER penetration) to see a prosumer's payback with and without the energy-based export cap and tiered generation-charge payment, and the cost shifted to other customers.",
  note:"Model: MERALCO franchise, rates as of May 2026. An illustration for discussion, not a rate computation."},
 {id:"viz-gea",hub:"gear",tab:"winners",label:"GEA winners map",file:"tools/gea-winners.html",icon:"wind",title:"GEA winners and projects",
  lede:"Every winning project from GEA-1 to GEA-4 on a map and in a sortable table: developer, technology, capacity, location and status. Click a project for details, or a developer for their whole portfolio.",
  note:"Data: DOE GEA notices, RESources COC (31 Aug 2026) and TransCo GEA-All update (7 Sep 2026). Locations are approximate."}];
const foot=document.querySelector("main footer.pg");
const add=s=>{foot?foot.parentNode.insertBefore(s,foot):document.querySelector("main").appendChild(s)};
T.forEach(t=>{const s=document.createElement("section");s.className="view";s.id="v-"+t.id;
 s.innerHTML=`<div class="vh" style="margin-top:4px"><div><p class="lede" style="max-width:900px">${t.lede}</p></div><div class="btns"><a class="btn" href="${t.file}" target="_blank" rel="noopener">Open full screen</a></div></div>
 <iframe class="viz-frame" data-src="${t.file}?v=1" title="${t.title}" loading="lazy"></iframe><p class="viz-note">${t.note}</p>`;
 add(s);VIEWS.push(t.id);
 const H=HUBS[t.hub];if(H&&!H.tabs.some(x=>x[0]===t.tab)){const i=H.tabs.findIndex(x=>x[0]==="rules");H.tabs.splice(i<0?H.tabs.length:i,0,[t.tab,t.label,t.id])}});
/* landing page with the three tools */
const L=document.createElement("section");L.className="view";L.id="v-maps";
L.innerHTML=`<div class="vh"><div><h2>Maps &amp; simulators</h2><p class="lede">Interactive views for briefings and quick questions. Each one also sits under its program.</p></div></div>
<div class="viz-cards">${T.map(t=>`<a class="card" href="#${t.hub}/${t.tab}"><div class="ic">${ICON[t.icon]}</div><h4>${t.title}</h4><p>${t.lede.split(". ")[0]}.</p></a>`).join("")}</div>`;
add(L);VIEWS.push("maps");
const nav=document.querySelector('#nav a[data-v="hub-rr"]');if(nav)nav.insertAdjacentHTML("afterend",`<a href="#maps" data-v="maps">Maps &amp; simulators</a>`);
/* load a frame the first time its view opens */
const _show=show;show=function(v){const f=document.querySelector("#v-"+v+" iframe.viz-frame");if(f&&!f.src)f.src=f.dataset.src;return _show.apply(this,arguments)};
if(typeof renderHubHeader==="function"&&curHub)renderHubHeader();
if(/^#(maps|nm\/(map|der30)|gear\/winners)$/.test(location.hash))route();
})();
