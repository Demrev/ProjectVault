import React,{useState} from 'react';
import {Mail,ShieldCheck,UserRound,AlertCircle,LoaderCircle} from 'lucide-react';
import AuthLayout,{PasswordField} from './AuthLayout';

export default function SignIn({role,onLogin}){
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 const admin=role==='admin';
 async function login(event){
  event.preventDefault();if(busy)return;setBusy(true);setError('');
  const input=Object.fromEntries(new FormData(event.currentTarget));input.email=input.email.trim();
  try{const response=await fetch('/ProjectVault/api/index.php?action=login-'+role,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});const data=await response.json();if(!response.ok)throw Error(data.error||'Unable to sign in. Please try again.');onLogin(data);}catch(error){setError(error.message);}finally{setBusy(false);}
 }
 return <AuthLayout role={role}>
  <h2>Welcome back<span>.</span></h2>
  <p>{admin?'Sign in to manage equipment, requests, and borrowers.':'Sign in to view your loans and request equipment.'}</p>
  <nav className="auth-portal-tabs" aria-label="Sign-in portal"><a href="#/login/customer" aria-current={!admin?'page':undefined}><UserRound size={16}/>Student / Faculty</a><a href="#/login/admin" aria-current={admin?'page':undefined}><ShieldCheck size={16}/>Administrator</a></nav>
  <form onSubmit={login} aria-label={admin?'Administrator sign in':'Borrower sign in'} aria-busy={busy}>
   <label>Email address<div className="auth-email"><Mail size={18}/><input autoComplete="username" required type="email" name="email" maxLength={190} placeholder={admin?'admin@projectvault.com':'you@example.com'}/></div></label>
   <PasswordField placeholder="Enter your password"/>
   {admin&&<p className="auth-access-note"><ShieldCheck size={15}/>Administrator accounts are provided by your workspace team.</p>}
   {error&&<p role="alert" className="auth-error"><AlertCircle size={17}/>{error}</p>}
   <button disabled={busy} className="primary submit" type="submit">{busy&&<LoaderCircle size={18} className="auth-button-spinner" aria-hidden="true"/>}{busy?'Signing in…':admin?'Sign in to workspace':'Sign in'}</button>
  </form>
  {!admin&&<p className="auth-register-prompt">New to ProjectVault? <a href="#/register/customer">Create an account</a></p>}
 </AuthLayout>;
}
