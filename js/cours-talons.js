// Page « Cours de talons » (Atelier Talons & Élégance, cours-talons.html et en/cours-talons.html, 08/11/2026).
// Inscription en 4 étapes : formule → la personne → 2 à 5 photos + une vidéo de sa marche → paiement Wave
// maintenant ou plus tard. Les photos et la vidéo partent vers Google Drive (sous-dossier « Cours de
// talons », même programme que les candidatures) au clic sur « Envoyer », sous les yeux de la personne (jauges),
// ALLÉGÉES (10/11/2026 : l'envoi faisait attendre plusieurs minutes et décourageait les élèves ; photos 1600 px,
// vidéo 480p, 1 minute au plus), avec une jauge par photo et une pour la vidéo, qui passent au vert une fois
// arrivées ; puis la ligne est enregistrée par le serveur du site
// (anti-robots, table cours_talons, supabase-cours-talons.sql) : le statut et le montant sont décidés par la base.
// Si le SQL n'est pas encore installé, l'inscription est proposée par WhatsApp (rien n'est perdu).
// Outils partagés (js/app.js) : insererAvecPatience, envoyerPhotosAvecJauges, envoyerVideoVersDrive, majJauge,
// afficherMsg, enMo, dureeVideo, composerTelephone… ; allègement des vidéos : js/video-allegee.js.
(function () {
  'use strict';
  const form = document.getElementById('form-talons');
  if (!form) return;
  const $ = (id) => document.getElementById(id);
  // Prix (décision de la propriétaire, 08/11/2026) : le groupe est un forfait de 4 dimanches par mois (prix du mois :
  // js/talons-commun.js) ; le privé se paie à la séance (à l'extérieur : 30 000 au départ, l'agence ajuste jusqu'à
  // 35 000 selon le lieu). La base reste seule juge du montant enregistré (cours_talons_montant, et pour le groupe le
  // déclencheur cours_talons_avant_inscription de supabase-programme-talons.sql).
  const PRIX = { groupe: window.TalonsCommun.PRIX_MOIS, prive_salle: 25000, prive_exterieur: 30000 };
  const WHATSAPP_AGENCE = window.TalonsCommun.NUMERO_AGENCE;  // js/talons-commun.js
  // 2 à 5 photos ; vidéo de 1 minute au plus (décisions de la propriétaire, 10/11/2026). Le programme Google Drive
  // refuse plus de 60 Mo : la vidéo est allégée en 480p (environ 6 Mo la minute) et son poids final est vérifié.
  // (29/11/2026, décision de la propriétaire) concours de Miss ou de beauté : 5 photos et la vidéo de la marche,
  // obligatoires ; pour les autres (élégance, événement… les mamans) : 1 photo suffit, la vidéo est facultative.
  const PHOTOS_MAX = 5;
  const concours = () => ['miss', 'beaute'].includes($('ct-objectif').value);
  const photosMin = () => (concours() ? 5 : 1);
  const videoRequise = () => concours();
  const VIDEO_MAX_SECONDES = VIDEO_DUREE_MAX_SECONDES;  // (js/app.js)
  const VIDEO_MAX_OCTETS = VIDEO_ENVOI_MAX_OCTETS, VIDEO_MAX_ORIGINAL = VIDEO_ORIGINALE_MAX_OCTETS;  // (js/app.js)
  const ALLEGEMENT = VIDEO_ALLEGEMENT_RAPIDE;  // (js/app.js : 480p, ~6 Mo la minute)
  const fcfa = enFcfa;  // (js/app.js, comme LIEN_WAVE_AGENCE : le lien Wave des mensualités)

  remplirIndicatifs($('ct-indicatif'));
  remplirIndicatifs($('ct-parent-indicatif'));

  // ---------- état
  let etape = 1;
  let ecransPrets = false;   // (les écrans du formulaire sont prêts : voir ETAPES plus bas)
  let photos = [];
  let casesPhotos = null, caseVideo = null;   // cases photos et vidéo (js/cases-photos.js), créées plus bas
  let video = null, videoEnPreparation = null, numeroVideo = 0;
  // nouvel essai après une coupure : même identifiant (la base ne double pas l'inscription) et photos / vidéo déjà
  // envoyées vers Drive gardées (oubliées dès qu'on change les photos ou la vidéo)
  // (15/11/2026) ce numéro est aussi celui de l'envoi vers Drive : nouvelles photos ou nouvelle vidéo = nouveau numéro
  // (le programme Google réutilise le dossier d'un même numéro : il ne doit pas resservir les anciennes photos)
  let idInscription = crypto.randomUUID();
  // Ce qui est déjà arrivé sur Drive { liens, dossier, video } : gardé pour un nouvel essai (rien n'est renvoyé en
  // double), oublié dès qu'on change les photos ou la vidéo. envoiEnCours : jauges de l'envoi affichées.
  // (rangs : numéros des photos réellement envoyées, une photo illisible étant laissée de côté)
  let dejaEnvoye = { liens: [], rangs: [], dossier: null, video: null }, envoiEnCours = false;
  // (nouveau numéro seulement si l'inscription n'a encore jamais été tentée : sinon, elle est peut-être déjà
  // enregistrée, réponse perdue, et le même numéro évite de la doubler)
  let inscriptionTentee = false;
  function mediasChanges() { dejaEnvoye = { liens: [], rangs: [], dossier: null, video: null }; if (!inscriptionTentee) idInscription = crypto.randomUUID(); }

  const formule = () => (form.querySelector('input[name="formule"]:checked') || {}).value || '';
  const decision = () => (form.querySelector('input[name="decision"]:checked') || {}).value || '';
  // (14/11/2026, décision de la propriétaire) parcours, en groupe comme en privé : « Je débute » (tout le programme dans
  // l'ordre) ou « J'ai déjà la base » (elle coche ses thèmes, 1 ou 2 mois chacun ; en privé, 4 séances par mois).
  // Les thèmes sont lus dans la section « Le programme » de la page (#programme) : un seul endroit, traduit en anglais.
  const parcours = () => (form.querySelector('input[name="parcours"]:checked') || {}).value || '';
  const PROGRAMME = Array.from(document.querySelectorAll('.lx-prog-section .lx-prog-mois[data-module]')   /* (le programme peut être coupé en écrans) */).map((li) => ({
    module: +li.dataset.module, titre: li.querySelector('h3').textContent.trim(), themes: Array.from(li.querySelectorAll('ol li')).map((x) => x.textContent.trim()) }));
  const TITRE_SUITE = ((document.querySelector('.lx-prog-section .lx-prog-mois--suite h3') || {}).textContent || '').trim();
  const titreModule = (m) => (PROGRAMME.find((x) => x.module === m) || {}).titre || TITRE_SUITE;
  // modules choisis, dans l'ordre, répétés selon la durée : {3,3,4} = La prestance 2 mois puis Le podium 1 mois
  // (privé : 7 mois de thèmes au plus, soit 28 séances — le privé est limité à 30 ; la base applique la même règle)
  const MAX_MOIS_PRIVE = 7;
  const modulesTous = () => (parcours() !== 'base' ? [] : Array.from(form.querySelectorAll('#ct-themes input[type="checkbox"]:checked'))
    .flatMap((c) => Array(Math.max(1, Math.min(2, parseInt(($('ct-duree-' + c.value) || {}).value, 10) || 1))).fill(+c.value)));
  const modulesChoisis = () => modulesTous().slice(0, formule() === 'groupe' ? 12 : MAX_MOIS_PRIVE);
  const nbSeances = () => (formule() === 'groupe' ? 4 : parcours() === 'base' ? Math.max(1, Math.min(30, 4 * modulesChoisis().length)) : Math.max(1, Math.min(30, parseInt($('ct-nb').value, 10) || 1)));
  // (14/11/2026) groupe sur plusieurs mois : 30 000 le mois, payé d'un coup ou mois par mois (la base décide du montant)
  const nbMois = () => (formule() !== 'groupe' ? 1 : parcours() === 'base' ? Math.max(1, modulesChoisis().length) : Math.max(1, Math.min(12, parseInt($('ct-mois').value, 10) || 1)));
  const paiementMois = () => (nbMois() > 1 && (form.querySelector('input[name="paiement"]:checked') || {}).value === 'mensuel' ? 'mensuel' : 'tout');
  const civilite = () => (form.querySelector('input[name="civilite"]:checked') || {}).value || '';
  const montant = () => (formule() === 'groupe' ? PRIX.groupe * (paiementMois() === 'mensuel' ? 1 : nbMois()) : (PRIX[formule()] || 0) * nbSeances());
  // (22/11/2026, minimisation ARTCI, décision de la propriétaire) « 18 ans ou plus » ou « moins de 18 ans », plus d'âge
  const mineure = () => $('ct-majorite').value === 'mineure';

  function texteTotal() {
    const f = formule();
    if (!f) return '';
    if (f === 'groupe') {
      const m = nbMois();
      if (m === 1) return T('Total : ', 'Total: ') + fcfa(PRIX.groupe) + T(' pour les 4 séances (4 dimanches).', ' for the 4 sessions (4 Sundays).');
      if (paiementMois() === 'mensuel') return T(`À payer maintenant : ${fcfa(PRIX.groupe)} (le premier mois), puis ${fcfa(PRIX.groupe)} chaque mois, ${m} mois en tout (${4 * m} dimanches).`,
        `To pay now: ${fcfa(PRIX.groupe)} (the first month), then ${fcfa(PRIX.groupe)} each month, ${m} months in all (${4 * m} Sundays).`);
      return T(`Total : ${fcfa(montant())} pour ${m} mois (${4 * m} dimanches).`, `Total: ${fcfa(montant())} for ${m} months (${4 * m} Sundays).`);
    }
    const n = nbSeances(), s = n > 1 ? 's' : '';
    if (f === 'prive_salle') return T(`Total : ${fcfa(montant())} pour ${n} séance${s} de 2 h dans notre salle.`, `Total: ${fcfa(montant())} for ${n} 2-hour session${s} in our studio.`);
    return T(`Total : à partir de ${fcfa(montant())} pour ${n} séance${s} de 2 h (30 000 à 35 000 FCFA la séance selon le lieu ; l'agence vous confirme le prix exact).`,
      `Total: from ${fcfa(montant())} for ${n} 2-hour session${s} (30,000 to 35,000 FCFA per session depending on the place; the agency confirms the exact price).`);
  }
  // la liste des thèmes à cocher (« J'ai déjà la base ») : titre, ses 4 séances, 1 ou 2 mois
  (function dessinerThemes() {
    const boite = $('ct-themes');
    if (!boite) return;
    PROGRAMME.forEach((m) => {
      const l = document.createElement('div'); l.className = 'ct-theme';
      const lab = document.createElement('label'); lab.className = 'ct-theme-case';
      const c = document.createElement('input'); c.type = 'checkbox'; c.value = String(m.module); c.id = 'ct-theme-' + m.module;
      const t = document.createElement('span'); const b = document.createElement('strong'); b.textContent = m.titre;
      const e = document.createElement('em'); e.textContent = m.themes.join(' · ');
      t.appendChild(b); t.appendChild(e); lab.appendChild(c); lab.appendChild(t);
      const d = document.createElement('select'); d.id = 'ct-duree-' + m.module; d.setAttribute('aria-label', T('Durée : ', 'Length: ') + m.titre);
      [1, 2].forEach((n) => { const o = document.createElement('option'); o.value = String(n); o.textContent = T(n + ' mois', n + (n > 1 ? ' months' : ' month')); d.appendChild(o); });
      l.appendChild(lab); l.appendChild(d); boite.appendChild(l);
      c.addEventListener('change', majFormule); d.addEventListener('change', majFormule);
    });
  })();
  // « Votre programme » : ce qu'elle suivra, mois après mois (le privé : 4 séances par mois de programme)
  function dessinerProgrammeChoisi() {
    const boite = $('ct-programme-choisi'), liste = boite.querySelector('ol');
    const f = formule(), p = parcours();
    let mois = [];
    if (f && p === 'base') mois = modulesChoisis();
    else if (f && p === 'debut') mois = Array.from({ length: f === 'groupe' ? nbMois() : Math.ceil(nbSeances() / 4) }, (_, i) => Math.min(i + 1, 7));
    liste.textContent = '';
    mois.forEach((m, i) => {
      const li = document.createElement('li');
      const n = document.createElement('small'); n.textContent = f === 'groupe' ? T('Mois ', 'Month ') + (i + 1) : T('Séances ', 'Sessions ') + (4 * i + 1) + '–' + Math.min(4 * i + 4, nbSeances());
      const t = document.createElement('span'); t.textContent = titreModule(m) + (i > 0 && mois[i - 1] === m && m < 7 ? T(' (approfondissement)', ' (going further)') : '');
      li.appendChild(n); li.appendChild(t); liste.appendChild(li);
    });
    boite.classList.toggle('u-hidden', !mois.length);
  }
  // ---------- (14 et 15/11/2026, maquettes validées : maquettes/creneaux-prives.html et creneaux-prives-v2.html) cours
  // privés : trois façons — « je choisis maintenant » (créneaux libres, gardés 48 h), « je choisirai après mon
  // paiement » (sur son lien personnel), « dates à convenir ensemble ». Le choix des créneaux est commun avec la page de
  // l'élève : js/talons-creneaux.js. Base : supabase-creneaux-prives.sql ; pas encore collé → « à convenir » seulement.
  const TCr = window.TalonsCreneaux;
  const prive = () => !!formule() && formule() !== 'groupe';
  const choixCreneaux = () => (form.querySelector('input[name="choix_creneaux"]:checked') || {}).value || '';
  const convenir = () => choixCreneaux() === 'convenir';
  const maintenantChoisi = () => choixCreneaux() === 'maintenant';
  const selecteur = TCr.creer({
    jours: $('ct-jours'), heures: $('ct-heures'), liste: $('ct-choisis'), titre: $('ct-choisis-titre'), repeter: $('ct-repeter'), en: EN, nb: () => nbSeances(),
    lire: (du, jours) => (typeof sb !== 'undefined' && sb ? sb.rpc('cours_talons_creneaux_libres', { p_du: du, p_jours: jours }).then((r) => (r.error ? null : r.data)) : null),
    trop: (nb) => afficherMsg(msg, T('Vous avez déjà choisi vos ' + nb + ' séances : retirez-en une pour en choisir une autre.', 'You have already chosen your ' + nb + ' sessions: remove one to choose another.'), 'err'),
    change: () => { msg.className = 'form-msg'; msg.textContent = ''; majCreneaux(); }
  });
  const choisis = () => selecteur.choisis();
  function majCreneaux() {
    const p = prive();
    if (p && selecteur.etat() === null) selecteur.charger();
    // base pas prête : seulement « à convenir »
    const pret = selecteur.etat() !== false;
    if (!pret && p) { form.querySelector('input[name="choix_creneaux"][value="convenir"]').checked = true; }
    $('ct-facon-maintenant').classList.toggle('u-hidden', !pret);
    $('ct-facon-apres').classList.toggle('u-hidden', !pret);
    selecteur.ajuster();
    $('ct-bloc-facons').classList.toggle('u-hidden', !p);
    $('ct-bloc-creneaux').classList.toggle('u-hidden', !p || !maintenantChoisi());
    $('ct-bloc-dispo').classList.toggle('u-hidden', !p || !convenir());
    if (p && maintenantChoisi()) selecteur.dessiner();
    if (ecransPrets) rafraichir();   // (le compteur suit aussi les changements faits par le programme)
  }
  form.querySelectorAll('input[name="choix_creneaux"]').forEach((r) => r.addEventListener('change', majCreneaux));
  function majFormule() {
    const f = formule();
    $('ct-bloc-prive').classList.toggle('u-hidden', !f || f === 'groupe');
    $('ct-bloc-adresse').classList.toggle('u-hidden', f !== 'prive_exterieur');
    majCreneaux();
    const base = parcours() === 'base';
    $('ct-bloc-parcours').classList.toggle('u-hidden', !f);
    $('ct-bloc-themes').classList.toggle('u-hidden', !base);
    $('ct-bloc-groupe').classList.toggle('u-hidden', f !== 'groupe' || !parcours());
    $('ct-champ-mois').classList.toggle('u-hidden', base);
    $('ct-champ-nb').classList.toggle('u-hidden', base);
    $('ct-bloc-paiement-mois').classList.toggle('u-hidden', f !== 'groupe' || nbMois() === 1);
    form.querySelectorAll('#ct-themes .ct-theme').forEach((t) => t.classList.toggle('choisi', t.querySelector('input').checked));
    dessinerProgrammeChoisi();
    $('ct-total').textContent = texteTotal();
    $('ct-total-final').textContent = texteTotal();
    $('ct-lien-wave').href = LIEN_WAVE_AGENCE + montant();
    dessinerMoyens();
    if (ecransPrets) rafraichir();   // (le compteur suit aussi les changements faits par le programme)
  }
  // (13/11/2026, maquette premium validée) moyens allumés par l'agence en tuiles ; Wave garde son lien, les autres
  // affichent le numéro (ou le lien de la carte, ou le RIB) — js/moyens-paiement.js
  const MP = window.MoyensPaiement;
  let moyens = [{ code: 'wave', nom: 'Wave' }], moyenChoisi = 'wave';
  // le moyen montré est celui qui est enregistré (si Wave est éteint, le premier moyen allumé)
  const moyenActuel = () => moyens.find((x) => x.code === moyenChoisi) || moyens[0];
  // (01/12/2026, décision de la propriétaire) paiement en ligne GeniusPay ouvert (au moins un moyen allumé « en ligne ») :
  // « Je paie maintenant » ne permet plus d'envoyer sans payer. Plus de tuiles, de lien Wave ni de référence à recopier :
  // « Payer … » enregistre le dossier (« paiement en cours », invisible pour l'agence), puis ouvre la page de paiement
  // sécurisée ; l'inscription n'est confirmée qu'une fois le paiement reçu (supabase-paiement-talons.sql, api/_paiement.js).
  let enLigne = false;
  const payerEnLigne = () => enLigne && decision() === 'maintenant';
  const texteEnvoyer = $('ct-envoyer').textContent;
  // (01/12/2026, propriétaire après son essai : « la personne peut cliquer sur Envoyer sans avoir payé ») paiement à la
  // main : 1. elle paie (lien Wave, ou numéro Orange / MTN), 2. elle revient, écrit le numéro qui a payé et touche
  // « J'ai payé, envoyer mon dossier » ; le bouton reste grisé avant. L'agence vérifie ensuite avec ce numéro.
  // (relecture) le numéro écrit suffit à allumer le bouton (pas de « Payer avec Wave » à retoucher après un rechargement :
  // jamais de second paiement) ; carte ou virement : la référence du paiement à la place du numéro.
  const payerMain = () => !enLigne && decision() === 'maintenant';
  const parTelephone = () => ['carte', 'virement'].indexOf(moyenActuel().code) < 0;
  const numeroPayeur = () => $('ct-ref-wave').value.trim();
  const numeroPayeurValide = () => (parTelephone() ? MP.numeroValide(numeroPayeur()) : numeroPayeur().length >= 3);
  const paiementPret = () => !payerMain() || numeroPayeurValide();
  function majBoutonEnvoyer() {
    $('ct-envoyer').textContent = payerEnLigne() ? T('Payer ', 'Pay ') + fcfa(montant()) + T(' en ligne', ' online')
      : payerMain() ? T('J’ai payé, envoyer mon dossier', 'I have paid, send my file') : texteEnvoyer;
    $('ct-envoyer').setAttribute('aria-disabled', paiementPret() ? 'false' : 'true');
  }
  function dessinerMoyens() {
    if (!MP) return;
    const m = moyenActuel();
    $('ct-moyens').innerHTML = enLigne ? MP.enLigne(moyens, montant()) : MP.choix(moyens, m.code, 'talons');
    $('ct-lien-wave').classList.toggle('u-hidden', enLigne || m.code !== 'wave');
    $('ct-consigne').innerHTML = enLigne ? '' : MP.consigne(m, montant(), 'talons');
    $('ct-ref-wave').closest('.form-champ').classList.toggle('u-hidden', enLigne);
    const tel = parTelephone(), champ = $('ct-ref-wave');
    form.querySelector('label[for="ct-ref-wave"]').textContent = tel ? T('Numéro de téléphone qui a payé *', 'Phone number that paid *') : T('Référence du paiement *', 'Payment reference *');
    champ.type = tel ? 'tel' : 'text'; champ.inputMode = tel ? 'tel' : 'text'; champ.maxLength = tel ? 20 : 120; champ.placeholder = tel ? '07 00 00 00 00' : T('Ex. : T_ABC123…', 'E.g. T_ABC123…');
    const nomM = MP.nom(m.code);
    $('ct-etapes-paiement').innerHTML = enLigne ? '' : '<ol class="ct-etapes-liste"><li>' + (m.code === 'wave'
      ? T('Payez <b>' + fcfa(montant()) + '</b> avec Wave : touchez « Payer avec Wave ».', 'Pay <b>' + fcfa(montant()) + '</b> with Wave: tap “Pay with Wave”.')
      : tel ? T('Payez <b>' + fcfa(montant()) + '</b> par ' + nomM + ' au numéro de l’agence ci-dessous.', 'Pay <b>' + fcfa(montant()) + '</b> by ' + nomM + ' to the agency number below.')
      : T('Payez <b>' + fcfa(montant()) + '</b> par ' + nomM + ' avec les informations ci-dessous.', 'Pay <b>' + fcfa(montant()) + '</b> by ' + nomM + ' using the details below.')) +
      '</li><li>' + (tel ? T('Revenez sur cette page, écrivez le numéro qui a payé, puis touchez « J’ai payé, envoyer mon dossier ».', 'Come back to this page, enter the number that paid, then tap “I have paid, send my file”.')
        : T('Revenez sur cette page, écrivez la référence du paiement, puis touchez « J’ai payé, envoyer mon dossier ».', 'Come back to this page, enter the payment reference, then tap “I have paid, send my file”.')) + '</li></ol>';
    majBoutonEnvoyer();
  }
  const moyensCharges = MP && typeof sb !== 'undefined' && sb
    ? MP.charger(sb).then((l) => { moyens = l; enLigne = l.some((m) => m.en_ligne); dessinerMoyens(); }) : Promise.resolve();
  $('ct-ref-wave').addEventListener('input', majBoutonEnvoyer);
  $('ct-ref-wave').addEventListener('change', majBoutonEnvoyer);   // (remplissage automatique du téléphone)
  $('ct-bloc-wave').addEventListener('click', (e) => {
    const t = e.target.closest('[data-moyen]');
    if (t) { moyenChoisi = t.getAttribute('data-moyen'); dessinerMoyens(); }
  });
  form.querySelectorAll('input[name="formule"]').forEach((r) => r.addEventListener('change', majFormule));
  $('ct-nb').addEventListener('change', majFormule);
  $('ct-mois').addEventListener('change', majFormule);
  form.querySelectorAll('input[name="parcours"]').forEach((r) => r.addEventListener('change', majFormule));
  form.querySelectorAll('input[name="paiement"]').forEach((r) => r.addEventListener('change', majFormule));
  $('ct-objectif').addEventListener('change', () => { $('ct-bloc-concours').classList.toggle('u-hidden', !['miss', 'beaute'].includes($('ct-objectif').value)); majEcranPhotos(); });
  function majEcranPhotos() {
    const ecran = form.querySelector('.ct-etape[data-nom="photos"]'); if (!ecran) return;
    const titre = ecran.querySelector('.ct-etape-titre h3'), lPhotos = form.querySelector('label[for="ct-photos"]'), lVideo = form.querySelector('label[for="ct-video"]');
    if (titre) titre.textContent = concours() ? T('5 photos et une vidéo de votre marche', '5 photos and a video of your walk') : T('Une photo de vous', 'A photo of you');
    if (lPhotos) lPhotos.textContent = concours() ? T('Vos 5 photos *', 'Your 5 photos *') : T('Votre photo en pied, de la tête aux pieds *', 'Your full-length photo, head to toe *');
    if (lVideo) lVideo.textContent = concours() ? T('Vidéo de votre marche (1 minute maximum) *', 'Video of your walk (1 minute maximum) *') : T('Vidéo de votre marche (facultative, 1 minute maximum)', 'Video of your walk (optional, 1 minute maximum)');
    const aide = ecran.querySelector('.ct-aide');
    if (aide) aide.textContent = concours() ? T('Elles servent à évaluer votre niveau pour préparer votre concours : visage, en pied, profil, de dos, et une photo de votre choix ; la vidéo : marchez face à la caméra, en talons.', 'They help us assess your level to prepare your competition: face, full length, profile, from behind and one photo of your choice; the video: walk towards the camera, in heels.')
      : T('Une photo en pied suffit : elle aide la formatrice à voir votre silhouette et votre posture avant le premier cours.', 'One full-length photo is enough: it helps the trainer see your figure and posture before the first class.');
    if (casesPhotos) casesPhotos.definirCases(casesDemandees());
    if (caseVideo) caseVideo.maj();
  }
  $('ct-majorite').addEventListener('change', () => $('ct-bloc-parent').classList.toggle('u-hidden', !mineure()));
  form.querySelectorAll('input[name="decision"]').forEach((r) => r.addEventListener('change', () => { $('ct-bloc-wave').classList.toggle('u-hidden', decision() !== 'maintenant'); majBoutonEnvoyer(); }));

  // ---------- étapes
  const msg = $('ct-msg');
  // (23/11/2026, demande de la propriétaire : chaque étape tient dans l'écran) une question par écran : formule, parcours,
  // thèmes, détails, créneaux, vous, parent, objectif, photos, paiement (data-nom). Les écrans qui ne concernent pas la
  // personne sont sautés (data-si : « base » = J'ai déjà la base, « prive » = cours privé, « mineure » = moins de 18 ans).
  const ETAPES = [...form.querySelectorAll('.ct-etape')];
  const nomEtape = (n) => (ETAPES[n - 1] || { dataset: {} }).dataset.nom;
  const numeroDe = (nom) => ETAPES.findIndex((f) => f.dataset.nom === nom) + 1;
  const CONDITIONS = { base: () => parcours() === 'base', prive: () => prive(), maintenant: () => prive() && maintenantChoisi(), mineure: () => mineure() };
  const utile = (n) => { const si = ETAPES[n - 1] && ETAPES[n - 1].dataset.si; return !si || (CONDITIONS[si] ? CONDITIONS[si]() : true); };
  const utiles = () => ETAPES.map((f, i) => i + 1).filter(utile);
  ecransPrets = true;
  // le compteur, le numéro du titre et les boutons suivent les choix (un choix peut ajouter ou retirer des écrans :
  // « Je paie maintenant » ajoute l'écran pour payer, « Moins de 18 ans » celui du parent…) ; « Envoyer » est sur le
  // dernier écran qui la concerne (« Dernière étape » : le paiement Wave s'il est choisi, la case de confidentialité et
  // « Envoyer », toujours ensemble)
  function rafraichir() {
    const n = etape, liste = utiles(), rang = liste.indexOf(n) + 1, fin = n === liste[liste.length - 1];
    $('ct-compteur').textContent = T('Étape ', 'Step ') + rang + T(' sur ', ' of ') + liste.length;
    if ($('pc-barre')) { $('pc-barre').style.width = Math.round(rang / liste.length * 100) + '%'; $('pc-compte').textContent = rang + '/' + liste.length; }
    const rond = ETAPES[n - 1].querySelector('.ct-etape-titre span'); if (rond) rond.textContent = String(rang);
    const legende = ETAPES[n - 1].querySelector('legend');
    if (legende) legende.textContent = T('Étape ', 'Step ') + rang + T(' sur ', ' of ') + liste.length + T(' : ', ': ') + ((ETAPES[n - 1].querySelector('.ct-etape-titre h3') || {}).textContent || '');
    $('ct-retour').classList.toggle('u-hidden', n === 1);
    $('ct-envoi-jauges').classList.toggle('u-hidden', !fin || !envoiEnCours);
    $('ct-suivant').classList.toggle('u-hidden', fin);
    $('ct-envoyer').classList.toggle('u-hidden', !fin);
  }
  form.addEventListener('change', () => {
    // (un message d'erreur disparaît dès que la personne corrige quelque chose : il ne prend plus de place sur l'écran)
    if (msg.classList.contains('err')) { msg.className = 'form-msg'; msg.textContent = ''; }
    rafraichir();
  });
  function montrer(n, defiler = true) {
    etape = n;
    // (30/11/2026) chaque question dans l'historique : le Retour du téléphone revient à la question d'avant (js/rubriques.js)
    if (window.Rubriques && window.Rubriques.etapeVue) window.Rubriques.etapeVue(n, form, 1);
    form.querySelectorAll('.ct-etape').forEach((f) => f.classList.toggle('u-hidden', Number(f.dataset.etape) !== n));
    rafraichir();
    if (nomEtape(n) === 'envoi' && !envoiEnCours) dessinerRecap();   // (le récapitulatif, avant « Envoyer »)
    msg.className = 'form-msg'; msg.textContent = '';
    const titre = form.querySelector('.ct-etape[data-etape="' + n + '"] .ct-etape-titre');
    // (page en écrans : chaque étape tient dans l'écran, on remonte simplement en haut ; sinon on amène le titre)
    if (defiler && (document.body.classList.contains('ecrans-actif') || document.querySelector('main.pc'))) { window.scrollTo(0, 0); const ec = form.closest('.pc-ecran'); if (ec) ec.scrollTop = 0; }
    else if (defiler && titre && typeof titre.scrollIntoView === 'function') titre.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
  function erreur(texte, champ) {
    afficherMsg(msg, texte, 'err');
    if (champ && typeof champ.focus === 'function') champ.focus();
    return false;
  }
  function etapeValide(n) {
    const nom = nomEtape(n);
    if (nom === 'formule' && !formule()) return erreur(T('Choisissez une formule.', 'Please choose an option.'));
    if (nom === 'parcours' && !parcours()) return erreur(T('Dites-nous si vous débutez ou si vous avez déjà la base.', 'Please tell us whether you are a beginner or already have the basics.'), form.querySelector('input[name="parcours"]'));
    if (nom === 'themes') {
      if (parcours() === 'base' && formule() !== 'groupe' && modulesTous().length > MAX_MOIS_PRIVE) return erreur(T('En privé : 7 mois de thèmes au plus (28 séances). Retirez un thème ou passez-en un à 1 mois.', 'Private lessons: 7 months of themes at most (28 sessions). Remove a theme or set one to 1 month.'), form.querySelector('#ct-themes input:checked'));
      if (parcours() === 'base' && !modulesChoisis().length) return erreur(T('Cochez au moins un thème à travailler.', 'Please tick at least one theme to work on.'), form.querySelector('#ct-themes input'));
    }
    if (nom === 'details') {
      if (formule() === 'prive_exterieur' && !$('ct-adresse').value.trim()) return erreur(T('Indiquez le lieu des cours.', 'Please give the place of the lessons.'), $('ct-adresse'));
    }
    if (nom === 'creneaux') {
      if (prive() && !choixCreneaux()) return erreur(T('Dites-nous quand vous choisirez vos créneaux.', 'Please tell us when you will choose your time slots.'), form.querySelector('input[name="choix_creneaux"]'));
    }
    if (nom === 'calendrier') {
      if (prive() && maintenantChoisi() && choisis().length < nbSeances()) {
        const reste = nbSeances() - choisis().length;
        return erreur(T('Choisissez vos créneaux (encore ' + reste + '), ou revenez en arrière pour une autre façon.', 'Please choose your time slots (' + reste + ' more), or go back for another option.'), $('ct-heures').querySelector('button:not([disabled])') || $('ct-jours'));
      }
    }
    if (nom === 'vous') {
      if (!civilite()) return erreur(T('Choisissez : Madame ou Mademoiselle.', 'Please choose: Mrs or Miss.'), form.querySelector('input[name="civilite"]'));
      if ($('ct-nom').value.trim().length < 2) return erreur(T('Indiquez votre nom.', 'Please give your name.'), $('ct-nom'));
      if (!/^[0-9 ]{6,14}$/.test($('ct-telephone').value.trim())) return erreur(T('Indiquez un numéro de téléphone valide.', 'Please give a valid phone number.'), $('ct-telephone'));
      if (!$('ct-majorite').value) return erreur(T('Indiquez si vous avez 18 ans ou plus.', 'Please say whether you are 18 or older.'), $('ct-majorite'));
    }
    if (nom === 'parent') {
      if (mineure() && ($('ct-parent-nom').value.trim().length < 2 || !/^[0-9 ]{6,14}$/.test($('ct-parent-telephone').value.trim()))) {
        return erreur(T('Moins de 18 ans : indiquez le nom et le téléphone d’un parent ou tuteur.', 'Under 18: please give the name and phone of a parent or guardian.'), $('ct-parent-nom'));
      }
    }
    if (nom === 'paiement' && !decision()) return erreur(T('Choisissez : payer maintenant ou plus tard.', 'Please choose: pay now or later.'));
    if (nom === 'photos') {
      if (casesPhotos.enPreparation()) return erreur(T('Vos photos sont en cours de préparation : un instant, puis appuyez à nouveau.', 'Your photos are being prepared: wait a moment, then tap again.'), casesPhotos.premiereVide());
      if (photos.length < photosMin()) return erreur(concours() ? T('Ajoutez vos 5 photos : touchez chaque case.', 'Please add your 5 photos: tap each box.') : T('Ajoutez votre photo en pied : touchez la case.', 'Please add your full-length photo: tap the box.'), casesPhotos.premiereVide());
      if (videoRequise() && !video && !videoEnPreparation) return erreur(T('Ajoutez la vidéo de votre marche.', 'Please add the video of your walk.'), document.querySelector('.pc-case--video .pc-case-choisir') || $('ct-video'));
    }
    return true;
  }
  $('ct-suivant').addEventListener('click', () => {
    if (!etapeValide(etape)) return;
    const suite = utiles().find((k) => k > etape); if (suite) montrer(suite);
  });
  $('ct-retour').addEventListener('click', () => {
    const avant = utiles().filter((k) => k < etape).pop() || 1, revenir = () => montrer(avant);
    if (window.Rubriques && window.Rubriques.etapePrecedente) window.Rubriques.etapePrecedente(revenir, avant); else revenir();
  });

  // ---------- photos : une case par photo demandée (29/11/2026, maquette validée par la propriétaire ; js/cases-photos.js)
  // concours de Miss ou de beauté : 5 photos (visage, en pied, profil, de dos, au choix) ; sinon une seule, en pied
  const EXEMPLES = '/assets/parcours/exemple-';
  function casesDemandees() {
    const pied = { cle: 'pied', titre: T('En pied', 'Full length'), exemple: EXEMPLES + 'pied.webp' };
    return concours() ? [
      { cle: 'visage', titre: T('Visage', 'Face'), exemple: EXEMPLES + 'visage.webp' }, pied,
      { cle: 'profil', titre: T('Profil', 'Profile'), exemple: EXEMPLES + 'profil.webp' },
      { cle: 'dos', titre: T('De dos', 'From behind'), exemple: EXEMPLES + 'dos.webp' },
      { cle: 'choix', titre: T('Au choix', 'Your choice'), exemple: EXEMPLES + 'choix.webp' },
    ] : [pied];
  }
  casesPhotos = window.CasesPhotos.monter($('ct-photos'), {
    cases: casesDemandees(), cacher: [$('ct-photos-apercu'), $('ct-photos-info')],
    quandChange: (liste) => { photos = liste.slice(0, PHOTOS_MAX); mediasChanges(); recapSiAffiche(); },
  });
  caseVideo = window.CasesPhotos.monterVideo($('ct-video'), {
    etat: $('ct-video-info'), prete: () => !!video,
    titre: () => (videoRequise() ? T('Votre vidéo de marche', 'Your walking video') : T('Votre vidéo de marche (facultative)', 'Your walking video (optional)')),
    aide: T('Marchez face à la caméra, en talons · 1 minute au plus', 'Walk towards the camera, in heels · 1 minute at most'),
  });

  // ---------- vidéo (1 minute au plus, allégée sur l'appareil si elle est lourde)
  $('ct-video').addEventListener('change', async (e) => {
    const info = $('ct-video-info');
    const fichier = e.target.files && e.target.files[0];
    const numero = ++numeroVideo;
    video = null; videoEnPreparation = null; mediasChanges(); recapSiAffiche();
    cacherJauge('ct-video-jauge');
    info.className = 'ct-info';
    if (!fichier) { info.textContent = ''; return; }
    const refuser = (t) => { info.className = 'ct-info err'; info.textContent = t; e.target.value = ''; };
    if (!/^video\//.test(fichier.type || '') && !/\.(mp4|mov|m4v|3gp|webm)$/i.test(fichier.name || '')) return refuser(T("Ce fichier n'est pas une vidéo.", 'This file is not a video.'));
    if (fichier.size > VIDEO_MAX_ORIGINAL) return refuser(T(`Vidéo beaucoup trop lourde (${enMo(fichier.size)}). Choisissez une vidéo plus courte.`, `Video far too large (${enMo(fichier.size)}). Please choose a shorter video.`));
    info.textContent = T('Lecture de la vidéo…', 'Reading the video…');
    const examen = window.examinerVideo ? await window.examinerVideo(fichier) : { duree: null };
    if (numero !== numeroVideo) return;
    const duree = examen.duree || (fichier.size <= 300 * 1048576 ? await dureeVideo(fichier) : null);
    if (numero !== numeroVideo) return;
    if (duree && isFinite(duree) && duree > VIDEO_MAX_SECONDES) return refuser(T(`Vidéo trop longue (${dureeLisible(duree)}) : 1 minute maximum.`, `Video too long (${dureeLisible(duree)}): 1 minute maximum.`));
    info.textContent = '';
    videoEnPreparation = (async () => {
      let allegee = null;
      try {
        if (window.allegerVideo) allegee = await window.allegerVideo(fichier, (pc) => {
          if (numero !== numeroVideo) return;
          majJauge('ct-video-jauge', pc, T('Préparation de votre vidéo…', 'Preparing your video…'));
          if (envoiEnCours) majJauge('ct-jauge-video', pc, T('Vidéo : préparation…', 'Video: preparing…'));
        }, ALLEGEMENT);
      } catch (err) { allegee = null; }
      if (numero !== numeroVideo) return;
      cacherJauge('ct-video-jauge');
      const choisie = [allegee, fichier].find((f) => f && f.size <= VIDEO_MAX_OCTETS) || null;
      if (!choisie) { refuser(T(`Vidéo trop lourde pour ce téléphone (${enMo(fichier.size)}) : choisissez une vidéo plus courte, ou envoyez-la à l’agence sur WhatsApp.`, `Video too large for this phone (${enMo(fichier.size)}): choose a shorter video, or send it to the agency on WhatsApp.`)); }
      else { video = choisie; info.textContent = '✓ ' + T('Vidéo prête', 'Video ready') + ' (' + (duree ? dureeLisible(duree) + ', ' : '') + enMo(choisie.size) + ').'; }
      videoEnPreparation = null; recapSiAffiche();
    })();
  });


  // (jauges : creerJauge et avancerDoucement, js/app.js)

  // ---------- envoi des photos et de la vidéo vers Drive (au clic sur « Envoyer », jauges visibles)
  // Attend d'abord la fin de la préparation de la vidéo (rien ne part si elle est refusée) ; ne renvoie pas ce qui
  // est déjà arrivé. Renvoie false si la vidéo manque, sinon met à jour dejaEnvoye.
  // (12/11/2026) l'inscription est GARDÉE DANS LE TÉLÉPHONE pendant l'envoi (EnvoiFiable, js/app.js) : si l'envoi est
  // coupé (page fermée, réseau perdu), il reprend tout seul quand la personne revient sur cette page.
  // etat : { ligne (l'inscription, sans photos ni vidéo), montant (texte), photos (prêtes), video, d (déjà arrivé), page }
  async function envoyerMedias(etat) {
    envoiEnCours = true;
    $('ct-envoi-jauges').classList.remove('u-hidden');
    const d = etat.d, liste = etat.photos || [];
    const boite = $('ct-jauges-photos'); boite.textContent = '';
    const ids = liste.map((f, i) => { boite.appendChild(creerJauge('ct-jauge-photo-' + (i + 1))); return 'ct-jauge-photo-' + (i + 1); });
    const nomPhoto = (i) => T('Photo ', 'Photo ') + (i + 1);
    // (16/11/2026, L-17) d'abord Cloudflare R2 (affichage fiable dans l'Administration), puis la copie Drive (archive)
    // comme avant. Les jauges des photos arrivées chez Cloudflare restent vertes ; la copie Drive de ces photos se
    // fait sans jauge (identifiant absent : rien ne bouge).
    const r2Rangs = () => d.r2Rangs || [];
    const idsDrive = () => ids.map((id, i) => (r2Rangs().includes(i) ? 'ct-copie-drive-' + i : id));
    const r2Vertes = () => r2Rangs().forEach((i) => majJauge(ids[i], 100, nomPhoto(i) + T(' : envoyée ✓', ': sent ✓')));
    const photosArrivees = () => { jaugesPhotosArrivees(idsDrive(), d.rangs, d.liens.length, nomPhoto); r2Vertes(); };  // (js/app.js)
    if (d.liens.length) photosArrivees();
    else { ids.forEach((id, i) => majJauge(id, 0, nomPhoto(i) + T(' : en attente…', ': waiting…'))); r2Vertes(); }
    if (!d.r2Fait) {
      // (relecture du superviseur, 22 h 30) chaque photo arrivée est gardée AUSSITÔT : une reprise ne la renvoie pas
      const garder = (r) => { Object.assign(d, { r2: r.chemins, r2Rangs: r.rangs }); return EnvoiFiable.garder('cours-talons', etat); };
      const r = await envoyerPhotosCandidatureR2(etat.ligne.id, liste, ids, nomPhoto, 'cours-talons', { rangs: d.r2Rangs || [], chemins: d.r2 || [], surArrivee: garder })
        .catch(() => ({ rangs: d.r2Rangs || [], chemins: d.r2 || [] }));
      Object.assign(d, { r2Fait: true, r2: r.chemins, r2Rangs: r.rangs });
      await EnvoiFiable.garder('cours-talons', etat);
    }
    const avecVideo = !!(etat.video || d.video);
    $('ct-jauge-video').classList.toggle('u-hidden', !avecVideo);
    if (avecVideo && !d.video) majJauge('ct-jauge-video', 0, T('Vidéo : en attente…', 'Video: waiting…'));
    const infosDrive = { nom: etat.ligne.nom, email: '', phone: etat.ligne.telephone, type: 'projet', projet: 'Cours de talons', source: 'cours_talons', ref: etat.ligne.id };
    if (!d.liens.length) {
      // (envoyerPhotosAvecJauges, js/app.js : le même outil que les candidatures ; le programme Google enregistre lui-même
      // les liens dans la base, l'inscription les reprend à son arrivée même si la réponse s'est perdue)
      const r = await envoyerPhotosAvecJauges(liste, idsDrive(), nomPhoto, infosDrive);
      d.liens = r.liens || []; d.rangs = r.rangs; d.dossier = r.dossier || null;
      r2Vertes();
      if (d.liens.length) await EnvoiFiable.garder('cours-talons', etat);
    }
    if (!avecVideo) return;
    if (!d.video) {
      d.video = await envoyerVideoAvecJauge(URL_SCRIPT_PHOTOS_CASTING, { ...infosDrive, dossier: d.dossier }, etat.video, 'ct-jauge-video');
      if (d.video) await EnvoiFiable.garder('cours-talons', etat);
    } else majJauge('ct-jauge-video', 100, T('Vidéo : envoyée ✓', 'Video: sent ✓'));
  }

  // ---------- envoi
  function ligneInscription(liensPhotos, lienVideo) {
    const f = formule();
    return {
      formule: f, nb_seances: nbSeances(), nb_mois: nbMois(), paiement: paiementMois(), civilite: civilite() || null,
      parcours: parcours() || 'debut', modules: parcours() === 'base' ? modulesChoisis() : null,
      nom: $('ct-nom').value.trim(),
      telephone: composerTelephone($('ct-indicatif'), $('ct-telephone')),
      mineure: mineure(),
      objectif: $('ct-objectif').value || null,
      concours: ['miss', 'beaute'].includes($('ct-objectif').value) ? ($('ct-concours').value.trim() || null) : null,
      concours_date: ['miss', 'beaute'].includes($('ct-objectif').value) ? ($('ct-concours-date').value || null) : null,
      niveau: (form.querySelector('input[name="niveau"]:checked') || {}).value || null,
      // (14/11/2026) créneaux choisis (la base les réserve) ; ils sont aussi écrits pour l'agence (résumé WhatsApp)
      creneaux: prive() && maintenantChoisi() ? choisis() : null,
      choix_creneaux: prive() ? choixCreneaux() || 'convenir' : null,
      disponibilites: f === 'groupe' ? null : maintenantChoisi() ? ('Créneaux choisis : ' + TCr.pourAgence(choisis())).slice(0, 600)
        : choixCreneaux() === 'apres' ? 'Choisira ses créneaux après son paiement (sur son lien)' : ($('ct-dispo').value.trim() || null),
      adresse: f === 'prive_exterieur' ? $('ct-adresse').value.trim() : null,
      parent_nom: mineure() ? $('ct-parent-nom').value.trim() : null,
      parent_telephone: mineure() ? composerTelephone($('ct-parent-indicatif'), $('ct-parent-telephone')) : null,
      photos: liensPhotos, video: lienVideo || null,
      decision: decision(),
      // (paiement en ligne : ni référence ni moyen, la personne les choisit sur la page de paiement sécurisée)
      // (01/12/2026) paiement à la main : le numéro de téléphone qui a payé, pour que l'agence vérifie
      reference_wave: decision() === 'maintenant' && !enLigne ? (numeroPayeur() || null) : null,
      ...(decision() === 'maintenant' && !enLigne && moyenActuel().code !== 'wave' ? { moyen: moyenActuel().code } : {}),
      // (relecture) le signal explicite : seule une page qui ouvre la page de paiement fait passer le dossier « paiement en cours »
      paiement_en_ligne: payerEnLigne()
    };
  }
  // (30/11/2026, propriétaire après son essai : « il doit y avoir la page récapitulative avant d'appuyer sur envoyer »)
  // en haut du dernier écran : tout ce qui a été choisi, la photo en grand et la vidéo qui se lit, « Modifier » sur chaque
  // partie (récapitulatif partagé avec la candidature : js/rubriques.js)
  let recapBoite = null;
  const texteChoisi = (nom) => { const c = form.querySelector('input[name="' + nom + '"]:checked'); if (!c) return ''; const l = c.closest('label'); const s = l && (l.querySelector('strong') || l.querySelector('span')); return ((s || l || {}).textContent || c.value).trim(); };
  const texteOptionTalons = (id) => { const s = $(id); return s && s.value && s.selectedOptions[0] ? s.selectedOptions[0].textContent.trim() : ''; };
  // (fonction déclarée : appelée aussi par les cases photos, qui peuvent changer avant cette ligne)
  function recapSiAffiche() { if (nomEtape(etape) === 'envoi' && !envoiEnCours) dessinerRecap(); }
  function dessinerRecap() {
    const R = window.Rubriques;
    if (!R || !R.recapPartie) return;
    const ecran = ETAPES[numeroDe('envoi') - 1];
    if (!recapBoite) {
      recapBoite = document.createElement('div'); recapBoite.className = 'lx-recap pc-recap ct-recap'; recapBoite.id = 'ct-recap';
      const titre = document.createElement('p'); titre.className = 'ct-recap-titre'; titre.textContent = T('Vérifions votre inscription', 'Let’s check your sign-up');
      const tete = ecran.querySelector('.ct-etape-titre'); if (tete) tete.after(titre, recapBoite); else ecran.prepend(titre, recapBoite);
    }
    recapBoite.textContent = '';
    const aller = (nom) => () => montrer(numeroDe(nom));
    const groupe = formule() === 'groupe';
    R.recapPartie(recapBoite, T('Ma formule', 'My plan'), aller('formule'), R.recapInfos([
      [T('Formule', 'Plan'), texteChoisi('formule')],
      [groupe ? T('Durée', 'Length') : T('Séances', 'Sessions'), groupe ? nbMois() + T(' mois', ' month(s)') : String(nbSeances())],
      [T('Montant', 'Amount'), texteTotal()],   // (le total et, au mois, ce qui est à payer maintenant)
      [T('Créneaux', 'Time slots'), prive() && maintenantChoisi() ? TCr.pourAgence(choisis()) : '']]));
    if (formule() === 'prive_exterieur') R.recapPartie(recapBoite, T('Le lieu des cours', 'Place of the lessons'), aller('details'), R.recapInfos([[T('Lieu', 'Place'), $('ct-adresse').value.trim()]]));
    R.recapPartie(recapBoite, T('Moi', 'Me'), aller('vous'), R.recapInfos([
      [T('Nom', 'Name'), [texteChoisi('civilite'), $('ct-nom').value.trim()].filter(Boolean).join(' ')],
      ['WhatsApp', [$('ct-indicatif').value, $('ct-telephone').value.trim()].filter(Boolean).join(' ')],
      [T('Âge', 'Age'), texteOptionTalons('ct-majorite')]]));
    if (mineure()) R.recapPartie(recapBoite, T('Mon parent ou tuteur', 'My parent or guardian'), aller('parent'), R.recapInfos([
      [T('Nom', 'Name'), $('ct-parent-nom').value.trim()], ['WhatsApp', [$('ct-parent-indicatif').value, $('ct-parent-telephone').value.trim()].filter(Boolean).join(' ')]]));
    R.recapPartie(recapBoite, T('Mon objectif', 'My goal'), aller('objectif'), R.recapInfos([
      [T('Objectif', 'Goal'), texteOptionTalons('ct-objectif')], [T('Niveau', 'Level'), texteChoisi('niveau')]]));
    R.recapPartie(recapBoite, T('Le paiement', 'Payment'), aller('paiement'), R.recapInfos([[T('Choix', 'Choice'), texteChoisi('decision')]]));
    // la vidéo se lit tout de suite : la vidéo allégée si elle est prête, sinon celle choisie dans le téléphone
    const videoVue = video || (($('ct-video').files || [])[0]) || null;
    const imagesVues = [...form.querySelectorAll('.pc-cases .pc-case--pleine img')].map((img) => img.src), plusieurs = imagesVues.length > 1;
    R.recapPartie(recapBoite, (plusieurs ? T('Mes photos', 'My photos') : T('Ma photo', 'My photo')) + (videoVue ? T(' et ma vidéo', ' and video') : ''), aller('photos'),
      R.recapMedias(imagesVues, videoVue, false));
  }
  const NOMS_FORMULES = { groupe: 'En groupe (4 dimanches par mois)', prive_salle: 'Privé dans la salle', prive_exterieur: 'Privé à l’extérieur' };
  function resume(l, montantTexte) {
    return [`Inscription aux cours de talons${EN ? ' (site en anglais)' : ''}`,
      `Formule : ${NOMS_FORMULES[l.formule]}${l.formule === 'groupe' ? (l.nb_mois > 1 ? ' · ' + l.nb_mois + ' mois, payés ' + (l.paiement === 'mensuel' ? 'mois par mois' : 'en une fois') : '') : ' · ' + l.nb_seances + ' séance(s)'} · ${montantTexte}`,
      l.parcours === 'base' ? `Parcours : a déjà la base · thèmes : ${window.TalonsCommun.grouperModules(l.modules).map((x) => titreModule(x.m) + ' (' + x.n + ' mois)').join(', ')}` : 'Parcours : débute (tout le programme)',
      `Nom : ${l.civilite ? window.TalonsCommun.civilite(l.civilite) + ' ' : ''}${l.nom} · ${l.mineure ? 'mineure' : 'majeure'} · ${l.telephone}`,
      l.objectif ? `Objectif : ${l.objectif}${l.concours ? ' · ' + l.concours : ''}${l.concours_date ? ' le ' + l.concours_date : ''}` : '',
      l.niveau ? `Niveau : ${l.niveau}` : '', l.adresse ? `Lieu : ${l.adresse}` : '', l.disponibilites ? `Disponibilités : ${l.disponibilites}` : '',
      l.parent_nom ? `⚠️ Mineure. Parent : ${l.parent_nom} · ${l.parent_telephone}` : '',
      `Paiement : ${l.decision === 'maintenant' ? 'payé maintenant par ' + (MP ? MP.nom(l.moyen || 'wave') : 'Wave') + (l.reference_wave ? ' (réf. ' + l.reference_wave + ')' : '') : 'plus tard'}`,
      l.photos.length ? 'Photos : ' + l.photos.join(' ') : 'Photos : non reçues', 'Vidéo : ' + (l.video || (['miss', 'beaute'].includes(l.objectif) ? 'non reçue' : 'non demandée'))].filter(Boolean).join('\n');
  }

  async function terminerInscription(etat, reprise) {
    afficherMsg(msg, T('Envoi de vos photos et de votre vidéo… Si la connexion est coupée, l’envoi reprendra tout seul.', 'Sending your photos and video… If the connection drops, sending will resume by itself.'), 'ok');
    await envoyerMedias(etat);
    afficherMsg(msg, T('Enregistrement de votre inscription…', 'Saving your sign-up…'), 'ok');
    // (L-17, relecture du superviseur du 17/11 02 h 15 : règle simple) toutes les photos arrivées chez Cloudflare :
    // l'inscription porte les photos Cloudflare ; sinon la liste la plus longue (liens Drive à égalité : la roue de
    // secours, décision de la propriétaire ; sinon les photos Cloudflare, qui seraient effacées par le nettoyage du
    // matin si l'inscription ne les citait pas). L'Administration cache les copies Drive quand il y a au moins autant
    // de photos Cloudflare (P.photosR2.filtrer, js/admin/coque.js).
    const d = etat.d, r2Liste = d.r2 || [], nbPhotos = (etat.photos || []).length;
    const photos = ((d.r2Rangs || []).length >= nbPhotos ? r2Liste : d.liens.length >= r2Liste.length ? d.liens : r2Liste).slice(0, 5);
    const r2 = photos.filter((x) => String(x).startsWith('r2:'));
    const envoi = { liens: photos.length ? photos : etat.d.liens.slice() }, lienVideo = etat.d.video;
    // 3) l'inscription (le serveur vérifie, la base décide du statut et du montant)
    const ligne = Object.assign({}, etat.ligne, { photos: envoi.liens, video: lienVideo || null });
    inscriptionTentee = true;
    let { error } = await insererAvecPatience('cours_talons', ligne, (reste) => afficherMsg(msg, texteAttenteEnvoi(reste), 'ok'));
    // (résumé WhatsApp et e-mail : les liens Drive, lisibles par l'agence ; « r2:… » n'est qu'un nom de rangement)
    const pourAgence = (l) => Object.assign({}, l, { photos: etat.d.liens.length ? etat.d.liens.slice() : (l.photos.length ? ['(' + l.photos.length + ' reçues, à voir dans l’Administration)'] : []) });
    // base pas encore prête pour les photos Cloudflare (supabase-l17-photos-talons.sql pas encore collé) : l'inscription
    // repart avec les liens Drive, comme avant (la base refuse avant de compter l'essai : rien n'est enregistré deux fois)
    if (error && !error.creneauPris && !error.pasPret && r2.length && etat.d.liens.length) {
      Object.assign(ligne, { photos: etat.d.liens.slice() });
      ({ error } = await insererAvecPatience('cours_talons', ligne, (reste) => afficherMsg(msg, texteAttenteEnvoi(reste), 'ok')));
    }
    // (14/11/2026) un créneau pris entre-temps par une autre élève : rien n'est enregistré. Sur la page, elle en
    // choisit un autre (photos et vidéo déjà envoyées gardées) ; à la reprise d'un envoi coupé (formulaire vide),
    // l'inscription part sans créneau, ses souhaits écrits pour l'agence, qui l'appelle.
    if (error && error.creneauPris && !reprise) {
      await EnvoiFiable.oublier('cours-talons');
      envoiEnCours = false;
      await selecteur.relire();
      majCreneaux();
      montrer(numeroDe('calendrier'));   // (le calendrier des créneaux : un écran à lui seul)
      erreur(T('Un de vos créneaux n’est plus disponible (réservé entre-temps). Choisissez-en un autre, puis renvoyez votre inscription (vos photos et votre vidéo sont gardées).', 'One of your slots is no longer available (booked in the meantime). Please choose another one, then send your sign-up again (your photos and video are kept).'), $('ct-heures'));
      return;
    }
    if (error && error.creneauPris) {
      Object.assign(ligne, { creneaux: null, choix_creneaux: 'convenir', disponibilites: ('À convenir (créneaux souhaités, un n’était plus libre) : ' + TCr.pourAgence(etat.ligne.creneaux || [])).slice(0, 600) });
      ({ error } = await insererAvecPatience('cours_talons', ligne, (reste) => afficherMsg(msg, texteAttenteEnvoi(reste), 'ok')));
    }
    const lienWhatsApp = 'https://wa.me/' + WHATSAPP_AGENCE + '?text=' + encodeURIComponent(resume(pourAgence(ligne), etat.montant));
    if (error && !error.pasPret) {
      // (30/11/2026, visite sur connexion lente : « Une erreur est survenue » sans rien dire, et rien ne repartait) connexion
      // coupée : on le dit, et l'envoi reprend tout seul dès qu'Internet revient (la page rouverte termine l'envoi gardé
      // dans le téléphone, sans doublon : EnvoiFiable)
      // (seulement si le téléphone sait qu'il est hors ligne : c'est le retour d'Internet qui relance l'envoi ; sinon on
      // ne promet rien et on invite à toucher « Envoyer » à nouveau)
      const coupee = navigator.onLine === false;
      if (coupee && !terminerInscription.attenteConnexion) {
        terminerInscription.attenteConnexion = true;
        window.addEventListener('online', () => setTimeout(() => location.reload(), 1500), { once: true });
      }
      afficherMsg(msg, coupee
        ? T('Connexion coupée : votre inscription est gardée dans votre téléphone. Restez sur cet écran : l’envoi reprendra tout seul dès que la connexion reviendra.', 'Connection lost: your sign-up is kept on your phone. Stay on this screen: sending will resume by itself as soon as the connection is back.')
        : T('L’envoi n’a pas abouti. Touchez à nouveau « Envoyer » dans un instant, ou envoyez votre inscription sur WhatsApp.', 'Sending did not go through. Tap “Send” again in a moment, or send your sign-up on WhatsApp.'), coupee ? 'ok' : 'err');
      const a = document.createElement('a'); a.href = lienWhatsApp; a.target = '_blank'; a.rel = 'noopener'; a.textContent = ' ' + T('Envoyer sur WhatsApp', 'Send on WhatsApp'); msg.appendChild(a);
      return;
    }
    // (01/12/2026, choix A de la propriétaire) « Je paie maintenant » avec le paiement en ligne : le dossier est enregistré
    // (« paiement en cours », invisible pour l'agence) ; on ouvre la page de paiement sécurisée. Pas de « Félicitations »
    // ni d'e-mail à l'agence ici : ils viennent quand le paiement est reçu (retour sur cette page, notification).
    await moyensCharges;   // (reprise d'un envoi au rechargement : savoir si le paiement en ligne est ouvert)
    if (!error && enLigne && ligne.decision === 'maintenant') {
      await EnvoiFiable.oublier('cours-talons');
      document.dispatchEvent(new CustomEvent('ma2m:envoye'));   // (brouillon effacé : le dossier est enregistré)
      if (window.Rubriques) window.Rubriques.envoiAnnule();
      msg.className = 'form-msg'; msg.textContent = '';
      await ouvrirPaiement({ inscription: ligne.id });
      return;
    }
    if (!error) envoyerNotificationEmail({ name: ligne.nom + ' (cours de talons)', telephone: ligne.telephone, email: '', message: resume(pourAgence(ligne), etat.montant) });
    await EnvoiFiable.oublier('cours-talons');
    void EnvoiFiable.prevenir(T('Inscription envoyée ✓', 'Sign-up sent ✓'), T('Merci ! Votre inscription aux cours de talons est bien arrivée chez Maître Akesse Model Management.', 'Thank you! Your heels class sign-up has reached Maître Akesse Model Management.'), etat.page);
    if (window.jouerSon) window.jouerSon('envoi');
    msg.className = 'form-msg'; msg.textContent = '';
    const merci = $('ct-merci');
    merci.classList.remove('u-hidden');
    merci.textContent = '';
    const p1 = document.createElement('p');
    p1.textContent = error
      ? T('Merci ! Les inscriptions en ligne ouvrent très bientôt : touchez le bouton ci-dessous pour envoyer votre inscription à l’agence sur WhatsApp.', 'Thank you! Online sign-ups open very soon: tap the button below to send your sign-up to the agency on WhatsApp.')
      : (ligne.decision === 'maintenant'
        ? (ligne.choix_creneaux === 'apres'
          ? T('Merci ! Votre dossier est envoyé. L’agence vérifie votre paiement et valide votre inscription : vous recevrez ensuite votre lien personnel pour choisir vos créneaux.', 'Thank you! Your file has been sent. The agency checks your payment and confirms your sign-up: you will then receive your personal link to choose your slots.')
          : ligne.creneaux && ligne.creneaux.length
          ? T('Merci ! Votre dossier est envoyé. L’agence vérifie votre paiement, valide votre inscription et vous confirme vos créneaux sur WhatsApp.', 'Thank you! Your file has been sent. The agency checks your payment, confirms your sign-up and your slots on WhatsApp.')
          : T('Merci ! Votre dossier est envoyé. L’agence vérifie votre paiement et valide votre inscription. Vous recevrez une confirmation sur WhatsApp.', 'Thank you! Your file has been sent. The agency checks your payment and confirms your sign-up. You will receive a confirmation on WhatsApp.'))
        : ligne.choix_creneaux === 'apres'
          ? T('Merci ! Votre inscription est bien reçue. Dès votre paiement validé, vous recevrez votre lien personnel pour choisir vos créneaux.', 'Thank you! Your sign-up has been received. Once your payment is confirmed, you will receive your personal link to choose your slots.')
          : ligne.creneaux && ligne.creneaux.length
          ? T('Merci ! Votre inscription est bien reçue et vos créneaux sont gardés 48 h, le temps de votre paiement. L’agence vous recontacte sur WhatsApp.', 'Thank you! Your sign-up has been received and your slots are held for 48 hours while you pay. The agency will contact you on WhatsApp.')
          : T('Merci ! Votre inscription est bien reçue. L’agence vous recontacte sur WhatsApp pour fixer la date et le paiement.', 'Thank you! Your sign-up has been received. The agency will contact you on WhatsApp to set the date and the payment.'));
    merci.appendChild(p1);
    if (envoi.liens.length && (lienVideo || !etat.video)) {
      const pOk = document.createElement('p');
      const nb = envoi.liens.length, manque = (etat.photos || []).length - nb;
      pOk.textContent = '✓ ' + (lienVideo ? T(`${nb > 1 ? 'Vos ' + nb + ' photos' : 'Votre photo'} et votre vidéo sont bien arrivées à l’agence.`, `Your ${nb > 1 ? nb + ' photos' : 'photo'} and your video have reached the agency.`) : T(`${nb > 1 ? 'Vos ' + nb + ' photos sont bien arrivées' : 'Votre photo est bien arrivée'} à l’agence.`, `Your ${nb > 1 ? nb + ' photos have' : 'photo has'} reached the agency.`))
        + (manque > 0 ? ' ' + T(`(${manque} photo${manque > 1 ? 's' : ''} illisible${manque > 1 ? 's' : ''} : envoyez-la${manque > 1 ? 's' : ''} sur WhatsApp si besoin.)`, `(${manque} unreadable photo${manque > 1 ? 's' : ''}: send ${manque > 1 ? 'them' : 'it'} on WhatsApp if needed.)`) : '');
      merci.appendChild(pOk);
    }
    if (error) { const a = document.createElement('a'); a.href = lienWhatsApp; a.target = '_blank'; a.rel = 'noopener'; a.className = 'btn btn--principal'; a.textContent = T('Envoyer sur WhatsApp', 'Send on WhatsApp'); merci.appendChild(a); }
    if (!envoi.liens.length || (etat.video && !lienVideo)) {
      const p2 = document.createElement('p');
      p2.textContent = T('Vos photos ou votre vidéo n’ont pas pu partir (connexion instable ?) : envoyez-les sur WhatsApp au +225 05 45 65 66 87 / +225 01 41 98 13 86 avec votre nom.', 'Your photos or video could not be sent (unstable connection?): please send them on WhatsApp to +225 05 45 65 66 87 / +225 01 41 98 13 86 with your name.');
      merci.appendChild(p2);
    }
    // (30/11/2026, propriétaire) tout est arrivé : « Félicitations ! » s'ouvre tout seul (Rubriques.envoiFini)
    const finir = () => {
      merci.classList.remove('u-hidden');
      form.querySelectorAll('.ct-etape, .ct-boutons').forEach((el) => el.classList.add('u-hidden'));
      document.querySelectorAll('.pc-progres').forEach((el) => el.classList.add('u-hidden'));
      if (window.Rubriques && !error) window.Rubriques.feliciter(merci, '', document.documentElement.lang === 'en' ? '/en/' : '/');
      else if (typeof merci.scrollIntoView === 'function') merci.scrollIntoView({ block: 'center', behavior: 'smooth' });
    };
    if (window.Rubriques && !error) { merci.classList.add('u-hidden'); window.Rubriques.envoiFini(form.querySelector('.ct-boutons'), finir); }
    else {
      if (window.Rubriques) window.Rubriques.envoiAnnule();
      finir();
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    // (« Entrée » ou « OK » du clavier dans un champ d'un écran du milieu : on passe à l'écran suivant, comme « Suivant »)
    const listeUtile = utiles();
    if (etape !== listeUtile[listeUtile.length - 1]) { $('ct-suivant').click(); return; }
    for (const n of utiles().filter((k) => k < numeroDe('envoi'))) if (!etapeValide(n)) { montrer(n); etapeValide(n); return; }
    if (!$('ct-consentement').checked) return erreur(T('Cochez la case pour accepter la politique de confidentialité.', 'Please tick the box to accept the privacy policy.'), $('ct-consentement'));
    EnvoiFiable.demanderNotifications();  // (12/11/2026 : « Inscription envoyée ✓ » si elle passe sur une autre application)
    const btn = $('ct-envoyer'); btn.disabled = true; $('ct-retour').disabled = true;
    try {
      // (01/12/2026) la page a pu rester ouverte pendant que l'agence changeait la façon de payer : on revérifie juste avant
      // (bouton déjà désactivé : un double appui n'envoie rien deux fois). Seul le passage en ligne / à la main compte.
      if (decision() === 'maintenant' && MP && typeof sb !== 'undefined' && sb) {
        const l = await MP.chargerOuNull(sb);   // (null : pas de réseau, on garde ce qui est affiché)
        const enLigneBase = !!(l && l.some((x) => x.en_ligne));
        if (l && enLigneBase !== enLigne) {
          // déjà payé à la main (numéro ou référence écrits) : on envoie comme à la main, jamais de second paiement
          if (enLigne || !numeroPayeurValide()) {
            moyens = l; enLigne = enLigneBase; dessinerMoyens();
            return erreur(T('La façon de payer vient de changer : regardez le paiement ci-dessus, puis touchez à nouveau le bouton.', 'The way to pay has just changed: check the payment above, then tap the button again.'), $('ct-bloc-wave'));
          }
        }
      }
      if (!paiementPret()) {
        return erreur(numeroPayeur() ? (parTelephone() ? T('Ce numéro ne semble pas complet : écrivez le numéro de téléphone qui a payé (ex. 07 00 00 00 00).', 'This number looks incomplete: enter the phone number that paid (e.g. 07 00 00 00 00).') : T('Écrivez la référence du paiement.', 'Please enter the payment reference.'))
          : (parTelephone() ? T('Payez d’abord, puis écrivez le numéro de téléphone qui a payé, pour que l’agence vérifie votre paiement.', 'Pay first, then enter the phone number that paid, so the agency can check your payment.') : T('Payez d’abord, puis écrivez la référence du paiement.', 'Pay first, then enter the payment reference.')), $('ct-ref-wave'));
      }
      if (videoRequise() && !video && !videoEnPreparation) { montrer(numeroDe('photos')); erreur(T('Ajoutez la vidéo de votre marche.', 'Please add the video of your walk.'), $('ct-video')); return; }
      // (le message et les jauges d'abord : la préparation de la vidéo peut prendre un moment)
      envoiEnCours = true; $('ct-envoi-jauges').classList.remove('u-hidden');
      if (window.Rubriques) window.Rubriques.envoiCommence($('ct-envoi-jauges'), msg);   // (« Restez sur cet écran pendant l'envoi »)
      afficherMsg(msg, T('Préparation de votre vidéo…', 'Preparing your video…'), 'ok');
      if (videoEnPreparation) await videoEnPreparation;
      if (!video && $('ct-video').files && $('ct-video').files.length) { envoiEnCours = false; montrer(numeroDe('photos')); erreur(T('Votre vidéo n’a pas pu être préparée : retirez-la ou choisissez-en une autre (1 minute au plus).', 'Your video could not be prepared: remove it or choose another one (1 minute at most).'), $('ct-video')); return; }
      await casesPhotos.attendre();
      if (videoRequise() && !video) { envoiEnCours = false; montrer(numeroDe('photos')); erreur(T('Ajoutez la vidéo de votre marche.', 'Please add the video of your walk.'), $('ct-video')); return; }
      const etat = { ligne: Object.assign({ id: idInscription }, ligneInscription([], null)), montant: fcfa(montant()), photos, video, d: dejaEnvoye, page: location.pathname };
      await EnvoiFiable.garder('cours-talons', etat);
      await EnvoiFiable.seul('cours-talons', () => terminerInscription(etat), true);
    } finally {
      btn.disabled = false; $('ct-retour').disabled = false;
    }
  });

  // ---------- (01/12/2026) paiement en ligne : ouvrir la page de paiement, puis le retour sur cette page ----------
  // L'écran de fin de la page (là où s'affiche « Félicitations ! ») sert aussi à suivre le paiement.
  function ecranPaiement() {
    if (window.Rubriques) window.Rubriques.montrerId('inscription');
    else window.MA2M_ECRAN_DEPART = 'inscription';
    form.querySelectorAll('.ct-etape, .ct-boutons').forEach((el) => el.classList.add('u-hidden'));
    document.querySelectorAll('.pc-progres').forEach((el) => el.classList.add('u-hidden'));
    $('ct-envoi-jauges').classList.add('u-hidden');
    const merci = $('ct-merci');
    merci.classList.remove('u-hidden'); merci.classList.add('ct-paiement-suivi'); merci.textContent = '';
    return merci;
  }
  const phrase = (boite, texte, classe) => { const p = document.createElement('p'); if (classe) p.className = classe; p.textContent = texte; boite.appendChild(p); return p; };
  const demanderPaiement = (corps) => fetch('/api/paiement', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) })
    .then(async (r) => ({ ok: r.ok, statut: r.status, r: await r.json().catch(() => ({})) }), () => ({ ok: false, statut: 0, r: {} }));
  // Paiement non abouti ou impossible : le dossier est gardé (« Paiera plus tard » chez l'agence) ; « Réessayer » si on peut
  function paiementNonAbouti(boite, texte, reference) {
    boite.textContent = '';
    phrase(boite, texte, 'ct-paiement-titre');
    phrase(boite, T('Votre inscription est bien enregistrée. Vous pouvez réessayer maintenant, ou payer plus tard : l’agence vous enverra votre lien de paiement sur WhatsApp.',
      'Your sign-up is saved. You can try again now, or pay later: the agency will send you your payment link on WhatsApp.'));
    if (reference) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn--principal'; b.dataset.boutonLibre = '';
      b.textContent = T('Réessayer le paiement', 'Try the payment again');
      b.addEventListener('click', () => ouvrirPaiement({ reference }));
      boite.appendChild(b);
    }
    const a = document.createElement('a'); a.className = 'btn'; a.href = 'https://wa.me/' + WHATSAPP_AGENCE; a.target = '_blank'; a.rel = 'noopener';
    a.textContent = T('Écrire à l’agence sur WhatsApp', 'Message the agency on WhatsApp');
    boite.appendChild(a);
  }
  async function ouvrirPaiement(quoi) {
    const boite = ecranPaiement();
    phrase(boite, T('Ouverture de la page de paiement sécurisée…', 'Opening the secure payment page…'), 'ct-paiement-titre');
    const { ok, statut, r } = await demanderPaiement(Object.assign({ action: 'talons_payer', langue: EN ? 'en' : 'fr' }, quoi));
    if (ok && r.lien && /^https:\/\//.test(r.lien)) { location.href = r.lien; return; }
    if (statut === 400 && /payée|paid/i.test(r.error || '')) { boite.textContent = ''; phrase(boite, '✓ ' + T('Cette inscription est déjà payée. Merci !', 'This sign-up is already paid. Thank you!'), 'ct-paiement-titre'); return; }
    if (statut === 400) { paiementNonAbouti(boite, r.error || T('Lien de paiement invalide : demandez-en un nouveau à l’agence.', 'Invalid payment link: ask the agency for a new one.'), null); return; }
    paiementNonAbouti(boite, statut === 0 ? T('Connexion impossible : la page de paiement n’a pas pu s’ouvrir.', 'No connection: the payment page could not open.')
      : T('Le paiement en ligne ne répond pas pour l’instant.', 'Online payment is not responding right now.'), r.reference || quoi.reference || null);
  }
  // Retour de la page de paiement (?paiement=MA2M-…) : on demande au serveur, qui revérifie auprès de GeniusPay
  async function suivrePaiement(reference, retourEchec) {
    const boite = ecranPaiement();
    phrase(boite, T('Vérification de votre paiement…', 'Checking your payment…'), 'ct-paiement-titre');
    for (let essai = 0; essai < 10; essai++) {
      const { ok, statut, r } = await demanderPaiement({ action: 'talons_etat', reference });
      if (ok && (r.statut === 'reussi' || r.inscrite)) {
        boite.textContent = '';
        phrase(boite, '✓ ' + T('Paiement reçu : ', 'Payment received: ') + fcfa(r.montant) + '. ' + T('Votre inscription aux cours de talons est confirmée. L’agence vous écrit sur WhatsApp pour la suite.',
          'Your heels class sign-up is confirmed. The agency will message you on WhatsApp with the next steps.'), 'ct-paiement-ok');
        if (window.jouerSon) window.jouerSon('envoi');
        if (window.Rubriques) window.Rubriques.feliciter(boite, '', EN ? '/en/' : '/');
        return;
      }
      if (ok && ['echoue', 'annule', 'expire'].includes(r.statut)) { paiementNonAbouti(boite, T('Le paiement n’a pas abouti.', 'The payment did not go through.'), reference); return; }
      if (ok && retourEchec && essai >= 2) { paiementNonAbouti(boite, T('Le paiement n’a pas abouti.', 'The payment did not go through.'), reference); return; }
      if (!ok && statut === 404) { paiementNonAbouti(boite, T('Paiement introuvable.', 'Payment not found.'), null); return; }
      await new Promise((ok2) => setTimeout(ok2, 3000));
    }
    boite.textContent = '';
    phrase(boite, T('Votre paiement est en cours de vérification.', 'Your payment is being checked.'), 'ct-paiement-titre');
    phrase(boite, T('Dès qu’il est confirmé, votre inscription l’est aussi et l’agence vous écrit sur WhatsApp. Vous pouvez fermer cette page.',
      'As soon as it is confirmed, so is your sign-up, and the agency will message you on WhatsApp. You can close this page.'));
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn--principal'; b.dataset.boutonLibre = '';
    b.textContent = T('Vérifier à nouveau', 'Check again'); b.addEventListener('click', () => suivrePaiement(reference, false));
    boite.appendChild(b);
  }
  const adresse = new URLSearchParams(location.search);
  const refRetour = /^MA2M-\d{4}-[0-9A-F]{10}$/.test(adresse.get('paiement') || '') ? adresse.get('paiement') : null;
  const jetonPayer = /^[0-9a-f]{36}$/.test(adresse.get('payer') || '') ? adresse.get('payer') : null;

  majFormule();
  majEcranPhotos();
  // (30/11/2026, décision de la propriétaire après la visite d'une maman) élève mineure : c'est le parent qui donne son
  // accord, à son nom, comme pour MA2M Academy (fonction partagée majAccordParent, js/app.js)
  const labelAccord = form.querySelector('label[for="ct-consentement"]'), accordMajeur = labelAccord.innerHTML;
  const majAccord = () => majAccordParent({
    label: labelAccord, caseACocher: $('ct-consentement'), mineur: $('ct-majorite').value === 'mineure',
    parentNom: $('ct-parent-nom').value, nomEnfant: $('ct-nom').value, texteMajeur: accordMajeur,
    // (relecture du 30/11/2026) l'accord du parent couvre aussi les photos et la vidéo, comme la case d'une majeure
    objet: ['cette inscription aux cours de talons et l’utilisation de ses informations, photos et vidéo par l’agence seulement pour organiser ses cours',
      'this heels class sign-up and the use of their information, photos and video by the agency only to organise their lessons']
  });
  ['ct-majorite', 'ct-parent-nom', 'ct-nom'].forEach((id) => { $(id).addEventListener('input', majAccord); $(id).addEventListener('change', majAccord); });
  majAccord();
  montrer(1, false);  // (sans défilement au chargement)
  // (30/11/2026) Retour du téléphone : la question d'avant ; page rechargée : la question où l'on était, une fois le brouillon
  // remis (js/brouillon.js). js/rubriques.js est chargé après ce script : la demande attend dans window.MA2M_ETAPES.
  const cfgEtapes = { form, utiles, courante: () => etape, montrer, occupe: () => envoiEnCours };
  if (window.Rubriques && window.Rubriques.etapes) window.Rubriques.etapes(cfgEtapes); else (window.MA2M_ETAPES = window.MA2M_ETAPES || []).push(cfgEtapes);
  // (01/12/2026) retour de la page de paiement, ou lien de paiement envoyé par l'agence (« Paiera plus tard »)
  if (refRetour || jetonPayer) {
    window.MA2M_ECRAN_DEPART = 'inscription';
    if (refRetour) void suivrePaiement(refRetour, adresse.get('retour') === 'echec');
    else void ouvrirPaiement({ jeton: jetonPayer });
    return;
  }
  // Reprise d'un envoi coupé (12/11/2026) : l'inscription gardée dans le téléphone se termine toute seule
  window.MA2M_REPRISE_ICI = 'cours-talons';
  void (async () => {
    const etat = await EnvoiFiable.lire('cours-talons');
    if (!etat || !etat.ligne) return;
    const btn = $('ct-envoyer'); btn.disabled = true;
    const ecranForm = document.getElementById('inscription');
    // (js/rubriques.js peut ne pas être encore chargé : il lira alors MA2M_ECRAN_DEPART en démarrant)
    window.MA2M_ECRAN_DEPART = 'inscription';
    if (ecranForm && ecranForm.hidden && window.Rubriques) window.Rubriques.montrerId('inscription');
    montrer(numeroDe('envoi'), false);   // (dernière étape : « Envoyer » désactivé, jauges, pas de « Suivant »)
    afficherMsg(msg, T('Votre inscription n’avait pas fini de s’envoyer : nous terminons l’envoi…', 'Your sign-up had not finished sending: we are finishing it…'), 'ok');
    if (typeof msg.scrollIntoView === 'function') msg.scrollIntoView({ block: 'center' });
    const annuler = document.createElement('button');
    annuler.type = 'button'; annuler.className = 'lien-annuler-envoi'; annuler.textContent = T('Annuler cet envoi', 'Cancel this submission');
    annuler.addEventListener('click', async () => { await EnvoiFiable.oublier('cours-talons'); location.reload(); });
    msg.appendChild(annuler);
    try { await EnvoiFiable.seul('cours-talons', () => terminerInscription(etat, true), false); } finally { btn.disabled = false; }
  })();
})();
