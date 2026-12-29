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
for(const page of ['index.html','portfolio-next.html'])test(page+' avoids the unused Font Awesome dependency',()=>{
 const html=read(page);
 assert.doesNotMatch(html,/font-awesome|cdnjs\.cloudflare\.com\/ajax\/libs\/font-awesome/i);
 assert.doesNotMatch(html,/class="[^"]*\bfa(?:s|r|b)?\b/);
});
test('flight and orbital motion are enabled by default without the removed toggle',()=>{
 const js=read('solar-flight.mjs');
 assert.match(js,/playing=true/);
 assert.match(js,/classList\.add\('flight-animation-enabled'\)/);
 assert.doesNotMatch(js,/animateFlight|portfolio-flight-motion|prefers-reduced-motion|flight-motion|\[data-planet\]/);
 assert.match(js,/ORBIT_DAYS_PER_SECOND = 8/);
 assert.match(js,/SPIN_DAYS_PER_SECOND = 0\.1/);
 assert.match(js,/if\(playing\)\{days\+=visibleDt\*ORBIT_DAYS_PER_SECOND;spinDays\+=visibleDt\*SPIN_DAYS_PER_SECOND;/);
 assert.match(js,/b\.mesh\.rotation\.y=\(spinDays\/b\.rotation%1\)\*TAU/);
 assert.match(js,/hero\.querySelector\('\.hero-project-link'\)\?\.addEventListener\('click'/);
 assert.match(js,/event\.preventDefault\(\);launch\('Mars'\)/);
 assert.match(js,/cancel\.addEventListener\('click',abort\)/);
 assert.match(js,/star-map'\)\.hidden=false/);
});
test('responsive cards and separate active-only flight controls',()=>{
 const css=read('portfolio-next.css');
 assert.match(css,/\.work-grid\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(css,/\.work-grid\{grid-template-columns:1fr/);
 assert.match(css,/\.portfolio-next #flight-console\{display:none\}/);
 assert.match(css,/\.flight-active #flight-console\{display:grid/);
});

for(const page of ['index.html','portfolio-next.html'])test(page+' presents complete grouped experience and a public CV',()=>{
 const html=read(page);
 const start=html.search(/<section\s+id="timeline"/);
 const end=html.search(/<section\s+id="skills"/);
 assert.ok(start >= 0 && end > start, 'experience section boundaries');
 const section=html.slice(start,end);
 for(const id of ['education-title','research-title','professional-title','activities-title','cv-title'])assert.ok(section.includes('id="'+id+'"'),id);
 for(const label of ['Columbia University','Occidental College','California Institute of Technology','Muon tomography instrumentation','Battery dispatch optimization','Physics AMP Tutor','ITS Technician','Unlocking Innovation Intern','Columbia Formula Racing','Eagle Scout'])assert.ok(section.includes(label),label);
 assert.match(section,/href="project5\.html"/);
 assert.match(section,/href="project4\.html"/);
 assert.match(section,/href="cv\/Wes_Scarpa_CV\.pdf\?v=master-1"\s+download\b/);
 assert.match(section,/<iframe\s+src="cv\/Wes_Scarpa_CV\.pdf\?v=master-1#view=FitH"\s+title="[^"]+"\s+loading="lazy"/);
 assert.doesNotMatch(section,/href="tel:|\(\d{3}\)\s*\d{3}-\d{4}/);
 assert.match(html,/portfolio-next\.css\?v=nav-a11y-1-elegant-3/);
});
test('downloadable public CV is a three-page PDF and the responsive experience list is present',()=>{
 const pdf=fs.readFileSync(new URL('../cv/Wes_Scarpa_CV.pdf',import.meta.url));
 assert.match(pdf.subarray(0,10).toString(),/^%PDF-/);
 assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,3);
 const css=read('portfolio-next.css');
 assert.match(css,/\.career-group\{display:grid/);
 assert.match(css,/@media\(max-width:690px\)\{\.portfolio-next \.career-group\{grid-template-columns:1fr/);
});
