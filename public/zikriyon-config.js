/* ==========================================================================
   ZIKRIYON AI — RUNTIME CONFIG   (edit this file; nothing else needs touching)
   ========================================================================== */
window.ZIK_CONFIG = Object.assign({
  /* Brand / legal */
  company: 'Zikr-E-Ameen Innovations Programming Corporation',
  founder: 'Arman Ansari',
  supportEmail: 'support@zeaipc.in',          // PLACEHOLDER — put your real support address
  salesEmail: 'sales@zeaipc.in',              // PLACEHOLDER
  gstin: '',                                  // your GSTIN (printed on invoices)

  /* ---- PAYMENTS: UPI straight to your own UPI ID / bank account (no payment gateway) ----
     The money goes to this UPI ID. The backend (see /backend) verifies each payment against your bank's
     credit alert (or you approve it on /admin) and only then adds credits to the buyer's wallet. */
  paymentGateway: 'upi',                      // 'upi' (default) · 'play' (Google Play Billing / TWA, legacy)
  upiId: 'zikreameen@okhdfcbank',             // display only — the backend holds the real, permanent value
  upiName: 'Zikriyon AI',

  /* ---- BACKEND (Node, /backend). '' = same origin as this page (node backend/server.js serves both).
     If the site is on another host (Firebase Hosting, Netlify…), put the backend's full URL here. ---- */
  backendUrl: 'https://api.zikriyonai.linkpc.net',
  chatEndpoint: null,                         // null = backendUrl + '/api/chat' (metered on the server, hides the AI key)

  /* Google Play (only used when paymentGateway = 'play') */
  androidPackage: 'in.zeaipc.zikriyon',
  playBillingUrl: 'https://play.google.com/billing',
  functionsBase: null,
  verifyEndpoint: 'https://api.zikriyonai.linkpc.net/api/play/verify',
  apiKeyEndpoint: null,

  /* Test purchases are OFF: every rupee and every credit is real. */
  sandbox: false,

  /* The wallet now lives on YOUR server (per account). Firestore wallet sync is retired. */
  syncWallet: false
}, window.ZIK_CONFIG || {});
(function (c) {
  c.backendUrl = String(c.backendUrl || '').replace(/\/$/, '');
  if (c.chatEndpoint == null && c.backendUrl !== false) c.chatEndpoint = c.backendUrl + '/api/chat';
})(window.ZIK_CONFIG);
