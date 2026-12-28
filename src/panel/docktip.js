// The page of core/docktip.js: one name, dressed as the dock's own. It answers once it is drawn.
function show({ name, small, look }) {
  const e = document.getElementById('nm'), [a, b] = e.children; a.textContent = name; b.textContent = small;
  Object.assign(e.style, { color: look.color, background: look.background, borderColor: look.borderColor, borderRadius: look.borderRadius, font: look.font }); Object.assign(b.style, { color: look.muted, font: look.smallFont });
  return document.fonts.ready.then(() => true);
}
