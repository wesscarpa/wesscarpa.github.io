import assert from 'node:assert/strict';
const elements=new Map(),drawn=[];
let current;
const ctx={createRadialGradient(){return{addColorStop(){}};},clearRect(){drawn.length=0;},beginPath(){},arc(x,y,r){current={x,y,r,words:[]};drawn.push(current);},fill(){},stroke(){},fillText(w){current.words.push(w);},measureText(s){return{width:s.length*5};},setTransform(){}};
function element(id){
 const events={},attrs={},classes=new Set();
 return {id,events,attrs,textContent:'',hidden:false,disabled:false,clientWidth:320,clientHeight:320,offsetWidth:320,
 dataset:{},style:{setProperty(){}},classList:{add(x){classes.add(x);},remove(x){classes.delete(x);},toggle(x,value){value?classes.add(x):classes.delete(x);},contains(x){return classes.has(x);}},
 setAttribute(k,v){attrs[k]=v;},removeAttribute(k){delete attrs[k];},addEventListener(k,fn){events[k]=fn;},
 getContext(){return ctx;},getBoundingClientRect(){return{left:30,top:20,width:320,height:320};}};
}
for(const id of ['gumball-globe','vending-handle','dispense-skill','shake-machine','pause-machine','vended-skill','skill-detail','vending-counter','skill-example','dispensed-ball'])elements.set(id,element(id));
const pickers=['Python','CSS','Git'].map(label=>{const b=element(label);b.dataset.skill=label;return b;});
globalThis.document={getElementById:id=>elements.get(id),querySelectorAll:()=>pickers,hidden:false,addEventListener(){}};
globalThis.matchMedia=()=>({matches:false});globalThis.devicePixelRatio=1;
globalThis.IntersectionObserver=class{constructor(cb){this.cb=cb;}observe(){this.cb([{isIntersecting:true}]);}};
globalThis.ResizeObserver=class{observe(){}};
let frame=null,clock=0;
globalThis.requestAnimationFrame=cb=>{frame=cb;return 1;};globalThis.cancelAnimationFrame=()=>{frame=null;};
function simulate(n=60){for(let i=0;i<n;i++){const next=frame;frame=null;if(next)next(++clock*17);}}
await import('../gumball-machine.mjs');
simulate(1);
assert.equal(drawn.length,30);
const globe=elements.get('gumball-globe'),ticket=elements.get('vended-skill'),counter=elements.get('vending-counter');
const ball=drawn.find(b=>b.words.join(' ')!=='Python');
const label=ball.words.join(' '),event={pointerId:1,clientX:ball.x+30,clientY:ball.y+20};
globe.events.pointerdown(event);globe.events.pointerup(event);
assert.equal(ticket.textContent,'Dispensing...');
assert.ok(pickers.every(p=>p.disabled));
simulate();
assert.equal(ticket.textContent,label);assert.match(counter.textContent,/1 of 30/);
assert.equal(drawn.length,29);
pickers[0].events.click();simulate();
assert.equal(ticket.textContent,'Python');assert.match(counter.textContent,/2 of 30/);
assert.equal(pickers[0].attrs['aria-current'],'true');assert.ok(pickers[0].classList.contains('discovered'));
pickers[0].events.click();simulate();
assert.equal(ticket.textContent,'Python');assert.match(counter.textContent,/2 of 30/);
elements.get('dispense-skill').events.click();simulate();
assert.ok(![label,'Python'].includes(ticket.textContent));assert.match(counter.textContent,/3 of 30/);
const b=drawn[0],cancelEvent={pointerId:1,clientX:b.x+30,clientY:b.y+20};
globe.events.pointerdown(cancelEvent);globe.events.pointercancel();globe.events.pointerup(cancelEvent);simulate();
assert.match(counter.textContent,/3 of 30/);
console.log('PASS: precise canvas hit, named selection, rediscovery, random draw, cancellation and 30-skill state');
