import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import messMenuHandler from './api/mess-menu.js';

function messMenuDevPlugin() {
  return {
    name: 'campusgrid-mess-menu-dev',
    configureServer(server) {
      server.middlewares.use('/api/mess-menu', async (req, res, next) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          return next();
        }
        await messMenuHandler(req, res);
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), messMenuDevPlugin()],
  build: {
    target: 'esnext',
    rollupOptions: {
      output: {
        manualChunks: {
          recharts: ['recharts'],
          supabase: ['@supabase/supabase-js'],
        },
      },
    },
  },
});
