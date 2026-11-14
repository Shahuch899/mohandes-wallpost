import { useMemo } from 'react'
import { formatFaNumber } from './utils/formatFaNumber.js'
import {
  DEFAULT_WALLPOST_RULES,
  evaluateWallpostReview,
} from './engineering/wallpostRules.js'
import './EngineeringReviewPanel.css'

function fa(value, maximumFractionDigits = 2) {
  return formatFaNumber(Number(value), { maximumFractionDigits })
}

function StatusLabel({ status }) {
  const labels = {
    'review-required': 'نیازمند بررسی',
    'threshold-not-exceeded': 'آستانه عبور نشده',
    'insufficient-data': 'داده ناکافی',
  }
  return <span className={'mw-rule-status mw-rule-status-' + status}>{labels[status] || 'اطلاعاتی'}</span>
}

export default function EngineeringReviewPanel({
  wallRecommendations = [],
  clearWallHeightMeters,
  onClearWallHeightChange,
}) {
  const review = useMemo(() => evaluateWallpostReview({
    wallRecommendations,
    clearWallHeightMeters,
  }), [wallRecommendations, clearWallHeightMeters])
  const rules = DEFAULT_WALLPOST_RULES

  return (
    <section className="mw-engineering-review" aria-labelledby="mw-engineering-review-title">
      <div className="mw-engineering-review-heading">
        <div>
          <span className="mw-engineering-review-kicker">کنترل قواعد اجرایی</span>
          <h4 id="mw-engineering-review-title">موارد نیازمند بازبینی مهندس</h4>
          <p>نسخه قواعد: {review.ruleSetVersion}</p>
        </div>
        <span className={'mw-review-count mw-review-count-' + review.status}>
          {review.reviewCount > 0 ? fa(review.reviewCount) + ' مورد برای بررسی' : review.missingCount > 0 ? 'اطلاعات تکمیلی لازم است' : 'هشدار آستانه‌ای ثبت نشد'}
        </span>
      </div>

      <div className="mw-clear-height-field">
        <label htmlFor="mw-clear-wall-height">ارتفاع خالص دیوار (متر، فقط در صورت معلوم بودن)</label>
        <input
          id="mw-clear-wall-height"
          type="number"
          min="0.1"
          max="20"
          step="0.05"
          inputMode="decimal"
          value={clearWallHeightMeters}
          onChange={(event) => onClearWallHeightChange(event.target.value)}
          placeholder="مثلاً ۲٫۸"
        />
        <small>ارتفاع طبقه ۳ متر به‌صورت خودکار به‌عنوان ارتفاع خالص دیوار در نظر گرفته نمی‌شود.</small>
      </div>

      <div className="mw-rule-check-list">
        {review.walls.length === 0 ? (
          <p className="mw-rule-empty">برای این نقشه پیشنهاد دیواری با طول قابل ارزیابی ثبت نشده است.</p>
        ) : review.walls.map((wall) => (
          <article className="mw-rule-check" key={wall.id}>
            <div className="mw-rule-check-top">
              <strong>{wall.label}</strong>
              <StatusLabel status={wall.status} />
            </div>
            <p>{wall.lengthMeters === null ? 'طول آزاد قابل اتکا: نامشخص' : 'طول آزاد گزارش‌شده: ' + fa(wall.lengthMeters) + ' متر'}</p>
            <small>{wall.action}</small>
          </article>
        ))}
        <article className="mw-rule-check">
          <div className="mw-rule-check-top">
            <strong>بررسی عضو افقی</strong>
            <StatusLabel status={review.horizontal.status} />
          </div>
          <p>{review.horizontal.clearHeightMeters === null ? 'ارتفاع خالص دیوار: وارد نشده' : 'ارتفاع خالص اعلام‌شده: ' + fa(review.horizontal.clearHeightMeters) + ' متر'}</p>
          <small>{review.horizontal.action}</small>
        </article>
      </div>

      <div className="mw-rule-spec-grid">
        <article>
          <strong>ناودانی منقطع کنار ستون</strong>
          <span>طول نمونه {fa(rules.columnConnection.interruptedChannelLengthCm)} cm · جان {fa(rules.columnConnection.webCmFor15CmWall)} cm · بال {fa(rules.columnConnection.flangeCm)} cm · ورق {fa(rules.columnConnection.sheetThicknessMm)} mm</span>
        </article>
        <article>
          <strong>ناودانی منقطع زیر تیر</strong>
          <span>طول نمونه {fa(rules.underBeamConnection.interruptedChannelLengthCm)} cm · جان {fa(rules.underBeamConnection.webCmFor15CmWall)} cm · بال {fa(rules.underBeamConnection.flangeCm)} cm · فاصله اسمی {fa(rules.underBeamConnection.nominalSpacingMeters)} m</span>
        </article>
        <article>
          <strong>پروفیل‌های قائم H و U</strong>
          <span>جان نمونه {fa(rules.verticalProfiles.webCmFor15CmWall)} cm · بال {fa(rules.verticalProfiles.flangeCm)} cm · ارتفاع نمونه {fa(rules.verticalProfiles.exampleHeightCm)} cm</span>
        </article>
        <article>
          <strong>صفحه پایه و اتصال کشویی</strong>
          <span>صفحه {fa(rules.basePlate.widthCm)} × {fa(rules.basePlate.lengthCm)} cm، ضخامت {fa(rules.basePlate.thicknessMm)} mm، {fa(rules.basePlate.slottedHoleCount)} سوراخ لوبیایی. اتصال کشویی: {rules.slidingConnection.suppliedDimensionsText} (واحد نیازمند تأیید)</span>
        </article>
        <article>
          <strong>اتصال ناودانی منقطع</strong>
          <span>{fa(rules.fastening.screwCountPerInterruptedChannel)} پیچ {rules.fastening.screwSize} به‌همراه رول‌پلاک سازگار با بستر اتصال</span>
        </article>
      </div>

      <p className="mw-engineering-review-disclaimer">
        این قواعد، پارامترهای اجرایی اعلام‌شده توسط مالک پروژه هستند؛ بند استاندارد یا تأییدیه محاسباتی محسوب نمی‌شوند. آستانه ۴٫۵ متر و ۳٫۵ متر فقط برای غربالگری و ارجاع به مهندس استفاده می‌شوند. تعداد، ابعاد نهایی و انطباق با استاندارد ۲۸۰۰ باید از نقشه مصوب و محاسبات پروژه تعیین شود.
      </p>
    </section>
  )
}
