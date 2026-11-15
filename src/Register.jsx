import React,{useState} from 'react';
import AuthLayout,{PasswordField} from './AuthLayout';
import {ArrowRight,ArrowUpRight,ShieldCheck} from 'lucide-react';

export default function Register({onRegister}) {
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 async function submit(event) {
  event.preventDefault();setError('');
  const input=Object.fromEntries(new FormData(event.target));
  if(input.password!==input.password_confirmation){setError('Passwords do not match.');return;}
  setBusy(true);
  try {
   const response=await fetch('/ProjectVault/api/index.php?action=register-customer',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});
   const data=await response.json();
   if(!response.ok)throw Error(data.error||'Registration could not be completed.');
   onRegister(data);
  } catch(error){setError(error.message);} finally{setBusy(false);}
 }
 return <AuthLayout register><div className="auth-role"><ShieldCheck size={13}/>JOIN THE CUSTOMER WORKSPACE</div><h2>Make it yours<span>.</span></h2><p>Your next great project starts with a simple hello.</p>
   <form onSubmit={submit} aria-label="Customer registration">
    <label>Full name<input name="name" autoComplete="name" required maxLength={100} placeholder="Your full name"/></label>
    <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={190} placeholder="you@example.com"/></label>
    <PasswordField autoComplete="new-password" minLength={12} maxLength={72} aria-describedby="password-help" placeholder="Create a secure password"/>
    <p id="password-help" className="password-help">Use at least 12 characters to keep your account secure.</p>
    <PasswordField label="Confirm password" name="password_confirmation" autoComplete="new-password" minLength={12} maxLength={72} placeholder="Enter your password again"/>
    {error&&<p className="auth-error" role="alert">{error}</p>}
    <button className="primary submit" disabled={busy} type="submit">{busy?'Creating your account…':'Create customer account'}<ArrowRight size={17}/></button>
   </form>
   <p className="auth-register-prompt">Already have an account? <a href="#/login/customer">Sign in <ArrowUpRight size={13}/></a></p>
   <p className="auth-note">Your account gives you access to your own rentals.</p>
 </AuthLayout>;
}
