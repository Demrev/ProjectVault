import React,{useState} from 'react';
import {flushSync} from 'react-dom';
import {Moon,Sun} from 'lucide-react';

const key='projectvault-theme';
const root=document.documentElement;
try {
 root.dataset.theme=localStorage.getItem(key)==='dark'?'dark':'light';
} catch { root.dataset.theme='light'; }

export default function ThemeToggle(){
 const [dark,setDark]=useState(()=>root.dataset.theme==='dark');
 const label=dark?'Switch to light mode':'Switch to dark mode';
 function toggle(){
  function apply(){
   root.dataset.theme=dark?'light':'dark';
   setDark(!dark);
   try {localStorage.setItem(key,root.dataset.theme)} catch { /* Private browsing */ }
  }
  if(!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches){
   apply();
   return;
  }
  document.startViewTransition(()=>flushSync(apply));
 }
 return <button type="button" className="theme-toggle" title={label} aria-label={label} onClick={toggle}>
  {dark?<Sun size={19}/>:<Moon size={19}/>}
 </button>
}
