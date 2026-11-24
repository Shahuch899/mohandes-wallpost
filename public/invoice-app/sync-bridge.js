(function(){
'use strict';
const button=document.getElementById('sync-archive');
const status=document.getElementById('archive-sync-status');
if(!button||!status)return;
button.addEventListener('click',function(){
 status.textContent='کلیک دریافت شد؛ در حال بررسی اتصال برنامه…';
 status.style.color='#25674d';
 status.style.fontWeight='700';
 if(typeof window.mwSyncArchiveWithServer==='function'){
  window.mwSyncArchiveWithServer();
 }else{
  status.textContent='کلیک ثبت شد، اما کد همگام‌سازی بارگذاری نشده است. فاکتورهای ذخیره‌شده دست‌نخورده باقی مانده‌اند.';
  status.style.color='#a63d35';
 }
});
})();
