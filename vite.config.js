import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Forward /api/* calls to the .NET backend so the frontend never needs
    // to know the backend URL in development.
    proxy: {
      '/api': 'https://docchatbotapi.onrender.com',
    },
  },
});
