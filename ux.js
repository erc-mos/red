/* RED portal: ease of use. Collapsible menu groups · long tables open at 30 rows · back to top · "/" jumps to search. Display only: never writes data. */
(function(){
"use strict";
const st=document.createElement("style");st.textContent=`
@media (min-width:901px){
 nav.side .grp.gx{cursor:pointer;display:flex;justify-content:space-between;align-items:center;margin:8px 4px 2px;padding:5px 8px;border-radius:6px;user-select:none}
 nav.side .grp.gx:hover{background:var(--grey)}nav.side .grp.gx:focus-visible{outline:2px solid var(--green2)}
 nav.side .grp.gx:after{content:"";width:6px;height:6px;border-right:1.6px solid currentColor;border-bottom:1.6px solid currentColor;transform:rotate(45deg);margin-right:3px;flex:none}
 nav.side .grp.gx.shut:after{transform:rotate(-45deg)}
 nav.side a.gshut{display:none}
 nav.side a{padding:6px 12px;margin-bottom:1px}
}
@media screen{.tbl.lt-on:not(.lt-all)>table>tbody>tr:nth-child(n+31):not(.lt-keep){display:none}}
.lt-bar{display:flex;gap:10px;align-items:center;margin:8px 0 2px;font-size:13px;color:var(--muted)}
@media print{.lt-bar,#ux-top{display:none!important}}
#ux-top{position:fixed;right:22px;bottom:22px;z-index:40;width:42px;height:42px;border-radius:50%;border:1px solid var(--line);background:var(--panel,#fff);color:var(--green);font-size:18px;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.14);display:none}
#ux-top.on{display:block}`;document.head.appendChild(st);

/* 1. menu groups */
const nav=document.getElementById("nav");const KEY="red.nav.shut";let shut;
try{shut=JSON.parse(localStorage.getItem(KEY)||"null")}catch(e){}
if(!Array.isArray(shut))shut=["Team"];
function groups(){const G=[];let g=null;[...nav.children].forEach(e=>{if(e.classList.contains("grp")){g={h:e,name:e.textContent.trim(),links:[]};G.push(g)}else if(g&&e.tagName==="A")g.links.push(e)});return G}
function paint(){groups().forEach(g=>{const has=g.links.some(a=>a.classList.contains("on"));const c=shut.includes(g.name);
  g.h.classList.add("gx");g.h.classList.toggle("shut",c);g.h.setAttribute("role","button");g.h.tabIndex=0;g.h.setAttribute("aria-expanded",String(!c));
  g.links.forEach(a=>a.classList.toggle("gshut",c&&!(has&&a.classList.contains("on"))))})}
function flip(h){const n=h.textContent.trim();shut=shut.includes(n)?shut.filter(x=>x!==n):shut.concat(n);try{localStorage.setItem(KEY,JSON.stringify(shut))}catch(e){}paint()}
nav.addEventListener("click",e=>{const h=e.target.closest(".grp.gx");if(h)flip(h)});
nav.addEventListener("keydown",e=>{const h=e.target.closest(".grp.gx");if(h&&(e.key==="Enter"||e.key===" ")){e.preventDefault();flip(h)}});

/* 2. long tables. Tables that already scroll in their own box are left alone. */
const MIN=45;
function tables(){document.querySelectorAll("main .tbl").forEach(w=>{if(!w.offsetParent)return;const t=w.querySelector(":scope>table");const b=t&&t.tBodies[0];if(!b||t.tBodies.length>1)return;
  let bar=w.nextElementSibling&&w.nextElementSibling.classList.contains("lt-bar")?w.nextElementSibling:null;const n=b.rows.length;
  const boxed=getComputedStyle(w).maxHeight!=="none"||(w.scrollHeight>w.clientHeight+60);
  if(n<MIN||(boxed&&!bar)||b.querySelector("td[rowspan]")){if(bar){bar.remove();w.classList.remove("lt-on")}return}
  w.classList.add("lt-on");const last=b.rows[n-1];if(last&&/^\s*(grand )?total/i.test(last.textContent))last.classList.add("lt-keep");
  if(!bar){bar=document.createElement("div");bar.className="lt-bar";bar.innerHTML='<span></span><button class="btn sm" type="button"></button>';w.after(bar);
    bar.querySelector("button").onclick=()=>{const open=w.classList.toggle("lt-all");tables();if(!open)w.scrollIntoView({block:"start"})}}
  const all=w.classList.contains("lt-all");const s=all?`All ${n.toLocaleString()} rows`:`First 30 of ${n.toLocaleString()} rows`,l=all?"Show fewer":`Show all ${n.toLocaleString()}`;
  const sp=bar.firstChild,bt=bar.lastChild;if(sp.textContent!==s)sp.textContent=s;if(bt.textContent!==l)bt.textContent=l})}

/* 3. back to top */
const top=document.createElement("button");top.id="ux-top";top.type="button";top.textContent="↑";top.title="Back to top";top.setAttribute("aria-label","Back to top");top.onclick=()=>window.scrollTo({top:0,behavior:"smooth"});document.body.appendChild(top);
addEventListener("scroll",()=>top.classList.toggle("on",scrollY>innerHeight*1.2),{passive:true});

/* 4. "/" jumps to the search box */
addEventListener("keydown",e=>{if(e.key!=="/"||e.ctrlKey||e.metaKey||e.altKey)return;const a=document.activeElement;if(a&&(/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)||a.isContentEditable))return;const q=document.getElementById("q");if(q){e.preventDefault();q.focus();q.select()}});

let tm;const soon=()=>{clearTimeout(tm);tm=setTimeout(()=>{try{tables()}catch(e){console.error(e)}},180)};
new MutationObserver(soon).observe(document.querySelector("main"),{childList:true,subtree:true});
let cur="";new MutationObserver(()=>{const a=nav.querySelector("a.on");const h=a?a.getAttribute("href"):"";if(h!==cur){cur=h;paint()}}).observe(nav,{attributes:true,attributeFilter:["class"],subtree:true});
addEventListener("hashchange",()=>{soon();paint()});
paint();soon();
})();
