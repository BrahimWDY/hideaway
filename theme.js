(() => {
  'use strict';
  const root = document.documentElement;
  const key = 'hideaway-site-theme';
  const media = matchMedia('(prefers-color-scheme: dark)');
  const normalize = value => ['light', 'dark', 'system'].includes(value) ? value : 'system';
  let choice = normalize(root.dataset.themeChoice);
  const controls = [...document.querySelectorAll('[data-theme-choice]')].filter(el => el.tagName === 'BUTTON');
  function render() {
    const resolved = choice === 'system' ? (media.matches ? 'dark' : 'light') : choice;
    root.dataset.theme = resolved;
    root.dataset.themeChoice = choice;
    const icon = document.getElementById('site-icon');
    if (icon) icon.setAttribute('href', resolved === 'dark' ? 'icon-light.png' : 'icon-dark.png');
    controls.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.themeChoice === choice)));
  }
  controls.forEach(button => button.addEventListener('click', () => {
    choice = normalize(button.dataset.themeChoice);
    try { localStorage.setItem(key, choice); } catch {}
    render();
  }));
  if (media.addEventListener) media.addEventListener('change', render);
  else media.addListener(render);
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) { choice = normalize(event.newValue); render(); }
  });
  render();
})();
(() => {
  const button = document.getElementById('demo-button');
  if (!button) return;
  const target = document.getElementById('demo-target');
  const status = document.getElementById('demo-status');
  let hidden = false;
  button.addEventListener('click', () => {
    hidden = !hidden;
    target.classList.toggle('is-hidden', hidden);
    target.setAttribute('aria-hidden', String(hidden));
    button.textContent = hidden ? 'Restaurer ↶' : 'Masquer →';
    status.textContent = hidden ? 'Élément masqué' : 'Élément sélectionné';
  });
})();
