import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/omega/',
  plugins: [react()],
  test: { testTimeout: 20_000 },
});
