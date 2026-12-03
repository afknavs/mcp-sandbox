import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const worker = fileURLToPath(new URL('isolate.mjs', import.meta.url));
export const fail = message => { throw new Error(message); };
export const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const key = /^[a-zA-Z][a-zA-Z0-9_]{0,47}$/;
const safeKey = s => key.test(s) && !(s in Object.prototype);
const validName = s => typeof s === 'string' && safeKey(s);
const types = ['string', 'number', 'integer', 'boolean'];
export function atomic(file, value) {
  const tmp = file + '.' + randomUUID() + '.tmp';
  try {
    fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
    fs.renameSync(tmp, file);
  } finally { fs.rmSync(tmp, { force: true }); }
}
export function readFile(dir, name) {
  const file = path.join(dir, name);
  if (!fs.existsSync(file)) fail('Missing ' + name + '. Open the app folder in its current location.');
  const stat = fs.lstatSync(file);
  if (!stat.isFile() || stat.size > 300000) fail('Use a regular ' + name + ' file under 300 KB.');
  return fs.readFileSync(file, 'utf8');
}
export function validateRows(data) {
  if (!object(data) || !Object.keys(data).length) fail('data.json needs a collections object containing row arrays.');
  const ids = new Set();
  for (const [group, rows] of Object.entries(data)) {
    if (!validName(group) || !Array.isArray(rows)) fail('Each collection needs a name and an array of rows.');
    for (const row of rows) {
      if (!object(row) || typeof row.id !== 'string' || !row.id || ids.has(row.id))
        fail('Give every row a unique, nonempty string id across the app.');
      ids.add(row.id);
      for (const [k,v] of Object.entries(row))
        if (!validName(k) || (v !== null && !['string','number','boolean'].includes(typeof v)))
          fail('Use named fields with text, numbers, true, false or null in ' + group + '.');
    }
  }
}
export function hiddenLists(hidden = {}) {
  if (!object(hidden)) fail('hidden must contain fields and tools lists.');
  const result = {};
  for (const k of ['fields','tools']) {
    const list = hidden[k] ?? [];
    if (!Array.isArray(list) || !list.every(validName)) fail('hidden.' + k + ' needs a list of names.');
    result[k] = [...new Set(list)];
  }
  return result;
}
export function isolate(source, call) {
  return new Promise((resolve, reject) => {
    const permissions=process.allowedNodeEnvironmentFlags.has('--permission') ? ['--permission','--allow-fs-read='+worker] : [];
    const proc = spawn(process.execPath, ['--max-old-space-size=32', '--no-addons', ...permissions, worker], {
      env: {}, cwd: path.dirname(worker), stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true
    });
    let output = '', bytes = 0;
    const timer = setTimeout(() => proc.kill('SIGKILL'), 8000);
    proc.stdout.setEncoding('utf8').on('data', chunk => {
      bytes += Buffer.byteLength(chunk);
      if (bytes <= 1500000) output += chunk;
      else proc.kill('SIGKILL');
    });
    proc.once('error', reject);
    proc.once('close', code => {
      clearTimeout(timer);
      try {
        if (code !== 0) fail(call ? 'The tool stopped. Check its function and try again.' :
          'Check tools.js syntax and declare const tools = [{ name, description, inputs, kind, run }].');
        resolve(JSON.parse(output));
      } catch (e) { reject(e); }
    });
    proc.stdin.on('error', () => {});
    proc.stdin.end(JSON.stringify({ source, call }));
  });
}
export async function loadApp(folder) {
  if (typeof folder !== 'string' || !path.isAbsolute(folder)) fail('Give the absolute path to the app folder.');
  let dir;
  try { dir = fs.realpathSync(folder); } catch { fail('That folder moved or was deleted. Open its current path.'); }
  const raw = readFile(dir, 'data.json');
  let doc;
  try { doc = JSON.parse(raw); } catch { fail('Fix the JSON in data.json.'); }
  validateRows(doc?.collections);
  const hidden = hiddenLists(doc.hidden);
  const html = readFile(dir, 'app.html');
  if (!/<[a-z][\w:-]*[\s>]/i.test(html)) fail('app.html needs HTML for the app screen.');
  const source = readFile(dir, 'tools.js');
  const tools = await isolate(source);
  if (!Array.isArray(tools) || tools.length < 3 || tools.length > 5) fail('Declare 3 to 5 tools in tools.js.');
  const names = new Set();
  for (const t of tools) {
    if (!validName(t.name) || names.has(t.name) || t.name.startsWith('sandbox_')) fail('Give each tool its own name without the sandbox_ prefix.');
    names.add(t.name);
    if (!['read','change'].includes(t.kind) || !t.description?.trim?.() || !object(t.inputs))
      fail(t.name + ' needs a description, kind (read or change), and inputs object.');
    for (const [k,v] of Object.entries(t.inputs))
      if (!validName(k) || !types.includes(v)) fail(t.name + ' inputs use string, number, integer or boolean.');
  }
  return { dir, raw, html, source, tools, doc, hidden, calls: [], instance: randomUUID() };
}
export function strip(value, fields) {
  if (Array.isArray(value)) return value.map(v => strip(v, fields));
  if (!object(value)) return value;
  return Object.fromEntries(Object.entries(value).filter(([k]) => !fields.includes(k)).map(([k,v]) => [k,strip(v,fields)]));
}
export function schema(t) {
  const properties = Object.fromEntries(Object.entries(t.inputs).map(([k,type]) => [k,{type}]));
  return { name:t.name, description:t.description, inputSchema:{
    type:'object', properties, required:Object.keys(properties), additionalProperties:false
  }, annotations:{readOnlyHint:t.kind === 'read', destructiveHint:t.kind === 'change', openWorldHint:false} };
}
export function available(app, live = false) {
  return (app?.tools || []).filter(t => !app.hidden.tools.includes(t.name) &&
    !(t.kind === 'change' && app.hidden.fields.includes('id')) &&
    !Object.keys(t.inputs).some(k => app.hidden.fields.includes(k)) && (!live || t.kind === 'read'));
}
export function save(app, doc) {
  const raw = readFile(app.dir, 'data.json');
  if (raw !== app.raw) fail('data.json changed on disk. Reopen the folder before trying again.');
  if (Buffer.byteLength(JSON.stringify(doc,null,2)) + 1 > 300000) fail('Keep data.json under 300 KB.');
  atomic(path.join(app.dir,'data.json'),doc);
  app.doc = doc;
  app.raw = JSON.stringify(doc,null,2) + '\n';
}
export async function act(app, name, args, who, live = false) {
  const student = who === 'you';
  const tool = (student ? app.tools : available(app,live)).find(t => t.name === name);
  if (!tool) fail('This app does not share that tool.');
  if (!object(args) || Object.keys(args).length !== Object.keys(tool.inputs).length ||
    !Object.entries(tool.inputs).every(([k,type]) => Object.hasOwn(args,k) &&
      (type === 'integer' ? Number.isSafeInteger(args[k]) : typeof args[k] === type))) fail('Check the inputs for ' + name + '.');
  if (readFile(app.dir,'data.json') !== app.raw) fail('The app changed on disk. Reopen its folder.');
  const fields = student ? [] : app.hidden.fields;
  const data = Object.fromEntries(Object.entries(app.doc.collections).map(([k,rows]) => [k,strip(rows,fields)]));
  const out = await isolate(app.source,{data,args,name});
  let seen = new Set(out.seen);
  if (tool.kind === 'read') {
    const ids=new Set(Object.values(data).flat().map(row=>row.id));
    const matches=new Set(), pending=[out.result];
    while (pending.length) {
      const v=pending.pop();
      if (typeof v==='string' && ids.has(v)) matches.add(v);
      if (object(v) || Array.isArray(v)) for (const child of Object.values(v)) pending.push(child);
    }
    if (matches.size) seen=matches;
    else if (ids.has(args.id)) seen=new Set([args.id]);
  }
  if (tool.kind === 'change') {
    if (fields.includes('id')) fail('Show id before asking Codex to change rows.');
    validateRows(out.data);
    for (const [group,rows] of Object.entries(out.data)) {
      const old = new Map((app.doc.collections[group] || []).map(row => [row.id,row]));
      for (const row of rows) {
        const prior = old.get(row.id);
        for (const k of fields) {
          delete row[k];
          if (prior && Object.hasOwn(prior,k)) row[k] = prior[k];
        }
      }
    }
    const before = new Map(Object.values(app.doc.collections).flat().map(r=>[r.id,JSON.stringify(r)]));
    seen = new Set(Object.values(out.data).flat().filter(r=>before.get(r.id)!==JSON.stringify(r)).map(r=>r.id));
    save(app,{...app.doc,collections:out.data});
  }
  const result=strip(out.result,fields);
  let forAI=result;
  if (student && !available(app).some(t=>t.name===name)) forAI='hidden';
  else if (student && app.hidden.fields.length) {
    // Reconstruct the view a read or change would have returned on the same
    // pre-call rows. This copy is discarded, including every mutation.
    // Redacting only final object keys would leak derived strings.
    try {
      const visible=Object.fromEntries(Object.entries(data).map(([k,rows])=>[k,strip(rows,app.hidden.fields)]));
      const preview=await isolate(app.source,{name,args,data:visible});
      forAI=strip(preview.result,app.hidden.fields);
    } catch {forAI='hidden';}
  }
  return { result, forAI, seen:[...seen].filter(Boolean) };
}
