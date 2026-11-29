import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.indianbikesim.app',
  appName: 'Indian Bike Sound Simulator',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#09090B',
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
