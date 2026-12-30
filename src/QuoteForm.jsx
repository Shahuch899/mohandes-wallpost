import { useState } from 'react'

const products = [
  ['گاردریل و متعلقات', 'المحجر المعدني للطرق وملحقاته'],
  ['پروفیل C و سازه پنل خورشیدی', 'مقاطع C وهياكل الألواح الشمسية'],
  ['مخزن مدولار گالوانیزه', 'خزان مياه معياري مغلون'],
  ['سینی و نردبان کابل', 'حوامل الكابلات'],
  ['پایه چراغ و تابلو', 'أعمدة الإنارة واللوحات'],
  ['پایه دوربین', 'أعمدة كاميرات المراقبة'],
  ['سازه گلخانه', 'هياكل البيوت المحمية'],
  ['سوله و اسکلت فلزی', 'الهناكر والهياكل الحديدية'],
  ['گالوانیزه، نورد، برش و CNC', 'الغلونة والدرفلة والقص و CNC'],
  ['سنگ و مصالح ساختمانی', 'الحجر ومواد البناء'],
]

const fields = [
  ['size', 'ابعاد و مشخصات', 'القياسات والمواصفات', 'مثلاً ارتفاع ۸ متر، ضخامت ۴ میل'],
  ['count', 'تعداد یا متراژ', 'الكمية', 'مثلاً ۵۰ عدد'],
  ['city', 'شهر مقصد', 'مدينة التسليم', 'مثلاً اربیل'],
  ['notes', 'توضیحات', 'ملاحظات', 'هر نکته دیگر'],
]

export default function QuoteForm() {
  const [values, setValues] = useState({ product: 0, size: '', count: '', city: '', notes: '' })
  const [arabic, setArabic] = useState(false)
  const set = (key) => (event) => setValues({ ...values, [key]: event.target.value })
  const lang = arabic ? 1 : 0
  const message = [
    arabic ? 'السلام عليكم، أرغب بعرض سعر:' : 'سلام، استعلام قیمت دارم:',
    (arabic ? 'المنتج: ' : 'محصول: ') + products[values.product][lang],
    ...fields.filter(([key]) => values[key].trim()).map((field) => field[1 + lang] + ': ' + values[field[0]].trim()),
  ].join('\n')

  return (
    <section className="mw-quote" id="mw-quote" aria-labelledby="mw-quote-title">
      <h2 id="mw-quote-title">استعلام هوشمند قیمت</h2>
      <p>مشخصات را وارد کنید؛ پیام آماده می‌شود و در واتساپ برای ما می‌فرستید.</p>
      <div className="mw-quote-grid">
        <label>محصول
          <select value={values.product} onChange={set('product')}>
            {products.map((product, index) => <option key={product[0]} value={index}>{product[0]}</option>)}
          </select>
        </label>
        {fields.map(([key, label, , hint]) => <label key={key}>{label}<input value={values[key]} placeholder={hint} maxLength={300} onChange={set(key)} /></label>)}
        <label>زبان پیام
          <select value={lang} onChange={(event) => setArabic(event.target.value === '1')}>
            <option value="0">فارسی</option>
            <option value="1">العربية</option>
          </select>
        </label>
      </div>
      <pre dir="rtl">{message}</pre>
      <a href={'https://wa.me/989149458870?text=' + encodeURIComponent(message)} target="_blank" rel="noopener noreferrer">ارسال در واتساپ</a>
    </section>
  )
}
