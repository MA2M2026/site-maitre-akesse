window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}

// ================== Cookies de mesure d'audience (validé le 29/09/2026) ==================
// Google Analytics dépose des cookies : il ne le fait désormais qu'avec l'accord du
// visiteur (bandeau en bas de page). Depuis le 30/11/2026 (décision de la propriétaire) :
// le programme de Google n'est CHARGÉ qu'après « Accepter » ; avant le choix ou après
// « Refuser », rien n'est envoyé à Google. Le choix est gardé dans
// ce navigateur (ma2m_cookies = oui / non) ; il se modifie depuis la page
// Confidentialité (bouton « Modifier mon choix »).
(function () {
  const CLE = 'ma2m_cookies';
  let choix = null;
  try { choix = localStorage.getItem(CLE); } catch (e) {}
  gtag('consent', 'default', {
    analytics_storage: choix === 'oui' ? 'granted' : 'denied',
    ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied'
  });

  function enregistrer(valeur) {
    try { localStorage.setItem(CLE, valeur); } catch (e) {}
    // (refus : le témoin « ma2m_v » de l'accueil vivant est retiré aussi, et n'est plus créé — js/accueil.js)
    if (valeur === 'non') document.cookie = 'ma2m_v=; Path=/; Max-Age=0; SameSite=Lax; Secure';
    gtag('consent', 'update', { analytics_storage: valeur === 'oui' ? 'granted' : 'denied' });
    if (valeur === 'oui' && window.ma2mChargerGoogle) window.ma2mChargerGoogle();   // (accepté : Google peut maintenant venir)
  }

  function afficherBandeau() {
    if (document.getElementById('bandeau-cookies')) return;
    const anglais = (document.documentElement.lang || '').indexOf('en') === 0;
    const bandeau = document.createElement('div');
    bandeau.id = 'bandeau-cookies';
    bandeau.className = 'bandeau-cookies';
    bandeau.setAttribute('role', 'dialog');
    bandeau.setAttribute('aria-label', 'Cookies');
    bandeau.innerHTML = anglais
      ? '<p>We use audience measurement cookies (Google Analytics) to improve the site. No advertising. <a href="/en/politique-confidentialite.html#cookies">Read our cookie policy</a></p>' +
        '<div class="bandeau-cookies-boutons"><button type="button" class="btn" data-cookies="non">Decline</button><button type="button" class="btn btn--principal" data-cookies="oui">Accept</button></div>'
      : '<p>Nous utilisons des cookies de mesure d’audience (Google Analytics) pour améliorer le site. Aucune publicité. <a href="/politique-confidentialite.html#cookies">En savoir plus</a></p>' +
        '<div class="bandeau-cookies-boutons"><button type="button" class="btn" data-cookies="non">Refuser</button><button type="button" class="btn btn--principal" data-cookies="oui">Accepter</button></div>';
    // (13/11/2026, revue de nuit) tant que le bandeau est là, les boutons collés en bas (« Réserver » et « Compcard » de la
    // fiche, retour en haut, WhatsApp, sélection) montent au-dessus de lui au lieu d'être cachés (--hauteur-cookies, css/style.css)
    const reserver = function () { document.documentElement.style.setProperty('--hauteur-cookies', bandeau.isConnected ? (bandeau.offsetHeight + 12) + 'px' : '0px'); };
    bandeau.addEventListener('click', function (e) {
      const bouton = e.target.closest('[data-cookies]');
      if (!bouton) return;
      enregistrer(bouton.dataset.cookies);
      bandeau.remove();
      if (observateur) observateur.disconnect();
      reserver();
    });
    document.body.appendChild(bandeau);
    reserver();
    // (hauteur remesurée quand les styles arrivent ou que l'écran tourne ; sans ResizeObserver : à la fin du chargement)
    const observateur = window.ResizeObserver ? new ResizeObserver(reserver) : null;
    if (observateur) observateur.observe(bandeau); else window.addEventListener('load', reserver);
  }

  // (08/11/2026, phase 3 V1) bandeau affiché dès que la page commence à s'afficher, sans attendre la fin du chargement de
  // tous les programmes : sur un téléphone lent, il arrivait à 5 s et retardait la mesure d'affichage de toute la page
  // (Partenaires, Book anglais). Le bouton « Modifier mon choix » de la page Confidentialité attend toujours la page entière.
  function quandCorps(f) { if (document.body) f(); else requestAnimationFrame(function () { quandCorps(f); }); }
  if (choix !== 'oui' && choix !== 'non') quandCorps(afficherBandeau);
  function demarrer() {
    if (choix !== 'oui' && choix !== 'non') afficherBandeau();  // (déjà là : rien ; onglet en arrière-plan : affiché ici)
    // Page Confidentialité : bouton pour revenir sur son choix.
    document.querySelectorAll('[data-cookies-modifier]').forEach(function (b) {
      b.addEventListener('click', function () {
        try { localStorage.removeItem(CLE); } catch (e) {}
        choix = null;
        afficherBandeau();
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer);
  else demarrer();
})();

gtag('js', new Date());

gtag('config', 'G-1BX5MPZ6WE');

// Le programme de Google se charge APRÈS la page (21/10/2026, journal : sur une connexion
// faible, ce fichier mettait jusqu'à 35 s et retardait l'affichage complet). Les appels
// gtag() ci-dessus attendent dans dataLayer et partent dès qu'il arrive. Au plus tard 4 s
// après l'arrivée, même si la page n'a pas fini de charger : un visiteur qui repart avant la
// dernière photo est quand même compté.
// (30/11/2026, décision de la propriétaire après la visite de 5 personnes : la page Confidentialité dit « seulement si vous
// l'acceptez ») le programme de Google n'est chargé QUE si le visiteur a touché « Accepter » : tant qu'il n'a pas choisi
// ou s'il a refusé, Google ne reçoit rien du tout, pas même les signaux anonymes du « mode consentement ».
(function () {
  let charge = false;
  const accepte = function () { try { return localStorage.getItem('ma2m_cookies') === 'oui'; } catch (e) { return false; } };
  function chargerGoogle() {
    if (charge || !accepte()) return;
    charge = true;
    const s = document.createElement('script');
    s.async = true; s.crossOrigin = 'anonymous';
    s.src = 'https://www.googletagmanager.com/gtag/js?id=G-1BX5MPZ6WE';
    document.head.appendChild(s);
  }
  window.ma2mChargerGoogle = chargerGoogle;
  function apresChargement() { setTimeout(chargerGoogle, 1500); }
  setTimeout(chargerGoogle, 4000);
  if (document.readyState === 'complete') apresChargement();
  else window.addEventListener('load', apresChargement, { once: true });
})();
