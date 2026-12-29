/* RED portal: themes, team tasks and the division calendar. Loaded last; uses the main script's globals. */
(function(){
"use strict";
/* ================= themes ================= */
const THEMES={
 forest:{name:"ERC green",v:{}},
 ocean:{name:"Ocean blue",v:{"--green":"#0f4c81","--green2":"#1d6fb8","--leaf":"#e5f0fa","--bg":"#f3f6f9"}},
 maroon:{name:"Maroon",v:{"--green":"#7b1e2b","--green2":"#a8323f","--leaf":"#f8e9eb","--bg":"#f8f5f4"}},
 royal:{name:"Royal purple",v:{"--green":"#4c2a85","--green2":"#6d45b0","--leaf":"#efe9f8","--bg":"#f6f5f9"}},
 teal:{name:"Teal",v:{"--green":"#0f5e5e","--green2":"#168383","--leaf":"#e2f3f2","--bg":"#f3f7f6"}},
 sunset:{name:"Sunset",v:{"--green":"#9a3d0b","--green2":"#c2570f","--leaf":"#fcefe3","--bg":"#faf6f1"}},
 slate:{name:"Slate",v:{"--green":"#28323c","--green2":"#475663","--leaf":"#e9edf0","--bg":"#f4f5f6"}},
 dark:{name:"Dark",dark:true,v:{"--bg":"#111613","--panel":"#1a211d","--ink":"#e7ece8","--muted":"#9aa79f","--line":"#2d3832","--green":"#1f6f43","--green2":"#44b377","--leaf":"#1d3327","--sunbg":"#3a2c12","--sun":"#f0b35c","--bluebg":"#172a40","--blue":"#8ab8ee","--redbg":"#3d1d1a","--red":"#f08a80","--grey":"#262e29"}}};
const st=document.createElement("style");st.textContent=`
html[data-dark] input,html[data-dark] select,html[data-dark] textarea,html[data-dark] .btn:not(.pri):not(.danger),html[data-dark] .hubgrid a,html[data-dark] .res,html[data-dark] .tool,html[data-dark] .pills a,html[data-dark] .sugg button,html[data-dark] .ans,html[data-dark] .dlg,html[data-dark] .file,html[data-dark] .pill:not(.on),html[data-dark] .ai,html[data-dark] .pk-qr .q+figcaption,html[data-dark] td{background:var(--panel)!important;color:var(--ink)!important;border-color:var(--line)!important}
html[data-dark] th{background:#222b26!important;color:var(--ink)!important}html[data-dark] .wrap{background:none}html[data-dark] nav.side a{color:var(--ink)}html[data-dark] nav.side a.on,html[data-dark] .hubtabs a.on{color:var(--green2)}
html[data-dark] a{color:var(--green2)}html[data-dark] .tool b,html[data-dark] .hubgrid b,html[data-dark] .stat .n{color:var(--green2)}html[data-dark] .f label,html[data-dark] .calc label{color:var(--muted)}html[data-dark] header.top .btn{background:#fff!important;color:#14532d!important}
html[data-dark] .cal td{background:var(--panel)!important}
.thsw{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.thsw button{border:2px solid var(--line);border-radius:10px;padding:8px;background:var(--panel);cursor:pointer;font:inherit;color:var(--ink);text-align:left}.thsw button.on{border-color:var(--green2)}.thsw i{display:block;height:26px;border-radius:6px;margin-bottom:6px}
.kan{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.kan .col{background:var(--grey);border-radius:12px;padding:10px;min-height:120px}.kan h4{margin:0 0 8px;font-size:13px;display:flex;justify-content:space-between}
.tk{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:9px 11px;margin-bottom:8px;cursor:pointer;font-size:13.5px}.tk:hover{border-color:var(--green2)}.tk .m{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:5px;font-size:12px;color:var(--muted)}.tk.late{border-left:4px solid var(--red)}
.cal{width:100%;border-collapse:separate;border-spacing:4px;table-layout:fixed}.cal th{background:none!important;position:static;text-align:center;font-size:12px}.cal td{background:var(--panel);border:1px solid var(--line);border-radius:8px;height:92px;vertical-align:top;padding:5px;font-size:12px;cursor:pointer;overflow:hidden}.cal td.out{opacity:.35}.cal td.today{border:2px solid var(--green2)}.cal td b{display:block;font-size:12.5px}
.cal .ev{display:block;border-radius:4px;padding:1px 5px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:11.5px}.ev.k-task{background:var(--bluebg);color:var(--blue)}.ev.k-pub{background:var(--sunbg);color:var(--sun)}.ev.k-due{background:var(--redbg);color:var(--red)}.ev.k-ev{background:var(--leaf);color:var(--green)}
@media (max-width:900px){.kan{grid-template-columns:1fr}.cal td{height:62px}.cal .ev{font-size:10px;padding:0 3px}.thsw{grid-template-columns:repeat(2,1fr)}}`;
document.head.appendChild(st);
const prefs=()=>{try{return JSON.parse(localStorage.getItem("red-theme")||"{}")}catch(e){return{}}};
function applyTheme(p){p=p||prefs();const root=document.documentElement;const all=new Set(Object.values(THEMES).flatMap(t=>Object.keys(t.v)));all.forEach(k=>root.style.removeProperty(k));
  const t=THEMES[p.theme]||THEMES.forest;Object.entries(t.v).forEach(([k,v])=>root.style.setProperty(k,v));
  if(p.theme==="custom"&&/^#[0-9a-f]{6}$/i.test(p.accent||"")){root.style.setProperty("--green",p.accent);root.style.setProperty("--green2",`color-mix(in srgb, ${p.accent} 78%, white)`);root.style.setProperty("--leaf",`color-mix(in srgb, ${p.accent} 10%, white)`)}
  if(t.dark)root.setAttribute("data-dark","1");else root.removeAttribute("data-dark");
  document.body.style.fontSize={small:"13px",large:"16px",xlarge:"17.5px"}[p.size]||"";
  root.style.setProperty("--r",p.round==="square"?"3px":p.round==="soft"?"16px":"10px");
  document.body.style.fontFamily=p.font==="serif"?'Georgia,"Times New Roman",serif':p.font==="system"?'system-ui,"Segoe UI",Arial,sans-serif':""}
applyTheme();
function themeDialog(){const p=Object.assign({theme:"forest",size:"normal",round:"normal",font:"plex",accent:"#14532d"},prefs());
  const sw=(k,t)=>`<button data-th="${k}" class="${p.theme===k?"on":""}"><i style="background:linear-gradient(90deg,${t.v["--green"]||"#14532d"} 60%,${t.v["--leaf"]||"#e6f2ea"} 60%)"></i>${t.name}</button>`;
  const opt=(k,l,vals)=>`<div class="f" style="margin-top:12px"><label>${l}</label><div class="btns">${vals.map(([v,n])=>`<button class="pill ${p[k]===v?"on":""}" data-o="${k}" data-v="${v}">${n}</button>`).join("")}</div></div>`;
  openDialog({title:"Theme and display",html:`<div class="thsw">${Object.entries(THEMES).map(([k,t])=>sw(k,t)).join("")}<button data-th="custom" class="${p.theme==="custom"?"on":""}"><i style="background:${esc(p.accent)}" id="th-ci"></i>Your colour <input type="color" id="th-c" value="${esc(p.accent)}" style="width:28px;height:20px;padding:0;border:0;vertical-align:middle"></button></div>
   ${opt("size","Text size",[["small","Small"],["normal","Normal"],["large","Large"],["xlarge","Extra large"]])}${opt("round","Corners",[["square","Square"],["normal","Rounded"],["soft","Extra round"]])}${opt("font","Font",[["plex","Default"],["system","System"],["serif","Serif"]])}
   <p class="small muted" style="margin-top:12px">Your choice is saved on this device only, so each teammate can pick their own look.</p>`,
   footer:`<button class="btn" id="th-reset">Reset</button><button class="btn pri" data-x2>Done</button>`,
   onMount:(ov,close)=>{const set=()=>{try{localStorage.setItem("red-theme",JSON.stringify(p))}catch(e){}applyTheme(p)};
    ov.querySelectorAll("[data-th]").forEach(b=>b.onclick=e=>{if(e.target.id==="th-c")return;p.theme=b.dataset.th;ov.querySelectorAll("[data-th]").forEach(x=>x.classList.toggle("on",x===b));set()});
    ov.querySelector("#th-c").oninput=e=>{p.accent=e.target.value;p.theme="custom";ov.querySelector("#th-ci").style.background=p.accent;ov.querySelectorAll("[data-th]").forEach(x=>x.classList.toggle("on",x.dataset.th==="custom"));set()};
    ov.querySelectorAll("[data-o]").forEach(b=>b.onclick=()=>{p[b.dataset.o]=b.dataset.v;ov.querySelectorAll(`[data-o="${b.dataset.o}"]`).forEach(x=>x.classList.toggle("on",x===b));set()});
    ov.querySelector("#th-reset").onclick=()=>{try{localStorage.removeItem("red-theme")}catch(e){}applyTheme({});close()};ov.querySelector("[data-x2]").onclick=close}})}
const pw=document.querySelector('header.top button[onclick*="redSetPassword"]');
if(pw){const b=document.createElement("button");b.className="btn sm";b.style.cssText=pw.style.cssText;b.textContent="Theme";b.onclick=themeDialog;pw.parentNode.insertBefore(b,pw)}
window.redTheme=themeDialog;

/* ================= shared ================= */
S.tasks=S.tasks||[];S.events=S.events||[];
const section=(id,html)=>{const s=document.createElement("section");s.className="view";s.id="v-"+id;s.innerHTML=html;const foot=document.querySelector("main footer.pg");foot?foot.parentNode.insertBefore(s,foot):document.querySelector("main").appendChild(s);VIEWS.push(id);return s};
const people=()=>[...new Set([...(S.corr||[]).flatMap(c=>String(c.assigned||"").split(/\n|;|\//)),...S.tasks.map(t=>t.assignee)].map(x=>String(x||"").trim()).filter(x=>x&&x.length<60))].sort();

/* ================= team tasks ================= */
section("tasks",`<div class="vh"><div><h2>Team tasks</h2><p class="lede">What the division is working on, who has it and when it is due. Click a task to update it.</p></div><button class="btn pri w" id="tk-add">+ Add task</button></div>
 <div class="toolbar"><select id="tk-who" style="border:1px solid var(--line);border-radius:8px;padding:5px 8px"></select><select id="tk-prog" style="border:1px solid var(--line);border-radius:8px;padding:5px 8px"></select><span class="small muted" id="tk-sum"></span></div><div class="kan" id="tk-board"></div>`);
const PROGS=["Net-Metering & DER","FIT-All","GEA-All","GEAR","RPS","Rule-making","Public consultation","Reportorial","Admin","Other"],TST=["To do","In progress","Done"];
let tkWho="",tkProg="";
function taskForm(t){openForm({title:t?"Edit task":"New task",values:t?{...t}:{status:"To do"},
  fields:[{key:"title",label:"Task",req:true},{key:"assignee",label:"Assigned to",type:"list",options:people(),half:true},{key:"due",label:"Due date",type:"date",half:true},{key:"status",label:"Status",type:"list",options:TST,half:true},{key:"program",label:"Program / area",type:"list",options:PROGS,half:true},{key:"link",label:"Link (https)"},{key:"notes",label:"Notes",type:"textarea",rows:3}],
  onSubmit:async v=>{const{id,...rest}=t||{};if(!TST.includes(v.status))v.status="To do";await save("tasks",t?t.id:null,{...rest,...v,doneAt:v.status==="Done"?(rest.doneAt||today()):""});toast("Saved")},onDelete:t?async()=>{await del("tasks",t.id);toast("Deleted")}:null})}
function renderTasks(){const el=$("#tk-board");if(!el)return;const ppl=people();
  $("#tk-who").innerHTML=`<option value="">Everyone</option>`+ppl.map(p=>`<option ${p===tkWho?"selected":""}>${esc(p)}</option>`).join("");$("#tk-prog").innerHTML=`<option value="">All programs</option>`+PROGS.map(p=>`<option ${p===tkProg?"selected":""}>${esc(p)}</option>`).join("");
  const L=S.tasks.filter(t=>(!tkWho||t.assignee===tkWho)&&(!tkProg||t.program===tkProg));const t0=today();const open=L.filter(t=>t.status!=="Done");
  $("#tk-sum").textContent=`${open.length} open · ${open.filter(t=>t.due&&t.due<t0).length} overdue`;
  el.innerHTML=TST.map(s=>{const l=L.filter(t=>(TST.includes(t.status)?t.status:"To do")===s).sort((a,b)=>s==="Done"?String(b.doneAt||"").localeCompare(String(a.doneAt||"")):String(a.due||"9999").localeCompare(String(b.due||"9999"))).slice(0,s==="Done"?30:500);
   return `<div class="col"><h4><span>${s}</span><span class="small">${l.length}</span></h4>${l.map(t=>`<div class="tk ${s!=="Done"&&t.due&&t.due<t0?"late":""}" data-id="${esc(t.id)}"><b>${esc(t.title)}</b><div class="m">${t.assignee?`<span>${esc(t.assignee)}</span>`:""}${t.due?`<span>${s!=="Done"&&t.due<t0?"Overdue · ":"Due "}${esc(fmtDate(t.due))}</span>`:""}${t.program?chip(t.program,"grey"):""}${safeUrl(t.link)?`<a href="${esc(t.link)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">Link</a>`:""}</div></div>`).join("")||`<div class="small muted">Nothing here.</div>`}</div>`}).join("");
  $$("#tk-board .tk").forEach(c=>c.onclick=()=>canWrite&&taskForm(S.tasks.find(t=>t.id===c.dataset.id)));
  const n=$("#n-tasks");if(n)n.textContent=S.tasks.filter(t=>t.status!=="Done").length||""}
$("#tk-add").onclick=()=>taskForm(null);$("#tk-who").onchange=e=>{tkWho=e.target.value;renderTasks()};$("#tk-prog").onchange=e=>{tkProg=e.target.value;renderTasks()};

/* ================= calendar ================= */
section("calendar",`<div class="vh"><div><h2>Division calendar</h2><p class="lede">Every date in the portal on one calendar: report deadlines, consultations and comment deadlines, hearings, rule targets, task due dates and events you add. Click a day to add an event.</p></div><div class="btns"><button class="btn w" id="cal-ics">Download month for Outlook (.ics)</button><button class="btn pri w" id="cal-add">+ Add event</button></div></div>
 <div class="toolbar"><button class="btn sm" id="cal-prev">‹</button><b id="cal-title" style="min-width:150px;text-align:center"></b><button class="btn sm" id="cal-next">›</button><button class="btn sm" id="cal-today">Today</button></div>
 <table class="cal"><thead><tr>${["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=>`<th>${d}</th>`).join("")}</tr></thead><tbody id="cal-body"></tbody></table>
 <div class="card" style="margin-top:12px"><h4 id="cal-lh">This month</h4><div class="attn" id="cal-list"></div></div>`);
let calM=today().slice(0,7);
function allDated(){const E=[];const add=(d,t,k,h,o)=>{if(d&&/^\d{4}-\d\d-\d\d/.test(d))E.push({d:String(d).slice(0,10),t,k,h,o})};
  S.rules.filter(r=>r.kind==="pending").forEach(r=>add(r.target,"Target: "+r.title,"due","#pending"));
  S.cons.forEach(c=>{add(c.deadline,"Comments due: "+c.title,"due","#consultations");const ks=(c.kit&&c.kit.sessions)||[];if(ks.length)ks.forEach(s=>add(s.date,(s.label||"Public consultation")+": "+c.title+(s.time?" · "+s.time:""),"pub","#pubcon"));else add(c.sessionDate,"Consultation: "+c.title,"pub","#consultations");if(c.kit)add(c.kit.additional_comments_deadline,"Additional comments due: "+c.title,"due","#pubcon")});
  S.rcs.forEach(r=>{add(r.nextDate,(r.nextEvent||"Next step")+": "+r.case+" "+(r.charge||""),"due","#cases");(r.events||[]).forEach(e=>add(e.date,e.kind+": ERC Case No. "+(r.case||"")+" "+(r.charge||"")+(e.title?" — "+e.title:""),e.kind==="Hearing"?"pub":"ev","#cases"))});
  (S.meetings||[]).forEach(m=>add(m.date,"Meeting: "+m.title,"ev","#meetings"));
  (S.pubcons||[]).filter(p=>!p.archived).forEach(p=>{const n=p.short||p.title||"PubCon";add(p.commentDeadline,"Comments due: "+n,"due","#pubcon");add(p.addlDeadline,"Additional comments due: "+n,"due","#pubcon");(p.sessions||[]).forEach(s=>add(s.date,(s.label||"Public consultation")+": "+n+(s.time?" · "+s.time:""),"pub","#pubcon"))});
  S.reports.forEach(r=>add(r.nextDue,"Report due: "+r.name,"due","#rr/"+r.id));
  S.tasks.filter(t=>t.status!=="Done").forEach(t=>add(t.due,"Task: "+t.title+(t.assignee?" ("+t.assignee+")":""),"task","#tasks"));
  S.events.forEach(e=>add(e.date,e.title+(e.time?" · "+e.time:""),"ev","",e));return E.sort((a,b)=>a.d.localeCompare(b.d))}
function eventForm(e,date){openForm({title:e?"Edit event":"New event",values:e?{...e}:{date:date||today()},fields:[{key:"title",label:"Event",req:true},{key:"date",label:"Date",type:"date",req:true,half:true},{key:"time",label:"Time",placeholder:"1:30 PM",half:true},{key:"place",label:"Place or link"},{key:"notes",label:"Notes",type:"textarea",rows:3}],
  onSubmit:async v=>{const{id,...rest}=e||{};await save("events",e?e.id:null,{...rest,...v});toast("Saved")},onDelete:e?async()=>{await del("events",e.id);toast("Deleted")}:null})}
function renderCal(){const body=$("#cal-body");if(!body)return;const [y,m]=calM.split("-").map(Number);const first=new Date(y,m-1,1);$("#cal-title").textContent=first.toLocaleDateString(undefined,{month:"long",year:"numeric"});
  const E=allDated();const by={};E.forEach(e=>(by[e.d]=by[e.d]||[]).push(e));const start=new Date(first);start.setDate(1-first.getDay());const t0=today();let html="";const p=n=>String(n).padStart(2,"0");
  for(let w=0;w<6;w++){let row="";for(let d=0;d<7;d++){const x=new Date(start);x.setDate(start.getDate()+w*7+d);const k=x.getFullYear()+"-"+p(x.getMonth()+1)+"-"+p(x.getDate());const ev=by[k]||[];row+=`<td data-d="${k}" class="${x.getMonth()!==m-1?"out":""} ${k===t0?"today":""}"><b>${x.getDate()}</b>${ev.slice(0,3).map(e=>`<span class="ev k-${e.k}" title="${esc(e.t)}">${esc(e.t)}</span>`).join("")}${ev.length>3?`<span class="small">+${ev.length-3} more</span>`:""}</td>`}
   if(w<5||new Date(start.getFullYear(),start.getMonth(),start.getDate()+35).getMonth()===m-1)html+=`<tr>${row}</tr>`}
  body.innerHTML=html;$$("#cal-body td").forEach(td=>td.onclick=()=>canWrite&&eventForm(null,td.dataset.d));
  const L=E.filter(e=>e.d.startsWith(calM));$("#cal-lh").textContent=`${first.toLocaleDateString(undefined,{month:"long"})}: ${L.length} item${L.length===1?"":"s"}`;
  $("#cal-list").innerHTML=L.length?L.map((e,i)=>`<a href="${esc(e.h||"#calendar")}" data-ei="${i}"><span><span class="ev k-${e.k}" style="display:inline-block;margin-right:6px">${{task:"Task",pub:"PubCon / hearing",due:"Deadline",ev:"Event"}[e.k]}</span>${esc(e.t)}${e.o&&e.o.place?` <span class="small">· ${esc(e.o.place)}</span>`:""}</span><span class="small" style="white-space:nowrap">${esc(fmtDate(e.d))}</span></a>`).join(""):`<div class="small">Nothing dated this month.</div>`;
  $$("#cal-list a").forEach(a=>{const e=L[+a.dataset.ei];if(e.o)a.onclick=x=>{x.preventDefault();canWrite&&eventForm(e.o)}});renderCal.L=L}
const shift=n=>{const [y,m]=calM.split("-").map(Number);const d=new Date(y,m-1+n,1);calM=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");renderCal()};
$("#cal-prev").onclick=()=>shift(-1);$("#cal-next").onclick=()=>shift(1);$("#cal-today").onclick=()=>{calM=today().slice(0,7);renderCal()};$("#cal-add").onclick=()=>eventForm(null);
$("#cal-ics").onclick=async()=>{const L=renderCal.L||[];if(!L.length){toast("Nothing to export this month.");return}const x=s=>String(s).replace(/([,;\\])/g,"\\$1").replace(/\n/g,"\\n");const nd=d=>{const z=new Date(d+"T00:00:00");z.setDate(z.getDate()+1);return z.getFullYear()+String(z.getMonth()+1).padStart(2,"0")+String(z.getDate()).padStart(2,"0")};
  const ics=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//ERC RED//Portal//EN",...L.flatMap((e,i)=>["BEGIN:VEVENT","UID:red-"+calM+"-"+i+"@erc-mos","DTSTAMP:"+new Date().toISOString().replace(/[-:]/g,"").slice(0,15)+"Z","DTSTART;VALUE=DATE:"+e.d.replace(/-/g,""),"DTEND;VALUE=DATE:"+nd(e.d),"SUMMARY:"+x(e.t),...(e.o&&e.o.place?["LOCATION:"+x(e.o.place)]:[]),...(e.o&&e.o.notes?["DESCRIPTION:"+x(e.o.notes)]:[]),"END:VEVENT"]),"END:VCALENDAR"].join("\r\n");
  const ns=await claude.use("downloads");ns.save({filename:"RED calendar "+calM+".ics",data:new Blob([ics],{type:"text/calendar"})})};

/* ================= wiring ================= */
const corrNav=$("#nav").querySelector('a[data-v="corr"]');
if(corrNav)corrNav.insertAdjacentHTML("afterend",`<a href="#tasks" data-v="tasks">Team tasks <span class="n" id="n-tasks"></span></a><a href="#calendar" data-v="calendar">Calendar</a>`);
const qa=document.querySelector(".qa");if(qa)qa.insertAdjacentHTML("beforeend",`<a class="btn" href="#tasks">Team tasks</a><a class="btn" href="#calendar">Calendar</a>`);
const tbx=$("#v-toolbox");if(tbx){const h=[...tbx.querySelectorAll("h3")].find(x=>/Public consultations/.test(x.textContent));if(h)h.insertAdjacentHTML("beforebegin",`<h3>Team</h3><div class="grid g3"><a class="tool" href="#tasks"><b>Team tasks</b><span>Who is doing what, with due dates.</span></a><a class="tool" href="#calendar"><b>Division calendar</b><span>All deadlines, consultations, tasks and events; export to Outlook.</span></a><a class="tool" href="#" onclick="redTheme();return false"><b>Theme and display</b><span>Colours, dark mode, text size and font.</span></a></div>`)}
const _ra=renderAll;renderAll=function(){_ra();try{renderTasks();renderCal();const el=$("#ov-attn");if(el&&!el.querySelector("[data-tk]")){const t0=today();const od=S.tasks.filter(t=>t.status!=="Done"&&t.due&&t.due<t0).length;if(od)el.insertAdjacentHTML("afterbegin",`<a href="#tasks" data-tk><span>${od} team task${od===1?"":"s"} overdue</span>${chip("Act","red")}</a>`)}}catch(e){console.error(e)}};
let tries=0;const iv=setInterval(()=>{if(typeof db!=="undefined"&&db){clearInterval(iv);[["tasks","tasks"],["events","events"]].forEach(([c,k])=>{try{db.collection(c).onSnapshot(s=>{S[k]=s.docs.map(d=>({id:d.id,...d.data()}));renderAll()},e=>console.error(c,e))}catch(e){console.error(e)}})}else if(++tries>120)clearInterval(iv)},500);
route();renderTasks();renderCal();
})();
