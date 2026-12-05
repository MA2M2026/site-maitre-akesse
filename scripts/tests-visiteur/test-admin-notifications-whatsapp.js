'use strict';

const assert = require('node:assert/strict');
const { once } = require('node:events');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright');
const { brancher } = require('./faux-serveur');
const { donnees, photosLocales, seConnecter } = require('./donnees-nouvelle-admin');

(async () => {
  const port = String(9300 + Math.floor(Math.random() * 90));
  const serveur = spawn('python3', ['-u', '-m', 'http.server', port, '--bind', '127.0.0.1'], {
    cwd: require('node:path').resolve(__dirname, '../..'), stdio: ['ignore', 'pipe', 'ignore']
  });
  let navigateur;
  try {
    await once(serveur.stdout, 'data');
    navigateur = await chromium.launch();
    const url = 'http://127.0.0.1:' + port + '/admin/';
    for (const width of [390, 1366]) {
      const contexte = await navigateur.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
      const page = await contexte.newPage();
      await brancher(page, donnees('principal'), []);
      await photosLocales(page);
      const operations = [];
      await page.route('**/api/portail', async (route) => {
        const corps = route.request().postDataJSON();
        if (corps?.action !== 'notifications_whatsapp') return route.fallback();
        operations.push(corps.operation);
        return route.fulfill({ json: { etat: 'accepte', livraison: corps.operation === 'bilan' ? [{ statut: 'delivered' }] : [] } });
      });
      await seConnecter(page, url);
      await page.waitForSelector('.accueil-tete');
      await page.evaluate(() => { location.hash = '#/site/b2-notifications-whatsapp'; });
      await page.getByRole('button', { name: 'Envoyer un essai' }).click();
      await page.getByText('Envoi accepté par Meta. Livraison à confirmer.').waitFor();
      await page.getByRole('button', { name: 'Vérifier la livraison' }).click();
      await page.getByText('Livraison confirmée par Meta.').waitFor();
      assert.deepEqual(operations, ['essai', 'bilan']);
      console.log('Notifications WhatsApp, ' + width + ' px : acceptation et livraison simulées.');
      await contexte.close();
    }
  } finally {
    if (navigateur) await navigateur.close();
    serveur.kill();
  }
})().catch((erreur) => { console.error(erreur); process.exitCode = 1; });
