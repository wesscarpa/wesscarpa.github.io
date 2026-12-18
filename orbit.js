/* A dependency-free orbital renderer: projected 3D coordinates, not prerecorded
   animation. Sizes, distances, and time are deliberately compressed. */
(() => {
  'use strict';
  const canvas = document.getElementById('orbit-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;
  const $ = (id) => document.getElementById(id);
  const play = $('orbit-play'), speed = $('orbit-speed'), zoom = $('orbit-zoom');
  const reset = $('orbit-reset'), planetsUI = $('orbit-planets');
  const name = $('orbit-name'), detail = $('orbit-detail');
  const bodies = [
    { name: 'Mercury', r: 44, size: 3.4, time: 0.24, days: '88 days', color: '#bcb9b0', dark: '#534f4e', initial: 3.9 },
    { name: 'Venus', r: 66, size: 6, time: 0.62, days: '225 days', color: '#ecc694', dark: '#826b50', initial: 1.9 },
    { name: 'Earth', r: 90, size: 7, time: 1, days: '365 days', color: '#73b9f4', dark: '#25466e', initial: 4.6 },
    { name: 'Mars', r: 117, size: 5, time: 1.88, days: '687 days', color: '#df8d68', dark: '#863b34', initial: 0.7 },
    { name: 'Jupiter', r: 153, size: 15, time: 11.86, days: '11.9 years', color: '#f2d4b5', dark: '#9d674f', initial: 3.3 },
    { name: 'Saturn', r: 195, size: 12, time: 29.46, days: '29.5 years', color: '#f0d5a9', dark: '#957b59', initial: 5.45 },
    { name: 'Uranus', r: 232, size: 9, time: 84, days: '84 years', color: '#9cdbdb', dark: '#396b83', initial: 2.8 },
    { name: 'Neptune', r: 267, size: 8.7, time: 164.8, days: '165 years', color: '#779cf2', dark: '#39428b', initial: 0.85 },
  ];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let pitch = 0.70, yaw = -0.30, elapsed = 0, selected = 5, playing = !motion.matches;
  let width = 0, height = 0, retina = 1, visible = true, raf = 0, previous = 0, drag = null;
  let coordinates = [];
  const TAU = Math.PI * 2;
  let seed = 1634;
  function rand() { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; }
  const stars = Array.from({length: 155}, () => ({x:rand(), y:rand(), r: .25 + rand() * 1.05, a:.12 + rand() * .45}));
  function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }
  function position(r, angle) { return [r * Math.cos(angle), 0, r * Math.sin(angle)]; }
  function project(p) {
    const c = Math.cos(yaw), s = Math.sin(yaw), cv = Math.cos(pitch), sv = Math.sin(pitch);
    const x = p[0] * c - p[2] * s, z = p[0] * s + p[2] * c;
    const y = p[1] * cv - z * sv, depth = p[1] * sv + z * cv;
    const perspective = 850 / (850 - depth);
    const scale = Math.min(width / 650, height / 470) * Number(zoom.value);
    return { x: width * .5 + x * perspective * scale, y: height * .5 + y * perspective * scale, z: depth, scale: perspective * scale };
  }
  function path(points) {
    ctx.beginPath();
    points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  }
  function orbitRing(r, color, dash = []) {
    const pts = Array.from({ length: 101 }, (_, i) => project(position(r, i / 100 * TAU)));
    path(pts);
    ctx.strokeStyle = color; ctx.lineWidth = .8;
    ctx.setLineDash(dash); ctx.stroke(); ctx.setLineDash([]);
  }
  function sphere(p, body, isSun = false) {
    const r = Math.max(2.1, body.size * p.scale);
    ctx.save();
    if (isSun) {
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.6);
      glow.addColorStop(0, '#ffc77980'); glow.addColorStop(.25, '#e78c3f30'); glow.addColorStop(1, '#e78c3f00');
      ctx.fillStyle = glow; ctx.fillRect(p.x - r * 4, p.y - r * 4, r * 8, r * 8);
    }
    // Saturn's rings are a 3D annulus, split by depth so the globe occludes them.
    const ringSegments = (foreground) => {
      if (body.name !== 'Saturn') return;
      const center = body.world;
      for (const [lo, hi, color] of [[1.32, 1.54, '#bd9f72af'], [1.63, 1.99, '#edcfa5b0'], [2.03, 2.32, '#a79571a0']]) {
        const segments = 48;
        for (let a = 0; a < segments; a++) {
          const t = TAU * a / segments, u = TAU * (a + 1) / segments;
          const point = (radius, angle) => project([center[0] + radius * body.size * Math.cos(angle), radius * body.size * .12 * Math.sin(angle), center[2] + radius * body.size * Math.sin(angle)]);
          const outer = point(hi, t), inner = point(lo, t), outer2 = point(hi, u), inner2 = point(lo, u);
          if (((outer.z + outer2.z) / 2 > p.z) !== foreground) continue;
          path([outer, outer2, inner2, inner]); ctx.closePath(); ctx.fillStyle = color; ctx.fill();
        }
      }
    };
    ringSegments(false);
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU);
    const gradient = ctx.createRadialGradient(p.x - r * .36, p.y - r * .5, r * .03, p.x + r * .17, p.y + r * .17, r * 1.1);
    gradient.addColorStop(0, isSun ? '#fff9ce' : '#f1f6ff');
    gradient.addColorStop(.28, body.color); gradient.addColorStop(.72, body.color); gradient.addColorStop(1, body.dark);
    ctx.fillStyle = gradient; ctx.fill();
    if (body.name === 'Jupiter' || body.name === 'Saturn') {
      ctx.save(); ctx.clip(); ctx.rotate(0);
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath(); ctx.ellipse(p.x, p.y + i * r * .34, r * .99, r * .13, -.15, 0, TAU);
        ctx.fillStyle = i % 2 ? '#af785353' : '#fff1d238'; ctx.fill();
      }
      ctx.restore();
    }
    if (body.name === 'Earth') {
      ctx.save(); ctx.clip(); ctx.fillStyle = '#91bca7aa';
      ctx.beginPath(); ctx.ellipse(p.x-r*.19,p.y-r*.13,r*.32,r*.45,-.4,0,TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(p.x+r*.49,p.y+r*.25,r*.29,r*.37,.8,0,TAU); ctx.fill();
      ctx.restore();
    }
    ringSegments(true); ctx.restore();
    if (!isSun) return r;
    ctx.font = '10px ui-monospace, monospace'; ctx.fillStyle = '#ecd7a7a0'; ctx.textAlign = 'center';
    ctx.fillText('SUN', p.x, p.y + r + 16);
    return r;
  }
  function draw() {
    if (!width || !height) return;
    ctx.setTransform(retina, 0, 0, retina, 0, 0);
    const background = ctx.createRadialGradient(width * .52, height * .48, 0, width*.52,height*.48,width*.73);
    background.addColorStop(0, '#16253b'); background.addColorStop(.6, '#101a29'); background.addColorStop(1, '#09111d');
    ctx.fillStyle = background; ctx.fillRect(0, 0, width, height);
    for (const s of stars) {
      ctx.beginPath(); ctx.arc(s.x * width, s.y * height, s.r, 0, TAU);
      ctx.fillStyle = 'rgba(218,231,255,' + s.a + ')'; ctx.fill();
    }
    for (let i = 0; i < bodies.length; i++) orbitRing(bodies[i].r, i === selected ? '#acd9ef9c' : '#b1c5e52f', i === selected ? [] : [2,5]);
    const sun = { name: 'Sun', size: 22, color: '#f5b95c', dark: '#e07031', world: [0,0,0] };
    coordinates = bodies.map((b,i) => {
      const world = position(b.r, b.initial + elapsed / Math.pow(b.time, .45) * .19);
      return {...project(world), body: {...b, world}, index: i};
    });
    const objects = [...coordinates, {...project(sun.world), body: sun, index: -1}].sort((a,b) => a.z - b.z);
    for (const p of objects) {
      const radius = sphere(p, p.body, p.index < 0);
      if (p.index === selected) {
        ctx.beginPath(); ctx.arc(p.x, p.y, radius + 9, 0, TAU);
        ctx.strokeStyle = '#c9efff'; ctx.lineWidth = 1; ctx.setLineDash([4,3]); ctx.stroke(); ctx.setLineDash([]);
        const x = clamp(p.x + radius + 11, 8, width - 79), y = clamp(p.y - radius - 12, 19, height - 15);
        ctx.font = '600 10px ui-monospace, monospace';
        const label = p.body.name.toUpperCase(), tw = ctx.measureText(label).width;
        ctx.fillStyle = '#09101bdc'; ctx.fillRect(x - 3, y - 11, tw + 8, 16);
        ctx.fillStyle = '#d6edf9'; ctx.textAlign = 'left'; ctx.fillText(label, x, y);
      }
    }
    ctx.fillStyle = '#96b0c880'; ctx.font = '10px ui-monospace, monospace'; ctx.textAlign='left';
    ctx.fillText('DRAG TO ROTATE', 18, height - 17);
    ctx.textAlign = 'right'; ctx.fillText('8 BODIES  /  3D PROJECTION', width - 18, height - 17);
  }
  function tick(now) {
    raf = 0;
    if (!visible || document.hidden || !playing) { previous = 0; return; }
    if (previous) elapsed += Math.min(.05, (now - previous) / 1000) * Number(speed.value);
    previous = now; draw(); raf = requestAnimationFrame(tick);
  }
  function schedule() {
    if (playing && visible && !document.hidden && !raf) { previous = 0; raf = requestAnimationFrame(tick); }
    else if ((!playing || !visible || document.hidden) && raf) { cancelAnimationFrame(raf); raf = 0; previous = 0; }
  }
  function setPlaying(value) {
    playing = value; play.textContent = value ? 'Pause' : 'Play';
    play.setAttribute('aria-pressed', String(!value));
    const status = canvas.closest('.orbit-panel')?.querySelector('.orbit-status');
    if (status) status.textContent = value ? 'SIMULATION / LIVE' : 'SIMULATION / PAUSED';
    schedule(); draw();
  }
  function setSelected(index) {
    selected = index; const b = bodies[index];
    name.textContent = b.name; detail.textContent = 'Orbital period · ' + b.days;
    planetsUI.querySelectorAll('button').forEach((button, i) => button.setAttribute('aria-pressed', String(i === selected)));
    draw();
  }
  bodies.forEach((b,i) => {
    const button = document.createElement('button'); button.type = 'button';
    button.className = 'orbit-planet'; button.style.setProperty('--planet', b.color);
    button.textContent = b.name; button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => setSelected(i)); planetsUI.append(button);
  });
  function resize() {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1,rect.width); height = Math.max(1,rect.height);
    retina = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width*retina); canvas.height = Math.round(height*retina); draw();
  }
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener('resize', resize);
  if ('IntersectionObserver' in window) new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting; schedule(); if (visible) draw();
  }, { threshold: 0 }).observe(canvas);
  document.addEventListener('visibilitychange', schedule);
  motion.addEventListener?.('change', (e) => { if (e.matches) setPlaying(false); });
  play.addEventListener('click', () => setPlaying(!playing));
  speed.addEventListener('input', draw); zoom.addEventListener('input', draw);
  reset.addEventListener('click', () => { yaw = -.30; pitch = .70; elapsed = 0; zoom.value = '1'; speed.value = '1'; setSelected(5); });
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, moved: 0, id:e.pointerId };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
    yaw += dx * .012; pitch = clamp(pitch + dy * .009, .12, 1.49); draw();
  });
  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (e.type === 'pointerup' && drag.moved < 7) {
      const rect = canvas.getBoundingClientRect(), x = e.clientX - rect.left, y = e.clientY - rect.top;
      const candidates = coordinates.map(p => ({p, dist:Math.hypot(p.x-x,p.y-y)})).filter(o => o.dist < Math.max(12,o.p.body.size*o.p.scale+8)).sort((a,b) => a.dist-b.dist);
      if (candidates.length) setSelected(candidates[0].p.index);
    }
    drag = null;
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('lostpointercapture', endDrag);
  resize(); setSelected(selected); setPlaying(playing);
})();
