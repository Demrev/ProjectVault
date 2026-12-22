import React,{useState} from 'react';
import {ArrowDownLeft,BarChart3,Package,ClipboardList,CalendarDays,ChevronRight,Download,Plus,Clock3} from 'lucide-react';
import {adminMetrics} from './admin-metrics';
import {todayInShanghai,upcomingEvents} from './customer-rentals';
const ReportChart=React.lazy(()=>import('./ReportChart'));
const count=n=>n.toLocaleString('en-US');

export default function AdminOverview({equipment,rentals,requests=[],period,setPeriod,nav,setModal,exportData,browseLoans,browseEquipment,isReports=false}){
 const [scheduleView,setScheduleView]=useState('All events');
 const today=todayInShanghai(),m=adminMetrics(equipment,rentals,period,today);
 const events=upcomingEvents(rentals,today);
 const matchingEvents=events.filter(event=>scheduleView==='All events'||(scheduleView==='Pickups'?event.type==='Pickup':event.type==='Return'&&event.date<=today));
 const visibleEvents=matchingEvents.slice(0,5);
 const fleet=[['Available',m.available,'#558459'],['Borrowed',m.rented,'#a9c6b0'],['Reserved',m.reserved,'#d3a958'],['Other unavailable',m.maintenance,'#b9adb0']];
 const chartTotal=m.months.reduce((sum,x)=>sum+x.total,0);
 const availability=equipment.length?Math.round(m.available/equipment.length*100):0;
 const pending=requests.filter(r=>r.status==='Pending').length;
 const stats=[
  {label:'Loans in period',value:count(m.booked),detail:new Date(m.month+'-01T12:00').toLocaleDateString('en-US',{month:'long',year:'numeric'}),action:()=>nav('Reports')},
  {label:'Active loans',value:m.active.length,detail:'Includes due and overdue loans',action:()=>browseLoans('Active')},
  {label:'Equipment available',value:m.available,detail:`Of ${equipment.length} inventory items`,action:browseEquipment},
  {label:'Returns to follow up',value:m.due.length,detail:'Due today or overdue',action:()=>browseLoans('Needs return')},
 ];
 return <>
  <div className="admin-overview-bar"><div className="admin-overview-tabs"><button className={!isReports?'chosen':''} aria-pressed={!isReports} onClick={()=>nav('Overview')}>Workspace overview</button><button className={isReports?'chosen':''} aria-pressed={isReports} onClick={()=>nav('Reports')}>Borrowing reports</button></div><span className="period-caption">Reporting period</span><label className="admin-period"><CalendarDays size={16}/><select aria-label="Reporting period" value={period} onChange={e=>setPeriod(e.target.value)}><option>This month</option><option>Last month</option></select></label></div>
  {!isReports&&<div className="dashboard-priorities" aria-label="Workspace priorities"><div className="dashboard-priority-label"><Clock3 size={18}/><span>{pending||m.due.length?'Needs your attention':'No pending requests or due returns'}</span></div><button onClick={()=>nav('Requests')}><b>{pending}</b> {pending===1?'request':'requests'} to review<ChevronRight size={16}/></button><button onClick={()=>browseLoans('Needs return')}><b>{m.due.length}</b> {m.due.length===1?'return':'returns'} to follow up<ChevronRight size={16}/></button></div>}
  <div className="admin-stat-grid">{stats.map(({label,value,detail,action})=><button className="admin-stat" key={label} onClick={action} aria-label={'View '+label.toLowerCase()}><span className="admin-stat-top">{label}</span><strong>{value}</strong><span className="dashboard-stat-detail">{detail}</span></button>)}</div>
  {!isReports&&<>
   <div className="dashboard-operations">
    <section className="admin-calendar"><div className="admin-panel-heading"><div><h2>Pickups & returns</h2><p>Your next scheduled loan events.</p></div><CalendarDays size={20}/></div>
     <div className="dashboard-schedule-filters" aria-label="Filter schedule">{['All events','Due returns','Pickups'].map(view=><button key={view} aria-pressed={view===scheduleView} className={view===scheduleView?'chosen':''} onClick={()=>setScheduleView(view)}>{view}</button>)}</div>
     {visibleEvents.length?visibleEvents.map(event=><button className="admin-calendar-row" key={event.rental.id+event.type} onClick={()=>setModal({...event.rental,type:'rental-detail'})}><span className="admin-date-tile"><small>{new Date(event.date+'T12:00').toLocaleDateString('en-US',{month:'short'})}</small><b>{event.date.slice(8)}</b></span><span><b>{event.rental.equipment}</b><small>{event.rental.customer}</small></span><span className={'dashboard-event-type'+(event.date<today?' overdue':'')}>{event.type}{event.date<today?' overdue':event.date===today?' today':''}</span><ChevronRight size={17}/></button>):<div className="admin-schedule-empty"><CalendarDays size={27}/><span>{events.length?'No events match this view.':'No pickups or returns scheduled.'}</span><button className="text-button" onClick={()=>events.length?setScheduleView('All events'):setModal('rental')}>{events.length?'Show all events':'Create a loan'}</button></div>}
     <div className="dashboard-scope-note" role="status">Showing {visibleEvents.length} of {matchingEvents.length} events</div>
    </section>
    <section className="dashboard-stock-panel"><div className="admin-panel-heading"><div><h2>Inventory status</h2><p>{equipment.length} items in your workspace.</p></div><Package size={20}/></div><div className="dashboard-stock-bar" role="img" aria-label={`${m.available} available, ${m.rented} borrowed, ${m.reserved} reserved, ${m.maintenance} unavailable`}><span style={{width:(equipment.length?m.available/equipment.length*100:0)+'%'}}/><span style={{width:(equipment.length?m.rented/equipment.length*100:0)+'%'}}/><span style={{background:"#d3b77a",width:(equipment.length?m.reserved/equipment.length*100:0)+'%'}}/><span style={{background:"#dfd4c1",width:(equipment.length?m.maintenance/equipment.length*100:0)+'%'}}/></div><dl className="dashboard-stock-facts"><div><dt><i/>Available</dt><dd>{m.available}</dd></div><div><dt><i/>Borrowed</dt><dd>{m.rented}</dd></div><div><dt><i style={{background:"#d3b77a"}}/>Reserved</dt><dd>{m.reserved}</dd></div><div><dt><i style={{background:"#dfd4c1"}}/>Other unavailable</dt><dd>{m.maintenance}</dd></div></dl><div className="dashboard-stock-actions"><button className="outline" onClick={browseEquipment}>View available equipment</button><button className="text-button" onClick={()=>setModal('equipment')}><Plus size={16}/>Add equipment</button></div></section>
   </div>
  </>}
  {isReports&&<div className="admin-insights">
   <section className="admin-trend"><div className="admin-panel-heading"><div><h2>Borrowing trends</h2><p>Loan count grouped by pickup month.</p></div><button className="outline" onClick={exportData}><Download size={16}/>Export loans</button></div><div className="admin-chart-total"><strong>{count(chartTotal)}</strong><span>loans over six months</span></div>
    {chartTotal>0?<div className="report-bars"><React.Suspense fallback="Loading chart..."><ReportChart type="bar" rows={m.months.map(x=>[x.label,x.total])} label={m.months.map(x=>x.label+" "+count(x.total)+" loans").join(", ")}/></React.Suspense></div>:<div className="dashboard-chart-empty"><BarChart3 size={28}/><p>No loans in this six-month period.</p></div>}
    <div className="admin-chart-note"><span>Each issued unit counts as one loan.</span></div>
   </section>
   <section className="admin-fleet"><div className="admin-panel-heading"><h2>Equipment availability</h2><Package size={20}/></div><div className="admin-donut-wrap"><div className="report-ring">{equipment.length>0&&<React.Suspense fallback={null}><ReportChart type="doughnut" rows={fleet} label={fleet.map(([name,n])=>name+" "+n).join(", ")}/></React.Suspense>}<div><strong>{availability}%</strong><span>available</span></div></div></div><div className="admin-fleet-legend">{fleet.map(([label,n,color])=><div key={label}><span><i style={{background:color}}/>{label}</span><b>{n}</b></div>)}</div><button className="admin-panel-link" onClick={()=>nav('Equipment')}>Manage equipment</button></section>
  </div>}
 </>;
}
