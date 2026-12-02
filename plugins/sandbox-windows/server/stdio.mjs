import readline from 'node:readline';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import { connect, localURL, saved } from './local.mjs';
import { fallback, readFallback, fixed, info, rpc } from './protocol.mjs';

if (process.argv.includes('--version')) { console.log(info.version); process.exit(0); }
let peer, lastVersion, advertised, timer, ready=false, busy=false;
const send = message => process.stdout.write(JSON.stringify(message)+'\n');
async function post(route,p={},start=true) {
  if (!peer) peer=await connect(start);
  if (!peer) return null;
  try {
    const r=await fetch(localURL(peer.port)+route,{method:'POST',redirect:'error',
      headers:{'Content-Type':'application/json','X-Sandbox-Token':peer.key},
      body:JSON.stringify(p),signal:AbortSignal.timeout(10000)});
    const result=await r.json();
    if (!r.ok) throw new Error(result.error || 'Sandbox could not complete the request.');
    return result;
  } catch(e) {
    if (e instanceof TypeError || e instanceof SyntaxError || e.name==='TimeoutError') {
      peer=null;
      throw Error('The local window disconnected. Reopen the app and try again.');
    }
    throw e;
  }
}
async function catalog(start) {
  const value=(start || peer || saved().active) ? await post('/catalog',{},start) : null;
  return value || {epoch:'stopped',catalog:0,tools:[],signature:null};
}
function version(c) { return c.epoch+':'+c.catalog; }
async function list() {
  const c=await catalog(Boolean(saved().active));
  lastVersion=version(c);
  advertised=c.signature;
  return [...fixed,fallback,readFallback,...c.tools];
}
async function call(name,args) {
  if (name==='sandbox_new') {
    const skill=new URL('../skills/sandbox/',import.meta.url);
    return {instructions:fs.readFileSync(new URL('SKILL.md',skill),'utf8'),examples:fileURLToPath(new URL('examples/',skill))};
  }
  if (name==='sandbox_list' && !peer && !await connect(false)) {
    return {apps:saved().apps.map(folder=>({folder,available:fs.existsSync(folder),active:false}))};
  }
  if (name==='sandbox_stop' && !await connect(false)) { peer=null; return {message:'Sandbox stopped.'}; }
  if (name==='sandbox_open') peer=await connect();
  let sig=advertised;
  const readOnly=name===readFallback.name;
  if (readOnly || name===fallback.name) {
    const c=await catalog(false);
    if (!c.active) throw Error('No app is open. Open your app folder with Sandbox first.');
    if (readOnly && !c.tools.some(t=>t.name===args.name && t.annotations.readOnlyHint)) throw Error('Choose a shared reading tool.');
    if (!c.tools.some(t=>t.name===args.name)) throw Error('This app does not share that tool.');
    sig=c.signature; name=args.name; args=args.args;
  }
  const result=await post('/command',{name,args,signature:sig,readOnly},name==='sandbox_open');
  if (name==='sandbox_stop') peer=null;
  if (result===null) throw Error('Open an app folder first.');
  return result;
}
async function poll() {
  if (!ready || busy) return;
  busy=true;
  try {
    const c=await catalog(false), v=version(c);
    if (lastVersion!==undefined && lastVersion!==v) send({jsonrpc:'2.0',method:'notifications/tools/list_changed'});
    lastVersion=v;
  } catch {} finally { busy=false; }
}
const lines=readline.createInterface({input:process.stdin,crlfDelay:Infinity});
let next=Promise.resolve();
lines.on('line',line=>{
  next=next.then(async ()=>{
    let msg;
    try {
      msg=JSON.parse(line);
      if (msg.method==='notifications/initialized') {
        ready=true;
        timer ||= setInterval(poll,650); timer.unref();
      }
      const response=await rpc(msg,{list,call});
      if (response) send(response);
    } catch(e) { send({jsonrpc:'2.0',id:msg?.id ?? null,error:{code:msg?-32603:-32700,message:e.message}}); }
  });
});
lines.on('close',()=>{ready=false;clearInterval(timer);});
