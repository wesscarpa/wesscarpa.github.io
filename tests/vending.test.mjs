import assert from 'node:assert/strict';
const listeners=new Map();
function element(id){
  const events={},classes=new Set();
  return {id,events,textContent:'',clientWidth:320,clientHeight:320,offsetWidth:320,style:{setProperty(){}},classList:{add(x){classes.add(x);},remove(x){classes.delete(x);},contains(x){return classes.has(x);}},hidden:false,setAttribute(){},addEventListener(name,fn){events[name]=fn;},getContext(){return {createRadialGradient(){return{addColorStop(){}};},clearRect(){},beginPath(){},arc(){},fill(){},fillText(){},measureText(t){return{width:t.length*5};},setTransform(){}};}};
}
const ids=['gumball-globe','vending-handle','dispense-skill','shake-machine','pause-machine','vended-skill','skill-detail','vending-counter','skill-example','dispensed-ball'];
ids.forEach(id=>listeners.set(id,element(id)));
globalThis.document={getElementById:id=>listeners.get(id),hidden:false,addEventListener(){}};
globalThis.devicePixelRatio=1;globalThis.matchMedia=()=>({matches:true});
globalThis.IntersectionObserver=class{constructor(callback){this.callback=callback;}observe(){this.callback([{isIntersecting:true}]);}};
globalThis.ResizeObserver=class{observe(){}};
let frame=null;globalThis.requestAnimationFrame=fn=>{frame=fn;return 1;};globalThis.cancelAnimationFrame=()=>{frame=null;};
await import('../gumball-machine.mjs');
let clock=0;function animate(n=60){for(let k=0;k<n;k++){const next=frame;frame=null;if(next)next(++clock*17);}}
const seen=new Set();
for(let i=0;i<30;i++){
  listeners.get('vending-handle').events.click();
  assert.equal(listeners.get('vended-skill').textContent,'Dispensing...');
  assert.ok(listeners.get('vending-handle').classList.contains('turn'));
  assert.ok(listeners.get('vending-handle').disabled);
  listeners.get('vending-handle').events.click(); // no second draw during the turn
  animate();
  assert.ok(!listeners.get('vending-handle').classList.contains('turn'));
  assert.ok(listeners.get('dispensed-ball').classList.contains('released'));
  const skill=listeners.get('vended-skill').textContent;
  assert.ok(skill&&skill!=='Dispensing...');
  assert.ok(!seen.has(skill),'repeated skill: '+skill);seen.add(skill);
  assert.equal(listeners.get('vending-handle').disabled,false);
}
assert.equal(seen.size,30);
assert.match(listeners.get('vending-counter').textContent,/All 30/);
listeners.get('dispense-skill').events.click();animate();
assert.match(listeners.get('vending-counter').textContent,/1 of 30/);
if(frame)frame(++clock*17);
console.log('PASS: all 30 skills, no repeat, correct refill, both control buttons, full deliberate knob rotation under reduced-motion setting');
