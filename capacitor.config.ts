import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.personal.wtkids',
  appName: 'WT Kids',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 1500,
      backgroundColor: '#ffffff',
      showSpinner: true,
      spinnerColor: '#0b5ea8',
      androidScaleType: 'CENTER_CROP',
    },
  },
};

export default config;
