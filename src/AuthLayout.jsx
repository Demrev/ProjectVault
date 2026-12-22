import ThemeToggle from './ThemeToggle';
import React,{useState} from 'react';
import {Eye,EyeOff,ShieldCheck,LockKeyhole,ChevronDown} from 'lucide-react';
import pvLogo from './images/PV_logo.png';

export function PasswordField({label='Password',name='password',autoComplete='current-password',...props}){
 const [visible,setVisible]=useState(false),[capsLock,setCapsLock]=useState(false);
 return <label>{label}<div className="auth-password"><input {...props} required name={name} type={visible?'text':'password'} autoComplete={autoComplete} onKeyUp={event=>setCapsLock(event.getModifierState('CapsLock'))} onKeyDown={event=>setCapsLock(event.getModifierState('CapsLock'))} onBlur={()=>setCapsLock(false)}/><button type="button" aria-label={visible?'Hide '+label.toLowerCase():'Show '+label.toLowerCase()} aria-pressed={visible} onClick={()=>setVisible(!visible)}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button></div>{capsLock&&<span className="auth-caps-lock" role="status">Caps Lock is on.</span>}</label>;
}

const protections=[
 {title:'Encryption',description:'Saved borrower names are encrypted and checked for tampering.'},
 {title:'Authentication',description:'Your password verifies your identity. Only its hash is stored.'},
 {title:'Authorization',description:'Your role controls access. Borrowers see their own loan records.'},
];

function SecurityDetails(){
 return <details className="auth-security-details"><summary><ShieldCheck size={16}/><span>How your account is protected</span><ChevronDown size={15}/></summary><div>{protections.map(({title,description})=><p key={title}><b>{title}.</b> {description}</p>)}<p><b>Authenticated encryption (AE).</b> AES-256-GCM combines data encryption with an integrity check. It protects saved borrower names; account sign-in and permissions are separate controls.</p></div></details>;
}

export default function AuthLayout({role='customer',register=false,children}){
 const admin=role==='admin';
 return <div className={'auth-page'+(register?' auth-registration':'')}>
  <div className="auth-background" aria-hidden="true"><div className="auth-background-wash"/><div className="auth-vault-orbit auth-vault-orbit-left"><span/><span/><span/></div><div className="auth-vault-orbit auth-vault-orbit-right"><span/><span/><span/></div></div>
  <div className="auth-form-wrap">
   <div className="auth-topbar"><a className="auth-brand" href="#/login/customer"><img src={pvLogo} alt="" width={44} height={44}/>Project<b>Vault</b></a><span className="auth-topbar-label">{register?'Create account':admin?'Admin access':'Student / Faculty'}</span><ThemeToggle/></div>
   <div className="auth-form">{children}<SecurityDetails/></div>
   <div className="auth-page-footer"><span>© {new Date().getFullYear()} ProjectVault</span><span><LockKeyhole size={13}/>Built with privacy in mind</span></div>
  </div>
 </div>;
}
