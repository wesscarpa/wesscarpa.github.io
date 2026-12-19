import * as THREE from './libs/three/three.js-master/three.js-master/build/three.module.min.js';
import { TAU, clamp, orbitalPosition, createFrameLoop, observeVisibility, shouldZoomWheel } from './simulation-core.mjs';

const container = document.getElementById('solar-system');
const status = document.getElementById('solar-status');
const hint = document.getElementById('info-text');
const play = document.getElementById('solar-pause');

// Keep the original artistic scaling and orbital layout. Physical periods are
// used relative to Earth; sizes and spacing are intentionally not to scale.
const data = [
  // name, radius, distance, period years, eccentricity, inclination, tilt, sidereal days, initial phase, color
  ['Sun',     7.5,  0,   0,      0,     0,    0,     25.4,  0,    0xffa430],
  ['Mercury', .9,   12,  .241,   .2056, 7.01, .03,   58.6,  1.1,  0xaaa49f],
  ['Venus',   2.08, 18,  .615,   .0068, 3.39, 177.4, 243,   4.25, 0xe8c486],
  ['Earth',   2.3,  24,  1,      .0167, 0,    23.44, .997,  2.4,  0x589eda],
  ['Mars',    1.27, 30,  1.881,  .0934, 1.85, 25.19, 1.026, 5.2,  0xcf7955],
  ['Jupiter', 6.45, 50,  11.86,  .0489, 1.31, 3.13,  .414,  3.8,  0xc7a88b],
  ['Saturn',  6.4,  70,  29.46,  .0565, 5.51, 26.73, .444,  1.9,  0xe7d2a0],
  ['Uranus',  4.6, 100,  84.01,  .0457, 6.48, 97.77, .718,  2.8,  0xa1dfe3],
  ['Neptune', 4.1, 120, 164.8,  .0113, 6.43, 28.32, .671,  5.8,  0x5c83ce],
];

if (container && status && play) {
  const start = () => {
    try { init(); }
    catch (error) {
      console.warn('Solar system unavailable:', error);
      status.hidden = false;
      status.textContent = 'The 3D view is unavailable. Scroll down to explore my portfolio.';
    }
  };
  if (container.clientWidth > 0) start();
  else {
    const observer = new ResizeObserver(() => {
      if (container.clientWidth > 0) { observer.disconnect(); start(); }
    });
    observer.observe(container);
  }
}

function init() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x08090e);
  const renderer = new THREE.WebGLRenderer({ antialias:true, powerPreference:'default' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-label','Solar system: drag or use arrow keys to rotate, scroll or use plus and minus to zoom, and keep zooming out to reach the portfolio.');
  canvas.tabIndex=0;
  container.prepend(canvas);
  const camera = new THREE.PerspectiveCamera(70,1,.1,1000);
  scene.add(new THREE.AmbientLight(0xffffff,.55));
  scene.add(new THREE.PointLight(0xfff4dc,2.3,0,0));
  let loop;

  // Original six skybox images, downsampled and compressed from 4096px originals.
  // This retains the user's artwork and avoids the original 26.6 MB skybox load.
  const faces = ['right','left','top','bottom','front','back'].map(name=>'simulation-assets/'+name+'.webp');
  new THREE.CubeTextureLoader().load(faces,texture=>{
    texture.colorSpace=THREE.SRGBColorSpace;
    scene.background=texture;
    loop?.invalidate();
  },undefined,()=>{ /* The scene remains usable with its dark fallback. */ });

  const sphere=new THREE.SphereGeometry(1,48,32);
  const loader=new THREE.TextureLoader();
  const bodies=data.map(([name,radius,a,period,eccentricity,inclination,tilt,rotation,phase,color],index)=>{
    const group=new THREE.Group();
    group.rotation.z=THREE.MathUtils.degToRad(inclination);
    scene.add(group);
    const position=new THREE.Group();group.add(position);
    const axis=new THREE.Group();axis.rotation.z=THREE.MathUtils.degToRad(tilt);position.add(axis);
    const material=index===0?new THREE.MeshBasicMaterial({color}):new THREE.MeshLambertMaterial({color});
    const mesh=new THREE.Mesh(sphere,material);mesh.scale.setScalar(radius);axis.add(mesh);
    loader.load('simulation-assets/'+name.toLowerCase()+'.webp',texture=>{
      texture.colorSpace=THREE.SRGBColorSpace;
      texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
      material.map=texture;material.color.set(0xffffff);material.needsUpdate=true;loop?.invalidate();
    },undefined,()=>{});
    if(a){
      const vertices=[];
      for(let i=0;i<256;i++){
        const e=i/256*TAU;vertices.push(a*(Math.cos(e)-eccentricity),0,a*Math.sqrt(1-eccentricity**2)*Math.sin(e));
      }
      const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
      group.add(new THREE.LineLoop(geometry,new THREE.LineBasicMaterial({color:0xd3d3d3,transparent:true,opacity:.49})));
    }
    if(name==='Saturn'){
      [[1.22,1.5,0xc1ac87,.5],[1.52,1.85,0xd8c7a5,.82],[1.9,2.13,0x9f917d,.5],[2.18,2.36,0xe8d4a7,.58]].forEach(([inner,outer,tint,opacity])=>{
        const ring=new THREE.Mesh(new THREE.RingGeometry(radius*inner,radius*outer,128),new THREE.MeshBasicMaterial({
          color:tint,transparent:true,opacity,side:THREE.DoubleSide,depthWrite:false
        }));
        ring.rotation.x=-Math.PI/2;axis.add(ring);
      });
    }
    return {name,radius,a,period,eccentricity,phase,rotation,position,mesh};
  });

  // Lightweight glow instead of imported multi-material Sun model.
  const glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=128;
  const gctx=glowCanvas.getContext('2d');
  if(gctx){
    const gradient=gctx.createRadialGradient(64,64,24,64,64,64);
    gradient.addColorStop(0,'rgba(255,190,66,.30)');
    gradient.addColorStop(.5,'rgba(255,122,20,.16)');
    gradient.addColorStop(1,'rgba(255,72,12,0)');
    gctx.fillStyle=gradient;gctx.fillRect(0,0,128,128);
    const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(glowCanvas),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
    glow.scale.set(28,28,1);scene.add(glow);
  }

  // Start close to the Sun and zoom through the orbital system, as in the
  // original portfolio. Normal page scrolling resumes at the outer boundary.
  const minRadius=25;
  let maxRadius=275, radius=30, targetRadius=30;
  let theta=Math.PI/2.15, targetTheta=theta, phi=0, targetPhi=0;
  let days=0, playing=true, width=0,height=0,quality=1,slowFrames=0,lost=false,drag=null;
  const targets = {Earth:['crawl','About me'],Mars:['projects','Projects'],Jupiter:['timeline','My journey'],Saturn:['skills','Skills'],Neptune:['contact','Contact']};
  const labelLayer = document.getElementById('planet-labels');
  const flightStatus = document.getElementById('flight-status');
  const cancel = document.getElementById('abort-flight');
  const flash = document.getElementById('landing-flash');
  const hero=document.getElementById('portfolio-hero'),progress=document.getElementById('flight-progress');
  const arrivalPlanet=document.getElementById('arrival-planet'),arrivalSection=document.getElementById('arrival-section');
  const controls = [...document.querySelectorAll('[data-planet]')];
  const labels = new Map();
  const world = new THREE.Vector3(), projected = new THREE.Vector3(), aim = new THREE.Vector3();
  const forward = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(0,1,0), screenUp=new THREE.Vector3();
  const approach=new THREE.Vector3(),destination=new THREE.Vector3(),arc=new THREE.Vector3(),chord=new THREE.Vector3();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const motionButton=document.getElementById('flight-motion');
  let animateFlight=!reduced.matches;
  try{if(sessionStorage.getItem('portfolio-flight-motion')!==null)animateFlight=sessionStorage.getItem('portfolio-flight-motion')==='1';}catch{}
  function syncFlightPreference(){motionButton.textContent=animateFlight?'Flight animation: ON':'Flight animation: OFF';motionButton.setAttribute('aria-pressed',String(animateFlight));document.body.classList.toggle('flight-animation-enabled',animateFlight);}
  motionButton.addEventListener('click',()=>{animateFlight=!animateFlight;try{sessionStorage.setItem('portfolio-flight-motion',animateFlight?'1':'0');}catch{}syncFlightPreference();});
  syncFlightPreference();
  let flight = null, arrivalTimer = null;
  const ship=new THREE.Group();
  const alloy = new THREE.MeshStandardMaterial({color:0xe4e7ed,metalness:.16,roughness:.35,emissive:0x6a7491,emissiveIntensity:.36});
  const stripe = new THREE.MeshBasicMaterial({color:0xb64a32});
  const canopy = new THREE.MeshStandardMaterial({color:0x4e9acd,metalness:.15,roughness:.2,emissive:0x245c8a,emissiveIntensity:.6});
  function shipPart(geo,material,x,y,z,rx=0){const m=new THREE.Mesh(geo,material);m.position.set(x,y,z);m.rotation.x=rx;ship.add(m);return m;}
  shipPart(new THREE.CylinderGeometry(.28,.42,1.3,12),alloy,0,0,0,Math.PI/2);
  shipPart(new THREE.ConeGeometry(.28,.65,12),alloy,0,0,.97,Math.PI/2);
  shipPart(new THREE.SphereGeometry(.24,12,10),canopy,0,.22,.35).scale.set(1,.6,1.6);
  const exhaust=[];
  for(const side of [-1,1]){
    const fin=shipPart(new THREE.BoxGeometry(.95,.09,.52),alloy,side*.49,-.06,-.35);fin.rotation.y=side*.28;
    shipPart(new THREE.CylinderGeometry(.15,.2,.7,12),stripe,side*.7,-.06,-.5,Math.PI/2);
    exhaust.push(shipPart(new THREE.ConeGeometry(.14,.55,12),new THREE.MeshBasicMaterial({color:0x9fe7ff}),side*.7,-.06,-1.1,-Math.PI/2));
    shipPart(new THREE.CylinderGeometry(.16,.16,.065,12),new THREE.MeshBasicMaterial({color:0xe9fdff}),side*.7,-.06,-.87,Math.PI/2);
  }
  ship.visible=false;scene.add(ship);
  function finish(id){
    flight=null;ship.visible=false;cancel.hidden=true;progress.hidden=true;hero.classList.remove('flight-active');controls.forEach(a=>a.removeAttribute('aria-current'));
    flash.classList.remove('landing');flightStatus.textContent='Select a destination';
    const destination=document.getElementById(id);if(!destination)return;
    history.replaceState(null,'','#'+id);
    destination.scrollIntoView({behavior:'instant',block:'start'});
    destination.setAttribute('tabindex','-1');destination.focus({preventScroll:true});
    targetRadius=maxRadius;targetTheta=.79;targetPhi=1.1;radius=maxRadius;theta=targetTheta;phi=targetPhi;loop.invalidate();
  }
  function abort(){
    if(arrivalTimer){clearTimeout(arrivalTimer);arrivalTimer=null;}
    flight=null;ship.visible=false;cancel.hidden=true;progress.hidden=true;hero.classList.remove('flight-active');flash.classList.remove('landing');flightStatus.textContent='Select a destination';
    controls.forEach(a=>a.removeAttribute('aria-current'));loop.invalidate();
  }
  function launch(name){
    const b=bodies.find(body=>body.name===name);if(!b||!targets[name])return;
    abort();hideHint();
    if(!animateFlight){finish(targets[name][0]);return;}
    flight={b,t:0,start:camera.position.clone(),duration:4.35,initialAim:new THREE.Vector3(),arrived:false,phase:''};
    flightStatus.textContent='Launching for '+name+'...';cancel.hidden=false;ship.visible=true;progress.hidden=false;progress.value=0;hero.classList.add('flight-active');
    controls.forEach(a=>{if(a.dataset.planet===name)a.setAttribute('aria-current','true');});
    loop.invalidate();
  }
  for(const [name,[id,title]] of Object.entries(targets)){
    const button=document.createElement('button');button.type='button';button.className='world-label';button.textContent=name+' / '+title;button.hidden=true;
    button.addEventListener('click',()=>launch(name));labelLayer.append(button);labels.set(name,button);
  }
  for(const link of controls)link.addEventListener('click',e=>{e.preventDefault();launch(link.dataset.planet);});
  cancel.addEventListener('click',abort);
  document.getElementById('star-map').addEventListener('click',()=>{abort();targetRadius=maxRadius;targetTheta=.78;targetPhi=1.1;hideHint();loop.invalidate();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&flight)abort();});
  window.addEventListener('scroll',()=>{if(flight&&window.scrollY>height*.6)abort();},{passive:true});
  function updateFlight(dt){
    const f=flight; if(!f)return;
    f.b.position.getWorldPosition(world);
    f.t=Math.min(f.duration,f.t+dt);
    const t=f.t/f.duration,e=t*t*(3-2*t);
    approach.copy(f.start).sub(world).normalize();
    if(approach.lengthSq()<.01)approach.set(0,.5,1).normalize();
    // Leave enough clearance for the model even at the small rocky planets.
    destination.copy(world).addScaledVector(approach,Math.max(f.b.radius+6.7,f.b.radius*2.6));
    destination.y+=f.b.radius*.46;
    chord.copy(destination).sub(f.start);
    const closest=clamp(-f.start.dot(chord)/Math.max(1e-6,chord.lengthSq()),0,1);
    arc.copy(f.start).addScaledVector(chord,closest);
    // Arc on the side of the route away from the Sun, rather than through it.
    if(arc.lengthSq()<.25){arc.crossVectors(chord,up);if(arc.lengthSq()<.01)arc.set(1,0,0);}
    arc.normalize();
    const altitude=Math.min(38,Math.max(9,f.start.distanceTo(world)*.16));
    camera.position.copy(f.start).lerp(destination,e).addScaledVector(arc,Math.sin(Math.PI*e)*altitude);
    if(camera.position.length()<10.5)camera.position.setLength(10.5);
    aim.copy(f.initialAim).lerp(world,Math.min(1,e*2.5));camera.lookAt(aim);
    forward.copy(aim).sub(camera.position).normalize();right.crossVectors(forward,up).normalize();
    if(right.lengthSq()<.01)right.set(1,0,0);
    screenUp.crossVectors(right,forward).normalize();
    const shipDistance=Math.min(4.4,Math.max(2.2,camera.position.distanceTo(world)-f.b.radius-1.8));
    ship.position.copy(camera.position).addScaledVector(forward,shipDistance).addScaledVector(right,.8).addScaledVector(screenUp,-.78);
    ship.lookAt(world);ship.rotateZ(Math.sin(t*Math.PI*2)*.18);
    exhaust.forEach((jet,i)=>{jet.scale.y=.78+.28*Math.sin(f.t*38+i*1.6)+.28*Math.sin(Math.PI*t);});
    const phase=t<.3?'Departing':t<.78?'En route to':'Approaching';
    if(phase!==f.phase){f.phase=phase;flightStatus.textContent=phase+' '+f.b.name;}
    progress.value=Math.round(t*100);
    if(t>=1&&!f.arrived){
      f.arrived=true;flightStatus.textContent='Arrived at '+f.b.name;
      arrivalPlanet.textContent=f.b.name;arrivalSection.textContent=targets[f.b.name][1];flash.classList.add('landing');
      arrivalTimer=setTimeout(()=>{arrivalTimer=null;if(flight===f)finish(targets[f.b.name][0]);},650);
    }
  }
  function updateLabels(){
    if(flight){for(const label of labels.values())label.hidden=true;return;}
    camera.updateMatrixWorld();
    const used=[];
    for(const b of bodies){
      const label=labels.get(b.name);if(!label)continue;
      b.position.getWorldPosition(world);projected.copy(world).project(camera);
      let x=(projected.x+1)*width/2,y=(1-projected.y)*height/2;
      const onScreen=projected.z>=-1&&projected.z<=1&&x>76&&x<width-76&&y>height*.23&&y<height*.76;
      const collision=used.some(p=>Math.abs(p.x-x)<124&&Math.abs(p.y-y)<29);
      label.hidden=!onScreen||collision;
      if(!label.hidden){label.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-135%)';used.push({x,y});}
    }
  }
  function resize(){
    width=container.clientWidth;height=container.clientHeight;if(!width||!height)return;
    const dpr=Math.min(devicePixelRatio||1,1.5,Math.sqrt(2200000/(width*height)))*quality;
    renderer.setPixelRatio(dpr);renderer.setSize(width,height,false);
    camera.aspect=width/height;camera.updateProjectionMatrix();
    const oldMax=maxRadius;
    maxRadius=Math.max(275,240/Math.min(1,camera.aspect));
    if(targetRadius>=oldMax-.1)targetRadius=maxRadius;
    else targetRadius=clamp(targetRadius,minRadius,maxRadius);
    loop?.invalidate();
  }
  function frame(dt){
    if(lost||!width||!height)return false;
    if(playing)days+=dt*3.6525;
    for(const b of bodies){
      if(b.a){
        const [x,z]=orbitalPosition(b.a,b.eccentricity,b.phase+TAU*days/(365.25*b.period));
        b.position.position.set(x,0,z);
      }
      b.mesh.rotation.y=(days/b.rotation%1)*TAU;
    }
    const ease=1-Math.exp(-13*dt);
    radius+=(targetRadius-radius)*ease;
    theta+=(targetTheta-theta)*ease;
    phi+=(targetPhi-phi)*ease;
    camera.position.set(radius*Math.sin(theta)*Math.cos(phi),radius*Math.cos(theta),radius*Math.sin(theta)*Math.sin(phi));
    camera.lookAt(0,0,0);
    if(flight)updateFlight(dt);
    renderer.render(scene,camera);updateLabels();
    if(playing&&dt>.024)slowFrames++;else slowFrames=Math.max(0,slowFrames-2);
    if(slowFrames>65&&quality>.65){quality=Math.max(.65,quality-.15);slowFrames=0;resize();}
    return Boolean(flight)||playing||Math.abs(targetRadius-radius)+Math.abs(targetTheta-theta)+Math.abs(targetPhi-phi)>.002;
  }
  loop=createFrameLoop(frame);observeVisibility(container,loop);new ResizeObserver(resize).observe(container);resize();
  function hideHint(){hint?.classList.add('info-used');}
  function zoom(delta){targetRadius=clamp(targetRadius*Math.exp(clamp(delta,-400,400)*.0023),minRadius,maxRadius);hideHint();loop.invalidate();}
  // Prevent default only while the camera is zooming at the top of the page.
  // At the far boundary the same wheel gesture naturally scrolls into the crawl.
  canvas.addEventListener('wheel',event=>{
    if(flight){event.preventDefault();return;}
    const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?height:1);
    if(!shouldZoomWheel(window.scrollY,delta,targetRadius,radius,maxRadius,event.ctrlKey||event.metaKey))return;
    event.preventDefault();zoom(delta);
  },{passive:false});
  canvas.addEventListener('pointerdown',event=>{
    if(flight||!event.isPrimary||event.button!==0)return;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY};canvas.setPointerCapture(event.pointerId);canvas.classList.add('dragging');hideHint();
  });
  canvas.addEventListener('pointermove',event=>{
    if(drag?.id!==event.pointerId)return;
    targetPhi+=(event.clientX-drag.x)*.006;
    targetTheta=clamp(targetTheta-(event.clientY-drag.y)*.006,.1,Math.PI-.1);
    drag.x=event.clientX;drag.y=event.clientY;loop.invalidate();
  });
  function endDrag(event){if(drag?.id===event.pointerId){
    const tapped=event.type==='pointerup'&&Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY)<6;
    drag=null;canvas.classList.remove('dragging');
    if(tapped&&!flight){
      const r=canvas.getBoundingClientRect(),ray=new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2((event.clientX-r.left)/r.width*2-1,1-(event.clientY-r.top)/r.height*2),camera);
      const hit=ray.intersectObjects(bodies.map(b=>b.mesh),false)[0];
      const b=hit&&bodies.find(b=>b.mesh===hit.object);if(b&&targets[b.name])launch(b.name);
    }
  }}
  ['pointerup','pointercancel','lostpointercapture'].forEach(name=>canvas.addEventListener(name,endDrag));
  function toggle(){
    playing=!playing;play.textContent=playing?'Ⅱ':'▶';play.setAttribute('aria-label',playing?'Pause solar system':'Play solar system');play.title=playing?'Pause the solar system':'Play the solar system';loop.invalidate();
  }
  play.addEventListener('click',toggle);
  canvas.addEventListener('keydown',event=>{
    if(flight){if(event.key==='Escape')abort();return;}
    switch(event.key){
      case 'ArrowLeft':targetPhi+=.12;break;
      case 'ArrowRight':targetPhi-=.12;break;
      case 'ArrowUp':targetTheta=clamp(targetTheta-.12,.1,Math.PI-.1);break;
      case 'ArrowDown':targetTheta=clamp(targetTheta+.12,.1,Math.PI-.1);break;
      case '+':case '=':zoom(-90);break;
      case '-':zoom(90);break;
      case 'Home':targetRadius=30;targetTheta=Math.PI/2.15;targetPhi=0;break;
      case ' ':toggle();break;
      default:return;
    }
    event.preventDefault();loop.invalidate();
  });
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();lost=true;status.hidden=false;status.textContent='Graphics temporarily interrupted…';});
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;status.hidden=true;loop.invalidate();});
  status.hidden=true;play.hidden=false;
}
