import {info,rpc,versions} from './protocol.mjs';

// Stateless Streamable HTTP. Older clients negotiate with initialize; newer
// clients put discovery and version metadata on each POST.
const current='2026-07-28', ns='io.modelcontextprotocol/';
export async function liveRequest(headers,msg,handlers) {
  const version=headers['mcp-protocol-version'], method=msg?.method, meta=msg?.params?._meta || {};
  const error=(status,code,message)=>[status,{jsonrpc:'2.0',id:msg?.id ?? null,error:{code,message}}];
  if (version && ![current,...versions].includes(version))
    return error(400,-32022,'Unsupported MCP protocol version.');
  const modern=version===current || method==='server/discover' || meta[ns+'protocolVersion']===current;
  if (!modern) {
    const result=await rpc(msg,{...handlers,live:true});
    return [result ? 200 : 202,result || ''];
  }
  let name=headers['mcp-name'];
  if (name?.startsWith('=?base64?') && name.endsWith('?=')) name=Buffer.from(name.slice(9,-2),'base64').toString();
  if (version!==current || headers['mcp-method']!==method || (method==='tools/call' && name!==msg.params?.name))
    return error(400,-32020,'Match the protocol, method and tool name headers.');
  if (meta[ns+'protocolVersion']!==current || typeof meta[ns+'clientCapabilities']!=='object' || !meta[ns+'clientCapabilities'])
    return error(400,-32602,'Include protocolVersion and clientCapabilities in request metadata.');
  const res=method==='server/discover' ? {jsonrpc:'2.0',id:msg.id,result:{
    protocolVersion:current,capabilities:{tools:{}},serverInfo:info,supportedVersions:[current,...versions]
  }} : await rpc(msg,{...handlers,live:true});
  if (!res) return [202,''];
  if (res.error) return [res.error.code===-32601?404:400,res];
  res.result={...res.result,resultType:'complete',_meta:{[ns+'serverInfo']:info}};
  if (method!=='tools/call') Object.assign(res.result,{ttlMs:0,cacheScope:'private'});
  return [200,res];
}
