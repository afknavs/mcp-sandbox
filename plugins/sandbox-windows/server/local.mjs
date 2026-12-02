import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes, createHmac } from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { atomic } from './apps.mjs';
import { info } from './protocol.mjs';

export const home = process.env.SANDBOX_HOME || path.join(process.env.LOCALAPPDATA ||
  process.env.XDG_CACHE_HOME || path.join(os.homedir(),'.cache'), 'mcp-sandbox');
export const registry = path.join(home,'apps.json');
export function saved() {
  try { return JSON.parse(fs.readFileSync(registry,'utf8')); }
  catch (e) { if (e.code !== 'ENOENT') throw Error('The Sandbox app list could not be read.'); }
  return { apps:[], port:4040, active:null };
}
export const remember = state => atomic(registry,state);
export const token = () => randomBytes(24).toString('hex');
const keyFile = path.join(home,'instance-key');
export function adminKey() {
  fs.mkdirSync(home,{recursive:true,mode:0o700});
  try { return fs.readFileSync(keyFile,'utf8'); }
  catch (e) { if (e.code !== 'ENOENT') throw e; }
  // Publish a fully written key in one filesystem operation even on double start.
  const key = token(), tmp = keyFile + '.' + token();
  fs.writeFileSync(tmp,key,{mode:0o600});
  try { fs.linkSync(tmp,keyFile); }
  catch (e) { if (e.code !== 'EEXIST') throw e; }
  finally { fs.unlinkSync(tmp); }
  return fs.readFileSync(keyFile,'utf8');
}
export const proof = (key,nonce) => createHmac('sha256',key).update(nonce).digest('hex');
export const localURL = port => 'http://127.0.0.1:' + port;
export async function discover(port,key) {
  const nonce = token();
  try {
    const r = await fetch(localURL(port) + '/identity/' + nonce,{signal:AbortSignal.timeout(600),redirect:'error'});
    if (r.ok && (await r.text()) === proof(key,nonce)) return {port,version:r.headers.get('x-sandbox-version') || '0.0.0'};
  } catch {}
  return null;
}
export async function connect(start = true) {
  if (!start && !fs.existsSync(registry)) return null;
  const key = adminKey(), port = saved().port;
  const owner=await discover(port,key);
  if (owner) {
    if (!start || owner.version.localeCompare(info.version,'en',{numeric:true})>=0) return {key,port};
    const r=await fetch(localURL(port)+'/upgrade',{method:'POST',redirect:'error',
      headers:{'Content-Type':'application/json','X-Sandbox-Token':key},body:'{}',signal:AbortSignal.timeout(3000)});
    if (!r.ok) throw Error('Say “@Sandbox stop”, then reopen your app to finish the plugin update.');
  }
  if (!start) return null;
  const proc = spawn(process.execPath,[fileURLToPath(new URL('daemon.mjs',import.meta.url))],{
    detached:true,stdio:'ignore',windowsHide:true
  });
  proc.on('error',()=>{});
  proc.unref();
  for (let attempt=0;attempt<60;attempt++) {
    await new Promise(r=>setTimeout(r,80));
    const current = saved().port;
    if (await discover(current,key)) return {key,port:current};
  }
  throw Error('Sandbox could not start its local window. Check the app folder and try again.');
}
