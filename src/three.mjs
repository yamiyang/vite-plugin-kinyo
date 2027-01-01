import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { parse } from '@babel/parser';
import { traverseFast } from '@babel/types';
import satisfies from 'semver/functions/satisfies.js';

// Resolve as the application and then as the compiler. In a linked checkout
// these can be different package trees. Never execute browser code in Vite.
function coreFor(resolve) {
  let selected;
  for (const name of ['@kinyo/ui', 'motmot']) {
    try {
      const path = resolve.resolve(name + '/core');
      if (selected && selected.path !== path) return;
      selected = { path, version: resolve(name + '/package.json').version };
    } catch (error) {
      if (error.code !== 'MODULE_NOT_FOUND' && error.code !== 'ERR_PACKAGE_PATH_NOT_EXPORTED') throw error;
    }
  }
  return selected;
}

function compilerFor(file) {
  const app = createRequire(file);
  try {
    const compiler = app.resolve('motmot-three/compiler/index.mjs');
    const backend = app('motmot-three/package.json');
    const core = coreFor(app);
    const local = createRequire(compiler);
    if (
      !satisfies(backend.version, '^0.1.0-dev.3') ||
      !core ||
      !satisfies(core.version, '^2.0.0-dev.10') ||
      !satisfies(core.version, backend.peerDependencies?.motmot ?? '^2.0.0-dev.10') ||
      core.path !== coreFor(local)?.path
    )
      return;
    const ts = local('typescript/package.json');
    if (!satisfies(ts.version, backend.peerDependencies?.typescript ?? '>=5.9.3')) return;
    return pathToFileURL(compiler).href;
  } catch (error) {
    if (error.code === 'MODULE_NOT_FOUND' || error.code === 'ERR_PACKAGE_PATH_NOT_EXPORTED') return;
    throw error;
  }
}

// Keep the ordinary synchronous JSX path, including modules importing Three
// for other purposes. The compiler performs its own binding and safety checks.
function candidate(code, file) {
  if (!/['"]three['"]/.test(code)) return false;
  const plugins = [];
  if (/\.tsx?$/i.test(file) || /\.[cm]ts$/i.test(file)) plugins.push('typescript');
  if (/\.[jt]sx$/i.test(file)) plugins.push('jsx');
  let tree;
  try {
    tree = parse(code, { sourceType: 'module', plugins, attachComment: false });
  } catch {
    // Let Vite and the application's own plugins handle syntax extensions.
    return false;
  }
  let found = false;
  traverseFast(tree, (node) => {
    if (
      node.type === 'CallExpression' &&
      node.callee.type === 'Identifier' &&
      node.arguments[0]?.type === 'StringLiteral' &&
      node.arguments[0].value === 'three' &&
      node.arguments[1]?.type === 'ArrowFunctionExpression'
    )
      found = true;
  });
  return found;
}

export function transformThree(code, file, jsx) {
  if (!candidate(code, file)) return jsx;
  const compiler = compilerFor(file);
  if (!compiler) return jsx;
  return import(compiler).then(async ({ lower }) => {
    if (typeof lower !== 'function') return jsx;
    const result = await lower(file, jsx?.code ?? code);
    // lower() inserts declarations. Do not attach a now-stale JSX source map.
    if (result.programs.length) return { code: result.contents, map: null };
    return jsx;
  });
}
