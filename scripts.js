(() => {
const menu=document.querySelector("#menu-icon"),nav=document.querySelector("#side-nav");
function setMenu(open){menu.setAttribute("aria-expanded",String(open));menu.setAttribute("aria-label",open?"Close navigation":"Open navigation");nav.classList.toggle("open",open);nav.inert=!open;}
menu.addEventListener("click",()=>setMenu(menu.getAttribute("aria-expanded")!=="true"));
nav.addEventListener("click",e=>{if(e.target.closest("a"))setMenu(false);});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&menu.getAttribute("aria-expanded")==="true"){setMenu(false);menu.focus();}});
document.addEventListener("pointerdown",e=>{if(!nav.contains(e.target)&&!menu.contains(e.target))setMenu(false);});
const crawl=document.querySelector("#crawl"), reduced=matchMedia("(prefers-reduced-motion: reduce)");
let ticking=false;
function renderCrawl(){ticking=false;if(reduced.matches||innerWidth<=750)return;const rect=crawl.getBoundingClientRect();if(rect.bottom<0||rect.top>innerHeight)return;const progress=Math.max(0,Math.min(1,-rect.top/Math.max(1,crawl.offsetHeight-innerHeight)));crawl.style.setProperty("--slide",(30-progress*95)+"px");crawl.style.setProperty("--tilt",(8+progress*12)+"deg");}
function scheduleCrawl(){if(!ticking){ticking=true;requestAnimationFrame(renderCrawl);}}
window.addEventListener("scroll",scheduleCrawl,{passive:true});window.addEventListener("resize",scheduleCrawl,{passive:true});scheduleCrawl();
const loadScript=src=>new Promise((resolve,reject)=>{const s=document.createElement("script");s.src=src;s.async=true;s.onload=resolve;s.onerror=reject;document.head.append(s);});
/* Third-party graphics are non-blocking; navigation and content work even if unavailable. */
const hero=document.querySelector("#home");
let solarStarted=false;
const heroObserver=new IntersectionObserver(([entry])=>{
 if(!entry.isIntersecting||solarStarted||reduced.matches||innerWidth<=750)return;
 solarStarted=true;heroObserver.disconnect();
 const start=()=>loadScript("https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js").then(()=>loadScript("https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js")).then(()=>loadScript(window.PORTFOLIO_APP_URL||"app.js")).catch(()=>{});
 if("requestIdleCallback" in window)requestIdleCallback(start,{timeout:700});else setTimeout(start,120);
},{threshold:.05});heroObserver.observe(hero);
const pcbButton=document.querySelector("#pcb-load");
pcbButton.addEventListener("click",()=>{
 pcbButton.disabled=true;pcbButton.textContent="Loading interactive model…";
 const viewer=document.createElement("div");viewer.className="altium-ecad-viewer";viewer.dataset.projectToken="%2FYuUqazWA0i1J39%2FEKNa%2FnYSAQ%3D%3D";viewer.dataset.enabledViews="PCB,3D,STACKUP,BOM";viewer.dataset.activeView="3D";viewer.dataset.theme="dark";
 pcbButton.replaceWith(viewer);
 loadScript("https://viewer.altium.com/client/static/js/embed.js?ver=639314505685619168").catch(()=>{const a=document.createElement("a");a.href="project6.html";a.className="pcb-load";a.textContent="Open project and PCB viewer ↗";viewer.replaceWith(a);});
});
const form=document.querySelector("#contact-form");
form.addEventListener("submit",e=>{e.preventDefault();const {name,email,message}=Object.fromEntries(new FormData(form));const subject=encodeURIComponent("Portfolio inquiry from "+name);const body=encodeURIComponent(message+"\n\nFrom: "+name+" ("+email+")");document.querySelector("#form-status").textContent="Opening your email client with a draft. Nothing has been sent.";window.location.href="mailto:scarpa@oxy.edu?subject="+subject+"&body="+body;});
})();