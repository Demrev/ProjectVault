import {price,quote} from './currency';
import React,{useState} from 'react';

import catalog from '../database/school.json';
import rates from '../database/school-rates.json';
import EquipmentPhoto from './EquipmentPhoto';

export const categories=Object.keys(catalog);
export const maxDays=item=>(item?.rule||catalog[item?.category])?.[1];
export const policy=item=>(item?.rule||catalog[item?.category])?.[2]||'Admin approval';
export function limit(item){
 const n=maxDays(item);
 return n===0?'Class day':n===1?'1 day':item.category==='Books & Learning Materials'?'7-'+n+' days':n?n+' days max':'By agreement';
}
export const duration=r=>r.start===r.end?'Same day':Math.round((Date.parse(r.end)-Date.parse(r.start))/86400000)+' d';
export function offset(date,n){
 return date&&n!==undefined?new Date(Date.parse(date)+n*86400000).toISOString().slice(0,10):undefined;
}
export function inventoryState(item,loans,today){
 if(item.service_state&&item.service_state!=='Available')return item.service_state;
 if(item.status==='Maintenance')return 'Under maintenance';
 if(item.status==='Rented'||loans.some(r=>r.start<=today&&r.status!=='Returned'))return 'Borrowed';
 return loans.some(r=>r.start>today&&r.status!=='Returned')?'Reserved':'Available';
}
export const description=item=>[item.brand,item.model,item.storage_location,item.item_condition].filter(Boolean).join(' · ')||item.description;
export const examples=categories.flatMap(category=>catalog[category].slice(3).map((name,i)=>{
 const asset_id='PV-'+catalog[category][0]+'-'+String(i+1).padStart(3,'0');
 return {category,name:name+' · '+asset_id,asset_id,id:asset_id,status:'Available',item_condition:'Good',service_state:'Available',rental_rate:rates[name]??0};
}));

export function Supervisor({item}){
 return maxDays(item)===0?<label>Supervising faculty member<input name="supervisor" required maxLength={100} placeholder="Faculty name"/></label>:null;
}
function AssetFields({item={}}){
 const [paid,setPaid]=useState(Number(item.rental_rate)>0);
 return <>
  <div className="form-row"><label>Pricing<select value={paid?"paid":"free"} onChange={e=>setPaid(e.target.value==="paid")}><option value="free">Free borrowing</option><option value="paid">Paid rental</option></select></label><label>Daily rate (PHP)<input type="number" name="rental_rate" key={String(paid)} required min={paid?"0.01":"0"} max="99999999.99" step="0.01" readOnly={!paid} defaultValue={paid?item.rental_rate||"":0}/></label></div><div className="form-row"><label>Brand<input name="brand" defaultValue={item.brand} maxLength={100}/></label><label>Model<input name="model" defaultValue={item.model} maxLength={100}/></label></div>
  <label>Serial number<input name="serial_number" defaultValue={item.serial_number} maxLength={100}/></label>
  <label>Storage location<input name="storage_location" defaultValue={item.storage_location} maxLength={100} placeholder="Building, room or cabinet"/></label>
  <div className="form-row"><label>Condition<select name="item_condition" defaultValue={item.item_condition||'Good'}>{['New','Good','Fair','Poor'].map(s=><option key={s}>{s}</option>)}</select></label>
  <label>Service status<select name="service_state" defaultValue={item.status==='Under maintenance'?'Under maintenance':item.service_state}>{['Available','Under maintenance','Damaged','Lost','Pending inspection'].map(s=><option key={s}>{s}</option>)}</select></label></div>
 </>
}
export function AssetEditor({item,onSave,busy}){
 return <form onSubmit={e=>{e.preventDefault();onSave({...Object.fromEntries(new FormData(e.currentTarget)),id:item.id})}}>
  <AssetFields item={item}/><button className="outline" disabled={busy}>Save asset details</button>
 </form>
}
export function NewAsset({rules=catalog}){
 const [category,setCategory]=useState(categories[0]),[name,setName]=useState('');
 return <>
  <label>Category<select name="category" value={category} onChange={e=>{setCategory(e.target.value);setName('')}}>{Object.keys(rules).map(c=><option key={c}>{c}</option>)}</select></label>
  <label>Equipment template<select key={category} defaultValue="" onChange={e=>setName(e.target.value)}><option value="">Custom equipment</option>{rules[category].slice(3).map(n=><option key={n}>{n}</option>)}</select></label>
  <p className="school-policy">{limit({category,rule:rules[category]})} · {policy({category,rule:rules[category]})}</p>
  <label>Equipment name<input required name="name" value={name} onChange={e=>setName(e.target.value)} maxLength={100}/></label>
  <label>Asset ID<input name="asset_id" maxLength={40} pattern="[A-Za-z0-9_\-]+" placeholder="Leave blank to generate"/></label>
  <AssetFields/><EquipmentPhoto template={name?{name,category}:null}/>
 </>
}
export function IssueFields({equipment,today,initialId}){
 const items=equipment.filter(e=>['Available','Reserved'].includes(e.status));
 const [id,setId]=useState(initialId),[start,setStart]=useState(today);
 const item=items.find(e=>String(e.id)===String(id))||items[0];
 const days=maxDays(item);const [end,setEnd]=useState("");
 return <>
  <label>Equipment<select name="equipment" required value={item?.id||''} onChange={e=>{setEnd("");setId(e.target.value)}}>
   {!item&&<option value="">No equipment available</option>}
   {items.map(e=><option key={e.id} value={e.id}>{e.name}</option>)}
  </select></label>
  {item&&<p className="school-policy">{price(item)} / {limit(item)} · {policy(item)}</p>}
  <Supervisor item={item}/>
  <div className="form-row"><label>Pickup date<input required type="date" name="start" min={today} value={start} onChange={e=>{setEnd("");setStart(e.target.value)}}/></label>
  <label>Return date<input key={start+item?.id} required onChange={e=>setEnd(e.target.value)} type="date" name="end" min={item?.category==='Books & Learning Materials'?offset(start,7):days===undefined?offset(start,1):start} max={offset(start,days)} defaultValue={days===0?start:''} readOnly={days===0}/></label></div>
  <input type="hidden" name="quoted_rate" value={item?.rental_rate||0}/>
  {Number(item?.rental_rate)>0&&(end||days===0)&&<p className="school-policy">Rental total {quote(item,(Date.parse(end)-Date.parse(start))/86400000)}</p>}
 </>
}
