import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Served from https://<user>.github.io/meal-plan/ on GitHub Pages.
export default defineConfig({
  base: process.env.VITE_BASE ?? '/meal-plan/',
  plugins: [react()],
});
