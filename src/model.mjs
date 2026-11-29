export const STORAGE_KEY = 'streak:v1';

export function dayKey(date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(value => String(value).padStart(2, '0')).join('-');
}

export function offsetDay(key, offset) {
  const [year, month, day] = key.split('-').map(Number);
  return dayKey(new Date(year, month - 1, day + offset, 12));
}

export function checkIn(goal, today) {
  return goal.days.includes(today) ? goal : { ...goal, days: [...goal.days, today] };
}

export function undoCheckIn(goal, today) {
  return { ...goal, days: goal.days.filter(day => day !== today) };
}

export function streaks(days, today) {
  const sorted = [...new Set(days)].filter(day => day <= today).sort();
  let previous;
  let run = 0;
  let best = 0;
  for (const day of sorted) {
    run = previous && offsetDay(previous, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return { current: previous === today || previous === offsetDay(today, -1) ? run : 0, best };
}

export function calendarDates(year, month) {
  const first = new Date(year, month, 1, 12);
  const blanks = (first.getDay() + 6) % 7;
  const size = new Date(year, month + 1, 0, 12).getDate();
  return [...Array(blanks).fill(null), ...Array.from({ length: size }, (_, i) =>
    dayKey(new Date(year, month, i + 1, 12)))];
}
