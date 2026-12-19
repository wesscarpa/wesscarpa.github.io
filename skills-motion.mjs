import { clamp, bubbleLayout, stepBubbles, createFrameLoop, observeVisibility } from './simulation-core.mjs';

const container = document.querySelector('#skills-container');
const canvas = document.querySelector('#skills-canvas');
const fallback = document.querySelector('#skills-list');
const control = document.querySelector('#skills-controls');
const ctx = canvas?.getContext('2d');

// Keep the original skills, consolidate the repeated MATLAB entry and fix spelling.
const groups = {
  software: { color: '#7dd3fc', labels: ['JavaScript','Python','HTML','CSS','C++','Java','Git','Linux'] },
  hardware: { color: '#fbbf78', labels: ['PCB Design','Arduino','Electronics','Embedded Systems','Microprocessors','Robotics'] },
  physics: { color: '#a6e3b7', labels: ['Physics','Fluid Dynamics','Thermodynamics','Control Systems','Signal Processing','Computer Simulations','CFD'] },
  tools: { color: '#d4bbfa', labels: ['MATLAB','Mathematica','SolidWorks','GD&T','Machining','3D Printing','Data Analysis','R','Machine Learning'] },
};
const skills = Object.entries(groups).flatMap(([category, group]) => group.labels.map(label => ({ label, category, color: group.color })));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

if (container && canvas && ctx && fallback && control) {
  const pause = document.querySelector('#skills-pause');
  const reset = document.querySelector('#skills-reset');
  let running = !reducedMotion.matches, width = 0, height = 0, dpr = 1, bubbles = [];
  let hovered = null, grabbed = null, drag = null, accumulator = 0;
  const step = 1 / 90;

  function resetBubbles() {
    const { radius, positions } = bubbleLayout(width, height, skills.length);
    bubbles = skills.map((skill,i) => ({ ...skill, ...positions[i], r: radius,
      vx: Math.sin(i * 2.4) * 12, vy: Math.cos(i * 2.4) * 12,
      lines: skill.label.split(' '), fontSize: Math.min(14, Math.max(9, radius * .31)) }));
    // Precompute fonts: long single words still fit within a marble.
    for (const b of bubbles) {
      ctx.font = `600 ${b.fontSize}px system-ui, sans-serif`;
      const longest = Math.max(...b.lines.map(line => ctx.measureText(line).width));
      if (longest > b.r * 1.69) b.fontSize *= b.r * 1.69 / longest;
    }
    hovered = null; grabbed = null; drag = null; accumulator = 0;
  }
  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h || (w === width && h === height && dpr === Math.min(devicePixelRatio || 1,1.5))) return;
    width = w; height = h; dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`; canvas.style.height = `${height}px`;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    resetBubbles(); loop.invalidate();
  }

  function drawBubble(b) {
    const active = b === hovered || b === grabbed;
    ctx.beginPath(); ctx.arc(b.x,b.y,b.r,0,Math.PI*2);
    ctx.fillStyle = active ? '#263b4c' : '#142433'; ctx.fill();
    ctx.strokeStyle = b.color; ctx.globalAlpha = active ? 1 : .7;
    ctx.lineWidth = active ? 2.5 : 1.3; ctx.stroke(); ctx.globalAlpha = 1;
    // A small inner highlight conveys a marble without per-frame gradients or filters.
    ctx.beginPath(); ctx.arc(b.x-b.r*.21,b.y-b.r*.23,b.r*.54,Math.PI*1.08,Math.PI*1.48);
    ctx.strokeStyle = b.color; ctx.globalAlpha = .30; ctx.lineWidth = 1.3; ctx.stroke(); ctx.globalAlpha = 1;
    ctx.fillStyle = '#f2f6fc'; ctx.font = `600 ${b.fontSize}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const lineHeight = b.fontSize * 1.25;
    b.lines.forEach((line,i) => ctx.fillText(line,b.x,b.y+(i-(b.lines.length-1)/2)*lineHeight));
  }
  function frame(dt) {
    if (!width || !height) return false;
    if (running || grabbed) {
      accumulator += dt;
      let steps = 0;
      while (accumulator >= step && steps < 5) {
        stepBubbles(bubbles,width,height,step,grabbed); accumulator -= step; steps++;
      }
      if (steps === 5) accumulator = Math.min(accumulator,step);
    } else accumulator = 0;
    ctx.clearRect(0,0,width,height);
    for (const b of bubbles) drawBubble(b);
    return running || grabbed !== null;
  }
  const loop = createFrameLoop(frame);
  const updatePause = () => { pause.textContent = running ? 'Pause' : 'Play'; pause.setAttribute('aria-pressed',String(!running)); loop.invalidate(); };
  observeVisibility(container,loop);
  new ResizeObserver(resize).observe(container);
  resize();
  pause.addEventListener('click', () => { running = !running; updatePause(); });
  reset.addEventListener('click', () => { resetBubbles(); loop.invalidate(); });
  reducedMotion.addEventListener('change', e => { if (e.matches) { running = false; updatePause(); } });

  function find(x,y) {
    return bubbles.slice().reverse().find(b => (b.x-x)**2+(b.y-y)**2 <= b.r*b.r) || null;
  }
  function point(event) { const rect=canvas.getBoundingClientRect(); return { x:event.clientX-rect.left, y:event.clientY-rect.top }; }
  canvas.addEventListener('pointermove', e => {
    if (!e.isPrimary) return;
    const p = point(e);
    if (grabbed && drag?.id === e.pointerId) {
      const elapsed = Math.max(.016,(e.timeStamp-drag.time)/1000);
      const x = clamp(p.x+drag.ox, grabbed.r, width-grabbed.r), y = clamp(p.y+drag.oy, grabbed.r, height-grabbed.r);
      grabbed.vx = clamp((x-grabbed.x)/elapsed,-220,220); grabbed.vy = clamp((y-grabbed.y)/elapsed,-220,220);
      grabbed.x=x; grabbed.y=y; drag.time=e.timeStamp; loop.invalidate();
    } else {
      const next=find(p.x,p.y);
      if (next!==hovered) { hovered=next; canvas.style.cursor=hovered?'grab':'default'; loop.invalidate(); }
    }
  });
  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button!==0) return;
    const p=point(e); grabbed=find(p.x,p.y);
    if (!grabbed) return;
    hovered=grabbed; drag={id:e.pointerId,ox:grabbed.x-p.x,oy:grabbed.y-p.y,time:e.timeStamp};
    grabbed.vx=0; grabbed.vy=0; canvas.setPointerCapture(e.pointerId); canvas.style.cursor='grabbing'; loop.invalidate();
  });
  const release = e => {
    if (drag?.id!==e.pointerId) return;
    if (e.type !== 'pointerup' || e.timeStamp-drag.time>100) { grabbed.vx=0; grabbed.vy=0; }
    drag=null; grabbed=null; canvas.style.cursor='grab'; loop.invalidate();
  };
  ['pointerup','pointercancel','lostpointercapture'].forEach(event=>canvas.addEventListener(event,release));
  canvas.addEventListener('pointerleave', () => { if (!grabbed) { hovered=null; loop.invalidate(); } });
  control.hidden=false; fallback.classList.add('skills-list-accessible'); updatePause();
}
