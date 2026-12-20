const menu=document.getElementById('menu-icon'),nav=document.getElementById('side-nav'),back=document.getElementById('return-flight');
// This is a non-modal navigation disclosure. The off-screen links must not be
// reachable by keyboard or assistive technology until the panel is opened.
function close({restoreFocus=false}={}){
  if(!nav.classList.contains('open'))return;
  nav.classList.remove('open');
  menu.setAttribute('aria-expanded','false');
  menu.setAttribute('aria-label','Open navigation');
  if(restoreFocus)menu.focus({preventScroll:true});
  nav.inert=true;
  nav.setAttribute('aria-hidden','true');
}
function open(){
  nav.inert=false;
  nav.removeAttribute('aria-hidden');
  nav.classList.add('open');
  menu.setAttribute('aria-expanded','true');
  menu.setAttribute('aria-label','Close navigation');
}
menu.addEventListener('click',()=>{
  if(nav.classList.contains('open'))close({restoreFocus:nav.contains(document.activeElement)});
  else open();
});
nav.addEventListener('click',event=>{
  const link=event.target.closest('a');
  if(!link||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const href=link.getAttribute('href');
  const destination=href?.startsWith('#')&&document.getElementById(href.slice(1));
  if(destination){
    // Let the native link handle scrolling and history, but move focus out
    // of the soon-to-be inert panel to the section that was selected.
    if(!destination.hasAttribute('tabindex'))destination.setAttribute('tabindex','-1');
    destination.focus({preventScroll:true});
  }
  close({restoreFocus:nav.contains(document.activeElement)});
});
document.addEventListener('focusin',event=>{
  if(event.target!==menu&&!nav.contains(event.target))close();
});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape')close({restoreFocus:nav.contains(document.activeElement)});
});
const hero=document.getElementById('portfolio-hero');
// Place the return link outside the clipping hero so it stays visible after landing.
document.body.append(back);
new IntersectionObserver(([entry])=>{back.hidden=entry.isIntersecting;},{threshold:.08}).observe(hero);
back.addEventListener('click',e=>{e.preventDefault();history.replaceState(null,'','#portfolio-hero');hero.scrollIntoView({behavior:'instant'});});
