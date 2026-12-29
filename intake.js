/* RED portal: "Drop & parse a filing". Reads a DU's cover letter, report or transmittal email (PDF, Word, Excel, .eml),
   suggests the DU, report, period, reference number and date, checks the required parts, and pre-fills the verdict.
   Everything is a suggestion; the officer confirms with one click. Uses the main script's globals. */
(function(){
"use strict";
const TESS="https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js",JSZIP="https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js";
const MON=["january","february","march","april","may","june","july","august","september","october","november","december"];
const M3=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const SIGN=/very truly yours|respectfully|certified (true|correct)|attested|signature|signed by|general manager|prepared by|noted by|approved by|notar/i;
const REQ={
  rps:[["Appendix A",/appendix\s*["“]?a\b|appendix-a/i],["DU REC Transfer Reports",/rec transfer|transfer of recs?|rec transaction/i],["Consumer bills",/\bbills?\b|billing statement/i],["REC rate / OU computation",/o\/?u computation|over.?under|rec rate/i]],
  nm:[["List of net-metering customers",/qualified end.?users?|net.?meter(ing)? customers?|list of (qe|customers|end.?users)/i],["Installed capacity (kWp)",/kwp|installed capacity|rated capacity/i],["Applications and agreements",/applications?|agreements?|nma\b/i]],
  der:[["List of DER installations",/distributed energy|\bder\b|embedded generat/i],["Hosting capacity (quarterly)",/hosting capacity/i,p=>/Q[1-4]/.test(p)]],
  fitall:[["Summary of collection",/summary of collection|collections?/i],["Summary of disbursement",/disbursements?/i]],
  geaall:[["Summary of collection",/summary of collection|collections?/i],["Summary of disbursement",/disbursements?/i]]};
const PROG=[["rps",/\brps\b|renewable portfolio|\brecs?\b|appendix\s*a|portfolio standard/gi],["nm",/net.?meter|\bnmir?\b|qualified end.?user/gi],["der",/\bder\b|distributed energy|hosting capacity/gi],["fitall",/fit.?all|feed.?in tariff allowance/gi],["geaall",/gea.?all|green energy auction allowance/gi]];
const one=s=>s.replace(/\s+/g," ");
/* ---------- text extraction ---------- */
async function pdfText(file,prog){await loadScript(LIB.pdf);pdfjsLib.GlobalWorkerOptions.workerSrc=LIB.pdfWorker;const doc=await pdfjsLib.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise;
  let t="";const n=Math.min(doc.numPages,8);for(let i=1;i<=n;i++){const pg=await doc.getPage(i);const c=await pg.getTextContent();t+=c.items.map(x=>x.str).join(" ")+"\n"}
  let ocr=false;if(t.replace(/\s/g,"").length<80){ocr=true;prog&&prog("Scanned PDF: reading the first pages with OCR (about 10 seconds a page)…");await loadScript(TESS);const w=await Tesseract.createWorker("eng");
    for(let i=1;i<=Math.min(doc.numPages,3);i++){const pg=await doc.getPage(i);const vp=pg.getViewport({scale:2});const cv=document.createElement("canvas");cv.width=vp.width;cv.height=vp.height;await pg.render({canvasContext:cv.getContext("2d"),viewport:vp}).promise;const r=await w.recognize(cv);t+=r.data.text+"\n";prog&&prog(`OCR: page ${i} of ${Math.min(doc.numPages,3)} read`)}
    await w.terminate()}
  return{text:t,pages:doc.numPages,ocr}}
async function docxText(file){await loadScript(JSZIP);const z=await JSZip.loadAsync(await file.arrayBuffer());const x=await z.file("word/document.xml").async("string");return{text:x.replace(/<\/w:p>/g,"\n").replace(/<[^>]+>/g," ").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">")}}
async function xlsxText(file){await loadScript(LIB.xlsx);const wb=XLSX.read(await file.arrayBuffer(),{type:"array"});let t="";for(const sn of wb.SheetNames){t+=`[Sheet: ${sn}]\n`+XLSX.utils.sheet_to_csv(wb.Sheets[sn]).split("\n").slice(0,250).join("\n")+"\n"}return{text:t,sheets:wb.SheetNames}}
function emlText(raw){const [head,...rest]=raw.split(/\r?\n\r?\n/);const h={};head.replace(/\r?\n[ \t]+/g," ").split(/\r?\n/).forEach(l=>{const m=l.match(/^([\w-]+):\s*(.*)$/);if(m)h[m[1].toLowerCase()]=m[2]});
  const dec=s=>String(s||"").replace(/=\?utf-8\?B\?([^?]+)\?=/gi,(_,b)=>{try{return decodeURIComponent(escape(atob(b)))}catch(e){return b}}).replace(/=\?utf-8\?Q\?([^?]+)\?=/gi,(_,q)=>q.replace(/_/g," ").replace(/=([0-9A-F]{2})/gi,(m,x)=>String.fromCharCode(parseInt(x,16))));
  const body=rest.join("\n\n");const att=[...body.matchAll(/filename\*?="?([^";\r\n]+)/gi)].map(m=>m[1]);const plain=body.replace(/^Content-[^\n]*\n/gim,"").replace(/=\r?\n/g,"").replace(/<[^>]+>/g," ").slice(0,20000);
  return{text:`Subject: ${dec(h.subject)}\nFrom: ${dec(h.from)}\nDate: ${h.date||""}\nAttachments: ${att.join(", ")}\n\n${plain}`,subject:dec(h.subject),from:dec(h.from),date:h.date,att}}
async function extract(file,prog){const n=file.name.toLowerCase();
  if(/\.pdf$/.test(n))return pdfText(file,prog);if(/\.docx$/.test(n))return docxText(file);if(/\.(xlsx|xlsm|xls|csv)$/.test(n))return xlsxText(file);
  if(/\.eml$/.test(n))return emlText(await file.text());if(/\.(txt|html?)$/.test(n))return{text:(await file.text()).replace(/<[^>]+>/g," ")};
  if(/\.(png|jpe?g)$/.test(n)){prog&&prog("Image: reading it with OCR…");await loadScript(TESS);const w=await Tesseract.createWorker("eng");const r=await w.recognize(file);await w.terminate();return{text:r.data.text,ocr:true}}
  throw new Error("Use PDF, Word (.docx), Excel, .eml or an image. For an Outlook .msg, save it as .eml or forward and save the attachment.")}
/* ---------- detection ---------- */
function detectDU(text,fname){const hay=" "+(fname+" "+text).replace(/[_\-]+/g," ")+" ";const H=hay.toUpperCase();let best=null;
  const all=[...(S.dus||[]),...((typeof DUC!=="undefined"&&DUC)||[])];const seen=new Set();
  for(const d of all){if(!d.code||seen.has(d.code))continue;seen.add(d.code);const code=String(d.code).toUpperCase();const re=new RegExp("(^|[^A-Z0-9])"+code.replace(/[.*+?^${}()|[\]\\]/g,"\\$&").replace(/\s+/g,"[\\s\\-_]*")+"(?![A-Z0-9])","g");
    const cnt=(H.match(re)||[]).length;const nm=d.name?String(d.name).replace(/\([^)]*\)/g,"").replace(/,?\s*inc\.?$/i,"").trim():"";const nh=nm.length>12&&hay.toLowerCase().includes(nm.toLowerCase())?3:0;
    const sc=cnt*2+nh+code.length/100;if(sc>=2&&(!best||sc>best.sc))best={code:d.code,sc,how:nh&&!cnt?"name":"code"}}
  return best}
function detectProg(text,fname){const t=fname+" "+text;let best=null;for(const [id,re] of PROG){const n=(t.match(re)||[]).length;if(n&&(!best||n>best.n))best={id,n}}return best&&best.id}
function detectPeriod(text,r){const t=one(text).toLowerCase();const P=(r&&r.periods)||[];const cands=[];
  for(const m of t.matchAll(/(?:month of |for |billing month of |period of |covering )?(january|february|march|april|may|june|july|august|september|october|november|december)[ ,]*(?:\d{1,2}\s*[-–]\s*\d{1,2},?\s*)?(20\d\d)/g))cands.push(M3[MON.indexOf(m[1])]+" "+m[2]);
  for(const m of t.matchAll(/(first|1st|second|2nd)\s+semester[^0-9]{0,20}(20\d\d)|(20\d\d)\s*(?:1st|first|2nd|second)\s+semester/g)){const y=m[2]||m[3];const s=/(second|2nd)/.test(m[0])?"S2":"S1";cands.push(y+" "+s)}
  for(const m of t.matchAll(/\b(q[1-4]|(first|second|third|fourth|1st|2nd|3rd|4th)\s+quarter)\b[^0-9]{0,20}(20\d\d)/g)){const q=/q([1-4])/.exec(m[1])?m[1][1]:{first:1,"1st":1,second:2,"2nd":2,third:3,"3rd":3,fourth:4,"4th":4}[m[2]];cands.push(m[3]+" Q"+q)}
  for(const m of t.matchAll(/(annual|as of december 31,?\s*|for the year\s*|cy\s*)(20\d\d)/g))cands.push(m[2]+" Annual");
  const hit=cands.find(c=>P.includes(c));if(hit)return hit;if(r&&r.id==="rps")return cands.find(c=>/^[A-Z][a-z]{2} \d{4}$/.test(c))||"";return cands[0]||""}
function detectRef(text){const t=one(text);const m=t.match(/ERC Case No\.?\s*([0-9]{4}-[0-9]{2,4}\s*[A-Z]{2,3})/i)||t.match(/\b(?:Ref(?:erence)?|Control|Tracking|Doc(?:ument)?)\.?\s*No\.?\s*[:#]?\s*([A-Z0-9][A-Z0-9\-\/.]{3,30})/i);return m?m[1].trim():""}
function detectDate(text,ex){if(ex&&ex.date){const d=new Date(ex.date);if(!isNaN(d))return ymdLocal(d)}
  const t=one(text);const m=t.match(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),?\s+(20\d\d)\b/i);
  if(m){const d=new Date(`${m[1]} ${m[2]}, ${m[3]}`);if(!isNaN(d))return new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)}
  const n=t.match(/\b(\d{1,2})\/(\d{1,2})\/(20\d\d)\b/);if(n)return`${n[3]}-${n[1].padStart(2,"0")}-${n[2].padStart(2,"0")}`;return""}
function checks(rid,per,text,fname){const t=fname+" "+text;const L=(REQ[rid]||[]).filter(x=>!x[2]||x[2](per)).map(([k,re])=>({k,ok:re.test(t)}));L.push({k:"Signed or certified by an authorized officer",ok:SIGN.test(text)});return L}
/* ---------- dialog ---------- */
function open(pre){pre=pre||{};if(!canWrite){toast("View only.");return}const queue=[];
  const html=`<div class="drop" id="ip-drop" style="border:2px dashed var(--line);border-radius:var(--r);padding:22px;text-align:center;cursor:pointer"><b>Drop the cover letter, report or email here</b><div class="small muted">PDF (scanned is fine), Word, Excel, .eml or a photo · or click to choose</div><input type="file" id="ip-file" multiple hidden accept=".pdf,.docx,.xlsx,.xlsm,.xls,.csv,.eml,.txt,.png,.jpg,.jpeg"></div>
   <div id="ip-out" style="margin-top:12px"></div>`;
  openDialog({title:"Drop & parse a filing",wide:true,html,footer:`<div class="small muted">Suggestions only — nothing is saved until you choose a verdict.</div><div class="btns"><button class="btn" data-cancel>Close</button></div>`,
    onMount(ov,close){const q=s=>ov.querySelector(s);ov.querySelector("[data-cancel]").onclick=close;const dz=q("#ip-drop"),fi=q("#ip-file");
      dz.onclick=()=>fi.click();fi.onchange=()=>add([...fi.files]);dz.addEventListener("dragover",e=>{e.preventDefault();dz.style.background="var(--leaf)"});dz.addEventListener("dragleave",()=>dz.style.background="");dz.addEventListener("drop",e=>{e.preventDefault();dz.style.background="";add([...e.dataTransfer.files])});
      async function add(files){for(const f of files){const box=document.createElement("div");box.className="card";box.style.marginBottom="12px";box.innerHTML=`<b>${esc(f.name)}</b> <span class="small muted" data-st>Reading…</span>`;q("#ip-out").prepend(box);
        try{const ex=await extract(f,m=>{box.querySelector("[data-st]").textContent=m});draw(box,f,ex)}catch(e){box.querySelector("[data-st]").textContent="Couldn't read: "+(e.message||e)}}}
      function draw(box,f,ex){const text=ex.text||"";const du=pre.code?{code:pre.code,how:"chosen"}:detectDU(text,f.name);let rid=pre.rep||detectProg(text,f.name)||"rps";
        const reps=sortedReports();if(!reps.find(r=>r.id===rid))rid=reps[0].id;const r0=reps.find(r=>r.id===rid);
        const per=pre.per||detectPeriod(text,r0);const ref=detectRef(text);const date=detectDate(text,ex)||today();
        const st={code:du?du.code:"",rid,per,ref,date};
        const render=()=>{const r=reps.find(x=>x.id===st.rid);const ck=checks(st.rid,st.per,text,f.name);const miss=ck.filter(x=>!x.ok);const ex2=st.code&&st.per?subFor(r,st.code,st.per):null;
          const ents=entitiesFor(r).map(e=>e.code).sort();const pers=[...new Set([...(st.per&&!(r.periods||[]).includes(st.per)?[st.per]:[]),...(r.periods||[])])];
          box.innerHTML=`<div class="ch"><div><b>${esc(f.name)}</b> <span class="small muted">${ex.pages?ex.pages+" page"+(ex.pages===1?"":"s"):""}${ex.ocr?" · read with OCR, check the details":""}${ex.subject?" · "+esc(ex.subject):""}</span></div>${chip(miss.length?"Suggest: Deficient":"Suggest: Compliant",miss.length?"red":"green")}</div>
           <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px">
            <div class="f" style="margin:0"><label>DU ${du&&st.code===du.code?`<span class="muted">· found by ${esc(du.how)}</span>`:st.code?"":`<span style="color:var(--red)">· not found, pick one</span>`}</label><input data-k="code" list="ip-dl-${box.dataset.n||0}" value="${esc(st.code)}" style="width:150px"><datalist id="ip-dl-${box.dataset.n||0}">${ents.map(c=>`<option value="${esc(c)}">`).join("")}</datalist></div>
            <div class="f" style="margin:0"><label>Report</label><select data-k="rid">${reps.map(x=>`<option value="${esc(x.id)}" ${x.id===st.rid?"selected":""}>${esc(x.short||x.name)}</option>`).join("")}</select></div>
            <div class="f" style="margin:0"><label>Period ${st.per?"":`<span style="color:var(--red)">· pick one</span>`}</label><select data-k="per"><option value="">—</option>${pers.map(p=>`<option ${p===st.per?"selected":""}>${esc(p)}</option>`).join("")}</select></div>
            <div class="f" style="margin:0"><label>Date received</label><input type="date" data-k="date" value="${esc(st.date)}"></div>
            <div class="f" style="margin:0"><label>Reference / docket no.</label><input data-k="ref" value="${esc(st.ref)}" style="width:180px"></div></div>
           ${ex2?`<div class="small" style="margin-top:6px">Already on record: ${chip(ex2.status,ST_CLASS[ex2.status]||"grey")} ${ex2.received?"received "+esc(fmtDate(ex2.received)):""} — the verdict below updates it.</div>`:""}
           <div style="margin-top:10px"><b class="small">Required parts</b> <span class="small muted">(found by keywords in the file; tick or untick to correct)</span>
             <div style="display:flex;flex-direction:column;gap:3px;margin-top:4px">${ck.map((x,i)=>`<label class="small" style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-ck="${i}" ${x.ok?"checked":""}>${esc(x.k)} ${x.ok?"":`<span style="color:var(--red)">— not found</span>`}</label>`).join("")}</div></div>
           <div class="f" style="margin-top:8px"><label>Remarks</label><textarea data-k="rem" rows="2" style="width:100%">${esc(`Parsed from ${f.name}${st.ref?"; ref. "+st.ref:""}.${miss.length?" Lacking: "+miss.map(x=>x.k).join("; ")+".":""}`)}</textarea></div>
           <details><summary class="small" style="cursor:pointer">Text read from the file</summary><pre class="small" style="white-space:pre-wrap;max-height:200px;overflow:auto">${esc(text.slice(0,4000))}</pre></details>
           <div class="btns" style="margin-top:10px"><button class="btn pri" data-v="Compliant">✓ Approve (Compliant)</button><button class="btn danger" data-v="Deficient">⚑ Flag deficient</button><button class="btn" data-v="Received">Log as received</button><label class="small" style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-att> Also store the file on the website</label></div>`;
          box.querySelectorAll("[data-k]").forEach(i=>i.onchange=()=>{const k=i.dataset.k;if(k==="rem")return;st[k]=i.value;if(k==="rid"){const nr=reps.find(x=>x.id===st.rid);st.per=detectPeriod(text,nr)}render()});
          box.querySelectorAll("[data-ck]").forEach(c=>c.onchange=()=>{ck[+c.dataset.ck].ok=c.checked;const m=ck.filter(x=>!x.ok);const ta=box.querySelector('[data-k="rem"]');ta.value=ta.value.replace(/ Lacking: .*$/,"")+(m.length?" Lacking: "+m.map(x=>x.k).join("; ")+".":"")});
          box.querySelectorAll("[data-v]").forEach(b=>b.onclick=async()=>{const code=String(box.querySelector('[data-k="code"]').value||"").trim();const ent=entitiesFor(r).find(e=>normCode(e.code)===normCode(code));
            if(!ent){toast("Pick a DU from the list");return}if(!st.per){toast("Pick the period");return}const verdict=b.dataset.v;
            const lack=ck.filter(x=>!x.ok).map(x=>x.k);if(verdict==="Compliant"&&lack.length&&!confirm(`${lack.length} required part(s) were not found (${lack.join("; ")}). Approve anyway?`))return;
            box.querySelectorAll("[data-v]").forEach(x=>x.disabled=true);
            try{const id=(subFor(r,ent.code,st.per)||{}).id||slug(`${r.id}__${ent.code}__${st.per}`);const snap=await db.collection("submissions").doc(id).get();const base=snap.exists?snap.data():{};const {id:_i,updatedAt:_u,updatedBy:_b,...keep}=base;
              let files=base.files||[];if(box.querySelector("[data-att]").checked){try{files=[...files,{...(await storeFile(f)),from:"Drop & parse"}]}catch(e){toast("File not stored: "+(e.message||e),6000)}}
              const rem=box.querySelector('[data-k="rem"]').value.trim();const docs=r.id==="rps"?{...(base.docs||{}),...Object.fromEntries(ck.filter(x=>x.k!=="Signed or certified by an authorized officer"&&x.k!=="Appendix A").map(x=>[x.k,x.ok]))}:base.docs;
              await save("submissions",id,{...keep,report:r.id,reportName:r.short||r.name,entity:ent.code,period:st.per,status:verdict,received:box.querySelector('[data-k="date"]').value||base.received||today(),remarks:base.remarks&&!base.remarks.includes(rem)?base.remarks+" | "+rem:rem,files,localFiles:base.localFiles||[],...(docs?{docs}:{}),...(box.querySelector('[data-k="ref"]').value.trim()?{ref:box.querySelector('[data-k="ref"]').value.trim()}:{}),reviewedOn:verdict==="Received"?base.reviewedOn||"":today()});
              box.innerHTML=`<div class="ch"><div><b>${esc(ent.code)}</b> · ${esc(r.short||r.name)} ${esc(st.per)} saved as ${chip(verdict,ST_CLASS[verdict]||"grey")}</div><span class="btns"><button class="btn sm" data-open>Open filing (attach to OneDrive)</button>${verdict==="Deficient"?`<button class="btn sm" data-ng>Draft deficiency notice</button>`:""}</span></div>`;
              box.querySelector("[data-open]").onclick=()=>{close();openSubmission(r,ent.code,st.per)};const ng=box.querySelector("[data-ng]");if(ng)ng.onclick=()=>{close();window.redNotices&&window.redNotices({rep:r.id,per:st.per,codes:[ent.code],st:"all"})};
              toast(`${ent.code} ${st.per}: ${verdict.toLowerCase()}`)}catch(e){toast(e.message||String(e));box.querySelectorAll("[data-v]").forEach(x=>x.disabled=false)}})};
        box.dataset.n=String(Math.random()).slice(2,8);render()}
      if(pre.files)add(pre.files)}})}
window.redIntake=open;
/* buttons: Reportorial requirements toolbar */
function wire(){const lg=$("#rr-log");if(lg&&!$("#rr-parse")){lg.insertAdjacentHTML("beforebegin",`<button class="btn" id="rr-parse" title="Read a cover letter, report or email and pre-fill the filing">Drop &amp; parse…</button>`);$("#rr-parse").onclick=()=>{const rid=(location.hash.match(/#rr\/(\w+)/)||[])[1];open(rid&&S.reports.find(r=>r.id===rid)?{rep:rid}:{})}}}
const _ra=renderAll;renderAll=function(){_ra();try{wire()}catch(e){}};wire();
})();
