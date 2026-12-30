import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { viteSingleFile } from 'vite-plugin-singlefile'

// `--mode preview` produce un solo file HTML, senza service worker, da aprire ovunque.
export default defineConfig(({ mode }) => {
  const singleFile = mode === 'preview'
  return {
    base: './',
    build: { outDir: singleFile ? 'dist-preview' : 'dist' },
    plugins: [
      react(),
      singleFile
        ? viteSingleFile()
        : VitePWA({
            registerType: 'autoUpdate',
            includeAssets: ['apple-touch-icon.png', 'icon.svg'],
            workbox: { globPatterns: ['**/*.{js,css,html,woff2,svg,png}'], maximumFileSizeToCacheInBytes: 4_000_000 },
            manifest: {
              name: 'Noriba',
              short_name: 'Noriba',
              description: 'Giapponese verso il JLPT e inglese verso il C2, per chi parla italiano',
              lang: 'it',
              display: 'standalone',
              start_url: './',
              scope: './',
              background_color: '#111110',
              theme_color: '#111110',
              icons: [
                { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
                { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
                { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
              ],
            },
          }),
    ],
  }
})
