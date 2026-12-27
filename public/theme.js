// Sets the theme before the first paint so the page does not flash. Mirrors src/hooks/useTheme.ts.
(function () {
  var theme = null
  try { theme = localStorage.getItem('markdown-viewer:theme') } catch (error) { /* storage unavailable */ }
  if (theme !== 'dark' && theme !== 'light') theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  document.documentElement.dataset.theme = theme
})()
