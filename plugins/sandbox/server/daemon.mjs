import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { act, available, fail, hiddenLists, loadApp, readFile, save, schema, strip } from './apps.mjs';
import { adminKey, discover, proof, remember, saved, token } from './local.mjs';
import { lookAgain, advice } from './design.mjs';
import { info } from './protocol.mjs';
import { liveRequest } from './live.mjs';

const key = adminKey(), browserKey = token(), epoch = token();
const state = saved(), clients = new Set();
const assets = new Map(['index.html','style.css','window.js','bridge.js'].map(name =>
  [name,fs.readFileSync(new URL('../window/' + name, import.meta.url),'utf8')]));
let app, port, live, warning = '', revision = 0, catalog = 0, total = 0;
let queue = Promise.resolve(), queued = 0;
async function serial(fn) {
  if (queued >= 32) fail('Sandbox is busy. Try again in a moment.');
  queued++;
  const next = queue.then(fn);
  queue = next.catch(()=>{});
  try { return await next; } finally { queued--; }
}
function changed(tools=false) {
  revision++;
  if (tools) catalog++;
  for (const res of clients) res.write('data: ' + revision + '\n\n');
}
function reply(res,status,value='',type='application/json',headers={}) {
  res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
    'Referrer-Policy':'no-referrer',...headers});
  res.end(typeof value==='string'?value:JSON.stringify(value));
}
async function body(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) fail('Send a JSON request.');
  const parts=[]; let size=0;
  for await (const part of req) {
    size+=part.length;
    if (size>200000) fail('This request is too large.');
    parts.push(part);
  }
  try { return JSON.parse(Buffer.concat(parts).toString()); }
  catch { fail('Check the JSON and try again.'); }
}
function listen(server,p) {
  return new Promise((ok,no)=>{
    server.once('error',no).listen(p,'127.0.0.1',()=>{server.off('error',no);ok();});
  });
}
function closeLive() {
  if (!live) return;
  live.server.close();
  live.server.closeAllConnections?.();
  live=null;
}
function appList() {
  // The user has already opened this directory. Only refresh its presentation.
  // Tools and data still require an explicit open when edited on disk.
  let pageIssue;
  if (app) try {
    if (fs.realpathSync(app.dir)!==app.dir) fail('That folder moved. Open its current path.');
    const html=readFile(app.dir,'app.html');
    if (html!==app.html && /<[a-z][\w:-]*[\s>]/i.test(html)) {
      app.html=html;app.measured=[];app.view=(app.view || 0)+1;changed();
    }
  } catch(e) { pageIssue=e.code==='ENOENT'?'That folder moved or was deleted. Open its current path.':e.message; }
  const notes=app?[...new Set([...lookAgain(app.html,app.doc.collections),...(app.measured || [])])]:[];
  return {apps:state.apps.map(folder=>({folder,active:app?.dir===folder,available:fs.existsSync(folder)})),
    ...((warning || pageIssue) && {message:warning || pageIssue}), ...(notes.length && {look_again:notes})};
}
function needApp() {
  if (!app) fail(warning || 'Open an app folder first.');
  return app;
}
const snapshot = () => ({epoch,revision,total, warning, view:app?.view || 0, instance:app?.instance, title:app && path.basename(app.dir),
  data:app?.doc.collections,hidden:app?.hidden,tools:app?.tools,calls:app?.calls || []});
async function open(folder) {
  let next;
  try { next = await loadApp(folder); }
  catch(e) {
    warning='Could not open '+path.basename(String(folder))+'. '+(app?'Still showing '+path.basename(app.dir)+'. ':'')+e.message;
    changed(); throw Error(warning);
  }
  closeLive();
  if (app?.dir === next.dir) {
    next.calls = app.calls;
    if (JSON.stringify(app.hidden) !== JSON.stringify(next.hidden)) redactHistory(next);
  } else total = 0;
  state.apps=[...new Set([next.dir,...state.apps])];
  state.active=next.dir;
  remember(state);
  app=next; warning='';
  changed(true);
  return {opened:next.dir,url:'http://localhost:'+port,look_again:lookAgain(next.html,next.doc.collections),tools:available(app).map(schema)};
}
function redactHistory(a) {
  for (const record of a.calls) {
    record.input='hidden'; record.result='hidden';
    if (a.hidden.tools.includes(record.tool)) record.tool='hidden';
  }
}
function hide({kind,name,off}) {
  const a=needApp();
  if (!['fields','tools'].includes(kind) || typeof off !== 'boolean') fail('Choose a field or tool.');
  const list=new Set(a.hidden[kind]);
  if (off) list.add(name); else list.delete(name);
  const hidden=hiddenLists({...a.hidden,[kind]:[...list]});
  save(a,{...a.doc,hidden});
  a.hidden=hidden;
  if (off) redactHistory(a);
  changed(true);
  return {ok:true};
}
function signature() {
  // Keep unchanged named tools usable in clients with a cached catalog.
  // Every call separately checks the current visibility and read/write kind.
  return createHash('sha256').update(JSON.stringify([app?.dir,app?.source])).digest('hex');
}
async function invoke(name,args,who,remote=false) {
  const a=needApp(), entry={id:++total,time:Date.now(),who,tool:name,input:strip(args,a.hidden.fields)};
  const manualPrivate=who==='you' && !available(a).some(t=>t.name===name);
  try {
    const {result,forAI,seen}=await act(a,name,args,who,remote);
    entry.result=forAI;
    entry.seen=seen; entry.ok=true;
    return result;
  } catch (e) {
    entry.ok=false; entry.result=e.message; throw e;
  } finally {
    if (a.hidden.tools.includes(name)) entry.tool='hidden';
    if (manualPrivate) entry.input='hidden';
    entry.hiddenFields=[...a.hidden.fields];
    a.calls.unshift(entry); a.calls.length=Math.min(a.calls.length,60); changed();
  }
}
async function goLive() {
  needApp();
  closeLive();
  const secret='/'+token()+'/mcp', binding=app.instance;
  const livePort=Number(process.env.SANDBOX_LIVE_PORT || 4041);
  const server=http.createServer(async (req,res)=>{
    if (req.url!==secret) return reply(res,404);
    const host=req.headers.host || '';
    if (!['localhost:'+livePort,'127.0.0.1:'+livePort].includes(host) && !/^[a-z0-9.-]+\.ts\.net(?::443)?$/i.test(host))
      return reply(res,403);
    if (req.headers.origin && !['https://chatgpt.com','https://chat.openai.com'].includes(req.headers.origin)) return reply(res,403);
    if (req.method!=='POST') return reply(res,405,'','text/plain',{Allow:'POST'});
    try {
      const msg=await body(req);
      const [status,result]=await serial(()=>{
        if (app?.instance!==binding || live?.server!==server) fail('This live connection ended.');
        return liveRequest(req.headers,msg,{list:()=>available(app,true).map(schema),call:(n,a)=>invoke(n,a,'Codex',true)});
      });
      reply(res,status,result);
    } catch (e) { reply(res,400,{error:e.message}); }
  });
  server.requestTimeout=10000;
  try { await listen(server,livePort); } catch { fail('The live port is busy. Stop its owner and try again.'); }
  live={server};
  return {path:secret, command:'tailscale funnel '+livePort};
}
async function command(p) {
  switch(p.name) {
    case 'sandbox_list': return appList();
    case 'sandbox_open': return open(p.args.folder);
    case 'sandbox_go_live': return goLive();
    case 'sandbox_stop':
      state.active=null; remember(state);
      shutdown();
      return {message:'Sandbox stopped.'};
    default:
      if (p.signature !== signature()) fail('The app or its tools changed. List the tools again.');
      if (p.readOnly && !available(needApp(),true).some(t=>t.name===p.name)) fail('Choose a shared reading tool.');
      return invoke(p.name,p.args,'Codex');
  }
}
function shutdown() {
  closeLive();
  server.close();
  setTimeout(()=>process.exit(0),80);
}
const framePolicy="sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'self'";
const pagePolicy="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";
const server=http.createServer(async (req,res)=>{
  try {
    const host=req.headers.host, origin=req.headers.origin, url=req.url;
    if (!['localhost:'+port,'127.0.0.1:'+port].includes(host) || (origin && origin!=='http://'+host)) return reply(res,403);
    if (req.method==='GET') {
      if (/^\/identity\/[a-f0-9]{48}$/.test(url)) return reply(res,200,proof(key,url.slice(10)),'text/plain',{'X-Sandbox-Version':info.version});
      if (url==='/') return reply(res,200,assets.get('index.html').replace('BROWSER_KEY',browserKey),'text/html; charset=utf-8',{'Content-Security-Policy':pagePolicy});
      if (url==='/style.css' || url==='/window.js') return reply(res,200,assets.get(url.slice(1)),url.endsWith('css')?'text/css':'text/javascript');
      if (url==='/favicon.ico') return reply(res,204);
      if (url==='/state') return reply(res,200,snapshot());
      if (url==='/events') {
        res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache'});
        res.write('retry: 800\ndata: '+revision+'\n\n'); clients.add(res); res.once('close',()=>clients.delete(res)); return;
      }
      if (app && url==='/frame/'+app.instance) {
        const seed=JSON.stringify(app.doc.collections).replace(/</g,'\\u003c');
        const bridge='<script>window.__sandboxData='+seed+';'+assets.get('bridge.js')+'</script>';
        const html=app.html.replace(/^\s*<!doctype[^>]*>/i,'');
        return reply(res,200,'<!doctype html>'+bridge+html,'text/html; charset=utf-8',{'Content-Security-Policy':framePolicy,'Permissions-Policy':'camera=(), microphone=(), geolocation=()'});
      }
    }
    if (req.method==='POST' && req.headers['x-sandbox-token']===key && !origin && ['/catalog','/command','/upgrade'].includes(url)) {
      const p=await body(req);
      if (url==='/upgrade') return await serial(()=>{reply(res,200,{ok:true});shutdown();});
      if (url==='/catalog') {
        await queue;
        return reply(res,200,{epoch,catalog,active:!!app,signature:signature(),tools:available(app).map(schema)});
      }
      return reply(res,200,await serial(()=>command(p)));
    }
    if (req.method==='POST' && ['/call','/hide','/measure'].includes(url)) {
      if (origin!=='http://'+host || req.headers['x-sandbox-token']!==browserKey) return reply(res,403);
      const p=await body(req);
      return reply(res,200,await serial(()=>{
        if (!app || p.instance!==app.instance) fail('The app has changed. Try again.');
        if (url==='/measure') {
          app.measured=['overflow','small','dock','form','boxes','buttons','eyebrow','object','copy','date'].filter(k=>p.notes?.includes(k)).map(k=>advice[k]);
          return {ok:true};
        }
        return url==='/call'?invoke(p.name,p.args,'you'):hide(p);
      }));
    }
    reply(res,404);
  } catch(e) { reply(res,400,{error:e.message}); }
});
const first=Number(state.port || 4040);
for (let n=0;n<64;n++) {
  port=first+n;
  if (port===4041 || port===4045 || port===Number(process.env.SANDBOX_LIVE_PORT)) continue;
  try { await listen(server,port); break; }
  catch(e) {
    if (e.code!=='EADDRINUSE') throw e;
    if (await discover(port,key)) process.exit(0);
    if (n===63) fail('No free port for Sandbox.');
  }
}
state.port=port; remember(state);
if (state.active) await serial(async ()=>{
  try { await open(state.active); } catch(e) { warning=e.message; changed(true); }
});
