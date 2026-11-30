// Inscription simplifiée (cahier v2.4, section 4) essayée comme une vraie personne, en français
// (téléphone) et en anglais (ordinateur), avec un serveur SIMULÉ (rien n'est écrit pour de vrai) :
// code + date de naissance (mauvais essai compté), « Bonjour …, félicitations », correction des
// informations, règlement (accord du parent pour un mineur), Wave puis « J'ai payé ».
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const { brancher } = require('./faux-serveur');
const { lirePageEntiere } = require('./lisibilite');
const { verifierBoutons } = require('./boutons');
const PORT = String(8800 + Math.floor(Math.random() * 100));
let ko = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '❌ ÉCHEC ') + m); if (!c) ko++; };
const CASTINGS = {
  'MA2M-ADULTE': { naissance: '2001-03-04', casting: { salutation: 'Mademoiselle TRAORÉ BINTOU', full_name: 'TRAORÉ BINTOU', telephone: '0909090909', email: 'bintou@test.ci', ville: 'Abidjan', genre: 'femme', date_naissance: '2001-03-04', casting: 'Intégrer l\'agence', mineur: false } },
  'MA2M-ENFANT': { naissance: '2014-05-05', casting: { salutation: 'Monsieur AKESSE FRANCK', full_name: 'AKESSE FRANCK', telephone: '0198138600', email: null, ville: 'Bingerville', genre: 'homme', date_naissance: '2014-05-05', casting: 'Casting à l\'agence', mineur: true, parent_nom: null, parent_telephone: null } }
};
(async () => {
  let srv; process.on('exit', () => srv && srv.kill());
  srv = spawn('python3', ['-m', 'http.server', PORT], { cwd: require('path').resolve(__dirname, '../..'), stdio: 'ignore', stdio: 'ignore' }); await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch();
  for (const [page, vp, nom] of [['app/inscription-mannequin.html', { width: 390, height: 844 }, 'Application téléphone'], ['app/inscription-mannequin.html', { width: 1280, height: 900 }, 'Application ordinateur']]) {
    for (const code of ['MA2M-ADULTE', 'MA2M-ENFANT']) {
      const ctx = await b.newContext({ viewport: vp }); const p = await ctx.newPage(); const errs = [], journal = [];
      p.on('pageerror', e => errs.push(e.message));
      // refus de la sécurité du navigateur (CSP), ex. style="…" écrit par le script (journal du 20/10/2026)
      p.on('console', m => { if (/Content Security Policy/.test(m.text())) errs.push('CSP : ' + m.text().slice(0, 160)); });
      let essais = 3;
      // (13/11/2026) moyens de paiement : l'enfant paie par Orange Money (allumé par l'agence), l'adulte par Wave
      const orange = code === 'MA2M-ENFANT';
      await brancher(p, { tables: { formation_programme: [1, 2, 3, 4].map((m) => ({ niveau: 1, mois: m, theme: ['Posture et démarche de base', 'Le podium : marche, demi-tours, arrêts', 'La pose photo : les bases', 'Expression et regard'][m - 1] })) }, rpc: { lien_paiement: () => 'https://pay.wave.com/m/PARAMETRES/c/ci/?amount=25000',
        moyens_paiement_publics: orange ? [{ code: 'wave', nom: 'Wave' }, { code: 'orange_money', nom: 'Orange Money', numero: '07 11 22 33 44', titulaire: 'MA2M' }]
          : [{ code: 'wave', nom: 'Wave' }, { code: 'carte', nom: 'Carte bancaire (Visa)', lien: 'https://paiement.exemple.ci/ma2m' }] }, api: { '/api/code-protege': (c) => {
        const k = CASTINGS[c.code];
        if (!k || c.naissance !== k.naissance) return { statut: 401, error: 'refuse', essaisRestants: --essais };
        if (c.type === 'inscription-code') return { ok: true, casting: k.casting, note: 'prive/note-integration/note-1.pdf' };
        return { ok: true };
      } } }, journal);
      await p.goto('http://127.0.0.1:' + PORT + '/' + page); await p.waitForSelector('#inn-code');
      if (await p.isVisible('#bandeau-cookies [data-cookies="oui"]')) await p.click('#bandeau-cookies [data-cookies="oui"]');
      const t = () => p.evaluate(() => document.getElementById('inn-ecran').innerText);
      // 1. mauvaise date : refusé, essais restants affichés
      await p.fill('#inn-code', code.toLowerCase()); await p.fill('#inn-naissance', '2000-01-01'); await p.fill('#inn-tel4', '1234'); await p.click('[data-a="entrer"]'); await p.waitForSelector('.inn-bandeau.erreur');
      ok(/2 (tentatives|attempts)/.test(await t()), nom + ' ' + code + ' : mauvaise date de naissance refusée, essais restants indiqués');
      if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + '/inscription-code-' + vp.width + '.png', fullPage: true });
      ok(/Bienvenue chez MA2M|Welcome to MA2M/i.test(await t()) && (await p.$$eval('#inn-etapes li', (l) => l.map((x) => x.className + ':' + x.textContent))).join('|') === 'actif:Code|:Vos infos|:Règlement|:Paiement', nom + ' ' + code + ' : accueil « Bienvenue chez MA2M », étapes nommées (Code actif)');
      await p.fill('#inn-naissance', CASTINGS[code].naissance); await p.fill('#inn-tel4', '1234'); await p.click('[data-a="entrer"]'); await p.waitForSelector('[data-a="corriger"]', { timeout: 6000 }).catch(() => {});
      const recap = await t();
      if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + '/inscription-recap-' + code + '-' + vp.width + '.png', fullPage: true });
      ok(await p.locator('.inn-cb').count() === 1 && (await p.textContent('.inn-cb-nom')) === CASTINGS[code].casting.full_name.toUpperCase() && await p.locator('.inn-releve > div').count() >= 3, nom + ' ' + code + ' : carte « Future mannequin MA2M » et informations en relevé');
      ok(recap.toLowerCase().includes(CASTINGS[code].casting.salutation.toLowerCase()) && /(félicitations|congratulations)/i.test(recap), nom + ' ' + code + ' : « Bonjour " + salutation + ", félicitations », informations du casting');
      const appelCode = journal.find((j) => j[1] === '/api/code-protege' && /inscription-code/.test(j[2]) && JSON.parse(j[2]).naissance === CASTINGS[code].naissance);
      // (22/11/2026, minimisation ARTCI) les 4 derniers chiffres du WhatsApp partent avec le code (seconde clé)
      ok(!!appelCode && JSON.parse(appelCode[2]).tel4 === '1234', nom + ' ' + code + ' : les 4 derniers chiffres du WhatsApp partent avec le code');
      ok(appelCode && JSON.parse(appelCode[2]).code === code, nom + ' ' + code + ' : code (en majuscules) et date de naissance envoyés au serveur');
      if (code === 'MA2M-ENFANT') {
        ok(await p.isDisabled('[data-a="oui"]'), nom + ' : mineur sans parent → impossible de continuer sans corriger');
        await p.click('[data-a="corriger"]'); await p.fill('#inn-pnom', 'Monsieur Akesse Paul'); await p.fill('#inn-ptel', '0777071859');
      } else {
        await p.click('[data-a="corriger"]'); await p.fill('#inn-tel', '0101010101');
      }
      await p.click('[data-a="enregistrer"]'); await p.waitForSelector('#inn-regl');
      ok(await p.isVisible('a[href$="prive/note-integration/note-1.pdf"]'), nom + ' ' + code + ' : règlement (PDF) à lire');
      await p.check('#inn-regl');
      if (code === 'MA2M-ENFANT') {
        ok(await p.isDisabled('#inn-vers-paiement') && /Akesse Paul/.test(await t()), nom + ' : mineur → l’accord du parent est obligatoire');
        await p.check('#inn-parent');
      }
      await p.click('#inn-vers-paiement'); await p.waitForSelector('[data-a="paye"]');
      const pay = await t();
      ok(/25 000 FCFA/.test(pay) && /15 000 FCFA/.test(pay) && /10 000 FCFA/.test(pay) && await p.isDisabled('[data-a="paye"]'), nom + ' ' + code + ' : 25 000 = 15 000 + 10 000, « J’ai payé » attend le paiement Wave');
      await p.waitForFunction(() => /PARAMETRES/.test(document.querySelector('[data-a="wave"]').href), null, { timeout: 4000 }).catch(() => {});
      ok(/PARAMETRES.*amount=25000$/.test(await p.getAttribute('[data-a="wave"]', 'href')), nom + ' ' + code + ' : lien Wave de 25 000 FCFA (celui des Paramètres)');
      ok((await p.inputValue('#inn-num')).replace(/\D/g, '').length >= 8, nom + ' ' + code + ' : numéro du payeur prérempli');
      const boutons = (await p.evaluate(verifierBoutons)).map((x) => x.texte);
      ok(!boutons.length, nom + ' ' + code + ' : boutons au modèle rouge ' + boutons.join(' | '));
      const pales = (await lirePageEntiere(p)).map((x) => x.texte.slice(0, 25)); ok(!pales.length, nom + ' ' + code + ' : écran lisible ' + pales.join(' | '));
      await p.evaluate(() => { window.open = () => null; });
      if (orange) {
        await p.click('[data-moyen="orange_money"]'); await p.waitForTimeout(300);
        ok(/Envoyez 25 000 FCFA par Orange Money au numéro de l’agence \(au nom de MA2M\) :\s*07 11 22 33 44/.test((await t()).replace(/[\u202f\u00a0]/g, ' ')) && !(await p.$('[data-a="wave"]')), nom + ' ' + code + ' : Orange Money choisi en tuile → numéro de l’agence et montant');
      } else {
        // carte bancaire : son lien d'abord, puis « J'ai payé » ; retour à Wave ensuite
        await p.click('[data-moyen="carte"]'); await p.waitForTimeout(300);
        ok(await p.getAttribute('[data-mp="lien"]', 'href') === 'https://paiement.exemple.ci/ma2m' && await p.isDisabled('[data-a="paye"]'), nom + ' ' + code + ' : carte choisie → lien de paiement par carte, « J’ai payé » attend le lien');
        await p.locator('[data-mp="lien"]').evaluate((a) => { a.removeAttribute('target'); a.href = location.href.split('#')[0] + '#'; });
        await p.click('[data-mp="lien"]'); await p.waitForTimeout(500);
        ok(!(await p.isDisabled('[data-a="paye"]')), nom + ' ' + code + ' : carte : après le lien, « J’ai payé » s’ouvre');
        await p.click('[data-moyen="wave"]'); await p.waitForTimeout(300);
        await p.locator('[data-a="wave"]').evaluate((a) => { a.removeAttribute('target'); a.href = location.href.split('#')[0] + '#'; });  // (pas « # » seul : dans l'application, <base href="/"> en ferait l'accueil)
        await p.click('[data-a="wave"]'); await p.waitForTimeout(500);
      }
      await p.fill('#inn-num', 'abc'); ok(await p.isDisabled('[data-a="paye"]'), nom + ' ' + code + ' : numéro invalide, « J’ai payé » fermé');
      await p.fill('#inn-num', '+225 05 05 05 05 05'); ok(!(await p.isDisabled('[data-a="paye"]')), nom + ' ' + code + ' : numéro valide, « J’ai payé » ouvert');
      await p.click('[data-a="paye"]'); await p.waitForSelector('.inn-bandeau.info', { timeout: 6000 }).catch(() => {});
      const envoi = journal.find((j) => j[1] === '/api/code-protege' && /inscription-payer/.test(j[2]));
      const infos = envoi ? JSON.parse(envoi[2]).infos : {};
      ok(/(Merci|Thank you)/.test(await t()), nom + ' ' + code + ' : « J’ai payé » → merci, l’agence vérifie');
      await p.waitForSelector('.inn-mois', { timeout: 4000 }).catch(() => {});
      ok(/Votre code d’espace/.test(await t()) && await p.locator('.inn-mois > div').count() === 3 && /Posture et démarche de base/.test(await t()) && await p.locator('#inn-etapes li.fait').count() === 4,
        nom + ' ' + code + ' : merci : la suite en 3 points et les 3 premiers mois de la formation, toutes les étapes cochées');
      if (process.env.CAPTURES) await p.screenshot({ path: process.env.CAPTURES + '/inscription-merci-' + vp.width + '.png', fullPage: true });
      ok(infos.numero_payeur === '+225 05 05 05 05 05' && infos.moyen === (orange ? 'orange_money' : 'wave'), nom + ' ' + code + ' : numéro du payeur et moyen envoyés (' + infos.moyen + ')');
      ok(code === 'MA2M-ENFANT' ? infos.parent_nom === 'Monsieur Akesse Paul' && infos.accord_parent === 'Monsieur Akesse Paul' && infos.reglement === 'accepte'
        : infos.telephone === '0101010101' && infos.reglement === 'accepte' && !infos.capture, nom + ' ' + code + ' : informations corrigées et règlement envoyés, sans capture ni référence');
      ok(!errs.length, nom + ' ' + code + ' : aucune erreur de page ' + errs.join(' | '));
      await ctx.close();
    }
  }
  await b.close();
  console.log(ko ? '❌ ' + ko + ' échec(s)' : 'Tout est bon.'); process.exit(ko ? 1 : 0);
})();
