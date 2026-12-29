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
/* accepts 1,000.00 · ₱1,000.00 · PHP 1,000 · -500 · - 500 · (500.00). A line with numbers that can't be read stops the save, so totals are never silently short. */
const AMT=/^(.*?)[=:|\t]\s*(?:₱|php\b)?\s*(\()?\s*([-–−])?\s*(?:₱|php\b)?\s*([-–−])?\s*([\d,]*\.?\d+)\s*(\))?\s*$/i;
const parse=t=>String(t||"").split("\n").map(l=>{const m=l.match(AMT);if(!m||!m[1].trim()||!!m[2]!==!!m[6]){if(/\d/.test(l))throw new Error(`Can't read this line: "${l.trim().slice(0,80)}". Write it as Label = 1,000.00, or remove it.`);return null}
  const v=+m[5].replace(/,/g,"");return{k:m[1].trim(),v:m[2]||m[3]||m[4]?-v:v}}).filter(Boolean);
const unparse=a=>(a||[]).map(x=>`${x.k} = ${x.v<0?"("+Math.abs(x.v).toLocaleString(undefined,{minimumFractionDigits:2})+")":x.v.toLocaleString(undefined,{minimumFractionDigits:2})}`).join("\n");
function form(k,d){openForm({title:(d?"Edit ":"Add ")+NAME[k]+" collection and disbursement",wide:true,values:d?{...d,coll:unparse(d.coll),disb:unparse(d.disb)}:{month:today().slice(0,7)},
  intro:`<div class="callout">Copy the two summary tables from TransCo's monthly statement. One line each, as <b>Label = amount</b>. Put negative amounts in brackets, e.g. RTGS CRR = (2,700.00).</div>`,
  fields:[{key:"month",label:"Month covered (YYYY-MM)",req:true,half:true,placeholder:"2026-11"},{key:"received",label:"Date received by ERC",type:"date",half:true},{key:"coll",label:"Summary of collection",type:"textarea",rows:6,req:true},{key:"disb",label:"Summary of disbursement",type:"textarea",rows:6,req:true},{key:"source",label:"Source (file name or email subject)"},{key:"link",label:"Link to the PDF (https, optional)"},{key:"note",label:"Notes"}],
  onSubmit:async v=>{if(!/^20\d\d-(0[1-9]|1[0-2])$/.test(v.month))throw new Error("Month must look like 2026-11.");const coll=parse(v.coll),disb=parse(v.disb);if(!coll.length||!disb.length)throw new Error("Each table needs at least one line written as Label = amount.");
   await save("cnd",k+"-"+v.month,{prog:k,month:v.month,received:v.received,coll,disb,source:v.source,link:v.link,note:v.note});sel[k]=v.month;toast("Saved")},
  onDelete:d?async()=>{await del("cnd",d.id);toast("Deleted")}:null})}

const CH_CSS=document.createElement("style");CH_CSS.textContent=`.cnd-chart{--c1:#257de0;--c2:#f47230;position:relative;margin-top:12px}
html[data-dark] .cnd-chart{--c1:#338ced;--c2:#e76624}
.cnd-chart .lg{display:flex;gap:16px;align-items:center;font-size:12.5px;color:var(--muted);margin:2px 0 4px}
.cnd-chart .lg i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px;vertical-align:-1px}
.cnd-chart svg{display:block;width:100%;overflow:visible}
.cnd-chart .tip{position:absolute;pointer-events:none;background:var(--panel);border:1px solid var(--line);border-radius:8px;box-shadow:0 6px 20px rgba(0,0,0,.12);padding:8px 10px;font-size:12.5px;color:var(--ink);white-space:nowrap;display:none;z-index:3}
.cnd-chart .tip b{display:block;margin-bottom:3px}.cnd-chart .tip i{display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:6px}`;document.head.appendChild(CH_CSS);
const M3=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const short=v=>{const a=Math.abs(v);return a>=1e9?"₱"+(v/1e9).toFixed(a>=1e10?0:1).replace(/\.0$/,"")+"B":a>=1e6?"₱"+(v/1e6).toFixed(0)+"M":a>=1e3?"₱"+(v/1e3).toFixed(0)+"K":"₱"+v};
function niceMax(v){if(v<=0)return 1;const e=Math.pow(10,Math.floor(Math.log10(v)));const f=v/e;return (f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*e}
function drawChart(host,L,y){const W=Math.max(280,host.clientWidth||600),H=W<480?190:220,pl=W<480?44:54,pr=6,pt=8,pb=24;
  const by={};L.filter(x=>x.month.startsWith(y)).forEach(x=>by[+x.month.slice(5)]=x);
  const vals=Object.values(by).flatMap(x=>[sum(x.coll),sum(x.disb)]);const top=niceMax(Math.max(0,...vals));
  const iw=W-pl-pr,ih=H-pt-pb,bw=iw/12,yS=v=>pt+ih-(Math.max(0,v)/top)*ih;
  const bar=(x,w,v,c)=>{const y0=pt+ih,y1=yS(v),h=y0-y1;if(h<=0)return"";const r=Math.min(4,h,w/2);return `<path fill="${c}" d="M${x},${y0}V${y1+r}Q${x},${y1} ${x+r},${y1}H${x+w-r}Q${x+w},${y1} ${x+w},${y1+r}V${y0}Z"/>`};
  let g="";for(let i=0;i<=4;i++){const v=top*i/4,yy=yS(v);g+=`<line x1="${pl}" x2="${W-pr}" y1="${yy}" y2="${yy}" stroke="var(--line)" stroke-width="1"/><text x="${pl-6}" y="${yy+4}" text-anchor="end" font-size="11" fill="var(--muted)">${short(v)}</text>`}
  let b="",lab="",hit="";const gw=Math.min(bw*0.72,44),one=(gw-2)/2;
  for(let m=1;m<=12;m++){const cx=pl+bw*(m-0.5),x0=cx-gw/2,d=by[m];
    if(d){b+=bar(x0,one,sum(d.coll),"var(--c1)")+bar(x0+one+2,one,sum(d.disb),"var(--c2)")}
    lab+=`<text x="${cx}" y="${H-6}" text-anchor="middle" font-size="11" fill="var(--muted)" ${d?"":'opacity=".45"'}>${W<480?M3[m-1][0]:M3[m-1]}</text>`;
    hit+=`<rect data-m="${m}" x="${pl+bw*(m-1)}" y="${pt}" width="${bw}" height="${ih+pb}" fill="transparent"/>`}
  host.innerHTML=`<div class="lg"><span><i style="background:var(--c1)"></i>Collections</span><span><i style="background:var(--c2)"></i>Disbursements</span><span style="margin-left:auto">${y}</span></div><svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="Monthly collections and disbursements, ${y}">${g}${b}<line x1="${pl}" x2="${W-pr}" y1="${pt+ih}" y2="${pt+ih}" stroke="var(--muted)" stroke-width="1"/>${lab}${hit}</svg><div class="tip"></div>`;
  const tip=host.querySelector(".tip"),svg=host.querySelector("svg");let hl=null;
  svg.querySelectorAll("rect[data-m]").forEach(r=>{const m=+r.dataset.m;const show=()=>{const d=by[m];if(hl)hl.setAttribute("fill","transparent");r.setAttribute("fill","rgba(127,127,127,.08)");hl=r;
     tip.innerHTML=`<b>${MN[m-1]} ${y}</b>`+(d?`<div><i style="background:var(--c1)"></i>Collections ${p2(sum(d.coll))}</div><div><i style="background:var(--c2)"></i>Disbursements ${p2(sum(d.disb))}</div><div style="margin-top:3px;color:var(--muted)">Net ${(sum(d.coll)-sum(d.disb)<0?"(":"")+p2(Math.abs(sum(d.coll)-sum(d.disb)))+(sum(d.coll)-sum(d.disb)<0?")":"")}</div>`:`<div style="color:var(--muted)">No statement entered</div>`);
     tip.style.display="block";const sx=svg.getBoundingClientRect(),hx=host.getBoundingClientRect();const cx=pl+bw*(m-0.5);let left=sx.left-hx.left+cx+10;if(left+tip.offsetWidth>hx.width)left=sx.left-hx.left+cx-10-tip.offsetWidth;tip.style.left=Math.max(0,left)+"px";tip.style.top=(sx.top-hx.top+8)+"px"};
    r.addEventListener("mouseenter",show);r.addEventListener("click",()=>{show();if(by[m]){sel[host.dataset.k]=by[m].month;render()}})});
  svg.addEventListener("mouseleave",()=>{tip.style.display="none";if(hl)hl.setAttribute("fill","transparent")})}
window.addEventListener("hashchange",()=>setTimeout(()=>{try{render()}catch(e){}},60));let rsz;window.addEventListener("resize",()=>{clearTimeout(rsz);rsz=setTimeout(()=>{try{render()}catch(e){}},200)});
function render(){["fit","gea"].forEach(k=>{const el=$("#cnd-"+k);if(!el)return;const L=S.cnd.filter(x=>x.prog===k).sort((a,b)=>b.month.localeCompare(a.month));
  const head=`<div class="ch"><h4>Monthly collection and disbursement</h4><button class="btn sm w" data-cadd>+ Add month</button></div><div class="small muted">From TransCo's monthly Statement of ${NAME[k]} Fund Collection and Disbursement sent to ERC.</div>`;
  if(!L.length){el.innerHTML=head+`<div class="small" style="margin-top:8px">No monthly statement entered yet.</div>`}
  else{if(!L.some(x=>x.month===sel[k]))sel[k]=L[0].month;const d=L.find(x=>x.month===sel[k]);const tc=sum(d.coll),td=sum(d.disb);const y=d.month.slice(0,4);const Y=L.filter(x=>x.month.startsWith(y));
   const tbl=(t,a,tot)=>`<div class="tbl"><table><thead><tr><th>${t}</th><th style="text-align:right">Amount</th></tr></thead><tbody>${a.map(x=>`<tr><td>${esc(x.k)}</td><td style="text-align:right">${x.v<0?"("+p2(-x.v)+")":p2(x.v)}</td></tr>`).join("")}<tr style="font-weight:600"><td>Total</td><td style="text-align:right">${p2(tot)}</td></tr></tbody></table></div>`;
   el.innerHTML=head+`<div class="grid g3" style="margin-top:10px"><div class="stat"><div class="n">${peso(tc)}</div><div class="l">collected in ${esc(ml(d.month))}</div></div><div class="stat"><div class="n">${peso(td)}</div><div class="l">disbursed in ${esc(ml(d.month))}</div></div><div class="stat"><div class="n">${tc-td<0?"−":""}${peso(Math.abs(tc-td))}</div><div class="l">collections less disbursements</div></div></div>
    <div class="cnd-chart" data-k="${k}"></div>
    <div class="grid g2" style="margin-top:10px">${tbl("Summary of collection",d.coll,tc)}${tbl("Summary of disbursement",d.disb,td)}</div>
    <div class="small" style="margin-top:6px">${d.source?"Source: "+esc(d.source):""}${d.received?" · received "+esc(fmtDate(d.received)):""}${safeUrl(d.link)?` · <a href="${esc(d.link)}" target="_blank" rel="noopener">Open PDF</a>`:""}${d.note?"<br>"+esc(d.note):""} ${canWrite?`<a href="#" data-ced>Edit</a>`:""}</div>
    <div class="tbl" style="margin-top:10px"><table><thead><tr><th>Month</th><th style="text-align:right">Collections</th><th style="text-align:right">Disbursements</th><th style="text-align:right">Net</th></tr></thead><tbody>${L.map(x=>{const a=sum(x.coll),b=sum(x.disb);return `<tr class="rowclick" data-cm="${esc(x.month)}" ${x.month===d.month?'style="background:var(--leaf)"':""}><td>${esc(ml(x.month))}</td><td style="text-align:right">${p2(a)}</td><td style="text-align:right">${p2(b)}</td><td style="text-align:right">${a-b<0?"("+p2(b-a)+")":p2(a-b)}</td></tr>`}).join("")}${Y.length>1?`<tr style="font-weight:600"><td>${y}, ${Y.length} months entered</td><td style="text-align:right">${p2(Y.reduce((s,x)=>s+sum(x.coll),0))}</td><td style="text-align:right">${p2(Y.reduce((s,x)=>s+sum(x.disb),0))}</td><td></td></tr>`:""}</tbody></table></div>`;
   {const ch=el.querySelector(".cnd-chart");if(ch)drawChart(ch,L,y)}el.querySelectorAll("[data-cm]").forEach(r=>r.onclick=()=>{sel[k]=r.dataset.cm;render()});const e=el.querySelector("[data-ced]");if(e)e.onclick=x=>{x.preventDefault();form(k,d)}}
  const a=el.querySelector("[data-cadd]");a.style.display=canWrite?"":"none";a.onclick=()=>form(k,null)})}
const _ra=renderAll;renderAll=function(){_ra();try{if(!document.querySelector(".ov"))render()}catch(e){console.error(e)}};
let tries=0;const iv=setInterval(()=>{if(typeof db!=="undefined"&&db){clearInterval(iv);try{db.collection("cnd").onSnapshot(s=>{S.cnd=s.docs.map(d=>({id:d.id,...d.data()}));render()},e=>console.error(e))}catch(e){console.error(e)}}else if(++tries>120)clearInterval(iv)},500);
render();
})();
