import { resolve } from 'node:path';
import { transformThree } from './three.mjs';
import { transformJSX } from './jsx.mjs';

const workerModule = 'virtual:motmot-worker';
const workerId = '\0' + workerModule;

/** Compile JSX before Vite or React Fast Refresh lowers it to function calls. */
export default function motmot() {
  let root = process.cwd();
  return {
    name: 'vite-plugin-motmot',
    enforce: 'pre',
    configResolved(config) {
      root = config.root;
    },
    resolveId(id) {
      if (id === workerModule) return workerId;
    },
    load(id) {
      if (id === workerId) {
        return [
          "import MotmotWorker from 'motmot-react/worker?worker';",
          'export function createWorker() { return new MotmotWorker(); }',
        ].join('\n');
      }
    },
    transform(code, id) {
      const [file, query] = id.split('?', 2);
      if (
        file.startsWith('\0') ||
        !/\.(?:[cm]?[jt]s|[jt]sx)$/i.test(file) ||
        /\.d\.[cm]?ts$/i.test(file) ||
        /(?:^|[/\\])node_modules[/\\]/.test(file) ||
        /(?:^|&)(?:raw|url|worker|sharedworker)(?:=|&|$)/.test(query ?? '')
      )
        return null;
      const jsx = /\.[jt]sx$/i.test(file) && code.includes('@motmot') ? transformJSX(code, file) : null;
      return transformThree(code, resolve(root, file), jsx);
    },
  };
}
