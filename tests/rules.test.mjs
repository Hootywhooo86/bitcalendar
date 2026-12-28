// Repeat rules: moving a series and cutting one in two. Run: npm test
process.env.TZ = 'America/New_York';
import assert from 'node:assert/strict';
import test from 'node:test';
const { shiftRule, shiftDays, splitRule, moveSeries } = await import('../app/js/rules.js');
const { expand } = await import('../app/js/recur.js');
const day = (y, m, d, h = 0) => new Date(y, m - 1, d, h);
const ymds = l => l.map(o => o.start.toLocaleDateString('en-CA'));

test('a weekly rule follows the day it is dragged to', () => {
  assert.equal(shiftRule('FREQ=WEEKLY;BYDAY=MO', day(2026, 12, 7), day(2026, 12, 8)), 'FREQ=WEEKLY;BYDAY=TU');
  assert.equal(shiftRule('FREQ=WEEKLY;BYDAY=MO,WE', day(2026, 12, 7), day(2026, 12, 6)), 'FREQ=WEEKLY;BYDAY=SU,TU');
  assert.equal(shiftRule('FREQ=WEEKLY;BYDAY=MO', day(2026, 12, 7, 9), day(2026, 12, 7, 15)), 'FREQ=WEEKLY;BYDAY=MO');
});
test('monthly rules follow too', () => {
  assert.equal(shiftRule('FREQ=MONTHLY;BYDAY=2TU', day(2026, 12, 8), day(2026, 12, 16)), 'FREQ=MONTHLY;BYDAY=3WE');
  assert.equal(shiftRule('FREQ=MONTHLY;BYDAY=-1FR', day(2026, 12, 25), day(2026, 12, 31)), 'FREQ=MONTHLY;BYDAY=-1TH');
  assert.equal(shiftRule('FREQ=MONTHLY;BYMONTHDAY=5', day(2026, 12, 5), day(2026, 12, 9)), 'FREQ=MONTHLY;BYMONTHDAY=9');
});
test('skipped days move along', () => assert.deepEqual(shiftDays(['2026-12-14'], day(2026, 12, 7), day(2026, 12, 8)), ['2026-12-15']));

for (const allDay of [false, true]) test(`cutting a counted series keeps every occurrence once (${allDay ? 'all-day' : 'timed'})`, () => {
  const utc = d => new Date(Date.UTC(2026, 10, d));
  const ev = { start: allDay ? utc(2) : day(2026, 11, 2, 9), end: allDay ? utc(3) : day(2026, 11, 2, 10), allDay, tz: 'America/New_York', rrule: 'FREQ=WEEKLY;COUNT=6', exdates: [] };
  const all = expand(ev, day(2026, 10, 1), day(2027, 3, 1));
  assert.equal(all.length, 6);
  const { before, after } = splitRule(ev, all[2].start, '2026-11-16');
  const first = expand({ ...ev, rrule: before }, day(2026, 10, 1), day(2027, 3, 1));
  const rest = expand({ ...ev, start: allDay ? utc(16) : all[2].start, end: allDay ? utc(17) : all[2].end, rrule: after }, day(2026, 10, 1), day(2027, 3, 1));
  assert.deepEqual([...ymds(first), ...ymds(rest)], ymds(all));
  assert.equal(splitRule(ev, all[0].start, '2026-11-02').before, null);
});
test('moving a series across a clock change keeps the time of day', () => {
  const orig = { start: day(2026, 11, 9, 9), end: day(2026, 11, 9, 10) };
  const r = moveSeries(day(2026, 10, 26, 9), orig, { start: day(2026, 11, 10, 11), end: day(2026, 11, 10, 12), allDay: false });
  assert.equal(r.start.toString(), day(2026, 10, 27, 11).toString());
  assert.equal(r.end - r.start, 3600000);
});
