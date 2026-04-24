import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.rockola.app',
  appName: 'Rockola Retro',
  webDir: 'dist',
  server: {
    androidScheme: 'http',
  },
};

export default config;
