const form = document.getElementById('login-form');
const statusBox = document.getElementById('status');
const button = document.getElementById('submit');

function showStatus(message) {
  if (statusBox) statusBox.textContent = message;
}

async function checkExistingAdminSession() {
  try {
    const response = await fetch('/api/auth/me', {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    const data = await response.json().catch(() => ({}));
    if (response.ok && data.ok && data.user && data.user.role === 'admin') {
      showStatus('نشست مدیر تأیید شد؛ در حال انتقال به پنل…');
      window.location.replace('/?admin=1');
    }
  } catch {
    showStatus('برای ورود، ایمیل و رمز عبور را وارد کنید.');
  }
}

if (form && button && statusBox) {
  checkExistingAdminSession();

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (button.disabled) return;

    button.disabled = true;
    showStatus('در حال بررسی اطلاعات…');

    try {
      const email = document.getElementById('email')?.value?.trim() || '';
      const password = document.getElementById('password')?.value || '';
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data.ok || !data.user) {
        throw new Error(data.message || 'ورود انجام نشد. لطفاً دوباره تلاش کنید.');
      }

      if (data.user.role !== 'admin') {
        await fetch('/api/auth/logout', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: '{}',
        }).catch(() => {});
        throw new Error('این حساب دسترسی مدیر ندارد.');
      }

      showStatus('ورود موفق بود؛ در حال انتقال به پنل مدیریت…');
      window.location.assign('/?admin=1');
    } catch (error) {
      showStatus(error instanceof Error ? error.message : 'ارتباط با سرور برقرار نشد.');
      button.disabled = false;
    }
  });
} else {
  console.error('Admin login form elements are missing.');
}
