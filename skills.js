/* Lazy, visible-only version of the existing floating skill bubbles. */
(() => {
const labels=["JavaScript","Python","HTML","CSS","PCB Design","C++","Java","MATLAB","Arduino","Git","SolidWorks","Computer Simulations","GD&T","Machining","3D Printing","Electronics","Data Analysis","Physics","R","Machine Learning","Fluid Dynamics","Thermodynamics","Control Systems","Signal Processing","Embedded Systems","Mathematica","CFD","Robotics","Linux","Microprocessors"];
const host=document.querySelector("#skills-container"),canvas=document.querySelector("#skills-canvas"),list=document.querySelector("#skills-list");
labels.forEach(label=>{const li=document.createElement("li");li.textContent=label;list.append(li);});
const reduced=matchMedia("(prefers-reduced-motion: reduce)");let visible=false,initialized=false,loading=false,engine,render,runner,balls=[],walls=[],running=false,w=0,h=0;
const canSimulate=()=>!reduced.matches&&innerWidth>750;
function setRunning(){
 const should=visible&&!document.hidden&&canSimulate()&&initialized;
 if(!initialized)return;
 if(should&&!running){window.Matter.Runner.run(runner,engine);window.Matter.Render.run(render);running=true;}
 else if(!should&&running){window.Matter.Runner.stop(runner);window.Matter.Render.stop(render);running=false;}
 canvas.hidden=!canSimulate();host.classList.toggle("simulating",canSimulate());
}
function rebuildWalls(){const {Bodies,Composite}=Matter;Composite.remove(engine.world,walls);const t=100;walls=[Bodies.rectangle(w/2,-t/2,w,t,{isStatic:true}),Bodies.rectangle(w/2,h+t/2,w,t,{isStatic:true}),Bodies.rectangle(-t/2,h/2,t,h,{isStatic:true}),Bodies.rectangle(w+t/2,h/2,t,h,{isStatic:true})];Composite.add(engine.world,walls);}
function resize(){
 if(!initialized||!canSimulate())return;
 const nw=host.clientWidth,nh=canvas.clientHeight;if(!nw||!nh||nw===w&&nh===h)return;
 const {Body}=Matter;const oldW=w||nw,oldH=h||nh;w=nw;h=nh;
 render.options.width=w;render.options.height=h;canvas.width=w;canvas.height=h;rebuildWalls();
 balls.forEach(b=>Body.setPosition(b,{x:Math.max(b.circleRadius,Math.min(w-b.circleRadius,b.position.x*w/oldW)),y:Math.max(b.circleRadius,Math.min(h-b.circleRadius,b.position.y*h/oldH))}));
}
function init(){
 if(initialized||!window.Matter||!canSimulate())return;
 const {Engine,Render,Runner,Bodies,Composite,Events,Body}=Matter;
 canvas.hidden=false;host.classList.add("simulating");w=host.clientWidth;h=canvas.clientHeight;
 if(!w||!h){canvas.hidden=true;host.classList.remove("simulating");return;}
 engine=Engine.create({gravity:{x:0,y:0}});engine.world.gravity.x=0;engine.world.gravity.y=0;
 render=Render.create({canvas,engine,options:{width:w,height:h,wireframes:false,background:"transparent",pixelRatio:1}});
 runner=Runner.create({delta:1000/30});const radius=Math.max(25,Math.min(49,Math.sqrt(w*h/labels.length/Math.PI)*.68));
 const palette=["#86c7de","#eab477","#c2adea","#8dcfa8","#df93a7","#d7cd84"];
 balls=labels.map((label,i)=>{
 const cols=Math.max(1,Math.floor(w/(radius*2.2)));const x=radius+((i%cols)+.15)*radius*2.1,y=radius+Math.floor(i/cols)*radius*2.1;
 const b=Bodies.circle(Math.min(w-radius,x),Math.min(h-radius,y),radius,{restitution:.78,frictionAir:.04,label,render:{fillStyle:palette[i%palette.length],strokeStyle:"#121823",lineWidth:1}});Body.setVelocity(b,{x:(i%3-1)*1.2,y:(i%5-2)*.55});return b;
 });
 Composite.add(engine.world,balls);rebuildWalls();let hover=null;
 Events.on(engine,"beforeUpdate",()=>{for(const b of balls){const dx=w/2-b.position.x,dy=h/2-b.position.y,d=Math.max(1,Math.hypot(dx,dy));Body.applyForce(b,b.position,{x:dx/d*.002,y:dy/d*.002});}});
 Events.on(render,"afterRender",()=>{const ctx=render.context;ctx.save();ctx.textAlign="center";ctx.textBaseline="middle";
 for(const b of balls){const words=b.label.split(" "),size=Math.min(14,Math.max(9,b.circleRadius*.35));ctx.font="600 "+size+"px system-ui";ctx.fillStyle="#101822";const lineHeight=size*1.15;words.forEach((word,i)=>ctx.fillText(word,b.position.x,b.position.y+(i-(words.length-1)/2)*lineHeight,b.circleRadius*1.8));
 if(hover===b){ctx.strokeStyle="#fff";ctx.lineWidth=2;ctx.beginPath();ctx.arc(b.position.x,b.position.y,b.circleRadius-1,0,Math.PI*2);ctx.stroke();}}
 ctx.restore();});
 canvas.addEventListener("pointermove",e=>{const rect=canvas.getBoundingClientRect();hover=balls.find(b=>Math.hypot(b.position.x-(e.clientX-rect.left)*w/rect.width,b.position.y-(e.clientY-rect.top)*h/rect.height)<b.circleRadius)||null;});
 canvas.addEventListener("pointerleave",()=>hover=null);
 initialized=true;setRunning();
}
function maybeLoad(){
 if(initialized){setRunning();resize();return;}
 if(!visible||!canSimulate()||document.hidden||loading)return;
 loading=true;const s=document.createElement("script");s.src="https://cdnjs.cloudflare.com/ajax/libs/matter-js/0.19.0/matter.min.js";s.async=true;s.onload=()=>{loading=false;init();};s.onerror=()=>{};document.head.append(s);
}
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)maybeLoad();else setRunning();},{threshold:.05}).observe(host);
window.addEventListener("resize",()=>{maybeLoad();setRunning();resize();},{passive:true});document.addEventListener("visibilitychange",()=>{maybeLoad();setRunning();});reduced.addEventListener?.("change",()=>{maybeLoad();setRunning();resize();});
})();