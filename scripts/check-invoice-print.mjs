import { chromium } from 'playwright'

const baseUrl = process.env.BASE_URL || 'https://mohandes-wallpost.pages.dev'
const browser = await chromium.launch({ headless: true })
let page

try {
  page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 })
  page.setDefaultTimeout(30000)

  let ready = false
  for (let attempt = 1; attempt <= 24; attempt++) {
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {})
    const requestCard = page.locator('.module-card').filter({ hasText: 'محاسبه توسط مهندس' }).first()
    try {
      await requestCard.waitFor({ state: 'visible', timeout: 5000 })
      ready = true
      break
    } catch {
      console.log(`Waiting for the latest Cloudflare deployment (${attempt}/24)`)
      await new Promise(resolve => setTimeout(resolve, 15000))
    }
  }

  if (!ready) throw new Error('The live site did not expose the latest engineer-request UI after waiting for deployment.')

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

  const pdf = await page.pdf({
    format: 'A4',
    printBackground: true,
    preferCSSPageSize: true,
  })
  const pdfText = pdf.toString('latin1')
  const pageCount = (pdfText.match(/\/Type\s*\/Page\b/g) || []).length
  if (pageCount !== 1) {
    throw new Error(`Invoice with ${productCount} products printed to ${pageCount} pages instead of one A4 page.`)
  }

  console.log(`PASS: ${productCount} products, ${invoiceRows} invoice rows, one A4 PDF page (${pdf.length} bytes).`)
} finally {
  await browser.close()
}
