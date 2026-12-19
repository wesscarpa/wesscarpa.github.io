import test from 'node:test';
import assert from 'node:assert/strict';
import { TAU, solveKepler, orbitalPosition, createFrameLoop, bubbleLayout, stepBubbles, shouldZoomWheel } from '../simulation-core.mjs';

test('Kepler solver residual for the complete orbital eccentricity range', () => {
  for (const e of [0,.0068,.0167,.0489,.0934,.2056]) for (let k=-30;k<30;k++) {
    const mean = k*.37, m = ((mean%TAU)+TAU)%TAU, E = solveKepler(mean,e);
    assert.ok(Math.abs(E-e*Math.sin(E)-m)<1e-8);
  }
});
test('perihelion, aphelion and one-year periodicity use the Sun as focus', () => {
  const a=15,e=.2056;
  assert.ok(Math.abs(orbitalPosition(a,e,0)[0]-a*(1-e))<1e-10);
  assert.ok(Math.abs(orbitalPosition(a,e,Math.PI)[0]+a*(1+e))<1e-10);
  const p=orbitalPosition(a,e,.4),q=orbitalPosition(a,e,.4+TAU);
  assert.ok(Math.hypot(p[0]-q[0],p[1]-q[1])<1e-10);
});
test('one frame pending only; offscreen cancel; resume does not jump time', () => {
  let next=0; const queue=new Map(), elapsed=[];
  const loop=createFrameLoop(dt=>{elapsed.push(dt);return true;}, fn=>{queue.set(++next,fn);return next;}, id=>queue.delete(id));
  const advance=t=>{ const [[id,fn]]=queue; queue.delete(id); fn(t); };
  loop.invalidate(); assert.equal(queue.size,0);
  loop.setVisible(true); loop.invalidate(); loop.setVisible(true); assert.equal(queue.size,1);
  advance(100); advance(116.7); assert.equal(queue.size,1);
  loop.setVisible(false); assert.equal(queue.size,0);
  loop.setVisible(true); advance(10000); assert.equal(queue.size,1);
  assert.ok(elapsed[2]<.02);
});
test('paused frame draws only on demand', () => {
  let next=0,calls=0; const queue=new Map();
  const loop=createFrameLoop(()=>{calls++;return false;},fn=>{queue.set(++next,fn);return next;},id=>queue.delete(id));
  loop.setVisible(true); const [[id,fn]]=queue;queue.delete(id);fn(100);
  assert.equal(queue.size,0);assert.equal(calls,1);loop.invalidate();assert.equal(queue.size,1);
});
test('wheel zooms outward first, then hands scrolling back to the page',()=>{
  assert.equal(shouldZoomWheel(0,100,30,30,275),true);
  assert.equal(shouldZoomWheel(0,100,275,250,275),true);
  assert.equal(shouldZoomWheel(0,100,275,273,275),false);
  assert.equal(shouldZoomWheel(0,-100,275,275,275),true);
  assert.equal(shouldZoomWheel(20,100,100,100,275),false);
  assert.equal(shouldZoomWheel(0,100,100,100,275,true),false);
});
test('responsive grid fits and does not overlap at representative sizes',()=>{
  for(const [w,h] of [[1200,600],[768,480],[900,500],[360,480]]) {
    const {radius:r,positions}=bubbleLayout(w,h,30);
    assert.ok(r>10);assert.equal(positions.length,30);
    for(let i=0;i<positions.length;i++){
      const a=positions[i];assert.ok(a.x>=r&&a.x<=w-r&&a.y>=r&&a.y<=h-r);
      for(let j=0;j<i;j++)assert.ok(Math.hypot(a.x-positions[j].x,a.y-positions[j].y)>=2*r-1e-8);
    }
  }
});
test('colliding equal-mass bubbles separate and exchange direction',()=>{
  const a={x:47,y:50,r:8,vx:20,vy:0},b={x:53,y:50,r:8,vx:-20,vy:0};
  stepBubbles([a,b],100,100,1/90);
  assert.ok(a.vx<0&&b.vx>0);assert.ok(b.x-a.x>=a.r+b.r);
});
test('coincident centers and wall collisions remain finite',()=>{
  const a={x:2,y:2,r:8,vx:-20,vy:-12},b={...a};
  for(let n=0;n<60;n++) stepBubbles([a,b],100,100,1/90);
  for(const x of [a,b]) assert.ok(Number.isFinite(x.x+x.y+x.vx+x.vy)&&x.x>=8&&x.y>=8&&x.x<=92&&x.y<=92);
});
test('grabbed bubble is kinematic; others respond to it',()=>{
  const a={x:50,y:50,r:8,vx:0,vy:0},b={x:54,y:50,r:8,vx:0,vy:0};
  stepBubbles([a,b],100,100,1/90,a);assert.equal(a.x,50);assert.equal(a.y,50);assert.ok(b.x>=66);
});
test('30-body simulation is finite and bounded over 45 simulated seconds',()=>{
  const w=1100,h=560,{radius,positions}=bubbleLayout(w,h,30);
  const bodies=positions.map((p,i)=>({...p,r:radius,vx:Math.sin(i)*12,vy:Math.cos(i)*12}));
  const start=performance.now();
  for(let n=0;n<4050;n++)stepBubbles(bodies,w,h,1/90);
  console.log(`4050 physics steps: ${(performance.now()-start).toFixed(1)}ms (CPU only; not an FPS measurement)`);
  for(const b of bodies)assert.ok(Number.isFinite(b.x+b.y+b.vx+b.vy)&&b.x>=b.r&&b.x<=w-b.r&&b.y>=b.r&&b.y<=h-b.r);
});
