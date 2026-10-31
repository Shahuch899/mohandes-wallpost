export const SITE_CONFIG = {
  url: import.meta.env.VITE_SITE_URL || 'https://mohandes-wallpost.pages.dev',
  brand: {
    name: 'مهندس وال‌پست',
    manager: 'به مدیریت مهندس شاهو چکاله',
  },
  contact: {
    phone: 'TODO',
    whatsapp: 'TODO',
    email: 'TODO',
    officeAddress: 'خیابان قدس، ساختمان ریزدنس',
    workshopAddress: 'چهارراه نیروگاه، خیابان توانیر',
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
