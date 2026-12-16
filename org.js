/* RED portal: organise everything by program. Each program hub holds its data, maps, plants, DU/TransCo filings,
   rate cases and rules; the menu groups the cross-program pages. Old links (#gear/…, #maps) still work. */
(function(){
"use strict";
const T=(k,l,v,f)=>f?[k,l,v,f]:[k,l,v];
const winners=(HUBS.gear&&HUBS.gear.tabs.find(t=>t[0]==="winners"))||T("winners","GEA winners map","viz-gea");
const nmMap=(HUBS.nm.tabs.find(t=>t[0]==="map"))||T("map","NM map by DU","viz-nm");
const keep=(hub,key)=>HUBS[hub].tabs.find(t=>t[0]===key);

HUBS.nm.lede="Installations, the NM map, the DUs' NM and DER filings, and the related rules.";
HUBS.nm.tabs=[keep("nm","installations"),nmMap,T("filings","NM filings","reports",()=>{rrSel="nm"}),T("der","DER & hosting capacity filings","reports",()=>{rrSel="der"}),keep("nm","rules")].filter(Boolean);

HUBS.fit.lede="TransCo's FIT-All fund, the FIT plants (RESources COC), TransCo's filings, rate cases, WESM prices and rules.";
HUBS.fit.tabs=[keep("fit","fund"),keep("fit","plants")||T("plants","FIT plants (COC)","fitcoc"),T("filings","TransCo filings","reports",()=>{rrSel="fitall"}),keep("fit","rates"),keep("fit","lwap"),keep("fit","rules")].filter(Boolean);

const gearTabs=HUBS.gear?HUBS.gear.tabs:[];
HUBS.gea.name="Green Energy Auction (GEA) & GEA-All";
HUBS.gea.lede="Everything on the Green Energy Auction: the GEA-All fund, the GEA plants (RESources COC), the winners map, GEAR prices and capacity factors, TransCo's filings, rate cases and rules.";
if(HUBS.gear){const a=HUBS.gea.re,b=HUBS.gear.re;HUBS.gea.re=new RegExp(a.source+"|"+b.source,"i")}
HUBS.gea.tabs=[keep("gea","fund"),keep("gea","plants")||T("plants","GEA plants (COC)","geacoc"),winners,
  gearTabs.find(t=>t[0]==="prices")&&T("gear","GEAR prices",gearTabs.find(t=>t[0]==="prices")[2]),gearTabs.find(t=>t[0]==="cf")&&T("cf","Plant capacity factors",gearTabs.find(t=>t[0]==="cf")[2]),
  T("filings","TransCo filings","reports",()=>{rrSel="geaall"}),keep("gea","rates"),keep("gea","rules")].filter(Boolean);
delete HUBS.gear;

HUBS.rps.lede="MOS-PDD's compliance workbook, the DUs' monthly RPS filings, RE Market participants and the RPS rules and cases.";
HUBS.rps.tabs=[keep("rps","workbook"),T("filings","Monthly filings","reports",()=>{rrSel="rps"}),keep("rps","rem"),keep("rps","rules")].filter(Boolean);

if(VIEWS.includes("review")&&!HUBS.rr.tabs.some(t=>t[0]==="review"))HUBS.rr.tabs.splice(1,0,T("review","Review queue","review"));
HUBS.rr.lede="Across all programs: the status reply for IEGSD, the review queue, every compliance matrix, and the DU follow-ups. Each program page also shows its own filings.";

Object.assign(LEGACY,{gear:"gea/gear","gear/prices":"gea/gear","gear/cf":"gea/cf","gear/winners":"gea/winners","gear/rules":"gea/rules",cf:"gea/cf",maps:"nm/map","viz-gea":"gea/winners","viz-nm":"nm/map"});

/* menu */
const nav=document.getElementById("nav");const A={};nav.querySelectorAll("a[href]").forEach(a=>{A[a.getAttribute("href")]=a});
const ga=document.querySelector('#nav a[href="#gea"]');if(ga)ga.textContent="GEA & GEA-All";
const groups=[[null,["#overview","#search","#uploads","#toolbox","#faq"]],
 ["Programs",["#nm","#fit","#gea","#rps"]],
 ["Rules & cases",["#pending","#consultations","#pubcon","#promulgated","#rate-cases","#cases"]],
 ["Compliance",["#rr","#review","#corr"]],
 ["Team",["#tasks","#meetings","#calendar","#accomp","#library","#stake","#dashboards","#history","#team","#import"]]];
const used=new Set(["#gear","#maps"]);const frag=document.createDocumentFragment();
groups.forEach(([g,hs])=>{if(g){const d=document.createElement("div");d.className="grp";d.textContent=g;frag.appendChild(d)}hs.forEach(h=>{if(A[h]){frag.appendChild(A[h]);used.add(h)}})});
const rest=Object.keys(A).filter(h=>!used.has(h));if(rest.length){const d=document.createElement("div");d.className="grp";d.textContent="More";frag.appendChild(d);rest.forEach(h=>frag.appendChild(A[h]))}
nav.innerHTML="";nav.appendChild(frag);

/* overview program cards follow the new grouping */
const OV={nm:["Net-Metering & DER","Installations · NM map · NM & DER filings"],fit:["FIT-All","Fund update · FIT plants · filings · rate cases · LWAP"],gea:["GEA & GEA-All","Fund update · plants · winners map · GEAR prices"],rps:["RPS","Workbook · monthly filings · REM"],rr:["Reportorial requirements","IEGSD status · review queue · all filings · follow-ups"]};
function fixOv(){document.querySelectorAll("#ov-hubs a").forEach(a=>{const k=(a.getAttribute("href")||"").slice(1);if(OV[k]){const b=a.querySelector("b"),sp=a.querySelector("span");if(b)b.textContent=OV[k][0];if(sp)sp.textContent=OV[k][1]}})}
const _ra=renderAll;renderAll=function(){const r=_ra.apply(this,arguments);try{fixOv()}catch(e){}return r};fixOv();
if(curHub&&!HUBS[curHub]){route()}else if(/^#(gear|maps|cf|viz-)/.test(location.hash)||curHub)route();
})();
