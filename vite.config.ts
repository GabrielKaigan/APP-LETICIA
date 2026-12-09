import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

const demo = process.env.VITE_DEMO === '1'

export default defineConfig({
  base: demo ? './' : '/',
  build: demo ? { outDir: 'dist-demo' } : {},
  plugins: [
    react(),
    VitePWA({
      disable: demo,
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'avatars/*'],
      manifest: {
        name: 'App da Leticia',
        short_name: 'Leticia',
        description: 'Cursos, currículo, agenda e chat',
        lang: 'pt-BR',
        theme_color: '#ff7a59',
        background_color: '#fff8f2',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallback: '/index.html',
        runtimeCaching: [],
      },
    }),
  ],
})
