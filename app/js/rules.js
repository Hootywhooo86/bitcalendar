// Editing repeat rules: moving a series to other days, and ending one partway so the rest can change.
import * as D from './dates.js';
import { expand, parseRule } from './recur.js';

const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const strip = (rule, ...keys) => rule.replace(/^RRULE:/i, '').split(';').filter(p => p && !keys.includes(p.split('=')[0].toUpperCase())).join(';');
const swap = (rule, key, value) => rule.split(';').map(p => p.toUpperCase().startsWith(`${key}=`) ? `${key}=${value}` : p).join(';');

// The same rule after its first day moves from → to. "Every MO" dragged to Tuesday becomes "every TU".
export function shiftRule(rule, from, to) {
  const days = D.daysBetween(from, to);
  if (!rule || !days) return rule;
  const r = parseRule(rule);
  if (r.freq === 'WEEKLY' && r.byday.length) {
    return swap(rule, 'BYDAY', r.byday.map(b => DAYS[((b.dow + days) % 7 + 7) % 7]).join(','));
  }
  let out = rule;
  if (r.freq === 'YEARLY' && r.bymonth.length === 1) out = swap(out, 'BYMONTH', to.getMonth() + 1);
  if (r.bymonthday.length === 1) out = swap(out, 'BYMONTHDAY', r.bymonthday[0] < 0 && D.addDays(to, 1).getDate() === 1 ? -1 : to.getDate());
  if (r.byday.length === 1 && r.byday[0].n) {
    const last = r.byday[0].n < 0 && D.addDays(to, 7).getMonth() !== to.getMonth();
    out = swap(out, 'BYDAY', `${last ? -1 : Math.ceil(to.getDate() / 7)}${DAYS[to.getDay()]}`);
  }
  return out;
}

// Skipped days follow the series when it moves.
export const shiftDays = (list, from, to) => {
  const days = D.daysBetween(from, to);
  return days ? (list || []).map(s => D.ymd(D.addDays(D.parseYmd(s), days))) : list || [];
};

// Cuts a series at one occurrence: {before, after} rules. ev: as expand() takes it. occ: that
// occurrence's start. day: its YYYY-MM-DD in the event's own zone. before is null when it's the first.
export function splitRule(ev, occ, day) {
  const r = parseRule(ev.rrule);
  const earlier = expand({ ...ev, exdates: [] }, D.addDays(ev.start, -2), occ, 100000).filter(o => o.start < occ).length;
  const base = strip(ev.rrule, 'COUNT', 'UNTIL');
  const until = ev.allDay
    ? D.ymd(D.addDays(D.parseYmd(day), -1)).replaceAll('-', '')
    : new Date(+occ - 1000).toISOString().replace(/[-:]|\.\d+/g, '');
  return {
    before: earlier ? `${base};UNTIL=${until}` : null,
    after: r.count ? `${base};COUNT=${Math.max(1, r.count - earlier)}` : strip(ev.rrule),
  };
}

// Where a series starts and ends once one of its occurrences (orig) has been changed to draft.
export function moveSeries(first, orig, draft) {
  const day = D.addDays(D.startOfDay(first), D.daysBetween(orig.start, draft.start));
  if (draft.allDay) return { start: day, end: D.addDays(day, D.daysBetween(draft.start, draft.end)) };
  const start = D.withTime(day, D.minutesOfDay(draft.start));
  return { start, end: new Date(+start + (draft.end - draft.start)) };
}
