import React,{useEffect,useRef,useState} from 'react';
import {Camera} from 'lucide-react';

const endpoint='/ProjectVault/api/index.php?action=profile-photo';

export function Avatar({name,photo,preview,className=''}){
 const src=preview||(photo&&endpoint+'&v='+encodeURIComponent(photo));
 const [failed,setFailed]=useState('');
 const initials=name.trim().split(/\s+/).map(part=>part[0]).slice(0,2).join('').toUpperCase();
 return <span className={'avatar '+className} aria-hidden="true">
  {src&&src!==failed?<img src={src} alt="" onError={()=>setFailed(src)}/>:initials}
 </span>
}

async function preparePhoto(file){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024)
  throw Error('Choose a JPG, PNG or WebP image up to 5 MB.');
 const image=await createImageBitmap(file).catch(()=>{throw Error('Cannot open this image. Try a different photo.')});
 try{
  const size=Math.min(image.width,image.height);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=Math.min(size,512);
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#edf3e8';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(image,(image.width-size)/2,(image.height-size)/2,size,size,0,0,canvas.width,canvas.height);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.9));
  if(!blob)throw Error('Unable to prepare this photo.');
  return blob;
 }finally{image.close()}
}

export default function ProfilePhoto({profile,refresh,disabled}){
 const input=useRef(null);
 const [draft,setDraft]=useState(null),[busy,setBusy]=useState(false);
 const [error,setError]=useState(''),[message,setMessage]=useState('');
 useEffect(()=>()=>{if(draft)URL.revokeObjectURL(draft.url)},[draft]);
 async function choose(event){
  const file=event.target.files[0];
  if(!file)return;
  event.target.value='';
  setError('');setMessage('');setBusy(true);
  try{
   const blob=await preparePhoto(file);
   setDraft({blob,url:URL.createObjectURL(blob)});
  }catch(e){setError(e.message)}
  finally{setBusy(false)}
 }
 async function save(remove=false){
  if(remove&&!window.confirm('Remove your profile photo and show initials instead?'))return;
  setBusy(true);setError('');setMessage('');
  try{
   const body=new FormData();
   if(remove)body.append('remove','1');
   else body.append('photo',draft.blob,'photo.jpg');
   const response=await fetch(endpoint,{method:'POST',body});
   const result=await response.json();
   if(!response.ok)throw Error(result.error||'Unable to save photo.');
   await refresh();
   setDraft(null);
   setMessage(remove?'Photo removed.':'Photo saved.');
  }catch(e){setError(e.message)}
  finally{setBusy(false)}
 }
 return <div className="profile-photo">
  <Avatar {...profile} preview={draft?.url} className="profile-preview"/>
  <div>
   <b>{draft?'Photo preview':'Profile picture'}</b>
   <p>JPG, PNG or WebP up to 5 MB. Photos are cropped to the center.</p>
   <input hidden type="file" aria-label="Profile picture" accept="image/jpeg,image/png,image/webp" ref={input} onChange={choose} disabled={disabled||busy}/>
   <div className="photo-actions">
    <button type="button" className="outline" disabled={disabled||busy} onClick={()=>input.current.click()}><Camera size={16}/>{profile.photo||draft?'Change photo':'Upload photo'}</button>
    {draft?<><button type="button" className="primary" disabled={busy} onClick={()=>save()}>Save photo</button>
     <button type="button" disabled={busy} onClick={()=>{setDraft(null);setError('')}}>Cancel</button></>:
     profile.photo&&<button type="button" disabled={disabled||busy} onClick={()=>save(true)}>Remove photo</button>}
   </div>
   {error&&<p role="alert">{error}</p>}
   <span role="status">{busy?'Processing photo...':message}</span>
  </div>
 </div>
}
