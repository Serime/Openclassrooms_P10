/**
 * Parcours complet dans un vrai navigateur, uniquement au clavier.
 * Léa est cliente, Nora est conseillère.
 */
import AxeBuilder from '@axe-core/playwright';
import { type Browser, expect, type Page, test } from '@playwright/test';

/** Cherche les défauts d'accessibilité qu'un outil sait repérer (WCAG 2.2, niveaux A et AA). */
async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map(({ id, nodes }) => `${id} : ${nodes[0]?.html}`)).toEqual([]);
}

/** Avance avec la touche Tabulation jusqu'à l'élément voulu. Échoue s'il n'est pas atteignable. */
async function tabTo(page: Page, role: 'button' | 'textbox' | 'radio' | 'region', name: string | RegExp) {
  const target = page.getByRole(role, { name }).first();
  for (let i = 0; i < 60; i += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error(`Élément non atteint au clavier : ${name}`);
}

async function signIn(browser: Browser, firstName: 'lea' | 'nora'): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto('/');
  await tabTo(page, 'textbox', 'E-mail');
  await page.keyboard.type(`${firstName}@example.test`);
  await page.keyboard.press('Tab');
  await page.keyboard.type(process.env.DEMO_PASSWORD ?? '');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Connecté', { exact: true })).toBeVisible();
  return page;
}

async function write(page: Page, text: string) {
  await tabTo(page, 'textbox', 'Votre message');
  await page.keyboard.type(text);
  await page.keyboard.press('Enter');
}

const history = (page: Page) => page.getByRole('region', { name: 'Messages' }).getByRole('listitem');

test('un client et un conseiller échangent au clavier, malgré une coupure', async ({ browser }) => {
  const customer = await signIn(browser, 'lea');
  const advisor = await signIn(browser, 'nora');

  await test.step('la cliente ouvre une conversation', async () => {
    await tabTo(customer, 'radio', 'Ma réservation');
    await customer.keyboard.press('ArrowDown');
    await expect(customer.getByRole('radio', { name: 'Un paiement' })).toBeChecked();
    await tabTo(customer, 'button', 'Démarrer');
    await customer.keyboard.press('Enter');
    await expect(customer.getByRole('heading', { name: 'Un paiement' })).toBeFocused();
    await write(customer, 'Bonjour, ma carte a été refusée.');
    await expect(history(customer)).toHaveCount(1);
  });

  await test.step('la conseillère prend la demande la plus récente', async () => {
    const waiting = advisor.getByRole('region', { name: /^En attente/ }).getByRole('button');
    await waiting.last().focus();
    await advisor.keyboard.press('Enter');
    await expect(history(advisor)).toContainText(['Bonjour, ma carte a été refusée.']);
    await expect(customer.getByText('En cours, avec Nora Petit')).toBeVisible();
  });

  await test.step('la réponse est annoncée sans déplacer le focus', async () => {
    await tabTo(customer, 'textbox', 'Votre message');
    await write(advisor, 'Bonjour Léa, je regarde.');
    await expect(customer.getByRole('log')).toHaveText('Nora Petit : Bonjour Léa, je regarde.');
    await expect(customer.getByRole('textbox', { name: 'Votre message' })).toBeFocused();
  });

  await test.step('après une coupure, rien ne manque et rien n’est doublé', async () => {
    await tabTo(customer, 'button', 'Couper la connexion');
    await customer.keyboard.press('Enter');
    await expect(customer.getByText('Connexion interrompue.')).toBeVisible();

    await write(advisor, 'Votre banque a refusé le paiement.');
    await write(customer, 'Je peux changer de carte ?');
    await expect(history(customer).last()).toContainText('Envoi en attente');

    await tabTo(customer, 'button', 'Rétablir la connexion');
    await customer.keyboard.press('Enter');
    const expected = [
      'Bonjour, ma carte a été refusée.',
      'Bonjour Léa, je regarde.',
      'Votre banque a refusé le paiement.',
      'Je peux changer de carte ?',
    ];
    for (const page of [customer, advisor]) {
      await expect(history(page).locator('.body')).toHaveText(expected);
      await expect(page.getByText('Envoi en attente')).toHaveCount(0);
    }
  });

  await test.step('aucun défaut d’accessibilité détecté', async () => {
    await expectAccessible(customer);
    await expectAccessible(advisor);
  });

  await test.step('sur un écran de 320 pixels, rien ne déborde', async () => {
    await customer.setViewportSize({ width: 320, height: 640 });
    expect(await customer.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });

  await test.step('la conseillère clôture : on peut relire, plus écrire', async () => {
    await tabTo(advisor, 'button', 'Clôturer');
    await advisor.keyboard.press('Enter');
    await expect(customer.getByText('Cette conversation est clôturée.')).toBeVisible();
    await expect(customer.getByRole('textbox', { name: 'Votre message' })).toHaveCount(0);
    await expect(history(customer)).toHaveCount(4);
  });
});

test('la connexion signale une erreur et protège le tchat', async ({ page }) => {
  await page.goto('/tchat');
  await expect(page.getByRole('heading', { name: 'Connexion au tchat' })).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('textbox', { name: 'E-mail' }).fill('lea@example.test');
  await page.getByRole('textbox', { name: 'Mot de passe' }).fill('mauvais-mot-de-passe');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert').getByText('E-mail ou mot de passe incorrect.')).toBeVisible();
  await expectAccessible(page);
});
