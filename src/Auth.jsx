import React,{useState,useEffect,useRef} from 'react';
import {LogOut,X} from 'lucide-react';
import './auth.css';
import Register from './Register.jsx';
import Login from './SignIn.jsx';
import CustomerPortal from './CustomerDashboard.jsx';
import './login-design.css';
import './logout.css';
const api='/ProjectVault/api/index.php?action=';

export default function AuthGate({children}){
 const [route,setRoute]=useState(location.hash||'#/login/customer');
 const [user,setUser]=useState(null),[loading,setLoading]=useState(true);
 const [confirmLogout,setConfirmLogout]=useState(false),[loggingOut,setLoggingOut]=useState(false),[logoutError,setLogoutError]=useState('');
 useEffect(()=>{const change=()=>setRoute(location.hash||'#/login/customer');addEventListener('hashchange',change);fetch(api+'session').then(r=>r.ok?r.json():null).then(setUser).catch(()=>setUser(null)).finally(()=>setLoading(false));return()=>removeEventListener('hashchange',change)},[]);
 function requestLogout(){setLogoutError('');setConfirmLogout(true);}
 async function logout(){
  if(loggingOut)return;
  setLoggingOut(true);setLogoutError('');
  try{const response=await fetch(api+'logout',{method:'POST'});if(!response.ok)throw Error('Unable to log out. Please try again.');const role=user?.role||'customer';setConfirmLogout(false);setUser(null);location.hash='/login/'+role;}
  catch(error){setLogoutError(error.message||'Unable to log out. Please try again.');}
  finally{setLoggingOut(false);}
 }
 if(loading)return <div className="auth-loading">Opening ProjectVault…</div>;
 if(route==='#/demo')return <><div className="demo-banner">Demo workspace · <a href="#/login/admin">Admin sign in</a> · <a href="#/login/customer">Customer sign in</a></div>{children}</>;
 if(user)return <>{user.role==='admin'?React.cloneElement(children,{user,onLogout:requestLogout}):<CustomerPortal user={user} logout={requestLogout}/>}{confirmLogout&&<LogoutConfirmation busy={loggingOut} error={logoutError} onCancel={()=>setConfirmLogout(false)} onConfirm={logout}/>}</>;
 if(route==='#/register/customer')return <Register onRegister={u=>{setUser(u);location.hash='/customer'}}/>;
 return <Login key={route} role={route==='#/login/admin'?'admin':'customer'} onLogin={u=>{setUser(u);location.hash=u.role==='admin'?'/admin':'/customer'}}/>;
}

function LogoutConfirmation({busy,error,onCancel,onConfirm}){
 const dialog=useRef(null),cancel=useRef(null);
 useEffect(()=>{const previous=document.activeElement;const overflow=document.body.style.overflow;document.body.style.overflow='hidden';cancel.current?.focus();return()=>{document.body.style.overflow=overflow;previous?.focus()}},[]);
 function keydown(event){
  if(event.key==='Escape'&&!busy){event.preventDefault();event.stopPropagation();onCancel();}
  if(event.key==='Tab'){
   const controls=dialog.current.querySelectorAll('button:not(:disabled)');
   if(!controls.length){event.preventDefault();return;}
   const first=controls[0],last=controls[controls.length-1];
   if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
   else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
  }
 }
 return <div className="logout-backdrop" onClick={()=>{if(!busy)onCancel()}} onKeyDown={keydown}><section ref={dialog} className="logout-dialog" role="dialog" aria-modal="true" aria-labelledby="logout-title" aria-describedby="logout-description" aria-busy={busy} onClick={e=>e.stopPropagation()}><button className="logout-close" type="button" aria-label="Cancel logout" disabled={busy} onClick={onCancel}><X size={18}/></button><div className="logout-symbol"><LogOut size={25}/></div><span className="logout-kicker">SEE YOU NEXT TIME</span><h2 id="logout-title">Ready to log out?</h2><p id="logout-description">Are you sure you want to log out of ProjectVault? You’ll need to sign in again to access your dashboard.</p>{error&&<p className="logout-error" role="alert">{error}</p>}<div className="logout-actions"><button ref={cancel} type="button" disabled={busy} onClick={onCancel}>Cancel</button><button type="button" disabled={busy} onClick={onConfirm}><LogOut size={15}/>{busy?'Logging out…':'Logout'}</button></div></section></div>;
}
