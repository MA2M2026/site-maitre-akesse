const assert = require('node:assert/strict');
const { createServer } = require('node:net');
const { spawn } = require('node:child_process');
const path = require('node:path');
const { chromium } = require('playwright');
const { redirects } = require('../../vercel.json');
const { pages } = require('./pages-publiques');

async function main() {
  const port = await new Promise((resolve, reject) => {
    const socket = createServer();
    socket.on('error', reject);
    socket.listen(0, '127.0.0.1', () => {
      const { port } = socket.address();
      socket.close(() => resolve(port));
    });
  });
  const base = 'http://127.0.0.1:' + port;
  const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], {
    cwd: path.resolve(__dirname, '../..'),
    stdio: 'ignore'
  });
  let browser;

  try {
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
    for (const width of [360, 1280]) {
      const page = await browser.newPage({ viewport: { width, height: 760 }, reducedMotion: 'reduce' });
      await page.route('**/*', (route) => route.request().url().startsWith(base + '/') ? route.continue() : route.abort());
      const lienDirect = redirects.find((redirect) => redirect.source === '/assistant');
      await page.route(base + '/assistant', (route) => route.fulfill({
        status: 307, headers: { location: lienDirect.destination }
      }));
      let request;
      await page.route('**/api/chat', (route) => {
        request = route.request().postDataJSON();
        if (request.message === 'Envoie un sticker sourire') return route.fulfill({ json: { reply: '😊', sticker: 'sourire' } });
        if (request.action === 'rappel') return route.fulfill({ json: { ok: true } });
        return route.fulfill({ json: {
          reply: request.message === 'Comment postuler ?' ? '**Réponse de contrôle.**' : 'Voici le lien : https://www.maitreakessemodelmanagement.com/cours-talons.',
          escalated: true,
          profils: [{ nom: 'Profil de contrôle', taille: 175, lien: 'https://www.maitreakessemodelmanagement.com/book/profil-controle' }]
        } });
      });
      await page.goto(base + '/index.html', { waitUntil: 'domcontentloaded' });
      const launcher = page.locator('#ma2m-assistant-launcher');
      const panel = page.getByRole('dialog', { name: 'Assistant MA2M' });
      const close = panel.getByRole('button', { name: 'Fermer la discussion' });
      assert.equal(await panel.isVisible(), false);
      await launcher.click();
      assert.equal(await launcher.getAttribute('aria-expanded'), 'true');
      assert.equal(await close.evaluate((button) => document.activeElement === button), true);
      const boutonAgent = panel.getByRole('button', { name: 'Parler à un agent' });
      const options = panel.getByRole('button', { name: 'Options de la discussion' });
      assert.equal(await boutonAgent.isVisible(), false);
      await options.click();
      assert.equal(await boutonAgent.isVisible(), true);
      await boutonAgent.click();
      assert.equal(await panel.getByRole('textbox', { name: 'Votre nom' }).isVisible(), true);
      assert.equal(await panel.getByRole('textbox', { name: 'Numéro WhatsApp' }).isVisible(), true);
      assert.equal(request, undefined);
      await panel.getByRole('button', { name: 'Annuler' }).click();
      assert.equal(await panel.getByRole('textbox', { name: 'Votre nom' }).isVisible(), false);
      const bounds = await panel.boundingBox();
      const cookies = await page.getByRole('dialog', { name: 'Cookies' }).boundingBox();
      assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width && bounds.height > 250);
      assert.ok(bounds.y >= -1 && bounds.y + bounds.height < cookies.y, JSON.stringify({ bounds, cookies }));
      await page.keyboard.press('Escape');
      assert.equal(await panel.isVisible(), false);
      assert.equal(await launcher.evaluate((button) => document.activeElement === button), true);

      await page.getByRole('button', { name: 'Refuser' }).click();
      await launcher.click();
      if (process.env.CAPTURES) {
        await page.screenshot({ path: path.join(process.env.CAPTURES, 'ma2m-assistant-' + width + '.png') });
      }
      const saisie = panel.getByRole('textbox', { name: 'Votre message' });
      const taillePanel = await panel.boundingBox();
      const tailleMessages = await panel.getByRole('log').boundingBox();
      assert.ok(tailleMessages.height / taillePanel.height >= (width <= 600 ? 0.70 : 0.75), JSON.stringify({ taillePanel, tailleMessages }));
      if (width <= 600) {
        assert.ok(taillePanel.x >= 20 && width - taillePanel.x - taillePanel.width >= 20);
        assert.ok(taillePanel.height / 760 > 0.57 && taillePanel.height / 760 < 0.65);
        assert.ok(taillePanel.y + taillePanel.height <= 760 - 20);
      }
      assert.equal(await panel.locator('input[type=file]').isVisible(), false);
      const [selecteur] = await Promise.all([
        page.waitForEvent('filechooser'), panel.getByRole('button', { name: 'Joindre un fichier' }).click()
      ]);
      await selecteur.setFiles({ name: 'image-test.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgo=', 'base64') });
      assert.equal(await panel.getByText('image-test.png').isVisible(), true);
      await panel.getByRole('button', { name: 'Retirer la pièce jointe' }).click();
      assert.equal(await panel.getByText('image-test.png').isVisible(), false);
      assert.equal(await panel.getByText('Continuer sur WhatsApp').count(), 0);
      await panel.getByRole('button', { name: 'Ajouter un émoji' }).click();
      await panel.getByRole('button', { name: 'Sourire', exact: true }).click();
      assert.equal(await saisie.inputValue(), '😊');
      if (width === 360) {
        await page.setViewportSize({ width, height: 410 });
        await page.waitForFunction(() => document.querySelector('#ma2m-input').getBoundingClientRect().bottom <= innerHeight);
        await page.setViewportSize({ width, height: 760 });
      }
      await saisie.fill('Comment');
      await saisie.press('Enter');
      await saisie.pressSequentially('postuler ?');
      assert.equal(await saisie.inputValue(), 'Comment\npostuler ?');
      assert.equal(request, undefined);
      await saisie.fill('Comment postuler ?');
      await panel.getByRole('button', { name: 'Envoyer le message' }).click();
      await panel.getByText('Réponse de contrôle.').waitFor();
      assert.equal(await panel.locator('.ma2m-suggestions').count(), 0);
      assert.equal(request.message, 'Comment postuler ?');
      assert.equal(await panel.getByRole('link', { name: 'Profil de contrôle · 175 cm' }).getAttribute('href'),
        'https://www.maitreakessemodelmanagement.com/book/profil-controle');
      assert.equal(await panel.getByRole('textbox', { name: 'Votre nom' }).isVisible(), false);
      await options.click();
      await boutonAgent.click();
      await panel.getByRole('textbox', { name: 'Votre nom' }).fill('Visiteur de test');
      const whatsapp = panel.getByRole('textbox', { name: 'Numéro WhatsApp' });
      await whatsapp.fill('07 00 00 00 0');
      await whatsapp.blur();
      await panel.getByText('Saisissez les 10 chiffres du numéro ivoirien ou un numéro international complet.').waitFor();
      assert.equal(request.action, undefined);
      await whatsapp.fill('+225 07 00 00 00 01');
      await panel.getByText('Votre demande a été transmise à l’équipe MA2M.').waitFor();
      assert.equal(request.action, 'rappel');
      assert.equal(await panel.getByRole('textbox', { name: 'Votre nom' }).isVisible(), false);
      assert.equal(await panel.getByRole('textbox', { name: 'Votre message' }).isVisible(), true);
      assert.equal(request.contact.phone, '+225 07 00 00 00 01');
      await saisie.fill('Envoie un sticker sourire');
      await panel.getByRole('button', { name: 'Envoyer le message' }).click();
      const sticker = panel.getByRole('img', { name: 'Sticker sourire' });
      await sticker.waitFor();
      await page.waitForFunction(() => document.querySelector('.ma2m-sticker img')?.naturalWidth === 512);

      await close.click();
      await launcher.click();
      assert.equal(await panel.getByText('Réponse de contrôle.').isVisible(), true);
      await page.goto(base + '/en/academie.html', { waitUntil: 'domcontentloaded' });
      await page.getByRole('button', { name: 'MA2M Assistant' }).click();
      const englishPanel = page.getByRole('dialog', { name: 'MA2M Assistant' });
      assert.equal(await englishPanel.getByText('Réponse de contrôle.').isVisible(), true);
      const previousSession = request.sessionId;

      await page.addInitScript(() => {
        sessionStorage.removeItem('ma2m_ecran_entree');
        localStorage.setItem('ma2m_test_ecran_entree', '1');
      });
      await page.goto(base + '/assistant', { waitUntil: 'domcontentloaded' });
      await panel.waitFor();
      assert.equal(await panel.getByText('Réponse de contrôle.').count(), 0);
      const suggestion = panel.getByRole('button', { name: 'Réserver un mannequin' });
      await suggestion.click();
      assert.equal(await panel.getByRole('textbox', { name: 'Votre message' }).inputValue(),
        'Comment puis-je réserver un mannequin pour mon projet ?');
      assert.equal(request.sessionId, previousSession);
      await panel.getByRole('textbox', { name: 'Votre message' }).fill('Quels sont les prochains castings ?');
      await panel.getByRole('button', { name: 'Envoyer le message' }).click();
      assert.equal(await panel.getByRole('link', { name: 'Ouvrir la page' }).getAttribute('href'),
        'https://www.maitreakessemodelmanagement.com/cours-talons');
      assert.notEqual(request.sessionId, previousSession);
      assert.deepEqual(request.history, []);
      assert.equal(await panel.getByRole('group', { name: 'Questions pour commencer' }).count(), 0);

      const autre = await browser.newPage({ viewport: { width, height: 760 }, reducedMotion: 'reduce' });
      await autre.route('**/*', (route) => route.request().url().startsWith(base + '/') ? route.continue() : route.abort());
      const envois = [];
      await autre.route('**/api/chat', (route) => {
        const corps = route.request().postDataJSON();
        envois.push(corps);
        return route.fulfill({ json: corps.action === 'rappel' ? { ok: true } : { reply: 'Réponse de test.' } });
      });
      await autre.goto(base + '/cours-talons.html', { waitUntil: 'domcontentloaded' });
      await autre.getByRole('button', { name: 'Assistant MA2M' }).click();
      const suggestions = autre.getByRole('group', { name: 'Questions pour commencer' });
      assert.equal(await suggestions.getByRole('button').first().textContent(), 'Les cours de talons');
      await autre.getByRole('button', { name: 'Options de la discussion' }).click();
      await autre.getByRole('button', { name: 'Parler à un agent' }).click();
      await autre.getByRole('textbox', { name: 'Votre nom' }).fill('Contact fictif');
      await autre.getByRole('textbox', { name: 'Numéro WhatsApp' }).fill('+225 01 11 22 33 44');
      assert.equal(envois.length, 0);
      await autre.getByText('Votre demande a été transmise à l’équipe MA2M.').waitFor();
      assert.equal(envois.length, 1);
      assert.equal(await autre.getByRole('textbox', { name: 'Numéro WhatsApp' }).isVisible(), false);
      await autre.getByRole('textbox', { name: 'Votre message' }).fill('Où ont lieu les cours ?');
      await autre.getByRole('button', { name: 'Envoyer le message' }).click();
      await autre.getByText('Réponse de test.').waitFor();
      await autre.getByText('Votre demande a été transmise à l’équipe MA2M.').waitFor();
      assert.equal(envois.length, 2);
      const contact = envois.find((envoi) => envoi.action === 'rappel');
      const question = envois.find((envoi) => envoi.message);
      assert.equal(contact.sessionId, question.sessionId);
      assert.equal(contact.contact.phone, '+225 01 11 22 33 44');
      assert.equal(question.contact, undefined);
      await autre.close();

      if (width === 1280) {
        for (const publicPage of [...pages, 'inscription-mannequin.html', 'en/inscription-mannequin.html']) {
          const response = await page.request.get(base + '/' + publicPage);
          const html = await response.text();
          assert.match(html, /src="\/js\/ma2m-assistant\.js\?v=/, publicPage);
          assert.match(html, /href="\/css\/ma2m-assistant\.css\?v=/, publicPage);
        }
      }
      await page.close();
      console.log('Assistant vérifié à ' + width + ' px');
    }
  } finally {
    server.kill();
    if (browser) await browser.close();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
