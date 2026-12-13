import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.microzjs.mintaudioconverter',
  appName: '薄荷音频转换',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    backgroundColor: '#f3fbf7',
  },
  plugins: {
    StatusBar: {
      style: 'LIGHT',
      backgroundColor: '#f3fbf7',
    },
  },
};

export default config;
