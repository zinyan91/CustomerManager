import { configDefaults, defineConfig } from 'vitest/config'
import { allowedNodeEnvironmentFlags } from 'node:process'
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  test: {
    maxWorkers: 6,
    exclude: [...configDefaults.exclude, '**/.tmp/**'],
    execArgv: allowedNodeEnvironmentFlags.has('--no-experimental-webstorage')
      ? ['--no-experimental-webstorage'] : [],
  },
  cacheDir: '.tmp/vite-dev',
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'pdf-ocr-assets',
      apply: 'build',
      generateBundle() {
        for (const [name, path] of Object.entries({
          'vie.traineddata.gz': '@tesseract.js-data/vie/4.0.0_best_int/vie.traineddata.gz',
          'worker.min.js': 'tesseract.js/dist/worker.min.js',
          'worker.min.js.LICENSE.txt': 'tesseract.js/dist/worker.min.js.LICENSE.txt',
          'tesseract-core-lstm.wasm.js': 'tesseract.js-core/tesseract-core-lstm.wasm.js',
          'tesseract-core-simd-lstm.wasm.js': 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
        })) {
          this.emitFile({ type: 'asset', fileName: 'ocr/' + name, source: readFileSync(new URL(import.meta.resolve(path))) })
        }
      },
    },
  ],
  envPrefix: ['VITE_'],
  server: {
    port: 5173,
    watch: {
      ignored: ['**/dist/**', '**/.git/**', '**/docs/**', '**/.agents/**', '**/.tmp/**'],
    },
  },
  optimizeDeps: {
    entries: ['index.html', 'src/**/*.{ts,tsx}'],
    include: [
      'react',
      'react-dom',
      'react-dom/client',
      'react-router',
      'lucide-react',
      '@supabase/supabase-js',
      '@radix-ui/react-dialog',
      '@radix-ui/react-popover',
      '@radix-ui/react-tabs',
      'recharts',
      'xlsx',
    ],
  },
  build: {
    rollupOptions: {
      input: ['index.html', 'src/session.html'],
      output: {
        assetFileNames: asset => asset.names.some(name => name.endsWith('pdf.worker.min.mjs'))
          ? 'assets/pdf-worker-[hash].js'
          : 'assets/[name]-[hash][extname]',
        manualChunks(id) {
          const path = id.replace(/\\/g, '/');
          if (path.includes('/src/data/')) {
            if (path.includes('mdsdv')) {
              return 'data-mdsdv';
            }
            if (path.includes('inventoryTemplates')) {
              return 'data-inventory-templates';
            }
          }
          if (id.includes('node_modules')) {
            if (id.includes('xlsx')) {
              return 'vendor-xlsx';
            }
            if (id.includes('@supabase')) {
              return 'vendor-supabase';
            }
            if (id.includes('react-router') || id.includes('react-dom') || id.includes('/react/')) {
              return 'vendor-react';
            }
            if (id.includes('@radix-ui')) {
              return 'vendor-radix';
            }
            if (id.includes('lucide-react')) {
              return 'vendor-icons';
            }
          }
        },
      },
    },
  },
})
