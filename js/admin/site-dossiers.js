// Nouvelle Administration — Candidatures casting et Demandes recruteurs (bloc 1), reconstruites
// à neuf (PLAN-NOUVELLE-ADMINISTRATION.md, étape 2) : galerie des visages, fiche en pleine page.
// Mêmes données et mêmes règles que l'ancien tableau de bord (inventaire du 22/10/2026, retiré à la démolition : historique git) :
//  - statuts et pastilles avec leurs nombres ; « À revoir » (valeur « en étude ») et « En attente »
//    rangés à part, hors de « Toutes » ; 12 dossiers par page, « Voir plus » ;
//  - changement de statut : premier message du catalogue (js/messages-candidats.js), e-mail parti
//    tout seul s'il y a une adresse (celle du parent pour un mineur), modifiable, renvoyable, WhatsApp ;
//  - « Écrire sur WhatsApp » : tous les messages du catalogue + rendez-vous (date, heure, lieu) ;
//  - photos (casting_photos : stockage signé ou lien Google Drive) : voir, agrandir, supprimer (plus d'ajout ni de
//    remplacement par l'agence depuis le 31/10/2026, chantier 11 : seule la candidate envoie ses photos) ;
//  - code d'inscription d'une personne retenue (code_individuel_creer) ; suppression du dossier ;
//  - recruteur : mannequins choisis (avec leurs visages), retirer un mannequin.
// Outils partagés : js/messages-candidats.js, js/messages-convocations.js (sansMarquesWhatsApp),
// js/emailjs-config.js (envoyerEmailCandidat), js/app.js (numeroWhatsApp, ouvrirGalerieLightbox).
(function () {
  'use strict';
  const P = window.Portail;
  if (!P || !P.espaces.site) return;
  const PAR_PAGE = 12;
  const SOURCES = {
    casting: {
      page: 'b2-candidatures', titre: 'Candidatures', table: 'casting_applications', photos: { table: 'casting_photos', colonne: 'application_id', bucket: 'casting-applications' },
      champStatut: 'status', statuts: ['nouvelle', 'en étude', 'en attente', 'retenue', 'refusée'], aPart: ['en étude', 'en attente'], defaut: 'nouvelle',
      libelles: { nouvelle: 'Nouvelle', vue: 'Vue', 'en étude': 'À revoir', 'en attente': 'En attente', retenue: 'Retenue', 'refusée': 'Refusée' },
      reçue: 'Candidature reçue le '
    },
    recruteur: {
      page: 'b2-recruteurs', titre: 'Demandes recruteurs', table: 'recruiter_requests', photos: null,
      champStatut: 'status', statuts: ['nouvelle', 'vue', 'traitée'], aPart: [], defaut: 'nouvelle',
      libelles: { nouvelle: 'Nouvelle', vue: 'Vue', 'traitée': 'Traitée' },
      reçue: 'Demande reçue le '
    }
  };
  const TONS = { nouvelle: 'erreur', 'en étude': 'alerte', 'en attente': 'info', retenue: 'ok', 'refusée': 'neutre', vue: 'alerte', 'traitée': 'ok' };
  const CHAMPS = {
    casting: [
      ['experience_mannequin', 'Parcours'], ['video_url', 'Vidéo de présentation'],
      ['email', 'E-mail'], ['phone', 'Téléphone'], ['genre', 'Genre'], ['civilite', 'Civilité'], ['city', 'Ville'], ['quartier', 'Quartier'], ['date_naissance', 'Date de naissance'], ['mineur', 'Âge déclaré'],
      ['situation_scolaire', 'Situation scolaire'], ['niveau_etudes', 'Niveau d’études'],
      ['height_cm', 'Taille', 'cm'], ['weight_kg', 'Poids', 'kg'], ['clothing_size', 'Taille vêtements'], ['chest_cm', 'Poitrine', 'cm'], ['waist_cm', 'Taille (tour)', 'cm'],
      ['hips_cm', 'Tour de bassin', 'cm'], ['shoe_size', 'Pointure'],
      ['parent_nom', 'Nom du parent/tuteur'], ['parent_telephone', 'WhatsApp du parent/tuteur'], ['parent_email', 'E-mail du parent/tuteur']
    ],
    recruteur: [['company', 'Entreprise / marque'], ['email', 'E-mail'], ['phone', 'Téléphone'], ['whatsapp', 'WhatsApp'],
      ['city', 'Ville'], ['project_type', 'Type de projet'], ['event_date', 'Date souhaitée']]
  };
  const TEXTES_SPECIAUX = {
    experience_mannequin: { non: 'Débutant·e (jamais été mannequin)', oui: 'Déjà mannequin' },
    mineur: { true: 'Moins de 18 ans', false: '18 ans ou plus' },
    situation_scolaire: { 'en cours': 'Encore élève / étudiant(e)', "plus à l'école": 'N’est plus à l’école', 'jamais scolarisé(e)': 'Jamais scolarisé(e)' }
  };
  // Premier message quand le statut change (catalogue commun, comme « Messages groupés »)
  const PREMIER = { casting: { 'en étude': 'etude', 'en attente': 'attente', retenue: 'retenue', 'refusée': 'refusee' } };
  const MODELES_LIBRES = {
    recruteur_merci: { libelle: '🤝 Remerciement de la demande', sources: ['recruteur'],
      texte: (d) => 'Bonjour ' + (String(d.contact_name || '').trim() || 'Madame, Monsieur') + ',\n\nMerci pour votre demande auprès de Maître Akesse Model Management. Notre équipe l’étudie et revient vers vous très rapidement avec une proposition de profils.\n\nBien cordialement.' },
    libre: { libelle: '✏️ Message libre', sources: ['casting', 'recruteur'],
      texte: (d) => d.contact_name ? 'Bonjour ' + String(d.contact_name).trim() + ',\n\n' : 'Bonjour ' + (contactsEnvoi(d).parent ? salutationParent(d.parent_nom) : nomAvecCivilite(d)) + ',\n\n' }
  };

  // Réglages des dossiers lus par les Messages groupés (js/messages-groupes.js), au format de
  // l'ancien tableau de bord : table, champ du statut, statuts et libellés.
  window.MA2M_DOSSIERS = {
    casting: { table: 'casting_applications', statutChamp: 'status', statuts: SOURCES.casting.statuts, libellesStatut: SOURCES.casting.libelles },
    inscription: { table: 'inscriptions_mannequins', statutChamp: 'statut', statuts: ['en attente de paiement', 'dossier en vérification', 'payée', 'annulée'],
      libellesStatut: { 'en attente de paiement': 'Paiement à vérifier', 'dossier en vérification': 'Dossier en vérification', 'payée': 'Inscription validée', 'annulée': 'Refusée' } }
  };

  // ---------- Outils ----------
  const etat = (source) => (P.etat['dossiers-' + source] = P.etat['dossiers-' + source] || { filtre: SOURCES[source].defaut, pages: 1 });
  const lienWa = (numero) => { const n = numeroWhatsApp(numero); return n ? 'https://wa.me/' + n : null; };
  const estVideoDrive = (u) => P.estVideoDrive(u), lecteurVideo = (u) => P.lecteurVideo(u);  // (L-18, js/admin/coque.js)
  const contacts = (source, d) => source === 'casting' ? contactsEnvoi(d) : { parent: false, email: d.email || '', phone: d.whatsapp || d.phone };
  const nomDe = (source, d) => source === 'recruteur' ? (d.contact_name || d.company || 'Sans nom') : (d.full_name || 'Sans nom');
  const destinataire = (source, d) => { const c = contacts(source, d); return c.parent ? salutationParent(d.parent_nom) : (source === 'recruteur' ? nomDe(source, d) : nomAvecCivilite(d)); };
  const ageDe = (d) => { const a = P.age(d.date_naissance); return a === null || a === undefined ? null : a; };
  // (22/11/2026, minimisation ARTCI) mineur(e) : d'après sa date de naissance (anciennes candidatures) ou son choix
  // « moins de 18 ans » (nouvelles candidatures, sans date de naissance)
  const mineurDe = (d) => estMineurDossier(d);  // (règle commune : js/messages-candidats.js)
  function typeDe(d) {
    if (d.type_candidature === 'projet') return d.projet_nom || 'Projet';
    // (25/11/2026) la porte choisie sur « Intégrer l'agence » (js/messages-candidats.js, porteCandidature)
    if (d.type_candidature === 'agence') { const porte = porteCandidature(d); return porte ? window.Partage.libellePorte(porte.cle) : 'Intégrer l’agence'; }  // (libellé en clair, js/partage.js)
    if (d.type_candidature === 'direct') return 'Casting direct (agence)';
    return null;
  }
  const dateFr = (d) => new Date(d).toLocaleDateString('fr-FR', { timeZone: 'Africa/Abidjan' });
  function meta(source, d) {
    if (source === 'recruteur') return [d.project_type, d.company, P.dateEtHeure(d.created_at)].filter(Boolean).join(' · ');
    return [typeDe(d), d.experience_mannequin === 'non' ? 'Débutant·e' : null, d.city, P.dateEtHeure(d.created_at)].filter(Boolean).join(' · ');
  }
  async function compter(conf, statut) {
    let q = sb.from(conf.table).select('id', { count: 'exact', head: true });
    if (statut) q = q.eq(conf.champStatut, statut);
    const { count, error } = await q;
    if (error) throw error;
    return count || 0;
  }
  const estPhotoR2 = (p) => !!(p && P.photosR2.est(p.chemin));  // (L-17, js/admin/coque.js)
  // Photos d'un ou plusieurs dossiers : { idDossier: [{ id, chemin, url, affiche }] }
  async function photosDe(conf, ids) {
    if (!conf.photos || !ids.length) return {};
    const lignes = await P.bd(sb.from(conf.photos.table).select('id, chemin, url, ' + conf.photos.colonne).in(conf.photos.colonne, ids));
    // (16/11/2026, L-17) photos des candidatures chez Cloudflare R2 (chemin « r2:… ») : adresses signées d'1 heure
    // demandées au serveur. Copies Drive cachées s'il y a au moins autant de photos Cloudflare AFFICHABLES
    // (P.photosR2.filtrer, js/admin/coque.js) ; rien n'est supprimé.
    const signeesR2 = await P.photosR2.adresses(lignes.filter(estPhotoR2).map((p) => p.chemin));
    const chemins = lignes.map((p) => p.chemin).filter((c) => c && !c.startsWith('r2:'));
    const signees = {};
    if (chemins.length) {
      const { data } = await sb.storage.from(conf.photos.bucket).createSignedUrls(chemins, 3600);
      (Array.isArray(data) ? data : []).forEach((s) => { if (s.path && s.signedUrl) signees[s.path] = s.signedUrl; });
    }
    const parDossier = {};
    lignes.forEach((p) => {
      const affiche = estPhotoR2(p) ? signeesR2[p.chemin] : p.chemin ? signees[p.chemin] : p.url;
      (parDossier[p[conf.photos.colonne]] = parDossier[p[conf.photos.colonne]] || [])
        .push(Object.assign({ affiche, r2: estPhotoR2(p), drive: P.photosR2.estCopieDrive(p.url, p.chemin) }, p));
    });
    Object.keys(parDossier).forEach((id) => { parDossier[id] = P.photosR2.filtrer(parDossier[id]); if (!parDossier[id].length) delete parDossier[id]; });
    return parDossier;
  }
  // première photo de chaque dossier, pour les médaillons des autres écrans (codes d'accès…) :
  // { idDossier: adresse } (js/admin/coque.js, 23/10/2026)
  P.photosDossiers = async (page, ids) => {
    const conf = Object.values(SOURCES).find((c) => c.page === page), parDossier = conf ? await photosDe(conf, ids) : {}, une = {};
    Object.keys(parDossier).forEach((id) => { une[id] = parDossier[id][0].affiche; });
    return une;
  };
  // Visage d'un dossier (photo jointe, sinon initiales) ; l'adresse est déjà prête (pas de urlLegere)
  const visageDossier = P.visageDistant;  // (js/admin/coque.js, commun avec les cours de talons)

  // ---------- Messages déjà envoyés (12/11/2026, registre messages_candidats, js/messages-candidats.js) ----------
  const SORTES = { information: ['✓', 'Prévenue'], convocation: ['📨', 'Convoquée'], relance: ['🔁', 'Relancée'], contact: ['💬', 'Contactée sur WhatsApp'], libre: ['✉️', 'Message envoyé'] };
  const jourMois = (d) => new Date(d).toLocaleDateString('fr-FR', { timeZone: 'Africa/Abidjan', day: '2-digit', month: '2-digit' });
  // { idCandidature: [lignes, la plus récente d'abord] } ; null si le fichier SQL n'est pas encore collé (rien affiché :
  // « Aucun message envoyé » serait faux, des messages sont déjà partis avant le registre)
  async function suiviMessages(ids) {
    if (!ids.length) return {};
    const lignes = await P.bd(sb.from('messages_candidats').select('candidature_id, sorte, canal, modele, envoye_le').in('candidature_id', ids).order('envoye_le', { ascending: false })).catch(() => null);
    if (!lignes) return null;
    const par = {};
    lignes.forEach((l) => { (par[l.candidature_id] = par[l.candidature_id] || []).push(l); });
    return par;
  }
  // sur la carte : la dernière fois pour chaque sorte (information, convocation, relance), sinon « aucun message »
  function resumeSuivi(lignes) {
    if (!lignes || !lignes.length) return '<span class="dossier-suivi aucun">Aucun message envoyé</span>';
    const vues = {};
    lignes.forEach((l) => { const s = l.sorte === 'libre' || l.sorte === 'contact' ? 'contact' : l.sorte; if (!vues[s]) vues[s] = l.envoye_le; });
    return '<span class="dossier-suivi">' + ['information', 'convocation', 'relance', 'contact'].filter((s) => vues[s])
      .map((s) => '<span>' + SORTES[s][0] + ' ' + P.esc(SORTES[s][1] + ' le ' + jourMois(vues[s])) + '</span>').join('') + '</span>';
  }
  async function blocMessagesEnvoyes(id) {
    const suivi = await suiviMessages([id]);
    if (!suivi) return '';
    const lignes = suivi[id] || [];
    return '<section class="carte"><h2>Messages envoyés</h2>' + (lignes.length ? '<ul class="messages-envoyes">' + lignes.map((l) => {
      const m = l.modele && messageCandidatParCle(l.modele);
      return '<li><b>' + SORTES[l.sorte][0] + ' ' + P.esc(m ? m.libelle.replace(/^\S+\s/, '') : SORTES[l.sorte][1]) + '</b><small>' +
        P.esc((l.canal === 'email' ? 'E-mail' : 'WhatsApp') + ' · ' + P.dateEtHeure(l.envoye_le)) + '</small></li>';
    }).join('') + '</ul>' : '<p class="doux">Aucun message envoyé pour le moment.</p>') + '</section>';
  }
  function copierAvantWhatsApp(texte, statut) {
    const echec = () => {
      const message = 'Copie indisponible. Vous pouvez copier le texte depuis la fiche.';
      if (statut) statut.textContent = message;
      else P.message(message);
    };
    if (!navigator.clipboard?.writeText) { echec(); return; }
    navigator.clipboard.writeText(texteLienRassurant(texte)).then(() => {
      if (statut) statut.textContent = 'Message copié. Collez-le dans WhatsApp, puis appuyez sur « Envoyer ».';
    }).catch(echec);
  }

  // Ouvrir le lien direct du dossier, avec le message préparé dans le presse-papiers.
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('#dos-wa-ouvrir, #dos-notif-wa, #dos-parent-wa');
    if (!a || !fiche) return;
    if (a.id === 'dos-parent-wa') {
      copierAvantWhatsApp(texteLienParent(fiche.d, fiche.d.parent_jeton), document.getElementById('dos-parent-statut'));
      return;
    }
    const notification = a.id === 'dos-notif-wa';
    const zone = document.getElementById(notification ? 'dos-notif-texte' : 'dos-wa-texte');
    const statut = document.getElementById(notification ? 'dos-notif-statut' : 'dos-wa-statut');
    if (zone) copierAvantWhatsApp(zone.value, statut);
  });

  // ce qui part depuis la fiche, l'étude et les cartes est noté (WhatsApp : au moment où il s'ouvre, message prêt)
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a#dos-notif-wa, a#dos-wa-ouvrir, a.dossier-wa[data-candidature]');
    if (!a) return;
    if (a.classList.contains('dossier-wa')) return noterMessageCandidat(a.dataset.candidature, null, 'whatsapp', 'contact');
    if (!fiche || fiche.source !== 'casting') return;
    if (a.id === 'dos-notif-wa') return noterMessageCandidat(fiche.d.id, fiche.cleNotif, 'whatsapp');
    const v = (document.getElementById('dos-wa-modele') || {}).value || '';
    noterMessageCandidat(fiche.d.id, v.indexOf('c:') === 0 ? v.slice(2) : null, 'whatsapp');
  });

  // ---------- Liste ----------
  // (17/11/2026, décision de la propriétaire) envois arrivés SANS la vérification anti-robots (supabase-a-verifier.sql,
  // noterAVerifier dans api/portail.js) : étiquette « À vérifier ». Table absente (fichier pas encore collé) : rien.
  async function aVerifier(ids) {
    if (!ids.length) return new Set();
    const { data, error } = await sb.from('envois_a_verifier').select('ref').in('ref', ids);
    return new Set(error ? [] : (data || []).map((x) => x.ref));
  }
  const ETIQUETTE_A_VERIFIER = () => P.pastille('⚠ À vérifier', 'alerte');
  // (24/11/2026) mineur(e) : la réponse du parent dans la liste (rien quand il a confirmé)
  function pastilleParentListe(d) {
    if (d.parent_confirme_le) return '';
    if (d.parent_refuse_le) return ' ' + P.pastille('Refusée par le parent', 'erreur');
    return ' ' + P.pastille('Parent non confirmé', 'alerte');
  }
  async function liste(source) {
    const conf = SOURCES[source], e = etat(source);
    const [total, ...parStatut] = await Promise.all([compter(conf)].concat(conf.statuts.map((s) => compter(conf, s))));
    const nb = {};
    conf.statuts.forEach((s, i) => { nb[s] = parStatut[i]; });
    let q = sb.from(conf.table).select('*', { count: 'exact' }).order('created_at', { ascending: false });
    if (e.filtre !== 'toutes') q = q.eq(conf.champStatut, e.filtre);
    else if (conf.aPart.length) q = q.not(conf.champStatut, 'in', '(' + conf.aPart.map((x) => '"' + x + '"').join(',') + ')');
    const { data, count, error } = await q.range(0, e.pages * PAR_PAGE - 1);
    if (error) throw error;
    const dossiers = data || [];
    const [photos, suivi, douteux] = await Promise.all([photosDe(conf, dossiers.map((d) => d.id)).catch(() => ({})), source === 'casting' ? suiviMessages(dossiers.map((d) => d.id)) : {},
      aVerifier(dossiers.map((d) => d.id)).catch(() => new Set())]);
    const pastille = (s) => {
      const compte = s === 'toutes' ? total - conf.aPart.reduce((n, x) => n + (nb[x] || 0), 0) : (nb[s] || 0);
      return '<button type="button" class="btn petit' + (e.filtre === s ? ' actif' : '') + '" data-action="dossiers-filtre" data-source="' + source + '" data-filtre="' + P.esc(s) + '"' +
        (e.filtre === s ? ' aria-pressed="true"' : ' aria-pressed="false"') + '>' + P.esc(s === 'toutes' ? 'Toutes' : conf.libelles[s]) + ' <span class="nb">' + compte + '</span></button>';
    };
    const filtres = '<div class="segments">' + ['toutes'].concat(conf.statuts.filter((s) => !conf.aPart.includes(s))).map(pastille).join('') +
      (conf.aPart.length ? '<span class="a-part">À part :</span>' + conf.aPart.map(pastille).join('') : '') + '</div>';
    const carte = (d, i) => {
      const c = contacts(source, d), wa = lienWa(c.phone), age = source === 'casting' ? ageDe(d) : null, ph = (photos[d.id] || [])[0];
      const statut = d[conf.champStatut];
      return '<article class="dossier-carte apparait" style="--i:' + Math.min(i, 12) + '">' +
        '<a class="dossier-lien" href="#/site/' + conf.page + '/' + P.esc(d.id) + '">' +
        (source === 'casting' ? visageDossier(ph && ph.affiche, nomDe(source, d), 'dossier-visage') : '<span class="dossier-sigle" aria-hidden="true">' + P.esc(P.initiales(nomDe(source, d))) + '</span>') +
        '<span class="dossier-texte"><span class="dossier-nom">' + P.esc(nomDe(source, d)) + (source === 'casting' && mineurDe(d) ? ' ' + P.pastille(d.genre === 'femme' ? 'Mineure' : 'Mineur', 'info') + pastilleParentListe(d) : '') + '</span>' +
        '<span class="dossier-meta">' + P.esc(meta(source, d)) + '</span>' +
        P.pastille(conf.libelles[statut] || statut || '', TONS[statut]) + (douteux.has(d.id) ? ' ' + ETIQUETTE_A_VERIFIER() : '') + (source === 'casting' && suivi ? resumeSuivi(suivi[d.id]) : '') + '</span></a>' +
        (wa ? '<a class="dossier-wa"' + (source === 'casting' ? ' data-candidature="' + P.esc(d.id) + '"' : '') + ' href="' + P.esc(wa) + '" target="_blank" rel="noopener" aria-label="WhatsApp ' + (c.parent ? 'du parent de ' : '') + P.esc(nomDe(source, d)) + '">' + (c.parent ? 'WhatsApp parent ↗' : 'WhatsApp ↗') + '</a>' : '') +
        '</article>';
    };
    // (12/11/2026, demande de la propriétaire) regroupées par jour d'arrivée, les plus récentes en haut, dans chaque filtre
    const cartes = P.parJour(dossiers, (d) => d.created_at).map((g) => '<section class="jour-groupe"><h2 class="jour-titre">' + P.esc(g.titre) +
      ' <span class="nb">' + g.elements.length + '</span></h2><div class="dossiers-grille' + (source === 'recruteur' ? ' sans-visage' : '') + '">' +
      g.elements.map((d) => carte(d, dossiers.indexOf(d))).join('') + '</div></section>').join('');
    const plus = count > dossiers.length ? '<button type="button" class="btn" data-action="dossiers-plus" data-source="' + source + '">Voir plus (' + (count - dossiers.length) + ' de plus)</button>' : '';
    // (11/11/2026, maquette validée) étudier une à une, en grand ; (12/11/2026, « Les 2 » de la propriétaire) pour
    // CHAQUE filtre (Nouvelles, Retenues, Refusées, À revoir, En attente, Toutes), pas seulement les nouvelles
    // (17/11/2026, demande de la propriétaire) candidatures : plus de bouton « Étudier », la fiche a désormais le même
    // affichage en grand (ficheCandidature) ; il reste pour les demandes recruteurs. L'écran d'étude des candidatures
    // est GARDÉ exprès (joignable par #/site/b2-candidatures/etude), au cas où la propriétaire le redemande.
    const etudier = source === 'casting' ? '' : boutonEtude(source, e.filtre, e.filtre === 'toutes' ? total - conf.aPart.reduce((n, x) => n + (nb[x] || 0), 0) : (nb[e.filtre] || 0));
    // (15/11/2026, « premium partout ») les chiffres en carte façon carte bancaire (P.carteHero, js/admin/coque.js)
    const hero = P.carteHero ? P.carteHero({ titre: String(conf.titre).toUpperCase(), grand: String(total), unite: total > 1 ? 'dossiers' : 'dossier',
      tuiles: conf.statuts.filter((k) => !conf.aPart.includes(k)).slice(0, 3).map((k) => [nb[k] || 0, String(conf.libelles[k]).toLowerCase()]) }) : '';
    return P.entete(conf.titre, '<span class="doux">' + total + ' au total</span>') + hero + filtres + etudier +
      (cartes ? cartes + plus :
        '<div class="carte vide">Aucun dossier « ' + P.esc(e.filtre === 'toutes' ? 'toutes' : conf.libelles[e.filtre]) + ' » pour le moment.</div>');
  }
  P.actions['dossiers-filtre'] = (el) => { const e = etat(el.dataset.source); e.filtre = el.dataset.filtre; e.pages = 1; return P.afficher(); };
  P.actions['dossiers-plus'] = (el) => { etat(el.dataset.source).pages += 1; return P.afficher(); };

  // ---------- Fiche ----------
  let fiche = null; // { source, d, photos }
  function noteParent(source, d) { return contacts(source, d).parent ? ' Personne mineure : le message part vers son parent (' + salutationParent(d.parent_nom) + ').' : ''; }
  function modeleDe(cle) {
    if (cle.indexOf('c:') !== 0) return MODELES_LIBRES[cle] || null;
    const m = messageCandidatParCle(cle.slice(2));
    if (!m) return null;
    return { rdv: m.rdv, texte: (d) => personnaliserMessage(texteMessageCandidat(m, d, typeCandidature(d)), d, {
      date: (document.getElementById('dos-wa-date') || {}).value, heure: (document.getElementById('dos-wa-heure') || {}).value, lieu: (document.getElementById('dos-wa-lieu') || {}).value
    }, (k) => '[' + k + ' à préciser]') };
  }
  function modeleParDefaut(source, d) {
    if (source !== 'casting') return 'libre';
    const m = MESSAGES_CANDIDATS.find((x) => x.source === source && x.statut === d.status && x.groupe && !x.premier) ||
      MESSAGES_CANDIDATS.find((x) => x.source === source && x.statut === d.status && !x.premier);
    return m ? 'c:' + m.cle : 'libre';
  }
  // (17/11/2026, demande de la propriétaire) la vidéo de présentation en grand, sur toute la largeur, sous les photos
  // (24/11/2026, demande de la propriétaire) une commune d'Abidjan s'affiche « Abidjan · Adjamé » (le formulaire
  // enregistre la commune seule : villeAvecCommune, js/app.js)
  const villeLisible = (v) => (v && typeof COMMUNES_ABIDJAN !== 'undefined' && COMMUNES_ABIDJAN.includes(v) ? 'Abidjan · ' + v : v);
  function blocVideo(d) {
    return d && estVideoDrive(d.video_url) ? '<section class="carte fiche-video"><h2>Vidéo de présentation</h2>' + lecteurVideo(d.video_url) + '</section>' : '';
  }
  // la valeur affichée d'un champ (lien WhatsApp, textes lisibles, âge…) ; '' si vide. Partagée par blocChamps et la fiche
  // d'une candidature (ficheCandidature), pour ne rien recopier.
  function valeurChamp(source, d, cle, unite) {
    const v = d[cle];
    if (!v && !(cle === 'mineur' && v === false)) return '';  // (« 18 ans ou plus » : false s'affiche aussi)
    // (24/11/2026) WhatsApp du parent recopié de la candidate : pas de lien « ↗ WhatsApp » vers ce numéro
    const age = source === 'casting' ? ageDe(d) : null, parentJoignable = source === 'casting' && mineurDe(d) && d.parent_telephone &&
      coordonneesParentCopiees({ telephone: d.phone, parentTelephone: d.parent_telephone }) !== 'telephone';
    const wa = (parentJoignable ? cle === 'parent_telephone' : (cle === 'phone' || cle === 'whatsapp')) ? lienWa(v) : null;
    if (cle === 'video_url' && estVideoDrive(v)) return '';   // (17/11) lue en grand dans son propre bloc (blocVideo)
    if (cle === 'city' && source === 'casting') return P.esc(villeLisible(v));
    return wa ? '<a href="' + P.esc(wa) + '" target="_blank" rel="noopener">' + P.esc(v) + ' ↗ WhatsApp</a>' :
      P.esc((TEXTES_SPECIAUX[cle] && TEXTES_SPECIAUX[cle][v]) || (cle === 'date_naissance' ? P.date(v) + (age !== null ? ' (' + age + ' ans)' : '') : v)) + (unite ? ' ' + unite : '') +
      (parentJoignable && cle === 'phone' ? ' <small class="doux">(mineur : écrire au parent)</small>' : '');
  }
  function blocChamps(source, d, seulement, sauf) {
    return '<dl class="champs">' + CHAMPS[source].filter(([cle]) => (!seulement || seulement.includes(cle)) && !(sauf && sauf.includes(cle))).map(([cle, libelle, unite]) => {
      const valeur = valeurChamp(source, d, cle, unite);
      return valeur ? '<div><dt>' + P.esc(libelle) + '</dt><dd>' + valeur + '</dd></div>' : '';
    }).join('') + '</dl>';
  }
  function blocPhotos(source) {
    if (source !== 'casting') return '';
    const ph = fiche.photos;
    return '<section class="galerie-dossier" aria-label="Photos">' + (ph.length ? ph.map((p, i) =>
      '<figure class="photo-dossier apparait" style="--i:' + i + '"><button type="button" class="photo-ouvrir" data-action="dossier-photo-voir" data-index="' + i + '" aria-label="Agrandir la photo ' + (i + 1) + '">' +
      visageDossier(p.affiche, fiche.d.full_name) + '</button>' +
      '<figcaption><button type="button" class="btn petit" data-action="dossier-photo-supprimer" data-photo="' + P.esc(p.id) + '" aria-label="Supprimer la photo ' + (i + 1) + '">✕</button></figcaption></figure>').join('') :
      P.drive.encart('candidature', fiche.d.id, fiche.dossierDrive)) +
      '<p class="doux petit-texte" id="dos-photo-msg" role="status"></p></section>';
  }
  function blocStatut(source) {
    const conf = SOURCES[source], d = fiche.d;
    return '<section class="carte"><h2>Statut</h2><div class="segments statuts" role="group" aria-label="Statut du dossier">' + conf.statuts.map((s) =>
      '<button type="button" class="btn petit' + (d[conf.champStatut] === s ? ' actif' : '') + '" aria-pressed="' + (d[conf.champStatut] === s) + '" data-action="dossier-statut" data-statut="' + P.esc(s) + '">' + P.esc(conf.libelles[s]) + '</button>').join('') +
      '</div><div id="dos-notification"></div></section>';
  }
  function blocWhatsApp(source) {
    const d = fiche.d;
    if (!lienWa(contacts(source, d).phone)) return '';
    const options = MESSAGES_CANDIDATS.filter((m) => m.source === source && !m.premier).map((m) => '<option value="c:' + m.cle + '">' + P.esc(m.libelle) + '</option>').join('') +
      Object.keys(MODELES_LIBRES).filter((k) => MODELES_LIBRES[k].sources.includes(source)).map((k) => '<option value="' + k + '">' + P.esc(MODELES_LIBRES[k].libelle) + '</option>').join('');
    const rdv = infosRdvMemorisees();
    return '<section class="carte"><h2>Écrire sur WhatsApp</h2><div class="grille" style="gap:12px">' +
      '<label class="fl" for="dos-wa-modele">Message<select id="dos-wa-modele" data-change="dossier-wa-modele">' + options + '</select></label>' +
      '<div class="rdv" id="dos-wa-rdv" hidden><label class="fl" for="dos-wa-date">Date<input type="date" id="dos-wa-date" value="' + P.esc(dimancheSuivantISO()) + '"></label>' +
      '<label class="fl" for="dos-wa-heure">Heure<input id="dos-wa-heure" value="' + P.esc(rdv.heure) + '"></label>' +
      '<label class="fl" for="dos-wa-lieu">Lieu<input id="dos-wa-lieu" value="' + P.esc(rdv.lieu) + '"></label></div>' +
      '<label class="fl" for="dos-wa-texte">Texte (modifiable)<textarea id="dos-wa-texte" rows="9"></textarea></label>' +
      '<div class="ligne"><a class="btn rouge" id="dos-wa-ouvrir" target="_blank" rel="noopener" href="#">Copier le message et ouvrir WhatsApp</a>' +
      (source === 'casting' && contacts(source, d).email ? '<button type="button" class="btn" data-action="dossier-wa-email">✉️ Envoyer aussi par e-mail</button>' : '') + '</div>' +
      '<p class="doux petit-texte" id="dos-wa-statut" role="status">Collez le message dans la discussion WhatsApp, puis appuyez sur « Envoyer ».' + P.esc(noteParent(source, d)) + '</p></div></section>';
  }
  async function blocMannequinsChoisis() {
    const choisis = await P.bd(sb.from('recruiter_request_models').select('id, model_id, model_name_snapshot, model_height_snapshot').eq('request_id', fiche.d.id));
    const photos = await P.photosCouverture(choisis.map((m) => m.model_id).filter(Boolean)).catch(() => ({}));
    return '<section class="carte"><h2>Mannequins choisis par le recruteur</h2>' + (choisis.length ? '<div class="choisis">' + choisis.map((m) =>
      '<div class="choisi">' + P.visage(photos[m.model_id], m.model_name_snapshot, 'choisi-visage') +
      '<span><b>' + P.esc(m.model_name_snapshot || 'Mannequin') + '</b>' + (m.model_height_snapshot ? '<small>' + P.esc(m.model_height_snapshot) + ' cm</small>' : '') +
      (m.model_id ? '<a href="/mannequin.html?id=' + P.esc(m.model_id) + '" target="_blank" rel="noopener">Voir la fiche ↗</a>' : '') + '</span>' +
      '<button type="button" class="btn petit" data-action="dossier-retirer-mannequin" data-choix="' + P.esc(m.id) + '" aria-label="Retirer ' + P.esc(m.model_name_snapshot || 'ce mannequin') + ' de la sélection">✕</button></div>').join('') + '</div>' :
      '<p class="doux">Aucun mannequin dans cette sélection.</p>') +
      // (24/10/2026) annoncer la sélection du client aux mannequins, puis les convoquer
      (choisis.some((m) => m.model_id) ? '<div class="ligne"><button type="button" class="btn rouge" data-action="dossier-recruteur-convoquer">📨 Annoncer la sélection et convoquer</button></div>' : '') + '</section>';
  }
  // type de l'agenda deviné d'après le « type de projet » écrit par le client
  const typeDuProjet = (t) => { t = String(t || '').toLowerCase(); return /d[ée]fil/.test(t) ? 'defile' : /shoot|photo/.test(t) ? 'shooting' : /casting/.test(t) ? 'casting' : /show/.test(t) ? 'show' : /[ée]v[ée]nement/.test(t) ? 'evenement' : 'autre'; };
  P.actions['dossier-recruteur-convoquer'] = async () => {
    const d = fiche.d;
    const choisis = await P.bd(sb.from('recruiter_request_models').select('model_id').eq('request_id', d.id));
    const ids = [...new Set(choisis.map((m) => m.model_id).filter(Boolean))];
    P.convoquerSelection(ids, { titre: [d.project_type, d.company].filter(Boolean).join(' · ') || 'Sélection client', type: typeDuProjet(d.project_type),
      date: d.event_date || '', ville: d.city || '', client: d.company || d.contact_name || '' });
  };
  // (25/11/2026, accord de la propriétaire) Agence de représentation, simple représentation : gratuit, pas de code
  // d'inscription. 1) « Créer sa fiche » : fiche du registre recopiée de la candidature + relation en attente du contrat
  // (representation_creer_fiche) ; 2) « Générer le code d'espace » (code_espace_creer, sans paiement pour elle seulement :
  // supabase-representation-fiche.sql) puis envoi par WhatsApp.
  async function blocRepresentation(d) {
    const titre = '<h2>Agence de représentation</h2><p class="doux petit-texte">Simple représentation : gratuit, pas de code d’inscription (l’inscription payante est celle de MA2M Academy).</p>';
    // (lecture impossible : on le dit, au lieu de proposer de recréer une fiche ou un code déjà envoyé)
    const illisible = '<section class="carte code-zone">' + titre + '<p>Impossible de lire sa fiche pour l’instant (réseau ou connexion). Rechargez la page.</p></section>';
    let fiches;
    try { fiches = await P.bd(sb.from('agence_mannequins').select('id, user_id').eq('candidature_id', d.id).limit(1)); } catch (e) { return illisible; }
    const m = fiches[0];
    if (!m) {
      if (mineurDe(d) && !d.parent_confirme_le) return '<section class="carte code-zone">' + titre + '<p>Attendez la confirmation du parent pour créer sa fiche.</p></section>';
      return '<section class="carte code-zone">' + titre + '<p>1. Créez sa fiche : ses informations sont recopiées de sa candidature, et son contrat de représentation est noté « en attente de signature ».</p>' +
        '<button type="button" class="btn rouge" data-action="dossier-representation-fiche">Créer sa fiche</button></section>';
    }
    if (m.user_id) return '<section class="carte code-zone">' + titre + '<p>✓ Sa fiche est créée et son espace dans l’application aussi.</p></section>';
    let codes;
    try {
      codes = await P.bd(sb.from('codes_espace').select('code, expire_le').eq('mannequin_id', m.id).eq('annule', false).is('utilise_le', null)
        .gt('expire_le', new Date().toISOString()).order('expire_le', { ascending: false }).limit(1));
    } catch (e) { return illisible; }
    const code = codes[0];
    if (!code) {
      return '<section class="carte code-zone">' + titre + '<p>✓ Sa fiche est créée.</p><p>2. Générez son code d’espace : elle s’en servira pour créer son compte dans l’application (une seule fois, valable 7 jours).</p>' +
        '<button type="button" class="btn rouge" data-action="dossier-representation-code" data-id="' + P.esc(m.id) + '">Générer le code d’espace</button></section>';
    }
    const wa = lienWhatsAppCodeEspaceRepresentation(d, code.code, P.dateHeure(code.expire_le));  // js/messages-candidats.js
    return '<section class="carte code-zone">' + titre + '<p>✓ Sa fiche est créée.</p><p class="code-valeur"><strong id="dos-code">' + P.esc(code.code) + '</strong>, code d’espace valable jusqu’au ' + P.esc(P.dateHeure(code.expire_le)) + '</p><div class="ligne">' +
      '<button type="button" class="btn" data-action="dossier-code-copier">Copier</button>' +
      (wa ? '<a class="btn rouge" href="' + P.esc(wa) + '" target="_blank" rel="noopener">💬 Envoyer par WhatsApp</a>' : '') + '</div></section>';
  }
  async function blocCode() {
    const d = fiche.d;
    if (fiche.source !== 'casting' || d.status !== 'retenue') return '';
    // (25/11/2026, refonte) Talent Network : jamais de frais. Le code mène à l'inscription PAYANTE de MA2M Academy : on
    // ne le propose pas ; la personne est ajoutée par « Ajouter une personne » en attendant les contrats sur le site.
    const porte = porteCandidature(d);  // (js/messages-candidats.js)
    if (porte && porte.cle === 'reseau') return blocRepresentation(d);
    const codes = await P.bd(sb.from('codes_inscription').select('code, utilise, utilise_le').eq('candidature_id', d.id)).catch(() => []);
    const libre = codes.find((c) => !c.utilise), utilise = codes.find((c) => c.utilise);
    let corps;
    if (utilise && !libre) corps = '<p>Code ' + P.esc(utilise.code) + ' utilisé le ' + P.date(utilise.utilise_le || new Date().toISOString()) + ' : l’inscription est faite.</p>';
    else if (libre) {
      const wa = lienWhatsAppCode(d, libre.code);  // js/messages-candidats.js
      corps = '<p class="code-valeur"><strong id="dos-code">' + P.esc(libre.code) + '</strong>, valable une seule fois</p><div class="ligne">' +
        '<button type="button" class="btn" data-action="dossier-code-copier">Copier</button>' +
        (wa ? '<a class="btn rouge" href="' + P.esc(wa) + '" target="_blank" rel="noopener">💬 Envoyer par WhatsApp</a>' : '') + '</div>';
    } else corps = '<p class="doux">Pas encore de code. Créez-le seulement quand la personne montre son intérêt pour s’inscrire.</p>' +
      '<button type="button" class="btn rouge" data-action="dossier-code-creer">La personne veut s’inscrire : créer son code</button>';
    return '<section class="carte code-zone"><h2>Code d’inscription</h2>' + corps + '</section>';
  }
  // (16/11/2026, demande de la propriétaire) supprimer (vieux messages d'essai…) : administratrice principale seulement,
  // avec confirmation ; la base l'impose aussi (supabase-suppression-messages.sql). Partagé par les deux fiches.
  function blocSupprimer(conf) {
    return P.moi && P.moi.role === 'principal' ? '<section class="carte zone-danger"><h2>Supprimer</h2><p class="doux petit-texte">Supprime définitivement ce dossier' + (conf.photos ? ' et ses photos enregistrées sur le site ; son dossier Google Drive va à la corbeille de Drive (récupérable 30 jours)' : '') + '.</p>' +
      '<button type="button" class="btn" data-action="dossier-supprimer">🗑 Supprimer ce dossier</button></section>' : '';
  }
  const retourListe = (conf) => '<a class="retour-liste" href="#/site/' + conf.page + '">← ' + P.esc(conf.titre) + '</a>';
  // (17/11/2026, demande de la propriétaire : « très esthétique, très élégant, qui donne envie de lire ») la fiche d'une
  // candidature reprend l'affichage du mode Étudier : grande photo qui défile, nom et informations en bas, puis le
  // dossier en dessous comme une page de magazine. Sur ordinateur : la photo à gauche reste en place, le dossier à droite.
  const ENCART_A_VERIFIER = () => '<section class="carte a-verifier"><h2>' + ETIQUETTE_A_VERIFIER() + '</h2><p class="doux">Envoyé sans la vérification anti-robots : le téléphone n’a pas pu la charger. C’est souvent une vraie personne, mais regardez le dossier avant d’y donner suite.</p>' +
    '<button type="button" class="btn petit" data-action="dossier-a-verifier-ok">✓ C’est une vraie personne</button></section>';
  // (24/11/2026, décision de la propriétaire) candidature d'une personne mineure : le parent confirme lui-même avec son
  // lien personnel (confirmation-parent.html, supabase-parent-candidature.sql). Alerte si ses coordonnées sont celles de
  // la candidate (coordonneesParentCopiees, js/app.js). Les coordonnées du parent sont lues ici, plus dans « Informations ».
  const CHAMPS_PARENT = ['parent_nom', 'parent_telephone', 'parent_email'];
  const COPIES = { telephone: 'le WhatsApp du parent est celui de la candidate', email: 'l’e-mail du parent est celui de la candidate', nom: 'le nom du parent est celui de la candidate' };
  // (toujours l'adresse publique du site, comme les autres liens personnels, même depuis admin. ou un aperçu)
  const lienParent = (jeton) => 'https://www.maitreakessemodelmanagement.com/confirmation-parent?j=' + encodeURIComponent(jeton);
  // (24/11/2026, demande de la propriétaire) un vrai message qui explique tout AVANT le lien : beaucoup de parents
  // n'ouvrent pas un lien sans savoir de quoi il s'agit
  const texteLienParent = (d, jeton) => texteConfirmationParent(d, lienParent(jeton));  // (js/messages-candidats.js)
  // état de la réponse du parent (pastille, avec son nom et la date)
  function etatReponseParent(d) {
    const quand = (date) => ' <span class="doux">' + P.esc([d.parent_confirme_nom, P.dateEtHeure(date)].filter(Boolean).join(' · ')) + '</span>';
    // (essai réel du 24/11) nom donné par le « parent » pris dans celui de l'enfant : accepté (familles), mais signalé
    const douteux = (d.parent_confirme_le || d.parent_refuse_le) && nomPrisDansNomEnfant(d.parent_confirme_nom, d.full_name)
      ? '<span class="alerte-parent">⚠️ Le nom donné par le parent fait partie du nom de l’enfant : vérifiez par téléphone avant toute suite.</span>' : '';
    if (d.parent_confirme_le) return P.pastille('✓ Confirmée par le parent', 'ok') + quand(d.parent_confirme_le) + douteux;
    if (d.parent_refuse_le) return P.pastille('Refusée par le parent', 'erreur') + quand(d.parent_refuse_le) + douteux;
    return P.pastille('Parent non confirmé', 'alerte');
  }
  // boutons d'envoi du lien (rien une fois la réponse donnée : elle est définitive)
  // (24/11/2026, demande de la propriétaire) WhatsApp ouvre directement le numéro du parent, message complet écrit.
  // Règle de l'agence : numéro du « parent » = celui de l'enfant → candidature refusée, on ne cherche pas le parent :
  // aucun bouton d'envoi (l'alerte le dit).
  const numeroParentRecopie = (d) => coordonneesParentCopiees({ telephone: d.phone, parentTelephone: d.parent_telephone }) === 'telephone';
  function envoiLienParent(d) {
    if (d.parent_confirme_le || d.parent_refuse_le || numeroParentRecopie(d)) return '';
    if (!d.parent_jeton) return '<button type="button" class="btn rouge" data-action="dossier-parent-lien">Préparer le lien de confirmation du parent</button>';
    const mailCopie = coordonneesParentCopiees({ email: d.email, parentEmail: d.parent_email }) === 'email';
    const wa = lienWa(d.parent_telephone);
    let boutons = wa ? '<a class="btn rouge" id="dos-parent-wa" href="' + P.esc(wa) + '" target="_blank" rel="noopener">💬 Copier et ouvrir le WhatsApp du parent</a>' : '';
    if (d.parent_email && !mailCopie) boutons += '<button type="button" class="btn" data-action="dossier-parent-email">✉️ Par e-mail</button>';
    return boutons + '<button type="button" class="btn" data-action="dossier-parent-copier">Copier le message</button>';
  }
  function blocParent(d) {
    if (!mineurDe(d)) return '';
    const copie = coordonneesParentCopiees({ nom: d.full_name, telephone: d.phone, email: d.email, parentNom: d.parent_nom, parentTelephone: d.parent_telephone, parentEmail: d.parent_email });
    const etatParent = etatReponseParent(d), envoi = envoiLienParent(d);
    return '<section class="carte bloc-parent"><h2>Parent ou tuteur</h2>' +
      (copie ? '<p class="alerte-parent" role="alert">⚠️ Attention : ' + P.esc(COPIES[copie]) + '. ' +
        (numeroParentRecopie(d) ? 'Candidature à refuser (règle de l’agence) : on ne contacte pas le parent.' : 'Ce n’est sans doute pas le vrai parent : vérifiez avant toute suite.') + '</p>' : '') +
      '<p class="etat-parent">' + etatParent + '</p>' + blocChamps('casting', d, CHAMPS_PARENT) +
      (envoi ? '<div class="ligne">' + envoi + '</div><p class="doux petit-texte" id="dos-parent-statut" role="status">Le parent ouvre son lien personnel, écrit son nom, puis confirme ou refuse. Sa réponse s’affiche ici.</p>' : '') + '</section>';
  }
  P.actions['dossier-parent-lien'] = async (el) => {
    el.disabled = true;
    try { fiche.d.parent_jeton = await P.rpc('candidature_parent_lien', { p_id: fiche.d.id }); return P.afficher(); }
    catch (e) { P.message(P.erreurTexte(e)); el.disabled = false; }
  };
  P.actions['dossier-parent-copier'] = async () => {
    const st = document.getElementById('dos-parent-statut');
    // (le message complet, avec ses explications et le lien, pas le lien seul)
    const texte = texteLienParent(fiche.d, fiche.d.parent_jeton);   // (copie aussi pour SMS ou e-mail : sans la phrase propre à WhatsApp)
    try { await navigator.clipboard.writeText(texte); st.textContent = 'Message copié (avec le lien) : collez-le dans WhatsApp, SMS ou e-mail au parent.'; }
    catch (e) { st.textContent = texte; st.classList.add('message-a-copier'); }   // (presse-papiers refusé : le message s'affiche, avec ses retours à la ligne, pour être copié à la main)
  };
  P.actions['dossier-parent-email'] = async (el) => {
    const d = fiche.d, st = document.getElementById('dos-parent-statut');
    el.disabled = true; st.textContent = 'Envoi en cours…';
    try {
      await envoyerEmailCandidat({ to_email: d.parent_email, to_name: salutationParent(d.parent_nom), message: messagePourEmail(texteLienParent(d, d.parent_jeton)) });
      st.textContent = 'E-mail envoyé au parent.';
    } catch (err) { st.textContent = 'L’e-mail n’est pas parti' + (err && err.text ? ' (' + err.text + ')' : '') + '. Réessayez.'; }
    el.disabled = false;
  };
  async function ficheCandidature(d, douteux) {
    const conf = SOURCES.casting, h = await hautCandidature(d, true), statut = d[conf.champStatut];
    return retourListe(conf) + '<h1 class="sr-only">' + P.esc(h.nom) + '</h1>' +
      '<div class="fiche-luxe">' +
      '<div class="fiche-luxe-portrait">' + P.etude.haut(h.diapos, h.nom, h.sous) +
        '<div class="fiche-luxe-etiquettes">' + P.pastille(conf.libelles[statut] || statut || '', TONS[statut]) + '</div>' +
        P.etude.infos(h.infos, h.lien) +
        (d.message ? '<blockquote class="fiche-luxe-mot">« ' + P.esc(d.message) + ' »</blockquote>' : '') +
      '</div>' +
      '<div class="fiche-luxe-dossier">' + (douteux ? ENCART_A_VERIFIER() : '') +
        blocParent(d) + blocStatut('casting') + (await blocCode()) + blocWhatsApp('casting') + (await blocMessagesEnvoyes(d.id)) +
        '<section class="carte fiche-luxe-infos"><h2>Informations</h2>' + blocChamps('casting', d, null, mineurDe(d) ? CHAMPS_PARENT : null) + '</section>' +
        blocVideo(d) +
        (fiche.photos.length ? '<section class="carte"><h2>Toutes les photos</h2>' + blocPhotos('casting') + '</section>' : blocPhotos('casting')) +
        blocSupprimer(conf) +
      '</div></div>';
  }



  async function pageFiche(source, id) {
    const conf = SOURCES[source];
    const d = await P.bd(sb.from(conf.table).select('*').eq('id', id).maybeSingle());
    if (!d) return P.entete(conf.titre) + '<div class="carte"><h2>Dossier introuvable</h2><p class="doux">Il a peut-être été supprimé.</p><a class="btn" href="#/site/' + conf.page + '">← Retour à la liste</a></div>';
    fiche = { source, d, photos: [] };
    const douteuxFiche = aVerifier([d.id]).then((x) => x.has(d.id)).catch(() => false);   // (en même temps que les photos)
    if (conf.photos) fiche.photos = (await photosDe(conf, [d.id]).catch(() => ({})))[d.id] || [];
    // (15/11/2026) sans photo : le dossier Drive de la candidate, s'il est connu (P.drive, js/admin/coque.js)
    if (source === 'casting' && !fiche.photos.length) fiche.dossierDrive = (await P.drive.dossiers([d.id]).catch(() => ({})))[d.id] || null;
    const douteux = await douteuxFiche;
    if (source === 'casting') return ficheCandidature(d, douteux);
    const age = source === 'casting' ? ageDe(d) : null, mineur = source === 'casting' && mineurDe(d);
    const type = source === 'casting' ? typeDe(d) : null;
    return retourListe(conf) +
      '<header class="fiche-tete"><div><h1>' + (conf.photos ? visageDossier(fiche.photos[0] && fiche.photos[0].affiche, nomDe(source, d), 'rond-vis titre-visage') : '') + P.esc(nomDe(source, d)) + (mineur ? ' ' + P.pastille((d.genre === 'femme' ? 'Mineure' : 'Mineur') + ' · ' + age + ' ans', 'info') : '') + '</h1>' +
      '<p class="doux">' + P.esc(conf.reçue + P.dateEtHeure(d.created_at) + (type ? ' · Postule pour : ' + type : '')) + '</p></div>' +
      P.pastille(conf.libelles[d[conf.champStatut]] || d[conf.champStatut] || '', TONS[d[conf.champStatut]]) + '</header>' +
      (douteux ? ENCART_A_VERIFIER() : '') +
      blocPhotos(source) + blocVideo(d) +
      '<div class="fiche-grille"><div class="fiche-col">' + blocStatut(source) + blocWhatsApp(source) + (await blocCode()) + (source === 'casting' ? await blocMessagesEnvoyes(d.id) : '') + '</div>' +
      '<div class="fiche-col"><section class="carte"><h2>Informations</h2>' + blocChamps(source, d) +
      (d.message ? '<blockquote class="message-dossier">' + P.esc(d.message) + '</blockquote>' : '') + '</section>' +
      (source === 'recruteur' ? await blocMannequinsChoisis() : '') +
      // (16/11/2026, demande de la propriétaire) supprimer (vieux messages d'essai…) : administratrice principale
      // seulement, avec confirmation ; la base l'impose aussi (supabase-suppression-messages.sql)
      blocSupprimer(conf) + '</div></div>';
  }
  function apresFiche() {
    if (!fiche) return;
    if (fiche.source === 'casting') P.etude.suivrePoints();
    const sel = document.getElementById('dos-wa-modele');
    if (sel) { sel.value = modeleParDefaut(fiche.source, fiche.d); majWhatsApp(true); }
  }
  function majWhatsApp(regenerer) {
    const sel = document.getElementById('dos-wa-modele');
    if (!sel || !fiche) return;
    const modele = modeleDe(sel.value);
    if (!modele) return;
    document.getElementById('dos-wa-rdv').hidden = !modele.rdv;
    const zone = document.getElementById('dos-wa-texte');
    if (regenerer) zone.value = modele.texte(fiche.d);
    document.getElementById('dos-wa-ouvrir').href = lienWa(contacts(fiche.source, fiche.d).phone) || '#';
  }
  P.changements['dossier-wa-modele'] = () => majWhatsApp(true);
  document.addEventListener('input', (e) => {
    if (!fiche || !e.target.id) return;
    if (e.target.id === 'dos-wa-texte') majWhatsApp(false);
    if (['dos-wa-date', 'dos-wa-heure', 'dos-wa-lieu'].includes(e.target.id)) {
      memoriserInfosRdv(document.getElementById('dos-wa-heure').value, document.getElementById('dos-wa-lieu').value);
      majWhatsApp(true);
    }

  });
  async function envoyerEmail(texte, statutEl) {
    const d = fiche.d, c = contacts(fiche.source, d);
    if (!c.email) { statutEl.textContent = 'Aucune adresse e-mail sur ce dossier : envoyez plutôt par WhatsApp.'; return false; }
    statutEl.textContent = 'Envoi en cours…';
    try {
      await envoyerEmailCandidat({ to_email: c.email, to_name: destinataire(fiche.source, d), message: messagePourEmail(texte) });
      statutEl.textContent = 'E-mail envoyé à ' + c.email + '.';
      return true;
    } catch (err) {
      statutEl.textContent = 'L’e-mail n’est pas parti' + (err && err.text ? ' (' + err.text + ')' : '') + '. Réessayez.';
      return false;
    }
  }
  P.actions['dossier-wa-email'] = () => {
    const texte = document.getElementById('dos-wa-texte').value, st = document.getElementById('dos-wa-statut');
    if (/\[(date|heure|lieu) à préciser\]/.test(texte)) { st.textContent = 'Remplissez la date, l’heure et le lieu avant d’envoyer.'; return; }
    const v = (document.getElementById('dos-wa-modele') || {}).value || '';
    return envoyerEmail(texte, st).then((ok) => { if (ok && fiche && fiche.source === 'casting') noterMessageCandidat(fiche.d.id, v.indexOf('c:') === 0 ? v.slice(2) : null, 'email'); return ok; });
  };
  // Changement de statut : enregistré, puis premier message proposé et e-mail parti tout seul
  // (partagé par la fiche et le mode « étudier une à une », 11/11/2026)
  async function enregistrerStatut(source, d, nouveau) {
    const conf = SOURCES[source];
    const r = await P.bd(sb.from(conf.table).update({ [conf.champStatut]: nouveau }).eq('id', d.id).select('id'));
    if (!r || !r.length) { P.message('Rien n’a été enregistré : reconnectez-vous puis réessayez.'); return false; }
    d[conf.champStatut] = nouveau;
    return true;
  }
  async function notifier(source, d, nouveau, zone) {
    const cle = PREMIER[source] && PREMIER[source][nouveau];
    if (!cle) { zone.innerHTML = ''; return; }
    if (fiche) fiche.cleNotif = cle;
    const texte = personnaliserMessage(texteMessageCandidat(messageCandidatParCle(cle), d, typeCandidature(d)), d, {}, () => '');
    const c = contacts(source, d), wa = lienWa(c.phone);
    zone.innerHTML = '<div class="notification apparait"><p class="doux petit-texte">Message pour ce nouveau statut (modifiable avant envoi) :' + P.esc(noteParent(source, d)) + '</p>' +
      '<textarea id="dos-notif-texte" rows="8" aria-label="Message pour le nouveau statut">' + P.esc(texte) + '</textarea>' +
      '<div class="ligne">' + (wa ? '<a class="btn rouge" id="dos-notif-wa" href="' + P.esc(wa) + '" target="_blank" rel="noopener">💬 Copier et ouvrir WhatsApp</a>' : '') +
      '<button type="button" class="btn" data-action="dossier-notif-email">✉️ ' + (c.email ? 'Renvoyer l’e-mail' : 'Envoyer l’e-mail') + '</button></div>' +
      '<p class="doux petit-texte" id="dos-notif-statut" role="status"></p></div>';
    if (c.email) {
      const st = document.getElementById('dos-notif-statut');
      st.textContent = 'Envoi automatique de l’e-mail en cours…';
      if (await envoyerEmail(texte, st)) {
        st.textContent = 'E-mail envoyé automatiquement à ' + c.email + '. Vous pouvez le modifier et le renvoyer, ou prévenir aussi sur WhatsApp.';
        if (source === 'casting') noterMessageCandidat(d.id, cle, 'email');
      }
    }
  }
  P.actions['dossier-statut'] = async (el) => {
    const conf = SOURCES[fiche.source], nouveau = el.dataset.statut, d = fiche.d;
    if (d[conf.champStatut] === nouveau) return;
    if (!(await enregistrerStatut(fiche.source, d, nouveau))) return;
    document.querySelectorAll('.statuts .btn').forEach((b) => { const oui = b.dataset.statut === nouveau; b.classList.toggle('actif', oui); b.setAttribute('aria-pressed', String(oui)); });
    const tete = document.querySelector('.fiche-tete > .pastille, .fiche-luxe-etiquettes > .pastille');
    if (tete) { tete.className = 'pastille ' + (TONS[nouveau] || 'neutre'); tete.textContent = conf.libelles[nouveau]; }
    P.message('Statut : ' + conf.libelles[nouveau] + '.');
    // la zone du code d'inscription suit le statut « Retenue »
    if (fiche.source === 'casting') void rafraichirCode();
    await notifier(fiche.source, d, nouveau, document.getElementById('dos-notification'));
  };

  // ---------- Étudier une à une, en grand (11/11/2026, maquette validée par la propriétaire) ----------
  // Les dossiers en grand, l'un après l'autre : photos qui défilent, l'essentiel, les décisions en un geste ; après la
  // décision, le message prêt (e-mail parti tout seul, WhatsApp en un appui), puis le suivant. La file est fixée au départ.
  // (12/11/2026, « Les 2 » de la propriétaire) la file suit le filtre choisi dans la liste (« toutes » = comme la liste :
  // sans les dossiers mis « à part »), pour les Candidatures ET les Demandes recruteurs.
  const accord = (d, f, m) => (d.genre === 'homme' || d.civilite === 'Monsieur' ? m : f);
  // Ce qui change d'une rubrique à l'autre : textes (« les 3 retenues », « la demande vue »…) et décisions proposées
  // (l'écran lui-même : P.etude, js/admin/coque.js)
  const ETUDE = {
    casting: {
      groupes: { nouvelle: ['nouvelle candidature', 'nouvelles'], retenue: ['candidature retenue', 'retenues'], 'refusée': ['candidature refusée', 'refusées'],
        'en étude': ['candidature « À revoir »', 'candidatures « À revoir »'], 'en attente': ['candidature « En attente »', 'candidatures « En attente »'], toutes: ['candidature', 'candidatures'] },
      choix: [['refusée', 'non', '✕', 'Refuser'], ['en étude', 'revoir', '⏸', 'À revoir'], ['retenue', 'oui', '✓', 'Retenir']],
      aucuneNouvelle: ['Aucune nouvelle candidature à étudier', 'Dès qu’une candidature arrive, elle s’étudie ici, une à une, en grand'], mot: 'candidature',
      suivant: 'Candidature suivante ›', aucun: 'Aucune candidature à étudier', etudie: 'Candidature étudiée', retour: 'Retour aux candidatures'
    },
    recruteur: {
      groupes: { nouvelle: ['nouvelle demande', 'nouvelles demandes'], vue: ['demande vue', 'demandes vues'], 'traitée': ['demande traitée', 'demandes traitées'], toutes: ['demande', 'demandes'] },
      choix: [['vue', 'revoir', '⏸', 'Plus tard'], ['traitée', 'oui', '✓', 'Traitée']],
      aucuneNouvelle: ['Aucune nouvelle demande à étudier', 'Dès qu’un recruteur écrit, sa demande s’étudie ici, une à une, en grand'], mot: 'demande',
      suivant: 'Demande suivante ›', aucun: 'Aucune demande à étudier', etudie: 'Demande étudiée', retour: 'Retour aux demandes'
    }
  };
  function groupeEtude(source, filtre, n) { const G = ETUDE[source].groupes, g = G[filtre] || G.toutes; return n > 1 ? 'les ' + n + ' ' + g[1] : 'la ' + g[0]; }
  // bouton « ▶ Étudier … » de la liste (ou, s'il n'y a rien, la même place avec « Aucune … à étudier »)
  function boutonEtude(source, filtre, n) {
    const conf = SOURCES[source], E = ETUDE[source];
    // (une file de plus de P.etude.LIMITE dossiers s'étudie en plusieurs fois : le bouton annonce ce qui sera montré)
    if (n) return P.etude.lancer({ action: 'etude-demarrer', source }, 'Étudier ' + groupeEtude(source, filtre, Math.min(n, P.etude.LIMITE)), 'Une à une, en grand, décision en un geste');
    // (12/11/2026, remarque de la propriétaire : sans nouvelle, la page semblait être l'ancienne) toujours la même place
    return filtre === conf.defaut ? P.etude.aJour(E.aucuneNouvelle[0], E.aucuneNouvelle[1])
      : P.etude.aJour('Aucune ' + E.mot + ' « ' + (filtre === 'toutes' ? 'Toutes' : conf.libelles[filtre] || filtre) + ' » à étudier', 'Choisissez un autre filtre pour étudier une à une, en grand');
  }
  async function chargerEtude(source) {
    const conf = SOURCES[source], filtre = etat(source).filtre;
    let q = sb.from(conf.table).select('id').order('created_at', { ascending: false });
    if (filtre !== 'toutes') q = q.eq(conf.champStatut, filtre);
    else if (conf.aPart.length) q = q.not(conf.champStatut, 'in', '(' + conf.aPart.map((x) => '"' + x + '"').join(',') + ')');
    const l = await P.bd(q.limit(P.etude.LIMITE));
    P.etat.etude = { source, ids: l.map((x) => x.id), i: 0, filtre, sautes: 0 };
  }
  P.actions['etude-demarrer'] = async (el) => { const source = el.dataset.source || 'casting'; await chargerEtude(source); location.hash = '#/site/' + SOURCES[source].page + '/etude'; };
  P.actions['etude-suivant'] = () => { if (P.etat.etude) P.etat.etude.i += 1; return P.afficher(); };
  // le haut de l'étude (photos qui défilent + nom) et les petites étiquettes, propres à chaque rubrique
  // dansFiche (17/11) : la fiche a déjà chargé les photos (fiche.photos) et affiche l'étiquette « À vérifier » dans
  // son propre encart : rien n'est rechargé, l'étiquette n'est pas répétée sous la photo
  async function hautCandidature(d, dansFiche) {
    if (!dansFiche) fiche.photos = (await photosDe(SOURCES.casting, [d.id]).catch(() => ({})))[d.id] || [];
    P.etude.galerie = fiche.photos.map((x) => x.affiche);
    const age = ageDe(d), mineur = mineurDe(d);
    const video = estVideoDrive(d.video_url);
    const douteux = !dansFiche && (await aVerifier([d.id]).catch(() => new Set())).has(d.id);   // (17/11) aussi dans l'étude
    return {
      diapos: fiche.photos.map((x, i) => P.etude.diapo(x.affiche, d.full_name, i)),
      nom: nomDe('casting', d), sous: [age !== null ? age + ' ans' : '', typeDe(d), 'reçue le ' + P.dateEtHeure(d.created_at)],
      infos: [d.height_cm ? '📏 ' + P.etude.taille(d.height_cm) : '', d.city ? '📍 ' + villeLisible(d.city) : '',
        d.experience_mannequin === 'non' ? '👠 ' + accord(d, 'Débutante', 'Débutant') : d.experience_mannequin === 'oui' ? '⭐ Déjà mannequin' : '',
        mineur ? '👧 ' + accord(d, 'Mineure', 'Mineur') + ' : message au parent' : ''],
      // (étude : on fait défiler vite, la vidéo reste un lien ; elle est lue dans la fiche)
      lien: (video ? '<button type="button" class="lien-video" data-action="video-plein-ecran" data-video="' + P.esc(d.video_url) + '">🎬 Voir la vidéo</button>' : '') +
        (douteux ? ' ' + ETIQUETTE_A_VERIFIER() : '')
    };
  }
  // (12/11/2026) recruteur : les mannequins qu'il a choisis défilent en grand, et sa réponse WhatsApp est prête
  async function hautRecruteur(d) {
    const choisis = await P.bd(sb.from('recruiter_request_models').select('model_id, model_name_snapshot, model_height_snapshot').eq('request_id', d.id)).catch(() => []);
    const photos = await P.photosCouverture(choisis.map((m) => m.model_id).filter(Boolean)).catch(() => ({}));
    const lien = lienWa(contacts('recruteur', d).phone);
    const wa = lien && lien + '?text=' + encodeURIComponent(texteLienRassurant(MODELES_LIBRES.recruteur_merci.texte(d)));
    return {
      diapos: choisis.map((m) => '<div class="etude-photo etude-choisi">' + visageDossier(photos[m.model_id] || '', m.model_name_snapshot || 'Mannequin') +
        '<span class="etude-choisi-nom">' + P.esc(m.model_name_snapshot || 'Mannequin') + (m.model_height_snapshot ? ' · ' + P.esc(m.model_height_snapshot) + ' cm' : '') + '</span></div>'),
      nom: nomDe('recruteur', d), sous: [d.company && d.company !== nomDe('recruteur', d) ? d.company : '', 'reçue le ' + P.dateEtHeure(d.created_at)],
      infos: [d.project_type ? '🎬 ' + d.project_type : '', d.event_date ? '📅 ' + dateFr(d.event_date) : '', d.city ? '📍 ' + d.city : '',
        choisis.length ? '👠 ' + P.pluriel(choisis.length, 'mannequin choisi', 'mannequins choisis') : '👠 Aucun mannequin choisi'],
      lien: wa ? '<a id="etude-wa" href="' + P.esc(wa) + '" target="_blank" rel="noopener">💬 Répondre sur WhatsApp</a>' : ''
    };
  }
  async function pageEtude(source) {
    let e = P.etat.etude;
    // (adresse ouverte directement, ou retour arrière après un changement de filtre : la file suit le filtre de la liste)
    if (!e || e.source !== source || e.filtre !== etat(source).filtre) { await chargerEtude(source); e = P.etat.etude; }
    const conf = SOURCES[source], E = ETUDE[source], page = '#/site/' + conf.page;
    if (e.i >= e.ids.length) {
      fiche = null;
      const vus = e.ids.length - (e.sautes || 0);  // (dossiers supprimés entre-temps : pas comptés)
      return P.etude.fin(page, vus ? (vus > 1 ? 'Vous avez étudié ' + groupeEtude(source, e.filtre, vus) : E.etudie) : E.aucun, 'Bravo, la file est à jour.', E.retour);
    }
    const d = await P.bd(sb.from(conf.table).select('*').eq('id', e.ids[e.i]).maybeSingle());
    if (!d) { e.i += 1; e.sautes = (e.sautes || 0) + 1; return pageEtude(source); }
    fiche = { source, d, photos: [] };
    const h = await (source === 'casting' ? hautCandidature(d) : hautRecruteur(d));
    const statut = d[conf.champStatut], groupe = (E.groupes[e.filtre] || E.groupes.toutes)[1];
    // (12/11/2026) en étudiant les retenues, refusées… le choix déjà pris s'appelle « Garder » : rien ne change, aucun message
    return P.etude.page(P.etude.quitter(page), groupe.charAt(0).toUpperCase() + groupe.slice(1) + ' · ' + (e.i + 1 - (e.sautes || 0)) + ' / ' + (e.ids.length - (e.sautes || 0)),
      P.etude.haut(h.diapos, h.nom, h.sous) + P.etude.infos(h.infos, h.lien) +
      (d.message ? '<blockquote class="etude-mot">« ' + P.esc(d.message) + ' »</blockquote>' : '') +
      (statut !== conf.defaut ? '<p class="etude-actuel">Aujourd’hui : ' + P.pastille(conf.libelles[statut] || statut || '', TONS[statut]) + '</p>' : '') +
      P.etude.decision(E.choix.map(([st, classe, signe, texte]) => [classe, signe, statut === st ? 'Garder' : texte, { action: 'etude-decider', statut: st }, statut === st])) +
      '<a class="etude-fiche" data-visage href="' + page + '/' + P.esc(encodeURIComponent(d.id)) + '">Voir la fiche complète</a>');
  }
  P.actions['etude-decider'] = async (el) => {
    if (!fiche || !ETUDE[fiche.source]) return;
    const source = fiche.source, conf = SOURCES[source], d = fiche.d, nouveau = el.dataset.statut, zone = document.getElementById('etude-decision');
    zone.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    const avant = d[conf.champStatut], garde = avant === nouveau;
    if (!garde && !(await enregistrerStatut(source, d, nouveau))) { zone.querySelectorAll('button').forEach((b) => { b.disabled = false; }); return; }
    const prenom = source === 'casting' ? String(d.full_name || '').trim().split(/\s+/)[0] || 'Elle' : nomDe(source, d);
    const titre = garde ? ['👌', prenom + ' : rien ne change (' + (conf.libelles[nouveau] || nouveau) + ')']
      : { retenue: ['✅', prenom + ' est ' + accord(d, 'retenue', 'retenu')], 'en étude': ['⏸', prenom + ' : à revoir plus tard'], 'refusée': ['✕', 'Candidature de ' + prenom + ' non retenue'],
        vue: ['⏸', 'Demande de ' + prenom + ' : à reprendre plus tard'], 'traitée': ['✅', 'Demande de ' + prenom + ' traitée'] }[nouveau];
    zone.outerHTML = '<div class="etude-resultat apparait"><div class="etude-gros" aria-hidden="true">' + titre[0] + '</div><h2>' + P.esc(titre[1]) + '</h2>' +
      '<div id="dos-notification"></div><button type="button" class="btn rouge etude-suivant" data-action="etude-suivant">' +
      (P.etat.etude && P.etat.etude.i + 1 < P.etat.etude.ids.length ? ETUDE[source].suivant : 'Terminer ›') + '</button></div>';
    if (!garde) await notifier(source, d, nouveau, document.getElementById('dos-notification'));
  };
  P.actions['dossier-notif-email'] = async () => {
    if (await envoyerEmail(document.getElementById('dos-notif-texte').value, document.getElementById('dos-notif-statut')) && fiche && fiche.source === 'casting') noterMessageCandidat(fiche.d.id, fiche.cleNotif, 'email');
  };
  async function rafraichirCode() {
    const ancien = document.querySelector('.carte.code-zone');
    const html = await blocCode();
    if (ancien) { if (html) ancien.outerHTML = html; else ancien.remove(); return; }
    if (!html) return;
    // (17/11) fiche d'une candidature : juste après le statut ; autres fiches : en bas de la première colonne
    const statut = document.querySelector('.fiche-luxe-dossier .statuts');
    const apres = statut && statut.closest('section');
    if (apres) { apres.insertAdjacentHTML('afterend', html); return; }
    const col = document.querySelector('.fiche-col');
    if (col) col.insertAdjacentHTML('beforeend', html);
  }
  P.actions['dossier-code-creer'] = async (el) => {
    el.disabled = true;
    try { await P.rpc('code_individuel_creer', { p_candidature: fiche.d.id }); }
    catch (e) { el.disabled = false; P.message('Code non créé : ' + P.erreurTexte(e)); return; }
    await rafraichirCode();
  };
  P.actions['dossier-representation-fiche'] = async (el) => {
    el.disabled = true;
    try { await P.rpc('representation_creer_fiche', { p_candidature: fiche.d.id }); }
    catch (e) { el.disabled = false; P.message('Fiche non créée : ' + P.erreurTexte(e)); return; }
    P.message('Fiche créée.');
    await rafraichirCode();
  };
  P.actions['dossier-representation-code'] = async (el) => {
    el.disabled = true;
    try { await P.rpc('code_espace_creer', { p_mannequin: el.dataset.id }); }
    catch (e) { el.disabled = false; P.message('Code non créé : ' + P.erreurTexte(e)); return; }
    await rafraichirCode();
  };
  P.actions['dossier-code-copier'] = (el) => {
    const code = document.getElementById('dos-code').textContent, avant = el.textContent;
    navigator.clipboard.writeText(code).then(() => { el.textContent = 'Copié !'; setTimeout(() => { el.textContent = avant; }, 1500); },
      () => { el.textContent = 'Copie impossible : sélectionnez le code'; setTimeout(() => { el.textContent = avant; }, 2500); });
  };
  // Photos : agrandir, supprimer (seule la candidate envoie ses photos, chantier 11)
  P.actions['dossier-photo-voir'] = (el) => { if (typeof ouvrirGalerieLightbox === 'function') ouvrirGalerieLightbox(fiche.photos.map((p) => p.affiche), Number(el.dataset.index)); };
  async function rechargerPhotos(message) {
    const conf = SOURCES[fiche.source];
    fiche.photos = (await photosDe(conf, [fiche.d.id]))[fiche.d.id] || [];
    // (17/11) fiche d'une candidature : la grande photo en tête suit aussi (galerie de l'agrandissement comprise)
    if (document.querySelector('.fiche-luxe')) { await P.afficher(); if (message) { const m = document.getElementById('dos-photo-msg'); if (m) m.textContent = message; } return; }
    const zone = document.querySelector('.galerie-dossier');
    if (zone) zone.outerHTML = blocPhotos(fiche.source);
    if (message) document.getElementById('dos-photo-msg').textContent = message;
  }
  P.actions['dossier-photo-supprimer'] = async (el) => {
    if (!confirm('Supprimer définitivement cette photo ? Cette action est irréversible.')) return;
    const conf = SOURCES[fiche.source], photo = fiche.photos.find((p) => String(p.id) === el.dataset.photo);
    if (!photo) return;
    el.disabled = true;
    // la base d'abord, le fichier ensuite (une ligne sans fichier ne se voit pas ; l'inverse si)
    const r = await P.bd(sb.from(conf.photos.table).delete().eq('id', photo.id).select('id'));
    if (!r || !r.length) { el.disabled = false; P.message('Rien n’a été supprimé : reconnectez-vous puis réessayez.'); return; }
    if (estPhotoR2(photo)) await P.photosR2.supprimer([photo.chemin]).catch(() => { /* fichier orphelin : sans effet visible */ });
    else if (photo.chemin) await sb.storage.from(conf.photos.bucket).remove([photo.chemin]);
    await rechargerPhotos('Photo supprimée.');
  };
  P.actions['dossier-retirer-mannequin'] = async (el) => {
    if (!confirm('Retirer ce mannequin de la sélection de ce recruteur ?')) return;
    const r = await P.bd(sb.from('recruiter_request_models').delete().eq('id', el.dataset.choix).select('id'));
    if (!r || !r.length) { P.message('Rien n’a été retiré : reconnectez-vous puis réessayez.'); return; }
    el.closest('.choisi').remove();
  };
  P.actions['dossier-a-verifier-ok'] = async (el) => {
    if (!fiche) return;
    el.disabled = true;
    const r = await P.bd(sb.from('envois_a_verifier').delete().eq('ref', fiche.d.id).select('ref')).catch(() => null);
    if (!r || !r.length) { el.disabled = false; P.message('Étiquette non retirée : reconnectez-vous puis réessayez.'); return; }
    const encart = el.closest('.a-verifier');
    if (encart) encart.remove();
    P.message('Étiquette « À vérifier » retirée.');
  };
  P.actions['dossier-supprimer'] = async (el) => {
    if (!(P.moi && P.moi.role === 'principal')) return;
    const conf = SOURCES[fiche.source];
    if (!confirm('Supprimer définitivement ce dossier' + (conf.photos ? ' et toutes ses photos (son dossier Google Drive part à la corbeille de Drive, récupérable 30 jours)' : '') + ' ? Cette action est irréversible.')) return;
    el.disabled = true;
    // la base d'abord, les fichiers ensuite : si la base refuse, les photos restent intactes
    const chemins = conf.photos ? fiche.photos.map((p) => p.chemin).filter((c) => c && !c.startsWith('r2:')) : [];
    const cheminsR2 = conf.photos ? fiche.photos.filter(estPhotoR2).map((p) => p.chemin) : [];
    try {
      const r = await P.bd(sb.from(conf.table).delete().eq('id', fiche.d.id).select('id'));
      if (!r || !r.length) throw new Error('rien n’a été supprimé : reconnectez-vous puis réessayez');
    } catch (e) { el.disabled = false; P.message('Erreur : ' + P.erreurTexte(e)); return; }
    if (chemins.length) await sb.storage.from(conf.photos.bucket).remove(chemins).catch(() => { /* fichiers orphelins : sans effet visible */ });
    if (cheminsR2.length) await P.photosR2.supprimer(cheminsR2).catch(() => { /* idem */ });
    P.message('Dossier supprimé.');
    location.hash = '#/site/' + conf.page;
  };

  // ---------- Branchement dans le bloc 1 ----------
  Object.keys(SOURCES).forEach((source) => {
    const conf = SOURCES[source];
    P.espaces.site.pages[conf.page] = (args) => (args && args[0] === 'etude' ? pageEtude(source)
      : args && args[0] ? pageFiche(source, decodeURIComponent(args[0])) : liste(source));
    P.espaces.site.apres[conf.page] = () => {
      const morceaux = location.hash.split('/');
      if (morceaux[3] === 'etude') P.etude.suivrePoints(); else if (morceaux.length > 3) apresFiche(); else fiche = null;
    };
  });
})();
