import { useEffect, useState } from 'react'
import './IndustrialCatalog.css'

const products = [
  {
    id: 'guardrail', number: '01', title: 'گاردریل و متعلقات',
    subtitle: 'سامانه حفاظ ایمنی مسیرهای تردد',
    description: 'گاردریل، مانع ایمنی غیرفعالی است که در حاشیه راه، میانه مسیر یا نقاط پرخطر نصب می‌شود تا در برخورد خودرو، شدت پیامد تصادف را کاهش دهد و وسیله نقلیه را در محدوده ایمن‌تری هدایت کند. گاردریل یک سیستم کامل است و عملکرد آن فقط به تیر موج‌دار وابسته نیست؛ پایه، فاصله‌انداز، پیچ و مهره، قطعات ابتدا و انتها، نحوه اتصال و شرایط بستر نیز اهمیت دارند.',
    models: ['ورق فولادی ST37 و ST52 همراه با پایه', 'تیر دو موج W-Beam برای کاربردهای متداول راه', 'تیر سه موج Thrie-Beam برای سامانه‌هایی که طبق طراحی به مقطع عمیق‌تر نیاز دارند', 'پایه‌های فولادی، فاصله‌انداز و لقمه اتصال', 'قطعات انتهایی، رابط‌ها، پیچ و مهره و متعلقات نصب'],
    specs: ['طول، عرض مقطع و ضخامت ورق طبق نقشه و استاندارد پروژه', 'جنس فولاد و رده مقاومتی مطابق اسناد فنی کارفرما', 'پوشش گالوانیزه گرم یا پوشش مورد تأیید پروژه', 'الگوی سوراخ‌کاری و فاصله پایه‌ها بر اساس نقشه اجرایی'],
    uses: ['حاشیه بزرگراه‌ها، آزادراه‌ها و راه‌های برون‌شهری', 'قوس‌ها، شیب‌ها، پرتگاه‌ها و مجاورت موانع ثابت پس از طراحی ایمنی', 'جداکننده میانی مسیرها و برخی محوطه‌های صنعتی'],
    caution: 'انتخاب نوع گاردریل، سطح عملکرد، فاصله پایه‌ها و جزئیات انتهایی باید با طرح ایمنی راه و الزامات مرجع پروژه تطبیق داده شود؛ ابعاد نمونه را نمی‌توان بدون بررسی به همه مسیرها تعمیم داد.',
  },
  {
    id: 'c-channel', number: '02', title: 'پروفیل C (سی‌چنل) و سازه پنل خورشیدی',
    subtitle: 'تولید مقاطع باز فولادی',
    description: 'پروفیل C از شکل‌دهی ورق فولادی به مقطع باز ساخته می‌شود. این مقطع به دلیل وزن نسبتاً کم، قابلیت اتصال و امکان تولید در طول‌های سفارشی در زیرسازی، قاب‌ها و سازه‌های سبک کاربرد دارد. وجود یا نبود لبه برگشتی، ضخامت ورق، کیفیت خم‌ها و تلرانس ابعادی باید در سفارش مشخص شود.',
    models: ['C ساده بدون لبه برگشتی', 'C لبه‌دار (Lipped Channel) برای افزایش سختی لبه‌ها', 'مقاطع سفارشی با جان، بال و لبه برگشتی طبق نقشه', 'ورق سیاه، روغنی یا گالوانیزه بر اساس شرایط بهره‌برداری'],
    specs: ['ارتفاع جان، عرض بال و اندازه لبه برگشتی', 'ضخامت و گرید ورق، شعاع خم و تلرانس ابعادی', 'طول شاخه و نوع سوراخ‌کاری یا پانچ', 'نوع پوشش سطحی و الزامات کنترل کیفیت'],
    uses: ['سازه و استراکچر پنل خورشیدی', 'زیرسازی سقف، دیوار و نما', 'ساخت قاب، شاسی، ساپورت و اجزای سازه سبک', 'سازه‌های گلخانه‌ای، انبارها و تجهیزات صنعتی با طراحی مناسب'],
    caution: 'ظرفیت باربری پروفیل فقط از روی نام C یا ابعاد ظاهری قابل تعیین نیست؛ ضخامت، مشخصات فولاد، مهاربندی و شرایط تکیه‌گاهی باید در محاسبات سازه‌ای بررسی شوند.',
  },
  {
    id: 'modular-tank', number: '03', title: 'مخزن پنلی و مدولار گالوانیزه',
    subtitle: 'مخزن مونتاژی با پنل‌های پیچ‌ومهره‌ای',
    description: 'مخزن مدولار از پنل‌های فولادی فرم‌دار تشکیل می‌شود که در محل پروژه به یکدیگر متصل می‌شوند. پنل‌های برجسته به کنترل تغییرشکل ورق کمک می‌کنند و امکان حمل و مونتاژ مرحله‌ای را فراهم می‌سازند. آب‌بندی اتصالات، طراحی کف و سقف، مهاربندی دیواره‌ها و جزئیات نازل‌ها باید متناسب با حجم، ارتفاع آب و شرایط نصب تعیین شود.',
    models: ['پنل‌های برجسته دیواره در ابعاد مدولار', 'پنل کف، سقف و قطعات کنج و لبه', 'اتصال هم‌پوشانی یا اتصال فلنجی طبق طرح ساخت', 'گسکت آب‌بند، پیچ و مهره، نردبان، دریچه و نازل‌ها'],
    specs: ['ظرفیت و ابعاد کلی مخزن و تعداد ردیف پنل‌ها', 'ضخامت و گرید ورق هر ردیف بر اساس فشار هیدرواستاتیک', 'ابعاد برجستگی، الگوی پیچ‌ها و جزئیات لبه پنل', 'نوع گسکت سازگار با سیال، دما و شرایط بهداشتی', 'نوع فونداسیون، مهاربندی و جزئیات ورودی و خروجی'],
    uses: ['ذخیره آب مصرفی ساختمان و مجتمع‌ها با پوشش داخلی مناسب و تأیید بهداشتی', 'ذخیره آب آتش‌نشانی و خدماتی', 'کاربری کشاورزی و صنعتی با انتخاب پوشش و آب‌بند سازگار'],
    caution: 'برای آب شرب، صرف گالوانیزه بودن ورق کافی نیست؛ سازگاری پوشش و گسکت با آب آشامیدنی و الزامات بهداشتی باید مستند و تأیید شود. ضخامت پنل‌ها نیز باید با محاسبه فشار آب تعیین شود.',
  },
  {
    id: 'cable-tray', number: '04', title: 'سینی و نردبان کابل',
    subtitle: 'سامانه نگهداری و مسیر‌دهی کابل',
    description: 'سینی کابل و نردبان کابل برای عبور منظم، نگهداری و دسترسی به کابل‌های برق، کنترل و مخابرات استفاده می‌شوند. انتخاب نوع کف، ارتفاع دیواره، عرض، ضخامت ورق، فاصله ساپورت‌ها و نوع پوشش به وزن کابل‌ها، دهانه‌های نصب و شرایط محیطی بستگی دارد.',
    models: ['سینی کف‌پوشیده برای حفاظت مکانیکی بیشتر', 'سینی پانچ‌دار برای تهویه و تخلیه بهتر رطوبت', 'نردبان کابل برای مسیرهای سنگین‌تر و تهویه مناسب', 'زانویی افقی و عمودی، سه‌راهی، چهارراهی، تبدیل و رابط'],
    specs: ['عرض و ارتفاع دیواره و ضخامت ورق', 'طول شاخه و نوع اتصال بین شاخه‌ها', 'فاصله و ظرفیت ساپورت‌ها بر اساس بار کابل', 'گالوانیزه پیش‌ساخته، گالوانیزه گرم پس از ساخت یا پوشش مناسب محیط'],
    uses: ['کارخانه‌ها، سوله‌ها و خطوط تولید', 'ساختمان‌های تجاری، اداری و مراکز داده', 'نیروگاه‌ها، پست‌ها و اتاق‌های تأسیسات'],
    caution: 'برای محیط‌های خورنده، فضای باز یا مسیرهای دارای بار کابل زیاد، انتخاب پوشش و فاصله ساپورت باید با شرایط واقعی نصب هماهنگ شود.',
  },
  {
    id: 'light-pole', number: '05', title: 'پایه چراغ برق و پایه تابلو',
    subtitle: 'پایه‌های فولادی گالوانیزه',
    description: 'ساخت پایه روشنایی و پایه تابلو گالوانیزه، از جمله پایه هشت‌وجهی، در ارتفاع‌های سفارشی.',
    models: ['پایه روشنایی هشت‌وجهی', 'پایه یک‌بازو و چندبازو', 'پایه تابلو'],
    specs: ['ارتفاع و ضخامت ورق', 'تعداد و طول بازو', 'ابعاد صفحه پای ستون و تعداد'],
    uses: ['خیابان و بلوار', 'پارک و محوطه', 'تابلوهای راه و شهری'],
    caution: 'ضخامت و فونداسیون باید با ارتفاع، بار باد و وزن تجهیزات هماهنگ شود.',
  },
  {
    id: 'camera-pole', number: '06', title: 'پایه دوربین',
    subtitle: 'پایه دوربین نظارتی و ترافیکی',
    description: 'ساخت پایه دوربین مداربسته و ترافیکی با ارتفاع و بازوی سفارشی.',
    models: ['پایه ساده', 'پایه بازودار', 'پایه با دریچه دسترسی'],
    specs: ['ارتفاع و طول بازو', 'وزن تجهیزات', 'نوع پوشش و تعداد'],
    uses: ['معابر و تقاطع‌ها', 'کارخانه و انبار', 'محوطه پروژه‌ها'],
    caution: 'برای تصویر بدون لرزش، سختی پایه و فونداسیون باید بررسی شود.',
  },
  {
    id: 'greenhouse', number: '07', title: 'سازه گلخانه‌ای',
    subtitle: 'اسکلت فلزی گلخانه',
    description: 'طراحی و ساخت سازه فلزی گلخانه متناسب با ابعاد زمین و نوع پوشش.',
    models: ['گلخانه تک‌دهانه', 'گلخانه چنددهانه'],
    specs: ['طول و عرض زمین', 'ارتفاع و عرض دهانه', 'نوع پوشش و شهر پروژه'],
    uses: ['کشت سبزی و صیفی', 'پرورش گل و نهال'],
    caution: 'مقاطع سازه باید با شرایط باد و برف محل پروژه انتخاب شوند.',
  },
  {
    id: 'steel-structure', number: '08', title: 'سوله و اسکلت فلزی ساختمان',
    subtitle: 'ساخت بر اساس نقشه',
    description: 'ساخت سوله و اسکلت فلزی ساختمان بر اساس نقشه و نیاز پروژه.',
    models: ['سوله صنعتی و انبار', 'اسکلت فلزی ساختمان', 'سازه‌های سبک'],
    specs: ['نقشه سازه و معماری', 'دهانه، طول و ارتفاع', 'کاربری و شهر پروژه'],
    uses: ['کارخانه و کارگاه', 'انبار و سالن', 'ساختمان مسکونی و تجاری'],
    caution: 'ساخت و نصب باید مطابق نقشه و محاسبات تأییدشده انجام شود.',
  },
]

const galvanizingServices = [
  {
    title: 'گالوانیزه گرم قطعات فولادی',
    text: 'در این روش، قطعه پس از چربی‌گیری، زنگ‌زدایی و آماده‌سازی سطح، در وان روی مذاب غوطه‌ور می‌شود تا پوشش متالورژیکی روی ـ آهن روی سطح و لبه‌ها شکل بگیرد. این روش برای قطعاتی که حفاظت خوردگی بادوام می‌خواهند مناسب است؛ مشروط به اینکه ابعاد قطعه با ظرفیت خط و وان مجری هماهنگ باشد.',
    uses: 'پایه‌ها و متعلقات گاردریل، سازه‌ها و اتصالات فولادی، نرده و حفاظ، ساپورت‌ها، قطعات صنعتی و تجهیزات فضای باز.',
    note: 'پیش از پذیرش، ابعاد، وزن، محل سوراخ‌های تخلیه و هواگیری، وضعیت جوش‌ها و امکان آویزان‌کردن قطعه بررسی می‌شود.',
  },
  {
    title: 'پوشش روی سرد و ترمیم موضعی',
    text: 'پوشش‌های غنی از روی که با قلم‌مو یا اسپری اجرا می‌شوند، برای ترمیم نواحی کوچک آسیب‌دیده یا محافظت موضعی به کار می‌روند. این فرآیند از نظر فنی معادل گالوانیزه گرمِ غوطه‌وری نیست و نباید بدون مشخصات فنی، جایگزین آن معرفی شود.',
    uses: 'ترمیم محل برش یا جوش در موارد مجاز، اصلاح آسیب حمل‌ونقل و نگهداری موضعی قطعات پوشش‌دار.',
    note: 'نوع محصول، آماده‌سازی سطح، ضخامت خشک و روش اجرا باید مطابق دستورالعمل سازنده و مشخصات پروژه باشد.',
  },
]

const builtinPhotos = [
  { id: 't1', section: 'modular-tank', caption: 'مخزن مدولار گالوانیزه همراه لوله‌کشی و پمپ', src: '/images/tank/1.jpg' },
  { id: 't2', section: 'modular-tank', caption: 'مخزن پنلی نصب‌شده در موتورخانه', src: '/images/tank/2.jpg' },
  { id: 't3', section: 'modular-tank', caption: 'مخزن مدولار با نردبان دسترسی', src: '/images/tank/3.jpg' },
  { id: 't4', section: 'modular-tank', caption: 'پنل‌ها و اتصالات بدنه مخزن', src: '/images/tank/4.jpg' },
  { id: 't5', section: 'modular-tank', caption: 'جزئیات اتصال پیچ‌ومهره‌ای پنل‌ها', src: '/images/tank/5.jpg' },
  { id: 't6', section: 'modular-tank', caption: 'شیرآلات و خطوط کنار مخزن', src: '/images/tank/6.jpg' },
  { id: 'g1', section: 'guardrail', caption: 'تیر گاردریل سه‌موج در کارگاه', src: '/images/guardrail/1.jpg' },
  { id: 'g2', section: 'guardrail', caption: 'اتصال گاردریل به پایه', src: '/images/guardrail/2.jpg' },
  { id: 'g3', section: 'guardrail', caption: 'بارگیری قطعات گالوانیزه', src: '/images/guardrail/3.jpg' },
  { id: 'g4', section: 'guardrail', caption: 'قطعات فلزی در کارگاه', src: '/images/guardrail/4.jpg' },
  { id: 'g5', section: 'guardrail', caption: 'بارگیری پایه‌های سوراخ‌کاری‌شده', src: '/images/guardrail/5.jpg' },
  { id: 'g6', section: 'guardrail', caption: 'قطعات و مقاطع گالوانیزه', src: '/images/guardrail/6.jpg' },
  { id: 'g7', section: 'guardrail', caption: 'بارگیری مقاطع گالوانیزه', src: '/images/guardrail/7.jpg' },
  { id: 'g8', section: 'guardrail', caption: 'قطعات گالوانیزه آماده حمل', src: '/images/guardrail/8.jpg' },
  { id: 'g9', section: 'guardrail', caption: 'جابه‌جایی و بارگیری محصولات', src: '/images/guardrail/9.jpg' },
]

const photoSrc = (photo) => photo.src || '/api/photos?id=' + photo.id

function Photos({ photos, section, title }) {
  const items = photos.filter((photo) => photo.section === section)
  if (!items.length) return <div className="mw-photo-placeholder">جای عکس {title}</div>
  return (
    <div className="mw-industrial-photos">
      {items.map((photo) => <figure key={photo.id}>
        <img src={photoSrc(photo)} alt={photo.caption || title} loading="lazy" />
        {photo.caption && <figcaption>{photo.caption}</figcaption>}
      </figure>)}
    </div>
  )
}

function ProductCard({ product, photos }) {
  const message = encodeURIComponent('سلام، برای ' + product.title + ' درخواست اطلاعات فنی و استعلام تولید دارم.')
  return (
    <article className="mw-industrial-product" id={product.id}>
      <div className="mw-industrial-visual">
        <span className="mw-industrial-number">{product.number}</span>
        <Photos photos={photos} section={product.id} title={product.title} />
      </div>
      <div className="mw-industrial-product-copy">
        <span className="mw-industrial-subtitle">{product.subtitle}</span>
        <h3>{product.title}</h3>
        <p>{product.description}</p>
        <div className="mw-industrial-detail-grid">
          <div><h4>انواع و مدل‌ها</h4><ul>{product.models.map((item) => <li key={item}>{item}</li>)}</ul></div>
          <div><h4>مشخصات قابل سفارش</h4><ul>{product.specs.map((item) => <li key={item}>{item}</li>)}</ul></div>
          <div><h4>موارد مصرف</h4><ul>{product.uses.map((item) => <li key={item}>{item}</li>)}</ul></div>
          <div className="mw-industrial-caution"><h4>نکته فنی مهم</h4><p>{product.caution}</p></div>
        </div>
        <a className="mw-industrial-order" href={'https://wa.me/989149458870?text=' + message} target="_blank" rel="noopener noreferrer">درخواست سفارش و اطلاعات بیشتر <span aria-hidden="true">←</span></a>
      </div>
    </article>
  )
}

export default function IndustrialCatalog() {
  const [photos, setPhotos] = useState(builtinPhotos)
  useEffect(() => {
    fetch('/api/photos').then((r) => r.json()).then((r) => setPhotos([...(r.photos || []), ...builtinPhotos])).catch(() => {})
  }, [])
  const serviceMessage = encodeURIComponent('سلام، برای خدمات گالوانیزه قطعات فولادی درخواست بررسی و استعلام دارم.')
  return (
    <section className="mw-industrial" id="mw-industrial" aria-labelledby="mw-industrial-title">
      <div className="mw-industrial-heading">
        <span>تولیدات و خدمات صنعتی</span>
        <h2 id="mw-industrial-title">محصولات و توانمندی‌های تولید</h2>
        <p>معرفی کاربرد، مدل‌ها و مشخصات قابل سفارش؛ ساخت بر اساس نقشه و نیاز پروژه.</p>
      </div>
      <nav className="mw-slider" aria-label="مرور سریع محصولات">
        {products.map((product) => <button type="button" key={product.id} onClick={() => document.getElementById(product.id)?.scrollIntoView({ behavior: 'smooth' })}>
          {photos.some((photo) => photo.section === product.id)
            ? <img src={photoSrc(photos.find((photo) => photo.section === product.id))} alt="" />
            : <span className="mw-photo-placeholder">جای عکس</span>}
          <strong>{product.title}</strong>
        </button>)}
      </nav>
      <div className="mw-industrial-products">{products.map((product) => <ProductCard key={product.id} product={product} photos={photos} />)}</div>

      <section className="mw-industrial-services" aria-labelledby="mw-industrial-services-title">
        <div className="mw-industrial-services-heading">
          <span>خدمات پوشش ضدخوردگی</span>
          <h3 id="mw-industrial-services-title">خدمات گالوانیزه و پوشش روی</h3>
          <p>بررسی قطعات و هماهنگی اجرای پوشش متناسب با ابعاد، وزن، شرایط محیطی و مشخصات فنی پروژه.</p>
        </div>
        <Photos photos={photos} section="galvanizing" title="گالوانیزه" />
        <div className="mw-industrial-galvanizing-grid">
          {galvanizingServices.map((service) => <article key={service.title}>
            <h4>{service.title}</h4>
            <p>{service.text}</p>
            <strong>موارد کاربرد</strong><p>{service.uses}</p>
            <div className="mw-industrial-service-note">{service.note}</div>
          </article>)}
        </div>
        <div className="mw-industrial-process">
          <h4>مراحل معمول آماده‌سازی و اجرای گالوانیزه گرم</h4>
          <ol>
            <li><b>بازبینی قطعه:</b> کنترل ابعاد، وزن، جوش‌ها، سوراخ‌های تهویه و تخلیه و امکان آویزکردن.</li>
            <li><b>چربی‌گیری و شست‌وشو:</b> پاک‌کردن روغن، گریس و آلودگی‌های سطحی.</li>
            <li><b>اسیدشویی و فلاکس:</b> حذف زنگ و پوسته اکسیدی و آماده‌سازی سطح برای واکنش با روی.</li>
            <li><b>غوطه‌وری در روی مذاب:</b> تشکیل پوشش روی ـ آهن روی سطوح قابل دسترس قطعه.</li>
            <li><b>خنک‌کاری و بازرسی:</b> بررسی یکنواختی، پیوستگی، ظاهر و ضخامت پوشش طبق مشخصات سفارش.</li>
          </ol>
          <p className="mw-industrial-note">ضخامت پوشش، معیار پذیرش و استاندارد بازرسی باید در سفارش مشخص شود؛ برای نمونه، استانداردهایی مانند ISO 1461 یا ASTM A123 ممکن است بسته به نوع قطعه و قرارداد پروژه کاربرد داشته باشند.</p>
        </div>
        <a className="mw-industrial-general-order" href={'https://wa.me/989149458870?text=' + serviceMessage} target="_blank" rel="noopener noreferrer">ارسال مشخصات قطعه برای بررسی و استعلام گالوانیزه</a>
      </section>

      <section className="mw-industrial-services mw-industrial-other-services" aria-labelledby="mw-industrial-other-title">
        <div className="mw-industrial-services-heading">
          <span>خدمات ساخت و تولید</span>
          <h3 id="mw-industrial-other-title">نورد، CNC، خم و برش؛ پذیرش سفارش عمده</h3>
          <p>سفارش طراحی و ساخت انواع قطعات فلزی شما، تکی یا عمده، پذیرفته می‌شود. نقشه، نمونه یا ایده خود را بفرستید تا امکان ساخت و قیمت بررسی شود.</p>
        </div>
        <div className="mw-industrial-service-grid">
          <article><span className="mw-industrial-service-icon">⌁</span><h4>خدمات نورد و فرم‌دهی</h4><p>فرم‌دهی ورق و تولید مقاطع یا قطعات خم‌کاری‌شده بر اساس شعاع، ابعاد و نقشه سفارش.</p></article>
          <article><span className="mw-industrial-service-icon">⌗</span><h4>برش و خدمات CNC</h4><p>برش و آماده‌سازی قطعات فلزی با توجه به فایل یا نقشه فنی و تلرانس مورد توافق.</p></article>
          <article><span className="mw-industrial-service-icon">⚙</span><h4>تولید سفارشی و تیراژ</h4><p>بررسی سفارش‌های سری‌سازی، قطعات تکرارشونده و همکاری در تأمین مجموعه‌های صنعتی.</p></article>
        </div>
        <a className="mw-industrial-general-order" href="https://wa.me/989149458870?text=%D8%B3%D9%84%D8%A7%D9%85%D8%8C%20%D8%A8%D8%B1%D8%A7%DB%8C%20%D8%AE%D8%AF%D9%85%D8%A7%D8%AA%20%D9%86%D9%88%D8%B1%D8%AF%D8%8C%20%D8%A8%D8%B1%D8%B4%20%DB%8C%D8%A7%20%D8%AA%D9%88%D9%84%DB%8C%D8%AF%20%D8%B3%D9%81%D8%A7%D8%B1%D8%B4%DB%8C%20%D8%AF%D8%B1%D8%AE%D9%88%D8%A7%D8%B3%D8%AA%20%D8%B1%D8%A7%D9%87%D9%86%D9%85%D8%A7%DB%8C%DB%8C%20%D8%AF%D8%A7%D8%B1%D9%85." target="_blank" rel="noopener noreferrer">ثبت درخواست خدمات صنعتی</a>
      </section>
      <section className="mw-industrial-services" id="mw-export">
        <div className="mw-industrial-services-heading">
          <span>صادرات به عراق</span>
          <h3>سنگ و مصالح ساختمانی</h3>
          <p>علاوه بر محصولات فلزی، در کار سنگ و صادرات مصالح ساختمانی هم فعالیم؛ از جمله سابقه صادرات قالب وکیوم سنگ‌فرش.</p>
        </div>
        <div className="mw-industrial-service-grid">
          <article><h4>سنگ ساختمانی</h4><p>تأمین و صادرات سنگ متناسب با کاربرد، ابعاد و مقدار مورد نیاز پروژه.</p></article>
          <article><h4>قالب وکیوم سنگ‌فرش</h4><p>تأمین قالب برای تولید سنگ‌فرش و کف‌پوش؛ طرح و تعداد را اعلام کنید.</p></article>
          <article><h4>سایر مصالح ساختمانی</h4><p>فهرست مصالح مورد نیاز را بفرستید تا امکان تأمین و قیمت بررسی شود.</p></article>
        </div>
        <Photos photos={photos} section="export" title="سنگ و مصالح" />
      </section>
      <section className="mw-industrial-services">
        <div className="mw-industrial-services-heading">
          <h3>چرا خرید از ایران؟</h3>
          <p>برای پیمانکاران و کارفرمایان عراقی، ایران یک گزینه نزدیک و در دسترس برای تأمین مصالح است.</p>
        </div>
        <div className="mw-industrial-service-grid">
          <article><h4>نزدیکی و حمل زمینی</h4><p>مرز زمینی مشترک، حمل با کامیون و پیگیری سفارش را ساده‌تر می‌کند.</p></article>
          <article><h4>قیمت رقابتی</h4><p>امکان مقایسه قیمت ساخت و تأمین در ایران پیش از تصمیم خرید.</p></article>
          <article><h4>کیفیت قابل بررسی</h4><p>جنس، ضخامت و پوشش پیش از تولید مشخص و توافق می‌شود.</p></article>
          <article><h4>ساخت سفارشی</h4><p>تولید طبق نقشه پروژه و همراهی یک مهندس ساختمان در انتخاب مشخصات.</p></article>
        </div>
        <a className="mw-industrial-general-order" href="https://wa.me/989149458870" target="_blank" rel="noopener noreferrer">مشاوره و استعلام خرید</a>
      </section>
      <section className="mw-industrial-services" id="mw-samples">
        <div className="mw-industrial-services-heading"><h3>نمونه کار، بارگیری و ارسال</h3></div>
        <Photos photos={photos} section="projects" title="نمونه کار" />
        <Photos photos={photos} section="shipping" title="بارگیری و ارسال" />
      </section>
      <p className="mw-industrial-note">ابعاد، ضخامت، جنس، نوع پوشش و قیمت نهایی پس از دریافت نقشه یا مشخصات قطعه و بررسی امکان ساخت اعلام می‌شود.</p>
    </section>
  )
}
