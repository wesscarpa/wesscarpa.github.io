import assert from 'node:assert/strict';
const listeners=new Map();
function element(id){
  const events={};
  return {id,events,textContent:'',clientWidth:320,clientHeight:320,offsetWidth:320,style:{setProperty(){}},classList:{add(){},remove(){}},hidden:false,setAttribute(){},addEventListener(name,fn){events[name]=fn;},getContext(){return {createRadialGradient(){return{addColorStop(){}};},clearRect(){},beginPath(){},arc(){},fill(){},fillText(){},measureText(t){return{width:t.length*5};},setTransform(){}};}};
}
const ids=['gumball-globe','vending-handle','dispense-skill','shake-machine','pause-machine','vended-skill','skill-detail','vending-counter','skill-example','dispensed-ball'];
ids.forEach(id=>listeners.set(id,element(id)));
globalThis.document={getElementById:id=>listeners.get(id),hidden:false,addEventListener(){}};
globalThis.devicePixelRatio=1;globalThis.matchMedia=()=>({matches:false});
globalThis.IntersectionObserver=class{constructor(callback){this.callback=callback;}observe(){this.callback([{isIntersecting:true}]);}};
globalThis.ResizeObserver=class{observe(){}};
let frame=null;globalThis.requestAnimationFrame=fn=>{frame=fn;return 1;};globalThis.cancelAnimationFrame=()=>{frame=null;};
await import('../gumball-machine.mjs');
let clock=0;const seen=new Set();
for(let i=0;i<30;i++){
  listeners.get('vending-handle').events.click();
  for(let k=0;k<60;k++){const next=frame;frame=null;if(next)next(++clock*17);}
  const skill=listeners.get('vended-skill').textContent;
  assert.ok(skill&&skill!=='Dispensing...');
  assert.ok(!seen.has(skill),'repeated skill: '+skill);seen.add(skill);
  assert.equal(listeners.get('vending-handle').disabled,false);
}
assert.equal(seen.size,30);
assert.match(listeners.get('vending-counter').textContent,/All 30/);
listeners.get('dispense-skill').events.click(); for(let k=0;k<60;k++){const next=frame;frame=null;if(next)next(++clock*17);}
assert.match(listeners.get('vending-counter').textContent,/1 of 30/);
if(frame)frame(++clock*17);
console.log('PASS: all 30 skills, no repeat, correct refill, both control buttons, animated dispensing and simulation');

