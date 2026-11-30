import {mkdir, readFile, writeFile, copyFile} from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root),'utf8');
const publicFiles = {
  '/':['index.html','text/html; charset=utf-8'],
  '/app.js':['app.js','text/javascript; charset=utf-8'],
  '/style.css':['style.css','text/css; charset=utf-8'],
  '/kasip-theme.js':['kasip-theme.js','text/javascript; charset=utf-8'],
  '/golos-shkoly.png':['golos-shkoly.png','image/png',true],
  '/reception.webp':['reception.webp','image/webp',true],
  '/editorial-serif.woff':['editorial-serif.woff','font/woff',true],
  '/kasip-onest-400.woff2':['kasip-onest-400.woff2','font/woff2',true],
  '/kasip-onest-700.woff2':['kasip-onest-700.woff2','font/woff2',true]
};
const assets = Object.fromEntries(await Promise.all(Object.entries(publicFiles)
  .map(async ([url,[file,type,binary]]) => {
    const bytes = await readFile(new URL('public/' + file, root));
    return [url,[bytes.toString(binary ? 'base64' : 'utf8'),type, Boolean(binary)]];
  })));
const fixtures = await read('server/fixtures.js');
const api = (await read('server/api.js')).replace(/^import .*fixtures\.js.*\n/, '');
const worker = await read('server/worker.js');
await mkdir(new URL('dist/server/',root),{recursive:true});
await mkdir(new URL('dist/.openai/',root),{recursive:true});
await writeFile(new URL('dist/server/index.js',root), 'const assets = ' + JSON.stringify(assets) + ';\n' + [fixtures,api,worker].join('\n'));
await copyFile(new URL('.openai/hosting.json',root), new URL('dist/.openai/hosting.json',root));
