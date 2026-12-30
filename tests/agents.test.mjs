import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = p => readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('Venus connects to the public observatory with a direct navigation alternative',()=>{
  const source=read('solar-flight.mjs');
  assert.match(source,/Venus:\['agents','Agents'\]/);
  assert.match(source,/id==='agents'\?'\/agents\/'/);
  for (const file of ['index.html','portfolio-next.html']) {
    assert.match(read(file),/href="\/agents\/"/);
  }
});
test('public snapshot contains only numeric check times',()=>{
  const stamps=JSON.parse(read('agents/checks.json'));
  assert.ok(Array.isArray(stamps) && stamps.length>0 && stamps.length<=8);
  assert.ok(stamps.every(t=>Number.isSafeInteger(t) && t>0 && t<1e11));
  assert.deepEqual(stamps,[...new Set(stamps)].sort((a,b)=>b-a));
});
