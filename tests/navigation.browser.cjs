const { chromium }=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const server=http.createServer((req,res)=>{
  let p=path.join(process.cwd(),decodeURIComponent(new URL(req.url,'http://localhost').pathname));
  if(!['.html','.css','.mjs'].includes(path.extname(p))||!p.startsWith(process.cwd()+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);res.end();return}
  let content=({'.html':'text/html','.css':'text/css','.mjs':'text/javascript'})[path.extname(p)]||'application/octet-stream';
  res.writeHead(200,{'Content-Type':content});res.end(fs.readFileSync(p))
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN || '/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 let count=0;
 const check=(condition,label)=>{assert.ok(condition,label);count++};
 try{
 const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'});
 const session=await page.context().newCDPSession(page);
 const nativeNav=async()=>{const {nodes}=await session.send('Accessibility.getFullAXTree');return nodes.some(n=>!n.ignored&&n.role?.value==='navigation'&&n.name?.value==='Section navigation')};
 // Isolate the navigation from unrelated 3D/assets; the actual HTML, styles and
 // navigation module are used. Other app modules and missing images are blocked.
 await page.route('**/*',route=>{
   let u=new URL(route.request().url());
   if(u.origin!==base||(/\.mjs$/.test(u.pathname)&&!u.pathname.endsWith('portfolio-next.mjs'))||route.request().resourceType()==='image')return route.abort();
   return route.continue()
 });
 for(const viewport of [{width:1280,height:800},{width:390,height:400}]){
  await page.setViewportSize(viewport);
  for(const filename of ['index.html','portfolio-next.html']){
   const url=base+'/'+filename;
   const errors=[];const collect=e=>errors.push(String(e));page.on('pageerror',collect);
   await page.goto(url);
   const trigger=page.locator('#menu-icon'),nav=page.locator('#side-nav');
   const active=()=>page.evaluate(()=>({id:document.activeElement.id,txt:document.activeElement.innerText,href:document.activeElement.getAttribute('href')}));
   const closed=async()=>await nav.evaluate(n=>n.inert&&n.getAttribute('aria-hidden')==='true'&&!n.classList.contains('open')) && await trigger.getAttribute('aria-expanded')==='false' && await trigger.getAttribute('aria-label')==='Open navigation';
   check(await closed(),'initial closed state');
   check(await nav.getAttribute('aria-hidden')==='true','closed panel explicitly hidden from AT');
   check(!(await page.locator('body').ariaSnapshot()).includes('Section navigation'),'closed menu excluded from semantic snapshot');
   check(!await nativeNav(),'closed menu excluded from native Chrome AX tree');
   await trigger.focus();await page.keyboard.press('Tab');
   check(!(await nav.evaluate(n=>n.contains(document.activeElement))),'closed links skipped');
   await trigger.focus();await page.keyboard.press('Enter');
   check(await nav.evaluate(n=>!n.inert&&!n.hasAttribute('aria-hidden')&&n.classList.contains('open')),'keyboard opens');
   check(await trigger.getAttribute('aria-expanded')==='true'&&await trigger.getAttribute('aria-label')==='Close navigation','expanded state');
   check((await page.locator('body').ariaSnapshot()).includes('Section navigation'),'open menu exposed to semantic snapshot');
   check(await nativeNav(),'open menu exposed to native Chrome AX tree');
   await page.keyboard.press('Tab');check((await active()).href==='#portfolio-hero','first link');
   await page.keyboard.press('Shift+Tab');check((await active()).id==='menu-icon','Shift+Tab returns to trigger without closing');
   check(await nav.evaluate(n=>!n.inert),'still open on trigger');
   await page.keyboard.press('Tab');check((await active()).href==='#portfolio-hero','Tab re-enters the open panel');
   await page.keyboard.press('Escape');check(await closed()&&(await active()).id==='menu-icon','Escape restores focus');
   await page.keyboard.press('Enter');await page.keyboard.press('Tab');
   for(const href of ['#crawl','#projects','#timeline','#skills','#contact']){
     await page.keyboard.press('Tab');check((await active()).href===href,'Tab reaches '+href)
   }
   if(viewport.height===400){check(await nav.evaluate(n=>n.scrollHeight>n.clientHeight&&n.scrollTop>0),'short panel scrolls to focused contact')}
   await page.keyboard.press('Tab');
   check(await closed()&&!(await nav.evaluate(n=>n.contains(document.activeElement)))&&(await active()).id!=='menu-icon','Tab leaves without trap');
   // Every section link, including Home, maintains native hash navigation and focus.
   for(const id of ['projects','timeline','skills','contact','crawl','portfolio-hero']){
     await trigger.focus();await page.keyboard.press('Enter');
     await nav.locator('a[href="#'+id+'"]').focus();await page.keyboard.press('Enter');
     await page.waitForFunction(id=>location.hash==='#'+id,id);
     check(await closed()&&(await active()).id===id,'section destination focus and hash: '+id);
     await page.waitForFunction(id=>{const b=document.getElementById(id).getBoundingClientRect();return b.top<innerHeight&&b.bottom>0;},id);
     check(await page.evaluate(id=>{const b=document.getElementById(id).getBoundingClientRect();return b.top<innerHeight&&b.bottom>0;},id),'section visible: '+id);
   }
   // Modified click does not invoke the disclosure's normal navigation logic.
   await trigger.focus();await page.keyboard.press('Enter');await nav.locator('a[href="#projects"]').focus();
   const oldHash=await page.evaluate(()=>location.hash);
   let prevented=await nav.locator('a[href="#projects"]').evaluate(a=>{
     // Observe the disclosure's handling without actually opening a tab.
     const click=new MouseEvent('click',{bubbles:true,cancelable:true,ctrlKey:true,button:0});
     // Cancel the browser default only after the nav listener has seen it.
     const stop=e=>e.preventDefault();document.addEventListener('click',stop,{once:true});
     a.dispatchEvent(click);return click.defaultPrevented
   });
   check(prevented&&await nav.evaluate(n=>!n.inert)&&await page.evaluate(()=>location.hash)===oldHash,'modified click stays native');
   await page.keyboard.press('Escape');check(await closed(),'modified click Escape closes');
   check(!errors.length,'no JS errors: '+errors.join('; '));page.off('pageerror',collect);
   console.log('PASS',filename,viewport.width+'x'+viewport.height);
  }
 }
 }finally{await browser.close();server.close()}
 console.log(count+' checks passed.');
})().catch(e=>{console.error(e);server.close();process.exitCode=1})
