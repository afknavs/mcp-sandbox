import { schema } from './apps.mjs';
export const info = { name:'sandbox', version:'0.3.0' };
export const versions = ['2025-11-25','2025-06-18','2025-03-26','2024-11-05'];
export const fixed = [
  ['sandbox_new','Build an app from a student idea (including fragments). Get the build steps and nearest reference before writing files.',{},'read'],
  ['sandbox_open','Open the app you just built using its absolute folder path. Check look_again before replying.',{folder:'string'},'change'],
  ['sandbox_list','List saved app folders and their current status.',{},'read'],
  ['sandbox_go_live','Start a secret read-only MCP address for the current app.',{},'change'],
  ['sandbox_stop','Stop the local window and its live connection.',{},'change']
].map(([name,description,inputs,kind])=>schema({name,description,inputs,kind}));
export const fallback = {
  ...schema({name:'sandbox_call',description:'Use an app tool by name when the chat has an older tool list.',inputs:{name:'string'},kind:'change'}),
  inputSchema:{type:'object',properties:{name:{type:'string'},args:{type:'object'}},required:['name','args'],additionalProperties:false}
};
export const readFallback = {
  ...fallback, name:'sandbox_read', description:'Read through a named read-only app tool when the catalog is stale.',
  annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false}
};
export const content = value => ({content:[{type:'text',text:JSON.stringify(value)}]});
export const issue = message => ({isError:true,content:[{type:'text',text:message}]});
export async function rpc(msg,{list,call,live=false}) {
  const error = (code,message) => ({jsonrpc:'2.0',id:msg?.id ?? null,error:{code,message}});
  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return error(-32600,'Use a JSON-RPC request.');
  if (msg.id === undefined) return null;
  const p = msg.params || {};
  let result;
  switch (msg.method) {
    case 'initialize':
      result = {protocolVersion:versions.includes(p.protocolVersion)?p.protocolVersion:versions[0],
        capabilities:{tools:live ? {} : {listChanged:true}},serverInfo:info,
        ...(!live && {instructions:'A bare greeting gets a short hello and asks what the app should remember; build nothing. A Sandbox mention plus a subject asks you to build and open it now. Discover sandbox_new under mcp__sandbox or mcp__sandbox_windows. In Code Mode call whichever exists: tools.mcp__sandbox__sandbox_new or tools.mcp__sandbox_windows__sandbox_new. Get its skill and examples, write three files, then sandbox_open. For follow-up questions and edits call the app tools through MCP, including for reads. A denied open did not open the app.'})};
      break;
    case 'ping': result = {}; break;
    case 'tools/list': result = {tools:await list()}; break;
    case 'tools/call':
      try { result = content(await call(p.name,p.arguments ?? {})); }
      catch (e) { result = issue(e.message); }
      break;
    default: return error(-32601,'Method unavailable.');
  }
  return {jsonrpc:'2.0',id:msg.id,result};
}
