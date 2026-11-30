const paths = {
  home:'M3 10l9-7 9 7M5 9v12h14V9M10 21v-6h4v6',
  brand:'M4 5h16v12h-8l-5 4v-4H4z M8 10h8 M8 13h5',
  message:'M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.5-3A7.5 7.5 0 1 1 20 11.5Z M9 11h6 M9 14h4',
  search:'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13z M16 16l4 4',
  shield:'M12 22s7-3.5 7-10V6l-7-3-7 3v6c0 6.5 7 10 7 10Z M9 12l2 2 4-4',
  school:'M3 10l9-6 9 6M5 9.5V20h14V9.5M10 20v-5h4v5M12 9v2',
  edit:'M12 20H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h8M11 16l1-4 7-7 3 3-7 7z',
  tech:'M4 5h16v11H4zM8 20h8M12 16v4',
  room:'M5 21h15M7 21V5h9v16m-3-8h.01',
  food:'M5 3v6m3-6v6m3-6v6m-6 0c0 4 6 4 6 0m-3 3v9m11 0V3c-3 2-4 6-3 10h3',
  idea:'M9 18h6m-5 3h4m-5-6v-1a5 5 0 1 1 6 0v1z',
  more:'M5 12h.01M12 12h.01M19 12h.01',
  send:'m22 2-7 20-4-9-9-4Z M22 2 11 13',
  lock:'M6 10h12v10H6zM8 10V7a4 4 0 0 1 8 0v3M12 14v2',
  key:'M14 9a4 4 0 1 0 0 8h1l3-3h3v-3h-3l-3-2zM10 13h.01',
  check:'m5 12 4 4L19 6',
  info:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5m0-8h.01',
  copy:'M9 9h11v11H9zM15 5V4H4v11h1',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2',
  archive:'M4 4h16v4H4zM5 8v12h14V8M10 12h4',
  logout:'M11 6V4H4v16h7v-2m-2-6h12m-4-4 4 4-4 4'
};
const icon = (name) => '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="' + paths[name] + '"/></svg>';
const byId = (id) => document.getElementById(id);
const badges = {new:'Новое',active:'В работе',resolved:'Решено',rejected:'Отклонено'};
const categories = {tech:'Техника',room:'Кабинет',food:'Столовая',idea:'Идея',other:'Другое'};
const possible = {new:['active'],active:['resolved','rejected'],resolved:[],rejected:[]};
const date = new Intl.DateTimeFormat('ru-KZ', {dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Oral'});
const queueDate = new Intl.DateTimeFormat('ru-KZ', {month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Oral'});
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (x) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const badge = (status) => '<span class="badge ' + status + '">' + badges[status] + '</span>';
const valueOf = (form, field) => new FormData(form).get(field);

document.querySelectorAll('[data-icon]').forEach(element => element.innerHTML = icon(element.dataset.icon));

async function api(path, data) {
  let response;
  try {
    response = await fetch('/api' + path, data === undefined ? {} : {
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)
    });
    const payload = await response.json();
    if (response.ok) return payload;
    throw Object.assign(new Error(payload.error),{status:response.status});
  } catch(error) {
    if (error.status) throw error;
    throw new Error('Не удалось связаться с сервисом. Проверь интернет и попробуй снова.');
  }
}

function feedback(id, message = '') {
  const node = byId(id);
  node.textContent = message;
  node.hidden = !message;
}

function listenForm(id, errorId, submit) {
  const form = byId(id);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('[type=submit]');
    if (button.disabled) return;
    const label = button.innerHTML;
    button.disabled = true;
    button.textContent = 'Подожди…';
    feedback(errorId);
    try {
      await submit(form);
    } catch(error) {
      if (form.isConnected) feedback(errorId, error.message);
    } finally {
      button.disabled = false;
      button.innerHTML = label;
    }
  });
}

function initHome() {
  const message = byId('message');
  const counter = byId('counter');
  const prepareDevice = api('/device').catch(() => null);
  message.addEventListener('input', () => counter.textContent = message.value.length + ' / 1000');

  listenForm('report-form','report-error', async (form) => {
    const ready = await prepareDevice;
    if (!ready) await api('/device');
    const report = await api('/reports', Object.fromEntries(new FormData(form)));
    form.reset();
    counter.textContent = '0 / 1000';
    form.hidden = true;
    const success = byId('report-success');
    success.innerHTML = '<h3 tabindex="-1">Обращение отправлено</h3><p>Сохрани этот код для проверки ответа.</p>'
      + '<div class="code-display">' + esc(report.code) + '</div>'
      + '<div class="success-actions"><button type="button" class="button secondary" id="copy-code">' + icon('copy') + 'Скопировать код</button>'
      + '<a class="button primary" id="open-status" href="/status">' + icon('search') + 'Проверить ответ</a>'
      + '<button type="button" class="button secondary" id="new-again">Новое обращение</button></div>';
    success.hidden = false;
    success.querySelector('h3').focus();
    byId('copy-code').onclick = async () => {
      try {
        await navigator.clipboard.writeText(report.code);
        byId('copy-code').textContent = 'Код скопирован';
      } catch {
        const range = document.createRange();
        range.selectNodeContents(success.querySelector('.code-display'));
        window.getSelection()?.removeAllRanges();
        window.getSelection()?.addRange(range);
      }
    };
    byId('open-status').onclick = () => {
      try { sessionStorage.setItem('dialog-recent-code', report.code); } catch {}
    };
    byId('new-again').onclick = () => {
      success.hidden = true;
      form.hidden = false;
      form.querySelector('input').focus();
    };
  });
}

function statusTimeline(status) {
  const current = status === 'new' ? 0 : status === 'active' ? 1 : 2;
  const steps = [
    ['archive', 'Получено'],
    ['clock', 'В работе'],
    ['check', current === 2 ? badges[status] : 'Итог']
  ];
  if (status === 'rejected') steps[2][0] = 'info';
  return '<ol class="status-timeline" aria-label="Этапы обращения">' + steps.map(([symbol,label], index) => {
    const state = index === current ? ' is-current' : index < current ? ' is-complete' : '';
    return '<li class="timeline-step' + state + '"' + (index === current ? ' aria-current="step"' : '') + '>'
      + '<span class="timeline-icon">' + icon(symbol) + '</span><span>' + label + '</span></li>';
  }).join('') + '</ol>';
}

function initStatus() {
  const field = byId('tracking-code');
  const result = byId('status-result');
  let preset;
  try {
    preset = sessionStorage.getItem('dialog-recent-code');
    sessionStorage.removeItem('dialog-recent-code');
  } catch {}
  byId('example-code').onclick = () => {
    field.value = 'DEAD-BEEF-CAFE-0001';
    byId('status-form').requestSubmit();
  };
  listenForm('status-form','status-error', async (form) => {
    result.replaceChildren();
    const {report} = await api('/status', {code:valueOf(form,'code')});
    field.value = report.code;
    result.innerHTML = '<section class="status-card"><div class="status-heading"><h2>Твоё обращение</h2>'
      + badge(report.status) + '</div><div class="code-display">' + esc(report.code) + '</div>'
      + statusTimeline(report.status)
      + '<p class="status-date">Обновлено <time datetime="' + new Date(report.updated).toISOString() + '">' + date.format(report.updated) + '</time></p>'
      + '<div class="status-response"><strong>Ответ модератора</strong>' + esc(report.reply || 'Ответа пока нет.') + '</div>'
      + (report.reason ? '<div class="status-response"><strong>Причина отклонения</strong>' + esc(report.reason) + '</div>' : '') + '</section>';
  });
  if (preset) {
    field.value = preset;
    byId('status-form').requestSubmit();
  }
}

let filter = 'all';
let category = 'all';
let offset = 0;
let selection;
let loadNumber = 0;

function showLogin() {
  byId('moderator-login').hidden = false;
  byId('moderator-board').hidden = true;
  byId('log-out').hidden = true;
  selection = null;
  byId('report-list').replaceChildren();
  byId('report-detail').replaceChildren();
  byId('mod-notice').textContent = '';
}

async function loadBoard() {
  const load = ++loadNumber;
  feedback('mod-load-error');
  const refresh = byId('refresh-queue');
  refresh.disabled = true;
  try {
    const query = new URLSearchParams({status:filter, category, offset});
    const data = await api('/moderator?' + query);
    if (load !== loadNumber) return;
    if (!data.reports.length && offset > 0) {
      offset = Math.max(0, offset - 20);
      return loadBoard();
    }
    byId('moderator-login').hidden = true;
    byId('moderator-board').hidden = false;
    byId('log-out').hidden = false;
    renderBoard(data);
  } catch (error) {
    if (load !== loadNumber) return;
    if (error.status === 401) showLogin();
    else {
      feedback('mod-load-error', error.message);
      if (byId('moderator-board').hidden) byId('moderator-login').hidden = false;
    }
  } finally {
    if (load === loadNumber) refresh.disabled = false;
  }
}

function renderBoard({reports, more, counts}) {
  const all = Object.values(counts).reduce((sum, count) => sum + count, 0);
  const labels = {all:'Все',...badges};
  const focusedFilter = document.activeElement?.dataset.filter;
  byId('filters').innerHTML = Object.entries(labels).map(([status,label]) => {
    const title = status === 'all' ? label : badge(status);
    return '<button type="button" class="filter-tab" data-filter="' + status + '" aria-pressed="' + (status === filter) + '">'
      + title + '<span class="filter-count">' + (status === 'all' ? all : counts[status] || 0) + '</span></button>';
  }).join('');
  byId('filters').querySelectorAll('button').forEach(button => {
    if (button.dataset.filter === focusedFilter) button.focus();
    button.onclick = () => {
      if (filter === button.dataset.filter) return;
      filter = button.dataset.filter;
      resetQueue();
    };
  });

  const list = byId('report-list');
  list.innerHTML = reports.map(report =>
    '<button type="button" class="case-row" data-code="' + esc(report.code) + '">'
    + '<span class="case-icon">' + icon(report.category === 'other' ? 'more' : report.category) + '</span>'
    + '<span class="case-main"><span class="case-top"><strong>' + categories[report.category]
    + '</strong><time datetime="' + new Date(report.created).toISOString() + '">' + queueDate.format(report.created) + '</time></span>'
    + '<span class="case-preview">' + esc(report.message) + '</span>'
    + '<span class="case-bottom">' + badge(report.status) + '<span class="case-code">' + esc(report.code) + '</span></span></span></button>'
  ).join('') || '<p class="empty">По выбранным фильтрам обращений пока нет.</p>';
  const paging = byId('pagination');
  paging.className = 'pagination';
  paging.innerHTML = (offset ? '<button class="button secondary" id="previous-page" type="button">Назад</button>' : '')
    + (more ? '<button class="button secondary" id="next-page" type="button">Дальше</button>' : '');
  if (offset) byId('previous-page').onclick = () => {offset -= 20; selection = null; loadBoard();};
  if (more) byId('next-page').onclick = () => {offset += 20; selection = null; loadBoard();};

  function choose(report, navigate) {
    selection = report?.code;
    list.querySelectorAll('button').forEach(button => {
      if (button.dataset.code === selection) button.setAttribute('aria-current','true');
      else button.removeAttribute('aria-current');
    });
    renderDetail(report);
    if (navigate && matchMedia('(max-width:680px)').matches) byId('report-detail').scrollIntoView({block:'start'});
  }
  list.querySelectorAll('button').forEach(button => button.onclick = () =>
    choose(reports.find(report => report.code === button.dataset.code), true));
  choose(reports.find(report => report.code === selection) || reports[0],false);
}

function renderDetail(report) {
  const detail = byId('report-detail');
  if (!report) {
    detail.innerHTML = '<h2>Детали обращения</h2><p class="empty">Здесь откроется выбранное обращение.</p>';
    return;
  }
  const options = [report.status,...possible[report.status]].map(status =>
    '<option value="' + status + '">' + badges[status] + '</option>').join('');
  detail.innerHTML = badge(report.status) + '<h2>' + categories[report.category] + '</h2>'
    + '<div class="detail-meta"><code>' + esc(report.code) + '</code> · ' + date.format(report.created)
    + (report.room ? ' · Кабинет ' + esc(report.room) : '') + '</div>'
    + '<p class="detail-text">' + esc(report.message) + '</p>'
    + '<form id="update-form"><div class="field"><label for="moderator-status">Статус</label><select id="moderator-status" name="status">' + options + '</select></div>'
    + '<div class="field" id="reason-field" hidden><label for="rejection-reason">Причина отклонения</label><textarea id="rejection-reason" name="reason" maxlength="1000">' + esc(report.reason) + '</textarea></div>'
    + '<div class="field"><label for="reply">Ответ модератора</label><textarea id="reply" name="reply" maxlength="1000" placeholder="Что будет сделано или уже сделано?">' + esc(report.reply) + '</textarea></div>'
    + '<p id="update-error" class="form-error" role="alert" hidden></p><button class="button primary" type="submit">' + icon('check') + 'Сохранить</button><button class="button secondary" type="button" id="refresh-case" hidden>Обновить обращение</button></form>';
  const status = byId('moderator-status');
  function updateReason() {
    const required = status.value === 'rejected';
    byId('reason-field').hidden = !required;
    byId('rejection-reason').required = required;
  }
  status.onchange = updateReason;
  updateReason();
  byId('refresh-case').onclick = loadBoard;
  listenForm('update-form','update-error', async (form) => {
    try {
      await api('/moderator',{...Object.fromEntries(new FormData(form)),code:report.code,revision:report.revision});
      if (byId('moderator-board').hidden) return;
      byId('mod-notice').textContent = 'Обращение ' + report.code + ' сохранено.';
      await loadBoard();
    } catch(error) {
      if (error.status === 401) return showLogin();
      if (error.status === 409 && form.isConnected) {
        const refresh = byId('refresh-case');
        if (refresh) refresh.hidden = false;
      }
      throw error;
    }
  });
}

function resetQueue() {
  offset = 0;
  selection = null;
  byId('mod-notice').textContent = '';
  loadBoard();
}

function initModerator() {
  byId('category-filter').onchange = (event) => {
    category = event.target.value;
    resetQueue();
  };
  byId('refresh-queue').onclick = () => {
    byId('mod-notice').textContent = '';
    loadBoard();
  };
  listenForm('login-form','login-error', async (form) => {
    await api('/login',{password:valueOf(form,'password')});
    form.reset();
    await loadBoard();
  });
  byId('log-out').onclick = async () => {
    try {
      await api('/logout',{});
      loadNumber++;
      showLogin();
    } catch(error) {
      feedback('mod-load-error',error.message);
    }
  };
  loadBoard();
}

const pagePath = location.pathname.replace(/\/$/, '') || '/';
const pages = {'/':['home',initHome], '/status':['status-page',initStatus], '/moderator':['moderator-page',initModerator], '/help':['help-page',() => {}]};
const foundPage = Object.hasOwn(pages, pagePath);
const [view, initialize] = foundPage ? pages[pagePath] : ['not-found',() => {}];
byId(view).hidden = false;
if (foundPage) document.querySelector('[data-nav="' + pagePath + '"]')?.setAttribute('aria-current','page');
if (pagePath === '/status') document.title = 'Проверить ответ · Голос школы';
if (pagePath === '/help') document.title = 'Справка · Голос школы';
if (pagePath === '/moderator') document.title = 'Кабинет модератора · Голос школы';

const themeToggle = byId('theme-toggle');
if (window.KasipTheme) {
  function reflectTheme(theme) {
    const dark = theme === 'dark';
    themeToggle.setAttribute('aria-pressed', String(dark));
    themeToggle.setAttribute('aria-label', dark ? 'Включить светлую тему' : 'Включить тёмную тему');
  }
  reflectTheme(KasipTheme.get());
  KasipTheme.subscribe(reflectTheme);
  themeToggle.addEventListener('click', () => KasipTheme.set(KasipTheme.get() === 'dark' ? 'light' : 'dark'));
}

const menu = document.querySelector('.menu-toggle');
const navigation = byId('main-nav');
function showMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  if (open) navigation.dataset.open = 'true';
  else delete navigation.dataset.open;
}
menu.addEventListener('click', () => showMenu(menu.getAttribute('aria-expanded') !== 'true'));
navigation.addEventListener('click', () => showMenu(false));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    showMenu(false);
    menu.focus();
  }
});

initialize();
