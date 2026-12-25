// Today's sentences, apart from the page so they can be tested. Loaded as a plain script by panel.html and by the tests.
((root) => {
const TYPES = { regular: 'Main', ironman: 'Ironman', hardcore: 'Hardcore ironman', ultimate: 'Ultimate ironman', group: 'Group ironman' };
const n = (x) => Math.round(x).toLocaleString('en-US');

const account = (v) => [TYPES[v.type] || v.type, v.combat && `combat ${v.combat}`, v.totalRank && `rank ${n(v.totalRank)}`].filter(Boolean).join(', ');
const count = (k) => (!k ? '' : k === 1 ? 'One thing needs you' : `${k} things need you`);
function asleep(until, now = Date.now()) {
  const d = new Date(until), day = (t) => new Date(t).setHours(0, 0, 0, 0), away = Math.round((day(until) - day(now)) / 864e5);
  return `Snoozed until ${away < 1 ? '' : away === 1 ? 'tomorrow, ' : `${d.toLocaleDateString('en-US', { weekday: 'long' })}, `}${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
}
// minutes as "1 h 20 min", from a day on as "1 d 1 h"
function long(mins) {
  const m = Math.max(0, Math.round(mins || 0)), d = Math.floor(m / 1440), h = d ? Math.round((m % 1440) / 60) : Math.floor(m / 60);
  return (d ? [d, 'd', h, 'h'] : [h, 'h', m % 60, 'min']).reduce((a, x, i, all) => (i % 2 && all[i - 1] ? [...a, `${all[i - 1]} ${x}`] : a), []).join(' ') || '0 min';
}

const api = { account, count, asleep, long };
if (typeof module === 'object') module.exports = api; else root.TodayWords = api;
})(globalThis);
