import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const baseUrl = process.env.BASE_URL || 'https://mohandes-wallpost.pages.dev'
const browser = await chromium.launch({ headless: true })

function moneyValue(value) {
  const digitMap = { '۰':'0','۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9','٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9' }
  return Number(String(value || '').replace(/[۰-۹٠-٩]/g, (digit) => digitMap[digit]).replace(/[^0-9]/g, '') || 0)
}

try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
  })
  page.setDefaultTimeout(25000)
  await page.addInitScript(() => {
    const originalFillText = CanvasRenderingContext2D.prototype.fillText
    window.__mwInvoicePdfTextPositions = []
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y, ...rest) {
      if (String(text).startsWith('تاریخ:') || ['ردیف', 'شرح کالا / مشخصات', 'مقدار', 'واحد', 'قیمت واحد', 'تخفیف', 'جمع', 'مشخصات فاکتور', 'مشخصات خریدار', 'خلاصه مبالغ', 'توضیحات', 'تأیید سفارش / تحویل', 'امضای فروشنده', 'امضای خریدار'].includes(String(text))) {
        window.__mwInvoicePdfTextPositions.push({ text: String(text), x, y })
      }
      return originalFillText.call(this, text, x, y, ...rest)
    }
  })
  const pageErrors = []
  const consoleErrors = []
  const historicalInvoice = {
    id: 'archive-history-001', invoiceNo: 'WP-OLD-1405-001',
    date: '2026-11-20T08:00:00.000Z', updatedAt: '2026-11-20T08:00:00.000Z',
    source: 'personal-app', status: 'issued', buyerName: 'مشتری قدیمی آزمایشی',
    buyerPhone: '09121111111', buyerAddress: 'آدرس آزمایش', buyerNotes: '',
    antiRust: false, vat: false, steelRateEnabled: false, steelRatePerKg: 185000,
    selected: {
      'interrupted-10-20': { quantity: 2, basePrice: 123000, rustPrice: 138000, discount: 0 },
      'legacy-retired-product': { quantity: 1, basePrice: 50000, rustPrice: 60000, discount: 0 },
    },
    items: [
      { id: 'interrupted-10-20', name: 'ناودانی با شرح قدیمی', dimensions: 'ابعاد ثبت‌شده در پیش‌فاکتور قبلی', unit: 'عدد', quantity: 2, unitPrice: 123000, basePrice: 123000, rustPrice: 138000, discount: 0, lineTotal: 246000 },
      { id: 'legacy-retired-product', name: 'کالای قدیمی خارج از فهرست', dimensions: 'مشخصات ثبت‌شده قدیمی', unit: 'عدد', quantity: 1, unitPrice: 50000, basePrice: 50000, rustPrice: 60000, discount: 0, lineTotal: 50000 },
    ],
    total: 296000, payments: [],
  }
  const rateLockedInvoice = {
    id: 'archive-rate-locked-001', invoiceNo: 'WP-OLD-RATE-002',
    date: '2026-11-19T08:00:00.000Z', updatedAt: '2026-11-19T08:00:00.000Z',
    source: 'personal-app', status: 'issued', buyerName: 'مشتری با نرخ ورق ذخیره‌شده',
    buyerPhone: '09123333333', buyerAddress: 'آدرس پروژه دوم', buyerNotes: '',
    antiRust: false, vat: false, steelRateEnabled: true, steelRatePerKg: 185000,
    selected: { 'interrupted-10-20': { quantity: 1, basePrice: 120000, rustPrice: 140000, discount: 0 } },
    items: [{ id: 'interrupted-10-20', name: 'ناودانی منقطع 20 سانتی‌متر', dimensions: '20 × 10.5 × 7 سانتی‌متر', unit: 'عدد', quantity: 1, unitPrice: 123456, basePrice: 120000, rustPrice: 140000, discount: 0, lineTotal: 123456 }],
    total: 123456, payments: [],
  }
  let mockInvoices = [historicalInvoice, rateLockedInvoice]
  const mockDeletedInvoiceIds = new Set()
  await page.route('**/api/admin/invoices**', async (route) => {
    const request = route.request()
    if (request.method() === 'GET') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, invoices: mockInvoices, deletedIds: [...mockDeletedInvoiceIds], count: mockInvoices.length, limit: 500, offset: 0 }) })
      return
    }
    if (request.method() === 'POST') {
      const payload = JSON.parse(request.postData() || '{}')
      if (mockDeletedInvoiceIds.has(String(payload.invoice?.id))) {
        await route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ ok: false, message: 'deleted' }) })
        return
      }
      if (payload.invoice) {
        const index = mockInvoices.findIndex((record) => record.id === payload.invoice.id)
        if (index >= 0) mockInvoices[index] = payload.invoice
        else mockInvoices.unshift(payload.invoice)
      }
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, invoice: payload.invoice || historicalInvoice }) })
      return
    }
    if (request.method() === 'DELETE') {
      const payload = JSON.parse(request.postData() || '{}')
      const id = String(payload.id || '')
      mockDeletedInvoiceIds.add(id)
      mockInvoices = mockInvoices.filter((record) => record.id !== id)
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, id }) })
      return
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) })
  })
  const failedRequests = []
  const apiRequests = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()) })
  page.on('requestfailed', (request) => failedRequests.push(request.url() + ' :: ' + request.failure()?.errorText))
  page.on('response', (item) => {
    if (new URL(item.url()).pathname.startsWith('/invoice-app/')) {
      console.log('Invoice app response:', item.status(), item.url())
    }
  })
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/')) apiRequests.push(request.url())
  })

  const url = new URL('/invoice-app/', baseUrl)
  url.searchParams.set('test', String(Date.now()))
  const response = await page.goto(url.toString(), { waitUntil: 'load', timeout: 45000 })
  assert.equal(response?.status(), 200, 'Standalone invoice app must return HTTP 200')
  await page.waitForTimeout(1200)
  const initialDiagnostics = await page.evaluate(() => ({
    title: document.title,
    url: location.href,
    bodyText: (document.body?.innerText || '').slice(0, 900),
    hasCatalog: Boolean(document.querySelector('#catalog-list')),
    appScripts: [...document.scripts].map((script) => script.src || 'inline'),
    rowCount: document.querySelectorAll('#catalog-list .product-row').length,
  }))
  console.log('Initial invoice app diagnostics:', JSON.stringify(initialDiagnostics))
  console.log('Initial browser errors:', JSON.stringify({ pageErrors, consoleErrors, failedRequests }))
  assert.ok(initialDiagnostics.hasCatalog && initialDiagnostics.rowCount > 0, 'Standalone app JavaScript must initialize its product catalogue')
  assert.equal(await page.locator('#catalog-list .product-row').count(), 6, 'Each wall-size group must have six matching products')

  const groupCounts = {}
  for (const group of ['10', '15', '20', 'connections']) {
    await page.locator('[data-group="' + group + '"]').click()
    groupCounts[group] = await page.locator('#catalog-list .product-row').count()
  }
  assert.deepEqual(groupCounts, { '10': 6, '15': 6, '20': 6, connections: 9 }, 'Offline app must contain all 27 catalogue products')

  await page.locator('[data-group="10"]').click()
  const priceSelector = '[data-product="interrupted-10-20"] [data-inline-price]'
  const originalPrice = Number(await page.locator(priceSelector).inputValue())
  assert.equal(await page.locator('#open-prices').count(), 0, 'The separate price editor button must not be visible in the product section')
  assert.equal(await page.locator('#price-management-card').isVisible(), true, 'Price backup controls must be available in the daily app')
  assert.equal(await page.locator('#price-manager summary').isVisible(), true, 'Price management accordion must be visible')
  await page.locator('#price-manager summary').click()
  assert.equal(await page.locator('#export-prices').isVisible(), true, 'Price backup export must be accessible')
  assert.equal(await page.locator('#import-prices').isVisible(), true, 'Price backup import must be accessible')
  const priceBackupDownloadPromise = page.waitForEvent('download')
  await page.locator('#export-prices').click()
  const priceBackupDownload = await priceBackupDownloadPromise
  assert.equal(priceBackupDownload.suggestedFilename(), 'mohandes-wallpost-prices-backup.json', 'Price backup must download with a clear filename')
  await page.locator('#price-manager summary').click()
  const basePriceInput = page.locator(priceSelector)
  await basePriceInput.fill('250000')
  await basePriceInput.press('Tab')
  await page.waitForFunction(() => document.querySelector('[data-product="interrupted-10-20"] [data-inline-price]')?.value === '250000')
  const savedInlinePrices = await page.evaluate(() => JSON.parse(localStorage.getItem('mw_offline_quote_prices_v1') || '{}'))
  const rustPrice = Number(savedInlinePrices['interrupted-10-20']?.rust)
  assert.ok(rustPrice >= 250000, 'Editing the base price must retain the anti-rust surcharge')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.locator('#catalog-list .product-row').first().waitFor()
  assert.equal(Number(await page.locator(priceSelector).inputValue()), 250000, 'Custom product price must persist after refresh')
  assert.notEqual(originalPrice, Number(await page.locator(priceSelector).inputValue()))

  const productRow = page.locator('[data-product="interrupted-10-20"]')
  await productRow.locator('input[data-qty]').fill('3')
  await productRow.locator('button[data-add]').click()
  const invoiceRow = page.locator('[data-invoice-item="interrupted-10-20"]')
  await invoiceRow.waitFor()
  assert.equal(await invoiceRow.locator('[data-item-qty]').inputValue(), '3', 'Invoice must use the entered quantity')
  assert.equal(moneyValue(await invoiceRow.locator('.item-fields label:nth-child(2) strong').innerText()), 250000, 'A live draft must use the current product price, not an older price snapshot')
  await page.locator(priceSelector).fill('255000')
  await page.locator(priceSelector).press('Tab')
  assert.equal(moneyValue(await invoiceRow.locator('.item-fields label:nth-child(2) strong').innerText()), 255000, 'Editing a product price after adding it must update the selected invoice item immediately')
  await page.locator(priceSelector).fill('250000')
  await page.locator(priceSelector).press('Tab')
  assert.equal(moneyValue(await invoiceRow.locator('.item-fields label:nth-child(2) strong').innerText()), 250000, 'Restoring the manual product price must update the selected invoice item')

  await invoiceRow.locator('[data-discount]').fill('10000')
  await invoiceRow.locator('[data-discount]').press('Tab')
  assert.equal(moneyValue(await invoiceRow.locator('.item-total').innerText()), 740000, 'Per-item total must subtract the entered line discount')
  await invoiceRow.locator('[data-discount]').fill('0')
  await invoiceRow.locator('[data-discount]').press('Tab')

  await page.locator('#buyer-fields summary').click()
  await page.locator('#buyer-name').fill('آزمایش پیش‌فاکتور آفلاین')
  await page.locator('#buyer-phone').fill('09120000000')
  await page.locator('#buyer-address').fill('نشانی آزمایشی')
  const beforeVatValues = await page.locator('#totals strong').allTextContents()
  assert.equal(beforeVatValues.length, 5, 'Offline invoice summary must show subtotal, discount, taxable base, VAT and payable total')
  const beforeTaxable = moneyValue(beforeVatValues[2])
  const beforePayable = moneyValue(beforeVatValues[4])
  assert.equal(moneyValue(beforeVatValues[3]), 0, 'Offline VAT must start at zero')
  assert.equal(beforePayable, beforeTaxable, 'Offline payable total must equal discounted base while VAT is off')
  await page.locator('#vat').check()
  const afterVatValues = await page.locator('#totals strong').allTextContents()
  const expectedVat = Math.round(beforeTaxable * 0.10)
  assert.equal(moneyValue(afterVatValues[3]), expectedVat, 'Offline VAT amount must equal 10% of the discounted base')
  assert.equal(moneyValue(afterVatValues[4]), beforePayable + expectedVat, 'Offline payable total must increase by the VAT amount')
  await page.locator('#vat-rate').fill('15')
  await page.locator('#vat-rate').press('Tab')
  const customVatValues = await page.locator('#totals strong').allTextContents()
  assert.equal(moneyValue(customVatValues[3]), Math.round(beforeTaxable * 0.15), 'A changed VAT percentage must immediately recalculate tax')
  assert.equal(moneyValue(customVatValues[4]), beforePayable + Math.round(beforeTaxable * 0.15), 'A changed VAT percentage must update payable total')
  assert.ok((await page.locator('#totals').innerText()).includes('مالیات بر ارزش افزوده (۱۵٪)'), 'The selected VAT percentage must be displayed')
  await page.locator('#vat-rate').fill('10')
  await page.locator('#vat-rate').press('Tab')
  await page.locator('#anti-rust').check()
  const afterRustValues = await page.locator('#totals strong').allTextContents()
  assert.equal(moneyValue(afterRustValues[3]), Math.round(moneyValue(afterRustValues[2]) * 0.10), 'Offline VAT must recalculate after anti-rust changes item prices')
  assert.equal(moneyValue(afterRustValues[4]), moneyValue(afterRustValues[2]) + moneyValue(afterRustValues[3]), 'Offline total must equal taxable base plus VAT after anti-rust')
  const rustUnitText = await invoiceRow.locator('.item-fields label:nth-child(2) strong').innerText()
  const rustUnit = Number(rustUnitText.replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit))).replace(/[^\d]/g, ''))
  assert.ok(rustUnit >= 250000, 'Invoice must use the edited anti-rust unit price')
  const totalsText = await page.locator('#totals').innerText()
  assert.ok(totalsText.includes('مالیات بر ارزش افزوده (۱۰٪)'), 'VAT must be separately displayed when enabled')
  assert.ok(totalsText.includes('مبلغ قابل پرداخت'), 'Final payable amount must be displayed')

  // A manually entered sheet rate must recalculate weighted sheet products,
  // even when a product has an older manual unit-price override.
  await page.locator('#steel-rate-enabled').check()
  await page.locator('#steel-rate').fill('200000')
  await page.locator('#steel-rate').press('Tab')
  await page.locator('#anti-rust').uncheck()
  const expectedSheetBase = Math.round((0.785 * 200000 * 1.015 * 1.30) / 1000) * 1000
  assert.equal(moneyValue(await invoiceRow.locator('.item-fields label:nth-child(2) strong').innerText()), expectedSheetBase, 'Manual sheet rate must override stale product-price overrides for sheet products')
  await page.locator('#anti-rust').check()
  const expectedSheetRust = Math.round((0.785 * 215000 * 1.015 * 1.30) / 1000) * 1000
  assert.equal(moneyValue(await invoiceRow.locator('.item-fields label:nth-child(2) strong').innerText()), expectedSheetRust, 'Anti-rust surcharge must apply on top of the manual sheet rate')
  const sheetRateTotals = await page.locator('#totals strong').allTextContents()
  assert.equal(moneyValue(sheetRateTotals[3]), Math.round(moneyValue(sheetRateTotals[2]) * 0.10), 'VAT must recalculate on the final anti-rust sheet-rate subtotal')
  await page.locator('#steel-rate-enabled').uncheck()
  assert.equal(moneyValue(await invoiceRow.locator('.item-fields label:nth-child(2) strong').innerText()), 265000, 'Disabling manual sheet rate must restore the saved per-product anti-rust price')

  await page.locator('#preview-invoice').click()
  assert.equal(await page.locator('#invoice-preview').isVisible(), true, 'Preview must open before printing or sharing')
  assert.ok((await page.locator('#preview-document').innerText()).includes('آزمایش پیش‌فاکتور آفلاین'), 'Preview must show the current buyer')
  await page.locator('#close-preview').click()
  assert.equal(await page.locator('#invoice-preview').isVisible(), false, 'Preview close button must close the preview')
  await page.locator('#buyer-notes').fill('آزمون چاپ پیش‌فاکتور')
  await page.evaluate(() => {
    window.__sharedPayload = null
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: (payload) => Boolean(payload?.files?.some((file) => file.type === 'application/pdf')) })
    Object.defineProperty(navigator, 'share', { configurable: true, value: async (payload) => { window.__sharedPayload = payload } })
  })
  await page.locator('#share-invoice').click()
  try {
    await page.waitForFunction(() => Boolean(window.__sharedPayload) || window.__mwInvoicePdfDebug?.stage === 'failed', null, { timeout: 35000 })
  } catch (error) {
    const diagnosis = await page.evaluate(() => ({ stage: window.__mwInvoicePdfDebug, status: document.querySelector('#status-message')?.innerText, frames: document.querySelectorAll('iframe').length }))
    throw new Error('PDF share timed out: ' + JSON.stringify(diagnosis))
  }
  const pdfShareFailure = await page.evaluate(() => window.__mwInvoicePdfDebug?.stage === 'failed' ? window.__mwInvoicePdfDebug : null)
  assert.equal(pdfShareFailure, null, 'PDF generation must complete: ' + JSON.stringify(pdfShareFailure))
  const sharedPayload = await page.evaluate(() => window.__sharedPayload)
  assert.ok(sharedPayload.title.includes('آزمایش پیش‌فاکتور آفلاین'), 'Share title must use the buyer name')
  assert.ok(sharedPayload.text.includes('آزمایش پیش‌فاکتور آفلاین') && sharedPayload.text.includes('مبلغ قابل پرداخت'), 'Share must include buyer and invoice totals')
  const pdfShareCheck = await page.evaluate(async () => {
    const file = window.__sharedPayload?.files?.[0]
    if (!file) return null
    const bytes = new Uint8Array(await file.arrayBuffer())
    return { name: file.name, type: file.type, size: file.size, header: new TextDecoder().decode(bytes.slice(0, 8)), includesVat: window.__sharedPayload.text.includes('مالیات بر ارزش افزوده (۱۰٪)') }
  })
  assert.ok(pdfShareCheck, 'Share action must attach a real PDF file, not text alone')
  assert.equal(pdfShareCheck.type, 'application/pdf', 'Shared attachment must be a PDF')
  assert.ok(pdfShareCheck.name.endsWith('.pdf') && pdfShareCheck.name.includes('آزمایش پیش‌فاکتور آفلاین'), 'PDF filename must be based on buyer name')
  assert.ok(pdfShareCheck.size > 1000, 'Generated PDF must contain invoice content')
  assert.equal(pdfShareCheck.header, '%PDF-1.4', 'Generated file must have a valid PDF header')
  assert.equal(pdfShareCheck.includesVat, true, 'Shared summary must include its VAT line')
  const profitSnapshotCheck = await page.evaluate(() => {
    const records = JSON.parse(localStorage.getItem('mw_offline_quote_archive_v1') || '[]')
    const record = records.find((item) => item.buyerName === 'آزمایش پیش‌فاکتور آفلاین')
    return record ? {
      snapshot: record.profitSnapshot,
      steelWeightKg: record.items?.reduce((sum, item) => sum + Number(item.weightKg || 0) * Number(item.quantity || 0), 0),
    } : null
  })
  assert.ok(profitSnapshotCheck?.snapshot?.version === 1, 'New invoices must save a versioned steel-cost snapshot')
  assert.ok(profitSnapshotCheck.steelWeightKg > 0, 'New sheet-metal invoice items must preserve their theoretical steel weight')
  assert.ok(profitSnapshotCheck.snapshot.steelRatePerKg >= 1000, 'New invoices must preserve the raw steel rate active at issue time')
  assert.equal(profitSnapshotCheck.snapshot.overheadPercent, 10, 'New invoices must preserve the configured 10% cost overhead')
  const rtlTablePositions = await page.evaluate(() => {
    const first = new Map()
    for (const entry of window.__mwInvoicePdfTextPositions || []) {
      if (entry.y === 288 && !first.has(entry.text)) first.set(entry.text, entry.x)
    }
    return ['ردیف', 'شرح کالا / مشخصات', 'مقدار', 'واحد', 'قیمت واحد', 'تخفیف', 'جمع'].map((name) => first.get(name))
  })
  assert.deepEqual(rtlTablePositions, [546.5, 466.5, 379, 342, 282, 206, 104.5], 'Shared PDF item columns must follow the same right-to-left order as the printed invoice')
  const rtlPanelPositions = await page.evaluate(() => {
    const entries = window.__mwInvoicePdfTextPositions || []
    const invoice = entries.find((entry) => entry.text === 'مشخصات فاکتور' && entry.y === 183)
    const buyer = entries.find((entry) => entry.text === 'مشخصات خریدار' && entry.y === 183)
    const summary = entries.find((entry) => entry.text === 'خلاصه مبالغ')
    const notes = entries.find((entry) => entry.text === 'توضیحات')
    const buyerSign = entries.find((entry) => entry.text === 'امضای خریدار')
    const sellerSign = entries.find((entry) => entry.text === 'امضای فروشنده')
    const deliverySign = entries.find((entry) => entry.text === 'تأیید سفارش / تحویل')
    return {
      invoiceRightOfBuyer: Boolean(invoice && buyer && invoice.x > buyer.x),
      summaryRightOfNotes: Boolean(summary && notes && summary.x > notes.x && summary.y === notes.y),
      signaturesInPrintOrder: Boolean(deliverySign && sellerSign && buyerSign && deliverySign.x < sellerSign.x && sellerSign.x < buyerSign.x)
    }
  })
  assert.equal(rtlPanelPositions.invoiceRightOfBuyer, true, 'Invoice details must be on the right, with buyer details on the left')
  assert.equal(rtlPanelPositions.summaryRightOfNotes, true, 'Totals must be on the right, with notes on the left')
  assert.equal(rtlPanelPositions.signaturesInPrintOrder, true, 'Buyer, seller and delivery signatures must match print order')
  await page.evaluate(() => {
    window.__printCalled = false
    window.__printTitle = ''
    window.print = () => { window.__printCalled = true; window.__printTitle = document.title }
  })
  const originalDocumentTitle = await page.title()
  await page.locator('#print-invoice').click()
  assert.equal(await page.evaluate(() => window.__printCalled), true, 'Print/PDF action must call the browser print dialog')
  assert.ok((await page.evaluate(() => window.__printTitle)).includes('آزمایش پیش‌فاکتور آفلاین'), 'Saved PDF filename/title must be based on the buyer name')
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')))
  assert.equal(await page.title(), originalDocumentTitle, 'Original app title must be restored after printing')
  const printHtml = await page.locator('#print-document').innerHTML()
  assert.ok(printHtml.includes('آزمایش پیش‌فاکتور آفلاین'), 'Printable invoice must include buyer details')
  assert.ok(printHtml.includes('ناودانی منقطع'), 'Printable invoice must include selected products')
  assert.ok(printHtml.includes('مبلغ قابل پرداخت'), 'Printable invoice must include the final total')
  assert.ok(!printHtml.includes('نرخ ورق دستی'), 'Internal manual steel-sheet rate must never appear on the customer invoice')

  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 30000 })
  const pwa = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration('./')
    const manifestResponse = await fetch('./manifest.webmanifest')
    const manifest = await manifestResponse.json()
    return {
      controlled: Boolean(navigator.serviceWorker.controller),
      scope: registration?.scope || '',
      display: manifest.display,
      startUrl: manifest.start_url,
      icons: manifest.icons,
      iconsLoaded: (await Promise.all(manifest.icons.map((icon) => fetch(icon.src).then((response) => response.ok)))).every(Boolean),
      cacheNames: await caches.keys(),
    }
  })
  assert.equal(pwa.controlled, true, 'The app must be controlled by its own service worker')
  assert.ok(pwa.scope.endsWith('/invoice-app/'), 'Service worker scope must stay isolated to the invoice app')
  assert.equal(pwa.display, 'standalone', 'Manifest must define a standalone installable app')
  assert.ok(pwa.icons?.some((icon) => icon.sizes === '192x192') && pwa.icons?.some((icon) => icon.sizes === '512x512'), 'Manifest must include standard Android install icon sizes')
  assert.equal(pwa.iconsLoaded, true, 'All Android app icon files must be reachable')
  assert.ok(pwa.cacheNames.some((name) => name.includes('mohandes-wallpost-invoice-app')), 'Offline app shell must be cached')

  await page.screenshot({ path: '/tmp/offline-invoice-mobile.png', fullPage: true })
  await page.context().setOffline(true)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.locator('#catalog-list .product-row').first().waitFor()
  assert.equal(Number(await page.locator(priceSelector).inputValue()), 265000, 'App must retain the edited price and anti-rust selection after an offline reload')
  const savedPriceBook = await page.evaluate(() => JSON.parse(localStorage.getItem('mw_offline_quote_prices_v1') || '{}'))
  assert.equal(savedPriceBook['interrupted-10-20']?.base, 250000, 'Edited base price must persist in local storage')
  assert.equal(savedPriceBook['interrupted-10-20']?.rust, 265000, 'Edited anti-rust price must persist in local storage')
  assert.equal(await page.locator('[data-invoice-item="interrupted-10-20"]').count(), 1, 'Saved invoice draft must remain available offline')
  await page.locator('#archive-panel').scrollIntoViewIfNeeded()
  const recoveredInvoice = page.locator('[data-archive="archive-history-001"]')
  await recoveredInvoice.waitFor()
  assert.ok((await recoveredInvoice.innerText()).includes('مشتری قدیمی آزمایشی'), 'Previously saved server invoices must appear in the offline app archive')
  await recoveredInvoice.locator('[data-load]').click()
  await page.locator('[data-invoice-item="interrupted-10-20"]').waitFor()
  const expectedHistoricalDate = await page.evaluate(() => new Intl.DateTimeFormat('fa-IR-u-ca-persian', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date('2026-11-20T08:00:00.000Z')))
  await page.locator('#preview-invoice').click()
  const historicalPreviewText = await page.locator('#preview-document').innerText()
  assert.ok(historicalPreviewText.includes('تاریخ: ' + expectedHistoricalDate), 'Printing an archived invoice must preserve its original date, not replace it with today')
  await page.locator('#close-preview').click()
  await page.evaluate(() => {
    window.__sharedPayload = null
    window.__mwInvoicePdfTextPositions = []
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: (payload) => Boolean(payload?.files?.some((file) => file.type === 'application/pdf')) })
    Object.defineProperty(navigator, 'share', { configurable: true, value: async (payload) => { window.__sharedPayload = payload } })
  })
  await page.locator('#share-invoice').click()
  await page.waitForFunction(() => Boolean(window.__sharedPayload), null, { timeout: 35000 })
  const historicalPdfDate = await page.evaluate(() => (window.__mwInvoicePdfTextPositions || []).find((entry) => entry.text.startsWith('تاریخ:'))?.text || '')
  assert.equal(historicalPdfDate, 'تاریخ: ' + expectedHistoricalDate, 'Shared PDF must preserve the original archived invoice date')
  assert.equal(await page.locator('#buyer-name').inputValue(), 'مشتری قدیمی آزمایشی', 'Opening an old archived invoice must restore its buyer data')
  assert.equal(await page.locator('[data-invoice-item="interrupted-10-20"] [data-item-qty]').inputValue(), '2', 'Opening an old archived invoice must restore its original item quantity')
  assert.equal(moneyValue(await page.locator('[data-invoice-item="interrupted-10-20"] .item-fields label:nth-child(2) strong').innerText()), 123000, 'Opening a stored quote must keep its historical price before repricing')
  assert.equal(await page.locator('[data-invoice-item="interrupted-10-20"] .item-top strong').innerText(), 'ناودانی با شرح قدیمی', 'An archived invoice must preserve its original product name')
  assert.equal(await page.locator('[data-invoice-item="interrupted-10-20"] .item-top small').innerText(), 'ابعاد ثبت‌شده در پیش‌فاکتور قبلی · عدد', 'An archived invoice must preserve its original dimensions')
  assert.equal(await page.locator('#refresh-invoice-prices').isVisible(), true, 'An opened archived quote must show the reprice action')
  const oldArchiveCard = page.locator('[data-archive="archive-history-001"]')
  const oldArchiveTotal = moneyValue(await oldArchiveCard.locator('.archive-money').innerText())
  assert.equal(oldArchiveTotal, 296000, 'The original archived quote must show its original total')
  // Editing the live catalogue while an archived quote is open must not rewrite its saved unit price.
  await page.locator(priceSelector).fill('333000')
  await page.locator(priceSelector).press('Tab')
  assert.equal(moneyValue(await page.locator('[data-invoice-item="interrupted-10-20"] .item-fields label:nth-child(2) strong').innerText()), 123000, 'Editing a catalogue price must not change an open archived quote before the explicit reprice action')
  assert.equal(moneyValue(await oldArchiveCard.locator('.archive-money').innerText()), oldArchiveTotal, 'Editing catalogue prices must not alter the stored archived invoice total')
  const oldInvoiceNumber = await page.locator('#invoice-number').innerText()
  await page.context().setOffline(false)
  page.on('dialog', (dialog) => dialog.accept())
  await page.locator('#refresh-invoice-prices').click()
  await page.waitForFunction(() => !document.querySelector('#refresh-invoice-prices')?.disabled)
  const liveCatalogPrice = Number(await page.locator(priceSelector).inputValue())
  assert.equal(moneyValue(await page.locator('[data-invoice-item="interrupted-10-20"] .item-fields label:nth-child(2) strong').innerText()), liveCatalogPrice, 'Repricing must use the current catalogue price')
  assert.equal(await page.locator('[data-invoice-item="interrupted-10-20"] .item-top strong').innerText(), 'ناودانی منقطع 20 سانتی‌متر', 'A newly repriced quote must use the current catalogue product name')
  assert.equal(await page.locator('[data-invoice-item="legacy-retired-product"] .item-top strong').innerText(), 'کالای قدیمی خارج از فهرست', 'Items no longer present in the catalogue must keep their archived description')
  assert.equal(moneyValue(await page.locator('[data-invoice-item="legacy-retired-product"] .item-fields label:nth-child(2) strong').innerText()), 50000, 'Items no longer present in the catalogue must keep their archived price')
  assert.notEqual(await page.locator('#invoice-number').innerText(), oldInvoiceNumber, 'Repricing an archived quote must create a new invoice number')
  assert.equal(await page.locator('#refresh-invoice-prices').isVisible(), false, 'The re-priced revision must be treated as a new, unsaved invoice')
  assert.equal(moneyValue(await oldArchiveCard.locator('.archive-money').innerText()), oldArchiveTotal, 'The original archived quote total must remain unchanged after repricing')
  const archiveCountBeforeRevisionSave = await page.locator('#archive-list .archive-entry').count()
  await page.locator('#save-archive').click()
  await page.waitForFunction((count) => document.querySelectorAll('#archive-list .archive-entry').length === count + 1, archiveCountBeforeRevisionSave)
  assert.equal(moneyValue(await oldArchiveCard.locator('.archive-money').innerText()), oldArchiveTotal, 'Saving the revised quote must still preserve the original archived quote')
  assert.equal(await page.locator('#refresh-invoice-prices').isVisible(), true, 'The newly saved quote can also be repriced later')

  // A later revision can use a newly entered manual sheet rate rather than the old quote's rate.
  const manualRatePreviousInvoice = await page.locator('#invoice-number').innerText()
  await page.locator('#steel-rate-enabled').check()
  await page.locator('#steel-rate').fill('200000')
  await page.locator('#steel-rate').press('Tab')
  await page.locator('#refresh-invoice-prices').click()
  await page.waitForFunction(() => !document.querySelector('#refresh-invoice-prices')?.disabled)
  const expectedManualRatePrice = Math.round((0.785 * 200000 * 1.015 * 1.30) / 1000) * 1000
  assert.equal(moneyValue(await page.locator('[data-invoice-item="interrupted-10-20"] .item-fields label:nth-child(2) strong').innerText()), expectedManualRatePrice, 'Repriced quote must use the newly entered manual steel rate')
  assert.notEqual(await page.locator('#invoice-number').innerText(), manualRatePreviousInvoice, 'Manual-rate repricing must also create a distinct new quote')
  await page.locator('#anti-rust').check()
  const expectedManualRateRustPrice = Math.round((0.785 * 215000 * 1.015 * 1.30) / 1000) * 1000
  assert.equal(moneyValue(await page.locator('[data-invoice-item="interrupted-10-20"] .item-fields label:nth-child(2) strong').innerText()), expectedManualRateRustPrice, 'Anti-rust must be retained and calculated on top of the refreshed manual steel rate')
  assert.equal(moneyValue(await page.locator('[data-invoice-item="legacy-retired-product"] .item-fields label:nth-child(2) strong').innerText()), 60000, 'Retired items must retain their original anti-rust price in revised quotes')
  assert.equal(moneyValue(await oldArchiveCard.locator('.archive-money').innerText()), oldArchiveTotal, 'Subsequent manual-rate repricing must never alter the original archived quote')

  // Save the new manually priced quote and verify both price modes are snapshotted.
  const manualRateInvoiceNumber = await page.locator('#invoice-number').innerText()
  await page.locator('#save-archive').click()
  const manualRateSnapshot = await page.evaluate((invoiceText) => {
    const invoiceNo = invoiceText.replace('شماره پیش‌فاکتور: ', '').trim()
    const records = JSON.parse(localStorage.getItem('mw_offline_quote_archive_v1') || '[]')
    return records.find((record) => record.invoiceNo === invoiceNo) || null
  }, manualRateInvoiceNumber)
  assert.ok(manualRateSnapshot, 'The manually priced revised quote must be saved in the archive')
  assert.equal(manualRateSnapshot.selected['interrupted-10-20'].basePrice, expectedManualRatePrice, 'Saved manual-rate quote must store its exact base price snapshot')
  assert.equal(manualRateSnapshot.selected['interrupted-10-20'].rustPrice, expectedManualRateRustPrice, 'Saved manual-rate quote must store its exact anti-rust price snapshot')
  await page.locator('#anti-rust').uncheck()
  assert.equal(moneyValue(await page.locator('[data-invoice-item="interrupted-10-20"] .item-fields label:nth-child(2) strong').innerText()), expectedManualRatePrice, 'Reopening a saved manually priced quote and switching anti-rust off must use its stored base-price snapshot')
  await page.locator('#anti-rust').check()
  assert.equal(moneyValue(await page.locator('[data-invoice-item="interrupted-10-20"] .item-fields label:nth-child(2) strong').innerText()), expectedManualRateRustPrice, 'Switching anti-rust back on must use its stored anti-rust snapshot')

  // Even a quote originally saved with manual sheet pricing must display its recorded
  // amount until the reprice action is explicitly used.
  const rateLockedCard = page.locator('[data-archive="archive-rate-locked-001"]')
  await rateLockedCard.waitFor()
  await rateLockedCard.locator('[data-load]').click()
  await page.locator('[data-invoice-item="interrupted-10-20"]').waitFor()
  assert.equal(moneyValue(await page.locator('[data-invoice-item="interrupted-10-20"] .item-fields label:nth-child(2) strong').innerText()), 123456, 'An archived invoice created with manual steel pricing must keep its exact saved unit price')
  await page.locator('#steel-rate').fill('300000')
  await page.locator('#steel-rate').press('Tab')
  assert.equal(moneyValue(await page.locator('[data-invoice-item="interrupted-10-20"] .item-fields label:nth-child(2) strong').innerText()), 123456, 'Changing the current manual steel rate must not recalculate an archived invoice until its reprice button is used')
  const lockedArchiveTotalBeforePrint = moneyValue(await rateLockedCard.locator('.archive-money').innerText())
  await page.locator('#print-invoice').click()
  const lockedRecordAfterPrint = await page.evaluate(() => JSON.parse(localStorage.getItem('mw_offline_quote_archive_v1') || '[]').find((record) => record.id === 'archive-rate-locked-001'))
  assert.equal(lockedRecordAfterPrint.total, 123456, 'Printing an archived invoice must not rewrite its historic amount')
  assert.equal(moneyValue(await rateLockedCard.locator('.archive-money').innerText()), lockedArchiveTotalBeforePrint, 'Printing an archived invoice must leave the archive card unchanged')

  // An online reprice must stop safely instead of silently using an old local catalogue
  // when fetching current website prices fails.
  const lockedInvoiceNumber = await page.locator('#invoice-number').innerText()
  await page.route('**/api/products*', async (route) => {
    await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ ok: false, message: 'test unavailable' }) })
  })
  await page.locator('#refresh-invoice-prices').click()
  await page.waitForFunction(() => !document.querySelector('#refresh-invoice-prices')?.disabled)
  assert.equal(await page.locator('#invoice-number').innerText(), lockedInvoiceNumber, 'Failed online catalogue refresh must not create a new quote')
  assert.equal(await page.locator('#refresh-invoice-prices').isVisible(), true, 'Failed online catalogue refresh must leave the original quote open')
  assert.equal(moneyValue(await page.locator('[data-invoice-item="interrupted-10-20"] .item-fields label:nth-child(2) strong').innerText()), 123456, 'Failed online catalogue refresh must preserve the original quote amount')
  assert.ok((await page.locator('#status-message').innerText()).includes('دریافت قیمت‌های تازه از سایت ناموفق بود'), 'Failed online catalogue refresh must explain why repricing stopped')
  await page.unroute('**/api/products*')

  // Resetting local product overrides returns to the most recently synchronized website prices,
  // without changing the archived quote currently open.
  await page.locator('#steel-rate-enabled').uncheck()
  const websiteBasePrice = await page.evaluate(() => JSON.parse(localStorage.getItem('mw_offline_quote_site_prices_v1') || '{}')['interrupted-10-20']?.base)
  assert.ok(Number(websiteBasePrice) > 0, 'The live website product-price baseline must be stored')
  // The advanced price-management section is intentionally hidden in the daily UI;
  // reveal it only in this test to verify its reset and bulk controls.
  await page.locator('#price-manager').evaluate((element) => element.closest('section')?.removeAttribute('hidden'))
  await page.locator('#price-manager summary').click()
  await page.locator('#reset-prices').click()
  assert.equal(Number(await page.locator(priceSelector).inputValue()), Number(websiteBasePrice), 'Reset price action must restore the latest website catalogue price')
  assert.equal(moneyValue(await page.locator('[data-invoice-item="interrupted-10-20"] .item-fields label:nth-child(2) strong').innerText()), 123456, 'Resetting catalogue prices must not modify the archived invoice currently open')
  const remainingOverrides = await page.evaluate(() => JSON.parse(localStorage.getItem('mw_offline_quote_inline_price_overrides_v1') || '{}'))
  assert.equal(remainingOverrides['interrupted-10-20'], undefined, 'Resetting prices must clear the local override for the product')

  await page.locator('#bulk-percent').fill('0')
  await page.locator('#apply-bulk').click()
  assert.ok((await page.locator('#status-message').innerText()).includes('درصد تغییر صفر است'), 'A zero-percent bulk change must be a true no-op')
  const overridesAfterZeroBulk = await page.evaluate(() => JSON.parse(localStorage.getItem('mw_offline_quote_inline_price_overrides_v1') || '{}'))
  assert.equal(overridesAfterZeroBulk['interrupted-10-20'], undefined, 'A zero-percent bulk change must not create manual overrides')

  // Zero is an allowed product price and must survive a browser restart.
  await page.locator('#steel-rate-enabled').uncheck()
  const zeroPriceSelector = '[data-product="interrupted-10-30"] [data-inline-price]'
  await page.locator(zeroPriceSelector).fill('0')
  await page.locator(zeroPriceSelector).press('Tab')
  assert.equal(Number(await page.locator(zeroPriceSelector).inputValue()), 0, 'A zero product price must be accepted')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.locator('#catalog-list .product-row').first().waitFor()
  assert.equal(Number(await page.locator(zeroPriceSelector).inputValue()), 0, 'A zero product price must persist after reload')
  // A new quote must be archived automatically after its first item is added.
  await page.locator('#new-invoice').click()
  await page.locator('#catalog-list [data-add]').first().click()
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')))
  await page.waitForFunction(() => {
    const currentNo = (document.querySelector('#invoice-number')?.innerText || '').split(':').pop().trim()
    const records = JSON.parse(localStorage.getItem('mw_offline_quote_archive_v1') || '[]')
    return Boolean(currentNo && records.some((record) => record.invoiceNo === currentNo && record.items?.length === 1))
  }, null, { timeout: 12000 })
  const autoSavedInvoice = await page.evaluate(() => {
    const currentNo = (document.querySelector('#invoice-number')?.innerText || '').split(':').pop().trim()
    return JSON.parse(localStorage.getItem('mw_offline_quote_archive_v1') || '[]').find((record) => record.invoiceNo === currentNo)
  })
  assert.ok(autoSavedInvoice?.id, 'Adding the first item must automatically save a new invoice locally')
  await page.waitForTimeout(900)
  assert.ok(mockInvoices.some((record) => record.id === autoSavedInvoice.id), 'Automatic save must send the invoice to the shared archive without pressing Save')
  const autoSavedCard = page.locator('[data-archive="' + autoSavedInvoice.id + '"]')
  await autoSavedCard.waitFor()
  await autoSavedCard.locator('[data-load]').click()
  const autoSaveEditedBuyer = 'مشتری ذخیره خودکار آزمایشی'
  await page.locator('#buyer-name').fill(autoSaveEditedBuyer)
  await page.waitForFunction(({ id, name }) => {
    const record = JSON.parse(localStorage.getItem('mw_offline_quote_archive_v1') || '[]').find((item) => item.id === id)
    return record?.buyerName === name
  }, { id: autoSavedInvoice.id, name: autoSaveEditedBuyer }, { timeout: 12000 })
  await page.waitForTimeout(900)
  assert.ok(mockInvoices.some((record) => record.id === autoSavedInvoice.id && record.buyerName === autoSaveEditedBuyer), 'Editing an archived invoice must auto-update the same record on the shared archive')
  const persistedDraft = await page.evaluate(() => JSON.parse(localStorage.getItem('mw_offline_quote_app_v1') || '{}'))
  assert.equal(persistedDraft.activeArchiveId, autoSavedInvoice.id, 'The currently edited archive identity must persist in the local draft')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.locator('#buyer-name').waitFor()
  assert.equal(await page.locator('#buyer-name').inputValue(), autoSaveEditedBuyer, 'The edited buyer details must survive reopening the app')
  assert.equal(await page.locator('#buyer-fields').evaluate((element) => element.open), true, 'Reopening an archived invoice must automatically expand the buyer details section')
  assert.equal(await page.locator('[data-archive="' + autoSavedInvoice.id + '"]').count(), 1, 'Reopening an edited invoice must not create a duplicate archive record')
  await page.locator('[data-archive="' + autoSavedInvoice.id + '"] [data-delete-archive]').click()
  await page.waitForFunction((id) => !JSON.parse(localStorage.getItem('mw_offline_quote_archive_v1') || '[]').some((record) => record.id === id), autoSavedInvoice.id)
  await page.waitForTimeout(900)
  assert.ok(mockDeletedInvoiceIds.has(autoSavedInvoice.id), 'Deleting an invoice must send a DELETE request to the shared archive')
  assert.ok(!mockInvoices.some((record) => record.id === autoSavedInvoice.id), 'Deleted invoice must be removed from the mocked shared archive')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(900)
  assert.equal(await page.locator('[data-archive="' + autoSavedInvoice.id + '"]').count(), 0, 'A deleted invoice must not return after reopening the app')
  assert.ok((await page.evaluate(() => JSON.parse(localStorage.getItem('mw_offline_quote_deleted_archive_v1') || '[]'))).includes(autoSavedInvoice.id), 'Deletion tombstone must survive an app reload')

  await page.locator('#price-manager summary').click()
  await page.locator('#import-file').setInputFiles({ name: 'price-settings-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'mohandes-wallpost-offline-quote', version: 2, prices: { 'interrupted-10-30': { base: 123000, rust: 138000 } }, settings: { steelRateEnabled: true, steelRatePerKg: 222000 } })) })
  await page.waitForFunction(() => document.querySelector('#steel-rate-enabled')?.checked === true && document.querySelector('#steel-rate')?.value === '222000')
  assert.equal(Number(await page.locator('[data-product="interrupted-10-30"] [data-inline-price]').inputValue()), 345000, 'The restored manual sheet rate must take precedence over a product override while enabled')
  assert.equal(Number(await page.locator('#steel-rate').inputValue()), 222000, 'Price backup import must also restore the manual sheet rate')
  await page.locator('#steel-rate-enabled').uncheck()
  assert.equal(Number(await page.locator('[data-product="interrupted-10-30"] [data-inline-price]').inputValue()), 123000, 'Disabling the restored manual sheet rate must reveal the backed-up product price')
  const archiveBeforeSafeImport = await page.locator('#archive-list .archive-entry').count()
  await page.locator('#archive-file').setInputFiles({ name: 'older-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'mohandes-wallpost-offline-archive', version: 1, invoices: [historicalInvoice] })) })
  await page.waitForFunction(() => (document.querySelector('#status-message')?.innerText || '').includes('هیچ فاکتور قبلی حذف نشد'))
  assert.ok(await page.locator('#archive-list .archive-entry').count() >= archiveBeforeSafeImport, 'Importing an older backup must not delete existing invoices')
  assert.equal(await page.locator('[data-archive="archive-rate-locked-001"]').count(), 1, 'Archive import must preserve invoices absent from the backup file')

  assert.ok(await page.locator('#report-period').count(), 'Sales and payment reporting controls must be available');
  assert.ok(await page.locator('#invoice-payment-panel').count(), 'Invoice editor must contain an inline payment panel');
  const unexpectedApiRequests = apiRequests.filter((url) => !['/api/admin/invoices', '/api/products'].includes(new URL(url).pathname))
  assert.deepEqual(unexpectedApiRequests, [], 'Standalone app may only call the public product catalogue and owner-only shared invoice archive APIs')
  assert.ok(apiRequests.some((url) => new URL(url).pathname === '/api/products'), 'Standalone app must load the live website product catalogue when online')
  assert.ok(apiRequests.some((url) => new URL(url).pathname === '/api/admin/invoices'), 'Standalone app must attempt shared archive synchronization when online')
  assert.deepEqual(pageErrors, [], 'Standalone app must not generate browser runtime errors')
  assert.ok((await page.locator('#storage-persistence-status').innerText()).length > 10, 'App must report whether persistent browser storage is supported or granted')

  console.log('PASS: standalone invoice PWA, 27 products, editable persistent prices, anti-rust, optional VAT, customer fields, PDF/print, local draft, and offline reload.')
  console.log('PWA diagnostics:', JSON.stringify(pwa))
  console.log('Mobile screenshot: /tmp/offline-invoice-mobile.png')
} finally {
  await browser.close()
}
