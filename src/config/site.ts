export const SITE_CONFIG = {
  url: import.meta.env.VITE_SITE_URL || 'https://shahoco.pages.dev',
  brand: {
    name: 'مهندس وال‌پست',
    manager: 'به مدیریت مهندس شاهو چکاله',
  },
  contact: {
    phone: '09149458870',
    whatsapp: '989149458870',
    email: 'TODO',
    officeAddress: 'نقده، جادهٔ پیرانشهر–نقده، بالاتر از پمپ بنزین پاشایی',
    workshopAddress: 'نقده، جادهٔ پیرانشهر–نقده، بالاتر از پمپ بنزین پاشایی',
    branch2Address: 'پیرانشهر، خیابان قدس، ساختمان رزیدنس، طبقهٔ اول',
    iraqPhone: '07501005844',
    businessHours: 'TODO',
  },
  engineer: {
    name: 'TODO',
    registrationNumber: 'TODO',
  },
  trust: {
    enamadCode: 'TODO',
    productPhotos: [],
    portfolio: [],
    testimonials: [],
    deliveryCoverage: 'TODO',
    deliveryTime: 'TODO',
    warranty: 'TODO',
    paymentMethods: [],
  },
  pricing: {
    vatStatus: 'TODO',
    shippingStatus: 'TODO',
    installationStatus: 'TODO',
    shippingAndInstallationMessage: 'جهت اطلاع از هزینهٔ حمل و اجرا تماس بگیرید',
    validityDays: 3,
  },
}

export function hasSiteValue(value) {
  return value !== undefined && value !== null && value !== '' && value !== 'TODO'
}
