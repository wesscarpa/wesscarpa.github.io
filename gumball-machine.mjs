import {clamp,createFrameLoop,observeVisibility} from './simulation-core.mjs';
const globe=document.getElementById('gumball-globe'), ctx=globe?.getContext('2d');
const handle=document.getElementById('vending-handle'), dispense=document.getElementById('dispense-skill'), shake=document.getElementById('shake-machine'), pause=document.getElementById('pause-machine');
const picker=[...document.querySelectorAll?.('#skills-list [data-skill]')||[]];
const ticket=document.getElementById('vended-skill'), detail=document.getElementById('skill-detail'), counter=document.getElementById('vending-counter'), example=document.getElementById('skill-example'), tray=document.getElementById('dispensed-ball');
const items=[
 ['JavaScript','Interactive portfolio and dashboard interfaces.','project3.html'],
 ['Python','Raspberry Pi sensing, inference and event handling.','project-blockscope.html'],
 ['HTML','Web interfaces and technical project documentation.','project3.html'],
 ['CSS','Responsive layouts and interactive portfolio design.','project3.html'],
 ['C++','Embedded and systems programming.'],
 ['Java','Object-oriented programming.'],
 ['Git','Source control and collaborative engineering.','project3.html'],
 ['Linux','Embedded Linux and Raspberry Pi development.','project-blockscope.html'],
 ['PCB Design','Circuit board layout and sensor signal acquisition.','project6.html'],
 ['Arduino','Microcontroller programming and sensor integration.','project2.html'],
 ['Electronics','Analog and digital measurement circuits.','project5.html'],
 ['Embedded Systems','Hardware interfaces, firmware and on-device inference.','project-blockscope.html'],
 ['Microprocessors','Microcontroller-based instrumentation.','project5.html'],
 ['Robotics','Sensing, control and mechatronics.'],
 ['Physics','Modeling and measurement from first principles.','project5.html'],
 ['Fluid Dynamics','Numerical flow modeling and visualization.','project1.html'],
 ['Thermodynamics','Energy, heat and physical systems.'],
 ['Control Systems','Feedback, modeling and system response.'],
 ['Signal Processing','Sensor filtering and signal analysis.','project2.html'],
 ['Computer Simulations','Numerical models of physical systems.','project1.html'],
 ['CFD','Computational fluid dynamics.','project1.html'],
 ['MATLAB','Signals, systems and numerical analysis.'],
 ['Mathematica','Symbolic and numerical mathematics.'],
 ['SolidWorks','Mechanical design and CAD.'],
 ['GD&T','Engineering drawings and dimensional tolerances.'],
 ['Machining','Fabrication and prototyping.'],
 ['3D Printing','Rapid fabrication of hardware enclosures.','project-blockscope.html'],
 ['Data Analysis','Exploring measured datasets and validating models.','project4.html'],
 ['R','Statistical analysis and battery dispatch optimization.','project4.html'],
 ['Machine Learning','On-device event detection and environmental classification.','project-blockscope.html']
];
let balls=[],bag=[],w=0,h=0,radius=0,paused=false,dropping=false,anim=0,t=0,shakeEnergy=0,chosen=null,accumulator=0,lastDropFrame=null,movingBall=null,pressedBall=null,hovered=null;
const palette=['#ff5363','#f7b632','#59cb68','#58c5f1','#ab75ed','#fa87b5','#f88d39','#7ddfd1'];
function reload(){bag=items.map((_,i)=>i);for(let i=bag.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}}
function reset(){
  balls=[];radius=Math.min(w,h)*.068;
  // A hexagonal initial packing inside a circular glass boundary.
  const spots=[];for(let row=-3;row<=3;row++)for(let col=-3;col<=3;col++){
    const x=w/2+(col+(row%2? .5:0))*radius*2.12,y=h/2+row*radius*1.83;
    if(Math.hypot(x-w/2,y-h/2)<Math.min(w,h)*.46-radius)spots.push({x,y});
  }
  spots.sort((a,b)=>b.y-a.y);
  const ids=bag;
  for(let i=0;i<ids.length;i++){
    const id=ids[i];
    const pos=spots[i]||{x:w/2+Math.cos(i)*radius*3,y:h/2+Math.sin(i)*radius*3};
    balls.push({id,x:pos.x,y:pos.y,vx:(Math.random()-.5)*30,vy:(Math.random()-.5)*30,color:palette[id%palette.length]});
  }
}
function resize(){
  const newW=globe.clientWidth,newH=globe.clientHeight;if(!newW||!newH||newW===w&&newH===h)return;
  w=newW;h=newH;const dpr=Math.min(1.5,devicePixelRatio||1);
  globe.width=Math.round(w*dpr);globe.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);reset();loop.invalidate();
}
function drawBall(b){
  const r=radius,g=ctx.createRadialGradient(b.x-r*.32,b.y-r*.45,r*.04,b.x,b.y,r);
  g.addColorStop(0,'#fff');g.addColorStop(.24,b.color);g.addColorStop(.78,b.color);g.addColorStop(1,'#30313b');
  ctx.beginPath();ctx.arc(b.x,b.y,r,0,Math.PI*2);ctx.fillStyle=g;ctx.fill();
  if(b.id===hovered){ctx.strokeStyle='#fff9e8';ctx.lineWidth=3;ctx.stroke?.();}
  ctx.font='700 '+Math.max(7,r*.34)+'px system-ui,sans-serif';ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillStyle='#161c21';
  const words=items[b.id][0].split(' '); if(words.length===1&&ctx.measureText(words[0]).width>r*1.8)ctx.font='700 '+Math.max(6,r*.24)+'px system-ui,sans-serif';
  words.forEach((word,i)=>ctx.fillText(word,b.x,b.y+(i-(words.length-1)/2)*r*.36,r*1.82));
}
function step(dt){
  t+=dt;shakeEnergy*=Math.exp(-2.8*dt);
  const limit=Math.min(w,h)*.48-radius;
  for(const b of balls){
    b.vx+=((w/2-b.x)*.12+Math.sin(t*2+b.id)*8)*dt;
    b.vy+=(75+Math.sin(t*1.7+b.id*3)*13)*dt;
    b.vx*=Math.exp(-.9*dt);b.vy*=Math.exp(-.8*dt);
    b.x+=b.vx*dt;b.y+=b.vy*dt;
  }
  for(let pass=0;pass<3;pass++){
    for(let i=0;i<balls.length;i++)for(let j=i+1;j<balls.length;j++){
      const a=balls[i],b=balls[j],dx=b.x-a.x,dy=b.y-a.y,dist=Math.hypot(dx,dy);
      if(dist>=radius*2||dist<.001)continue;
      const nx=dx/dist,ny=dy/dist,overlap=(2*radius-dist)*.5;
      a.x-=nx*overlap;a.y-=ny*overlap;b.x+=nx*overlap;b.y+=ny*overlap;
      const impulse=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
      if(impulse>0){a.vx-=.77*impulse*nx;a.vy-=.77*impulse*ny;b.vx+=.77*impulse*nx;b.vy+=.77*impulse*ny;}
    }
    for(const b of balls){
      const dx=b.x-w/2,dy=b.y-h/2,d=Math.hypot(dx,dy);
      if(d<=limit)continue;
      const nx=dx/d,ny=dy/d;b.x=w/2+nx*limit;b.y=h/2+ny*limit;
      const v=b.vx*nx+b.vy*ny;if(v>0){b.vx-=1.6*v*nx;b.vy-=1.6*v*ny;}
    }
  }
}
function kick(power=1){
  shakeEnergy=1;
  for(const b of balls){b.vx+=(Math.random()-.5)*w*.7*power;b.vy-=Math.random()*h*.7*power;}
  loop.invalidate();
}
function updatePicker(){
  for(const button of picker){
    const id=items.findIndex(item=>item[0]===button.dataset.skill);
    button.disabled=dropping;
    button.classList.toggle('discovered',!bag.includes(id));
    if(id===chosen&&!dropping)button.setAttribute('aria-current','true');else button.removeAttribute('aria-current');
    button.title=bag.includes(id)?'Dispense '+items[id][0]:'Review '+items[id][0]+' (already discovered)';
  }
}
function showSkill(){
  const [label,description,url]=items[chosen];
  ticket.textContent=label;detail.textContent=description;counter.textContent=(items.length-bag.length)+' of '+items.length+' discovered';
  example.hidden=!url;if(url)example.href=url;
  tray.textContent=label;tray.style.setProperty('--ball-color',movingBall?.color||palette[chosen%palette.length]);tray.classList.add('released');
  balls=balls.filter(b=>b.id!==chosen);handle.disabled=dispense.disabled=false;handle.classList.remove('turn');dropping=false;anim=0;lastDropFrame=null;movingBall=null;
  if(!bag.length)counter.textContent='All 30 discovered - turn again for a fresh round';
  updatePicker();
}
function begin(id=null){
  if(dropping)return;
  if(id!==null&&(!Number.isInteger(id)||id<0||id>=items.length))return;
  if(id===null&&!bag.length){reload();reset();}
  // The handle selects randomly; a glass or list selection removes exactly
  // that skill from the bag. A previously dispensed skill can be reviewed.
  if(id===null){chosen=bag.pop();}
  else {
    chosen=id;const index=bag.indexOf(id);
    if(index===-1){tray.classList.remove('released');showSkill();loop.invalidate();return;}
    bag.splice(index,1);
  }
  const ball=balls.find(b=>b.id===chosen);
  movingBall={id:chosen,color:ball?.color||palette[chosen%palette.length],startX:ball?ball.x/w:.5,startY:ball?ball.y/h:.5};
  balls=balls.filter(b=>b.id!==chosen);hovered=null;dropping=true;anim=0;lastDropFrame=null;
  tray.textContent='';tray.classList.remove('released');handle.disabled=dispense.disabled=true;
  handle.classList.remove('turn');void handle.offsetWidth;handle.classList.add('turn');
  kick(.65);ticket.textContent='Dispensing...';detail.textContent='';example.hidden=true;updatePicker();
  // Directly activated mechanical controls always complete their short turn
  // and release sequence. The independent space-flight preference is unchanged.
  loop.invalidate();
}
function hitBall(event){
  const rect=globe.getBoundingClientRect();
  if(!rect.width||!rect.height)return null;
  const x=(event.clientX-rect.left)*w/rect.width,y=(event.clientY-rect.top)*h/rect.height;
  for(let i=balls.length-1;i>=0;i--){const ball=balls[i];if(Math.hypot(x-ball.x,y-ball.y)<=radius)return ball;}
  return null;
}
function clearHover(){hovered=null;globe.title='Tap a gumball to dispense its skill';globe.style.cursor='pointer';loop.invalidate();}
function frame(dt,now){
  if(!w||!h)return false;
  if(!paused||dropping){
    accumulator+=dt;let n=0;while(accumulator>=1/90&&n<5){step(1/90);accumulator-=1/90;n++;}if(n===5)accumulator=0;
  }
  if(dropping){const elapsed=lastDropFrame===null?dt:Math.max(0,(now-lastDropFrame)/1000);lastDropFrame=now;anim+=elapsed;if(anim>=.85)showSkill();}
  ctx.clearRect(0,0,w,h);
  for(const b of balls)drawBall(b);
  if(dropping&&movingBall){
    // Visibly guide the selected ball toward the dispenser instead of
    // silently removing it; other balls continue to collide.
    const f=clamp(anim/.85,0,1),ease=f*f*(3-2*f);
    drawBall({...movingBall,x:(movingBall.startX+(.5-movingBall.startX)*ease)*w,y:movingBall.startY*h+(h+radius-movingBall.startY*h)*ease});
  }
  return dropping||!paused;
}
if(ctx&&handle&&dispense){
  reload();const loopInner=createFrameLoop(frame);var loop=loopInner;
  document.addEventListener('visibilitychange',()=>{lastDropFrame=null;});
  observeVisibility(globe,loop);new ResizeObserver(resize).observe(globe);resize();
  handle.addEventListener('click',()=>begin());dispense.addEventListener('click',()=>begin());shake.addEventListener('click',()=>{if(paused){paused=false;pause.textContent='Pause';pause.setAttribute('aria-pressed','false');}kick(1.7);});for(const button of picker)button.addEventListener('click',()=>{const id=items.findIndex(item=>item[0]===button.dataset.skill);if(id!==-1)begin(id);});updatePicker();
  globe.addEventListener('pointerdown',event=>{if(dropping)return;const ball=hitBall(event);pressedBall=ball?{id:ball.id,pointer:event.pointerId,x:event.clientX,y:event.clientY}:null;});
  globe.addEventListener('pointerup',event=>{if(pressedBall&&pressedBall.pointer===event.pointerId&&Math.hypot(pressedBall.x-event.clientX,pressedBall.y-event.clientY)<13)begin(pressedBall.id);pressedBall=null;});
  globe.addEventListener('pointercancel',()=>{pressedBall=null;clearHover();});
  globe.addEventListener('pointermove',event=>{const b=hitBall(event);hovered=b?.id??null;globe.title=b?'Dispense '+items[b.id][0]:'Tap a gumball to dispense its skill';globe.style.cursor=b?'pointer':'default';loop.invalidate();});
  globe.addEventListener('pointerleave',()=>{pressedBall=null;clearHover();});
  pause.addEventListener('click',()=>{paused=!paused;pause.textContent=paused?'Play':'Pause';pause.setAttribute('aria-pressed',String(paused));loop.invalidate();});
}
