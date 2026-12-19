const menu=document.getElementById('menu-icon'),nav=document.getElementById('side-nav'),back=document.getElementById('return-flight');
function close(){nav.classList.remove('open');menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label','Open navigation');}
menu.addEventListener('click',()=>{if(nav.classList.contains('open'))close();else{nav.classList.add('open');menu.setAttribute('aria-expanded','true');menu.setAttribute('aria-label','Close navigation');}});
nav.addEventListener('click',event=>{if(event.target.closest('a'))close();});
document.addEventListener('keydown',event=>{if(event.key==='Escape')close();});
const hero=document.getElementById('portfolio-hero');
// Place the return link outside the clipping hero so it stays visible after landing.
document.body.append(back);
new IntersectionObserver(([entry])=>{back.hidden=entry.isIntersecting;},{threshold:.08}).observe(hero);
back.addEventListener('click',e=>{e.preventDefault();history.replaceState(null,'','#portfolio-hero');hero.scrollIntoView({behavior:'instant'});});
