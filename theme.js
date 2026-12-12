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
  const browser = document.querySelector('.browser');
  const status = document.getElementById('demo-status');
  const resetButton = document.getElementById('demo-reset');
  const elements = [...document.querySelectorAll('.demo-selectable')];
  if (!browser || !status || !resetButton || !elements.length) return;

  const layer = document.createElement('div');
  layer.className = 'dust-layer';
  const demoPage = browser.querySelector('.demo-page');
  demoPage.appendChild(layer);

  const hidden = new Set();

  function setStatus(message) {
    status.textContent = message;
  }

  function snapElement(element) {
    if (hidden.has(element) || element.classList.contains('is-snapping')) return;
    const label = element.dataset.demoLabel || 'L’élément';
    const browserRect = demoPage.getBoundingClientRect();
    const rect = element.getBoundingClientRect();
    const count = Math.max(22, Math.round((rect.width * rect.height) / 850));

    element.classList.add('is-snapping');

    for (let i = 0; i < count; i += 1) {
      const dust = document.createElement('span');
      dust.className = 'demo-dust';
      const size = 4 + Math.random() * 9;
      dust.style.width = `${size}px`;
      dust.style.height = `${size}px`;
      dust.style.left = `${rect.left - browserRect.left + Math.random() * rect.width}px`;
      dust.style.top = `${rect.top - browserRect.top + Math.random() * rect.height}px`;
      dust.style.setProperty('--dx', `${55 + Math.random() * 110}px`);
      dust.style.setProperty('--dy', `${-45 + Math.random() * 90}px`);
      dust.style.setProperty('--ds', `${.3 + Math.random() * 1.4}`);
      dust.style.animationDelay = `${Math.random() * 120}ms`;
      layer.appendChild(dust);
      dust.addEventListener('animationend', () => dust.remove(), { once: true });
    }

    window.setTimeout(() => {
      element.classList.remove('is-snapping');
      element.classList.add('is-hidden-demo');
      element.setAttribute('aria-hidden', 'true');
      hidden.add(element);
      setStatus(`${label} a été masqué.`);
    }, 220);
  }

  function resetDemo() {
    hidden.forEach(element => {
      element.classList.remove('is-hidden-demo', 'is-snapping');
      element.removeAttribute('aria-hidden');
    });
    hidden.clear();
    layer.innerHTML = '';
    setStatus('Cliquez sur un élément violet pour le masquer.');
  }

  elements.forEach(element => {
    element.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      snapElement(element);
    });
    element.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        snapElement(element);
      }
    });
    if (!element.matches('button')) {
      element.tabIndex = 0;
      element.setAttribute('role', 'button');
    }
  });

  resetButton.addEventListener('click', resetDemo);
})();