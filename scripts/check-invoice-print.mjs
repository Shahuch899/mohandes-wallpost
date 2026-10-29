import { chromium } from 'playwright'
import { writeFile } from 'node:fs/promises'

const baseUrl = process.env.BASE_URL || 'https://mohandes-wallpost.pages.dev'
const browser = await chromium.launch({ headless: true })
let page

try {
  page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 })
  page.setDefaultTimeout(30000)

  let ready = false
  for (let attempt = 1; attempt <= 24; attempt++) {
    const checkUrl = new URL(baseUrl)
    checkUrl.searchParams.set('printcheck', `${attempt}-${Date.now()}`)
    await page.goto(checkUrl.toString(), { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {})
    const requestCard = page.locator('.module-card').filter({ hasText: 'محاسبه توسط مهندس' }).first()
    try {
      await requestCard.waitFor({ state: 'visible', timeout: 5000 })
      await page.emulateMedia({ media: 'print' })
      const marker = await page.locator('#root').evaluate((element) =>
        getComputedStyle(element).getPropertyValue('--customer-invoice-print-isolated').trim()
      )
      await page.emulateMedia({ media: 'screen' })
      if (marker === 'ready') {
        ready = true
        break
      }
      console.log(`Latest print CSS not deployed yet (${attempt}/24; marker: ${marker || 'missing'})`)
    } catch {
      console.log(`Waiting for the latest Cloudflare deployment (${attempt}/24)`)
    }
    await new Promise(resolve => setTimeout(resolve, 10000))
  }

  if (!ready) throw new Error('The latest isolated-print CSS was not detected on the live site after waiting for deployment.')

  await page.locator('.customer-product-card').first().waitFor({ state: 'visible' })
  const addButtons = page.locator('.customer-add-button')
  const productCount = await addButtons.count()
  if (productCount < 15) throw new Error(`Expected at least 15 priced products; found ${productCount}.`)

  for (let index = 0; index < productCount; index++) {
    await addButtons.nth(index).click()
  }

  const invoiceRows = await page.locator('.customer-print-table tbody tr').count()
  if (invoiceRows !== productCount) {
    throw new Error(`Invoice row count mismatch: expected ${productCount}, found ${invoiceRows}.`)
  }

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
    throw new Error(`Invoice with ${productCount} products printed to ${pageCount} pages instead of one A4 page.`)
  }

  console.log(`PASS: ${productCount} products, ${invoiceRows} invoice rows, one A4 PDF page (${pdf.length} bytes).`)
} finally {
  await browser.close()
}
