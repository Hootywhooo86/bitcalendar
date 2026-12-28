// Main calendar views, rendered as HTML strings. app.js wires up clicks and drag-and-drop.
import * as D from './dates.js';
import { icon } from './icons.js';
import { store } from './store.js';

export const HOUR = 48; // px per hour in week/day view

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Text that reads on a calendar's colour: dark on light ones, light on dark ones.
const inkOn = c => {
  const m = /^#(..)(..)(..)$/.exec(c || '');
  if (!m) return '#0d0d1a';
  const [red, g, b] = m.slice(1).map(h => (parseInt(h, 16) / 255) ** 2.2);
  return .2126 * red + .7152 * g + .0722 * b > .19 ? '#0d0d1a' : '#ffffff';
};
export const paint = c => `--c:${esc(c)};--ink:${inkOn(c)}`;
const tick = t => icon(t.completed ? 'done' : 'box');

// The dates a view covers. Week view on a phone shows three days from the cursor.
export function rangeFor(mode, cursor, narrow, agendaDays = 30) {
  const ws = store.settings.weekStart;
  if (mode === 'month') {
    const min = D.startOfWeek(D.startOfMonth(cursor), ws);
    return { min, max: D.addDays(min, 42) };
  }
  if (mode === 'week') {
    const min = narrow ? D.startOfDay(cursor) : D.startOfWeek(cursor, ws);
    return { min, max: D.addDays(min, narrow ? 3 : 7) };
  }
  if (mode === 'day') { const min = D.startOfDay(cursor); return { min, max: D.addDays(min, 1) }; }
  const min = D.startOfDay(cursor);
  return { min, max: D.addDays(min, agendaDays) };
}

export function titleFor(mode, cursor, narrow) {
  const { min, max } = rangeFor(mode, cursor, narrow);
  const last = D.addDays(max, -1);
  if (mode === 'month') return `${D.MONTHS[cursor.getMonth()]} ${cursor.getFullYear()}`;
  if (mode === 'day') return `${D.DOW3[min.getDay()]} ${D.MON3[min.getMonth()]} ${min.getDate()} ${min.getFullYear()}`;
  if (mode === 'agenda') return `FROM ${D.MON3[min.getMonth()]} ${min.getDate()}`;
  return min.getMonth() === last.getMonth()
    ? `${D.MON3[min.getMonth()]} ${min.getDate()}–${last.getDate()} ${last.getFullYear()}`
    : `${D.MON3[min.getMonth()]} ${min.getDate()} – ${D.MON3[last.getMonth()]} ${last.getDate()}`;
}

const dayItems = (events, tasks, day) => {
  const next = D.addDays(day, 1);
  return {
    events: events.filter(e => e.start < next && (e.end > day || (+e.start === +e.end && e.start >= day))),
    tasks: tasks.filter(t => D.sameDay(t.due, day)),
  };
};

export const eventChip = (e, day) => {
  const h24 = store.settings.h24;
  const continues = !e.allDay && day && !D.sameDay(e.start, day);
  const time = e.allDay ? '' : `<b>${continues ? '…' : D.fmtTime(e.start, h24)}</b>`;
  return `<div class="chip${e.allDay ? ' ad' : ''}" data-uid="${esc(e.uid)}" role="button" tabindex="0" draggable="${e.editable}" style="${paint(e.color)}" title="${esc(e.title)}">${time}${esc(e.title)}</div>`;
};
export const taskChip = t =>
  `<div class="chip task${t.completed ? ' done' : ''}" data-task="${esc(t.uid)}" role="button" tabindex="0" draggable="true" title="${esc(t.title)}">${tick(t)}${esc(t.title)}</div>`;

// One day's events and tasks as a list: the box under the widget, and under the month on phones.
export function dayList(day) {
  const { events, tasks } = dayItems(store.eventsBetween(day, D.addDays(day, 1)), store.tasksBetween(day, D.addDays(day, 1)), day);
  const row = (attr, cls, mark, title, when) => `<button class="dl ${cls}" ${attr}>${mark}<span>${when ? `<b>${when}</b> ` : ''}${esc(title)}</span></button>`;
  return events.map(e => row(`data-uid="${esc(e.uid)}" style="${paint(e.color)}"`, '', '<i class="pip"></i>', e.title, e.allDay ? '' : D.sameDay(e.start, day) ? D.fmtTime(e.start, store.settings.h24) : '…')).join('')
    + tasks.map(t => row(`data-task="${esc(t.uid)}"`, t.completed ? 'done' : 'todo', tick(t), t.title)).join('')
    || '<p class="none">no quests scheduled...</p>';
}
export const dayName = d => D.sameDay(d, new Date()) ? 'TODAY' : `${D.MONTHS[d.getMonth()]} ${d.getDate()}`;

// fit: how many lines a day has room for. selected: phones show that day's list under the grid.
export function monthView(cursor, narrow, fit, selected) {
  const { min, max } = rangeFor('month', cursor);
  const events = store.eventsBetween(min, max), tasks = store.tasksBetween(min, max);
  const ws = store.settings.weekStart;
  const dow = Array.from({ length: 7 }, (_, i) => `<span>${(narrow ? D.DOW1 : D.DOW3)[(i + ws) % 7]}</span>`).join('');
  const today = new Date();
  const weeks = weeksIn(cursor);
  let cells = '';
  for (let i = 0; i < weeks * 7; i++) {
    const day = D.addDays(min, i), k = D.ymd(day);
    const { events: evs, tasks: ts } = dayItems(events, tasks, day);
    const cls = [narrow ? 'day' : 'mcell', day.getMonth() !== cursor.getMonth() && 'other', D.sameDay(day, today) && 'today', narrow && D.sameDay(day, selected) && 'sel'].filter(Boolean).join(' ');
    if (narrow) {
      const pips = [...evs.map(e => e.color), ...ts.filter(t => !t.completed).map(() => '#b388ff')].slice(0, 3);
      cells += `<button class="${cls}" data-mini="${k}" aria-label="${D.fmtDay(day)}, ${evs.length + ts.length} items">${day.getDate()}<span class="pips">${pips.map(c => `<i style="--c:${esc(c)}"></i>`).join('')}</span></button>`;
      continue;
    }
    const all = [...evs.map(e => eventChip(e, day)), ...ts.map(taskChip)];
    const shown = all.length > fit ? all.slice(0, fit - 1) : all;
    cells += `<div class="${cls}" data-date="${k}">
      <button class="mnum" data-goto="${k}" aria-label="${D.fmtDay(day)}">${day.getDate()}</button>
      ${shown.join('')}
      ${all.length > shown.length ? `<button class="more" data-goto="${k}">+${all.length - shown.length} MORE</button>` : ''}
    </div>`;
  }
  if (!narrow) return `<div class="month" style="--weeks:${weeks}"><div class="mdow">${dow}</div><div class="mgrid">${cells}</div></div>`;
  return `<div class="pmonth"><canvas class="scene" data-scene="${cursor.getMonth()}" data-px="3"></canvas>
    <div class="mdow">${dow}</div><div class="days">${cells}</div>
    <div class="events"><div class="ehead"><h3>${dayName(selected)}</h3><button class="btn tiny" data-goto="${D.ymd(selected)}">OPEN DAY</button></div>${dayList(selected)}</div></div>`;
}
export const weeksIn = month => {
  const first = D.startOfWeek(D.startOfMonth(month), store.settings.weekStart);
  return Math.ceil(D.daysBetween(first, D.addMonths(month, 1)) / 7);
};

// Side-by-side columns for overlapping timed events in one day.
function layoutDay(events, day) {
  const dayStart = +day, dayEnd = +D.addDays(day, 1);
  const segs = events.filter(e => !e.allDay).map(e => {
    const s = Math.max(+e.start, dayStart), en = Math.min(+e.end, dayEnd);
    return { ev: e, s: (s - dayStart) / 60000, e: Math.max((en - dayStart) / 60000, (s - dayStart) / 60000 + 20) };
  }).sort((a, b) => a.s - b.s || b.e - a.e);
  let cluster = [], cols = [], clusterEnd = -1;
  const flush = () => { cluster.forEach(g => g.n = cols.length); cluster = []; cols = []; };
  for (const g of segs) {
    if (g.s >= clusterEnd) flush();
    let c = cols.findIndex(end => end <= g.s);
    if (c < 0) { c = cols.length; cols.push(g.e); } else cols[c] = g.e;
    g.col = c;
    cluster.push(g);
    clusterEnd = Math.max(clusterEnd, g.e);
  }
  flush();
  return segs;
}

export function weekView(cursor, mode, narrow) {
  const { min, max } = rangeFor(mode, cursor, narrow);
  const days = [];
  for (let d = min; d < max; d = D.addDays(d, 1)) days.push(d);
  const events = store.eventsBetween(min, max), tasks = store.tasksBetween(min, max);
  const h24 = store.settings.h24;
  const now = new Date();
  const head = days.map(d => `<button class="wday${D.sameDay(d, now) ? ' today' : ''}" data-goto="${D.ymd(d)}">${D.DOW3[d.getDay()]} <b>${d.getDate()}</b></button>`).join('');
  const allDay = days.map(d => {
    const { events: evs, tasks: ts } = dayItems(events, tasks, d);
    return `<div class="adcell" data-date="${D.ymd(d)}">${evs.filter(e => e.allDay).map(e => eventChip(e, d)).join('')}${ts.map(taskChip).join('')}</div>`;
  }).join('');
  const hours = Array.from({ length: 24 }, (_, h) => `<div class="hour"><span>${h ? D.fmtTime(new Date(2000, 0, 1, h), h24) : ''}</span></div>`).join('');
  const cols = days.map(d => {
    const blocks = layoutDay(dayItems(events, [], d).events, d).map(g => {
      const e = g.ev, height = (g.e - g.s) / 60 * HOUR - 2;
      return `<div class="block${e.end < now ? ' past' : ''}" data-uid="${esc(e.uid)}" role="button" tabindex="0" title="${esc(e.title)}" draggable="${e.editable}"
        style="${paint(e.color)};--lines:${Math.max(1, Math.floor((height - (height > 30 ? 24 : 10)) / 12))};top:${g.s / 60 * HOUR}px;height:${height}px;left:calc(${g.col / g.n * 100}% + 1px);width:calc(${100 / g.n}% - 3px)">
        <b>${esc(e.title)}</b>${height > 30 ? `<span>${D.fmtTime(e.start, h24)}–${D.fmtTime(e.end, h24)}</span>` : ''}${height > 56 && e.location ? `<span>${esc(e.location)}</span>` : ''}
      </div>`;
    }).join('');
    const line = D.sameDay(d, now) ? `<div class="now" style="top:${D.minutesOfDay(now) / 60 * HOUR}px"></div>` : '';
    return `<div class="wcol${D.sameDay(d, now) ? ' today' : ''}" data-col="${D.ymd(d)}">${blocks}${line}</div>`;
  }).join('');
  return `<div class="week" style="--n:${days.length};--hour:${HOUR}px">
    <div class="whead"><div class="gutter"></div>${head}</div>
    <div class="wallday"><div class="gutter">ALL<br>DAY</div>${allDay}</div>
    <div class="wscroll"><div class="wbody"><div class="gutter hours">${hours}</div>${cols}</div></div>
  </div>`;
}

function listRows(events, tasks, from, days, emptyText, showToday = true) {
  const h24 = store.settings.h24;
  const today = new Date();
  let html = '';
  for (let i = 0; i < days; i++) {
    const day = D.addDays(from, i);
    const { events: evs, tasks: ts } = dayItems(events, tasks, day);
    if (!evs.length && !ts.length && !(showToday && D.sameDay(day, today))) continue;
    html += `<div class="aday${D.sameDay(day, today) ? ' today' : ''}"><button class="ahead" data-goto="${D.ymd(day)}">${D.sameDay(day, today) ? 'TODAY · ' : ''}${D.fmtDay(day)}</button>`;
    if (!evs.length && !ts.length) html += `<p class="none">no quests scheduled...</p>`;
    html += evs.map(e => `<div class="arow" role="button" tabindex="0" data-uid="${esc(e.uid)}" style="--c:${esc(e.color)}">
        <span class="atime">${e.allDay ? 'ALL DAY' : D.sameDay(e.start, day) ? D.fmtTime(e.start, h24) : '…'}</span>
        <span class="adot"></span>
        <span class="atitle">${esc(e.title)}${e.location ? `<small>${esc(e.location)}</small>` : ''}</span>
        <span class="acal">${esc(e.calName)}</span></div>`).join('');
    html += ts.map(t => `<div class="arow task${t.completed ? ' done' : ''}" role="button" tabindex="0" data-task="${esc(t.uid)}">
        <span class="atime">TASK</span><button class="tick" data-toggle="${esc(t.uid)}" aria-label="${t.completed ? 'mark not done' : 'mark done'}">${tick(t)}</button>
        <span class="atitle">${esc(t.title)}</span><span class="acal">${esc(store.taskList(t.listKey)?.title)}</span></div>`).join('');
    html += '</div>';
  }
  return html || `<p class="none pad">${emptyText}</p>`;
}

export function agendaView(cursor, days) {
  const { min, max } = rangeFor('agenda', cursor, false, days);
  const body = listRows(store.eventsBetween(min, max), store.tasksBetween(min, max), min, days, 'no quests scheduled...');
  return `<div class="agenda">${body}<button class="btn wide" id="moreDays">LOAD 30 MORE DAYS</button></div>`;
}

export function searchView(q, results) {
  if (results === null) return `<div class="agenda"><p class="none pad">searching for "${esc(q)}"...</p></div>`;
  const tasks = store.visibleTasks().filter(t => `${t.title} ${t.notes}`.toLowerCase().includes(q.toLowerCase()));
  const all = [...results, ...tasks.filter(t => t.due)];
  const first = all.length ? D.startOfDay(new Date(Math.min(...all.map(x => +(x.start || x.due))))) : new Date();
  const last = all.length ? Math.max(...all.map(x => +(x.end || x.due))) : +first;
  const days = Math.min(800, D.daysBetween(first, new Date(last)) + 1);
  const undated = tasks.filter(t => !t.due);
  return `<div class="agenda"><h3 class="shead">${results.length + tasks.length} RESULTS FOR "${esc(q)}"</h3>
    ${results.length || tasks.some(t => t.due) ? listRows(results, tasks.filter(t => t.due), first, days, '', false) : ''}
    ${undated.length ? `<div class="aday"><div class="ahead">NO DATE</div>${undated.map(t => `<div class="arow task" role="button" tabindex="0" data-task="${esc(t.uid)}"><span class="atime">TASK</span><span></span><span class="atitle">${esc(t.title)}</span></div>`).join('')}</div>` : ''}
    ${!results.length && !tasks.length ? '<p class="none pad">nothing found...</p>' : ''}</div>`;
}
