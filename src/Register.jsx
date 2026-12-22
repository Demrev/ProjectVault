import React,{useState} from 'react';
import AuthLayout,{PasswordField} from './AuthLayout';
import {Mail,UserRound,Check,AlertCircle,LoaderCircle} from 'lucide-react';

export default function Register({onRegister}){
 const [error,setError]=useState(''),[busy,setBusy]=useState(false),[password,setPassword]=useState(''),[confirmation,setConfirmation]=useState('');
 const bytes=new TextEncoder().encode(password).length;
 const validLength=password.length>=12&&bytes<=72;
 const matches=confirmation.length>0&&password===confirmation;
 async function submit(event){
  event.preventDefault();if(busy)return;setError('');
  const input=Object.fromEntries(new FormData(event.currentTarget));
  if(!validLength){setError('Use at least 12 characters and no more than 72 UTF-8 bytes for your password.');return;}
  if(input.password!==input.password_confirmation){setError('Passwords do not match.');return;}
  setBusy(true);input.email=input.email.trim();
  try{const response=await fetch('/ProjectVault/api/index.php?action=register-customer',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});const data=await response.json();if(!response.ok)throw Error(data.error||'Registration could not be completed.');onRegister(data);}catch(error){setError(error.message);}finally{setBusy(false);}
 }
 return <AuthLayout register>
  <h2>Create your account<span>.</span></h2>
  <p>Request equipment and keep track of your loans with a borrower account.</p>
  <form onSubmit={submit} aria-label="Borrower registration" aria-busy={busy}>
   <label>Full name<div className="auth-email"><UserRound size={18}/><input name="name" autoComplete="name" required maxLength={100} placeholder="Your full name"/></div></label>
   <label>Email address<div className="auth-email"><Mail size={18}/><input name="email" type="email" autoComplete="email" required maxLength={190} placeholder="you@example.com"/></div></label>
   <PasswordField autoComplete="new-password" minLength={12} maxLength={72} aria-describedby="password-help" placeholder="Create a password" value={password} onChange={event=>setPassword(event.target.value)}/>
   <div id="password-help" className="auth-password-guidance"><span className={validLength?'met':''}><Check size={14}/>{bytes>72?'Password is too long; use fewer characters.':'At least 12 characters. A longer passphrase works well.'}</span></div>
   <PasswordField label="Confirm password" name="password_confirmation" autoComplete="new-password" minLength={12} maxLength={72} aria-describedby="password-match" placeholder="Re-enter your password" value={confirmation} onChange={event=>setConfirmation(event.target.value)}/>
   <p id="password-match" className={'auth-password-match'+(matches?' met':'')} aria-live="polite">{confirmation?(matches?'Passwords match.':'Passwords do not match yet.'):'Re-enter your password to confirm it.'}</p>
   {error&&<p className="auth-error" role="alert"><AlertCircle size={17}/>{error}</p>}
   <button className="primary submit" disabled={busy} type="submit">{busy&&<LoaderCircle size={18} className="auth-button-spinner" aria-hidden="true"/>}{busy?'Creating your account…':'Create borrower account'}</button>
  </form>
  <p className="auth-register-prompt">Already have an account? <a href="#/login/customer">Sign in</a></p>
 </AuthLayout>;
}
