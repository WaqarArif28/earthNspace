import {
  cp,
  mkdir,
  rm,
  writeFile,
} from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const distRoot = join(projectRoot, 'dist');
const clientRoot = join(distRoot, 'client');
const serverRoot = join(distRoot, 'server');
const assets = [
  'index.html',
  'main.js',
  'audio.js',
  'audio-mapping.js',
  'defaults.js',
  'flight.js',
  'geography.js',
  'physics.js',
  'lesson.js',
  'session.js',
  'recorder.js',
];

const worker = `export default {
  async fetch(request, env) {
    const response = await env.ASSETS.fetch(request);
    if (response.status !== 404) return response;

    const url = new URL(request.url);
    if (url.pathname.includes('.')) return response;

    url.pathname = '/index.html';
    return env.ASSETS.fetch(new Request(url, request));
  },
};
`;

await rm(distRoot, { recursive: true, force: true });
await mkdir(clientRoot, { recursive: true });
await mkdir(serverRoot, { recursive: true });

for (const asset of assets) {
  await cp(join(projectRoot, asset), join(clientRoot, asset));
}

await writeFile(join(serverRoot, 'index.js'), worker, 'utf8');
