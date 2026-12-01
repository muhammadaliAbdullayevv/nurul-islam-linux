import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png', 'sounds/prayer-chime.mp3'],
        manifest: {
          id: '/',
          name: 'Nurul Islam: Namoz va Zikrlar',
          short_name: 'Nurul Islam',
          description: 'O‘zbekiston namoz vaqtlari, Qibla kompasi, Qur’oni Karim, Tahorat va namoz darslari, Elektron tasbeh, Zikrlar, Qazo hisobi va Yaqin masjidlar.',
          theme_color: '#064e3b',
          background_color: '#020617',
          display: 'standalone',
          orientation: 'any',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          globPatterns: ['**/*.{js,css,html,ico,png,webp,svg,woff,woff2,jpg}'],
          globIgnores: ['**/privacy.html'],
          navigateFallbackDenylist: [
            /^\/owner(?:\/|$)/i,
            /^\/api(?:\/|$)/i,
            /^\/privacy\.html$/i,
            /^\/downloads(?:\/|$)/i,
            /^\/linux(?:\/|$)/i,
            /^\/version\.json$/i,
            /^\/\.well-known(?:\/|$)/i,
          ],
          runtimeCaching: [
            {
              urlPattern: /\/data\/.+\.json$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'nurul-islam-static-data-cache',
                expiration: {
                  maxEntries: 200,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /\/books\/.+\.json$/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'nurul-islam-cloud-books-cache',
                expiration: {
                  maxEntries: 120,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /\/sounds\/tajweed\/.+\.mp3$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'nurul-islam-tajweed-audio-cache',
                expiration: {
                  maxEntries: 200,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'vendor-react',
                test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
                priority: 20,
              },
              {
                name: 'vendor-icons',
                test: /[\\/]node_modules[\\/]lucide-react[\\/]/,
                priority: 15,
              },
              {
                name: 'vendor-capacitor',
                test: /[\\/]node_modules[\\/]@capacitor[\\/]/,
                priority: 12,
              },
              {
                name: 'vendor-hls',
                test: /[\\/]node_modules[\\/]hls\.js[\\/]/,
                priority: 11,
              },
            ],
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
