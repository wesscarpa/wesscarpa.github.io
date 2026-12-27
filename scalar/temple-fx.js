/* Original, score-reactive temple effects. Coordinates match the temple artwork.
   All geometry is rendered in a low-resolution layer, not a replacement background. */
'use strict';
(() => {
  const LEVELS = [
    {min:0, title:'THEMIS SLEEPS'},
    {min:750, title:'FIRST EMBER'},
    {min:1750, title:'TEMPLE ALIGHT'},
    {min:2750, title:'THEMIS AWAKENS'},
    {min:4000, title:'DIVINE FIRE'}
  ];
  const levelFor = score => LEVELS.reduce((level, step, i) => score >= step.min ? i : level, 0);
  function coverMap(w,h,position=0){
    const scale=Math.max(w/1536,h/1024);
    return {scale,x:(w-1536*scale)/2,y:position ? (h-1024*scale)*position : 0};
  }
  // Three independent tongues bend and stretch as hot gas travels upwards.
  // Sampled on the actual low-resolution canvas grid, so every contour is a true pixel.
  // v = height above the fuel, in nominal flame heights.
  function fireHeat(u,v,t,phase,lean=0){
    if(v<0||v>1.4)return 0;
    let heat=0;
    for(const [offset,height,width,speed,seed] of [[-.43,.79,.57,5.7,1.9],[.0,1.12,.62,6.9,0],[.40,.84,.55,7.6,4.1]]){
      const clock=t*speed+phase+seed;
      const h=height*(.91+.19*Math.sin(clock)+.11*Math.sin(clock*1.73+2.4));
      if(v>=h)continue;
      const rise=v/h;
      const sway=(Math.sin(v*8.6-clock*1.05)+.44*Math.sin(v*14.7-clock*1.67+seed))*.26*rise;
      const center=offset*(1-rise*.59)+sway+(lean*.50)*rise;
      const widthAt=width*Math.pow(1-rise,.67)*(.83+.17*Math.sin(v*8.1-clock+seed));
      const edge=1-Math.abs(u-center)/Math.max(.01,widthAt);
      if(edge<=0)continue;
      // Bright ribbons climb up through the flame; tips cool and detach.
      const flow=.08*Math.sin(v*16.8-clock*2.7+u*4.5)+.055*Math.sin(v*30.3-clock*3.1-u*7);
      const temperature=(.36+.60*Math.pow(edge,.56))*(1-.27*rise)+flow;
      heat=Math.max(heat,temperature);
    }
    // The hottest, steady bed of coals anchors each flame to its source.
    if(v<.12&&Math.abs(u)<.72){
      heat=Math.max(heat,.92-.25*Math.abs(u)-v*.9+.04*Math.sin(t*9+u*8+phase));
    }
    return Math.max(0,Math.min(1,heat));
  }
  const fireColor=heat=>heat<=.08?0:Math.min(6,Math.max(1,Math.floor(heat*6.8)));
  if(typeof module !== 'undefined' && module.exports){module.exports={LEVELS,levelFor,coverMap,fireHeat,fireColor};return}
  const scene=document.getElementById('scene'),canvas=document.getElementById('templeFx'),status=document.getElementById('awakeningTitle'),meter=document.getElementById('awakeningMeter');
  if(!scene||!canvas||!status)return;
  const ctx=canvas.getContext('2d'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
  if(!ctx)return;
  const smooth=t=>1-Math.pow(1-Math.max(0,Math.min(1,t)),3);
  const mix=(a,b,x)=>a+(b-a)*x;
  const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
  let score=0,level=0,startLevel=0,litLevel=0,targetLevel=0,changedAt=-10000,lastDraw=-Infinity,lastSize='',raf=0,burstAt=-10000,burstPower=0,finished=false;
  let map=coverMap(1,1);
  function size(){
    const w=scene.clientWidth,h=scene.clientHeight;
    if(!w||!h)return false;
    const key=w+'x'+h;
    if(key===lastSize)return false;
    lastSize=key; canvas.width=Math.ceil(w/2); canvas.height=Math.ceil(h/2);
    map=coverMap(canvas.width,canvas.height,0);return true;
  }
  function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))}
  function poly(points,color){
    ctx.fillStyle=color;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(Math.round(x),Math.round(y)):ctx.moveTo(Math.round(x),Math.round(y)));ctx.closePath();ctx.fill();
  }
  function glow(x,y,r,color,power){
    if(power<=0)return;
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,'rgba('+color+','+clamp(power,0,1)+')');
    g.addColorStop(.38,'rgba('+color+','+clamp(power*.46,0,1)+')');
    g.addColorStop(1,'rgba('+color+',0)');
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  const AMBER_FIRE=['','#773225','#b64224','#e86826','#ffad39','#ffdc64','#fff6be'];
  const BLUE_FIRE=['','#163c91','#285edf','#269fe9','#54d8fc','#adf7ff','#efffff'];
  function flame(x,y,w,h,t,blue,phase,lean=0){
    if(h<3)return;
    const palette=blue?BLUE_FIRE:AMBER_FIRE;
    // Draw a small pixel grid directly rather than antialiasing scaled vector paths.
    const width=Math.max(4,Math.round(w*map.scale)),height=Math.max(5,Math.round(h*map.scale*1.4));
    const ox=Math.round(map.x+x*map.scale-width/2),oy=Math.round(map.y+y*map.scale);
    ctx.save();ctx.setTransform(1,0,0,1,0,0);
    for(let row=0;row<height;row++){
      const v=(row+.5)/height*1.4;
      // Run lengths reduce fill calls on mobile without sacrificing pixel edges.
      let current=0,run=0;
      for(let col=0;col<=width;col++){
        const color=col===width?0:fireColor(fireHeat(((col+.5)/width*2-1)*1.23,v,t,phase,lean));
        if(color===current)continue;
        if(current){ctx.fillStyle=palette[current];ctx.fillRect(ox+run,oy-row-1,col-run,1)}
        current=color;run=col;
      }
    }
    ctx.restore();
  }
  function sparks(x,y,t,count,spread,height,blue,phase){
    for(let i=0;i<count;i++){
      const life=(t*(.50+(i%5)*.078)+i*.381+phase)%1;
      const drift=Math.sin(i*2.618+life*4.1)*spread*life+(i%3-1)*spread*life*.33;
      const a=Math.min(1,life*8)*(1-life)*(1-life);
      const px=x+drift,py=y-life*height;
      ctx.globalAlpha=a*.92;
      rect(px,py,5+i%3*2,5+i%2*3,blue?(i%3?'#73e7ff':'#d8ffff'):(i%3?'#ff9a49':'#ffe797'));
      ctx.globalAlpha=a*.30;
      rect(px+1,py+5,3,10+i%3*3,blue?'#419fed':'#d96430');
    }
    ctx.globalAlpha=1;
  }
  function brazier(x,y,t,intensity,blue,phase){
    if(intensity<.04)return;
    // Bronze cup rests on the sculpted stone altar.
    const pulse=.91+.09*Math.sin(t*4.5+phase)+.04*Math.sin(t*8.5+phase*2);
    glow(x,y-73,185,blue?'37,157,255':'244,113,37',(.14+.27*intensity)*pulse);
    glow(x,y-51,101,blue?'75,190,255':'255,179,67',(.18+.36*intensity)*pulse);
    rect(x-33,y-3,66,7,'#382336');rect(x-25,y-10,50,7,'#9d6641');
    poly([[x-58,y-44],[x+58,y-44],[x+48,y-24],[x+26,y-12],[x-26,y-12],[x-48,y-24]],'#342135');
    poly([[x-54,y-41],[x+54,y-41],[x+43,y-24],[x+25,y-16],[x-25,y-16],[x-43,y-24]],'#a36336');
    poly([[x-48,y-36],[x+47,y-36],[x+35,y-26],[x-36,y-26]],'#c88948');
    rect(x-57,y-46,114,8,'#e0ad68');rect(x-51,y-42,102,4,'#6d402d');
    rect(x-43,y-46,86,4,'#2a1c28');
    for(const d of [-34,-17,0,17,34])rect(x+d-3,y-33,6,5,'#643b31');
    const h=31+108*intensity;
    flame(x,y-46,119,h,t,blue,phase,x<768?-.15:.15);
    sparks(x,y-65,t,Math.ceil(8+13*intensity),112,160+65*intensity,blue,phase);
  }
  function eyes(t,intensity){
    if(intensity<=.015)return;
    // Eye anchors are measured against the existing 1536×1024 artwork.
    glow(775,103,172,'38,134,255',.11*intensity);
    for(const [x,y,phase] of [[739,91,1],[808,91,4.3]]){
      const pulse=.94+.06*Math.sin(t*5.2+phase);
      glow(x,y,61,'33,171,255',.59*intensity*pulse);
      glow(x,y,23,'138,236,255',.87*intensity*pulse);
      ctx.globalAlpha=clamp(intensity*1.4,0,1);
      flame(x,y+8,26+10*intensity,24+31*intensity,t,true,phase,x<768?-.65:.65);
      rect(x-9,y-2,18,5,'#64dfff');rect(x-5,y-2,9,4,'#edffff');
      ctx.globalAlpha=1;
      sparks(x,y-9,t,Math.ceil(5+intensity*5),34,78,true,phase);
    }
  }
  function corona(t,intensity){
    if(intensity<=0)return;
    glow(768,180,300,'48,139,230',.10*intensity);
    // A delicate blue rim around the existing solar disk, leaving the statue unobscured.
    ctx.save();ctx.globalAlpha=.38*intensity;ctx.strokeStyle='#7be9ff';ctx.lineWidth=4;
    ctx.beginPath();ctx.arc(768,127,246,Math.PI*.13,Math.PI*.90);ctx.stroke();
    ctx.globalAlpha=.22*intensity;ctx.strokeStyle='#d7fbff';ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(768,127,258,Math.PI*.13,Math.PI*.90);ctx.stroke();ctx.restore();
    sparks(768,241,t,17,235,220,true,4.6);
  }
  function burst(t,now){
    let age=(now-burstAt)/1000;
    if(reduce.matches||age<0||age>2.4)return;
    const amber=level<3;
    const fade=Math.pow(Math.max(0,1-age/2.4),1.2);
    glow(768,462,280+age*130,amber?'255,166,62':'69,198,255',.18*fade*burstPower);
    for(let i=0;i<32;i++){
      const angle=i*2.399963,dist=45+age*(90+(i%7)*27);
      const x=768+Math.cos(angle)*dist,y=432+Math.sin(angle)*dist*.7-age*45;
      ctx.globalAlpha=fade*burstPower;rect(x,y,4+i%3*2,4+i%2*3,amber?(i%3?'#ffc96a':'#fffae4'):(i%3?'#7ce8ff':'#eeffff'));
    }ctx.globalAlpha=1;
  }
  function draw(now){
    size();ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.setTransform(map.scale,0,0,map.scale,map.x,map.y);
    litLevel=reduce.matches?targetLevel:mix(startLevel,targetLevel,smooth((now-changedAt)/1050));
    const t=reduce.matches?1:now/1000;
    const left=clamp(litLevel*.72,0,.95)+Math.max(0,litLevel-3)*.22,right=clamp((litLevel-1.35)*.85,0,1)+Math.max(0,litLevel-3)*.22;
    const blue=litLevel>=3.75;
    if(litLevel>.01){brazier(202,622,t,left,blue,1.8);brazier(1334,622,t,right,blue,3.6)}
    const fire=clamp((litLevel-2)*.76,0,1.28);
    if(fire>0)eyes(t,fire);
    if(litLevel>3)corona(t,clamp(litLevel-3,0,1.2));
    burst(t,now);
    ctx.setTransform(1,0,0,1,0,0);
  }
  function frame(now){
    raf=0;
    if(document.hidden)return;
    if(now-lastDraw>=1000/30-1){lastDraw=now;draw(now)}
    if(!reduce.matches&&(level>0||now-burstAt<2400||now-changedAt<1150))raf=requestAnimationFrame(frame);
  }
  function requestDraw(){
    if(reduce.matches){draw(performance.now());return}
    if(!raf){lastDraw=-Infinity;raf=requestAnimationFrame(frame)}
  }
  function sync(next,{animate=false,roundPoints=0,final=false}={}){
    next=clamp(Number(next)||0,0,5000);
    const old=level,oldScore=score,now=performance.now(),oldFinished=finished;
    score=next;level=levelFor(score);finished=final;
    if(oldScore!==score){
      const min=LEVELS[level].min,max=LEVELS[level+1]?.min??5000;
      targetLevel=level===0?0:level+.35*clamp((score-min)/(max-min),0,1);
      startLevel=animate?litLevel:targetLevel;changedAt=animate?now:now-1200;
      if(!animate)litLevel=targetLevel;
    }
    if(score===0){burstAt=-10000;litLevel=0}
    if(animate&&(level>old||roundPoints>=900||final&&!oldFinished&&level>=3)){
      burstAt=now;burstPower=level>old?1:final ? .9 : .65;
    }
    scene.dataset.awakening=String(level);scene.classList.toggle('finished',final);
    status.textContent=LEVELS[level].title;
    meter.setAttribute('aria-label',LEVELS[level].title+' · '+score+' of 5000 points');
    [...meter.children].forEach((el,i)=>el.classList.toggle('lit',i<level));
    requestDraw();
    return {level,awakened:animate&&old<3&&level>=3,divine:animate&&old<4&&level>=4};
  }
  if(window.ResizeObserver)new ResizeObserver(()=>{size();draw(performance.now())}).observe(scene);
  else window.addEventListener('resize',()=>{size();draw(performance.now())});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)requestDraw()});
  reduce.addEventListener?.('change',requestDraw);
  size();sync(0);
  window.templeFX={sync};
})();
