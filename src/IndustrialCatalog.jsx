import './IndustrialCatalog.css'

const products = [
  {
    id: 'guardrail',
    number: '01',
    title: 'گاردریل فلزی',
    subtitle: 'سامانه حفاظ ایمنی راه‌ها',
    description: 'گاردریل فلزی برای کاهش شدت برخورد و هدایت وسایل نقلیه در حاشیه راه‌ها و نقاط پرخطر استفاده می‌شود. مجموعه می‌تواند شامل تیرهای حفاظ، پایه‌ها، فاصله‌اندازها و اتصالات باشد.',
    models: ['گاردریل موج‌دار دو موج (W-Beam)', 'گاردریل سه موج (Thrie-Beam)', 'پایه، فاصله‌انداز و اتصالات', 'قطعات انتهایی و متعلقات نصب'],
    uses: ['راه‌های برون‌شهری و بزرگراه‌ها', 'حاشیه پل‌ها و مسیرهای پرتگاهی با طراحی مصوب', 'پارکینگ‌ها و محوطه‌های صنعتی'],
    drawing: 'guardrail',
  },
  {
    id: 'c-channel',
    number: '02',
    title: 'پروفیل C Channel',
    subtitle: 'مقاطع فولادی فرم‌دهی‌شده',
    description: 'پروفیل C از ورق فولادی با فرآیند فرم‌دهی تولید می‌شود و با توجه به نقشه پروژه می‌تواند در ارتفاع جان، عرض بال، لبه برگشتی و ضخامت‌های متفاوت ساخته شود.',
    models: ['C ساده و C لبه‌دار (Lipped)', 'ابعاد و ضخامت‌های متنوع', 'ورق سیاه یا گالوانیزه، متناسب با سفارش', 'طول‌های برش‌خورده طبق نقشه'],
    uses: ['سازه‌های سبک فولادی', 'زیرسازی سقف و دیوار', 'قاب‌ها، شاسی‌ها و سازه‌های صنعتی'],
    drawing: 'channel',
  },
  {
    id: 'modular-tank',
    number: '03',
    title: 'مخزن پنلی و مدولار گالوانیزه',
    subtitle: 'مخازن قابل مونتاژ در محل پروژه',
    description: 'مخزن مدولار از پنل‌های فرم‌دار و قابل اتصال ساخته می‌شود. ظرفیت، ابعاد، آرایش پنل‌ها، نوع آب‌بندی و جزئیات مهاربندی باید بر اساس شرایط بهره‌برداری و طراحی مهندسی تعیین شوند.',
    models: ['پنل‌های دیواره برجسته', 'پنل‌های کف و سقف', 'اتصالات پیچ و مهره‌ای و گسکت آب‌بند', 'متعلقات، نردبان و دریچه بازدید'],
    uses: ['ذخیره آب در ساختمان‌ها و مجتمع‌ها', 'ذخیره آب آتش‌نشانی', 'کاربری‌های صنعتی و کشاورزی با طراحی مناسب'],
    drawing: 'tank',
  },
  {
    id: 'cable-tray',
    number: '04',
    title: 'سینی کابل',
    subtitle: 'مسیر‌دهی و نگهداری کابل‌های تأسیساتی',
    description: 'سینی کابل برای عبور منظم، نگهداری و دسترسی بهتر به کابل‌ها در تأسیسات ساختمانی و صنعتی به کار می‌رود. نوع پوشش و ساختار باید با محیط نصب و الزامات پروژه هماهنگ باشد.',
    models: ['سینی کابل نردبانی', 'سینی کابل مشبک یا پانچ‌دار', 'سینی کابل کف‌پوشیده', 'زانویی، سه‌راهی، تبدیل و اتصالات'],
    uses: ['کارخانه‌ها و سالن‌های صنعتی', 'ساختمان‌های تجاری و اداری', 'نیروگاه‌ها و اتاق‌های تأسیسات'],
    drawing: 'tray',
  },
]

function ProductDrawing({ type }) {
  if (type === 'guardrail') return (
    <svg viewBox="0 0 420 220" role="img" aria-label="تصویر شماتیک گاردریل فلزی">
      <defs><linearGradient id="railMetal" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#f4f7fa"/><stop offset=".45" stopColor="#9eacb8"/><stop offset="1" stopColor="#667887"/></linearGradient></defs>
      <path d="M22 90 Q52 64 82 90 T142 90 T202 90 T262 90 T322 90 T398 90 L398 137 Q368 111 338 137 T278 137 T218 137 T158 137 T98 137 T22 137Z" fill="url(#railMetal)" stroke="#526778" strokeWidth="3"/>
      <path d="M22 111 Q52 85 82 111 T142 111 T202 111 T262 111 T322 111 T398 111" fill="none" stroke="#f8fbfd" strokeWidth="5" opacity=".8"/>
      <g fill="#536777"><path d="M74 139h16v64H74zM196 139h16v64h-16zM318 139h16v64h-16z"/></g>
      <g fill="#d6e0e7" stroke="#536777" strokeWidth="2"><rect x="69" y="194" width="26" height="8" rx="2"/><rect x="191" y="194" width="26" height="8" rx="2"/><rect x="313" y="194" width="26" height="8" rx="2"/></g>
      <g fill="#fff" stroke="#647987" strokeWidth="2"><circle cx="82" cy="111" r="5"/><circle cx="204" cy="111" r="5"/><circle cx="326" cy="111" r="5"/></g>
    </svg>
  )
  if (type === 'channel') return (
    <svg viewBox="0 0 420 220" role="img" aria-label="تصویر شماتیک پروفیل C">
      <defs><linearGradient id="channelMetal" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#f5f8fa"/><stop offset=".55" stopColor="#aab8c3"/><stop offset="1" stopColor="#718493"/></linearGradient></defs>
      <path d="M118 36 H318 V62 H151 V158 H318 V184 H118 Z" fill="url(#channelMetal)" stroke="#506777" strokeWidth="4" strokeLinejoin="round"/>
      <path d="M151 62 H288 M151 158 H288" stroke="#fff" strokeWidth="5" opacity=".8"/>
      <path d="M118 36 L151 62 L151 158 L118 184" fill="none" stroke="#647887" strokeWidth="3"/>
      <g stroke="#8293a0" strokeWidth="1.5" strokeDasharray="5 5"><path d="M72 36V184M62 36H104M62 184H104"/></g>
    </svg>
  )
  if (type === 'tank') return (
    <svg viewBox="0 0 420 220" role="img" aria-label="تصویر شماتیک مخزن پنلی گالوانیزه">
      <defs><linearGradient id="tankMetal" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#f7fafc"/><stop offset=".5" stopColor="#c0ccd5"/><stop offset="1" stopColor="#8395a2"/></linearGradient></defs>
      <path d="M90 72 L210 30 L332 72 L210 114Z" fill="#e9eff3" stroke="#526a7a" strokeWidth="3"/>
      <path d="M90 72 V172 L210 210 V114Z" fill="url(#tankMetal)" stroke="#526a7a" strokeWidth="3"/>
      <path d="M210 114 V210 L332 172 V72Z" fill="#aebdc7" stroke="#526a7a" strokeWidth="3"/>
      <g fill="none" stroke="#718493" strokeWidth="2"><path d="M130 58L130 185M170 44L170 198M250 44L250 198M292 58L292 185"/><path d="M90 105L210 147L332 105M90 139L210 181L332 139"/></g>
      <g fill="#f8fbfd" stroke="#718493" strokeWidth="2"><circle cx="150" cy="91" r="4"/><circle cx="210" cy="111" r="4"/><circle cx="270" cy="91" r="4"/></g>
    </svg>
  )
  return (
    <svg viewBox="0 0 420 220" role="img" aria-label="تصویر شماتیک سینی کابل">
      <defs><linearGradient id="trayMetal" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#f7fafc"/><stop offset="1" stopColor="#9aaab6"/></linearGradient></defs>
      <path d="M72 78 L300 40 L365 75 L137 114Z" fill="#dce5eb" stroke="#566e7e" strokeWidth="3"/>
      <path d="M137 114 L365 75 V151 L137 190Z" fill="url(#trayMetal)" stroke="#566e7e" strokeWidth="3"/>
      <path d="M72 78 V154 L137 190 V114Z" fill="#aebdc7" stroke="#566e7e" strokeWidth="3"/>
      <g stroke="#647b8a" strokeWidth="4"><path d="M160 111L160 186M192 105L192 180M224 99L224 174M256 93L256 168M288 87L288 162M320 81L320 156"/></g>
      <path d="M84 91L137 121M84 115L137 145M84 139L137 169" stroke="#f8fbfd" strokeWidth="3"/>
    </svg>
  )
}

function ProductCard({ product }) {
  return (
    <article className="mw-industrial-product" id={product.id}>
      <div className="mw-industrial-visual">
        <span className="mw-industrial-number">{product.number}</span>
        <ProductDrawing type={product.drawing} />
      </div>
      <div className="mw-industrial-product-copy">
        <span className="mw-industrial-subtitle">{product.subtitle}</span>
        <h3>{product.title}</h3>
        <p>{product.description}</p>
        <div className="mw-industrial-detail-grid">
          <div>
            <h4>انواع و مدل‌ها</h4>
            <ul>{product.models.map((model) => <li key={model}>{model}</li>)}</ul>
          </div>
          <div>
            <h4>موارد مصرف</h4>
            <ul>{product.uses.map((use) => <li key={use}>{use}</li>)}</ul>
          </div>
        </div>
        <a className="mw-industrial-order" href={'https://wa.me/989149458870?text=' + encodeURIComponent('سلام، برای محصول ' + product.title + ' درخواست اطلاعات و ثبت سفارش دارم. لطفاً راهنمایی بفرمایید.')} target="_blank" rel="noopener noreferrer">
          درخواست سفارش و اطلاعات بیشتر <span aria-hidden="true">←</span>
        </a>
      </div>
    </article>
  )
}

export default function IndustrialCatalog() {
  return (
    <section className="mw-industrial" id="mw-industrial" aria-labelledby="mw-industrial-title">
      <div className="mw-industrial-heading">
        <span>تولیدات و خدمات صنعتی</span>
        <h2 id="mw-industrial-title">محصولات و توانمندی‌های تولید</h2>
        <p>معرفی محصولات، مدل‌ها و کاربردها؛ تولید و سفارش‌سازی بر اساس نقشه و مشخصات پروژه.</p>
      </div>

      <div className="mw-industrial-products">
        {products.map((product) => <ProductCard key={product.id} product={product} />)}
      </div>

      <section className="mw-industrial-services" aria-labelledby="mw-industrial-services-title">
        <div className="mw-industrial-services-heading">
          <span>خدمات ساخت و تولید</span>
          <h3 id="mw-industrial-services-title">خدمات صنعتی و سفارش تولید عمده</h3>
          <p>پذیرش سفارش ساخت قطعات و مجموعه‌های فلزی طبق نقشه، نمونه یا مشخصات فنی مورد توافق.</p>
        </div>
        <div className="mw-industrial-service-grid">
          <article><span className="mw-industrial-service-icon">⌁</span><h4>خدمات نورد</h4><p>نورد ورق و فرم‌دهی قطعات فلزی متناسب با شعاع، ابعاد و نقشه سفارش.</p></article>
          <article><span className="mw-industrial-service-icon">⌗</span><h4>برش و خدمات CNC</h4><p>برش قطعات فلزی و آماده‌سازی اجزا بر اساس فایل یا نقشه فنی مشتری.</p></article>
          <article><span className="mw-industrial-service-icon">⚙</span><h4>سفارش تولید عمده</h4><p>بررسی سفارش‌های تیراژدار، ساخت قطعات تکرارشونده و همکاری با مجموعه‌های صنعتی.</p></article>
        </div>
        <a className="mw-industrial-general-order" href="https://wa.me/989149458870?text=%D8%B3%D9%84%D8%A7%D9%85%D8%8C%20%D8%A8%D8%B1%D8%A7%DB%8C%20%D8%AE%D8%AF%D9%85%D8%A7%D8%AA%20%D9%86%D9%88%D8%B1%D8%AF%D8%8C%20CNC%20%DB%8C%D8%A7%20%D8%B3%D9%81%D8%A7%D8%B1%D8%B4%20%D8%AA%D9%88%D9%84%DB%8C%D8%AF%20%D8%B9%D9%85%D8%AF%D9%87%20%D8%AF%D8%B1%D8%AE%D9%88%D8%A7%D8%B3%D8%AA%20%D8%B1%D8%A7%D9%87%D9%86%D9%85%D8%A7%DB%8C%DB%8C%20%D8%AF%D8%A7%D8%B1%D9%85." target="_blank" rel="noopener noreferrer">ثبت درخواست خدمات صنعتی</a>
      </section>
      <p className="mw-industrial-note">ابعاد، ضخامت، نوع پوشش و جزئیات نهایی هر محصول پس از بررسی نقشه و نیاز پروژه مشخص می‌شود.</p>
    </section>
  )
}
