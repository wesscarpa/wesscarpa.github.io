import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const projects = [
  ['project-blockscope.html', 'Explore the completed prototype', 'BlockScope'],
  ['project-blockscope.html#blockscope-demo', 'Watch the demonstration', 'BlockScope'],
  ['project5.html', 'Research &amp; design', 'Muon tomography'],
  ['project4.html', 'Data &amp; results', 'Smart battery algorithms'],
  ['project2.html', 'Hardware &amp; code', 'Star compass'],
  ['project1.html', 'Simulation', 'Wind tunnel simulation']
];
const getSection = (html, id) => html.match(new RegExp('<section id="' + id + '"[^>]*>([\\s\\S]*?)</section>'))?.[1];

for (const page of ['index.html', 'portfolio-next.html']) {
  test(page + ': project CTA accessible labels include visible wording and project context', () => {
    const html = read(page);
    assert.ok(html.includes('portfolio-next.css?v=project-a11y-1'));
    const section = getSection(html, 'projects');
    assert.ok(section);
    const matches = [...section.matchAll(/<a class="case-link" href="([^"]+)" aria-label="([^"]+)">([^<]+)<\/a>/g)];
    assert.equal(matches.length, projects.length);
    assert.deepEqual(matches.map(m => [m[1], m[2], m[3]]),
      projects.map(([href, label, title]) => [href, label + ' — ' + title, label + ' &rarr;']));
    assert.equal(new Set(matches.map(m => m[2])).size, projects.length);
    assert.equal([...section.matchAll(/class="case-link"/g)].length, projects.length);
  });

  test(page + ': project images keep alternative text and native lazy loading; contact links stay meaningful', () => {
    const html = read(page);
    const projectsSection = getSection(html, 'projects');
    const images = [...projectsSection.matchAll(/<a class="artifact[^"]*" href="([^"]+)"><img loading="lazy" src="[^"]+" alt="([^"]+)"><\/a>/g)];
    assert.equal(images.length, 5);
    assert.ok(images.every(m => m[2].trim().length > 0));
    assert.deepEqual(images.map(m => m[1]), ['project-blockscope.html', 'project5.html', 'project4.html', 'project2.html', 'project1.html']);
    const contact = getSection(html, 'contact');
    assert.ok(contact);
    const contactLabels = [...contact.matchAll(/<a href="[^"]+">([^<]+)<\/a>/g)].map(m => m[1]);
    assert.deepEqual(contactLabels, ['Email &rarr;', 'LinkedIn &rarr;', 'GitHub &rarr;']);
  });
}

function luminance(hex) {
  return hex.slice(1).match(/../g).map(part => parseInt(part, 16) / 255)
    .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4)
    .reduce((total, value, index) => total + value * [.2126, .7152, .0722][index], 0);
}
function contrast(a, b) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}

test('project keyboard focus ring is scoped to project anchors and has >= 3:1 contrast on paper', () => {
  const css = read('portfolio-next.css');
  const global = css.match(/\.portfolio-next :focus-visible\{outline:3px solid (#[a-f0-9]{6});outline-offset:3px\}/i);
  const scoped = css.match(/\.portfolio-next #projects a:focus-visible\{outline-color:(#[a-f0-9]{6})\}/i);
  const paper = css.match(/--paper:(#[a-f0-9]{6})/i);
  const contact = css.match(/\.portfolio-next \.contact-next\{background:(#[a-f0-9]{6})/i);
  assert.ok(global && scoped && paper && contact);
  assert.ok(scoped.index > global.index);
  assert.ok(contrast(scoped[1], paper[1]) >= 3);
  assert.ok(contrast(global[1], contact[1]) >= 3);
});
