import * as THREE from './libs/three/three.js-master/three.js-master/build/three.module.min.js';
import { TAU, clamp, orbitalPosition, createFrameLoop, observeVisibility } from './simulation-core.mjs';

const container = document.querySelector('#solar-system');
const controls = document.querySelector('#solar-controls');
const status = document.querySelector('#solar-status');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// Approximate orbital elements and sidereal periods. Distances and radii are
// compressed for readability; this is a Keplerian visualization, not an N-body solver.
const data = [
  // name, display radius, semi-major axis, Earth years, eccentricity, orbit tilt, axial tilt, rotation days, phase, color
  ['Sun',      7.5, 0,   0,      0,     0,    7.25,  25.4,  0,    0xffa430],
  ['Mercury',  1.2, 15,  .241,   .2056, 7.00, .03,   58.6,  2.8,  0xaaa49f],
  ['Venus',    1.7, 23,  .615,   .0068, 3.39, 177.4, 243,   1.65, 0xe8c486],
  ['Earth',    2.0, 32,  1,      .0167, 0,    23.44, .997,  3.30, 0x589eda],
  ['Mars',     1.4, 42,  1.881,  .0934, 1.85, 25.19, 1.026, 4.55, 0xcf7955],
  ['Jupiter',  5.3, 56,  11.86,  .0489, 1.31, 3.13,  .414,  5.35, 0xc7a88b],
  ['Saturn',   4.5, 73,  29.46,  .0565, 2.49, 26.73, .444,  1.8,  0xe7d2a0],
  ['Uranus',   3.0, 90, 84.01,  .0457, .77,  97.77, .718,  2.8, 0xa1dfe3],
  ['Neptune',  3.0, 108, 164.8,  .0113, 1.77, 28.32, .671,  3.90, 0x5c83ce],
];

if (container && controls && status) {
  const start = () => {
    try { init(); }
    catch (error) {
      console.warn('Solar system unavailable:', error);
      status.hidden = false;
      status.textContent = '3D view unavailable on this device. Scroll down to explore the portfolio.';
    }
  };
  if (container.clientWidth > 0) start();
  else {
    const waitForSize = new ResizeObserver(() => {
      if (container.clientWidth > 0) { waitForSize.disconnect(); start(); }
    });
    waitForSize.observe(container);
  }
}

function init() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050912);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'default' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.setAttribute('aria-label', 'Interactive three-dimensional solar system');
  renderer.domElement.tabIndex = 0;
  container.prepend(renderer.domElement);
  const camera = new THREE.PerspectiveCamera(52, 1, .1, 2000);
  scene.add(new THREE.AmbientLight(0xb6c8ec, .58));
  const sunlight = new THREE.PointLight(0xfff2d9, 2.1, 0, 0);
  scene.add(sunlight);

  // One deterministic, inexpensive star layer replaces the 26.5 MB cube map.
  let seed = 2839;
  function random() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
  const starPositions = [], starColors = [];
  for (let i = 0; i < 2300; i++) {
    const y = random() * 2 - 1, angle = random() * TAU, r = 850 + random() * 100;
    const horizontal = Math.sqrt(1 - y * y);
    starPositions.push(r * horizontal * Math.cos(angle), r * y, r * horizontal * Math.sin(angle));
    const brightness = .22 + .68 * random() ** 2;
    starColors.push(brightness * .86, brightness * .94, brightness);
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
  starGeometry.setAttribute('color', new THREE.Float32BufferAttribute(starColors, 3));
  scene.add(new THREE.Points(starGeometry, new THREE.PointsMaterial({ size: 1.4, sizeAttenuation: false, vertexColors: true, depthWrite: false })));

  const sphere = new THREE.SphereGeometry(1, 40, 24);
  const textures = new THREE.TextureLoader();
  const labelLayer = document.querySelector('#solar-labels');
  let loop;
  const bodies = data.map(([name, radius, a, period, eccentricity, inclination, tilt, rotation, phase, color], index) => {
    const orbitGroup = new THREE.Group();
    orbitGroup.rotation.z = THREE.MathUtils.degToRad(inclination);
    scene.add(orbitGroup);
    const position = new THREE.Group(); orbitGroup.add(position);
    const axis = new THREE.Group(); axis.rotation.z = THREE.MathUtils.degToRad(tilt); position.add(axis);
    const material = index === 0 ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshLambertMaterial({ color });
    const mesh = new THREE.Mesh(sphere, material); mesh.scale.setScalar(radius); axis.add(mesh);
    textures.load(`simulation-assets/${name.toLowerCase()}.webp`, (texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      material.map = texture; material.color.set(0xffffff); material.needsUpdate = true;
      loop?.invalidate();
    }, undefined, () => { /* Colored spheres remain usable if an image fails. */ });
    if (a) {
      const vertices = [];
      for (let k = 0; k < 128; k++) {
        const e = k / 128 * TAU;
        vertices.push(a * (Math.cos(e) - eccentricity), 0, a * Math.sqrt(1 - eccentricity ** 2) * Math.sin(e));
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
      orbitGroup.add(new THREE.LineLoop(geometry, new THREE.LineBasicMaterial({ color: 0x718cb7, transparent: true, opacity: .34 })));
    }
    if (name === 'Saturn') {
      // Rings are geometric bands rather than a costly imported multi-material model.
      [[1.23,1.54,0xc1ac87,.5],[1.56,1.88,0xd8c7a5,.82],[1.93,2.14,0x9f917d,.5],[2.19,2.36,0xe8d4a7,.58]].forEach(([inner, outer, tint, opacity]) => {
        const ring = new THREE.Mesh(new THREE.RingGeometry(radius * inner, radius * outer, 96),
          new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }));
        ring.rotation.x = -Math.PI / 2; axis.add(ring);
      });
    }
    const label = document.createElement('span'); label.textContent = name; label.className = 'solar-planet-label';
    labelLayer.appendChild(label);
    return { name, radius, a, period, eccentricity, phase, rotation, position, mesh, label };
  });

  // Small additive solar halo. No full-screen bloom pass or postprocessing.
  const glowCanvas = document.createElement('canvas'); glowCanvas.width = glowCanvas.height = 128;
  const glowCtx = glowCanvas.getContext('2d');
  if (glowCtx) {
    const g = glowCtx.createRadialGradient(64,64,15,64,64,64);
    g.addColorStop(0,'rgba(255,175,53,.42)'); g.addColorStop(.36,'rgba(255,146,30,.30)');
    g.addColorStop(.72,'rgba(255,88,15,.07)'); g.addColorStop(1,'rgba(255,88,15,0)');
    glowCtx.fillStyle = g; glowCtx.fillRect(0,0,128,128);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(glowCanvas), transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending })); glow.scale.set(36,36,1); scene.add(glow);
  }

  const canvas = renderer.domElement;
  const focus = document.querySelector('#solar-focus');
  const play = document.querySelector('#solar-play');
  const rate = document.querySelector('#solar-rate');
  const rateValue = document.querySelector('#solar-rate-value');
  const caption = document.querySelector('#solar-focus-detail');
  const labelsToggle = document.querySelector('#solar-show-labels');
  let days = 0, speed = Number(rate.value), playing = !reducedMotion.matches;
  const home = { radius: 258, theta: .82, phi: .85 };
  let radius = home.radius, theta = home.theta, phi = home.phi;
  let targetRadius = radius, targetTheta = theta, targetPhi = phi;
  let selected = -1, width = 0, height = 0, quality = 1, poorFrames = 0, contextLost = false;
  let safeTop = 110, safeBottom = 0, autoHome = true, homeOffset = 0, focusOffset = 0;
  let lastPointer = null;
  const center = new THREE.Vector3(), destination = new THREE.Vector3(), temp = new THREE.Vector3();
  const world = new THREE.Vector3(), cameraSpace = new THREE.Vector3();

  function resize() {
    width = container.clientWidth; height = container.clientHeight;
    if (!width || !height) return;
    // Bound physical pixels on high-DPI or ultrawide displays.
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(2200000 / (width * height))) * quality;
    renderer.setPixelRatio(dpr); renderer.setSize(width, height, false);
    // Fit the initial orbit view between the real heading and control panel,
    // instead of letting the foreground planets disappear behind the controls.
    const bounds = container.getBoundingClientRect();
    const top = document.querySelector('#portfolio-hero header').getBoundingClientRect();
    const bottom = document.querySelector('.solar-bottom').getBoundingClientRect();
    safeTop = Math.max(12, top.bottom - bounds.top + 10);
    safeBottom = Math.min(height - 22, Math.max(safeTop + 220, bottom.top - bounds.top + 24));
    focusOffset = height / 2 - (safeTop + safeBottom) / 2;
    camera.setViewOffset(width, height, 0, 0, width, height);
    const fit = new THREE.Vector3();
    for (let candidate = 215; candidate <= 700; candidate *= 1.07) {
      camera.position.set(candidate * Math.sin(home.theta) * Math.cos(home.phi),
        candidate * Math.cos(home.theta), candidate * Math.sin(home.theta) * Math.sin(home.phi));
      camera.lookAt(0,0,0); camera.updateMatrixWorld();
      let minY = Infinity, maxY = -Infinity, fitsWidth = true;
      for (let i = 0; i < 48; i++) {
        const angle = i * TAU / 48;
        // Conservative envelope includes Neptune's orbit and planetary radii.
        fit.set(116 * Math.cos(angle), 0, 116 * Math.sin(angle)).project(camera);
        const x = (fit.x+1)*width/2, y = (1-fit.y)*height/2;
        minY = Math.min(minY, y); maxY = Math.max(maxY, y);
        if (x < 22 || x > width-22) fitsWidth = false;
      }
      home.radius = candidate;
      homeOffset = (minY + maxY) / 2 - (safeTop + safeBottom - 15) / 2;
      if (fitsWidth && maxY - minY <= safeBottom - safeTop - 20) break;
    }
    camera.setViewOffset(width, height, 0, selected < 0 ? homeOffset : focusOffset, width, height);
    if (selected < 0 && autoHome) targetRadius = home.radius;
    loop?.invalidate();
  }
  function updateBodies() {
    for (const body of bodies) {
      if (body.a) {
        const [x,z] = orbitalPosition(body.a, body.eccentricity, body.phase + TAU * days / (365.25 * body.period));
        body.position.position.set(x, 0, z);
      }
      body.mesh.rotation.y = ((days / body.rotation) % 1) * TAU;
    }
    scene.updateMatrixWorld(true);
  }
  function renderLabels() {
    const positioned = [];
    for (const body of bodies) {
      if (!labelsToggle.checked) { body.label.hidden = true; continue; }
      body.position.getWorldPosition(world);
      cameraSpace.copy(world).applyMatrix4(camera.matrixWorldInverse);
      temp.copy(world).project(camera);
      const x = (temp.x + 1) * width / 2, y = (1 - temp.y) * height / 2;
      const projectedRadius = body.radius * height / (2 * Math.tan(camera.fov * Math.PI / 360) * Math.max(1,-cameraSpace.z));
      const labelY = y + projectedRadius + 9;
      const blocked = positioned.some(([px,py]) => Math.abs(px - x) < 65 && Math.abs(py - labelY) < 19);
      body.label.hidden = cameraSpace.z >= 0 || temp.z > 1 || x < 35 || x > width - 35 || labelY < safeTop || labelY > safeBottom - 10 || blocked;
      if (!body.label.hidden) {
        body.label.style.transform = `translate(${Math.round(x)}px,${Math.round(labelY)}px) translateX(-50%)`;
        positioned.push([x,labelY]);
      }
    }
  }
  function frame(dt, now) {
    if (contextLost || !width || !height) return false;
    if (playing) days += dt * speed;
    updateBodies();
    if (selected >= 0) bodies[selected].position.getWorldPosition(destination);
    else destination.set(0,0,0);
    const ease = 1 - Math.exp(-11 * dt);
    radius += (targetRadius - radius) * ease;
    theta += (targetTheta - theta) * ease;
    phi += (targetPhi - phi) * ease;
    center.lerp(destination, ease);
    camera.position.set(center.x + radius * Math.sin(theta) * Math.cos(phi), center.y + radius * Math.cos(theta), center.z + radius * Math.sin(theta) * Math.sin(phi));
    camera.lookAt(center); camera.updateMatrixWorld();
    renderer.render(scene,camera); renderLabels();
    if (playing && dt > .024) poorFrames++; else poorFrames = Math.max(0,poorFrames-2);
    if (poorFrames > 60 && quality > .65) { quality = Math.max(.65,quality-.15); poorFrames = 0; resize(); }
    return playing || Math.abs(targetRadius-radius) + Math.abs(targetTheta-theta) + Math.abs(targetPhi-phi) > .002 || center.distanceToSquared(destination) > .0001;
  }
  loop = createFrameLoop(frame);
  observeVisibility(container,loop);
  new ResizeObserver(resize).observe(container);
  resize();

  const updatePlay = () => { play.textContent = playing ? 'Pause' : 'Play'; play.setAttribute('aria-pressed', String(!playing)); loop.invalidate(); };
  function setFocus(index) {
    selected = index;
    focus.value = String(index);
    if (index < 0) { autoHome = true; targetRadius = home.radius; targetTheta = home.theta; targetPhi = home.phi; caption.textContent = 'All eight planets · sizes and distances not to scale'; }
    else {
      const b = bodies[index]; targetRadius = Math.max(8, b.radius * (b.name === 'Saturn' ? 7.8 : 5.8));
      caption.textContent = b.period ? `${b.name} · orbital period ${b.period} Earth years` : 'Sun · center of the solar system';
    }
    if (width && height) camera.setViewOffset(width, height, 0, index < 0 ? homeOffset : focusOffset, width, height);
    loop.invalidate();
  }
  function zoom(multiplier) { autoHome = false; targetRadius = clamp(targetRadius * multiplier, selected < 0 ? 12 : bodies[selected].radius * 2.8, Math.max(430, home.radius * 1.35)); loop.invalidate(); }
  focus.addEventListener('change', () => setFocus(Number(focus.value)));
  play.addEventListener('click', () => { playing = !playing; updatePlay(); });
  rate.addEventListener('input', () => { speed = Number(rate.value); rateValue.value = `${speed} days/s`; loop.invalidate(); });
  labelsToggle.addEventListener('change', () => loop.invalidate());
  document.querySelector('#solar-reset').addEventListener('click', () => { days = 0; setFocus(-1); });
  document.querySelector('#solar-zoom-in').addEventListener('click', () => zoom(.8));
  document.querySelector('#solar-zoom-out').addEventListener('click', () => zoom(1.25));
  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    lastPointer = { id:e.pointerId, x:e.clientX, y:e.clientY }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('dragging');
  });
  canvas.addEventListener('pointermove', e => {
    if (!lastPointer || lastPointer.id !== e.pointerId) return;
    autoHome = false;
    targetPhi -= (e.clientX-lastPointer.x)*.006;
    targetTheta = clamp(targetTheta + (e.clientY-lastPointer.y)*.006,.12,Math.PI-.12);
    lastPointer.x=e.clientX; lastPointer.y=e.clientY; loop.invalidate();
  });
  const endDrag = e => { if (lastPointer?.id === e.pointerId) { lastPointer=null; canvas.classList.remove('dragging'); } };
  ['pointerup','pointercancel','lostpointercapture'].forEach(event => canvas.addEventListener(event,endDrag));
  canvas.addEventListener('wheel', e => { if (e.shiftKey) { e.preventDefault(); zoom(Math.exp(clamp(e.deltaY,-180,180)*.003)); } }, { passive:false });
  canvas.addEventListener('keydown', e => {
    const key=e.key;
    if (key === 'ArrowLeft') targetPhi += .12;
    else if (key === 'ArrowRight') targetPhi -= .12;
    else if (key === 'ArrowUp') targetTheta=clamp(targetTheta-.12,.12,Math.PI-.12);
    else if (key === 'ArrowDown') targetTheta=clamp(targetTheta+.12,.12,Math.PI-.12);
    else if (key === '+' || key === '=') zoom(.85);
    else if (key === '-') zoom(1.18);
    else return;
    autoHome = false; e.preventDefault(); loop.invalidate();
  });
  reducedMotion.addEventListener('change', e => { if (e.matches) { playing = false; updatePlay(); } });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); contextLost = true; status.hidden = false; status.textContent = 'Graphics context interrupted. Waiting for recovery…'; });
  canvas.addEventListener('webglcontextrestored', () => { contextLost = false; status.hidden = true; loop.invalidate(); });
  updatePlay(); controls.hidden=false; status.hidden=true; resize(); setFocus(-1);
}
