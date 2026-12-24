// node lib/dates.check.mjs
import assert from 'node:assert';
import { dayLabel, listLabel, nextMidnight, timeLabel } from './dates.ts';

const now = Date.parse('2026-01-02T00:10:00+05:45'); // just after midnight in Nepal, still Jan 1 in UTC
const at = (s) => Date.parse(`${s}+05:45`);
assert.equal(dayLabel(now, now), 'Today');
assert.equal(dayLabel(at('2026-01-01T23:59:00'), now), 'Yesterday');
assert.equal(dayLabel(at('2025-12-31T12:00:00'), now), 'Wed, Dec 31, 2025');
assert.equal(dayLabel(at('2026-01-02T12:00:00'), at('2026-01-09T12:00:00')), 'Fri, Jan 2');
assert.equal(timeLabel(at('2026-01-01T14:05:00')), '2:05 PM');
assert.equal(listLabel(at('2026-01-02T00:01:00'), now), '12:01 AM');
assert.equal(listLabel(at('2026-01-01T23:59:00'), now), 'Yesterday');
assert.equal(nextMidnight(now), at('2026-01-03T00:00:00'));
console.log('dates ok');
