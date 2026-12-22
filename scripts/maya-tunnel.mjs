import ngrok from '@ngrok/ngrok';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {existsSync,readFileSync} from 'node:fs';
import {parseEnv} from 'node:util';


const handler=fileURLToPath(new URL('../api/maya-webhook.php',import.meta.url));
const local=process.argv.includes('--local');
const file=new URL('../.env',import.meta.url);
const publicKey=process.env.MAYA_PUBLIC_KEY||process.env.MAYA_SANDBOX_PUBLIC_KEY||
 (existsSync(file)&&parseEnv(readFileSync(file,'utf8')).MAYA_PUBLIC_KEY);
if(!local&&(!process.env.NGROK_AUTHTOKEN||!publicKey||publicKey.startsWith('pk-Z0OSzLvIcOI2UIvD'))){
 console.error('Set NGROK_AUTHTOKEN and a dedicated MAYA_PUBLIC_KEY before starting the tunnel.');
 process.exit(1);
}

// The listener forwards only the webhook body to PHP. XAMPP stays private.
const server=createServer(async(req,res)=>{
 const finish=code=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify({received:code===200}))};
 if(req.url!=='/maya-webhook')return finish(404);
 if(req.method!=='POST')return finish(405);
 const chunks=[];
 let size=0;
 try{
  for await(const chunk of req){
   size+=chunk.length;
   if(size>65536)return finish(413);
   chunks.push(chunk);
  }
 }catch{return finish(400)}
 const child=spawn('php',[handler],{windowsHide:true,timeout:4250,stdio:['pipe','ignore','inherit'],env:{...process.env,NGROK_AUTHTOKEN:''}});
 child.on('error',()=>console.error('Unable to launch PHP.'));
 child.stdin.on('error',()=>{});
 child.stdin.end(Buffer.concat(chunks));
 child.once('close',code=>finish(code===0?200:code===2?400:503));
});
server.listen(0,'127.0.0.1',async()=>{
 const addr='127.0.0.1:'+server.address().port;
 if(local){console.log('http://'+addr+'/maya-webhook');return}
 try{
  const tunnel=await ngrok.forward({addr,authtoken_from_env:true,schemes:['https'],
   ip_restriction_allow_cidrs:['13.229.160.234/32','3.1.199.75/32']});
  console.log('Register this URL in Maya Manager for PAYMENT_SUCCESS, PAYMENT_FAILED, PAYMENT_CANCELLED and PAYMENT_EXPIRED.');
  console.log(tunnel.url()+'/maya-webhook');
 }catch{
  console.error('Unable to start the restricted ngrok tunnel. Check your token and IP restriction support.');
  process.exit(1);
 }
});
