import { clamp, bubbleLayout, stepBubbles, createFrameLoop, observeVisibility } from './simulation-core.mjs';
const container=document.getElementById('skills-container');
const canvas=document.getElementById('skills-canvas');
const fallback=document.getElementById('skills-list');
const play=document.getElementById('skills-pause');
const ctx=canvas?.getContext('2d');
const skills=[
  'JavaScript','Python','HTML','CSS','PCB Design','C++','Java','MATLAB','Arduino','Git',
  'SolidWorks','Computer Simulations','GD&T','Machining','3D Printing','Electronics','Data Analysis',
  'Physics','R','Machine Learning','Fluid Dynamics','Thermodynamics','Control Systems','Signal Processing',
  'Embedded Systems','Mathematica','CFD','Robotics','Linux','Microprocessors'
];
if(container&&canvas&&ctx&&fallback&&play){
  let running=true,width=0,height=0,dpr=1,bubbles=[],hovered=null,grabbed=null,drag=null,accumulator=0,time=0;
  const step=1/90;
  function resetBubbles(){
    const {radius,positions}=bubbleLayout(width,height,skills.length);
    // A random initial arrangement, like the original marbles, without spawning circles on top of each other.
    for(let i=positions.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[positions[i],positions[j]]=[positions[j],positions[i]];}
    const hue=Math.random()*360;
    bubbles=skills.map((label,i)=>{
      const r=radius,angle=Math.random()*Math.PI*2,speed=15+Math.random()*45;
      const b={label,...positions[i],r,baseR:r,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,
        color:'hsl('+((hue+i*137.508)%360)+', 100%, '+(59+Math.random()*17)+'%)',
        lines:label.split(' '),fontSize:Math.min(20,Math.max(10,r*.34))};
      ctx.font='bold '+b.fontSize+'px Times, serif';
      const longest=Math.max(...b.lines.map(line=>ctx.measureText(line).width));
      if(longest>r*1.72)b.fontSize*=r*1.72/longest;
      return b;
    });
    hovered=null;grabbed=null;drag=null;accumulator=0;
  }
  function resize(){
    const w=container.clientWidth,h=container.clientHeight,newDpr=Math.min(devicePixelRatio||1,1.5);
    if(!w||!h||(w===width&&h===height&&dpr===newDpr))return;
    width=w;height=h;dpr=newDpr;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    canvas.style.width=w+'px';canvas.style.height=h+'px';ctx.setTransform(dpr,0,0,dpr,0,0);
    resetBubbles();loop.invalidate();
  }
  function draw(b){
    ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,Math.PI*2);
    ctx.fillStyle=b.color;ctx.fill();ctx.strokeStyle='#111';ctx.lineWidth=b===hovered||b===grabbed?2.5:1;ctx.stroke();
    // A little highlight preserves the playful colorful marble appearance.
    ctx.globalAlpha=.36;ctx.beginPath();ctx.arc(b.x-b.r*.18,b.y-b.r*.18,b.r*.62,Math.PI*1.06,Math.PI*1.51);
    ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke();ctx.globalAlpha=1;
    const font=b.fontSize*b.r/b.baseR,lineHeight=font*1.16;
    ctx.font='bold '+font+'px Times, serif';ctx.fillStyle='#000';ctx.textAlign='center';ctx.textBaseline='middle';
    b.lines.forEach((line,i)=>ctx.fillText(line,b.x,b.y+(i-(b.lines.length-1)/2)*lineHeight));
  }
  function frame(dt){
    if(!width||!height)return false;
    if(running||grabbed){
      accumulator+=dt;let steps=0;
      while(accumulator>=step&&steps<5){
        time+=step;
        for(let i=0;i<bubbles.length;i++){
          const b=bubbles[i],target=b.baseR*(b===hovered||b===grabbed?1.36:1);
          b.r+=(target-b.r)*Math.min(1,12*step);
          if(b===grabbed)continue;
          // Gentle circulating and varying forces keep the marbles lively, rather than settling into a rigid grid.
          const dx=b.x-width/2,dy=b.y-height/2,d=Math.max(45,Math.hypot(dx,dy));
          b.vx+=(-dy/d*16+Math.cos(time*.8+i*1.7)*8)*step;
          b.vy+=( dx/d*16+Math.sin(time*.9+i*2.2)*8)*step;
        }
        stepBubbles(bubbles,width,height,step,grabbed);accumulator-=step;steps++;
      }
      if(steps===5)accumulator=Math.min(accumulator,step);
    }else accumulator=0;
    ctx.clearRect(0,0,width,height);
    for(const b of bubbles)draw(b);
    return running||grabbed!==null;
  }
  const loop=createFrameLoop(frame);observeVisibility(container,loop);new ResizeObserver(resize).observe(container);resize();
  function toggle(){
    running=!running;play.textContent=running?'Ⅱ':'▶';play.setAttribute('aria-label',running?'Pause skill marbles':'Play skill marbles');
    play.title=running?'Pause the skill marbles':'Play the skill marbles';loop.invalidate();
  }
  play.addEventListener('click',toggle);
  function find(x,y){for(let i=bubbles.length-1;i>=0;i--){const b=bubbles[i];if((b.x-x)**2+(b.y-y)**2<=b.r*b.r)return b;}return null;}
  function point(event){const r=canvas.getBoundingClientRect();return{x:event.clientX-r.left,y:event.clientY-r.top};}
  canvas.addEventListener('pointermove',event=>{
    if(!event.isPrimary)return;const p=point(event);
    if(grabbed&&drag?.id===event.pointerId){
      const elapsed=Math.max(.016,(event.timeStamp-drag.time)/1000);
      const x=clamp(p.x+drag.ox,grabbed.r,width-grabbed.r),y=clamp(p.y+drag.oy,grabbed.r,height-grabbed.r);
      grabbed.vx=clamp((x-grabbed.x)/elapsed,-220,220);grabbed.vy=clamp((y-grabbed.y)/elapsed,-220,220);
      grabbed.x=x;grabbed.y=y;drag.time=event.timeStamp;loop.invalidate();
    }else{
      const next=find(p.x,p.y);
      if(next!==hovered){hovered=next;canvas.style.cursor=hovered?'grab':'default';loop.invalidate();}
    }
  });
  canvas.addEventListener('pointerdown',event=>{
    if(!event.isPrimary||event.button!==0)return;const p=point(event);grabbed=find(p.x,p.y);if(!grabbed)return;
    hovered=grabbed;drag={id:event.pointerId,ox:grabbed.x-p.x,oy:grabbed.y-p.y,time:event.timeStamp};grabbed.vx=grabbed.vy=0;
    canvas.setPointerCapture(event.pointerId);canvas.style.cursor='grabbing';loop.invalidate();
  });
  function release(event){
    if(drag?.id!==event.pointerId)return;
    if(event.type!=='pointerup'||event.timeStamp-drag.time>100){grabbed.vx=0;grabbed.vy=0;}
    drag=null;grabbed=null;canvas.style.cursor='grab';loop.invalidate();
  }
  ['pointerup','pointercancel','lostpointercapture'].forEach(name=>canvas.addEventListener(name,release));
  canvas.addEventListener('pointerleave',()=>{if(!grabbed){hovered=null;loop.invalidate();}});
  play.hidden=false;fallback.classList.add('skills-list-accessible');
}
