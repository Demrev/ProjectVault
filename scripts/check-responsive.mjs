import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {todayInShanghai} from '../src/customer-rentals.js';
const base=process.env.RESPONSIVE_BASE_URL||'http://127.0.0.1:5180/ProjectVault/dist/';
const requestedWidths=process.env.RESPONSIVE_WIDTHS?.split(',').map(Number);
const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
const day=(offset)=>{const d=new Date(todayInShanghai()+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10)};
const customerName='Alexandra Reyes Santos';
const equipment=Array.from({length:4},(_,i)=>({id:i+1,name:['Sony Alpha professional mirrorless camera with a complete accessory kit','DJI Mavic 3 Pro','Canon RF 24–70mm','Aputure 300d II'][i],description:'Professional equipment for your next great project',category:['Cameras','Drones','Lenses','Lighting'][i],rental_rate:i===0?123456.75:85,status:i===3?'Maintenance':'Available',image,booked_dates:[]}));
const rentals=Array.from({length:4},(_,i)=>({id:'RNT-RESPONSIVE-'+i,customer:customerName,customer_user_id:2,initials:'AR',color:'purple',equipment:equipment[i].name,start:day(i===3?-10:i===1?2:i===2?-1:0),end:day(i===3?-7:i===2?0:i===1?3:i+1),rental_rate:85,total:i===0?1234567.50:255,status:i===3?'Returned':'Active'}));
const requests=Array.from({length:5},(_,i)=>({id:'REQ-RESPONSIVE-'+i,customer_user_id:2,equipment_id:1,equipment:equipment[0].name,image,category:'Cameras',customer:customerName,email:'alexandra.reyes.santos@example.com',start:day(5),end:day(8),rental_rate:123456.75,total:370370.25,note:'Equipment needed for a documentary production. Please include the standard accessories.',review_note:i===4?'Another booking is confirmed for these dates. Please choose a different loan period.':'',status:i===3?'Approved':i===4?'Declined':'Pending',rental_id:i===3?'RNT-RESPONSIVE-1':null}));
const customers=[{id:2,name:customerName,email:'alexandra.reyes.santos@example.com'},{id:3,name:'Miguel dela Cruz',email:'miguel@example.com'}];
await mkdir('artifacts/responsive',{recursive:true});
await mkdir('artifacts/design-preview',{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined)});
const results=[];
async function verifyNavigation(page,viewport){
 const sidebar=page.locator('.admin-app > .sidebar,.customer-sidebar');
 const bounds=await sidebar.boundingBox();
 const mobile=viewport.width<=700||(viewport.width<=1000&&viewport.height<=500);
 if(mobile){
  assert.ok(Math.abs(bounds.y+bounds.height-viewport.height)<=1,'Mobile navigation must sit at the bottom of the viewport');
  assert.ok(bounds.width>=viewport.width-1,'Mobile navigation must span the viewport');
 }else{
  assert.ok(bounds.x===0&&bounds.width<viewport.width/2,'Desktop navigation must use a left sidebar');
 }
 for(const button of await sidebar.locator('nav button:visible').all()){
  if(!mobile)await button.scrollIntoViewIfNeeded();
  const box=await button.boundingBox();
  if(mobile)assert.ok(box.width>=44&&box.height>=44,'Touch targets must be at least 44px');
  assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=viewport.width+1&&box.y+box.height<=viewport.height+1,'Every navigation destination must be reachable');
 }
}
async function contextFor(role,viewport){const context=await browser.newContext({viewport,deviceScaleFactor:1});await context.route('**/*',async route=>{const url=new URL(route.request().url());if(!['127.0.0.1','localhost'].includes(url.hostname))return route.abort();if(!url.pathname.endsWith('/api/index.php'))return route.continue();const action=url.searchParams.get('action');let response,status=200;if(action==='session'){if(role==='guest'){status=401;response={error:'Not signed in'}}else response={id:role==='admin'?1:2,name:role==='admin'?'Jamie Davis':customerName,role};}else if(action==='dashboard')response={equipment,rentals,customers,requests};else if(action==='customer-workspace')response={equipment,rentals,requests};else if(action==='customers')response=customers;else response={success:true};return route.fulfill({status,contentType:'application/json',body:JSON.stringify(response)});});return context}
async function verify(page,name,viewport){await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(80);const dimensions=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,body:document.body.scrollWidth}));const overflow=await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.right>innerWidth+1&&s.position!=='fixed'&&s.display!=='none'&&!e.closest('.category-tabs,.customer-overview-tabs,.customer-filters,.table-scroll')}).slice(0,6).map(e=>({element:e.tagName+'.'+e.className,right:e.getBoundingClientRect().right})));assert.ok(dimensions.scroll<=dimensions.width+1,`${name} at ${viewport.width}: page overflow ${JSON.stringify({dimensions,overflow})}`);const clipped=await page.locator('.dashboard-rental-filters,.customer-filters,.request-status-filters,.dashboard-schedule-filters,.request-row-actions,.equipment-footer,.request-catalog-tools').evaluateAll(elements=>elements.filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+2).map(el=>el.className));
assert.deepEqual(clipped,[],name+' controls clipped at '+viewport.width);
const dialog=page.getByRole('dialog');if(await dialog.count()){const bounds=await dialog.boundingBox();assert.ok(bounds.x>=0&&bounds.x+bounds.width<=viewport.width+1,`${name}: dialog too wide`);assert.ok(bounds.y>=0&&bounds.y+bounds.height<=viewport.height+1,`${name}: dialog too tall`);}results.push({name,width:viewport.width,height:viewport.height,passed:true});console.log(`PASS ${viewport.width}×${viewport.height} ${name}`)}
try{
 for(const viewport of [{width:320,height:568},{width:375,height:812},{width:768,height:1024},{width:844,height:390},{width:1024,height:768},{width:1440,height:900},{width:1920,height:1080}].filter(viewport=>!requestedWidths||requestedWidths.includes(viewport.width))){
  for(const role of ['guest','admin','customer']){
   const context=await contextFor(role,viewport),page=await context.newPage();const pageErrors=[];page.on('pageerror',error=>pageErrors.push(error.message));
   if(role==='guest'){
    for(const [hash,name] of [['/login/admin','Admin login'],['/login/customer','Customer login'],['/register/customer','Borrower registration']]){await page.goto(base+'#'+hash);await page.getByRole('heading', {level:2}).waitFor();await verify(page,name,viewport);}
   }else{
    await page.goto(base+'#/'+role);await page.getByRole('heading',{level:1}).waitFor();await page.locator(role==='admin'?'.admin-stat-grid':'.customer-stats').waitFor();await verify(page,role+' overview',viewport);
    await verifyNavigation(page,viewport);
    const more=page.locator('.mobile-more');
    if(await more.isVisible()){
     await more.click();
     await verify(page,role+' mobile menu',viewport);
     await page.keyboard.press('Escape');
     assert.ok(await more.evaluate(el=>el===document.activeElement));
    }
    if(!await more.isVisible()){
     const toggle=page.getByTitle('Collapse sidebar');
     await toggle.click();
     assert.equal((await page.locator('.workspace-side').boundingBox()).width,76);
     await page.getByTitle('Expand sidebar').click();
     await page.locator('.workspace-side nav').evaluate(el=>el.scrollTop=0);
    }
    if(viewport.width===1440){
     const preview=await page.evaluate(async()=>{
      const copy=document.documentElement.cloneNode(true);
      for(const link of copy.querySelectorAll('link[rel="stylesheet"]')){
       if(new URL(link.href).origin!==location.origin)continue;
       const style=document.createElement('style');
       style.textContent=await (await fetch(link.href)).text();
       link.replaceWith(style);
      }
      copy.querySelectorAll('script,link').forEach(element=>element.remove());
      copy.querySelector('title').textContent='Dashboard design preview — sample records';
      await Promise.all([...copy.querySelectorAll('img')].map(async image=>{
       if(image.src.startsWith('data:'))return;
       const blob=await fetch(image.src).then(response=>response.blob());
       image.src=await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(blob)});
      }));
      return '<!doctype html>'+copy.outerHTML;
     });
     await writeFile(`artifacts/design-preview/${role}.html`,preview);
    }
    if([375,844,1440].includes(viewport.width))await page.screenshot({path:`artifacts/responsive/${role}-${viewport.width}.png`,fullPage:true,animations:'disabled',timeout:60000});
    if(role==='admin'){
     if([375,1440].includes(viewport.width)){
      const schedule=page.locator('.dashboard-schedule-filters');
      await schedule.getByRole('button',{name:'Due returns',exact:true}).click();
      assert.equal(await page.locator('.admin-calendar-row').count(),1,'Schedule must filter down to due returns');
      await schedule.getByRole('button',{name:'Pickups',exact:true}).click();
      assert.equal(await page.locator('.admin-calendar-row').count(),1,'Schedule must filter down to pickups');
      const event=page.locator('.admin-calendar-row').first();
      await event.click();
      await page.getByRole('button',{name:'Close dialog',exact:true}).waitFor();
      await page.keyboard.press('Shift+Tab');
      assert.ok(await page.getByRole('dialog').evaluate(element=>element.contains(document.activeElement)),'Dialog must contain keyboard focus');
      await page.keyboard.press('Escape');
      assert.equal(await page.getByRole('dialog').count(),0,'Escape must close the loan inspector');
      assert.ok(await event.evaluate(element=>element===document.activeElement),'Closing the inspector must return focus to the event');
      await page.getByRole('button',{name:'View active loans',exact:true}).click();
      await page.getByRole('heading',{name:'Loans',exact:true}).waitFor();
      assert.equal(await page.locator('.dashboard-rental-filters').getByRole('button',{name:'Active',exact:true}).getAttribute('aria-pressed'),'true');
      assert.equal(await page.locator('tbody tr').count(),2,'Active shortcut must include active and due-today loans');
      await page.getByRole('textbox',{name:'Search loan records'}).fill('RNT-RESPONSIVE-0');
      assert.equal(await page.locator('tbody tr').count(),1,'Rental search must filter by ID');
      await page.getByRole('textbox',{name:'Search loan records'}).fill('no matching loan');
      await page.getByRole('heading',{name:'No loans match your filters.'}).waitFor();
      await page.getByRole('button',{name:'Clear filters',exact:true}).click();
      assert.equal(await page.locator('tbody tr').count(),4,'Clear filters must restore all loans');
      await page.locator('.sidebar nav').getByRole('button',{name:'Overview',exact:true}).click();
      await page.getByRole('button',{name:'View equipment available',exact:true}).click();
      assert.equal(await page.getByRole('button',{name:'Show available equipment'}).getAttribute('aria-pressed'),'true');
      assert.equal(await page.locator('.equipment-card').count(),0,'Available shortcut must exclude borrowed, reserved and maintenance units');
      await page.locator('.sidebar nav').getByRole('button',{name:'Overview',exact:true}).click();
      await page.locator('.dashboard-priorities').getByRole('button',{name:/returns? to follow up/}).click();
      assert.equal(await page.locator('tbody tr').count(),1,'Return shortcut must show due loans');
     }
     for(const name of ['Equipment','Loans','Requests','Borrowers','Reports']){if(['Borrowers','Reports'].includes(name)&&await more.isVisible())await more.click();await page.locator('.sidebar nav').getByRole('button',{name:new RegExp('^'+name)}).click();await verify(page,'Admin '+name,viewport);}
     if(await more.isVisible())assert.ok(await more.evaluate(button=>button.classList.contains('selected')),'More must highlight Reports');
     else assert.equal(await page.locator('.admin-overview-tabs').getByRole('button',{name:'Borrowing reports'}).getAttribute('aria-pressed'),'true','Reports tab must reflect the current page');
     await page.getByRole('button',{name:'Workspace settings',exact:true}).click();await verify(page,'Admin workspace settings',viewport);
     await page.locator('.sidebar nav').getByRole('button',{name:'Equipment',exact:true}).click();await page.locator('.page-heading').getByRole('button',{name:'Add equipment'}).click();await verify(page,'Add equipment dialog',viewport);
     const category=page.locator('select[name=category]');assert.equal(await category.locator('option').count(),14);await category.selectOption({label:'Science & Laboratory'});await page.getByLabel('Equipment template').selectOption({label:'Microscope'});assert.equal(await page.locator('input[name=name]').inputValue(),'Microscope');await page.getByText('Class day · Faculty supervision').waitFor();await page.getByRole('button',{name:'Close dialog',exact:true}).click();
     await page.getByRole('button',{name:'View and edit image for '+equipment[0].name,exact:true}).click();await verify(page,'Replace equipment image dialog',viewport);await page.getByRole('button',{name:'Close dialog',exact:true}).click();
     await page.getByRole('button',{name:'Delete '+equipment[0].name,exact:true}).click();await verify(page,'Delete equipment confirmation',viewport);await page.getByRole('button',{name:'Cancel',exact:true}).click();
     await page.locator('.sidebar nav').getByRole('button',{name:/^Requests/}).click();await page.getByRole('button',{name:'Approve',exact:true}).first().click();await verify(page,'Approve request dialog',viewport);await page.getByRole('button',{name:'Close dialog',exact:true}).click();await page.getByRole('button',{name:'Decline',exact:true}).first().click();await verify(page,'Decline request dialog',viewport);await page.getByRole('button',{name:'Close dialog',exact:true}).click();
    }else{
     if([375,1440].includes(viewport.width)){
      await page.getByRole('button',{name:'View active loans',exact:true}).click();
      assert.equal(await page.locator('.customer-rental-card').count(),2,'Customer active shortcut must apply the active filter');
      await page.locator('.customer-sidebar nav').getByRole('button',{name:'Overview',exact:true}).click();
      await page.locator('.dashboard-priorities').getByRole('button',{name:/returns? to follow up/}).click();
      assert.equal(await page.locator('.customer-rental-card').count(),1,'Customer return shortcut must show only due loans');
     }
     for(const name of ['Browse equipment','My requests','My loans']){await page.locator('.customer-sidebar nav').getByRole('button',{name:new RegExp('^'+name)}).click();await verify(page,'Customer '+name,viewport);}
     await page.getByRole('button',{name:'Details',exact:true}).first().click();await verify(page,'Customer loan details',viewport);await page.getByRole('button',{name:'Close loan details'}).click();
     await page.locator('.customer-sidebar nav').getByRole('button',{name:'Browse equipment'}).click();await page.getByRole('button',{name:'Request loan',exact:true}).first().click();await verify(page,'Customer request form',viewport);await page.getByRole('button',{name:'Close dialog',exact:true}).click();
    }
    for(const title of role==='admin'?['Categories','Returns','Overdue','Reservations','Users','Maintenance','Payments','Transactions','Revenue reports','Activity logs','Settings']:['My reservations','Borrowing history','My payments','Payment history','Profile & settings']){
     if(await more.isVisible())await more.click();
     await page.locator('.workspace-side nav').getByRole('button',{name:new RegExp('^'+title)}).click();
     await page.locator('.work-list').waitFor();
     await verify(page,role+' '+title,viewport);
     if(title==='Payments'){
      await page.getByRole('button',{name:'Payment instructions'}).click();await verify(page,'Payment instructions',viewport);await page.getByRole('button',{name:'Close dialog',exact:true}).click();
     }
     if(title==='Users'){
      await page.getByRole('button',{name:'Add user'}).click();
      await verify(page,'Add user dialog',viewport);
      await page.getByRole('button',{name:'Close dialog',exact:true}).click();
     }
    }
    if(await more.isVisible())await more.click();
    await page.getByRole('button',{name:'Logout',exact:true}).click();await verify(page,role+' logout confirmation',viewport);await page.getByRole('button',{name:'Cancel',exact:true}).click();
   }
   assert.deepEqual(pageErrors,[],`${role}: JavaScript errors`);await context.close();
  }
 }
 await writeFile('artifacts/responsive/results.json',JSON.stringify(results,null,2));console.log(`Verified ${results.length} responsive page and dialog layouts.`);
}finally{await browser.close()}
