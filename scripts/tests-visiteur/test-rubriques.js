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
      const lt = getComputedStyle(c.querySelector('.pc-lettres'));
      return { haut: Math.round(r.bottom), ecran: innerHeight, photo: getComputedStyle(c.querySelector('.pc-calque')).backgroundImage, masque: lt.webkitMaskImage || lt.maskImage, blanc: lt.color === 'rgb(255, 255, 255)',
        lettresDansEcran: l.left >= -1 && l.right <= innerWidth + 1, decoupe: !!c.querySelector('.pc-detoure') }; });
    // (29/11/2026, modèle validé) photo entière, jamais détourée ; « MA2M » blanc passe DERRIÈRE la mannequin (masque)
    ok(/talons-photo\.webp/.test(couv.photo) && /talons-masque\.webp/.test(couv.masque) && couv.blanc && !couv.decoupe && couv.lettresDansEcran && Math.abs(couv.haut - couv.ecran) <= 2,
      n + 'couverture plein écran : photo entière, « MA2M » blanc derrière la mannequin, lettres entières');
    await p.click('#couverture [data-pc-continuer]'); await p.waitForTimeout(400);
    // (30/11/2026) l'écran vidéo, juste après la couverture (talons, Academy, Intégrer l'agence)
    if (await p.isVisible('#video')) { ok(await p.locator('#video video').count() >= 1, 'écran vidéo après la couverture'); { const v = await p.evaluate(() => { const e = [...document.querySelectorAll('#video video')].find((x) => x.getClientRects().length), r = e.getBoundingClientRect(); return { l: r.width / innerWidth, h: r.height / innerHeight }; }); ok(v.l >= 0.99 && v.h >= 0.7, 'vidéo en plein écran, d’un bord à l’autre (' + JSON.stringify(v) + ')'); } await p.click('#video [data-pc-continuer]'); await p.waitForTimeout(400); }
    const largeur = await p.evaluate(() => { const a = document.querySelector('#fiche .pc-continuer').getBoundingClientRect(), dd = document.querySelector('#fiche .pc-dedans'), c = getComputedStyle(dd);
      return a.width >= dd.getBoundingClientRect().width - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight) - 10; });   // (la largeur du texte de la fiche)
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
    // (relecture du 29/11/2026) la photo suit SA case quand le nombre de cases change : « En pied » reste « En pied »
    await p.click('#ct-retour'); await p.waitForTimeout(250); await p.selectOption('#ct-objectif', 'miss'); await p.waitForTimeout(250);
    const pleineMiss = await p.evaluate(() => [...document.querySelectorAll('.pc-cases .pc-case')].map((c) => c.classList.contains('pc-case--pleine')).join());
    await p.selectOption('#ct-objectif', 'elegance'); await p.waitForTimeout(250); await suiv();
    ok(pleineMiss === 'false,true,false,false,false' && await p.locator('.pc-cases .pc-case--pleine').count() === 1, n + 'objectif changé : la photo « En pied » reste dans la case « En pied » (' + pleineMiss + ')');
    // la case vidéo : choisie puis retirée avec ✕ (vidéo facultative)
    { const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('.pc-case--video .pc-case-choisir')]); await fc.setFiles(chemin.join(MEDIAS, 'video.mp4')); }
    await p.waitForFunction(() => /✓/.test(document.getElementById('ct-video-info').textContent), null, { timeout: 30000 }).catch(() => {});
    const videoPleine = await p.locator('.pc-case--video.pc-case--pleine').count();
    await p.click('.pc-case--video .pc-case-retirer'); await p.waitForTimeout(300);
    ok(videoPleine === 1 && await p.locator('.pc-case--video.pc-case--pleine').count() === 0 && await p.isHidden('.pc-case--video .pc-case-retirer'), n + 'case vidéo : ✓ quand elle est prête, ✕ la retire');
    await suiv();
    ok(await nom() === 'paiement', n + 'élégance : 1 photo sans vidéo suffit');
    ok(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1 && !errs.length, n + 'aucun débordement, aucune erreur ' + errs.join(' | '));
    // envoi complet sans vidéo (base et Drive simulés) : « Félicitations ! » avec des paillettes, barre et retour cachés
    await p.click('label.ct-choix:has(input[value="plus_tard"])'); await suiv();
    await p.check('#ct-consentement'); await p.click('#ct-envoyer');
    await p.waitForSelector('.pc-vert', { timeout: 40000 }).catch(() => {});
    const vert = await p.evaluate(() => { const b = document.querySelector('.pc-vert'); return !!b && getComputedStyle(b).backgroundColor === 'rgb(31, 138, 76)'; });
    if (await p.locator('.pc-vert').count()) await p.click('.pc-vert');
    ok(vert && await p.isVisible('.pc-reste') === false, n + 'tout est arrivé : bouton VERT « Terminer » (et plus de « Restez sur cet écran »)');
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
  // (29/11/2026, « applique à tout ») MA2M Academy, Agence de représentation, Postuler à un casting, Intégrer l'agence :
  // même parcours (couverture « MA2M » sans voile, fiche + documentation PDF, formulaire plein écran)
  for (const [page, ecran] of [['academie.html', { width: 390, height: 844 }], ['representation.html', { width: 390, height: 844 }], ['candidature.html', { width: 390, height: 844 }], ['integrer-agence.html', { width: 390, height: 844 }],
    ['en/academie.html', { width: 1366, height: 900 }], ['en/representation.html', { width: 1366, height: 900 }], ['en/candidature.html', { width: 1366, height: 900 }], ['en/integrer-agence.html', { width: 1366, height: 900 }], ['academie.html', { width: 820, height: 1180 }],
    // (30/11/2026, propriétaire : « sur tablette, tout l'écran ») tablettes tactiles, debout et couchées
    ['academie.html', { width: 768, height: 1024, tactile: true }], ['academie.html', { width: 1180, height: 820, tactile: true }], ['en/representation.html', { width: 1366, height: 1024, tactile: true }]]) {
    const n = page + ' ' + ecran.width + 'px : ', nom = page.replace(/^en\//, '').replace('.html', '');
    const photo = { academie: 'academie', representation: 'representation', candidature: 'casting', 'integrer-agence': 'integrer' }[nom];
    const ctx = await b.newContext({ viewport: { width: ecran.width, height: ecran.height }, hasTouch: !!ecran.tactile, isMobile: !!ecran.tactile }); const p = await ctx.newPage(); const errs = [], absents = [];
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('response', (r) => { if (/\/assets\//.test(r.url()) && r.status() >= 400) absents.push(r.url()); });
    await p.addInitScript(() => { try { sessionStorage.setItem('ma2m_entree_vue', '1'); } catch (e) { /* */ } });   // (bandeau des cookies affiché : 1re visite)
    await brancher(p, { tables: { casting_projets: [{ nom: 'Défilé X', actif: true }] }, rpc: { casting_ouvert: true } }, []);
    await p.goto('http://127.0.0.1:' + PORT + '/' + page); await p.waitForTimeout(1500);
    const couv = await p.evaluate(() => { const c = document.getElementById('couverture'), r = c.getBoundingClientRect(), bt = c.querySelector('[data-pc-continuer]').getBoundingClientRect();
      const lt = getComputedStyle(c.querySelector('.pc-lettres'));
      return { bas: Math.round(r.bottom), ecran: innerHeight, photo: getComputedStyle(c.querySelector('.pc-calque')).backgroundImage, masque: lt.webkitMaskImage || lt.maskImage, blanc: lt.color === 'rgb(255, 255, 255)', decoupe: !!c.querySelector('.pc-detoure'),
        voile: !!c.querySelector('.pc-voile'), touchable: c.querySelector('[data-pc-continuer]').contains(document.elementFromPoint(bt.left + bt.width / 2, bt.top + bt.height / 2)) }; });
    ok(new RegExp(photo + '-photo\\.webp').test(couv.photo) && new RegExp(photo + '-masque\\.webp').test(couv.masque) && couv.blanc && !couv.decoupe && !couv.voile && Math.abs(couv.bas - couv.ecran) <= 2,
      n + 'couverture plein écran : sa photo entière, « MA2M » blanc derrière la mannequin, sans voile');
    ok(couv.touchable, n + 'bandeau des cookies affiché : « Continuer » reste touchable');
    // (29/11/2026, propriétaire) écran fixe : la page ne défile pas, ni bas de page ni bouton « Appli MA2M », la fiche tient dans l'écran
    const fixe = await p.evaluate(() => ({ page: document.documentElement.scrollHeight - innerHeight, pied: [...document.querySelectorAll('.site-footer, .ma2m-installer, .bandeau-integrer')].some((e) => e.getClientRects().length) }));
    ok(fixe.page <= 1 && !fixe.pied, n + 'écran fixe : la page ne défile pas, ni bas de page ni bouton « Appli » (' + JSON.stringify(fixe) + ')');
    if (await p.isVisible('#bandeau-cookies [data-cookies="non"]')) await p.click('#bandeau-cookies [data-cookies="non"]');
    await p.click('#couverture [data-pc-continuer]'); await p.waitForTimeout(400);
    // (30/11/2026) l'écran vidéo, juste après la couverture (talons, Academy, Intégrer l'agence)
    if (await p.isVisible('#video')) { ok(await p.locator('#video video').count() >= 1, 'écran vidéo après la couverture'); { const v = await p.evaluate(() => { const e = [...document.querySelectorAll('#video video')].find((x) => x.getClientRects().length), r = e.getBoundingClientRect(); return { l: r.width / innerWidth, h: r.height / innerHeight }; }); ok(v.l >= 0.99 && v.h >= 0.7, 'vidéo en plein écran, d’un bord à l’autre (' + JSON.stringify(v) + ')'); } await p.click('#video [data-pc-continuer]'); await p.waitForTimeout(400); }
    const doc = await p.getAttribute('#fiche .pc-doc', 'href');
    const pdf = await p.evaluate((u) => fetch(u, { method: 'HEAD' }).then((r) => r.status), doc);
    { const deb = await p.evaluate(() => { const e = document.getElementById('fiche'); return e.scrollHeight - e.clientHeight; });
      ok(deb <= 8, n + 'la fiche tient dans l’écran (' + deb + ' px de trop)'); }
    if (ecran.width >= 768) {   // (29/11/2026, propriétaire) tablette et ordinateur : la fiche occupe l'écran, pas une colonne de téléphone
      const part = await p.evaluate(() => document.querySelector('#fiche .pc-dedans').getBoundingClientRect().width / innerWidth);
      ok(part >= 0.7, n + 'fiche en plein écran (' + Math.round(part * 100) + ' % de la largeur)');
      if (ecran.tactile) {   // la bande rouge « Continuer » d'un bord à l'autre de la tablette
        const pied = await p.evaluate(() => { const r = document.querySelector('#fiche .pc-continuer').getBoundingClientRect(); return r.width / innerWidth; });
        ok(pied >= 0.85, n + 'tablette : « Continuer » sur toute la largeur (' + Math.round(pied * 100) + ' %)');
      }
    }
    ok(await p.isVisible('#fiche') && /\.pdf$/.test(doc) && pdf === 200, n + 'fiche : la documentation PDF existe (' + doc + ')');
    if (nom === 'integrer-agence') {
      ok(await p.locator('#fiche a.pc-choix').count() === 2, n + 'fiche : les deux chemins en grandes cartes');
    } else {
      await p.click('#fiche [data-pc-continuer]'); await p.waitForTimeout(500);
      const f = await p.evaluate(() => { const barre = document.querySelector('.pc-progres').getBoundingClientRect(), bt = document.querySelector('.lx-etape:not([hidden]) .lx-suivant').getBoundingClientRect();
        return { barre: Math.round(barre.top), bas: Math.round(innerHeight - bt.bottom), entete: Math.round(document.querySelector('.site-header-v2').getBoundingClientRect().bottom) }; });
      ok(await p.isVisible('#form-casting') && f.barre - f.entete < 50 && f.bas >= 0 && f.bas < 40, n + 'formulaire : la barre tout en haut, « Continuer » fixé en bas (' + JSON.stringify(f) + ')');
      await p.goBack(); await p.waitForTimeout(500);
      ok(await p.isVisible('#fiche') && await p.isHidden('#form-casting'), n + 'le bouton Retour du téléphone revient à la fiche');
      await p.goto('http://127.0.0.1:' + PORT + '/' + page + '#candidature'); await p.waitForTimeout(1200);
      ok(await p.isVisible('#form-casting') && await p.isHidden('#couverture'), n + 'lien direct #candidature : le formulaire s’ouvre tout de suite');
    }
    if (nom === 'academie') {   // (relecture du 29/11/2026) une adresse abîmée ne bloque pas le changement d'écran
      await p.goto('http://127.0.0.1:' + PORT + '/' + page + '#%E9'); await p.waitForTimeout(800);
      await p.click('#couverture [data-pc-continuer]'); await p.waitForTimeout(300); await p.goBack(); await p.waitForTimeout(400);
      ok(await p.isVisible('#couverture'), n + 'adresse abîmée (#%E9) : les écrans changent sans erreur');
    }
    ok(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1 && !errs.length && !absents.length, n + 'aucun débordement, aucune erreur, aucune image absente ' + errs.concat(absents).join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(ko ? '❌ ' + ko + ' échec(s)' : '✅ Parcours des rubriques : tout passe');
  process.exit(ko ? 1 : 0);
})();
