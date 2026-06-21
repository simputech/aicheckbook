import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.aicheckbook.app",
  appName: "AI Checkbook",
  webDir: "out",
  // Point native shell at the live web app — no local bundle needed.
  // For dev, override with: CAPACITOR_SERVER_URL=http://localhost:3000 npx cap run ios
  server: {
    url: process.env.CAPACITOR_SERVER_URL ?? "https://aicheckbook.com",
    cleartext: false,
  },
  ios: {
    contentInset: "always",
    backgroundColor: "#f6f7f4",
    allowsLinkPreview: false,
    scrollEnabled: false,        // app handles its own scroll
    limitsNavigationsToAppBoundDomains: true,
  },
  android: {
    backgroundColor: "#f6f7f4",
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      backgroundColor: "#f6f7f4",
      androidSplashResourceName: "splash",
      iosSpinnerStyle: "small",
      spinnerColor: "#16252b",
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: false,
    },
    StatusBar: {
      style: "Dark",
      backgroundColor: "#f6f7f4",
    },
    Keyboard: {
      resize: "body",
      resizeOnFullScreen: true,
    },
  },
};

export default config;
