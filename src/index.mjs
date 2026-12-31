import { transformJSX } from './jsx.mjs';

const workerModule = 'virtual:motmot-worker';
const workerId = '\0' + workerModule;

/** Compile JSX before Vite or React Fast Refresh lowers it to function calls. */
export default function motmot() {
  return {
    name: 'vite-plugin-motmot',
    enforce: 'pre',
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
        !/\.[jt]sx$/i.test(file) ||
        /(?:^|[/\\])node_modules[/\\]/.test(file) ||
        /(?:^|&)(?:raw|url|worker|sharedworker)(?:=|&|$)/.test(query ?? '') ||
        !code.includes('@motmot')
      )
        return null;
      return transformJSX(code, file);
    },
  };
}
