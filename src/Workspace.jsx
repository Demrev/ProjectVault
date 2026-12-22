import ProfilePhoto from './ProfilePhoto';
import React,{useState} from 'react';
import {ChevronRight,Plus,Search} from 'lucide-react';
import {RequestDialog} from './RentalRequests';
import {notices} from './Sidebar';
import {limit,policy} from './School';
import {rentalStatus,outstandingStatuses} from './customer-rentals';
import catalog from '../database/school.json';

function Editor({title,action,onClose,refresh,children,disabled=false}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 async function submit(e){
  e.preventDefault();
  if(busy||disabled)return;
  const data=Object.fromEntries(new FormData(e.currentTarget));
  if(action==='save-user'&&data.role==='admin'&&!window.confirm('Allow this account to manage users, inventory and all school loans?'))return;
  setBusy(true);setError('');
  try{
   const r=await fetch('/ProjectVault/api/index.php?action='+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
   const body=await r.json();
   if(!r.ok)throw Error(body.error||'Unable to save changes.');
   await refresh();onClose(true);
  }catch(err){setError(err.message);setBusy(false)}
 }
 return <RequestDialog title={title} busy={busy} onClose={()=>onClose(false)}>
  <form className="manage-form" onSubmit={submit}>{children}
   {error&&<p role="alert" className="request-error">{error}</p>}
   <button disabled={busy||disabled} className="request-primary request-full">{busy?'Saving...':'Save changes'}</button>
  </form>
 </RequestDialog>
}
function AccountFields({person,self}){
 return <>
  {person.id&&<input type="hidden" name="id" value={person.id}/>}
  <label>Full name<input required name="name" maxLength={100} defaultValue={person.name}/></label>
  <label>Email<input required type="email" name="email" maxLength={190} defaultValue={person.email}/></label>
  {!self&&<>
   <label>Role<select name="role" defaultValue={person.role||'customer'}><option value="customer">Student / Faculty</option><option value="admin">Administrator</option></select></label>
   <label>Access<select name="enabled" defaultValue={person.enabled??1}><option value="1">Active</option><option value="0">Suspended</option></select></label>
   {person.id&&<p>Saving changes signs this user out of existing sessions. Suspending access keeps their loan history.</p>}
  </>}
  {self&&<label>Current password<input type="password" name="current" required autoComplete="current-password"/></label>}
  <label>{person.id?'New password (optional)':'Password'}<input type="password" name="password" minLength={12} maxLength={72} required={!person.id} autoComplete="new-password" placeholder="At least 12 characters"/></label>
  <label>Confirm password<input type="password" name="confirmation" autoComplete="new-password" required={!person.id}/></label>
 </>
}
function CategoryFields({entry}){
 const [approval,setApproval]=useState(entry.rule?.[2]||'Admin approval');
 const supervised=approval==='Faculty supervision',books=entry.rule?.[0]==='LIB';
 return <>
  {entry.name&&<input name="edit" type="hidden" value="1"/>}
  <label>Category name<input required name="category" defaultValue={entry.name} readOnly={!!entry.name} maxLength={50}/></label>
  <label>Approval<select name="approval" value={approval} onChange={e=>setApproval(e.target.value)}><option>Standard</option><option>Admin approval</option>{!books&&<option>Faculty supervision</option>}</select></label>
  <label>Maximum days<input key={String(supervised)} type="number" name="days" min={books?7:supervised?0:1} max={365} defaultValue={supervised?0:entry.rule?.[1]||3} readOnly={supervised} required/></label>
  <p>{supervised?'Class-day return and supervising faculty name required.':'Staff review all requests. Changes apply to new loans and pending approvals.'}</p>
 </>
}
function List({title,rows,select,placeholder='Search',action}){
 const [query,setQuery]=useState('');
 const filtered=rows.filter(r=>[r.title,r.detail,r.label,r.id].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 return <section className="work-list">
  <div className="work-tools"><h2>{title} <small>{filtered.length}</small></h2>
   <label><Search size={16}/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={placeholder} aria-label={placeholder}/></label>{action}
  </div>
  {filtered.map(r=>{
   const Tag=select?'button':'div';
   return <Tag key={r.id} className="work-row" onClick={select?()=>select(r):undefined}>
    <span><b>{r.title}</b><small>{r.detail}</small></span>
    {r.label&&<span className={'work-state '+(r.alert?'attention':'')}>{r.label}</span>}{select&&<ChevronRight size={17}/>}
   </Tag>
  })}
  {!filtered.length&&<p className="work-empty">{query?'No matching records.':'No records to show.'}</p>}
 </section>
}
export function Management({page,workspace,profile,refresh,go,stock=[],demo=false}){
 const [editing,setEditing]=useState(null),[saved,setSaved]=useState(false);
 const rules=workspace.rules||catalog;
 const accounts=workspace.accounts||[];
 const users=page==='Users',settings=page==='Settings'||page==='Profile & settings',categories=page==='Categories';
 const self=settings||editing?.id===profile.id;
 function close(success){setEditing(null);setSaved(success)}
 function add(label){return <button className="primary" disabled={demo} onClick={()=>setEditing({})}><Plus size={17}/>{label}</button>}
 const categoriesList=Object.entries(rules).map(([name,rule])=>{
  const item={category:name,rule};
  return {id:name,title:name,detail:limit(item)+' / '+policy(item),label:stock.filter(e=>e.category===name).length+' units',entry:{name,rule}};
 });
 return <>
  {demo&&<p className="school-policy">Sign in as an administrator to manage live records.</p>}
  {saved&&<p role="status" className="school-policy">Changes saved.</p>}
  {users&&<List title="User accounts" placeholder="Find a user" action={add('Add user')} select={r=>setEditing(r.person)} rows={accounts.map(person=>({
   id:person.id,title:person.name+(profile.id===person.id?' (you)':''),detail:person.email+' / '+(person.role==='admin'?'Administrator':'Student / Faculty'),label:+person.enabled?'Active':'Suspended',alert:!+person.enabled,person
  }))}/>}
  {settings&&<section className="work-list"><div className="work-tools"><h2>My profile</h2><button className="outline" disabled={demo} onClick={()=>setEditing(profile)}>Edit profile & password</button></div>
   <ProfilePhoto profile={profile} refresh={refresh} disabled={demo}/>
   <div className="work-row"><span><b>{profile.name}</b><small>{profile.email}</small></span><span className="work-state">{profile.role==='admin'?'Administrator':'Student / Faculty'}</span></div>
   {page==='Settings'&&<button className="work-row" onClick={()=>go('Categories')}><span><b>Borrowing policies</b><small>Set time limits and review requirements by category.</small></span><ChevronRight size={17}/></button>}
  </section>}
  {(categories||page==='Borrowing guidelines')&&<>
   {!categories&&<p className="school-policy">Request equipment before pickup and wait for staff approval. Return all accessories by the due date. Supervised items must be returned at the end of class.</p>}
   <List title="Borrowing policies" placeholder="Find a category" rows={categoriesList} action={categories&&add('Add category')} select={categories&&!demo?r=>setEditing(r.entry):null}/>
  </>}
  {page==='Activity logs'&&<List title="Latest 100 actions" placeholder="Find action or user" rows={(workspace.activity||[]).map(a=>({
   id:a.id,title:a.action.replaceAll('-',' ')+' / '+(a.name||'User #'+a.actor_id),detail:new Date(a.stamp*1000).toLocaleString(),label:a.target
  }))}/>}
  {editing&&<Editor title={categories?(editing.name?'Edit policy':'Add category'):self?'Edit profile':editing.id?'Manage user':'Add user'} action={categories?'save-category':self?'save-profile':'save-user'} refresh={refresh} onClose={close}>
   {categories?<CategoryFields entry={editing}/>:<AccountFields person={editing} self={self}/>}
  </Editor>}
 </>
}
export function WorkQueue({page,records,requests,today,stock,open,go,admin=false}){
 if(page==='Maintenance')return <List title="Service queue" placeholder="Find an asset" rows={stock.filter(e=>!['Available','Reserved','Borrowed'].includes(e.status)).map(e=>({id:e.id,title:e.name,detail:[e.category,e.storage_location].filter(Boolean).join(' / '),label:e.status,asset:e}))} select={row=>open(row.asset)} action={<button className="outline" onClick={()=>go('Equipment')}>All equipment</button>}/>;
 if(page==='Notifications')return <List title="Loan and request updates" rows={notices(records,requests,today)} select={r=>r.loan?open(r.loan):go('My requests')}/>;
 const states={'Returns':outstandingStatuses,'Overdue':['Overdue'],'Borrowing history':['Returned']}[page]||['Upcoming'];
 const rows=records.filter(r=>states.includes(rentalStatus(r,today))).sort((a,b)=>states[0]==='Upcoming'?a.start.localeCompare(b.start):states[0]==='Returned'?b.end.localeCompare(a.end):a.end.localeCompare(b.end));
 return <List title={page==='Returns'?'Outstanding loans':page==='Borrowing history'?'Returned equipment':states[0]==='Upcoming'?'Upcoming pickups':'Past due'} placeholder="Search loans" rows={rows.map(loan=>({
  id:loan.id,title:loan.equipment,detail:[admin&&loan.customer,loan.id,loan.start+' to '+loan.end].filter(Boolean).join(' / '),label:rentalStatus(loan,today),alert:loan.end<today&&loan.status!=='Returned',loan
 }))} select={r=>open(admin?{...r.loan,type:'rental-detail'}:r.loan)}/>;
}
