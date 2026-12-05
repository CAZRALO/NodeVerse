try {
  var savedScheme = localStorage.getItem('color-scheme');
  if (savedScheme === 'light' || savedScheme === 'dark') {
    var meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.setAttribute('content', savedScheme);
  }
  var savedLocale = localStorage.getItem('nodeverse_locale');
  if (savedLocale === 'vi' || savedLocale === 'en') {
    document.documentElement.lang = savedLocale;
  }
} catch (e) {
  // Ignore storage restrictions in private browsing
}
