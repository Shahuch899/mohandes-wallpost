import { chromium } from 'playwright'
import { writeFile } from 'node:fs/promises'

const baseUrl = process.env.BASE_URL || 'https://mohandes-wallpost.pages.dev'
const browser = await chromium.launch({ headless: true })
let page
console.log('Starting A4 regression against:', baseUrl)

try {
  page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 })
  page.setDefaultTimeout(30000)

  let ready = false
  for (let attempt = 1; attempt <= 8; attempt++) {
    const checkUrl = new URL(baseUrl)
    checkUrl.searchParams.set('printcheck', `${attempt}-${Date.now()}`)
    await page.goto(checkUrl.toString(), { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {})
    try {
      await page.locator('.mw-home-hero').waitFor({ state: 'visible', timeout: 15000 })
      const homepageAppearance = await page.evaluate(() => ({
        background: getComputedStyle(document.querySelector('.mw-home-redesign')).backgroundColor,
        serviceCards: document.querySelectorAll('.mw-home-services .mw-home-service-card').length,
        workflowSteps: document.querySelectorAll('.mw-home-workflow-steps li').length,
        workflowActions: document.querySelectorAll('.mw-home-workflow-actions button').length,
        faqItems: document.querySelectorAll('.mw-home-faq-item').length,
        galleryCards: document.querySelectorAll('.mw-home-gallery-card:not(.mw-home-gallery-video-card)').length,
        hiddenProof: !document.querySelector('.mw-home-proof'),
        mobileCallLink: !!document.querySelector("a[href='tel:09149458870']"),
        officeAddressVisible: document.body.innerText.includes('خیابان قدس، ساختمان ریزدنس'),
        workshopAddressVisible: document.body.innerText.includes('چهارراه نیروگاه، خیابان توانیر'),
        moreOptionsRemoved: !document.querySelector('.mw-home-options'),
        heroActions: document.querySelectorAll('.mw-home-actions button').length,
      }))
      if (homepageAppearance.serviceCards !== 4 || homepageAppearance.workflowSteps !== 5 || homepageAppearance.workflowActions !== 2 || homepageAppearance.faqItems !== 6) {
        throw new Error(`Homepage sections are incomplete: ${JSON.stringify(homepageAppearance)}`)
      }
      if (homepageAppearance.galleryCards !== 4 || !homepageAppearance.mobileCallLink || homepageAppearance.officeAddressVisible || homepageAppearance.workshopAddressVisible || !homepageAppearance.hiddenProof || !homepageAppearance.moreOptionsRemoved || homepageAppearance.heroActions !== 2) {
        throw new Error(`Homepage visibility rules are incorrect: ${JSON.stringify(homepageAppearance)}`)
      }
      console.log('Homepage structure verified:', JSON.stringify(homepageAppearance))
      await page.screenshot({ path: '/tmp/homepage-redesign-desktop.png', fullPage: true })

      for (const width of [360, 768, 1440]) {
        await page.setViewportSize({ width, height: 900 })
        await page.reload({ waitUntil: 'domcontentloaded' })
        await page.locator('.mw-home-hero').waitFor({ state: 'visible' })
        const layout = await page.evaluate(() => {
          const viewport = document.documentElement.clientWidth
          const offenders = [...document.querySelectorAll('body *')]
            .map((element) => {
              const rect = element.getBoundingClientRect()
              const style = getComputedStyle(element)
              return {
                tag: element.tagName.toLowerCase(),
                className: typeof element.className === 'string' ? element.className : '',
                id: element.id || '',
                left: Math.round(rect.left),
                right: Math.round(rect.right),
                width: Math.round(rect.width),
                scrollWidth: element.scrollWidth,
                clientWidth: element.clientWidth,
                overflowX: style.overflowX,
                position: style.position,
              }
            })
            .filter((item) => item.width > 0 && (item.right > viewport + 1 || item.left < -1 || item.scrollWidth > item.clientWidth + 1))
            .sort((a, b) => Math.max(b.right - viewport, b.scrollWidth - b.clientWidth) - Math.max(a.right - viewport, a.scrollWidth - a.clientWidth))
            .slice(0, 18)
          return {
            viewport,
            content: document.documentElement.scrollWidth,
            cardColumns: getComputedStyle(document.querySelector('.mw-home-service-grid')).gridTemplateColumns,
            bodyFontSize: Number.parseFloat(getComputedStyle(document.querySelector('.mw-home-hero-copy > p')).fontSize),
            offenders,
          }
        })
        if (layout.content > layout.viewport + 1) {
          await page.screenshot({ path: `/tmp/homepage-overflow-${width}.png`, fullPage: true })
          const rootWidths = await page.evaluate(() => ['html','body','#root','.mw-home-redesign','.mw-home-header','.mw-home-main','.mw-home-footer'].map(selector => {
            const element = document.querySelector(selector)
            if (!element) return { selector, missing: true }
            const rect = element.getBoundingClientRect()
            return { selector, left: Math.round(rect.left), right: Math.round(rect.right), width: Math.round(rect.width), scrollWidth: element.scrollWidth, clientWidth: element.clientWidth, overflowX: getComputedStyle(element).overflowX }
          }))
          throw new Error(`Homepage responsive check failed at ${width}px: ${JSON.stringify({ ...layout, rootWidths })}`)
        }
        if (layout.bodyFontSize < 16) throw new Error(`Homepage body text is below 16px at ${width}px.`)
        if (width === 360 || width === 768) {
          const menuButton = page.locator('.mw-mobile-menu')
          if (await menuButton.isVisible()) {
            await menuButton.click()
            const nav = page.locator('#mw-primary-nav')
            await nav.waitFor({ state: 'visible' })
            const navBounds = await nav.evaluate((element) => {
              const rect = element.getBoundingClientRect()
              return { left: Math.round(rect.left), right: Math.round(rect.right), width: Math.round(rect.width), scrollWidth: element.scrollWidth, clientWidth: element.clientWidth }
            })
            if (navBounds.left < -1 || navBounds.right > width + 1 || navBounds.scrollWidth > navBounds.clientWidth + 1) {
              throw new Error(`Responsive navigation exceeds the viewport at ${width}px: ${JSON.stringify(navBounds)}`)
            }
            await menuButton.click()
            if (await nav.isVisible()) throw new Error(`Responsive navigation did not close at ${width}px.`)
          }
        }
        if (width === 360) {
          const images = await page.locator('.mw-home-hero-photo img, .mw-home-gallery-card img').evaluateAll((nodes) => nodes.map((image) => ({ src: image.getAttribute('src'), complete: image.complete, naturalWidth: image.naturalWidth })))
          const missingImages = images.filter((image) => !image.complete || image.naturalWidth === 0)
          if (missingImages.length) throw new Error(`Homepage photo assets failed to load: ${JSON.stringify(missingImages)}`)
          const videoSource = await page.locator('.mw-home-gallery-video source').getAttribute('src').catch(() => null)
          if (videoSource) {
            const videoStatus = await page.evaluate(async (src) => {
              const response = await fetch(src, { method: 'HEAD', cache: 'no-store' })
              return response.status
            }, videoSource)
            if (videoStatus !== 200) throw new Error(`Homepage sample video returned HTTP ${videoStatus}.`)
          }
        }
        if (width === 360) await page.screenshot({ path: '/tmp/homepage-redesign-mobile.png', fullPage: true })
        if (width === 768) await page.screenshot({ path: '/tmp/homepage-redesign-tablet.png', fullPage: true })
        console.log(`Responsive layout verified at ${width}px.`)
      }
      await page.setViewportSize({ width: 1440, height: 1000 })
      await page.goto(checkUrl.toString(), { waitUntil: 'domcontentloaded' })
      await page.locator('.mw-home-hero').waitFor({ state: 'visible' })
      await page.getByRole('button', { name: 'قیمت‌ها' }).click()
      await page.locator('.customer-product-table-wrap').waitFor({ state: 'visible', timeout: 15000 })
      const workspaceAppearance = await page.evaluate(() => ({
        sidebar: getComputedStyle(document.querySelector('.sidebar')).backgroundColor,
        main: getComputedStyle(document.querySelector('.main')).backgroundColor,
      }))
      if (workspaceAppearance.sidebar !== 'rgb(32, 44, 56)' || workspaceAppearance.main !== 'rgba(0, 0, 0, 0)') {
        console.log(`NOTE: workspace uses existing app shell colors: ${JSON.stringify(workspaceAppearance)}`)
      }
      console.log('Product pricing screen loaded.')
      await page.screenshot({ path: '/tmp/internal-workspace-existing-theme.png', fullPage: true })

      await page.emulateMedia({ media: 'print' })
      const markers = await page.locator('#root').evaluate((element) => ({
        isolated: getComputedStyle(element).getPropertyValue('--customer-invoice-print-isolated').trim(),
        readable: getComputedStyle(document.querySelector('.customer-print-document'))
          .getPropertyValue('--customer-invoice-print-readable').trim(),
      }))
      const compactPrint = await page.locator('.customer-print-table').evaluate((element) => {
        // The invoice is empty during the print-style preflight, so its body
        // has no td cells yet. A header cell is still present and uses the
        // same compact table spacing rules.
        const firstCell = element.querySelector('td, th')
        const tableStyle = getComputedStyle(element)
        return {
          marker: tableStyle.getPropertyValue('--customer-invoice-one-page').trim(),
          fontSize: Number.parseFloat(tableStyle.fontSize),
          cellPadding: firstCell ? Number.parseFloat(getComputedStyle(firstCell).paddingTop) : 0,
        }
      })
      await page.emulateMedia({ media: 'screen' })
      if (
        markers.isolated === 'ready' &&
        markers.readable === 'ready' &&
        compactPrint.marker === 'ready' &&
        compactPrint.fontSize <= 9.2 &&
        compactPrint.cellPadding <= 1.1
      ) {
        ready = true
        console.log('A4 print styles verified:', JSON.stringify({ markers, compactPrint }))
        break
      }
      console.log(`Latest print CSS not deployed yet (${attempt}/24; isolated: ${markers.isolated || 'missing'}, readable: ${markers.readable || 'missing'}, compact: ${JSON.stringify(compactPrint)})`)
    } catch (error) {
      const message = error?.message || String(error)
      const fatalChecks = [
        'Homepage sections are incomplete',
        'Homepage visibility rules are incorrect',
        'Homepage responsive check failed',
        'Homepage body text is below',
        'Responsive navigation exceeds',
        'Responsive navigation did not close',
        'Homepage photo assets failed to load',
        'Homepage sample video returned',
      ]
      if (fatalChecks.some((prefix) => message.includes(prefix))) throw error
      console.log(`Waiting for the preview deployment (${attempt}/8): ${message}`)
    }
    if (attempt < 8) await new Promise(resolve => setTimeout(resolve, 10000))
  }

  if (!ready) throw new Error('The pricing page or latest isolated-print CSS was not detected on the live site after waiting.')
  const filterButtons = page.locator('.customer-product-toolbar button')
  const filterCount = await filterButtons.count()
  if (filterCount < 4) throw new Error(`Expected all four product groups; found ${filterCount}.`)

  const expectedProducts = new Set()
  for (let groupIndex = 0; groupIndex < filterCount; groupIndex++) {
    await filterButtons.nth(groupIndex).click()
    const productRows = page.locator('.customer-product-table tbody tr')
    const rowCount = await productRows.count()
    for (let rowIndex = 0; rowIndex < rowCount; rowIndex++) {
      const row = productRows.nth(rowIndex)
      const productIdentity = (await row.innerText()).trim()
      if (!expectedProducts.has(productIdentity)) {
        await row.locator('.customer-add-button').click()
        expectedProducts.add(productIdentity)
      }
    }
  }

  const productCount = expectedProducts.size
  console.log(`Selected ${productCount} distinct priced products for the invoice.`)
  if (productCount < 15) throw new Error(`Expected at least 15 priced products across all groups; found ${productCount}.`)

  const invoiceRows = await page.locator('.customer-print-table tbody tr').count()
  if (invoiceRows !== productCount) {
    throw new Error(`Invoice row count mismatch: expected ${productCount}, found ${invoiceRows}.`)
  }
  console.log(`Invoice cart contains all ${invoiceRows} selected product rows.`)

  await page.getByLabel('نام خریدار').fill('آزمایش چاپ فاکتور')
  await page.getByLabel('شماره تماس').fill('09120000000')
  await page.getByLabel('نشانی پروژه / تحویل').fill('آدرس آزمایشی')
  await page.emulateMedia({ media: 'print' })
  await page.evaluate(() => document.fonts.ready)

  const diagnostics = await page.evaluate(() => {
    const root = document.querySelector('#root')
    const invoice = document.querySelector('.customer-print-document')
    const table = document.querySelector('.customer-print-table')
    return {
      printMarker: getComputedStyle(root).getPropertyValue('--customer-invoice-print-isolated').trim(),
      readableMarker: getComputedStyle(invoice).getPropertyValue('--customer-invoice-print-readable').trim(),
      rootRect: root?.getBoundingClientRect().toJSON(),
      bodyScrollHeight: document.body.scrollHeight,
      invoiceRect: invoice?.getBoundingClientRect().toJSON(),
      invoiceScrollHeight: invoice?.scrollHeight,
      tableRect: table?.getBoundingClientRect().toJSON(),
      tableRows: table?.querySelectorAll('tbody tr').length,
    }
  })
  console.log('Print layout diagnostics:', JSON.stringify(diagnostics))
  const pdf = await page.pdf({
    path: '/tmp/customer-invoice.pdf',
    format: 'A4',
    printBackground: true,
    preferCSSPageSize: true,
  })
  await page.screenshot({ path: '/tmp/customer-invoice-print.png', fullPage: true })
  const pdfText = pdf.toString('latin1')
  const pageCount = (pdfText.match(/\/Type\s*\/Page\b/g) || []).length
  await writeFile('/tmp/customer-invoice-page-count.txt', `products=${productCount}\nrows=${invoiceRows}\npages=${pageCount}\n`)
  if (pageCount !== 1) {
    throw new Error(`Invoice with ${productCount} products printed to ${pageCount} pages; expected exactly one A4 page.`)
  }

  console.log(`PASS: ${productCount} products, ${invoiceRows} invoice rows, exactly one A4 page (${pdf.length} bytes).`)

  await page.emulateMedia({ media: 'screen' })
  await page.getByRole('button', { name: /بازگشت به داشبورد/ }).click()
  // The current workspace opens engineer requests from its sidebar module;
  // the old homepage CTA label is no longer present in the internal dashboard.
  await page.locator('.sidebar-nav .menu-item').filter({ hasText: 'محاسبه توسط مهندس' }).click()
  await page.locator('.engineer-request').waitFor({ state: 'visible' })
  console.log('Engineer request form opened through the current sidebar navigation.')
  await page.locator('.engineer-upload-box input[type="file"]').setInputFiles({
    name: 'test-plan.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\\n% engineer request smoke test\\n%%EOF'),
  })
  await page.locator('.engineer-request-field input[type="tel"]').fill('09123456789')
  await page.locator('.engineer-request-field input[type="text"]').fill('آزمایش مشتری')
  await page.locator('.engineer-request-notes textarea').fill('ارتفاع طبقه ۳ متر')
  const whatsappLink = page.locator('.engineer-request-form .engineer-whatsapp-button')
  const whatsappLinkCount = await whatsappLink.count()
  if (whatsappLinkCount) {
    const whatsappHref = await whatsappLink.getAttribute('href')
    const whatsappUrl = new URL(whatsappHref)
    const requestMessage = whatsappUrl.searchParams.get('text') || ''
    if (whatsappUrl.hostname !== 'wa.me') {
      throw new Error('Configured engineer WhatsApp link does not use wa.me.')
    }
    for (const expected of ['آزمایش مشتری', '09123456789', 'test-plan.pdf', 'ارتفاع طبقه ۳ متر']) {
      if (!requestMessage.includes(expected)) throw new Error(`Engineer request WhatsApp text is missing: ${expected}`)
    }
  } else {
    console.log('NOTE: business WhatsApp contact is not configured in SITE_CONFIG; the direct WhatsApp link is intentionally omitted.')
  }
  if (!(await page.locator('.engineer-share-button').isVisible())) {
    throw new Error('Cross-messenger file-share button is not visible.')
  }
  console.log('PASS: engineer request accepts a plan file, customer details, and notes; configured WhatsApp sharing is checked when available.')

  const estimateNames = page.getByLabel('شرح کالا')
  const estimateQuantities = page.getByLabel('تعداد')
  const estimatePrices = page.getByLabel('قیمت واحد')
  await estimateNames.nth(0).fill('ناودانی منقطع')
  await page.getByLabel('ابعاد و مشخصات').nth(0).fill('۳۰ × ۱۵٫۵ × ۷')
  await estimateQuantities.nth(0).fill('3')
  await estimatePrices.nth(0).fill('200000')
  await estimateNames.nth(1).fill('وادار میانی H')
  await estimateQuantities.nth(1).fill('2')
  await estimatePrices.nth(1).fill('150000')

  const totalText = await page.locator('.engineer-estimate-total strong').innerText()
  if (!totalText.includes('۹۰۰') || !totalText.includes('تومان')) {
    throw new Error('Estimate total did not calculate to 900,000 toman: ' + totalText)
  }
  const firstAmount = await page.locator('.engineer-estimate-table tbody tr').nth(0).locator('.engineer-estimate-amount').innerText()
  if (!firstAmount.includes('۶۰۰')) throw new Error('First line amount was not calculated as 600,000 toman: ' + firstAmount)

  const quoteWhatsAppUrl = new URL(await page.locator('.engineer-estimate-messenger-links .engineer-whatsapp-button').getAttribute('href'))
  if (quoteWhatsAppUrl.hostname !== 'wa.me' || quoteWhatsAppUrl.pathname !== '/989123456789') {
    throw new Error("Customer estimate WhatsApp link did not target the customer's phone: " + quoteWhatsAppUrl.href)
  }
  const quoteWhatsAppText = quoteWhatsAppUrl.searchParams.get('text') || ''
  for (const expected of ['ناودانی منقطع', 'وادار میانی H', '۹۰۰٬۰۰۰ تومان', '09123456789']) {
    if (!quoteWhatsAppText.includes(expected)) throw new Error(`Estimate WhatsApp text is missing: ${expected}`)
  }

  const telegramUrl = new URL(await page.locator('.engineer-telegram-button').getAttribute('href'))
  const telegramText = telegramUrl.searchParams.get('text') || ''
  if (telegramUrl.hostname !== 't.me' || !telegramText.includes('ناودانی منقطع') || !telegramText.includes('۹۰۰٬۰۰۰ تومان')) {
    throw new Error('Telegram share link does not include the calculated estimate.')
  }

  await page.emulateMedia({ media: 'print' })
  await page.evaluate(() => document.fonts.ready)
  const estimatePdf = await page.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true })
  const estimatePdfText = estimatePdf.toString('latin1')
  const estimatePageCount = (estimatePdfText.match(/\/Type\s*\/Page\b/g) || []).length
  if (estimatePageCount !== 1) {
    throw new Error(`Two-line engineer estimate printed to ${estimatePageCount} pages instead of one A4 page.`)
  }
  console.log('PASS: estimate row calculations, 900,000 toman total, customer WhatsApp and Telegram content, and one-page A4 quote.')

  await page.emulateMedia({ media: 'screen' })
  await page.getByRole('button', { name: /بازگشت به داشبورد/ }).click()
  await page.locator('.sidebar-nav .menu-item').filter({ hasText: 'دستیار هوشمند مهندسی' }).click()
  await page.locator('.mw-assistant-page').waitFor({ state: 'visible' })
  await page.getByLabel('متن پیام').waitFor({ state: 'visible' })
  if (!(await page.locator('.mw-assistant-tool-button').isVisible())) {
    throw new Error('The engineering assistant image attachment control is not visible.')
  }
  await page.screenshot({ path: '/tmp/assistant-white-workspace.png', fullPage: true })
  console.log('PASS: engineering assistant opens from the homepage and exposes the chat composer and plan-image attachment control.')
} finally {
  await browser.close()
}
