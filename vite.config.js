import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // These Supabase publishable values use Next.js-style names.
  // They are public by design, so expose this prefix to Vite client code too.
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
  optimizeDeps: {
    // Eager optimization of the ProseMirror graph can freeze esbuild on macOS.
    // Modern ESM dependencies can be served directly during development.
    noDiscovery: true,
  },
  build: {
    rollupOptions: {
      maxParallelFileOps: 100,
    },
  },
  server: {
    host: '127.0.0.1',
    port: 3000,
    strictPort: true,
    proxy: { '/api': 'http://127.0.0.1:3001' },
  },
});
