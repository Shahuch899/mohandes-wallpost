import { useState } from 'react'

const VAT_PERCENT = 10
const OPERATING_PERCENT = 20
const DEFAULT_WASTE_PERCENT = 1.5
const STEEL_DENSITY_KG_M3 = 7850

export const DEFAULT_PRICE_RULES = Object.freeze({
  vatPercent: VAT_PERCENT,
  operatingPercent: OPERATING_PERCENT,
  defaultWastePercent: DEFAULT_WASTE_PERCENT,
  minWastePercent: 1,
  maxWastePercent: 2,
})

/**
 * Theoretical steel weight for a flat developed strip:
 * length (cm) × developed width (cm) × thickness (mm) × 0.000785.
 * It excludes bend radii, hems, holes and cutting scrap.
 */
export function calculateDevelopedSteelWeightKg(lengthCm, developedWidthCm, thicknessMm) {
  const length = Number(lengthCm)
  const width = Number(developedWidthCm)
  const thickness = Number(thicknessMm)
  if (![length, width, thickness].every(Number.isFinite) ||
      length <= 0 || width <= 0 || thickness <= 0) return null
  return length * width * thickness * STEEL_DENSITY_KG_M3 / 10000000
}

export function calculateWallpostProductPrice({
  steelPricePerKg,
  weightKg,
  wastePercent = DEFAULT_WASTE_PERCENT,
} = {}) {
  const steelPrice = Number(steelPricePerKg)
  const weight = Number(weightKg)
  const waste = Number(wastePercent)
  if (!Number.isFinite(steelPrice) || steelPrice <= 0 ||
      !Number.isFinite(weight) || weight <= 0 ||
      !Number.isFinite(waste) || waste < 1 || waste > 2) return null

  const materialAmount = steelPrice * weight
  const wasteAmount = materialAmount * waste / 100
  const materialWithWaste = materialAmount + wasteAmount
  const operatingAmount = materialWithWaste * OPERATING_PERCENT / 100
  const beforeVat = materialWithWaste + operatingAmount
  const vatAmount = beforeVat * VAT_PERCENT / 100
  return {
    materialAmount,
    wasteAmount,
    operatingAmount,
    beforeVat,
    vatAmount,
    finalPrice: beforeVat + vatAmount,
    steelPricePerKg: steelPrice,
    weightKg: weight,
    wastePercent: waste,
    operatingPercent: OPERATING_PERCENT,
    vatPercent: VAT_PERCENT,
  }
}

function createCatalog() {
  const catalog = []
  for (const wallCm of [10, 15, 20]) {
    const webCm = wallCm + 0.5
    for (const lengthCm of [20, 30, 40]) {
      catalog.push({
        id: `interrupted-${wallCm}-${lengthCm}`,
        family: 'ناودانی منقطع',
        name: `ناودانی منقطع ${lengthCm}×${webCm}×7`,
        wallCm,
        dimensions: `${lengthCm} × ${webCm} × 7 سانتی‌متر`,
        lengthCm,
        webCm,
        flangeCm: 7,
        thicknessMm: 2,
        developedWidthCm: webCm + 14,
        piecesOfChannel: 1,
        pricingType: 'sheet',
        unit: 'عدد',
      })
    }
    catalog.push({
      id: `u-post-${wallCm}`,
      family: 'وادار انتهایی U',
      name: `وادار انتهایی U ${300}×${webCm}×5`,
      wallCm,
      dimensions: `300 × ${webCm} × 5 سانتی‌متر`,
      lengthCm: 300,
      webCm,
      flangeCm: 5,
      thicknessMm: 2,
      developedWidthCm: webCm + 10,
      piecesOfChannel: 1,
      pricingType: 'sheet',
      unit: 'عدد',
    })
    catalog.push({
      id: `h-post-${wallCm}`,
      family: 'وادار میانی H',
      name: `وادار میانی H ${300}×${webCm}×5`,
      wallCm,
      dimensions: `300 × ${webCm} × 5 سانتی‌متر؛ چهار بال ۵ سانتی‌متری در مقطع دو‌تکه`,
      lengthCm: 300,
      webCm,
      flangeCm: 5,
      thicknessMm: 2,
      developedWidthCm: 2 * (webCm + 10),
      piecesOfChannel: 2,
      pricingType: 'sheet',
      unit: 'عدد',
    })
    const slidingWebCm = wallCm + 1
    catalog.push({
      id: `sliding-${wallCm}`,
      family: 'ناودانی کشویی سقفی',
      name: `ناودانی کشویی ${20}×${slidingWebCm}×5`,
      wallCm,
      dimensions: `20 × ${slidingWebCm} × 5 سانتی‌متر`,
      lengthCm: 20,
      webCm: slidingWebCm,
      flangeCm: 5,
      thicknessMm: 2,
      developedWidthCm: slidingWebCm + 10,
      piecesOfChannel: 1,
      pricingType: 'sheet',
      unit: 'عدد',
    })
  }
  catalog.push({
    id: 'base-plate-10x20x4',
    family: 'صفحه زیر وادار',
    name: 'صفحه 10×20 سانتی‌متر، ضخامت 4 میل',
    wallCm: null,
    dimensions: '10 × 20 سانتی‌متر؛ ضخامت 4 میلی‌متر',
    lengthCm: 20,
    webCm: 10,
    flangeCm: 0,
    thicknessMm: 4,
    developedWidthCm: 10,
    piecesOfChannel: 1,
    pricingType: 'plate',
    unit: 'عدد',
  })
  catalog.push({
    id: 'anchor-hsa-m10x90',
    family: 'رول‌بولت',
    name: 'رول‌بولت HSA سایز 10×90',
    wallCm: null,
    dimensions: 'سایز 10×90؛ قیمت‌گذاری بر اساس عدد',
    pricingType: 'hardware',
    unit: 'عدد',
  })
  catalog.push({
    id: 'screw-rawlplug-8',
    family: 'پیچ و رول‌پلاک',
    name: 'پیچ و رول‌پلاک سایز 8',
    wallCm: null,
    dimensions: 'سایز 8؛ قیمت‌گذاری بر اساس ست',
    pricingType: 'hardware',
    unit: 'ست',
  })
  return catalog
}

export const WALLPOST_PRODUCT_CATALOG = Object.freeze(createCatalog().map((product) => {
  if (product.pricingType === 'hardware') return { ...product, theoreticalWeightKg: null }
  return {
    ...product,
    theoreticalWeightKg: calculateDevelopedSteelWeightKg(
      product.lengthCm,
      product.developedWidthCm,
      product.thicknessMm,
    ),
  }
}))

const sources = [
  { name: 'آهن آنلاین', url: 'https://ahanonline.com/', note: 'مرجع قیمت ورق سیاه ۲ میلی‌متر' },
  { name: 'مرکزآهن', url: 'https://www.markazeahan.com/', note: 'مرجع قیمت ورق سیاه ۲ میلی‌متر' },
  { name: 'آهن پرایس', url: 'https://ahanprice.com/', note: 'مرجع قیمت ورق سیاه ۲ میلی‌متر' },
]

function numberFa(value, digits = 2) {
  return new Intl.NumberFormat('fa-IR', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value)
}

function formatToman(value) {
  return new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 }).format(value) + ' تومان'
}

function parseNumericInput(value) {
  const digitMap = {
    '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
    '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
    '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
    '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  }
  const normalized = String(value ?? '')
    .replace(/[۰-۹٠-٩]/g, digit => digitMap[digit])
    .replace(/[،٬,]/g, '')
    .replace(/٫/g, '.')
    .trim()
  return normalized === '' ? NaN : Number(normalized)
}

export default function ProductPricing() {
  const [wastePercent, setWastePercent] = useState(String(DEFAULT_WASTE_PERCENT))
  const [activeWall, setActiveWall] = useState('all')
  const [steelPricePerKg, setSteelPricePerKg] = useState('')
  const [hardwarePrices, setHardwarePrices] = useState({})

  const normalizedSteelPrice = parseNumericInput(steelPricePerKg)
  const hasSteelPrice = steelPricePerKg.trim() !== '' && Number.isFinite(normalizedSteelPrice) && normalizedSteelPrice > 0
  const visibleCatalog = WALLPOST_PRODUCT_CATALOG.filter((item) => activeWall === 'all' || item.wallCm === Number(activeWall) || item.wallCm === null)
  const theoreticalSteelWeight = (product) => product.theoreticalWeightKg == null
    ? null
    : product.theoreticalWeightKg

  return (
    <section className="work-panel product-pricing" dir="rtl">
      <div className="product-pricing-heading">
        <div>
          <span className="pricing-eyebrow">قیمت‌گذاری شفاف</span>
          <h2>قیمت روز محصولات وال‌پست</h2>
          <p>فهرست اولیهٔ محصولات و وزن نظری مقاطع ورق ۲ میلی‌متر بر اساس ابعاد ارسالی شما.</p>
        </div>
        <div className="pricing-status">
          <span className="pricing-status-dot" />
          اتصال خودکار منابع در حال آماده‌سازی
        </div>
      </div>

      <div className="pricing-summary-grid">
        <article className="pricing-summary-card">
          <span>میانگین قیمت ورق ۲ میل</span>
          <strong>هنوز ثبت نشده</strong>
          <small>پس از اتصال دریافت روزانه و ذخیرهٔ حداقل پنج روز قیمت واقعی نمایش داده می‌شود.</small>
        </article>
        <article className="pricing-summary-card">
          <span>وزن نظری محصولات ورقی</span>
          <strong>{numberFa(WALLPOST_PRODUCT_CATALOG.filter(p => p.theoreticalWeightKg != null).length, 0)} مدل</strong>
          <small>محاسبه با چگالی فولاد ۷٬۸۵۰ کیلوگرم بر مترمکعب؛ بدون پرت و خم.</small>
        </article>
        <article className="pricing-summary-card">
          <span>قواعدی که تعیین کردید</span>
          <strong>پرت ۱–۲٪ · هزینه‌ها ۲۰٪ · مالیات ۱۰٪</strong>
          <small>قیمت قطعی به نرخ بازار، تأیید وزن و قیمت خرید متعلقات بستگی دارد.</small>
        </article>
      </div>

      <section className="pricing-source-panel" aria-label="منابع قیمت ورق">
        <div className="pricing-section-title">
          <div>
            <h3>منابع قیمت مرجع</h3>
            <p>نرخ ورق فقط زمانی با منبع دیگر میانگین می‌شود که نوع ورق، ضخامت، ابعاد، واحد، مالیات و شرایط فروش هم‌خوان باشند.</p>
          </div>
          <span className="pricing-pending-tag">دریافت خودکار هنوز فعال نیست</span>
        </div>
        <div className="pricing-source-grid">
          {sources.map((source) => (
            <a className="pricing-source-card" href={source.url} target="_blank" rel="noreferrer" key={source.name}>
              <span className="pricing-source-mark" aria-hidden="true">↗</span>
              <strong>{source.name}</strong>
              <small>{source.note}</small>
              <span className="pricing-source-state">مشاهده منبع <span aria-hidden="true">←</span></span>
            </a>
          ))}
        </div>
      </section>

      <section className="pricing-rules-panel">
        <div className="pricing-section-title">
          <div>
            <h3>فرمول قیمت‌گذاری</h3>
            <p>محاسبه قیمت پایهٔ محصول از وزن نظری ورق؛ سپس اضافه‌کردن پرت، هزینه‌ها و مالیات طبق تنظیمات شما.</p>
          </div>
        </div>
        <div className="pricing-rules-grid">
          <label className="pricing-waste-control">
            <span>پرت ورق</span>
            <select value={wastePercent} onChange={(event) => setWastePercent(event.target.value)}>
              <option value="1">۱٪</option>
              <option value="1.5">۱٫۵٪ (پیش‌فرض)</option>
              <option value="2">۲٪</option>
            </select>
            <small>در بازهٔ تعیین‌شدهٔ شما</small>
          </label>
          <div className="pricing-rule-card">
            <span>مونتاژ، حمل، هزینه‌ها و سود</span>
            <strong>۲۰٪</strong>
            <small>روی مبلغ مصالح به‌همراه پرت</small>
          </div>
          <div className="pricing-rule-card">
            <span>مالیات بر ارزش افزوده، طبق تنظیم شما</span>
            <strong>۱۰٪</strong>
            <small>پس از اضافه‌شدن پرت و هزینه‌ها</small>
          </div>
        </div>

        <div className="pricing-formula">
          <strong>فرمول نهایی</strong>
          <ol>
            <li>مبلغ خام ورق = وزن نظری محصول × قیمت مرجع هر کیلوگرم</li>
            <li>پرت = مبلغ خام ورق × {numberFa(Number(wastePercent), 1)}٪</li>
            <li>مونتاژ، حمل‌ونقل، سربار و سود = (مبلغ خام ورق + پرت) × ۲۰٪</li>
            <li>مالیات = (مبلغ خام ورق + پرت + ۲۰٪ هزینه‌ها) × ۱۰٪</li>
          </ol>
          <div className="pricing-formula-total">
            <span>ضریب نهایی نسبت به مبلغ خام ورق</span>
            <strong>{numberFa((1 + Number(wastePercent) / 100) * 1.2 * 1.1, 4)} برابر</strong>
          </div>
          <div className="pricing-manual-rate">
            <label>
              <span>قیمت مرجع موقت ورق (تومان/کیلوگرم)</span>
              <input value={steelPricePerKg} onChange={(e) => setSteelPricePerKg(e.target.value)} inputMode="numeric" placeholder="فعلاً خالی بگذار؛ میانگین خودکار هنوز وصل نیست" />
            </label>
            <small>فقط برای آزمون فرمول به‌صورت دستی؛ این عدد قیمت زنده نیست و اگر خالی باشد قیمت محصولات نمایشی نمی‌شود.</small>
          </div>
        </div>
      </section>

      <section className="pricing-products-panel">
        <div className="pricing-section-title">
          <div>
            <h3>کاتالوگ اولیه محصولات</h3>
            <p>ابعاد از توضیحات شما ساخته شده‌اند. وزن مقاطع نظری است و باید پس از مقایسه با نمونهٔ واقعی تأیید شود.</p>
          </div>
          <span className="pricing-pending-tag">{numberFa(visibleCatalog.length, 0)} قلم در فهرست</span>
        </div>
        <div className="pricing-catalog-toolbar">
          <label>
            <span>فیلتر ضخامت دیوار</span>
            <select value={activeWall} onChange={(e) => setActiveWall(e.target.value)}>
              <option value="all">همهٔ دیوارها و متعلقات</option>
              <option value="10">دیوار ۱۰ سانتی‌متر</option>
              <option value="15">دیوار ۱۵ سانتی‌متر</option>
              <option value="20">دیوار ۲۰ سانتی‌متر</option>
            </select>
          </label>
          <div className="pricing-catalog-note">وزن ورق با ضخامت ۲ میل محاسبه شده؛ صفحه با ضخامت ۴ میل است.</div>
        </div>
        <div className="pricing-catalog-table-wrap">
          <table className="pricing-catalog-table">
            <thead>
              <tr>
                <th>محصول</th><th>ابعاد</th><th>ضخامت</th><th>وزن نظری هر عدد</th><th>قیمت پایه</th><th>قیمت پس از پرت، هزینه و مالیات</th>
              </tr>
            </thead>
            <tbody>
              {visibleCatalog.map((item) => {
                const weight = theoreticalSteelWeight(item)
                const isHardware = item.pricingType === 'hardware'
                const hardwarePrice = hardwarePrices[item.id] || ''
                const parsedHardwarePrice = parseNumericInput(hardwarePrice)
                const hardwareFinalPrice = Number.isFinite(parsedHardwarePrice) && parsedHardwarePrice > 0
                  ? parsedHardwarePrice * (1 + OPERATING_PERCENT / 100) * (1 + VAT_PERCENT / 100)
                  : null
                const calculation = !isHardware && hasSteelPrice && weight != null
                  ? calculateWallpostProductPrice({ steelPricePerKg: normalizedSteelPrice, weightKg: weight, wastePercent })
                  : null
                return (
                  <tr key={item.id}>
                    <td><strong>{item.name}</strong><small>{item.family}{item.wallCm ? ` · دیوار ${numberFa(item.wallCm, 0)} سانت` : ''}</small></td>
                    <td>{item.dimensions}</td>
                    <td>{item.thicknessMm ? numberFa(item.thicknessMm, 0) + ' میل' : '—'}</td>
                    <td>{weight == null ? 'نیازمند وزن/قیمت خرید' : numberFa(weight, 3) + ' کیلوگرم'}</td>
                    <td>
                      {isHardware ? (
                        <label className="pricing-hardware-price">
                          <span>{item.unit} (تومان)</span>
                          <input inputMode="numeric" value={hardwarePrice} onChange={(e) => setHardwarePrices((old) => ({ ...old, [item.id]: e.target.value }))} placeholder="قیمت خرید" />
                        </label>
                      ) : calculation ? formatToman(calculation.materialAmount) : 'در انتظار نرخ ورق'}
                    </td>
                    <td>
                      {isHardware
                        ? (hardwareFinalPrice != null ? formatToman(hardwareFinalPrice) : 'در انتظار قیمت خرید')
                        : calculation ? formatToman(calculation.finalPrice) : 'پس از اتصال میانگین پنج‌روزه'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="pricing-table-note">وزن‌های نظری از سطح ورق بازشده و چگالی فولاد محاسبه می‌شوند؛ شعاع خم، برگشت لبه، سوراخ‌ها، جوش، پرت برش و تفاوت ضخامت واقعی لحاظ نشده است. مدل H فعلاً بر مبنای دو ناودانی ساخته‌شده فرض شده. قیمت رول‌بولت و پیچ/رول‌پلاک باید بر اساس قیمت خرید همان محصول حساب شود، نه وزن ورق.</p>
      </section>

      <p className="pricing-disclaimer">
        وضعیت فعلی: کاتالوگ و فرمول اولیه آماده شده‌اند، اما دریافت خودکار قیمت از منابع و ذخیره تاریخچه پنج‌روزه هنوز پیاده‌سازی نشده است؛ بنابراین سایت نرخ روز یا میانگین ساختگی نشان نمی‌دهد.
      </p>
    </section>
  )
}
