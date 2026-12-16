/* RED portal: Upload files — one drop zone for the monthly data files and PDF reports.
   Each file is recognised by its name (and sheet names for Excel) and handed to the same upload the program page uses. */
(function(){
"use strict";
const st=document.createElement("style");st.textContent=`
#up-drop{border:2px dashed var(--line);border-radius:calc(var(--r) + 4px);padding:38px 20px;text-align:center;cursor:pointer;background:var(--panel);transition:background .15s,border-color .15s}
#up-drop.over{background:var(--leaf);border-color:var(--green2)}
#up-drop b{font-size:17px}#up-drop .small{margin-top:6px}
.up-row{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1.3fr) auto;gap:10px;align-items:center;border:1px solid var(--line);border-radius:var(--r);padding:10px 12px;margin-top:8px;background:var(--panel)}
.up-row select{border:1px solid var(--line);border-radius:8px;padding:6px 8px;font:inherit;background:var(--panel);color:var(--ink);width:100%}
.up-row .nm{font-weight:600;word-break:break-all}.up-row .st{font-size:12px;color:var(--muted)}
.up-kinds{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:8px;margin-top:14px}
.up-kinds>div{border:1px solid var(--line);border-radius:var(--r);padding:9px 11px;font-size:13px;background:var(--panel)}.up-kinds b{display:block}
@media (max-width:700px){.up-row{grid-template-columns:1fr}}`;document.head.appendChild(st);

/* what each kind of file does */
const KINDS=[
 {k:"gsmd",label:"GSMD list of QEs and DER (Excel)",where:"Net-Metering & DER → Installations dashboard and NM map",go:"#nm/installations",ext:/\.xls[xm]?$/i},
 {k:"coc",label:"RESources COC Database (Excel)",where:"FIT-All → FIT plants and GEA-All → GEA plants, GEA winners map",go:"#gea/plants",ext:/\.xls[xmb]?$/i},
 {k:"fitx",label:"TransCo FIT-All workbook (Excel)",where:"FIT-All → Fund update",go:"#fit/fund",ext:/\.xls[xm]?$/i},
 {k:"geax",label:"TransCo GEA-All workbook (Excel)",where:"GEA-All → Fund update",go:"#gea/fund",ext:/\.xls[xm]?$/i},
 {k:"fitpdf",label:"TransCo FIT-All report (PDF)",where:"FIT-All → Fund update, attached to its month",go:"#fit/fund",ext:/\.(pdf|xlsx)$/i},
 {k:"geapdf",label:"TransCo GEA-All report (PDF)",where:"GEA-All → Fund update, attached to its month",go:"#gea/fund",ext:/\.(pdf|xlsx)$/i},
 {k:"res",label:"ERC resolution (PDF)",where:"Promulgated rules (reads the number, title and date)",go:"#promulgated",ext:/\.pdf$/i},
 {k:"du",label:"DU filing: cover letter, report or email",where:"Reportorial requirements (Drop & parse: finds the DU, report and period)",go:"#rr/nm",ext:/./}];
const K=Object.fromEntries(KINDS.map(x=>[x.k,x]));

async function sheetNames(f){try{await loadScript(LIB.xlsx);return XLSX.read(await f.arrayBuffer(),{type:"array",bookSheets:true}).SheetNames.map(s=>s.toLowerCase())}catch(e){return[]}}
async function guess(f){const n=f.name;const isX=/\.xls[xmb]?$/i.test(n),isP=/\.pdf$/i.test(n);
  if(isX){if(/RESources|COC.?Database/i.test(n))return"coc";if(/QE|DER|GSMD|net.?meter/i.test(n))return"gsmd";
    const sh=await sheetNames(f);if(sh.includes("gea plants")||sh.includes("fit plants"))return"coc";
    if(/GEA/i.test(n)||sh.some(s=>/gea/.test(s)))return"geax";if(/FIT|subsidiary|ledger|fund monitoring/i.test(n)||sh.some(s=>/fit/.test(s)))return"fitx";
    if(sh.some(s=>/qe|der|net/.test(s)))return"gsmd";return"du"}
  if(isP){if(/GEA[- ]?All|GET/i.test(n))return"geapdf";if(/FIT[- ]?All/i.test(n))return"fitpdf";if(/resolution|res\.? ?no|\bres[ _-]?\d/i.test(n))return"res";return"du"}
  return"du"}

/* hand a file to an existing upload that asks for one with pickFile() */
let preset=null;const _pick=pickFile;pickFile=function(accept){if(preset){const f=preset;preset=null;return Promise.resolve(f)}return _pick(accept)};
const withFile=async(f,fn)=>{preset=f;try{await fn()}finally{preset=null}};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function run(kind,f){
  switch(kind){
   case"coc":return window.redCocUpload(f);
   case"fitx":location.hash="#fit/fund";await wait(300);return withFile(f,()=>uploadSL());
   case"geax":location.hash="#gea/fund";await wait(300);return withFile(f,()=>uploadGEA());
   case"fitpdf":location.hash="#fit/fund";await wait(300);return withFile(f,()=>attachFundReport());
   case"geapdf":location.hash="#gea/fund";await wait(300);return withFile(f,()=>attachGEAReport());
   case"res":location.hash="#promulgated";await wait(300);return withFile(f,()=>promulgateFlow(null));
   case"gsmd":{location.hash="#nm/installations";const fr=document.getElementById("nmder-frame");
     for(let i=0;i<60;i++){const w=fr&&fr.contentWindow;if(w&&typeof w.handleFile==="function"&&w.__redShared)break;await wait(500)}
     const w=fr&&fr.contentWindow;if(!w||typeof w.handleFile!=="function")throw new Error("The Installations dashboard didn't load. Open it and upload there.");
     return w.handleFile(new w.File([await f.arrayBuffer()],f.name,{type:f.type||"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}))}
   case"du":{if(typeof window.redIntake!=="function")throw new Error("Drop & parse isn't available.");window.redIntake({});await wait(250);
     const inp=document.getElementById("ip-file");if(!inp)throw new Error("Drop & parse didn't open.");const dt=new DataTransfer();dt.items.add(f);inp.files=dt.files;inp.dispatchEvent(new Event("change"));return}
  }}

/* view */
const sec=document.createElement("section");sec.className="view";sec.id="v-uploads";
sec.innerHTML=`<div class="vh"><div><h2>Upload files</h2><p class="lede">Drop the monthly files and reports here. Each file is recognised and sent to the right page; check the type before you upload. Everything you upload is shared with the whole RED team.</p></div></div>
 <div id="up-drop"><b>Drop files here</b><div class="small muted">Excel (.xlsx, .xlsm) or PDF · several at once is fine · or click to choose</div><input type="file" id="up-file" multiple hidden accept=".xlsx,.xlsm,.xls,.xlsb,.pdf,.docx,.eml,.png,.jpg,.jpeg"></div>
 <div id="up-list"></div>
 <div class="btns" style="margin-top:10px" id="up-all-wrap" hidden><button class="btn pri" id="up-all">Upload all</button><button class="btn" id="up-clear">Clear list</button></div>
 <h4 style="margin:22px 0 4px">What you can upload here</h4>
 <div class="up-kinds">${KINDS.map(x=>`<div><b>${esc(x.label)}</b><span class="small muted">Goes to ${esc(x.where)}</span></div>`).join("")}</div>`;
const foot=document.querySelector("main footer.pg");foot?foot.parentNode.insertBefore(sec,foot):document.querySelector("main").appendChild(sec);VIEWS.push("uploads");
const nav=document.querySelector('#nav a[data-v="toolbox"]')||document.querySelector('#nav a[href="#toolbox"]');
const link=`<a href="#uploads" data-v="uploads">Upload files</a>`;if(nav)nav.insertAdjacentHTML("afterend",link);else document.getElementById("nav").insertAdjacentHTML("afterbegin",link);

const Q=[];
function draw(){const el=document.getElementById("up-list");el.innerHTML=Q.map((q,i)=>`<div class="up-row"><div><div class="nm">${esc(q.f.name)}</div><div class="st" id="up-st-${i}">${esc(q.msg||(q.kind?"Goes to "+K[q.kind].where:"Checking…"))}</div></div>
  <select data-i="${i}" ${q.done?"disabled":""}>${KINDS.map(x=>`<option value="${x.k}" ${x.k===q.kind?"selected":""}>${esc(x.label)}</option>`).join("")}</select>
  <button class="btn sm ${q.done?"":"pri"}" data-go="${i}" ${q.done||q.busy?"disabled":""}>${q.done?"Done ✓":q.busy?"Uploading…":"Upload"}</button></div>`).join("");
  document.getElementById("up-all-wrap").hidden=!Q.some(q=>!q.done);
  el.querySelectorAll("select").forEach(s=>s.onchange=()=>{Q[+s.dataset.i].kind=s.value;Q[+s.dataset.i].msg="";draw()});
  el.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>go(+b.dataset.go))}
async function go(i){const q=Q[i];if(!q||q.done||q.busy)return;if(!canWrite){toast("View only.");return}q.busy=true;draw();
  try{await run(q.kind,q.f);q.done=true;q.msg="Sent to "+K[q.kind].where}catch(e){q.msg="Not uploaded: "+(e.message||e)}q.busy=false;
  if(location.hash!=="#uploads"&&!["fitx","geax","fitpdf","geapdf","res","du","gsmd"].includes(q.kind))location.hash="#uploads";draw()}
async function addFiles(files){for(const f of files){const q={f,kind:null};Q.push(q);draw();q.kind=await guess(f);draw()}}
const dz=document.getElementById("up-drop"),fi=document.getElementById("up-file");
dz.onclick=()=>fi.click();fi.onchange=()=>{addFiles([...fi.files]);fi.value=""};
dz.addEventListener("dragover",e=>{e.preventDefault();dz.classList.add("over")});dz.addEventListener("dragleave",()=>dz.classList.remove("over"));
dz.addEventListener("drop",e=>{e.preventDefault();dz.classList.remove("over");addFiles([...e.dataTransfer.files])});
document.getElementById("up-all").onclick=async()=>{for(let i=0;i<Q.length;i++){if(!Q[i].done){await go(i);location.hash="#uploads";await wait(400)}}};
document.getElementById("up-clear").onclick=()=>{Q.length=0;draw()};
/* dropping a file anywhere outside a drop zone opens this page with the file */
window.addEventListener("dragover",e=>{if(e.dataTransfer&&[...e.dataTransfer.types].includes("Files"))e.preventDefault()});
window.addEventListener("drop",e=>{if(e.defaultPrevented||!e.dataTransfer||!e.dataTransfer.files.length)return;if(e.target.closest&&e.target.closest("#up-drop,#ip-drop,.drop,input[type=file]"))return;e.preventDefault();location.hash="#uploads";addFiles([...e.dataTransfer.files])});
if(location.hash==="#uploads")route();
})();
