// This preview has no MCP connection. Each tool runs on a disposable copy.
const demo = JSON.parse(document.getElementById('demo').textContent);
let collections = demo.data.collections;
const hidden = new Set(demo.data.hidden?.fields || []);
const hiddenTools = new Set(demo.data.hidden?.tools || []);
const el = id => document.getElementById(id);
const node = (tag, text) => Object.assign(document.createElement(tag), {textContent:text});
const toolsCode = demo.tools + `
onmessage = ({data: {name, args, rows}}) => {
  try {
    if (!name) return postMessage({catalog:tools.map(({run, ...spec}) => spec)});
    const result = tools.find(t => t.name === name).run(rows, args);
    postMessage({result:JSON.parse(JSON.stringify(result)), rows});
  } catch (e) { postMessage({error:String(e.message)}); }
};`;
const workerURL = URL.createObjectURL(new Blob([toolsCode], {type:'text/javascript'}));
function execute(message) {
  return new Promise((resolve,reject) => {
    const worker = new Worker(workerURL);
    const finish = (value, error) => {
      clearTimeout(timer); worker.terminate();
      if (error) reject(new Error(error)); else resolve(value);
    };
    const timer = setTimeout(() => finish(null, 'This tool took too long.'), 2000);
    worker.onmessage = ({data}) => finish(data, data.error);
    worker.onerror = () => finish(null, 'Check the tool in tools.js.');
    worker.postMessage(message);
  });
}
const view = el('view');
const tell = (type, fields) => view.contentWindow.postMessage({sandbox:1,type,...fields}, '*');
const fields = () => [...new Set(Object.values(collections).flat().flatMap(Object.keys))];
const visible = () => Object.fromEntries(Object.entries(collections).map(([name,rows]) =>
  [name,rows.map(row => Object.fromEntries(Object.entries(row).filter(([k]) => !hidden.has(k))))]));
const allowed = t => !hiddenTools.has(t.name) && !Object.keys(t.inputs).some(k => hidden.has(k))
  && !(t.kind === 'change' && hidden.has('id'));
let catalog = [], pending = Promise.resolve();

function invoke(tool, args, simulated) {
  // Serialize clicks so each change starts from the previous change's result.
  const run = async () => {
    if (simulated && !allowed(tool)) throw Error('This tool is hidden.');
    const out = await execute({name:tool.name, args, rows:simulated ? visible() : collections});
    if (tool.kind === 'change') {
      if (simulated) {
        for (const [group, rows] of Object.entries(out.rows)) {
          const previous = new Map((collections[group] || []).map(r => [r.id,r]));
          for (const row of rows) for (const field of hidden) {
            delete row[field];
            const old = previous.get(row.id);
            if (old && Object.hasOwn(old,field)) row[field] = old[field];
          }
        }
      }
      collections = out.rows;
      tell('data', {data:collections});
      render();
    }
    return out.result;
  };
  const call = pending.then(run);
  pending = call.catch(() => {});
  return call;
}
function render() {
  el('fields').replaceChildren(...fields().map(field => {
    const label = node('label',''), box = document.createElement('input');
    box.type = 'checkbox'; box.checked = !hidden.has(field);
    box.onchange = () => {
      if (box.checked) hidden.delete(field); else hidden.add(field);
      el('answer').textContent = ''; render();
    };
    label.append(box,field); return label;
  }));
  el('rows').textContent = JSON.stringify(visible(),null,2);
  el('actions').replaceChildren(...catalog.filter(allowed).map(tool => {
    const form = document.createElement('form'), inputs = {};
    form.append(node('strong',tool.name),node('div',tool.description));
    for (const [name,type] of Object.entries(tool.inputs)) {
      const label = node('label',name), input = document.createElement('input');
      input.type = type === 'boolean' ? 'checkbox' : type === 'string' ? 'text' : 'number';
      if (input.type === 'number') input.step = type === 'integer' ? '1' : 'any';
      input.required = input.type !== 'checkbox'; inputs[name] = input; label.append(input); form.append(label);
    }
    const button = node('button',tool.kind === 'change' ? 'Approve simulated change' : 'Try read');
    button.type = 'button'; form.append(button);
    button.onclick = async () => {
      if (!form.reportValidity()) return;
      const args = Object.fromEntries(Object.entries(inputs).map(([name,i]) =>
        [name,i.type === 'checkbox' ? i.checked : i.type === 'number' ? i.valueAsNumber : i.value]));
      try { el('answer').textContent = JSON.stringify(await invoke(tool,args,true),null,2); }
      catch (e) { el('answer').textContent = e.message; }
    };
    return form;
  }));
}
window.addEventListener('message', async ({source,data}) => {
  if (source !== view.contentWindow || data?.sandbox !== 1) return;
  if (data.type === 'ready') tell('data',{data:collections});
  if (data.type !== 'call') return;
  try {
    const tool = catalog.find(t => t.name === data.name);
    if (!tool) throw Error('Unknown tool.');
    tell('answer',{id:data.id,result:await invoke(tool,data.args,false)});
  } catch (e) { tell('answer',{id:data.id,error:e.message}); }
});
el('toggle').onclick = () => {
  el('panel').hidden = !el('panel').hidden;
  el('toggle').setAttribute('aria-expanded',String(!el('panel').hidden));
};
execute({}).then(({catalog: tools}) => {
  catalog = tools;
  render();
  const seed = JSON.stringify(collections).replaceAll('<','\\u003c');
  view.srcdoc = '<!doctype html><script>window.__sandboxData=' + seed + ';' + demo.bridge
    + '<' + '/script>' + demo.view.replace(/^\s*<!doctype[^>]*>/i,'');
}).catch(e => {el('panel').hidden=false; el('answer').textContent=e.message;});
