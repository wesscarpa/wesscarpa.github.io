import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const pages=['project1.html','project2.html','project3.html','project4.html','project5.html','project6.html','project-blockscope.html'];
for(const p of pages)test(p+' semantic navigation and evidence',()=>{
 const s=read(p);
 assert.match(s,/<html lang="en">/);
 assert.equal((s.match(/<h1>/g)||[]).length,1);
 assert.ok(s.includes('index.html#projects'));
 assert.ok(s.includes('id="evidence"'));
 assert.ok(s.includes('project-cases.css?v=case-1'));
 const ids=[...s.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size);
 for(const m of s.matchAll(/href="#([^"]+)"/g))assert.ok(ids.includes(m[1]),'missing '+m[1]);
});
test('BlockScope demo anchor and original video retained',()=>{
 const s=read('project-blockscope.html');assert.match(s,/id="blockscope-demo"/);assert.match(s,/youtube-nocookie\.com\/embed\/wf1eC2MKyNg/);
});
test('STEP derived GLB contains actual valid CAD geometry',()=>{
 const b=fs.readFileSync(path.join(root,'project-assets','strain-gauge.glb'));assert.equal(b.subarray(0,4).toString(),'glTF');assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length);
 const length=b.readUInt32LE(12);const j=JSON.parse(b.subarray(20,20+length).toString('utf8'));
 assert.equal(j.asset.extras.sourceGitBlob,'13c350cbf99f9d5fcd03daaacb45167670c9099d');
 let t=0,v=0;for(const p of j.meshes[0].primitives){t+=j.accessors[p.indices].count/3;v+=j.accessors[p.attributes.POSITION].count;assert.ok(j.accessors[p.attributes.NORMAL]);}
 assert.equal(t,8514);assert.equal(v,9316);assert.equal(j.materials.length,9);
 assert.ok(b.length<350000);
});
test('PCB project opens the official Altium design in 3D and keeps a useful fallback',()=>{
 const html=read('project6.html');
 assert.match(html,/personal-viewer\.365\.altium\.com\/client\/index\.html\?feature=embed&amp;source=CAFF3C71-D312-49E6-9FB1-9D3846581099&amp;activeView=3D/);
 assert.match(html,/title="Interactive Altium 365 strain gauge PCB design"/);
 assert.match(html,/\ballowfullscreen\b/);
 assert.match(html,/preview-assets\/strain-gauge-altium\.jpg/);
 assert.match(html,/Strain%20Gauge\.step/);
 assert.doesNotMatch(html,/window\.top\.scrollTo|data-pcb-action|pcb-viewer\.mjs/);
 assert.ok(fs.statSync(path.join(root,'preview-assets','strain-gauge-altium.jpg')).size>10000);
});
