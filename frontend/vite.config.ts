/// <reference types="vitest/config" />

import path from "path"
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { sitemapPlugin } from './plugins/sitemap'
import { ledgerPlugin } from './plugins/ledger'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    sitemapPlugin({
      origin: "https://seanbearden.com",
      blogDir: path.resolve(__dirname, "../content/blog"),
    }),
    ledgerPlugin({ dir: path.resolve(__dirname, "../content/ledger") }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    reporters: process.env.CI
      ? ['default', ['junit', { suiteName: 'portfolio-frontend' }]]
      : ['default'],
    outputFile: { junit: './test-report.junit.xml' },
    setupFiles: ['./src/test/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov', 'json-summary'],
      reportsDirectory: './coverage',
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.d.ts',
        'src/**/*.{test,spec}.{ts,tsx}',
        'src/main.tsx',
        'src/vite-env.d.ts',
        'src/**/__mocks__/**',
      ],
    },
  },
})
