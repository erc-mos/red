/* RED portal skin: marks the page as embedded, follows the portal's theme (colours, dark mode), adds a back bar when opened alone. */
(function(){
var embed=false;try{embed=window.top!==window&&window.parent.location.host===location.host}catch(e){}
var root=document.documentElement;if(embed)root.classList.add("red-embed");
var KEYS=["--bg","--panel","--ink","--muted","--line","--green","--green2","--leaf","--sun","--r"];
function sync(){var src;try{src=embed?window.parent.document.documentElement:null}catch(e){}
 if(!src){try{var p=JSON.parse(localStorage.getItem("red-theme")||"{}");if(p.accent&&p.theme==="custom")root.style.setProperty("--green",p.accent)}catch(e){}return}
 var cs=getComputedStyle(src);KEYS.forEach(function(k){var v=cs.getPropertyValue(k).trim();if(v)root.style.setProperty(k,v)});
 var dark=src.hasAttribute("data-dark");if(document.getElementById("dark-mode-toggle")){root.classList.toggle("dark",dark)}else{root.classList.toggle("red-dark",dark)}}
sync();if(embed){try{new MutationObserver(sync).observe(window.parent.document.documentElement,{attributes:true,attributeFilter:["style","data-dark"]})}catch(e){}}
document.addEventListener("DOMContentLoaded",function(){
 if(!embed){var b=document.createElement("div");b.id="red-bar";b.innerHTML='<a href="../#'+(document.body.getAttribute("data-red-back")||"overview")+'">&larr; RED portal</a><span class="t">'+document.title+'</span>';document.body.insertBefore(b,document.body.firstChild)}
 sync()});
})();
