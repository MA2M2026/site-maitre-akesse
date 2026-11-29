// Cases photos et case vidéo (29/11/2026, maquette validée par la propriétaire) : au lieu d'un bouton « Choisir des
// fichiers », une case par photo demandée, avec une photo d'exemple et son nom (« Visage », « En pied »…). La personne
// touche une case, choisit SA photo, qui prend la place de l'exemple ; ✕ la retire. Même chose pour la vidéo : une case.
// Partagé par tous les formulaires des rubriques (js/cours-talons.js, js/formulaire-candidature.js) ; css/rubriques.css.
// (data-bouton-libre : les cases gardent leur propre style, css/bouton-ma2m.css)
// Les photos sont préparées dès qu'elles sont choisies (preparerPhotosEnvoi, js/app.js), comme avant.
/* global preparerPhotosEnvoi, textePhotosIllisibles */
(function () {
  'use strict';
  const T = (fr, en) => (document.documentElement.lang === 'en' ? en : fr);

  // entree : le champ <input type="file" multiple> d'origine (caché : il reste le repère du formulaire, ex. pour le
  // focus d'une erreur) ; options.cases : [{ titre, exemple }] ; options.quandChange(fichiers) : photos prêtes, dans
  // l'ordre des cases (cases vides omises)
  function monter(entree, options) {
    const cases = [];               // { titre, exemple, fichier, adresse, enCours, erreur }
    let enPreparation = 0, chaine = Promise.resolve(), choisie = -1;
    const boite = document.createElement('div'); boite.className = 'pc-cases'; boite.setAttribute('role', 'group');
    const info = document.createElement('p'); info.className = 'pc-cases-info'; info.setAttribute('aria-live', 'polite');
    const choix = document.createElement('input'); choix.type = 'file'; choix.accept = entree.accept || 'image/*'; choix.className = 'u-hidden';
    choix.setAttribute('aria-hidden', 'true'); choix.tabIndex = -1;
    entree.classList.add('u-hidden');
    entree.before(boite); boite.after(info, choix);
    (options.cacher || []).forEach((el) => el && el.classList.add('u-hidden'));

    const fichiers = () => cases.map((c) => c.fichier).filter(Boolean);
    const signaler = () => { if (options.quandChange) options.quandChange(fichiers()); };
    function dessiner() {
      boite.innerHTML = '';
      boite.dataset.nombre = String(cases.length);
      cases.forEach((c, k) => {
        const el = document.createElement('div'); el.className = 'pc-case' + (c.fichier ? ' pc-case--pleine' : '') + (c.enCours ? ' pc-case--attente' : '');
        const b = document.createElement('button'); b.type = 'button'; b.className = 'pc-case-choisir'; b.dataset.boutonLibre = '';
        b.setAttribute('aria-label', (c.fichier ? T('Remplacer la photo : ', 'Replace the photo: ') : T('Choisir la photo : ', 'Choose the photo: ')) + c.titre);
        const img = document.createElement('img'); img.alt = ''; img.loading = 'lazy';
        // (29/11/2026, propriétaire) case vide : pas d'image d'exemple, seulement le « + » et le nom de la photo demandée
        if (c.fichier) { if (!c.adresse) c.adresse = URL.createObjectURL(c.fichier); img.src = c.adresse; }
        const nom = document.createElement('span'); nom.className = 'pc-case-nom'; nom.textContent = c.titre;
        const signe = document.createElement('i'); signe.setAttribute('aria-hidden', 'true'); signe.className = 'pc-case-signe';
        signe.textContent = c.enCours ? '…' : c.fichier ? '✓' : '+';
        if (c.fichier) b.append(img); else b.append(Object.assign(document.createElement('span'), { className: 'pc-case-vide' }));
        b.append(signe, nom);
        b.addEventListener('click', () => { choisie = k; choix.value = ''; choix.click(); });
        el.appendChild(b);
        if (c.fichier) {
          const x = document.createElement('button'); x.type = 'button'; x.className = 'pc-case-retirer'; x.dataset.boutonLibre = ''; x.textContent = '✕';
          x.setAttribute('aria-label', T('Retirer la photo : ', 'Remove the photo: ') + c.titre);
          x.addEventListener('click', () => { if (c.adresse) URL.revokeObjectURL(c.adresse); c.fichier = null; c.adresse = null; dessiner(); signaler(); });
          el.appendChild(x);
        }
        boite.appendChild(el);
      });
      const n = fichiers().length;
      if (!enPreparation && !info.classList.contains('err')) info.textContent = n ? T(`${n} photo${n > 1 ? 's' : ''} sur ${cases.length}.`, `${n} photo${n > 1 ? 's' : ''} out of ${cases.length}.`) : '';
    }
    choix.addEventListener('change', () => {
      const f = choix.files && choix.files[0], k = choisie, c = cases[k];
      choix.value = '';
      if (!f || !c) return;
      enPreparation++; c.enCours = true; info.className = 'pc-cases-info'; info.textContent = T('Préparation de la photo…', 'Preparing the photo…'); dessiner();
      const travail = chaine.then(() => preparerPhotosEnvoi([f])).then(({ pretes, illisibles, pasPhotos }) => {
        if (pretes[0]) { if (c.adresse) URL.revokeObjectURL(c.adresse); c.fichier = pretes[0]; c.adresse = null; }
        enPreparation--; c.enCours = false; info.textContent = '';
        if (!pretes[0]) { info.className = 'pc-cases-info err'; info.textContent = typeof textePhotosIllisibles === 'function' ? textePhotosIllisibles(illisibles, pasPhotos) : T('Cette photo n’a pas pu être lue.', 'This photo could not be read.'); }
        dessiner(); signaler();
      });
      chaine = travail.catch(() => { enPreparation = Math.max(0, enPreparation - 1); c.enCours = false; dessiner(); });
    });

    const api = {
      // nouvelles cases (ex. 5 photos pour un concours, 1 pour l'élégance) : chaque photo déjà choisie suit SA case (même
      // « cle » : visage, pied…) ; une photo dont la case n'est plus demandée est retirée, et la personne en est prévenue
      definirCases(liste) {
        const avant = cases.splice(0);
        liste.forEach((d) => { const v = avant.find((c) => c.cle === d.cle); if (v) avant.splice(avant.indexOf(v), 1); cases.push(Object.assign(v || { fichier: null, adresse: null, enCours: false }, d)); });
        const retirees = avant.filter((c) => c.fichier);
        avant.forEach((c) => c.adresse && URL.revokeObjectURL(c.adresse));
        info.className = 'pc-cases-info';
        dessiner(); signaler();
        if (retirees.length) info.textContent = T('Photo retirée (plus demandée) : ', 'Photo removed (no longer needed): ') + retirees.map((c) => c.titre).join(', ') + '.';
      },
      fichiers,
      enPreparation: () => enPreparation,
      attendre: () => chaine,
      // (une erreur du formulaire, ex. « Ajoutez vos 5 photos » : on montre la première case vide)
      premiereVide: () => boite.querySelector('.pc-case:not(.pc-case--pleine) .pc-case-choisir') || boite.querySelector('.pc-case-choisir'),
      vider() { cases.forEach((c) => { if (c.adresse) URL.revokeObjectURL(c.adresse); c.fichier = null; c.adresse = null; }); info.className = 'pc-cases-info'; dessiner(); signaler(); },
    };
    api.definirCases(options.cases || []);
    return api;
  }

  // case vidéo : entree = le champ vidéo d'origine (son traitement ne change pas) ; options.titre, options.etat :
  // l'élément où le formulaire écrit l'état de la vidéo (la case est revue à chaque changement) ; options.prete() : le
  // formulaire a bien une vidéo prête (la case passe alors en « pleine ») ; ✕ retire la vidéo (champ vidé, « change »)
  function monterVideo(entree, options) {
    const el = document.createElement('div'); el.className = 'pc-case pc-case--video';
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pc-case-choisir'; b.dataset.boutonLibre = '';
    const signe = document.createElement('i'); signe.setAttribute('aria-hidden', 'true'); signe.className = 'pc-case-signe'; signe.textContent = '▶';
    const nom = document.createElement('span'); nom.className = 'pc-case-nom';
    const aide = document.createElement('small'); aide.className = 'pc-case-aide';
    b.append(signe, nom, aide);
    b.addEventListener('click', () => entree.click());
    const x = document.createElement('button'); x.type = 'button'; x.className = 'pc-case-retirer'; x.textContent = '✕'; x.dataset.boutonLibre = '';
    x.setAttribute('aria-label', T('Retirer la vidéo', 'Remove the video'));
    x.addEventListener('click', () => { entree.value = ''; entree.dispatchEvent(new Event('change', { bubbles: true })); });
    el.append(b, x);
    entree.classList.add('u-hidden');
    entree.before(el);
    const maj = () => {
      const choisie = !!entree.files && !!entree.files.length;
      const prete = choisie && (options.prete ? !!options.prete() : /^✓/.test(((options.etat && options.etat.textContent) || '').trim()));
      x.hidden = !choisie;
      el.classList.toggle('pc-case--pleine', prete);
      signe.textContent = prete ? '✓' : '▶';
      nom.textContent = typeof options.titre === 'function' ? options.titre() : options.titre;
      aide.textContent = prete ? T('Touchez pour changer de vidéo', 'Tap to change the video') : (typeof options.aide === 'function' ? options.aide() : options.aide || T('Touchez pour choisir votre vidéo', 'Tap to choose your video'));
      b.setAttribute('aria-label', nom.textContent + ' — ' + aide.textContent);
    };
    if (options.etat && window.MutationObserver) new MutationObserver(maj).observe(options.etat, { childList: true, characterData: true, subtree: true, attributes: true });
    entree.addEventListener('change', maj);
    maj();
    return { maj };
  }

  window.CasesPhotos = { monter, monterVideo };
})();
