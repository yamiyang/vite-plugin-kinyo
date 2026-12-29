import { transformJSX } from './jsx.mjs';

const workerModule = 'virtual:muser-worker';
const workerId = '\0' + workerModule;

/** Compile JSX before Vite or React Fast Refresh lowers it to function calls. */
export default function muser() {
  return {
    name: 'vite-plugin-muser',
    enforce: 'pre',
    resolveId(id) {
      if (id === workerModule) return workerId;
    },
    load(id) {
      if (id === workerId) {
        return [
          "import MuserWorker from 'muser-react/worker?worker';",
          'export function createWorker() { return new MuserWorker(); }',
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
        !code.includes('@muser')
      )
        return null;
      return transformJSX(code, file);
    },
  };
}
