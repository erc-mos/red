/* RED portal skin: marks the page as embedded, follows the portal's theme (colours, dark mode), adds a back bar when opened alone. */
(function(){
var embed=false;try{embed=window.top!==window&&window.parent.location.host===location.host}catch(e){}
var root=document.documentElement;if(embed)root.classList.add("red-embed");
var KEYS=["--bg","--panel","--ink","--muted","--line","--green","--green2","--leaf","--sun","--r"];
function sync(){var src;try{src=embed?window.parent.document.documentElement:null}catch(e){}
 if(!src){try{var p=JSON.parse(localStorage.getItem("red-theme")||"{}");if(p.accent&&p.theme==="custom")root.style.setProperty("--green",p.accent)}catch(e){}return}
 var cs=getComputedStyle(src);KEYS.forEach(function(k){var v=cs.getPropertyValue(k).trim();if(v)root.style.setProperty(k,v)});
 var dark=src.hasAttribute("data-dark");if(document.getElementById("dark-mode-toggle")){root.classList.toggle("dark",dark)}else{root.classList.toggle("red-dark",dark)}}


/* inside the portal: grow the frame to the page's full height (no inner scrollbar), and keep pop-ups in the visible part of the screen */
if(embed){var fe=window.frameElement,P=window.parent;
 var fit=function(){var h=document.body?document.body.scrollHeight:0;if(h&&Math.abs(fe.offsetHeight-h)>2)fe.style.height=h+"px"};
 var vp=function(){var r=fe.getBoundingClientRect();root.style.setProperty("--red-vt",Math.max(0,-r.top)+"px");root.style.setProperty("--red-vh",P.innerHeight+"px")};
 P.addEventListener("scroll",vp,{passive:true});P.addEventListener("resize",vp);
 document.addEventListener("DOMContentLoaded",function(){vp();fit();try{new ResizeObserver(fit).observe(document.body)}catch(e){setInterval(fit,1000)}});
 window.addEventListener("load",function(){vp();fit();setTimeout(fit,800)})}
/* Leaflet: re-fit maps once the layout settles (the frame and Tailwind resize the map box after it is created) */
if(window.L&&L.map&&!L.__red){L.__red=1;var _m=L.map,PH=[[4.6,116.9],[21.1,126.9]];L.map=function(){var m=_m.apply(this,arguments);(window.__redMaps=window.__redMaps||[]).push(m);
 var t=null,user=false;m.on("zoomstart movestart",function(e){if(m.__fitting)return;if(e&&e.originalEvent)user=true});m.getContainer().addEventListener("pointerdown",function(){user=true});
 var fit=function(){m.invalidateSize();if(user)return;m.__fitting=true;m.fitBounds(PH,{padding:[10,10]});setTimeout(function(){m.__fitting=false},300)};
 try{new ResizeObserver(function(){clearTimeout(t);t=setTimeout(fit,150)}).observe(m.getContainer())}catch(e){}return m};
 window.addEventListener("load",function(){setTimeout(function(){(window.__redMaps||[]).forEach(function(m){m.invalidateSize();m.fitBounds(PH,{padding:[10,10]})})},400)})}
sync();if(embed){try{new MutationObserver(sync).observe(window.parent.document.documentElement,{attributes:true,attributeFilter:["style","data-dark"]})}catch(e){}}
document.addEventListener("DOMContentLoaded",function(){
 if(!embed){var b=document.createElement("div");b.id="red-bar";b.innerHTML='<a href="../#'+(document.body.getAttribute("data-red-back")||"overview")+'">&larr; RED portal</a><span class="t">'+document.title+'</span>';document.body.insertBefore(b,document.body.firstChild)}
 sync()});
})();
