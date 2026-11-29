import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSheetHistory } from './sheets.mjs';

function setup() {
  const original = { prior: true };
  const entries = [original];
  const views = [];
  const history = {
    state: original,
    pushState(state) {
      entries.push(state);
      this.state = state;
    },
    back() {
      entries.pop();
      this.state = entries.at(-1);
    },
  };
  const sheets = createSheetHistory(history, sheet => views.push(sheet));
  return { entries, history, original, sheets, views };
}

test('opening a sheet adds one entry; browser Back closes it without losing the app entry', () => {
  const { entries, history, original, sheets, views } = setup();
  const calendar = { kind: 'calendar', goalId: 'read' };
  sheets.open(calendar);
  sheets.open({ kind: 'goal' });
  assert.deepEqual(entries, [original, { ...original, streakSheet: calendar }]);
  assert.deepEqual(views, [calendar]);
  history.back();
  sheets.sync();
  assert.deepEqual(views, [calendar, null]);
  assert.deepEqual(entries, [original]);
});

test('closing the sheet consumes its entry and cannot double-pop the app', () => {
  const { entries, original, sheets, views } = setup();
  const goal = { kind: 'goal' };
  sheets.open(goal);
  sheets.close();
  sheets.close();
  assert.deepEqual(views, [goal, null]);
  assert.deepEqual(entries, [original]);
});
