import assert from 'node:assert/strict';
import {test} from 'node:test';
import {api} from '../server/api.js';
import {openDatabase} from './sqlite.mjs';

test('case B: device limit, cross-device status, moderation and concurrent edits', async () => {
  const DB = openDatabase();
  const env = {DB, SESSION_SECRET:crypto.randomUUID(), MODERATOR_PASSWORD:crypto.randomUUID()};
  const request = (route,data,session) => api(new Request('https://test.invalid/api' + route,{
    method:data ? 'POST' : 'GET',
    headers:{'content-type':'application/json',...(session ? {cookie:session} : {})},
    ...(data ? {body:JSON.stringify(data)} : {})
  }),env);
  const cookie = response => response.headers.get('set-cookie').split(';')[0];
  const device = cookie(await request('/device'));
  assert.equal((await request('/moderator')).status,401);
  assert.equal((await request('/reports',{category:'idea',message:'Тест'})).status,428);
  assert.equal((await request('/reports',{category:'idea',message:'а'.repeat(1001)},device)).status,400);
  const created = await Promise.all(Array.from({length:4}, () =>
    request('/reports',{category:'idea',message:'Вымышленное обращение',room:'215'},device)));
  assert.deepEqual(created.map(response => response.status).sort(),[201,201,201,429]);
  const {code} = await created.find(response => response.ok).json();
  const secondDevice = cookie(await request('/device'));
  const lookup = await request('/status',{code},secondDevice);
  const {report} = await lookup.json();
  assert.equal(report.status,'new');
  assert.equal(report.message,undefined);
  assert.equal(report.room,undefined);
  const sample = (await (await request('/status',{code:'DEAD-BEEF-CAFE-0001'})).json()).report;
  assert.equal(sample.status,'active');
  assert.ok(sample.reply);
  assert.equal((await request('/login',{password:'wrong'})).status,401);
  const admin = cookie(await request('/login',{password:env.MODERATOR_PASSWORD}));
  const list = (await (await request('/moderator',null,admin)).json()).reports;
  assert.equal(list.length,13);
  assert.equal(list.filter(report => report.code.startsWith('DEAD-BEEF-CAFE-')).length,10);
  assert.equal((await request('/moderator',{code,status:'resolved',revision:0},admin)).status,409);
  const races = await Promise.all([1,2].map(i =>
    request('/moderator',{code,status:'active',reply:'Ответ ' + i,revision:0},admin)));
  assert.deepEqual(races.map(response => response.status).sort(),[200,409]);
  assert.equal((await request('/moderator',{code,status:'rejected',revision:1},admin)).status,400);
  assert.equal((await request('/moderator',{code,status:'rejected',reason:'Тестовая причина',reply:'Проверено',revision:1},admin)).status,200);
  const rejected = (await (await request('/moderator?status=rejected',null,admin)).json()).reports;
  assert.ok(rejected.every(report => report.status === 'rejected'));
  const filtered = await (await request('/moderator?status=rejected&category=idea',null,admin)).json();
  assert.deepEqual(filtered.reports.map(report => report.code), [code]);
  assert.equal(filtered.counts.rejected, 1);
  assert.equal(Object.values(filtered.counts).reduce((sum, count) => sum + count, 0), 5);
  assert.equal((await request('/moderator?category=invalid',null,admin)).status,400);
  const final = (await (await request('/status',{code},secondDevice)).json()).report;
  assert.equal(final.reason,'Тестовая причина');
  assert.equal(final.reply,'Проверено');
  assert.equal((await request('/moderator',{code,status:'new',revision:2},admin)).status,409);
  DB.close();
});
