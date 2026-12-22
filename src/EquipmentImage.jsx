import React,{useState} from 'react';
import sheet from './images/equipment.png';
import catalog from '../database/school.json';

// The illustrations have different widths. Each row gives its vertical bounds
// followed by the eleven horizontal edges of its ten illustrations.
const rows=[
 [3,149,4,165,291,428,528,664,787,930,1051,1196,1319],
 [155,305,5,149,292,416,544,663,800,927,1048,1193,1318],
 [312,442,5,162,298,430,530,662,797,923,1060,1204,1319],
 [444,598,4,150,260,412,541,680,791,937,1073,1179,1321],
 [602,725,4,138,274,410,534,656,779,927,1052,1173,1321],
 [726,870,5,136,268,382,540,690,785,900,1063,1169,1321],
 [871,990,5,136,282,397,537,646,791,927,1049,1202,1320],
 [992,1095,5,135,262,411,531,663,780,919,1043,1187,1320],
 [1096,1189,5,147,293,424,531,659,786,929,1055,1189,1320],
];
const names=Object.values(catalog).flatMap(group=>group.slice(3));
const lookup=new Map(names.map((name,i)=>[name.toLowerCase(),i]));
const legacy={Cameras:13,Lenses:17,Drones:86,Lighting:62};

export default function EquipmentImage({src,name='',category,className=''}) {
 const [failed,setFailed]=useState(null);
 if(src&&src!==failed)return <img className={className} src={src} alt={name} loading="lazy" onError={()=>setFailed(src)}/>;
 const key=name.split(' · ')[0].trim().toLowerCase();
 const index=lookup.get(key)??lookup.get(catalog[category]?.[3]?.toLowerCase())??legacy[category]??87;
 const [top,bottom,...edges]=rows[Math.floor(index/10)];
 const col=index%10,left=edges[col],width=edges[col+1]-left,height=bottom-top;
 return <svg className={'equipment-art '+className} role="img" aria-label={name+' illustration'} viewBox="0 0 160 160">
  <svg x={(160-width)/2} y={(160-height)/2} width={width} height={height} overflow="hidden">
   <image href={sheet} x={-left} y={-top} width="1322" height="1190"/>
  </svg>
 </svg>;
}
