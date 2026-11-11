import react from '@vitejs/plugin-react'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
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
      closeBundle() {
        for (const file of readdirSync(resolve('dist')).filter((name) => name.endsWith('.html'))) {
          const filePath = resolve('dist', file)
          writeFileSync(filePath, readFileSync(filePath, 'utf8').replaceAll('__SITE_URL__', siteUrl))
        }
        const lastmod = new Date().toISOString().slice(0, 10)
        const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${siteUrl}/</loc><lastmod>${lastmod}</lastmod></url>\n  <url><loc>${siteUrl}/privacy</loc><lastmod>${lastmod}</lastmod></url>\n  <url><loc>${siteUrl}/terms</loc><lastmod>${lastmod}</lastmod></url>\n</urlset>\n`
        const robots = `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /account\nDisallow: /api\n\nSitemap: ${siteUrl}/sitemap.xml\n`
        writeFileSync(resolve('dist/sitemap.xml'), sitemap)
        writeFileSync(resolve('dist/robots.txt'), robots)
      },
    },
  ],
  define: {
    'import.meta.env.VITE_SITE_URL': JSON.stringify(siteUrl),
  },
})
