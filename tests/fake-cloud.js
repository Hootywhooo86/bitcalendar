// Stands in for app/js/cloud.js in tests: the same functions over arrays in window.DB.
const DB = window.DB = window.DB || { bitcal_calendars: [], bitcal_events: [], bitcal_tasks: [], fail: null, wait: 0 };
let n = 0, me = null, tell = () => {};
const go = async (name, fn) => {
  if (DB.fail?.(name)) throw new Error('network down');
  const answer = structuredClone(fn()); // as it was when asked; a slow answer can be out of date
  if (DB.wait) await new Promise(r => setTimeout(r, DB.wait));
  return answer;
};
const add = (t, defaults) => row => go(`insert ${t}`, () => { const r = { id: `r${++n}`, ...defaults, ...structuredClone(row) }; DB[t].push(r); return r; });
const upd = t => (id, p) => go(`update ${t}`, () => Object.assign(DB[t].find(r => r.id === id), structuredClone(p)));
const del = t => id => go(`delete ${t}`, () => { DB[t] = DB[t].filter(r => r.id !== id); return null; });
export const usesClerk = false, configured = true, isMissingDb = () => false;
export const user = async () => me = window.START_USER || null;
export const onAuth = fn => { tell = fn; };
export const signIn = async email => { me = { id: 'u1', email }; tell('SIGNED_IN', me); };
export const signOut = async () => { me = null; tell('SIGNED_OUT', null); };
export const listCalendars = () => go('list calendars', () => DB.bitcal_calendars);
export const insertCalendar = add('bitcal_calendars', { hidden: false, ext: null, default_reminder: null });
export const updateCalendar = upd('bitcal_calendars'), deleteCalendar = del('bitcal_calendars');
export const eventsInRange = () => go('list events', () => DB.bitcal_events);
export const searchEvents = q => go('search', () => DB.bitcal_events.filter(e => e.title.toLowerCase().includes(q)));
export const getEvent = id => go('get event', () => DB.bitcal_events.find(e => e.id === id));
export const insertEvent = add('bitcal_events', { exdates: [], ext: null, attendees: null }), updateEvent = upd('bitcal_events'), deleteEvent = del('bitcal_events');
export const listTasks = () => go('list tasks', () => DB.bitcal_tasks);
export const insertTask = add('bitcal_tasks', { ext_id: null }), updateTask = upd('bitcal_tasks'), deleteTask = del('bitcal_tasks');
export const mirror = async () => {}, mirrorTasks = async () => {}, vapidPublic = async () => null, savePush = async () => {}, removePush = async () => {};
export const logFamily = () => {}, subscribe = () => () => {};
