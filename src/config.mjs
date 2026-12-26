/* ZYNX Automotive : every business detail, in one place.
   Leave something empty ('' or null) and the site leaves it out. This file is public: no passwords or keys. */
export const config = {
  name: 'ZYNX Automotive',
  url: 'https://zynx.thecrazyarrow.com',

  /* 'coming-soon'  products can be viewed, with a "Notify me" button
     'enquiry'      the cart works, and an order is sent as a WhatsApp message
     'live'         the cart plus online payment (not built yet, so the build refuses it) */
  storeMode: 'coming-soon',

  whatsapp: '918129396482',   // country code first, digits only
  email: '',
  instagram: '',              // the handle without the @
  formEndpoint: '',           // optional: a form service address, so quote requests arrive without opening another app
  replyHours: '',

  shippingFee: null,          // rupees
  leadTime: '',

  legal: { name: '', address: '', gstin: '', grievance: '' }
};

/* For trying things without editing this file:
     STORE_MODE=enquiry npm run build      another store mode
     SHOW_SAMPLES=1 npm run build          include the sample products (always included in npm run dev) */
const env = globalThis.process?.env ?? {};
export const storeMode = env.STORE_MODE || config.storeMode;
export const showSamples = env.SHOW_SAMPLES === '1' || env.NODE_ENV === 'development';
