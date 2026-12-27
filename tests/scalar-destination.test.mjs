import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = relative => readFileSync(new URL('../'+relative,import.meta.url),'utf8');
const source = read('solar-flight.mjs');
test('Scalar uses the existing Uranus body without introducing an additional planet',()=>{
  const bodyTable=source.slice(source.indexOf('const data = ['),source.indexOf('if (container'));
  const names=[...bodyTable.matchAll(/\['([^']+)',/g)].map(m=>m[1]);
  assert.deepEqual(names,['Sun','Mercury','Venus','Earth','Mars','Jupiter','Saturn','Uranus','Neptune']);
  assert.match(bodyTable,/\['Uranus',\s+4\.6,\s+100,\s+84\.01,/);
  assert.match(source,/Uranus:\['scalar','Scalar'\]/);
  assert.match(source,/Uranus — Scalar daily trivia game/);
  assert.match(source,/button\.addEventListener\('click',\(\)=>launch\(name\)\)/);
  assert.match(source,/if\(b&&targets\[b\.name\]\)launch\(b\.name\)/);
});
test('both home entry points load the new flight module and offer a direct fallback',()=>{
  for(const page of ['index.html','portfolio-next.html']){
    const html=read(page);
    const panel=html.match(/<div\b[^>]*id="side-nav"[^>]*>([\s\S]*?)<\/div>/)[1];
    assert.match(panel,/<a href="\/scalar\/">Play Scalar<\/a>/);
    assert.match(html,/solar-flight\.mjs\?v=elegant-2-scalar-2/);
  }
});
test('arrival routes Scalar to the game but keeps existing section navigation intact',()=>{
  const body=source.slice(source.indexOf('  function finish(id)'),source.indexOf('  function abort()'));
  assert.match(source,/if\(flight===f\)finish\(targets\[f\.b\.name\]\[0\]\)/);
  const run=new Function('id','document','history','window','loop',`
    const ship={visible:true},cancel={hidden:false},progress={hidden:false};
    const hero={classList:{remove(){}}},flash={classList:{remove(){}}},flightStatus={textContent:'arrived'};
    let flight={},maxRadius=275,targetRadius=100,radius=100,targetTheta=0,targetPhi=0,theta=0,phi=0;
    ${body}
    finish(id);
    return {flight,visible:ship.visible,cancel:cancel.hidden,progress:progress.hidden,radius,targetRadius};
  `);
  const log=[];
  const document={getElementById(id){log.push('lookup '+id);return {scrollIntoView(){log.push('scroll')},setAttribute(){},focus(){log.push('focus')}}}};
  const history={replaceState(_a,_b,value){log.push(value)}};
  const window={location:{assign(url){log.push(url)}}};
  const loop={invalidate(){log.push('refresh')}};
  let result=run('scalar',document,history,window,loop);
  assert.deepEqual(log,['refresh','/scalar/']);
  assert.deepEqual(result,{flight:null,visible:false,cancel:true,progress:true,radius:275,targetRadius:275});
  log.length=0;
  result=run('projects',document,history,window,loop);
  assert.deepEqual(log,['lookup projects','#projects','scroll','focus','refresh']);
  assert.equal(result.flight,null);
});

