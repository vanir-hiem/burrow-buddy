// A change of page: the old one lifts away while the new one rises, in the same motion as the side bar (--mv in sidebar.css; the
// animations are in look.css). Burrow Owner and Burrow Buddy have the same file: change both.
// Some pages are native views that the main process lays over a box in the page. They follow that box frame by frame while it moves
// ('bb-slide' on window, BBTurn.rect) and fade in and out over there (core/pageturn.js, asked with BBTurn.now()).
window.BBTurn = (() => {
  const $ = (s) => document.querySelector(s), B = document.body, main = $('main'), still = () => B.classList.contains('calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  let turned = -1e4, until = 0, wide = 0, raf = 0, outT = 0;
  // the page that comes and goes
  const show = window.showTab;
  window.showTab = (t) => {
    const old = $('main>.tab.on'), r = old?.getBoundingClientRect(), quiet = still() || !old || $('html.booting'); if (!quiet) turned = performance.now(); show(t);
    const now = $('main>.tab.on'); if (quiet || old === now) { if (old === now) turned = -1e4; return; }
    clearTimeout(outT); for (const e of document.querySelectorAll('main>.tab:is(.bb-in,.bb-out)')) { e.classList.remove('bb-in', 'bb-out'); for (const k of ['left', 'top', 'width', 'height']) e.style.removeProperty(k); }
    now.classList.add('bb-in'); if (isNative(now)) follow(480);
    if (!isNative(old)) { old.classList.add('bb-out'); Object.assign(old.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${Math.min(r.height, innerHeight - r.top)}px` }); }
    outT = setTimeout(() => { old.classList.remove('bb-out'); now.classList.remove('bb-in'); for (const k of ['left', 'top', 'width', 'height']) old.style.removeProperty(k); }, 520);
  };
  const isNative = (tab) => !!$(`aside nav [data-tab="${tab?.id.slice(4)}"][data-native]`);
  // the side bar opens or shuts beside a native page
  const slim = () => B.classList.contains('navmini') || (B.classList.contains('float') && !B.classList.contains('nativetab'));
  let was = slim(); new MutationObserver(() => { const s = slim(); if (s === was) return; was = s; if (B.classList.contains('nativetab') && !still()) { wide = performance.now() + 480; follow(480); } }).observe(B, { attributes: true, attributeFilter: ['class'] });
  function follow(ms) { until = Math.max(until, performance.now() + ms); raf ||= requestAnimationFrame(step); }
  function step() { raf = 0; dispatchEvent(new Event('bb-slide')); if (performance.now() < until) raf = requestAnimationFrame(step); } // the last one comes after the end, with the true size
  main.addEventListener('scroll', () => $('#winbar').classList.toggle('on', main.scrollTop > 4), { passive: true });
  return {
    now: () => performance.now() - turned < 250,
    // where a native page belongs. While the bar moves it keeps the size it has with the bar hidden, so it slides and is not laid out in every frame
    rect(el) { const r = el.getBoundingClientRect(), more = performance.now() < wide - 20 ? Math.max(0, main.getBoundingClientRect().left - 10) : 0; return { x: r.left, y: r.top, width: r.width + more, height: r.height }; }
  };
})();
