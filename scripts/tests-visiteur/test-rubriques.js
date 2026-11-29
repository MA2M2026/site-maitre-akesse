// Parcours des rubriques (29/11/2026, maquette validée par la propriétaire), comme une visiteuse, téléphone et ordinateur,
// FR et EN : couverture « MA2M » (photo nette, mannequin détourée devant les lettres), fiche, formulaire une question
// par écran avec la barre « 1/… », « Continuer » sur toute la largeur, « Félicitations ! » avec des paillettes.
// Cours de talons : objectif « élégance » → 1 photo suffit, vidéo facultative. Rien n'est envoyé.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const { brancher } = require('./faux-serveur');
const chemin = require('path');
let ko = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '❌ ÉCHEC ') + m); if (!c) ko++; };
const PORT = String(9960 + Math.floor(Math.random() * 30)), MEDIAS = chemin.join(__dirname, 'medias');
(async () => {
  let srv; process.on('exit', () => srv && srv.kill());
  srv = spawn('python3', ['-m', 'http.server', PORT], { cwd: chemin.resolve(__dirname, '../..'), stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 900));
  const b = await chromium.launch();
  for (const [page, ecran] of [['cours-talons.html', { width: 390, height: 844 }], ['en/cours-talons.html', { width: 1366, height: 900 }]]) {
    const en = page.startsWith('en/'), n = page + ' ' + ecran.width + 'px : ';
    const p = await (await b.newContext({ viewport: ecran })).newPage(); const errs = [];
    const journal = [], drive = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript(() => { try { localStorage.setItem('ma2m_cookies', 'non'); sessionStorage.setItem('ma2m_entree_vue', '1'); } catch (e) { /* */ } });
    await brancher(p, { tables: {}, rpc: { moyens_paiement_publics: [{ code: 'wave', nom: 'Wave' }], cours_talons_creneaux_libres: [] } }, journal);
    await p.route(/script\.google\.com/, (route) => { const c = JSON.parse(route.request().postData() || '{}'); drive.push(c.action || 'photos');
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, liens: (c.photos || []).map((x, i) => 'https://drive.google.com/photo-' + i), dossier: 'd1' }) }); });
    await p.goto('http://127.0.0.1:' + PORT + '/' + page); await p.waitForTimeout(1500);
    const couv = await p.evaluate(() => { const c = document.getElementById('couverture'), r = c.getBoundingClientRect(), l = c.querySelector('.pc-lettres').getBoundingClientRect();
      return { haut: Math.round(r.bottom), ecran: innerHeight, photo: getComputedStyle(c.querySelector('.pc-calque')).backgroundImage, detoure: getComputedStyle(c.querySelector('.pc-detoure')).backgroundImage,
        lettresDansEcran: l.left >= -1 && l.right <= innerWidth + 1, dessus: +getComputedStyle(c.querySelector('.pc-detoure')).zIndex > +getComputedStyle(c.querySelector('.pc-lettres')).zIndex }; });
    ok(/talons-photo\.webp/.test(couv.photo) && /talons-detoure\.webp/.test(couv.detoure) && couv.dessus && couv.lettresDansEcran && Math.abs(couv.haut - couv.ecran) <= 2,
      n + 'couverture plein écran : photo, mannequin détourée DEVANT « MA2M », lettres entières');
    await p.click('#couverture [data-pc-continuer]'); await p.waitForTimeout(400);
    const largeur = await p.evaluate(() => { const a = document.querySelector('#fiche .pc-continuer').getBoundingClientRect(), d = document.querySelector('#fiche .pc-dedans').getBoundingClientRect(); return a.width >= d.width - 50; });
    ok(await p.isVisible('#fiche') && largeur, n + 'fiche : « Continuer » sur toute la largeur');
    await p.click('#fiche [data-pc-continuer]'); await p.waitForTimeout(400);
    ok(/^1\/\d+$/.test(await p.textContent('#pc-compte')) && await p.locator('label.ct-choix img').count() >= 3, n + 'formulaire : barre « 1/… », grandes cartes avec photo');
    // élégance : 1 photo, sans vidéo
    const suiv = async () => { await p.click('#ct-suivant'); await p.waitForTimeout(250); };
    const nom = () => p.evaluate(() => { const e = [...document.querySelectorAll('.ct-etape')].find((x) => !x.classList.contains('u-hidden')); return e && e.dataset.nom; });
    await p.click('label.ct-choix:has(input[value="groupe"])'); await suiv();
    await p.click('label.ct-parcours-choix:has(input[value="debut"])'); await suiv(); await suiv();
    await p.click('label.ct-pastille:has(input[name="civilite"][value="madame"])'); await p.fill('#ct-nom', 'Awa Koné'); await p.fill('#ct-telephone', '0700000001'); await p.selectOption('#ct-majorite', 'majeure'); await suiv();
    await p.selectOption('#ct-objectif', 'elegance'); await suiv();
    ok(await nom() === 'photos' && /(Une photo de vous|A photo of you)/.test(await p.textContent('.ct-etape[data-nom="photos"] h3')) && /(facultative|optional)/.test(await p.textContent('label[for="ct-video"]')), n + 'élégance : « Une photo de vous », vidéo facultative');
    await suiv();
    ok(await nom() === 'photos' && /(photo en pied|full-length photo)/.test(await p.textContent('#ct-msg')), n + 'sans photo : refusé');
    ok(await p.locator('.pc-cases .pc-case').count() === 1 && /(En pied|Full length)/.test(await p.textContent('.pc-cases .pc-case-nom')), n + 'élégance : une seule case « En pied », avec sa photo d’exemple');
    { const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('.pc-cases .pc-case-choisir')]); await fc.setFiles(chemin.join(MEDIAS, 'photo0.jpg')); }
    await p.waitForFunction(() => document.querySelectorAll('.pc-cases .pc-case--pleine').length === 1, null, { timeout: 15000 }).catch(() => {});
    await suiv();
    ok(await nom() === 'paiement', n + 'élégance : 1 photo sans vidéo suffit');
    ok(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1 && !errs.length, n + 'aucun débordement, aucune erreur ' + errs.join(' | '));
    // envoi complet sans vidéo (base et Drive simulés) : « Félicitations ! » avec des paillettes, barre et retour cachés
    await p.click('label.ct-choix:has(input[value="plus_tard"])'); await suiv();
    await p.check('#ct-consentement'); await p.click('#ct-envoyer');
    await p.waitForSelector('#ct-merci h2', { timeout: 30000 }).catch(() => {});
    await p.waitForTimeout(400);
    const ligne = JSON.parse((journal.find((j) => j[0] === 'POST' && j[1] === 'cours_talons') || [])[3] || '{}');
    if (process.env.DEBUG_RUB) console.log(JSON.stringify({ p: ligne.photos, v: ligne.video, o: ligne.objectif }), drive);
    ok(ligne.objectif === 'elegance' && Array.isArray(ligne.photos) && ligne.photos.length === 1 && !ligne.video && !drive.some((x) => /video/.test(x)), n + 'envoi : 1 photo, aucune vidéo envoyée');
    ok(await p.isHidden('.pc-progres') && await p.isHidden('#ct-retour') && await p.isVisible('#ct-merci'), n + 'après l’envoi : plus de barre ni de flèche de retour');
    ok(/(Félicitations|Congratulations)/.test(await p.textContent('#ct-merci h2')) && await p.locator('.pc-paillettes i').count() > 100 && await p.locator('#ct-merci a.pc-continuer').count() === 1,
      n + '« Félicitations ! », pluie de paillettes, « Retour à l’accueil »');
    await p.context().close();
  }
  await b.close();
  console.log(ko ? '❌ ' + ko + ' échec(s)' : '✅ Parcours des rubriques : tout passe');
  process.exit(ko ? 1 : 0);
})();
