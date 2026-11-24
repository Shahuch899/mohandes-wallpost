import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { writeFile } from 'node:fs/promises'

const baseUrl = process.env.BASE_URL || 'https://mohandes-wallpost.pages.dev'
const browser = await chromium.launch({ headless: true })

function moneyValue(value) {
  const digitMap = { '۰':'0','۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9','٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9' }
  return Number(String(value || '').replace(/[۰-۹٠-٩]/g, (digit) => digitMap[digit]).replace(/[^0-9]/g, '') || 0)
}

try {
  // Admin route smoke test: the direct route must not fall back to the homepage.
  const adminPage = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const adminUrl = new URL('/admin/', baseUrl)
  adminUrl.searchParams.set('admin-route-check', String(Date.now()))
  const adminResponse = await adminPage.goto(adminUrl.toString(), { waitUntil: 'domcontentloaded', timeout: 45000 })
  assert.equal(adminResponse?.status(), 200, 'Admin route must return HTTP 200')
  assert.equal(new URL(adminPage.url()).pathname.replace(/\/+$/, ''), '/admin', 'Admin route must remain under /admin')
  await adminPage.locator('input[type="email"]').waitFor({ state: 'visible', timeout: 30000 })
  assert.match(adminResponse?.headers()['x-robots-tag'] || '', /noindex/i, 'Admin response must be noindex')
  assert.match(await adminPage.locator('meta[name="robots"]').getAttribute('content') || '', /noindex/i, 'Admin document must include a noindex meta tag')
  assert.ok(await adminPage.getByRole('heading', { name: 'ورود مدیر' }).isVisible(), 'Admin route must display the administrator login screen')

  // Exercise the complete password -> TOTP -> authenticated admin-page reload
  // with mocked auth responses; this does not use or modify a real account.
  let mockedAdminSession = false
  const mockedAdmin = { id: 'mock-admin', email: 'admin-test@example.com', role: 'admin' }
  await adminPage.route('**/api/auth/me', async (route) => {
    if (!mockedAdminSession) return route.continue()
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, user: mockedAdmin }),
    })
  })
  await adminPage.route('**/api/auth/login', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ ok: true, requiresTotp: true, message: 'کد آزمایشی' }),
  }))
  await adminPage.route('**/api/auth/admin-totp/verify', async (route) => {
    mockedAdminSession = true
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, user: mockedAdmin }),
    })
  })
  await adminPage.locator('input[name="email"]').fill(mockedAdmin.email)
  await adminPage.locator('input[name="password"]').fill('mock-password-not-used')
  await adminPage.locator('form button[type="submit"]').click()
  await adminPage.locator('input[name="totpCode"]').waitFor({ state: 'visible' })
  await adminPage.locator('input[name="totpCode"]').fill('123456')
  const adminPostLoginNavigation = adminPage.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 30000 })
  await adminPage.locator('form button[type="submit"]').click()
  await adminPostLoginNavigation
  await adminPage.locator('.main .topbar h1').waitFor({ state: 'visible', timeout: 30000 })
  assert.ok(['/admin', '/admin/'].includes(new URL(adminPage.url()).pathname), 'Successful administrator login must remain on /admin')
  assert.equal((await adminPage.locator('.main .topbar h1').innerText()).trim(), 'پنل مدیریت', 'Successful login must render the administrator panel')
  assert.equal(await adminPage.locator('input[name="totpCode"]').count(), 0, 'Authenticated admin must not be returned to the login screen')
  console.log('PASS: direct /admin route, noindex headers, TOTP login simulation and authenticated admin panel reload.')
  await adminPage.close()

  const mobileHomePage = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  })
  await mobileHomePage.goto(new URL('/?mobile-width-check=' + Date.now(), baseUrl).toString(), {
    waitUntil: 'domcontentloaded',
    timeout: 45000,
  })
  await mobileHomePage.locator('.mw-public-site').waitFor({ state: 'visible', timeout: 30000 })
  await mobileHomePage.waitForTimeout(900)
  const mobileWidthDiagnostics = await mobileHomePage.evaluate(() => {
    const visible = (element) => {
      const style = getComputedStyle(element)
      const rect = element.getBoundingClientRect()
      return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0 &&
        rect.width > 0 && rect.height > 0
    }
    const selector = (element) => {
      const tag = element.tagName.toLowerCase()
      const classes = [...element.classList].slice(0, 4)
      return tag + (classes.length ? '.' + classes.join('.') : '') + (element.id ? '#' + element.id : '')
    }
    const offenders = [...document.querySelectorAll('body *')]
      .filter(visible)
      .map((element) => {
        const rect = element.getBoundingClientRect()
        const style = getComputedStyle(element)
        return {
          selector: selector(element),
          left: Math.round(rect.left * 10) / 10,
          right: Math.round(rect.right * 10) / 10,
          width: Math.round(rect.width * 10) / 10,
          minWidth: style.minWidth,
          cssWidth: style.width,
          overflowX: style.overflowX,
          position: style.position,
          parent: element.parentElement ? selector(element.parentElement) : '',
        }
      })
      .filter((item) => item.left < -1 || item.right > innerWidth + 1)
      .sort((a, b) => Math.max(Math.abs(a.left), Math.abs(a.right - innerWidth)) - Math.max(Math.abs(b.left), Math.abs(b.right - innerWidth)))
      .slice(-20)
    const clippedContainers = [...document.querySelectorAll('body *')]
      .filter(visible)
      .map((element) => {
        const style = getComputedStyle(element)
        return {
          selector: selector(element),
          clientWidth: element.clientWidth,
          scrollWidth: element.scrollWidth,
          overflowX: style.overflowX,
          rect: {
            left: Math.round(element.getBoundingClientRect().left * 10) / 10,
            right: Math.round(element.getBoundingClientRect().right * 10) / 10,
          },
        }
      })
      .filter((item) => ['hidden', 'clip'].includes(item.overflowX) && item.scrollWidth > item.clientWidth + 4)
      .sort((a, b) => (b.scrollWidth - b.clientWidth) - (a.scrollWidth - a.clientWidth))
      .slice(0, 20)
    const images = [...document.querySelectorAll('.mw-public-site img')].map((element) => {
      const rect = element.getBoundingClientRect()
      const style = getComputedStyle(element)
      return {
        alt: element.alt,
        selector: selector(element),
        left: Math.round(rect.left * 10) / 10,
        right: Math.round(rect.right * 10) / 10,
        width: Math.round(rect.width * 10) / 10,
        naturalWidth: element.naturalWidth,
        naturalHeight: element.naturalHeight,
        objectFit: style.objectFit,
        maxWidth: style.maxWidth,
      }
    })
    const metrics = {
      innerWidth,
      visualViewportWidth: window.visualViewport?.width || null,
      documentClientWidth: document.documentElement.clientWidth,
      documentScrollWidth: document.documentElement.scrollWidth,
      bodyClientWidth: document.body.clientWidth,
      bodyScrollWidth: document.body.scrollWidth,
      rootClientWidth: document.querySelector('#root')?.clientWidth || null,
      rootScrollWidth: document.querySelector('#root')?.scrollWidth || null,
      publicClientWidth: document.querySelector('.mw-public-site')?.clientWidth || null,
      publicScrollWidth: document.querySelector('.mw-public-site')?.scrollWidth || null,
      publicOverflowX: getComputedStyle(document.querySelector('.mw-public-site')).overflowX,
      publicOverflowY: getComputedStyle(document.querySelector('.mw-public-site')).overflowY,
      offenders,
      clippedContainers,
      images,
    }
    return metrics
  })
  console.log('Homepage mobile viewport diagnostics:', JSON.stringify(mobileWidthDiagnostics))
  await mobileHomePage.screenshot({ path: '/tmp/homepage-mobile-width.png', fullPage: true })
  await mobileHomePage.close()

  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 })
  page.setDefaultTimeout(20000)

  // Open the routed product page directly; this avoids outdated homepage CTAs
  // and exercises the same public route customers use.
  const productUrl = new URL('/products', baseUrl)
  productUrl.searchParams.set('printcheck', String(Date.now()))
  console.log('Opening catalogue:', productUrl.toString())
  const response = await page.goto(productUrl.toString(), { waitUntil: 'domcontentloaded', timeout: 45000 })
  assert.equal(response?.status(), 200, 'Product route must return HTTP 200')
  await page.waitForFunction(() => {
    const list = document.querySelector('.customer-product-list-rows-v2')
    const firstRow = list?.querySelector('.customer-product-row-v2')
    const quantity = firstRow?.querySelector('.customer-product-row-quantity-v2')
    return list
      && getComputedStyle(list).display === 'flex'
      && getComputedStyle(list).flexDirection === 'column'
      && quantity?.querySelector('input[type="number"]')
      && quantity.querySelectorAll('button').length === 0
  }, null, { timeout: 120000 })
  const catalogueLayout = await page.locator('.customer-product-list-rows-v2').evaluate((list) => ({
    display: getComputedStyle(list).display,
    flexDirection: getComputedStyle(list).flexDirection,
    rows: list.querySelectorAll('.customer-product-row-v2').length,
  }))
  assert.equal(catalogueLayout.display, 'flex', 'Catalogue must use a single vertical row list')
  assert.equal(catalogueLayout.flexDirection, 'column', 'Catalogue items must remain stacked as rows')
  assert.equal(await page.locator('.customer-product-list-header-v2 span').count(), 4, 'Catalog must show one aligned header for product, price, quantity and action')
  assert.ok(await page.locator('.customer-product-list-header-v2').isVisible(), 'Catalog rows must have a clear table-style heading')

  const filters = page.locator('.customer-product-toolbar button')
  const filterCount = await filters.count()
  assert.equal(filterCount, 4, 'All four product categories must be available')

  const selectedProducts = new Set()
  for (let groupIndex = 0; groupIndex < filterCount; groupIndex += 1) {
    await filters.nth(groupIndex).click()
    let pageGuard = 0
    while (true) {
      const rows = page.locator('.customer-product-row-v2')
      const count = await rows.count()
      for (let rowIndex = 0; rowIndex < count; rowIndex += 1) {
        const row = rows.nth(rowIndex)
        const name = (await row.locator('.customer-product-row-info-v2 strong').innerText()).trim()
        const dimensions = (await row.locator('.customer-product-row-info-v2 small').innerText()).trim()
        // Products such as H and U posts share names across wall thicknesses;
        // their dimensions make each catalogue SKU distinct.
        const sku = `${name} | ${dimensions}`
        if (selectedProducts.has(sku)) continue
        const addButton = row.locator('.customer-add-button')
        if (await addButton.isEnabled()) {
          await addButton.click()
          selectedProducts.add(sku)
        }
      }
      const nextPage = page.locator('.customer-product-pagination button').filter({ hasText: 'بعدی' })
      if (await nextPage.count() === 0 || await nextPage.isDisabled()) break
      await nextPage.click()
      pageGuard += 1
      assert.ok(pageGuard < 10, 'Product pagination must not loop indefinitely')
    }
  }

  await page.setViewportSize({ width: 390, height: 844 })
  const mobileCatalogue = await page.locator('.customer-product-list-rows-v2').evaluate((list) => {
    const row = list.querySelector('.customer-product-row-v2')
    const rowRect = row?.getBoundingClientRect()
    const children = ['.customer-product-row-info-v2', '.customer-product-row-price-v2', '.customer-product-row-quantity-v2', '.customer-product-row-action-v2']
      .map((selector) => row?.querySelector(selector)?.getBoundingClientRect())
      .filter(Boolean)
    return {
      display: getComputedStyle(list).display,
      flexDirection: getComputedStyle(list).flexDirection,
      itemCount: list.querySelectorAll('.customer-product-row-v2').length,
      rowWidth: rowRect?.width ?? 0,
      rowScrollWidth: row?.scrollWidth ?? 0,
      segmentsFit: children.every((rect) => rect.left >= rowRect.left - 1 && rect.right <= rowRect.right + 1),
      quantityButtons: row?.querySelectorAll('.customer-product-row-quantity-v2 button').length ?? 0,
    }
  })
  assert.equal(mobileCatalogue.display, 'flex', 'Mobile catalogue must use the same row list')
  assert.equal(mobileCatalogue.flexDirection, 'column', 'Mobile catalogue must not switch to grid cards')
  assert.ok(mobileCatalogue.rowWidth > 0 && mobileCatalogue.rowScrollWidth <= mobileCatalogue.rowWidth + 1, 'Each product row must fit the mobile screen without horizontal overflow')
  assert.equal(mobileCatalogue.segmentsFit, true, 'Product name, price, quantity and add controls must fit inside each row')
  const mobileGeometry = await page.evaluate(() => {
    const selectors = ['html', 'body', '#root', '.app', '.main', '.work-panel.product-pricing', '.customer-product-list-rows-v2']
    return Object.fromEntries(selectors.map((selector) => {
      const element = document.querySelector(selector)
      const rect = element?.getBoundingClientRect()
      return [selector, rect ? { x: Math.round(rect.x), width: Math.round(rect.width), right: Math.round(rect.right), display: getComputedStyle(element).display } : null]
    }))
  })
  console.log('Mobile catalog geometry:', JSON.stringify(mobileGeometry))
  assert.ok(mobileGeometry['.work-panel.product-pricing']?.width >= 320, 'Product catalog panel must use nearly the full mobile screen width')
  assert.ok(mobileGeometry['.customer-product-list-rows-v2']?.width >= 300, 'Product rows must not be squeezed by the back button')

  const mobilePriceOptions = await page.locator('.customer-pricing-options').evaluate((wrap) => {
    const rect = wrap.getBoundingClientRect()
    const options = [...wrap.querySelectorAll('.customer-coating-option')]
    return {
      columns: getComputedStyle(wrap).gridTemplateColumns,
      wrapWidth: rect.width,
      optionWidths: options.map((option) => option.getBoundingClientRect().width),
      optionHeights: options.map((option) => option.getBoundingClientRect().height),
      checkboxRects: options.map((option) => {
        const rect = option.querySelector('input[type="checkbox"]').getBoundingClientRect()
        return { width: rect.width, height: rect.height }
      }),
      labelsVisible: options.every((option) => {
        const label = option.querySelector('strong')
        return Boolean(label?.textContent?.trim()) && label.getBoundingClientRect().height > 0
      }),
      descriptionsHidden: options.every((option) => getComputedStyle(option.querySelector('small')).display === 'none'),
    }
  })
  console.log('Mobile price option geometry:', JSON.stringify(mobilePriceOptions))
  assert.equal(mobilePriceOptions.optionWidths.length, 2, 'Anti-rust and VAT must be displayed side by side on mobile')
  assert.ok(mobilePriceOptions.optionWidths.every((width) => width <= mobilePriceOptions.wrapWidth * 0.6), 'Each price toggle must use only about half of the mobile width')
  assert.ok(mobilePriceOptions.optionHeights.every((height) => height <= 60), 'Each mobile price toggle must remain short')
  assert.ok(mobilePriceOptions.checkboxRects.every((rect) => rect.width <= 20 && rect.height <= 20), 'Checkboxes must not inherit oversized form-input dimensions')
  assert.equal(mobilePriceOptions.labelsVisible, true, 'Anti-rust and VAT labels must remain visible')
  assert.equal(mobilePriceOptions.descriptionsHidden, true, 'Long helper descriptions must be hidden on compact mobile controls')
  assert.equal(await page.locator('.customer-mobile-invoice-bar').count(), 0, 'No fixed full-width invoice bar should cover the mobile screen')

  const mobileInvoiceLayout = await page.locator('.customer-invoice-table-wrap').evaluate((wrap) => {
    const table = wrap.querySelector('.customer-invoice-table')
    const row = table?.querySelector('tbody tr')
    return {
      width: wrap.getBoundingClientRect().width,
      clientHeight: wrap.clientHeight,
      scrollHeight: wrap.scrollHeight,
      tableWidth: table?.getBoundingClientRect().width ?? 0,
      tableMinWidth: getComputedStyle(table).minWidth,
      rowDisplay: row ? getComputedStyle(row).display : '',
      rowWidth: row?.getBoundingClientRect().width ?? 0,
      rowScrollWidth: row?.scrollWidth ?? 0,
      maxHeight: getComputedStyle(wrap).maxHeight,
    }
  })
  assert.ok(mobileInvoiceLayout.width > 0 && mobileInvoiceLayout.tableWidth <= mobileInvoiceLayout.width + 1, 'Selected invoice items must fit the phone width without a horizontal table')
  assert.equal(mobileInvoiceLayout.rowDisplay, 'grid', 'Selected invoice items must use compact mobile rows')
  assert.ok(mobileInvoiceLayout.rowScrollWidth <= mobileInvoiceLayout.rowWidth + 1, 'Each selected item must fit inside its compact row')
  assert.ok(Number.parseFloat(mobileInvoiceLayout.maxHeight) <= 270, 'The selected-items list must have a compact maximum height on mobile')
  assert.ok(mobileInvoiceLayout.clientHeight <= 270, 'The selected-items area must not expand to fill the entire phone')
  await page.screenshot({ path: '/tmp/customer-catalog-mobile-full.png', fullPage: true })
  await page.locator('.customer-product-list-rows-v2').screenshot({ path: '/tmp/customer-catalog-mobile.png' })
  assert.equal(mobileCatalogue.quantityButtons, 0, 'Mobile rows must use one simple quantity field, not wide plus/minus controls')

  console.log('Distinct priced catalogue products added:', selectedProducts.size)
  assert.ok(selectedProducts.size >= 15, `Expected at least 15 priced products; found ${selectedProducts.size}.`)

  const invoiceRows = page.locator('.customer-print-table tbody tr')
  assert.equal(await invoiceRows.count(), selectedProducts.size, 'Invoice rows must match selected priced products')

  const customerDetailsToggle = page.locator('.customer-invoice-extra-toggle')
  assert.ok(await customerDetailsToggle.isVisible(), 'Mobile customer details must be available behind a compact toggle')
  await customerDetailsToggle.click()
  await page.locator('.customer-details-grid label:nth-child(1) input').fill('آزمایش چاپ فاکتور')
  await page.locator('.customer-details-grid label:nth-child(2) input').fill('09120000000')
  await page.locator('.customer-details-grid label:nth-child(3) input').fill('نشانی آزمایشی')

  const vatSummary = page.locator('.customer-invoice-total.customer-invoice-summary-screen')
  const beforeOptionsSummary = await vatSummary.innerText()
  assert.ok(beforeOptionsSummary.includes('مالیات بر ارزش افزوده (اعمال نشده)'), 'VAT must be off until the customer enables its checkbox')
  const beforeVatValues = await vatSummary.locator('strong').allTextContents()
  assert.equal(beforeVatValues.length, 5, 'Invoice summary must show subtotal, discount, taxable base, VAT and payable total')
  const beforeTaxable = moneyValue(beforeVatValues[2])
  const beforeVat = moneyValue(beforeVatValues[3])
  const beforePayable = moneyValue(beforeVatValues[4])
  assert.equal(beforeVat, 0, 'VAT amount must be zero while the checkbox is off')
  assert.equal(beforePayable, beforeTaxable, 'Payable total must equal the discounted base while VAT is off')

  const vatToggle = page.locator('input[aria-label="محاسبه مالیات بر ارزش افزوده"]')
  assert.equal(await vatToggle.isChecked(), false, 'VAT must be an independent, initially unchecked option')
  await vatToggle.check()
  const withVatSummary = await vatSummary.innerText()
  assert.ok(withVatSummary.includes('مالیات بر ارزش افزوده (۱۰٪)'), 'VAT must be calculated only after its checkbox is enabled')
  const withVatValues = await vatSummary.locator('strong').allTextContents()
  const expectedVat = Math.round(beforeTaxable * 0.10)
  assert.equal(moneyValue(withVatValues[3]), expectedVat, 'Website VAT amount must equal 10% of the discounted base')
  assert.equal(moneyValue(withVatValues[4]), beforePayable + expectedVat, 'Website payable total must increase by the VAT amount')

  const firstUnitPrice = page.locator('.customer-invoice-table tbody tr').first().locator('td').nth(3)
  const baseUnitPrice = (await firstUnitPrice.innerText()).trim()
  const antiRust = page.locator('input[aria-label="محاسبه قیمت با ضدزنگ"]')
  await antiRust.check()
  assert.equal(await page.locator('.customer-invoice-addon-row').count(), 0, 'Anti-rust must not be appended as a separate invoice row')
  const coatedUnitPrice = (await firstUnitPrice.innerText()).trim()
  assert.notEqual(coatedUnitPrice, baseUnitPrice, 'Anti-rust must be included in each selected product unit price')

  const printButton = page.locator('.customer-invoice-panel .customer-print-button').filter({ hasText: 'چاپ / ذخیره پیش‌فاکتور' })
  assert.ok(await printButton.isEnabled(), 'Invoice must be printable with anti-rust prices')
  const afterRustSummary = await vatSummary.innerText()
  assert.ok(afterRustSummary.includes('جمع کل اقلام (با ضدزنگ)'), 'The invoice subtotal must include anti-rust within item prices')
  assert.ok(afterRustSummary.includes('مالیات بر ارزش افزوده (۱۰٪)'), 'VAT must remain itemized after anti-rust is selected')
  const afterRustValues = await vatSummary.locator('strong').allTextContents()
  assert.equal(moneyValue(afterRustValues[3]), Math.round(moneyValue(afterRustValues[2]) * 0.10), 'Website VAT must be recalculated after anti-rust changes item prices')
  assert.equal(moneyValue(afterRustValues[4]), moneyValue(afterRustValues[2]) + moneyValue(afterRustValues[3]), 'Website total must equal taxable base plus VAT after anti-rust');

  await page.emulateMedia({ media: 'print' })
  await page.evaluate(() => document.fonts.ready)
  const printMarkers = await page.evaluate(() => ({
    isolated: getComputedStyle(document.querySelector('#root')).getPropertyValue('--customer-invoice-print-isolated').trim(),
    readable: getComputedStyle(document.querySelector('.customer-print-document')).getPropertyValue('--customer-invoice-print-readable').trim(),
    compact: getComputedStyle(document.querySelector('.customer-print-table')).getPropertyValue('--customer-invoice-one-page').trim(),
  }))
  console.log('Print style markers:', JSON.stringify(printMarkers))
  assert.equal(printMarkers.isolated, 'ready', 'Print mode must isolate the invoice from the application shell')
  assert.equal(printMarkers.readable, 'ready', 'Invoice print styles must be active')
  assert.equal(printMarkers.compact, 'ready', 'Compact one-page A4 table styles must be active')

  const diagnostics = await page.evaluate(() => ({
    invoiceRows: document.querySelectorAll('.customer-print-table tbody tr').length,
    invoiceHeight: document.querySelector('.customer-print-document')?.getBoundingClientRect().height ?? 0,
  }))
  console.log('Print layout diagnostics:', JSON.stringify(diagnostics))

  const pdf = await page.pdf({
    path: '/tmp/customer-invoice.pdf',
    format: 'A4',
    printBackground: true,
    preferCSSPageSize: true,
  })
  const pageCount = (pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length
  await writeFile(
    '/tmp/customer-invoice-page-count.txt',
    `products=${selectedProducts.size}\nrows=${diagnostics.invoiceRows}\npages=${pageCount}\n`,
  )
  assert.ok(pageCount >= 1 && pageCount <= 2, `Invoice with ${selectedProducts.size} products must fit within two A4 pages; printed ${pageCount} pages.`)
  await page.screenshot({ path: '/tmp/customer-invoice-print.png', fullPage: true })
  console.log(`PASS: ${selectedProducts.size} priced products, per-item anti-rust, optional itemized VAT, ${pageCount} A4 page(s) (${pdf.length} bytes).`)

  // Verify that the human engineer request form and manual estimate are usable
  // without submitting real customer data or triggering an outbound email.
  const requestPage = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  const requestUrl = new URL('/engineer-request', baseUrl)
  const requestResponse = await requestPage.goto(requestUrl.toString(), { waitUntil: 'domcontentloaded', timeout: 45000 })
  assert.equal(requestResponse?.status(), 200, 'Engineer request route must return HTTP 200')
  await requestPage.locator('.engineer-request-form').waitFor({ state: 'visible', timeout: 25000 })
  await requestPage.locator('.engineer-upload-box input[type="file"]').setInputFiles({
    name: 'test-plan.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\n% engineer request smoke test\n%%EOF'),
  })
  await requestPage.locator('.engineer-request-field input[type="tel"]').fill('09123456789')
  await requestPage.locator('.engineer-request-field input[autocomplete="name"]').fill('آزمایش مشتری')
  await requestPage.locator('.engineer-request-field input[autocomplete="address-level2"]').fill('پیرانشهر')
  await requestPage.locator('.engineer-request-notes textarea').fill('ارتفاع طبقه ۳ متر')
  assert.ok(await requestPage.locator('.engineer-share-button').isVisible(), 'Engineer request submission control must be visible')

  await requestPage.getByLabel('شرح کالا').nth(0).fill('ناودانی منقطع')
  await requestPage.getByLabel('ابعاد و مشخصات').nth(0).fill('۳۰ × ۱۵٫۵ × ۷')
  await requestPage.getByLabel('تعداد').nth(0).fill('3')
  await requestPage.getByLabel('قیمت واحد').nth(0).fill('200000')
  await requestPage.getByLabel('شرح کالا').nth(1).fill('وادار میانی H')
  await requestPage.getByLabel('تعداد').nth(1).fill('2')
  await requestPage.getByLabel('قیمت واحد').nth(1).fill('150000')

  const estimateTotal = await requestPage.locator('.engineer-estimate-total strong').innerText()
  assert.ok(estimateTotal.includes('۹۰۰') && estimateTotal.includes('تومان'), `Expected 900,000 toman estimate; received: ${estimateTotal}`)
  console.log('PASS: engineer request accepts a sample plan and manual quote totals 900,000 toman.')

  await requestPage.screenshot({ path: '/tmp/engineer-request-regression.png', fullPage: true })
  await requestPage.close()
} finally {
  await browser.close()
}
