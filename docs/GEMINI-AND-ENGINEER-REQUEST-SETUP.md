# تنظیمات امن Gemini و فرم درخواست مهندس

این تغییرات روی شاخه مستقل انجام شده‌اند و تا زمان ادغام Pull Request به Production منتشر نمی‌شوند.

## Cloudflare Pages

در داشبورد Cloudflare به مسیر زیر بروید:

Workers & Pages → moh​​andes-wallpost → Settings → Variables and Secrets

برای هر دو محیط **Production** و **Preview** متغیرهای زیر را اضافه کنید. مقادیر محرمانه را با نوع **Secret** ثبت کنید:

| نام متغیر | نوع | کاربرد |
|---|---|---|
| `GEMINI_API_KEY` | Secret | کلید Gemini API برای Gemini 2.5 Flash |
| `TELEGRAM_BOT_TOKEN` | Secret | توکن ربات تلگرام ساخته‌شده با BotFather |
| `TELEGRAM_CHAT_ID` | Secret | شناسه گفتگوی مقصد تلگرام |
| `RESEND_API_KEY` | Secret | کلید سرویس ایمیل Resend؛ اگر از قبل ثبت شده، همان را نگه دارید |
| `ENGINEER_REQUEST_TO` | Variable | ایمیل دریافت‌کننده درخواست‌ها |
| `ENGINEER_REQUEST_FROM` | Variable | فرستنده تأییدشده در Resend، مانند آدرس دامنه تأییدشده شما |

مقدار کلید Gemini را در کد مرورگر، GitHub، فایل‌های پروژه یا گفتگو قرار ندهید. فقط در Secretهای Cloudflare ثبت شود.

## تنظیم تلگرام

1. در تلگرام با BotFather یک ربات بسازید و توکن آن را فقط در Secret با نام `TELEGRAM_BOT_TOKEN` قرار دهید.
2. ربات را به گفتگوی مقصد یا گروه موردنظر اضافه کنید.
3. شناسه مقصد را در `TELEGRAM_CHAT_ID` ثبت کنید.
4. برای گروه، ربات باید مجوز ارسال پیام و فایل داشته باشد.

## تنظیم ایمیل

1. در Resend، دامنه فرستنده را تأیید کنید.
2. کلید Resend موجود را در `RESEND_API_KEY` نگه دارید.
3. نشانی تأییدشده فرستنده را در `ENGINEER_REQUEST_FROM` و ایمیل دریافت‌کننده را در `ENGINEER_REQUEST_TO` ثبت کنید.

## مسیرهای API

- `POST /api/ai`: گفتگوی Gemini با تاریخچه، زمینه قیمت محصولات و فایل PDF/JPG/PNG.
- `POST /api/analyze-plan`: تحلیل ساختاریافته نقشه با Gemini؛ همچنان تأیید امنیتی Turnstile فعلی را لازم دارد.
- `POST /api/engineer-request`: اعتبارسنجی نام، موبایل، شهر و فایل و ارسال به هر دو مقصد تلگرام و ایمیل.

در صورت موفقیت فقط یکی از دو مسیر، پاسخ API وضعیت جداگانه هر مسیر را گزارش می‌کند. محدودیت Gemini برابر ۲۰ درخواست در ساعت برای هر IP و محدودیت فرم درخواست مهندس ۵ درخواست در ساعت برای هر IP است.

## انتشار

پس از افزودن متغیرها، Pull Request را بررسی کنید. ابتدا Preview را آزمایش کنید؛ سپس پس از تأیید آزمون‌ها آن را به `master` ادغام کنید تا Cloudflare Pages نسخه Production را بسازد.
