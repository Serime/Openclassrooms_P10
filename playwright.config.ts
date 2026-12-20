import { defineConfig } from '@playwright/test';

// Lit le mot de passe de démonstration et le port dans .env.
process.loadEnvFile('.env');

/** Tests dans un vrai navigateur. La preuve de concept doit déjà tourner (docker compose up). */
export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: Boolean(process.env.CI),
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${process.env.APP_PORT ?? '8080'}`,
    locale: 'fr-FR',
    // Google Chrome déjà installé sur la machine, avec un profil vide : aucun navigateur à télécharger.
    channel: 'chrome',
    trace: 'retain-on-failure',
  },
});
