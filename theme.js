(() => {
  'use strict';
  const key = 'hideaway-site-theme';
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const valid = value => ['system', 'light', 'dark'].includes(value) ? value : 'system';
  let choice = 'system';
  try { choice = valid(localStorage.getItem(key)); } catch (_) {}
  function render() {
    const dark = choice === 'dark' || (choice === 'system' && media.matches);
    if (choice === 'system') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = choice;
    const icon = document.querySelector('link[rel="icon"]');
    if (icon) icon.href = dark ? 'icon-light.png' : 'icon-dark.png';
    document.querySelectorAll('[data-theme-choice]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.themeChoice === choice));
    });
  }
  render();
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-theme-choice]').forEach(button => {
      button.addEventListener('click', () => {
        choice = valid(button.dataset.themeChoice);
        try { localStorage.setItem(key, choice); } catch (_) {}
        render();
      });
    });
    render();
  });
  media.addEventListener('change', render);
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) { choice = valid(event.newValue); render(); }
  });
})();
