import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.katstudio.lessonplan",
  appName: "Kat's Studio",
  webDir: "out",
  server: {
    androidScheme: "https",
  },
  ios: {
    contentInset: "automatic",
    backgroundColor: "#FFFDF4",
  },
  android: {
    backgroundColor: "#FFFDF4",
    allowMixedContent: false,
  },
};

export default config;
