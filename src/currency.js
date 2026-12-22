export const CURRENCY='PHP';
export function money(value,{compact=false}={}){
 return new Intl.NumberFormat('en-PH',{style:'currency',currency:CURRENCY,minimumFractionDigits:compact?0:2,maximumFractionDigits:compact?0:2}).format(Number(value));
}

export const price=item=>Number(item?.rental_rate)>0?money(item.rental_rate)+' / day':'Free';
export const quote=(item,days)=>money(Math.round(Number(item?.rental_rate||0)*100)*Math.max(1,days||1)/100);
