// Applies the theme picked in the settings (src/lib/theme.ts), if any, and follows a change made in another tab.
// A file of its own, not bundled: it must run before the first paint, and the security policy forbids inline scripts.
(() => {
  const apply = () => {
    const theme = localStorage.getItem('jobist.theme');
    if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
    else delete document.documentElement.dataset.theme;
  };
  apply();
  window.addEventListener('storage', apply);
})();
