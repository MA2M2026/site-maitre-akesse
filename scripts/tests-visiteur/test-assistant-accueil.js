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
        return route.fulfill({ json: { reply: 'Réponse de contrôle.', escalated: true } });
      });
      await page.goto(base + '/index.html', { waitUntil: 'domcontentloaded' });
      const launcher = page.getByRole('button', { name: 'Assistant MA2M' });
      const panel = page.getByRole('dialog', { name: 'Assistant MA2M' });
      const close = panel.getByRole('button', { name: 'Fermer la discussion' });
      assert.equal(await panel.isVisible(), false);
      await launcher.click();
      assert.equal(await launcher.getAttribute('aria-expanded'), 'true');
      const bounds = await panel.boundingBox();
      const cookies = await page.getByRole('dialog', { name: 'Cookies' }).boundingBox();
      assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width && bounds.height > 250);
      assert.ok(bounds.y >= 0 && bounds.y + bounds.height < cookies.y);
      assert.equal(await close.evaluate((button) => document.activeElement === button), true);
      await page.keyboard.press('Escape');
      assert.equal(await panel.isVisible(), false);
      assert.equal(await launcher.evaluate((button) => document.activeElement === button), true);

      await page.getByRole('button', { name: 'Refuser' }).click();
      await launcher.click();
      if (process.env.CAPTURES) {
        await page.screenshot({ path: path.join(process.env.CAPTURES, 'ma2m-assistant-' + width + '.png') });
      }
      await panel.getByRole('textbox', { name: 'Votre message' }).fill('Comment postuler ?');
      await panel.getByRole('button', { name: 'Envoyer le message' }).click();
      await panel.getByText('Réponse de contrôle.').waitFor();
      assert.equal(request.message, 'Comment postuler ?');
      assert.equal(await panel.getByRole('textbox', { name: 'Votre nom' }).isVisible(), true);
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
      await panel.getByRole('textbox', { name: 'Votre message' }).fill('Quels sont les prochains castings ?');
      await panel.getByRole('button', { name: 'Envoyer le message' }).click();
      await panel.getByText('Réponse de contrôle.').waitFor();
      assert.notEqual(request.sessionId, previousSession);
      assert.deepEqual(request.history, []);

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
