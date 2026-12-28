(() => {
  let theme;
  try {
    theme = localStorage.getItem('siberian_theme');
  } catch {
    // Storage can be blocked even in a first-party context.
  }
  document.documentElement.dataset.theme =
    theme === 'light' || theme === 'dark'
      ? theme
      : matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
})();
