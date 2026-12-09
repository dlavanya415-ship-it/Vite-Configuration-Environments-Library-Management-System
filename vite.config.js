import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig(({ mode }) => {
  const isProduction = mode === 'production';

  return {
    plugins: [
      // Copies src/assets into dist/ only when referenced unbundled paths exist
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error) {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],

    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
        '@config': path.resolve(__dirname, 'src/config'),
        '@services': path.resolve(__dirname, 'src/services'),
        '@utils': path.resolve(__dirname, 'src/utils'),
        '@assets': path.resolve(__dirname, 'src/assets'),
      },
    },

    build: {
      target: 'es2022',
      // Mode-aware compilation: unreadable compact bundles in production, unminified in dev
      minify: isProduction ? 'esbuild' : false,
      // Emit inline/external sourcemaps in development for diagnostics; suppress in production
      sourcemap: isProduction ? false : true,
      // Inline assets smaller than 4 KiB as data URIs; emit larger assets as hashed files
      assetsInlineLimit: 4096,
      chunkSizeWarningLimit: 500,
      rollupOptions: {
        output: {
          // Deterministic hashed output filenames for long-term HTTP caching
          entryFileNames: 'assets/js/[name]-[hash].js',
          chunkFileNames: 'assets/js/[name]-[hash].js',
          assetFileNames: (assetInfo) => {
            const name = assetInfo.names?.[0] || assetInfo.name || '';
            if (name.endsWith('.css')) {
              return 'assets/css/[name]-[hash][extname]';
            }
            if (/\.(svg|png|jpe?g|webp|avif|gif|woff2?)$/i.test(name)) {
              return 'assets/media/[name]-[hash][extname]';
            }
            return 'assets/[name]-[hash][extname]';
          },
          // Split application layers into cacheable chunks
          manualChunks(id) {
            if (id.includes('node_modules')) {
              return 'vendor';
            }
            if (id.includes('/src/config/') || id.includes('/src/utils/')) {
              return 'library-core';
            }
            if (id.includes('/src/services/')) {
              return 'catalog-services';
            }
            return undefined;
          },
        },
      },
    },

    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },

    test: {
      environment: 'jsdom',
      include: ['tests/**/*.test.js'],
      clearMocks: true,
      restoreMocks: true,
    },
  };
});
