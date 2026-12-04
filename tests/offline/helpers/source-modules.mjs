import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import vm from 'node:vm';

/** Load application TypeScript without a server; callers replace infrastructure explicitly. */
export async function loadSourceEntry({ root, source, stubs, globals = {} }) {
  const context = vm.createContext(globals);
  const modules = new Map();
  function load(key) {
    if (modules.has(key)) return modules.get(key);
    const exports = stubs.get(key);
    const module = exports
      ? new vm.SyntheticModule(Object.keys(exports), function () {
        for (const [name, value] of Object.entries(exports)) this.setExport(name, value);
      }, { context, identifier: key })
      : new vm.SourceTextModule(stripTypeScriptTypes(readFileSync(key, 'utf8'), { mode: 'transform' }),
        { context, identifier: key });
    modules.set(key, module);
    return module;
  }
  const entry = new vm.SourceTextModule(source, { context, identifier: path.join(root, 'offline-entry.ts') });
  await entry.link((specifier, referring) => load(specifier.startsWith('@/')
    ? path.join(root, 'src', `${specifier.slice(2)}.ts`)
    : specifier.startsWith('.') ? path.resolve(path.dirname(referring.identifier), `${specifier}.ts`) : specifier));
  await entry.evaluate();
  return entry.namespace;
}
