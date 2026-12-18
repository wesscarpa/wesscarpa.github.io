/* Same existing planet models and orbital data; bounded rendering, native scrolling. */
(() => {
const host=document.querySelector("#solar-system");
if(!host||!window.THREE||!THREE.GLTFLoader)return;
let renderer;
try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"});}catch{return;}
const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(55,1,.1,1200);
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
renderer.setClearColor(0,0);
host.append(renderer.domElement);
const loader=new THREE.GLTFLoader();
const ambient=new THREE.AmbientLight(0xffffff,.65);scene.add(ambient);
const sunLight=new THREE.PointLight(0xffffff,4,500);scene.add(sunLight);
const moonLight=new THREE.DirectionalLight(0xadbfff,.55);moonLight.position.set(20,40,10);scene.add(moonLight);
const planetData = [
  {
    name: "Sun",
    size: 13,
    distance: 0.01,
    period: 0.01,
    eccentricity: 0.01,
    model_path: "models/sun/scene.gltf",
    angularDivisor: 1 / 27,
    axialtilt: 0,
    inclination: 0,
  },
  {
    name: "Mercury",
    color: 0xb0b0b0,
    size: 1.5,
    distance: 12,
    period: 0.24,
    eccentricity: 0.205,
    model_path: "models/mercury/scene.gltf",
    angularDivisor: 1 / 58.6,
    axialtilt: 0.03,
    inclination: 7.01,
  }, // Mercury
  {
    name: "Venus",
    color: 0xff8c00,
    size: 3.6,
    distance: 18,
    period: 0.615,
    eccentricity: 0.007,
    model_path: "models/venus/scene.gltf",
    angularDivisor: 1 / 243,
    axialtilt: 177.4,
    inclination: 3.39,
  }, // Venus
  {
    name: "Earth",
    color: 0x0000ff,
    size: 4,
    distance: 24,
    period: 1,
    eccentricity: 0.017,
    model_path: "models/earth/scene.gltf",
    angularDivisor: 1,
    axialtilt: 23.44,
    inclination: 0,
  }, // Earth
  {
    name: "Mars",
    color: 0xff0000,
    size: 2.2,
    distance: 30,
    period: 1.88,
    eccentricity: 0.093,
    model_path: "models/mars/scene.gltf",
    angularDivisor: 1 / 1.03,
    axialtilt: 25.19,
    inclination: 1.85,
  }, // Mars
  {
    name: "Jupiter",
    color: 0xffa500,
    size: 11.2,
    distance: 50,
    period: 11.86,
    eccentricity: 0.049,
    model_path: "models/jupiter/scene.gltf",
    angularDivisor: 1 / 0.41,
    axialtilt: 3.13,
    inclination: 1.31,
  }, // Jupiter
  {
    name: "Saturn",
    color: 0xffff00,
    size: 30,
    distance: 70,
    period: 29.46,
    eccentricity: 0.056,
    model_path: "models/saturn/scene.gltf",
    angularDivisor: 1 / 0.45,
    axialtilt: 26.73,
    inclination: 5.51,
  }, // Saturn
  {
    name: "Uranus",
    color: 0x00ffff,
    size: 16,
    distance: 100,
    period: 84.01,
    eccentricity: 0.046,
    model_path: "models/uranus/scene.gltf",
    angularDivisor: 1 / 0.72,
    axialtilt: 97.77,
    inclination: 6.48,
  }, // Uranus
  {
    name: "Neptune",
    color: 0x00008b,
    size: 14,
    distance: 120,
    period: 164.8,
    eccentricity: 0.01,
    model_path: "models/neptune/scene.gltf",
    angularDivisor: 1 / 0.67,
    axialtilt: 28.31,
    inclination: 6.43,
  }, // Neptune
];
let radius=43,goalRadius=43,theta=1.2,goalTheta=1.2,phi=.25,goalPhi=.25;
let onscreen=true,raf=0,last=0,lastTick=0,simTime=0,drag=null,disposed=false;
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const planets=[];
const sharedSphere=new THREE.SphereGeometry(1,24,16);
const orbitResolution=128;
planetData.forEach((data,i)=>{
 const group=new THREE.Group();group.rotation.z=THREE.MathUtils.degToRad(data.inclination||0);scene.add(group);
 const tilt=new THREE.Group();tilt.rotation.x=THREE.MathUtils.degToRad(data.axialtilt);group.add(tilt);
 const mat=i===0?new THREE.MeshBasicMaterial({color:0xffb947}):new THREE.MeshStandardMaterial({color:data.color||0xffffff,roughness:.85});
 const placeholder=new THREE.Mesh(sharedSphere,mat);placeholder.scale.setScalar(data.size);tilt.add(placeholder);
 const a=data.distance,e=data.eccentricity,b=a*Math.sqrt(1-e*e);
 if(i>0){const points=[];for(let j=0;j<orbitResolution;j++){const t=j/orbitResolution*2*Math.PI;points.push(new THREE.Vector3(a*(Math.cos(t)-e),0,b*Math.sin(t)));}group.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:0xaab6d0,transparent:true,opacity:.23})));}
 planets.push({data,group,tilt,placeholder,index:i,phase:i*1.7,loaded:false});
});
function updateSize(){const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();requestFrame();}
if(window.ResizeObserver)new ResizeObserver(updateSize).observe(host);else window.addEventListener("resize",updateSize,{passive:true});
function solveKepler(M,e){let E=M;for(let i=0;i<5;i++)E-=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));return E;}
function renderFrame(now){
 raf=0;if(disposed||!onscreen||document.hidden)return;
 if(now-lastTick<30&&!reduced.matches){requestFrame();return;}lastTick=now;
 const dt=last?Math.min((now-last)/1000,.08):0;last=now;
 const ease=reduced.matches?1:1-Math.exp(-12*(dt||.033));
 radius+=(goalRadius-radius)*ease;theta+=(goalTheta-theta)*ease;phi+=(goalPhi-phi)*ease;
 camera.position.set(radius*Math.sin(theta)*Math.cos(phi),radius*Math.cos(theta),radius*Math.sin(theta)*Math.sin(phi));camera.lookAt(0,0,0);
 if(!reduced.matches)simTime+=dt;
 for(const p of planets){const {data,index,tilt}=p;if(index===0){tilt.position.set(0,0,0);tilt.rotation.y=simTime*.12;continue;}const M=(p.phase+simTime*.14/data.period)%(2*Math.PI),E=solveKepler(M,data.eccentricity),a=data.distance,b=a*Math.sqrt(1-data.eccentricity**2);tilt.position.set(a*(Math.cos(E)-data.eccentricity),0,b*Math.sin(E));tilt.rotation.y=simTime*.25*data.angularDivisor;}
 renderer.render(scene,camera);host.classList.add("ready");
 if(!reduced.matches||Math.abs(radius-goalRadius)>.02||Math.abs(theta-goalTheta)>.001||Math.abs(phi-goalPhi)>.001)requestFrame();
}
function requestFrame(){if(!raf&&!document.hidden&&onscreen&&!disposed)raf=requestAnimationFrame(renderFrame);}
function suspend(){if(raf)cancelAnimationFrame(raf);raf=0;last=0;}
function refresh(){if(onscreen&&!document.hidden){requestFrame();pumpModels();}else suspend();}
const io=new IntersectionObserver(([entry])=>{onscreen=entry.isIntersecting;refresh();},{threshold:.02});io.observe(host);
document.addEventListener("visibilitychange",refresh);
reduced.addEventListener?.("change",refresh);
renderer.domElement.addEventListener("webglcontextlost",e=>{e.preventDefault();disposed=true;suspend();host.classList.remove("ready");renderer.domElement.hidden=true;document.querySelector("#solar-controls").hidden=true;});
const zoom=(step)=>{goalRadius=Math.max(25,Math.min(250,goalRadius+step));requestFrame();pumpModels();};
const canvas=renderer.domElement;
canvas.addEventListener("pointerdown",e=>{if(e.button!==0||e.pointerType==="touch")return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener("pointermove",e=>{if(!drag||drag.id!==e.pointerId)return;goalPhi+=(e.clientX-drag.x)*.006;goalTheta=Math.max(.12,Math.min(Math.PI-.12,goalTheta+(e.clientY-drag.y)*.006));drag.x=e.clientX;drag.y=e.clientY;requestFrame();});
for(const name of ["pointerup","pointercancel","lostpointercapture"])canvas.addEventListener(name,()=>drag=null);
canvas.addEventListener("wheel",e=>{if(!e.shiftKey)return;e.preventDefault();zoom(e.deltaY*.12);},{passive:false});
const controls=document.querySelector("#solar-controls");controls.hidden=false;
controls.addEventListener("click",e=>{const action=e.target.closest("[data-zoom]")?.dataset.zoom;if(action==="in")zoom(-18);if(action==="out")zoom(18);if(action==="reset"){goalRadius=43;goalTheta=1.2;goalPhi=.25;requestFrame();}});
/* Upgrade nearby placeholder meshes to the original GLTF models, at most one
   download at a time. Outer planets load on zoom-out, not on initial visit. */
let loading=false;
function pumpModels(){
 if(loading||disposed||!onscreen||document.hidden||reduced.matches)return;
 const p=planets.find(p=>!p.loaded&&p.data.distance<goalRadius*1.15);
 if(!p)return;p.loaded=true;loading=true;
 const finish=()=>{loading=false;requestFrame();setTimeout(pumpModels,100);};
 loader.load(p.data.model_path,gltf=>{
  if(disposed){finish();return;}
  const model=gltf.scene,box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3()).length();
  if(Number.isFinite(size)&&size>0){const scale=p.data.size*2/size;model.scale.setScalar(scale);p.tilt.remove(p.placeholder);p.placeholder.material.dispose();p.tilt.add(model);}
  finish();
 },undefined,finish);
}
updateSize();requestFrame();pumpModels();
})();