import './styles.css';
import { STORAGE_KEY, calendarDates, checkIn, dayKey, streaks, undoCheckIn } from './model.mjs';
import { createSheetHistory } from './sheets.mjs';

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
const dateLabel = new Intl.DateTimeFormat(undefined, { calendar: 'gregory', weekday: 'short', month: 'short', day: 'numeric' });
const monthLabel = new Intl.DateTimeFormat(undefined, { calendar: 'gregory', month: 'long', year: 'numeric' });
const fullDate = new Intl.DateTimeFormat(undefined, { calendar: 'gregory', month: 'long', day: 'numeric', year: 'numeric' });
const goalDialog = find('#goal-dialog');
const calendarDialog = find('#calendar-dialog');
const form = find('#goal-form');
const input = find('#goal-name');
const storageError = find('#storage-error');
const formError = find('#form-error');
const sheets = createSheetHistory(window.history, renderSheet);
let goals = [];
let today = dayKey(new Date());
let calendarGoal;
let calendarMonth;

function readGoals() {
  const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
  if (!Array.isArray(stored) || stored.some(goal =>
    typeof goal?.id !== 'string' || typeof goal.name !== 'string' || !Array.isArray(goal.days))) {
    throw new Error('Invalid saved goals');
  }
  return stored;
}

function loadGoals() {
  try {
    goals = readGoals();
  } catch {
    showError(storageError, 'Your saved goals couldn’t be read. Check that Chrome allows storage for this site.');
    return;
  }
  showError(storageError, '');
  renderGoals();
}

function showError(element, message) {
  element.textContent = message;
  element.hidden = !message;
}

function save(mutate, error) {
  let next;
  try {
    next = mutate(readGoals());
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    showError(error, 'Couldn’t save on this device. Check your browser storage and try again.');
    return false;
  }
  showError(error, '');
  showError(storageError, '');
  goals = next;
  renderGoals();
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
  const active = document.activeElement;
  const focusedCard = active?.closest('[data-goal-id]');
  const focusedButton = ['.history', '.delete-goal', '.check-in'].find(selector => active?.matches(selector));
  let nextFocus;
  list.replaceChildren();
  for (const goal of goals) {
    const fragment = find('#goal-card').content.cloneNode(true);
    const card = fragment.firstElementChild;
    card.dataset.goalId = goal.id;
    if (goal.id === focusedCard?.dataset.goalId && focusedButton) nextFocus = card.querySelector(focusedButton);
    const history = card.querySelector('.history');
    const remove = card.querySelector('.delete-goal');
    card.querySelector('h3').textContent = goal.name;
    history.setAttribute('aria-label', `Calendar: ${goal.name}`);
    history.addEventListener('click', () => sheets.open({ kind: 'calendar', goalId: goal.id }));
    remove.setAttribute('aria-label', `Delete goal: ${goal.name}`);
    remove.addEventListener('click', () => {
      if (!window.confirm(`Delete “${goal.name}” and all its check-ins?`)) return;
      save(stored => stored.filter(item => item.id !== goal.id), storageError);
    });
    card.querySelector('.check-in').addEventListener('click', () => {
      refreshToday();
      const mutate = card.querySelector('.check-in').classList.contains('is-checked') ? undoCheckIn : checkIn;
      save(stored => stored.map(item => item.id === goal.id ? mutate(item, today) : item), storageError);
    });
    drawIcons(fragment);
    updateCard(card, goal);
    list.append(fragment);
  }
  updateProgress();
  if (focusedCard) (nextFocus ?? find('#add-goal')).focus();
  if (calendarDialog.open) renderCalendar();
}

function renderCalendar() {
  const goal = goals.find(item => item.id === calendarGoal);
  if (!goal) {
    sheets.close();
    find('#add-goal').focus();
    return;
  }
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

function renderSheet(sheet) {
  if (sheet?.kind === 'goal') {
    if (calendarDialog.open) calendarDialog.close();
    if (!goalDialog.open) {
      form.reset();
      showError(formError, '');
      goalDialog.showModal();
    }
    return;
  }
  if (sheet?.kind === 'calendar' && goals.some(goal => goal.id === sheet.goalId)) {
    if (goalDialog.open) goalDialog.close();
    if (calendarDialog.open && calendarGoal === sheet.goalId) return;
    calendarGoal = sheet.goalId;
    const now = new Date();
    calendarMonth = new Date(now.getFullYear(), now.getMonth(), 1, 12);
    renderCalendar();
    if (!calendarDialog.open) calendarDialog.showModal();
    return;
  }
  if (goalDialog.open) goalDialog.close();
  if (calendarDialog.open) calendarDialog.close();
  return false;
}

for (const selector of ['#add-goal', '#first-goal']) {
  find(selector).addEventListener('click', () => sheets.open({ kind: 'goal' }));
}
for (const button of document.querySelectorAll('[data-close]')) {
  button.addEventListener('click', sheets.close);
}
for (const dialog of [goalDialog, calendarDialog]) {
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    sheets.close();
  });
  let pressedBackdrop = false;
  dialog.addEventListener('pointerdown', event => {
    pressedBackdrop = event.target === dialog;
  });
  dialog.addEventListener('click', event => {
    if (pressedBackdrop && event.target === dialog) sheets.close();
    pressedBackdrop = false;
  });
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
  const goal = { id: crypto.randomUUID(), name, days: [] };
  if (save(stored => [...stored, goal], formError)) {
    window.addEventListener('popstate', () => {
      requestAnimationFrame(() => {
        const card = find(`[data-goal-id="${goal.id}"]`);
        if (!card) return;
        card.scrollIntoView({ block: 'nearest' });
        card.querySelector('.check-in').focus({ preventScroll: true });
      });
    }, { once: true });
    sheets.close();
    refreshToday();
  }
});

drawIcons(document);
renderDate(new Date());
loadGoals();
sheets.sync();
window.addEventListener('popstate', sheets.sync);
window.addEventListener('storage', event => {
  if (event.storageArea === localStorage && (event.key === STORAGE_KEY || event.key === null)) loadGoals();
});
document.addEventListener('visibilitychange', refreshToday);
window.addEventListener('focus', refreshToday);
window.setInterval(refreshToday, 1000 * 15);

const viewport = window.visualViewport;
if (viewport) {
  const landscapePhone = window.matchMedia('(min-width: 540px) and (pointer: coarse)');
  const inputFocused = () => document.activeElement === input;
  const syncKeyboardRow = () => {
    const pinned = goalDialog.classList.contains('keyboard-row');
    const compact = goalDialog.open && (inputFocused() || pinned) && landscapePhone.matches && viewport.height <= 150;
    goalDialog.classList.toggle('keyboard-row', compact);
    if (compact) {
      goalDialog.style.setProperty('--keyboard-top', `${viewport.offsetTop}px`);
      goalDialog.style.setProperty('--keyboard-left', `${viewport.offsetLeft}px`);
      goalDialog.style.setProperty('--keyboard-height', `${viewport.height}px`);
      goalDialog.style.setProperty('--keyboard-width', `${viewport.width}px`);
    }
    return compact;
  };

  input.addEventListener('focus', syncKeyboardRow);
  goalDialog.addEventListener('close', syncKeyboardRow);
  viewport.addEventListener('scroll', syncKeyboardRow);
  viewport.addEventListener('resize', () => {
    if (!syncKeyboardRow() && goalDialog.open && inputFocused()) input.scrollIntoView({ block: 'nearest' });
  });
  form.querySelector('[type="submit"]').addEventListener('pointerdown', event => {
    if (goalDialog.classList.contains('keyboard-row') && inputFocused()) event.preventDefault();
  });
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
