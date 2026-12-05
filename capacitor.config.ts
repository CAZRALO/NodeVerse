import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.nodeverse.nexusmind',
  appName: 'Nexus Mind',
  webDir: 'dist',
  backgroundColor: '#0B1120',
  android: {
    allowMixedContent: false,
    backgroundColor: '#0B1120',
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
