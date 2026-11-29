import './styles.css';
import { STORAGE_KEY, calendarDates, checkIn, dayKey, streaks, undoCheckIn } from './model.mjs';

const icons = {
  mark: '<path d="M4 16 10 10l4 4 6-8M15 6h5v5"/>',
  spark: '<path d="M12 2v20M2 12h20M5 5l14 14M5 19 19 5"/>',
  seed: '<path d="M12 22v-9m0 4C6 17 3 13 3 8c5 0 9 3 9 9Zm0-3c0-6 3-10 9-11 0 6-3 10-9 11Z"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4m-4 4v2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  left: '<path d="m15 6-6 6 6 6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-12 5h1m4 0h1"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  flame: '<path d="M12 22a7 7 0 0 0 7-7c0-4-2-7-5-10 0 3-1 4-2 5-1-3-2-5-4-8 0 6-3 8-3 13a7 7 0 0 0 7 7Z"/>',
  trophy: '<path d="M8 3h8v7a4 4 0 0 1-8 0V3Zm0 2H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 3v5m-4 2h8"/>',
};

const find = selector => document.querySelector(selector);
const dateLabel = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const monthLabel = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });
const fullDate = new Intl.DateTimeFormat(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
const goalDialog = find('#goal-dialog');
const calendarDialog = find('#calendar-dialog');
const form = find('#goal-form');
const input = find('#goal-name');
const storageError = find('#storage-error');
const formError = find('#form-error');
let goals = [];
let canReadStorage = true;
let today = dayKey(new Date());
let calendarGoal;
let calendarMonth;

try {
  const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
  if (!Array.isArray(stored) || stored.some(goal =>
    typeof goal?.id !== 'string' || typeof goal.name !== 'string' || !Array.isArray(goal.days))) {
    throw new Error('Invalid saved goals');
  }
  goals = stored;
} catch {
  canReadStorage = false;
  showError(storageError, 'Your saved goals couldn’t be read. Check that Chrome allows storage for this site.');
}

function showError(element, message) {
  element.textContent = message;
  element.hidden = !message;
}

function save(next, error) {
  try {
    if (!canReadStorage) throw new Error('Saved goals unavailable');
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    showError(error, 'Couldn’t save on this device. Check your browser storage and try again.');
    return false;
  }
  showError(error, '');
  goals = next;
  return true;
}

function drawIcons(root) {
  for (const element of root.querySelectorAll('[data-icon]')) {
    element.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[element.dataset.icon]}</svg>`;
  }
}

function updateCard(card, goal) {
  const { current, best } = streaks(goal.days, today);
  const checked = goal.days.includes(today);
  const button = card.querySelector('.check-in');
  card.querySelector('[data-current]').textContent = current;
  card.querySelector('[data-current-unit]').textContent = current === 1 ? 'day' : 'days';
  card.querySelector('[data-best]').textContent = best;
  card.querySelector('[data-best-unit]').textContent = best === 1 ? 'day' : 'days';
  card.querySelector('[data-check-label]').textContent = checked ? 'Checked in today' : 'Check in today';
  button.setAttribute('aria-label', `${checked ? 'Checked in today' : 'Check in today'}: ${goal.name}`);
  button.classList.toggle('is-checked', checked);
  button.querySelector('.undo-hint').hidden = !checked;
  if (checked) button.setAttribute('aria-description', 'Activate again to undo');
  else button.removeAttribute('aria-description');
}

function updateProgress() {
  const progress = find('#progress');
  const count = goals.filter(goal => goal.days.includes(today)).length;
  progress.hidden = !goals.length;
  progress.textContent = `${count} of ${goals.length} checked in today`;
}

function renderGoals() {
  find('#empty').hidden = Boolean(goals.length);
  const list = find('#goals');
  list.replaceChildren();
  for (const goal of goals) {
    const fragment = find('#goal-card').content.cloneNode(true);
    const card = fragment.firstElementChild;
    const history = card.querySelector('.history');
    const remove = card.querySelector('.delete-goal');
    card.querySelector('h3').textContent = goal.name;
    history.setAttribute('aria-label', `Calendar: ${goal.name}`);
    history.addEventListener('click', () => {
      calendarGoal = goal.id;
      const now = new Date();
      calendarMonth = new Date(now.getFullYear(), now.getMonth(), 1, 12);
      renderCalendar();
      calendarDialog.showModal();
    });
    remove.setAttribute('aria-label', `Delete goal: ${goal.name}`);
    remove.addEventListener('click', () => {
      if (!window.confirm(`Delete “${goal.name}” and all its check-ins?`)) return;
      if (!save(goals.filter(item => item.id !== goal.id), storageError)) return;
      const neighbor = card.nextElementSibling ?? card.previousElementSibling;
      card.remove();
      find('#empty').hidden = Boolean(goals.length);
      updateProgress();
      (neighbor?.querySelector('.delete-goal') ?? find('#add-goal')).focus();
    });
    card.querySelector('.check-in').addEventListener('click', () => {
      refreshToday();
      const latest = goals.find(item => item.id === goal.id);
      const next = latest.days.includes(today) ? undoCheckIn(latest, today) : checkIn(latest, today);
      if (save(goals.map(item => item === latest ? next : item), storageError)) {
        updateCard(card, next);
        updateProgress();
      }
    });
    drawIcons(fragment);
    updateCard(card, goal);
    list.append(fragment);
  }
  updateProgress();
}

function renderCalendar() {
  const goal = goals.find(item => item.id === calendarGoal);
  const year = calendarMonth.getFullYear();
  const month = calendarMonth.getMonth();
  const dates = calendarDates(year, month);
  find('#calendar-title').textContent = goal.name;
  find('#month-label').textContent = monthLabel.format(calendarMonth);
  find('#next-month').disabled = dayKey(calendarMonth).slice(0, 7) >= today.slice(0, 7);
  const rows = document.createDocumentFragment();
  const checkedDays = new Set(goal.days);
  for (let start = 0; start < dates.length; start += 7) {
    const row = rows.appendChild(document.createElement('tr'));
    for (let i = start; i < start + 7; i++) {
      const cell = row.insertCell();
      const key = dates[i];
      if (!key) continue;
      const date = document.createElement('time');
      const number = Number(key.slice(-2));
      const checked = checkedDays.has(key) && key <= today;
      date.dateTime = key;
      date.classList.toggle('checked', checked);
      date.classList.toggle('is-today', key === today);
      date.classList.toggle('future', key > today);
      date.textContent = number;
      date.setAttribute('aria-label', `${fullDate.format(new Date(year, month, number, 12))}${key === today ? ', today' : ''}${checked ? ', checked in' : ''}`);
      cell.append(date);
    }
  }
  find('#calendar-days').replaceChildren(rows);
}

function renderDate(now) {
  const date = find('#today');
  date.dateTime = today;
  date.textContent = dateLabel.format(now);
}

function refreshToday() {
  const now = new Date();
  const next = dayKey(now);
  if (next === today) return;
  today = next;
  renderDate(now);
  for (const [index, card] of Array.from(find('#goals').children).entries()) updateCard(card, goals[index]);
  updateProgress();
  if (calendarDialog.open) {
    if (dayKey(calendarMonth).slice(0, 7) > today.slice(0, 7)) {
      calendarMonth = new Date(now.getFullYear(), now.getMonth(), 1, 12);
    }
    renderCalendar();
  }
}

function openGoalForm() {
  form.reset();
  showError(formError, '');
  goalDialog.showModal();
}

find('#add-goal').addEventListener('click', openGoalForm);
find('#first-goal').addEventListener('click', openGoalForm);
for (const button of document.querySelectorAll('[data-close]')) {
  button.addEventListener('click', () => button.closest('dialog').close());
}
for (const [selector, offset] of [['#prev-month', -1], ['#next-month', 1]]) {
  find(selector).addEventListener('click', () => {
    calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + offset, 1, 12);
    renderCalendar();
  });
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const name = input.value.trim();
  if (!name) {
    showError(formError, 'Enter a goal name.');
    input.focus();
    return;
  }
  if (save([...goals, { id: crypto.randomUUID(), name, days: [] }], formError)) {
    goalDialog.close();
    refreshToday();
    renderGoals();
    find('#goals').lastElementChild.querySelector('.check-in').focus();
  }
});

drawIcons(document);
renderDate(new Date());
renderGoals();
document.addEventListener('visibilitychange', refreshToday);
window.addEventListener('focus', refreshToday);
window.setInterval(refreshToday, 1000 * 15);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
