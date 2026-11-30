// « Intégrer l'agence » en deux départements (25/11/2026, demande de la propriétaire), comme une visiteuse, téléphone
// et ordinateur, FR et EN. Rien n'est envoyé.
// - integrer-agence.html : page d'aiguillage, deux cartes (MA2M Academy, Agence de représentation), aucun prix ;
// - representation.html (29/11/2026, parcours des rubriques) : fiche, puis le formulaire déjà réglé (Talent Network,
//   déjà mannequin, lien vers son travail) ; l'équipe de l'agence passe par l'Académie (expliqué dans la fiche) ;
// - academie.html : le formulaire, avec « Votre projet » (me former / me former et intégrer l'agence).
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const { brancher } = require('./faux-serveur');
const chemin = require('path');
let ko = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '❌ ÉCHEC ') + m); if (!c) ko++; };
const PORT = String(9930 + Math.floor(Math.random() * 30));
(async () => {
  let srv; process.on('exit', () => srv && srv.kill());
  srv = spawn('python3', ['-m', 'http.server', PORT], { cwd: chemin.resolve(__dirname, '../..'), stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 900));
  const b = await chromium.launch();
  const ouvrir = async (page, ecran) => {
    const p = await (await b.newContext({ viewport: ecran })).newPage(); const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript(() => { try { localStorage.setItem('ma2m_cookies', 'non'); sessionStorage.setItem('ma2m_entree_vue', '1'); } catch (e) { /* */ } });
    await brancher(p, { tables: {}, rpc: {} }, []);
    await p.goto('http://127.0.0.1:' + PORT + '/' + page); await p.waitForTimeout(1500);
    return { p, errs };
  };
  const deborde = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  for (const [pre, ecran] of [['', { width: 390, height: 844 }], ['en/', { width: 1366, height: 900 }]]) {
    const en = !!pre, n = (page) => pre + page + ' ' + ecran.width + 'px : ';
    // (29/11/2026) chaque page suit le parcours des rubriques : couverture « MA2M », fiche (+ documentation PDF), formulaire
    const continuer = async () => { await p.click('.lx-etape:not([hidden]) .lx-suivant'); await p.waitForTimeout(400); };
    const vous = async () => { await p.fill('#ca-nom', 'Awa Koné'); await p.fill('#ca-email', 'awa@test.ci'); await p.fill('#ca-telephone-numero', '0700000001'); await continuer(); };
    const nomEcran = () => p.evaluate(() => window.CandidatureEtapes.nom());
    // ---- page d'aiguillage : couverture, puis « Que souhaitez-vous ? » et ses deux grandes cartes
    let { p, errs } = await ouvrir(pre + 'integrer-agence.html', ecran);
    const texte = await p.evaluate(() => document.querySelector('main').textContent);
    ok(!/FCFA/.test(texte) && !(await p.locator('#form-casting').count()), n('integrer-agence.html') + 'aucun prix, pas de formulaire');
    await p.click('#couverture [data-pc-continuer]'); await p.waitForTimeout(400);
    // (30/11/2026) l'écran vidéo, juste après la couverture (talons, Academy, Intégrer l'agence)
    if (await p.isVisible('#video')) { ok(await p.locator('#video video').count() >= 1, 'écran vidéo après la couverture'); await p.click('#video [data-pc-continuer]'); await p.waitForTimeout(400); }
    ok(await p.locator('#fiche a.pc-choix[href="academie.html"]').isVisible() && await p.locator('#fiche a.pc-choix[href="representation.html"]').isVisible(), n('integrer-agence.html') + 'deux grandes cartes : MA2M Academy et Agence de représentation');
    ok(/(entrée à l.agence est gratuite|Joining the agency is free)/.test(texte), n('integrer-agence.html') + 'la gratuité de l’entrée est annoncée');
    ok(/MA2M-Integrer-Agence-Documentation\.pdf$/.test(await p.getAttribute('#fiche .pc-doc', 'href')), n('integrer-agence.html') + 'documentation PDF à télécharger (critères, chemins, questions)');
    ok(await deborde(p) <= 1 && !errs.length, n('integrer-agence.html') + 'aucun débordement, aucune erreur ' + errs.join(' | '));
    await p.context().close();
    // ---- Agence de représentation : fiche (Talent Network, passage par l'Académie pour l'équipe), puis le formulaire
    ({ p, errs } = await ouvrir(pre + 'representation.html', ecran));
    ok(!/FCFA/.test(await p.evaluate(() => document.querySelector('main').textContent)), n('representation.html') + 'aucun prix');
    await p.click('#couverture [data-pc-continuer]'); await p.waitForTimeout(400);
    // (30/11/2026) l'écran vidéo, juste après la couverture (talons, Academy, Intégrer l'agence)
    if (await p.isVisible('#video')) { ok(await p.locator('#video video').count() >= 1, 'écran vidéo après la couverture'); await p.click('#video [data-pc-continuer]'); await p.waitForTimeout(400); }
    const fiche = await p.textContent('#fiche');
    ok(/Talent Network/.test(fiche) && /MA2M Academy/.test(fiche) && !(await p.locator('#fiche a[href*="academie"]').count()), n('representation.html') + 'fiche : simple représentation, et l’équipe de l’agence passe par l’Académie (sans bouton vers une autre rubrique)');
    await p.click('#fiche [data-pc-continuer]'); await p.waitForTimeout(500);
    ok(await p.isVisible('#form-casting') && await nomEcran() === 'vous' && await p.inputValue('#ca-porte') === 'reseau' && await p.inputValue('#ca-experience') === 'oui',
      n('representation.html') + 'formulaire réglé d’avance : Talent Network, déjà mannequin ; il commence à « Faisons connaissance »');
    await vous();
    ok(await nomEcran() === 'profil' && await p.isVisible('#ca-lien-bloc'), n('representation.html') + 'lien vers son travail proposé (écran « Votre profil »)');
    await p.fill('#ca-lien-travail', 'https://www.instagram.com/awa'); await p.fill('#ca-message', 'Bonjour');
    ok(await p.evaluate(() => messageAvecLien()) === 'Parcours choisi : Talent Network\n\n' + (en ? 'Link to my work: ' : 'Lien vers mon travail : ') + 'https://www.instagram.com/awa\n\nBonjour',
      n('representation.html') + 'la porte puis le lien passent en tête du message lu par l’agence');
    ok(await deborde(p) <= 1 && !errs.length, n('representation.html') + 'aucun débordement, aucune erreur ' + errs.join(' | '));
    await p.context().close();
    // ---- MA2M Academy : lien direct #porte-equipe (ancien bouton « Rejoindre l'Académie ») → le formulaire, réglé
    ({ p, errs } = await ouvrir(pre + 'academie.html#porte-equipe', ecran));
    await p.waitForTimeout(800);
    ok(await p.isVisible('#form-casting') && await p.inputValue('#ca-porte') === 'equipe' && await nomEcran() === 'projet' && await p.getAttribute('.pc-choix[data-valeur="equipe"]', 'aria-checked') === 'true',
      n('academie.html#porte-equipe') + 'formulaire réglé sur « Me former et intégrer l’agence »');
    await p.goBack(); await p.waitForTimeout(400);
    ok(await p.isVisible('#couverture') && await p.isHidden('#form-casting'), n('academie.html#porte-equipe') + 'le bouton Retour du téléphone revient à l’écran d’avant (pas hors de la page)');
    await p.goForward(); await p.waitForTimeout(500);
    await continuer();
    ok(await nomEcran() === 'experience', n('academie.html') + 'équipe de l’agence : l’écran « Votre niveau » est demandé');
    await p.click('.pc-choix[data-valeur="oui"]');
    ok(await p.evaluate(() => !document.getElementById('ca-lien-bloc').classList.contains('u-hidden')), n('academie.html') + 'déjà mannequin : lien vers son travail proposé');
    await p.click('.pc-progres .pc-retour'); await p.waitForTimeout(300);
    await p.click('.pc-choix[data-valeur="academie"]'); await p.waitForTimeout(200);
    ok(await p.inputValue('#ca-experience') === 'non' && await p.evaluate(() => document.getElementById('ca-lien-bloc').classList.contains('u-hidden')),
      n('academie.html') + '« Me former » : débutant·e, sans lien');
    await continuer();
    ok(await nomEcran() === 'vous', n('academie.html') + '« Me former » : l’écran « Votre niveau » est sauté');
    await vous(); await p.fill('#ca-message', 'Bonjour');
    ok(await p.evaluate(() => messageAvecLien()) === 'Parcours choisi : MA2M Academy\n\nBonjour', n('academie.html') + 'la porte passe en tête du message');
    ok(await deborde(p) <= 1 && !errs.length, n('academie.html') + 'aucun débordement, aucune erreur ' + errs.join(' | '));
    await p.context().close();
  }
  await b.close();
  console.log(ko ? '❌ ' + ko + ' échec(s)' : '✅ Intégrer l’agence (deux départements) : tout passe');
  process.exit(ko ? 1 : 0);
})();
