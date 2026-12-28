// The "ON THIS DEVICE" calendar: events and tasks kept in this browser's localStorage.
import { addDays, parseYmd, startOfDay, ymd, withTime } from './dates.js';
import { expand } from './recur.js';

const KEY = 'bitcal.local.v1';
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return seed();
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} }

// First launch gets the same squares the landing page mock shows, so the grid isn't empty.
function seed() {
  const today = startOfDay(new Date());
  const sat = addDays(today, (6 - today.getDay() + 7) % 7);
  const ev = (title, day, from, to, extra = {}) => ({
    id: newId(), title, start: withTime(day, from).toISOString(), end: withTime(day, to).toISOString(),
    allDay: false, location: '', description: '', colorId: null, rrule: null, exdates: [], reminder: 10, seed: true, ...extra,
  });
  return {
    events: [
      ev('Morning quest: log workout', today, 7 * 60, 8 * 60, { rrule: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR' }),
      ev("Birthday dinner @ Nana's", sat, 17 * 60, 19 * 60, { location: "Nana's" }),
    ],
    tasks: [{ id: newId(), title: 'Call mom back', notes: '', due: ymd(today), completed: false, seed: true }],
  };
}

let db = load();
save();

const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
const utcDay = d => new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
// A stored event the way recur.js wants it (all-day events count in UTC days there).
export function forRule(e) {
  const start = new Date(e.start), end = new Date(e.end);
  return { start: e.allDay ? utcDay(start) : start, end: e.allDay ? utcDay(end) : end, allDay: e.allDay, tz: TZ, rrule: e.rrule, exdates: e.exdates };
}

export function listEvents(cal, min, max) {
  const out = [];
  for (const e of db.events) {
    for (const { start: s, end: en } of expand(forRule(e), min, max)) {
      const id = e.rrule ? `${e.id}::${ymd(s)}` : e.id;
      out.push({
        uid: `${cal.key}|${id}`, id, calKey: cal.key, title: e.title || '(no title)', start: s, end: en,
        allDay: e.allDay, day: ymd(s), location: e.location, description: e.description, colorId: e.colorId,
        seriesId: e.rrule ? e.id : null, rrule: e.rrule, reminder: e.reminder, editable: true,
      });
    }
  }
  return out;
}

export function search(cal, q) {
  const now = new Date();
  return listEvents(cal, addDays(now, -365), addDays(now, 365))
    .filter(e => `${e.title} ${e.location} ${e.description}`.toLowerCase().includes(q));
}

export const getSeries = id => db.events.find(e => e.id === id);

// Fields the draft leaves undefined stay as they are.
function fromDraft(d) {
  const f = {
    title: d.title, start: d.start.toISOString(), end: d.end.toISOString(), allDay: d.allDay,
    location: d.location || '', description: d.description || '', colorId: d.colorId || null,
  };
  if (d.reminder !== undefined) f.reminder = d.reminder === 'default' ? 10 : d.reminder;
  return f;
}

export function insertEvent(draft) {
  const e = { id: newId(), exdates: draft.exdates || [], rrule: draft.rrule || null, reminder: null, ...fromDraft(draft) };
  db.events.push(e); save();
  return e.id;
}

// Rewrites a whole stored event (a series when it repeats).
export function updateSeries(id, draft) {
  const e = getSeries(id);
  if (!e) throw new Error('Event not found');
  Object.assign(e, fromDraft(draft), { seed: false }); // edited samples count as the person's own
  if (draft.rrule !== undefined) e.rrule = draft.rrule || null;
  if (draft.exdates) e.exdates = draft.exdates;
  save();
}

// Ends a series early (its later days are gone or live on as another event).
export function setRule(id, rrule) { const e = getSeries(id); if (e) { e.rrule = rrule; e.seed = false; save(); } }

export function removeSeries(id) { db.events = db.events.filter(e => e.id !== id); save(); }

export function skipOccurrence(id, day) {
  const e = getSeries(id);
  if (e) { e.exdates = [...(e.exdates || []), ymd(day)]; save(); }
}

// Tasks: one list, "MY QUESTS".
export const taskLists = () => [{ id: 'quests', title: 'MY QUESTS' }];
export const listTasks = () => db.tasks.map(t => ({ ...t, listId: 'quests', due: t.due ? parseYmd(t.due) : null }));
const taskFields = d => ({ title: d.title, notes: d.notes || '', due: d.due ? ymd(d.due) : null, completed: !!d.completed });
export function insertTask(draft) { db.tasks.push({ id: newId(), ...taskFields(draft) }); save(); }
export function updateTask(id, draft) {
  const t = db.tasks.find(x => x.id === id);
  if (t) { Object.assign(t, taskFields(draft), { seed: false }); save(); }
}
export function deleteTask(id) { db.tasks = db.tasks.filter(t => t.id !== id); save(); }

// What the person added themselves (not the first-launch samples), for moving into their account.
export const ownData = () => ({ events: db.events.filter(e => !e.seed), tasks: db.tasks.filter(t => !t.seed) });

export function wipe() { localStorage.removeItem(KEY); db = { events: [], tasks: [] }; save(); }
