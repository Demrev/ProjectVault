import {rentalStatus,todayInShanghai} from './customer-rentals.js';
export function adminMetrics(equipment,rentals,period='This month',today=todayInShanghai()){
 const date=new Date(today+'T12:00:00Z');
 const selected=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()-(period==='Last month'?1:0),1));
 const month=selected.toISOString().slice(0,7);
 const booked=rentals.filter(r=>r.start.startsWith(month)).reduce((sum,r)=>sum+Number(r.total),0);
 const active=rentals.filter(r=>['Active','Due today','Overdue'].includes(rentalStatus(r,today)));
 const due=active.filter(r=>r.end<=today);
 const maintenance=equipment.filter(e=>e.status==='Maintenance').length;
 const rented=equipment.filter(e=>e.status!=='Maintenance'&&(e.status==='Rented'||active.some(r=>r.equipment===e.name))).length;
 const available=equipment.length-maintenance-rented;
 const months=Array.from({length:6},(_,i)=>{const d=new Date(Date.UTC(selected.getUTCFullYear(),selected.getUTCMonth()-5+i,1));const key=d.toISOString().slice(0,7);return {key,label:d.toLocaleDateString('en-US',{month:'short',timeZone:'UTC'}),total:rentals.filter(r=>r.start.startsWith(key)).reduce((sum,r)=>sum+Number(r.total),0)}});
 return {booked,active,due,maintenance,rented,available,months,month};
}
