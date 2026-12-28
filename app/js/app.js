// CalenderPix app: wires the store, views and dialogs to the page.
import * as D from './dates.js';
import { store } from './store.js';
import * as V from './views.js';
import * as M from './modals.js';
import * as N from './native.js';
import { drawIcons, icon } from './icons.js';
import { drawScenes } from './scene.js';

const $ = (sel, el = document) => el.querySelector(sel);
const MODES = ['month', 'week', 'day', 'agenda'];
const narrow = () => matchMedia('(max-width: 760px)').matches;
const pref = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch {} };

const today = () => D.startOfDay(new Date());
const state = {
  mode: MODES.includes(pref('bitcal.mode')) ? pref('bitcal.mode') : 'month',
  cursor: today(),
  mini: D.startOfMonth(new Date()),
  selected: today(),
  agendaDays: 30,
  query: '',
  results: null,
  drag: null,
  scrolled: false,
};

// ---- rendering ----

function render() {
  renderTop();
  renderMain();
  renderSidebar();
  renderTasks();
  renderBanner();
}

function renderTop() {
  $('#rangeTitle').textContent = state.query ? 'SEARCH' : V.titleFor(state.mode, state.cursor, narrow());
  document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === state.mode && !state.query));
  const u = store.user;
  $('#acctBtn').innerHTML = u ? `<span class="me">${u.email ? V.esc(u.email[0].toUpperCase()) : icon('user')}</span>` : `${icon('user')}<span>SIGN IN</span>`;
  $('#acctBtn').title = u ? u.email || 'your account' : 'sign in';
  $('#acctBtn').classList.toggle('warn', store.googleAccounts().some(a => a.expired) || store.offline);
}

function renderMain() {
  const main = $('#main');
  document.body.dataset.view = state.query ? 'search' : state.mode;
  const keepTop = main.scrollTop;
  const prevScroll = $('.wscroll', main)?.scrollTop;
  if (state.query) main.innerHTML = V.searchView(state.query, state.results);
  else if (state.mode === 'month') main.innerHTML = V.monthView(state.cursor, narrow(), dayLines(), state.selected);
  else if (state.mode === 'agenda') main.innerHTML = V.agendaView(state.cursor, state.agendaDays);
  else main.innerHTML = V.weekView(state.cursor, state.mode, narrow());
  main.scrollTop = keepTop;
  drawScenes(main);
  const scroller = $('.wscroll', main);
  if (scroller) {
    if (prevScroll !== undefined && state.scrolled) scroller.scrollTop = prevScroll;
    else { scroller.scrollTop = Math.max(0, (Math.min(D.minutesOfDay(new Date()), 18 * 60) / 60 - 1.5) * V.HOUR); state.scrolled = true; }
  }
}

// How many events fit in one day of the month grid at this window size.
function dayLines() {
  const row = ($('#main').clientHeight - 48) / V.weeksIn(state.cursor) - 6;
  return Math.max(2, Math.floor((Math.max(row, 92) - 36) / 21));
}

function renderSidebar() {
  // The landing page's widget, for real.
  const m = state.mini, ws = store.settings.weekStart;
  const gridStart = D.startOfWeek(m, ws);
  const evs = store.eventsBetween(gridStart, D.addDays(gridStart, 42));
  const tasks = store.tasksBetween(gridStart, D.addDays(gridStart, 42));
  const busy = new Set();
  evs.forEach(e => { for (let d = D.startOfDay(e.start); d < e.end || D.sameDay(d, e.start); d = D.addDays(d, 1)) busy.add(D.ymd(d)); });
  tasks.forEach(t => !t.completed && busy.add(D.ymd(t.due)));
  $('#miniScene').dataset.scene = m.getMonth();
  drawScenes($('#sidebar'));
  $('#miniTitle').textContent = `${D.MONTHS[m.getMonth()]} ${m.getFullYear()}`;
  $('#miniDow').innerHTML = Array.from({ length: 7 }, (_, i) => `<span>${D.DOW1[(i + ws) % 7]}</span>`).join('');
  const last = D.addDays(D.startOfMonth(D.addMonths(m, 1)), -1);
  const cells = Math.ceil((D.daysBetween(gridStart, last) + 1) / 7) * 7;
  let html = '';
  for (let i = 0; i < cells; i++) {
    const d = D.addDays(gridStart, i), k = D.ymd(d);
    const cls = ['day', d.getMonth() !== m.getMonth() && 'other', busy.has(k) && 'has-event', D.sameDay(d, new Date()) && 'today', D.sameDay(d, state.selected) && 'sel'].filter(Boolean).join(' ');
    html += `<button class="${cls}" data-mini="${k}">${d.getDate()}</button>`;
  }
  $('#miniDays').innerHTML = html;

  // Selected day's list, like the mock's events box.
  $('#dayTitle').textContent = V.dayName(state.selected);
  $('#dayList').innerHTML = V.dayList(state.selected);

  // Up next: the next three things, with a countdown.
  const now = new Date();
  const up = store.eventsBetween(now, D.addDays(now, 30)).filter(e => e.allDay ? e.start >= D.startOfDay(now) : e.end > now)
    .sort((a, b) => a.start - b.start).slice(0, 3);
  $('#upNext').innerHTML = up.length ? up.map(e => `<div class="up" data-uid="${V.esc(e.uid)}" style="--c:${V.esc(e.color)}">
      <span class="cd">${e.start <= now ? 'NOW' : e.allDay ? (D.sameDay(e.start, now) ? 'TODAY' : D.countdown(e.start - D.startOfDay(now)).replace(/ \d+M$/, '')) : D.countdown(e.start - now)}</span>
      <b>${V.esc(e.title)}</b><small>${e.allDay ? D.fmtDay(e.start) : `${D.fmtDay(e.start)} · ${D.fmtTime(e.start, store.settings.h24)}`}</small></div>`).join('')
    : '<p class="none">nothing coming up...</p>';

  // Calendars + task lists: yours, then each Google account feeding in.
  const row = (c, isList) => `<div class="cal"><label><input type="checkbox" data-vis="${V.esc(c.key)}"${store.isVisible(c.key) ? ' checked' : ''}><i class="${isList ? 'tl' : ''}" style="--c:${V.esc(c.color || '#b388ff')}"></i><span>${V.esc(c.name ?? c.title)}</span></label>${store.cloud ? `<button class="edit" data-editcal="${V.esc(c.key)}" aria-label="edit ${V.esc(c.name ?? c.title)}">${icon('edit')}</button>` : ''}</div>`;
  const evGroups = store.groups('events'), taskGroups = store.groups('tasks');
  const labels = [...new Set([...evGroups, ...taskGroups].map(g => g.label))];
  $('#calList').innerHTML = labels.map(label => {
    const eg = evGroups.find(g => g.label === label), tg = taskGroups.find(g => g.label === label);
    const email = (eg || tg).email;
    const g = email && store.googleAccount(email);
    const status = email ? (g ? (g.expired ? `<button class="btn tiny primary" data-reconnect="${V.esc(email)}">RECONNECT</button>` : `<small class="gstat${g.status === 'SYNC FAILED' ? ' warn' : ''}">${V.esc(g.status || 'CONNECTED')}</small>`) : '<small class="gstat warn">NOT SYNCING</small>') : '';
    return `<div class="cgroup"><h4 title="${V.esc(label)}">${V.esc(label)}</h4>${status}
      ${(eg?.items || []).map(c => row(c)).join('')}${(tg?.items || []).map(l => row(l, true)).join('')}</div>`;
  }).join('') + (store.cloud
    ? `<div class="addcal"><button class="btn tiny" data-newcal="events">${icon('plus')}CALENDAR</button><button class="btn tiny" data-newcal="tasks">${icon('plus')}TASK LIST</button></div>`
    : '<p class="hint">SIGN IN TO SYNC ACROSS DEVICES, ADD CALENDARS AND BRING IN GOOGLE.</p>');
  $('#connectBtn').textContent = store.cloud ? 'CONNECT GOOGLE' : 'SIGN IN';
}

function renderTasks() {
  const panel = $('#taskBody');
  if (!document.body.classList.contains('tasks-open')) return;
  const listSel = $('#taskList');
  const keep = listSel.value || store.settings.lastList;
  listSel.innerHTML = store.groups('tasks').map(g => `<optgroup label="${V.esc(g.label)}">${g.items.map(l => `<option value="${V.esc(l.key)}">${V.esc(l.title)}</option>`).join('')}</optgroup>`).join('');
  if (store.taskLists.some(l => l.key === keep)) listSel.value = keep;
  const now = today(), tasks = store.visibleTasks();
  const groups = [
    ['OVERDUE', t => !t.completed && t.due && t.due < now, 'warn'],
    ['TODAY', t => !t.completed && t.due && D.sameDay(t.due, now)],
    ['UPCOMING', t => !t.completed && t.due && t.due > now],
    ['SOMEDAY', t => !t.completed && !t.due],
    ['DONE', t => t.completed, 'done'],
  ];
  panel.innerHTML = groups.map(([name, fn, cls]) => {
    const ts = tasks.filter(fn).sort((a, b) => (a.due || 0) - (b.due || 0));
    if (!ts.length) return '';
    const body = ts.map(t => `<div class="trow${t.completed ? ' done' : ''}" data-task="${V.esc(t.uid)}">
      <button class="tick" data-toggle="${V.esc(t.uid)}" aria-label="${t.completed ? 'mark not done' : 'mark done'}">${icon(t.completed ? 'done' : 'box')}</button>
      <span>${V.esc(t.title)}${t.due && name !== 'TODAY' ? `<small>${D.fmtDay(t.due)}</small>` : ''}</span></div>`).join('');
    return name === 'DONE'
      ? `<details class="tgroup done"><summary>DONE (${ts.length})</summary>${body}</details>`
      : `<div class="tgroup ${cls || ''}"><h4>${name} (${ts.length})</h4>${body}</div>`;
  }).join('') || '<p class="none">no tasks. nice.</p>';
}

let update = null; // {version, url} when a newer app is on GitHub
function renderBanner() {
  const expired = store.googleAccounts().filter(a => a.expired);
  $('#banner').innerHTML = (store.cloud && store.dbMissing ? `<div class="bar">${icon('warn')}CALENDERPIX'S DATABASE ISN'T SET UP YET, SO NOTHING CAN SAVE TO YOUR ACCOUNT <button class="btn tiny primary" data-dbfix>HOW TO FIX</button></div>` : '')
    + (update ? `<div class="bar up">${icon('star')}CALENDERPIX ${V.esc(update.version)} IS OUT <button class="btn tiny primary" data-update>UPDATE</button></div>` : '')
    + (store.offline ? `<div class="bar">${icon('warn')}OFFLINE · SHOWING WHAT THIS DEVICE SAVED. CHANGES NEED A CONNECTION.</div>` : '')
    + expired.map(a => `<div class="bar">${icon('warn')}GOOGLE (${V.esc(a.email)}) STOPPED SYNCING <button class="btn tiny primary" data-reconnect="${V.esc(a.email)}">RECONNECT</button></div>`).join('');
}

// ---- loading ----

async function load() {
  const { min, max } = V.rangeFor(state.mode, state.cursor, narrow(), state.agendaDays);
  const gridStart = D.startOfWeek(state.mini, store.settings.weekStart);
  const now = new Date();
  document.body.classList.add('busy');
  let got = [];
  try { got = await Promise.all([
    store.ensureRange(min, max),
    store.ensureRange(gridStart, D.addDays(gridStart, 42)),
    store.ensureRange(state.selected, D.addDays(state.selected, 1)),
    store.ensureRange(now, D.addDays(now, 30)),
  ]); } finally { document.body.classList.remove('busy'); }
  if (got.some(Boolean)) render();
  syncDevice();
}

// ---- the installed apps: reminders on the device + the home-screen widget ----

let deviceTimer;
// Notes as one plain line (Google's can be HTML).
const plain = html => html ? new DOMParser().parseFromString(String(html).replace(/<br\s*\/?>/gi, ' '), 'text/html').body.textContent.replace(/\s+/g, ' ').trim() : '';
function syncDevice() {
  if (!N.isNative) return;
  clearTimeout(deviceTimer);
  deviceTimer = setTimeout(async () => {
    const now = new Date(), from = D.addDays(D.startOfDay(now), -40), to = D.addDays(D.startOfDay(now), 62);
    await store.ensureRange(from, to);
    const h24 = store.settings.h24;
    // Next two weeks of reminders.
    const soon = store.eventsBetween(now, D.addDays(now, 15)).flatMap(e => {
      const mins = e.reminder === 'default' ? store.calendar(e.calKey)?.defaultReminder : e.reminder;
      if (mins == null || e.start < now) return [];
      const at = D.addMinutes(e.start, -mins);
      if (at <= now) return [];
      const time = e.allDay ? 'ALL DAY' : D.fmtTime(e.start, h24);
      return [{ key: `${e.uid}@${+e.start}`, at, title: e.title, body: [mins ? `IN ${mins < 60 ? mins + ' MIN' : mins < 1440 ? Math.round(mins / 60) + ' H' : Math.round(mins / 1440) + ' DAYS'}` : 'NOW', `${D.fmtDay(e.start)} ${time}`, e.location].filter(Boolean).join(' · '), day: D.ymd(e.start), event: e.rowId || e.id }];
    }).sort((a, b) => a.at - b.at);
    N.scheduleReminders(store.settings.deviceReminders === false ? [] : soon).catch(err => console.warn('reminders', err));
    N.updateWidget({
      v: 1, at: Date.now(), weekStart: store.settings.weekStart, h24,
      // Closest to now first, so a very full calendar drops far-off days rather than this week's.
      events: store.eventsBetween(from, to).sort((a, b) => Math.abs(a.start - now) - Math.abs(b.start - now)).slice(0, 600).sort((a, b) => a.start - b.start).map(e => ({ t: e.title, s: +e.start, e: +e.end, a: e.allDay ? 1 : 0, c: e.color, d: D.ymd(e.start), l: e.location || '', n: plain(e.description).slice(0, 140) })),
      tasks: store.visibleTasks().filter(t => t.due && !t.completed).slice(0, 200).map(t => ({ t: t.title, d: D.ymd(t.due) })),
    });
  }, 1500);
}

function refresh() { render(); load(); }

async function runSearch(q) {
  if (state.query !== q) state.results = null;
  state.query = q;
  if (!q) return refresh();
  render();
  const results = await store.search(q);
  if (state.query === q) { state.results = results; render(); }
}

// ---- navigation ----

function setMode(mode) {
  state.mode = mode;
  pref('bitcal.mode', mode);
  state.query = ''; $('#search').value = '';
  state.scrolled = false;
  refresh();
}
function step(dir) {
  const c = state.cursor;
  if (state.mode === 'month') state.cursor = D.addMonths(c, dir);
  else if (state.mode === 'week') state.cursor = D.addDays(c, dir * (narrow() ? 3 : 7));
  else if (state.mode === 'day') state.cursor = D.addDays(c, dir);
  else state.cursor = D.addDays(c, dir * 30);
  // The day whose list is showing moves along.
  state.selected = state.mode === 'month' ? (D.startOfMonth(today()) - state.cursor === 0 ? today() : state.cursor) : state.cursor;
  syncMini(state.cursor);
  refresh();
}
function goTo(date, mode) {
  state.cursor = date;
  state.selected = date;
  syncMini(date);
  if (mode) setMode(mode); else refresh();
}
const syncMini = d => { state.mini = D.startOfMonth(d); };

// ---- actions ----

function openEventByUid(uid) {
  const ev = state.results?.find(e => e.uid === uid) || store.byUid(uid);
  if (ev) M.openEvent(ev, e => M.openEditor(e));
}
const taskByUid = uid => store.tasks.find(t => t.uid === uid);

function newEvent(preset = {}) { M.openEditor(null, preset); }

function newEventAt(day, minutes) {
  const start = D.withTime(day, minutes);
  newEvent({ start, end: D.addMinutes(start, store.settings.duration), allDay: false });
}

// ---- events ----

document.addEventListener('click', async e => {
  const t = e.target;
  // Installed apps: outside links open in the real browser.
  const ext = N.isNative && t.closest('a[target=_blank]');
  if (ext) { e.preventDefault(); return N.openExternal(ext.href); }
  const btn = sel => t.closest(sel);
  // Phones: a tap outside an open drawer closes it.
  if (narrow() && !btn('#modalRoot')) {
    const b = document.body;
    if (b.classList.contains('side-open') && !btn('#sidebar') && !btn('#menuBtn')) { b.classList.remove('side-open'); return; }
    if (b.classList.contains('tasks-open') && !btn('#tasks') && !btn('#tasksBtn')) { b.classList.remove('tasks-open'); return; }
  }
  if (btn('[data-mode]')) return setMode(btn('[data-mode]').dataset.mode);
  if (btn('#logo')) return goTo(today());
  if (btn('#searchBtn')) { if (document.body.classList.toggle('search-open')) $('#search').focus(); else { $('#search').value = ''; if (state.query) runSearch(''); } return; }
  if (btn('#prevBtn')) return step(-1);
  if (btn('#nextBtn')) return step(1);
  if (btn('#todayBtn')) return goTo(today());
  if (btn('#miniPrev')) { state.mini = D.addMonths(state.mini, -1); return refresh(); }
  if (btn('#miniNext')) { state.mini = D.addMonths(state.mini, 1); return refresh(); }
  if (btn('#newBtn')) { // On the day being looked at; today gets the next half hour.
    const day = state.mode === 'month' ? state.selected : state.cursor;
    return newEvent(D.sameDay(day, today()) ? {} : { start: D.withTime(day, 9 * 60), end: D.withTime(day, 9 * 60 + store.settings.duration) });
  }
  if (btn('#acctBtn')) return M.openAccounts(M.openSettings);
  if (btn('#settingsBtn')) return M.openSettings();
  if (btn('#connectBtn')) return store.cloud ? M.connect() : M.openSignIn();
  if (btn('[data-newcal]')) return M.openCalendarEditor(null, btn('[data-newcal]').dataset.newcal);
  if (btn('[data-editcal]')) { const k = btn('[data-editcal]').dataset.editcal; return M.openCalendarEditor(store.calendar(k) || store.taskList(k)); }
  if (btn('#refreshBtn')) { await M.run(() => store.refreshAll(), 'SYNCED'); return; }
  if (btn('#menuBtn')) return document.body.classList.toggle('side-open');
  if (btn('#tasksBtn') || btn('#tasksClose')) { document.body.classList.toggle('tasks-open'); return renderTasks(); }
  if (btn('#moreDays')) { state.agendaDays += 30; return refresh(); }
  if (btn('[data-reconnect]')) return M.connect(btn('[data-reconnect]').dataset.reconnect);
  if (btn('[data-dbfix]')) return M.openDbHelp();
  if (btn('[data-update]')) { M.toast(N.platform === 'android' ? 'DOWNLOADING · OPEN IT AND TAP UPDATE' : 'DOWNLOADING THE INSTALLER'); return N.openExternal(update.url); }
  if (btn('[data-mini]')) {
    const d = D.parseYmd(btn('[data-mini]').dataset.mini);
    state.selected = d;
    state.cursor = d;
    if (d.getMonth() !== state.mini.getMonth()) syncMini(d);
    if (narrow()) { document.body.classList.remove('side-open'); if (state.mode !== 'month') state.scrolled = false; }
    return refresh();
  }
  if (btn('[data-toggle]')) {
    const task = taskByUid(btn('[data-toggle]').dataset.toggle);
    if (task) M.run(() => store.toggleTask(task));
    return;
  }
  if (btn('[data-uid]')) return openEventByUid(btn('[data-uid]').dataset.uid);
  if (btn('[data-task]')) { const task = taskByUid(btn('[data-task]').dataset.task); if (task) M.openTaskEditor(task); return; }
  if (btn('[data-goto]')) return goTo(D.parseYmd(btn('[data-goto]').dataset.goto), 'day');
  // Empty space: make something there.
  const cell = btn('.mcell');
  if (cell && t === cell) return newEventAt(D.parseYmd(cell.dataset.date), 9 * 60);
  const ad = btn('.adcell');
  if (ad && t === ad) { const d = D.parseYmd(ad.dataset.date); return newEvent({ start: d, end: D.addDays(d, 1), allDay: true }); }
  const col = btn('.wcol');
  if (col && (t === col || t.classList.contains('now'))) {
    const min = Math.floor((e.clientY - col.getBoundingClientRect().top) / V.HOUR * 2) * 30;
    return newEventAt(D.parseYmd(col.dataset.col), Math.min(Math.max(min, 0), 23 * 60 + 30));
  }
});

document.addEventListener('change', e => {
  const vis = e.target.closest('[data-vis]');
  if (vis) { store.toggle(vis.dataset.vis); }
});

$('#taskAdd').addEventListener('submit', async e => {
  e.preventDefault();
  const input = $('#taskTitle');
  const title = input.value.trim();
  const listKey = $('#taskList').value;
  if (!title || !listKey) return;
  input.value = '';
  store.setSettings({ lastList: listKey });
  const due = $('#taskToday').checked ? today() : null;
  if (!await M.run(() => store.saveTask({ listKey, title, notes: '', due, completed: false }, null))) input.value = title;
});

let searchTimer;
$('#search').addEventListener('input', e => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => runSearch(e.target.value.trim()), 400);
});
$('#search').addEventListener('keydown', e => {
  if (e.key === 'Enter') { clearTimeout(searchTimer); runSearch(e.target.value.trim()); }
  if (e.key === 'Escape') { e.target.value = ''; e.target.blur(); runSearch(''); }
});

// Drag events (and tasks) to a new day or time.
document.addEventListener('dragstart', e => {
  const el = e.target.closest?.('[data-uid][draggable=true], [data-task][draggable=true]');
  if (!el) return;
  const rect = el.getBoundingClientRect();
  state.drag = el.dataset.uid
    ? { ev: store.byUid(el.dataset.uid), grab: el.classList.contains('block') ? (e.clientY - rect.top) / V.HOUR * 60 : 0 }
    : { task: taskByUid(el.dataset.task) };
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', el.dataset.uid || el.dataset.task);
  setTimeout(() => el.classList.add('dragging'), 0);
});
document.addEventListener('dragend', () => { state.drag = null; document.querySelectorAll('.dragging, .drop').forEach(x => x.classList.remove('dragging', 'drop')); });
document.addEventListener('dragover', e => {
  if (!state.drag) return;
  const target = e.target.closest('.mcell, .adcell, .wcol');
  if (!target || (state.drag.task && target.classList.contains('wcol'))) return;
  e.preventDefault();
  document.querySelectorAll('.drop').forEach(x => x !== target && x.classList.remove('drop'));
  target.classList.add('drop');
});
document.addEventListener('drop', async e => {
  const drag = state.drag;
  const target = e.target.closest('.mcell, .adcell, .wcol');
  if (!drag || !target) return;
  e.preventDefault();
  state.drag = null;
  target.classList.remove('drop');
  if (drag.task) {
    const due = D.parseYmd(target.dataset.date);
    if (!drag.task.due || !D.sameDay(due, drag.task.due)) M.run(() => store.saveTask({ ...drag.task, due }, drag.task), 'TASK MOVED');
    return;
  }
  const ev = drag.ev;
  if (!ev) return;
  let start, allDayToTimed = false;
  if (target.classList.contains('wcol')) {
    const raw = (e.clientY - target.getBoundingClientRect().top) / V.HOUR * 60 - drag.grab;
    const min = Math.min(Math.max(Math.round(raw / 15) * 15, 0), 24 * 60 - 15);
    start = D.withTime(D.parseYmd(target.dataset.col), min);
    allDayToTimed = ev.allDay;
  } else {
    const day = D.parseYmd(target.dataset.date);
    start = ev.allDay ? day : D.withTime(day, D.minutesOfDay(ev.start));
  }
  if (+start === +ev.start && !allDayToTimed) return;
  const scope = ev.seriesId ? await M.askScope('MOVE') : 'all';
  if (!scope) return;
  if (allDayToTimed) {
    const draft = { calKey: ev.calKey, title: ev.title, allDay: false, start, end: D.addMinutes(start, store.settings.duration), location: ev.location, description: ev.description, colorId: ev.colorId };
    M.run(() => store.saveEvent(draft, ev, scope), 'EVENT MOVED');
  } else M.run(() => store.moveEvent(ev, start, scope), 'EVENT MOVED');
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && M.modalOpen()) return M.dismiss();
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('div[role=button]')) { e.preventDefault(); return e.target.click(); }
  if (M.modalOpen() || e.target.closest('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  const modes = { m: 'month', w: 'week', d: 'day', a: 'agenda' };
  if (modes[k]) setMode(modes[k]);
  else if (k === 't') goTo(today());
  else if (k === 'n' || k === 'c') { e.preventDefault(); newEvent(); }
  else if (k === 'arrowleft' || k === 'j') step(-1);
  else if (k === 'arrowright' || k === 'k') step(1);
  else if (k === '/') { e.preventDefault(); $('#search').focus(); }
});

// ---- reminders ----

const notified = new Set(JSON.parse(sessionStorage.getItem('bitcal.notified') || '[]'));
function checkReminders() {
  if (N.isNative || store.settings.push || !store.settings.notify || !('Notification' in window) || Notification.permission !== 'granted') return;
  const now = new Date();
  for (const ev of store.eventsBetween(now, D.addDays(now, 29))) {
    if (ev.allDay || ev.start < D.addMinutes(now, -5)) continue;
    const mins = ev.reminder === 'default' ? store.calendar(ev.calKey)?.defaultReminder : ev.reminder;
    if (mins == null) continue;
    const key = `${ev.uid}@${+ev.start}`;
    if (notified.has(key) || now < D.addMinutes(ev.start, -mins)) continue;
    notified.add(key);
    sessionStorage.setItem('bitcal.notified', JSON.stringify([...notified].slice(-200)));
    const n = new Notification(ev.title, { body: `${D.countdown(ev.start - now)} · ${D.fmtTime(ev.start, store.settings.h24)}${ev.location ? ' · ' + ev.location : ''}`, tag: key });
    n.onclick = () => { window.focus(); openEventByUid(ev.uid); };
  }
}

// ---- opening an event from a reminder ----

// Reminders link to ?day=YYYY-MM-DD&event=<id>; the service worker also posts them to an open tab.
async function openFromLink(day, rowId) {
  if (!day) return;
  goTo(D.parseYmd(day), 'day');
  await load();
  const ev = store.eventsBetween(D.parseYmd(day), D.addDays(D.parseYmd(day), 1)).find(e => e.rowId === rowId || e.id === rowId);
  if (ev) M.openEvent(ev, e => M.openEditor(e));
}
navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.type === 'open') openFromLink(e.data.day, e.data.event); });
if ('serviceWorker' in navigator && !N.isNative) navigator.serviceWorker.register('sw.js').catch(() => {});
N.onOpen((day, ev) => openFromLink(day || D.ymd(new Date()), ev));
N.onAuthLink(url => M.run(() => store.handleAuthLink(url), 'SIGNED IN'));
N.onCommand(cmd => cmd === 'sync' ? M.run(() => store.refreshAll(), 'SYNCED') : cmd === 'new' ? newEvent() : null);
// Back on Android: the open dialog, then a drawer, then search, then the app itself.
N.onBack(() => {
  const b = document.body.classList;
  if (M.modalOpen()) { M.dismiss(); return true; }
  for (const c of ['side-open', 'tasks-open']) if (b.contains(c)) { b.remove(c); return true; }
  if (b.contains('search-open')) { $('#searchBtn').click(); return true; }
  return false;
});
N.onResume(() => { if (Date.now() - (store.lastRefresh || 0) > 5 * 60000) store.refreshAll(); else load(); });
document.body.dataset.platform = N.platform;

// ---- start ----

store.on(msg => {
  if (msg) return M.toast(msg);
  document.body.classList.toggle('scanlines', store.settings.scanlines !== false);
  refresh();
  if (state.query) runSearch(state.query);
  syncDevice();
});
let wasNarrow = narrow();
let lines = 0;
addEventListener('resize', () => {
  if (narrow() !== wasNarrow) { wasNarrow = narrow(); return refresh(); }
  if (state.mode === 'month' && !state.query && !narrow() && dayLines() !== lines) { lines = dayLines(); renderMain(); }
  drawScenes();
});

// Phones: swipe the calendar sideways to turn the page.
let touch = null;
$('#main').addEventListener('touchstart', e => { touch = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, at: Date.now() } : null; }, { passive: true });
$('#main').addEventListener('touchend', e => {
  if (!touch || state.query) return;
  const dx = e.changedTouches[0].clientX - touch.x, dy = e.changedTouches[0].clientY - touch.y;
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2 && Date.now() - touch.at < 600) step(dx < 0 ? 1 : -1);
  touch = null;
}, { passive: true });
setInterval(() => { if (!state.drag && !M.modalOpen()) { renderSidebar(); if (state.mode === 'week' || state.mode === 'day') renderMain(); } checkReminders(); }, 30000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && Date.now() - (store.lastRefresh || 0) > 5 * 60000) store.refreshAll();
});
// Keep pulling new Google invites in while the app is open.
// The desktop app also syncs from the tray, window hidden.
setInterval(() => { if (document.visibilityState === 'visible' || N.platform === 'desktop') store.syncAllGoogle(); }, 10 * 60000);

drawIcons();
document.body.classList.toggle('scanlines', store.settings.scanlines !== false);
render();
store.init().then(async () => {
  store.lastRefresh = Date.now();
  await load();
  checkReminders();
  // Installed apps: is there a newer version on GitHub?
  if (N.isNative) N.checkUpdate().then(u => { if (u) { update = u; renderBanner(); } }).catch(() => {});
  const p = new URLSearchParams(location.search);
  if (p.get('day')) { history.replaceState(null, '', location.pathname); openFromLink(p.get('day'), p.get('event')); }
  // Back from linking Google (or sent here by the apps to do it): sign in if needed, then connect.
  if (p.get('connect') === 'google') {
    history.replaceState(null, '', location.pathname);
    if (store.cloud) M.connect(); else { M.toast('Sign in (same account as in the app), then tap CONNECT GOOGLE'); M.openSignIn(); }
  }
});
