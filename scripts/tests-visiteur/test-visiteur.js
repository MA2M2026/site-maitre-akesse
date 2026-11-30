const { chromium } = require('playwright'); const { spawn } = require('child_process'); const { brancher } = require('./faux-serveur');
const PORT = String(8800 + Math.floor(Math.random() * 100));
const choisir = async (p, sel, pref) => { const v = await p.$eval(sel, (s, pref) => { const o = [...s.options].find(o => o.value && (!pref || o.value.includes(pref) || o.textContent.includes(pref))) || [...s.options].find(o => o.value); return o ? o.value : ''; }, pref); await p.selectOption(sel, v); };
(async () => {
  let srv; process.on('exit', () => srv && srv.kill());
  srv = spawn('python3', ['-m', 'http.server', PORT], { cwd: require('path').resolve(__dirname, '../..'), stdio: 'ignore' }); await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch();
  for (const [page, vp] of [['academie.html', { width: 390, height: 844 }], ['en/academie.html', { width: 1280, height: 900 }], ['candidature.html', { width: 1280, height: 900 }], ['en/candidature.html', { width: 390, height: 844 }]]) {
    const ctx = await b.newContext({ viewport: vp }); const p = await ctx.newPage(); const errs = [], journal = [];
    p.on('pageerror', e => errs.push(e.message));
    await brancher(p, { tables: { casting_projets: [{ nom: 'Défilé X', actif: true, description: 'Grand défilé', date_casting: '2030-12-05', lieu: 'Hôtel Ivoire' }] }, rpc: { casting_ouvert: true } }, journal);
    // (29/11/2026) parcours des rubriques (js/candidature-etapes.js) : UNE question par écran, « Continuer » comme une
    // vraie candidate ; les écrans sont suivis par leur nom (projet, experience, vous, profil, parent, mesures, medias, resume)
    const etape = () => p.evaluate(() => window.CandidatureEtapes && window.CandidatureEtapes.nom());
    const suivant = async () => { await p.click('.lx-etape:not([hidden]) .lx-suivant'); await p.waitForTimeout(400); };
    // Google Drive simulé (photos, puis vidéo en morceaux) : rien n'est envoyé pour de vrai
    await p.route(/script\.google\.com/, (route) => {
      const c = JSON.parse(route.request().postData() || '{}');
      const rep = c.action === 'video_debut' ? { ok: true, session: 's1', dossier: 'd1' } : c.action === 'video_morceau' ? { ok: true, video: 'https://drive.google.com/video' }
        : { ok: true, liens: (c.photos || []).map((x, i) => 'https://drive.google.com/photo-' + i), dossier: 'd1' };
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rep) });
    });
    if (process.env.DEBUG_BRAVO) await p.addInitScript(() => document.addEventListener('ma2m:candidature-envoyee', (e) => { window.__ev = e.detail; }));
    await p.goto('http://127.0.0.1:' + PORT + '/' + page); await p.waitForTimeout(1500);
    if (await p.isVisible('#bandeau-cookies [data-cookies="oui"]')) await p.click('#bandeau-cookies [data-cookies="oui"]');
    // couverture « MA2M », puis la fiche (documentation à télécharger), puis le formulaire
    const couvOk = await p.isVisible('#couverture .pc-lettres') && await p.isHidden('#form-casting');
    await p.click('#couverture [data-pc-continuer]'); await p.waitForTimeout(400);
    // (30/11/2026) l'écran vidéo, juste après la couverture (talons, Academy, Intégrer l'agence)
    if (await p.isVisible('#video')) { await p.click('#video [data-pc-continuer]'); await p.waitForTimeout(400); }
    const ficheOk = await p.isVisible('#fiche') && /\.pdf$/.test(await p.getAttribute('#fiche .pc-doc', 'href'));
    await p.click('#fiche [data-pc-continuer]'); await p.waitForTimeout(500);
    if (!couvOk || !ficheOk || !(await p.isVisible('#form-casting'))) { console.log('❌ ÉCHEC couverture / fiche / formulaire sur', page, couvOk, ficheOk); process.exitCode = 1; }
    else console.log('✓ ' + page + ' : couverture « MA2M », fiche avec sa documentation PDF, puis le formulaire');
    const etapesVues = [];
    // MA2M Academy : « Me former et intégrer l'agence » (grande carte), puis « Je débute » ; casting : la carte du casting
    if (await p.locator('.lx-etape:not([hidden]) .pc-choix[data-valeur="equipe"]').count()) {
      etapesVues.push(await etape());
      await suivant(); const sansProjet = await etape() === 'projet' && /projet|plan/i.test(await p.textContent('.lx-etape:not([hidden]) .form-msg'));
      await p.click('.pc-choix[data-valeur="equipe"]'); const carteProjet = await p.inputValue('#ca-porte') === 'equipe' && await p.getAttribute('.pc-choix[data-valeur="equipe"]', 'aria-checked') === 'true';
      await suivant(); etapesVues.push(await etape());
      await p.click('.pc-choix[data-valeur="non"]'); await p.waitForTimeout(200);
      if (!carteProjet || await p.inputValue('#ca-experience') !== 'non') { console.log('❌ ÉCHEC cartes « projet » et « niveau » sur', page, sansProjet, carteProjet); process.exitCode = 1; }
      else console.log('✓ ' + page + ' : « Votre projet » et « Votre niveau » en grandes cartes avec photo');
    }
    if (await p.$('.lx-casting')) {
      etapesVues.push(await etape());
      await suivant();
      const sansCasting = await etape() === 'casting' && /casting/i.test(await p.textContent('.lx-etape:not([hidden]) .form-msg'));
      const carte = await p.textContent('.lx-casting');
      await p.click('.lx-casting'); await p.waitForTimeout(200);
      const carteOk = /Défilé X/.test(carte) && /Grand défilé/.test(carte) && /Hôtel Ivoire/.test(carte) && /5 (déc|Dec)/.test(carte) && await p.inputValue('#ca-projet') === 'Défilé X' && await p.getAttribute('.lx-casting', 'aria-checked') === 'true';
      if (!sansCasting || !carteOk) { console.log('❌ ÉCHEC cartes des castings sur', page, sansCasting, carteOk, carte); process.exitCode = 1; }
    }
    await suivant(); etapesVues.push(await etape());
    await p.fill('#ca-nom', 'Awa Koné'); await p.fill('#ca-email', 'awa@test.ci'); await p.fill('#ca-telephone-numero', '0700000001');
    await suivant(); etapesVues.push(await etape());
    await choisir(p, '#ca-ville', 'Abidjan'); await p.waitForTimeout(200);
    if (await p.isVisible('#ca-commune')) await choisir(p, '#ca-commune', 'Cocody');
    // (22/11/2026, minimisation ARTCI) plus de scolarité, de niveau d'études, de quartier ni de date de naissance :
    // « 18 ans ou plus » ou « moins de 18 ans » ; poids facultatif
    const minimise = !(await p.$('#ca-scolarite')) && !(await p.$('#ca-etudes-cat')) && !(await p.$('#ca-quartier')) && !(await p.$('#ca-naissance'))
      && !(await p.$eval('#ca-poids', (e) => e.required)) && await p.$eval('#ca-majorite', (e) => e.required && e.options.length === 3)
      && /parent/.test(await p.textContent('#ca-majorite-pourquoi')) && /sensibles|sensitive/.test(await p.textContent('#ca-message-conseil'));
    if (!minimise) { console.log('❌ ÉCHEC minimisation des données sur', page); process.exitCode = 1; } else console.log('✓ ' + page + ' : ni date de naissance, ni quartier, ni scolarité, ni niveau d’études ; poids facultatif ; raisons affichées');
    // sans choisir son âge : l'écran « Votre profil » refuse d'avancer
    await choisir(p, '#ca-genre', 'femme'); await p.waitForTimeout(200);
    const caseCivilite = await p.isVisible('#ca-civilite'); await p.selectOption('#ca-civilite', 'Madame');
    await suivant();
    const refus12ans = await etape() === 'profil' && !journal.some(j => j[0] === 'POST' && j[1] === 'casting_applications');
    await p.selectOption('#ca-majorite', 'mineur'); await p.dispatchEvent('#ca-majorite', 'change'); await p.waitForTimeout(300);
    const msgEtape = () => p.textContent('.lx-etape:not([hidden]) .form-msg');
    await suivant(); const refusMessage = await etape() === 'profil' && /Message/.test(await msgEtape());
    await p.fill('#ca-message', 'Je veux devenir mannequin.');
    await suivant(); etapesVues.push(await etape());
    // (24/11/2026) une ado recopie SES coordonnées à la place de celles du parent : refusé, champ par champ
    const blocParent = await p.isVisible('#ca-bloc-parent');
    await p.selectOption('#ca-parent-civilite', 'Madame'); await p.fill('#ca-parent-nom', 'Koné Awa');
    await p.fill('#ca-parent-telephone-numero', '0700000099'); await p.fill('#ca-parent-email', 'parent@test.ci');
    await suivant(); const refusNom = await etape() === 'parent' && /(nom de votre parent|parent’s or guardian’s name)/.test(await msgEtape());
    await p.fill('#ca-parent-nom', 'Kouassi Marie'); await p.fill('#ca-parent-telephone-numero', '07 00 00 00 01');
    await suivant(); const refusTel = await etape() === 'parent' && /WhatsApp/.test(await msgEtape());
    await p.fill('#ca-parent-telephone-numero', '0700000099'); await p.fill('#ca-parent-email', 'AWA@test.ci');
    await suivant(); const refusMail = await etape() === 'parent' && /(e-mail|email)/i.test(await msgEtape());
    await p.fill('#ca-parent-email', 'parent@test.ci');
    const etoilesParent = await p.evaluate(() => ['ca-parent-civilite', 'ca-parent-nom', 'ca-parent-indicatif', 'ca-parent-email'].every((id) => /\*\s*$/.test(document.querySelector('label[for="' + id + '"]').textContent)));
    if (!refusMessage || !refusNom || !refusTel || !refusMail || !etoilesParent) { console.log('❌ ÉCHEC parent / message obligatoires sur', page, refusMessage, refusNom, refusTel, refusMail, etoilesParent); process.exitCode = 1; }
    else console.log('✓ ' + page + ' : message obligatoire ; nom, WhatsApp et e-mail de la candidate refusés comme parent ; champs du parent avec *');
    await suivant(); etapesVues.push(await etape());
    await choisir(p, '#ca-taille', '160'); await choisir(p, '#ca-vetements', '');
    for (const sel of ['#ca-pointure', '#ca-poitrine', '#ca-tourtaille', '#ca-hanches']) if (await p.isVisible(sel)) await choisir(p, sel, '');
    await suivant(); etapesVues.push(await etape());
    // photos manquantes : l'écran le dit ; puis une case par photo (exemple et nom), et la case vidéo
    await suivant();
    const sansPhotos = await etape() === 'medias' && /photo/i.test(await p.textContent('.lx-etape:not([hidden]) .form-msg'));
    const nbCases = await p.locator('.pc-cases .pc-case').count();
    const nomsCases = await p.locator('.pc-cases .pc-case-nom').allTextContents();
    for (let k = 1; k <= nbCases; k++) {
      const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('.pc-cases .pc-case:nth-child(' + k + ') .pc-case-choisir')]);
      await fc.setFiles(__dirname + '/medias/photo' + (k % 4) + '.jpg');
      await p.waitForFunction((k) => document.querySelector('.pc-cases .pc-case:nth-child(' + k + ')').classList.contains('pc-case--pleine'), k, { timeout: 15000 }).catch(() => {});
    }
    { const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('.pc-case--video .pc-case-choisir')]); await fc.setFiles(__dirname + '/medias/video.mp4'); }
    await p.waitForTimeout(4000);
    const casesOk = nbCases === (page.includes('candidature') ? 4 : 3) && /(Portrait)/.test(nomsCases[0]) && await p.locator('.pc-cases .pc-case--pleine').count() === nbCases && await p.locator('.pc-case--video.pc-case--pleine').count() === 1;
    if (!casesOk) { console.log('❌ ÉCHEC cases photos et vidéo sur', page, nbCases, nomsCases); process.exitCode = 1; }
    else console.log('✓ ' + page + ' : ' + nbCases + ' cases photos (' + nomsCases.join(', ') + ') et la case vidéo, remplies');
    // (24/11/2026) consignes de la vidéo + engagement obligatoire
    await suivant(); const refusConsignes = await etape() === 'medias' && /(consignes|instructions)/i.test(await p.textContent('.lx-etape:not([hidden]) .form-msg'));
    const consignes = await p.textContent('.ca-video-aide');
    if (!refusConsignes || !/TikTok/.test(consignes) || !/(quelques pas|few steps)/.test(consignes)) { console.log('❌ ÉCHEC consignes vidéo sur', page, refusConsignes, consignes.slice(0, 120)); process.exitCode = 1; }
    else console.log('✓ ' + page + ' : consignes de la vidéo (pas de TikTok, quelques pas) et case « Ma vidéo respecte ces consignes » obligatoire');
    await p.check('#ca-video-consignes');
    await suivant(); etapesVues.push(await etape());
    await p.check('#ca-consentement').catch(async () => { await p.evaluate(() => { const c = document.getElementById('ca-consentement'); c.disabled = false; c.checked = true; }); });
    // le résumé « Vérifions votre dossier » : chaque ligne, avec « Changer »
    const resume = await p.textContent('.lx-recap');
    const resumeOk = /(Madame|Mrs) Awa Koné/.test(resume) && /Abidjan/.test(resume) && /1,60 m|1\.60 m/.test(resume) && new RegExp(nbCases + ' photos').test(resume) && await p.locator('.lx-recap .lx-changer').count() >= 5 && await p.locator('.lx-recap video').count() === 1
      && (page.includes('candidature') ? /Défilé X/.test(resume) : true) && await p.locator('.lx-recap .lx-vignettes i').count() === nbCases;
    await p.click('.lx-recap .lx-recap-ligne:nth-child(2) .lx-changer'); await p.waitForTimeout(300);
    const changerOk = await etape() === 'vous';
    for (let k = 0; k < 5 && await etape() !== 'resume'; k++) await suivant();
    if (process.env.CAPTURES) { await p.screenshot({ path: process.env.CAPTURES + '/resume-' + page.replace('/', '-') + '.png', fullPage: false }); await p.evaluate(() => { const e = document.querySelector('.pc-ecran:not([hidden])'); if (e) e.scrollTop = 99999; }); await p.screenshot({ path: process.env.CAPTURES + '/resume-bas-' + page.replace('/', '-') + '.png' }); }
    const deborde = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1 ? document.documentElement.scrollWidth + ' > ' + innerWidth : false);
    const attendu = page.includes('candidature') ? 'casting,vous,profil,parent,mesures,medias,resume' : 'projet,experience,vous,profil,parent,mesures,medias,resume';
    if (etapesVues.join(',') !== attendu || !sansPhotos || !resumeOk || !changerOk || deborde || await etape() !== 'resume') { console.log('❌ ÉCHEC étapes sur', page, etapesVues, sansPhotos, resumeOk, changerOk, deborde, resume); process.exitCode = 1; }
    await p.click('#btn-envoyer');
    await p.waitForTimeout(12000);
    // une jauge par photo (4) et une pour la vidéo, toutes vertes à l'arrivée (10/11/2026)
    const jaugesVertes = await p.locator('#ca-jauges-photos .jauge.terminee').count(), videoVerte = await p.locator('#ca-jauge-video.terminee').count();
    if (process.env.DEBUG_BRAVO) console.log('BRAVO', await p.evaluate(() => JSON.stringify(window.__ev) + ' merci:' + !!document.querySelector('.ct-merci') + ' rub:' + !!window.Rubriques + ' msg:' + document.getElementById('ca-msg').textContent.slice(0, 80)));
    // (30/11/2026) tout est arrivé : bouton VERT « Terminer » ; le toucher ouvre « Félicitations ! »
    await p.waitForSelector('.pc-vert', { timeout: 40000 }).catch(() => {});
    const vert = await p.evaluate(() => { const b = document.querySelector('.pc-vert'); return !!b && getComputedStyle(b).backgroundColor === 'rgb(31, 138, 76)'; });
    if (!vert) { console.log('❌ ÉCHEC bouton vert à la fin de l’envoi sur', page); process.exitCode = 1; } else console.log('✓ ' + page + ' : fin de l’envoi, bouton VERT « Terminer »');
    if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + '/vert-' + page.replace('/', '-') + '.png' });
    if (await p.locator('.pc-vert').count()) await p.click('.pc-vert');
    await p.waitForTimeout(500);
    if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + '/bravo-' + page.replace('/', '-') + '.png' });
    const bravo = /(Félicitations|Congratulations)/.test(await p.textContent('.ct-merci h2').catch(() => '')) && await p.locator('.ct-merci.pc-bravo .pc-rond').count() === 1 && await p.locator('.ct-merci a.pc-continuer').count() === 1 && await p.isHidden('#form-casting');  // (les paillettes, elles, s'arrêtent après 7 s : essayées par test-rubriques.js)
    const aideVideo = await p.textContent('.ca-video-aide');
    const inserts = journal.filter(j => j[0] === 'POST' && j[1] === 'casting_applications').map(j => JSON.parse(j[3]));
    const c = inserts[0] || {};
    console.log(`\n===== ${page} (${vp.width}px) =====`);
    console.log('Écrans :', etapesVues.join(' → '), '| photos manquantes signalées :', sansPhotos);
    console.log('Sans choisir son âge : étape bloquée :', refus12ans);
    console.log('Bloc parent visible pour « moins de 18 ans » :', blocParent, '| case Civilité visible pour une femme :', caseCivilite);
    console.log('Candidature enregistrée :', inserts.length ? 'OUI' : 'NON', '| parent_nom :', c.parent_nom, '| parent_telephone :', c.parent_telephone, '| parent_email :', c.parent_email, '| email :', c.email, '| civilité :', c.civilite);
    console.log('Parcours :', c.type_candidature, '| projet :', c.projet_nom, '| expérience :', c.experience_mannequin, '| e-mail agence :', journal.filter(j => j[0] === 'EMAIL').map(j => String(JSON.parse(j[1]).template_params.message).split('\n').slice(0, 2).join(' / ')));
    console.log('Message affiché :', (await p.textContent('#ca-msg').catch(() => '')).trim().slice(0, 160));
    console.log('Erreurs :', errs);
    console.log('Jauges vertes : photos', jaugesVertes, '/', nbCases, ', vidéo', videoVerte, '| « 1 minute maximum » annoncé :', /1 minute/.test(aideVideo));
    // Échec bloquant (relecture du 11/10/2026) : la candidature doit être enregistrée avec le bon parcours.
    if (!bravo) { console.log('❌ ÉCHEC « Félicitations ! » après l’envoi sur', page); process.exitCode = 1; } else console.log('✓ ' + page + ' : « Félicitations ! » et « Retour à l’accueil » après l’envoi');
    if (jaugesVertes !== nbCases || videoVerte !== 1 || !/1 minute/.test(aideVideo)) { console.log('❌ ÉCHEC jauges ou durée sur', page); process.exitCode = 1; }
    if (!inserts.length || 'situation_scolaire' in c || 'niveau_etudes' in c || 'quartier' in c || 'date_naissance' in c || c.weight_kg !== null || c.mineur !== true) { console.log('❌ ÉCHEC données envoyées sur', page, JSON.stringify(c).slice(0, 300)); process.exitCode = 1; }
    else console.log('✓ ' + page + ' : candidature envoyée avec « mineur », sans date de naissance, quartier, scolarité, niveau d’études ni poids');
    if (!refus12ans || !inserts.length || c.type_candidature !== (page.includes('candidature') ? 'projet' : 'agence') || errs.length) { console.log('❌ ÉCHEC sur', page); process.exitCode = 1; }
    await ctx.close();
  }
  await b.close(); srv.kill();
})();
