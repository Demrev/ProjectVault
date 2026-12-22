import React,{useEffect,useRef} from 'react';
import {Chart,BarController,BarElement,CategoryScale,LinearScale,DoughnutController,ArcElement,Tooltip} from 'chart.js';

Chart.register(BarController,BarElement,CategoryScale,LinearScale,DoughnutController,ArcElement,Tooltip);

export default function ReportChart({type,rows,label}){
 const canvas=useRef(null);
 // The workspace polls every ten seconds. Keep the current chart and tooltip for identical data.
 const dataKey=JSON.stringify(rows);
 useEffect(()=>{
  const values=JSON.parse(dataKey);
  const bars=type==='bar';
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const root=document.documentElement;
  const colors=()=>values.map(([, ,color],i)=>color||(root.dataset.theme==='dark'
   ?(i===values.length-1?'#afe398':'#659a81')
   :(i===values.length-1?'#345f43':'#92b49a')));
  const chart=new Chart(canvas.current,{
   type,
   data:{labels:values.map(row=>row[0]),datasets:[{
    data:values.map(row=>row[1]),backgroundColor:colors(),borderWidth:0,
    ...(bars?{borderRadius:6,maxBarThickness:48}:{spacing:2,hoverOffset:4})
   }]},
   options:{
    maintainAspectRatio:false,responsive:true,
    animation:motion.matches?false:{duration:650,easing:'easeOutQuart'},
    plugins:{tooltip:{displayColors:false,padding:10,callbacks:{
     label:ctx=>bars?ctx.formattedValue+(ctx.raw===1?' loan':' loans'):ctx.label+': '+ctx.formattedValue
    }}},
    ...(bars?{
     interaction:{intersect:false,mode:'index'},
     scales:{
      x:{grid:{display:false},border:{display:false},ticks:{autoSkip:false,maxRotation:0,color:()=>getComputedStyle(canvas.current).color}},
      y:{beginAtZero:true,border:{display:false},grid:{color:()=>getComputedStyle(canvas.current).borderColor},ticks:{precision:0,maxTicksLimit:6,color:()=>getComputedStyle(canvas.current).color}}
     }
    }:{cutout:'74%',layout:{padding:5}})
   }
  });
  const observer=new MutationObserver(()=>{
   chart.data.datasets[0].backgroundColor=colors();
   chart.update('none');
  });
  observer.observe(root,{attributes:true,attributeFilter:['data-theme']});
  return ()=>{observer.disconnect();chart.destroy()};
 },[type,dataKey]);
 return <canvas ref={canvas} role="img" aria-label={label}/>;
}
