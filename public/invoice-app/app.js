(function(){
'use strict';
const STORAGE_KEY='mw_offline_quote_app_v1';
const PRICE_KEY='mw_offline_quote_prices_v1';
const SITE_PRICE_KEY='mw_offline_quote_site_prices_v1';
const INLINE_PRICE_KEY='mw_offline_quote_inline_price_overrides_v1';
const COST_SETTINGS_KEY='mw_invoice_profit_cost_settings_v1';
const ARCHIVE_KEY='mw_offline_quote_archive_v1';
const DELETED_ARCHIVE_KEY='mw_offline_quote_deleted_archive_v1';
// archive-v2 keeps invoice and payment history on this device.
const DEFAULT_VAT_RATE=10;
const DENSITY=7850;
const moneyFormatter=new Intl.NumberFormat('fa-IR');
const numberFormatter=new Intl.NumberFormat('fa-IR',{maximumFractionDigits:0});
const $=function(selector){return document.querySelector(selector)};
const $$=function(selector){return Array.from(document.querySelectorAll(selector))};
function digits(value){return String(value==null?'':value).replace(/[۰-۹]/g,function(c){return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))}).replace(/[٠-٩]/g,function(c){return String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))}).replace(/[٬،, ]/g,'')}
function numeric(value){const n=Number(digits(value));return Number.isFinite(n)?n:0}
function fa(value){return numberFormatter.format(Math.round(Number(value)||0))}
function toman(value){return fa(value)+' تومان'}
function roundPrice(value){return Math.round(Math.max(0,value)/1000)*1000}
function weightKg(lengthCm,widthCm,thicknessMm){return lengthCm*widthCm*thicknessMm*DENSITY/10000000}
function calculatedPrice(weight,rate){return roundPrice(weight*rate*1.015*1.30)}
function makeCatalog(){
 const rows=[];
 for(const wall of [10,15,20]){
  const web=wall+0.5;
  for(const length of [20,30,40]){
   const developed=Math.ceil(web+14);
   const weight=weightKg(length,developed,2);
   rows.push({id:'interrupted-'+wall+'-'+length,name:'ناودانی منقطع '+length+' سانتی‌متر',dimensions:length+' × '+web+' × 7 سانتی‌متر',wall:wall,unit:'عدد',group:'ناودانی منقطع',weight:weight,base:calculatedPrice(weight,185000),rust:calculatedPrice(weight,200000)});
  }
  const uWeight=weightKg(300,web+10,2);
  rows.push({id:'u-post-'+wall,name:'وادار انتهایی U',dimensions:'300 × '+web+' × 5 سانتی‌متر',wall:wall,unit:'عدد',group:'وادار انتهایی',weight:uWeight,base:calculatedPrice(uWeight,185000),rust:calculatedPrice(uWeight,200000)});
  const hWeight=weightKg(300,web+20,2);
  rows.push({id:'h-post-'+wall,name:'وادار میانی H',dimensions:'300 × '+web+' × 5 سانتی‌متر',wall:wall,unit:'عدد',group:'وادار میانی',weight:hWeight,base:calculatedPrice(hWeight,185000),rust:calculatedPrice(hWeight,200000)});
  const slidingWeb=wall+1;
  const slidingWeight=weightKg(20,slidingWeb+10,2);
  rows.push({id:'sliding-'+wall,name:'ناودانی کشویی سقفی',dimensions:'20 × '+slidingWeb+' × 5 سانتی‌متر',wall:wall,unit:'عدد',group:'ناودانی کشویی',weight:slidingWeight,base:calculatedPrice(slidingWeight,185000),rust:calculatedPrice(slidingWeight,200000)});
 }
 for(const width of [10,20]){
  for(const thick of [3,4,5]){
   const weight=weightKg(20,width,thick);
   rows.push({id:'base-plate-'+width+'x20x'+thick,name:'صفحه زیر وادار '+width+'×20',dimensions:width+' × 20 سانتی‌متر، ضخامت '+thick+' میلی‌متر',wall:null,unit:'عدد',group:'اتصالات و پلیت‌ها',weight:weight,base:calculatedPrice(weight,185000),rust:calculatedPrice(weight,200000)});
  }
 }
 rows.push({id:'anchor-hsa-m10x90',name:'انکر بولت HSA سایز 10×90',dimensions:'سایز 10×90',wall:null,unit:'عدد',group:'اتصالات و پلیت‌ها',weight:0,base:140000,rust:140000});
 rows.push({id:'anchor-hsa-m8x75',name:'انکر بولت HSA سایز 8×75',dimensions:'سایز 8×75',wall:null,unit:'عدد',group:'اتصالات و پلیت‌ها',weight:0,base:110000,rust:110000});
 rows.push({id:'screw-rawlplug-8',name:'پیچ و رول‌پلاک شماره 8',dimensions:'شماره 8',wall:null,unit:'ست',group:'اتصالات و پلیت‌ها',weight:0,base:12000,rust:12000});
 return rows;
}
let catalog=makeCatalog();
let byId=Object.fromEntries(catalog.map(function(p){return[p.id,p]}));
function readJson(key,fallback){try{const raw=localStorage.getItem(key);return raw?JSON.parse(raw):fallback}catch(e){return fallback}}
function loadPriceBook(){
 const saved=readJson(PRICE_KEY,{});
 const result={};
 catalog.forEach(function(p){
  const s=saved&&saved[p.id]?saved[p.id]:{};
  result[p.id]={
   base:s.base!==undefined&&Number.isFinite(Number(s.base))&&Number(s.base)>=0?Math.round(Number(s.base)):p.base,
   rust:s.rust!==undefined&&Number.isFinite(Number(s.rust))&&Number(s.rust)>=0?Math.round(Number(s.rust)):p.rust
  };
 });
 return result;
}
let prices=loadPriceBook();
const savedCostSettings=readJson(COST_SETTINGS_KEY,{});
let catalogSteelRatePerKg=Math.max(1000,Math.min(10000000,Math.round(numeric(savedCostSettings.steelRatePerKg)||185000)));
let catalogCostOverheadPercent=Math.max(0,Math.min(100,Number.isFinite(Number(savedCostSettings.overheadPercent))?Number(savedCostSettings.overheadPercent):10));
let inlinePriceOverrides=readJson(INLINE_PRICE_KEY,{});
if(!inlinePriceOverrides||typeof inlinePriceOverrides!=='object'||Array.isArray(inlinePriceOverrides))inlinePriceOverrides={};
function savePrices(){try{localStorage.setItem(PRICE_KEY,JSON.stringify(prices));$('#save-indicator').textContent='قیمت‌ها ذخیره شد'}catch(e){showStatus('ذخیره قیمت‌ها در این مرورگر امکان‌پذیر نیست. از پشتیبان استفاده کن.',true)}}
function refreshSelectedPriceSnapshots(){
 if(activeArchiveId)return;
 Object.keys(selected).forEach(function(id){
  if(!prices[id]||!selected[id])return;
  selected[id].basePrice=prices[id].base;
  selected[id].rustPrice=prices[id].rust;
 });
}
async function syncCatalogFromWebsite(){
 if(!navigator.onLine)return false;
 try{
  const response=await fetch('/api/products',{credentials:'same-origin',cache:'no-store'});
  if(!response.ok)throw new Error('catalog request failed');
  const payload=await response.json();
  if(!payload.ok||!Array.isArray(payload.products)||!payload.products.length)throw new Error('invalid catalog');
  const oldById=byId,previousPrices=prices,previousSitePrices=readJson(SITE_PRICE_KEY,{}),nextSitePrices={};
  const nextCatalog=payload.products.filter(function(p){return p&&typeof p.id==='string'&&p.id&&Number.isFinite(Number(p.priceToman))});
  if(!nextCatalog.length)throw new Error('empty catalog');
  const nextSteelRate=Number(payload.basePricePerKg);
  const nextOverhead=Number(payload.costOverheadPercent);
  if(Number.isFinite(nextSteelRate)&&nextSteelRate>=1000&&nextSteelRate<=10000000)catalogSteelRatePerKg=Math.round(nextSteelRate);
  if(Number.isFinite(nextOverhead)&&nextOverhead>=0&&nextOverhead<=100)catalogCostOverheadPercent=nextOverhead;
  try{localStorage.setItem(COST_SETTINGS_KEY,JSON.stringify({steelRatePerKg:catalogSteelRatePerKg,overheadPercent:catalogCostOverheadPercent}))}catch(e){}
  const nextPrices={};
  nextCatalog.forEach(function(p){
   const old=oldById[p.id],saved=previousPrices[p.id]||{};
   const baseline=previousSitePrices[p.id]||{};
   const oldBase=Number.isFinite(Number(baseline.base))?Number(baseline.base):(old?Number(old.base):NaN);
   const oldRust=Number.isFinite(Number(baseline.rust))?Number(baseline.rust):(old?Number(old.rust):NaN);
   const savedBase=Number(saved.base),savedRust=Number(saved.rust);
   const customBase=Number.isFinite(savedBase)&&Number.isFinite(oldBase)&&savedBase!==oldBase;
   const customRust=Number.isFinite(savedRust)&&Number.isFinite(oldRust)&&savedRust!==oldRust;
   const websiteBase=Math.round(Number(p.priceToman)),websiteRust=Math.round(Number(p.priceTomanWithAntiRust??p.priceToman));
   nextPrices[p.id]={base:customBase?savedBase:websiteBase,rust:customRust?savedRust:websiteRust};
   nextSitePrices[p.id]={base:websiteBase,rust:websiteRust};
  });
  catalog=nextCatalog.map(function(p){return {...p,wall:p.wallCm==null?null:Number(p.wallCm),weight:Number(p.theoreticalWeightKg)||0,base:nextPrices[p.id].base,rust:nextPrices[p.id].rust}});
  byId=Object.fromEntries(catalog.map(function(p){return[p.id,p]}));
  prices=nextPrices;
  refreshSelectedPriceSnapshots();
  try{localStorage.setItem(PRICE_KEY,JSON.stringify(prices));localStorage.setItem(SITE_PRICE_KEY,JSON.stringify(nextSitePrices))}catch(e){}
  $('#save-indicator').textContent='کالاها و قیمت‌های سایت به‌روز شد';
  return true;
 }catch(e){$('#save-indicator').textContent='قیمت‌های ذخیره‌شدهٔ برنامه در حال استفاده است';return false}
}
function newInvoiceNumber(){const d=new Date();return 'WP-'+String(d.getFullYear()).slice(-2)+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0')+'-'+String(d.getTime()).slice(-5)}
const initial=readJson(STORAGE_KEY,{});
let invoiceNo=typeof initial.invoiceNo==='string'?initial.invoiceNo:newInvoiceNumber();
let antiRust=initial.antiRust===true;
let vat=initial.vat===true;
let vatRate=Math.max(0,Math.min(100,Math.round(Number.isFinite(Number(initial.vatRate))?Number(initial.vatRate):DEFAULT_VAT_RATE)));
let steelRateEnabled=initial.steelRateEnabled===true;
let steelRatePerKg=Math.max(1000,Math.min(10000000,Math.round(numeric(initial.steelRatePerKg)||185000)));
let selected={};
if(initial.selected&&typeof initial.selected==='object'){
 Object.keys(initial.selected).forEach(function(id){
  const item=initial.selected[id];
  if(byId[id]&&item&&typeof item==='object'){
   selected[id]={quantity:Math.max(1,Math.min(999,Math.floor(numeric(item.quantity)||1))),basePrice:Math.max(0,numeric(item.basePrice)||prices[id].base),rustPrice:Math.max(0,numeric(item.rustPrice)||prices[id].rust),discount:Math.max(0,numeric(item.discount)||0),weightKg:Math.max(0,numeric(item.weightKg??(initial.activeArchiveId?0:byId[id].weight))||0)};
  }
 });
}
let quantityDrafts={};
let archiveInvoices=readJson(ARCHIVE_KEY,[]);
if(!Array.isArray(archiveInvoices))archiveInvoices=[];
let deletedArchiveIds=readJson(DELETED_ARCHIVE_KEY,[]);
if(!Array.isArray(deletedArchiveIds))deletedArchiveIds=[];
deletedArchiveIds=Array.from(new Set(deletedArchiveIds.map(String).filter(Boolean)));
archiveInvoices=archiveInvoices.filter(function(record){return !deletedArchiveIds.includes(String(record.id))});
let autoSaveTimer=null;
let archiveSyncQueue=Promise.resolve();
const restoredActiveRecord=archiveInvoices.find(function(record){return String(record.id)===String(initial.activeArchiveId||'')});
let activeArchiveId=restoredActiveRecord?restoredActiveRecord.id:null;
let activeArchiveSource=restoredActiveRecord?restoredActiveRecord.source||null:null;
let activeArchiveStatus=restoredActiveRecord?restoredActiveRecord.status||null:null;
let revisionItemSnapshots=restoredActiveRecord&&Array.isArray(restoredActiveRecord.items)?JSON.parse(JSON.stringify(restoredActiveRecord.items)):null;
let activeGroup='10';
function invoiceDateValue(){
 const archived=activeArchiveId?archiveInvoices.find(function(record){return String(record.id)===String(activeArchiveId)}):null;
 const parsed=archived&&archived.date?new Date(archived.date):new Date();
 return Number.isNaN(parsed.getTime())?new Date():parsed;
}
function formatInvoiceDate(){
 return new Intl.DateTimeFormat('fa-IR-u-ca-persian',{year:'numeric',month:'2-digit',day:'2-digit'}).format(invoiceDateValue());
}
function resetInvoiceEditorAfterArchiveDelete(){
 if(autoSaveTimer){window.clearTimeout(autoSaveTimer);autoSaveTimer=null}
 activeArchiveId=null;activeArchiveSource=null;activeArchiveStatus=null;revisionItemSnapshots=null;
 invoiceNo=newInvoiceNumber();selected={};quantityDrafts={};
 antiRust=false;vat=false;vatRate=DEFAULT_VAT_RATE;steelRateEnabled=false;
 $('#anti-rust').checked=false;$('#vat').checked=false;$('#vat-rate').value=String(vatRate);$('#vat-rate').disabled=true;
 $('#steel-rate-enabled').checked=false;$('#steel-rate').value=String(steelRatePerKg);$('#steel-rate').disabled=true;
 $('#buyer-name').value='';$('#buyer-phone').value='';$('#buyer-address').value='';$('#buyer-notes').value='';
 $('#buyer-fields').open=false;
 renderAll();
}
function saveDraft(){
 const value={version:2,invoiceNo:invoiceNo,activeArchiveId:activeArchiveId,antiRust:antiRust,vat:vat,vatRate:vatRate,steelRateEnabled:steelRateEnabled,steelRatePerKg:steelRatePerKg,selected:selected,buyerName:$('#buyer-name').value,buyerPhone:$('#buyer-phone').value,buyerAddress:$('#buyer-address').value,buyerNotes:$('#buyer-notes').value};
 try{localStorage.setItem(STORAGE_KEY,JSON.stringify(value));$('#save-indicator').textContent='ذخیرهٔ خودکار فعال'}catch(e){$('#save-indicator').textContent='ذخیره‌سازی محدود است'}
}
function showStatus(message,error){$('#status-message').textContent=message;$('#status-message').style.color=error?'#a63d35':'#25674d'}
function showArchiveSyncStatus(message,error){const node=$('#archive-sync-status');if(!node)return;node.textContent=message;node.style.color=error?'#a63d35':'#25674d';node.style.fontWeight='700'}
async function requestPersistentStorage(){
 const node=$('#storage-persistence-status');
 if(!node)return;
 const storage=navigator.storage;
 if(!storage||typeof storage.persist!=='function'){
  node.textContent='این مرورگر امکان فعال‌سازی فضای ذخیره‌سازی پایدار را ارائه نمی‌کند؛ فایل پشتیبان را در محل امن نگهداری کن.';
  node.style.color='#9a5d19';
  return;
 }
 try{
  const wasPersistent=typeof storage.persisted==='function'?await storage.persisted():false;
  const granted=wasPersistent||await storage.persist();
  if(granted){
   node.textContent='فضای ذخیره‌سازی پایدار مرورگر فعال است؛ با این حال پاک‌کردن داده‌های مرورگر، پشتیبان را جایگزین نمی‌کند.';
   node.style.color='#176b4c';
  }else{
   node.textContent='مرورگر فضای ذخیره‌سازی پایدار را تأیید نکرد؛ اطلاعات روی دستگاه ذخیره می‌شود، اما پشتیبان دوره‌ای ضروری است.';
   node.style.color='#9a5d19';
  }
 }catch(error){
  node.textContent='وضعیت فضای ذخیره‌سازی پایدار قابل بررسی نبود؛ برای اطمینان فایل پشتیبان بگیر.';
  node.style.color='#9a5d19';
 }
}
function esc(value){return String(value==null?'':value).replace(/[&<>"']/g,function(ch){return({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]})}
function inputPriceStore(id,kind,value){
 inlinePriceOverrides[id]=inlinePriceOverrides[id]&&typeof inlinePriceOverrides[id]==='object'?inlinePriceOverrides[id]:{};
 const oldBase=Math.max(0,Number(prices[id].base)||0);
 const oldRust=Math.max(oldBase,Number(prices[id].rust)||oldBase);
 prices[id][kind]=value;
 inlinePriceOverrides[id][kind]=value;
 if(kind==='base'){
  const antiRustDifference=Math.max(0,oldRust-oldBase);
  prices[id].rust=value+antiRustDifference;
  inlinePriceOverrides[id].rust=value+antiRustDifference;
 }
 try{localStorage.setItem(INLINE_PRICE_KEY,JSON.stringify(inlinePriceOverrides))}catch(e){}
 savePrices();
 if(selected[id]&&!activeArchiveId){
  selected[id].basePrice=prices[id].base;
  selected[id].rustPrice=prices[id].rust;
 }
 renderCatalog();
 renderInvoice();
 scheduleInvoiceAutoSave();
 showStatus('قیمت '+esc(byId[id].name)+' به '+fa(value)+' تومان برای هر واحد تغییر کرد و ذخیره شد.');
}
function effectivePrice(product,kind){
 if(!product||!prices[product.id])return 0;
 if(steelRateEnabled&&Number(product.weight)>0)return calculatedPrice(Number(product.weight),steelRatePerKg+(kind==='rust'?15000:0));
 const saved=inlinePriceOverrides[product.id];
 if(saved&&saved[kind]!==undefined&&Number.isFinite(Number(saved[kind]))&&Number(saved[kind])>=0)return Math.round(Number(saved[kind]));
 return prices[product.id][kind];
}
function currentUnit(item,id){
 const product=byId[id];
 const savedPrice=Math.max(0,Math.round(Number(antiRust?item.rustPrice:item.basePrice)||0));
 if(activeArchiveId){
  const record=archiveInvoices.find(function(entry){return entry.id===activeArchiveId});
  const archivedItem=record&&Array.isArray(record.items)?record.items.find(function(entry){return String(entry.id||'')===String(id)}):null;
  // Until the explicit reprice action is pressed, show the exact unit price saved on the invoice.
  if(archivedItem&&antiRust===(record.antiRust===true)&&archivedItem.unitPrice!=null&&Number.isFinite(Number(archivedItem.unitPrice))){
   return Math.max(0,Math.round(Number(archivedItem.unitPrice)));
  }
  // If the customer changes the anti-rust option on an archived quote, use its stored alternative price.
  return savedPrice;
 }
 // Retired/unknown catalogue items keep their archived price when a quote is reissued.
 if(!product)return savedPrice;
 return effectivePrice(product,antiRust?'rust':'base');
}
function totals(){
 let subtotal=0,discount=0;
 Object.keys(selected).forEach(function(id){
  const item=selected[id],line=currentUnit(item,id)*item.quantity;
  subtotal+=line;discount+=Math.min(line,Math.max(0,item.discount||0));
 });
 const taxable=Math.max(0,subtotal-discount);
 const tax=vat?Math.round(Math.max(0,taxable)*vatRate/100):0;
 return{subtotal:subtotal,discount:discount,taxable:taxable,tax:tax,total:taxable+tax};
}
function renderCatalog(){
 $$('.tab').forEach(function(b){b.classList.toggle('active',b.dataset.group===activeGroup)});
 const list=catalog.filter(function(p){return activeGroup==='connections'?p.wall===null:p.wall===Number(activeGroup)});
 const kind=antiRust?'rust':'base';
 $('#catalog-list').innerHTML='<div class="catalog-head"><span>شرح کالا</span><span>قیمت هر واحد (تومان)</span><span>تعداد</span><span>افزودن</span></div>'+list.map(function(p){
  const price=effectivePrice(p,kind);
  const qty=quantityDrafts[p.id]|| (selected[p.id]?String(selected[p.id].quantity):'1');
  return '<div class="product-row" data-product="'+p.id+'"><div class="product-name"><strong>'+esc(p.name)+'</strong><small>'+esc(p.dimensions)+'</small></div><div class="product-price"><input class="inline-price-input" type="number" min="0" max="1000000000" step="1000" inputmode="numeric" aria-label="قیمت هر واحد '+esc(p.name)+'، برای ویرایش همین‌جا تغییر بده" data-inline-price="'+p.id+'" data-price-kind="'+kind+'" value="'+price+'"><small>تومان / هر '+esc(p.unit)+' · لمس برای ویرایش</small></div><input class="qty-input" type="number" min="1" max="999" step="1" inputmode="numeric" aria-label="تعداد '+esc(p.name)+'" data-qty="'+p.id+'" value="'+esc(qty)+'"><button class="add-btn" type="button" data-add="'+p.id+'">افزودن</button></div>';
 }).join('');
 $('#catalog-count').textContent=fa(list.length)+' کالا در این گروه · قیمت هر کالا را همین‌جا ویرایش کن';
}
function renderPriceEditor(){
 const query=($('#price-search').value||'').trim().toLowerCase();
 const list=catalog.filter(function(p){return (p.name+' '+p.dimensions+' '+p.group).toLowerCase().includes(query)});
 $('#price-edit-list').innerHTML=list.map(function(p){
  return '<div class="price-edit-row"><div class="price-edit-name"><strong>'+esc(p.name)+'</strong><small>'+esc(p.dimensions)+'</small></div><label>بدون ضدزنگ<input type="number" inputmode="numeric" min="0" step="1000" data-price="'+p.id+'" data-kind="base" value="'+prices[p.id].base+'"></label><label>با ضدزنگ<input type="number" inputmode="numeric" min="0" step="1000" data-price="'+p.id+'" data-kind="rust" value="'+prices[p.id].rust+'"></label></div>';
 }).join('')||'<div class="empty">کالایی با این عبارت پیدا نشد.</div>';
}
function getInvoiceProduct(id){
 const current=byId[id];
 const record=activeArchiveId?archiveInvoices.find(function(item){return item.id===activeArchiveId}):null;
 const archivedSnapshot=record&&Array.isArray(record.items)?record.items.find(function(item){return String(item.id||'')===String(id)}):null;
 // An opened archived invoice must keep the exact product description that was originally quoted.
 if(archivedSnapshot)return {id:id,name:String(archivedSnapshot.name||'کالای ثبت‌شده در فاکتور'),dimensions:String(archivedSnapshot.dimensions||''),unit:String(archivedSnapshot.unit||'عدد'),weight:current?Number(current.weight)||0:0,group:current?current.group:'بایگانی'};
 if(current)return current;
 const snapshot=Array.isArray(revisionItemSnapshots)?revisionItemSnapshots.find(function(item){return String(item.id||'')===String(id)}):null;
 if(snapshot)return {id:id,name:String(snapshot.name||'کالای ثبت‌شده در فاکتور'),dimensions:String(snapshot.dimensions||''),unit:String(snapshot.unit||'عدد'),weight:0,group:'بایگانی'};
 return {id:id,name:'کالای ثبت‌شده در فاکتور قدیمی',dimensions:'شناسه کالا: '+String(id),unit:'عدد',weight:0,group:'بایگانی'};
}
function renderInvoicePaymentPanel(){const panel=$('#invoice-payment-panel');if(!panel)return;const record=activeArchiveId?archiveInvoices.find(function(r){return String(r.id)===String(activeArchiveId)}):null;if(!record){panel.hidden=true;panel.innerHTML='';return}panel.hidden=false;const payments=Array.isArray(record.payments)?record.payments:[];const paid=payments.reduce(function(sum,p){return sum+(Number(p.amount)||0)},0);const balance=Math.max(0,(Number(record.total)||0)-paid);const history=payments.slice().sort(function(a,b){return new Date(b.date||0)-new Date(a.date||0)}).map(function(p){const date=p.date?new Intl.DateTimeFormat('fa-IR').format(new Date(p.date)):'—';return '<div><span>'+esc(date)+(p.note?' · '+esc(p.note):'')+'</span><strong>'+fa(p.amount)+' تومان</strong></div>'}).join('');panel.innerHTML='<h3>وضعیت پرداخت این فاکتور</h3><div class="invoice-payment-summary"><span>مبلغ فاکتور: <strong>'+fa(record.total)+' تومان</strong></span><span>دریافتی: <strong>'+fa(paid)+' تومان</strong></span><span>مانده: <strong>'+fa(balance)+' تومان</strong></span></div>'+(history?'<div class="invoice-payment-history"><strong>سوابق دریافت</strong>'+history+'</div>':'<p class="note">هنوز پرداختی برای این فاکتور ثبت نشده است.</p>')+'<button class="btn gold block" type="button" data-editor-payment="'+esc(record.id)+'" '+(balance<=0?'disabled':'')+'>ثبت دریافت وجه</button>';}
function renderInvoice(){
 const ids=Object.keys(selected);
 const refreshButton=$('#refresh-invoice-prices');
 const refreshHint=$('#refresh-invoice-hint');
 if(refreshButton)refreshButton.hidden=!(activeArchiveId&&ids.length);
 if(refreshHint)refreshHint.hidden=!(activeArchiveId&&ids.length);
 const t=totals();
 $('#invoice-number').textContent='شماره پیش‌فاکتور: '+invoiceNo;
 $('#quick-summary').innerHTML='<span>'+ (ids.length?fa(ids.length)+' قلم انتخاب شده':'هنوز کالایی انتخاب نشده است')+'</span><strong>'+toman(t.total)+'</strong>';
 if(!ids.length){
  $('#invoice-items').innerHTML='<div class="empty"><strong>هنوز کالایی انتخاب نشده است</strong>از فهرست بالا کالا انتخاب کن تا پیش‌فاکتور آماده شود.</div>';
  $('#totals').hidden=true;
  renderInvoicePaymentPanel();
  return;
 }
 $('#invoice-items').innerHTML=ids.map(function(id){
  const p=getInvoiceProduct(id),item=selected[id],unitPrice=currentUnit(item,id),line=unitPrice*item.quantity,discount=Math.min(line,item.discount||0);
  return '<article class="invoice-item" data-invoice-item="'+id+'"><div class="item-top"><div><strong>'+esc(p.name)+'</strong><small>'+esc(p.dimensions)+' · '+esc(p.unit)+'</small></div><button class="remove" type="button" data-remove="'+id+'" aria-label="حذف '+esc(p.name)+'">×</button></div><div class="item-fields"><label>تعداد<input type="number" min="1" max="999" step="1" inputmode="numeric" data-item-qty="'+id+'" value="'+item.quantity+'"></label><label>قیمت واحد<strong>'+toman(unitPrice)+'</strong></label><label>تخفیف (تومان)<input type="number" min="0" step="1000" inputmode="numeric" data-discount="'+id+'" value="'+(item.discount||'')+'"></label><label>جمع این قلم<strong class="item-total">'+toman(line-discount)+'</strong></label></div></article>';
 }).join('');
 $('#totals').hidden=false;
 $('#totals').innerHTML='<span>جمع کل اقلام'+(antiRust?' (با ضدزنگ)':'')+'</span><strong>'+toman(t.subtotal)+'</strong><span>تخفیف اقلام</span><strong>− '+toman(t.discount)+'</strong><span>جمع پس از تخفیف</span><strong>'+toman(t.taxable)+'</strong>'+(vat?'<span>مالیات بر ارزش افزوده ('+fa(vatRate)+'٪)</span><strong>'+toman(t.tax)+'</strong>':'<span>مالیات بر ارزش افزوده (اعمال نشده)</span><strong>۰ تومان</strong>')+'<span class="final">مبلغ قابل پرداخت</span><strong class="final-value">'+toman(t.total)+'</strong>';
 renderInvoicePaymentPanel();
}
function renderAll(){renderCatalog();renderInvoice();saveDraft()}
function addProduct(id){
 const p=byId[id],input=$('[data-qty="'+id+'"]');
 const quantity=Math.max(1,Math.min(999,Math.floor(numeric(input?input.value:quantityDrafts[id])||1)));
 quantityDrafts[id]=String(quantity);
 if(selected[id])selected[id].quantity=quantity;
 else selected[id]={quantity:quantity,basePrice:effectivePrice(p,'base'),rustPrice:effectivePrice(p,'rust'),discount:0,weightKg:Math.max(0,Number(p.weight)||0)};
 renderInvoice();scheduleInvoiceAutoSave();showStatus('کالا اضافه شد و ذخیرهٔ خودکار فعال است.');
}
function clearInvoice(){
 if(!Object.keys(selected).length&&!$('#buyer-name').value&&!$('#buyer-phone').value&&!$('#buyer-address').value&&!$('#buyer-notes').value)return;
 if(!confirm('اقلام و اطلاعات این پیش‌فاکتور پاک شود؟ قیمت‌های ویرایش‌شده باقی می‌مانند.'))return;
 if(activeArchiveId)saveToArchive({automatic:true});
 if(autoSaveTimer){window.clearTimeout(autoSaveTimer);autoSaveTimer=null}
 selected={};quantityDrafts={};activeArchiveId=null;activeArchiveSource=null;activeArchiveStatus=null;revisionItemSnapshots=null;invoiceNo=newInvoiceNumber();antiRust=false;vat=false;vatRate=DEFAULT_VAT_RATE;steelRateEnabled=false;steelRatePerKg=185000;
 $('#anti-rust').checked=false;$('#vat').checked=false;$('#vat-rate').value=String(vatRate);$('#vat-rate').disabled=true;$('#steel-rate-enabled').checked=false;$('#steel-rate').value='185000';$('#steel-rate').disabled=true;
 $('#buyer-name').value='';$('#buyer-phone').value='';$('#buyer-address').value='';$('#buyer-notes').value='';
 $('#buyer-fields').open=false;renderAll();showStatus('پیش‌فاکتور جدید آماده است؛ قیمت‌های ذخیره‌شده باقی ماندند.');
}
function buildPrint(){
 const ids=Object.keys(selected);
 if(!ids.length){showStatus('ابتدا دست‌کم یک کالا به پیش‌فاکتور اضافه کن.',true);return false}
 const t=totals();
 const customer=$('#buyer-name').value.trim(),phone=$('#buyer-phone').value.trim(),address=$('#buyer-address').value.trim(),notes=$('#buyer-notes').value.trim();
 const date=formatInvoiceDate();
 const rows=ids.map(function(id,index){
  const p=getInvoiceProduct(id),item=selected[id],price=currentUnit(item,id),line=price*item.quantity,discount=Math.min(line,item.discount||0);
  return '<tr><td>'+fa(index+1)+'</td><td><strong>'+esc(p.name)+'</strong><small>'+esc(p.dimensions)+'</small></td><td>'+fa(item.quantity)+'</td><td>'+esc(p.unit)+'</td><td>'+fa(price)+'</td><td>'+fa(discount)+'</td><td><strong>'+fa(line-discount)+'</strong></td></tr>';
 }).join('');
 $('#print-document').innerHTML='<section class="customer-print-page"><header class="customer-print-letterhead"><div class="customer-print-logo"><svg viewBox="0 0 72 66" aria-hidden="true"><path d="M13 8 30 1l16 8-17 8-16-9Z" fill="#292d33"/><path d="M13 8v39l16 9V17L13 8Z" fill="#171a1f"/><path d="m29 17 17-8v38l-17 9V17Z" fill="#343a43"/><path d="m50 13 11-5-4 39-11 7 4-41Z" fill="#e6bd00"/><path d="M19 19v6m0 5v6m0 5v4m17-24v6m0 5v6m0 5v4M52 19l5-2m-6 9 5-2m-6 9 5-2m-6 9 5-2" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/></svg></div><strong>مهندس وال‌پست</strong><span class="customer-print-manager">به مدیریت مهندس شاهو چکاله</span><span class="customer-print-manager customer-print-office">نشانی دفتر: خیابان قدس، ساختمان ریزدنس</span></header><div class="customer-print-ribbon"><span>شماره فاکتور: '+esc(invoiceNo)+'</span><strong>پیش‌فاکتور فروش کالا و خدمات</strong><span>واحد پول: تومان</span></div><div class="customer-print-meta"><section><h4>مشخصات فاکتور</h4><p><b>شماره:</b> '+esc(invoiceNo)+'</p><p><b>تاریخ:</b> '+esc(date)+'</p><p><b>وضعیت:</b> پیش‌فاکتور</p><p><b>پوشش اقلام:</b> '+(antiRust?'با ضدزنگ':'بدون ضدزنگ')+'</p>'+'</section><section><h4>مشخصات خریدار</h4><p><b>طرف حساب:</b> '+esc(customer||'—')+'</p><p><b>شماره تماس:</b> '+esc(phone||'—')+'</p><p><b>نشانی پروژه:</b> '+esc(address||'—')+'</p><p><b>مالیات:</b> '+(vat?fa(vatRate)+'٪ اعمال شده':'اعمال نشده')+'</p></section></div><table class="customer-print-table"><thead><tr><th>ردیف</th><th>شرح کالا / مشخصات</th><th>مقدار</th><th>واحد</th><th>قیمت واحد'+(antiRust?' با ضدزنگ':'')+'</th><th>تخفیف</th><th>جمع</th></tr></thead><tbody>'+rows+'</tbody></table><div class="customer-print-bottom-grid"><section class="customer-print-summary"><h4>خلاصه مبالغ</h4><div><span>جمع کل اقلام'+(antiRust?' (با ضدزنگ)':'')+'</span><strong>'+toman(t.subtotal)+'</strong></div><div><span>جمع تخفیف‌ها</span><strong>'+toman(t.discount)+'</strong></div><div><span>جمع کل پس از تخفیف</span><strong>'+toman(t.taxable)+'</strong></div>'+(vat?'<div><span>مالیات بر ارزش افزوده ('+fa(vatRate)+'٪)</span><strong>'+toman(t.tax)+'</strong></div>':'')+'<div class="customer-print-summary-final"><span>مبلغ قابل پرداخت</span><strong>'+toman(t.total)+'</strong></div></section><section class="customer-print-description"><h4>توضیحات</h4><p>'+esc(notes||'—')+'</p><small>این سند پیش‌فاکتور است، نه صورتحساب رسمی مالیاتی. قیمت‌ها بر اساس انتخاب و تنظیم فروشنده درج شده‌اند.</small></section></div><div class="customer-print-payable"><span>مبلغ قابل پرداخت'+(vat?' با مالیات':'')+'</span><strong>'+toman(t.total)+'</strong></div><div class="customer-print-signatures"><span>امضای خریدار</span><span>امضای فروشنده</span><span>تأیید سفارش / تحویل</span></div><footer class="customer-print-footer"><span><strong>مهندس وال‌پست</strong></span><span>قیمت نهایی پس از تأیید کارشناس معتبر است.</span><i aria-hidden="true"></i></footer></section>';
 return true;
}
function invoiceSharePayload(){
 if(!Object.keys(selected).length){showStatus('ابتدا کالا انتخاب کن.',true);return null}
 const t=totals(),buyer=$('#buyer-name').value.trim(),phone=$('#buyer-phone').value.trim();
 const lines=['پیش‌فاکتور مهندس وال‌پست','شماره: '+invoiceNo,'خریدار: '+(buyer||'—'),'شماره تماس: '+(phone||'—')];
 const address=$('#buyer-address').value.trim(),notes=$('#buyer-notes').value.trim();
 if(address)lines.push('نشانی پروژه: '+address);
 Object.keys(selected).forEach(function(id){const p=getInvoiceProduct(id),item=selected[id],price=currentUnit(item,id),line=price*item.quantity;lines.push(p.name+' | '+fa(item.quantity)+' '+p.unit+' × '+toman(price)+' | جمع: '+toman(line-Math.min(line,item.discount||0)))});
 lines.push('جمع اقلام: '+toman(t.subtotal),'تخفیف: '+toman(t.discount));
 if(vat)lines.push('مالیات بر ارزش افزوده ('+fa(vatRate)+'٪): '+toman(t.tax));
 else lines.push('مالیات بر ارزش افزوده: اعمال نشده');
 lines.push('مبلغ قابل پرداخت: '+toman(t.total));
 if(notes)lines.push('توضیحات: '+notes);
 return {title:'پیش‌فاکتور '+(buyer||invoiceNo),text:lines.join('\n')};
}
function openWhatsAppShare(text){
 const link=document.createElement('a');
 link.href='https://wa.me/?text='+encodeURIComponent(text);
 link.target='_blank';link.rel='noopener noreferrer';link.style.display='none';
 document.body.appendChild(link);link.click();link.remove();
 showStatus('اشتراک‌گذاری باز شد؛ واتساپ را انتخاب کن یا از فهرست برنامه‌ها مقصد دیگری را بزن.');
}
function invoicePdfFilename(){
 const buyer=$('#buyer-name').value.trim().replace(/[\\/:*?"<>|]/g,' ').replace(/\s+/g,' ').trim();
 return (buyer||invoiceNo||'پیش‌فاکتور')+'.pdf';
}
function pdfDrawText(ctx,value,x,y,maxWidth,options){
 const opts=options||{},fontSize=opts.size||8;
 ctx.save();
 ctx.direction=opts.direction||'rtl';
 ctx.textAlign=opts.align||'right';
 ctx.textBaseline='alphabetic';
 ctx.font=(opts.weight||'normal')+' '+fontSize+'px Tahoma,Arial,sans-serif';
 ctx.fillStyle=opts.color||'#252b33';
 let text=String(value==null?'':value);
 if(Number.isFinite(maxWidth)&&maxWidth>0&&ctx.measureText(text).width>maxWidth){
  while(text.length>1&&ctx.measureText(text+'…').width>maxWidth)text=text.slice(0,-1);
  text=text+'…';
 }
 ctx.fillText(text,x,y);
 ctx.restore();
}
function pdfDrawLine(ctx,x1,y1,x2,y2,color,width){
 ctx.save();ctx.strokeStyle=color||'#e0e5eb';ctx.lineWidth=width||0.6;
 ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();ctx.restore();
}
function pdfDrawInvoicePage(pageItems,pageIndex,pageCount,invoiceItems){
 const canvas=document.createElement('canvas');
 canvas.width=1190;canvas.height=1684;
 const ctx=canvas.getContext('2d');
 if(!ctx)throw new Error('ساخت تصویر PDF در این مرورگر پشتیبانی نشد.');
 ctx.scale(2,2);
 ctx.fillStyle='#fff';ctx.fillRect(0,0,595,842);
 const gold='#d5bd00',ink='#252a32',line='#777',muted='#555';
 // Match the browser print layout: centered letterhead and gold invoice ribbon.
 if(typeof Path2D==='function'){
  ctx.save();ctx.translate(278.5,24);ctx.scale(.53,.53);
  [
   ['M13 8 30 1l16 8-17 8-16-9Z','#292d33'],
   ['M13 8v39l16 9V17L13 8Z','#171a1f'],
   ['m29 17 17-8v38l-17 9V17Z','#343a43'],
   ['m50 13 11-5-4 39-11 7 4-41Z','#e6bd00']
  ].forEach(function(part){ctx.fillStyle=part[1];ctx.fill(new Path2D(part[0]))});
  ctx.strokeStyle='#fff';ctx.lineWidth=1.7;ctx.lineCap='round';
  ctx.stroke(new Path2D('M19 19v6m0 5v6m0 5v4m17-24v6m0 5v6m0 5v4M52 19l5-2m-6 9 5-2m-6 9 5-2m-6 9 5-2'));
  ctx.restore();
 }else{
  ctx.fillStyle='#242a32';ctx.fillRect(276,24,43,38);
  pdfDrawText(ctx,'W',297.5,52,35,{size:23,weight:'bold',align:'center',direction:'ltr',color:'#fff'});
 }
 pdfDrawText(ctx,'مهندس وال‌پست',297.5,79,300,{size:15,weight:'bold',align:'center',color:'#17191d'});
 pdfDrawText(ctx,'به مدیریت مهندس شاهو چکاله',297.5,93,300,{size:7,color:muted,align:'center'});
 pdfDrawText(ctx,'نشانی دفتر: خیابان قدس، ساختمان ریزدنس',297.5,105,420,{size:6.5,color:muted,align:'center'});
 pdfDrawLine(ctx,36,116,559,116,gold,1.8);
 // Invoice ribbon.
 ctx.fillStyle='#fff';ctx.fillRect(36,123,523,35);
 pdfDrawLine(ctx,36,123,559,123,gold,1.5);pdfDrawLine(ctx,36,158,559,158,gold,1.5);
 pdfDrawText(ctx,'شماره فاکتور: '+invoiceNo,548,145,160,{size:7.2,weight:'bold'});
 pdfDrawText(ctx,'پیش‌فاکتور فروش کالا و خدمات',297.5,146,240,{size:11,weight:'bold',align:'center'});
 pdfDrawText(ctx,'واحد پول: تومان',47,145,120,{size:7.2,weight:'bold',align:'left'});
 // Two bordered information panels, as in print.
 const buyer=$('#buyer-name').value.trim()||'—',phone=$('#buyer-phone').value.trim()||'—';
 const address=$('#buyer-address').value.trim()||'—',notes=$('#buyer-notes').value.trim()||'—';
 const date=formatInvoiceDate();
 ctx.strokeStyle='#bdbdbd';ctx.lineWidth=.7;ctx.strokeRect(36,168,256,91);ctx.strokeRect(300,168,259,91);
 // Print uses RTL grid flow: invoice details on the right, buyer details on the left.
 pdfDrawText(ctx,'مشخصات فاکتور',547,183,230,{size:8,weight:'bold'});
 pdfDrawLine(ctx,312,188,547,188,gold,.8);
 pdfDrawText(ctx,'شماره: '+invoiceNo,547,202,230,{size:7.1});
 pdfDrawText(ctx,'تاریخ: '+date,547,217,230,{size:7.1});
 pdfDrawText(ctx,'وضعیت: پیش‌فاکتور',547,232,230,{size:7.1});
 pdfDrawText(ctx,'پوشش اقلام: '+(antiRust?'با ضدزنگ':'بدون ضدزنگ'),547,247,230,{size:7.1});
 pdfDrawText(ctx,'مشخصات خریدار',280,183,225,{size:8,weight:'bold'});
 pdfDrawLine(ctx,48,188,280,188,gold,.8);
 pdfDrawText(ctx,'طرف حساب: '+buyer,280,202,225,{size:7.1});
 pdfDrawText(ctx,'شماره تماس: '+phone,280,217,225,{size:7.1});
 pdfDrawText(ctx,'نشانی پروژه: '+address,280,232,225,{size:6.8});
 pdfDrawText(ctx,'مالیات: '+(vat?fa(vatRate)+'٪ اعمال شده':'اعمال نشده'),280,247,225,{size:7.1});
 // Seven-column Persian invoice table in correct RTL order.
 const x=36,w=523,tableY=270,headH=27,rowH=22;
 const bounds=[36,173,239,325,359,399,534,559];
 ctx.fillStyle='#fff';ctx.fillRect(x,tableY,w,headH);
 const headers=[
  ['جمع',104.5,125],['تخفیف',206,62],['قیمت واحد',282,80],
  ['واحد',342,32],['مقدار',379,38],['شرح کالا / مشخصات',466.5,132],['ردیف',546.5,24]
 ];
 headers.forEach(function(h){pdfDrawText(ctx,h[0],h[1],tableY+18,h[2],{size:6.6,weight:'bold',align:'center',color:'#222'})});
 pdfDrawLine(ctx,x,tableY+headH,x+w,tableY+headH,gold,1.3);
 let y=tableY+headH;
 pageItems.forEach(function(item,index){
  ctx.fillStyle=index%2===0?'#fff':'#f7f7f7';ctx.fillRect(x,y,w,rowH);
  pdfDrawText(ctx,item.amountLabel,104.5,y+14,125,{size:6.3,weight:'bold',align:'center'});
  pdfDrawText(ctx,item.discountLabel||'—',206,y+14,62,{size:6.1,align:'center'});
  pdfDrawText(ctx,item.unitPriceLabel,282,y+14,80,{size:6.1,align:'center'});
  pdfDrawText(ctx,item.unit||'عدد',342,y+14,32,{size:6.2,align:'center'});
  pdfDrawText(ctx,fa(item.quantity),379,y+14,38,{size:6.5,align:'center'});
  pdfDrawText(ctx,item.name,526,y+9,132,{size:6.7,weight:'bold',align:'right'});
  pdfDrawText(ctx,item.dimensions||'—',526,y+17,132,{size:5.6,color:muted,align:'right'});
  pdfDrawText(ctx,fa(pageIndex*14+index+1),546.5,y+14,24,{size:6.5,align:'center'});
  pdfDrawLine(ctx,x,y+rowH,x+w,y+rowH,'#d6d6d6',.5);
  y+=rowH;
 });
 bounds.forEach(function(b){pdfDrawLine(ctx,b,tableY,b,y,'#d6d6d6',.45)});
 // Last page: print-style totals and notes cards.
 if(pageIndex===pageCount-1){
  const t=totals(),summaryY=y+10;
  const notesX=36,notesW=252,summaryX=297,summaryW=262,boxH=103;
  // Match the printed RTL layout: notes on the left, totals on the right.
  ctx.strokeStyle='#777';ctx.lineWidth=.7;ctx.strokeRect(notesX,summaryY,notesW,boxH);ctx.strokeRect(summaryX,summaryY,summaryW,boxH);
  pdfDrawText(ctx,'خلاصه مبالغ',summaryX+summaryW-10,summaryY+14,summaryW-20,{size:7.5,weight:'bold'});
  pdfDrawLine(ctx,summaryX+8,summaryY+18,summaryX+summaryW-8,summaryY+18,gold,.8);
  let ry=summaryY+31;
  const sumRows=[['جمع کل اقلام',t.subtotal],['جمع تخفیف‌ها',t.discount],['جمع کل پس از تخفیف',t.taxable]];
  if(vat)sumRows.push(['مالیات بر ارزش افزوده ('+fa(vatRate)+'٪)',t.tax]);
  sumRows.forEach(function(r){pdfDrawText(ctx,r[0],summaryX+summaryW-10,ry,summaryW-20,{size:6.5});pdfDrawText(ctx,toman(r[1]),summaryX+8,ry,115,{size:6.5,weight:'bold',align:'left',direction:'ltr'});ry+=15});
  pdfDrawText(ctx,'توضیحات',notesX+notesW-10,summaryY+14,notesW-20,{size:7.5,weight:'bold'});
  pdfDrawLine(ctx,notesX+8,summaryY+18,notesX+notesW-8,summaryY+18,gold,.8);
  pdfDrawText(ctx,notes,notesX+notesW-10,summaryY+34,notesW-20,{size:6.7});
  pdfDrawText(ctx,'این سند پیش‌فاکتور است، نه صورتحساب رسمی مالیاتی.',notesX+notesW-10,summaryY+83,notesW-20,{size:5.8,color:muted});
  const payableY=summaryY+boxH+8;
  ctx.strokeStyle='#8f7c00';ctx.lineWidth=1.3;ctx.strokeRect(36,payableY,523,38);
  ctx.fillStyle='#fff';ctx.fillRect(36,payableY,523,38);
  pdfDrawLine(ctx,36,payableY,559,payableY,gold,2);
  pdfDrawText(ctx,'مبلغ قابل پرداخت'+(vat?' با مالیات':''),548,payableY+24,240,{size:9,weight:'bold'});
  pdfDrawText(ctx,toman(t.total),47,payableY+24,220,{size:10,weight:'bold',align:'left',direction:'ltr'});
  pdfDrawText(ctx,'تأیید سفارش / تحویل',95,payableY+58,130,{size:6.7,align:'center'});
  pdfDrawText(ctx,'امضای فروشنده',297.5,payableY+58,135,{size:6.7,align:'center'});
  pdfDrawText(ctx,'امضای خریدار',500,payableY+58,120,{size:6.7,align:'center'});
  pdfDrawLine(ctx,36,payableY+63,175,payableY+63,'#777',.6);
  pdfDrawLine(ctx,235,payableY+63,360,payableY+63,'#777',.6);
  pdfDrawLine(ctx,420,payableY+63,559,payableY+63,'#777',.6);
 }else{
  pdfDrawText(ctx,'ادامهٔ اقلام پیش‌فاکتور در صفحهٔ بعد',559,785,280,{size:7,weight:'bold',color:'#707b88'});
 }
 pdfDrawLine(ctx,36,805,559,805,'#aaa',.6);
 pdfDrawText(ctx,'مهندس وال‌پست · قیمت نهایی پس از تأیید کارشناس معتبر است.',559,820,510,{size:6.2,color:muted});
 ctx.fillStyle='#e7d200';ctx.fillRect(36,827,523,7);
 return canvas;
}
function pdfBlobFromPages(pages){
 const encoder=new TextEncoder(),chunks=[],offsets=[];
 let byteOffset=0;
 function writeText(value){const bytes=encoder.encode(value);chunks.push(bytes);byteOffset+=bytes.length}
 function writeBytes(bytes){chunks.push(bytes);byteOffset+=bytes.length}
 writeText('%PDF-1.4\n%MohandesWallpost\n');
 const lastObject=2+pages.length*3;
 const kids=pages.map(function(page,index){return(3+index*3)+' 0 R'}).join(' ');
 function writeObject(id,parts){
  offsets[id]=byteOffset;
  writeText(id+' 0 obj\n');
  parts.forEach(function(part){if(typeof part==='string')writeText(part);else writeBytes(part)});
  writeText('\nendobj\n');
 }
 writeObject(1,['<< /Type /Catalog /Pages 2 0 R >>']);
 writeObject(2,['<< /Type /Pages /Kids ['+kids+'] /Count '+pages.length+' >>']);
 pages.forEach(function(page,index){
  const pageId=3+index*3,contentId=pageId+1,imageId=pageId+2;
  const imageHeight=842,imageWidth=595;
  const stream='q\n'+imageWidth+' 0 0 '+imageHeight+' 0 0 cm\n/Im0 Do\nQ';
  writeObject(pageId,['<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 '+imageId+' 0 R >> >> /Contents '+contentId+' 0 R >>']);
  writeObject(contentId,['<< /Length '+encoder.encode(stream).length+' >>\nstream\n',stream,'\nendstream']);
  writeObject(imageId,['<< /Type /XObject /Subtype /Image /Width '+page.width+' /Height '+page.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+page.bytes.length+' >>\nstream\n',page.bytes,'\nendstream']);
 });
 const xrefOffset=byteOffset;
 writeText('xref\n0 '+(lastObject+1)+'\n0000000000 65535 f \n');
 for(let id=1;id<=lastObject;id++)writeText(String(offsets[id]).padStart(10,'0')+' 00000 n \n');
 writeText('trailer\n<< /Size '+(lastObject+1)+' /Root 1 0 R >>\nstartxref\n'+xrefOffset+'\n%%EOF');
 return new Blob(chunks,{type:'application/pdf'});
}
function createInvoicePdfFile(){
 window.__mwInvoicePdfDebug={stage:'build-print'};
 if(!buildPrint())return null;
 const allItems=Object.keys(selected).map(function(id){
  const product=getInvoiceProduct(id),item=selected[id],unitPrice=currentUnit(item,id);
  const line=unitPrice*item.quantity,discount=Math.min(line,Math.max(0,Number(item.discount)||0));
  return {
   id:id,name:product.name,dimensions:product.dimensions||'',
   quantity:item.quantity,unit:item.unit||product.unit||'عدد',unitPriceLabel:toman(unitPrice),
   discountLabel:discount?toman(discount):'—',amountLabel:toman(Math.max(0,line-discount))
  };
 });
 const perPage=14,pageCount=Math.max(1,Math.ceil(allItems.length/perPage)),pages=[];
 for(let pageIndex=0;pageIndex<pageCount;pageIndex++){
  const pageItems=allItems.slice(pageIndex*perPage,(pageIndex+1)*perPage);
  const canvas=pdfDrawInvoicePage(pageItems,pageIndex,pageCount,allItems);
  const encoded=canvas.toDataURL('image/jpeg',0.92).split(',')[1];
  if(!encoded)throw new Error('خروجی تصویر PDF خالی است.');
  const binary=atob(encoded),bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  pages.push({width:canvas.width,height:canvas.height,bytes:bytes});
  canvas.width=1;canvas.height=1;
 }
 const blob=pdfBlobFromPages(pages);
 const file=new File([blob],invoicePdfFilename(),{type:'application/pdf',lastModified:Date.now()});
 window.__mwInvoicePdfDebug={stage:'pdf-ready',size:file.size,pages:pageCount};
 return file;
}
function downloadInvoicePdf(file){
 const url=URL.createObjectURL(file),link=document.createElement('a');
 link.href=url;link.download=file.name;link.style.display='none';
 document.body.appendChild(link);link.click();link.remove();
 window.setTimeout(function(){URL.revokeObjectURL(url)},60000);
}

function shareInvoice(){
 const payload=invoiceSharePayload();
 if(!payload)return;
 flushInvoiceAutoSave();
 try{
  showStatus('در حال آماده‌سازی فایل PDF پیش‌فاکتور…');
  const file=createInvoicePdfFile();
  if(!file)return;
  let fileShareSupported=typeof navigator.share==='function';
  if(fileShareSupported&&typeof navigator.canShare==='function'){
   try{fileShareSupported=navigator.canShare({files:[file]})===true}catch(error){fileShareSupported=false}
  }
  if(fileShareSupported){
   try{
    const sharePromise=navigator.share({files:[file],title:payload.title,text:payload.text});
    Promise.resolve(sharePromise).then(function(){
     showStatus('فایل PDF پیش‌فاکتور برای اشتراک‌گذاری ارسال شد؛ واتساپ یا مقصد دلخواه را انتخاب کن.');
    }).catch(function(error){
     if(error&&error.name==='AbortError')return;
     downloadInvoicePdf(file);
     showStatus('ارسال مستقیم فایل در این مرورگر انجام نشد؛ PDF با نام «'+file.name+'» در پوشهٔ دانلود ذخیره شد تا آن را به پیام پیوست کنی.',true);
    });
   }catch(error){
    if(error&&error.name==='AbortError')return;
    downloadInvoicePdf(file);
    showStatus('ارسال مستقیم فایل در این مرورگر انجام نشد؛ PDF با نام «'+file.name+'» در پوشهٔ دانلود ذخیره شد تا آن را به پیام پیوست کنی.',true);
   }
   return;
  }
  downloadInvoicePdf(file);
  showStatus('فایل PDF با نام «'+file.name+'» در پوشهٔ دانلود ذخیره شد؛ برای ارسال، آن را از پیوست واتساپ یا برنامهٔ دلخواه انتخاب کن.');
 }catch(error){
  window.__mwInvoicePdfDebug={stage:'failed',error:error&&error.message?error.message:String(error)};
  showStatus('ساخت فایل PDF ناموفق بود: '+(error&&error.message?error.message:'خطای ناشناخته')+'؛ گزینهٔ چاپ / ذخیره PDF همچنان در دسترس است.',true);
 }
}

function copyInvoice(){
 const payload=invoiceSharePayload();
 if(!payload)return;
 const text=payload.text;
 if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(function(){showStatus('متن پیش‌فاکتور کپی شد.')}).catch(function(){fallbackCopy(text)})}else fallbackCopy(text);
}
function fallbackCopy(text){
 const input=document.createElement('textarea');input.value=text;document.body.appendChild(input);input.select();
 try{document.execCommand('copy');showStatus('متن پیش‌فاکتور کپی شد.')}catch(e){showStatus('کپی خودکار نشد؛ از چاپ PDF استفاده کن.',true)}
 input.remove();
}
function exportPrices(){
 const payload={app:'mohandes-wallpost-offline-quote',version:2,exportedAt:new Date().toISOString(),prices:prices,settings:{steelRateEnabled:steelRateEnabled,steelRatePerKg:steelRatePerKg}};
 const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download='mohandes-wallpost-prices-backup.json';document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);showStatus('فایل پشتیبان قیمت‌ها آماده شد.');
}
function importPrices(file){
 if(!file)return;
 const reader=new FileReader();
 reader.onload=function(){
  try{
   const data=JSON.parse(String(reader.result||''));
   if(data.app!=='mohandes-wallpost-offline-quote'||!data.prices||typeof data.prices!=='object'||Array.isArray(data.prices))throw new Error('invalid');
   catalog.forEach(function(p){
    const entry=data.prices[p.id];
    if(entry){
     if(Number.isFinite(Number(entry.base))&&Number(entry.base)>=0)prices[p.id].base=Math.round(Number(entry.base));
     if(Number.isFinite(Number(entry.rust))&&Number(entry.rust)>=0)prices[p.id].rust=Math.round(Number(entry.rust));
     inlinePriceOverrides[p.id]={base:prices[p.id].base,rust:prices[p.id].rust};
    }
   });
   if(data.settings&&typeof data.settings==='object'){
    if(typeof data.settings.steelRateEnabled==='boolean')steelRateEnabled=data.settings.steelRateEnabled;
    const importedSteelRate=Number(data.settings.steelRatePerKg);
    if(Number.isFinite(importedSteelRate)&&importedSteelRate>=1000&&importedSteelRate<=10000000)steelRatePerKg=Math.round(importedSteelRate);
    $('#steel-rate-enabled').checked=steelRateEnabled;
    $('#steel-rate').value=String(steelRatePerKg);
    $('#steel-rate').disabled=!steelRateEnabled;
   }
   refreshSelectedPriceSnapshots();
   try{localStorage.setItem(INLINE_PRICE_KEY,JSON.stringify(inlinePriceOverrides))}catch(e){}
   savePrices();renderAll();showStatus('قیمت کالاها و تنظیمات نرخ ورق از فایل پشتیبان بازیابی شدند.');
  }catch(e){showStatus('فایل پشتیبان معتبر نیست.',true)}
 };
 reader.readAsText(file);
}
function changeAllPrices(){
 const percent=numeric($('#bulk-percent').value);
 if(!Number.isFinite(percent)||percent<=-100||percent>500){showStatus('درصد باید بیشتر از ۱۰۰- و حداکثر ۵۰۰ باشد.',true);return}
 if(percent===0){showStatus('درصد تغییر صفر است؛ هیچ قیمتی تغییر نکرد و قیمت دستی جدیدی ثبت نشد.');return}
 if(!confirm('همهٔ قیمت‌های بدون ضدزنگ و با ضدزنگ '+(percent>0?'به میزان '+fa(percent)+'٪ افزایش':'به میزان '+fa(Math.abs(percent))+'٪ کاهش')+' پیدا کنند؟'))return;
 catalog.forEach(function(p){
  prices[p.id].base=roundPrice(prices[p.id].base*(1+percent/100));
  prices[p.id].rust=roundPrice(prices[p.id].rust*(1+percent/100));
  inlinePriceOverrides[p.id]={base:prices[p.id].base,rust:prices[p.id].rust};
 });
 refreshSelectedPriceSnapshots();
 try{localStorage.setItem(INLINE_PRICE_KEY,JSON.stringify(inlinePriceOverrides))}catch(e){}
 savePrices();renderAll();$('#price-search').value='';renderPriceEditor();showStatus('درصد تغییر روی همهٔ قیمت‌ها اعمال شد.');
}

function getInvoiceSource(){return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)?'personal-app':'laptop'}
function sourceLabel(source){return source==='website'?'سایت':source==='laptop'?'لپ‌تاپ':'برنامهٔ شخصی'}
async function syncInvoiceRecord(record){
 if(!record||deletedArchiveIds.includes(String(record.id)))return false;
 const task=archiveSyncQueue.then(async function(){
  const response=await fetch('/api/admin/invoices',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({source:record.source||getInvoiceSource(),invoice:record})});
  const result=await response.json().catch(function(){return{}});
  if(!response.ok||!result.ok)throw new Error(result.message||'sync failed');
  return true;
 });
 archiveSyncQueue=task.catch(function(){});
 try{return await task}catch(e){return false}
}
async function syncDeleteInvoice(id){
 try{
  const response=await fetch('/api/admin/invoices',{method:'DELETE',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:String(id)})});
  const result=await response.json().catch(function(){return{}});
  if(!response.ok||!result.ok)throw new Error(result.message||'delete failed');
  return true;
 }catch(e){return false}
}
function saveDeletedArchiveIds(){
 try{localStorage.setItem(DELETED_ARCHIVE_KEY,JSON.stringify(deletedArchiveIds))}catch(e){showStatus('ثبت حذف روی این دستگاه انجام نشد؛ فضای ذخیره‌سازی را بررسی کن.',true)}
}
async function syncArchiveWithServer(){
 if(!navigator.onLine){showArchiveSyncStatus('تغییرات روی همین دستگاه ذخیره شده‌اند و با اتصال اینترنت خودکار ارسال می‌شوند.',true);return}
 showArchiveSyncStatus('در حال ذخیره و به‌روزرسانی خودکار بایگانی…');
 try{
  let deleteFailures=0,deletedSynced=0;
  for(const id of deletedArchiveIds){
   if(await syncDeleteInvoice(id))deletedSynced++;else deleteFailures++;
  }
  const response=await fetch('/api/admin/invoices?limit=500&offset=0',{credentials:'same-origin',cache:'no-store'});
  const result=await response.json().catch(function(){return{}});
  if(response.status===401){showArchiveSyncStatus('ورود مدیر لازم است؛ تغییرات روی گوشی محفوظ می‌مانند و پس از ورود خودکار ارسال می‌شوند.',true);return}
  if(response.status===403){showArchiveSyncStatus(result.message||'حساب فعلی دسترسی مدیر اصلی ندارد.',true);return}
  if(!response.ok||!result.ok)throw new Error(result.message||('خطای سرور: '+response.status));
  const remoteRecords=Array.isArray(result.invoices)?result.invoices:(Array.isArray(result.data&&result.data.invoices)?result.data.invoices:[]);
  const remote=remoteRecords.slice();
  const reportedCount=Number(result.count??(result.data&&result.data.count));
  const total=Number.isFinite(reportedCount)&&reportedCount>=0?reportedCount:remote.length;
  for(let offset=remote.length;offset<total;offset+=500){
   const pageResponse=await fetch('/api/admin/invoices?limit=500&offset='+offset,{credentials:'same-origin',cache:'no-store'});
   const page=await pageResponse.json().catch(function(){return{}});
   if(!pageResponse.ok||!page.ok)throw new Error(page.message||('خطا در دریافت صفحهٔ بایگانی: '+pageResponse.status));
   if(!Array.isArray(page.invoices)||!page.invoices.length)break;
   remote.push.apply(remote,page.invoices);
  }
  const deletedSet=new Set(deletedArchiveIds.concat(Array.isArray(result.deletedIds)?result.deletedIds.map(String):[]));
  deletedArchiveIds=Array.from(deletedSet);
  saveDeletedArchiveIds();
  archiveInvoices=archiveInvoices.filter(function(record){return !deletedSet.has(String(record.id))});
  if(activeArchiveId&&deletedSet.has(String(activeArchiveId))){
   resetInvoiceEditorAfterArchiveDelete();
  }
  const byId=new Map(remote.filter(function(record){return !deletedSet.has(String(record.id))}).map(function(record){return[record.id,record]}));
  const pendingUploads=[];
  archiveInvoices.forEach(function(local){
   if(deletedSet.has(String(local.id)))return;
   const server=byId.get(local.id);
   if(!server){byId.set(local.id,local);if(local.source!=='website')pendingUploads.push(local);return}
   const localTime=new Date(local.updatedAt||local.date||0).getTime();
   const serverTime=new Date(server.updatedAt||server.createdAt||server.date||0).getTime();
   if(localTime>serverTime){byId.set(local.id,local);if(local.source!=='website')pendingUploads.push(local)}
  });
  archiveInvoices=Array.from(byId.values()).sort(function(a,b){return new Date(b.updatedAt||b.date||0)-new Date(a.updatedAt||a.date||0)});
  saveArchiveData();
  let uploaded=0,failed=0;
  for(const record of pendingUploads){if(await syncInvoiceRecord(record))uploaded++;else failed++}
  renderArchive();
  if(deleteFailures)showArchiveSyncStatus('اطلاعات روی گوشی ذخیره شد؛ ارسال '+fa(deleteFailures)+' حذف به سرور پس از اتصال یا ورود مدیر دوباره انجام می‌شود.',true);
  else if(failed)showArchiveSyncStatus('بایگانی محلی محفوظ است؛ ارسال '+fa(failed)+' فاکتور به سرور در نوبت بعدی تکرار می‌شود.',true);
  else showArchiveSyncStatus('ذخیره خودکار انجام شد؛ '+fa(archiveInvoices.length)+' فاکتور در بایگانی موجود است.'+(deletedSynced?' · حذف‌ها نیز ثبت شدند.':''),false);
 }catch(e){
  console.error('Invoice archive sync failed:',e);
  showArchiveSyncStatus('ذخیره محلی انجام شد؛ همگام‌سازی خودکار پس از برقراری اتصال دوباره تلاش می‌کند.',true);
 }
}
// Expose archive sync before the remaining UI initialization, so the bridge can still invoke it if a later UI handler fails.
window.mwSyncArchiveWithServer=syncArchiveWithServer;

function invoiceSnapshot(){
 const now=new Date();
 const existing=activeArchiveId?archiveInvoices.find(function(record){return record.id===activeArchiveId}):null;
 const selectedSnapshot=JSON.parse(JSON.stringify(selected));
 // For a new quote, persist both current pricing modes so later anti-rust toggles
 // and historical reopens do not depend on a future catalogue/weight change.
 if(!activeArchiveId){
  Object.keys(selectedSnapshot).forEach(function(id){
   const product=byId[id];
   if(!product)return;
   selectedSnapshot[id].basePrice=effectivePrice(product,'base');
   selectedSnapshot[id].rustPrice=effectivePrice(product,'rust');
  });
 }
 const items=Object.keys(selectedSnapshot).map(function(id){
  const product=getInvoiceProduct(id),item=selectedSnapshot[id],unitPrice=currentUnit(item,id);
  return {id:id,name:product.name,dimensions:product.dimensions,unit:product.unit,quantity:item.quantity,
   unitPrice:unitPrice,basePrice:Number(item.basePrice)||0,rustPrice:Number(item.rustPrice)||0,
   weightKg:Math.max(0,numeric(item.weightKg)||0),
   discount:Number(item.discount)||0,lineTotal:Math.max(0,unitPrice*item.quantity-(Number(item.discount)||0))};
 });
 const oldProfitSnapshot=existing&&existing.profitSnapshot;
 const profitSnapshot=existing
  ? (oldProfitSnapshot&&Number(oldProfitSnapshot.version)===1
    ? {version:1,steelRatePerKg:Number(oldProfitSnapshot.steelRatePerKg),overheadPercent:Number(oldProfitSnapshot.overheadPercent)}
    : null)
  : {version:1,steelRatePerKg:steelRateEnabled?steelRatePerKg:catalogSteelRatePerKg,overheadPercent:catalogCostOverheadPercent};
 return {id:activeArchiveId||('inv-'+now.getTime()+'-'+Math.random().toString(36).slice(2,7)),invoiceNo:invoiceNo,date:existing&&existing.date?existing.date:now.toISOString(),updatedAt:now.toISOString(),source:activeArchiveSource||getInvoiceSource(),status:activeArchiveStatus||'issued',buyerName:$('#buyer-name').value.trim(),buyerPhone:$('#buyer-phone').value.trim(),buyerAddress:$('#buyer-address').value.trim(),buyerNotes:$('#buyer-notes').value.trim(),antiRust:antiRust,vat:vat,vatRate:vatRate,steelRateEnabled:steelRateEnabled,steelRatePerKg:steelRatePerKg,selected:selectedSnapshot,items:items,profitSnapshot:profitSnapshot,total:totals().total,payments:[]};
}
function saveArchiveData(){try{localStorage.setItem(ARCHIVE_KEY,JSON.stringify(archiveInvoices));saveDeletedArchiveIds()}catch(e){showStatus('فضای ذخیره بایگانی کافی نیست؛ فایل پشتیبان بگیر.',true)}}
function flushInvoiceAutoSave(){
 if(autoSaveTimer){window.clearTimeout(autoSaveTimer);autoSaveTimer=null;saveToArchive({automatic:true})}
 else saveDraft();
}
function scheduleInvoiceAutoSave(){
 saveDraft();
 if(!Object.keys(selected).length&&!activeArchiveId)return;
 if(autoSaveTimer)window.clearTimeout(autoSaveTimer);
 autoSaveTimer=window.setTimeout(function(){autoSaveTimer=null;saveToArchive({automatic:true})},650);
}
function saveToArchive(options){
 const automatic=Boolean(options&&options.automatic);
 if(!Object.keys(selected).length&&!activeArchiveId){
  saveDraft();
  if(!automatic)showStatus('برای ذخیره فاکتور ابتدا کالا انتخاب کن.');
  return false;
 }
 const record=invoiceSnapshot();
 if(deletedArchiveIds.includes(String(record.id))){
  activeArchiveId=null;activeArchiveSource=null;activeArchiveStatus=null;invoiceNo=newInvoiceNumber();saveDraft();
  if(!automatic)showStatus('این فاکتور قبلاً حذف شده است؛ شماره تازه برای ادامه آماده شد.',true);
  return false;
 }
 const index=archiveInvoices.findIndex(function(x){return x.id===record.id});
 if(index>=0){record.payments=Array.isArray(archiveInvoices[index].payments)?archiveInvoices[index].payments:[];archiveInvoices[index]=record}
 else archiveInvoices.unshift(record);
 activeArchiveId=record.id;activeArchiveSource=record.source;activeArchiveStatus=record.status;
 saveArchiveData();saveDraft();renderInvoice();renderArchive();
 $('#save-indicator').textContent='اطلاعات ذخیره شد';
 if(!automatic)showStatus('فاکتور در همین دستگاه ذخیره شد؛ همگام‌سازی در پشت‌صحنه انجام می‌شود.');
 syncInvoiceRecord(record).then(function(ok){
  if(ok){$('#save-indicator').textContent='ذخیره و همگام شد';if(!automatic)showStatus('فاکتور ذخیره و در بایگانی مشترک همگام شد.')}
  else {$('#save-indicator').textContent='ذخیره روی دستگاه';if(!automatic)showStatus('فاکتور روی دستگاه محفوظ است؛ پس از اتصال و ورود مدیر خودکار همگام می‌شود.',true)}
 });
 return true;
}
function customerKey(record){return (digits(record.buyerPhone||'').trim()||String(record.buyerName||'').trim().toLowerCase()||'بدون‌نام');}

function renderCustomerSuggestions(){
 const customers={};archiveInvoices.forEach(function(r){const key=customerKey(r);if(!customers[key])customers[key]={name:r.buyerName||'',phone:r.buyerPhone||''};else if(!customers[key].phone&&r.buyerPhone)customers[key].phone=r.buyerPhone});
 $('#saved-customer-names').innerHTML=Object.values(customers).filter(function(c){return c.name}).map(function(c){return '<option value="'+esc(c.name)+'" label="'+esc(c.phone)+'"></option>'}).join('');
}
function fillSavedCustomer(){
 const name=$('#buyer-name').value.trim().toLowerCase();
 const found=archiveInvoices.find(function(r){return (r.buyerName||'').trim().toLowerCase()===name});
 if(found&&!$('#buyer-phone').value.trim())$('#buyer-phone').value=found.buyerPhone||'';
 if(found&&!$('#buyer-address').value.trim())$('#buyer-address').value=found.buyerAddress||'';
 saveDraft();
}

function localDateKey(value){const date=value instanceof Date?value:new Date(value);if(Number.isNaN(date.getTime()))return '';return date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0')}
function setReportPeriod(period){const now=new Date(),end=new Date(now.getFullYear(),now.getMonth(),now.getDate());let start;if(period==='week'){const day=(end.getDay()+6)%7;start=new Date(end);start.setDate(end.getDate()-day)}else start=new Date(end.getFullYear(),end.getMonth(),1);$('#report-start').value=localDateKey(start);$('#report-end').value=localDateKey(end);renderSalesReport()}
function renderSalesReport(){const start=$('#report-start'),end=$('#report-end'),summary=$('#report-summary'),productsNode=$('#report-products');if(!start||!end||!summary||!productsNode)return;const from=start.value,to=end.value;if(!from||!to||from>to){summary.innerHTML='<div class="empty">بازه تاریخ معتبر انتخاب کن.</div>';productsNode.innerHTML='';return}const inRange=function(value){const key=localDateKey(value);return key&&key>=from&&key<=to};const salesInvoices=archiveInvoices.filter(function(r){return inRange(r.date)});const sales=salesInvoices.reduce(function(sum,r){return sum+(Number(r.total)||0)},0);const outstanding=salesInvoices.reduce(function(sum,r){const paid=(Array.isArray(r.payments)?r.payments:[]).reduce(function(a,p){return a+(Number(p.amount)||0)},0);return sum+Math.max(0,(Number(r.total)||0)-paid)},0);let received=0,paymentCount=0;archiveInvoices.forEach(function(r){(Array.isArray(r.payments)?r.payments:[]).forEach(function(p){if(inRange(p.date)){received+=Number(p.amount)||0;paymentCount++}})});const itemTotals={};salesInvoices.forEach(function(r){(Array.isArray(r.items)?r.items:[]).forEach(function(item){const key=String(item.name||item.id||'کالای نامشخص');if(!itemTotals[key])itemTotals[key]={quantity:0,total:0};itemTotals[key].quantity+=Number(item.quantity)||0;itemTotals[key].total+=Number(item.lineTotal)||0})});const productRows=Object.entries(itemTotals).sort(function(a,b){return b[1].total-a[1].total}).slice(0,10);summary.innerHTML='<div class="report-stat"><small>فروش ثبت‌شده در بازه</small><strong>'+fa(sales)+' تومان</strong></div><div class="report-stat"><small>پول دریافت‌شده در همین بازه</small><strong>'+fa(received)+' تومان</strong></div><div class="report-stat"><small>مانده فاکتورهای صادرشده در بازه</small><strong>'+fa(outstanding)+' تومان</strong></div><div class="report-stat"><small>تعداد فاکتورهای ثبت‌شده</small><strong>'+fa(salesInvoices.length)+'</strong></div><div class="report-stat"><small>تعداد پرداخت‌های دریافت‌شده</small><strong>'+fa(paymentCount)+'</strong></div>';productsNode.innerHTML='<h4>پرفروش‌ترین اقلام این بازه</h4>'+(productRows.length?productRows.map(function(entry){return '<div class="report-product-row"><span>'+esc(entry[0])+' · '+fa(entry[1].quantity)+' عدد</span><strong>'+fa(entry[1].total)+' تومان</strong></div>'}).join(''):'<p class="note">در این بازه فاکتوری ثبت نشده است.</p>')}
function renderArchive(){
 renderSalesReport();
 const query=($('#archive-search')&&$('#archive-search').value||'').trim().toLowerCase();
 const filtered=archiveInvoices.filter(function(r){return [r.invoiceNo,r.buyerName,r.buyerPhone].join(' ').toLowerCase().includes(query)});
 const total=archiveInvoices.reduce(function(s,r){return s+(Number(r.total)||0)},0);
 const paid=archiveInvoices.reduce(function(s,r){return s+(Array.isArray(r.payments)?r.payments.reduce(function(a,p){return a+(Number(p.amount)||0)},0):0)},0);
 const due=Math.max(0,total-paid);
 renderCustomerSuggestions();
 $('#archive-stats').innerHTML='<div class="archive-stat"><small>تعداد فاکتورها</small><strong>'+fa(archiveInvoices.length)+'</strong></div><div class="archive-stat"><small>کل فروش ثبت‌شده</small><strong>'+fa(total)+' تومان</strong></div><div class="archive-stat"><small>ماندهٔ دریافتنی</small><strong>'+fa(due)+' تومان</strong></div>';
 $('#archive-list').innerHTML=filtered.length?filtered.map(function(r){
  const received=(r.payments||[]).reduce(function(s,p){return s+(Number(p.amount)||0)},0),balance=Math.max(0,(Number(r.total)||0)-received);
  return '<article class="archive-entry" data-archive="'+esc(r.id)+'"><div class="archive-entry-top"><div><strong>'+esc(r.buyerName||'مشتری بدون نام')+'</strong><small>'+esc(r.invoiceNo)+' · '+esc(new Intl.DateTimeFormat("fa-IR").format(new Date(r.date)))+' · '+esc(r.buyerPhone||'بدون تلفن')+' · مبدأ: '+esc(sourceLabel(r.source))+'</small></div><span class="archive-money">'+fa(r.total)+' تومان</span></div><div class="archive-balance"><span>مبلغ فاکتور<strong>'+fa(r.total)+'</strong></span><span>پرداختی<strong>'+fa(received)+'</strong></span><span>مانده<strong class="'+(balance?'due':'settled')+'">'+fa(balance)+'</strong></span></div><div class="archive-entry-actions"><button class="btn small" data-load="'+esc(r.id)+'" type="button">بازکردن / ویرایش</button><button class="btn small gold" data-payment="'+esc(r.id)+'" type="button">ثبت دریافت وجه</button><button class="btn small danger" data-delete-archive="'+esc(r.id)+'" type="button">حذف</button></div></article>';
 }).join(''):'<div class="empty">فاکتوری با این مشخصات پیدا نشد.</div>';
 const groups={};archiveInvoices.forEach(function(r){const key=customerKey(r);if(!groups[key])groups[key]={name:r.buyerName||'مشتری بدون نام',phone:r.buyerPhone||'',sales:0,paid:0,count:0};groups[key].sales+=Number(r.total)||0;groups[key].paid+=(r.payments||[]).reduce(function(s,p){return s+(Number(p.amount)||0)},0);groups[key].count++});
 const customers=Object.values(groups).sort(function(a,b){return (b.sales-b.paid)-(a.sales-a.paid)});
 $('#customer-ledger').innerHTML=customers.length?customers.map(function(c){const balance=Math.max(0,c.sales-c.paid);return '<article class="ledger-entry"><div class="ledger-entry-top"><div><strong>'+esc(c.name)+'</strong><small>'+esc(c.phone||'شماره ثبت نشده')+' · '+fa(c.count)+' فاکتور</small></div><span class="archive-money '+(balance?'due':'settled')+'">'+fa(balance)+' تومان بدهی</span></div><div class="ledger-values"><span>خرید: <strong>'+fa(c.sales)+' تومان</strong></span><span>پرداخت: <strong>'+fa(c.paid)+' تومان</strong></span><span>مانده: <strong>'+fa(balance)+' تومان</strong></span></div></article>'}).join(''):'<div class="empty">هنوز مشتری ثبت نشده است.</div>';
}
async function refreshArchivedInvoicePrices(){
 if(!activeArchiveId||!Object.keys(selected).length){showStatus('ابتدا یک فاکتور ذخیره‌شده را از بایگانی باز کن.',true);return}
 if(!confirm('قیمت اقلام با قیمت‌های فعلی برنامه به‌روزرسانی شود؟ یک پیش‌فاکتور جدید ساخته می‌شود و فاکتور قبلی بدون تغییر در بایگانی می‌ماند.'))return;
 const button=$('#refresh-invoice-prices');
 if(button)button.disabled=true;
 const oldInvoiceNo=invoiceNo;
 let catalogueUpdated=false;
 try{
  if(navigator.onLine){
   catalogueUpdated=await syncCatalogFromWebsite();
   if(!catalogueUpdated)throw new Error('دریافت قیمت‌های تازه از سایت ناموفق بود. اتصال را بررسی کن و دوباره بزن؛ فاکتور قبلی تغییر نکرد.');
  }
  let refreshed=0,skipped=0;
  Object.keys(selected).forEach(function(id){
   const product=byId[id];
   if(!product||!prices[id]){skipped++;return}
   selected[id].basePrice=effectivePrice(product,'base');
   selected[id].rustPrice=effectivePrice(product,'rust');
   selected[id].weightKg=Math.max(0,Number(product.weight)||0);
   refreshed++;
  });
  if(!refreshed){
   showStatus('برای اقلام این فاکتور قیمت جاری در فهرست محصولات پیدا نشد؛ فاکتور قبلی تغییر نکرد.',true);
   return;
  }
  // Carry product descriptions for catalogue items that may have been retired.
  const sourceRecord=archiveInvoices.find(function(record){return record.id===activeArchiveId});
  revisionItemSnapshots=sourceRecord&&Array.isArray(sourceRecord.items)?JSON.parse(JSON.stringify(sourceRecord.items)):[];
  // Fork a new quote. The archived record and its payments remain intact.
  activeArchiveId=null;
  activeArchiveSource=getInvoiceSource();
  activeArchiveStatus='issued';
  invoiceNo=newInvoiceNumber();
  renderAll();
  const sourceLabel=catalogueUpdated?'قیمت‌های تازه از سایت دریافت شد':navigator.onLine?'از قیمت‌های فعلی ذخیره‌شده در برنامه استفاده شد؛ دریافت تازه از سایت انجام نشد':'اینترنت در دسترس نبود؛ از آخرین قیمت‌های ذخیره‌شده در برنامه استفاده شد';
  scheduleInvoiceAutoSave();
  showStatus('قیمت '+fa(refreshed)+' قلم از فاکتور «'+oldInvoiceNo+'» به‌روز شد. نسخهٔ جدید '+invoiceNo+' آماده است؛ فاکتور قبلی محفوظ است. '+sourceLabel+(skipped?' · '+fa(skipped)+' قلم قدیمی بدون تغییر باقی ماند.':''));
 }catch(error){
  showStatus('به‌روزرسانی قیمت‌ها انجام نشد؛ فاکتور قبلی محفوظ است. '+(error&&error.message?error.message:''),true);
 }finally{
  if(button)button.disabled=false;
 }
}
function loadArchive(id){
 const r=archiveInvoices.find(function(x){return x.id===id});if(!r)return;
 flushInvoiceAutoSave();
 revisionItemSnapshots=Array.isArray(r.items)?JSON.parse(JSON.stringify(r.items)):null;
 activeArchiveId=r.id;activeArchiveSource=r.source||null;activeArchiveStatus=r.status||null;invoiceNo=r.invoiceNo;antiRust=!!r.antiRust;vat=!!r.vat;vatRate=Math.max(0,Math.min(100,Math.round(Number.isFinite(Number(r.vatRate))?Number(r.vatRate):DEFAULT_VAT_RATE)));steelRateEnabled=r.steelRateEnabled===true;steelRatePerKg=Math.max(1000,Math.min(10000000,Math.round(numeric(r.steelRatePerKg)||185000)));selected=JSON.parse(JSON.stringify(r.selected||{}));quantityDrafts={};
 if(Array.isArray(r.items)){
  r.items.forEach(function(item){
   if(!item||!item.id)return;
   const weightKg=Math.max(0,numeric(item.weightKg)||0);
   if(selected[item.id]){
    if(item.weightKg!=null)selected[item.id].weightKg=weightKg;
    return;
   }
   const base=Math.max(0,numeric(item.basePrice??item.basePriceToman??item.unitPrice??item.priceToman)||0);
   const rust=Math.max(0,numeric(item.rustPrice??item.priceTomanWithAntiRust??item.unitPrice??base)||base);
   selected[item.id]={quantity:Math.max(1,Math.min(999,Math.floor(numeric(item.quantity)||1))),basePrice:base,rustPrice:rust,discount:Math.max(0,numeric(item.discount)||0),weightKg:weightKg};
  });
 }
 $('#anti-rust').checked=antiRust;$('#vat').checked=vat;$('#vat-rate').value=String(vatRate);$('#vat-rate').disabled=!vat;$('#steel-rate-enabled').checked=steelRateEnabled;$('#steel-rate').value=String(steelRatePerKg);$('#steel-rate').disabled=!steelRateEnabled;$('#buyer-name').value=r.buyerName||'';$('#buyer-phone').value=r.buyerPhone||'';$('#buyer-address').value=r.buyerAddress||'';$('#buyer-notes').value=r.buyerNotes||'';
 $('#buyer-fields').open=true;renderAll();$('#invoice-panel').scrollIntoView({behavior:'smooth',block:'start'});showStatus('فاکتور باز شد؛ تغییرات به‌طور خودکار ذخیره می‌شوند.');
}
function recordPayment(id){
 const r=archiveInvoices.find(function(x){return x.id===id});if(!r)return;
 const paid=(r.payments||[]).reduce(function(s,p){return s+(Number(p.amount)||0)},0),balance=Math.max(0,(Number(r.total)||0)-paid);
 if(!balance){showStatus('این فاکتور تسویه شده است.');return}
 const raw=prompt('مبلغ دریافتی به تومان را وارد کن. مانده فعلی: '+fa(balance)+' تومان');
 if(raw===null)return;const amount=Math.floor(numeric(raw));
 if(!amount||amount>balance){alert('مبلغ باید بیشتر از صفر و حداکثر برابر مانده فاکتور باشد.');return}
 const note=prompt('توضیح پرداخت (اختیاری):','')||'';
 r.payments=Array.isArray(r.payments)?r.payments:[];r.payments.push({id:'pay-'+Date.now(),amount:amount,date:new Date().toISOString(),note:note});r.updatedAt=new Date().toISOString();
 saveArchiveData();renderArchive();renderInvoicePaymentPanel();showStatus('دریافت '+fa(amount)+' تومان ذخیره شد؛ همگام‌سازی در پشت‌صحنه انجام می‌شود.');syncInvoiceRecord(r).then(function(ok){if(!ok)showArchiveSyncStatus('پرداخت روی دستگاه ذخیره شد؛ همگام‌سازی خودکار پس از اتصال دوباره تلاش می‌کند.',true)});
}
function exportArchive(){
 const payload={app:'mohandes-wallpost-offline-archive',version:1,exportedAt:new Date().toISOString(),invoices:archiveInvoices};
 const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download='mohandes-wallpost-archive-backup.json';document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);showStatus('فایل پشتیبان بایگانی و حساب مشتریان آماده شد.');
}
function mergeArchiveBackupRecords(incomingRecords){
 const merged=new Map(archiveInvoices.map(function(record){return[String(record.id),record]}));
 let added=0;
 incomingRecords.forEach(function(incoming){
  const key=String(incoming.id),current=merged.get(key);
  if(!current){merged.set(key,incoming);added++;return}
  const currentTime=new Date(current.updatedAt||current.date||0).getTime()||0;
  const incomingTime=new Date(incoming.updatedAt||incoming.date||0).getTime()||0;
  const preferred=incomingTime>currentTime?JSON.parse(JSON.stringify(incoming)):current;
  const payments=new Map();
  [current,incoming].forEach(function(record){
   (Array.isArray(record.payments)?record.payments:[]).forEach(function(payment){
    if(!payment||typeof payment!=='object')return;
    const paymentKey=String(payment.id||[payment.date,payment.amount,payment.note].join('|'));
    payments.set(paymentKey,payment);
   });
  });
  preferred.payments=Array.from(payments.values()).sort(function(a,b){return new Date(a.date||0)-new Date(b.date||0)});
  merged.set(key,preferred);
 });
 archiveInvoices=Array.from(merged.values()).sort(function(a,b){return new Date(b.updatedAt||b.date||0)-new Date(a.updatedAt||a.date||0)});
 return added;
}
function importArchive(file){
 if(!file)return;
 const reader=new FileReader();
 reader.onload=function(){
  try{
   const data=JSON.parse(String(reader.result||''));
   if(data.app!=='mohandes-wallpost-offline-archive'||!Array.isArray(data.invoices))throw new Error('invalid');
   const incoming=data.invoices.filter(function(record){return record&&record.id&&record.invoiceNo&&record.selected&&typeof record.selected==='object'&&!deletedArchiveIds.includes(String(record.id))});
   if(!incoming.length)throw new Error('empty');
   const added=mergeArchiveBackupRecords(incoming);
   saveArchiveData();renderArchive();
   showStatus('پشتیبان با بایگانی فعلی ادغام شد؛ '+fa(added)+' فاکتور جدید اضافه شد و هیچ فاکتور قبلی حذف نشد. در حال همگام‌سازی…');
   if(navigator.onLine)syncArchiveWithServer();
  }catch(e){showStatus('فایل پشتیبان بایگانی معتبر نیست یا فاکتور معتبری ندارد؛ بایگانی فعلی تغییر نکرد.',true)}
 };
 reader.readAsText(file);
}

$('#anti-rust').checked=antiRust;$('#vat').checked=vat;$('#vat-rate').value=String(vatRate);$('#vat-rate').disabled=!vat;$('#steel-rate-enabled').checked=steelRateEnabled;$('#steel-rate').value=String(steelRatePerKg);$('#steel-rate').disabled=!steelRateEnabled;
$('#buyer-name').value=initial.buyerName||'';$('#buyer-phone').value=initial.buyerPhone||'';$('#buyer-address').value=initial.buyerAddress||'';$('#buyer-notes').value=initial.buyerNotes||'';
if(activeArchiveId||$('#buyer-name').value||$('#buyer-phone').value||$('#buyer-address').value||$('#buyer-notes').value)$('#buyer-fields').open=true;
$$('.tab').forEach(function(button){button.addEventListener('click',function(){activeGroup=button.dataset.group;renderCatalog()})});
$('#catalog-list').addEventListener('input',function(event){const id=event.target.dataset.qty;if(id)quantityDrafts[id]=event.target.value});
$('#catalog-list').addEventListener('change',function(event){
 const input=event.target.closest('[data-inline-price]');
 if(!input)return;
 const id=input.dataset.inlinePrice,kind=input.dataset.priceKind;
 if(!byId[id]||!prices[id]||(kind!=='base'&&kind!=='rust'))return;
 if(String(input.value).trim()===''){input.value=String(effectivePrice(byId[id],kind));showStatus('قیمت خالی پذیرفته نشد؛ مبلغ قبلی باقی ماند.',true);return}
 const value=Math.round(numeric(input.value));
 if(!Number.isFinite(value)||value<0||value>1000000000){input.value=String(effectivePrice(byId[id],kind));showStatus('قیمت واردشده معتبر نیست؛ مبلغ قبلی باقی ماند.',true);return}
 inputPriceStore(id,kind,value);
});
$('#catalog-list').addEventListener('click',function(event){const button=event.target.closest('[data-add]');if(button)addProduct(button.dataset.add)});
$('#invoice-items').addEventListener('change',function(event){
 const q=event.target.dataset.itemQty,discount=event.target.dataset.discount;
 if(q&&selected[q])selected[q].quantity=Math.max(1,Math.min(999,Math.floor(numeric(event.target.value)||1)));
 if(discount&&selected[discount])selected[discount].discount=Math.max(0,Math.min(1e12,Math.floor(numeric(event.target.value)||0)));
 renderCatalog();renderInvoice();scheduleInvoiceAutoSave();
});
$('#invoice-items').addEventListener('click',function(event){const button=event.target.closest('[data-remove]');if(button){delete selected[button.dataset.remove];renderAll();scheduleInvoiceAutoSave();showStatus('کالا حذف شد و تغییرات خودکار ذخیره می‌شوند.')}});
$('#anti-rust').addEventListener('change',function(){antiRust=this.checked;renderAll();scheduleInvoiceAutoSave()});
$('#vat').addEventListener('change',function(event){
 vat=event.currentTarget.checked===true;
 $('#vat-rate').disabled=!vat;
 renderAll();scheduleInvoiceAutoSave();
 showStatus(vat?'مالیات '+fa(vatRate)+'٪ روی جمع پس از تخفیف به مبلغ قابل پرداخت اضافه شد.':'محاسبه مالیات غیرفعال شد.');
});
$('#vat-rate').addEventListener('change',function(){
 const value=Number(this.value);
 if(!Number.isFinite(value)||value<0||value>100){this.value=String(vatRate);showStatus('درصد مالیات باید بین صفر تا ۱۰۰ باشد.',true);return}
 vatRate=Math.round(value);
 this.value=String(vatRate);
 renderAll();scheduleInvoiceAutoSave();
 showStatus('نرخ مالیات '+fa(vatRate)+'٪ ذخیره و در جمع نهایی محاسبه شد.');
});
$('#steel-rate-enabled').addEventListener('change',function(){steelRateEnabled=this.checked;$('#steel-rate').disabled=!steelRateEnabled;renderAll();scheduleInvoiceAutoSave();showStatus(steelRateEnabled?'قیمت قطعات ورق‌کاری با نرخ دستی ورق محاسبه می‌شود.':'قیمت‌های ذخیره‌شده محصولات استفاده می‌شوند.')});
$('#steel-rate').addEventListener('change',function(){const value=Math.round(numeric(this.value));if(value<1000||value>10000000){this.value=String(steelRatePerKg);showStatus('قیمت ورق باید بین ۱٬۰۰۰ و ۱۰٬۰۰۰٬۰۰۰ تومان باشد.',true);return}steelRatePerKg=value;this.value=String(value);renderAll();scheduleInvoiceAutoSave();showStatus('نرخ ورق به '+fa(value)+' تومان برای هر کیلو تغییر کرد.')});
['buyer-name','buyer-phone','buyer-address','buyer-notes'].forEach(function(id){$('#'+id).addEventListener('input',scheduleInvoiceAutoSave)});
$('#buyer-name').addEventListener('change',fillSavedCustomer);
$('#price-manager').addEventListener('toggle',function(){if(this.open)renderPriceEditor()});

$('#price-search').addEventListener('input',renderPriceEditor);
$('#price-edit-list').addEventListener('change',function(event){
 const id=event.target.dataset.price,kind=event.target.dataset.kind;
 if(!id||!prices[id]||(kind!=='base'&&kind!=='rust'))return;
 if(String(event.target.value).trim()===''){event.target.value=String(prices[id][kind]);showStatus('قیمت خالی پذیرفته نشد.',true);return}
 const value=Math.round(numeric(event.target.value));
 if(!Number.isFinite(value)||value<0||value>1000000000){event.target.value=String(prices[id][kind]);showStatus('قیمت واردشده معتبر نیست.',true);return}
 inputPriceStore(id,kind,value);
 renderPriceEditor();
});
$('#apply-bulk').addEventListener('click',changeAllPrices);
$('#export-prices').addEventListener('click',exportPrices);
$('#import-prices').addEventListener('click',function(){$('#import-file').click()});
$('#import-file').addEventListener('change',function(){importPrices(this.files&&this.files[0]);this.value=''});
$('#reset-prices').addEventListener('click',function(){
 if(!confirm('قیمت‌های دستی پاک و همهٔ محصولات به آخرین قیمت ثبت‌شدهٔ سایت برگردند؟'))return;
 const websitePrices=readJson(SITE_PRICE_KEY,{});
 catalog.forEach(function(p){
  const baseline=websitePrices[p.id]||{};
  const base=Number(baseline.base),rust=Number(baseline.rust);
  prices[p.id]={
   base:Number.isFinite(base)&&base>=0?Math.round(base):p.base,
   rust:Number.isFinite(rust)&&rust>=0?Math.round(rust):p.rust
  };
  delete inlinePriceOverrides[p.id];
 });
 refreshSelectedPriceSnapshots();
 try{localStorage.setItem(INLINE_PRICE_KEY,JSON.stringify(inlinePriceOverrides))}catch(e){}
 savePrices();renderAll();renderPriceEditor();showStatus('قیمت‌های دستی پاک شدند و قیمت‌های سایت اعمال شدند.')
});
$('#clear-invoice').addEventListener('click',clearInvoice);
$('#new-invoice').addEventListener('click',clearInvoice);
$('#new-invoice-top').addEventListener('click',clearInvoice);
function printInvoice(){
 if(!buildPrint())return;
 saveToArchive({automatic:true});
 const previousTitle=document.title;
 const buyerName=$('#buyer-name').value.trim().replaceAll(String.fromCharCode(92),' ').replace(/[/:*?"<>|]/g,' ').replace(/\s+/g,' ').replace(/[. ]+$/,'').trim();
 document.title=(buyerName||invoiceNo||'پیش‌فاکتور')+' - پیش‌فاکتور مهندس وال‌پست';
 const restoreTitle=function(){document.title=previousTitle};
 window.addEventListener('afterprint',restoreTitle,{once:true});
 try{window.print()}catch(error){restoreTitle();throw error}
}
function openInvoicePreview(){
 if(!buildPrint())return;
 $('#preview-document').innerHTML=$('#print-document').innerHTML;
 $('#invoice-preview').hidden=false;
 document.body.classList.add('preview-open');
 $('#close-preview').focus();
}
function closeInvoicePreview(){
 $('#invoice-preview').hidden=true;
 document.body.classList.remove('preview-open');
}
$('#preview-invoice').addEventListener('click',openInvoicePreview);
$('#close-preview').addEventListener('click',closeInvoicePreview);
$('#invoice-preview').addEventListener('click',function(event){if(event.target===$('#invoice-preview'))closeInvoicePreview()});
$('#preview-print').addEventListener('click',function(){closeInvoicePreview();printInvoice()});
$('#preview-share').addEventListener('click',function(){shareInvoice()});
$('#print-invoice').addEventListener('click',printInvoice);
const refreshPriceButton=$('#refresh-invoice-prices');
if(refreshPriceButton)refreshPriceButton.addEventListener('click',refreshArchivedInvoicePrices);
$('#share-invoice').addEventListener('click',shareInvoice);
$('#copy-invoice').addEventListener('click',copyInvoice);

$('#save-archive').addEventListener('click',saveToArchive);
$('#archive-search').addEventListener('input',renderArchive);$('#report-period').addEventListener('change',function(){if(this.value==='custom'){renderSalesReport();return}setReportPeriod(this.value)});$('#report-start').addEventListener('change',renderSalesReport);$('#report-end').addEventListener('change',renderSalesReport);$('#invoice-payment-panel').addEventListener('click',function(event){const button=event.target.closest('[data-editor-payment]');if(button)recordPayment(button.dataset.editorPayment)});
$('#archive-list').addEventListener('click',function(event){
 const load=event.target.closest('[data-load]'),payment=event.target.closest('[data-payment]'),del=event.target.closest('[data-delete-archive]');
 if(load)loadArchive(load.dataset.load);
 if(payment)recordPayment(payment.dataset.payment);
 if(del&&confirm('این فاکتور برای همیشه از بایگانی مشترک و دستگاه‌های متصل حذف شود؟')){
   const id=String(del.dataset.deleteArchive);
   deletedArchiveIds=Array.from(new Set(deletedArchiveIds.concat(id)));saveDeletedArchiveIds();
   archiveInvoices=archiveInvoices.filter(function(r){return String(r.id)!==id});
   if(activeArchiveId===id)resetInvoiceEditorAfterArchiveDelete();
   saveArchiveData();renderArchive();
   showStatus('فاکتور از این دستگاه حذف شد؛ حذف آن در بایگانی مشترک نیز خودکار ثبت می‌شود.');
   if(navigator.onLine)syncArchiveWithServer();
  }
});
$('#export-archive').addEventListener('click',exportArchive);
$('#import-archive').addEventListener('click',function(){$('#archive-file').click()});
$('#archive-file').addEventListener('change',function(){importArchive(this.files&&this.files[0]);this.value=''});

renderAll();renderArchive();
setReportPeriod('month');
requestPersistentStorage();
if(navigator.onLine){
 syncCatalogFromWebsite().then(function(updated){if(updated){renderAll();renderArchive();showStatus('فهرست کالا و قیمت‌های سایت همگام شد. قیمت‌های دستی برنامه حفظ شدند.')}});
 syncArchiveWithServer();
}
window.addEventListener('online',function(){syncCatalogFromWebsite().then(function(updated){if(updated){renderAll();renderArchive()}});syncArchiveWithServer()});
window.addEventListener('focus',function(){if(navigator.onLine){syncCatalogFromWebsite().then(function(updated){if(updated){renderAll();renderArchive()}});syncArchiveWithServer()}});
document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden'){flushInvoiceAutoSave();return}if(document.visibilityState==='visible'&&navigator.onLine){syncCatalogFromWebsite().then(function(updated){if(updated){renderAll();renderArchive()}});syncArchiveWithServer()}});
window.addEventListener('pagehide',flushInvoiceAutoSave);
if('serviceWorker' in navigator){
 let hadController=Boolean(navigator.serviceWorker.controller);
 navigator.serviceWorker.addEventListener('controllerchange',function(){
  if(hadController&&!window.__mwInvoiceSwReloaded){window.__mwInvoiceSwReloaded=true;window.location.reload()}
  hadController=true;
 });
 window.addEventListener('load',function(){
  navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
   .then(function(){showStatus('برنامه برای استفادهٔ آفلاین آماده می‌شود.')})
   .catch(function(){showStatus('برنامه قابل استفاده است؛ ذخیرهٔ آفلاین مرورگر فعال نشد.',true)});
 });
}
})();
