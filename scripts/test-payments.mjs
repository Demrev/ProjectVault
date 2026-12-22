import {mkdtempSync,copyFileSync,mkdirSync,writeFileSync,rmSync,readFileSync} from 'node:fs';
import {execFileSync,spawn,spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join,dirname,basename,resolve} from 'node:path';
import {randomBytes} from 'node:crypto';
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
if(process.env.TEST_MAYA_SANDBOX==='1'&&!process.env.MAYA_PUBLIC_KEY&&!process.env.MAYA_SANDBOX_PUBLIC_KEY)process.loadEnvFile();
const dir=mkdtempSync(join(tmpdir(),'pv-billing-'));
const dbName='pv_test_'+randomBytes(8).toString('hex'),password=randomBytes(12).toString('hex');
const sql=code=>execFileSync('php',[],{input:`<?php
$c=require 'api/config.local.php';
$db=new PDO('mysql:host='.$c['host'].';charset=utf8mb4',$c['user'],$c['password']);
$name='${dbName}';
${code}`,env:{...process.env,TEST_PASS:password}});
let server,browser,created=false;
const port=18000+Math.floor(Math.random()*1000);
const base='http://127.0.0.1:'+port;
async function api(action,body,cookie='',status=200){
 const form=body instanceof FormData;
 const r=await fetch(base+'/api/index.php?action='+action,{method:body?'POST':'GET',body:form?body:JSON.stringify(body),headers:{cookie,...(form?{}:{'Content-Type':'application/json'})}});
 const data=await r.text();
 assert.equal(r.status,status,action+' '+data.slice(0,160));
 return action.startsWith('login')?r.headers.get('set-cookie').split(';')[0]:r.headers.get('content-type').includes('image')?data:JSON.parse(data);
}
const form=values=>{const f=new FormData();for(const [k,v] of Object.entries(values))f.append(k,v);return f};
try{
 sql('$db->exec("CREATE DATABASE $name CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");');created=true;
 sql(`$db->exec("USE $name");
 $db->exec(implode("",array_slice(file('database/schema.sql'),2)));
 foreach(['admin','customer','other'] as $role)$db->prepare("INSERT INTO users(name,email,role,password_hash) VALUES(?,?,?,?)")->execute([$role,$role.'@example.invalid',$role==='admin'?'admin':'customer',password_hash(getenv('TEST_PASS'),PASSWORD_DEFAULT)]);`);
 mkdirSync(join(dir,'api'));mkdirSync(join(dir,'database'));
 // Exercise the same .env lookup that a phone using the LAN address needs.
 const {MAYA_SANDBOX_RETURN_URL='http://192.168.1.20:5173/ProjectVault/dist/',...serverEnv}=process.env;
 writeFileSync(join(dir,'.env'),'MAYA_SANDBOX_RETURN_URL='+MAYA_SANDBOX_RETURN_URL+'\n');
 for(const file of ['index','security','requests','school','workspace','payments','maya','maya-client','maya-webhook'])copyFileSync('api/'+file+'.php',join(dir,'api',file+'.php'));
 copyFileSync('database/school.json',join(dir,'database/school.json'));
 writeFileSync(join(dir,'api/config.local.php'),`<?php $c=require ${JSON.stringify(process.cwd().replaceAll('\\','/')+'/api/config.local.php')};$c['database']='${dbName}';$c['encryption_key']=str_repeat('a',64);return $c;`);
 server=spawn('php',['-S','127.0.0.1:'+port,'-t',dir],{windowsHide:true,stdio:'ignore',env:serverEnv});
 await new Promise(resolve=>setTimeout(resolve,700));
 const login=name=>api('login-'+(name==='admin'?'admin':'customer'),{email:name+'@example.invalid',password});
 const admin=await login('admin'),user=await login('customer'),other=await login('other');
 const item=await api('equipment',{name:'Tablet',category:'Computers & Accessories',rental_rate:'125.25'},admin,201);
 const request={equipment_id:item.id,start:'2035-04-01',end:'2035-04-03',total:1};
 await api('request-rental',request,user,409);
 const ticket=await api('request-rental',{...request,quoted_rate:125.25},user,201);
 assert.equal(+ticket.total,250.50);
 await api('update-asset',{id:item.id,rental_rate:'200'},admin);
 const {rental_id:loan}=await api('review-request',{id:ticket.id,decision:'Approved'},admin);
 const workspace=()=>api('customer-workspace',undefined,user);
 assert.equal(+(await workspace()).rentals[0].total,250.50);
 await api('maya-start',form({loan}),other,404);
 await api('maya-start',form({loan}),admin,403);
 const hook=join(dir,'api/maya-webhook.php');
 const deliver=event=>spawnSync('php',[hook],{input:JSON.stringify(event)}).status;
 assert.equal(deliver({}),2);
 assert.equal(deliver({requestReferenceNumber:'unrelated'}),0);
 const blocked=await fetch(base+'/api/maya-webhook.php',{method:'POST',headers:{'X-Forwarded-For':'13.229.160.234'}});
 assert.equal(blocked.status,403);
 if(process.env.TEST_MAYA_SANDBOX==='1'){
  const start=()=>api('maya-start',form({loan,amount:1}),user);
  const checkout=await start();
  assert.match(checkout.url,/^https:\/\/payments-web-sandbox\./);
  assert.equal((await start()).checkout,checkout.checkout);
  const [test]=(await workspace()).billing.sandbox;
  assert.equal(+test.amount,250.50);
  const check=form({reference:test.reference,state:'Success'});
  await api('maya-check',check,other,404);
  assert.equal((await api('maya-check',check,user)).state,'Pending');
  const event={requestReferenceNumber:test.reference,status:'PAYMENT_SUCCESS'};
  assert.equal(deliver(event),1);
  assert.equal((await workspace()).billing.sandbox[0].state,'Pending');
  assert.equal((await workspace()).billing.entries.length,0);
  browser=await chromium.launch({executablePath:process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined});
  const mobile=await browser.newPage({viewport:{width:375,height:812}});
  mobile.setDefaultTimeout(10000);
  await mobile.route('**/ProjectVault/api/index.php*',async route=>{
   const req=route.request();
   const response=await mobile.request.fetch(base+'/api/index.php'+new URL(req.url()).search,{
    method:req.method(),headers:{cookie:user,'Content-Type':req.headers()['content-type']||'application/json'},data:req.postDataBuffer()||undefined
   });
   await route.fulfill({response});
  });
  const app='http://localhost/ProjectVault/dist/';
  await mobile.goto(app+'#/customer');
  await mobile.locator('.mobile-more').click();
  await mobile.getByRole('button',{name:'My payments',exact:true}).click();
  await mobile.getByRole('button',{name:'Pay',exact:true}).click();
  await mobile.getByRole('button',{name:'Pay with Maya (sandbox)'}).click();
  await mobile.waitForURL(checkout.url,{waitUntil:'commit'});
  await mobile.goto(app+'?maya='+test.reference);
  await mobile.locator('.maya-progress').waitFor();
  await mobile.getByText(/Maya has not confirmed/).waitFor();
  await mobile.getByRole('button',{name:'Pay',exact:true}).waitFor();
  assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  // Stub only the provider response inside the disposable test directory.
  const client=join(dir,'api/maya-client.php');
  const original=readFileSync(client,'utf8');
  const mockPayment=amount=>original.replace(/function mayaRequest[\s\S]*?function mayaReconcile/,
   `function mayaRequest($path){return ['id'=>explode('/',$path)[3],'status'=>'PAYMENT_SUCCESS','isPaid'=>true,'currency'=>'PHP','amount'=>${amount},'requestReferenceNumber'=>'${test.reference}'];}\nfunction mayaReconcile`);
  if(process.env.MAYA_SECRET_KEY){
   writeFileSync(client,mockPayment(1));
   assert.equal(deliver(event),1);
   assert.equal((await workspace()).billing.sandbox[0].state,'Pending');
  }
  writeFileSync(client,mockPayment(250.50));
  assert.equal(deliver({...event,status:'PAYMENT_FAILED'}),0);
  copyFileSync('api/maya-client.php',client);
  assert.equal(deliver(event),0);
  assert.equal((await workspace()).billing.sandbox[0].state,'Success');
  console.log('PASS webhook IP filtering, pending retry, simulated server confirmation and duplicate delivery');
  await mobile.goto(app+'?maya='+test.reference);
  await mobile.locator('.maya-progress').waitFor();
  await mobile.getByText(/Test payment successful/).waitFor();
  await mobile.getByText('No outstanding rentals.').waitFor();
  assert.match(await mobile.locator('.pay-summary strong').first().innerText(),/0\.00/);
  assert.equal(await mobile.locator('[data-section="My payments"] .nav-count').count(),0);
  await mobile.reload();
  await mobile.locator('.mobile-more').click();
  await mobile.getByRole('button',{name:'My payments',exact:true}).click();
  await mobile.getByText('No outstanding rentals.').waitFor();
  const download=mobile.waitForEvent('download');
  await mobile.getByRole('button',{name:'Test receipt'}).click();
  assert.match((await download).suggestedFilename(),/-sandbox.txt$/);
  assert.equal((await workspace()).billing.entries.length,0);
  await browser.close();
  console.log('PASS mobile checkout handoff and return');
  console.log('PASS Maya sandbox checkout, duplicate prevention, isolation and pending status');
 }
 await api('payment-settings',form({GCash:'Test recipient','Bank transfer':'Test bank'}),admin);
 assert.equal((await workspace()).billing.methods['Bank transfer'],'Test bank');
 const proof=new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64')],{type:'image/png'});
 const transfer=()=>form({loan,method:'GCash',reference:'TEST-1',proof});
 await api('submit-payment',transfer(),other,404);
 await api('cash-payment',form({loan}),user,403);
 const first=await api('submit-payment',transfer(),user);
 await api('submit-payment',transfer(),user,409);
 await api('payment-proof&id='+first.id,undefined,other,403);
 await api('payment-proof&id='+first.id,undefined,admin);
 await api('review-payment',form({loan,payment:first.id,decision:'Rejected',note:'Retry'}),admin);
 const second=await api('submit-payment',transfer(),user);
 await api('review-payment',form({loan,payment:second.id,decision:'Verified'}),admin);
 await api('cash-payment',form({loan}),admin,409);
 const cash=await api('rentals',{customer_user_id:2,equipment:item.name,start:'2035-05-02',end:'2035-05-02',quoted_rate:200},admin,201);
 await api('cash-payment',form({loan:cash.id}),admin);
 assert.equal((await workspace()).billing.entries.filter(p=>p.state==='Verified').length,2);
 assert.equal((await api('customer-workspace',undefined,other)).billing.entries.length,0);
 console.log('PASS quotes, price locking, roles, proof, rejection, retry, verification, cash and duplicate prevention');
 browser=await chromium.launch({executablePath:process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined});
 for(const [role,cookie] of [['admin',admin],['customer',user]]){
  const p=await browser.newPage({viewport:{width:role==='admin'?1280:360,height:800}});
  p.setDefaultTimeout(6000);
  await p.route('https://**',r=>r.abort());
  await p.route('**/api/index.php*',async r=>{const url=new URL(r.request().url());await r.fulfill({response:await p.request.get(base+'/api/index.php'+url.search,{headers:{cookie}})})});
  await p.goto('http://localhost/ProjectVault/dist/#/'+role);
  if(role==='customer')await p.locator('.mobile-more').click();
  await p.getByRole('button',{name:role==='admin'?'Revenue reports':'Payment history',exact:true}).click();
  await p.getByText(/450.50/).first().waitFor();
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(role==='customer'){
   const file=p.waitForEvent('download');
   await p.getByRole('button',{name:'Receipt'}).first().click();
   assert.match((await file).suggestedFilename(),/receipt/);
  }
 }
 console.log('PASS desktop revenue, mobile history and receipt download');
}finally{
 if(browser)await browser.close();
 server?.kill();
 if(created)sql('$db->exec("DROP DATABASE $name");');
 assert.equal(dirname(resolve(dir)),resolve(tmpdir()));assert.ok(/^pv-billing-[a-z0-9]+$/i.test(basename(dir)));
 rmSync(dir,{recursive:true,force:true});
}
