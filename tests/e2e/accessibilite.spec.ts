/**
 * Ce qu'entend une personne aveugle : chaque arrêt de la touche Tabulation est prévu et nommé,
 * le focus n'est jamais perdu, et rien d'utile n'apparaît en silence.
 */
import { type Browser, expect, type Page, test } from '@playwright/test';

async function signIn(browser: Browser, firstName: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto('/');
  await page.getByRole('textbox', { name: 'E-mail' }).fill(`${firstName}@example.test`);
  await page.getByRole('textbox', { name: 'Mot de passe' }).fill(process.env.DEMO_PASSWORD ?? '');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Connecté', { exact: true })).toBeVisible();
  return page;
}

/** Parcourt la page avec Tabulation depuis le début et note le rôle et le nom de chaque arrêt. */
async function tabStops(page: Page): Promise<string[]> {
  // Repart du haut de la page.
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    document.body.tabIndex = -1;
    document.body.focus();
    document.body.removeAttribute('tabindex');
  });
  const stops: string[] = [];
  for (let i = 0; i < 40; i += 1) {
    await page.keyboard.press('Tab');
    const focused = page.locator(':focus');
    if ((await focused.count()) === 0) break;
    const [line] = (await focused.ariaSnapshot()).split('\n');
    const stop = line!.replace(/^- /, '').replace(/ \[.*$|:.*$/g, '');
    stops.push(stop);
  }
  return stops;
}

const focusedText = (page: Page) => page.evaluate(() => (document.activeElement === document.body ? 'focus perdu' : document.activeElement?.textContent));

/** La cliente ouvre une conversation, le conseiller la prend. */
async function openConversation(customer: Page, advisor: Page) {
  await customer.getByRole('button', { name: 'Démarrer' }).click();
  await expect(customer.getByText('En attente, un conseiller va vous répondre')).toBeVisible();
  await advisor.getByRole('region', { name: /^En attente/ }).getByRole('button').last().click();
  await expect(customer.getByText(/^En cours, avec/)).toBeVisible();
}

test('la touche Tabulation ne s’arrête que sur des éléments utiles', async ({ browser, page }) => {
  await page.goto('/');
  expect(await tabStops(page)).toEqual(['textbox "E-mail"', 'textbox "Mot de passe"', 'button "Se connecter"']);

  const customer = await signIn(browser, 'tom');
  const header = ['link "Aller au contenu"', 'button "Se déconnecter"'];
  await customer.getByRole('button', { name: 'Démarrer' }).click();
  await expect(customer.getByRole('heading', { name: 'Ma réservation' })).toBeFocused();
  const stops = await tabStops(customer);
  expect(stops.filter((stop) => !stop.startsWith('button "Ma réservation'))).toEqual([
    ...header,
    'radio "Ma réservation"',
    'button "Démarrer"',
    'button "Clôturer"',
    'textbox "Votre message"',
    'button "Envoyer"',
    'button "Couper la connexion"',
  ]);
});

test('le focus n’est jamais perdu quand un élément disparaît', async ({ browser }) => {
  const customer = await signIn(browser, 'tom');
  const advisor = await signIn(browser, 'hugo');

  await test.step('le conseiller clôture pendant que le client écrit', async () => {
    await openConversation(customer, advisor);
    await customer.getByRole('textbox', { name: 'Votre message' }).focus();
    await advisor.getByRole('button', { name: 'Clôturer' }).press('Enter');
    await expect(customer.getByText('Cette conversation est clôturée.')).toBeVisible();
    expect.soft(await focusedText(customer), 'client').toBe('Ma réservation');
    await expect(advisor.getByText('Cette conversation est clôturée.')).toBeVisible();
    expect.soft(await focusedText(advisor), 'conseiller').toBe('Ma réservation');
  });

  await test.step('un autre conseiller prend la demande sur laquelle on est', async () => {
    const other = await signIn(browser, 'nora');
    await customer.getByRole('button', { name: 'Démarrer' }).click();
    const waiting = (page: Page) => page.getByRole('region', { name: /^En attente/ }).getByRole('button').last();
    // Les deux conseillers voient la même liste avant de continuer.
    await customer.waitForTimeout(500);
    expect(await waiting(other).textContent()).toBe(await waiting(advisor).textContent());
    await waiting(advisor).focus();
    const before = await advisor.getByRole('heading', { name: /^En attente/ }).textContent();
    await waiting(other).click();
    await expect(advisor.getByRole('heading', { name: /^En attente/ })).not.toHaveText(before!);
    expect.soft(await focusedText(advisor), 'liste').toMatch(/^En attente/);
  });
});

test('ce qui change à l’écran est annoncé, une seule fois', async ({ browser }) => {
  const customer = await signIn(browser, 'tom');
  const advisor = await signIn(browser, 'hugo');

  await test.step('une nouvelle demande est annoncée au conseiller', async () => {
    // La file peut déjà contenir des demandes : c'est le changement du nombre qui est annoncé.
    const waiting = advisor.getByRole('region', { name: /^En attente/ }).getByRole('button');
    await advisor.waitForTimeout(500);
    const count = (await waiting.count()) + 1;
    await customer.getByRole('button', { name: 'Démarrer' }).click();
    await expect(waiting).toHaveCount(count);
    await expect(advisor.getByRole('status').filter({ hasText: new RegExp(`^${count} demandes? en attente$`) })).toHaveCount(1);
    await waiting.last().click();
    await expect(customer.getByText('En cours, avec Hugo Blanc')).toBeVisible();
  });

  await test.step('un message reçu est annoncé, puis n’est plus en double dans la page', async () => {
    await advisor.getByRole('textbox', { name: 'Votre message' }).fill('Bonjour Tom.');
    await advisor.keyboard.press('Enter');
    await expect(customer.getByRole('log')).toContainText('Bonjour Tom.');
    await expect.soft(customer.getByText('Bonjour Tom.')).toHaveCount(1, { timeout: 15_000 });
  });

  await test.step('un message refusé est annoncé, et le renvoyer ne perd pas le focus', async () => {
    const field = customer.getByRole('textbox', { name: 'Votre message' });
    const retry = customer.getByRole('button', { name: 'Renvoyer' });
    // L'API refuse les envois trop rapides.
    for (let i = 0; i < 40 && (await retry.count()) === 0; i += 1) {
      await field.fill(`Message ${i}`);
      await field.press('Enter');
    }
    await expect.soft(customer.getByRole('alert').filter({ hasText: 'Non envoyé' }).first()).toBeVisible();
    await retry.first().press('Enter');
    await customer.waitForTimeout(300);
    expect.soft(await focusedText(customer)).toBe('Ma réservation');
  });
});

test('pendant le chargement, la page n’annonce pas une fausse coupure', async ({ browser }) => {
  const page = await signIn(browser, 'tom');
  const html = await (await page.request.get('/tchat')).text();
  expect(html.includes('Connexion en cours…')).toBe(true);
  expect(html.includes('Connexion interrompue')).toBe(false);
});
