/* RED portal: PubCon Desk inside the portal (checklist, details, links, emails, document generator), plus quick tools for
   short links, QR codes and Teams scheduling. The Desk itself is pubcon-desk.html, shown here in a frame. */
(function(){
"use strict";
const QR_LIB="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js";
const st=document.createElement("style");st.textContent=`
a.btn{text-decoration:none}
#pk-frame{width:100%;height:calc(100vh - 130px);min-height:720px;border:1px solid var(--line);border-radius:var(--r);background:#fff;display:block}
.pkq{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:12px}.pkq .card h4{margin:0 0 6px}
.pkq label{display:block;font-size:12px;font-weight:600;color:#39443d;margin-top:7px}.pkq input{border:1px solid var(--line);border-radius:8px;padding:6px 9px;width:100%;font:inherit;background:var(--panel);color:var(--ink)}
.pkq .out{margin-top:8px;font-size:13px;word-break:break-all}.pkq .q{background:#fff;padding:6px;border:1px solid var(--line);border-radius:8px;width:132px;height:132px;display:grid;place-items:center;margin-top:8px}
@media (max-width:900px){.pkq{grid-template-columns:1fr}#pk-frame{height:calc(100vh - 90px)}}`;document.head.appendChild(st);
S.pubcons=S.pubcons||[];
VIEWS.push("pubcon");
const sec=document.createElement("section");sec.className="view";sec.id="v-pubcon";
sec.innerHTML=`<div class="vh"><div><h2>PubCon Desk</h2><p class="lede">Your PubCon Desk, inside the portal: the checklist with target dates, details and sessions, links, ready-to-send emails, and the document generator (Notice, template for comments, attendance sheet, consolidated comments and the presentation) built on the office templates.</p></div>
  <div class="btns"><button class="btn w" id="pk-tools">Link tools: short link · QR · Teams</button><a class="btn" href="pubcon-desk.html" target="_blank" rel="noopener">Open full screen</a></div></div>
 <div class="pkq" id="pk-q" hidden>
  <div class="card"><h4>Short link</h4><div class="small muted">Turns a long registration link into a short one (is.gd, free, no account).</div>
   <label>Long link</label><input id="pq-long" placeholder="https://forms.office.com/…"><label>Short name (optional)</label><input id="pq-alias" placeholder="2026EVCSRegistration">
   <div class="btns" style="margin-top:8px"><button class="btn sm pri" id="pq-make">Make short link</button><a class="btn sm" href="https://app.bitly.com/" target="_blank" rel="noopener">Use Bitly instead</a></div><div class="out" id="pq-out"></div></div>
  <div class="card"><h4>QR code</h4><div class="small muted">For the registration link, the consolidated comments or the meeting.</div>
   <label>Link</label><input id="pq-url" placeholder="https://bit.ly/… or https://is.gd/…"><div class="q" id="pq-qr"></div><div class="btns" style="margin-top:8px"><button class="btn sm pri" id="pq-png">Download PNG</button></div></div>
  <div class="card"><h4>Teams meeting</h4><div class="small muted">Opens Teams with the meeting filled in. Save it there, then paste the join link into the Desk's session.</div>
   <label>Title</label><input id="pq-t" placeholder="Public Consultation: …"><label>Date and start time</label><div style="display:flex;gap:6px"><input type="date" id="pq-d"><input type="time" id="pq-h" value="13:30"></div>
   <div class="btns" style="margin-top:8px"><button class="btn sm pri" id="pq-teams">Schedule in Teams</button><a class="btn sm" href="https://forms.office.com/" target="_blank" rel="noopener">Open MS Forms</a></div></div>
 </div>
 <iframe id="pk-frame" title="PubCon Desk" loading="lazy"></iframe>`;
const foot=document.querySelector("main footer.pg");foot?foot.parentNode.insertBefore(sec,foot):document.querySelector("main").appendChild(sec);
const nav=$("#nav").querySelector('a[data-v="consultations"]');if(nav)nav.insertAdjacentHTML("afterend",`<a href="#pubcon" data-v="pubcon">PubCon Desk</a>`);
const frame=$("#pk-frame");
function open(){if(!frame.src)frame.src="pubcon-desk.html?v=3"}
window.addEventListener("hashchange",()=>{if(location.hash==="#pubcon")open()});
window.redOpenPubcon=()=>{location.hash="#pubcon"};
$("#pk-tools").onclick=()=>{const q=$("#pk-q");q.hidden=!q.hidden;if(!q.hidden&&!$("#pq-d").value)$("#pq-d").value=today()};

/* quick tools */
$("#pq-make").onclick=async()=>{const long=$("#pq-long").value.trim(),out=$("#pq-out");if(!safeUrl(long)){out.textContent="Paste the long link first (it must start with https://).";return}
  const alias=$("#pq-alias").value.trim().replace(/[^A-Za-z0-9_]/g,"");const b=$("#pq-make");b.disabled=true;out.textContent="Making…";
  try{const r=await fetch("https://is.gd/create.php?format=json&url="+encodeURIComponent(long)+(alias?"&shorturl="+encodeURIComponent(alias):""));const j=await r.json();
   if(j.shorturl){out.innerHTML=`<b>${esc(j.shorturl)}</b> <button class="btn sm" id="pq-copy">Copy</button>`;$("#pq-copy").onclick=()=>navigator.clipboard.writeText(j.shorturl).then(()=>toast("Copied"));$("#pq-url").value=j.shorturl;drawQR()}
   else out.textContent=(j.errormessage||"Couldn't make the short link")+" Try another short name."}catch(e){out.textContent="Couldn't reach is.gd. Use Bitly and paste the link in the QR box."}b.disabled=false};
let qrT=null;async function drawQR(){const box=$("#pq-qr"),u=$("#pq-url").value.trim();box.innerHTML="";if(!safeUrl(u))return;try{await loadScript(QR_LIB);new QRCode(box,{text:u,width:120,height:120,correctLevel:QRCode.CorrectLevel.M})}catch(e){box.textContent="QR unavailable"}}
$("#pq-url").oninput=()=>{clearTimeout(qrT);qrT=setTimeout(drawQR,400)};
$("#pq-png").onclick=async()=>{const u=$("#pq-url").value.trim();if(!safeUrl(u)){toast("Paste a link first.");return}await loadScript(QR_LIB);const tmp=document.createElement("div");new QRCode(tmp,{text:u,width:1024,height:1024,correctLevel:QRCode.CorrectLevel.M});
  setTimeout(()=>{const cv=tmp.querySelector("canvas");const o=document.createElement("canvas");o.width=o.height=1144;const g=o.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,1144,1144);g.drawImage(cv,60,60);o.toBlob(async b=>{const ns=await claude.use("downloads");ns.save({filename:"QR code.png",data:b})})},60)};
$("#pq-teams").onclick=()=>{const d=$("#pq-d").value,h=$("#pq-h").value||"13:30";let q="subject="+encodeURIComponent($("#pq-t").value.trim()||"Public Consultation");
  if(d){const [hh,mm]=h.split(":").map(Number);const p=n=>String(n).padStart(2,"0");q+="&startTime="+encodeURIComponent(`${d}T${p(hh)}:${p(mm)}:00+08:00`)+"&endTime="+encodeURIComponent(`${d}T${p(Math.min(23,hh+3))}:${p(mm)}:00+08:00`)}
  window.open("https://teams.microsoft.com/l/meeting/new?"+q,"_blank","noopener");toast("Teams opens in a new tab. Save the meeting there, then paste its join link into the Desk.",7000)};

/* consultations page: a Desk button on every card */
const _rc=renderCons;renderCons=function(){_rc();$$("#cons-list .card[data-id]").forEach(cd=>{if(cd.querySelector("[data-kit]"))return;const b=document.createElement("button");b.className="btn sm";b.dataset.kit=1;b.textContent="Open PubCon Desk";b.style.marginTop="10px";b.onclick=e=>{e.stopPropagation();location.hash="#pubcon"};cd.appendChild(b)})};
try{renderCons()}catch(e){}
/* the Desk's consultations, for the division calendar and Ask RED */
let tries=0;const iv=setInterval(()=>{if(typeof db!=="undefined"&&db){clearInterval(iv);try{db.collection("pubcons").onSnapshot(s=>{S.pubcons=s.docs.map(d=>({id:d.id,...d.data()}));renderAll()},e=>console.error(e))}catch(e){console.error(e)}}else if(++tries>120)clearInterval(iv)},500);
route();if(location.hash==="#pubcon")open();
})();
