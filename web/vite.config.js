import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  base: '/',
  plugins: [
    react(),
    tailwindcss(),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('/react-dom/') || id.includes('\\react-dom\\') ||
              id.includes('/react-router') || id.includes('\\react-router') ||
              id.includes('/react/') || id.includes('\\react\\')) {
            return 'vendor-react'
          }
          if (id.includes('/recharts/') || id.includes('\\recharts\\') ||
              id.includes('/d3-') || id.includes('\\d3-') ||
              id.includes('/victory-vendor/') || id.includes('\\victory-vendor\\')) {
            return 'vendor-recharts'
          }
          if (id.includes('/jspdf/') || id.includes('\\jspdf\\') ||
              id.includes('/html2canvas/') || id.includes('\\html2canvas\\') ||
              id.includes('/react-to-print/') || id.includes('\\react-to-print\\')) {
            return 'vendor-pdf'
          }
          if (id.includes('/@supabase/') || id.includes('\\@supabase\\')) {
            return 'vendor-supabase'
          }
        },
      },
    },
  },
})
