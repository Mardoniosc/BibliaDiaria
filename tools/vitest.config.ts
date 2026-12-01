import { defineConfig } from 'vitest/config';

/** Testes do pipeline de dados (Node puro, fora do Angular). */
export default defineConfig({
  test: {
    root: './tools',
    include: ['**/*.spec.ts'],
    environment: 'node',
    testTimeout: 60_000,
  },
});
