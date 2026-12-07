import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

export default defineConfig({
  plugins: [react()],
  resolve: {
    dedupe: ['react', 'react-dom', 'react-router', 'react-router-dom'],
    alias: {
      '@base': path.resolve(__dirname, './src/@base'),
      '@app': path.resolve(__dirname, './src/app'),
      '@assets': path.resolve(__dirname, './src/assets'),
    },
    
  },
  server: {
    open: true,
    allowedHosts: [
      'clients-avoiding-diffs-estimate.trycloudflare.com',
      '.trycloudflare.com',
    ],
  },
  build: {
    outDir: 'dist',
  },
})
