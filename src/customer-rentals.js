export function todayInShanghai(date=new Date()) {
 return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
}
export function rentalStatus(rental,today=todayInShanghai()) {
 if(rental.status==='Returned')return 'Returned';
 if(rental.end<today)return 'Overdue';
 if(rental.start>today)return 'Upcoming';
 if(rental.end===today)return 'Due today';
 return 'Active';
}
export function upcomingEvents(rentals,today=todayInShanghai()) {
 return rentals.filter(r=>r.status!=='Returned').flatMap(r=>[
  ...(r.start>today?[{rental:r,date:r.start,type:'Pickup'}]:[]),
  {rental:r,date:r.end,type:'Return'}
 ]).sort((a,b)=>a.date.localeCompare(b.date));
}
