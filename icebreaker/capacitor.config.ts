import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.ecogreen.icebreaker',
  appName: 'ICEBreaker',
  webDir: 'www',
  // The site is a static local bundle; keep the default https scheme on
  // Android so geolocation and other secure-context APIs work.
  server: {
    androidScheme: 'https',
  },
};

export default config;
