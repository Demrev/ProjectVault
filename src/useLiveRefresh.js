import {useEffect,useRef} from 'react';
// Refresh visible workspaces and catch up immediately when the user returns.
export default function useLiveRefresh(refresh,enabled=true){
 const latest=useRef(refresh);latest.current=refresh;
 useEffect(()=>{if(!enabled)return;let running=false;
  const update=async()=>{if(document.visibilityState==='hidden'||running)return;running=true;try{await latest.current()}finally{running=false}};
  update();const timer=setInterval(update,10000);window.addEventListener('focus',update);document.addEventListener('visibilitychange',update);
  return()=>{clearInterval(timer);window.removeEventListener('focus',update);document.removeEventListener('visibilitychange',update)};
 },[enabled]);
}
