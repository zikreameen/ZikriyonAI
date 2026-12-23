export const BRAND = {
  product: 'ZikriyonAI',
  productFull: 'Zikriyon AI — The Element of Intelligence',
  company: 'Zikr-E-Ameen Innovations & Programming Corporation',
  companyShort: 'ZEAIPC',
  founder: 'Arman Ansari',
  domain: 'https://zikriyonai.zeaipc.in',
  apiBaseUrl: process.env.NEXT_PUBLIC_API_BASE_URL || 'https://api.zikriyonai.zeaipc.in/v1',
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'support@zeaipc.in',
  whatsapp: process.env.NEXT_PUBLIC_WHATSAPP || '',
  upiId: process.env.UPI_ID || 'zikreameen@okhdfcbank',
  upiName: process.env.UPI_NAME || 'Zikriyon AI',
  tagline: 'Ask anything in Hindi, Hinglish, or English.',
  version: '1.1.0',
  build: '2026-12-23',
} as const;

export const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://zikriyonai.zeaipc.in';
