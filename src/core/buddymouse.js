// The desktop buddy's window lets clicks through, except over him. To know when the cursor is over him we look where it is.
// Not with Electron's own mouse forwarding: it hooks every mouse move of the whole PC on our main thread,
// so whenever the app was busy, the pointer stood still everywhere.
const EVERY = 50;
function follow(win, screen) {
  let ignoring = true, inside = false, last = '';
  const ignore = (v) => { ignoring = v; if (!win.isDestroyed()) win.setIgnoreMouseEvents(v); };
  function look() {
    if (win.isDestroyed()) return stop();
    const p = screen.getCursorScreenPoint(), b = win.getBounds(), x = p.x - b.x, y = p.y - b.y;
    if (!win.isVisible() || x < 0 || y < 0 || x >= b.width || y >= b.height) {
      if (inside || !ignoring) { ignore(true); win.webContents.send('buddy:unhot'); }
      inside = false; last = ''; return;
    }
    inside = true;
    const at = `${x},${y}`; if (at === last) return;
    last = at; if (ignoring) win.webContents.send('buddy:at', { x, y }); // while he takes the mouse, Windows tells him itself
  }
  const timer = setInterval(look, EVERY), stop = () => clearInterval(timer);
  ignore(true);
  return { ignore, look, stop };
}
module.exports = { follow };
