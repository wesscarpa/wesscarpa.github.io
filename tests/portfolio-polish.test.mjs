import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const links=['project-blockscope.html','project1.html','project2.html','project3.html','project4.html','project5.html','project6.html'];
for(const page of ['index.html','portfolio-next.html'])test(page+' clean navigation and complete portfolio',()=>{
 const html=read(page);
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(ids.length,new Set(ids).size);
 for(const id of ['solar-system','solar-tools','star-map','solar-pause','planet-labels','flight-console','flight-progress','flight-status','abort-flight','menu-icon','side-nav','vending-handle','gumball-globe','projects','timeline','skills','contact'])assert.ok(ids.includes(id),id);
 assert.doesNotMatch(html,/class="destination-links"|id="flight-motion"/);
 assert.equal((html.match(/class="work-card"/g)||[]).length,6);
 assert.equal((html.match(/class="work-feature"/g)||[]).length,1);
 for(const link of links)assert.match(html,new RegExp('href="'+link+'"'));
 assert.match(html,/project-blockscope\.html#blockscope-demo/);
 assert.match(html,/preview-assets\/blockscope-demo-cover\.jpg/);
 assert.match(html,/preview-assets\/strain-gauge-altium-angle\.jpg/);
 assert.match(html,/preview-assets\/portfolio-solar-view\.jpg/);
 for(const m of html.matchAll(/href="#([^"]+)"/g))assert.ok(ids.includes(m[1]),'missing destination '+m[1]);
});
test('solar GUI turns off large-scale animation when reduced motion is requested',()=>{
 const js=read('solar-flight.mjs');
 assert.match(js,/let animateFlight=!reduced\.matches/);
 assert.match(js,/reduced\.addEventListener/);
 assert.match(js,/if\(!animateFlight\)\{finish/);
 assert.doesNotMatch(js,/flight-motion|\[data-planet\]/);
 assert.match(js,/star-map'\)\.hidden=false/);
});
test('responsive cards and separate active-only flight controls',()=>{
 const css=read('portfolio-next.css');
 assert.match(css,/\.work-grid\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(css,/\.work-grid\{grid-template-columns:1fr/);
 assert.match(css,/\.portfolio-next #flight-console\{display:none\}/);
 assert.match(css,/\.flight-active #flight-console\{display:grid/);
});
