import {completedCustomerLoans} from './customer-rentals';
import {Avatar} from './ProfilePhoto';
import React,{useState,useRef,useLayoutEffect} from 'react';
import {Wallet,Receipt,ChartColumn,LayoutDashboard,Package,Layers,ClipboardList,Clock3,Undo2,CalendarDays,TriangleAlert,Users,UserCog,Wrench,BarChart3,History,Settings,PanelLeftClose,PanelLeftOpen,ChevronDown,ChevronRight,MoreHorizontal,X,LogOut} from 'lucide-react';
import logo from './images/PV_logo.png';
import {rentalStatus,outstandingStatuses} from './customer-rentals';

const adminGroups=[
 ['Workspace',['Overview',LayoutDashboard],['Equipment',Package],['Categories',Layers]],
 ['Borrowing',['Loans',ClipboardList],['Requests',Clock3],['Returns',Undo2],['Overdue',TriangleAlert],['Reservations',CalendarDays]],
 ['Management',['Borrowers',Users],['Users',UserCog],['Maintenance',Wrench],['Reports',BarChart3]],
 ['Finance',['Payments',Wallet],['Transactions',Receipt],['Revenue reports',ChartColumn]],
 ['System',['Activity logs',History],['Settings',Settings]]
];
const borrowerGroups=[
 ['Workspace',['Overview',LayoutDashboard],['Browse equipment',Package,'Browse'],['My requests',Clock3,'Requests'],['My loans',ClipboardList,'Loans']],
 ['Borrowing',['My reservations',CalendarDays],['Borrowing history',History]],
 ['Finance',['My payments',Wallet],['Payment history',Receipt]],
 ['Account',['Profile & settings',Settings]]
];
export function notices(records,requests,today){
 const items=records.filter(r=>['Due today','Overdue','Upcoming'].includes(rentalStatus(r,today))).map(r=>({
  id:r.id,title:r.start>today?'Pickup on '+r.start:r.end<today?'Overdue since '+r.end:'Return due today',detail:r.equipment,loan:r
 }));
 return items.concat(requests.filter(r=>r.status!=='Pending').map(r=>({id:r.id,title:'Request '+r.status.toLowerCase(),detail:[r.equipment,r.review_note].filter(Boolean).join(' / ')})));
}
export default function Sidebar({admin=false,page,go,logout,name,photo,records,requests,today,maintenance=0,billing}){
 const groups=admin?adminGroups:borrowerGroups;
 const key=admin?'admin-rail':'borrower-rail';
 const [rail,setRail]=useState(()=>localStorage.getItem(key)==='1');
 const [fold,setFold]=useState({});
 const dialog=useRef(null);
 const desktop=useRef(null);
 const currentGroup=groups.find(([, ...items])=>items.some(([label])=>label===page))?.[0];
 useLayoutEffect(()=>{
  setFold(old=>old[currentGroup]?{...old,[currentGroup]:false}:old);
 },[page,rail,currentGroup]);
 useLayoutEffect(()=>{
  const nav=desktop.current.parentElement;
  function reveal(){
   const item=desktop.current.querySelector('[aria-current="page"]');
   if(!item||!item.offsetWidth)return;
   const box=item.getBoundingClientRect(),bounds=nav.getBoundingClientRect();
   if(box.top<bounds.top)nav.scrollTop+=box.top-bounds.top;
   else if(box.bottom>bounds.bottom)nav.scrollTop+=box.bottom-bounds.bottom;
  }
  reveal();
  const observer=new ResizeObserver(reveal);
  observer.observe(nav);
  return ()=>observer.disconnect();
 },[page,rail,fold[currentGroup]]);
 const pending=requests.filter(r=>r.status==='Pending').length;
 const count=status=>records.filter(r=>rentalStatus(r,today)===status).length;
 const payments=billing?.entries||[];
 const settled=completedCustomerLoans(billing);
 const counts={
  Payments:payments.filter(p=>p.state==='Pending').length,
  'My payments':records.filter(r=>Number(r.rental_rate)>0&&!settled.has(r.id)).length,
  Requests:pending,'My requests':pending,Overdue:count('Overdue'),
  Returns:records.filter(r=>outstandingStatuses.includes(rentalStatus(r,today))).length,
  Reservations:count('Upcoming'),'My reservations':count('Upcoming'),
  Maintenance:maintenance
 };
 const primary=admin?['Overview','Equipment','Loans','Requests']:['Overview','Browse equipment','My requests','My loans'];
 const secondary=groups.flatMap(([, ...links])=>links).filter(([label])=>!primary.includes(label));
 const moreSelected=!primary.includes(page);
 
 function link([label,Icon,short],mobile=false){
  return <button key={label} title={label} data-section={label} aria-label={label} aria-current={page===label?'page':undefined} className={'nav-item '+(page===label?'selected':'')} onClick={()=>go(label)}>
   <Icon size={19}/><span className="side-label">{mobile&&short?short:label}</span>
   {!!counts[label]&&<small className="nav-count">{counts[label]}</small>}
  </button>
 }
 return <aside className={(admin?'sidebar':'customer-sidebar')+' workspace-side'+(rail?' rail':'')}>
  <div className="side-top"><button className="side-logo" onClick={()=>go('Overview')}><img width="31" height="32" src={logo} alt=""/>ProjectVault</button>
   <button className="side-toggle" title={rail?'Expand sidebar':'Collapse sidebar'} aria-expanded={!rail} onClick={()=>{localStorage.setItem(key,rail?'0':'1');setRail(!rail)}}>{rail?<PanelLeftOpen size={19}/>:<PanelLeftClose size={19}/>}</button></div>
  <nav aria-label="Workspace navigation">
   <div className="side-desktop" ref={desktop}>{groups.map(([title,...links])=><div key={title} className="side-group">
    <button className="side-section" aria-expanded={!fold[title]} data-current={currentGroup===title} onClick={()=>setFold({...fold,[title]:!fold[title]})}>{title}<ChevronDown size={14}/></button>
    {(rail||!fold[title])&&links.map(item=>link(item))}
   </div>)}</div>
   <div className="side-mobile">
    {primary.map(label=>link(groups.flatMap(g=>g.slice(1)).find(item=>item[0]===label),true))}
    <button className={'nav-item mobile-more'+(moreSelected?' selected':'')} aria-haspopup="dialog" onClick={()=>dialog.current.showModal()}><MoreHorizontal size={20}/>More</button>
   </div>
   <dialog ref={dialog} className="workspace-menu" aria-label="More options" onClick={e=>{if(e.target===dialog.current)dialog.current.close()}}>
    <div><div className="menu-title">Workspace<button aria-label="Close menu" onClick={()=>dialog.current.close()}><X size={20}/></button></div>
     {secondary.map(([label,Icon])=><button key={label} aria-label={label} aria-current={page===label?'page':undefined} onClick={()=>{dialog.current.close();go(label)}}><Icon size={19}/>{label}{counts[label]>0&&<small>{counts[label]}</small>}<ChevronRight size={16}/></button>)}
     <button onClick={()=>{dialog.current.close();logout()}}><LogOut size={19}/>Logout</button>
    </div>
   </dialog>
  </nav>
  <div className="side-bottom"><button className="side-account" title={name} onClick={()=>go(admin?'Settings':'Profile & settings')}><Avatar name={name} photo={photo}/><span>{name}<small>{admin?'Administrator':'Student / Faculty'}</small></span></button>
  <button className="side-exit" aria-label="Logout" title="Logout" onClick={logout}><LogOut size={18}/></button></div>
 </aside>
}
