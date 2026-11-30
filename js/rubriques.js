// Parcours des rubriques (29/11/2026, maquette validée par la propriétaire) : la page est une suite d'écrans
// (section.pc-ecran dans <main class="pc">) : la couverture, la fiche, puis le formulaire. « Continuer »
// ([data-pc-continuer]) montre l'écran suivant ; le bouton Retour du téléphone revient à l'écran d'avant (adresse #fiche,
// #inscription…). Une adresse directe (#inscription) ouvre le bon écran. Partagé par les rubriques ; css/rubriques.css.
// Rubriques.feliciter(boite, texte, lienAccueil) : l'écran « Félicitations ! » avec une pluie de paillettes.
(function () {
  'use strict';
  const main = document.querySelector('main.pc');
  const T = (fr, en) => (document.documentElement.lang === 'en' ? en : fr);
  const ecrans = main ? Array.from(main.querySelectorAll(':scope > .pc-ecran')) : [];
  // hauteur de l'en-tête du site : la couverture et les écrans prennent exactement le reste de l'écran
  function mesurerEntete() {
    const e = document.querySelector('.site-header-v2');
    if (main && e) main.style.setProperty('--pc-entete', Math.round(e.getBoundingClientRect().height) + 'px');
  }
  function montrer(i, ajouterHistorique) {
    if (!ecrans[i]) return;
    ecrans.forEach((s, k) => { s.hidden = k !== i; });
    // (une vidéo s'arrête quand on quitte son écran)
    ecrans.forEach((s, k) => { if (k !== i) s.querySelectorAll('video').forEach((v) => { if (!v.paused) v.pause(); }); });
    window.scrollTo(0, 0); ecrans[i].scrollTop = 0;   // (l'écran défile en lui-même : css/rubriques.css)
    const id = ecrans[i].id;
    if (ajouterHistorique) history.pushState({ pc: i }, '', i ? '#' + id : location.pathname + location.search);
    // (le titre VISIBLE de l'écran : dans le formulaire, celui de l'étape en cours)
    const titre = [...ecrans[i].querySelectorAll('h1, h2, h3')].find((h) => h.offsetParent !== null);
    if (titre && i) { titre.setAttribute('tabindex', '-1'); titre.focus({ preventScroll: true }); }
    ajusterZoom();
  }
  // (30/11/2026, propriétaire : sur tablette, tout l'écran, sans rien cacher sous « Continuer ») la fiche est agrandie
  // (--pc-zoom, css/rubriques.css) ; si elle dépasse de l'écran, on l'agrandit un peu moins, jusqu'à ce qu'elle tienne
  function ajusterZoom() {
    if (!main) return;
    main.style.removeProperty('--pc-zoom');
    const ecran = ecrans.find((s) => !s.hidden);
    let z = parseFloat(getComputedStyle(main).getPropertyValue('--pc-zoom'));
    if (!ecran || !ecran.classList.contains('pc-fiche') || !(z > 1)) return;
    while (ecran.scrollHeight > ecran.clientHeight + 2 && z > 1.05) {
      z = Math.round((z - 0.05) * 100) / 100;
      main.style.setProperty('--pc-zoom', String(z));
    }
  }
  function depuisAdresse(e) {
    // (une fenêtre fermée par le bouton Retour, js/verrou-defilement.js : l'écran ne change pas)
    if (e && e.state && e.state.ma2mFenetre) return;
    // (une adresse abîmée, ex. « #%E9 », ne doit pas bloquer la page : on garde le texte tel quel)
    let h = (location.hash || '').slice(1);
    try { h = decodeURIComponent(h); } catch (err) { /* texte brut */ }
    const i = h ? ecrans.findIndex((s) => s.id === h || s.querySelector('#' + CSS.escape(h))) : 0;
    const cible = i > 0 ? i : 0;
    if (e && !ecrans[cible].hidden) return;   // (déjà affiché : on ne remonte pas en haut)
    montrer(cible, false);
  }
  // bandeau des cookies affiché (1re visite) : les boutons du bas (« Continuer ») remontent au-dessus de lui
  function mesurerBandeau() {
    const b = document.getElementById('bandeau-cookies');
    const vu = b && !b.hidden && getComputedStyle(b).display !== 'none' && b.getBoundingClientRect().height > 0;
    document.documentElement.style.setProperty('--pc-bandeau', vu ? Math.max(0, Math.round(innerHeight - b.getBoundingClientRect().top)) + 'px' : '0px');
    if (b && !b.dataset.pcSuivi && typeof MutationObserver === 'function') { b.dataset.pcSuivi = '1'; new MutationObserver(mesurerBandeau).observe(b, { attributes: true }); }
  }
  if (ecrans.length) {
    mesurerEntete(); mesurerBandeau();
    if (typeof MutationObserver === 'function') new MutationObserver(mesurerBandeau).observe(document.body, { childList: true });
    window.addEventListener('resize', mesurerBandeau);
    window.addEventListener('resize', mesurerEntete);
    window.addEventListener('resize', ajusterZoom);
    window.addEventListener('load', ajusterZoom);   // (les images de la fiche arrivées : sa vraie hauteur)
    if (document.fonts) document.fonts.ready.then(ajusterZoom, () => { /* polices indisponibles : la mesure du chargement suffit */ });
    main.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pc-continuer]');
      if (!b) return;
      e.preventDefault();
      const ici = ecrans.findIndex((s) => !s.hidden);
      montrer(ici + 1, true);
    });
    window.addEventListener('popstate', depuisAdresse);
    // (une page peut demander un écran de départ, ex. la reprise d'un envoi coupé : js/cours-talons.js)
    const depart = window.MA2M_ECRAN_DEPART ? ecrans.findIndex((s) => s.id === window.MA2M_ECRAN_DEPART) : -1;
    try { if (depart > 0) montrer(depart, false); else depuisAdresse(null); } catch (err) { montrer(0, false); }
  }

  // ---------- félicitations : rond, titre en dégradé or, pluie de paillettes (or, blanc nacré, rouge mat)
  const COULEURS = ['#D4AF37', '#E8C766', '#B8892B', '#F3E3A6', '#FFFFFF', '#7C2128', '#C9A227'];
  function pleuvoir() {
    if (document.querySelector('.pc-paillettes')) return;
    const pluie = document.createElement('div');
    pluie.className = 'pc-paillettes'; pluie.setAttribute('aria-hidden', 'true');
    for (let k = 0; k < 160; k++) {
      const i = document.createElement('i'), t = Math.random(), c = COULEURS[Math.floor(Math.random() * COULEURS.length)];
      if (t < 0.45) { const w = 8 + Math.random() * 8; i.className = 'c'; i.style.width = w + 'px'; i.style.height = (w * 0.45) + 'px'; i.style.background = c; }
      else if (t < 0.8) { const r = 4 + Math.random() * 6; i.className = 'p'; i.style.width = r + 'px'; i.style.height = r + 'px'; i.style.background = c; i.style.boxShadow = '0 0 6px ' + c; }
      else { i.textContent = '✦'; i.style.fontSize = (14 + Math.random() * 18) + 'px'; i.style.color = c === '#7C2128' ? '#D4AF37' : c; i.style.textShadow = '0 0 8px rgba(212,175,55,0.8)'; }
      i.style.left = (Math.random() * 100) + '%';
      i.style.setProperty('--y', (Math.random() * 100) + '%');
      i.style.setProperty('--d', (2.4 + Math.random() * 2.6) + 's');
      i.style.setProperty('--r', (Math.random() * 1.4) + 's');
      i.style.setProperty('--x', ((Math.random() - 0.5) * 160) + 'px');
      i.style.setProperty('--t', (Math.random() * 900 - 450) + 'deg');
      pluie.appendChild(i);
    }
    document.body.appendChild(pluie);
    setTimeout(() => pluie.remove(), 7000);
  }
  function feliciter(boite, texte, lienAccueil) {
    if (!boite) return;
    boite.classList.add('pc-bravo');
    const rond = document.createElement('div'); rond.className = 'pc-rond'; rond.setAttribute('aria-hidden', 'true'); rond.textContent = '✓';
    const h = document.createElement('h2'); h.textContent = T('Félicitations !', 'Congratulations!');
    boite.prepend(rond, h);
    if (texte) { const p = document.createElement('p'); p.textContent = texte; h.after(p); }
    const a = document.createElement('a'); a.className = 'pc-continuer'; a.href = lienAccueil || '/'; a.textContent = T('Retour à l’accueil', 'Back to the home page');
    boite.appendChild(a);
    pleuvoir();
    if (typeof boite.scrollIntoView === 'function') boite.scrollIntoView({ block: 'start' });
  }
  // ---------- l'envoi (30/11/2026, propriétaire) : pendant l'envoi, « Restez sur cet écran » et le bouton rouge reste
  // inactif ; quand tout est arrivé (jauges vertes), un bouton VERT « Terminer ✓ » ; le toucher ouvre « Félicitations ! »
  // (msg : le message du formulaire ; dès qu'il affiche une erreur, l'avis disparaît : plus de confirmation à attendre)
  function envoiCommence(avant, msg) {
    let a = document.querySelector('.pc-reste');
    if (!a && avant) {
      a = document.createElement('p'); a.className = 'pc-reste'; a.setAttribute('role', 'status');
      a.textContent = T('📱 Restez sur cet écran pendant l’envoi : votre confirmation s’affichera ici dans un instant.', '📱 Please stay on this screen while sending: your confirmation will appear here in a moment.');
      avant.before(a);
      if (msg && typeof MutationObserver === 'function') {
        const o = new MutationObserver(() => { if (msg.classList.contains('err')) { envoiAnnule(); o.disconnect(); } });
        o.observe(msg, { attributes: true, attributeFilter: ['class'] });
      }
    }
    return a;
  }
  function envoiAnnule() { const r = document.querySelector('.pc-reste'); if (r) r.remove(); }
  function envoiFini(nav, action) {
    const r = document.querySelector('.pc-reste'); if (r) r.remove();
    if (!nav) { action(); return; }
    nav.hidden = false;
    nav.querySelectorAll('button, a').forEach((b) => b.classList.add('u-hidden'));
    const v = document.createElement('button'); v.type = 'button'; v.className = 'pc-continuer pc-vert'; v.dataset.boutonLibre = '';
    v.textContent = T('C’est envoyé ✓ Terminer', 'All sent ✓ Finish');
    v.addEventListener('click', () => { v.remove(); action(); }, { once: true });
    nav.appendChild(v); v.focus({ preventScroll: true });
  }
  // montrerId : sans nouvelle entrée d'historique (reprise d'un envoi…) ; aller : avec (le Retour du téléphone revient)
  const indexDe = (id) => ecrans.findIndex((s) => s.id === id);
  window.Rubriques = { montrer: (i) => montrer(i, true), montrerId: (id) => montrer(indexDe(id), false), aller: (id) => montrer(indexDe(id), true), feliciter, pleuvoir, envoiCommence, envoiFini, envoiAnnule };
})();
