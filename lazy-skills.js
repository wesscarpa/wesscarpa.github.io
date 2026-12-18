/* Don't compete with the solar system for the initial connection. */
(() => {
  const container = document.getElementById('skills-container');
  if (!container) return;
  const loadScript = src => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src; script.onload = resolve; script.onerror = reject;
    document.head.append(script);
  });
  let started = false;
  const start = async () => {
    if (started) return;
    started = true;
    try {
      await loadScript('https://cdnjs.cloudflare.com/ajax/libs/matter-js/0.19.0/matter.min.js');
      await loadScript('skills.js');
    } catch {
      container.textContent = 'Skills: PCB design, embedded systems, MATLAB, Python, Java, simulation, robotics, physics and electronics.';
    }
  };
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); start(); }
    }, {rootMargin:'300px'});
    observer.observe(container);
  } else start();
})();
