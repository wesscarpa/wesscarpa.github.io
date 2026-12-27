"use strict";
const $=id=>document.getElementById(id);
const dateKey=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const day=dateKey(), base=Date.UTC(2026,11,23), dayNum=Math.round((Date.parse(day+'T00:00:00Z')-base)/86400000);
const triviaEdition=day==='2026-12-26'||(typeof location!=='undefined'&&new URLSearchParams(location.search).get('trial')==='trivia-2026-12-26');
const trialDay=triviaEdition?'2026-12-26':day;
const daily=triviaEdition?featuredTrivia:challengeGroups.map(g=>g[((dayNum%g.length)+g.length)%g.length]);
const key=triviaEdition?'weighward-v5:trivia-2026-12-26':'weighward-v5:'+day;
const DURATION=20;
let index=0,results=[],mode='intro',practice=false,deadline=0,interval=0,lastTick=-1,angle=0,velocity=0,goalAngle=0,particles=[],scoreAnim=0,dropAt=0;
const savedGet=k=>{try{return localStorage.getItem(k)}catch{return null}};
const savedSet=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
let muted=savedGet('weighward-muted')==='true',audioCtx=null,melodyTimer=null;
const fmt=v=>new Intl.NumberFormat('en-US',{maximumFractionDigits:Math.abs(v)<.1?5:Math.abs(v)<1?3:2}).format(v);
const value=(v,q)=>q.kind==='latitude'?fmt(Math.abs(v))+'° '+(v<0?'S':'N'):fmt(v)+(q.unit?' '+q.unit:'');
// Exact measurements are points; a variable quantity has a plausible interval.
function answerBounds(q,answer) {
  if(Number.isFinite(answer.rangeMin)&&Number.isFinite(answer.rangeMax)&&answer.rangeMin>0&&answer.rangeMax>=answer.rangeMin) return [answer.rangeMin,answer.rangeMax];
  if(q.subject==='WILD WORLD') return [answer.value*0.85,answer.value*1.15]; // provisional playtest band
  return [answer.value,answer.value];
}
function measure(q,answer) {
  const [lo,hi]=answerBounds(q,answer);
  const nearest=Math.min(hi,Math.max(lo,q.value));
  const logError=q.kind==='latitude'?(nearest-q.value)/Math.abs(q.value):Math.log(nearest/q.value),d=Math.abs(logError);
  const points=d<1e-12?1000:Math.min(999,Math.round(1000*Math.exp(-0.5*d-3*d*d)));
  return {points,lo,hi,logError,variable:lo!==hi};
}
const score=(q,answer)=>measure(q,answer).points;
function topChoices(q,additional){const pool=additional?.lookup&&!q.choices.some(x=>AnswerEngine.compact(x.name)===AnswerEngine.compact(additional.name))?[...q.choices,additional]:q.choices;return [...pool].map(x=>({...x,points:score(q,x)})).sort((a,b)=>b.points-a.points||Math.abs(measure(q,a).logError)-Math.abs(measure(q,b).logError)||a.name.localeCompare(b.name)).slice(0,5)}
const total=()=>results.reduce((s,r)=>s+r.points,0);
function match(q,input){const resolved=AnswerEngine.resolveLocal(q,input);return resolved.status==='matched'?resolved.answer:null}
// Original synthesizer, no external media or recognizable tunes.
function unlock(){if(muted)return;try{audioCtx??=new (window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume()}catch(e){}}
function tone(freq,dur=.10,type='square',vol=.04,delay=0){if(muted||!audioCtx)return;const t=audioCtx.currentTime+delay,o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g).connect(audioCtx.destination);o.start(t);o.stop(t+dur+.02)}
const note=n=>440*Math.pow(2,(n-69)/12);
function chime(kind){unlock();if(kind==='start'){[57,60,64,69].forEach((n,i)=>tone(note(n),.18,'triangle',.07,i*.085));tone(110,.4,'sine',.08)}if(kind==='lock'){tone(195,.16,'triangle',.09);tone(392,.12,'square',.025,.07)}if(kind==='tick'){tone(750,.055,'square',.025)}if(kind==='fail'){[55,52,48].forEach((n,i)=>tone(note(n),.18,'triangle',.08,i*.09))}if(kind==='good'){[60,64,67,72].forEach((n,i)=>tone(note(n),.26,'square',.035,i*.11));tone(130,.45,'triangle',.06,.18)}if(kind==='perfect'){[60,64,67,72,76,79,84].forEach((n,i)=>tone(note(n),.28,'square',.035,i*.075));[48,55,60].forEach(n=>tone(note(n),.65,'triangle',.035,.35))}if(kind==='next'){tone(330,.10,'triangle',.045);tone(495,.13,'triangle',.04,.08)}if(kind==='end'){[60,64,67,69,72].forEach((n,i)=>tone(note(n),.4,'triangle',.055,i*.16));tone(130,.9,'sine',.08)}}
function music(){clearInterval(melodyTimer);if(muted)return;let step=0;const melody=[57,64,65,64,60,64,62,59,55,62,64,62,57,60,59,55];melodyTimer=setInterval(()=>{if(mode!=='play'||muted)return;const n=melody[step%melody.length];tone(note(n),.23,'triangle',.012);if(step%4===0)tone(note(n-12),.65,'triangle',.017);step++},345)}
const awakeningAudio=new Audio('awaken.wav');awakeningAudio.preload='auto';awakeningAudio.volume=.9;
function playAwakening(){if(muted)return;awakeningAudio.currentTime=0;awakeningAudio.play().catch(()=>{})}
function showSound(){$('sound').innerHTML='♪ <span>'+(muted?'OFF':'ON')+'</span>';$('sound').setAttribute('aria-pressed',String(!muted))}
$('sound').onclick=()=>{muted=!muted;savedSet('weighward-muted',String(muted));showSound();if(!muted){unlock();chime('next');music()}else{clearInterval(melodyTimer);awakeningAudio.pause()}};
showSound();
function persist(){if(!practice)savedSet(key,JSON.stringify({index,results,mode,deadline,challengeIds:daily.map(x=>x.id)}))}
function pips(){const el=$('pips');el.replaceChildren();for(let i=0;i<daily.length;i++){const d=document.createElement('span');d.className='pip'+(i<results.length?(results[i].points?' done':' miss'):i===index?' current':'');d.title=i<results.length?'Round '+(i+1)+': '+results[i].points:'Round '+(i+1);el.append(d)}}
function changeMode(m){mode=m;for(const n of ['intro','play','reveal','finish'])$(n).hidden=n!==m}
function setTotal(n){$('total').textContent=String(n).padStart(4,'0')}
function showQuestion(){clearChoices();lookupBudget=4000;lookupCache.clear();$('answer').disabled=false;$('skip').disabled=false;const q=daily[index];$('subject').textContent=q.subject;$('question').textContent=q.question;$('leftName').textContent=q.target;$('rightName').textContent='?';$('leftVal').textContent='???';$('rightVal').textContent='???';$('answer').placeholder=q.placeholder;$('answer').value='';$('message').textContent='';$('enterHint').hidden=false;$('flash').classList.remove('show');goalAngle=0;dropAt=0;particles=[];pips();setTotal(total());window.templeFX?.sync(total())}
function resetClock(){clearInterval(interval);document.body.classList.remove('urgent');$('time').textContent=DURATION;$('timebar').style.width='100%';$('timebar').classList.remove('danger')}
function startRound(restore=false){showQuestion();changeMode('play');unlock();if(!restore)deadline=Date.now()+DURATION*1000;lastTick=-1;clearInterval(interval);updateClock();if(mode==='play')interval=setInterval(updateClock,80);if(mode==='play')$('answer').focus({preventScroll:true});music();persist()}
function updateClock(){if(mode!=='play')return;const remaining=Math.max(0,deadline-Date.now()),sec=Math.ceil(remaining/1000);$('time').textContent=String(sec).padStart(2,'0');$('timebar').style.width=(remaining/(DURATION*1000)*100)+'%';$('timebar').classList.toggle('danger',sec<=5);document.body.classList.toggle('urgent',sec<=5);if(sec<=5&&sec>0&&lastTick!==sec)chime('tick');lastTick=sec;if(remaining<=0){lock(null,'time')}}
let pendingChoices=[],lookupBudget=4000,pendingLookup=null;
const lookupCache=new Map();
function clearChoices(){pendingChoices=[];$('answerChoices').hidden=true;$('choiceButtons').replaceChildren()}
function feedback(text){$('message').textContent=text;$('enterHint').hidden=!!text}
function chooseAnswer(x){if(mode!=='play'||pendingLookup)return;if(Date.now()>=deadline){lock(null,'time');return}clearChoices();lock(x,'submitted')}
function showChoices(choices){
  clearChoices();pendingChoices=choices;
  $('answerChoices').hidden=false;
  choices.forEach((x,i)=>{const b=document.createElement('button');b.type='button';b.className='answer-choice';b.textContent=(i+1)+'. '+x.name;b.onclick=()=>chooseAnswer(x);$('choiceButtons').append(b)});
  feedback('Select the intended answer (1–'+choices.length+'), or type a more specific name.');
}
$('answer').oninput=()=>{clearChoices();feedback('')};
$('answer').onkeydown=e=>{if(pendingChoices.length&&/^\d$/.test(e.key)&&Number(e.key)>=1&&Number(e.key)<=pendingChoices.length&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();chooseAnswer(pendingChoices[Number(e.key)-1])}};
function useResolution(result,committed=false){
  if(result.status==='matched'){if(committed)lock(result.answer,'submitted');else chooseAnswer(result.answer);return true}
  if(result.status==='ambiguous'){showChoices(result.choices);return true}
  return false;
}
async function submitAnswer(){
  if(mode!=='play'||pendingLookup)return;
  if(Date.now()>=deadline){lock(null,'time');return}
  const q=daily[index],raw=$('answer').value.trim();
  clearChoices();
  if(!raw){feedback('Enter an answer first.');return}
  const local=AnswerEngine.resolveLocal(q,raw);
  if(useResolution(local))return;
  if(local.status==='excluded'){feedback('Choose something other than the target.');return}
  const cacheKey=AnswerEngine.compact(raw);
  if(lookupCache.has(cacheKey)){
    if(useResolution(lookupCache.get(cacheKey)))return;
    feedback('We could not verify that measurement. Try another.');return;
  }
  if(!q.lookup||lookupBudget<=0){feedback('Not in the verified answer set. Try another.');return}
  // Preserve a valid on-time submission while checking, but cap the total lookup pause.
  const remaining=Math.max(1,deadline-Date.now()),began=performance.now(),controller=new AbortController();
  const cap=Math.min(lookupBudget,3500),thisIndex=index;
  const timeout=setTimeout(()=>controller.abort(),cap);
  pendingLookup=controller;clearInterval(interval);$('answer').disabled=true;$('skip').disabled=true;
  document.body.classList.remove('urgent');feedback('Checking that answer…');
  let result;
  try{result=await AnswerEngine.wikiLookup(q,raw,{signal:controller.signal})}catch{result={status:'unavailable'}}
  finally{clearTimeout(timeout)}
  if(pendingLookup!==controller||mode!=='play'||index!==thisIndex)return;
  pendingLookup=null;lookupBudget=Math.max(0,lookupBudget-Math.ceil(performance.now()-began));
  deadline=Date.now()+remaining;$('answer').disabled=false;$('skip').disabled=false;
  if(result.status==='matched'||result.status==='ambiguous'||result.status==='missing')lookupCache.set(cacheKey,result);
  if(useResolution(result,true)){if(mode==='play'){updateClock();if(mode==='play')interval=setInterval(updateClock,80);persist()}return}
  feedback(result.status==='unavailable'||result.status==='timeout'?'Lookup unavailable. Try another answer.':'We could not verify that measurement. Try another.');
  $('answer').focus({preventScroll:true});$('answer').select();updateClock();if(mode==='play')interval=setInterval(updateClock,80);persist();
}

$('answerForm').onsubmit=e=>{e.preventDefault();void submitAnswer()};
$('skip').onclick=()=>lock(null,'skip');
function lock(x,reason){if(mode!=='play')return;pendingLookup?.abort();pendingLookup=null;clearChoices();$('answer').disabled=false;$('skip').disabled=false;clearInterval(interval);document.body.classList.remove('urgent');const q=daily[index],r={name:x?.name??null,value:x?.value??null,points:x?score(q,x):0,reason,...(x?{answer:{name:x.name,value:x.value,aliases:x.aliases??[],id:x.id,rangeMin:x.rangeMin,rangeMax:x.rangeMax,source:x.source,sourceLabel:x.sourceLabel,lookup:!!x.lookup}}:{})};results.push(r);changeMode('reveal');displayReveal(r,true);persist()}
function displayReveal(r,animate){const q=daily[index];const details=r.value!=null?measure(q,r.answer??{value:r.value,...(q.choices.find(x=>x.name===r.name)||{})}):null;$('leftVal').textContent=value(q.value,q);$('rightName').textContent=r.name??(r.reason==='time'?"Time's up":"No answer");$('rightVal').textContent=r.value!=null?(details.variable?'≈ ':'')+value(r.value,q):'—';goalAngle=details?Math.max(-.36,Math.min(.36,details.logError*.50)):-.30;if(r.value!=null&&Math.abs(goalAngle)<.014)goalAngle=0;const verdict=r.points===1000?'PERFECT BALANCE':r.points>=900?'DIVINE BALANCE':r.points>=700?'WELL WEIGHED':r.points>=400?'CLOSE CALL':r.name?'OFF BALANCE':r.reason==='time'?'TIME IS UP':'TRIAL SKIPPED';$('verdict').textContent=verdict;$('resultText').textContent=details?(details.variable&&details.points===1000?'Within the measurement tolerance':Math.abs(r.value-q.value)<1e-9?'Exact match':fmt(Math.abs(r.value-q.value))+' '+q.unit+' from the reference'):'The scales remain unbalanced.';$('closest').textContent=details?.variable?'Reference band: '+fmt(details.lo)+'–'+value(details.hi,q)+' (approximate).':'Top known answers are revealed at the end of the trial.';if(q.fact){$('closest').textContent=q.fact+' Top known answers are revealed at the end.';if(q.sourceUrl){const a=document.createElement('a');a.textContent='  Source';a.href=q.sourceUrl;a.target='_blank';a.rel='noreferrer noopener';$('closest').append(a)}}if(r.answer?.lookup){const a=document.createElement('a');a.textContent='  Source: Wikidata';a.href=/^https:\/\/www\.wikidata\.org\/wiki\/Q\d+$/.test(r.answer.source)?r.answer.source:'https://www.wikidata.org/';a.target='_blank';a.rel='noreferrer noopener';$('closest').append(a)}$('next').innerHTML=index===daily.length-1?'SEE RESULTS <span>▶</span>':'NEXT TRIAL <span>▶</span>';$('points').textContent='+'+r.points;$('flash').textContent=verdict;pips();const event=window.templeFX?.sync(total(),{animate,roundPoints:r.points});if(event?.awakened)playAwakening();if(animate){dropAt=performance.now();velocity=.055;chime('lock');const start=performance.now(),initial=total()-r.points;cancelAnimationFrame(scoreAnim);const count=now=>{const f=Math.min(1,(now-start)/750);setTotal(Math.round(initial+(total()-initial)*(1-Math.pow(1-f,3))));if(f<1)scoreAnim=requestAnimationFrame(count)};scoreAnim=requestAnimationFrame(count);setTimeout(()=>{if(mode!=='reveal')return;$('flash').classList.add('show');chime(r.points===1000?'perfect':r.points>=700?'good':'fail');if(r.points>=900)for(let i=0;i<35;i++)particles.push({x:240,y:80,vx:(Math.random()-.5)*5,vy:-Math.random()*4-1,life:55+Math.random()*30})},400)}else{$('flash').classList.add('show');setTotal(total())}}
$('start').onclick=()=>{unlock();chime('start');startRound()};
$('next').onclick=()=>{chime('next');cancelAnimationFrame(scoreAnim);$('flash').classList.remove('show');if(index===daily.length-1){finish();return}index++;startRound()};
function renderTopAnswers(){
  const box=$('topAnswers'); box.replaceChildren();
  daily.forEach((q,i)=>{
    const section=document.createElement('details');section.className='top-round';section.open=i===0;
    const summary=document.createElement('summary');
    const title=document.createElement('span');title.textContent='ROUND '+(i+1)+' · '+q.subject;
    const top=document.createElement('span');top.className='top-toggle';top.textContent='TOP 5';
    summary.append(title,top);section.append(summary);
    const context=document.createElement('div');context.className='top-context';context.textContent=q.question+' · '+q.target+': '+value(q.value,q);section.append(context);
    const list=document.createElement('ol');list.className='top-list';
    const ranked=topChoices(q,results[i]?.answer);
    ranked.forEach((x,j)=>{
      const row=document.createElement('li');
      const num=document.createElement('span');num.className='answer-rank';num.textContent=String(j+1).padStart(2,'0');
      const info=document.createElement('div');const name=document.createElement('strong');name.textContent=x.name;const measureText=document.createElement('span');measureText.textContent=((x.rangeMin!==undefined&&x.rangeMax!==undefined&&x.rangeMax!==x.rangeMin)||q.subject==='WILD WORLD'?'≈ ':'')+value(x.value,q);info.append(name,measureText);
      const points=document.createElement('b');points.textContent=x.points.toLocaleString();
      row.append(num,info,points);
      list.append(row)
    });
    // Highlight the player's actual answer for this round, not another round.
    [...list.children].forEach((row,j)=>row.classList.toggle('your-answer',results[i]?.name===ranked[j].name));
    section.append(list);const note=document.createElement('div');note.className='top-source';note.textContent=q.source??'';section.append(note);box.append(section);
  })
}
function finish(animate=true){clearInterval(interval);clearInterval(melodyTimer);resetClock();changeMode('finish');setTotal(total());pips();goalAngle=0;$('flash').classList.remove('show');window.templeFX?.sync(total(),{final:true,animate});$('subject').textContent='TRIAL COMPLETE';$('question').textContent=total()>=4000?'Themis burns with divine fire.':total()>=2750?'Themis has awakened.':'The scales have spoken.';$('finalScore').textContent=fmt(total())+' / 5,000';$('rank').textContent=total()>=4500?'CHAMPION OF THEMIS':total()>=3600?'MASTER OF THE SCALES':total()>=2400?'SEEKER OF BALANCE':'TRIAL SURVIVED';const box=$('results');box.replaceChildren();results.forEach((r,i)=>{const row=document.createElement('div');row.className='result-row';const label=document.createElement('span');label.textContent=daily[i].subject.toLowerCase();const bar=document.createElement('span');bar.className='bar';const fill=document.createElement('i');fill.style.width=r.points/10+'%';bar.append(fill);const pts=document.createElement('b');pts.textContent=r.points;row.append(label,bar,pts);box.append(row)});$('resetInfo').textContent=practice?'Practice scores do not replace your daily trial.':triviaEdition?'Trivia trial · December 26. The regular daily trial opens at midnight New York time.':'A new trial opens at midnight New York time.';renderTopAnswers();if(!practice)persist();if(animate)chime('end')}
$('practice').onclick=()=>{practice=true;index=0;results=[];resetClock();chime('start');startRound()};
$('share').onclick=async()=>{
  const content='SCALAR · '+trialDay+'\n'+results.map(r=>r.points>=900?'🟨':r.points>=700?'🟩':r.points>=400?'🟧':r.points?'🟥':'⬛').join('')+'\n'+total().toLocaleString()+' / 5,000'+(practice?' (practice)':'')+'\n'+new URL(triviaEdition?'?trial=trivia-2026-12-26':'./',location.href).href;
  if(typeof navigator.share==='function'){
    try{await navigator.share({title:'Scalar',text:content});return}catch(e){if(e?.name==='AbortError')return}
  }
  try{await navigator.clipboard.writeText(content);$('share').textContent='COPIED!';setTimeout(()=>$('share').textContent='SHARE SCORE',1500)}
  catch{showModal('SHARE SCORE','<p>Copy your result:</p><textarea readonly rows="5" style="width:100%;font:inherit" id="shareText"></textarea>');$('shareText').value=content;$('shareText').select()}
};
function showModal(title,html){$('modalTitle').textContent=title;$('modalContent').innerHTML=html;$('modal').showModal()}
$('help').onclick=()=>showModal('BALANCE THE SCALES','<p>Name a real thing with a value close to Themis’s choice. You have 20 seconds per round, five trials, 1,000 points each.</p><p>Type your answer and press Enter. Common names, abbreviations, plurals and minor typos are accepted. If a name is ambiguous, choose the intended answer. No hints or values are shown while you guess.</p><p>On supported rounds, a submitted unfamiliar name may be checked against Wikidata. The clock pauses briefly while we look it up.</p>');
$('notes').onclick=()=>showModal('DATA & SCORING','<p>Fixed measurements are scored by relative numerical error. Latitude is scored by signed latitude difference relative to the target, so opposite hemispheres are not treated as equal. Typical magnitudes use a provisional ±15% reference band; a target within the band earns 1,000 points. Outside the band, points = 1,000 × exp(−0.5d − 3d²), where d is the absolute natural log of the nearest plausible value divided by the target. Nonzero errors are capped at 999.</p><p>Country and territory area/population use a frozen 2024 World Bank WDI snapshot (with a few sourced additions). Movie runtimes, heights and representative animal/object sizes and masses are provisional playtest references; versions and individuals vary.</p><p>Submitted names are matched locally first. When a supported film or physical entity is unknown, its submitted name is sent to Wikidata for a source-linked, compatible measurement (including linked Wikimedia imports). No AI invents values. Ambiguous or missing measurements are not scored; lookup can fail or be unavailable. Do not enter personal information.</p><p>Public beta: your daily score and preferences are stored on this device, without a game account. Shared results reveal points, not answers. Top answers rank known catalog entries plus your verified answer, not other players; global competitive rankings are not yet available. Live Wikidata facts may change over time.</p><ul><li><a href="https://data.worldbank.org/indicator/AG.SRF.TOTL.K2" target="_blank" rel="noreferrer">World Bank / FAO: surface area (CC BY 4.0)</a></li><li><a href="https://data.worldbank.org/indicator/SP.POP.TOTL" target="_blank" rel="noreferrer">World Bank: population (CC BY 4.0)</a></li><li><a href="https://www.census.gov/newsroom/press-releases/2025/vintage-2024-popest.html" target="_blank" rel="noreferrer">US Census: 2024 city population estimates</a></li><li><a href="https://www.census.gov/geographies/reference-files/2010/geo/state-area.html" target="_blank" rel="noreferrer">US Census: state areas</a></li><li><a href="https://www.wikidata.org/wiki/Wikidata:Licensing" target="_blank" rel="noreferrer">Wikidata CC0 structured data</a></li><li><a href="https://www.nps.gov/stli/learn/statue-of-liberty-facts.htm" target="_blank" rel="noreferrer">National Park Service: Statue of Liberty</a></li></ul>');
// Fixed resolution, hand-drawn pixel geometry, damped spring scale.
const c=$('scale'),ctx=c.getContext('2d');
const palette={dark:'#3e263b',shadow:'#6d443b',bronze:'#a36b43',gold:'#d79d56',light:'#ffd18a',shine:'#fff1b9'};
function poly(p,fill,stroke,width=1){ctx.beginPath();p.forEach(([x,y],i)=>i?ctx.lineTo(Math.round(x),Math.round(y)):ctx.moveTo(Math.round(x),Math.round(y)));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}}
function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),w,h)}
function line(x1,y1,x2,y2,color,width=1){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(Math.round(x1),Math.round(y1));ctx.lineTo(Math.round(x2),Math.round(y2));ctx.stroke()}
function chain(x1,y1,x2,y2){line(x1,y1,x2,y2,palette.dark,4);line(x1,y1,x2,y2,palette.gold,2);for(let j=0;j<7;j++){let f=j/7;rect(x1+(x2-x1)*f-1,y1+(y2-y1)*f,3,3,palette.light)}}
function pan(cx,cy,side){const gold=palette.gold;chain(cx,cy,cx-54,cy+67);chain(cx,cy,cx+54,cy+67);poly([[cx-61,cy+67],[cx+61,cy+67],[cx+57,cy+76],[cx+44,cy+86],[cx+26,cy+91],[cx-26,cy+91],[cx-44,cy+86],[cx-57,cy+76]],palette.shadow,palette.dark,2);poly([[cx-59,cy+67],[cx+59,cy+67],[cx+48,cy+77],[cx+26,cy+83],[cx-26,cy+83],[cx-48,cy+77]],gold);rect(cx-59,cy+65,118,4,palette.light);rect(cx-36,cy+84,72,3,palette.bronze);
 // bronze medallions on the pans; unknown answer is represented as a dark silhouette
 const known=side==='left'||mode==='reveal'||mode==='finish';const elapsed=dropAt?Math.max(0,performance.now()-dropAt):900;const drop=side==='right'&&known&&elapsed<420&&!matchMedia('(prefers-reduced-motion: reduce)').matches?Math.max(0,1-elapsed/420)**2*49:0;const x=cx-23,y=cy+30-drop;
 poly([[x+5,y],[x+41,y],[x+46,y+9],[x+46,y+36],[x+41,y+39],[x+5,y+39],[x,y+33],[x,y+9]],known?palette.bronze:'#3b2a42',palette.dark,2);
 rect(x+6,y+4,34,3,known?palette.light:'#70566b');rect(x+2,y+10,3,22,known?palette.gold:'#594058');rect(x+7,y+34,32,3,known?palette.shadow:'#291e34');
 ctx.fillStyle=known?'#fff2c4':'#c3a2c5';ctx.font='bold 20px Arcade,monospace';ctx.textAlign='center';ctx.textBaseline='middle';if(!known){ctx.fillText('?',cx,y+21)}else{drawIcon(cx,y+21,daily[index].subject,side)}}
function drawIcon(x,y,subject,side){
 const gold='#fff0bb',shade='#885639';
 if(subject==='GEOGRAPHY'){if(side==='left'){poly([[x-3,y-13],[x+3,y-10],[x+5,y-4],[x+2,y+2],[x-6,y+7],[x-10,y+11],[x-13,y+8],[x-8,y+2],[x-1,y-1],[x,y-6]],gold);rect(x+6,y-14,6,6,gold);rect(x-15,y+11,4,3,gold)}else{poly([[x-13,y-11],[x+12,y-8],[x+13,y+7],[x-9,y+10],[x-13,y+4]],gold);rect(x-7,y-5,14,2,shade);rect(x-7,y,14,2,shade)}}
 else if(subject==='AT THE MOVIES'){rect(x-14,y-10,28,20,gold);rect(x-11,y-6,22,12,shade);rect(x-9,y-2,18,4,gold);for(let i=-10;i<=10;i+=5){rect(x+i,y-9,2,3,shade);rect(x+i,y+6,2,3,shade)}}
 else if(subject==='WILD WORLD'){if(side==='left'){poly([[x-9,y-12],[x+9,y-12],[x+13,y-5],[x+13,y+6],[x+7,y+12],[x-7,y+12],[x-13,y+6],[x-13,y-5]],gold);rect(x-4,y-6,3,3,shade);rect(x+1,y-7,3,3,shade);rect(x+2,y-2,3,3,shade)}else{rect(x-12,y-10,5,7,gold);rect(x-5,y-13,5,8,gold);rect(x+2,y-13,5,8,gold);rect(x+9,y-10,5,7,gold);poly([[x-8,y+1],[x-3,y-4],[x+4,y-4],[x+9,y+2],[x+10,y+8],[x+4,y+11],[x-4,y+11],[x-10,y+8]],gold)}}
 else if(subject==='LANDMARKS'){poly([[x-12,y+11],[x+12,y+11],[x+9,y+7],[x+6,y+7],[x+6,y-5],[x+3,y-8],[x,y-15],[x-3,y-8],[x-6,y-5],[x-6,y+7],[x-9,y+7]],gold);rect(x-2,y-4,4,11,shade)}
 else{poly([[x-8,y-11],[x+8,y-11],[x+13,y-6],[x+13,y+6],[x+8,y+11],[x-8,y+11],[x-13,y+6],[x-13,y-6]],gold);rect(x-13,y-1,26,3,shade);rect(x-8,y-8,7,3,shade);rect(x+3,y+5,6,3,shade)}}
function draw(){let reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;if(reduced){angle=goalAngle;velocity=0}else {velocity+=(goalAngle-angle)*.028;velocity*=.89;angle+=velocity}ctx.clearRect(0,0,c.width,c.height);ctx.imageSmoothingEnabled=false;
 // Cast shadow, plinth and carved central pillar.
 ctx.fillStyle='#160d24a8';ctx.beginPath();ctx.ellipse(240,203,93,9,0,0,Math.PI*2);ctx.fill();
 poly([[184,192],[296,192],[309,200],[309,207],[171,207],[171,200]],palette.dark,palette.dark,2);
 rect(173,198,134,7,palette.shadow);rect(180,192,120,6,palette.bronze);rect(184,189,112,4,palette.light);
 poly([[204,185],[221,173],[221,79],[229,65],[251,65],[259,79],[259,173],[276,185],[276,190],[204,190]],palette.shadow,palette.dark,3);
 rect(226,85,28,88,palette.gold);rect(226,85,5,89,palette.light);rect(244,85,10,89,palette.bronze);rect(237,85,4,88,palette.shadow);rect(219,175,42,6,palette.light);rect(210,182,60,5,palette.bronze);
 poly([[226,61],[234,48],[240,34],[246,48],[254,61]],palette.gold,palette.dark,2);rect(238,40,3,14,palette.light);
 // Beam rotates around the central pivot, pans remain level.
 const px=240,py=72,span=138;const lx=px-Math.cos(angle)*span,ly=py-Math.sin(angle)*span,rx=px+Math.cos(angle)*span,ry=py+Math.sin(angle)*span;
 ctx.save();ctx.translate(px,py);ctx.rotate(angle);
 poly([[-147,-2],[-136,-11],[-117,-5],[-90,-3],[-58,-7],[-30,-13],[0,-14],[30,-13],[58,-7],[90,-3],[117,-5],[136,-11],[147,-2],[139,4],[113,2],[82,6],[45,3],[15,0],[-15,0],[-45,3],[-82,6],[-113,2],[-139,4]],palette.gold,palette.dark,3);
 line(-135,-6,-90,0,palette.light,2);line(-85,0,-22,-8,palette.light,2);line(22,-8,85,0,palette.light,2);line(90,0,135,-6,palette.light,2);
 ctx.restore();pan(lx,ly+1,'left');pan(rx,ry+1,'right');
 poly([[231,62],[240,57],[249,62],[253,72],[249,82],[240,87],[231,82],[227,72]],palette.dark,palette.dark,2);
 poly([[233,65],[240,61],[247,65],[250,72],[247,79],[240,83],[233,79],[230,72]],palette.light);rect(237,68,7,8,palette.bronze);rect(239,69,3,3,palette.shine);
 for(let i=particles.length-1;i>=0;i--){const p=particles[i];if(!reduced){p.x+=p.vx;p.y+=p.vy;p.vy+=.08}p.life--;rect(p.x,p.y,3,3,p.life%2?'#ffe6a2':'#eba954');if(p.life<=0)particles.splice(i,1)}requestAnimationFrame(draw)}
$('date').textContent='DAILY TRIAL · '+new Date(trialDay+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).toUpperCase();
showQuestion();resetClock();$('question').textContent='Face the scales of Themis.';$('subject').textContent='';$('leftName').textContent='?';requestAnimationFrame(draw);
try{const saved=JSON.parse(savedGet(key)||'null');if(saved&&JSON.stringify(saved.challengeIds)===JSON.stringify(daily.map(x=>x.id))&&saved.results?.length<=5&&saved.index>=0&&saved.index<5){index=saved.index;results=saved.results;if(saved.mode==='finish'&&results.length===5){showQuestion();finish(false)}else if(saved.mode==='reveal'&&results.length===index+1){showQuestion();changeMode('reveal');displayReveal(results[index],false)}else if(saved.mode==='play'&&results.length===index){deadline=saved.deadline;startRound(true)}}}catch(e){index=0;results=[];showQuestion();resetClock();changeMode('intro')}
