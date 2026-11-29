export function createSheetHistory(history, render) {
  let closing = false;

  function open(sheet) {
    if (history.state?.streakSheet) return;
    history.pushState({ ...history.state, streakSheet: sheet }, '');
    sync();
  }

  function close() {
    if (closing || !history.state?.streakSheet) return;
    closing = true;
    render(null);
    history.back();
  }

  function sync() {
    closing = false;
    const sheet = history.state?.streakSheet ?? null;
    if (render(sheet) === false && sheet) close();
  }

  return { open, close, sync };
}
