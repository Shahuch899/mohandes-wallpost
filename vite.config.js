import react from '@vitejs/plugin-react'
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

const siteUrl = (process.env.SITE_URL || process.env.VITE_SITE_URL || 'https://shahoco.pages.dev').replace(/\/$/, '')
const staticRoutes = [
  { path: '/admin', title: 'ورود مدیر | مهندس وال‌پست', description: 'ورود امن مدیر سامانه مهندس وال‌پست.', heading: 'ورود مدیر سامانه', body: 'این مسیر فقط برای مدیر مجاز سامانه در دسترس است.', noindex: true },
  { path: '/services', title: 'خدمات وال‌پست | مهندس وال‌پست', description: 'معرفی خدمات محاسبه، دستیار مهندسی، تحلیل نقشه و بررسی تخصصی وال‌پست.', heading: 'خدمات تخصصی وال‌پست', body: 'محاسبهٔ وال‌پست، گفت‌وگو با دستیار مهندسی، تحلیل مقدماتی نقشه و ثبت درخواست بررسی توسط مهندس.' },
  { path: '/calculator', title: 'محاسبه وال‌پست | مهندس وال‌پست', description: 'محاسبه و برآورد اولیه اجزای وال‌پست با ابزار تخصصی مهندس وال‌پست.', heading: 'محاسبهٔ وال‌پست', body: 'برای برآورد اولیه، اطلاعات دیوارها، ارتفاع طبقه، ضخامت و بازشوها را وارد کنید. نتیجهٔ نهایی باید توسط مهندس بررسی شود.' },
  { path: '/assistant', title: 'دستیار مهندسی وال‌پست | مهندس وال‌پست', description: 'پرسش‌های فنی وال‌پست را با دستیار مهندسی مطرح کنید؛ پاسخ‌ها نیازمند بررسی مهندس مسئول هستند.', heading: 'دستیار مهندسی وال‌پست', body: 'پرسش‌های فنی خود را مطرح کنید. پاسخ هوش مصنوعی راهنمای اولیه است و جایگزین تأیید مهندس مسئول نیست.' },
  { path: '/plan-analysis', title: 'تحلیل نقشه ساختمان | مهندس وال‌پست', description: 'ثبت نقشه برای تحلیل مقدماتی و بررسی مهندسی وال‌پست.', heading: 'تحلیل نقشه با هوش مصنوعی', body: 'نقشهٔ معماری یا سازه را برای بررسی مقدماتی ثبت کنید. نتایج خودکار قطعی نیستند و باید کنترل شوند.', noindex: true },
  { path: '/engineer-request', title: 'درخواست بررسی مهندس | مهندس وال‌پست', description: 'ثبت درخواست بررسی نقشه و برآورد وال‌پست توسط مهندس.', heading: 'درخواست بررسی توسط مهندس', body: 'اطلاعات تماس، توضیحات پروژه و فایل نقشه را ثبت کنید تا درخواست برای بررسی مهندسی ارسال شود.' },
  { path: '/products', title: 'قیمت محصولات و پیش‌فاکتور | مهندس وال‌پست', description: 'مشاهده قیمت محصولات وال‌پست، انتخاب اقلام و ساخت پیش‌فاکتور.', heading: 'قیمت محصولات وال‌پست و پیش‌فاکتور', body: 'محصول موردنظر خود را انتخاب کنید؛ مبلغ نهایی، گزینهٔ ضدزنگ و مالیات بر ارزش افزوده در پیش‌فاکتور محاسبه می‌شود.' },
  { path: '/regulations', title: 'قوانین و ضوابط وال‌پست | مهندس وال‌پست', description: 'راهنمای ضوابط فنی و نکات اجرایی وال‌پست.', heading: 'قوانین و ضوابط وال‌پست', body: 'منابع و نکات فنی وال‌پست را مطالعه کنید و برای تصمیم‌های اجرایی، متن رسمی ضوابط و نظر مهندس مسئول را ملاک قرار دهید.' },
  { path: '/projects', title: 'پروژه‌های مشتریان | مهندس وال‌پست', description: 'مدیریت پروژه‌ها و فایل‌های ثبت‌شده در حساب کاربری.', heading: 'پروژه‌های مشتریان', body: 'برای مشاهده و مدیریت پروژه‌ها وارد حساب کاربری شوید.', noindex: true },
]

export default defineConfig({
  publicDir: '.optimized-public',
  plugins: [
    react(),
    {
      name: 'mohandes-site-assets-and-seo',
      transformIndexHtml(html) {
        return html.replaceAll('__SITE_URL__', siteUrl)
      },
      writeBundle() {
        const dist = resolve('dist')
        const fontSource = resolve('public/fonts/Vazirmatn.woff2.base64')
        const fontTargetDir = resolve(dist, 'fonts')
        mkdirSync(fontTargetDir, { recursive: true })
        const fontBase64 = readFileSync(fontSource, 'utf8').trim()
        writeFileSync(resolve(fontTargetDir, 'Vazirmatn.woff2'), Buffer.from(fontBase64, 'base64'))
        try { rmSync(resolve(dist, 'fonts/Vazirmatn.woff2.base64')) } catch { /* already absent */ }

        for (const file of readdirSync(dist).filter((name) => name.endsWith('.html'))) {
          const filePath = resolve(dist, file)
          writeFileSync(filePath, readFileSync(filePath, 'utf8').replaceAll('__SITE_URL__', siteUrl))
        }

        const rootHtml = readFileSync(resolve(dist, 'index.html'), 'utf8')
        for (const route of staticRoutes) {
          const routeDir = resolve(dist, route.path.slice(1))
          mkdirSync(routeDir, { recursive: true })
          const body = '<main id="seo-fallback" lang="fa" dir="rtl"><h1>' + route.heading + '</h1><p>' + route.body + '</p><p><a href="/">بازگشت به صفحهٔ اصلی مهندس وال‌پست</a></p></main>'
          const page = rootHtml
            .replace(/\s*<link rel="alternate" hreflang=[^>]*>/g, '')
            .replace(/<title>[^<]*<\/title>/, '<title>' + route.title + '</title>')
            .replace(/<meta name="description" content="[^"]*"\s*\/>/, '<meta name="description" content="' + route.description + '" />')
            .replace(/<link rel="canonical" href="[^"]*"\s*\/>/, '<link rel="canonical" href="' + siteUrl + route.path + '" />')
            .replace(/<meta property="og:title" content="[^"]*"\s*\/>/, '<meta property="og:title" content="' + route.title + '" />')
            .replace(/<meta property="og:description" content="[^"]*"\s*\/>/, '<meta property="og:description" content="' + route.description + '" />')
            .replace(/<meta property="og:url" content="[^"]*"\s*\/>/, '<meta property="og:url" content="' + siteUrl + route.path + '" />')
            .replace(/<meta name="twitter:title" content="[^"]*"\s*\/>/, '<meta name="twitter:title" content="' + route.title + '" />')
            .replace(/<meta name="twitter:description" content="[^"]*"\s*\/>/, '<meta name="twitter:description" content="' + route.description + '" />')
            .replace(/<meta name="robots" content="[^"]*"\s*\/>/, '<meta name="robots" content="' + (route.noindex ? 'noindex,nofollow' : 'index,follow') + '" />')
            .replace(/<div id="root">[\s\S]*?<\/div>/, '<div id="root">' + body + '</div>')
          writeFileSync(resolve(routeDir, 'index.html'), page)
        }

        const lastmod = new Date().toISOString().slice(0, 10)
        const sitemapUrls = ['/', '/ar/', '/ku/', ...staticRoutes.filter((route) => !route.noindex).map((route) => route.path)]
        const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
          sitemapUrls.map((path) => '  <url><loc>' + siteUrl + path + '</loc><lastmod>' + lastmod + '</lastmod></url>').join('\n') +
          '\n</urlset>\n'
        const robots = 'User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /admin/\nDisallow: /account\nDisallow: /api\nDisallow: /projects\nDisallow: /plan-analysis\n\nSitemap: ' + siteUrl + '/sitemap.xml\n'
        writeFileSync(resolve(dist, 'sitemap.xml'), sitemap)
        writeFileSync(resolve(dist, 'robots.txt'), robots)
      },
    },
  ],
  define: {
    'import.meta.env.VITE_SITE_URL': JSON.stringify(siteUrl),
  },
})
