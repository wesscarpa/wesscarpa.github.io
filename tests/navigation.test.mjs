import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const script = readFileSync(new URL('../portfolio-next.mjs', import.meta.url), 'utf8');
const sections = ['portfolio-hero', 'crawl', 'projects', 'timeline', 'skills', 'contact'];
const pages = ['index.html', 'portfolio-next.html'];

for (const path of pages) {
  test(path + ' declares a closed, named navigation disclosure with valid anchors', () => {
    const html = readFileSync(new URL('../' + path, import.meta.url), 'utf8');
    const panel = html.match(/<div\b[^>]*id="side-nav"[^>]*>([\s\S]*?)<\/div>/);
    assert.ok(panel);
    assert.match(panel[0], /\binert\b/);
    assert.match(panel[0], /aria-hidden="true"/);
    assert.match(panel[0], /role="navigation"/);
    assert.match(panel[0], /aria-label="Section navigation"/);
    assert.match(html, /id="menu-icon"[^>]*aria-controls="side-nav"[^>]*aria-expanded="false"/);
    assert.deepEqual([...panel[1].matchAll(/href="#([^"]+)"/g)].map(m => m[1]), sections);
    for (const id of sections) assert.equal(html.split('id="' + id + '"').length, 2);
    assert.match(html, /portfolio-next\.mjs\?v=nav-a11y-2/);
    assert.match(html, /portfolio-next\.css\?v=project-a11y-1/);
  });
}

// A minimal DOM double tests state/event logic, not actual browser tab order,
// accessibility-tree output, CSS or assistive technologies.
function fixture(){
  const documentEvents = {};
  const nodes = new Map();
  const document = {
    getElementById: id => nodes.get(id),
    addEventListener: (type, listener) => { documentEvents[type] = listener; },
    body: { append() {} }, activeElement: null
  };
  function node(id, attrs={}){
    const classes = new Set(), attributes = new Map(Object.entries(attrs)), events = {};
    const element = {
      id, parent:null, inert:false, events,
      classList: { contains: c => classes.has(c), add: c => classes.add(c), remove: c => classes.delete(c) },
      contains(other){ for(let x=other;x;x=x.parent) if(x===this)return true; return false; },
      closest(selector){ return selector==='a'&&attributes.has('href')?this:null; },
      focus(){ document.activeElement=this; documentEvents.focusin?.({target:this}); },
      setAttribute: (key,value) => attributes.set(key,value),
      getAttribute: key => attributes.get(key),
      removeAttribute: key => attributes.delete(key),
      hasAttribute: key => attributes.has(key),
      addEventListener: (type,listener) => { events[type]=listener; }
    };
    nodes.set(id, element);
    return element;
  }
  const menu = node('menu-icon', {'aria-expanded':'false','aria-label':'Open navigation'});
  const nav = node('side-nav', {'aria-hidden':'true'}); nav.inert=true;
  node('return-flight');
  for(const id of sections)node(id);
  const links = sections.map(id => {const a=node('link-'+id,{href:'#'+id});a.parent=nav;return a;});
  const outside = node('outside');
  vm.runInNewContext(script,{document, IntersectionObserver:class{observe(){}}},{filename:'portfolio-next.mjs'});
  const assertClosed=()=>{
    assert.equal(nav.classList.contains('open'),false);assert.equal(nav.inert,true);assert.equal(nav.getAttribute('aria-hidden'),'true');
    assert.equal(menu.getAttribute('aria-expanded'),'false');
    assert.equal(menu.getAttribute('aria-label'),'Open navigation');
  };
  const assertOpen=()=>{
    assert.equal(nav.classList.contains('open'),true);assert.equal(nav.inert,false);assert.equal(nav.hasAttribute('aria-hidden'),false);
    assert.equal(menu.getAttribute('aria-expanded'),'true');
    assert.equal(menu.getAttribute('aria-label'),'Close navigation');
  };
  const activate=(link,options={})=>{
    const event={target:link,button:0,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},...options};
    nav.events.click(event);
    return event;
  };
  return {document,menu,nav,links,outside,nodes,assertClosed,assertOpen,activate,
    escape:()=>documentEvents.keydown({key:'Escape'})};
}
test('disclosure toggles inert and expanded state without moving opening focus',()=>{
  const f=fixture();f.assertClosed();f.menu.focus();f.menu.events.click();f.assertOpen();
  assert.equal(f.document.activeElement,f.menu);
  f.menu.events.click();f.assertClosed();assert.equal(f.document.activeElement,f.menu);
});
test('Escape restores focus from an open link and never steals unrelated focus',()=>{
  const f=fixture();f.menu.focus();f.menu.events.click();f.links[2].focus();f.escape();
  f.assertClosed();assert.equal(f.document.activeElement,f.menu);
  f.outside.focus();f.escape();f.assertClosed();assert.equal(f.document.activeElement,f.outside);
});
test('leaving the disclosure closes without stealing focus',()=>{
  const f=fixture();f.menu.focus();f.menu.events.click();f.links.at(-1).focus();
  f.outside.focus();f.assertClosed();assert.equal(f.document.activeElement,f.outside);
});
test('all six fragment links focus their destinations without cancelling native navigation',()=>{
  const f=fixture();
  for(let i=0;i<sections.length;i++){
    f.menu.focus();f.menu.events.click();f.links[i].focus();
    const event=f.activate(f.links[i]);const target=f.nodes.get(sections[i]);
    f.assertClosed();assert.equal(f.document.activeElement,target);
    assert.equal(target.getAttribute('tabindex'),'-1');assert.equal(event.defaultPrevented,false);
  }
});
test('modified, non-primary and already-cancelled activations are left alone',()=>{
  const f=fixture();f.menu.focus();f.menu.events.click();f.links[2].focus();
  for(const options of [{metaKey:true},{ctrlKey:true},{altKey:true},{shiftKey:true},{button:1},{defaultPrevented:true}]){
    f.activate(f.links[2],options);f.assertOpen();assert.equal(f.document.activeElement,f.links[2]);
  }
});
