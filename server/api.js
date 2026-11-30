import { seedDemoReports } from './fixtures.js';

const HOUR = 60 * 60 * 1000;
const categories = new Set(['tech', 'room', 'food', 'idea', 'other']);
const transitions = {new: ['active'], active: ['resolved', 'rejected'], resolved: [], rejected: []};
const encoder = new TextEncoder();
const fixtureLoads = new WeakMap();

const json = (value, status = 200, extra = {}) => Response.json(value, {
  status, headers: {'Cache-Control': 'no-store', 'X-Content-Type-Options':'nosniff', ...extra}
});
const fail = (message, status = 400, extra) => json({error: message}, status, extra);
const clean = (value) => typeof value === 'string' ? value.trim() : '';
const hex = (bytes) => Array.from(bytes, x => x.toString(16).padStart(2, '0')).join('');
const random = (count) => hex(crypto.getRandomValues(new Uint8Array(count)));

async function body(request) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let size = 0;
  let source = '';
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 16000) {
        await reader.cancel();
        return null;
      }
      source += decoder.decode(value, {stream: true});
    }
    const result = JSON.parse(source + decoder.decode());
    return result && typeof result === 'object' && !Array.isArray(result) ? result : null;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

async function signature(secret, value) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), {name:'HMAC', hash:'SHA-256'}, false, ['sign']);
  return hex(new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(value))));
}

function equal(a, b) {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index++) difference |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return difference === 0;
}

function cookieHeader(request, key, value, lifetime, env) {
  return {'Set-Cookie': `${key}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${lifetime}${env.LOCAL ? '' : '; Secure'}`};
}

async function signedCookie(env, purpose, value) {
  return value + '.' + await signature(env.SESSION_SECRET, purpose + ':' + value);
}

async function cookieValue(request, env, purpose) {
  const entry = request.headers.get('cookie')?.split(';').map(x => x.trim()).find(x => x.startsWith(purpose + '='));
  const [value, tag, extra] = entry?.slice(purpose.length + 1).split('.') ?? [];
  if (!value || !tag || extra !== undefined) return null;
  const expected = await signature(env.SESSION_SECRET, purpose + ':' + value);
  return equal(tag, expected) ? value : null;
}

async function signedIn(request, env) {
  const value = await cookieValue(request, env, 'dialog_admin');
  return value !== null && Number(value.split('-')[0]) > Date.now();
}

async function session(request, env) {
  const current = await cookieValue(request, env, 'dialog_device');
  if (current) return json({ready:true});
  const key = 'dialog_device';
  const value = await signedCookie(env, key, random(16));
  return json({ready:true}, 200, cookieHeader(request, key, value, 30 * 24 * 3600, env));
}

async function createReport(request, env, data) {
  const category = clean(data.category);
  const message = clean(data.message);
  const room = clean(data.room);
  if (!categories.has(category)) return fail('Выбери категорию обращения.');
  if (!message || message.length > 1000) return fail('Напиши сообщение длиной от 1 до 1000 символов.');
  if (room.length > 30) return fail('Укажи кабинет длиной до 30 символов.');
  const device = await cookieValue(request, env, 'dialog_device');
  if (!device) return fail('Обнови страницу и разреши сайту использовать cookie.', 428);
  const time = Date.now();
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = random(8).toUpperCase().match(/.{4}/g).join('-');
    // The count and insert run as a single SQLite write.
    const result = await env.DB.prepare(`INSERT INTO reports
      (code, category, message, room, device, created, updated)
      SELECT ?, ?, ?, ?, ?, ?, ?
      WHERE (SELECT count(*) FROM reports WHERE device = ? AND created > ?) < 3
      ON CONFLICT(code) DO NOTHING`)
      .bind(code, category, message, room, device, time, time, device, time - HOUR).run();
    if (result.meta.changes) return json({code, status:'new'}, 201);
    const recent = await env.DB.prepare('SELECT count(*) AS total, min(created) AS oldest FROM reports WHERE device = ? AND created > ?')
      .bind(device, time - HOUR).first();
    if (recent.total >= 3) {
      const minutes = Math.max(1, Math.ceil((recent.oldest + HOUR - time) / 60_000));
      return fail(`Лимит исчерпан. Следующее обращение можно отправить через ${minutes} мин.`, 429,
        {'Retry-After': String(Math.max(1, Math.ceil((recent.oldest + HOUR - time) / 1000)))});
    }
  }
  return fail('Попробуй отправить обращение ещё раз.', 503);
}

async function useRateLimit(request, env, label, limit, interval) {
  const address = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  const now = Date.now();
  const bucket = await signature(env.SESSION_SECRET, label + ':' + address);
  await env.DB.prepare('DELETE FROM rate_limits WHERE expires <= ?').bind(now).run();
  const result = await env.DB.prepare(`INSERT INTO rate_limits (bucket,hits,expires) VALUES (?,1,?)
    ON CONFLICT(bucket) DO UPDATE SET hits = hits + 1 WHERE hits < ?`)
    .bind(bucket, now + interval, limit).run();
  return Boolean(result.meta.changes);
}

function readyFixtures(db) {
  if (!fixtureLoads.has(db)) {
    fixtureLoads.set(db, seedDemoReports(db).catch(error => {
      fixtureLoads.delete(db);
      throw error;
    }));
  }
  return fixtureLoads.get(db);
}

async function lookupReport(request, env, data) {
  const raw = clean(data.code).toUpperCase().replace(/[\s-]/g, '');
  if (!/^[0-9A-F]{16}$/.test(raw)) return fail('Проверь код. В нём 16 символов: цифры и буквы A–F.');
  if (!await useRateLimit(request, env, 'lookup', 120, 60_000)) {
    return fail('Слишком много проверок. Попробуй через минуту.', 429);
  }
  const code = raw.match(/.{4}/g).join('-');
  if (code.startsWith('DEAD-BEEF-CAFE-')) await readyFixtures(env.DB);
  const report = await env.DB.prepare('SELECT code, status, reply, reason, created, updated FROM reports WHERE code = ?')
    .bind(code).first();
  return report ? json({report}) : fail('Такой код не найден. Проверь символы и попробуй снова.', 404);
}

async function logIn(request, env, data) {
  if (!env.MODERATOR_PASSWORD) return fail('Вход модератора пока не настроен.', 503);
  const input = typeof data.password === 'string' ? data.password : '';
  if (!input || input.length > 200) return fail('Введи пароль модератора.');
  if (!await useRateLimit(request, env, 'login', 10, 15 * 60_000)) {
    return fail('Слишком много попыток. Попробуй через 15 минут.', 429);
  }
  const provided = await signature(env.SESSION_SECRET, 'password:' + input);
  const expected = await signature(env.SESSION_SECRET, 'password:' + env.MODERATOR_PASSWORD);
  if (!equal(provided, expected)) return fail('Неверный пароль.', 401);
  const key = 'dialog_admin';
  const value = await signedCookie(env, key, `${Date.now() + 8 * HOUR}-${random(12)}`);
  return json({loggedIn:true}, 200, cookieHeader(request, key, value, 8 * 3600, env));
}

async function listReports(url, env) {
  const status = url.searchParams.get('status') || 'all';
  const category = url.searchParams.get('category') || 'all';
  if (status !== 'all' && !Object.hasOwn(transitions, status)) return fail('Некорректный статус.');
  if (category !== 'all' && !categories.has(category)) return fail('Некорректная категория.');
  const offset = Number(url.searchParams.get('offset') || 0);
  if (!Number.isSafeInteger(offset) || offset < 0) return fail('Некорректный номер страницы.');

  await readyFixtures(env.DB);
  const categoryClause = category === 'all' ? '' : ' WHERE category = ?';
  const categoryParams = category === 'all' ? [] : [category];
  const counts = await env.DB.prepare('SELECT status, count(*) AS total FROM reports' +
    categoryClause + ' GROUP BY status').bind(...categoryParams).all();
  const clauses = categoryParams.length ? ['category = ?'] : [];
  const params = [...categoryParams];
  if (status !== 'all') {
    clauses.push('status = ?');
    params.push(status);
  }
  const where = clauses.length ? ' WHERE ' + clauses.join(' AND ') : '';
  const query = env.DB.prepare('SELECT * FROM reports' + where +
    ' ORDER BY created DESC, code DESC LIMIT 21 OFFSET ?').bind(...params, offset);
  const {results} = await query.all();
  const reports = results.slice(0, 20).map(({device, ...report}) => report);
  return json({reports, more:results.length > 20, counts:Object.fromEntries(counts.results.map(({status,total}) => [status,total]))});
}

async function updateReport(env, data) {
  const code = clean(data.code);
  const status = clean(data.status);
  const reply = clean(data.reply);
  const reason = clean(data.reason);
  if (!Object.hasOwn(transitions, status) || !Number.isInteger(data.revision)) return fail('Проверь статус и версию обращения.');
  if (reply.length > 1000 || reason.length > 1000) return fail('Ответ и причина могут содержать до 1000 символов.');
  const current = await env.DB.prepare('SELECT status, revision FROM reports WHERE code = ?').bind(code).first();
  if (!current) return fail('Обращение не найдено.', 404);
  if (current.revision !== data.revision) return fail('Обращение уже обновили. Открой его заново.', 409);
  if (status !== current.status && !transitions[current.status].includes(status)) return fail('Этот переход между статусами недоступен.', 409);
  if (status === 'rejected' && !reason) return fail('Укажи причину отклонения.');
  const result = await env.DB.prepare(`UPDATE reports
      SET status = ?, reply = ?, reason = ?, updated = ?, revision = revision + 1
      WHERE code = ? AND revision = ?`)
    .bind(status, reply, status === 'rejected' ? reason : '', Date.now(), code, current.revision).run();
  if (!result.meta.changes) return fail('Обращение уже обновили. Открой его заново.', 409);
  return json({saved:true});
}

export async function api(request, env) {
  try {
    const url = new URL(request.url);
    const path = url.pathname;
    if (!env.DB || !env.SESSION_SECRET) return fail('Сервис временно недоступен.', 503);
    if (request.method === 'GET') {
      if (path === '/api/device') return session(request, env);
      if (path === '/api/moderator') {
        return await signedIn(request, env) ? await listReports(url, env) : fail('Войди как модератор.', 401);
      }
    }
    if (request.method === 'POST') {
      const origin = request.headers.get('origin');
      if (request.headers.get('sec-fetch-site') === 'cross-site' || (origin && origin !== url.origin)) {
        return fail('Запрос с другого сайта отклонён.', 403);
      }
      if (path === '/api/logout') return json({loggedIn:false}, 200, cookieHeader(request, 'dialog_admin', '', 0, env));
      const data = await body(request);
      if (!data) return fail('Проверь данные запроса.');
      if (path === '/api/reports') return await createReport(request, env, data);
      if (path === '/api/status') return await lookupReport(request, env, data);
      if (path === '/api/login') return await logIn(request, env, data);
      if (path === '/api/moderator') {
        return await signedIn(request, env) ? await updateReport(env, data) : fail('Войди как модератор.', 401);
      }
    }
    return fail('Страница не найдена.', 404);
  } catch (error) {
    console.error('Dialog API error:', error.name, error.message);
    return fail('Не удалось выполнить запрос. Попробуй ещё раз.', 500);
  }
}
