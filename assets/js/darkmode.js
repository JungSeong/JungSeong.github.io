(function () {
  var STORAGE_KEY = 'theme';
  var DARK = 'dark';
  var LIGHT = 'light';

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(STORAGE_KEY, theme);
    var btn = document.getElementById('dark-mode-toggle');
    if (btn) {
      btn.textContent = theme === DARK ? '☀' : '🌙';
      btn.title = theme === DARK ? 'Switch to light mode' : 'Switch to dark mode';
      btn.setAttribute('aria-label', btn.title);
    }
  }

  function toggle() {
    var root = document.documentElement;
    var next = root.dataset.theme === DARK ? LIGHT : DARK;
    if (document.querySelector('.lab') && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      root.dataset.twilight = next === DARK ? 'dusk' : 'dawn';
    }
    applyTheme(next);
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.body.addEventListener('animationend', function (event) {
      var root = document.documentElement;
      if (event.animationName === root.dataset.twilight) delete root.dataset.twilight;
    });
    var stored = localStorage.getItem(STORAGE_KEY);
    var preferred = stored || document.documentElement.dataset.defaultTheme ||
      (window.matchMedia('(prefers-color-scheme: dark)').matches ? DARK : LIGHT);
    applyTheme(preferred);
    var btn = document.getElementById('dark-mode-toggle');
    if (btn) btn.addEventListener('click', toggle);
  });
})();
