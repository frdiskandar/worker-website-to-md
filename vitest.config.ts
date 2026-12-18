import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      '@presentation': path.resolve(import.meta.dirname, 'src/presentation'),
      '@infrastructure': path.resolve(import.meta.dirname, 'src/infrastructure'),
      '@application': path.resolve(import.meta.dirname, 'src/application'),
      '@model': path.resolve(import.meta.dirname, 'src/model'),
    },
  },
});
