import * as THREE from 'three';
import { OrbitControls } from './libs/three/three.js-master/three.js-master/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from './libs/three/three.js-master/three.js-master/examples/jsm/loaders/GLTFLoader.js';

const stage=document.querySelector('#pcb-stage');
const status=document.querySelector('#pcb-status');
const buttons=[...document.querySelectorAll('[data-pcb-action]')];
const motion=matchMedia('(prefers-reduced-motion: reduce)');
let renderer,scene,camera,controls,model,resizeObserver,frame=0,visible=false,spinning=false,started=false,failed=false;
const directions={electronics:[1.05,-1.65,2.2],connector:[1.25,1.65,2.1],edge:[2.8,.12,1.5]};
const setStatus=t=>{status.textContent=t;};
const enable=enabled=>buttons.forEach(b=>b.disabled=!enabled);
function fail(error){
 failed=true;console.warn('PCB viewer unavailable:',error);
 cancelAnimationFrame(frame);frame=0;
 controls?.dispose();renderer?.dispose();renderer?.domElement.remove();
 resizeObserver?.disconnect();stage.removeAttribute('data-ready');stage.dataset.state='fallback';
 enable(false);setStatus('Interactive graphics unavailable. Showing the CAD render; the original STEP can be downloaded below.');
}
function render(){
 frame=0;if(!renderer||!model||!visible||failed||document.hidden)return;
 if(spinning)controls.update();
 renderer.render(scene,camera);
 if(spinning)invalidate();
}
function invalidate(){if(!frame&&visible&&!document.hidden&&!failed)frame=requestAnimationFrame(render);}
function resize(){
 if(!renderer)return;
 const w=Math.round(stage.clientWidth),h=Math.round(stage.clientHeight);if(w<1||h<1)return;
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65));
 renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();invalidate();
}
function updateSpin(on){
 spinning=!!on;
 controls.autoRotate=spinning;controls.autoRotateSpeed=.45;
 const b=buttons.find(b=>b.dataset.pcbAction==='rotate');
 b.setAttribute('aria-pressed',String(spinning));b.textContent=spinning?'Pause rotation':'Auto rotate';
 invalidate();
}
function setView(name){
 const direction=directions[name];if(!direction||!controls)return;
 updateSpin(false);
 camera.position.set(...direction).normalize().multiplyScalar(4.6);
 controls.target.set(0,0,0);camera.lookAt(controls.target);controls.update();
 stage.dataset.view=name;invalidate();
}
function zoom(factor){
 const d=camera.position.clone().sub(controls.target),length=THREE.MathUtils.clamp(d.length()*factor,controls.minDistance,controls.maxDistance);
 camera.position.copy(controls.target).add(d.setLength(length));controls.update();invalidate();
}
function orbit(deltaTheta,deltaPhi){
 updateSpin(false);
 const d=camera.position.clone().sub(controls.target);
 const sph=new THREE.Spherical().setFromVector3(d);
 sph.theta+=deltaTheta;sph.phi=THREE.MathUtils.clamp(sph.phi+deltaPhi,.02,Math.PI-.02);
 camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(sph));controls.update();stage.dataset.view='custom';invalidate();
}
async function init(){
 if(started||failed)return;started=true;stage.dataset.state='loading';
 try{
  renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.14;
  renderer.setClearColor(0x222830,0);
  renderer.domElement.setAttribute('tabindex','0');renderer.domElement.setAttribute('role','img');
  renderer.domElement.setAttribute('aria-label','Interactive original strain gauge PCB. Drag to orbit; arrows rotate; plus and minus zoom; Home resets.');
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();fail('WebGL context lost')},{once:true});
  scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(39,1,.015,80);
  scene.add(new THREE.HemisphereLight(0xf9f6ed,0x6b7e99,2.2));
  const key=new THREE.DirectionalLight(0xfff3dd,3.0);key.position.set(3,5,4);scene.add(key);
  const underside=new THREE.DirectionalLight(0xe4efff,2.4);underside.position.set(-2,-5,3);scene.add(underside);
  const fill=new THREE.DirectionalLight(0xd2e2ff,1.5);fill.position.set(-4,1,-3);scene.add(fill);
  stage.append(renderer.domElement);
  controls=new OrbitControls(camera,renderer.domElement);
  controls.enableDamping=false;controls.enablePan=true;controls.minDistance=1.7;controls.maxDistance=10;controls.zoomSpeed=.9;controls.rotateSpeed=.65;
  controls.addEventListener('change',invalidate);controls.addEventListener('start',()=>{if(spinning)updateSpin(false);stage.dataset.view='custom';});
  const gltf=await new GLTFLoader().loadAsync('project-assets/strain-gauge.glb?v=1');
  model=gltf.scene;const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3());const center=bounds.getCenter(new THREE.Vector3());
  if(!Number.isFinite(size.length())||size.length()<.01)throw Error('CAD mesh empty');
  const group=new THREE.Group();model.position.sub(center);group.add(model);
  group.scale.setScalar(2.3/Math.max(size.x,size.y,size.z));scene.add(group);
  let triangles=0;model.traverse(o=>{if(o.isMesh)triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;});
  if(triangles!==8514)throw Error('Unexpected CAD triangle count');
  stage.dataset.triangles=String(triangles);stage.dataset.state='ready';stage.dataset.ready='true';
  enable(true);setStatus('Original CAD model loaded · drag to rotate');
  setView('electronics');resize();resizeObserver=new ResizeObserver(resize);resizeObserver.observe(stage);
  renderer.domElement.addEventListener('keydown',e=>{
    const k=e.key;if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','Home'].includes(k))return;
    e.preventDefault();if(k==='ArrowLeft')orbit(-.12,0);else if(k==='ArrowRight')orbit(.12,0);else if(k==='ArrowUp')orbit(0,-.12);else if(k==='ArrowDown')orbit(0,.12);else if(k==='Home')setView('electronics');else zoom(k==='-'?1.2:.84);
  });
  if(!motion.matches)updateSpin(true);
  invalidate();
 }catch(e){fail(e);}
}
enable(false);
buttons.forEach(b=>b.addEventListener('click',()=>{
 if(!controls||failed)return;const a=b.dataset.pcbAction;
 if(a==='rotate')updateSpin(!spinning);else if(a==='plus')zoom(.84);else if(a==='minus')zoom(1.2);else if(a==='reset')setView('electronics');else setView(a);
}));
const io=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible){init();invalidate();}else if(frame){cancelAnimationFrame(frame);frame=0;}},{threshold:0});
io.observe(stage);document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0;}else invalidate();});
motion.addEventListener?.('change',e=>{if(e.matches&&controls)updateSpin(false);});
