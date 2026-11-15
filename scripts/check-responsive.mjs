import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {todayInShanghai} from '../src/customer-rentals.js';
const base=process.env.RESPONSIVE_BASE_URL||'http://127.0.0.1:5180/ProjectVault/dist/';
const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
const day=(offset)=>{const d=new Date(todayInShanghai()+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10)};
const customerName='Alexandra Reyes Santos';
const equipment=Array.from({length:4},(_,i)=>({id:i+1,name:['Sony Alpha professional mirrorless camera with a complete accessory kit','DJI Mavic 3 Pro','Canon RF 24–70mm','Aputure 300d II'][i],description:'Professional equipment for your next great project',category:['Cameras','Drones','Lenses','Lighting'][i],rate:i===0?123456.75:85,status:i===3?'Maintenance':'Available',image,booked_dates:[]}));
const rentals=Array.from({length:4},(_,i)=>({id:'RNT-RESPONSIVE-'+i,customer:customerName,customer_user_id:2,initials:'AR',color:'purple',equipment:equipment[i].name,start:day(i===3?-10:0),end:day(i===3?-7:i+1),total:i===0?1234567.50:255,status:i===3?'Returned':'Active'}));
const requests=Array.from({length:5},(_,i)=>({id:'REQ-RESPONSIVE-'+i,customer_user_id:2,equipment_id:1,equipment:equipment[0].name,image,category:'Cameras',customer:customerName,email:'alexandra.reyes.santos@example.com',start:day(5),end:day(8),daily_rate:123456.75,total:370370.25,note:'Equipment needed for a documentary production. Please include the standard accessories.',review_note:i===4?'Another booking is confirmed for these dates. Please choose a different rental period.':'',status:i===3?'Approved':i===4?'Declined':'Pending',rental_id:i===3?'RNT-RESPONSIVE-1':null}));
const customers=[{id:2,name:customerName,email:'alexandra.reyes.santos@example.com'},{id:3,name:'Miguel dela Cruz',email:'miguel@example.com'}];
await mkdir('artifacts/responsive',{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined)});
const results=[];
async function contextFor(role,viewport){const context=await browser.newContext({viewport,deviceScaleFactor:1});await context.route('**/*',async route=>{const url=new URL(route.request().url());if(!['127.0.0.1','localhost'].includes(url.hostname))return route.abort();if(!url.pathname.endsWith('/api/index.php'))return route.continue();const action=url.searchParams.get('action');let response,status=200;if(action==='session'){if(role==='guest'){status=401;response={error:'Not signed in'}}else response={id:role==='admin'?1:2,name:role==='admin'?'Jamie Davis':customerName,role};}else if(action==='dashboard')response={equipment,rentals,customers,requests};else if(action==='customer-workspace')response={equipment,rentals,requests};else if(action==='customers')response=customers;else response={success:true};return route.fulfill({status,contentType:'application/json',body:JSON.stringify(response)});});return context}
async function verify(page,name,viewport){await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(80);const dimensions=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,body:document.body.scrollWidth}));const overflow=await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.right>innerWidth+1&&s.position!=='fixed'&&s.display!=='none'&&!e.closest('.category-tabs,.customer-overview-tabs,.customer-filters,.table-scroll')}).slice(0,6).map(e=>({element:e.tagName+'.'+e.className,right:e.getBoundingClientRect().right})));assert.ok(dimensions.scroll<=dimensions.width+1,`${name} at ${viewport.width}: page overflow ${JSON.stringify({dimensions,overflow})}`);const dialog=page.getByRole('dialog');if(await dialog.count()){const bounds=await dialog.boundingBox();assert.ok(bounds.x>=0&&bounds.x+bounds.width<=viewport.width+1,`${name}: dialog too wide`);assert.ok(bounds.y>=0&&bounds.y+bounds.height<=viewport.height+1,`${name}: dialog too tall`);}results.push({name,width:viewport.width,height:viewport.height,passed:true});console.log(`PASS ${viewport.width}×${viewport.height} ${name}`)}
try{
 for(const viewport of [{width:320,height:568},{width:375,height:812},{width:768,height:1024},{width:844,height:390},{width:1024,height:768},{width:1440,height:900},{width:1920,height:1080}]){
  for(const role of ['guest','admin','customer']){
   const context=await contextFor(role,viewport),page=await context.newPage();const pageErrors=[];page.on('pageerror',error=>pageErrors.push(error.message));
   if(role==='guest'){
    for(const [hash,name] of [['/login/admin','Admin login'],['/login/customer','Customer login'],['/register/customer','Customer registration']]){await page.goto(base+'#'+hash);await page.getByRole('heading', {level:2}).waitFor();await verify(page,name,viewport);}
   }else{
    await page.goto(base+'#/'+role);await page.getByRole('heading',{level:1}).waitFor();await page.getByText(role==='admin'?'Every project adds up.':'Find your next project’s essentials.').waitFor();await verify(page,role+' overview',viewport);
    if([375,1440].includes(viewport.width))await page.screenshot({path:`artifacts/responsive/${role}-${viewport.width}.png`,fullPage:true});
    if(role==='admin'){
     for(const name of ['Equipment','Rentals','Requests','Customers','Reports']){await page.locator('.sidebar nav').getByRole('button',{name:new RegExp('^'+name)}).click();await verify(page,'Admin '+name,viewport);}
     if(viewport.width>700){await page.getByRole('button',{name:'Account details'}).click();await verify(page,'Admin workspace settings',viewport);}
     await page.locator('.sidebar nav').getByRole('button',{name:'Equipment',exact:true}).click();await page.locator('.page-heading').getByRole('button',{name:'Add equipment'}).click();await verify(page,'Add equipment dialog',viewport);await page.getByRole('button',{name:'Close dialog',exact:true}).click();
     await page.getByRole('button',{name:'View and edit image for '+equipment[0].name,exact:true}).click();await verify(page,'Replace equipment image dialog',viewport);await page.getByRole('button',{name:'Close dialog',exact:true}).click();
     await page.getByRole('button',{name:'Delete '+equipment[0].name,exact:true}).click();await verify(page,'Delete equipment confirmation',viewport);await page.getByRole('button',{name:'Cancel',exact:true}).click();
     await page.locator('.sidebar nav').getByRole('button',{name:/^Requests/}).click();await page.getByRole('button',{name:'Approve',exact:true}).first().click();await verify(page,'Approve request dialog',viewport);await page.getByRole('button',{name:'Close dialog',exact:true}).click();await page.getByRole('button',{name:'Decline',exact:true}).first().click();await verify(page,'Decline request dialog',viewport);await page.getByRole('button',{name:'Close dialog',exact:true}).click();
    }else{
     for(const name of ['Browse equipment','My requests','My rentals']){await page.locator('.customer-sidebar nav').getByRole('button',{name:new RegExp('^'+name)}).click();await verify(page,'Customer '+name,viewport);}
     await page.getByRole('button',{name:'Details',exact:true}).first().click();await verify(page,'Customer rental details',viewport);await page.getByRole('button',{name:'Close rental details'}).click();
     await page.locator('.customer-sidebar nav').getByRole('button',{name:'Browse equipment'}).click();await page.getByRole('button',{name:'Request rental',exact:true}).first().click();await verify(page,'Customer request form',viewport);await page.getByRole('button',{name:'Close dialog',exact:true}).click();
    }
    await page.getByRole('button',{name:'Logout',exact:true}).click();await verify(page,role+' logout confirmation',viewport);await page.getByRole('button',{name:'Cancel',exact:true}).click();
   }
   assert.deepEqual(pageErrors,[],`${role}: JavaScript errors`);await context.close();
  }
 }
 await writeFile('artifacts/responsive/results.json',JSON.stringify(results,null,2));console.log(`Verified ${results.length} responsive page and dialog layouts.`);
}finally{await browser.close()}
