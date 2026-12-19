// Shared timing and physics helpers; no rendering or network dependencies.
export const TAU = Math.PI * 2;
export const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
export function solveKepler(mean, eccentricity) {
  const m = ((mean % TAU) + TAU) % TAU;
  let e = m;
  for (let i = 0; i < 6; i++) {
    const correction = (e - eccentricity * Math.sin(e) - m) /
      (1 - eccentricity * Math.cos(e));
    e -= correction;
    if (Math.abs(correction) < 1e-9) break;
  }
  return e;
}
export function orbitalPosition(a, eccentricity, mean) {
  const e = solveKepler(mean, eccentricity);
  return [a * (Math.cos(e) - eccentricity), a * Math.sqrt(1 - eccentricity ** 2) * Math.sin(e)];
}

// The first portion of ordinary wheel scrolling belongs to the solar camera.
// Once the camera has reached its outer boundary, the browser resumes page scrolling.
export function shouldZoomWheel(pageY, delta, target, current, maximum, modified = false) {
  if (pageY > 3 || !delta || modified) return false;
  return !(delta > 0 && target >= maximum - .1 && current >= maximum - 4);
}

// A single outstanding animation frame. Inactive/offscreen simulations do no work.
export function createFrameLoop(frame, raf = cb => requestAnimationFrame(cb), caf = id => cancelAnimationFrame(id)) {
  let visible = false, pending = null, last = null;
  function invalidate() {
    if (visible && pending === null) pending = raf(tick);
  }
  function tick(now) {
    pending = null;
    if (!visible) return;
    const elapsed = last === null ? 1 / 60 : clamp((now - last) / 1000, 0, 0.05);
    last = now;
    if (frame(elapsed, now)) invalidate();
    else if (pending === null) last = null;
  }
  function setVisible(value) {
    if (visible === value) return;
    visible = value;
    if (visible) invalidate();
    else {
      if (pending !== null) caf(pending);
      pending = null;
      last = null;
    }
  }
  return { invalidate, setVisible };
}

export function observeVisibility(element, loop) {
  let intersecting = false;
  const sync = () => loop.setVisible(intersecting && !document.hidden && element.clientWidth > 0);
  const observer = new IntersectionObserver(([entry]) => {
    intersecting = entry.isIntersecting;
    sync();
  }, { threshold: 0 });
  observer.observe(element);
  document.addEventListener('visibilitychange', sync);
  return sync;
}

export function bubbleLayout(width, height, count) {
  // Choose the largest radius that fits a centered initial grid.
  let best = { radius: 0, cols: 1, rows: count };
  for (let cols = 1; cols <= count; cols++) {
    const rows = Math.ceil(count / cols);
    const radius = Math.min(60, (width - 24) / (2.34 * cols + .85), (height - 24) / (2.25 * rows));
    if (radius > best.radius) best = { radius, cols, rows };
  }
  const { radius, cols, rows } = best;
  const spacing = radius * 2.25;
  const positions = Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / cols), col = i % cols;
    const rowCount = Math.min(cols, count - row * cols);
    return { x: width / 2 + (col - (rowCount - 1) / 2) * spacing,
      y: height / 2 + (row - (rows - 1) / 2) * spacing };
  });
  return { radius: Math.max(1, radius), positions };
}

// Equal-mass circle collisions, elastic impulses and soft attraction to center.
// dt is a fixed step in seconds. The grabbed bubble acts as a kinematic body.
export function stepBubbles(bubbles, width, height, dt, grabbed = null) {
  for (const b of bubbles) {
    if (b === grabbed) continue;
    const dx = width / 2 - b.x, dy = height / 2 - b.y;
    b.vx = clamp((b.vx + dx * .10 * dt) * Math.exp(-.23 * dt), -220, 220);
    b.vy = clamp((b.vy + dy * .10 * dt) * Math.exp(-.23 * dt), -220, 220);
    b.x += b.vx * dt; b.y += b.vy * dt;
  }
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < bubbles.length; i++) for (let j = i + 1; j < bubbles.length; j++) {
      const a = bubbles[i], b = bubbles[j], min = a.r + b.r + 3;
      let dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2);
      if (d < 1e-6) { dx = 1; dy = 0; }
      else { dx /= d; dy /= d; }
      const wa = a === grabbed ? 0 : 1, wb = b === grabbed ? 0 : 1, total = wa + wb;
      if (!total) continue;
      const overlap = (min - d) / total;
      a.x -= dx * overlap * wa; a.y -= dy * overlap * wa;
      b.x += dx * overlap * wb; b.y += dy * overlap * wb;
      const relative = (b.vx - a.vx) * dx + (b.vy - a.vy) * dy;
      if (relative < 0) {
        const impulse = -1.72 * relative / total;
        a.vx -= dx * impulse * wa; a.vy -= dy * impulse * wa;
        b.vx += dx * impulse * wb; b.vy += dy * impulse * wb;
      }
    }
    for (const b of bubbles) {
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * .75; }
      if (b.x > width - b.r) { b.x = width - b.r; b.vx = -Math.abs(b.vx) * .75; }
      if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy) * .75; }
      if (b.y > height - b.r) { b.y = height - b.r; b.vy = -Math.abs(b.vy) * .75; }
    }
  }
}
