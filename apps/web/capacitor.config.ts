import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ai.autopilot.app',
  appName: 'KriyaDeck',
  webDir: 'out',
  server: {
    // Allows cleartext HTTP for local emulator (10.0.2.2) and LAN development
    cleartext: true,
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: true,
  },
};

export default config;
