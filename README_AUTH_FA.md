# بستهٔ آزمایشی حساب کاربری مهندس وال‌پست

این بسته فرم ورود/ثبت‌نام و APIهای سمت سرور Cloudflare Pages Functions را اضافه می‌کند. فایل `src/App.jsx` جایگزین نسخهٔ فعلی می‌شود. پوشهٔ `functions` باید در ریشهٔ مخزن باشد؛ فایل آزمایشی قبلی `functions/api/db-check.js` نیز در این بسته حفظ شده است.

## قبل از نصب

در Cloudflare Dashboard > D1 > `mohandes-wallpost-db` > Console، این SQL را اجرا کنید:

```sql
CREATE TABLE IF NOT EXISTS auth_rate_limits (
  bucket TEXT PRIMARY KEY,
  window_started_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  blocked_until INTEGER NOT NULL DEFAULT 0
);
```

جداول `users` و `sessions` نیز باید قبلاً ایجاد شده باشند.

## نصب فایل‌ها

1. از فایل فعلی `src/App.jsx` پشتیبان بگیرید.
2. ZIP را باز کنید و محتویات آن را در ریشهٔ پروژهٔ `C:\Users\ss\projects\mohandes-wallpost` کپی کنید.
3. اجازه دهید `src/App.jsx` جایگزین شود و پوشهٔ `functions` با پوشهٔ موجود ادغام شود. اگر Windows پرسید فایل‌ها را جایگزین کند، تنها فایل‌های هم‌نام همین بسته را جایگزین کنید. `functions/api/db-check.js` باقی مانده است.
4. در ترمینال پروژه اجرا کنید:

```powershell
git status --short
```

این بسته به `DB` D1 binding نیاز دارد و مسیرهای API آن عبارتند از:

- `GET /api/auth/me`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/db-check` (آزمایش قبلی)

## محدودیت نسخه

این یک پیاده‌سازی آزمایشی حساب کاربری است. رمزها با PBKDF2-HMAC-SHA-256 و salt تصادفی هش می‌شوند، نشست‌ها با cookie از نوع HttpOnly/Secure/SameSite ذخیره می‌شوند و برای ورود/ثبت‌نام محدودیت نرخ در D1 دارد. با این حال، تأیید ایمیل، بازیابی رمز عبور، CAPTCHA/Turnstile و بازبینی امنیتی مستقل هنوز فعال نیستند؛ پیش از استفادهٔ عمومی واقعی، باید این موارد تکمیل شوند. پروژه‌ها و فایل‌های نقشه هنوز به D1/R2 متصل نشده‌اند و در این نسخه داده‌های محلی هر حساب روی همان مرورگر جدا می‌شوند.
