import { useMemo, useState } from 'react'

const digits = (value) => String(value).replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))

function numberValue(value) {
  const normalized = digits(value).replace(/٫/g, '.').replace(/[،٬,]/g, '').trim()
  return normalized === '' ? NaN : Number(normalized)
}

function fa(value, digitsCount = 2) {
  return Number(value).toLocaleString('fa-IR', { maximumFractionDigits: digitsCount })
}

export default function WallpostCalculator() {
  const [length, setLength] = useState('6')
  const [height, setHeight] = useState('3.2')
  const [thickness, setThickness] = useState('15')
  const [maxSpan, setMaxSpan] = useState('4.5')
  const [openingCount, setOpeningCount] = useState('1')
  const [openingWidth, setOpeningWidth] = useState('1.5')
  const [openingHeight, setOpeningHeight] = useState('1.4')
  const [submitted, setSubmitted] = useState(false)

  const result = useMemo(() => {
    const L = numberValue(length)
    const H = numberValue(height)
    const T = numberValue(thickness)
    const S = numberValue(maxSpan)
    const N = numberValue(openingCount)
    const OW = numberValue(openingWidth)
    const OH = numberValue(openingHeight)
    if (![L, H, T, S, N, OW, OH].every(Number.isFinite) ||
      L <= 0 || H <= 0 || T <= 0 || S <= 0 ||
      N < 0 || !Number.isInteger(N) || OW < 0 || OH < 0 ||
      (N > 0 && (OW <= 0 || OH <= 0 || OW * N >= L || OH > H))) return null

    const panels = Math.max(1, Math.ceil(L / S))
    const intermediatePosts = Math.max(0, panels - 1)
    const edgePosts = 2
    const openingSidePosts = N * 2
    const openingTopLength = N * OW
    const openingVerticalLength = N * OH * 2
    return {
      L, H, T, S, N, OW, OH, panels, intermediatePosts, edgePosts,
      openingSidePosts, openingTopLength, openingVerticalLength,
      mainPostCount: edgePosts + intermediatePosts,
      mainPostLength: (edgePosts + intermediatePosts) * H,
      openingTotalVertical: openingVerticalLength,
      totalPreliminaryLength: (edgePosts + intermediatePosts) * H + openingVerticalLength + openingTopLength,
      spacing: L / panels,
      openingArea: N * OW * OH,
    }
  }, [length, height, thickness, maxSpan, openingCount, openingWidth, openingHeight])

  function update(event) {
    setSubmitted(false)
    const setters = {
      length: setLength, height: setHeight, thickness: setThickness,
      maxSpan: setMaxSpan, openingCount: setOpeningCount,
      openingWidth: setOpeningWidth, openingHeight: setOpeningHeight,
    }
    setters[event.target.name]?.(event.target.value)
  }

  return (
    <section className="dimension-tool wallpost-calculator" aria-labelledby="wallpost-calculator-title">
      <h3 id="wallpost-calculator-title">محاسبه اولیه وال‌پست برای یک دیوار</h3>
      <p>این نسخه، با واردکردن اندازه‌های معلوم، تعداد پیشنهادی و طول‌های تقریبی را محاسبه می‌کند. هنوز ابعاد را از تصویر نقشه استخراج نمی‌کند و محل بازشوها را روی نقشه واقعی نمی‌خواند.</p>
      <div className="project-form">
        <label>طول دیوار (متر)
          <input name="length" inputMode="decimal" value={length} onChange={update} placeholder="مثلاً ۶" />
        </label>
        <label>ارتفاع طبقه / دیوار (متر)
          <input name="height" inputMode="decimal" value={height} onChange={update} placeholder="مثلاً ۳٫۲" />
        </label>
        <label>ضخامت دیوار (سانتی‌متر)
          <select name="thickness" value={thickness} onChange={update}>
            <option value="10">۱۰ سانتی‌متر</option>
            <option value="15">۱۵ سانتی‌متر</option>
            <option value="20">۲۰ سانتی‌متر</option>
          </select>
        </label>
        <label>حداکثر طول هر دهانه برای بررسی (متر)
          <input name="maxSpan" inputMode="decimal" value={maxSpan} onChange={update} />
        </label>
        <label>تعداد بازشوهای هم‌اندازه
          <input name="openingCount" type="number" min="0" max="20" step="1" value={openingCount} onChange={update} />
        </label>
        <label>عرض هر بازشو (متر)
          <input name="openingWidth" inputMode="decimal" value={openingWidth} onChange={update} />
        </label>
        <label>ارتفاع هر بازشو (متر)
          <input name="openingHeight" inputMode="decimal" value={openingHeight} onChange={update} />
        </label>
      </div>
      <div className="form-actions">
        <button className="primary-button" type="button" onClick={() => setSubmitted(true)}>محاسبه تعداد و مصالح</button>
      </div>
      {submitted && !result && <p className="form-message" role="alert">یکی از اندازه‌ها نامعتبر است. طول و ارتفاع باید مثبت باشند؛ تعداد بازشو عدد صحیح و ابعاد بازشو با طول و ارتفاع دیوار سازگار باشند.</p>}
      {submitted && result && (
        <div className="wallpost-results" role="status">
          <h4>نتیجه برآورد اولیه</h4>
          <div className="wallpost-result-grid">
            <div><span>وادارهای ابتدا و انتها</span><strong>{fa(result.edgePosts)} عدد</strong></div>
            <div><span>وادار میانی پیشنهادی</span><strong>{fa(result.intermediatePosts)} عدد</strong></div>
            <div><span>دهانه‌های محاسباتی</span><strong>{fa(result.panels)} دهانه</strong></div>
            <div><span>فاصله تقریبی دهانه‌ها</span><strong>{fa(result.spacing)} متر</strong></div>
            <div><span>وادارهای کناری بازشوها</span><strong>{fa(result.openingSidePosts)} محل/عضو</strong></div>
            <div><span>طول عمودی اطراف بازشوها</span><strong>{fa(result.openingVerticalLength)} متر</strong></div>
            <div><span>طول افقی بالای بازشوها</span><strong>{fa(result.openingTopLength)} متر</strong></div>
            <div><span>مجموع طول خام محاسبه‌شده</span><strong>{fa(result.totalPreliminaryLength)} متر</strong></div>
          </div>
          <div className="wallpost-sketch" aria-label="طرح شماتیک محل‌های پیشنهادی وادار">
            <div className="wallpost-sketch-wall">
              {Array.from({ length: result.panels + 1 }, (_, i) => (
                <span key={i} className="wallpost-sketch-post" style={{ left: `${(i / result.panels) * 100}%` }} title={i === 0 || i === result.panels ? 'وادار ابتدا/انتها' : 'وادار میانی'} />
              ))}
            </div>
            <div className="wallpost-sketch-labels"><span>ابتدا</span><span>طول دیوار: {fa(result.L)} متر</span><span>انتها</span></div>
          </div>
          <p className="form-message">فرض محاسبه: وادار در دو انتهای دیوار و در تقسیم‌بندی طولی با معیار واردشده در نظر گرفته شده است. تعداد وادارهای کنار بازشو جداگانه گزارش شده و ممکن است با وادارهای اصلی هم‌پوشانی داشته باشد؛ بنابراین جمع مصالح قطعی نیست. اتصالات، صفحات، پیچ‌ها، فاصله از ستون و ضوابط لرزه‌ای هنوز محاسبه نشده‌اند.</p>
          <button className="secondary-button" type="button" onClick={() => window.print()}>چاپ / ذخیره گزارش از مرورگر</button>
        </div>
      )}
    </section>
  )
}
