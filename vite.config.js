import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const siteUrl = (process.env.SITE_URL || process.env.VITE_SITE_URL || 'https://mohandes-wallpost.pages.dev').replace(/\/$/, '')

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'mohandes-site-url',
      transformIndexHtml(html) {
        return html.replaceAll('__SITE_URL__', siteUrl)
      },
    },
  ],
  define: {
    'import.meta.env.VITE_SITE_URL': JSON.stringify(siteUrl),
  },
})
