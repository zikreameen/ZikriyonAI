import type { CapacitorConfig } from '@capacitor/cli';

/**
 * The Android app loads the deployed Next.js app (server-side rendering, real API routes).
 * `mobile/www` is only the offline fallback shell.
 */
const config: CapacitorConfig = {
  appId: 'in.zeaipc.zikriyon',
  appName: 'Zikriyon AI',
  webDir: 'mobile/www',
  android: {
    allowMixedContent: false,
    backgroundColor: '#E3FDFF',
  },
  server: {
    url: 'https://zikriyonai.zeaipc.in',
    hostname: 'zikriyonai.zeaipc.in',
    androidScheme: 'https',
    cleartext: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 900,
      backgroundColor: '#E3FDFF',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
  },
};

export default config;
