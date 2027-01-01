import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import motmot from '../src/index.mjs';

const source = `import { mot as component } from 'motmot-three';
export const Dial = component('three', ({ group, signal }) => {
  const angle = signal(0);
  return () => { group.rotation.z = angle.value };
});`;
const mixed = '/* @motmot */\n' + source + '\nexport const badge = <span>Dial</span>;';

async function app(t) {
  const root = await mkdtemp(join(tmpdir(), 'motmot plugin-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const put = async (file, contents) => {
    const path = join(root, file);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, contents);
  };
  const plugin = motmot();
  plugin.configResolved({ root });
  return { root, put, transform: (id, code = source) => plugin.transform(code, id) };
}

// The plugin's own CI needs neither Three nor the rest of the workspace.
// Isolate each application's dependency graph, including the optional TS peer.
async function fixture(t, { backend = '0.1.0-dev.3', core = '2.0.0-dev.10', ts = '5.9.3', nested, scoped } = {}) {
  const project = await app(t);
  const { put } = project;
  const manifest = (name, version, extra) =>
    put('node_modules/' + name + '/package.json', JSON.stringify({ name, version, ...extra }));
  const name = scoped ? '@kinyo/ui' : 'motmot';
  await manifest(name, core);
  await put('node_modules/' + name + '/core.js', 'throw Error("runtime evaluated at build time");');
  await manifest('motmot-three', backend, {
    type: 'module',
    main: './index.js',
    peerDependencies: { motmot: '^2.0.0-dev.10', typescript: '>=5.9.3' },
  });
  await put('node_modules/motmot-three/index.js', 'export const mot = (kind, setup) => setup;');
  if (ts) await manifest('typescript', ts);
  if (nested) await put('node_modules/motmot-three/node_modules/motmot/core.js', '');
  await put(
    'node_modules/motmot-three/compiler/index.mjs',
    `
    export async function lower(file, code) {
      if (file.includes('?')) throw Error('Query passed to the compiler');
      if (code.includes('skipKernel')) return { contents: code, programs: [] };
      return { contents: code + '\\nconsole.log("compiled-program");', programs: ['Dial'] };
    }
  `
  );
  return project;
}

test('absent compiler and older or duplicated peers preserve the synchronous paths', async (t) => {
  const projects = [await app(t)];
  for (const options of [
    { core: '2.0.0-dev.9' },
    { backend: '0.1.0-dev.2' },
    { ts: null },
    { ts: '5.8.3' },
    { nested: true },
  ])
    projects.push(await fixture(t, options));
  for (const { transform } of projects) {
    assert.equal(transform('scene.ts'), null);
    const jsx = transform('app.tsx', mixed);
    assert.match(jsx.code, /<Motmot_Text>/);
    assert.deepEqual(jsx.map.sourcesContent, [mixed]);
  }
});

test('only candidate calls launch the compiler, after normal JSX conversion', async (t) => {
  const { transform } = await fixture(t);
  for (const file of [
    '\0scene.ts',
    'scene.d.ts',
    'scene.d.mts',
    'scene.ts?raw',
    'scene.js?url',
    'scene.mjs?worker',
    'scene.js?sharedworker',
    'node_modules/lib/scene.js',
    'thing.vue',
  ])
    assert.equal(transform(file), null, file);
  assert.equal(transform('scene.ts', "import { mot } from 'motmot'; import * as THREE from 'three';"), null);
  assert.equal(transform('scene.ts', "// mot('three', () => {})"), null);
  assert.equal(transform('scene.js', 'mot("scene", () => {});'), null);
  for (const file of ['scene.js', 'scene.ts?import', 'scene.mts', 'scene.mjs', 'scene.jsx', 'scene.tsx']) {
    const result = await transform(file);
    assert.match(result.code, /compiled-program/);
    assert.equal(result.map, null);
  }
  const result = await transform('app.tsx', mixed);
  assert.match(result.code, /<Motmot_Text>/);
  assert.match(result.code, /compiled-program/);
  const original = mixed + '\n// skipKernel';
  const skipped = await transform('app.tsx', original);
  assert.deepEqual(skipped.map.sourcesContent, [original]);
  assert.equal(await transform('app.ts', source + '\n// skipKernel'), null);
});

test('a Vite production build automatically uses the app-local compiler in a TS entry', async (t) => {
  const { root, put } = await fixture(t);
  await put('scene.ts', source + '\nconst active: boolean = true; if (active) console.log(Dial);');
  const result = await build({
    configFile: false,
    root,
    plugins: [motmot()],
    logLevel: 'error',
    build: { write: false, minify: false, rollupOptions: { input: join(root, 'scene.ts') } },
  });
  assert.ok(result.output.some((part) => part.type === 'chunk' && part.code.includes('compiled-program')));
});

const local = fileURLToPath(new URL('../../motmot-three/', import.meta.url));
const workspace = fileURLToPath(new URL('../../../', import.meta.url));
test(
  'linked workspace compiler accepts live aliases and preserves mixed JSX',
  {
    skip:
      !existsSync(join(local, 'compiler/index.mjs')) ||
      !existsSync(join(local, 'dist/index.mjs')) ||
      !existsSync(join(workspace, 'dist/esm/index.js')),
  },
  async (t) => {
    const { root, transform, put } = await app(t);
    await mkdir(join(root, 'node_modules'));
    await symlink(local, join(root, 'node_modules/motmot-three'), 'junction');
    await symlink(workspace, join(root, 'node_modules/motmot'), 'junction');
    await mkdir(join(root, 'node_modules/@kinyo'));
    await symlink(workspace, join(root, 'node_modules/@kinyo/ui'), 'junction');
    for (const [file, code] of [
      ['scene.js', source],
      ['scene.ts', source.replace('mot as component', 'component').replace('motmot-three', '@kinyo/ui')],
      ['scene.ts', source.replace("component('three'", "component<{}>('three'")],
      ['scene.tsx', mixed],
    ]) {
      const result = await transform(file, code);
      assert.match(result.code, /compiledTransform/);
      assert.match(result.code, /group\.rotation\.z/);
      if (file.endsWith('.tsx')) assert.match(result.code, /<Motmot_Text>/);
    }
    assert.equal(
      await transform('scene.ts', source.replace('group.rotation.z', 'group.userData.value')),
      null
    );

    await put('scene.ts', source + '\nconsole.log(Dial);');
    const result = await build({
      configFile: false,
      root,
      plugins: [motmot()],
      logLevel: 'error',
      build: { write: false, minify: false, rollupOptions: { input: join(root, 'scene.ts') } },
    });
    const bundle = result.output
      .filter((part) => part.type === 'chunk')
      .map((part) => part.code)
      .join('\n');
    assert.match(bundle, /__motKernel/);
    assert.doesNotMatch(bundle, /createCompilerHost|THREE_CJS_DEPRECATED/);
  }
);

test('Kinyo component uses the shared scoped runtime and declines a second core', async (t) => {
  const code = source.replace('mot as component', 'component').replace('motmot-three', '@kinyo/ui');
  const { transform, put } = await fixture(t, { scoped: true, core: '2.0.0-dev.13' });
  assert.match((await transform('scene.ts', code)).code, /compiled-program/);
  await put('node_modules/motmot/package.json', JSON.stringify({ name: 'motmot', version: '2.0.0-dev.13' }));
  await put('node_modules/motmot/core.js', '');
  assert.equal(transform('scene.ts', code), null);
});
