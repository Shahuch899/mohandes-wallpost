import { useState } from 'react'

const VAT_PERCENT = 10
const OPERATING_PERCENT = 20
const DEFAULT_WASTE_PERCENT = 1.5

export const DEFAULT_PRICE_RULES = Object.freeze({
  vatPercent: VAT_PERCENT,
  operatingPercent: OPERATING_PERCENT,
  defaultWastePercent: DEFAULT_WASTE_PERCENT,
  minWastePercent: 1,
  maxWastePercent: 2,
})

/**
 * Pricing order:
 * 1) steel price per kg × product weight
 * 2) add material waste
 * 3) add assembly, transport, overhead and profit
 * 4) add VAT to the resulting subtotal
 *
 * Returns null until the actual average steel price and product weight are known.
 */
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
      !Number.isFinite(waste) || waste < 1 || waste > 2) {
    return null
  }

  const materialAmount = steelPrice * weight
  const wasteAmount = materialAmount * waste / 100
  const materialWithWaste = materialAmount + wasteAmount
  const operatingAmount = materialWithWaste * OPERATING_PERCENT / 100
  const beforeVat = materialWithWaste + operatingAmount
  const vatAmount = beforeVat * VAT_PERCENT / 100
  const finalPrice = beforeVat + vatAmount

  return {
    materialAmount,
    wasteAmount,
    operatingAmount,
    beforeVat,
    vatAmount,
    finalPrice,
    steelPricePerKg: steelPrice,
    weightKg: weight,
    wastePercent: waste,
    operatingPercent: OPERATING_PERCENT,
    vatPercent: VAT_PERCENT,
  }
}

const sources = [
  { name: 'آهن آنلاین', url: 'https://ahanonline.com/', note: 'قیمت ورق ۲ میلی‌متر' },
  { name: 'مرکزآهن', url: 'https://www.markazeahan.com/', note: 'قیمت ورق ۲ میلی‌متر' },
  { name: 'آهن پرایس', url: 'https://ahanprice.com/', note: 'قیمت ورق ۲ میلی‌متر' },
]

function formatToman(value) {
  return new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 }).format(value) + ' تومان'
}

export default function ProductPricing() {
  const [wastePercent, setWastePercent] = useState(String(DEFAULT_WASTE_PERCENT))

  return (
    <section className="work-panel product-pricing" dir="rtl">
      <div className="product-pricing-heading">
        <div>
          <span className="pricing-eyebrow">قیمت‌گذاری شفاف</span>
          <h2>قیمت روز محصولات وال‌پست</h2>
          <p>قیمت مرجع ورق ۲ میلی‌متر، وزن هر محصول و هزینه‌های ساخت در یک محاسبه روشن جمع می‌شوند.</p>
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
          <small>پس از اتصال دریافت روزانه و ثبت سوابق پنج‌روزه نمایش داده می‌شود.</small>
        </article>
        <article className="pricing-summary-card">
          <span>تعداد روزهای ثبت‌شده</span>
          <strong>۰ از ۵ روز</strong>
          <small>نرخ‌های روزانه باید در پایگاه داده ذخیره شوند تا میانگین واقعی محاسبه شود.</small>
        </article>
        <article className="pricing-summary-card">
          <span>محصولات قیمت‌گذاری‌شده</span>
          <strong>در انتظار فهرست محصولات</strong>
          <small>نام، وزن و مشخصات را بعد از اعلام شما وارد می‌کنیم.</small>
        </article>
      </div>

      <section className="pricing-source-panel" aria-label="منابع قیمت ورق">
        <div className="pricing-section-title">
          <div>
            <h3>منابع قیمت مرجع</h3>
            <p>قیمت‌ها فقط زمانی استفاده می‌شوند که محصول، ضخامت، ابعاد، واحد و وضعیت مالیات قابل‌مقایسه باشند.</p>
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
            <h3>فرمول قیمت‌گذاری مصوب شما</h3>
            <p>قیمت فروش تا وقتی میانگین واقعی ورق و وزن محصول ثبت نشده باشد، عمداً نمایش داده نمی‌شود.</p>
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
            <small>قابل‌تنظیم در بازهٔ موردنظر شما</small>
          </label>
          <div className="pricing-rule-card">
            <span>مونتاژ، حمل، هزینه‌ها و سود</span>
            <strong>۲۰٪</strong>
            <small>روی مبلغ مصالح به‌همراه پرت</small>
          </div>
          <div className="pricing-rule-card">
            <span>مالیات بر ارزش افزوده</span>
            <strong>۱۰٪</strong>
            <small>پس از اضافه‌شدن هزینه‌های بالا</small>
          </div>
        </div>

        <div className="pricing-formula">
          <strong>مراحل محاسبه</strong>
          <ol>
            <li>مبلغ پایه مصالح = میانگین قیمت ورق در پنج روز × وزن محصول</li>
            <li>مبلغ پرت = مبلغ پایه مصالح × {Number(wastePercent).toLocaleString('fa-IR')}٪</li>
            <li>هزینه ساخت و فروش = (مبلغ پایه مصالح + پرت) × ۲۰٪</li>
            <li>مالیات = (مبلغ پایه مصالح + پرت + هزینه ساخت و فروش) × ۱۰٪</li>
          </ol>
          <div className="pricing-formula-total">
            <span>ضریب نهایی نسبت به مبلغ خام ورق، با پرت انتخاب‌شده</span>
            <strong>{formatToman((1 + Number(wastePercent) / 100) * 1.2 * 1.1 * 100000)} به ازای هر ۱۰۰٬۰۰۰ تومان هزینهٔ خام ورق</strong>
          </div>
        </div>
      </section>

      <section className="pricing-products-panel">
        <div className="pricing-section-title">
          <div>
            <h3>فهرست محصولات</h3>
            <p>وزن همهٔ محصولات فعلاً خالی می‌ماند؛ بعد از دریافت نام، ابعاد و وزن واقعی از شما تکمیل می‌شود.</p>
          </div>
          <span className="pricing-pending-tag">منتظر مشخصات محصولات</span>
        </div>
        <div className="pricing-empty-state">
          <div className="pricing-empty-icon" aria-hidden="true">▤</div>
          <strong>هنوز محصولی برای قیمت‌گذاری تأیید نشده است</strong>
          <p>وقتی مشخصات محصولات را بدهید، وزن هر مورد را ثبت می‌کنیم و قیمت فروش آن با همین فرمول محاسبه خواهد شد.</p>
        </div>
      </section>

      <p className="pricing-disclaimer">
        شفافیت قیمت: این بخش هنوز به دریافت خودکار قیمت از سه منبع وصل نشده است. تا آن زمان قیمت بازار، میانگین پنج‌روزه و قیمت نهایی محصول ساختگی نشان داده نمی‌شود. قیمت نهایی پس از تکمیل داده‌ها، واحد پول، وضعیت مالیات و تاریخ آخرین به‌روزرسانی را هم نمایش خواهد داد.
      </p>
    </section>
  )
}
