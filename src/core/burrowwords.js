// What Recap (panel) and the Burrow tab on the phone (phoneview.js) say, apart from the pages so it can be tested.
((root) => {
const s = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// Can friends connect? true or false once it was looked at, null before that.
function friends({ services = [], problems = [], cert, network }) {
  if (services.some((x) => x.state === 'down' && /caddy|jellyfin/i.test(`${x.id} ${x.name}`)) || problems.some((p) => /friend|caddy|duckdns|cert/i.test(`${p.title} ${p.message}`))) return false;
  if (network?.state === 'isp' || network?.state === 'router') return false;
  return cert ? !!cert.ok && !(cert.status >= 500) : null;
}
function sentence(d) {
  const all = d.services || [], up = all.filter((x) => x.state === 'up').length, down = all.filter((x) => x.state === 'down').length, rest = all.length - up - down;
  if (!up && !down) return 'Checking every service.';
  const can = friends(d), own = can == null ? '' : can ? ' Friends can connect.' : ' Friends may not be able to connect.';
  if (down) return `${down === 1 ? 'One service is' : `${down} services are`} down.${own}`;
  if (rest) return `${s(up, 'service is', 'services are')} up and ${rest} ${rest === 1 ? 'is' : 'are'} not known yet.${own}`;
  return `All ${up} services are up${can == null ? '' : can ? ' and friends can connect' : ', but friends may not be able to connect'}.`;
}
// What needs a look: the problems found, and each service that is down without a problem of its own.
function needs({ services = [], problems = [] }) {
  return [...problems.map((p) => ({ title: p.title, text: p.message, since: p.since, actions: (p.actions || []).filter((a) => a.id !== 'open-panel'), bad: /down|fail|off|can't|cannot/i.test(p.title) })),
    ...services.filter((x) => x.state === 'down' && !problems.some((p) => String(p.title || '').toLowerCase().includes(String(x.name).toLowerCase())))
      .map((x) => ({ title: `${x.name} is down`, text: x.detail || 'Not answering', actions: [], restart: x.restartable ? x : null, bad: true }))];
}
// Everything was looked at, and nothing is wrong. Only then may a page say so.
const fine = (d) => !needs(d).length && !!d.services?.length && d.services.every((x) => x.state === 'up') && friends(d) === true;
const isKnown = (m, k) => !!m?.known?.[k] && !m.lastError?.[k];

function time(min) { const h = Math.floor(min / 60), m = Math.round(min % 60); return [h && s(h, 'hour'), (m || !h) && s(m, 'minute')].filter(Boolean).join(' and '); }
function recap(r, owner) {
  if (!r) return 'No recap has been built yet.';
  const joins = (owner && r.discord?.joins) || 0;
  return (r.fe?.sessions ? `Last week you played ${time(r.fe.playMin)} in ${r.fe.sessions === 1 ? 'one session' : `${r.fe.sessions} sessions`}.` : 'No RuneLite sessions were counted last week.')
    + (joins ? ` ${joins === 1 ? 'One new member' : `${joins} new members`} joined.` : '');
}
function around({ discord: d }) {
  const no = (n, one) => (n ? s(n, one) : `no ${one}s`), x = `${no(d.joins, 'new member')} and ${no(d.messages, 'message')}${d.messages ? '' : ' counted'} this week.`;
  return x[0].toUpperCase() + x.slice(1);
}

const api = { friends, sentence, needs, fine, isKnown, time, recap, around };
if (typeof module === 'object') module.exports = api; else root.BurrowWords = api;
})(globalThis);
