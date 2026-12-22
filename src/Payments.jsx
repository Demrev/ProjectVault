import {completedCustomerLoans} from './customer-rentals';
import React,{useEffect,useState} from 'react';
import {Receipt,Download,LoaderCircle,CircleCheck} from 'lucide-react';
import {RequestDialog} from './RentalRequests';
import {money} from './currency';

const sandboxMethod='Maya Sandbox';
const channels=['GCash','Maya','Bank transfer'];
const api='/ProjectVault/api/index.php?action=';
const date=stamp=>new Date(stamp*1000).toLocaleString('en-PH',{timeZone:'Asia/Manila'});
const sum=rows=>money(rows.reduce((n,r)=>n+Math.round(Number(r.amount)*100),0)/100);

function receipt(p){
 const body=['ProjectVault | Payment receipt #'+p.id,'Verified '+date(p.reviewed)+' (Manila time)',
 'Rental '+p.loan_id,p.loan.equipment,p.loan.start+' to '+p.loan.end,
 'Method: '+p.method,'Reference: '+(p.reference_no||'Cash desk'),'Amount received: '+money(p.amount),'Balance: PHP 0.00'].join('\r\n');
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([body],{type:'text/plain;charset=utf-8'}));
 a.download='ProjectVault-receipt-'+p.id+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}

function PaymentForm({row,admin,methods,done}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const [method,setMethod]=useState(admin?'Cash':sandboxMethod),[decision,setDecision]=useState('Verified');
 const config=row.config,review=row.state==='Pending';
 const title=config?'Payment instructions':review?'Review payment':admin?'Record cash payment':'Pay for rental';
 async function submit(e){
  e.preventDefault();if(busy)return;
  const form=new FormData(e.currentTarget);
  const action=method===sandboxMethod?'maya-start':config?'payment-settings':review?'review-payment':admin?'cash-payment':'submit-payment';
  if(!config)form.set('loan',row.loan_id);
  if(review)form.set('payment',row.id);
  setBusy(true);setError('');
  try{
   const r=await fetch(api+action,{method:'POST',body:form});
   const data=await r.json();
   if(!r.ok)throw Error(data.error||'Payment could not be saved');
   if(action==='maya-start'){location.assign(data.url);return}
   done(config?'Instructions saved.':review?'Review saved.':admin?'Cash receipt recorded.':'Proof submitted for staff review.');
  }catch(err){setError(err.message);setBusy(false)}
 }
 return <RequestDialog title={title} busy={busy} onClose={()=>done('')}>
  <form className="manage-form pay-form" onSubmit={submit}>
   {config?<><p>Enter the school payment destination for each channel. Leave a channel blank to disable it. Cash is always available.</p>
    {channels.map(c=><label key={c}>{c}<textarea name={c} defaultValue={methods[c]} maxLength={400} placeholder="Account name, number and transfer instructions"/></label>)}</>:<>
    <div className="school-policy"><b>{row.loan.equipment}</b><br/>{row.loan_id} / {money(row.amount)}{admin&&<><br/>{row.loan.customer}</>}</div>
    {review?<><p>{row.method} / {row.reference_no}</p>
     <a target="_blank" rel="noreferrer" href={api+'payment-proof&id='+row.id}>Open payment proof</a>
     <p>Check the amount and reference against the school's account before verifying.</p>
     <label>Decision<select name="decision" value={decision} onChange={e=>setDecision(e.target.value)}><option>Verified</option><option>Rejected</option></select></label>
     <label>Message to borrower<textarea name="note" maxLength={300} required={decision==='Rejected'}/></label>
    </>:admin?<label className="cash-check"><input type="checkbox" required/>I received the full amount in cash.</label>:<>
     <label>Method<select name="method" value={method} onChange={e=>setMethod(e.target.value)}><option value={sandboxMethod}>Maya Checkout (sandbox)</option><option>Cash</option>{channels.filter(c=>methods[c]).map(c=><option key={c}>{c}</option>)}</select></label>
     {method===sandboxMethod?<p className="school-policy">Test checkout only. Use Maya sandbox credentials or a test card. No money moves and this clears only your demo balance. <a href="https://developers.maya.ph/reference/about-maya-checkout" target="_blank" rel="noreferrer">View test cards</a></p>:method==='Cash'?<p>Pay the full amount to school staff and give them your rental ID. Your receipt will appear in Payment history when staff record the payment.</p>:<>
      <p className="school-policy">{methods[method]}</p>
      <p>Transfer the full amount outside ProjectVault, then upload your confirmation. Hide unrelated private details.</p>
      <label>Transfer reference<input required name="reference" maxLength={80}/></label>
      <label>Proof of payment (PNG, JPG or WebP, up to 2 MB)<input required name="proof" type="file" accept="image/png,image/jpeg,image/webp"/></label>
     </>}
    </>}
   </>}
   {error&&<p role="alert" className="request-error">{error}</p>}
   {!admin&&method==='Cash'?<button type="button" className="outline" onClick={()=>done('')}>Close</button>:<button disabled={busy} className="request-primary request-full">{busy?'Please wait...':method===sandboxMethod?'Pay with Maya (sandbox)':config?'Save instructions':review?decision==='Verified'?'Verify payment':'Reject proof':admin?'Record payment':'Submit proof'}</button>}
  </form>
 </RequestDialog>
}

function useMayaVerification(admin,items,refresh){
 const [reference,setReference]=useState(()=>admin?'':new URLSearchParams(location.search).get('maya')||'');
 const [result,setResult]=useState(null);
 function check(ref){setResult(null);setReference(ref)}
 useEffect(()=>{
  if(!reference)return;
  const url=new URL(location.href);
  if(url.searchParams.has('maya')){
   url.searchParams.delete('maya');
   window.history.replaceState(null,'',url);
  }
  const controller=new AbortController();
  const signal=controller.signal;
  async function verify(){
   try{
    const body=new FormData();
    body.set('reference',reference);
    let data;
    // Maya can redirect the browser before its payment status has settled.
    for(const delay of [0,1200,2200]){
     if(delay)await new Promise(resolve=>setTimeout(resolve,delay));
     const response=await fetch(api+'maya-check',{method:'POST',body,signal});
     data=await response.json();
     if(!response.ok)throw Error(data.error||'Unable to check payment.');
     if(data.state!=='Pending')break;
    }
    if(signal.aborted)return;
    await refresh();
    return {reference,state:data.state};
   }catch(e){return {reference,error:e.message}}
  }
  // Keep the progress indicator visible on fast returns without delaying the request.
  const minimum=matchMedia('(prefers-reduced-motion: reduce)').matches?0:850;
  Promise.all([verify(),new Promise(resolve=>setTimeout(resolve,minimum))]).then(([outcome])=>{
   if(signal.aborted)return;
   setResult(outcome);
   setReference('');
  });
  return ()=>controller.abort();
 },[reference]);
 const item=items.find(p=>p.reference===(reference||result?.reference));
 const state=item&&item.state!=='Pending'?item.state:result?.state;
 const notice=!result?'':state==='Success'?'Test payment successful. Your sandbox receipt is ready.':
  result.error|| (state==='Pending'?'Maya has not confirmed payment yet. Check again shortly or resume from Pay.':
  'Sandbox payment '+state.toLowerCase()+'. You can try again from Pay.');
 return {busy:!!reference,check,notice,item,success:state==='Success'};
}

function SandboxHistory({items,admin,check,report,query,loans}){
 function download(item){
  const text=['ProjectVault | Maya Sandbox test receipt','Simulation only. No funds received.',item.reference,'Loan '+item.loan_id,money(item.amount),date(item.checked)].join('\n');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([text],{type:'text/plain'}));
  a.download=item.reference+'-sandbox.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 }
 if(!items.length)return null;
 const filtered=items.filter(p=>[p.loan_id,p.reference,p.state,'Maya Sandbox',loans.get(p.loan_id)?.equipment].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 return <section className="work-list">
  <div className="work-tools"><h2>Maya Sandbox</h2><span className="work-state">Test only</span></div>
  <p className="school-policy">Successful tests clear the customer demo balance only. No money is collected. {report&&<>Successful tests total {sum(items.filter(p=>p.state==='Success'))}.</>}</p>
  {filtered.map(p=><div className="work-row pay-row" key={p.reference}>
   <span><b>{loans.get(p.loan_id)?.equipment||p.loan_id}</b><small>{p.loan_id} / {date(p.created)}</small><small>{p.reference}</small></span>
   <b>{money(p.amount)}</b><span className="work-state">{p.state}</span>
   {!admin&&p.state==='Pending'&&<button className="outline" onClick={()=>check(p.reference)}>Check status</button>}
   {p.state==='Success'&&<button className="outline" onClick={()=>download(p)}>Test receipt</button>}
  </div>)}
 </section>
}

export default function Payments({page,admin=false,records,billing,refresh,demo}){
 const [selected,setSelected]=useState(null),[message,setMessage]=useState(''),[query,setQuery]=useState('');
 const history=['Transactions','Payment history'].includes(page),report=page==='Revenue reports';
 const loans=new Map(records.filter(r=>Number(r.rental_rate)>0).map(r=>[r.id,r]));
 const entries=(billing?.entries||[]).filter(p=>loans.has(p.loan_id)).map(p=>({...p,loan:loans.get(p.loan_id)}));
 const latest=new Map(entries.slice().reverse().map(p=>[p.loan_id,p]));
 const sandbox=billing?.sandbox||[];
 const {busy,check,notice,item,success}=useMayaVerification(admin,sandbox,refresh);
 const completed=completedCustomerLoans(billing);
 const outstanding=[...loans.values()].map(loan=>latest.get(loan.id)||{loan,loan_id:loan.id,amount:loan.total,state:'Unpaid'}).filter(p=>admin?p.state!=='Verified':!completed.has(p.loan_id));
 const verified=entries.filter(p=>p.state==='Verified');
 const rows=(history?entries:outstanding).filter(p=>[p.loan_id,p.loan.equipment,p.loan.customer,p.state,p.reference_no,p.method].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 const months=new Map();
 for(const p of verified){
  const key=new Date((Number(p.reviewed)+28800)*1000).toISOString().slice(0,7);
  if(!months.has(key))months.set(key,[]);
  months.get(key).push(p);
 }
 return <>
  {busy?<section className="work-list maya-progress" role="status">
   <LoaderCircle size={34} aria-hidden="true"/>
   <h2>Confirming your payment with Maya</h2>
   {item&&<p>{loans.get(item.loan_id)?.equipment} / {money(item.amount)}</p>}
   <p>Please keep this page open.</p>
  </section>:<>
  {notice&&<p className="school-policy maya-result" role="status">{success&&<CircleCheck size={22} aria-hidden="true"/>}{notice}</p>}
  <div className="pay-summary">{[['Outstanding',outstanding],['Awaiting review',outstanding.filter(p=>p.state==='Pending')],['Verified payments',verified]].map(([label,items])=><div key={label}>{label}<strong>{sum(items)}</strong></div>)}</div>
  {message&&<p role="status" className="school-policy">{message}</p>}
  <section className="work-list">
   <div className="work-tools"><h2>{report?'Verified revenue by month':history?'Payment history':'Outstanding rentals'}</h2>
    {!report&&<label><input type="search" placeholder="Search payments" aria-label="Search payments" value={query} onChange={e=>setQuery(e.target.value)}/></label>}
    {admin&&!history&&!report&&<button className="outline" disabled={demo} onClick={()=>setSelected({config:true})}>Payment instructions</button>}
   </div>
   {report?[...months.keys()].sort().reverse().map(month=>{
    const group=months.get(month);
    return <div className="work-row" key={month}><span><b>{month}</b><small>{['Cash',...channels].map(m=>m+' '+sum(group.filter(p=>p.method===m))).join(' / ')}</small></span><b>{sum(group)}</b></div>
   }):rows.map(p=><div className="work-row pay-row" key={p.id||p.loan_id}>
    <span><b>{p.loan.equipment}</b><small>{admin&&p.loan.customer+' / '}{p.loan_id}</small><small>{p.loan.start} to {p.loan.end}</small>
     {p.method&&<small>{p.method} {p.reference_no} / {date(p.reviewed||p.submitted)}</small>}{p.note&&<small>{p.note}</small>}</span>
    <b>{money(p.amount)}</b><span className={'work-state '+(p.state==='Rejected'?'attention':'')}>{p.state}</span>
    {p.state==='Verified'?<button className="outline" onClick={()=>receipt(p)}><Download size={15}/>Receipt</button>:!history&&(admin||p.state!=='Pending')&&<button className="primary" onClick={()=>setSelected(p)}><Receipt size={16}/>{admin?p.state==='Pending'?'Review':'Record cash':'Pay'}</button>}
   </div>)}
   {!(report?months.size:rows.length)&&<p className="work-empty">{report?'No verified payments yet.':query?'No matches.':history?sandbox.length?'See Maya Sandbox below for test payments.':'No transactions yet.':'No outstanding rentals.'}</p>}
  </section>
  <SandboxHistory items={sandbox} admin={admin} check={check} report={report} loans={loans} query={query}/>
  </>}
  {selected&&(admin||selected.config||!completed.has(selected.loan_id))&&<PaymentForm row={selected} admin={admin} methods={billing?.methods||{}} done={text=>{setSelected(null);setMessage(text);if(text)refresh()}}/>}
 </>
}
