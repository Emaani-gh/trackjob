import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // Forward every request starting with /api to the Express server.
    // xfwd adds X-Forwarded-Host, so the server knows the page was loaded from port 5173.
    proxy: { '/api': { target: 'http://localhost:3000', xfwd: true } },
  },
});
