// A second check for desktop executors that pass argv directly to the OS.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const cache = path.join(process.env.CODEX_HOME, 'plugins/cache/mcp-sandbox/sandbox');
const [version] = fs.readdirSync(cache);
const root = path.join(cache, version);
const {mcpServers} = JSON.parse(fs.readFileSync(path.join(root, '.mcp.json'), 'utf8'));
assert.deepEqual(Object.keys(mcpServers), ['sandbox']);
const {command, args = [], cwd} = mcpServers.sandbox;
const messages = [
  {id:1, method:'initialize', params:{protocolVersion:'2025-11-25', capabilities:{}, clientInfo:{name:'raw-check',version:'1'}}},
  {method:'notifications/initialized'},
  {id:2, method:'tools/list'}
];
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'sandbox-raw-'));
try {
  const result = spawnSync(command, args, {
    cwd:path.resolve(root,cwd), shell:false, encoding:'utf8', timeout:15000,
    env:{...process.env, SANDBOX_HOME:home, CODEX_MCP_NODE_PATH:process.execPath,
      PATH:process.platform === 'win32' ? path.join(process.env.SystemRoot,'System32') : home},
    input:messages.map(m => JSON.stringify({jsonrpc:'2.0', ...m})).join('\n')+'\n'
  });
  if (result.error) throw result.error;
  assert.equal(result.status,0,result.stderr);
  const responses=result.stdout.trim().split(/\r?\n/).map(line => JSON.parse(line));
  assert.equal(responses.find(r => r.id === 1)?.result.serverInfo.version,version);
  assert(responses.find(r => r.id === 2)?.result.tools.some(t => t.name === 'sandbox_new'));
  console.log('PASS raw manifest launch, stdio initialize and catalog with Node off PATH');
} finally { fs.rmSync(home,{recursive:true,force:true}); }
