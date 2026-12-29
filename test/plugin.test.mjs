import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse } from '@babel/parser';
import { fileURLToPath } from 'node:url';
import { build, createServer } from 'vite';
import react from '@vitejs/plugin-react';
import muser from '../src/index.mjs';

const transform = (code, file = 'src/App.tsx') => muser().transform(code, file);
const optIn = '/* @muser */\n';
const jsx = '<div><span>text</span><button>click</button></div>';
const parseTSX = (source) => parse(source, { sourceType: 'module', plugins: ['jsx', 'typescript'] });

test('only leading module pragmas in JSX/TSX opt in', () => {
  assert.equal(transform(jsx), null);
  assert.equal(transform('const s="/* @muser */";' + jsx), null);
  assert.equal(transform('/* @muser-format */' + jsx), null);
  assert.equal(transform('export const A=1; /* @muser */' + jsx), null);
  for (const id of [
    'file.js',
    'file.tsx?raw',
    'file.jsx?url',
    'src/node_modules/x/index.tsx',
    'X:\\node_modules\\x\\demo.jsx',
  ]) {
    assert.equal(transform(optIn + jsx, id), null);
  }
  assert.match(transform(optIn + jsx, 'A.jsx?t=23').code, /<Muser_View>/);
});

test('inside an aliased Canvas only its own native tags change', () => {
  const code =
    optIn +
    'import { Canvas as Surface } from "muser-react";\n' +
    'const A = () => <div className="site"><Surface><p>Hello</p><Thing/></Surface><button>DOM</button></div>';
  const result = transform(code);
  assert.match(
    result.code,
    /<div className="site"><Surface><Muser_Text>Hello<\/Muser_Text><Thing\/><\/Surface><button>DOM<\/button><\/div>/
  );
  assert.deepEqual(result.map.sourcesContent, [code]);
  parseTSX(result.code);
});

test('hygienic imports preserve directives, local shadowing, TS types and string content', () => {
  const code =
    optIn +
    '"use client";const Muser_Text:string = "<p>literal</p>";\n' +
    'export const A = (Muser_View:number) => <div><span>{Muser_View}</span><span>{Muser_Text}</span></div>';
  const output = transform(code).code;
  const ast = parseTSX(output);
  assert.equal(ast.program.directives[0].value.value, 'use client');
  assert.match(output, /<Muser_View_><Muser_Text_>/);
  assert.match(output, /\{\s*View as Muser_View_, Text as Muser_Text_\s*\}/);
  assert.ok(output.includes('"<p>literal</p>"'));
  assert.equal(transform(output), null);
});

test('controlled inputs adapt string changes to a minimal value event', () => {
  const source = optIn + 'const field=<input value={v} type="password" onChange={handle} maxLength={20} />';
  const output = transform(source).code;
  assert.match(output, /password .*onChange=\{Muser_change\(\(handle\)\)\}/);
  const fn = parseTSX(output).program.body.find((n) => n.type === 'FunctionDeclaration');
  const adapt = Function('return ' + output.slice(fn.start, fn.end))();
  assert.deepEqual(adapt((e) => [e.target.value, e.currentTarget.value])('中文'), ['中文', '中文']);
});

test('handles flex direction and removes redundant button type', () => {
  for (const display of [
    'display:"flex",gap:2',
    'display:"flex",flexDirection:"row"',
    'flexDirection:"row", display:"flex",',
  ]) {
    const output = transform(
      optIn + 'const a = <div style={{' + display + '}}><button type="button" /></div>'
    ).code;
    assert.match(output, /flexDirection:\s*"row"/);
    assert.doesNotMatch(output, /display:|type="button"/);
    parseTSX(output);
  }
});

test('unsupported DOM features produce located errors instead of silently changing semantics', () => {
  for (const host of [
    '<a href="/"/>',
    '<input type="file"/>',
    '<div ref={ref}/>',
    '<div className="box"/>',
    '<div style={{display:"grid"}}/>',
    '<span style={{fontSize:"12px"}}/>',
    '<p {...x}/>',
    '<input/>',
    '<button><span>text</span></button>',
  ]) {
    assert.throws(
      () => transform(optIn + host),
      (error) => error.loc.file === 'src/App.tsx' && error.loc.line === 2
    );
  }
});

const root = fileURLToPath(new URL('./fixture/', import.meta.url));
function config() {
  return {
    configFile: false,
    root,
    logLevel: 'error',
    plugins: [muser(), react()],
    resolve: {
      alias: [
        { find: /^muser-react\/worker(?=\?|$)/, replacement: root + 'worker.js' },
        { find: /^muser-react$/, replacement: root + 'runtime.js' },
      ],
    },
  };
}

test('Vite production build includes JSX bindings and a separately bundled worker', async () => {
  const result = await build({ ...config(), build: { write: false, minify: false } });
  const files = result.output;
  const chunks = files
    .filter((f) => f.type === 'chunk')
    .map((f) => f.code)
    .join('');
  for (const fragment of ['canvas-marker', 'view-marker', 'text-marker', 'button-marker', 'new Worker(']) {
    assert.ok(chunks.includes(fragment), fragment);
  }
  assert.ok(files.some((f) => f.type === 'asset' && String(f.source).includes('worker-ready')));
});

test('Vite dev transform retains JSX conversion after module invalidation', async (t) => {
  const server = await createServer({
    ...config(),
    server: { middlewareMode: true, hmr: false },
    optimizeDeps: { noDiscovery: true },
  });
  t.after(() => server.close());
  const first = await server.transformRequest('/main.tsx');
  assert.match(first.code, /Muser_View/);
  server.moduleGraph.invalidateAll();
  const second = await server.transformRequest('/main.tsx');
  assert.equal(
    (second.code.match(/Muser_View/g) ?? []).length,
    (first.code.match(/Muser_View/g) ?? []).length
  );
});
