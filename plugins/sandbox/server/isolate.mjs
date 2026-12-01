// The subprocess receives JSON on stdin. Nothing from the host is passed into
// the app's JS realm, including callbacks, module loaders or console methods.
import vm from 'node:vm';
let input = '';
for await (const chunk of process.stdin) input += chunk;
try {
  const { source, call } = JSON.parse(input);
  const realm = vm.createContext(Object.create(null), {
    codeGeneration: { strings: false, wasm: false }, microtaskMode: 'afterEvaluate'
  });
  const run = code => vm.runInContext(code, realm, { timeout: 250, filename: 'tools.js' });
  run('globalThis.console = undefined; globalThis.SharedArrayBuffer = undefined');
  run(source);
  const output = call ? run(`
    (() => {
      const { data, args, name } = JSON.parse(${JSON.stringify(JSON.stringify(call))});
      const touched = new Set();
      for (const rows of Object.values(data)) {
        rows.forEach((row, i) => {
          rows[i] = new Proxy(row, { get(target, key) {
            if (typeof key === 'string' && key !== 'id' && Object.hasOwn(target, key)) touched.add(target.id);
            return target[key];
          }});
        });
      }
      const result = tools.find(tool => tool.name === name).run(data, args);
      if (result === undefined || result?.then) throw Error('Return a JSON value synchronously.');
      const json = JSON.stringify(result);
      const seen = [...touched];
      return JSON.stringify({ result: JSON.parse(json), seen, data });
    })()
  `) : run(`JSON.stringify(tools.map(t => {
    if (typeof t.run !== 'function') throw Error('Each tool needs run(data, args).');
    return { name:t.name, description:t.description, inputs:t.inputs, kind:t.kind };
  }))`);
  if (typeof output !== 'string' || output.length > 1000000) throw Error('Return fewer rows.');
  process.stdout.write(output);
} catch (error) {
  // Never inspect a thrown app object in the host realm.
  process.exitCode = 1;
}
