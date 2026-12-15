import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { proxy: { '/data': 'http://127.0.0.1:5050' } },
  build: {
    rollupOptions:{
      input:{studio:'index.html',dashboard:'src/dashboard.ts'},
      preserveEntrySignatures:'strict',
      output:{entryFileNames:entry=>entry.name==='dashboard'?'dashboard.js':'assets/[name]-[hash].js'}
    },
    outDir: 'static/3d',
    target: 'es2020',
    assetsInlineLimit: 4096,
    cssCodeSplit: false,
    chunkSizeWarningLimit: 900,
  },
});
