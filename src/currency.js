export const CURRENCY='PHP';
export function money(value,{compact=false}={}){
 return new Intl.NumberFormat('en-PH',{style:'currency',currency:CURRENCY,minimumFractionDigits:compact?0:2,maximumFractionDigits:compact?0:2}).format(Number(value));
}
