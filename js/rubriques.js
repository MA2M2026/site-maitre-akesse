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
  // ---------- les étapes d'un formulaire dans l'historique (30/11/2026, visite de 5 personnes : « le bouton Retour du
  // téléphone me fait sortir du formulaire ») : chaque question montrée est une entrée de l'historique ; Retour revient à
  // la question d'avant, et une page rechargée rouvre la question où l'on était (l'historique garde son état).
  // Un formulaire s'inscrit avec Rubriques.etapes(cfg) ou, s'il est chargé avant ce script, en ajoutant cfg à
  // window.MA2M_ETAPES. cfg : { form, utiles() (les questions à montrer, dans l'ordre), courante(), montrer(n, defiler),
  // occupe() (un envoi en cours) } ; à chaque question montrée, il appelle Rubriques.etapeVue(n, form, 1re question).
  let cfgEtapes = null, enRetour = false, fini = null, etapeAffichee = null;
  function etapeVue(n, form, premiere) {
    const ec = form && form.closest('.pc-ecran');
    if (enRetour || fini || !ec || ec.hidden) return;
    const ici = ecrans.indexOf(ec), st = history.state || {};
    etapeAffichee = n;
    if (st.pcEtape === n) return;
    // (1re fois : l'entrée de l'écran du formulaire devient celle de la 1re question, sans en ajouter une ; « avant » :
    // la question d'où l'on vient, pour que « ← » sache si l'entrée d'avant est bien la question précédente)
    if (typeof st.pcEtape !== 'number') {
      history.replaceState({ pc: ici, pcEtape: premiere }, '', location.href);
      if (n !== premiere) history.pushState({ pc: ici, pcEtape: n, avant: premiere }, '', location.href);
    } else history.pushState({ pc: ici, pcEtape: n, avant: st.pcEtape }, '', location.href);
    document.dispatchEvent(new CustomEvent('ma2m:etape', { detail: n }));
  }
  // la question où l'on était avant de recharger la page (seulement si le brouillon a gardé les réponses)
  function etapeMemorisee(form) {
    const st = history.state || {};
    if (typeof st.pcEtape !== 'number' || !form) return null;
    try { if (!localStorage.getItem('ma2m_brouillon_' + location.pathname.replace(/\.html$/, '') + '_' + form.id)) return null; } catch (e) { return null; }
    return st.pcEtape;
  }
  // le bouton « ← » du formulaire : comme le Retour du téléphone si l'entrée d'avant est bien la question attendue
  // (après « Modifier » depuis le résumé, l'entrée d'avant est le résumé : on montre alors la question précédente)
  function etapePrecedente(sinon, attendue) {
    const st = history.state || {};
    if (typeof st.pcEtape === 'number' && st.avant === attendue) history.back(); else sinon();
  }
  function etapes(cfg) {
    cfgEtapes = cfg;
    const premiere = () => cfg.utiles()[0], ec = cfg.form.closest('.pc-ecran'), memo = etapeMemorisee(cfg.form);
    if (memo && memo > premiere()) {
      setTimeout(() => { if (cfg.courante() === premiere() && !(cfg.occupe && cfg.occupe())) cfg.montrer(cfg.utiles().includes(memo) ? memo : premiere(), false); }, 1000);
    } else if (ec && !ec.hidden) {
      // (pas de reprise : l'entrée actuelle devient celle de la question affichée, sans en ajouter une)
      etapeAffichee = cfg.courante();
      history.replaceState({ pc: ecrans.indexOf(ec), pcEtape: etapeAffichee }, '', location.href);
    }
  }
  // une question qui n'est plus à montrer (réponse changée depuis) : la plus proche avant elle
  function versEtape(n) {
    const liste = cfgEtapes.utiles(), k = liste.includes(n) ? n : (liste.filter((x) => x < n).pop() || liste[0]);
    cfgEtapes.montrer(k);
  }
  function depuisAdresse(e) {
    // (une fenêtre fermée par le bouton Retour, js/verrou-defilement.js : l'écran ne change pas)
    if (e && e.state && e.state.ma2mFenetre) return;
    // (envoi terminé, « Félicitations ! » : Retour ne rouvre pas le formulaire, il ramène à l'accueil ; une fenêtre
    // fermée par ✕ ramène sur l'entrée « fini » elle-même : rien ne change)
    if (e && fini) { if (!(e.state && e.state.pcFini)) location.replace(fini); return; }
    if (e && e.state && typeof e.state.pcEtape === 'number' && cfgEtapes) {
      const i = e.state.pc, cache = ecrans[i] && ecrans[i].hidden;
      if (!cache && e.state.pcEtape === etapeAffichee) return;   // (déjà la question affichée : fenêtre fermée par ✕)
      if (cache) montrer(i, false);
      enRetour = true; try { versEtape(e.state.pcEtape); etapeAffichee = e.state.pcEtape; } finally { enRetour = false; }
      return;
    }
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
    // (30/11/2026, visite sur tablette : en tournant la tablette pendant la saisie, le champ passait sous « Continuer ») le
    // champ en cours de saisie revient au milieu de l'écran
    window.addEventListener('resize', () => {
      const c = document.activeElement;
      if (c && c.matches && c.matches('input, textarea, select') && main.contains(c)) setTimeout(() => c.scrollIntoView({ block: 'center' }), 250);
    });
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
    // (formulaires chargés avant ce script : leurs étapes sont branchées maintenant)
    (window.MA2M_ETAPES || []).forEach(etapes);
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
    fini = lienAccueil || '/';
    try { history.replaceState({ pc: ecrans.findIndex((s) => !s.hidden), pcFini: true }, '', location.href); } catch (e) { /* historique indisponible */ }
    // (le brouillon est effacé : js/brouillon.js ; la case d'accord, les jauges et les boutons de l'envoi disparaissent : css/rubriques.css)
    document.dispatchEvent(new CustomEvent('ma2m:envoye'));
    const ec = boite.closest('.pc-ecran'); if (ec) ec.classList.add('pc-fini');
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
  // inactif ; quand tout est arrivé (jauges vertes), « Félicitations ! » s'ouvre tout seul (voir envoiFini)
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
  // (30/11/2026, propriétaire après son essai : « le bouton vert on n'a plus intérêt à appuyer… automatiquement ça bascule
  // sur la dernière page ») : plus de bouton « Terminer ». Les jauges restent un court instant à 100 % (« C'est envoyé ✓ »),
  // puis « Félicitations ! » s'ouvre tout seul.
  function envoiFini(nav, action) {
    const r = document.querySelector('.pc-reste');
    if (nav) nav.querySelectorAll('button, a').forEach((b) => b.classList.add('u-hidden'));
    if (!r) { action(); return; }
    // tout est arrivé : le brouillon est effacé TOUT DE SUITE (une page fermée pendant ce court instant ne doit pas
    // rouvrir le formulaire déjà rempli et inviter à une seconde inscription)
    document.dispatchEvent(new CustomEvent('ma2m:envoye'));
    r.textContent = T('✓ C’est envoyé !', '✓ All sent!'); r.classList.add('pc-reste--fini');
    setTimeout(() => { r.remove(); action(); }, 900);
  }
  // ---------- le récapitulatif avant l'envoi (30/11/2026, propriétaire : « comme son application dans la main » ; partagé
  // par la candidature et les cours de talons) : des parties avec « Modifier », les photos en grand, la vidéo qui se lit
  function el(balise, classe, texte) { const e = document.createElement(balise); if (classe) e.className = classe; if (texte !== undefined) e.textContent = texte; return e; }
  function recapPartie(boite, titre, modifier, contenu) {
    const d = el('section', 'lx-recap-ligne pc-recap-partie'), h = el('div', 'pc-recap-tete');
    h.appendChild(el('h4', '', titre));
    if (modifier) { const c = el('button', 'lx-changer', T('Modifier', 'Edit')); c.type = 'button'; c.dataset.boutonLibre = ''; c.addEventListener('click', modifier); h.appendChild(c); }
    d.append(h, contenu); boite.appendChild(d);
  }
  function recapInfos(lignes) {
    const dl = el('dl', 'pc-recap-infos');
    lignes.filter((l) => l[1]).forEach(([t, v]) => { dl.appendChild(el('dt', '', t)); dl.appendChild(el('dd', '', v)); });
    return dl;
  }
  // photos : adresses des images ; video : le fichier choisi (lisible tout de suite) ou null ; enPreparation : vrai si la
  // vidéo est encore en cours d'allègement. Renvoie l'élément et l'adresse de la vidéo (à libérer au prochain dessin).
  let adresseVideoRecap = null;
  function recapMedias(photos, video, enPreparation) {
    const medias = el('div', 'pc-recap-medias'), vign = el('span', 'lx-vignettes');
    photos.forEach((src) => { const i = el('i'); i.style.backgroundImage = 'url("' + src + '")'; vign.appendChild(i); });
    medias.appendChild(vign);
    if (adresseVideoRecap) { URL.revokeObjectURL(adresseVideoRecap); adresseVideoRecap = null; }
    if (video) {
      adresseVideoRecap = URL.createObjectURL(video);
      const vid = el('video', 'pc-recap-video'); vid.src = adresseVideoRecap; vid.controls = true; vid.playsInline = true; vid.preload = 'metadata'; vid.muted = true;
      medias.appendChild(vid);
    } else if (enPreparation) medias.appendChild(el('p', 'pc-recap-attente', T('Votre vidéo est en préparation…', 'Your video is being prepared…')));
    const n = photos.length;
    medias.appendChild(el('p', 'pc-recap-compte', n + ' photo' + (n > 1 ? 's' : '') + (video ? T(' · vidéo ajoutée', ' · video added') : enPreparation ? T(' · vidéo en préparation', ' · video being prepared') : '')));
    return medias;
  }
  // montrerId : sans nouvelle entrée d'historique (reprise d'un envoi…) ; aller : avec (le Retour du téléphone revient)
  const indexDe = (id) => ecrans.findIndex((s) => s.id === id);
  window.Rubriques = { montrer: (i) => montrer(i, true), montrerId: (id) => montrer(indexDe(id), false), aller: (id) => montrer(indexDe(id), true), feliciter, pleuvoir, envoiCommence, envoiFini, envoiAnnule,
    etapes, etapeVue, etapePrecedente, recapPartie, recapInfos, recapMedias };
})();
