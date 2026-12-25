// Settings › Appearance: the thread's colour and the magnetic pull. The skin itself is in main.js.
const config = require('./config');
require('burrow-ui/burrow-ui.js');

const COLOURS = ['', '#ff4fd8', '#ffb347', '#7dff6a', '#c78bff', '#ff7a90']; // the thread: '' follows the look
function movement() {
  const ui = config.get().ui || {};
  return { magnetic: ui.magnetic !== false, colour: globalThis.BurrowUI.readColour(ui.waveColor) }; // waveColor: its name from when the colour was the outline's
}
// What of a change from the page may be saved.
function pick(p) {
  return { ...(COLOURS.includes(p.colour) && { waveColor: p.colour }), ...(typeof p.magnetic === 'boolean' && { magnetic: p.magnetic }) };
}
module.exports = { COLOURS, movement, pick };
