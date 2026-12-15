/* RED portal: TransCo's monthly Statement of Fund Collection and Disbursement, for FIT-All and GEA-All. */
(function(){
"use strict";
S.cnd=S.cnd||[];
const MN=["January","February","March","April","May","June","July","August","September","October","November","December"];
const ml=m=>{const [y,k]=String(m).split("-");return MN[+k-1]+" "+y};
const p2=v=>"₱"+(+v||0).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2});
const sum=a=>(a||[]).reduce((s,x)=>s+(+x.v||0),0);
const sel={fit:"",gea:""};
const HOST={fit:"#fit-cap",gea:"#gea-cap"},NAME={fit:"FIT-All",gea:"GEA-All"};
["fit","gea"].forEach(k=>{const h=$(HOST[k]);if(h)h.insertAdjacentHTML("afterend",`<div class="card" style="margin-top:14px" id="cnd-${k}"></div>`)});
const parse=t=>String(t||"").split("\n").map(l=>{const m=l.match(/^(.*?)[=:|\t]\s*\(?\s*(-?[\d,]*\.?\d+)\s*(\))?\s*$/);if(!m)return null;let v=+m[2].replace(/,/g,"");if(/\(\s*-?[\d,.]+\s*\)\s*$/.test(l))v=-Math.abs(v);return{k:m[1].trim(),v}}).filter(x=>x&&x.k);
const unparse=a=>(a||[]).map(x=>`${x.k} = ${x.v<0?"("+Math.abs(x.v).toLocaleString(undefined,{minimumFractionDigits:2})+")":x.v.toLocaleString(undefined,{minimumFractionDigits:2})}`).join("\n");
function form(k,d){openForm({title:(d?"Edit ":"Add ")+NAME[k]+" collection and disbursement",wide:true,values:d?{...d,coll:unparse(d.coll),disb:unparse(d.disb)}:{month:today().slice(0,7)},
  intro:`<div class="callout">Copy the two summary tables from TransCo's monthly statement. One line each, as <b>Label = amount</b>. Put negative amounts in brackets, e.g. RTGS CRR = (2,700.00).</div>`,
  fields:[{key:"month",label:"Month covered (YYYY-MM)",req:true,half:true,placeholder:"2026-11"},{key:"received",label:"Date received by ERC",type:"date",half:true},{key:"coll",label:"Summary of collection",type:"textarea",rows:6,req:true},{key:"disb",label:"Summary of disbursement",type:"textarea",rows:6,req:true},{key:"source",label:"Source (file name or email subject)"},{key:"link",label:"Link to the PDF (https, optional)"},{key:"note",label:"Notes"}],
  onSubmit:async v=>{if(!/^20\d\d-(0[1-9]|1[0-2])$/.test(v.month))throw new Error("Month must look like 2026-11.");const coll=parse(v.coll),disb=parse(v.disb);if(!coll.length||!disb.length)throw new Error("Each table needs at least one line written as Label = amount.");
   await save("cnd",k+"-"+v.month,{prog:k,month:v.month,received:v.received,coll,disb,source:v.source,link:v.link,note:v.note});sel[k]=v.month;toast("Saved")},
  onDelete:d?async()=>{await del("cnd",d.id);toast("Deleted")}:null})}
function render(){["fit","gea"].forEach(k=>{const el=$("#cnd-"+k);if(!el)return;const L=S.cnd.filter(x=>x.prog===k).sort((a,b)=>b.month.localeCompare(a.month));
  const head=`<div class="ch"><h4>Monthly collection and disbursement</h4><button class="btn sm w" data-cadd>+ Add month</button></div><div class="small muted">From TransCo's monthly Statement of ${NAME[k]} Fund Collection and Disbursement sent to ERC.</div>`;
  if(!L.length){el.innerHTML=head+`<div class="small" style="margin-top:8px">No monthly statement entered yet.</div>`}
  else{if(!L.some(x=>x.month===sel[k]))sel[k]=L[0].month;const d=L.find(x=>x.month===sel[k]);const tc=sum(d.coll),td=sum(d.disb);const y=d.month.slice(0,4);const Y=L.filter(x=>x.month.startsWith(y));
   const tbl=(t,a,tot)=>`<div class="tbl"><table><thead><tr><th>${t}</th><th style="text-align:right">Amount</th></tr></thead><tbody>${a.map(x=>`<tr><td>${esc(x.k)}</td><td style="text-align:right">${x.v<0?"("+p2(-x.v)+")":p2(x.v)}</td></tr>`).join("")}<tr style="font-weight:600"><td>Total</td><td style="text-align:right">${p2(tot)}</td></tr></tbody></table></div>`;
   el.innerHTML=head+`<div class="grid g3" style="margin-top:10px"><div class="stat"><div class="n">${peso(tc)}</div><div class="l">collected in ${esc(ml(d.month))}</div></div><div class="stat"><div class="n">${peso(td)}</div><div class="l">disbursed in ${esc(ml(d.month))}</div></div><div class="stat"><div class="n">${tc-td<0?"−":""}${peso(Math.abs(tc-td))}</div><div class="l">collections less disbursements</div></div></div>
    <div class="grid g2" style="margin-top:10px">${tbl("Summary of collection",d.coll,tc)}${tbl("Summary of disbursement",d.disb,td)}</div>
    <div class="small" style="margin-top:6px">${d.source?"Source: "+esc(d.source):""}${d.received?" · received "+esc(fmtDate(d.received)):""}${safeUrl(d.link)?` · <a href="${esc(d.link)}" target="_blank" rel="noopener">Open PDF</a>`:""}${d.note?"<br>"+esc(d.note):""} ${canWrite?`<a href="#" data-ced>Edit</a>`:""}</div>
    <div class="tbl" style="margin-top:10px"><table><thead><tr><th>Month</th><th style="text-align:right">Collections</th><th style="text-align:right">Disbursements</th><th style="text-align:right">Net</th></tr></thead><tbody>${L.map(x=>{const a=sum(x.coll),b=sum(x.disb);return `<tr class="rowclick" data-cm="${x.month}" ${x.month===d.month?'style="background:var(--leaf)"':""}><td>${esc(ml(x.month))}</td><td style="text-align:right">${p2(a)}</td><td style="text-align:right">${p2(b)}</td><td style="text-align:right">${a-b<0?"("+p2(b-a)+")":p2(a-b)}</td></tr>`}).join("")}${Y.length>1?`<tr style="font-weight:600"><td>${y}, ${Y.length} months entered</td><td style="text-align:right">${p2(Y.reduce((s,x)=>s+sum(x.coll),0))}</td><td style="text-align:right">${p2(Y.reduce((s,x)=>s+sum(x.disb),0))}</td><td></td></tr>`:""}</tbody></table></div>`;
   el.querySelectorAll("[data-cm]").forEach(r=>r.onclick=()=>{sel[k]=r.dataset.cm;render()});const e=el.querySelector("[data-ced]");if(e)e.onclick=x=>{x.preventDefault();form(k,d)}}
  const a=el.querySelector("[data-cadd]");a.style.display=canWrite?"":"none";a.onclick=()=>form(k,null)})}
const _ra=renderAll;renderAll=function(){_ra();try{if(!document.querySelector(".ov"))render()}catch(e){console.error(e)}};
let tries=0;const iv=setInterval(()=>{if(typeof db!=="undefined"&&db){clearInterval(iv);try{db.collection("cnd").onSnapshot(s=>{S.cnd=s.docs.map(d=>({id:d.id,...d.data()}));render()},e=>console.error(e))}catch(e){console.error(e)}}else if(++tries>120)clearInterval(iv)},500);
render();
})();
