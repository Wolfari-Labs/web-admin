// Apply the saved or system theme before first paint to avoid a flash.
(function () {
  try {
    var saved = localStorage.getItem('wolfari.theme');
    var dark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  } catch (e) {}
})();
