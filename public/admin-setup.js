const email = 'shahoob13@gmail.com';
const statusBox = document.getElementById('status');
const requestForm = document.getElementById('request-form');
const verifyForm = document.getElementById('verify-form');
async function post(path, data) {
  const response = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(data) });
  const result = await response.json().catch(() => ({ message: 'پاسخ سرور قابل خواندن نیست.' }));
  if (!response.ok || !result.ok) {
    const detail = Array.isArray(result.missing) && result.missing.length ? ` (${result.missing.join('، ')})` : '';
    const diagnostic = result.diagnostics
      ? `\nتشخیص فنی: نوع کلید=${result.diagnostics.apiKeyValueType || 'نامشخص'}؛ نام‌های RESEND=${(result.diagnostics.resendBindingNames || []).join('، ') || 'هیچ‌کدام'}؛ تطبیق نام=${result.diagnostics.matchingApiKeyNameCount ?? 'نامشخص'}`
      : '';
    throw new Error((result.message || 'درخواست انجام نشد.') + detail + diagnostic);
  }
  return result;
}
requestForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = requestForm.querySelector('button'); button.disabled = true;
  try {
    const result = await post('/api/admin/setup-code', { email });
    requestForm.hidden = true; verifyForm.hidden = false; statusBox.textContent = result.message;
    document.getElementById('code').focus();
  } catch (error) { statusBox.textContent = error.message; button.disabled = false; }
});
verifyForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = verifyForm.querySelector('button'); button.disabled = true;
  const password = document.getElementById('password').value;
  if (password !== document.getElementById('confirm').value) {
    statusBox.textContent = 'دو رمز عبور یکسان نیستند.'; button.disabled = false; return;
  }
  try {
    await post('/api/admin/setup-verify', { email, code: document.getElementById('code').value, password });
    statusBox.textContent = 'حساب مدیر فعال شد؛ در حال انتقال به پنل مدیریت…'; location.replace('/admin');
  } catch (error) { statusBox.textContent = error.message; button.disabled = false; }
});
