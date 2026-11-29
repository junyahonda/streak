import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calendarDates, checkIn, dayKey, offsetDay, streaks, undoCheckIn } from './model.mjs';

test('days use local dates and roll across years and leap days', () => {
  assert.equal(dayKey(new Date(2025, 0, 1, 0, 1)), '2025-01-01');
  assert.equal(offsetDay('2025-01-01', -1), '2024-12-31');
  assert.equal(offsetDay('2024-02-28', 1), '2024-02-29');
  assert.equal(offsetDay('2025-03-09', 1), '2025-03-10');
});

test('a goal can be checked in only once per day', () => {
  const initial = { name: 'Read', days: [] };
  const checked = checkIn(initial, '2025-01-01');
  assert.deepEqual(initial.days, []);
  assert.deepEqual(checked.days, ['2025-01-01']);
  assert.equal(checkIn(checked, '2025-01-01'), checked);
});

test('undo removes only today and recalculates current and best streaks', () => {
  const goal = { name: 'Read', days: ['2024-12-30', '2024-12-31', '2025-01-01'] };
  const undone = undoCheckIn(goal, '2025-01-01');
  assert.deepEqual(undone.days, ['2024-12-30', '2024-12-31']);
  assert.deepEqual(streaks(undone.days, '2025-01-01'), { current: 2, best: 2 });
  assert.deepEqual(checkIn(undone, '2025-01-01'), goal);
  assert.equal(goal.days.length, 3);
});

test('a current streak survives until the day after a missed day', () => {
  const days = ['2024-12-31', '2025-01-01', '2024-12-30', '2025-01-04', '2025-01-04'];
  assert.deepEqual(streaks(days, '2025-01-01'), { current: 3, best: 3 });
  assert.deepEqual(streaks(days, '2025-01-02'), { current: 3, best: 3 });
  assert.deepEqual(streaks(days, '2025-01-03'), { current: 0, best: 3 });
  assert.deepEqual(streaks(days, '2025-01-04'), { current: 1, best: 3 });
  assert.deepEqual(streaks([], '2025-01-04'), { current: 0, best: 0 });
});

test('calendar aligns to Monday and uses the full month length', () => {
  const dates = calendarDates(2024, 1);
  assert.deepEqual(dates.slice(0, 4), [null, null, null, '2024-02-01']);
  assert.equal(dates.length, 32);
  assert.equal(dates.at(-1), '2024-02-29');
});
