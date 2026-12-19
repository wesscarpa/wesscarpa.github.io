for(const el of document.querySelectorAll('.report')){
 const frame=el.querySelector('iframe[data-src]');
 if(!frame)continue;
 el.addEventListener('toggle',()=>{if(el.open&&!frame.getAttribute('src'))frame.src=frame.dataset.src;});
}
