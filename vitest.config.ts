import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      // Règles seules : rapides, sans Docker.
      { test: { name: 'unit', include: ['apps/**/*.spec.ts'] } },
      // Deux vraies copies de l'API et une vraie base : voir le service « tests » de compose.yaml.
      { test: { name: 'integration', include: ['tests/integration/**/*.spec.ts'], testTimeout: 20_000 } },
    ],
  },
});
