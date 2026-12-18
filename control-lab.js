/* Dependency-free control-system playground. All plots calculated locally. */
(function () {
  "use strict";

  // Unit-step response of H(s) = wn² / (s² + 2*zeta*wn*s + wn²).
  function response(t, zeta, wn) {
    if (Math.abs(zeta - 1) < 1e-7) {
      return 1 - (1 + wn * t) * Math.exp(-wn * t);
    }
    if (zeta < 1) {
      const q = Math.sqrt(1 - zeta * zeta);
      return 1 - Math.exp(-zeta * wn * t) *
        (Math.cos(q * wn * t) + zeta / q * Math.sin(q * wn * t));
    }
    const q = Math.sqrt(zeta * zeta - 1);
    const slow = -wn / (zeta + q);
    const fast = -wn * (zeta + q);
    return 1 + (fast * Math.exp(slow * t) - slow * Math.exp(fast * t)) /
      (slow - fast);
  }

  // Follow the slowest mode for long enough for both monotonic and oscillatory cases.
  function windowSeconds(zeta, wn) {
    const decay = zeta <= 1 ? zeta * wn : wn / (zeta + Math.sqrt(zeta*zeta - 1));
    const horizon = Math.max(8 / wn, 7 / decay);
    const scale = 10 ** Math.floor(Math.log10(horizon));
    return Math.ceil(horizon / scale * 2) * scale / 2;
  }

  function metrics(zeta, wn, end = windowSeconds(zeta, wn)) {
    const count = 2400;
    const dt = end / count;
    let t10, t90, settle = 0;
    let previous = 0;
    for (let i = 1; i <= count; i++) {
      const time = i * dt, current = response(time, zeta, wn);
      if (t10 === undefined && current >= 0.1) {
        t10 = time - dt + dt * (0.1 - previous) / (current - previous);
      }
      if (t90 === undefined && current >= 0.9) {
        t90 = time - dt + dt * (0.9 - previous) / (current - previous);
      }
      if (Math.abs(current - 1) > 0.02) settle = time;
      previous = current;
    }
    return {
      overshoot: zeta < 1 ? 100 * Math.exp(-Math.PI*zeta/Math.sqrt(1-zeta*zeta)) : 0,
      rise: t90 - t10,
      settle: settle === end ? null : settle + dt,
    };
  }

  // Keep the pure math testable without browser APIs.
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { response, windowSeconds, metrics };
    return;
  }

  const root = document.getElementById("control-lab");
  if (!root) return;

  root.innerHTML = `
    <div class="cl-heading">
      <div>
        <h3>Control Systems Sandbox</h3>
        <p>Tune a feedback system and watch its unit-step response change.</p>
      </div>
      <button type="button" class="cl-replay">↻ Replay step</button>
    </div>
    <div class="cl-formula" aria-label="Transfer function: natural frequency squared divided by s squared plus two times damping ratio times natural frequency times s plus natural frequency squared">
      H(s) = <span class="cl-fraction"><span>ωₙ²</span><span>s² + 2ζωₙs + ωₙ²</span></span>
       <span class="cl-system" id="cl-system"></span>
    </div>
    <div class="cl-graph">
      <svg class="cl-plot" viewBox="0 0 600 282" role="img" aria-label="Unit step response graph" aria-describedby="cl-description" preserveAspectRatio="xMidYMid meet">
        <title>Calculated unit step response for selected damping and natural frequency</title>
        <defs>
          <linearGradient id="cl-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#6ee7d2" stop-opacity=".20"/>
            <stop offset="100%" stop-color="#6ee7d2" stop-opacity="0"/>
          </linearGradient>
          <clipPath id="cl-clip"><rect id="cl-reveal" x="46" y="13" width="536" height="220"/></clipPath>
        </defs>
        <g id="cl-grid"></g>
        <rect id="cl-band" x="46" width="536" fill="#8aa4b3" opacity=".12"/>
        <line id="cl-reference" x1="46" x2="582" class="cl-reference"/>
        <g clip-path="url(#cl-clip)">
          <path id="cl-area" fill="url(#cl-fill)"/>
          <path id="cl-line" class="cl-line" fill="none"/>
        </g>
        <text class="cl-axis" text-anchor="middle" x="314" y="278">Time (s)</text>
        <text class="cl-axis" text-anchor="middle" transform="translate(11,124) rotate(-90)">Amplitude</text>
      </svg>
      <div class="cl-legend"><span class="cl-line-key">Step response</span><span class="cl-band-key">±2% settling band</span></div>
    </div>
    <div class="cl-adjust">
      <label for="cl-damping">Damping ratio ζ <output id="cl-damping-value" for="cl-damping">0.50</output></label>
      <input type="range" id="cl-damping" min=".10" max="2" step=".05" value=".50">
      <label for="cl-frequency">Natural frequency ωₙ <output id="cl-frequency-value" for="cl-frequency">3.6 rad/s</output></label>
      <input type="range" id="cl-frequency" min=".5" max="8" step=".1" value="3.6">
    </div>
    <div class="cl-presets" aria-label="Damping presets">
      <button type="button" data-damping="0.20">Oscillatory</button>
      <button type="button" data-damping="0.70">Balanced</button>
      <button type="button" data-damping="1">Critical</button>
      <button type="button" data-damping="1.5">Overdamped</button>
    </div>
    <dl class="cl-metrics" id="cl-description" aria-live="polite">
      <div><dt>Overshoot</dt><dd id="cl-overshoot">—</dd></div>
      <div><dt>Rise (10–90%)</dt><dd id="cl-rise">—</dd></div>
      <div><dt>Settling (2%)</dt><dd id="cl-settle">—</dd></div>
    </dl>
    <p class="cl-foot">Ideal linear second-order model; timing values are numerically estimated.</p>`;

  const el = id => document.getElementById(id);
  const damping = el("cl-damping"), frequency = el("cl-frequency");
  const svgNS = "http://www.w3.org/2000/svg";
  const grid = el("cl-grid"), reveal = el("cl-reveal"), replay = root.querySelector(".cl-replay");
  let animationFrame = 0, updateFrame = 0, playing = false;
  const x = t => 46 + t * 536;

  function svgElement(tag, attrs, content) {
    const element = document.createElementNS(svgNS, tag);
    for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
    if (content !== undefined) element.textContent = content;
    return element;
  }

  function stopReplay() {
    cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    playing = false;
    reveal.setAttribute("width", "536");
    replay.textContent = "↻ Replay step";
  }

  function redraw() {
    updateFrame = 0;
    stopReplay();
    const zeta = +damping.value, wn = +frequency.value;
    const end = windowSeconds(zeta, wn);
    const values = metrics(zeta, wn, end);
    const maxY = values.overshoot > 50 ? 2 : values.overshoot > 25 ? 1.75 : 1.5;
    const y = value => 233 - value / maxY * 220;
    el("cl-damping-value").textContent = zeta.toFixed(2);
    el("cl-frequency-value").textContent = wn.toFixed(1) + " rad/s";
    el("cl-system").textContent = zeta < 1 ? "Underdamped" : zeta > 1 ? "Overdamped" : "Critically damped";
    el("cl-overshoot").textContent = values.overshoot.toFixed(1) + "%";
    el("cl-rise").textContent = values.rise.toFixed(2) + " s";
    el("cl-settle").textContent = values.settle === null ? ">" + end + " s" : values.settle.toFixed(2) + " s";
    root.querySelectorAll(".cl-presets button").forEach(b =>
      b.setAttribute("aria-pressed", String(+b.dataset.damping === zeta))
    );

    grid.replaceChildren();
    for (let i = 0; i <= 5; i++) {
      const tx = x(i/5);
      grid.append(svgElement("line", {x1: tx, x2: tx, y1: 13, y2: 233, class: "cl-gridline"}));
      const tick = i * end / 5;
      grid.append(svgElement("text", {x: tx, y: 251, "text-anchor": "middle", class: "cl-axis"}, Number(tick.toFixed(2))));
    }
    for (let value = 0; value <= maxY + 1e-6; value += .25) {
      const ty = y(value);
      grid.append(svgElement("line", {x1: 46, x2: 582, y1: ty, y2: ty, class: "cl-gridline"}));
      if (Math.round(value * 4) % 2 === 0)
        grid.append(svgElement("text", {x: 38, y: ty + 4, "text-anchor":"end", class: "cl-axis"}, value.toFixed(1)));
    }
    el("cl-reference").setAttribute("y1", y(1));
    el("cl-reference").setAttribute("y2", y(1));
    el("cl-band").setAttribute("y", y(1.02));
    el("cl-band").setAttribute("height", y(.98) - y(1.02));
    let path = "";
    const samples = 600;
    for (let i = 0; i <= samples; i++) {
      const ratio = i / samples;
      path += (i ? "L" : "M") + x(ratio).toFixed(2) + " " + y(response(ratio*end, zeta, wn)).toFixed(2);
    }
    el("cl-line").setAttribute("d", path);
    el("cl-area").setAttribute("d", path + "L582 233L46 233Z");
  }

  function requestRedraw() {
    if (!updateFrame) updateFrame = requestAnimationFrame(redraw);
  }
  damping.addEventListener("input", requestRedraw);
  frequency.addEventListener("input", requestRedraw);
  root.querySelectorAll(".cl-presets button").forEach(b => b.addEventListener("click", () => {
    damping.value = b.dataset.damping;
    redraw();
  }));
  replay.addEventListener("click", () => {
    if (playing) { stopReplay(); return; }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    playing = true;
    replay.textContent = "■ Skip replay";
    reveal.setAttribute("width", "0");
    const start = performance.now();
    const frame = now => {
      const ratio = Math.min(1, (now-start)/1800);
      reveal.setAttribute("width", String(536*ratio));
      if (ratio < 1) animationFrame = requestAnimationFrame(frame);
      else stopReplay();
    };
    animationFrame = requestAnimationFrame(frame);
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) stopReplay(); });
  redraw();
})();
