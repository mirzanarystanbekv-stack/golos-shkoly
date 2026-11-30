import {createServer} from 'node:http';
import {Readable} from 'node:stream';
import './build.mjs';
import {openDatabase} from './sqlite.mjs';

const {default:worker} = await import('../dist/server/index.js');
const env = {
  LOCAL:true,
  DB:openDatabase(process.env.DIALOG_DB || 'dialog.sqlite'),
  SESSION_SECRET:process.env.SESSION_SECRET,
  MODERATOR_PASSWORD:process.env.MODERATOR_PASSWORD
};
if (!env.SESSION_SECRET || !env.MODERATOR_PASSWORD) {
  console.error('Задай SESSION_SECRET и MODERATOR_PASSWORD в локальном .env.');
  process.exit(1);
}
const port = Number(process.env.PORT || 3000);
createServer(async (incoming,outgoing) => {
  try {
    const hasBody = !['GET','HEAD'].includes(incoming.method);
    const url = 'http://' + incoming.headers.host + incoming.url;
    const request = new Request(url,{headers:incoming.headers,method:incoming.method,
      ...(hasBody ? {body:Readable.toWeb(incoming),duplex:'half'} : {})});
    const response = await worker.fetch(request,env);
    outgoing.writeHead(response.status,Object.fromEntries(response.headers));
    if (response.body) Readable.fromWeb(response.body).pipe(outgoing);
    else outgoing.end();
  } catch(error) {
    console.error(error);
    outgoing.writeHead(500).end();
  }
}).listen(port,'0.0.0.0',() => console.log('Школьный диалог: http://localhost:' + port));
