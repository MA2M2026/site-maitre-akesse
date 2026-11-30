// Formulaire de candidature en étapes (14/11/2026, maquette validée par la propriétaire : maquettes/postuler-casting.html)
// — « Postuler à un casting », « MA2M Academy », « Agence de représentation » (FR/EN). Rien ne change à l'envoi
// (js/formulaire-candidature.js) : ce script RANGE les champs existants (mêmes identifiants, mêmes écouteurs) dans des
// étapes. À charger APRÈS js/formulaire-candidature.js (et js/cases-photos.js pour les pages des rubriques).
// Deux mises en page :
//  - pages des rubriques (<main class="pc">, 29/11/2026, maquette des cours de talons validée par la propriétaire,
//    « applique à tout ») : UNE question par écran, barre « 2/8 » et flèche ← en haut, grandes cartes avec photo pour
//    les choix, cases photos et case vidéo (js/cases-photos.js), « Continuer » fixé en bas, résumé, puis
//    « Félicitations ! » avec des paillettes (js/rubriques.js) ;
//  - sinon (ancienne mise en page) : 4 étapes (barre 1 à 4), « Retour » / « Suivant », résumé.
(function () {
  'use strict';
  const form = document.getElementById('form-casting');
  if (!form || form.dataset.etapes) return;
  form.dataset.etapes = '1';
  const EN = document.documentElement.lang === 'en';
  const T = (fr, en) => (EN ? en : fr);
  const projet = form.dataset.parcours === 'projet';
  const PC = !!document.querySelector('main.pc');
  const $ = (id) => document.getElementById(id);
  const enfants = Array.from(form.children).filter((e) => e.tagName !== 'SCRIPT');
  const intro = enfants.find((e) => e.classList.contains('ca-7'));
  if (!intro || !$('btn-envoyer')) return;   // (champs pas encore écrits : rien à ranger)
  const el = (tag, cls, texte) => { const e = document.createElement(tag); if (cls) e.className = cls; if (texte) e.textContent = texte; return e; };
  const champDe = (id) => $(id) && $(id).closest('.form-champ');
  const visible = (e) => !!e && !e.classList.contains('u-hidden');
  const mineur = () => !!$('ca-majorite') && $('ca-majorite').value === 'mineur';
  const debut = enfants.slice(0, enfants.indexOf(intro));

  // ---------- les étapes : { nom, titre, contenu, si (facultatif : l'écran n'est montré que si la condition est vraie) }
  const DEFS = PC ? [
    projet ? { nom: 'casting', titre: T('Choisissez le casting', 'Choose the casting'), contenu: debut } : null,
    !projet && $('ca-porte') ? { nom: 'projet', titre: T('Quel est votre projet ?', 'What is your plan?'), contenu: [champDe('ca-porte')], si: () => visible(champDe('ca-porte')) } : null,
    !projet && $('ca-experience') ? { nom: 'experience', titre: T('Quel est votre niveau ?', 'What is your level?'), contenu: [champDe('ca-experience')], si: () => visible(champDe('ca-experience')) } : null,
    { nom: 'vous', titre: T('Faisons connaissance', 'Let’s get to know you'), contenu: [intro, champDe('ca-nom'), champDe('ca-indicatif'), champDe('ca-email')] },
    { nom: 'profil', titre: T('Votre profil', 'Your profile'), contenu: [champDe('ca-genre'), $('ca-civilite-wrap'), champDe('ca-majorite'), champDe('ca-ville'), $('ca-commune-wrap'), $('ca-lien-bloc'), champDe('ca-message')] },
    { nom: 'parent', titre: T('Votre parent ou tuteur', 'Your parent or guardian'), contenu: [$('ca-bloc-parent')], si: mineur },
    { nom: 'mesures', titre: T('Vos mensurations', 'Your measurements'), contenu: ['ca-taille', 'ca-poids', 'ca-vetements', 'ca-pointure', 'ca-poitrine', 'ca-tourtaille', 'ca-hanches'].map(champDe) },
    { nom: 'medias', titre: T('Vos photos et votre vidéo', 'Your photos and video'), contenu: [champDe('ca-photos'), champDe('ca-video')] },
  ].filter(Boolean) : (() => {
    const grilles = enfants.filter((e) => e.classList.contains('form-grille') && !e.id);
    const grilleGenre = el('div', 'form-grille');
    [champDe('ca-genre'), $('ca-civilite-wrap')].filter(Boolean).forEach((e) => grilleGenre.appendChild(e));
    return [
      { nom: 'debut', titre: projet ? T('Choisissez le casting', 'Choose the casting') : T('Votre parcours', 'Your path'), court: projet ? T('Le casting', 'The casting') : T('Votre parcours', 'Your path'),
        contenu: (projet ? [el('p', 'lx-consigne', T('👆 Touchez le casting qui vous intéresse.', '👆 Tap the casting you are interested in.'))] : []).concat(debut) },
      { nom: 'vous', titre: T('Parlez-nous de vous', 'Tell us about yourself'), court: T('Vous', 'You'), contenu: [intro, grilles[0], $('ca-bloc-etudes'), $('ca-bloc-parent'), grilleGenre, champDe('ca-message')] },
      { nom: 'mesures', titre: T('Vos mensurations', 'Your measurements'), court: T('Mensurations', 'Measurements'), contenu: [grilles[1]] },
      { nom: 'medias', titre: T('Vos photos et votre vidéo', 'Your photos and video'), court: T('Photos & vidéo', 'Photos & video'), contenu: [champDe('ca-photos'), champDe('ca-video'), $('ca-consentement') && $('ca-consentement').closest('.form-champ')] },
    ];
  })();

  // ---------- construction : en-tête (barre), étapes, résumé
  let barre = null, retourHaut = null, barreRemplie = null, compte = null;
  if (PC) {
    // (comme les cours de talons : flèche ←, barre, « 2/8 »)
    barre = el('div', 'pc-progres');
    retourHaut = el('button', 'pc-retour u-hidden', '←'); retourHaut.type = 'button'; retourHaut.setAttribute('aria-label', T('Retour', 'Back')); retourHaut.dataset.boutonLibre = '';
    const fond = el('div', 'pc-barre'); fond.setAttribute('aria-hidden', 'true'); barreRemplie = el('i'); fond.appendChild(barreRemplie);
    compte = el('span', 'pc-compte'); compte.setAttribute('aria-hidden', 'true');
    barre.append(retourHaut, fond, compte);
  } else {
    barre = el('ol', 'lx-progression'); barre.setAttribute('aria-label', T('Étapes', 'Steps'));
    DEFS.forEach((d) => barre.appendChild(el('li', '', d.court)));
  }
  form.parentNode.insertBefore(barre, form);
  // (« Aucun casting n'est ouvert » : le formulaire est caché par la page, la barre des étapes aussi)
  const majBarre = () => { barre.hidden = form.classList.contains('u-hidden'); };
  majBarre();
  if (typeof MutationObserver === 'function') new MutationObserver(majBarre).observe(form, { attributes: true, attributeFilter: ['class'] });
  const etapes = DEFS.map((d, i) => {
    const f = el('fieldset', 'lx-etape' + (PC ? ' ct-etape' : '')); f.dataset.etape = String(i + 1); f.dataset.nom = d.nom;
    f.appendChild(el('legend', 'u-lecteur-ecran', d.titre));
    const t = el('div', 'lx-etape-titre' + (PC ? ' ct-etape-titre' : '')); if (!PC) t.appendChild(el('span', '', String(i + 1))); t.appendChild(el('h3', '', d.titre)); f.appendChild(t);
    d.contenu.filter(Boolean).forEach((e) => f.appendChild(e));
    return f;
  });
  // résumé + envoi
  const resume = el('fieldset', 'lx-etape lx-resume' + (PC ? ' ct-etape' : '')); resume.dataset.etape = String(DEFS.length + 1); resume.dataset.nom = 'resume';
  resume.appendChild(el('legend', 'u-lecteur-ecran', T('Votre candidature', 'Your application')));
  const tr = el('div', 'lx-etape-titre' + (PC ? ' ct-etape-titre' : '')); if (!PC) tr.appendChild(el('span', '', '✓')); tr.appendChild(el('h3', '', PC ? T('Vérifions votre dossier', 'Let’s check your application') : T('Votre candidature', 'Your application'))); resume.appendChild(tr);
  const consigneResume = el('p', 'lx-consigne', T('Vérifiez avant d’envoyer : tout est modifiable.', 'Check before sending: everything can be changed.'));
  resume.appendChild(consigneResume);
  const recap = el('div', 'lx-recap'); resume.appendChild(recap);
  // (pages des rubriques : l'accord de confidentialité et l'information de l'agence sont sur l'écran d'envoi)
  // (30/11/2026, propriétaire : « tous les textes en bas, pas nécessaire ») seulement l'accord de confidentialité
  if (PC) {
    if ($('ca-consentement')) resume.appendChild($('ca-consentement').closest('.form-champ'));
    if ($('ca-bloc-agence-info')) $('ca-bloc-agence-info').classList.add('u-hidden');
  }
  const navResume = el('div', 'lx-boutons lx-etape-boutons' + (PC ? ' ct-boutons' : ''));
  const retourResume = el('button', 'btn lx-retour', T('← Retour', '← Back')); retourResume.type = 'button';
  if (!PC) navResume.appendChild(retourResume);
  navResume.appendChild($('btn-envoyer')); resume.appendChild(navResume);
  [$('ca-msg'), $('ca-envoi-jauges')].filter(Boolean).forEach((e) => resume.appendChild(e));
  const autre = el('button', 'btn lx-recommencer u-hidden', T('Envoyer une autre candidature', 'Send another application')); autre.type = 'button';
  resume.appendChild(autre);
  // boutons de chaque étape et leur message
  const msgs = etapes.map((f, i) => {
    const nav = el('div', 'lx-boutons lx-etape-boutons' + (PC ? ' ct-boutons' : ''));
    if (i > 0 && !PC) { const r = el('button', 'btn lx-retour', T('← Retour', '← Back')); r.type = 'button'; r.addEventListener('click', () => montrer(precedente(i + 1))); nav.appendChild(r); }
    const s = el('button', 'btn btn--principal lx-suivant', PC ? T('Continuer →', 'Continue →') : T('Suivant →', 'Next →')); s.type = 'button';
    s.addEventListener('click', () => { if (valide(i + 1)) montrer(suivante(i + 1)); });
    nav.appendChild(s); f.appendChild(nav);
    const m = el('div', 'form-msg'); m.setAttribute('role', 'alert'); f.insertBefore(m, nav);
    return m;
  });
  etapes.forEach((f) => form.insertBefore(f, form.querySelector(':scope > script')));
  form.insertBefore(resume, form.querySelector(':scope > script'));
  retourResume.addEventListener('click', () => retourEtape(() => montrer(precedente(DEFS.length + 1)), precedente(DEFS.length + 1)));
  form.classList.add('lx-en-etapes');

  // ---------- navigation (un écran peut être sauté : « si »)
  const tous = () => etapes.concat([resume]);
  const utile = (n) => n >= 1 && (n === DEFS.length + 1 || !DEFS[n - 1].si || DEFS[n - 1].si());
  const utiles = () => tous().map((f, i) => i + 1).filter(utile);
  const suivante = (n) => utiles().find((k) => k > n) || DEFS.length + 1;
  const precedente = (n) => utiles().filter((k) => k < n).pop() || 1;
  const numeroDe = (nom) => tous().findIndex((f) => f.dataset.nom === nom) + 1;
  let courante = 1;
  // (30/11/2026) « ← » comme le bouton Retour du téléphone : la question d'avant (js/rubriques.js, étapes dans l'historique)
  const retourEtape = (sinon, attendue) => (PC && window.Rubriques && window.Rubriques.etapePrecedente ? window.Rubriques.etapePrecedente(sinon, attendue) : sinon());
  function montrer(n, defiler) {
    courante = n;
    if (PC && window.Rubriques && window.Rubriques.etapeVue) window.Rubriques.etapeVue(n, form, utiles()[0]);
    tous().forEach((f, i) => { f.hidden = i + 1 !== n; });
    msgs.forEach((m) => { m.className = 'form-msg'; m.textContent = ''; });
    if (n === DEFS.length + 1) dessinerResume();
    if (PC) {
      const liste = utiles(), rang = Math.max(1, liste.indexOf(n) + 1);
      barreRemplie.style.width = Math.round(rang / liste.length * 100) + '%';
      compte.textContent = rang + '/' + liste.length;
      retourHaut.classList.toggle('u-hidden', rang === 1);
      if (defiler !== false) {
        window.scrollTo(0, 0); const ec = form.closest('.pc-ecran'); if (ec) ec.scrollTop = 0;
        const h = tous()[n - 1].querySelector('.lx-etape-titre h3'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
      }
    } else {
      Array.from(barre.children).forEach((li, i) => { li.className = i + 1 < n ? 'fait' : i + 1 === n ? 'actif' : ''; });
      if (defiler !== false && typeof barre.scrollIntoView === 'function') barre.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }
  if (retourHaut) retourHaut.addEventListener('click', () => retourEtape(() => montrer(precedente(courante)), precedente(courante)));
  function erreur(i, texte, champ) {
    const m = msgs[i - 1] || $('ca-msg');
    if (typeof afficherMsg === 'function') afficherMsg(m, texte, 'err'); else m.textContent = texte;
    if (champ && typeof champ.focus === 'function') champ.focus();
    return false;
  }
  // un champ obligatoire est vérifié s'il n'est pas dans un bloc caché par la page (parent, mensurations…)
  const cache = (c) => !!c.closest('.u-hidden, [hidden]:not(.lx-etape)') || [...function* () { for (let x = c; x && x !== form; x = x.parentElement) yield x; }()].some((x) => x.style && x.style.display === 'none');
  const val = (id) => ($(id) && $(id).value ? String($(id).value).trim() : '');
  function valide(i) {
    const f = etapes[i - 1], nom = f.dataset.nom;
    if ((nom === 'casting' || (nom === 'debut' && projet)) && !$('ca-projet').value) return erreur(i, T('Choisissez un casting (ou « Mon casting n’est pas dans la liste »).', 'Choose a casting (or “My casting is not in the list”).'));
    // (écrans à grandes cartes : la liste est cachée derrière les cartes, on vérifie donc le choix ici)
    if (nom === 'projet' && !val('ca-porte')) return erreur(i, T('Choisissez votre projet : touchez une carte.', 'Choose your plan: tap a card.'), f.querySelector('.pc-choix'));
    if (nom === 'experience' && !val('ca-experience')) return erreur(i, T('Dites-nous si vous débutez ou si vous avez déjà une expérience : touchez une carte.', 'Tell us whether you are a beginner or already have experience: tap a card.'), f.querySelector('.pc-choix'));
    // (d'abord ce qui compte le plus : les photos et la vidéo)
    if (nom === 'medias') {
      const n = typeof photosSelectionnees !== 'undefined' ? photosSelectionnees.length : 0, min = typeof photosMin === 'function' ? photosMin() : 4;
      if (cases && cases.enPreparation()) return erreur(i, T('Vos photos sont en cours de préparation : un instant, puis appuyez à nouveau.', 'Your photos are being prepared: wait a moment, then tap again.'), cases.premiereVide());
      if (n < min) return erreur(i, cases ? T(`Ajoutez vos ${min} photos : touchez chaque case (${n} pour l’instant).`, `Please add your ${min} photos: tap each box (${n} so far).`) : T(`Ajoutez au moins ${min} photos (${n} pour l’instant).`, `Please add at least ${min} photos (${n} so far).`), cases ? cases.premiereVide() : $('ca-photos'));
      if (n > 12) return erreur(i, T('12 photos au plus : retirez-en quelques-unes.', '12 photos at most: please remove a few.'), $('ca-photos'));
      if (!(typeof videoChoisie !== 'undefined' && videoChoisie) && !(typeof videoEnPreparation !== 'undefined' && videoEnPreparation)) return erreur(i, T('Ajoutez votre vidéo de présentation (1 minute au plus).', 'Please add your introduction video (1 minute at most).'), document.querySelector('.pc-case--video .pc-case-choisir') || $('ca-video'));
    }
    for (const c of f.querySelectorAll('input, select, textarea')) {
      if (cache(c) || c.disabled || c.type === 'file') continue;
      if (!c.checkValidity()) {
        const lab = c.id && document.querySelector('label[for="' + c.id + '"]');
        if (typeof c.reportValidity === 'function' && c.offsetParent) c.reportValidity();
        return erreur(i, T('Merci de compléter : ', 'Please complete: ') + (lab ? lab.textContent.replace(/\s*\*\s*$/, '').trim() : T('le champ indiqué', 'the highlighted field')) + '.', c);
      }
    }
    if (f.contains($('ca-ville')) && $('ca-ville').value === 'Abidjan' && $('ca-commune') && $('ca-commune').value === 'Abidjan') return erreur(i, T('Merci de préciser votre commune à Abidjan.', 'Please specify your district in Abidjan.'), $('ca-commune'));
    // (24/11/2026, décision de la propriétaire) mineur : les coordonnées du parent ne peuvent pas être les siennes
    // (la base refuse aussi : supabase-parent-candidature.sql ; le nom de famille seul peut être le même)
    if (f.contains($('ca-bloc-parent')) && mineur() && typeof coordonneesParentCopiees === 'function') {
      // (numéros avec leur indicatif, comme ils seront enregistrés et comparés par la base)
      const numero = (ind, num) => (typeof composerTelephone === 'function' ? composerTelephone($(ind), $(num)) : val(num));
      const copie = coordonneesParentCopiees({ nom: val('ca-nom'), telephone: numero('ca-indicatif', 'ca-telephone-numero'), email: val('ca-email'),
        parentNom: val('ca-parent-nom'), parentTelephone: numero('ca-parent-indicatif', 'ca-parent-telephone-numero'), parentEmail: val('ca-parent-email') });
      if (copie === 'telephone') return erreur(i, T('Le WhatsApp du parent doit être celui de votre parent ou tuteur, pas le vôtre.', 'The parent’s WhatsApp must be your parent’s or guardian’s number, not yours.'), $('ca-parent-telephone-numero'));
      if (copie === 'email') return erreur(i, T('L’e-mail du parent doit être celui de votre parent ou tuteur, pas le vôtre.', 'The parent’s email must be your parent’s or guardian’s, not yours.'), $('ca-parent-email'));
      if (copie === 'nom') return erreur(i, T('Écrivez le nom de votre parent ou tuteur, pas le vôtre.', 'Enter your parent’s or guardian’s name, not yours.'), $('ca-parent-nom'));
    }
    return true;
  }

  // ---------- résumé « Votre candidature » (chaque ligne : « Changer » ramène à son étape)
  const texteOption = (id) => { const s = $(id); return s && s.selectedIndex > 0 ? s.options[s.selectedIndex].textContent.trim() : ''; };
  function ligne(icone, titre, sous, etape, contenu) {
    const d = el('div', 'lx-recap-ligne');
    d.appendChild(el('em', '', icone));
    const s = el('span'); if (contenu) s.appendChild(contenu); else s.appendChild(el('b', '', titre)); if (sous) s.appendChild(el('small', '', sous)); d.appendChild(s);
    const c = el('button', 'lx-changer', T('Changer', 'Change')); c.type = 'button'; c.dataset.boutonLibre = ''; c.addEventListener('click', () => montrer(etape)); d.appendChild(c);
    recap.appendChild(d);
  }
  // (30/11/2026, propriétaire) pages des rubriques : le résumé COMPLET, comme son application dans la main : ses photos
  // en grand, sa vidéo, son nom et toutes ses informations ; « Modifier » sur chaque partie
  function partie(titre, etape, contenu) {
    const d = el('section', 'lx-recap-ligne pc-recap-partie');
    const h = el('div', 'pc-recap-tete'); h.appendChild(el('h4', '', titre));
    const c = el('button', 'lx-changer', T('Modifier', 'Edit')); c.type = 'button'; c.dataset.boutonLibre = ''; c.addEventListener('click', () => montrer(etape)); h.appendChild(c);
    d.appendChild(h); d.appendChild(contenu); recap.appendChild(d);
  }
  function infos(lignes) {
    const dl = el('dl', 'pc-recap-infos');
    lignes.filter((l) => l[1]).forEach(([t, v]) => { dl.appendChild(el('dt', '', t)); dl.appendChild(el('dd', '', v)); });
    return dl;
  }
  let adresseVideo = null;
  function dessinerResumeApplication() {
    recap.textContent = '';
    const premiere = projet ? numeroDe('casting') : utile(numeroDe('projet')) ? numeroDe('projet') : utile(numeroDe('experience')) ? numeroDe('experience') : 0;
    // photos et vidéo, en grand
    const medias = el('div', 'pc-recap-medias');
    const vign = el('span', 'lx-vignettes');
    document.querySelectorAll('.pc-cases .pc-case--pleine img').forEach((img) => { const i = el('i'); i.style.backgroundImage = 'url("' + img.src + '")'; vign.appendChild(i); });
    medias.appendChild(vign);
    const v = typeof videoChoisie !== 'undefined' ? videoChoisie : null;
    if (v) {
      if (adresseVideo) URL.revokeObjectURL(adresseVideo);
      adresseVideo = URL.createObjectURL(v);
      const vid = el('video', 'pc-recap-video'); vid.src = adresseVideo; vid.controls = true; vid.playsInline = true; vid.preload = 'metadata'; vid.muted = true;
      medias.appendChild(vid);
    } else medias.appendChild(el('p', 'pc-recap-attente', T('Votre vidéo est en préparation…', 'Your video is being prepared…')));
    const n = typeof photosSelectionnees !== 'undefined' ? photosSelectionnees.length : 0;
    medias.appendChild(el('p', 'pc-recap-compte', (n + ' photo' + (n > 1 ? 's' : '')) + ' · ' + (v ? T('vidéo ajoutée', 'video added') : T('vidéo en préparation', 'video being prepared'))));
    partie(T('Mes photos et ma vidéo', 'My photos and video'), numeroDe('medias'), medias);
    // vous
    const civ = val('ca-genre') === 'homme' ? T('Monsieur', 'Mr') : texteOption('ca-civilite');
    const ville = [val('ca-ville') === '__autre__' ? val('ca-ville-autre') : val('ca-ville'), val('ca-commune') === '__autre__' ? val('ca-commune-autre') : val('ca-commune')].filter(Boolean).join(', ');
    const vous = el('div'); vous.appendChild(el('p', 'pc-recap-nom', [civ, val('ca-nom')].filter(Boolean).join(' ')));
    vous.appendChild(infos([[T('Âge', 'Age'), $('ca-majorite') && $('ca-majorite').value ? texteOption('ca-majorite') : ''], [T('Ville', 'City'), ville],
      ['WhatsApp', [val('ca-indicatif'), val('ca-telephone-numero')].filter(Boolean).join(' ')], [T('E-mail', 'Email'), val('ca-email')], [T('Genre', 'Gender'), texteOption('ca-genre')]]));
    partie(T('Moi', 'Me'), numeroDe('vous'), vous);
    if (mineur()) partie(T('Mon parent ou tuteur', 'My parent or guardian'), numeroDe('parent'), infos([[T('Nom', 'Name'), [texteOption('ca-parent-civilite'), val('ca-parent-nom')].filter(Boolean).join(' ')],
      ['WhatsApp', [val('ca-parent-indicatif'), val('ca-parent-telephone-numero')].filter(Boolean).join(' ')], [T('E-mail', 'Email'), val('ca-parent-email')]]));
    const m = (id, u) => (val(id) ? val(id) + (u || '') : '');
    partie(T('Mes mensurations', 'My measurements'), numeroDe('mesures'), infos([[T('Taille', 'Height'), val('ca-taille') ? (Number(val('ca-taille')) / 100).toFixed(2).replace('.', EN ? '.' : ',') + ' m' : ''],
      [T('Poids', 'Weight'), m('ca-poids', ' kg')], [T('Vêtements', 'Clothing'), val('ca-vetements')], [T('Pointure', 'Shoe size'), val('ca-pointure')],
      [T('Poitrine', 'Chest'), m('ca-poitrine', ' cm')], [T('Tour de taille', 'Waist'), m('ca-tourtaille', ' cm')], [T('Bassin', 'Hips'), m('ca-hanches', ' cm')]]));
    if (projet) { const p = val('ca-projet') === '__autre__' ? val('ca-projet-autre') : val('ca-projet'); const info = (window.CASTINGS_INFOS || {})[p] || {}; partie(T('Le casting', 'The casting'), premiere, infos([[T('Casting', 'Casting'), p], [T('Date', 'Date'), info.date], [T('Lieu', 'Place'), info.lieu]])); }
    else if (premiere) partie(T('Mon projet', 'My plan'), premiere, infos([[T('Projet', 'Plan'), $('ca-porte') && val('ca-porte') ? texteOption('ca-porte') : ''], [T('Expérience', 'Experience'), texteOption('ca-experience')]]));
    partie(T('Mon message', 'My message'), numeroDe('profil'), infos([[T('Message', 'Message'), val('ca-message')], [T('Mon travail', 'My work'), val('ca-lien-travail')]]));
  }
  function dessinerResume() {
    if (PC) { dessinerResumeApplication(); return; }
    recap.textContent = '';
    const premiere = PC ? (projet ? numeroDe('casting') : utile(numeroDe('projet')) ? numeroDe('projet') : utile(numeroDe('experience')) ? numeroDe('experience') : 0) : 1;
    if (projet) { const p = val('ca-projet') === '__autre__' ? val('ca-projet-autre') : val('ca-projet'); const info = (window.CASTINGS_INFOS || {})[p] || {}; ligne('🎫', p, [info.date, info.lieu].filter(Boolean).join(' · '), premiere); }
    else if (premiere || !PC) ligne('🎓', [$('ca-porte') && val('ca-porte') ? texteOption('ca-porte') : '', texteOption('ca-experience')].filter(Boolean).join(' · '), val('ca-lien-travail'), premiere || 1);  // (porte : refonte du 25/11/2026)
    const age = $('ca-majorite') && $('ca-majorite').value ? texteOption('ca-majorite') : '';  // (ARTCI : majeure ou mineure)
    const civ = val('ca-genre') === 'homme' ? T('Monsieur', 'Mr') : texteOption('ca-civilite');
    ligne('👤', [civ, val('ca-nom')].filter(Boolean).join(' '), [age, [val('ca-ville') === '__autre__' ? val('ca-ville-autre') : val('ca-ville'), val('ca-commune') && val('ca-commune') !== '__autre__' ? val('ca-commune') : val('ca-commune-autre')].filter(Boolean).join(', '),
      [val('ca-indicatif'), val('ca-telephone-numero')].filter(Boolean).join(' '), val('ca-email')].filter(Boolean).join(' · '), numeroDe('vous'));
    const mesures = [val('ca-poitrine'), val('ca-tourtaille'), val('ca-hanches')].filter(Boolean);
    ligne('📏', [val('ca-taille') ? (Number(val('ca-taille')) / 100).toFixed(2).replace('.', EN ? '.' : ',') + ' m' : '', mesures.length === 3 ? mesures.join(' – ') : ''].filter(Boolean).join(' · '),
      [val('ca-poids') ? val('ca-poids') + ' kg' : '', val('ca-vetements') ? T('Taille ', 'Size ') + val('ca-vetements') : '', val('ca-pointure') ? T('Pointure ', 'Shoe ') + val('ca-pointure') : ''].filter(Boolean).join(' · '), numeroDe('mesures'));
    const vign = el('span', 'lx-vignettes');
    document.querySelectorAll(cases ? '.pc-cases .pc-case--pleine img' : '#ca-photos-apercu img').forEach((img, k) => { if (k < 5) { const i = el('i'); i.style.backgroundImage = 'url("' + img.src + '")'; vign.appendChild(i); } });
    const n = typeof photosSelectionnees !== 'undefined' ? photosSelectionnees.length : 0;
    ligne('📷', '', (n + ' photo' + (n > 1 ? 's' : '')) + ' · ' + (typeof videoChoisie !== 'undefined' && videoChoisie ? T('vidéo ajoutée', 'video added') : T('vidéo en préparation', 'video being prepared')), numeroDe('medias'), vign);
  }

  // ---------- pages des rubriques : grandes cartes avec photo à la place des listes de choix, cases photos et vidéo
  const racine = location.pathname.indexOf('/en/') === 0 ? '../' : '';
  // une liste <select> devient des cartes à toucher (la liste reste, cachée : c'est elle que lit l'envoi)
  function cartesDepuis(select, cartes) {
    const champ = select.closest('.form-champ');
    const boite = el('div', 'pc-cartes'); boite.setAttribute('role', 'radiogroup'); boite.setAttribute('aria-label', (champ.querySelector('label') || {}).textContent || '');
    cartes.forEach((c) => {
      const b = el('button', 'ct-choix pc-choix'); b.type = 'button'; b.dataset.boutonLibre = ''; b.dataset.valeur = c.valeur; b.setAttribute('role', 'radio');
      const img = el('img'); img.src = racine + c.photo; img.alt = ''; img.loading = 'lazy'; img.width = 104; img.height = 136;
      const s = el('span'); s.appendChild(el('strong', '', c.titre)); s.appendChild(el('em', '', c.texte));
      b.append(img, s);
      b.addEventListener('click', () => { if (select.value !== c.valeur) { select.value = c.valeur; select.dispatchEvent(new Event('change', { bubbles: true })); } marquer(); });
      boite.appendChild(b);
    });
    const marquer = () => boite.querySelectorAll('.pc-choix').forEach((b) => { const on = b.dataset.valeur === select.value; b.classList.toggle('choisi', on); b.setAttribute('aria-checked', String(on)); });
    select.classList.add('u-hidden'); const lab = champ.querySelector('label'); if (lab) lab.classList.add('u-lecteur-ecran');
    champ.appendChild(boite);
    select.addEventListener('change', marquer); form.addEventListener('reset', () => setTimeout(marquer, 0));
    marquer();
  }
  let cases = null;
  if (PC) {
    if ($('ca-porte') && $('ca-porte').querySelector('option[value="equipe"]')) cartesDepuis($('ca-porte'), [
      { valeur: 'academie', photo: 'assets/parcours/carte-alicia-pp.webp', titre: T('Me former au mannequinat', 'Train as a model'), texte: T('Apprendre le métier à MA2M Academy.', 'Learn the profession at MA2M Academy.') },
      { valeur: 'equipe', photo: 'assets/parcours/carte-rosemonde-pp.webp', titre: T('Me former et intégrer l’agence', 'Train and join the agency'), texte: T('Me former, puis rejoindre l’équipe de l’agence.', 'Train, then join the agency team.') },
    ]);
    if ($('ca-experience')) cartesDepuis($('ca-experience'), [
      { valeur: 'non', photo: 'assets/parcours/carte-roxaned-pp.webp', titre: T('Je débute', 'I am a beginner'), texte: T('Je n’ai jamais fait de mannequinat.', 'I have never modelled before.') },
      { valeur: 'oui', photo: 'assets/parcours/carte-mina-pp.webp', titre: T('J’ai déjà une expérience', 'I already have experience'), texte: T('J’ai déjà été mannequin.', 'I have already worked as a model.') },
    ]);
    // cases photos : 3 pour une débutante (portrait, en pied, au choix), 4 sinon (+ sans maquillage) — photosMin()
    const EX = '/assets/parcours/exemple-';
    const casesDemandees = () => [
      { cle: 'visage', titre: T('Portrait', 'Portrait'), exemple: EX + 'visage.webp' },
      { cle: 'pied', titre: T('En pied', 'Full length'), exemple: EX + 'pied.webp' },
    ].concat((typeof photosMin === 'function' ? photosMin() : 4) >= 4 ? [{ cle: 'naturel', titre: T('Sans maquillage', 'No make-up'), exemple: EX + 'naturel.webp' }] : [])
      .concat([{ cle: 'choix', titre: T('Au choix', 'Your choice'), exemple: EX + 'choix.webp' }]);
    if (window.CasesPhotos && $('ca-photos')) {
      cases = window.CasesPhotos.monter($('ca-photos'), {
        cases: casesDemandees(), cacher: [$('ca-photos-compteur'), $('ca-photos-consigne'), $('ca-photos-apercu')],
        // (photosSelectionnees : la liste lue à l'envoi, js/formulaire-candidature.js)
        quandChange: (liste) => { photosSelectionnees = liste; },   // eslint-disable-line no-global-assign
      });
      const majCases = () => cases.definirCases(casesDemandees());
      if ($('ca-experience')) $('ca-experience').addEventListener('change', majCases);
      form.addEventListener('reset', () => setTimeout(() => { cases.vider(); majCases(); }, 0));
      window.CasesCandidature = cases;   // (l'envoi attend la fin de la préparation des photos)
      const lab = document.querySelector('label[for="ca-photos"]'); if (lab) lab.textContent = T('Vos photos *', 'Your photos *');
    }
    if (window.CasesPhotos && $('ca-video')) window.CasesPhotos.monterVideo($('ca-video'), {
      etat: $('ca-video-info'), prete: () => typeof videoChoisie !== 'undefined' && !!videoChoisie, titre: T('Votre vidéo de présentation', 'Your introduction video'), aide: T('Seule ou seul, face à la caméra · 1 minute au plus', 'Alone, facing the camera · 1 minute at most'),
    });
    // envoi réussi (js/formulaire-candidature.js) : « Félicitations ! » avec des paillettes (js/rubriques.js)
    // (le formulaire est vidé après l'envoi : on retient ici si la candidature est celle d'une mineure)
    let envoiMineur = false;
    form.addEventListener('submit', () => { envoiMineur = mineur(); if (window.Rubriques) window.Rubriques.envoiCommence($('ca-msg'), $('ca-msg')); }, true);
    document.addEventListener('ma2m:candidature-envoyee', (e) => {
      if (!e.detail || !e.detail.complet || !window.Rubriques) return;
      if (e.detail.mineur) envoiMineur = true;
      const ecran = form.closest('.pc-ecran'); if (ecran && ecran.hidden) window.Rubriques.montrerId(ecran.id);
      // (30/11/2026, propriétaire) tout est arrivé (jauges vertes) : bouton VERT ; le toucher ouvre « Félicitations ! »
      window.Rubriques.envoiFini(navResume, () => {
        const merci = el('div', 'ct-merci');
        [$('ca-msg'), $('ca-fiche-inscription')].filter(Boolean).forEach((x) => merci.appendChild(x));
        form.after(merci); form.classList.add('u-hidden'); barre.hidden = true;
        // (30/11/2026, visite d'une maman : rien ne disait au parent qu'il devait répondre) mineure : le parent est prévenu
        window.Rubriques.feliciter(merci, envoiMineur ? T('Votre parent ou tuteur va recevoir un message de l’agence : votre candidature sera étudiée dès qu’il l’aura confirmée.', 'Your parent or guardian will receive a message from the agency: your application will be reviewed as soon as they confirm it.') : '', EN ? '/en/' : '/');
      });
    });
  }

  // ---------- castings en cartes (« Postuler à un casting »)
  const PHOTOS = ['assets/cours-talons/mannequin-podium.jpg?v=2', 'assets/cours-talons/galerie-tailleur.jpg?v=1', 'assets/cours-talons/galerie-blanc.jpg?v=1', 'assets/cours-talons/galerie-drapeau.jpg?v=1'];
  function dessinerCastings() {
    const select = $('ca-projet');
    if (!select) return;
    let boite = $('lx-castings');
    if (!boite) {
      boite = el('div', 'lx-castings'); boite.id = 'lx-castings'; boite.setAttribute('role', 'radiogroup'); boite.setAttribute('aria-label', T('Castings ouverts', 'Open castings'));
      const champ = select.closest('.form-champ'); champ.classList.add('lx-champ-discret'); champ.parentNode.insertBefore(boite, champ);
      const lien = el('button', 'lx-casting-autre', T('Mon casting n’est pas dans la liste', 'My casting is not in the list')); lien.type = 'button'; lien.dataset.boutonLibre = ''; lien.id = 'lx-casting-autre';
      lien.addEventListener('click', () => { select.value = '__autre__'; select.dispatchEvent(new Event('change', { bubbles: true })); majCartes(); const a = $('ca-projet-autre'); if (a) a.focus(); });
      boite.after(lien);
    }
    boite.textContent = '';
    const infos = window.CASTINGS_INFOS || {};
    Array.from(select.options).filter((o) => o.value && o.value !== '__autre__').forEach((o, k) => {
      const i = infos[o.value] || {};
      const carte = el('button', 'lx-casting'); carte.type = 'button'; carte.dataset.boutonLibre = ''; carte.setAttribute('role', 'radio'); carte.dataset.valeur = o.value;
      const ph = el('span', 'lx-casting-photo'); ph.style.backgroundImage = 'url("' + racine + PHOTOS[k % PHOTOS.length] + '")'; ph.setAttribute('aria-hidden', 'true'); carte.appendChild(ph);
      const t = el('span', 'lx-casting-texte');
      t.appendChild(el('small', '', T('Casting ouvert', 'Open casting')));
      t.appendChild(el('b', '', o.textContent.trim()));
      if (i.description) t.appendChild(el('span', 'lx-casting-desc', i.description));
      const meta = el('span', 'lx-casting-meta');
      if (i.date) meta.appendChild(el('i', '', '📅 ' + i.date));
      if (i.lieu) meta.appendChild(el('i', '', '📍 ' + i.lieu));
      if (meta.children.length) t.appendChild(meta);
      carte.appendChild(t);
      carte.addEventListener('click', () => { select.value = o.value; select.dispatchEvent(new Event('change', { bubbles: true })); majCartes(); });
      boite.appendChild(carte);
    });
    majCartes();
  }
  function majCartes() {
    const v = $('ca-projet') ? $('ca-projet').value : '';
    document.querySelectorAll('#lx-castings .lx-casting').forEach((c) => { const on = c.dataset.valeur === v; c.classList.toggle('choisi', on); c.setAttribute('aria-checked', on ? 'true' : 'false'); });
    const a = $('lx-casting-autre'); if (a) a.classList.toggle('choisi', v === '__autre__');
  }
  if (projet) {
    // (les cartes montrent déjà la description de chaque casting : pas de doublon sous la liste)
    const desc = $('ca-projet-description'); if (desc) desc.classList.add('lx-champ-discret');
    dessinerCastings();
    document.addEventListener('ma2m:castings', dessinerCastings);   // (liste des castings chargée : js/formulaire-candidature.js)
    $('ca-projet').addEventListener('change', majCartes);
  }

  // ---------- après l'envoi (le formulaire est vidé) et reprise d'un envoi coupé : on reste sur le message
  form.addEventListener('reset', () => setTimeout(() => {
    consigneResume.hidden = true;
    if (!PC) { recap.textContent = ''; navResume.hidden = true; autre.classList.remove('u-hidden'); }
    if (projet) majCartes();
  }, 0));
  autre.addEventListener('click', () => { consigneResume.hidden = false; navResume.hidden = false; autre.classList.add('u-hidden'); const m = $('ca-msg'); if (m) { m.className = 'form-msg'; m.textContent = ''; } montrer(1); });
  const msgEnvoi = $('ca-msg');
  if (msgEnvoi && typeof MutationObserver === 'function') {
    new MutationObserver(() => { if (msgEnvoi.textContent.trim() && courante !== DEFS.length + 1) montrer(DEFS.length + 1, false); }).observe(msgEnvoi, { childList: true, characterData: true, subtree: true });
  }
  montrer(utiles()[0], false);
  // Retour du téléphone : la question d'avant ; page rechargée : la question où l'on était (js/rubriques.js, chargé après
  // ce script : la demande attend dans window.MA2M_ETAPES)
  if (PC) {
    const cfgEtapes = { form, utiles, courante: () => courante, montrer, occupe: () => false };
    if (window.Rubriques && window.Rubriques.etapes) window.Rubriques.etapes(cfgEtapes); else (window.MA2M_ETAPES = window.MA2M_ETAPES || []).push(cfgEtapes);
  }
  // (essais et autres scripts) étape affichée : numéro, nom (« vous », « medias », « resume »…), et y aller
  window.CandidatureEtapes = { montrer: (n, defiler) => montrer(n, defiler), etape: () => courante, nom: () => tous()[courante - 1].dataset.nom, numeroDe };
})();
