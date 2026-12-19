const crawl = document.getElementById('crawl');
const stage = document.getElementById('stage');
const plane = document.getElementById('plane');
const text = document.getElementById('titlecontent');
const prelude = document.getElementById('crawl-prelude');
const name = document.getElementById('crawl-name');
const readable = document.getElementById('crawl-readable');
const audio = document.getElementById('crawl-soundtrack');
const sound = document.getElementById('crawl-sound-toggle');
const clamp = (v, lo=0, hi=1) => Math.min(hi, Math.max(lo,v));
const ease = t => { t=clamp(t); return t*t*(3-2*t); };

if(crawl&&stage&&plane&&text&&prelude&&name&&readable){
  let pending=false, isReading=false, audioEnabled=false, stageVisible=false, actualProgress=0;
  // The owner can set data-soundtrack to an explicitly licensed audio URL.
  // No media request or playback occurs while the value is empty.
  const track=(crawl.dataset.soundtrack||'').trim();
  if(track&&audio&&sound){
    audio.src=track;sound.hidden=false;
    sound.addEventListener('click',async()=>{
      if(audioEnabled){audioEnabled=false;audio.pause();sound.textContent='Enable soundtrack';return;}
      try{audio.volume=.65;await audio.play();audioEnabled=true;sound.textContent='Mute soundtrack';syncAudio();}
      catch{audioEnabled=false;sound.textContent='Retry soundtrack';}
    });
  }
  function syncAudio(){
    if(!track||!audio||!audioEnabled)return;
    if(document.hidden||!stageVisible||actualProgress>.99||isReading){audio.pause();return;}
    if(audio.paused&&!audio.ended)audio.play().catch(()=>{audioEnabled=false;sound.textContent='Enable soundtrack';});
  }
  if(track){
    new IntersectionObserver(([entry])=>{stageVisible=entry.isIntersecting&&entry.intersectionRatio>.2;syncAudio();},{threshold:[0,.2,.5]}).observe(stage);
    document.addEventListener('visibilitychange',syncAudio);
  }
  function render(){
    pending=false;if(isReading)return;
    const height=stage.clientHeight;
    const distance=Math.max(1,crawl.offsetHeight-height);
    const progress=clamp(-crawl.getBoundingClientRect().top/distance);
    actualProgress=progress;
    // A brief blue prelude, a receding original name title, then the classic tilted yellow text.
    prelude.style.opacity=String(1-ease((progress-.025)/.07));
    const nameT=clamp((progress-.07)/.12);
    name.style.opacity=String(ease((progress-.065)/.024)*(1-ease((progress-.15)/.055)));
    name.style.transform='translate(-50%,-50%) scale('+(1.42*Math.exp(-3.6*nameT)+.04).toFixed(4)+')';
    const t=clamp((progress-.14)/.84);
    const from=plane.offsetHeight+height*.06;
    const to=-text.offsetHeight-height*.27;
    text.style.transform='translate3d(0,'+(from+(to-from)*t).toFixed(2)+'px,0)';
    text.style.opacity=String(ease((progress-.15)/.035)*(1-ease((progress-.96)/.04)));
    syncAudio();
  }
  function schedule(){if(!pending){pending=true;requestAnimationFrame(render);}}
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule,{passive:true});
  new ResizeObserver(schedule).observe(text);
  new ResizeObserver(schedule).observe(stage);
  if(document.fonts)document.fonts.ready.then(schedule);
  readable.addEventListener('click',()=>{
    isReading=!isReading;crawl.classList.toggle('crawl-readable',isReading);
    readable.textContent=isReading?'Return to cinematic crawl':'Read as text';
    readable.setAttribute('aria-pressed',String(isReading));
    crawl.scrollIntoView({block:'start',behavior:'instant'});syncAudio();schedule();
  });
  render();
}
