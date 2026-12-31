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
test('public dashboard lists only the approved roster and summaries',()=>{
  const data=JSON.parse(read('agents/status.json'));
  assert.deepEqual(Object.keys(data).sort(),['agents','updated']);
  assert.ok(Number.isSafeInteger(data.updated));
  assert.deepEqual(data.agents.map(a=>a.name),['Atlas','Nova','Bridge','Muse','Forge','Sentinel','Scout','Gauge','Dot']);
  for(const a of data.agents) {
    assert.deepEqual(Object.keys(a).sort(),['name','role','state','summary']);
    assert.match(a.summary,/^[A-Za-z .]{1,70}$/);
    assert.ok(['idle','queued','running','attention','waiting','paused','offline','unconfirmed'].includes(a.state));
  }
});
