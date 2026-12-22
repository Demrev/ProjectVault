import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';

const base=process.env.RESPONSIVE_BASE_URL||'http://127.0.0.1:5180/ProjectVault/dist/';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined)});
await mkdir('artifacts/auth',{recursive:true});
async function verifyLayout(page){
 await page.evaluate(()=>document.fonts.ready);
 const layout=await page.evaluate(()=>{
  const bounds=selector=>{const {x,y,width,height}=document.querySelector(selector).getBoundingClientRect();return {x,y,width,height}};
  return {viewport:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,scrollY,page:bounds('.auth-page'),card:bounds('.auth-form-wrap'),header:bounds('.auth-topbar'),form:bounds('.auth-form'),footer:bounds('.auth-page-footer'),inputs:[...document.querySelectorAll('.auth-form input')].map(input=>parseFloat(getComputedStyle(input).fontSize))};
 });
 assert.ok(layout.scroll<=layout.viewport+1,'The page must not scroll horizontally');
 assert.ok(Math.abs(layout.card.x+layout.card.width/2-(layout.page.x+layout.page.width/2))<=1,'The bordered card must stay centered within the available page width');
 assert.ok(layout.card.x>=0&&layout.card.y+layout.scrollY>=0,'The card must remain reachable at the top of the page');
 assert.ok(Math.abs(layout.header.x-layout.form.x)<=1&&Math.abs(layout.footer.x-layout.form.x)<=1,'The logo, form, and footer must align');
 assert.ok(layout.inputs.every(size=>size>=16),'Inputs must remain readable without mobile focus zoom');
 assert.equal(await page.locator('.auth-story').count(),0,'The removed side panel must stay removed');
}
try{
 for(const viewport of [{width:320,height:568},{width:375,height:812},{width:430,height:932},{width:600,height:800},{width:768,height:1024},{width:844,height:390},{width:1440,height:900},{width:1920,height:1080}]){
  const context=await browser.newContext({viewport});const page=await context.newPage();const errors=[],submissions=[];
  page.on('pageerror',error=>errors.push(error.message));
  await context.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(!['127.0.0.1','localhost'].includes(url.hostname))return route.abort();
   if(!url.pathname.endsWith('/api/index.php'))return route.continue();
   const action=url.searchParams.get('action');
   if(action==='session')return route.fulfill({status:401,json:{error:'Not signed in'}});
   const body=route.request().postDataJSON();submissions.push({action,body});
   return route.fulfill({status:action==='register-customer'?409:401,json:{error:action==='register-customer'?'An account already uses this email. Please sign in instead.':'Invalid email or password for this portal'}});
  });
  await page.goto(base+'#/login/customer');await page.getByRole('heading',{name:'Welcome back.'}).waitFor();
  await verifyLayout(page);
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.ok(await page.locator('.auth-background').evaluate(element=>[...element.querySelectorAll('div')].every(part=>getComputedStyle(part).animationName==='none')),'Reduced motion must disable background animations');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.getByRole('link',{name:'Administrator',exact:true}).click();
  await page.getByRole('form',{name:'Administrator sign in'}).waitFor();
  await verifyLayout(page);
  assert.equal(await page.getByRole('link',{name:'Administrator',exact:true}).getAttribute('aria-current'),'page');
  await page.locator('input[name=email]').fill('admin@example.com');
  await page.locator('input[name=password]').fill('my loan passphrase');
  await page.getByRole('button',{name:'Show password',exact:true}).click();
  assert.equal(await page.locator('input[name=password]').getAttribute('type'),'text');
  assert.equal(submissions.length,0,'Showing a password must not submit the form');
  await page.getByRole('button',{name:'Hide password',exact:true}).click();
  assert.equal(await page.locator('input[name=password]').getAttribute('type'),'password');
  await page.getByRole('button',{name:'Sign in to workspace'}).click();
  await page.getByRole('alert').waitFor();assert.equal(submissions[0].action,'login-admin');
  await page.getByRole('link',{name:'Student / Faculty',exact:true}).click();
  await page.getByRole('form',{name:'Borrower sign in'}).waitFor();
  await page.screenshot({path:`artifacts/auth/login-${viewport.width}.png`,fullPage:true});
  await page.getByRole('link',{name:'Create an account'}).click();
  await page.getByRole('form',{name:'Borrower registration'}).waitFor();
  await page.locator('input[name=name]').fill('Alex Reyes');
  await page.locator('input[name=email]').fill('alex@example.com');
  await page.locator('input[name=password]').fill('my loan passphrase');
  await page.locator('input[name=password_confirmation]').fill('another passphrase');
  await page.getByRole('button',{name:'Create borrower account'}).click();
  assert.equal(await page.getByRole('alert').textContent(),'Passwords do not match.');
  assert.equal(submissions.length,1,'Mismatched passwords must not reach the API');
  await page.locator('input[name=password]').fill('🔐'.repeat(25));
  await page.locator('input[name=password_confirmation]').fill('🔐'.repeat(25));
  await page.getByRole('button',{name:'Create borrower account'}).click();
  assert.match(await page.getByRole('alert').textContent(),/72 UTF-8 bytes/);
  assert.equal(submissions.length,1,'Passwords beyond the server byte limit must not reach the API');
  await page.locator('input[name=password]').fill('my loan passphrase');
  await page.locator('input[name=password_confirmation]').fill('my loan passphrase');
  assert.equal(await page.locator('#password-match').textContent(),'Passwords match.');
  await page.getByRole('button',{name:'Create borrower account'}).click();
  await page.getByRole('alert').filter({hasText:'An account already uses this email'}).waitFor();
  await verifyLayout(page);
  assert.equal(submissions[1].action,'register-customer');
  assert.equal(submissions[1].body.role,undefined,'Registration must not offer a privileged role');
  await page.screenshot({path:`artifacts/auth/register-${viewport.width}.png`,fullPage:true});
  await page.locator('.auth-security-details summary').click();
  await verifyLayout(page);
  assert.equal(await page.locator('.auth-security-details').getAttribute('open'),'');
  const details=await page.locator('.auth-security-details').textContent();
  for(const concept of ['Encryption.','Authentication.','Authorization.','Authenticated encryption (AE).','separate controls'])assert.ok(details.includes(concept));
  const width=await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth}));
  assert.ok(width.document<=width.viewport+1,'Expanded security information must fit the page');
  assert.deepEqual(errors,[],'Auth flows must have no runtime errors');
  console.log(`PASS ${viewport.width}px: portal navigation, password visibility, validation, API errors, security explanation`);
  await context.close();
 }
}finally{await browser.close();}
