// Page « introuvable » (404.html) : la même page sert au site français et au site anglais. Une adresse /en/… inexistante
// (30/11/2026, visite d'un client anglophone : page en français et sans mise en forme) l'affiche en anglais.
(function () {
  'use strict';
  if (!/^\/en(\/|$)/.test(location.pathname)) return;
  document.documentElement.lang = 'en';
  document.title = 'Page not found | Maître Akesse Model Management';
  document.querySelectorAll('[data-en]').forEach((e) => { e.textContent = e.dataset.en; });
  document.querySelectorAll('[data-en-href]').forEach((a) => { a.href = a.dataset.enHref; });
  const fr = document.querySelector('.introuvable-en');
  if (fr) { fr.lang = 'fr'; fr.textContent = ''; const a = document.createElement('a'); a.href = '/'; a.textContent = 'Version française du site'; fr.append('Page introuvable : ', a); }
})();
